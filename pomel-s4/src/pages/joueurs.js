import { icon } from '../lib/icons.js';
import { esc } from '../lib/dom.js';
import { nf, timeAgo } from '../lib/fmt.js';
import { api } from '../api/index.js';
import { avatarHtml, nameHtml, titleHtml, bannerClass } from '../lib/people.js';

export default {
  async mount(el) {
    el.innerHTML = `<div class="page">
      <a class="btn btn-quiet btn-sm" href="#/classements" style="align-self:flex-start">${icon('back')}Retour au classement</a>
      <div class="page-head"><span class="eyebrow">Joueurs</span><h1 class="h1">Tout l’étage,<br><b>en un coup d’œil.</b></h1></div>
      <label class="field" style="max-width:420px"><span>Rechercher</span><input class="input" data-q placeholder="Pseudo…"></label>
      <div class="grid" style="--min:260px" data-list></div>
    </div>`;
    const all = await api.call('profiles_list');
    const draw = (q = '') => {
      const rows = all.filter((p) => p.pseudo.toLowerCase().includes(q.toLowerCase()));
      el.querySelector('[data-list]').innerHTML = rows.map((p) => `<a class="card hover pcard ${bannerClass(p)}" href="#/joueur/${esc(p.id)}" style="color:inherit">
        <div class="row" style="flex-wrap:nowrap">${avatarHtml(p, 'lg')}<div class="stack grow" style="--gap:4px">${nameHtml(p, { link: false })}${titleHtml(p)}</div></div>
        <div class="row-between"><span class="mono xsmall muted">${p.group ? esc(p.group.name.toUpperCase()) : 'SANS GROUPE'}</span><b class="tnum small">${nf(p.balance)} <span class="muted" style="font-weight:400">Pomels</span></b></div>
      </a>`).join('') || `<div class="empty">${icon('search')}<span>Personne avec ce pseudo.</span></div>`;
    };
    draw();
    el.querySelector('[data-q]').addEventListener('input', (e) => draw(e.target.value));
  },
};
