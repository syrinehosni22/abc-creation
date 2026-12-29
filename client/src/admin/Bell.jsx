import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { api, readStore, writeStore } from '../lib/api.js';
import { useShop } from '../lib/store.jsx';
import { Icon } from '../components/ui.jsx';

const ago = (d) => { const m = Math.round((Date.now() - new Date(d)) / 60000); return m < 1 ? 'à l’instant' : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); };
/** Deux notes courtes. Le navigateur peut refuser le son avant un premier clic : sans gravité. */
function ring() { try { const c = new AudioContext(), g = c.createGain(); g.connect(c.destination); [[880, 0], [1175, 0.16]].forEach(([f, t]) => { const o = c.createOscillator(); o.frequency.value = f; o.connect(g); o.start(c.currentTime + t); o.stop(c.currentTime + t + 0.14); }); g.gain.setValueAtTime(0.12, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.4); setTimeout(() => c.close(), 700); } catch { /* son indisponible */ } }
/** Alertes de l'équipe, relues toutes les 20 secondes. */
export function useAlerts(on) {
  const { toast } = useShop(), loc = useLocation(), [data, setData] = useState({ unread: 0, by: {}, items: [] }), [sound, setSound] = useState(() => readStore('abc.son', true)), last = useRef(null), loud = useRef(sound); loud.current = sound;
  const load = useCallback(() => api.get('/admin/notifications').then((r) => {
    const fresh = last.current ? r.items.filter((n) => !n.read && n.createdAt > last.current) : []; last.current = r.items[0]?.createdAt || last.current || new Date(0).toISOString();
    if (fresh.length) { toast(fresh.length === 1 ? fresh[0].title : `${fresh.length} nouvelles alertes.`); if (loud.current) ring(); } setData(r);
  }).catch(() => {}), [toast]);
  const read = useCallback((link) => api.post('/admin/notifications/read', link ? { link } : {}).then(load), [load]);
  useEffect(() => { if (!on) return undefined; load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, [on, load]);
  useEffect(() => { if (on && data.items.some((n) => !n.read && n.link === loc.pathname)) read(loc.pathname); }, [on, loc.pathname, data, read]); // ouvrir la page concernée vaut lecture
  useEffect(() => { if (!on) return undefined; document.title = `${data.unread ? `(${data.unread}) ` : ''}Administration ABC Creation`; return undefined; }, [on, data.unread]);
  return { ...data, read, sound, setSound: (v) => { setSound(v); writeStore('abc.son', v); if (v) ring(); } };
}
export function Bell({ a }) {
  const [open, setOpen] = useState(false), box = useRef(null);
  useEffect(() => { if (!open) return undefined; const f = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !box.current?.contains(e.target)) setOpen(false); }; document.addEventListener('mousedown', f); document.addEventListener('keydown', f); return () => { document.removeEventListener('mousedown', f); document.removeEventListener('keydown', f); }; }, [open]);
  return <div className="bell" ref={box}><button className="icon" aria-expanded={open} aria-label={`Alertes, ${a.unread} non lue${a.unread > 1 ? 's' : ''}`} onClick={() => setOpen(!open)}><Icon n="bell" size={24} />{a.unread > 0 && <b>{a.unread > 99 ? '99+' : a.unread}</b>}</button>
    {open && <div className="bell-list"><header><b>Alertes</b>{a.unread > 0 && <button className="link" onClick={() => a.read()}>Tout marquer comme lu</button>}</header>{a.items.length ? <ul>{a.items.map((n) => <li key={n._id} className={n.read ? '' : 'new'}><Link to={n.link} onClick={() => { setOpen(false); if (!n.read) a.read(n.link); }}><Icon n={{ order: 'cart', quote: 'quote', message: 'mail' }[n.kind] || 'alert'} /><span><b>{n.title}</b>{n.text}<small>{ago(n.createdAt)}</small></span></Link></li>)}</ul> : <p className="muted">Aucune alerte.</p>}
      <label className="check"><input type="checkbox" checked={a.sound} onChange={(e) => a.setSound(e.target.checked)} />Son à chaque nouvelle alerte</label></div>}</div>;
}
