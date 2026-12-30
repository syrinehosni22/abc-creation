import ExcelJS from 'exceljs';
import { ExportLog, Order, Product, Quote, StockMovement, User } from '../models/index.js';
import { PAYMENT_STATUSES, QUOTE_STATUSES, STATUSES, balanceOf, paidOf, paymentStatus } from '../domain.js';
import { fail, range, rx, str } from './util.js';

const sizes = (i) => Object.entries(i.sizes || {}).map(([s, n]) => `${s}: ${n}`).join(', ');
const full = (c) => `${c?.firstName || ''} ${c?.lastName || ''}`.trim();
const addr = (a) => [a?.street, a?.extra, a?.zip, a?.city, a?.region].filter(Boolean).join(', ');
const PLAN = { cash: 'Avance en espèces', full: 'Total par carte', deposit: 'Avance puis solde', cash: 'Avance en espèces', delivery: 'À la livraison' };
const KIND = { deposit: 'Avance', balance: 'Solde', full: 'Total', refund: 'Remboursement' };
const MOVE = { in: 'Entrée', out: 'Sortie', inventory: 'Inventaire', sale: 'Vente', cancel: 'Annulation', return: 'Retour' };

export function orderFilter(q) {
  const f = { ...range(q).filter };
  if (q.status) f.status = str(q.status);
  if (q.q) f.$or = ['number', 'invoiceNumber', 'customer.firstName', 'customer.lastName', 'customer.email', 'customer.phone', 'customer.company'].map((k) => ({ [k]: rx(q.q) }));
  return f;
}
export async function findOrders(q, projection = '-items.zones -items.previews') {
  const list = await Order.find(orderFilter(q)).sort('-createdAt').select(projection).lean();
  return q.payment ? list.filter((o) => paymentStatus(o) === q.payment) : list;
}
const BUILD = {
  async orders(q) {
    const list = await findOrders(q);
    const head = ['Numéro', 'Date', 'Statut', 'Paiement', 'Mode de paiement', 'Client', 'E-mail', 'Téléphone', 'Entreprise', 'Matricule fiscal', 'Articles', 'Quantité', 'Sous-total', 'Remise', 'Livraison', 'Total HT', 'TVA', 'Total TTC', 'Avance demandée', 'Payé', 'Solde', 'Mode de livraison', 'Adresse', 'Code promo', 'Facture', 'Note'];
    const rows = list.map((o) => [o.number, o.createdAt, STATUSES[o.status], PAYMENT_STATUSES[paymentStatus(o)], PLAN[o.paymentPlan], full(o.customer), o.customer.email, o.customer.phone, o.customer.company, o.customer.taxId,
      o.items.map((i) => `${i.name} (${i.color}, ${sizes(i)}${i.option ? `, ${i.option}` : ''}${i.finish ? `, ${i.finish}` : ''}${i.customized ? `, personnalisé ${i.technique}` : ''})`).join(' | '), o.items.reduce((s, i) => s + i.qty, 0),
      o.totals.subtotal, o.totals.promoDiscount, o.totals.shipping, o.totals.ht, o.totals.vat, o.totals.total, o.totals.deposit, paidOf(o), balanceOf(o), o.shippingMode === 'pickup' ? 'Retrait' : 'Domicile', addr(o.shippingAddress), o.promoCode, o.invoiceNumber, o.note]);
    const detail = list.flatMap((o) => o.items.map((i) => [o.number, o.createdAt, i.reference, i.name, i.category, i.color, sizes(i), [i.option, i.finish].filter(Boolean).join(', '), i.customized ? 'Oui' : 'Non', i.technique, i.qty, i.unit, i.total]));
    return [{ name: 'Commandes', head, rows }, { name: 'Articles', head: ['Commande', 'Date', 'Référence', 'Article', 'Catégorie', 'Couleur', 'Tailles', 'Option', 'Personnalisé', 'Technique', 'Quantité', 'Prix unitaire', 'Total'], rows: detail }];
  },
  async products() {
    const list = await Product.find().populate('category', 'name').lean();
    return [{ name: 'Produits', head: ['Référence', 'Nom', 'Catégorie', 'Prix', 'Prix promo', 'Coût', 'Personnalisable', 'Sur devis', 'En ligne', 'Vendus'], rows: list.map((p) => [p.reference, p.name, p.category?.name, p.price, p.promoPrice, p.cost, p.customizable ? 'Oui' : 'Non', p.quoteOnly ? 'Oui' : 'Non', p.active ? 'Oui' : 'Non', p.sold]) }];
  },
  async stock() {
    const list = await Product.find().lean();
    return [{ name: 'Stock', head: ['Référence', 'Produit', 'Couleur', 'Taille', 'Physique', 'Réservé', 'Disponible', 'Seuil', 'Valeur'], rows: list.flatMap((p) => p.variants.map((v) => [p.reference, p.name, v.color, v.size, v.available + v.reserved, v.reserved, v.available, v.minStock, (v.available + v.reserved) * (p.cost || 0)])) }];
  },
  async movements(q) {
    const list = await StockMovement.find(range(q).filter).sort('-createdAt').lean();
    return [{ name: 'Mouvements', head: ['Date', 'Produit', 'Couleur', 'Taille', 'Type', 'Quantité', 'Motif', 'Auteur'], rows: list.map((m) => [m.createdAt, m.productName, m.color, m.size, MOVE[m.kind], m.qty, m.reason, m.author]) }];
  },
  async customers() {
    const list = await User.find({ role: 'client' }).lean();
    return [{ name: 'Clients', head: ['Inscription', 'Type', 'Prénom', 'Nom', 'E-mail', 'Téléphone', 'Entreprise', 'Matricule fiscal', 'Adresse'], rows: list.map((u) => [u.createdAt, u.type, u.firstName, u.lastName, u.email, u.phone, u.company, u.taxId, addr(u.address)]) }];
  },
  async quotes(q) {
    const list = await Quote.find(range(q).filter).sort('-createdAt').lean();
    return [{ name: 'Devis', head: ['Numéro', 'Date', 'Statut', 'Client', 'Entreprise', 'E-mail', 'Téléphone', 'Articles', 'Total TTC', 'Valable jusqu’au'], rows: list.map((d) => [d.number, d.createdAt, QUOTE_STATUSES[d.status], full(d.customer), d.customer.company, d.customer.email, d.customer.phone, d.items.map((i) => `${i.name} x${i.qty}`).join(' | '), d.totals?.total, d.validUntil]) }];
  },
  async invoices(q) {
    const list = (await findOrders(q)).filter((o) => o.invoiceNumber);
    return [{ name: 'Factures', head: ['Facture', 'Commande', 'Date', 'Client', 'Matricule fiscal', 'HT', 'TVA', 'TTC'], rows: list.map((o) => [o.invoiceNumber, o.number, o.createdAt, o.customer.company || full(o.customer), o.customer.taxId, o.totals.ht, o.totals.vat, o.totals.total]) }];
  },
  async payments(q) {
    const { from, to } = range(q);
    const list = await Order.find({ 'payments.0': { $exists: true } }).lean();
    const rows = list.flatMap((o) => o.payments.map((p) => [p.date, o.number, full(o.customer), KIND[p.kind], p.method, p.kind === 'refund' ? -p.amount : p.amount, p.reference])).filter((r) => (!from || r[0] >= from) && (!to || r[0] <= to)).sort((a, b) => b[0] - a[0]);
    return [{ name: 'Paiements', head: ['Date', 'Commande', 'Client', 'Type', 'Moyen', 'Montant', 'Référence'], rows }];
  },
  async stats(_q, stats) {
    const c = stats.current, t = (name, list) => ({ name, head: ['Libellé', 'Montant', 'Quantité'], rows: list.map((x) => [x.label, x.revenue, x.qty]) });
    return [{ name: 'Résumé', head: ['Indicateur', 'Période', 'Période précédente'], rows: [['Encaissé', 'collected'], ['Dont avances', 'deposits'], ['Remboursé', 'refunds'], ['Recette nette TTC', 'net'], ['Recette nette HT', 'ht'], ['TVA', 'vat'], ['Ventes', 'sales'], ['Commandes', 'orders'], ['Panier moyen', 'averageCart']].map(([l, k]) => [l, c[k], stats.previous[k]]) },
      { name: 'Évolution', head: ['Période', 'Encaissé', 'Remboursé', 'Commandes'], rows: stats.series.map((s) => [s.key, s.collected, s.refunds, s.orders]) },
      t('Produits', stats.byProduct), t('Catégories', stats.byCategory), t('Clients', stats.byCustomer), t('Moyens de paiement', stats.byMethod)];
  },
};
export const EXPORT_TYPES = Object.keys(BUILD);
// Empêche Excel d'exécuter une formule saisie par un client
const safe = (v) => (typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : v ?? '');

