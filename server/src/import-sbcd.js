// Importe le catalogue SBCD, avec l'accord de SBCD : textes, catégories et photos.
// npm run import:sbcd                      tout le catalogue (reprend où il s'est arrêté)
// npm run import:sbcd -- --limit=20        essai sur 20 articles
// npm run import:sbcd -- --update          relit aussi les textes et photos des articles déjà importés
// npm run import:sbcd -- --hide-examples   masque les articles d'exemple, sans rien importer
// npm run import:sbcd -- --delete-all      compte les articles à effacer ; ajoutez --yes pour les effacer vraiment
// Les prix, le stock, les couleurs et la mise en ligne d'un article déjà importé ne sont jamais modifiés.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { config } from './config.js';
import { Category, Order, Product, Quote, Settings, StockMovement } from './models/index.js';
import * as seed from './seed-data.js';
import { categoryArt, decodeName, mapProduct, slug } from './suppliers/sbcd.js';

const SITE = (process.env.SBCD_URL || 'https://www.sbcd-tn.com').replace(/\/$/, ''), HOST = new URL(SITE).host.replace(/^www\./, '');
const UPLOADS = process.env.UPLOADS_DIR || fileURLToPath(new URL('../uploads', import.meta.url)), CSV = process.env.PRICES_FILE || fileURLToPath(new URL('../prix-sbcd.csv', import.meta.url));
const has = (f) => process.argv.includes(f), limit = Number(process.argv.find((a) => a.startsWith('--limit='))?.slice(8)) || Infinity, wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, tries = 4) {
  for (let i = 1; ; i++) try {
    const r = await fetch(url, { signal: AbortSignal.timeout(45000), headers: { 'User-Agent': 'ABC-Creation-import/1.0' } });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`réponse ${r.status}`);
    return r;
  } catch (e) { if (i >= tries) throw new Error(`${url} : ${e.message}`); await wait(1500 * i); }
}
const kind = (b) => (b.subarray(0, 3).toString('hex') === 'ffd8ff' ? 'jpg' : b.subarray(0, 4).toString('hex') === '89504e47' ? 'png' : b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' ? 'webp' : null);
const files = new Set();
/** Télécharge une photo une seule fois ; renvoie son adresse locale. */
async function photo(url, name) {
  const done = ['jpg', 'png', 'webp'].find((x) => files.has(`${name}.${x}`)); if (done) return `/uploads/${name}.${done}`;
  const u = new URL(url, SITE); if (u.host.replace(/^www\./, '') !== HOST) return null;
  const r = await get(u.href); if (!r) return null;
  const data = Buffer.from(await r.arrayBuffer()), ext = kind(data); if (!ext || data.length > 15 * 1024 * 1024) return null;
  await fs.writeFile(path.join(UPLOADS, `${name}.tmp`), data); await fs.rename(path.join(UPLOADS, `${name}.tmp`), path.join(UPLOADS, `${name}.${ext}`));
  files.add(`${name}.${ext}`); await wait(120); return `/uploads/${name}.${ext}`;
}

await mongoose.connect(config.mongo);
try {
  if (has('--hide-examples')) {
    const r = await Product.updateMany({ reference: { $in: seed.products.map((p) => p.reference) }, supplier: { $exists: false } }, { active: false });
    console.log(`${r.modifiedCount} article(s) d’exemple masqué(s).`);
  } else if (has('--delete-all')) await deleteAll();
  else await run();
} catch (e) { console.error('Import interrompu :', e.message, '\nRelancez la même commande : l’import reprend où il s’est arrêté.'); process.exitCode = 1; }
await mongoose.disconnect();

/** Efface tous les articles et leurs mouvements de stock. Commandes, devis, clients, designs et réglages sont gardés. */
async function deleteAll() {
  const [articles, open, waiting] = await Promise.all([Product.countDocuments(), Order.countDocuments({ status: { $in: ['received', 'confirmed', 'proof', 'preparing'] } }), Quote.countDocuments({ status: { $in: ['received', 'pricing', 'sent'] } })]);
  console.log(`Base : ${mongoose.connection.name}\n${articles} article(s) dans le catalogue. ${open} commande(s) et ${waiting} devis en cours, qui seront gardés.`);
  if (!has('--yes')) return console.log('Rien n’a été effacé. Pour effacer définitivement les articles : npm run import:sbcd -- --delete-all --yes');
  const r = await Product.deleteMany({}); await StockMovement.deleteMany({});
  console.log(`${r.deletedCount} article(s) effacé(s). Lancez maintenant : npm run import:sbcd`);
}
async function run() {
  await fs.mkdir(UPLOADS, { recursive: true }); for (const f of await fs.readdir(UPLOADS)) files.add(f);
  // la gravure est très utilisée chez SBCD : elle est ajoutée aux techniques si elle manque
  if (!(await Settings.exists({ _id: 'main' }))) await Settings.create({ _id: 'main', ...seed.settings });
  await Settings.updateOne({ _id: 'main', 'techniques.key': { $ne: 'gravure' } }, { $push: { techniques: seed.settings.techniques.find((t) => t.key === 'gravure') } });

  console.log(`Lecture du catalogue ${SITE}…`);
  const source = await (await get(`${SITE}/wp-json/wc/store/v1/products/categories?per_page=100`))?.json(); if (!Array.isArray(source)) throw new Error('catalogue introuvable');
  const list = []; for (let page = 1; list.length < limit; page++) { const l = await (await get(`${SITE}/wp-json/wc/store/v1/products?per_page=100&page=${page}`)).json(); list.push(...l); if (l.length < 100) break; await wait(300); }
  if (list.length > limit) list.length = limit;
  console.log(`${list.length} articles trouvés.`);

  const cats = new Map(), palette = ['#d6247f', '#2866c4', '#e2531b', '#0b7f92', '#7a3fb0', '#0b1f4b', '#a8620a', '#2f8f5b'];
  async function category(sid) {
    const c = source.find((x) => x.id === sid), name = !c || /non class/i.test(c.name) ? 'Autres' : decodeName(c.name), key = c ? c.id : 0; if (cats.has(key)) return cats.get(key);
    const parent = c?.parent ? (await category(c.parent))._id : null;
    let doc = await Category.findOne({ slug: slug(name) });
    if (!doc) { const order = 10 + (await Category.countDocuments()); doc = await Category.create({ name, slug: slug(name), parent, order, color: palette[order % palette.length], art: categoryArt(name) }); }
    cats.set(key, doc); return doc;
  }
  const refs = new Set((await Product.find({ supplier: { $ne: 'sbcd' } }).distinct('reference'))); let created = 0, updated = 0, kept = 0, missing = 0, n = 0; const known = new Map((await Product.find({ supplier: 'sbcd' }).select('supplierId photos reference')).map((p) => [p.supplierId, p])); for (const p of known.values()) refs.add(p.reference);
  for (const raw of list) {
    n++; const old = known.get(String(raw.id)), { images, categorySourceId, ...p } = mapProduct(raw, seed.zones);
    if (old && !has('--update') && old.photos.length >= Math.min(8, images.length)) { kept++; continue; }
    const photos = [];
    for (const [i, src] of images.slice(0, 8).entries()) { const u = await photo(src, `sbcd-${p.supplierId}-${i + 1}`).catch((e) => { console.warn('  photo ignorée :', e.message); return null; }); if (u) photos.push(u); else missing++; }
    const cat = await category(categorySourceId);
    if (old) { await Product.updateOne({ _id: old._id }, { $set: { photos, ...(has('--update') && { name: p.name, description: p.description, material: p.material }) } }); updated++; }
    else {
      const base = p.reference; for (let k = 2; refs.has(p.reference); k++) p.reference = `${base}-${k}`; refs.add(p.reference);
      await Product.create({ ...p, slug: slug(`${p.name}-${p.reference}`), category: cat._id, photos }); created++;
    }
    if (n % 20 === 0 || n === list.length) console.log(`  ${n} / ${list.length}`);
  }
  const all = await Product.find({ supplier: 'sbcd' }).populate('category', 'name').sort('name').lean(), cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  await fs.writeFile(CSV, '\uFEFF' + ['Référence;Nom;Catégorie;Prix', ...all.map((p) => [cell(p.reference), cell(p.name), cell(p.category?.name), p.price ? String(p.price).replace('.', ',') : ''].join(';'))].join('\r\n'));
  console.log(`\nTerminé : ${created} créé(s), ${updated} mis à jour, ${kept} déjà présent(s), ${missing} photo(s) manquante(s).`);
  console.log(`Les articles sont masqués en attendant vos prix. Fichier à remplir : ${CSV}`);
}
