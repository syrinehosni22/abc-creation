// Import SBCD contre un faux site qui a la même structure que le vrai catalogue.
import http from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'abc-')), db = `${process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/abc_creation_test'}_import`;
const JPG = Buffer.from('ffd8ffe000104a46494600010100000100010000ffd9', 'hex'); let hits = 0, broken = true, port;
const P = (id, name, short_description, description, cat, imgs = 1) => ({ id, name, short_description: `<p>${short_description}</p>`, description, categories: cat ? [{ id: cat[0], name: cat[1] }] : [], tags: [], images: Array.from({ length: imgs }, (_, i) => ({ src: `http://127.0.0.1:${port}/wp-content/uploads/${id}-${i}.jpg` })) });
const list = () => [P(1, 'E19428', 'Stylo en liège', '<p>Un stylo.</p>\n<p><strong>Type :</strong> Stylo<br>\n<strong>Marquage :</strong> Impression numérique, gravure<br>\n<strong>Couleurs :</strong> Noir, bleu marine et vert</p>', [82, 'Stylos écologiques'], 2),
  P(2, 'B1942', 'Portefeuille', '<p>x</p>', [42, 'Hugo Boss']), P(3, 'B1942', 'Portefeuille noir', '<p>&lt;strong&gt;Couleur :&lt;/strong&gt; Noir</p>', [42, 'Hugo Boss']), P(4, 'TEE', 'Tee-shirt col rond', '<p><strong>Couleurs :</strong> Sur commande<br><strong>Marquage :</strong> Broderie</p>', [25, 'T-shirts']), P(5, 'X9', 'Divers &#8211; objet', '<p>y</p>', null)];
const cats = [{ id: 40, name: 'Stylos', parent: 0 }, { id: 82, name: 'Stylos écologiques', parent: 40 }, { id: 57, name: 'Cadeaux VIP', parent: 0 }, { id: 42, name: 'Hugo Boss', parent: 57 }, { id: 19, name: 'Textile', parent: 0 }, { id: 25, name: 'T-shirts', parent: 19 }];
const site = http.createServer((q, r) => { if (q.url.includes('/categories')) return r.end(JSON.stringify(cats)); if (q.url.includes('/products')) return r.end(JSON.stringify(list())); hits++; if (broken && q.url.includes('/2-0')) { r.statusCode = 404; return r.end(); } r.end(JPG); });
const env = () => ({ ...process.env, NODE_ENV: 'test', JWT_SECRET: 'x'.repeat(40), MONGODB_URI: db, SBCD_URL: `http://127.0.0.1:${port}`, UPLOADS_DIR: dir, PRICES_FILE: path.join(dir, 'prix.csv') });
const run = (...a) => new Promise((ok) => { const c = spawn('node', ['src/import-sbcd.js', ...a], { env: env() }); let o = ''; c.stdout.on('data', (d) => { o += d; }); c.stderr.on('data', (d) => { o += d; }); c.on('close', (code) => ok({ code, o })); });
let M, D, mongoose, server, base, token;
before(async () => {
  await new Promise((r) => site.listen(0, r)); port = site.address().port; Object.assign(process.env, env()); mongoose = (await import('mongoose')).default; await mongoose.connect(db); await mongoose.connection.dropDatabase();
  M = await import('../src/models/index.js'); D = await import('../src/seed-data.js'); await M.Category.create(D.categories[0]); await M.Product.create({ ...D.products[0], category: null });
  const { app } = await import('../src/app.js'), bcrypt = (await import('bcryptjs')).default; await M.User.create({ email: 'a@t.tn', password: await bcrypt.hash('motdepasse', 4), role: 'admin' }); server = app.listen(0); base = `http://127.0.0.1:${server.address().port}/api`; token = (await api('POST', '/auth/login', { email: 'a@t.tn', password: 'motdepasse' })).token;
});
after(async () => { server.close(); site.close(); await mongoose.connection.dropDatabase(); await mongoose.disconnect(); await fs.rm(dir, { recursive: true }); });
const api = async (m, p, b) => (await fetch(base + p, { method: m, headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: b && JSON.stringify(b) })).json();

