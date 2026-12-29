import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { areaOf, artUrl, isLight, surfaceOf } from '../lib/art.js';
import { asset, dt, pub } from '../lib/api.js';
import { useShop } from '../lib/store.jsx';
import { promoActive } from '../lib/domain.js';

const P = {
  cart: 'M3 4h2.5l2.2 11.2a1.5 1.5 0 0 0 1.5 1.3h7.9a1.5 1.5 0 0 0 1.5-1.2L20.5 8H6.4M9.5 20.5h.01M17 20.5h.01', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c.6-4 3.8-6 8-6s7.400 2 8 6', search: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500 21 21', heart: 'M12 20.500C5 15.500 3 11.500 3.500 8.500 4.200 4.500 9.500 3.500 12 8c2.500-4.500 7.800-3.500 8.500.5.5 3-1.500 7-8.500 12z',
  drop: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11zM9 14.500a3 3 0 0 0 3 3', bell: 'M6 16.500V11a6 6 0 1 1 12 0v5.500l2 2H4zM10 21h4M12 5V2.500', pause: 'M8 5v14M16 5v14', play: 'M7 4.500v15l12-7.500z',
  facebook: 'M14 21v-8h3l.500-3.500H14V7.500c0-1.200.500-2 2-2h1.700V2.600C17.200 2.500 16.300 2.400 15.300 2.400c-2.800 0-4.700 1.600-4.700 4.600v2.500H7.500V13h3.100v8', instagram: 'M7.500 3h9A4.500 4.500 0 0 1 21 7.500v9a4.500 4.500 0 0 1-4.500 4.500h-9A4.500 4.500 0 0 1 3 16.500v-9A4.500 4.500 0 0 1 7.500 3zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM17.200 6.800h.010', whatsapp: 'M3.500 20.500l1.300-4.300A8.700 8.700 0 1 1 8 19.300zM9 8c-.700 3.500 3.500 7.700 7 7l.500-1.700-2.200-1.100-1 1c-1.200-.500-2-1.300-2.500-2.500l1-1L10.700 7.500z',
  picture: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5M15.500 9h.010',
  upload: 'M12 16V4M7 9l5-5 5 5M4 16v4h16v-4',
  gem: 'M7 9h10l3 4-8 8-8-8zM4 13h16M9.500 13l2.500 8 2.500-8M7 9l2.500 4L12 9l2.500 4L17 9M12 2.500v3M6.500 3.800l1.300 2.400M17.500 3.800l-1.300 2.400',
  list: 'M9 6h11M9 12h11M9 18h11M4.500 6h.010M4.500 12h.010M4.500 18h.010', help: 'M12 2.500a9.500 9.500 0 1 0 0 19 9.500 9.500 0 0 0 0-19zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM5.300 5.300l3.900 3.900M14.800 14.800l3.900 3.900M18.700 5.300l-3.900 3.900M9.200 14.800l-3.900 3.900',
  gift: 'M3.5 8h17v4h-17zM5 12v8.500h14V12M12 8v12.500M12 8C9 8 7 7 7 5.200 7 3 10.500 2.500 12 8zM12 8c3 0 5-1 5-2.800C17 3 13.500 2.500 12 8z', pen: 'M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19zM13.500 7l3.500 3.500M5 15.500 8.500 19', book: 'M6 3h13v18H6zM9 3v18M4 7h3M4 12h3M4 17h3M12 8h4', bottle: 'M9.500 2.500h5v3h-5zM9.500 5.500C9.500 8 7.500 8.500 7.500 11v10.500h9V11c0-2.500-2-3-2-5.500M7.500 12.500h9M7.500 17.500h9', mug: 'M4 7h12v11a2.500 2.500 0 0 1-2.500 2.500h-7A2.500 2.500 0 0 1 4 18zM16 9.500h2a2.500 2.500 0 0 1 2.500 2.500v1.500A2.500 2.500 0 0 1 18 16h-2M8 2v2.500M12 2v2.500', bag: 'M5 8h14l1 13H4zM8.500 11V6.500a3.500 3.500 0 0 1 7 0V11', briefcase: 'M3 7.500h18v12.500H3zM8.500 7.500V4h7v3.500M3 13h18M12 11.500v3', usb: 'M8 9h8v10.500a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2zM9.500 9V2.500h5V9M11.500 5.200h1M12 14v3', phone2: 'M7 2.500h10v19H7zM11 18.500h2M10.500 5h3', key: 'M12 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 10v3M8.500 13h7v8h-7zM11 16h2', car: 'M3 17v-4.500l2-1L7 6.500h10l2 5 2 1V17zM5 11.500h14M5 17v2.500h2.500V17M16.500 17v2.500H19V17M6.500 14.300h1.500M16 14.300h1.500', sun: 'M12 16.500a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9zM12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.700 1.700M17.300 17.300 19 19M19 5l-1.700 1.700M6.700 17.300 5 19', badge: 'M8 2l4 6 4-6M5.500 8h13v13.500h-13zM12 15a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8.500 18.500c1-2.500 6-2.500 7 0', house: 'M3 11.500 12 3.500l9 8M5.500 9.500V20.500h13V9.500M10 20.500v-6h4v6', menu: 'M4 6h16M4 12h16M4 18h16', close: 'M5 5l14 14M19 5 5 19', truck: 'M2 6h12v11H2zM14 10h4l4 4v3h-8M6.500 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17.500 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', card: 'M3 5.500h18v13H3zM3 10h18M7 15h4', brush: 'M20 4 9.500 14.500M9.500 14.500c-3-1-5 .5-5 3 0 1.500-1 2.500-2 3 4 1 8.500 0 8.500-4 0-.8-.5-1.500-1.500-2zM20 4l-6 9-2-2z', quote: 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h5',
  right: 'M9 5l7 7-7 7', left: 'M15 5l-7 7 7 7', down: 'M5 9l7 7 7-7', up: 'M12 20V5M5 12l7-7 7 7', check: 'M4 12.500 9.500 18 20 6.500', trash: 'M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13', phone: 'M5 3h4l2 5-2.500 1.500a12 12 0 0 0 6 6L16 13l5 2v4c0 1-1 2-2 2A16 16 0 0 1 3 5c0-1 1-2 2-2z', mail: 'M3 5.500h18v13H3zM3 6.500l9 7 9-7', pin: 'M12 21c5-6 7-9 7-12a7 7 0 1 0-14 0c0 3 2 6 7 12zM12 11.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.500 2',
  text: 'M5 6V4h14v2M12 4v16M9 20h6', image: 'M3 4h18v16H3zM3 16l5-5 5 5 3-3 5 5M15.500 9.500h.01', shapes: 'M8 3l5 8H3zM17 21a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 14h6v6H4z', layers: 'M12 3 2.500 8.500 12 14l9.500-5.500zM3 13l9 5.500 9-5.500', undo: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3', copy: 'M8 8h12v12H8zM16 8V4H4v12h4', lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4', unlock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 7.500-2', shirt: 'M8 3 2.500 6.500 5 11l2-1v11h10V10l2 1 2.500-4.500L16 3c-1 3-7 3-8 0z', qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2M20 14v2M14 20h2M18 18h2v2',
  share: 'M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.700 10.500l6.600-4M8.700 13.500l6.600 4', save: 'M4 4h13l3 3v13H4zM8 4v5h7V4M8 20v-6h8v6', chart: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6', box: 'M12 3l8.500 4.500v9L12 21l-8.500-4.500v-9zM3.500 7.500 12 12l8.500-4.500M12 12v9', users: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c.5-3.500 3-5.500 6.500-5.500s6 2 6.500 5.500M16 4.500a3.500 3.500 0 0 1 0 6.500M18 14.800c2 .7 3.200 2.500 3.500 5.200', gear: 'M12 15.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100', tag: 'M3 3h8l10 10-8 8L3 11zM7.500 7.500h.01', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', export: 'M12 3v12M7 10l5 5 5-5M4 20h16', alert: 'M12 3 2 20.500h20zM12 9.500v5M12 17.500h.01', flip: 'M12 3v18M9 7 3 17h6zM15 7l6 10h-6z', crop: 'M6 2v16h16M2 6h16v16', wand: 'M4 20 15 9M14 4v3M19 9h-3M18.500 4.500 17 6M20 14v2M9 3v2', eye: 'M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
};
export const Icon = ({ n, size = 20 }) => <svg className="ic" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n]} /></svg>;

