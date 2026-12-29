import { useState } from 'react';
import { Link } from 'react-router';
import { api, asset, dt, pub } from '../lib/api.js';
import { artUrl } from '../lib/art.js';
import { useLoad, useShop } from '../lib/store.jsx';
import { BannerSlides } from '../components/Banner.jsx';
import { SideCats } from '../components/SideCats.jsx';
import { isVip } from '../lib/icons.js';
import { Vip } from '../components/Vip.jsx';
import { Failed, Icon, Loading, Picture, Price, ProductCard, Title, realPhotos } from '../components/ui.jsx';

const TABS = [['', 'Sélection'], ['sort=sold', 'Meilleures ventes'], ['new=1', 'Nouveautés']];
export const Stage = ({ items }) => items.map(([art, hex, cls]) => <span key={cls} className={`st ${cls}`}><Picture p={{ art, name: '', zones: [{ key: 'face', widthCm: art === 'mug' ? 8 : 30, heightCm: art === 'mug' ? 8 : 30 }] }} hex={hex} alt="" /></span>);
/** Les nouveautés, ou à défaut les derniers articles ajoutés. */
const newest = async (n) => { const r = await api.get(`/products?new=1&limit=${n}`); return r.items.length ? r : api.get(`/products?sort=new&limit=${n}`); };
const SAMPLES = [['textile', 'T-shirts et sweats', 'Équipes et événements', [['tee', '#0076cc'], ['hoodie', '#0b1f4b'], ['polo', '#d6117c'], ['cap', '#f7b733'], ['tee', '#ffffff'], ['apron', '#0b7f92']]], ['maison', 'Mugs et cadeaux', 'À offrir', [['mug', '#ffffff'], ['bottle', '#0076cc'], ['mug', '#d6117c'], ['tumbler', '#0b1f4b'], ['mug', '#f7b733'], ['bottle', '#0b7f92']]], ['bureau', 'Bureau et écriture', 'Pour vos clients', [['notebook', '#5f2d95'], ['pen', '#0076cc'], ['notebook', '#d6117c'], ['pen', '#e2531b'], ['notebook', '#0b1f4b'], ['pen', '#0b7f92']]]];
/** Carte d'une catégorie : l'image choisie dans l'administration, sinon une mosaïque de ses produits. */
function Card({ to, name, note, cover, photos }) {
  const shots = photos.slice(0, [0, 1, 2, 2, 4, 4][photos.length] ?? 6);
  return <Link to={to}><span className="cat-shots">{cover ? <img className="cover" src={cover} alt="" /> : <span className={`mosaic m${shots.length}`}>{shots.map((u, i) => <img key={i} src={u} alt="" />)}</span>}</span><div><small>{note}</small><h2>{name}</h2><span>Voir les produits</span></div></Link>;
}
export default function Home() {
  const { settings: s, categories: all } = useShop(), categories = all.filter((c) => !c.parent && c.count), [tab, setTab] = useState(0);
  const main = useLoad(() => (tab === 2 ? newest(8) : api.get(`/products?limit=8&${TABS[tab][0]}`)), [tab]);
  const { data: shown, error: noCuts } = useLoad(() => api.get('/banner'), []), cuts = shown || (noCuts ? [] : null);
  const photos = realPhotos(all, 8), top = categories.filter((c) => c.image || (c.photos?.length && !isVip(c))).sort((a, b) => !!b.image - !!a.image || b.count - a.count).slice(0, 3);
  const promo = useLoad(() => api.get('/products?promo=1&limit=4'), []), fresh = useLoad(() => newest(4), []);
  return <>
    {cuts?.length ? <BannerSlides items={cuts} /> : <section className="hero" style={{ backgroundImage: `url(${pub('banniere.webp')})` }}><div className="wrap">
      <div className="hero-txt"><h1>Vos idées méritent de la couleur</h1><p>Textiles, mugs, sacs, carnets : composez votre visuel en ligne et voyez le prix changer en direct.</p><div className="row"><Link className="btn big" to="/boutique?customizable=1">Créer mon article</Link><Link className="btn big ghost" to="/entreprises">Devis entreprise</Link></div></div>
      <div className="hero-art">{cuts && !photos.length && <Stage items={[['hoodie', '#0b1f4b', 'a'], ['tote', '#ead9b8', 'b'], ['mug', '#ffffff', 'c'], ['cap', '#f7b733', 'd']]} />}</div>
    </div></section>}
    <SideCats />
    <Vip />
    <section className="wrap trio">{top.length ? top.map((c) => <Card key={c.slug} to={`/boutique?cat=${c.slug}`} name={c.name} note={`${c.count} produit${c.count > 1 ? 's' : ''}`} cover={c.image && asset(c.image)} photos={c.photos.map(asset)} />)
      : SAMPLES.map(([cat, name, note, arts]) => <Card key={cat} to={`/boutique?cat=${cat}`} name={name} note={note} photos={arts.map(([a, hex]) => artUrl(a, hex))} />)}</section>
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
