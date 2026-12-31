import { useEffect, useRef, useState } from 'react';
import { goods, track } from '../lib/pixel.js';
import { Link, useNavigate } from 'react-router';
import { api, asset, DEMO, dt, readStore, REGIONS, uploadImage, writeStore } from '../lib/api.js';
import { lineQty } from '../lib/domain.js';
import { useAction, useLoad, useShop } from '../lib/store.jsx';
import { Empty, Failed, Field, Icon, Loading, Picture, Qty } from '../components/ui.jsx';

export const payload = (cart) => cart.map(({ product, name, color, sizes, option, technique, decor, zones, previews }) => ({ product, name, color, sizes, option, technique, decor, zones, previews }));
const light = (cart) => payload(cart).map(({ previews, ...l }) => l);
export const LineText = ({ l }) => { const { settings } = useShop(); return <><small>{[l.color, l.option, l.finish].filter(Boolean).join(', ')}</small>{Object.keys(l.zones || {}).length > 0 && <small className="mark">Personnalisé{l.technique && `, ${settings?.techniques.find((t) => t.key === l.technique)?.label || l.technique}`}</small>}</>; };
export function useCartPrice(shipping, promoCode) {
  const { cart } = useShop();
  return useLoad(() => (cart.length ? api.post('/cart/price', { lines: light(cart), shipping, promoCode }) : Promise.resolve(null)), [JSON.stringify(cart.map((l) => [l.key, l.sizes, l.zones, l.option, l.technique, l.color, l.decor])), shipping, promoCode]);
}
const Totals = ({ t }) => <dl className="totals"><dt>Sous-total</dt><dd>{dt(t.subtotal)}</dd>{t.promoDiscount > 0 && <><dt>Code promo</dt><dd>-{dt(t.promoDiscount)}</dd></>}<dt>Livraison</dt><dd>{t.shipping ? dt(t.shipping) : 'Offerte'}</dd><dt className="grand">Total TTC</dt><dd className="grand">{dt(t.total)}</dd></dl>;