/** Photo du produit, ou illustration teintée portant le « ABC » du logo. */
export function Picture({ p, hex, preview, print = true, view = 'face', alt }) {
  if (preview) return <span className="pic"><img src={preview} alt={alt || p.name} /></span>;
  if (p.photos?.length) return <span className="pic photo"><img src={asset(p.photos[0])} alt={alt || p.name} loading="lazy" /></span>;
  const color = hex || p.hex || p.variants?.[0]?.hex || '#ffffff';
  const zone = p.zones?.find?.((z) => z.key === view) || p.zones?.[0];
  const a = print && p.customizable !== false && zone?.widthCm && areaOf(p.art, zone), w = a && Math.min(a.w, a.h * 2.4) * 0.92;
  return <span className="pic"><img src={artUrl(p.art, color, view)} alt={alt || p.name} />{a && <img className="print" src={pub("abc.webp")} alt="" style={{ left: `${(a.cx - w / 2) / 4}%`, top: `${(a.cy - w * 0.2285) / 4}%`, width: `${w / 4}%`, transform: a.rot ? `rotate(${a.rot}deg)` : undefined, filter: isLight(surfaceOf(p.art, color)) ? undefined : 'brightness(1.35)' }} />}</span>;
}
/** Vraies photos des produits en ligne, en alternant les catégories. Vide tant qu'aucun produit n'a de photo. */
export const realPhotos = (cats, n) => { const l = cats.filter((c) => !c.parent && c.photos?.length).sort((a, b) => b.count - a.count), out = []; for (let k = 0; k < 8; k++) for (const c of l) if (c.photos[k] && !out.includes(c.photos[k])) out.push(c.photos[k]); return out.slice(0, n); };
export const pctOff = (p) => Math.round((1 - p.promoPrice / p.price) * 100);
export const Price = ({ p }) => (p.quoteOnly ? <span className="price">Sur devis</span> : promoActive(p) ? <span className="price">{dt(p.promoPrice)} <del>{dt(p.price)}</del></span> : <span className="price">{dt(p.price)}</span>);
export const Flags = ({ p }) => <span className="flags">{p.isNew && <b className="flag new">Nouveau</b>}{promoActive(p) && <b className="flag promo">-{pctOff(p)} %</b>}</span>;
export function ProductCard({ p, wide }) {
  const { fav, toggleFav } = useShop(), on = fav.includes(p.slug), colors = [...new Map(p.variants.map((v) => [v.color, v.hex])).entries()];
  return <article className={wide ? 'card wide' : 'card'}>
    <Link to={`/produit/${p.slug}`} className="card-pic"><Picture p={p} /><Flags p={p} /></Link>
    <button className={on ? 'fav on' : 'fav'} aria-pressed={on} aria-label={on ? `Retirer ${p.name} des favoris` : `Ajouter ${p.name} aux favoris`} onClick={() => toggleFav(p.slug)}><Icon n="heart" /></button>
    <div className="card-txt"><h3><Link to={`/produit/${p.slug}`}>{p.name}</Link></h3><Price p={p} />
      <span className="dots" aria-label={`${colors.length} couleur${colors.length > 1 ? 's' : ''}`}>{colors.slice(0, 6).map(([c, h]) => <i key={c} style={{ background: h }} title={c} />)}{colors.length > 6 && <small>+{colors.length - 6}</small>}</span>
      <Link className="card-go" to={p.customizable && !p.quoteOnly ? `/personnaliser/${p.slug}` : `/produit/${p.slug}`}>{p.customizable && !p.quoteOnly ? 'Personnaliser' : 'Voir le produit'}</Link></div>
  </article>;
}
export const Loading = ({ what = 'Chargement' }) => <p className="loading" role="status"><span className="spin" /> {what}…</p>;
export const Failed = ({ error, retry }) => <div className="empty" role="alert"><Icon n="alert" size={36} /><p>{error?.message || error}</p>{retry && <button className="btn" onClick={retry}>Réessayer</button>}</div>;
export const Empty = ({ children, to, label }) => <div className="empty"><img src={pub("abc.webp")} alt="" width="180" /><p>{children}</p>{to && <Link className="btn" to={to}>{label}</Link>}</div>;
export function Field({ label, hint, wide, children, ...p }) {
  const required = p.required ? <span aria-hidden="true"> *</span> : null;
  return <label className={wide ? 'field wide' : 'field'}><span>{label}{required}</span>{children || (p.rows ? <textarea {...p} /> : <input {...p} />)}{hint && <small>{hint}</small>}</label>;
}
export const Badge = ({ tone, children }) => <span className={`badge ${tone || ''}`}>{children}</span>;
export function Qty({ value, onChange, min = 0, max = 100000, label }) {
  const set = (v) => onChange(Math.max(min, Math.min(max, Math.round(Number(v)) || 0)));
  return <span className="qty"><button type="button" aria-label={`Diminuer ${label}`} onClick={() => set(value - 1)} disabled={value <= min}><Icon n="minus" size={14} /></button><input inputMode="numeric" aria-label={label} value={value} onChange={(e) => set(e.target.value.replace(/\D/g, ''))} onFocus={(e) => e.target.select()} /><button type="button" aria-label={`Augmenter ${label}`} onClick={() => set(value + 1)}><Icon n="plus" size={14} /></button></span>;
}
export function Dialog({ title, onClose, children, wide }) {
  const ref = useRef(null);
  useEffect(() => { const d = ref.current; d.showModal(); return () => d.close(); }, []);
  return <dialog ref={ref} className={wide ? 'dialog wide' : 'dialog'} onCancel={(e) => { e.preventDefault(); onClose(); }} onMouseDown={(e) => e.target === ref.current && onClose()}><div className="dialog-in"><header><h2>{title}</h2><button className="icon" aria-label="Fermer" onClick={onClose}><Icon n="close" /></button></header>{children}</div></dialog>;
}
export function useConfirm() {
  const [ask, set] = useState(null);
  const confirm = (text, label = 'Confirmer') => new Promise((ok) => set({ text, label, ok }));
  const end = (v) => { ask.ok(v); set(null); };
  return [confirm, ask && <Dialog title="Confirmation" onClose={() => end(false)}><p>{ask.text}</p><div className="row end"><button className="btn ghost" onClick={() => end(false)}>Retour</button><button className="btn" onClick={() => end(true)}>{ask.label}</button></div></Dialog>];
}
export const Pager = ({ page, pages, go }) => pages > 1 && <nav className="pager" aria-label="Pages"><button className="icon" disabled={page <= 1} onClick={() => go(page - 1)} aria-label="Page précédente"><Icon n="left" /></button><span>Page {page} sur {pages}</span><button className="icon" disabled={page >= pages} onClick={() => go(page + 1)} aria-label="Page suivante"><Icon n="right" /></button></nav>;
export const Title = ({ children, side }) => <div className="title"><h2>{children}</h2>{side}</div>;
