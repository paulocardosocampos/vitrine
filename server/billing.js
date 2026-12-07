import { createHmac, timingSafeEqual } from 'node:crypto';
import { config, billingMode } from './config.js';
import { q, insert, update, uid, audit, tx } from './db.js';
import { fail } from './http.js';

const MP = 'https://api.mercadopago.com';

export function getPlan(codeOrId) {
  const p = q.get('SELECT * FROM plans WHERE code = ? OR id = ?', String(codeOrId), Number(codeOrId) || -1);
  return p && { ...p, features: JSON.parse(p.features) };
}
export const listPlans = (onlyActive = true) =>
  q.all(`SELECT * FROM plans ${onlyActive ? 'WHERE active = 1' : ''} ORDER BY sort, price_monthly_cents`).map((p) => ({ ...p, features: JSON.parse(p.features) }));

const now = () => new Date().toISOString();
const addMonths = (d, n) => { const x = new Date(d); x.setMonth(x.getMonth() + n); return x.toISOString(); };
const addDays = (d, n) => new Date(new Date(d).getTime() + n * 86400000).toISOString();

/** Assinatura vigente do profissional (ou null => plano gratuito). */
export function currentSubscription(professionalId) {
  return q.get(
    `SELECT s.*, p.code AS plan_code, p.name AS plan_name FROM subscriptions s JOIN plans p ON p.id = s.plan_id
     WHERE s.professional_id = ? AND s.status IN ('trialing','active','past_due')
     ORDER BY s.created_at DESC LIMIT 1`, professionalId,
  );
}

/** Plano + recursos liberados para o profissional. Valida vencimento de forma preguiçosa. */
export function entitlements(professionalId) {
  let sub = currentSubscription(professionalId);
  if (sub) {
    const end = sub.status === 'trialing' ? sub.trial_ends_at : sub.current_period_end;
    if (end && sub.canceled_at && new Date(end) < new Date()) {
      // cancelada pelo usuário: acesso termina no fim do período pago
      update('subscriptions', sub.id, { status: 'canceled', updated_at: now() });
      sub = null;
    } else if (end && new Date(end).getTime() + 3 * 86400000 < Date.now()) {
      // tolerância de 3 dias após o vencimento antes de rebaixar
      update('subscriptions', sub.id, { status: 'expired', updated_at: now() });
      audit(null, 'subscription.expired', 'subscription', sub.id);
      sub = null;
    } else if (end && new Date(end) < new Date() && sub.status !== 'past_due') {
      update('subscriptions', sub.id, { status: 'past_due', updated_at: now() });
      sub.status = 'past_due';
    }
  }
  const plan = sub ? getPlan(sub.plan_id) : getPlan('free');
  trimServiceCities(professionalId, plan.features.maxServiceCities);
  return { plan, subscription: sub || null, features: plan.features };
}

/** Ao rebaixar de plano, a área de atendimento extra é reduzida ao novo limite (a cidade-base sempre fica). */
function trimServiceCities(professionalId, maxCities = 1) {
  const allowed = Math.max(0, (maxCities || 1) - 1);
  const rows = q.all('SELECT rowid AS rid FROM professional_cities WHERE professional_id = ? ORDER BY rowid', professionalId);
  for (const r of rows.slice(allowed)) q.run('DELETE FROM professional_cities WHERE rowid = ?', r.rid);
}

export function requireFeature(professionalId, feature) {
  const { features, plan } = entitlements(professionalId);
  if (!features[feature]) fail(402, `Recurso disponível a partir do plano Profissional. Seu plano atual: ${plan.name}.`, { upgrade: true, feature });
}

