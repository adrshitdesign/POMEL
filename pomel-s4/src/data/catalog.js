// ═══════════════════════════════════════════════════════════
// CATALOGUE SAISON 4 — partagé entre le front et le serveur démo.
// Le serveur Supabase a sa propre copie des prix (supabase/schema.sql)
// pour que le navigateur ne puisse pas les modifier.
// ═══════════════════════════════════════════════════════════

export const ROULETTE_PRIZES = [
  { amount: 50, w: 1 }, { amount: 250, w: 3 }, { amount: 500, w: 6 },
  { amount: 1000, w: 10 }, { amount: 1500, w: 10 }, { amount: 2000, w: 8 },
  { amount: 2500, w: 52 }, { amount: 3500, w: 8 }, { amount: 5000, w: 2 },
];
export const ROULETTE_OPEN = { h: 9, m: 15 };
export const STREAK_REWARDS = [1000, 1000, 1000, 1000, 2500];
export const GIFT_MAX = 1000;

// Couleurs de pseudo (classes CSS .name-*)
export const NAME_STYLES = {
  zest: { label: 'Zeste', css: 'name-zest' },
  flesh: { label: 'Chair', css: 'name-flesh' },
  leaf: { label: 'Pousse', css: 'name-leaf' },
  sky: { label: 'Ciel', css: 'name-sky' },
  albedo: { label: 'Albédo', css: 'name-albedo' },
  peel: { label: 'Écorce animée', css: 'name-peel' },
  juice: { label: 'Jus pressé', css: 'name-juice' },
  neon: { label: 'Néon de quai', css: 'name-neon' },
  glitch: { label: 'Écran SNCF', css: 'name-glitch' },
  spark: { label: 'Zeste pétillant', css: 'name-spark' },
  prism: { label: 'Prisme', css: 'name-prism' },
  inferno: { label: 'Pressé à chaud', css: 'name-inferno' },
};

// Bannières de carte de profil (classes .banner-*)
export const BANNERS = {
  zest: 'banner-zest', flesh: 'banner-flesh', leaf: 'banner-leaf', night: 'banner-night', albedo: 'banner-albedo',
  segments: 'banner-segments', rails: 'banner-rails', grid: 'banner-grid', dots: 'banner-dots',
  pulp: 'banner-pulp', aurora: 'banner-aurora', storm: 'banner-storm', orchard: 'banner-orchard', allstar: 'banner-allstar',
  tide: 'banner-tide', confetti: 'banner-confetti', snowfall: 'banner-snowfall', petals: 'banner-petals', sunrays: 'banner-sunrays', leaves: 'banner-leaves',
};

// Cadres d'avatar animés (nouvel emplacement « cadre »)
export const FRAMES = {
  orbit: 'frame-orbit', pulse: 'frame-pulse', prism: 'frame-prism', rails: 'frame-rails', glow: 'frame-glow', leaves: 'frame-leaves',
  frost: 'frame-frost', bloom: 'frame-bloom', sun: 'frame-sun', autumn: 'frame-autumn',
};
// Battle Pass thématique : chaque mois a son titre, chaque saison sa bannière et son cadre animés
export const BP_THEMES = [
  { id: 'hiver', name: 'Hiver Agrume', accent: '#9DB6FF', tag: 'Des pomelos sous la neige', banner: 'snowfall', frame: 'frost' },
  { id: 'printemps', name: 'Printemps Pépin', accent: '#86D19A', tag: 'Tout repousse, même les retards', banner: 'petals', frame: 'bloom' },
  { id: 'ete', name: 'Été Pulpe', accent: '#F5CF4A', tag: 'Terrasse, glaçons et pulpe', banner: 'sunrays', frame: 'sun' },
  { id: 'automne', name: 'Automne Zeste', accent: '#FF9F43', tag: 'Les feuilles tombent, les scores aussi', banner: 'leaves', frame: 'autumn' },
];
export const BP_MONTH_TITLES = ['Résolution tenue', 'Crêpe retournée', 'Giboulée de mars', 'Poisson d’avril', 'Muguet du quai', 'Pique-nique', 'Feu d’artifice', 'Congés payés', 'Rentrée des classes', 'Brume d’octobre', 'Novembre sous la pluie', 'Guirlande de décembre'];
export const BP_THEME_STEPS = [5, 10, 20];
export const bpThemeFor = (d = new Date()) => { const m = d.getMonth(); return { ...BP_THEMES[m === 11 || m < 2 ? 0 : m < 5 ? 1 : m < 8 ? 2 : 3], month: m, title: BP_MONTH_TITLES[m] }; };
// Badges : une icône du set maison + une couleur
export const BADGES = {
  seed: { icon: 'sprout', color: '#86D19A' }, flame: { icon: 'flame', color: '#FF7C86' }, star: { icon: 'star', color: '#F5CF4A' },
  train: { icon: 'train', color: '#F5CF4A' }, career: { icon: 'career', color: '#9DB6FF' }, snake: { icon: 'snake', color: '#86D19A' },
  blocks: { icon: 'blocks', color: '#9DB6FF' }, g2048: { icon: 'grid2048', color: '#F5CF4A' }, pokepom: { icon: 'pokepom', color: '#FF7C86' },
  bird: { icon: 'bird', color: '#F6EBD3' }, sword: { icon: 'sword', color: '#FF7C86' }, coin: { icon: 'coin', color: '#F5CF4A' },
  shades: { icon: 'shades', color: '#F4EFE6' }, gavel: { icon: 'gavel', color: '#F5CF4A' }, target: { icon: 'target', color: '#FF7C86' },
  veteran: { icon: 'group', color: '#F6EBD3' },
};

