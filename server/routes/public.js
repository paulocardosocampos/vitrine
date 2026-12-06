import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import QRCode from 'qrcode';
import { q, insert, update, uid, getSetting } from '../db.js';
import { h, fail, requireAuth } from '../http.js';
import { listPlans, entitlements } from '../billing.js';
import { config, billingMode } from '../config.js';
import { upsertCustomer, recomputeRating } from '../domain.js';
import { sendMail } from '../mailer.js';

const r = Router();
/** "Mariana Costa" -> "Mariana C." (privacidade do avaliador). */
const publicName = (n) => { const [a, ...b] = n.trim().split(/\s+/); return b.length ? `${a} ${b[b.length - 1][0].toUpperCase()}.` : a; };
const formLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 15, message: { error: 'Muitas solicitações. Tente mais tarde.' } });

const ACTIVE_SUB = `EXISTS (SELECT 1 FROM subscriptions s JOIN plans pl ON pl.id = s.plan_id
  WHERE s.professional_id = p.id AND s.status IN ('trialing','active','past_due') AND json_extract(pl.features, '$.%F') = 1)`;
const featuredSql = ACTIVE_SUB.replace('%F', 'featured');
const badgeSql = ACTIVE_SUB.replace('%F', 'verifiedBadge');

const CARD_COLS = `p.id, p.slug, p.display_name, p.headline, p.avatar_url, p.cover_url, p.rating_avg, p.rating_count,
  p.verified, p.attends_at_home, c.name AS category, c.slug AS category_slug, n.name AS neighborhood, n.lat, n.lng,
  ci.name AS city, ${featuredSql} AS featured, ${badgeSql} AS premium_badge,
  (SELECT MIN(price_cents) FROM services sv WHERE sv.professional_id = p.id AND sv.active = 1 AND sv.price_cents > 0) AS min_price_cents`;
const FROM = `FROM professionals p
  LEFT JOIN categories c ON c.id = p.category_id
  LEFT JOIN neighborhoods n ON n.id = p.neighborhood_id
  LEFT JOIN cities ci ON ci.id = p.city_id`;

r.get('/meta', h((_req, res) => {
  res.json({
    appName: config.appName,
    billingMode: billingMode(),
    supportWhatsapp: config.supportWhatsapp,
    categories: q.all(`SELECT c.id, c.name, c.slug, c.icon,
      (SELECT COUNT(*) FROM professionals p WHERE p.category_id = c.id AND p.status = 'active') AS total
      FROM categories c WHERE c.active = 1 ORDER BY c.sort, c.name`),
    cities: q.all('SELECT id, name, state, slug, lat, lng FROM cities WHERE active = 1 ORDER BY name'),
    neighborhoods: q.all('SELECT id, city_id, name, lat, lng FROM neighborhoods ORDER BY name'),
    stats: {
      professionals: q.get("SELECT COUNT(*) AS n FROM professionals WHERE status = 'active'").n,
      reviews: q.get("SELECT COUNT(*) AS n FROM reviews WHERE status = 'published'").n,
      leads: q.get('SELECT COUNT(*) AS n FROM leads').n,
    },
    announcement: getSetting('announcement', ''),
  });
}));

r.get('/plans', (_req, res) => res.json(listPlans()));

