// La guerre des écuries (Pomel Drive) : chaque groupe est une écurie. Classement de la semaine, mes points, couleurs, championne.
import { icon } from '../lib/icons.js';
import { esc } from '../lib/dom.js';
import { nf } from '../lib/fmt.js';
import { act, store } from '../lib/store.js';
import { api } from '../api/index.js';
import { modal, toast } from '../lib/ui.js';
import { avatarHtml, groupEmblem } from '../lib/people.js';
import { helpBtn } from '../lib/help.js';
import { isOpen } from '../lib/features.js';
import { modesHtml, modeShown } from '../games/drive/modes.js';
import { ECURIE_MODES as ALL_MODES, PRIZE, KEEP, ACCENTS, TEAM_STYLES, teamColors } from '../games/drive/ecuries.js';

const BASES = ['#1C2340', '#7A1F33', '#12402E', '#2A1B52', '#F4EFE6', '#101317', '#B8442C', '#1F5C8A'];
const ord = (n) => (n === 1 ? '1re' : `${n}e`);
// Petite voiture vue de côté, aux couleurs de l'écurie
export function carSvg(c, cls = '') {
  const id = `ec${Math.random().toString(36).slice(2, 8)}`;
  const deco = c.motif === 'damier' ? Array.from({ length: 14 }, (_, i) => `<rect x="${60 + i * 9}" y="${i % 2 ? 41 : 47}" width="9" height="6"/>`).join('') : c.motif === 'bandes' ? '<rect x="0" y="43" width="200" height="6"/>' : '';
  return `<svg class="ec-car ${cls}" viewBox="0 0 200 74" aria-hidden="true"><defs><clipPath id="${id}"><path d="M10 52c0-12 5-17 22-20l24-4C68 16 78 11 98 11h26c18 0 28 6 40 18l18 4c8 2 10 8 10 19v4H10z"/></clipPath></defs>
    <g clip-path="url(#${id})"><rect width="200" height="74" fill="#d9dbe0"/><path d="M0 74V40h112L142 0h58v74z" fill="${c.c1}"/><path d="M0 40v-5h107L132 0h10l-30 40z" fill="${c.c2}"/><g fill="${c.c2}">${deco}</g></g>
    <path d="M62 29c10-10 18-13 34-13h2v14H62zM103 16h20c14 0 21 4 31 14h-51z" fill="#11161b" opacity=".88"/><g fill="#14161a"><circle cx="46" cy="56" r="14"/><circle cx="156" cy="56" r="14"/></g><g fill="#c9ccd2"><circle cx="46" cy="56" r="7.5"/><circle cx="156" cy="56" r="7.5"/></g></svg>`;
}

