// Géométrie des designs. Toutes les mesures sont en centimètres, x et y donnent le centre de l'objet.
import Konva from 'konva';
import { sceneOf, together } from './scene.js';
import { decorUrl, isLight } from './art.js';
import { chosenDecor } from './domain.js';
import { asset, loadImage } from './api.js';

export const FONTS = ['Poppins', 'Montserrat', 'Oswald', 'Anton', 'Bebas Neue', 'Righteous', 'Playfair Display', 'Lobster', 'Pacifico', 'Dancing Script', 'Caveat', 'Permanent Marker', 'Cairo', 'Tajawal', 'Lalezar', 'Amiri', 'Reem Kufi'];
export const ARABIC = /[\u0600-\u06ff]/;
export const uid = () => Math.random().toString(36).slice(2, 9);
let sheet;
/** Charge les polices nécessaires avant de mesurer ou dessiner un texte. */
export async function loadFonts(els) {
  if (!sheet) sheet = new Promise((ok) => { const l = Object.assign(document.createElement('link'), { rel: 'stylesheet', crossOrigin: 'anonymous', href: `https://fonts.googleapis.com/css2?${FONTS.map((f) => `family=${f.replace(/ /g, '+')}${['Poppins', 'Montserrat', 'Oswald', 'Playfair Display', 'Dancing Script', 'Caveat', 'Cairo', 'Tajawal', 'Amiri', 'Reem Kufi'].includes(f) ? ':wght@400;700' : ''}`).join('&')}&display=swap` }); l.onload = l.onerror = ok; document.head.append(l); setTimeout(ok, 4000); });
  await sheet;
  await Promise.all(els.filter((e) => e.type === 'text').map((e) => document.fonts.load(`${e.bold ? 700 : 400} 40px "${e.font}"`, e.text || 'A').catch(() => 0)));
}
const textAttrs = (e, k) => ({
  text: e.text || ' ', fontFamily: `"${e.font}", sans-serif`, fontSize: e.size * k, fontStyle: `${e.italic ? 'italic ' : ''}${e.bold ? 'bold' : 'normal'}`, fill: e.fill, letterSpacing: ARABIC.test(e.text) ? 0 : (e.spacing || 0) / 100 * e.size * k,
  textDecoration: e.underline ? 'underline' : '', stroke: e.strokeW ? e.stroke : undefined, strokeWidth: (e.strokeW || 0) / 100 * e.size * k, fillAfterStrokeEnabled: true, lineJoin: 'round',
});
const curved = (e) => e.type === 'text' && e.curve && !ARABIC.test(e.text) && !/\n/.test(e.text);
function arc(e, k) {
  const t = new Konva.Text({ ...textAttrs(e, k) }), L = t.getTextWidth() * 1.03, ang = Math.min(5.8, Math.abs(e.curve) / 100 * 5.8), r = L / ang, half = ang / 2, up = e.curve > 0; t.destroy();
  const chord = ang < Math.PI ? 2 * r * Math.sin(half) : 2 * r, sag = r * (1 - Math.cos(half)), fs = e.size * k, w = chord + fs * (up ? 1.2 : 0.6), h = sag + fs * 1.25, cx = w / 2, sx = r * Math.sin(half);
  const base = up ? fs * 0.95 : fs * 0.95, big = ang > Math.PI ? 1 : 0;
  return { w, h, L, data: up ? `M ${cx - sx} ${base + sag} A ${r} ${r} 0 ${big} 1 ${cx + sx} ${base + sag}` : `M ${cx - sx} ${base} A ${r} ${r} 0 ${big} 0 ${cx + sx} ${base}` };
}
/** Largeur et hauteur réelles d'un texte. */
export function fit(e) {
  if (e.type !== 'text') return e;
  const k = 100 / e.size;
  if (curved(e)) { const a = arc(e, k); return { ...e, w: a.w / k, h: a.h / k }; }
  const t = new Konva.Text({ ...textAttrs(e, k), lineHeight: 1.15 }), out = { ...e, w: t.width() / k, h: t.height() / k }; t.destroy(); return out;
}
/** Propriétés Konva d'un objet, partagées par l'éditeur et les aperçus. */
export function nodeOf(e, k, images) {
  const w = e.w * k, h = e.h * k, common = { x: e.x * k, y: e.y * k, offsetX: w / 2, offsetY: h / 2, rotation: e.rot || 0, scaleX: e.flip ? -1 : 1, scaleY: 1 };
  if (e.type !== 'text') return ['Image', { ...common, image: images[e.src], width: w, height: h }];
  if (curved(e)) return ['TextPath', { ...common, ...textAttrs(e, k), data: arc(e, k).data, align: 'center', width: undefined }];
  return ['Text', { ...common, ...textAttrs(e, k), lineHeight: 1.15, width: w + 1, align: e.align || 'center', wrap: 'none' }];
}
const pics = {};
export async function loadPics(els) { await Promise.all(els.filter((e) => e.src && !pics[e.src]).map(async (e) => { try { pics[e.src] = await loadImage(asset(e.src)); } catch { /* image supprimée du serveur */ } })); return { ...pics }; }

