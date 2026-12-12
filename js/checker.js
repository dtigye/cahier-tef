/* Cahier TEF offline checker — rule-based feedback for A1 French, no network or AI needed.
   makeChecker(DAYS) -> { check(text, {dayId, kind, gender}), tasks }
   Issue severities: error (fix it), check (probably wrong), accent (spelling), style. */
var makeChecker = (function(){
"use strict";
var L = "\\p{L}";
var B = "(?<![\\p{L}\\p{N}])";          // word start (not after a letter, digit or apostrophe)
var E = "(?![\\p{L}\\p{N}])";            // word end
var VOW = "aeiouyéèêëàâîïôûùœAEIOUYÉÈÊËÀÂÎÏÔÛÙŒ";
var rx = function(src, flags){ return new RegExp(src, flags || "giu"); };
var cap = function(s){ return s.charAt(0).toUpperCase() + s.slice(1); };
var keepCase = function(orig, rep){ return /^[A-ZÀ-Ý]/.test(orig) ? cap(rep) : rep; };

var AVOIR = { "je": "j'ai", "tu": "tu as", "il": "il a", "elle": "elle a", "on": "on a", "nous": "nous avons", "vous": "vous avez", "ils": "ils ont", "elles": "elles ont" };
var SUBJ_BE = "(je suis|tu es|il est|elle est|on est|nous sommes|vous êtes|ils sont|elles sont)";
var BE_FORMS = ["suis","es","est","sommes","êtes","sont","devient","deviennent","devienne","deviennes","devenu","devenue","devenir","devenait","deviendra","deviendrait","reste","restent","semble","semblent","paraît","constitue","constituent","représente","représentent"];
var LANGS = "français|anglais|espagnol|allemand|chinois|portugais|arabe|italien|igbo|yoruba|haoussa|hausa|tiv";
var NAT_CAP = ["Français","Française","Anglais","Anglaise","Canadien","Canadienne","Nigérian","Nigériane","Nigerian","Nigeriane","Ghanéen","Ghanéenne","Américain","Américaine","Espagnol","Espagnole","Allemand","Allemande","Igbo","Yoruba","Haoussa","Hausa","Tiv","Arabe","Chinois","Chinoise","Italien","Italienne","Portugais","Portugaise","Belge","Suisse","Camerounais","Camerounaise","Sénégalais","Sénégalaise","Ivoirien","Ivoirienne","Marocain","Marocaine"];
var MASC_PLACES = "Canada|Nigeria|Nigéria|Ghana|Sénégal|Cameroun|Manitoba|Nouveau-Brunswick|Japon|Maroc|Mexique|Brésil|Togo|Bénin|Niger|Mali|Kenya|Royaume-Uni|Québec";
var FEM_PLACES = "France|Belgique|Suisse|Ontario|Alberta|Afrique|Europe|Angleterre|Italie|Espagne|Allemagne|Chine|Inde|Colombie-Britannique|Nouvelle-Écosse|Saskatchewan|Côte d'Ivoire|Amérique du Nord|Amérique";
var JOBS = "étudiant|étudiante|ingénieur|ingénieure|infirmier|infirmière|médecin|comptable|enseignant|enseignante|avocat|avocate|professeur|professeure|vendeur|vendeuse|chauffeur|informaticien|informaticienne|directeur|directrice|banquier|banquière|cuisinier|cuisinière|secrétaire|journaliste|pharmacien|pharmacienne|technicien|technicienne|fermier|fermière|commerçant|commerçante";
var DAYS_MONTHS = ["Lundi","Mardi","Mercredi","Jeudi","Vendredi","Samedi","Dimanche","Janvier","Février","Mars","Avril","Mai","Juin","Juillet","Août","Septembre","Octobre","Novembre","Décembre"];
var PRON_SKIP = ["ne","n'","me","te","se","m'","t'","s'","le","la","les","l'","lui","leur","y","en","nous","vous"];
var HOMO = ["poste","tour","livre","mode","manche","voile","mémoire","critique","somme","physique","vase","moule","solde","office","pendule","garde","vapeur","crêpe","radio"];
var NOT_VERB = ["aussi","deux","trois","tous","toutes","et","avec","mêmes","même","ensemble","non","oui","à","au","aux","en","chez","pour","de","du","des","un","une","dans","sur","ou","mais","qui","que"];
var ACCENTS = {
  etudiant:"étudiant", etudiante:"étudiante", etudiants:"étudiants", etudier:"étudier", etudie:"étudie", etudies:"étudies", etudions:"étudions", etudiez:"étudiez",
  ecole:"école", tres:"très", francais:"français", francaise:"française", deja:"déjà", apres:"après", frere:"frère", freres:"frères", mere:"mère", pere:"père",
  telephone:"téléphone", cafe:"café", etre:"être", garcon:"garçon", lecon:"leçon", nigerian:"nigérian", nigeriane:"nigériane", ingenieur:"ingénieur",
  reunion:"réunion", interessant:"intéressant", interessante:"intéressante", numero:"numéro", enchante:"enchanté", enchantee:"enchantée",
  ecouter:"écouter", ecoute:"écoute", ecoutes:"écoutes", ecrire:"écrire", ecris:"écris", tele:"télé", eleve:"élève", americain:"américain", americaine:"américaine",
  ghaneen:"ghanéen", senegalais:"sénégalais", voila:"voilà", hopital:"hôpital", theatre:"théâtre", pret:"prêt", prete:"prête", fete:"fête", bientot:"bientôt",
  cinema:"cinéma", deuxieme:"deuxième", troisieme:"troisième", premiere:"première", prefere:"préfère", preferer:"préférer", reveille:"réveille",
  decembre:"décembre", fevrier:"février", aout:"août", metro:"métro", eglise:"église", universite:"université", reponse:"réponse", probleme:"problème",
  ete:"été", fenetre:"fenêtre", celibataire:"célibataire", marie:null, televison:"télévision", television:"télévision", etats:"États", etranger:"étranger",
  diner:"dîner", dejeuner:"déjeuner", petit_dejeuner:"petit-déjeuner", tot:"tôt", meme:"même", leve:"lève", lever:"lever", deux:"deux"
};
var EXTRA_GENDER = { voiture:"f", ville:"f", école:"f", université:"f", banque:"f", rue:"f", chose:"f", personne:"f", semaine:"f", année:"f", heure:"f",
  fois:"f", question:"f", réponse:"f", langue:"f", profession:"f", nationalité:"f", maison:"f", famille:"f", fille:"f", femme:"f", amie:"f", sœur:"f", mère:"f",
  travail:"m", bureau:"m", livre:"m", chien:"m", chat:"m", ami:"m", frère:"m", père:"m", fils:"m", mari:"m", pays:"m", examen:"m", professeur:"m", jour:"m",
  mois:"m", an:"m", soir:"m", matin:"m", "week-end":"m", restaurant:"m", marché:"m", hôpital:"m", magasin:"m", rêve:"m", objectif:"m", cours:"m", français:"m",
  anglais:"m", test:"m", téléphone:"m", ordinateur:"m", appartement:"m", métier:"m", collègue:"x", enfant:"x", comptable:"x", élève:"x", journaliste:"x", secrétaire:"x" };
var EXTRA_ADJ = [["content","contente"],["prêt","prête"],["fatigué","fatiguée"],["étudiant","étudiante"],["intéressant","intéressante"],["occupé","occupée"],
  ["heureux","heureuse"],["seul","seule"],["nouveau","nouvelle"],["beau","belle"],["vieux","vieille"],["bon","bonne"],["sportif","sportive"],["gentil","gentille"],
  ["sérieux","sérieuse"],["américain","américaine"],["français","française"],["anglais","anglaise"],["nigérian","nigériane"],["ghanéen","ghanéenne"],
  ["canadien","canadienne"],["mauvais","mauvaise"],["intelligent","intelligente"],["noir","noire"],["blanc","blanche"],["vert","verte"],["bleu","bleue"],
  ["joli","jolie"],["marié","mariée"],["divorcé","divorcée"],["petit","petite"],["grand","grande"],["fort","forte"],["méchant","méchante"],["fier","fière"],
  ["premier","première"],["dernier","dernière"],["prochain","prochaine"],["arrivé","arrivée"],["né","née"],["allé","allée"],["parti","partie"],["venu","venue"],
  ["infirmier","infirmière"],["ingénieur","ingénieure"],["enseignant","enseignante"],["avocat","avocate"],["vendeur","vendeuse"],["délicieux","délicieuse"],
  ["important","importante"],["libre","libre"],["disponible","disponible"],["calme","calme"],["organisé","organisée"],["souriant","souriante"]];
var DETECT = {
  greet: [/(?:^|[\s"«])(bonjour|bonsoir|salut|cher|chère)(?![\p{L}])/iu, "A greeting (Bonjour / Salut / Cher …)"],
  close: [/(à bientôt|cordialement|merci|bisous|à samedi|à dimanche|à demain|bonne journée)/iu, "A closing (Merci / À bientôt / Cordialement)"],
  name: [/m'appelle|mon nom est|mon prénom/iu, "Your name (Je m'appelle …)"],
  job: [/(je suis|j'étudie|je travaille|je suis étudiant)/iu, "What you do (Je suis … / Je travaille …)"],
  live: [/habite|j'habite|je vis/iu, "Where you live (J'habite à …)"],
  langs: [/parle/iu, "Languages you speak (Je parle …)"],
  why: [/parce que|parce qu'|pour (?:immigrer|habiter|travailler|vivre|le canada|aller)/iu, "Why (parce que … / pour …)"],
  family: [/(père|mère|frère|sœur|soeur|fils|fille|femme|mari|enfant|parents|famille|grand-mère|grand-père|grands-parents|cousin)/iu, "Family members"],
  indef: [/(?<![\p{L}'])(un|une|des)(?![\p{L}])/iu, "un / une / des"],
  def: [/(?<![\p{L}'])(le|la|les|l')/iu, "le / la / les"],
  time: [/heures?(?![\p{L}])|midi|minuit/iu, "Times (à … heures)"],
  nous: [/(?<![\p{L}])nous\s+\p{L}+ons(?![\p{L}])|nous sommes/iu, "One sentence with nous (-ons)"],
  vous: [/(?<![\p{L}])vous\s+\p{L}+(ez|êtes)(?![\p{L}])/iu, "One sentence with vous (-ez)"],
  q: [/\?/u, "A question (?)"],
  estceque: [/est-ce que|est-ce qu'/iu, "est-ce que"],
  qword: [/(?<![\p{L}])(où|quand|comment|pourquoi|combien|qui|quel|quelle|quels|quelles)(?![\p{L}])/iu, "A question word (où, quand, comment …)"],
  neg: [/(?<![\p{L}])(ne|n')\s*\p{L}*.*?(pas|jamais|plus|rien)(?![\p{L}])/iu, "A negative (ne … pas)"],
  ilya: [/il y a/iu, "il y a"],
  ilnya: [/il n'y a pas/iu, "il n'y a pas de"],
  poss: [/(?<![\p{L}])(mon|ma|mes|ton|ta|tes|son|sa|ses|notre|nos|votre|vos|leur|leurs)(?![\p{L}])/iu, "Possessives (mon / ma / mes …)"],
  refl: [/(?<![\p{L}])(me|te|se|m'|t'|s'|nous nous|vous vous)\s*(lève|lèves|lèvent|levons|levez|réveille|douche|lave|habille|brosse|dépêche|repose|couche|promène|appelle)/iu, "Reflexive verbs (je me lève …)"],
  seq: [/(d'abord|ensuite|puis|enfin|après)/iu, "Sequencing words (d'abord, ensuite, enfin)"],
  futur: [/(?<![\p{L}])(vais|vas|va|allons|allez|vont)\s+(?:me\s+|te\s+|se\s+|m'|t'|s')?\p{L}+(er|ir|re)(?![\p{L}])/iu, "Near future (je vais + infinitive)"],
  freq: [/(toujours|souvent|parfois|quelquefois|rarement|jamais|tous les|chaque|fois par|d'habitude|en général)/iu, "Frequency words (souvent, toujours …)"],
  depuis: [/depuis/iu, "depuis"], pendant: [/pendant/iu, "pendant"], dans: [/dans\s+(un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|\d+)\s+(an|ans|mois|semaine|semaines|jours?)/iu, "dans + time (dans six mois)"],
  date: [/(?<![\p{L}])le\s+(\d{1,2}|premier|1er)\s+\p{L}+|janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre/iu, "A date (le 14 mars)"],
  bday: [/anniversaire/iu, "Your birthday (Mon anniversaire est …)"],
  demo: [/(?<![\p{L}])(ce|cet|cette|ces)(?![\p{L}])/iu, "ce / cette / ces"],
  money: [/dollars?|euros?|\$|€|nairas?/iu, "Prices (… dollars)"],
  numwords: [/(vingt|trente|quarante|cinquante|soixante|quatre-vingt|cent|mille)/iu, "Numbers written in words"],
  country: [/(?<![\p{L}])(au|en|aux)\s+\p{Lu}/u, "au / en / aux + country"],
  nat: [/(canadien|nigérian|français|anglais|ghanéen|américain|camerounais|sénégalais|ivoirien|marocain|belge|suisse)/iu, "A nationality"],
  hair: [/cheveux|yeux/iu, "Appearance (les cheveux, les yeux)"],
  week: [/week-end|samedi|dimanche/iu, "The weekend"],
  days: [/(?<![\p{L}])(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?![\p{L}])/iu, "Days of the week"],
  weather: [/il fait|il pleut|il neige|degrés/iu, "Weather (il fait …)"],
  partitive: [/(?<![\p{L}])(du|de la|de l')\s/iu, "du / de la / de l'"],
  transport: [/en (bus|voiture|train|avion|métro|taxi)|à (pied|vélo)|prends le/iu, "Transport (en bus, à pied …)"],
  origin: [/viens d|viens du|viens des|originaire/iu, "Where you come from (Je viens de …)"],
  duration: [/(prend|dure)\s|minutes|une heure/iu, "How long it takes"],
  polite: [/pourriez|pouvez-vous|je voudrais|est-ce que je peux/iu, "Polite forms (Je voudrais / Pourriez-vous …)"],
  directions: [/tout droit|à gauche|à droite|tourne|traverse/iu, "Directions (tout droit, à gauche …)"],
  placeprep: [/à côté|en face|entre|près d|derrière|devant/iu, "Place words (à côté de, en face de …)"],
  avail: [/disponible|le soir|le matin|samedi|lundi|mercredi/iu, "Your availability"],
  level: [/débutant|débutante|niveau/iu, "Your level (débutant)"],
  register: [/inscrire|inscription|m'inscrire/iu, "That you want to register"],
  irre: [/(?<![\p{L}])(finis|finit|finissons|finissez|choisis|choisit|remplis|remplit|réussis|attends|attend|attendons|réponds|répond|vends|vend|entends|entend|perds|perd|descends|descend)(?![\p{L}])/iu, "-ir / -re verbs (finir, attendre …)"],
  savoir: [/(?<![\p{L}])(sais|sait|savons|savez|savent)(?![\p{L}])/iu, "savoir (je sais …)"],
  connaitre: [/connais|connaît|connait|connaissons|connaissez/iu, "connaître (je connais …)"],
  dream: [/rêve|immigrer|m'installer|nous installer|s'installer/iu, "Your plan (immigrer, s'installer)"],
  imper: [/(?:^|[.!:\n]\s*)(?:ne\s+)?\p{Lu}\p{Ll}+ez(?![\p{L}])/u, "Imperative (Lavez, Ajoutez …)"],
  goal: [/tef|objectif|examen/iu, "Your goal (TEF Canada)"],
  invite: [/chez moi|viens|venir/iu, "The invitation (Tu viens chez moi ?)"],
  confirm: [/confirm|répond|dis-moi/iu, "Ask them to confirm"],
  food: [/mange|repas|riz|poulet|gâteau|plat/iu, "What you will eat"],
  home: [/maison|appartement|chambre/iu, "Your home"],
  problem: [/trop (petit|grand)|taille|problème/iu, "The problem (trop petite, la taille …)"],
  places: [/(?<![\p{L}])(au|à la|à l')\s+(marché|banque|poste|pharmacie|hôpital|supermarché|gare|aéroport|parc|bibliothèque|musée|magasin|cinéma|église|mosquée|travail|bureau|centre-ville)/iu, "Places (au marché, à la banque …)"],
  pc: [/(?<![\p{L}])(ai|as|a|avons|avez|ont|suis|es|est|sommes|êtes|sont)\s+(?:pas\s+|jamais\s+|déjà\s+|bien\s+|beaucoup\s+)?\p{L}+(é|ée|és|ées|i|is|it|u|ue|us|ert|ort|ait|eint|int|ou)(?![\p{L}])/iu, "Passé composé (j'ai mangé, je suis allé)"],
  etre_pc: [/(?<![\p{L}])(suis|es|est|sommes|êtes|sont)\s+(allée?s?|venue?s?|arrivée?s?|partie?s?|sortie?s?|entrée?s?|rentrée?s?|restée?s?|tombée?s?|née?s?|morte?s?|montée?s?|descendue?s?|retournée?s?|devenue?s?|revenue?s?|passée?s?)(?![\p{L}])/iu, "Passé composé with être (je suis allé)"],
  imp: [/(?<![\p{L}])\p{L}+(ais|ait|ions|iez|aient)(?![\p{L}])/iu, "Imparfait (j'étais, il faisait)"],
  futs: [/(?<![\p{L}])\p{L}+(rai|ras|ra|rons|rez|ront)(?![\p{L}])/iu, "Futur simple (je travaillerai)"],
  cond: [/(?<![\p{L}])\p{L}+(rais|rait|rions|riez|raient)(?![\p{L}])/iu, "Conditionnel (je voudrais, ce serait)"],
  si_hyp: [/(?<![\p{L}])(?:si\s+|s')[^.!?;\n]{0,40}?(?<![\p{L}])\p{L}+(ais|ait|ions|iez|aient)(?![\p{L}])/iu, "Si + imparfait → conditionnel"],
  subj: [/((?<![\p{L}])si \p{L}+(?<!bien)|il serait (?:\p{L}+ment )?(?:plus )?(?:souhaitable|préférable|important|essentiel|nécessaire|utile|bon|juste|raisonnable|temps)|je propose|propose|proposons|il faut|il faudrait|en sorte|je regrette|regrette|regrettons|voudrait|voudraient|aimerait|aimerions|il vaut mieux|il est temps|je veux|veut|voulons|voulez|veulent|je voudrais|j'aimerais|je souhaite|souhaite|souhaitons|je préfère|préfère|j'exige|exige|je demande|bien|pour|afin|avant|sans|à moins|jusqu'à ce|à condition|il est (?:important|essentiel|nécessaire|indispensable|possible|impossible|dommage|normal|urgent|préférable|rare)|il se peut|encore faut-il|faut-il|je ne pense pas|je ne crois pas|ne pense pas|ne crois pas|je doute|doute|j'ai peur|a peur|je suis (?:content|contente|heureux|heureuse|triste|surpris|surprise|désolé|désolée|ravi|ravie)|c'est dommage)\s+(?:(?:aussi|vraiment|absolument|surtout|donc|même|bien|tellement|très|simplement|seulement)\s+)?qu/iu, "A subjunctive trigger (il faut que, bien que, je veux que …)"],
  rel: [/(?<![\p{L}])(qui|que|qu'|dont|où)(?![\p{L}])/iu, "Relative pronouns (qui, que, dont, où)"],
  dontou: [/(?<![\p{L}])(dont|où)(?![\p{L}])/iu, "dont / où"],
  conn: [/((?:^|[.!?;]\s+)or,|dès lors|il n'en demeure pas moins|il n'en reste pas moins|toujours est-il|autrement dit|de même|d'autant plus|tout d'abord|en fin de compte|en définitive|si bien qu|par exemple|premièrement|deuxièmement|troisièmement|en définitive|non seulement|d'abord|ensuite|puis|de plus|en effet|par contre|certes|d'une part|d'autre part|en somme|toutefois|par conséquent|en outre|par ailleurs|cependant|pourtant|néanmoins|en revanche|donc|alors|c'est pourquoi|ainsi|enfin|finalement|soudain|tout à coup|à ce moment-là|heureusement|malheureusement|en conclusion|pour conclure)/iu, "Linking words (d'abord, cependant, donc …)"],
  cause: [/(parce que|car|puisque|grâce à|grâce au|grâce aux|à cause de|à cause du|à cause des|étant donné|en raison de|donc|c'est pourquoi|si bien que|par conséquent)/iu, "Cause and consequence (car, donc, grâce à …)"],
  concess: [/(je vous l'accorde|je te l'accorde|contrairement à|certes|par contre|il est vrai que|toutefois|bien que|quoique|même si|malgré|pourtant|cependant|alors que|tandis que|en revanche|néanmoins|avoir beau)/iu, "Concession or contrast (bien que, même si, malgré …)"],
  opin: [/(je (?:la |le )?partage|je ne (?:la |le )?partage|je pense qu|je crois qu|je trouve qu|à mon avis|selon moi|d'après moi|il me semble qu|je suis convaincue? qu|pour ma part|je partage|je ne partage pas|à mes yeux|personnellement|je suis (?:tout à fait |entièrement )?(?:d'accord|contre|pour))/iu, "Your opinion (à mon avis, je pense que …)"],
  agree: [/(d'accord|je partage|je ne partage pas|vous avez raison|tu as raison|au contraire|certes)/iu, "Agree or disagree (je suis d'accord, certes …)"],
  compar: [/(plus|moins|aussi)\s+[\p{L}' -]{2,30}\s+que|meilleure?s?|mieux/iu, "A comparison (plus … que, meilleur)"],
  objpron: [/(?<![\p{L}])(je|tu|il|elle|on|nous|vous|ils|elles|ne|n')\s+(le|la|les|l'|lui|leur|y|en)\s*\p{L}/iu, "An object pronoun (je le vois, je lui parle, j'y vais)"],
  consequence: [/(?<![\p{L}])(donc|alors|c'est pourquoi|c'est pour ça qu|par conséquent|si bien qu|tellement|de sorte qu|ainsi|en conséquence)/iu, "Consequence (donc, c'est pourquoi, par conséquent …)"],
  fraction: [/(la moitié|un tiers|deux tiers|un quart|trois quarts|un cinquième|un dixième)/iu, "A fraction (la moitié, un tiers …)"],
  wc80: [/(?:\S+\s+){79}\S+/u, "At least 80 words (TEF writing A)"],
  wc200: [/(?:\S+\s+){199}\S+/u, "At least 200 words (TEF writing B)"],
  wc250: [/(?:\S+\s+){249}\S+/u, "At least 250 words (DALF essay)"],
  wc180: [/(?:\S+\s+){179}\S+/u, "At least 180 words (DALF synthesis: about 220)"],
  hypo2: [/(à supposer qu|pour peu qu|au cas où|quand bien même|en admettant qu|dans l'hypothèse où|à condition qu|pourvu qu)/iu, "Advanced hypothesis (à supposer que, pour peu que, quand bien même …)"],
  concess2: [/(aussi \p{L}+ (?:soit|soient|soit-il|soient-ils|soient-elles)|quelque[s]? \p{L}+ qu|si \p{L}+ qu(?:e|') |où qu|quoi qu|qui que|quel(?:le)?s? que soi|il n'en demeure pas moins|il n'en reste pas moins|toujours est-il|quitte à|certes)/iu, "C1 concession (quoi que, si … que, il n'en demeure pas moins …)"],
  modal: [/(il semblerait|semblerait|aux dires d|prétendument|selon toute vraisemblance|à en croire|il paraîtrait|serait responsable|seraient|supposé|présumé|d'après)/iu, "Distance and modalisation (il semblerait que, aux dires de …)"],
  inversion: [/(?<![\p{L}])(?:peut-être|aussi|ainsi|sans doute|encore|du moins|à peine)\s+(?:(?:me|te|se|nous|vous|le|la|les|lui|leur|en|y)\s+)?\p{L}+-(?:t-)?(?:il|elle|on|ils|elles|nous|vous)(?![\p{L}])/iu, "Stylistic inversion (peut-être faut-il, ainsi convient-il …)"],
  relcomp: [/(?<![\p{L}])(auquel|auxquels|auxquelles|à laquelle|duquel|desquels|desquelles|de laquelle|lequel|laquelle|lesquels|lesquelles)(?![\p{L}])/iu, "Compound relatives (auquel, duquel, grâce auquel …)"],
  plan: [/(dans un premier temps|dans un second temps|dans un deuxième temps|je commencerai par|nous verrons|j'aborderai|je montrerai|pour conclure|en guise de conclusion|enfin, nous)/iu, "Announcing a plan (dans un premier temps, nous verrons …)"],
  reform: [/(autrement dit|en d'autres termes|c'est-à-dire|à savoir|soit|en somme|bref)/iu, "Reformulation markers (autrement dit, en d'autres termes …)"],
  figure: [/(ce n'est pas rien|pas mal|n'est pas sans|ne sont pas sans|pour ne pas dire|le moins qu'on puisse dire|il s'est éteint|nous a quittés|une mer de|des milliers de fois|on ne peut plus|loin d'être)/iu, "Figures of speech (litote, euphémisme, hyperbole)"],
  ppagree: [/(?<![\p{L}])(?:que |qu'|les |l'|la )[^.!?;]{0,25}?(?<![\p{L}])(?:ai|as|a|avons|avez|ont|avais|avait|avions|aviez|avaient|aurai|aura|aurons|auront)\s+(?:déjà\s+|bien\s+|tous\s+|toutes\s+|toujours\s+)?\p{L}+(?:ée|ées|és|ise|ises|ite|ites|erte|ertes|ues|ue|ies|ie|aite|aites|inte|intes|its|is)(?![\p{L}])/iu, "Participle agreement after que / les / l' (les lettres que j'ai reçues)"],
  persuade: [/(tu n'as rien à perdre|c'est l'occasion ou jamais|ça revient à|justement|je te comprends|qui ne tente rien|tu m'as dit qu|vous m'avez dit qu|imagine qu|imaginez qu|qu'est-ce que tu risques|qu'est-ce que vous risquez|tu ne le regretteras pas|vous ne le regretterez pas|ça vaut le coup|ne t'inquiète pas|ne vous inquiétez pas|si tu n'aimes pas|si vous n'aimez pas|c'est grâce à|moi, quand|moi, c'est)/iu, "Persuasion (tu m'as dit que, imagine que, qu'est-ce que tu risques ?)"],
  passive_any: [/(?<![\p{L}])(est|sont|a été|ont été|avait été|avaient été|sera|seront|serait|seraient|était|étaient)\s+(?:\p{L}+ment\s+)?\p{L}+(?:é|ée|és|ées|is|ise|ises|it|ite|its|ites|u|ue|us|ues|ert|erte|erts|ertes)(?![\p{L}])/iu, "Passive voice (est construit, a été évacué)"],
  lequel: [/(?<![\p{L}])(lequel|laquelle|lesquels|lesquelles|auquel|auxquels|auxquelles|duquel|desquels|desquelles)(?![\p{L}])/iu, "lequel, auquel, duquel …"],
  nominal: [/(?<![\p{L}])(?:la|le|l'|les)\s*\p{L}{3,}(?:tion|ment|ité|ence|ance|age|ure)s?\s+(?:de|des|du|d')(?![\p{L}])|(?<![\p{L}])(exploitation|utilisation|protection|consommation|production|participation|présentation|organisation|proposition|envoi|commande|décoration|rédaction|réservation|collecte|formation|évaluation|lancement|report|réfection|recherche|construction|fermeture|ouverture|hausse|baisse|développement|arrivée|départ|attente|réparation|prolongement|mise en place|augmentation|diminution|création|suppression|installation|amélioration|réduction|interdiction|gestion|annonce|achat|vente|retard|maintien)(?![\p{L}])/iu, "Nominalisation (la construction, la hausse …)"],
  cause2: [/(étant donné qu|vu qu|du fait qu|du fait de|du fait d'|en raison d|faute d|sous prétexte qu|d'autant plus qu|non qu)/iu, "Advanced cause (étant donné que, faute de …)"],
  condpasse: [/(?<![\p{L}])(aurais|aurait|aurions|auriez|auraient|serais|serait|serions|seriez|seraient)\s+(?:(?:pas|jamais|peut-être|sans doute|probablement|bien|déjà|au moins|tellement)\s+)*\p{L}+(?:é|ée|és|ées|i|ie|is|ies|u|ue|us|ues|it|ite|its|ites|ert|erte|û)(?![\p{L}])/iu, "Conditionnel passé (j'aurais dû, il serait venu)"],
  soutenu: [/(?<![\p{L}])(en outre|par ailleurs|néanmoins|dès lors|à cet égard|il convient|s'avère|s'avèrent|s'avérer|constitue|constituent|engendre|engendrer|engendrent|favorise|favoriser|favorisent|nuit à|nuisent|enjeu|enjeux|en définitive|dans la mesure où|nombre d'|de nombreux|de nombreuses|suscite|susciter|notamment|toutefois)(?![\p{L}])/iu, "Formal register (il convient de, s'avérer, en outre …)"],
  oppose2: [/((?:^|[.;!?]\s*)or\s*,|au lieu d|loin d|quand bien même|en dépit d|il n'en demeure pas moins|pour autant|paradoxalement|à l'inverse|contrairement à|(?<![\p{L}])si \p{L}+ qu)/iu, "B2 opposition (or, loin de, si … que, quand bien même)"],
  reportverb: [/(?<![\p{L}])(affirme|affirment|souligne|soulignent|rappelle|rappellent|estime|estiment|reconnaît|reconnaissent|admet|admettent|dénonce|dénoncent|préconise|préconisent|s'interroge|s'interrogent|met en garde|mettent en garde|déplore|déplorent|insiste|insistent|soutient|soutiennent|déclare|déclarent|mentionne|mentionnent|s'attaque)(?![\p{L}])/iu, "Precise reporting verbs (souligne, reconnaît, préconise …)"],
  trend: [/(?<![\p{L}])(augment\p{L}*|baiss\p{L}*|hausse|chut\p{L}*|grimp\p{L}*|recul\p{L}*|progress\p{L}*|stagn\p{L}*|stabilis\p{L}*|bondi\p{L}*|sommet|record|pic|diminu\p{L}*|effondr\p{L}*|fluctu\p{L}*)(?![\p{L}])/iu, "Trend language (grimper, chuter, se stabiliser …)"],
  dataword: [/(?<![\p{L}])(soit|contre|respectivement|par rapport à|en moyenne|près de|environ|la moitié|un tiers|un quart)(?![\p{L}])/iu, "Data language (soit, contre, respectivement …)"],
  neg2: [/((?<![\p{L}])(?:ne|n')\s*(?:[\p{L}']+\s+){0,3}?(?:que|qu'|guère|nullement|aucunement|nulle part)|(?<![\p{L}])ni\s+[^.;]{1,40}?\sni\s|(?<![\p{L}])aucune?\s+[\p{L}' ]{1,30}?\s(?:ne|n'))/iu, "B2 negation (ne … que, ne … guère, ni … ni, aucun)"],
  datainterp: [/(à première vue|en réalité|autrement dit|relativis|trompeu|témoign|traduisent|révèle|étay|chiffres à l'appui|l'écart)/iu, "Interpreting figures (à première vue, en réalité, autrement dit …)"],
  subjpasse: [/(?<![\p{L}])(aie|aies|ait|ayons|ayez|aient|sois|soit|soyons|soyez|soient)\s+(?:(?:pas|jamais|déjà|bien|tous|toutes|enfin|toujours|vraiment)\s+)*\p{L}+(?:é|ée|és|ées|i|ie|is|ies|u|ue|us|ues|it|ite|its|ites|ert|erte|û)(?![\p{L}])/iu, "Subjonctif passé (qu'il ait fini, bien qu'elle soit partie)"],
  debate: [/(sur le plan|quant aux?|quant à|du point de vue|si certains|d'autres (?:considèrent|estiment|pensent)|il convient de distinguer|d'une part|d'autre part)/iu, "Debate structures (sur le plan …, quant à …, si certains …)"],
  feeling: [/(à mon grand|à ma grande|à notre grand|à notre grande|c'est avec (?:une |beaucoup d'|une grande |une immense )?(?:\p{L}+ )?(?:émotion|fierté|joie|tristesse|regret|plaisir|indignation)|je tiens à (?:vous )?exprimer|ma reconnaissance|ma gratitude|je n'en reviens|le cœur serré|aux anges|(?<![\p{L}])(?:ému|émue|soulagé|soulagée|déçu|déçue|indigné|indignée|reconnaissant|reconnaissante|bouleversé|bouleversée)(?![\p{L}]))/iu, "Feelings (à mon grand soulagement, c'est avec émotion que …)"],
  futant: [/(?<![\p{L}])(aurai|auras|aura|aurons|aurez|auront|serai|seras|sera|serons|serez|seront)\s+(?:(?:déjà|bien|tous|toutes|enfin|été|reçu)\s+)*\p{L}+(?:é|ée|és|ées|i|ie|is|ies|u|ue|us|ues|it|ite|its|ites|ert|erte|û)(?![\p{L}])/iu, "Futur antérieur (j'aurai fini, nous serons partis)"],
  timeexpr: [/(d'ici|au plus tard|dans (?:\d+|deux|trois|quatre|une|un|quelques) |en (?:deux|trois|quatre|\d+) (?:jours|semaines|mois)|à partir du|à partir de|jusqu'au|après avoir|après être|une fois (?:le|la|les|l'))/iu, "Time limits (d'ici, au plus tard, une fois …)"],
  guess: [/(ai dû|as dû|a dû|avons dû|avez dû|ont dû|doit être|doivent être|(?<![\p{L}])aura (?:sans doute |encore )?\p{L}+(?:é|i|u|is|it)(?![\p{L}])|sans doute|il se peut (?:aussi |donc |bien )?qu|peut-être qu|probablement|sûrement|vraisemblablement)/iu, "Supposition (il a dû, il aura oublié, il se peut que …)"],
  process: [/(la première étape|consiste à|une fois (?:le|la|les|l')|ce n'est qu'après|sous réserve|faute d|mieux vaut|il est fortement conseillé|avant tout)/iu, "Process language (la première étape consiste à, une fois …)"],
  proposal: [/(je propose|vous proposer|dans un premier temps|dans un second temps|permettrait|le coût serait|je sollicite|à terme|nous constatons|je constate)/iu, "Proposal moves (je propose, dans un premier temps, je sollicite …)"],
  causeverb: [/(?<![\p{L}])(entraîn\p{L}*|provoqu\p{L}*|engendr\p{L}*|favoris\p{L}*|contribu\p{L}*|accroî\p{L}*|accroi\p{L}*|découl\p{L}*|résult\p{L}*|s'expliqu\p{L}*|à l'origine d)/iu, "Cause-effect verbs (entraîner, découler de, favoriser …)"],
  dislocation: [/([\p{L}' -]{3,30},\s*(?:je|j'|il|elle|ils|elles|on|ça)\s*(?:ne\s+|n')?(?:le|la|l'|les|y|en)(?![\p{L}])|(?:^|[.!?,]\s*)(?:Moi|Toi|Lui|Eux),)/u, "Spoken emphasis (Le français, je l'adore ; Moi, …)"],
  hedge: [/(suggèr\p{L}*|suggérer|laiss\p{L}* penser|il semblerait|il semble qu|pourrait|pourraient|selon toute vraisemblance|à ce jour|corrélation|restreint|prématuré|ne permet pas de conclure|n'a démontré)/iu, "Hedging (suggère, pourrait, à ce jour …)"],
  negot: [/(compte tenu d|j'espérais|serait-il possible|revoir (?:l'offre )?à la hausse|je serais prête?|à condition qu|en contrepartie|terrain d'entente|marge de manœuvre|contre-proposition)/iu, "Negotiation moves (compte tenu de, je serais prêt à … à condition que …)"],
  paraph: [/(autrement dit|c'est-à-dire|en d'autres termes|si je comprends bien|ce que vous voulez dire)/iu, "Paraphrase markers (autrement dit, en d'autres termes …)"],
  nvc: [/(je me suis sentie?|je me sens|j'ai l'impression|j'ai eu l'impression|j'ai (?:simplement |juste )?besoin qu|serait-il possible|il me semble|malentendu|j'ai remarqué)/iu, "Constructive conflict language (je me suis senti, j'ai besoin que …)"],
  report: [/(il a été convenu|il a été décidé|il est ressorti|à l'unanimité|à la majorité|ont exprimé des réserves|la séance est levée|a présenté|a souligné|a rappelé|compte rendu)/iu, "Report formulas (il a été convenu que, à l'unanimité …)"],
  verbprep: [/(?<![\p{L}])(commenc\p{L}*|continu\p{L}*|réuss\p{L}*|réussi|habitu\p{L}*|hésit\p{L}*|cherch\p{L}*|aid\p{L}*|encourag\p{L}*|décid\p{L}*|essa\p{L}*|accept\p{L}*|refus\p{L}*|oubli\p{L}*|évit\p{L}*|efforc\p{L}*|conseill\p{L}*|demand\p{L}*|fini\p{L}*|arrêt\p{L}*|apprend\p{L}*|appris)\s+(?:[\p{L}']+\s+){0,2}?(?:à|de|d')\s*(?:[mts]'|se\s+|me\s+|te\s+)?\p{L}+(?:er|ir|re|oir)(?![\p{L}])/iu, "Verb + à / de + infinitive (réussir à, décider de …)"],
  participle: [/((?<![\p{L}])(?:ayant|étant)\s+\p{L}+(?:é|ée|és|ées|i|is|u|ue|us|it|û)(?![\p{L}])|(?:^|[.;]\s*)(?:Ne\s+)?\p{L}{3,}ant\s|(?<![\p{L}])(?:personnes|candidats|employés|étudiants|participants)\s+\p{L}{3,}ant(?![\p{L}]))/iu, "Participle clauses (ayant terminé, disposant de …)"],
  pronominal: [/(?<![\p{L}])(?:me|te|se|nous|vous|s'|m'|t')\s*(?:suis|es|est|sommes|êtes|sont)\s+(?:(?:\p{L}+ment|pas|jamais|toujours|souvent|parfois|alors|ensuite|enfin)\s+)?\p{L}+(?:é|ée|és|ées|i|ie|is|ies|u|ue|us|ues|it|ite|its|ites)(?![\p{L}])/iu, "Pronominal verbs in the past (ils se sont parlé, elle s'est inscrite)"],
  idiom: [/(les yeux de la tête|pain sur la planche|à pic|main à la pâte|le cafard|un lapin|dans la lune|taureau par les cornes|déborder le vase|poil dans la main|aux oiseaux|grain de sel|épingle du jeu|casser les pieds|tête dans les nuages)/iu, "Idioms (avoir du pain sur la planche, tomber à pic …)"],
  balance: [/(d'un côté|de l'autre|d'une part|d'autre part|autant [^.;]{3,80}?, autant|non seulement|l'emporte|l'emportent|encore faut-il|certes)/iu, "Balance structures (d'un côté … de l'autre, autant … autant …)"],
  identity: [/(je me sens|je me considère|je me reconnais|au fil des|de plus en plus|de moins en moins|appartenance|identité|je suis devenu|langue maternelle)/iu, "Identity and belonging (je me sens à la fois …, au fil des années …)"],
  legal: [/(a le droit de|ont le droit de|avoir le droit de|tenu de|tenus de|tenue de|tenues de|il incombe|nul ne|nul n'|autorisés? à|autorisées? à|il est interdit|garantit|garantissent|est permis)/iu, "Legal register (avoir le droit de, être tenu de, nul ne peut …)"],
  forecast: [/(?<![\p{L}])(devrai(?:t|ent)|pourrai(?:t|ent)|il est probable|il se peut|risque(?:nt)? de|d'ici \d{4}|d'ici dix|d'ici \p{L}+ ans)/iu, "Forecasts with nuance (devrait, pourrait, il est probable que …)"],
  solution: [/(il pourrait être envisagé|une piste consisterait|une première consisterait|consisterait à|il serait souhaitable|il conviendrait|il est impératif|ce qui permettrait)/iu, "Formal solutions (une piste consisterait à, il conviendrait de …)"],
  attitude: [/(enthousiasme|ironie|résignation|réticen\p{L}*|sceptique|ironique|résigné\p{L}*|enthousiaste)/iu, "Naming attitudes (ironie, résignation …)"],
  quote: [/«[^»]{3,}»/u, "A quotation (« … », a déclaré …)"],
  source: [/(?<![\p{L}])(selon|d'après)\s+\p{L}/iu, "A source (selon …, d'après …)"],
  timemark: [/(depuis ce jour|jours avant|jours plus tôt|semaines plus tôt|la veille|le lendemain|ce jour-là|à ce moment-là|plus tard|au bout d|dès que|dès qu'|auparavant|la semaine suivante|le mois suivant|l'année suivante)/iu, "Past time markers (la veille, le lendemain …)"],
  demopron: [/(?<![\p{L}])(celui|celle|ceux|celles)(?![\p{L}])/iu, "celui, celle, ceux, celles"],
  adverb: [/(?<![\p{L}])(?!(?:apparte|parle|charge|héberge|testa|ci|rende|verse|prélève|finance|classe|déplace|loge|mo|paie|gouverne|com|docu|départe|traite|enseigne|événe|évène|bâti|médica|senti|développe|change|environne|établisse|investisse|rembourse|recrute|déménage|élé|argu|instru|monu|seg|supplé|ali|engage|fonctionne|aménage|abonne|comporte|place|règle|lance|mouve|juge|stationne|commence|renseigne|li|ver|cle|ce|se|ju|équipe|ense|paye|rapproche|arrondisse|accompagne|tempéra|vête|logi|réchauffe|licencie|recense|fréquente|rassemble|regroupe|traite|bouleverse|encourage|avance|éloigne|clavarde)ment(?![\p{L}]))\p{L}{3,}ment(?![\p{L}])/iu, "Adverbs in -ment (rapidement, couramment)"],
  pj: [/(ci-joint|pièces? jointes?|vous trouverez ci|veuillez trouver)/iu, "Mention the attachment (Vous trouverez ci-joint …)"],
  superl: [/(?<![\p{L}])(le|la|les|l')\s*(plus|moins)\s+\p{L}{3,}|(?<![\p{L}])(le|la|les)\s+meilleure?s?|(?<![\p{L}])le mieux/iu, "A superlative (le plus …, le meilleur)"],
  pronorder: [/(?<![\p{L}])(me|te|nous|vous|se)\s+(le|la|les)(?![\p{L}])|(?<![\p{L}])[mts]'(en|y)(?![\p{L}])\s|(?<![\p{L}])(le|la|les)\s+(lui|leur)(?![\p{L}])|-(le|la|les)-(moi|toi|lui|nous|vous|leur)|(?<![\p{L}])(lui|leur)\s+en(?![\p{L}])/iu, "Two pronouns together (je te le donne, donne-le-moi)"],
  yen: [/(?<![\p{L}])(y|en)\s+\p{L}|(?<![\p{L}])[jmtsn]'(y|en)(?![\p{L}])/iu, "y or en"],
  passive: [/(est|sont|a été|ont été|sera|seront|était|étaient)\s+\p{L}+(é|ée|és|ées|is|ise|it|ite|u|ue|us)\s+par(?![\p{L}])/iu, "A passive (… est organisé par …)"],
  pqp: [/(avais|avait|avions|aviez|avaient|étais|était|étions|étiez|étaient)\s+(?:déjà\s+|pas\s+)?\p{L}+(é|ée|és|ées|i|is|u|ue|us|it|ert)(?![\p{L}])/iu, "Plus-que-parfait (j'avais fini)"],
  gerund: [/(?<![\p{L}])en\s+\p{L}+ant(?![\p{L}])/iu, "A gerund (en travaillant)"],
  formal: [/(madame|monsieur|je vous prie|veuillez|je me permets|dans l'attente|cordialement|salutations)/iu, "Formal letter formulas (Madame, Monsieur … Veuillez agréer …)"],
  advice: [/(tu devrais|vous devriez|il faudrait|à ta place|à votre place|je te conseille|je vous conseille|il vaut mieux)/iu, "Advice (tu devrais, à ta place …)"],
  goalpour: [/(pour que|afin que|afin de|afin d'|dans le but de|pour (?:ne pas )?\p{L}+(?:er|ir|re|oir)(?![\p{L}]))/iu, "Purpose (pour que, afin de)"],
  numbers: [/\d|pour cent|%|million|milliard|moitié|tiers|quart/iu, "Figures or proportions"],
  question10: [/\?/u, "Questions (?)"],
  reported: [/(?<![\p{L}])(dit|disent|a dit|ont dit|demande|demandent|a demandé|ont demandé|explique|expliquent|a expliqué|répond|répondent|a répondu|veut savoir|veulent savoir|voudrait savoir|précise|annonce|affirme|raconte)\s+(?:(?:me|te|lui|nous|vous|leur)\s+)?(que|qu'|si|s'|de|d'|ce que|ce qu'|ce qui|où|quand|comment|pourquoi|qui|combien)/iu, "Reported speech (il dit que, elle demande si)"],
  reflpc: [/(?<![\p{L}])(me|te|se|nous|vous)\s+(suis|es|est|sommes|êtes|sont)\s+\p{L}+|(?<![\p{L}])(m'|t'|s')(es|est|étais|était)\s+\p{L}+/iu, "Reflexive verbs in the past (je me suis levé)"],
  year: [/(?<![\d])(19|20)\d{2}(?![\d])/u, "A year (en 1990)"],
  miseenrelief: [/c'est\s+[\p{L}' -]{1,40}\s+(qui|que)|ce qui|ce que|ce dont/iu, "Emphasis (c'est … qui / ce qui …)"]
};
var TASKS = {
  w1d1:["greet","name","job","live","langs","why"], w1d2:["family","indef","def"], w1d3:["time","nous","vous"], w1d4:[["q",6],"estceque","qword",["neg",2]],
  w1d5:["ilya","ilnya",["poss",3]], w1d6:["greet","name","close"], w1d7:["name","family","home",["q",2]],
  w2d1:["bday","date"], w2d2:[["refl",5],["seq",3]], w2d3:[["demo",3],"numwords","money"], w2d4:["nat","country","job","langs"],
  w2d5:["hair","job"], w2d6:["refl","time","week","greet"], w2d7:["date","time","food","confirm"],
  w3d1:[["futur",3],["places",3]], w3d2:["origin","transport","duration"], w3d3:["weather","q","partitive","greet"], w3d4:["polite","date","problem",["q",2]],
  w3d5:["invite","directions","placeprep"], w3d6:["register","level","avail",["q",3]], w3d7:[["futur",2],"transport","weather"],
  w4d1:[["irre",5]], w4d2:["savoir","connaitre","dream","job"], w4d3:[["imper",4],"seq"], w4d4:["depuis","pendant","dans"],
  w4d5:[["freq",5],"neg"], w4d6:["greet","goal","avail",["q",3]], w4d7:["name","freq",["q",3]]
};

function makeChecker(DAYS){
  // ---- lexicon from the course vocabulary ----
  var GENDER = {}, FEM_OF = {}, MASC_OF = {};
  Object.keys(EXTRA_GENDER).forEach(function(k){ GENDER[k] = EXTRA_GENDER[k]; });
  EXTRA_ADJ.forEach(function(p){ if(p[0]!==p[1]){ FEM_OF[p[0]] = p[1]; MASC_OF[p[1]] = p[0]; } });
  var VOCAB_CORE = {};
  (DAYS||[]).forEach(function(d){ (d.vocab||[]).forEach(function(v){
    var fr = v[0], parts = fr.split(" / ");
    var lela = fr.match(/^(?:le|la|l')\s*\/\s*(?:le|la|l')\s*([\p{L}-]+)(?:\(e\)|\(ne\))?$/u);
    if(lela){ GENDER[lela[1].toLowerCase()] = "x"; return; }
    var both = parts.length===2 && parts.map(function(x){ var q = x.trim().match(/^(?:le|la)\s+([\p{L}-]+)$/u); return q ? q[1].toLowerCase() : null; });
    if(both && both[0] && both[0]===both[1]){ GENDER[both[0]] = "x"; return; }
    parts.forEach(function(part, i){
      part = part.trim(); var m;
      if(/\((?:e|ne)\)/.test(part)) return;
      if((m = part.match(/^(le|la)\s+([\p{L}-]+)/u))){ if(!(m[2] in GENDER) || GENDER[m[2]]!=="x") GENDER[m[2].toLowerCase()] = m[1]==="le" ? "m" : "f"; }
      else if((m = part.match(/^l'([\p{L}-]+)\s*\((m|f)\.\)/u))){ GENDER[m[1].toLowerCase()] = m[2]; }
      else if((m = part.match(/^l'([\p{L}-]+)$/u)) && parts.length===2){ GENDER[m[1].toLowerCase()] = i===0 ? "m" : "f"; }
    });
    if(parts.length===2 && /^[\p{Ll}-]+$/u.test(parts[0]) && /^[\p{Ll}-]+$/u.test(parts[1]) && parts[0]!==parts[1]){ FEM_OF[parts[0]] = parts[1]; MASC_OF[parts[1]] = parts[0]; }
    var core = fr.replace(/\((?:m\.|f\.|m\.\/f\.|e|\+ time)\)/g,"").replace(/[…?!.]/g,"").split(" / ")[0].replace(/^(le|la|les|l')\s*/,"").trim().toLowerCase();
    if(core.length>2) VOCAB_CORE[core] = { fr: fr, week: d.week };
  }); });
  ["collègue","enfant","comptable","élève","journaliste","secrétaire"].forEach(function(k){ GENDER[k] = "x"; });

  function sentencesOf(t){ return t.split(/(?<=[.!?])\s+|\n+/).map(function(s){ return s.trim(); }).filter(function(s){ return /\p{L}/u.test(s); }); }
  function words(t){ return t.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []; }

  function check(raw, opts){
    opts = opts || {};
    var text = String(raw||"").replace(/[’ʼ`´]/g,"'").replace(/ /g," ");
    var issues = [];
    var add = function(sev, id, wrong, right, why, index){
      if(issues.some(function(x){ return x.id===id && x.wrong.toLowerCase()===String(wrong).toLowerCase(); })) return;
      issues.push({ sev: sev, id: id, wrong: String(wrong).trim(), right: right==null ? "" : String(right).trim(), why: why, index: index||0 });
    };
    var each = function(re, fn){ var m; re.lastIndex = 0; while((m = re.exec(text))){ fn(m); if(m[0]==="") re.lastIndex++; } };

    // 1. age and avoir-expressions with être
    each(rx(B+SUBJ_BE+"\\s+((?:\\d+|["+VOW+"\\p{L}-]+(?:\\s(?:et\\s)?[\\p{L}-]+)?))\\s+ans"+E), function(m){
      var subj = m[1].split(" ")[0].toLowerCase();
      add("error","age", m[0], keepCase(m[0], AVOIR[subj]+" "+m[2]+" ans"), "Age uses avoir, not être: j'ai trente ans.", m.index); });
    each(rx(B+SUBJ_BE+"\\s+(faim|soif|peur|raison|tort|besoin|sommeil)"+E), function(m){
      var subj = m[1].split(" ")[0].toLowerCase();
      add("error","avoir-expr", m[0], keepCase(m[0], AVOIR[subj]+" "+m[2]), "Hunger, thirst, fear… use avoir: j'ai faim, j'ai peur.", m.index); });
    each(rx(B+"(je suis)\\s+(froid|chaud)"+E), function(m){ add("error","avoir-expr", m[0], keepCase(m[0],"j'ai "+m[2]), "For feeling cold or hot, say j'ai froid / j'ai chaud.", m.index); });

    // 2. elision
    each(rx(B+"(je|me|te|se|le|la|ne|de|que)\\s+(["+VOW+"][\\p{L}-]*)"), function(m){
      var w = m[2].toLowerCase(), a = m[1];
      if(text.charAt(m.index-1)==="-") return;
      if(/^[A-Z]{1,5}\d*$/.test(m[2])) return;
      if(/^y/.test(w) && w!=="y") return;
      if(["oui","onze","un","une","ouate","huit"].indexOf(w)>=0 && /^(le|la|de|que)$/i.test(a)) return;
      if(a.toLowerCase()==="la" && w==="une") return;
      var el = a.toLowerCase()==="que" ? "qu'" : a.charAt(0).toLowerCase()+"'";
      add("error","elision", m[0], keepCase(a, el)+m[2], "Before a vowel, "+a.toLowerCase()+" becomes "+el+" : j'aime, l'ami, d'Abuja, qu'il.", m.index); });
    each(rx(B+"(si)\\s+(ils?)"+E), function(m){ add("error","elision", m[0], keepCase(m[1],"s'")+m[2], "si + il → s'il.", m.index); });

    // 3. learner classics
    each(rx(B+"(apprends|apprend|apprenons|apprenez|apprennent|étudie|étudies|étudions|étudiez|étudient|aime|aimes|aimons|aimez|aiment|adore|adores|adorons|adorez|adorent)\\s+du\\s+("+LANGS+")"+E), function(m){
      add("error","du-lang", m[0], m[1]+" le "+m[2], "You learn or like the whole language: le français, not du français.", m.index); });
    each(rx(B+"(parle|parles|parlons|parlez|parlent)\\s+du\\s+("+LANGS+")"+E), function(m){ add("error","du-lang", m[0], m[1]+" "+m[2], "Je parle français (no article after parler).", m.index); });
    each(rx(B+"(étudiants?|étudiantes?)\\s+de\\s+("+LANGS+")"+E), function(m){ add("error","etudiant-de", m[0], "j'apprends le "+m[2]+" / "+m[1]+" en "+m[2], "Say what you study with a verb: J'apprends le français.", m.index); });
    each(rx(B+"parce-que"+E), function(m){ add("error","parceque", m[0], "parce que", "parce que has no hyphen.", m.index); });
    each(rx(B+"très beaucoup"+E), function(m){ add("error","tres-beaucoup", m[0], "beaucoup", "Never très beaucoup: just beaucoup.", m.index); });
    each(rx(B+"m'appelle\\s+est"+E), function(m){ add("error","appelle-est", m[0], "m'appelle", "Je m'appelle Paul (no est).", m.index); });
    each(rx(B+"(\\p{L}+)\\s+\\1"+E), function(m){ if(["nous","vous"].indexOf(m[1].toLowerCase())<0) add("style","repeat", m[0], m[1], "Repeated word.", m.index); });

    // 4. capitals on languages / nationalities after a verb, and on days / months
    var verbs = "(?:[Pp]arle|[Pp]arles|[Pp]arlons|[Pp]arlez|[Pp]arlent|suis|es|est|sommes|êtes|sont|[Aa]pprends|[Aa]pprend|[Éé]tudie)";
    each(new RegExp(B+"("+verbs+")\\s+(?:le\\s+|l')?("+NAT_CAP.join("|")+")"+E, "gu"), function(m){
      add("error","capital-lang", m[2], m[2].toLowerCase(), "Languages and nationalities take no capital in French: je parle français, je suis nigérian.", m.index); });
    each(new RegExp(B+"("+DAYS_MONTHS.join("|")+")"+E, "gu"), function(m){
      var before = text.slice(0, m.index).replace(/\s+$/,"");
      if(before==="" || /[.!?:\n—-]$/.test(before)) return;
      add("style","capital-date", m[0], m[0].toLowerCase(), "Days and months take no capital in French: lundi, octobre.", m.index); });

    // 5. negation
    each(rx(B+"n(?:e\\s+|')(\\p{L}+)\\s+(pas|jamais|plus)\\s+(un|une|des)(?:\\s+(\\p{L}+))?"+E), function(m){
      if(BE_FORMS.indexOf(m[1].toLowerCase())>=0) return;
      if(/^(mot|seul|seule|instant|seconde|centime|sou|jour|certain|certaine)$/i.test(m[4]||"")) return;
      var next = m[4]||"", de = next && VOW.indexOf(next.charAt(0))>=0 ? "d'" : "de ";
      add("error","pas-de", m[0], m[0].replace(rx(B+"(pas|jamais|plus)\\s+(une|un|des)"+E+"\\s*"), "$1 "+de), "After a negative, un / une / des become de: je n'ai pas de voiture.", m.index); });
    each(rx(B+"(je|tu|il|elle|on|nous|vous|ils|elles)\\s+(?!ne"+E+"|n')((?:me|te|se|le|la|les|y|en)\\s+|(?:m'|t'|s'|l'))?(\\p{L}+)\\s+(pas|jamais|rien|personne)"+E), function(m){
      if(text.charAt(m.index-1)==="-") return;
      if(/(?:^|[^\p{L}])(?:ne\s+|n')$/iu.test(text.slice(Math.max(0,m.index-5), m.index))) return;
      if(["y","a"].indexOf(m[3].toLowerCase())>=0 && /il$/i.test(m[1])) return;
      if(m[3].toLowerCase()==="ai" && m[4]==="plus") return;
      if(/^plus$/i.test(m[4]) && /^\s+(tôt|tard|vite|souvent|loin|près|longtemps|lentement|facilement|fort|cher)(?![\p{L}])/iu.test(text.slice(m.index+m[0].length))) return;
      if(/^plus$/i.test(m[4]) && /^\s+(de|d'|que|qu')\s*(\d|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|vingt|trente|quarante|cinquante|cent|mille|la moitié|un|une)/i.test(text.slice(m.index+m[0].length))) return;
      if(NOT_VERB.indexOf(m[3].toLowerCase())>=0) return;
      var pre = m[2]||"", v = m[3], ne = (!pre && VOW.indexOf(v.charAt(0))>=0) || /^[mtsl]'/i.test(pre) ? "n'" : "ne ";
      add("error","missing-ne", m[0], m[1]+" "+(pre ? (ne==="n'" && pre.length<3 ? "ne "+pre : ne+pre.trim()+" ") : ne)+v+" "+m[4], "Written French needs both parts: ne … pas.", m.index); });
    each(rx(B+"il y a\\s+(pas|jamais|rien)"+E), function(m){ add("error","missing-ne", m[0], "il n'y a "+m[1], "il n'y a pas (de) …", m.index); });
    each(rx(B+"j'(\\p{L}+)\\s+(pas|jamais|rien)"+E), function(m){
      if(m[2].toLowerCase()==="jamais" && /qu(?:e\s*|')$/i.test(text.slice(Math.max(0,m.index-4), m.index))) return;
      add("error","missing-ne", m[0], "je n'"+m[1]+" "+m[2], "je + ne → je n'aime pas.", m.index); });

    // 6. à/de + article, countries, cities
    [["à le","au"],["à les","aux"]].forEach(function(p){ each(rx(B+p[0]+E), function(m){ if(/^\s+(?:(?:en|y)\s+)?(?:\p{L}+(?:er|ir|re|oir)|faire|dire|voir)(?![\p{L}])/iu.test(text.slice(m.index+m[0].length))) return; add("error","contraction", m[0], p[1], p[0]+" always becomes "+p[1]+".", m.index); }); });
    [["de le","du"],["de les","des"]].forEach(function(p){ each(rx(B+p[0]+E), function(m){ if(/^\s+(?:(?:en|y)\s+)?(?:\p{L}+(?:er|ir|re|oir)|faire|dire|voir)(?![\p{L}])/iu.test(text.slice(m.index+m[0].length))) return; add("check","contraction", m[0], p[1], p[0]+" usually becomes "+p[1]+" (except before an infinitive: de le faire).", m.index); }); });
    each(rx(B+"(en|à)\\s+("+MASC_PLACES+")"+E, "gu"), function(m){
      if(m[1]==="à" && m[2]==="Québec") return;
      add("error","country", m[0], "au "+m[2], m[2]+" is masculine: au "+m[2]+".", m.index); });
    each(rx(B+"(au|à)\\s+("+FEM_PLACES+")"+E, "gu"), function(m){
      var r = /^[AEIOUÉ]/.test(m[2]) || m[2]!=="" ? "en "+m[2] : m[0];
      add("error","country", m[0], r, m[2]+" takes en: en "+m[2]+".", m.index); });
    each(rx(B+"(en|au|à)\\s+(États-Unis|Etats-Unis)"+E, "gu"), function(m){ add("error","country", m[0], "aux États-Unis", "Plural country: aux États-Unis.", m.index); });
    each(rx(B+"(habite|habites|habitons|habitez|habitent|vis|vit|vivons|vivez|vivent)\\s+(en|dans)\\s+(\\p{Lu}[\\p{L}-]+)", "gu"), function(m){
      if(new RegExp("^(?:"+FEM_PLACES+")$").test(m[3])) return;
      add("check","city", m[0], m[1]+" à "+m[3], "With a city, use à: j'habite à Abuja.", m.index); });

    // 7. jobs after être take no article
    each(rx(B+"(je suis|tu es|il est|elle est|vous êtes|nous sommes|ils sont|elles sont)\\s+(un|une|des)\\s+("+JOBS+")"+E), function(m){
      add("error","job-article", m[0], m[1]+" "+m[3], "After être, a job takes no article: je suis ingénieur (but c'est un ingénieur).", m.index); });

    // 8. possessive before a vowel, gender of known nouns, adjective agreement
    each(rx(B+"(ma|ta|sa)\\s+(["+VOW+"][\\p{L}-]*)"), function(m){
      var r = {ma:"mon",ta:"ton",sa:"son"}[m[1].toLowerCase()];
      add("error","poss-vowel", m[0], keepCase(m[1], r)+" "+m[2], "Before a vowel, ma / ta / sa become mon / ton / son: mon amie, mon école.", m.index); });
    var ART = { le:"m", un:"m", ce:"m", cet:"m", mon:"m", ton:"m", son:"m", la:"f", une:"f", cette:"f", ma:"f", ta:"f", sa:"f" };
    var SWAP = { le:"la", la:"le", un:"une", une:"un", ce:"cette", cet:"cette", cette:"ce", mon:"ma", ma:"mon", ton:"ta", ta:"ton", son:"sa", sa:"son" };
    each(rx(B+"(le|la|un|une|ce|cet|cette|mon|ma|ton|ta|son|sa)\\s+([\\p{L}-]+)"+E), function(m){
      var art = m[1].toLowerCase(), noun = m[2].toLowerCase(), g = GENDER[noun];
      if(!g || g==="x" || HOMO.indexOf(noun)>=0) return;
      if(/^(le|la)$/i.test(art) && /(?:^|[^\p{L}'])(?:je|tu|il|elle|on|nous|vous|ils|elles|ne)\s+$|(?:^|[^\p{L}])[jn]'$/iu.test(text.slice(Math.max(0,m.index-8), m.index))) return;
      var startsV = VOW.indexOf(noun.charAt(0))>=0;
      if(startsV && /^(mon|ton|son|cet)$/.test(art)) return;
      if(ART[art]===g) return;
      var fix = SWAP[art]; if(fix==="ce" && startsV) fix = "cet"; if(g==="f" && /^(mon|ton|son)$/.test(art) && startsV) return;
      add("error","gender", m[0], keepCase(m[1], fix)+" "+m[2], noun+" is "+(g==="f"?"feminine":"masculine")+": "+fix+" "+noun+".", m.index); });
    each(rx(B+"(la|une|ma|ta|sa|cette)\\s+([\\p{L}-]+)\\s+([\\p{L}-]+)"+E), function(m){
      var noun = m[2].toLowerCase(), adj = m[3].toLowerCase();
      if(noun==="fois" && /^la$/i.test(m[1]) && /à\s+$/i.test(text.slice(Math.max(0,m.index-3), m.index))) return;
      if(GENDER[noun]==="f" && FEM_OF[adj]) add("error","agreement", m[2]+" "+m[3], m[2]+" "+keepCase(m[3], FEM_OF[adj]), "A feminine noun takes a feminine adjective: une fille étudiante.", m.index); });
    each(rx(B+"(le|un|mon|ton|son|ce)\\s+([\\p{L}-]+)\\s+([\\p{L}-]+)"+E), function(m){
      var noun = m[2].toLowerCase(), adj = m[3].toLowerCase();
      if(GENDER[noun]==="m" && MASC_OF[adj] && !FEM_OF[adj]) add("check","agreement", m[2]+" "+m[3], m[2]+" "+MASC_OF[adj], "A masculine noun takes the masculine adjective.", m.index); });
    each(rx(B+"(elle|elles)\\s+(?:est|sont|n'est pas|ne sont pas)\\s+(?:très\\s+|un peu\\s+|trop\\s+|assez\\s+|si\\s+)?([\\p{L}-]+)"+E), function(m){
      var w = m[2].toLowerCase(), base = m[1].toLowerCase()==="elles" ? w.replace(/s$/,"") : w;
      if(/^\s+marché/i.test(text.slice(m.index+m[0].length))) return;
      if(FEM_OF[base]) add("error","agreement", m[2], FEM_OF[base]+(m[1].toLowerCase()==="elles"?"s":""), "elle needs the feminine form: elle est petite.", m.index); });
    each(rx(B+"(il|ils)\\s+(?:est|sont|n'est pas|ne sont pas)\\s+(?:très\\s+|un peu\\s+|trop\\s+|assez\\s+|si\\s+)?([\\p{L}-]+)"+E), function(m){
      var w = m[2].toLowerCase(), base = m[1].toLowerCase()==="ils" ? w.replace(/s$/,"") : w;
      if(MASC_OF[base]) add("check","agreement", m[2], MASC_OF[base]+(m[1].toLowerCase()==="ils"?"s":""), "il takes the masculine form: il est petit.", m.index); });
    if(opts.gender==="m" || opts.gender==="f"){
      each(rx(B+"(je suis|je ne suis pas)\\s+(?:très\\s+|un peu\\s+|trop\\s+)?([\\p{L}-]+)"+E), function(m){
        var w = m[2].toLowerCase();
        if(opts.gender==="m" && MASC_OF[w] && MASC_OF[w]!==w) add("error","agreement-me", m[2], MASC_OF[w], "You write as a man: masculine form.", m.index);
        if(opts.gender==="f" && FEM_OF[w]) add("error","agreement-me", m[2], FEM_OF[w], "You write as a woman: add the feminine ending.", m.index); });
    }

    // 9. subject-verb agreement (token based)
    var toks = text.match(/[\p{L}']+|[.,;:!?—\n]/gu) || [];
    var CLAUSE = [".",",",";",":","!","?","—","\n","et","mais","puis","ensuite","alors","quand","si","que","où","donc","enfin","aussi","abord"];
    for(var i=0;i<toks.length;i++){
      var tk = toks[i].toLowerCase(), prev = i ? toks[i-1].toLowerCase() : ".";
      if(["nous","vous","je","tu","ils","elles"].indexOf(tk)<0) continue;
      if((tk==="nous"||tk==="vous") && CLAUSE.indexOf(prev)<0 && !/'$/.test(prev) && prev!=="ce" ) continue;
      var j = i+1, neg = false;
      while(j<toks.length && PRON_SKIP.indexOf(toks[j].toLowerCase())>=0){ if(/^n/i.test(toks[j])) neg=true; j++; }
      if(j>=toks.length) continue;
      var v = toks[j], vl = v.toLowerCase().replace(/^(?:n'|l'|m'|t'|s')/,"");
      if(!/^\p{L}+$/u.test(vl) || NOT_VERB.indexOf(vl)>=0 || vl.length<3) continue;
      var nx = (toks[j+1]||"").toLowerCase();
      if(["ce","cet","cette","le","la","les","l'","un","une","des","mon","ma","son","sa","ses","leur","leurs"].indexOf(nx)>=0 && (tk==="nous"||tk==="vous") && !/(?:ons|ez)$/.test(vl)) continue;
      if(tk==="nous" && !/ons$/.test(vl) && vl!=="sommes"){
        var sug = /e$/.test(vl) ? (/ge$/.test(vl) ? vl+"ons" : /ce$/.test(vl) ? vl.slice(0,-2)+"çons" : vl.slice(0,-1)+"ons") : "";
        if(/^(?:\p{L}+)(er|ir|re)$/u.test(vl)) continue;
        if(/(?:ent|ont|aient|ait)$/.test(vl) && i>0) continue;
        add("check","agree-nous", "nous "+v, sug ? "nous "+sug : "", "With nous, the verb ends in -ons: nous parlons, nous mangeons.", 0);
      } else if(tk==="vous" && !/ez$/.test(vl) && ["êtes","faites","dites"].indexOf(vl)<0){
        if(/(?:ra|ront|rait|raient|ait|aient)$/.test(vl)) continue;
        if(["prie","remercie","souhaite","adresse","écris","contacte","envoie","informe","demande","propose","rappelle","confirme"].indexOf(vl)>=0 && /(?:^|[^\p{L}])je\s+(?:ne\s+)?vous\s/iu.test(text)) continue;
        if(/^(?:\p{L}+)(er|ir|re)$/u.test(vl)) continue;
        var sv = /e$/.test(vl) ? vl.slice(0,-1)+"ez" : /es$/.test(vl) ? vl.slice(0,-2)+"ez" : "";
        add("check","agree-vous", "vous "+v, sv ? "vous "+sv : "", "With vous, the verb ends in -ez: vous parlez (except êtes, faites, dites).", 0);
      } else if(tk==="je" && /(ons|ez)$/.test(vl) && vl.length>4){
        add("error","agree-je", "je "+v, "", "With je, the verb never ends in -ons or -ez: je parle.", 0);
      } else if((tk==="ils"||tk==="elles") && /[^n]e$|ez$|ons$/.test(vl) && !/ent$/.test(vl) && !neg){
        var s3 = /e$/.test(vl) ? vl+"nt" : "";
        add("check","agree-ils", tk+" "+v, s3 ? tk+" "+s3 : "", "With ils / elles, -er verbs end in -ent (silent): ils parlent.", 0);
      } else if(tk==="tu" && /[^s]e$/.test(vl) && !/^(?:me|te|se|le|ne)$/.test(vl)){
        add("check","agree-tu", "tu "+v, "tu "+vl+"s", "With tu, add -s: tu parles.", 0);
      }
    }

    // 10. accents and capitals at sentence start
    words(text).forEach(function(w){
      var parts = w.split("'"), last = parts[parts.length-1], key = last.toLowerCase();
      if(Object.prototype.hasOwnProperty.call(ACCENTS, key) && ACCENTS[key] && ACCENTS[key]!==key){ add("accent","accent", last, keepCase(last, ACCENTS[key]), "Accent missing.", 0); }
    });
    each(rx("(?<![\\p{L}])(ca)\\s+(va|fait|coûte|coute|prend)"+E), function(m){ add("accent","accent", m[0], keepCase(m[1],"ça")+" "+m[2], "ça has a cedilla.", m.index); });
    var sents = sentencesOf(text), lower = sents.filter(function(s){ return /^\p{Ll}/u.test(s) && !/^(?:—|-)/.test(s); });
    if(lower.length) add("style","sentence-cap", lower[0].split(/\s+/).slice(0,3).join(" ")+"…", "", "Start each sentence with a capital letter ("+lower.length+" sentence"+(lower.length>1?"s":"")+").", 0);

    issues.sort(function(a,b){ var o={error:0,check:1,accent:2,style:3}; return (o[a.sev]-o[b.sev]) || (a.index-b.index); });

    // ---- task coverage, length, vocabulary ----
    var low = text.toLowerCase(), coverage = [];
    var countOf = function(re){ var g = new RegExp(re.source, re.flags.indexOf("g")>=0 ? re.flags : re.flags+"g"); return (text.match(g)||[]).length; };
    ((opts.tasks || TASKS[opts.dayId]) && opts.kind!=="speak" ? (opts.tasks || TASKS[opts.dayId]) : []).forEach(function(t){
      var key = Array.isArray(t) ? t[0] : t, n = Array.isArray(t) ? t[1] : 1, det = DETECT[key]; if(!det) return;
      var c = n>1 ? countOf(det[0]) : (det[0].test(text) ? 1 : 0);
      coverage.push({ key: key, label: det[1]+(n>1 ? " ×"+n : ""), ok: c>=n, have: c, need: n });
    });
    var wc = words(text).length, sc = sentencesOf(text).length, qc = (text.match(/\?/g)||[]).length;
    var target = parseTarget(opts.target);
    var lengthOk = null;
    if(target){ var have = target.unit==="words" ? wc : target.unit==="questions" ? qc : sc; lengthOk = { unit: target.unit, have: have, min: target.min, max: target.max, ok: have>=target.min }; }
    var used = Object.keys(VOCAB_CORE).filter(function(k){ return k.indexOf(" ")>0 ? low.indexOf(k)>=0 : new RegExp(B+k.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+E,"iu").test(low); });
    return { issues: issues, coverage: coverage, stats: { words: wc, sentences: sc, questions: qc }, length: lengthOk, vocabUsed: used };
  }
  return { check: check, tasks: TASKS, detect: DETECT };
}
function parseTarget(s){
  var m = String(s||"").match(/(\d+)(?:\s*[–-]\s*(\d+))?\s*(words|sentences|questions|items)/);
  if(!m) return null;
  return { min: +m[1], max: m[2] ? +m[2] : null, unit: m[3]==="items" ? "sentences" : m[3] };
}
makeChecker.parseTarget = parseTarget;
return makeChecker;
})();
if(typeof module!=="undefined" && module.exports) module.exports = makeChecker;
