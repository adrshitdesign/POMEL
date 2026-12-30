// Partie de démo : quatre tours écrits d'avance, avec un coach. Rien n'est enregistré, aucune récompense.
import * as E from './engine.js';
const BAT = 'le-bat-final-v14', DEV = 'le-developpeur', LEAD = 'le-lead-dev', TICKET = 'ticket-freshdesk';

export function demoGame(cards, name) {
  const fill = E.autoDeck(cards, 'SSI/Dev', null, () => 0.5);
  const G = E.createGame({ cards, decks: [fill, fill.slice()], names: [name, 'Bot de démo'], seed: 7, first: 0 });
  const [me, bot] = G.p;
  me.hand = [BAT, DEV, TICKET]; me.deck = ['la-puff', 'le-stagiaire', 'le-developpeur', 'le-stagiaire', LEAD, 'ticket-plus-de-souris']; // on pioche par la fin
  bot.hand = ['tunnel', 'le-graphiste', 'le-graphiste', 'le-graphiste']; bot.moral = 6;
  bot.desk[0] = E.mkPerso(G, 'le-nouvel-arrivant', 1); bot.desk[2] = E.mkPerso(G, 'le-graphiste', 1);
  for (const p of bot.desk) if (p) p.sick = false;
  G.log = [{ t: 0, msg: 'Partie de démo.', kind: 'info' }];
  return G;
}
// Tour du bot n° n : il ne joue qu'un Tunnel, au troisième
export const demoBot = (G, n) => (n === 3 ? [{ type: 'play', hand: G.p[1].hand.indexOf('tunnel'), target: { side: 0, desk: 1 } }] : []).concat({ type: 'end' });

const play = (id, desk = null) => (G, a) => a.type === 'play' && G.p[0].hand[a.hand] === id && (desk === null || a.target?.desk === desk);
const end = (G, a) => a.type === 'end';
// hl : ce qu'on montre · ok : la seule action acceptée (absente = bouton « Suivant »)
export const STEPS = [
  { t: 'Le but du jeu', x: 'Chaque joueur a du <b>Moral</b> ❤️. Quand celui du bot tombe à 0, tu gagnes. Pour la démo, il n’en a que 6.', hl: '[data-moral="1"]' },
  { t: 'Ton Café', x: 'Jouer une carte coûte du <b>Café</b> ☕. Tu en as 1 au premier tour, puis 1 de plus à chaque tour, jusqu’à 5.', hl: '.cups' },
  { t: 'Pose un Personnage', x: 'Les cartes au contour doré sont jouables. Touche <b>Le BAT Final V14</b>, puis « Jouer ».', hl: `[data-hand][data-card="${BAT}"]`, ok: play(BAT) },
  { t: 'Il vient d’arriver', x: 'Il s’installe tout seul, si possible là où il n’y a personne en face. <b>Un Personnage n’attaque jamais le tour où il arrive</b> 💤.', hl: '[data-desk="0:1"]' },
  { t: 'Finis ton tour', x: 'Plus rien à jouer : appuie sur le bouton jaune. Ce sera au bot.', hl: '[data-endturn]', ok: end },
  { t: 'Aïe, −3 Moral', x: 'Ses deux Personnages n’avaient personne en face : ils ont touché <b>ton Moral</b>. Mets quelqu’un devant pour bloquer.', hl: '[data-moral="0"]' },
  { t: 'Bloque-le', x: 'Tu as 2 Cafés. Joue <b>Le Développeur</b> : il va se mettre en face d’un Personnage du bot.', hl: `[data-hand][data-card="${DEV}"]`, ok: play(DEV) },
  { t: 'Lis les flèches', x: 'Entre les bureaux, tout est annoncé : <b class="up">▲ en jaune, ce que tu vas faire</b>, <b class="down">▼ en rouge, ce que le bot prépare</b>.', hl: '.lanes' },
  { t: 'L’attaque est automatique', x: 'Tu ne choisis pas de cible. <b>À la fin de ton tour, chaque Personnage attaque tout seul le bureau d’en face</b>, ou le Moral s’il est vide. Vas-y, finis ton tour.', hl: '[data-endturn]', ok: end },
  { t: 'Bloque Le Graphiste', x: 'Ton Développeur a encaissé un coup : <b>les dégâts restent</b>. Joue le <b>Ticket Freshdesk</b>, puis touche <b>Le Graphiste</b> : un Tunnel 🚧 empêche d’attaquer.', hl: `[data-hand][data-card="${TICKET}"], .desk.target[data-desk="1:2"]`, ok: play(TICKET, 2) },
  { t: 'Fais-le évoluer', x: 'Tu as pioché <b>Le Lead Dev</b>, l’évolution du Développeur. Touche-le, puis « Évoluer » : tu ne paies que la différence, et il est soigné.', hl: `[data-hand][data-card="${LEAD}"]`, ok: (G, a) => a.type === 'evolve' },
  { t: 'À l’attaque', x: 'Regarde la première flèche : 3 de dégâts, Le Nouvel Arrivant n’y survivra pas. Finis ton tour.', hl: '[data-endturn]', ok: end },
  { t: 'À toi un Tunnel', x: 'Le bot a bloqué ton BAT. Touche-le, puis « Traiter » : ça coûte 2 Cafés et il pourra de nouveau attaquer.', hl: '[data-desk="0:1"]', ok: (G, a) => a.type === 'treat' },
  { t: 'Termine la partie', x: 'Tes deux flèches font 4 dégâts, et le bot a 4 Moral. Finis ton tour !', hl: '[data-endturn]', ok: end },
];
