// Archive de la saison 3 → SQL à coller dans Supabase.
// Usage : node scripts/import-s3.mjs export-firebase.json
// Sortie : supabase/s3_import.sql. Les anciens mots de passe y sont déjà
// hachés (bcrypt) : aucun mot de passe en clair ne quitte ce script.
// Le fichier reste ignoré par git par précaution.
import { readFileSync, writeFileSync } from 'node:fs';
import bcrypt from 'bcryptjs';

const file = process.argv[2];
if (!file) { console.error('Usage : node scripts/import-s3.mjs export-firebase.json'); process.exit(1); }
const db = JSON.parse(readFileSync(file, 'utf8'));
const SYSTEM = ['roipomel'];

export function buildArchive(db) {
  const accounts = Object.values(db.accounts || {}).filter((a) => a && a.name && !SYSTEM.includes(String(a.code).toLowerCase()) && !SYSTEM.includes(String(a.name).toLowerCase()));
  const codes = new Set(accounts.map((a) => a.code));
  const nameOf = Object.fromEntries(accounts.map((a) => [a.code, a.name]));
  const ranked = accounts.slice().sort((a, b) => (b.totalEarned || 0) - (a.totalEarned || 0));

  // Records et rang par jeu
  const GAMES = { snake: 'snake', tetris: 'tetris', g2048: 'g2048', flappy: 'flappy', dino: 'dino' };
  const best = {}, bestRank = {};
  for (const g of Object.keys(GAMES)) {
    const rows = Object.values(db[g + '_lb'] || {}).filter((x) => x && codes.has(x.code)).sort((a, b) => (b.score || 0) - (a.score || 0));
    rows.forEach((x, i) => { (best[x.code] ||= {})[g] = x.score || 0; (bestRank[x.code] ||= {})[g] = i + 1; });
  }

  // Combats PokePom : bilan et rival
  const duel = {};
  for (const b of Object.values(db.pokepom_battles || {})) {
    if (!b || b.status !== 'completed' || !b.p1 || !b.p2 || !b.winner) continue;
    const c1 = b.p1.code, c2 = b.p2.code;
    if (!codes.has(c1) || !codes.has(c2) || c1 === c2) continue;
    for (const [me, op, side] of [[c1, c2, 'p1'], [c2, c1, 'p2']]) {
      const r = ((duel[me] ||= {})[op] ||= { n: 0, w: 0 });
      r.n++; if (b.winner === side) r.w++;
    }
  }

  // Quêtes, Marché Noir
  const quetes = {}, ventes = {};
  for (const x of Object.values(db.quetes || {})) {
    if (!x) continue;
    if (codes.has(x.creatorCode)) (quetes[x.creatorCode] ||= { created: 0, done: 0 }).created++;
    if (x.status === 'done' && codes.has(x.targetCode)) (quetes[x.targetCode] ||= { created: 0, done: 0 }).done++;
  }
  for (const x of Object.values(db.marche_noir || {})) if (x && x.status === 'sold' && codes.has(x.sellerCode)) ventes[x.sellerCode] = (ventes[x.sellerCode] || 0) + 1;

  const FAV = { gift_surprise: 'gift', '2048': 'g2048', marche_noir: 'marche', seeds: 'jardin', pokepom_pvp: 'pokepom', pokepom_league: 'pokepom', battlepass_reroll: 'battlepass', dino: 'dino' };
  const num = (v) => Math.round((+v || 0) * 10) / 10;
  const TYPES = { circle: 'circle', rect: 'rect', triangle: 'tri', star: 'star', diamond: 'diamond' };
  const avatar = (av) => {
    const shapes = (av?.shapes || []).filter((s) => s && TYPES[s.type]).slice(0, 40).map((s) => ({
      t: TYPES[s.type], x: num(s.x / 2), y: num(s.y / 2), w: num((s.w || 40) / 2), h: num((s.h || 40) / 2),
      r: Math.round(+s.rotation || 0), c: /^#[0-9a-f]{3,8}$/i.test(s.color || '') ? s.color : '#E8843A', o: num(s.opacity ?? 1),
    }));
    return shapes.length ? { bg: '#1A1510', shapes } : null;
  };

  return accounts.map((a) => {
    const gains = (a.history || []).filter((h) => h && h.amount > 0).reduce((m, h) => ((m[h.type] = (m[h.type] || 0) + h.amount), m), {});
    const favRaw = Object.entries(gains).sort((x, y) => y[1] - x[1])[0]?.[0] || null;
    const pm = db.pommon?.[a.code] || {};
    const pvp = db.pokepom_pvp?.[a.code] || {};
    const rivals = Object.entries(duel[a.code] || {}).sort((x, y) => y[1].n - x[1].n);
    const totW = rivals.reduce((s, [, r]) => s + r.w, 0), totN = rivals.reduce((s, [, r]) => s + r.n, 0);
    const coll = Array.isArray(pm.collection) ? pm.collection.filter(Boolean).length : pm.collection ? Object.keys(pm.collection).length : 0;
    const custom = Object.values(a.customTitles || {}).filter((t) => t && t.name && t.type !== 'badge').map((t) => (String(t.name).length > 48 ? String(t.name).slice(0, 47) + "…" : String(t.name))).slice(0, 4);
    const wrapped = {
      earned: a.totalEarned || 0, spent: a.totalSpent || 0, spins: a.totalSpins || 0,
      rank: ranked.indexOf(a) + 1, players: ranked.length, fav: favRaw ? (FAV[favRaw] || favRaw) : null,
      best: best[a.code] || {}, best_rank: bestRank[a.code] || {},
      titles: (a.ownedTitles || []).length, custom_titles: custom,
      streak_max: a.streak?.days || 0, bp: a.battlepass?.palier || 0,
      verger: db.clicker?.[a.code]?.seeds || 0,
      quetes: quetes[a.code] || { created: 0, done: 0 }, ventes: ventes[a.code] || 0,
      pokepom: {
        collection: coll, captures: pm.totalCaptures || 0, wins: pm.totalBattlesWon || 0,
        badges: new Set((pm.badges || []).map((b) => String(b).normalize('NFD').replace(/[̀-ͯ]/g, ''))).size,
        elo: pvp.elo || 0, pvp_n: totN, pvp_w: totW,
        rival: rivals[0] ? { name: nameOf[rivals[0][0]], n: rivals[0][1].n, w: rivals[0][1].w } : null,
      },
      avatar: avatar(a.avatar),
    };
    return { pseudo: a.name, pw: a.password || a.code, wrapped };
  });
}

