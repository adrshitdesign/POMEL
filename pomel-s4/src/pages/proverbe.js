import { icon } from '../lib/icons.js';
import { esc } from '../lib/dom.js';
import { dateShort } from '../lib/fmt.js';
import { act } from '../lib/store.js';
import { api } from '../api/index.js';
import { toastGain, zestBurst } from '../lib/ui.js';
import { avatarHtml, nameHtml } from '../lib/people.js';

export const EMOJIS = ['❤️', '😂', '😮', '👏', '🔥', '🤔', '💯'];

export default {
  async mount(el) {
    const draw = (p) => {
      el.innerHTML = `<div class="page">
        <div class="page-head"><span class="eyebrow">Proverbe du jour</span><h1 class="h1">Une phrase,<br><b>une personne, un jour.</b></h1>
        <p class="lead">Chaque matin, quelqu’un est tiré au sort pour partager une phrase. Inspirante, absurde ou très RER C : à toi de voir.</p></div>
        <section class="card pad-lg" style="gap:22px">
          <div class="row">${avatarHtml(p.author, 'lg')}<div class="stack" style="--gap:2px"><span class="label">Tiré·e au sort aujourd’hui</span>${nameHtml(p.author)}</div></div>
          ${p.text ? `<blockquote style="margin:0;font-size:clamp(26px,3.4vw,44px);line-height:1.15;letter-spacing:-0.02em;font-weight:300">« ${esc(p.text)} »</blockquote>
            <div class="reacts">${EMOJIS.map((e) => { const n = (p.reactions[e] || []).length; return `<button class="react ${p.my_reaction === e ? 'mine' : ''}" data-react="${e}" style="height:36px;font-size:16px;padding:0 12px">${e}${n ? ' ' + n : ''}</button>`; }).join('')}</div>`
          : p.mine ? `<form class="stack" data-form><label class="field"><span>C’est ton tour</span><textarea class="textarea" name="text" maxlength="220" placeholder="Le RER C arrive toujours. Juste pas aujourd’hui." required></textarea></label>
              <div class="row-between"><span class="hint">+500 Pomels pour le proverbe publié.</span><button class="btn btn-primary">${icon('quote')}Publier</button></div></form>`
          : `<p class="muted" style="font-size:20px">${esc(p.author?.pseudo || '')} n’a pas encore publié son proverbe. Patience.</p>`}
        </section>
        ${p.past?.length ? `<section class="section"><span class="eyebrow">Les jours d’avant</span><div class="grid" style="--min:280px">${p.past.map((x) => `<div class="card"><span class="label">${dateShort(x.day + 'T12:00:00')}</span><p style="font-size:19px;line-height:1.35">« ${esc(x.text)} »</p><span class="muted small">— ${esc(x.author?.pseudo || '')}</span></div>`).join('')}</div></section>` : ''}
      </div>`;
      el.querySelector('[data-form]')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const r = await act('proverbe_publish', { text: e.target.text.value }).catch(() => null);
        if (r) { toastGain(500, 'Proverbe publié'); zestBurst(); draw(r); }
      });
      el.querySelectorAll('[data-react]').forEach((b) => b.addEventListener('click', async () => { const r = await act('proverbe_react', { emoji: b.dataset.react }, { refresh: false }).catch(() => null); if (r) draw(r); }));
    };
    draw(await api.call('proverbe_today'));
  },
};
