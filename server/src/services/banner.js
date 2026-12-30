// Produits de la bannière d'accueil : ceux cochés « Bannière » dans l'administration, sinon un choix automatique.
// Leurs photos sont détourées (fond blanc rendu transparent). Chaque photo n'est traitée qu'une fois ; le résultat est gardé dans uploads.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { Banner, Category, Product } from '../models/index.js';

/** Rend transparent le blanc relié au bord et les trous (anses, anneaux). Renvoie null si la photo ne s'y prête pas. */
export function cutPixels(d, w, h) {
  const n = w * h, bg = new Uint8Array(n), lo = (i) => Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]), hi = (i) => Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
  const white = (i) => lo(i) > 236 && hi(i) - lo(i) < 12;
  const near = (i) => { const x = i % w, o = []; if (x > 0) o.push(i - 1); if (x < w - 1) o.push(i + 1); if (i >= w) o.push(i - w); if (i < n - w) o.push(i + w); return o; };
  const edge = []; for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x); for (let y = 1; y < h - 1; y++) edge.push(y * w, y * w + w - 1);
  const todo = edge.filter(white); if (todo.length / edge.length < 0.97) return null;
  for (const i of todo) bg[i] = 1;
  while (todo.length) for (const j of near(todo.pop())) if (!bg[j] && white(j)) { bg[j] = 1; todo.push(j); }
  const seen = new Uint8Array(n);
  for (let s = 0; s < n; s++) {
    if (bg[s] || seen[s] || lo(s) < 250) continue;
    const q = [s], zone = []; seen[s] = 1;
    while (q.length) { const i = q.pop(); zone.push(i); for (const j of near(i)) if (!bg[j] && !seen[j] && white(j)) { seen[j] = 1; q.push(j); } }
    if (zone.length > n * 0.0012 && zone.length < n * 0.05 && zone.filter((i) => lo(i) >= 252).length > zone.length * 0.9) for (const i of zone) bg[i] = 1;
  }
  let kept = 0, pale = 0, vivid = 0, hx = 0, hy = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let i = 0; i < n; i++) if (!bg[i]) {
    const c = hi(i) - lo(i), x = i % w, y = (i / w) | 0; kept++; vivid += c / 255; if (lo(i) > 190 && c < 18) pale++;
    if (c > 40) { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], m = hi(i), a = ((m === r ? (g - b) / c : m === g ? 2 + (b - r) / c : 4 + (r - g) / c) * Math.PI) / 3; hx += Math.cos(a) * c; hy += Math.sin(a) * c; }
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  if (kept / n < 0.04 || kept / n > 0.85) return null;
  const rim = []; for (let i = 0; i < n; i++) if (!bg[i] && near(i).some((j) => bg[j])) rim.push(i);
  for (const i of rim) { const a = Math.min(1, Math.max(0.15, (255 - lo(i)) / 90)); for (let k = 0; k < 3; k++) d[i * 4 + k] = Math.max(0, (d[i * 4 + k] - 255 * (1 - a)) / a); d[i * 4 + 3] = 255 * a; } // liseré blanc retiré
  for (let i = 0; i < n; i++) if (bg[i]) d[i * 4 + 3] = 0;
  return { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1, pale: pale / kept, score: vivid / kept + Math.min(0.35, kept / n),
    hue: Math.hypot(hx, hy) / 255 / kept > 0.07 ? Math.round((Math.atan2(hy, hx) * 180) / Math.PI + 360) % 360 : null }; // teinte dominante, pour le fond de la bannière
}

const memo = new Map(); // photo -> { url, pale, score } ou null
async function cut(dir, url) {
  if (memo.has(url)) return memo.get(url);
  let out = null;
  try {
    const name = path.basename(url), { data, info } = await sharp(path.join(dir, name)).rotate().flatten({ background: '#fff' }).resize(640, 640, { fit: 'inside', withoutEnlargement: true }).toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const box = cutPixels(data, info.width, info.height);
    if (box) {
      const { pale, score, hue, ...area } = box, file = `detoure-${crypto.createHash('sha1').update(`1:${name}`).digest('hex').slice(0, 16)}.webp`;
      if (!(await fs.access(path.join(dir, file)).then(() => true, () => false))) { await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).extract(area).webp({ quality: 86 }).toFile(path.join(dir, `${file}.tmp`)); await fs.rename(path.join(dir, `${file}.tmp`), path.join(dir, file)); }
      out = { url: `/uploads/${file}`, pale, score, hue };
    }
  } catch { return null; } // photo illisible ou absente : on passe à la suivante
  memo.set(url, out); return out;
}

/** Trois produits détourés, les plus parlants d'une liste de photos, pour composer la carte d'une catégorie. */
export async function cardShots(dir, photos) {
  const ok = []; for (const u of photos) { const c = await cut(dir, u); if (c && c.pale < 0.4) ok.push(c); }
  return ok.sort((a, b) => b.score - a.score).slice(0, 3).map((c) => c.url);
}

