// Client unique : même interface en mode démo et en mode Supabase.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config.js';
import { bus } from '../lib/ui.js';

export const MODE = SUPABASE_URL && SUPABASE_ANON_KEY ? 'supabase' : 'demo';

let impl;
const SESSION_KEY = 'pomel-s4-session';

// ── Démo ───────────────────────────────────────
async function demoImpl() {
  const { demoServer, onRealtime, startBots } = await import('./demo-server.js');
  let userId = null;
  try { userId = localStorage.getItem(SESSION_KEY); } catch {}
  if (userId && !demoServer.exists(userId)) userId = null;
  let bots = null;
  onRealtime((channel, payload) => bus.emit('rt:' + channel, payload));
  return {
    async session() { if (userId && !bots) bots = startBots(); return userId ? { id: userId } : null; },
    async signUp(p) { const r = await demoServer.signUp(p); userId = r.id; try { localStorage.setItem(SESSION_KEY, userId); } catch {} ; if (!bots) bots = startBots(); return r; },
    async signIn(p) { const r = await demoServer.signIn(p); userId = r.id; try { localStorage.setItem(SESSION_KEY, userId); } catch {} ; if (!bots) bots = startBots(); return r; },
    async signOut() { userId = null; clearInterval(bots); bots = null; try { localStorage.removeItem(SESSION_KEY); } catch {} },
    async linkS3(p) { return demoServer.linkS3(userId, p); },
    async changePassword(p) { return demoServer.changePassword(userId, p); },
    // salon éphémère : ici, entre les onglets du navigateur
    room(name, onMsg, onReady) {
      if (typeof BroadcastChannel === 'undefined') return { send() {}, close() {} };
      const ch = new BroadcastChannel('pomel-' + name); ch.onmessage = (e) => onMsg(e.data); setTimeout(() => onReady?.(), 0);
      let open = true; return { send: (m) => { if (open) ch.postMessage(m); }, close: () => { open = false; ch.close(); } };
    },
    async call(name, args) { await new Promise((r) => setTimeout(r, 60 + Math.random() * 90)); return demoServer.call(userId, name, args); },
  };
}

// ── Supabase ───────────────────────────────────
const toHex = (s) => Array.from(new TextEncoder().encode(s)).map((b) => b.toString(16).padStart(2, '0')).join('');
const emailFor = (pseudo) => `p${toHex(String(pseudo).trim().toLowerCase()).slice(0, 56)}@joueurs.pomel.app`;

async function supabaseImpl() {
  const { createClient } = await import('@supabase/supabase-js');
  const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
  const wrap = (msg) => { const e = new Error(msg); e.userFacing = true; return e; };
  const clean = (e) => {
    const m = e?.message || String(e);
    if (/Invalid login/i.test(m)) return wrap('Pseudo ou mot de passe incorrect.');
    if (/already registered|duplicate key|profiles_pseudo/i.test(m)) return wrap('Ce pseudo est déjà pris.');
    if (/Password should be/i.test(m)) return wrap('Mot de passe : 6 caractères minimum.');
    if (/different from the old/i.test(m)) return wrap('Choisis un mot de passe différent de l’actuel.');
    return wrap(m.replace(/^.*?ERROR:\s*/i, ''));
  };
  // Temps réel : chat, fil, PFC
  sb.channel('pomel-rt')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, (p) => bus.emit('rt:chat', { ...p.new, id: String(p.new.id) }))
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'chat_messages' }, (p) => bus.emit('rt:chat_update', { ...p.new, id: String(p.new.id) }))
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'feed' }, (p) => bus.emit('rt:feed', { ...p.new, id: String(p.new.id) }))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'pfc' }, () => bus.emit('rt:pfc', null))
    .subscribe();
  return {
    async session() { const { data } = await sb.auth.getSession(); return data.session ? { id: data.session.user.id } : null; },
    async signUp({ pseudo, password }) {
      pseudo = String(pseudo || '').trim();
      // lettres latines seulement (comme le serveur) : pas de « А » cyrillique qui imite le pseudo d'un autre
      if (!/^[A-Za-z0-9À-ÖØ-öø-ÿŒœŸ_.\- ]{3,20}$/u.test(pseudo)) throw wrap('Pseudo : 3 à 20 caractères (lettres, accents compris, chiffres, espace, _ . -).');
      const { data: free, error: e1 } = await sb.rpc('pseudo_available', { p_pseudo: pseudo });
      if (e1) throw clean(e1);
      if (!free) throw wrap('Ce pseudo est déjà pris.');
      const { data, error } = await sb.auth.signUp({ email: emailFor(pseudo), password, options: { data: { pseudo } } });
      if (error) throw clean(error);
      if (!data.session) throw wrap('Compte créé, mais la confirmation par e-mail est activée sur Supabase : désactive-la (Authentication → Providers → Email).');
      return { id: data.user.id };
    },
    async signIn({ pseudo, password }) {
      const { data, error } = await sb.auth.signInWithPassword({ email: emailFor(pseudo), password });
      if (error) throw clean(error);
      return { id: data.user.id };
    },
    async signOut() { await sb.auth.signOut(); },
    async linkS3({ pseudo, password }) {
      const { data, error } = await sb.rpc('s3_link', { p_pseudo: pseudo, p_password: password });
      if (error) throw clean(error);
      if (data?.error) throw wrap(data.error);
      return data;
    },
    async changePassword({ password }) {
      const { error } = await sb.auth.updateUser({ password });
      if (error) throw clean(error);
      return true;
    },
    // salon éphémère entre joueurs (positions sur la carte PokePom) : rien n'est écrit dans la base
    room(name, onMsg, onReady) {
      let ok = false;
      const ch = sb.channel('pomel-' + name, { config: { broadcast: { self: false, ack: false } } });
      ch.on('broadcast', { event: 'm' }, (p) => onMsg(p.payload)).subscribe((s) => { ok = s === 'SUBSCRIBED'; if (ok) onReady?.(); });
      return { send: (m) => { if (ok) ch.send({ type: 'broadcast', event: 'm', payload: m }); }, close: () => { setTimeout(() => sb.removeChannel(ch), 150); } };
    },
    async call(name, args = {}) {
      const params = Object.fromEntries(Object.entries(args || {}).map(([k, v]) => ['p_' + k, v]));
      const { data, error } = await sb.rpc(name, params);
      if (error) throw clean(error);
      return data;
    },
  };
}

export async function initApi() {
  impl = MODE === 'supabase' ? await supabaseImpl() : await demoImpl();
  return impl;
}

export const api = {
  get mode() { return MODE; },
  session: () => impl.session(),
  signUp: (p) => impl.signUp(p),
  signIn: (p) => impl.signIn(p),
  signOut: () => impl.signOut(),
  linkS3: (p) => impl.linkS3(p),
  changePassword: (p) => impl.changePassword(p),
  call: (name, args) => impl.call(name, args),
  room: (name, onMsg, onReady) => impl.room(name, onMsg, onReady),
};
