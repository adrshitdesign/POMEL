// ═══ Données de la Carrière (portées de « Évaluation annuelle — POMEL ») ═══
/* eslint-disable */
/* ═══════════════════════════════════════════════════════════════════
   ZONE À PERSONNALISER
   Tout le contenu du jeu est ici. Noms, services, événements, vannes.
   Ne rien modifier sous la ligne "MOTEUR".
   ═══════════════════════════════════════════════════════════════════ */

import { EVENEMENTS_LORE, BADGES_LORE, FINS_LORE } from './lore.js';
import { EVENEMENTS_VARIE } from './varie.js';

const BOITE = {
  nom: "POMEL",
  ville: "Versailles",
  logiciel: "POPOdoc",
  matricule: "PM",
  dureeMax: 22,
  ageDepart: 23
};

/* Les six services. Chacun a sa propre échelle, son propre salaire
   et un "passif" : ce que le service te coûte ou te rapporte chaque
   année, sans que tu aies rien fait. C'est ça qui les différencie.
   tous : appliqué chaque exercice
   cycle : appliqué un exercice sur N */
// Les trois salles de réunion du bureau.
const SALLES = ["Latte", "Expresso", "Cappuccino"];

const SERVICES = {
  production: {
    difficulte: "HARDCORE",
    nom: "Production",
    resume: "Tu sors les documents financiers que toute la boîte vend. Personne ne t'écoute, chaque coquille se voit, rien ne monte.",
    passifs: [ { cycle: 3, eff: { credibilite: -1 } } ],
    seuilLicenciement: 2,
    essai: 2,                 // protection minimale : la 1re année seulement
    convocation: 0.20,        // probabilité d'une convocation chaque exercice (montée si tu restes après 5 ans)
    finPlafond: "doyen",      // aller au bout en prod, personne ne l'a jamais fait
    forces: { 1: "prod_essai", 6: "prod_record" },
    echelons: [
      { titre: "Opérateur de production", seuil: 0,  annees: 0,  salaire: 23, min:{} },
      { titre: "Opérateur confirmé",      seuil: 24, annees: 3,  salaire: 26, min:{ technique:6, assiduite:7 } },
      { titre: "Référent de production",  seuil: 31, annees: 5,  salaire: 30, min:{ technique:8, credibilite:7 } },
      { titre: "Coordinateur de production", seuil: 38, annees: 11, salaire: 36, min:{ technique:9, credibilite:8, reseau:6 } }
    ]
  },
  projet: {
    difficulte: "DIFFICILE",
    nom: "Projet",
    resume: "Grosse équipe, grosses heures. Le lien social est obligatoire et il se facture.",
    passifs: [ { cycle: 3, eff: { mental: -1 } }, { cycle: 4, eff: { reseau: 1 } } ],
    seuilLicenciement: 0,
    echelons: [
      { titre: "Assistant chef de projet", seuil: 0,  annees: 0,  salaire: 29, min:{} },
      { titre: "Chef de projet junior",    seuil: 20, annees: 3,  salaire: 34, min:{ reseau:5 } },
      { titre: "Chef de projet",           seuil: 28, annees: 6,  salaire: 40, min:{ reseau:7, assiduite:5 } },
      { titre: "Chef de projet senior",    seuil: 35, annees: 11, salaire: 48, min:{ reseau:8, credibilite:6 } },
      { titre: "Directeur de projet",      seuil: 41, annees: 16, salaire: 58, min:{ reseau:9, credibilite:8, assiduite:6 } }
    ]
  },
  crea: {
    difficulte: "STANDARD",
    nom: "Créa",
    resume: "Discrets, sous-payés, arrangeants. Et il y a toujours pire à l'étage du dessous.",
    passifs: [ { cycle: 3, eff: { credibilite: -1 } } ],
    seuilLicenciement: 0,
    echelons: [
      { titre: "Exécutant PAO",         seuil: 0,  annees: 0,  salaire: 26, min:{} },
      { titre: "Graphiste",             seuil: 21, annees: 3,  salaire: 31, min:{ technique:6 } },
      { titre: "Graphiste senior",      seuil: 29, annees: 7,  salaire: 36, min:{ technique:8, assiduite:5 } },
      { titre: "Directeur artistique",  seuil: 36, annees: 12, salaire: 44, min:{ technique:8, credibilite:7, assiduite:6 } }
    ]
  },
  conformite: {
    difficulte: "DIFFICILE",
    nom: "Conformité",
    resume: "Trois personnes, quatre fois le travail, et une porte qui s'ouvre sans frapper.",
    passifs: [ { cycle: 3, eff: { mental: -1 } }, { cycle: 3, eff: { credibilite: 1 } } ],
    seuilLicenciement: 0,
    echelons: [
      { titre: "Chargé de conformité",      seuil: 0,  annees: 0,  salaire: 33, min:{} },
      { titre: "Responsable conformité",    seuil: 26, annees: 5,  salaire: 42, min:{ technique:7, mental:4, assiduite:6 } },
      { titre: "Référent conformité groupe",seuil: 37, annees: 11, salaire: 54, min:{ technique:8, credibilite:8 } }
    ]
  },
  sales: {
    difficulte: "EXIGEANT",
    nom: "Sales",
    resume: "Des objectifs fixés sans toi, tenables avec un produit que tu n'as pas.",
    passifs: [ { cycle: 3, eff: { credibilite: -1 } } ],
    seuilLicenciement: 0,
    echelons: [
      { titre: "Business developer",     seuil: 0,  annees: 0,  salaire: 28, min:{} },
      { titre: "Commercial",             seuil: 22, annees: 3,  salaire: 35, min:{ reseau:6 } },
      { titre: "Commercial senior",      seuil: 31, annees: 7,  salaire: 44, min:{ reseau:8, credibilite:6, assiduite:5 } },
      { titre: "Responsable de comptes",  seuil: 39, annees: 13, salaire: 56, min:{ reseau:9, credibilite:8 } }
    ]
  },
  direction: {
    difficulte: "LÉGENDAIRE",
    verrou: "Terminer une carrière par PASSÉ DIRECTION",
    nom: "Direction",
    resume: "Ton métier n'est plus de produire : c'est de surveiller ceux qui produisent.",
    passifs: [ { eff: { credibilite: 1 } }, { cycle: 2, eff: { reseau: -1 } }, { cycle: 3, eff: { mental: -1 } } ],
    seuilLicenciement: 0,
    patron: true,             // on ne se fait pas licencier par soi-même
    exclusif: true,           // aucune mission commune : le quotidien n'a rien à voir
    jauge: { nom: "Zèle exercé", bas: "jugé trop tendre", moyen: "dans la norme maison", haut: "redouté à tous les étages" },
    finEcart: "ecarte",       // c'est par les pairs qu'on tombe, pas par la procédure
    echelons: [
      { titre: "Directeur de service",  seuil: 0,  annees: 0,  salaire: 72, min:{} },
      { titre: "Membre du comité",      seuil: 34, annees: 5,  salaire: 88, min:{ credibilite: 8, reseau: 6 } },
      { titre: "Direction générale",    seuil: 42, annees: 12, salaire: 120, min:{ credibilite: 9, reseau: 8, mental: 5 } }
    ]
  },
  dev: {
    difficulte: "ACCESSIBLE",
    nom: "Dev & SSI",
    resume: "Meilleurs salaires de la boîte, bureau mitoyen de la direction, et la sécurité dans la même équipe.",
    passifs: [ { cycle: 2, eff: { mental: 1 } }, { cycle: 3, eff: { reseau: -1 } } ],
    seuilLicenciement: 0,
    echelons: [
      { titre: "Développeur junior", seuil: 0,  annees: 0,  salaire: 38, min:{} },
      { titre: "Développeur",        seuil: 23, annees: 3,  salaire: 45, min:{ technique:6 } },
      { titre: "Développeur senior", seuil: 32, annees: 7,  salaire: 54, min:{ technique:8, assiduite:5 } },
      { titre: "Lead développeur",   seuil: 40, annees: 12, salaire: 66, min:{ technique:9, reseau:6, assiduite:6 } }
    ]
  }
};

/* Création de personnage. La première question choisit le service :
   elle écrit dans la clé spéciale "service". */
// Du plus accessible au plus dur. Sert à trier l'écran d'embauche.
const ORDRE_DIFFICULTE = ["ACCESSIBLE","STANDARD","EXIGEANT","DIFFICILE","HARDCORE","LÉGENDAIRE"];

const CREATION = [
  {
    champ: "Service d'affectation",
    cle: "service",
    options: Object.keys(SERVICES)
      .sort((a,b) => ORDRE_DIFFICULTE.indexOf(SERVICES[a].difficulte)
                   - ORDRE_DIFFICULTE.indexOf(SERVICES[b].difficulte))
      .map(k => ({
        label: SERVICES[k].nom + " — " + SERVICES[k].resume,
        valeur: k, eff: {}
      }))
  },
  {
    champ: "Domicile",
    cle: "logement",
    options: [
      { label: "Paris, RER C direct — comme la moitié de la boîte", eff: { reseau: 3, mental: 1 }, rer: 1.0 },
      { label: "Grande couronne, deux correspondances", eff: { mental: -1, technique: 2, reseau: 1 }, rer: 1.2 },
      { label: "Versailles, à dix minutes à pied", eff: { assiduite: 3, mental: 1 }, rer: 0, salaire: -3, coutMin: 30 },
      { label: "Voiture, et la N12 tous les matins", eff: { assiduite: 2, mental: -1 }, rer: 0.3, salaire: -1, coutMin: 27 }
    ]
  },
  {
    champ: "Tempérament",
    cle: "temperament",
    options: [
      { label: "Tu dis ce que tu penses en réunion", eff: { credibilite: 3, reseau: -2, mental: 1 } },
      { label: "Tu dis oui et tu râles en salle de pause", eff: { reseau: 3, mental: -2 } },
      { label: "Tu documentes tout, par écrit, daté", eff: { technique: 2, credibilite: 2, reseau: -1 } },
      { label: "Tu es surtout là pour le CDI", eff: { mental: 4, credibilite: -2 } }
    ]
  },
  {
    champ: "Rapport à " + BOITE.logiciel,
    cle: "popodoc",
    options: [
      { label: "Tu l'as appris par cœur, raccourcis compris", eff: { technique: 4, mental: -1 } },
      { label: "Tu as ton fichier Excel parallèle", eff: { technique: 2, credibilite: -1, mental: 2 } },
      { label: "Tu remontes chaque bug au support", eff: { credibilite: 2, reseau: -1, technique: 1 } },
      { label: "Tu demandes à quelqu'un à chaque fois", eff: { reseau: 3, technique: -1 } }
    ]
  }
];

/* Les événements.
   service : liste des services concernés (absent = tous)
   cond    : condition d'apparition
   uniq    : false = peut ressortir (2 fois max)
   choix   : label, eff (deltas), sal (delta salaire), retour, flag,
             fin (termine la partie), mutation (change de service) */
