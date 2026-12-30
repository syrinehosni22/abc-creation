import { Order, Product, Promo, getSettings, nextNumber } from '../models/index.js';
import { NEXT, STATUSES, balanceOf, chosenDecor, decorText, depositLeft, lineQty, paidOf, preparationBlock, priceCart, priceLine, promoError, round } from '../domain.js';
import { fail, isId, num, str, token } from './util.js';
import { release, reserve, restock, ship } from './stock.js';
import { client, mail } from './mail.js';
import { notify } from './notify.js';

const SRC = /^(\/uploads\/[\w.-]+|data:image\/(png|jpeg|webp|svg\+xml)[;,])/;
const clean = (e, zone) => {
  if (!['text', 'image', 'clipart', 'qr'].includes(e?.type)) return null;
  const w = num(e.w), h = num(e.h);
  if (!(w > 0 && h > 0)) return null;
  const out = {
    id: str(e.id, 40), type: e.type, x: num(e.x), y: num(e.y), w: Math.min(w, zone.widthCm * 2), h: Math.min(h, zone.heightCm * 2),
    rot: num(e.rot), locked: !!e.locked, flip: !!e.flip,
  };
  if (e.type === 'text') Object.assign(out, {
    text: str(e.text, 400), font: str(e.font, 60), fill: str(e.fill, 20), bold: !!e.bold, italic: !!e.italic, underline: !!e.underline,
    align: str(e.align, 10), size: num(e.size, 3), spacing: num(e.spacing), curve: num(e.curve), stroke: str(e.stroke, 20), strokeW: num(e.strokeW),
  });
  else {
    const src = String(e.src || '');
    if (!SRC.test(src) || src.length > 1_500_000) fail(400, 'Une image du design n’est pas valide.');
    Object.assign(out, { src, name: str(e.name), pxW: num(e.pxW), pxH: num(e.pxH) });
  }
  return out;
};
export const cleanZones = (zones, product) => Object.fromEntries(product.zones.map((z) => [z.key, (Array.isArray(zones?.[z.key]) ? zones[z.key] : []).slice(0, 60).map((e) => clean(e, z)).filter(Boolean)]).filter(([, v]) => v.length));
/** Garde seulement les finitions que l'article propose vraiment. */
export const cleanDecor = (decor, product) => Object.fromEntries(chosenDecor(product, decor).map((d) => [d.key, d.color]));
export const cleanPreviews = (p, product) => Object.fromEntries(product.zones.map((z) => [z.key, String(p?.[z.key] || '')]).filter(([, v]) => /^data:image\/(png|jpeg|webp);base64,/.test(v) && v.length < 400_000));

