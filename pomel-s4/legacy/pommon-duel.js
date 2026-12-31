/* ═══════════════════════════════════════════════════════════
   POKEPOM — combats entre joueurs, comme les combats classiques (31 déc. 2026)
   Même écran, mêmes boutons et mêmes animations que contre l'ordinateur : on remplit _pmBattleState (mode 'pvp') et
   pmRenderBattle fait le reste. Les deux joueurs choisissent EN MÊME TEMPS ; après un K.O., chacun choisit son remplaçant.
   Le combat vit dans pokepom_battles/<id> (v: 2, step = numéro d'étape) ; chaque choix dans pokepom_battles_actions/<id>/<p1|p2>
   (deux entrées séparées : jamais d'écrasement). Quand les deux choix sont là, un navigateur calcule l'étape et l'écrit ;
   l'autre la REJOUE chez lui. Le hasard vient d'une graine (combat + étape) : même calcul des deux côtés.
   live : défi accepté sur la carte, 60 s par choix, puis le jeu choisit à la place de l'absent (3 fois de suite = fin).
   Les anciens combats (sans v) gardent l'ancien écran. Chargé après pommon-fx.js, avant pommon-joueurs.js.
   ═══════════════════════════════════════════════════════════ */
(function () {
  const ACTS = 'pokepom_battles_actions', POLL = 1200, LIVE = 60000, GRACE = 5000, SIDES = ['p1', 'p2'];
  const other = (k) => (k === 'p1' ? 'p2' : 'p1');
  let D = null; // combat affiché : { id, b, me, S, bs, sent, opp, since, timer, busy }

  /* ── Hasard partagé ── */
  function seeded(key, fn) {
    let h = 2166136261; for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
    const real = Math.random;
    Math.random = () => { h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    try { return fn(); } finally { Math.random = real; }
  }

  /* ── Règles d'une étape. S = { p1: { team, idx, side }, p2: … } est modifié sur place ── */
  const build = (b) => { const S = {}; SIDES.forEach((k) => { S[k] = { team: (b[k + 'Team'] || []).map(pvpDeserializeFighter), idx: b[k + 'ActiveIdx'] || 0, side: { traps: b[k + 'Traps'] || 0 } }; }); return S; };
  const act = (S, k) => S[k].team[S[k].idx];
  const down = (f) => !f || f.ko || f.hp <= 0;
  const alive = (S, k) => S[k].team.map((f, i) => (down(f) ? -1 : i)).filter((i) => i >= 0);
  const needed = (b) => (b.phase === 'replace' ? b.replace || [] : SIDES);
  function run(S, b, acts, log, bs, me) {
    const REC = window.PM_FX ? PM_FX.REC : [];
    const sync = () => { if (bs) { bs.playerFighter = act(S, me); bs.opponentFighter = act(S, other(me)); bs.currentTeamIdx = S[me].idx; } };
    const line = (t) => { // un texte entre deux attaques : il s'affiche à son tour dans l'animation
      if (bs && REC.length) { const p = REC[REC.length - 1]; REC.push({ bs, n: 1, id: null, before: p.after, after: p.after }); }
      log.push(t);
    };
    const say = (ev) => ev.forEach((e) => line(pmEventToText(e)));
    const name = (k) => b[k].displayName;
    function enter(k) { sync(); say(pmApplyTalentOnSwitchIn(act(S, k), act(S, other(k)))); say(pmApplyTrapDamage(act(S, k), S[k].side)); }
    function send(k, i, back) {
      const f = act(S, k);
      if (back) say(pmApplyTalentOnSwitchOut(f));
      pmResetFighterStateOnExit(f); S[k].idx = i;
      line(back ? `${name(k)} rappelle ${f.name} et envoie ${act(S, k).name} !` : `${name(k)} envoie ${act(S, k).name} !`);
      enter(k);
    }
    // Un choix vient du navigateur d'un autre : tout ce qui n'est pas possible est remplacé par un choix du jeu
    const swap = (k, a) => { const ok = alive(S, k).filter((i) => i !== S[k].idx); return a && a.type === 'switch' && ok.includes(a.toIdx) ? a.toIdx : null; };
    const pick = (k) => {
      const a = acts[k], i = swap(k, a), f = act(S, k); if (i != null) return { to: i };
      if (pmHasNoPP(f)) return { move: pmGetLutte() };
      const m = a && a.type === 'move' && Number.isInteger(a.moveIdx) ? f.moves[a.moveIdx] : null;
      return { move: m && m.currentPp > 0 ? m : f.moves[pmAIChooseMove(f, act(S, other(k)))] || f.moves.find((x) => x.currentPp > 0) };
    };
    sync();
    if (b.phase === 'replace') needed(b).forEach((k) => { const i = swap(k, acts[k]); send(k, i != null ? i : alive(S, k)[0], false); });
    else {
      const C = { p1: pick('p1'), p2: pick('p2') }, prio = (k) => (C[k].to != null ? 6 : C[k].move.priority ? 1 : 0);
      const d = prio('p2') - prio('p1') || act(S, 'p2').vit - act(S, 'p1').vit || (Math.random() < 0.5 ? 1 : -1);
      for (const k of d > 0 ? ['p2', 'p1'] : SIDES) {
        if (C[k].to != null) { send(k, C[k].to, true); continue; }
        const f = act(S, k), t = act(S, other(k)); if (down(f) || down(t)) continue;
        sync(); pmExecuteMove(f, t, C[k].move, { attackerSide: S[k].side, defenderSide: S[other(k)].side }).forEach((e) => log.push(pmEventToText(e)));
      }
      sync(); SIDES.forEach((k) => pmApplyEndOfTurnEffects(act(S, k), act(S, other(k))).forEach((e) => log.push(pmEventToText(e))));
    }
    // K.O. : le dernier PokePom entre tout seul, sinon le joueur choisit (à l'étape suivante)
    for (let n = 0; n < 8; n++) {
      const last = SIDES.find((k) => down(act(S, k)) && alive(S, k).length === 1); if (!last || !alive(S, other(last)).length) break;
      send(last, alive(S, last)[0], false);
    }
    sync();
    const lost = SIDES.filter((k) => !alive(S, k).length);
    return { winner: lost.length === 2 ? (Math.random() < 0.5 ? 'p1' : 'p2') : lost.length ? other(lost[0]) : '', draw: lost.length === 2, replace: lost.length ? [] : SIDES.filter((k) => down(act(S, k))) };
  }
  const seed = (b) => b.id + ':' + b.step;
  // Étape suivante du combat, à écrire sur le serveur (rien n'est affiché ici)
  function compute(b, acts) {
    const S = build(b), log = [], keep = _pmBattleState; _pmBattleState = null;
    let r; try { r = seeded(seed(b), () => run(S, b, acts, log, null)); } finally { _pmBattleState = keep; }
    const now = Date.now(), nb = Object.assign({}, b, {
      step: b.step + 1, last: { step: b.step, acts }, phase: r.replace.length ? 'replace' : 'choose', replace: r.replace, turnNumber: (b.turnNumber || 1) + (r.replace.length ? 0 : 1),
      status: r.winner ? 'completed' : 'active', winner: r.winner, endReason: r.winner ? 'ko' : '', lastUpdate: new Date(now).toISOString(), turnDeadline: new Date(now + (b.live ? LIVE : TURN_TIMEOUT_MS)).toISOString(),
      idle: { p1: idle(b, acts, 'p1'), p2: idle(b, acts, 'p2') },
    });
    SIDES.forEach((k) => { nb[k + 'Team'] = S[k].team.map(pvpSerializeFighter); nb[k + 'ActiveIdx'] = S[k].idx; nb[k + 'Traps'] = S[k].side.traps; });
    if (r.draw) log.push('Les deux équipes sont K.O. : le sort désigne ' + b[r.winner].displayName + '.');
    const gone = b.live && nb.status === 'active' && SIDES.find((k) => nb.idle[k] >= 3);
    if (gone) Object.assign(nb, { status: 'completed', winner: other(gone), endReason: 'timeout' });
    nb.log = (b.log || []).concat(log).slice(-60);
    return nb;
  }
  const idle = (b, acts, k) => (needed(b).includes(k) ? (acts[k] && acts[k].type === 'auto' ? ((b.idle && b.idle[k]) || 0) + 1 : 0) : (b.idle && b.idle[k]) || 0);

  /* ── Choix du bot Red ── */
  function botAct(b) {
    if (b.phase === 'replace') {
      const foe = pvpDeserializeFighter(b.p1Team[b.p1ActiveIdx || 0]); let best = null;
      b.p2Team.forEach((f, i) => { if (down(f)) return; const s = pvpBotEvalMatchup(pvpDeserializeFighter(f), foe); if (!best || s > best.s) best = { s, i }; });
      return { type: 'switch', toIdx: best ? best.i : 0 };
    }
    const a = pvpBotChooseAction(b, pvpBotGetDifficulty(b.p1 && typeof b.p1.eloAtStart === 'number' ? b.p1.eloAtStart : ELO_START));
    return a.type === 'switch' ? { type: 'switch', toIdx: a.toIdx } : { type: 'move', moveIdx: a.moveIdx };
  }

  function botAlone(d) { // Red est le seul à devoir envoyer un remplaçant
    if (!d.b.vsBot || d.b.status !== 'active' || needed(d.b).includes('p1')) return;
    const step = d.b.step, go = async (n) => { if (D !== d || d.b.step !== step) return; try { await write(d, d.b, { p2: botAct(d.b) }); } catch (e) { if (n < 5) setTimeout(() => go(n + 1), 2000); } };
    setTimeout(() => go(0), PVP_BOT_THINK_MS);
  }

  /* ── Échanges avec le serveur ── */
  const showing = () => D && _pmView === 'pvpBattle' && !!document.getElementById('page-pokepom');
  function leave() { if (D) { clearTimeout(D.timer); if (_pmBattleState === D.bs) _pmBattleState = null; } D = null; }
  async function submit(a) {
    const d = D; if (!d || d.sent || d.b.status !== 'active' || !needed(d.b).includes(d.me)) return;
    d.sent = a; d.bs.switching = false; draw();
    try {
      if (d.b.vsBot) { const acts = { p1: a }; if (needed(d.b).includes('p2')) acts.p2 = botAct(d.b); await write(d, d.b, acts); }
      else { await dbSet(ACTS + '/' + d.id + '/' + d.me, Object.assign({ step: d.b.step }, a)); tick(d, true); }
    } catch (e) { console.error('[duel]', e); if (D === d) { d.sent = null; draw(); N('Ton choix n’est pas parti. Réessaie.'); } }
  }
  const N = (t) => (window.PMNET && PMNET.toast ? PMNET.toast(t) : window.showToast && showToast(t));
  async function write(d, b, acts) {
    const cur = await dbGet(BATTLES_PATH + '/' + d.id); if (D !== d) return;
    if (!cur || cur.step !== b.step || cur.status !== 'active') { if (cur) receive(cur); return; } // l'autre a déjà calculé
    const nb = compute(cur, acts);
    await dbSet(BATTLES_PATH + '/' + d.id, nb);
    if (nb.status === 'completed') await finish(nb);
    if (D === d) receive(nb);
  }
  async function finish(b) { // une seule fois, par celui qui a écrit la fin
    try { await pvpApplyBattleEnd(b); } catch (e) { console.error('[duel] fin', e); }
    if (!b.vsBot) dbDelete(ACTS + '/' + b.id).catch(() => {});
  }
  function schedule(d) { clearTimeout(d.timer); if (D === d && d.b.status === 'active' && !d.b.vsBot) d.timer = setTimeout(() => tick(d), POLL); }
  async function tick(d, now) {
    if (D !== d) return; if (!showing()) return leave();
    if (d.busy) { if (now) d.again = true; return; }
    d.busy = true;
    try {
      const [b, raw] = await Promise.all([dbGet(BATTLES_PATH + '/' + d.id), dbGet(ACTS + '/' + d.id)]);
      if (D !== d) return;
      if (!b) { N('Ce combat n’existe plus.'); leave(); pvpForceClearAndExit(); return; }
      if (b.step > d.b.step || b.status !== d.b.status) receive(b);
      else {
        const acts = {}; needed(b).forEach((k) => { if (raw && raw[k] && raw[k].step === b.step) acts[k] = raw[k]; });
        const opp = other(d.me), was = d.opp; d.opp = !!acts[opp] || !needed(b).includes(opp); if (was !== d.opp) status();
        const t = Date.now() - d.since;
        if (b.live) { // personne ne reste bloqué : passé le délai, le jeu choisit pour l'absent
          if (!acts[d.me] && needed(b).includes(d.me) && t > LIVE) acts[d.me] = { type: 'auto' };
          if (!acts[opp] && needed(b).includes(opp) && t > LIVE + GRACE) acts[opp] = { type: 'auto' };
        }
        if (needed(b).every((k) => acts[k])) {
          d.full = d.full || Date.now();
          if (d.me === 'p1' || Date.now() - d.full > 2500) await write(d, b, acts); // p1 calcule ; p2 prend le relais s'il ne répond plus
        }
      }
    } catch (e) { console.warn('[duel]', e); } finally { d.busy = false; if (D === d) { if (d.again) { d.again = false; tick(d); } else schedule(d); } }
  }

  /* ── Une nouvelle étape arrive : on la rejoue sur l'écran classique ── */
  const same = (S, b) => SIDES.every((k) => S[k].idx === (b[k + 'ActiveIdx'] || 0) && S[k].team.length === (b[k + 'Team'] || []).length && S[k].team.every((f, i) => f.hp === b[k + 'Team'][i].hp));
  function adopt(d, b) { // état du serveur, en gardant les mêmes objets (sinon chaque PokePom « rentrerait » à nouveau)
    const T = build(b);
    SIDES.forEach((k) => { const s = d.S[k]; s.idx = T[k].idx; s.side.traps = T[k].side.traps; s.team.length === T[k].team.length ? s.team.forEach((f, i) => Object.assign(f, T[k].team[i])) : (s.team = T[k].team); });
  }
  function receive(b) {
    const d = D; if (!d || b.id !== d.id || (b.step === d.b.step && b.status === d.b.status)) return;
    const bs = d.bs, old = d.b;
    if (window.PM_FX) PM_FX.REC.length = 0;
    if (b.step === old.step + 1 && b.last && b.last.step === old.step) { try { seeded(seed(old), () => run(d.S, old, b.last.acts || {}, bs.log, bs, d.me)); } catch (e) { console.warn('[duel] rejeu', e); } }
    else bs.log = (b.log || []).slice();
    if (!same(d.S, b)) console.warn('[duel] rejeu différent du serveur : état du serveur gardé');
    adopt(d, b);
    Object.assign(d, { b, sent: null, opp: false, full: 0, since: Date.now() });
    _pvpCurrentBattle = b; pvpInvalidateTurnCache();
    show(d);
    if (b.status === 'completed') over(d); else { schedule(d); botAlone(d); }
  }
  function show(d) {
    const { bs, b, S, me } = d;
    bs.teamFighters = S[me].team; bs.currentTeamIdx = S[me].idx; bs.playerFighter = act(S, me); bs.opponentFighter = act(S, other(me)); bs.playerSide = S[me].side; bs.opponentSide = S[other(me)].side;
    bs.turn = b.turnNumber; bs.switching = false; bs.forcedSwitch = b.status === 'active' && b.phase === 'replace' && b.replace.includes(me);
    bs.ended = b.status !== 'active'; bs.won = b.winner === me; draw();
  }
  async function over(d) {
    const b = d.b; clearTimeout(d.timer);
    if (window.PM_S4 && b.winner === d.me) try { PM_S4.sfx('win'); } catch (e) {}
    if (b.winner) await pvpClaimMyReward(b);
    if (_pvpProfileCache) _pvpProfileCache.currentBattleId = '';
    try { await pvpUpdate(PVP_PATH + '/' + state.code, { currentBattleId: '' }); } catch (e) {}
  }
  async function close(patch) { // abandon ou annulation
    const d = D; if (!d || d.b.status !== 'active') return;
    try {
      const cur = await dbGet(BATTLES_PATH + '/' + d.id); if (D !== d || !cur) return;
      if (cur.status !== 'active') return receive(cur);
      const nb = Object.assign({}, cur, { status: 'completed', lastUpdate: new Date().toISOString() }, patch);
      await dbSet(BATTLES_PATH + '/' + d.id, nb);
      if (nb.winner) await finish(nb);
      else { const o = cur[other(d.me)].code; if (!cur.vsBot) { const p = await pvpLoadOtherProfile(o); if (p && p.currentBattleId === d.id) await pvpUpdate(PVP_PATH + '/' + o, { currentBattleId: '' }); dbDelete(ACTS + '/' + d.id).catch(() => {}); } }
      if (D === d) receive(nb);
    } catch (e) { console.error('[duel]', e); N('Ça n’a pas marché. Réessaie dans un instant.'); }
  }
  window.pmDuelQuit = function () {
    const d = D; if (!d) return;
    if (!confirm(d.b.friendly ? 'Abandonner ce combat amical ?' : 'Abandonner ? Ça compte comme une défaite au classement.')) return;
    close({ winner: other(d.me), endReason: 'forfeit' });
  };
  window.pmDuelCancel = function () { if (D && late(D) && confirm('Annuler ce combat ? Personne ne gagne ni ne perd de points.')) close({ winner: '', endReason: 'annule' }); };
  const late = (d) => !d.b.live && !d.b.vsBot && d.sent && !d.opp && Date.now() > Date.parse(d.b.turnDeadline);

  /* ── Affichage ── */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const on = () => D && _pmBattleState === D.bs;
  function draw() {
    const page = document.getElementById('page-pokepom'); if (!page || !on() || _pmView !== 'pvpBattle') return;
    pmRenderBattle(page, pmGetPlayer());
    const t = page.querySelector('.pm-title'), b = D.b, opp = b[other(D.me)];
    if (t) t.innerHTML = `⚔ ${esc(opp.displayName)}`;
    const head = page.querySelector('.pm-header > div'); let sub = head && head.querySelector('.pm-sub');
    if (head && !sub) { sub = document.createElement('div'); sub.className = 'pm-sub'; head.appendChild(sub); }
    const n = alive(D.S, other(D.me)).length;
    if (sub) sub.textContent = `${b.vsBot ? 'Combat contre le bot' : b.friendly ? 'Combat amical' : 'Combat classé'} · tour ${b.turnNumber}`;
    const arena = page.querySelector('.pm-battle-arena'), log = arena && arena.querySelector('.pm-battle-log');
    if (log && !D.bs.ended) { log.insertAdjacentHTML('afterend', `<div class="pm-duel-bar"><span><b data-duel-txt></b><small>${n} PokePom${n > 1 ? 's' : ''} en forme chez ${esc(opp.displayName)}</small></span><button type="button" onclick="pmDuelQuit()">Abandonner</button></div>`); status(); }
  }
  function status() { // seulement le texte : ne pas toucher à l'écran pendant qu'on choisit
    const el = document.querySelector('[data-duel-txt]'); if (!el || !on()) return;
    const d = D, who = d.b[other(d.me)].displayName, mine = needed(d.b).includes(d.me) && !d.sent, s = Math.max(0, Math.ceil((LIVE - (Date.now() - d.since)) / 1000));
    const txt = (mine ? (d.opp && !d.b.vsBot && needed(d.b).includes(other(d.me)) ? `${who} a choisi, à toi !` : 'À toi de choisir') : `En attente de ${who}…`) + (d.b.live ? ` · ${s} s` : '');
    if (el.textContent !== txt) el.textContent = txt;
    const c = document.querySelector('[data-duel-cancel]'); if (c) c.hidden = !late(d);
  }
  setInterval(status, 500);
  const _moves = pmRenderMoveChoices;
  pmRenderMoveChoices = function (f) {
    if (!on()) return _moves.apply(this, arguments);
    if (!D.sent && needed(D.b).includes(D.me)) return _moves.apply(this, arguments);
    const who = esc(D.b[other(D.me)].displayName), a = D.sent, m = a && a.type === 'move' && f.moves[a.moveIdx], to = a && a.type === 'switch' && D.S[D.me].team[a.toIdx];
    return `<div class="pm-duel-wait"><b>${m ? 'Tu as choisi ' + esc(m.name) + '.' : to ? 'Tu envoies ' + esc(to.name) + '.' : who + ' choisit son prochain PokePom.'}</b><span>${a ? 'Le tour part dès que ' + who + ' a choisi.' : 'Le combat reprend juste après.'}</span><button type="button" data-duel-cancel hidden onclick="pmDuelCancel()">Annuler le combat, sans perdant</button></div>`;
  };
  const _turn = pmDoBattleTurn; pmDoBattleTurn = window.pmDoBattleTurn = function (i) { return on() ? submit({ type: 'move', moveIdx: i }) : _turn.apply(this, arguments); };
  const _switch = pmDoSwitch; pmDoSwitch = window.pmDoSwitch = function (i) { return on() ? submit({ type: 'switch', toIdx: i }) : _switch.apply(this, arguments); };
  const _page = pmRenderPage; pmRenderPage = window.pmRenderPage = function () { return on() && _pmView === 'pvpBattle' ? draw() : _page.apply(this, arguments); }; // « Changer de PokePom » et « Annuler »
  const _end = pmRenderBattleEnd;
  pmRenderBattleEnd = function (bs) {
    if (!bs || bs.mode !== 'pvp') return _end.apply(this, arguments);
    const b = D.b, me = D.me, who = esc(b[other(me)].displayName), won = b.winner === me; let info = '';
    if (b.winner && !b.friendly) {
      const gain = pmEloReward(b[me].tierAtStart, won), elo = pmEloCalc(b[me].eloAtStart, b[other(me)].eloAtStart, won) - b[me].eloAtStart + (b.vsBot && won && b[me].eloAtStart >= 1200 ? 10 : 0); // même bonus que pvpApplyBattleEnd
      info = `<div>${elo >= 0 ? '+' : ''}${elo} points au classement${gain > 0 ? ` · +${gain} Pomels` : ''}</div>`;
    }
    const why = !b.winner ? 'Personne ne gagne ni ne perd de points.' : b.endReason === 'forfeit' ? (won ? `${who} abandonne.` : 'Tu as abandonné.') : b.endReason === 'timeout' ? (won ? `${who} ne répond plus.` : 'Tu n’as pas choisi à temps, trois fois de suite.') : won ? `Tu bats ${who}.` : `${who} remporte le combat.`;
    return `<div class="pm-result-screen"><div class="pm-result-title ${won ? 'win' : 'lose'}">${!b.winner ? 'Combat annulé' : won ? 'Victoire !' : 'Défaite…'}</div><div>${why}</div>${info}<div class="pm-quick-btns">${b.live ? '' : '<button class="btn-outline" onclick="pmGoTo(\'pvp\')">Autres combats</button>'}<button class="btn-primary" onclick="pmGoTo('home')">Retour à la carte</button></div></div>`;
  };

  /* ── Entrée dans le combat ── */
  const _render = pmRenderPvpBattle;
  pmRenderPvpBattle = window.pmRenderPvpBattle = async function (page) {
    if (on()) return draw();
    page.innerHTML = '<div class="pm-wrap"><div class="pm-card" style="text-align:center;padding:24px;">Le combat arrive…</div></div>';
    let id = _pvpLastCreatedBattleId, b = null;
    if (!id) { const p = await pvpLoadProfile(); id = p && p.currentBattleId; }
    for (let i = 0; id && i < 4 && !b; i++) { if (i) await new Promise((r) => setTimeout(r, 400 * i)); try { b = await dbGet(BATTLES_PATH + '/' + id); } catch (e) {} }
    if (_pmView !== 'pvpBattle') return;
    const me = b && b.v === 2 && pvpIdentifyMe(b);
    if (!me) return _render.apply(this, arguments); // ancien combat, ou introuvable : ancien écran
    _pvpLastCreatedBattleId = null; leave(); _pmPvpFriendly = !!b.friendly; _pvpCurrentBattle = b;
    D = { id, b, me, S: build(b), sent: null, opp: false, since: Date.now(), bs: { mode: 'pvp', team: [], log: (b.log || []).slice(), turn: 1 } };
    _pmBattleState = D.bs; if (window.PM_FX) PM_FX.REC.length = 0;
    if (b.status === 'active' && !b.vsBot) try { const mine = await dbGet(ACTS + '/' + id + '/' + me); if (mine && mine.step === b.step) D.sent = mine; } catch (e) {} // page rechargée après avoir choisi
    if (!on()) return;
    show(D);
    if (b.status === 'completed') over(D); else if (b.vsBot) botAlone(D); else tick(D);
  };
  const _go = pmGoTo; pmGoTo = window.pmGoTo = function (view) { if (D && view !== 'pvpBattle') leave(); return _go.apply(this, arguments); };
  // Pastille « À TOI ! » du menu
  const _mine = pvpCheckMyTurn;
  pvpCheckMyTurn = window.pvpCheckMyTurn = async function () {
    try {
      const p = await dbGet(PVP_PATH + '/' + state.code), id = p && p.currentBattleId, b = id && await dbGet(BATTLES_PATH + '/' + id);
      if (!b || b.v !== 2) return b ? _mine() : null;
      const me = pvpIdentifyMe(b); if (!me || b.status !== 'active' || !needed(b).includes(me)) return null;
      const a = await dbGet(ACTS + '/' + id + '/' + me);
      return a && a.step === b.step ? null : { battleId: id, oppName: b[other(me)].displayName, turnNumber: b.turnNumber || 1 };
    } catch (e) { return null; }
  };

  const css = document.createElement('style');
  css.textContent = `.pm-duel-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;max-width:760px;margin:10px auto 0;width:100%;padding:8px 8px 8px 14px;box-sizing:border-box;border-radius:14px;background:#FFFDF6;color:#2A2230;border:3px solid #2A2230;font:600 15px/1.3 var(--sans,system-ui,sans-serif)}
    .pm-duel-bar span{min-width:0}.pm-duel-bar b,.pm-duel-bar small{display:block;overflow-wrap:anywhere}.pm-duel-bar small{font-size:13px;font-weight:500;color:#5A5468}
    .pm-duel-bar button,.pm-duel-wait button{flex:none;min-height:44px;padding:6px 14px;border-radius:10px;border:2px solid #2A2230;background:#F3EDDD;color:#2A2230;font:600 14px/1 var(--sans,system-ui,sans-serif);cursor:pointer}
    .pm-duel-wait{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;max-width:760px;margin:12px auto 0;width:100%;box-sizing:border-box;padding:18px 14px;border-radius:14px;background:#FFFDF6;color:#2A2230;border:3px solid #2A2230;font:500 15px/1.4 var(--sans,system-ui,sans-serif)}.pm-duel-wait b{font-size:17px}
    .pm-duel-wait [hidden]{display:none}.pm-fx-on .pm-duel-bar{visibility:hidden}`;
  document.head.appendChild(css);
  window.PM_DUEL = { compute, get state() { return D; } }; // pour vérifier
})();
