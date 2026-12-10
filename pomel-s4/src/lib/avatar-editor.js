// Éditeur d'avatar : fond + formes simples, glisser pour placer.
import { modal } from './ui.js';
import { avatarSvg, shapeSvg } from './people.js';
import { icon } from './icons.js';

const COLORS = ['#FF7C86', '#F5CF4A', '#86D19A', '#9DB6FF', '#F6EBD3', '#0D1712', '#E85566', '#3FB59D', '#C9A6D9', '#FF9F43'];
const SHAPES = ['circle', 'ring', 'rect', 'tri', 'diamond', 'star', 'leaf', 'slice', 'eye', 'bar'];

export function openAvatarEditor(current, pseudo, s3Avatar = null) {
  return new Promise((resolve) => {
    let av = JSON.parse(JSON.stringify(current || { bg: '#FF7C86', shapes: [] }));
    if (!av.shapes) av.shapes = [];
    let sel = av.shapes.length - 1, color = '#0D1712', result = null;
    const m = modal({
      title: 'Ton <b>avatar</b>',
      wide: true,
      body: `<div class="av-editor">
        <div class="stack" style="align-items:center"><div class="av-canvas" data-canvas></div><span class="hint">Glisse une forme pour la déplacer.</span></div>
        <div class="av-tools">
          <span class="label">Fond</span><div class="swatches" data-bg></div>
          <span class="label">Ajouter une forme</span><div class="shape-btns" data-shapes></div>
          <span class="label">Couleur de la forme</span><div class="swatches" data-colors></div>
          <div class="form-row">
            <label class="field"><span>Taille</span><input type="range" min="0.4" max="3" step="0.05" data-size></label>
            <label class="field"><span>Rotation</span><input type="range" min="-180" max="180" step="5" data-rot></label>
          </div>
          <div class="row"><button class="btn btn-ghost btn-sm" data-del>${icon('trash')}Supprimer la forme</button><button class="btn btn-ghost btn-sm" data-clear>Tout effacer</button><button class="btn btn-ghost btn-sm" data-random>${icon('dice')}Au hasard</button>${s3Avatar ? `<button class="btn btn-ghost btn-sm" data-s3>${icon('star')}Mon avatar S3</button>` : ''}</div>
          <div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn btn-ghost" data-cancel>Annuler</button><button class="btn btn-primary" data-save>${icon('check')}Enregistrer</button></div>
        </div></div>`,
      onClose: () => resolve(result),
    });
    const $ = (s) => m.el.querySelector(s);
    const canvas = $('[data-canvas]');
    const draw = () => {
      canvas.innerHTML = avatarSvg(av, pseudo).replace('</svg>', sel >= 0 && av.shapes[sel] ? `<circle cx="${+av.shapes[sel].x || 50}" cy="${+av.shapes[sel].y || 50}" r="${Math.max(16, (+av.shapes[sel].w || 0) / 2 + 3) * (+av.shapes[sel].s || 1)}" fill="none" stroke="#F5CF4A" stroke-width="1.2" stroke-dasharray="3 3"/></svg>` : '</svg>');
      $('[data-bg]').innerHTML = COLORS.map((c) => `<button class="swatch ${av.bg === c ? 'on' : ''}" style="background:${c}" data-c="${c}" aria-label="Fond ${c}"></button>`).join('');
      $('[data-colors]').innerHTML = COLORS.map((c) => `<button class="swatch ${color === c ? 'on' : ''}" style="background:${c}" data-c="${c}" aria-label="Couleur ${c}"></button>`).join('');
      const s = av.shapes[sel];
      $('[data-size]').value = s?.s || 1; $('[data-rot]').value = s?.r || 0;
      $('[data-size]').disabled = $('[data-rot]').disabled = $('[data-del]').disabled = !s;
    };
    $('[data-shapes]').innerHTML = SHAPES.map((t) => `<button data-t="${t}" aria-label="Ajouter ${t}"><svg viewBox="0 0 100 100">${shapeSvg({ t, x: 50, y: 50, s: 2.4, c: '#F4EFE6' })}</svg></button>`).join('');
    $('[data-shapes]').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (!b || av.shapes.length >= 40) return; av.shapes.push({ t: b.dataset.t, x: 50, y: 50, s: 1.4, r: 0, c: color }); sel = av.shapes.length - 1; draw(); });
    $('[data-bg]').addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (b) { av.bg = b.dataset.c; draw(); } });
    $('[data-colors]').addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (!b) return; color = b.dataset.c; if (av.shapes[sel]) av.shapes[sel].c = color; draw(); });
    $('[data-size]').addEventListener('input', (e) => { if (av.shapes[sel]) { av.shapes[sel].s = +e.target.value; draw(); } });
    $('[data-rot]').addEventListener('input', (e) => { if (av.shapes[sel]) { av.shapes[sel].r = +e.target.value; draw(); } });
    $('[data-del]').addEventListener('click', () => { av.shapes.splice(sel, 1); sel = av.shapes.length - 1; draw(); });
    $('[data-clear]').addEventListener('click', () => { av.shapes = []; sel = -1; draw(); });
    $('[data-random]').addEventListener('click', () => {
      av = { bg: COLORS[Math.floor(Math.random() * 5)], shapes: [] };
      const n = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) av.shapes.push({ t: SHAPES[Math.floor(Math.random() * SHAPES.length)], x: 25 + Math.random() * 50, y: 25 + Math.random() * 50, s: 0.8 + Math.random() * 1.6, r: Math.round(Math.random() * 360 - 180), c: COLORS[Math.floor(Math.random() * COLORS.length)] });
      sel = av.shapes.length - 1; draw();
    });
    $('[data-s3]')?.addEventListener('click', () => { av = JSON.parse(JSON.stringify(s3Avatar)); sel = av.shapes.length - 1; draw(); });
    $('[data-cancel]').addEventListener('click', () => m.close());
    $('[data-save]').addEventListener('click', () => { result = av; m.close(); });
    // glisser
    let drag = null;
    const pt = (e) => { const r = canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 }; };
    canvas.addEventListener('pointerdown', (e) => {
      const p = pt(e);
      let best = -1, bd = 1e9;
      av.shapes.forEach((s, i) => { const d = Math.hypot(s.x - p.x, s.y - p.y); if (d < Math.max(18, (s.w || 0) / 2 + 4) * (s.s || 1) && d < bd) { bd = d; best = i; } });
      sel = best; draw();
      if (best >= 0) { drag = { dx: av.shapes[best].x - p.x, dy: av.shapes[best].y - p.y }; canvas.setPointerCapture(e.pointerId); }
    });
    canvas.addEventListener('pointermove', (e) => { if (!drag || !av.shapes[sel]) return; const p = pt(e); av.shapes[sel].x = Math.round(Math.max(0, Math.min(100, p.x + drag.dx))); av.shapes[sel].y = Math.round(Math.max(0, Math.min(100, p.y + drag.dy))); draw(); });
    canvas.addEventListener('pointerup', () => (drag = null));
    draw();
  });
}
