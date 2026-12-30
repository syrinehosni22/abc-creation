// Fond de l'éditeur : la vraie photo du produit, avec la zone d'impression posée dessus.
// Le cadre vient de l'administration s'il y a été réglé, sinon il est cherché sur la photo : la plus grande surface unie du produit au bon format.
// Sans photo, l'illustration habituelle sert de fond. Les mesures sont sur un carré de 400.
import { areaOf, artUrl, surfaceOf } from './art.js';
import { asset, loadImage } from './api.js';

/** Photos vierges fournies avec le site. area : centre x, y, largeur et hauteur maximales du visuel en %, rotation, inclinaison. */
export const BLANKS = [
  { url: '/modeles/gourde.webp', label: 'Gourde, bouchon bambou', art: 'bottle', area: [50, 58, 21, 46] }, { url: '/modeles/mug.webp', label: 'Mug', art: 'mug', area: [35, 54, 46, 50] },
  { url: '/modeles/stylo.webp', label: 'Stylo métal', art: 'pen', area: [39, 55, 32, 6, -29] }, { url: '/modeles/carnet.webp', label: 'Carnet à élastique', art: 'notebook', area: [42.7, 44.4, 33, 46, -19, 14] },
  { url: '/modeles/batterie.webp', label: 'Batterie à écran', art: 'powerbank', area: [44, 56, 27, 46, 19, 19] }, { url: '/modeles/ecouteurs.webp', label: 'Écouteurs', art: 'earbuds', area: [53, 33, 36, 18, -14, 4] },
  { url: '/modeles/coffret.webp', label: 'Coffret carnet, stylo, batterie, écouteurs', art: 'giftset', zones: [['face', 'Carnet', 9, 12, 22.5, 47, 19], ['stylo', 'Stylo', 5, 0.7, 57.1, 34, 22, -90], ['batterie', 'Batterie', 5, 7, 73.2, 40.5, 13], ['ecouteurs', 'Écouteurs', 4, 2, 70.5, 67, 15]] },
  { url: '/modeles/trophee.webp', label: 'Trophée en cristal, socle noir', art: 'trophy', zones: [['face', 'Cristal', 9, 10, 50, 44.6, 38], ['socle', 'Socle', 13, 0.75, 50, 89, 64]] },
  { url: '/modeles/porte-cles-ecrin.webp', label: 'Porte-clés en écrin', art: 'keyring', zones: [['face', 'Plaque', 3, 1.4, 49.5, 48.3, 20], ['laniere', 'Lanière', 2.5, 1.3, 71, 48.3, 16]] },
  { url: '/modeles/coffret-parfum.webp', label: 'Coffret diffuseur et bougie', art: 'giftset', zones: [['face', 'Flacon', 5, 3.2, 32.7, 52.9, 18], ['bougie', 'Bougie', 4.5, 3.5, 64, 52.3, 16]] },
].map((b) => (b.zones ? { ...b, zones: b.zones.map(([key, label, widthCm, heightCm, x, y, w, rot = 0]) => ({ key, label, widthCm, heightCm, area: { x, y, w, rot } })) } : b));
const N = 160, cache = new Map();
/** Calcule une seule fois ; en cas d'erreur, un nouvel essai reste possible. */
const once = (key, make) => { if (!cache.has(key)) cache.set(key, make().catch((e) => { cache.delete(key); throw e; })); return cache.get(key); };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(String(h).slice(i, i + 2), 16) || 0);

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) }), pen = (c) => c.getContext('2d', { willReadFrequently: true });
const lum = (r, g, b) => (r * 299 + g * 587 + b * 114) / 1000;
/** Pose l'image dans un carré de n points et sépare l'objet du fond clair relié aux bords. */
function lift(img, n, floor = 232) {
  const s = n / Math.max(img.width, img.height), box = { x: (n - img.width * s) / 2, y: (n - img.height * s) / 2, w: img.width * s, h: img.height * s }, x = pen(canvas(n, n));
  x.fillStyle = '#fff'; x.fillRect(0, 0, n, n); x.drawImage(img, box.x, box.y, box.w, box.h);
  const d = x.getImageData(0, 0, n, n).data, mask = new Uint8Array(n * n).fill(1), todo = [], pale = (i) => { const a = Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]), b = Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); return a > floor && b - a < 14; };
  const push = (i) => { if (mask[i] && pale(i)) { mask[i] = 0; todo.push(i); } };
  for (let i = 0; i < n; i++) { push(i); push((n - 1) * n + i); push(i * n); push(i * n + n - 1); }
  while (todo.length) { const i = todo.pop(), X = i % n; if (X) push(i - 1); if (X < n - 1) push(i + 1); if (i >= n) push(i - n); if (i < n * (n - 1)) push(i + n); }
  return { d, mask, box };
}
/** Objet prêt à recevoir un cadre d'impression. */
function analyse(img, flat) {
  const { d, mask, box } = lift(img, N), f = N / 400; let n = 0, x0 = N, x1 = 0, y0 = N, y1 = 0;
  for (let i = 0; i < N * N; i++) if (mask[i]) { n++; const X = i % N, Y = (i / N) | 0; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
  if (flat && n && x1 - x0 > (y1 - y0) * 2) { // corps blanc sur fond blanc : le contour manquant est rétabli entre le haut et le bas habituels
    const hi = [], lo = []; for (let X = x0; X <= x1; X++) { let a = -1, b = -1; for (let Y = y0; Y <= y1; Y++) if (mask[Y * N + X]) { if (a < 0) a = Y; b = Y; } if (a >= 0) { hi.push(a); lo.push(b); } }
    hi.sort((a, b) => a - b); lo.sort((a, b) => a - b); const a = hi[hi.length >> 1], b = lo[lo.length >> 1], pad = Math.round((x1 - x0) * 0.08); for (let X = x0 + pad; X <= x1 - pad; X++) for (let Y = a; Y <= b; Y++) if (!mask[Y * N + X]) { mask[Y * N + X] = 1; n++; }
  }
  return { img, d, mask, n, box: { x: box.x / f, y: box.y / f, w: box.w / f, h: box.h / f }, edge: { x: x0 / f, y: y0 / f, w: (x1 - x0 + 1) / f, h: (y1 - y0 + 1) / f } };
}

/** Articles semblables alignés sur une même photo (six stylos, trois carnets…). Une photo d'un seul article donne une seule pièce. */
const M = 400;
/** Rétrécit la zone de r points : ce qui relie deux articles (cordon, ombre, contact) disparaît. */
function erode(mask, r) {
  const a = new Uint8Array(M * M), b = new Uint8Array(M * M);
  for (let y = 0; y < M; y++) for (let x = 0, run = 0; x < M; x++) { run = mask[y * M + x] ? run + 1 : 0; if (run > 2 * r) a[y * M + x - r] = 1; }
  for (let x = 0; x < M; x++) for (let y = 0, run = 0; y < M; y++) { run = a[y * M + x] ? run + 1 : 0; if (run > 2 * r) b[(y - r) * M + x] = 1; }
  return b;
}
/** Rend à chaque article les points de son contour perdus en rétrécissant. */
function regrow(tag, mask, list, r) {
  const near = new Map(list.map((p) => [p.id, p])); let q = []; for (let i = 0; i < M * M; i++) if (tag[i]) { if (near.has(tag[i])) q.push(i); else tag[i] = 0; }
  for (let k = 0; k < r * 2 + 2; k++) { const n = []; for (const i of q) { const X = i % M; for (const j of [X ? i - 1 : -1, X < M - 1 ? i + 1 : -1, i - M, i + M]) if (j >= 0 && j < M * M && mask[j] && !tag[j]) { tag[j] = tag[i]; n.push(j); } } q = n; }
  for (const p of list) Object.assign(p, { n: 0, x0: M, x1: 0, y0: M, y1: 0 });
  for (let i = 0; i < M * M; i++) { const p = near.get(tag[i]); if (p) { const X = i % M, Y = (i / M) | 0; p.n++; p.x0 = Math.min(p.x0, X); p.x1 = Math.max(p.x1, X); p.y0 = Math.min(p.y0, Y); p.y1 = Math.max(p.y1, Y); } }
}
function pieces(img) {
  let one = null;
  for (const [floor, r] of [[232, 0], [214, 0], [196, 0], [232, 2], [232, 4], [214, 6]]) { // plus strict si une ombre ou un cordon relie les articles
    const { d, mask: full, box } = lift(img, M, floor), mask = r ? erode(full, r) : full, tag = new Int32Array(M * M), all = []; if (one === null) one = { d, mask, box };
    for (let s = 0; s < M * M; s++) if (mask[s] && !tag[s]) {
      const id = all.length + 1, q = [s], p = { id, n: 0, x0: M, x1: 0, y0: M, y1: 0 }; tag[s] = id;
      while (q.length) { const i = q.pop(), X = i % M, Y = (i / M) | 0; p.n++; p.x0 = Math.min(p.x0, X); p.x1 = Math.max(p.x1, X); p.y0 = Math.min(p.y0, Y); p.y1 = Math.max(p.y1, Y); for (const j of [X ? i - 1 : -1, X < M - 1 ? i + 1 : -1, i - M, i + M]) if (j >= 0 && j < M * M && mask[j] && !tag[j]) { tag[j] = id; q.push(j); } }
      all.push(p);
    }
    const top = Math.max(0, ...all.map((p) => p.n)), w = (p) => p.x1 - p.x0 + 1, h = (p) => p.y1 - p.y0 + 1, big = all.filter((p) => p.n > top * 0.4), mid = [...big].sort((a, b) => h(a) - h(b))[big.length >> 1];
    const same = big.filter((p) => Math.abs(h(p) - h(mid)) < h(mid) * 0.22 && Math.abs(w(p) - w(mid)) < w(mid) * 0.6);
    if (same.length < 2 || same.length < big.length * 0.7) continue;
    if (r) { // séparés de force : seulement des articles entiers, côte à côte
      const on = one.mask.reduce((s, v) => s + v, 0), tall = Math.max(...same.map(h)), row = [...same].sort((a, b) => a.x0 - b.x0); let top0 = M, low = 0; for (let i = 0; i < M * M; i++) if (one.mask[i]) { const Y = (i / M) | 0; top0 = Math.min(top0, Y); low = Math.max(low, Y); }
      if (tall < (low - top0) * 0.7 || same.reduce((s, p) => s + p.n, 0) < on * 0.5 || row.some((p, i) => i && p.x0 < row[i - 1].x1 - w(p) * 0.35)) continue;
      regrow(tag, full, same, r);
    }
    return { d, tag, box, mask: full, list: same };
  }
  const tag = Int32Array.from(one.mask), on = []; for (let i = 0; i < M * M; i++) if (tag[i]) on.push(i); if (!on.length) return { ...one, tag, list: [] };
  const X = on.map((i) => i % M), min = (l) => l.reduce((a, b) => Math.min(a, b)), max = (l) => l.reduce((a, b) => Math.max(a, b));
  return { ...one, tag, list: [{ id: 1, n: on.length, x0: min(X), x1: max(X), y0: (on[0] / M) | 0, y1: (on.at(-1) / M) | 0, alone: true }] };
}
const split = (src) => once(`p|${src}`, async () => { const img = await loadImage(asset(src)); return { img, ...pieces(img) }; });

const hue = (r, g, b) => { const a = Math.max(r, g, b), c = a - Math.min(r, g, b); return c ? ((a === r ? (g - b) / c : a === g ? 2 + (b - r) / c : 4 + (r - g) / c) * 60 + 360) % 360 : 0; };
/** Ressemblance d'un point avec une couleur, de 0 à 1 : par la teinte pour une couleur vive, par la clarté pour noir, gris et blanc. */
function like(r, g, b, t) {
  const c = Math.max(r, g, b) - Math.min(r, g, b), l = Math.abs(lum(r, g, b) - t.l); if (t.c < 34) return c < 40 && l < 60 ? 1 - l / 90 : 0;
  if (c < 34) return 0; const dh = Math.abs(((hue(r, g, b) - t.h + 540) % 360) - 180); return dh < 26 && l < 100 ? 1 - dh / 60 - l / 260 : 0;
}
const target = (hex) => { const v = rgb(hex); return { v, l: lum(...v), c: Math.max(...v) - Math.min(...v), h: hue(...v) }; };
const NATURAL = /standard|choix|bois|bambou|transparent|li[eè]ge|kraft|paille|naturel/i;
/** Accent de couleur d'un article (clip, bague) et clarté moyenne, pour distinguer des stylos blancs entre eux. */
function accent(s, q) {
  let X = 0, Y = 0, k = 0, l = 0; for (let y = q.y0; y <= q.y1; y++) for (let x = q.x0; x <= q.x1; x++) { const i = y * M + x; if (s.tag[i] !== q.id) continue; const [r, g, b] = [s.d[i * 4], s.d[i * 4 + 1], s.d[i * 4 + 2]], c = Math.max(r, g, b) - Math.min(r, g, b); l += lum(r, g, b); if (c > 60 || (c > 20 && lum(r, g, b) < 70)) { const t = (hue(r, g, b) * Math.PI) / 180; X += Math.cos(t) * c; Y += Math.sin(t) * c; k++; } }
  return { share: k / q.n, h: ((Math.atan2(Y, X) * 180) / Math.PI + 360) % 360, l: l / q.n };
}
/** Part d'un article qui ressemble à une couleur. */
function looks(s, q, t) { let sum = 0; for (let y = q.y0; y <= q.y1; y++) for (let x = q.x0; x <= q.x1; x++) { const i = y * M + x; if (s.tag[i] === q.id) sum += like(s.d[i * 4], s.d[i * 4 + 1], s.d[i * 4 + 2], t); } return sum / q.n; }
/** Dans un groupe d'articles semblables, le plus proche de la couleur demandée quand aucun ne lui ressemble franchement. */
function closest(found, t) {
  const group = found.filter((x) => !x.q.alone).map((x) => ({ x, a: accent(x.s, x.q) })); if (!group.length) return null;
  if (t.c >= 34) { const l = group.filter((g) => g.a.share > 0.02).map((g) => ({ x: g.x, gap: Math.abs(((g.a.h - t.h + 540) % 360) - 180) })).sort((a, b) => a.gap - b.gap); return l[0]?.gap < 62 ? l[0].x : null; }
  const plain = group.filter((g) => g.a.share < 0.03), l = plain.sort((a, b) => Math.abs(a.a.l - t.l) - Math.abs(b.a.l - t.l)); return l.length && Math.abs(l[0].a.l - t.l) < 75 ? l[0].x : null;
}

/** Repeint la matière principale d'un article dans une autre couleur. Les ombres, les reflets et la texture sont gardés ; le métal, le bois et les écrans d'une autre teinte ne changent pas.
 *  Rend false si l'article n'a pas de matière dominante, ou s'il est blanc sur fond blanc : le résultat serait faux. */
const ramp = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));
function repaint(c, inside, t, box, pale) {
  const x = pen(c), im = x.getImageData(0, 0, c.width, c.height), d = im.data, W = c.width, H = c.height, step = Math.max(1, Math.round(Math.sqrt((W * H) / 60000))), bins = new Map(); let all = 0;
  for (let Y = 0; Y < H; Y += step) for (let X = 0; X < W; X += step) { if (!inside(X, Y)) continue; const i = (Y * W + X) * 4, r = d[i], g = d[i + 1], b = d[i + 2], ch = Math.max(r, g, b) - Math.min(r, g, b), l = lum(r, g, b), k = ch < 30 ? (l < 105 ? 'dark' : l < 200 ? 'mid' : 'light') : Math.round(hue(r, g, b) / 30) % 12, o = bins.get(k) || []; o.push([l, hue(r, g, b), ch]); bins.set(k, o); all++; }
  if (!all) return false; const [kind, list] = [...bins].sort((a, b) => b[1].length - a[1].length)[0]; if (list.length < all * 0.34) return false;
  const ls = list.map((v) => v[0]).sort((a, b) => a - b), at = (q) => ls[Math.min(ls.length - 1, Math.floor(ls.length * q))], mid = at(0.5), ref = at(0.6), low = at(0.03), flat = typeof kind === 'string'; if (flat && mid > 224 && !pale) return false;
  const hu = flat ? 0 : (() => { let X = 0, Y = 0; for (const [, h] of list) { X += Math.cos((h * Math.PI) / 180); Y += Math.sin((h * Math.PI) / 180); } return ((Math.atan2(Y, X) * 180) / Math.PI + 360) % 360; })();
  const w = new Float32Array(W * H);
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) { if (!inside(X, Y)) continue; const n = Y * W + X, i = n * 4, r = d[i], g = d[i + 1], b = d[i + 2], ch = Math.max(r, g, b) - Math.min(r, g, b), l = lum(r, g, b);
    w[n] = inside(X, Y) * (flat ? (1 - (kind === 'dark' ? ramp(ch, 34, 62) : ramp(ch, 22, 46))) * (kind === 'dark' ? 1 - ramp(l, Math.max(95, mid + 52), Math.max(150, mid + 110)) : kind === 'mid' ? 1 - ramp(Math.abs(l - mid), 55, 95) : ramp(l, mid - 105, mid - 50)) : (1 - ramp(Math.abs(((hue(r, g, b) - hu + 540) % 360) - 180), 20, 42)) * ramp(ch, 12, 34) || 0); if (!flat && mid < 120 && l < 80) w[n] = Math.max(w[n], inside(X, Y) * (1 - ramp(l, 48, 78)) * (1 - ramp(ch, 40, 60))); }
  if (box) for (let i = 0; i < w.length; i++) if (w[i]) w[i] *= ramp(lum(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]), box[0], box[1]); // coffret : le fond noir de la boîte reste noir
  for (let Y = 1; Y < H - 1; Y++) for (let X = 1; X < W - 1; X++) { const n = Y * W + X, m = (w[n] * 2 + w[n - 1] + w[n + 1] + w[n - W] + w[n + W]) / 6; if (m < 0.02) continue; const i = n * 4, l = lum(d[i], d[i + 1], d[i + 2]);
    const f = kind === 'dark' ? (l <= ref ? 0.5 + 0.5 * ramp(l, low * 0.6, ref) : 1 + (l - ref) / 190) : kind === 'light' ? 1 - Math.max(-0.12, (ref - l) / ref) * (pale ? 2.4 : 1.5) : l / ref; // un noir mat garde son modelé une fois éclairci
    for (let k = 0; k < 3; k++) { const v = Math.max(18, Math.min(232, t.v[k])), o = f <= 1 ? v * Math.max(0.12, f) : v + (255 - v) * Math.min(0.8, (f - 1) * 0.7); d[i + k] = d[i + k] * (1 - m) + o * m; } }
  x.putImageData(im, 0, 0); return true;
}