/** Bannière : seuls les articles cochés, en ligne, dans l'ordre choisi. */
async function checkBanner() {
  const [tee, bag] = await Promise.all(['TEE', 'B1942'].map((reference) => M.Product.findOne({ reference }))), set = (p, banner) => api('PATCH', `/admin/products/${p._id}/banner`, { banner });
  await M.Product.updateOne({ _id: bag._id }, { active: false }); assert.match((await set(bag, true)).error, /en ligne/); await M.Product.updateOne({ _id: bag._id }, { active: true });
  await set(bag, true); await set(tee, true); let b = await api('GET', '/banner'); assert.deepEqual(b.map((p) => p.slug), [bag.slug, tee.slug]); assert.ok(b[0].photo && b[0].cut === false && b[0].quoteOnly);
  await set(bag, false); b = await api('GET', '/banner'); assert.deepEqual(b.map((p) => p.slug), [tee.slug]); await set(tee, false);
}
async function checkUnpriced() {
  assert.equal((await api('POST', '/admin/products/publish-unpriced')).published, 4); const tee = await M.Product.findOne({ reference: 'TEE' }); assert.ok(tee.active && tee.quoteOnly); await checkBanner();
  const line = { product: tee._id, color: tee.variants[0].color, sizes: { [tee.variants[0].size]: 2 } }, cart = await api('POST', '/cart/price', { lines: [line] }); assert.equal(cart.quoteRequired, true); assert.equal(cart.lines[0].quoteOnly, true);
  assert.match((await api('POST', '/orders', { lines: [line], customer: { firstName: 'A', lastName: 'B', email: 'c@t.tn', phone: '20123456' }, address: { street: 'x', city: 'y', region: 'Tunis' }, acceptTerms: true, plan: 'delivery' })).error, /devis/);
  const cat = (await api('GET', '/categories')).find((c) => c.slug === 'stylos'); assert.match(cat.photos[0], /^\/uploads\/sbcd-1-1/); assert.equal((await api('GET', '/admin/products')).filter((p) => p.example).length, 1);
  const sample = await M.Product.findOne({ supplier: { $exists: false } }).lean(), mine = await M.Product.create({ name: 'Mien', slug: 'mien', reference: 'MIEN', price: 5, active: false, variants: [{ color: 'Blanc', size: 'Unique' }] }); assert.equal((await api('DELETE', '/admin/products/examples')).deleted, 1); assert.ok(await M.Product.exists({ _id: mine._id })); assert.equal(await M.Product.countDocuments({ supplier: 'sbcd' }), 5); await mine.deleteOne(); assert.ok(!(await api('GET', '/products?limit=48')).items.some((p) => !p.photos.length)); await M.Product.collection.insertOne(sample);
  await api('POST', '/admin/products/import', { rows: [{ reference: 'TEE', price: '15' }] }); const sold = await M.Product.findOne({ reference: 'TEE' }); assert.deepEqual([sold.price, sold.quoteOnly, sold.active], [15, false, true]);
  await M.Product.updateMany({ supplier: 'sbcd', reference: { $ne: 'E19428' } }, { active: false, quoteOnly: false, price: 0 });
}
test('import, reprise, prix, mise en ligne', async () => {
  const a = await run(); assert.equal(a.code, 0, a.o); assert.match(a.o, /5 créé\(s\).*1 photo\(s\) manquante/);
  const pen = await M.Product.findOne({ reference: 'E19428' }); assert.equal(pen.art, 'pen'); assert.equal(pen.active, false); assert.deepEqual(pen.variants.map((v) => v.color), ['Noir', 'Marine', 'Vert']); assert.deepEqual([...pen.techniques], ['gravure', 'uv', 'uv-dtf']); assert.equal(pen.photos.length, 2); assert.match(pen.description, /\nMarquage : Impression/);
  assert.ok(await M.Product.exists({ reference: 'B1942-2', customizable: false, 'variants.color': 'Noir' })); const tee = await M.Product.findOne({ reference: 'TEE' }); assert.equal(tee.variants.length, 5); assert.equal(tee.variants[0].color, 'Au choix'); assert.equal((await M.Product.findOne({ reference: 'X9' })).name, 'Divers – objet');
  assert.equal(await M.Category.countDocuments({ slug: 'textile' }), 1, 'la catégorie existante est réutilisée');
  const h = hits; broken = false; const b = await run(); assert.match(b.o, /0 créé\(s\), 1 mis à jour, 4 déjà/); assert.equal(hits, h + 1, 'seule la photo manquante est redemandée'); assert.equal(await M.Product.countDocuments(), 6);
  assert.match((await api('PATCH', `/admin/products/${pen._id}/active`, { active: true })).error, /prix/); assert.equal((await api('GET', '/products')).total, 1);
  assert.match(await fs.readFile(path.join(dir, 'prix.csv'), 'utf8'), /"E19428";"Stylo en liège";"Stylos écologiques";\r\n|"E19428";"Stylo en liège";"Stylos écologiques";/);
  const r = await api('POST', '/admin/products/import', { rows: [{ reference: 'E19428', price: '2,350' }, { reference: 'TEE', price: '' }, { reference: 'X9', price: 'abc' }] }); assert.deepEqual([r.updated, r.skipped, r.errors.length], [1, 1, 1]);
  const after = await M.Product.findOne({ reference: 'E19428' }); assert.equal(after.price, 2.35); assert.ok(after.description.length > 20, 'la description est gardée');
  assert.equal((await api('POST', '/admin/products/publish-ready')).published, 1); await checkUnpriced(); const shop = await api('GET', '/products?cat=stylos'); assert.equal(shop.total, 1); assert.equal(shop.items[0].supplier, undefined); assert.equal((await api('GET', '/categories')).find((c) => c.slug === 'stylos').count, 1);
  await run('--update'); assert.equal((await M.Product.findOne({ reference: 'E19428' })).price, 2.35); await run('--hide-examples'); assert.equal((await api('GET', '/products')).total, 1);
  assert.equal((await api('GET', '/admin/stats')).stock.alerts.filter((x) => x.product.startsWith('Stylo')).length, 0);
  assert.match((await run('--delete-all')).o, /Rien n’a été effacé/); assert.equal(await M.Product.countDocuments(), 6);
  const cats = await M.Category.countDocuments(); assert.match((await run('--delete-all', '--yes')).o, /6 article\(s\) effacé/); assert.equal(await M.Product.countDocuments(), 0); assert.equal(await M.Category.countDocuments(), cats); assert.equal(await M.User.countDocuments(), 1);
  const before = hits; assert.match((await run()).o, /5 créé/); assert.equal(hits, before, 'les photos déjà téléchargées sont réutilisées');
});
