/* ═══════════════════════════════════════════════════════════
   POKEPOM — « Mon équipe » et le Centre PokePom (déc. 2026)
   Un seul écran : l'équipe d'un côté, la réserve de l'autre, la fiche du PokePom touché.
   Touché → fiche → un bouton (ajouter, remplacer, retirer, passer en tête, objet).
   Les données et les règles sont celles d'origine : 3 PokePoms au plus, jamais vide, une seule fois chaque espèce.
   ═══════════════════════════════════════════════════════════ */
(() => {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const nameOf = (i) => i.nickname || PM_DEX[i.pokepomId].name;
  const byUid = (p, uid) => p.collection.find((i) => i && i.uid === uid);
  const known = (p) => p.collection.filter((i) => i && PM_DEX[i.pokepomId]);
  const toast = (m) => { if (typeof showToast === 'function') showToast(m); };
  const fs = () => document.documentElement.classList.contains('pm-fs');
  const wide = () => matchMedia('(min-width: 1000px) and (min-height: 560px)').matches;
  const hpBar = (i) => { const r = pmHpr(i), max = pmGetStats(i).hp, hp = Math.round(max * r); return `<span class="pm-tm-hp${r <= 0 ? ' ko' : ''}" title="${hp} / ${max} PV"><i class="${r > 0.5 ? 'ok' : r > 0.2 ? 'mid' : 'low'}" style="width:${Math.round(r * 100)}%"></i></span>`; };
  const type = (t) => `<span class="pm-tm-type" style="--c:${PM_TYPE_COLOR[t] || '#888'}">${PM_TYPE_LABEL[t] || t}</span>`;
  const sprite = (i, n = 128) => `<canvas class="pm-sprite pm-tm-pic" width="${n}" height="${n}" data-uid="${esc(i.uid)}" data-mon="${i.pokepomId}" aria-hidden="true"></canvas>`;
  const paint = (root) => root.querySelectorAll('canvas[data-mon]').forEach((c) => drawPokePom(c, c.dataset.mon));

  let sel = null, page = 0, sort = 'niveau', only = '', undo = null, tab = 'moves', fromCentre = false, root = null, sheet = null;

  const _go = window.pmGoTo;
  window.pmGoTo = function (view) {
    if (view !== 'team') { closeSheet(); undo = null; }
    if (view === 'team' && !(root && root.isConnected)) { fromCentre = !!document.querySelector('#page-pokepom .pm-ctr'); page = 0; if (!fromCentre) sel = null; }
    return _go.apply(this, arguments);
  };
  const leave = () => { closeSheet(); undo = null; sel = null; if (fromCentre) window._pmShowCentreMenu(); else pmGoTo('home'); };

  function setTeam(uids, keepUndo) { const p = pmGetPlayer(); if (!keepUndo) undo = null; p.team = uids; pmSavePlayer(p); draw(); }
  const twin = (p, i, skip) => p.team.map((u) => byUid(p, u)).find((t) => t && t.pokepomId === i.pokepomId && t.uid !== i.uid && t.uid !== skip);

  function act(kind, arg) {
    const p = pmGetPlayer(), i = byUid(p, sel); if (!i && kind !== 'best' && kind !== 'undo' && kind !== 'heal') return;
    const team = p.team.filter((u) => byUid(p, u)), at = team.indexOf(sel);
    if (kind === 'add') { if (team.length >= 3 || twin(p, i)) return; return setTeam([...team, sel]); }
    if (kind === 'swap') { if (twin(p, i, arg)) return toast(`Tu as déjà un ${PM_DEX[i.pokepomId].name} dans ton équipe.`); return setTeam(team.map((u) => (u === arg ? sel : u))); }
    if (kind === 'drop') { if (team.length < 2) return toast('Garde au moins un PokePom dans ton équipe.'); return setTeam(team.filter((u) => u !== sel)); }
    if (kind === 'first') { return setTeam([sel, ...team.filter((_, k) => k !== at)]); }
    if (kind === 'item') { if (i.equippedItem === arg) pmUnequipItem(p, sel); else pmEquipItem(p, sel, arg); return draw(); }
    if (kind === 'best') { // les trois plus hauts niveaux, espèces différentes
      const got = new Set(), best = known(p).slice().sort((a, b) => b.level - a.level || power(b) - power(a)).filter((x) => !got.has(x.pokepomId) && got.add(x.pokepomId)).slice(0, 3).map((x) => x.uid);
      if (best.join() === team.join()) return toast('Ton équipe est déjà la plus forte possible.');
      undo = team; return setTeam(best, true);
    }
    if (kind === 'undo' && undo) { const u = undo.filter((x) => byUid(p, x)); undo = null; return setTeam(u); }
    if (kind === 'heal' && fromCentre) { window.pmS4Heal(); pmSaveNow(); toast('Toute ton équipe est en pleine forme.'); draw(); }
  }
  const power = (i) => { const s = pmGetStats(i); return s.hp + s.atk + s.def + s.vit; };

  /* ── Fiche ── */
  function card(p) {
    const i = byUid(p, sel); if (!i) return '<div class="pm-tm-none">Touche un PokePom pour voir sa fiche.</div>';
    const b = PM_DEX[i.pokepomId], s = pmGetStats(i), team = p.team.map((u) => byUid(p, u)).filter(Boolean), at = team.findIndex((t) => t.uid === sel), r = pmHpr(i), max = i.level >= PM_LEVEL_MAX, need = max ? 0 : PM_XP_TABLE[i.level];
    const tal = b.talent && PM_TALENTS[b.talent], own = (p.ownedItems || []).filter((id) => PM_ITEMS[id]), dup = at < 0 && twin(p, i), worn = i.equippedItem && PM_ITEMS[i.equippedItem];
    let go;
    if (at >= 0) go = `<div class="pm-tm-acts">${at > 0 ? '<button type="button" class="pm-tm-b" data-act="first">Passer en tête</button>' : '<span class="pm-tm-lead">En tête de l’équipe</span>'}${team.length > 1 ? '<button type="button" class="pm-tm-b out" data-act="drop">Retirer</button>' : ''}</div>`;
    else if (dup) go = `<p class="pm-tm-ask">Une seule fois chaque espèce : il prend la place de l’autre.</p><div class="pm-tm-acts"><button type="button" class="pm-tm-b main" data-act="swap" data-arg="${esc(dup.uid)}">Échanger avec ${esc(nameOf(dup))} niv. ${dup.level}</button></div>`;
    else if (team.length < 3) go = '<div class="pm-tm-acts"><button type="button" class="pm-tm-b main" data-act="add">Ajouter à l’équipe</button></div>';
    else go = `<p class="pm-tm-ask">Il prend la place de :</p><div class="pm-tm-acts three">${team.map((t) => `<button type="button" class="pm-tm-b main" data-act="swap" data-arg="${esc(t.uid)}">${sprite(t, 96)}<span>${esc(nameOf(t))}</span></button>`).join('')}</div>`;
    return `<div class="pm-tm-id">${sprite(i, 192)}<div><h3>${esc(nameOf(i))}${b.legendary ? ' ✦' : ''}</h3><p>${type(b.type)}<b>Niv. ${i.level}</b></p>${hpBar(i)}<small>${r <= 0 ? 'K.O. : à soigner au Centre' : `${Math.round(s.hp * r)} / ${s.hp} PV`} · ${max ? 'niveau maximum' : `${i.xp} / ${need} XP`}</small></div></div>
      ${go}
      <dl class="pm-tm-stats"><div><dt>PV</dt><dd>${s.hp}</dd></div><div><dt>Attaque</dt><dd>${s.atk}</dd></div><div><dt>Défense</dt><dd>${s.def}</dd></div><div><dt>Vitesse</dt><dd>${s.vit}</dd></div></dl>
      <div class="pm-tm-tabs"><button type="button" data-tab="moves" aria-pressed="${tab === 'moves'}">Attaques</button><button type="button" data-tab="item" aria-pressed="${tab === 'item'}">Objet${worn ? ' : ' + esc(worn.name) : ''}</button></div>
      ${tab === 'moves' ? `<div class="pm-tm-moves">${getMoveset(i).filter(Boolean).map((m) => `<div style="--c:${PM_TYPE_COLOR[m.type] || '#888'}"><b>${esc(m.name)}</b><small>${m.power > 0 ? 'Puissance ' + m.power : 'Effet'} · ${m.accuracy} %</small></div>`).join('')}</div>
      ${tal ? `<p class="pm-tm-tal"><b>Talent : ${esc(tal.name)}.</b> ${esc(tal.desc)}</p>` : ''}` : `<div class="pm-tm-items">${own.length ? own.map((id) => { const it = PM_ITEMS[id], w = pmFindWearer(p, id), on = w && w.uid === sel; return `<button type="button" class="pm-tm-it${on ? ' on' : ''}" data-act="item" data-arg="${id}" aria-pressed="${!!on}" title="${esc(it.desc)}"><span>${it.emoji}</span><span><b>${esc(it.name)}</b><small>${on ? 'Porté · enlever' : w ? 'Porté par ' + esc(nameOf(w)) : 'Disponible'}</small></span></button>`; }).join('') : '<p class="pm-tm-ask">Aucun objet. La boutique est en Région 2, à côté du Dojo.</p>'}${worn ? `<p class="pm-tm-ask">${esc(worn.desc)}</p>` : ''}</div>`}`;
  }

  function closeSheet() { if (sheet) { sheet.remove(); sheet = null; } }
  function openSheet(p) {
    if (!sheet) {
      sheet = document.createElement('div'); sheet.className = 'pm-tm-sheet pm-in';
      sheet.addEventListener('click', (e) => { if (e.target === sheet || e.target.closest('[data-close]')) { closeSheet(); sel = null; draw(); } else click(e); });
      document.body.appendChild(sheet);
    }
    sheet.innerHTML = `<div class="pm-tm-side" role="dialog" aria-label="Fiche du PokePom"><button type="button" class="pm-tm-x" data-close aria-label="Fermer la fiche">✕</button>${card(p)}</div>`;
    paint(sheet);
  }

  /* ── Écran ── */
  function draw() {
    if (!root || !root.isConnected) return;
    const p = pmGetPlayer(), all = known(p), team = p.team.map((u) => byUid(p, u)).filter(Boolean), big = wide();
    if (sel && !byUid(p, sel)) sel = null;
    if (big && !sel && team[0]) sel = team[0].uid;
    const types = [...new Set(all.map((i) => PM_DEX[i.pokepomId].type))]; if (only && !types.includes(only)) only = '';
    const rest = all.filter((i) => !p.team.includes(i.uid)), pool = rest.filter((i) => !only || PM_DEX[i.pokepomId].type === only)
      .sort((a, b) => (sort === 'nom' ? nameOf(a).localeCompare(nameOf(b), 'fr') : sort === 'type' ? PM_DEX[a.pokepomId].type.localeCompare(PM_DEX[b.pokepomId].type) : 0) || b.level - a.level || nameOf(a).localeCompare(nameOf(b), 'fr'));
    const hurt = team.some((i) => pmHpr(i) < 1);
    root.innerHTML = `
      <div class="pm-tm-top"><button type="button" class="pm-tm-b" data-exit>← ${fromCentre ? 'Centre' : 'Retour'}</button><h2>Mon équipe</h2>
        <div class="pm-tm-tools">${fromCentre && hurt ? '<button type="button" class="pm-tm-b main" data-act="heal">Soigner</button>' : ''}${undo ? '<button type="button" class="pm-tm-b" data-act="undo">Annuler</button>' : '<button type="button" class="pm-tm-b" data-act="best" title="Prend tes trois plus hauts niveaux">Équipe auto</button>'}</div></div>
      <div class="pm-tm-cols">
        <section class="pm-tm-team" aria-label="Ton équipe">${[0, 1, 2].map((k) => { const i = team[k]; if (!i) return `<div class="pm-tm-slot empty"><span>Place libre</span></div>`; const it = i.equippedItem && PM_ITEMS[i.equippedItem]; return `<button type="button" class="pm-tm-slot${i.uid === sel ? ' on' : ''}" data-sel="${esc(i.uid)}">${k === 0 ? '<em>En tête</em>' : ''}${sprite(i)}<span class="pm-tm-t"><b>${esc(nameOf(i))}</b><small>Niv. ${i.level}</small>${hpBar(i)}${it ? `<small class="pm-tm-obj">${it.emoji} ${esc(it.name)}</small>` : ''}</span></button>`; }).join('')}</section>
        <section class="pm-tm-pool" aria-label="Réserve"><div class="pm-tm-bar"><h3>Réserve <small>${pool.length}</small></h3>${rest.length > 6 ? `<select data-only aria-label="Filtrer par type"><option value="">Tous types</option>${types.map((t) => `<option value="${t}"${t === only ? ' selected' : ''}>${PM_TYPE_LABEL[t] || t}</option>`).join('')}</select><select data-sort aria-label="Trier">${['niveau', 'nom', 'type'].map((s) => `<option value="${s}"${s === sort ? ' selected' : ''}>Trier : ${s}</option>`).join('')}</select>` : ''}</div>
          <div class="pm-tm-grid"></div><div class="pm-tm-nav" hidden><button type="button" data-pg="-1" aria-label="Page précédente">‹</button><b></b><button type="button" data-pg="1" aria-label="Page suivante">›</button></div></section>
        ${big ? `<aside class="pm-tm-side" aria-label="Fiche du PokePom">${card(p)}</aside>` : ''}
      </div>`;
    // la réserve se tourne en pages : autant de rangées que l'écran en montre
    const grid = root.querySelector('.pm-tm-grid'), nav = root.querySelector('.pm-tm-nav'), small = !big, min = small ? 78 : 104, H = small ? 114 : 128, gap = 8;
    const cols = Math.max(3, Math.floor((grid.clientWidth + gap) / (min + gap))), zone = grid.parentElement;
    const top = grid.getBoundingClientRect().top, room = innerHeight - top - 78, rows = fs() ? Math.max(1, Math.min(8, Math.floor((room + gap) / (H + gap)))) : small ? 3 : 4, per = cols * rows, n = Math.max(1, Math.ceil(pool.length / per));
    page = Math.max(0, Math.min(n - 1, page));
    grid.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`; grid.style.gridAutoRows = H + 'px';
    grid.innerHTML = pool.slice(page * per, page * per + per).map((i) => `<button type="button" class="pm-tm-c${i.uid === sel ? ' on' : ''}" data-sel="${esc(i.uid)}" style="--c:${PM_TYPE_COLOR[PM_DEX[i.pokepomId].type] || '#888'}">${sprite(i)}<b>${esc(nameOf(i))}</b><small>Niv. ${i.level}</small>${pmHpr(i) < 1 ? hpBar(i) : ''}</button>`).join('') || `<p class="pm-tm-ask">${rest.length ? 'Aucun PokePom de ce type en réserve.' : 'Ta réserve est vide. Gagne des combats sauvages pour capturer des PokePoms.'}</p>`;
    nav.hidden = n < 2; nav.querySelector('b').textContent = `${page + 1} / ${n}`; nav.querySelector('[data-pg="-1"]').disabled = !page; nav.querySelector('[data-pg="1"]').disabled = page === n - 1;
    paint(root);
    if (!big && sel) openSheet(p); else closeSheet();
  }
  function click(e) {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.exit !== undefined) return leave();
    if (b.dataset.sel) { sel = b.dataset.sel; draw(); return; }
    if (b.dataset.tab) { tab = b.dataset.tab; draw(); return; }
    if (b.dataset.pg) { page += +b.dataset.pg; draw(); return; }
    if (b.dataset.act) { const k = b.dataset.act, f = !wide() && (k === 'add' || k === 'swap' || k === 'drop' || k === 'first'); act(k, b.dataset.arg); if (f && sheet) { closeSheet(); sel = null; draw(); } }
  }
  window.pmRenderTeamManager = function (host) {
    host.innerHTML = '<div class="pm-wrap pm-in pm-tm"></div>'; root = host.firstElementChild;
    root.addEventListener('click', click);
    root.addEventListener('change', (e) => { if (e.target.matches('[data-only]')) only = e.target.value; else if (e.target.matches('[data-sort]')) sort = e.target.value; page = 0; draw(); });
    draw();
  };
  let was = '';
  const again = () => { const k = innerWidth + 'x' + innerHeight + fs(); if (k !== was) { was = k; if (root && root.isConnected) draw(); } };
  window.addEventListener('resize', again);
  new MutationObserver(() => { again(); if (sheet && !(root && root.isConnected)) closeSheet(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('keydown', (e) => { if (e.key !== 'Escape' || !root || !root.isConnected) return; if (sheet) { closeSheet(); sel = null; draw(); } else if (!fs()) leave(); });

  /* ── Centre PokePom : l'état de l'équipe et le soin d'abord, le reste à côté ── */
  window.pmCentreHtml = function (p) {
    const team = pmGetTeam(p), hurt = p.collection.some((i) => i && pmHpr(i) < 1);
    return `<div class="pm-ctr"><section class="pm-ctr-team"><h3>Ton équipe</h3><div class="pm-ctr-row">${[0, 1, 2].map((k) => { const i = team[k]; return i ? `<button type="button" class="pm-ctr-m" data-mon-uid="${esc(i.uid)}">${sprite(i)}<b>${esc(nameOf(i))}</b><small>${pmHpr(i) <= 0 ? 'K.O.' : 'Niv. ' + i.level}</small>${hpBar(i)}</button>` : '<button type="button" class="pm-ctr-m empty" data-ctr="team"><span>+</span><small>Place libre</small></button>'; }).join('')}</div>
        <div class="pm-ctr-go"><button type="button" class="pm-tm-b main" data-ctr="heal"${hurt ? '' : ' disabled'}>${hurt ? 'Tout soigner' : 'Tous en forme'}</button><button type="button" class="pm-tm-b" data-ctr="team">Gérer l’équipe</button></div></section>
      <section class="pm-ctr-more"><button type="button" class="pm-ctr-l" data-ctr="dex"><b>PomeDex</b><small>${new Set(p.collection.map((i) => i && i.pokepomId)).size} / ${PM_DEX_IDS.length} capturés</small></button><button type="button" class="pm-ctr-l" data-ctr="info"><b>Guide</b><small>Types, arènes, astuces</small></button></section></div>`;
  };
  window.pmBindCentre = function (el, on) {
    paint(el);
    el.querySelectorAll('[data-ctr]').forEach((b) => b.addEventListener('click', () => on(b.dataset.ctr)));
    el.querySelectorAll('[data-mon-uid]').forEach((b) => b.addEventListener('click', () => { sel = b.dataset.monUid; on('team'); }));
  };

  const css = document.createElement('style');
  css.textContent = `
    .pm-tm button,.pm-tm-sheet button,.pm-ctr button,.pm-tm select{font:600 14px/1.2 var(--font,system-ui,sans-serif);color:#2A2230;cursor:pointer}
    .pm-tm :is(h2,h3,h4,p,dl,dd),.pm-tm-sheet :is(h2,h3,h4,p,dl,dd),.pm-ctr :is(h3,p){margin:0}
    .pm-tm-b{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:8px 18px;border:2px solid #2A2230;border-radius:999px;background:#FFFDF6;box-shadow:0 3px 0 #2A2230;transition:transform .1s,box-shadow .1s,background .15s}
    .pm-tm-b:hover:not(:disabled){background:#FFF4C6}.pm-tm-b:active:not(:disabled){transform:translateY(3px);box-shadow:0 0 0 #2A2230}
    .pm-tm-b.main{background:#F5CF4A}.pm-tm-b.main:hover:not(:disabled){background:#FFDE6B}.pm-tm-b.out{background:#FFE3E0}.pm-tm-b:disabled{cursor:default;background:#DDEFD8;box-shadow:none;border-color:#7FA878;color:#3F6B38}
    :is(.pm-tm,.pm-tm-sheet,.pm-ctr) button:focus-visible,.pm-tm select:focus-visible{outline:3px solid #5BB3D6;outline-offset:2px}
    .pm-tm-hp{display:block;width:100%;height:8px;border-radius:6px;background:#3A3448;border:1.5px solid #2A2230;overflow:hidden;box-sizing:border-box}.pm-tm-hp i{display:block;height:100%;transition:width .6s}.pm-tm-hp .ok{background:#4CC46A}.pm-tm-hp .mid{background:#F0B92E}.pm-tm-hp .low{background:#E0403A}.pm-tm-hp.ko{background:#C9A0A0}
    #page-pokepom .pm-tm-pic,.pm-tm-pic{width:72px;height:72px;flex:none;border-radius:0}
    .pm-tm-type{padding:3px 10px;border-radius:99px;font-size:12px;font-weight:700;color:#2A2230;background:color-mix(in srgb,var(--c) 45%,#fff);border:1.5px solid var(--c)}
    #page-pokepom .pm-wrap.pm-tm{gap:14px;width:100%;max-width:1320px;margin-inline:auto}
    .pm-tm-top{display:flex;align-items:center;gap:14px}.pm-tm-top h2{font-size:24px;font-weight:700;color:#F4EFE6;flex:1}.pm-tm-tools{display:flex;gap:10px}
    .pm-tm-cols{display:grid;grid-template-columns:236px minmax(0,1fr) 340px;gap:16px;align-items:start}
    .pm-tm-team{display:grid;gap:10px}
    .pm-tm-slot{position:relative;display:flex;align-items:center;gap:10px;width:100%;min-height:104px;padding:10px;text-align:left;background:#FFFDF6;border:3px solid #2A2230;border-radius:16px;box-shadow:0 4px 0 #2A2230}
    .pm-tm-slot:hover{background:#FFF4C6}.pm-tm-slot.on{background:#FFF0B0;border-color:#E0A800}
    .pm-tm-slot em{position:absolute;left:10px;top:-9px;padding:2px 9px;border-radius:99px;background:#5BB3D6;border:2px solid #2A2230;color:#10222B;font:700 11px/1.2 var(--font,sans-serif)}
    .pm-tm-t{display:grid;gap:4px;flex:1;min-width:0}.pm-tm-t b{font-size:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pm-tm :is(small),.pm-tm-sheet small,.pm-ctr small{font-size:12.5px;font-weight:500;color:#5A5468}
    .pm-tm-obj{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .pm-tm-slot.empty{justify-content:center;background:rgba(255,253,246,.08);border-style:dashed;border-color:rgba(244,239,230,.35);box-shadow:none;color:#C9D6CC;font:600 14px/1.2 var(--font,sans-serif)}
    .pm-tm-pool{display:grid;gap:10px;min-width:0}.pm-tm-bar{display:flex;align-items:center;gap:8px;min-height:44px}.pm-tm-bar h3{flex:1;font-size:17px;color:#F4EFE6!important}.pm-tm-bar h3 small{color:#A3B4A8;margin-left:4px}
    .pm-tm select{min-height:44px;max-width:150px;padding:0 10px;border-radius:12px;border:2px solid #2A2230;background:#FFFDF6}
    .pm-tm-grid{display:grid;gap:8px}.pm-tm-grid>p{grid-column:1/-1;color:#C9D6CC}
    .pm-tm-c{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-width:0;padding:4px 6px 6px;background:#FFFDF6;border:2px solid #2A2230;border-bottom:5px solid var(--c);border-radius:14px}
    .pm-tm-c:hover{background:#FFF4C6}.pm-tm-c.on{background:#FFF0B0;box-shadow:0 0 0 3px #F5CF4A}.pm-tm-c>*{flex:none}.pm-tm-c b{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13.5px}
    #page-pokepom .pm-tm-c .pm-tm-pic{width:64px;height:64px}.pm-tm-c .pm-tm-hp{height:6px;width:80%}
    .pm-tm-nav{display:flex;align-items:center;justify-content:center;gap:16px;color:#F4EFE6}.pm-tm-nav[hidden]{display:none}.pm-tm .pm-tm-nav b{color:#F4EFE6;min-width:52px;text-align:center}.pm-tm-nav button{width:48px;height:44px;border:0;border-radius:99px;background:#F5CF4A;font-size:22px}.pm-tm-nav button:disabled{opacity:.3;cursor:default}
    .pm-tm-side{display:grid;gap:12px;align-content:start;padding:16px;background:#FFFDF6;color:#2A2230;border:3px solid #2A2230;border-radius:18px;box-shadow:0 5px 0 #2A2230;box-sizing:border-box}
    .pm-tm-id{display:flex;align-items:center;gap:12px}.pm-tm-id>div{flex:1;min-width:0;display:grid;gap:6px}.pm-tm-id h3{font-size:20px;color:#2A2230}.pm-tm-id p{display:flex;align-items:center;gap:8px;font-size:14px}
    #page-pokepom .pm-tm-id .pm-tm-pic,.pm-tm-sheet .pm-tm-id .pm-tm-pic{width:104px;height:104px}
    .pm-tm-acts{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.pm-tm-acts .pm-tm-b{flex:1}.pm-tm-lead{flex:1;font-weight:600;font-size:14px;color:#3F6B38}.pm-tm-ask{font-size:13.5px;line-height:1.4;color:#5A5468}
    .pm-tm-acts.three{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}.pm-tm-acts.three .pm-tm-b{flex-direction:column;gap:0;padding:4px 4px 8px;border-radius:14px}.pm-tm-acts.three span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px}
    #page-pokepom .pm-tm-acts .pm-tm-pic,.pm-tm-sheet .pm-tm-acts .pm-tm-pic{width:48px;height:48px}
    .pm-tm-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.pm-tm-stats div{padding:6px 2px;border-radius:10px;background:#F3EDDD;text-align:center}.pm-tm-stats dt{font-size:12px;color:#5A5468}.pm-tm-stats dd{font-weight:700;font-size:17px}
    .pm-tm-moves{display:grid;grid-template-columns:1fr 1fr;gap:6px}.pm-tm-moves div{display:grid;gap:1px;padding:6px 8px;border-radius:8px;background:#F3EDDD;border-left:5px solid var(--c)}.pm-tm-moves b{font-size:13.5px}.pm-tm-moves small{font-size:12px}
    .pm-tm-tabs{display:grid;grid-template-columns:auto 1fr;gap:4px;padding:4px;border-radius:12px;background:#E9E1CC}.pm-tm-tabs button{min-height:38px;padding:4px 14px;border:0;border-radius:9px;background:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pm-tm-tabs button[aria-pressed=true]{background:#FFFDF6;box-shadow:0 1px 3px rgba(42,34,48,.3)}
    .pm-tm-tal{font-size:13.5px;line-height:1.4}.pm-tm-items{display:grid;grid-template-columns:1fr 1fr;gap:6px}.pm-tm-items>p{grid-column:1/-1}
    .pm-tm-it{display:flex;align-items:center;gap:8px;min-height:48px;padding:6px 8px;text-align:left;background:#fff;border:2px solid #CFC6B0;border-radius:12px}.pm-tm-it>span:last-child{display:grid;min-width:0}.pm-tm-it b{font-size:13px}.pm-tm-it small{font-size:12px}.pm-tm-it:hover{border-color:#2A2230}.pm-tm-it.on{background:#FFF0B0;border-color:#E0A800}
    .pm-tm-none{color:#5A5468;padding:24px 0;text-align:center}
    .pm-tm-sheet{position:fixed;inset:0;z-index:8000;display:flex;align-items:flex-end;justify-content:center;background:rgba(6,10,8,.6)}
    .pm-tm-sheet .pm-tm-side{position:relative;width:min(560px,100%);max-height:calc(100dvh - 12px);overflow:auto;border-radius:22px 22px 0 0;border-bottom:0;padding-bottom:calc(16px + env(safe-area-inset-bottom,0px));box-shadow:none;animation:pmTmUp .22s ease-out}
    .pm-tm-x{position:absolute;right:10px;top:10px;width:44px;height:44px;border-radius:50%;border:2px solid #2A2230;background:#F3EDDD}.pm-tm-sheet .pm-tm-id{padding-right:46px}
    @keyframes pmTmUp{from{transform:translateY(40px);opacity:0}}
    @media (max-width:999px),(max-height:559px){
      .pm-tm-cols{grid-template-columns:minmax(0,1fr);gap:12px}.pm-tm-team{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
      .pm-tm-slot{flex-direction:column;justify-content:flex-start;gap:2px;min-height:0;padding:10px 6px 8px;text-align:center}.pm-tm-t{width:100%}.pm-tm-t b{font-size:14px}.pm-tm-slot em{left:50%;transform:translateX(-50%);white-space:nowrap}
      #page-pokepom .pm-tm-pic{width:60px;height:60px}#page-pokepom .pm-tm-c .pm-tm-pic{width:52px;height:52px}.pm-tm-c b{font-size:12.5px}
      .pm-tm-top{gap:10px}.pm-tm-top h2{font-size:19px}.pm-tm-b{padding:8px 14px}
    }
    @media (max-width:480px){.pm-tm-top{flex-wrap:wrap}.pm-tm-top h2{order:-1;flex-basis:100%}.pm-tm-tools{margin-left:auto}.pm-tm-bar h3{font-size:15px}.pm-tm select{max-width:118px;padding:0 6px;font-size:13px}}
    @media (orientation:landscape) and (max-height:559px){
      .pm-tm-cols{grid-template-columns:216px minmax(0,1fr)}.pm-tm-team{grid-template-columns:1fr;gap:9px}.pm-tm-slot{flex-direction:row;text-align:left;min-height:0;padding:4px 8px}#page-pokepom .pm-tm-slot .pm-tm-pic{width:52px;height:52px}.pm-tm-slot em{left:auto;right:8px;transform:none}.pm-tm-obj{display:none}
      .pm-tm-sheet{align-items:center}.pm-tm-sheet .pm-tm-side{width:min(800px,calc(100vw - 24px));border-radius:18px;border-bottom:3px solid #2A2230;grid-template-columns:1fr 1fr;column-gap:16px;row-gap:8px;padding:12px;padding-bottom:12px}
      .pm-tm-sheet .pm-tm-side{align-items:start;grid-template-rows:auto auto 1fr}.pm-tm-sheet .pm-tm-tabs{grid-column:2;grid-row:1;margin-right:52px}.pm-tm-sheet :is(.pm-tm-moves,.pm-tm-items){grid-column:2;grid-row:2/span 2}.pm-tm-sheet .pm-tm-tal{grid-column:1/-1}.pm-tm-sheet .pm-tm-id .pm-tm-pic{width:76px;height:76px}.pm-tm-sheet .pm-tm-it{min-height:42px;padding:3px 8px}.pm-tm-sheet .pm-tm-id{padding-right:0}
    }
    html.pm-fs .pm-tm-top{padding-right:130px;min-height:46px}html.pm-fs #main-content:has(.pm-tm){padding-top:calc(env(safe-area-inset-top,0px) + 8px);padding-bottom:calc(env(safe-area-inset-bottom,0px) + 10px)}
    @media (max-width:480px){html.pm-fs .pm-tm-top{padding-right:0}html.pm-fs .pm-tm-top h2{padding-right:120px;min-height:38px;display:flex;align-items:center}}
    .pm-ctr{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);gap:14px;width:100%}
    .pm-ctr section{min-width:0}.pm-ctr-team{display:grid;gap:12px;padding:16px;background:#FFFDF6;border:3px solid #2A2230;border-radius:18px;box-shadow:0 5px 0 #2A2230}.pm-ctr h3{font-size:17px;color:#2A2230}
    .pm-ctr-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.pm-ctr-m{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-width:0;padding:8px;border:2px solid #CFC6B0;border-radius:14px;background:#F3EDDD}.pm-ctr-m:hover{border-color:#2A2230;background:#FFF4C6}.pm-ctr-m b{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:15px}.pm-ctr-m.empty{border-style:dashed;background:none}.pm-ctr-m.empty span{font-size:28px}
    #page-pokepom .pm-ctr .pm-tm-pic{width:88px;height:88px}
    .pm-ctr-go{display:grid;grid-template-columns:1fr 1fr;gap:10px}.pm-ctr-go .pm-tm-b{min-height:50px;font-size:15px}
    .pm-ctr-more{display:grid;gap:10px;align-content:start}.pm-ctr-l{display:grid;gap:2px;align-content:center;min-height:64px;padding:10px 16px;text-align:left;background:#FFFDF6;border:3px solid #2A2230;border-radius:16px;box-shadow:0 4px 0 #2A2230}.pm-ctr-l:hover{background:#FFF4C6}.pm-ctr-l b{font-size:16px}
    .pm-ctr-more .pm-int-panel{max-width:none;margin:0;box-sizing:border-box;border-radius:16px}.pm-ctr-more .pm-int-avs{gap:6px;flex-wrap:nowrap}.pm-ctr-more .pm-int-av{flex:1;min-width:0;padding:6px 2px}
    .pm-in:has(.pm-ctr){width:100%;max-width:1080px;margin-inline:auto}
    @media (min-width:701px){.pm-in:has(.pm-ctr) .pm-int{flex-direction:row;max-width:none;margin:0}.pm-in:has(.pm-ctr) .pm-int-stage{flex:none;width:min(46%,380px);border-radius:18px 0 0 18px}.pm-in:has(.pm-ctr) .pm-int-talk{flex:1;border-top:3px solid #2A2230;border-left:0;border-radius:0 18px 18px 0;padding-top:40px}.pm-in:has(.pm-ctr) .pm-int-name{top:12px}}
    .pm-in:has(.pm-ctr) .pm-int-panel h3{margin-bottom:8px}
    @media (min-width:1000px) and (min-height:560px){html.pm-fs #main-content .pm-in:has(.pm-ctr){max-width:min(1080px,100% - 250px)}html.pm-fs #main-content .pm-in:has(.pm-ctr) .pm-int{max-width:none;margin:0;padding-right:0}}
    @media (max-height:760px) and (min-width:1000px){.pm-tm-side:has(.pm-tm-items) .pm-tm-stats{display:none}.pm-tm-side{gap:9px;padding:12px}#page-pokepom .pm-tm-id .pm-tm-pic{width:84px;height:84px}}
    @media (max-width:700px){.pm-ctr{grid-template-columns:minmax(0,1fr)}.pm-ctr-team{padding:12px}#page-pokepom .pm-ctr .pm-tm-pic{width:64px;height:64px}.pm-ctr-go .pm-tm-b{padding:8px 6px;font-size:14px}.pm-ctr-more{grid-template-columns:1fr 1fr}.pm-ctr-more .pm-int-panel{grid-column:1/-1;padding:10px}}
    @media (max-width:700px) and (orientation:portrait){
      html.pm-fs .pm-in:has(.pm-ctr){gap:12px}html.pm-fs .pm-in:has(.pm-ctr) .pm-int-stage{aspect-ratio:320/112}html.pm-fs .pm-in:has(.pm-ctr) .pm-int-talk{min-height:104px;padding-top:24px;padding-bottom:10px}html.pm-fs .pm-in:has(.pm-ctr) .pm-int-line{font-size:15px;line-height:1.35}
      html.pm-fs .pm-ctr{gap:12px}html.pm-fs .pm-ctr-l{min-height:54px;padding:6px 14px}html.pm-fs .pm-ctr-team{gap:8px}
    }
    @media (orientation:landscape) and (max-height:559px){
      html.pm-fs .pm-in:has(.pm-ctr){display:grid;grid-template-columns:220px minmax(0,1fr);gap:12px;align-items:start;max-width:none;padding-top:44px}
      html.pm-fs .pm-in:has(.pm-ctr) .pm-int{flex-direction:column;width:auto;max-width:none;padding-right:0}html.pm-fs .pm-in:has(.pm-ctr) .pm-int-stage{width:100%;border-radius:16px 16px 0 0}html.pm-fs .pm-in:has(.pm-ctr) .pm-int-talk{border-radius:0 0 16px 16px;border-top:0;padding:26px 12px 10px}html.pm-fs .pm-in:has(.pm-ctr) .pm-int-line{font-size:14px;line-height:1.35}html.pm-fs .pm-in:has(.pm-ctr) .pm-int-name{top:-10px}
      html.pm-fs .pm-ctr{grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:12px}html.pm-fs .pm-ctr-team{gap:8px;padding:10px 12px}html.pm-fs .pm-ctr-l{min-height:50px;padding:4px 12px}#page-pokepom .pm-ctr .pm-tm-pic{width:60px;height:60px}.pm-ctr-more .pm-int-panel{padding:8px}.pm-ctr-more .pm-int-av span{font-size:11px}.pm-ctr-go .pm-tm-b{padding:6px 8px;font-size:13.5px}
    }
    @media (prefers-reduced-motion:reduce){.pm-tm-sheet .pm-tm-side{animation:none}.pm-tm-hp i{transition:none}}
  `;
  document.head.appendChild(css);
})();
