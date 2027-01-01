// ═══════════════════════════════════════════════════════════
// MOTEUR DE LA CARRIÈRE — porté de « Évaluation annuelle — POMEL »
// Changements S4 : hasard piloté par une graine (la même pour tout le
// monde le jour même), score compétitif, choix enregistrés pour les
// statistiques de l'étage, rendu dans la DA Agrume.
// ═══════════════════════════════════════════════════════════
import { BOITE, SALLES, SERVICES, ORDRE_DIFFICULTE, CREATION, EVENEMENTS, BADGES, MUSEE, FINS } from './data.js';
import { NOUVEAU_DES, LEGENDES, SEUIL_LEGENDE, LEGENDES_ANCIENNES } from './lore.js';
import { VARIE_DES, THEMES, ecart, parTheme, SUITES } from './varie.js';
import { seeded } from '../../api/rules.js';
import { esc } from '../../lib/dom.js';

export { BADGES, FINS, SERVICES, LEGENDES };

// Lore du TCG (événements, légendes) : tout de suite en mode libre, à date fixe en classée
const des = (seed, date) => { const m = /^carriere\|(\d{4}-\d\d-\d\d)/.exec(seed); return !m || m[1] >= date; };
export const estNouveau = (seed) => des(seed, NOUVEAU_DES);

const NOMS_STATS = { technique: 'Technique', reseau: 'Réseau', credibilite: 'Crédibilité', mental: 'Mental', assiduite: 'Assiduité' };
const MAXI = 10, MAX_CHOIX = 4, REPOS = 7, NB_STATS = 5, MOIS_MAX = 24;
const REGLAGES = { production: { seuilLicenciement: 1, convocation: 0.09, essai: 4 } }; // Production moins brutale (30 déc.)
const PLAFOND_FORCE = { prod_convocation: 3, dossier_direction: 2 };
// Multiplicateurs resserrés (30 déc.) : à jeu égal les services se valent ; la Production, plus dure, paie environ 5 % de mieux que le meilleur des autres quand on la réussit.
const MULT_ANCIEN = { ACCESSIBLE: 1, STANDARD: 1.1, EXIGEANT: 1.2, DIFFICILE: 1.35, HARDCORE: 1.5, 'LÉGENDAIRE': 1.7 };
const MULT = { ACCESSIBLE: 1.1, STANDARD: 1.13, EXIGEANT: 1.15, DIFFICILE: 1.18, HARDCORE: 1.34, 'LÉGENDAIRE': 1.45 };
const multDe = (difficulte, nouveau) => (nouveau ? MULT : MULT_ANCIEN)[difficulte] || 1;
const FIN_BONUS = { regne: 160, direction: 130, doyen: 110, survivant: 90, carriere: 70, demission: 35, rc: 45, legende: 115, ecarte: 25, revendicatif: 5, burnout: 0, licencie: 0, absences: 0 };
const GOOD_FINS = ['direction', 'regne', 'doyen', 'survivant', 'carriere', 'demission', 'rc', 'legende'];

// Calcul du score compétitif (exporté pour l'afficher dans les règles)
export function scoreCarriere(S, nouveau = true) {
  const svc = SERVICES[S.service];
  const total = Object.values(S.stats).reduce((a, b) => a + b, 0);
  const note = Math.round((total / (NB_STATS * MAXI)) * 100);
  const annees = Math.max(0, Math.min(S.exercice, (svc.dureeMax || BOITE.dureeMax) + 1) - 1);
  const base = note * 2 + annees * 6 + S.poste * 25 + (FIN_BONUS[S.fin] ?? 0) + S.flags.filter((f) => BADGES[f]).length * 3;
  return { score: Math.round(base * multDe(svc.difficulte, nouveau)), note, annees };
}

// Dossier du jour (déc. 2026) : en carrière classée, les 4 choix de départ (service, domicile, tempérament,
// rapport au logiciel) sont tirés de la graine du jour. Tout le monde part avec les mêmes stats.
// Jamais un service verrouillé (Direction), et le domicile respecte le budget du service tiré.
export function dossierDuJour(seed) {
  const r = seeded(`${seed}|dossier`);
  const out = []; let salaire = 0;
  for (const q of CREATION) {
    const ok = q.options.map((o, i) => [o, i]).filter(([o]) => (q.cle === 'service' ? !SERVICES[o.valeur].verrou : !(o.coutMin && salaire < o.coutMin)));
    const [o, i] = ok[Math.floor(r() * ok.length)];
    if (q.cle === 'service') salaire = SERVICES[o.valeur].echelons[0].salaire;
    salaire += o.salaire || 0;
    out.push({ cle: q.cle, champ: q.champ, i, label: q.cle === 'service' ? SERVICES[o.valeur].nom : String(o.label).split(' — ')[0], note: q.cle === 'service' ? `${SERVICES[o.valeur].difficulte} · score ×${multDe(SERVICES[o.valeur].difficulte, estNouveau(seed))}` : (String(o.label).split(' — ')[1] || '') });
  }
  return out;
}

