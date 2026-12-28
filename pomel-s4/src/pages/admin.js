// Admin : ouvertures, joueurs (solde, suspension), modération du chat, anti-triche, statistiques.
import { icon } from '../lib/icons.js';
import { esc } from '../lib/dom.js';
import { nf, timeAgo } from '../lib/fmt.js';
import { api } from '../api/index.js';
import { avatarHtml } from '../lib/people.js';
import { GAMES } from '../data/catalog.js';
import { act } from '../lib/store.js';
import { bus, toast, confirmBox, modal } from '../lib/ui.js';
import { features, loadFeatures, roadmap, setPreviewAsPlayer } from '../lib/features.js';
import { FEATURES } from '../data/roadmap.js';
import { MODE } from '../api/index.js';

const TABS = [['ouvertures', 'Ouvertures', 'map'], ['evenements', 'Événements', 'sparkle'], ['economie', 'Économie', 'coin'], ['joueurs', 'Joueurs', 'user'], ['moderation', 'Modération', 'chat'], ['triche', 'Triche et journal', 'shield'], ['stats', 'Statistiques', 'chart']];
const EV_KIND = { double: 'Gains doublés', tournoi: 'Tournoi', objectif: 'Objectif collectif' };
let tab = 'ouvertures';

// ── Économie (déc. 2026) : graphique créés / dépensés par jour, semaines, sources, exports CSV ──
let ecoDays = 30, ecoData = null;
const csv = (rows) => '\ufeff' + rows.map((r) => r.map((v) => { const t = String(v ?? ''); return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }).join(';')).join('\n');
function download(name, text) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function ecoChart(days) {
  if (!days.length) return '<p class="muted small">Pas encore de données.</p>';
  const W = 720, H = 220, pad = 28, max = Math.max(1, ...days.map((d) => Math.max(d.created, d.spent))), bw = (W - pad * 2) / days.length;
  const y = (v) => H - pad - (v / max) * (H - pad * 2);
  const bars = days.map((d, i) => {
    const x = pad + i * bw, w = Math.max(2, bw / 2 - 2), lab = d.day.slice(8, 10) + '/' + d.day.slice(5, 7);
    return `<g><title>${lab} · créés ${nf(d.created)} · dépensés ${nf(d.spent)} · ${d.players} joueurs</title>
      <rect x="${x + 1}" y="${y(d.created)}" width="${w}" height="${H - pad - y(d.created)}" rx="2" fill="var(--leaf)"/>
      <rect x="${x + 1 + w + 1}" y="${y(d.spent)}" width="${w}" height="${H - pad - y(d.spent)}" rx="2" fill="var(--flesh)"/>
      ${days.length <= 31 || i % 2 === 0 ? `<text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle" font-size="9" fill="var(--muted)">${lab}</text>` : ''}</g>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="eco-chart" role="img" aria-label="Pomels créés et dépensés par jour">
    <line x1="${pad}" x2="${W - pad}" y1="${H - pad}" y2="${H - pad}" stroke="var(--line-2)"/>
    <text x="${pad}" y="12" font-size="10" fill="var(--muted)">max ${nf(max)}</text>${bars}</svg>
    <div class="row" style="gap:16px"><span class="small"><i class="eco-dot" style="background:var(--leaf)"></i>Créés</span><span class="small"><i class="eco-dot" style="background:var(--flesh)"></i>Dépensés</span></div>`;
}
async function loadEco(box) {
  const body = box.querySelector('[data-eco-body]');
  try { ecoData = await api.call('admin_daily', { days: ecoDays }); } catch (e) { body.innerHTML = `<div class="alert">${esc(e.message || 'Erreur')}</div>`; return; }
  const d = ecoData, tc = d.days.reduce((a, x) => a + x.created, 0), ts = d.days.reduce((a, x) => a + x.spent, 0);
  const src = Object.entries(d.sources || {}).sort((a, b) => b[1] - a[1]);
  body.innerHTML = `<div class="kpis admin-kpis">${[['Créés', tc], ['Dépensés', ts], ['Solde de la période', tc - ts], ['Créés / jour (moy.)', Math.round(tc / Math.max(1, d.days.length))]].map(([l, v]) => `<div class="kpi"><span class="label">${l}</span><b class="tnum">${nf(v)}</b></div>`).join('')}</div>
    ${ecoChart(d.days)}
    <div class="eco-grid">
      <div><span class="label">Par semaine (gains par joueur actif, hors bonus uniques)</span>
        <table class="eco-table"><tr><th>Semaine</th><th>Actifs</th><th>10 % du bas</th><th>Médiane</th><th>10 % du haut</th></tr>
        ${d.weeks.map((w) => `<tr><td>${esc(w.week)}</td><td>${w.active}</td><td>${nf(w.p10)}</td><td><b>${nf(w.median)}</b></td><td>${nf(w.p90)}</td></tr>`).join('')}</table></div>
      <div><span class="label">Sources sur la période</span>
        <table class="eco-table">${src.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="tnum">${nf(v)}</td><td class="muted">${tc ? Math.round((v / tc) * 100) : 0} %</td></tr>`).join('')}</table></div>
    </div>`;
}

export default {
  async mount(el) {
    await loadFeatures({ celebrate: false });
    const draw = () => {
      const st = features.state;
      if (!st?.is_admin) { el.innerHTML = `<div class="page"><div class="empty">${icon('lock')}<span>Réservé aux admins.</span></div></div>`; return; }
      const list = FEATURES.map((f) => ({ ...f, ...st.features.find((x) => x.id === f.id) }));
      const launch = new Date(st.launch_at);
      const local = new Date(launch.getTime() - launch.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      el.innerHTML = `<div class="page" style="gap:28px">
        <div class="page-head"><span class="eyebrow">Admin</span><h1 class="h2">Piloter <b>Pomel.</b></h1></div>
        <div class="pills admin-tabs" role="tablist">${TABS.map(([k, l, ic]) => `<button class="pill ${tab === k ? 'on' : ''}" role="tab" aria-selected="${tab === k}" data-tab="${k}">${icon(ic)}${l}</button>`).join('')}</div>
        <div data-pane>${tab === 'ouvertures' ? '' : '<p class="muted">Chargement…</p>'}</div>
      </div>`;
      if (tab !== 'ouvertures') { pane(el.querySelector('[data-pane]')); return; }
      el.querySelector('[data-pane]').outerHTML = `<div class="stack" style="--gap:32px">
        <p class="lead">« Auto » suit le calendrier et l’objectif collectif. « Ouvert » et « Fermé » forcent, quoi qu’il arrive.</p>
        <section class="card pad-lg admin-launch">
          <div class="stack" style="--gap:6px"><span class="label">Jour J (lancement)</span><b>${launch.toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short' })}</b><span class="muted small">Collectif depuis : ${nf(st.collective)} Pomels</span></div>
          <form class="row" data-launch><input class="input" type="datetime-local" name="at" value="${local}" style="width:auto"><button class="btn btn-ghost">${icon('clock')}Changer le jour J</button></form>
        </section>
        <section class="card pad-lg row-between" style="gap:16px;flex-wrap:wrap">
          <div class="stack" style="--gap:6px"><span class="label">Aperçu</span><b>Voir le site comme un joueur</b><span class="muted small">Avant le jour J : page d’attente. Après : seulement ce qui est ouvert. Un bouton en bas de l’écran te ramène en mode admin.</span></div>
          <button class="btn btn-ghost" data-preview-on>${icon('user')}Voir comme un joueur</button>
        </section>
        ${st.demo ? `<section class="card pad-lg stack" style="--gap:14px;border-color:var(--zest)">
          <span class="label">Démo seulement · machine à remonter le temps</span>
          <p class="muted small">Calendrier avancé de ${st.shift_days} jour${st.shift_days > 1 ? 's' : ''}.</p>
          <div class="row"><button class="btn btn-ghost btn-sm" data-shift="1">+1 jour</button><button class="btn btn-ghost btn-sm" data-shift="7">+7 jours</button><button class="btn btn-ghost btn-sm" data-bonus="500000">+500 000 Pomels collectifs</button><button class="btn btn-quiet btn-sm" data-reset>Revenir au jour J</button></div>
        </section>` : ''}
        <section class="stack" style="--gap:12px">
          <div class="stack" style="--gap:4px"><span class="label">Jeux</span><span class="muted small">Ferme un jeu le temps d’une correction : il reste visible, marqué « fermé pour travaux », et ne compte plus de parties. Les records et classements sont gardés.</span></div>
          <div class="admin-list">${Object.entries(GAMES).map(([id, g]) => {
            const closed = (st.games_closed || []).includes(id);
            return `<div class="card admin-row ${closed ? '' : 'open'}">
              <span class="gt-ico">${icon(g.icon)}</span>
              <div class="stack grow" style="--gap:2px"><b>${esc(g.name)}</b><span class="mono xsmall muted">${closed ? 'FERMÉ TEMPORAIREMENT' : 'OUVERT'}</span></div>
              <div class="pills" role="group" aria-label="${esc(g.name)}">${[[true, 'Ouvert'], [false, 'Fermé']].map(([v, l]) => `<button class="pill ${closed === !v ? 'on' : ''}" data-game-toggle="${id}" data-open="${v ? 1 : 0}">${l}</button>`).join('')}</div>
            </div>`;
          }).join('')}</div>
        </section>
        <span class="label">Nouveautés</span>
        <div class="admin-list">${list.map((f) => {
          const mode = f.forced === true ? 'open' : f.forced === false ? 'closed' : 'auto';
          return `<div class="card admin-row ${f.open ? 'open' : ''}">
            <span class="gt-ico">${icon(f.icon)}</span>
            <div class="stack grow" style="--gap:2px"><b>${esc(f.name)}</b><span class="mono xsmall muted">${f.later ? 'SANS DATE · INVISIBLE TANT QUE TU NE L’OUVRES PAS' : `J+${f.day} · ${new Date(f.opens_at).toLocaleDateString('fr-FR')} · OU ${nf(f.goal)} POMELS`}${f.after ? ' · APRÈS ' + esc(FEATURES.find((x) => x.id === f.after)?.name.toUpperCase() || '') : ''}</span></div>
            <span class="tag ${f.open ? 'leaf' : ''}">${f.open ? 'Ouvert' : 'Fermé'}</span>
            <div class="pills" role="group" aria-label="Mode ${esc(f.name)}">${[['auto', 'Auto'], ['open', 'Ouvert'], ['closed', 'Fermé']].map(([k, l]) => `<button class="pill ${mode === k ? 'on' : ''}" data-id="${f.id}" data-mode="${k}">${l}</button>`).join('')}</div>
          </div>`;
        }).join('')}</div>
      </div>`;
    };
    // Onglets chargés à la demande
    const pane = async (box) => {
      try {
        if (tab === 'evenements') {
          const evs = await api.call('events_list');
          const now = new Date(), later = new Date(+now + 2 * 36e5), loc = (d) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
          box.innerHTML = `<section class="card pad-lg stack" style="--gap:14px"><span class="label">Créer un événement</span>
            <form class="admin-evform" data-evform>
              <label class="field"><span>Type</span><select class="input" name="kind">${Object.entries(EV_KIND).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>
              <label class="field"><span>Titre</span><input class="input" name="title" maxlength="60" placeholder="Happy hour du jeudi"></label>
              <label class="field"><span>Jeu (vide = tous pour « gains doublés »)</span><select class="input" name="game"><option value="">—</option>${Object.entries(GAMES).filter(([g]) => g !== 'drivedefi').map(([g, d]) => `<option value="${g}">${d.name}</option>`).join('')}</select></label>
              <label class="field"><span>Début</span><input class="input" type="datetime-local" name="starts" value="${loc(now)}"></label>
              <label class="field"><span>Fin</span><input class="input" type="datetime-local" name="ends" value="${loc(later)}"></label>
              <label class="field"><span>Objectif (Pomels, pour un objectif collectif)</span><input class="input" type="number" name="goal" min="0" step="1000" value="200000"></label>
              <label class="field"><span>Prix (tournoi : 1er ; objectif : chaque participant)</span><input class="input" type="number" name="prize" min="0" step="100" value="1000"></label>
              <div class="row" style="align-self:end"><button class="btn btn-primary">${icon('plus')}Créer</button></div>
            </form>
            <p class="muted small">Le « Tournoi du vendredi » se programme tout seul chaque semaine (3 000 / 1 800 / 1 050 Pomels).</p></section>
            <div class="stack" style="--gap:10px;margin-top:18px">${evs.map((e) => `<div class="card admin-row ${e.live ? 'open' : ''}"><span class="gt-ico">${icon(e.kind === 'tournoi' ? 'trophy' : e.kind === 'double' ? 'coin' : 'target')}</span>
              <div class="stack grow" style="--gap:2px"><b>${esc(e.title)}</b><span class="mono xsmall muted">${EV_KIND[e.kind].toUpperCase()}${e.game ? ' · ' + esc(GAMES[e.game]?.name || e.game).toUpperCase() : ''} · ${new Date(e.starts_at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })} → ${new Date(e.ends_at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</span></div>
              <span class="tag ${e.live ? 'leaf' : ''}">${e.live ? 'En cours' : e.ended ? 'Terminé' : 'À venir'}</span>${e.auto || e.ended ? '' : `<button class="btn btn-quiet btn-sm" data-evdel="${e.id}">${icon('close')}</button>`}</div>`).join('') || '<p class="muted">Aucun événement.</p>'}</div>`;
        } else if (tab === 'economie') {
          const r = await api.call('admin_economy');
          const maxD = Math.max(1, ...r.days.map((d) => Math.max(d.in, d.out)));
          box.innerHTML = `<div class="admin-two">
            <section class="card pad-lg stack" style="--gap:16px"><span class="label">Réglages</span>
              <form class="stack" style="--gap:14px" data-ecoform>
                <label class="field"><span>Multiplicateur de gains : <b data-v="gain">${r.eco.gain}</b></span><input type="range" name="gain" min="0.25" max="2" step="0.05" value="${r.eco.gain}"></label>
                <label class="field"><span>Multiplicateur des prix de la boutique : <b data-v="shop">${r.eco.shop}</b></span><input type="range" name="shop" min="0.25" max="3" step="0.05" value="${r.eco.shop}"></label>
                <label class="field"><span>Plafond quotidien tous jeux (0 = aucun)</span><input class="input" type="number" name="daily_total" min="0" step="500" value="${r.eco.daily_total}"></label>
                <button class="btn btn-primary" style="align-self:flex-start">${icon('check')}Appliquer</button>
              </form>
              <p class="muted small">Les gains des jeux, de PokePom et de la Carrière passent par ces réglages. La roulette, les cadeaux et les primes hebdo ne changent pas.</p>
            </section>
            <section class="card pad-lg stack" style="--gap:12px"><span class="label">Pomels créés et dépensés (14 jours)</span>
              <div class="eco-chart">${r.days.map((d) => `<div class="eco-day" title="${d.day} : +${nf(d.in)} / −${nf(d.out)}"><i class="in" style="height:${Math.round((d.in / maxD) * 100)}%"></i><i class="out" style="height:${Math.round((d.out / maxD) * 100)}%"></i><span>${d.day.slice(8, 10)}</span></div>`).join('')}</div>
              <div class="row small muted" style="gap:14px"><span><i class="dot" style="background:var(--leaf)"></i> créés</span><span><i class="dot" style="background:var(--flesh)"></i> dépensés</span><span>Solde médian : <b style="color:var(--text)">${nf(Math.round(r.median || 0))}</b></span></div>
              <span class="label" style="margin-top:8px">Plus gros soldes</span>${r.richest.map((x, i) => `<div class="row-between small"><span>${i + 1}. ${esc(x.player.pseudo)}</span><b class="tnum">${nf(x.player.balance)}</b></div>`).join('')}
              <span class="label" style="margin-top:8px">Où partent les Pomels (7 jours)</span>${Object.entries(r.sinks || {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="row-between small"><span>${esc(k)}</span><b class="tnum">${nf(v)}</b></div>`).join('') || '<p class="muted small">Rien encore.</p>'}
            </section></div>`;
        } else if (tab === 'joueurs') {
          const q = box.dataset.q || '';
          const users = await api.call('admin_users', { q });
          box.innerHTML = `<form class="row" data-search style="margin-bottom:16px"><input class="input" name="q" placeholder="Chercher un pseudo" value="${esc(q)}"><button class="btn btn-ghost">${icon('search')}Chercher</button></form>
            <div class="admin-users">${users.map((u) => `<div class="card admin-user ${u.banned ? 'banned' : ''}">
              <div class="row" style="gap:12px">${avatarHtml(u, 40)}<div class="stack" style="--gap:2px"><b>${esc(u.pseudo)}${u.is_admin ? ' <span class="tag zest">admin</span>' : ''}${u.banned ? ' <span class="tag flesh">suspendu</span>' : ''}${u.bot ? ' <span class="tag">démo</span>' : ''}</b><span class="mono xsmall muted">${nf(u.balance)} POMELS · ${u.last_seen ? 'VU ' + timeAgo(u.last_seen).toUpperCase() : 'JAMAIS VU'}${u.flags ? ` · <span style="color:var(--flesh)">${u.flags} ALERTE${u.flags > 1 ? 'S' : ''}</span>` : ''}</span></div></div>
              <div class="row admin-actions"><button class="btn btn-quiet btn-sm" data-adjust="${u.id}" data-name="${esc(u.pseudo)}">${icon('coin')}Solde</button><button class="btn btn-quiet btn-sm" data-ban="${u.id}" data-on="${u.banned ? 0 : 1}">${icon(u.banned ? 'check' : 'lock')}${u.banned ? 'Lever la suspension' : 'Suspendre'}</button><button class="btn btn-quiet btn-sm" data-admin="${u.id}" data-on="${u.is_admin ? 0 : 1}">${icon('gear')}${u.is_admin ? 'Retirer admin' : 'Rendre admin'}</button>${u.s3 ? `<span class="tag">${icon('star')}S3 : ${esc(u.s3)}</span>` : `<button class="btn btn-quiet btn-sm" data-s3link="${u.id}" data-name="${esc(u.pseudo)}">${icon('star')}Relier S3</button>`}${u.is_admin ? '' : `<button class="btn btn-quiet btn-sm" data-setpw="${u.id}" data-name="${esc(u.pseudo)}">${icon('lock')}Mot de passe</button>`}<button class="btn btn-quiet btn-sm" data-scorereset="${u.id}" data-name="${esc(u.pseudo)}">${icon('trash')}Effacer un score</button></div>
            </div>`).join('') || '<p class="muted">Personne.</p>'}</div>`;
        } else if (tab === 'moderation') {
          const msgs = await api.call('admin_chat', {});
          box.innerHTML = `<p class="muted small" style="margin-bottom:14px">Les 80 derniers messages, tous salons. Un message supprimé est remplacé par « retiré par la modération ».</p>
            <div class="admin-msgs">${msgs.map((m) => `<div class="admin-msg ${m.deleted ? 'deleted' : ''}"><span class="mono xsmall muted">#${esc(m.channel)} · ${timeAgo(m.at)}</span><div><b>${esc(m.author?.pseudo || '?')}</b> ${m.deleted ? '<i class="muted">supprimé</i>' : esc(m.text || '(dessin)')}</div>${m.deleted ? '' : `<button class="btn btn-quiet btn-sm" data-delmsg="${m.id}">${icon('close')}Supprimer</button>`}</div>`).join('') || '<p class="muted">Aucun message.</p>'}</div>`;
        } else if (tab === 'triche') {
          const r = await api.call('admin_flags');
          box.innerHTML = `<div class="admin-two"><section class="card pad-lg stack" style="--gap:10px"><span class="label">Alertes anti-triche</span><p class="muted small">Scores envoyés sans partie, trop vite, deux fois, ou carrières incohérentes : ils sont refusés et le joueur est prévenu. Les scores anormalement hauts sont gelés : ils ne rapportent rien tant que tu ne les as pas validés. « Comment » montre la trace de la partie (durée, pauses, onglet quitté, touches…).</p>
            ${r.flags.map((f) => `<div class="admin-flag"><b>${esc(f.player?.pseudo || '?')}</b><span>${esc(f.game)} · ${nf(f.score || 0)}${f.secs != null ? ` en ${f.secs} s` : ''}</span><span class="tag ${f.status === 'validé' ? 'leaf' : 'flesh'}">${esc(f.status ? `${f.reason} · ${f.status}` : f.reason)}</span><span class="mono xsmall muted">${timeAgo(f.at)}</span>
              ${f.status === 'gelé' ? `<div class="row flag-act" style="gap:6px"><button class="btn btn-quiet btn-sm" data-flagok="${f.id}">${icon('check')}Valider</button><button class="btn btn-quiet btn-sm" data-flagno="${f.id}">${icon('close')}Rejeter</button></div>` : ''}
              <details class="flag-trace"><summary class="xsmall">Comment · agir</summary>
                <p class="xsmall">${f.details ? esc(traceText(f.details)) : 'Aucune trace : le score a été envoyé sans passer par le jeu (script, console du navigateur) ou depuis une ancienne version de la page.'}</p>
                ${f.details ? `<pre class="mono xsmall muted" style="white-space:pre-wrap;word-break:break-all;max-height:180px;overflow:auto">${esc(JSON.stringify(f.details, null, 1))}</pre>` : ''}
                ${f.player?.id ? `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><button class="btn btn-quiet btn-sm" data-scorereset="${f.player.id}" data-name="${esc(f.player.pseudo)}" data-game="${esc(f.game)}">${icon('trash')}Effacer son score ${esc((GAMES[f.game]?.name || f.game))}</button><button class="btn btn-quiet btn-sm" data-scorereset="${f.player.id}" data-name="${esc(f.player.pseudo)}">${icon('trash')}Choisir un autre jeu</button><button class="btn btn-quiet btn-sm" data-adjust="${f.player.id}" data-name="${esc(f.player.pseudo)}">${icon('coin')}Solde</button><button class="btn btn-quiet btn-sm" data-ban="${f.player.id}" data-on="1">${icon('lock')}Suspendre</button></div>` : ''}
              </details></div>`).join('') || '<p class="muted small">Rien à signaler.</p>'}</section>
            <section class="card pad-lg stack" style="--gap:10px"><span class="label">Journal de l’équipe</span>${r.log.map((l) => `<div class="admin-flag"><b>${esc(l.admin?.pseudo || '?')}</b><span>${esc(l.action)}${l.target ? ' · ' + esc(l.target.pseudo) : ''}${l.detail ? ' · ' + esc(l.detail) : ''}</span><span class="mono xsmall muted">${timeAgo(l.at)}</span></div>`).join('') || '<p class="muted small">Aucune action.</p>'}</section></div>`;
        } else if (tab === 'stats') {
          const st = await api.call('admin_stats');
          const kinds = Object.entries(st.by_kind || {}).sort((a, b) => b[1] - a[1]);
          const max = Math.max(1, ...kinds.map((k) => k[1]));
          box.innerHTML = `<div class="kpis admin-kpis">${[['Joueurs', st.players], ['Actifs aujourd’hui', st.active_today], ['Actifs 7 jours', st.active_week], ['Pomels en circulation', st.money], ['Gagnés aujourd’hui', st.earned_today], ['Messages aujourd’hui', st.messages_today], ['Alertes 7 jours', st.flags_week], ['Suspendus', st.banned]].map(([l, v]) => `<div class="kpi"><span class="label">${l}</span><b class="tnum">${nf(v || 0)}</b></div>`).join('')}</div>
            <section class="card pad-lg stack" style="--gap:12px;margin-top:20px"><span class="label">D’où viennent les Pomels (7 jours)</span>${kinds.map(([k, v]) => `<div class="admin-bar"><span>${esc(k)}</span><i style="width:${Math.round((v / max) * 100)}%"></i><b class="tnum">${nf(v)}</b></div>`).join('') || '<p class="muted small">Pas encore de données.</p>'}</section>
            <section class="card pad-lg stack" style="--gap:16px;margin-top:20px" data-eco>
              <div class="row-between"><span class="label">Économie jour par jour</span>
                <div class="row" style="gap:8px"><div class="pills">${[14, 30, 60].map((n) => `<button class="pill ${n === ecoDays ? 'on' : ''}" data-eco-days="${n}">${n} j</button>`).join('')}</div>
                <button class="btn btn-ghost btn-sm" data-eco-csv>${icon('download')}Stats (CSV)</button><button class="btn btn-ghost btn-sm" data-tx-csv>${icon('download')}Transactions (CSV)</button></div></div>
              <div data-eco-body><p class="muted small">Chargement…</p></div>
            </section>`;
          loadEco(box);
        }
      } catch (err) { box.innerHTML = `<div class="alert">${esc(err.message || 'Erreur')}</div>`; }
    };
    el.addEventListener('click', async (e) => {
      const gt = e.target.closest('[data-game-toggle]');
      if (gt) {
        const open = gt.dataset.open === '1', name = GAMES[gt.dataset.gameToggle]?.name || gt.dataset.gameToggle;
        if (!open && !(await confirmBox(`Fermer <b>${esc(name)}</b> pour tout le monde ? Les parties en cours ne seront pas comptées.`, { ok: 'Fermer le jeu' }))) return;
        await act('admin_game', { game: gt.dataset.gameToggle, open }, { refresh: false }).then(() => toast(open ? `${esc(name)} est rouvert.` : `${esc(name)} est fermé.`, { ico: open ? 'check' : 'lock' })).catch(() => null);
        await loadFeatures({ celebrate: false }); return;
      }
      if (e.target.closest('[data-preview-on]')) { setPreviewAsPlayer(true); await loadFeatures({ celebrate: false }); location.hash = '#/accueil'; return; }
      const t = e.target.closest('[data-tab]');
      if (t) { tab = t.dataset.tab; draw(); return; }
      const ecoB = e.target.closest('[data-eco-days]');
      if (ecoB) { ecoDays = +ecoB.dataset.ecoDays; el.querySelectorAll('[data-eco-days]').forEach((b) => b.classList.toggle('on', b === ecoB)); loadEco(el.querySelector('[data-eco]')); return; }
      if (e.target.closest('[data-eco-csv]')) {
        if (!ecoData) return;
        download(`pomel-economie-${ecoDays}j.csv`, csv([['Jour', 'Créés', 'Dépensés', 'Joueurs'], ...ecoData.days.map((x) => [x.day, x.created, x.spent, x.players]), [], ['Semaine', 'Actifs', '10 % du bas', 'Médiane', '10 % du haut'], ...ecoData.weeks.map((w) => [w.week, w.active, w.p10, w.median, w.p90]), [], ['Source', 'Pomels créés'], ...Object.entries(ecoData.sources).sort((a, b) => b[1] - a[1])]));
        return;
      }
      if (e.target.closest('[data-tx-csv]')) {
        const rows = await api.call('admin_tx_export', { days: ecoDays }).catch((err) => { toast(esc(err.message), { kind: 'err' }); return null; });
        if (rows) download(`pomel-transactions-${ecoDays}j.csv`, csv([['Date', 'Joueur', 'Type', 'Libellé', 'Montant'], ...rows]));
        return;
      }
      const box = () => el.querySelector('[data-pane]');
      const adj = e.target.closest('[data-adjust]');
      if (adj) {
        const amount = Number(prompt(`Ajuster le solde de ${adj.dataset.name} (ex. 500 ou -200) :`, '') || 0);
        if (!amount) return;
        const reason = prompt('Raison (visible par le joueur) :', '') || '';
        await act('admin_adjust', { user: adj.dataset.adjust, amount, reason }, { refresh: false }).then(() => toast('Solde ajusté.', { ico: 'coin' })).catch(() => null);
        pane(box()); return;
      }
      const s3b = e.target.closest('[data-s3link]');
      if (s3b) {
        const list = await api.call('admin_s3_list').catch((err) => { toast(esc(err.message), { kind: 'err' }); return null; });
        if (!list) return;
        const free = list.filter((x) => !x.linked);
        const guess = free.find((x) => x.pseudo.toLowerCase() === s3b.dataset.name.toLowerCase());
        modal({
          title: `Relier le compte S3 de ${esc(s3b.dataset.name)}`,
          body: free.length ? `<form class="stack" data-action="submit:go"><p class="muted small">Pour un joueur qui a oublié son ancien mot de passe. Il récupère son Wrapped S3, ses titres de vétéran et 5 000 Pomels. Vérifie bien que c’est le sien : un compte S3 ne se relie qu’une fois.</p>
            <label class="field"><span>Ancien compte (S3)</span><select class="input" name="s3" required><option value="">Choisir…</option>${free.map((x) => `<option ${guess === x ? 'selected' : ''}>${esc(x.pseudo)}</option>`).join('')}</select></label>
            <div class="row" style="justify-content:flex-end"><button class="btn btn-primary">${icon('star')}Relier</button></div></form>` : '<p class="muted">Tous les comptes S3 sont déjà reliés.</p>',
          actions: { go: async (form, ev, close) => { ev.preventDefault(); if (!form.s3.value) return; await act('admin_s3_link', { user: s3b.dataset.s3link, s3: form.s3.value }, { refresh: false }).then(() => { close(); toast(`Compte S3 « ${esc(form.s3.value)} » relié à ${esc(s3b.dataset.name)}.`, { ico: 'star' }); pane(box()); }).catch(() => null); } },
        });
        return;
      }
      const pwb = e.target.closest('[data-setpw]');
      if (pwb) {
        const words = ['pomelo', 'zeste', 'agrume', 'pepin', 'rer', 'verger', 'pulpe'];
        const tmp = words[Math.floor(Math.random() * words.length)] + '-' + String(1000 + Math.floor(Math.random() * 9000));
        modal({
          title: `Mot de passe provisoire pour ${esc(pwb.dataset.name)}`,
          body: `<form class="stack" data-action="submit:go"><p class="muted small">Les comptes n’ont pas de vrai e-mail, donc pas de lien « mot de passe oublié ». Donne-lui ce mot de passe en main propre : il pourra le changer dans son profil.</p>
            <label class="field"><span>Mot de passe provisoire</span><input class="input mono" name="pw" value="${tmp}" minlength="6" maxlength="72" required autocomplete="off"></label>
            <div class="row" style="justify-content:flex-end"><button class="btn btn-primary">${icon('lock')}Valider</button></div></form>`,
          actions: { go: async (form, ev, close) => { ev.preventDefault(); const pw = form.pw.value; await act('admin_set_password', { user: pwb.dataset.setpw, password: pw }, { refresh: false }).then(() => { close(); toast(`Nouveau mot de passe de ${esc(pwb.dataset.name)} : ${esc(pw)}`, { ico: 'lock', ms: 12000 }); }).catch(() => null); } },
        });
        return;
      }
      const ban = e.target.closest('[data-ban]');
      if (ban) { if (ban.dataset.on === '1' && !(await confirmBox('Suspendre ce compte ? Il ne pourra plus rien faire sur Pomel jusqu’à la levée.', { ok: 'Suspendre' }))) return; await act('admin_ban', { user: ban.dataset.ban, on: ban.dataset.on === '1' }, { refresh: false }).catch(() => null); pane(box()); return; }
      const adm = e.target.closest('[data-admin]');
      if (adm) { await act('admin_set_admin', { user: adm.dataset.admin, on: adm.dataset.on === '1' }, { refresh: false }).catch(() => null); pane(box()); return; }
      // Tricheur : efface ses scores de jeux (classements, records, tournoi en cours). Pense aussi à le suspendre : un compte suspendu ne touche aucune prime.
      const fo = e.target.closest('[data-flagok], [data-flagno]');
      if (fo) {
        const ok = !!fo.dataset.flagok;
        if (!(await confirmBox(ok ? 'Valider ce score ? Il entre au classement et le joueur touche ses Pomels.' : 'Rejeter ce score ? Le joueur est prévenu.', { ok: ok ? 'Valider' : 'Rejeter' }))) return;
        const r = await act('admin_flag_resolve', { id: +(fo.dataset.flagok || fo.dataset.flagno), ok }, { refresh: false }).catch(() => null);
        if (r) { toast(ok ? `Score validé${r.reward ? ` : +${nf(r.reward)} Pomels pour le joueur` : ''}.` : 'Score rejeté.'); pane(box()); }
        return;
      }
      const scr = e.target.closest('[data-scorereset]');
      if (scr) {
        // un jeu précis (bouton d'une alerte) ou au choix : un jeu ou tous
        const game = scr.dataset.game || await new Promise((resolve) => {
          let picked = null;
          modal({
            title: `Effacer un score de ${esc(scr.dataset.name)}`,
            body: `<p class="muted small">Son record et sa place au classement de ce jeu disparaissent. Ses Pomels ne changent pas (bouton « Solde » pour en retirer).</p>
              <div class="row" style="gap:8px;flex-wrap:wrap">${Object.entries(GAMES).map(([id, g]) => `<button class="btn btn-ghost btn-sm" data-action="pick" data-g="${id}">${icon(g.icon)}${esc(g.name)}</button>`).join('')}
              <button class="btn btn-danger btn-sm" data-action="pick" data-g="*">${icon('trash')}Tous les jeux</button></div>`,
            actions: { pick: (b, ev, close) => { picked = b.dataset.g; close(); } },
            onClose: () => resolve(picked),
          });
        });
        if (!game) return;
        const label = game === '*' ? 'tous ses scores de jeux' : `son score à ${GAMES[game]?.name || game}`;
        if (!(await confirmBox(`Effacer ${label} (${esc(scr.dataset.name)}) ? Son record et sa place au classement disparaissent. Ses Pomels ne changent pas.`, { ok: 'Effacer', danger: true }))) return;
        await act('admin_score_reset', { user: scr.dataset.scorereset, game: game === '*' ? null : game }, { refresh: false }).then(() => toast('Score effacé.', { ico: 'trash' })).catch(() => null);
        pane(box()); return;
      }
      const ed = e.target.closest('[data-evdel]');
      if (ed) { if (!(await confirmBox('Supprimer cet événement ?', { ok: 'Supprimer' }))) return; await act('admin_event_delete', { id: +ed.dataset.evdel }, { refresh: false }).catch(() => null); pane(box()); return; }
      const del = e.target.closest('[data-delmsg]');
      if (del) { if (!(await confirmBox('Supprimer ce message pour tout le monde ?', { ok: 'Supprimer' }))) return; await act('admin_chat_delete', { id: +del.dataset.delmsg || del.dataset.delmsg }, { refresh: false }).catch(() => null); pane(box()); return; }
      const b = e.target.closest('[data-mode]');
      if (b) { await act('admin_feature', { id: b.dataset.id, mode: b.dataset.mode }, { refresh: false }).catch(() => null); loadFeatures(); return; }
      const sh = e.target.closest('[data-shift]');
      if (sh) { await act('demo_shift', { days: +sh.dataset.shift }, { refresh: false }).catch(() => null); loadFeatures(); return; }
      const bo = e.target.closest('[data-bonus]');
      if (bo) { await act('demo_shift', { bonus: +bo.dataset.bonus }, { refresh: false }).catch(() => null); loadFeatures(); return; }
      if (e.target.closest('[data-reset]')) {
        if (!(await confirmBox('Remettre le jour J à maintenant ? Les nouveautés non forcées se referment.', { ok: 'Remettre' }))) return;
        await act('admin_launch', { at: new Date().toISOString() }, { refresh: false }).catch(() => null); loadFeatures();
      }
    });
    el.addEventListener('input', (e) => { if (e.target.type === 'range') { const v = el.querySelector(`[data-v="${e.target.name}"]`); if (v) v.textContent = e.target.value; } });
    el.addEventListener('submit', async (e) => {
      if (e.target.matches('[data-evform]')) {
        e.preventDefault(); const f = e.target;
        const r = await act('admin_event_create', { kind: f.kind.value, title: f.title.value, game: f.game.value || null, starts: new Date(f.starts.value).toISOString(), ends: new Date(f.ends.value).toISOString(), goal: +f.goal.value || null, prize: +f.prize.value || 0 }, { refresh: false }).catch(() => null);
        if (r) toast('Événement créé.', { ico: 'sparkle' });
        pane(el.querySelector('[data-pane]')); return;
      }
      if (e.target.matches('[data-ecoform]')) {
        e.preventDefault(); const f = e.target;
        await act('admin_eco', { gain: +f.gain.value, shop: +f.shop.value, daily_total: +f.daily_total.value || 0 }, { refresh: false }).then(() => toast('Économie mise à jour.', { ico: 'coin' })).catch(() => null);
        loadFeatures(); pane(el.querySelector('[data-pane]')); return;
      }
      if (e.target.matches('[data-search]')) { e.preventDefault(); const bx = el.querySelector('[data-pane]'); bx.dataset.q = e.target.q.value.trim(); pane(bx); return; }
      if (!e.target.matches('[data-launch]')) return;
      e.preventDefault();
      const v = e.target.at.value;
      if (!v) return;
      await act('admin_launch', { at: new Date(v).toISOString() }, { refresh: false }).catch(() => null);
      toast('Jour J mis à jour.', { ico: 'clock' }); loadFeatures();
    });
    draw();
    return bus.on('features', draw);
  },
};
void MODE;

// Résumé lisible de la trace d'une partie (onglet Triche)
function traceText(d) {
  const p = [];
  if (d.dur != null) p.push(`partie de ${d.dur} s`);
  if (d.game?.played != null) p.push(`${d.game.played} s de jeu réel`);
  if (d.pauses) p.push(`${d.pauses} pause${d.pauses > 1 ? 's' : ''} (${d.paused} s)`);
  if (d.hides) p.push(`onglet quitté ${d.hides} fois (${d.hidden} s)`);
  if (d.keys != null) p.push(`${d.keys} touches`);
  if (d.taps) p.push(`${d.taps} appuis`);
  if (d.game?.turns != null) p.push(`${d.game.turns} virages`);
  if (d.pts?.length > 1) { const gaps = d.pts.slice(1).map((t, i) => t - d.pts[i]); p.push(`écart mini entre deux points : ${Math.min(...gaps).toFixed(1)} s`); }
  if (d.touch != null) p.push(d.touch ? 'au doigt' : 'clavier/souris');
  return p.join(' · ') || 'Pas de détail.';
}
