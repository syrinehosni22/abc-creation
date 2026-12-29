import { Link } from 'react-router';
import { api, asset, uploadImage } from '../lib/api.js';
import { useAction, useShop } from '../lib/store.jsx';
import { artUrl } from '../lib/art.js';
import { CAT_ICONS, sideIcons } from '../lib/icons.js';
import { Icon, useConfirm } from '../components/ui.jsx';

/** Images et icônes des catégories principales, telles qu'elles s'affichent sur l'accueil. */
export default function Categories() {
  const { user, categories, reload } = useShop(), admin = user.role === 'admin', [act, busy] = useAction(), [confirm, dialog] = useConfirm(), list = sideIcons(categories);
  const save = (c, more, said) => act(async () => { await api.put(`/admin/categories/${c._id}/icon`, { icon: c.icon, iconColor: c.tone, iconHidden: !!c.iconHidden, spotlight: !!c.spotlight, ...more }); reload(); }, said);
  const picture = (c, file) => act(async () => { const image = file ? (await uploadImage(file, '/admin/uploads')).url : ''; await api.put(`/admin/categories/${c._id}/image`, { image }); reload(); }, file ? 'Image enregistrée.' : 'Image retirée.');
  const remove = async (c) => { if (await confirm(`Retirer l’image de « ${c.name} » ? Une photo de produit la remplacera.`, 'Retirer')) picture(c); };
  return <><header className="admin-head"><h1>Catégories</h1><Link className="btn small ghost" to="/admin/contenus">Ajouter ou supprimer une catégorie</Link></header>
    <section className="panel"><h2>Images et icônes</h2><p className="muted">L’image d’une catégorie s’affiche sur l’accueil, dans les grandes cartes et dans « Nos catégories ». Format conseillé : 1 000 × 1 000 pixels, avec le sujet plutôt vers le bas, car le nom s’affiche en haut. Utilisez des photos à vous, achetées ou libres de droits.</p>
      {!list.some((c) => c.vip) && <p className="muted">Pour l’icône VIP, créez une catégorie dont le nom contient « VIP ».</p>}
      <ul className="cat-admin">{list.map((c) => { const auto = c.photos?.[0] ? asset(c.photos[0]) : c.art ? artUrl(c.art, c.color) : null; return <li key={c._id}>
        <div className={c.image ? 'pic own' : 'pic'}>{(c.image || auto) && <img src={c.image ? asset(c.image) : auto} alt="" />}<b>{c.name}</b>{!c.image && <small>Photo automatique</small>}</div>
        <p>{c.count ? `${c.count} article${c.count > 1 ? 's' : ''} en ligne` : <>Aucun article en ligne : la catégorie est cachée. <Link to="/admin/produits">Voir les produits</Link></>}</p>
        {admin && <div className="row"><label className={busy ? 'btn small pick busy' : 'btn small pick'}><Icon n="upload" size={16} /> {c.image ? 'Changer l’image' : 'Choisir une image'}<input type="file" className="sr-only" aria-label={`Image de ${c.name}`} disabled={busy} accept="image/png,image/jpeg,image/webp" onChange={(e) => { const x = e.target.files[0]; e.target.value = ''; if (x) picture(c, x); }} /></label>{c.image && <button className="icon" aria-label={`Retirer l’image de ${c.name}`} disabled={busy} onClick={() => remove(c)}><Icon n="trash" size={18} /></button>}</div>}
        <label className="switch"><input type="checkbox" disabled={!admin || busy} checked={!!c.spotlight} onChange={() => save(c, { spotlight: !c.spotlight }, c.spotlight ? 'Retirée des grandes cartes.' : 'Ajoutée aux grandes cartes.')} /><span>Grande carte de l’accueil</span></label>
        <label className="switch"><input type="checkbox" disabled={!admin || busy} checked={!c.iconHidden} onChange={() => save(c, { iconHidden: !c.iconHidden }, 'Icône enregistrée.')} /><span>Icône dans la barre de droite</span></label>
        <div className="row tone"><i style={{ background: c.tone }}><Icon n={c.icon} size={22} /></i><select aria-label={`Icône de ${c.name}`} disabled={!admin || busy} value={c.icon} onChange={(e) => save(c, { icon: e.target.value }, 'Icône enregistrée.')}>{CAT_ICONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select><input type="color" aria-label={`Couleur de ${c.name}`} disabled={!admin} key={c.tone} defaultValue={c.tone} onBlur={(e) => e.target.value !== c.tone && save(c, { iconColor: e.target.value }, 'Couleur enregistrée.')} /></div></li>; })}</ul>
      <p className="muted">L’accueil montre trois grandes cartes. Si vous en cochez moins de trois, il complète avec les catégories qui ont une image, puis les plus fournies. La barre de droite montre neuf icônes au plus.</p></section>{dialog}</>;
}
