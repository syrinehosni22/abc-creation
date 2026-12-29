// Icônes de la barre des catégories : choisies dans l'administration, sinon d'après le nom de la catégorie.
export const CAT_ICONS = [['gem', 'Diamant'], ['gift', 'Cadeau'], ['pen', 'Stylo'], ['book', 'Carnet'], ['bottle', 'Gourde'], ['mug', 'Mug'], ['bag', 'Sac'], ['briefcase', 'Mallette'], ['shirt', 'T-shirt'], ['usb', 'Clé USB'], ['phone2', 'Téléphone'], ['key', 'Porte-clés'], ['car', 'Voiture'], ['sun', 'Soleil'], ['badge', 'Badge'], ['house', 'Maison'], ['brush', 'Pinceau'], ['tag', 'Étiquette'], ['box', 'Boîte']];
const RULES = [[/\bvip\b/, 'gem'], [/coffret|cadeau/, 'gift'], [/stylo|ecriture|\bpen/, 'pen'], [/usb/, 'usb'], [/tech|powerbank|enceinte|electronique/, 'phone2'], [/notebook|carnet|agenda|conferencier/, 'book'], [/mug|sublimation|tasse/, 'mug'], [/gourde|bouteille|isotherme/, 'bottle'], [/maroquinerie|bagagerie|porte-document/, 'briefcase'], [/textile|t-shirt|polo|vetement|casquette/, 'shirt'], [/voiture|auto/, 'car'], [/plage|ete|loisir/, 'sun'], [/cles?\b|poche/, 'key'], [/evenement|laniere|badge/, 'badge'], [/sac/, 'bag'], [/bureau/, 'book'], [/maison|cuisine/, 'house'], [/impression|print/, 'brush'], [/promo|destock/, 'tag']];
const COLORS = ['#d6117c', '#e2531b', '#5f2d95', '#0b7f92', '#0b1f4b', '#a86c00', '#1c7a4a', '#c02637'], MAIN = '#0076cc';
const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const isVip = (c) => /\bvip\b/i.test(c.name);
/** Catégories principales avec leur icône et leur couleur, la VIP en premier. */
export function sideIcons(all) {
  const vip = all.find((c) => isVip(c) && !c.parent) || all.find(isVip), rest = all.filter((c) => !c.parent && c !== vip);
  return [...(vip ? [vip] : []), ...rest].map((c, i) => ({ ...c, vip: c === vip, icon: c.icon || RULES.find(([rx]) => rx.test(plain(c.name)))?.[1] || 'box', tone: c.iconColor || (c === vip ? MAIN : COLORS[(vip ? i - 1 : i) % COLORS.length]) }));
}