/** Moyenne d'un masque sur un carré de rayon r. */
function blur(m, r) {
  const a = new Float32Array(M * M), b = new Float32Array(M * M), n = 2 * r + 1, at = (v) => Math.max(0, Math.min(M - 1, v));
  for (let y = 0; y < M; y++) { let t = 0; for (let x = -r; x <= r; x++) t += m[y * M + at(x)]; for (let x = 0; x < M; x++) { a[y * M + x] = t / n; t += m[y * M + at(x + r + 1)] - m[y * M + at(x - r)]; } }
  for (let x = 0; x < M; x++) { let t = 0; for (let y = -r; y <= r; y++) t += a[at(y) * M + x]; for (let y = 0; y < M; y++) { b[y * M + x] = t / n; t += a[at(y + r + 1) * M + x] - a[at(y - r) * M + x]; } }
  return b;
}
/** Masque lissé, lu entre les points : les bords repeints restent nets et réguliers. */
function smooth(mask, tight) {
  let m = mask; for (let k = 0; k < 2; k++) m = blur(m, 2).map((v) => (v > 0.5 ? 1 : 0)); let gap = 0, on = 0; for (let i = 0; i < M * M; i++) { on += m[i]; if (!!m[i] !== !!mask[i]) gap++; }
  const soft = blur(m, 1).map((v) => (tight ? ramp(v, 0.45, 1) : ramp(v, 0.25, 0.85))), g = (a, b) => (a >= 0 && b >= 0 && a < M && b < M ? soft[b * M + a] : 0);
  return { rough: gap / Math.max(1, on), at: (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y; return (g(X, Y) * (1 - u) + g(X + 1, Y) * u) * (1 - v) + (g(X, Y + 1) * (1 - u) + g(X + 1, Y + 1) * u) * v; } };
}
/** Contour d'un article blanc sur fond blanc : seuil le plus strict qui dégage le fond en gardant un contour régulier. null si la photo ne le permet pas. */
function paleShape(img, art) {
  for (const floor of [253, 251, 249, 246, 243, 239, 235]) {
    const { d, mask, box } = lift(img, M, floor); let rim = 0, out = 0, bg = 0, sum = 0; const x0 = Math.ceil(box.x), x1 = Math.floor(box.x + box.w) - 1, y0 = Math.ceil(box.y), y1 = Math.floor(box.y + box.h) - 1;
    for (let x = x0; x <= x1; x++) for (const y of [y0 + 1, y1 - 1]) { rim++; if (!mask[y * M + x]) out++; } for (let y = y0; y <= y1; y++) for (const x of [x0 + 1, x1 - 1]) { rim++; if (!mask[y * M + x]) out++; }
    let a0 = M, a1 = 0, b0 = M, b1 = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * M + x; if (!mask[i]) { bg++; sum += lum(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); } else { a0 = Math.min(a0, x); a1 = Math.max(a1, x); b0 = Math.min(b0, y); b1 = Math.max(b1, y); } }
    if (out < rim * 0.88 || bg < box.w * box.h * 0.1) continue; if (bg > box.w * box.h * 0.93) return null;
    // trou de l'anse ou de l'anneau : teinte du fond, enfermée, hors du corps de l'article
    const back = sum / bg, seen = new Uint8Array(M * M), tall = []; for (let x = a0; x <= a1; x++) { let n = 0; for (let y = b0; y <= b1; y++) n += mask[y * M + x]; tall.push(n); } const most = Math.max(...tall), body = tall.map((n, k) => (n > most * 0.86 ? k + a0 : -1)).filter((v) => v >= 0), l = body[0], r = body.at(-1);
    const pure = (i) => mask[i] && !seen[i] && Math.abs(lum(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) - back) < (art === 'keyring' ? 8 : 4);
    for (let p = 0; p < M * M; p++) { if (!pure(p)) continue; const q = [p], all = [p]; seen[p] = 1; let cx = 0, cy = 0; while (q.length) { const i = q.pop(); cx += i % M; cy += (i / M) | 0; for (const k of [i - 1, i + 1, i - M, i + M]) if (k >= 0 && k < M * M && pure(k)) { seen[k] = 1; q.push(k); all.push(k); } }
      cx /= all.length; cy /= all.length; if (all.length > M * M * 0.002 && (['mug', 'tumbler', 'bottle'].includes(art) ? cx < l || cx > r : art === 'keyring' ? cy < b0 + (b1 - b0) * 0.45 : false)) for (const i of all) mask[i] = 0; }
    const s = smooth(mask); if (s.rough < 0.012) return s.at;
  }
  return null;
}
/** Photos impossibles à repeindre proprement : la vraie photo est gardée, avec une note sur la couleur. */
const KEEP = new Set(['E24105', 'NEWTON_PEND', 'N23058', 'AB0010', '19219', 'J-2015', 'J-2016', 'YOYO009', 'S24708', 'MU204_16GB', 'MU204_32GB', 'GSX', 'S24310', 'E15581S', 'XRL002', 'SS6512PC', '8020AV', 'ROLLUP', 'MC19_BC', 'MC19_CC', 'MC24_TL', '7M1A', 'SAC_MAR', 'BR01', 'S10W', 'AE0284', 'PA1489W']);
const CLOTHES = ['tee', 'polo', 'hoodie', 'vest', 'cap'];
/** Vêtement porté : reteinter changerait aussi le reste de la tenue, la vraie photo est gardée. */
function worn(s, q) { let n = 0; for (let y = q.y0; y <= q.y1; y++) for (let x = q.x0; x <= q.x1; x++) { const i = y * M + x; if (s.tag[i] !== q.id) continue; const [r, g, b] = [s.d[i * 4], s.d[i * 4 + 1], s.d[i * 4 + 2]], h = hue(r, g, b), c = Math.max(r, g, b) - Math.min(r, g, b); if (h > 6 && h < 36 && c > 26 && c < 120 && lum(r, g, b) > 80) n++; } return n > q.n * 0.03; }
/** Un seul article, dans la couleur demandée : pris sur la photo qui la montre, sinon reteinté. Un article long et étroit est couché pour écrire dans le sens de lecture. */
export const single = (p, hex, only) => { const z = p.zones?.[0], wide = z?.widthCm ? z.widthCm / z.heightCm > 2.5 : p.art === 'pen', flat = wide && p.art !== 'giftset', own = p.variants?.find((v) => v.hex === hex && v.photo && p.photos.includes(v.photo))?.photo; return once(`s|${only || (p.photos || []).join()}|${own || ''}|${p.blank || ''}|${KEEP.has(p.reference)}|${hex}|${flat}|${(p.variants || []).map((v) => v.hex).join()}`, async () => {
  const photos = only ? [only] : own ? [own] : p.photos || [], t = target(hex), found = []; let first = null;
  for (const src of photos) {
    const s = await split(src).catch(() => null); if (!s?.list.length) continue; first ||= { src, s };
    for (const q of s.list) found.push({ src, s, q, score: looks(s, q, t) });
  }
  const colors = new Map((p.variants || []).map((v) => [v.hex, v.color])), top = (list) => list.reduce((a, b) => (b.score > a.score + 0.04 ? b : a)), wish = colors.size > 0 && !colors.has(hex), best = found.length ? top(found) : null, free = () => { const taken = new Set(); for (const h2 of colors.keys()) if (h2 !== hex) { const x = top(found.map((y) => ({ ...y, score: looks(y.s, y.q, target(h2)) }))); if (x.score > 0.22) taken.add(x.q); } return found.filter((x) => !taken.has(x.q)); }; // un article déjà pris par une autre couleur n'est pas proposé deux fois
  let pick = own && best ? best : best?.score > (wish ? 0.5 : 0.22) ? best : !wish && found.some((x) => !x.q.alone) ? closest(free(), t) : null, plain = false; const seen = !!pick;
  // aucune photo de cette couleur : la photo vierge de l'article, si elle existe, est repeinte
  if (!seen && !only && p.blank) { const s = await split(p.blank).catch(() => null); if (s?.list.length) { pick = { src: p.blank, s, q: s.list[0] }; plain = true; } }
  if (!pick && !first) return null;
  const natural = NATURAL.test(colors.get(hex) || ''), other = !seen && (plain || wish || colors.size > 1) && !natural;
  // l'article dans sa couleur d'origine sert de base ; si c'est une photo d'ambiance ou portée, une photo de l'article seul est préférée
  const scenic = (x) => x.q.alone && x.q.n > x.s.box.w * x.s.box.h * 0.9, usual = found.find((x) => x.src === first?.src); let base0 = usual, moved = false;
  if (!pick && wish && found.length) { const own0 = p.variants[0]?.hex, near0 = own0 && !NATURAL.test(p.variants[0].color) ? top(found.map((x) => ({ x, score: looks(x.s, x.q, target(own0)) }))) : null; if (near0?.score > 0.22) base0 = near0.x; const bad = (x) => scenic(x) || (CLOTHES.includes(p.art) && worn(x.s, x.q)); if (bad(base0)) { const better = found.find((x) => !bad(x)); if (better) { base0 = better; moved = true; } } }
  const { src, s, q } = pick || base0, k = Math.max(s.img.width, s.img.height) / M, pad = 3, w = q.x1 - q.x0 + 1 + pad * 2, h = q.y1 - q.y0 + 1 + pad * 2, c = canvas(w * k, h * k), x = pen(c);
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(s.img, (s.box.x - q.x0 + pad) * k, (s.box.y - q.y0 + pad) * k, s.box.w * k, s.box.h * k);
  const near = (X, Y) => X >= 0 && Y >= 0 && X < M && Y < M && s.tag[Y * M + X] === q.id, gx = (X) => Math.floor(X / k) + q.x0 - pad, gy = (Y) => Math.floor(Y / k) + q.y0 - pad;
  if (!q.alone) {
    const im = x.getImageData(0, 0, c.width, c.height), d = im.data;
    // à effacer : ce qui appartient au voisin ou au cordon ; le fond clair reste, un article blanc garde ainsi ses contours
    const alien = (X, Y) => X >= 0 && Y >= 0 && X < M && Y < M && s.mask[Y * M + X] && s.tag[Y * M + X] !== q.id, stray = (X, Y) => alien(X, Y) || ((alien(X - 1, Y) || alien(X + 1, Y)) && !near(X - 1, Y) && !near(X + 1, Y));
    for (let Y = 0; Y < c.height; Y++) for (let X = 0; X < c.width; X++) if (!near(gx(X), gy(Y)) && stray(gx(X), gy(Y))) { const i = (Y * c.width + X) * 4; d[i] = d[i + 1] = d[i + 2] = 255; }
    x.putImageData(im, 0, 0);
  }
  const lay = (src) => { if (!(flat && h > w * 1.6)) return src; const o = canvas(src.height, src.width), y = pen(o); y.translate(0, src.width); y.rotate(-Math.PI / 2); y.drawImage(src, 0, 0); return o; };
  let base = null; if (other) { const o = canvas(c.width, c.height); pen(o).drawImage(c, 0, 0); base = analyse(lay(o), flat); }
  const sm = other ? smooth(Uint8Array.from(s.tag, (v) => (v === q.id ? 1 : 0)), true) : null, shape = (X, Y) => (near(gx(X), gy(Y)) ? sm.at((X + 0.5) / k + q.x0 - pad - 0.5, (Y + 0.5) / k + q.y0 - pad - 0.5) : 0);
  const able = other && !KEEP.has(p.reference) && (p.art !== 'giftset' || plain || wish) && !(CLOTHES.includes(p.art) && worn(s, q)), white = () => { const f = q.alone && p.art !== 'mug' && paleShape(s.img, p.art); return !!f && repaint(c, (X, Y) => f((X + 0.5) / k + q.x0 - pad - 0.5, (Y + 0.5) / k + q.y0 - pad - 0.5), t, false, true); };
  const tint = other && (looks(s, q, t) > 0.6 || (able && !(q.alone && q.n > s.box.w * s.box.h * 0.9) && repaint(c, shape, t, p.art === 'giftset' && (plain ? [14, 28] : [5, 13]))) || (able && white()));
  const out = analyse(lay(c), flat); // repeint, l'article garde la même forme et le même cadre que sa photo d'origine
  return { src, moved, tint, other: other && !tint, long: flat && Math.max(w, h) > Math.min(w, h) * 3.2, key: `${src}|${q.id}|${tint ? '' : hex}`, ...out, ...(base && { mask: base.mask, n: base.n, edge: base.edge, base }) };
}); };

