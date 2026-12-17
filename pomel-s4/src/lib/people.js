// Affichage des joueurs : pseudo stylé, avatar, titre, badge.
import { rarityOf, titleRarity } from './rarity.js';
import { esc } from './dom.js';
import { icon } from './icons.js';
import { SHOP_BY_ID, NAME_STYLES, BANNERS, BADGES, GROUP_SHOP_BY_ID, FRAMES } from '../data/catalog.js';
import { initial } from './fmt.js';

export function nameClass(p) {
  const it = p?.equip?.name ? SHOP_BY_ID[p.equip.name] : null;
  return it ? NAME_STYLES[it.style]?.css || '' : '';
}
export function bannerClass(p) {
  const it = p?.equip?.banner ? SHOP_BY_ID[p.equip.banner] : null;
  return it ? BANNERS[it.banner] || '' : '';
}
export function badgeHtml(p, size = 16) {
  const it = p?.equip?.badge ? SHOP_BY_ID[p.equip.badge] : null;
  const b = it ? BADGES[it.badge] : null;
  return b ? `<span class="pbadge pb-${it.badge} rb-${rarityOf(it)}" style="color:${b.color};width:${size}px;height:${size}px" title="${esc(it.name)}">${icon(b.icon)}</span>` : '';
}

// Pseudo cliquable avec style
export function nameHtml(p, { link = true, badge = true, cls = '' } = {}) {
  if (!p) return '<span class="muted">—</span>';
  const mood = p.status && p.status.emoji ? `<span class="pmood" title="${esc(p.status.text || 'Humeur du jour')}">${esc(p.status.emoji)}</span>` : '';
  const inner = `<span class="pname ${nameClass(p)} ${cls}" data-text="${esc(p.pseudo)}">${esc(p.pseudo)}</span>${badge ? badgeHtml(p) : ''}${mood}`;
  return link ? `<a class="plink" href="#/joueur/${esc(p.id)}">${inner}</a>` : `<span class="plink">${inner}</span>`;
}

export function titleHtml(p) {
  return p?.title ? `<span class="title-badge r-${titleRarity(p.title)}">${esc(p.title)}</span>` : '';
}
// Tous les titres affichés (profil) : le principal en premier, mis en avant
export function titlesHtml(p) {
  const list = p?.titles?.length ? p.titles : p?.title ? [p.title] : [];
  return list.map((t, i) => `<span class="title-badge r-${titleRarity(t)} ${i === 0 && p.title === t ? 'main' : ''}">${esc(t)}</span>`).join('');
}

