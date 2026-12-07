import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { existsSync, readFileSync } from 'node:fs';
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
import { middleware as regionMiddleware, isKnownHost, regionUrl, citiesOfRegion } from './region.js';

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
app.use(regionMiddleware);
app.use('/api', rateLimit({ windowMs: 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }));
app.use('/api', loadUser);

// CSRF básico: requisições que alteram estado devem vir da própria origem.
app.use('/api', (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || req.path.startsWith('/billing/webhook')) return next();
  const origin = req.headers.origin;
  let originHost = '?';
  try { originHost = origin ? new URL(origin).hostname.toLowerCase() : ''; } catch { /* origem malformada */ }
  if (origin && origin !== config.appUrl && !isKnownHost(originHost)) {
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

// SEO por domínio: robots.txt e sitemap.xml próprios de cada região.
app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(`User-agent: *
Allow: /
Disallow: /painel
Disallow: /admin
Disallow: /conta
Sitemap: ${regionUrl(req.region, req)}/sitemap.xml
`);
});
app.get('/sitemap.xml', (req, res) => {
  const base = regionUrl(req.region, req);
  const ids = citiesOfRegion(req.region.id).map((c) => c.id);
  const profs = ids.length ? q.all(`SELECT slug, updated_at FROM professionals WHERE status = 'active' AND city_id IN (${ids.map(() => '?').join(',')})`, ...ids) : [];
  const urls = ['/', '/buscar', '/para-profissionais', ...q.all('SELECT slug FROM categories WHERE active = 1').map((c) => `/buscar?categoria=${c.slug}`)]
    .map((u) => `<url><loc>${base}${u.replace(/&/g, '&amp;')}</loc></url>`)
    .concat(profs.map((p) => `<url><loc>${base}/p/${p.slug}</loc><lastmod>${String(p.updated_at).slice(0, 10)}</lastmod></url>`));
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`);
});

app.use('/uploads', express.static(config.uploadDir, { maxAge: '30d', immutable: true }));

// Em produção o mesmo servidor entrega o front-end compilado (dist/).
const dist = join(config.root, 'dist');
if (existsSync(dist)) {
  app.use(express.static(dist, { maxAge: '1h', index: false }));
  // título, descrição e canonical do index.html conforme o domínio (SEO local por região)
  const template = readFileSync(join(dist, 'index.html'), 'utf8');
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  app.get(/^(?!\/api\/).*/, (req, res) => {
    const r = req.region;
    const title = r.seo_title || `Vitrine ${r.short_name} — Profissionais de confiança perto de você`;
    const desc = r.seo_description || `Encontre profissionais avaliados em ${r.name} e cidades vizinhas. Compare avaliações e peça orçamento grátis pelo site ou WhatsApp.`;
    const html = template
      .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
      .replace(/(<meta name="description" content=")[^"]*/, `$1${esc(desc)}`)
      .replace(/(<meta property="og:title" content=")[^"]*/, `$1${esc(`Vitrine ${r.short_name}`)}`)
      .replace('</head>', `<link rel="canonical" href="${esc(regionUrl(r, req) + req.path)}" />\n</head>`);
    res.type('html').send(html);
  });
}

app.use('/api', (_req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));
app.use(errorHandler);

sweepSubscriptions();
setInterval(sweepSubscriptions, 6 * 3600 * 1000).unref();

app.listen(config.port, () => {
  console.log(`API ${config.appName} em http://localhost:${config.port}  (pagamentos: ${billingMode()})`);
});
