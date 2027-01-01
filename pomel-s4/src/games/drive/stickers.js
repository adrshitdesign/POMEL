// Autocollants des portes et du capot, dessinés au canvas (dans un carré de côté 2 centré sur 0). Les quatre derniers se gagnent.
const disc = (g, r, c, x = 0, y = 0) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const word = (g, t, s, y, c, w = 1.6) => { g.fillStyle = c; g.font = `800 ${s * 100}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(0, y); g.scale(0.01, 0.01); g.fillText(t, 0, 0, w * 100); g.restore(); };
const label = (bg, fg, a, b) => (g) => { g.save(); g.rotate(-0.07); g.fillStyle = '#F4EFE6'; g.beginPath(); g.roundRect(-1, -0.56, 2, 1.12, 0.14); g.fill(); g.fillStyle = bg; g.beginPath(); g.roundRect(-0.94, -0.5, 1.88, 1, 0.1); g.fill(); if (b) { word(g, a, 0.36, -0.2, fg); word(g, b, 0.42, 0.22, fg); } else word(g, a, 0.66, 0.04, fg); g.restore(); };
const medal = (c, t, sub) => (g) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2, r = i % 2 ? 0.88 : 1; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); disc(g, 0.76, '#16171B'); disc(g, 0.7, c); word(g, t, 0.5, sub ? -0.1 : 0.04, '#16171B', 1.2); if (sub) word(g, sub, 0.2, 0.32, '#16171B', 1.1); };
export const STICKERS = {
  pomelo: (g) => { disc(g, 1, '#F2A93B'); disc(g, 0.88, '#F6E7CF'); g.fillStyle = '#FF6F7C'; for (let i = 0; i < 9; i++) { g.save(); g.rotate((i / 9) * Math.PI * 2); g.beginPath(); g.moveTo(0, -0.1); g.arc(0, 0, 0.78, -Math.PI / 2 - 0.29, -Math.PI / 2 + 0.29); g.closePath(); g.fill(); g.restore(); } },
  canard: (g) => { disc(g, 1, '#29B6E8'); disc(g, 0.5, '#FFD23F', -0.08, 0.3); g.fillStyle = '#FFD23F'; g.beginPath(); g.moveTo(-0.5, 0.2); g.lineTo(-0.82, -0.06); g.lineTo(-0.3, 0.5); g.fill(); disc(g, 0.36, '#FFD23F', 0.2, -0.28); g.fillStyle = '#FF7A22'; g.beginPath(); g.ellipse(0.6, -0.2, 0.2, 0.1, 0, 0, 7); g.fill(); disc(g, 0.07, '#16171B', 0.3, -0.38); },
  cafe: (g) => { disc(g, 1, '#5A3A26'); g.fillStyle = '#F4EFE6'; g.beginPath(); g.roundRect(-0.48, -0.16, 0.8, 0.72, 0.14); g.fill(); g.strokeStyle = '#F4EFE6'; g.lineWidth = 0.12; g.beginPath(); g.arc(0.36, 0.16, 0.2, -1.4, 1.4); g.stroke(); g.lineWidth = 0.08; for (const x of [-0.3, -0.08, 0.14]) { g.beginPath(); g.moveTo(x, -0.28); g.quadraticCurveTo(x + 0.12, -0.44, x, -0.56); g.quadraticCurveTo(x - 0.1, -0.66, x, -0.76); g.stroke(); } },
  chat: (g) => { g.fillStyle = '#16171B'; g.beginPath(); g.moveTo(-0.78, 0); g.lineTo(-0.72, -0.9); g.lineTo(-0.22, -0.56); g.lineTo(0.22, -0.56); g.lineTo(0.72, -0.9); g.lineTo(0.78, 0); g.fill(); g.beginPath(); g.ellipse(0, 0.14, 0.82, 0.72, 0, 0, 7); g.fill(); for (const s of [1, -1]) { g.fillStyle = '#8CFF9A'; g.beginPath(); g.ellipse(s * 0.34, 0, 0.17, 0.2, 0, 0, 7); g.fill(); g.fillStyle = '#16171B'; g.beginPath(); g.ellipse(s * 0.34, 0, 0.05, 0.17, 0, 0, 7); g.fill(); } g.fillStyle = '#FF8FB0'; g.beginPath(); g.moveTo(-0.09, 0.26); g.lineTo(0.09, 0.26); g.lineTo(0, 0.37); g.fill(); },
  cible: (g) => { ['#F4EFE6', '#E5383B', '#F4EFE6', '#E5383B'].forEach((c, i) => disc(g, 1 - i * 0.25, c)); },
  rtt: label('#1F8A63', '#F4F1E4', 'RTT'), reunion: label('#16171B', '#F5CF4A', 'DÉSOLÉ', 'RÉUNION'), lundi: label('#FF6F7C', '#3A0A12', 'JAMAIS', 'LE LUNDI'), turbo: label('#F5CF4A', '#16171B', 'TURBO', 'JUS'), bebe: label('#F5CF4A', '#16171B', 'STAGIAIRE', 'À BORD'),
  collection: medal('#7AA7FF', '5/5', 'GARAGE'), prepa: medal('#86D19A', 'PRO', 'PRÉPA'), champion: medal('#F5CF4A', 'N°1', 'ÉCURIE'), allstar: medal('#FF8FB0', 'S3', 'ALL STAR'),
};
export const STICKER_IDS = Object.keys(STICKERS);
export function drawSticker(g, id, x, y, r) { const f = STICKERS[id]; if (!f) return; g.save(); g.translate(x, y); g.scale(r, r); f(g); g.restore(); }
// Se gagnent, ne s'achètent pas : calculés avec ce que le jeu sait déjà du joueur
const EARNED = [
  ['car_k_s_collection', (me) => me.owned?.includes('car_m_jdm'), 'Aie toutes les voitures du garage'],
  ['car_k_s_prepa', (me) => me.owned?.includes('car_kit_3'), 'Achète le Kit Course'],
  ['car_k_s_champion', (me) => !!me.drive_champion, 'Gagne la semaine avec ton écurie'],
  ['car_k_s_allstar', (me) => me.owned?.includes('v_badge'), 'Réservé aux joueurs de la saison 3'],
];
export const earnedStickers = (me) => (me ? EARNED.filter(([, ok]) => ok(me)).map(([id]) => id) : []);
export const earnHint = (id) => EARNED.find((e) => e[0] === id)?.[2] || '';
