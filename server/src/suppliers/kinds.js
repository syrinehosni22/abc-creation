// Ce que chaque article peut recevoir : son type, ses zones d'impression et ses techniques. Fonctions pures, sans réseau ni base.
// Un article n'est personnalisable que si sa fiche indique un marquage que l'atelier propose.
const plain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const BRANDS = /cacharel|cerruti|christian lacroix|ungaro|hugo boss|nina ricci/;
const face = (label, widthCm, heightCm) => ({ key: 'face', label, widthCm, heightCm });
const back = (widthCm, heightCm) => ({ key: 'dos', label: 'Dos', widthCm, heightCm });
// du plus précis au plus général : [nom, type, zones, textile]
const KINDS = [
  [/ecouteurs/, 'earbuds', [face('Boîtier', 4, 2)]],
  [/souris/, 'mouse', [face('Dessus', 3, 3)]],
  [/humidificateur|diffuseur/, 'diffuser', [face('Corps', 5, 4)]],
  [/station de charge|chargeur/, 'charger', [face('Surface', 5, 5)]],
  [/^lampe/, 'lamp', [face('Socle', 5, 2.5)]],
  [/porte.?stylos?|pots? a stylos/, 'penholder', [face('Face', 5, 4)]],
  [/coffrets?.*vide|pochette vide/, 'emptybox', [face('Couvercle', 8, 4)]],
  [/porte.?cartes.*(smartphone|telephone)|support (adhesif )?(smartphone|telephone|tablette)|(smartphone|telephone).*support/, 'phonestand', [face('Surface', 4, 4)]],
  [/portefeuille|porte.?cartes|porte.?passeport|porte.?nom/, 'wallet', [face('Face', 6, 4)]],
  [/porte.?ordinateur|cartable/, 'laptopbag', [face('Face', 16, 9)], true],
  [/porte.?documents?|conferencier|porte.?attestation/, 'folder', [face('Couverture', 12, 9)]],
  [/troph|medaille/, 'trophy', [face('Plaque', 7, 7)]],
  [/miroir/, 'mirror', [face('Couvercle', 5, 5)]],
  [/montre murale|reveil|horloge/, 'clock', [face('Cadran', 12, 6)]],
  [/photophore/, 'candle', [face('Étiquette', 5, 4)]],
  [/gilet|doudoune/, 'vest', [face('Poitrine', 10, 8), back(26, 20)], true],
  [/porte.?bouteille/, 'bottlebag', [face('Face', 10, 14)], true],
  [/\bsacs?\b|sac de plage/, 'tote', [face('Face', 22, 20)], true],
  [/roll.?up/, 'rollup', [face('Visuel', 85, 200)]],
  [/stylo/, 'pen', [face('Corps', 6, 0.9)]],
  [/plage|frisbee|parasol/, 'beach', [face('Surface', 12, 10)]],
  [/pare.?soleil/, 'car', [face('Surface', 60, 30)]],
  [/manucure|couverts/, 'care', [face('Étui', 5, 3)]],
  [/bracelet/, 'bracelet', [face('Bracelet', 4, 1)]],
  [/calculatrice|trombone|post.?it|sous.?tasses|pendule|webcam|anti.?stress|bagages/, 'desk', [face('Surface', 4, 3)]],
];
const MARKS = [[/broderie|brode/, 'broderie'], [/serigraphi/, 'serigraphie'], [/sublimation/, 'sublimation'], [/dtf|transfert|flex/, 'dtf'], [/gravure|laser/, 'gravure'], [/\buv\b|numerique|quadri|impression|etiquette|cadran|emplacement dedie/, 'uv']];
/** Techniques écrites sur la fiche (« Marquage : … »). Rien d'écrit : rien n'est inventé. */
export function marksOf(text, textile, kind) {
  const said = plain([...String(text || '').matchAll(/(?:^|\n)-? ?(?:Marquage|Personnalisation|Impression)s? ?: ?([^\n]+)/gi)].map((m) => m[1]).join(' ; ')), out = MARKS.filter(([rx]) => rx.test(said)).map(([, k]) => k);
  return [...new Set(out.flatMap((k) => (k !== 'uv' ? [k] : textile ? ['dtf'] : kind === 'rollup' ? ['uv'] : ['uv', 'uv-dtf'])))];
}
/** Type, zones et techniques d'un article encore non classé, ou null s'il ne se personnalise pas. */
export function kindOf({ name, description }) {
  const t = plain(name); if (BRANDS.test(t)) return null;
  const [, art, zones, textile] = KINDS.find(([rx]) => rx.test(t)) || [0, 'box', [face('Face', 4, 4)]], techniques = marksOf(description, textile, art);
  return techniques.length ? { art, zones: zones.map((z) => ({ ...z })), techniques } : null;
}

