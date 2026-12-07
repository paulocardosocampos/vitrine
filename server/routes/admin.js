import { Router } from 'express';
import { z } from 'zod';
import { q, insert, update, uid, tx, audit, slugify, getSetting, setSetting } from '../db.js';
import { h, fail, requireRole, HttpError } from '../http.js';
import { listPlans, getPlan, activateSubscription } from '../billing.js';
import { recomputeRating } from '../domain.js';
import { sendMail } from '../mailer.js';
import { billingMode } from '../config.js';
import { invalidateRegions, regionById, regionUrl } from '../region.js';

/**
 * Painel administrativo.
 * - master: tudo (planos, configurações, regiões, papéis).
 * - admin: operação de todas as regiões.
 * - regional: gestor de uma ou mais regiões — vê e modera apenas profissionais/avaliações/lista de espera delas.
 * Admin/master podem filtrar qualquer tela com ?region=<id>.
 */
const r = Router();
r.use(requireRole('admin', 'master', 'regional'));
const masterOnly = requireRole('master');
const adminOnly = requireRole('admin', 'master');
const now = () => new Date().toISOString();
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();

// ---------------- Escopo por região ----------------
r.use((req, _res, next) => {
  const allowed = req.user.role === 'regional'
    ? q.all('SELECT region_id FROM user_regions WHERE user_id = ?', req.user.id).map((x) => x.region_id)
    : null; // null = todas
  const asked = req.query.region ? Number(req.query.region) : null;
  if (asked && allowed && !allowed.includes(asked)) return next(new HttpError(403, 'Região fora do seu escopo.'));
  req.scope = asked ? [asked] : allowed;
  next();
});
const inList = (ids) => ids.map(() => '?').join(',') || 'NULL';
/** Cláusula que restringe profissionais (alias p) ao escopo. */
const profScope = (req, alias = 'p') => req.scope
  ? { sql: `${alias}.city_id IN (SELECT id FROM cities WHERE region_id IN (${inList(req.scope)}))`, params: req.scope }
  : { sql: '1=1', params: [] };
const regionScope = (req, col) => req.scope ? { sql: `${col} IN (${inList(req.scope)})`, params: req.scope } : { sql: '1=1', params: [] };
function assertProfInScope(req, profId) {
  const s = profScope(req);
  if (!q.get(`SELECT 1 AS x FROM professionals p WHERE p.id = ? AND ${s.sql}`, profId, ...s.params)) fail(404, 'Profissional não encontrado.');
}
function assertRegionInScope(req, regionId) {
  if (req.user.role === 'regional' && !q.get('SELECT 1 AS x FROM user_regions WHERE user_id = ? AND region_id = ?', req.user.id, regionId)) fail(403, 'Região fora do seu escopo.');
}

