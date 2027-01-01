// ═══ Carrières plus variées (31 déc. 2026) ═══
// Dans une même carrière : jamais deux fois la même situation, et les situations d'un même thème sont espacées.
// Classée : à partir de VARIE_DES seulement, pour que tout l'étage joue la même carrière le jour de la mise en ligne.
export const VARIE_DES = '2027-01-02';

const c = (label, eff, retour, plus = {}) => ({ label, eff, retour, ...plus });
const ev = (id, titre, texte, choix, plus = {}) => ({ id, titre, texte, choix, v3: true, ...plus });
const dir = (id, titre, texte, choix, plus = {}) => ev(id, titre, texte, choix, { service: ['direction'], ...plus });
const des = (n) => (s) => s.exercice >= n;

// Thèmes : 5 exercices au moins entre deux situations du même thème, 3 au plus dans une carrière
// (les légendes « etrange » reviennent plus vite et sans plafond : il en faut 5 pour la fin LÉGENDE)
export const ecart = (t) => (t === 'etrange' ? 2 : 5), parTheme = (t) => (t === 'etrange' ? 99 : 3);
const LISTES = {
  rer: 'rer_interrompu rer_quotidien terminus greve_transports',
  popodoc: 'popodoc_plante popodoc_maj chantier_popodoc prod_file prod_expert dev_support dev_migration dev_dette dev_refonte',
  repas: 'lidl monop frigo kongstrong periple_dejeuner pause_cuisine fin_annee dir_seul dir_pause',
  fete: 'seminaire teambuilding secret_santa jeux_maison projet_afterwork fin_annee pot_depart',
  teletravail: 'teletravail tt_arrange fantome g_tt_reprise g_oral dir_teletravail',
  formation: 'formation_budget form_slides form_webinaire form_incendie form_quiz form_arrivant nouveau_venu',
  rse: 'rse_gourdes rse_tout rse_rapport sales_rse',
  reunion: 'chaine reunion_lancement salles comite_pilotage groupe_travail manager_1758',
  papier: 'note_service prod_infantilise dir_note sales_formulaire',
  voisins: 'entraide friction incident onboarding_croise arbitrage_budget groupe_travail',
  discord: 'discord_note discord_retourne dir_discord',
  paie: 'salaire_collegue entretien_annuel g_fuite dir_salaires',
  panne: 'panne_reseau imprimante ascenseur',
  sante: 'jour_carence arret_collegue mal_de_dos',
  etrange: 'gnome chien_voisine criminel_wc danse_secte chaussette mapysse pomelo_or terrasse',
  bat: 'prod_bat crea_bat14 g_bat prod_depot prod_doc_caler',
  porte: 'conf_porte dev_mur dir_cloison couloir_direction prod_mepris',
};
export const THEMES = {};
for (const [t, ids] of Object.entries(LISTES)) for (const id of ids.split(' ')) (THEMES[id] ||= []).push(t);

// Une convocation qui revient n'est pas la même convocation : chaque situation a sa suite
export const SUITES = { prod_convocation: ['prod_convocation', 'prod_convocation_2', 'prod_convocation_3'], dossier_direction: ['dossier_direction', 'dossier_direction_2'] };

