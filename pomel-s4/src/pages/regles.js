import { icon } from '../lib/icons.js';
import { nf } from '../lib/fmt.js';
import { ROULETTE_PRIZES, STREAK_REWARDS, GAMES, WEEKLY_PRIZES, WEEKLY_CONSOLATION, BP_REWARD, BP_REROLL_COST, QUETE_MAX, MISSION_MAX, PFC_REWARD } from '../data/catalog.js';
import { ACTIONS_PER_DAY } from '../data/network.js';
import { isOpen } from '../lib/features.js';

const NEEDS = { star: 'battlepass', career: 'carriere', train: 'conquete', sword: 'quetes', target: 'quetes', dice: 'paris', rock: 'pfc', sprout: 'verger', gavel: 'hotel', shades: 'marche_noir', group: 'groupes' };

const S = [
  ['roulette', 'Roulette', `Un tirage par jour à partir de 9h15 (heure de Paris). Gains de ${nf(ROULETTE_PRIZES[0].amount)} à ${nf(ROULETTE_PRIZES.at(-1).amount)} Pomels. Le tirage est fait par le serveur.`],
  ['flame', 'Série quotidienne', `Valide ta série chaque jour : ${STREAK_REWARDS.map(nf).join(' · ')} Pomels sur un cycle de 5 jours. Un jour sauté et le cycle repart de zéro.`],
  ['gift', 'Cadeau surprise', 'Une fois par jour, offre de 1 à 1 000 Pomels (payés par le système) à la personne de ton choix.'],
  ['star', 'Battle Pass', `100 paliers, un par jour maximum. Un défi tiré au hasard sur un jeu à score, validé automatiquement à la fin de ta partie. +${nf(BP_REWARD)} Pomels par palier, un titre tous les 5, un effet tous les 10. Changer de défi coûte ${nf(BP_REROLL_COST)} Pomels.`],
  ['games', 'Jeux à score', `${Object.values(GAMES).map((g) => g.name).join(', ')}. Les gains sont plafonnés à ${nf(GAMES.snake.cap)} Pomels par jeu et par jour. Chaque lundi, les classements hebdo paient ${WEEKLY_PRIZES.map(nf).join(', ')} Pomels aux trois premiers et ${nf(WEEKLY_CONSOLATION)} aux autres participants.`],
  ['career', 'Carrière du jour', 'Une évaluation annuelle par jour, avec la même graine pour tout le monde : mêmes événements, mêmes retards. Le score combine ta note, ton ancienneté, ton échelon, la difficulté du service et ta fin de carrière. Une seule partie classée par jour, le mode libre est illimité.'],
  ['train', 'Conquête du réseau', `Quatre équipes, ${ACTIONS_PER_DAY} actions par jour. Renforce les gares de ton équipe ou rachète une gare voisine. Chaque jour, une perturbation touche une ligne (grève, travaux, colis suspect, panne). Chaque gare tenue rapporte un point par jour à ton équipe.`],
  ['target', 'Missions', `Une nouvelle mission par jour, pour tout le monde ou pour quelqu’un de précis (jusqu’à ${nf(MISSION_MAX)} Pomels payés par le système). Pas besoin d’accepter : on clique « C’est fait », tu valides. Récompense complète pour la personne, la moitié en bonus pour toi.`],
  ['dice', 'Paris', 'Pari à deux choix, cotes entre 1,20 et 3,00. Gains versés par le système, 20 % du pot pour le créateur. Remboursé si personne n’a le bon choix ou si le pari expire (3 jours).'],
  ['rock', 'Pierre-Feuille-Ciseaux', `Une seule partie par jour, que tu lances le défi ou que tu y répondes. Elle rapporte ${PFC_REWARD} Pomels si tu gagnes, 200 si égalité, 100 sinon. Un défi annulé avant la réponse ne compte pas.`],
  ['sprout', 'Le Verger', 'Clique pour récolter des pépins, achète des améliorations, échange 100 pépins contre 1 Pomel ou plante un arbre (10 000 pépins). Classement hebdo des planteurs.'],
  ['gavel', 'Hôtel des Ventes', 'Un titre inventé par jour, en vente 24 h. Chaque achat te rapporte son prix.'],
  ['bag', 'Monop’', 'La boutique : chaque jour, 3 objets en vitrine à -25 % et un colis mystère (un objet au hasard que tu n’as pas : pour ton profil, ou pour ta voiture quand le garage de Pomel Drive est ouvert). Les objets ont une rareté : commun, rare, épique, légendaire.'],
  ['shades', 'Marché Noir', 'Revends tes titres. L’acheteur fait une demande, ses Pomels sont bloqués jusqu’à ta réponse.'],
  ['group', 'Groupes', '5 membres max. Score hebdo : places des membres dans les classements des jeux (10, 7, 5 puis 2 points) et duels PFC gagnés (3 points). Cagnotte commune pour la boutique de groupe.'],
  ['lock', 'Anti-triche', 'Tous les gains passent par le serveur, avec des plafonds. Le navigateur ne peut pas modifier ton solde.'],
];

export default {
  mount(el) {
    el.innerHTML = `<div class="page">
      <div class="page-head"><span class="eyebrow">Règles du jeu</span><h1 class="h1">Comment on gagne<br><b>des Pomels.</b></h1></div>
      <div class="grid" style="--min:320px">${[...S.filter(([ic]) => !NEEDS[ic] || isOpen(NEEDS[ic])), ...(S.some(([ic]) => NEEDS[ic] && !isOpen(NEEDS[ic])) ? [['map', 'Et la suite ?', 'D’autres règles arriveront avec les nouveautés de la saison. On ne t’en dit pas plus.']] : [])].map(([ic, t, d]) => `<article class="card"><span class="icon-tile">${icon(ic)}</span><h2 class="card-title"><b>${t}</b></h2><p class="muted">${d}</p></article>`).join('')}</div>
    </div>`;
  },
};
