import { Router } from 'express';
import { z } from 'zod';
import { q, insert, update, uid, audit, slugify, getSetting, setSetting } from '../db.js';
import { h, fail, requireRole } from '../http.js';
import { listPlans, getPlan, activateSubscription } from '../billing.js';
import { recomputeRating } from '../domain.js';
import { sendMail } from '../mailer.js';
import { config, billingMode } from '../config.js';

const r = Router();
r.use(requireRole('admin', 'master'));
const masterOnly = requireRole('master');
const now = () => new Date().toISOString();
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();

// ---------------- Métricas do negócio ----------------
r.get('/metrics', h((_req, res) => {
  const subs = q.all(`SELECT s.status, s.cycle, s.amount_cents, p.code, p.name FROM subscriptions s JOIN plans p ON p.id = s.plan_id
    WHERE s.status IN ('trialing','active','past_due')`);
  const paying = subs.filter((s) => s.status === 'active' || s.status === 'past_due');
  const mrr = paying.reduce((acc, s) => acc + (s.cycle === 'yearly' ? s.amount_cents / 12 : s.amount_cents), 0);
  const byPlan = {};
  for (const s of subs) byPlan[s.name] = (byPlan[s.name] || 0) + 1;
  const activeStart = q.get("SELECT COUNT(*) AS n FROM subscriptions WHERE status IN ('active','past_due','canceled','expired') AND created_at < ?", daysAgo(30)).n;
  const churned = q.get("SELECT COUNT(*) AS n FROM subscriptions WHERE status IN ('canceled','expired') AND updated_at >= ? AND trial_ends_at IS NULL", daysAgo(30)).n;

  res.json({
    billingMode: billingMode(),
    mrrCents: Math.round(mrr),
    arrCents: Math.round(mrr * 12),
    revenue30Cents: q.get("SELECT COALESCE(SUM(amount_cents),0) AS v FROM invoices WHERE status = 'paid' AND paid_at >= ?", daysAgo(30)).v,
    subscribers: { paying: paying.length, trialing: subs.filter((s) => s.status === 'trialing').length, pastDue: subs.filter((s) => s.status === 'past_due').length, byPlan },
    churnRate: activeStart ? Math.round((churned / activeStart) * 1000) / 10 : 0,
    users: {
      clients: q.get("SELECT COUNT(*) AS n FROM users WHERE role = 'client'").n,
      professionals: q.get("SELECT COUNT(*) AS n FROM professionals").n,
      activeProfessionals: q.get("SELECT COUNT(*) AS n FROM professionals WHERE status = 'active'").n,
      pendingApproval: q.get("SELECT COUNT(*) AS n FROM professionals WHERE status = 'pending'").n,
    },
    marketplace: {
      leads30: q.get('SELECT COUNT(*) AS n FROM leads WHERE created_at >= ?', daysAgo(30)).n,
      views30: q.get('SELECT COALESCE(SUM(views),0) AS n FROM profile_stats WHERE day >= ?', daysAgo(30).slice(0, 10)).n,
      whatsapp30: q.get('SELECT COALESCE(SUM(whatsapp_clicks),0) AS n FROM profile_stats WHERE day >= ?', daysAgo(30).slice(0, 10)).n,
      reportedReviews: q.get("SELECT COUNT(*) AS n FROM reviews WHERE status = 'reported'").n,
    },
    signups: q.all(`SELECT substr(created_at,1,10) AS day, SUM(role = 'client') AS clients, SUM(role = 'professional') AS professionals
      FROM users WHERE created_at >= ? GROUP BY day ORDER BY day`, daysAgo(30)),
    topCategories: q.all(`SELECT c.name, COUNT(p.id) AS professionals, (SELECT COUNT(*) FROM leads l JOIN professionals p2 ON p2.id = l.professional_id WHERE p2.category_id = c.id) AS leads
      FROM categories c LEFT JOIN professionals p ON p.category_id = c.id AND p.status = 'active' GROUP BY c.id ORDER BY leads DESC, professionals DESC LIMIT 8`),
  });
}));

// ---------------- Profissionais ----------------
r.get('/professionals', h((req, res) => {
  const { status, q: s } = req.query;
  const where = ['1=1']; const params = [];
  if (status) { where.push('p.status = ?'); params.push(String(status)); }
  if (s) { where.push('(p.display_name LIKE ? OR u.email LIKE ? OR u.name LIKE ?)'); params.push(`%${s}%`, `%${s}%`, `%${s}%`); }
  res.json(q.all(`SELECT p.id, p.slug, p.display_name, p.status, p.verified, p.rating_avg, p.rating_count, p.created_at, p.whatsapp, p.rejection_reason,
      u.name AS owner, u.email, c.name AS category, n.name AS neighborhood,
      (SELECT pl.name FROM subscriptions s JOIN plans pl ON pl.id = s.plan_id WHERE s.professional_id = p.id AND s.status IN ('trialing','active','past_due') ORDER BY s.created_at DESC LIMIT 1) AS plan,
      (SELECT COUNT(*) FROM leads l WHERE l.professional_id = p.id) AS leads
    FROM professionals p JOIN users u ON u.id = p.user_id LEFT JOIN categories c ON c.id = p.category_id LEFT JOIN neighborhoods n ON n.id = p.neighborhood_id
    WHERE ${where.join(' AND ')} ORDER BY CASE p.status WHEN 'pending' THEN 0 ELSE 1 END, p.created_at DESC LIMIT 500`, ...params));
}));

