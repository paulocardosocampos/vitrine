import { q, getSetting } from './db.js';
import { config } from './config.js';

/**
 * Multi-regiões: um único sistema atende vários domínios.
 * Cada domínio aponta para uma REGIÃO (ex.: vitrinearacatuba.com.br -> Araçatuba + Birigui + Guararapes…).
 * Em desenvolvimento, use http://<slug>.localhost:5173 (ex.: http://campinas.localhost:5173).
 */

const cache = { at: 0, byDomain: new Map(), bySlug: new Map(), byId: new Map() };

export function invalidateRegions() { cache.at = 0; }

function load() {
  if (Date.now() - cache.at < 60_000) return;
  cache.byDomain.clear(); cache.bySlug.clear(); cache.byId.clear();
  for (const r of q.all('SELECT * FROM regions')) { cache.bySlug.set(r.slug, r); cache.byId.set(r.id, r); }
  for (const d of q.all('SELECT domain, region_id FROM region_domains')) {
    const r = cache.byId.get(d.region_id);
    if (r) cache.byDomain.set(d.domain.toLowerCase(), r);
  }
  cache.at = Date.now();
}

export const regionById = (id) => { load(); return cache.byId.get(Number(id)); };
export const regionBySlug = (slug) => { load(); return cache.bySlug.get(slug); };

export function hostOf(req) {
  return String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase().replace(/:\d+$/, '');
}

/** Resolve a região a partir do domínio acessado. */
export function regionForHost(host) {
  load();
  if (cache.byDomain.has(host)) return cache.byDomain.get(host);
  // dev: campinas.localhost / www.campinas.localhost
  const m = host.match(/^(?:www\.)?([a-z0-9-]+)\.localhost$/);
  if (m && cache.bySlug.has(m[1])) return cache.bySlug.get(m[1]);
  return regionBySlug(getSetting('default_region', 'aracatuba')) || cache.byId.values().next().value;
}

/** Hosts que podem fazer requisições à API (proteção CSRF). */
export function isKnownHost(host) {
  load();
  if (cache.byDomain.has(host)) return true;
  if (!config.isProd && (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.localhost'))) return true;
  return false;
}

/** URL pública de uma região (usada em e-mails, troca de região e retorno de pagamento). */
export function regionUrl(region, req) {
  if (!region) return config.appUrl;
  if (config.isProd && region.primary_domain) return `https://${region.primary_domain}`;
  // dev: mantém a porta do front (5173) e usa <slug>.localhost
  const port = String(req?.headers?.['x-forwarded-port'] || '').trim() || new URL(config.appUrl).port || '5173';
  return `http://${region.slug}.localhost${port ? `:${port}` : ''}`;
}

/** Origem da requisição atual (para links em e-mails/redirecionamentos). */
export function requestOrigin(req) {
  const origin = req.headers.origin;
  if (origin) return origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  return host ? `${req.protocol}://${host}` : config.appUrl;
}

export function citiesOfRegion(regionId) {
  return q.all('SELECT id, name, state, slug, lat, lng, is_hub FROM cities WHERE region_id = ? AND active = 1 ORDER BY is_hub DESC, name', regionId);
}

/** Distância aproximada em km (haversine). */
export function distanceKm(lat1, lng1, lat2, lng2) {
  const R = 6371, rad = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * rad) / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** Região mais próxima de um ponto (considera todas as cidades cadastradas). */
export function nearestRegion(lat, lng) {
  const cities = q.all("SELECT c.lat, c.lng, c.region_id FROM cities c JOIN regions r ON r.id = c.region_id WHERE c.lat IS NOT NULL AND r.status <> 'hidden'");
  let best = null;
  for (const c of cities) {
    const d = distanceKm(lat, lng, c.lat, c.lng);
    if (!best || d < best.d) best = { d, regionId: c.region_id };
  }
  return best ? { region: regionById(best.regionId), km: Math.round(best.d) } : null;
}

/** Sugestão de região a partir de cabeçalhos de geolocalização da CDN (Cloudflare/Vercel), sem serviços de terceiros. */
export function suggestFromHeaders(req) {
  const lat = Number(req.headers['cf-iplatitude'] || req.headers['x-vercel-ip-latitude']);
  const lng = Number(req.headers['cf-iplongitude'] || req.headers['x-vercel-ip-longitude']);
  if (!lat || !lng) return null;
  const n = nearestRegion(lat, lng);
  return n && n.km < 120 ? n.region : null;
}

export function middleware(req, _res, next) {
  req.region = regionForHost(hostOf(req));
  next();
}