// ---------------- Métricas do negócio ----------------
r.get('/metrics', h((req, res) => {
  const ps = profScope(req);
  const us = regionScope(req, 'u.region_id');
  const subs = q.all(`SELECT s.status, s.cycle, s.amount_cents, pl.code, pl.name FROM subscriptions s JOIN plans pl ON pl.id = s.plan_id
    JOIN professionals p ON p.id = s.professional_id WHERE s.status IN ('trialing','active','past_due') AND ${ps.sql}`, ...ps.params);
  const paying = subs.filter((s) => s.status === 'active' || s.status === 'past_due');
  const mrr = paying.reduce((acc, s) => acc + (s.cycle === 'yearly' ? s.amount_cents / 12 : s.amount_cents), 0);
  const byPlan = {};
  for (const s of subs) byPlan[s.name] = (byPlan[s.name] || 0) + 1;
  const subQ = (cond, ...args) => q.get(`SELECT COUNT(*) AS n FROM subscriptions s JOIN professionals p ON p.id = s.professional_id WHERE ${cond} AND ${ps.sql}`, ...args, ...ps.params).n;
  const activeStart = subQ("s.status IN ('active','past_due','canceled','expired') AND s.created_at < ?", daysAgo(30));
  const churned = subQ("s.status IN ('canceled','expired') AND s.updated_at >= ? AND s.trial_ends_at IS NULL", daysAgo(30));
  const profCount = (cond) => q.get(`SELECT COUNT(*) AS n FROM professionals p WHERE ${cond} AND ${ps.sql}`, ...ps.params).n;
  const statQ = (col) => q.get(`SELECT COALESCE(SUM(st.${col}),0) AS n FROM profile_stats st JOIN professionals p ON p.id = st.professional_id WHERE st.day >= ? AND ${ps.sql}`, daysAgo(30).slice(0, 10), ...ps.params).n;

  res.json({
    billingMode: billingMode(),
    mrrCents: Math.round(mrr),
    arrCents: Math.round(mrr * 12),
    revenue30Cents: q.get(`SELECT COALESCE(SUM(i.amount_cents),0) AS v FROM invoices i JOIN professionals p ON p.id = i.professional_id
      WHERE i.status = 'paid' AND i.paid_at >= ? AND ${ps.sql}`, daysAgo(30), ...ps.params).v,
    subscribers: { paying: paying.length, trialing: subs.filter((s) => s.status === 'trialing').length, pastDue: subs.filter((s) => s.status === 'past_due').length, byPlan },
    churnRate: activeStart ? Math.round((churned / activeStart) * 1000) / 10 : 0,
    users: {
      clients: q.get(`SELECT COUNT(*) AS n FROM users u WHERE u.role = 'client' AND ${us.sql}`, ...us.params).n,
      professionals: profCount('1=1'),
      activeProfessionals: profCount("p.status = 'active'"),
      pendingApproval: profCount("p.status = 'pending'"),
    },
    marketplace: {
      leads30: q.get(`SELECT COUNT(*) AS n FROM leads l JOIN professionals p ON p.id = l.professional_id WHERE l.created_at >= ? AND ${ps.sql}`, daysAgo(30), ...ps.params).n,
      views30: statQ('views'),
      whatsapp30: statQ('whatsapp_clicks'),
      reportedReviews: q.get(`SELECT COUNT(*) AS n FROM reviews rv JOIN professionals p ON p.id = rv.professional_id WHERE rv.status = 'reported' AND ${ps.sql}`, ...ps.params).n,
      waitlist: q.get(`SELECT COUNT(*) AS n FROM waitlist w WHERE ${regionScope(req, 'w.region_id').sql}`, ...(req.scope || [])).n,
    },
    signups: q.all(`SELECT substr(u.created_at,1,10) AS day, SUM(u.role = 'client') AS clients, SUM(u.role = 'professional') AS professionals
      FROM users u WHERE u.created_at >= ? AND ${us.sql} GROUP BY day ORDER BY day`, daysAgo(30), ...us.params),
    topCategories: q.all(`SELECT c.name, COUNT(p.id) AS professionals,
        (SELECT COUNT(*) FROM leads l JOIN professionals p2 ON p2.id = l.professional_id WHERE p2.category_id = c.id AND ${profScope(req, 'p2').sql}) AS leads
      FROM categories c LEFT JOIN professionals p ON p.category_id = c.id AND p.status = 'active' AND ${ps.sql}
      GROUP BY c.id ORDER BY leads DESC, professionals DESC LIMIT 8`, ...ps.params, ...ps.params),
    byRegion: req.scope && req.scope.length === 1 ? null : q.all(`SELECT rg.id, rg.short_name AS name, rg.status,
        (SELECT COUNT(*) FROM professionals p JOIN cities ci ON ci.id = p.city_id WHERE ci.region_id = rg.id AND p.status = 'active') AS professionals,
        (SELECT COUNT(*) FROM waitlist w WHERE w.region_id = rg.id) AS waitlist
      FROM regions rg WHERE ${regionScope(req, 'rg.id').sql} ORDER BY professionals DESC, waitlist DESC, rg.short_name`, ...(req.scope || [])),
  });
}));

// ---------------- Profissionais ----------------
r.get('/professionals', h((req, res) => {
  const { status, q: s } = req.query;
  const ps = profScope(req);
  const where = [ps.sql]; const params = [...ps.params];
  if (status) { where.push('p.status = ?'); params.push(String(status)); }
  if (s) { where.push('(p.display_name LIKE ? OR u.email LIKE ? OR u.name LIKE ?)'); params.push(`%${s}%`, `%${s}%`, `%${s}%`); }
  res.json(q.all(`SELECT p.id, p.slug, p.display_name, p.status, p.verified, p.rating_avg, p.rating_count, p.created_at, p.whatsapp, p.rejection_reason,
      u.name AS owner, u.email, c.name AS category, n.name AS neighborhood, ci.name AS city, rg.short_name AS region, rg.id AS region_id,
      (SELECT pl.name FROM subscriptions s JOIN plans pl ON pl.id = s.plan_id WHERE s.professional_id = p.id AND s.status IN ('trialing','active','past_due') ORDER BY s.created_at DESC LIMIT 1) AS plan,
      (SELECT COUNT(*) FROM leads l WHERE l.professional_id = p.id) AS leads
    FROM professionals p JOIN users u ON u.id = p.user_id LEFT JOIN categories c ON c.id = p.category_id LEFT JOIN neighborhoods n ON n.id = p.neighborhood_id
      LEFT JOIN cities ci ON ci.id = p.city_id LEFT JOIN regions rg ON rg.id = ci.region_id
    WHERE ${where.join(' AND ')} ORDER BY CASE p.status WHEN 'pending' THEN 0 ELSE 1 END, p.created_at DESC LIMIT 500`, ...params));
}));