r.patch('/professionals/:id', h((req, res) => {
  const p = q.get('SELECT p.*, u.email FROM professionals p JOIN users u ON u.id = p.user_id WHERE p.id = ?', req.params.id);
  if (!p) fail(404, 'Profissional não encontrado.');
  const d = z.object({
    status: z.enum(['pending', 'active', 'suspended', 'rejected']).optional(),
    verified: z.boolean().optional(),
    rejection_reason: z.string().trim().max(500).optional(),
  }).parse(req.body);
  if (d.status === 'rejected' && !d.rejection_reason) fail(400, 'Informe o motivo da reprovação para orientar o profissional.');
  update('professionals', p.id, { ...d, updated_at: now() });
  audit(req.user, 'professional.update', 'professional', p.id, d);
  if (d.status && d.status !== p.status) {
    const msg = {
      active: 'Sua vitrine foi aprovada e já está visível para os clientes!',
      rejected: `Sua vitrine precisa de ajustes: ${d.rejection_reason}. Corrija no painel para nova análise.`,
      suspended: 'Sua vitrine foi suspensa. Entre em contato com o suporte.',
    }[d.status];
    if (msg) sendMail(p.email, `${config.appName}: atualização da sua vitrine`, msg);
  }
  res.json({ ok: true });
}));

/** Concede um plano de cortesia (parcerias, embaixadores, suporte). */
r.post('/professionals/:id/grant-plan', h((req, res) => {
  const d = z.object({ plan: z.string(), months: z.coerce.number().int().min(1).max(24) }).parse(req.body);
  const plan = getPlan(d.plan);
  if (!plan || plan.code === 'free') fail(400, 'Plano inválido.');
  if (!q.get('SELECT 1 AS x FROM professionals WHERE id = ?', req.params.id)) fail(404, 'Profissional não encontrado.');
  const id = uid();
  insert('subscriptions', { id, professional_id: req.params.id, plan_id: plan.id, status: 'pending', cycle: 'monthly', amount_cents: 0, provider: 'courtesy' });
  activateSubscription(id, { paidCents: 0, method: 'cortesia' });
  const end = new Date(); end.setMonth(end.getMonth() + d.months);
  update('subscriptions', id, { current_period_end: end.toISOString() });
  audit(req.user, 'subscription.grant', 'professional', req.params.id, d);
  res.json({ ok: true });
}));

// ---------------- Usuários ----------------
r.get('/users', h((req, res) => {
  const { role, q: s } = req.query;
  const where = ['1=1']; const params = [];
  if (role) { where.push('role = ?'); params.push(String(role)); }
  if (s) { where.push('(name LIKE ? OR email LIKE ?)'); params.push(`%${s}%`, `%${s}%`); }
  res.json(q.all(`SELECT id, name, email, role, phone, status, created_at, last_login_at FROM users WHERE ${where.join(' AND ')} ORDER BY created_at DESC LIMIT 500`, ...params));
}));

r.patch('/users/:id', h((req, res) => {
  const u = q.get('SELECT * FROM users WHERE id = ?', req.params.id);
  if (!u) fail(404, 'Usuário não encontrado.');
  const d = z.object({ status: z.enum(['active', 'suspended']).optional(), role: z.enum(['client', 'professional', 'admin', 'master']).optional() }).parse(req.body);
  if (u.id === req.user.id) fail(400, 'Você não pode alterar a própria conta por aqui.');
  if (u.role === 'master' && req.user.role !== 'master') fail(403, 'Apenas o master pode alterar outro master.');
  if (d.role && req.user.role !== 'master') fail(403, 'Apenas o master pode alterar papéis de acesso.');
  if (d.role === 'professional' && !q.get('SELECT 1 AS x FROM professionals WHERE user_id = ?', u.id)) fail(400, 'Este usuário não tem perfil profissional.');
  update('users', u.id, { ...d, updated_at: now() });
  audit(req.user, 'user.update', 'user', u.id, d);
  res.json({ ok: true });
}));

// ---------------- Categorias e localidades ----------------
r.get('/categories', (_req, res) => res.json(q.all(`SELECT c.*, (SELECT COUNT(*) FROM professionals p WHERE p.category_id = c.id) AS total FROM categories c ORDER BY c.sort, c.name`)));
const catSchema = z.object({ name: z.string().trim().min(2).max(60), icon: z.string().trim().max(40).optional(), active: z.boolean().default(true), sort: z.coerce.number().int().default(0) });
r.post('/categories', h((req, res) => {
  const d = catSchema.parse(req.body);
  const info = insert('categories', { ...d, slug: slugify(d.name) });
  audit(req.user, 'category.create', 'category', String(info.lastInsertRowid), d);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
}));
r.put('/categories/:id', h((req, res) => {
  const d = catSchema.parse(req.body);
  update('categories', Number(req.params.id), { ...d, slug: slugify(d.name) });
  audit(req.user, 'category.update', 'category', req.params.id, d);
  res.json({ ok: true });
}));

