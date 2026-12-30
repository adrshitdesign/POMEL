// TCG Pomel : le jeu (src/games/tcg) vit dans un shadow root, ses styles et ceux du site ne se mélangent pas.
// Boosters, Déchiqueteuse, fabrication, decks et récompenses : décidés par le serveur (fonctions tcg_* du SQL).
import css from '../games/tcg/tcg.css?inline';
import cards from '../games/tcg/cards.json';
import { mount } from '../games/tcg/app.js';
import { act, store } from '../lib/store.js';
import { confirmBox } from '../lib/ui.js';
import { sfx } from '../lib/sfx.js';
import { setPref } from '../lib/prefs.js';

const call = (fn, args) => act(fn, args, { quiet: true, refresh: false });

export default {
  async mount(el) {
    el.innerHTML = '<div class="page tcg-page"><div data-tcg></div></div>';
    const st = await call('tcg_load').catch((e) => e);
    if (!st?.state) { el.innerHTML = '<div class="page"><div class="empty"></div></div>'; el.querySelector('.empty').textContent = st?.message || 'Chargement impossible. Réessaie dans un instant.'; return; }
    const shadow = el.querySelector('[data-tcg]').attachShadow({ mode: 'open' }), root = document.createElement('div');
    shadow.innerHTML = `<style>${css}</style>`; shadow.append(root);
    const app = await mount(root, {
      user: { id: store.me.id, pseudo: store.me.pseudo }, assetsBase: './tcg/', sfx, motionOn: () => setPref('motion', 'full'),
      loadState: async () => st.state, getBalance: async () => st.balance,
      open: (kind) => call('tcg_open', { kind }), craft: (card) => call('tcg_craft', { card }), shred: (card) => call('tcg_shred', { card }),
      decks: (decks) => call('tcg_decks', { decks }), duelStart: () => call('tcg_duel_start'), duelEnd: (result) => call('tcg_duel_end', { result }),
      confirm: (t) => confirmBox(t, { ok: 'Oui', danger: true }),
    }, { embedded: true, cards });
    return () => app.destroy();
  },
};
