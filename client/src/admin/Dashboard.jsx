import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { api, dt, query } from '../lib/api.js';
import { useLoad } from '../lib/store.jsx';
import { Failed, Loading } from '../components/ui.jsx';

const iso = (d) => new Date(d).toLocaleDateString('sv');
const ago = (n) => iso(Date.now() - n * 864e5), year = new Date().getFullYear();
const RANGES = { 7: ['7 jours', () => [ago(6), iso(Date.now()), 'day']], 30: ['30 jours', () => [ago(29), iso(Date.now()), 'day']], 90: ['90 jours', () => [ago(89), iso(Date.now()), 'day']], year: ['Cette année', () => [`${year}-01-01`, iso(Date.now()), 'month']] };
const label = (k, long) => (k.length === 4 ? k : new Date(`${k}${k.length === 7 ? '-01' : ''}T00:00`).toLocaleDateString('fr-FR', k.length === 7 ? { month: long ? 'long' : 'short', year: long ? 'numeric' : undefined } : { day: 'numeric', month: long ? 'long' : 'short' }));
export default function Dashboard() {
  const [r, setR] = useState(() => { const [from, to, unit] = RANGES[30][1](); return { key: '30', from, to, unit }; });
  const { data: s, error, loading, reload } = useLoad(() => api.get(`/admin/stats${query({ from: r.from, to: r.to, unit: r.unit })}`), [r.from, r.to, r.unit]);
  const set = (p) => setR({ ...r, key: '', ...p });
  return <><header className="admin-head"><h1>Tableau de bord</h1><div className="filters-row"><div className="chips">{Object.entries(RANGES).map(([k, [l, f]]) => <button key={k} aria-pressed={r.key === k} onClick={() => { const [from, to, unit] = f(); setR({ key: k, from, to, unit }); }}>{l}</button>)}</div><label>Du <input type="date" value={r.from} max={r.to} onChange={(e) => e.target.value && set({ from: e.target.value })} /></label><label>au <input type="date" value={r.to} min={r.from} onChange={(e) => e.target.value && set({ to: e.target.value })} /></label><label>par <select value={r.unit} onChange={(e) => set({ unit: e.target.value })}><option value="day">jour</option><option value="month">mois</option><option value="year">année</option></select></label></div></header>
    {error ? <Failed error={error} retry={reload} /> : !s ? <Loading what="Calcul des statistiques" /> : <div aria-busy={loading}>
      <section className="kpis"><Kpi main name="Recette nette encaissée" v={dt(s.current.net)} cur={s.current.net} prev={s.previous.net} note={`${dt(s.current.ht)} HT, ${dt(s.current.vat)} de TVA`} /><Kpi name="Commandes" v={s.current.orders} cur={s.current.orders} prev={s.previous.orders} /><Kpi name="Panier moyen" v={dt(s.current.averageCart)} cur={s.current.averageCart} prev={s.previous.averageCart} /><Kpi name="Soldes à encaisser" v={dt(s.toCollect)} note="Toutes commandes en cours" /><Kpi name="Devis en attente" v={s.quotes.open} note={s.quotes.rate == null ? 'Aucun devis envoyé' : `${s.quotes.rate} % des devis envoyés acceptés`} to="/admin/devis" /></section>
      <section className="panel"><h2>Encaissements</h2><Bars data={s.series} /><p className="parts"><span>Encaissé <b>{dt(s.current.collected)}</b></span><span>dont avances <b>{dt(s.current.deposits)}</b></span><span>Remboursé <b>{dt(s.current.refunds)}</b></span><span>Ventes commandées <b>{dt(s.current.sales)}</b></span></p></section>
      <div className="panels"><Rank title="Produits les plus vendus" list={s.byProduct} unit="pièces" /><Rank title="Ventes par catégorie" list={s.byCategory} unit="pièces" /><Rank title="Meilleurs clients" list={s.byCustomer} unit="commandes" /><Rank title="Recettes par type de vente" list={s.byType} unit="paiements" /><Rank title="Recettes par moyen de paiement" list={s.byMethod} unit="paiements" />
        <section className="panel"><h2>Stock</h2><p className="parts"><span>Unités <b>{s.stock.units.toLocaleString('fr-FR')}</b></span><span>Valeur au coût <b>{dt(s.stock.value)}</b></span></p><h3>{s.stock.alerts.length} alerte{s.stock.alerts.length > 1 ? 's' : ''}</h3>{s.stock.alerts.length ? <ul className="alerts">{s.stock.alerts.slice(0, 6).map((a) => <li key={a.product + a.color + a.size}><span>{a.product}, {a.color}{a.size !== 'Unique' && `, ${a.size}`}</span><b className={a.available <= 0 ? 'bad' : ''}>{a.available} restant{a.available > 1 ? 's' : ''}</b></li>)}</ul> : <p className="muted">Aucun article sous son seuil.</p>}<Link to="/admin/stock?alertes=1">Gérer le stock</Link>{s.stock.unsold.length > 0 && <details><summary>{s.stock.unsold.length} produit{s.stock.unsold.length > 1 ? 's' : ''} sans vente sur la période</summary><p>{s.stock.unsold.join(', ')}</p></details>}</section></div></div>}</>;
}
function Kpi({ name, v, cur, prev, note, main, to }) {
  const d = prev ? Math.round(((cur - prev) / prev) * 100) : null, C = to ? Link : 'div';
  return <C to={to} className={main ? 'kpi main' : 'kpi'}><span>{name}</span><b>{v}</b>{d != null && <small className={d >= 0 ? 'up' : 'dn'}>{d >= 0 ? '▲ +' : '▼ '}{d} % sur la période précédente</small>}{note && <small>{note}</small>}</C>;
}
function Rank({ title, list, unit }) {
  const max = Math.max(...list.map((x) => x.revenue), 1);
  return <section className="panel"><h2>{title}</h2>{list.length ? <ul className="rank">{list.slice(0, 6).map((x) => <li key={x.label}><span>{x.label}</span><b>{dt(x.revenue)}</b><i><u style={{ width: `${Math.max(1, (x.revenue / max) * 100)}%` }} /></i><small>{x.qty} {x.qty > 1 ? unit : unit.replace(/s$/, '')}</small></li>)}</ul> : <p className="muted">Aucune vente sur cette période.</p>}</section>;
}
function Bars({ data }) {
  const box = useRef(null), [w, setW] = useState(0), [on, setOn] = useState(null);
  useLayoutEffect(() => { const ro = new ResizeObserver(([e]) => setW(e.contentRect.width)); ro.observe(box.current); return () => ro.disconnect(); }, []);
  const H = 240, L = 52, B = 26, T = 12, raw = Math.max(...data.map((d) => d.collected), 1), p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map((x) => (x * p) / 2).find((x) => raw / x <= 5), max = Math.ceil(raw / step) * step, y = (v) => T + (H - T - B) * (1 - v / max), bw = (w - L) / data.length, every = Math.ceil(data.length / Math.max(2, Math.floor((w - L) / 70))), d = on != null && data[on];
  return <div className="bars" ref={box}>{w > 0 && <svg width={w} height={H} role="img" aria-label={`Encaissements, maximum ${dt(raw)}`} onMouseLeave={() => setOn(null)} onPointerMove={(e) => { const i = Math.floor((e.clientX - box.current.getBoundingClientRect().left - L) / bw); setOn(i >= 0 && i < data.length ? i : null); }}>
    {Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step).map((v) => <g key={v}><line x1={L} x2={w} y1={y(v)} y2={y(v)} className="gl" /><text x={L - 8} y={y(v) + 4} textAnchor="end">{v >= 1000 ? `${(v / 1000).toLocaleString('fr-FR')} k` : v.toLocaleString('fr-FR')}</text></g>)}
    {data.map((x, i) => <g key={x.key}>{x.collected > 0 && <rect x={L + i * bw + Math.min(2, bw * 0.12)} width={Math.max(1, Math.min(44, bw - Math.min(4, bw * 0.24)))} y={y(x.collected)} height={Math.max(1, y(0) - y(x.collected))} rx={Math.min(3, bw / 4)} className={on === i ? 'b on' : 'b'} />}{i % every === 0 && (i + every * 0.6 < data.length || i === 0) && <text x={L + i * bw + Math.min(48, bw) / 2} y={H - 6} textAnchor={i === 0 ? 'start' : 'middle'}>{label(x.key)}</text>}</g>)}</svg>}
    {d && <div className="tip" style={{ left: Math.min(w - 170, Math.max(0, L + on * bw - 60)) }}><b>{label(d.key, true)}</b><span>Encaissé {dt(d.collected)}</span>{d.refunds > 0 && <span>Remboursé {dt(d.refunds)}</span>}<span>{d.orders} commande{d.orders > 1 ? 's' : ''}</span></div>}</div>;
}
