import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import * as K from 'react-konva';
import QRCode from 'qrcode';
import { api, dt, readStore, uploadImage, writeStore } from '../lib/api.js';
import { artUrl, isLight, loadable, surfaceOf, svgUrl } from '../lib/art.js';
import { goods, track } from '../lib/pixel.js';
import { chosenDecor, decorText, isMono } from '../lib/domain.js';
import { ARABIC, FONTS, cropImage, dpi, fit, frameOf, loadFonts, loadPics, marked, nodeOf, removeBackground, snapshot, transfer, trimmings, uid } from '../lib/design.js';
import { loadImage } from '../lib/api.js';
import { closeUp, sceneOf, together } from '../lib/scene.js';
import { depositPct, priceLine } from '../lib/domain.js';
import { useAction, useLoad, useShop } from '../lib/store.jsx';
import { Models, Single, Types } from '../components/Models.jsx';
import { Dialog, Failed, Icon, Loading, Qty } from '../components/ui.jsx';

const INKS = ['#0b1f4b', '#ffffff', '#1c1d22', '#d6247f', '#7a3fb0', '#2866c4', '#17a9bd', '#2f8f5b', '#f7b733', '#f8722c', '#d7263d', '#a9afbc'];
export default function Editor() {
  const { slug } = useParams(), [q] = useSearchParams(), { cart, settings, ready } = useShop();
  const line = cart.find((l) => l.key === q.get('ligne'));
  const { data, error, reload } = useLoad(async () => {
    const p = await api.get(`/products/${slug}`); let saved = null;
    if (q.get('design')) { saved = (await api.get('/account/designs')).find((d) => d._id === q.get('design')); if (!saved) throw new Error('Ce design n’existe plus.'); }
    else if (q.get('partage')) { const { _id, ...d } = await api.get(`/designs/shared/${q.get('partage')}`); saved = d; }
    return { p, saved };
  }, [slug, q.get('design'), q.get('partage'), ready]);
  if (error) return <div className="wrap"><Failed error={error} retry={error.status !== 404 && reload} /></div>;
  if (!data || data.p.slug !== slug || !settings) return <div className="wrap"><Loading what="Ouverture de l’éditeur" /></div>;
  if (!data.p.customizable) return <div className="wrap"><Failed error="Cet article ne se personnalise pas." /></div>;
  return <Studio key={slug + q.toString()} p={data.p} from={line || data.saved} line={line} saved={q.get('design') && data.saved} color0={q.get('couleur')} settings={settings} />;
}

