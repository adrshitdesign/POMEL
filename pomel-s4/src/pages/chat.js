import { scoreOf, scoreCard, plainMsg } from '../lib/scorecard.js';
import { icon } from '../lib/icons.js';
import { esc } from '../lib/dom.js';
import { hhmm } from '../lib/fmt.js';
import { act, store } from '../lib/store.js';
import { api } from '../api/index.js';
import { bus } from '../lib/ui.js';
import { avatarHtml, nameHtml, avatarSvg } from '../lib/people.js';
import { openAvatarEditor } from '../lib/avatar-editor.js';
import { mountFeed } from './fil.js';
import { STICKERS, stickerOf, stickerSvg, stickerToken } from '../lib/stickers.js';

const CHANNELS = [['general', 'Général'], ['jeux', 'Jeux'], ['off', 'Hors sujet']];
const EMOJIS = ['❤️', '😂', '🔥', '👏', '😮', '💯'];

export default {
  async mount(el, { view = 'chat' } = {}) {
    let channel = 'general', msgs = [], replyTo = null, people = [];
    api.call('profiles_list').then((l) => { people = l || []; draw(false); }).catch(() => {});
    el.innerHTML = `<div class="page" style="gap:24px">
      <div class="row-between"><div class="stack" style="--gap:10px"><span class="eyebrow">Chat et direct</span><h1 class="h2">On parle <b>de quoi ?</b></h1></div>
        <div class="pills live-tabs" role="tablist">${[['chat', 'Chat'], ['fil', 'En direct']].map(([k, l]) => `<button class="pill ${k === view ? 'on' : ''}" data-view="${k}" role="tab">${l}</button>`).join('')}</div></div>
      <div class="live" data-live="${view}"><section class="live-chat">
      <div class="pills" role="tablist">${CHANNELS.map(([k, l]) => `<button class="pill ${k === channel ? 'on' : ''}" data-ch="${k}" role="tab">${l}</button>`).join('')}</div>
      <div class="chat">
        <div class="chat-log" data-log aria-live="polite"></div>
        <div class="chat-replying hidden" data-replying></div>
        <form class="chat-form" data-form>
          <button type="button" class="btn btn-quiet btn-icon" data-draw title="Envoyer un dessin" aria-label="Envoyer un dessin">${icon('palette')}</button>
          <button type="button" class="btn btn-quiet btn-icon" data-stickers title="Stickers" aria-label="Stickers" aria-expanded="false">${icon('sparkle')}</button>
          <div class="sticker-pop hidden" data-stickerpop>${Object.entries(STICKERS).map(([id, st]) => `<button type="button" data-sticker="${id}" title="${st.label}" aria-label="${st.label}">${stickerSvg(id)}</button>`).join('')}</div>
          <div class="mention-pop hidden" data-mentionpop role="listbox"></div>
          <label class="sr-only" for="chatInput">Message</label>
          <textarea id="chatInput" class="textarea" name="text" rows="1" maxlength="600" placeholder="Écris un message…"></textarea>
          <button class="btn btn-primary btn-icon" aria-label="Envoyer">${icon('send')}</button>
        </form>
      </div></section>
      <aside class="live-feed" data-livefeed></aside></div>
    </div>`;
    const live = el.querySelector('[data-live]'), wide = matchMedia('(min-width: 1080px)');
    const chatShown = () => wide.matches || live.dataset.live === 'chat';
    let offLive = null, gone = false;
    mountFeed(el.querySelector('[data-livefeed]')).then((off) => { if (gone) off(); else offLive = off; });
    const log = el.querySelector('[data-log]');
    const form = el.querySelector('[data-form]');
    const ta = form.text;

    const msgHtml = (m, prev) => {
      const cont = prev && prev.user_id === m.user_id && new Date(m.at) - new Date(prev.at) < 5 * 60000 && !m.reply_to;
      const parent = m.reply_to ? msgs.find((x) => x.id === m.reply_to) : null;
      const reacts = Object.entries(m.reactions || {}).filter(([, ids]) => ids.length);
      return `<div class="msg ${cont ? 'cont' : ''}" data-id="${m.id}">
        ${avatarHtml(m.author, 'sm')}
        <div class="msg-body">
          ${cont ? '' : `<div class="msg-head">${nameHtml(m.author)}<span class="mono xsmall faint">${hhmm(m.at)}</span></div>`}
          ${parent ? `<div class="msg-reply">↳ <b>${esc(parent.author?.pseudo || '')}</b> ${esc(plainMsg(parent.text || 'dessin').slice(0, 80))}</div>` : ''}
          ${m.deleted ? '<div class="msg-text muted"><i>Message retiré par la modération.</i></div>' : stickerOf(m.text) ? `<div class="msg-sticker">${stickerSvg(stickerOf(m.text))}</div>` : scoreOf(m.text) ? scoreCard(scoreOf(m.text)) : m.text ? `<div class="msg-text">${mentions(linkify(esc(m.text)))}</div>` : ''}
          ${m.drawing ? `<div class="msg-drawing">${avatarSvg(m.drawing, '')}</div>` : ''}
          ${reacts.length ? `<div class="reacts">${reacts.map(([e, ids]) => `<button class="react ${ids.includes(store.me.id) ? 'mine' : ''}" data-react="${esc(e)}" data-mid="${esc(m.id)}">${esc(e)} ${ids.length}</button>`).join('')}</div>` : ''}
        </div>
        <div class="msg-tools">${EMOJIS.slice(0, 4).map((e) => `<button data-react="${e}" data-mid="${m.id}" aria-label="Réagir ${e}">${e}</button>`).join('')}<button data-reply="${m.id}" aria-label="Répondre">${icon('reply')}</button></div>
      </div>`;
    };
    const mentions = (html) => {
      if (!people.length) return html;
      const find = (n) => people.find((x) => x.pseudo.toLowerCase() === n.toLowerCase());
      // Uniquement dans le texte, jamais à l'intérieur d'une balise (l'adresse d'un lien, par exemple)
      return html.split(/(<[^>]*>)/).map((part) => (part.startsWith('<') ? part : part.replace(/(^|[^\p{L}\p{N}_&])@([\p{L}\p{N}_.\-]{2,24})/gu, (all, pre, raw) => {
        let name = raw, tail = '', p = find(name);
        while (!p && /[.\-]$/.test(name)) { tail = name.slice(-1) + tail; name = name.slice(0, -1); p = find(name); }
        if (!p) return all;
        return `${pre}<span class="mention ${p.id === store.me.id ? 'me' : ''}">@${esc(p.pseudo)}</span>${tail}`;
      }))).join('');
    };
    const draw = (stick = true) => {
      const near = log.scrollHeight - log.scrollTop - log.clientHeight < 120;
      let lastDay = '';
      log.innerHTML = msgs.length ? msgs.map((m, i) => {
        const d = new Date(m.at).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
        const sep = d !== lastDay ? `<span class="tag day-sep">${esc(d)}</span>` : '';
        lastDay = d;
        return sep + msgHtml(m, sep ? null : msgs[i - 1]);
      }).join('') : `<div class="empty">${icon('chat')}<span>Personne n’a encore écrit ici. Lance la conversation.</span></div>`;
      if (stick || near) log.scrollTop = log.scrollHeight;
    };
    const load = async () => { msgs = await api.call('chat_list', { channel }); draw(); };
    const send = async (payload) => {
      const r = await act('chat_send', { channel, reply_to: replyTo, ...payload }, { refresh: false }).catch(() => null);
      if (r && !msgs.some((x) => x.id === r.id)) { msgs.push(r); draw(); }
      replyTo = null; el.querySelector('[data-replying]').classList.add('hidden');
    };
    form.addEventListener('submit', (e) => { e.preventDefault(); const text = ta.value.trim(); if (!text) return; ta.value = ''; ta.style.height = ''; send({ text }); });
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
    const mpop = el.querySelector('[data-mentionpop]');
    let mSel = 0, mList = [];
    const mentionQuery = () => { const before = ta.value.slice(0, ta.selectionStart); const m = /(^|\s)@([\p{L}\p{N}_.\-]{0,24})$/u.exec(before); return m ? m[2] : null; };
    const showMentions = () => {
      const q = mentionQuery();
      if (q === null) { mpop.classList.add('hidden'); mList = []; return; }
      mList = people.filter((p) => p.id !== store.me.id && p.pseudo.toLowerCase().startsWith(q.toLowerCase())).slice(0, 6);
      if (!mList.length) { mpop.classList.add('hidden'); return; }
      mSel = Math.min(mSel, mList.length - 1);
      mpop.innerHTML = mList.map((p, i) => `<button type="button" role="option" aria-selected="${i === mSel}" class="${i === mSel ? 'on' : ''}" data-mention="${esc(p.pseudo)}">${avatarHtml(p, 'xs')}<span>${esc(p.pseudo)}</span></button>`).join('');
      mpop.classList.remove('hidden');
    };
    const pickMention = (name) => {
      const pos = ta.selectionStart, before = ta.value.slice(0, pos).replace(/@([\p{L}\p{N}_.\-]{0,24})$/u, '@' + name + ' ');
      ta.value = before + ta.value.slice(pos); ta.focus(); ta.selectionStart = ta.selectionEnd = before.length; mpop.classList.add('hidden'); mList = [];
    };
    ta.addEventListener('keydown', (e) => {
      if (!mList.length || mpop.classList.contains('hidden')) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopImmediatePropagation(); mSel = (mSel + (e.key === 'ArrowDown' ? 1 : mList.length - 1)) % mList.length; showMentions(); }
      else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); e.stopImmediatePropagation(); pickMention(mList[mSel].pseudo); }
      else if (e.key === 'Escape') { mpop.classList.add('hidden'); mList = []; }
    }, true);
    ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(160, ta.scrollHeight) + 'px'; showMentions(); });
    el.querySelector('[data-draw]').addEventListener('click', async () => { const d = await openAvatarEditor({ bg: '#F6EBD3', shapes: [] }, ''); if (d && d.shapes.length) send({ text: '', drawing: d }); });
    el.addEventListener('click', async (e) => {
      const vw = e.target.closest('[data-view]');
      if (vw) { live.dataset.live = vw.dataset.view; el.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('on', b === vw)); if (chatShown()) { log.scrollTop = log.scrollHeight; seen(); } return; }
      const mn = e.target.closest('[data-mention]');
      if (mn) { pickMention(mn.dataset.mention); return; }
      const sp = el.querySelector('[data-stickerpop]');
      if (e.target.closest('[data-stickers]')) { const open = sp.classList.toggle('hidden'); e.target.closest('[data-stickers]').setAttribute('aria-expanded', String(!open)); return; }
      const st = e.target.closest('[data-sticker]');
      if (st) { sp.classList.add('hidden'); send({ text: stickerToken(st.dataset.sticker) }); return; }
      if (!e.target.closest('[data-stickerpop]')) sp?.classList.add('hidden');
      const ch = e.target.closest('[data-ch]');
      if (ch) { channel = ch.dataset.ch; el.querySelectorAll('[data-ch]').forEach((b) => b.classList.toggle('on', b === ch)); load(); return; }
      const rb = e.target.closest('[data-react]');
      if (rb) { const r = await act('chat_react', { id: rb.dataset.mid, emoji: rb.dataset.react }, { refresh: false }).catch(() => null); if (r) { const i = msgs.findIndex((x) => x.id === r.id); if (i >= 0) msgs[i] = r; draw(false); } return; }
      const rp = e.target.closest('[data-reply]');
      if (rp) {
        replyTo = rp.dataset.reply; const m = msgs.find((x) => x.id === replyTo);
        const bar = el.querySelector('[data-replying]');
        bar.innerHTML = `${icon('reply')}<span class="grow ellipsis">Réponse à <b>${esc(m?.author?.pseudo || '')}</b> : ${esc((m?.text || '').slice(0, 80))}</span><button class="btn btn-quiet btn-sm" data-cancelreply>${icon('close')}</button>`;
        bar.classList.remove('hidden'); ta.focus(); return;
      }
      if (e.target.closest('[data-cancelreply]')) { replyTo = null; el.querySelector('[data-replying]').classList.add('hidden'); return; }
      // Écran tactile : toucher un message affiche ses réactions
      const msg = e.target.closest('.msg');
      if (msg && !matchMedia('(hover: hover)').matches && !e.target.closest('a')) {
        const was = msg.classList.contains('tools-on');
        el.querySelectorAll('.msg.tools-on').forEach((x) => x.classList.remove('tools-on'));
        msg.classList.toggle('tools-on', !was);
      }
    });
    await load();
    // Le chat est lu : la pastille disparaît (et reste à zéro tant qu'on est ici)
    let seenT = null;
    const seen = () => { if (!chatShown()) return; clearTimeout(seenT); seenT = setTimeout(() => api.call('chat_seen').catch(() => {}), 1500); bus.emit('chat:seen'); };
    if (chatShown()) { api.call('chat_seen').catch(() => {}); bus.emit('chat:seen'); }
    const offSeen = bus.on('rt:chat', seen);
    const off1 = bus.on('rt:chat', async (m) => {
      if (m.channel !== channel || msgs.some((x) => x.id === m.id)) return;
      if (!m.author) { load(); return; }
      msgs.push(m); draw(false);
    });
    const off2 = bus.on('rt:chat_update', (m) => { const i = msgs.findIndex((x) => x.id === m.id); if (i >= 0) { msgs[i] = { ...msgs[i], ...m, author: msgs[i].author }; draw(false); } });
    return () => { gone = true; offLive?.(); off1(); off2(); offSeen(); clearTimeout(seenT); if (chatShown()) api.call('chat_seen').catch(() => {}); };
  },
};

function linkify(s) { return s.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>'); }
