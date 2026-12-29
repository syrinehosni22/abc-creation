// Catalogue d'exemple : produits, prix et stocks fictifs, à remplacer dans l'administration.
const C = { Blanc: '#ffffff', Noir: '#1c1d22', Marine: '#0b1f4b', Rouge: '#d7263d', Rose: '#f0368b', Turquoise: '#17a9bd', Jaune: '#f7b733', Gris: '#a9afbc', Naturel: '#ead9b8', Orange: '#f8722c', Violet: '#7a3fb0', Vert: '#2f8f5b' };
export const categories = [
  { slug: 'textile', name: 'Textile', color: '#d6247f', art: 'tee' }, { slug: 'accessoires', name: 'Accessoires', color: '#7a3fb0', art: 'cap' },
  { slug: 'sacs-loisirs', name: 'Sacs et loisirs', color: '#e2531b', art: 'tote' }, { slug: 'bureau', name: 'Bureau et écriture', color: '#2866c4', art: 'notebook' },
  { slug: 'maison', name: 'Maison et cadeaux', color: '#0b7f92', art: 'mug' }, { slug: 'technologie', name: 'Technologie', color: '#0b1f4b', art: 'powerbank' },
  { slug: 'communication', name: 'Communication', color: '#a8620a', art: 'rollup' },
].map((c, order) => ({ ...c, order }));

