// La guerre des écuries : règles des points. Sans dépendance : la page, la version locale et les tests s'en servent.
// Mêmes règles en SQL : _ecurie_pts, _ecurie_table, _ecurie_rank.
export const ECURIE_MODES = [{ id: 'drivedrift', name: 'Drift', route: 'pomel-drive-drift', full: 40000, unit: 'points' },
  { id: 'drivechase', name: 'Poursuite', route: 'pomel-drive-poursuite', full: 15000, unit: 'points' },
  { id: 'drivecourse', name: 'Course en direct', route: 'pomel-drive-course', full: 9000, unit: 'points' },
  { id: 'drivepomelo', name: 'Course aux Pomelos', route: 'pomel-drive-pomelos', full: 8000, unit: 'points' }]; // montrée une fois la nouveauté « drive_pomelos » ouverte
export const PRIZE = 10000, KEEP = 3; // prime en cagnotte ; résultats par pilote et pilotes par écurie qui comptent
export const ecuriePts = (mode, score) => { const m = ECURIE_MODES.find((x) => x.id === mode); return !m || !(score > 0) ? 0 : Math.max(1, Math.min(100, Math.round((score * 100) / m.full))); };
// runs : { group_id, user_id, mode, pts, at } d'une semaine → une ligne par pilote et par mode, avec « compte pour l'écurie »
export function tableOf(runs) {
  const by = new Map();
  for (const r of [...runs].sort((a, b) => b.pts - a.pts)) {
    const k = `${r.group_id}|${r.mode}|${r.user_id}`, x = by.get(k) || { group_id: r.group_id, mode: r.mode, user_id: r.user_id, pts: 0, n: 0, at: '' };
    if (x.n < KEEP) { x.pts += r.pts; x.n++; if (r.at > x.at) x.at = r.at; }
    by.set(k, x);
  }
  const L = [...by.values()].sort((a, b) => b.pts - a.pts || (a.at < b.at ? -1 : 1)), seen = {};
  for (const x of L) { const k = `${x.group_id}|${x.mode}`; seen[k] = (seen[k] || 0) + 1; x.counted = seen[k] <= KEEP; }
  return L;
}
export function rankOf(table) {
  const g = {};
  for (const x of table) { const e = (g[x.group_id] ||= { id: x.group_id, pts: 0, P: new Set(), at: '' }); if (x.counted) e.pts += x.pts; e.P.add(x.user_id); if (x.at > e.at) e.at = x.at; }
  return Object.values(g).map(({ P, ...e }) => ({ ...e, pilots: P.size })).sort((a, b) => b.pts - a.pts || (a.at < b.at ? -1 : 1));
}

export const ACCENTS = ['#F4EFE6', '#16171B', '#F5CF4A', '#FF5A6A', '#FF8A3C', '#4FE08A', '#29D8FF', '#8B5CF6'];
export const TEAM_STYLES = [['diagonale', 'Diagonale'], ['bandes', 'Bandes'], ['damier', 'Damier']];
// Couleurs d'une écurie qui n'en a pas encore choisi : toujours les mêmes, tirées de son nom
export function teamColors(g) {
  if (g?.livery) return g.livery;
  let h = 7; for (const c of String(g?.name || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const P = [['#1C2340', '#F5CF4A'], ['#7A1F33', '#F4EFE6'], ['#12402E', '#FF8A3C'], ['#2A1B52', '#29D8FF'], ['#F4EFE6', '#FF5A6A'], ['#101317', '#4FE08A']];
  const [c1, c2] = P[h % P.length]; return { c1, c2, motif: TEAM_STYLES[(h >> 4) % 3][0] };
}