export default function Cart() {
  const { cart, setLine, removeLine, clearCart, settings } = useShop(), nav = useNavigate(), [code, setCode] = useState(() => readStore('abc.promo', '')), [draft, setDraft] = useState(code);
  const { data, error, loading, reload } = useCartPrice('home', code); useEffect(() => writeStore('abc.promo', code || null), [code]);
  if (!cart.length) return <div className="wrap page"><h1>Mon panier</h1><Empty to="/boutique" label="Voir la boutique">Votre panier est vide.</Empty></div>;
  const t = data?.totals, noTotal = data?.lines.some((d) => d.quoteOnly), pct = t && settings?.freeShippingFrom ? Math.min(100, (1 - t.missingForFree / settings.freeShippingFrom) * 100) : 0;
  return <div className="wrap page"><h1>Mon panier</h1><div className="with-side"><div>
    <ul className="lines">{cart.map((l, i) => { const custom = Object.keys(l.zones || {}).length > 0, d = data?.lines[i]; return <li key={l.key}>
      <div className="line-pics">{custom ? Object.entries(l.previews).map(([k, u]) => <Picture key={k} p={l} preview={u} alt={`${l.name}, ${k}`} />) : l.photo ? <span className="pic"><img src={asset(l.photo)} alt={l.name} /></span> : <Picture p={{ ...l, customizable: false }} hex={l.hex} />}</div>
      <div className="line-txt"><Link to={`/produit/${l.slug}`}><b>{l.name}</b></Link><LineText l={l} /><div className="line-sizes">{Object.entries(l.sizes).map(([s, n]) => <span key={s}>{s !== 'Unique' && <b>{s}</b>}<Qty value={n} min={1} label={`quantité ${l.name} ${s}`} onChange={(v) => setLine(l.key, { sizes: { ...l.sizes, [s]: v } })} />{Object.keys(l.sizes).length > 1 && <button className="link" aria-label={`Retirer la taille ${s}`} onClick={() => { const { [s]: _, ...rest } = l.sizes; setLine(l.key, { sizes: rest }); }}>Retirer</button>}</span>)}</div>
        <div className="row small">{custom && <Link to={`/personnaliser/${l.slug}?ligne=${l.key}`}><Icon n="brush" size={16} /> Modifier le design</Link>}<button className="link" onClick={() => removeLine(l.key)}><Icon n="trash" size={16} /> Supprimer</button></div></div>
      <div className="line-price">{d?.quoteOnly ? <b>Sur devis</b> : d ? <><b>{dt(d.total)}</b><small>{dt(d.unit)} l’unité</small>{d.discountPct > 0 && <small className="mark">remise {d.discountPct} %</small>}</> : '…'}</div></li>; })}</ul>
    <div className="row between"><Link to="/boutique">Continuer mes achats</Link><button className="link" onClick={clearCart}>Vider le panier</button></div></div>
    <aside className="side"><h2>Résumé</h2>{error ? <Failed error={error} retry={reload} /> : !t ? <Loading what="Calcul du prix" /> : <div aria-busy={loading}>
      <form className="row" onSubmit={(e) => { e.preventDefault(); setCode(draft.trim()); }}><input aria-label="Code promo" placeholder="Code promo" value={draft} onChange={(e) => setDraft(e.target.value)} /><button className="btn small ghost">Appliquer</button></form>{data.promoMessage && <p className="note bad">{data.promoMessage}</p>}{data.promoOk && <p className="note good">Code {code.toUpperCase()} appliqué. <button className="link" onClick={() => { setCode(''); setDraft(''); }}>Retirer</button></p>}
      {!noTotal && <Totals t={t} />}{!noTotal && t.missingForFree > 0 ? <p className="free"><i style={{ width: `${pct}%` }} />Encore {dt(t.missingForFree)} pour la livraison offerte.</p> : null}
      {!noTotal && t.customized && <p className="note"><b>Avance : {dt(t.deposit)}</b><br />Vos articles personnalisés sont préparés après cette avance, à payer en ligne ou en espèces. Reste ensuite {dt(t.total - t.deposit)}.</p>}
      {data.short.length > 0 && !data.quoteRequired && <p className="note bad">Stock insuffisant : {data.short.join(' ; ')}.</p>}{data.quoteRequired && <p className="note">Ce panier contient un article sur devis ou une grande quantité. Nous vous enverrons un prix.</p>}
      {!data.quoteRequired && <button className="btn big full" disabled={data.short.length > 0} onClick={() => nav('/commander')}>Commander</button>}<button className={data.quoteRequired ? 'btn big full' : 'btn full ghost'} onClick={() => nav('/demande-de-devis')}>Demander un devis</button></div>}</aside></div></div>;
}
const blank = { firstName: '', lastName: '', email: '', phone: '', company: '', taxId: '', street: '', extra: '', city: '', region: '', zip: '' };
export function useContactForm() {
  const { user } = useShop(), [f, set] = useState(() => ({ ...blank, ...readStore('abc.contact', {}) }));
  useEffect(() => { if (user) set((x) => ({ ...x, ...Object.fromEntries(Object.entries({ ...user, ...user.address }).filter(([k, v]) => k in blank && v && !x[k])) })); }, [user]);
  useEffect(() => writeStore('abc.contact', f), [f]);
  const bind = (k) => ({ value: f[k], onChange: (e) => set({ ...f, [k]: e.target.value }) });
  return { f, bind, customer: { firstName: f.firstName, lastName: f.lastName, email: f.email, phone: f.phone, company: f.company, taxId: f.taxId }, address: { street: f.street, extra: f.extra, city: f.city, region: f.region, zip: f.zip } };
}
export const ContactFields = ({ bind, required = true }) => <><h2>Vos coordonnées</h2><div className="form"><Field label="Prénom" required autoComplete="given-name" {...bind('firstName')} /><Field label="Nom" required autoComplete="family-name" {...bind('lastName')} /><Field label="E-mail" type="email" required autoComplete="email" {...bind('email')} /><Field label="Téléphone" type="tel" required autoComplete="tel" {...bind('phone')} /><Field label="Entreprise (facultatif)" autoComplete="organization" {...bind('company')} /><Field label="Matricule fiscal (facultatif)" {...bind('taxId')} /></div>
  <h2>Adresse</h2><div className="form"><Field label="Rue et numéro" wide required={required} autoComplete="address-line1" {...bind('street')} /><Field label="Complément (facultatif)" wide autoComplete="address-line2" {...bind('extra')} /><Field label="Ville" required={required} autoComplete="address-level2" {...bind('city')} /><Field label="Gouvernorat" required={required}><select required={required} {...bind('region')}><option value="">Choisir</option>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select></Field><Field label="Code postal" inputMode="numeric" autoComplete="postal-code" {...bind('zip')} /></div></>;

