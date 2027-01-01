// ═══════════════════════════════════════════════════════════
// CATALOGUE SAISON 4 — partagé entre le front et le serveur démo.
// Le serveur Supabase a sa propre copie des prix (supabase/schema.sql)
// pour que le navigateur ne puisse pas les modifier.
// ═══════════════════════════════════════════════════════════

// Roulette (déc. 2026) : même moyenne qu'avant (≈ 2 140 par tour) mais plus de variété : le 2 500 sortait
// une fois sur deux, il sort maintenant un peu plus d'une fois sur quatre, et le 5 000 trois fois plus souvent.
export const ROULETTE_PRIZES = [
  { amount: 50, w: 1 }, { amount: 250, w: 3 }, { amount: 500, w: 6 },
  { amount: 1000, w: 12 }, { amount: 1500, w: 16 }, { amount: 2000, w: 16 },
  { amount: 2500, w: 28 }, { amount: 3500, w: 12 }, { amount: 5000, w: 6 },
];
export const ROULETTE_OPEN = { h: 9, m: 15 };
export const STREAK_REWARDS = [1000, 1000, 1000, 1000, 2500];
export const GIFT_MAX = 1000;
export const NOEL_GIFT = 25000; // cadeau de Noël 2026 (même montant dans noel_claim, 02_functions.sql)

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
  gold: { label: 'Dorure à chaud', css: 'name-gold' },
  typo: { label: 'Machine à écrire', css: 'name-typo' },
  outline: { label: 'Contour vectorisé', css: 'name-outline' },
  misreg: { label: 'Défaut de repérage', css: 'name-misreg' },
  ink: { label: 'Encre fraîche', css: 'name-ink' }, pixel: { label: 'Pixel PokePom', css: 'name-pixel' }, drip: { label: 'Goutte de jus', css: 'name-drip' },
  aurora: { label: 'Aurore boréale', css: 'name-aurora' }, board: { label: 'Tableau des départs', css: 'name-board' }, holo: { label: 'Holographique', css: 'name-holo' },
};

// Bannières de carte de profil (classes .banner-*)
export const BANNERS = {
  zest: 'banner-zest', flesh: 'banner-flesh', leaf: 'banner-leaf', night: 'banner-night', albedo: 'banner-albedo',
  segments: 'banner-segments', rails: 'banner-rails', grid: 'banner-grid', dots: 'banner-dots',
  pulp: 'banner-pulp', aurora: 'banner-aurora', storm: 'banner-storm', orchard: 'banner-orchard', allstar: 'banner-allstar',
  tide: 'banner-tide', confetti: 'banner-confetti', snowfall: 'banner-snowfall', petals: 'banner-petals', sunrays: 'banner-sunrays', leaves: 'banner-leaves',
  halftone: 'banner-halftone', cmyk: 'banner-cmyk', tickets: 'banner-tickets', slice: 'banner-slice', sunset: 'banner-sunset', blueprint: 'banner-blueprint',
  drift: 'banner-drift', rain: 'banner-rain', quai: 'banner-quai', offset: 'banner-offset', fireworks: 'banner-fireworks', noel: 'banner-noel',
};

// Cadres d'avatar animés (nouvel emplacement « cadre »)
export const FRAMES = {
  orbit: 'frame-orbit', pulse: 'frame-pulse', prism: 'frame-prism', rails: 'frame-rails', glow: 'frame-glow', leaves: 'frame-leaves',
  frost: 'frame-frost', bloom: 'frame-bloom', sun: 'frame-sun', autumn: 'frame-autumn',
  cmyk: 'frame-cmyk', slice: 'frame-slice', dashed: 'frame-dashed',
  film: 'frame-film', bubbles: 'frame-bubbles', clock: 'frame-clock', peel: 'frame-peel', eclipse: 'frame-eclipse', garland: 'frame-garland',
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
  crown: { icon: 'crown', color: '#F5CF4A' }, trophy: { icon: 'trophy', color: '#F5CF4A' }, bolt: { icon: 'bolt', color: '#F5CF4A' },
  moon: { icon: 'moon', color: '#9DB6FF' }, sun: { icon: 'sun', color: '#F5CF4A' }, palette: { icon: 'palette', color: '#FF7C86' },
  ticket: { icon: 'ticket', color: '#9DB6FF' }, heart: { icon: 'heart', color: '#FF7C86' }, medal: { icon: 'medal', color: '#F6EBD3' },
  wave: { icon: 'wave', color: '#9DB6FF' }, leaf: { icon: 'leaf', color: '#86D19A' }, bulb: { icon: 'bulb', color: '#F5CF4A' },
  book: { icon: 'book', color: '#F6EBD3' }, mushroom: { icon: 'mushroom', color: '#FF7C86' }, robot: { icon: 'robot', color: '#9DB6FF' },
  hourglass: { icon: 'hourglass', color: '#F6EBD3' }, paw: { icon: 'paw', color: '#FF9BB0' }, shield: { icon: 'shield', color: '#9DB6FF' },
  flag: { icon: 'flag', color: '#86D19A' }, skull: { icon: 'skull', color: '#F6EBD3' }, cyclone: { icon: 'cyclone', color: '#9DB6FF' },
};

