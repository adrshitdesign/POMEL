import { icon } from '../lib/icons.js';
import { esc } from '../lib/dom.js';
import { nf } from '../lib/fmt.js';
import { act, store } from '../lib/store.js';
import { api } from '../api/index.js';
import { toastGain, zestBurst, confirmBox } from '../lib/ui.js';
import { avatarHtml, nameHtml } from '../lib/people.js';

export default {
  async mount(el) {
    const { createCarriere, dossierDuJour, BADGES, FINS, LEGENDES } = await import('../games/carriere/engine.js');
    const { EVENEMENTS } = await import('../games/carriere/data.js');
    let today = await api.call('carriere_today');

    const home = () => {
      const reg = today.registry;
      const dossier = dossierDuJour(today.seed);
      el.innerHTML = `<div class="page">
        <section class="hero" style="align-items:flex-start">
          <div class="hero-text">
            <span class="eyebrow">Carrière · Évaluation annuelle</span>
            <h1 class="display">Six services.<br><b>Un seul RER.</b></h1>
            <p class="lead">Tu entres chez ${'POMEL'} à 23 ans. Un choix par exercice, et rien n’est neutre. La carrière du jour est la même pour tout le monde : même dossier d’embauche, mêmes retards, mêmes tirages. Seuls tes choix font la différence. Garde l’œil ouvert : la maison a ses légendes.</p>
            <div class="cr-today"><span class="label">${icon('career')}Dossier du jour</span>${dossier.map((d) => `<span class="cr-chip"><em>${esc(d.champ)}</em>${esc(d.label)}</span>`).join('')}</div>
            <div class="row">
              ${today.played ? `<span class="tag leaf" style="height:46px;font-size:12px">Carrière du jour jouée · ${today.mine.score} pts</span>` : `<button class="btn btn-primary btn-lg" data-play="ranked">${icon('career')}Jouer la carrière du jour</button>`}
              <button class="btn btn-ghost btn-lg" data-play="free">Mode libre</button>
            </div>
            <p class="hint">Score = note × 2 + ancienneté × 6 + échelon × 25 + bonus de fin + 3 par ligne au palmarès, multiplié par la difficulté du service (×1,1 à ×1,45).<br>Carrière du jour : 2 Pomels par point. Mode libre : tu choisis ton dossier, 1 Pomel pour 4 points (${nf(today.free_cap || 1000)} par jour au plus) et un classement de la semaine à part. Plafond Carrière : 5 000 Pomels par jour, classée et libre confondues.</p>
          </div>
          <div class="hero-fruit" style="align-items:stretch">
            <div class="card" style="width:100%">
              <div class="row-between"><span class="label">Classement du jour · ${today.count} joueur${today.count > 1 ? 's' : ''}</span><a class="btn btn-quiet btn-sm" href="#/classements/carriere">Semaine</a></div>
              <ol class="list" style="border:0;background:transparent">${today.top.map((r, i) => `<li class="${r.user_id === store.me.id ? 'me' : ''}" style="padding:10px 4px"><span class="rank r${i + 1}">${i + 1}</span>${avatarHtml(r.author, 'sm')}<span class="li-main">${nameHtml(r.author)}<span class="muted xsmall">${esc(r.fin_label || '')} · ${r.years} ans</span></span><b class="tnum">${r.score}</b></li>`).join('') || '<li class="muted small">Personne n’a encore joué aujourd’hui.</li>'}</ol>
            </div>
            <div class="card" style="width:100%">
              <div class="row-between"><span class="label">Mode libre · records de la semaine</span>${today.free_best ? `<span class="tag">Ton record : ${today.free_best}</span>` : ''}</div>
              <ol class="list" style="border:0;background:transparent">${(today.free_top || []).map((r, i) => `<li class="${r.user_id === store.me.id ? 'me' : ''}" style="padding:10px 4px"><span class="rank r${i + 1}">${i + 1}</span>${avatarHtml(r.author, 'sm')}<span class="li-main">${nameHtml(r.author)}<span class="muted xsmall">${esc(r.fin_label || '')} · ${r.years} ans</span></span><b class="tnum">${r.score}</b></li>`).join('') || '<li class="muted small">Aucune carrière libre cette semaine.</li>'}</ol>
            </div>
          </div>
        </section>
        <section class="section" data-compare hidden></section>
        <section class="split">
          <div class="main section"><span class="eyebrow">Fins découvertes · ${reg.fins.length}/${Object.keys(FINS).length}</span>
            <div class="grid" style="--min:200px">${Object.entries(FINS).map(([k, f]) => `<div class="card pad-sm" style="${reg.fins.includes(k) ? '' : 'opacity:.45'}"><span class="mono xsmall ${reg.fins.includes(k) ? 'flesh' : 'faint'}">${reg.fins.includes(k) ? esc(f.tampon) : '▢ ' + '—'.repeat(Math.min(12, Math.round(f.tampon.length / 2)))}</span></div>`).join('')}</div></div>
          <div class="side section"><span class="eyebrow">Registre</span>
            <div class="kpis"><div class="kpi"><span class="label">Carrières</span><span class="v">${reg.parties}</span></div><div class="kpi"><span class="label">Distinctions</span><span class="v">${reg.badges.length}<span class="faint" style="font-size:16px">/${Object.keys(BADGES).length}</span></span></div></div>
            <span class="eyebrow">Légendes croisées · ${Object.keys(LEGENDES).filter((k) => reg.badges.includes(k)).length}/${Object.keys(LEGENDES).length}</span>
            <div class="cr-legendes">${Object.entries(LEGENDES).map(([k, n]) => (reg.badges.includes(k) ? `<span class="on">${esc(n)}</span>` : '<span aria-label="Légende pas encore croisée">?</span>')).join('')}</div>
            ${reg.debloques.includes('direction') ? '<span class="tag zest">Service Direction débloqué</span>' : '<span class="muted small">Termine une carrière par PASSÉ DIRECTION pour débloquer le service Direction.</span>'}</div>
        </section>
      </div>`;
      if (today.played) compare();
      el.querySelectorAll('[data-play]').forEach((b) => b.addEventListener('click', async () => {
        const ranked = b.dataset.play === 'ranked';
        if (ranked && !(await confirmBox('Une seule partie classée par jour. Tu es prêt·e à ouvrir ton dossier ?', { ok: 'Ouvrir le dossier' }))) return;
        play(ranked);
      }));
    };

    // Après la carrière du jour : exercice par exercice, qui a fait pareil et qui a fait autrement
    const compare = async () => {
      const rows = await api.call('carriere_compare').catch(() => []), box = el.querySelector('[data-compare]');
      if (!box || !rows.length) return;
      const mine = (today.mine?.choices || []).filter((c) => !String(c.ev).startsWith('creation:'));
      const list = mine.map((c) => {
        const ev = EVENEMENTS.find((x) => x.id === c.ev), all = rows.filter((r) => r.ev === c.ev);
        if (!ev || !all.length) return null;
        return { ev, c, same: all.filter((r) => r.i === c.i).flatMap((r) => r.who), other: all.filter((r) => r.i !== c.i) };
      }).filter(Boolean).sort((a, b) => b.other.length - a.other.length);
      if (!list.length) return;
      const clean = (t) => esc(String(t || '').replace(/\{salle\}/g, 'la salle').replace(/\{[^}]*\}/g, 'l’autre service')), who = (l) => l.slice(0, 4).map(esc).join(', ') + (l.length > 4 ? ` +${l.length - 4}` : '');
      const row = ({ ev, c, same, other }) => `<article class="card pad-sm cr-cmp"><b>${clean(ev.titre)}</b><span class="mine">Toi : ${clean(ev.choix[c.i]?.label)}${same.length ? ` <em>· comme ${who(same)}</em>` : ' <em>· personne d’autre</em>'}</span>${other.map((o) => `<span class="muted small">${who(o.who)} : ${clean(ev.choix[o.i]?.label)}</span>`).join('')}</article>`;
      box.innerHTML = `<div class="row-between"><span class="eyebrow">Tes choix du jour face aux collègues</span><span class="mono xsmall muted">${list.length} situation${list.length > 1 ? 's' : ''} en commun</span></div><div class="grid" style="--min:300px">${list.slice(0, 4).map(row).join('')}</div>${list.length > 4 ? `<details class="cr-cmp-more"><summary class="btn btn-ghost btn-sm">Voir les ${list.length - 4} autres</summary><div class="grid" style="--min:300px">${list.slice(4).map(row).join('')}</div></details>` : ''}`;
      box.hidden = false;
    };

    const play = (ranked) => {
      let token = null;
      api.call('game_start', { game: 'carriere' }).then((r) => { token = r.token; }).catch(() => {});
      el.innerHTML = `<div class="page" style="gap:24px;max-width:960px"><div class="row-between"><span class="eyebrow">${ranked ? 'Carrière du jour · classée' : 'Mode libre'}</span>${ranked ? '' : '<button class="btn btn-quiet btn-sm" data-quit>Abandonner</button>'}</div><div data-game></div></div>`;
      el.querySelector('[data-quit]')?.addEventListener('click', home);
      const seed = ranked ? today.seed : `libre|${Date.now()}|${Math.random()}`;
      createCarriere(el.querySelector('[data-game]'), {
        seed, pseudo: store.me.pseudo, ranked, registry: today.registry, preset: ranked ? dossierDuJour(today.seed) : null,
        onEnd: async ({ result, choices, journal, flags, el: after }) => {
          after.innerHTML = '<span class="mono xsmall">ENREGISTREMENT…</span>';
          const r = await act('carriere_submit', { ranked, choices, result, flags, token }).catch(() => null);
          today = await api.call('carriere_today');
          if (!r) { after.innerHTML = '<span class="mono xsmall">Score non enregistré.</span>'; return; }
          if (r.error) { after.innerHTML = `<span class="mono xsmall">${esc(r.error)}</span>`; return; }
          if (r.run.reward) { toastGain(r.run.reward, ranked ? 'Carrière du jour' : 'Carrière libre'); if (ranked) zestBurst(); }
          let statsHtml = '';
          if (ranked) {
            const st = await api.call('carriere_stats', {}).catch(() => null);
            if (st && st.count >= 2) {
              statsHtml = `<span class="mono xsmall" style="margin-top:8px">TES CHOIX FACE À L’ÉTAGE · ${st.count} CARRIÈRES</span>
                <div class="stack" style="--gap:10px">${journal.map((j) => {
                  const ev = st.events[j.ev] || {}; const tot = Object.values(ev).reduce((a, b) => a + b, 0);
                  const same = ev[j.i] || 0; const pct = tot ? Math.round((same / tot) * 100) : 0;
                  return `<div class="cr-motif" style="grid-template-columns:90px 1fr"><span class="t">EX. ${j.ex}</span><div><b>${esc(j.titre)}</b><br><span>${esc(j.choix)}</span><br><span class="mono xsmall">${tot > 1 ? `${pct} % de l’étage a fait pareil (${same}/${tot})` : 'Tu es le seul à être passé par là.'}</span></div></div>`;
                }).join('')}</div>
                <span class="mono xsmall" style="margin-top:8px">COMMENT LES AUTRES SONT SORTIS</span>
                <div class="cr-relations">${st.exits.map((x) => `<span>${esc(x.pseudo || '?')} · ${esc(x.fin_label || x.fin)} · ${x.years} ans</span>`).join('')}</div>`;
            } else statsHtml = '<p class="mono xsmall">Les statistiques de l’étage s’afficheront dès que d’autres collègues auront joué la graine du jour.</p>';
          }
          after.innerHTML = `${!ranked ? `<div class="cr-stats"><div class="cr-stat"><span class="mono xsmall">GAIN</span><b style="font-size:30px">+${nf(r.run.reward || 0)}</b></div><div class="cr-stat"><span class="mono xsmall">RECORD LIBRE</span><b style="font-size:30px">${today.free_best || r.run.score}</b></div>${r.free_rank ? `<div class="cr-stat"><span class="mono xsmall">SEMAINE</span><b style="font-size:30px">${r.free_rank}<span style="opacity:.4;font-weight:300">e</span></b></div>` : ''}</div>${r.capped ? '<p class="mono xsmall">Plafond du jour atteint en mode libre : le score compte quand même pour le classement.</p>' : ''}` : ''}${ranked ? `<div class="cr-stats"><div class="cr-stat"><span class="mono xsmall">RANG DU JOUR</span><b style="font-size:30px">${r.rank}<span style="opacity:.4;font-weight:300">/${r.count}</span></b></div><div class="cr-stat"><span class="mono xsmall">GAIN</span><b style="font-size:30px">+${nf(r.run.reward || 0)}</b></div></div>` : ''}
            ${statsHtml}
            <div class="row"><button class="btn btn-lg" style="background:#0D1712;color:#F6EBD3" data-back>Retour au registre</button><button class="btn btn-lg btn-ghost" style="color:#0D1712;border-color:rgba(13,23,18,.3)" data-again>Rejouer en mode libre</button><button class="btn btn-lg btn-ghost" style="color:#0D1712;border-color:rgba(13,23,18,.3)" data-copy>${icon('copy')}Copier ma carrière</button></div>`;
          after.querySelector('[data-back]').onclick = home;
          after.querySelector('[data-again]').onclick = () => play(false);
          after.querySelector('[data-copy]').onclick = async () => {
            const txt = `POMEL — carrière de ${store.me.pseudo}\n${result.fin_label} · ${result.poste}\n${result.years} ans · ${result.salary} k€ · note ${result.note}/100 · ${result.score} pts${ranked ? ` · #${r.rank}/${r.count} du jour` : ''}`;
            try { await navigator.clipboard.writeText(txt); after.querySelector('[data-copy]').textContent = 'Copié'; } catch {}
          };
        },
      });
      window.scrollTo({ top: 0 });
    };
    home();
  },
};