// type: title | name | banner | badge
export const SHOP = [
  // ── Titres ──
  { id: 't_rerc', type: 'title', name: 'Usager du RER C', price: 2500 },
  { id: 't_trafic', type: 'title', name: 'Trafic perturbé', price: 5000 },
  { id: 't_chantiers', type: 'title', name: 'Roi de Chantiers', price: 15000 },
  { id: 't_pepin', type: 'title', name: 'Petit pépin', price: 2500 },
  { id: 't_zeste', type: 'title', name: 'Un zeste de génie', price: 10000 },
  { id: 't_presse', type: 'title', name: 'Pressé à froid', price: 15000 },
  { id: 't_bat', type: 'title', name: 'BAT validé', price: 20000 },
  { id: 't_coquille', type: 'title', name: 'Chasseur de coquilles', price: 20000 },
  { id: 't_expresso', type: 'title', name: 'Habitué de l’Expresso', price: 8000 },
  { id: 't_ristretto', type: 'title', name: 'Réunion en Ristretto', price: 8000 },
  { id: 't_boss', type: 'title', name: 'Boss des jeux', price: 30000 },
  { id: 't_s4', type: 'title', name: 'Pionnier de la Saison 4', price: 50000 },
  { id: 't_legende', type: 'title', name: 'Légende du quai', price: 250000 },
  { id: 't_toujours', type: 'title', name: 'Encore et toujours là', price: 1000000 },
  // ── Couleurs et effets de pseudo ──
  { id: 'n_zest', type: 'name', style: 'zest', name: 'Pseudo Zeste', price: 2000 },
  { id: 'n_flesh', type: 'name', style: 'flesh', name: 'Pseudo Chair', price: 2000 },
  { id: 'n_leaf', type: 'name', style: 'leaf', name: 'Pseudo Pousse', price: 2000 },
  { id: 'n_sky', type: 'name', style: 'sky', name: 'Pseudo Ciel', price: 2000 },
  { id: 'n_albedo', type: 'name', style: 'albedo', name: 'Pseudo Albédo', price: 2000 },
  { id: 'n_peel', type: 'name', style: 'peel', name: 'Écorce animée', price: 35000, desc: 'Dégradé zeste qui ondule' },
  { id: 'n_juice', type: 'name', style: 'juice', name: 'Jus pressé', price: 50000, desc: 'Ton pseudo goutte de jus rose' },
  { id: 'n_neon', type: 'name', style: 'neon', name: 'Néon de quai', price: 50000, desc: 'Comme un panneau d’affichage de gare' },
  { id: 'n_glitch', type: 'name', style: 'glitch', name: 'Écran SNCF', price: 50000, desc: 'Ton pseudo bugue comme l’afficheur' },
  { id: 'n_spark', type: 'name', style: 'spark', name: 'Zeste pétillant', price: 75000, desc: 'Des éclats de zeste autour du pseudo' },
  // ── Bannières ──
  { id: 'b_zest', type: 'banner', banner: 'zest', name: 'Bannière Zeste', price: 5000 },
  { id: 'b_flesh', type: 'banner', banner: 'flesh', name: 'Bannière Chair', price: 5000 },
  { id: 'b_leaf', type: 'banner', banner: 'leaf', name: 'Bannière Feuille', price: 5000 },
  { id: 'b_albedo', type: 'banner', banner: 'albedo', name: 'Bannière Albédo', price: 5000 },
  { id: 'b_segments', type: 'banner', banner: 'segments', name: 'Motif Quartiers', price: 25000 },
  { id: 'b_rails', type: 'banner', banner: 'rails', name: 'Motif Rails', price: 25000 },
  { id: 'b_grid', type: 'banner', banner: 'grid', name: 'Motif Grille de mise en page', price: 25000 },
  { id: 'b_dots', type: 'banner', banner: 'dots', name: 'Motif Trame', price: 25000 },
  { id: 'b_pulp', type: 'banner', banner: 'pulp', name: 'Effet Pulpe', price: 75000, desc: 'Des vésicules qui flottent' },
  { id: 'b_aurora', type: 'banner', banner: 'aurora', name: 'Effet Aurore', price: 75000 },
  { id: 'b_storm', type: 'banner', banner: 'storm', name: 'Effet Orage sur les voies', price: 100000 },
  { id: 'b_tide', type: 'banner', banner: 'tide', name: 'Effet Marée', price: 90000, desc: 'Des vagues de pulpe qui passent' },
  { id: 'b_confetti', type: 'banner', banner: 'confetti', name: 'Effet Confettis', price: 120000, desc: 'C’est tous les jours la fête' },
  // ── Cadres d'avatar animés ──
  { id: 'f_pulse', type: 'frame', frame: 'pulse', name: 'Cadre Battement', price: 20000, desc: 'Un anneau qui respire' },
  { id: 'f_rails', type: 'frame', frame: 'rails', name: 'Cadre Rails', price: 30000, desc: 'Les traverses défilent autour de toi' },
  { id: 'f_leaves', type: 'frame', frame: 'leaves', name: 'Cadre Feuilles', price: 45000, desc: 'Des feuilles de pomelier qui tournent' },
  { id: 'f_orbit', type: 'frame', frame: 'orbit', name: 'Cadre Orbite', price: 60000, desc: 'Deux pépins en orbite' },
  { id: 'f_glow', type: 'frame', frame: 'glow', name: 'Cadre Néon', price: 90000, desc: 'Un néon de quai qui grésille' },
  { id: 'f_prism', type: 'frame', frame: 'prism', name: 'Cadre Prisme', price: 150000, desc: 'Toutes les couleurs, en rotation' },
  // ── Battle Pass thématique (cachés) : un titre par mois, une bannière et un cadre par saison ──
  ...BP_MONTH_TITLES.map((name, m) => ({ id: `bpm_t${String(m + 1).padStart(2, '0')}`, type: 'title', name, price: 0, hidden: true })),
  ...BP_THEMES.flatMap((t) => [
    { id: `bpm_${t.id}_b`, type: 'banner', banner: t.banner, name: `Bannière ${t.name}`, price: 0, hidden: true },
    { id: `bpm_${t.id}_f`, type: 'frame', frame: t.frame, name: `Cadre ${t.name}`, price: 0, hidden: true },
  ]),
  // ── Badges ──
  { id: 'g_seed', type: 'badge', badge: 'seed', name: 'Badge Pépin', price: 1000 },
  { id: 'g_flame', type: 'badge', badge: 'flame', name: 'Badge Flamme', price: 2500 },
  { id: 'g_train', type: 'badge', badge: 'train', name: 'Badge Navigo', price: 5000 },
  { id: 'g_coin', type: 'badge', badge: 'coin', name: 'Badge Pomels', price: 10000 },
  { id: 'g_snake', type: 'badge', badge: 'snake', name: 'Badge Serpent', price: 10000 },
  { id: 'g_blocks', type: 'badge', badge: 'blocks', name: 'Badge Tetris', price: 10000 },
  { id: 'g_2048', type: 'badge', badge: 'g2048', name: 'Badge 2048', price: 10000 },
  { id: 'g_pokepom', type: 'badge', badge: 'pokepom', name: 'Badge PokePom', price: 10000 },
  { id: 'g_bird', type: 'badge', badge: 'bird', name: 'Badge Flappy', price: 10000 },
  { id: 'g_career', type: 'badge', badge: 'career', name: 'Badge Carrière', price: 10000 },
  { id: 'g_shades', type: 'badge', badge: 'shades', name: 'Badge Marché Noir', price: 15000 },
  // ── Battle Pass (cachés, gagnés par palier) ──
  ...Array.from({ length: 20 }, (_, i) => {
    const names = ['Apprenti', 'Recrue', 'Disciple', 'Guerrier', 'Combattant', 'Vétéran', 'Aventurier', 'Chasseur', 'Chevalier', 'Champion',
      'Élite', 'Virtuose', 'Maître', 'Seigneur', 'Héros', 'Titan', 'Légende', 'Mythique', 'Immortel', 'Grand Maître'];
    return { id: `bp_t${(i + 1) * 5}`, type: 'title', name: `${names[i]} Agrume`, price: 0, hidden: true, bp: (i + 1) * 5 };
  }),
  { id: 'bp_e10', type: 'name', style: 'spark', name: 'Étincelle (BP)', price: 0, hidden: true, bp: 10 },
  { id: 'bp_e20', type: 'banner', banner: 'pulp', name: 'Pulpe (BP)', price: 0, hidden: true, bp: 20 },
  { id: 'bp_e30', type: 'name', style: 'juice', name: 'Jus (BP)', price: 0, hidden: true, bp: 30 },
  { id: 'bp_e40', type: 'name', style: 'neon', name: 'Néon (BP)', price: 0, hidden: true, bp: 40 },
  { id: 'bp_e50', type: 'banner', banner: 'aurora', name: 'Aurore (BP)', price: 0, hidden: true, bp: 50 },
  { id: 'bp_e60', type: 'name', style: 'prism', name: 'Prisme (BP)', price: 0, hidden: true, bp: 60 },
  { id: 'bp_e70', type: 'banner', banner: 'orchard', name: 'Verger (BP)', price: 0, hidden: true, bp: 70 },
  { id: 'bp_e80', type: 'name', style: 'inferno', name: 'Pressé à chaud (BP)', price: 0, hidden: true, bp: 80 },
  { id: 'bp_e90', type: 'banner', banner: 'storm', name: 'Orage (BP)', price: 0, hidden: true, bp: 90 },
  { id: 'bp_e100', type: 'banner', banner: 'allstar', name: 'Grand Verger (BP)', price: 0, hidden: true, bp: 100 },
  // ── Vétérans (liaison S3) ──
  { id: 'v_s1', type: 'title', name: 'Survivant de la Saison 1', price: 0, hidden: true },
  { id: 'v_s2', type: 'title', name: 'Guerrier de la Saison 2', price: 0, hidden: true },
  { id: 'v_s3', type: 'title', name: 'Vétéran All Star', price: 0, hidden: true },
  { id: 'v_badge', type: 'badge', badge: 'veteran', name: 'Badge Vétéran', price: 0, hidden: true },
  { id: 'v_s3_top10', type: 'title', name: 'Top 10 All Star', price: 0, hidden: true },
  { id: 'v_s3_podium', type: 'title', name: 'Podium All Star', price: 0, hidden: true },
  { id: 'v_s3_champion', type: 'title', name: 'Champion·ne All Star', price: 0, hidden: true },
];
// Titres vétérans selon le classement S3 (rang max → titres)
export const S3_RANK_TITLES = [[1, 'v_s3_champion'], [3, 'v_s3_podium'], [10, 'v_s3_top10']];
export const s3TitlesFor = (rank) => S3_RANK_TITLES.filter(([max]) => rank >= 1 && rank <= max).map(([, id]) => id);
export const SHOP_BY_ID = Object.fromEntries(SHOP.map((i) => [i.id, i]));

