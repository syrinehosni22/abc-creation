// Parcours complets contre une vraie base MongoDB (TEST_MONGODB_URI, par défaut locale).
process.env.NODE_ENV = 'test'; process.env.JWT_SECRET = 'x'.repeat(40); process.env.PAYMENT_PROVIDER = 'simulation';
process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/abc_creation_test';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
const { app } = await import('../src/app.js');
const { Category, Order, Product, Promo, Settings, User } = await import('../src/models/index.js');
const { cancelUnpaid } = await import('../src/services/orders.js');
const data = await import('../src/seed-data.js');
const { computeStats, priceLine, zoneArea } = await import('../src/domain.js');
let base, server, adminToken, clientToken, tee, mug;
const api = async (method, path, body, token) => { const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) }); const t = r.headers.get('content-type') || ''; return { status: r.status, body: t.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer()), type: t }; };
const who = { customer: { firstName: 'Test', lastName: 'Client', email: 'test@exemple.tn', phone: '20000000' }, address: { street: '1 rue Test', city: 'Tunis', region: 'Tunis', zip: '1000' }, acceptTerms: true };
const text = { id: 'a', type: 'text', text: 'ABC', font: 'Poppins', x: 15, y: 20, w: 20, h: 10, rot: 0 };
const stock = async (p, color, size) => (await Product.findById(p._id)).variants.find((v) => v.color === color && v.size === size);

before(async () => {
  await mongoose.connect(process.env.MONGODB_URI); await mongoose.connection.dropDatabase(); await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  await Settings.create({ _id: 'main', ...data.settings }); const cats = await Category.insertMany(data.categories);
  await Product.insertMany(data.products.map((p) => ({ ...p, category: cats.find((c) => c.slug === p.category)._id }))); await Promo.insertMany(data.promos);
  await User.create({ email: 'admin@test.tn', password: await bcrypt.hash('motdepasse', 4), role: 'admin' });
  server = app.listen(0); base = `http://127.0.0.1:${server.address().port}/api`;
  adminToken = (await api('POST', '/auth/login', { email: 'admin@test.tn', password: 'motdepasse' })).body.token;
  clientToken = (await api('POST', '/auth/register', { email: 'c@test.tn', password: 'motdepasse', firstName: 'A', lastName: 'B' })).body.token;
  tee = await Product.findOne({ slug: 't-shirt-classique' }); mug = await Product.findOne({ slug: 'mug-ceramique' });
});
after(async () => { server.close(); await mongoose.connection.dropDatabase(); await mongoose.disconnect(); });
const custom = (n = 2) => ({ product: tee._id, color: 'Noir', sizes: { M: n }, option: '160 g/m²', technique: 'dtf', zones: { face: [text] } });
const plain = (n = 1) => ({ product: mug._id, color: 'Blanc', sizes: { Unique: n } });

