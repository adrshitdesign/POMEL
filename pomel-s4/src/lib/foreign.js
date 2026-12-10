// Données venues d'autres joueurs, pour l'ancien code de PokePom.
// Ce code affiche tel quel ce qu'il lit (noms, équipes, journaux de combat) :
// on garde quelques balises de mise en forme, et on remplace les caractères
// qui permettraient d'injecter du code par des caractères qui leur ressemblent.
const LOOK = { '&': '＆', '<': '‹', '>': '›', '"': '”', "'": '’', '`': 'ˋ', '\\': '⧵' };
const RISKY = /[&<>"'`\\]/;
const plain = (s) => s.replace(/[&<>"'`\\]/g, (c) => LOOK[c]);

const TAGS = new Set(['span', 'strong', 'b', 'i', 'em', 'u', 'small', 'div', 'br']);
const DROP = new Set(['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'template', 'noscript', 'noembed', 'noframes', 'textarea', 'title', 'select', 'xmp']);
const CSS = new Set(['color', 'background', 'background-color', 'border', 'border-radius', 'padding', 'font-size', 'font-weight', 'font-style', 'margin-left', 'margin-right', 'vertical-align', 'opacity']);

function safeStyle(v) {
  return v.split(';').map((d) => {
    const i = d.indexOf(':');
    if (i < 0) return '';
    const prop = d.slice(0, i).trim().toLowerCase(), val = d.slice(i + 1).trim();
    if (!CSS.has(prop) || !/^[#a-zA-Z0-9 .,%()-]+$/.test(val)) return '';
    if (!(val.match(/[a-z-]*\(/gi) || []).every((f) => /^(var|rgba?|hsla?)\($/i.test(f))) return '';
    return `${prop}:${val}`;
  }).filter(Boolean).join(';');
}

function node(n, depth) {
  if (n.nodeType === 3) return plain(n.data);
  if (n.nodeType !== 1 || depth > 20) return '';
  const tag = n.tagName.toLowerCase();
  if (DROP.has(tag)) return '';
  if (tag === 'br') return '<br>';
  const inner = Array.from(n.childNodes, (c) => node(c, depth + 1)).join('');
  if (!TAGS.has(tag)) return inner;
  const cls = n.getAttribute('class') || '';
  const style = safeStyle(n.getAttribute('style') || '');
  const attrs = (/^[A-Za-z0-9 _-]+$/.test(cls) ? ` class="${cls}"` : '') + (style ? ` style="${style}"` : '');
  return `<${tag}${attrs}>${inner}</${tag}>`;
}

let parser = null;
function rich(s) {
  parser = parser || new DOMParser();
  return Array.from(parser.parseFromString(s, 'text/html').body.childNodes, (c) => node(c, 0)).join('');
}

const cache = new Map();
function cleanString(s) {
  if (!RISKY.test(s)) return s;
  let r = cache.get(s);
  if (r === undefined) {
    try { r = s.includes('<') ? rich(s) : plain(s); } catch { r = plain(s); }
    if (cache.size > 5000) cache.clear();
    cache.set(s, r);
  }
  return r;
}

// Copie nettoyée d'une valeur lue sur le serveur (textes et noms de clés)
export function cleanForeign(v, depth = 0) {
  if (typeof v === 'string') return cleanString(v);
  if (!v || typeof v !== 'object') return v;
  if (depth > 60) return null;
  if (Array.isArray(v)) return v.map((x) => cleanForeign(x, depth + 1));
  const out = {};
  for (const [k, x] of Object.entries(v)) {
    if (k === '__proto__') continue;
    out[RISKY.test(k) ? plain(k) : k] = cleanForeign(x, depth + 1);
  }
  return out;
}