// Coffrets : une zone par objet, relevée sur la photo. objet x y largeur rotation, en % de l'image.
const ITEMS = {
  carnet: ['Carnet', 9, 12], bandeau: ['Carnet', 9, 5], plaque: ['Plaque du carnet', 3, 1.2], bloc: ['Bloc-notes', 9, 12], coffret: ['Couvercle du coffret', 12, 6], stylo: ['Stylo', 5, 0.7], batterie: ['Batterie', 5, 7], souris: ['Souris', 3, 3], ecouteurs: ['Écouteurs', 4, 2],
  gourde: ['Gourde', 4, 8], bague: ['Gourde, bague bois', 2.5, 2.5], mug: ['Mug isotherme', 5, 7], cles: ['Porte-clés', 2, 3], rond: ['Porte-clés', 2.5, 2.5], platine: ['Porte-clés', 3, 1.2], cartes: ['Porte-cartes', 6, 3.5], portefeuille: ['Portefeuille', 7, 5], chargeur: ['Chargeur', 5, 5], cable: ['Câble', 2.5, 2.5], usb: ['Clé USB', 3, 1.2], sousmain: ['Sous-main', 12, 6],
};
const SETS = {
  NP05_SOURIS: 'carnet 27 55 16;coffret 58 33 34;stylo 45 63 20 -90;batterie 59 70 11;souris 77 73 9', NP05_OWS: 'carnet 26 51 16;coffret 57 33 34;stylo 42 61 19 -90;batterie 55 69 11;ecouteurs 75 71 14', NP05: 'carnet 31 52 19;coffret 63 31 34;stylo 52 63 22 -90;batterie 68 72 12',
  NP04_SOURIS: 'carnet 14 47 16;coffret 61 33 34;stylo 46 60 21 -90;batterie 61 57 10;souris 78 70 9', NP04_OWS: 'carnet 14 45 16;coffret 60 33 34;stylo 47 59 21 -90;batterie 61 56 10;ecouteurs 79 66 11 -90', NP04: 'carnet 15 47 19;coffret 65 31 34;stylo 53 64 22 -90;batterie 69 56 12', NP042: 'carnet 15 47 19;coffret 65 31 34;batterie 69 56 12',
  C63L: 'carnet 16 47 20;coffret 72 31 38;stylo 59 69 18 -90;batterie 74 70 9', C63B: 'carnet 17 47 20;coffret 72 31 36;stylo 54 66 20 -90;batterie 72 58 11', C63B_BLACK: 'carnet 17 47 20;coffret 68 33 34;stylo 50 66 18 -90;cable 67 67 11;souris 90 62 9', C63B_USB: 'carnet 17 46 20;coffret 72 31 36;stylo 53 63 20 -90;batterie 71.5 58 11',
  C63B_CABLE: 'carnet 17 46 20;coffret 70 30 34;stylo 57 61 19 -90;cable 76 75 10;batterie 85 55 12', C63B_SOURIS: 'carnet 16 46 20;coffret 68 32 36;stylo 51 62 19 -90;batterie 68 57 11;souris 89.5 69 9',
  2395: 'carnet 26 50 22;stylo 64 51 26 -90;mug 79 57 13', SET230200: 'carnet 15.5 47 19;stylo 51 62 18 -90;gourde 65.5 61 10', 47164: 'carnet 27.5 50 32;cles 76 43.5 6;stylo 90 59 20 -90', XU8499: 'carnet 33 46 32;stylo 81.5 59 22 -90', XU7703: 'carnet 34 35 36;stylo 81 50 26 -90', N6269: 'carnet 30 50 20;stylo 46 56 24 -90', '47172A': 'carnet 54 50 36;stylo 18 58 24 -90', XT6767: 'carnet 34 36 36;stylo 82.5 50 24 -90', T9696: 'carnet 35.5 50 36;stylo 80 50 20 -90',
  GS210302: 'rond 44 60 12;stylo 64 61 22 -90', VGC10106: 'cles 73 49.5 10 -32;stylo 44 45 17 38', GS1700126: 'cles 57 57 9;stylo 35.5 61 24 -90', SET8: 'cartes 48.5 66 30;stylo 57 25 28 -2', LH407: 'portefeuille 50 55 36 10;stylo 57 26 24 14', NQ3501: 'cartes 34 62 36 -90;cles 68.5 71.5 10;stylo 47 28 16', CAR0003: 'cartes 38 57 38;cles 80.5 69 10;stylo 54.5 25.5 26 2', GS19011: 'cartes 65 58 38 -90;cles 29 66.5 8;stylo 60 19.5 24', SET5700: 'cartes 57 47 26 17',
  TC16087: 'stylo 50.5 66 28 -90', TC16290: 'stylo 49 66 28 -90', W021R04: 'stylo 50.5 66.5 28 -90', J021F09: 'coffret 49.5 38 48;stylo 38 59.5 16', SET5724: 'carnet 24.5 48.5 30;cartes 73 16.5 17;stylo 67 66 22 -90;cles 81 73 6', A603: 'carnet 23 47 20;plaque 26.5 67 11;portefeuille 66 55 22;stylo 45 60 16 -90', A604: 'carnet 25 48 21;plaque 29 67.5 12;portefeuille 70 47 22;platine 71 73.5 10;stylo 48 57 18 -90',
  '240329_3': 'carnet 30 44 28;plaque 36 72 17;portefeuille 79 51.5 22;stylo 59 53 22 -90', '240329_4': 'carnet 28.5 49 25;plaque 33.5 74.5 15;portefeuille 71.5 43 20;platine 76 73 9;stylo 54 57 20 -90', 2392: 'carnet 31 46 24 -33;mug 66 35 12 -12', SET230307: 'carnet 21 40.5 21;bague 68 65 11;stylo 54 90 24 1', 2394: 'carnet 58 57 31;gourde 26 61.5 13', GSX: 'batterie 56 71.5 18 -90;chargeur 71.5 34 24', GS05: 'mug 20 55 13;batterie 43 50 13;usb 65 39 9 -90',
  '7M1A': 'sousmain 78 55 20 12', M7LF1A: 'sousmain 23 62 16 10', SET8700: 'carnet 35 45 22 14;stylo 72 57 13 -38', SET8957_S: 'carnet 32.5 50 34;cles 80 30 9 10;stylo 83 62 22 -71', SET8957_R: 'carnet 32 50 34;rond 79 30.5 11;stylo 80.5 62 22 -71', SET5723: 'carnet 25 50 30 2;stylo 65 62 20 -72', 1301090: 'carnet 16.5 49 13;bloc 78 34.5 17;cartes 79.5 72 17;stylo 58 53 16 -90', '18030_4P': 'carnet 26 51 28;cartes 77 41.5 26 -90;platine 72 73.5 11;stylo 58.5 61 18 -90', 2393: 'carnet 23 48.5 29;stylo 86 57 26 -90',
  X7755: 'coffret 44 40.5 30 3', 231028: 'carnet 42 43 27 -19;stylo 78 40 18 66', SET230308: 'carnet 29.5 72 13;bague 71.5 75 12', SET8717: 'carnet 34.5 67.5 27;stylo 74 48.5 22 -90', SET5215: 'carnet 34.5 50 32;stylo 72 55 24 -90', SET8725: 'bandeau 43.5 44.5 30 -9;stylo 73 40 18 63', SET8964: 'carnet 37 48.5 33;stylo 73 63.5 16 -90', NK2304_ST: 'carnet 27.5 49.5 31;stylo 80.5 51.5 22 -90', SET3915: 'carnet 40 64 35;stylo 80.5 62 22 -90', '22D08/ST': 'carnet 47 45 24 -9;stylo 72 44 20 63', OP01: 'bandeau 49 88 22', MU678_32GB: 'usb 63 63.5 26 28;coffret 49.5 29 34',
};
/** Coffret noir photographié ouvert : cadres propres à cette photo. */
export const BLACK_SET = { reference: 'NP05_OWS', photo: 'coffret-noir.webp', spec: 'carnet 22.5 47 19;stylo 57.1 34 22 -90;batterie 73.2 40.5 13;ecouteurs 70.5 67 15' };
export const blackSetZones = () => read('', BLACK_SET.spec);
const read = (reference, spec) => spec.split(';').map((s, i) => { const [what, x, y, w, rot = 0] = s.split(' '), [label, widthCm, heightCm] = ITEMS[what]; return { key: i ? what : 'face', label, widthCm, heightCm, area: { x: +x, y: +y, w: +w, rot: +rot } }; });
/** Zones d'un coffret connu, une par objet. La première garde la clé « face » : les visuels déjà enregistrés restent valables. */
export const setZones = (reference) => (SETS[reference] ? read(reference, SETS[reference]) : null);
export const SET_REFERENCES = Object.keys(SETS);

