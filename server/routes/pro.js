import { Router } from 'express';
import { z } from 'zod';
import { q, insert, update, uid, tx, audit, uniqueSlug } from '../db.js';
import { h, fail, requireRole, HttpError } from '../http.js';
import { imageUpload, publicUrl, removeUpload } from '../uploads.js';
import { entitlements, requireFeature, startCheckout, activateSubscription, cancelSubscription, listPlans, getPlan, mpPreference } from '../billing.js';
import { upsertCustomer, recomputeRating } from '../domain.js';
import { pixPayload } from '../pix.js';
import { billingMode } from '../config.js';
import { requestOrigin, citiesOfRegion } from '../region.js';

const r = Router();
r.use(requireRole('professional'));
r.use((req, _res, next) => {
  req.prof = q.get('SELECT * FROM professionals WHERE user_id = ?', req.user.id);
  if (!req.prof) return next(new HttpError(404, 'Perfil profissional não encontrado.'));
  next();
});

const money = z.coerce.number().min(0).max(1_000_000).transform((v) => Math.round(v * 100));
const optStr = (max) => z.string().trim().max(max).optional().or(z.literal('')).transform((v) => v || null);
const now = () => new Date().toISOString();
const own = (table, id, profId) => {
  const row = q.get(`SELECT * FROM ${table} WHERE id = ? AND professional_id = ?`, id, profId);
  if (!row) fail(404, 'Registro não encontrado.');
  return row;
};

// ---------------- Visão geral ----------------
r.get('/overview', h((req, res) => {
  const id = req.prof.id;
  const since30 = new Date(Date.now() - 30 * 86400000).toISOString();
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
  const stats = q.get(`SELECT COALESCE(SUM(views),0) AS views, COALESCE(SUM(whatsapp_clicks),0) AS whatsapp FROM profile_stats WHERE professional_id = ? AND day >= ?`, id, since30.slice(0, 10));
  const daily = q.all('SELECT day, views, whatsapp_clicks FROM profile_stats WHERE professional_id = ? AND day >= ? ORDER BY day', id, since30.slice(0, 10));
  const leads30 = q.get('SELECT COUNT(*) AS n, SUM(status = \'won\') AS won FROM leads WHERE professional_id = ? AND created_at >= ?', id, since30);
  const revenueMonth = q.get(`SELECT COALESCE(SUM(amount_cents),0) AS v FROM (
      SELECT amount_cents FROM receipts WHERE professional_id = ? AND issued_at >= ?
      UNION ALL SELECT amount_cents FROM payment_links WHERE professional_id = ? AND status = 'paid' AND paid_at >= ?)`, id, monthStart, id, monthStart).v;
  res.json({
    profile: { status: req.prof.status, slug: req.prof.slug, rejection_reason: req.prof.rejection_reason, completeness: completeness(req.prof) },
    kpis: {
      views: stats.views, whatsapp: stats.whatsapp, leads: leads30.n, won: leads30.won || 0,
      newLeads: q.get("SELECT COUNT(*) AS n FROM leads WHERE professional_id = ? AND status = 'new'", id).n,
      customers: q.get('SELECT COUNT(*) AS n FROM customers WHERE professional_id = ?', id).n,
      rating: req.prof.rating_avg, reviews: req.prof.rating_count, revenueMonth,
    },
    daily,
    upcoming: q.all(`SELECT a.id, a.title, a.starts_at, a.status, c.name AS customer FROM appointments a LEFT JOIN customers c ON c.id = a.customer_id
      WHERE a.professional_id = ? AND a.starts_at >= ? AND a.status IN ('scheduled','confirmed') ORDER BY a.starts_at LIMIT 5`, id, now()),
    recentLeads: q.all("SELECT id, name, status, created_at FROM leads WHERE professional_id = ? ORDER BY created_at DESC LIMIT 5", id),
  });
}));

