// Règles derrière un « ? » : le contenu passe d'abord, l'explication s'ouvre à la demande (sans JS : <details>)
export const helpBtn = (html, label = 'Comment ça marche') => `<details class="help"><summary class="btn btn-ghost btn-icon btn-sm" aria-label="${label}" title="${label}">?</summary><div class="help-pop card">${html}</div></details>`;
// En-tête court : titre, actions, « ? »
export const shortHead = ({ eyebrow, title, rules, actions = '' }) => `<div class="page-head short-head"><div class="stack" style="--gap:8px"><span class="eyebrow">${eyebrow}</span><h1 class="h2">${title}</h1></div><div class="row short-acts">${actions}${helpBtn(rules)}</div></div>`;
document.addEventListener('click', (e) => { document.querySelectorAll('details.help[open], details.gn-menu[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; }); });
