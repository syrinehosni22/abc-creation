import { fileURLToPath } from 'node:url';
const env = process.env;
const production = env.NODE_ENV === 'production';
const strip = (u) => String(u).trim().replace(/\/$/, '');
export const config = {
  production,
  port: Number(env.PORT || 4000),
  mongo: env.MONGODB_URI || 'mongodb://127.0.0.1:27017/abc_creation',
  clientUrls: (env.CLIENT_URL || 'http://localhost:5173').split(',').map(strip),
  serverUrl: strip(env.SERVER_URL || 'http://localhost:4000'),
  clientDist: env.CLIENT_DIST || fileURLToPath(new URL('../../client/dist', import.meta.url)),
  jwtSecret: env.JWT_SECRET || '',
  provider: env.PAYMENT_PROVIDER || 'simulation',
  clictopay: { url: env.CLICTOPAY_URL, user: env.CLICTOPAY_USER, password: env.CLICTOPAY_PASSWORD },
  konnect: { url: strip(env.KONNECT_URL || 'https://api.preprod.konnect.network/api/v2'), key: (env.KONNECT_API_KEY || '').trim(), wallet: (env.KONNECT_WALLET_ID || '').trim() },
  smtp: { host: env.SMTP_HOST, port: Number(env.SMTP_PORT || 587), user: env.SMTP_USER, password: env.SMTP_PASSWORD, from: env.MAIL_FROM },
};
export function checkConfig() {
  if (config.jwtSecret.length < 32) throw new Error('JWT_SECRET doit contenir au moins 32 caractères (voir .env.example).');
  if (config.production && config.provider === 'simulation') throw new Error('PAYMENT_PROVIDER=simulation est interdit en production.');
  if (config.provider === 'clictopay' && !(config.clictopay.url && config.clictopay.user && config.clictopay.password)) throw new Error('Identifiants ClicToPay manquants.');
  if (!['simulation', 'clictopay', 'konnect'].includes(config.provider)) throw new Error('PAYMENT_PROVIDER doit être simulation, clictopay ou konnect.');
  if (config.provider === 'konnect' && !(config.konnect.key && config.konnect.wallet)) throw new Error('KONNECT_API_KEY et KONNECT_WALLET_ID sont obligatoires.');
  if (config.production && config.provider === 'konnect' && /preprod|sandbox/.test(config.konnect.url)) throw new Error('KONNECT_URL est l’adresse d’essai de Konnect : aucun argent ne serait encaissé.');
}
