// Règles de gestion pures : prix, avance, statistiques.
// Aucun accès réseau ni base de données. Le client possède sa propre copie
// (client/src/lib/domain.js) pour l'affichage ; le serveur fait toujours foi.

export const round = (n) => Math.round((Number(n) + Number.EPSILON) * 1000) / 1000;

export const STATUSES = {
  received: 'Reçue', confirmed: 'Confirmée', proof: 'Visuel à valider', preparing: 'En préparation',
  shipped: 'Expédiée', ready: 'Prête au retrait', delivered: 'Livrée', cancelled: 'Annulée', returned: 'Retournée',
};
export const NEXT = {
  received: ['confirmed', 'cancelled'],
  confirmed: ['proof', 'preparing', 'cancelled'],
  proof: ['preparing', 'cancelled'],
  preparing: ['shipped', 'ready', 'cancelled'],
  shipped: ['delivered', 'returned'],
  ready: ['delivered', 'cancelled'],
  delivered: ['returned'],
  cancelled: [], returned: [],
};
export const QUOTE_STATUSES = {
  received: 'Reçu', pricing: 'En chiffrage', sent: 'Envoyé', accepted: 'Accepté', refused: 'Refusé', expired: 'Expiré',
};
export const PAYMENT_STATUSES = { to_pay: 'À payer', deposit_paid: 'Avance payée', paid: 'Soldé', refunded: 'Remboursé' };

const promoActive = (p, now = Date.now()) =>
  p.promoPrice != null && p.promoPrice > 0 && p.promoPrice < p.price && (!p.promoEnds || new Date(p.promoEnds).getTime() > now);
export const currentPrice = (p, now) => (promoActive(p, now) ? p.promoPrice : p.price);
export { promoActive };

/** Surface imprimée d'une zone, en cm² : rectangle englobant de tous les objets, limité à la zone. */
export function zoneArea(elements = [], zone) {
  if (!elements.length) return 0;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const e of elements) {
    const a = ((e.rot || 0) * Math.PI) / 180;
    const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
    const w = e.w * c + e.h * s, h = e.w * s + e.h * c;
    x0 = Math.min(x0, e.x - w / 2); x1 = Math.max(x1, e.x + w / 2);
    y0 = Math.min(y0, e.y - h / 2); y1 = Math.max(y1, e.y + h / 2);
  }
  x0 = Math.max(0, x0); y0 = Math.max(0, y0);
  x1 = Math.min(zone.widthCm, x1); y1 = Math.min(zone.heightCm, y1);
  return Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
}

export const lineQty = (line) => Object.values(line.sizes || {}).reduce((s, n) => s + (Number(n) || 0), 0);

/** Couleurs proposées quand la fiche n'en montre qu'une : le client indique la couleur souhaitée, l'équipe la confirme avant l'impression. */
export const PALETTE = [['Noir', '#1c1d22'], ['Blanc', '#ffffff'], ['Gris', '#a9afbc'], ['Marine', '#0b1f4b'], ['Bleu', '#2866c4'], ['Turquoise', '#17a9bd'], ['Vert', '#2f8f5b'], ['Jaune', '#f7b733'], ['Orange', '#f8722c'], ['Rouge', '#d7263d'], ['Rose', '#f0368b'], ['Violet', '#7a3fb0'], ['Marron', '#6d4630']].map(([name, hex]) => ({ name, hex }));
export const WISH = { key: 'couleur', label: 'Couleur souhaitée', kind: 'couleur', extra: 0, colors: PALETTE };
/** Finitions choisies (ruban, nœud…) parmi celles que l'article propose : [{ key, label, kind, color, hex, extra }]. */
export const chosenDecor = (product, picked) => (product.decor || []).flatMap((d) => { const c = d.colors?.find((x) => x.name === picked?.[d.key]); return c ? [{ key: d.key, label: d.label, kind: d.kind, color: c.name, hex: c.hex, extra: d.extra || 0, area: d.area }] : []; });
export const decorText = (product, picked) => chosenDecor(product, picked).map((d) => `${d.label} ${d.color.toLowerCase()}`).join(', ');
/** Technique sans couleur : la gravure et le gaufrage prennent la teinte de la matière. */
export const isMono = (t) => /grav|gaufr/i.test(`${t?.key} ${t?.label}`);