// type: title | name | banner | badge
export const SHOP = [
  // Paliers de prix : premier achat 1–5 k (un ou deux jours), courant 8–30 k (une semaine),
  // envie 40–90 k (deux à trois semaines), prestige 120 k et plus (toute la saison)
  // ── Titres ──
  { id: 't_rerc', type: 'title', name: 'Usager du RER C', price: 2000 },
  { id: 't_pepin', type: 'title', name: 'Petit pépin', price: 2000 },
  { id: 't_suppr', type: 'title', name: 'Train supprimé', price: 3000 },
  { id: 't_pausedej', type: 'title', name: 'Pause déj à 12 h 29', price: 3000 },
  { id: 't_mug', type: 'title', name: 'Mug à son nom', price: 4000 },
  { id: 't_trafic', type: 'title', name: 'Trafic perturbé', price: 5000 },
  { id: 't_fondperdu', type: 'title', name: 'Fond perdu', price: 6000 },
  { id: 't_v12', type: 'title', name: 'Version_finale_v12', price: 8000 },
  { id: 't_expresso', type: 'title', name: 'Habitué de l’Expresso', price: 8000 },
  { id: 't_ristretto', type: 'title', name: 'Réunion en Latte', price: 8000 },
  { id: 't_horsgab', type: 'title', name: 'Hors gabarit', price: 10000 },
  { id: 't_zeste', type: 'title', name: 'Un zeste de génie', price: 10000 },
  { id: 't_quadri', type: 'title', name: 'Imprimé en quadri', price: 12000 },
  { id: 't_quai', type: 'title', name: 'Quai 2, voie B', price: 12000 },
  { id: 't_chantiers', type: 'title', name: 'Roi du Château', price: 15000 },
  { id: 't_presse', type: 'title', name: 'Pressé à froid', price: 15000 },
  { id: 't_reperage', type: 'title', name: 'Repérage parfait', price: 18000 },
  { id: 't_bat', type: 'title', name: 'BAT validé', price: 20000 },
  { id: 't_coquille', type: 'title', name: 'Chasseur de coquilles', price: 20000 },
  { id: 't_teletravail', type: 'title', name: 'Télétravail le vendredi', price: 25000 },
  { id: 't_boss', type: 'title', name: 'Boss des jeux', price: 30000 },
  { id: 't_navigo', type: 'title', name: 'Navigo annuel', price: 35000 },
  { id: 't_agrumologue', type: 'title', name: 'Agrumologue diplômé', price: 45000 },
  { id: 't_s4', type: 'title', name: 'Pionnier de la Saison 4', price: 50000 },
  { id: 't_terminus', type: 'title', name: 'Terminus Versailles-Château', price: 75000 },
  { id: 't_pomelodor', type: 'title', name: 'Pomelo d’or', price: 120000 },
  { id: 't_legende', type: 'title', name: 'Légende du quai', price: 250000 },
  { id: 't_mythe', type: 'title', name: 'Mythe de l’open space', price: 500000 },
  { id: 't_toujours', type: 'title', name: 'Encore et toujours là', price: 1000000 },
  // ── Couleurs et effets de pseudo ──
  { id: 'n_zest', type: 'name', style: 'zest', name: 'Pseudo Zeste', price: 2000 },
  { id: 'n_flesh', type: 'name', style: 'flesh', name: 'Pseudo Chair', price: 2000 },
  { id: 'n_leaf', type: 'name', style: 'leaf', name: 'Pseudo Pousse', price: 2000 },
  { id: 'n_sky', type: 'name', style: 'sky', name: 'Pseudo Ciel', price: 2000 },
  { id: 'n_albedo', type: 'name', style: 'albedo', name: 'Pseudo Albédo', price: 2000 },
  { id: 'n_typo', type: 'name', style: 'typo', name: 'Machine à écrire', price: 8000, desc: 'Ton pseudo composé en Plex Mono' },
  { id: 'n_outline', type: 'name', style: 'outline', name: 'Contour vectorisé', price: 12000, desc: 'Juste le filet, pas le fond' },
  { id: 'n_misreg', type: 'name', style: 'misreg', name: 'Défaut de repérage', price: 20000, desc: 'Les couches qui se décalent, comme à l’imprimerie' },
  { id: 'n_peel', type: 'name', style: 'peel', name: 'Écorce animée', price: 30000, desc: 'Dégradé zeste qui ondule' },
  { id: 'n_juice', type: 'name', style: 'juice', name: 'Jus pressé', price: 40000, desc: 'Ton pseudo goutte de jus rose' },
  { id: 'n_neon', type: 'name', style: 'neon', name: 'Néon de quai', price: 45000, desc: 'Comme un panneau d’affichage de gare' },
  { id: 'n_glitch', type: 'name', style: 'glitch', name: 'Écran SNCF', price: 45000, desc: 'Ton pseudo bugue comme l’afficheur' },
  { id: 'n_spark', type: 'name', style: 'spark', name: 'Zeste pétillant', price: 60000, desc: 'Des éclats de zeste autour du pseudo' },
  { id: 'n_gold', type: 'name', style: 'gold', name: 'Dorure à chaud', price: 120000, desc: 'Un reflet doré passe sur ton pseudo' },
  // ── Bannières ──
  { id: 'b_zest', type: 'banner', banner: 'zest', name: 'Bannière Zeste', price: 3000 },
  { id: 'b_flesh', type: 'banner', banner: 'flesh', name: 'Bannière Chair', price: 3000 },
  { id: 'b_leaf', type: 'banner', banner: 'leaf', name: 'Bannière Feuille', price: 3000 },
  { id: 'b_albedo', type: 'banner', banner: 'albedo', name: 'Bannière Albédo', price: 3000 },
  { id: 'b_dots', type: 'banner', banner: 'dots', name: 'Motif Trame', price: 10000 },
  { id: 'b_grid', type: 'banner', banner: 'grid', name: 'Motif Grille de mise en page', price: 12000 },
  { id: 'b_segments', type: 'banner', banner: 'segments', name: 'Motif Quartiers', price: 12000 },
  { id: 'b_rails', type: 'banner', banner: 'rails', name: 'Motif Rails', price: 15000 },
  { id: 'b_halftone', type: 'banner', banner: 'halftone', name: 'Demi-teinte', price: 18000, desc: 'Une trame de points qui s’évanouit' },
  { id: 'b_tickets', type: 'banner', banner: 'tickets', name: 'Ticket t+', price: 20000, desc: 'Rayures de billet, bande magnétique comprise' },
  { id: 'b_blueprint', type: 'banner', banner: 'blueprint', name: 'Gabarit d’imposition', price: 25000, desc: 'Grille, repères et traits de coupe' },
  { id: 'b_cmyk', type: 'banner', banner: 'cmyk', name: 'Repérage CMJN', price: 35000, desc: 'Trois encres qui se superposent' },
  { id: 'b_pulp', type: 'banner', banner: 'pulp', name: 'Effet Pulpe', price: 45000, desc: 'Des vésicules qui flottent' },
  { id: 'b_aurora', type: 'banner', banner: 'aurora', name: 'Effet Aurore', price: 50000 },
  { id: 'b_tide', type: 'banner', banner: 'tide', name: 'Effet Marée', price: 60000, desc: 'Des vagues de pulpe qui passent' },
  { id: 'b_sunset', type: 'banner', banner: 'sunset', name: 'Coucher sur les voies', price: 70000, desc: 'Le soleil se couche derrière les caténaires' },
  { id: 'b_slice', type: 'banner', banner: 'slice', name: 'Tranche de pomelo', price: 80000, desc: 'Une grande tranche qui tourne lentement' },
  { id: 'b_storm', type: 'banner', banner: 'storm', name: 'Effet Orage sur les voies', price: 90000 },
  { id: 'b_confetti', type: 'banner', banner: 'confetti', name: 'Effet Confettis', price: 120000, desc: 'C’est tous les jours la fête' },
  // ── Cadres d'avatar animés ──
  { id: 'f_dashed', type: 'frame', frame: 'dashed', name: 'Cadre Pointillés', price: 8000, desc: 'Un trait de découpe qui tourne' },
  { id: 'f_pulse', type: 'frame', frame: 'pulse', name: 'Cadre Battement', price: 15000, desc: 'Un anneau qui respire' },
  { id: 'f_rails', type: 'frame', frame: 'rails', name: 'Cadre Rails', price: 25000, desc: 'Les traverses défilent autour de toi' },
  { id: 'f_leaves', type: 'frame', frame: 'leaves', name: 'Cadre Feuilles', price: 35000, desc: 'Des feuilles de pomelier qui tournent' },
  { id: 'f_cmyk', type: 'frame', frame: 'cmyk', name: 'Cadre CMJN', price: 45000, desc: 'Trois anneaux d’encre légèrement décalés' },
  { id: 'f_orbit', type: 'frame', frame: 'orbit', name: 'Cadre Orbite', price: 50000, desc: 'Deux pépins en orbite' },
  { id: 'f_glow', type: 'frame', frame: 'glow', name: 'Cadre Néon', price: 70000, desc: 'Un néon de quai qui grésille' },
  { id: 'f_slice', type: 'frame', frame: 'slice', name: 'Cadre Tranche', price: 90000, desc: 'Ton avatar au cœur d’un pomelo' },
  { id: 'f_prism', type: 'frame', frame: 'prism', name: 'Cadre Prisme', price: 120000, desc: 'Toutes les couleurs, en rotation' },
  // ── Battle Pass thématique (cachés) : un titre par mois, une bannière et un cadre par saison ──
  ...BP_MONTH_TITLES.map((name, m) => ({ id: `bpm_t${String(m + 1).padStart(2, '0')}`, type: 'title', name, price: 0, hidden: true })),
  ...BP_THEMES.flatMap((t) => [
    { id: `bpm_${t.id}_b`, type: 'banner', banner: t.banner, name: `Bannière ${t.name}`, price: 0, hidden: true },
    { id: `bpm_${t.id}_f`, type: 'frame', frame: t.frame, name: `Cadre ${t.name}`, price: 0, hidden: true },
  ]),
  // ── Badges ──
  { id: 'g_seed', type: 'badge', badge: 'seed', name: 'Badge Pépin', price: 1000 },
  { id: 'g_leaf', type: 'badge', badge: 'leaf', name: 'Badge Feuille', price: 1500 },
  { id: 'g_heart', type: 'badge', badge: 'heart', name: 'Badge Cœur', price: 2000 },
  { id: 'g_flame', type: 'badge', badge: 'flame', name: 'Badge Flamme', price: 2500 },
  { id: 'g_moon', type: 'badge', badge: 'moon', name: 'Badge Couche-tard', price: 3000 },
  { id: 'g_sun', type: 'badge', badge: 'sun', name: 'Badge Lève-tôt', price: 3000 },
  { id: 'g_train', type: 'badge', badge: 'train', name: 'Badge Navigo', price: 4000 },
  { id: 'g_ticket', type: 'badge', badge: 'ticket', name: 'Badge Ticket t+', price: 4000 },
  { id: 'g_bulb', type: 'badge', badge: 'bulb', name: 'Badge Idée lumineuse', price: 5000 },
  { id: 'g_palette', type: 'badge', badge: 'palette', name: 'Badge Nuancier', price: 6000 },
  { id: 'g_book', type: 'badge', badge: 'book', name: 'Badge Charte graphique', price: 6000 },
  { id: 'g_coin', type: 'badge', badge: 'coin', name: 'Badge Pomels', price: 8000 },
  { id: 'g_snake', type: 'badge', badge: 'snake', name: 'Badge Serpent', price: 8000 },
  { id: 'g_blocks', type: 'badge', badge: 'blocks', name: 'Badge Tetris', price: 8000 },
  { id: 'g_2048', type: 'badge', badge: 'g2048', name: 'Badge 2048', price: 8000 },
  { id: 'g_bird', type: 'badge', badge: 'bird', name: 'Badge Flappy', price: 8000 },
  { id: 'g_pokepom', type: 'badge', badge: 'pokepom', name: 'Badge PokePom', price: 8000 },
  { id: 'g_career', type: 'badge', badge: 'career', name: 'Badge Carrière', price: 8000 },
  { id: 'g_wave', type: 'badge', badge: 'wave', name: 'Badge Vague', price: 10000 },
  { id: 'g_robot', type: 'badge', badge: 'robot', name: 'Badge Automate', price: 12000 },
  { id: 'g_mushroom', type: 'badge', badge: 'mushroom', name: 'Badge Champignon', price: 12000 },
  { id: 'g_shades', type: 'badge', badge: 'shades', name: 'Badge Marché Noir', price: 15000 },
  { id: 'g_bolt', type: 'badge', badge: 'bolt', name: 'Badge Éclair', price: 20000 },
  { id: 'g_medal', type: 'badge', badge: 'medal', name: 'Badge Médaille', price: 35000 },
  { id: 'g_trophy', type: 'badge', badge: 'trophy', name: 'Badge Trophée', price: 60000 },
  { id: 'g_crown', type: 'badge', badge: 'crown', name: 'Badge Couronne', price: 150000 },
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
  // ── Garage Pomel Drive (achats dans le garage du jeu, pas dans la boutique) ──
  // Peintures : purement esthétiques, valables sur toutes les voitures
  { id: 'car_p_noir', type: 'car', cat: 'paint', value: '#1C1D24', name: 'Peinture Noir mat', price: 2000 },
  { id: 'car_p_blanc', type: 'car', cat: 'paint', value: '#ECE8DF', name: 'Peinture Blanc nacré', price: 2000 },
  { id: 'car_p_violet', type: 'car', cat: 'paint', value: '#8B5CF6', name: 'Peinture Violet néon', price: 4000 },
  { id: 'car_p_cyan', type: 'car', cat: 'paint', value: '#22D3EE', name: 'Peinture Cyan', price: 4000 },
  { id: 'car_p_chrome', type: 'car', cat: 'paint', value: '#C3CAD2', name: 'Peinture Chrome', price: 8000 },
  { id: 'car_p_or', type: 'car', cat: 'paint', value: '#E8B923', name: 'Peinture Or', price: 12000 },
  // Voitures par rang (D offerte, puis C → S) : il faut celle du rang d'avant (req) et un « permis » :
  // un meilleur score Drive (timeBase − chrono d'un tour en centièmes) d'au moins reqScore :
  // permis C en 1:30, B en 1:15, A en 1:10, S en 1:05.
  { id: 'car_m_familiale', type: 'car', cat: 'model', car: 'familiale', name: 'Berline Familiale (rang C)', price: 3000, reqGame: 'drive', reqScore: 3000 },
  { id: 'car_m_compacte', type: 'car', cat: 'model', car: 'compacte', name: 'Compacte ST (rang B)', price: 10000, req: 'car_m_familiale', reqGame: 'drive', reqScore: 4500 },
  { id: 'car_m_limousine', type: 'car', cat: 'model', car: 'limousine', name: 'Limousine (rang A)', price: 25000, req: 'car_m_compacte', reqGame: 'drive', reqScore: 5000 },
  { id: 'car_m_jdm', type: 'car', cat: 'model', car: 'jdm', name: 'Berline JDM (rang S)', price: 60000, req: 'car_m_limousine', reqGame: 'drive', reqScore: 5500 },
  // Kits de préparation : points de réglage du garage (2 au départ, puis 4, 6, 8)
  { id: 'car_kit_1', type: 'car', cat: 'kit', name: 'Kit Rue', price: 2000 },
  { id: 'car_kit_2', type: 'car', cat: 'kit', name: 'Kit Sport', price: 6000, req: 'car_kit_1' },
  { id: 'car_kit_3', type: 'car', cat: 'kit', name: 'Kit Course', price: 15000, req: 'car_kit_2' },
  // Déco des voitures (nouveauté « drive_ecuries ») : purement esthétique, valable sur toutes les voitures (dessins : games/drive/livery.js)
  { id: 'car_d_num', type: 'car', cat: 'num', name: 'Numéro de course', price: 3000 },
  { id: 'car_d_bandes', type: 'car', cat: 'motif', value: 'bandes', name: 'Bandes rallye', price: 4000 },
  { id: 'car_d_virgule', type: 'car', cat: 'motif', value: 'virgule', name: 'Virgule latérale', price: 4000 },
  { id: 'car_d_damier', type: 'car', cat: 'motif', value: 'damier', name: 'Damier', price: 8000 },
  { id: 'car_d_eclair', type: 'car', cat: 'motif', value: 'eclair', name: 'Éclair', price: 12000 },
  { id: 'car_d_flammes', type: 'car', cat: 'motif', value: 'flammes', name: 'Flammes', price: 15000 },
  { id: 'car_d_tranches', type: 'car', cat: 'motif', value: 'tranches', name: 'Tranches de pomelo', price: 20000 },
  { id: 'car_d_jnoir', type: 'car', cat: 'jantes', value: '#16171B', name: 'Jantes noires', price: 3000 },
  { id: 'car_d_jblanc', type: 'car', cat: 'jantes', value: '#F1EEE6', name: 'Jantes blanches', price: 3000 },
  { id: 'car_d_jzeste', type: 'car', cat: 'jantes', value: '#F5CF4A', name: 'Jantes zeste', price: 6000 },
  { id: 'car_d_jor', type: 'car', cat: 'jantes', value: '#C8922B', name: 'Jantes or', price: 10000 },
  { id: 'car_d_nzeste', type: 'car', cat: 'neon', value: '#FFC93C', name: 'Néon zeste', price: 8000 },
  { id: 'car_d_nrose', type: 'car', cat: 'neon', value: '#FF4F81', name: 'Néon rose', price: 8000 },
  { id: 'car_d_ncyan', type: 'car', cat: 'neon', value: '#29D8FF', name: 'Néon cyan', price: 8000 },
  { id: 'car_d_nvert', type: 'car', cat: 'neon', value: '#4CFF8A', name: 'Néon vert', price: 8000 },
  { id: 'car_d_frose', type: 'car', cat: 'fumee', value: '#FF8FB0', name: 'Fumée rose', price: 10000 },
  { id: 'car_d_fzeste', type: 'car', cat: 'fumee', value: '#FFD966', name: 'Fumée zeste', price: 10000 },
  { id: 'car_d_fviolet', type: 'car', cat: 'fumee', value: '#B58CFF', name: 'Fumée violette', price: 10000 },
  // Carrosserie (nouveauté « drive_pomelos ») : pièces dessinées dans games/drive/kit.js, sur toutes les voitures. Purement esthétique, la finition est gratuite.
  { id: 'car_k_bsport', type: 'car', cat: 'bas', value: 'sport', name: 'Bas de caisse Sport', price: 4000 },
  { id: 'car_k_bcourse', type: 'car', cat: 'bas', value: 'course', name: 'Bas de caisse Course', price: 9000 },
  { id: 'car_k_abecquet', type: 'car', cat: 'aileron', value: 'becquet', name: 'Becquet', price: 4000 },
  { id: 'car_k_agt', type: 'car', cat: 'aileron', value: 'gt', name: 'Aileron GT', price: 10000 },
  { id: 'car_k_adouble', type: 'car', cat: 'aileron', value: 'double', name: 'Double aileron', price: 18000 },
  { id: 'car_k_vlame', type: 'car', cat: 'avant', value: 'lame', name: 'Lame avant', price: 4000 },
  { id: 'car_k_vcourse', type: 'car', cat: 'avant', value: 'course', name: 'Lame de course', price: 9000 },
  { id: 'car_k_rdiff', type: 'car', cat: 'arriere', value: 'diffuseur', name: 'Diffuseur', price: 5000 },
  { id: 'car_k_rquad', type: 'car', cat: 'arriere', value: 'echappement', name: 'Quadruple échappement', price: 12000 },
  { id: 'car_k_ttaxi', type: 'car', cat: 'toit', value: 'taxi', name: 'Lumineux Pomel', price: 6000 },
  { id: 'car_k_tarchives', type: 'car', cat: 'toit', value: 'archives', name: 'Cartons d’archives', price: 12000 },
  { id: 'car_k_tpomelo', type: 'car', cat: 'toit', value: 'pomelo', name: 'Demi-pomelo géant', price: 25000 },
  // Grande personnalisation (drive_pomelos) : accessoires (extras.js), autocollants (stickers.js ; les « hidden » se gagnent), traînées et effets d'arrivée (bits.js)
  { id: 'car_k_bmarche', type: 'car', cat: 'bas', value: 'marchepied', name: 'Marchepieds', price: 6000 },
  { id: 'car_k_bbicolore', type: 'car', cat: 'bas', value: 'bicolore', name: 'Bas de caisse bicolore', price: 7000 },
  { id: 'car_k_acanard', type: 'car', cat: 'aileron', value: 'canard', name: 'Queue de canard', price: 6000 },
  { id: 'car_k_arequin', type: 'car', cat: 'aileron', value: 'requin', name: 'Aileron de requin', price: 14000 },
  { id: 'car_k_ageant', type: 'car', cat: 'aileron', value: 'geant', name: 'Aileron démesuré', price: 30000 },
  { id: 'car_k_vbuffle', type: 'car', cat: 'avant', value: 'buffle', name: 'Pare-buffle', price: 8000 },
  { id: 'car_k_vlongue', type: 'car', cat: 'avant', value: 'longue', name: 'Longue portée de rallye', price: 14000 },
  { id: 'car_k_rcentrale', type: 'car', cat: 'arriere', value: 'centrale', name: 'Double sortie centrale', price: 8000 },
  { id: 'car_k_rcasseroles', type: 'car', cat: 'arriere', value: 'casseroles', name: 'Casseroles de mariage', price: 15000 },
  { id: 'car_k_tcone', type: 'car', cat: 'toit', value: 'cone', name: 'Cône de chantier', price: 5000 },
  { id: 'car_k_tcoffre', type: 'car', cat: 'toit', value: 'coffre', name: 'Bagages de vacances', price: 7000 },
  { id: 'car_k_trampe', type: 'car', cat: 'toit', value: 'rampe', name: 'Rampe de phares', price: 9000 },
  { id: 'car_k_tplante', type: 'car', cat: 'toit', value: 'plante', name: 'Plante verte', price: 10000 },
  { id: 'car_k_tgyro', type: 'car', cat: 'toit', value: 'gyro', name: 'Gyrophare', price: 12000 },
  { id: 'car_k_ttasse', type: 'car', cat: 'toit', value: 'tasse', name: 'Tasse de café géante', price: 14000 },
  { id: 'car_k_timprim', type: 'car', cat: 'toit', value: 'imprimante', name: 'Imprimante du service', price: 18000 },
  { id: 'car_k_tcanard', type: 'car', cat: 'toit', value: 'canard', name: 'Canard de bain géant', price: 22000 },
  { id: 'car_k_tcouronne', type: 'car', cat: 'toit', value: 'couronne', name: 'Couronne', price: 40000 },
  { id: 'car_k_mdegrade', type: 'car', cat: 'motif', value: 'degrade', name: 'Dégradé', price: 5000 },
  { id: 'car_k_mpois', type: 'car', cat: 'motif', value: 'pois', name: 'Pois', price: 5000 },
  { id: 'car_k_mpixels', type: 'car', cat: 'motif', value: 'pixels', name: 'Pixels', price: 9000 },
  { id: 'car_k_mzebre', type: 'car', cat: 'motif', value: 'zebre', name: 'Zèbre', price: 9000 },
  { id: 'car_k_mcamo', type: 'car', cat: 'motif', value: 'camouflage', name: 'Camouflage', price: 12000 },
  { id: 'car_k_mpeinture', type: 'car', cat: 'motif', value: 'peinture', name: 'Éclaboussures', price: 14000 },
  { id: 'car_k_mpostits', type: 'car', cat: 'motif', value: 'postits', name: 'Post-it partout', price: 16000 },
  { id: 'car_k_mtableur', type: 'car', cat: 'motif', value: 'tableur', name: 'Tableur', price: 18000 },
  { id: 'car_k_jrouge', type: 'car', cat: 'jantes', value: '#D92D3A', name: 'Jantes rouges', price: 4000 },
  { id: 'car_k_jrose', type: 'car', cat: 'jantes', value: '#FF6FA5', name: 'Jantes roses', price: 4000 },
  { id: 'car_k_jbleu', type: 'car', cat: 'jantes', value: '#2F7BFF', name: 'Jantes bleues', price: 4000 },
  { id: 'car_k_jvert', type: 'car', cat: 'jantes', value: '#35C77A', name: 'Jantes vertes', price: 4000 },
  { id: 'car_k_jbronze', type: 'car', cat: 'jantes', value: '#8A5A34', name: 'Jantes bronze', price: 8000 },
  { id: 'car_k_wcinq', type: 'car', cat: 'roues', value: 'cinq', name: 'Cinq branches', price: 6000 },
  { id: 'car_k_wbatons', type: 'car', cat: 'roues', value: 'batons', name: 'Dix bâtons', price: 6000 },
  { id: 'car_k_wpleines', type: 'car', cat: 'roues', value: 'pleines', name: 'Pleines', price: 8000 },
  { id: 'car_k_wrayons', type: 'car', cat: 'roues', value: 'rayons', name: 'À rayons', price: 10000 },
  { id: 'car_k_wturbine', type: 'car', cat: 'roues', value: 'turbine', name: 'Turbine', price: 14000 },
  { id: 'car_k_wpendule', type: 'car', cat: 'roues', value: 'pendule', name: 'Pendule de bureau', price: 18000 },
  { id: 'car_k_wpomelo', type: 'car', cat: 'roues', value: 'pomelo', name: 'Tranche de pomelo', price: 25000 },
  { id: 'car_k_ymat', type: 'car', cat: 'finition', value: 'mat', name: 'Mat', price: 5000 },
  { id: 'car_k_ysatin', type: 'car', cat: 'finition', value: 'satin', name: 'Satiné', price: 5000 },
  { id: 'car_k_ymetal', type: 'car', cat: 'finition', value: 'metal', name: 'Métallisé', price: 8000 },
  { id: 'car_k_ynacre', type: 'car', cat: 'finition', value: 'nacre', name: 'Nacré', price: 15000 },
  { id: 'car_k_ycameleon', type: 'car', cat: 'finition', value: 'cameleon', name: 'Caméléon', price: 30000 },
  { id: 'car_k_hbas', type: 'car', cat: 'hauteur', value: 'bas', name: 'Rabaissée', price: 8000 },
  { id: 'car_k_hhaut', type: 'car', cat: 'hauteur', value: 'haut', name: 'Surélevée', price: 8000 },
  { id: 'car_k_gfume', type: 'car', cat: 'vitres', value: '#15171A', name: 'Vitres fumées', price: 5000 },
  { id: 'car_k_gambre', type: 'car', cat: 'vitres', value: '#E08A1E', name: 'Vitres ambre', price: 7000 },
  { id: 'car_k_grose', type: 'car', cat: 'vitres', value: '#E2487C', name: 'Vitres roses', price: 7000 },
  { id: 'car_k_gbleu', type: 'car', cat: 'vitres', value: '#1E86D6', name: 'Vitres bleues', price: 7000 },
  { id: 'car_k_gvert', type: 'car', cat: 'vitres', value: '#1FA866', name: 'Vitres vertes', price: 7000 },
  { id: 'car_k_ljaune', type: 'car', cat: 'phares', value: '#FFD21F', name: 'Phares jaunes', price: 5000 },
  { id: 'car_k_lbleu', type: 'car', cat: 'phares', value: '#3FA0FF', name: 'Phares bleus', price: 7000 },
  { id: 'car_k_lrose', type: 'car', cat: 'phares', value: '#FF5FA0', name: 'Phares roses', price: 7000 },
  { id: 'car_k_lvert', type: 'car', cat: 'phares', value: '#4CFF8A', name: 'Phares verts', price: 7000 },
  { id: 'car_k_lrouge', type: 'car', cat: 'phares', value: '#FF3B30', name: 'Phares rouges', price: 7000 },
  { id: 'car_k_nviolet', type: 'car', cat: 'neon', value: '#9B5CFF', name: 'Néon violet', price: 8000 },
  { id: 'car_k_nrouge', type: 'car', cat: 'neon', value: '#FF2D2D', name: 'Néon rouge', price: 8000 },
  { id: 'car_k_nblanc', type: 'car', cat: 'neon', value: '#F2F4FF', name: 'Néon blanc', price: 8000 },
  { id: 'car_k_narc', type: 'car', cat: 'neon', value: 'arc', name: 'Néon arc-en-ciel', price: 25000 },
  { id: 'car_k_fcyan', type: 'car', cat: 'fumee', value: '#7FE3FF', name: 'Fumée cyan', price: 10000 },
  { id: 'car_k_fvert', type: 'car', cat: 'fumee', value: '#8CF2A6', name: 'Fumée verte', price: 10000 },
  { id: 'car_k_fnoire', type: 'car', cat: 'fumee', value: '#2A2C31', name: 'Fumée noire', price: 10000 },
  { id: 'car_k_farc', type: 'car', cat: 'fumee', value: 'arc', name: 'Fumée arc-en-ciel', price: 30000 },
  { id: 'car_k_apomelo', type: 'car', cat: 'antenne', value: 'pomelo', name: 'Pomelo', price: 5000 },
  { id: 'car_k_afanion', type: 'car', cat: 'antenne', value: 'fanion', name: 'Fanion de ton écurie', price: 6000 },
  { id: 'car_k_abadge', type: 'car', cat: 'antenne', value: 'badge', name: 'Badge d’accès', price: 6000 },
  { id: 'car_k_acan', type: 'car', cat: 'antenne', value: 'canard', name: 'Petit canard', price: 8000 },
  { id: 'car_k_aballon', type: 'car', cat: 'antenne', value: 'ballon', name: 'Ballon', price: 9000 },
  { id: 'car_k_ipomelo', type: 'car', cat: 'miroir', value: 'pomelo', name: 'Tranche de pomelo', price: 4000 },
  { id: 'car_k_ides', type: 'car', cat: 'miroir', value: 'des', name: 'Dés en mousse', price: 5000 },
  { id: 'car_k_isapin', type: 'car', cat: 'miroir', value: 'sapin', name: 'Sapin parfumé', price: 5000 },
  { id: 'car_k_ibadge', type: 'car', cat: 'miroir', value: 'badge', name: 'Badge oublié', price: 5000 },
  { id: 'car_k_ofigurine', type: 'car', cat: 'tableau', value: 'figurine', name: 'Chef qui hoche la tête', price: 12000 },
  { id: 'car_k_omug', type: 'car', cat: 'tableau', value: 'mug', name: 'Mug', price: 4000 },
  { id: 'car_k_ocanard', type: 'car', cat: 'tableau', value: 'canard', name: 'Canard du code', price: 6000 },
  { id: 'car_k_ocactus', type: 'car', cat: 'tableau', value: 'cactus', name: 'Cactus', price: 5000 },
  { id: 'car_k_epepins', type: 'car', cat: 'trainee', value: 'pepins', name: 'Pépins', price: 9000 },
  { id: 'car_k_epostit', type: 'car', cat: 'trainee', value: 'postit', name: 'Post-it', price: 12000 },
  { id: 'car_k_econfettis', type: 'car', cat: 'trainee', value: 'confettis', name: 'Confettis', price: 12000 },
  { id: 'car_k_efeuilles', type: 'car', cat: 'trainee', value: 'feuilles', name: 'Feuilles A4', price: 14000 },
  { id: 'car_k_epetales', type: 'car', cat: 'trainee', value: 'petales', name: 'Pétales', price: 14000 },
  { id: 'car_k_zcanons', type: 'car', cat: 'victoire', value: 'canons', name: 'Canons à confettis', price: 12000 },
  { id: 'car_k_zpaperasse', type: 'car', cat: 'victoire', value: 'paperasse', name: 'Tempête de paperasse', price: 18000 },
  { id: 'car_k_zartifice', type: 'car', cat: 'victoire', value: 'artifice', name: 'Feu d’artifice', price: 25000 },
  { id: 'car_k_zpomelos', type: 'car', cat: 'victoire', value: 'pomelos', name: 'Pluie de pomelos', price: 30000 },
  { id: 'car_k_zpieces', type: 'car', cat: 'victoire', value: 'pieces', name: 'Pluie de pièces', price: 45000 },
  { id: 'car_k_qcanard', type: 'car', cat: 'klaxon', value: 'canard', name: 'Canard', price: 4000 },
  { id: 'car_k_qascenseur', type: 'car', cat: 'klaxon', value: 'ascenseur', name: 'Ding d’ascenseur', price: 5000 },
  { id: 'car_k_qtelephone', type: 'car', cat: 'klaxon', value: 'telephone', name: 'Téléphone fixe', price: 6000 },
  { id: 'car_k_qcamion', type: 'car', cat: 'klaxon', value: 'camion', name: 'Camion', price: 7000 },
  { id: 'car_k_qtrompette', type: 'car', cat: 'klaxon', value: 'trompette', name: 'Trompette', price: 9000 },
  { id: 'car_k_qmodem', type: 'car', cat: 'klaxon', value: 'modem', name: 'Modem 56k', price: 12000 },
  { id: 'car_k_usurligneur', type: 'car', cat: 'traces', value: 'surligneur', name: 'Surligneur', price: 8000 },
  { id: 'car_k_upattes', type: 'car', cat: 'traces', value: 'pattes', name: 'Pattes de canard', price: 10000 },
  { id: 'car_k_utranches', type: 'car', cat: 'traces', value: 'tranches', name: 'Tranches de pomelo', price: 12000 },
  { id: 'car_k_ujus', type: 'car', cat: 'traces', value: 'jus', name: 'Jus renversé', price: 12000 },
  { id: 'car_k_upiano', type: 'car', cat: 'traces', value: 'piano', name: 'Piano', price: 14000 },
  { id: 'car_k_uneon', type: 'car', cat: 'traces', value: 'neon', name: 'Néon', price: 16000 },
  { id: 'car_k_uflammes', type: 'car', cat: 'traces', value: 'flammes', name: 'En feu', price: 25000 },
  { id: 'car_k_uarc', type: 'car', cat: 'traces', value: 'arc', name: 'Arc-en-ciel', price: 30000 },
  { id: 'car_k_plaque', type: 'car', cat: 'plaque', value: '1', name: 'Plaque personnalisée', price: 6000 },
  { id: 'car_k_s_rtt', type: 'car', cat: 'sticker', value: 'rtt', name: 'RTT', price: 2000 },
  { id: 'car_k_s_pomelo', type: 'car', cat: 'sticker', value: 'pomelo', name: 'Pomelo', price: 3000 },
  { id: 'car_k_s_cafe', type: 'car', cat: 'sticker', value: 'cafe', name: 'Café', price: 3000 },
  { id: 'car_k_s_canard', type: 'car', cat: 'sticker', value: 'canard', name: 'Canard', price: 3000 },
  { id: 'car_k_s_cible', type: 'car', cat: 'sticker', value: 'cible', name: 'Cible', price: 3000 },
  { id: 'car_k_s_reunion', type: 'car', cat: 'sticker', value: 'reunion', name: 'Désolé, réunion', price: 4000 },
  { id: 'car_k_s_lundi', type: 'car', cat: 'sticker', value: 'lundi', name: 'Jamais le lundi', price: 4000 },
  { id: 'car_k_s_turbo', type: 'car', cat: 'sticker', value: 'turbo', name: 'Turbo jus', price: 4000 },
  { id: 'car_k_s_bebe', type: 'car', cat: 'sticker', value: 'bebe', name: 'Stagiaire à bord', price: 4000 },
  { id: 'car_k_s_chat', type: 'car', cat: 'sticker', value: 'chat', name: 'Chat noir', price: 5000 },
  { id: 'car_k_s_ctrlz', type: 'car', cat: 'sticker', value: 'ctrlz', name: 'Ctrl + Z', price: 4000 },
  { id: 'car_k_s_mail', type: 'car', cat: 'sticker', value: 'mail', name: 'Pas reçu le mail', price: 5000 },
  { id: 'car_k_s_openspace', type: 'car', cat: 'sticker', value: 'openspace', name: 'Open Space Racing', price: 5000 },
  { id: 'car_k_s_agrafeuse', type: 'car', cat: 'sticker', value: 'agrafeuse', name: 'Agrafodile', price: 6000 },
  { id: 'car_k_s_flammes', type: 'car', cat: 'sticker', value: 'flammes', name: 'Flammes', price: 6000 },
  { id: 'car_k_s_collection', type: 'car', cat: 'sticker', value: 'collection', name: 'Garage complet', price: 0, hidden: true },
  { id: 'car_k_s_prepa', type: 'car', cat: 'sticker', value: 'prepa', name: 'Pro de la prépa', price: 0, hidden: true },
  { id: 'car_k_s_champion', type: 'car', cat: 'sticker', value: 'champion', name: 'Écurie n°1', price: 0, hidden: true },
  { id: 'car_k_s_allstar', type: 'car', cat: 'sticker', value: 'allstar', name: 'All Star S3', price: 0, hidden: true },
  { id: 'car_k_prouge', type: 'car', cat: 'paint', value: '#C8202F', name: 'Peinture Rouge tomate', price: 3000 },
  { id: 'car_k_porange', type: 'car', cat: 'paint', value: '#F26B21', name: 'Peinture Orange zeste', price: 3000 },
  { id: 'car_k_prose', type: 'car', cat: 'paint', value: '#FF7FA8', name: 'Peinture Rose pulpe', price: 3000 },
  { id: 'car_k_pmenthe', type: 'car', cat: 'paint', value: '#7FDDB4', name: 'Peinture Menthe', price: 3000 },
  { id: 'car_k_pbleu', type: 'car', cat: 'paint', value: '#16305F', name: 'Peinture Bleu nuit', price: 3000 },
  { id: 'car_k_psapin', type: 'car', cat: 'paint', value: '#1D4D38', name: 'Peinture Vert sapin', price: 3000 },
  { id: 'car_k_pbordeaux', type: 'car', cat: 'paint', value: '#5C1226', name: 'Peinture Bordeaux', price: 3000 },
  { id: 'car_k_pciel', type: 'car', cat: 'paint', value: '#8EC5F5', name: 'Peinture Bleu ciel', price: 3000 },
  { id: 'car_k_psable', type: 'car', cat: 'paint', value: '#CDB58C', name: 'Peinture Sable', price: 3000 },
  { id: 'car_k_pcuivre', type: 'car', cat: 'paint', value: '#B4632F', name: 'Peinture Cuivre', price: 6000 },
  // ── Nouveautés Monop' (déc. 2026, validées par Adr) ──
  { id: 't_corresp', type: 'title', name: 'Correspondance ratée', price: 3000 },
  { id: 't_sens', type: 'title', name: 'Assis dans le sens de la marche', price: 4000 },
  { id: 't_cafe3', type: 'title', name: 'Café n°3 de la journée', price: 7000 },
  { id: 't_cale', type: 'title', name: 'Calé au millimètre', price: 14000 },
  { id: 't_rescape', type: 'title', name: 'Rescapé du RER C', price: 22000 },
  { id: 't_pressoir', type: 'title', name: 'Maître du pressoir', price: 55000 },
  { id: 't_dernier', type: 'title', name: 'Dernier train pour Versailles', price: 80000 },
  { id: 't_verger', type: 'title', name: 'Esprit du Verger', price: 180000 },
  { id: 'n_ink', type: 'name', style: 'ink', name: 'Encre fraîche', price: 15000, desc: 'L’encre bave doucement autour des lettres' },
  { id: 'n_pixel', type: 'name', style: 'pixel', name: 'Pixel PokePom', price: 25000, desc: 'Police 8 bits, couleurs de vieille console' },
  { id: 'n_drip', type: 'name', style: 'drip', name: 'Goutte de jus', price: 30000, desc: 'Un reflet de jus coule dans les lettres' },
  { id: 'n_aurora', type: 'name', style: 'aurora', name: 'Aurore boréale', price: 50000, desc: 'Vert, bleu, violet, rose, avec un halo' },
  { id: 'n_board', type: 'name', style: 'board', name: 'Tableau des départs', price: 70000, desc: 'Lettres jaunes qui « flippent » comme en gare' },
  { id: 'n_holo', type: 'name', style: 'holo', name: 'Holographique', price: 150000, desc: 'Reflets irisés et une étincelle' },
  { id: 'b_drift', type: 'banner', banner: 'drift', name: 'Tranches à la dérive', price: 22000, desc: 'Des tranches de pomelo remontent doucement' },
  { id: 'b_rain', type: 'banner', banner: 'rain', name: 'Pluie sur la verrière', price: 30000, desc: 'La pluie tombe derrière les vitres' },
  { id: 'b_quai', type: 'banner', banner: 'quai', name: 'Quai de nuit', price: 65000, desc: 'Lampadaires qui grésillent, un train éclairé passe' },
  { id: 'b_offset', type: 'banner', banner: 'offset', name: 'Presse offset', price: 85000, desc: 'Les feuilles défilent sous le cylindre CMJN' },
  { id: 'b_fireworks', type: 'banner', banner: 'fireworks', name: 'Feux d’artifice', price: 160000, desc: 'Deux bouquets qui éclatent en décalé' },
  { id: 'f_film', type: 'frame', frame: 'film', name: 'Cadre Pellicule', price: 20000, desc: 'Une bande de film qui tourne' },
  { id: 'f_bubbles', type: 'frame', frame: 'bubbles', name: 'Cadre Bulles de jus', price: 28000, desc: 'Des bulles remontent autour de toi' },
  { id: 'f_clock', type: 'frame', frame: 'clock', name: 'Cadre Horloge de quai', price: 55000, desc: 'La trotteuse fait le tour, cran par cran' },
  { id: 'f_peel', type: 'frame', frame: 'peel', name: 'Cadre Zeste en spirale', price: 80000, desc: 'Un zeste doré qui tourne' },
  { id: 'f_eclipse', type: 'frame', frame: 'eclipse', name: 'Cadre Éclipse', price: 200000, desc: 'Une couronne solaire qui pulse' },
  { id: 'g_hourglass', type: 'badge', badge: 'hourglass', name: 'Badge Sablier', price: 5000 },
  { id: 'g_paw', type: 'badge', badge: 'paw', name: 'Badge Patte de chat', price: 6000 },
  { id: 'g_shield', type: 'badge', badge: 'shield', name: 'Badge Bouclier', price: 9000 },
  { id: 'g_flag', type: 'badge', badge: 'flag', name: 'Badge Drapeau', price: 10000 },
  { id: 'g_skull', type: 'badge', badge: 'skull', name: 'Badge Pirate', price: 25000 },
  { id: 'g_cyclone', type: 'badge', badge: 'cyclone', name: 'Badge Cyclone', price: 45000 },
  // Édition limitée Noël : en vente jusqu'au 5 janvier inclus (until), ceux qui l'ont la gardent
  { id: 'x_noel_b', type: 'banner', banner: 'noel', name: 'Noël sur les voies', price: 40000, until: '2027-01-05', desc: 'Neige et guirlande. Édition limitée' },
  { id: 'x_noel_f', type: 'frame', frame: 'garland', name: 'Cadre Guirlande', price: 30000, until: '2027-01-05', desc: 'Ampoules qui clignotent. Édition limitée' },
  { id: 'x_noel_t', type: 'title', name: 'Lutin du RER C', price: 12000, until: '2027-01-05', desc: 'Édition limitée Noël' },
];
// Titres vétérans selon le classement S3 (rang max → titres)
export const S3_RANK_TITLES = [[1, 'v_s3_champion'], [3, 'v_s3_podium'], [10, 'v_s3_top10']];
export const s3TitlesFor = (rank) => S3_RANK_TITLES.filter(([max]) => rank >= 1 && rank <= max).map(([, id]) => id);
export const SHOP_BY_ID = Object.fromEntries(SHOP.map((i) => [i.id, i]));
// Édition limitée : plus en vente après sa date (until, jour de Paris inclus)
export const shopExpired = (i, day = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' })) => !!i?.until && day > i.until;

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
  // Gains relevés (déc. 2026) pour qu'un gros joueur puisse tout s'offrir en un an environ : +25 à +40 %,
  // 2048 +60 % (c'était le jeu qui payait le moins à la minute), plafonds 5 000 → 6 500 par jour
  snake: { name: 'Serpent', icon: 'snake', unit: 'fruits', perPoint: 7, cap: 6500 },
  rer: { name: 'RER Runner', icon: 'train', unit: 'points', perPoint: 1.25, cap: 6500 },
  flappy: { name: 'Flappy Pomel', icon: 'bird', unit: 'quais', perPoint: 4, cap: 6500 },
  tetris: { name: 'Tetris', icon: 'blocks', unit: 'lignes', perPoint: 16, cap: 6500 },
  g2048: { name: '2048', icon: 'grid2048', unit: 'points', perPoint: 0.08, cap: 6500 },
  // Pomel Drive (nouveauté « drive » de la feuille de route) : contre-la-montre en 1 tour, score = timeBase − chrono
  // en centièmes (plus c'est haut, plus c'est rapide). timeBase 12 000 = 2 min ; max 9 000 = pas de tour sous 30 s
  // (le serveur en déduit aussi la durée minimale d'une partie).
  drive: { name: 'Pomel Drive', icon: 'car', unit: 'chrono', perPoint: 0.036, cap: 6500, timeBase: 12000, max: 9000, feature: 'drive' },
  // Défi du jour : même circuit et même voiture pour tout le monde, classement du jour à part
  drivedefi: { name: 'Drive · défi du jour', icon: 'car', unit: 'chrono', perPoint: 0.024, cap: 2600, timeBase: 12000, max: 9000, feature: 'drive' },
  // Drift (nouveauté « drive_ecuries ») : un tour, des points à la glisse. Rapporte aussi des points à l'écurie (ecuries.js).
  drivecourse: { name: 'Drive · course en direct', icon: 'car', unit: 'points', perPoint: 0.03, cap: 4000, max: 12000, feature: 'drive_ecuries' },
  // Course aux Pomelos (nouveauté « drive_pomelos ») : un tour avec des objets, voitures toutes égales
  drivepomelo: { name: 'Drive · Course aux Pomelos', icon: 'car', unit: 'points', perPoint: 0.03, cap: 4000, max: 12000, feature: 'drive_pomelos' },
  drivechase: { name: 'Drive · poursuite', icon: 'car', unit: 'points', perPoint: 0.02, cap: 4000, max: 40000, feature: 'drive_ecuries' },
  drivedrift: { name: 'Drive · drift', icon: 'car', unit: 'points', perPoint: 0.008, cap: 4000, max: 250000, feature: 'drive_ecuries' },
};
// Page de chaque jeu (#/…)
export const GAME_ROUTE = { drivepomelo: 'pomel-drive-pomelos', drivecourse: 'pomel-drive-course', drivechase: 'pomel-drive-poursuite', snake: 'serpent', rer: 'rer-runner', flappy: 'flappy', tetris: 'tetris', g2048: 'jeu-2048', drive: 'pomel-drive', drivedefi: 'pomel-drive-defi', drivedrift: 'pomel-drive-drift' };
// Affichage d'un score : chrono pour les contre-la-montre (« 2:58,40 »), nombre pour les autres
export function scoreText(game, score) {
  const g = GAMES[game];
  if (!g?.timeBase) return Math.round(score || 0).toLocaleString('fr-FR');
  const cs = Math.max(0, g.timeBase - (score || 0));
  return `${Math.floor(cs / 6000)}:${String(Math.floor(cs / 100) % 60).padStart(2, '0')},${String(cs % 100).padStart(2, '0')}`;
}
// Score avec son unité (« 12 fruits », « 2:58,40 »)
export const scoreLabel = (game, score) => (GAMES[game]?.timeBase ? scoreText(game, score) : `${Math.round(score || 0).toLocaleString('fr-FR')} ${GAMES[game]?.unit || ''}`);
export const WEEKLY_PRIZES = [3000, 2000, 1500];
export const WEEKLY_CONSOLATION = 750;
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
    case 'rer': return 20 + Math.round(p * 1.6);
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
