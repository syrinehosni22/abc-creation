import { openColors } from '../services/setup.js';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { Banner, Category, Clipart, ExportLog, Message, Notification, Order, Product, Promo, Quote, Settings, StockMovement, User, getSettings } from '../models/index.js';
import { MIN_DEPOSIT, balanceOf, computeStats, depositLeft, paidOf, paymentStatus, preparationBlock, priceCart, round, NEXT } from '../domain.js';
import { identify, publicUser, role } from '../services/auth.js';
import { fail, id, isEmail, num, range, rx, slugify, str } from '../services/util.js';
import { adjust } from '../services/stock.js';
import { recordPayment, setStatus } from '../services/orders.js';
import { client, mail } from '../services/mail.js';
import { exportData, findOrders } from '../services/exports.js';
import { renderPdf } from '../services/pdf.js';
import { saveImage, upload, UPLOADS } from './shop.js';
import { BANNER_MAX, refreshBanner, shrinkBanner } from '../services/banner.js';
import { mapQuery } from '../services/map.js';
import { products as seedProducts } from '../seed-data.js';

export const admin = Router();
admin.use(identify, role('admin', 'commercial'));
admin.use(['/products', '/banners'], (req, res, next) => { if (req.method !== 'GET') res.on('finish', refreshBanner); next(); });
const only = role('admin');
const who = (req) => `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() || req.user.email;

/* ---------- Tableau de bord ---------- */
async function stats(q) {
  const { from, to } = range(q), end = to || new Date(), start = from || new Date(end.getTime() - 29 * 864e5);
  if (!from) start.setHours(0, 0, 0, 0);
  if (start > end) fail(400, 'La date de début doit précéder la date de fin.');
  const unit = ['day', 'month', 'year'].includes(q.unit) ? q.unit : 'day';
  if (unit === 'day' && end - start > 400 * 864e5) fail(400, 'Choisissez un affichage par mois pour une période de plus d’un an.');
  const [orders, quotes, products, s] = await Promise.all([
    Order.find().select('status createdAt totals payments customer items.name items.category items.qty items.total items.product fromQuote').lean(),
    Quote.find().select('status createdAt').lean(), Product.find().select('name active cost variants allowBackorder').lean(), getSettings()]);
  return computeStats({ orders, quotes, products, from: start, to: end, unit, vatRate: s.vatRate });
}
admin.get('/stats', async (req, res) => res.json(await stats(req.query)));

/* ---------- Commandes ---------- */
const view = (o) => { const x = o.toObject ? o.toObject({ flattenMaps: true }) : o; return { ...x, paid: paidOf(x), balance: balanceOf(x), paymentStatus: paymentStatus(x), next: NEXT[x.status], block: preparationBlock(x), depositLeft: depositLeft(x) }; };
admin.get('/orders', async (req, res) => {
  const list = await findOrders(req.query, '-items.zones -items.previews -history'), page = Math.max(1, num(req.query.page, 1)), size = 20;
  res.json({ items: list.slice((page - 1) * size, page * size).map(view), total: list.length, page, pages: Math.max(1, Math.ceil(list.length / size)) });
});
admin.get('/orders.pdf', async (req, res) => { const list = (await findOrders(req.query)).slice(0, 200); if (!list.length) fail(404, 'Aucune commande pour ces filtres.'); renderPdf(res, 'invoice', list, await getSettings()); });
const order = async (req) => await Order.findById(id(req.params.id)) || fail(404, 'Commande introuvable.');
admin.get('/orders/:id', async (req, res) => res.json(view(await order(req))));
admin.post('/orders/:id/status', async (req, res) => {
  let o = await setStatus(await order(req), str(req.body.status), who(req), str(req.body.note, 500));
  // livrée et réglée au livreur : le solde est encaissé dans la même action
  if (o.status === 'delivered' && req.body.collect === true && balanceOf(o) > 0) o = await recordPayment(o._id, { amount: balanceOf(o), method: 'Livraison', kind: paidOf(o) > 0 ? 'balance' : 'full', reference: `LIV-${o.number}`, author: who(req) });
  res.json(view(o));
});
/** Avance reçue en espèces : l'enregistrer valide la commande. La référence empêche un double encaissement. */
admin.post('/orders/:id/cash-deposit', async (req, res) => {
  const o = await order(req), left = depositLeft(o); if (!left) fail(409, 'Aucune avance n’est attendue pour cette commande.');
  const amount = req.body.amount == null || req.body.amount === '' ? left : round(num(req.body.amount));
  if (amount < left) fail(400, `L’avance obligatoire est de ${left} DT.`); if (amount > balanceOf(o)) fail(400, 'Le montant dépasse le solde restant.');
  res.json(view(await recordPayment(o._id, { amount, method: 'Espèces', kind: amount >= o.totals.total ? 'full' : 'deposit', reference: `ESP-${o.number}-${o.payments.length + 1}`, author: who(req) })));
});
admin.put('/orders/:id/delivery', async (req, res) => {
  const o = await order(req), b = req.body, plannedAt = b.plannedAt ? new Date(str(b.plannedAt, 10)) : null;
  if (['cancelled', 'returned'].includes(o.status)) fail(409, 'Cette commande est close.'); if (plannedAt && isNaN(plannedAt)) fail(400, 'Date de livraison invalide.');
  o.delivery = { carrier: str(b.carrier, 80), tracking: str(b.tracking, 80), plannedAt, note: str(b.note, 500) }; await o.save(); res.json(view(o));
});
/** Espace livraisons : nombre de commandes par statut et liste du statut choisi, la plus ancienne d'abord. */
admin.get('/deliveries', async (req, res) => {
  const status = str(req.query.status), f = NEXT[status] ? { status } : {}; if (req.query.q) f.$or = ['number', 'customer.lastName', 'customer.firstName', 'customer.phone', 'shippingAddress.city', 'shippingAddress.region', 'delivery.tracking'].map((k) => ({ [k]: rx(req.query.q) }));
  const closed = ['delivered', 'cancelled', 'returned'].includes(status);
  const [counts, items, carriers] = await Promise.all([Order.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]), Order.find(f).select('-items.zones -items.previews').sort(closed || !status ? '-updatedAt' : 'createdAt').limit(200), Order.distinct('delivery.carrier')]);
  res.json({ counts: Object.fromEntries(counts.map((c) => [c._id, c.n])), items: items.map(view), carriers: carriers.filter(Boolean).sort() });
});

/* ---------- Notifications ---------- */
admin.get('/notifications', async (req, res) => {
  const me = req.user._id, [items, counts] = await Promise.all([Notification.find().sort('-createdAt').limit(30).lean(), Notification.aggregate([{ $match: { readBy: { $ne: me } } }, { $group: { _id: '$kind', n: { $sum: 1 } } }])]);
  const by = Object.fromEntries(counts.map((c) => [c._id, c.n]));
  res.json({ unread: counts.reduce((s, c) => s + c.n, 0), by, items: items.map(({ readBy, ...n }) => ({ ...n, read: readBy.some((x) => String(x) === String(me)) })) });
});
admin.post('/notifications/read', async (req, res) => { await Notification.updateMany({ readBy: { $ne: req.user._id }, ...(req.body.link && { link: str(req.body.link, 200) }) }, { $addToSet: { readBy: req.user._id } }); res.json({ ok: true }); });
admin.post('/orders/:id/payments', async (req, res) => {
  const o = await order(req), b = req.body, amount = round(num(b.amount)), refund = b.kind === 'refund';
  if (!(amount > 0)) fail(400, 'Indiquez un montant positif.');
  if (refund && req.user.role !== 'admin') fail(403, 'Seul un administrateur peut enregistrer un remboursement.');
  if (refund && amount > paidOf(o)) fail(400, 'Le remboursement dépasse le montant payé.');
  if (!refund && amount > balanceOf(o)) fail(400, 'Le montant dépasse le solde restant.');
  const kind = refund ? 'refund' : paidOf(o) > 0 ? 'balance' : amount >= o.totals.total ? 'full' : 'deposit';
  res.json(view(await recordPayment(o._id, { amount, method: str(b.method), kind, reference: str(b.reference, 80) || `MAN-${new mongoose.Types.ObjectId()}`, author: who(req) })));
});
admin.post('/orders/:id/check', async (req, res) => { const o = await order(req); o.visualChecked = true; o.history.push({ status: o.status, author: who(req), note: 'Visuel contrôlé' }); await o.save(); res.json(view(o)); });
admin.post('/orders/:id/proof', async (req, res) => {
  const o = await order(req); if (!o.totals.customized) fail(400, 'Cette commande ne contient pas d’article personnalisé.');
  if (['shipped', 'ready', 'delivered', 'cancelled', 'returned'].includes(o.status)) fail(409, 'Il est trop tard pour envoyer un bon à tirer.');
  o.proof = { status: 'sent', message: str(req.body.message, 1000), version: (o.proof?.version || 0) + 1, date: new Date() };
  o.history.push({ status: o.status, author: who(req), note: `Bon à tirer n°${o.proof.version} envoyé` }); await o.save();
  await mail(o.customer.email, `Votre visuel à valider, commande ${o.number}`, ['Vérifiez votre visuel avant la préparation de la commande.', o.proof.message], { label: 'Voir et valider', url: client(`/commande/${o.token}`) });
  res.json(view(o));
});

/* ---------- Devis ---------- */
admin.get('/quotes', async (req, res) => { const f = { ...range(req.query).filter }; if (req.query.status) f.status = str(req.query.status); if (req.query.q) f.$or = ['number', 'customer.lastName', 'customer.company', 'customer.email'].map((k) => ({ [k]: rx(req.query.q) })); res.json(await Quote.find(f).sort('-createdAt').select('-items.zones -items.previews').limit(300).lean()); });
const quote = async (req) => await Quote.findById(id(req.params.id)).populate('order', 'number') || fail(404, 'Devis introuvable.');
admin.get('/quotes/:id', async (req, res) => res.json((await quote(req)).toObject({ flattenMaps: true })));
admin.put('/quotes/:id', async (req, res) => {
  const q = await quote(req), b = req.body, s = await getSettings();
  if (!['received', 'pricing'].includes(q.status)) fail(409, 'Un devis envoyé est figé.');
  for (const i of q.items) { const x = (b.items || []).find((y) => String(y._id) === String(i._id)); if (!x) continue; const unit = num(x.unit, -1); if (unit < 0) fail(400, 'Prix unitaire invalide.'); i.unit = round(unit); i.total = round(unit * i.qty); i.customized = !!x.customized; }
  q.shipping = Math.max(0, num(b.shipping)); q.message = str(b.message, 2000);
  q.totals = priceCart(q.items.map((i) => ({ total: i.total, customized: i.customized })), { settings: { ...s, shippingFee: q.shipping, freeShippingFrom: 0 } });
  q.status = 'pricing';
  if (b.send) {
    const until = b.validUntil ? new Date(`${str(b.validUntil, 10)}T23:59:59`) : new Date(Date.now() + s.quoteValidityDays * 864e5);
    if (isNaN(until) || until < new Date()) fail(400, 'La date de validité doit être dans le futur.');
    q.validUntil = until; q.status = 'sent';
  }
  await q.save();
  if (b.send) await mail(q.customer.email, `Votre devis ${q.number}`, [`Bonjour ${q.customer.firstName},`, `Votre devis est prêt : ${q.totals.total} DT TTC, valable jusqu’au ${q.validUntil.toLocaleDateString('fr-FR')}.`, q.message], { label: 'Voir et accepter le devis', url: client(`/devis/${q.token}`) });
  res.json(q.toObject({ flattenMaps: true }));
});
admin.post('/quotes/:id/remind', async (req, res) => { const q = await quote(req); if (q.status !== 'sent') fail(409, 'Seul un devis envoyé peut être relancé.'); await mail(q.customer.email, `Rappel : votre devis ${q.number}`, [`Votre devis est valable jusqu’au ${q.validUntil.toLocaleDateString('fr-FR')}.`], { label: 'Voir le devis', url: client(`/devis/${q.token}`) }); q.comments.push({ author: who(req), text: 'Relance envoyée' }); await q.save(); res.json(q.toObject({ flattenMaps: true })); });
admin.post('/quotes/:id/comment', async (req, res) => { const q = await quote(req), text = str(req.body.text, 1000); if (!text) fail(400, 'Écrivez votre réponse.'); q.comments.push({ author: who(req), text }); await q.save(); res.json(q.toObject({ flattenMaps: true })); });

/* ---------- Produits et stock ---------- */
const EXAMPLES = seedProducts.map((p) => p.reference), isExample = (p) => !p.supplier && !p.photos?.length && EXAMPLES.includes(p.reference);
admin.get('/products', async (req, res) => res.json((await Product.find(req.query.q ? { $or: [{ name: rx(req.query.q) }, { reference: rx(req.query.q) }] } : {}).populate('category', 'name').sort('name').lean()).map((p) => ({ ...p, example: isExample(p) }))));
admin.get('/products/:id', async (req, res) => res.json(await Product.findById(id(req.params.id)).lean() || fail(404, 'Produit introuvable.')));
const list = (v) => (Array.isArray(v) ? v : []);
/** Photo et cadre choisis pour une zone d'impression. Le cadre est en % de l'article affiché seul ; sans photo du produit, il ne sert plus. */
const place = (z, photos) => { if (!list(photos).length) return {}; const at = (v, lo, hi) => Math.min(hi, Math.max(lo, num(v))), a = z.area; return { ...(z.photo && list(photos).includes(z.photo) && { photo: str(z.photo) }), ...(num(a?.w) > 0 && { area: { x: at(a.x, 0, 100), y: at(a.y, 0, 100), w: at(a.w, 1, 100), rot: at(a.rot, -180, 180), ...(num(a.skew) && { skew: at(a.skew, -60, 60) }) } }) }; };
const PIC = /^\/(uploads|modeles)\/[\w.-]+$/, HEX = /^#[\da-f]{6}$/i;
/** Finitions proposées au client : ruban ou nœud, avec leurs couleurs et leur supplément. */
const decor = (l) => { const seen = new Set(); return list(l).map((d) => ({ key: slugify(d.key || d.label), label: str(d.label, 40), kind: ['ruban', 'couleur'].includes(d.kind) ? d.kind : 'noeud', extra: Math.max(0, num(d.extra)), colors: list(d.colors).map((c) => ({ name: str(c.name, 40), hex: HEX.test(c.hex) ? c.hex : '#d7263d' })).filter((c) => c.name).slice(0, 20), ...(num(d.area?.w) > 0 && { area: { x: Math.min(100, Math.max(0, num(d.area.x))), y: Math.min(100, Math.max(0, num(d.area.y))), w: Math.min(100, Math.max(5, num(d.area.w))), rot: num(d.area.rot) } }) })).filter((d) => d.key && d.colors.length && !seen.has(d.key) && seen.add(d.key)).slice(0, 6); };
function productBody(b) {
  const p = {
    name: str(b.name, 120), slug: slugify(b.slug || b.name), reference: str(b.reference, 40), description: str(b.description, 4000), material: str(b.material, 80), leadTime: str(b.leadTime, 80), category: b.category ? id(b.category?._id || b.category) : null,
    art: str(b.art, 30), photos: list(b.photos).map((x) => str(x)).filter((x) => PIC.test(x)), price: num(b.price, -1), promoPrice: b.promoPrice ? num(b.promoPrice) : null, promoEnds: b.promoEnds ? new Date(b.promoEnds) : null, cost: Math.max(0, num(b.cost)),
    tiers: list(b.tiers).map((t) => ({ qty: num(t.qty), discountPct: Math.min(90, num(t.discountPct)) })).filter((t) => t.qty > 1 && t.discountPct > 0), optionName: str(b.optionName, 40), options: list(b.options).map((o) => ({ label: str(o.label, 60), extra: num(o.extra) })).filter((o) => o.label),
    blank: PIC.test(b.blank) ? b.blank : '', decor: decor(b.decor), quoteOnly: !!b.quoteOnly, maxDirectQty: Math.max(1, num(b.maxDirectQty, 100)), customizable: !!b.customizable, zones: list(b.zones).map((z) => ({ key: slugify(z.key || z.label), label: str(z.label, 40), widthCm: num(z.widthCm), heightCm: num(z.heightCm), ...place(z, b.photos) })).filter((z) => z.key && z.widthCm > 0 && z.heightCm > 0).map((z, i, l) => { const n = l.slice(0, i).filter((x) => x.key === z.key).length; return n ? { ...z, key: `${z.key}-${n + 1}` } : z; }),
    techniques: list(b.techniques).map((t) => str(t, 40)), depositRate: b.depositRate === '' || b.depositRate == null ? null : Math.min(100, Math.max(MIN_DEPOSIT, num(b.depositRate))), allowBackorder: !!b.allowBackorder, active: !!b.active, featured: !!b.featured, isNew: !!b.isNew, seoTitle: str(b.seoTitle, 120), seoDescription: str(b.seoDescription, 320),
  };
  if (!p.name || !p.reference || p.price < 0) fail(400, 'Le nom, la référence et le prix sont obligatoires.');
  if (p.active && !p.price && !p.quoteOnly) fail(400, 'Indiquez un prix, ou « Uniquement sur devis », avant de mettre ce produit en ligne.');
  if (p.customizable && (!p.zones.length || !p.techniques.length)) fail(400, 'Un produit personnalisable exige au moins une zone et une technique.');
  return p;
}
const cleanVariants = (vs) => { const seen = new Set(); return list(vs).map((v) => ({ _id: v._id, color: str(v.color, 60), hex: /^#[\da-f]{6}$/i.test(v.hex) ? v.hex : '#ffffff', size: str(v.size, 20).replace(/[.$]/g, '') || 'Unique', extra: num(v.extra), photo: PIC.test(v.photo) ? v.photo : '', minStock: Math.max(0, num(v.minStock)) })).filter((v) => v.color && !seen.has(v.color + v.size) && seen.add(v.color + v.size)); };
admin.post('/products', only, async (req, res) => {
  const variants = cleanVariants(req.body.variants).map(({ _id, ...v }) => v); if (!variants.length) fail(400, 'Ajoutez au moins une variante.');
  res.status(201).json(await Product.create({ ...productBody(req.body), variants }));
});
admin.put('/products/:id', only, async (req, res) => {
  const body = productBody(req.body), wanted = cleanVariants(req.body.variants), p = await Product.findById(id(req.params.id)) || fail(404, 'Produit introuvable.');
  if (!wanted.length) fail(400, 'Ajoutez au moins une variante.');
  for (const v of [...p.variants]) if (!wanted.some((w) => String(w._id) === String(v._id))) { if (v.available || v.reserved) fail(409, `La variante ${v.color} ${v.size} a encore du stock. Videz-la avant de la supprimer.`); v.deleteOne(); }
  // le stock ne change que par un mouvement tracé, jamais ici
  for (const w of wanted) { const v = w._id && p.variants.id(w._id); if (v) { v.color = w.color; v.hex = w.hex; v.size = w.size; v.extra = w.extra; v.photo = w.photo; v.minStock = w.minStock; } else { const { _id, ...n } = w; p.variants.push(n); } }
  p.set(body); await p.save(); res.json(p);
});
const READY = { $or: [{ price: { $gt: 0 } }, { quoteOnly: true }] };
/** Choisit ou retire un article de la bannière d'accueil. */
admin.patch('/products/:id/banner', only, async (req, res) => {
  const on = !!req.body.banner, p = await Product.findById(id(req.params.id)).select('active bannerAt').lean() || fail(404, 'Produit introuvable.');
  if (on && !p.active) fail(409, 'Mettez d’abord cet article en ligne.');
  if (on && !p.bannerAt && (await Product.countDocuments({ active: true, bannerAt: { $ne: null } })) >= BANNER_MAX) fail(409, `La bannière contient déjà ${BANNER_MAX} articles. Retirez-en un d’abord.`);
  const bannerAt = on ? p.bannerAt || new Date() : null; await Product.updateOne({ _id: p._id }, { bannerAt }); res.json({ bannerAt });
});
admin.patch('/products/:id/active', only, async (req, res) => {
  const active = !!req.body.active, r = await Product.updateOne({ _id: id(req.params.id), ...(active && READY) }, { active });
  if (!r.matchedCount) fail(409, 'Indiquez d’abord un prix, ou « Uniquement sur devis ».');
  res.json({ ok: true });
});
/** Efface les articles d'exemple livrés avec le site, jamais un article importé, créé à la main ou qui a reçu une photo. */
admin.delete('/products/examples', only, async (_q, res) => {
  const ids = (await Product.find({ supplier: { $exists: false }, reference: { $in: EXAMPLES } }).lean()).filter(isExample).map((p) => p._id);
  const r = await Product.deleteMany({ _id: { $in: ids } }); await StockMovement.deleteMany({ product: { $in: ids } }); res.json({ deleted: r.deletedCount });
});
/** Supprime les articles sans prix. Ceux d'une commande ou d'un devis en cours sont gardés. */
admin.delete('/products/unpriced', only, async (_q, res) => {
  const [a, b] = await Promise.all([Order.distinct('items.product', { status: { $nin: ['delivered', 'cancelled', 'returned'] } }), Quote.distinct('items.product', { status: { $in: ['received', 'pricing', 'sent'] } })]);
  const none = { price: { $not: { $gt: 0 } } }, ids = await Product.find({ ...none, _id: { $nin: [...a, ...b] } }).distinct('_id');
  const r = await Product.deleteMany({ _id: { $in: ids } }); await StockMovement.deleteMany({ product: { $in: ids } }); res.json({ deleted: r.deletedCount, kept: await Product.countDocuments(none) });
});
/** Met en ligne d'un coup les articles fournisseur masqués qui ont reçu leur prix. */
admin.post('/products/publish-ready', only, async (_q, res) => { const r = await Product.updateMany({ active: false, supplier: { $exists: true }, price: { $gt: 0 } }, { active: true }); res.json({ published: r.modifiedCount }); });
/** Affiche dans la boutique, « Sur devis », les articles fournisseur masqués qui n'ont pas de prix. */
admin.post('/products/publish-unpriced', only, async (_q, res) => { const r = await Product.updateMany({ active: false, supplier: { $exists: true }, price: { $not: { $gt: 0 } } }, { active: true, quoteOnly: true }); res.json({ published: r.modifiedCount }); });
/** Import CSV. Un article connu ne change que pour les colonnes remplies ; un nouvel article exige référence, nom et prix. */
admin.post('/products/import', only, async (req, res) => {
  const rows = list(req.body.rows).slice(0, 5000), cats = await Category.find().lean(), errors = []; let created = 0, updated = 0, skipped = 0;
  for (const [i, r] of rows.entries()) try {
    const reference = str(r.reference, 40), raw = str(r.price, 20).replace(/\s|DT/gi, '').replace(',', '.'), price = raw === '' ? null : num(raw, NaN);
    if (!reference) throw new Error('référence manquante');
    if (price !== null && !(price >= 0)) throw new Error(`prix illisible pour ${reference}`);
    const category = r.category && cats.find((c) => c.name.toLowerCase() === str(r.category).toLowerCase())?._id;
    const set = { ...(str(r.name) && { name: str(r.name, 120) }), ...(price && { price }), ...(str(r.description) && { description: str(r.description, 4000) }), ...(category && { category }) };
    if (await Product.exists({ reference })) { if (price === null) { skipped++; continue; } if (set.price) await Product.updateOne({ reference, quoteOnly: true, price: { $not: { $gt: 0 } } }, { quoteOnly: false }); await Product.updateOne({ reference }, set); updated++; continue; }
    if (!set.name || price === null) throw new Error(`${reference} est inconnu : ajoutez un nom et un prix`);
    await Product.create({ price: 0, ...set, reference, slug: `${slugify(set.name)}-${slugify(reference)}`, active: false, variants: [{ color: str(r.color, 60) || 'Blanc', size: str(r.size, 20) || 'Unique' }] }); created++;
  } catch (e) { errors.push(`Ligne ${i + 2} : ${e.message}`); }
  res.json({ created, updated, skipped, errors });
});
admin.post('/uploads', only, upload.single('file'), async (req, res) => res.status(201).json({ url: await saveImage(req.file) }));
admin.post('/stock', async (req, res) => { const b = req.body; await adjust({ product: id(b.product), variant: id(b.variant), kind: ['in', 'out', 'inventory'].includes(b.kind) ? b.kind : fail(400, 'Type de mouvement invalide.'), qty: num(b.qty, -1), reason: str(b.reason), author: who(req) }); res.json({ ok: true }); });
/** Couleurs au choix : ajoutées ou retirées d'un coup sur les articles personnalisables qui n'ont qu'une couleur. */
admin.post('/products/open-colors', only, async (req, res) => { const changed = await openColors(req.body.on !== false); refreshBanner(); res.json({ changed }); });
admin.get('/movements', async (req, res) => res.json(await StockMovement.find({ ...range(req.query).filter, ...(req.query.product && { product: id(req.query.product) }) }).sort('-createdAt').limit(200).lean()));

/* ---------- Réglages, clients, contenus ---------- */
admin.get('/settings', async (_q, res) => res.json(await getSettings()));
admin.put('/settings', only, async (req, res) => {
  const b = req.body, set = {};
  for (const k of ['shopName', 'phone', 'whatsapp', 'email', 'address', 'taxId', 'hours', 'facebook', 'instagram', 'notifyEmail']) set[k] = str(b[k]);
  for (const k of ['facebook', 'instagram']) if (set[k] && !/^https?:\/\//i.test(set[k])) set[k] = `https://${set[k]}`; // « www.facebook.com/abc » devient un vrai lien
  for (const k of ['shippingFee', 'freeShippingFrom', 'vatRate', 'unpaidHours']) set[k] = Math.max(0, num(b[k]));
  set.depositRate = num(b.depositRate); if (!(set.depositRate >= MIN_DEPOSIT && set.depositRate <= 100)) fail(400, `Le taux d’avance doit être compris entre ${MIN_DEPOSIT} et 100 %.`);
  if (set.notifyEmail && !isEmail(set.notifyEmail)) fail(400, 'L’e-mail des alertes n’est pas valide.');
  // Google donne une balise entière ou seulement son code : les deux conviennent
  set.googleVerification = (/content=["']([\w-]+)/.exec(b.googleVerification || '')?.[1] || str(b.googleVerification, 120)).replace(/[^\w-]/g, '');
  // Meta donne un code entier ou seulement l'identifiant : les deux conviennent
  set.metaPixel = /init['"]\s*,\s*['"](\d{6,20})/.exec(b.metaPixel || '')?.[1] || str(b.metaPixel, 4000).trim(); if (set.metaPixel && !/^\d{6,20}$/.test(set.metaPixel)) fail(400, 'Le pixel Meta est un numéro. Collez le code donné par Meta ou seulement ce numéro.');
  set.quoteValidityDays = Math.max(1, num(b.quoteValidityDays, 15)); set.terms = str(b.terms, 20000);
  set.faq = list(b.faq).map((f) => ({ q: str(f.q), a: str(f.a, 2000) })).filter((f) => f.q && f.a);
  set.techniques = list(b.techniques).map((t) => ({ key: slugify(t.key || t.label), label: str(t.label, 60), description: str(t.description, 400), ratePerCm2: Math.max(0, num(t.ratePerCm2)), minimum: Math.max(0, num(t.minimum)) })).filter((t) => t.key);
  res.json(await Settings.findByIdAndUpdate('main', set, { returnDocument: 'after', upsert: true }));
});
/* Pages réglables : qui sommes-nous, localisation */
admin.put('/pages', only, async (req, res) => {
  const a = req.body.about || {}, l = req.body.location || {}, link = str(l.link, 1000); if (link && !/^https:\/\/\S+$/.test(link)) fail(400, 'Le lien Google Maps doit commencer par https://');
  if (a.image && !/^\/uploads\/[\w.-]+$/.test(a.image)) fail(400, 'Image invalide.');
  const old = (await getSettings()).about.image, image = a.image && a.image !== old ? await shrinkBanner(UPLOADS, a.image).catch(() => fail(400, 'Cette image ne peut pas être lue. Essayez en JPG ou PNG.')) : a.image || '';
  await Settings.updateOne({ _id: 'main' }, { about: { show: a.show !== false, title: str(a.title, 120) || 'Qui sommes-nous ?', text: str(a.text, 6000), image, points: list(a.points).map((p) => str(p, 120)).filter(Boolean).slice(0, 8) }, location: { show: l.show !== false, title: str(l.title, 120) || 'Nous trouver', link, query: await mapQuery(link), note: str(l.note, 600) } }, { upsert: true });
  res.json(await getSettings());
});
admin.get('/customers', async (req, res) => {
  const users = await User.find({ role: 'client', ...(req.query.q && { $or: ['firstName', 'lastName', 'email', 'company'].map((k) => ({ [k]: rx(req.query.q) })) }) }).sort('-createdAt').limit(500).lean();
  const sums = await Order.aggregate([{ $match: { user: { $in: users.map((u) => u._id) }, status: { $nin: ['cancelled', 'returned'] } } }, { $group: { _id: '$user', n: { $sum: 1 }, total: { $sum: '$totals.total' } } }]);
  res.json(users.map((u) => { const s = sums.find((x) => String(x._id) === String(u._id)); return { ...publicUser(u), createdAt: u.createdAt, orders: s?.n || 0, total: round(s?.total || 0) }; }));
});
admin.get('/staff', only, async (_q, res) => res.json((await User.find({ role: { $ne: 'client' } }).lean()).map(publicUser)));
admin.post('/staff', only, async (req, res) => {
  const b = req.body, email = str(b.email, 160).toLowerCase(); if (!isEmail(email)) fail(400, 'E-mail invalide.');
  if (String(b.password || '').length < 8) fail(400, 'Le mot de passe doit contenir au moins 8 caractères.'); if (await User.exists({ email })) fail(409, 'Cette adresse est déjà utilisée.');
  res.status(201).json(publicUser(await User.create({ email, password: await bcrypt.hash(String(b.password), 12), role: b.role === 'admin' ? 'admin' : 'commercial', firstName: str(b.firstName, 80), lastName: str(b.lastName, 80) })));
});
admin.delete('/staff/:id', only, async (req, res) => { if (String(req.user._id) === req.params.id) fail(400, 'Vous ne pouvez pas supprimer votre propre compte.'); await User.deleteOne({ _id: id(req.params.id), role: { $ne: 'client' } }); res.json({ ok: true }); });
const crud = (path, Model, body) => {
  admin.get(path, async (_q, res) => res.json(await Model.find().sort('-createdAt').lean()));
  admin.post(path, only, async (req, res) => res.status(201).json(await Model.create(body(req.body))));
  admin.put(`${path}/:id`, only, async (req, res) => res.json(await Model.findByIdAndUpdate(id(req.params.id), body(req.body), { returnDocument: 'after' }) || fail(404, 'Élément introuvable.')));
  admin.delete(`${path}/:id`, only, async (req, res) => { if (Model === Category && await Product.exists({ category: id(req.params.id) })) fail(409, 'Cette catégorie contient des produits.'); await Model.deleteOne({ _id: id(req.params.id) }); res.json({ ok: true }); });
};
crud('/promos', Promo, (b) => { const p = { code: str(b.code, 40).toUpperCase(), type: b.type === 'fixed' ? 'fixed' : 'percent', value: num(b.value), minimum: Math.max(0, num(b.minimum)), ends: b.ends ? new Date(`${str(b.ends, 10)}T23:59:59`) : null, active: !!b.active }; if (!p.code || !(p.value > 0) || (p.type === 'percent' && p.value > 100)) fail(400, 'Indiquez un code et une valeur valides.'); return p; });
// icône de la barre de l'accueil ; vide : choisie d'après le nom
admin.put('/categories/:id/icon', only, async (req, res) => {
  const b = req.body, set = { icon: /^[a-z]\w{0,19}$/.test(b.icon || '') ? b.icon : '', iconColor: /^#[\da-f]{6}$/i.test(b.iconColor || '') ? b.iconColor : '', iconHidden: !!b.iconHidden, spotlight: !!b.spotlight };
  res.json(await Category.findByIdAndUpdate(id(req.params.id), set, { returnDocument: 'after' }) || fail(404, 'Élément introuvable.'));
});
// image de la carte de la catégorie sur l'accueil ; vide : une mosaïque de ses produits
admin.put('/categories/:id/image', only, async (req, res) => {
  const image = req.body.image ? await shrinkBanner(UPLOADS, req.body.image).catch((e) => { console.error(e.message); fail(400, 'Cette image ne peut pas être lue. Essayez en JPG ou PNG.'); }) : '';
  res.json(await Category.findByIdAndUpdate(id(req.params.id), { image }, { returnDocument: 'after' }) || fail(404, 'Élément introuvable.'));
});
// renommer une catégorie garde son adresse : les liens déjà connus de Google restent valables
admin.put('/categories/:id', only, async (req, res) => {
  const me = id(req.params.id), b = req.body, name = str(b.name, 80), parent = b.parent ? id(b.parent) : null; if (!name) fail(400, 'Indiquez un nom.');
  const all = await Category.find().select('parent').lean(); for (let k = parent && String(parent); k; k = String(all.find((c) => String(c._id) === k)?.parent || '')) if (k === String(me)) fail(400, 'Une catégorie ne peut pas être rangée dans elle-même.');
  res.json(await Category.findByIdAndUpdate(me, { name, parent, order: num(b.order), ...(/^#[\da-f]{6}$/i.test(b.color || '') && { color: b.color }) }, { returnDocument: 'after' }) || fail(404, 'Élément introuvable.'));
});
crud('/categories', Category, (b) => { const name = str(b.name, 80); if (!name) fail(400, 'Indiquez un nom.'); return { name, slug: slugify(name), color: /^#[\da-f]{6}$/i.test(b.color) ? b.color : '#0b1f4b', art: str(b.art, 30), order: num(b.order), parent: b.parent ? id(b.parent) : null }; });
/* Images de la bannière d'accueil */
const bannerText = (b) => { const link = str(b.link, 300); if (link && !/^(\/(?!\/)|https?:\/\/)\S*$/.test(link)) fail(400, 'Le lien doit commencer par / ou https://'); return { name: str(b.name, 120), link }; };
const bannerList = () => Banner.find().sort('order createdAt').lean();
admin.get('/banners', async (_q, res) => res.json(await bannerList()));
admin.post('/banners', only, async (req, res) => {
  if (!/^\/uploads\/[\w-]+\.\w+$/.test(req.body.image || '')) fail(400, 'Choisissez une image.'); if ((await Banner.countDocuments()) >= 12) fail(409, 'La bannière contient déjà 12 images. Supprimez-en une d’abord.');
  const image = await shrinkBanner(UPLOADS, req.body.image).catch((e) => { console.error(e.message); fail(400, 'Cette image ne peut pas être lue. Essayez en JPG ou PNG.'); }), top = await Banner.findOne().sort('-order').lean();
  res.status(201).json(await Banner.create({ ...bannerText(req.body), image, order: (top?.order ?? -1) + 1 }));
});
admin.put('/banners/order', only, async (req, res) => { const ids = (Array.isArray(req.body.ids) ? req.body.ids : []).slice(0, 12).map(id); await Promise.all(ids.map((x, order) => Banner.updateOne({ _id: x }, { order }))); res.json(await bannerList()); });
admin.put('/banners/:id', only, async (req, res) => res.json(await Banner.findByIdAndUpdate(id(req.params.id), { ...bannerText(req.body), active: req.body.active !== false }, { returnDocument: 'after' }) || fail(404, 'Image introuvable.')));
admin.delete('/banners/:id', only, async (req, res) => { await Banner.deleteOne({ _id: id(req.params.id) }); res.json({ ok: true }); });
crud('/cliparts', Clipart, (b) => { const c = { name: str(b.name, 80), category: str(b.category, 60), image: /^\/uploads\/[\w.-]+$/.test(b.image || '') ? b.image : undefined, rights: str(b.rights, 300), active: b.active !== false }; if (!c.name || !c.rights) fail(400, 'Indiquez un nom et la preuve des droits d’utilisation.'); return c; });
admin.get('/messages', async (_q, res) => res.json(await Message.find().sort('-createdAt').limit(200).lean()));
admin.post('/messages/:id/read', async (req, res) => { await Message.updateOne({ _id: id(req.params.id) }, { read: true }); res.json({ ok: true }); });

/* ---------- Exports ---------- */
admin.get('/exports/log', async (_q, res) => res.json(await ExportLog.find().sort('-createdAt').limit(50).lean()));
admin.get('/exports/:type', only, async (req, res) => exportData(res, { type: str(req.params.type), format: req.query.format === 'csv' ? 'csv' : 'xlsx', query: req.query, user: who(req), stats: req.params.type === 'stats' ? await stats(req.query) : null }));
