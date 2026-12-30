// Articles créés à partir de photos envoyées par la boutique. Ils arrivent masqués et sans prix : l'équipe complète la fiche puis la met en ligne.
const zones = (l) => l.map(([key, label, widthCm, heightCm, x, y, w, rot = 0]) => ({ key, label, widthCm, heightCm, area: { x, y, w, rot } }));
/** like : article du catalogue dont on reprend la catégorie. */
export const NEW_ITEMS = [
  { photo: 'trophee.webp', like: 'TRH_014', reference: 'ABC-TROPHEE-GOUTTE', name: 'Trophée en cristal forme goutte sur socle noir', slug: 'trophee-cristal-goutte-socle-noir', art: 'trophy', material: 'Cristal', techniques: ['gravure', 'uv'],
    description: 'Trophée en cristal taillé en forme de goutte, posé sur un socle noir brillant. Le cristal et le socle se personnalisent : nom, titre, logo ou date.', color: ['Transparent', '#eef2f7'], zones: zones([['face', 'Cristal', 9, 10, 50, 44.6, 38], ['socle', 'Socle', 13, 0.75, 50, 89, 64]]) },
  { photo: 'porte-cles-ecrin.webp', like: 'S24310', reference: 'ABC-PORTECLES-ECRIN', name: 'Porte-clés métal et similicuir en écrin', slug: 'porte-cles-metal-similicuir-ecrin', art: 'keyring', material: 'Métal et similicuir', techniques: ['gravure', 'uv'],
    description: 'Porte-clés à plaque en métal brossé et lanière en similicuir noir, présenté dans son écrin noir. La plaque et la lanière se personnalisent.', color: ['Noir', '#1c1d22'], zones: zones([['face', 'Plaque', 3, 1.4, 49.5, 48.3, 20], ['laniere', 'Lanière', 2.5, 1.3, 71, 48.3, 16]]) },
  { photo: 'coffret-parfum.webp', like: 'NP05_OWS', reference: 'ABC-COFFRET-PARFUM', name: 'Coffret diffuseur à bâtonnets et bougie', slug: 'coffret-diffuseur-batonnets-bougie', art: 'giftset', material: 'Verre', techniques: ['uv'],
    description: 'Coffret noir réunissant un diffuseur de parfum à bâtonnets et une bougie dans son pot assorti. Le flacon et le pot se personnalisent avec un nom, un message ou un logo.', color: ['Noir', '#1c1d22'], zones: zones([['face', 'Flacon', 5, 3.2, 32.7, 52.9, 18], ['bougie', 'Bougie', 4.5, 3.5, 64, 52.3, 16]]) },
];
