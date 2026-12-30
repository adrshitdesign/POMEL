import { icon } from '../lib/icons.js';
import { shortHead } from '../lib/help.js';
import { esc } from '../lib/dom.js';
import { nf, timeAgo } from '../lib/fmt.js';
import { act, store } from '../lib/store.js';
import { api } from '../api/index.js';
import { toast, zestBurst } from '../lib/ui.js';
import { netMapSvg, lineLegend } from '../lib/netmap.js';
import { avatarHtml, nameHtml } from '../lib/people.js';
import { STATIONS, STATION_BY_ID, TEAMS, TEAM_IDS, LINES, adjacency, MAX_STRENGTH, ACTIONS_PER_DAY } from '../data/network.js';

const sinceTxt = (d) => { const n = Math.round((Date.parse(new Date().toLocaleDateString('sv-SE')) - Date.parse(d)) / 864e5); return n <= 1 ? 'hier' : new Date(d + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long' }); };

export default {
  async mount(el) {
    let st = await api.call('conquete_state');
    let sel = 'VCH';
    el.innerHTML = `<div class="page" style="gap:36px">
      ${shortHead({ eyebrow: 'Conquête du réseau', title: 'Tiens les gares, <b>tiens Versailles</b>', rules: `<p class="small">Quatre équipes, cinq lignes, trente-six gares. Chaque jour, ${ACTIONS_PER_DAY} actions : renforcer une gare de ton équipe, ou racheter une gare voisine.</p><p class="small">Chaque gare tenue rapporte un point par jour à ton équipe.</p>` })}
      <div data-since></div>
      <div data-incident></div>
      <section class="split">
        <div class="main stack"><div class="cq-map" data-map></div><div class="row-between">${lineLegend()}<span class="mono xsmall muted">POINTILLÉS : LIGNE PERTURBÉE · CERCLE BLEU : GARE GELÉE</span></div></div>
        <aside class="side stack" data-side></aside>
      </section>
      <section class="split">
        <div class="main section"><span class="eyebrow">Classement des équipes</span><div class="stack" data-teams></div></div>
        <div class="side section"><span class="eyebrow">Journal de ligne</span><ul class="list feed" data-log></ul></div>
      </section>
      <section class="section"><span class="eyebrow">Meilleurs racheteurs</span><ol class="list" data-top></ol></section>
    </div>`;
    const $ = (s) => el.querySelector(s);

    const draw = () => {
      const team = TEAMS[st.my_team];
      const inc = st.incident;
      $('[data-incident]').innerHTML = `<div class="incident ${inc.kind === 'calme' ? 'calm' : ''}">${icon(inc.kind === 'calme' ? 'check' : 'info')}<div class="stack" style="--gap:4px"><b>${esc(inc.label)}${inc.line ? ` · ${esc(LINES[inc.line].name)}` : ''}</b><span class="small">${esc(inc.text)}${inc.frozen ? ` Gare gelée : ${esc(STATION_BY_ID[inc.frozen].name)}.` : ''}</span></div></div>`;
      // Ce qui a changé de mains depuis hier, en une phrase par équipe concernée
      const ch = st.since?.changes || [], nm = (l) => l.slice(0, 3).map((c) => esc(STATION_BY_ID[c.id]?.name || c.id)).join(', ') + (l.length > 3 ? ` et ${l.length - 3} autre${l.length > 4 ? 's' : ''}` : '');
      const won = ch.filter((c) => c.to === st.my_team), lost = ch.filter((c) => c.from === st.my_team), rest = ch.length - won.length - lost.length;
      $('[data-since]').innerHTML = st.since?.day ? `<div class="card pad-sm cq-since"><span class="label">Depuis ${sinceTxt(st.since.day)}</span>${ch.length ? `${won.length ? `<span><b class="leaf">+${won.length}</b> Ton équipe prend ${nm(won)}.</span>` : ''}${lost.length ? `<span><b class="flesh">−${lost.length}</b> Ton équipe perd ${nm(lost)}.</span>` : ''}${rest ? `<span class="muted">${rest} gare${rest > 1 ? 's ont' : ' a'} changé de mains entre les autres équipes.</span>` : ''}` : '<span class="muted">Aucune gare n’a changé de mains.</span>'}</div>` : '';
      $('[data-map]').innerHTML = netMapSvg(st.stations, { interactive: true, selected: sel, incident: inc });
      const s = STATION_BY_ID[sel], ss = st.stations[sel];
      const owner = ss.team ? TEAMS[ss.team] : null;
      const mine = ss.team === st.my_team;
      const adj = adjacency[sel].some((a) => st.stations[a.to].team === st.my_team);
      const onInc = inc.line && s.lines.includes(inc.line);
      const cost = inc.kind === 'greve' && onInc ? 2 : 1;
      const frozen = inc.frozen === sel;
      let action = '';
      if (frozen) action = '<span class="tag sky">Gare gelée aujourd’hui</span>';
      else if (mine) action = `<button class="btn btn-primary" data-act="renforcer" ${st.actions_left < 1 || ss.strength >= MAX_STRENGTH || (inc.kind === 'travaux' && onInc) ? 'disabled' : ''}>${icon('plus')}Renforcer · 1 action</button>${inc.kind === 'travaux' && onInc ? '<span class="hint">Travaux sur la ligne : pas de renfort aujourd’hui.</span>' : ''}`;
      else if (adj) action = `<button class="btn btn-pink" data-act="racheter" ${st.actions_left < cost ? 'disabled' : ''}>${icon('train')}Racheter · ${cost} action${cost > 1 ? 's' : ''}</button><span class="hint">Chaque rachat retire 1 de force. À 0, la gare passe à ton équipe.${inc.kind === 'signal' && onInc ? ' Panne de signalisation : une chance sur deux d’échouer.' : ''}</span>`;
      else action = '<span class="hint">Il faut tenir une gare voisine sur la ligne pour racheter celle-ci.</span>';
      $('[data-side]').innerHTML = `
        <div class="card" style="border-color:${team.color}55"><span class="label">Ton équipe</span><h3 class="card-title" style="color:${team.color}"><b>${esc(team.name)}</b></h3>
          <div class="row-between"><span class="small muted">${st.held[st.my_team]} gares · ${nf(st.points[st.my_team] || 0)} pts</span><span class="tag ${st.actions_left ? 'zest' : ''}">${st.actions_left}/${ACTIONS_PER_DAY} actions</span></div></div>
        <div class="card"><span class="label">${s.lines.map((l) => LINES[l].name).join(' · ')}</span>
          <h3 class="card-title"><b>${esc(s.name)}</b></h3>
          <div class="row">${owner ? `<span class="team-chip"><i style="background:${owner.color}"></i>${esc(owner.name)}</span>` : '<span class="tag">Neutre</span>'}</div>
          <div class="sb-row"><span class="label">Force</span><div class="progress"><i style="width:${(ss.strength / MAX_STRENGTH) * 100}%;background:${owner ? owner.color : 'var(--muted)'}"></i></div><b>${ss.strength}/${MAX_STRENGTH}</b></div>
          <div class="stack" style="--gap:8px">${action}</div>
          <span class="muted xsmall">Voisines : ${adjacency[sel].map((a) => esc(STATION_BY_ID[a.to].name)).join(', ')}</span>
        </div>`;
      const maxPts = Math.max(1, ...TEAM_IDS.map((t) => st.points[t] || 0));
      $('[data-teams]').innerHTML = TEAM_IDS.slice().sort((a, b) => (st.points[b] || 0) - (st.points[a] || 0)).map((t, i) => `<div class="card pad-sm" style="${t === st.my_team ? `border-color:${TEAMS[t].color}66` : ''}">
        <div class="row-between"><span class="team-chip"><span class="rank r${i + 1}" style="width:auto">${i + 1}</span><i style="background:${TEAMS[t].color}"></i><b>${esc(TEAMS[t].name)}</b></span><span class="small muted">${st.held[t]} gares · ${st.members[t]} joueurs</span></div>
        <div class="sb-row"><div class="progress"><i style="width:${((st.points[t] || 0) / maxPts) * 100}%;background:${TEAMS[t].color}"></i></div><b class="tnum">${nf(st.points[t] || 0)} pts</b></div></div>`).join('');
      $('[data-log]').innerHTML = st.log.map((l) => `<li><span class="f-ico" style="color:${TEAMS[l.team]?.color}">${icon('train')}</span><span class="f-time">${timeAgo(l.at).replace('il y a ', '')}</span><span class="f-text"><b>${esc(l.user)}</b> ${esc(l.text)}</span></li>`).join('') || '<li class="muted">Rien pour l’instant.</li>';
      $('[data-top]').innerHTML = st.top.map((p, i) => `<li><span class="rank r${i + 1}">${i + 1}</span>${avatarHtml(p, 'sm')}<span class="li-main">${nameHtml(p)}</span><span class="team-chip"><i style="background:${TEAMS[p.team]?.color}"></i></span><b class="tnum">${p.captures} gare${p.captures > 1 ? 's' : ''}</b></li>`).join('') || '<li class="muted">Aucun rachat pour l’instant.</li>';
    };
    el.addEventListener('click', async (e) => {
      const g = e.target.closest('[data-action="pick"]');
      if (g) { sel = g.dataset.id; draw(); return; }
      const a = e.target.closest('[data-act]');
      if (a) {
        a.disabled = true;
        const r = await act('conquete_action', { station: sel, kind: a.dataset.act }, { refresh: false }).catch(() => null);
        if (r) {
          st = r;
          if (r.captured) { toast(`${esc(STATION_BY_ID[sel].name)} passe aux ${esc(TEAMS[st.my_team].name.replace('Les ', ''))}.`, { ico: 'train' }); zestBurst(); }
          else if (r.failed) toast('Panne de signalisation : le rachat a échoué.', { kind: 'err', ico: 'info' });
          draw();
        } else a.disabled = false;
      }
    });
    el.addEventListener('keydown', (e) => { const g = e.target.closest?.('[data-action="pick"]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); sel = g.dataset.id; draw(); el.querySelector(`[data-id="${sel}"]`)?.focus(); } });
    draw();
  },
};
