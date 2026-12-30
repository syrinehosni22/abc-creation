import crypto from 'node:crypto';
export class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
export const fail = (status, message) => { throw new HttpError(status, message); };
export const token = () => crypto.randomBytes(24).toString('base64url');
export const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
export const str = (v, max = 200) => (v == null ? '' : typeof v === 'object' ? '' : String(v).trim().slice(0, max));
export const num = (v, d = 0) => { const n = Number(typeof v === 'object' ? NaN : v); return Number.isFinite(n) ? n : d; };
export const rx = (s) => new RegExp(str(s, 80).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
export const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
export const slugify = (s) => str(s).replace(/œ/gi, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const isId = (s) => /^[a-f\d]{24}$/i.test(String(s));
export const id = (s) => (isId(s) ? String(s) : fail(404, 'Élément introuvable.'));
export const contactOf = (b = {}) => ({
  firstName: str(b.firstName, 80), lastName: str(b.lastName, 80), email: str(b.email, 160).toLowerCase(), phone: str(b.phone, 40), company: str(b.company, 120), taxId: str(b.taxId, 40),
});
export const addressOf = (b = {}) => ({ street: str(b?.street), extra: str(b?.extra), city: str(b?.city, 80), region: str(b?.region, 80), zip: str(b?.zip, 12) });
export function requireContact(c) {
  if (!c.firstName || !c.lastName) fail(400, 'Indiquez votre prénom et votre nom.');
  if (!isEmail(c.email)) fail(400, 'Indiquez une adresse e-mail valide.');
  if (c.phone.replace(/\D/g, '').length < 8) fail(400, 'Indiquez un numéro de téléphone valide.');
}
export const range = (q) => {
  const from = q.from ? new Date(`${str(q.from, 10)}T00:00:00`) : null, to = q.to ? new Date(`${str(q.to, 10)}T23:59:59.999`) : null;
  if ((from && isNaN(from)) || (to && isNaN(to))) fail(400, 'Période invalide.');
  return { from, to, filter: from || to ? { createdAt: { ...(from && { $gte: from }), ...(to && { $lte: to }) } } : {} };
};
