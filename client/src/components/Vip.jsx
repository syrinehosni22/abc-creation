import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../lib/api.js';
import { useLoad } from '../lib/store.jsx';
import { Icon, ProductCard } from './ui.jsx';

/** Section VIP de l'accueil : une marque par onglet. La rangée avance seule d'un produit toutes les 1,5 seconde, puis passe à la marque suivante ; si le visiteur choisit une marque, elle y reste. Absente si la catégorie VIP est vide. */
export function Vip() {
  const { data } = useLoad(() => api.get('/vip'), []), [tab, setTab] = useState(0), [edge, setEdge] = useState({ start: true, end: true }), row = useRef(null), box = useRef(null), chosen = useRef(false), reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [paused, setPaused] = useState(reduced), [hold, setHold] = useState(false);
  const brands = data?.brands || [], items = brands[tab]?.items || [];
  const look = () => { const r = row.current; if (r) setEdge({ start: r.scrollLeft < 4, end: r.scrollLeft + r.clientWidth > r.scrollWidth - 4 }); };
  useEffect(() => { if (row.current) row.current.scrollLeft = 0; look(); const fit = () => { if (box.current) box.current.style.minHeight = ''; look(); }; window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit); }, [tab, data]);
  const n = brands.length, stop = paused || hold;
  useEffect(() => {
    if (stop || !n) return undefined;
    const t = setInterval(() => {
      const r = row.current, b = box.current?.getBoundingClientRect(); if (!r || document.hidden || b.bottom < 0 || b.top > window.innerHeight) return;
      if (r.scrollLeft + r.clientWidth < r.scrollWidth - 4) { const [a, c] = r.children; r.scrollBy({ left: c.offsetLeft - a.offsetLeft, behavior: 'smooth' }); return; }
      if (n > 1 && !chosen.current) { box.current.style.minHeight = `${b.height}px`; setTab((i) => (i + 1) % n); } else r.scrollTo({ left: 0, behavior: 'smooth' });
    }, 1500);
    return () => clearInterval(t);
  }, [stop, n, tab]);
  if (!n) return null;
  const pick = (i) => { chosen.current = true; setTab(i); };
  const move = (d) => row.current.scrollBy({ left: d * row.current.clientWidth, behavior: reduced() ? 'auto' : 'smooth' });
  const keys = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const i = (tab + d + n) % n; pick(i); e.currentTarget.querySelectorAll('[role=tab]')[i].focus(); };
  return <section className="wrap vip" aria-labelledby="vip-titre" ref={box} onMouseEnter={() => matchMedia('(hover:hover)').matches && setHold(true)} onMouseLeave={() => setHold(false)} onFocus={(e) => e.target.matches(':focus-visible') && setHold(true)} onBlur={() => setHold(false)} onTouchStart={() => setHold(true)} onTouchEnd={() => setHold(false)} onTouchCancel={() => setHold(false)}>
    <div className="vip-head"><span className="vip-mark"><Icon n="gem" size={46} /></span><div>
      <div className="vip-title"><h2 id="vip-titre">VIP</h2><Link to={`/boutique?cat=${data.slug}`}>Tout voir</Link></div>
      <div className="vip-tabs" role="tablist" aria-label="Marques" onKeyDown={keys}>{brands.map((b, i) => <button key={b.name} role="tab" id={`vip-${i}`} aria-controls="vip-produits" aria-selected={i === tab} tabIndex={i === tab ? 0 : -1} onClick={() => pick(i)}>{b.name}</button>)}</div>
    </div></div>
    <div className="vip-body" id="vip-produits" role="tabpanel" aria-labelledby={`vip-${tab}`}>
      <div className="vip-nav"><button className="vip-pause" aria-label={paused ? 'Lancer le défilement' : 'Arrêter le défilement'} onClick={() => setPaused(!paused)}><Icon n={paused ? 'play' : 'pause'} size={16} /></button><button aria-label="Produits précédents" disabled={edge.start} onClick={() => move(-1)}><Icon n="left" size={18} /></button><button aria-label="Produits suivants" disabled={edge.end} onClick={() => move(1)}><Icon n="right" size={18} /></button></div>
      <div className="vip-row" ref={row} onScroll={look}>{items.map((p) => <ProductCard key={p.slug} p={p} />)}</div>
    </div>
  </section>;
}
