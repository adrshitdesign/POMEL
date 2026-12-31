/* ═══════════════════════════════════════════════════════════
   POKEPOM — parler aux autres joueurs croisés sur la carte (déc. 2026)
   Toucher un joueur, ou s'approcher et appuyer sur E : saluer, proposer un échange, défier en amical, voir le profil.
   Les messages passent par le même salon que les positions (window.PMNET, pommon-s4.js) : rien n'est enregistré.
   Tout ce qui arrive vient du navigateur d'un autre : identifiants d'une liste fermée, textes échappés, débit limité.
   Le combat lui-même est créé par pvpInitChallenge (serveur) ; ici on ne fait que se mettre d'accord.
   ═══════════════════════════════════════════════════════════ */
(function () {
  const N = window.PMNET; if (!N) return;
  const SAY = { salut: '👋 Salut !', bravo: '👏 Bravo !', haha: '😂', coeur: '❤️', gg: 'GG !', suis: '👉 Suis-moi !', merci: '🙏 Merci !', pause: '☕ Pause café ?' };
  const WAIT = 25000, esc = N.esc;
  const near = { id: null }, muted = new Map();
  let open = null;   // panneau ouvert : { id } un joueur, { all: true } la liste
  let ask = null;    // défi envoyé : { id, n, until }
  let inv = null;    // défi reçu : { id, n, until }
  let wait = null;   // défi accepté : on attend que le combat soit créé
  let lastSay = 0;
  const now = () => Date.now();
  const home = () => typeof _pmView !== 'undefined' && _pmView === 'home' && !!document.getElementById('pm-map-canvas');
  const blocked = () => !home() || !!document.querySelector('.pm-s4-modal, #pm-lore-overlay') || (window.PM_LOCK && now() - window.PM_LOCK < 15000);
  const to = (id, x) => N.send(Object.assign({ to: id }, x));

  /* ── Bulles ── */
  function say(k, id) {
    if (!SAY[k] || now() - lastSay < 1200) return;
    lastSay = now(); N.me.say = SAY[k]; N.me.sayAt = lastSay;
    N.send(id ? { say: k, at: id } : { say: k });
  }
  // Message d'un autre joueur (o = sa fiche dans PMNET.PEERS, déjà vérifiée)
  window.pmPeerMsg = function (m, o) {
    const id = m.id;
    if (typeof m.say === 'string' && Object.prototype.hasOwnProperty.call(SAY, m.say) && now() - (o.sayAt || 0) > 900) {
      o.say = SAY[m.say]; o.sayAt = now();
      if (m.at === N.id() && home()) N.toast(o.n + ' : ' + o.say);
    }
    if (m.to !== N.id()) return;
    if (m.duel === 'ask') {
      if (inv && inv.id === id) return;
      if ((muted.get(id) || 0) > now()) return to(id, { duel: 'no' });
      if (blocked() || inv || wait || ask) return to(id, { duel: 'busy' });
      inv = { id, n: o.n, until: now() + WAIT }; open = null; N.sfx('gate'); draw(true);
    } else if (m.duel === 'stop') { if (inv && inv.id === id) { inv = null; draw(true); } } else if (ask && ask.id === id) {
      const who = ask.n;
      if (m.duel === 'no' || m.duel === 'busy') { ask = null; N.toast(m.duel === 'no' ? who + ' ne veut pas se battre pour l’instant.' : who + ' est occupé·e. Réessaie dans un moment.'); draw(true); }
      else if (m.duel === 'yes') { ask = null; draw(true); if (blocked()) { to(id, { duel: 'late' }); N.toast('Le combat avec ' + who + ' n’a pas pu commencer.'); } else launch(id); }
    } else if (m.duel === 'late' && wait && wait.id === id) { stopWait(who(id) + ' n’est plus disponible.'); }
  };
  const who = (id) => { const o = N.PEERS.get(id); return o ? o.n : 'Ce joueur'; };

  /* ── Défi amical : l'un propose, l'autre accepte, celui qui a proposé crée le combat ── */
  const team = () => { const p = pmGetPlayer(); return p ? pvpBuildTeamSnapshot(p) : []; };
  async function ready() { // équipe à jour dans mon profil PvP : l'adversaire la lit pour créer le combat
    const snap = team();
    if (!snap.length) { N.toast('Il te faut au moins un PokePom non légendaire dans ton équipe pour te battre.'); return false; }
    const pr = await pvpLoadProfile();
    if (!pr) { N.toast('Combats entre joueurs indisponibles pour le moment.'); return false; }
    if (pr.currentBattleId) { N.toast('Tu as déjà un combat en cours : termine-le depuis le menu PvP.'); return false; }
    pr.teamSnapshot = snap; await pvpSaveProfile(pr); return true;
  }
  async function challenge(id) {
    if (ask || inv || wait) return;
    const o = N.PEERS.get(id); if (!o) return;
    ask = { id, n: o.n, until: now() + WAIT }; open = null; draw(true); // affiché tout de suite, avant la vérification
    if (!(await ready())) { ask = null; draw(true); return; }
    if (ask && ask.id === id) { ask.until = now() + WAIT; to(id, { duel: 'ask' }); }
  }
  async function launch(id) {
    window.PM_LOCK = now(); // plus de rencontre sauvage pendant la création
    try { _pmPvpFriendly = true; await pvpInitChallenge(id, true, true); } finally { window.PM_LOCK = 0; }
    if (_pmView !== 'pvpBattle') to(id, { duel: 'late' });
  }
  async function accept() {
    const id = inv.id, n = inv.n; inv = null; wait = { id, n, until: now() + 22000 }; draw(true);
    if (!(await ready())) { to(id, { duel: 'no' }); wait = null; draw(true); return; }
    to(id, { duel: 'yes' });
    while (wait && wait.id === id) {
      window.PM_LOCK = now();
      await new Promise((r) => setTimeout(r, 1300));
      if (!wait || wait.id !== id) break;
      if (!home()) { wait = null; window.PM_LOCK = 0; return; }
      const pr = await pvpLoadProfile();
      if (wait && pr && pr.currentBattleId) { // vérifié : c'est le serveur qui dit qu'un combat nous attend
        wait = null; window.PM_LOCK = 0; _pmPvpFriendly = true; _pvpLastCreatedBattleId = pr.currentBattleId; N.sfx('encounter'); pmGoTo('pvpBattle'); return;
      }
      if (wait && now() > wait.until) stopWait('Le combat avec ' + n + ' n’a pas commencé.');
    }
  }
  function stopWait(msg) { wait = null; window.PM_LOCK = 0; N.toast(msg); draw(true); }

  /* ── Panneau et bouton, posés sur la carte (visibles aussi en plein écran) ── */
  const dist = (o) => Math.max(Math.abs(o.r - _pmMapPlayer.r), Math.abs(o.c - _pmMapPlayer.c));
  const sayRow = (id) => `<div class="pm-pj-say">${Object.keys(SAY).map((k) => `<button type="button" data-say="${k}" ${id ? `data-id="${esc(id)}"` : ''}>${SAY[k]}</button>`).join('')}</div>`;
  const left = (x) => Math.max(0, Math.ceil((x.until - now()) / 1000));
  function html() {
    if (inv) return `<div class="pm-pj-t"><b>⚔ ${esc(inv.n)} te défie !</b><em data-left>${left(inv)} s</em></div><p>Combat amical : ni Pomels ni classement en jeu.</p><div class="pm-pj-a"><button type="button" class="go" data-yes>Accepter</button><button type="button" data-no>Refuser</button></div>`;
    if (ask) return `<div class="pm-pj-t"><b>Défi envoyé à ${esc(ask.n)}</b><em data-left>${left(ask)} s</em></div><div class="pm-pj-a"><button type="button" data-stop>Annuler</button></div>`;
    if (wait) return `<div class="pm-pj-t"><b>Le combat avec ${esc(wait.n)} se prépare…</b></div>`;
    if (!open) return '';
    if (open.all) return `<div class="pm-pj-t"><b>Joueurs ici</b><button type="button" class="x" data-x aria-label="Fermer">✕</button></div><div class="pm-pj-l">${[...N.PEERS].map(([id, o]) => `<button type="button" data-open="${esc(id)}">${o.busy ? '⚔ ' : ''}${esc(o.n)}</button>`).join('')}</div><p>Dire à tout le monde :</p>${sayRow()}`;
    const o = N.PEERS.get(open.id); if (!o) return '';
    return `<div class="pm-pj-t"><b>${esc(o.n)}</b>${o.busy ? '<em>en combat</em>' : ''}<button type="button" class="x" data-x aria-label="Fermer">✕</button></div>
      ${sayRow(open.id)}
      <div class="pm-pj-a"><button type="button" class="go" data-duel="${esc(open.id)}" ${o.busy ? 'disabled' : ''}>⚔ Défier en amical</button><button type="button" data-trade="${esc(open.id)}">🔄 Proposer un échange</button><button type="button" data-prof="${esc(open.id)}">Voir son profil</button></div>`;
  }
  let shown = '';
  function draw(force) {
    const wrap = document.querySelector('.pm-mapwrap'); if (!wrap || !_pmMapPlayer) return;
    let box = wrap.querySelector('.pm-pj'), tip = wrap.querySelector('.pm-pj-tip');
    if (!box) {
      wrap.insertAdjacentHTML('beforeend', '<div class="pm-pj" role="dialog" aria-label="Joueurs" hidden></div><button type="button" class="pm-pj-tip" hidden></button>');
      box = wrap.querySelector('.pm-pj'); tip = wrap.querySelector('.pm-pj-tip'); shown = '';
      box.addEventListener('click', click); tip.addEventListener('click', () => near.id && show({ id: near.id }));
    }
    if (inv && now() > inv.until) { to(inv.id, { duel: 'no' }); inv = null; }
    if (ask && now() > ask.until) { N.toast(ask.n + ' n’a pas répondu.'); to(ask.id, { duel: 'stop' }); ask = null; }
    if (open && open.id && !N.PEERS.has(open.id)) open = null;
    if (open && open.all && !N.PEERS.size) open = null;
    // le joueur le plus proche, à 2 cases au plus
    let best = null; for (const [id, o] of N.PEERS) { const d = dist(o); if (d <= 2 && (!best || d < best[1])) best = [id, d, o]; }
    near.id = best ? best[0] : null;
    const h = html(), key = h.replace(/<em data-left>\d+ s<\/em>/, '');
    if (force || key !== shown) { shown = key; box.innerHTML = h; box.hidden = !h; }
    else { const e = box.querySelector('[data-left]'); if (e) e.textContent = left(inv || ask) + ' s'; }
    tip.hidden = !best || !!h;
    const txt = best ? 'Parler à ' + best[2].n : ''; if (tip.dataset.t !== txt) { tip.dataset.t = txt; tip.innerHTML = '<kbd>E</kbd>' + esc(txt); }
  }
  function show(x) { if (inv || ask || wait) return; open = x; draw(true); }
  function click(e) {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset; b.blur();
    if ('x' in d) { open = null; draw(true); }
    else if (d.open) show({ id: d.open });
    else if (d.say) { say(d.say, d.id); open = null; draw(true); }
    else if (d.duel) challenge(d.duel);
    else if (d.trade) { open = null; draw(true); window.pmS4Trades(d.trade); }
    else if (d.prof) { location.hash = '#/joueur/' + encodeURIComponent(d.prof); }
    else if ('yes' in d && inv) accept();
    else if ('no' in d && inv) { muted.set(inv.id, now() + 60000); to(inv.id, { duel: 'no' }); inv = null; draw(true); }
    else if ('stop' in d && ask) { to(ask.id, { duel: 'stop' }); ask = null; draw(true); }
  }
  setInterval(() => { if (home()) draw(); }, 250);
  // La liste, depuis la pastille « n joueurs ici »
  window.pmPeersList = () => show(N.PEERS.size === 1 ? { id: [...N.PEERS.keys()][0] } : { all: true });
  // Toucher ou cliquer un joueur (avant le déplacement au doigt, posé sur la carte elle-même)
  document.addEventListener('pointerdown', (e) => {
    if (!e.target || e.target.id !== 'pm-map-canvas' || !home() || !N.PEERS.size) return;
    const [x, y] = N.cell(e); let best = null;
    for (const [id, o] of N.PEERS) { const dx = Math.abs(x - (o.c + 0.5)), dy = y - (o.r + 0.4); if (dx < 0.8 && dy > -1.3 && dy < 0.8 && (!best || dx + Math.abs(dy) < best[1])) best = [id, dx + Math.abs(dy)]; }
    if (best) { e.preventDefault(); e.stopPropagation(); show({ id: best[0] }); } else if (open) { open = null; draw(true); }
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || blocked() || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName || '')) return;
    if (e.key === 'Escape' && open) { open = null; draw(true); }
    else if (e.key.toLowerCase() === 'e' && near.id) { e.preventDefault(); if (open) { open = null; draw(true); } else show({ id: near.id }); }
  });
})();
