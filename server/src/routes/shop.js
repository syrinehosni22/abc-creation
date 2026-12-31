import { bannerItems, cardShots, isBright } from '../services/banner.js';
import { vipSection } from '../services/vip.js';
import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { rateLimit } from 'express-rate-limit';
import { Category, Clipart, Design, Message, Order, Product, Quote, Subscriber, getSettings, nextNumber } from '../models/index.js';
import { balanceOf, depositLeft, paidOf, paymentStatus, priceCart, promoError, currentPrice } from '../domain.js';
import { identify } from '../services/auth.js';
import { cleanZones, createOrder, dueNow, findPromo, recordPayment, resolveLines } from '../services/orders.js';
import { addressOf, contactOf, fail, id, isEmail, num, requireContact, rx, slugify, str, token } from '../services/util.js';
import { confirmClicToPay, confirmKonnect, startPayment } from '../services/payment.js';
import { reserve } from '../services/stock.js';
import { client, mail } from '../services/mail.js';
import { notify } from '../services/notify.js';
import { renderPdf } from '../services/pdf.js';
import { config } from '../config.js';

export const shop = Router();
shop.use(identify);
const slow = rateLimit({ windowMs: 10 * 60e3, limit: 150, standardHeaders: true, legacyHeaders: false, message: { error: 'Trop de demandes. Réessayez dans quelques minutes.' } });
const PUBLIC_SETTINGS = ['shopName', 'phone', 'whatsapp', 'email', 'address', 'hours', 'facebook', 'instagram', 'shippingFee', 'freeShippingFrom', 'depositRate', 'vatRate', 'techniques', 'terms', 'faq', 'about', 'location', 'metaPixel'];

shop.get('/settings', async (_q, res) => { const s = await getSettings(); res.json(Object.fromEntries(PUBLIC_SETTINGS.map((k) => [k, s[k]]))); });
async function categoryList() {
  const [cats, counts] = await Promise.all([Category.find().sort('order name').lean(), Product.aggregate([{ $match: { active: true } }, { $sort: { featured: -1, _id: 1 } }, { $group: { _id: '$category', n: { $sum: 1 }, photos: { $push: { $first: '$photos' } } } }])]);
  const own = (c) => counts.find((x) => String(x._id) === String(c._id))?.n || 0, total = (c) => cats.filter((x) => String(x.parent) === String(c._id)).reduce((s, x) => s + total(x), own(c));
  // quelques vraies photos par catégorie, sous-catégories comprises, pour illustrer l'accueil
  const shots = (c) => [...(counts.find((x) => String(x._id) === String(c._id))?.photos.filter(Boolean).slice(0, 8) || []), ...cats.filter((x) => String(x.parent) === String(c._id)).flatMap(shots)].slice(0, 8);
  return cats.map((c) => ({ ...c, count: total(c), photos: shots(c) }));
}
shop.get('/categories', async (_q, res) => res.json(await categoryList()));
// les grandes cartes de l'accueil : catégories cochées, puis celles qui ont une image, puis les plus fournies (la VIP a sa propre section)
shop.get('/cards', async (_q, res) => {
  const list = (await categoryList()).filter((c) => !c.parent && c.count && (c.image || c.spotlight || (c.photos.length && !/\bvip\b/i.test(c.name)))).sort((a, b) => !!b.spotlight - !!a.spotlight || !!b.image - !!a.image || b.count - a.count), out = [];
  list.splice(list.filter((c) => c.image || c.spotlight).length >= 6 ? 6 : 3); // une ou deux rangées pleines
  for (const c of list) out.push({ slug: c.slug, name: c.name, count: c.count, image: c.image || null, bright: await isBright(UPLOADS, c.image), cuts: c.image ? [] : await cardShots(UPLOADS, c.photos), photo: c.photos[0] || null });
  res.json(out);
});
const publicProduct = ({ cost, sold, supplier, supplierId, ...p }) => ({ ...p, currentPrice: currentPrice(p), variants: p.variants.map(({ reserved, minStock, ...v }) => v) });