export const settings = {
  shopName: 'ABC Creation', shippingFee: 8, freeShippingFrom: 200, depositRate: 50, vatRate: 19, quoteValidityDays: 15, unpaidHours: 48,
  techniques: [
    { key: 'dtf', label: 'DTF', description: 'Le motif est imprimé sur un film puis transféré à chaud. Convient aux photos et aux dégradés, sur toutes les couleurs de textile.', ratePerCm2: 0.03, minimum: 3 },
    { key: 'broderie', label: 'Broderie', description: 'Le motif est cousu au fil. Rendu en relief et durable, idéal pour les logos simples.', ratePerCm2: 0.12, minimum: 8 },
    { key: 'serigraphie', label: 'Sérigraphie', description: 'L’encre passe à travers un écran, une couleur à la fois. Économique pour les grandes quantités.', ratePerCm2: 0.02, minimum: 4 },
    { key: 'sublimation', label: 'Sublimation', description: 'L’encre pénètre la matière. Couleurs vives sur mugs et textiles clairs en polyester.', ratePerCm2: 0.04, minimum: 4 },
    { key: 'uv', label: 'Impression UV', description: 'L’encre est séchée par lumière UV, directement sur l’objet. Précise sur les petites surfaces rigides.', ratePerCm2: 0.08, minimum: 2 },
    { key: 'uv-dtf', label: 'UV DTF', description: 'Le visuel est imprimé en UV sur un film, puis collé sur l’objet. Couleurs vives et léger relief, idéal sur les surfaces rigides ou courbes : gourdes, mugs, stylos, coffrets.', ratePerCm2: 0.08, minimum: 2 },
    { key: 'gravure', label: 'Gravure laser', description: 'Le laser marque la matière en profondeur, sans encre. Très durable sur métal, bois et cuir.', ratePerCm2: 0.1, minimum: 2 },
  ],
  terms: 'TEXTE À COMPLÉTER. Indiquez ici vos conditions générales de vente : identité de l’entreprise, prix et taxes, avance obligatoire sur les articles personnalisés et sort de cette avance en cas d’annulation, délais, livraison, retours, garanties, données personnelles et litiges. Faites relire ce texte par un juriste.',
  faq: [
    { q: 'Comment personnaliser un article ?', a: 'Ouvrez un produit personnalisable et cliquez sur « Personnaliser ». Ajoutez vos textes, vos images ou un motif, choisissez la technique, puis ajoutez au panier.' },
    { q: 'Pourquoi une avance est-elle demandée ?', a: 'Un article personnalisé est préparé spécialement pour vous. La commande est lancée après le paiement de l’avance affichée avant validation.' },
    { q: 'Quelle qualité d’image faut-il ?', a: 'Une image nette à la taille imprimée. L’éditeur vous avertit si la résolution est trop faible.' },
    { q: 'Je veux une grande quantité, comment faire ?', a: 'Ajoutez vos articles au panier et choisissez « Demander un devis ». Vous pouvez joindre votre logo et une date souhaitée.' },
  ],
};
const S = ['S', 'M', 'L', 'XL', '2XL'];
const Z = {
  tee: [['face', 'Face', 30, 40], ['dos', 'Dos', 32, 42], ['manche-gauche', 'Manche gauche', 9, 9], ['manche-droite', 'Manche droite', 9, 9]],
  hoodie: [['face', 'Face', 28, 30], ['dos', 'Dos', 32, 40]], cap: [['face', 'Face', 11, 5.5]], apron: [['face', 'Face', 26, 30]], tote: [['face', 'Face', 26, 30], ['dos', 'Dos', 26, 30]],
  backpack: [['face', 'Face', 20, 22]], mug: [['face', 'Côté gauche', 8, 8.5], ['dos', 'Côté droit', 8, 8.5]], bottle: [['face', 'Face', 6, 14]], notebook: [['face', 'Couverture', 12, 18]], pen: [['face', 'Corps', 6, 0.9]],
  usb: [['face', 'Face', 3.6, 1.4]], powerbank: [['face', 'Face', 5.5, 11]], rollup: [['face', 'Visuel', 80, 190]], cushion: [['face', 'Face', 34, 34]], mousepad: [['face', 'Surface', 22, 18]], sticker: [['face', 'Sticker', 9, 9]],
  giftset: [['face', 'Couverture du carnet', 10, 15]], tumbler: [['face', 'Face', 6, 9]], cable: [['face', 'Boîtier', 3, 3]], laptopbag: [['face', 'Poche avant', 24, 10]], ecopad: [['face', 'Couverture', 8, 11]], umbrella: [['face', 'Panneau', 18, 18]],
  keyring: [['face', 'Face', 2.4, 3.6]], speaker: [['face', 'Face', 9, 3.4]], lanyard: [['face', 'Badge', 8, 5.5]], calendar: [['face', 'Page', 18, 8]], sportbag: [['face', 'Face', 24, 20]], charger: [['face', 'Surface', 6, 6]],
};
const T3 = [[10, 5], [25, 10], [50, 15]], T4 = [[25, 5], [50, 10], [100, 18]];
const raw = [
  // nom, catégorie, visuel, prix, coût, couleurs, tailles, techniques, matière, texte, extras
  ['T-shirt classique', 'textile', 'tee', 22, 9, 'Blanc,Noir,Marine,Rouge,Rose,Turquoise,Jaune,Gris', S, 'dtf,broderie,serigraphie', 'Coton', 'T-shirt col rond, coupe droite, mixte.', { featured: 1, options: [['160 g/m²', 0], ['190 g/m²', 5]], optionName: 'Grammage', tiers: T3 }],
  ['T-shirt oversize', 'textile', 'tee', 32, 14, 'Noir,Blanc,Naturel,Violet', S, 'dtf,broderie', 'Coton', 'Coupe large et épaules tombantes.', { featured: 1, isNew: 1, options: [['200 g/m²', 0], ['240 g/m²', 9]], optionName: 'Grammage', tiers: T3 }],
  ['Polo piqué', 'textile', 'polo', 38, 17, 'Blanc,Marine,Noir,Rouge', S, 'broderie,dtf', 'Coton', 'Polo à manches courtes, col boutonné. Parfait pour une tenue d’équipe.', { tiers: T3 }],
  ['Sweat à capuche', 'textile', 'hoodie', 72, 34, 'Rose,Noir,Marine,Gris,Turquoise', S, 'dtf,broderie', 'Molleton', 'Sweat molletonné avec capuche et poche avant.', { featured: 1, promoPrice: 64, tiers: T3 }],
  ['Tablier de cuisine', 'textile', 'apron', 28, 11, 'Noir,Naturel,Rouge', ['Unique'], 'dtf,broderie', 'Polycoton', 'Tablier à bavette avec poche centrale.', { tiers: T3 }],
  ['Casquette 5 panneaux', 'accessoires', 'cap', 24, 9, 'Marine,Noir,Blanc,Rouge,Jaune', ['Unique'], 'broderie,dtf', 'Coton', 'Casquette à visière courbée, taille réglable.', { featured: 1, isNew: 1, tiers: T3 }],
  ['Stickers découpés', 'accessoires', 'sticker', 3.5, 0.8, 'Blanc', ['Unique'], 'uv', 'Vinyle', 'Autocollant vinyle résistant à l’eau.', { tiers: T4, maxDirectQty: 500 }],
  ['Tote bag coton', 'sacs-loisirs', 'tote', 18, 6, 'Naturel,Noir,Rose,Marine', ['Unique'], 'dtf,serigraphie', 'Coton', 'Sac en toile à anses longues.', { featured: 1, promoPrice: 15, tiers: T3 }],
  ['Sac à dos urbain', 'sacs-loisirs', 'backpack', 79, 41, 'Gris,Noir,Marine', ['Unique'], 'dtf,broderie', 'Polyester', 'Compartiment rembourré pour ordinateur et poche avant.', { tiers: T3 }],
  ['Gourde isotherme', 'sacs-loisirs', 'bottle', 45, 21, 'Turquoise,Blanc,Noir,Orange', ['500 ml', '750 ml'], 'uv', 'Inox', 'Double paroi en inox, bouchon étanche.', { featured: 1, isNew: 1, tiers: T4 }],
  ['Carnet A5', 'bureau', 'notebook', 21, 8, 'Violet,Noir,Marine,Rouge,Naturel', ['Unique'], 'uv,serigraphie', 'Papier', 'Couverture souple, feuilles lignées et marque-page.', { featured: 1, tiers: T4, maxDirectQty: 200 }],
  ['Stylo métal', 'bureau', 'pen', 4.5, 1.4, 'Marine,Noir,Rouge,Blanc', ['Unique'], 'uv', 'Métal', 'Stylo à bille rétractable, encre bleue.', { tiers: T4, maxDirectQty: 500 }],
  ['Tapis de souris', 'bureau', 'mousepad', 16, 5, 'Blanc,Noir', ['Unique'], 'sublimation', 'Tissu', 'Surface textile lisse et base antidérapante.', { tiers: T4 }],
  ['Mug céramique', 'maison', 'mug', 17, 6, 'Blanc,Noir,Rose,Turquoise', ['Unique'], 'sublimation,uv', 'Céramique', 'Mug de 330 ml, compatible micro-ondes.', { featured: 1, promoPrice: 14, tiers: T4 }],
  ['Coussin personnalisé', 'maison', 'cushion', 34, 14, 'Blanc,Jaune,Turquoise', ['40 x 40 cm'], 'sublimation', 'Polyester', 'Housse et garnissage inclus.', { isNew: 1, tiers: T3 }],
  ['Clé USB rotative', 'technologie', 'usb', 26, 13, 'Orange,Noir,Marine', ['16 Go', '32 Go'], 'uv', 'Métal', 'Clé USB 3.0 à capot rotatif.', { tiers: T4 }],
  ['Batterie externe', 'technologie', 'powerbank', 69, 37, 'Blanc,Noir,Turquoise', ['10 000 mAh'], 'uv', 'Aluminium', 'Deux ports de charge et témoin de niveau.', { isNew: 1, tiers: T4 }],
  ['Roll-up 85 x 200 cm', 'communication', 'rollup', 210, 110, 'Blanc', ['Unique'], 'uv', 'Bâche', 'Structure aluminium, bâche imprimée et housse de transport.', { quoteOnly: 1 }],
  // toujours ajouter à la fin : la référence dépend de la position
  ['Coffret carnet et accessoires', 'bureau', 'giftset', 62, 29, 'Marine,Noir,Rouge', ['Unique'], 'uv', 'Papier', 'Carnet, stylo, porte-cartes et porte-clés assortis, réunis dans une boîte prête à offrir.', { featured: 1, isNew: 1, tiers: T4 }],
  ['Gobelet isotherme bambou', 'maison', 'tumbler', 48, 22, 'Noir,Blanc,Turquoise,Rose', ['Unique'], 'uv', 'Inox et bambou', 'Gobelet de voyage à double paroi, avec couvercle et base en bambou.', { isNew: 1, tiers: T4 }],
  ['Câble de charge 3 en 1', 'technologie', 'cable', 19, 7, 'Blanc,Noir,Orange', ['Unique'], 'uv', 'Plastique', 'Un seul câble rétractable et trois embouts pour recharger la plupart des téléphones.', { tiers: T4, maxDirectQty: 200 }],
  ['Sacoche pour ordinateur', 'sacs-loisirs', 'laptopbag', 85, 43, 'Gris,Noir,Marine', ['Unique'], 'dtf,broderie', 'Polyester', 'Compartiment matelassé, poche avant zippée et bandoulière réglable.', { tiers: T3 }],
  ['Bloc-notes écologique', 'bureau', 'ecopad', 13, 5, 'Naturel,Vert,Turquoise', ['Unique'], 'uv,serigraphie', 'Papier recyclé', 'Petit bloc à spirale en papier recyclé, livré avec son stylo en bambou.', { tiers: T4, maxDirectQty: 300 }],
  ['Parapluie automatique', 'sacs-loisirs', 'umbrella', 42, 19, 'Marine,Noir,Rouge,Jaune', ['Unique'], 'serigraphie,dtf', 'Polyester', 'Ouverture automatique, structure renforcée contre le vent et poignée courbée.', { isNew: 1, tiers: T3 }],
  ['Porte-clés rectangulaire', 'accessoires', 'keyring', 7.5, 2.4, 'Noir,Rouge,Marine,Orange', ['Unique'], 'uv', 'Métal', 'Porte-clés à plaque lisse, facile à marquer d’un logo ou d’un prénom.', { tiers: T4, maxDirectQty: 500 }],
  ['Enceinte sans fil', 'technologie', 'speaker', 79, 40, 'Turquoise,Noir,Rouge', ['Unique'], 'uv', 'Tissu et plastique', 'Enceinte portable à connexion Bluetooth, avec dragonne de transport.', { tiers: T4 }],
  ['Badge et tour de cou', 'communication', 'lanyard', 6, 2, 'Rose,Marine,Noir,Turquoise', ['Unique'], 'uv,sublimation', 'Polyester', 'Badge imprimé, pochette transparente et cordon de couleur. Idéal pour un salon.', { tiers: T4, maxDirectQty: 500 }],
  ['Calendrier de bureau', 'communication', 'calendar', 18, 6, 'Marine,Rose,Turquoise', ['Unique'], 'uv', 'Papier', 'Calendrier chevalet à spirale. Votre visuel occupe le haut de la page.', { isNew: 1, tiers: T4, maxDirectQty: 200 }],
  ['Sac de sport', 'sacs-loisirs', 'sportbag', 74, 37, 'Rouge,Noir,Marine', ['Unique'], 'dtf,broderie', 'Polyester', 'Grand compartiment zippé, deux poignées et fond renforcé.', { tiers: T3 }],
  ['Chargeur sans fil', 'technologie', 'charger', 46, 22, 'Blanc,Noir', ['Unique'], 'uv', 'Plastique et silicone', 'Socle à induction pour téléphones compatibles, avec témoin lumineux.', { tiers: T4 }],
];
const slugify = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const zones = Object.fromEntries(Object.entries({ ...Z, polo: Z.tee }).map(([art, list]) => [art, list.map(([key, label, widthCm, heightCm]) => ({ key, label, widthCm, heightCm }))]));
export const products = raw.map(([name, category, art, price, cost, colors, sizes, techniques, material, description, x], i) => {
  const { options = [], tiers = [], ...rest } = x;
  return {
    name, slug: slugify(name), category, art, price, cost, material, description, leadTime: '3 à 5 jours ouvrés',
    reference: `ABC-${art.slice(0, 3).toUpperCase()}-${String(i + 1).padStart(3, '0')}`, customizable: true, techniques: techniques.split(',').flatMap((t) => (t === 'uv' ? ['uv', 'uv-dtf'] : t)), maxDirectQty: 100,
    zones: (Z[art] || Z.tee).map(([key, label, widthCm, heightCm]) => ({ key, label, widthCm, heightCm })), tiers: tiers.map(([qty, discountPct]) => ({ qty, discountPct })), options: options.map(([label, extra]) => ({ label, extra })),
    ...rest, featured: !!x.featured, isNew: !!x.isNew, quoteOnly: !!x.quoteOnly, active: true, sold: 0,
    variants: colors.split(',').flatMap((color, a) => sizes.map((size, b) => ({ color, hex: C[color], size, extra: size === '2XL' ? 3 : size === '750 ml' ? 8 : size === '32 Go' ? 9 : 0, available: (i * 7 + a * 13 + b * 5) % 23 === 0 ? 2 : 24 + ((i * 11 + a * 17 + b * 7) % 60), reserved: 0, minStock: 5 }))),
  };
});
products.find((p) => p.art === 'polo').zones = Z.tee.map(([key, label, w, h]) => ({ key, label, widthCm: key === 'face' ? 24 : w, heightCm: key === 'face' ? 28 : h }));

