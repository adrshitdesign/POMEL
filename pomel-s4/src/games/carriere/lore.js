// ═══ Lore commun avec le TCG Pomel (30 déc. 2026) ═══
// Tout ce qui est ici est « nouveau » (v2) : ça n'entre en carrière classée qu'à partir de NOUVEAU_DES,
// pour que tout l'étage joue la même carrière le jour de la mise en ligne.
// flag leg_* : légende croisée (voir LEGENDES). Un Tunnel est un événement comme un autre, pas une jauge (choix d'Adr).
// Formation et RSE : des collègues qu'on croise, pas des services jouables (choix d'Adr).
export const NOUVEAU_DES = '2027-01-01';

const c = (label, eff, retour, plus = {}) => ({ label, eff, retour, ...plus });
const ev = (id, titre, texte, choix, plus = {}) => ({ id, titre, texte, choix, v2: true, ...plus });
const des = (n) => (s) => s.exercice >= n;

// Les légendes de la maison : les croiser remplit l'album, et 5 dans une même carrière ouvrent une fin.
export const LEGENDES = {
  leg_gnome: 'Le Gnome des Moquettes', leg_chien: 'Le Chien de la Voisine', leg_voisine: 'La Voisine de la Terrasse', leg_criminel: 'Le Criminel des WC',
  leg_secte: 'La Danse de la Secte', leg_chaussette: 'La Chaussette Parlante', leg_manager: 'Le Manager de 17h58', leg_fantome: 'Le Télétravailleur Fantôme',
  leg_expert: 'L’Expert POPOdoc', leg_mickey: 'Les Bruits de Mickey', leg_imprimante: 'L’Imprimante Maudite', leg_olivier: 'Olivier de la CGT',
  leg_mapysse: 'Mapysse', leg_pomelo: 'Le Pomelo d’Or',
};
export const SEUIL_LEGENDE = 5;

export const LEGENDES_ANCIENNES = { gnome: 'leg_gnome' };

