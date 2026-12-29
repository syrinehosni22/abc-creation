import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { asset } from '../lib/api.js';
import { Icon, Picture } from './ui.jsx';

const Shot = ({ p }) => (p.photo ? <img src={asset(p.photo)} alt="" draggable="false" /> : <Picture p={p} alt="" />);
/** Fond assorti au produit ; bleu clair de la marque pour un article noir, gris ou blanc. */
const tint = (hue) => ({ '--h': hue ?? 207, '--s': hue == null ? '42%' : '52%' });

/** Bannière d'accueil pleine largeur : des images seules, qui glissent sur le côté. Un clic ouvre le produit. */
export function BannerSlides({ items }) {
  const [{ at, from, dir }, setPos] = useState({ at: 0, from: null, dir: 1 }), [hold, setHold] = useState(false), touch = useRef(null);
  const [paused, setPaused] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const n = items.length, many = n > 1, stop = paused || hold || !many;
  const go = (to, d) => setPos((s) => { const i = (to + n) % n; return i === s.at ? s : { at: i, from: s.at, dir: d }; });
  useEffect(() => { if (stop) return undefined; const t = setInterval(() => { if (!document.hidden) setPos((s) => ({ at: (s.at + 1) % n, from: s.at, dir: 1 })); }, 5000); return () => clearInterval(t); }, [at, stop, n]);
  const swipe = (e) => { const s = touch.current, x = e.changedTouches[0]; touch.current = null; if (!s || !many) return; const dx = x.clientX - s.x; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(x.clientY - s.y) * 1.5) go(at + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); };
  return <section className={`show ${items[at]?.image ? 'light' : ''} ${items.every((p) => p.image) ? 'pictures' : ''}`} role="region" aria-roledescription="carrousel" aria-label="À la une" style={{ '--d': dir }} onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={(e) => e.target.matches(':focus-visible') && setHold(true)} onBlur={() => setHold(false)}
    onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }} onTouchEnd={swipe}>
    <h1 className="sr-only">ABC Creation : objets et textiles personnalisés</h1>
    <div className="show-track" aria-live={stop ? 'polite' : 'off'}>{items.map((p, i) => {
      const on = i === at, move = on ? `on ${from == null ? '' : 'in'}` : i === from ? 'out' : '', common = { key: p.slug, 'aria-hidden': !on, draggable: 'false' };
      if (p.image) {
        const props = { ...common, className: `show-slide picture ${move}` }, { key, ...rest } = props, img = <img src={asset(p.photo)} alt={p.name || ''} draggable="false" />, label = { 'aria-label': p.name || `Image ${i + 1}`, tabIndex: on ? 0 : -1 };
        return !p.link ? <div key={key} {...rest}>{img}</div> : p.link.startsWith('/') ? <Link key={key} {...rest} {...label} to={p.link}>{img}</Link> : <a key={key} {...rest} {...label} href={p.link}>{img}</a>;
      }
      const scene = p.photo && !p.cut, others = scene ? [] : (p.others || []).slice(0, 4);
      return <Link key={p.slug} to={`/produit/${p.slug}`} aria-label={p.name} aria-hidden={!on} tabIndex={on ? 0 : -1} draggable="false" className={`show-slide ${scene ? 'scene' : `n${others.length + 1}`} ${move}`} style={tint(p.hue)}>
        {others.map((o, k) => <span key={o.slug} className={`mate s${k + 1}`}><Shot p={o} /></span>)}<span className="main"><Shot p={p} /></span>
      </Link>;
    })}</div>
    {many && <><button className="show-arrow prev" aria-label="Image précédente" onClick={() => go(at - 1, -1)}><Icon n="left" size={34} /></button><button className="show-arrow next" aria-label="Image suivante" onClick={() => go(at + 1, 1)}><Icon n="right" size={34} /></button>
      <div className="show-dots">{items.map((p, i) => <button key={p.slug} aria-label={`Image ${i + 1} sur ${n}${p.name ? ` : ${p.name}` : ''}`} aria-current={i === at} onClick={() => go(i, i > at ? 1 : -1)}><i /></button>)}<button aria-label={paused ? 'Lancer le défilement' : 'Arrêter le défilement'} onClick={() => setPaused(!paused)}><Icon n={paused ? 'play' : 'pause'} size={17} /></button></div></>}
  </section>;
}