shop.get('/vip', async (_q, res) => res.json(await vipSection(publicProduct)));
shop.get('/banner', async (_q, res) => res.json(await bannerItems(UPLOADS)));
shop.get('/products', async (req, res) => {
  const q = req.query, f = { active: true };
  if (q.cat) {
    const all = await Category.find().select('slug parent').lean(), c = all.find((x) => x.slug === str(q.cat)), under = (x) => [x._id, ...all.filter((y) => String(y.parent) === String(x._id)).flatMap(under)];
    f.category = c ? { $in: under(c) } : null;
  }
  if (q.q) f.$or = ['name', 'reference', 'description', 'material'].map((k) => ({ [k]: rx(q.q) }));
  if (q.color) f['variants.color'] = str(q.color);
  if (q.material) f.material = str(q.material);
  if (q.tech) f.techniques = str(q.tech);
  if (q.stock) f['variants.available'] = { $gt: 0 };
  if (q.customizable) f.customizable = true;
  if (q.art) f.art = str(q.art, 30);
  if (q.new) f.isNew = true;
  if (q.featured) f.featured = true;
  const now = new Date();
  const promo = { $and: [{ $gt: ['$promoPrice', 0] }, { $lt: ['$promoPrice', '$price'] }, { $or: [{ $not: ['$promoEnds'] }, { $gt: ['$promoEnds', now] }] }] };
  const after = {};
  if (q.promo) after.onSale = true;
  if (q.min || q.max) after.currentPrice = { ...(q.min && { $gte: num(q.min) }), ...(q.max && { $lte: num(q.max) }) };
  const sort = { price: { currentPrice: 1 }, '-price': { currentPrice: -1 }, name: { name: 1 }, sold: { sold: -1 }, new: { createdAt: -1 } }[q.sort] || { featured: -1, sold: -1 };
  const limit = Math.min(48, Math.max(1, num(q.limit, 12))), page = Math.max(1, num(q.page, 1));
  const [r] = await Product.aggregate([
    { $match: f }, { $addFields: { onSale: promo, currentPrice: { $cond: [promo, '$promoPrice', '$price'] } } }, { $match: after },
    { $facet: { items: [{ $sort: { ...sort, _id: 1 } }, { $skip: (page - 1) * limit }, { $limit: limit }], total: [{ $count: 'n' }] } },
  ]);
  const total = r.total[0]?.n || 0;
  res.json({ items: r.items.map(publicProduct), total, page, pages: Math.max(1, Math.ceil(total / limit)) });
});
shop.get('/facets', async (_q, res) => {
  const [colors, materials, techniques] = await Promise.all([
    Product.aggregate([{ $match: { active: true } }, { $unwind: '$variants' }, { $group: { _id: '$variants.color', hex: { $first: '$variants.hex' } } }, { $sort: { _id: 1 } }]),
    Product.distinct('material', { active: true }),
    Product.aggregate([{ $match: { active: true, customizable: true } }, { $unwind: '$techniques' }, { $group: { _id: '$techniques', n: { $sum: 1 } } }]),
  ]);
  res.json({ colors: colors.map((c) => ({ color: c._id, hex: c.hex })), materials: materials.filter(Boolean).sort(), techniques: Object.fromEntries(techniques.map((t) => [t._id, t.n])) });
});
/** Types d'articles à personnaliser (stylo, bloc-notes, mug…) avec leur nombre de modèles et le premier d'entre eux. */
shop.get('/types', async (_q, res) => {
  const list = await Product.aggregate([{ $match: { active: true, customizable: true } }, { $sort: { featured: -1, sold: -1, _id: 1 } }, { $group: { _id: '$art', n: { $sum: 1 }, first: { $first: { slug: '$slug', name: '$name', art: '$art', photos: '$photos', blank: '$blank', zones: '$zones', variants: { $map: { input: '$variants', as: 'v', in: { color: '$$v.color', hex: '$$v.hex', photo: '$$v.photo' } } } } } } }, { $sort: { n: -1, _id: 1 } }]);
  res.json(list.sort((a, b) => (a._id === 'box') - (b._id === 'box')).map((t) => ({ art: t._id, n: t.n, first: t.first })));
});
shop.get('/products/:slug', async (req, res) => {
  const p = await Product.findOne({ slug: str(req.params.slug), active: true }).populate('category', 'name slug').lean() || fail(404, 'Ce produit n’existe pas ou n’est plus en vente.');
  res.json(publicProduct(p));
});
shop.get('/cliparts', async (_q, res) => res.json(await Clipart.find({ active: true }).select('-rights').sort('category name').lean()));
shop.get('/designs/shared/:token', async (req, res) => {
  const d = await Design.findOne({ shareToken: str(req.params.token) }).select('-user').populate('product', 'name slug').lean() || fail(404, 'Ce lien de partage n’existe plus.');
  res.json(d);
});
shop.post('/newsletter', slow, async (req, res) => {
  const email = str(req.body.email, 160).toLowerCase(); if (!isEmail(email)) fail(400, 'Indiquez une adresse e-mail valide.');
  await Subscriber.updateOne({ email }, { email }, { upsert: true }); res.json({ ok: true });
});
shop.post('/contact', slow, async (req, res) => {
  const b = req.body, m = { name: str(b.name, 120), email: str(b.email, 160), phone: str(b.phone, 40), subject: str(b.subject, 160), text: str(b.text, 4000) };
  if (!m.name || !isEmail(m.email) || !m.text) fail(400, 'Indiquez votre nom, votre e-mail et votre message.');
  await Message.create(m); await notify('message', `Message de ${m.name}`, m.subject || m.text.slice(0, 120), '/admin/messages'); res.status(201).json({ ok: true });
});

