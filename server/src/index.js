import mongoose from 'mongoose';
import { app } from './app.js';
import { checkConfig, config } from './config.js';
import { cancelUnpaid } from './services/orders.js';
import { setup } from './services/setup.js';
import { settlePending } from './services/payment.js';
try {
  checkConfig();
  await mongoose.connect(config.mongo);
  await setup();
} catch (e) { console.error('Démarrage impossible :', e.message); process.exit(1); }
const server = app.listen(config.port, () => console.log(`API ABC Creation : ${config.serverUrl}/api (paiement : ${config.provider})`));
const job = setInterval(() => settlePending().then(cancelUnpaid).catch((e) => console.error(e)), 15 * 60e3);
const stop = () => { clearInterval(job); server.close(() => mongoose.disconnect().then(() => process.exit(0))); };
process.on('SIGTERM', stop); process.on('SIGINT', stop);
