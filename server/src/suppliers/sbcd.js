// Traduit un produit du catalogue SBCD vers le format ABC Creation. Fonctions pures, sans réseau ni base.
import { kindOf, setZones, withSpot } from './kinds.js';
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', eacute: 'é', egrave: 'è', ecirc: 'ê', agrave: 'à', ccedil: 'ç', ocirc: 'ô', rsquo: '’', lsquo: '‘', hellip: '…', ndash: '–', mdash: '—', times: '×' };
const decode = (s) => s.replace(/&#x([\da-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&(\w+);/g, (m, e) => ENT[e] ?? m);
/** HTML vers texte simple, en gardant les retours à la ligne. */
const strip = (html) => decode(html.replace(/\r?\n/g, ' ').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|h\d|ul|ol)>/gi, '\n\n').replace(/<li[^>]*>/gi, '\n- ').replace(/<[^>]+>/g, ''));
// quelques fiches contiennent des balises échappées, qui apparaissent après le décodage
export const toText = (html = '') => strip(html).replace(/<br\s*\/?>/gi, '\n').replace(/<\/?(?:p|strong|b|em|span)[^>]*>/gi, '')
  .replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const slug = (s) => plain(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const field = (text, name) => new RegExp(`(?:^|\\n)-? ?${name}s? ?(?:disponibles?)? ?: ?([^\\n]+)`, 'i').exec(text)?.[1].trim().replace(/[.;]$/, '') || '';

// du plus précis au plus général : « bleu marine » avant « bleu »
const COLORS = [['bleu marine', 'Marine', '#0b1f4b'], ['bleu nuit', 'Marine', '#0b1f4b'], ['marine', 'Marine', '#0b1f4b'], ['bleu ciel', 'Bleu ciel', '#8ec8ec'], ['bleu roi', 'Bleu roi', '#1f4fbf'], ['turquoise', 'Turquoise', '#17a9bd'], ['bleu', 'Bleu', '#2866c4'],
  ['vert anis', 'Vert anis', '#a9c938'], ['vert', 'Vert', '#2f8f5b'], ['kaki', 'Kaki', '#6b6b3a'], ['bordeaux', 'Bordeaux', '#7a1f35'], ['rouge', 'Rouge', '#d7263d'], ['rose gold', 'Or rose', '#d9a08b'], ['fuchsia', 'Fuchsia', '#d6247f'], ['rose', 'Rose', '#f0368b'], ['violet', 'Violet', '#7a3fb0'], ['mauve', 'Mauve', '#a98bd0'],
  ['orange', 'Orange', '#f8722c'], ['jaune', 'Jaune', '#f7b733'], ['dore', 'Doré', '#c9a14a'], ['gold', 'Doré', '#c9a14a'], ['argent', 'Argent', '#c3c8d3'], ['silver', 'Argent', '#c3c8d3'], ['chrome', 'Argent', '#c3c8d3'], ['gris', 'Gris', '#a9afbc'], ['anthracite', 'Anthracite', '#454b5a'], ['blanc', 'Blanc', '#ffffff'], ['noir', 'Noir', '#1c1d22'],
  ['marron', 'Marron', '#6d4630'], ['camel', 'Camel', '#b98350'], ['beige', 'Beige', '#e3d3b5'], ['naturel', 'Naturel', '#ead9b8'], ['bambou', 'Bambou', '#c99a5b'], ['bois', 'Bois', '#b98350'], ['transparent', 'Transparent', '#eef2f7'], ['bronze', 'Bronze', '#a8713a'], ['liege', 'Liège', '#c69a6b'], ['kraft', 'Kraft', '#c9a877'], ['paille', 'Paille', '#e2cf9a'], ['saumon', 'Saumon', '#f2937c']];
const WORD = COLORS.map(([k]) => [k, new RegExp(`\\b${k}(?:e|s|es)?\\b`)]);
/** « Noir, bleu et rouge » → trois couleurs. Un élément comme « noir et argent » reste entier quand la liste est à virgules. */
export function colorsOf(text) {
  const line = field(text, 'Couleur') || /(?:^|\n)Couleurs? [^:\n]{1,30}: ?([^\n]+)/i.exec(text)?.[1] || ''; if (!line) return [];
  const out = new Map(), parts = line.replace(/\([^)]*\)/g, '').split(/[,;/]| et | ou |\s-\s/i);
  for (const part of parts) { const p = plain(part), i = WORD.findIndex(([, rx]) => rx.test(p)); if (i >= 0) out.set(COLORS[i][1], COLORS[i][2]); }
  if (!out.size && /coloris|couleur|commande|choix/i.test(line)) return [{ color: 'Au choix', hex: '#ffffff' }];
  return [...out].map(([color, hex]) => ({ color, hex })).slice(0, 12);
}
const TECH = [[/broderie|brode/, 'broderie'], [/serigraphi/, 'serigraphie'], [/sublimation/, 'sublimation'], [/dtf|transfert|flex/, 'dtf'], [/gravure|laser|grave/, 'gravure'], [/\buv\b|numerique|quadri|impression/, 'uv']];
export function techniquesOf(text, textile) {
  const m = plain(field(text, 'Marquage') || field(text, 'Personnalisation') || ''), out = TECH.filter(([rx]) => rx.test(m)).map(([, k]) => k), list = textile ? out.map((k) => (k === 'uv' ? 'dtf' : k)) : out;
  return list.length ? [...new Set(list)] : [textile ? 'dtf' : 'uv'];
}
// illustration et zone d'impression de l'éditeur, selon la catégorie puis le nom
const ARTS = [[/stylo/, 'pen'], [/cles? usb/, 'usb'], [/powerbank/, 'powerbank'], [/enceinte/, 'speaker'], [/polo/, 'polo'], [/hoodie/, 'hoodie'], [/t-shirt/, 'tee'], [/sublimation/, 'mug'], [/mugs isothermes/, 'tumbler'], [/gourde/, 'bottle'], [/notebook/, 'notebook'], [/portes?-cles/, 'keyring'], [/lanieres/, 'lanyard'], [/sacs a dos/, 'backpack']];
const NAMES = [[/cables?\b/, 'cable'], [/coffret/, 'giftset'], [/mug.*isotherme|travel mug/, 'tumbler'], [/\bmug\b.*(sublimation|personnalise)/, 'mug'], [/casquette/, 'cap'], [/tablier/, 'apron'], [/tote|sac shopping/, 'tote'], [/sacoche/, 'laptopbag'], [/sac de sport|sac de voyage/, 'sportbag'], [/parapluie/, 'umbrella'], [/calendrier/, 'calendar'], [/bloc-?note/, 'ecopad'], [/sac a dos/, 'backpack'], [/tapis de souris/, 'mousepad'], [/badge/, 'lanyard'], [/chargeur sans fil/, 'charger'], [/coussin/, 'cushion']];
const BRANDS = ['cacharel', 'cerruti', 'christian lacroix', 'emanuel ungaro', 'hugo boss', 'nina ricci'];
export function mapProduct(p, zones) {
  const cat = p.categories?.[0]?.name ? decode(p.categories[0].name) : 'Autres', c = plain(cat), reference = decode(p.name).trim().slice(0, 40), title = toText(p.short_description).replace(/\s+/g, ' ').slice(0, 120) || reference;
  const text = toText(p.description), t = plain(title), brand = BRANDS.includes(c);
  const art = /coffrets vides/.test(c) ? 'box' : NAMES.find(([rx]) => rx.test(t))?.[1] || (/coffret/.test(c) && 'giftset') || ARTS.find(([rx]) => rx.test(c))?.[1] || 'box';
  const textile = ['tee', 'polo', 'hoodie', 'cap', 'apron', 'tote', 'backpack', 'sportbag', 'laptopbag'].includes(art) || c === 'textile', colors = colorsOf(text), sizes = ['tee', 'polo', 'hoodie'].includes(art) ? ['S', 'M', 'L', 'XL', '2XL'] : ['Unique'];
  const kind = art === 'box' && !brand ? kindOf({ name: title, description: text }) : null, customizable = (art !== 'box' && !brand) || !!kind;
  return {
    supplier: 'sbcd', supplierId: String(p.id), reference, name: title, slug: slug(`${title}-${reference}`), description: text.slice(0, 4000), material: field(text, 'Matière').slice(0, 80), art: kind?.art || art, customizable,
    zones: customizable ? withSpot(reference, kind?.zones || setZones(reference) || zones[art]) : [], techniques: kind ? kind.techniques : customizable ? techniquesOf(text, textile).flatMap((t) => (t === 'uv' ? ['uv', 'uv-dtf'] : t)) : [], price: 0, active: false, allowBackorder: true, isNew: (p.tags || []).some((x) => /nouvelle collection/i.test(x.name)),
    variants: (colors.length ? colors : [{ color: 'Standard', hex: '#ffffff' }]).flatMap((v) => sizes.map((size) => ({ ...v, size, available: 0, reserved: 0, minStock: 0 }))),
    categorySourceId: p.categories?.[0]?.id, images: (p.images || []).map((i) => i.src),
  };
}

export const categoryArt = (name) => ARTS.find(([rx]) => rx.test(plain(name)))?.[1] || Object.entries({ textile: 'tee', coffrets: 'giftset', maroquinerie: 'laptopbag', 'high-tech': 'speaker', bureau: 'tumbler', plage: 'sportbag', voiture: 'charger', poche: 'keyring', evenementiel: 'lanyard', vip: 'giftset' }).find(([k]) => plain(name).includes(k))?.[1] || 'box';
export const decodeName = (s) => decode(s).trim();
