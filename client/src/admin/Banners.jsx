import { useState } from 'react';
import { Link } from 'react-router';
import { api, asset, uploadImage } from '../lib/api.js';
import { useAction, useLoad, useShop } from '../lib/store.jsx';
import { CAT_ICONS, sideIcons } from '../lib/icons.js';
import { Failed, Field, Icon, Loading, useConfirm } from '../components/ui.jsx';

const PAGES = [['/boutique', 'Toute la boutique'], ['/boutique?promo=1', 'Promotions'], ['/boutique?new=1', 'Nouveautés'], ['/boutique?customizable=1', 'Articles à personnaliser'], ['/entreprises', 'Devis entreprise'], ['/contact', 'Contact']];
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
/** Barre d'icônes de l'accueil : icône, couleur et affichage de chaque catégorie principale. */
function Icons({ admin }) {
  const { categories, reload } = useShop(), [act, busy] = useAction(), list = sideIcons(categories);
  const save = (c, more) => act(async () => { await api.put(`/admin/categories/${c._id}/icon`, { icon: c.icon, iconColor: c.tone, iconHidden: !!c.iconHidden, ...more }); reload(); }, 'Icône enregistrée.');
  const picture = (c, file) => act(async () => { const image = file ? (await uploadImage(file, '/admin/uploads')).url : ''; await api.put(`/admin/categories/${c._id}/image`, { image }); reload(); }, file ? 'Image enregistrée.' : 'Image retirée.');
  return <section className="panel"><h2>Catégories de l’accueil</h2><p className="muted">La barre d’icônes ouvre vos catégories. L’icône VIP mène à la section VIP. Neuf icônes au plus sont affichées.</p><p className="muted">Les trois grandes cartes de l’accueil montrent d’abord les catégories qui ont une image, puis les plus fournies. Format conseillé : 1 000 × 1 000 pixels, sujet plutôt vers le bas car le nom s’affiche en haut.</p>
    {!list.some((c) => c.vip) && <p className="muted">Pour l’icône VIP, créez une catégorie dont le nom contient « VIP ».</p>}
    <ul className="icon-list">{list.map((c) => <li key={c._id} className={c.iconHidden || !c.count ? 'off' : ''}><i style={{ background: c.tone }}><Icon n={c.icon} size={24} /></i><b>{c.name}<small>{c.count ? `${c.count} article${c.count > 1 ? 's' : ''} en ligne` : <>Aucun article en ligne : l’icône est cachée. <Link to="/admin/produits">Voir les produits</Link></>}</small></b>
      <span className="cat-photo">{c.image && <img src={asset(c.image)} alt="" />}{admin && <label>{c.image ? 'Changer' : 'Ajouter une image'}<input type="file" className="sr-only" aria-label={`Image de ${c.name}`} disabled={busy} accept="image/png,image/jpeg,image/webp" onChange={(e) => { const x = e.target.files[0]; e.target.value = ''; if (x) picture(c, x); }} /></label>}{admin && c.image && <button className="icon" aria-label={`Retirer l’image de ${c.name}`} disabled={busy} onClick={() => picture(c)}><Icon n="trash" size={16} /></button>}</span>
      <select aria-label={`Icône de ${c.name}`} disabled={!admin || busy} value={c.icon} onChange={(e) => save(c, { icon: e.target.value })}>{CAT_ICONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      <input type="color" aria-label={`Couleur de ${c.name}`} disabled={!admin} key={c.tone} defaultValue={c.tone} onBlur={(e) => e.target.value !== c.tone && save(c, { iconColor: e.target.value })} />
      <label className="switch"><input type="checkbox" disabled={!admin || busy} checked={!c.iconHidden} onChange={() => save(c, { iconHidden: !c.iconHidden })} /><span>{c.iconHidden ? 'Masquée' : 'Affichée'}</span></label></li>)}</ul></section>;
}
export default function Banners() {
  const { user } = useShop(), admin = user.role === 'admin', { data, error, reload, setData } = useLoad(() => api.get('/admin/banners'), []), cats = useLoad(() => api.get('/admin/categories'), []), [act, busy] = useAction(), [confirm, dialog] = useConfirm();
  const links = [...PAGES, ...(cats.data || []).map((c) => [`/boutique?cat=${c.slug}`, `Catégorie : ${c.name}`])];
  const add = (files) => act(async () => { for (const file of files) { const { url } = await uploadImage(file, '/admin/uploads'); await api.post('/admin/banners', { image: url, link: '/boutique' }); } reload(); }, files.length > 1 ? 'Images ajoutées.' : 'Image ajoutée.');
  const move = (i, d) => act(async () => { const l = [...data]; [l[i], l[i + d]] = [l[i + d], l[i]]; setData(await api.put('/admin/banners/order', { ids: l.map((x) => x._id) })); });
  const save = (x, said) => act(async () => { await api.put(`/admin/banners/${x._id}`, x); reload(); }, said);
  const remove = async (x) => { if (await confirm('Supprimer cette image de la bannière ?', 'Supprimer')) act(async () => { await api.del(`/admin/banners/${x._id}`); reload(); }, 'Image supprimée.'); };
  return <><header className="admin-head"><h1>Bannière et icônes</h1></header>
    {admin && <section className="panel"><h2>Ajouter des images</h2><p className="muted">Format conseillé : 1 920 × 740 pixels, en JPG, PNG ou WebP. Utilisez des photos à vous, achetées ou libres de droits.</p><label className={busy ? 'btn drop-btn busy' : 'btn drop-btn'}><Icon n="upload" size={18} /> {busy ? 'Envoi en cours…' : 'Choisir des images'}<input type="file" className="sr-only" multiple disabled={busy} accept="image/png,image/jpeg,image/webp" onChange={(e) => { const l = [...e.target.files]; e.target.value = ''; if (l.length) add(l); }} /></label></section>}
    <section className="panel"><h2>Images de la bannière</h2>{error ? <Failed error={error} retry={reload} /> : !data ? <Loading /> : data.length ? <ul className="banner-list">{data.map((x, i) => <Row key={`${x._id}${x.updatedAt}`} {...{ x, i, links, move, save, remove }} n={data.length} locked={!admin} />)}</ul> : <p className="muted">Aucune image. La bannière montre vos produits en attendant.</p>}
      <p className="muted">Les images passent en premier, puis les articles cochés « Bannière » dans <Link to="/admin/produits">Produits</Link>.</p></section><Icons admin={admin} />{dialog}</>;
}