// Boutique de groupe
export const GROUP_SHOP = [
  { id: 'gb_zest', cat: 'banner', banner: 'zest', name: 'Bannière Zeste', price: 2500 },
  { id: 'gb_flesh', cat: 'banner', banner: 'flesh', name: 'Bannière Chair', price: 2500 },
  { id: 'gb_leaf', cat: 'banner', banner: 'leaf', name: 'Bannière Feuille', price: 2500 },
  { id: 'gb_segments', cat: 'banner', banner: 'segments', name: 'Motif Quartiers', price: 5000 },
  { id: 'gb_rails', cat: 'banner', banner: 'rails', name: 'Motif Rails', price: 5000 },
  { id: 'gb_aurora', cat: 'banner', banner: 'aurora', name: 'Effet Aurore', price: 5000 },
  { id: 'gb_storm', cat: 'banner', banner: 'storm', name: 'Effet Orage', price: 5000 },
  { id: 'gi_flame', cat: 'badge', badge: 'flame', name: 'Emblème Flamme', price: 1000 },
  { id: 'gi_star', cat: 'badge', badge: 'star', name: 'Emblème Étoile', price: 1000 },
  { id: 'gi_sword', cat: 'badge', badge: 'sword', name: 'Emblème Épée', price: 1000 },
  { id: 'gi_train', cat: 'badge', badge: 'train', name: 'Emblème Train', price: 1000 },
  { id: 'gi_target', cat: 'badge', badge: 'target', name: 'Emblème Cible', price: 1000 },
  { id: 'gn_zest', cat: 'name', style: 'zest', name: 'Nom Zeste', price: 5000 },
  { id: 'gn_flesh', cat: 'name', style: 'flesh', name: 'Nom Chair', price: 5000 },
  { id: 'gn_peel', cat: 'name', style: 'peel', name: 'Nom Écorce animée', price: 5000 },
];
export const GROUP_SHOP_BY_ID = Object.fromEntries(GROUP_SHOP.map((i) => [i.id, i]));

