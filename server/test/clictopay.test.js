// Passerelle ClicToPay simulée : seul un paiement confirmé par la banque, du bon montant, est enregistré.
import http from 'node:http';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
let status = 0, amount = '0', gate, server, base;
gate = http.createServer((q, r) => { let b = ''; q.on('data', (c) => { b += c; }).on('end', () => { const p = new URLSearchParams(b); r.setHeader('content-type', 'application/json'); if (q.url.endsWith('register.do')) { amount = p.get('amount'); r.end(JSON.stringify({ orderId: 'gw1', formUrl: 'https://banque.exemple/payer' })); } else r.end(JSON.stringify({ orderStatus: status, amount: Number(amount) })); }); });
await new Promise((r) => gate.listen(0, r));
Object.assign(process.env, { NODE_ENV: 'test', JWT_SECRET: 'x'.repeat(40), PAYMENT_PROVIDER: 'clictopay', CLICTOPAY_URL: `http://127.0.0.1:${gate.address().port}`, CLICTOPAY_USER: 'u', CLICTOPAY_PASSWORD: 'p', MONGODB_URI: `${(process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/abc_creation_test')}_pay` });
const mongoose = (await import('mongoose')).default, { app } = await import('../src/app.js'), M = await import('../src/models/index.js'), data = await import('../src/seed-data.js');
before(async () => { await mongoose.connect(process.env.MONGODB_URI); await mongoose.connection.dropDatabase(); await M.Settings.create({ _id: 'main', ...data.settings }); await M.Product.create({ ...data.products[0], category: null }); server = app.listen(0); base = `http://127.0.0.1:${server.address().port}/api`; });
after(async () => { server.close(); gate.close(); await mongoose.connection.dropDatabase(); await mongoose.disconnect(); });
const post = async (p, b = {}) => (await fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) })).json();
test('avance ClicToPay : refus, succès, puis retour répété', async () => {
  const p = await M.Product.findOne(), o = await post('/orders', { lines: [{ product: p._id, color: 'Noir', sizes: { M: 2 }, technique: 'dtf', zones: { face: [{ type: 'text', text: 'A', x: 15, y: 20, w: 20, h: 10 }] } }], plan: 'deposit', acceptTerms: true, customer: { firstName: 'A', lastName: 'B', email: 'a@b.tn', phone: '20000000' }, address: { street: 'x', city: 'Tunis', region: 'Tunis' } });
  assert.equal((await post(`/orders/${o.token}/pay`)).url, 'https://banque.exemple/payer'); assert.equal(amount, '28000', 'montant en millimes');
  const back = () => fetch(`${base}/payments/clictopay/return?orderId=gw1`, { redirect: 'manual' });
  status = 6; assert.match((await back()).headers.get('location'), /echec/); assert.equal((await M.Order.findOne()).payments.length, 0);
  status = 2; assert.match((await back()).headers.get('location'), /paiement=ok/); await Promise.all([back(), back()]); const x = await M.Order.findOne(); assert.equal(x.payments.length, 1); assert.equal(x.payments[0].amount, 28);
  assert.equal((await post(`/orders/${o.token}/pay/simulate`)).error, 'Page introuvable.');
});