/* ---------- Images importées ---------- */
export const UPLOADS = process.env.UPLOADS_DIR || fileURLToPath(new URL('../../uploads', import.meta.url));
const EXT = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp' };
const magic = (b) => (b.subarray(0, 4).toString('hex') === '89504e47' ? 'image/png' : b.subarray(0, 3).toString('hex') === 'ffd8ff' ? 'image/jpeg' : b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' ? 'image/webp' : null);
export const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024, files: 1 } });
/** Le type est lu dans le contenu du fichier, pas dans son nom. */
export async function saveImage(file) {
  if (!file) fail(400, 'Choisissez une image.');
  const type = magic(file.buffer); if (!type) fail(400, 'Formats acceptés : PNG, JPG et WebP.');
  const name = token() + EXT[type];
  await fs.mkdir(UPLOADS, { recursive: true }); await fs.writeFile(path.join(UPLOADS, name), file.buffer);
  return `/uploads/${name}`;
}
shop.post('/uploads', slow, upload.single('file'), async (req, res) => res.status(201).json({ url: await saveImage(req.file) }));

/* ---------- Panier et commandes ---------- */
shop.post('/cart/price', async (req, res) => {
  const { items, settings } = await resolveLines(req.body.lines, { quote: true });
  let promo = null, promoMessage = null;
  if (req.body.promoCode) try { promo = await findPromo(req.body.promoCode, items); } catch (e) { promoMessage = e.message; }
  const products = await Product.find({ _id: { $in: items.map((i) => i.product) } }).select('quoteOnly maxDirectQty variants allowBackorder').lean();
  const quoteRequired = items.some((i) => { const p = products.find((x) => String(x._id) === String(i.product)); return p.quoteOnly || i.qty > p.maxDirectQty; });
  const short = items.flatMap((i) => { const p = products.find((x) => String(x._id) === String(i.product)); return p.allowBackorder ? [] : Object.entries(i.sizes).filter(([s, n]) => (p.variants.find((v) => v.color === i.color && v.size === s)?.available || 0) < n).map(([s]) => `${i.name}, ${i.color}, taille ${s}`); });
  res.json({ lines: items.map(({ product, unit, total, qty, customized, discountPct, marking }) => ({ unit, total, qty, customized, discountPct, marking, quoteOnly: !!products.find((x) => String(x._id) === String(product)).quoteOnly })), totals: priceCart(items, { promo, shipping: req.body.shipping === 'pickup' ? 'pickup' : 'home', settings }), promoMessage, promoOk: !!promo, quoteRequired, short });
});
const publicOrder = (o) => {
  const { gateway, user, history, ...x } = o.toObject ? o.toObject({ flattenMaps: true }) : o;
  if (x.delivery) delete x.delivery.note; // note interne
  return { ...x, history: history.map(({ status, date }) => ({ status, date })), paid: paidOf(x), balance: balanceOf(x), paymentStatus: paymentStatus(x), due: dueNow(x) };
};
shop.post('/orders', slow, async (req, res) => {
  const b = req.body, customer = contactOf(b.customer); requireContact(customer);
  const shippingMode = b.shippingMode === 'pickup' ? 'pickup' : 'home', address = addressOf(b.address);
  if (!address.street || !address.city || !address.region) fail(400, 'Indiquez votre adresse, votre ville et votre gouvernorat.');
  if (!b.acceptTerms) fail(400, 'Acceptez les conditions générales pour commander.');
  const order = await createOrder({ lines: b.lines, customer, address, shippingAddress: b.shippingAddress ? addressOf(b.shippingAddress) : address, shippingMode, promoCode: b.promoCode, note: str(b.note, 1000), plan: str(b.plan), user: req.user });
  res.status(201).json({ token: order.token, number: order.number, needsPayment: !['delivery', 'cash'].includes(order.paymentPlan) });
});
const orderBy = async (t) => await Order.findOne({ token: str(t) }) || fail(404, 'Commande introuvable.');
shop.get('/orders/:token', async (req, res) => res.json(publicOrder(await orderBy(req.params.token))));
shop.get('/orders/:token/pdf', async (req, res) => { const o = await orderBy(req.params.token); renderPdf(res, 'invoice', [o], await getSettings()); });
shop.post('/orders/:token/pay', slow, async (req, res) => res.json(await startPayment(await orderBy(req.params.token))));
shop.post('/orders/:token/pay/simulate', async (req, res) => {
  if (config.provider !== 'simulation') fail(404, 'Page introuvable.');
  const o = await orderBy(req.params.token), due = dueNow(o); if (!(due.amount > 0)) fail(409, 'Cette commande est déjà réglée.');
  res.json(publicOrder(await recordPayment(o._id, { ...due, method: 'Carte bancaire', reference: `TEST-${o.number}-${o.payments.length + 1}` })));
});
/** Le client choisit de verser l'avance en espèces ; l'équipe la valide ensuite dans l'administration. */
shop.post('/orders/:token/cash', slow, async (req, res) => {
  const o = await orderBy(req.params.token); if (o.status !== 'received' || !depositLeft(o)) fail(409, 'Aucune avance n’est attendue pour cette commande.');
  if (o.paymentPlan !== 'cash') { o.paymentPlan = 'cash'; o.history.push({ status: o.status, author: 'Client', note: 'Avance en espèces choisie' }); await o.save(); await notify('order', `Commande ${o.number} : avance en espèces`, `${o.customer.firstName} ${o.customer.lastName} versera ${depositLeft(o)} DT en espèces. À valider à la réception.`, `/admin/commandes/${o._id}`); }
  res.json(publicOrder(o));
});
shop.post('/orders/:token/proof', async (req, res) => {
  const o = await orderBy(req.params.token); if (o.proof?.status !== 'sent') fail(409, 'Aucun bon à tirer n’attend votre réponse.');
  const ok = req.body.approve === true, comment = str(req.body.comment, 1000); if (!ok && !comment) fail(400, 'Indiquez les corrections souhaitées.');
  o.proof.status = ok ? 'approved' : 'changes'; o.proof.comment = comment; o.proof.date = new Date();
  o.history.push({ status: o.status, author: 'Client', note: ok ? 'Bon à tirer accepté' : `Correction demandée : ${comment}` });
  await o.save(); await notify('order', `Commande ${o.number} : ${ok ? 'visuel accepté' : 'correction demandée'}`, comment || `${o.customer.firstName} ${o.customer.lastName} a accepté le bon à tirer.`, `/admin/commandes/${o._id}`); res.json(publicOrder(o));
});
shop.get('/payments/clictopay/return', async (req, res) => {
  const { order, paid } = await confirmClicToPay(str(req.query.orderId, 80));
  res.redirect(client(`/commande/${order.token}?paiement=${paid ? 'ok' : 'echec'}`));
});

