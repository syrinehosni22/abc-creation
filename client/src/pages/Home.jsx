import { useState } from 'react';
import { Link } from 'react-router';
import { api, asset, dt, pub } from '../lib/api.js';
import { artUrl } from '../lib/art.js';
import { useLoad, useShop } from '../lib/store.jsx';
import { BannerSlides } from '../components/Banner.jsx';
import { SideCats } from '../components/SideCats.jsx';
import { About } from '../components/About.jsx';
import { useSeo } from '../lib/seo.js';
import { Vip } from '../components/Vip.jsx';
import { Failed, Icon, Loading, Picture, Price, ProductCard, Title, realPhotos } from '../components/ui.jsx';

const TABS = [['', 'Sélection'], ['sort=sold', 'Meilleures ventes'], ['new=1', 'Nouveautés']];
export const Stage = ({ items }) => items.map(([art, hex, cls]) => <span key={cls} className={`st ${cls}`}><Picture p={{ art, name: '', zones: [{ key: 'face', widthCm: art === 'mug' ? 8 : 30, heightCm: art === 'mug' ? 8 : 30 }] }} hex={hex} alt="" /></span>);
/** Les nouveautés, ou à défaut les derniers articles ajoutés. */
const newest = async (n) => { const r = await api.get(`/products?new=1&limit=${n}`); return r.items.length ? r : api.get(`/products?sort=new&limit=${n}`); };
const SAMPLES = [['textile', 'T-shirts et sweats', 'Équipes et événements', [['hoodie', '#0b1f4b'], ['tee', '#0076cc'], ['polo', '#d6117c']]], ['maison', 'Mugs et cadeaux', 'À offrir', [['mug', '#d6117c'], ['bottle', '#0076cc'], ['tumbler', '#0b1f4b']]], ['bureau', 'Bureau et écriture', 'Pour vos clients', [['notebook', '#5f2d95'], ['notebook', '#0076cc'], ['notebook', '#f7b733']]]];
const HUES = [207, 327, 266];
/** Carte d'une catégorie, texte posé sur l'image : celle choisie dans l'administration, sinon une mise en scène de ses produits détourés. */
function Card({ i, to, name, note, cover, bright, cuts, photo }) {
  return <Link to={to} className={cover ? (bright ? 'own bright' : 'own') : undefined} style={{ '--h': HUES[i % 3] }}>
    {cover ? <img className="cover" src={cover} alt="" /> : <span className={`scene c${cuts.length}`}>{cuts.length ? cuts.map((u, k) => <img key={u} className={`k${k + 1}`} src={u} alt="" />) : photo && <img className="plain" src={photo} alt="" />}</span>}
    <div><small>{note}</small><h2>{name}</h2></div>
  </Link>;
}
export default function Home() {
  useSeo('ABC Creation, impression et objets personnalisés en Tunisie', 'Personnalisez textiles, mugs, sacs, carnets, stylos et cadeaux d’entreprise en Tunisie. Impression UV et DTF, à l’unité ou en quantité. Prix en ligne et devis.');
  const { settings: s, categories: all } = useShop(), categories = all.filter((c) => !c.parent && c.count), [tab, setTab] = useState(0);
  const main = useLoad(() => (tab === 2 ? newest(8) : api.get(`/products?limit=8&${TABS[tab][0]}`)), [tab]);
  const { data: shown, error: noCuts } = useLoad(() => api.get('/banner'), []), cuts = shown || (noCuts ? [] : null);
  const photos = realPhotos(all, 8);
  const { data: cards, error: noCards } = useLoad(() => api.get('/cards'), []);
  const promo = useLoad(() => api.get('/products?promo=1&limit=4'), []), fresh = useLoad(() => newest(4), []);
  return <>
    {cuts?.length ? <BannerSlides items={cuts} /> : <section className="hero" style={{ backgroundImage: `url(${pub('banniere.webp')})` }}><div className="wrap">
      <div className="hero-txt"><h1>Vos idées méritent de la couleur</h1><p>Textiles, mugs, sacs, carnets : composez votre visuel en ligne et voyez le prix changer en direct.</p><div className="row"><Link className="btn big" to="/boutique?customizable=1">Créer mon article</Link><Link className="btn big ghost" to="/entreprises">Devis entreprise</Link></div></div>
      <div className="hero-art">{cuts && !photos.length && <Stage items={[['hoodie', '#0b1f4b', 'a'], ['tote', '#ead9b8', 'b'], ['mug', '#ffffff', 'c'], ['cap', '#f7b733', 'd']]} />}</div>
    </div></section>}
    <SideCats />
    <Vip />
    <section className="wrap trio">{!cards && !noCards ? [0, 1, 2].map((i) => <span key={i} className="wait" />) : [...(cards || []).map((c) => ({ to: `/boutique?cat=${c.slug}`, name: c.name, note: `${c.count} produit${c.count > 1 ? 's' : ''}`, cover: c.image && asset(c.image), bright: c.bright, cuts: c.cuts.length ? c.cuts.map(asset) : c.art && !c.image ? [artUrl(c.art, c.color)] : [], photo: c.photo && asset(c.photo) })),
      ...(photos.length ? [] : SAMPLES.map(([cat, name, note, arts]) => ({ to: `/boutique?cat=${cat}`, name, note, cuts: arts.map(([a, hex]) => artUrl(a, hex)) })))].slice(0, cards?.length === 6 ? 6 : 3).map((c, i) => <Card key={c.to} i={i} {...c} />)}</section>
    <section className="wrap"><div className="tabs" role="tablist">{TABS.map(([, l], i) => <button key={l} role="tab" aria-selected={i === tab} onClick={() => setTab(i)}>{l}</button>)}</div>
      {main.error ? <Failed error={main.error} retry={main.reload} /> : !main.data ? <Loading what="Chargement des produits" /> : <div className="grid">{main.data.items.map((p) => <ProductCard key={p.slug} p={p} />)}</div>}</section>
    <section className="band"><div className="wrap">{photos.length > 3 ? <div className="band-real">{(photos.length > 7 ? photos.slice(4) : photos.slice(0, 4)).map((u) => <img key={u} src={asset(u)} alt="" loading="lazy" />)}</div> : <div className="band-art"><img src={artUrl('tee', '#1c1d22')} alt="" /><img className="on" src={pub("abc.webp")} alt="" /></div>}<div><h2>Dessinez, ajustez, commandez</h2><ol><li>Choisissez un produit, sa couleur et vos tailles.</li><li>Ajoutez vos textes, vos images ou un motif de la bibliothèque.</li><li>Vérifiez l’aperçu de chaque face et le détail du prix.</li></ol><Link className="btn big" to="/boutique?customizable=1">Choisir un article</Link></div></div></section>
    <section className={promo.data?.items.length ? 'wrap split' : 'wrap split solo'}>
      {promo.data?.items.length > 0 && <div><Title side={<Link to="/boutique?promo=1">Tout voir</Link>}>En promotion</Title><div className="deals">{promo.data?.items.map((p) => <Link key={p.slug} to={`/produit/${p.slug}`}><Picture p={p} /><span><b>{p.name}</b><Price p={p} /></span></Link>)}</div></div>}
      <div><Title side={<Link to="/boutique?new=1">Tout voir</Link>}>Nouveautés</Title><div className="duo">{fresh.data?.items.map((p) => <ProductCard key={p.slug} p={p} wide />)}</div></div>
    </section>
    <section className="wrap"><Title>Nos catégories</Title><div className="tiles">{categories.map((c) => <Link key={c.slug} className={c.image ? 'pictured' : undefined} to={`/boutique?cat=${c.slug}`} style={{ '--c': c.color }}><h3>{c.name}</h3><small>{c.count} produit{c.count > 1 ? 's' : ''}</small>{c.image ? <img className="cover" src={asset(c.image)} alt="" loading="lazy" /> : c.photos?.length ? <img className="real" src={asset(c.photos[0])} alt="" loading="lazy" /> : c.art && <img src={artUrl(c.art, c.color)} alt="" />}</Link>)}</div></section>
    <About short />
  </>;
}