function completeness(p) {
  const checks = [
    [!!p.avatar_url, 'Adicione uma foto de perfil'],
    [!!p.cover_url, 'Adicione uma imagem de capa'],
    [!!p.headline, 'Escreva um título chamativo'],
    [(p.bio || '').length >= 80, 'Escreva uma descrição com pelo menos 80 caracteres'],
    [!!q.get('SELECT 1 AS x FROM services WHERE professional_id = ?', p.id), 'Cadastre ao menos um serviço'],
    [!!q.get('SELECT 1 AS x FROM gallery WHERE professional_id = ?', p.id), 'Envie fotos dos seus trabalhos'],
  ];
  return { percent: Math.round((checks.filter((c) => c[0]).length / checks.length) * 100), tips: checks.filter((c) => !c[0]).map((c) => c[1]) };
}

// ---------------- Perfil ----------------
r.get('/profile', (req, res) => {
  const { mp_access_token, ...p } = req.prof;
  const regionId = q.get('SELECT region_id FROM cities WHERE id = ?', p.city_id)?.region_id;
  res.json({
    ...p, has_mp_token: !!mp_access_token, business_hours: p.business_hours ? JSON.parse(p.business_hours) : null,
    region_id: regionId ?? null,
    // cidades da região da cidade-base (para escolher a área de atendimento)
    region_cities: regionId ? citiesOfRegion(regionId) : [],
    region_neighborhoods: regionId ? q.all('SELECT n.id, n.city_id, n.name FROM neighborhoods n JOIN cities c ON c.id = n.city_id WHERE c.region_id = ? ORDER BY n.name', regionId) : [],
    service_city_ids: q.all('SELECT city_id FROM professional_cities WHERE professional_id = ? ORDER BY rowid', p.id).map((x) => x.city_id),
    max_service_cities: entitlements(p.id).features.maxServiceCities || 1,
  });
});

r.patch('/profile', h((req, res) => {
  const d = z.object({
    display_name: z.string().trim().min(2).max(80).optional(),
    headline: optStr(120),
    bio: optStr(2000),
    category_id: z.coerce.number().int().optional(),
    city_id: z.coerce.number().int().optional(),
    neighborhood_id: z.coerce.number().int().nullable().optional(),
    service_city_ids: z.array(z.coerce.number().int()).max(100).optional(),
    whatsapp: z.string().transform((s) => s.replace(/\D/g, '')).pipe(z.string().min(10).max(13)).optional(),
    instagram: optStr(60),
    website: z.string().trim().url('URL inválida').max(200).optional().or(z.literal('')).transform((v) => v || null),
    document: optStr(20),
    pix_key: optStr(80),
    mp_access_token: z.string().trim().max(200).optional(),
    attends_at_home: z.boolean().optional(),
    attends_at_place: z.boolean().optional(),
    business_hours: z.record(z.string(), z.string().max(40)).optional(),
  }).parse(req.body);
  const { service_city_ids: serviceCityIds, ...fields } = d;
  const patch = { ...fields, updated_at: now() };
  const cityId = d.city_id ?? req.prof.city_id;
  const city = q.get('SELECT id, region_id FROM cities WHERE id = ? AND active = 1', cityId);
  if (d.city_id && !city?.region_id) fail(400, 'Dados inválidos', { fields: { city_id: 'Cidade inválida' } });
  if (d.neighborhood_id) {
    const nb = q.get('SELECT id FROM neighborhoods WHERE id = ? AND city_id = ?', d.neighborhood_id, cityId);
    if (!nb) fail(400, 'Dados inválidos', { fields: { neighborhood_id: 'Bairro não pertence à cidade escolhida' } });
  } else if (d.city_id && d.city_id !== req.prof.city_id && d.neighborhood_id === undefined) {
    patch.neighborhood_id = null; // mudou de cidade sem escolher bairro
  }
  let areas = null;
  if (serviceCityIds || (d.city_id && d.city_id !== req.prof.city_id)) {
    const max = entitlements(req.prof.id).features.maxServiceCities || 1;
    const wanted = [...new Set(serviceCityIds ?? q.all('SELECT city_id FROM professional_cities WHERE professional_id = ?', req.prof.id).map((x) => x.city_id))]
      .filter((id) => id !== cityId);
    if (wanted.length > max - 1) {
      fail(402, max === 1
        ? 'No plano Grátis você aparece apenas na sua cidade. Faça upgrade para atender outras cidades da região.'
        : `Seu plano permite atender até ${max} cidades (incluindo a sua). Faça upgrade para ampliar.`, { upgrade: true });
    }
    const valid = wanted.length ? q.all(`SELECT id FROM cities WHERE region_id = ? AND active = 1 AND id IN (${wanted.map(() => '?').join(',')})`, city.region_id, ...wanted) : [];
    if (valid.length !== wanted.length) fail(400, 'Dados inválidos', { fields: { service_city_ids: 'Só é possível atender cidades da mesma região' } });
    areas = wanted;
  }
  if (d.display_name && d.display_name !== req.prof.display_name) patch.slug = uniqueSlug('professionals', d.display_name);
  if (d.mp_access_token === '') patch.mp_access_token = null;
  // rejeitado volta para análise quando corrige o perfil
  if (req.prof.status === 'rejected') patch.status = 'pending';
  tx(() => {
    update('professionals', req.prof.id, patch);
    if (areas) {
      q.run('DELETE FROM professional_cities WHERE professional_id = ?', req.prof.id);
      for (const id of areas) q.run('INSERT INTO professional_cities (professional_id, city_id) VALUES (?, ?)', req.prof.id, id);
    }
  });
  res.json({ ok: true, slug: patch.slug || req.prof.slug });
}));

