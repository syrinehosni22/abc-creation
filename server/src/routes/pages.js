// Pages du site servies avec leur titre, leur description et leurs données structurées, pour Google et les réseaux sociaux.
// React reprend ensuite la main dans le navigateur. Le fichier de départ est client/dist/index.html (npm run build).
import fs from 'node:fs/promises';
import { Router } from 'express';
import { config } from '../config.js';
import { currentPrice, productSeo, promoActive } from '../domain.js';
import { Category, Product, getSettings } from '../models/index.js';
import { str } from '../services/util.js';

export const pages = Router();
const file = `${config.clientDist}/index.html`;
let page = { at: 0, html: '' };
async function template() {
  const at = (await fs.stat(file)).mtimeMs; if (at !== page.at) page = { at, html: await fs.readFile(file, 'utf8') };
  return page.html;
}
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const site = () => config.clientUrls[0], abs = (u) => (!u ? '' : u.startsWith('/uploads/') ? config.serverUrl + u : site() + u);
const oneLine = (s, n = 160) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : t; };
const crumbs = (list) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(url) })) });

/** Code de base du pixel Meta, écrit dans la page : les outils de Meta le cherchent à cet endroit. React compte ensuite les pages suivantes (client/src/lib/pixel.js).
 *  Pour l'équipe connectée, le pixel est présent mais n'envoie rien, sauf dans une fenêtre ouverte par un outil de Meta, et les pages privées ne reçoivent jamais ce code. */
const pixelHead = (id) => `<!-- Meta Pixel Code -->
<script>
!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq.disablePushState=true;
fbq('set', 'autoConfig', false, '${id}');
fbq('init', '${id}');
!function(q){try{q=localStorage.getItem('abc.staff')&&!window.opener}catch(e){}
if(!q)fbq('track', 'PageView');
window.abcPixel=q?'':location.pathname+location.search}();
</script>
<!-- End Meta Pixel Code -->`;
const pixelBody = (id) => `<noscript><img height="1" width="1" style="display:none" src="https://www.facebook.com/tr?id=${id}&ev=PageView&noscript=1" alt=""/></noscript>`;

