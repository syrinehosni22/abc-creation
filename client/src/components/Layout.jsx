import { useEffect, useRef, useState } from 'react';
import { pageView } from '../lib/pixel.js';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import { api, DEMO, dt, pub } from '../lib/api.js';
import { useAction, useShop } from '../lib/store.jsx';
import { Place } from './About.jsx';
import { Failed, Icon, Picture, Price } from './ui.jsx';

function Search() {
  const nav = useNavigate(), { categories: all } = useShop(), categories = all.filter((c) => !c.parent && c.count);
  const [q, setQ] = useState(''), [cat, setCat] = useState(''), [hits, setHits] = useState([]), [open, setOpen] = useState(false), box = useRef(null);
  useEffect(() => { if (q.trim().length < 2) { setHits([]); return; } const t = setTimeout(() => api.get(`/products?limit=5&q=${encodeURIComponent(q.trim())}${cat && `&cat=${cat}`}`).then((r) => setHits(r.items)).catch(() => setHits([])), 220); return () => clearTimeout(t); }, [q, cat]);
  const go = (e) => { e.preventDefault(); setOpen(false); nav(`/boutique?${new URLSearchParams({ ...(q && { q: q.trim() }), ...(cat && { cat }) })}`); };
  return <form className="search" role="search" onSubmit={go} ref={box} onBlur={(e) => !box.current.contains(e.relatedTarget) && setOpen(false)} onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
    <input type="search" placeholder="Rechercher un produit…" aria-label="Rechercher un produit" value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} />
    <select aria-label="Catégorie" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Toutes les catégories</option>{categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select>
    <button className="btn" aria-label="Rechercher"><Icon n="search" size={24} /></button>
    {open && hits.length > 0 && <div className="hits">{hits.map((p) => <Link key={p.slug} to={`/produit/${p.slug}`} onClick={() => { setOpen(false); setQ(''); }}><Picture p={p} /><span>{p.name}<Price p={p} /></span></Link>)}</div>}
  </form>;
}
const MENU = [['/', 'Accueil'], ['/boutique', 'Boutique'], ['/boutique?customizable=1', 'Personnaliser'], ['/boutique?promo=1', 'Promotions'], ['/entreprises', 'Entreprises'], ['/aide', 'Aide']];
/** Entrée du menu qui correspond à la page affichée ; une seule est allumée à la fois. */
const current = ({ pathname, search }) => {
  const q = new URLSearchParams(search);
  if (pathname === '/boutique') return q.get('customizable') ? '/boutique?customizable=1' : q.get('promo') ? '/boutique?promo=1' : '/boutique';
  if (pathname.startsWith('/personnaliser')) return '/boutique?customizable=1';
  return pathname.startsWith('/produit/') ? '/boutique' : pathname;
};
export default function Layout() {
  const { user, ready, settings: s, categories: all, count, fav, failed, reload } = useShop(), loc = useLocation(), here = current(loc), categories = all.filter((c) => !c.parent && c.count);
  const [menu, setMenu] = useState(false), [cats, setCats] = useState(false);
  useEffect(() => { if (s && ready) pageView(s.metaPixel, !!user && user.role !== 'client'); }, [s, ready, user, loc.pathname, loc.search]);
  useEffect(() => { setMenu(false); setCats(false); window.scrollTo(0, 0); }, [loc.pathname]);
  if (failed) return <main className="wrap"><Failed error={failed} retry={reload} /></main>;
  return <>
    <a className="skip" href="#contenu">Aller au contenu</a>
    <div className="topbar"><div className="wrap"><span>{s ? `Livraison offerte dès ${dt(s.freeShippingFrom)} d’achat` : ' '}</span><nav aria-label="Compte">{user ? <><Link to="/compte">{user.firstName || 'Mon compte'}</Link>{user.role !== 'client' && <Link to="/admin">Administration</Link>}</> : <><Link to="/connexion">Connexion</Link><Link to="/inscription">Créer un compte</Link></>}<Link to="/qui-sommes-nous" className="who">Qui sommes-nous</Link><Link to="/contact">Contact</Link></nav></div></div>
    <header className="head"><div className="wrap">
      <button className="burger" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu(!menu)}><Icon n={menu ? 'close' : 'menu'} size={24} /></button>
      <Link to="/" className="logo" aria-label="ABC Creation, accueil"><img src={pub("logo-abc-creation.webp")} alt="ABC Creation, Creative Print" width="683" height="537" /></Link>
      <Search />
      <div className="tools"><Link to="/favoris" aria-label={`Favoris, ${fav.length}`}><Icon n="heart" size={24} />{fav.length > 0 && <b>{fav.length}</b>}</Link><Link to={user ? '/compte' : '/connexion'} aria-label="Mon compte" className="acc"><Icon n="user" size={24} /></Link><Link to="/panier" aria-label={`Panier, ${count} article${count > 1 ? 's' : ''}`}><Icon n="cart" size={26} />{count > 0 && <b>{count}</b>}</Link></div>
    </div></header>
    <div className={menu ? 'bar open' : 'bar'}><div className="wrap">
      <div className="cats" onMouseLeave={() => setCats(false)}><button aria-expanded={cats} onClick={() => setCats(!cats)} onMouseEnter={() => matchMedia('(hover:hover)').matches && setCats(true)}><Icon n="list" size={22} /> Toutes les catégories</button>{(cats || menu) && <ul>{categories.map((c) => <li key={c.slug}><Link to={`/boutique?cat=${c.slug}`} onClick={() => { setCats(false); setMenu(false); }}><i style={{ background: c.color }} />{c.name}<small>{c.count}</small></Link></li>)}<li className="cats-sep">Produits personnalisés</li>{[['uv', 'Impression UV'], ['dtf', 'Impression DTF'], ['uv-dtf', 'Impression UV DTF']].map(([k, l]) => <li key={k}><Link to={`/boutique?customizable=1&tech=${k}`} onClick={() => { setCats(false); setMenu(false); }}><Icon n="brush" size={16} />{l}</Link></li>)}</ul>}</div>
      <nav aria-label="Principale">{MENU.map(([to, label]) => <Link key={to} to={to} aria-current={to === here ? 'page' : undefined} onClick={() => setMenu(false)}>{label}</Link>)}</nav>
      <div className="help"><Icon n="help" size={42} />{s?.phone || s?.email ? <p>{s.phone && <span><b>Support :</b> <a href={`tel:${s.phone.replace(/[^+\d]/g, '')}`}>{s.phone}</a></span>}{s.email && <span><b>E-mail :</b> <a href={`mailto:${s.email}`}>{s.email}</a></span>}</p> : <p><b>Besoin d’aide ?</b><Link to="/contact">Contactez-nous</Link></p>}</div>
    </div></div>
    <main id="contenu"><Outlet /></main>
    {loc.pathname === '/' && <Place />}
    <Footer s={s} />
    {DEMO && <DemoBar />}
  </>;
}
function DemoBar() {
  const { user, signIn, signOut, toast } = useShop(), nav = useNavigate();
  const as = async (role) => { signOut(); signIn(await api.post('/auth/demo', { role })); nav(role === 'admin' ? '/admin' : '/compte'); toast(role === 'admin' ? 'Vous êtes connecté comme administrateur.' : 'Vous êtes connecté comme client.'); };
  return <div className="demobar"><span>Aperçu : produits, prix et clients fictifs</span><button onClick={() => as('admin')} disabled={user?.role === 'admin'}>Voir l’administration</button><button onClick={() => as('client')} disabled={user?.role === 'client'}>Voir l’espace client</button></div>;
}
function ToTop() {
  const [far, setFar] = useState(false);
  useEffect(() => { const f = () => setFar(window.scrollY > 700); f(); window.addEventListener('scroll', f, { passive: true }); return () => window.removeEventListener('scroll', f); }, []);
  return far && <button className="to-top" aria-label="Revenir en haut" onClick={() => window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}><Icon n="up" size={24} /></button>;
}
function Footer({ s }) {
  const [email, setEmail] = useState(''), [act, busy] = useAction();
  const info = s && [['pin', '', s.address], ['phone', 'Téléphone :', s.phone && <a href={`tel:${s.phone.replace(/[^+\d]/g, '')}`}>{s.phone}</a>], ['mail', 'E-mail :', s.email && <a href={`mailto:${s.email}`}>{s.email}</a>], ['clock', 'Horaires :', s.hours]].filter(([, , v]) => v);
  const social = s ? [['facebook', 'Facebook', s.facebook], ['instagram', 'Instagram', s.instagram], ['whatsapp', 'WhatsApp', s.whatsapp && `https://wa.me/${s.whatsapp.replace(/\D/g, '')}`]].filter(([, , url]) => /^https?:\/\//.test(url || '')) : [];
  return <footer className="foot">
    <div className="foot-top"><div className="wrap">
      <Link to="/" aria-label="ABC Creation, accueil"><img src={pub('logo-clair.webp')} alt="ABC Creation, Creative Print" width="683" height="537" /></Link>
      <nav aria-label="Pied de page"><Link to="/boutique">Boutique</Link><Link to="/boutique?customizable=1">Personnaliser</Link><Link to="/entreprises">Entreprises</Link><Link to="/aide">Questions fréquentes</Link><Link to="/contact">Contact</Link></nav>
      {social.length > 0 && <div className="social">{social.map(([icon, name, url]) => <a key={icon} href={url} target="_blank" rel="noreferrer" aria-label={name}><Icon n={icon} size={22} /></a>)}</div>}
    </div></div>
    <div className="wrap cols">
      <div><h3>Contact</h3>{info?.length ? <ul className="info">{info.map(([i, label, v]) => <li key={i}><Icon n={i} size={24} /><span>{label && <b>{label}</b>} {v}</span></li>)}</ul> : <Link to="/contact">Écrivez-nous</Link>}</div>
      <div><h3>Mon compte</h3><Link to="/compte">Mes commandes</Link><Link to="/compte/devis">Mes devis</Link><Link to="/compte/designs">Mes designs</Link><Link to="/favoris">Mes favoris</Link><Link to="/panier">Mon panier</Link></div>
      <div><h3>Boutique</h3><Link to="/boutique">Tous les produits</Link><Link to="/boutique?promo=1">Promotions</Link><Link to="/boutique?new=1">Nouveautés</Link><Link to="/entreprises">Devis entreprise</Link></div>
      <div><h3>Informations</h3><Link to="/qui-sommes-nous">Qui sommes-nous</Link><Link to="/aide">Questions fréquentes</Link><Link to="/conditions">Conditions générales</Link><Link to="/contact">Nous contacter</Link></div>
    </div>
    <div className="wrap news"><div><h3>Recevez nos nouveautés</h3><p>Nouveaux produits et promotions, par e-mail.</p></div><form onSubmit={(e) => { e.preventDefault(); act(async () => { await api.post('/newsletter', { email }); setEmail(''); }, 'Votre inscription est enregistrée.'); }}><input type="email" required aria-label="Votre e-mail" placeholder="Votre e-mail" value={email} onChange={(e) => setEmail(e.target.value)} /><button className="btn" disabled={busy}>S’inscrire</button></form></div>
    <div className="wrap legal">© {new Date().getFullYear()} ABC Creation, Creative Print</div>
    <ToTop />
  </footer>;
}