r.get('/professionals', h((req, res) => {
  const f = z.object({
    q: z.string().trim().max(80).optional(),
    category: z.string().optional(),
    neighborhood: z.coerce.number().int().optional(),
    city: z.coerce.number().int().optional(),
    minRating: z.coerce.number().min(0).max(5).optional(),
    atHome: z.enum(['1']).optional(),
    sort: z.enum(['relevance', 'rating', 'reviews', 'newest', 'price']).default('relevance'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(48).default(12),
    ids: z.string().optional(),
  }).parse(req.query);

  const where = ["p.status = 'active'"];
  const params = [];
  if (f.q) {
    where.push(`(p.display_name LIKE ? OR p.headline LIKE ? OR p.bio LIKE ? OR c.name LIKE ?
      OR EXISTS (SELECT 1 FROM services sv WHERE sv.professional_id = p.id AND sv.name LIKE ?))`);
    params.push(...Array(5).fill(`%${f.q}%`));
  }
  if (f.category) { where.push('c.slug = ?'); params.push(f.category); }
  if (f.neighborhood) { where.push('p.neighborhood_id = ?'); params.push(f.neighborhood); }
  if (f.city) { where.push('p.city_id = ?'); params.push(f.city); }
  if (f.minRating) { where.push('p.rating_avg >= ?'); params.push(f.minRating); }
  if (f.atHome) where.push('p.attends_at_home = 1');
  if (f.ids) {
    const ids = f.ids.split(',').slice(0, 50);
    where.push(`p.id IN (${ids.map(() => '?').join(',')})`); params.push(...ids);
  }

  const order = {
    relevance: 'featured DESC, p.verified DESC, (p.rating_avg * MIN(p.rating_count, 20)) DESC, p.created_at DESC',
    rating: 'p.rating_avg DESC, p.rating_count DESC',
    reviews: 'p.rating_count DESC',
    newest: 'p.created_at DESC',
    price: 'min_price_cents IS NULL, min_price_cents ASC',
  }[f.sort];

  const W = where.join(' AND ');
  const total = q.get(`SELECT COUNT(*) AS n ${FROM} WHERE ${W}`, ...params).n;
  const items = q.all(`SELECT ${CARD_COLS} ${FROM} WHERE ${W} ORDER BY ${order} LIMIT ? OFFSET ?`, ...params, f.limit, (f.page - 1) * f.limit);
  res.json({ items, total, page: f.page, pages: Math.max(1, Math.ceil(total / f.limit)) });
}));

function findActive(slug) {
  const p = q.get(`SELECT ${CARD_COLS}, p.bio, p.whatsapp, p.instagram, p.website, p.attends_at_place, p.business_hours, p.created_at, p.user_id
    ${FROM} WHERE (p.slug = ? OR p.id = ?) AND p.status = 'active'`, slug, slug);
  if (!p) fail(404, 'Profissional não encontrado.');
  return p;
}

r.get('/professionals/:slug', h((req, res) => {
  const p = findActive(req.params.slug);
  const { features } = entitlements(p.id);
  const { user_id, ...pub } = p;
  res.json({
    ...pub,
    business_hours: p.business_hours ? JSON.parse(p.business_hours) : null,
    canBook: !!features.agenda,
    isOwner: req.user?.id === user_id,
    services: q.all('SELECT id, name, description, price_cents, price_type, duration_min FROM services WHERE professional_id = ? AND active = 1 ORDER BY sort, name', p.id),
    gallery: q.all('SELECT id, url, caption FROM gallery WHERE professional_id = ? ORDER BY sort, created_at', p.id),
    reviews: q.all("SELECT id, author_name, rating, comment, reply, replied_at, created_at FROM reviews WHERE professional_id = ? AND status <> 'removed' ORDER BY created_at DESC LIMIT 50", p.id),
    ratingBreakdown: q.all("SELECT rating, COUNT(*) AS n FROM reviews WHERE professional_id = ? AND status <> 'removed' GROUP BY rating", p.id),
    isFavorite: req.user ? !!q.get('SELECT 1 AS x FROM favorites WHERE user_id = ? AND professional_id = ?', req.user.id, p.id) : false,
    myReview: req.user ? q.get('SELECT id, rating, comment FROM reviews WHERE professional_id = ? AND client_user_id = ?', p.id, req.user.id) || null : null,
    similar: q.all(`SELECT ${CARD_COLS} ${FROM} WHERE p.status = 'active' AND p.category_id = (SELECT category_id FROM professionals WHERE id = ?) AND p.id <> ? ORDER BY featured DESC, p.rating_avg DESC LIMIT 4`, p.id, p.id),
  });
}));

function track(profId, field) {
  const day = new Date().toISOString().slice(0, 10);
  q.run(`INSERT INTO profile_stats (professional_id, day, ${field}) VALUES (?, ?, 1)
    ON CONFLICT(professional_id, day) DO UPDATE SET ${field} = ${field} + 1`, profId, day);
}
const trackLimiter = rateLimit({ windowMs: 60 * 1000, limit: 30 });
r.post('/professionals/:slug/track', trackLimiter, h((req, res) => {
  const { event } = z.object({ event: z.enum(['view', 'whatsapp']) }).parse(req.body);
  const p = findActive(req.params.slug);
  if (req.user?.id !== p.user_id) track(p.id, event === 'view' ? 'views' : 'whatsapp_clicks');
  res.json({ ok: true });
}));

const leadSchema = z.object({
  name: z.string().trim().min(2, 'Informe seu nome').max(80),
  phone: z.string().transform((s) => s.replace(/\D/g, '')).pipe(z.string().min(10, 'Telefone inválido').max(13)),
  email: z.string().trim().email('E-mail inválido').optional().or(z.literal('')),
  serviceId: z.string().optional().or(z.literal('')),
  desiredDate: z.string().max(30).optional().or(z.literal('')),
  message: z.string().trim().max(1000).optional(),
  consent: z.literal(true, { message: 'Autorize o contato' }),
});

r.post('/professionals/:slug/leads', formLimiter, h((req, res) => {
  const d = leadSchema.parse(req.body);
  const p = findActive(req.params.slug);
  if (req.user?.id === p.user_id) fail(400, 'Você não pode solicitar orçamento para si mesmo.');
  const service = d.serviceId ? q.get('SELECT id, name FROM services WHERE id = ? AND professional_id = ?', d.serviceId, p.id) : null;
  const customerId = upsertCustomer(p.id, { name: d.name, phone: d.phone, email: d.email || null, userId: req.user?.id });
  const id = uid();
  insert('leads', {
    id, professional_id: p.id, client_user_id: req.user?.id ?? null, customer_id: customerId, service_id: service?.id ?? null,
    name: d.name, phone: d.phone, email: d.email || null, message: d.message, desired_date: d.desiredDate || null,
  });
  const owner = q.get('SELECT email FROM users WHERE id = ?', p.user_id);
  sendMail(owner.email, 'Novo pedido de orçamento!', `${d.name} pediu um orçamento${service ? ` para "${service.name}"` : ''}. Acesse seu painel: ${config.appUrl}/painel/pedidos`);
  res.status(201).json({ id, whatsapp: p.whatsapp });
}));

r.post('/professionals/:slug/reviews', requireAuth, formLimiter, h((req, res) => {
  const d = z.object({ rating: z.coerce.number().int().min(1).max(5), comment: z.string().trim().min(10, 'Conte um pouco mais (mín. 10 caracteres)').max(1000) }).parse(req.body);
  const p = findActive(req.params.slug);
  if (p.user_id === req.user.id) fail(400, 'Você não pode avaliar o próprio perfil.');
  const existing = q.get('SELECT id FROM reviews WHERE professional_id = ? AND client_user_id = ?', p.id, req.user.id);
  if (existing) {
    update('reviews', existing.id, { rating: d.rating, comment: d.comment, status: 'published', created_at: new Date().toISOString() });
  } else {
    insert('reviews', { id: uid(), professional_id: p.id, client_user_id: req.user.id, author_name: publicName(req.user.name), rating: d.rating, comment: d.comment });
  }
  recomputeRating(p.id);
  res.status(201).json({ ok: true });
}));

// ---------- Página pública de pagamento (link de pagamento) ----------
r.get('/pay/:id', h(async (req, res) => {
  const l = q.get(`SELECT l.id, l.title, l.description, l.amount_cents, l.status, l.pix_payload, l.mp_url, l.created_at,
    p.display_name, p.avatar_url, p.slug FROM payment_links l JOIN professionals p ON p.id = l.professional_id WHERE l.id = ?`, req.params.id);
  if (!l) fail(404, 'Link de pagamento não encontrado.');
  const qr = l.pix_payload && l.status === 'open' ? await QRCode.toDataURL(l.pix_payload, { margin: 1, width: 280 }) : null;
  res.json({ ...l, pix_qr: qr });
}));

export default r;
