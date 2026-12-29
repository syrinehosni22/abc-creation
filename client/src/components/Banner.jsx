import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { asset } from '../lib/api.js';
import { Icon, Picture } from './ui.jsx';

<<<<<<< Updated upstream
/** Bannière d'accueil : les articles choisis dans l'administration, un par un, avec un bouton vers la page du produit. */
export function BannerSlides({ items }) {
  const [at, setAt] = useState(0), [hold, setHold] = useState(false), [paused, setPaused] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const n = items.length, many = n > 1, go = (i) => setAt((i + n) % n), stop = paused || hold || !many;
  useEffect(() => { if (stop) return undefined; const t = setTimeout(() => { if (!document.hidden) setAt((i) => (i + 1) % n); }, 5500); return () => clearTimeout(t); }, [at, stop, n]);
  return <div className="wrap slides" role="region" aria-roledescription="carrousel" aria-label="Produits à la une" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={(e) => e.target.matches(':focus-visible') && setHold(true)} onBlur={() => setHold(false)}>
    <div className="hero-txt"><h1 className="tagline">Vos idées méritent de la couleur</h1>
      <div className="stack" aria-live={stop ? 'polite' : 'off'}>{items.map((p, i) => <div key={p.slug} className={i === at ? 'slide on' : 'slide'} aria-hidden={i !== at}>
        <h2>{p.name}</h2><Price p={p} /><div className="row"><Link className="btn big" to={`/produit/${p.slug}`}>{p.quoteOnly ? 'Demander un devis' : 'Acheter'}</Link>{p.customizable && <Link className="btn big ghost" to={`/personnaliser/${p.slug}`}>Personnaliser</Link>}</div>
      </div>)}</div>
      {many && <div className="slide-nav"><button className="icon" aria-label="Produit précédent" onClick={() => go(at - 1)}><Icon n="left" /></button>{items.map((p, i) => <button key={p.slug} className="pip" aria-label={`Produit ${i + 1} sur ${n} : ${p.name}`} aria-current={i === at} onClick={() => setAt(i)}><i /></button>)}<button className="icon" aria-label="Produit suivant" onClick={() => go(at + 1)}><Icon n="right" /></button><button className="icon" aria-label={paused ? 'Lancer le défilement' : 'Arrêter le défilement'} onClick={() => setPaused(!paused)}><Icon n={paused ? 'play' : 'pause'} size={18} /></button></div>}
    </div>
    <div className="hero-art stack">{items.map((p, i) => <Link key={p.slug} tabIndex={-1} aria-hidden="true" to={`/produit/${p.slug}`} className={`slide ${i === at ? 'on' : ''} ${p.cut ? 'cutout' : p.photo ? 'framed' : 'drawn'}`}>{p.photo ? <img src={asset(p.photo)} alt="" /> : <Picture p={p} alt="" />}</Link>)}</div>
  </div>;
=======
const Shot = ({ p }) => (p.photo ? <img src={asset(p.photo)} alt="" draggable="false" /> : <Picture p={p} alt="" />);
/** Fond assorti au produit ; bleu clair de la marque pour un article noir, gris ou blanc. */
const tint = (hue) => ({ '--h': hue ?? 207, '--s': hue == null ? '42%' : '52%' });

/** Bannière d'accueil pleine largeur : des images seules, qui glissent sur le côté. Un clic ouvre le produit. */
export function BannerSlides({ items }) {
  const [{ at, from, dir }, setPos] = useState({ at: 0, from: null, dir: 1 }), [hold, setHold] = useState(false), touch = useRef(null);
  const [paused, setPaused] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const n = items.length, many = n > 1, stop = paused || hold || !many;
  const go = (to, d) => setPos((s) => { const i = (to + n) % n; return i === s.at ? s : { at: i, from: s.at, dir: d }; });
  useEffect(() => { if (stop) return undefined; const t = setInterval(() => { if (!document.hidden) setPos((s) => ({ at: (s.at + 1) % n, from: s.at, dir: 1 })); }, 5500); return () => clearInterval(t); }, [at, stop, n]);
  const swipe = (e) => { const s = touch.current, x = e.changedTouches[0]; touch.current = null; if (!s || !many) return; const dx = x.clientX - s.x; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(x.clientY - s.y) * 1.5) go(at + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); };
  return <section className="show" role="region" aria-roledescription="carrousel" aria-label="Produits à la une" style={{ '--d': dir }} onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={(e) => e.target.matches(':focus-visible') && setHold(true)} onBlur={() => setHold(false)}
    onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }} onTouchEnd={swipe}>
    <h1 className="sr-only">ABC Creation : objets et textiles personnalisés</h1>
    <div className="show-track" aria-live={stop ? 'polite' : 'off'}>{items.map((p, i) => {
      const scene = p.photo && !p.cut, others = scene ? [] : (p.others || []).slice(0, 4);
      return <Link key={p.slug} to={`/produit/${p.slug}`} aria-label={p.name} aria-hidden={i !== at} tabIndex={i === at ? 0 : -1} draggable="false" className={`show-slide ${scene ? 'scene' : `n${others.length + 1}`} ${i === at ? `on ${from == null ? '' : 'in'}` : i === from ? 'out' : ''}`} style={tint(p.hue)}>
        {others.map((o, k) => <span key={o.slug} className={`mate s${k + 1}`}><Shot p={o} /></span>)}<span className="main"><Shot p={p} /></span>
      </Link>;
    })}</div>
    {many && <><button className="show-arrow prev" aria-label="Produit précédent" onClick={() => go(at - 1, -1)}><Icon n="left" size={34} /></button><button className="show-arrow next" aria-label="Produit suivant" onClick={() => go(at + 1, 1)}><Icon n="right" size={34} /></button>
      <div className="show-dots">{items.map((p, i) => <button key={p.slug} aria-label={`Produit ${i + 1} sur ${n} : ${p.name}`} aria-current={i === at} onClick={() => go(i, i > at ? 1 : -1)}><i /></button>)}<button aria-label={paused ? 'Lancer le défilement' : 'Arrêter le défilement'} onClick={() => setPaused(!paused)}><Icon n={paused ? 'play' : 'pause'} size={17} /></button></div></>}
  </section>;
>>>>>>> Stashed changes
}
