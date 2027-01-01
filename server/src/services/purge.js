// Suppression de commandes : la réservation de stock est rendue, les alertes et mouvements liés disparaissent, le devis d'origine est gardé.
import { Notification, Order, Product, Promo, Quote, StockMovement } from '../models/index.js';

const ONLINE = ['Carte bancaire', 'Konnect'];
/** Commandes visées, de la plus ancienne à la plus récente. keep : numéros à garder. */
export const listOrders = (keep = []) => Order.find({ number: { $nin: keep } }).sort('createdAt').lean();
/** Argent réellement encaissé en ligne : demande une confirmation de plus. */
export const paidOnline = (o) => o.payments.filter((p) => ONLINE.includes(p.method)).reduce((s, p) => s + (p.kind === 'refund' ? -Math.abs(p.amount) : p.amount), 0);
export async function removeOrders(orders) {
  for (const o of orders) {
    if (!(await Order.deleteOne({ _id: o._id })).deletedCount) continue; // d'abord la commande : relancée après une coupure, la suppression ne rend pas le stock deux fois
    for (const i of o.items) for (const [size, n] of Object.entries(i.sizes || {})) {
      const qty = Number(n); if (!(qty > 0) || o.stockState === 'released') continue;
      const back = o.stockState === 'reserved' ? { 'variants.$.available': qty, 'variants.$.reserved': -qty } : {}; // déjà partie : le stock reste sorti
      await Product.updateOne({ _id: i.product, variants: { $elemMatch: { color: i.color, size } } }, { $inc: { ...back, sold: -qty } });
    }
    if (o.promoCode) await Promo.updateOne({ code: o.promoCode, uses: { $gt: 0 } }, { $inc: { uses: -1 } });
    await StockMovement.deleteMany({ order: o._id }); await Quote.updateMany({ order: o._id }, { $unset: { order: 1 } });
    await Notification.deleteMany({ kind: 'order', title: { $regex: `${o.number}(?!\\d)` } });
  }
}
