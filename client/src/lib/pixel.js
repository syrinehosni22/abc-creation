// Pixel Meta (Facebook, Instagram) : pages vues et actions d'achat. L'identifiant se règle dans l'administration, Réglages.
// Les pages de commande, de devis, de compte et de mot de passe ne sont jamais envoyées : leur adresse contient un lien personnel.
import { DEMO } from './api.js';

const PRIVATE = /^\/(admin|compte|commande|devis|design|paiement-test|nouveau-mot-de-passe|mot-de-passe-oublie|connexion|inscription)(\/|$)/;
let on = false, off = DEMO, last = '', waiting = [];
const hidden = () => PRIVATE.test(window.location.pathname);

/** Une action du visiteur. Gardée en attente tant que le pixel n'est pas prêt. */
export function track(name, data, id) {
  if (off || hidden()) return;
  const call = ['track', name, data || {}, ...(id ? [{ eventID: String(id) }] : [])];
  if (on) window.fbq(...call); else if (waiting.length < 20) waiting.push(call);
}
/** À chaque page : charge le pixel la première fois, puis compte la page. L'équipe connectée n'est pas comptée. */
export function pageView(pixel, staff) {
  if (DEMO) return; const quiet = staff && !window.opener; // équipe : rien n'est compté, sauf dans une fenêtre ouverte par un outil de Meta
  try { if (staff) localStorage.setItem('abc.staff', '1'); else localStorage.removeItem('abc.staff'); } catch { /* stockage refusé */ }
  if (!on && window.fbq && window.abcPixel != null) { on = true; last = window.abcPixel; } // déjà lancé par le code écrit dans la page
  off = quiet || !/^\d{6,20}$/.test(pixel || ''); if (off) { waiting = []; return; } if (hidden()) { last = ''; return; }
  if (!on) {
    if (!window.fbq) { const n = function (...a) { if (n.callMethod) n.callMethod(...a); else n.queue.push(a); }; Object.assign(n, { push: n, loaded: true, version: '2.0', queue: [] }); window.fbq = n; window._fbq ||= n; document.head.append(Object.assign(document.createElement('script'), { async: true, src: 'https://connect.facebook.net/en_US/fbevents.js' })); }
    window.fbq.disablePushState = true; // le site compte ses pages lui-même, une seule fois chacune
    window.fbq('set', 'autoConfig', false, pixel); window.fbq('init', pixel); on = true;
  }
  const at = window.location.pathname + window.location.search; if (at !== last) { last = at; window.fbq('track', 'PageView'); }
  for (const c of waiting.splice(0)) window.fbq(...c);
}
const money = (v) => Math.round((Number(v) || 0) * 1000) / 1000;
/** Contenu d'un article ou d'un panier, au format attendu par Meta. */
export const goods = (list, value) => ({ content_type: 'product', content_ids: list.map((x) => x.id), contents: list.map((x) => ({ id: x.id, quantity: x.qty || 1 })), ...(list.length === 1 && { content_name: list[0].name }), value: money(value), currency: 'TND' });