// ----------------- Checkout de assinatura -----------------
export async function startCheckout({ professional, user, planCode, cycle, origin = config.appUrl }) {
  const plan = getPlan(planCode);
  if (!plan || !plan.active || plan.code === 'free') fail(400, 'Plano inválido.');
  const amount = cycle === 'yearly' ? plan.price_yearly_cents : plan.price_monthly_cents;
  if (!amount) fail(400, 'Ciclo indisponível para este plano.');

  // Cancela tentativas anteriores não concluídas.
  q.run("UPDATE subscriptions SET status='canceled', canceled_at=? WHERE professional_id=? AND status='pending'", now(), professional.id);

  const id = uid();
  const usedTrial = q.get("SELECT 1 AS x FROM subscriptions WHERE professional_id = ? AND trial_ends_at IS NOT NULL", professional.id);
  const trialDays = usedTrial ? 0 : plan.trial_days;
  const base = { id, professional_id: professional.id, plan_id: plan.id, cycle, amount_cents: amount, status: 'pending' };

  if (billingMode() === 'mercadopago') {
    const body = {
      reason: `${config.appName} — Plano ${plan.name} (${cycle === 'yearly' ? 'anual' : 'mensal'})`,
      external_reference: id,
      payer_email: user.email,
      back_url: `${origin}/painel/assinatura?retorno=1`,
      auto_recurring: {
        frequency: cycle === 'yearly' ? 12 : 1,
        frequency_type: 'months',
        transaction_amount: amount / 100,
        currency_id: 'BRL',
        ...(trialDays ? { free_trial: { frequency: trialDays, frequency_type: 'days' } } : {}),
      },
    };
    const r = await mpFetch('/preapproval', { method: 'POST', body });
    insert('subscriptions', { ...base, provider: 'mercadopago', provider_ref: r.id, checkout_url: r.init_point });
    audit(user, 'subscription.checkout', 'subscription', id, { plan: plan.code, cycle });
    return { id, checkoutUrl: r.init_point, mode: 'mercadopago' };
  }

  const checkoutUrl = `/painel/assinatura/simulada/${id}`;
  insert('subscriptions', { ...base, provider: 'simulated', checkout_url: checkoutUrl });
  audit(user, 'subscription.checkout', 'subscription', id, { plan: plan.code, cycle, simulated: true });
  return { id, checkoutUrl, mode: 'simulated', trialDays };
}

/** Ativa uma assinatura (pagamento aprovado ou início de teste). */
export function activateSubscription(subId, { paidCents, method = 'simulado', providerRef, trial = false } = {}) {
  return tx(() => {
    const sub = q.get('SELECT * FROM subscriptions WHERE id = ?', subId);
    if (!sub) fail(404, 'Assinatura não encontrada.');
    const plan = getPlan(sub.plan_id);
    // encerra outras assinaturas vigentes do profissional
    q.run("UPDATE subscriptions SET status='canceled', canceled_at=? WHERE professional_id=? AND id<>? AND status IN ('trialing','active','past_due')", now(), sub.professional_id, sub.id);

    if (trial && plan.trial_days) {
      update('subscriptions', sub.id, { status: 'trialing', trial_ends_at: addDays(now(), plan.trial_days), current_period_end: addDays(now(), plan.trial_days), updated_at: now() });
    } else {
      const from = sub.current_period_end && new Date(sub.current_period_end) > new Date() ? sub.current_period_end : now();
      update('subscriptions', sub.id, { status: 'active', current_period_end: addMonths(from, sub.cycle === 'yearly' ? 12 : 1), updated_at: now() });
      insert('invoices', {
        id: uid(), professional_id: sub.professional_id, subscription_id: sub.id,
        description: `Plano ${plan.name} — ${sub.cycle === 'yearly' ? 'anual' : 'mensal'}`,
        amount_cents: paidCents ?? sub.amount_cents, status: 'paid', method, provider_ref: providerRef, paid_at: now(),
      });
    }
    audit(null, trial ? 'subscription.trial_started' : 'subscription.paid', 'subscription', sub.id, { plan: plan.code });
  });
}

export function cancelSubscription(professionalId, actor) {
  const sub = currentSubscription(professionalId);
  if (!sub) fail(400, 'Você não possui assinatura ativa.');
  if (sub.provider === 'mercadopago' && sub.provider_ref) {
    mpFetch(`/preapproval/${sub.provider_ref}`, { method: 'PUT', body: { status: 'cancelled' } }).catch((e) => console.error('MP cancel', e));
  }
  // Mantém o acesso até o fim do período já pago.
  update('subscriptions', sub.id, { canceled_at: now(), updated_at: now() });
  q.run("UPDATE subscriptions SET status = CASE WHEN status='trialing' THEN 'canceled' ELSE status END WHERE id = ?", sub.id);
  audit(actor, 'subscription.cancel', 'subscription', sub.id);
}

