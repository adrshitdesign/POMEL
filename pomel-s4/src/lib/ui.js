import { sfx } from './sfx.js';
import { esc, html, render, delegate } from './dom.js';
import { icon } from './icons.js';
import { nf } from './fmt.js';

// ── Bus d'événements ───────────────────────────
const listeners = new Map();
export const bus = {
  on(evt, fn) { if (!listeners.has(evt)) listeners.set(evt, new Set()); listeners.get(evt).add(fn); return () => listeners.get(evt)?.delete(fn); },
  emit(evt, data) { listeners.get(evt)?.forEach((fn) => { try { fn(data); } catch (e) { console.error(e); } }); },
};

// ── Toasts ─────────────────────────────────────
let toastRoot;
function root() {
  if (!toastRoot) { toastRoot = document.createElement('div'); toastRoot.className = 'toasts'; toastRoot.setAttribute('role', 'status'); document.body.appendChild(toastRoot); }
  return toastRoot;
}
export function toast(msg, { kind = '', ms = 3400, ico } = {}) {
  if (kind === 'err') sfx('error'); else if (kind !== 'gain') sfx('pop');
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.innerHTML = `${ico ? `<span style="color:var(--zest)">${icon(ico)}</span>` : ''}<span>${msg}</span>`;
  root().appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 260); }, ms);
}
export const toastErr = (msg) => toast(esc(msg), { kind: 'err', ico: 'info' });
export function toastGain(amount, label = '') {
  sfx('coin');
  toast(`<span class="t-amount">+${nf(amount)} Pomels</span>${label ? ` <span class="muted">· ${esc(label)}</span>` : ''}`, { kind: 'gain', ico: 'coin' });
}

// ── Modale ─────────────────────────────────────
export function modal({ title = '', body = '', wide = false, actions = {}, onClose } = {}) {
  const back = document.createElement('div');
  back.className = 'modal-backdrop';
  back.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(typeof title === 'string' ? title : '')}">
    <div class="modal-head"><h2 class="h3">${title}</h2>
      <button class="btn btn-quiet btn-icon btn-sm" data-action="close" aria-label="Fermer">${icon('close')}</button></div>
    <div class="modal-body stack">${body}</div></div>`;
  document.body.appendChild(back);
  const prevFocus = document.activeElement;
  const close = () => { off(); back.remove(); document.removeEventListener('keydown', onKey); prevFocus?.focus?.(); onClose?.(); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  back.addEventListener('mousedown', (e) => { if (e.target === back) close(); });
  const off = delegate(back, { close, ...Object.fromEntries(Object.entries(actions).map(([k, fn]) => [k, (el, e) => fn(el, e, close)])) }, ['click', 'submit', 'input', 'change']);
  setTimeout(() => back.querySelector('input, textarea, select, .btn-primary')?.focus(), 30);
  return { el: back, body: back.querySelector('.modal-body'), close, set(content) { render(back.querySelector('.modal-body'), content); } };
}

export function confirmBox(message, { ok = 'Confirmer', danger = false, title = 'Confirmer' } = {}) {
  return new Promise((resolve) => {
    let done = false;
    const m = modal({
      title: esc(title),
      body: html`<p class="lead" style="font-size:16px">${message}</p>
        <div class="row" style="justify-content:flex-end">
          <button class="btn btn-ghost" data-action="no">Annuler</button>
          <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-action="yes">${ok}</button></div>`.toString(),
      actions: {
        yes: (_, __, close) => { done = true; resolve(true); close(); },
        no: (_, __, close) => close(),
      },
      onClose: () => { if (!done) resolve(false); },
    });
    return m;
  });
}

// ── Étincelles de zeste (DOM, léger) ───────────
export function zestBurst(x = innerWidth / 2, y = innerHeight / 2, n = 28) {
  sfx('win');
  if (document.documentElement.dataset.motion === 'reduce') n = Math.min(n, 6);
  const cols = ['#F5CF4A', '#FF7C86', '#86D19A', '#F6EBD3', '#FFDB66'];
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    const a = Math.random() * Math.PI * 2, d = 80 + Math.random() * 160;
    const s = 4 + Math.random() * 7;
    Object.assign(p.style, {
      position: 'fixed', left: x + 'px', top: y + 'px', width: s + 'px', height: s * (Math.random() > .5 ? .4 : 1) + 'px',
      background: cols[i % cols.length], borderRadius: Math.random() > .5 ? '50%' : '2px', zIndex: 300, pointerEvents: 'none',
      transition: `transform ${700 + Math.random() * 500}ms cubic-bezier(.2,.8,.3,1), opacity 900ms ease ${300 + Math.random() * 300}ms`,
    });
    document.body.appendChild(p);
    requestAnimationFrame(() => {
      p.style.transform = `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d + 60}px) rotate(${Math.random() * 720}deg)`;
      p.style.opacity = '0';
    });
    setTimeout(() => p.remove(), 1500);
  }
}

// ── Chargement ─────────────────────────────────
export const loading = (label = 'Chargement…') => `<div class="row muted" style="gap:14px;padding:24px 0"><div class="spinner"></div><span class="mono xsmall">${esc(label).toUpperCase()}</span></div>`;
export const emptyState = (ico, text, extra = '') => `<div class="empty">${icon(ico)}<span>${text}</span>${extra}</div>`;
