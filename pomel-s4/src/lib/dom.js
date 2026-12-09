// Petits utilitaires DOM sans framework.

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

// Marqueur de HTML déjà sûr (évite le double échappement dans html``)
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Safe(String(s ?? ''));

function part(v) {
  if (v == null || v === false) return '';
  if (v instanceof Safe) return v.s;
  if (Array.isArray(v)) return v.map(part).join('');
  return esc(v);
}

// Gabarit : les valeurs sont échappées sauf si raw() ou html``
export function html(strings, ...vals) {
  let out = strings[0];
  for (let i = 0; i < vals.length; i++) out += part(vals[i]) + strings[i + 1];
  return new Safe(out);
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function render(el, content) {
  el.innerHTML = content instanceof Safe ? content.s : String(content ?? '');
}

// Délégation : data-action="nom" → handlers[nom](el, event)
export function delegate(root, handlers, events = ['click']) {
  const fns = events.map((type) => {
    const fn = (e) => {
      const el = e.target.closest('[data-action]');
      if (!el || !root.contains(el)) return;
      const actions = el.dataset.action.split(' ');
      for (const a of actions) {
        const [evt, name] = a.includes(':') ? a.split(':') : ['click', a];
        if (evt !== type) continue;
        if (handlers[name]) {
          if (type === 'submit') e.preventDefault();
          handlers[name](el, e);
        }
      }
    };
    root.addEventListener(type, fn);
    return [type, fn];
  });
  return () => fns.forEach(([t, f]) => root.removeEventListener(t, f));
}

export function formData(form) {
  const o = {};
  new FormData(form).forEach((v, k) => { o[k] = typeof v === 'string' ? v.trim() : v; });
  return o;
}

export function debounce(fn, ms = 250) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