r.patch('/professionals/:id', h((req, res) => {
  assertProfInScope(req, req.params.id);
  const p = q.get(`SELECT p.*, u.email, ci.region_id FROM professionals p JOIN users u ON u.id = p.user_id LEFT JOIN cities ci ON ci.id = p.city_id WHERE p.id = ?`, req.params.id);
  const d = z.object({
    status: z.enum(['pending', 'active', 'suspended', 'rejected']).optional(),
    verified: z.boolean().optional(),
    rejection_reason: z.string().trim().max(500).optional(),
  }).parse(req.body);
  if (d.status === 'rejected' && !d.rejection_reason) fail(400, 'Informe o motivo da reprovação para orientar o profissional.');
  update('professionals', p.id, { ...d, updated_at: now() });
  audit(req.user, 'professional.update', 'professional', p.id, d);
  if (d.status && d.status !== p.status) {
    const region = regionById(p.region_id);
    const msg = {
      active: `Sua vitrine foi aprovada e já está visível para os clientes! ${regionUrl(region, req)}/p/${p.slug}`,
      rejected: `Sua vitrine precisa de ajustes: ${d.rejection_reason}. Corrija no painel para nova análise.`,
      suspended: 'Sua vitrine foi suspensa. Entre em contato com o suporte.',
    }[d.status];
    if (msg) sendMail(p.email, `Vitrine ${region?.short_name || ''}: atualização da sua vitrine`.replace('  ', ' '), msg);
  }
  res.json({ ok: true });
}));

