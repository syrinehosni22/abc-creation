import { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router';
import { pub } from '../lib/api.js';
import { useShop } from '../lib/store.jsx';
import { Icon, Loading } from '../components/ui.jsx';
import Dashboard from './Dashboard.jsx';
import { OrderDetail, OrderList, QuoteDetail, QuoteList } from './Sales.jsx';
import { ProductEdit, ProductList, Stock } from './Products.jsx';
import Banners from './Banners.jsx';
import { Bell, useAlerts } from './Bell.jsx';
import Categories from './Categories.jsx';
import Deliveries from './Deliveries.jsx';
import Pages from './Pages.jsx';
import { Contents, Customers, Exports, Messages, Settings } from './Manage.jsx';

const NAV = [['', 'Tableau de bord', 'chart'], ['commandes', 'Commandes', 'cart'], ['livraisons', 'Livraisons', 'truck'], ['devis', 'Devis', 'quote'], ['produits', 'Produits', 'shirt'], ['stock', 'Stock', 'box'], ['clients', 'Clients', 'users'], ['categories', 'Catégories', 'list'], ['banniere', 'Bannière', 'picture'], ['presentation', 'Présentation', 'house', 1], ['contenus', 'Promos et motifs', 'tag'], ['messages', 'Messages', 'mail'], ['exports', 'Exports', 'export', 1], ['reglages', 'Réglages', 'gear', 1]];
export default function Admin() {
  const { user, ready, signOut } = useShop(), loc = useLocation(), [open, setOpen] = useState(false), staff = !!user && user.role !== 'client', alerts = useAlerts(staff), WAIT = { commandes: 'order', devis: 'quote', messages: 'message' };
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [loc.pathname]);
  if (!ready) return <Loading />; if (!user) return <Navigate to="/connexion" state={{ from: loc.pathname }} replace />; if (user.role === 'client') return <Navigate to="/" replace />;
  const isAdmin = user.role === 'admin';
  return <div className="admin"><aside className={open ? 'open' : ''}><div className="admin-logo"><Link to="/"><img src={pub('logo-abc-creation.webp')} alt="ABC Creation" /></Link><button className="burger" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}><Icon n={open ? 'close' : 'menu'} /></button></div>
    <nav aria-label="Administration">{NAV.filter((n) => !n[3] || isAdmin).map(([k, l, i]) => <NavLink key={k} end={!k} to={`/admin${k && `/${k}`}`}><Icon n={i} />{l}{alerts.by[WAIT[k]] > 0 && <b className="wait-n">{alerts.by[WAIT[k]]}</b>}</NavLink>)}</nav><div className="admin-foot"><small>{user.firstName} ({isAdmin ? 'administrateur' : 'commercial'})</small><Link to="/">Voir la boutique</Link><button className="link" onClick={signOut}>Se déconnecter</button></div></aside>
    <main><Bell a={alerts} /><Routes><Route index element={<Dashboard />} /><Route path="commandes" element={<OrderList />} /><Route path="commandes/:id" element={<OrderDetail />} /><Route path="livraisons" element={<Deliveries />} /><Route path="devis" element={<QuoteList />} /><Route path="devis/:id" element={<QuoteDetail />} /><Route path="produits" element={<ProductList />} /><Route path="produits/:id" element={<ProductEdit />} /><Route path="stock" element={<Stock />} /><Route path="clients" element={<Customers />} /><Route path="categories" element={<Categories />} /><Route path="banniere" element={<Banners />} /><Route path="contenus" element={<Contents />} /><Route path="messages" element={<Messages />} />{isAdmin && <><Route path="presentation" element={<Pages />} /><Route path="exports" element={<Exports />} /><Route path="reglages" element={<Settings />} /></>}<Route path="*" element={<Navigate to="/admin" replace />} /></Routes></main></div>;
}
