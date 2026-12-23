// ═══════════════════════════════════════════════════════════
// Plein écran PokePom : jamais besoin de faire défiler.
// 1. L'écran tient : on ne touche à rien.  2. Il dépasse un peu : il est resserré (zoom).
// 3. C'est une vraie liste (PomeDex, guide, journal…) : elle est tournée en pages, coupée entre deux blocs.
// La carte et les combats ont leur propre mise en page (pokepom.css).
// ═══════════════════════════════════════════════════════════
const BAR = 58; // hauteur réservée à la barre de pages

export function startPokepomFit() {
  const html = document.documentElement;
  let bar = null, air = null, host = null, pages = [0], cur = 0, raf = 0, wheelAt = 0, touchY = null, busy = false;

  const target = () => {
    if (!html.classList.contains('pm-fs')) return null;
    const boxes = document.querySelectorAll('.pm-s4-modal .pm-s4-box');
    if (boxes.length) return boxes[boxes.length - 1];
    const main = document.getElementById('main-content'), page = document.getElementById('page-pokepom');
    if (!main || !page || page.querySelector('.pm-home, .pm-battle-arena')) return null;
    return main;
  };
  const parts = (h) => (h.id === 'main-content' ? [document.getElementById('page-pokepom')] : [...h.children].filter((e) => !e.classList.contains('pm-pages-air')));
  const over = (h) => h.scrollHeight > h.clientHeight + 2;
  const setZoom = (h, z) => parts(h).forEach((e) => { const v = z === 1 ? '' : String(z); if (e && e.style.zoom !== v) e.style.zoom = v; });

  function clear() {
    document.querySelector('.pm-fsbtn')?.classList.remove('pm-away');
    if (bar) { bar.remove(); bar = null; }
    if (host) { host.classList.remove('pm-paged'); air?.remove(); air = null; setZoom(host, 1); }
    host = null; pages = [0]; cur = 0; sizes.disconnect();
  }
  // Débuts de page : on remonte jusqu'au haut du bloc que la coupure traverserait
  function cut(h) {
    const top0 = h.getBoundingClientRect().top + h.clientTop - h.scrollTop, view = h.clientHeight - BAR, end = h.scrollHeight - (parseFloat(getComputedStyle(h).paddingBottom) || 0);
    const rects = [];
    const cs = getComputedStyle(h), wide = h.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    for (const root of parts(h)) {
      // sous un zoom, certains navigateurs donnent les positions en unités zoomées, d'autres en pixels de l'écran : on mesure lequel
      const z = +root.style.zoom || 1, k = z !== 1 && Math.abs(root.getBoundingClientRect().width * z - wide) < Math.abs(root.getBoundingClientRect().width - wide) ? z : 1;
      for (const e of root.querySelectorAll('*')) {
        if (e.closest('svg') && e.tagName !== 'svg') continue;
        const r = e.getBoundingClientRect(), a = r.top * k, b = r.bottom * k; if (b > a && r.width && b - a < view * 0.7) rects.push([a - top0, b - top0]);
      }
    }
    const out = [0]; let from = 0;
    while (from + view < end - 2 && out.length < 80) {
      let at = from + view, moved = true;
      while (moved) { moved = false; for (const [a, b] of rects) if (a < at - 1 && b > at + 1 && a > from + view * 0.25) { at = a; moved = true; } }
      from = at; out.push(from);
    }
    return out;
  }
  function show(i) {
    if (!host || !bar) return;
    cur = Math.max(0, Math.min(pages.length - 1, i));
    host.scrollTop = pages[cur];
    document.querySelector('.pm-fsbtn')?.classList.toggle('pm-away', cur > 0 && host.id === 'main-content'); // il couvrirait le contenu ; la barre a déjà un bouton de sortie
    const r = host.getBoundingClientRect(), next = pages[cur + 1], used = next === undefined ? host.clientHeight - BAR : next - pages[cur];
    Object.assign(bar.style, { left: r.left + host.clientLeft + 'px', width: host.clientWidth + 'px', top: r.top + host.clientTop + used + 'px', height: host.clientHeight - used + 'px' });
    bar.querySelector('b').textContent = `${cur + 1} / ${pages.length}`;
    bar.querySelector('[data-p="-1"]').disabled = cur === 0; bar.querySelector('[data-p="1"]').disabled = cur === pages.length - 1;
  }
  // Bouton de sortie de l'écran, repris dans la barre : il n'est visible que sur la première page
  const exitOf = (h) => h.id === 'main-content' ? h.querySelector('[data-exit], .pm-int-out, .pm-header button') : [...h.querySelectorAll('button')].find((b) => /^\s*(Fermer|✕|×)/.test(b.textContent));

  function fit() {
    raf = 0; if (busy) return; busy = true;
    try {
      const h = target();
      if (h !== host) clear();
      if (!h) return;
      host = h; const keep = h.scrollTop;
      h.classList.remove('pm-paged'); air?.remove(); air = null; setZoom(h, 1);
      if (over(h)) {
        const small = matchMedia('(hover: none)').matches, tries = small ? [0.94, 0.88] : [0.94, 0.88, 0.82];
        const fits = tries.some((z) => { setZoom(h, z); return !over(h); });
        if (!fits) {
          setZoom(h, small ? 1 : 0.9);
          h.classList.add('pm-paged'); h.scrollTop = 0; pages = cut(h);
          // dernière page : la place manque pour monter jusque-là, un repère invisible allonge la zone juste ce qu'il faut
          air = document.createElement('i'); air.className = 'pm-pages-air'; air.style.top = pages[pages.length - 1] + h.clientHeight - 1 + 'px'; h.appendChild(air);
          if (!bar) {
            bar = document.createElement('div'); bar.className = 'pm-pages';
            bar.innerHTML = '<button type="button" data-out></button><span><button type="button" data-p="-1" aria-label="Page précédente">‹</button><b aria-live="polite"></b><button type="button" data-p="1" aria-label="Page suivante">›</button></span>';
            bar.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); if (b.dataset.p) show(cur + +b.dataset.p); else exitOf(host)?.click(); });
            document.body.appendChild(bar);
          }
          const out = exitOf(h), o = bar.querySelector('[data-out]'); o.hidden = !out; o.textContent = out ? out.textContent.replace(/^[←\s]+/, '').trim() : '';
          bar.classList.toggle('in-box', h.id !== 'main-content');
          let i = 0; pages.forEach((p, n) => { if (p <= keep + 4) i = n; }); show(i);
          return;
        }
      }
      document.querySelector('.pm-fsbtn')?.classList.remove('pm-away');
      if (bar) { bar.remove(); bar = null; } pages = [0]; cur = 0; h.scrollTop = 0;
    } finally {
      busy = false; obs.takeRecords(); // nos propres retouches ne comptent pas
      if (host) { seen = sign(); sizes.disconnect(); blocks().forEach((e) => sizes.observe(e)); sizes.observe(host); }
    }
  }
  // Le contenu a changé de taille après coup (texte qui s'écrit, image arrivée) : on recalcule
  let seen = '';
  const blocks = () => parts(host).flatMap((e) => (e ? [e, ...e.children, ...e.querySelectorAll('.pm-wrap > *, .pm-collection-grid > :first-child, .pm-s4-dex > :first-child')] : []));
  const sign = () => host.clientHeight + '|' + blocks().map((e) => e.offsetHeight).join();
  const sizes = new ResizeObserver(() => { if (host && seen !== sign()) ask(); });
  const ask = () => { if (!raf) raf = requestAnimationFrame(fit); };

  const obs = new MutationObserver((list) => {
    if (!html.classList.contains('pm-fs') && !host) return;
    if (list.some((m) => m.target === html || !(m.target.nodeType === 1 ? m.target : m.target.parentElement)?.closest?.('.pm-pages, .pm-mapwrap, .pm-battle-arena, .pm-int-talk, #pm-lore-overlay'))) ask();
  });
  obs.observe(document.body, { childList: true, subtree: true });
  obs.observe(html, { attributes: true, attributeFilter: ['class'] });
  const onLoad = (e) => { if (host && e.target.tagName === 'IMG') ask(); };
  const onScroll = (e) => { if (busy || !bar || e.target !== host || Math.abs(host.scrollTop - pages[cur]) < 3) return; let i = 0; pages.forEach((p, n) => { if (p <= host.scrollTop + 4) i = n; }); show(i); }; // navigation au clavier : la page du bouton visé
  const onWheel = (e) => { if (!bar || !host.contains(e.target) && !bar.contains(e.target)) return; e.preventDefault(); const now = Date.now(); if (Math.abs(e.deltaY) < 8 || now - wheelAt < 450) return; wheelAt = now; show(cur + Math.sign(e.deltaY)); };
  const onKey = (e) => { if (!bar || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; const d = { PageDown: 1, ArrowRight: 1, PageUp: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); show(cur + d); } };
  const onT0 = (e) => { touchY = bar && host.contains(e.target) ? e.touches[0].clientY : null; };
  const onT1 = (e) => { if (touchY === null || !bar) return; const d = touchY - e.changedTouches[0].clientY; touchY = null; if (Math.abs(d) > 45) show(cur + Math.sign(d)); };
  window.addEventListener('resize', ask); document.addEventListener('load', onLoad, true); document.addEventListener('scroll', onScroll, true);
  document.addEventListener('wheel', onWheel, { passive: false }); document.addEventListener('keydown', onKey);
  document.addEventListener('touchstart', onT0, { passive: true }); document.addEventListener('touchend', onT1, { passive: true });
  return () => {
    obs.disconnect(); sizes.disconnect(); if (raf) cancelAnimationFrame(raf); clear();
    window.removeEventListener('resize', ask); document.removeEventListener('load', onLoad, true); document.removeEventListener('scroll', onScroll, true);
    document.removeEventListener('wheel', onWheel); document.removeEventListener('keydown', onKey);
    document.removeEventListener('touchstart', onT0); document.removeEventListener('touchend', onT1);
  };
}