r.post('/profile/:kind', imageUpload.single('file'), h((req, res) => {
  if (!req.file) fail(400, 'Nenhuma imagem enviada.');
  if (!['avatar', 'cover'].includes(req.params.kind)) { removeUpload(publicUrl(req.file)); fail(404, 'Destino inválido.'); }
  const col = req.params.kind === 'avatar' ? 'avatar_url' : 'cover_url';
  removeUpload(req.prof[col]);
  update('professionals', req.prof.id, { [col]: publicUrl(req.file), updated_at: now() });
  if (col === 'avatar_url') update('users', req.user.id, { avatar_url: publicUrl(req.file) });
  res.json({ url: publicUrl(req.file) });
}));

// ---------------- Serviços ----------------
const serviceSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: optStr(300),
  price: money.optional().nullable(),
  price_type: z.enum(['fixed', 'from', 'quote']).default('fixed'),
  duration_min: z.coerce.number().int().min(0).max(1440).optional().nullable(),
  active: z.boolean().default(true),
});
r.get('/services', (req, res) => res.json(q.all('SELECT * FROM services WHERE professional_id = ? ORDER BY sort, name', req.prof.id)));
r.post('/services', h((req, res) => {
  const d = serviceSchema.parse(req.body);
  const { features } = entitlements(req.prof.id);
  const count = q.get('SELECT COUNT(*) AS n FROM services WHERE professional_id = ?', req.prof.id).n;
  if (count >= features.maxServices) fail(402, `Seu plano permite até ${features.maxServices} serviços. Faça upgrade para cadastrar mais.`, { upgrade: true });
  const id = uid();
  insert('services', { id, professional_id: req.prof.id, name: d.name, description: d.description, price_cents: d.price_type === 'quote' ? null : d.price, price_type: d.price_type, duration_min: d.duration_min, active: d.active, sort: count });
  res.status(201).json({ id });
}));
r.put('/services/:id', h((req, res) => {
  own('services', req.params.id, req.prof.id);
  const d = serviceSchema.parse(req.body);
  update('services', req.params.id, { name: d.name, description: d.description, price_cents: d.price_type === 'quote' ? null : d.price, price_type: d.price_type, duration_min: d.duration_min, active: d.active });
  res.json({ ok: true });
}));
r.delete('/services/:id', h((req, res) => {
  own('services', req.params.id, req.prof.id);
  q.run('DELETE FROM services WHERE id = ?', req.params.id);
  res.json({ ok: true });
}));

