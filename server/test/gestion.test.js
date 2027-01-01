// Avance en espèces, livraisons, alertes, catégories, articles sans prix, présentation et pages pour Google.
process.env.NODE_ENV = 'test'; process.env.JWT_SECRET = 'x'.repeat(40); process.env.PAYMENT_PROVIDER = 'simulation'; process.env.CLIENT_URL = 'https://boutique.exemple.tn';
process.env.MONGODB_URI = (process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/abc_creation_test').replace(/([^/?]+)(\?.*)?$/, '$1_gestion$2');
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
process.env.CLIENT_DIST = await fs.mkdtemp(path.join(os.tmpdir(), 'abc-dist-'));
await fs.writeFile(path.join(process.env.CLIENT_DIST, 'index.html'), '<!DOCTYPE html><html><head><title>x</title>\n<meta name="description" content="x">\n</head><body><div id="root"></div></body></html>');
process.env.UPLOADS_DIR = process.env.CLIENT_DIST;
const { app } = await import('../src/app.js');
const { Category, Notification, Order, Product, Settings, User } = await import('../src/models/index.js');
const { cancelUnpaid } = await import('../src/services/orders.js');
const { setup } = await import('../src/services/setup.js');
const { pointOf } = await import('../src/services/map.js');
const data = await import('../src/seed-data.js');
const { priceCart, productSeo } = await import('../src/domain.js');
let root, server, admin, tee, mug;
const api = async (method, url, body, token) => { const r = await fetch(`${root}/api${url}`, { method, headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) }); return { status: r.status, body: await r.json() }; };
const get = async (url) => { const r = await fetch(root + url); return { status: r.status, text: await r.text(), headers: r.headers }; };
const who = { customer: { firstName: 'Test', lastName: 'Client', email: 'test@exemple.tn', phone: '20000000' }, address: { street: '1 rue Test', city: 'Tunis', region: 'Tunis', zip: '1000' }, acceptTerms: true };
const custom = () => ({ product: tee._id, color: 'Noir', sizes: { M: 2 }, option: '160 g/m²', technique: 'dtf', zones: { face: [{ id: 'a', type: 'text', text: 'ABC', font: 'Poppins', x: 15, y: 20, w: 20, h: 10, rot: 0 }] } });
const make = async (plan, lines = [custom()]) => { const r = await api('POST', '/orders', { ...who, lines, plan }); assert.equal(r.status, 201, r.body.error); return { ...r.body, id: String((await Order.findOne({ token: r.body.token }))._id) }; };
before(async () => {
  await mongoose.connect(process.env.MONGODB_URI); await mongoose.connection.dropDatabase(); await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  await Settings.create({ _id: 'main', ...data.settings, techniques: data.settings.techniques.filter((t) => !['uv', 'uv-dtf'].includes(t.key)) }); const cats = await Category.insertMany(data.categories);
  await Product.insertMany(data.products.map((p) => ({ ...p, techniques: p.techniques.filter((t) => t !== 'uv-dtf'), category: cats.find((c) => c.slug === p.category)._id })));
  await User.create({ email: 'admin@test.tn', password: await bcrypt.hash('motdepasse', 4), role: 'admin' });
  server = app.listen(0); root = `http://127.0.0.1:${server.address().port}`; admin = (await api('POST', '/auth/login', { email: 'admin@test.tn', password: 'motdepasse' })).body.token;
  tee = await Product.findOne({ slug: 't-shirt-classique' }); mug = await Product.findOne({ slug: 'mug-ceramique' });
});
after(async () => { server.close(); await mongoose.connection.dropDatabase(); await mongoose.disconnect(); await fs.rm(process.env.CLIENT_DIST, { recursive: true }); });