/** Gravure et gaufrage : le visuel prend une seule teinte, celle que laisse l'outil dans la matière. */
export function engraveTone(surface) { const [r, g, b] = [1, 3, 5].map((i) => parseInt((surface || '#888888').slice(i, i + 2), 16)); return !isLight(surface) && r * 0.3 + g * 0.59 + b * 0.11 < 120 ? '#d4d5d2' : r - b > 34 ? '#5a3a22' : '#62666d'; }
const cut = new Map();
function engraved(img, tone) {
  const key = `${img.src.length}|${img.src.slice(-80)}|${tone}`; if (cut.has(key)) return cut.get(key);
  const k = Math.min(1, 1200 / Math.max(img.width, img.height)), c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(img.width * k)), height: Math.max(1, Math.round(img.height * k)) }), x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
  const im = x.getImageData(0, 0, c.width, c.height), d = im.data, t = [1, 3, 5].map((i) => parseInt(tone.slice(i, i + 2), 16)); let clear = 0, sum = 0, n = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) clear++; else { sum += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; n++; } }
  const cutout = clear > d.length * 0.0125, pale = cutout && n && sum / n > 200; // logo détouré et clair : c'est sa forme qui est gravée
  for (let i = 0; i < d.length; i += 4) { const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11, a = pale ? 1 : cutout ? Math.max(0.35, 1 - l / 255) : 1 - l / 255; d[i] = t[0]; d[i + 1] = t[1]; d[i + 2] = t[2]; d[i + 3] *= a; }
  x.putImageData(im, 0, 0); cut.set(key, c); return c;
}
/** Objets et images tels qu'ils seront marqués avec cette technique. Le design enregistré garde ses couleurs. */
export function marked(els, images, mono, surface) {
  if (!mono) return [els, images]; const tone = engraveTone(surface), out = { ...images }; for (const e of els) if (e.src && images[e.src]) out[e.src] = engraved(images[e.src], tone);
  return [els.map((e) => (e.type === 'text' ? { ...e, fill: tone, stroke: tone } : e)), out];
}
/** Finitions choisies, prêtes à poser sur la photo (mesures sur un carré de 400). */
export async function trimmings(product, picked, sc) {
  return Promise.all(chosenDecor(product, picked).filter((d) => d.kind !== 'couleur').map(async (d) => { const e = sc.edge, full = d.kind === 'ruban', w = d.area?.w > 0 ? d.area.w * 4 : full ? e.w : Math.min(110, e.w * 0.4), h = full ? w * (e.h / e.w) : w * 0.75, cx = d.area?.w > 0 ? d.area.x * 4 : full ? e.x + e.w / 2 : e.x + e.w - w * 0.42, cy = d.area?.w > 0 ? d.area.y * 4 : full ? e.y + e.h / 2 : e.y + h * 0.36; return { key: d.key, img: await loadImage(decorUrl(d.kind, d.hex, e.w / e.h)), cx, cy, w, h, rot: d.area?.rot || 0 }; }));
}
/** Cadre Konva d'une zone : position, rotation et inclinaison de la surface. */
export const frameOf = (a, s) => ({ x: a.cx * s, y: a.cy * s, rotation: a.rot, skewX: Math.tan(((a.skew || 0) * Math.PI) / 180), offsetX: a.w * s / 2, offsetY: a.h * s / 2 });