const g = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="600" height="600">${inner}</svg>`;
const pts = (n, R, r) => Array.from({ length: n * 2 }, (_, i) => { const a = (Math.PI * i) / n - Math.PI / 2, q = i % 2 ? r : R; return `${(50 + q * Math.cos(a)).toFixed(1)},${(50 + q * Math.sin(a)).toFixed(1)}`; }).join(' ');
const petals = (n, c, rx, ry, d) => Array.from({ length: n }, (_, i) => `<ellipse cx="50" cy="${50 - d}" rx="${rx}" ry="${ry}" fill="${c[i % c.length]}" transform="rotate(${(360 / n) * i} 50 50)"/>`).join('');
/** Motifs originaux dessinés pour ABC Creation. */
export const cliparts = [
  ['Étoile', 'Formes', g(`<polygon points="${pts(5, 46, 20)}" fill="#f7b733"/>`)],
  ['Cœur', 'Formes', g('<path d="M50 88C10 58 6 38 14 25c9-14 28-12 36 4 8-16 27-18 36-4 8 13 4 33-36 63z" fill="#f0368b"/>')],
  ['Éclat', 'Formes', g(`<polygon points="${pts(16, 47, 36)}" fill="#d6247f"/>`)],
  ['Ruban', 'Formes', g('<path d="M4 36h16v32H4l8-16zM96 36H80v32h16l-8-16z" fill="#8f1857"/><path d="M14 28h72v32H14z" fill="#d6247f"/>')],
  ['Soleil', 'Nature', g(`<polygon points="${pts(12, 47, 30)}" fill="#f7b733"/><circle cx="50" cy="50" r="24" fill="#f8722c"/>`)],
  ['Feuille', 'Nature', g('<path d="M14 86C10 40 40 12 88 12c2 46-24 78-66 68z" fill="#2f8f5b"/><path d="M14 90C30 60 50 40 74 26" stroke="#fff" stroke-width="3" fill="none"/>')],
  ['Fleur', 'Nature', g(`${petals(8, ['#f0368b', '#7a3fb0'], 11, 20, 26)}<circle cx="50" cy="50" r="13" fill="#f7b733"/>`)],
  ['Montagne', 'Nature', g('<circle cx="70" cy="28" r="13" fill="#f7b733"/><path d="M4 84 36 28l18 30 10-14 32 40z" fill="#2866c4"/><path d="M36 28l11 18-8-3-6 6-7-4z" fill="#fff"/>')],
  ['Vague', 'Nature', g('<path d="M4 70c12-44 52-52 66-28-14-4-24 4-22 14 6-8 22-6 24 6 4 4 14 6 24 2v20H4z" fill="#17a9bd"/>')],
  ['Rosace', 'Orient', g(`<polygon points="${pts(8, 47, 34)}" fill="#0b7f92"/><polygon points="${pts(8, 33, 22)}" fill="#fff"/><polygon points="${pts(8, 22, 13)}" fill="#e2531b"/>`)],
  ['Carreau', 'Orient', g(`<rect x="6" y="6" width="88" height="88" fill="#2866c4"/>${petals(4, ['#fff'], 9, 20, 22)}<circle cx="50" cy="50" r="9" fill="#f7b733"/><path d="M6 6h20L6 26zM94 6H74l20 20zM6 94h20L6 74zM94 94H74l20-20z" fill="#f7b733"/>`)],
  ['Café', 'Humour', g('<path d="M18 38h52v28a18 18 0 0 1-18 18H36a18 18 0 0 1-18-18z" fill="#7a3fb0"/><path d="M70 44h6a10 10 0 0 1 0 22h-6" stroke="#7a3fb0" stroke-width="6" fill="none"/><path d="M32 30c-5-7 5-9 0-17M46 30c-5-7 5-9 0-17M60 30c-5-7 5-9 0-17" stroke="#f8722c" stroke-width="4" fill="none" stroke-linecap="round"/>')],
  ['Éclair', 'Humour', g('<polygon points="58,4 18,56 44,56 38,96 82,40 54,40" fill="#f7b733"/>')],
  ['Couronne', 'Famille', g('<path d="M10 76 6 30l24 18 20-32 20 32 24-18-4 46z" fill="#f7b733"/><circle cx="50" cy="60" r="6" fill="#d6247f"/>')],
  ['Ballon', 'Sport', g('<circle cx="50" cy="50" r="45" fill="#fff" stroke="#0b1f4b" stroke-width="4"/><polygon points="50,33 66,45 60,64 40,64 34,45" fill="#0b1f4b"/><path d="M50 33V7M66 45l25-8M60 64l16 23M40 64 24 87M34 45 9 37" stroke="#0b1f4b" stroke-width="4"/>')],
  ['Médaille', 'Sport', g('<path d="M30 4h16l8 30H40zM70 4H54l-8 30h14z" fill="#2866c4"/><circle cx="50" cy="64" r="30" fill="#f7b733"/><polygon points="50,46 55,58 68,59 58,67 61,80 50,73 39,80 42,67 32,59 45,58" fill="#fff"/>')],
].map(([name, category, svg]) => ({ name, category, svg, rights: 'Motif original ABC Creation', active: true }));
export const promos = [{ code: 'BIENVENUE10', type: 'percent', value: 10, minimum: 50, active: true, uses: 0 }];

/** Commandes et devis fictifs pour découvrir le tableau de bord. */
export function demoActivity(list, conf, { priceLine, priceCart, round }, now = Date.now()) {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), pick = (a) => a[Math.floor(rnd() * a.length)];
  const people = [['Amine', 'Exemple', ''], ['Salma', 'Exemple', ''], ['Karim', 'Exemple', 'Café Exemple'], ['Ines', 'Exemple', ''], ['Yassine', 'Exemple', 'Société Exemple'], ['Nour', 'Exemple', 'Association Exemple']];
  const cities = ['Tunis', 'Ariana', 'Sousse', 'Sfax', 'Nabeul', 'Monastir'];
  const orders = [], sellable = list.filter((p) => !p.quoteOnly);
  for (let n = 0; n < 64; n++) {
    const age = Math.floor(Math.pow(rnd(), 1.25) * 85), date = new Date(now - age * 864e5 - rnd() * 6e7), [firstName, lastName, company] = pick(people), city = pick(cities);
    const items = Array.from({ length: 1 + Math.floor(rnd() * 2) }, () => {
      const p = pick(sellable), v = pick(p.variants), custom = rnd() < 0.6, z = p.zones[0], line = { color: v.color, sizes: { [v.size]: 1 + Math.floor(rnd() * rnd() * 14) }, option: p.options[0]?.label || '', technique: custom ? p.techniques[0] : '',
        zones: custom ? { [z.key]: [{ id: 'a', type: 'text', text: pick(['Équipe 2026', 'Bonne année', 'Ensemble', 'Made in Tunisia']), font: 'Poppins', fill: v.color === 'Blanc' || v.color === 'Naturel' || v.color === 'Jaune' ? '#0b1f4b' : '#ffffff', bold: true, size: z.widthCm / 7, x: z.widthCm / 2, y: z.heightCm / 3, w: z.widthCm * 0.8, h: z.widthCm / 6, rot: 0, align: 'center' }] } : {} };
      const c = priceLine(p, line, conf);
      return { product: p._id, name: p.name, reference: p.reference, slug: p.slug, category: p.categoryName, art: p.art, hex: v.hex, ...line, previews: {}, qty: c.qty, unit: c.unit, total: c.total, marking: c.marking, discountPct: c.discountPct, customized: c.customized };
    });
    const totals = priceCart(items, { settings: conf, shipping: 'home' }), custom = totals.customized;
    const status = age > 12 ? (rnd() < 0.07 ? 'cancelled' : 'delivered') : age > 6 ? pick(['shipped', 'delivered', 'preparing']) : age > 2 ? pick(['confirmed', 'preparing', 'proof']) : pick(['received', 'confirmed']);
    const plan = custom ? 'deposit' : pick(['full', 'delivery']), payments = [], pay = (amount, kind, method, d) => payments.push({ date: new Date(Math.min(now, d)), amount: round(amount), kind, method, reference: `EX-${n}-${payments.length}` });
    if (status !== 'received' && status !== 'cancelled') { if (custom) pay(totals.deposit, 'deposit', 'Carte bancaire', +date + 6e5); else if (plan === 'full') pay(totals.total, 'full', 'Carte bancaire', +date + 6e5); }
    if (status === 'delivered') { if (custom) pay(totals.total - totals.deposit, 'balance', 'Livraison', +date + 4 * 864e5); else if (plan === 'delivery') pay(totals.total, 'full', 'Livraison', +date + 4 * 864e5); }
    orders.push({ createdAt: date, updatedAt: date, status, customer: { firstName, lastName, company, email: `${firstName.toLowerCase()}@exemple.tn`, phone: '00 000 000', taxId: '' }, address: { street: 'Adresse fictive', city, region: city, zip: '1000' }, shippingAddress: { street: 'Adresse fictive', city, region: city, zip: '1000' }, shippingMode: 'home', items, totals, payments, paymentPlan: plan, visualChecked: !['received', 'confirmed', 'proof'].includes(status), proof: { status: status === 'proof' ? 'sent' : 'none', version: status === 'proof' ? 1 : 0 }, history: [{ status: 'received', date }], stockState: ['shipped', 'delivered'].includes(status) ? 'shipped' : status === 'cancelled' ? 'released' : 'reserved' });
  }
  orders.sort((a, b) => a.createdAt - b.createdAt);
  const quotes = ['received', 'received', 'pricing', 'sent', 'accepted', 'accepted', 'refused'].map((status, n) => {
    const p = list[(n * 5 + 2) % list.length], v = p.variants[0], [firstName, lastName, company] = people[(n % 2) * 2 + 2], qty = 100 + n * 50, unit = round(p.price * 0.8), priced = !['received', 'pricing'].includes(status);
    const item = { product: p._id, name: p.name, reference: p.reference, slug: p.slug, category: p.categoryName, art: p.art, hex: v.hex, color: v.color, sizes: { [v.size]: qty }, option: p.options[0]?.label || '', technique: p.techniques[0], zones: {}, previews: {}, qty, unit, total: round(unit * qty), customized: true };
    return { createdAt: new Date(now - (n * 5 + 1) * 864e5), status, customer: { firstName, lastName, company, email: `${firstName.toLowerCase()}@exemple.tn`, phone: '00 000 000', taxId: '' }, address: { street: 'Adresse fictive', city: 'Tunis', region: 'Tunis', zip: '1000' }, items: [item], note: 'Logo sur une face, livraison avant la fin du mois.', shipping: 0, comments: [], ...(priced && { totals: priceCart([item], { settings: { ...conf, shippingFee: 0 } }), validUntil: new Date(now + 10 * 864e5) }) };
  });
  return { orders, quotes };
}