// ---------------- Galeria ----------------
r.get('/gallery', (req, res) => res.json(q.all('SELECT * FROM gallery WHERE professional_id = ? ORDER BY sort, created_at', req.prof.id)));
r.post('/gallery', imageUpload.single('file'), h((req, res) => {
  if (!req.file) fail(400, 'Nenhuma imagem enviada.');
  const { features } = entitlements(req.prof.id);
  const count = q.get('SELECT COUNT(*) AS n FROM gallery WHERE professional_id = ?', req.prof.id).n;
  if (count >= features.maxPhotos) { removeUpload(publicUrl(req.file)); fail(402, `Seu plano permite até ${features.maxPhotos} fotos. Faça upgrade para enviar mais.`, { upgrade: true }); }
  const id = uid();
  insert('gallery', { id, professional_id: req.prof.id, url: publicUrl(req.file), caption: (req.body.caption || '').slice(0, 120) || null, sort: count });
  res.status(201).json({ id, url: publicUrl(req.file) });
}));
r.delete('/gallery/:id', h((req, res) => {
  const g = own('gallery', req.params.id, req.prof.id);
  removeUpload(g.url);
  q.run('DELETE FROM gallery WHERE id = ?', g.id);
  res.json({ ok: true });
}));

// ---------------- Pedidos / Leads (funil) ----------------
r.get('/leads', (req, res) => {
  res.json(q.all(`SELECT l.*, s.name AS service FROM leads l LEFT JOIN services s ON s.id = l.service_id
    WHERE l.professional_id = ? ORDER BY CASE l.status WHEN 'new' THEN 0 ELSE 1 END, l.created_at DESC`, req.prof.id));
});
r.post('/leads', h((req, res) => {
  const d = z.object({ name: z.string().trim().min(2).max(80), phone: z.string().transform((s) => s.replace(/\D/g, '')), message: optStr(1000), value: money.optional().nullable() }).parse(req.body);
  const customerId = upsertCustomer(req.prof.id, { name: d.name, phone: d.phone });
  const id = uid();
  insert('leads', { id, professional_id: req.prof.id, customer_id: customerId, name: d.name, phone: d.phone, message: d.message, value_cents: d.value, source: 'manual' });
  res.status(201).json({ id });
}));
r.patch('/leads/:id', h((req, res) => {
  own('leads', req.params.id, req.prof.id);
  const d = z.object({ status: z.enum(['new', 'contacted', 'quoted', 'won', 'lost']).optional(), value: money.optional().nullable(), lost_reason: optStr(200) }).parse(req.body);
  update('leads', req.params.id, { status: d.status, value_cents: d.value, lost_reason: d.lost_reason ?? undefined, updated_at: now() });
  res.json({ ok: true });
}));
r.delete('/leads/:id', h((req, res) => {
  own('leads', req.params.id, req.prof.id);
  q.run('DELETE FROM leads WHERE id = ?', req.params.id);
  res.json({ ok: true });
}));

// ---------------- CRM: clientes ----------------
const customerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().transform((s) => s.replace(/\D/g, '') || null).optional().nullable(),
  email: z.string().trim().email('E-mail inválido').optional().or(z.literal('')).transform((v) => v || null),
  document: optStr(20), birthday: optStr(10), tags: optStr(200), notes: optStr(3000),
});
r.get('/customers', h((req, res) => {
  requireFeature(req.prof.id, 'crm');
  const s = `%${req.query.q || ''}%`;
  res.json(q.all(`SELECT c.*,
      (SELECT COUNT(*) FROM appointments a WHERE a.customer_id = c.id AND a.status = 'done') AS visits,
      (SELECT MAX(starts_at) FROM appointments a WHERE a.customer_id = c.id AND a.status IN ('done','confirmed','scheduled')) AS last_visit,
      (SELECT COALESCE(SUM(amount_cents),0) FROM receipts rc WHERE rc.customer_id = c.id) AS total_spent_cents
    FROM customers c WHERE c.professional_id = ? AND (c.name LIKE ? OR IFNULL(c.phone,'') LIKE ? OR IFNULL(c.tags,'') LIKE ?)
    ORDER BY c.updated_at DESC LIMIT 500`, req.prof.id, s, s, s));
}));
r.get('/customers/:id', h((req, res) => {
  requireFeature(req.prof.id, 'crm');
  const c = own('customers', req.params.id, req.prof.id);
  res.json({
    ...c,
    appointments: q.all('SELECT id, title, starts_at, status, price_cents FROM appointments WHERE customer_id = ? ORDER BY starts_at DESC', c.id),
    leads: q.all('SELECT id, status, message, created_at FROM leads WHERE customer_id = ? ORDER BY created_at DESC', c.id),
    receipts: q.all('SELECT id, number, description, amount_cents, issued_at FROM receipts WHERE customer_id = ? ORDER BY issued_at DESC', c.id),
  });
}));
r.post('/customers', h((req, res) => {
  requireFeature(req.prof.id, 'crm');
  const d = customerSchema.parse(req.body);
  const id = uid();
  insert('customers', { id, professional_id: req.prof.id, ...d });
  res.status(201).json({ id });
}));
r.put('/customers/:id', h((req, res) => {
  requireFeature(req.prof.id, 'crm');
  own('customers', req.params.id, req.prof.id);
  update('customers', req.params.id, { ...customerSchema.parse(req.body), updated_at: now() });
  res.json({ ok: true });
}));
r.delete('/customers/:id', h((req, res) => {
  own('customers', req.params.id, req.prof.id);
  q.run('DELETE FROM customers WHERE id = ?', req.params.id);
  res.json({ ok: true });
}));

