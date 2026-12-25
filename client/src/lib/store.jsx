import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, hasToken, readStore, setToken, writeStore } from './api.js';
import { lineQty } from './domain.js';

const Ctx = createContext(null);
export const useShop = () => useContext(Ctx);

export function ShopProvider({ children }) {
  const [user, setUser] = useState(null), [ready, setReady] = useState(!hasToken());
  const [settings, setSettings] = useState(null), [categories, setCategories] = useState([]), [failed, setFailed] = useState('');
  const [cart, setCart] = useState(() => readStore('abc.cart', []));
  const [fav, setFav] = useState(() => readStore('abc.fav', []));
  const [toasts, setToasts] = useState([]), n = useRef(0);
  const toast = useCallback((text, bad) => { const id = ++n.current; setToasts((t) => [...t.slice(-2), { id, text, bad }]); setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000); }, []);
  const load = useCallback(() => { setFailed(''); Promise.all([api.get('/settings'), api.get('/categories')]).then(([s, c]) => { setSettings(s); setCategories(c); }).catch((e) => setFailed(e.message)); }, []);
  useEffect(load, [load]);
  useEffect(() => { if (hasToken()) api.get('/auth/me').then((r) => setUser(r.user)).catch((e) => { if (e.status === 401) setToken(null); }).finally(() => setReady(true)); }, []);
  useEffect(() => writeStore('abc.cart', cart), [cart]);
  useEffect(() => writeStore('abc.fav', fav), [fav]);
  const value = useMemo(() => ({
    user, ready, settings, categories, cart, fav, toast, reload: load, failed,
    signIn: (r) => { setToken(r.token); setUser(r.user); }, signOut: () => { setToken(null); setUser(null); }, setUser,
    count: cart.reduce((s, l) => s + lineQty(l), 0),
    /** Ajoute une ligne, ou remplace celle qui était en cours de modification. */
    addLine: (line) => setCart((c) => {
      if (line.key && c.some((l) => l.key === line.key)) return c.map((l) => (l.key === line.key ? line : l));
      const same = !Object.keys(line.zones || {}).length && c.find((l) => !Object.keys(l.zones || {}).length && l.product === line.product && l.color === line.color && l.option === line.option);
      if (same) { const sizes = { ...same.sizes }; for (const [s, q] of Object.entries(line.sizes)) sizes[s] = (sizes[s] || 0) + q; return c.map((l) => (l === same ? { ...l, sizes } : l)); }
      return [...c, { ...line, key: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}` }];
    }),
    setLine: (key, patch) => setCart((c) => c.map((l) => (l.key === key ? { ...l, ...patch } : l))),
    removeLine: (key) => setCart((c) => c.filter((l) => l.key !== key)), clearCart: () => setCart([]),
    toggleFav: (slug) => setFav((f) => (f.includes(slug) ? f.filter((x) => x !== slug) : [...f, slug])),
  }), [user, ready, settings, categories, cart, fav, toast, load, failed]);
  return <Ctx.Provider value={value}>{children}<div className="toasts" role="status" aria-live="polite">{toasts.map((t) => <div key={t.id} className={t.bad ? 'toast bad' : 'toast'}>{t.text}</div>)}</div></Ctx.Provider>;
}
/** Charge des données et garde l'état d'attente et d'erreur. */
export function useLoad(fn, deps) {
  const [s, set] = useState({ data: null, error: null, loading: true });
  const run = useCallback(() => { let on = true; set((x) => ({ ...x, loading: true, error: null })); fn().then((data) => on && set({ data, error: null, loading: false })).catch((e) => on && set({ data: null, error: e, loading: false })); return () => { on = false; }; }, deps); // eslint-disable-line
  useEffect(run, [run]);
  return { ...s, reload: run, setData: (data) => set({ data, error: null, loading: false }) };
}
/** Exécute une action, affiche son erreur et empêche le double clic. */
export function useAction() {
  const { toast } = useShop(), [busy, setBusy] = useState(false), lock = useRef(false);
  const act = async (fn, ok) => { if (lock.current) return; lock.current = true; setBusy(true); try { const r = await fn(); if (ok) toast(ok); return r; } catch (e) { toast(e.message, true); } finally { lock.current = false; setBusy(false); } };
  return [act, busy];
}
