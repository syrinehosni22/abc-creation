// Illustrations de produits dessinées en SVG, teintées selon la couleur choisie.
// Un produit qui possède des photos les utilise à la place dans la boutique.
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (h, to, t) => '#' + hex(h).map((v, i) => Math.round(v + (hex(to)[i] - v) * t).toString(16).padStart(2, '0')).join('');
export const isLight = (h) => { const [r, g, b] = hex(h || '#ffffff'); return (r * 299 + g * 587 + b * 114) / 1000 > 165; };

const TEE = 'M140 62 L78 88 Q58 98 50 120 L22 186 L78 212 L98 172 L98 352 Q200 366 302 352 L302 172 L322 212 L378 186 L350 120 Q342 98 322 88 L260 62 Q200 92 140 62 Z';
const DRAW = {
  tee: (c, v) => (v.startsWith('manche') ? `<path d="M120 60 Q200 34 280 60 L330 300 Q200 336 70 300 Z" fill="${c.b}" ${c.o}/><path d="M74 284 Q200 318 326 284" ${c.l}/>`
    : `<path d="${TEE}" fill="${c.b}" ${c.o}/>${v === 'dos' ? `<path d="M140 62 Q200 80 260 62" ${c.l}/>` : `<path d="M140 62 Q200 118 260 62 L250 60 Q200 100 150 60 Z" fill="${c.d}"/><path d="M150 60 Q200 74 250 60 Q200 98 150 60" fill="${c.dd}"/>`}<path d="M98 172 L104 140 M302 172 L296 140" ${c.l}/><path d="M34 180 L84 204 M366 180 L316 204 M98 342 Q200 356 302 342" ${c.l}/>`),
  polo: (c, v) => DRAW.tee(c, v) + (v === 'face' ? `<path d="M150 58 L200 104 L182 128 L138 70 Z M250 58 L200 104 L218 128 L262 70 Z" fill="${c.d}" ${c.o}/><rect x="190" y="104" width="20" height="58" fill="${c.d}"/><circle cx="200" cy="124" r="3" fill="${c.h}"/><circle cx="200" cy="146" r="3" fill="${c.h}"/>` : ''),
  hoodie: (c, v) => `<path d="M136 84 L82 108 Q62 118 56 146 L30 318 L78 328 L100 206 L100 356 Q200 368 300 356 L300 206 L322 328 L370 318 L344 146 Q338 118 318 108 L264 84 Z" fill="${c.b}" ${c.o}/>${v === 'dos' ? `<path d="M134 88 Q200 20 266 88 Q200 150 134 88 Z" fill="${c.d}" ${c.o}/>` : `<path d="M134 90 Q150 28 200 28 Q250 28 266 90 Q236 128 200 128 Q164 128 134 90 Z" fill="${c.d}" ${c.o}/><path d="M158 82 Q168 52 200 52 Q232 52 242 82 Q222 112 200 112 Q178 112 158 82 Z" fill="${c.dd}"/><path d="M184 118 L180 178 M216 118 L220 172" stroke="${c.h}" stroke-width="5" stroke-linecap="round"/><path d="M142 268 L258 268 L276 330 L124 330 Z" fill="${c.d}" fill-opacity=".55" ${c.o}/>`}<path d="M100 342 Q200 354 300 342 M33 304 L80 314 M367 304 L320 314" ${c.l}/>`,
  cap: (c) => `<path d="M82 232 Q80 104 200 100 Q320 104 318 232 Q200 204 82 232 Z" fill="${c.b}" ${c.o}/><path d="M82 232 Q200 200 318 232 Q352 256 346 288 Q200 238 54 288 Q48 256 82 232 Z" fill="${c.d}" ${c.o}/><path d="M200 100 V212 M138 116 Q116 160 116 222 M262 116 Q284 160 284 222" ${c.l}/><circle cx="200" cy="99" r="8" fill="${c.d}"/><path d="M70 272 Q200 226 330 272" ${c.l}/>`,
  apron: (c) => `<path d="M142 60 Q200 -8 258 60" fill="none" stroke="${c.d}" stroke-width="9"/><path d="M142 58 H258 Q262 128 316 146 V352 Q200 366 84 352 V146 Q138 128 142 58 Z" fill="${c.b}" ${c.o}/><path d="M84 160 L38 178 M316 160 L362 178" stroke="${c.d}" stroke-width="9" stroke-linecap="round"/><path d="M130 262 H270 V322 Q200 332 130 322 Z" fill="${c.d}" fill-opacity=".5" ${c.o}/><path d="M200 262 V326" ${c.l}/>`,
  tote: (c) => `<path d="M140 142 C136 30 264 30 260 142" fill="none" stroke="${c.d}" stroke-width="14"/><path d="M92 128 H308 L322 356 Q200 368 78 356 Z" fill="${c.b}" ${c.o}/><path d="M92 146 H308" ${c.l}/><path d="M134 128 V152 M266 128 V152" stroke="${c.dd}" stroke-width="14"/>`,
  backpack: (c) => `<path d="M168 62 Q200 18 232 62" fill="none" stroke="${c.dd}" stroke-width="12"/><path d="M98 160 Q66 200 74 300 L98 310 M302 160 Q334 200 326 300 L302 310" fill="${c.d}" ${c.o}/><path d="M96 132 Q100 52 200 52 Q300 52 304 132 V326 Q304 358 272 360 H128 Q96 358 96 326 Z" fill="${c.b}" ${c.o}/><path d="M120 238 H280 V318 Q280 336 262 336 H138 Q120 336 120 318 Z" fill="${c.d}" ${c.o}/><path d="M112 140 Q118 74 200 74 Q282 74 288 140 M130 254 H270" fill="none" stroke="${c.dd}" stroke-width="5"/><rect x="262" y="250" width="8" height="22" rx="3" fill="${c.h}"/>`,
  mug: (c, v) => `<g ${v === 'dos' ? 'transform="matrix(-1 0 0 1 400 0)"' : ''}><path d="M284 134 H318 Q360 138 360 200 Q360 266 312 272 H280 V246 H308 Q332 242 332 202 Q332 162 312 160 H284 Z" fill="${c.d}" ${c.o}/><path d="M86 96 H290 V310 Q288 336 262 338 H114 Q88 336 86 310 Z" fill="${c.b}" ${c.o}/><ellipse cx="188" cy="97" rx="102" ry="17" fill="${c.d}" ${c.o}/><ellipse cx="188" cy="99" rx="90" ry="11" fill="${c.dd}"/><path d="M270 124 Q276 220 268 322" ${c.s}/><path d="M104 130 V306" stroke="#fff" stroke-opacity=".35" stroke-width="8" stroke-linecap="round"/></g>`,
  bottle: (c) => `<rect x="164" y="28" width="72" height="50" rx="9" fill="#2b2f3a"/><rect x="172" y="76" width="56" height="16" fill="#8d94a5"/><path d="M168 92 H232 Q264 104 266 142 V346 Q266 370 242 370 H158 Q134 370 134 346 V142 Q136 104 168 92 Z" fill="${c.b}" ${c.o}/><path d="M248 142 V350" ${c.s}/><path d="M150 146 V340" stroke="#fff" stroke-opacity=".38" stroke-width="8" stroke-linecap="round"/><path d="M134 338 H266" ${c.l}/>`,
  notebook: (c) => `<rect x="112" y="46" width="200" height="316" rx="10" fill="#dfe3ec"/><rect x="106" y="42" width="200" height="316" rx="10" fill="#fff"/><rect x="96" y="38" width="202" height="316" rx="10" fill="${c.b}" ${c.o}/><path d="M120 38 V354" ${c.l}/><path d="M276 38 V354" stroke="${c.dd}" stroke-width="9"/><path d="M196 354 V386 L204 378 L212 386 V354 Z" fill="#d6247f"/>`,
  pen: (c) => `<g transform="rotate(-24 200 200)"><path d="M18 200 L64 184 V216 Z" fill="#a9afbc"/><rect x="62" y="181" width="104" height="38" fill="${c.d}"/><rect x="164" y="179" width="8" height="42" fill="#d9dde6"/><rect x="172" y="181" width="170" height="38" rx="4" fill="${c.b}" ${c.o}/><rect x="342" y="190" width="30" height="20" rx="4" fill="#d9dde6"/><path d="M262 178 H336 V170 H254 Z" fill="#c3c8d3"/><path d="M66 191 H338" stroke="#fff" stroke-opacity=".45" stroke-width="5"/></g>`,
  usb: (c) => `<rect x="28" y="164" width="86" height="72" fill="#c3c8d3" stroke="#8d94a5" stroke-width="2"/><rect x="46" y="180" width="20" height="14" fill="#5b6478"/><rect x="46" y="206" width="20" height="14" fill="#5b6478"/><rect x="106" y="146" width="206" height="108" rx="12" fill="#2b2f3a"/><path d="M140 136 H322 Q372 142 372 200 Q372 258 322 264 H140 Z" fill="${c.b}" ${c.o}/><circle cx="334" cy="200" r="14" fill="${c.dd}"/><path d="M148 148 H314" stroke="#fff" stroke-opacity=".4" stroke-width="5"/>`,
  powerbank: (c) => `<rect x="118" y="36" width="164" height="328" rx="26" fill="${c.b}" ${c.o}/><path d="M264 60 V340" ${c.s}/><rect x="160" y="28" width="30" height="12" rx="3" fill="#5b6478"/><rect x="212" y="28" width="30" height="12" rx="3" fill="#5b6478"/>${[0, 1, 2, 3].map((i) => `<circle cx="${176 + i * 16}" cy="340" r="4" fill="${i < 3 ? '#17a9bd' : c.d}"/>`).join('')}`,
  rollup: (c) => `<rect x="132" y="14" width="136" height="10" rx="4" fill="#5b6478"/><rect x="136" y="22" width="128" height="336" fill="${c.b}" ${c.o}/><rect x="122" y="356" width="156" height="20" rx="5" fill="#8d94a5"/><path d="M134 376 L108 388 M266 376 L292 388" stroke="#5b6478" stroke-width="7" stroke-linecap="round"/>`,
  cushion: (c) => `<path d="M52 58 Q200 84 348 58 Q322 200 348 342 Q200 316 52 342 Q78 200 52 58 Z" fill="${c.b}" ${c.o}/><path d="M66 72 Q200 96 334 72 Q312 200 334 328 Q200 304 66 328 Q88 200 66 72" ${c.l}/><path d="M308 96 Q290 200 308 304" ${c.s}/>`,
  mousepad: (c) => `<rect x="38" y="82" width="330" height="246" rx="20" fill="#c3c8d3"/><rect x="34" y="74" width="330" height="246" rx="20" fill="${c.b}" ${c.o}/>`,
  sticker: (c) => `<path d="M200 36 Q364 36 364 200 Q364 260 330 300 L290 342 Q250 364 200 364 Q36 364 36 200 Q36 36 200 36" fill="${c.b}" ${c.o}/><path d="M364 200 Q364 260 290 342 Q296 280 364 200" fill="#d9dde6"/>`,
  box: (c) => `<path d="M200 60 L350 130 V280 L200 350 L50 280 V130 Z" fill="${c.b}" ${c.o}/><path d="M50 130 L200 200 L350 130 M200 200 V350" ${c.l}/>`,
};
export const ART_KINDS = Object.keys(DRAW);
// centre et dimensions maximales de la zone imprimable, dans un carré de 400
const AREA = {
  tee: { face: [200, 222, 156, 210], dos: [200, 212, 168, 224], 'manche-gauche': [200, 180, 130, 130], 'manche-droite': [200, 180, 130, 130] },
  polo: { face: [200, 256, 150, 170], dos: [200, 212, 168, 224], 'manche-gauche': [200, 180, 130, 130], 'manche-droite': [200, 180, 130, 130] },
  hoodie: { face: [200, 200, 150, 120], dos: [200, 236, 164, 200] }, cap: { face: [200, 160, 110, 56] }, apron: { face: [200, 178, 128, 148] }, tote: { face: [200, 256, 170, 180], dos: [200, 256, 170, 180] },
  backpack: { face: [200, 166, 124, 128] }, mug: { face: [188, 222, 150, 170], dos: [212, 222, 150, 170] }, bottle: { face: [200, 240, 96, 200] }, notebook: { face: [198, 196, 142, 270] }, pen: { face: [258, 174, 130, 24, -24] },
  usb: { face: [232, 200, 164, 92] }, powerbank: { face: [200, 190, 130, 250] }, rollup: { face: [200, 190, 120, 326] }, cushion: { face: [200, 200, 218, 218] }, mousepad: { face: [199, 197, 304, 224] }, sticker: { face: [194, 194, 210, 210] }, box: { face: [200, 200, 100, 100] },
};
/** Rectangle de la zone dans le carré de 400, aux proportions réelles. */
export function areaOf(art, zone) {
  const [cx, cy, mw, mh, rot = 0] = AREA[art]?.[zone.key] || AREA[art]?.face || AREA.box.face;
  const k = Math.min(mw / zone.widthCm, mh / zone.heightCm);
  return { cx, cy, w: zone.widthCm * k, h: zone.heightCm * k, rot, k };
}
const cache = new Map();
export function artUrl(kind, color = '#ffffff', view = 'face') {
  const key = kind + color + view;
  if (!cache.has(key)) {
    const light = isLight(color), c = { b: color, d: mix(color, light ? '#0b1f4b' : '#000000', light ? 0.1 : 0.22), dd: mix(color, light ? '#0b1f4b' : '#000000', light ? 0.24 : 0.42), h: mix(color, '#ffffff', 0.75) };
    const line = mix(color, light ? '#0b1f4b' : '#ffffff', light ? 0.3 : 0.22);
    c.o = `stroke="${mix(color, light ? '#0b1f4b' : '#000000', light ? 0.32 : 0.35)}" stroke-width="2" stroke-linejoin="round"`;
    c.l = `fill="none" stroke="${line}" stroke-width="2"`; c.s = `fill="none" stroke="${light ? '#0b1f4b' : '#000000'}" stroke-opacity="${light ? 0.08 : 0.2}" stroke-width="12" stroke-linecap="round"`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 400 400">${(DRAW[kind] || DRAW.box)(c, view)}</svg>`;
    cache.set(key, `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`);
  }
  return cache.get(key);
}
export const svgUrl = (svg) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
import { asset } from './api.js';
export const loadable = (src) => asset(src);
