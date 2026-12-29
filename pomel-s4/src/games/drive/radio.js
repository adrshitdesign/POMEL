// Autoradio « Pomel FM » : touche T (ou bouton ♪), N pour changer de morceau.
// Les morceaux sont les fichiers déposés dans public/drive/radio/ (mp3, m4a, ogg), nommés « Artiste - Titre.mp3 » :
// la liste est faite toute seule au build (vite.config.js). Dossier vide : une boucle fabriquée ici tourne à la place.
// SOUNDCLOUD : morceaux d'ADR joués par le lecteur officiel (cadre invisible, créé seulement quand leur tour vient).
// On ne peut pas les étouffer de l'extérieur, juste baisser le volume ; si le navigateur refuse, on les retire jusqu'au prochain chargement.
// iPhone et iPad : jamais proposés, Safari n'y lance pas un lecteur intégré sans un doigt posé dessus (mettre le mp3 dans le dossier).
// Dans l'habitacle le son est plein ; vu de l'extérieur il est étouffé, comme à travers les vitres.
import FILES from 'virtual:drive-radio';

const SOUNDCLOUD = [
  { sc: 2457622146, t: 'ADR x PAS2TRAVAIL x PAS2REPOS – moustachebeat' },
  { sc: 2446626099, t: 'Mapysse x ADR x Pas2Repos – Ptit prolo' },
  { sc: 2442547530, t: 'ADR feat. Mapysse – L’avenir en commun' },
];
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
const LIST = FILES.length ? [...FILES, ...(IOS ? [] : SOUNDCLOUD)] : [], dead = new Set(), SC = 'https://w.soundcloud.com';
const BASE = new URL('drive/radio/', document.baseURI).href, KEY = 'pomel-drive-radio';
const titleOf = (f) => f.t || f.replace(/\.[^.]+$/, '').replace(/^\d+[\s._-]+/, '').replace(/_/g, ' ').replace(/\s+-\s+/, ' – ').trim();

// Musique d'attente : 8 mesures de synthé calculées une fois (basse, accords, arpège, batterie)
async function jingle() {
  const SR = 44100, beat = 60 / 104, bars = 8, len = bars * 4 * beat, o = new OfflineAudioContext(2, Math.round(len * SR), SR), hz = (n) => 440 * 2 ** ((n - 69) / 12);
  const bus = o.createGain(); bus.gain.value = 0.5; bus.connect(o.destination);
  const tone = (type, n, t, d, v, cut, pan = 0) => {
    const s = o.createOscillator(), f = o.createBiquadFilter(), g = o.createGain(), p = o.createStereoPanner(); s.type = type; s.frequency.value = hz(n); f.type = 'lowpass'; f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(cut * 0.4, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.setTargetAtTime(0, t + d * 0.7, d * 0.12); p.pan.value = pan; s.connect(f).connect(g).connect(p).connect(bus); s.start(t); s.stop(Math.min(len, t + d * 1.4));
  };
  const nb = o.createBuffer(1, SR, SR), nd = nb.getChannelData(0); for (let i = 0; i < SR; i++) nd[i] = Math.random() * 2 - 1;
  const noise = (t, d, v, freq) => { const s = o.createBufferSource(), f = o.createBiquadFilter(), g = o.createGain(); s.buffer = nb; f.type = 'highpass'; f.frequency.value = freq; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); s.connect(f).connect(g).connect(bus); s.start(t); s.stop(t + d); };
  const kick = (t) => { const s = o.createOscillator(), g = o.createGain(); s.frequency.setValueAtTime(150, t); s.frequency.exponentialRampToValueAtTime(45, t + 0.12); g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3); s.connect(g).connect(bus); s.start(t); s.stop(t + 0.3); };
  const CH = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 69]]; // la m7, fa maj7, do, sol
  for (let b = 0; b < bars; b++) {
    const c = CH[b % 4], t0 = b * 4 * beat;
    c.forEach((n, i) => tone('sawtooth', n, t0, beat * 3.6, 0.07, 1500, (i - 1.5) * 0.4));
    for (let e = 0; e < 8; e++) { const t = t0 + e * beat / 2; tone('sawtooth', c[0] - (c[0] > 52 ? 24 : 12), t, beat * 0.42, 0.26, 700); noise(t, 0.05, e % 2 ? 0.14 : 0.07, 8000); }
    for (let e = 0; e < 16; e++) if (b >= 2) tone('square', c[(e * 3) % 4] + (e % 8 > 3 ? 24 : 12), t0 + e * beat / 4, beat * 0.2, 0.05, 2600, e % 2 ? 0.5 : -0.5);
    for (let e = 0; e < 4; e++) { kick(t0 + e * beat); if (e % 2) noise(t0 + e * beat, 0.18, 0.3, 1400); }
  }
  return o.startRendering();
}