const EVENEMENTS = [

  /* ─── COMMUNS ─────────────────────────────────────────────── */
  {
    id: "rer_interrompu", uniq: false,
    titre: "Trafic interrompu",
    texte: "Panneau d'affichage : « Trafic interrompu entre Invalides et Versailles-Château. Reprise estimée à 10h30. » Il est 8h20. La réunion est à 9h30.",
    choix: [
      { label: "Tu préviens et tu attends", eff: { assiduite: -1, credibilite: 1, mental: -1 },
        retour: "Tu arrives à 10h55. Le message avait été lu par tout le monde. Il est quand même noté quelque part que tu es arrivé à 10h55." },
      { label: "Bus de substitution et 40 min de marche", eff: { assiduite: 1, mental: -2 },
        retour: "9h12. Tu es le seul de l'équipe présent. Personne ne le relève, mais tu es là." },
      { label: "Demi-tour, télétravail improvisé", eff: { assiduite: -2, mental: 2, technique: 1 },
        retour: "Journée la plus productive du mois. Sur le compteur RH, journée la plus suspecte du mois." }
    ]
  },
  {
    id: "rer_quotidien", uniq: false, cond: s => s.exercice >= 3,
    titre: "Le point pendules",
    texte: "On te fait remarquer que tu arrives « souvent vers 9h20 ». Tu pars aussi souvent vers 19h30, mais ça, ça n'est pas mesuré.",
    choix: [
      { label: "Tu sors les captures d'écran du RER C", eff: { credibilite: 2, reseau: -1, assiduite: 1 },
        retour: "Argument imparable, mal reçu. « On ne demande pas d'excuses, on demande une solution. »", fiche: 1, flag: "captures" },
      { label: "Tu prends le train d'avant", eff: { assiduite: 3, mental: -3 },
        retour: "Lever 5h50. Tu es à l'heure tous les jours pendant deux ans. Tu ne dors plus correctement pendant deux ans." },
      { label: "Tu demandes des horaires décalés", eff: { credibilite: 1, reseau: 1, assiduite: 2, mental: 1 },
        retour: "Accordé oralement. Jamais écrit nulle part. Ça tient tant que la personne qui l'a accordé est là.", graine: { id: "g_oral", dans: 4 }, flag: "oral" }
    ]
  },
  {
    id: "popodoc_plante", uniq: false, hors: ["dev"],
    titre: BOITE.logiciel + " ne répond plus",
    texte: "Le logiciel maison plante en enregistrement. Deux heures de travail. Le message d'erreur est un code à six chiffres qui n'existe dans aucune documentation.",
    choix: [
      { label: "Tu refais tout de mémoire", sup: 2, eff: { technique: 2, mental: -2 },
        variantes: [
          { max: { technique: 3 }, eff: { mental: -2, credibilite: -1 },
            retour: "Tu y repasses tout l'après-midi et le résultat est moins bon que la version perdue. Tu ne sais pas encore travailler assez vite pour que ça n'ait pas d'importance." },
          { min: { technique: 8 }, eff: { mental: 2, technique: 1 },
            retour: "Refait en vingt minutes, en mieux. Tu es devenu bon parce que le logiciel est mauvais, et c'est le compliment le plus tordu de ta carrière." }
        ],
        retour: "Refait en cinquante minutes. Tu es devenu bon parce que le logiciel est mauvais. C'est un compliment étrange." },
      { label: "Tu ouvres un ticket détaillé", eff: { credibilite: 2, technique: 1, mental: -1 },
        retour: "Ticket #4412. Statut : « en cours d'analyse ». Il l'est toujours à ton départ.", flag: "ticket" },
      { label: "Tu contournes avec un fichier à toi", eff: { technique: 3, credibilite: -1, mental: 1 },
        retour: "Ton fichier devient l'outil officieux de trois personnes. Puis de neuf. Personne n'en parle en réunion.", graine: { id: "g_officiel", dans: 4 }, flag: "parallele" }
    ]
  },
  {
    id: "popodoc_maj", hors: ["dev"], cond: s => s.exercice >= 4,
    titre: "Mise à jour majeure",
    texte: BOITE.logiciel + " passe en nouvelle version. Les raccourcis changent. La formation dure une heure et quart, en visio, à 60 personnes.",
    choix: [
      { label: "Tu deviens la personne qu'on vient voir", eff: { technique: 3, reseau: 3, mental: -2 },
        retour: "Tu formes l'étage pendant six mois. Ça n'apparaît sur aucune fiche de poste et dans aucun entretien.", flag: "formateur" },
      { label: "Tu subis comme tout le monde", eff: { technique: 1, mental: -1 },
        retour: "Trois semaines de flottement, puis l'habitude revient. Comme aux deux versions précédentes." },
      { label: "Tu listes les régressions par écrit", eff: { credibilite: 3, reseau: -2, technique: 1 },
        retour: "Onze régressions documentées, quatre corrigées. Le document circule encore, sans ton nom dessus." }
    ]
  },
  {
    id: "entretien_annuel", cond: s => s.exercice >= 3, uniq: false,
    titre: "Entretien annuel",
    texte: "« Année très satisfaisante. » Puis : « Le contexte est compliqué. » Les deux phrases sont dans le même paragraphe.",
    choix: [
      { label: "Tu demandes un chiffre", eff: { credibilite: 2, reseau: -1 }, sal: 2,
        variantes: [
          { max: { credibilite: 4 }, eff: { mental: -2 }, sal: -2,
            retour: "On te répond que ce n'est pas le moment et qu'il faudra « consolider l'année ». Tu n'obtiens rien du tout et la conversation dure quatre minutes." },
          { min: { credibilite: 8 }, sal: 4, eff: { credibilite: 1 },
            retour: "Tu obtiens ce que tu demandais, presque sans discussion. Ce n'est pas ta demande qui a changé, c'est ce qu'il en coûterait de te perdre." }
        ],
        retour: "Tu obtiens un tiers de ce que tu demandais, versé en juillet. C'est plus que zéro." },
      { label: "Tu demandes un changement d'intitulé", eff: { credibilite: 2, reseau: 1 },
        retour: "Gratuit pour eux, utile pour toi. Ton profil en ligne prend dix ans d'un coup.", flag: "intitule" },
      { label: "Tu demandes une formation", eff: { technique: 4, mental: 1 },
        retour: "Accordée sans discuter. C'est toujours plus facile à débloquer qu'une augmentation." },
      { label: "Tu ne demandes rien", eff: { mental: -2, credibilite: -1 },
        retour: "« Super, on refait le point l'an prochain. » C'est noté dans le compte-rendu comme un accord." },
      { label: "Tu demandes des jours de télétravail en plus", eff: { mental: 3, assiduite: 2, reseau: -1 },
        retour: "Plus facile à accorder qu'un salaire, plus difficile à reprendre qu'une prime. C'est la demande la mieux rentabilisée de ta carrière.", flag: "negocieTT" },
      { label: "Tu demandes à changer de service", eff: { reseau: 2, credibilite: 1, mental: 1 },
        retour: "Noté, sans engagement. Mais la phrase est dans le compte-rendu, et le compte-rendu ressort à chaque poste qui s'ouvre." }
    ]
  },
  {
    id: "couloir_direction", uniq: false, hors: ["production"], cond: s => s.exercice >= 2,
    titre: "Croisement de couloir",
    texte: "Un membre de la direction te croise près de la machine à café. Il te demande où en est un dossier dont tu n'es pas responsable.",
    choix: [
      { label: "Tu réponds précisément quand même", eff: { credibilite: 3, reseau: -1, technique: 1 },
        retour: "Il repart satisfait. Ton responsable apprend deux jours plus tard que tu as répondu à sa place." },
      { label: "Tu renvoies vers la bonne personne", eff: { reseau: 2, credibilite: 1 },
        retour: "Réponse correcte, oubliée dans la journée. C'est exactement ce que tu voulais." },
      { label: "Tu improvises", eff: { reseau: 1, credibilite: -3 },
        retour: "Tu t'es trompé sur une date. Elle est reprise en comité de direction le lendemain matin.", flag: "impro" },
      { label: "Tu en profites pour poser ta propre question", eff: { credibilite: 3, reseau: 1, mental: 1 }, fiche: 1,
        retour: "Trente secondes dans un couloir valent trois mois de circuit hiérarchique. La réponse est vague mais elle existe, ce qui est déjà exceptionnel.", flag: "couloir" },
      { label: "Tu dis que tu vas te renseigner et tu reviens vers lui", eff: { credibilite: 4, technique: 1, mental: -1 },
        retour: "Tu reviens le lendemain avec une réponse exacte et sourcée. Il s'en souvient. C'est le genre de chose dont ils se souviennent." }
    ]
  },
  {
    id: "reorganisation", cond: s => s.exercice >= 7,
    titre: "Réorganisation",
    texte: "Le mot n'est pas dit, mais les entretiens se font service par service sur trois jours et personne ne déjeune ensemble cette semaine-là.",
    choix: [
      { label: "Tu te rends indispensable", eff: { technique: 3, reseau: 2, mental: -3 },
        retour: "Tu passes. Deux collègues non. L'ambiance ne redevient jamais exactement la même." },
      { label: "Tu demandes à partir avec un accord", eff: { mental: 1, credibilite: -1 },
        retour: "Refusé. On te garde. C'est présenté comme un compliment.", flag: "porte" },
      { label: "Tu réclames la mise en place d'un CSE", eff: { credibilite: 4, reseau: 2, mental: -2 },
        retour: "La boîte a dépassé le seuil légal depuis longtemps et il n'existe toujours aucune instance. Tu le demandes par écrit, avec l'article. On te répond que c'est « en réflexion ». La réflexion finit par s'afficher près de la machine à café, avec quatre annexes.", fiche: 2, graine: { id: "g_retrait", dans: 3 }, flag: "cse" }
    ]
  },
  {
    id: "mutation", cond: s => s.exercice >= (s.service === "production" ? 2 : 5) && s.stats.reseau >= (s.service === "production" ? 4 : 5) && !s.flags.includes("mutation"),
    titre: "Un poste se libère ailleurs",
    texte: "Un autre service cherche quelqu'un en interne. Ton responsable actuel n'est pas au courant. Pas encore.",
    choix: [
      { label: "Tu postules dans un autre service", eff: { reseau: 1, mental: -1 }, mutation: true,
        retour: "Mutation validée. Nouveau bureau, nouveau responsable, même badge et même RER.", flag: "mutation" },
      { label: "Tu utilises l'info pour renégocier ici", eff: { credibilite: 2, reseau: -1 }, sal: 4,
        retour: "Ils s'alignent à moitié pour te garder. On te regarde différemment, dans les deux sens du terme.", flag: "levier" },
      { label: "Tu restes, tu ne dis rien", eff: { mental: 1, technique: 1 },
        retour: "Le poste est pourvu en externe, moins bien, plus cher. Tu ne le dis à personne." }
    ]
  },
  {
    id: "demission", cond: s => s.exercice >= 8 && (s.stats.mental <= 4 || s.stats.reseau >= 8),
    titre: "La lettre",
    texte: "Elle est écrite depuis trois mois dans tes brouillons. Tu la relis un dimanche soir, comme d'habitude.",
    choix: [
      { label: "Tu l'envoies", moisMin: 2, eff: {}, fin: "demission",
        retour: "Envoyée un lundi 8h47. La réponse arrive en onze minutes. Il t'a fallu trois mois." },
      { label: "Tu la gardes encore un an", eff: { mental: -2, credibilite: 1 },
        retour: "Tu la relis en janvier. Puis en juin. Elle est toujours d'actualité, ce qui devrait t'alerter.", flag: "brouillon" },
      { label: "Tu la supprimes vraiment", eff: { mental: 3, reseau: 2 },
        retour: "Tu décides de faire avec. Ce n'est pas de la résignation, c'est un choix. Les deux se ressemblent de l'extérieur." }
    ]
  },
  {
    id: "nouveau_venu", cond: s => s.exercice >= 4,
    titre: "Le nouveau",
    texte: "Il arrive dans ton service. Il demande pourquoi on fait comme ça. Tu réalises que tu n'as pas la réponse.",
    choix: [
      { label: "Tu prends le temps de le former", eff: { credibilite: 2, reseau: 3, mental: -1 },
        retour: "Il devient très bon. Trois ans plus tard c'est lui qui te recommande ailleurs.", graine: { id: "g_recommande", dans: 7 }, flag: "mentor" },
      { label: "Tu cherches vraiment la réponse avec lui", eff: { technique: 3, credibilite: 2, mental: -1 },
        retour: "Vous découvrez qu'une étape du process ne sert plus depuis 2019. Elle est supprimée. Sept heures par mois récupérées.", flag: "process" },
      { label: "Tu réponds « c'est comme ça »", eff: { mental: 2, credibilite: -2 },
        retour: "Il arrête de poser des questions au bout de six semaines. Comme toi à l'époque." }
    ]
  },
  {
    id: "seminaire", uniq: false, cond: s => s.exercice >= 3,
    titre: "Séminaire annuel",
    texte: "Une journée hors les murs, ateliers le matin, « moment convivial » le soir. Retour en car, ou par tes propres moyens.",
    choix: [
      { label: "Tu joues le jeu jusqu'au bout", eff: { reseau: 4, mental: -2, assiduite: -1 },
        variantes: [
          { max: { mental: 3 }, eff: { mental: -2 },
            retour: "Tu tiens jusqu'au bout de la soirée sans être là une seule seconde. Personne ne s'en aperçoit, ce qui te renseigne sur la qualité de l'attention générale." }
        ],
        retour: "Tu finis dans la même équipe qu'un directeur au jeu de piste. C'est plus utile que douze mois de bons dossiers." },
      { label: "Tu fais les ateliers et tu rentres", eff: { mental: 2, reseau: -2 },
        retour: "Tu dors dans ton lit. On te le rappelle pendant quatre ans, sur le ton de la blague." },
      { label: "Tu ne viens pas", eff: { mental: 3, reseau: -4, credibilite: -1 },
        retour: "Une décision se prend ce soir-là. Tu l'apprends en octobre." },
      { label: "Tu proposes un atelier toi-même", eff: { credibilite: 3, reseau: 3, mental: -2 }, relTous: 1,
        retour: "Le tien est le seul de la journée qui produit une décision applicable. On te le redemande l'année suivante, sans décharge de travail." },
      { label: "Tu passes la journée avec un autre service", eff: { reseau: 2, technique: 2 }, relTous: 1,
        retour: "Tu apprends plus sur la boîte en une journée qu'en deux ans de réunions. C'était le but affiché du séminaire, et personne d'autre ne l'a fait." }
    ]
  },
  {
    id: "teletravail", cond: s => s.exercice >= 4, uniq: false,
    titre: "Accord télétravail",
    texte: "La direction revoit le nombre de jours à distance. La note tient en quatre lignes et ne dit pas si c'est plus ou moins qu'avant.",
    choix: [
      { label: "Tu négocies deux jours par écrit", eff: { mental: 3, assiduite: 3, reseau: -2 },
        retour: "Signé, daté. Le RER C perd tout pouvoir sur toi deux jours par semaine.", graine: { id: "g_tt_reprise", dans: 6 }, flag: "tt" },
      { label: "Tu restes sur site à fond", eff: { reseau: 3, mental: -2, credibilite: 1 },
        retour: "Tu es vu, donc tu existes. C'est le mécanisme le plus simple de la boîte et le moins avouable." },
      { label: "Tu prends ce qu'on te donne", eff: { mental: 1 },
        retour: "Un jour, le mercredi, imposé. Le jour où il y a toutes les réunions." }
    ]
  },

  /* ─── PRODUCTION ──────────────────────────────────────────── */
  {
    id: "prod_cadence", service: ["production"], uniq: false,
    titre: "Saison d'arrêté des comptes",
    texte: "Quatre-vingts rapports annuels à sortir en six semaines, tous avec la même échéance réglementaire. Le volume monte de 15 % cette année. Les effectifs, non. La réunion d'annonce dure sept minutes et il n'y a pas de questions.",
    choix: [
      { label: "Tu tiens le rythme jusqu'au bout", sup: 6, eff: { technique: 2, mental: -3, credibilite: 1 },
        retour: "Tous sortis dans les délais. Le volume devient la nouvelle norme dès la saison suivante. Personne ne redescend jamais un objectif atteint." },
      { label: "Tu signales que ce n'est pas tenable", eff: { credibilite: 2, reseau: -2 },
        retour: "« On note. » C'est effectivement noté, quelque part, dans un fichier que tu ne verras jamais." },
      { label: "Tu sautes la deuxième relecture", eff: { technique: -1, mental: 1, credibilite: -2 },
        retour: "Ça passe pendant onze mois. Le douzième, une coquille dans un tableau de chiffres part chez le client et se retrouve publiée. On cherche qui a relu.", graine: { id: "g_coquille", dans: 3 }, flag: "raccourci" }
    ]
  },
  {
    id: "prod_collegue", service: ["production"], cond: s => s.exercice >= 3,
    titre: "Un départ rapide",
    texte: "Un collègue du service saute. Motif officiel : trois retards. Il était là depuis quatre ans, ce qui fait de lui l'un des plus anciens du service. La nouvelle circule à midi, l'annonce est repostée à 14h.",
    choix: [
      { label: "Tu l'aides à monter son dossier", eff: { credibilite: 3, reseau: 2, mental: -2 },
        retour: "Aucune instance de la boîte ne porte ça ce jour-là, alors vous le montez à deux, le soir, après 18h, sur votre temps. La procédure était bancale : il obtient un accord. Ton nom reste attaché à ce dossier.", fiche: 1, flag: "defense" },
      { label: "Tu organises un pot de départ", eff: { reseau: 3, mental: -1 },
        retour: "Trente personnes en salle de pause un jeudi 18h, et une pièce de plus au mur du fond. La direction n'est pas venue. Tout le monde l'a noté." },
      { label: "Tu ne dis rien et tu vérifies tes propres pointages", eff: { assiduite: 2, mental: -2 },
        retour: "Tu as deux retards. Tu ne dors pas bien pendant trois semaines.", flag: "peur" }
    ]
  },
  {
    id: "prod_invisible", service: ["production"], cond: s => s.exercice >= 4,
    titre: "Le mail de félicitations",
    texte: "Le rapport annuel du plus gros client part à l'impression, dans les temps, sans une erreur. Mail de remerciement à toute la boîte : Projet et Sales sont cités nommément. Ceux qui ont composé les trois cents pages sont mentionnés comme « les équipes en amont ».",
    choix: [
      { label: "Tu réponds à tous avec les prénoms", eff: { credibilite: 3, reseau: 1, mental: 1 },
        retour: "Réponse à 47 personnes. Deux directeurs mettent un pouce. Ton responsable te dit en privé que ce n'était « peut-être pas le canal ».", fiche: 1, flag: "prenoms" },
      { label: "Tu en parles à ton responsable", eff: { credibilite: 1, reseau: 1 },
        retour: "« Tu as raison, je remonte. » Le mail suivant dit « les équipes en amont, et notamment la production »." },
      { label: "Tu laisses passer", eff: { mental: -2 },
        retour: "Tu laisses passer. Comme les quatre fois précédentes. C'est cumulatif, en fait." }
    ]
  },
  {
    id: "prod_evolution", service: ["production"], cond: s => s.exercice >= 6,
    titre: "Demande d'évolution",
    texte: "Tu demandes ce qu'il faudrait pour évoluer. La réponse contient les mots « pas de poste ouvert », « à voir » et « restructuration », dans cet ordre. Tu maîtrises pourtant la chaîne documentaire mieux que la moitié des chefs de projet qui te la commandent.",
    choix: [
      { label: "Tu demandes un plan écrit avec des dates", eff: { credibilite: 3, reseau: -2, mental: -1 },
        retour: "Tu obtiens un document d'une page. Il n'engage rien, mais il existe. C'est plus que ce qu'ont les autres.", fiche: 1, flag: "ecrit" },
      { label: "Tu candidates ailleurs dans la boîte", eff: { reseau: 3, technique: 1, mental: -1 },
        retour: "Deux refus, une réponse polie. Mais ton nom circule maintenant dans deux autres services." },
      { label: "Tu te formes le soir de ton côté", eff: { technique: 4, mental: -3 },
        retour: "Six mois de cours après 21h. Personne dans la boîte ne le sait. C'est peut-être le but.", flag: "soir" }
    ]
  },

  /* ─── PROJET ──────────────────────────────────────────────── */
  {
    id: "projet_afterwork", service: ["projet"], uniq: false,
    titre: "Afterwork d'équipe",
    texte: "Jeudi 19h, bar près de la gare. C'est présenté comme facultatif. Tu as déjà décliné une fois cette année.",
    choix: [
      { label: "Tu y vas", eff: { reseau: 3, mental: -1, assiduite: -1 },
        retour: "Rentré à 1h20 par le dernier RER. Le lendemain tu es dans la boucle de trois arbitrages dont tu étais exclu." },
      { label: "Tu décoches poliment", eff: { mental: 2, reseau: -4 },
        retour: "« Pas grave ! » Deux semaines plus tard, une réunion s'est tenue sans toi sur un sujet qui te concerne.", graine: { id: "g_exclu", dans: 3 }, flag: "decline" },
      { label: "Tu y vas mais tu pars à 20h30", eff: { reseau: 1, mental: 1 },
        retour: "Le compromis fonctionne à moitié, ce qui est déjà le maximum atteignable sur ce sujet." }
    ]
  },
  {
    id: "projet_heures", service: ["projet"], uniq: false,
    titre: "21h40",
    texte: "L'open space est vide sauf quatre postes. C'est la troisième semaine de suite. Le jalon est vendredi, il l'était déjà le vendredi d'avant.",
    choix: [
      { label: "Tu restes jusqu'au bout", sup: 4, eff: { technique: 2, reseau: 2, mental: -3 },
        retour: "Livré. On te dit que tu es « une machine ». Ce n'est pas exactement un compliment sur le long terme." },
      { label: "Tu pars à 18h30 sans t'excuser", eff: { mental: 3, reseau: -3, credibilite: 1 },
        retour: "Le jalon est tenu quand même. C'était donc possible. Personne n'en tire de conclusion." },
      { label: "Tu comptes les heures et tu les poses", eff: { credibilite: 3, reseau: -2, mental: 1 },
        retour: "Tableau à l'appui : 187 heures sur le trimestre. On te répond que « le forfait jour, c'est justement fait pour ça ».", fiche: 1, flag: "compte" }
    ]
  },
  {
    id: "projet_avantages", service: ["projet"], cond: s => s.exercice >= 4,
    titre: "Les avantages",
    texte: "L'équipe obtient des choses qui ne passent par aucun process : un budget matériel, un déplacement, un jour offert. Toujours annoncé à l'oral, jamais écrit.",
    choix: [
      { label: "Tu en profites sans poser de question", eff: { mental: 3, reseau: 2, credibilite: -1 },
        retour: "Confortable. Jusqu'au jour où l'arbitre change de poste et où plus rien n'est opposable." },
      { label: "Tu demandes que ce soit formalisé", eff: { credibilite: 3, reseau: -3 },
        retour: "Formalisé, donc réduit. L'équipe t'en veut six mois. Puis l'arbitre part et l'équipe comprend.", fiche: 1, flag: "formalise" },
      { label: "Tu regardes ce que touchent les autres services", eff: { credibilite: 2, mental: -2, reseau: -1 },
        retour: "L'écart est plus large que tu ne pensais. Tu ne peux plus ne pas le savoir." }
    ]
  },
  {
    id: "projet_client", service: ["projet"], uniq: false, cond: s => s.exercice >= 3,
    titre: "Le client demande l'impossible",
    texte: "Il veut une fonctionnalité que " + BOITE.logiciel + " ne fait pas. Le Sales a dit que si. Le Dev a dit que non. C'est toi au milieu.",
    choix: [
      { label: "Tu dis la vérité au client", eff: { credibilite: 3, reseau: -2, mental: -1 },
        retour: "Le client apprécie la franchise. Le commercial beaucoup moins. Le dossier passe quand même." },
      { label: "Tu montes un contournement manuel", sup: 4, eff: { technique: 3, mental: -3, reseau: 1 },
        retour: "Ça marche. Ça devient permanent. Tu maintiens ce bricolage pendant quatre ans.", flag: "bricolage" },
      { label: "Tu fais porter l'arbitrage plus haut", eff: { reseau: 2, credibilite: 1, mental: 1 },
        retour: "Trois semaines de silence, puis une décision qui reprend mot pour mot ce que tu proposais au départ." }
    ]
  },

  /* ─── CRÉA ────────────────────────────────────────────────── */
  {
    id: "crea_remontee", service: ["crea"], uniq: false,
    titre: "L'information a circulé",
    texte: "Une phrase dite en interne dans ton service, sur le ton de la plaisanterie, est arrivée jusqu'à un autre étage. Reformulée. Sans le ton.",
    choix: [
      { label: "Tu remontes à la source et tu en parles", eff: { credibilite: 3, reseau: -2, mental: 1 },
        retour: "Conversation très inconfortable de neuf minutes. Ça s'arrête. Sur ce sujet-là.", fiche: 1, flag: "source" },
      { label: "Tu ne dis plus rien devant personne", eff: { mental: -2, credibilite: 1, reseau: -1 },
        retour: "Le service devient très calme. Trois personnes commencent à déjeuner ailleurs.", flag: "silence" },
      { label: "Tu mets tout par écrit désormais", eff: { technique: 2, credibilite: 2, mental: -1 },
        retour: "Tout est tracé, daté, formulé prudemment. C'est beaucoup plus fatigant et beaucoup plus sûr." }
    ]
  },
  {
    id: "crea_pire", service: ["crea"], cond: s => s.exercice >= 3,
    titre: "« Nous au moins on n'est pas à la prod »",
    texte: "La phrase revient à chaque discussion salaire. Elle est vraie. Elle sert aussi à ne rien demander depuis quatre ans.",
    choix: [
      { label: "Tu demandes quand même une revalorisation", eff: { credibilite: 3, reseau: -1 }, sal: 3,
        retour: "Obtenue en partie, sur deux exercices. Personne d'autre dans le service n'a demandé.", fiche: 1, flag: "quandmeme" },
      { label: "Tu proposes une demande collective", eff: { reseau: 4, credibilite: 3, mental: -2 }, sal: 2,
        retour: "Quatre personnes signent, deux se désistent la veille. Le résultat est réel mais l'équipe met un an à s'en remettre.", fiche: 1, flag: "collectif" },
      { label: "Tu acceptes l'argument", eff: { mental: 1, credibilite: -2 },
        retour: "Il fonctionne encore l'année d'après. Et celle d'après. C'est un très bon argument, pour eux." }
    ]
  },
  {
    id: "crea_bonne_poire", service: ["crea"], uniq: false,
    titre: "« Tu peux me le faire vite fait ? »",
    texte: "Demande d'un autre service, hors périmètre, hors planning, pour ce soir. C'est la quatrième cette semaine.",
    choix: [
      { label: "Tu le fais", sup: 2, eff: { reseau: 2, technique: 1, mental: -2 },
        variantes: [
          { min: { technique: 8 }, eff: { mental: 2 },
            retour: "Vingt minutes au lieu de deux heures, parce que tu as les bons réflexes. Personne ne mesure la différence, et c'est bien le problème." }
        ],
        retour: "Deux heures. Le mot « vite fait » vient d'être redéfini pour l'année entière." },
      { label: "Tu demandes que ça passe par le planning", eff: { credibilite: 3, reseau: -2 },
        retour: "Ils passent par le planning. Trois semaines plus tard, le volume de demandes a baissé de moitié.", flag: "planning" },
      { label: "Tu le fais et tu le comptabilises", eff: { technique: 1, credibilite: 2, mental: -1 },
        retour: "Tu documentes 62 demandes hors périmètre sur l'année. Le chiffre sert à créer un poste. Pas pour toi.", flag: "62" }
    ]
  },
  {
    id: "crea_charte", service: ["crea"], uniq: false,
    titre: "« On a déjà la charte »",
    texte: "« Faut juste décliner. » Tu ouvres le fichier. Quatre bleus différents, deux logos qui ne sont pas au même format, une police dont la licence a expiré.",
    choix: [
      { label: "Tu déclines sans rien dire", eff: { mental: -1, reseau: 1, technique: -1 },
        retour: "Cinq bleus maintenant. Le problème est reporté sur la personne qui prendra ta place." },
      { label: "Tu remets tout d'aplomb au passage", sup: 5, eff: { technique: 4, credibilite: 2, mental: -2 },
        retour: "Trois jours non comptés. Deux ans de tranquillité pour tout le monde. Personne ne saura que c'était toi." },
      { label: "Tu chiffres une vraie refonte", eff: { credibilite: 3, reseau: 1 },
        retour: "Refusé cette année. Rebudgété l'année suivante, en urgence, à cause d'un problème de licence.", flag: "refonte" }
    ]
  },

  /* ─── CONFORMITÉ ──────────────────────────────────────────── */
  {
    id: "conf_porte", service: ["conformite"], uniq: false,
    titre: "La porte s'ouvre",
    texte: "Sans frapper. Un dirigeant entre, donne une mission urgente, reproche un dossier de la semaine dernière, et repart. Durée totale : quatre-vingt-dix secondes.",
    choix: [
      { label: "Tu traites l'urgence tout de suite", sup: 3, eff: { reseau: 2, mental: -2, technique: 1 },
        retour: "Traité en deux jours. Aucun retour. Le mécanisme se reproduit onze fois dans l'année." },
      { label: "Tu demandes un arbitrage écrit des priorités", eff: { credibilite: 4, reseau: -2, mental: 1 },
        retour: "Il n'aime pas. Il le fait quand même. À partir de là, les demandes arrivent par mail. C'est déjà énorme.", fiche: 1, flag: "arbitrage" },
      { label: "Tu réponds sur le reproche d'abord", eff: { credibilite: 2, reseau: -1, mental: -1 },
        retour: "Tu avais raison sur le fond. Il ne le reconnaît pas mais il ne revient plus sur ce dossier." }
    ]
  },
  {
    id: "conf_surcharge", service: ["conformite"], uniq: false, cond: s => s.exercice >= 2,
    titre: "Trois échéances, deux personnes",
    texte: "Audit interne, mise à jour réglementaire et dossier client tombent la même semaine. Vous êtes deux. L'un des deux, c'est toi.",
    choix: [
      { label: "Tu prends tout sur toi", sup: 4, eff: { technique: 3, credibilite: 2, mental: -3 },
        retour: "Les trois sont livrés. Tu ne te souviens pas de ce mois-là. Personne ne demande comment tu as fait." },
      { label: "Tu fais arbitrer ce qui saute", eff: { credibilite: 3, mental: 2, reseau: -1 },
        retour: "Un des trois est décalé de six semaines. Le monde ne s'écroule pas. C'est une information importante.", flag: "arbitre" },
      { label: "Tu demandes un renfort formellement", eff: { credibilite: 2, reseau: -1, mental: -1 },
        retour: "Refusé cette année. Accordé deux ans plus tard, après un départ. Le poste porte ton argumentaire, mot pour mot.", fiche: 1, flag: "renfort" }
    ]
  },
  {
    id: "conf_bloquer", service: ["conformite"], cond: s => s.exercice >= 4,
    titre: "Tu dois dire non",
    texte: "Un dossier important n'est pas conforme. Il est attendu par un gros client. La date de signature est dans neuf jours. Tout le monde sait que c'est toi qui dois trancher.",
    choix: [
      { label: "Tu bloques", eff: { credibilite: 4, reseau: -3, mental: -1 },
        retour: "Bloqué. Neuf jours très désagréables. Corrigé, signé avec deux semaines de retard, sans conséquence. Tu avais raison et ça ne t'a rien rapporté.", fiche: 1, graine: { id: "g_controle", dans: 5 }, flag: "bloque" },
      { label: "Tu valides avec réserves écrites", eff: { credibilite: 2, reseau: 1, mental: -1 },
        retour: "Signé. Tes réserves sont dans le dossier. Elles y sont toujours, et un jour elles serviront à quelqu'un.", flag: "reserves" },
      { label: "Tu laisses passer", eff: { reseau: 3, credibilite: -4, mental: -2 },
        retour: "Personne ne s'en aperçoit pendant deux ans. Puis un contrôle. On cherche qui a validé." }
    ]
  },
  {
    id: "conf_reconnaissance", service: ["conformite"], cond: s => s.exercice >= 6,
    titre: "Rien n'a explosé",
    texte: "Bilan annuel : aucun incident, aucun contrôle raté, aucune amende. Ton service n'est cité nulle part, précisément parce qu'il a bien travaillé.",
    choix: [
      { label: "Tu chiffres ce qui a été évité", eff: { credibilite: 4, technique: 2, mental: -1 },
        retour: "Une note de deux pages : 340 000 € de risque évité. Elle change la façon dont on te parle en comité.", flag: "chiffre" },
      { label: "Tu t'en accommodes", eff: { mental: 2, credibilite: -1 },
        retour: "L'absence de problème n'est pas un résultat visible. C'est le drame structurel du métier." },
      { label: "Tu demandes une prime exceptionnelle", eff: { reseau: -1, credibilite: 1 }, sal: 2,
        retour: "Accordée une fois, jamais reconduite. Elle valait surtout pour ce qu'elle disait." }
    ]
  },

  /* ─── SALES ───────────────────────────────────────────────── */
  {
    id: "sales_objectif", service: ["sales"], uniq: false,
    titre: "Objectifs annuels",
    texte: "Fixés sans consultation. +30 %. Sur un produit dont les trois demandes clients les plus fréquentes ne sont toujours pas développées.",
    choix: [
      { label: "Tu signes et tu fonces", eff: { reseau: 2, mental: -3, technique: 1 },
        retour: "Tu fais 71 % de l'objectif. C'est le meilleur score de l'équipe. C'est présenté comme un échec." },
      { label: "Tu documentes pourquoi c'est intenable", eff: { credibilite: 3, reseau: -2, technique: 2 },
        retour: "Note de trois pages avec les demandes clients chiffrées. Lue, non suivie d'effet. Ressortie deux ans plus tard par quelqu'un d'autre.", fiche: 1, flag: "note" },
      { label: "Tu renégocies ton variable à la place", eff: { reseau: 1, credibilite: 1 }, sal: 3,
        retour: "Palier abaissé pour toi seul, discrètement. Tu touches ton variable. Le reste de l'équipe non." }
    ]
  },
  {
    id: "sales_technique", service: ["sales"], uniq: false,
    titre: "La réponse technique",
    texte: "Le client pose une question précise. Tu l'as transmise il y a onze jours. Le rendez-vous est demain matin.",
    choix: [
      { label: "Tu vas chercher la réponse toi-même", sup: 2, eff: { technique: 4, reseau: 1, mental: -2 },
        retour: "Tu ouvres " + BOITE.logiciel + ", tu testes, tu comprends. Tu réponds mieux que ce qu'on t'aurait envoyé.", flag: "autonome" },
      { label: "Tu vas t'asseoir à côté d'un dev", eff: { reseau: 4, technique: 2, mental: -1 },
        retour: "Vingt minutes. Le problème était réglé depuis le début, personne n'avait fermé le ticket. Vous déjeunez ensemble depuis." },
      { label: "Tu improvises devant le client", eff: { reseau: 1, credibilite: -4 },
        retour: "Il vérifie. Il revient. Ce n'était pas ça. Le dossier met huit mois à se refermer." }
    ]
  },
  {
    id: "sales_histoire", service: ["sales"], uniq: false, cond: s => s.exercice >= 2,
    titre: "Le premier point",
    texte: "Réunion commerciale. Ta responsable ouvre sur la même anecdote fondatrice qu'aux quatorze réunions précédentes. Mot pour mot. Vingt-deux minutes.",
    choix: [
      { label: "Tu écoutes en prenant des notes", eff: { reseau: 2, mental: -1 },
        retour: "Tu connais l'histoire par cœur. Tu repères une contradiction avec la version de l'an dernier. Tu ne dis rien.", flag: "quatorze" },
      { label: "Tu recadres poliment sur l'ordre du jour", eff: { credibilite: 2, reseau: -3 },
        retour: "La réunion dure 35 minutes au lieu de 70. Personne ne te remercie à voix haute. Trois personnes te remercient en privé." },
      { label: "Tu profites pour traiter tes mails", eff: { technique: 1, mental: 2, credibilite: -1 },
        retour: "Tu es interpellé sur un détail de l'histoire. Tu ne sais pas répondre. C'est noté." }
    ]
  },
  {
    id: "sales_promesse", service: ["sales"], cond: s => s.exercice >= 3,
    titre: "La fonctionnalité qui n'existe pas",
    texte: "On te demande d'annoncer au client une fonctionnalité qui est « dans la roadmap ». Tu as vu la roadmap. Elle n'y est pas.",
    choix: [
      { label: "Tu refuses de l'annoncer", eff: { credibilite: 4, reseau: -3 },
        retour: "Le deal se fait quand même, plus petit. Deux ans plus tard, aucun litige. Les autres deals, si.", graine: { id: "g_fidele", dans: 6 }, flag: "refus" },
      { label: "Tu l'annonces avec une date floue", eff: { reseau: 2, credibilite: -2, mental: -1 },
        retour: "Signé. Le client relance tous les trimestres pendant trois ans. C'est toi qui réponds à chaque fois." },
      { label: "Tu fais mettre l'engagement par écrit en interne", eff: { credibilite: 3, technique: 1, reseau: -1 },
        retour: "Mail avec les bonnes personnes en copie. Quand ça dérape, ce n'est pas toi qu'on cherche.", flag: "copie" }
    ]
  },

  /* ─── DEV ─────────────────────────────────────────────────── */
  {
    id: "ssi_outil", service: ["dev"], uniq: false, cond: s => s.exercice >= 3,
    titre: "L'outil qu'il faut bloquer",
    texte: "Côté SSI, tu repères qu'un service entier fait transiter des documents clients par un service en ligne gratuit, hors périmètre, depuis probablement deux ans. Ce sont des documents financiers non publiés. Le blocage technique prend dix minutes.",
    choix: [
      { label: "Tu bloques immédiatement", eff: { credibilite: 3, technique: 2 }, relTous: -3,
        retour: "Bloqué à 14h. Le service concerné est à l'arrêt jusqu'au lendemain et te le fait savoir sur tous les canaux. Tu avais raison et ça ne change rien à ce qu'ils retiennent.", flag: "ssi_bloc" },
      { label: "Tu bloques après leur avoir donné l'alternative", eff: { credibilite: 3, reseau: 3, technique: 1, mental: -2 }, sup: 3, relTous: 1,
        retour: "Deux jours à monter le remplaçant, une demi-journée à former. Le blocage passe sans une plainte. C'est trois fois plus de travail pour toi et c'est la seule méthode qui tient." },
      { label: "Tu remontes le risque et tu attends l'arbitrage", eff: { credibilite: 2, mental: 1 },
        retour: "Note écrite, transmise, non arbitrée pendant huit mois. Rien ne se passe. C'était probablement le bon calcul et tu n'en sauras jamais rien." },
      { label: "Tu laisses courir, ça marche depuis deux ans", eff: { mental: 2, credibilite: -3 },
        retour: "Ça marche encore deux ans. Puis un prestataire change ses conditions d'utilisation et il faut expliquer à un client où sont passés ses documents." }
    ]
  },
  {
    id: "ssi_phishing", service: ["dev"], uniq: false, cond: s => s.exercice >= 4,
    titre: "Campagne de faux phishing",
    texte: "La direction veut une campagne de test : un faux mail piégé envoyé à toute la boîte, et la liste nominative de ceux qui cliquent. C'est toi qui la montes, et c'est toi qui décides de ce que devient la liste.",
    choix: [
      { label: "Tu montes la campagne et tu rends les chiffres agrégés", eff: { technique: 3, credibilite: 3 }, relTous: 1,
        retour: "31 % de clics, aucun nom transmis. On te redemande la liste nominative trois fois. Tu réponds trois fois que l'objectif est de mesurer, pas de sanctionner.", flag: "ssi_phish" },
      { label: "Tu transmets la liste nominative", eff: { credibilite: 1 }, fiche: 2, relTous: -3,
        retour: "Quatre entretiens dans la foulée, dont deux personnes de la prod. Le taux de clic de la campagne suivante tombe à 4 %, parce que plus personne n'ouvre rien, y compris les vrais mails." },
      { label: "Tu formes d'abord, tu testes ensuite", eff: { technique: 2, reseau: 3, mental: -2 }, sup: 2, relTous: 2,
        retour: "Une heure par service avant la campagne. 9 % de clics au lieu de 31 %. Le résultat est moins spectaculaire à présenter, ce qui te vaut une remarque en comité." },
      { label: "Tu refuses de piéger tes collègues", eff: { mental: 2, credibilite: -2 }, ficheDelta: 1,
        retour: "Quelqu'un d'autre monte la campagne, moins bien, et transmet la liste sans se poser la question. Ton refus n'a protégé personne." }
    ]
  },
  {
    id: "ssi_droits", service: ["dev"], cond: s => s.exercice >= 5,
    titre: "Revue des droits d'accès",
    texte: "Audit des comptes : quarante et un accès actifs appartiennent à des gens partis, dont certains depuis quatre ans. Trois d'entre eux ont encore les droits d'administration sur " + BOITE.logiciel + ".",
    choix: [
      { label: "Tu coupes tout et tu documentes", eff: { technique: 4, credibilite: 3, mental: -2 }, sup: 4,
        retour: "Quarante et un comptes fermés, une procédure de sortie écrite pour que ça ne se reproduise pas. Elle n'est jamais appliquée, mais elle existe et on te la redemande à chaque audit.", flag: "ssi_droits" },
      { label: "Tu coupes et tu remontes le vrai sujet", eff: { credibilite: 4, technique: 2 }, fiche: 1, relTous: 1,
        retour: "Le vrai sujet, c'est que personne ne prévient la SSI des départs. Le dire par écrit revient à dire que les départs sont mal gérés, et ça, ça se lit très mal en haut." },
      { label: "Tu coupes les trois administrateurs et tu passes", eff: { technique: 2, mental: 1 },
        retour: "Le plus urgent est traité. Les trente-huit autres comptes restent ouverts et réapparaissent au même audit l'année suivante, avec cinq de plus." },
      { label: "Tu te sers de la liste pour voir qui est parti", eff: { technique: 1, mental: -2, reseau: 1 },
        retour: "Quarante et un noms, quatre ans d'histoire du turnover, un document que personne n'a jamais produit autrement. Tu le regardes longtemps avant de fermer les comptes." }
    ]
  },
  {
    id: "ssi_incident", service: ["dev"], uniq: false, cond: s => s.exercice >= 6,
    titre: "Incident de sécurité",
    texte: "Un poste de la prod est compromis. Pas grand-chose, aucune donnée sortie, mais l'incident est réel. On te demande d'abord qui a cliqué, avant même de demander ce qui s'est passé.",
    choix: [
      { label: "Tu traites l'incident et tu ne donnes pas de nom", eff: { credibilite: 3, technique: 3, mental: -2 }, sup: 4, rel: { production: 3 },
        retour: "Endigué en six heures, rapport technique sans un seul nom. On te le reproche à demi-mot. La prod, elle, te fait confiance à partir de là et ça vaut cinq ans de coopération.", flag: "ssi_incident" },
      { label: "Tu donnes le nom, c'est la procédure", eff: { credibilite: 1 }, fiche: 2, rel: { production: -3 },
        retour: "La personne est convoquée. Le prochain incident sera signalé trois jours trop tard, par quelqu'un qui aura hésité, et il sera plus grave." },
      { label: "Tu montres que le poste n'était pas à jour", eff: { credibilite: 4, technique: 2 }, fiche: 1, relTous: 1,
        retour: "Le correctif manquait depuis onze mois faute de budget de renouvellement. Ce n'est plus une histoire de clic, c'est une histoire d'arbitrage, et ça change de bureau." },
      { label: "Tu minimises pour éviter la chasse", eff: { mental: 1, credibilite: -2 }, rel: { production: 1 },
        retour: "Personne n'est inquiété. Personne n'apprend rien non plus, et le même poste est recompromis quatorze mois plus tard." }
    ]
  },
  {
    id: "dev_mur", service: ["dev"], uniq: false,
    titre: "Le mur est fin",
    texte: "La direction est dans le bureau d'à côté. Une discussion technique un peu vive traverse la cloison. Quelqu'un vient demander « si tout va bien ».",
    choix: [
      { label: "Tu baisses d'un ton et tu continues", eff: { mental: -1, technique: 1 },
        retour: "L'équipe parle moins fort depuis. Les débats techniques passent en messages écrits. Ils sont moins bons." },
      { label: "Tu expliques le sujet en deux minutes", eff: { credibilite: 3, reseau: 2, mental: -1 },
        retour: "Il comprend. Il repart. Trois mois après, le sujet est arbitré dans votre sens, sans que vous ayez rien demandé.", flag: "traduit" },
      { label: "Tu demandes à déménager l'équipe", eff: { credibilite: 1, reseau: -2, mental: 3 },
        retour: "Refusé deux fois, accordé la troisième, lors d'un réaménagement. Vous gagnez dix ans de sérénité.", flag: "demenage" }
    ]
  },
  {
    id: "dev_dette", service: ["dev"], uniq: false, cond: s => s.exercice >= 3,
    titre: "La dette de " + BOITE.logiciel,
    texte: "Un module écrit il y a huit ans casse à chaque évolution. Le corriger proprement prend six semaines. Le rafistoler prend deux jours. On te demande deux jours.",
    choix: [
      { label: "Tu rafistoles", eff: { technique: 1, reseau: 2, mental: -1 },
        retour: "Deux jours. Ça casse à nouveau en novembre. Puis en mars. Puis en novembre." },
      { label: "Tu le refais proprement en douce", sup: 3, eff: { technique: 4, mental: -3, credibilite: 1 },
        retour: "Six semaines étalées sur cinq mois, sur ton temps de maintenance. Le module ne casse plus jamais. Personne ne sait pourquoi.", flag: "propre" },
      { label: "Tu chiffres la dette pour la direction", eff: { credibilite: 4, technique: 2, reseau: -1 },
        retour: "Tu montres que les rafistolages coûtent 31 jours par an. Le budget est débloqué l'exercice suivant.", graine: { id: "g_budget", dans: 4 }, flag: "dette" }
    ]
  },
  {
    id: "dev_standby", service: ["dev"], uniq: false, cond: s => s.exercice >= 3,
    titre: "Trois semaines de flottement",
    texte: "Les specs ne sont pas arbitrées. Le backlog est vide. On te dit « ça va se débloquer ». Tu as trois semaines devant toi et rien dedans.",
    choix: [
      { label: "Tu attends que ça se débloque", eff: { mental: 3, technique: -2, credibilite: -1 },
        retour: "Ça se débloque au bout de cinq semaines. Tu es reposé et tu as un peu perdu la main." },
      { label: "Tu montes un outil interne utile", sup: 3, eff: { technique: 4, credibilite: 3, reseau: 2 },
        retour: "Tu automatises un truc que trois services faisaient à la main. C'est adopté partout. Ça ne figure sur aucune roadmap.", flag: "outil" },
      { label: "Tu vas voir les autres services", eff: { reseau: 4, technique: 1, credibilite: 1 },
        retour: "Tu passes trois jours à la production et deux au support. Tu comprends enfin pourquoi tout le monde déteste " + BOITE.logiciel + ".", flag: "terrain" }
    ]
  },
  {
    id: "dev_refonte", service: ["dev"], cond: s => s.exercice >= 6 && s.stats.technique >= 7,
    titre: "Refondre " + BOITE.logiciel,
    texte: "Tout le monde le déteste. Tu sais pourquoi, techniquement, précisément. Tu sais aussi que le proposer t'engage pour trois ans.",
    choix: [
      { label: "Tu portes le projet", sup: 6, eff: { technique: 3, credibilite: 4, reseau: 2, mental: -4 },
        retour: "Trois ans. Livré avec neuf mois de retard. La v2 est bonne. Les gens la détestent moins, ce qui est un triomphe.", flag: "refonte2" },
      { label: "Tu proposes des correctifs ciblés", eff: { technique: 3, credibilite: 2, mental: -1 },
        retour: "Les huit irritants les plus cités, corrigés en un an. Impact réel supérieur à une refonte, visibilité très inférieure.", flag: "irritants" },
      { label: "Tu n'en parles pas", eff: { mental: 3, credibilite: -1 },
        retour: "Quelqu'un d'autre le propose deux ans plus tard, moins bien. Tu es dans l'équipe. Tu ne la diriges pas." }
    ]
  },

  /* ─── LIEUX ET LÉGENDES ───────────────────────────────────── */
  {
    id: "lidl", uniq: false,
    titre: "Midi",
    texte: "L'équipe descend au Lidl. Sandwich, un truc à réchauffer, on remonte manger en salle de pause. Ce n'est pas un choix gastronomique, c'est le rituel — et c'est là que se dit tout ce qui ne se dit pas en réunion.",
    choix: [
      { label: "Tu y descends tous les jours", eff: { reseau: 3, mental: -1 }, relTous: 1,
        variantes: [
          { max: { reseau: 3 }, eff: { mental: -1 },
            retour: "Tu descends, tu manges, tu remontes. Les conversations se font sans toi et tu n'as pas encore compris que c'était le sujet." },
          { min: { reseau: 8 }, eff: { reseau: 1, credibilite: 1 },
            retour: "Tu n'écoutes plus, tu arbitres. Deux personnes te consultent sur le parking avant d'envoyer leur mail. Le Lidl est le vrai comité de direction et tu y sièges." }
        ],
        retour: "Tu apprends une réorganisation trois semaines avant l'annonce, une mutation avant l'intéressé, et un départ avant les RH. Le Lidl est le vrai comité de direction." },
      { label: "Tu ramènes ta gamelle et tu manges à ton poste", eff: { technique: 2, mental: 1, reseau: -3 },
        variantes: [
          { salaireMin: 45, eff: { mental: -1 },
            retour: "Tu pourrais largement déjeuner dehors tous les jours. Tu manges à ton poste par habitude, et l'habitude a commencé quand tu ne pouvais pas." }
        ],
        retour: "Tu économises 40 € par mois, ce qui compte, et tu rates absolument tout, ce qui compte aussi. Les deux sont vrais en même temps." },
      { label: "Tu déjeunes au restaurant du quartier", coutMin: 38, eff: { reseau: 2, mental: 3 }, sal: -1,
        retour: "Tous les midis, à table, assis. Tu ne remontes pas fatigué de ta pause. C'est un luxe et ça se voit sur ton mental toute l'année." },
      { label: "Tu descends mais tu manges à part", eff: { mental: 3, technique: 1, reseau: -1 },
        retour: "Vingt minutes seul sur le parking, au calme. C'est la seule pause de ta journée où personne ne te demande rien, et tu la défends." },
      { label: "Tu proposes de tourner les restaurants du coin", eff: { reseau: 3, mental: 2 }, coutMin: 34, sal: -1,
        retour: "Un midi sur deux ailleurs, à tour de rôle. L'équipe suit, sauf ceux qui ne peuvent pas se le permettre et qui ne le disent pas." }
    ]
  },
  {
    id: "monop", uniq: false,
    titre: "8h40, au Monop",
    texte: "Café et viennoiserie avant de monter. Il y a toujours quelqu'un d'un autre service dans la file, et les conversations de la file sont plus informatives que l'intranet.",
    choix: [
      { label: "Tu prends le temps, tu écoutes", eff: { reseau: 3, assiduite: -1 }, rel: { conformite: 1, sales: 1 },
        retour: "Douze minutes de retard, trois informations utiles. Le calcul est favorable et il n'est mesuré par personne." },
      { label: "Tu montes directement", eff: { assiduite: 2, reseau: -1 },
        retour: "Tu es à ton poste à 8h47. Tu apprends la nouvelle à 11h, comme tout le monde, par mail." },
      { label: "Tu offres la tournée de cafés", coutMin: 30, eff: { reseau: 4, mental: 1 }, sal: -1, relTous: 1,
        retour: "Onze euros. Le meilleur investissement relationnel de ton année, et il n'est déductible de rien.", flag: "tournee" },
      { label: "Tu ramènes le café de chez toi", eff: { mental: 1, technique: 1, reseau: -2 }, sal: 1,
        retour: "Thermos, quatre-vingts euros économisés sur l'année, et toutes les conversations de la file manquées. Le calcul dépend beaucoup de ton salaire." },
      { label: "Tu y vas avec quelqu'un d'un autre service", eff: { reseau: 3, credibilite: 1 }, relTous: 1,
        retour: "Huit minutes de marche aller-retour, deux fois par semaine. C'est le format de réunion le plus efficace de la boîte et il n'existe sur aucun agenda.", flag: "marche" }
    ]
  },
  {
    id: "gnome", uniq: false, cond: s => s.exercice >= 2,
    titre: "Le gnome",
    texte: "La légende dit qu'un gnome vient pisser la nuit. Personne ne l'a vu. Tout le monde connaît quelqu'un qui l'a vu. Les traces sur la moquette de la cuisine, elles, sont parfaitement réelles, toujours visibles, et n'ont jamais reçu d'explication officielle.",
    choix: [
      { label: "Tu transmets la légende aux nouveaux", eff: { reseau: 3, mental: 2, credibilite: -1 },
        retour: "Tu es désormais dépositaire du folklore. C'est une fonction non rémunérée mais elle survit aux réorganisations.", flag: "gnome" },
      { label: "Tu ouvres un ticket aux services généraux", eff: { credibilite: 2, technique: 1, reseau: -2 },
        retour: "Réponse en quatre mois : « problème d'humidité en cours de traitement ». On shampouine la moquette. Les traces reviennent en février, au même endroit.", flag: "ticket_gnome" },
      { label: "Tu mènes l'enquête sérieusement", eff: { technique: 2, mental: 1, reseau: 1 },
        retour: "Tu remontes à 2017, à un pot de départ, et à une personne qui ne travaille plus là. Tu ne le diras jamais à personne. La légende vaut mieux.", flag: "enquete" },
      { label: "Tu fais un dessin du gnome pour le mur", eff: { reseau: 3, mental: 3, technique: 1 },
        retour: "Il est punaisé au musée de la prod B avant même ton départ. Deux personnes en font des variantes. C'est devenu une série." },
      { label: "Tu demandes le remplacement de la moquette", eff: { credibilite: 2, reseau: -1, mental: 1 }, fiche: 1,
        retour: "Devis demandé, jamais validé. On shampouine une troisième fois. Le gnome, lui, ne change rien à ses habitudes.", flag: "moquette" }
    ]
  },
  {
    id: "musee", uniq: false, cond: s => s.exercice >= 3,
    titre: "Le musée de la prod B",
    texte: "Le mur du fond, côté prod B. Chaque personne partie — virée, démissionnaire, en arrêt — y a laissé quelque chose. Un dessin, un post-it, un objet. Personne n'a jamais rien décroché, et personne n'a jamais reçu l'ordre de le faire.",
    choix: [
      { label: "Tu ajoutes ta pièce en avance", eff: { mental: 2, reseau: 2, credibilite: -1 },
        retour: "Un geste de superstition ou de lucidité, on ne sait pas trancher. Ta pièce est là avant toi, ce qui est une façon de reprendre la main.", flag: "avance" },
      { label: "Tu photographies tout le mur", eff: { technique: 2, credibilite: 1, mental: -1 }, relTous: 1,
        retour: "Quarante et une pièces. Tu retrouves neuf noms dans l'annuaire interne archivé. C'est le seul document qui recense vraiment les départs.", flag: "archive" },
      { label: "Tu prends l'autre couloir", eff: { mental: -2, assiduite: 1 },
        retour: "Le détour ajoute quarante secondes. Tu le fais deux fois par jour pendant des années sans jamais te l'expliquer." }
    ]
  },

  /* ─── LA CHAÎNE : ce qu'un service fait retomber sur les autres ─── */
  {
    id: "chaine", uniq: false, cond: s => s.exercice >= 3,
    titre: "Réunion à cinq services",
    texte: "Sales a promis. Projet a planifié. Dev a répondu six mois. Conformité a signalé un risque. La prod encaissera quoi qu'il arrive. Jeudi 14h en salle {salle}, et tout le monde sait déjà comment ça finit.",
    choix: [
      { label: "Tu défends ton service et rien d'autre", eff: { credibilite: 2, mental: 1 }, relTous: -1,
        retour: "Tu gagnes l'arbitrage. Quatre services notent que tu as gagné l'arbitrage. Ça se paie plus tard, ailleurs, sans que ce soit dit." },
      { label: "Tu proposes un compromis qui coûte à chacun", eff: { credibilite: 3, reseau: 2, mental: -2 }, relTous: 1,
        retour: "Personne n'est content sur le moment. Six mois plus tard, c'est la seule décision de l'année que personne n'a détricotée.", flag: "compromis" },
      { label: "Tu laisses arbitrer plus haut", eff: { mental: 2, credibilite: -2 },
        retour: "L'arbitrage tombe trois semaines plus tard. Il désavantage ton service. Tu n'étais pas dans la salle où il s'est pris." }
    ]
  },
  {
    id: "entraide", uniq: false, cible: true, cond: s => s.exercice >= 2,
    titre: "{cible} demande un coup de main",
    texte: "Hors périmètre, hors planning, pour une échéance qui n'est pas la tienne. Ils sont exactement là où tu étais il y a six mois, quand personne n'était venu.",
    choix: [
      { label: "Tu y vas", sup: 3, eff: { mental: -2, reseau: 2 }, relCible: 2,
        variantes: [
          { max: { technique: 4 }, eff: { mental: -1 },
            retour: "Deux soirées, et tu n'as pas vraiment su aider. {cible} te remercie pour l'intention, ce qui est exactement le mot qu'on emploie quand ce n'est que ça." },
          { min: { technique: 8 }, eff: { credibilite: 2 },
            retour: "Tu règles en deux heures ce qui les bloquait depuis trois semaines. {cible} ne l'oublie pas, et ça se sait bien au-delà de {cible}." }
        ],
        retour: "Deux soirées. {cible} s'en souvient plus longtemps que tu ne le penses, et te le rend au moment où tu ne demandais rien." },
      { label: "Tu refuses proprement", eff: { mental: 2, technique: 1 }, relCible: -1,
        retour: "Refus poli, motif recevable. C'est accepté. Ce n'est pas oublié." },
      { label: "Tu aides et tu le fais savoir", eff: { credibilite: 2, reseau: 1, mental: -1 }, relCible: 1,
        retour: "Le service rendu est visible en haut. Il perd la moitié de sa valeur en bas. C'est un arbitrage, pas une erreur." }
    ]
  },
  {
    id: "friction", uniq: false, cible: true,
    cond: s => Object.keys(s.relations || {}).some(k => k !== s.service && s.relations[k] <= -2),
    titre: "{cible} ne te répond plus",
    texte: "Les informations ne circulent plus. Tu l'apprends parce qu'une réunion s'est tenue sans toi, sur un sujet dont tu es responsable, avec un compte-rendu que tu n'as pas reçu.",
    choix: [
      { label: "Tu vas t'expliquer en direct", eff: { credibilite: 1, mental: -2 }, relCible: 3,
        retour: "Conversation de vingt minutes, très inconfortable, entièrement utile. Vous n'êtes pas amis. Vous travaillez à nouveau.", fiche: 1, flag: "direct" },
      { label: "Tu passes par ton responsable", eff: { reseau: 1, credibilite: -1 }, relCible: 1,
        retour: "Remonté, arbitré, redescendu. Ça se débloque à moitié et ça laisse une trace écrite chez {cible}." },
      { label: "Tu contournes définitivement", eff: { technique: 3, mental: -1 }, relCible: -1,
        retour: "Tu construis ton propre circuit d'information. Il est plus lent, plus fatigant, et il ne dépend plus de personne.", flag: "contourne" }
    ]
  },

  /* ─── PRODUCTION : les deux événements qui font le taux de survie ─── */
  {
    id: "prod_record", service: ["production"],
    titre: "Cinq ans",
    texte: "Tu viens d'égaler le record d'ancienneté du service. Personne n'a jamais tenu plus longtemps à ce poste, et ce n'est pas une performance : c'est une statistique sur le taux de rotation. Ton responsable te le dit en passant, entre deux portes, sans avoir l'air de savoir si c'est une bonne nouvelle.",
    choix: [
      { label: "Tu restes, tu es chez toi ici", eff: { mental: 2, credibilite: 2, reseau: 2 },
        retour: "Tu restes. Tu connais la chaîne documentaire mieux que quiconque et ça se sait. Ça se sait aussi en haut, où l'on trouve désormais qu'un opérateur de six ans « commence à avoir des habitudes ».", flag: "accroche" },
      { label: "Tu demandes ta mutation maintenant", eff: { reseau: 1, mental: 1 }, mutation: true,
        retour: "Cinq ans en production, c'est un argument que personne ne peut contester. Tu obtiens ton transfert dans la semaine.", flag: "sorti" },
      { label: "Tu négocies le poste de référent", eff: { credibilite: 3, technique: 2, mental: -2 }, sal: 3, fiche: 1,
        retour: "Tu poses ton ancienneté sur la table et tu demandes le poste qui va avec. Il t'est accordé à moitié, avec le titre mais sans toute la fiche de poste. C'est déjà plus que ce qu'a obtenu quiconque avant toi.", flag: "referent2" },
      { label: "Tu te sers du record pour partir ailleurs", eff: { reseau: 3, technique: 1 }, sal: 2,
        retour: "Tu passes trois entretiens à l'extérieur en deux mois. Ton profil vaut beaucoup plus dehors que dedans, et tu viens seulement de l'apprendre.", flag: "dehors" },
      { label: "Tu fêtes ça au mur du fond", eff: { reseau: 3, mental: 3, credibilite: -1 },
        retour: "Tu accroches ta pièce au musée de la prod B avec la date, alors que tu es toujours là. Tout le service comprend la blague. La direction non, et c'est parfait.", flag: "avance2" }
    ]
  },
  {
    id: "prod_essai", service: ["production"],
    titre: "Fin de période d'essai",
    texte: "Deux mois, jour pour jour. Convocation en salle {salle}, vendredi 16h30. On t'annonce que la période d'essai ne sera pas confirmée : ton contrat s'arrête ce soir. Le motif tient en une phrase, il est lu à voix haute. Tu as le temps de dire une chose, une seule, avant que le document soit posé devant toi.",
    choix: [
      { label: "Tu écoutes et tu signes", eff: {}, fin: "licencie", sauf: { reseau: 8 },
        retour: "Signé en huit minutes. Badge rendu à l'accueil. Quelqu'un pose une pièce pour toi au mur du fond la semaine suivante." },
      { label: "Tu demandes une prolongation d'essai", toujours: true, eff: { credibilite: -1, mental: -2, assiduite: 1 },
        retour: "Accordée sans enthousiasme : deux mois de plus, à l'essai, sous surveillance. Ce n'est pas une victoire, c'est un sursis, et un sursis suffit pour l'instant.", flag: "sursis" },
      { label: "Tu demandes le motif par écrit", eff: { credibilite: 1, mental: -2 }, fiche: 1, fin: "licencie", sauf: { credibilite: 3 },
        retour: "Le motif écrit ne tient pas. La période d'essai est prolongée au lieu d'être rompue. Tu as gagné du temps, ce qui est déjà énorme ici." },
      { label: "Tu ressors tes chiffres de production", eff: { technique: 2, mental: -1 }, fin: "licencie", sauf: { technique: 3 },
        retour: "Tes volumes sont au-dessus de la moyenne de l'équipe et tu as les captures. La conversation change de nature en une minute trente.", flag: "chiffres" }
    ]
  },
  {
    id: "prod_convocation", service: ["production"], uniq: false,
    titre: "Convocation",
    texte: "Salle {salle}, sans ordre du jour. Trois retards, ou une erreur de saisie, ou « un problème d'attitude » : le motif varie d'une fois sur l'autre, la convocation non. C'est la quatrième de l'année pour l'équipe et on est en mai. Un avertissement de plus et le dossier passe en rupture.",
    choix: [
      { label: "Tu te défends point par point", eff: { credibilite: 1, mental: -2 }, fiche: 1, fin: "licencie", sauf: { credibilite: 5 },
        retour: "Tu tiens. On te dit que « c'était un simple rappel ». Ce n'était pas un simple rappel.", flag: "tenu" },
      { label: "Tu acceptes l'avertissement sans discuter", eff: { credibilite: -1, mental: -2, assiduite: 1 },
        variantes: [
          { max: { credibilite: 3 }, eff: { mental: -1 },
            retour: "Deuxième avertissement en dix-huit mois. On te le fait remarquer sans hausser la voix, ce qui est pire. Tout le monde ici connaît le compte exact du sien." },
          { min: { credibilite: 7 }, eff: { credibilite: 1, mental: 1 },
            retour: "L'avertissement est posé mais la conversation change de ton au bout de deux minutes : ton travail parle pour toi et la personne en face le sait." }
        ],
        retour: "Avertissement au dossier. Le troisième est le dernier, et tout le monde ici connaît le compte exact du sien." },
      { label: "Tu prends les devants et tu négocies ton départ", eff: { mois: 4 }, fin: "demission",
        retour: "Tu sors par la porte que tu as choisie, ce qui n'arrive presque jamais dans ce service." }
    ]
  },

  /* ─── DISCORD, CUISINE, HORAIRES ──────────────────────────── */
  {
    id: "discord_note", uniq: false,
    titre: "Une note sur Discord",
    texte: "Toute la boîte passe par Discord. Quelqu'un poste une note pour faire rire l'équipe — une vanne sur un dossier, un montage, une capture bien choisie. Ça part vite et ça reste.",
    choix: [
      { label: "Tu enchéris avec une meilleure", eff: { reseau: 4, mental: 2, credibilite: -1 }, fiche: 1, relTous: 1,
        variantes: [
          { ficheMin: 3, eff: { credibilite: -1, mental: -1 },
            retour: "Trente-huit réactions, et une capture d'écran chez quelqu'un dans l'heure. Ton dossier est déjà ouvert : ce message ne fait plus rire de la même manière selon l'étage où on le lit." },
          { min: { reseau: 8 }, eff: { reseau: 1 },
            retour: "Le canal attendait ta réponse. Elle est citée en réunion deux jours plus tard, hors contexte, et tout le monde comprend quand même." }
        ],
        retour: "Trente-huit réactions. C'est ton meilleur moment de la semaine. Le message reste dans l'historique du serveur, et l'historique n'expire jamais.", flag: "vanne" },
      { label: "Tu mets juste une réaction", eff: { reseau: 1, mental: 1 },
        retour: "Un emoji. Ça suffit à être du bon côté sans rien laisser d'écrit. C'est un calcul, même quand ce n'en est pas un." },
      { label: "Tu écris en message privé plutôt", eff: { reseau: 2, mental: 1, technique: 1 },
        retour: "Même vanne, deux personnes, aucune trace sur un canal public. Tu as compris quelque chose que d'autres comprendront plus tard.", flag: "mp" },
      { label: "Tu proposes un canal privé pour l'équipe", eff: { reseau: 3, credibilite: 1, mental: 2 }, ficheDelta: -1, relTous: 1,
        retour: "Créé en dix minutes, adopté en deux jours. Les vannes continuent, hors du regard de la direction. C'est le seul contre-feu qui ait jamais marché.", flag: "canal" },
      { label: "Tu archives les meilleures avant qu'elles disparaissent", eff: { technique: 2, mental: 2, reseau: 1 },
        retour: "Un fichier, chez toi, hors serveur. Il sert de mémoire de l'équipe quand trois personnes partent la même année.", flag: "archive2" }
    ]
  },
  {
    id: "discord_retourne", uniq: false, cond: s => s.fiche >= 2,
    titre: "Capture d'écran",
    texte: "Salle {salle}. On te ressort un message Discord de huit mois. Il était drôle sur le canal ; imprimé en noir et blanc et posé sur la table, il ne l'est plus du tout.",
    choix: [
      { label: "Tu expliques le contexte", eff: { credibilite: 1, mental: -2 },
        retour: "« Le contexte n'excuse pas le fond. » La phrase est notée. Tu comprends que le canal n'a jamais été un espace à vous." },
      { label: "Tu présentes des excuses et tu passes", eff: { mental: -2, reseau: 1 }, ficheDelta: -1,
        retour: "Classé. Tu écris beaucoup moins sur Discord à partir de là. L'équipe aussi, sans que personne l'ait décidé." },
      { label: "Tu demandes sur quel fondement on te l'oppose", eff: { credibilite: 3, mental: -1 }, fiche: 1,
        retour: "Silence, puis passage au point suivant. Tu as eu raison sur la forme. Ton dossier vient de s'épaissir sur le fond.", flag: "fondement" }
    ]
  },
  {
    id: "jeux_maison", uniq: false, cond: s => s.exercice >= 2,
    titre: "Les jeux maison",
    texte: "Quelqu'un a codé un truc pour l'équipe. Un jeu débile, jouable entre midi et deux, avec les noms de la boîte dedans. Ça a tourné pendant des mois et c'est le meilleur moment de l'année.",
    choix: [
      { label: "Tu en fabriques un à ton tour", eff: { technique: 4, reseau: 4, mental: 3, credibilite: -1 }, relTous: 1,
        retour: "Le tien tourne trois mois. Des gens de quatre services y jouent. Ça n'apparaît nulle part et c'est la chose la plus utile que tu aies faite pour l'ambiance.", flag: "jeu" },
      { label: "Tu y joues à fond", eff: { reseau: 3, mental: 3, technique: -1 },
        retour: "Tu es dans le classement. Tu connais désormais des gens de trois services que tu n'aurais jamais croisés autrement." },
      { label: "Tu t'abstiens, c'est le bureau", eff: { technique: 2, assiduite: 1, reseau: -3, mental: -1 },
        retour: "Tu travailles pendant que les autres jouent. Personne ne t'en félicite et tu manques six mois de références internes." }
    ]
  },
  {
    id: "pause_cuisine", uniq: false, cond: s => s.exercice >= 2,
    titre: "9h15 — 10h",
    texte: "L'équipe Projet est à la cuisine. Elle y est tous les matins, du café d'arrivée jusqu'à dix heures. C'est là que les arbitrages se prennent, avant les réunions où ils sont annoncés.",
    choix: [
      { label: "Tu t'y installes tous les matins", eff: { reseau: 4, technique: -2, mental: 2 }, rel: { projet: 2 },
        variantes: [
          { max: { credibilite: 4 }, eff: { credibilite: -1 },
            retour: "Quarante-cinq minutes par jour. On commence à dire de toi que tu es « souvent à la cuisine », et pour l'instant c'est la seule chose qu'on dit de toi." },
          { min: { reseau: 8 }, eff: { credibilite: 2 },
            retour: "Quarante-cinq minutes par jour, cent quatre-vingts heures par an, et trois arbitrages sur quatre qui se décident pendant que tu es dans la pièce." }
        ],
        retour: "Quarante-cinq minutes par jour, cent quatre-vingts heures par an. C'est le meilleur retour sur temps investi de toute la boîte, et ça ne se formule jamais comme ça.", flag: "cuisine" },
      { label: "Tu passes dix minutes puis tu remontes", eff: { reseau: 2, technique: 1 }, rel: { projet: 1 },
        retour: "Assez pour être vu, pas assez pour être dans la conversation qui compte. Le compromis raisonnable coûte les deux tiers du bénéfice." },
      { label: "Tu es à ton poste à 9h15 pile", eff: { technique: 3, assiduite: 2, reseau: -3 }, rel: { projet: -1 },
        retour: "Tu produis pendant que la cuisine décide. Ton dossier est irréprochable et tu n'es dans aucune boucle." }
    ]
  },
  {
    id: "tt_arrange", uniq: false, cond: s => s.exercice >= 3,
    titre: "Un seul jour",
    texte: "L'accord, c'est un jour de télétravail par semaine. Sauf que certains services s'arrangent entre eux et en prennent deux, sans que ce soit posé nulle part. Tout le monde le sait, personne ne l'écrit.",
    choix: [
      { label: "Tu t'arranges comme les autres", eff: { mental: 3, assiduite: -2, reseau: 2 },
        retour: "Deux jours pendant deux ans. Ça tient parce que ton responsable ferme les yeux. Le jour où il change de poste, ça s'arrête du jour au lendemain.", flag: "arrange" },
      { label: "Tu t'en tiens à l'accord", eff: { credibilite: 2, assiduite: 2, mental: -2 },
        retour: "Un jour, le tien, écrit. Tu es le seul à ne pas pouvoir te le faire retirer. C'est moins agréable et beaucoup plus solide." },
      { label: "Tu demandes que la règle soit la même pour tous", eff: { credibilite: 3, reseau: -4, mental: -1 }, fiche: 1, relTous: -1,
        retour: "La règle devient effectivement la même pour tous : un jour, appliqué partout, contrôlé. Deux services te détestent pendant un an et demi.", flag: "egalite" }
    ]
  },
  {
    id: "dossier_direction", cond: s => s.fiche >= 3, uniq: false,
    titre: "Convocation direction",
    texte: "Salle {salle}, et pas avec ton responsable : avec la direction. On te parle d'« attitude générale », de « posture », de « quelqu'un qui remet souvent les choses en question ». Aucun reproche sur ton travail, à aucun moment.",
    choix: [
      { label: "Tu lisses et tu rentres dans le rang", eff: { credibilite: -2, mental: -3, reseau: 1 }, ficheDelta: -3,
        retour: "Tu te tais pendant dix-huit mois. Ça marche : on ne te convoque plus. Trois personnes qui comptaient sur toi arrêtent de te solliciter." },
      { label: "Tu demandes ce qu'on te reproche précisément", eff: { credibilite: 3, mental: -2 }, fiche: 1,
        retour: "Rien de précis n'est formulé, parce qu'il n'y a rien de précis. Tu ressors avec raison et avec un dossier plus épais.", flag: "precis" },
      { label: "Tu fais accompagner l'entretien", eff: { credibilite: 4, reseau: 2, mental: -1 }, fiche: 1, rel: { conformite: 1 },
        retour: "L'entretien change complètement de ton dès qu'il y a un tiers dans la pièce. C'est la leçon la plus rentable de ta carrière.", flag: "accompagne" }
    ]
  },

  /* ─── MISSIONS TRANSVERSES ────────────────────────────────── */
  {
    id: "groupe_travail", uniq: false, cible: true, cond: s => s.exercice >= 4,
    titre: "Groupe de travail avec {cible}",
    texte: "Deux services, un sujet commun, six réunions prévues. Le premier qui tient le compte-rendu tient le sujet, et tout le monde autour de la table le sait déjà.",
    choix: [
      { label: "Tu prends le compte-rendu", sup: 2, eff: { credibilite: 3, technique: 1, mental: -2 }, relCible: 1,
        retour: "Six comptes-rendus, six versions retenues : les tiennes. Ce n'est pas de la manipulation, c'est juste que personne d'autre n'a voulu écrire." },
      { label: "Tu laisses {cible} le tenir", eff: { mental: 2, credibilite: -1 }, relCible: 1,
        retour: "Les arbitrages sont notés dans leurs mots. Tu es d'accord sur le fond à chaque fois et jamais tout à fait sur la formulation." },
      { label: "Tu proposes de le tenir à deux", eff: { reseau: 3, credibilite: 2, mental: -1 }, relCible: 2,
        retour: "Plus long, plus pénible, et le seul format où les deux services signent sans rien renégocier après.", flag: "adeux" }
    ]
  },
  {
    id: "incident", uniq: false, cible: true, cond: s => s.exercice >= 5,
    titre: "L'incident vient de {cible}",
    texte: "Une erreur est remontée jusqu'au client. Elle ne vient pas de chez toi. Mais c'est ton nom qui est sur le dernier mail de la chaîne, et c'est le dernier mail qu'on lit.",
    choix: [
      { label: "Tu rétablis les faits par écrit", eff: { credibilite: 3, mental: -1 }, fiche: 1, relCible: -2,
        retour: "Les faits sont rétablis et personne ne te remercie de les avoir rétablis. {cible} se souvient surtout de la partie où tu les as désignés." },
      { label: "Tu portes le sujet sans désigner personne", eff: { credibilite: 2, reseau: 2, mental: -2 }, relCible: 2,
        retour: "Tu encaisses un reproche qui n'est pas le tien. {cible} le sait, et c'est exactement ce que tu voulais qu'ils sachent.", flag: "encaisse" },
      { label: "Tu documentes en interne sans rien dire", eff: { technique: 2, credibilite: 1 },
        retour: "Le dossier est classé et ta note existe. Elle ressort quatorze mois plus tard, au moment où elle sert à quelque chose.", flag: "dossierpret" }
    ]
  },
  {
    id: "chantier_popodoc", uniq: false, hors: ["production"], cond: s => s.exercice >= 6,
    titre: "Chantier " + BOITE.logiciel,
    texte: "La direction veut une refonte des process autour du logiciel. Un référent par service. La réunion de lancement dure trois heures et se termine sans décision.",
    choix: [
      { label: "Tu te portes volontaire comme référent", sup: 3, eff: { technique: 3, credibilite: 3, mental: -3 }, relTous: 1,
        retour: "Dix-huit mois de réunions et quatre irritants réglés. Le ratio est mauvais et c'est quand même la seule chose qui a bougé cette année-là.", flag: "referent" },
      { label: "Tu envoies une contribution écrite et tu passes", eff: { technique: 2, credibilite: 1, mental: 1 },
        retour: "Trois pages, précises, reprises à moitié. Tu as gagné cent heures de réunion pour la moitié de l'influence." },
      { label: "Tu attends de voir qui s'y colle", eff: { mental: 2, credibilite: -1 }, relTous: -1,
        retour: "Personne ne s'y colle vraiment. Le chantier meurt en douze mois et tout le monde fait comme s'il n'avait jamais existé." }
    ]
  },
  {
    id: "arbitrage_budget", uniq: false, cible: true, cond: s => s.exercice >= 7,
    titre: "Un budget pour un seul service",
    texte: "Une enveloppe, deux demandes : la tienne et celle de {cible}. On vous demande de vous mettre d'accord entre vous, ce qui est une façon élégante de ne pas trancher.",
    choix: [
      { label: "Tu défends la tienne jusqu'au bout", eff: { credibilite: 2 }, sal: 1, relCible: -2,
        retour: "Tu l'obtiens. {cible} passe l'année suivante sans. Ils t'en veulent avec raison et tu recommencerais." },
      { label: "Tu proposes de couper l'enveloppe en deux", eff: { reseau: 2, credibilite: 1, mental: -1 }, relCible: 2,
        retour: "Deux demi-projets au lieu d'un vrai. Personne n'a ce qu'il voulait, tout le monde a quelque chose, et le budget est reconduit l'année d'après." },
      { label: "Tu la laisses à {cible} contre un engagement écrit", eff: { credibilite: 3, reseau: 1, mental: -1 }, relCible: 3,
        retour: "Tu passes ton tour et tu as l'engagement. Il est tenu. C'est le seul pari de ta carrière qui rapporte autant.", flag: "pari" }
    ]
  },
  {
    id: "onboarding_croise", uniq: false, cible: true, cond: s => s.exercice >= 3,
    titre: "Une journée chez {cible}",
    texte: "Une initiative d'immersion : chacun passe une journée dans un autre service. Personne n'y croit, la moitié annule, et ceux qui y vont n'en reviennent pas pareils.",
    choix: [
      { label: "Tu y vas et tu poses des questions", eff: { technique: 2, reseau: 2, credibilite: 1 }, relCible: 2,
        retour: "Tu comprends en huit heures pourquoi {cible} met trois semaines à te répondre. Tu ne reformules plus jamais tes demandes de la même façon.", flag: "immersion" },
      { label: "Tu y vas et tu observes en silence", eff: { technique: 3, mental: 1 }, relCible: 1,
        retour: "Tu repars avec deux idées que tu appliques chez toi sans jamais dire où tu les as prises." },
      { label: "Tu annules, tu as trop de travail", eff: { technique: 1, assiduite: 1, reseau: -1 }, relCible: -1,
        retour: "Tu as effectivement trop de travail. C'est aussi la raison exacte pour laquelle il aurait fallu y aller." }
    ]
  },

  /* ─── DIRECTION ───────────────────────────────────────────── */
  {
    id: "dir_salaires", service: ["direction"], uniq: false, cond: s => s.exercice >= 2,
    titre: "Revue annuelle des salaires",
    texte: "Une enveloppe, cent quarante lignes, et le tableau complet des rémunérations sous les yeux. Tu vois les écarts que personne d'autre ne voit : deux personnes au même poste séparées de neuf mille euros, sans qu'aucun élément du dossier ne l'explique.",
    choix: [
      { label: "Tu rattrapes les écarts injustifiés", eff: { credibilite: 4, mental: 1 }, ficheDelta: -2, relTous: 3,
        retour: "Onze rattrapages, l'enveloppe y passe entièrement, aucune augmentation au mérite cette année. Tes pairs trouvent que tu as « acheté la paix sociale ».", flag: "rattrape" },
      { label: "Tu récompenses ceux qui se sont signalés", eff: { credibilite: 1 }, fiche: 1, relTous: -1,
        retour: "Ceux qui ont demandé obtiennent, ceux qui n'ont rien dit n'ont rien. L'écart de neuf mille passe à onze mille et le mécanisme se reproduit tout seul l'année suivante." },
      { label: "Tu répartis à l'identique pour tout le monde", eff: { mental: 2, credibilite: -1 }, relTous: 1,
        retour: "0,8 % pour chacun. Personne n'est content, personne n'est lésé, et surtout personne ne peut contester. C'est la décision la plus lâche et la plus défendable." },
      { label: "Tu publies la grille en interne", eff: { credibilite: 3, mental: -2 }, ficheDelta: -3, relTous: 4,
        retour: "Deux semaines de tempête, puis un calme qu'aucun séminaire n'avait jamais produit. Tes pairs ne t'adressent plus la parole en comité pendant six mois.", graine: { id: "g_apres_grille", dans: 4 }, flag: "grille" }
    ]
  },
  {
    id: "dir_pair", service: ["direction"], uniq: false, cond: s => s.exercice >= 3,
    titre: "Un de tes pairs dérape",
    texte: "Un autre directeur humilie quelqu'un en réunion élargie. Pas une remarque : une démonstration, devant quinze personnes, sur un sujet qu'il maîtrise mal. Tout le monde regarde la table. Tu es le seul dans la pièce à pouvoir dire quelque chose sans risque.",
    choix: [
      { label: "Tu interviens sur le moment", eff: { credibilite: 4, mental: -1 }, ficheDelta: -1, relTous: 4,
        retour: "Une phrase, calme, qui recadre le sujet sur le fond. La réunion reprend. Quatre personnes t'écrivent le soir. Ton pair ne t'a pas pardonné et ne te le dira jamais.", flag: "intervient" },
      { label: "Tu lui en parles en privé après", eff: { credibilite: 2, reseau: 1 }, relTous: 1,
        retour: "Il reconnaît, s'excuse auprès de toi, et jamais auprès de l'intéressé. Le comportement se reproduit deux fois dans l'année, un peu plus discrètement." },
      { label: "Tu vas voir la personne humiliée", eff: { mental: 1, reseau: 2 }, relTous: 2,
        retour: "Elle te remercie sincèrement. Elle a quand même été humiliée devant quinze personnes et ta visite privée n'a rien réparé de ce qui s'est passé en public." },
      { label: "Tu ne dis rien, ce n'est pas ton périmètre", eff: { mental: 1, credibilite: -2 }, fiche: 1, relTous: -2,
        retour: "Quinze personnes ont vu que personne n'a bougé, toi compris. C'est ce silence-là qu'elles retiennent, plus que le dérapage lui-même." }
    ]
  },
  {
    id: "dir_demission", service: ["direction"], uniq: false, cond: s => s.exercice >= 4,
    titre: "Une démission qui compte",
    texte: "Quelqu'un d'irremplaçable pose sa démission. Tu as son entretien annuel devant toi : « très satisfaisant » trois années de suite, aucune augmentation sur la même période. Tu as signé les trois.",
    choix: [
      { label: "Tu fais une contre-proposition sérieuse", eff: { credibilite: 2, mental: -1 }, ficheDelta: -1, relTous: 2,
        retour: "Elle reste. Il a fallu une démission pour obtenir ce qu'une demande n'obtenait pas, et toute l'équipe en tire la leçon exacte.", flag: "contre" },
      { label: "Tu la laisses partir dignement", eff: { mental: -1, credibilite: 1 }, relTous: 1,
        retour: "Départ propre, passation faite, pot organisé. Le remplacement prend sept mois et coûte trois fois la somme que tu n'avais pas mise." },
      { label: "Tu cherches à comprendre auprès de l'équipe", eff: { credibilite: 3, technique: 2, mental: -2 }, ficheDelta: -1, relTous: 3,
        retour: "Quatre personnes te disent la même chose en des termes différents. Tu écris une note, tu changes deux processus, et les deux départs suivants n'ont pas lieu.", flag: "comprend" },
      { label: "Tu passes au recrutement", eff: { mental: 2, credibilite: -2 }, fiche: 1, relTous: -2,
        retour: "Annonce publiée dans la semaine. L'équipe comprend qu'elle est remplaçable et se comporte en conséquence pendant deux ans." }
    ]
  },
  {
    id: "dir_note", service: ["direction"], uniq: false, cond: s => s.exercice >= 2,
    titre: "La note que tu vas signer",
    texte: "On te soumet un projet de note générale sur le rangement des postes, les gobelets et le respect des horaires de pause. Tu peux la modifier, la signer, ou la faire disparaître : tu es la dernière étape.",
    choix: [
      { label: "Tu la signes telle quelle", eff: { credibilite: 1 }, fiche: 2, relTous: -3,
        retour: "Affichée le lendemain à la machine à café. Quatre-vingt-dix personnes lisent qu'on leur rappelle de jeter leurs gobelets. Personne ne range mieux et tout le monde retient le ton.", flag: "signenote" },
      { label: "Tu la réécris pour qu'elle ne vise personne", eff: { credibilite: 2, mental: 1 }, relTous: 1,
        retour: "Trois phrases neutres au lieu de douze condescendantes. Elle passe inaperçue, ce qui est exactement le résultat recherché par une note de ce type." },
      { label: "Tu demandes qui s'est plaint", eff: { credibilite: 3, technique: 1 }, ficheDelta: -1, relTous: 2,
        retour: "Une seule personne, sur un seul incident, il y a cinq semaines. La note générale disparaît et le problème est réglé en une conversation.", flag: "quiplaint" },
      { label: "Tu la fais afficher avec le nom du service concerné", eff: {}, fiche: 3, relTous: -4,
        retour: "Un service nommément désigné sur une note que toute la boîte lit. C'est le genre de chose dont on se souvient dix ans, et pas de la façon dont tu l'espérais." }
    ]
  },
  {
    id: "dir_budget", service: ["direction"], uniq: false, cible: true, cond: s => s.exercice >= 3,
    titre: "Le budget de {cible}",
    texte: "{cible} demande du renfort depuis deux ans, avec des chiffres qui tiennent. L'arbitrage t'appartient entièrement : personne ne validera ni ne refusera ta décision, tu es le dernier étage.",
    choix: [
      { label: "Tu accordes le poste", eff: { credibilite: 2, mental: 1 }, ficheDelta: -1, relCible: 3,
        retour: "Recrutement lancé. La charge redescend en huit mois et deux arrêts maladie n'ont pas lieu. Ça n'apparaîtra jamais dans aucun bilan.", flag: "accorde" },
      { label: "Tu accordes un mi-temps", eff: { credibilite: 1 }, relCible: 1,
        retour: "La moitié du problème est réglée, ce qui laisse l'autre moitié intacte et l'équipe avec le sentiment très juste d'avoir été à moitié écoutée." },
      { label: "Tu refuses et tu expliques pourquoi", eff: { credibilite: 3, mental: -1 }, relCible: -1,
        retour: "Tu poses tes chiffres à toi sur la table. Ils ne sont pas d'accord mais ils comprennent, et c'est la seule chose que tu leur devais.", flag: "explique" },
      { label: "Tu refuses sans motiver", eff: { mental: 1, credibilite: -3 }, fiche: 1, relCible: -3,
        retour: "« Ce n'est pas prioritaire cette année. » Ils redemanderont l'an prochain avec les mêmes chiffres, et tu répondras la même chose." }
    ]
  },
  {
    id: "dir_client", service: ["direction"], uniq: false, cond: s => s.exercice >= 5,
    titre: "Le client menace de partir",
    texte: "Trente pour cent du chiffre d'affaires au téléphone, très mécontent, sur un dossier où l'équipe a fait exactement ce qui était demandé. Il veut un responsable désigné et il le veut aujourd'hui.",
    choix: [
      { label: "Tu portes la responsabilité toi-même", eff: { credibilite: 4, mental: -3 }, ficheDelta: -1, relTous: 4,
        retour: "Tu encaisses trente minutes désagréables et tu ne redescends rien à l'équipe. Ils l'apprennent quand même, parce que ce genre de chose se sait, et ça change leur année.", flag: "encaisse2" },
      { label: "Tu désignes le chef de projet", eff: { credibilite: -2, mental: 1 }, fiche: 2, relTous: -4,
        retour: "Le client est satisfait d'avoir un nom. Le chef de projet démissionne quatorze mois plus tard et cite cet épisode dans son entretien de départ." },
      { label: "Tu reprends le dossier point par point avec lui", eff: { credibilite: 3, technique: 2, mental: -2 }, sup: 3,
        retour: "Deux heures et demie, hors horaires. L'équipe avait raison sur tout. Le client reste, un peu gêné, et paie sans discuter pendant trois ans.", flag: "pointparpoint" },
      { label: "Tu proposes un geste commercial et tu passes", eff: { mental: 1, credibilite: -1 }, sal: -1,
        retour: "Quinze pour cent offerts sur le trimestre. Le problème n'est pas traité, il est acheté, et il revient au trimestre suivant un peu plus cher." }
    ]
  },
  {
    id: "dir_seul", service: ["direction"], uniq: false, cond: s => s.exercice >= 7,
    titre: "Le déjeuner",
    texte: "Tu descends au Lidl par habitude, comme pendant tes six premières années ici. Les conversations s'arrêtent quand tu arrives et reprennent en plus prudent. Ce n'est pas de l'hostilité, c'est mécanique, et ça ne se réparera pas.",
    choix: [
      { label: "Tu continues à y descendre quand même", eff: { mental: 2, reseau: 2 }, ficheDelta: -1, relTous: 2,
        retour: "Au bout d'un an et demi, ça se détend un peu. Jamais complètement. Tu récupères peut-être un tiers de ce que tu entendais avant.", flag: "descend" },
      { label: "Tu déjeunes avec tes pairs", eff: { credibilite: 2, reseau: -2 }, fiche: 1, relTous: -1,
        retour: "Restaurant, une heure et demie, entre gens qui décident. Tu apprends beaucoup sur ce qui se prépare et plus rien sur ce qui se passe.", flag: "pairs" },
      { label: "Tu déjeunes seul", eff: { mental: -2, technique: 2 },
        retour: "Quarante minutes de calme par jour et une information de terrain qui tombe à zéro en un an. Tu prends tes décisions sur des tableaux à partir de là." },
      { label: "Tu invites quelqu'un d'un service différent chaque semaine", eff: { credibilite: 3, reseau: 3, mental: 1 }, coutMin: 45, sal: -1, ficheDelta: -1, relTous: 3,
        retour: "Un déjeuner par semaine, à tes frais, sans ordre du jour. C'est le meilleur système d'information de la boîte et il te coûte trois mille euros par an.", flag: "invite" }
    ]
  },
  {
    id: "dir_pointage", service: ["direction"], uniq: false,
    titre: "Le fichier des arrivées",
    texte: "Les badges enregistrent les entrées depuis toujours, personne n'avait jamais demandé l'export. On te le pose sur le bureau, trié par salarié, retards surlignés. La colonne la plus fournie est celle des gens qui prennent le RER C.",
    choix: [
      { label: "Tu convoques les cinq plus en retard", eff: { credibilite: 2, mental: -1 }, fiche: 2, relTous: -2,
        retour: "Cinq entretiens, cinq personnes qui expliquent la même chose : les incidents de la ligne. Tu le sais déjà. Tu le notes quand même au dossier, parce que c'est ce qu'on attend du fichier.", flag: "convoque5" },
      { label: "Tu croises avec les horaires de sortie", eff: { technique: 3, credibilite: 3 }, relTous: 1,
        retour: "Les cinq « retardataires » sont aussi les cinq qui partent le plus tard. Tu poses le tableau complet en comité. Deux de tes pairs te répondent que ce n'était pas la question posée, et on passe au point suivant.", flag: "croise" },
      { label: "Tu fais afficher les chiffres par service", eff: { credibilite: 1 }, fiche: 3, relTous: -3,
        retour: "Un tableau affiché près de la machine à café. L'assiduité remonte de 4 % en un mois. Trois personnes démissionnent dans l'année et personne ne fait le lien à voix haute." },
      { label: "Tu ne donnes pas suite", eff: { mental: 2, credibilite: -2 }, ficheDelta: -1, relTous: 2,
        retour: "Le fichier reste sur ton bureau, puis dans un tiroir. On te le redemande deux fois, puis on demande à quelqu'un d'autre.", flag: "tiroir" },
      { label: "Tu proposes des horaires souples à la place", eff: { credibilite: 3, mental: 1 }, ficheDelta: -2, relTous: 3,
        retour: "Tu le décides pour ton périmètre, tu n'as besoin de l'accord de personne. Les retards disparaissent statistiquement en six mois. Tes pairs retiennent surtout que tu as cédé le premier.", flag: "souple" }
    ]
  },
  {
    id: "dir_discord", service: ["direction"], uniq: false,
    titre: "On te transmet une capture",
    texte: "Un message Discord d'un salarié, sorti de son canal et de son contexte, posé sur ton bureau. Ce n'est pas la première. Quelqu'un, quelque part, lit ces canaux à plein temps, et ça n'apparaît dans aucune fiche de poste.",
    choix: [
      { label: "Tu classes sans suite", eff: { mental: 2, credibilite: -1 }, ficheDelta: -1, relTous: 2,
        retour: "Classé. Ça se sait en trois jours, parce que ce genre de chose se sait toujours. Tu gagnes quelque chose qui ne se mesure pas et tu perds quelque chose qui se mesure très bien.", flag: "classe" },
      { label: "Tu convoques la personne", eff: { credibilite: 1, mental: -1 }, fiche: 2, relTous: -2,
        retour: "L'entretien se passe mal et l'ambiance des six mois suivants aussi. Tu as fait exactement ce qu'on attendait de toi, et tu y repenses le soir même." },
      { label: "Tu demandes qui te l'a transmise et pourquoi", eff: { credibilite: 3, mental: -1 }, ficheDelta: -1, relTous: 1,
        retour: "La question n'était pas prévue. La personne qui transmet se met à réfléchir avant de recommencer, et le flux se tarit pendant un an.", flag: "remonte" },
      { label: "Tu demandes un accès permanent aux canaux", eff: { credibilite: 2, technique: 1 }, fiche: 3, relTous: -3,
        retour: "Tu l'obtiens en une demi-journée : il suffisait de le demander, et c'est bien ça le problème. Tu lis tout pendant deux mois puis tu arrêtes. Ce n'est pas le contenu qui est pénible, c'est de savoir qu'eux ne savent pas.", flag: "acces" }
    ]
  },
  {
    id: "dir_pause", service: ["direction"], uniq: false, cond: s => s.exercice >= 2,
    titre: "La pause de 9h15",
    texte: "L'équipe Projet occupe la cuisine tous les matins jusqu'à dix heures. Un de tes pairs a chronométré. Il apporte le chiffre en comité comme s'il s'agissait d'une fuite budgétaire, avec le coût annuel calculé.",
    choix: [
      { label: "Tu fais rappeler les horaires par note", eff: { credibilite: 1 }, fiche: 2, relTous: -2,
        retour: "La pause passe à quinze minutes pendant trois semaines. Les arbitrages qui s'y prenaient migrent vers Discord, où ils sont écrits, donc plus lents, donc plus mauvais." },
      { label: "Tu vas t'asseoir avec eux un matin", eff: { reseau: 3, credibilite: 2, mental: 2 }, ficheDelta: -1, relTous: 3,
        retour: "Quarante-cinq minutes. Tu comprends que trois arbitrages sur quatre s'y décident et qu'ils te font gagner un temps considérable. Tu ne le dis pas en comité.", flag: "assis" },
      { label: "Tu demandes le chiffre inverse", eff: { credibilite: 4, technique: 2 }, ficheDelta: -1, relTous: 1,
        retour: "Combien coûtent les réunions de recadrage, les allers-retours écrits, les décisions prises sans les bonnes personnes ? Le comité passe au point suivant sans répondre.", flag: "inverse" },
      { label: "Tu laisses ton pair porter le sujet", eff: { mental: 1, credibilite: -1 },
        retour: "Il le porte, l'obtient, et le rappelle à chaque comité pendant deux ans. Tu n'as rien fait, ce qui à ce niveau est une décision comme une autre." }
    ]
  },
  {
    id: "dir_recadrage", service: ["direction"], uniq: false, cond: s => s.exercice >= 3,
    titre: "Recadrage sur l'attitude",
    texte: "Son responsable te demande de la recevoir. Son travail est irréprochable. Le reproche porte sur la posture : trop de questions en réunion, trop de demandes par écrit, et une fâcheuse tendance à citer la convention collective. Le mot « revendicatif » est employé deux fois avant que tu aies ouvert le dossier.",
    choix: [
      { label: "Tu fais l'entretien comme demandé", eff: { credibilite: 1, mental: -2 }, fiche: 2, relTous: -2,
        retour: "Quarante minutes sur un ressenti, sans un seul fait. Elle se tait pendant dix-huit mois puis elle démissionne. Tu as tenu le rôle exactement comme on te l'avait décrit.", flag: "recadre" },
      { label: "Tu demandes des faits avant de la recevoir", eff: { credibilite: 3, mental: -1 }, ficheDelta: -1,
        retour: "Il n'y a pas de faits, seulement un ressenti de manager. L'entretien n'a pas lieu. Tes pairs te trouvent « procédurier », mot qui n'avait jamais servi pour l'un d'entre vous.", flag: "faits" },
      { label: "Tu la reçois et tu lui dis la vérité", eff: { credibilite: 2, mental: -1 }, ficheDelta: -2, relTous: 3,
        retour: "Tu lui expliques ce qu'on te demande de lui dire, et pourquoi. Elle te fait confiance jusqu'à la fin. C'est la seule chose de cette année dont tu es fier.", graine: { id: "g_loyaute", dans: 6 }, flag: "verite" },
      { label: "Tu délègues l'entretien à son responsable", eff: { mental: 2, credibilite: -1 }, fiche: 1, relTous: -1,
        retour: "Il le fait moins bien que toi et il en garde le mauvais rôle. Tu as évité l'inconfort en le déplaçant sur quelqu'un d'autre, ce qui est la compétence centrale du poste." }
    ]
  },
  {
    id: "dir_teletravail", service: ["direction"], cond: s => s.exercice >= 4,
    titre: "Reprendre le jour de télétravail",
    texte: "Un pair propose de supprimer le jour à distance. Argument avancé : « on ne sait pas ce qu'ils font ». Aucun indicateur de production n'a bougé depuis sa mise en place, et personne autour de la table ne demande à les voir.",
    choix: [
      { label: "Tu votes pour", eff: { credibilite: 1 }, fiche: 3, relTous: -3,
        retour: "Supprimé en un trimestre. Quatre démissions dans l'année, dont deux profils qu'on cherche encore. Le lien n'est jamais établi officiellement." },
      { label: "Tu demandes les indicateurs", eff: { credibilite: 4, technique: 2 }, ficheDelta: -1, relTous: 2,
        retour: "Ils sont stables ou meilleurs. Le sujet est reporté sine die, ce qui est la seule forme de victoire disponible ici.", flag: "indicateurs" },
      { label: "Tu proposes de l'étendre à deux jours", eff: { credibilite: 2, mental: 1 }, ficheDelta: -2, relTous: 4,
        retour: "Le comité vote contre, à cinq voix contre une. Mais ta proposition circule, et deux services s'arrangent désormais ouvertement en te citant. Tu es devenu une couverture.", flag: "couverture" },
      { label: "Tu ne prends pas position", eff: { mental: 1, credibilite: -2 },
        retour: "Ça passe sans toi. On note que tu n'as pas soutenu, ce qui à ce niveau se lit comme une opposition sans le courage de l'être." }
    ]
  },
  {
    id: "dir_cloison", service: ["direction"], uniq: false,
    titre: "De l'autre côté de la cloison",
    texte: "Tu entends une discussion technique un peu vive dans le bureau d'à côté. Il y a trois ans tu étais dans ce bureau. Tu sais exactement de quoi ils parlent, et tu sais aussi qu'ils se taisent dès que ta porte s'ouvre.",
    choix: [
      { label: "Tu vas voir et tu écoutes vingt minutes", eff: { credibilite: 2, mental: 1 }, ficheDelta: -1, relTous: 2,
        retour: "Ils se taisent en te voyant entrer, puis ils reprennent. C'est la meilleure réunion de ton trimestre et elle n'était pas au planning.", flag: "cloison" },
      { label: "Tu demandes si tout va bien", eff: { credibilite: -1 }, fiche: 1, relTous: -1,
        retour: "« Oui oui. » L'équipe parle moins fort à partir de là. Tu viens de faire exactement ce qu'on te faisait quand tu étais de ce côté-là." },
      { label: "Tu demandes un compte-rendu écrit du sujet", eff: { credibilite: 1, technique: 1 }, fiche: 2, relTous: -2,
        retour: "Tu reçois deux pages prudentes qui ne disent rien de ce que tu as entendu à travers le mur. Le mur était plus informatif que le document." },
      { label: "Tu n'interviens pas", eff: { mental: 1, technique: -1 },
        retour: "Tu n'interviens pas et tu ne sauras jamais. C'est le prix de la position, et personne ne t'avait prévenu qu'il se paierait comme ça." }
    ]
  },
  {
    id: "dir_arbitrage", service: ["direction"], uniq: false, cible: true,
    titre: "Tu tranches sur {cible}",
    texte: "Deux services attendent ta décision depuis onze jours. Les deux ont raison sur leur périmètre. Il n'existe aucune solution qui n'abîme personne, et c'est précisément pour ça que c'est remonté jusqu'à toi.",
    choix: [
      { label: "Tu tranches vite et tu assumes", eff: { credibilite: 3, mental: -2 }, relCible: -1,
        retour: "Décision en une journée, motivée, écrite. La moitié des gens la détestent et personne ne dit qu'elle est arrivée trop tard.", flag: "tranche" },
      { label: "Tu tranches après avoir écouté les deux", eff: { credibilite: 2, reseau: 2, mental: -3 }, relCible: 1,
        retour: "Trois semaines de plus, même décision, deux fois moins de rancune. Le délai était le vrai contenu de l'arbitrage." },
      { label: "Tu renvoies les deux services se mettre d'accord", eff: { mental: 2, credibilite: -3 }, relTous: -1,
        retour: "Ils ne se mettent pas d'accord. Le sujet remonte deux mois plus tard, pourri, et c'est toi qui tranches quand même." }
    ]
  },
  {
    id: "dir_plan", service: ["direction"], cond: s => s.exercice >= 6,
    titre: "Le plan qui attend ta signature",
    texte: "Réduction d'effectifs sur deux services, préparée par le comité. Il manque les signatures, dont la tienne, et sans elles rien ne s'applique. Les chiffres tiennent, la logique tient. Tu connais personnellement onze des personnes concernées et tu sais laquelle vient de prendre un crédit.",
    choix: [
      { label: "Tu signes tel quel", eff: { credibilite: 2, mental: -4 }, fiche: 2, relTous: -2,
        retour: "Signé. Appliqué. Tu ne remets plus les pieds à la cuisine à 9h15, et personne ne t'y attend non plus.", graine: { id: "g_apres_plan", dans: 4 }, flag: "signe" },
      { label: "Tu négocies un plan plus lent", eff: { credibilite: 1, reseau: 2, mental: -2 }, relTous: 1,
        retour: "Dix-huit mois au lieu de six, quatre départs évités par redéploiement. Ça t'a coûté du crédit en haut et ça a tenu.", flag: "ralenti" },
      { label: "Tu refuses de le porter", eff: { credibilite: 4, mental: -1 }, ficheDelta: -3, relTous: 2,
        retour: "Quelqu'un d'autre le porte. Le plan passe quand même. Ton refus est au compte-rendu et tes pairs ne t'ont pas quitté des yeux depuis.", flag: "refuse" }
    ]
  },

  /* ─── PRODUCTION : le mépris plutôt que le dialogue ───────── */
  {
    id: "prod_mepris", service: ["production"], uniq: false, cond: s => s.exercice >= 2,
    titre: "Visite de la direction",
    texte: "Un dirigeant traverse les bureaux de la prod avec un client. Il explique le circuit de production à voix haute, en désignant les écrans du menton, sans s'adresser à personne. Il se trompe sur le délai de validation. Tu as la réponse exacte, tu la sors quarante fois par semaine.",
    choix: [
      { label: "Tu réponds directement au client", eff: { credibilite: 3, technique: 1 }, fiche: 1,
        retour: "Le client te remercie, intéressé. Le dirigeant écourte la visite. On te fait comprendre le lendemain que « ce n'était pas ton rôle ».", flag: "voix" },
      { label: "Tu continues ta mise en page sans lever les yeux", eff: { technique: 2, mental: -2 },
        retour: "Ça dure quatre minutes. Tu penses à autre chose pendant quatre minutes. C'est une compétence que tu as développée ici et que tu ne mettras jamais sur un CV." },
      { label: "Tu corriges après coup auprès de ton responsable", eff: { credibilite: 2, reseau: 1, mental: -1 },
        retour: "Il te dit que tu as raison et qu'il remontera. Il ne remonte pas, parce qu'il sait déjà comment ça serait reçu." }
    ]
  },
  {
    id: "prod_infantilise", service: ["production"], uniq: false, cond: s => s.exercice >= 2,
    titre: "La note affichée",
    texte: "Une note apparaît au-dessus de la machine à café, celle que toute la boîte utilise. Elle rappelle qu'il faut jeter ses gobelets, respecter les horaires de pause et « faire preuve de bon sens ». Elle est adressée nommément à l'équipe de production, et les six autres services la lisent en passant.",
    choix: [
      { label: "Tu la décroches", eff: { mental: 2, reseau: 2, credibilite: -1 }, fiche: 1,
        retour: "Elle est réaffichée le lendemain, plastifiée, au même endroit. Vous êtes quatre à l'avoir décrochée à tour de rôle avant que quelqu'un abandonne." },
      { label: "Tu demandes pourquoi seulement ici", eff: { credibilite: 3, mental: -1 }, fiche: 1,
        retour: "Pourquoi nommer un seul service sur une note que toute l'entreprise lit ? La question n'obtient pas de réponse, mais la note disparaît trois semaines plus tard sans explication.", flag: "pourquoi" },
      { label: "Tu la laisses et tu la montres aux nouveaux", eff: { reseau: 3, mental: 1, technique: -1 },
        retour: "Elle devient une pièce du folklore, au même titre que le gnome. C'est une façon de la désarmer, et c'est la seule qui vous reste." }
    ]
  },

  /* ─── DEV : c'est toi le support ──────────────────────────── */
  {
    id: "dev_support", service: ["dev"], uniq: false,
    titre: "C'est toi qu'on appelle",
    texte: BOITE.logiciel + " plante en enregistrement chez trois personnes de la prod. Elles ont perdu leur matinée. Le ticket arrive chez toi et tu reconnais le code d'erreur : c'est une régression que tu as signalée il y a cinq mois.",
    choix: [
      { label: "Tu corriges dans la journée", sup: 2, eff: { technique: 3, credibilite: 2, mental: -2 }, rel: { production: 3 },
        retour: "Corrigé en quatre heures, déployé le soir. La prod ne saura jamais que c'était toi, et tu ne le diras pas. Eux savent juste que ça remarche.", flag: "corrige" },
      { label: "Tu ressors ton signalement de l'époque", eff: { credibilite: 3, mental: -1 }, fiche: 1,
        retour: "Le ticket d'origine est toujours ouvert, avec la date. Personne ne conteste. Personne ne s'excuse non plus, et la priorisation ne change pas.", flag: "date" },
      { label: "Tu contournes vite fait et tu passes", eff: { technique: 1, mental: 1 }, rel: { production: -1 },
        retour: "Ça remarche. Ça recassera. La prod perdra une autre matinée dans six semaines et ouvrira un autre ticket." }
    ]
  },
  {
    id: "dev_migration", service: ["dev"], uniq: false, cond: s => s.exercice >= 4,
    titre: "La migration, c'est toi qui la fais",
    texte: "Nouvelle version majeure de " + BOITE.logiciel + ". Ce n'est pas une note que tu reçois : c'est un planning que tu écris. Cent vingt personnes vont découvrir lundi matin ce que tu auras décidé vendredi soir.",
    choix: [
      { label: "Tu gardes les anciens raccourcis", sup: 4, eff: { technique: 2, credibilite: 2 }, relTous: 2,
        retour: "Trois jours de travail en plus, invisibles. Personne ne remarque la migration, ce qui est exactement la définition d'une migration réussie.", flag: "raccourcis" },
      { label: "Tu fais propre et tu formes derrière", sup: 4, eff: { technique: 3, reseau: 3, mental: -3 },
        retour: "Deux semaines de flottement, puis c'est meilleur pour tout le monde. Tu passes ces deux semaines à répondre à la même question quarante fois." },
      { label: "Tu déploies et tu envoies la doc", eff: { technique: 2, mental: 1 }, relTous: -2,
        retour: "La doc est juste, complète, et personne ne la lit. Tu passes le mois suivant à expliquer oralement ce qui était écrit page trois.", flag: "doc" }
    ]
  },

  /* ─── NOUVELLES MISSIONS ──────────────────────────────────── */
  {
    id: "salaire_collegue", uniq: false, cond: s => s.exercice >= 3,
    titre: "Tu apprends un chiffre",
    texte: "Une conversation au Lidl dérape et quelqu'un lâche son salaire. Il fait le même travail que toi, il est arrivé après toi, et il est au-dessus de toi de quatre mille euros.",
    choix: [
      { label: "Tu vas demander un alignement", eff: { credibilite: 2, reseau: -1 }, sal: 2, fiche: 1,
        retour: "On te répond que « les situations ne sont pas comparables » sans jamais dire en quoi. Tu obtiens la moitié de l'écart, un an plus tard.", flag: "aligne" },
      { label: "Tu proposes à l'équipe de tout mettre à plat", eff: { reseau: 3, credibilite: 3, mental: -2 }, fiche: 2, relTous: 1,
        retour: "Sept personnes partagent leur chiffre dans un fichier. Les écarts n'ont aucune logique et c'est ça, l'information. Le fichier circule encore.", graine: { id: "g_fuite", dans: 3 }, flag: "transparence" },
      { label: "Tu ne dis rien à personne", eff: { mental: -3 },
        retour: "Tu ne peux plus ne pas le savoir. Ça change ta façon d'accepter les demandes du vendredi soir, et personne ne comprend pourquoi." },
      { label: "Tu t'en sers pour préparer ton départ", eff: { reseau: 2, technique: 1, mental: 1 },
        retour: "Tu sais désormais ce que vaut ton poste. Tu ne l'utilises pas tout de suite, mais tu ne négocieras plus jamais à l'aveugle.", flag: "prixdumarche" },
      { label: "Tu vérifies d'abord si c'est vrai", eff: { technique: 2, credibilite: 1, reseau: 1 },
        retour: "C'était vrai, et l'écart était même plus large. Tu as perdu trois semaines à en douter, ce qui est exactement l'effet recherché par le silence général." }
    ]
  },
  {
    id: "arret_collegue", uniq: false, cond: s => s.exercice >= 4,
    titre: "Arrêt maladie",
    texte: "Une personne de l'équipe s'arrête. Durée annoncée : trois semaines, tout le monde sait que ce sera plus. Sa charge est répartie le jour même, en réunion, sans que le mot « remplacement » soit prononcé une seule fois.",
    choix: [
      { label: "Tu prends la plus grosse part", sup: 5, eff: { technique: 2, credibilite: 2, mental: -4 }, relTous: 1,
        retour: "Tu tiens quatre mois. À son retour, la répartition ne revient jamais tout à fait en arrière : une partie de sa charge est devenue la tienne, définitivement." },
      { label: "Tu demandes un intérim par écrit", eff: { credibilite: 3, mental: 1 }, fiche: 1,
        retour: "Refusé pour raisons budgétaires, par mail. Ce mail devient très utile quatre mois plus tard, quand on cherche à comprendre le retard.", flag: "interim" },
      { label: "Tu proposes de décaler ce qui peut l'être", eff: { credibilite: 2, reseau: 1, mental: 2 },
        retour: "Trois sujets sur huit sont décalés. Le monde ne s'écroule pas. Personne n'en tire la conclusion évidente." },
      { label: "Tu prends ta part et pas plus", eff: { mental: 2, reseau: -2 },
        retour: "Ta part est faite, correctement, dans les temps. Deux collègues se noient à côté et t'en veulent un peu. Tu comprends les deux points de vue." },
      { label: "Tu prends de ses nouvelles", eff: { mental: 1, reseau: 3 },
        retour: "Un message, pas une relance déguisée. C'est la seule personne de la boîte à l'avoir fait, et elle te le rappelle des années après.", flag: "nouvelles" }
    ]
  },
  {
    id: "formation_budget", uniq: false, cond: s => s.exercice >= 3,
    titre: "Un budget formation à consommer",
    texte: "Il reste une enveloppe formation non utilisée. Elle est perdue si personne ne la demande avant le 31. L'information est partie dans un fil Discord noyé sous trente messages.",
    choix: [
      { label: "Tu prends la formation qui te sert vraiment", eff: { technique: 4, mental: 1 },
        retour: "Trois jours, utiles. Tu reviens avec deux méthodes que tu appliques encore cinq ans plus tard.", flag: "forme" },
      { label: "Tu préviens tout le monde avant de prendre la tienne", eff: { reseau: 4, technique: 2 }, relTous: 1,
        retour: "Quatre personnes en profitent. L'enveloppe est consommée à 100 % pour la première fois, ce qui augmente celle de l'année suivante.", flag: "partage" },
      { label: "Tu prends une formation qui prépare ta suite", eff: { technique: 3, reseau: 2 },
        retour: "Elle ne sert à rien à ton poste actuel. Elle sert énormément au poste que tu vises, et c'est bien pour ça que tu l'as prise." },
      { label: "Tu laisses filer, tu n'as pas le temps", eff: { mental: 1, technique: -2 },
        retour: "L'enveloppe est perdue. L'année suivante, elle est réduite parce qu'elle n'avait pas été consommée. C'est un mécanisme qui ne se répare jamais." }
    ]
  },
  {
    id: "panne_reseau", uniq: false, cond: s => s.exercice >= 2,
    titre: "Plus de serveur",
    texte: "Coupure générale depuis 9h30. Plus de fichiers, plus de " + BOITE.logiciel + ", plus de Discord. Cinquante personnes dans les couloirs avec un café, et une échéance client qui n'a pas bougé.",
    choix: [
      { label: "Tu profites pour parler à des gens", eff: { reseau: 4, mental: 2, technique: -1 }, relTous: 1,
        retour: "Quatre heures de conversations que le travail rend normalement impossibles. C'est la meilleure journée de team building de l'année et elle n'était pas prévue.", flag: "panne" },
      { label: "Tu ressors ce que tu as en local", eff: { technique: 3, credibilite: 2, mental: -1 },
        retour: "Tu avais des copies locales, comme toujours. Tu sauves l'échéance et tu confirmes à tout le monde que ta méthode de sauvegarde parallèle était justifiée." },
      { label: "Tu rentres chez toi", eff: { mental: 3, assiduite: -2 },
        retour: "Personne ne peut te reprocher quoi que ce soit et pourtant on te le reproche, deux mois plus tard, à demi-mot, dans un entretien." },
      { label: "Tu attends au bureau sans rien faire", eff: { assiduite: 2, mental: -2 },
        retour: "Sept heures assis devant un écran noir. Tu es présent, comptabilisé, et parfaitement inutile. C'est exactement ce qu'on attendait de toi." }
    ]
  },
  {
    id: "entretien_recrutement", uniq: false, cond: s => s.exercice >= 5,
    titre: "On te demande de faire passer un entretien",
    texte: "Un candidat pour ton équipe, trente minutes, dans une heure. Tu n'as jamais fait ça, tu n'as reçu aucune consigne, et personne ne t'a dit si ton avis comptait vraiment.",
    choix: [
      { label: "Tu lui dis la vérité sur le poste", eff: { credibilite: 2, mental: 2 }, fiche: 1,
        retour: "Il décline. On te le reproche à mots couverts. Six mois plus tard, celui qui a été pris démissionne pour les raisons exactes que tu avais énoncées.", flag: "franc" },
      { label: "Tu vends le poste comme on te l'a vendu", eff: { reseau: 2, credibilite: -2, mental: -2 },
        retour: "Il signe. Tu croises son regard trois mois après et tu sais exactement ce qu'il est en train de comprendre." },
      { label: "Tu poses des questions techniques utiles", eff: { technique: 2, credibilite: 3 },
        retour: "Ton compte-rendu est le seul du processus à contenir des éléments vérifiables. On te redemande pour les recrutements suivants.", flag: "recrute" },
      { label: "Tu dis que tu n'es pas la bonne personne", eff: { mental: 2, reseau: -2, credibilite: 1 },
        retour: "C'était vrai et c'était mal reçu. On te demande quand même six mois plus tard, sans plus de consignes." }
    ]
  },
  {
    id: "fin_annee", uniq: false, cond: s => s.exercice >= 3,
    titre: "Le repas de fin d'année",
    texte: "Restaurant réservé pour toute la boîte, un midi de décembre. Discours de la direction entre le plat et le dessert. Le budget par personne est le même que celui refusé trois fois pour du matériel.",
    choix: [
      { label: "Tu y vas et tu joues le jeu", eff: { reseau: 3, mental: 1 }, relTous: 1,
        retour: "Bon repas, vraie détente, et deux conversations qui débloquent des sujets bloqués depuis septembre." },
      { label: "Tu y vas et tu poses ta question pendant le discours", eff: { credibilite: 3, reseau: -2 }, fiche: 2,
        retour: "Silence dans la salle, réponse évasive, et onze personnes qui viennent te voir au café. La question était la bonne, le moment était le pire — ou le seul.", flag: "discours" },
      { label: "Tu n'y vas pas", eff: { mental: 2, reseau: -3 },
        retour: "Tu travailles pendant que la boîte déjeune. Ton absence est remarquée, la seule à l'être, parce que c'est le seul jour où tout le monde se compte." },
      { label: "Tu y vas et tu pars avant le discours", eff: { mental: 2, reseau: 1, credibilite: -1 },
        retour: "Tu as eu le repas sans le sermon. Trois personnes t'imitent l'année suivante et le discours finit par passer avant le plat." }
    ]
  },
  {
    id: "prod_bat", service: ["production"], uniq: false, cond: s => s.exercice >= 2,
    titre: "Le BAT part à 19h",
    texte: "Une heure après la fermeture, donc une heure que personne ne comptera. Dernière relecture avant impression : trois cents pages de tableaux financiers. Tu repères une incohérence entre le résultat net page 41 et le même chiffre page 212. Le client a validé les deux.",
    choix: [
      { label: "Tu bloques le départ et tu alertes", sup: 2, eff: { credibilite: 4, mental: -2 }, relTous: 1,
        retour: "Deux heures de retard, un chiffre corrigé, une publication réglementaire sauvée. Personne ne te dit merci parce que personne, à part toi, n'a vu passer le risque.", graine: { id: "g_bat", dans: 5 }, flag: "bat" },
      { label: "Tu corriges celui qui te paraît juste", eff: { technique: 2, credibilite: -2 },
        retour: "Tu as corrigé le bon. Tu ne pouvais pas le savoir, et c'est précisément ce qui rend la décision mauvaise même quand elle tombe juste." },
      { label: "Tu signales et tu laisses partir", eff: { technique: 1, mental: 1, credibilite: 1 },
        retour: "Ton mail est horodaté à 18h52. Le document part avec l'erreur. Trois semaines plus tard, ton mail est la seule chose qui te protège." },
      { label: "Tu appelles le chef de projet chez lui", sup: 1, eff: { reseau: -1, credibilite: 3, mental: -1 }, rel: { projet: 1 },
        retour: "Il n'apprécie pas d'être dérangé à 19h. Il apprécie beaucoup, le lendemain, de ne pas avoir à expliquer une erreur publiée." },
      { label: "Tu ne dis rien, tu n'es pas relecteur", eff: { mental: 1, credibilite: -3 },
        retour: "Ce n'est effectivement pas ton rôle. Le document part. On cherchera quand même qui avait le fichier en dernier, et le fichier, c'était toi." }
    ]
  },
  {
    id: "crea_gabarit", service: ["crea"], uniq: false, cond: s => s.exercice >= 3,
    titre: "Le gabarit que tout le monde casse",
    texte: "Tu as construit un gabarit propre pour les documents récurrents. Six mois plus tard, il en circule quatre versions modifiées, chacune par quelqu'un de différent, aucune documentée.",
    choix: [
      { label: "Tu verrouilles le gabarit", eff: { technique: 3, credibilite: 2, reseau: -2 },
        retour: "Plus personne ne casse rien. Deux services te contournent en refaisant tout à la main, ce qui est pire et ne se voit pas.", flag: "verrouille" },
      { label: "Tu formes les quatre personnes", eff: { reseau: 3, technique: 1, mental: -2 }, relTous: 1,
        retour: "Quatre heures. Les quatre versions convergent en trois mois. C'est lent, ça marche, et ça ne se répare qu'une fois." },
      { label: "Tu laisses vivre et tu documentes les écarts", eff: { technique: 2, credibilite: 2 },
        retour: "Ta note recense les quatre variantes et pourquoi elles existent. Deux d'entre elles étaient de meilleures idées que la tienne." },
      { label: "Tu refais tout à chaque fois", eff: { technique: 1, mental: -3 },
        retour: "Tu absorbes le désordre en silence, comme d'habitude. Le problème n'apparaît dans aucun tableau de bord parce que tu le fais disparaître." }
    ]
  },
  {
    id: "conf_audit", service: ["conformite"], uniq: false, cond: s => s.exercice >= 4,
    titre: "Audit externe",
    texte: "Trois jours, deux auditeurs, une salle réquisitionnée. Ils demandent des pièces qui n'existent pas sous la forme demandée. Tu es la seule personne capable de dire pourquoi, et tu es aussi celle qui aurait dû les produire.",
    choix: [
      { label: "Tu dis exactement ce qui manque et pourquoi", eff: { credibilite: 4, mental: -2 }, fiche: 1,
        retour: "Rapport avec réserves. Les réserves sont les tiennes, formulées par toi, et elles débloquent un budget que tu demandais depuis deux ans.", flag: "reserve2" },
      { label: "Tu reconstitues les pièces dans la nuit", sup: 6, eff: { technique: 3, mental: -4, credibilite: 2 },
        retour: "Rapport sans réserve. Personne ne saura jamais ce que ces trois nuits ont coûté, et surtout pas ceux qui décident des effectifs." },
      { label: "Tu laisses la direction répondre", eff: { mental: 2, credibilite: -2 }, relTous: -1,
        retour: "Les réponses données sont approximatives. Les auditeurs le notent. C'est toi qu'on interroge trois mois plus tard sur ces approximations." },
      { label: "Tu prépares les auditeurs à ce qu'ils vont trouver", eff: { credibilite: 3, reseau: 2, mental: -1 },
        retour: "Un audit sans surprise est un audit qui se passe bien. Tu l'as compris avant tout le monde et ça change tous les suivants.", flag: "sanssurprise" }
    ]
  },
  {
    id: "sales_perdu", service: ["sales"], uniq: false, cond: s => s.exercice >= 3,
    titre: "L'appel d'offres perdu",
    texte: "Six semaines de travail, quatre services mobilisés, dossier remis à l'heure. Perdu. Le retour du client tient en deux lignes et ne dit pas pourquoi.",
    choix: [
      { label: "Tu rappelles pour avoir un vrai retour", eff: { credibilite: 3, technique: 2, reseau: 1 },
        retour: "Vingt minutes au téléphone : c'était le délai, pas le prix. Cette information vaut les six semaines, et elle change les trois offres suivantes.", flag: "debrief" },
      { label: "Tu remercies les quatre services par écrit", eff: { reseau: 3, mental: 1 }, relTous: 2,
        retour: "Perdre en équipe et le dire, c'est ce qui fait que les quatre services répondent encore présent la fois d'après." },
      { label: "Tu expliques en interne que la tech a manqué", eff: { credibilite: 1 }, rel: { dev: -2, projet: -1 },
        retour: "C'est en partie vrai et entièrement contre-productif. Deux services te répondent moins vite pendant un an." },
      { label: "Tu passes au dossier suivant", eff: { mental: 1, technique: -1 },
        retour: "Rien n'est analysé, rien n'est appris. L'offre suivante reproduit la même erreur de délai et se perd pareil." }
    ]
  },

  /* ─── GRAINES : ce que d'anciens choix font remonter ───────────
     Ces missions ne sortent jamais au hasard. Elles ne remontent
     que si un choix précis les a plantées, plusieurs exercices avant. */
  {
    id: "g_retrait", graine: true,
    titre: "On te retire un dossier",
    texte: "Un dossier que tu portais depuis dix-huit mois change de main. Aucun motif, aucune annonce : tu l'apprends parce que tu n'es plus dans la boucle de mails. Ta demande écrite de mise en place d'un CSE date d'il y a trois ans et n'a jamais reçu de réponse.",
    choix: [
      { label: "Tu demandes le motif par écrit", eff: { credibilite: 3, mental: -1 }, fiche: 1,
        retour: "« Réorganisation des portefeuilles. » Deux mots pour un dossier de dix-huit mois. Tu gardes le mail, il servira." },
      { label: "Tu le prends comme un signal et tu te tiens à carreau", eff: { mental: -2, credibilite: -1 }, ficheDelta: -2,
        retour: "Tu te tais. Tes dossiers reviennent au bout d'un an. Le mécanisme a parfaitement fonctionné et tu le sais.", flag: "carreau" },
      { label: "Tu relances ta demande, avec l'article", eff: { credibilite: 4, mental: -2 }, fiche: 2,
        retour: "Deuxième courrier, même silence, mais deux collègues cosignent cette fois. La demande existe maintenant à trois noms.", flag: "cosigne" },
      { label: "Tu commences à regarder ailleurs", eff: { reseau: 3, technique: 1 },
        retour: "Tu ne pars pas tout de suite. Mais tu as compris ce que ce poste te coûterait si tu continuais à demander des choses." }
    ]
  },
  {
    id: "g_recommande", graine: true,
    titre: "Un mail que tu n'attendais pas",
    texte: "L'ancien stagiaire que tu avais pris le temps de former écrit. Il est DA quelque part, il recrute, et il pense à toi. Sept ans ont passé et il se souvient précisément de ce que tu lui avais montré.",
    choix: [
      { label: "Tu vas le voir et tu écoutes l'offre", eff: { reseau: 4, credibilite: 2, mental: 3 }, sal: 6,
        retour: "Tu ne pars pas. Tu reviens avec une offre chiffrée dans la poche et une conversation salariale qui se passe très différemment.", flag: "offre" },
      { label: "Tu le remercies et tu restes", eff: { mental: 4, reseau: 2 },
        retour: "Vous déjeunez. C'est la meilleure heure et demie de ton trimestre et elle ne change rien à ta situation, ce qui est très bien." },
      { label: "Tu lui recommandes quelqu'un d'autre", eff: { reseau: 4, credibilite: 2 }, relTous: 2,
        retour: "Tu places une personne de ton service qui étouffait. Elle t'écrira à son tour, dans quelques années.", flag: "chaine" },
      { label: "Tu y vas", eff: {}, fin: "demission", moisMin: 2,
        retour: "Tu poses ta démission le lendemain. Ce que tu as transmis il y a sept ans vient de te sortir d'ici." }
    ]
  },
  {
    id: "g_officiel", graine: true,
    titre: "Ton fichier est devenu officiel",
    texte: "Le contournement que tu avais bricolé pour compenser " + BOITE.logiciel + " est utilisé par neuf personnes. Quelqu'un l'a montré en réunion. On te demande maintenant de le maintenir, de le documenter et de former les autres — en plus du reste.",
    choix: [
      { label: "Tu acceptes et tu demandes du temps dédié", eff: { credibilite: 3, technique: 2 }, fiche: 1,
        retour: "Une demi-journée par semaine, arrachée. Ton bricolage devient un outil interne avec ton nom dans l'en-tête.", flag: "dedie" },
      { label: "Tu acceptes sans rien demander", eff: { technique: 2, reseau: 3, mental: -3 }, sup: 4,
        retour: "Tu maintiens ça sur ton temps pendant des années. C'est devenu critique pour trois services et ça n'existe sur aucune fiche de poste." },
      { label: "Tu le donnes aux dev et tu passes la main", eff: { reseau: 2, technique: -1, mental: 2 }, rel: { dev: 2 },
        retour: "Ils le reprennent, le réécrivent mieux, et l'intègrent au logiciel. Ton nom disparaît du dossier et le problème est réglé pour tout le monde." },
      { label: "Tu refuses de le maintenir", eff: { mental: 2, credibilite: -2, reseau: -2 },
        retour: "Neuf personnes reviennent à la méthode manuelle. Tu avais raison sur le principe et tout le monde a perdu au change." }
    ]
  },
  {
    id: "g_coquille", graine: true,
    titre: "La coquille remonte",
    texte: "Un client rappelle sur un document publié il y a trois ans. Un chiffre faux, dans un tableau, sur une publication réglementaire. La relecture avait été sautée pour tenir un délai que personne ne défendait vraiment. On cherche qui a validé.",
    choix: [
      { label: "Tu assumes", eff: { credibilite: 2, mental: -3 },
        retour: "Tu dis que c'est toi et pourquoi : le délai, la charge, la relecture supprimée. La deuxième partie n'est pas retenue.", flag: "assume" },
      { label: "Tu sors les conditions de l'époque", eff: { credibilite: 3, mental: -2 }, fiche: 2,
        retour: "Volumes, effectifs, délais : tout est documenté et tout te donne raison. Le mot « désolidariser » est employé à ton sujet." },
      { label: "Tu laisses la responsabilité se diluer", eff: { mental: 1, credibilite: -2 },
        retour: "Trois personnes ont touché le fichier, personne n'est désigné. Le dossier se referme et le processus ne change pas d'un pouce." },
      { label: "Tu proposes de remettre la double relecture", eff: { credibilite: 4, technique: 2, mental: -1 }, relTous: 2,
        retour: "Accepté, parce qu'un client a rappelé. Il aura fallu trois ans et une publication fausse pour obtenir ce que tu demandais à l'époque.", flag: "doublerelecture" }
    ]
  },
  {
    id: "g_tt_reprise", graine: true,
    titre: "La personne qui avait signé est partie",
    texte: "Ton accord de télétravail était écrit et signé. Celui qui l'avait signé a changé de poste. Son successeur t'annonce que « les accords individuels vont être harmonisés » et te demande de repasser à un jour.",
    choix: [
      { label: "Tu ressors le document signé", eff: { credibilite: 4, reseau: -2 }, fiche: 1,
        retour: "Un accord écrit et signé ne s'harmonise pas comme ça, et il le sait. Tu gardes tes deux jours et tu es désormais « le cas particulier ».", flag: "papier" },
      { label: "Tu négocies un jour et demi", eff: { credibilite: 1, reseau: 1, mental: -1, assiduite: 1 },
        retour: "Compromis sans base légale, tenable tant que la personne reste. Tu recommenceras cette conversation dans trois ans." },
      { label: "Tu acceptes de repasser à un jour", eff: { mental: -3, assiduite: 2, reseau: 1 },
        retour: "Tu cèdes un droit écrit sans qu'on ait eu à le contester juridiquement. C'était exactement le pari de la personne en face." },
      { label: "Tu demandes que l'harmonisation s'applique à tous", eff: { credibilite: 3, reseau: -3 }, fiche: 2, relTous: -1,
        retour: "Deux services qui s'arrangeaient discrètement perdent leur arrangement. Tu as gagné le principe et deux ans de rancune." }
    ]
  },
  {
    id: "g_oral", graine: true,
    titre: "L'accord verbal n'existe plus",
    texte: "Tes horaires décalés avaient été accordés à l'oral, jamais écrits. On te demande aujourd'hui de justifier pourquoi tu arrives à 9h45. La personne qui avait dit oui n'est plus là et le mot « oral » ne figure dans aucun système.",
    choix: [
      { label: "Tu redemandes, par écrit cette fois", eff: { credibilite: 3, mental: -1 },
        retour: "Accordé, écrit, daté. Il aura fallu perdre l'accord une fois pour obtenir le seul format qui tienne.", flag: "ecritcette" },
      { label: "Tu reprends les horaires normaux", eff: { assiduite: 3, mental: -3 },
        retour: "Lever quarante minutes plus tôt, tous les jours, pendant des années. Personne ne saura jamais que tu avais eu le droit de ne pas le faire." },
      { label: "Tu continues comme si de rien n'était", eff: { assiduite: -2, credibilite: -2, mental: 1 },
        retour: "Ça tient six mois, puis la ligne apparaît dans un entretien, sans contexte, sous la forme d'un reproche." },
      { label: "Tu retiens la leçon pour tout le reste", eff: { credibilite: 2, technique: 2 },
        retour: "À partir de là, tu ne quittes plus une conversation sans un mail récapitulatif. C'est fastidieux et ça ne te reprendra plus.", flag: "recap" }
    ]
  },
  {
    id: "g_exclu", graine: true,
    titre: "La réunion à laquelle tu n'étais pas",
    texte: "Une décision te concernant s'est prise sans toi. Ce n'est pas une punition : simplement, tu n'es plus dans la liste de ceux qu'on pense à inviter. Tu avais décliné un afterwork il y a trois ans et l'écart s'est creusé de lui-même depuis.",
    choix: [
      { label: "Tu demandes à être dans la boucle", eff: { credibilite: 2, reseau: 2 },
        retour: "« Ah mais bien sûr, c'était un oubli. » C'en était un, sincèrement, et c'est le plus inquiétant." },
      { label: "Tu recommences à venir aux afterworks", eff: { reseau: 4, mental: -2, assiduite: -1 }, coutMin: 30,
        retour: "Trois mois pour revenir dans les listes. Le mécanisme est bête, il est réel, et il ne s'annonce jamais.", flag: "reviens" },
      { label: "Tu construis ton réseau autrement", eff: { credibilite: 2, technique: 2, reseau: 1 }, relTous: 1,
        retour: "Cafés, déjeuners, sujets de travail. C'est plus lent que le bar et ça ne dépend pas de ta disponibilité un jeudi 19h.", flag: "autrement" },
      { label: "Tu t'en accommodes", eff: { mental: 2, reseau: -2 },
        retour: "Tu travailles bien, tu es peu consulté, et tu l'acceptes. C'est un vrai choix que personne ne lira comme tel." }
    ]
  },
  {
    id: "g_bat", graine: true,
    titre: "On te fait relire les autres",
    texte: "L'incohérence que tu avais bloquée à 19h a fait du bruit en interne. Depuis, on te fait passer les documents sensibles des autres avant impression. Ce n'est pas dans ta fiche de poste, ça ne s'accompagne d'aucune revalorisation, et personne ne t'a demandé si tu voulais.",
    choix: [
      { label: "Tu acceptes et tu fais reconnaître le rôle", eff: { credibilite: 4, technique: 2, mental: -2 }, sal: 3, fiche: 1,
        retour: "Tu obtiens le titre de relecteur référent et la prime qui va avec. Il a fallu une erreur évitée pour créer un poste qui manquait depuis dix ans.", flag: "relecteur" },
      { label: "Tu acceptes sans rien demander", eff: { credibilite: 2, technique: 3, mental: -3 }, sup: 4,
        retour: "Tu relis tout, gratuitement, en plus. Zéro erreur publiée pendant quatre ans, et personne ne saura jamais que c'était grâce à toi." },
      { label: "Tu formes deux personnes à le faire", eff: { credibilite: 3, reseau: 3, technique: 1 }, relTous: 2,
        retour: "Trois relecteurs au lieu d'un. Le jour où tu t'arrêtes, la chaîne ne casse pas. C'est la seule chose intelligente à faire et c'est la moins gratifiante.", flag: "troisyeux" },
      { label: "Tu refuses, ce n'est pas ton travail", eff: { mental: 2, credibilite: -1, reseau: -2 },
        retour: "C'est exact. Une erreur repart en publication onze mois plus tard et coûte très cher à quelqu'un d'autre." }
    ]
  },
  {
    id: "g_controle", graine: true,
    titre: "Le contrôle tombe",
    texte: "Contrôle externe sur l'exercice où tu avais bloqué un dossier non conforme. Le blocage t'avait coûté trois semaines très désagréables et personne ne t'en avait remercié. L'auditeur pose exactement la question qui aurait mal fini.",
    choix: [
      { label: "Tu sors le dossier et la chronologie", eff: { credibilite: 4, mental: 2 }, relTous: 2,
        retour: "Rien à signaler sur ce point. Ta décision de l'époque est la seule raison pour laquelle cette phrase peut être écrite.", flag: "justifie" },
      { label: "Tu laisses la direction répondre", eff: { credibilite: 1, mental: 1 },
        retour: "Elle répond correctement, sans savoir qu'elle doit cette réponse à quelqu'un qui s'était fait détester trois semaines pour ça." },
      { label: "Tu profites pour demander des moyens", eff: { credibilite: 3, mental: -1 }, sal: 2, fiche: 1,
        retour: "Le moment est parfaitement choisi et tout le monde le sait. Tu obtiens un poste et une réputation d'opportuniste.", flag: "moment" },
      { label: "Tu fais inscrire ce qui reste non conforme", eff: { credibilite: 4, mental: -2 }, fiche: 2, relTous: -1,
        retour: "Deux réserves de plus au rapport. Elles débloquent un budget et ferment définitivement deux portes internes.", flag: "reserve3" }
    ]
  },
  {
    id: "g_fidele", graine: true,
    titre: "Le client se souvient",
    texte: "Le client à qui tu avais refusé d'annoncer une fonctionnalité inexistante revient. Il a consulté trois concurrents, il est resté, et il demande explicitement à travailler avec toi. Il en donne la raison à voix haute devant deux personnes.",
    choix: [
      { label: "Tu prends le dossier", eff: { credibilite: 3, reseau: 2, mental: 1 }, sal: 3,
        retour: "Le plus gros contrat de ton année, obtenu six ans plus tôt en disant non. Personne dans la boîte ne fera jamais ce lien.", flag: "recolte" },
      { label: "Tu fais valoir la méthode en interne", eff: { credibilite: 4, reseau: -1 }, fiche: 1, relTous: 1,
        retour: "Tu montres, chiffres en main, que la franchise rapporte. La note est lue, saluée, et rien ne change dans les argumentaires.", flag: "methode" },
      { label: "Tu associes le service technique", eff: { reseau: 3, credibilite: 2 }, rel: { dev: 3 },
        retour: "Tu emmènes un dev au rendez-vous. Le client obtient des réponses exactes et signe plus large que prévu.", flag: "duo" },
      { label: "Tu passes le dossier à un junior avec toi", eff: { reseau: 2, credibilite: 3, mental: 1 }, relTous: 2,
        retour: "Il apprend en direct qu'on peut dire non et garder le client. C'est la seule façon dont ça se transmet.", flag: "transmet" }
    ]
  },
  {
    id: "g_budget", graine: true,
    titre: "Le budget que tu avais chiffré",
    texte: "Les trente et un jours par an perdus en rafistolages, tu les avais documentés. Quatre ans plus tard, quelqu'un ressort ta note en comité et le budget est débloqué. On te propose de piloter le chantier.",
    choix: [
      { label: "Tu prends le pilotage", eff: { credibilite: 4, technique: 2, reseau: 2, mental: -4 }, sup: 5,
        retour: "Dix-huit mois. Livré. Les trente et un jours annuels tombent à quatre. Ta note d'il y a quatre ans est citée dans le bilan de projet.", flag: "pilote" },
      { label: "Tu le fais piloter par quelqu'un que tu formes", eff: { credibilite: 3, reseau: 4, technique: 1 }, relTous: 2,
        retour: "Elle pilote, tu couvres. Elle est excellente et elle ne serait jamais arrivée là sans que quelqu'un lui ouvre la porte.", flag: "ouvre" },
      { label: "Tu demandes que ta paternité soit écrite", eff: { credibilite: 3, reseau: -2 }, fiche: 1, sal: 2,
        retour: "Inscrite au compte-rendu. Certains trouvent ça mesquin. Quatre ans de note ignorée, c'est aussi une donnée." },
      { label: "Tu laisses filer, tu es passé à autre chose", eff: { mental: 2, credibilite: -1 },
        retour: "Le chantier se fait sans toi, moins bien, et personne ne se souvient d'où venait le chiffrage." }
    ]
  },
  {
    id: "g_fuite", graine: true,
    titre: "Le fichier des salaires a circulé",
    texte: "Les sept salaires que vous aviez mis à plat entre vous sont sortis du cercle. Le fichier a été transmis, retransmis, et il est arrivé en haut. On ne cherche pas encore qui l'a créé, mais on cherche.",
    choix: [
      { label: "Tu assumes l'initiative", eff: { credibilite: 4, mental: -2 }, fiche: 3, relTous: 3,
        retour: "Tu dis que c'est toi et que parler de son salaire n'est interdit par rien. C'est exact. Ton dossier vient de doubler d'épaisseur.", flag: "assumefuite" },
      { label: "Tu laisses le fichier être anonyme", eff: { mental: -2, credibilite: 1 },
        retour: "Personne n'est désigné. Deux personnes du groupe sont convoquées quand même, au hasard, et tu ne dis rien pendant ces deux entretiens." },
      { label: "Tu t'en sers pour demander une grille officielle", eff: { credibilite: 4, reseau: 2, mental: -3 }, fiche: 3, relTous: 4,
        retour: "Le sujet est sur la table et il ne redescendra plus. Une grille apparaît trois ans plus tard, incomplète, mais elle existe.", flag: "grilledemande" },
      { label: "Tu conseilles au groupe de se taire", eff: { mental: 1, reseau: 2, credibilite: -2 },
        retour: "L'affaire s'éteint en six semaines. Les écarts, eux, sont maintenant connus de sept personnes et ça ne se referme pas." }
    ]
  },
  {
    id: "g_apres_plan", graine: true, service: ["direction"],
    titre: "Quatre ans après le plan",
    texte: "Tu croises une des personnes que le plan avait sortie. Elle travaille ailleurs, mieux payée, et elle te salue normalement. C'est plus désagréable que si elle t'avait ignoré.",
    choix: [
      { label: "Tu vas lui parler", eff: { mental: 2, credibilite: 1 }, ficheDelta: -1,
        retour: "Vingt minutes. Elle ne t'en veut pas, ce qui ne te soulage pas. Tu rentres au bureau et tu regardes ton effectif différemment.", flag: "recroise" },
      { label: "Tu la salues et tu passes", eff: { mental: -2 },
        retour: "Tu y penses trois jours. Puis moins. Puis à chaque comité où le mot « effectifs » est prononcé." },
      { label: "Tu revois ta position sur le prochain plan", eff: { credibilite: 2, mental: 1 }, ficheDelta: -2, relTous: 2,
        retour: "Le suivant, tu le négocies. Redéploiement plutôt que sortie sur six postes. Tes pairs notent que tu as changé.", flag: "revoit" },
      { label: "Tu te dis que c'était le bon calcul", eff: { credibilite: 1, mental: -1 }, fiche: 1,
        retour: "Elle va mieux qu'avant, la boîte va mieux qu'avant, les chiffres te donnent raison. Tu répètes ça pendant des années." }
    ]
  },
  {
    id: "g_apres_grille", graine: true, service: ["direction"],
    titre: "Ce que la grille a changé",
    texte: "Quatre ans après la publication de la grille des salaires. Le turnover a baissé de neuf points, les demandes d'augmentation individuelles ont presque disparu, et tes pairs ne t'ont jamais reparlé de cet épisode.",
    choix: [
      { label: "Tu fais chiffrer l'effet et tu le présentes", eff: { credibilite: 4, technique: 2 }, relTous: 2,
        retour: "Neuf points de turnover valent trois recrutements par an. Le comité écoute, reconnaît, et ne généralise pas.", flag: "chiffre2" },
      { label: "Tu proposes de l'étendre à la direction", eff: { credibilite: 3, mental: -2 }, ficheDelta: -3, relTous: 4,
        retour: "Publier vos salaires à vous. La proposition ne survit pas à la réunion. Elle est citée pendant des années comme le moment où tu es allé trop loin.", flag: "extension" },
      { label: "Tu n'y touches plus, ça marche", eff: { mental: 2, credibilite: 1 },
        retour: "La grille vit sa vie, personne ne la remet en cause, et elle finit par avoir l'air d'avoir toujours existé." }
    ]
  },
  {
    id: "g_loyaute", graine: true, service: ["direction"],
    titre: "Elle est encore là",
    texte: "La personne à qui tu avais dit la vérité sur ce qu'on te demandait de lui dire est toujours dans la boîte, six ans après. Elle est devenue indispensable à son service. Et quand elle a besoin d'un arbitrage, c'est toi qu'elle vient voir, en sautant deux niveaux.",
    choix: [
      { label: "Tu continues à la recevoir directement", eff: { credibilite: 2, reseau: 3, mental: 2 }, ficheDelta: -1, relTous: 3,
        retour: "Son responsable n'aime pas. Les décisions sont meilleures et plus rapides. Tu arbitres en connaissance de cause, ce qui devient rare à ton niveau.", flag: "porteouverte" },
      { label: "Tu la renvoies vers la voie hiérarchique", eff: { credibilite: 1, mental: -1 }, relTous: -1,
        retour: "Tu respectes l'organigramme. Tu perds la seule source d'information non filtrée qui te restait." },
      { label: "Tu institutionnalises la porte ouverte pour tous", eff: { credibilite: 3, reseau: 4, mental: -2 }, ficheDelta: -2, relTous: 4,
        retour: "Deux heures par semaine, sans rendez-vous, tous services. Douze personnes viennent la première année. Tes pairs appellent ça de la démagogie.", flag: "ouverte" },
      { label: "Tu lui proposes de monter", eff: { credibilite: 3, reseau: 2 }, relTous: 2,
        retour: "Elle refuse : elle ne veut pas devenir toi. C'est la réponse la plus honnête qu'on t'ait faite depuis que tu as changé de côté.", flag: "refusemonter" }
    ]
  }
];

