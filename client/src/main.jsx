import { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, MemoryRouter, Route, Routes } from 'react-router';
import { DEMO } from './lib/api.js';
import { ShopProvider } from './lib/store.jsx';
import Layout from './components/Layout.jsx';
import { Loading } from './components/ui.jsx';
import Home from './pages/Home.jsx';
import { Catalogue, Favorites, ProductPage } from './pages/Shop.jsx';
import Cart, { Checkout, QuoteRequest } from './pages/Cart.jsx';
import { OrderPage, QuotePage, TestPayment } from './pages/Follow.jsx';
import Account, { Forgot, Login, Reset, SharedDesign } from './pages/Account.jsx';
import { AboutPage, Business, Contact, Help, NotFound, Terms } from './pages/Static.jsx';
import './styles.css';
const Editor = lazy(() => import('./pages/Editor.jsx')), Admin = lazy(() => import('./admin/Admin.jsx'));
const Router = DEMO ? MemoryRouter : BrowserRouter;
createRoot(document.getElementById('root')).render(<Router><ShopProvider><Suspense fallback={<Loading />}><Routes>
  <Route path="/admin/*" element={<Admin />} />
  <Route element={<Layout />}>
    <Route index element={<Home />} /><Route path="boutique" element={<Catalogue />} /><Route path="produit/:slug" element={<ProductPage />} /><Route path="personnaliser/:slug" element={<Editor />} /><Route path="design/:token" element={<SharedDesign />} /><Route path="favoris" element={<Favorites />} />
    <Route path="panier" element={<Cart />} /><Route path="commander" element={<Checkout />} /><Route path="demande-de-devis" element={<QuoteRequest />} /><Route path="commande/:token" element={<OrderPage />} /><Route path="devis/:token" element={<QuotePage />} /><Route path="paiement-test/:token" element={<TestPayment />} />
    <Route path="connexion" element={<Login />} /><Route path="inscription" element={<Login key="r" register />} /><Route path="mot-de-passe-oublie" element={<Forgot />} /><Route path="nouveau-mot-de-passe/:token" element={<Reset />} /><Route path="compte" element={<Account />} /><Route path="compte/:tab" element={<Account />} />
    <Route path="entreprises" element={<Business />} /><Route path="qui-sommes-nous" element={<AboutPage />} /><Route path="aide" element={<Help />} /><Route path="conditions" element={<Terms />} /><Route path="contact" element={<Contact />} /><Route path="*" element={<NotFound />} />
  </Route></Routes></Suspense></ShopProvider></Router>);
