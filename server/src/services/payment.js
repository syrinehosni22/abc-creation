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
  const reference = `${order.number}-${Date.now().toString(36)}`.slice(-32);
  const r = await gateway('register.do', {
    orderNumber: reference, amount: String(Math.round(due.amount * 1000)), currency: '788', language: 'fr',
    returnUrl: `${config.serverUrl}/api/payments/clictopay/return`, failUrl: `${config.serverUrl}/api/payments/clictopay/return`,
  }).catch(() => null);
  if (!r?.formUrl) { console.error('ClicToPay', r?.errorCode, r?.errorMessage); fail(502, 'La plateforme de paiement ne répond pas. Réessayez dans un instant.'); }
  await Order.updateOne({ _id: order._id }, { gateway: { id: r.orderId, amount: due.amount, kind: due.kind } });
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
