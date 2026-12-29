import { useState } from 'react';
import { Link } from 'react-router';
import { api, asset, dt, pub } from '../lib/api.js';
import { artUrl } from '../lib/art.js';
import { useLoad, useShop } from '../lib/store.jsx';
import { BannerSlides } from '../components/Banner.jsx';
import { SideCats } from '../components/SideCats.jsx';
import { Vip } from '../components/Vip.jsx';
import { Failed, Icon, Loading, Picture, Price, ProductCard, Title, realPhotos } from '../components/ui.jsx';

const TABS = [['', 'Sélection'], ['sort=sold', 'Meilleures ventes'], ['new=1', 'Nouveautés']];
export const Stage = ({ items }) => items.map(([art, hex, cls]) => <span key={cls} className={`st ${cls}`}><Picture p={{ art, name: '', zones: [{ key: 'face', widthCm: art === 'mug' ? 8 : 30, heightCm: art === 'mug' ? 8 : 30 }] }} hex={hex} alt="" /></span>);
const COLORS = ['#0076cc', '#d6117c', '#5f2d95'];
/** Les nouveautés, ou à défaut les derniers articles ajoutés. */
const newest = async (n) => { const r = await api.get(`/products?new=1&limit=${n}`); return r.items.length ? r : api.get(`/products?sort=new&limit=${n}`); };
export default function Home() {
  const { settings: s, categories: all } = useShop(), categories = all.filter((c) => !c.parent && c.count), [tab, setTab] = useState(0);
  const main = useLoad(() => (tab === 2 ? newest(8) : api.get(`/products?limit=8&${TABS[tab][0]}`)), [tab]);
  const { data: shown, error: noCuts } = useLoad(() => api.get('/banner'), []), cuts = shown || (noCuts ? [] : null);
  const photos = realPhotos(all, 8), top = categories.filter((c) => c.photos?.length).sort((a, b) => b.count - a.count).slice(0, 3);
  const promo = useLoad(() => api.get('/products?promo=1&limit=4'), []), fresh = useLoad(() => newest(4), []);
  return <>
    {cuts?.length ? <BannerSlides items={cuts} /> : <section className="hero" style={{ backgroundImage: `url(${pub('banniere.webp')})` }}><div className="wrap">
      <div className="hero-txt"><h1>Vos idées méritent de la couleur</h1><p>Textiles, mugs, sacs, carnets : composez votre visuel en ligne et voyez le prix changer en direct.</p><div className="row"><Link className="btn big" to="/boutique?customizable=1">Créer mon article</Link><Link className="btn big ghost" to="/entreprises">Devis entreprise</Link></div></div>
      <div className="hero-art">{cuts && !photos.length && <Stage items={[['hoodie', '#0b1f4b', 'a'], ['tote', '#ead9b8', 'b'], ['mug', '#ffffff', 'c'], ['cap', '#f7b733', 'd']]} />}</div>
    </div></section>}
    <SideCats />
    <Vip />
    <section className="wrap policy">{[['truck', 'Livraison', s ? `Offerte dès ${dt(s.freeShippingFrom)}` : ''], ['card', 'Paiement', 'Par carte ou à la livraison'], ['brush', 'Éditeur en ligne', 'Prix et aperçu en direct'], ['quote', 'Devis', 'Réponse et accord en ligne']].map(([i, t, d]) => <div key={t}><span><Icon n={i} size={30} /></span><p><b>{t}</b>{d}</p></div>)}</section>
    <section className="wrap trio">{top.length ? top.map((c, i) => <Link key={c.slug} to={`/boutique?cat=${c.slug}`} style={{ background: COLORS[i] }}><div><small>{c.count} produit{c.count > 1 ? 's' : ''}</small><h2>{c.name}</h2><span>Voir les produits</span></div><span className="real"><img src={asset(c.photos[0])} alt="" /></span></Link>) : <>
      <Link to="/boutique?cat=textile" style={{ background: '#0076cc' }}><div><small>Équipes et événements</small><h2>T-shirts et sweats</h2><span>Voir le textile</span></div><Picture p={{ art: 'hoodie', name: '', zones: [{ key: 'face', widthCm: 30, heightCm: 30 }] }} hex="#ffffff" alt="" /></Link>
      <Link to="/boutique?cat=maison" style={{ background: '#d6117c' }}><div><small>À offrir</small><h2>Mugs et cadeaux</h2><span>Trouver un cadeau</span></div><Picture p={{ art: 'mug', name: '', zones: [{ key: 'face', widthCm: 8, heightCm: 8 }] }} hex="#f7b733" alt="" /></Link>
      <Link to="/boutique?cat=bureau" style={{ background: '#5f2d95' }}><div><small>Pour vos clients</small><h2>Bureau et écriture</h2><span>Voir les objets</span></div><Picture p={{ art: 'notebook', name: '', zones: [{ key: 'face', widthCm: 12, heightCm: 18 }] }} hex="#f0368b" alt="" /></Link>
    </>}</section>
    <section className="wrap"><div className="tabs" role="tablist">{TABS.map(([, l], i) => <button key={l} role="tab" aria-selected={i === tab} onClick={() => setTab(i)}>{l}</button>)}</div>
      {main.error ? <Failed error={main.error} retry={main.reload} /> : !main.data ? <Loading what="Chargement des produits" /> : <div className="grid">{main.data.items.map((p) => <ProductCard key={p.slug} p={p} />)}</div>}</section>
    <section className="band"><div className="wrap">{photos.length > 3 ? <div className="band-real">{(photos.length > 7 ? photos.slice(4) : photos.slice(0, 4)).map((u) => <img key={u} src={asset(u)} alt="" loading="lazy" />)}</div> : <div className="band-art"><img src={artUrl('tee', '#1c1d22')} alt="" /><img className="on" src={pub("abc.webp")} alt="" /></div>}<div><h2>Dessinez, ajustez, commandez</h2><ol><li>Choisissez un produit, sa couleur et vos tailles.</li><li>Ajoutez vos textes, vos images ou un motif de la bibliothèque.</li><li>Vérifiez l’aperçu de chaque face et le détail du prix.</li></ol><Link className="btn big" to="/boutique?customizable=1">Choisir un article</Link></div></div></section>
    <section className={promo.data?.items.length ? 'wrap split' : 'wrap split solo'}>
      {promo.data?.items.length > 0 && <div><Title side={<Link to="/boutique?promo=1">Tout voir</Link>}>En promotion</Title><div className="deals">{promo.data?.items.map((p) => <Link key={p.slug} to={`/produit/${p.slug}`}><Picture p={p} /><span><b>{p.name}</b><Price p={p} /></span></Link>)}</div></div>}
      <div><Title side={<Link to="/boutique?new=1">Tout voir</Link>}>Nouveautés</Title><div className="duo">{fresh.data?.items.map((p) => <ProductCard key={p.slug} p={p} wide />)}</div></div>
    </section>
    <section className="wrap"><Title>Nos catégories</Title><div className="tiles">{categories.map((c) => <Link key={c.slug} to={`/boutique?cat=${c.slug}`} style={{ '--c': c.color }}><h3>{c.name}</h3><small>{c.count} produit{c.count > 1 ? 's' : ''}</small>{c.photos?.length ? <img className="real" src={asset(c.photos[0])} alt="" loading="lazy" /> : c.art && <img src={artUrl(c.art, c.color)} alt="" />}</Link>)}</div></section>
  </>;
}
