// Carte schématique du réseau (accueil + Conquête)
import { STATIONS, EDGES, LINES, TEAMS, STATION_BY_ID } from '../data/network.js';
import { esc } from './dom.js';

export function netMapSvg(stations = {}, { interactive = false, selected = null, labels = 'hubs', incident = null } = {}) {
  const edges = EDGES.map(([a, b, l]) => {
    const A = STATION_BY_ID[a], B = STATION_BY_ID[b];
    const hit = incident?.line === l && incident.kind !== 'calme';
    return `<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" stroke="${LINES[l].color}" stroke-width="7" stroke-linecap="round" ${hit ? 'stroke-dasharray="2 12" opacity=".75"' : ''}/>`;
  }).join('');
  const nodes = STATIONS.map((s) => {
    const st = stations[s.id] || {};
    const team = st.team ? TEAMS[st.team] : null;
    const r = s.hub ? 14 : s.terminus ? 11 : 8;
    const fill = team ? team.color : '#0D1712';
    const frozen = incident?.frozen === s.id;
    const showLabel = labels === 'all' || (labels === 'hubs' && (s.hub || s.terminus)) || selected === s.id;
    const [dx, dy, anchor] = s.label || [s.x > 860 ? -r - 6 : r + 6, -r - 4, s.x > 860 ? 'end' : 'start'];
    const lx = s.x + dx, ly = s.y + dy;
    const pips = st.strength && interactive ? Array.from({ length: st.strength }, (_, i) => `<circle cx="${s.x - (st.strength - 1) * 3.5 + i * 7}" cy="${s.y + r + 8}" r="2.4" fill="${team ? team.color : '#A3B4A8'}"/>`).join('') : '';
    const inner = `<circle class="cq-ring" cx="${s.x}" cy="${s.y}" r="${r}" fill="${fill}" stroke="${team ? '#0D1712' : '#F4EFE6'}" stroke-width="${team ? 3 : 2.5}"/>
      ${frozen ? `<circle cx="${s.x}" cy="${s.y}" r="${r + 7}" fill="none" stroke="#9DB6FF" stroke-width="2" stroke-dasharray="3 4"/>` : ''}
      ${pips}
      ${showLabel ? `<text class="cq-label ${s.hub ? 'hub' : ''}" x="${lx}" y="${ly}" text-anchor="${anchor}" dominant-baseline="middle">${esc(s.name.toUpperCase())}</text>` : ''}`;
    return interactive
      ? `<g class="cq-station ${selected === s.id ? 'sel' : ''}" tabindex="0" role="button" aria-label="${esc(s.name)}${team ? ', ' + esc(team.name) : ', neutre'}" data-action="pick" data-id="${s.id}">${inner}</g>`
      : `<g>${inner}</g>`;
  }).join('');
  return `<svg viewBox="0 0 1000 640" role="img" aria-label="Carte du réseau RER C et Transilien L, N, U, V autour de Versailles">${edges}${nodes}</svg>`;
}

export function lineLegend() {
  return `<div class="legend">${Object.values(LINES).map((l) => `<span><i style="background:${l.color}"></i>${esc(l.name)}</span>`).join('')}</div>`;
}
export function teamLegend() {
  return `<div class="legend">${Object.entries(TEAMS).map(([, t]) => `<span><i style="background:${t.color};width:12px;height:12px;border-radius:50%"></i>${esc(t.name)}</span>`).join('')}</div>`;
}