const BADGES = {
  captures:  "Archive les alertes SNCF",
  oral:      "Accord verbal, aucune trace",
  ticket:    "Ticket toujours en cours d'analyse",
  parallele: "Tient l'outil officieux",
  formateur: "Forme l'étage gratuitement",
  intitule:  "A obtenu un titre, pas un salaire",
  impro:     "A improvisé devant un directeur",
  porte:     "A demandé la porte",
  cse:       "A réclamé un CSE par écrit",
  mutation:  "A changé de service",
  levier:    "Sait se servir d'une offre",
  brouillon: "Lettre toujours en brouillon",
  mentor:    "A formé quelqu'un",
  process:   "A supprimé une étape inutile",
  tt:        "Télétravail écrit et signé",
  raccourci: "A rogné sur les contrôles",
  defense:   "A défendu un collègue",
  peur:      "A vérifié ses propres pointages",
  prenoms:   "A cité les prénoms en réponse à tous",
  ecrit:     "A obtenu un plan écrit",
  soir:      "S'est formé après 21h",
  decline:   "A décliné un afterwork",
  compte:    "A compté ses heures",
  formalise: "A formalisé un avantage",
  bricolage: "Maintient un contournement",
  source:    "Est remonté à la source",
  silence:   "Ne dit plus rien devant personne",
  quandmeme: "A demandé quand même",
  collectif: "A fédéré une demande",
  planning:  "A fait passer par le planning",
  "62":      "62 demandes hors périmètre documentées",
  refonte:   "A chiffré une refonte",
  arbitrage: "A obtenu un arbitrage écrit",
  arbitre:   "A fait sauter une échéance",
  renfort:   "A écrit l'argumentaire d'un poste",
  bloque:    "A bloqué un dossier signé",
  reserves:  "A posé des réserves écrites",
  chiffre:   "A chiffré le risque évité",
  note:      "A documenté l'intenable",
  autonome:  "Répond technique sans les dev",
  quatorze:  "A entendu l'histoire quatorze fois",
  refus:     "A refusé d'annoncer l'inexistant",
  copie:     "Met les bonnes personnes en copie",
  traduit:   "Traduit la technique à la direction",
  demenage:  "A fait déménager son équipe",
  propre:    "A refait le module proprement",
  dette:     "A chiffré la dette technique",
  refonte2:  "A porté la refonte de " + BOITE.logiciel,
  irritants: "A corrigé les huit irritants",
  outil:     "A codé l'outil que personne n'a demandé",
  terrain:   "Est allé voir la production",
  tournee:   "A payé la tournée du Monop",
  gnome:     "Gardien de la légende du gnome",
  ticket_gnome: "A ouvert un ticket sur le gnome",
  enquete:   "Sait la vérité sur le gnome",
  avance:    "A posé sa pièce au musée avant de partir",
  archive:   "A photographié le musée de la prod B",
  compromis: "A fait perdre tout le monde à parts égales",
  direct:    "Va s'expliquer en direct",
  contourne: "S'est construit son propre circuit",
  chiffres:  "Avait gardé ses captures d'écran",
  tenu:      "A tenu une convocation",
  vanne:     "A posté la vanne de l'année sur Discord",
  mp:        "Fait ses vannes en message privé",
  fondement: "A demandé sur quel fondement",
  jeu:       "A codé un jeu pour l'équipe",
  cuisine:   "Membre permanent de la pause de 9h15",
  arrange:   "S'arrangeait pour un deuxième jour de TT",
  egalite:   "A exigé la même règle pour tous",
  precis:    "A demandé un reproche précis",
  accompagne:"Ne va plus en entretien seul",
  sursis:    "A obtenu un sursis d'essai",
  adeux:     "Tient les comptes-rendus à deux",
  encaisse:  "A encaissé pour un autre service",
  dossierpret: "Garde un dossier prêt",
  referent:  "Référent chantier " + BOITE.logiciel,
  pari:      "A cédé un budget contre un engagement tenu",
  immersion: "A passé une journée dans un autre service",
  cloison:   "Écoute encore de l'autre côté de la cloison",
  tranche:   "Tranche vite et assume",
  classe:    "A classé une capture sans suite",
  remonte:   "A demandé qui transmettait",
  signe:     "A signé le plan",
  ralenti:   "A ralenti le plan",
  refuse:    "A refusé de porter le plan",
  voix:      "A répondu au client par-dessus la direction",
  pourquoi:  "A demandé pourquoi seulement à la prod",
  corrige:   "Corrige pour la prod sans le dire",
  date:      "Garde la date de ses signalements",
  raccourcis:"A gardé les anciens raccourcis",
  doc:       "Écrit une doc que personne ne lit",
  aligne:    "A demandé un alignement de salaire",
  transparence: "A mis les salaires à plat",
  prixdumarche: "Connaît le prix de son poste",
  interim:   "A demandé un intérim par écrit",
  nouvelles: "Prend des nouvelles des arrêtés",
  forme:     "A consommé son budget formation",
  partage:   "A prévenu tout le monde du budget",
  panne:     "A profité de la panne pour parler",
  franc:     "Dit la vérité aux candidats",
  recrute:   "Fait passer les entretiens techniques",
  discours:  "A posé sa question pendant le discours",
  bat:       "A bloqué un BAT à 19h",
  verrouille:"A verrouillé le gabarit",
  reserve2:  "A fait inscrire ses réserves à l'audit",
  sanssurprise: "Prépare les auditeurs",
  debrief:   "Rappelle toujours après une perte",
  marche:    "Fait ses réunions en marchant au Monop",
  moquette:  "A demandé le remplacement de la moquette",
  canal:     "A monté le canal privé de l'équipe",
  archive2:  "Archive les vannes hors serveur",
  negocieTT: "A négocié du télétravail plutôt qu'un salaire",
  couloir:   "Pose ses questions dans les couloirs",
  heuressup: "15 heures supplémentaires non payées",
  accroche:  "A dépassé le record d'ancienneté de la prod",
  sorti:     "Est sorti de la prod par le haut",
  referent2: "A arraché le poste de référent",
  dehors:    "A découvert sa valeur à l'extérieur",
  avance2:   "A accroché sa pièce au musée de son vivant",
  convoque5: "A convoqué les cinq plus en retard",
  croise:    "A croisé les pointages avec les sorties",
  tiroir:    "Laisse les fichiers de flicage au tiroir",
  souple:    "A obtenu des horaires souples",
  acces:     "A demandé un accès permanent aux canaux",
  assis:     "Va s'asseoir à la pause de 9h15",
  inverse:   "A demandé le chiffre inverse",
  recadre:   "A mené un recadrage sans un seul fait",
  faits:     "Exige des faits avant de convoquer",
  verite:    "A dit à la personne ce qu'on lui demandait de dire",
  indicateurs: "A exigé les indicateurs avant de trancher",
  couverture: "Sert de couverture aux services",
  ssi_bloc:  "A bloqué l'outil que tout le monde utilisait",
  ssi_phish: "A monté le faux phishing",
  ssi_droits:"A fait le ménage dans les droits d'accès",
  ssi_incident: "A géré l'incident sans chercher de coupable",
  rattrape:  "A rattrapé les écarts de salaire injustifiés",
  grille:    "A publié la grille des salaires",
  intervient:"Est intervenu contre un pair en réunion",
  contre:    "A retenu quelqu'un par une contre-proposition",
  comprend:  "A cherché à comprendre un départ",
  signenote: "A signé la note sur les gobelets",
  quiplaint: "A demandé qui s'était plaint",
  accorde:   "A accordé un poste demandé depuis deux ans",
  explique:  "Motive ses refus",
  encaisse2: "A encaissé le client à la place de l'équipe",
  pointparpoint: "A repris le dossier avec le client",
  descend:   "Descend encore au Lidl",
  pairs:     "Déjeune avec ses pairs",
  invite:    "Invite un service différent chaque semaine",
  carreau:   "S'est tenu à carreau après un retrait de dossier",
  cosigne:   "A fait cosigner sa demande",
  offre:     "A une offre extérieure dans la poche",
  chaine:    "A recommandé quelqu'un à son tour",
  dedie:     "A arraché du temps dédié pour son outil",
  assume:    "A assumé une erreur publiée",
  doublerelecture: "A fait rétablir la double relecture",
  papier:    "Avait gardé le document signé",
  ecritcette: "A tout refait par écrit",
  recap:     "Envoie un récapitulatif après chaque échange",
  reviens:   "Est revenu aux afterworks par calcul",
  autrement: "S'est construit un réseau hors du bar",
  relecteur: "Relecteur référent, titre et prime",
  troisyeux: "A formé deux relecteurs de plus",
  justifie:  "A justifié un blocage devant un contrôle",
  moment:    "Sait choisir son moment",
  reserve3:  "A fait inscrire ce qui restait non conforme",
  recolte:   "A récolté un contrat gagné en disant non",
  methode:   "A chiffré ce que rapporte la franchise",
  duo:       "Emmène un dev en rendez-vous client",
  transmet:  "A montré à un junior qu'on peut dire non",
  pilote:    "A piloté le chantier qu'il avait chiffré",
  ouvre:     "A ouvert la porte à quelqu'un d'autre",
  assumefuite: "A assumé le fichier des salaires",
  grilledemande: "A obtenu une grille officielle",
  recroise:  "Est allé parler à celle qu'il avait sortie",
  revoit:    "A négocié le plan suivant",
  chiffre2:  "A chiffré l'effet de la transparence",
  extension: "A proposé de publier les salaires de la direction",
  porteouverte: "Reçoit en sautant les niveaux",
  ouverte:   "A institutionnalisé la porte ouverte",
  refusemonter: "S'est entendu dire non par loyauté"
};

