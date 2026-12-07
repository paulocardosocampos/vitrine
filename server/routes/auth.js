import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import rateLimit from 'express-rate-limit';
import { q, insert, update, uid, tx, audit, uniqueSlug, getSetting } from '../db.js';
import { h, fail, startSession, endSession, requireAuth } from '../http.js';
import { entitlements } from '../billing.js';
import { sendMail } from '../mailer.js';
import { requestOrigin } from '../region.js';

const r = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, message: { error: 'Muitas tentativas. Aguarde alguns minutos.' } });

const password = z.string().min(8, 'Mínimo de 8 caracteres').max(100).regex(/[A-Za-z]/, 'Use letras e números').regex(/\d/, 'Use letras e números');
const phone = z.string().trim().transform((s) => s.replace(/\D/g, '')).pipe(z.string().min(10, 'Telefone inválido').max(13));

const registerSchema = z.object({
  type: z.enum(['client', 'professional']),
  name: z.string().trim().min(2, 'Informe seu nome').max(80),
  email: z.string().trim().toLowerCase().email('E-mail inválido'),
  password,
  phone: phone.optional(),
  acceptTerms: z.literal(true, { message: 'É preciso aceitar os termos' }),
  marketingOptIn: z.boolean().optional(),
  // somente profissional
  displayName: z.string().trim().min(2).max(80).optional(),
  categoryId: z.coerce.number().int().optional(),
  cityId: z.coerce.number().int().optional(),
  neighborhoodId: z.coerce.number().int().optional(),
});

export function meResponse(userId) {
  const user = q.get('SELECT id, name, email, role, phone, avatar_url, status, created_at FROM users WHERE id = ?', userId);
  if (!user) return null;
  const prof = q.get('SELECT id, slug, display_name, status, avatar_url FROM professionals WHERE user_id = ?', userId);
  let plan = null;
  if (prof) {
    const e = entitlements(prof.id);
    plan = { code: e.plan.code, name: e.plan.name, features: e.features, status: e.subscription?.status || 'free', periodEnd: e.subscription?.current_period_end || null };
  }
  const managedRegions = user.role === 'regional'
    ? q.all('SELECT rg.id, rg.short_name FROM user_regions ur JOIN regions rg ON rg.id = ur.region_id WHERE ur.user_id = ? ORDER BY rg.short_name', user.id)
    : null;
  return { user, professional: prof || null, plan, managedRegions };
}

r.post('/register', limiter, h((req, res) => {
  const d = registerSchema.parse(req.body);
  if (q.get('SELECT 1 AS x FROM users WHERE email = ?', d.email)) fail(409, 'Este e-mail já está cadastrado. Faça login.');
  if (d.type === 'professional') {
    if (!d.phone) fail(400, 'Dados inválidos', { fields: { phone: 'WhatsApp obrigatório' } });
    if (!d.categoryId) fail(400, 'Dados inválidos', { fields: { categoryId: 'Selecione uma categoria' } });
    if (!d.cityId) fail(400, 'Dados inválidos', { fields: { cityId: 'Selecione sua cidade' } });
  }
  const userId = uid();
  tx(() => {
    insert('users', {
      id: userId, name: d.name, email: d.email, password_hash: bcrypt.hashSync(d.password, 11),
      role: d.type === 'professional' ? 'professional' : 'client', phone: d.phone, marketing_opt_in: !!d.marketingOptIn, region_id: req.region.id,
    });
    if (d.type === 'professional') {
      // a cidade-base precisa pertencer à região do domínio acessado; bairro é opcional
      const city = q.get('SELECT id FROM cities WHERE id = ? AND region_id = ? AND active = 1', d.cityId, req.region.id);
      if (!city) fail(400, 'Dados inválidos', { fields: { cityId: 'Cidade inválida para esta região' } });
      const nb = d.neighborhoodId ? q.get('SELECT id FROM neighborhoods WHERE id = ? AND city_id = ?', d.neighborhoodId, city.id) : null;
      if (d.neighborhoodId && !nb) fail(400, 'Dados inválidos', { fields: { neighborhoodId: 'Bairro inválido' } });
      if (!q.get('SELECT 1 AS x FROM categories WHERE id = ? AND active = 1', d.categoryId)) fail(400, 'Categoria inválida.');
      const displayName = d.displayName || d.name;
      insert('professionals', {
        id: uid(), user_id: userId, slug: uniqueSlug('professionals', displayName), display_name: displayName,
        category_id: d.categoryId, neighborhood_id: nb?.id ?? null, city_id: city.id, whatsapp: d.phone,
        status: getSetting('require_approval', true) ? 'pending' : 'active',
      });
    }
  });
  const user = q.get('SELECT * FROM users WHERE id = ?', userId);
  audit(user, 'user.register', 'user', userId, { type: d.type });
  startSession(res, user);
  sendMail(d.email, `Bem-vindo(a) à Vitrine ${req.region.short_name}`, `Olá ${d.name}, sua conta foi criada com sucesso.`);
  res.status(201).json(meResponse(userId));
}));

