import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { api, dt, query } from '../lib/api.js';
import { useLoad, useShop } from '../lib/store.jsx';
import { priceLine } from '../lib/domain.js';
import { asset } from '../lib/api.js';
import { artUrl } from '../lib/art.js';
import { Empty, Failed, Flags, Icon, Loading, Pager, Picture, Price, ProductCard, Qty } from '../components/ui.jsx';

/** Catégories ; les sous-catégories s'ouvrent le long de la branche choisie. */
function Tree({ all, parent = null, open, current, pick, level = 0 }) {
  const branch = []; for (let c = open; c; c = all.find((x) => x._id === c.parent)) branch.push(c._id);
  return all.filter((c) => (c.parent || null) === parent && c.count > 0).map((c) => <li key={c.slug}><button style={{ paddingLeft: level * 16 }} aria-pressed={current === c.slug} onClick={() => pick(c.slug)}>{c.name}<small>{c.count}</small></button>{branch.includes(c._id) && <ul><Tree all={all} parent={c._id} open={open} current={current} pick={pick} level={level + 1} /></ul>}</li>);
}
export function Catalogue() {
  const [params, setParams] = useSearchParams(), f = Object.fromEntries(params), { categories, settings } = useShop(), [open, setOpen] = useState(false);
  const { data, error, loading, reload } = useLoad(() => api.get(`/products${query(f)}`), [params.toString()]), facets = useLoad(() => api.get('/facets'), []);
  const set = (patch) => { const n = { ...f, page: '', ...patch }; Object.keys(n).forEach((k) => !n[k] && delete n[k]); setParams(n); };
  const cat = categories.find((c) => c.slug === f.cat), title = f.q ? `Résultats pour « ${f.q} »` : cat ? cat.name : f.promo ? 'Promotions' : f.new ? 'Nouveautés' : f.customizable ? 'Articles à personnaliser' : 'Tous les produits';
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
    <section aria-busy={loading}><div className="title"><h1>{title}</h1><label className="sort">Trier par <select value={f.sort || ''} onChange={(e) => set({ sort: e.target.value })}><option value="">Sélection</option><option value="sold">Meilleures ventes</option><option value="price">Prix croissant</option><option value="-price">Prix décroissant</option><option value="name">Nom</option></select></label></div>
      {error ? <Failed error={error} retry={reload} /> : !data ? <Loading what="Chargement des produits" /> : data.items.length ? <><p className="muted">{data.total} produit{data.total > 1 ? 's' : ''}</p><div className="grid three">{data.items.map((p) => <ProductCard key={p.slug} p={p} />)}</div><Pager page={data.page} pages={data.pages} go={(p) => { setParams({ ...f, page: p }); window.scrollTo(0, 0); }} /></> : <Empty>Aucun produit ne correspond. Retirez un filtre ou essayez un autre mot.</Empty>}</section>
  </div>;
}
export function ProductPage() {
  const { slug } = useParams(), { data: p, error, reload } = useLoad(() => api.get(`/products/${slug}`), [slug]);
  if (error) return <div className="wrap"><Failed error={error} retry={error.status !== 404 && reload} /></div>;
  return p?.slug === slug ? <Detail key={slug} p={p} /> : <div className="wrap"><Loading /></div>;
}
function Detail({ p }) {
  const { settings, addLine, toast, fav, toggleFav } = useShop(), nav = useNavigate();
  const colors = [...new Map(p.variants.map((v) => [v.color, v.hex])).entries()];
  const [color, setColor] = useState(colors[0][0]), [option, setOption] = useState(p.options[0]?.label || ''), variants = p.variants.filter((v) => v.color === color), one = variants.length === 1;
  const [sizes, setSizes] = useState(one ? { [variants[0].size]: 1 } : {}), views = p.zones.filter((z) => !z.key.startsWith('manche')), [view, setView] = useState(p.zones[0]?.key || 'face'), [photo, setPhoto] = useState(p.photos[0]);
  if (!settings) return <Loading />;
  const hex = colors.find((c) => c[0] === color)[1], line = { product: p._id, slug: p.slug, name: p.name, art: p.art, hex, photo: p.photos[0], color, sizes: Object.fromEntries(variants.filter((v) => sizes[v.size] > 0).map((v) => [v.size, sizes[v.size]])), option, technique: '', zones: {}, previews: {} };
  const price = priceLine(p, line, settings), big = price.qty > p.maxDirectQty || p.quoteOnly, short = !p.allowBackorder && !big && variants.some((v) => (sizes[v.size] || 0) > v.available), out = !p.allowBackorder && !p.quoteOnly && variants.every((v) => v.available <= 0);
  const add = (then) => { if (!price.qty) return toast('Indiquez une quantité pour au moins une taille.', true); addLine(line); toast(`${p.name} ajouté au panier.`); if (then) nav(then); };
  return <div className="wrap"><nav className="crumbs"><Link to="/">Accueil</Link> / <Link to={`/boutique?cat=${p.category?.slug}`}>{p.category?.name}</Link> / {p.name}</nav>
    <div className="detail"><div className="gallery"><div className="shot">{photo ? <span className="pic photo"><img src={asset(photo)} alt={p.name} /></span> : <Picture p={p} hex={hex} view={view} />}<Flags p={p} /></div>
      <div className="thumbs">{p.photos.map((u) => <button key={u} aria-label="Voir cette photo" aria-pressed={photo === u} onClick={() => setPhoto(u)}><img src={asset(u)} alt="" /></button>)}{(p.photos.length ? [] : views.length > 1 ? views : []).map((z) => <button key={z.key} aria-pressed={view === z.key} aria-label={z.label} onClick={() => setView(z.key)}><img src={artUrl(p.art, hex, z.key)} alt="" /></button>)}</div></div>
      <div className="buy"><h1>{p.name}</h1><p className="muted">Référence {p.reference}</p><Price p={p} /><p className="pre">{p.description}</p>
        <dl className="specs">{p.material && <><dt>Matière</dt><dd>{p.material}</dd></>}{p.leadTime && <><dt>Délai indicatif</dt><dd>{p.leadTime}</dd></>}<dt>Marquage</dt><dd>{p.customizable ? p.techniques.map((k) => settings.techniques.find((t) => t.key === k)?.label).filter(Boolean).join(', ') : 'Non proposé'}</dd></dl>
        <fieldset><legend>Couleur : {color}</legend><div className="swatches big">{colors.map(([c, h]) => <button key={c} type="button" aria-label={c} title={c} aria-pressed={c === color} style={{ background: h }} onClick={() => { setColor(c); setPhoto(null); }} />)}</div></fieldset>
        {p.options.length > 0 && <fieldset><legend>{p.optionName || 'Option'}</legend><div className="chips">{p.options.map((o) => <button key={o.label} type="button" aria-pressed={o.label === option} onClick={() => setOption(o.label)}>{o.label}{o.extra > 0 && ` (+${dt(o.extra)})`}</button>)}</div></fieldset>}
        <fieldset><legend>{one ? 'Quantité' : 'Quantité par taille'}</legend><div className="sizes">{variants.map((v) => <div key={v.size}>{!(one && v.size === 'Unique') && <b>{v.size}{v.extra > 0 && <small> +{dt(v.extra)}</small>}</b>}<Qty value={sizes[v.size] || 0} label={`quantité ${v.size}`} onChange={(n) => setSizes({ ...sizes, [v.size]: n })} />{!p.quoteOnly && <small className={v.available <= 0 && !p.allowBackorder ? 'bad' : ''}>{v.available > 5 ? 'En stock' : v.available > 0 ? `Plus que ${v.available}` : p.allowBackorder ? 'Sur commande' : 'Épuisé'}</small>}</div>)}</div></fieldset>
        {p.tiers.length > 0 && !p.quoteOnly && <p className="tiers">{p.tiers.map((t) => <span key={t.qty} className={price.discountPct === t.discountPct ? 'on' : ''}>dès {t.qty} : -{t.discountPct} %</span>)}</p>}
        {!p.quoteOnly && price.qty > 0 && <p className="sum">Total sans marquage <b>{dt(price.total)}</b></p>}
        {short && <p className="note bad">La quantité demandée dépasse le stock. Réduisez-la ou demandez un devis.</p>}{big && <p className="note">{p.quoteOnly ? 'Cet article est vendu sur devis.' : `Au-delà de ${p.maxDirectQty} pièces, nous vous préparons un devis.`}</p>}
        <div className="row">{p.customizable && <Link className="btn big" to={`/personnaliser/${p.slug}?couleur=${encodeURIComponent(color)}`}><Icon n="brush" /> Personnaliser</Link>}{big ? <button className="btn big ghost" onClick={() => add('/demande-de-devis')}>Demander un devis</button> : <button className="btn big ghost" disabled={out || short} onClick={() => add()}>{out ? 'Épuisé' : 'Ajouter au panier'}</button>}<button className="icon" aria-pressed={fav.includes(p.slug)} aria-label="Favori" onClick={() => toggleFav(p.slug)}><Icon n="heart" /></button></div>
      </div></div></div>;
}
export function Favorites() {
  const { fav } = useShop(), { data, error, reload } = useLoad(() => Promise.all(fav.map((s) => api.get(`/products/${s}`).catch(() => null))).then((l) => l.filter(Boolean)), [fav.join()]);
  return <div className="wrap page"><h1>Mes favoris</h1>{error ? <Failed error={error} retry={reload} /> : !data ? <Loading /> : data.length ? <div className="grid">{data.map((p) => <ProductCard key={p.slug} p={p} />)}</div> : <Empty to="/boutique" label="Voir la boutique">Touchez le cœur d’un produit pour le retrouver ici.</Empty>}</div>;
}
