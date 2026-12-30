export const API = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '');
export const DEMO = !!import.meta.env.VITE_DEMO;
const KEY = 'abc.token';
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* stockage plein ou refusé */ } } };
export const readStore = (k, d) => { try { return JSON.parse(store.get(k)) ?? d; } catch { return d; } };
export const writeStore = (k, v) => store.set(k, v == null ? null : JSON.stringify(v));
let token = DEMO ? null : store.get(KEY);
export const setToken = (t) => { token = t; if (!DEMO) store.set(KEY, t); };
export const hasToken = () => !!token;
/** Adresse complète d'un fichier hébergé par le serveur. */
export const asset = (u) => (u?.startsWith('/uploads/') ? API + u : u?.startsWith('/modeles/') ? import.meta.env.BASE_URL + u.slice(1) : u);

const demo = DEMO ? import('./demo.js') : null;
async function send(method, path, body) {
  if (DEMO) return (await demo).request(method, path, body, token);
  let r;
  try {
    const form = body instanceof FormData;
    r = await fetch(`${API}/api${path}`, { method, headers: { ...(!form && body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) }, body: form ? body : body && JSON.stringify(body) });
  } catch { throw new Error('Le serveur ne répond pas. Vérifiez votre connexion puis réessayez.'); }
  if (!r.ok) { const e = new Error((await r.json().catch(() => ({}))).error || 'Une erreur est survenue. Réessayez.'); e.status = r.status; throw e; }
  return r;
}
const json = async (...a) => { const r = await send(...a); return r instanceof Response ? r.json() : r; };
export const api = { get: (p) => json('GET', p), post: (p, b = {}) => json('POST', p, b), put: (p, b) => json('PUT', p, b), patch: (p, b) => json('PATCH', p, b), del: (p) => json('DELETE', p) };
export const query = (o) => { const s = new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v != null && v !== false)).toString(); return s ? `?${s}` : ''; };

/** Télécharge un fichier protégé (export, PDF). */
export async function download(path) {
  if (DEMO) throw new Error('Les téléchargements fonctionnent sur le site installé, pas dans cet aperçu.');
  const r = await send('GET', path), blob = await r.blob();
  const name = /filename="([^"]+)"/.exec(r.headers.get('Content-Disposition') || '')?.[1] || 'export';
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
const toImage = (src) => new Promise((ok, ko) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ko(new Error('Cette image ne peut pas être lue.')); i.src = src; });
export { toImage as loadImage };
/** Envoie une image. Un SVG est converti en PNG avant l'envoi. */
export async function uploadImage(file, path = '/uploads') {
  if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) throw new Error('Formats acceptés : PNG, JPG, WebP et SVG.');
  if (file.size > 15 * 1024 * 1024) throw new Error('L’image dépasse 15 Mo.');
  let img = await toImage(URL.createObjectURL(file)), blob = file;
  if (file.type === 'image/svg+xml' || Math.max(img.width, img.height) > 6000) {
    const k = file.type === 'image/svg+xml' ? 2400 / Math.max(img.width, img.height) : 6000 / Math.max(img.width, img.height);
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); blob = await new Promise((r) => c.toBlob(r, 'image/png')); img = c;
  }
  if (DEMO) return { url: await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); }), width: img.width, height: img.height };
  const form = new FormData(); form.append('file', blob, file.name);
  return { ...(await json('POST', path, form)), width: img.width, height: img.height };
}
export const dt = (n) => `${Number(n || 0).toLocaleString('fr-FR', { minimumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2, maximumFractionDigits: 3 })} DT`;
export const day = (d) => (d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
export const REGIONS = ['Ariana', 'Béja', 'Ben Arous', 'Bizerte', 'Gabès', 'Gafsa', 'Jendouba', 'Kairouan', 'Kasserine', 'Kébili', 'La Manouba', 'Le Kef', 'Mahdia', 'Médenine', 'Monastir', 'Nabeul', 'Sfax', 'Sidi Bouzid', 'Siliana', 'Sousse', 'Tataouine', 'Tozeur', 'Tunis', 'Zaghouan'];
/** Fichier du dossier public, quel que soit le chemin de la page. */
export const pub = (f) => import.meta.env.BASE_URL + f;