/** Cherche le plus grand cadre de ce format posé sur le produit, de préférence sur la couleur choisie. Un format très allongé (stylo) peut aussi être tourné. */
function find(p, ratio, want) {
  const thin = ratio > 2.5 || ratio < 0.4, turns = thin ? [0, -15, 15, -30, 30, -45, 45, -60, 60, -75, 75, -90] : [0], W = N + 1; let best = null;
  for (const rot of turns) {
    const turn = !rot ? 1 : rot === -90 ? 0.92 : 0.74; // droit de préférence, puis à la verticale ; en biais seulement si le produit l’est
    const t = (rot * Math.PI) / 180, co = Math.cos(t), si = Math.sin(t), m = new Float64Array(W * W), l = new Float64Array(W * W), q = new Float64Array(W * W), t2 = new Float64Array(W * W), g = new Float64Array(W * W), h = N / 2;
    for (let y = 0; y < N; y++) for (let x = 0, a = 0, b = 0, c = 0, e = 0, r = 0; x < N; x++) {
      const X = Math.round(h + (x - h) * co - (y - h) * si), Y = Math.round(h + (x - h) * si + (y - h) * co), i = Y * N + X;
      if (X >= 0 && Y >= 0 && X < N && Y < N && p.mask[i]) { const v = (p.d[i * 4] * 299 + p.d[i * 4 + 1] * 587 + p.d[i * 4 + 2] * 114) / 1000; a++; b += v; c += v * v; r += p.rim[i]; if (Math.hypot(p.d[i * 4] - want[0], p.d[i * 4 + 1] - want[1], p.d[i * 4 + 2] - want[2]) < 80) e++; }
      const o = (y + 1) * W + x + 1; m[o] = m[o - W] + a; l[o] = l[o - W] + b; q[o] = q[o - W] + c; t2[o] = t2[o - W] + e; g[o] = g[o - W] + r;
    }
    const sum = (s, x, y, w, k) => s[(y + k) * W + x + w] - s[y * W + x + w] - s[(y + k) * W + x] + s[y * W + x];
    for (let big = N * 0.94; big > 9; big *= 0.93) {
      const w = Math.max(2, Math.round(ratio >= 1 ? big : big * ratio)), k = Math.max(2, Math.round(ratio >= 1 ? big / ratio : big)); if (best && (big / N) * turn * 1.12 < best.score) break; // plus petit : ne peut plus gagner
      for (let y = 0; y + k <= N; y += 2) for (let x = 0; x + w <= N; x += 2) {
        const area = w * k, on = sum(m, x, y, w, k); if (on < area * 0.97) continue;
        const avg = sum(l, x, y, w, k) / on, dev = Math.sqrt(Math.max(0, sum(q, x, y, w, k) / on - avg * avg)), cx = x + w / 2, cy = y + k / 2, X = h + (cx - h) * co - (cy - h) * si, Y = h + (cx - h) * si + (cy - h) * co;
        const score = (big / N) * turn * (1 - 0.22 * Math.min(1, Math.hypot(X - h, Y - h) / h)) * (1 - Math.min(0.5, dev / 110)) * (1 - Math.min(0.75, (sum(g, x, y, w, k) / (w + k)) * 0.9)) * (1 + 0.12 * (sum(t2, x, y, w, k) / on));
        if (!best || score > best.score) best = { score, cx: (X * 400) / N, cy: (Y * 400) / N, w: (w * 400) / N, rot };
      }
    }
  }
  return best;
}
const auto = (src, one, zone, hex, p = one.base || one) => once(`${src}|${zone.widthCm}|${zone.heightCm}|${hex}`, async () => {
  const ratio = zone.widthCm / zone.heightCm; if (!p.rim) { p.rim = new Float32Array(N * N); for (let i = N; i < N * N - N; i++) { const l = (j) => lum(p.d[j * 4], p.d[j * 4 + 1], p.d[j * 4 + 2]); p.rim[i] = Math.hypot(l(i + 1) - l(i - 1), l(i + N) - l(i - N)) > 34 ? 1 : 0; } } // contours nets : bord d'un objet, fermoir, logo
  const b = p.n > N * N * 0.94 ? null : find(p, ratio, rgb(hex)); // photo d'ambiance sans fond clair : cadre au centre
  return b ? { cx: b.cx, cy: b.cy, w: b.w * 0.86, rot: b.rot } : { cx: 200, cy: 200, w: ratio >= 1 ? 170 : 170 * ratio, rot: 0 };
});