async function render(res, { title, description, path, image, data = [], body = '', type = 'website', noindex, status = 200 }) {
  const s = await getSettings(), url = site() + path, pic = abs(image) || `${site()}/partage-abc.png`, pixel = !noindex && /^\d{6,20}$/.test(s.metaPixel || '') ? s.metaPixel : '';
  const head = [
    noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(url)}">`, s.googleVerification && `<meta name="google-site-verification" content="${esc(s.googleVerification)}">`,
    ...[['og:type', type], ['og:site_name', s.shopName], ['og:locale', 'fr_FR'], ['og:title', title], ['og:description', description], ['og:url', url], ['og:image', pic]].map(([k, v]) => `<meta property="${k}" content="${esc(v)}">`),
    '<meta name="twitter:card" content="summary_large_image">', ...data.map((d) => `<script type="application/ld+json">${JSON.stringify(d).replace(/</g, '\\u003c')}</script>`), pixel && pixelHead(pixel)].filter(Boolean).join('\n');
  const html = (await template()).replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(title)}</title>`).replace(/<meta name="description"[^>]*>/, () => `<meta name="description" content="${esc(description)}">`)
    .replace('</head>', () => `${head}\n</head>`).replace('<div id="root"></div>', () => `${pixel && `${pixelBody(pixel)}\n`}<div id="root">${body && `<div class="wrap page">${body}</div>`}</div>`);
  // la règle de contenu par défaut de l'API bloquerait la carte, les polices et les paiements
  // pages publiques : l'outil de Meta ouvre le site dans une fenêtre et lui parle ; la règle par défaut couperait ce lien. Les pages privées la gardent.
  if (!noindex) { res.removeHeader('Cross-Origin-Opener-Policy'); res.set('Referrer-Policy', 'strict-origin-when-cross-origin'); }
  res.removeHeader('Content-Security-Policy'); res.set('Cache-Control', 'no-cache').status(status).type('html').send(html);
}
const links = (list) => `<ul>${list.map(([to, label]) => `<li><a href="${esc(to)}">${esc(label)}</a></li>`).join('')}</ul>`;
const cats = async () => { const used = (await Product.distinct('category', { active: true })).map(String), all = await Category.find().sort('order name').lean(), live = (c) => used.includes(String(c._id)) || all.some((x) => String(x.parent) === String(c._id) && live(x)); return all.filter(live); };

pages.get('/', async (_q, res) => {
  const s = await getSettings(), list = await cats(), social = [s.facebook, s.instagram].filter(Boolean);
  await render(res, { path: '/', title: `${s.shopName}, impression et objets personnalisés en Tunisie`, description: 'Personnalisez textiles, mugs, sacs, carnets, stylos et cadeaux d’entreprise en Tunisie. Impression UV et DTF, à l’unité ou en quantité. Prix en ligne et devis.',
    data: [{ '@context': 'https://schema.org', '@type': 'Store', name: s.shopName, url: site(), logo: `${site()}/apple-touch-icon.png`, image: `${site()}/apple-touch-icon.png`, ...(s.phone && { telephone: s.phone }), ...(s.email && { email: s.email }), ...(s.address && { address: { '@type': 'PostalAddress', streetAddress: s.address, addressCountry: 'TN' } }), ...(social.length && { sameAs: social }) },
      { '@context': 'https://schema.org', '@type': 'WebSite', name: s.shopName, url: site(), potentialAction: { '@type': 'SearchAction', target: `${site()}/boutique?q={search_term_string}`, 'query-input': 'required name=search_term_string' } }],
    body: `<h1>${esc(s.shopName)}, impression et objets personnalisés en Tunisie</h1>${links(list.filter((c) => !c.parent).map((c) => [`/boutique?cat=${c.slug}`, c.name]))}` });
});
pages.get('/produit/:slug', async (req, res) => {
  const s = await getSettings(), p = await Product.findOne({ slug: str(req.params.slug), active: true }).populate('category', 'name slug').lean();
  if (!p) return render(res, { path: '/boutique', title: `Produit introuvable | ${s.shopName}`, description: 'Ce produit n’est plus en vente.', noindex: true, status: 404 });
  const seo = productSeo(p, s.techniques, s.shopName), path = `/produit/${p.slug}`, price = currentPrice(p), stock = p.variants.some((v) => v.available > 0), trail = [['Accueil', '/'], ...(p.category ? [[p.category.name, `/boutique?cat=${p.category.slug}`]] : []), [p.name, path]];
  const near = await Product.find({ active: true, category: p.category?._id, _id: { $ne: p._id } }).select('name slug').sort({ sold: -1, _id: 1 }).limit(8).lean();
  return render(res, { ...seo, path, type: 'product', image: p.photos[0],
    data: [{ '@context': 'https://schema.org', '@type': 'Product', name: p.name, sku: p.reference, description: oneLine(p.description || seo.description, 1000), url: site() + path, ...(p.photos.length && { image: p.photos.map(abs) }), ...(p.category && { category: p.category.name }), ...(p.material && { material: p.material }), color: [...new Set(p.variants.map((v) => v.color))].join(', '),
      ...(!p.quoteOnly && price > 0 && { offers: { '@type': 'Offer', url: site() + path, price: price.toFixed(3), priceCurrency: 'TND', availability: `https://schema.org/${stock ? 'InStock' : p.allowBackorder ? 'BackOrder' : 'OutOfStock'}`, itemCondition: 'https://schema.org/NewCondition', ...(promoActive(p) && p.promoEnds && { priceValidUntil: new Date(p.promoEnds).toISOString().slice(0, 10) }) } }) }, crumbs(trail)],
    body: `<nav>${trail.map(([n, u]) => `<a href="${esc(u)}">${esc(n)}</a>`).join(' / ')}</nav><h1>${esc(p.name)}</h1>${p.photos[0] ? `<img src="${esc(abs(p.photos[0]))}" alt="${esc(p.name)}" width="420">` : ''}<p><b>${p.quoteOnly || !price ? 'Sur devis' : `${String(price).replace('.', ',')} DT`}</b>, référence ${esc(p.reference)}</p><p class="pre">${esc(p.description)}</p>${near.length ? `<h2>Dans la même catégorie</h2>${links(near.map((x) => [`/produit/${x.slug}`, x.name]))}` : ''}` });
});
pages.get('/boutique', async (req, res) => {
  const s = await getSettings(), q = req.query, list = await cats(), c = q.cat && list.find((x) => x.slug === str(q.cat)), t = q.customizable && q.tech && s.techniques.find((x) => x.key === str(q.tech));
  const under = (x) => [x._id, ...list.filter((y) => String(y.parent) === String(x._id)).flatMap(under)], f = { active: true, ...(c && { category: { $in: under(c) } }), ...(q.customizable && { customizable: true }), ...(t && { techniques: t.key }) };
  const name = c ? c.name : t ? t.label : q.customizable ? 'Articles à personnaliser' : q.promo ? 'Promotions' : q.new ? 'Nouveautés' : 'Tous les produits';
  const path = c ? `/boutique?cat=${c.slug}` : t ? `/boutique?customizable=1&tech=${t.key}` : q.customizable ? '/boutique?customizable=1' : q.promo ? '/boutique?promo=1' : q.new ? '/boutique?new=1' : '/boutique', items = await Product.find(f).select('name slug').sort({ featured: -1, sold: -1, _id: 1 }).limit(48).lean(), n = await Product.countDocuments(f);
  const extra = Object.keys(q).some((k) => !['cat', 'customizable', 'tech', 'promo', 'new'].includes(k)); // recherche, tri, filtres : pas de page en double chez Google
  await render(res, { path, title: `${name}, prix en Tunisie | ${s.shopName}`, description: oneLine(t ? `${t.label} : ${t.description} ${n} articles à personnaliser en ligne, livraison en Tunisie.` : `${name} : ${n} articles${items.length ? `, dont ${items.slice(0, 3).map((x) => x.name).join(', ')}` : ''}. Prix en ligne, livraison en Tunisie.`), image: c?.image, noindex: extra || (!!q.cat && !c), status: q.cat && !c ? 404 : 200,
    data: [crumbs([['Accueil', '/'], [name, path]])], body: `<h1>${esc(name)}</h1>${links(items.map((x) => [`/produit/${x.slug}`, x.name]))}` });
});
const FIXED = { '/qui-sommes-nous': ['Qui sommes-nous', (s) => s.about.text], '/entreprises': ['Objets et textiles d’entreprise sur devis', () => 'Objets publicitaires, textiles et cadeaux d’entreprise avec votre logo. Choisissez vos produits et recevez un devis à accepter en ligne, en Tunisie.'], '/contact': ['Contact', (s) => `Contactez ${s.shopName}. ${[s.address, s.phone].filter(Boolean).join(', ')}`], '/aide': ['Questions fréquentes', (s) => s.faq.map((f) => f.q).join(' ')], '/conditions': ['Conditions générales', (s) => `Conditions générales de vente de ${s.shopName}.`] };
for (const [path, [name, text]] of Object.entries(FIXED)) pages.get(path, async (_q, res) => {
  const s = await getSettings(), body = text(s), faq = path === '/aide' && s.faq.length;
  await render(res, { path, title: `${name} | ${s.shopName}`, description: oneLine(body), image: path === '/qui-sommes-nous' ? s.about.image : '', data: faq ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: s.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }] : [],
    body: `<h1>${esc(name)}</h1>${faq ? s.faq.map((f) => `<h2>${esc(f.q)}</h2><p>${esc(f.a)}</p>`).join('') : `<p class="pre">${esc(body)}</p>`}` });
});
pages.get('/robots.txt', (_q, res) => res.type('text/plain').send(`User-agent: *\n${['admin', 'compte', 'panier', 'commander', 'commande/', 'devis/', 'demande-de-devis', 'paiement-test/', 'design/', 'api/'].map((p) => `Disallow: /${p}`).join('\n')}\n\nSitemap: ${site()}/sitemap.xml\n`));
pages.get('/sitemap.xml', async (_q, res) => {
  const [s, list, products, print] = await Promise.all([getSettings(), cats(), Product.find({ active: true }).select('slug updatedAt photos').sort('-updatedAt').limit(45000).lean(), Product.distinct('techniques', { active: true, customizable: true })]);
  const url = (loc, last, pics = []) => `<url><loc>${esc(site() + loc)}</loc>${last ? `<lastmod>${new Date(last).toISOString().slice(0, 10)}</lastmod>` : ''}${pics.slice(0, 5).map((p) => `<image:image><image:loc>${esc(abs(p))}</image:loc></image:image>`).join('')}</url>`;
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${[url('/'), url('/boutique'), url('/boutique?customizable=1'), ...s.techniques.filter((t) => print.includes(t.key)).map((t) => url(`/boutique?customizable=1&tech=${t.key}`)), ...Object.keys(FIXED).map((p) => url(p)), ...list.map((c) => url(`/boutique?cat=${c.slug}`)), ...products.map((p) => url(`/produit/${p.slug}`, p.updatedAt, p.photos))].join('\n')}\n</urlset>\n`);
});
// toutes les autres pages du site : compte, panier, commande, administration… jamais dans Google
pages.get(/^\/(admin|compte|panier|commander|commande|devis|demande-de-devis|paiement-test|design|personnaliser|favoris|connexion|inscription|mot-de-passe-oublie|nouveau-mot-de-passe)(\/|$)/, async (req, res) => { const s = await getSettings(); await render(res, { path: req.path, title: s.shopName, description: '', noindex: true }); });
pages.get(/^\/(?!api\/|uploads\/|assets\/)[^.]*$/, async (_q, res) => { const s = await getSettings(); await render(res, { path: '/', title: `Page introuvable | ${s.shopName}`, description: '', noindex: true, status: 404 }); });
