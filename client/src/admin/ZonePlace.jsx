import { useEffect, useRef, useState } from 'react';
import { asset } from '../lib/api.js';
import { sceneOf } from '../lib/scene.js';

/** Place chaque zone d'impression sur la vraie photo. Sans réglage, l'éditeur cherche lui-même la bonne surface. */
export function ZonePlace({ f, set }) {
  const [at, setAt] = useState(0), [auto, setAuto] = useState(null), box = useRef(null), grab = useRef(null), i = Math.min(at, f.zones.length - 1), z = f.zones[i], ready = z?.widthCm > 0 && z?.heightCm > 0, photo = f.photos.includes(z?.photo) ? z.photo : f.photos[0], fixed = z?.area?.w > 0 && z.photo === photo;
  const hex = /^#[\da-f]{6}$/i.test(f.variants[0]?.hex) ? f.variants[0].hex : '#ffffff';
  useEffect(() => { let on = true; setAuto(null); if (ready && photo) sceneOf({ ...f, zones: f.zones.map((x) => ({ ...x, key: x.key || x.label || 'zone', widthCm: Number(x.widthCm), heightCm: Number(x.heightCm) })) }, { ...z, key: z.key || z.label || 'zone', widthCm: Number(z.widthCm), heightCm: Number(z.heightCm), area: null }, hex, photo, true).then((s) => on && setAuto({ x: s.a.cx / 4, y: s.a.cy / 4, w: s.a.w / 4, rot: s.a.rot })).catch(() => {}); return () => { on = false; }; }, [photo, i, z?.widthCm, z?.heightCm, ready]); // eslint-disable-line
  if (!f.photos.length) return <p className="note">Ajoutez une photo : l’éditeur l’affichera à la place du dessin.</p>;
  if (!z || !ready) return null;
  const a = fixed ? z.area : auto, zone = (more) => set({ ...f, zones: f.zones.map((x, n) => (n === i ? { ...x, ...more } : x)) }), put = (more) => a && zone({ photo, area: { ...a, ...more } });
  const point = (e) => { const r = box.current.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100]; }, keep = (v) => Math.round(Math.max(0, Math.min(100, v)) * 10) / 10;
  const down = (e) => { if (!a) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); const [x, y] = point(e); grab.current = [x - a.x, y - a.y]; }, move = (e) => { if (!grab.current) return; const [x, y] = point(e); put({ x: keep(x - grab.current[0]), y: keep(y - grab.current[1]) }); };
  const keys = (e) => { const d = { ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, -0.5], ArrowDown: [0, 0.5] }[e.key]; if (d && a) { e.preventDefault(); put({ x: keep(a.x + d[0]), y: keep(a.y + d[1]) }); } };
  return <div className="zone-place"><h3>Zone sur la photo</h3><p className="muted">C’est ce que voit le client dans l’éditeur. Faites glisser le cadre à l’endroit où vous imprimez.</p>
    {f.zones.length > 1 && <div className="chips">{f.zones.map((x, n) => <button type="button" key={x.key || n} aria-pressed={n === i} onClick={() => setAt(n)}>{x.label || `Zone ${n + 1}`}</button>)}</div>}
    <div className="zone-in"><div className="zone-shot" ref={box}><img src={asset(photo)} alt="" draggable="false" />{a && <i tabIndex={0} role="application" aria-label={`Cadre de la zone ${z.label}, à déplacer avec la souris ou les flèches`} style={{ left: `${a.x}%`, top: `${a.y}%`, width: `${a.w}%`, aspectRatio: `${z.widthCm} / ${z.heightCm}`, transform: `translate(-50%,-50%) rotate(${a.rot || 0}deg)` }} onPointerDown={down} onPointerMove={move} onPointerUp={() => { grab.current = null; }} onPointerCancel={() => { grab.current = null; }} onKeyDown={keys} />}</div>
      <div className="zone-set">{f.photos.length > 1 && <div className="zone-photos">{f.photos.map((u, n) => <button type="button" key={u} aria-label={`Photo ${n + 1}`} aria-pressed={u === photo} onClick={() => zone({ photo: u, area: null })}><img src={asset(u)} alt="" /></button>)}</div>}
        <label className="field range"><span>Taille</span><input type="range" min="3" max="100" step="0.5" disabled={!a} value={a?.w || 30} onChange={(e) => put({ w: Number(e.target.value) })} /></label><label className="field range"><span>Rotation <b>{a?.rot || 0}°</b></span><input type="range" min="-90" max="90" step="1" disabled={!a} value={a?.rot || 0} onChange={(e) => put({ rot: Number(e.target.value) })} /></label>
        <p>{fixed ? 'Cadre réglé par vous.' : 'Cadre placé automatiquement.'}</p>{fixed && <button type="button" className="btn small ghost" onClick={() => zone({ area: null })}>Revenir au placement automatique</button>}</div></div></div>;
}
