import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
if (existsSync(join(root, '.env'))) process.loadEnvFile(join(root, '.env'));

const env = process.env;
const isProd = env.NODE_ENV === 'production';

if (isProd && (!env.JWT_SECRET || env.JWT_SECRET.length < 32)) {
  throw new Error('JWT_SECRET (>= 32 caracteres) é obrigatório em produção.');
}

export const config = {
  root,
  isProd,
  port: Number(env.PORT || 3001),
  appUrl: env.APP_URL || 'http://localhost:5173',
  appName: env.APP_NAME || 'Vitrine Araçatuba',
  jwtSecret: env.JWT_SECRET || 'dev-only-secret-change-me-dev-only-secret',
  dbPath: env.DB_PATH || join(root, 'data', 'vitrine.db'),
  uploadDir: env.UPLOAD_DIR || join(root, 'data', 'uploads'),
  mpAccessToken: env.MP_ACCESS_TOKEN || '',
  mpWebhookSecret: env.MP_WEBHOOK_SECRET || '',
  supportWhatsapp: env.SUPPORT_WHATSAPP || '5518999999999',
};

/** Pagamentos reais só quando há token do Mercado Pago; senão, modo simulado. */
export const billingMode = () => (config.mpAccessToken ? 'mercadopago' : 'simulated');
