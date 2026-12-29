import { Link } from 'react-router';
import { useShop } from '../lib/store.jsx';
import { sideIcons } from '../lib/icons.js';
import { Icon } from './ui.jsx';

/** Barre d'icônes de l'accueil : à droite de l'écran, ou en rangée sous la bannière sur téléphone. L'icône VIP descend jusqu'à la section VIP. */
export function SideCats() {
  const { categories } = useShop(), list = sideIcons(categories).filter((c) => c.count && !c.iconHidden).slice(0, 9);
  if (!list.length) return null;
  const jump = (e) => { const s = document.querySelector('.vip'); if (!s || e.metaKey || e.ctrlKey) return; e.preventDefault(); s.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  return <nav className="side-cats" aria-label="Catégories">{list.map((c) => <Link key={c.slug} to={`/boutique?cat=${c.slug}`} style={{ '--c': c.tone }} onClick={c.vip ? jump : undefined}><i><Icon n={c.icon} size={26} /></i><span>{c.vip ? 'VIP' : c.name}</span></Link>)}</nav>;
}
