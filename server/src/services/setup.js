import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Category, Product, Settings, getSettings } from '../models/index.js';
import { MIN_DEPOSIT, WISH } from '../domain.js';
import { settings as defaults } from '../seed-data.js';
import { BLACK_SET, SET_REFERENCES, blackSetZones, SPOT_REFERENCES, kindOf, setZones, spotOf } from '../suppliers/kinds.js';
import { NEW_ITEMS } from '../suppliers/nouveautes.js';

const UPLOADS = process.env.UPLOADS_DIR || fileURLToPath(new URL('../../uploads', import.meta.url));
const addPhoto = async (name) => { await fs.mkdir(UPLOADS, { recursive: true }); await fs.copyFile(new URL(`../../assets/${name}`, import.meta.url), path.join(UPLOADS, name)); return `/uploads/${name}`; };
/** Propose les couleurs au choix sur chaque article personnalisable qui n'a qu'une couleur, ou les retire partout. Un article marron ou rouge garde sa couleur d'origine en premier choix. */
export async function openColors(on = true) {
  if (!on) return (await Product.updateMany({ 'decor.kind': 'couleur' }, { $pull: { decor: { kind: 'couleur' } } })).modifiedCount;
  const ids = (await Product.find({ customizable: true, 'decor.kind': { $ne: 'couleur' } }).select('variants.color').lean()).filter((p) => new Set(p.variants.map((v) => v.color)).size === 1).map((p) => p._id);
  // mugs blancs : leur photo est trop claire pour être repeinte, la photo vierge fournie la remplace dans les autres couleurs
  await Product.updateMany({ _id: { $in: ids }, reference: { $in: ['MC24_DG', 'MC24_TS', 'MC24_C1', 'MC24_C8'] }, blank: { $in: [null, ''] } }, { blank: '/modeles/mug.webp' });
  return ids.length ? (await Product.updateMany({ _id: { $in: ids } }, { $push: { decor: WISH } })).modifiedCount : 0;
}
/** Au démarrage : met une base existante au niveau du site. Sans effet la fois suivante. */
export async function setup() {
  const s = await getSettings();
  for (const key of ['uv', 'dtf']) if (!s.techniques.some((t) => t.key === key)) await Settings.updateOne({ _id: 'main', 'techniques.key': { $ne: key } }, { $push: { techniques: defaults.techniques.find((t) => t.key === key) } });
  // UV DTF, ajoutée une seule fois : elle est proposée sur les articles qui acceptent déjà l'impression UV. Supprimée ensuite dans les Réglages, elle ne revient pas.
  if (!s.upgrades?.includes('uv-dtf')) {
    if (!s.techniques.some((t) => t.key === 'uv-dtf')) await Settings.updateOne({ _id: 'main', 'techniques.key': { $ne: 'uv-dtf' } }, { $push: { techniques: defaults.techniques.find((t) => t.key === 'uv-dtf') } });
    await Product.updateMany({ customizable: true, techniques: 'uv' }, { $addToSet: { techniques: 'uv-dtf' } }); await Settings.updateOne({ _id: 'main' }, { $addToSet: { upgrades: 'uv-dtf' } });
  }
  // Personnalisation de tout le catalogue, une seule fois. Une zone déjà réglée à la main n'est jamais remplacée.
  if (!s.upgrades?.includes('zones-objets')) {
    const known = new Set((await getSettings()).techniques.map((t) => t.key)); let opened = 0, sets = 0;
    for (const p of await Product.find({ supplier: 'sbcd', customizable: false, art: 'box' }).select('name description').lean()) {
      const k = kindOf(p), techniques = k?.techniques.filter((t) => known.has(t)); if (!techniques?.length) continue;
      await Product.updateOne({ _id: p._id }, { art: k.art, zones: k.zones, techniques, customizable: true }); opened++;
    }
    for (const p of await Product.find({ supplier: 'sbcd', reference: { $in: SET_REFERENCES }, customizable: true }).select('reference zones').lean()) if (p.zones.length === 1 && !(p.zones[0].area?.w > 0)) { await Product.updateOne({ _id: p._id }, { zones: setZones(p.reference) }); sets++; }
    for (const reference of SPOT_REFERENCES) await Product.updateOne({ supplier: 'sbcd', reference, customizable: true, 'zones.0': { $exists: true }, 'zones.0.area': { $exists: false } }, { $set: { 'zones.0.area': spotOf(reference) } });
    await Settings.updateOne({ _id: 'main' }, { $addToSet: { upgrades: 'zones-objets' } }); if (opened || sets) console.log(`Personnalisation : ${opened} article(s) ouvert(s), ${sets} coffret(s) avec une zone par objet.`);
  }
  // photo du coffret noir sur son article, une seule fois ; l'ancienne photo est gardée en second, et des cadres déplacés à la main ne sont pas touchés
  if (!s.upgrades?.includes('coffret-noir')) {
    const p = await Product.findOne({ supplier: 'sbcd', reference: BLACK_SET.reference }).select('zones photos').lean(), at = (l) => JSON.stringify(l.map((z) => [z.key, z.area?.x, z.area?.y, z.area?.w]));
    if (p && at(p.zones) === at(setZones(BLACK_SET.reference))) {
      const url = await addPhoto(BLACK_SET.photo);
      await Product.updateOne({ _id: p._id }, { photos: [url, ...p.photos.filter((x) => x !== url)], blank: url, zones: blackSetZones() }); console.log(`Photo du coffret noir ajoutée à l’article ${BLACK_SET.reference}.`);
    }
    await Settings.updateOne({ _id: 'main' }, { $addToSet: { upgrades: 'coffret-noir' } });
  }
  // articles nés d'une photo : créés masqués et sans prix, une seule fois
  if (!s.upgrades?.includes('articles-photos-1') && await Product.exists({ supplier: 'sbcd' })) {
    for (const { photo, like, color, ...item } of NEW_ITEMS) {
      if (await Product.exists({ $or: [{ reference: item.reference }, { slug: item.slug }] })) continue; const url = await addPhoto(photo), twin = await Product.findOne({ reference: like, category: { $ne: null } }).select('category').lean() || await Product.findOne({ category: { $ne: null } }).select('category').lean();
      await Product.create({ ...item, category: twin?.category, photos: [url], blank: url, customizable: true, price: 0, active: false, allowBackorder: true, isNew: true, variants: [{ color: color[0], hex: color[1], size: 'Unique', minStock: 0 }] }); console.log(`Nouvel article masqué, prix à saisir : ${item.name} (${item.reference}).`);
    }
    await Settings.updateOne({ _id: 'main' }, { $addToSet: { upgrades: 'articles-photos-1' } });
  }
  // photos des trois grandes cartes de l'accueil, une seule fois ; une image déjà choisie dans l'administration est gardée
  if (!s.upgrades?.includes('cartes-photos') && await Product.exists({ supplier: 'sbcd' })) {
    for (const slug of ['stylos', 'high-tech', 'notebooks']) { const c = await Category.findOne({ slug, image: { $in: [null, ''] } }).select('_id').lean(); if (c) await Category.updateOne({ _id: c._id }, { image: await addPhoto(`carte-${slug}.webp`) }); }
    await Settings.updateOne({ _id: 'main' }, { $addToSet: { upgrades: 'cartes-photos' } });
  }
  // image des carnets retirée de la bannière à la demande de la boutique, une seule fois ; l'article reste en vente
  if (!s.upgrades?.includes('banniere-sans-carnets')) { await Product.updateOne({ supplier: 'sbcd', reference: '9611' }, { bannerAt: null }); await Settings.updateOne({ _id: 'main' }, { $addToSet: { upgrades: 'banniere-sans-carnets' } }); }
  // pixel Meta de la boutique, posé une fois ; il se change ou se vide ensuite dans les Réglages
  if (!s.upgrades?.includes('pixel-meta') && await Product.exists({ supplier: 'sbcd' })) await Settings.updateOne({ _id: 'main' }, { ...(!s.metaPixel && { $set: { metaPixel: '2084560355421868' } }), $addToSet: { upgrades: 'pixel-meta' } });
  if (!s.upgrades?.includes('couleurs-au-choix')) { const n = await openColors(); await Settings.updateOne({ _id: 'main' }, { $addToSet: { upgrades: 'couleurs-au-choix' } }); if (n) console.log(`Couleurs au choix proposées sur ${n} article(s).`); }
  if (s.depositRate < MIN_DEPOSIT) await Settings.updateOne({ _id: 'main' }, { depositRate: MIN_DEPOSIT });
}
