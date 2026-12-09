// Habillage Agrume de PokePom : remplace les emojis de l'interface par le
// jeu d'icônes maison, sans toucher au code du jeu. Les sprites (canvas)
// ne sont pas concernés.
import { icon } from './icons.js';

const Z = '#F5CF4A', FL = '#FF7C86', LF = '#86D19A', SK = '#9DB6FF';
// emoji → [icône, couleur] (couleur null = couleur du texte)
const MAP = {
  '🔥': ['flame', '#FF8A5B'], '💧': ['drop', '#7FB2FF'], '💦': ['drop', '#7FB2FF'], '🌊': ['wave', '#7FB2FF'],
  '🌿': ['leaf', LF], '🌱': ['leaf', LF], '⚡': ['bolt', Z], '🕊': ['wind', '#CFE3F0'], '💨': ['wind', '#CFE3F0'], '🌫': ['wind', '#A3B4A8'],
  '🌑': ['moon', '#B79CFF'], '✨': ['sparkle', '#FFE7A3'], '🌟': ['star', Z], '☀': ['sun', Z], '❄': ['snow', '#A8E6F0'], '🪨': ['stone', '#C9A27A'],
  '🥋': ['fist', '#FF9F43'], '💪': ['fist', '#FF9F43'], '🍄': ['mushroom', '#C9A6D9'], '🌀': ['cyclone', SK],
  '🪙': ['coin', Z], '💰': ['coin', Z], '🏆': ['trophy', Z], '🏅': ['medal', Z], '🥇': ['medal', '#F5CF4A'], '🥈': ['medal', '#C9D1D9'], '🥉': ['medal', '#D9935B'],
  '⭐': ['star', Z], '⚔': ['swords', null], '⚠': ['warn', '#FF9F43'], '⛔': ['warn', '#FF5A6A'], '✅': ['check', LF], '🔄': ['refresh', null],
  '🛡': ['shield', SK], '🦺': ['shield', '#FF9F43'], '🤖': ['robot', null], '🐾': ['paw', FL], '⚙': ['gear', null],
  '📖': ['book', null], '📚': ['book', null], '📜': ['book', null], '🎒': ['bag', null], '🛒': ['bag', null], '🏥': ['heal', FL], '🚪': ['door', null],
  '👑': ['crown', Z], '🎯': ['target', FL], '🥾': ['boot', '#C9A27A'], '🍖': ['food', '#FF9F43'], '❤': ['heart', FL], '💔': ['heart', '#A3B4A8'],
  '💡': ['bulb', Z], '🎉': ['sparkle', Z], '🧠': ['sparkle', '#C9A6D9'], '💀': ['skull', '#A3B4A8'], '👹': ['skull', FL],
  '⏳': ['hourglass', null], '⏱': ['clock', null], '🕐': ['clock', null], '📅': ['clock', null], '🗺': ['map', null], '🎮': ['games', null],
  '📈': ['chart', LF], '🤝': ['users', null], '🔍': ['search', null], '👤': ['user', null], '🏳': ['flag', null],
  '🟢': ['dot', LF], '🟡': ['dot', Z], '🟠': ['dot', '#FF9F43'], '🔴': ['dot', '#FF5A6A'],
  '⬆': ['chevron', null, -90], '⬇': ['chevron', null, 90], '⬅': ['chevron', null, 180], '➡': ['chevron', null, 0],
};
const RE = new RegExp(`(${Object.keys(MAP).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\uFE0F?`, 'gu');
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'OPTION', 'CANVAS', 'SVG']);

function swap(node) {
  const t = node.nodeValue;
  RE.lastIndex = 0;
  if (!RE.test(t)) return;
  const parent = node.parentElement;
  if (!parent || SKIP.has(parent.tagName.toUpperCase()) || parent.closest('svg, .topbar, .subnav, .bottomnav')) return;
  const inBadge = !!parent.closest('.pm-type-badge, [style*="background:#a83838"], [style*="background:var(--primary)"]');
  const frag = document.createDocumentFragment();
  let last = 0;
  t.replace(RE, (m, e, i) => {
    if (i > last) frag.appendChild(document.createTextNode(t.slice(last, i)));
    const [name, col, rot] = MAP[e] || MAP[e.replace('\uFE0F', '')];
    const span = document.createElement('span');
    span.className = 'pmi';
    if (col && !inBadge) span.style.color = col;
    if (rot != null) span.style.transform = `rotate(${rot}deg)`;
    span.innerHTML = icon(name);
    frag.appendChild(span);
    last = i + m.length;
    return m;
  });
  if (last < t.length) frag.appendChild(document.createTextNode(t.slice(last)));
  node.replaceWith(frag);
}
function walk(root) {
  if (root.nodeType === 3) { swap(root); return; }
  if (root.nodeType !== 1 || SKIP.has(root.tagName.toUpperCase())) return;
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const list = [];
  while (tw.nextNode()) list.push(tw.currentNode);
  list.forEach(swap);
}

export function startPokepomSkin() {
  document.documentElement.classList.add('pm-skin');
  walk(document.body);
  let queue = new Set(), raf = 0;
  const flush = () => { raf = 0; const q = queue; queue = new Set(); q.forEach((n) => n.isConnected && walk(n)); };
  const mo = new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === 'characterData') queue.add(m.target);
      else m.addedNodes.forEach((n) => queue.add(n));
    }
    if (!raf) raf = requestAnimationFrame(flush);
  });
  mo.observe(document.body, { childList: true, subtree: true, characterData: true });
  return () => { mo.disconnect(); cancelAnimationFrame(raf); document.documentElement.classList.remove('pm-skin'); };
}
