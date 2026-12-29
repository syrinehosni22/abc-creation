import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { api, asset, dt } from '../lib/api.js';
import { ART_NAMES, artUrl } from '../lib/art.js';
import { currentPrice } from '../lib/domain.js';
import { thumbOf } from '../lib/scene.js';
import { useLoad } from '../lib/store.jsx';
import { Failed, Loading } from './ui.jsx';

/** Vignette d'un seul article, préparée quand elle devient visible. */
export function Single({ p, hex }) {
  const box = useRef(null), color = hex || p.hex || p.variants?.[0]?.hex || '#ffffff', [url, setUrl] = useState(null);
  useEffect(() => { let on = true; const go = () => thumbOf(p, color).then((u) => on && setUrl(u)).catch(() => on && setUrl(p.photos?.length ? asset(p.photos[0]) : artUrl(p.art, color))); const see = new IntersectionObserver(([e]) => { if (e.isIntersecting) { see.disconnect(); go(); } }, { rootMargin: '120px' }); see.observe(box.current); return () => { on = false; see.disconnect(); }; }, [p.slug, color]); // eslint-disable-line
  return <span className={url ? 'one' : 'one wait'} ref={box}>{url && <img src={url} alt="" />}</span>;
}
/** Modèles du même type (tous les stylos, tous les blocs-notes…), un seul article par vignette. */
export function Models({ p, onPick, onSame }) {
  const { data, error, reload } = useLoad(() => api.get(`/products?customizable=1&art=${p.art}&limit=48&sort=price`), [p.art]);
  if (error) return <Failed error={error} retry={reload} />; if (!data) return <Loading what="Modèles" />;
  return <><p><b>{ART_NAMES[p.art]} : {data.total} modèle{data.total > 1 ? 's' : ''}</b></p><div className="models">{data.items.map((x) => <button key={x.slug} type="button" aria-pressed={x.slug === p.slug} onClick={() => (x.slug === p.slug ? onSame() : onPick(x.slug))}><Single p={x} /><span>{x.name}</span><small>{x.quoteOnly ? 'Sur devis' : dt(currentPrice(x))}</small></button>)}</div></>;
}
/** Types d'articles à personnaliser ; chacun ouvre l'éditeur sur son premier modèle. */
export function Types({ onPick }) {
  const { data } = useLoad(() => api.get('/types'), []); if (!data?.length) return null;
  const inside = (t) => <><Single p={t.first} /><span>{ART_NAMES[t.art] || t.first.name}</span><small>{t.n} modèle{t.n > 1 ? 's' : ''}</small></>;
  return <div className="models types">{data.map((t) => (onPick ? <button key={t.art} type="button" onClick={() => onPick(t.first.slug)}>{inside(t)}</button> : <Link key={t.art} to={`/personnaliser/${t.first.slug}`}>{inside(t)}</Link>))}</div>;
}
