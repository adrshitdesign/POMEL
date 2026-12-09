import { modal } from './ui.js';
import { api } from '../api/index.js';
import { store } from './store.js';
import { avatarHtml, nameHtml, titleHtml } from './people.js';
import { esc } from './dom.js';
import { icon } from './icons.js';

let cache = null, cacheAt = 0;
export async function players() {
  if (!cache || Date.now() - cacheAt > 30000) { cache = await api.call('profiles_list'); cacheAt = Date.now(); }
  return cache;
}

// Ouvre une liste de joueurs, renvoie le profil choisi (ou null)
export function pickPlayer({ title = 'Choisis un·e collègue', excludeMe = true } = {}) {
  return new Promise(async (resolve) => {
    let picked = null;
    const all = (await players()).filter((p) => !excludeMe || p.id !== store.me.id);
    const row = (p) => `<button class="pick-row" data-action="pick" data-id="${esc(p.id)}">${avatarHtml(p, 'sm')}<span class="grow" style="display:flex;flex-direction:column;align-items:flex-start;gap:2px">${nameHtml(p, { link: false })}${titleHtml(p)}</span>${icon('chevron')}</button>`;
    const m = modal({
      title,
      body: `<label class="field"><span>Rechercher</span><input class="input" data-action="input:filter" placeholder="Pseudo…" autocomplete="off"></label>
        <div class="pick-list" data-list>${all.map(row).join('')}</div>`,
      actions: {
        filter: (inp) => { const q = inp.value.trim().toLowerCase(); m.el.querySelector('[data-list]').innerHTML = all.filter((p) => p.pseudo.toLowerCase().includes(q)).map(row).join('') || '<p class="muted small">Personne.</p>'; },
        pick: (b, e, close) => { picked = all.find((p) => p.id === b.dataset.id); close(); },
      },
      onClose: () => resolve(picked),
    });
  });
}
