import { icon } from '../lib/icons.js';
import { esc } from '../lib/dom.js';
import { nf } from '../lib/fmt.js';
import { store } from '../lib/store.js';
import { api } from '../api/index.js';
import { toast, zestBurst } from '../lib/ui.js';
import { offerS3, segPath } from './login.js';
import { GAMES, SHOP_BY_ID, s3TitlesFor, scoreText } from '../data/catalog.js';
import { avatarSvg } from '../lib/people.js';
import { isOpen, isPrelaunch } from '../lib/features.js';
import { TEAMS } from '../data/network.js';

const BG = [
  'radial-gradient(60% 60% at 80% 20%, rgba(245,207,74,.35), transparent 70%), radial-gradient(50% 50% at 10% 90%, rgba(255,124,134,.3), transparent 70%)',
  'radial-gradient(70% 60% at 20% 10%, rgba(255,124,134,.4), transparent 70%)',
  'radial-gradient(70% 70% at 90% 90%, rgba(134,209,154,.35), transparent 70%)',
  'radial-gradient(60% 60% at 50% 0%, rgba(157,182,255,.35), transparent 70%)',
  'radial-gradient(60% 60% at 0% 50%, rgba(245,207,74,.4), transparent 70%), radial-gradient(40% 40% at 100% 100%, rgba(134,209,154,.25), transparent 70%)',
];
const SOURCES = { roulette: 'la roulette', snake: 'le Serpent', rer: 'le RER Runner', flappy: 'Flappy', tetris: 'Tetris', g2048: '2048', quete: 'les quêtes', mission: 'les missions', bet: 'les paris', weekly: 'les classements hebdo', streak: 'ta série', battlepass: 'le Battle Pass', carriere: 'la Carrière', hotel: 'l’Hôtel des Ventes', marche: 'le Marché Noir', jardin: 'le Verger', pokepom: 'PokePom', gift: 'les cadeaux', transfer: 'les virements', welcome: 'le bonus de bienvenue', veteran: 'ton retour de vétéran', dino: 'le Dino Run', group: 'ton groupe', g2048: '2048', jardin: 'le Verger' };

export default {
  async mount(el, { arg }) {
    const season = arg === 's3' ? 's3' : 's4';
    const me = store.me;
    el.innerHTML = `<div class="page" style="gap:28px">
      <div class="row-between"><div class="stack" style="--gap:10px"><span class="eyebrow">Pomel Wrapped</span><h1 class="h2">Ta saison <b>en résumé.</b></h1></div>
      ${isPrelaunch() ? '' : `<div class="pills"><a class="pill ${season === 's4' ? 'on' : ''}" href="#/wrapped/s4">Saison 4</a><a class="pill ${season === 's3' ? 'on' : ''}" href="#/wrapped/s3">Saison 3</a></div>`}</div>
      <div data-host></div>
    </div>`;
    const host = el.querySelector('[data-host]');
    if (season === 's3' && !me.s3) {
      host.innerHTML = `<div class="empty" style="padding:64px 24px">${icon('wrapped')}<span>Pour voir ton Wrapped de la saison 3, relie ton ancien compte.</span><button class="btn btn-primary" data-link>${icon('star')}Relier mon compte S3</button></div>`;
      host.querySelector('[data-link]').addEventListener('click', () => offerS3());
      return;
    }
    const w = await api.call('wrapped', { season }).catch(() => null);
    if (!w) { host.innerHTML = `<div class="empty">${icon('info')}<span>Wrapped indisponible pour l’instant.</span></div>`; return; }
    const slides = season === 's3' ? s3Slides(w) : s4Slides(w);
    let i = 0, timer = null, paused = false;
    const DUR = 6000;
    host.innerHTML = `<div class="wrapped" style="--wr-dur:${DUR}ms">
      <div class="wr-bars">${slides.map(() => '<i><b></b></i>').join('')}</div>
      <div class="wr-bg" data-bg></div>
      <div data-slide style="flex:1;display:flex;flex-direction:column"></div>
      <div class="wr-nav"><button data-prev aria-label="Précédent"></button><button data-next aria-label="Suivant"></button></div>
    </div>
    <div class="row-between"><span class="muted small">Touche à droite pour avancer, à gauche pour revenir. Maintiens pour mettre en pause.</span>
    <button class="btn btn-ghost btn-sm" data-share>${icon('copy')}Copier mon résumé</button></div>`;
    const show = (n) => {
      i = Math.max(0, Math.min(slides.length - 1, n));
      host.querySelectorAll('.wr-bars i').forEach((b, k) => { b.className = k < i ? 'done' : k === i ? 'now' : ''; b.firstChild.style.animation = 'none'; void b.offsetWidth; b.firstChild.style.animation = ''; });
      host.querySelector('[data-bg]').style.background = BG[i % BG.length];
      host.querySelector('[data-slide]').innerHTML = `<div class="wr-slide">${slides[i]}</div>`;
      if (i === slides.length - 1) zestBurst(innerWidth / 2, innerHeight / 2, 40);
      clearTimeout(timer);
      if (i < slides.length - 1) timer = setTimeout(() => { if (!paused) show(i + 1); }, DUR);
    };
    host.querySelector('[data-next]').addEventListener('click', () => show(i + 1));
    host.querySelector('[data-prev]').addEventListener('click', () => show(i - 1));
    const wr = host.querySelector('.wrapped');
    wr.addEventListener('pointerdown', () => { paused = true; wr.querySelectorAll('.wr-bars i.now b').forEach((b) => (b.style.animationPlayState = 'paused')); });
    wr.addEventListener('pointerup', () => { paused = false; wr.querySelectorAll('.wr-bars i.now b').forEach((b) => (b.style.animationPlayState = 'running')); });
    host.querySelector('[data-share]').addEventListener('click', async () => {
      const txt = season === 's3'
        ? `Pomel Wrapped S3 — ${w.pseudo}\n${nf(w.earned)} Pomels gagnés · ${w.spins} tours de roulette · #${w.rank} sur ${w.players}`
        : `Pomel Wrapped S4 — ${w.pseudo}\n${nf(w.earned)} Pomels gagnés · #${w.rank} sur ${w.players}${isOpen('battlepass') ? ` · Battle Pass ${w.bp}/100` : ''}${isOpen('carriere') ? ` · ${w.carriere} carrières` : ''}`;
      try { await navigator.clipboard.writeText(txt); toast('Résumé copié.', { ico: 'copy' }); } catch { toast(esc(txt)); }
    });
    show(0);
    return () => clearTimeout(timer);
  },
};

