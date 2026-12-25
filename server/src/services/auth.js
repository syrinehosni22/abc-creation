import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { User } from '../models/index.js';
import { HttpError } from './util.js';

export const sign = (u) => jwt.sign({ sub: String(u._id), v: u.tokenVersion || 0 }, config.jwtSecret, { expiresIn: '7d' });
export const publicUser = (u) => u && ({
  id: String(u._id), email: u.email, role: u.role, type: u.type, firstName: u.firstName, lastName: u.lastName,
  phone: u.phone, company: u.company, taxId: u.taxId, address: u.address,
});
/** Lit le jeton s'il existe ; ne bloque pas les visiteurs. */
export async function identify(req, _res, next) {
  const raw = (req.headers.authorization || '').replace(/^Bearer /, '');
  if (raw) try {
    const { sub, v } = jwt.verify(raw, config.jwtSecret);
    const user = await User.findById(sub);
    if (user && (user.tokenVersion || 0) === v) req.user = user;
  } catch { /* jeton invalide ou expiré : visiteur */ }
  next();
}
export const signedIn = (req, _res, next) => next(req.user ? undefined : new HttpError(401, 'Connectez-vous pour continuer.'));
export const role = (...roles) => (req, _res, next) =>
  next(!req.user ? new HttpError(401, 'Connectez-vous pour continuer.') : roles.includes(req.user.role) ? undefined : new HttpError(403, 'Votre rôle ne permet pas cette action.'));
