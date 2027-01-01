// Pilotes du jeu, pour compléter la grille : des habitués du bureau
export const BOTS = [
  { n: 'Mise à jour Pomdoc', c: 'compacte', p: '#2456C8', d: { motif: 'virgule', c2: '#F4EFE6', num: 99, jantes: '#16181C' }, x: { roues: 'turbine', antenne: 'badge', plaque: 'MAJ 99', trainee: 'confettis', stk: [['ctrlz', 0.5, 0.42, -0.14, 1, 0, 0, 0.55, 0, 1], ['bebe', 0.2, 0.62, -0.5, 0, 0, -1, 0.34, 0, 0]], traces: 'surligneur' } },
  { n: 'Réunion de 14 h', c: 'familiale', p: '#5B6470', d: { motif: 'bandes', c2: '#F5CF4A', num: 14 }, x: { kit: { toit: 'tasse', bas: 'sport' }, plaque: '14H00', klaxon: 'telephone', trainee: 'postit', stk: [['reunion', 0.5, 0.42, -0.14, 1, 0, 0, 0.62, 0, 1], ['cafe', 0.2, 0.62, -0.5, 0, 0, -1, 0.34, 0, 0]] } },
  { n: 'Le Tupperware', c: 'citadine', p: '#1FA37A', d: { motif: 'damier', c2: '#F4EFE6', num: 12 }, x: { kit: { toit: 'coffre', avant: 'buffle', fini: 'accent' }, hauteur: 'haut', plaque: 'MIDI', trainee: 'pepins', stk: [['rtt', 0.5, 0.42, -0.14, 1, 0, 0, 0.55, 0, 1], ['pomelo', 0.2, 0.62, -0.5, 0, 0, -1, 0.34, 0, 0]], traces: 'tranches' } },
  { n: 'Badge Oublié', c: 'jdm', p: '#16171B', d: { motif: 'eclair', c2: '#FF5A6A', num: 0, jantes: '#F5CF4A' }, x: { kit: { aileron: 'canard', avant: 'course' }, hauteur: 'bas', antenne: 'badge', vitres: '#15171A', plaque: 'OUBLIE', stk: [['mail', 0.5, 0.42, -0.14, 1, 0, 0, 0.6, 0, 1], ['chat', 0.2, 0.62, -0.5, 0, 0, -1, 0.34, 0, 0]], traces: 'neon' } },
  { n: 'Open Space', c: 'limousine', p: '#2E4A7D', d: { motif: 'bandes', c2: '#29D8FF', num: 33 }, x: { kit: { toit: 'plante' }, roues: 'pleines', plaque: 'OPEN', trainee: 'petales', stk: [['openspace', 0.5, 0.42, -0.14, 1, 0, 0, 0.55, 0, 1]] } },
  { n: 'Télétravail', c: 'compacte', p: '#E8762C', d: { motif: 'flammes', c2: '#F5CF4A', num: 35, jantes: '#16181C' }, x: { kit: { toit: 'canard' }, roues: 'batons', plaque: 'MAISON', klaxon: 'canard', stk: [['canard', 0.5, 0.42, -0.14, 1, 0, 0, 0.6, 0, 1], ['lundi', 0.2, 0.62, -0.5, 0, 0, -1, 0.34, 0, 0]], traces: 'pattes' } },
  { n: 'Trafic Perturbé', c: 'familiale', p: '#8E2333', d: { motif: 'eclair', c2: '#F4EFE6', num: 13 }, x: { kit: { toit: 'cone', arriere: 'casseroles' }, plaque: 'RETARD', phares: '#FFD21F', trainee: 'confettis', stk: [['lundi', 0.5, 0.42, -0.14, 1, 0, 0, 0.55, 0, 1], ['cible', 0.2, 0.62, -0.5, 0, 0, -1, 0.34, 0, 0]] } },
  { n: 'La Direction', c: 'limousine', p: '#101216', d: { motif: 'bandes', c2: '#C9A227', num: 1, jantes: '#C9A227' }, x: { kit: { toit: 'couronne' }, finition: 'nacre', vitres: '#15171A', plaque: 'PDG', victoire: 'paperasse', trainee: 'feuilles', stk: [['champion', 0.5, 0.42, -0.14, 1, 0, 0, 0.5, 0, 1]] } },
  { n: 'Le Câble HDMI', c: 'jdm', p: '#4B2E83', d: { motif: 'virgule', c2: '#4FE08A', num: 4, jantes: '#F1EEE6' }, x: { kit: { aileron: 'gt', bas: 'bicolore' }, roues: 'rayons', plaque: 'HDMI 2', phares: '#4CFF8A', stk: [['agrafeuse', 0.5, 0.42, -0.14, 1, 0, 0, 0.6, 0, 1], ['turbo', 0, 0.62, -0.5, 0, 0, -1, 0.42, 0, 0]], traces: 'piano' } },
];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Grille de départ, décidée par le meneur : les joueurs partent derrière, les pilotes du jeu tournent autour du niveau des joueurs
// even : Course aux Pomelos, toutes les voitures se valent, les records personnels ne comptent pas
export function makeGrid(humans, size, medals, even = 0) {
  const M = Object.fromEntries(medals), recs = humans.map((h) => h.look.b).filter(Boolean).sort((a, b) => a - b);
  const ref = even ? M.argent * even : Math.max(M.or * 0.97, Math.min(M.bronze * 1.08, recs.length ? recs[recs.length >> 1] : M.argent * 1.03)), n = size - humans.length;
  const bots = shuffle(BOTS.map((_, i) => i)).slice(0, n), slots = shuffle(bots.map((_, i) => i));
  return [
    ...bots.map((i, k) => ({ u: `bot${i}`, slot: slots[k], time: Math.round(ref * (n > 1 ? 0.97 + 0.11 * (k / (n - 1)) : 1.01) * 100) / 100 })),
    ...shuffle([...humans]).map((h, k) => ({ u: h.u, slot: n + k, look: h.look })),
  ];
}