// ---------------- Agenda ----------------
const isoDate = z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Data inválida').transform((v) => new Date(v).toISOString());
const apptSchema = z.object({
  title: z.string().trim().min(2).max(120),
  starts_at: isoDate,
  ends_at: isoDate,
  customer_id: z.string().optional().nullable(),
  service_id: z.string().optional().nullable(),
  lead_id: z.string().optional().nullable(),
  status: z.enum(['scheduled', 'confirmed', 'done', 'canceled', 'no_show']).default('scheduled'),
  price: money.optional().nullable(),
  location: optStr(200), notes: optStr(1000),
});
r.get('/appointments', h((req, res) => {
  requireFeature(req.prof.id, 'agenda');
  const from = String(req.query.from || new Date(Date.now() - 60 * 86400000).toISOString());
  const to = String(req.query.to || new Date(Date.now() + 120 * 86400000).toISOString());
  res.json(q.all(`SELECT a.*, c.name AS customer_name, c.phone AS customer_phone FROM appointments a LEFT JOIN customers c ON c.id = a.customer_id
    WHERE a.professional_id = ? AND a.starts_at < ? AND a.ends_at > ? ORDER BY a.starts_at`, req.prof.id, to, from));
}));
function checkAppt(req, d, ignoreId) {
  if (new Date(d.ends_at) <= new Date(d.starts_at)) fail(400, 'O término deve ser depois do início.');
  if (d.customer_id) own('customers', d.customer_id, req.prof.id);
  if (d.service_id) own('services', d.service_id, req.prof.id);
  if (d.lead_id) own('leads', d.lead_id, req.prof.id);
  const clash = q.get(`SELECT title FROM appointments WHERE professional_id = ? AND id <> ? AND status IN ('scheduled','confirmed')
    AND starts_at < ? AND ends_at > ?`, req.prof.id, ignoreId || '', d.ends_at, d.starts_at);
  return clash ? `Atenção: conflita com "${clash.title}".` : null;
}
r.post('/appointments', h((req, res) => {
  requireFeature(req.prof.id, 'agenda');
  const d = apptSchema.parse(req.body);
  const warning = checkAppt(req, d);
  const id = uid();
  const { price, ...rest } = d;
  insert('appointments', { id, professional_id: req.prof.id, ...rest, price_cents: price });
  if (d.lead_id) update('leads', d.lead_id, { status: 'won', updated_at: now() });
  res.status(201).json({ id, warning });
}));
r.put('/appointments/:id', h((req, res) => {
  requireFeature(req.prof.id, 'agenda');
  own('appointments', req.params.id, req.prof.id);
  const d = apptSchema.parse(req.body);
  const warning = checkAppt(req, d, req.params.id);
  const { price, ...rest } = d;
  update('appointments', req.params.id, { ...rest, price_cents: price });
  res.json({ ok: true, warning });
}));
r.delete('/appointments/:id', h((req, res) => {
  own('appointments', req.params.id, req.prof.id);
  q.run('DELETE FROM appointments WHERE id = ?', req.params.id);
  res.json({ ok: true });
}));