const basket = (cart, value) => goods(cart.map((l) => ({ id: l.slug, name: l.name, qty: lineQty(l) })), value);
export function Checkout() {
  const { cart, clearCart } = useShop(), nav = useNavigate(), form = useContactForm(), [mode, setMode] = useState('home'), [plan, setPlan] = useState(''), [note, setNote] = useState(''), [terms, setTerms] = useState(false), [act, busy] = useAction(), code = readStore('abc.promo', '');
  const [other, setOther] = useState(false), [ship, setShip] = useState({ street: '', city: '', region: '', zip: '' }), sb = (k) => ({ value: ship[k], onChange: (e) => setShip({ ...ship, [k]: e.target.value }) });
  const { data, error, reload } = useCartPrice(mode, code), t = data?.totals;
  useEffect(() => { if (t) setPlan((p) => (t.customized ? (['full', 'cash'].includes(p) ? p : 'deposit') : p === 'delivery' ? p : 'full')); }, [t?.customized]); // eslint-disable-line
  const begun = useRef(false); useEffect(() => { if (t && !begun.current) { begun.current = true; track('InitiateCheckout', { ...basket(cart, t.total), num_items: cart.reduce((s, l) => s + lineQty(l), 0) }); } }, [t]); // eslint-disable-line
  if (!cart.length && !busy) return <div className="wrap page"><Empty to="/boutique" label="Voir la boutique">Votre panier est vide.</Empty></div>;
  const now = !t || ['delivery', 'cash'].includes(plan) ? 0 : plan === 'deposit' ? t.deposit : t.total;
  const send = (e) => { e.preventDefault(); act(async () => {
    const r = await api.post('/orders', { lines: payload(cart), customer: form.customer, address: form.address, shippingAddress: other ? ship : null, shippingMode: mode, promoCode: code, note, plan, acceptTerms: terms });
    track('Purchase', { ...basket(cart, t?.total), num_items: cart.reduce((s, l) => s + lineQty(l), 0) }, r.number); // avant de quitter la page : l'adresse de la commande reste privée
    let to = `/commande/${r.token}`; if (r.needsPayment) try { const { url } = await api.post(`/orders/${r.token}/pay`); if (DEMO || url.startsWith(location.origin)) to = url.replace(/^https?:\/\/[^/]+/, ''); else { clearCart(); writeStore('abc.promo', null); location.href = url; return; } } catch { /* la page de commande permet de relancer le paiement */ }
    nav(to, { replace: true }); clearCart(); writeStore('abc.promo', null);
  }); };
  const choice = (v, title, text) => <label className={plan === v ? 'pay on' : 'pay'}><input type="radio" name="plan" checked={plan === v} onChange={() => setPlan(v)} /><span><b>{title}</b>{text}</span></label>;
  return <div className="wrap page"><h1>Commander</h1><form className="with-side" onSubmit={send}><div><ContactFields bind={form.bind} />
    <h2>Livraison</h2><div className="pays">{[['home', 'À domicile', t && mode === 'home' ? (t.shipping ? dt(t.shipping) : 'Offerte') : 'En Tunisie'], ['pickup', 'Retrait en point de vente', 'Gratuit']].map(([v, a, b]) => <label key={v} className={mode === v ? 'pay on' : 'pay'}><input type="radio" name="mode" checked={mode === v} onChange={() => setMode(v)} /><span><b>{a}</b>{b}</span></label>)}</div>
    {mode === 'home' && <><label className="check"><input type="checkbox" checked={other} onChange={(e) => setOther(e.target.checked)} />Livrer à une autre adresse</label>{other && <div className="form"><Field label="Rue et numéro" wide required {...sb('street')} /><Field label="Ville" required {...sb('city')} /><Field label="Gouvernorat" required><select required {...sb('region')}><option value="">Choisir</option>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select></Field><Field label="Code postal" {...sb('zip')} /></div>}</>}
    <Field label="Note pour la commande (facultatif)" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
    <h2>Paiement</h2>{t && <div className="pays">{t.customized ? <>{choice('deposit', `Avance de ${dt(t.deposit)} en ligne`, `Par carte, puis ${dt(t.total - t.deposit)} à la livraison ou en ligne`)}{choice('cash', `Avance de ${dt(t.deposit)} en espèces`, 'À verser à notre point de vente. La commande est validée à la réception')}{choice('full', `Total de ${dt(t.total)} en ligne`, 'Par carte, plus rien à payer ensuite')}</> : <>{choice('full', 'Carte bancaire', `${dt(t.total)} maintenant`)}{choice('delivery', 'À la livraison', `${dt(t.total)} au livreur ou au retrait`)}</>}</div>}
    {t?.customized && <p className="note">Un article personnalisé exige une avance de 50 % au minimum. Sans elle, la commande n’est pas préparée.</p>}
    <label className="check"><input type="checkbox" required checked={terms} onChange={(e) => setTerms(e.target.checked)} /><span>J’accepte les <Link to="/conditions" target={DEMO ? undefined : '_blank'}>conditions générales</Link>. *</span></label></div>
    <aside className="side"><h2>Votre commande</h2>{error ? <Failed error={error} retry={reload} /> : !t ? <Loading what="Calcul du prix" /> : <><ul className="mini">{cart.map((l, i) => <li key={l.key}><span>{lineQty(l)} x {l.name}</span><b>{dt(data.lines[i]?.total)}</b></li>)}</ul><Totals t={t} /><p className="sum">{plan === 'cash' ? 'Avance en espèces' : 'À payer maintenant'} <b>{dt(plan === 'cash' ? t.deposit : now)}</b></p>{data.short.length > 0 && <p className="note bad">Stock insuffisant : {data.short.join(' ; ')}.</p>}<button className="btn big full" disabled={busy || data.short.length > 0 || data.quoteRequired}>{busy ? 'Envoi…' : now ? `Payer ${dt(now)}` : 'Confirmer la commande'}</button></>}</aside></form></div>;
}
export function QuoteRequest() {
  const { cart, clearCart, settings, toast } = useShop(), nav = useNavigate(), form = useContactForm(), [act, busy] = useAction(), [x, setX] = useState({ technique: '', desiredDate: '', note: '' }), [logo, setLogo] = useState(null);
  if (!cart.length && !busy) return <div className="wrap page"><h1>Demander un devis</h1><Empty to="/boutique" label="Choisir des produits">Ajoutez d’abord les produits qui vous intéressent au panier.</Empty></div>;
  const bind = (k) => ({ value: x[k], onChange: (e) => setX({ ...x, [k]: e.target.value }) }), soon = new Date(Date.now() + 864e5).toLocaleDateString('sv');
  return <div className="wrap page"><h1>Demander un devis</h1><form className="with-side" onSubmit={(e) => { e.preventDefault(); act(async () => { const r = await api.post('/quotes', { lines: payload(cart), customer: form.customer, address: form.address, logo: logo?.url, ...x }); track('Lead', { content_name: 'Demande de devis' }, r.number); nav(`/devis/${r.token}`, { replace: true }); clearCart(); }); }}>
    <div><ContactFields bind={form.bind} required={false} /><h2>Votre projet</h2><div className="form"><Field label="Technique souhaitée"><select {...bind('technique')}><option value="">À conseiller</option>{settings?.techniques.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select></Field><Field label="Date souhaitée" type="date" min={soon} {...bind('desiredDate')} /><Field label="Votre logo" hint={logo ? `Ajouté : ${logo.name}` : 'PNG, JPG, WebP ou SVG, 15 Mo maximum'}><input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={(e) => { const file = e.target.files[0]; if (file) act(async () => { const r = await uploadImage(file); setLogo({ ...r, name: file.name }); toast('Logo ajouté.'); }); }} /></Field><Field label="Précisions" wide rows={4} placeholder="Emplacement du logo, couleurs, usage, livraison…" {...bind('note')} /></div></div>
    <aside className="side"><h2>Articles</h2><ul className="mini">{cart.map((l) => <li key={l.key}><span>{l.name}, {l.color}<br /><small>{Object.entries(l.sizes).map(([s, n]) => `${s === 'Unique' ? '' : `${s} : `}${n}`).join(', ')}</small></span><b>x {lineQty(l)}</b></li>)}</ul><Link to="/panier">Modifier les quantités</Link><p className="muted">Le devis est envoyé par e-mail. Vous l’acceptez ou le commentez en ligne.</p><button className="btn big full" disabled={busy}>{busy ? 'Envoi…' : 'Envoyer ma demande'}</button></aside></form></div>;
}
