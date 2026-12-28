// Passerelle Konnect simulée : seul un paiement confirmé par Konnect, du bon montant et vers le bon portefeuille, est enregistré.
import http from 'node:http';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
const pay = {}; let n = 0, down = false, key, asked;
const gate = http.createServer((q, r) => { let b = ''; q.on('data', (c) => { b += c; }).on('end', () => {
  key = q.headers['x-api-key']; r.setHeader('content-type', 'application/json'); if (down) { r.statusCode = 503; return r.end('{}'); }
  if (q.method === 'POST' && q.url === '/api/v2/payments/init-payment') { asked = JSON.parse(b); const id = `reference${++n}`; pay[id] = { id, status: 'pending', token: 'TND', amount: asked.amount, reachedAmount: 0, orderId: asked.orderId, receiverWallet: { id: asked.receiverWalletId } }; return r.end(JSON.stringify({ payUrl: `https://konnect.exemple/pay?payment_ref=${id}`, paymentRef: id })); }
  const p = pay[q.url.split('/').pop()]; r.statusCode = p ? 200 : 404; r.end(JSON.stringify(p ? { payment: p } : { errors: [] })); }); });
await new Promise((r) => gate.listen(0, r));
Object.assign(process.env, { NODE_ENV: 'test', JWT_SECRET: 'x'.repeat(40), PAYMENT_PROVIDER: 'konnect', KONNECT_URL: `http://127.0.0.1:${gate.address().port}/api/v2/`, KONNECT_API_KEY: 'cle:secret', KONNECT_WALLET_ID: 'portefeuille', SERVER_URL: 'https://api.exemple.tn', MONGODB_URI: `${(process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/abc_creation_test')}_konnect` });
const mongoose = (await import('mongoose')).default, { app } = await import('../src/app.js'), M = await import('../src/models/index.js'), data = await import('../src/seed-data.js');
const { settlePending } = await import('../src/services/payment.js'), { cancelUnpaid } = await import('../src/services/orders.js');
let server, base;
before(async () => { await mongoose.connect(process.env.MONGODB_URI); await mongoose.connection.dropDatabase(); await M.Settings.create({ _id: 'main', ...data.settings }); await M.Product.create({ ...data.products[0], category: null }); server = app.listen(0); base = `http://127.0.0.1:${server.address().port}/api`; });
after(async () => { server.close(); gate.close(); await mongoose.connection.dropDatabase(); await mongoose.disconnect(); });
const post = async (p, b = {}) => (await fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) })).json();
const order = async () => post('/orders', { lines: [{ product: (await M.Product.findOne())._id, color: 'Noir', sizes: { M: 2 }, technique: 'dtf', zones: { face: [{ type: 'text', text: 'A', x: 15, y: 20, w: 20, h: 10 }] } }], plan: 'deposit', acceptTerms: true, customer: { firstName: 'A', lastName: 'B', email: 'a@b.tn', phone: '+216 20 000 000' }, address: { street: 'x', city: 'Tunis', region: 'Tunis' } });
const back = (ref) => fetch(`${base}/payments/konnect/return?payment_ref=${ref}`, { redirect: 'manual' }), of = (o) => M.Order.findOne({ token: o.token }), done = (id, x = {}) => Object.assign(pay[id], { status: 'completed', reachedAmount: pay[id].amount }, x);
test('demande de paiement, refus, montant faux, succès, retour répété', async () => {
  const o = await order(); assert.match((await post(`/orders/${o.token}/pay`)).url, /reference1$/);
  assert.equal(key, 'cle:secret'); assert.equal(asked.amount, 28000, 'montant en millimes'); assert.equal(asked.phoneNumber, '20000000'); assert.equal(asked.webhook, 'https://api.exemple.tn/api/payments/konnect/return');
  assert.match((await back('reference1')).headers.get('location'), /echec/); done('reference1', { amount: 1000, reachedAmount: 1000 }); assert.match((await back('reference1')).headers.get('location'), /echec/);
  done('reference1', { amount: 28000, reachedAmount: 5000 }); assert.match((await back('reference1')).headers.get('location'), /echec/); assert.equal((await of(o)).payments.length, 0);
  done('reference1'); assert.match((await back('reference1')).headers.get('location'), /paiement=ok/); await Promise.all([back('reference1'), back('reference1')]);
  const x = await of(o); assert.equal(x.payments.length, 1); assert.equal(x.payments[0].amount, 28); assert.equal(x.payments[0].method, 'Konnect'); assert.equal(x.status, 'confirmed');
  assert.equal((await back('inconnue99')).status, 404); assert.equal((await back('../wallets')).status, 404);
});
test('ancien lien payé, portefeuille étranger, retour perdu, Konnect en panne', async () => {
  const o = await order(); await post(`/orders/${o.token}/pay`); await post(`/orders/${o.token}/pay`); // reference2 puis reference3
  done('reference2', { receiverWallet: { id: 'autre' } }); assert.equal((await back('reference2')).status, 404); assert.equal((await of(o)).payments.length, 0);
  pay.reference2.receiverWallet.id = 'portefeuille'; assert.match((await back('reference2')).headers.get('location'), /paiement=ok/); assert.equal((await of(o)).payments.length, 1);
  const lost = await order(); await post(`/orders/${lost.token}/pay`); done('reference4'); await M.Order.collection.updateOne({ token: lost.token }, { $set: { createdAt: new Date(Date.now() - 1e10) } });
  down = true; await cancelUnpaid(await settlePending()); assert.equal((await of(lost)).status, 'received', 'jamais annulée sans réponse de Konnect'); assert.match((await post(`/orders/${lost.token}/pay`)).error, /ne répond pas/);
  down = false; await cancelUnpaid(await settlePending()); const x = await of(lost); assert.equal(x.status, 'confirmed'); assert.equal(x.payments.length, 1);
});