export function createCarriere(root, { seed, pseudo, ranked, registry = {}, onEnd, stats = null, preset = null }) {
  const R = (tag) => seeded(`${seed}|${tag}`), nouveau = estNouveau(seed), varie = des(seed, VARIE_DES);
  let S = nouvelEtat(), etapeCreation = 0, verrou = false, deltas = {};
  const choices = [];

  function nouvelEtat() {
    return {
      nom: pseudo, service: 'production', logement: '', temperament: '', popodoc: '', age: BOITE.ageDepart, exercice: 1, poste: 0, salaire: 0,
      stats: { technique: 3, reseau: 3, credibilite: 4, mental: 7, assiduite: 7 }, rerFacteur: 1, flags: [], utilises: [], notes: [], fin: null,
      relations: Object.fromEntries(Object.keys(SERVICES).map((k) => [k, 0])), cible: null, relNotes: [], fiche: 0, journal: [], pertes: {}, retards: 0, derniers: {}, sup: 0,
      mois: 0, graines: [], recoltes: [], salle: null, matricule: BOITE.matricule + '-' + String(1000 + Math.floor(R('mat')() * 9000)),
    };
  }
  const svc = () => (nouveau && REGLAGES[S.service] ? { ...SERVICES[S.service], ...REGLAGES[S.service] } : SERVICES[S.service]);
  const echelons = () => svc().echelons;
  const posteAct = () => echelons()[Math.min(S.poste, echelons().length - 1)];
  const borne = (v) => Math.max(0, Math.min(MAXI, v));
  const scoreTotal = () => Object.keys(NOMS_STATS).reduce((a, k) => a + S.stats[k], 0);
  const SERVICES_OP = Object.keys(SERVICES).filter((k) => k !== 'direction');
  const autresServices = () => SERVICES_OP.filter((k) => k !== S.service);
  const dureeService = () => svc().dureeMax || BOITE.dureeMax;
  const relTotal = () => autresServices().reduce((a, k) => a + S.relations[k], 0);
  const rnd = (tag) => R(`${tag}|${S.exercice}`)();

  function varianteDe(c) {
    if (!c.variantes) return null;
    for (const v of c.variantes) {
      let ok = true;
      for (const k in v.min || {}) if (S.stats[k] < v.min[k]) ok = false;
      for (const k in v.max || {}) if (S.stats[k] > v.max[k]) ok = false;
      if (v.salaireMin && S.salaire < v.salaireMin) ok = false;
      if (v.ficheMin && S.fiche < v.ficheMin) ok = false;
      if (ok) return v;
    }
    return null;
  }
  function appliquerRelations(c) {
    S.relNotes = [];
    const bouge = (k, d) => {
      if (k === S.service || !SERVICES[k] || !d) return;
      const av = S.relations[k];
      S.relations[k] = Math.max(-3, Math.min(3, av + d));
      const vrai = S.relations[k] - av;
      if (vrai) S.relNotes.push(SERVICES[k].nom + ' ' + (vrai > 0 ? '+' : '') + vrai);
    };
    if (c.fiche) S.fiche = Math.min(5, S.fiche + c.fiche);
    if (c.ficheDelta) S.fiche = Math.max(0, S.fiche + c.ficheDelta);
    if (c.rel) for (const k in c.rel) bouge(k, c.rel[k]);
    if (c.relTous) autresServices().forEach((k) => bouge(k, c.relTous));
    if (c.relCible && S.cible) bouge(S.cible, c.relCible);
  }
  const nbLegendes = () => S.flags.filter((f) => LEGENDES[f]).length;
  function appliquer(eff, sal) {
    if (eff && typeof eff === 'object' && eff.mois) S.mois = Math.max(0, Math.min(MOIS_MAX, S.mois + eff.mois));
    if (eff) for (const k in eff) {
      if (!(k in S.stats)) continue;
      const avant = S.stats[k];
      S.stats[k] = borne(avant + eff[k]);
      const d = S.stats[k] - avant;
      if (d !== 0) deltas[k] = (deltas[k] || 0) + d;
      if (d < 0) S.pertes[k] = (S.pertes[k] || 0) + -d;
    }
    if (sal) S.salaire = Math.max(0, S.salaire + sal);
  }

  // ── Rendu ──
  root.innerHTML = `<div class="cr-doc">
    <div class="row-between mono xsmall" style="letter-spacing:.12em"><span data-ref>NOUVEAU DOSSIER</span><span data-ex>${ranked ? 'CARRIÈRE DU JOUR · CLASSÉE' : 'MODE LIBRE'}</span></div>
    <h2 class="h1" data-title style="margin:18px 0 6px">Dossier<br><b>d’embauche</b></h2>
    <p class="mono xsmall" data-sub style="letter-spacing:.1em">${esc(BOITE.nom)} ${esc(BOITE.ville)} — RESSOURCES HUMAINES</p>
    <div data-etat style="margin-top:22px"></div>
    <div data-grille style="margin-top:14px"></div>
    <div data-corps class="stack" style="--gap:16px;margin-top:26px"></div>
  </div>`;
  const $ = (s) => root.querySelector(s);

  function rendreEtat() {
    $('[data-etat]').innerHTML = `<div class="cr-stats">
      <div class="cr-stat"><span class="mono xsmall">SERVICE</span><b>${esc(svc().nom)}</b></div>
      <div class="cr-stat"><span class="mono xsmall">POSTE</span><b class="small">${esc(posteAct().titre)}</b></div>
      <div class="cr-stat"><span class="mono xsmall">BRUT</span><b>${S.salaire} k€</b></div>
      <div class="cr-stat ${S.mois === 0 ? 'low' : ''}"><span class="mono xsmall">AVANCE</span><b>${S.mois} mois</b></div></div>`;
    $('[data-ref]').textContent = `DOSSIER ${S.matricule} · ${BOITE.nom}`;
    $('[data-ex]').textContent = `EXERCICE ${Math.min(S.exercice, dureeService())}/${dureeService()} · ${S.age} ANS${ranked ? ' · CLASSÉE' : ''}`;
  }
  function rendreGrille() {
    let h = '<div class="cr-stats">';
    for (const k in NOMS_STATS) {
      const v = S.stats[k], d = deltas[k] || 0;
      h += `<div class="cr-stat ${v <= 2 ? 'low' : ''}"><div class="row-between"><span class="mono xsmall">${NOMS_STATS[k].toUpperCase()}</span><span class="delta ${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${d ? (d > 0 ? '+' : '') + d : ''}</span></div>
        <b style="font-size:22px">${v}<span style="opacity:.4;font-weight:300">/10</span></b><div class="bar"><i style="width:${v * 10}%"></i></div></div>`;
    }
    h += '</div><div class="cr-relations" style="margin-top:12px">';
    const rel = autresServices().map((k) => { const v = S.relations[k]; return `<span style="${v >= 2 ? 'background:rgba(46,138,74,.15)' : v <= -2 ? 'background:rgba(194,51,71,.15)' : ''}">${esc(SERVICES[k].nom)} ${v > 0 ? '+' + v : v}</span>`; }).join('');
    const j = svc().jauge;
    const pts = Array.from({ length: 5 }, (_, i) => (i < S.fiche ? '●' : '○')).join('');
    const etat = j ? (S.fiche >= 4 ? j.haut : S.fiche >= 2 ? j.moyen : j.bas) : S.fiche >= 4 ? 'surveillé de près' : S.fiche >= 2 ? 'noté comme revendicatif' : 'rien à signaler';
    const alerte = j ? S.fiche <= 1 : S.fiche >= 4;
    h += `<span class="cr-key" style="${alerte ? 'background:rgba(194,51,71,.18);color:#C23347' : ''}">${esc(j ? j.nom : 'Dossier direction')} ${pts} · ${esc(etat)}</span>${rel}</div>`;
    $('[data-grille]').innerHTML = h;
  }

  function opt(label, i, { disabled = false, note = '', pct = null } = {}) {
    const parts = String(label).split(' — ');
    return `<button class="cr-opt" data-i="${i}" ${disabled ? 'disabled' : ''}>${parts.length > 1 ? `${esc(parts[0])}<span class="opt-note">${esc(parts[1])}</span>` : esc(label)}${note ? `<span class="opt-note">${esc(note)}</span>` : ''}${pct != null ? `<span class="opt-pct">${pct}</span>` : ''}</button>`;
  }
  function bloc(label, texte) {
    $('[data-corps]').insertAdjacentHTML('beforeend', `<div class="cr-retour"><span class="mono xsmall" style="display:block;font-style:normal;margin-bottom:4px">${esc(label.toUpperCase())}</span>${texte}</div>`);
  }
  function bouton(label, fn) {
    const b = document.createElement('button');
    b.className = 'btn btn-lg'; b.style.cssText = 'background:#0D1712;color:#F6EBD3;align-self:flex-start'; b.textContent = label;
    b.onclick = fn;
    $('[data-corps]').appendChild(b);
    b.focus({ preventScroll: true });
    b.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); // sur téléphone, la conséquence arrivait hors de l'écran
  }

  // ── Création ──
  function choisir(q, idx) {
    const o = q.options[idx];
    S[q.cle] = o.valeur !== undefined ? o.valeur : o.label;
    if (q.cle === 'service') S.salaire = echelons()[0].salaire;
    if (o.rer !== undefined) S.rerFacteur = o.rer;
    appliquer(o.eff, o.salaire || 0);
    choices.push({ ev: 'creation:' + q.cle, i: idx });
  }
  // Carrière classée : dossier imposé, le même pour tout le monde
  function ecranDossier() {
    preset.forEach((d, k) => choisir(CREATION[k], d.i));
    etapeCreation = CREATION.length;
    rendreEtat();
    $('[data-ref]').textContent = `DOSSIER ${S.matricule}`;
    $('[data-ex]').textContent = 'DOSSIER DU JOUR · CLASSÉE';
    $('[data-corps]').innerHTML = `<span class="mono xsmall">DOSSIER DU JOUR · LE MÊME POUR TOUT L’ÉTAGE</span><h3 class="h3"><b>Ton profil d’embauche</b></h3>
      <p class="lead" style="margin:0">Aujourd’hui, tout le monde entre avec ce dossier et les mêmes stats. Seuls tes choix pendant la carrière feront la différence.</p>
      <div class="cr-dossier">${preset.map((d) => `<div class="cr-motif"><span class="t">${esc(d.champ)}</span><div><b>${esc(d.label)}</b>${d.note ? `<br><span class="mono xsmall">${esc(d.note)}</span>` : ''}</div></div>`).join('')}</div>`;
    bouton('Commencer la carrière', () => demarrer());
  }
  function ecranCreation() {
    if (preset && etapeCreation === 0) return ecranDossier();
    if (etapeCreation >= CREATION.length) return demarrer();
    const q = CREATION[etapeCreation];
    $('[data-ref]').textContent = `DOSSIER ${S.matricule}`;
    $('[data-ex]').textContent = `ÉTAPE ${etapeCreation + 1}/${CREATION.length}${ranked ? ' · CLASSÉE' : ''}`;
    const opts = q.options.map((o, i) => {
      if (q.cle === 'service') {
        const s = SERVICES[o.valeur];
        const locked = s.verrou && !(registry.debloques || []).includes(o.valeur);
        return opt(`${s.nom} · ${s.difficulte}`, i, { disabled: locked, note: locked ? `Verrouillé — ${s.verrou}` : `${s.resume} Entrée ${s.echelons[0].salaire} k€ · ${s.echelons.length} échelon${s.echelons.length > 1 ? 's' : ''} · score ×${multDe(s.difficulte, nouveau)}` });
      }
      const trop = o.coutMin && S.salaire < o.coutMin;
      return opt(o.label, i, { disabled: trop, note: trop ? `Hors budget à ${S.salaire} k€ — il en faudrait ${o.coutMin}` : '' });
    }).join('');
    $('[data-corps]').innerHTML = `<span class="mono xsmall">ÉTAPE ${etapeCreation + 1} SUR ${CREATION.length}</span><h3 class="h3"><b>${esc(q.champ)}</b></h3><div class="cr-opts">${opts}</div>`;
    verrou = false;
    $('[data-corps]').querySelectorAll('.cr-opt').forEach((b) => (b.onclick = () => {
      if (verrou) return; verrou = true;
      choisir(q, +b.dataset.i);
      b.classList.add('chosen');
      etapeCreation++;
      setTimeout(ecranCreation, 230);
    }));
  }
  function demarrer() {
    S.salaire = echelons()[0].salaire;
    deltas = {};
    $('[data-title]').innerHTML = 'Évaluation<br><b>annuelle</b>';
    $('[data-sub]').textContent = `SUIVI INDIVIDUEL DE CARRIÈRE — ${svc().nom.toUpperCase()}`;
    tourSuivant();
  }

  // ── Boucle ──
  const dejaVu = (id) => S.utilises.filter((x) => x === id).length;
  const forcable = (id) => dejaVu(id) < (PLAFOND_FORCE[id] || 1) && (S.derniers[id] === undefined || S.exercice - S.derniers[id] >= REPOS);
  // Une suite (convocations) : la prochaine pas encore vue, après REPOS exercices de calme
  const suivante = (id) => {
    if (!varie) return forcable(id) ? id : null;
    const vus = SUITES[id].map((x) => S.derniers[x]).filter((x) => x !== undefined);
    return vus.length && S.exercice - Math.max(...vus) < REPOS ? null : SUITES[id].find((x) => !dejaVu(x)) || null;
  };
  // Jamais deux fois la même situation, et les thèmes sont espacés ; on ne relâche une règle que s'il ne reste rien d'autre
  function varier(pool) {
    const vu = {}, nb = {};
    S.utilises.forEach((id, k) => (THEMES[id] || []).forEach((t) => { vu[t] = k + 1; nb[t] = (nb[t] || 0) + 1; }));
    const neufs = pool.filter((e) => !dejaVu(e.id)), tour = S.utilises.length + 1, ok = (f) => neufs.filter((e) => (THEMES[e.id] || []).every(f));
    return [ok((t) => !nb[t] || (nb[t] < parTheme(t) && tour - vu[t] >= ecart(t))), ok((t) => !nb[t] || tour - vu[t] >= 2), neufs].find((l) => l.length) || pool;
  }
  const parId = (id) => EVENEMENTS.find((e) => e.id === id) || null;
  function evenementsDispos() {
    return EVENEMENTS.filter((e) => {
      const n = S.utilises.filter((x) => x === e.id).length;
      if (n >= (e.uniq === false ? 2 : 1)) return false;
      if (e.service && !e.service.includes(S.service)) return false;
      if (e.graine) return false;
      if ((e.v2 && !nouveau) || (e.v3 && !varie) || e.suite) return false;
      if (svc().exclusif && !e.service) return false;
      if (e.hors && e.hors.includes(S.service)) return false;
      const vu = S.derniers[e.id];
      if (vu !== undefined && S.exercice - vu < REPOS) return false;
      if (e.cond && !e.cond(S)) return false;
      return true;
    });
  }
  function graineMure() {
    if (varie) S.graines = S.graines.filter((g) => !dejaVu(g.id)); // deux choix peuvent planter la même conséquence
    const i = S.graines.findIndex((g) => g.ex <= S.exercice);
    if (i < 0) return null;
    const g = S.graines.splice(i, 1)[0];
    const ev = parId(g.id);
    if (!ev) return null;
    S.recoltes.push({ id: g.id, cause: g.cause, plante: g.plante, ex: S.exercice });
    return ev;
  }
  function evenementForce() {
    const c = svc();
    const mure = graineMure();
    if (mure) return mure;
    if (c.forces && c.forces[S.exercice] && !dejaVu(c.forces[S.exercice])) return parId(c.forces[S.exercice]);
    if (c.convocation && S.exercice > 1 && suivante('prod_convocation')) {
      const taux = c.convocation + (S.flags.includes('accroche') ? 0.14 : 0);
      if (rnd('convoc') < taux) return parId(suivante('prod_convocation'));
    }
    const pretexte = S.stats.assiduite <= 4 ? 1 : 0;
    if (!c.patron && S.fiche + pretexte >= 3 && S.exercice > 3 && suivante('dossier_direction') && rnd('dossier') < 0.12 * (S.fiche + pretexte)) return parId(suivante('dossier_direction'));
    return null;
  }
  function choixAffiches(ev) {
    const tous = ev.choix.map((c, i) => ({ c, i }));
    if (tous.length <= MAX_CHOIX) return tous;
    const r = R(`choix|${ev.id}|${S.exercice}`);
    const fixes = tous.filter((x) => x.c.toujours);
    const reste = tous.filter((x) => !x.c.toujours);
    for (let k = reste.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [reste[k], reste[j]] = [reste[j], reste[k]]; }
    return fixes.concat(reste).slice(0, MAX_CHOIX).sort((a, b) => a.i - b.i);
  }
  function preparerCible(ev) {
    const r = R(`cible|${ev.id}|${S.exercice}`);
    S.salle = SALLES[Math.floor(r() * SALLES.length)];
    S.cible = null;
    if (!ev.cible) return;
    let pool = autresServices();
    if (ev.id === 'friction') pool = pool.filter((k) => S.relations[k] <= -2);
    if (!pool.length) pool = autresServices();
    S.cible = pool[Math.floor(r() * pool.length)];
  }
  function texteCible(t) {
    let s = String(t);
    if (S.cible) s = s.replace(/\{cible\}/g, SERVICES[S.cible].nom);
    if (S.salle) s = s.replace(/\{salle\}/g, S.salle);
    return s;
  }
  function tirerEvenement() {
    const force = evenementForce();
    if (force) return force;
    const pool = varie ? varier(evenementsDispos()) : evenementsDispos();
    if (!pool.length) return null;
    const pondere = [];
    pool.forEach((e) => { const p = e.service ? 3 : 2; for (let i = 0; i < p; i++) pondere.push(e); });
    return pondere[Math.floor(rnd('event') * pondere.length)];
  }
  function passifsDuTour() {
    S.notes = [];
    if (S.exercice === 1) return;
    if (S.exercice % 2 === 0 && S.stats.mental < MAXI) { appliquer({ mental: 1 }); S.notes.push('congés pris'); }
    (svc().passifs || []).forEach((p) => { if (p.cycle && S.exercice % p.cycle !== 0) return; appliquer(p.eff); });
    if (S.rerFacteur > 0 && rnd('rer') < 0.22 * S.rerFacteur) { appliquer({ assiduite: -1 }); S.retards++; S.notes.push('retards RER C'); }
    else if (S.rerFacteur === 0 && S.stats.assiduite < MAXI && S.exercice % 3 === 0) appliquer({ assiduite: 1 });
    const marge = S.salaire - 26, avant = S.mois;
    if (marge >= 22) S.mois += 3; else if (marge >= 12) S.mois += 2; else if (marge >= 4) S.mois += 1; else if (marge < 0) S.mois -= 1;
    S.mois = Math.max(0, Math.min(MOIS_MAX, S.mois));
    if (S.mois > avant) S.notes.push(`+${S.mois - avant} mois d’avance`); else if (S.mois < avant) S.notes.push('tu entames tes réserves');
    if (S.salaire < 27 && S.exercice % 2 === 0) { appliquer({ mental: -1 }); S.notes.push('fins de mois serrées'); }
    if (S.mois === 0 && S.exercice > 3 && S.exercice % 2 === 0) { appliquer({ mental: -1 }); S.notes.push('aucune marge de manœuvre'); }
    else if (S.mois >= 12 && S.exercice % 3 === 0) { appliquer({ mental: 1 }); S.notes.push('tu pourrais partir quand tu veux'); }
    if (S.exercice % 3 === 0) { const r = relTotal(); if (r >= 5) { appliquer({ credibilite: 1 }); S.notes.push('bien vu ailleurs'); } else if (r <= -5) { appliquer({ credibilite: -1 }); S.notes.push('grillé ailleurs'); } }
    if (S.stats.assiduite <= 3 && S.exercice % 3 === 0) { appliquer({ assiduite: 1, mental: -1 }); S.notes.push('recadrage horaires'); }
  }
  function finAutomatique() {
    const seuilCred = svc().seuilLicenciement || 0;
    const essai = svc().essai === undefined ? 4 : svc().essai;
    if (S.exercice < essai) {
      if (S.stats.mental <= 0) S.stats.mental = 1;
      if (S.stats.credibilite <= seuilCred) S.stats.credibilite = seuilCred + 1;
      if (S.stats.assiduite <= 0) S.stats.assiduite = 1;
      return false;
    }
    let f = null;
    if (svc().patron) {
      if (S.stats.mental <= 0) f = 'burnout';
      else if (S.fiche <= 1 && S.exercice >= 9 && rnd('ecart') < 0.11) f = svc().finEcart || 'ecarte';
    } else {
      if (S.fiche >= 5 && rnd('revendic') < 0.3) f = 'revendicatif';
      else if (S.fiche >= 4 && (S.stats.credibilite <= 4 || S.stats.assiduite <= 2)) f = 'revendicatif';
      else if (S.stats.mental <= 0) f = 'burnout';
      else if (S.stats.assiduite <= 0) f = 'absences';
      else if (S.stats.credibilite <= seuilCred) f = 'licencie';
    }
    if (!f) return false;
    S.fin = f;
    return true;
  }
  function tourSuivant() {
    if (S.fin) return ecranFin();
    if (S.exercice > dureeService()) {
      S.fin = svc().patron ? 'regne' : svc().finPlafond ? svc().finPlafond : S.poste >= echelons().length - 1 && scoreTotal() >= 44 && S.fiche <= 1 ? 'direction' : 'carriere';
      if (nouveau && !svc().patron && S.fin !== 'direction' && nbLegendes() >= SEUIL_LEGENDE) S.fin = 'legende';
      return ecranFin();
    }
    deltas = {};
    passifsDuTour();
    if (finAutomatique()) return ecranFin();
    const ev = tirerEvenement();
    if (!ev) { S.fin = 'carriere'; return ecranFin(); }
    S.utilises.push(ev.id); S.derniers[ev.id] = S.exercice;
    preparerCible(ev);
    root.classList.add('cr-play');
    rendreEtat(); rendreGrille();
    const evStats = stats?.events?.[ev.id];
    const evTotal = evStats ? Object.values(evStats).reduce((a, b) => a + b, 0) : 0;
    const opts = choixAffiches(ev).map(({ c, i }) => {
      const cher = c.coutMin && S.salaire < c.coutMin, court = c.moisMin && S.mois < c.moisMin;
      return opt(texteCible(c.label), i, { disabled: cher || court, note: cher ? `Hors budget à ${S.salaire} k€` : court ? `Il te faudrait ${c.moisMin} mois d’avance, tu en as ${S.mois}` : '' });
    }).join('');
    $('[data-corps]').innerHTML = `<span class="mono xsmall">EXERCICE ${S.exercice} · ${S.age} ANS · ${esc(posteAct().titre.toUpperCase())}${S.notes.length ? ' · ' + esc(S.notes.join(' · ').toUpperCase()) : ''}</span>
      <h3 class="h2"><b>${esc(texteCible(ev.titre))}</b></h3><p class="lead">${esc(texteCible(ev.texte))}</p><div class="cr-opts">${opts}</div>`;
    verrou = false;
    $('[data-corps]').querySelectorAll('.cr-opt').forEach((b) => (b.onclick = () => { if (verrou) return; verrou = true; resoudre(ev, +b.dataset.i, b); }));
    root.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function resoudre(ev, i, btnEl) {
    const c = ev.choix[i];
    $('[data-corps]').querySelectorAll('.cr-opt').forEach((b) => (b.disabled = true));
    btnEl.classList.add('chosen');
    choices.push({ ev: ev.id, i });
    const v = varianteDe(c);
    if (c.sup) S.sup += c.sup;
    appliquer(c.eff, c.sal || 0);
    if (v && v.eff) appliquer(v.eff, v.sal || 0);
    if (c.sup && S.sup >= 15 && !S.flags.includes('heuressup')) S.flags.push('heuressup');
    appliquerRelations(c);
    S.journal.push({ ex: S.exercice, titre: texteCible(ev.titre), choix: texteCible(c.label), ev: ev.id, i });
    const leg = nouveau ? (LEGENDES[c.flag] ? c.flag : LEGENDES_ANCIENNES[ev.id]) : null, legNeuve = leg && !S.flags.includes(leg);
    if (c.flag && !S.flags.includes(c.flag)) S.flags.push(c.flag);
    if (leg && !S.flags.includes(leg)) S.flags.push(leg);
    if (c.graine) S.graines.push({ id: c.graine.id, ex: S.exercice + c.graine.dans, cause: texteCible(c.label), plante: S.exercice });
    rendreEtat(); rendreGrille();
    bloc('Conséquence', esc(texteCible((v && v.retour) || c.retour)));
    if (S.relNotes.length) bloc('Relations', esc(S.relNotes.join(' · ')));
    if (legNeuve) bloc('Légende croisée', `<b>${esc(LEGENDES[leg])}</b> · ${nbLegendes()} dans cette carrière${nbLegendes() === SEUIL_LEGENDE ? '. À force, on commence à parler de toi aussi.' : ''}`);
    if (c.mutation) return proposerMutation();
    if (c.fin) {
      let sauve = false;
      if (c.sauf) for (const k in c.sauf) if (S.stats[k] >= c.sauf[k]) sauve = true;
      if (!sauve) { S.fin = c.fin; return bouton('Voir la fiche de sortie', ecranFin); }
    }
    if (finAutomatique()) return bouton('Voir la fiche de sortie', ecranFin);
    if (verifierPromotion()) bloc('Évolution', `Tu passes <b>${esc(posteAct().titre)}</b>. Salaire porté à ${S.salaire} k€ brut.`);
    bouton('Exercice suivant', () => { S.exercice++; S.age++; tourSuivant(); });
  }
  function proposerMutation() {
    const autres = autresServices().filter((k) => S.relations[k] > -2);
    if (!autres.length) { bloc('Affectation', 'Aucun service ne veut de toi en interne. Les relations, ça se voit à ce moment-là.'); return bouton('Exercice suivant', () => { S.exercice++; S.age++; tourSuivant(); }); }
    const wrap = document.createElement('div');
    wrap.className = 'cr-opts';
    wrap.innerHTML = '<span class="mono xsmall">NOUVEAU SERVICE</span>' + autres.map((k) => `<button class="cr-opt" data-s="${k}">${esc(SERVICES[k].nom)}${S.relations[k] >= 2 ? ' — entrée à l’échelon supérieur' : ''}<span class="opt-note">${esc(SERVICES[k].resume)}</span></button>`).join('');
    $('[data-corps]').appendChild(wrap);
    wrap.querySelectorAll('.cr-opt').forEach((b) => (b.onclick = () => {
      wrap.querySelectorAll('.cr-opt').forEach((x) => (x.disabled = true));
      b.classList.add('chosen');
      const bienVu = S.relations[b.dataset.s] >= 2;
      S.service = b.dataset.s;
      S.poste = bienVu && echelons().length > 1 ? 1 : 0;
      S.salaire = Math.max(S.salaire, echelons()[0].salaire);
      if (!S.flags.includes('mutation')) S.flags.push('mutation');
      $('[data-sub]').textContent = `SUIVI INDIVIDUEL DE CARRIÈRE — ${svc().nom.toUpperCase()}`;
      rendreEtat();
      bloc('Affectation', `Tu es désormais au service <b>${esc(svc().nom)}</b>, poste de ${esc(posteAct().titre)}. L’ancienneté ne se transfère pas.`);
      bouton('Exercice suivant', () => { S.exercice++; S.age++; tourSuivant(); });
    }));
  }
  function verifierPromotion() {
    const suiv = echelons()[S.poste + 1];
    if (!suiv) return false;
    for (const k in suiv.min) if (S.stats[k] < suiv.min[k]) return false;
    if (scoreTotal() < suiv.seuil) return false;
    if (S.exercice < suiv.annees) return false;
    S.poste++; S.salaire = Math.max(S.salaire, suiv.salaire);
    return true;
  }
  function motifs() {
    const s = svc(), seuil = s.seuilLicenciement || 0, L = [];
    const cause = {
      burnout: () => `Mental tombé à 0 à l’exercice ${S.exercice}. Tu as perdu ${S.pertes.mental || 0} points de mental sur l’ensemble de la carrière et le service ${s.nom} en reprend chaque année.`,
      licencie: () => `Crédibilité descendue à ${S.stats.credibilite}. En ${s.nom}, le licenciement tombe à ${seuil}. Tu as perdu ${S.pertes.credibilite || 0} points de crédibilité en tout.`,
      absences: () => `Assiduité tombée à 0 après ${S.retards} années marquées par les retards du RER C. Aucun n’était de ton fait. Tous étaient dans ton dossier.`,
      ecarte: () => `Zèle exercé : ${S.fiche}/5. Tu n’as jamais assez surveillé, jamais assez convoqué. Aucune procédure ne sanctionne ça, tes pairs s’en sont chargés.`,
      regne: () => `${S.exercice - 1} exercices à la direction, zèle final ${S.fiche}/5.`,
      revendicatif: () => `Dossier direction à ${S.fiche}/5. Il ne contient aucun reproche sur ton travail : uniquement de la posture, du ton et de l’attitude générale.`,
      demission: () => `Départ à ton initiative, après ${S.exercice - 1} exercices.`,
      survivant: () => `Tu as tenu ${dureeService()} exercices en ${s.nom}, où l’ancienneté moyenne se compte en mois.`,
      doyen: () => `${S.exercice - 1} ans en ${s.nom}, où le précédent record était de cinq ans.`,
      rc: () => `Signature à l’amiable à l’exercice ${S.exercice}, avec ${S.mois} mois d’avance de côté.`,
      legende: () => `${nbLegendes()} légendes croisées en ${S.exercice - 1} exercices. Tu en es une.`,
      direction: () => `Haut de l’échelle atteint, dossier direction à ${S.fiche}/5. On ne promeut pas quelqu’un qu’on a fiché.`,
      carriere: () => `Carrière menée jusqu’au bout des ${dureeService()} exercices, sans rupture.`,
    };
    L.push(['Cause directe', (cause[S.fin] || cause.carriere)()]);
    L.push(['Trésorerie', S.mois === 0 ? 'Zéro mois d’avance. Tu n’as jamais eu les moyens de partir.' : `${S.mois} mois d’avance à la fin.`]);
    if (S.recoltes.length) L.push(['Ce que d’anciens choix ont fait remonter', S.recoltes.slice(-3).reverse().map((r) => `<b>Exercice ${r.ex} — semé à l’exercice ${r.plante}</b><br>${esc(r.cause)}`).join('<br><br>')]);
    if (S.sup > 0) L.push(['Heures supplémentaires', `${S.sup} heures hors de 9h15–12h30 et 14h–18h. Aucune déclarée, aucune payée.`]);
    const p = Object.entries(S.pertes).sort((a, b) => b[1] - a[1]);
    if (p.length) L.push(['Ce qui a le plus coûté', p.slice(0, 3).map(([k, v]) => `${NOMS_STATS[k].toLowerCase()} −${v}`).join(', ') + '.']);
    return L;
  }
  function ecranFin() {
    const f = FINS[S.fin] || FINS.carriere;
    const { score, note, annees } = scoreCarriere(S, nouveau);
    root.classList.remove('cr-play');
    root.scrollIntoView({ behavior: 'smooth', block: 'start' });
    rendreEtat(); rendreGrille();
    $('[data-title]').innerHTML = 'Fiche<br><b>de sortie</b>';
    const obtenus = S.flags.filter((x) => BADGES[x]);
    const good = GOOD_FINS.includes(S.fin);
    $('[data-corps]').innerHTML = `
      <div class="row" style="gap:24px;align-items:center"><span class="cr-stamp ${good ? 'good' : ''}">${esc(f.tampon)}</span><div class="stack" style="--gap:2px"><b style="font-size:22px">${esc(S.nom)}</b><span class="mono xsmall">${esc(posteAct().titre)} · ${esc(svc().nom)} · ${S.age} ANS</span></div></div>
      <p class="lead">${esc(f.texte)}</p>
      ${['burnout', 'licencie', 'absences'].includes(S.fin) ? `<div class="cr-retour"><span class="mono xsmall" style="display:block;font-style:normal">MUSÉE DE LA PROD B</span>Tu y laisses ${esc(MUSEE[Math.floor(R('musee')() * MUSEE.length)])}.</div>` : ''}
      <div class="cr-stats"><div class="cr-stat"><span class="mono xsmall">SCORE${ranked ? ' CLASSÉ' : ''}</span><b style="font-size:30px">${score}</b></div><div class="cr-stat"><span class="mono xsmall">NOTE</span><b style="font-size:30px">${note}</b></div><div class="cr-stat"><span class="mono xsmall">ANCIENNETÉ</span><b style="font-size:30px">${annees} ans</b></div><div class="cr-stat"><span class="mono xsmall">DERNIER BRUT</span><b style="font-size:30px">${S.salaire} k€</b></div></div>
      <span class="mono xsmall" style="margin-top:10px">RAPPORT DE FIN DE DOSSIER</span>
      <div>${motifs().map(([t, c]) => `<div class="cr-motif"><span class="t">${esc(t)}</span><div>${c}</div></div>`).join('')}</div>
      <span class="mono xsmall">PALMARÈS · ${obtenus.length} LIGNE${obtenus.length > 1 ? 'S' : ''}</span>
      <div class="cr-relations">${obtenus.map((b) => `<span>${esc(BADGES[b])}</span>`).join('') || '<span>Aucune ligne remarquable. Ça arrive.</span>'}</div>
      <div data-after class="stack" style="--gap:14px"></div>`;
    onEnd?.({
      result: { score, note, years: annees, fin: S.fin, fin_label: f.tampon, service: S.service, salary: S.salaire, poste: posteAct().titre },
      choices, journal: S.journal, flags: obtenus, el: $('[data-after]'), state: S,
    });
  }

  ecranCreation();
  return { get choices() { return choices; } };
}
