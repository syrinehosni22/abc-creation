import { config } from '../config.js';
import { Order } from '../models/index.js';
import { dueNow, recordPayment } from './orders.js';
import { client } from './mail.js';
import { fail } from './util.js';

async function gateway(action, params) {
  const { url, user, password } = config.clictopay;
  const r = await fetch(`${url}/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ userName: user, password, ...params }), signal: AbortSignal.timeout(15000) });
  return r.json();
}
/** Renvoie l'adresse où envoyer le client pour payer. */
export async function startPayment(order) {
  const due = dueNow(order);
  if (!(due.amount > 0)) fail(409, 'Cette commande est déjà réglée.');
  if (['cancelled', 'returned'].includes(order.status)) fail(409, 'Cette commande est annulée.');
  if (config.provider === 'simulation') return { url: client(`/paiement-test/${order.token}`) };
  if (config.provider === 'konnect') return startKonnect(order, due);
  const reference = `${order.number}-${Date.now().toString(36)}`.slice(-32);
  const r = await gateway('register.do', {
    orderNumber: reference, amount: String(Math.round(due.amount * 1000)), currency: '788', language: 'fr',
    returnUrl: `${config.serverUrl}/api/payments/clictopay/return`, failUrl: `${config.serverUrl}/api/payments/clictopay/return`,
  }).catch(() => null);
  if (!r?.formUrl) { console.error('ClicToPay', r?.errorCode, r?.errorMessage); fail(502, 'La plateforme de paiement ne répond pas. Réessayez dans un instant.'); }
  await Order.updateOne({ _id: order._id }, { gateway: { id: r.orderId, amount: due.amount, kind: due.kind, at: new Date() } });
  return { url: r.formUrl };
}
/** Le retour du navigateur ne prouve rien : le statut est toujours demandé à la banque. */
export async function confirmClicToPay(gatewayId) {
  const order = await Order.findOne({ 'gateway.id': gatewayId });
  if (!order) fail(404, 'Paiement introuvable.');
  const r = await gateway('getOrderStatusExtended.do', { orderId: gatewayId });
  const paid = r?.orderStatus === 2 && Number(r.amount) === Math.round(order.gateway.amount * 1000);
  if (paid) await recordPayment(order._id, { amount: order.gateway.amount, method: 'Carte bancaire', kind: order.gateway.kind, reference: gatewayId });
  return { order, paid };
}

/* ---------- Konnect (https://docs.konnect.network) ---------- */
async function konnect(path, body) {
  const r = await fetch(`${config.konnect.url}${path}`, { method: body ? 'POST' : 'GET', headers: { 'x-api-key': config.konnect.key, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(15000) });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw Object.assign(new Error(`Konnect ${r.status} ${JSON.stringify(data)?.slice(0, 300)}`), { code: r.status });
  return data;
}
async function startKonnect(order, due) {
  const { firstName, lastName, email, phone } = order.customer;
  const r = await konnect('/payments/init-payment', {
    receiverWalletId: config.konnect.wallet, token: 'TND', amount: Math.round(due.amount * 1000), type: 'immediate', lifespan: 60, addPaymentFeesToAmount: false,
    description: `Commande ${order.number}`, orderId: order.number, firstName, lastName, email, phoneNumber: String(phone || '').replace(/\D/g, '').replace(/^(00)?216(?=\d{8}$)/, ''),
    webhook: `${config.serverUrl}/api/payments/konnect/return`,
  }).catch((e) => { console.error(e.message); return null; });
  if (!r?.payUrl || !r.paymentRef) fail(502, 'La plateforme de paiement ne répond pas. Réessayez dans un instant.');
  await Order.updateOne({ _id: order._id }, { gateway: { id: r.paymentRef, amount: due.amount, kind: due.kind, at: new Date() } });
  return { url: r.payUrl };
}
/** Konnect appelle cette adresse et y ramène aussi le client. L'appel ne prouve rien : le statut est relu chez Konnect avec notre clé. */
export async function confirmKonnect(ref) {
  if (!/^[\w-]{6,64}$/.test(ref)) fail(404, 'Paiement introuvable.');
  let unknown = false;
  const p = (await konnect(`/payments/${ref}`).catch((e) => { console.error(e.message); unknown = e.code === 404; return null; }))?.payment;
  let order = await Order.findOne({ 'gateway.id': ref }); const current = !!order;
  // ancien lien payé après une nouvelle tentative : retrouvé par son numéro, s'il est bien versé sur notre portefeuille
  if (!order && p?.orderId && [p.receiverWallet?.id, p.receiverWallet?._id].includes(config.konnect.wallet)) order = await Order.findOne({ number: String(p.orderId) });
  if (!order) fail(p || unknown ? 404 : 502, p || unknown ? 'Paiement introuvable.' : 'La plateforme de paiement ne répond pas. Réessayez dans un instant.');
  const millimes = Number(p?.amount), paid = p?.status === 'completed' && p.token === 'TND' && millimes > 0 && Number(p.reachedAmount) >= millimes && (!current || millimes === Math.round(order.gateway.amount * 1000));
  if (paid) await recordPayment(order._id, { amount: millimes / 1000, method: 'Konnect', kind: current ? order.gateway.kind : dueNow(order).kind, reference: ref });
  return { order, paid, unreachable: !p };
}
/** Rattrape les paiements réussis dont le retour s'est perdu. Renvoie les commandes à ne pas annuler, faute de réponse de Konnect. */
export async function settlePending() {
  if (config.provider !== 'konnect') return [];
  const list = await Order.find({ 'gateway.at': { $gt: new Date(Date.now() - 72 * 3600e3) } }).select('gateway payments.reference').sort('-gateway.at').lean(), unsure = [];
  for (const o of list.filter((x) => !x.payments?.some((y) => y.reference === x.gateway.id)).slice(0, 60)) { const r = await confirmKonnect(o.gateway.id).catch(() => ({ unreachable: true })); if (r.unreachable) unsure.push(o._id); }
  return unsure;
}
