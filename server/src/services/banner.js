// Produits de la bannière d'accueil : photos détourées (fond blanc rendu transparent), une par catégorie.
// Les articles « Mettre en sélection » passent en premier. Chaque photo n'est traitée qu'une fois ; le résultat est gardé dans uploads.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { Category, Product } from '../models/index.js';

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
  let kept = 0, pale = 0, vivid = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let i = 0; i < n; i++) if (!bg[i]) {
    const c = hi(i) - lo(i), x = i % w, y = (i / w) | 0; kept++; vivid += c / 255; if (lo(i) > 190 && c < 18) pale++;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  if (kept / n < 0.04 || kept / n > 0.85) return null;
  const rim = []; for (let i = 0; i < n; i++) if (!bg[i] && near(i).some((j) => bg[j])) rim.push(i);
  for (const i of rim) { const a = Math.min(1, Math.max(0.15, (255 - lo(i)) / 90)); for (let k = 0; k < 3; k++) d[i * 4 + k] = Math.max(0, (d[i * 4 + k] - 255 * (1 - a)) / a); d[i * 4 + 3] = 255 * a; } // liseré blanc retiré
  for (let i = 0; i < n; i++) if (bg[i]) d[i * 4 + 3] = 0;
  return { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1, pale: pale / kept, score: vivid / kept + Math.min(0.35, kept / n) };
}

const memo = new Map(); // photo -> { url, pale, score } ou null
async function cut(dir, url) {
  if (memo.has(url)) return memo.get(url);
  let out = null;
  try {
    const name = path.basename(url), { data, info } = await sharp(path.join(dir, name)).rotate().flatten({ background: '#fff' }).resize(640, 640, { fit: 'inside', withoutEnlargement: true }).toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const box = cutPixels(data, info.width, info.height);
    if (box) {
      const { pale, score, ...area } = box, file = `detoure-${crypto.createHash('sha1').update(`1:${name}`).digest('hex').slice(0, 16)}.webp`;
      if (!(await fs.access(path.join(dir, file)).then(() => true, () => false))) { await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).extract(area).webp({ quality: 86 }).toFile(path.join(dir, `${file}.tmp`)); await fs.rename(path.join(dir, `${file}.tmp`), path.join(dir, file)); }
      out = { url: `/uploads/${file}`, pale, score };
    }
  } catch { return null; } // photo illisible ou absente : on passe à la suivante
  memo.set(url, out); return out;
}

async function build(dir) {
  const [cats, items] = await Promise.all([Category.find().select('parent').lean(), Product.find({ active: true, 'photos.0': { $exists: true } }).select('name slug category photos featured').sort({ _id: 1 }).lean()]);
  const parent = new Map(cats.map((c) => [String(c._id), c.parent && String(c.parent)])), top = (id) => { let k = String(id); for (let i = 0; i < 6 && parent.get(k); i++) k = parent.get(k); return k; };
  const pick = (p, c) => ({ name: p.name, slug: p.slug, url: c.url }), out = [];
  for (const p of items.filter((x) => x.featured).slice(0, 12)) { const c = await cut(dir, p.photos[0]); if (c) out.push(pick(p, c)); if (out.length === 4) return out; }
  const groups = new Map(); for (const p of items) { const k = top(p.category); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); }
  const best = [];
  for (const g of [...groups.values()].sort((a, b) => b.length - a.length).slice(0, 7)) {
    let win = null; for (const p of g.slice(0, 8)) { const c = await cut(dir, p.photos[0]); if (c && c.pale < 0.15 && !out.some((o) => o.url === c.url) && (!win || c.score > win.score)) win = { ...pick(p, c), score: c.score }; }
    if (win) best.push(win);
  }
  return [...out, ...best.sort((a, b) => b.score - a.score).map(({ score, ...x }) => x)].slice(0, 4);
}
let last = { at: 0, run: null };
/** Au plus quatre produits détourés. Le choix est revu au plus une fois par minute. */
export function bannerItems(dir) {
  if (!last.run || Date.now() - last.at > 60000) last = { at: Date.now(), run: build(dir).catch((e) => { last = { at: 0, run: null }; throw e; }) };
  return last.run;
}