function Studio({ p, from, line, saved, color0, settings }) {
  const [q] = useSearchParams();
  const { addLine, toast, user } = useShop(), nav = useNavigate(), [act, busy] = useAction();
  const start = useMemo(() => {
    const move = readStore('abc.move', null); writeStore('abc.move', null);
    const draft = from || (move && { zones: transfer(move.zones, move.from, p.zones) }) || readStore(`abc.draft.${p.slug}`, null) || {};
    const colors = p.variants.map((v) => v.color), color = [color0, draft.color].find((c) => colors.includes(c)) || colors[0], sizesOf = p.variants.filter((v) => v.color === color).map((v) => v.size);
    const sizes = Object.fromEntries(Object.entries(draft.sizes || {}).filter(([s]) => sizesOf.includes(s)));
    return { zones: Object.fromEntries(Object.entries(draft.zones || {}).filter(([k]) => p.zones.some((z) => z.key === k))), color, sizes: Object.keys(sizes).length ? sizes : { [sizesOf[Math.min(1, sizesOf.length - 1)]]: 1 }, option: draft.option || p.options[0]?.label || '', decor: Object.fromEntries(chosenDecor(p, draft.decor).map((d) => [d.key, d.color])), technique: p.techniques.includes(draft.technique) ? draft.technique : p.techniques[0], had: !from && !move && Object.values(draft.zones || {}).some((z) => z.length) };
  }, []); // eslint-disable-line
  const [zones, setZones] = useState(start.zones), [color, setColor] = useState(start.color), [sizes, setSizes] = useState(start.sizes), [option, setOption] = useState(start.option), [technique, setTechnique] = useState(start.technique), [decor, setDecor] = useState(start.decor), mono = isMono(settings.techniques.find((t) => t.key === technique) || { key: technique });
  const [zoneKey, setZoneKey] = useState(() => p.zones.find((z) => start.zones[z.key]?.length)?.key || p.zones[0].key), [sel, setSel] = useState(null), [panel, setPanel] = useState(q.get('etape') === 'couleur' ? 'color' : line || saved || color0 || Object.values(start.zones).some((l) => l.length) ? 'text' : 'model'), [modal, setModal] = useState(null), [designId, setDesignId] = useState(saved?._id);
  const [scene, setScene] = useState(null), [views, setViews] = useState([]), [trims, setTrims] = useState([]), [near, setNear] = useState(false);
  useEffect(() => { track('CustomizeProduct', { content_name: p.name, content_ids: [p.slug], content_type: 'product' }); }, [p.slug]); // eslint-disable-line
  const hist = useRef({ past: [], next: [], at: 0, tag: '' }), [, tick] = useState(0);
  const zone = p.zones.find((z) => z.key === zoneKey), els = zones[zoneKey] || [], cur = els.find((e) => e.id === sel);
  // couleur souhaitée : proposée quand la fiche n'a qu'une couleur ; l'article est montré dans cette teinte
  const wishes = p.decor?.find((d) => d.kind === 'couleur'), wish = wishes?.colors.find((c) => c.name === decor[wishes.key]), extras = (p.decor || []).filter((d) => d.kind !== 'couleur'), setWish = (name) => setDecor(({ [wishes.key]: _, ...x }) => (name ? { ...x, [wishes.key]: name } : x));
  const variants = p.variants.filter((v) => v.color === color), hex = wish?.hex || variants[0].hex;
  // un seul article, dans la couleur choisie, avec son cadre d'impression
  useEffect(() => { let on = true; sceneOf(p, zone, hex).then((s) => on && setScene({ ...s, zone: zoneKey })).catch(() => {}); return () => { on = false; }; }, [p, zoneKey, hex]); // eslint-disable-line
  // autres objets visibles sur la même photo (coffret) : leurs visuels restent affichés, un clic passe de l'un à l'autre
  useEffect(() => { let on = true; setViews([]); if (p.zones.length > 1) Promise.all(p.zones.filter(together).map(async (z) => ({ z, sc: await sceneOf(p, z, hex) }))).then((l) => on && setViews(l)).catch(() => {}); return () => { on = false; }; }, [p, hex]);
  useEffect(() => { let on = true; if (scene) trimmings(p, decor, scene).then((l) => on && setTrims(l)).catch(() => {}); return () => { on = false; }; }, [p, decor, scene]);
  const sc = scene?.zone === zoneKey ? scene : null, others = sc && together(zone) ? views.filter((v) => v.z.key !== zoneKey && v.sc.key === sc.key) : [], surface = sc?.hex || surfaceOf(p.art, hex);
  const clean = Object.fromEntries(Object.entries(sizes).filter(([s, n]) => n > 0 && variants.some((v) => v.size === s)));
  const price = priceLine(p, { color, sizes: clean, option, technique, decor, zones }, settings);

  const commit = useCallback((fn, tag = '') => setZones((z) => {
    const h = hist.current, now = Date.now(), next = { ...z, [zoneKey]: fn(z[zoneKey] || []).map(fit) };
    if (!(tag && h.tag === tag && now - h.at < 900)) h.past = [...h.past.slice(-59), z]; h.next = []; h.at = now; h.tag = tag; return next;
  }), [zoneKey]);
  const step = (a, b) => { const h = hist.current; if (!h[a].length) return; const z = h[a].at(-1); h[a] = h[a].slice(0, -1); h[b] = [...h[b], zones]; h.tag = ''; setZones(z); tick((n) => n + 1); };
  // un texte qui s'allonge est réduit pour rester dans la zone
  const patch = (o, tag) => cur && commit((l) => l.map((e) => { if (e.id !== cur.id) return e; const x = { ...e, ...o }; if (x.type !== 'text' || !('text' in o || 'font' in o || 'bold' in o)) return x; const m = fit(x), k = Math.min(1, zone.widthCm * 0.96 / m.w, zone.heightCm / m.h); return k < 1 ? { ...x, size: x.size * k } : x; }), tag && `${cur.id}${tag}`);
  const add = (e) => { let el = fit({ id: uid(), x: zone.widthCm / 2, y: zone.heightCm / 2, rot: 0, ...e }); const over = Math.min(1, zone.widthCm * 0.96 / el.w, zone.heightCm * 0.96 / el.h); if (el.type === 'text' && over < 1) el = fit({ ...el, size: el.size * over }); commit((l) => [...l, el]); setSel(el.id); };
  const remove = (id) => { commit((l) => l.filter((e) => e.id !== id)); setSel(null); };
  const order = (d) => commit((l) => { const i = l.findIndex((e) => e.id === sel), j = i + d; if (j < 0 || j >= l.length) return l; const n = [...l]; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const duplicate = () => cur && add({ ...cur, id: uid(), x: cur.x + zone.widthCm * 0.05, y: cur.y + zone.heightCm * 0.05, locked: false });

  // les textes d'un design chargé sont mesurés une fois leurs polices disponibles
  useEffect(() => { let on = true; const all = Object.values(zones).flat(); loadFonts(all).then(() => on && setZones((z) => { const n = Object.fromEntries(Object.entries(z).map(([k, l]) => [k, l.map(fit)])); return JSON.stringify(n) === JSON.stringify(z) ? { ...z } : n; })); return () => { on = false; }; }, [Object.values(zones).flat().filter((e) => e.type === 'text').map((e) => e.font + e.bold + ARABIC.test(e.text)).join()]); // eslint-disable-line
  useEffect(() => { if (!line && !saved) { const t = setTimeout(() => writeStore(`abc.draft.${p.slug}`, { zones, color, sizes, option, technique, decor }), 500); return () => clearTimeout(t); } }, [zones, color, sizes, option, technique, decor]); // eslint-disable-line
  useEffect(() => { if (start.had) toast('Votre brouillon a été repris.'); }, []); // eslint-disable-line
  useEffect(() => {
    const key = (e) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || modal) return; const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
      if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? step('next', 'past') : step('past', 'next'); } else if (mod && k === 'y') { e.preventDefault(); step('next', 'past'); } else if (mod && k === 'd' && cur) { e.preventDefault(); duplicate(); }
      else if ((k === 'delete' || k === 'backspace') && cur && !cur.locked) { e.preventDefault(); remove(cur.id); } else if (k === 'escape') setSel(null);
      else if (k.startsWith('arrow') && cur && !cur.locked && e.target.tagName !== 'BUTTON') { e.preventDefault(); const s = e.shiftKey ? 1 : 0.2; patch({ x: cur.x + (k === 'arrowleft' ? -s : k === 'arrowright' ? s : 0), y: cur.y + (k === 'arrowup' ? -s : k === 'arrowdown' ? s : 0) }, 'move'); }
    };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  });

  const importFile = (file) => file && act(async () => { const r = await uploadImage(file), k = Math.min(zone.widthCm * 0.7 / r.width, zone.heightCm * 0.7 / r.height); add({ type: 'image', src: r.url, name: file.name, pxW: r.width, pxH: r.height, w: r.width * k, h: r.height * k }); });
  const replaceWith = (file, extra) => act(async () => { const r = await uploadImage(await file); patch({ src: r.url, pxW: r.width, pxH: r.height, h: cur.w * r.height / r.width, ...extra }); });
  const state = () => ({ product: p._id, color, option, technique, decor, sizes: clean, zones: Object.fromEntries(Object.entries(zones).filter(([, l]) => l.length)) });
  // une image par vue : les objets d'un même coffret figurent sur la même
  const shots = async () => { const out = {}, done = new Set(), list = p.zones.filter((z) => zones[z.key]?.length); for (const z of list.length ? list : p.zones.slice(0, 1)) { if (done.has(z.key)) continue; const { url, seen } = await snapshot(p, hex, z, zones, { mono, decor }); out[z.key] = url; seen.forEach((k) => done.add(k)); } return out; };
  const save = (name) => act(async () => { const body = { ...state(), name, previews: await shots() }, d = designId ? await api.put(`/account/designs/${designId}`, body) : await api.post('/account/designs', body); setDesignId(d._id); setModal(null); }, 'Design enregistré dans votre compte.');
  const big = price.qty > p.maxDirectQty || p.quoteOnly, short = !p.allowBackorder && !big && variants.filter((v) => (clean[v.size] || 0) > v.available);
  const review = () => { if (!price.qty) return toast('Indiquez au moins une quantité.', true); if (!price.customized && !chosenDecor(p, decor).length) return toast('Ajoutez un texte, une image ou un motif avant de continuer.', true); if (short?.length) return toast(`Stock insuffisant pour la taille ${short.map((v) => v.size).join(', ')}.`, true); act(async () => { setSel(null); setModal({ type: 'review', shots: await shots() }); }); };
  const finish = (previews) => { if (!line) track('AddToCart', goods([{ id: p.slug, name: p.name, qty: price.qty }], price.total)); addLine({ key: line?.key, slug: p.slug, name: p.name, art: p.art, hex, photo: p.photos[0], ...state(), finish: decorText(p, decor), previews }); writeStore(`abc.draft.${p.slug}`, null); toast(line ? 'Design mis à jour.' : 'Article ajouté au panier.'); nav(big ? '/demande-de-devis' : '/panier'); };
  const other = (s) => { if (Object.values(zones).some((l) => l.length)) writeStore('abc.move', { zones, from: p.zones }); nav(`/personnaliser/${s}?etape=couleur`); }; // le visuel suit le client sur le nouveau modèle
  const h = hist.current, low = els.filter((e) => dpi(e) && dpi(e) < 150);

  const colors = [...new Map(p.variants.map((v) => [v.color, v.hex])).entries()], at = panel === 'model' ? 0 : panel === 'color' ? 1 : 2;
  return <div className="studio">
    <div className="studio-top"><Link to={`/produit/${p.slug}`} className="icon" aria-label="Retour au produit"><Icon n="left" /></Link><h1>{p.name}</h1><button className="btn small ghost" onClick={() => setModal({ type: 'swap' })}>Changer de produit</button><span className="grow" /><button className="icon" aria-label="Annuler" disabled={!h.past.length} onClick={() => step('past', 'next')}><Icon n="undo" /></button><button className="icon" aria-label="Refaire" disabled={!h.next.length} onClick={() => step('next', 'past')}><Icon n="redo" /></button><button className="btn small ghost" onClick={() => (user ? setModal({ type: 'save' }) : (writeStore(`abc.draft.${p.slug}`, { zones, color, sizes, option, technique, decor }), nav('/connexion', { state: { from: `/personnaliser/${p.slug}` } })))}><Icon n="save" size={16} /> Enregistrer</button></div>
    <div className="studio-in">
      <div className="tools-pane"><div className="tool-tabs" role="tablist">{[['model', 'Modèle', 'list'], ['color', 'Couleur', 'drop'], ['text', 'Texte', 'text'], ['image', 'Image', 'image'], ['art', 'Motifs', 'shapes'], ...(Math.min(zone.widthCm, zone.heightCm) >= 2 ? [['qr', 'QR code', 'qr']] : []), ...(extras.length ? [['decor', 'Finitions', 'gift']] : []), ['layers', 'Calques', 'layers']].map(([k, l, i]) => <button key={k} role="tab" aria-selected={panel === k} onClick={() => setPanel(k)}><Icon n={i} size={22} />{l}</button>)}</div>
        <div className="tool-body">
          {panel === 'model' && <><h2>1. Choisissez le modèle</h2><Models p={p} onPick={other} onSame={() => setPanel('color')} /><button type="button" className="btn small ghost" onClick={() => setModal({ type: 'swap' })}>Autre type d’article</button></>}
          {panel === 'color' && <><h2>2. Choisissez la couleur</h2><div className="models">{colors.map(([c, x]) => <button key={c} type="button" aria-label={c} aria-pressed={c === color && !wish} onClick={() => { setColor(c); if (wish) setWish(null); }}><Single p={p} hex={x} /><span><i className="dot" style={{ background: x }} />{c}</span></button>)}{wishes?.colors.filter((c) => !colors.some(([n]) => n === c.name)).map((c) => <button key={c.name} type="button" aria-label={c.name} aria-pressed={wish?.name === c.name} onClick={() => setWish(c.name)}><Single p={p} hex={c.hex} /><span><i className="dot" style={{ background: c.hex }} />{c.name}</span></button>)}</div>{wish && <p className="note">Couleur souhaitée{wishes.extra > 0 && ` (+${dt(wishes.extra)})`} : notre équipe vous la confirme avant l’impression.</p>}<button type="button" className="btn full" onClick={() => setPanel('text')}>Ajouter mon visuel</button></>}
          {panel === 'text' && <TextPanel cur={cur} zone={zone} hex={surface} add={add} patch={patch} mono={mono} />}
          {panel === 'image' && <><label className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); importFile(e.dataTransfer.files[0]); }}><Icon n="image" size={30} /><b>{busy ? 'Import en cours…' : 'Choisir ou déposer une image'}</b><small>PNG, JPG, WebP ou SVG, 15 Mo maximum</small><input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={(e) => { importFile(e.target.files[0]); e.target.value = ''; }} /></label>{cur?.type === 'image' && <><p className={dpi(cur) < 150 ? 'note bad' : 'note good'}>{dpi(cur) < 100 ? 'Image trop petite : elle sera floue à cette taille.' : dpi(cur) < 150 ? 'Qualité moyenne à cette taille. Réduisez l’image ou choisissez un fichier plus grand.' : 'Bonne qualité à cette taille.'} <small>({dpi(cur)} points par pouce)</small></p><div className="row"><button className="btn small ghost" disabled={busy} onClick={() => replaceWith(removeBackground(cur.src))}><Icon n="wand" size={16} /> Retirer le fond</button><button className="btn small ghost" onClick={() => setModal({ type: 'crop' })}><Icon n="crop" size={16} /> Recadrer</button></div></>}</>}
          {panel === 'art' && <Cliparts add={(c) => act(async () => { const src = c.svg ? svgUrl(c.svg) : c.image, img = await loadImage(loadable(src)), w = Math.min(zone.widthCm, zone.heightCm) * 0.5; add({ type: 'clipart', src, name: c.name, w, h: w * (img.height / img.width || 1) }); })} />}
          {panel === 'qr' && <form className="form one" onSubmit={(e) => { e.preventDefault(); const text = new FormData(e.target).get('t').trim(); if (text) act(async () => { const w = Math.min(zone.widthCm, zone.heightCm) * 0.5; add({ type: 'qr', name: 'QR code', src: await QRCode.toDataURL(text, { width: 900, margin: 2, errorCorrectionLevel: 'M' }), w, h: w }); }); }}><label className="field"><span>Lien ou texte du QR code</span><input name="t" required maxLength={300} placeholder="https://" /></label><button className="btn">Ajouter le QR code</button><small>Gardez au moins 2 cm de côté et testez-le avec votre téléphone sur l’aperçu.</small></form>}
          {panel === 'decor' && <><h2>Finitions</h2>{extras.map((d) => <fieldset className="inks" key={d.key}><legend>{d.label}{d.extra > 0 && ` (+${dt(d.extra)})`}</legend><div className="chips"><button type="button" aria-pressed={!decor[d.key]} onClick={() => setDecor(({ [d.key]: _d, ...x }) => x)}>Sans</button>{d.colors.map((c) => <button key={c.name} type="button" aria-pressed={decor[d.key] === c.name} onClick={() => setDecor({ ...decor, [d.key]: c.name })}><i className="dot" style={{ background: c.hex }} />{c.name}</button>)}</div></fieldset>)}<p className="muted">La finition est dessinée sur la photo pour vous donner une idée du résultat.</p></>}
          {panel === 'layers' && (els.length ? <ul className="layers">{[...els].reverse().map((e) => <li key={e.id} className={e.id === sel ? 'on' : ''}><button className="grow" onClick={() => setSel(e.id)}>{e.type === 'text' ? e.text : e.name || 'Image'}</button><button className="icon" aria-label={e.locked ? 'Déverrouiller' : 'Verrouiller'} onClick={() => commit((l) => l.map((x) => (x.id === e.id ? { ...x, locked: !x.locked } : x)))}><Icon n={e.locked ? 'lock' : 'unlock'} size={16} /></button><button className="icon" aria-label="Supprimer" onClick={() => remove(e.id)}><Icon n="trash" size={16} /></button></li>)}</ul> : <p className="muted">Aucun objet sur cette zone. Ajoutez un texte, une image ou un motif.</p>)}
        </div></div>
      <div className="stage-pane">
        <ol className="path">{[['model', 'Modèle'], ['color', 'Couleur'], ['text', 'Votre visuel']].map(([k, l], i) => <li key={k}><button type="button" aria-current={i === at ? 'step' : undefined} className={i < at ? 'done' : ''} onClick={() => i !== at && setPanel(k)}><i>{i < at ? <Icon n="check" size={15} /> : i + 1}</i>{l}</button></li>)}</ol>
        {at === 2 && <div className="obj-bar" aria-label="Objet sélectionné">{cur ? <><button aria-label="Dupliquer" onClick={duplicate}><Icon n="copy" size={18} /></button><button aria-label="Mettre devant" onClick={() => order(1)}><Icon n="up" size={18} /></button><button aria-label="Mettre derrière" className="turn" onClick={() => order(-1)}><Icon n="up" size={18} /></button><button aria-label="Miroir" onClick={() => patch({ flip: !cur.flip })}><Icon n="flip" size={18} /></button><button onClick={() => patch({ x: zone.widthCm / 2 })}>Centrer ↔</button><button onClick={() => patch({ y: zone.heightCm / 2 })}>Centrer ↕</button><button aria-label={cur.locked ? 'Déverrouiller' : 'Verrouiller'} onClick={() => patch({ locked: !cur.locked })}><Icon n={cur.locked ? 'lock' : 'unlock'} size={18} /></button><button aria-label="Supprimer" onClick={() => remove(cur.id)}><Icon n="trash" size={18} /></button><span>{cur.w.toFixed(1)} x {cur.h.toFixed(1)} cm</span></> : <span>Touchez un objet pour le modifier</span>}</div>}
        <Canvas sc={sc && at === 2 && near ? closeUp(sc) : sc} others={near && sc?.long ? [] : others.map((v) => ({ ...v, els: zones[v.z.key] || [] }))} trims={near && sc?.long ? [] : trims} mono={mono} goTo={(k) => { setZoneKey(k); setSel(null); if (at !== 2) setPanel('text'); }} zone={zone} els={els} sel={sel} setSel={(id) => { setSel(id); const e = els.find((x) => x.id === id); if (e) setPanel(e.type === 'text' ? 'text' : e.type === 'image' ? 'image' : panel); }} commit={commit} hint={at === 2} />
        {sc && <p className="cap">{zone.label}, {zone.widthCm} x {zone.heightCm} cm{sc.tint && '. Couleur simulée : la teinte réelle peut varier légèrement'}{/^(dos|verso)/.test(zone.key) && !p.photos.includes(zone.photo) && '. Vue de face : ce visuel sera imprimé au dos'}{mono && '. Gravure : le visuel prend la teinte de la matière, sans couleur'}{sc.other && `. Photo d’une autre couleur : votre article sera ${(wish?.name || color).toLowerCase()}`}</p>}{sc?.long && at === 2 && <button type="button" className="btn small ghost" onClick={() => setNear(!near)}>{near ? 'Voir l’article entier' : 'Agrandir la zone d’impression'}</button>}
        <div className="zones" role="tablist" aria-label="Zones à personnaliser">{p.zones.map((z) => <button key={z.key} role="tab" aria-selected={z.key === zoneKey} onClick={() => { setZoneKey(z.key); setSel(null); }}>{p.photos.length ? <span className="zone-pic" style={p.zones.length > 1 && z.area?.w > 0 ? { '--zoom': Math.min(4, Math.max(1.3, 46 / z.area.w)), '--at': `${z.area.x}% ${z.area.y}%` } : undefined}><Single p={z.photo ? { ...p, slug: `${p.slug}-${z.key}`, photos: [z.photo] } : p} hex={hex} /></span> : <img src={artUrl(p.art, hex, z.key)} alt="" />}{z.label}{zones[z.key]?.length > 0 && <i aria-label="contient un visuel" />}<small>{z.widthCm} x {z.heightCm} cm</small></button>)}</div>
      </div>
      <aside className="order-pane">
        <h2>Votre article</h2><p className="chosen"><b>{p.name}</b><span><i className="dot" style={{ background: hex }} />{wish ? `${wish.name}, à confirmer` : color} <button type="button" className="link" onClick={() => setPanel('color')}>Changer</button></span></p>
        <h2>Technique</h2><div className="techs">{p.techniques.map((k) => settings.techniques.find((t) => t.key === k)).filter(Boolean).map((t) => <label key={t.key} className={technique === t.key ? 'pay on' : 'pay'}><input type="radio" name="tech" checked={technique === t.key} onChange={() => setTechnique(t.key)} /><span><b>{t.label}</b>{technique === t.key && t.description}</span></label>)}</div>
        {p.options.length > 0 && <><h2>{p.optionName || 'Option'}</h2><div className="chips">{p.options.map((o) => <button key={o.label} aria-pressed={o.label === option} onClick={() => setOption(o.label)}>{o.label}</button>)}</div></>}
        <h2>Quantités</h2><div className="sizes tight">{variants.map((v) => <div key={v.size}>{v.size !== 'Unique' && <b>{v.size}</b>}<Qty value={sizes[v.size] || 0} label={`quantité ${v.size}`} onChange={(n) => setSizes({ ...sizes, [v.size]: n })} /></div>)}</div>
        <dl className="totals">{!p.quoteOnly && <><dt>Article</dt><dd>{dt(price.base)}</dd>{price.optionExtra > 0 && <><dt>{option}</dt><dd>+{dt(price.optionExtra)}</dd></>}{chosenDecor(p, decor).map((d) => [<dt key={d.key}>{d.label} {d.color.toLowerCase()}</dt>, <dd key={`${d.key}d`}>{d.extra ? `+${dt(d.extra)}` : d.kind === 'couleur' ? 'Inclus' : 'Offert'}</dd>])}{price.marks.map((m) => [<dt key={m.zone}>{m.label} <small>{m.area} cm²</small></dt>, <dd key={`${m.zone}d`}>+{dt(m.cost)}</dd>])}{price.variantExtra > 0 && <><dt>Supplément taille</dt><dd>+{dt(price.variantExtra)}</dd></>}{price.discountPct > 0 && <><dt>Remise quantité</dt><dd>-{price.discountPct} %</dd></>}</>}<dt className="grand">{price.qty} pièce{price.qty > 1 ? 's' : ''}</dt><dd className="grand">{p.quoteOnly ? 'Sur devis' : dt(price.total)}</dd></dl>
        {low.length > 0 && <p className="note bad">Une image de cette zone manque de résolution.</p>}
        <button className="btn big full" disabled={busy} onClick={review}>{busy ? 'Préparation…' : big ? 'Continuer vers le devis' : line ? 'Mettre à jour le panier' : 'Vérifier et ajouter'}</button>
        {!p.quoteOnly && <small className="muted">Une avance de {depositPct(p.depositRate, settings)} % est obligatoire pour les articles personnalisés.</small>}
      </aside>
    </div>
    {modal?.type === 'review' && <Review shots={modal.shots} p={p} zones={zones} price={price} big={big} onClose={() => setModal(null)} onOk={() => finish(modal.shots)} />}
    {modal?.type === 'save' && <Dialog title="Enregistrer le design" onClose={() => setModal(null)}><form className="form one" onSubmit={(e) => { e.preventDefault(); save(new FormData(e.target).get('n')); }}><label className="field"><span>Nom du design</span><input name="n" required maxLength={80} defaultValue={saved?.name || `${p.name} ${new Date().toLocaleDateString('fr-FR')}`} /></label><button className="btn" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button></form></Dialog>}
    {modal?.type === 'crop' && cur?.type === 'image' && <Crop el={cur} onClose={() => setModal(null)} onOk={(b) => { setModal(null); replaceWith(cropImage(cur.src, b), { w: cur.w * (1 - (b[0] + b[2]) / 100), h: cur.h * (1 - (b[1] + b[3]) / 100) }); }} />}
    {modal?.type === 'swap' && <Swap onClose={() => setModal(null)} onPick={other} />}
  </div>;
}