export function createRadio(onTitle) {
  let on = false, ctx = null, el = null, loop = null, nodes = null, playing = false, inside = null, fails = 0, wait = 0, closed = false, blessed = false, vol = 1;
  try { on = localStorage.getItem(KEY) === '1'; } catch {}
  const order = LIST.map((_, i) => i); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  let pos = 0;
  const cur = () => LIST[order[pos]];
  const title = () => (LIST.length ? titleOf(cur()) : 'Pomel FM');
  // Lecteur SoundCloud : on lui parle par messages (play, pause, setVolume), il prévient quand il joue et quand il a fini
  let sc = null;
  const scSay = (method, value) => { if (sc?.ready) sc.frame.contentWindow?.postMessage(JSON.stringify({ method, value }), SC); };
  const scClose = () => { if (!sc) return; clearTimeout(sc.timer); sc.frame.remove(); sc = null; };
  const scFail = (blocked) => { // refusé pour un : refusé pour tous
    if (!sc) return; if (blocked) SOUNDCLOUD.forEach((x) => dead.add(x.sc)); else dead.add(sc.id); scClose(); skip(1);
  };
  const scVol = () => scSay('setVolume', Math.round(100 * Math.min(1, (inside === false ? 0.3 : 0.8) * vol)));
  function scPlay() {
    if (!sc) return;
    if (sc.ready) { scVol(); scSay('play'); }
    clearTimeout(sc.timer); if (!sc.ok) sc.timer = setTimeout(() => scFail(true), sc.ready ? 4000 : 7000); // lecture refusée ou pas de réponse : morceau suivant
  }
  function scOpen(id) {
    const frame = document.createElement('iframe');
    frame.allow = 'autoplay'; frame.title = 'SoundCloud'; frame.tabIndex = -1; frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;left:0;bottom:0;width:300px;height:120px;opacity:0;pointer-events:none;border:0;z-index:-1';
    frame.src = `${SC}/player/?url=${encodeURIComponent(`https://api.soundcloud.com/tracks/${id}`)}&auto_play=false&show_artwork=false&buying=false&sharing=false&download=false`;
    document.body.appendChild(frame); sc = { id, frame, ready: false, ok: false, timer: 0 };
  }
  const onMsg = (e) => {
    if (!sc || e.origin !== SC || e.source !== sc.frame.contentWindow) return;
    let m; try { m = JSON.parse(e.data); } catch { return; }
    if (m?.method === 'ready' && !sc.ready) { sc.ready = true; ['play', 'finish', 'error'].forEach((x) => scSay('addEventListener', x)); if (playing) scPlay(); }
    else if (m?.method === 'play') { sc.ok = true; fails = 0; clearTimeout(sc.timer); scVol(); if (!playing) scSay('pause'); }
    else if (m?.method === 'finish') skip(1);
    else if (m?.method === 'error') scFail();
  };
  window.addEventListener('message', onMsg);
  const load = () => { scClose(); const c = cur(); if (c.sc) { el.pause(); if (on) scOpen(c.sc); } else el.src = BASE + encodeURIComponent(c); };
  function ensure() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), comp = ctx.createDynamicsCompressor(), out = ctx.createGain(), lim = ctx.createDynamicsCompressor();
    hp.type = 'highpass'; hp.frequency.value = 40; lp.type = 'lowpass'; lp.frequency.value = 9000; out.gain.value = 0;
    comp.threshold.value = -20; comp.ratio.value = 4; lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08; // limiteur : pas de saturation ; comp : rapproche les volumes d'un morceau à l'autre
    hp.connect(lp).connect(comp).connect(out).connect(lim).connect(ctx.destination); nodes = { hp, lp, out };
    if (FILES.length) {
      el = new Audio(); el.preload = 'auto'; if (cur().sc) el.src = BASE + encodeURIComponent(FILES[0]); load(); // un fichier d'avance : le premier geste débloque ce lecteur, même si SoundCloud commence ctx.createMediaElementSource(el).connect(hp);
      el.addEventListener('ended', () => skip(1)); el.addEventListener('playing', () => { fails = 0; });
      el.addEventListener('error', () => { if (!cur().sc && ++fails < FILES.length) skip(1); }); // fichier illisible : on passe au suivant
    } else jingle().then((b) => { if (closed) return; loop = ctx.createBufferSource(); loop.buffer = b; loop.loop = true; loop.connect(hp); loop.start(); });
  }
  const run = () => { ctx.resume?.(); if (LIST.length && cur().sc) { if (!sc) scOpen(cur().sc); scPlay(); } else el?.play().catch(() => {}); };
  const halt = () => { el?.pause(); if (sc) { clearTimeout(sc.timer); scSay('pause'); } ctx?.suspend?.(); };
  function skip(d) { if (!LIST.length) return; do pos = (pos + d + order.length) % order.length; while (dead.has(cur().sc)); if (!ctx) return; load(); if (playing) run(); if (on) onTitle(title()); }
  const hide = () => { if (document.hidden && playing) { playing = false; halt(); } }; // onglet caché : silence ; update() relance au retour
  document.addEventListener('visibilitychange', hide);
  // iPhone : un appel, Siri ou un retour dans l'appli peut couper le son ; le prochain toucher le relance
  const touch = () => { if (on && playing && ctx && (ctx.state !== 'running' || (el && el.paused && !cur().sc))) run(); };
  document.addEventListener('touchend', touch, { passive: true });
  return {
    get on() { return on; }, title, many: LIST.length > 1,
    // à appeler depuis un clic ou une touche : les navigateurs refusent le son sans geste du joueur
    wake() {
      if (!on) return; ensure(); ctx.resume?.();
      if (el && !blessed) { blessed = true; el.play().then(() => { if (!playing || cur().sc) el.pause(); }).catch(() => { blessed = false; }); } // Safari : la première lecture doit partir du geste
    },
    toggle() {
      on = !on; if (on && ctx && LIST.length > 1) { do pos = (pos + 1) % order.length; while (dead.has(cur().sc)); load(); } else if (!on) scClose(); // rallumée : morceau suivant
      try { localStorage.setItem(KEY, on ? '1' : '0'); } catch {} if (on) { this.wake(); onTitle(title()); } return on; },
    volume(v) { vol = v; inside = null; }, // réglé dans mixer.js ; update() l'applique
    next(d = 1) { if (on) skip(d); },
    update(active, cabin) { // chaque image : active = partie en cours, son non coupé
      const want = on && active && !document.hidden; if (!ctx) return;
      const t = ctx.currentTime;
      if (want !== playing) {
        playing = want; clearTimeout(wait);
        if (want) { run(); inside = null; } else { nodes.out.gain.setTargetAtTime(0, t, 0.05); wait = setTimeout(halt, 250); }
      }
      if (want && cabin !== inside) { inside = cabin; nodes.lp.frequency.setTargetAtTime(cabin ? 9000 : 900, t, 0.08); nodes.out.gain.setTargetAtTime((cabin ? 0.95 : 0.4) * vol, t, 0.08); scVol(); }
    },
    close() { closed = true; scClose(); window.removeEventListener('message', onMsg); document.removeEventListener('visibilitychange', hide); document.removeEventListener('touchend', touch); clearTimeout(wait); if (el) { el.pause(); el.removeAttribute('src'); el.load(); } ctx?.close?.(); ctx = null; },
  };
}