// ----------------- Mercado Pago -----------------
async function mpFetch(path, { method = 'GET', body, token = config.mpAccessToken } = {}) {
  const r = await fetch(MP + path, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Idempotency-Key': uid() },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    console.error('Mercado Pago', r.status, data);
    fail(502, 'Falha ao comunicar com o Mercado Pago. Tente novamente.');
  }
  return data;
}

/** Cria um checkout avulso (link de pagamento) com o token do próprio profissional. */
export async function mpPreference({ token, title, amountCents, externalRef, origin = config.appUrl }) {
  const r = await mpFetch('/checkout/preferences', {
    method: 'POST', token,
    body: {
      items: [{ title, quantity: 1, unit_price: amountCents / 100, currency_id: 'BRL' }],
      external_reference: externalRef,
      back_urls: { success: `${origin}/pagar/${externalRef}` },
    },
  });
  return r.init_point;
}

export function verifyWebhookSignature(req) {
  if (!config.mpWebhookSecret) return true;
  const sig = String(req.headers['x-signature'] || '');
  const parts = Object.fromEntries(sig.split(',').map((p) => p.trim().split('=')));
  const dataId = req.query['data.id'] || req.body?.data?.id;
  const manifest = `id:${dataId};request-id:${req.headers['x-request-id']};ts:${parts.ts};`;
  const expected = createHmac('sha256', config.mpWebhookSecret).update(manifest).digest('hex');
  try { return timingSafeEqual(Buffer.from(expected), Buffer.from(parts.v1 || '')); } catch { return false; }
}

export async function handleWebhook(body) {
  const type = body?.type || body?.topic;
  const id = body?.data?.id;
  if (!id) return;
  if (type === 'subscription_preapproval') {
    const pre = await mpFetch(`/preapproval/${id}`);
    const sub = q.get('SELECT * FROM subscriptions WHERE id = ? OR provider_ref = ?', pre.external_reference, pre.id);
    if (!sub) return;
    if (pre.status === 'authorized' && sub.status === 'pending') {
      const plan = getPlan(sub.plan_id);
      if (plan.trial_days && !q.get('SELECT 1 AS x FROM subscriptions WHERE professional_id=? AND trial_ends_at IS NOT NULL', sub.professional_id)) {
        activateSubscription(sub.id, { trial: true });
      } else {
        update('subscriptions', sub.id, { status: 'active', updated_at: now(), current_period_end: sub.current_period_end || addDays(now(), 2) });
      }
    } else if (pre.status === 'cancelled') {
      update('subscriptions', sub.id, { canceled_at: now(), updated_at: now() });
    } else if (pre.status === 'paused') {
      update('subscriptions', sub.id, { status: 'past_due', updated_at: now() });
    }
  } else if (type === 'subscription_authorized_payment') {
    const pay = await mpFetch(`/authorized_payments/${id}`);
    const sub = q.get('SELECT * FROM subscriptions WHERE provider_ref = ?', pay.preapproval_id);
    if (!sub) return;
    if (q.get('SELECT 1 AS x FROM invoices WHERE provider_ref = ?', String(pay.id))) return; // idempotência
    if (pay.status === 'processed' || pay.payment?.status === 'approved') {
      activateSubscription(sub.id, { paidCents: Math.round(pay.transaction_amount * 100), method: 'mercadopago', providerRef: String(pay.id) });
    } else if (['recycling', 'cancelled'].includes(pay.status)) {
      update('subscriptions', sub.id, { status: 'past_due', updated_at: now() });
    }
  }
}

/** Rotina diária: marca vencidas. */
export function sweepSubscriptions() {
  const rows = q.all("SELECT professional_id FROM subscriptions WHERE status IN ('trialing','active','past_due')");
  for (const r of rows) entitlements(r.professional_id);
}
