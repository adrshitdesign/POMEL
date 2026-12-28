// Défier quelqu'un sur un jeu à score : la même fenêtre partout (profil, classements, fin de partie)
import { icon } from './icons.js';
import { esc } from './dom.js';
import { act, store } from './store.js';
import { api } from '../api/index.js';
import { modal, toast } from './ui.js';
import { releasedGames } from './features.js';
import { pickPlayer } from './picker.js';
import { scoreLabel } from '../data/catalog.js';

export async function openDuel(p, game = null) {
  if (!p) p = await pickPlayer({ title: 'Défier qui ?' });
  if (!p) return;
  const best = (await api.call('profile_get', { id: store.me.id }).catch(() => null))?.best || {};
  // on ne peut défier que sur un jeu où on a déjà un score : c'est lui, la cible
  const list = releasedGames().filter(([g]) => best[g] > 0);
  if (!list.length) { toast('Fais d’abord un score à un jeu : c’est lui que l’autre devra battre.', { ico: 'info' }); return; }
  const sel = list.some(([g]) => g === game) ? game : list[0][0];
  modal({
    title: `Défier <b>${esc(p.pseudo)}</b>`,
    body: `<form class="stack" data-action="submit:send"><p class="muted small">Ton meilleur score devient la cible. ${esc(p.pseudo)} a 24 h pour le battre : s’il y arrive, il empoche 150 Pomels et le double de ta mise. Sinon, ta mise te revient.</p>
      <label class="field"><span>Jeu et score à battre</span><select class="input" name="game">${list.map(([g, d]) => `<option value="${g}" ${g === sel ? 'selected' : ''}>${esc(d.name)} · ${esc(scoreLabel(g, best[g]))}</option>`).join('')}</select></label>
      <label class="field"><span>Mise (facultatif, 2 000 max)</span><input class="input" type="number" name="stake" min="0" max="2000" step="50" value="0"></label>
      <div class="row" style="justify-content:flex-end"><button class="btn btn-primary">${icon('trophy')}Lancer le défi</button></div></form>`,
    actions: { send: async (f, e, close) => { const r = await act('duel_create', { to: p.id, game: f.game.value, stake: +f.stake.value || 0 }).catch(() => null); if (r) { toast(`Défi lancé : ${scoreLabel(f.game.value, r.target)} à battre.`, { ico: 'trophy' }); close(); } } },
  });
}