/** Relit chaque ligne depuis la base : le prix envoyé par le navigateur n'est jamais utilisé. */
export async function resolveLines(lines, { quote = false } = {}) {
  if (!Array.isArray(lines) || !lines.length) fail(400, 'Votre panier est vide.');
  if (lines.length > 50) fail(400, 'Le panier est limité à 50 lignes.');
  const settings = await getSettings();
  const ids = lines.map((l) => l.product).filter(isId);
  const products = new Map((await Product.find({ _id: { $in: ids }, active: true }).populate('category', 'name').lean()).map((p) => [String(p._id), p]));
  const items = lines.map((l) => {
    const p = products.get(String(l.product));
    if (!p) fail(400, `Un article n’est plus disponible${l.name ? ` : ${str(l.name)}` : ''}.`);
    const sizes = {};
    for (const [size, n] of Object.entries(l.sizes || {})) {
      if (!num(n)) continue;
      if (!Number.isInteger(num(n)) || n < 1 || n > 100000) fail(400, 'Quantité invalide.');
      if (!p.variants.some((v) => v.color === l.color && v.size === size)) fail(400, `Variante indisponible : ${p.name}, ${str(l.color)}, ${str(size)}.`);
      sizes[size] = num(n);
    }
    const line = { color: str(l.color, 60), sizes, option: str(l.option, 60), technique: str(l.technique, 40), decor: cleanDecor(l.decor, p), zones: p.customizable ? cleanZones(l.zones, p) : {} };
    const qty = lineQty(line);
    if (!qty) fail(400, `Indiquez une quantité pour ${p.name}.`);
    if (p.options?.length && !p.options.some((o) => o.label === line.option)) line.option = p.options[0].label;
    const customized = Object.keys(line.zones).length > 0;
    if (customized && !p.techniques.includes(line.technique)) fail(400, `Choisissez une technique d’impression pour ${p.name}.`);
    if (!customized) line.technique = '';
    if (!quote && (p.quoteOnly || qty > p.maxDirectQty)) fail(409, `${p.name} : demandez un devis pour cette quantité.`);
    const price = priceLine(p, line, settings);
    return {
      product: p._id, name: p.name, reference: p.reference, slug: p.slug, category: p.category?.name, art: p.art,
      hex: p.variants.find((v) => v.color === line.color)?.hex, ...line, finish: decorText(p, line.decor), previews: cleanPreviews(l.previews, p),
      qty, unit: price.unit, total: price.total, marking: price.marking, discountPct: price.discountPct, customized, depositRate: p.depositRate ?? undefined,
    };
  });
  return { items, settings };
}
export async function findPromo(code, items) {
  if (!code) return null;
  const promo = await Promo.findOne({ code: str(code, 40).toUpperCase() }).lean();
  const err = promoError(promo, round(items.reduce((s, i) => s + i.total, 0)));
  if (err) fail(400, err);
  return promo;
}

export async function createOrder({ lines, customer, address, shippingAddress, shippingMode, promoCode, note, plan, user }) {
  const { items, settings } = await resolveLines(lines);
  const promo = await findPromo(promoCode, items);
  const totals = priceCart(items, { promo, shipping: shippingMode, settings });
  if (!['full', 'deposit', 'cash', 'delivery'].includes(plan)) fail(400, 'Choisissez un mode de paiement.');
  if (plan === 'delivery' && totals.customized) fail(400, 'Un article personnalisé exige une avance, en ligne ou en espèces.');
  if (['deposit', 'cash'].includes(plan) && !totals.customized) fail(400, 'L’avance concerne uniquement les articles personnalisés.');
  await reserve(items);
  try {
    const order = await Order.create({
      number: await nextNumber('CMD'), token: token(), user: user?._id, customer, address, shippingAddress, shippingMode, items, totals,
      promoCode: promo?.code, note, paymentPlan: plan, history: [{ status: 'received', author: 'Client' }],
      proof: { status: 'none' },
    });
    if (promo) await Promo.updateOne({ _id: promo._id }, { $inc: { uses: 1 } });
    await mail(customer.email, `Commande ${order.number} reçue`, [`Bonjour ${customer.firstName},`, `Nous avons bien reçu votre commande de ${totals.total} DT.`,
      plan === 'delivery' ? 'Vous réglez à la livraison.' : plan === 'cash' ? `Apportez l’avance de ${totals.deposit} DT en espèces à notre point de vente. Votre commande sera validée dès sa réception.` : totals.customized ? `Elle sera préparée après le paiement de l’avance de ${totals.deposit} DT et le contrôle du visuel.` : 'Elle sera préparée après votre paiement.'],
    { label: 'Suivre ma commande', url: client(`/commande/${order.token}`) });
    await notify('order', `Nouvelle commande ${order.number}`, `${customer.firstName} ${customer.lastName}, ${totals.total} DT. ${plan === 'cash' ? `Avance de ${totals.deposit} DT en espèces, à valider.` : plan === 'delivery' ? 'Paiement à la livraison.' : 'Paiement en ligne attendu.'}`, `/admin/commandes/${order._id}`);
    return order;
  } catch (e) { await release({ items, number: 'non créée' }, 'Système'); throw e; }
}

