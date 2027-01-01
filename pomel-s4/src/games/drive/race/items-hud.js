// La Course aux Pomelos : la case d'objet (et son bouton au doigt), les mails qui tombent sur l'écran, la réunion.
import { ITEMS, KINDS } from './items.js';
const S = 'viewBox="0 0 48 48" aria-hidden="true"';
export const ICONS = {
  peau: `<svg ${S}><path d="M24 15C15 15 7 24 4 37c7 1 12-3 14-8 0 7 2 11 6 13 4-2 6-6 6-13 2 5 7 9 14 8C41 24 33 15 24 15z" fill="#FFA93A"/><path d="M24 20c-5 1-10 7-13 13 4-1 6-5 8-10 1 6 2 11 5 14 3-3 4-8 5-14 2 5 4 9 8 10-3-6-8-12-13-13z" fill="#FFF1D6"/><path d="M22 9h4v7h-4z" fill="#6FA04A"/></svg>`,
  pepin: `<svg ${S}><path d="M42 24C32 12 20 11 15 18c-4 6 0 13 7 13 8 1 14-3 20-7z" fill="#FFF3D2" stroke="#E0B96A" stroke-width="2"/><path d="M4 17h8M2 24h8M4 31h8" stroke="#FF7C86" stroke-width="3" stroke-linecap="round"/></svg>`,
  jus: `<svg ${S}><path d="M4 36c0-5 8-6 13-7 8-2 22-1 26 4 4 6-8 9-19 9S4 41 4 36z" fill="#FF7A5C"/><path d="M14 35c5-3 13-3 17-1" stroke="#FFD9C9" stroke-width="2.5" stroke-linecap="round" fill="none"/><path d="M27 6l12 5-5 15-13-5z" fill="#F4EFE6"/><path d="M25 12l11 4-3 9-12-4z" fill="#FF9E57"/></svg>`,
  mail: `<svg ${S}><rect x="5" y="12" width="33" height="25" rx="4" fill="#F4EFE6"/><path d="M6 15l15.500 12L37 15" stroke="#1f7d5c" stroke-width="3" fill="none" stroke-linejoin="round"/><circle cx="37" cy="13" r="8.500" fill="#FF5A6A"/><path d="M37 9v5M37 17v.4" stroke="#fff" stroke-width="2.600" stroke-linecap="round"/></svg>`,
  badge: `<svg ${S}><path d="M17 4h14l-4 11h-6z" fill="#FF7C86"/><rect x="9" y="14" width="30" height="29" rx="5" fill="#F4EFE6"/><path d="M9 19a5 5 0 0 1 5-5h20a5 5 0 0 1 5 5v3H9z" fill="#1f9d6c"/><path d="M17 32l5 5 9-10" stroke="#1f9d6c" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  controle: `<svg ${S}><path d="M17 15h14v6H17z" fill="#FF8A1C"/><path d="M24 4v6M10 8l4 4M38 8l-4 4" stroke="#FFC46B" stroke-width="3" stroke-linecap="round"/><path d="M5 35c0-5 3-7 7-8l5-6h15l6 6c4 1 6 3 6 8v3H5z" fill="#F4EFE6"/><path d="M5 32h39" stroke="#1f7d5c" stroke-width="4"/><circle cx="14" cy="38" r="5" fill="#16191a"/><circle cx="35" cy="38" r="5" fill="#16191a"/></svg>`,
  reunion: `<svg ${S}><rect x="6" y="9" width="36" height="33" rx="5" fill="#F4EFE6"/><path d="M6 14a5 5 0 0 1 5-5h26a5 5 0 0 1 5 5v5H6z" fill="#FF7C86"/><path d="M15 5v8M33 5v8" stroke="#16191a" stroke-width="3.500" stroke-linecap="round"/><path d="M24 24v7l5 3" stroke="#16191a" stroke-width="3.500" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
};
const MAILS = [['Service café', 'RE: RE: RE: Qui a fini le café ?'], ['Étage 3', 'URGENT : il y a une odeur dans le frigo'], ['Agenda', 'Invitation : point sur le prochain point'], ['Réponse à tous', 'Merci de me retirer de cette liste'], ['Réponse à tous', 'Moi aussi, merci'], ['Parking', 'Rappel n° 4 : badge à renouveler'], ['Comité des fêtes', 'Sondage : galette ou galette ?'], ['Informatique', 'Votre boîte mail est presque pleine'], ['Absence', 'Je suis absent jusqu’à une date inconnue']];
const SPOTS = [[6, 20], [52, 14], [27, 36], [60, 46], [8, 58], [36, 62], [30, 12], [64, 28], [14, 40]];
const CSS = `<style>
  .dh-it { position: absolute; right: 200px; bottom: 16px; width: 92px; height: 104px; padding: 8px 6px 6px; display: none; flex-direction: column; align-items: center; justify-content: space-between; color: #F4EFE6; font: 700 11px/1.15 var(--font, sans-serif); text-align: center; pointer-events: auto; cursor: pointer; touch-action: none; user-select: none; -webkit-user-select: none; transition: border-color .15s; }
  .dh-it.show { display: flex; } .dh-it svg { width: 50px; height: 50px; } .dh-it kbd { font: 700 10px var(--mono, monospace); letter-spacing: .1em; color: #16191a; background: #F5CF4A; border-radius: 5px; padding: 2px 7px; } .dh-it.vide svg { opacity: .22; filter: grayscale(1); } .dh-it.vide kbd, .dh-it.tire kbd { visibility: hidden; } .dh-it.pret { border-color: #F5CF4A; box-shadow: 0 0 0 2px rgba(245, 207, 74, .35); }
  .dh-it.pop svg { animation: dhItem .3s cubic-bezier(.2, .9, .25, 1.5); } @keyframes dhItem { from { transform: scale(.4); } }
  .dh.touch .dh-it { bottom: 96px; right: 12px; } .lefty .dh.touch .dh-it { right: auto; left: 12px; } .dh.touch .dh-it kbd { display: none; } .dh.touch.pomelos .dh-speedo { bottom: 206px; }
  .dh.compact .dh-it { width: 62px; height: 62px; right: 104px; bottom: 8px; padding: 4px; } .dh.compact .dh-it svg { width: 42px; height: 42px; } .dh.compact .dh-it span { display: none; } .dh.compact .dh-it kbd { font-size: 8px; padding: 1px 5px; }
  .dh.compact.touch .dh-it { right: 8px; bottom: 66px; } .lefty .dh.compact.touch .dh-it { right: auto; left: 8px; } .dh.compact.touch.pomelos .dh-speedo { bottom: 130px; }
  .dh-mails { position: absolute; inset: 0; overflow: hidden; opacity: 0; visibility: hidden; transition: opacity .2s, visibility .2s; } .dh-mails.on { opacity: 1; visibility: visible; } .dh-mails div { position: absolute; width: 34%; min-width: 128px; padding: 9px 12px 11px; border-radius: 10px; background: #F7F3EA; color: #16191a; border-left: 5px solid #1f9d6c; box-shadow: 0 10px 30px rgba(0, 0, 0, .4); font: 600 13px/1.3 var(--font, sans-serif); } .dh-mails div:nth-child(3n) { border-color: #FF7C86; } .dh-mails div:nth-child(3n + 1) { border-color: #F5CF4A; } .dh-mails small { display: block; font-size: 10px; color: #5b665f; margin-bottom: 2px; }
  .dh-mails.on div { animation: dhMail .28s cubic-bezier(.2, .9, .25, 1.3) both; } @keyframes dhMail { from { opacity: 0; transform: scale(.7) translateY(14px); } } .dh.compact .dh-mails div { font-size: 10.5px; padding: 6px 8px; min-width: 104px; } .dh.compact .dh-mails small { font-size: 8.5px; }
  .dh-meet { position: absolute; inset: 0; opacity: 0; transition: opacity .3s; box-shadow: inset 0 0 120px 30px rgba(255, 124, 134, .55); } .dh-meet.on { opacity: 1; }
  .dh.survol .dh-it, .dh.tv .dh-it { display: none; }
  @media (prefers-reduced-motion: reduce) { .dh-it.pop svg, .dh-mails.on div { animation: none; } }
</style>`;
// onUse : lancer l'objet (clic, ou bouton au doigt)
export function createItemHud(hud, { touch, onUse }) {
  hud.classList.add('pomelos'); const wrap = document.createElement('div'); wrap.style.cssText = 'position:absolute;inset:0;pointer-events:none'; wrap.innerHTML = `${CSS}<div class="dh-meet" aria-hidden="true"></div><div class="dh-mails" aria-hidden="true"></div><div class="dh-it dh-box vide" role="button" tabindex="-1" aria-label="Aucun objet"><i style="display:contents"></i><span></span><kbd>E</kbd></div>`;
  hud.insertBefore(wrap, hud.querySelector('.dh-center')); const [, meet, mails, slot] = wrap.children, pic = slot.children[0], name = slot.children[1]; let sig = null, roll = 0, rk = 0;
  slot.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); onUse(); });
  const put = (k) => { pic.innerHTML = ICONS[k]; };
  return {
    // h : { k, on } ou null ; on : le tirage est fini
    draw(dt, show, h) {
      slot.classList.toggle('show', show); const s = h ? h.k + h.on : '';
      if (h && !h.on && (roll -= dt) <= 0) { roll = 0.085; put(KINDS[rk++ % KINDS.length]); }
      if (s === sig) return; sig = s; slot.className = `dh-it dh-box${show ? ' show' : ''}${!h ? ' vide' : h.on ? ' pret pop' : ' tire'}`; if (!h || h.on) put(h ? h.k : 'peau'); name.textContent = !h ? 'Aucun objet' : h.on ? ITEMS[h.k].name : 'Tirage…'; slot.setAttribute('aria-label', h?.on ? `Lancer : ${ITEMS[h.k].name}` : 'Aucun objet');
    },
    mail(on) { if (on && !mails.classList.contains('on')) { const off = Math.floor(Math.random() * MAILS.length), n = hud.classList.contains('compact') ? 6 : 8; mails.innerHTML = SPOTS.slice(0, n).map(([x, y], i) => { const [a, b] = MAILS[(i + off) % MAILS.length]; return `<div style="left:${x}%;top:${y}%;animation-delay:${i * 70}ms"><small>${a}</small>${b}</div>`; }).join(''); } mails.classList.toggle('on', on); },
    meet(on) { meet.classList.toggle('on', on); },
    get touch() { return touch.on; },
  };
}