/** Prix d'une ligne : (base + variante + option + finitions + marquages) - remise de quantité. */
export function priceLine(product, line, settings) {
  const qty = lineQty(line);
  const base = currentPrice(product);
  const option = (product.options || []).find((o) => o.label === line.option);
  const optionExtra = option ? option.extra : 0;
  const technique = settings.techniques.find((t) => t.key === line.technique);
  const marks = [];
  for (const zone of product.zones || []) {
    const els = line.zones?.[zone.key] || [];
    if (!els.length) continue;
    const area = zoneArea(els, zone);
    const cost = technique ? round(Math.max(technique.minimum || 0, area * technique.ratePerCm2)) : 0;
    marks.push({ zone: zone.key, label: zone.label, area: Math.round(area), cost });
  }
  const decorExtra = round(chosenDecor(product, line.decor).reduce((s, d) => s + d.extra, 0));
  const marking = round(marks.reduce((s, m) => s + m.cost, 0));
  let variantExtra = 0;
  for (const [size, n] of Object.entries(line.sizes || {})) {
    const v = (product.variants || []).find((x) => x.color === line.color && x.size === size);
    variantExtra += (v?.extra || 0) * (Number(n) || 0);
  }
  const gross = (base + optionExtra + decorExtra + marking) * qty + variantExtra;
  const tier = (product.tiers || []).filter((t) => qty >= t.qty).sort((a, b) => b.qty - a.qty)[0];
  const discountPct = tier?.discountPct || 0;
  const discount = round((gross * discountPct) / 100);
  const total = round(gross - discount);
  return {
    qty, base, optionExtra, decorExtra, marking, marks, variantExtra: round(variantExtra), discountPct, discount, total,
    unit: qty ? round(total / qty) : 0, customized: marks.length > 0,
  };
}

export function promoError(promo, subtotal, now = Date.now()) {
  if (!promo || !promo.active) return 'Ce code promo n’existe pas.';
  if (promo.ends && new Date(promo.ends).getTime() < now) return 'Ce code promo a expiré.';
  if (subtotal < (promo.minimum || 0)) return `Ce code s’applique à partir de ${promo.minimum} DT d’achat.`;
  return null;
}

/** Avance minimale sur un article personnalisé, en %. Un réglage plus bas est ignoré. */
export const MIN_DEPOSIT = 50;
export const depositPct = (own, settings) => Math.min(100, Math.max(MIN_DEPOSIT, Number(own ?? settings.depositRate) || 0));

/** Totaux du panier. `lines` : [{ total, customized, depositRate? }]. Prix TTC. */
export function priceCart(lines, { promo, shipping = 'home', settings }) {
  const subtotal = round(lines.reduce((s, l) => s + l.total, 0));
  let promoDiscount = 0;
  if (promo && !promoError(promo, subtotal)) {
    promoDiscount = round(Math.min(subtotal, promo.type === 'percent' ? (subtotal * promo.value) / 100 : promo.value));
  }
  const goods = round(subtotal - promoDiscount);
  const free = settings.freeShippingFrom > 0 && goods >= settings.freeShippingFrom;
  const shippingCost = shipping === 'pickup' || free || !lines.length ? 0 : settings.shippingFee;
  const total = round(goods + shippingCost);
  const share = subtotal ? goods / subtotal : 0;
  const deposit = round(lines.filter((l) => l.customized)
    .reduce((s, l) => s + (l.total * share * depositPct(l.depositRate, settings)) / 100, 0));
  const ht = round(total / (1 + settings.vatRate / 100));
  return {
    subtotal, promoDiscount, shipping: shippingCost, total, ht, vat: round(total - ht), deposit,
    customized: lines.some((l) => l.customized),
    missingForFree: free || shipping === 'pickup' ? 0 : round(Math.max(0, settings.freeShippingFrom - goods)),
  };
}

