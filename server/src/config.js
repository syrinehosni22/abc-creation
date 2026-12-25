const env = process.env;
const production = env.NODE_ENV === 'production';
const strip = (u) => String(u).trim().replace(/\/$/, '');
export const config = {
  production,
  port: Number(env.PORT || 4000),
  mongo: env.MONGODB_URI || 'mongodb://127.0.0.1:27017/abc_creation',
  clientUrls: (env.CLIENT_URL || 'http://localhost:5173').split(',').map(strip),
  serverUrl: strip(env.SERVER_URL || 'http://localhost:4000'),
  jwtSecret: env.JWT_SECRET || '',
  provider: env.PAYMENT_PROVIDER || 'simulation',
  clictopay: { url: env.CLICTOPAY_URL, user: env.CLICTOPAY_USER, password: env.CLICTOPAY_PASSWORD },
  smtp: { host: env.SMTP_HOST, port: Number(env.SMTP_PORT || 587), user: env.SMTP_USER, password: env.SMTP_PASSWORD, from: env.MAIL_FROM },
};
export function checkConfig() {
  if (config.jwtSecret.length < 32) throw new Error('JWT_SECRET doit contenir au moins 32 caractères (voir .env.example).');
  if (config.production && config.provider === 'simulation') throw new Error('PAYMENT_PROVIDER=simulation est interdit en production.');
  if (config.provider === 'clictopay' && !(config.clictopay.url && config.clictopay.user && config.clictopay.password)) throw new Error('Identifiants ClicToPay manquants.');
}
