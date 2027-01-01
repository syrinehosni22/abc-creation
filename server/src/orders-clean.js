// npm run commandes                            liste les commandes, sans rien effacer
// npm run commandes -- --yes                   les sauvegarde puis les supprime toutes
// npm run commandes -- --yes --garder CMD-…    garde les numéros indiqués, séparés par des virgules
// Clients, devis, produits, réglages et newsletter ne sont pas touchés.
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { config } from './config.js';
import { STATUSES } from './domain.js';
import { Order } from './models/index.js';
import { listOrders, paidOnline, removeOrders } from './services/purge.js';

const args = process.argv.slice(2), yes = args.includes('--yes'), at = args.indexOf('--garder'), keep = at < 0 ? [] : (args[at + 1] || '').split(',').map((x) => x.trim()).filter(Boolean);
await mongoose.connect(config.mongo);
try {
  if (at >= 0 && !keep.length) throw new Error('indiquez les numéros à garder après --garder.');
  for (const n of keep) if (!(await Order.exists({ number: n }))) throw new Error(`la commande ${n} n’existe pas. Rien n’a été effacé.`);
  const orders = await listOrders(keep), paid = orders.filter((o) => paidOnline(o) > 0);
  console.log(`Base : ${mongoose.connection.name}\n`);
  for (const o of orders) console.log(`  ${o.number}  ${o.createdAt.toISOString().slice(0, 10)}  ${String(o.totals?.total ?? 0).padStart(9)} DT  ${(STATUSES[o.status] || o.status).padEnd(18)}  ${o.customer?.firstName || ''} ${o.customer?.lastName || ''}${paidOnline(o) > 0 ? `  PAYÉE EN LIGNE ${paidOnline(o)} DT` : ''}${o.invoiceNumber ? `  facture ${o.invoiceNumber}` : ''}`);
  console.log(`\n${orders.length} commande(s) à supprimer${keep.length ? `, ${keep.length} gardée(s) : ${keep.join(', ')}` : ''}.`);
  if (!orders.length) { /* rien à faire */ } else if (!yes) console.log('Rien n’a été effacé. Pour supprimer : npm run commandes -- --yes');
  else if (paid.length && config.provider !== 'simulation' && !args.includes('--meme-payees')) throw new Error(`${paid.length} commande(s) payée(s) en ligne. Vérifiez-les ci-dessus. Gardez-les avec --garder, ou ajoutez --meme-payees si ce sont des essais. Rien n’a été effacé.`);
  else {
    const file = fileURLToPath(new URL(`../sauvegarde-commandes-${new Date().toISOString().replace(/[:.]/g, '-')}.json`, import.meta.url));
    await fs.writeFile(file, mongoose.mongo.BSON.EJSON.stringify({ Order: orders }), { mode: 0o600 });
    await removeOrders(orders); console.log(`Terminé. ${orders.length} commande(s) supprimée(s), stock réservé rendu.\nSauvegarde : ${file}`);
  }
} catch (e) { console.error('Arrêt :', e.message); process.exitCode = 1; }
await mongoose.disconnect();