export async function exportData(res, { type, format, query, user, stats }) {
  if (!BUILD[type]) fail(404, 'Export inconnu.');
  const sheets = await BUILD[type](query, stats);
  const { from, to, status, q, payment } = query;
  await ExportLog.create({ user, type, format, filters: { from, to, status, q, payment }, rows: sheets[0].rows.length });
  const name = `${type}-${new Date().toISOString().slice(0, 10)}`;
  if (format === 'csv') {
    const cell = (v) => { v = safe(v); const s = v instanceof Date ? v.toLocaleString('fr-FR') : typeof v === 'number' ? String(v).replace('.', ',') : String(v); return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    res.setHeader('Content-Type', 'text/csv; charset=utf-8'); res.setHeader('Content-Disposition', `attachment; filename="${name}.csv"`);
    return res.send('\uFEFF' + [sheets[0].head, ...sheets[0].rows].map((r) => r.map(cell).join(';')).join('\r\n'));
  }
  const wb = new ExcelJS.Workbook(); wb.creator = 'ABC Creation';
  for (const s of sheets) {
    const ws = wb.addWorksheet(s.name, { views: [{ state: 'frozen', ySplit: 1 }] });
    ws.addRow(s.head); s.rows.forEach((r) => ws.addRow(r.map(safe)));
    ws.getRow(1).eachCell((c) => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B1F4B' } }; });
    ws.columns.forEach((c, i) => { const vals = s.rows.slice(0, 200).map((r) => (r[i] instanceof Date ? 'x'.repeat(16) : String(r[i] ?? ''))); c.width = Math.min(60, Math.max(10, s.head[i].length + 3, ...vals.map((v) => v.length + 2))); if (s.rows.some((r) => r[i] instanceof Date)) c.numFmt = 'dd/mm/yyyy hh:mm'; });
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: s.head.length } };
  }
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); res.setHeader('Content-Disposition', `attachment; filename="${name}.xlsx"`);
  await wb.xlsx.write(res); res.end();
}