/* Le musée de la prod B : ce que laissent ceux qui partent.
   Piochée au hasard quand la carrière se termine mal. */
const MUSEE = [
  "un plan de la sortie de secours annoté « raccourci »",
  "une capture d'écran encadrée d'un message d'erreur de " + BOITE.logiciel,
  "un ticket de caisse Lidl de 1,79 €, punaisé, daté de ton dernier midi",
  "un post-it « je reviens dans 5 min » collé depuis quatorze mois",
  "un dessin du gnome, au feutre, signé et daté",
  "une tasse ébréchée avec un prénom qui n'est pas le tien",
  "ton tableau des congés de l'année où tu n'en as posé aucun",
  "un badge d'accès désactivé, scotché au mur",
  "un organigramme où quatre cases sur six ont été rayées",
  "la photo de ton équipe d'arrivée, six personnes, dont une seule est encore là"
];

const FINS = {
  burnout:   { tampon: "ARRÊT MALADIE",       texte: "Tu ne t'es pas arrêté à temps, le corps l'a fait pour toi. Le poste est reposté avant ton retour." },
  licencie:  { tampon: "LICENCIEMENT",        texte: "Motif tenant en une ligne, procédure tenant en trois semaines. Ton badge est désactivé le vendredi à 17h." },
  absences:  { tampon: "LICENCIÉ POUR RETARDS", texte: "Le RER C a eu le dernier mot. Aucun des retards n'était de ton fait, tous étaient dans ton dossier." },
  revendicatif: { tampon: "LICENCIÉ POUR ATTITUDE", texte: "Aucun reproche n'a jamais porté sur ton travail. Le dossier ne parle que de posture, de ton et d'attitude générale, et il est très épais." },
  demission: { tampon: "DÉMISSION",           texte: "Trois mois de brouillon, onze minutes de réponse. Tu récupères ton mug le dernier jour et personne ne sait quoi dire." },
  carriere:  { tampon: "FIN DE CARRIÈRE",     texte: "Pot de départ en salle de réunion, discours correct, cadeau bien choisi. Tu es le seul à savoir ce que ça a coûté." },
  doyen:     { tampon: "DOYEN DE LA PRODUCTION", texte: "Cinq ans. Tu es la personne la plus ancienne du service, et personne dans l'histoire de la prod n'a jamais tenu plus longtemps. On te présente aux nouveaux comme une curiosité, jamais comme une référence." },
  survivant: { tampon: "TOUJOURS LÀ",         texte: "Tu as vu passer quatre directions, trois réorganisations et deux versions du logiciel. Tu es la mémoire de la boîte et ce n'est écrit nulle part." },
  direction: { tampon: "PASSÉ DIRECTION",     texte: "Ton bureau est celui d'à côté maintenant. Tu entres parfois sans frapper. Tu t'entends le faire." },
  ecarte:    { tampon: "ÉCARTÉ PAR SES PAIRS", texte: "Personne ne t'a licencié : ça ne se fait pas à ce niveau. On t'a retiré tes dossiers un par un, on a cessé de t'inviter, et un jour ton avis n'a plus été demandé. Tu n'as jamais été jugé trop dur. Tu as été jugé trop tendre." },
  regne:     { tampon: "TOUJOURS EN PLACE",   texte: "Vingt-deux exercices de l'autre côté de la cloison. Tu as vu passer quatre générations d'opérateurs et tu ne connais le prénom d'aucun. Ton dossier à toi n'a jamais existé." }
};

EVENEMENTS.push(...EVENEMENTS_LORE, ...EVENEMENTS_VARIE);
Object.assign(BADGES, BADGES_LORE);
Object.assign(FINS, FINS_LORE);

export { BOITE, SALLES, SERVICES, ORDRE_DIFFICULTE, CREATION, EVENEMENTS, BADGES, MUSEE, FINS };