export const paidOf = (o) => round((o.payments || []).reduce((s, p) => s + (p.kind === 'refund' ? -p.amount : p.amount), 0));
export const balanceOf = (o) => (['cancelled', 'returned'].includes(o.status) ? 0 : round(Math.max(0, o.totals.total - paidOf(o))));
export function paymentStatus(o) {
  const paid = paidOf(o);
  if ((o.payments || []).some((p) => p.kind === 'refund') && paid <= 0) return 'refunded';
  if (paid >= o.totals.total && o.totals.total > 0) return 'paid';
  return paid > 0 ? 'deposit_paid' : 'to_pay';
}

/** Pourquoi une commande ne peut pas passer en préparation (null si tout est bon). */
export function preparationBlock(o) {
  if (!o.totals.customized) return null;
  if (paidOf(o) < o.totals.deposit) return `Avance de ${o.totals.deposit} DT non encaissée.`;
  if (o.fromQuote && o.proof?.status !== 'approved') return 'Le bon à tirer doit être accepté par le client.';
  if (!o.fromQuote && !o.visualChecked && o.proof?.status !== 'approved') return 'Le visuel n’a pas encore été contrôlé.';
  return null;
}

/** Avance d'un article personnalisé encore à recevoir ; 0 si la commande n'en demande pas. */
export const depositLeft = (o) => (o.totals.customized && !['cancelled', 'returned'].includes(o.status) ? round(Math.max(0, o.totals.deposit - paidOf(o))) : 0);

const cutText = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length <= n ? t : `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…`; };
/** Titre et description pour Google : ceux saisis dans l'administration, sinon calculés depuis la fiche. */
export function productSeo(p, techniques = [], shop = 'ABC Creation') {
  const price = currentPrice(p), marks = (p.techniques || []).map((k) => techniques.find((t) => t.key === k)?.label).filter(Boolean).join(', ');
  const facts = [!p.quoteOnly && price > 0 ? `Prix : ${String(price).replace('.', ',')} DT.` : 'Prix sur devis.', p.customizable ? `Personnalisable${marks ? ` (${marks})` : ''}.` : '', 'Livraison en Tunisie.'].filter(Boolean).join(' ');
  const about = cutText(p.description && !p.description.toLowerCase().startsWith(p.name.toLowerCase()) ? `${p.name} : ${p.description}` : p.description || p.name, Math.max(40, 158 - facts.length)).replace(/[.:;,\s]+$/, '');
  // la fin la plus complète qui tient dans les 65 caractères montrés par Google
  const ends = [`${p.customizable ? ' à personnaliser' : ''}, prix en Tunisie | ${shop}`, `, prix en Tunisie | ${shop}`, ` | ${shop} Tunisie`, ` | ${shop}`], end = ends.find((e) => p.name.length + e.length <= 65) || ends[3];
  return { title: p.seoTitle || cutText(p.name, 65 - end.length) + end, description: p.seoDescription || `${about}. ${facts}`.replace('…. ', '… ') };
}

const dayKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const keyFor = (d, unit) => (unit === 'year' ? dayKey(d).slice(0, 4) : unit === 'month' ? dayKey(d).slice(0, 7) : dayKey(d));
const within = (d, from, to) => { const t = new Date(d).getTime(); return t >= from && t <= to; };
const top = (map, n = 8) => Object.entries(map).map(([label, v]) => ({ label, ...v })).sort((a, b) => b.revenue - a.revenue).slice(0, n);

function period(orders, from, to, vatRate) {
  const sold = orders.filter((o) => within(o.createdAt, from, to) && !['cancelled', 'returned'].includes(o.status));
  let collected = 0, deposits = 0, refunds = 0;
  for (const o of orders) for (const p of o.payments || []) {
    if (!within(p.date, from, to)) continue;
    if (p.kind === 'refund') refunds += p.amount; else { collected += p.amount; if (p.kind === 'deposit') deposits += p.amount; }
  }
  const sales = sold.reduce((s, o) => s + o.totals.total, 0);
  const net = round(collected - refunds);
  const ht = round(net / (1 + vatRate / 100));
  return {
    orders: sold.length, sales: round(sales), averageCart: sold.length ? round(sales / sold.length) : 0,
    collected: round(collected), deposits: round(deposits), refunds: round(refunds), net, ht, vat: round(net - ht), sold,
  };
}

