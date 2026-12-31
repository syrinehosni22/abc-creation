import { useState } from 'react';
import { track } from '../lib/pixel.js';
import { Link } from 'react-router';
import { api, asset } from '../lib/api.js';
import { artUrl } from '../lib/art.js';
import { About } from '../components/About.jsx';
import { useSeo } from '../lib/seo.js';
import { useAction, useShop } from '../lib/store.jsx';
import { Empty, Field, Icon, Loading, realPhotos } from '../components/ui.jsx';

export function Business() {
  useSeo('Objets et textiles d’entreprise sur devis | ABC Creation', 'Objets publicitaires, textiles et cadeaux d’entreprise avec votre logo. Choisissez vos produits et recevez un devis à accepter en ligne, en Tunisie.');
  const photos = realPhotos(useShop().categories, 3);
  return <><section className="pro"><div className="wrap"><div><h1>Vos objets et textiles d’entreprise, sur devis</h1><p>Choisissez les produits, joignez votre logo et recevez un devis à accepter en ligne.</p><Link className="btn big" to="/boutique">Choisir les produits</Link></div><div className="pro-art">{photos.length === 3 ? photos.map((u) => <img key={u} className="real" src={asset(u)} alt="" />) : [['polo', '#ffffff'], ['notebook', '#f7b733'], ['bottle', '#17a9bd']].map(([a, c]) => <img key={a} src={artUrl(a, c)} alt="" />)}</div></div></section>
    <div className="wrap page"><h2>Comment ça se passe</h2><ol className="how"><li><b>Vous composez votre sélection</b>Ajoutez les produits et les quantités au panier, puis « Demander un devis ». Logo, technique et date souhaitée se précisent ensuite.</li><li><b>Nous chiffrons</b>Vous recevez un devis avec le prix HT, la TVA, le total et sa date de validité. Vous pouvez le commenter.</li><li><b>Vous acceptez en ligne</b>Le devis devient une commande. L’avance est réglée en ligne ou en espèces.</li><li><b>Vous validez le visuel</b>Un bon à tirer vous est envoyé. Rien n’est préparé avant votre accord.</li></ol></div></>;
}
export function Help() { useSeo('Questions fréquentes | ABC Creation'); const { settings: s } = useShop(); return <div className="wrap page narrow"><h1>Questions fréquentes</h1>{!s ? <Loading /> : s.faq.length ? s.faq.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>) : <p className="muted">Aucune question pour le moment.</p>}<p>Vous ne trouvez pas la réponse ? <Link to="/contact">Écrivez-nous</Link>.</p></div>; }
export function AboutPage() { const a = useShop().settings?.about; useSeo('Qui sommes-nous | ABC Creation', a?.text?.replace(/\s+/g, ' ').slice(0, 158)); return <About />; }
export function Terms() { const { settings: s } = useShop(); return <div className="wrap page narrow"><h1>Conditions générales</h1>{s ? <p className="pre">{s.terms || 'Ce texte sera bientôt publié.'}</p> : <Loading />}</div>; }
export function Contact() {
  useSeo('Contact | ABC Creation');
  const { settings: s } = useShop(), [act, busy] = useAction(), [f, set] = useState({}), bind = (k) => ({ value: f[k] || '', onChange: (e) => set({ ...f, [k]: e.target.value }) });
  return <div className="wrap page"><h1>Nous contacter</h1><div className="with-side"><form onSubmit={(e) => { e.preventDefault(); act(async () => { await api.post('/contact', f); track('Contact'); set({}); }, 'Votre message est envoyé.'); }}><div className="form"><Field label="Nom" required {...bind('name')} /><Field label="E-mail" type="email" required {...bind('email')} /><Field label="Téléphone" type="tel" {...bind('phone')} /><Field label="Objet" {...bind('subject')} /><Field label="Message" wide required rows={6} {...bind('text')} /></div><button className="btn big" disabled={busy}>Envoyer</button></form><aside className="side"><h2>ABC Creation</h2><ul className="info">{s && [['pin', s.address], ['phone', s.phone], ['mail', s.email], ['clock', s.hours]].filter(([, v]) => v).map(([i, v]) => <li key={i}><Icon n={i} />{v}</li>)}</ul>{s && !s.phone && !s.email && <p className="muted">Utilisez le formulaire, nous vous répondrons par e-mail.</p>}</aside></div></div>;
}
export const NotFound = () => <div className="wrap page"><Empty to="/" label="Retour à l’accueil">Cette page n’existe pas.</Empty></div>;