r.post('/neighborhoods', h((req, res) => {
  const d = z.object({ city_id: z.coerce.number().int(), name: z.string().trim().min(2).max(60), lat: z.coerce.number().optional(), lng: z.coerce.number().optional() }).parse(req.body);
  const info = insert('neighborhoods', d);
  audit(req.user, 'neighborhood.create', 'neighborhood', String(info.lastInsertRowid), d);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
}));
r.post('/cities', masterOnly, h((req, res) => {
  const d = z.object({ name: z.string().trim().min(2).max(60), state: z.string().trim().length(2), lat: z.coerce.number().optional(), lng: z.coerce.number().optional() }).parse(req.body);
  const info = insert('cities', { ...d, state: d.state.toUpperCase(), slug: slugify(`${d.name}-${d.state}`) });
  audit(req.user, 'city.create', 'city', String(info.lastInsertRowid), d);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
}));

// ---------------- Planos (master) ----------------
r.get('/plans', (_req, res) => res.json(listPlans(false)));
r.put('/plans/:id', masterOnly, h((req, res) => {
  const d = z.object({
    name: z.string().trim().min(2).max(40),
    tagline: z.string().trim().max(120).optional(),
    price_monthly: z.coerce.number().min(0),
    price_yearly: z.coerce.number().min(0),
    trial_days: z.coerce.number().int().min(0).max(90),
    highlight: z.boolean(),
    active: z.boolean(),
    features: z.object({
      maxServices: z.coerce.number().int().min(0), maxPhotos: z.coerce.number().int().min(0),
      agenda: z.boolean(), crm: z.boolean(), receipts: z.boolean(), paymentLinks: z.boolean(),
      reports: z.boolean(), featured: z.boolean(), verifiedBadge: z.boolean(),
    }),
  }).parse(req.body);
  const plan = getPlan(req.params.id);
  if (!plan) fail(404, 'Plano não encontrado.');
  update('plans', plan.id, {
    name: d.name, tagline: d.tagline, trial_days: d.trial_days, highlight: d.highlight, active: plan.code === 'free' ? true : d.active,
    price_monthly_cents: Math.round(d.price_monthly * 100), price_yearly_cents: Math.round(d.price_yearly * 100), features: d.features,
  });
  audit(req.user, 'plan.update', 'plan', String(plan.id), d);
  res.json({ ok: true });
}));

// ---------------- Financeiro ----------------
r.get('/subscriptions', (_req, res) => {
  res.json(q.all(`SELECT s.id, s.status, s.cycle, s.amount_cents, s.provider, s.current_period_end, s.trial_ends_at, s.canceled_at, s.created_at,
      pl.name AS plan, p.display_name, p.slug, u.email
    FROM subscriptions s JOIN plans pl ON pl.id = s.plan_id JOIN professionals p ON p.id = s.professional_id JOIN users u ON u.id = p.user_id
    WHERE s.status <> 'pending' ORDER BY s.created_at DESC LIMIT 500`));
});
r.get('/invoices', (_req, res) => {
  res.json(q.all(`SELECT i.*, p.display_name FROM invoices i JOIN professionals p ON p.id = i.professional_id ORDER BY i.created_at DESC LIMIT 500`));
});

// ---------------- Moderação de avaliações ----------------
r.get('/reviews', (req, res) => {
  const status = req.query.status ? String(req.query.status) : null;
  res.json(q.all(`SELECT r.*, p.display_name, p.slug FROM reviews r JOIN professionals p ON p.id = r.professional_id
    ${status ? 'WHERE r.status = ?' : ''} ORDER BY CASE r.status WHEN 'reported' THEN 0 ELSE 1 END, r.created_at DESC LIMIT 500`, ...(status ? [status] : [])));
});
r.patch('/reviews/:id', h((req, res) => {
  const rv = q.get('SELECT * FROM reviews WHERE id = ?', req.params.id);
  if (!rv) fail(404, 'Avaliação não encontrada.');
  const { status } = z.object({ status: z.enum(['published', 'removed']) }).parse(req.body);
  update('reviews', rv.id, { status });
  recomputeRating(rv.professional_id);
  audit(req.user, `review.${status}`, 'review', rv.id);
  res.json({ ok: true });
}));

// ---------------- Auditoria e configurações ----------------
r.get('/audit', (_req, res) => res.json(q.all('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 300')));

r.get('/settings', masterOnly, (_req, res) => res.json({
  require_approval: getSetting('require_approval', true),
  announcement: getSetting('announcement', ''),
  billingMode: billingMode(),
}));
r.put('/settings', masterOnly, h((req, res) => {
  const d = z.object({ require_approval: z.boolean(), announcement: z.string().max(200) }).parse(req.body);
  setSetting('require_approval', d.require_approval);
  setSetting('announcement', d.announcement);
  audit(req.user, 'settings.update', 'settings', null, d);
  res.json({ ok: true });
}));

export default r;