/** Montant à payer en ligne maintenant. */
export function dueNow(order) {
  const balance = balanceOf(order);
  if (['deposit', 'cash'].includes(order.paymentPlan) && paidOf(order) < order.totals.deposit) return { amount: round(Math.min(balance, order.totals.deposit - paidOf(order))), kind: 'deposit' };
  return { amount: balance, kind: paidOf(order) > 0 ? 'balance' : 'full' };
}
/** Idempotent : une même référence de paiement n'est enregistrée qu'une fois. */
export async function recordPayment(orderId, { amount, method, kind, reference, author }) {
  const order = await Order.findOneAndUpdate(
    { _id: orderId, 'payments.reference': { $ne: reference } },
    { $push: { payments: { amount: round(amount), method, kind, reference, author } } }, { returnDocument: 'after' });
  if (!order) return Order.findById(orderId);
  if (order.status === 'received' && kind !== 'refund' && !depositLeft(order)) { order.status = 'confirmed'; order.history.push({ status: 'confirmed', author: author || 'Paiement' }); }
  if (!order.invoiceNumber && kind !== 'refund' && balanceOf(order) === 0) order.invoiceNumber = await nextNumber('FAC');
  await order.save();
  if (kind !== 'refund') await mail(order.customer.email, `Paiement reçu, commande ${order.number}`, [`Nous avons reçu votre paiement de ${round(amount)} DT.`, balanceOf(order) ? `Solde restant : ${balanceOf(order)} DT.` : 'Votre commande est entièrement réglée.'], { label: 'Suivre ma commande', url: client(`/commande/${order.token}`) });
  return order;
}
export async function setStatus(order, status, author, note) {
  if (!NEXT[order.status]?.includes(status)) fail(409, `Passage impossible de « ${STATUSES[order.status]} » à « ${STATUSES[status] || status} ».`);
  if (status === 'confirmed' && depositLeft(order)) fail(409, `Avance de ${depositLeft(order)} DT non encaissée. Enregistrez-la pour valider la commande.`);
  if (status === 'preparing') { const why = preparationBlock(order); if (why) fail(409, why); }
  const previous = order.status;
  // verrou : deux administrateurs ne peuvent pas appliquer deux fois le même changement
  const locked = await Order.findOneAndUpdate({ _id: order._id, status: previous }, { $set: { status }, $push: { history: { status, author, note } } }, { returnDocument: 'after' });
  if (!locked) fail(409, 'La commande a été modifiée entre-temps. Rechargez la page.');
  if (['shipped', 'delivered'].includes(status) && locked.stockState === 'reserved') { await ship(locked); locked.stockState = 'shipped'; }
  if (status === 'cancelled' && locked.stockState === 'reserved') { await release(locked, author); locked.stockState = 'released'; }
  if (status === 'returned' && locked.stockState === 'shipped') {
    // un article marqué au visuel du client n'est pas revendable
    await restock({ ...locked.toObject(), items: locked.items.filter((i) => !i.customized) }, author); locked.stockState = 'released';
  }
  if (status === 'delivered' && locked.paymentPlan === 'delivery' && balanceOf(locked) > 0) locked.history.push({ status, author, note: 'Pensez à enregistrer le paiement reçu à la livraison.' });
  await locked.save();
  await mail(locked.customer.email, `Commande ${locked.number} : ${STATUSES[status]}`, [`Le statut de votre commande est maintenant « ${STATUSES[status]} ».`, note, status === 'shipped' && locked.delivery?.carrier ? `Transporteur : ${locked.delivery.carrier}${locked.delivery.tracking ? `, numéro de suivi ${locked.delivery.tracking}` : ''}.` : ''], { label: 'Suivre ma commande', url: client(`/commande/${locked.token}`) });
  return locked;
}
/** Libère le stock des commandes par carte jamais payées. */
export async function cancelUnpaid(keep = []) {
  const { unpaidHours } = await getSettings();
  if (!unpaidHours) return;
  const old = await Order.find({ _id: { $nin: keep }, status: 'received', paymentPlan: { $in: ['full', 'deposit'] }, fromQuote: null, payments: { $size: 0 }, createdAt: { $lt: new Date(Date.now() - unpaidHours * 3600e3) } });
  for (const o of old) await setStatus(o, 'cancelled', 'Système', `Paiement non reçu sous ${unpaidHours} h.`).catch((e) => console.error(e.message));
}
