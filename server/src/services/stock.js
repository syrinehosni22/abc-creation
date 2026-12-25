import { Product, StockMovement } from '../models/index.js';
import { fail } from './util.js';

const units = (items) => items.flatMap((i) => [...(i.sizes instanceof Map ? i.sizes.entries() : Object.entries(i.sizes || {}))]
  .filter(([, n]) => n > 0).map(([size, qty]) => ({ product: i.product, name: i.name, color: i.color, size, qty: Number(qty) })));
const log = (u, kind, qty, extra) => StockMovement.create({ product: u.product, productName: u.name, color: u.color, size: u.size, kind, qty, ...extra });

/** Réserve le stock variante par variante. Chaque écriture est atomique ; tout est annulé si une variante manque. */
export async function reserve(items, { force = false, order, author = 'Boutique' } = {}) {
  const done = [];
  for (const u of units(items)) {
    const inc = { $inc: { 'variants.$.available': -u.qty, 'variants.$.reserved': u.qty, sold: u.qty } };
    let r = await Product.updateOne({ _id: u.product, variants: { $elemMatch: { color: u.color, size: u.size, available: { $gte: u.qty } } } }, inc);
    if (!r.modifiedCount) {
      r = await Product.updateOne({ _id: u.product, ...(force ? {} : { allowBackorder: true }), variants: { $elemMatch: { color: u.color, size: u.size } } }, inc);
    }
    if (!r.modifiedCount) {
      for (const d of done) await undo(d);
      fail(409, `Stock insuffisant : ${u.name}, ${u.color}, taille ${u.size}.`);
    }
    done.push(u);
  }
  await Promise.all(done.map((u) => log(u, 'sale', -u.qty, { order, author, reason: 'Commande' })));
}
const undo = (u) => Product.updateOne({ _id: u.product, variants: { $elemMatch: { color: u.color, size: u.size } } },
  { $inc: { 'variants.$.available': u.qty, 'variants.$.reserved': -u.qty, sold: -u.qty } });

export async function release(order, author) {
  for (const u of units(order.items)) { await undo(u); await log(u, 'cancel', u.qty, { order: order._id, author, reason: `Annulation ${order.number}` }); }
}
/** L'article quitte le stock physique. */
export async function ship(order) {
  for (const u of units(order.items)) {
    await Product.updateOne({ _id: u.product, variants: { $elemMatch: { color: u.color, size: u.size } } }, { $inc: { 'variants.$.reserved': -u.qty } });
  }
}
export async function restock(order, author) {
  for (const u of units(order.items)) {
    await Product.updateOne({ _id: u.product, variants: { $elemMatch: { color: u.color, size: u.size } } }, { $inc: { 'variants.$.available': u.qty, sold: -u.qty } });
    await log(u, 'return', u.qty, { order: order._id, author, reason: `Retour ${order.number}` });
  }
}
/** Entrée, sortie ou inventaire saisi dans l'administration. */
export async function adjust({ product, variant, kind, qty, reason, author }) {
  const p = await Product.findById(product);
  const v = p?.variants.id(variant);
  if (!v) fail(404, 'Variante introuvable.');
  if (!Number.isInteger(qty) || qty < 0 || (kind !== 'inventory' && qty === 0)) fail(400, 'Indiquez une quantité entière positive.');
  if (!reason) fail(400, 'Indiquez le motif du mouvement.');
  // inventaire : la quantité saisie est le stock physique compté
  const delta = kind === 'in' ? qty : kind === 'out' ? -qty : qty - (v.available + v.reserved);
  const guard = kind === 'out' ? { available: { $gte: qty } } : {};
  const r = await Product.updateOne({ _id: product, variants: { $elemMatch: { _id: variant, ...guard } } }, { $inc: { 'variants.$.available': delta } });
  if (!r.matchedCount) fail(409, 'La sortie dépasse le stock disponible.');
  await StockMovement.create({ product, productName: p.name, color: v.color, size: v.size, kind, qty: delta, reason, author });
}
