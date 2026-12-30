import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { Design, Order, Quote, User } from '../models/index.js';
import { identify, publicUser, sign, signedIn } from '../services/auth.js';
import { addressOf, fail, id, isEmail, num, sha, str, token } from '../services/util.js';
import { cleanPreviews, cleanDecor, cleanZones } from '../services/orders.js';
import { Product } from '../models/index.js';
import { client, mail } from '../services/mail.js';

export const auth = Router();
const limited = rateLimit({ windowMs: 15 * 60e3, limit: 20, standardHeaders: true, legacyHeaders: false, message: { error: 'Trop de tentatives. Réessayez dans 15 minutes.' } });
const DUMMY = bcrypt.hashSync('x', 10);
const password = (p) => { const s = typeof p === 'string' ? p : ''; if (s.length < 8 || Buffer.byteLength(s) > 72) fail(400, 'Le mot de passe doit contenir entre 8 et 72 caractères.'); return s; };
const profile = (b) => ({ type: b.type === 'entreprise' ? 'entreprise' : 'particulier', firstName: str(b.firstName, 80), lastName: str(b.lastName, 80), phone: str(b.phone, 40), company: str(b.company, 120), taxId: str(b.taxId, 40) });

auth.post('/register', limited, async (req, res) => {
  const email = str(req.body.email, 160).toLowerCase();
  if (!isEmail(email)) fail(400, 'Indiquez une adresse e-mail valide.');
  const p = profile(req.body);
  if (!p.firstName || !p.lastName) fail(400, 'Indiquez votre prénom et votre nom.');
  if (p.type === 'entreprise' && !p.company) fail(400, 'Indiquez la raison sociale.');
  const hash = await bcrypt.hash(password(req.body.password), 12);
  if (await User.exists({ email })) fail(409, 'Un compte existe déjà avec cette adresse.');
  const user = await User.create({ email, password: hash, ...p });
  res.status(201).json({ token: sign(user), user: publicUser(user) });
});
auth.post('/login', limited, async (req, res) => {
  const user = await User.findOne({ email: str(req.body.email, 160).toLowerCase() }).select('+password');
  const ok = await bcrypt.compare(String(req.body.password || ''), user?.password || DUMMY);
  if (!user || !ok) fail(401, 'E-mail ou mot de passe incorrect.');
  res.json({ token: sign(user), user: publicUser(user) });
});
auth.post('/forgot', limited, async (req, res) => {
  const user = await User.findOne({ email: str(req.body.email, 160).toLowerCase() });
  if (user) {
    const t = token();
    await User.updateOne({ _id: user._id }, { resetHash: sha(t), resetExpires: new Date(Date.now() + 3600e3) });
    await mail(user.email, 'Nouveau mot de passe', ['Vous avez demandé un nouveau mot de passe. Ce lien est valable une heure.', 'Ignorez ce message si vous n’êtes pas à l’origine de la demande.'], { label: 'Choisir un mot de passe', url: client(`/nouveau-mot-de-passe/${t}`) });
  }
  res.json({ ok: true });
});
auth.post('/reset', limited, async (req, res) => {
  const hash = await bcrypt.hash(password(req.body.password), 12);
  const user = await User.findOneAndUpdate({ resetHash: sha(String(req.body.token || '')), resetExpires: { $gt: new Date() } }, { $set: { password: hash }, $unset: { resetHash: 1, resetExpires: 1 }, $inc: { tokenVersion: 1 } }, { returnDocument: 'after' });
  if (!user) fail(400, 'Ce lien a expiré. Refaites une demande.');
  res.json({ token: sign(user), user: publicUser(user) });
});
auth.get('/me', identify, signedIn, (req, res) => res.json({ user: publicUser(req.user) }));
auth.put('/me', identify, signedIn, async (req, res) => {
  Object.assign(req.user, profile(req.body), { address: addressOf(req.body.address) });
  await req.user.save(); res.json({ user: publicUser(req.user) });
});

export const account = Router();
account.use(identify, signedIn);
account.get('/orders', async (req, res) => res.json(await Order.find({ user: req.user._id }).sort('-createdAt').select('-items.zones -gateway').lean()));
account.get('/quotes', async (req, res) => res.json(await Quote.find({ user: req.user._id }).sort('-createdAt').select('-items.zones').lean()));
account.get('/designs', async (req, res) => res.json(await Design.find({ user: req.user._id }).sort('-updatedAt').populate('product', 'name slug').lean()));
async function designBody(b) {
  const p = await Product.findOne({ _id: id(b.product), customizable: true }).lean();
  if (!p) fail(404, 'Produit introuvable.');
  return { product: p._id, name: str(b.name, 80) || p.name, color: str(b.color, 60), option: str(b.option, 60), technique: str(b.technique, 40), decor: cleanDecor(b.decor, p), sizes: Object.fromEntries(Object.entries(b.sizes || {}).slice(0, 20).map(([k, n]) => [str(k, 20).replace(/[.$]/g, ''), num(n)])), zones: cleanZones(b.zones, p), previews: cleanPreviews(b.previews, p) };
}
account.post('/designs', async (req, res) => {
  if (await Design.countDocuments({ user: req.user._id }) >= 100) fail(409, 'Vous avez atteint la limite de 100 designs.');
  res.status(201).json(await Design.create({ ...(await designBody(req.body)), user: req.user._id }));
});
account.put('/designs/:id', async (req, res) => res.json(await Design.findOneAndUpdate({ _id: id(req.params.id), user: req.user._id }, await designBody(req.body), { returnDocument: 'after' }) || fail(404, 'Design introuvable.')));
account.delete('/designs/:id', async (req, res) => { await Design.deleteOne({ _id: id(req.params.id), user: req.user._id }); res.json({ ok: true }); });
account.post('/designs/:id/share', async (req, res) => {
  const d = await Design.findOne({ _id: id(req.params.id), user: req.user._id }) || fail(404, 'Design introuvable.');
  d.shareToken ||= token(); await d.save(); res.json({ token: d.shareToken });
});