// ---------------- Recibos ----------------
r.get('/receipts', h((req, res) => {
  requireFeature(req.prof.id, 'receipts');
  res.json(q.all('SELECT * FROM receipts WHERE professional_id = ? ORDER BY number DESC', req.prof.id));
}));
r.post('/receipts', h((req, res) => {
  requireFeature(req.prof.id, 'receipts');
  const d = z.object({
    customer_id: z.string().optional().nullable(),
    customer_name: z.string().trim().min(2).max(120),
    customer_document: optStr(20),
    description: z.string().trim().min(2).max(500),
    amount: money.refine((v) => v > 0, 'Informe o valor'),
    payment_method: z.enum(['pix', 'dinheiro', 'cartao_credito', 'cartao_debito', 'transferencia', 'outro']).default('pix'),
    issued_at: z.string().optional(),
  }).parse(req.body);
  if (d.customer_id) own('customers', d.customer_id, req.prof.id);
  const id = uid();
  const number = tx(() => {
    q.run('UPDATE professionals SET receipt_seq = receipt_seq + 1 WHERE id = ?', req.prof.id);
    const n = q.get('SELECT receipt_seq FROM professionals WHERE id = ?', req.prof.id).receipt_seq;
    insert('receipts', {
      id, professional_id: req.prof.id, number: n, customer_id: d.customer_id || null, customer_name: d.customer_name,
      customer_document: d.customer_document, description: d.description, amount_cents: d.amount, payment_method: d.payment_method,
      issued_at: d.issued_at || now(),
    });
    return n;
  });
  res.status(201).json({ id, number });
}));
r.get('/receipts/:id', h((req, res) => {
  const rc = own('receipts', req.params.id, req.prof.id);
  const p = q.get(`SELECT p.display_name, p.document, p.whatsapp, u.email, n.name AS neighborhood, ci.name AS city, ci.state
    FROM professionals p JOIN users u ON u.id = p.user_id LEFT JOIN neighborhoods n ON n.id = p.neighborhood_id LEFT JOIN cities ci ON ci.id = p.city_id WHERE p.id = ?`, req.prof.id);
  res.json({ ...rc, issuer: p });
}));
r.delete('/receipts/:id', h((req, res) => {
  own('receipts', req.params.id, req.prof.id);
  q.run('DELETE FROM receipts WHERE id = ?', req.params.id);
  res.json({ ok: true });
}));

// ---------------- Links de pagamento ----------------
r.get('/payment-links', h((req, res) => {
  requireFeature(req.prof.id, 'paymentLinks');
  res.json(q.all('SELECT l.*, c.name AS customer_name FROM payment_links l LEFT JOIN customers c ON c.id = l.customer_id WHERE l.professional_id = ? ORDER BY l.created_at DESC', req.prof.id));
}));
r.post('/payment-links', h(async (req, res) => {
  requireFeature(req.prof.id, 'paymentLinks');
  const d = z.object({ title: z.string().trim().min(2).max(120), description: optStr(500), amount: money.refine((v) => v > 0, 'Informe o valor'), customer_id: z.string().optional().nullable() }).parse(req.body);
  if (!req.prof.pix_key && !req.prof.mp_access_token) fail(400, 'Cadastre sua chave PIX (ou token do Mercado Pago) em Meu Perfil > Recebimentos.');
  if (d.customer_id) own('customers', d.customer_id, req.prof.id);
  const id = uid();
  const city = q.get('SELECT name FROM cities WHERE id = ?', req.prof.city_id)?.name;
  const pix = req.prof.pix_key ? pixPayload({ key: req.prof.pix_key, name: req.prof.display_name, city, amountCents: d.amount, txid: id.replace(/-/g, '').slice(0, 25) }) : null;
  const mpUrl = req.prof.mp_access_token ? await mpPreference({ token: req.prof.mp_access_token, title: d.title, amountCents: d.amount, externalRef: id, origin: requestOrigin(req) }).catch(() => null) : null;
  insert('payment_links', { id, professional_id: req.prof.id, customer_id: d.customer_id || null, title: d.title, description: d.description, amount_cents: d.amount, pix_payload: pix, mp_url: mpUrl });
  res.status(201).json({ id });
}));
r.patch('/payment-links/:id', h((req, res) => {
  own('payment_links', req.params.id, req.prof.id);
  const { status } = z.object({ status: z.enum(['open', 'paid', 'canceled']) }).parse(req.body);
  update('payment_links', req.params.id, { status, paid_at: status === 'paid' ? now() : null });
  res.json({ ok: true });
}));

