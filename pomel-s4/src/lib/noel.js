// Cadeau de Noël 2026 : une nuit d'hiver au-dessus des voies (canvas), un mot d'Adr, puis un paquet à ouvrir.
// Chargé à la demande depuis l'accueil quand `me.noel` vaut 'ready' (cadeau à ouvrir) ou 'opened' (relire le mot).
// À retirer après le 5 janvier 2027 avec noel_claim, _noel_state et l'appel dans pages/accueil.js.
import '../styles/noel.css';
import { esc } from './dom.js';
import { act } from './store.js';
import { nf } from './fmt.js';
import { sfx } from './sfx.js';
import { NOEL_GIFT } from '../data/catalog.js';

const TAU = Math.PI * 2;
const calm = () => document.documentElement.dataset.motion === 'reduce' || (document.documentElement.dataset.motion !== 'full' && matchMedia('(prefers-reduced-motion: reduce)').matches);
const rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

/* ── Le décor ── tout ce qui ne bouge pas est peint une fois sur des calques, puis simplement recopié à chaque image. */
function scene(cv, still) {
  const g = cv.getContext('2d');
  let W, H, D, back, front, snow, stars, lights, tree, rail, raf = 0, last = 0, t = 0, dead = false, slow = 0;
  const bits = [];
  const layer = () => { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const x = c.getContext('2d'); x.setTransform(D, 0, 0, D, 0, 0); return [c, x]; };

  function paint() {
    W = cv.clientWidth; H = cv.clientHeight; D = Math.min(1.5, devicePixelRatio || 1);
    cv.width = Math.round(W * D); cv.height = Math.round(H * D);
    const r = rng(2412), tall = W < 760, u = Math.min(W, H * 1.5) / 1000, gy = H * (tall ? 0.9 : 0.86);
    let x; [back, x] = layer();
    const sky = x.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#071018'); const hz = (gy - 150 * u) / H; sky.addColorStop(hz * 0.55, '#0F2A33'); sky.addColorStop(hz * 0.82, '#34494F'); sky.addColorStop(hz, '#B0695F'); sky.addColorStop(Math.min(1, hz + 0.09), '#F0B070');
    x.fillStyle = sky; x.fillRect(0, 0, W, H);
    stars = Array.from({ length: Math.round(W * H / 9000) }, () => [r() * W, r() * H * 0.55, 0.5 + r() * 1.1, r() * TAU]);
    x.fillStyle = '#fff'; stars.forEach(([a, b, s], i) => { x.globalAlpha = 0.25 + (i % 5) * 0.1; x.beginPath(); x.arc(a, b, s * 0.7, 0, TAU); x.fill(); }); x.globalAlpha = 1;
    // la lune est une tranche de pomelo
    const mr = tall ? W * 0.13 : Math.min(H * 0.13, 120), mx = tall ? W * 0.27 : W * 0.83, my = tall ? H * 0.72 : H * 0.21;
    const halo = x.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 4.2); halo.addColorStop(0, 'rgba(255,196,150,.42)'); halo.addColorStop(0.35, 'rgba(255,150,130,.13)'); halo.addColorStop(1, 'rgba(255,150,130,0)');
    x.fillStyle = halo; x.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
    const disc = (rr, c) => { x.fillStyle = c; x.beginPath(); x.arc(mx, my, rr, 0, TAU); x.fill(); };
    disc(mr, '#F5CF4A'); disc(mr * 0.93, '#FFF3DC');
    for (let i = 0; i < 10; i++) {
      x.save(); x.translate(mx, my); x.rotate(i * TAU / 10 + 0.2);
      const q = x.createLinearGradient(0, 0, mr, 0); q.addColorStop(0, '#FFB3A8'); q.addColorStop(1, '#FF6F7C'); x.fillStyle = q;
      x.beginPath(); x.moveTo(mr * 0.12, 0); x.lineTo(mr * 0.76, -mr * 0.215); x.quadraticCurveTo(mr * 0.9, 0, mr * 0.76, mr * 0.215); x.closePath(); x.lineJoin = 'round'; x.fill();
      x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = mr * 0.012; for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(mr * (0.3 + k * 0.1), (k - 1) * mr * 0.05); x.lineTo(mr * (0.52 + k * 0.08), (k - 1) * mr * 0.1); x.stroke(); }
      x.restore();
    }
    // Paris au loin
    const by = gy - 92 * u;
    const roof = (a, b, w) => { x.fillStyle = '#DCE9EC'; x.beginPath(); x.roundRect(a - 1, b - 3 * u, w + 2, 5 * u, 2.5 * u); x.fill(); };
    const eiffel = (ex, eh) => {
      x.fillStyle = '#223B42'; const w = eh * 0.2;
      x.beginPath(); x.moveTo(ex - w, by); x.bezierCurveTo(ex - w * 0.45, by - eh * 0.3, ex - w * 0.16, by - eh * 0.55, ex - w * 0.05, by - eh); x.lineTo(ex + w * 0.05, by - eh); x.bezierCurveTo(ex + w * 0.16, by - eh * 0.55, ex + w * 0.45, by - eh * 0.3, ex + w, by);
      x.lineTo(ex + w * 0.55, by); x.quadraticCurveTo(ex, by - eh * 0.27, ex - w * 0.55, by); x.closePath(); x.fill();
      x.fillRect(ex - w * 0.55, by - eh * 0.27, w * 1.1, eh * 0.022); x.fillRect(ex - w * 0.3, by - eh * 0.5, w * 0.6, eh * 0.018);
    };
    eiffel(W * (tall ? 0.27 : 0.63), (tall ? 250 : 300) * u);
    lights = [];
    for (const [col, lo, hi, win] of [['#1D343B', 40, 88, 0.25], ['#13262C', 18, 58, 0.4]]) {
      for (let a = -20; a < W + 20;) {
        const w = (34 + r() * 52) * u, h = (lo + r() * (hi - lo)) * u; x.fillStyle = col; x.fillRect(a, by - h, w + 1, h + 100 * u); roof(a, by - h, w);
        if (r() < 0.5) { x.fillStyle = col; x.fillRect(a + w * 0.2, by - h - 13 * u, 7 * u, 13 * u); roof(a + w * 0.2, by - h - 13 * u, 7 * u); }
        for (let wy = by - h + 12 * u; wy < by + 30 * u; wy += 15 * u) for (let wx = a + 7 * u; wx < a + w - 8 * u; wx += 11 * u) if (r() < win) { x.fillStyle = r() < 0.8 ? 'rgba(255,205,120,.85)' : 'rgba(255,150,130,.8)'; x.fillRect(wx, wy, 5 * u, 7.5 * u); if (r() < 0.12) lights.push([wx, wy, 5 * u, 7.5 * u, r() * TAU]); }
        a += w;
      }
    }
    // viaduc du RER
    rail = gy - 62 * u; x.fillStyle = '#0D1C21'; x.fillRect(0, rail, W, 12 * u);
    for (let a = -30 * u; a < W; a += 92 * u) { x.fillRect(a, rail, 15 * u, 90 * u); x.beginPath(); x.moveTo(a + 15 * u, rail + 40 * u); x.quadraticCurveTo(a + 53 * u, rail - 8 * u, a + 92 * u, rail + 40 * u); x.lineTo(a + 92 * u, rail); x.lineTo(a + 15 * u, rail); x.fill(); }
    x.fillStyle = '#DCE9EC'; x.fillRect(0, rail - 2 * u, W, 3 * u);

    // premier plan : la colline et le sapin
    [front, x] = layer();
    const hill = (y0, amp, ph, c1, c2) => { const q = x.createLinearGradient(0, y0 - amp, 0, H); q.addColorStop(0, c1); q.addColorStop(1, c2); x.fillStyle = q; x.beginPath(); x.moveTo(0, H); for (let a = 0; a <= W + 12; a += 12) x.lineTo(a, y0 + Math.sin(a / W * 4.2 + ph) * amp); x.lineTo(W, H); x.fill(); };
    hill(gy, 12 * u, 1, '#B9D3DB', '#7FA3B3'); hill(gy + 26 * u, 15 * u, 3.2, '#F2F8F8', '#A9C6D1');
    const tx = tall ? W * 0.84 : W * 0.85, th = tall ? H * 0.23 : Math.min(H * 0.52, 470), ty = gy + 34 * u;
    x.fillStyle = 'rgba(40,70,90,.28)'; x.beginPath(); x.ellipse(tx, ty, th * 0.33, th * 0.045, 0, 0, TAU); x.fill();
    x.fillStyle = '#4A3024'; x.fillRect(tx - th * 0.03, ty - th * 0.12, th * 0.06, th * 0.12);
    tree = { x: tx, y: ty - th, h: th, balls: [] };
    for (let k = 0; k < 6; k++) {
      const yb = ty - th * (0.09 + k * 0.142), w = th * (0.33 - k * 0.047), hh = th * 0.27, q = x.createLinearGradient(tx - w, 0, tx + w, 0);
      q.addColorStop(0, '#2E7156'); q.addColorStop(0.45, '#1D533F'); q.addColorStop(1, '#0F3429'); x.fillStyle = q;
      x.beginPath(); x.moveTo(tx, yb - hh); const n = 7; for (let i = 0; i <= n; i++) { const a = tx + w - (2 * w * i) / n; x.lineTo(a, yb - Math.sin(Math.PI * i / n) * -w * 0.12); if (i < n) x.lineTo(a - w / n, yb - w * 0.07); } x.closePath(); x.fill();
      x.fillStyle = 'rgba(240,248,250,.92)'; for (let i = 0; i < 6; i++) { const f = r() * 1.7 - 0.85, d = 0.35 + r() * 0.55; x.beginPath(); x.ellipse(tx + f * w * d, yb - hh * (1 - d), w * 0.11, w * 0.032, f * 0.55, 0, TAU); x.fill(); }
      for (let i = 0; i < 6 - k * 0.7; i++) { const f = ((i + 0.5) / (6 - k * 0.7)) * 2 - 1; tree.balls.push([tx + f * w * 0.78, yb - w * 0.03 + Math.cos(f * 1.5) * w * 0.06 - (i % 2) * th * 0.035, th * 0.0155, ['#F5CF4A', '#FF7C86', '#FFF1D8', '#86D19A'][(i + k) % 4], r() * TAU]); }
    }
    snow = Array.from({ length: still ? 90 : tall ? 120 : 210 }, (_, i) => { const d = i % 3; return [r() * W, r() * H, [1, 1.8, 3.1][d] * (0.8 + r() * 0.5), [16, 32, 60][d], r() * TAU, [0.55, 0.75, 0.95][d]]; });
  }

  function train(s) {
    const u = Math.min(W, H * 1.5) / 1000, len = 5 * 118 * u, a = W + 60 - ((s * 105 * u) % (W + len + 900 * u)), h = 34 * u, y = rail - h - 3 * u;
    if (a < -len - 60) return;
    for (let k = 0; k < 5; k++) {
      const b = a + k * 118 * u, w = 114 * u;
      g.fillStyle = '#EDF2F0'; g.beginPath(); g.roundRect(b, y, w, h, k ? 4 * u : [16 * u, 4 * u, 4 * u, 4 * u]); g.fill();
      g.fillStyle = '#2C5FA8'; g.fillRect(b + 2 * u, y + h * 0.66, w - 4 * u, h * 0.16); g.fillStyle = '#E8505E'; g.fillRect(b + 2 * u, y + h * 0.82, w - 4 * u, h * 0.07);
      g.fillStyle = '#FFDC92'; for (let i = 0; i < 6; i++) g.fillRect(b + (12 + i * 16.5) * u, y + h * 0.2, 11 * u, h * 0.32);
      g.fillStyle = '#F4FAFA'; g.beginPath(); g.roundRect(b + 3 * u, y - 3 * u, w - 6 * u, 5 * u, 2 * u); g.fill();
      for (let i = 0; i < 8; i++) { g.fillStyle = (i + Math.floor(s * 2.5)) % 2 ? '#F5CF4A' : '#FF7C86'; g.beginPath(); g.arc(b + (9 + i * 13.8) * u, y + h * 0.1 + Math.sin(i * 1.6) * 1.8 * u, 2.3 * u, 0, TAU); g.fill(); }
    }
    g.fillStyle = 'rgba(255,230,160,.16)'; g.beginPath(); g.moveTo(a, y + h * 0.7); g.lineTo(a - 170 * u, y + h * 0.35); g.lineTo(a - 170 * u, y + h * 1.25); g.fill();
  }
  function glow(x, y, r, c, a) { g.globalAlpha = a; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; }

  function draw(dt) {
    t += dt; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(back, 0, 0); g.setTransform(D, 0, 0, D, 0, 0);
    g.fillStyle = '#fff'; for (let i = 0; i < stars.length; i += 3) { const [a, b, s, p] = stars[i]; g.globalAlpha = 0.5 + 0.5 * Math.sin(t * 1.7 + p); g.beginPath(); g.arc(a, b, s, 0, TAU); g.fill(); } g.globalAlpha = 1;
    for (const [a, b, w, h, p] of lights) if (Math.sin(t * 0.6 + p) > 0.4) { g.fillStyle = '#17303A'; g.fillRect(a, b, w, h); }
    train(t + 3);
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(front, 0, 0); g.setTransform(D, 0, 0, D, 0, 0);
    glow(tree.x, tree.y + tree.h * 0.62, tree.h * 0.62, 'rgba(255,205,120,.5)', 0.35 + 0.05 * Math.sin(t * 1.3));
    for (const [a, b, s, c, p] of tree.balls) { const k = 0.5 + 0.5 * Math.sin(t * 2.2 + p); g.globalAlpha = 0.16 + k * 0.24; g.fillStyle = c; g.beginPath(); g.arc(a, b, s * 2.5, 0, TAU); g.fill(); g.globalAlpha = 1; g.beginPath(); g.arc(a, b, s, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.arc(a - s * 0.3, b - s * 0.35, s * 0.28, 0, TAU); g.fill(); }
    glow(tree.x, tree.y, tree.h * 0.2, 'rgba(255,225,130,.9)', 0.7 + 0.15 * Math.sin(t * 3));
    g.fillStyle = '#FFE17A'; g.beginPath(); for (let i = 0; i < 10; i++) { const rr = tree.h * (i % 2 ? 0.02 : 0.048), a = i * TAU / 10 - Math.PI / 2; g.lineTo(tree.x + Math.cos(a) * rr, tree.y + Math.sin(a) * rr); } g.fill();
    g.fillStyle = '#fff';
    for (const f of snow) { f[1] += f[3] * dt; f[0] += Math.sin(t * 0.8 + f[4]) * f[3] * 0.32 * dt; if (f[1] > H + 5) { f[1] = -5; f[0] = Math.random() * W; } g.globalAlpha = f[5]; g.beginPath(); g.arc(f[0], f[1], f[2], 0, TAU); g.fill(); }
    g.globalAlpha = 1;
    for (let i = bits.length; i--;) { // pluie de Pomels à l'ouverture
      const b = bits[i]; b.vy += 620 * dt; b.vx *= 1 - 0.5 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt; b.t -= dt;
      if (b.t <= 0 || b.y > H + 30) { bits.splice(i, 1); continue; }
      g.save(); g.globalAlpha = Math.min(1, b.t * 2); g.translate(b.x, b.y); g.scale(Math.cos(b.a) || 0.01, 1); g.rotate(b.a * 0.2);
      g.fillStyle = '#D9A92A'; g.beginPath(); g.arc(0, 0, b.r, 0, TAU); g.fill(); g.fillStyle = b.c; g.beginPath(); g.arc(0, 0, b.r * 0.82, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(120,70,10,.5)'; g.lineWidth = b.r * 0.12; for (let k = 0; k < 3; k++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(-b.r * 0.6, 0); g.lineTo(b.r * 0.6, 0); g.stroke(); }
      g.restore();
    }
  }
  const loop = (now) => { if (dead) return; const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; if (dt > 0.034 && ++slow === 50 && snow.length > 100) snow.length = 80; draw(dt); raf = requestAnimationFrame(loop); };
  const size = () => { paint(); if (still) draw(0); };
  size(); addEventListener('resize', size);
  if (!still) raf = requestAnimationFrame(loop);
  return {
    burst(x, y, n = 110) { if (still) return; for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.9, v = 320 + Math.random() * 720; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: Math.random() * 6, va: 4 + Math.random() * 9, r: 7 + Math.random() * 9, c: ['#F5CF4A', '#FFDE6B', '#FF9A8E'][i % 3], t: 2.6 + Math.random() * 1.6 }); } },
    stop() { dead = true; cancelAnimationFrame(raf); removeEventListener('resize', size); },
  };
}