test('démarrage : la technique UV manquante est ajoutée une seule fois', async () => {
  await setup(); await setup(); assert.equal((await Settings.findById('main')).techniques.filter((t) => t.key === 'uv').length, 1);
});
test('UV DTF : ajoutée une fois aux articles UV, et ne revient pas si on la retire', async () => {
  assert.ok((await Settings.findById('main')).techniques.some((t) => t.key === 'uv-dtf')); const uv = await Product.countDocuments({ techniques: 'uv' });
  assert.ok(uv > 0); assert.equal(await Product.countDocuments({ techniques: 'uv-dtf' }), uv); assert.equal(await Product.countDocuments({ slug: 't-shirt-classique', techniques: 'uv-dtf' }), 0);
  await Settings.updateOne({ _id: 'main' }, { $pull: { techniques: { key: 'uv-dtf' } } }); await setup(); assert.ok(!(await Settings.findById('main')).techniques.some((t) => t.key === 'uv-dtf'));
});
test('avance de 50 % au minimum, même avec un réglage plus bas', async () => {
  const t = priceCart([{ total: 100, customized: true, depositRate: 10 }, { total: 100, customized: false }], { settings: { ...data.settings, depositRate: 20, shippingFee: 0 } }); assert.equal(t.deposit, 50);
  const s = (await api('GET', '/admin/settings', null, admin)).body; assert.equal((await api('PUT', '/admin/settings', { ...s, depositRate: 30 }, admin)).status, 400);
});
test('avance en espèces : l’équipe valide, une seule fois', async () => {
  const o = await make('cash'); assert.equal(o.needsPayment, false);
  assert.equal((await api('POST', `/admin/orders/${o.id}/status`, { status: 'confirmed' }, admin)).status, 409, 'pas de validation sans avance');
  await Order.updateOne({ _id: o.id }, { createdAt: new Date(Date.now() - 90 * 3600e3) }, { timestamps: false }); await cancelUnpaid(); assert.equal((await Order.findById(o.id)).status, 'received', 'jamais annulée toute seule');
  assert.equal((await api('POST', `/admin/orders/${o.id}/cash-deposit`, { amount: 5 }, admin)).status, 400); assert.equal((await api('POST', `/admin/orders/${o.id}/cash-deposit`, {})).status, 401);
  const r = await Promise.all([1, 2].map(() => api('POST', `/admin/orders/${o.id}/cash-deposit`, {}, admin))), x = await Order.findById(o.id);
  assert.ok(r.some((y) => y.status === 200)); assert.equal(x.payments.length, 1); assert.equal(x.payments[0].amount, 28); assert.equal(x.payments[0].method, 'Espèces'); assert.equal(x.status, 'confirmed');
});
test('une somme partielle ne valide pas la commande ; le client peut passer aux espèces', async () => {
  const o = await make('deposit'); const c = await api('POST', `/orders/${o.token}/cash`); assert.equal(c.body.paymentPlan, 'cash'); assert.equal(c.body.due.amount, 28);
  await api('POST', `/admin/orders/${o.id}/payments`, { amount: 10, method: 'Espèces' }, admin); assert.equal((await Order.findById(o.id)).status, 'received');
  const done = (await api('POST', `/admin/orders/${o.id}/cash-deposit`, {}, admin)).body; assert.equal(done.status, 'confirmed'); assert.equal(done.paid, 28);
  assert.equal((await api('POST', '/orders', { ...who, lines: [{ product: mug._id, color: 'Blanc', sizes: { Unique: 1 } }], plan: 'cash' })).status, 400, 'réservé aux articles personnalisés');
});
test('livraison : transporteur, suivi, encaissement par le livreur', async () => {
  const o = await make('cash'); await api('POST', `/admin/orders/${o.id}/cash-deposit`, {}, admin); await api('POST', `/admin/orders/${o.id}/check`, {}, admin);
  assert.equal((await api('PUT', `/admin/orders/${o.id}/delivery`, { carrier: 'Rapide', tracking: 'TN-1', plannedAt: '2027-01-05', note: 'appeler avant' }, admin)).status, 200);
  const seen = (await api('GET', `/orders/${o.token}`)).body; assert.equal(seen.delivery.tracking, 'TN-1'); assert.equal(seen.delivery.note, undefined, 'note interne cachée');
  for (const status of ['preparing', 'shipped']) assert.equal((await api('POST', `/admin/orders/${o.id}/status`, { status }, admin)).status, 200);
  const l = (await api('GET', '/admin/deliveries?status=shipped', null, admin)).body; assert.equal(l.counts.shipped, 1); assert.equal(l.items[0].balance, 36); assert.deepEqual(l.carriers, ['Rapide']);
  assert.equal((await api('GET', '/admin/deliveries?q=tn-1', null, admin)).body.items.length, 1); assert.equal((await api('GET', '/admin/deliveries')).status, 401);
  const end = (await api('POST', `/admin/orders/${o.id}/status`, { status: 'delivered', collect: true }, admin)).body; assert.equal(end.balance, 0); assert.match(end.invoiceNumber, /^FAC-/);
});
test('alertes : commande et devis, puis lecture', async () => {
  await Notification.deleteMany({}); const o = await make('cash'); await api('POST', '/quotes', { ...who, lines: [custom()] });
  let n = (await api('GET', '/admin/notifications', null, admin)).body; assert.equal(n.unread, 2); assert.deepEqual(n.by, { order: 1, quote: 1 }); assert.match(n.items[0].title, /devis/);
  await api('POST', '/admin/notifications/read', { link: `/admin/commandes/${o.id}` }, admin); n = (await api('GET', '/admin/notifications', null, admin)).body; assert.equal(n.unread, 1);
  await api('POST', '/admin/notifications/read', {}, admin); assert.equal((await api('GET', '/admin/notifications', null, admin)).body.unread, 0); assert.equal((await api('GET', '/admin/notifications')).status, 401);
});
test('articles sans prix supprimés, sauf dans un devis en cours', async () => {
  const base = { category: tee.category, price: 0, quoteOnly: true, active: true, variants: [{ color: 'Blanc' }] }; const [a, b] = await Product.create([{ ...base, name: 'Vide A', slug: 'vide-a', reference: 'VA' }, { ...base, name: 'Vide B', slug: 'vide-b', reference: 'VB' }]), before = await Product.countDocuments({ price: { $gt: 0 } });
  await api('POST', '/quotes', { ...who, lines: [{ product: b._id, color: 'Blanc', sizes: { Unique: 5 } }] });
  assert.deepEqual((await api('DELETE', '/admin/products/unpriced', null, admin)).body, { deleted: 1, kept: 1 }); assert.equal(await Product.exists({ _id: a._id }), null); assert.equal(await Product.countDocuments({ price: { $gt: 0 } }), before);
});
test('catégorie renommée : adresse gardée, pas de boucle', async () => {
  const c = await Category.findOne({ slug: 'textile' }), d = await Category.create({ name: 'Polos', slug: 'polos', parent: c._id });
  const r = await api('PUT', `/admin/categories/${c._id}`, { name: 'Textile pro', order: 3 }, admin); assert.equal(r.body.slug, 'textile'); assert.equal(r.body.name, 'Textile pro');
  assert.equal((await api('PUT', `/admin/categories/${c._id}`, { name: 'Textile', parent: d._id }, admin)).status, 400);
});
test('cadre d’impression réglé sur une photo du produit', async () => {
  const p = (await api('GET', `/admin/products/${tee._id}`, null, admin)).body, photo = '/uploads/tee.jpg', body = { ...p, category: String(p.category), photos: [photo], zones: p.zones.map((z, i) => ({ ...z, photo: i ? '/uploads/autre.jpg' : photo, area: { x: 40, y: 250, w: 30, rot: 10 } })) };
  const r = await api('PUT', `/admin/products/${tee._id}`, body, admin); assert.equal(r.status, 200, r.body.error);
  const seen = (await api('GET', `/products/${p.slug}`)).body.zones; assert.deepEqual(seen[0].area, { x: 40, y: 100, w: 30, rot: 10 }); assert.equal(seen[0].photo, photo); assert.equal(seen[1].photo, undefined, 'une photo étrangère au produit est ignorée');
  const t = (await api('GET', '/types')).body.find((x) => x.art === 'tee'); assert.ok(t.n >= 1); assert.equal((await api('GET', '/products?customizable=1&art=tee')).body.total, t.n);
  await api('PUT', `/admin/products/${tee._id}`, { ...body, photos: [] }, admin); assert.equal((await api('GET', `/products/${p.slug}`)).body.zones[0].area, undefined);
});
test('présentation et carte', async () => {
  assert.equal(pointOf('https://www.google.com/maps/place/ABC/@36.8,10.1,17z/data=!3d36.8065!4d10.1815'), '36.8065,10.1815'); assert.equal(pointOf('https://exemple.tn/@36.8,10.1'), '');
  const r = await api('PUT', '/admin/pages', { about: { title: 'ABC', text: 'Bonjour', points: ['Un', ''] }, location: { link: 'https://www.google.com/maps?q=36.8,10.1' } }, admin); assert.equal(r.body.location.query, '36.8,10.1');
  const s = (await api('GET', '/settings')).body; assert.equal(s.about.text, 'Bonjour'); assert.deepEqual(s.about.points, ['Un']); assert.equal((await api('PUT', '/admin/pages', { location: { link: 'javascript:alert(1)' } }, admin)).status, 400);
});
test('Google : fiche produit, plan du site, pages privées', async () => {
  await Product.updateOne({ _id: mug._id }, { description: 'Mug </script><b>solide</b>' }); const p = await get('/produit/mug-ceramique'); assert.equal(p.status, 200);
  assert.match(p.text, /<title>Mug céramique[^<]*<\/title>/); assert.match(p.text, /rel="canonical" href="https:\/\/boutique\.exemple\.tn\/produit\/mug-ceramique"/); assert.match(p.text, /<h1>Mug céramique<\/h1>/); assert.ok(!p.text.includes('</script><b>'));
  const ld = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/s.exec(p.text)[1]); assert.equal(ld.offers.priceCurrency, 'TND'); assert.equal(ld.offers.price, '14.000'); assert.equal(p.headers.get('content-security-policy'), null);
  await Product.updateOne({ _id: mug._id }, { seoTitle: 'Mug & photo', seoDescription: 'À vous' }); const q = await get('/produit/mug-ceramique'); assert.match(q.text, /<title>Mug &amp; photo<\/title>/); assert.match(q.text, /content="À vous"/);
  assert.equal((await get('/produit/inconnu')).status, 404); assert.match((await get('/admin/commandes')).text, /noindex/); assert.equal((await get('/nimporte')).status, 404); assert.equal((await get('/api/nimporte')).status, 404);
  const map = await get('/sitemap.xml'); assert.match(map.text, /\/produit\/mug-ceramique</); assert.match(map.text, /tech=uv/); assert.match((await get('/robots.txt')).text, /Sitemap: https:\/\/boutique/);
  assert.match((await get('/boutique?cat=textile')).text, /<h1>Textile pro<\/h1>/); assert.match((await get('/boutique?cat=textile&sort=price')).text, /noindex/);
  for (const x of data.products) { const s = productSeo(x, data.settings.techniques); assert.ok(s.description.length <= 165 && s.title.length <= 65, x.name); }
  assert.ok(productSeo({ ...data.products[0], name: 'Un nom de produit vraiment très long qui dépasse largement la limite' }).title.length <= 65);
});
test('catalogue entier personnalisable : une fois, selon le marquage écrit, sans toucher aux réglages faits à la main', async () => {
  const base = { supplier: 'sbcd', category: tee.category, price: 10, active: true, art: 'box', customizable: false, variants: [{ color: 'Noir' }] }, one = [{ key: 'face', label: 'Couverture', widthCm: 10, heightCm: 15 }], set = { ...base, art: 'giftset', customizable: true, techniques: ['uv'], zones: one };
  await Product.create([{ ...base, name: 'Écouteurs Bluetooth', slug: 'k1', reference: 'K1', description: 'x\nMarquage : Gravure / Sérigraphie' }, { ...base, name: 'Portefeuille Hugo Boss', slug: 'k2', reference: 'K2', description: 'Marquage : Gravure' }, { ...set, art: 'cap', name: 'Casquette', slug: 'k6', reference: 'CASQ5P_24' }, { ...base, name: 'Trophée en cristal', slug: 'k3', reference: 'K3', description: 'Très beau' },
    { ...set, name: 'Coffret A', slug: 'k4', reference: 'NP05' }, { ...set, name: 'Coffret B', slug: 'k5', reference: 'NP04', zones: [{ ...one[0], area: { x: 10, y: 10, w: 20, rot: 0 } }] }]);
  await Settings.updateOne({ _id: 'main' }, { $pull: { upgrades: 'zones-objets' } }); await setup(); const by = async (reference) => Product.findOne({ reference }).lean();
  let p = await by('K1'); assert.deepEqual([p.art, p.customizable, p.techniques], ['earbuds', true, ['serigraphie', 'gravure']]); assert.equal(p.zones[0].widthCm, 4);
  assert.equal((await by('K2')).customizable, false); assert.equal((await by('K3')).customizable, false);
  assert.equal((await by('CASQ5P_24')).zones[0].area.x, 47); p = await by('NP05'); assert.deepEqual(p.zones.map((z) => z.key), ['face', 'coffret', 'stylo', 'batterie']); assert.ok(p.zones.every((z) => z.area.w > 0)); assert.equal((await by('NP04')).zones.length, 1);
  await Product.updateOne({ reference: 'K1' }, { customizable: false, art: 'box' }); await setup(); assert.equal((await by('K1')).customizable, false, 'jamais refait'); await Product.deleteMany({ supplier: 'sbcd' });
});
test('finitions : prix, choix vérifié, commande et photo par couleur', async () => {
  const p = (await api('GET', `/admin/products/${mug._id}`, null, admin)).body, bow = { label: 'Nœud', kind: 'noeud', extra: 1.5, colors: [{ name: 'Rouge', hex: '#c81f36' }, { name: '', hex: 'x' }] };
  const r = (await api('PUT', `/admin/products/${mug._id}`, { ...p, blank: '/modeles/mug.webp', decor: [bow, { label: 'Vide', colors: [] }], variants: p.variants.map((v) => ({ ...v, photo: 'http://ailleurs/x.jpg' })) }, admin)).body;
  assert.equal(r.blank, '/modeles/mug.webp'); assert.equal(r.decor.length, 1); assert.equal(r.decor[0].key, 'noeud'); assert.equal(r.variants[0].photo, '');
  const v = r.variants[0], line = { product: mug._id, color: v.color, sizes: { [v.size]: 2 } }, total = async (decor) => (await api('POST', '/cart/price', { lines: [{ ...line, decor }] })).body.totals.subtotal, plain = await total({});
  assert.equal(await total({ noeud: 'Rouge' }), plain + 3); assert.equal(await total({ noeud: 'Violet', autre: 'x' }), plain, 'choix inconnu ignoré');
  const o = await make('delivery', [{ ...line, decor: { noeud: 'Rouge' } }]); const i = (await Order.findById(o.id)).items[0]; assert.equal(i.finish, 'Nœud rouge'); assert.deepEqual(i.decor, { noeud: 'Rouge' });
});
test('photo du coffret noir : ajoutée une fois à son article, cadres réglés à la main gardés', async () => {
  const { setZones } = await import('../src/suppliers/kinds.js'), base = { supplier: 'sbcd', name: 'Coffret OWS', slug: 'ows', reference: 'NP05_OWS', category: tee.category, price: 10, active: true, art: 'giftset', customizable: true, techniques: ['uv'], photos: ['/uploads/a.jpg'], variants: [{ color: 'Standard' }] }, again = async (zones) => { await Product.deleteMany({ reference: 'NP05_OWS' }); await Product.create({ ...base, zones }); await Settings.updateOne({ _id: 'main' }, { $pull: { upgrades: 'coffret-noir' } }); await setup(); return Product.findOne({ reference: 'NP05_OWS' }).lean(); };
  let p = await again(setZones('NP05_OWS')); assert.deepEqual(p.photos, ['/uploads/coffret-noir.webp', '/uploads/a.jpg']); assert.deepEqual(p.zones.map((z) => z.key), ['face', 'stylo', 'batterie', 'ecouteurs']); await fs.access(path.join(process.env.UPLOADS_DIR, 'coffret-noir.webp'));
  const mine = setZones('NP05_OWS'); mine[0].area.x = 5; p = await again(mine); assert.deepEqual(p.photos, ['/uploads/a.jpg']); assert.equal(p.zones[0].area.x, 5); await Product.deleteMany({ supplier: 'sbcd' });
});
test('articles nés d’une photo : créés masqués, sans prix, une seule fois', async () => {
  await Product.deleteMany({ reference: /^ABC-(TROPHEE|PORTECLES|COFFRET-PARFUM)/ }); await Product.create({ supplier: 'sbcd', name: 'Trophée', slug: 'trh', reference: 'TRH_014', category: tee.category, price: 10, active: true, variants: [{ color: 'Standard' }] }); await Settings.updateOne({ _id: 'main' }, { $pull: { upgrades: 'articles-photos-1' } }); await setup();
  const l = await Product.find({ reference: /^ABC-(TROPHEE|PORTECLES|COFFRET-PARFUM)/ }).lean(); assert.equal(l.length, 3); assert.ok(l.every((p) => !p.active && p.price === 0 && p.customizable && p.zones.length === 2)); assert.equal(String(l.find((p) => p.art === 'trophy').category), String(tee.category)); await fs.access(path.join(process.env.UPLOADS_DIR, 'trophee.webp'));
  await Product.deleteMany({ reference: /^ABC-TROPHEE/ }); await setup(); assert.equal(await Product.countDocuments({ reference: /^ABC-TROPHEE/ }), 0, 'supprimé : ne revient pas'); await Product.deleteMany({ $or: [{ supplier: 'sbcd' }, { reference: /^ABC-(PORTECLES|COFFRET-PARFUM)/ }] });
});
test('couleurs au choix : seulement si une seule couleur, une fois, retirables', async () => {
  const base = { category: tee.category, price: 10, active: true, customizable: true, techniques: ['uv'], zones: [{ key: 'face', label: 'Face', widthCm: 5, heightCm: 5 }] }; await Product.create([{ ...base, name: 'Seul', slug: 'seul', reference: 'SEUL', variants: [{ color: 'Standard', available: 9 }] }, { ...base, name: 'Deux', slug: 'deux', reference: 'DEUX', variants: [{ color: 'Noir' }, { color: 'Rouge' }] }, { ...base, name: 'Fixe', slug: 'fixe', reference: 'FIXE', customizable: false, variants: [{ color: 'Standard' }] }]);
  const has = async (reference) => (await Product.findOne({ reference }).lean()).decor.filter((d) => d.kind === 'couleur').length; await api('POST', '/admin/products/open-colors', { on: true }, admin); await api('POST', '/admin/products/open-colors', { on: true }, admin);
  assert.deepEqual([await has('SEUL'), await has('DEUX'), await has('FIXE')], [1, 0, 0]); const p = await Product.findOne({ reference: 'SEUL' }).lean();
  const text = { face: [{ id: 'a', type: 'text', text: 'ABC', font: 'Lobster', x: 2, y: 2, w: 2, h: 1, rot: 0 }] }, o = await make('deposit', [{ product: p._id, color: 'Standard', sizes: { Unique: 1 }, technique: 'uv', zones: text, decor: { couleur: 'Rouge' } }]);
  assert.equal((await Order.findById(o.id)).items[0].finish, 'Couleur souhaitée rouge');
  assert.equal((await api('POST', '/admin/products/open-colors', { on: false })).status, 401); assert.ok((await api('POST', '/admin/products/open-colors', { on: false }, admin)).body.changed >= 1); assert.equal(await has('SEUL'), 0); await Product.deleteMany({ reference: { $in: ['SEUL', 'DEUX', 'FIXE'] } });
});
test('grandes cartes : photos posées une fois, image choisie à la main gardée, texte foncé sur photo claire', async () => {
  await Product.create({ supplier: 'sbcd', name: 'Stylo', slug: 'st1', reference: 'ST1', price: 1, active: true, variants: [{ color: 'Noir' }], category: (await Category.create({ name: 'Stylos', slug: 'stylos' }))._id }); await Category.create({ name: 'Notebooks', slug: 'notebooks', image: '/uploads/moi.webp' });
  await Settings.updateOne({ _id: 'main' }, { $pull: { upgrades: 'cartes-photos' } }); await setup(); assert.equal((await Category.findOne({ slug: 'stylos' })).image, '/uploads/carte-stylos.webp'); assert.equal((await Category.findOne({ slug: 'notebooks' })).image, '/uploads/moi.webp');
  const card = (await api('GET', '/cards')).body.find((c) => c.slug === 'stylos'); assert.equal(card.image, '/uploads/carte-stylos.webp'); const { isBright } = await import('../src/services/banner.js'); for (const n of ['stylos', 'high-tech', 'notebooks']) { await fs.copyFile(new URL(`../assets/carte-${n}.webp`, import.meta.url), path.join(process.env.UPLOADS_DIR, `t-${n}.webp`)); assert.equal(await isBright(process.env.UPLOADS_DIR, `/uploads/t-${n}.webp`), true, n); } assert.equal(card.bright, true, "carte"); assert.equal(await isBright(process.env.UPLOADS_DIR, '/uploads/absent.webp'), false);
  await Product.deleteMany({ supplier: 'sbcd' }); await Category.deleteMany({ slug: { $in: ['stylos', 'notebooks'] } });
});
test('bannière : l’article des carnets est retiré une seule fois et reste en vente', async () => {
  await Product.create({ supplier: 'sbcd', name: 'Bloc', slug: 'b9611', reference: '9611', price: 5, active: true, category: tee.category, bannerAt: new Date(), variants: [{ color: 'Bleu' }] }); await Settings.updateOne({ _id: 'main' }, { $pull: { upgrades: 'banniere-sans-carnets' } });
  await setup(); let p = await Product.findOne({ reference: '9611' }).lean(); assert.deepEqual([p.bannerAt, p.active], [null, true]); await Product.updateOne({ _id: p._id }, { bannerAt: new Date() }); await setup(); p = await Product.findOne({ reference: '9611' }).lean(); assert.ok(p.bannerAt, 'remis à la main : gardé'); await Product.deleteOne({ _id: p._id });
});
test('pixel Meta : code entier ou numéro accepté, publié avec les réglages, vidable', async () => {
  const s = (await api('GET', '/admin/settings', null, admin)).body, put = (metaPixel) => api('PUT', '/admin/settings', { ...s, metaPixel }, admin), shown = async () => (await api('GET', '/settings')).body.metaPixel;
  assert.equal((await put("<script>fbq('init', '2084560355421868');</script>")).status, 200); assert.equal(await shown(), '2084560355421868'); assert.equal((await put('bonjour')).status, 400); assert.equal(await shown(), '2084560355421868'); await put(''); assert.equal(await shown(), '');
});
test('pixel Meta écrit dans les pages publiques, jamais dans les pages privées', async () => {
  const html = async (u) => (await get(u)).text; await Settings.updateOne({ _id: 'main' }, { metaPixel: '2084560355421868' });
  for (const u of ['/', '/boutique', '/contact']) { const h = await html(u); assert.match(h, /fbq\('init', '2084560355421868'\)/, u); assert.match(h, /<body>[\s\S]*<noscript><img[^>]*2084560355421868/); }
  for (const u of ['/commande/abc', '/compte', '/devis/abc', '/admin', '/design/abc']) assert.doesNotMatch(await html(u), /fbq|facebook\.com\/tr/, u);
  await Settings.updateOne({ _id: 'main' }, { metaPixel: '' }); assert.doesNotMatch(await html('/'), /fbq/);
});
test('suppression des commandes : stock rendu, alertes effacées, une commande gardée, clients intacts', async () => {
  await Product.updateOne({ _id: tee._id }, { 'variants.0.available': 50 }); const { listOrders, removeOrders } = await import('../src/services/purge.js'), p0 = (await Product.findById(tee._id)).toObject(), v = p0.variants[0], line = { product: tee._id, color: v.color, sizes: { [v.size]: 2 } }, now = async () => { const p = await Product.findById(tee._id).lean(), x = p.variants.find((y) => y.color === v.color && y.size === v.size); return [x.available, x.reserved, p.sold || 0]; }, users = await User.countDocuments(), before = await now();
  const a = await make('delivery', [line]), b = await make('delivery', [line]); assert.notDeepEqual(await now(), before); const A = await Order.findById(a.id).lean(), B = await Order.findById(b.id).lean(), others = (await Order.find({ _id: { $nin: [A._id, B._id] } }).select('number')).map((o) => o.number);
  const list = await listOrders([...others, B.number]); assert.deepEqual(list.map((o) => o.number), [A.number]); await removeOrders(list); assert.equal(await Order.countDocuments({ _id: A._id }), 0); assert.equal(await Order.countDocuments({ _id: B._id }), 1);
  await removeOrders(list); await removeOrders(await listOrders(others)); assert.deepEqual(await now(), before, 'stock comme avant, même relancé'); assert.equal(await User.countDocuments(), users); assert.equal((await api('GET', '/admin/notifications', null, admin)).status, 200);
});
test('fenêtre ouverte par Meta : lien gardé sur les pages publiques, coupé sur les pages privées', async () => {
  for (const u of ['/', '/boutique']) { const { headers } = await get(u); assert.equal(headers.get('cross-origin-opener-policy'), null, u); assert.equal(headers.get('referrer-policy'), 'strict-origin-when-cross-origin'); assert.equal(headers.get('x-frame-options'), 'SAMEORIGIN'); }
  for (const u of ['/commande/abc', '/compte', '/admin', '/connexion']) { const { headers } = await get(u); assert.equal(headers.get('cross-origin-opener-policy'), 'same-origin', u); assert.equal(headers.get('referrer-policy'), 'no-referrer', u); }
});
