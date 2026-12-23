import { api } from '../api/index.js';
import { bus, toastErr } from './ui.js';

export const store = { me: null, ready: false };

// Solde retenu : pendant une animation de tirage, le gain est déjà versé par le serveur mais rien ne bouge
// à l'écran (solde, bocal, pastilles) tant que le résultat n'est pas dévoilé.
let held = 0, waiting = null;
export function holdMe() {
  held++;
  let done = false;
  return () => {
    if (done) return;
    done = true; held--;
    if (!held && waiting) { store.me = waiting; waiting = null; bus.emit('me', store.me); }
  };
}
const publish = (me) => { if (held) { waiting = me; return; } store.me = me; bus.emit('me', me); };

export async function refreshMe() {
  try {
    publish(await api.call('me'));
  } catch (e) { console.warn(e); }
  return store.me;
}

export function setBalance(balance) {
  const me = waiting || store.me;
  if (me && typeof balance === 'number' && balance !== me.balance) publish({ ...me, balance });
}

// Appel serveur + gestion d'erreur standard. Rafraîchit le profil si demandé.
export async function act(name, args, { refresh = true, quiet = false } = {}) {
  try {
    const out = await api.call(name, args);
    if (out && typeof out === 'object' && typeof out.balance === 'number') setBalance(out.balance);
    if (refresh) refreshMe();
    bus.emit('acted', name);
    return out;
  } catch (e) {
    if (!quiet) toastErr(e.userFacing ? e.message : 'Oups, ça n’a pas marché. Réessaie dans un instant.');
    if (!e.userFacing) console.error(e);
    throw e;
  }
}

// Variante qui ne lève pas : renvoie null en cas d'erreur
export async function tryAct(name, args, opts) {
  try { return await act(name, args, opts); } catch { return null; }
}