const big = (v) => `<div class="wr-big">${v}</div>`;
const slice = `<svg class="wr-slice" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="98" fill="#F5CF4A"/><circle cx="100" cy="100" r="90" fill="#F6EBD3"/><path d="${segPath(100, 100, 82, 11, 0.045)}" fill="#FF7C86"/></svg>`;

function s4Slides(w) {
  const best = Object.entries(w.best || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const S = [
    `${slice}<span class="eyebrow">Saison 4 · Agrume</span><h2 class="display">${esc(w.pseudo)},<br><b>voilà ta saison.</b></h2><p class="lead">Elle n’est pas finie. Ton Wrapped se met à jour tous les jours.</p>`,
    `<span class="eyebrow">Pomels gagnés</span>${big(nf(w.earned))}<p class="lead">Et ${nf(w.spent)} dépensés. Il en reste ${nf(w.balance)} dans le bocal.</p>`,
    `<span class="eyebrow">Classement</span>${big('#' + w.rank)}<p class="lead">sur ${w.players} joueurs, au total des Pomels gagnés.${w.fav_source ? ` Ta meilleure source : ${esc(SOURCES[w.fav_source] || w.fav_source)}.` : ''}</p>`,
    `<span class="eyebrow">Roulette et série</span>${big(w.spins)}<p class="lead">tours de pomelo. Série en cours : ${w.streak} jour${w.streak > 1 ? 's' : ''}.</p>`,
  ];
  if (best.length) S.push(`<span class="eyebrow">Tes records</span><div class="stack" style="--gap:14px">${best.slice(0, 4).map(([g, v]) => `<div class="row-between" style="font-size:clamp(22px,3vw,34px);border-bottom:1px solid var(--line);padding-bottom:10px"><span class="l">${GAMES[g]?.name || g}</span><b class="tnum">${GAMES[g]?.timeBase ? scoreText(g, v) : `${nf(v)} <span class="muted" style="font-weight:300;font-size:.6em">${GAMES[g]?.unit || ''}</span>`}</b></div>`).join('')}</div>`);
  if (isOpen('carriere')) S.push(`<span class="eyebrow">Carrière</span>${big(w.carriere)}<p class="lead">carrière${w.carriere > 1 ? 's' : ''} classée${w.carriere > 1 ? 's' : ''}.${w.top_fin ? ` Ta fin la plus fréquente : « ${esc(w.top_fin)} ».` : ''}</p>`);
  if (w.team && isOpen('conquete')) S.push(`<span class="eyebrow">Conquête</span>${big(w.captures)}<p class="lead">gare${w.captures > 1 ? 's' : ''} rachetée${w.captures > 1 ? 's' : ''} pour <b style="color:${TEAMS[w.team].color}">${esc(TEAMS[w.team].name)}</b>.</p>`);
  if (isOpen('battlepass')) S.push(`<span class="eyebrow">Battle Pass</span>${big(w.bp + '<span class="faint" style="font-weight:300">/100</span>')}<p class="lead">${w.titles} titre${w.titles > 1 ? 's' : ''} dans ta collection.</p>`);
  S.push(`${slice}<span class="eyebrow">À suivre</span><h2 class="display">La saison<br><b>continue.</b></h2><p class="lead">Rendez-vous demain à 9h15 pour la roulette.</p>`);
  return S;
}
function s3Slides(w) {
  const best = Object.entries(w.best || {}).filter(([, v]) => v > 0).sort((a, b) => (w.best_rank?.[a[0]] || 99) - (w.best_rank?.[b[0]] || 99));
  const pk = w.pokepom && typeof w.pokepom === 'object' ? w.pokepom : { collection: w.pokepom || 0 };
  const titles = s3TitlesFor(w.rank).map((id) => SHOP_BY_ID[id]?.name).filter(Boolean);
  const gname = (g) => GAMES[g]?.name || (g === 'dino' ? 'Dino Run' : g);
  const stat = (v, l) => `<div class="wr-stat"><b class="tnum">${v}</b><span>${l}</span></div>`;
  const S = [
    `<div class="wr-avatar">${avatarSvg(w.avatar || null, w.pseudo)}</div><span class="eyebrow">Saison 3 · All Star</span><h2 class="display">Bon retour,<br><b>${esc(w.pseudo)}.</b></h2><p class="lead">Voilà ce que tu as laissé derrière toi.</p>`,
    `<span class="eyebrow">Pomels gagnés en S3</span>${big(nf(w.earned))}<p class="lead">Classé·e <b>#${w.rank}</b> sur ${w.players}.${w.spent ? ` Et ${nf(w.spent)} Pomels claqués en route.` : ''}</p>`,
    `<span class="eyebrow">Roulette</span>${big(w.spins)}<p class="lead">tours de roulette.${w.fav ? ` Ta plus grosse source de Pomels : ${esc(SOURCES[w.fav] || w.fav)}.` : ''}</p>`,
  ];
  if (best.length) S.push(`<span class="eyebrow">Tes records S3</span><div class="stack" style="--gap:14px">${best.map(([g, v]) => { const r = w.best_rank?.[g]; return `<div class="row-between wr-rec ${r === 1 ? 'gold' : ''}"><span class="l">${gname(g)}${r ? ` <span class="wr-rk">#${r}</span>` : ''}</span><b class="tnum">${nf(v)}</b></div>`; }).join('')}</div>${best.some(([g]) => w.best_rank?.[g] === 1) ? '<p class="lead">Un record de la saison est à ton nom.</p>' : ''}`);
  if (pk.collection || pk.wins) {
    const rv = pk.rival;
    S.push(`<span class="eyebrow">PokePom</span>${big(pk.collection)}<p class="lead">PokePom dans ta collection${pk.badges ? `, ${pk.badges} badge${pk.badges > 1 ? 's' : ''} d’arène` : ''}${pk.wins ? ` et ${nf(pk.wins)} combats gagnés` : ''}.</p>${pk.pvp_n ? `<div class="wr-stats">${stat(pk.elo || '–', 'Elo PvP')}${stat(`${pk.pvp_w}-${pk.pvp_n - pk.pvp_w}`, 'bilan PvP')}</div>` : ''}`);
    if (rv) S.push(`<span class="eyebrow">Ton rival</span><h2 class="display"><b>${esc(rv.name)}</b></h2><p class="lead">${rv.n} combats PvP l’un contre l’autre. ${rv.w > rv.n - rv.w ? `Tu mènes ${rv.w} à ${rv.n - rv.w}.` : rv.w === rv.n - rv.w ? `Égalité parfaite, ${rv.w} partout.` : `Il ou elle mène ${rv.n - rv.w} à ${rv.w}. Revanche en S4 ?`}</p>`);
  }
  S.push(`<span class="eyebrow">Collection</span>${big(w.titles)}<p class="lead">titres, couleurs et bannières.</p>${(w.custom_titles || []).length ? `<div class="wr-quotes">${w.custom_titles.map((t) => `<span>« ${esc(t)} »</span>`).join('')}</div>` : ''}`);
  const extra = [w.bp ? stat(w.bp, 'paliers de Battle Pass') : '', w.verger ? stat(nf(w.verger), 'graines au Verger') : '', w.quetes?.created ? stat(w.quetes.created, 'quêtes lancées') : '', w.quetes?.done ? stat(w.quetes.done, 'quêtes réussies') : '', w.ventes ? stat(w.ventes, 'ventes au Marché Noir') : '', w.streak_max > 1 ? stat(w.streak_max, 'jours de série') : ''].filter(Boolean);
  if (extra.length) S.push(`<span class="eyebrow">Et aussi</span><div class="wr-stats">${extra.join('')}</div>`);
  S.push(`${slice}<span class="eyebrow">Vétéran</span><h2 class="display">${titles.length ? 'Les titres sont' : 'Le titre est'}<br><b>à toi.</b></h2><p class="lead">${['Vétéran All Star', ...titles].map((t) => `« ${esc(t)} »`).join(', ')} ${titles.length ? 'sont' : 'est'} dans ton profil. Équipe-${titles.length ? 'les' : 'le'}.</p>`);
  return S;
}