/** Concede um plano de cortesia (parcerias, embaixadores, suporte). */
r.post('/professionals/:id/grant-plan', adminOnly, h((req, res) => {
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

// ---------------- Usuários (admin/master) ----------------
r.get('/users', adminOnly, h((req, res) => {
  const { role, q: s } = req.query;
  const us = regionScope(req, 'u.region_id');
  const where = [us.sql]; const params = [...us.params];
  if (role) { where.push('u.role = ?'); params.push(String(role)); }
  if (s) { where.push('(u.name LIKE ? OR u.email LIKE ?)'); params.push(`%${s}%`, `%${s}%`); }
  res.json(q.all(`SELECT u.id, u.name, u.email, u.role, u.phone, u.status, u.created_at, u.last_login_at, rg.short_name AS region,
      (SELECT group_concat(r2.short_name, ', ') FROM user_regions ur JOIN regions r2 ON r2.id = ur.region_id WHERE ur.user_id = u.id) AS managed_regions
    FROM users u LEFT JOIN regions rg ON rg.id = u.region_id WHERE ${where.join(' AND ')} ORDER BY u.created_at DESC LIMIT 500`, ...params));
}));

r.patch('/users/:id', adminOnly, h((req, res) => {
  const u = q.get('SELECT * FROM users WHERE id = ?', req.params.id);
  if (!u) fail(404, 'Usuário não encontrado.');
  const d = z.object({
    status: z.enum(['active', 'suspended']).optional(),
    role: z.enum(['client', 'professional', 'regional', 'admin', 'master']).optional(),
    regions: z.array(z.coerce.number().int()).max(50).optional(),
  }).parse(req.body);
  if (u.id === req.user.id) fail(400, 'Você não pode alterar a própria conta por aqui.');
  if (u.role === 'master' && req.user.role !== 'master') fail(403, 'Apenas o master pode alterar outro master.');
  if ((d.role || d.regions) && req.user.role !== 'master') fail(403, 'Apenas o master pode alterar papéis de acesso.');
  if (d.role === 'professional' && !q.get('SELECT 1 AS x FROM professionals WHERE user_id = ?', u.id)) fail(400, 'Este usuário não tem perfil profissional.');
  const role = d.role || u.role;
  if (role === 'regional' && !(d.regions?.length || q.get('SELECT 1 AS x FROM user_regions WHERE user_id = ?', u.id))) {
    fail(400, 'Dados inválidos', { fields: { regions: 'Escolha ao menos uma região para o gestor regional' } });
  }
  const { regions, ...fields } = d;
  tx(() => {
    update('users', u.id, { ...fields, updated_at: now() });
    if (regions) {
      q.run('DELETE FROM user_regions WHERE user_id = ?', u.id);
      for (const id of regions) if (regionById(id)) q.run('INSERT INTO user_regions (user_id, region_id) VALUES (?, ?)', u.id, id);
    }
  });
  audit(req.user, 'user.update', 'user', u.id, d);
  res.json({ ok: true });
}));

// ---------------- Regiões, cidades e bairros ----------------
const regionCols = `rg.*,
  (SELECT group_concat(domain, ' ') FROM region_domains d WHERE d.region_id = rg.id) AS domains,
  (SELECT COUNT(*) FROM cities ci WHERE ci.region_id = rg.id) AS cities,
  (SELECT COUNT(*) FROM professionals p JOIN cities ci ON ci.id = p.city_id WHERE ci.region_id = rg.id AND p.status = 'active') AS professionals,
  (SELECT COUNT(*) FROM waitlist w WHERE w.region_id = rg.id) AS waitlist,
  (SELECT group_concat(u.name, ', ') FROM user_regions ur JOIN users u ON u.id = ur.user_id WHERE ur.region_id = rg.id AND u.role = 'regional') AS managers`;

r.get('/regions', h((req, res) => {
  const s = req.user.role === 'regional' ? regionScope(req, 'rg.id') : { sql: '1=1', params: [] };
  res.json(q.all(`SELECT ${regionCols} FROM regions rg WHERE ${s.sql} ORDER BY rg.status = 'active' DESC, rg.short_name`, ...s.params)
    .map((x) => ({ ...x, domains: x.domains ? x.domains.split(' ') : [], url: regionUrl(x, req) })));
}));

const domainRe = /^(?=.{3,253}$)([a-z0-9-]+\.)+[a-z]{2,}$/;
const regionSchema = z.object({
  name: z.string().trim().min(2).max(80),
  short_name: z.string().trim().min(2).max(40),
  state: z.string().trim().length(2).transform((s) => s.toUpperCase()),
  status: z.enum(['active', 'soon', 'hidden']),
  lat: z.coerce.number().min(-90).max(90).nullable().optional(),
  lng: z.coerce.number().min(-180).max(180).nullable().optional(),
  zoom: z.coerce.number().int().min(6).max(16).default(11),
  seo_title: z.string().trim().max(120).nullable().optional(),
  seo_description: z.string().trim().max(300).nullable().optional(),
  domains: z.array(z.string().trim().toLowerCase().regex(domainRe, 'Domínio inválido')).max(20).default([]),
});
function saveDomains(regionId, domains) {
  q.run('DELETE FROM region_domains WHERE region_id = ?', regionId);
  for (const d of domains) {
    const other = q.get('SELECT region_id FROM region_domains WHERE domain = ?', d);
    if (other) fail(409, `O domínio ${d} já pertence a outra região.`);
    q.run('INSERT INTO region_domains (domain, region_id) VALUES (?, ?)', d, regionId);
  }
}

r.post('/regions', masterOnly, h((req, res) => {
  const { domains, ...d } = regionSchema.parse(req.body);
  const slug = slugify(d.short_name).replace(/-/g, '');
  if (q.get('SELECT 1 AS x FROM regions WHERE slug = ?', slug)) fail(409, 'Já existe uma região com esse nome.');
  let id;
  tx(() => {
    id = Number(insert('regions', { ...d, slug, primary_domain: domains[0] || null }).lastInsertRowid);
    saveDomains(id, domains);
  });
  invalidateRegions();
  audit(req.user, 'region.create', 'region', String(id), { ...d, domains });
  res.status(201).json({ id });
}));

r.put('/regions/:id', masterOnly, h((req, res) => {
  const region = regionById(req.params.id) || fail(404, 'Região não encontrada.');
  const { domains, ...d } = regionSchema.parse(req.body);
  tx(() => {
    update('regions', region.id, { ...d, primary_domain: domains[0] || null });
    saveDomains(region.id, domains);
  });
  invalidateRegions();
  audit(req.user, 'region.update', 'region', String(region.id), { ...d, domains });
  res.json({ ok: true });
}));

r.get('/regions/:id/cities', h((req, res) => {
  assertRegionInScope(req, Number(req.params.id));
  res.json(q.all(`SELECT ci.*,
      (SELECT COUNT(*) FROM neighborhoods n WHERE n.city_id = ci.id) AS neighborhoods,
      (SELECT COUNT(*) FROM professionals p WHERE p.city_id = ci.id) AS professionals
    FROM cities ci WHERE ci.region_id = ? ORDER BY ci.is_hub DESC, ci.name`, Number(req.params.id)));
}));

const citySchema = z.object({
  region_id: z.coerce.number().int(),
  name: z.string().trim().min(2).max(60),
  state: z.string().trim().length(2).transform((s) => s.toUpperCase()),
  lat: z.coerce.number().min(-90).max(90).nullable().optional(),
  lng: z.coerce.number().min(-180).max(180).nullable().optional(),
  is_hub: z.boolean().default(false),
  active: z.boolean().default(true),
});
r.post('/cities', masterOnly, h((req, res) => {
  const d = citySchema.parse(req.body);
  if (!regionById(d.region_id)) fail(400, 'Região inválida.');
  const info = insert('cities', { ...d, slug: slugify(`${d.name}-${d.state}`) });
  audit(req.user, 'city.create', 'city', String(info.lastInsertRowid), d);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
}));
r.put('/cities/:id', masterOnly, h((req, res) => {
  const d = citySchema.parse(req.body);
  if (!q.get('SELECT 1 AS x FROM cities WHERE id = ?', Number(req.params.id))) fail(404, 'Cidade não encontrada.');
  if (!regionById(d.region_id)) fail(400, 'Região inválida.');
  update('cities', Number(req.params.id), { ...d, slug: slugify(`${d.name}-${d.state}`) });
  audit(req.user, 'city.update', 'city', req.params.id, d);
  res.json({ ok: true });
}));

function cityInScope(req, cityId) {
  const city = q.get('SELECT id, region_id FROM cities WHERE id = ?', cityId);
  if (!city) fail(404, 'Cidade não encontrada.');
  assertRegionInScope(req, city.region_id);
  return city;
}
r.get('/cities/:id/neighborhoods', h((req, res) => {
  cityInScope(req, Number(req.params.id));
  res.json(q.all(`SELECT n.*, (SELECT COUNT(*) FROM professionals p WHERE p.neighborhood_id = n.id) AS professionals
    FROM neighborhoods n WHERE n.city_id = ? ORDER BY n.name`, Number(req.params.id)));
}));
r.post('/neighborhoods', h((req, res) => {
  const d = z.object({ city_id: z.coerce.number().int(), name: z.string().trim().min(2).max(60), lat: z.coerce.number().optional(), lng: z.coerce.number().optional() }).parse(req.body);
  cityInScope(req, d.city_id);
  const info = insert('neighborhoods', d);
  audit(req.user, 'neighborhood.create', 'neighborhood', String(info.lastInsertRowid), d);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
}));
r.delete('/neighborhoods/:id', h((req, res) => {
  const n = q.get('SELECT * FROM neighborhoods WHERE id = ?', Number(req.params.id)) || fail(404, 'Bairro não encontrado.');
  cityInScope(req, n.city_id);
  if (q.get('SELECT 1 AS x FROM professionals WHERE neighborhood_id = ?', n.id)) fail(409, 'Há profissionais cadastrados neste bairro.');
  q.run('DELETE FROM neighborhoods WHERE id = ?', n.id);
  audit(req.user, 'neighborhood.delete', 'neighborhood', String(n.id), { name: n.name });
  res.json({ ok: true });
}));

// ---------------- Lista de espera (regiões em breve) ----------------
r.get('/waitlist', h((req, res) => {
  const s = regionScope(req, 'w.region_id');
  const type = req.query.type ? String(req.query.type) : null;
  res.json(q.all(`SELECT w.*, rg.short_name AS region FROM waitlist w JOIN regions rg ON rg.id = w.region_id
    WHERE ${s.sql} ${type ? 'AND w.type = ?' : ''} ORDER BY w.created_at DESC LIMIT 2000`, ...s.params, ...(type ? [type] : [])));
}));

// ---------------- Categorias ----------------
r.get('/categories', (_req, res) => res.json(q.all(`SELECT c.*, (SELECT COUNT(*) FROM professionals p WHERE p.category_id = c.id) AS total FROM categories c ORDER BY c.sort, c.name`)));
const catSchema = z.object({ name: z.string().trim().min(2).max(60), icon: z.string().trim().max(40).optional(), active: z.boolean().default(true), sort: z.coerce.number().int().default(0) });
r.post('/categories', adminOnly, h((req, res) => {
  const d = catSchema.parse(req.body);
  const info = insert('categories', { ...d, slug: slugify(d.name) });
  audit(req.user, 'category.create', 'category', String(info.lastInsertRowid), d);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
}));
r.put('/categories/:id', adminOnly, h((req, res) => {
  const d = catSchema.parse(req.body);
  update('categories', Number(req.params.id), { ...d, slug: slugify(d.name) });
  audit(req.user, 'category.update', 'category', req.params.id, d);
  res.json({ ok: true });
}));

// ---------------- Planos (master) ----------------
r.get('/plans', adminOnly, (_req, res) => res.json(listPlans(false)));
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
      maxServiceCities: z.coerce.number().int().min(1).max(99).default(1),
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

// ---------------- Financeiro (admin/master) ----------------
r.get('/subscriptions', adminOnly, (req, res) => {
  const ps = profScope(req);
  res.json(q.all(`SELECT s.id, s.status, s.cycle, s.amount_cents, s.provider, s.current_period_end, s.trial_ends_at, s.canceled_at, s.created_at,
      pl.name AS plan, p.display_name, p.slug, u.email
    FROM subscriptions s JOIN plans pl ON pl.id = s.plan_id JOIN professionals p ON p.id = s.professional_id JOIN users u ON u.id = p.user_id
    WHERE s.status <> 'pending' AND ${ps.sql} ORDER BY s.created_at DESC LIMIT 500`, ...ps.params));
});
r.get('/invoices', adminOnly, (req, res) => {
  const ps = profScope(req);
  res.json(q.all(`SELECT i.*, p.display_name FROM invoices i JOIN professionals p ON p.id = i.professional_id
    WHERE ${ps.sql} ORDER BY i.created_at DESC LIMIT 500`, ...ps.params));
});

// ---------------- Moderação de avaliações ----------------
r.get('/reviews', (req, res) => {
  const status = req.query.status ? String(req.query.status) : null;
  const ps = profScope(req);
  res.json(q.all(`SELECT r.*, p.display_name, p.slug FROM reviews r JOIN professionals p ON p.id = r.professional_id
    WHERE ${ps.sql} ${status ? 'AND r.status = ?' : ''} ORDER BY CASE r.status WHEN 'reported' THEN 0 ELSE 1 END, r.created_at DESC LIMIT 500`,
  ...ps.params, ...(status ? [status] : [])));
});
r.patch('/reviews/:id', h((req, res) => {
  const rv = q.get('SELECT * FROM reviews WHERE id = ?', req.params.id);
  if (!rv) fail(404, 'Avaliação não encontrada.');
  assertProfInScope(req, rv.professional_id);
  const { status } = z.object({ status: z.enum(['published', 'removed']) }).parse(req.body);
  update('reviews', rv.id, { status });
  recomputeRating(rv.professional_id);
  audit(req.user, `review.${status}`, 'review', rv.id);
  res.json({ ok: true });
}));

// ---------------- Auditoria e configurações ----------------
r.get('/audit', adminOnly, (_req, res) => res.json(q.all('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 300')));

r.get('/settings', masterOnly, (_req, res) => res.json({
  require_approval: getSetting('require_approval', true),
  announcement: getSetting('announcement', ''),
  default_region: getSetting('default_region', 'aracatuba'),
  billingMode: billingMode(),
}));
r.put('/settings', masterOnly, h((req, res) => {
  const d = z.object({ require_approval: z.boolean(), announcement: z.string().max(200), default_region: z.string().optional() }).parse(req.body);
  setSetting('require_approval', d.require_approval);
  setSetting('announcement', d.announcement);
  if (d.default_region) {
    if (!q.get('SELECT 1 AS x FROM regions WHERE slug = ?', d.default_region)) fail(400, 'Região padrão inválida.');
    setSetting('default_region', d.default_region);
    invalidateRegions();
  }
  audit(req.user, 'settings.update', 'settings', null, d);
  res.json({ ok: true });
}));

export default r;