export const EVENEMENTS_LORE = [
  /* ─── LES TUNNELS ─── */
  ev('tunnel_pile', 'Cinq Tunnels en même temps', 'Merci de traiter avant demain. Merci de traiter avant demain. Merci de traiter avant demain. Ils sont tous prioritaires, comme les quatorze autres. Il n’y a plus de place sur ton bureau pour le café.', [
    c('Tu traites tout, dans l’ordre d’arrivée', { technique: 3, mental: -4, credibilite: 2 }, 'Tout est traité un dimanche à 23h. Le lundi matin, il y en a deux nouveaux. Quelqu’un a remarqué que tu répondais vite.', { sup: 8 }),
    c('Tu demandes lequel est vraiment prioritaire', { credibilite: 3, reseau: -1, mental: 1 }, 'Silence. Puis : « les cinq ». Tu renvoies la question par écrit, avec les cinq dates. Trois Tunnels disparaissent sans explication.', { fiche: 1 }),
    c('Tu en fais glisser deux vers {cible}', { mental: 2, credibilite: -1 }, '« Le planning a glissé. » Phrase parfaite : personne n’a rien fait, et pourtant ils ne sont plus chez toi.', { relCible: -2 }),
    c('Tu les laisses vieillir', { mental: 2, credibilite: -3 }, 'Au bout de six semaines, quatre n’avaient plus d’objet. Le cinquième était celui du client.'),
  ], { cond: des(3) }),
  ev('manager_1758', '17h58', 'Il apparaît à 17h58, manteau encore sur le dos, sans qu’on l’ait vu de la journée. « Juste un petit truc rapide. » Personne ne sait s’il a une maison. La science n’a pas tranché.', [
    c('Tu prends le petit truc rapide', { reseau: 2, credibilite: 1, mental: -2 }, 'Il n’était ni petit ni rapide. Tu repars à 20h10. Lui était toujours là.', { sup: 2, flag: 'leg_manager' }),
    c('Tu as déjà ton manteau, toi aussi', { mental: 2, reseau: -1 }, 'Vous vous regardez, manteau contre manteau. Il recule d’un pas. Tu descends par l’escalier pour ne pas l’attendre à l’ascenseur.', { flag: 'leg_manager' }),
    c('Tu lui demandes où il habite', { mental: 3, credibilite: -1, reseau: 1 }, 'Il cherche. Longtemps. Il finit par dire « pas loin ». Tu n’aurais pas dû voir ses yeux à ce moment-là.', { flag: 'leg_manager' }),
    c('Tu lui réponds le lendemain, par écrit', { credibilite: 2, technique: 1 }, 'Le sujet n’était plus urgent. Il ne l’avait jamais été. Tu gardes la méthode.', { flag: 'demain' }),
  ], { cond: des(2), hors: ['direction'] }),
  ev('reunion_lancement', 'La réunion de lancement du lancement', 'Invitation reçue : « Point de préparation de la réunion de lancement ». Salle {salle}, neuf participants, aucun ordre du jour. Une seconde invitation reporte la première, pour mieux la préparer.', [
    c('Tu y vas et tu prends des notes', { reseau: 2, technique: 1, mental: -2 }, 'Quatre pages de notes. À la relecture, elles contiennent un seul verbe d’action, et c’est « reporter ».'),
    c('Tu proposes d’en faire un mail', { credibilite: 3, reseau: -1, mental: 1 }, 'C’était un mail. Le mail a reçu quarante-sept réponses. À tous.', { flag: 'mail' }),
    c('Tu acceptes l’invitation et tu ne viens pas', { mental: 3, reseau: -1 }, 'Personne n’a remarqué ton absence. Tu découvres que quatre autres personnes avaient fait pareil. La réunion s’est très bien passée.'),
  ], { uniq: false }),
  ev('salles', 'Latte, Expresso ou Cappuccino', 'Il te faut une salle dans dix minutes. Latte : douce, tiède, on n’en sort jamais avec une décision. Expresso : courte et nerveuse. Cappuccino : beaucoup de mousse, peu de fond.', [
    c('Latte', { mental: 2, reseau: 2 }, 'Une heure très agréable. Vous avez convenu de vous revoir.', { relTous: 0 }),
    c('Expresso', { credibilite: 3, technique: 1, mental: -2 }, 'Onze minutes, trois décisions, un vexé. Tu tremblais un peu en sortant.'),
    c('Cappuccino', { reseau: 3, technique: -1 }, 'Tout le monde t’a félicité pour la présentation. Personne ne se souvient du sujet, toi compris.'),
    c('La machine à café, debout', { credibilite: 1, reseau: 2, mental: 1 }, 'Réglé avant que le gobelet soit plein. La machine a aussi servi une soupe que personne n’avait demandée.', { flag: 'soupe' }),
  ]),

  /* ─── LA RC, LE CSE ─── */
  ev('proposition_rc', 'On a pensé à toi', 'Un café, un papier, une signature. La Conformité te propose une rupture conventionnelle « si jamais tu te posais des questions ». Tu ne t’en posais pas. Maintenant, si.', [
    c('Tu signes', { mental: 3 }, 'Départ à l’amiable. Personne n’est vraiment ravi, personne n’est vraiment fâché. On te laisse le mug.', { fin: 'rc' }),
    c('Tu refuses poliment', { credibilite: 2, mental: -2 }, '« C’était juste pour savoir. » Le papier retourne dans la chemise. La chemise, elle, reste sur le bureau.'),
    c('Tu montres ton attestation de formation', { mental: 2, credibilite: 1, technique: 1 }, 'Encadrée, jamais relue. L’entretien s’arrête net. Personne ne sait pourquoi ça marche, mais ça marche.', { flag: 'attestation' }),
    c('Tu demandes combien', { credibilite: 1, reseau: -1, mental: -1 }, 'Le chiffre est écrit sur un post-it, retourné. Tu le lis. Tu restes, et tu demandes la même chose en salaire. Ils coupent la poire en deux.', { sal: 3, fiche: 1 }),
  ], { cond: (s) => s.exercice >= 9 && s.service !== 'direction' }),
  ev('cse_elections', 'Les élections du CSE', 'Ça y est : un protocole préélectoral est affiché près de la machine à café. Quatre annexes. L’annexe 4 précise les modalités de l’annexe 3. Un seul candidat s’est déclaré, et il faudra quand même un second tour.', [
    c('Tu te présentes', { credibilite: 3, reseau: 3, mental: -2 }, 'Élu avec onze voix sur dix-neuf, dont une rédigée « bon courage ». Tu as une heure de délégation par semaine. Elle passe vite.', { flag: 'elu', fiche: 1 }),
    c('Tu votes', { reseau: 1, mental: 1, credibilite: 1 }, 'L’urne est un carton de ramettes. Le dépouillement dure quatre minutes, café compris.'),
    c('Tu relis les quatre annexes', { technique: 3, credibilite: 2, mental: -2 }, 'Tu trouves une coquille : « élections du CES ». Il faut tout réafficher. On t’en veut, mais on te respecte.', { flag: 'annexe' }),
    c('Tu attends que ça se passe', { mental: 1, credibilite: -1 }, 'Le quorum est manqué d’une voix. Tout le monde sait compter.'),
  ], { cond: (s) => s.service !== 'direction' && (s.exercice >= 6 || s.flags.includes('cse')) }),
  ev('olivier_cgt', 'Olivier de la CGT', 'Il n’est pas de la maison, et c’est justement pour ça qu’on l’écoute. Il s’assoit salle {salle}, pose son stylo, et demande simplement : « Alors, comment ça se passe ici ? »', [
    c('Tu lui réponds franchement', { credibilite: 2, mental: 3, reseau: -1 }, 'Il a pris une page de notes, sans lever un sourcil. La semaine d’après, trois Tunnels avaient disparu de ton bureau.', { fiche: 1, flag: 'leg_olivier' }),
    c('Tu lui poses des questions sur tes droits', { technique: 2, credibilite: 3 }, 'Il cite les articles de mémoire. Tu sors de là avec quatre numéros et une posture légèrement différente.', { flag: 'leg_olivier' }),
    c('Tu dis que tout va bien', { reseau: 1, mental: -2 }, 'Il hoche la tête et laisse sa carte sur la table. Tu la gardes. On ne sait jamais.', { flag: 'leg_olivier' }),
  ], { cond: des(4), hors: ['direction'] }),
  ev('jour_carence', 'Malade ?', '39 de fièvre un lundi. Le jour de carence existe en théorie. En pratique, il existe aussi.', [
    c('Tu restes au lit', { mental: 3, assiduite: -1 }, 'Tu perds une journée et tu récupères la semaine. Le calcul était simple, il a fallu 39 pour le faire.'),
    c('Tu viens quand même', { assiduite: 2, mental: -3, reseau: -2 }, 'Tu tiens jusqu’au repas. Le jeudi, la moitié de l’étage tousse. On te regarde.', { relTous: -1 }),
    c('Tu fais valoir ton ancienneté', { credibilite: 2, mental: 2 }, 'Un an et un jour : plus de carence. La ligne était dans la convention depuis toujours, personne ne l’avait lue à voix haute.', { flag: 'carence' }),
  ], { cond: des(2), hors: ['direction'] }),
  ev('note_service', 'Pour rappel', 'Note de service. « Pour rappel, il est rappelé que les rappels précédents restent valables. » Pièce jointe : la charte informatique, lue par une personne, en 2019.', [
    c('Tu la lis vraiment', { technique: 2, credibilite: 2, mental: -1 }, 'Tu es la deuxième personne. Tu découvres que les plantes de bureau sont interdites depuis sept ans.', { flag: 'charte' }),
    c('Tu réponds à tous : « bien reçu »', { reseau: -2, mental: 2 }, 'Quarante-sept « bien reçu » suivent en une heure. Le serveur de mail tombe. Officiellement, c’est une coïncidence.', { flag: 'atous' }),
    c('Tu la ranges dans « À lire »', { mental: 1 }, 'Le dossier « À lire » contient 214 éléments. Il en contiendra 215.'),
  ], { uniq: false }),

  /* ─── LES LÉGENDES ─── */
  ev('chien_voisine', 'Cette fois, ce n’est pas le gnome', 'Une odeur de moquette. Les regards se tournent vers le gnome, par habitude. Puis quelqu’un remarque les poils : la voisine a un chien, et le chien a estimé que l’open space était son territoire.', [
    c('Tu défends l’honneur du gnome', { reseau: 3, mental: 3, credibilite: -1 }, 'Plaidoirie de quatre minutes, debout sur une chaise. Le gnome est officiellement innocenté. Pour cette fois.', { flag: 'leg_chien' }),
    c('Tu sors la shampouineuse du stagiaire', { technique: 2, credibilite: 1, mental: -1 }, 'L’odeur part. Puis elle revient. Elle avait juste pris une pause.', { flag: 'leg_chien', rel: { dev: 1 } }),
    c('Tu descends parler à la voisine', { credibilite: 3, mental: -2 }, '« Mon chien ? Jamais de la vie. » Le chien te regarde droit dans les yeux. Vous savez tous les deux.', { flag: 'leg_chien' }),
    c('Tu échanges ton bureau avec quelqu’un', { mental: 2, reseau: -2 }, 'Il a compris au bout de deux jours. Il ne t’a jamais reparlé de moquette, ni de quoi que ce soit.'),
  ], { cond: des(2) }),
  ev('terrasse', 'La terrasse interdite', '« Vous ne pouvez pas fumer ici. Ni là. Ni nulle part. » La voisine a affiché une pancarte. Signée d’elle, tamponnée d’on ne sait quoi. Le trottoir d’en bas, lui, est libre.', [
    c('Tu descends sur le trottoir', { reseau: 3, mental: 1, assiduite: -1 }, 'Le trottoir devient l’endroit le mieux informé de la boîte. Tu ne fumes même pas.', { flag: 'leg_voisine' }),
    c('Tu négocies cinq minutes de terrasse', { credibilite: 2, reseau: 2, mental: -2 }, 'Cinq minutes accordées. Elle en a compté quarante. Elle avait un chronomètre.', { flag: 'leg_voisine' }),
    c('Tu sors ta puff à ton bureau', { mental: 3, credibilite: -3 }, 'Goût mangue glacée. Le détecteur a tenu onze secondes. L’évacuation, vingt-deux minutes.', { fiche: 1, flag: 'puff' }),
    c('Tu respectes la pancarte', { assiduite: 2, mental: -1 }, 'Tu es la seule personne de l’histoire à l’avoir fait. La voisine te salue, maintenant. C’est pire.', { flag: 'leg_voisine' }),
  ], { cond: des(2) }),
  ev('criminel_wc', 'Le criminel a encore frappé', 'Troisième porte à gauche. Le témoin est ressorti sans un mot et s’est assis par terre. Quelqu’un, dans cette entreprise, laisse sa trace. Il est très dangereux.', [
    c('Tu mènes l’enquête', { technique: 2, credibilite: 1, mental: -3 }, 'Tu croises les horaires, les repas et les badges. Il reste deux suspects. L’un d’eux est toi, d’après ton propre tableau.', { flag: 'leg_criminel' }),
    c('Tu affiches un règlement illustré', { reseau: 2, credibilite: -1, mental: 2 }, 'Il est volé le lendemain. Une trace est laissée à la place. C’est une réponse.', { flag: 'leg_criminel' }),
    c('Tu changes d’étage pour toujours', { mental: 2, assiduite: -1, reseau: 1 }, 'Quatre minutes de marche par trajet. Tu rencontres des gens d’autres services qui ont fait le même choix. Vous ne parlez pas de ce que vous avez vu.', { relTous: 1 }),
  ], { cond: des(3) }),
  ev('danse_secte', 'Ils dansent', 'Il y a de la musique salle {salle}. Par la vitre, tu vois des collègues en cercle, très concentrés. Le mouvement est lent. Vous ne devez pas regarder. Trop tard : ils t’ont vu.', [
    c('Tu entres dans le cercle', { reseau: 5, mental: -2, credibilite: -1 }, 'Tu connais les pas. Tu ne les as jamais appris. Personne ne t’en reparlera, mais on te tient la porte maintenant.', { flag: 'leg_secte' }),
    c('Tu fais comme si tu cherchais une agrafeuse', { mental: 1, credibilite: 1 }, 'On te tend une agrafeuse. Sans un mot. Elle était déjà prête.', { flag: 'leg_secte' }),
    c('Tu réserves la salle à leur place', { credibilite: 2, reseau: -3, mental: 1 }, 'La réservation a été annulée par un compte qui n’existe pas. Tu fais ta réunion à la machine à café.', { flag: 'leg_secte' }),
  ], { cond: des(4) }),
  ev('chaussette', 'La chaussette parlante', 'Une chaussette seule, sur l’imprimante. Elle en sait trop. Elle connaît le nom de ton projet, le montant de ta prime, et une chose que tu n’as dite qu’à ta gourde.', [
    c('Tu l’écoutes jusqu’au bout', { reseau: 2, technique: 2, mental: -2 }, 'Elle t’apprend qui part, qui monte, et qui a mangé le yaourt. Elle refuse de dire où est sa jumelle.', { flag: 'leg_chaussette' }),
    c('Tu lui racontes un faux secret', { credibilite: 2, reseau: 1 }, 'Le secret revient deux heures plus tard, en réunion, présenté comme un fait. Tu sais maintenant par où passent les choses.', { flag: 'leg_chaussette' }),
    c('Tu la mets au lave-linge', { mental: 3, credibilite: -1 }, 'Elle en ressort propre et vexée. On la retrouve sur le bureau de la Direction le lundi suivant.', { flag: 'leg_chaussette', fiche: 1 }),
  ], { cond: des(3) }),
  ev('imprimante', 'L’imprimante maudite', 'Toujours en panne quand c’est urgent. Le voyant est orange. Le manuel ne mentionne pas d’orange. Derrière toi, la file s’allonge, et quelqu’un murmure un prénom.', [
    c('Tu ouvres le capot', { technique: 3, mental: -2 }, 'Bac 2, bac 3, un trombone, une facture de 2014 et ton CV. Elle redémarre. Elle garde le CV.', { flag: 'leg_imprimante' }),
    c('Tu lui parles gentiment', { mental: 2, reseau: 1, credibilite: -1 }, 'Quarante copies parfaites. Le collègue suivant n’a pas dit bonjour. Il attend encore.', { flag: 'leg_imprimante' }),
    c('Tu ouvres un ticket', { credibilite: 1, technique: 1 }, 'Statut : résolu. Statut : rouvert. Statut : résolu. L’imprimante, elle, n’a pas de statut.', { rel: { dev: -1 } }),
    c('Tu envoies tout chez l’imprimeur', { credibilite: 2, mental: 1 }, 'Imprimé en quadri, avec beaucoup d’espoir. La facture arrive avant les documents.', { fiche: 1 }),
  ], { uniq: false }),
  ev('mapysse', 'On parle encore de lui', 'Un nouveau demande qui est Mapysse. La pièce se tait. Il est parti depuis longtemps, mais son nom est encore sur un placard, dans un raccourci clavier, et dans trois expressions que tout le monde utilise.', [
    c('Tu racontes l’histoire', { reseau: 4, mental: 2 }, 'Elle est meilleure que l’an dernier. Chacun autour de la table ajoute un détail. Le nouveau prend des notes.', { flag: 'leg_mapysse' }),
    c('Tu ouvres le placard', { technique: 2, mental: 3, reseau: 1 }, 'Un mug, un câble que personne n’identifie, et un mot : « ça va aller ». Deux Tunnels se ferment d’eux-mêmes dans l’heure.', { flag: 'leg_mapysse' }),
    c('Tu dis que tu ne l’as pas connu', { mental: -1, credibilite: 1 }, 'C’est vrai. C’est ce que disent tous ceux qui en parlent le mieux.'),
  ], { cond: des(5) }),
  ev('pomelo_or', 'Le Pomelo d’Or', 'On en parle, on ne l’a jamais vu. Et pourtant il est là, au fond du frigo commun, derrière un yaourt qui avait un prénom. Il brille un peu. Il n’a pas de date de péremption.', [
    c('Tu le prends', { credibilite: 3, mental: 3, reseau: -2 }, 'Rien ne se passe. Puis tout se passe un peu mieux. Au printemps, quelqu’un demande qui a touché au frigo.', { flag: 'leg_pomelo', sal: 2 }),
    c('Tu le laisses et tu n’en parles à personne', { mental: 5 }, 'Tu y penses souvent. Dans les réunions longues, tu souris. On te demande pourquoi. Tu ne dis rien.', { flag: 'leg_pomelo' }),
    c('Tu le partages avec l’étage', { reseau: 5, credibilite: 1, mental: 1 }, 'Un quartier chacun. Le vendredi après-midi qui a suivi reste dans les mémoires. Personne n’a pu décrire le goût.', { flag: 'leg_pomelo', relTous: 1 }),
  ], { cond: (s) => s.exercice >= 9 && s.stats.reseau >= 5 }),
  ev('fantome', 'Statut vert, présence incertaine', 'Son statut est vert depuis avril. Il réagit aux messages avec un pouce, toujours au bout de quatre minutes. Personne ne se souvient de sa voix. Tu dois valider un dossier avec lui.', [
    c('Tu l’appelles en visio', { credibilite: 2, mental: -2, technique: 1 }, 'Caméra coupée. On entend un oiseau, puis une bouilloire. Le dossier est validé. L’oiseau, tu en es moins sûr.', { flag: 'leg_fantome' }),
    c('Tu lui envoies le dossier avec une erreur grossière', { technique: 2, credibilite: 1 }, 'Un pouce, au bout de quatre minutes. Tu as ta réponse. Tu ne sais pas quoi en faire.', { flag: 'leg_fantome' }),
    c('Tu lui demandes sa méthode', { mental: 4, assiduite: -2 }, 'Il te répond. Longuement. C’est le message le plus sincère que tu aies reçu dans cette boîte. Ton statut est vert, maintenant.', { flag: 'leg_fantome' }),
  ], { cond: des(3) }),

  /* ─── LA VIE DE BUREAU ─── */
  ev('kongstrong', 'La canette de KongStrong', 'Il reste une canette dans le frigo, et une livraison ce soir. Le goût n’est pas indiqué. L’effet non plus, en réalité.', [
    c('Tu la bois', { technique: 4, mental: -3, credibilite: 1 }, 'Tu tiens jusqu’au soir en travaillant pour deux. Puis plus rien. On te retrouve en salle {salle}, assis, les yeux ouverts.', { sup: 2 }),
    c('Tu la partages en deux gobelets', { reseau: 3, technique: 1, mental: -1 }, 'Vous finissez à l’heure, en parlant très vite d’un sujet que ni l’un ni l’autre ne connaissait.'),
    c('Tu prends un café, comme tout le monde', { mental: 1, reseau: 1 }, 'La machine te sert une soupe. Tu la bois. Tu ne discutes plus avec la machine.', { flag: 'soupe' }),
  ], { uniq: false }),
  ev('periple_dejeuner', 'Le déjeuner, version longue', 'Trois écoles. Le plat du Monop’, hors de prix, haricots verts tièdes. Le périple du Lidl : vingt-cinq minutes aller, autant au retour. Et le côté fresh, son bowl de riz, pamplemousse et œuf. Pourquoi pas.', [
    c('Le périple', { mental: 3, reseau: 2, assiduite: -1 }, 'Rassasié pour presque rien. La marche a réglé deux conflits et créé un surnom.'),
    c('Le Monop’', { mental: 1, assiduite: 1, technique: 1 }, 'Cher, tiède, mangé quand même. Tu es remonté le premier. Le coup de barre était arrivé avant toi.'),
    c('Le bowl', { mental: 2, credibilite: -1, reseau: 1 }, 'C’était presque bon. Puis il y a eu l’œuf. Tu as regardé le pamplemousse différemment tout l’après-midi.', { flag: 'bowl' }),
    c('On est mardi : la promo du mardi', { reseau: 4, technique: -1, mental: 1 }, 'C’est mardi, tout le monde le sait. Onze personnes, deux seaux, une sieste collective déguisée en point d’équipe.', { flag: 'mardi' }),
  ], { uniq: false }),
  ev('frigo', 'Ce yaourt avait un prénom', 'Ton déjeuner a disparu du frigo commun. À sa place, un post-it : « désolé, je croyais ». Pas de signature. L’écriture te dit quelque chose.', [
    c('Tu compares les écritures', { technique: 2, credibilite: 1, reseau: -2 }, 'C’est {cible}. Tu as douze échantillons, un tableau et raison. Personne ne t’invite plus à déjeuner.', { relCible: -1, flag: 'graphologue' }),
    c('Tu laisses un faux déjeuner piégé', { mental: 3, reseau: 1, credibilite: -2 }, 'Piment oiseau. Un cri salle {salle}, à 13h07. Justice est rendue, et un dossier est ouvert.', { fiche: 1 }),
    c('Tu écris ton nom en plus gros', { mental: 1, reseau: 1 }, 'Il a mangé autour du nom. C’est du respect, d’une certaine façon.'),
  ], { cible: true }),
  ev('secret_santa', 'Secret Santa, dix euros', 'Budget : dix euros. Tu as tiré {cible}, enfin, quelqu’un de {cible} dont tu ne connais que l’adresse mail.', [
    c('Une bougie', { reseau: 1, mental: 1 }, 'Sur dix-neuf cadeaux, quatorze bougies. L’étage sent la vanille jusqu’en mars.'),
    c('Un cadeau vraiment pensé', { reseau: 3, mental: -1 }, 'Tu as enquêté trois jours. La personne a pleuré un peu. {cible} répond à tes mails en quatre minutes, depuis.', { relCible: 2 }),
    c('Ton mug, lavé', { mental: 2, credibilite: -1 }, 'Il y avait ton prénom dessus. La personne l’utilise tous les jours. On t’appelle parfois par le sien.', { relCible: 1 }),
  ], { cible: true }),
  ev('teambuilding', 'Chasse au trésor dans Versailles', 'Teambuilding dans les rues. Équipes de quatre, une carte plastifiée, un ordre du jour. Indice 4 : le château. Il est assez grand pour qu’on le trouve, assez grand aussi pour s’y perdre.', [
    c('Tu prends la tête de l’équipe', { credibilite: 3, reseau: 2, mental: -2 }, 'Deuxièmes sur cinq. Vous avez perdu quelqu’un vers l’Orangerie. Il va bien. Il a envoyé une photo.'),
    c('Tu te perds volontairement', { mental: 5, reseau: -2 }, 'Deux heures seul dans les jardins. C’est la meilleure formation que la boîte t’ait payée.', { flag: 'perdu' }),
    c('Tu proposes un raccourci par le RER', { reseau: 2, mental: 1, assiduite: -1 }, 'Voyageur impacté à la station d’avant. Vous revenez à la nuit, soudés comme jamais.'),
  ], { cond: des(2) }),
  ev('journee_courte', 'La journée courte', 'Une fois par semaine, on part plus tôt. Personne n’oublie quel jour. Ce jour-là, justement, quelqu’un demande « un petit point rapide » en fin d’après-midi.', [
    c('Tu fais le point', { reseau: 2, credibilite: 1, mental: -2 }, 'Il était long. Dehors, tu entends les autres rire en descendant l’escalier.', { sup: 1 }),
    c('Tu montres l’horloge, sans un mot', { mental: 3, credibilite: 1, reseau: -1 }, 'Il regarde l’horloge. Il regarde son manteau. Vous descendez ensemble. C’était ce qu’il attendait.', { flag: 'horloge' }),
    c('Tu proposes le vendredi après-midi', { mental: 2, credibilite: -1, reseau: 1 }, 'Un mythe, une légende, un espoir. Le point n’a jamais eu lieu, et tout le monde l’a noté comme fait.'),
  ], { uniq: false }),
  ev('comite_pilotage', 'Le comité de pilotage', 'Il pilote. Personne ne sait quoi. Tu es invité à « apporter un éclairage terrain », sept minutes, entre deux diapositives sur la gouvernance de la gouvernance.', [
    c('Tu dis ce qui ne marche pas', { credibilite: 3, mental: -1, reseau: -1 }, 'Sept minutes très silencieuses. On te remercie pour ton « regard ». Deux points sur cinq sont corrigés, sans que ton nom apparaisse.', { fiche: 1 }),
    c('Tu montres un diagramme de Gantt', { credibilite: 2, reseau: 2, technique: -1 }, 'Joli. Faux, mais joli. Il est affiché dans le couloir. Il l’est toujours.', { flag: 'gantt' }),
    c('Tu poses une question sur le périmètre', { credibilite: 2, technique: 2, mental: -1 }, 'Quarante minutes de débat. À la fin, le comité crée un sous-comité pour te répondre. Tu en fais partie.'),
  ], { cond: des(5), hors: ['direction'] }),
  ev('terminus', 'Terminus Versailles-Château', 'Tu t’es endormi dans le RER C. « Terminus, tout le monde descend. » Sauf que c’est aussi ton arrêt, et que pour une fois tu es à l’heure.', [
    c('Tu fermes les yeux encore une minute', { mental: 3, assiduite: -2 }, 'Le train repart dans l’autre sens. Tu te réveilles à Javel. Le château, lui, est resté.'),
    c('Tu cours, au cas où', { assiduite: 2, mental: -1, credibilite: 1 }, 'Premier arrivé. Les lumières sont éteintes. L’alarme, non.'),
    c('Tu fais un détour par le parc', { mental: 4, assiduite: -1 }, 'Dix minutes de brume et de buis. Tu arrives avec de la terre sur les chaussures et rien à te reprocher.', { flag: 'parc' }),
  ], { cond: (s) => s.rerFacteur > 0.5 }),

  /* ─── PRODUCTION ─── */
  ev('prod_doc_caler', 'Le doc à caler', 'Il était calé. Il ne l’est plus. Il ne l’a jamais été. Trois personnes avant toi ont travaillé sur ce document. L’une d’elles a laissé un mot dans la marge : « courage ».', [
    c('Tu recommences depuis le début', { technique: 3, credibilite: 2, mental: -3 }, 'Calé un mardi à 17h40. À 17h58, une correction du client décale tout d’une ligne.', { flag: 'caler' }),
    c('Tu forces l’interlignage à 99 %', { technique: 1, mental: 2 }, 'Il tient. Il ne faut simplement plus jamais l’ouvrir, le renommer, ni en parler.'),
    c('Tu ajoutes un mot dans la marge', { reseau: 3, credibilite: 1, mental: 1 }, '« Page 88, ne touche pas au tableau. » Dans quatre ans, quelqu’un te bénira sans connaître ton nom.', { flag: 'marge' }),
  ], { service: ['production'], uniq: false }),
  ev('prod_depot', 'Dépôt demain, 8 h', 'Le document réglementaire part demain matin à 8 h. Il est 19 h. La table des matières vient de sauter : ce qui était page 3 est page 212.', [
    c('Tu restes jusqu’à ce que ce soit bon', { technique: 3, credibilite: 2, mental: -4 }, 'Déposé à 7h52. Tu as vu passer le relecteur de nuit : il lit les chiffres, il lit aussi les virgules. Il t’a fait un signe de tête.', { sup: 6, flag: 'depot' }),
    c('Tu répartis avec toute l’équipe', { reseau: 3, credibilite: 2, mental: -1 }, 'Quatre personnes, une pizza, un tableau chacun. Fini à 22h. C’est la seule nuit dont vous reparlerez avec plaisir.', { sup: 3 }),
    c('Tu refais la table des matières à la main', { technique: 1, mental: -1, credibilite: 2 }, 'Quatre-vingts lignes tapées une par une. Une seule est fausse. Tu ne sauras jamais laquelle, mais tu sais qu’elle existe.', { graine: { id: 'g_coquille', dans: 3 } }),
  ], { service: ['production'], cond: des(2) }),
  ev('prod_expert', 'L’Expert POPOdoc', 'Il connaît POPOdoc mieux que POPOdoc ne se connaît lui-même. Il tape sans regarder l’écran. Il a vu la version 1. Ce matin, il s’est assis à côté de toi et a dit : « Montre-moi comment tu fais. »', [
    c('Tu montres, et tu écoutes', { technique: 4, credibilite: 1, mental: -1 }, 'Il a corrigé neuf gestes. Tu gagnes une heure par jour. Il est reparti sans dire si c’était bien.', { flag: 'leg_expert' }),
    c('Tu lui montres ton raccourci à toi', { credibilite: 4, technique: 1 }, 'Il ne le connaissait pas. Il s’est tu. Il l’a noté. Dans le service, on ne parle que de ça jusqu’à l’été.', { flag: 'leg_expert' }),
    c('Tu lui demandes pourquoi il est resté', { reseau: 2, credibilite: 2, mental: 2 }, '« Quelqu’un devait bien savoir où sont les fichiers. » Tu n’as pas su si c’était une blague. Lui non plus.', { flag: 'leg_expert' }),
  ], { service: ['production'], cond: des(3) }),
  ev('prod_file', '214 dossiers en attente', 'La file d’attente POPOdoc affiche 214. Le chiffre ne descend pas, il hésite. Un message précise : « Bonne journée. »', [
    c('Tu attaques par les plus vieux', { technique: 2, credibilite: 2, mental: -2 }, 'Le plus ancien date d’avant ton embauche. Il était urgent.'),
    c('Tu tries, et tu renvoies les doublons', { technique: 3, credibilite: 1, reseau: -1 }, 'Il y avait 61 vrais dossiers. Les 153 autres étaient le même, renommé « final ».', { flag: 'doublons' }),
    c('Tu attends que quelqu’un parte en congés', { mental: 2, credibilite: -1 }, 'La file monte à 230. Un pot de départ est organisé pour celui qui l’a vidée la dernière fois.'),
  ], { service: ['production'], uniq: false }),

  /* ─── DEV & SSI ─── */
  ev('dev_freshdesk', 'Petite demande', 'Ticket Freshdesk n° 6 041 : « Mon écran est noir. » Tu réponds : « Il est branché ? » Trois points de suspension s’affichent, longtemps. « Ah. »', [
    c('Tu fermes le ticket avec tact', { reseau: 3, credibilite: 1, mental: -1 }, 'Statut : résolu. Il est rouvert le lendemain : « j’ai plus de souris ». Elle est derrière l’écran.'),
    c('Tu écris une page « Est-ce branché ? »', { technique: 2, credibilite: 2 }, 'Moins 40 % de tickets. Le premier résultat de recherche de l’intranet, c’est toi.', { flag: 'branche' }),
    c('Tu envoies le stagiaire', { mental: 2, reseau: 1, technique: -1 }, 'Il revient trois heures plus tard. Il a rebranché l’écran, shampouiné six chaises et été invité à un anniversaire.'),
  ], { service: ['dev'], uniq: false }),
  ev('dev_vendredi', 'Mise en prod, vendredi, 17 h', 'La correction est prête. Elle marche sur ton poste. On est vendredi, il est 17 h, et l’équipe a les yeux fixés sur ton curseur.', [
    c('Tu pousses', { mental: -2, technique: 2, credibilite: 1 }, 'Tout tombe à 17h04, tout remarche à 23h30. Entre les deux, toutes les tâches de la boîte ont disparu. On te remercie presque.', { sup: 5, flag: 'vendredi', variantes: [{ min: { technique: 8 }, eff: { credibilite: 2, mental: 2 }, retour: 'Rien ne tombe. Rien. Tu attends une heure devant l’écran. On en parle encore, à voix basse, les vendredis.' }] }),
    c('Tu attends lundi', { credibilite: 2, mental: 2 }, 'Le week-end est calme. Le lundi, le bug a été corrigé par quelqu’un d’autre, autrement, en pire.'),
    c('Tu demandes une relecture au lead', { technique: 3, reseau: 1, mental: -1 }, 'Il a relu le code. Il a soupiré. Il a tout refait. Tu as appris plus en un soupir qu’en deux ans.', { flag: 'relu' }),
  ], { service: ['dev'], cond: des(2) }),
  ev('dev_mickey', 'Ouh. Ooh. Ooh ooh.', 'Un bruit, au fond de l’open space. Aigu. Très bref. Puis un autre lui répond. Tout le monde a compris, sauf la personne en entretien d’embauche salle {salle}.', [
    c('Tu réponds « ooh ooh »', { reseau: 4, mental: 3, credibilite: -2 }, 'Le ticket du jour se ferme tout seul. Le candidat a accepté le poste. Il dit que c’est pour l’ambiance.', { flag: 'leg_mickey' }),
    c('Tu mets un casque', { technique: 3, mental: 1, reseau: -2 }, 'Tu travailles très bien. Tu fais « ouh » en te levant, sans t’en rendre compte.', { flag: 'leg_mickey' }),
    c('Tu rédiges une charte des bruits', { credibilite: 2, mental: -1, technique: 1 }, '« Ouh » : bloqué. « Ooh » : en cours. « Ooh ooh » : livré. C’est le seul outil de suivi que l’équipe ait jamais rempli.', { flag: 'leg_mickey' }),
  ], { service: ['dev'] }),
  ev('dev_sixseven', 'Le mot interdit', 'La règle est affichée : interdiction du « Six Seven ». Les conséquences sont réelles. Or la version à livrer porte un numéro. Et ce numéro est 6.7.', [
    c('Tu passes directement à la 6.8', { credibilite: 2, mental: 1, technique: 1 }, 'Les notes de version mentionnent « une étape que nous ne nommerons pas ». Le client a trouvé ça très professionnel.', { flag: 'sixhuit' }),
    c('Tu la livres telle quelle', { mental: 4, credibilite: -3, reseau: 2 }, 'Quelqu’un l’a lu à voix haute en réunion. On a mis onze minutes à retrouver le calme. Les événements ont été suspendus une semaine.', { fiche: 1, flag: 'sixseven' }),
    c('Tu demandes un arbitrage écrit', { credibilite: 3, mental: -1 }, 'La réponse contient le mot. La Conformité est saisie de la réponse.', { rel: { conformite: 1 } }),
  ], { service: ['dev'], cond: des(2) }),
  ev('dev_lune', 'La salle serveur', 'L’Admin Réseau n’en sort qu’à la pleine lune. C’est ce soir. Il te tend un trousseau de clés et te demande si tu as déjà vu les câbles « d’en dessous ».', [
    c('Tu le suis', { technique: 5, mental: -3 }, 'Il y a un étage de câbles sous l’étage. L’un d’eux est étiqueté « ne pas débrancher (Mapysse) ». Tu n’as pas demandé.', { flag: 'dessous' }),
    c('Tu lui proposes un café', { reseau: 3, mental: 2 }, 'Il l’a bu en regardant la fenêtre. « C’est grand, dehors. » Il est redescendu. Tes tickets passent devant, depuis.'),
    c('Tu notes le mot de passe avant qu’il parte', { technique: 2, credibilite: 2, mental: -1 }, 'Il expirait dans zéro jour.'),
  ], { service: ['dev'], cond: des(4) }),

  /* ─── CRÉA ─── */
  ev('crea_logo', 'Le logo, un peu plus grand', '« Un peu plus grand. » Tu l’agrandis. « Encore un peu. » Le logo touche maintenant trois bords sur quatre. Le client plisse les yeux.', [
    c('Tu l’agrandis encore', { reseau: 2, mental: -2 }, 'Il est si grand que le document est devenu un détail du logo. Validé.', { rel: { sales: 1 } }),
    c('Tu réduis tout le reste', { technique: 3, credibilite: 2 }, '« Voilà, là, parfait. » Tu n’as pas touché au logo. Tu ne le diras à personne avant ta retraite.', { flag: 'logo' }),
    c('Tu expliques les marges', { credibilite: 3, reseau: -2, mental: -1 }, 'Il a écouté le mot « respiration » avec beaucoup de respect. Puis il a demandé si on pouvait le mettre en gras.'),
  ], { service: ['crea'], uniq: false }),
  ev('crea_bat14', 'final_v14', 'Le BAT s’appelle « final_v14 ». Il existe aussi un « final_v14_corrigé », un « final_OK_vraiment » et un « NE PAS UTILISER » qui est le bon.', [
    c('Tu instaures une vraie règle de nommage', { technique: 2, credibilite: 3, reseau: -1 }, 'Elle est suivie trois semaines. Le document qui l’explique s’appelle « regle_nommage_final2 ».', { flag: 'nommage' }),
    c('Tu envoies le « NE PAS UTILISER »', { mental: 2, credibilite: 1 }, 'C’était bien lui. Le client a juste demandé s’il fallait l’utiliser.'),
    c('Tu passes à la v15', { mental: -1, technique: 1, reseau: 1 }, 'Le dernier, promis. La v15 a duré dix-neuf minutes.'),
  ], { service: ['crea'], uniq: false }),
  ev('crea_feedback17', 'Le feedback de 17 h', '« Super ! Vraiment super ! Juste, on refait tout. » Le mail est arrivé à 17 h. Le Pantone demandé n’existe pas : ce n’est pas ce vert-là, c’est l’autre vert.', [
    c('Tu refais tout', { technique: 3, reseau: 2, mental: -4 }, 'La nouvelle version est validée à 22h. C’est l’ancienne. Tu avais renvoyé le mauvais fichier.', { sup: 4 }),
    c('Tu demandes ce qui était super', { credibilite: 4, mental: 1, reseau: -1 }, 'Il a cherché. Il a fini par garder les deux tiers. Tu viens d’inventer la meilleure question du métier.', { flag: 'super' }),
    c('Tu changes le vert de deux points', { mental: 3, credibilite: 1 }, '« Ah, voilà. » Le Valideur, lui, est absent. Il validera à son retour. Il revient quand ?'),
  ], { service: ['crea'], cond: des(2) }),
  ev('crea_calque47', 'Calque 47', 'Quatre-vingt-deux calques. Aucun n’a de nom, sauf un : « Calque 47 copie copie (2) ». Dès que tu le masques, tout le visuel disparaît. Même les choses qui ne sont pas dessus.', [
    c('Tu nommes les 82 calques', { technique: 4, mental: -3, credibilite: 1 }, 'Une journée entière. Le calque 47 a refusé son nouveau nom. Tu l’as laissé tranquille.', { flag: 'calque' }),
    c('Tu aplatis tout et tu pries', { mental: 3, technique: -2 }, 'Magnifique. Définitif. Le client demande une petite modification le lendemain.', { graine: { id: 'g_calque', dans: 2 } }),
    c('Tu appelles le Chasseur de Coquilles', { reseau: 2, technique: 1 }, 'Il a trouvé deux espaces insécables manquantes et une faute dans le mot « prodution ». Rien sur le calque.', { flag: 'chasseur' }),
  ], { service: ['crea'] }),

  /* ─── PROJET ─── */
  ev('projet_international', 'Le call de 7 h, ou celui de 23 h', 'Le dossier devient international. Singapour est disponible à 7 h. New York à 23 h. On te demande lequel t’arrange, puis on t’inscrit aux deux.', [
    c('Tu fais les deux', { credibilite: 4, reseau: 2, mental: -4 }, 'Tu dis bonsoir le matin. Tu deviens Chef de Projet International dans les faits, et dans aucun papier.', { sup: 6, flag: 'singapour' }),
    c('Tu prends 7 h et tu enregistres l’autre', { technique: 2, credibilite: 2, mental: -1 }, 'Personne n’a vu que tu n’étais pas là. L’enregistrement dure deux heures, dont une de « vous m’entendez ? ».'),
    c('Tu proposes un document partagé', { credibilite: 2, mental: 2, reseau: -1 }, 'Trois fuseaux horaires commentent la même phrase pendant neuf jours. C’est plus calme qu’un call.'),
  ], { service: ['projet'], cond: des(4) }),
  ev('projet_retroplanning', 'On part de la date de livraison', 'Le rétroplanning est une science exacte : on part de la date de livraison et on remonte. Tu remontes. Le projet aurait dû commencer en mars. On est en juin. Elle était hier.', [
    c('Tu annonces la vraie date', { credibilite: 4, reseau: -2, mental: -1 }, 'On te demande si tu es « dans la solution ». Tu livres à la date que tu avais dite, et personne ne fait le lien.', { flag: 'vraiedate' }),
    c('Tu fais un très beau Gantt', { reseau: 3, technique: 1, mental: -1 }, 'Tout le monde est rassuré. Tout est décalé d’une semaine. Encore. Mais en couleur.', { flag: 'gantt' }),
    c('Tu demandes ce qu’on peut enlever', { credibilite: 3, technique: 1 }, 'La moitié du périmètre ne servait à personne. Personne n’avait posé la question, par politesse.'),
  ], { service: ['projet'], uniq: false }),

  /* ─── CONFORMITÉ ─── */
  ev('conf_vadrouille', 'Tu venais juste vérifier un truc', 'Ça fait quarante minutes. Tu étais passé voir {cible} pour une case à cocher. Tu as pris des nouvelles, un café, puis un autre. On t’attend à l’étage pour l’audit.', [
    c('Tu restes, c’est ça le métier', { reseau: 4, mental: 2, assiduite: -1 }, 'Tu as appris trois irrégularités sans poser une question. La case, tu l’as oubliée.', { relCible: 2, flag: 'vadrouille' }),
    c('Tu fais vite et tu coches', { technique: 2, credibilite: 1 }, 'Case cochée, original, copie, copie de la copie. Tu ressors en quatre minutes. {cible} se demande ce que tu cherchais vraiment.', { relCible: -1 }),
    c('Tu en profites pour un contrôle surprise', { credibilite: 3, reseau: -3 }, '« Simple vérification. » Le mot « simple » n’a trompé personne.', { relCible: -2 }),
  ], { service: ['conformite'], cible: true, uniq: false }),
  ev('conf_trombones', 'Réunion urgente', 'La Direction te tombe dessus. Réunion urgente, salle {salle}. Sujet : la couleur des trombones. Il y a aussi un souci avec la taille de police du formulaire. Encore.', [
    c('Tu écris une norme sur les trombones', { credibilite: 3, technique: 1, mental: -2 }, 'Deux pages. Elle est appliquée. C’est la seule norme de la maison appliquée à 100 %.', { flag: 'trombone' }),
    c('Tu fais paratonnerre pour l’équipe', { reseau: 3, mental: -2, credibilite: 1 }, 'Tout est tombé sur toi, donc sur personne d’autre. Trois collègues ne sauront jamais ce qu’ils ont évité.', { relTous: 1 }),
    c('Tu demandes quel est le risque', { credibilite: 3, mental: 1 }, '« Le risque ? » Personne n’avait envisagé la question. La réunion finit en avance, une première.', { fiche: 1 }),
  ], { service: ['conformite'], cond: des(3) }),
  ev('conf_rc', 'Tu dois mener l’entretien', 'Une rupture conventionnelle à faire signer. La personne t’attend. Elle a posé son badge sur la table avant même que tu t’assoies. Un café, un papier, une signature.', [
    c('Tu lui laisses le temps de lire', { credibilite: 3, reseau: 2, mental: -2 }, 'Elle a relevé une erreur en sa défaveur. Tu l’as corrigée. Tu n’étais pas obligé, et vous le saviez tous les deux.', { flag: 'letemps' }),
    c('Tu lui dis qu’elle peut refuser', { credibilite: 2, mental: 2 }, 'Elle a refusé. Elle est toujours là. Elle te garde une place à table.', { fiche: 1, flag: 'peutrefuser' }),
    c('Tu fais vite', { technique: 1, mental: -3 }, 'Onze minutes. Le café était encore chaud. Tu y repenses en descendant l’escalier.'),
  ], { service: ['conformite'], cond: des(4) }),

  /* ─── SALES ─── */
  ev('sales_rse', 'Le client veut du vert', 'Le client demande un argumentaire responsable. Ou plutôt : un logo vert, en bas à droite. Tu sais que le service RSE existe. Tu ne sais pas à quel étage.', [
    c('Tu vas la trouver', { reseau: 3, credibilite: 3, mental: -1 }, 'Elle avait un dossier prêt depuis deux ans. Personne n’était venu. Vous gagnez le contrat, et elle un allié.', { flag: 'vert' }),
    c('Tu mets une feuille d’arbre', { mental: 1, credibilite: -2, reseau: 1 }, 'Le client est ravi. La feuille est celle d’une plante en plastique. Quelqu’un va finir par la reconnaître.'),
    c('Tu offres des gourdes', { reseau: 2, mental: 1 }, 'Elles rejoignent, chez lui aussi, un placard avec quarante gobelets.'),
  ], { service: ['sales'], cond: des(2) }),
  ev('sales_formulaire', 'Signature en trois exemplaires', 'Le contrat est gagné. Il ne manque que le Formulaire en trois exemplaires. L’original est chez la Conformité, la copie chez le client, et la copie de la copie est dans l’imprimante.', [
    c('Tu fais le tour des bureaux toi-même', { assiduite: 1, reseau: 2, mental: -1, credibilite: 1 }, 'Signé en une heure et quatorze bonjours. Tu détiens le record de l’étage.', { rel: { conformite: 1 } }),
    c('Tu ouvres le capot de l’imprimante', { technique: 2, mental: -2, credibilite: 2 }, 'La copie de la copie en sort tiède, avec le CV de quelqu’un. Le contrat est signé. Tu gardes le CV.', { flag: 'leg_imprimante' }),
    c('Tu annonces la vente avant la signature', { reseau: 2, credibilite: -2, mental: 1 }, 'La cloche a sonné. Le client, lui, a rappelé le lendemain avec « une toute petite question ».'),
  ], { service: ['sales'], uniq: false }),

  /* ─── LA FORMATION ET LA RSE, VUES DE TON BUREAU ─── */
  ev('form_slides', 'Cent vingt diapositives', 'La Formation est débordée : c’est toi qui animes la session de jeudi. On te lègue le support. Page 3 : « Objectifs ». Page 119 : « Questions ? » Entre les deux, une capture d’écran d’une version de POPOdoc qui n’existe plus.', [
    c('Tu en gardes douze', { credibilite: 2, technique: 1, reseau: -1 }, 'La formation passe d’une journée à une matinée. On te soupçonne d’avoir oublié quelque chose.', { flag: 'douze' }),
    c('Tu les présentes toutes', { assiduite: 1, mental: -3, credibilite: 1 }, 'Vers la 80, tu as entendu ta propre voix de loin. Un participant applaudissait. Il s’était trompé de réunion.'),
    c('Tu fermes l’ordinateur et tu montres', { reseau: 2, technique: 2, mental: -2 }, 'On reprend depuis le début, à l’écran, ensemble. À midi, tout le monde sait faire. Le support n’a jamais servi.', { flag: 'patient' }),
  ], { cond: des(4) }),
  ev('form_webinaire', 'Votre caméra est coupée', 'Webinaire obligatoire de la Formation, soixante inscrits. Cinquante-neuf caméras coupées. La soixantième filme un plafond. C’est la tienne.', [
    c('Tu laisses le plafond', { mental: 2, credibilite: -1 }, 'La formatrice a posé trois questions au plafond. Il a été noté « à l’écoute ».', { flag: 'plafond' }),
    c('Tu allumes et tu participes', { technique: 2, reseau: 1, mental: -2 }, 'Tu étais seul à l’image pendant deux heures. Elle t’a remercié par ton prénom, puis par écrit.'),
    c('Tu travailles pendant que ça parle', { technique: 1, credibilite: 1, mental: -1 }, 'On t’a demandé ton avis. Tu as dit « je suis d’accord ». La question était « à quelle heure mange-t-on ? ».'),
  ]),
  ev('form_incendie', 'Sécurité incendie, module 4 sur 12', 'La Formation t’a désigné responsable d’évacuation. Tu dois vider l’étage en trois minutes. Au signal, la moitié des gens prennent leur manteau, l’autre moitié finit une phrase.', [
    c('Tu chronomètres et tu publies', { credibilite: 3, reseau: -2 }, 'Onze minutes. Le dernier est remonté chercher son mug. Il y avait son nom dessus.', { flag: 'incendie' }),
    c('Tu annonces des croissants au point de rassemblement', { reseau: 3, mental: 1, credibilite: -1 }, 'Quarante-huit secondes. Le record tient toujours. On n’a jamais avoué la méthode.', { flag: 'croissants' }),
    c('Tu fais signer la feuille et tu passes', { mental: 2, credibilite: -2 }, 'Tout le monde est formé. Sur le papier, on est inflammables mais en règle.'),
  ], { cond: des(2) }),
  ev('form_quiz', 'Question 4', 'Quiz de fin de formation. À la question 4, personne ne connaît la réponse. La formatrice regarde le corrigé. Le corrigé dit : « voir formateur ».', [
    c('Tu cherches vraiment', { technique: 3, credibilite: 1, mental: -2 }, 'Trois jours. La réponse était dans POPOdoc v1. Le Mentor l’avait vue. Il a tout vu.', { flag: 'question4' }),
    c('Tu réponds « voir formateur »', { credibilite: 1, mental: 1, reseau: -1 }, 'C’était la bonne réponse. La seule de la session. Tu es convoqué comme expert l’année suivante.'),
    c('Tu copies sur ton voisin', { reseau: 1, credibilite: -1, mental: 1 }, 'Il copiait sur toi. Vous avez eu la même note, et le même doute.'),
  ]),
  ev('form_arrivant', 'Il a son badge, pas encore son ordi', 'La Formation te confie le nouvel arrivant. Il est là depuis lundi. Il a un badge, une chaise et un bloc-notes. L’ordinateur « arrive ». Il a déjà appris par cœur le plan d’évacuation.', [
    c('Tu lui prêtes ton poste le matin', { reseau: 3, credibilite: 1, technique: -1, mental: -1 }, 'En trois semaines, il est Opérateur Formé. Il a enfin reçu son ordi. Il ne démarre pas.', { flag: 'mentor', rel: { production: 1 }, graine: { id: 'g_recommande', dans: 7 } }),
    c('Tu harcèles la SSI', { credibilite: 2, reseau: -1, mental: -1 }, 'Livré le jour même. Un mot scotché dessus : « il suffisait de demander ». Tu avais demandé six fois.', { rel: { dev: -1 } }),
    c('Tu lui fais faire le tour des légendes', { reseau: 3, mental: 1, assiduite: -1 }, 'Le gnome, la chaussette, la troisième porte à gauche. Il est resté neuf ans. Il dit que c’est grâce à ce jour-là.', { flag: 'guide' }),
  ], { cond: des(3) }),
  ev('rse_gourdes', 'Les gourdes', 'La RSE te demande un coup de main. Deux cents gourdes réutilisables, livrées ce matin. Au même moment, quarante gobelets sortent du placard pour un pot de départ. Vous regardez l’un, puis l’autre.', [
    c('Tu caches les gobelets', { credibilite: 1, mental: 1, reseau: -2 }, 'Les gens ont bu dans leurs mains. On t’en reparle à chaque pot. Mais ils ont une gourde.', { flag: 'gobelets' }),
    c('Tu écris un prénom sur chaque gourde', { reseau: 3, mental: -2 }, 'Deux cents prénoms, trois fautes. Plus personne ne les perd. Ne pas toucher, même pour les laver.', { flag: 'prenomsgourdes' }),
    c('Tu en prends une et tu retournes travailler', { mental: 1, technique: 1, credibilite: -1 }, 'Elle fuit. Tu la gardes sur ton bureau, vide, pour montrer que tu participes.'),
  ]),
  ev('rse_tout', 'Service à elle seule', 'La RSE, c’est une personne. Lundi le rapport, mardi les piles, mercredi le vélo, jeudi la charte. Vendredi, on lui demande devant toi ce qu’elle fait exactement de ses journées.', [
    c('Tu réponds à sa place', { credibilite: 2, reseau: 2, mental: -1 }, 'Tu as récité son agenda, il a fallu deux pages. Silence dans la salle. Elle t’a offert une gourde.', { fiche: 1, flag: 'agenda' }),
    c('Tu rejoins ses volontaires', { reseau: 3, assiduite: -1 }, 'Six personnes, six services, un déjeuner par mois. C’est le seul groupe de travail qui n’a pas besoin d’invitation.', { relTous: 1, flag: 'volontaires' }),
    c('Tu regardes tes notes', { mental: 1, credibilite: -1 }, 'Ta page était blanche. Elle l’a vue. Elle a souri, ce qui était pire.'),
  ], { cond: des(3) }),
  ev('rse_rapport', 'Le rapport RSE', 'Le rapport RSE arrive sur ton bureau. Papier recyclé, encre végétale, quatre-vingts pages. Il doit passer par ton service, et ton service est déjà sous l’eau.', [
    c('Tu proposes d’en garder huit', { technique: 2, credibilite: 2, mental: -1 }, 'Il est lu. En entier. Par sept personnes, ce qui multiplie l’audience par sept.', { flag: 'huitpages' }),
    c('Tu le fais passer devant', { reseau: 2, mental: -2, credibilite: 1 }, 'Prêt en deux jours. Le papier est recyclé. Toi, un peu moins.', { sup: 2 }),
    c('Tu le glisses sous la pile', { mental: 1, credibilite: -2 }, 'Il est sorti en mars, daté de janvier. La coquille est en page 1 : « rapport RES ». Elle y est encore.'),
  ], { service: ['production', 'crea', 'conformite'] }),

  /* ─── CE QUI REVIENT ─── */
  ev('g_calque', 'On rouvre le fichier aplati', '« Il faudrait juste déplacer le titre. » Le fichier que tu avais aplati n’a plus de titre. Il a des pixels en forme de titre.', [
    c('Tu reconstruis tout', { technique: 3, mental: -3 }, 'Quatre-vingt-deux calques, de mémoire. Le 47 est revenu tout seul, avec son nom d’origine.', { sup: 4 }),
    c('Tu dis la vérité', { credibilite: 1, reseau: -1, mental: 1 }, '« Donc c’est une photo du document. » Oui. C’est exactement ça.'),
    c('Tu colles un rectangle par-dessus', { mental: 2, technique: 1, credibilite: -1 }, 'Imprimé à dix mille exemplaires. Sous une certaine lumière, on voit le rectangle. Toi, tu ne vois que ça.'),
  ], { graine: true }),
];