function Canvas({ sc, others, trims, mono, goTo, zone, els, sel, setSel, commit, hint }) {
  const box = useRef(null), tr = useRef(null), group = useRef(null), [size, setSize] = useState(0), [pics, setPics] = useState({}), [guide, setGuide] = useState({});
  useEffect(() => { const ro = new ResizeObserver(([e]) => setSize(Math.floor(Math.min(e.contentRect.width, 640)))); ro.observe(box.current); return () => ro.disconnect(); }, []);
  const every = [...els, ...others.flatMap((v) => v.els)], srcs = every.map((e) => e.src || '').join('|'); useEffect(() => { let on = true; loadPics(every).then((x) => on && setPics(x)); return () => { on = false; }; }, [srcs]); // eslint-disable-line
  const a = sc?.a || { cx: 200, cy: 200, w: 1, h: 1, rot: 0, k: 1 }, s = size / 400, k = a.k * s, cur = els.find((e) => e.id === sel), high = Math.round(size * (sc?.long ? 0.52 : 1)), up = (high - size) / 2; // article couché : cadre moins haut
  useEffect(() => { const n = cur && !cur.locked && group.current?.findOne(`#${sel}`); tr.current?.nodes(n ? [n] : []); tr.current?.getLayer()?.batchDraw(); }, [sel, els, size, pics, cur, sc]);
  const drag = (e, el) => { const n = e.target, near = 6 / k, cx = zone.widthCm / 2, cy = zone.heightCm / 2; let x = n.x() / k, y = n.y() / k; const g = {}; if (Math.abs(x - cx) < near) { x = cx; g.v = 1; } if (Math.abs(y - cy) < near) { y = cy; g.h = 1; } x = Math.max(-el.w / 2 + 0.5, Math.min(zone.widthCm + el.w / 2 - 0.5, x)); y = Math.max(-el.h / 2 + 0.5, Math.min(zone.heightCm + el.h / 2 - 0.5, y)); n.position({ x: x * k, y: y * k }); setGuide(g); };
  const [shown, images] = marked(els, pics, mono, sc?.hex);
  const line = isLight(sc?.hex) ? '#0b1f4b' : '#ffffff';
  return <div className={sc?.real ? 'canvas real' : 'canvas'} ref={box}>{size > 0 && !sc && <div style={{ height: size }}><Loading what="Photo du produit" /></div>}{size > 0 && sc && <K.Stage width={size} height={high} onMouseDown={(e) => !e.target.draggable() && setSel(null)} onTouchStart={(e) => !e.target.draggable() && setSel(null)}>
    <K.Layer listening={false} y={up}>{sc.real && <K.Rect width={size} height={size} fill="#fff" />}<K.Image image={sc.img} x={sc.box.x * s} y={sc.box.y * s} width={sc.box.w * s} height={sc.box.h * s} /></K.Layer>
    <K.Layer y={up}>{others.map((v) => { const o = v.sc.a, [list, im] = marked(v.els, pics, mono, v.sc.hex); return <K.Group key={v.z.key} {...frameOf(o, s)} onClick={() => goTo(v.z.key)} onTap={() => goTo(v.z.key)}><K.Group listening={false} clipX={0} clipY={0} clipWidth={o.w * s} clipHeight={o.h * s}>{list.map((e) => { const [T, props] = nodeOf(e, o.k * s, im), C = K[T]; return T === 'Image' && !props.image ? null : <C key={e.id} {...props} />; })}</K.Group>{hint && <K.Rect width={o.w * s} height={o.h * s} fill="rgba(255,255,255,0.01)" stroke={isLight(v.sc.hex) ? '#0b1f4b' : '#ffffff'} opacity={0.35} strokeWidth={1} dash={[2, 5]} onMouseEnter={(e) => { e.target.getStage().container().style.cursor = 'pointer'; }} onMouseLeave={(e) => { e.target.getStage().container().style.cursor = ''; }} />}</K.Group>; })}
      <K.Group ref={group} {...frameOf(a, s)} clipX={0} clipY={0} clipWidth={a.w * s} clipHeight={a.h * s}>
      {shown.map((e) => { const [T, props] = nodeOf(e, k, images), C = K[T]; if (T === 'Image' && !props.image) return null; return <C key={e.id} id={e.id} {...props} draggable={!e.locked} onMouseDown={() => setSel(e.id)} onTouchStart={() => setSel(e.id)} onDragMove={(ev) => drag(ev, e)} onDragEnd={(ev) => { setGuide({}); const x = ev.target.x() / k, y = ev.target.y() / k; commit((l) => l.map((o) => (o.id === e.id ? { ...o, x, y } : o))); }}
        onTransformEnd={(ev) => { const n = ev.target, f = Math.abs(n.scaleX()), o = { x: n.x() / k, y: n.y() / k, rot: Math.round(n.rotation()) }; n.skewX(0); n.skewY(0); n.scale({ x: e.flip ? -1 : 1, y: 1 }); commit((l) => l.map((v) => (v.id === e.id ? { ...v, ...o, w: v.w * f, h: v.h * f, ...(v.size && { size: v.size * f }) } : v))); }} />; })}
      {guide.v && <K.Line points={[a.w * s / 2, 0, a.w * s / 2, a.h * s]} stroke="#0076cc" strokeWidth={1} />}{guide.h && <K.Line points={[0, a.h * s / 2, a.w * s, a.h * s / 2]} stroke="#0076cc" strokeWidth={1} />}
    </K.Group>
      {trims.map((d) => <K.Image key={d.key} listening={false} image={d.img} x={d.cx * s} y={d.cy * s} offsetX={d.w * s / 2} offsetY={d.h * s / 2} width={d.w * s} height={d.h * s} rotation={d.rot} />)}
      <K.Rect listening={false} {...frameOf(a, s)} width={a.w * s} height={a.h * s} stroke={line} opacity={0.55} strokeWidth={1.2} dash={[6, 5]} />
      <K.Transformer ref={tr} keepRatio enabledAnchors={['top-left', 'top-right', 'bottom-left', 'bottom-right']} rotationSnaps={[0, 45, 90, 135, 180, 225, 270, 315]} anchorSize={matchMedia('(pointer:coarse)').matches ? 20 : 12} anchorCornerRadius={10} anchorStroke="#0076cc" borderStroke="#0076cc" flipEnabled={false} boundBoxFunc={(o, n) => (n.width < 8 || n.height < 5 ? o : n)} /></K.Layer>
  </K.Stage>}{hint && !els.length && size > 0 && <p className="hint">Ajoutez un texte, une image ou un motif</p>}</div>;
}
function TextPanel({ cur, zone, hex, add, patch, mono }) {
  const t = cur?.type === 'text' ? cur : null, ink = isLight(hex) ? '#0b1f4b' : '#ffffff';
  if (!t) return <><button className="btn full" onClick={() => add({ type: 'text', text: 'Votre texte', font: 'Poppins', fill: ink, bold: true, size: Math.min(zone.widthCm / 6.5, zone.heightCm / 1.6), align: 'center', spacing: 0, curve: 0, stroke: '#ffffff', strokeW: 0 })}>Ajouter un texte</button><p className="muted">Ou partez d’un style :</p><div className="styles">{[['Équipe', 'Anton', '#d6247f', { curve: 0 }], ['Bonne fête', 'Pacifico', '#7a3fb0', {}], ['CLUB', 'Righteous', '#f8722c', { curve: 45 }], ['مرحبا', 'Lalezar', '#17a9bd', {}]].map(([text, font, fill, x]) => <button key={text} style={{ fontFamily: `"${font}"`, color: fill }} onClick={() => loadFonts([{ type: 'text', font, text }]).then(() => add({ type: 'text', text, font, fill, size: Math.min(zone.widthCm / 4.5, zone.heightCm / 1.7), align: 'center', spacing: 0, curve: 0, stroke: '#ffffff', strokeW: 0, ...x }))}>{text}</button>)}</div></>;
  const range = (label, k, min, max, unit = '') => <label className="field range"><span>{label} <b>{Math.round(t[k] * 10) / 10}{unit}</b></span><input type="range" min={min} max={max} step={(max - min) / 100} value={t[k]} onChange={(e) => patch({ [k]: Number(e.target.value) }, k)} /></label>;
  const ar = ARABIC.test(t.text);
  return <><label className="field"><span>Texte</span><textarea rows={2} dir="auto" maxLength={300} value={t.text} onChange={(e) => patch({ text: e.target.value }, 'text')} /></label>
    <Writing t={t} pick={(font) => loadFonts([{ ...t, font }]).then(() => patch({ font }))} />
    <div className="chips">{[['bold', 'Gras'], ['italic', 'Italique'], ['underline', 'Souligné']].map(([k, l]) => <button key={k} aria-pressed={!!t[k]} onClick={() => patch({ [k]: !t[k] })}>{l}</button>)}{/\n/.test(t.text) && [['left', 'Gauche'], ['center', 'Centre'], ['right', 'Droite']].map(([k, l]) => <button key={k} aria-pressed={t.align === k} onClick={() => patch({ align: k })}>{l}</button>)}</div>
    {mono ? <p className="note">Avec la gravure, le texte prend la teinte de la matière. Pour une couleur, choisissez une autre technique.</p> : <Inks label="Couleur" value={t.fill} set={(fill) => patch({ fill }, 'fill')} />}{range('Taille', 'size', Math.max(0.2, zone.heightCm / 60), Math.max(1, zone.heightCm / 2), ' cm')}
    {ar ? <p className="muted">La courbe et l’espacement ne s’appliquent pas à l’écriture arabe, dont les lettres sont liées.</p> : <>{range('Courbe', 'curve', -100, 100)}{range('Espacement', 'spacing', -5, 60)}</>}{range('Contour', 'strokeW', 0, 20)}{t.strokeW > 0 && !mono && <Inks label="Couleur du contour" value={t.stroke} set={(stroke) => patch({ stroke }, 'stroke')} />}</>;
}
/** Modèles d'écriture : chaque police est montrée avec le texte du client. */
function Writing({ t, pick }) {
  const ar = ARABIC.test(t.text), list = FONTS.filter((f) => ['Cairo', 'Tajawal', 'Lalezar', 'Amiri', 'Reem Kufi'].includes(f) === ar), word = t.text.trim().split('\n')[0].slice(0, 14) || 'Votre texte';
  useEffect(() => { loadFonts(list.map((font) => ({ type: 'text', font, text: word }))); }, [ar]); // eslint-disable-line
  return <fieldset className="inks"><legend>Modèle d’écriture</legend><div className="writing" dir="auto">{list.map((f) => <button key={f} type="button" title={f} aria-label={f} aria-pressed={f === t.font} style={{ fontFamily: `"${f}"` }} onClick={() => pick(f)}>{word}</button>)}</div></fieldset>;
}
const Inks = ({ label, value, set }) => <fieldset className="inks"><legend>{label}</legend><div className="swatches">{INKS.map((c) => <button key={c} type="button" aria-label={c} aria-pressed={c === value} style={{ background: c }} onClick={() => set(c)} />)}<input type="color" aria-label="Autre couleur" value={value} onChange={(e) => set(e.target.value)} /></div></fieldset>;
function Cliparts({ add }) {
  const { data, error, reload } = useLoad(() => api.get('/cliparts'), []), [q, setQ] = useState(''), [cat, setCat] = useState('');
  if (error) return <Failed error={error} retry={reload} />; if (!data) return <Loading />;
  const list = data.filter((c) => (!cat || c.category === cat) && c.name.toLowerCase().includes(q.trim().toLowerCase()));
  return <><div className="row"><input type="search" aria-label="Rechercher un motif" placeholder="Rechercher" value={q} onChange={(e) => setQ(e.target.value)} /><select aria-label="Catégorie de motifs" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Tous</option>{[...new Set(data.map((c) => c.category))].map((c) => <option key={c}>{c}</option>)}</select></div><div className="arts">{list.map((c) => <button key={c.name + c._id} title={c.name} onClick={() => add(c)}><img src={c.svg ? svgUrl(c.svg) : loadable(c.image)} alt={c.name} loading="lazy" /></button>)}</div>{!list.length && <p className="muted">Aucun motif trouvé.</p>}</>;
}
function Review({ shots, p, zones, price, big, onClose, onOk }) {
  const [rights, setRights] = useState(false), imported = Object.values(zones).flat().some((e) => e.type === 'image'), low = Object.values(zones).flat().some((e) => dpi(e) && dpi(e) < 150);
  return <Dialog wide title="Vérifiez votre création" onClose={onClose}><div className="shots">{Object.entries(shots).map(([k, u]) => <figure key={k}><img src={u} alt="" /><figcaption>{(Object.keys(shots).length === 1 ? p.zones.filter((z) => zones[z.key]?.length) : p.zones.filter((z) => z.key === k)).map((z) => z.label).join(', ')}</figcaption></figure>)}</div>{low && <p className="note bad">Une image manque de résolution : elle risque d’être floue une fois imprimée.</p>}<p>Relisez les textes et vérifiez l’emplacement sur chaque face.</p>{imported && <label className="check"><input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} />Je possède les droits sur les images importées.</label>}<div className="row between">{!p.quoteOnly && <p className="sum">{price.qty} pièce{price.qty > 1 ? 's' : ''} <b>{dt(price.total)}</b></p>}<div className="row"><button className="btn ghost" onClick={onClose}>Modifier</button><button className="btn" disabled={imported && !rights} onClick={onOk}>{big ? 'Demander un devis' : 'Ajouter au panier'}</button></div></div></Dialog>;
}
function Crop({ el, onClose, onOk }) {
  const [b, set] = useState([0, 0, 0, 0]);
  return <Dialog title="Recadrer l’image" onClose={onClose}><div className="crop"><img src={loadable(el.src)} alt="" /><i style={{ inset: `${b[1]}% ${b[2]}% ${b[3]}% ${b[0]}%` }} /></div>{['Gauche', 'Haut', 'Droite', 'Bas'].map((l, i) => <label className="field range" key={l}><span>{l} <b>{b[i]} %</b></span><input type="range" min="0" max="45" value={b[i]} onChange={(e) => set(b.map((v, j) => (j === i ? Number(e.target.value) : v)))} /></label>)}<div className="row end"><button className="btn" onClick={() => onOk(b)}>Recadrer</button></div></Dialog>;
}
function Swap({ onClose, onPick }) {
  return <Dialog wide title="Que voulez-vous personnaliser ?" onClose={onClose}><p>Votre visuel est repris et adapté à la nouvelle zone d’impression.</p><Types onPick={(s) => { onClose(); onPick(s); }} /></Dialog>;
}