export const EVENEMENTS_VARIE = [
  /* ─── SUITES ─── */
  ev('prod_convocation_2', 'Convocation, deuxième tasse', 'Salle {salle} encore. Même chaise, même carafe vide. Cette fois il y a un tableau imprimé, avec tes heures d’arrivée surlignées en deux couleurs. Personne n’explique la deuxième couleur.', [
    c('Tu demandes ce que veut dire la deuxième couleur', { credibilite: 1, mental: -2 }, 'Silence, puis : « c’est indicatif ». Tu repars avec une copie du tableau. Elle te servira.', { fiche: 1, fin: 'licencie', sauf: { credibilite: 5 } }),
    c('Tu signes et tu retournes à ton poste', { credibilite: -1, mental: -2, assiduite: 1 }, 'Quatre minutes, porte comprise. Ton remplaçant était déjà assis à ta place, « juste au cas où ».'),
    c('Tu viens avec la liste des dossiers que tu as rattrapés', { credibilite: 2, technique: 1, mental: -3 }, 'Dix-neuf dossiers, avec les dates. Le tableau repart dans sa pochette. On te remercie « pour ton éclairage ».'),
    c('Tu proposes de partir, à tes conditions', { mois: 4 }, 'Ils avaient prévu une heure. Ça en prend dix minutes. Tu es la première personne du service à sourire en sortant de cette salle.', { fin: 'demission' }),
  ], { service: ['production'], suite: true }),
  ev('prod_convocation_3', 'Ta chaise habituelle', 'Troisième convocation. À l’accueil, on t’indique la salle {salle} sans que tu demandes. La personne en face a changé, le dossier non : elle le découvre en même temps que toi.', [
    c('Tu lui racontes toute l’histoire, depuis le début', { credibilite: 2, mental: -2 }, 'Elle prend des notes. À la fin, elle barre une ligne du dossier. Une seule, mais c’était la bonne.', { fin: 'licencie', sauf: { credibilite: 4 } }),
    c('Tu dis que tu connais le chemin de la sortie', { mental: 2, credibilite: -2 }, 'La blague tombe à plat, puis quelqu’un rit. L’entretien se termine là. L’avertissement part quand même par courrier.', { fiche: 1 }),
    c('Tu demandes un écrit pour chaque reproche', { credibilite: 2, mental: -1, reseau: -1 }, 'Il n’y en a aucun de daté. La convocation devient « un point d’étape », et le point d’étape n’a pas de suite.', { fiche: 1 }),
    c('Tu poses ta démission sur la table', { mois: 2 }, 'Elle était prête depuis la première convocation. Tu n’as eu qu’à changer la date.', { fin: 'demission' }),
  ], { service: ['production'], suite: true }),
  ev('dossier_direction_2', 'La direction, encore', 'Salle {salle}. On commence par te dire que « ce n’est pas une convocation ». Il y a pourtant ton dossier sur la table, et il a pris de l’épaisseur : quelqu’un y a mis des intercalaires.', [
    c('Tu demandes à lire le dossier', { credibilite: 3, mental: -2 }, 'Refus poli, puis gêne, puis photocopies. La moitié des pages parlent de quelqu’un d’autre. L’autre moitié n’est pas signée.', { fiche: 1 }),
    c('Tu proposes un sujet sur lequel travailler ensemble', { credibilite: 1, reseau: 2, mental: -2 }, 'On ne s’y attendait pas. Tu repars avec un groupe de travail et un dossier plus mince. Les intercalaires, eux, sont restés.', { ficheDelta: -2 }),
    c('Tu promets d’être plus discret', { credibilite: -2, mental: -2 }, 'Tu tiens parole. En réunion, on finit par te demander si tu es toujours là.', { ficheDelta: -3 }),
  ], { suite: true, cond: (s) => s.fiche >= 3 }),

  /* ─── COMMUNS ─── */
  ev('ascenseur', 'Entre le deuxième et le troisième', 'L’ascenseur s’arrête avec toi, quelqu’un de {cible} et un chariot de cartons. Le bouton d’alarme sonne dans le vide. Une voix enregistrée te remercie de ta patience.', [
    c('Tu discutes pour passer le temps', { reseau: 3, mental: 1 }, 'Quarante minutes. Tu apprends plus sur {cible} qu’en trois ans de réunions, et tu gardes un numéro direct.', { relCible: 2 }),
    c('Tu ouvres ton ordi sur le chariot', { technique: 2, credibilite: 1, mental: -2 }, 'Tu termines un dossier entre deux étages. L’histoire fait le tour de la boîte, avec un peu d’admiration et beaucoup d’inquiétude.'),
    c('Tu prends l’escalier jusqu’à la fin de ta carrière', { mental: 2, assiduite: -1 }, 'Quatre étages, deux fois par jour. Tu arrives essoufflé partout, mais tu arrives.'),
  ], { cible: true }),
  ev('greve_transports', 'Préavis pour jeudi', 'Un train sur cinq annoncé. Un mail interne rappelle que « chacun prend ses dispositions ». Personne ne sait lesquelles.', [
    c('Tu organises un covoiturage', { reseau: 3, assiduite: 1, mental: -1 }, 'Quatre services dans une voiture de cinq places. À l’arrivée, deux conflits de planning sont réglés et un troisième a commencé.', { relTous: 1 }),
    c('Tu dors chez un collègue la veille', { assiduite: 2, reseau: 1, mental: -1 }, 'Canapé, chat, réveil à 6h. Tu es à l’heure et tu sens la litière. On ne remarque que l’un des deux.'),
    c('Tu poses ta journée', { mental: 3, credibilite: -1 }, 'Le mouvement est levé mercredi soir. Ta journée, elle, reste posée.'),
  ], { cond: (s) => s.exercice >= 2 && s.rerFacteur > 0 }),
  ev('demenagement_bureaux', 'On change les bureaux de place', 'Un plan circule. Ton poste passe à côté des toilettes, de l’imprimante et de la porte. « C’est provisoire. » Le précédent plan provisoire date de sept ans.', [
    c('Tu négocies la fenêtre', { mental: 3, reseau: -2, credibilite: 1 }, 'Tu l’obtiens. Quelqu’un d’autre a donc la porte, et il sait très bien pourquoi.'),
    c('Tu acceptes, et tu écoutes tout ce qui passe', { reseau: 3, mental: -2 }, 'Toute la boîte passe devant toi deux fois par jour. En six mois, tu sais tout avant tout le monde.'),
    c('Tu refais le plan toi-même', { technique: 2, credibilite: 2, mental: -1 }, 'Trois versions, une échelle correcte et zéro poste devant les toilettes. Ton plan est adopté sous un autre nom.'),
  ], { cond: des(4) }),
  ev('mal_de_dos', 'La chaise', 'Ta chaise descend toute seule, d’un centimètre par heure. À 17h, ton menton est au niveau du clavier. Ton dos a commencé à prendre des notes.', [
    c('Tu demandes une chaise neuve', { credibilite: -1, mental: 2, assiduite: 1 }, 'Formulaire, devis, comité. Elle arrive onze mois plus tard. Elle monte toute seule.'),
    c('Tu échanges avec une chaise vide', { mental: 2, reseau: -1 }, 'Elle n’était pas vide, son propriétaire était en congés. Il a reconnu sa chaise au bruit.'),
    c('Tu prends rendez-vous chez le kiné', { mental: 3, assiduite: -2 }, 'Dix séances. Il te demande ce que tu fais dans la vie, tu montres ta position, il dit « ah ».'),
  ], { cond: des(5) }),
  ev('pot_depart', 'Un départ de plus', 'Trente ans de maison, un gobelet de mousseux tiède et un chèque cadeau. On te demande de dire un mot, parce que « toi, tu le connaissais bien ».', [
    c('Tu racontes la vraie anecdote', { reseau: 3, credibilite: -1, mental: 1 }, 'Rires dans le fond, sourires crispés devant. La personne qui part te serre la main plus longtemps que les autres.'),
    c('Tu lis la carte à voix haute', { credibilite: 1, reseau: 1 }, '« Bonne continuation » écrit vingt-deux fois, et un dessin. C’est le dessin qu’il a gardé.'),
    c('Tu récupères ses dossiers et ses secrets', { technique: 3, mental: -1 }, 'Une clé, un carnet, et la liste des gens à appeler quand rien ne marche. Il n’y avait que des prénoms.'),
  ], { cond: des(4) }),
  ev('stage_troisieme', 'Un stagiaire de troisième', 'Une semaine, quatorze ans, un carnet. Il te suit partout et pose des questions simples. « Et ça, ça sert à qui ? »', [
    c('Tu réponds honnêtement', { mental: 2, credibilite: 1, reseau: 1 }, 'Pour deux tâches sur cinq, tu n’as pas trouvé la réponse. Tu as arrêté de les faire. Personne ne l’a signalé.'),
    c('Tu lui confies un vrai travail', { technique: 1, reseau: 2, mental: -1 }, 'Il le termine avant midi et demande la suite. Son rapport de stage est plus clair que ta fiche de poste.'),
    c('Tu lui fais visiter tous les services', { reseau: 3, technique: -1 }, 'Il conclut que « tout le monde attend quelqu’un ». Son professeur lui a mis dix-huit.', { relTous: 1 }),
  ], { cond: des(2) }),

  /* ─── DIRECTION ─── */
  dir('dir_consultant', 'Le cabinet de conseil', 'Trois consultants, six semaines, une présentation de quatre-vingt-dix pages. La conclusion reprend mot pour mot ce que ton équipe dit depuis deux ans. La facture, non.', [
    c('Tu cites ton équipe devant le comité', { credibilite: 2, reseau: 3 }, 'Un silence, puis quelqu’un demande pourquoi on a payé. Bonne question. Elle ne figure pas au compte rendu.', { ficheDelta: -1, relTous: 2 }),
    c('Tu laisses le mérite au cabinet', { credibilite: 3, reseau: -2 }, 'Le plan passe sans discussion, puisqu’il vient de l’extérieur. Ton équipe reconnaît ses propres phrases dans la diapo 41.', { fiche: 1, relTous: -1 }),
    c('Tu demandes une remise', { technique: 2, credibilite: 1, mental: -1 }, 'Accordée, contre un témoignage client. Ta photo est maintenant dans leur brochure.'),
  ]),
  dir('dir_open_space', 'Supprimer les cloisons', 'On te propose de passer tout l’étage en bureaux partagés. Le tien resterait fermé, « pour la confidentialité ».', [
    c('Tu ouvres aussi le tien', { reseau: 3, mental: -3 }, 'Tu n’as plus jamais fini une phrase au téléphone. En échange, les gens ont recommencé à te parler.', { ficheDelta: -1, relTous: 2 }),
    c('Tu valides, porte fermée', { credibilite: 2, reseau: -3 }, 'Dans la semaine, quarante casques antibruit sont commandés. Tu les signes un par un.', { fiche: 2, relTous: -2 }),
    c('Tu demandes l’avis des équipes', { credibilite: 1, reseau: 2, mental: -1 }, 'Quatre-vingt-six pour cent contre. Le projet devient une plante verte par rangée. Tout le monde a gagné quelque chose.', { relTous: 1 }),
  ]),
  dir('dir_stagiaire', 'Le neveu du client', 'Un client important aimerait que son neveu « découvre le métier ». Il n’a pas de date de début, pas de date de fin et déjà un avis sur le logo.', [
    c('Tu le prends', { credibilite: 2, reseau: -2 }, 'Il arrive à 11h avec une idée. Trois services se le renvoient jusqu’à l’été. Le contrat est renouvelé.', { fiche: 1, relTous: -1 }),
    c('Tu le fais passer par le recrutement normal', { credibilite: 2, mental: -1, reseau: 1 }, 'Il ne vient pas à l’entretien. Le client te remercie : il cherchait lui aussi une façon de le savoir.', { ficheDelta: -1 }),
    c('Tu l’envoies en Production', { technique: 1, mental: 1 }, 'Il reste, et il est bon. Personne n’avait envisagé cette possibilité.', { rel: { production: -1 } }),
  ]),
  dir('dir_slogan', 'Les nouvelles valeurs', 'Un atelier a produit quatre valeurs pour la boîte : Audace, Agilité, Authenticité, et une quatrième que personne ne retrouve. Elles seront collées sur le mur de l’entrée. On attend ta validation.', [
    c('Tu valides les quatre', { credibilite: 1, reseau: -1 }, 'Le mur est posé avec un emplacement vide. Les visiteurs y voient une cinquième valeur : l’humilité.', { fiche: 1 }),
    c('Tu demandes le budget de l’autocollant', { technique: 2, credibilite: 2 }, 'Le prix de deux écrans et d’une chaise. Tu fais acheter les écrans et la chaise.', { ficheDelta: -1, relTous: 2 }),
    c('Tu laisses les équipes voter', { reseau: 2, mental: 2, credibilite: -1 }, '« Pause » arrive en tête avec soixante-dix voix. Tu gardes la feuille dans ton tiroir.', { ficheDelta: -1, relTous: 1 }),
  ]),
  dir('dir_machine_cafe', 'La machine à café', 'Le contrat de la machine arrive à échéance. Remplacement à l’identique, modèle supérieur, ou suppression. C’est le seul dossier de l’année que tout l’étage suit en direct.', [
    c('Tu prends le modèle supérieur', { reseau: 3, credibilite: -1, mental: 1 }, 'On te salue par ton prénom dans le couloir. Aucune de tes autres décisions n’avait eu cet effet.', { ficheDelta: -1, relTous: 3 }),
    c('Tu supprimes la machine', { credibilite: 1, mental: -3 }, 'L’économie est réelle et tient sur une ligne. La procession jusqu’au Monop’ aussi : vingt-cinq minutes, deux fois par jour.', { fiche: 3, relTous: -4 }),
    c('Tu reconduis à l’identique', { technique: 1 }, 'Elle rend toujours la monnaie en gobelets. On n’en parle plus jusqu’au prochain contrat.'),
  ]),
  dir('dir_anonyme', 'Le courrier sans signature', 'Une lettre glissée sous ta porte. Deux pages précises, datées, sans une insulte. Elle parle de quelqu’un que tu as nommé.', [
    c('Tu enquêtes discrètement', { technique: 2, mental: -2, credibilite: 1 }, 'Tout est vrai, à une date près. Tu sais maintenant une chose que tu ne peux plus ignorer, et qui te vise un peu.'),
    c('Tu reçois la personne concernée', { credibilite: 3, mental: -2 }, 'Une heure difficile. Elle change deux ou trois choses. La deuxième lettre dit simplement merci.', { ficheDelta: -1, relTous: 1 }),
    c('Tu cherches qui l’a écrite', { reseau: -3 }, 'Tu compares des écritures pendant une semaine. Tout l’étage l’a su le premier jour. Il n’y a plus eu de lettre, ni rien d’autre.', { fiche: 3, relTous: -3 }),
  ], { cond: des(3) }),
  dir('dir_photo', 'La photo officielle', 'Page « Notre équipe » du site. Le photographe te demande de croiser les bras et de regarder l’avenir. L’avenir est une issue de secours.', [
    c('Tu croises les bras', { credibilite: 2, mental: -1 }, 'La photo est utilisée partout pendant onze ans. Tu vieillis, elle non. On te demande parfois si tu es de la famille.'),
    c('Tu exiges que tout le monde y soit', { reseau: 3, credibilite: 1, mental: -1 }, 'Cent quarante portraits, trois jours. Quarante personnes découvrent leurs collègues grâce au site.', { ficheDelta: -1, relTous: 2 }),
    c('Tu envoies une photo de vacances', { mental: 3, credibilite: -2 }, 'Lunettes de soleil, crevette au premier plan. Le trafic de la page a triplé.'),
  ]),
  dir('dir_ancien', 'Un ancien demande à revenir', 'Il était parti fâché, il y a six ans. Il a vu ailleurs. Il te demande si « c’est toujours pareil », avec dans la voix quelque chose qui espère que oui.', [
    c('Tu le reprends, mieux payé', { credibilite: 2, technique: 2 }, 'Il est opérationnel en deux jours. Ceux qui étaient restés font le calcul, et le résultat ne leur plaît pas.', { relTous: -1 }),
    c('Tu lui dis la vérité', { reseau: 2, mental: 1 }, '« Oui, à part la machine à café. » Il rit, il hésite, il ne revient pas. Il t’envoie deux clients.'),
    c('Tu demandes d’abord à son ancienne équipe', { credibilite: 1, reseau: 3, mental: -1 }, 'Ils disent oui à une condition : qu’on règle enfin ce qui l’avait fait partir. C’était raisonnable. C’est fait.', { ficheDelta: -1, relTous: 2 }),
  ], { cond: des(5) }),
  dir('dir_chiffre', 'Un chiffre qui ne tombe pas juste', 'La veille du conseil, une ligne du bilan interne est fausse. Pas de beaucoup. Assez pour que tu l’aies vue, pas assez pour que quelqu’un d’autre la voie.', [
    c('Tu le dis en ouvrant la séance', { credibilite: 3, mental: -2 }, 'Dix minutes désagréables. Pendant les deux heures suivantes, plus personne ne vérifie tes autres chiffres.'),
    c('Tu fais corriger dans la nuit', { technique: 2, reseau: -2, mental: -1 }, 'Trois personnes rappelées à 21h. Le document est juste. Elles ont posé leur vendredi, toutes les trois.', { fiche: 1, relTous: -1 }),
    c('Tu ne dis rien', { mental: -3, credibilite: 1 }, 'Personne n’a rien vu. Tu relis cette ligne tous les ans, au même moment, pour vérifier qu’elle est toujours fausse.', { fiche: 1 }),
  ], { cond: des(2) }),
  dir('dir_noms', 'Un prénom', 'Dans l’ascenseur, quelqu’un te dit bonjour par ton prénom. Tu réponds bonjour. Il travaille ici depuis huit ans et tu ne sais pas comment il s’appelle.', [
    c('Tu lui demandes', { reseau: 3, mental: 1 }, 'Il s’appelle comme toi. Il attendait depuis huit ans que tu le remarques.', { ficheDelta: -1, relTous: 1 }),
    c('Tu apprends le trombinoscope', { technique: 1, reseau: 2, mental: -1 }, 'Un soir par service. Le lendemain, tu salues tout le monde par son nom. Deux personnes ont eu peur.', { relTous: 2 }),
    c('Tu dis « bonjour, chef »', { credibilite: -1, mental: 1 }, 'Il sourit. Le soir même, tout l’étage s’appelle « chef ». Tu ne sauras jamais si c’est affectueux.'),
  ], { cond: des(3) }),
];
