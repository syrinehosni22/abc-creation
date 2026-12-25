// npm run seed            catalogue + administrateur (ne remplace pas des données existantes)
// npm run seed -- --demo  ajoute des commandes et devis fictifs
// npm run seed -- --add   ajoute à une base existante les articles d'exemple qui manquent
// npm run seed -- --reset vide d'abord toute la base
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import * as data from './seed-data.js';
import * as domain from './domain.js';
import { config } from './config.js';
import { token } from './services/util.js';
import { Category, Clipart, Order, Product, Promo, Quote, Settings, User, nextNumber } from './models/index.js';

const has = (f) => process.argv.includes(f);
if (has('--reset') && config.production) { console.error('--reset est interdit en production.'); process.exit(1); }
await mongoose.connect(config.mongo);
if (has('--reset')) { await mongoose.connection.dropDatabase(); console.log('Base vidée.'); }
await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));

if (!(await Settings.exists({ _id: 'main' }))) await Settings.create({ _id: 'main', ...data.settings });
if (!(await Product.countDocuments())) {
  const cats = await Category.insertMany(data.categories);
  await Product.insertMany(data.products.map((p) => ({ ...p, category: cats.find((c) => c.slug === p.category)._id })));
  await Clipart.insertMany(data.cliparts); await Promo.insertMany(data.promos);
  console.log(`${data.products.length} produits et ${data.cliparts.length} motifs créés.`);
} else if (has('--add')) {
  const known = await Product.distinct('reference'), slugs = await Product.distinct('slug'), cats = await Category.find().lean();
  const missing = data.products.filter((p) => !known.includes(p.reference) && !slugs.includes(p.slug));
  await Product.insertMany(missing.map((p) => ({ ...p, category: cats.find((c) => c.slug === p.category)?._id })));
  console.log(`${missing.length} article(s) ajouté(s), le reste est inchangé.`);
} else console.log('Catalogue déjà présent, inchangé. Pour ajouter les nouveaux articles : npm run seed -- --add');

if (!(await User.exists({ role: 'admin' }))) {
  const email = process.env.ADMIN_EMAIL || 'admin@abc-creation.local';
  const password = process.env.ADMIN_PASSWORD || crypto.randomBytes(9).toString('base64url');
  if (password.length < 8) { console.error('ADMIN_PASSWORD doit contenir au moins 8 caractères.'); process.exit(1); }
  await User.create({ email, password: await bcrypt.hash(password, 12), role: 'admin', firstName: 'Admin', lastName: 'ABC' });
  console.log(`Administrateur créé : ${email}${process.env.ADMIN_PASSWORD ? '' : `\nMot de passe généré, à noter maintenant : ${password}`}`);
}
if (has('--demo') && !(await Order.countDocuments())) {
  const cats = await Category.find().lean();
  const list = (await Product.find().lean()).map((p) => ({ ...p, categoryName: cats.find((c) => String(c._id) === String(p.category))?.name }));
  const conf = await Settings.findById('main').lean(), { orders, quotes } = data.demoActivity(list, conf, domain);
  for (const o of orders) {
    const doc = await Order.create([{ ...o, number: await nextNumber('CMD'), token: token(), ...(domain.balanceOf(o) === 0 && o.payments.length && { invoiceNumber: await nextNumber('FAC') }) }], { timestamps: false });
    for (const i of doc[0].items) for (const [size, n] of i.sizes) await Product.updateOne({ _id: i.product, variants: { $elemMatch: { color: i.color, size } } }, { $inc: { sold: n, ...(o.stockState === 'reserved' && { 'variants.$.reserved': n }) } });
  }
  for (const q of quotes) await Quote.create([{ ...q, number: await nextNumber('DEV'), token: token() }], { timestamps: false });
  console.log(`${orders.length} commandes et ${quotes.length} devis fictifs créés.`);
}
await mongoose.disconnect();