shop.get('/payments/konnect/return', async (req, res) => {
  if (config.provider !== 'konnect') fail(404, 'Page introuvable.');
  const { order, paid } = await confirmKonnect(str(req.query.payment_ref, 80));
  res.redirect(client(`/commande/${order.token}?paiement=${paid ? 'ok' : 'echec'}`));
});

/* ---------- Devis ---------- */
shop.post('/quotes', slow, async (req, res) => {
  const b = req.body, customer = contactOf(b.customer); requireContact(customer);
  const { items } = await resolveLines(b.lines, { quote: true });
  const logo = str(b.logo, 200); if (logo && !/^\/uploads\/[\w.-]+$/.test(logo)) fail(400, 'Le logo n’est pas valide.');
  const technique = str(b.technique, 40);
  if (logo) for (const i of items) { i.customized = true; i.technique ||= technique; }
  const desiredDate = b.desiredDate ? new Date(str(b.desiredDate, 10)) : undefined; if (desiredDate && isNaN(desiredDate)) fail(400, 'Date souhaitée invalide.');
  const q = await Quote.create({ number: await nextNumber('DEV'), token: token(), user: req.user?._id, customer, address: addressOf(b.address), items, logo, desiredDate, note: str(b.note, 2000) });
  await mail(customer.email, `Demande de devis ${q.number} reçue`, [`Bonjour ${customer.firstName},`, 'Nous avons bien reçu votre demande. Nous vous enverrons un devis chiffré.'], { label: 'Suivre ma demande', url: client(`/devis/${q.token}`) });
  await notify('quote', `Nouvelle demande de devis ${q.number}`, `${customer.company || `${customer.firstName} ${customer.lastName}`} : ${items.map((i) => `${i.qty} x ${i.name}`).join(', ').slice(0, 200)}`, `/admin/devis/${q._id}`);
  res.status(201).json({ token: q.token, number: q.number });
});
const quoteBy = async (t) => {
  const q = await Quote.findOne({ token: str(t) }).populate('order', 'token number') || fail(404, 'Devis introuvable.');
  if (q.status === 'sent' && q.validUntil < new Date()) { q.status = 'expired'; await q.save(); }
  return q;
};
const publicQuote = (q) => { const x = q.toObject({ flattenMaps: true }); delete x.user; if (['received', 'pricing'].includes(x.status)) { delete x.totals; x.items.forEach((i) => { delete i.unit; delete i.total; }); } return x; };
shop.get('/quotes/:token', async (req, res) => res.json(publicQuote(await quoteBy(req.params.token))));
shop.get('/quotes/:token/pdf', async (req, res) => { const q = await quoteBy(req.params.token); if (!q.totals) fail(409, 'Ce devis n’est pas encore chiffré.'); renderPdf(res, 'quote', [q], await getSettings()); });
shop.post('/quotes/:token/respond', slow, async (req, res) => {
  const q = await quoteBy(req.params.token), action = str(req.body.action), text = str(req.body.comment, 1000);
  if (action === 'comment') { if (!text) fail(400, 'Écrivez votre commentaire.'); q.comments.push({ author: 'Client', text }); await q.save(); await notify('quote', `Devis ${q.number} : message du client`, text.slice(0, 200), `/admin/devis/${q._id}`); return res.json(publicQuote(q)); }
  if (!['accept', 'refuse'].includes(action)) fail(400, 'Réponse invalide.');
  const locked = await Quote.findOneAndUpdate({ _id: q._id, status: 'sent' }, { status: action === 'accept' ? 'accepted' : 'refused' }, { returnDocument: 'after' });
  if (!locked) fail(409, 'Ce devis n’attend pas de réponse.');
  if (text) locked.comments.push({ author: 'Client', text });
  if (action === 'accept') try {
    const items = locked.items.map((i) => { const { _id, ...x } = i.toObject({ flattenMaps: true }); return x; });
    await reserve(items, { force: true, author: 'Devis' });
    const o = await Order.create({ number: await nextNumber('CMD'), token: token(), user: locked.user, fromQuote: locked._id, customer: locked.customer, address: locked.address, shippingAddress: locked.address, items, totals: locked.totals, paymentPlan: locked.totals.customized ? 'deposit' : 'full', note: locked.note, history: [{ status: 'received', author: 'Client', note: `Devis ${locked.number} accepté` }] });
    locked.order = o._id;
  } catch (e) { locked.status = 'sent'; await locked.save(); throw e; }
  await locked.save(); await locked.populate('order', 'token number'); await notify('quote', `Devis ${locked.number} ${action === 'accept' ? 'accepté' : 'refusé'}`, `${locked.customer.firstName} ${locked.customer.lastName}, ${locked.totals.total} DT`, action === 'accept' ? `/admin/commandes/${locked.order._id}` : `/admin/devis/${locked._id}`); res.json(publicQuote(locked));
});
