import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { asset } from '../lib/api.js';
import { Icon, Picture, Price } from './ui.jsx';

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
}
