import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../lib/api.js';
import { useLoad } from '../lib/store.jsx';
import { Icon, ProductCard } from './ui.jsx';

/** Section VIP de l'accueil : une marque par onglet et une rangée de produits qui défile. Absente si la catégorie VIP est vide. */
export function Vip() {
  const { data } = useLoad(() => api.get('/vip'), []), [tab, setTab] = useState(0), [edge, setEdge] = useState({ start: true, end: true }), row = useRef(null);
  const brands = data?.brands || [], items = brands[tab]?.items || [];
  const look = () => { const r = row.current; if (r) setEdge({ start: r.scrollLeft < 4, end: r.scrollLeft + r.clientWidth > r.scrollWidth - 4 }); };
  useEffect(() => { if (row.current) row.current.scrollLeft = 0; look(); window.addEventListener('resize', look); return () => window.removeEventListener('resize', look); }, [tab, data]);
  if (!brands.length) return null;
  const move = (d) => row.current.scrollBy({ left: d * row.current.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  const keys = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const i = (tab + d + brands.length) % brands.length; setTab(i); e.currentTarget.querySelectorAll('[role=tab]')[i].focus(); };
  return <section className="wrap vip" aria-labelledby="vip-titre">
    <div className="vip-head"><span className="vip-mark"><Icon n="gem" size={46} /></span><div>
      <div className="vip-title"><h2 id="vip-titre">VIP</h2><Link to={`/boutique?cat=${data.slug}`}>Tout voir</Link></div>
      <div className="vip-tabs" role="tablist" aria-label="Marques" onKeyDown={keys}>{brands.map((b, i) => <button key={b.name} role="tab" id={`vip-${i}`} aria-controls="vip-produits" aria-selected={i === tab} tabIndex={i === tab ? 0 : -1} onClick={() => setTab(i)}>{b.name}</button>)}</div>
    </div></div>
    <div className="vip-body" id="vip-produits" role="tabpanel" aria-labelledby={`vip-${tab}`}>
      {!(edge.start && edge.end) && <div className="vip-nav"><button aria-label="Produits précédents" disabled={edge.start} onClick={() => move(-1)}><Icon n="left" size={18} /></button><button aria-label="Produits suivants" disabled={edge.end} onClick={() => move(1)}><Icon n="right" size={18} /></button></div>}
      <div className="vip-row" ref={row} onScroll={look}>{items.map((p) => <ProductCard key={p.slug} p={p} />)}</div>
    </div>
  </section>;
}