// ── Jeux à score ──
// reward(score) = Pomels gagnés pour une partie. cap = plafond Pomels/jour par jeu.
export const GAMES = {
  snake: { name: 'Serpent', icon: 'snake', unit: 'fruits', perPoint: 5, cap: 5000 },
  rer: { name: 'RER Runner', icon: 'train', unit: 'points', perPoint: 2, cap: 5000 },
  flappy: { name: 'Flappy Pomel', icon: 'bird', unit: 'quais', perPoint: 3, cap: 5000 },
  tetris: { name: 'Tetris', icon: 'blocks', unit: 'lignes', perPoint: 12, cap: 5000 },
  g2048: { name: '2048', icon: 'grid2048', unit: 'points', perPoint: 0.05, cap: 5000 },
};
export const WEEKLY_PRIZES = [2000, 1500, 1000];
export const WEEKLY_CONSOLATION = 500;
export const gameReward = (game, score) => Math.max(0, Math.floor((GAMES[game]?.perPoint || 0) * score));

// Battle Pass : défi du jour sur un jeu à score. Seuil progressif.
export const BP_GAMES = ['snake', 'tetris', 'g2048', 'flappy', 'rer'];
export function bpThreshold(game, palier) {
  const p = Math.max(1, palier);
  switch (game) {
    case 'snake': return 8 + Math.round(p * 0.55);
    case 'tetris': return 3 + Math.round(p * 0.35);
    case 'g2048': return 800 + p * 160;
    case 'flappy': return 4 + Math.round(p * 0.4);
    case 'rer': return 15 + Math.round(p * 0.8);
    default: return 10;
  }
}
export const BP_REWARD = 1000;
export const BP_REROLL_COST = 500;

// Paliers de cadeau : liaison S3
export const S3_LINK_REWARD = 5000;

export const PFC_HANDS = ['pierre', 'feuille', 'ciseaux'];
export const PFC_WINS = { pierre: 'ciseaux', feuille: 'pierre', ciseaux: 'feuille' };
export const PFC_REWARD = 500;

export const QUETE_MAX = 5000;
export const MISSION_MAX = 5000;
export const BET_ODDS = { min: 1.2, max: 3 };
