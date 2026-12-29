import { Link } from 'react-router';
import { asset, DEMO } from '../lib/api.js';
import { useShop } from '../lib/store.jsx';
import { Icon } from './ui.jsx';

const Points = ({ list }) => list?.length > 0 && <ul className="about-points">{list.map((p) => <li key={p}><Icon n="check" size={18} />{p}</li>)}</ul>;
/** « Qui sommes-nous » : résumé sur l'accueil (`short`) ou texte complet sur sa page. Contenu réglé dans Administration > Présentation. */
export function About({ short }) {
  const a = useShop().settings?.about; if (!a || (short && (!a.show || !a.text))) return null;
  const parts = (a.text || '').split(/\n{2,}/).filter((x) => x.trim()), H = short ? 'h2' : 'h1';
  return <section className={`about ${a.image ? '' : 'solo'} ${short ? '' : 'full'}`}><div className="wrap">{a.image && <img src={asset(a.image)} alt="" />}<div><H>{a.title}</H>{(short ? parts.slice(0, 2) : parts).map((p, i) => <p key={i} className="pre">{p}</p>)}<Points list={a.points} />{short && <Link className="btn" to="/qui-sommes-nous">En savoir plus</Link>}</div></div></section>;
}
/** Carte et coordonnées, juste avant le pied de page. */
export function Place() {
  const { settings: s } = useShop(), l = s?.location, q = l?.query || s?.address; if (!l?.show || !q) return null;
  const go = l.link || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
  return <section className="place" aria-labelledby="place-titre"><div className="place-map">{DEMO ? <div className="place-demo"><Icon n="pin" size={44} /><p>La carte Google s’affiche ici sur votre site installé.</p></div> : <iframe title={`Carte : ${s.address || l.title}`} src={`https://maps.google.com/maps?q=${encodeURIComponent(q)}&z=16&hl=fr&output=embed`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />}</div>
    <div className="place-txt"><h2 id="place-titre">{l.title}</h2><ul className="info">{[['pin', s.address], ['phone', s.phone && <a href={`tel:${s.phone.replace(/[^+\d]/g, '')}`}>{s.phone}</a>], ['clock', s.hours]].filter(([, v]) => v).map(([i, v]) => <li key={i}><Icon n={i} size={22} /><span>{v}</span></li>)}</ul>{l.note && <p className="pre">{l.note}</p>}<a className="btn" href={go} target="_blank" rel="noreferrer"><Icon n="pin" size={18} /> Itinéraire</a></div></section>;
}