// ---------------- Avaliações ----------------
r.get('/reviews', (req, res) => res.json(q.all('SELECT * FROM reviews WHERE professional_id = ? ORDER BY created_at DESC', req.prof.id)));
r.post('/reviews/:id/reply', h((req, res) => {
  own('reviews', req.params.id, req.prof.id);
  const { reply } = z.object({ reply: z.string().trim().max(1000) }).parse(req.body);
  update('reviews', req.params.id, { reply: reply || null, replied_at: reply ? now() : null });
  res.json({ ok: true });
}));
r.post('/reviews/:id/report', h((req, res) => {
  own('reviews', req.params.id, req.prof.id);
  const { reason } = z.object({ reason: z.string().trim().min(5, 'Explique o motivo').max(500) }).parse(req.body);
  update('reviews', req.params.id, { status: 'reported', report_reason: reason });
  recomputeRating(req.prof.id);
  res.json({ ok: true });
}));

// ---------------- Assinatura ----------------
r.get('/subscription', (req, res) => {
  const e = entitlements(req.prof.id);
  res.json({
    plan: e.plan, subscription: e.subscription, plans: listPlans(), billingMode: billingMode(),
    invoices: q.all('SELECT * FROM invoices WHERE professional_id = ? ORDER BY created_at DESC LIMIT 50', req.prof.id),
    usage: {
      services: q.get('SELECT COUNT(*) AS n FROM services WHERE professional_id = ?', req.prof.id).n,
      photos: q.get('SELECT COUNT(*) AS n FROM gallery WHERE professional_id = ?', req.prof.id).n,
    },
    trialUsed: !!q.get('SELECT 1 AS x FROM subscriptions WHERE professional_id = ? AND trial_ends_at IS NOT NULL', req.prof.id),
  });
});
r.post('/subscription/checkout', h(async (req, res) => {
  const d = z.object({ plan: z.string(), cycle: z.enum(['monthly', 'yearly']).default('monthly') }).parse(req.body);
  res.json(await startCheckout({ professional: req.prof, user: req.user, planCode: d.plan, cycle: d.cycle, origin: requestOrigin(req) }));
}));
r.get('/subscription/pending/:id', h((req, res) => {
  const s = q.get("SELECT s.*, p.name AS plan_name FROM subscriptions s JOIN plans p ON p.id = s.plan_id WHERE s.id = ? AND s.professional_id = ?", req.params.id, req.prof.id);
  if (!s) fail(404, 'Checkout não encontrado.');
  res.json({ ...s, trialDays: q.get('SELECT 1 AS x FROM subscriptions WHERE professional_id = ? AND trial_ends_at IS NOT NULL', req.prof.id) ? 0 : getPlan(s.plan_id).trial_days });
}));
// Somente no modo simulado (sem Mercado Pago configurado): confirma o "pagamento".
r.post('/subscription/simulate/:id', h((req, res) => {
  if (billingMode() !== 'simulated') fail(400, 'Indisponível com pagamentos reais ativos.');
  const s = q.get("SELECT * FROM subscriptions WHERE id = ? AND professional_id = ? AND status = 'pending'", req.params.id, req.prof.id);
  if (!s) fail(404, 'Checkout não encontrado ou já concluído.');
  const { trial } = z.object({ trial: z.boolean().default(false) }).parse(req.body || {});
  activateSubscription(s.id, { trial, method: 'simulado' });
  audit(req.user, 'subscription.simulated_payment', 'subscription', s.id);
  res.json({ ok: true });
}));
r.post('/subscription/cancel', h((req, res) => {
  cancelSubscription(req.prof.id, req.user);
  res.json({ ok: true });
}));

export default r;
