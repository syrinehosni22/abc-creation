// Fond de l'éditeur : la vraie photo du produit, avec la zone d'impression posée dessus.
// Le cadre vient de l'administration s'il y a été réglé, sinon il est cherché sur la photo : la plus grande surface unie du produit au bon format.
// Sans photo, l'illustration habituelle sert de fond. Les mesures sont sur un carré de 400.
import { areaOf, artUrl, surfaceOf } from './art.js';
import { asset, loadImage } from './api.js';

const N = 160, cache = new Map();
const once = (key, make) => { if (!cache.has(key)) cache.set(key, make().catch((e) => { cache.delete(key); throw e; })); return cache.get(key); };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(String(h).slice(i, i + 2), 16) || 0);

/** Réduit la photo et sépare le produit du fond clair relié aux bords. */
const read = (src) => once(src, async () => {
  const img = await loadImage(asset(src)), s = 400 / Math.max(img.width, img.height), box = { x: (400 - img.width * s) / 2, y: (400 - img.height * s) / 2, w: img.width * s, h: img.height * s };
  const c = Object.assign(document.createElement('canvas'), { width: N, height: N }), x = c.getContext('2d', { willReadFrequently: true }), f = N / 400;
  x.fillStyle = '#fff'; x.fillRect(0, 0, N, N); x.drawImage(img, box.x * f, box.y * f, box.w * f, box.h * f);
  const d = x.getImageData(0, 0, N, N).data, mask = new Uint8Array(N * N).fill(1), todo = [], pale = (i) => { const a = Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]), b = Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); return a > 232 && b - a < 14; };
  const push = (i) => { if (mask[i] && pale(i)) { mask[i] = 0; todo.push(i); } };
  for (let i = 0; i < N; i++) { push(i); push((N - 1) * N + i); push(i * N); push(i * N + N - 1); }
  while (todo.length) { const i = todo.pop(), X = i % N; if (X) push(i - 1); if (X < N - 1) push(i + 1); if (i >= N) push(i - N); if (i < N * (N - 1)) push(i + N); }
  let n = 0, x0 = N, x1 = 0, y0 = N, y1 = 0; for (let i = 0; i < N * N; i++) if (mask[i]) { n++; const X = i % N, Y = (i / N) | 0; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
  return { img, box, d, mask, n, edge: { x: x0 / f, y: y0 / f, w: (x1 - x0 + 1) / f, h: (y1 - y0 + 1) / f } };
});

/** Cherche le plus grand cadre de ce format posé sur le produit, de préférence sur la couleur choisie. Un format très allongé (stylo) peut aussi être tourné. */
function find(p, ratio, want) {
  const thin = ratio > 2.5 || ratio < 0.4, turns = thin ? [0, -15, 15, -30, 30, -45, 45, -60, 60, -75, 75, -90] : [0], W = N + 1; let best = null;
  for (const rot of turns) {
    const turn = !rot ? 1 : rot === -90 ? 0.92 : 0.74; // droit de préférence, puis à la verticale ; en biais seulement si le produit l’est
    const t = (rot * Math.PI) / 180, co = Math.cos(t), si = Math.sin(t), m = new Float64Array(W * W), l = new Float64Array(W * W), q = new Float64Array(W * W), t2 = new Float64Array(W * W), h = N / 2;
    for (let y = 0; y < N; y++) for (let x = 0, a = 0, b = 0, c = 0, e = 0; x < N; x++) {
      const X = Math.round(h + (x - h) * co - (y - h) * si), Y = Math.round(h + (x - h) * si + (y - h) * co), i = Y * N + X;
      if (X >= 0 && Y >= 0 && X < N && Y < N && p.mask[i]) { const v = (p.d[i * 4] * 299 + p.d[i * 4 + 1] * 587 + p.d[i * 4 + 2] * 114) / 1000; a++; b += v; c += v * v; if (Math.hypot(p.d[i * 4] - want[0], p.d[i * 4 + 1] - want[1], p.d[i * 4 + 2] - want[2]) < 80) e++; }
      const o = (y + 1) * W + x + 1; m[o] = m[o - W] + a; l[o] = l[o - W] + b; q[o] = q[o - W] + c; t2[o] = t2[o - W] + e;
    }
    const sum = (s, x, y, w, k) => s[(y + k) * W + x + w] - s[y * W + x + w] - s[(y + k) * W + x] + s[y * W + x];
    for (let big = N * 0.94; big > 9; big *= 0.93) {
      const w = Math.max(2, Math.round(ratio >= 1 ? big : big * ratio)), k = Math.max(2, Math.round(ratio >= 1 ? big / ratio : big)); if (best && (big / N) * turn * 1.4 < best.score) break; // plus petit : ne peut plus gagner
      for (let y = 0; y + k <= N; y += 2) for (let x = 0; x + w <= N; x += 2) {
        const area = w * k, on = sum(m, x, y, w, k); if (on < area * 0.97) continue;
        const avg = sum(l, x, y, w, k) / on, dev = Math.sqrt(Math.max(0, sum(q, x, y, w, k) / on - avg * avg)), cx = x + w / 2, cy = y + k / 2, X = h + (cx - h) * co - (cy - h) * si, Y = h + (cx - h) * si + (cy - h) * co;
        const score = (big / N) * turn * (1 - 0.22 * Math.min(1, Math.hypot(X - h, Y - h) / h)) * (1 - Math.min(0.5, dev / 110)) * (1 + 0.4 * (sum(t2, x, y, w, k) / on));
        if (!best || score > best.score) best = { score, cx: (X * 400) / N, cy: (Y * 400) / N, w: (w * 400) / N, rot };
      }
    }
  }
  return best;
}
const auto = (src, p, zone, hex) => once(`${src}|${zone.widthCm}|${zone.heightCm}|${hex}`, async () => {
  const ratio = zone.widthCm / zone.heightCm, b = p.n > N * N * 0.94 ? null : find(p, ratio, rgb(hex)); // photo d'ambiance sans fond clair : cadre au centre
  return b ? { cx: b.cx, cy: b.cy, w: b.w * 0.86, rot: b.rot } : { cx: 200, cy: 200, w: ratio >= 1 ? 170 : 170 * ratio, rot: 0 };
});