/** Image du produit avec tous les visuels visibles sur cette vue et les finitions, pour le panier, la commande et l'atelier. */
export async function snapshot(product, hex, zone, zones, { mono, decor, size = 520 } = {}) {
  const sc = await sceneOf(product, zone, hex), s = size / 400, views = [[zone, sc]];
  if (together(zone)) for (const z of product.zones) if (z.key !== zone.key && zones[z.key]?.length && together(z)) { const o = await sceneOf(product, z, hex); if (o.key === sc.key) views.push([z, o]); }
  const all = views.flatMap(([z]) => zones[z.key] || []); await loadFonts(all); const pictures = await loadPics(all), extra = await trimmings(product, decor, sc);
  const stage = new Konva.Stage({ container: document.createElement('div'), width: size, height: size }), layer = new Konva.Layer(); stage.add(layer);
  layer.add(new Konva.Rect({ width: size, height: size, fill: '#fff' })); layer.add(new Konva.Image({ image: sc.img, x: sc.box.x * s, y: sc.box.y * s, width: sc.box.w * s, height: sc.box.h * s }));
  for (const [z, { a, hex: surface }] of views) {
    const g = new Konva.Group({ ...frameOf(a, s), clipX: 0, clipY: 0, clipWidth: a.w * s, clipHeight: a.h * s }), [els, images] = marked(zones[z.key] || [], pictures, mono, surface);
    for (const e of els) { const [T, p] = nodeOf(e, a.k * s, images); if (T !== 'Image' || p.image) g.add(new Konva[T](p)); }
    layer.add(g);
  }
  for (const d of extra) layer.add(new Konva.Image({ image: d.img, x: d.cx * s, y: d.cy * s, offsetX: d.w * s / 2, offsetY: d.h * s / 2, width: d.w * s, height: d.h * s, rotation: d.rot }));
  layer.draw(); const url = stage.toDataURL({ mimeType: 'image/jpeg', quality: 0.86, pixelRatio: 1 }); stage.destroy(); return { url, seen: views.map(([z]) => z.key) };
}
/** Résolution à la taille imprimée, en points par pouce. */
export const dpi = (e) => (e.type === 'image' && e.pxW ? Math.round(e.pxW / (e.w / 2.54)) : null);

/** Rend transparent le fond uni relié aux bords de l'image. */
export async function removeBackground(src, tolerance = 34) {
  const img = await loadImage(asset(src)), k = Math.min(1, 2400 / Math.max(img.width, img.height)), w = Math.round(img.width * k), h = Math.round(img.height * k), c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, w, h); const d = x.getImageData(0, 0, w, h), p = d.data, seen = new Uint8Array(w * h), stack = [], ref = [p[0], p[1], p[2]];
  const near = (i) => p[i * 4 + 3] < 8 || Math.abs(p[i * 4] - ref[0]) + Math.abs(p[i * 4 + 1] - ref[1]) + Math.abs(p[i * 4 + 2] - ref[2]) < tolerance * 3;
  const push = (i) => { if (!seen[i] && near(i)) { seen[i] = 1; stack.push(i); } };
  for (let i = 0; i < w; i++) { push(i); push((h - 1) * w + i); } for (let j = 0; j < h; j++) { push(j * w); push(j * w + w - 1); }
  let n = 0; while (stack.length) { const i = stack.pop(), X = i % w; p[i * 4 + 3] = 0; n++; if (X) push(i - 1); if (X < w - 1) push(i + 1); if (i >= w) push(i - w); if (i < w * (h - 1)) push(i + w); }
  if (n < w * h * 0.01) throw new Error('Aucun fond uni n’a été trouvé sur les bords de l’image.'); if (n > w * h * 0.985) throw new Error('L’image entière serait effacée. Utilisez une image plus contrastée.');
  x.putImageData(d, 0, 0); return new File([await new Promise((r) => c.toBlob(r, 'image/png'))], 'image.png', { type: 'image/png' });
}
export async function cropImage(src, [l, t, r, b]) {
  const img = await loadImage(asset(src)), w = Math.round(img.width * (1 - (l + r) / 100)), h = Math.round(img.height * (1 - (t + b) / 100)), c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  c.getContext('2d').drawImage(img, -img.width * l / 100, -img.height * t / 100); return new File([await new Promise((ok) => c.toBlob(ok, 'image/png'))], 'image.png', { type: 'image/png' });
}
/** Reporte un design sur un autre produit en gardant sa composition. */
export function transfer(zones, from, to) {
  const out = {};
  for (const [key, els] of Object.entries(zones)) { const a = from.find((z) => z.key === key), b = to.find((z) => z.key === key) || (key === from[0].key && to[0]); if (!a || !b) continue; const k = Math.min(b.widthCm / a.widthCm, b.heightCm / a.heightCm); out[b.key] = [...(out[b.key] || []), ...els.map((e) => ({ ...e, x: e.x / a.widthCm * b.widthCm, y: e.y / a.heightCm * b.heightCm, w: e.w * k, h: e.h * k, ...(e.size && { size: e.size * k }) }))]; }
  return out;
}