const FIELDS = 'name slug category photos featured bannerAt price promoPrice promoEnds quoteOnly customizable art zones variants.color variants.hex';
export const BANNER_MAX = 10;
async function build(dir) {
  const show = (p, c) => { const { photos, category, featured, bannerAt, _id, ...rest } = p; return { ...rest, photo: c?.url || photos?.[0] || null, cut: !!c, hue: c?.hue ?? null }; };
  // jusqu'à quatre autres articles de la même catégorie, posés autour du produit
  const company = async (list, main) => { const ok = []; for (const p of list) { const c = await cut(dir, p.photos[0]); if (c && c.pale < 0.3 && c.url !== main.url) ok.push({ p, c }); } return ok.sort((a, b) => b.c.score - a.c.score).slice(0, 4).map(({ p, c }) => ({ slug: p.slug, name: p.name, photo: c.url, cut: true })); };
  // 0. les images envoyées dans l'administration passent en premier
  const pictures = (await Banner.find({ active: true }).sort('order createdAt').lean()).map((b) => ({ slug: `image-${b._id}`, image: true, name: b.name, link: b.link, photo: b.image }));
  // 1. les articles choisis dans l'administration, dans l'ordre où ils ont été cochés
  const chosen = await Product.find({ active: true, bannerAt: { $ne: null } }).select(FIELDS).sort('bannerAt').limit(BANNER_MAX).lean();
  if (chosen.length) {
    const out = [];
    for (const p of chosen) {
      const c = p.photos?.[0] && (await cut(dir, p.photos[0])), near = c ? await Product.find({ active: true, category: p.category, _id: { $ne: p._id }, 'photos.0': { $exists: true } }).select(FIELDS).sort({ featured: -1, _id: 1 }).limit(10).lean() : [];
      out.push({ ...show(p, c), others: await company(near, c) });
    }
    return [...pictures, ...out];
  }
  if (pictures.length) return pictures;
  // 2. sinon un choix automatique : cinq produits colorés de catégories différentes
  const [cats, items] = await Promise.all([Category.find().select('parent').lean(), Product.find({ active: true, 'photos.0': { $exists: true } }).select(FIELDS).sort({ featured: -1, _id: 1 }).lean()]);
  const parent = new Map(cats.map((c) => [String(c._id), c.parent && String(c.parent)])), top = (id) => { let k = String(id); for (let i = 0; i < 6 && parent.get(k); i++) k = parent.get(k); return k; };
  const groups = new Map(); for (const p of items) { const k = top(p.category); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); }
  const best = [];
  for (const g of [...groups.values()].sort((a, b) => b.length - a.length).slice(0, 7)) {
    let win = null; for (const p of g.slice(0, 8)) { const c = await cut(dir, p.photos[0]); if (c && c.pale < 0.15 && (!win || c.score > win.c.score)) win = { p, c }; }
    if (win) best.push({ ...win, others: await company(g.slice(0, 8).filter((p) => p !== win.p), win.c) });
  }
  return best.sort((a, b) => b.c.score - a.c.score).slice(0, 5).map(({ p, c, others }) => ({ ...show(p, c), others }));
}
const tones = new Map();
/** Vrai si le haut de l'image est clair : le nom de la catégorie s'écrit alors en bleu, sans voile foncé. */
export async function isBright(dir, url) {
  if (!url) return false; if (tones.has(url)) return tones.get(url);
  try { const file = path.join(dir, path.basename(url)), { width, height } = await sharp(file).metadata(), side = Math.min(width, height); const px = await sharp(file).extract({ left: Math.round((width - side) / 2), top: Math.round((height - side) / 2), width: Math.round(side * 0.7), height: Math.round(side * 0.28) }).resize(28, 11, { fit: 'fill' }).flatten({ background: '#fff' }).toColourspace('srgb').raw().toBuffer({ resolveWithObject: true }), n = px.info.channels; let clear = 0; for (let k = 0; k < px.data.length; k += n) if (n > 2 ? px.data[k] * 0.299 + px.data[k + 1] * 0.587 + px.data[k + 2] * 0.114 > 165 : px.data[k] > 165) clear++; tones.set(url, clear > 28 * 11 * 0.85); } catch { return false; }
  return tones.get(url);
}
/** Allège une image de bannière : 1 920 pixels de large au plus, en WebP. */
export async function shrinkBanner(dir, url) {
  const name = `banniere-${path.parse(url).name}.webp`;
  await sharp(path.join(dir, path.basename(url))).rotate().resize({ width: 1920, height: 1400, fit: 'inside', withoutEnlargement: true }).webp({ quality: 84 }).toFile(path.join(dir, name));
  return `/uploads/${name}`;
}
let last = { at: 0, run: null };
/** Produits de la bannière. Le choix est revu après chaque modification de produit, et au moins une fois par minute. */
export function bannerItems(dir) {
  if (!last.run || Date.now() - last.at > 60000) { const mine = { at: Date.now(), run: null }; mine.run = build(dir).catch((e) => { if (last === mine) last = { at: 0, run: null }; throw e; }); last = mine; }
  return last.run;
}
export const refreshBanner = () => { last = { at: 0, run: null }; };