r.post('/login', limiter, h((req, res) => {
  const { email, password: pw } = z.object({ email: z.string().trim().toLowerCase(), password: z.string() }).parse(req.body);
  const user = q.get('SELECT * FROM users WHERE email = ?', email);
  if (!user || !bcrypt.compareSync(pw, user.password_hash)) fail(401, 'E-mail ou senha incorretos.');
  if (user.status !== 'active') fail(403, 'Sua conta está suspensa. Fale com o suporte.');
  update('users', user.id, { last_login_at: new Date().toISOString() });
  startSession(res, user);
  res.json(meResponse(user.id));
}));

r.post('/logout', (req, res) => { endSession(res); res.json({ ok: true }); });

r.get('/me', (req, res) => res.json(req.user ? meResponse(req.user.id) : { user: null }));

r.patch('/me', requireAuth, h((req, res) => {
  const d = z.object({ name: z.string().trim().min(2).max(80).optional(), phone: phone.optional().or(z.literal('')), marketingOptIn: z.boolean().optional() }).parse(req.body);
  update('users', req.user.id, { name: d.name, phone: d.phone, marketing_opt_in: d.marketingOptIn, updated_at: new Date().toISOString() });
  res.json(meResponse(req.user.id));
}));

r.post('/change-password', requireAuth, h((req, res) => {
  const d = z.object({ current: z.string(), next: password }).parse(req.body);
  const u = q.get('SELECT password_hash FROM users WHERE id = ?', req.user.id);
  if (!bcrypt.compareSync(d.current, u.password_hash)) fail(400, 'Senha atual incorreta.');
  update('users', req.user.id, { password_hash: bcrypt.hashSync(d.next, 11) });
  res.json({ ok: true });
}));

r.post('/forgot-password', limiter, h((req, res) => {
  const { email } = z.object({ email: z.string().trim().toLowerCase().email() }).parse(req.body);
  const user = q.get('SELECT id, name FROM users WHERE email = ?', email);
  if (user) {
    const token = randomBytes(32).toString('hex');
    q.run('INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?,?,?)',
      createHash('sha256').update(token).digest('hex'), user.id, new Date(Date.now() + 3600e3).toISOString());
    sendMail(email, 'Redefinição de senha', `Olá ${user.name}, para criar uma nova senha acesse: ${requestOrigin(req)}/redefinir-senha?token=${token} (válido por 1 hora).`);
  }
  // Resposta idêntica exista ou não o e-mail (evita enumeração de contas).
  res.json({ ok: true });
}));

r.post('/reset-password', limiter, h((req, res) => {
  const d = z.object({ token: z.string().min(10), password }).parse(req.body);
  const hash = createHash('sha256').update(d.token).digest('hex');
  const row = q.get('SELECT * FROM password_resets WHERE token_hash = ?', hash);
  if (!row || row.used_at || new Date(row.expires_at) < new Date()) fail(400, 'Link inválido ou expirado. Solicite um novo.');
  update('users', row.user_id, { password_hash: bcrypt.hashSync(d.password, 11) });
  q.run('UPDATE password_resets SET used_at = ? WHERE token_hash = ?', new Date().toISOString(), hash);
  res.json({ ok: true });
}));

/** LGPD: exclusão definitiva da conta e dados vinculados (cascade). */
r.delete('/me', requireAuth, h((req, res) => {
  const { password: pw } = z.object({ password: z.string() }).parse(req.body);
  const u = q.get('SELECT * FROM users WHERE id = ?', req.user.id);
  if (!bcrypt.compareSync(pw, u.password_hash)) fail(400, 'Senha incorreta.');
  if (u.role === 'master') fail(400, 'A conta master não pode ser excluída por aqui.');
  q.run('DELETE FROM users WHERE id = ?', u.id);
  audit({ id: u.id, name: u.name }, 'user.delete_self', 'user', u.id);
  endSession(res);
  res.json({ ok: true });
}));

export default r;
