import { useState } from 'react';
import { Link, Navigate, NavLink, useLocation, useNavigate, useParams } from 'react-router';
import { api, asset, day, dt, REGIONS } from '../lib/api.js';
import { PAYMENT_STATUSES, QUOTE_STATUSES, STATUSES, paymentStatus } from '../lib/domain.js';
import { useAction, useLoad, useShop } from '../lib/store.jsx';
import { Badge, Empty, Failed, Field, Icon, Loading, Picture, useConfirm } from '../components/ui.jsx';
import { TONE } from './Follow.jsx';

const useForm = (init) => { const [f, set] = useState(init); return [f, (k) => ({ value: f[k] ?? '', onChange: (e) => set({ ...f, [k]: e.target.value }) }), set]; };
export function Login({ register }) {
  const { signIn, user } = useShop(), nav = useNavigate(), loc = useLocation(), to = loc.state?.from || '/compte', [act, busy] = useAction(), [f, bind, set] = useForm({ type: 'particulier' });
  if (user) return <Navigate to={user.role !== 'client' && to === '/compte' ? '/admin' : to} replace />;
  return <div className="wrap page narrow"><h1>{register ? 'Créer un compte' : 'Connexion'}</h1><form className="form one" onSubmit={(e) => { e.preventDefault(); act(async () => { signIn(await api.post(register ? '/auth/register' : '/auth/login', f)); }); }}>
    {register && <><div className="chips">{[['particulier', 'Particulier'], ['entreprise', 'Entreprise']].map(([v, l]) => <button key={v} type="button" aria-pressed={f.type === v} onClick={() => set({ ...f, type: v })}>{l}</button>)}</div><div className="form"><Field label="Prénom" required autoComplete="given-name" {...bind('firstName')} /><Field label="Nom" required autoComplete="family-name" {...bind('lastName')} />{f.type === 'entreprise' && <><Field label="Raison sociale" required {...bind('company')} /><Field label="Matricule fiscal" {...bind('taxId')} /></>}</div><Field label="Téléphone" type="tel" autoComplete="tel" {...bind('phone')} /></>}
    <Field label="E-mail" type="email" required autoComplete="email" {...bind('email')} /><Field label="Mot de passe" type="password" required minLength={register ? 8 : undefined} autoComplete={register ? 'new-password' : 'current-password'} hint={register && '8 caractères au minimum'} {...bind('password')} /><button className="btn big full" disabled={busy}>{register ? 'Créer mon compte' : 'Me connecter'}</button></form>
    <p>{register ? <>Déjà un compte ? <Link to="/connexion" state={loc.state}>Me connecter</Link></> : <><Link to="/mot-de-passe-oublie">Mot de passe oublié</Link><br />Pas encore de compte ? <Link to="/inscription" state={loc.state}>En créer un</Link></>}</p></div>;
}
export function Forgot() {
  const [sent, setSent] = useState(false), [act, busy] = useAction(), [f, bind] = useForm({});
  return <div className="wrap page narrow"><h1>Mot de passe oublié</h1>{sent ? <p className="note good">Si un compte existe avec cette adresse, vous allez recevoir un lien valable une heure.</p> : <form className="form one" onSubmit={(e) => { e.preventDefault(); act(async () => { await api.post('/auth/forgot', f); setSent(true); }); }}><Field label="E-mail" type="email" required autoComplete="email" {...bind('email')} /><button className="btn big full" disabled={busy}>Recevoir le lien</button></form>}</div>;
}
export function Reset() {
  const { token } = useParams(), { signIn } = useShop(), nav = useNavigate(), [act, busy] = useAction(), [f, bind] = useForm({});
  return <div className="wrap page narrow"><h1>Nouveau mot de passe</h1><form className="form one" onSubmit={(e) => { e.preventDefault(); act(async () => { signIn(await api.post('/auth/reset', { token, ...f })); nav('/compte'); }, 'Mot de passe modifié.'); }}><Field label="Nouveau mot de passe" type="password" required minLength={8} autoComplete="new-password" hint="8 caractères au minimum" {...bind('password')} /><button className="btn big full" disabled={busy}>Enregistrer</button></form></div>;
}
export default function Account() {
  const { user, ready, signOut } = useShop(), { tab = 'commandes' } = useParams();
  if (!ready) return <div className="wrap"><Loading /></div>; if (!user) return <Navigate to="/connexion" state={{ from: `/compte${tab === 'commandes' ? '' : `/${tab}`}` }} replace />;
  const View = { commandes: Orders, devis: Quotes, designs: Designs, profil: Profile }[tab] || Orders;
  return <div className="wrap page"><div className="title"><h1>Bonjour {user.firstName}</h1><button className="link" onClick={signOut}>Se déconnecter</button></div><nav className="tabs links" aria-label="Mon compte">{[['', 'Commandes'], ['devis', 'Devis'], ['designs', 'Designs'], ['profil', 'Profil']].map(([k, l]) => <NavLink key={k} end to={`/compte${k && `/${k}`}`}>{l}</NavLink>)}</nav><View /></div>;
}
function Orders() {
  const { data, error, reload } = useLoad(() => api.get('/account/orders'), []);
  if (error) return <Failed error={error} retry={reload} />; if (!data) return <Loading />; if (!data.length) return <Empty to="/boutique" label="Voir la boutique">Vous n’avez pas encore de commande.</Empty>;
  return <ul className="rows">{data.map((o) => <li key={o._id}><Link to={`/commande/${o.token}`}><b>{o.number}</b><span>{day(o.createdAt)}</span><span className="grow">{o.items.map((i) => i.name).join(', ')}</span><Badge tone={TONE[o.status]}>{STATUSES[o.status]}</Badge><Badge tone={TONE[paymentStatus(o)]}>{PAYMENT_STATUSES[paymentStatus(o)]}</Badge><b>{dt(o.totals.total)}</b></Link></li>)}</ul>;
}
function Quotes() {
  const { data, error, reload } = useLoad(() => api.get('/account/quotes'), []);
  if (error) return <Failed error={error} retry={reload} />; if (!data) return <Loading />; if (!data.length) return <Empty to="/entreprises" label="Demander un devis">Vous n’avez pas encore de devis.</Empty>;
  return <ul className="rows">{data.map((q) => <li key={q._id}><Link to={`/devis/${q.token}`}><b>{q.number}</b><span>{day(q.createdAt)}</span><span className="grow">{q.items.map((i) => `${i.name} x ${i.qty}`).join(', ')}</span><Badge tone={TONE[q.status]}>{QUOTE_STATUSES[q.status]}</Badge><b>{q.totals && !['received', 'pricing'].includes(q.status) ? dt(q.totals.total) : ''}</b></Link></li>)}</ul>;
}
function Designs() {
  const { data, error, reload } = useLoad(() => api.get('/account/designs'), []), [act] = useAction(), { toast } = useShop(), [confirm, dialog] = useConfirm();
  if (error) return <Failed error={error} retry={reload} />; if (!data) return <Loading />; if (!data.length) return <Empty to="/boutique?customizable=1" label="Créer un design">Enregistrez un design dans l’éditeur pour le retrouver ici.</Empty>;
  const share = (d) => act(async () => { const { token } = await api.post(`/account/designs/${d._id}/share`), url = `${location.origin}/design/${token}`; try { await navigator.clipboard.writeText(url); toast('Lien de partage copié.'); } catch { toast(url); } });
  return <><div className="grid">{data.map((d) => <article className="card" key={d._id}><Link className="card-pic" to={`/personnaliser/${d.product?.slug}?design=${d._id}`}><Picture p={{ name: d.name }} preview={Object.values(d.previews || {})[0]} /></Link><div className="card-txt"><h3>{d.name}</h3><small>{d.product?.name}, {d.color}</small><div className="row small"><Link to={`/personnaliser/${d.product?.slug}?design=${d._id}`}>Reprendre</Link><button className="link" onClick={() => share(d)}>Partager</button><button className="link" onClick={async () => { if (await confirm(`Supprimer le design « ${d.name} » ?`, 'Supprimer')) act(async () => { await api.del(`/account/designs/${d._id}`); reload(); }, 'Design supprimé.'); }}>Supprimer</button></div></div></article>)}</div>{dialog}</>;
}
function Profile() {
  const { user, setUser } = useShop(), [act, busy] = useAction(), [f, bind] = useForm({ ...user, ...user.address });
  return <form onSubmit={(e) => { e.preventDefault(); act(async () => { const { user: u } = await api.put('/auth/me', { ...f, address: { street: f.street, city: f.city, region: f.region, zip: f.zip } }); setUser(u); }, 'Profil enregistré.'); }}><div className="form"><Field label="Prénom" required {...bind('firstName')} /><Field label="Nom" required {...bind('lastName')} /><Field label="E-mail" value={user.email} disabled readOnly /><Field label="Téléphone" type="tel" {...bind('phone')} /><Field label="Type de compte"><select {...bind('type')}><option value="particulier">Particulier</option><option value="entreprise">Entreprise</option></select></Field><Field label="Entreprise" {...bind('company')} /><Field label="Matricule fiscal" {...bind('taxId')} /><Field label="Rue et numéro" {...bind('street')} /><Field label="Ville" {...bind('city')} /><Field label="Gouvernorat"><select {...bind('region')}><option value="">Choisir</option>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select></Field><Field label="Code postal" {...bind('zip')} /></div><button className="btn" disabled={busy}>Enregistrer</button></form>;
}
export function SharedDesign() {
  const { token } = useParams(), { data: d, error } = useLoad(() => api.get(`/designs/shared/${token}`), [token]);
  if (error) return <div className="wrap"><Failed error={error} /></div>; if (!d) return <div className="wrap"><Loading /></div>;
  return <div className="wrap page"><h1>{d.name}</h1><p>{d.product?.name}, {d.color}</p><div className="grid">{Object.entries(d.previews).map(([k, u]) => <Picture key={k} p={d} preview={u} />)}</div><Link className="btn big" to={`/personnaliser/${d.product.slug}?partage=${token}`}>Utiliser ce design</Link></div>;
}