const rows = buildArchive(db);
const q = (v) => `'${String(v).replace(/'/g, "''")}'`;
writeFileSync(new URL('../supabase/s3_import.sql', import.meta.url), `-- Archive saison 3 (${rows.length} comptes, mots de passe hachés). Coller dans Supabase → SQL Editor → Run, après schema.sql.
insert into s3_archive (pseudo_lower, pseudo, pw_hash, wrapped) values
${rows.map((r) => `  (${q(r.pseudo.toLowerCase())}, ${q(r.pseudo)}, ${q(bcrypt.hashSync(String(r.pw), 10).replace(/^\$2b\$/, '$2a$'))}, ${q(JSON.stringify(r.wrapped))}::jsonb)`).join(',\n')}
on conflict (pseudo_lower) do update set wrapped = excluded.wrapped, pseudo = excluded.pseudo;
`);
// Résumé sans données sensibles
console.log(`supabase/s3_import.sql écrit (${rows.length} comptes)`);
console.log(`avec avatar : ${rows.filter((r) => r.wrapped.avatar).length}, avec rival PokePom : ${rows.filter((r) => r.wrapped.pokepom.rival).length}`);
if (process.env.S3_PREVIEW) console.log(JSON.stringify(rows.slice(0, 2).map((r) => ({ pseudo: r.pseudo, wrapped: { ...r.wrapped, avatar: !!r.wrapped.avatar } })), null, 1));
