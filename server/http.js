import jwt from 'jsonwebtoken';
import { ZodError } from 'zod';
import { config } from './config.js';
import { q } from './db.js';

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}
export const fail = (status, message, details) => { throw new HttpError(status, message, details); };

/** Wrap a handler so thrown errors (sync or async) reach the error middleware. */
export const h = (fn) => (req, res, next) => {
  try {
    const r = fn(req, res, next);
    if (r && typeof r.catch === 'function') r.catch(next);
  } catch (e) { next(e); }
};

export const parse = (schema, data) => schema.parse(data);

// eslint-disable-next-line no-unused-vars -- o Express exige 4 parâmetros no handler de erro
export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Dados inválidos',
      fields: Object.fromEntries([...err.issues].reverse().map((i) => [i.path.join('.'), i.message])), // 1ª mensagem por campo
    });
  }
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, ...(err.details || {}) });
  if (err?.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'Arquivo muito grande (máx. 5 MB).' });
  if (String(err?.message).includes('UNIQUE constraint failed')) return res.status(409).json({ error: 'Registro duplicado.' });
  console.error(err);
  res.status(500).json({ error: 'Erro interno. Tente novamente.' });
}

// ---------- Sessão (JWT em cookie httpOnly) ----------
const COOKIE = 'vt_session';
const cookieOpts = { httpOnly: true, sameSite: 'lax', secure: config.isProd, path: '/', maxAge: 30 * 24 * 3600 * 1000 };

export function startSession(res, user) {
  const token = jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, { expiresIn: '30d' });
  res.cookie(COOKIE, token, cookieOpts);
}
export function endSession(res) {
  res.clearCookie(COOKIE, { ...cookieOpts, maxAge: undefined });
}

/** Loads req.user when a valid session cookie exists (never fails). */
export function loadUser(req, _res, next) {
  const token = req.cookies?.[COOKIE];
  if (token) {
    try {
      const { sub } = jwt.verify(token, config.jwtSecret);
      const user = q.get('SELECT id, name, email, role, phone, avatar_url, status FROM users WHERE id = ?', sub);
      if (user && user.status === 'active') req.user = user;
    } catch { /* token inválido/expirado */ }
  }
  next();
}

export const requireAuth = (req, _res, next) => (req.user ? next() : next(new HttpError(401, 'Faça login para continuar.')));

const RANK = { client: 0, professional: 1, admin: 2, master: 3 };
export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user) return next(new HttpError(401, 'Faça login para continuar.'));
  if (!roles.includes(req.user.role)) return next(new HttpError(403, 'Acesso não permitido.'));
  next();
};
export const isStaff = (user) => user && RANK[user.role] >= RANK.admin;