// Avatar : SVG composé de formes simples (éditeur dans « Moi »)
export function avatarSvg(av, pseudo = '?') {
  const bg = av?.bg || '#FF7C86';
  const shapes = (av?.shapes || []).map(shapeSvg).join('');
  const letter = shapes ? '' : `<text x="50" y="50" text-anchor="middle" dominant-baseline="central" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="46" fill="#0D1712">${esc(initial(pseudo))}</text>`;
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="${esc(bg)}"/>${shapes}${letter}</svg>`;
}
export function shapeSvg(s) {
  const c = esc(s.c || '#0D1712');
  const op = s.o != null && +s.o < 1 ? ` opacity="${Math.max(0.1, +s.o)}"` : '';
  const tr = `transform="translate(${+s.x || 50} ${+s.y || 50}) rotate(${+s.r || 0}) scale(${+s.s || 1})"${op}`;
  // Formes de la saison 3 : largeur et hauteur libres (w, h)
  if (s.w) {
    const w = +s.w / 2, h = +(s.h || s.w) / 2;
    switch (s.t) {
      case 'circle': return `<circle ${tr} r="${w}" fill="${c}"/>`;
      case 'rect': return `<rect ${tr} x="${-w}" y="${-h}" width="${2 * w}" height="${2 * h}" fill="${c}"/>`;
      case 'tri': return `<path ${tr} d="M0 ${-h} L${w} ${h} L${-w} ${h} Z" fill="${c}"/>`;
      case 'diamond': return `<path ${tr} d="M0 ${-h} L${w} 0 L0 ${h} L${-w} 0 Z" fill="${c}"/>`;
      case 'star': {
        let d = '';
        for (let i = 0; i < 10; i++) { const r = i % 2 ? w / 2 : w, a = (i * Math.PI) / 5 - Math.PI / 2; d += `${i ? 'L' : 'M'}${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`; }
        return `<path ${tr} d="${d}Z" fill="${c}"/>`;
      }
    }
  }
  switch (s.t) {
    case 'circle': return `<circle ${tr} r="12" fill="${c}"/>`;
    case 'ring': return `<circle ${tr} r="11" fill="none" stroke="${c}" stroke-width="5"/>`;
    case 'rect': return `<rect ${tr} x="-12" y="-12" width="24" height="24" rx="3" fill="${c}"/>`;
    case 'tri': return `<path ${tr} d="M0 -14 L13 10 L-13 10 Z" fill="${c}"/>`;
    case 'diamond': return `<path ${tr} d="M0 -15 L11 0 L0 15 L-11 0 Z" fill="${c}"/>`;
    case 'star': return `<path ${tr} d="M0 -14 L4 -4 L14 -4 L6 3 L9 13 L0 7 L-9 13 L-6 3 L-14 -4 L-4 -4 Z" fill="${c}"/>`;
    case 'leaf': return `<path ${tr} d="M-14 0 C-6 -10 6 -10 14 0 C6 10 -6 10 -14 0 Z" fill="${c}"/>`;
    case 'slice': return `<g ${tr}><circle r="13" fill="#F5CF4A"/><circle r="10" fill="${c}"/><path d="M0 -10V10M-10 0H10M-7 -7L7 7M7 -7L-7 7" stroke="#F6EBD3" stroke-width="1.2"/></g>`;
    case 'eye': return `<g ${tr}><ellipse rx="9" ry="6" fill="#F6EBD3"/><circle r="3.5" fill="${c}"/></g>`;
    case 'bar': return `<rect ${tr} x="-16" y="-3" width="32" height="6" rx="3" fill="${c}"/>`;
    default: return '';
  }
}
export function frameClass(p, frameId = null) {
  const it = frameId ? SHOP_BY_ID[frameId] : p?.equip?.frame ? SHOP_BY_ID[p.equip.frame] : null;
  return it ? FRAMES[it.frame] || '' : '';
}
export function avatarHtml(p, size = '', { frame = null } = {}) {
  const inner = `<span class="avatar ${size}">${avatarSvg(p?.avatar, p?.pseudo)}</span>`;
  const fc = frameClass(p, frame);
  return fc ? `<span class="aframe ${fc} ${size}">${inner}</span>` : inner;
}

export function groupBadge(g) {
  if (!g) return '';
  return `<span class="tag">${icon('group')}${esc(g.name)}</span>`;
}
export function groupEmblem(g) {
  const it = g?.equip?.badge ? GROUP_SHOP_BY_ID[g.equip.badge] : null;
  const b = it ? BADGES[it.badge] : null;
  return b ? `<span class="pbadge" style="color:${b.color};width:22px;height:22px">${icon(b.icon)}</span>` : icon('group');
}
export function groupBannerClass(g) {
  const it = g?.equip?.banner ? GROUP_SHOP_BY_ID[g.equip.banner] : null;
  return it ? BANNERS[it.banner] || '' : '';
}
export function groupNameClass(g) {
  const it = g?.equip?.name ? GROUP_SHOP_BY_ID[g.equip.name] : null;
  return it ? NAME_STYLES[it.style]?.css || '' : '';
}

// Vitrine : jusqu'à 3 objets choisis, rendus comme sur le profil
export function showcaseHtml(p, SHOP_BY_ID) {
  const ids = (p.showcase || []).filter(Boolean);
  if (!ids.length) return '';
  return `<div class="showcase">${ids.map((id) => {
    const it = id.startsWith('c_') ? { type: 'title', name: p.custom_titles?.[id] || 'Titre maison' } : SHOP_BY_ID[id];
    if (!it) return '';
    const kind = { title: 'Titre', name: 'Effet de pseudo', banner: 'Bannière', badge: 'Badge' }[it.type] || 'Objet';
    return `<div class="sc-item sc-${it.type}"><span class="label">${kind}</span><b>${esc(it.name)}</b></div>`;
  }).join('')}</div>`;
}