/** Tableau de bord. Recette nette = encaissements (avances comprises) - remboursements. */
export function computeStats({ orders, quotes, products, from, to, unit = 'day', vatRate = 19 }) {
  from = new Date(from).getTime(); to = new Date(to).getTime();
  const cur = period(orders, from, to, vatRate);
  const span = to - from;
  const prev = period(orders, from - span - 1, from - 1, vatRate);
  const series = {};
  for (let t = new Date(from); t.getTime() <= to;) {
    series[keyFor(t, unit)] = { key: keyFor(t, unit), collected: 0, refunds: 0, orders: 0 };
    if (unit === 'year') t.setFullYear(t.getFullYear() + 1, 0, 1); else if (unit === 'month') t.setMonth(t.getMonth() + 1, 1); else t.setDate(t.getDate() + 1);
  }
  const at = (d) => (series[keyFor(d, unit)] ||= { key: keyFor(d, unit), collected: 0, refunds: 0, orders: 0 });
  const byMethod = {}, byType = {}, byProduct = {}, byCategory = {}, byCustomer = {};
  const add = (m, k, revenue, qty) => { const r = (m[k] ||= { revenue: 0, qty: 0 }); r.revenue = round(r.revenue + revenue); r.qty += qty; };
  for (const o of orders) for (const p of o.payments || []) {
    if (!within(p.date, from, to)) continue;
    const amount = p.kind === 'refund' ? -p.amount : p.amount;
    if (p.kind === 'refund') at(p.date).refunds += p.amount; else at(p.date).collected += p.amount;
    add(byMethod, p.method, amount, 1);
    add(byType, o.fromQuote ? 'Devis' : o.totals.customized ? 'Personnalisé' : 'Article simple', amount, 1);
  }
  for (const o of cur.sold) {
    at(o.createdAt).orders += 1;
    add(byCustomer, `${o.customer.firstName} ${o.customer.lastName}`.trim() || o.customer.email, o.totals.total, 1);
    for (const i of o.items) { add(byProduct, i.name, i.total, i.qty); add(byCategory, i.category || 'Autre', i.total, i.qty); }
  }
  const open = quotes.filter((q) => ['received', 'pricing'].includes(q.status)).length;
  const q = quotes.filter((x) => within(x.createdAt, from, to));
  const sent = q.filter((x) => ['sent', 'accepted', 'refused', 'expired'].includes(x.status)).length;
  const accepted = q.filter((x) => x.status === 'accepted').length;
  const stock = { units: 0, value: 0, alerts: [], unsold: [] };
  const soldIds = new Set(cur.sold.flatMap((o) => o.items.map((i) => String(i.product))));
  for (const p of products) {
    for (const v of p.variants || []) {
      const physical = v.available + v.reserved;
      stock.units += physical; stock.value += physical * (p.cost ?? 0);
      if (v.available <= v.minStock && !(p.allowBackorder && !v.minStock)) stock.alerts.push({ product: p.name, id: String(p._id), color: v.color, size: v.size, available: v.available, minStock: v.minStock });
    }
    if (p.active && !soldIds.has(String(p._id))) stock.unsold.push(p.name);
  }
  stock.value = round(stock.value);
  stock.alerts.sort((a, b) => a.available - b.available);
  const { sold, ...current } = cur; const { sold: _s, ...previous } = prev;
  return {
    current, previous, series: Object.values(series).sort((a, b) => a.key.localeCompare(b.key)),
    byMethod: top(byMethod), byType: top(byType), byProduct: top(byProduct), byCategory: top(byCategory), byCustomer: top(byCustomer),
    toCollect: round(orders.reduce((s, o) => s + balanceOf(o), 0)),
    quotes: { open, sent, accepted, rate: sent ? Math.round((accepted / sent) * 100) : null }, stock,
  };
}
