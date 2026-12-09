import { api } from '../api/index.js';
import { bus, toastErr } from './ui.js';

export const store = { me: null, ready: false };

export async function refreshMe() {
  try {
    store.me = await api.call('me');
    bus.emit('me', store.me);
  } catch (e) { console.warn(e); }
  return store.me;
}

export function setBalance(balance) {
  if (store.me && typeof balance === 'number' && balance !== store.me.balance) {
    store.me.balance = balance;
    bus.emit('me', store.me);
  }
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
