import { useState } from 'react';
import { Link } from 'react-router';
import { api, asset, uploadImage } from '../lib/api.js';
import { useAction, useLoad, useShop } from '../lib/store.jsx';
import { Failed, Field, Icon, Loading, Picture, useConfirm } from '../components/ui.jsx';

const PAGES = [['/boutique', 'Toute la boutique'], ['/boutique?promo=1', 'Promotions'], ['/boutique?new=1', 'Nouveautés'], ['/boutique?customizable=1', 'Articles à personnaliser'], ['/boutique?customizable=1&tech=uv', 'Impression UV'], ['/boutique?customizable=1&tech=dtf', 'Impression DTF'], ['/boutique?customizable=1&tech=uv-dtf', 'Impression UV DTF'], ['/qui-sommes-nous', 'Qui sommes-nous'], ['/entreprises', 'Devis entreprise'], ['/contact', 'Contact']];
/** Une image : aperçu au format de la bannière, page ouverte au clic, ordre et suppression. */
function Row({ x, i, n, links, move, save, remove, locked }) {
  const [f, set] = useState({ name: x.name || '', link: x.link || '' }), known = !f.link || links.some(([v]) => v === f.link), [own, setOwn] = useState(!known), changed = f.name !== (x.name || '') || f.link !== (x.link || '');
  return <li className={x.active ? '' : 'off'}><img src={asset(x.image)} alt="" /><form className="form" onSubmit={(e) => { e.preventDefault(); save({ ...x, ...f }, 'Image enregistrée.'); }}>
    <Field label="Description" hint="Lue aux personnes malvoyantes" value={f.name} disabled={locked} onChange={(e) => set({ ...f, name: e.target.value })} />
    <Field label="Page ouverte au clic"><select disabled={locked} value={own ? '*' : f.link} onChange={(e) => { const v = e.target.value; setOwn(v === '*'); if (v !== '*') set({ ...f, link: v }); }}><option value="">Aucune</option>{links.map(([v, l]) => <option key={v} value={v}>{l}</option>)}<option value="*">Autre adresse…</option></select></Field>
    {own && <Field label="Adresse" wide placeholder="/produit/… ou https://…" value={f.link} disabled={locked} onChange={(e) => set({ ...f, link: e.target.value.replace(window.location.origin, '').trim() })} />}
    {!locked && <div className="row wide"><button className="btn small" disabled={!changed}>Enregistrer</button><label className="switch"><input type="checkbox" checked={x.active} onChange={() => save({ ...x, active: !x.active }, x.active ? 'Image masquée.' : 'Image affichée.')} /><span>{x.active ? 'Affichée' : 'Masquée'}</span></label>
      <button type="button" className="icon" aria-label={`Monter l’image ${i + 1}`} disabled={!i} onClick={() => move(i, -1)}><Icon n="up" /></button><button type="button" className="icon down" aria-label={`Descendre l’image ${i + 1}`} disabled={i === n - 1} onClick={() => move(i, 1)}><Icon n="up" /></button><button type="button" className="icon" aria-label={`Supprimer l’image ${i + 1}`} onClick={() => remove(x)}><Icon n="trash" size={18} /></button></div>}
  </form></li>;
}
export default function Banners() {
  const { user } = useShop(), admin = user.role === 'admin', { data, error, reload, setData } = useLoad(() => api.get('/admin/banners'), []), cats = useLoad(() => api.get('/admin/categories'), []), goods = useLoad(() => api.get('/admin/products'), []), [act, busy] = useAction(), [confirm, dialog] = useConfirm();
  const links = [...PAGES, ...(cats.data || []).map((c) => [`/boutique?cat=${c.slug}`, `Catégorie : ${c.name}`])];
  const add = (files) => act(async () => { for (const file of files) { const { url } = await uploadImage(file, '/admin/uploads'); await api.post('/admin/banners', { image: url, link: '/boutique' }); } reload(); }, files.length > 1 ? 'Images ajoutées.' : 'Image ajoutée.');
  const move = (i, d) => act(async () => { const l = [...data]; [l[i], l[i + d]] = [l[i + d], l[i]]; setData(await api.put('/admin/banners/order', { ids: l.map((x) => x._id) })); });
  const save = (x, said) => act(async () => { await api.put(`/admin/banners/${x._id}`, x); reload(); }, said);
  const remove = async (x) => { if (await confirm('Supprimer cette image de la bannière ?', 'Supprimer')) act(async () => { await api.del(`/admin/banners/${x._id}`); reload(); }, 'Image supprimée.'); };
  const shown = (goods.data || []).filter((p) => p.active && p.bannerAt), drop = async (p) => { if (await confirm(`Retirer « ${p.name} » de la bannière ? L’article reste en vente dans la boutique.`, 'Retirer')) act(async () => { await api.patch(`/admin/products/${p._id}/banner`, { banner: false }); goods.reload(); }, 'Article retiré de la bannière.'); };
  return <><header className="admin-head"><h1>Bannière</h1></header>
    {admin && <section className="panel"><h2>Ajouter des images</h2><p className="muted">Format conseillé : 1 920 × 740 pixels, en JPG, PNG ou WebP. Utilisez des photos à vous, achetées ou libres de droits.</p><label className={busy ? 'btn drop-btn busy' : 'btn drop-btn'}><Icon n="upload" size={18} /> {busy ? 'Envoi en cours…' : 'Choisir des images'}<input type="file" className="sr-only" multiple disabled={busy} accept="image/png,image/jpeg,image/webp" onChange={(e) => { const l = [...e.target.files]; e.target.value = ''; if (l.length) add(l); }} /></label></section>}
    <section className="panel"><h2>Images de la bannière</h2>{error ? <Failed error={error} retry={reload} /> : !data ? <Loading /> : data.length ? <ul className="banner-list">{data.map((x, i) => <Row key={`${x._id}${x.updatedAt}`} {...{ x, i, links, move, save, remove }} n={data.length} locked={!admin} />)}</ul> : <p className="muted">Aucune image. La bannière montre vos produits en attendant.</p>}
    </section>
    <section className="panel"><h2>Articles dans la bannière</h2>{shown.length > 0 && <ul className="rows">{shown.map((p) => <li key={p._id} className="with-act"><Link to={`/admin/produits/${p._id}`}><span className="tiny"><Picture p={p} print={false} /></span><b>{p.name}</b><span>{p.reference}</span></Link>{admin && <button type="button" className="btn small ghost" disabled={busy} onClick={() => drop(p)}>Retirer de la bannière</button>}</li>)}</ul>}
      <p className="muted">{shown.length ? 'Chaque article forme une image, après les vôtres, entouré d’autres articles de sa catégorie.' : 'Aucun article : seules vos images défilent.'} Pour en ajouter un, cochez « Bannière » dans <Link to="/admin/produits">Produits</Link>.</p></section>{dialog}</>;
}
