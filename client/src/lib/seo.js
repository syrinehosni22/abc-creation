import { useEffect } from 'react';
const tag = (sel, make) => document.head.querySelector(sel) || document.head.appendChild(make());
const meta = (key, name) => tag(`meta[${key}="${name}"]`, () => { const m = document.createElement('meta'); m.setAttribute(key, name); return m; });
/** Titre et description de la page affichée. Le serveur les écrit aussi dans la première réponse, pour Google. */
export function useSeo(title, description) {
  useEffect(() => {
    if (!title) return; document.title = title; meta('property', 'og:title').content = title;
    if (description) { meta('name', 'description').content = description; meta('property', 'og:description').content = description; }
  }, [title, description]);
}