/** Fond et cadre d'impression d'une zone, sur un carré de 400. Le cadre réglé dans l'administration (en %) passe avant la recherche automatique. */
export async function sceneOf(p, zone, hex) {
  const one = p.photos?.length || p.blank ? await single(p, hex, p.photos?.includes(zone.photo) ? zone.photo : undefined).catch(() => null) : null;
  if (!one) return { real: false, key: `dessin|${zone.key}`, edge: { x: 60, y: 60, w: 280, h: 280 }, img: await loadImage(artUrl(p.art, hex, zone.key)), box: { x: 0, y: 0, w: 400, h: 400 }, a: areaOf(p.art, zone), hex: surfaceOf(p.art, hex) };
  const ratio = zone.widthCm / zone.heightCm, e = one.edge, big = one.n ? Math.min(2.4, 376 / Math.max(e.w, e.h)) : 1, mx = e.x + e.w / 2, my = e.y + e.h / 2, X = (v) => (v - mx) * big + 200, Y = (v) => (v - my) * big + 200;
  const preset = BLANKS.find((b) => b.url === one.src)?.area;
  const put = (r) => ({ cx: X(r.cx), cy: Y(r.cy), w: r.w * big, rot: r.rot }); let r;
  if (preset && (p.photos?.length || !(zone.area?.w > 0)) && zone.key === p.zones[0].key) r = { cx: preset[0] * 4, cy: preset[1] * 4, w: Math.min(preset[2] * 4, preset[3] * 4 * ratio), rot: preset[4] || 0, skew: preset[5] || 0 };
  else if (zone.area?.w > 0 && !one.moved) r = { cx: zone.area.x * 4, cy: zone.area.y * 4, w: zone.area.w * 4, rot: zone.area.rot || 0, skew: zone.area.skew || 0 };
  else if (/^manche/.test(zone.key) && p.zones[0].key !== zone.key) { // manche : à l'échelle de la face, sur le côté du vêtement (la manche gauche est à droite sur la photo)
    const f = await auto(one.key, one, p.zones[0], hex); r = put({ cx: e.x + e.w * (/gauche/.test(zone.key) ? 0.88 : 0.12), cy: e.y + e.h * 0.27, w: (f.w / p.zones[0].widthCm) * zone.widthCm, rot: 0 });
  } else if (['tee', 'polo', 'hoodie'].includes(p.art)) { // vêtement : sur la poitrine, plus étroit s'il est porté
    const worn = e.h > e.w * 1.35; r = put({ cx: e.x + e.w / 2, cy: e.y + e.h * (worn ? 0.46 : 0.5), w: e.w * (worn ? 0.34 : 0.4), rot: 0 });
  } else r = put(await auto(one.key, one, zone, hex));
  const a = { ...r, h: r.w / ratio, k: r.w / zone.widthCm }, sum = [0, 0, 0]; let n = 0; // teinte moyenne sous le visuel : elle décide de la couleur du texte et du cadre
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const t = (a.rot * Math.PI) / 180, u = (a.w * i) / 9, v = (a.h * j) / 9, px = Math.round((((a.cx + u * Math.cos(t) - v * Math.sin(t) - 200) / big + mx) * N) / 400), py = Math.round((((a.cy + u * Math.sin(t) + v * Math.cos(t) - 200) / big + my) * N) / 400); if (px < 0 || py < 0 || px >= N || py >= N) continue; n++; for (let c = 0; c < 3; c++) sum[c] += one.d[(py * N + px) * 4 + c]; }
  return { real: true, key: one.src, tint: one.tint, other: one.other, long: one.long, edge: { x: X(e.x), y: Y(e.y), w: e.w * big, h: e.h * big }, img: one.img, box: { x: X(one.box.x), y: Y(one.box.y), w: one.box.w * big, h: one.box.h * big }, a, hex: `#${sum.map((v) => Math.round(v / Math.max(1, n)).toString(16).padStart(2, '0')).join('')}` };
}
/** Zones visibles ensemble sur une même vue : les objets d'un coffret, mais pas la face et le dos. */
export const together = (z) => !/^(dos|verso|manche|cote|interieur)/.test(z.key);
/** Vue rapprochée du cadre, pour poser son visuel sur un article long et fin. */
export function closeUp(sc) {
  const z = Math.min(3, 350 / sc.a.w); if (!sc.long || z < 1.2) return sc;
  return { ...sc, box: { x: (sc.box.x - sc.a.cx) * z + 200, y: (sc.box.y - sc.a.cy) * z + 200, w: sc.box.w * z, h: sc.box.h * z }, a: { ...sc.a, cx: 200, cy: 200, w: sc.a.w * z, h: sc.a.h * z, k: sc.a.k * z } };
}
/** Vignette d'un seul article. Une à la fois, pour ne pas bloquer la page. */
let turn = Promise.resolve();
export const thumbOf = (p, hex, size = 180) => once(`t|${p.photos?.[0]}|${p.blank || ''}|${(p.variants || []).map((v) => v.photo || '').join()}|${p.slug}|${hex}|${size}`, () => { const run = turn.then(async () => { const o = p.photos?.length || p.blank ? await single(p, hex) : null; if (!o) return p.photos?.length ? asset(p.photos[0]) : artUrl(p.art, hex); const c = canvas(size, size), x = pen(c), k = (size * 0.94) / Math.max(o.edge.w, o.edge.h); x.fillStyle = '#fff'; x.fillRect(0, 0, size, size); x.drawImage(o.img, (o.box.x - o.edge.x - o.edge.w / 2) * k + size / 2, (o.box.y - o.edge.y - o.edge.h / 2) * k + size / 2, o.box.w * k, o.box.h * k); return c.toDataURL('image/jpeg', 0.88); }); turn = run.catch(() => {}); return run; });
/** Image du fond seul, pour l'administration. */
export const pictureOf = (sc) => { const c = canvas(760, 760), x = pen(c), k = 1.9; x.fillStyle = '#fff'; x.fillRect(0, 0, 760, 760); x.drawImage(sc.img, sc.box.x * k, sc.box.y * k, sc.box.w * k, sc.box.h * k); return c.toDataURL('image/jpeg', 0.9); };
