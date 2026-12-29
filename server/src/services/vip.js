// Section VIP de l'accueil : les articles de la catégorie dont le nom contient « VIP », rangés par marque.
import { Category, Product } from '../models/index.js';
// La référence du fournisseur indique la marque ; à défaut, on la cherche dans le texte.
const BRANDS = [
  ['Cerruti 1881', /^(NDM|NLW|NAB|NS\d|NSP)/i, /cerruti/i], ['Hugo Boss', /^(HLW|HDF|HS[A-Z]\d)/i, /hugo\s*boss/i], ['Cacharel', /^(CEL|CLW|CLT|CPM|CPB|CPH)/i, /cacharel/i],
  ['Nina Ricci', /^RPB/i, /nina\s*ricci/i], ['Ungaro', /^(ULL|UPB)/i, /ungaro/i], ['Christian Lacroix', /^LSL/i, /lacroix/i], ['Festina', /^F[SW][A-Z]\d/i, /festina/i],
];
export const brandOf = (p) => (BRANDS.find(([, ref]) => ref.test(p.reference || '')) || BRANDS.find(([, , text]) => text.test(`${p.name} ${p.description || ''}`)))?.[0] || null;
export async function vipSection(view) {
  const cats = await Category.find().select('name slug parent').sort('order').lean(), is = (c) => /\bvip\b/i.test(c.name), root = cats.find((c) => is(c) && !c.parent) || cats.find(is);
  if (!root) return null;
  const under = (c) => [c._id, ...cats.filter((x) => String(x.parent) === String(c._id)).flatMap(under)];
  const items = await Product.find({ active: true, category: { $in: under(root) } }).sort({ featured: -1, sold: -1, _id: 1 }).limit(120).lean(); if (!items.length) return null;
  const groups = new Map(); for (const p of items) { const b = brandOf(p) || 'Autres cadeaux'; if (!groups.has(b)) groups.set(b, []); groups.get(b).push(view(p)); }
  const rank = (b) => { const i = BRANDS.findIndex(([n]) => n === b); return i < 0 ? 99 : i; };
  return { slug: root.slug, brands: [...groups].sort(([a], [b]) => rank(a) - rank(b)).map(([name, list]) => ({ name, items: list.slice(0, 16) })) };
}