// Photos difficiles (article porté, photo d'ambiance, plusieurs articles) : cadre de la première zone relevé à l'œil. x y largeur rotation, en %.
const SPOTS = {
  HA0293B: '52 50 20', UN315W: '49 65 17', UN315: '45 66 18', UN317: '53 62 22', NEWTON_PEND: '38 86 13', 'J-2016': '65 62 34', KA7020: '37 23 13', BB018: '31 59 18', BG_TRIO: '34 58 12', '2127_REC': '46 42 24 10', '2127_RON': '43 53 35', PARESOLEIL1: '51 39 46 5',
  CASQ5P_24: '47 29 24', CASQ6P_24: '46 29 24', DOUDOUNE: '63 47 12', GILET: '59 47 14', '1374_PM': '38 28 22', PARA_2020: '43 35 22', MED_19: '50 87 11', SAC_MAR: '50 63 15', CART_ORD4: '37 67 26 -5', FS230011: '74 58 13 -20', S24313: '47 54 16 38', WD0002: '49 67 20', PORTE_NOM: '47 59 26 2',
  R5001: '62 45 10 15', 9103: '45 48 26 8', XRL006: '84 40 14', XRL007: '30 35 10', UE3190: '43 41 20', '162C18': '41 60 22 -2', MU971_32GB: '38 53 34 -12', MU971_16GB: '38 53 34 -12', AQ0009B_32GB: '43 47 18 -38', AE0146: '49 46 28', XVT1: '47 64 56', XM_G5: '49 67 38', S10W: '49 60 38', BS30A: '50 62 24',
  J022: '50 64 18', J013W: '51 64 22', J006AROMA: '46 48 14', J041: '39 77 18', MP202: '53 37 13 -72',
};
export const spotOf = (reference) => { if (!SPOTS[reference]) return null; const [x, y, w, rot = 0] = SPOTS[reference].split(' ').map(Number); return { x, y, w, rot }; };
export const SPOT_REFERENCES = Object.keys(SPOTS);
/** Pose le cadre relevé sur la première zone d'un article qui n'en a pas encore. */
export const withSpot = (reference, zones) => { const area = spotOf(reference); return area && zones.length && !(zones[0].area?.w > 0) ? [{ ...zones[0], area }, ...zones.slice(1)] : zones; };
