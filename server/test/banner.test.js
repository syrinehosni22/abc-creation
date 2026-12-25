// Détourage des photos de la bannière : fond blanc retiré, trous compris, photos d'ambiance refusées.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cutPixels } from '../src/services/banner.js';
const image = (w, h, f) => { const d = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.set([...f(x, y), 255], (y * w + x) * 4); return d; };
const inside = (x, y, a, b, c, e) => x >= a && x < b && y >= c && y < e;
test('détourage', () => {
  const d = image(100, 100, (x, y) => (inside(x, y, 45, 55, 40, 50) ? [255, 255, 255] : inside(x, y, 30, 70, 20, 80) ? [200, 30, 40] : [255, 255, 255]));
  const b = cutPixels(d, 100, 100), alpha = (x, y) => d[(y * 100 + x) * 4 + 3];
  assert.deepEqual([b.left, b.top, b.width, b.height], [30, 20, 40, 60]); assert.equal(alpha(5, 5), 0, 'fond'); assert.equal(alpha(50, 45), 0, 'trou'); assert.equal(alpha(35, 70), 255, 'produit'); assert.equal(b.pale, 0);
  assert.equal(cutPixels(image(100, 100, (x) => [x, 120, 90]), 100, 100), null, 'photo sans fond blanc'); assert.equal(cutPixels(image(100, 100, () => [255, 255, 255]), 100, 100), null, 'image vide');
});
