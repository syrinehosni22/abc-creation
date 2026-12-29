/** Point à montrer sur la carte, lu dans un lien Google Maps. Vide si le lien ne le donne pas : la carte utilise alors l'adresse. */
export function pointOf(url) {
  let u; try { u = new URL(url); } catch { return ''; }
  if (!/(^|\.)google\.[a-z.]{2,6}$/.test(u.hostname)) return '';
  const text = decodeURIComponent(u.pathname + u.search), at = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(text) || /@(-?\d+\.\d+),(-?\d+\.\d+)/.exec(text);
  if (at) return `${at[1]},${at[2]}`;
  return (u.searchParams.get('q') || u.searchParams.get('query') || /\/place\/([^/]+)/.exec(u.pathname)?.[1]?.replace(/\+/g, ' ') || '').slice(0, 300);
}
export async function mapQuery(link) {
  if (!link) return '';
  let url = link;
  try { // un lien court « maps.app.goo.gl » mène au vrai lien ; seuls ces deux sites sont interrogés
    for (let i = 0; i < 3 && /^https:\/\/(maps\.app\.goo\.gl|goo\.gl)\//.test(url); i++) { const r = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(6000) }); url = r.headers.get('location') || ''; }
    return decodeURIComponent(pointOf(url));
  } catch { return ''; }
}