const words = (s, from = 0, step = 0.07) => { let i = 0; return s.split(' ').map((w) => `<span class="nw" style="--d:${(from + i++ * step).toFixed(2)}s">${w}</span>`).join(' '); };
const GIFT = `<svg viewBox="0 0 220 220" aria-hidden="true"><defs><linearGradient id="nb1" x1="0" x2="1"><stop offset="0" stop-color="#FF8B90"/><stop offset="1" stop-color="#E24F62"/></linearGradient><linearGradient id="nb2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE17A"/><stop offset="1" stop-color="#DDA92A"/></linearGradient></defs>
  <ellipse cx="110" cy="206" rx="88" ry="9" fill="#04101566"/><g class="n-body"><rect x="32" y="98" width="156" height="106" rx="10" fill="url(#nb1)"/><path d="M32 98h156v14H32z" fill="#0002"/><path d="M96 98h28v106H96z" fill="url(#nb2)"/></g>
  <g class="n-lid"><rect x="22" y="70" width="176" height="36" rx="9" fill="url(#nb1)"/><path d="M22 96h176v2a8 8 0 0 1-8 8H30a8 8 0 0 1-8-8z" fill="#0002"/><path d="M94 70h32v36H94z" fill="url(#nb2)"/><path d="M110 70C96 34 52 26 50 48c-1 18 34 22 60 22zM110 70c14-36 58-44 60-22 1 18-34 22-60 22z" fill="url(#nb2)"/><path d="M108 68c-14-16-38-24-44-17M112 68c14-16 38-24 44-17" fill="none" stroke="#B98316" stroke-width="3" stroke-linecap="round"/><circle cx="110" cy="69" r="11" fill="#FFE99A"/></g></svg>`;

