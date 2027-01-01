import { useEffect, useRef, useState } from 'react';
import { goods, track } from '../lib/pixel.js';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { api, dt, query } from '../lib/api.js';
import { useLoad, useShop } from '../lib/store.jsx';
import { priceLine, productSeo } from '../lib/domain.js';
import { Types } from '../components/Models.jsx';
import { useSeo } from '../lib/seo.js';
import { asset } from '../lib/api.js';
import { artUrl } from '../lib/art.js';
import { Empty, Failed, Flags, Icon, Loading, Pager, Picture, Price, ProductCard, Qty } from '../components/ui.jsx';

/** Catégories ; les sous-catégories s'ouvrent le long de la branche choisie. */
function Tree({ all, parent = null, open, current, pick, level = 0 }) {
  const branch = []; for (let c = open; c; c = all.find((x) => x._id === c.parent)) branch.push(c._id);
  return all.filter((c) => (c.parent || null) === parent && c.count > 0).map((c) => <li key={c.slug}><button style={{ paddingLeft: level * 16 }} aria-pressed={current === c.slug} onClick={() => pick(c.slug)}>{c.name}<small>{c.count}</small></button>{branch.includes(c._id) && <ul><Tree all={all} parent={c._id} open={open} current={current} pick={pick} level={level + 1} /></ul>}</li>);
}
/** Techniques d'impression proposées comme catégories des articles personnalisés, UV et DTF en premier. */
function Prints({ now, counts = {}, pick }) {
  const { settings } = useShop(), rank = (t) => ['uv', 'dtf', 'uv-dtf'].indexOf(t.key) + 1 || 9, list = (settings?.techniques || []).filter((t) => counts[t.key] || ['uv', 'dtf', 'uv-dtf'].includes(t.key)).sort((a, b) => rank(a) - rank(b));
  return <div className="prints"><button aria-pressed={!now} onClick={() => pick('')}><b>Tout</b><small>Toutes les techniques</small></button>{list.map((t) => <button key={t.key} aria-pressed={now === t.key} onClick={() => pick(t.key)}><b>{['DTF', 'UV DTF'].includes(t.label) ? `Impression ${t.label}` : t.label}</b><small>{counts[t.key] || 0} article{counts[t.key] > 1 ? 's' : ''}</small></button>)}</div>;
}
export function Catalogue() {
  const [params, setParams] = useSearchParams(), f = Object.fromEntries(params), { categories, settings } = useShop(), [open, setOpen] = useState(false);
  const { data, error, loading, reload } = useLoad(() => api.get(`/products${query(f)}`), [params.toString()]), facets = useLoad(() => api.get('/facets'), []);
  const set = (patch) => { const n = { ...f, page: '', ...patch }; Object.keys(n).forEach((k) => !n[k] && delete n[k]); setParams(n); };
  const tech = f.tech && settings?.techniques.find((t) => t.key === f.tech), cat = categories.find((c) => c.slug === f.cat), subs = cat ? categories.filter((c) => c.parent === cat._id && c.count) : [], title = f.q ? `Résultats pour « ${f.q} »` : cat ? cat.name : f.promo ? 'Promotions' : f.new ? 'Nouveautés' : f.customizable ? tech?.label || 'Articles à personnaliser' : 'Tous les produits';
  useSeo(`${title}, prix en Tunisie | ABC Creation`, tech?.description);
  useEffect(() => { if (f.q) track('Search', { search_string: f.q }); }, [f.q]);
  const active = Object.keys(f).filter((k) => !['page', 'sort'].includes(k));
  return <div className="wrap shop"><nav className="crumbs"><Link to="/">Accueil</Link> / {title}</nav>
    <aside className={open ? 'open' : ''}><button className="btn ghost filter-btn" aria-expanded={open} onClick={() => setOpen(!open)}>Filtres{active.length ? ` (${active.length})` : ''}</button><div className="filters">
      <h2>Catégories</h2><ul><li><button aria-pressed={!f.cat} onClick={() => set({ cat: '' })}>Toutes</button></li><Tree all={categories} open={cat} current={f.cat} pick={(slug) => set({ cat: slug })} /></ul>
      <h2>Prix (DT)</h2><form className="row" key={`${f.min}${f.max}`} onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.target); set({ min: d.get('min'), max: d.get('max') }); }}><input name="min" type="number" min="0" placeholder="Min" aria-label="Prix minimum" defaultValue={f.min} /><input name="max" type="number" min="0" placeholder="Max" aria-label="Prix maximum" defaultValue={f.max} /><button className="btn small">OK</button></form>
      <h2>Couleur</h2><div className="swatches">{facets.data?.colors.map((c) => <button key={c.color} title={c.color} aria-label={c.color} aria-pressed={f.color === c.color} style={{ background: c.hex }} onClick={() => set({ color: f.color === c.color ? '' : c.color })} />)}</div>
      <h2>Technique</h2><select aria-label="Technique" value={f.tech || ''} onChange={(e) => set({ tech: e.target.value })}><option value="">Toutes</option>{settings?.techniques.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select>
      <h2>Matière</h2><select aria-label="Matière" value={f.material || ''} onChange={(e) => set({ material: e.target.value })}><option value="">Toutes</option>{facets.data?.materials.map((m) => <option key={m}>{m}</option>)}</select>
      {[['stock', 'En stock'], ['promo', 'En promotion'], ['customizable', 'Personnalisable']].map(([k, l]) => <label className="check" key={k}><input type="checkbox" checked={!!f[k]} onChange={(e) => set({ [k]: e.target.checked ? '1' : '' })} />{l}</label>)}
      {active.length > 0 && <button className="link" onClick={() => setParams({})}>Effacer les filtres</button>}
    </div></aside>
    <section aria-busy={loading}>{cat?.image && <div className="cat-hero"><img src={asset(cat.image)} alt="" /></div>}{f.customizable && !f.q && !f.tech && !f.cat && !f.page && <><h2>Que voulez-vous personnaliser ?</h2><Types /></>}{f.customizable && !f.q && <Prints now={f.tech} counts={facets.data?.techniques} pick={(k) => set({ tech: k })} />}{subs.length > 0 && <div className="subs">{subs.map((c) => <Link key={c.slug} to={`/boutique?cat=${c.slug}`}>{(c.image || c.photos?.[0]) && <img src={asset(c.image || c.photos[0])} alt="" />}<span>{c.name}<small>{c.count} article{c.count > 1 ? 's' : ''}</small></span></Link>)}</div>}<div className="title"><h1>{title}</h1><label className="sort">Trier par <select value={f.sort || ''} onChange={(e) => set({ sort: e.target.value })}><option value="">Sélection</option><option value="sold">Meilleures ventes</option><option value="price">Prix croissant</option><option value="-price">Prix décroissant</option><option value="name">Nom</option></select></label></div>
      {error ? <Failed error={error} retry={reload} /> : !data ? <Loading what="Chargement des produits" /> : data.items.length ? <><p className="muted">{data.total} produit{data.total > 1 ? 's' : ''}</p><div className="grid three">{data.items.map((p) => <ProductCard key={p.slug} p={p} />)}</div><Pager page={data.page} pages={data.pages} go={(p) => { setParams({ ...f, page: p }); window.scrollTo(0, 0); }} /></> : <Empty>Aucun produit ne correspond. Retirez un filtre ou essayez un autre mot.</Empty>}</section>
  </div>;
}
export function ProductPage() {
  const { slug } = useParams(), { data: p, error, reload } = useLoad(() => api.get(`/products/${slug}`), [slug]);
  if (error) return <div className="wrap"><Failed error={error} retry={error.status !== 404 && reload} /></div>;
  return p?.slug === slug ? <Detail key={slug} p={p} /> : <div className="wrap"><Loading /></div>;
}
function Detail({ p }) {
  const shop = useShop().settings, seo = productSeo(p, shop?.techniques, shop?.shopName); useSeo(seo.title, seo.description);
  const { settings, cart, addLine, setLine, toast, fav, toggleFav } = useShop(), nav = useNavigate();
  useEffect(() => { track('ViewContent', goods([{ id: p.slug, name: p.name }], p.currentPrice ?? p.price)); }, [p]);
  const colors = [...new Map(p.variants.map((v) => [v.color, v.hex])).entries()];
  const [color, setColor] = useState(colors[0][0]), [option, setOption] = useState(p.options[0]?.label || ''), variants = p.variants.filter((v) => v.color === color), one = variants.length === 1;
  const [sizes, setSizes] = useState(one ? { [variants[0].size]: 1 } : {}), views = p.zones.filter((z) => !z.key.startsWith('manche')), [view, setView] = useState(p.zones[0]?.key || 'face'), [photo, setPhoto] = useState(p.photos[0]), [pick, setPick] = useState(''), block = useRef(null), [seen, setSeen] = useState(true), ready = Boolean(settings);
  useEffect(() => { if (!block.current) return; const o = new IntersectionObserver(([e]) => setSeen(e.intersectionRatio > 0.99), { threshold: [0, 0.5, 0.99, 1] }); o.observe(block.current); return () => o.disconnect(); }, [ready]); // la barre du bas prend le relais dès que ce bloc n'est plus entièrement visible
  if (!settings) return <Loading />;
  const hex = colors.find((c) => c[0] === color)[1], line = { product: p._id, slug: p.slug, name: p.name, art: p.art, hex, photo: p.photos[0], color, sizes: Object.fromEntries(variants.filter((v) => sizes[v.size] > 0).map((v) => [v.size, sizes[v.size]])), option, technique: '', zones: {}, previews: {} };
  const price = priceLine(p, line, settings), big = price.qty > p.maxDirectQty || p.quoteOnly, short = !p.allowBackorder && !big && variants.some((v) => (sizes[v.size] || 0) > v.available), out = !p.allowBackorder && !p.quoteOnly && variants.every((v) => v.available <= 0);
  const add = (then) => { if (!price.qty) return toast('Indiquez une quantité pour au moins une taille.', true); addLine(line); track('AddToCart', goods([{ id: p.slug, name: p.name, qty: price.qty }], price.total)); toast(`${p.name} ajouté au panier.`); if (then) nav(then); };
  // Commander : la quantité affichée remplace celle du même article déjà au panier, sans s'y ajouter
  const order = () => {
    if (!price.qty) { document.querySelector('.order-bar select')?.focus(); return toast('Choisissez une taille et une quantité.', true); } if (big) return add('/demande-de-devis');
    const same = cart.find((l) => !Object.keys(l.zones || {}).length && l.product === line.product && l.color === line.color && l.option === line.option);
    if (same) setLine(same.key, { sizes: { ...same.sizes, ...line.sizes } }); else { addLine(line); track('AddToCart', goods([{ id: p.slug, name: p.name, qty: price.qty }], price.total)); } nav('/commander');
  };
  const stock = (v) => !p.quoteOnly && <small className={v.available <= 0 && !p.allowBackorder ? 'bad' : ''}>{v.available > 5 ? 'En stock' : v.available > 0 ? `Plus que ${v.available}` : p.allowBackorder ? 'Sur commande' : 'Épuisé'}</small>;
  const now = one ? variants[0].size : variants.some((v) => v.size === pick) ? pick : '', count = (k) => <Qty value={sizes[k] || 0} min={one ? 1 : 0} label={`quantité ${k}`} onChange={(n) => setSizes({ ...sizes, [k]: n })} />;
  const go = <button className="btn big go" disabled={out || short} onClick={order}>{!out && !big && <Icon n="cart" />}{out ? 'Épuisé' : big ? 'Demander un devis' : 'Commander'}</button>;
  return <div className="wrap"><nav className="crumbs"><Link to="/">Accueil</Link> / <Link to={`/boutique?cat=${p.category?.slug}`}>{p.category?.name}</Link> / {p.name}</nav>
    <div className="detail"><div className="gallery"><div className="shot">{photo ? <span className="pic photo"><img src={asset(photo)} alt={p.name} /></span> : <Picture p={p} hex={hex} view={view} />}<Flags p={p} /></div>
      <div className="thumbs">{p.photos.map((u) => <button key={u} aria-label="Voir cette photo" aria-pressed={photo === u} onClick={() => setPhoto(u)}><img src={asset(u)} alt="" /></button>)}{(p.photos.length ? [] : views.length > 1 ? views : []).map((z) => <button key={z.key} aria-pressed={view === z.key} aria-label={z.label} onClick={() => setView(z.key)}><img src={artUrl(p.art, hex, z.key)} alt="" /></button>)}</div></div>
      <div className="buy"><h1>{p.name}</h1><p className="muted">Référence {p.reference}</p><Price p={p} /><p className="pre">{p.description}</p>
        <dl className="specs">{p.material && <><dt>Matière</dt><dd>{p.material}</dd></>}{p.leadTime && <><dt>Délai indicatif</dt><dd>{p.leadTime}</dd></>}<dt>Marquage</dt><dd>{p.customizable ? p.techniques.map((k) => settings.techniques.find((t) => t.key === k)?.label).filter(Boolean).join(', ') : 'Non proposé'}</dd></dl>
        <fieldset><legend>Couleur : {color}</legend><div className="swatches big">{colors.map(([c, h]) => <button key={c} type="button" aria-label={c} title={c} aria-pressed={c === color} style={{ background: h }} onClick={() => { setColor(c); setPhoto(null); }} />)}</div></fieldset>
        {p.options.length > 0 && <fieldset><legend>{p.optionName || 'Option'}</legend><div className="chips">{p.options.map((o) => <button key={o.label} type="button" aria-pressed={o.label === option} onClick={() => setOption(o.label)}>{o.label}{o.extra > 0 && ` (+${dt(o.extra)})`}</button>)}</div></fieldset>}
        <div className="order" ref={block}><fieldset><legend>{one ? 'Quantité' : 'Quantité par taille'}</legend>{one ? <div className="order-line">{count(now)}{go}</div> : <div className="sizes">{variants.map((v) => <div key={v.size}><b>{v.size}{v.extra > 0 && <small> +{dt(v.extra)}</small>}</b>{count(v.size)}{stock(v)}</div>)}</div>}{one && stock(variants[0])}</fieldset>{!one && go}</div>
        {p.tiers.length > 0 && !p.quoteOnly && <p className="tiers">{p.tiers.map((t) => <span key={t.qty} className={price.discountPct === t.discountPct ? 'on' : ''}>dès {t.qty} : -{t.discountPct} %</span>)}</p>}
        {!p.quoteOnly && price.qty > 0 && <p className="sum">Total sans marquage <b>{dt(price.total)}</b></p>}
        {short && <p className="note bad">La quantité demandée dépasse le stock. Réduisez-la ou demandez un devis.</p>}{big && <p className="note">{p.quoteOnly ? 'Cet article est vendu sur devis.' : `Au-delà de ${p.maxDirectQty} pièces, nous vous préparons un devis.`}</p>}
        <div className="row">{p.customizable && <Link className="btn big" to={`/personnaliser/${p.slug}?couleur=${encodeURIComponent(color)}`}><Icon n="brush" /> Personnaliser</Link>}{!big && !out && <button className="btn big ghost" disabled={short} onClick={() => add()}>Ajouter au panier</button>}<button className="icon" aria-pressed={fav.includes(p.slug)} aria-label="Favori" onClick={() => toggleFav(p.slug)}><Icon n="heart" /></button></div>
      </div></div>
    <div className={seen ? 'order-bar' : 'order-bar on'} inert={seen} role="region" aria-label="Commander cet article"><div className="wrap"><p><b>{p.name}</b>{!p.quoteOnly && price.qty > 0 && <span>{dt(price.total)}</span>}</p>{!one && <select aria-label="Taille" value={now} onChange={(e) => { const k = e.target.value; setPick(k); if (k && !sizes[k]) setSizes({ ...sizes, [k]: 1 }); }}><option value="">Taille</option>{variants.map((v) => <option key={v.size} value={v.size} disabled={v.available <= 0 && !p.allowBackorder && !p.quoteOnly}>{v.size}{sizes[v.size] > 0 ? ` (${sizes[v.size]})` : ''}</option>)}</select>}{now && count(now)}{go}</div></div></div>;
}
export function Favorites() {
  const { fav } = useShop(), { data, error, reload } = useLoad(() => Promise.all(fav.map((s) => api.get(`/products/${s}`).catch(() => null))).then((l) => l.filter(Boolean)), [fav.join()]);
  return <div className="wrap page"><h1>Mes favoris</h1>{error ? <Failed error={error} retry={reload} /> : !data ? <Loading /> : data.length ? <div className="grid">{data.map((p) => <ProductCard key={p.slug} p={p} />)}</div> : <Empty to="/boutique" label="Voir la boutique">Touchez le cœur d’un produit pour le retrouver ici.</Empty>}</div>;
}
