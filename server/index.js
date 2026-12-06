import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { config, billingMode } from './config.js';
import { q } from './db.js';
import { errorHandler, loadUser, h } from './http.js';
import { handleWebhook, verifyWebhookSignature, sweepSubscriptions } from './billing.js';
import authRoutes from './routes/auth.js';
import publicRoutes from './routes/public.js';
import clientRoutes from './routes/client.js';
import proRoutes from './routes/pro.js';
import adminRoutes from './routes/admin.js';

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(helmet({
  contentSecurityPolicy: config.isProd ? {
    directives: {
      defaultSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://unpkg.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      connectSrc: ["'self'"],
      scriptSrc: ["'self'"],
      frameSrc: ["'self'", 'https://www.mercadopago.com.br'],
    },
  } : false,
  crossOriginResourcePolicy: { policy: 'same-site' },
}));
app.use(express.json({ limit: '200kb' }));
app.use(cookieParser());
app.use('/api', rateLimit({ windowMs: 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }));
app.use('/api', loadUser);

// CSRF básico: requisições que alteram estado devem vir da própria origem.
app.use('/api', (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || req.path.startsWith('/billing/webhook')) return next();
  const origin = req.headers.origin;
  if (origin && origin !== config.appUrl && !(!config.isProd && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))) {
    return res.status(403).json({ error: 'Origem não permitida.' });
  }
  next();
});

app.get('/api/health', (_req, res) => res.json({ ok: true, db: !!q.get('SELECT 1 AS x'), billing: billingMode() }));
app.use('/api/auth', authRoutes);
app.use('/api', publicRoutes);
app.use('/api/me', clientRoutes);
app.use('/api/pro', proRoutes);
app.use('/api/admin', adminRoutes);

app.post('/api/billing/webhook', h(async (req, res) => {
  if (!verifyWebhookSignature(req)) return res.status(401).json({ error: 'assinatura inválida' });
  try { await handleWebhook(req.body); } catch (e) { console.error('webhook', e); }
  res.json({ ok: true }); // sempre 200 para o MP não reenviar indefinidamente
}));

app.use('/uploads', express.static(config.uploadDir, { maxAge: '30d', immutable: true }));

// Em produção o mesmo servidor entrega o front-end compilado (dist/).
const dist = join(config.root, 'dist');
if (existsSync(dist)) {
  app.use(express.static(dist, { maxAge: '1h', index: false }));
  app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(join(dist, 'index.html')));
}

app.use('/api', (_req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));
app.use(errorHandler);

sweepSubscriptions();
setInterval(sweepSubscriptions, 6 * 3600 * 1000).unref();

app.listen(config.port, () => {
  console.log(`API ${config.appName} em http://localhost:${config.port}  (pagamentos: ${billingMode()})`);
});