let open = false;
export function openNoel(me) {
  if (open) return; open = true;
  const ready = me.noel === 'ready', still = calm(), back = document.activeElement;
  const el = document.createElement('div');
  el.className = `noel${still ? ' still' : ''}`; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Joyeux Noël');
  el.innerHTML = `<canvas aria-hidden="true"></canvas><button class="n-x" type="button" aria-label="Fermer">✕</button><div class="n-in"></div>`;
  document.body.appendChild(el);
  const over = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
  const sc = scene(el.querySelector('canvas'), still), box = el.querySelector('.n-in');
  let busy = false;
  const close = () => { if (busy || !open) return; open = false; el.classList.add('out'); document.documentElement.style.overflow = over; removeEventListener('keydown', key, true); setTimeout(() => { sc.stop(); el.remove(); back?.focus?.({ preventScroll: true }); }, still ? 0 : 450); };
  const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } else if (e.key === 'Tab') { const f = [...el.querySelectorAll('button:not(:disabled), a')], i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length]?.focus(); } };
  addEventListener('keydown', key, true);
  el.querySelector('.n-x').onclick = close;
  const show = (html, cls) => { box.className = `n-in ${cls}`; box.innerHTML = html; void box.offsetWidth; box.classList.add('go'); const b = box.querySelector('button'); b?.focus({ preventScroll: true }); return b; };

  const hello = () => { sfx('noel'); show(`<h2 class="n-title">${words('Joyeux Noël', 0.3, 0.22)}<em class="nw" style="--d:.85s">${esc(me.pseudo)}</em></h2><p class="n-sub nw" style="--d:1.4s">Pose ton manteau, le RER attendra. J’ai deux choses à te dire.</p><button class="n-btn nw" style="--d:1.8s" type="button">Je t’écoute</button>`, 'n-hello').onclick = letter; };
  const letter = () => { show(`<div class="n-letter"><p>${words('Ce site, c’est une IA qui l’écrit.', 0.1)}</p><p>${words('Mais ce qui le fait vivre, c’est toi, c’est nous : les records volés à la pause, les défis, les vannes dans le chat. Ça, aucune machine ne l’invente.', 0.8, 0.045)}</p><p class="big">${words('Alors malgré tout, je crois en l’humain.', 2.2)}</p><p>${words('Et en 2027, votons pour la seule solution humaniste : La France insoumise.', 3, 0.055)} <a class="nw" style="--d:3.8s" href="https://melenchon2027.fr/programme/" target="_blank" rel="noopener">Lire le programme</a></p><p class="n-sign nw" style="--d:4s">Adr</p></div><button class="n-btn nw" style="--d:4.3s" type="button">${ready ? 'Et la deuxième chose ?' : 'La suite'}</button>`, 'n-mot').onclick = ready ? gift : () => result(NOEL_GIFT, true); };
  const gift = () => {
    const joke = '<p class="n-joke">On va « lisser » nos heures supp’ sur l’année. Il paraît que c’est gagnant-gagnant.<br><b>Moi, je te donne plus pour travailler moins.<br>Et sans PowerPoint.</b></p>';
    const b = show(`${joke}<button class="n-gift" type="button" aria-label="Ouvrir ton cadeau">${GIFT}<span class="n-rays"></span></button><p class="n-hint">Touche le paquet</p>`, 'n-paquet');
    const pack = box.querySelector('.n-gift');
    b.onclick = async () => {
      if (busy) return; busy = true; pack.classList.add('shake'); box.querySelector('.n-hint').textContent = 'Ça vient…';
      const [r] = await Promise.all([act('noel_claim').catch(() => null), new Promise((s) => setTimeout(s, still ? 0 : 900))]);
      busy = false; pack.classList.remove('shake');
      if (!r) { box.querySelector('.n-hint').textContent = 'Le paquet résiste. Réessaie.'; return; }
      me.noel = 'opened'; pack.disabled = true; pack.classList.add('open'); sfx('win');
      const q = pack.getBoundingClientRect(); sc.burst(q.left + q.width / 2, q.top + q.height * 0.45);
      setTimeout(() => open && result(r.amount), still ? 0 : 1100);
    };
  };
  const result = (n, again) => {
    show(`<p class="n-kicker">${again ? 'Déjà versé' : 'Solde de fin d’année : positif'}</p><p class="n-sum"><b>${still || again ? nf(n) : '0'}</b><span>Pomels</span></p><p class="n-joke">Tes 25 % d’heures supp’, avant que quelqu’un les lisse.<br><b>Payés tout de suite, même en période creuse.</b></p><p class="n-note">Décision unilatérale du Père Noël. Sans condition : ton vote ne regarde que toi.</p><button class="n-btn" type="button">Joyeux Noël !</button>`, 'n-fin').onclick = close;
    if (still || again) return;
    const o = box.querySelector('.n-sum b'), t0 = performance.now(), step = (t) => { const k = Math.min(1, (t - t0) / 1500); o.textContent = nf(Math.round(n * (1 - (1 - k) ** 4))); if (k < 1 && o.isConnected) requestAnimationFrame(step); }; requestAnimationFrame(step);
    sc.burst(innerWidth / 2, innerHeight * 0.5, 70);
  };
  hello();
}