/** Photo qui montre le mieux la couleur choisie ; la première si aucune ne se détache. */
async function matching(photos, hex) {
  const want = rgb(hex), all = await Promise.all(photos.map((u) => read(u).then((p) => { let k = 0; for (let i = 0; i < N * N; i++) if (p.mask[i] && Math.hypot(p.d[i * 4] - want[0], p.d[i * 4 + 1] - want[1], p.d[i * 4 + 2] - want[2]) < 75) k++; return { u, share: p.n ? k / p.n : 0 }; }).catch(() => ({ u, share: -1 }))));
  const top = all.reduce((a, b) => (b.share > a.share + 0.12 ? b : a)); return top.share < 0 ? null : top.u;
}
/** Fond et cadre d'impression pour une zone. `pick` : photo choisie par le client. `whole` : photo entière, sans agrandir le produit. */
export async function sceneOf(p, zone, hex, pick, whole) {
  const photos = p.photos || [], own = photos.includes(zone.photo) ? zone.photo : null, src = photos.includes(pick) ? pick : own || (photos.length > 1 ? await matching(photos, hex) : photos[0]);
  const photo = src && (await read(src).catch(() => null));
  if (!photo) return { real: false, src: null, img: await loadImage(artUrl(p.art, hex, zone.key)), box: { x: 0, y: 0, w: 400, h: 400 }, a: areaOf(p.art, zone), hex: surfaceOf(p.art, hex) };
  const ratio = zone.widthCm / zone.heightCm; let r;
  if (zone.area?.w > 0 && src === own) r = { cx: zone.area.x * 4, cy: zone.area.y * 4, w: zone.area.w * 4, rot: zone.area.rot || 0 };
  else if (/^manche/.test(zone.key) && p.zones[0].key !== zone.key) { // manche : à l'échelle de la face, sur le côté du vêtement (la manche gauche est à droite sur la photo)
    const f = await auto(src, photo, p.zones[0], hex), e = photo.edge, w = (f.w / p.zones[0].widthCm) * zone.widthCm; r = { cx: e.x + e.w * (/gauche/.test(zone.key) ? 0.88 : 0.12), cy: e.y + e.h * 0.27, w, rot: 0 };
  } else r = await auto(src, photo, zone, hex);
  const a = { ...r, h: r.w / ratio, k: r.w / zone.widthCm }, sum = [0, 0, 0]; let n = 0; // teinte moyenne sous le visuel : elle décide de la couleur du texte et du cadre
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const t = (a.rot * Math.PI) / 180, u = (a.w * i) / 9, v = (a.h * j) / 9, X = Math.round(((a.cx + u * Math.cos(t) - v * Math.sin(t)) * N) / 400), Y = Math.round(((a.cy + u * Math.sin(t) + v * Math.cos(t)) * N) / 400); if (X < 0 || Y < 0 || X >= N || Y >= N) continue; n++; for (let c = 0; c < 3; c++) sum[c] += photo.d[(Y * N + X) * 4 + c]; }
  // un produit petit sur sa photo est agrandi pour remplir l'éditeur
  const e = photo.edge, big = whole || !photo.n ? 1 : Math.min(1.7, 372 / Math.max(e.w, e.h)), mx = e.x + e.w / 2, my = e.y + e.h / 2, to = (v, m) => (v - m) * big + 200, b = photo.box;
  const box = big > 1.05 ? { x: to(b.x, mx), y: to(b.y, my), w: b.w * big, h: b.h * big } : b; if (big > 1.05) Object.assign(a, { cx: to(a.cx, mx), cy: to(a.cy, my), w: a.w * big, h: a.h * big, k: a.k * big });
  return { real: true, src, img: photo.img, box, a, hex: `#${sum.map((v) => Math.round(v / Math.max(1, n)).toString(16).padStart(2, '0')).join('')}` };
}
