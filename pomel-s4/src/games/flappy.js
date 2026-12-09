import { C, ctx2d, rr, slice, loop, particles } from './common.js';

const W = 400, H = 560, GROUND = 510;

export default {
  title: 'Flappy <b>Pomel</b>', kicker: 'Arcade · 3 Pomels par quai', width: W, height: H,
  intro: 'Fais voler la tranche de pomelo entre les pylônes. Chaque passage compte pour un quai.',
  controls: 'ESPACE · CLIC · TOUCHER', rewardText: '3 Pomels par passage.',
  create(canvas, api) {
    const c = ctx2d(canvas);
    const fx = particles();
    let st, paused = false;
    const reset = () => { st = { y: 240, vy: 0, rot: 0, pipes: [], score: 0, t: 0, next: 1.2, dead: false, speed: 150, scroll: 0 }; };
    const flap = () => { if (!st.dead) { st.vy = -330; fx.burst(90, st.y + 10, 5, [C.albedo, C.zest]); } };
    const step = (dt) => {
      if (paused) return;
      st.t += dt; fx.step(dt);
      if (st.dead) { st.vy += 1400 * dt; st.y = Math.min(GROUND - 16, st.y + st.vy * dt); return; }
      st.speed = Math.min(240, 150 + st.score * 3.5);
      st.scroll += st.speed * dt;
      st.vy += 1150 * dt; st.y += st.vy * dt; st.rot += dt * (2 + Math.abs(st.vy) / 120);
      st.next -= dt;
      if (st.next <= 0) {
        const gap = Math.max(118, 160 - st.score * 1.6);
        const top = 70 + Math.random() * (GROUND - 140 - gap);
        st.pipes.push({ x: W + 10, top, gap, passed: false });
        st.next = 1.55 * (150 / st.speed);
      }
      for (const p of st.pipes) {
        p.x -= st.speed * dt;
        if (!p.passed && p.x + 46 < 90) { p.passed = true; st.score++; api.score(st.score); }
        if (90 + 14 > p.x && 90 - 14 < p.x + 46 && (st.y - 14 < p.top || st.y + 14 > p.top + p.gap)) return die();
      }
      st.pipes = st.pipes.filter((p) => p.x > -60);
      if (st.y + 15 > GROUND || st.y < -40) die();
    };
    const die = () => { st.dead = true; fx.burst(90, st.y, 30, [C.flesh, C.zest, C.albedo]); setTimeout(() => { L.running = false; api.over(st.score); }, 650); };
    const draw = () => {
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0A120E'); g.addColorStop(1, '#1A2F22');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      if (!st) return;
      // étoiles
      c.fillStyle = 'rgba(246,235,211,.35)';
      for (let i = 0; i < 30; i++) { const x = ((i * 97 - st.scroll * 0.05) % W + W) % W, y = (i * 53) % 260; c.fillRect(x, y, 1.5, 1.5); }
      // silhouette ville
      c.fillStyle = '#122119';
      for (let i = 0; i < 14; i++) { const x = ((i * 70 - st.scroll * 0.2) % (W + 140) + W + 140) % (W + 140) - 70, h = 60 + ((i * 37) % 90); c.fillRect(x, GROUND - h, 52, h); }
      // pylônes
      for (const p of st.pipes) {
        for (const [y0, y1] of [[0, p.top], [p.top + p.gap, GROUND]]) {
          rr(c, p.x, y0 - 6, 46, y1 - y0 + 12, 8); c.fillStyle = '#2A3A30'; c.fill();
          c.fillStyle = C.zest; c.fillRect(p.x, y0 === 0 ? y1 - 10 : y0, 46, 10);
          c.strokeStyle = 'rgba(244,239,230,.08)'; c.lineWidth = 2;
          for (let y = y0 + 20; y < y1 - 14; y += 22) { c.beginPath(); c.moveTo(p.x + 6, y); c.lineTo(p.x + 40, y + 14); c.stroke(); }
        }
      }
      // sol
      c.fillStyle = '#2A3A30'; c.fillRect(0, GROUND, W, H - GROUND);
      c.fillStyle = 'rgba(244,239,230,.12)';
      for (let i = 0; i < 20; i++) { const x = ((i * 30 - st.scroll) % (W + 30) + W + 30) % (W + 30) - 30; c.fillRect(x, GROUND + 12, 18, 6); }
      slice(c, 90, st.y, 15, st.rot);
      fx.draw(c);
      c.fillStyle = C.text; c.font = '800 44px "Bricolage Grotesque", sans-serif'; c.textAlign = 'center'; c.fillText(String(st.score), W / 2, 74); c.textAlign = 'left';
      if (paused) { c.fillStyle = 'rgba(10,18,14,.7)'; c.fillRect(0, 0, W, H); c.fillStyle = C.text; c.textAlign = 'center'; c.font = '600 18px "IBM Plex Mono", monospace'; c.fillText('PAUSE', W / 2, H / 2); c.textAlign = 'left'; }
    };
    const L = loop(step, draw);
    const tap = (e) => { if (!L.running) return; e.preventDefault(); flap(); };
    canvas.addEventListener('pointerdown', tap);
    reset();
    return {
      idle() { reset(); },
      start() { reset(); paused = false; fx.clear(); L.running = true; flap(); },
      key(e, down) { if (down && (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'z' || e.key === 'w')) flap(); },
      pause() { paused = true; }, togglePause() { paused = !paused; },
      dispose() { L.stop(); canvas.removeEventListener('pointerdown', tap); },
    };
  },
};
