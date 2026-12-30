import { useEffect, useState } from 'react';
import { asset, uploadImage } from '../lib/api.js';
import { RIBBONS } from '../lib/art.js';
import { WISH } from '../lib/domain.js';
import { snapshot } from '../lib/design.js';
import { BLANKS } from '../lib/scene.js';
import { Field, Icon } from '../components/ui.jsx';
import { Single } from '../components/Models.jsx';

/** Photo vierge de l'article : l'éditeur la repeint pour les couleurs qui n'ont pas leur propre photo. */
export function Blank({ f, set, act }) {
  const own = f.blank && !BLANKS.some((b) => b.url === f.blank) && !f.photos.includes(f.blank) ? [f.blank] : [], colors = [...new Map(f.variants.filter((v) => /^#[\da-f]{6}$/i.test(v.hex)).map((v) => [v.color, v.hex])).entries()].slice(0, 8);
  const pick = (u, label) => <button type="button" key={u || 'non'} aria-pressed={(f.blank || '') === u} title={label} onClick={() => { const zones = BLANKS.find((b) => b.url === u)?.zones; set({ ...f, blank: u, ...(zones && { zones: structuredClone(zones), photos: [u, ...f.photos.filter((x) => x !== u)] }) }); }}>{u ? <img src={asset(u)} alt={label} /> : 'Aucune'}</button>;
  return <div className="zone-place"><h3>Photo vierge</h3><p className="muted">Une photo de l’article seul, unie et sans logo. L’éditeur la repeint pour les couleurs que vos photos ne montrent pas. Choisissez une photo fournie seulement si elle correspond vraiment à l’article vendu.</p>
    <div className="zone-photos wide">{pick('', 'Aucune')}{own.map((u) => pick(u, 'Votre photo vierge'))}{f.photos.map((u, i) => pick(u, `Photo ${i + 1}`))}{BLANKS.filter((b) => (b.art === f.art || b.url === f.blank) && !f.photos.includes(b.url)).map((b) => pick(b.url, `Fournie : ${b.label}`))}</div>
    <label className="btn small ghost">Envoyer une photo vierge<input type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={(e) => { const file = e.target.files[0]; if (file) act(async () => { const { url } = await uploadImage(file, '/admin/uploads'); set((x) => ({ ...x, blank: url })); }); }} /></label>
    {(f.blank || f.photos.length > 0) && <div className="look-colors">{colors.map(([c, x]) => <span key={c + x + f.blank}><Single p={{ ...f, variants: f.variants }} hex={x} />{c}</span>)}</div>}</div>;
}

/** Finitions au choix du client : nœud ou ruban, avec couleurs et supplément. Rien n'est proposé tant que rien n'est ajouté ici. */
export function Decor({ f, set }) {
  const [shot, setShot] = useState(null), hex = f.variants[0]?.hex, zone = f.zones[0], put = (i, more) => set({ ...f, decor: f.decor.map((d, n) => (n === i ? { ...d, ...more } : d)) });
  const add = (kind) => set({ ...f, decor: [...f.decor, { key: `${kind}-${Date.now().toString(36)}`, kind, label: kind === 'ruban' ? 'Ruban' : 'Nœud', extra: 0, colors: RIBBONS.slice(0, 5).map(([name, h]) => ({ name, hex: h })) }] });
  const sign = JSON.stringify([f.decor, f.photos, f.blank, hex]);
  useEffect(() => { let on = true; if (!f.decor.length || !zone?.widthCm) { setShot(null); return undefined; } const t = setTimeout(() => snapshot({ ...f, zones: f.zones.map((z) => ({ ...z, key: z.key || z.label, widthCm: Number(z.widthCm), heightCm: Number(z.heightCm) })) }, hex, { ...zone, widthCm: Number(zone.widthCm), heightCm: Number(zone.heightCm) }, {}, { decor: Object.fromEntries(f.decor.map((d) => [d.key, d.colors[0]?.name])), size: 420 }).then((r) => on && setShot(r.url)).catch(() => {}), 250); return () => { on = false; clearTimeout(t); }; }, [sign]); // eslint-disable-line
  return <div className="zone-place"><h3>Finitions</h3><p className="muted">Pour un coffret : un ruban ou un nœud que le client choisit et voit sur l’article. N’ajoutez que ce que vous pouvez livrer.</p>
    <div className="row"><button type="button" className="btn small ghost" onClick={() => add('noeud')}><Icon n="plus" size={16} /> Nœud</button><button type="button" className="btn small ghost" onClick={() => add('ruban')}><Icon n="plus" size={16} /> Ruban croisé</button>{!f.decor.some((d) => d.kind === 'couleur') && <button type="button" className="btn small ghost" onClick={() => set({ ...f, decor: [...f.decor, structuredClone(WISH)] })}><Icon n="plus" size={16} /> Couleurs au choix</button>}</div>{f.decor.some((d) => d.kind === 'couleur') && <p className="note">Couleurs au choix : le client indique la couleur souhaitée, vous la confirmez avant l’impression. Décochez celles que vous ne pouvez pas fournir.</p>}
    {f.decor.length > 0 && <div className="look-decor">{shot && <img src={shot} alt="Aperçu des finitions" />}<div>{f.decor.map((d, i) => { const a = d.area?.w > 0 ? d.area : d.kind === 'ruban' ? { x: 50, y: 50, w: 80, rot: 0 } : { x: 80, y: 20, w: 26, rot: 0 }, range = (l, k, min, max) => <label className="field range"><span>{l}</span><input type="range" min={min} max={max} value={a[k]} onChange={(e) => put(i, { area: { ...a, [k]: Number(e.target.value) } })} /></label>; return <fieldset key={d.key}><div className="form"><Field label="Nom" value={d.label} onChange={(e) => put(i, { label: e.target.value })} /><Field label="Supplément par pièce (DT)" type="number" min="0" step="0.001" value={d.extra} onChange={(e) => put(i, { extra: e.target.value })} /></div>
      <div className="chips">{(d.kind === 'couleur' ? WISH.colors.map((c) => [c.name, c.hex]) : RIBBONS).map(([name, h]) => { const on = d.colors.some((c) => c.name === name); return <button type="button" key={name} aria-pressed={on} onClick={() => put(i, { colors: on ? d.colors.filter((c) => c.name !== name) : [...d.colors, { name, hex: h }] })}><i className="dot" style={{ background: h }} />{name}</button>; })}</div>{!d.colors.length && <p className="note bad">Choisissez au moins une couleur, sinon cette finition ne sera pas enregistrée.</p>}
      {d.kind !== 'couleur' && <>{range('Gauche, droite', 'x', 0, 100)}{range('Haut, bas', 'y', 0, 100)}{range('Taille', 'w', 5, 100)}{range('Rotation', 'rot', -90, 90)}</>}<button type="button" className="link" onClick={() => set({ ...f, decor: f.decor.filter((_, n) => n !== i) })}>Retirer cette finition</button></fieldset>; })}</div></div>}</div>;
}