export const BADGES_LORE = {
  ...Object.fromEntries(Object.entries(LEGENDES).map(([k, v]) => [k, `Légende croisée : ${v}`])),
  demain: 'Répond le lendemain, par écrit', mail: 'A transformé une réunion en mail', soupe: 'S’est vu servir une soupe par la machine', attestation: 'Sauvé par une attestation encadrée',
  elu: 'Élu au CSE', annexe: 'A lu l’annexe 4', carence: 'A fait valoir son ancienneté', charte: 'A lu la charte informatique', atous: 'A répondu « bien reçu » à tous', puff: 'A fait évacuer l’étage',
  bowl: 'A survécu au bowl du côté fresh', mardi: 'Fidèle à la promo du mardi', graphologue: 'A identifié le voleur de yaourt', perdu: 'S’est perdu exprès dans les jardins', horloge: 'A montré l’horloge',
  gantt: 'Auteur d’un Gantt joli et faux', parc: 'Arrive par le parc', caler: 'A calé le doc à caler', marge: 'A laissé un mot dans la marge', depot: 'A tenu un dépôt de 8 h', doublons: 'A trouvé 153 doublons',
  branche: 'Auteur de « Est-ce branché ? »', vendredi: 'A poussé en prod un vendredi', relu: 'A fait soupirer le lead dev', sixhuit: 'Est passé directement à la 6.8', sixseven: 'A prononcé le mot interdit', dessous: 'A vu les câbles d’en dessous',
  logo: 'A réduit tout sauf le logo', nommage: 'A tenté une règle de nommage', super: 'A demandé ce qui était super', calque: 'A nommé 81 calques sur 82', chasseur: 'A appelé le Chasseur de Coquilles',
  singapour: 'Dit bonsoir le matin', vraiedate: 'A annoncé la vraie date', vadrouille: 'Contrôleur en vadrouille', trombone: 'A normé les trombones', letemps: 'A laissé le temps de lire', peutrefuser: 'A dit qu’on pouvait refuser',
  vert: 'A trouvé l’étage de la RSE', douze: 'A gardé douze diapositives', patient: 'Formateur patient', plafond: 'A formé un plafond', incendie: 'A chronométré l’évacuation', croissants: 'A évacué l’étage en 48 secondes',
  question4: 'Connaît la réponse à la question 4', guide: 'Guide officiel des légendes', 
  gobelets: 'A caché les gobelets', prenomsgourdes: 'A écrit deux cents prénoms', 
  volontaires: 'A réuni six volontaires', agenda: 'A récité un agenda qui n’était pas le sien', huitpages: 'A tenu un rapport en huit pages', 
};

export const FINS_LORE = {
  rc: { tampon: 'RUPTURE CONVENTIONNELLE', texte: 'Un café, un papier, une signature. Départ à l’amiable : personne n’est vraiment ravi. Tu rends le badge, tu gardes le mug, et tu découvres que la porte s’ouvre dans les deux sens.' },
  legende: { tampon: 'LÉGENDE DE LA MAISON', texte: 'Tu as croisé le gnome, ou la chaussette, ou pire. À force, tu fais partie du décor, puis des histoires. Dans dix ans, un nouveau demandera qui tu étais, et la pièce se taira. Il y aura une poursuite et un traversin.' },
};
