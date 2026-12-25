// npm run nettoyer           compte les données d'essai, sans rien effacer
// npm run nettoyer -- --yes  sauvegarde puis efface : articles d'exemple, commandes, devis, clients, designs, messages, statistiques
// Toujours gardés : produits importés ou créés par vous, leurs prix et photos, comptes de l'équipe, réglages, bibliothèque de motifs.
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { config } from './config.js';
import { categories as seedCategories, products as seedProducts, promos as seedPromos } from './seed-data.js';
import { Category, Counter, Design, ExportLog, Message, Order, Product, Promo, Quote, StockMovement, Subscriber, User } from './models/index.js';

const yes = process.argv.includes('--yes');
await mongoose.connect(config.mongo);
try {
  if (config.provider !== 'simulation') throw new Error('le paiement réel est activé : les commandes peuvent être vraies. Rien n’a été effacé.');
  const samples = { supplier: { $exists: false }, 'photos.0': { $exists: false }, reference: { $in: seedProducts.map((p) => p.reference) } };
  const targets = [
    [Product, samples, 'article(s) d’exemple'], [Order, {}, 'commande(s)'], [Quote, {}, 'devis'], [User, { role: 'client' }, 'compte(s) client'], [Design, {}, 'design(s) enregistré(s)'],
    [Message, {}, 'message(s) de contact'], [Subscriber, {}, 'inscription(s) à la newsletter'], [StockMovement, {}, 'mouvement(s) de stock'], [ExportLog, {}, 'export(s) dans l’historique'],
    [Promo, { code: { $in: seedPromos.map((p) => p.code) } }, 'code promo d’exemple'], [Counter, {}, 'compteur(s) de numéros'],
  ];
  console.log(`Base : ${mongoose.connection.name}\n\nÀ effacer :`);
  for (const [M, filter, label] of targets) console.log(`  ${String(await M.countDocuments(filter)).padStart(5)} ${label}`);
  const real = await Product.countDocuments({ $nor: [samples] }), team = await User.countDocuments({ role: { $ne: 'client' } });
  console.log(`\nGardés : ${real} produit(s) réel(s), ${team} compte(s) de l’équipe, les réglages et les motifs.`);
  if (!yes) console.log('\nRien n’a été effacé. Pour effacer : npm run nettoyer -- --yes');
  else {
    const dump = {}; for (const [M, filter] of targets) dump[M.modelName] = await M.find(filter).lean();
    const file = fileURLToPath(new URL(`../sauvegarde-${new Date().toISOString().replace(/[:.]/g, '-')}.json`, import.meta.url));
    await fs.writeFile(file, mongoose.mongo.BSON.EJSON.stringify(dump), { mode: 0o600 });
    for (const [M, filter] of targets) await M.deleteMany(filter);
    // les ventes et réservations d'essai ne comptent plus sur les produits gardés
    await Product.updateMany({}, { $set: { sold: 0, 'variants.$[].reserved': 0 } });
    const used = [...(await Product.distinct('category')), ...(await Category.distinct('parent'))].filter(Boolean);
    const empty = await Category.deleteMany({ slug: { $in: seedCategories.map((c) => c.slug) }, _id: { $nin: used } });
    console.log(`\nTerminé. ${empty.deletedCount} catégorie(s) d’exemple vide(s) effacée(s) aussi.\nSauvegarde : ${file}`);
    if (!real) console.log('Le catalogue est vide. Lancez maintenant : npm run import:sbcd');
  }
} catch (e) { console.error('Arrêt :', e.message); process.exitCode = 1; }
await mongoose.disconnect();