test('surface et prix', () => {
  assert.equal(zoneArea([text], { widthCm: 30, heightCm: 40 }), 200);
  assert.ok(Math.abs(zoneArea([{ ...text, rot: 90 }], { widthCm: 30, heightCm: 40 }) - 200) < 1e-6);
  assert.equal(zoneArea([{ ...text, x: 0 }], { widthCm: 30, heightCm: 40 }), 100, 'ce qui dépasse de la zone n’est pas facturé');
  const p = priceLine(data.products[0], { color: 'Noir', sizes: { M: 8, '2XL': 2 }, option: '190 g/m²', technique: 'dtf', zones: { face: [text] } }, data.settings);
  assert.equal(p.total, 319.2); // ((22 + 5 + 6) x 10 + 2 x 3) - 5 %
});
test('catalogue : filtres, recherche, pas de coût exposé', async () => {
  const r = await api('GET', '/products?q=mug'); assert.equal(r.body.total, 1); assert.equal(r.body.items[0].currentPrice, 14); assert.equal(r.body.items[0].cost, undefined);
  assert.equal((await api('GET', '/products?promo=1')).body.total, 3); assert.equal((await api('GET', '/products?cat=textile&color=Rose')).body.total, 2);
  assert.equal((await api('GET', '/products?q=.*(')).status, 200); assert.equal((await api('GET', '/products/mug-ceramique')).body.cost, undefined);
});
test('avance obligatoire pour un article personnalisé', async () => {
  const no = await api('POST', '/orders', { ...who, lines: [custom()], plan: 'delivery' }); assert.equal(no.status, 400); assert.match(no.body.error, /avance/);
  const before = (await stock(tee, 'Noir', 'M')).available;
  const { body } = await api('POST', '/orders', { ...who, lines: [{ ...custom(), unit: 0.01, total: 0.01 }], plan: 'deposit' });
  let o = (await api('GET', `/orders/${body.token}`)).body;
  assert.equal(o.totals.total, 64); assert.equal(o.totals.deposit, 28); assert.equal(o.due.amount, 28); // (22+6) x 2 + 8 de livraison
  const s = await stock(tee, 'Noir', 'M'); assert.equal(s.available, before - 2); assert.equal(s.reserved, 2);
  const id = o._id; await api('POST', `/admin/orders/${id}/status`, { status: 'confirmed' }, adminToken); await api('POST', `/admin/orders/${id}/check`, {}, adminToken);
  const blocked = await api('POST', `/admin/orders/${id}/status`, { status: 'preparing' }, adminToken); assert.equal(blocked.status, 409); assert.match(blocked.body.error, /Avance/);
  o = (await api('POST', `/orders/${body.token}/pay/simulate`)).body; assert.equal(o.paymentStatus, 'deposit_paid'); assert.equal(o.balance, 36);
  assert.equal((await api('POST', `/admin/orders/${id}/status`, { status: 'preparing' }, adminToken)).status, 200);
  await api('POST', `/admin/orders/${id}/status`, { status: 'shipped' }, adminToken); assert.equal((await stock(tee, 'Noir', 'M')).reserved, 0);
  const done = (await api('POST', `/admin/orders/${id}/payments`, { amount: 36, method: 'Livraison' }, adminToken)).body; assert.equal(done.paymentStatus, 'paid'); assert.match(done.invoiceNumber, /^FAC-/);
});
test('article simple payé à la livraison, puis annulé : le stock revient', async () => {
  const a = (await stock(mug, 'Blanc', 'Unique')).available, { body } = await api('POST', '/orders', { ...who, lines: [plain(3)], plan: 'delivery' }, clientToken);
  const id = (await Order.findOne({ token: body.token }))._id; assert.equal((await stock(mug, 'Blanc', 'Unique')).available, a - 3);
  await api('POST', `/admin/orders/${id}/status`, { status: 'cancelled' }, adminToken); const s = await stock(mug, 'Blanc', 'Unique'); assert.equal(s.available, a); assert.equal(s.reserved, 0);
  assert.equal((await api('GET', '/account/orders', null, clientToken)).body.length, 1);
});
test('le dernier article ne se vend qu’une fois', async () => {
  await Product.updateOne({ _id: mug._id, 'variants.color': 'Rose' }, { $set: { 'variants.$.available': 1 } });
  const r = await Promise.all(Array.from({ length: 6 }, () => api('POST', '/orders', { ...who, lines: [{ ...plain(1), color: 'Rose' }], plan: 'delivery' })));
  assert.equal(r.filter((x) => x.status === 201).length, 1); assert.equal((await stock(mug, 'Rose', 'Unique')).available, 0);
});
test('une rupture sur la 2e ligne ne réserve rien', async () => {
  const a = (await stock(tee, 'Noir', 'L')).available;
  const r = await api('POST', '/orders', { ...who, lines: [{ ...custom(1), sizes: { L: 1 } }, { ...plain(1), color: 'Rose' }], plan: 'deposit' }); assert.equal(r.status, 409); assert.equal((await stock(tee, 'Noir', 'L')).available, a);
});
test('grande quantité : devis chiffré, accepté, transformé en commande', async () => {
  const big = { ...custom(300) }; assert.equal((await api('POST', '/orders', { ...who, lines: [big], plan: 'deposit' })).status, 409);
  const { body } = await api('POST', '/quotes', { ...who, lines: [big], note: 'Urgent' }); let q = (await api('GET', `/quotes/${body.token}`)).body; assert.equal(q.totals, undefined);
  assert.equal((await api('POST', `/quotes/${body.token}/respond`, { action: 'accept' })).status, 409);
  const full = (await api('GET', `/admin/quotes/${q._id}`, null, adminToken)).body;
  q = (await api('PUT', `/admin/quotes/${q._id}`, { items: full.items.map((i) => ({ _id: i._id, unit: 20, customized: true })), shipping: 30, send: true }, adminToken)).body; assert.equal(q.totals.total, 6030);
  const pdf = await api('GET', `/quotes/${body.token}/pdf`); assert.equal(pdf.body.subarray(0, 4).toString(), '%PDF');
  const both = await Promise.all([1, 2].map(() => api('POST', `/quotes/${body.token}/respond`, { action: 'accept' }))); assert.deepEqual(both.map((x) => x.status).sort(), [200, 409]);
  const o = await Order.findOne({ fromQuote: q._id }); assert.equal(o.totals.deposit, 3000); assert.equal(o.paymentPlan, 'deposit');
  await api('POST', `/orders/${o.token}/pay/simulate`); await api('POST', `/admin/orders/${o._id}/check`, {}, adminToken);
  const no = await api('POST', `/admin/orders/${o._id}/status`, { status: 'preparing' }, adminToken); assert.match(no.body.error, /bon à tirer/);
  await api('POST', `/admin/orders/${o._id}/proof`, { message: 'Voici' }, adminToken); await api('POST', `/orders/${o.token}/proof`, { approve: true });
  assert.equal((await api('POST', `/admin/orders/${o._id}/status`, { status: 'preparing' }, adminToken)).status, 200);
});
test('droits et données privées', async () => {
  assert.equal((await api('GET', '/admin/stats')).status, 401); assert.equal((await api('GET', '/admin/stats', null, clientToken)).status, 403);
  assert.equal((await api('POST', '/auth/login', { email: { $gt: '' }, password: 'x' })).status, 401);
  assert.equal((await api('POST', '/auth/register', { email: 'z@test.tn', password: 'motdepasse', firstName: 'A', lastName: 'B', role: 'admin' })).body.user.role, 'client');
  assert.equal((await api('GET', '/orders/inconnu')).status, 404);
});
test('stock : mouvements et code promo', async () => {
  const v = await stock(mug, 'Noir', 'Unique'); await api('POST', '/admin/stock', { product: mug._id, variant: v._id, kind: 'inventory', qty: 40, reason: 'Comptage' }, adminToken); assert.equal((await stock(mug, 'Noir', 'Unique')).available, 40);
  assert.equal((await api('POST', '/admin/stock', { product: mug._id, variant: v._id, kind: 'out', qty: 41, reason: 'Casse' }, adminToken)).status, 409); assert.equal((await api('GET', `/admin/movements?product=${mug._id}`, null, adminToken)).body[0].reason, 'Comptage');
  const c = (await api('POST', '/cart/price', { lines: [plain(5)], promoCode: 'bienvenue10' })).body; assert.equal(c.totals.promoDiscount, 7); assert.match((await api('POST', '/cart/price', { lines: [plain(1)], promoCode: 'BIENVENUE10' })).body.promoMessage, /50 DT/);
});
test('statistiques et exports', async () => {
  const s = (await api('GET', '/admin/stats', null, adminToken)).body; const paid = (await Order.find()).flatMap((o) => o.payments).reduce((x, p) => x + p.amount, 0); assert.equal(s.current.net, paid); assert.ok(s.stock.alerts.some((a) => a.color === 'Rose'));
  await Order.updateOne({}, { 'customer.firstName': '=HYPERLINK("x")' }); const csv = (await api('GET', '/admin/exports/orders?format=csv', null, adminToken)).body.toString(); assert.equal(csv.split('\r\n').length, (await Order.countDocuments()) + 1); assert.ok(csv.includes("'=HYPERLINK"));
  for (const t of ['orders', 'products', 'stock', 'movements', 'customers', 'quotes', 'invoices', 'payments', 'stats']) { const r = await api('GET', `/admin/exports/${t}`, null, adminToken); assert.equal(r.status, 200, t); assert.equal(r.body.subarray(0, 2).toString(), 'PK'); }
  assert.equal((await api('GET', '/admin/exports/orders', null, clientToken)).status, 403);
});
test('commande impayée annulée automatiquement', async () => {
  const { body } = await api('POST', '/orders', { ...who, lines: [{ ...custom(1), sizes: { S: 1 } }], plan: 'deposit' }); await Order.collection.updateOne({ token: body.token }, { $set: { createdAt: new Date(Date.now() - 72 * 3600e3) } }); await cancelUnpaid(); assert.equal((await Order.findOne({ token: body.token })).status, 'cancelled');
});
test('recette nette : avances comprises, remboursements déduits', () => {
  const d = new Date(), o = (payments, status = 'delivered') => ({ createdAt: d, status, totals: { total: 100 }, payments: payments.map(([kind, amount]) => ({ kind, amount, date: d, method: 'Espèces' })), items: [], customer: { email: 'x' } });
  const s = computeStats({ orders: [o([['deposit', 50]], 'preparing'), o([['full', 100], ['refund', 100]], 'cancelled')], quotes: [], products: [], from: d - 864e5, to: +d + 1 }); assert.equal(s.current.net, 50); assert.equal(s.toCollect, 50); assert.equal(s.current.orders, 1);
});