export default {
  async mount(el) {
    const ECURIE_MODES = ALL_MODES.filter((m) => modeShown(m.route));
    let B = null, vit = null; // vit : la vitrine 3D affichée
    const show3d = () => {
      vit?.then((v) => v?.dispose()); const cv = el.querySelector('[data-vit]'), c = B.champion; if (!cv) return;
      vit = import('../games/drive/vitrine.js').then((m) => m.createVitrine(cv, { team: c, calm: matchMedia('(prefers-reduced-motion: reduce)').matches })).then((v) => { cv.classList.add('on'); return v; })
        .catch(() => { cv.closest('.ec-vit').innerHTML = carSvg(c ? teamColors(c) : { c1: '#C9A227', c2: '#F4EFE6', motif: 'bandes' }); return null; }); // pas de 3D sur cet appareil : le dessin
    };
    const end = () => { const d = new Date(), n = (8 - (d.getDay() || 7)) % 7 || 7; return n === 1 ? 'demain à minuit' : `dans ${n} jours`; };
    const rules = `<p class="small">Ton groupe est ton écurie. Chaque partie de ${ECURIE_MODES.map((m) => m.name).join(', ')} rapporte de 1 à 100 points.</p>
      <p class="small">Seuls comptent tes ${KEEP} meilleurs résultats de la semaine dans chaque mode, et les ${KEEP} meilleurs pilotes de l’écurie. Pas besoin d’y passer la soirée, ni d’être cinq.</p>
      <p class="small">Le lundi, l’écurie en tête gagne ${nf(PRIZE)} Pomels dans sa cagnotte. Il faut au moins deux pilotes.</p>
      <p class="small">Ses pilotes gardent aussi la voiture de championne pendant une semaine. Puis elle est remise en jeu.</p>`;
    // la voiture de championne sur son podium : aux couleurs de l'écurie qui la garde, ou en or si elle est à prendre
    const champ = (c) => { const t = c && teamColors(c); return `<section class="card ec-champ" ${c ? `style="--c1:${esc(t.c1)};--c2:${esc(t.c2)}"` : ''}><div class="ec-vit"><canvas data-vit role="img" aria-label="La voiture de championne${c ? `, aux couleurs de ${esc(c.name)}` : ''}. Glisse pour la faire tourner."></canvas></div>
      <div class="stack" style="--gap:8px"><span class="eyebrow">${c ? 'Championne de la semaine passée' : 'À gagner cette semaine'}</span><h2 class="h3">${c ? esc(c.name) : 'La voiture de championne'}</h2>
      <span class="muted small">${c ? `${nf(c.pts)} points. ${c.mine ? 'Elle est dans ton garage jusqu’à lundi.' : 'Ses pilotes roulent avec cette voiture jusqu’à lundi. Prends-la-leur.'}` : `L’écurie en tête lundi la conduit pendant une semaine, avec ${nf(PRIZE)} Pomels dans sa cagnotte.`}</span>${c?.mine ? `<a class="btn btn-primary btn-sm" style="justify-self:start;align-self:flex-start" href="#/pomel-drive">${icon('car')}La conduire</a>` : ''}</div></section>`; };
    const mine = (g) => {
      const chief = g.owner_id === store.me.id, me = Object.fromEntries(ECURIE_MODES.map((m) => [m.id, B.mine.filter((x) => x.mode === m.id)])), up = B.list[B.list.indexOf(g) - 1];
      return `<section class="card pad-lg stack" style="--gap:18px"><div class="row-between"><div class="row" style="gap:16px">${carSvg(teamColors(g))}<div class="stack" style="--gap:4px"><span class="label">Ton écurie</span><h2 class="h3">${esc(g.name)}</h2><span class="muted small">${g.rank ? `${ord(g.rank)} cette semaine${g.rank > 1 && up ? ` · encore ${nf(up.pts - g.pts + 1)} pts pour passer ${esc(up.name)}` : ''}` : 'Pas encore de points cette semaine'}</span></div></div>
        <div class="row">${chief ? `<button class="btn btn-ghost btn-sm" data-livery>${icon('palette')}Couleurs</button>` : ''}<b class="ec-pts tnum">${nf(g.pts)}<small>pts</small></b></div></div>
        <div class="grid" style="--min:240px">${ECURIE_MODES.map((m) => `<div class="stack" style="--gap:8px"><div class="row-between"><b>${m.name}</b><a class="btn btn-primary btn-sm" href="#/${m.route}">${icon('play')}Courir</a></div>
          <div class="ec-slots">${Array.from({ length: KEEP }, (_, i) => { const r = me[m.id][i]; return `<span class="${r ? 'on' : ''}" title="${r ? `${nf(r.score)} ${m.unit}` : 'Résultat libre'}"><b>${r ? r.pts : '–'}</b><i style="width:${r ? r.pts : 0}%"></i></span>`; }).join('')}</div>
          <span class="muted xsmall">${me[m.id].length < KEEP ? `Encore ${KEEP - me[m.id].length} résultat${KEEP - me[m.id].length > 1 ? 's' : ''} à poser. ` : `Fais mieux que ${me[m.id].at(-1).pts} pour gagner des points. `}100 points à ${nf(m.full)}.</span></div>`).join('')}</div>
        <ul class="list">${g.members.map((p) => { const r = g.pilots.filter((x) => x.user_id === p.id), t = r.reduce((a, x) => a + x.pts, 0), on = r.some((x) => x.counted); return { p, t, on }; }).sort((a, b) => b.t - a.t).map(({ p, t, on }) => `<li class="${p.id === store.me.id ? 'me' : ''}">${avatarHtml(p, 'sm')}<span class="li-main">${esc(p.pseudo)}<span class="muted xsmall">${!t ? 'N’a pas encore couru' : on ? 'Compte pour l’écurie' : 'Remplaçant : hors des 3 meilleurs'}</span></span><b class="tnum">${nf(t)}</b></li>`).join('')}</ul></section>`;
    };
    const draw = () => {
      const g = B.list.find((x) => x.id === B.group_id), top = Math.max(1, B.list[0]?.pts || 0);
      el.innerHTML = `<div class="page" style="gap:28px"><div class="row-between"><div class="stack" style="--gap:10px"><span class="eyebrow">Pomel Drive</span><h1 class="h2 gn-hide">La guerre des <b>écuries</b></h1>${modesHtml('ecuries')}</div><div class="row"><span class="tag">Fin ${end()}</span>${helpBtn(rules)}</div></div>
        ${g ? mine(g) : `<section class="card pad-lg stack" style="--gap:10px"><h2 class="h3">Il te faut une écurie</h2><p class="muted">Ton groupe devient ton écurie. ${isOpen('groupes') ? 'Rejoins-en un, ou fonde le tien.' : 'Les groupes ouvriront bientôt ; en attendant, tu peux déjà courir pour toi.'}</p><div class="row">${isOpen('groupes') ? `<a class="btn btn-primary" href="#/groupes">${icon('group')}Voir les groupes</a>` : ''}<a class="btn btn-ghost" href="#/pomel-drive-drift">${icon('play')}Essayer le drift</a></div></section>`}
        ${champ(B.champion)}
        <section class="section"><span class="eyebrow">Classement de la semaine · ${nf(PRIZE)} Pomels pour la première</span><ol class="ec-list">${B.list.map((x) => { const c = teamColors(x); return `<li class="${x.id === B.group_id ? 'me' : ''}" style="--c1:${esc(c.c1)};--c2:${esc(c.c2)}"><span class="rank r${x.rank || 9}">${x.rank || '–'}</span>${carSvg(c)}<span class="ec-n"><b>${groupEmblem(x)}${esc(x.name)}</b><span class="ec-bar"><i style="width:${(x.pts / top) * 100}%"></i></span></span><b class="tnum">${nf(x.pts)}</b></li>`; }).join('') || '<li class="muted">Aucune écurie pour l’instant.</li>'}</ol></section></div>`;
    };
    const load = async () => {
      const r = await api.call('ecurie_board').catch((e) => e);
      if (r instanceof Error || !r?.list) { el.innerHTML = `<div class="page"><p class="muted">${esc(r?.message || 'Impossible de charger les écuries. Réessaie.')}</p></div>`; return; }
      B = r; draw(); show3d();
    };
    el.addEventListener('click', (e) => {
      if (!e.target.closest('[data-livery]')) return;
      const g = B.list.find((x) => x.id === B.group_id), c = { ...teamColors(g) };
      const sw = (k, list, label) => `<div class="stack" style="--gap:8px"><span class="label">${label}</span><div class="ec-sws" role="radiogroup" aria-label="${label}">${list.map((x) => `<button class="${c[k].toLowerCase() === x.toLowerCase() ? 'on' : ''}" role="radio" aria-checked="${c[k].toLowerCase() === x.toLowerCase()}" data-action="set" data-k="${k}" data-v="${x}" aria-label="${label} ${x}" style="background:${x}"></button>`).join('')}</div></div>`;
      const body = () => `<div class="stack" style="--gap:18px"><div class="ec-prev">${carSvg(c)}</div>${sw('c1', BASES, 'Couleur principale')}${sw('c2', ACCENTS, 'Deuxième couleur')}
        <div class="stack" style="--gap:8px"><span class="label">Style</span><div class="pills">${TEAM_STYLES.map(([id, n]) => `<button class="pill ${c.motif === id ? 'on' : ''}" data-action="set" data-k="motif" data-v="${id}">${n}</button>`).join('')}</div></div>
        <p class="muted small">Tes pilotes les portent en cochant « Couleurs de l’écurie » au garage.</p><button class="btn btn-primary" data-action="save">Valider</button></div>`;
      const m = modal({ title: 'Les couleurs de <b>l’écurie</b>', body: body(), actions: {
        set: (b) => { c[b.dataset.k] = b.dataset.v; m.set(body()); },
        save: async (b, ev, close) => { if (await act('ecurie_livery', c, { refresh: false }).catch(() => null)) { close(); toast('Nouvelles couleurs en piste.', { ico: 'palette' }); load(); } },
      } });
    });
    await load();
    return () => { vit?.then((v) => v?.dispose()); vit = null; };
  },
};
