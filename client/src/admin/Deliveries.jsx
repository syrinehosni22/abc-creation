import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api, day, dt, query } from '../lib/api.js';
import { PAYMENT_STATUSES, STATUSES } from '../lib/domain.js';
import { useAction, useLoad } from '../lib/store.jsx';
import { Badge, Dialog, Failed, Field, Icon, Loading, useConfirm } from '../components/ui.jsx';
import { TONE } from '../pages/Follow.jsx';

const TABS = ['received', 'confirmed', 'proof', 'preparing', 'shipped', 'ready', 'delivered', 'returned', 'cancelled'];
export const ACTION = { confirmed: 'Confirmer', proof: 'Mettre en attente du visuel', preparing: 'Lancer la préparation', shipped: 'Marquer expédiée', ready: 'Prête au retrait', delivered: 'Marquer livrée', cancelled: 'Annuler', returned: 'Enregistrer un retour' };
/** Étapes possibles pour cette commande. Sans l'avance, une commande personnalisée ne peut pas être confirmée. */
export const nextOf = (o) => o.next.filter((s) => (s === 'proof' ? o.totals.customized : s === 'shipped' ? o.shippingMode === 'home' : s === 'ready' ? o.shippingMode === 'pickup' : s === 'confirmed' ? !o.depositLeft : true));
/** Avance en espèces : l'équipe confirme la somme reçue, ce qui valide la commande. */
export function CashDeposit({ o, done }) {
  const [act, busy] = useAction(), [confirm, dialog] = useConfirm(); if (!o.depositLeft || o.status !== 'received') return null;
  const ok = async () => { if (await confirm(`Avez-vous bien reçu ${dt(o.depositLeft)} en espèces pour la commande ${o.number} ? L’avance sera enregistrée et la commande confirmée.`, 'Oui, valider la commande')) act(async () => done(await api.post(`/admin/orders/${o._id}/cash-deposit`)), 'Avance enregistrée, commande confirmée.'); };
  return <><button className="btn small" disabled={busy} onClick={ok}>Valider l’avance en espèces ({dt(o.depositLeft)})</button>{dialog}</>;
}
export function DeliveryForm({ o, carriers = [], done, close }) {
  const d = o.delivery || {}, [f, set] = useState({ carrier: d.carrier || '', tracking: d.tracking || '', plannedAt: d.plannedAt ? String(d.plannedAt).slice(0, 10) : '', note: d.note || '' }), [act, busy] = useAction(), b = (k) => ({ value: f[k], onChange: (e) => set({ ...f, [k]: e.target.value }) });
  return <form className="form one" onSubmit={(e) => { e.preventDefault(); act(async () => { done(await api.put(`/admin/orders/${o._id}/delivery`, f)); close?.(); }, 'Livraison enregistrée.'); }}><Field label="Transporteur ou livreur" list="transporteurs" {...b('carrier')} /><datalist id="transporteurs">{carriers.map((c) => <option key={c} value={c} />)}</datalist><Field label="Numéro de suivi" {...b('tracking')} /><Field label="Livraison prévue le" type="date" {...b('plannedAt')} /><Field label="Note interne" hint="Jamais montrée au client" rows={2} {...b('note')} /><button className="btn small" disabled={busy}>Enregistrer</button></form>;
}
export default function Deliveries() {
  const [sp, setSp] = useSearchParams(), status = sp.get('statut') || 'received', [q, setQ] = useState(sp.get('q') || ''), { data, error, loading, reload } = useLoad(() => api.get(`/admin/deliveries${query({ status: sp.get('q') ? '' : status, q: sp.get('q') })}`), [sp.toString()]), [act, busy] = useAction(), [confirm, dialog] = useConfirm(), [edit, setEdit] = useState(null);
  const go = async (o, s) => {
    let collect = false;
    if (s === 'delivered' && o.balance > 0) collect = await confirm(`Commande ${o.number} : ${dt(o.balance)} restent à payer. Le livreur a-t-il encaissé cette somme ?`, `Oui, ${dt(o.balance)} encaissés`);
    if (['cancelled', 'returned'].includes(s) && !(await confirm(s === 'cancelled' ? `Annuler la commande ${o.number} ? Le stock réservé sera libéré.` : `Enregistrer le retour de ${o.number} ? Seuls les articles non personnalisés reviennent en stock.`, ACTION[s]))) return;
    act(async () => { await api.post(`/admin/orders/${o._id}/status`, { status: s, collect }); reload(); }, s === 'delivered' && o.balance > 0 && !collect ? 'Commande livrée. Le solde reste à encaisser.' : `${o.number} : ${STATUSES[s]}.`);
  };
  return <><header className="admin-head"><h1>Livraisons et statuts</h1></header>
    <div className="steps-tabs" role="tablist" aria-label="Statuts">{TABS.map((s) => <button key={s} role="tab" aria-selected={!sp.get('q') && s === status} onClick={() => { setQ(''); setSp({ statut: s }, { replace: true }); }}>{STATUSES[s]}<b>{data?.counts[s] || 0}</b></button>)}</div>
    <form className="filters-row" onSubmit={(e) => { e.preventDefault(); setSp(q.trim() ? { statut: status, q: q.trim() } : { statut: status }, { replace: true }); }}><input type="search" aria-label="Rechercher" placeholder="Numéro, client, téléphone, ville, suivi" value={q} onChange={(e) => { setQ(e.target.value); if (!e.target.value) setSp({ statut: status }, { replace: true }); }} /><button className="btn small ghost">Rechercher</button></form>
    {error ? <Failed error={error} retry={reload} /> : !data ? <Loading /> : data.items.length ? <ul className="ship" aria-busy={loading}>{data.items.map((o) => { const a = o.shippingAddress || {}, d = o.delivery || {}; return <li key={o._id}>
      <div><Link to={`/admin/commandes/${o._id}`}><b>{o.number}</b></Link><small>{day(o.createdAt)}</small><span className="ship-tags"><Badge tone={TONE[o.status]}>{STATUSES[o.status]}</Badge><Badge tone={TONE[o.paymentStatus]}>{PAYMENT_STATUSES[o.paymentStatus]}</Badge>{o.totals.customized && <Badge tone="mark">Personnalisée</Badge>}{o.paymentPlan === 'cash' && o.depositLeft > 0 && <Badge tone="warn">Espèces à valider</Badge>}</span></div>
      <div><b>{o.customer.firstName} {o.customer.lastName}</b><a href={`tel:${o.customer.phone}`}>{o.customer.phone}</a><span>{o.shippingMode === 'pickup' ? 'Retrait en point de vente' : [a.street, a.extra, a.zip, a.city, a.region].filter(Boolean).join(', ')}</span><small>{o.items.map((i) => `${i.qty} x ${i.name}`).join(', ')}</small></div>
      <div>{o.balance > 0 ? <span>À encaisser <b>{dt(o.balance)}</b></span> : <span>Rien à encaisser</span>}{o.shippingMode === 'home' && <>{d.carrier && <span>{d.carrier}{d.tracking && `, suivi ${d.tracking}`}</span>}{d.plannedAt && <span>Prévue le {day(d.plannedAt)}</span>}{d.note && <small>{d.note}</small>}{!['cancelled', 'returned', 'delivered'].includes(o.status) && <button className="link" onClick={() => setEdit(o)}>{d.carrier || d.plannedAt ? 'Modifier la livraison' : 'Organiser la livraison'}</button>}</>}</div>
      <div className="ship-go"><CashDeposit o={o} done={reload} />{nextOf(o).map((s) => <button key={s} className={['cancelled', 'returned', 'proof'].includes(s) ? 'btn small ghost' : 'btn small'} disabled={busy || (s === 'preparing' && !!o.block)} onClick={() => go(o, s)}>{ACTION[s]}</button>)}{o.block && ['confirmed', 'proof'].includes(o.status) && <small className="bad">{o.block} <Link to={`/admin/commandes/${o._id}`}>Ouvrir la commande</Link></small>}</div></li>; })}</ul> : <p className="muted">{sp.get('q') ? 'Aucune commande pour cette recherche.' : `Aucune commande « ${STATUSES[status]} ».`}</p>}
    {edit && <Dialog title={`Livraison de ${edit.number}`} onClose={() => setEdit(null)}><DeliveryForm o={edit} carriers={data?.carriers} done={reload} close={() => setEdit(null)} /></Dialog>}{dialog}</>;
}
