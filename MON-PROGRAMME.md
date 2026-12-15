# Mon Programme (« Le Camp ») dans StayClean Agenda

> **Version actuelle : v8.2 (15/12/2026) : voir les trois dernières sections « v8 », « v8.1 » et « v8.2 ».** Avant : v7.1 (12/12/2026, soir). La v7 est décrite dans l'avant-dernière section ; l'écran Progrès a été refait le soir même, voir la dernière section, « v7.1 : Progrès refait » ; la base (semaine, programme en deux salles) est celle de la v6, décrite juste avant. Les autres sections racontent les versions précédentes.

Quatrième carte de l'accueil : **MON PROGRAMME**, à la place de MES CALORIES (23/11/2026, demande de Mohamed). Six séances d'athlète en rotation, la nutrition et le poids. On appuie sur **Je m'entraîne aujourd'hui**, l'appli donne la séance du jour.

Rien à installer : Mon Programme utilise **ton compte** et **ton serveur Supabase** déjà réglés dans l'agenda, et la table `cal_items` de Mes Calories (aucun SQL à lancer).

## L'appli (v2, « le coach », 23/11/2026)

- **Séances** : le tableau des 6 (J1 → J6). On fait la suivante, le jour qu'on veut : le jour de la semaine ne compte pas, le repos se prend quand on peut. Une séance faite se **barre d'une croix rouge** ; « Déjà faite ? Aujourd'hui / Hier » barre une séance faite sans l'appli. Les 6 barrées = semaine bouclée ; le lendemain, tableau neuf.
- **GO** = le coach, plein écran, un exercice à la fois : dessin animé du mouvement, série X/Y, répétitions en très gros, intensité (LOURD · garde 2 reps, CONTRÔLÉ, EXPLOSIF, 🔥 À FOND sur la dernière série, ☠ FINISHER), charge proposée avec − / +, puis **FAIT** → repos chronométré avec la suite affichée. Minuteurs automatiques pour le gainage, la corde, les cordes ondulatoires, les sprints et La Totale (enchaînement sans pause) ; chrono « tiens au max » pour la suspension ; durée pour le tapis et la nage.
- **Coach** : voix française (coupable), bips des 3 dernières secondes, vibration, écran qui reste allumé. Après chaque exercice chargé : « C'était comment ? » 🥵 / 💪 / 😎 ; « facile » = la charge monte toute seule la fois suivante. Records 🏆 en fin de séance.
- **Ajustements automatiques** : semaines 1–2 et 7 = une série de moins ; Ramadan (8 février – 9 mars 2027) = J1, J3, J4, J6, trois séries max, sans finisher ni La Totale ; niveau de La Totale et du gilet selon la semaine.
- **Assiette** : les 3 repas illustrés avec les grammes, la cible calculée pour le profil, les échanges, 4 règles.
- **Poids** : − / + puis Enregistrer, courbe avec le plan, moyenne 7 jours, verdict en une ligne.
- Fonctionne sans réseau à la salle : polices embarquées (`sport/fonts/`, licence OFL), aucun code extérieur hormis supabase-js pour la synchro.

## Partager à un ami

Profil → **Envoyer le programme à un ami** : `sport.html?ami=Prénom` (le prénom est prérempli). L'ami crée son profil (son poids, son objectif) et tout reste **sur son téléphone** :

- aucun compte, aucune connexion à Supabase, aucune lecture des réglages de l'agenda ;
- pas de flèche vers l'agenda, pas de lien vers Mes Calories ;
- « Ajouter à l'écran d'accueil » installe l'icône **Le Camp** (`sport/manifest.webmanifest`).

Il ne peut donc rien voir ni toucher de StayClean : il n'a aucun identifiant.

## Données

| Où | Quoi |
|---|---|
| `localStorage` « sp.state.v1 » | Copie sur l'appareil : profil, séances faites, charges, pesées, séance en cours, envois en attente. |
| `cal_items`, kind `weights`, id `w-AAAA-MM-JJ` | Les pesées : **les mêmes que Mes Calories** (même format `{ id, date, kg, at }`). |
| `cal_items`, kind `settings`, id `sport` | Profil, séances faites, charges. Fusion par entrée (la plus récente gagne) entre téléphone et Mac. |
| `localStorage` « sp.summary.v1 » | Résumé pour la carte de l'accueil (prochaine séance, séance faite, dernier poids). |

Mes Calories ne lit plus que `settings/main` (elle ignorait déjà le reste ; correctif d'une ligne dans `calories/app.js`). `calories.html` reste accessible depuis le profil de Mon Programme.

## Comment c'est construit

| Élément | Rôle |
|---|---|
| `sport.html` | La page (même appli installée que l'agenda ; manifeste à part pour l'ami). |
| `sport/app.js` | Le code, sans compilation. `window.__SP` sert aux tests. |
| `sport/app.css`, `sport/pics.css`, `sport/fonts/` | Styles (même univers que le PDF « Opération 87 »), polices Anton et DM Sans embarquées. |
| `sport/data.js` | **Généré** : séances compilées (mode, séries, repos, intensité, charge, pas), repas illustrés, dessins en deux images (départ, effort). Ne pas modifier à la main. |
| `sport/sources/` | `program.py` (les séances), `plan.py` (repas), `fig.py` (moteur des dessins), `build.py` + `css.py` (illustrations des repas), `gen_sport.py` (génère `data.js` et `pics.css`). |
| `tests/sport/test_sport.py` | Banc d'essai (41 vérifications) : lien ami sans réseau, séance barrée « hier », coach de bout en bout, reprise après fermeture, charges et records, semaine bouclée puis tableau neuf, migration v1, compte relié avec faux Supabase, 2e appareil, carte de l'accueil. |

Changer une séance : modifier `sport/sources/program.py`, puis `python3 sport/sources/gen_sport.py .` depuis la racine du dépôt (Python 3, aucune dépendance).

## v3 : programme adaptatif (02/12/2026)

- **File, pas calendrier** : `sport/planning.js` (logique pure, testée avec `node tests/sport/test_planning.js`). La séance proposée est la première de la file qui n'est ni faite, ni en récupération, ni en courbatures, ni refusée aujourd'hui. Une séance sautée ou remplacée **reste dans la file**, elle n'est jamais perdue : sauter des jours ne décale rien.
- **Récupération** : chaque séance a ses groupes musculaires (`zones`, dans `gen_sport.py`). Jamais le même groupe à moins de 48 h de sa dernière séance faite, 72 h après une séance lourde (J1, J3). Le cardio n'est jamais bloqué par une séance faite.
- **Statuts** (sur les tuiles) : faite · à caser (récupération) · courbatures · pas aujourd'hui · trop fatigué. Toutes les tuiles restent cliquables : on peut toujours lancer une séance à la place d'une autre.
- **Boutons** de l'accueil : 🔥 Courbatures (zones : haut du corps, bas du corps, dos, bras, épaules, cardio, bloquées 48 h), « Pas aujourd'hui » (sans justification), 😴 Fatigué (seulement du cardio proposé).
- **La séance** : tout est affiché d'un coup, on coche les séries, charge et répétitions réelles réglables. **Aucun chrono, son, vibration ni écran forcé** : le téléphone reste à toi. L'exercice suivant reste affiché en bas.
- **Double progression** : chaque exercice à répétitions a une fourchette (`lo`–`hi`). Toutes les séries au haut de la fourchette : la charge monte de son pas à la séance suivante.
- **Prise de muscle** (`profile.mode = 'muscle'`, appliqué au profil existant) : cible 2 100 kcal réglable, protéines 160–170 g à cocher, créatine 5 g cochable, tour de taille, plus de trajectoire de perte de poids. Le lien ami reste en mode perte de poids.
- Les nouvelles données (courbatures, protéines, créatine, taille) restent **sur le téléphone** ; séances faites, charges et pesées gardent la synchro Supabase.
- Tests : `python3 tests/sport/test_sport.py` (22 vérifications, sans réseau) + `node tests/sport/test_planning.js` (15).

## v3.1 : performance au poids du corps, rattrapage, sèche (02/12/2026)

- **Programme** (`sport/sources/program.py`) : J1 Tractions (dos, bras) · J2 Fractionné (course) · J3 Pompes (haut, épaules) · J4 L'eau (récupération) · J5 Jambes et gainage · J6 Sortie longue. Poids du corps d'abord ; une seule charge (haltères, tirage) là où c'est utile.
- **Course vers 20 km** : `program.py` (`RUN`) donne, semaine par semaine (16 semaines), le fractionné (J2) et la sortie longue (J6) : course-marche, puis 5 km, 6, 7… jusqu'à 20 km. Pendant le Ramadan : pas de course intense (J1, J3, J4, J5).
- **Rattrapage** (`SPPlan.catchUp`) : 1 jour sans séance = +1 série, 3 jours = +2 séries, +10 % de durée de course par jour (max +20 %). Après plus de 7 jours : reprise douce, −1 série.
- **Poids du corps** : les répétitions sont gardées ; toutes les séries au haut de la fourchette = « palier atteint, passe à la variante plus dure ».
- **Nutrition** : retour au mode sèche (calories selon le poids, réglables), 2 plats qui calent (bol coupe-faim préparé la veille, assiette) + shake épais du soir, recettes et liste de compléments (whey isolate, caséine micellaire, psyllium blond, créatine) dans l'onglet Assiette. Protéines : 1,6 g par kg minimum, à cocher.
- Tests : `python3 tests/sport/test_sport.py` (28) et `node tests/sport/test_planning.js` (19).

## v3.2 : la semaine, niveau 1, supersets (02/12/2026)

- **5 séances minimum par semaine** (lundi → dimanche), la 6e est un bonus. L'appli lit le journal des séances : elle sait ce qui est fait ou non. Le **week-end est au repos**, sauf si les jours de semaine restants ne suffisent plus à atteindre 5 : la séance manquante est alors reportée au samedi (puis dimanche). Logique : `SPPlan.week` (`sport/planning.js`).
- **Accueil** : compteur `n/5`, bandeau des 7 jours (fait, sauté, prévu, week-end obligatoire en orange), message « il te manque… ». Boutons : 🔥 Courbatures · 🔁 Autre séance · 🚫 Pas de salle aujourd'hui (la séance est reportée dans la semaine) · 😴 Fatigué.
- **Rattrapage** : le repos du week-end ne compte plus comme jours sautés (pas de surcharge le lundi).
- **Niveau 1** : plus de tractions strictes. J1 « Tirage » = rowing australien, négatives de tractions, tirage vertical, curl, suspension. Carte « Niveau 1 » sur l'accueil : « Mes chiffres » (tractions et pompes maximum ; repères niveau 2 : 5 tractions, 25 pompes). Le niveau 2 sera construit avec ces chiffres (dans 2 à 3 mois).
- **Supersets** (`g` dans `program.py`) : A1 puis A2 sans pause, repos après le tour. Bouton « On s'entraîne à 2 » : toi A1, ton ami A2, vous échangez à chaque série.
- **Séances** : séries × répétitions affichées partout, aucun chrono. Natation retirée ; le 6e jour (bonus) devient « Footing et gainage ». Ordre de la file : Jambes, Tirage, Fractionné, Pompes, Longue, bonus. Récupération 48 h pour toutes les séances.
- Tests : `python3 tests/sport/test_sport.py` (50) et `node tests/sport/test_planning.js` (28).

## v3.3 : jours cliquables (02/12/2026)

- Chaque jour du bandeau est un bouton : on y coche la séance faite ce jour-là (aujourd'hui ou un jour passé de la semaine), on l'annule, ou on note « pas d'entraînement ce jour-là ».
- Jour de semaine passé sans rien de noté : « ? » et un encart « Lundi et mardi : tu t'es entraîné ? » en haut de l'accueil.
- Samedi : bonus (la 6e séance) quand les 5 tiennent du lundi au vendredi ; obligatoire seulement s'il faut rattraper.
- « Déjà faite ? » dans l'aperçu d'une séance : tous les jours de la semaine jusqu'à aujourd'hui.
- Tests : 60 (écran) + 28 (logique).

## v4 : la fiche de Mohamed (03/12/2026)

Refonte complète d'après sa fiche « PROMPT – Mon app de sport ». Remplace les v3.x (file de séances, courbatures, supersets).
- **Profil** : 1,83 m, ~102 kg au départ, objectif ~83 kg en 5 mois (trajectoire linéaire, déficit calculé : ~950 kcal/j). Niveau 1 à partir du lundi 30/11/2026. Migration automatique une fois (`prefs.v4`).
- **Semaine type** (`sport/semaine.js`, testé par `node tests/sport/test_semaine.js`) : lun S1 Tirage · mar S2 Course qualité + agilité · mer S3 Bas du corps · jeu S4 Poussée · ven repos/⭐ Bonus · sam S5 Sortie longue · dim 🧘 Récup.
- **Check-in du jour** : ✅ Fait · ❌ Pas fait (à rattraper) · 🔄 Changer (autre séance non faite, piscine, bonus, récup ; garde-fous affichés, meilleur jour proposé). Chaque jour du bandeau se touche pour corriger (coché, annulé, pas fait). Check-ins synchronisés (`ck`, pierres tombales `st: ''`).
- **Rattrapage** : jamais supprimée, placée sur le prochain jour libre (repos, bonus, récup, jour libéré) en respectant les garde-fous ; trop de séances pour les jours restants → fusion de 2 séances en version courte (force uniquement) ; au-delà : manquée (historique).
- **Garde-fous** (avertissements, jamais bloquants) : jambes la veille de la sortie longue ; même groupe deux jours de suite ; plus de 3 jours d'affilée avec séance obligatoire hors semaine type.
- **Séances** (`sport/sources/program4.py`) : échauffement → force → circuit/finisher → tapis incliné (toujours à la fin ; semaines 1-2 : 10 %, 20 min ; puis +1 % et +5 min toutes les 2 semaines, plafonnés) → étirements. Pas d'élastiques, pas de négatives. Dessins partagés : presse = squat, dips = triceps, dead bug = relevés de jambes.
- **Progression** : « Dernière fois : X → Objectif aujourd'hui : X+1 » ; charges : haut de fourchette partout → +pas (dips assistés : moins d'aide) ; poids du corps : +1 rep puis variante plus dure ; tractions : 6→8 singles, puis doubles, triples, puis 4 × 3. Course qualité : +1 répétition par semaine (6 → 12) ; sortie longue : +10 % max, −20 % toutes les 4 semaines.
- **Niveaux** : semaine 12 = test (volume réduit, tests tractions / pompes / course) ; 2 critères sur 3 → niveau suivant (+1 série au bloc force, +1 tour de circuit), sinon 4 semaines de plus. Les séances détaillées du niveau 2 restent à écrire avec Mohamed.
- **Tableau de bord** (onglet Poids) : poids moyen (3 dernières pesées), tour de taille, km de la semaine, tractions max, X/5 ; alerte si moins de 0,4 kg perdu en 2 semaines ; rappel du dimanche (pesée, taille, photos le 1er dimanche du mois) ; historique des 8 dernières semaines.
- Bouton ⚠️ dans la séance : arrêt immédiat, médecin, 112.
- Tests : `python3 tests/sport/test_sport.py` (41) et `node tests/sport/test_semaine.js` (14).

## v4.1 : programme athlétique hybride (étude transmise le 03/12/2026)

- **Profil corrigé** : 24 ans, 1,84 m, 103 kg → 86 kg athlétique sur 12 mois (déficit modéré 300–500 kcal/j selon l'étude, ici ~350 ; protéines 1,8 g/kg minimum, plafonnées à 190 g).
- **Semaine type** (jambes et course jamais collées) : lun S3 Jambes, pliométrie & gainage · mar S1 Poussée & triceps · mer S4 Vitesse, HIIT & circuit + rappel bras · jeu S2 Tirage & biceps · ven S5 Sortie longue zone 2 + rappel tractions + prévention · sam S6 Bonus (natation, mobilité + tapis doux, ou footing zone 2 aux niveaux 3–4) · dim Repos. Ordre libre via « Changer ».
- **Garde-fous** : jambes collées à une séance de course → frein de fatigue (volume jambes −25 %, tapis 15 min à 4,0 km/h) ; deux séances de course deux jours de suite → avertissement. La règle « 3 jours d'affilée » de la v4 est retirée (lundi → vendredi voulu).
- **Séances** (`program4.py`) : échauffement RAMP → bloc principal (pliométrie / agilité toujours en premier) → tapis 15 % sans les poignées (S1 25–30 min, S2 25–35 min à 4,3–4,6 km/h ; S3, S4, S5 15–20 min à 4,0–4,2) → étirements ciblés 4 min. RIR, tempo et évolution niveaux 2–4 affichés sur chaque exercice. Interdits : négatives, élastiques, dips sur banc.
- **Course** : HIIT niveau 1 4 → 6 × (2 min vite + 1 min 30 trot), niveau 2+ 4 × 4 min ; sortie longue 4,0 km en semaine 1, +8 % toutes les 2 semaines, −25 % une semaine sur 4, plafonds 6 / 10 / 15 / 18,5 km par niveau, 20 km en semaine 48, jamais plus de 1,10 × la plus longue des 30 derniers jours.
- **Niveaux** : 5 critères (tractions, pompes, dips, sortie longue, saut en longueur sans élan) ; 4 sur 5 → niveau suivant, sinon 3 semaines de plus. Repère de poids par niveau : 99 / 95 / 90 / 86 kg.
- **Illustrations** : Workout Guide (Bryl Lim, d'après Everkinetic), CC BY-SA 4.0, 2 poses animées par exercice, copiées dans `sport/img/` (crédit dans la séance et `sport/img/ATTRIBUTION.md`). Le générateur lit `WG_ASSETS` (par défaut un clone de github.com/bryllim/workout-guide dans /tmp/wg/repo) et garde les fichiers déjà copiés.
- **Migration** (`prefs.v41`) : profil corrigé, codes de séance de la v4 du matin convertis (S1 tirage → S2, S2 course → S4, S4 poussée → S1), anciens codes J1…J6 aussi ; charges remises à zéro (exercices différents).
- Tests : `python3 tests/sport/test_sport.py` (41) et `node tests/sport/test_semaine.js` (12).

## v5 : suivi clair, thème calme (05/12/2026)

Demande : les couleurs fatiguaient les yeux, l'aperçu de la semaine était incompréhensible (« plus de place cette semaine », fusions, « manquée » pour des jours jamais notés), et il fallait voir et corriger hier. Modèle demandé : l'agenda StayClean (vues jour / semaine / mois).
- **Thème clair** repris de l'agenda StayClean : fond #F4F9FD, cartes blanches, texte #0F2233, accent bleu #3D96D6 ; vert doux = fait, rouge doux = pas fait, orange = à renseigner. Plus d'Anton ni de violet / rose. Dessins Workout Guide passés en trait foncé (filtre CSS) sur fond pâle.
- **Onglet Séances = Aujourd'hui · Semaine · Mois** (`S.prefs.view`) :
  - Aujourd'hui : séance du jour (Voir / ✅ Fait / ❌ Pas fait / 🔄 Changer), **Hier** avec les mêmes boutons, jours à renseigner, semaine en 5 pastilles et « Reste à faire ».
  - Semaine : 7 jours en liste avec statut, flèches vers les semaines passées et futures.
  - Mois : calendrier avec pastille par jour, légende, bilan du mois.
- **Fiche jour** (n'importe quel jour) : séance prévue ou faite, Fait / Pas fait / Annuler / Changer (pour un jour passé : « autre séance faite »), voir le contenu.
- **Moteur** (`semaine.js`) : semaine quelconque (`week`), jour passé non noté = « à renseigner », « pas fait » seulement s'il l'a dit, séance changée possible n'importe quel jour, **plus de fusion** ; une séance restante est suggérée en rattrapage sur un jour libre (samedi, dimanche, jour libéré), en respectant les garde-fous ; sinon elle reste dans « Reste à faire ».
- Assiette : les compléments se cumulent au lieu de se répéter.
- Tests : `python3 tests/sport/test_sport.py` (48) et `node tests/sport/test_semaine.js` (15).

## v5.1 : « fait » par défaut, saisie rapide (05/12/2026)

- **Jour passé = fait par défaut** (`semaine.js`, `start` = début du suivi, `prefs.trackFrom`, 1er décembre 2026) : Mohamed ne signale que le « pas fait ». Plus aucun « à renseigner ». Avant le début du suivi : rien (« none »), sans rattrapage. Fiche d'un jour passé : « compté fait automatiquement », boutons ❌ Pas fait / 🔄 Autre séance ; un jour « pas fait » : ↺ Finalement fait.
- **Bonus** (6e séance, facultatif) le samedi ; pas fait samedi → proposé dimanche. Les 5 obligatoires comptent seules dans X/5.
- **Corriger un jour fait** : toutes les séances sont proposées (« autre séance faite ce jour-là »).
- **Saisie des perfs** seulement sur les exercices suivis ⭐ (par défaut : dips, pompes en déficit, développé incliné, tractions, australiennes, rowing haltère, presse, fentes bulgares ; « ☆ Suivre » / « retirer » sur chaque carte, `prefs.track`). Une case par série, déjà réglée sur l'objectif : une touche après la série, −/+ seulement si différent, « + » pour une série de plus. Charge préremplie avec la dernière. Les autres exercices : une simple case.
- **Rien ne se perd** : les séries sont gardées à chaque touche ; une séance pas terminée est enregistrée au démarrage suivant (`savePerf`). Évolution des 4 dernières séances affichée (`S.hist`, synchronisée).
- **Objectifs de départ calés sur le niveau** (« Mes chiffres ») : 70 % du max aux dips et aux pompes, tractions en clusters dès 4 tractions ; sans chiffre : « séries propres, note-les », jamais un nombre inventé.
- **Dessins visibles sur iPhone** : trait recoloré dans les fichiers (le filtre CSS ne s'affichait pas sur Safari) ; crédit CC BY-SA mis à jour (« couleur modifiée »).
- Tests : `python3 tests/sport/test_sport.py` (51) et `node tests/sport/test_semaine.js` (17).

## v5.2 : lundi → samedi, vraie 6e séance, audit (05/12/2026)

- **Semaine** : entraînement du lundi au samedi, **dimanche = repos, jamais planifié** (ni rattrapage). Une séance « pas faite » est proposée en rattrapage le samedi (à la place de la 6e séance) ou sur un jour libéré ; sinon elle reste dans « Reste à faire ».
- **Plus de doublon** : un jour passé non signalé reçoit la séance prévue, ou, si elle est déjà faite ou notée ailleurs dans la semaine, la première séance obligatoire pas encore faite (ex. vendredi noté Tirage → jeudi compté Sortie longue).
- **S6 (samedi) = vraie séance** (« Haut du corps & moteur », ~65 min) : tractions en clusters, dips, développé épaules, rowing, superset curl incliné / extension triceps, gainage athlète 3 tours, footing zone 2 de 25 à 40 min (ou tapis 15 % si les jambes tirent). Facultative, ne compte pas dans les 5. Exercices suivis par défaut : tractions, dips, développé.
- **Audit des séances** : plus de « récupération active » ni de marche comme séance ; l'échauffement de la sortie longue démarre en footing très lent ; le dimanche affiche seulement « Repos ».
- **Dessins** : les deux poses alternent franchement (plus de dessin pâle à mi-transition) ; « + 2 bananes ».
- Tests : `python3 tests/sport/test_sport.py` (53) et `node tests/sport/test_semaine.js` (16).

## v6 : refait de A à Z (05/12/2026)

Demande de Mohamed : « rechange mon programme, le système, la programmation, les séances manquées… c'est la dernière fois ». Tout ce qui précède dans ce document est de l'historique ; **cette section décrit l'appli telle qu'elle est**.

### Les règles (les siennes)

- Entraînement du **lundi au samedi**, **dimanche repos** (rien n'y est jamais planifié). **5 séances obligatoires** + **une 6e le samedi**, facultative.
- Semaine type : lun 🦵 Jambes & abdos · mar 🔥 Poussée · mer ⚡ Vitesse & HIIT · jeu 💪 Tirage · ven 🏃 Sortie longue · sam ⭐ 6e séance (haut du corps & abdos).
- **Un jour passé qu'il n'a pas signalé est compté fait.** Il ne signale que ce qu'il n'a pas fait. Jamais de « à renseigner », « manqué », « plus de place », fusion ou séance « légère ».
- **Pas fait** → la séance passe au premier jour libre, en pratique le **samedi** (à la place de la 6e). **Changer** → il fait une autre séance ce jour-là ; celle qu'il déplace prend la place de l'autre (un échange). **Autre sport** : foot à 5 = séance Vitesse & HIIT ; natation, vélo = 6e séance.
- Séance d'environ 75 min, sur **un seul écran**, sans minuteur ni bouton « Démarrer ».
- Sa salle a deux pièces : **salle poids du corps** (barres, tapis de sol, rameurs, caisses, haltères jusqu'à 10 kg) puis **salle machines** (machines, haltères lourds, développé couché, tapis de course). Chaque séance fait tout le bloc 1, puis le bloc 2 : **un seul changement de salle**.
- **Supersets** (1 traction + 2-3 dips, repos) partout où ça ne coûte rien. Poids du corps d'abord ; machines pour les jambes et le volume. Jamais d'élastiques, de négatives, de dips sur banc. Tapis incliné à la fin.

### Le moteur de la semaine (`sport/semaine.js`, logique pure)

- `plan(o)` : l'état des 7 jours (`done`, `miss`, `plan`, `catch`, `bonus`, `rest`, `none`). `fill(o)` : les jours passés non signalés → séances comptées faites.
- **L'historique est figé** : à chaque ouverture, `settle()` (dans `app.js`) écrit dans le journal les jours passés non signalés, avec la séance que l'appli affichait ce jour-là (entrées `a-AAAA-MM-JJ`, `auto: true`). Corriger un jour ne modifie donc jamais les autres. C'était le défaut des v5 : la semaine se recalculait à chaque fois.
- Le programme commence le lundi **30 novembre 2026** (`profile.startDate`) : le lundi Jambes y figure.
- `options(o)` : ce qu'il peut choisir pour un jour, avec ce que le choix déplace (`moves`), les avertissements (jambes collées à une course, deux courses d'affilée) et les séances déjà faites qu'il peut refaire en plus (`again`).
- Check-in : `ck[date] = { st: 'miss', sid }` ou `{ st: 'swap', sid, again? }`. Journal : `{ id, date, sid, sids, done, auto?, manual?, alt? }`.
- **Ce qu'il a dit passe toujours avant une séance devinée** : une séance notée ou un « pas fait » retire la séance devinée du même jour, et un jour qu'il a corrigé n'est plus jamais deviné (`skip`). Entre deux appareils, les séances devinées portent `at: 1` : elles perdent contre toute vraie modification à la fusion ; avec un compte, l'appli attend la fusion avec le serveur avant de figer.

### Le programme (`sport/sources/program6.py`)

- Chaque séance : `zone(1, …)` puis `zone(2, …)`. Blocs : échauffement, sauts, `sup(lettre, …)` (superset ou triplé), force, circuit, course, tapis incliné, étirements.
- **Un exercice = un identifiant = une progression**, quel que soit le jour (`chin`, `dips`, `pushup`, `bench`, `latpull`, `press`…). Tractions 4 jours par semaine, dips 3, pompes 3, abdos et obliques 4.
- `ex(…)` : fourchette, charge (`kg`, `step`), paliers (`stages` : 7 séries de 1 à 3 → 5 séries de 3 à 5 → 4 séries de 5 à 8), `inc` (reps gagnées par séance), départ calé sur « Mes chiffres » (`mk`, `pct`). `rap(…)` : rappel facile dosé sur l'exercice principal.
- Progression (`goalOf`) : +1 rep par séance sur la série la plus basse ; charge : toutes les séries en haut de la fourchette → +`step` kg et retour en bas ; séries pas toutes faites → on refait la même chose.
- Semaines 4 et 8 **allégées** (une série en moins), semaine 12 = **test de niveau** (5 tractions, 25 pompes, 8 dips, 6 km, 205 cm en longueur ; 4 sur 5 → niveau 2).
- **Course** (103 kg au départ) : sortie longue en course/marche, 3 km → 6 km (semaine 12) → 10 (24) → 15 (36) → 20 km (48) ; jamais plus de 10 % ou 0,5 km au-dessus de la plus longue sortie notée dans les 30 jours ; fractionné **en côte sur tapis** (moins de chocs), 6 × 1 min → 4 × 4 min.

### L'appli (`sport/app.js`, `sport/app.css`, `sport.html`)

- **Séances** : Aujourd'hui (bande de la semaine, carte du jour avec le résumé par salle, hier, demain, la semaine, le niveau) · Semaine · Mois. Chaque jour s'ouvre et se corrige. L'appli s'ouvre toujours sur Aujourd'hui.
- **La séance** : salle 1 puis salle 2. Sur les exercices ⭐ (tractions, dips, pompes, développé couché, tirage vertical, presse ; ☆ pour en ajouter), **une case par série**, déjà réglée sur l'objectif : une touche = fait, une deuxième = corriger. Dans un superset, les cases des deux exercices sont l'une sous l'autre. « Tout fait comme prévu » remplit le reste.
- **Progrès** : mes perfs (évolution par exercice, records), poids, tour de taille, semaines passées. **Assiette** : inchangée.
- `app.css` réécrit de zéro (thème clair, une couleur d'action). `sport/pics.css` et la police Anton ne servent plus.
- **Dessins** : Workout Guide (CC BY-SA 4.0), recolorés ; l'adresse porte la version (`?v=11`). C'est ce qui manquait en v5.1 : le téléphone gardait les anciens dessins blancs en cache.
- **Mise à jour** : `sport/version.json` est relu à chaque retour sur l'appli ; version plus récente → rechargement (jamais pendant une séance). **À chaque livraison** : augmenter `VER` dans `app.js`, `sport/version.json`, les `?v=` de `sport.html` et le cache de `sw.js`.
- Première ouverture après la mise à jour : un écran « Ton appli a été refaite » (4 lignes), une seule fois.

### Tests

- `node tests/sport/test_semaine.js` : 26 tests du moteur, dont une simulation de 300 × 6 semaines d'actions au hasard (l'historique ne bouge jamais tout seul, le dimanche n'est jamais planifié).
- `python3 tests/sport/test_sport.py` (avec `python3 -m http.server 8765`) : 114 vérifications dans un navigateur à la taille d'un iPhone (semaine, corrections, échanges, séance, perfs, reprise des données v5, fusion avec le compte simulée, lien ami, dessins, mise en page).
- Régénérer les séances : modifier `sport/sources/program6.py`, puis `python3 sport/sources/gen_sport.py .` (les dessins Workout Guide doivent être dans `WG_ASSETS`).

## v7 : points d'étape, deux séances par jour, coach (12/12/2026)

Demande de Mohamed du 12/12 : un objectif **visuel** (son image objectif), des photos tous les 10 jours, des pesées qu'on peut ouvrir, deux séances le même jour, la surcharge progressive obligatoire, une IA qui adapte, et une appli plus simple. La base v6 ne bouge pas.

### Ce qui a changé pour lui

- **Accueil** : la bande de la semaine, la carte du jour (« Voir la séance », « 🎯 À battre aujourd'hui », les deux salles), la carte « 📸 Point d'étape » quand c'est le jour (v7.1 : « 📸 Ta photo du mois » ou « ⚖️ Ta pesée »), une ligne « Cette semaine ». Hier et demain s'ouvrent par la bande. Onglets : Aujourd'hui · Progrès · Assiette.
- **Point d'étape tous les 10 jours** (**remplacé le soir même par la v7.1, voir la dernière section** ; à partir de sa dernière pesée) : poids au clavier, 3 photos guidées (face, profil, dos), une note. Dans Progrès : la frise des points d'étape (chacun s'ouvre : photos, poids, bilan de la période, modifier, supprimer), « Comparer » (côte à côte + curseur), les repères épinglés (Départ, Étape 1, Objectif 🏁), la courbe de ses pesées. **Supprimés : tour de taille, « plan », « kg perdus », objectif en kilos, rappel du dimanche.**
- **Deux séances le même jour** : « ➕ Ajouter une séance ou un sport » sur la carte du jour et sur chaque jour passé. Sport plaisir (foot à 5, basket, autre) **en plus** (par défaut) ou **à la place** de la séance ; ou une séance du programme en plus. Rien ne s'efface, le jour affiche « 2 séances », la semaine « 4/5 séances · ➕ 1 sport plaisir ».
- **Surcharge progressive sur tous les exercices** : ✓ = fait comme prévu (l'objectif monte la fois suivante), ½ = pas tout (même objectif), cases série par série sur les exercices ⭐. Charge tapée une fois. On ne baisse jamais la charge ; 3 séances sans progrès = une série de plus. Fin de séance : « Surcharge : 5 exercices en hausse, 2 tenus ».
- **Mes perfs** : une carte par exercice clé (force) et par course, avec courbe, tendance, record ; tout l'historique en touchant la carte. **Feuille de route** : blocs d'un mois (Base, Volume, Intensité et test), niveau en barres, « à ce rythme », dates des tests, bilans (10 jours, 1, 3, 6 mois).
- **Coach** (bouton sur la carte du jour) : pas en forme, courbatures, mal quelque part, peu de temps, pas de salle, sport ce soir → séance allégée (charges gardées, une série en moins), courte (45 min), dehors, échangée ou reportée, d'une touche. IA en texte libre si une clé est réglée dans l'agenda.
- **Programme** : test du niveau 1 avancé à la **semaine 10** (1er au 7 février 2027, avant le ramadan ; 6 km ce jour-là) ; pendant le ramadan, charges gardées et une série en moins ; élévations latérales ajoutées à la 6e séance (épaules plus larges).

### Règles à ne jamais enfreindre

- **Photos privées.** Réduites sur le téléphone (1080 px, JPEG : l'original et ses données cachées ne sont pas gardés), rangées dans le téléphone (IndexedDB, `sport/photos.js`), sauvegardées dans SES lignes privées du compte. **Jamais dans le dépôt, jamais dans une adresse publique, jamais envoyées à une IA.** Supprimer une photo la supprime partout.
- **Aucun chiffre calculé sur le corps ou la nourriture** : ni kilos à atteindre, ni vitesse de perte, ni date pour un physique, ni calories. L'appli montre ses pesées, ses photos, ses performances. Le coach IA a la même consigne, et une réponse qui parle de calories ou de poids n'est jamais affichée.
- Ne pas toucher à `index.html` (l'agenda) ; repartir de `main` en ligne au moment de l'envoi.

### Données (en plus de la v6)

| Où | Quoi |
|---|---|
| `S.fun` | Sports plaisir faits en plus (`{ id, date, k: foot/basket/autre, name, at, del? }`). |
| `S.log[...].extra` | Séance du programme faite en plus ce jour-là (le moteur la compte sans toucher à la séance du jour). |
| `S.steps[date]` | Les photos de ce jour-là : `ph: { face, profil, dos }` (noms des photos), `note` (ancienne v7, lecture seule), `q: 1` = date à vérifier (photo reprise de l'ancienne case « Départ »), `del: true` = supprimée. La pesée reste dans `S.weights` (partagée avec Mes Calories). |
| `S.refs` | Les images qu'il vise : `{ objectif: { ph }, etape1: { ph } (son « 1er objectif », s'il en a rangé une en v7), at }`. `depart` n'existe plus : `migrateRefs()` en fait une photo datée. |
| `S.mod[date]` | Réglage du coach pour ce jour : `light`, `short` ou `out`. |
| `S.hist[exercice]` | **Tout** l'historique (plus seulement 12 séances), une ligne par jour ; `f: 0` = séries pas toutes faites. Courses : `S5:run`, `S4:run`. |
| IndexedDB `sp-photos` | Les photos (`<id>`) et leurs vignettes (`<id>:t`). |
| `cal_items`, `settings/sport` | Comme avant, avec les 12 dernières séances par exercice (une ligne fait moins de 100 Ko). |
| `cal_items`, `settings/sport-x` | Photos datées (`steps`), images objectif (`refs`), sports plaisir, réglages du coach. |
| `cal_items`, `settings/sport-h-AAAAa|b` | Tout l'historique des perfs, par semestre. |
| `cal_items`, `settings/spph-<photo>-<n>` | Une photo, en morceaux de 90 000 caractères. Protégées ligne par ligne (RLS) : son compte seulement. |

Un téléphone neuf lit les lignes « sport-… » avant d'écrire : il ne peut pas écraser le compte avec du vide. À surveiller plus tard : le journal des séances (`log`) reste dans `settings/sport` et grossit d'environ 45 Ko par an ; il faudra l'archiver par semestre comme l'historique avant d'approcher 100 Ko.

### Tests

- `node tests/sport/test_semaine.js` : 30 tests du moteur (dont 4 pour les séances en plus).
- `python3 tests/sport/test_sport.py` (serveur local `python3 -m http.server 8765`) : 308 vérifications dans un navigateur (248 en v7). Scénarios 1 à 9 : la base v6. 10 : deux séances par jour. 11 : surcharge en une touche. 12, 12 bis, 12 ter : Progrès v7.1 (voir plus bas). 13 : compte (photos en morceaux, autre appareil, suppression partout, historique complet). 14 : coach et IA simulée. 15 : feuille de route, ramadan, blocs. 16 : mise en page à 320, 390 et 430 px.

### Mettre en ligne

`VER` dans `sport/app.js`, `sport/version.json`, les `?v=` de `sport.html` (5 fichiers) et le cache de `sw.js` montent ensemble (v7 : 13 et cache v70 ; v7.1 : 14 et cache v71). `sport/data.js` se régénère avec `python3 sport/sources/gen_sport.py .`, jamais à la main.

## v7.1 : Progrès refait (12/12/2026, soir)

Retour de Mohamed quelques heures après la v7 : « Départ, Étape 1, Objectif : j'ai rien compris », « Nouveau point d'étape, comparer deux dates, flouter les vignettes : je sais pas ce que tu as voulu faire », « je peux même pas mettre la date », « c'est tellement mal organisé ». Ce qu'il veut, avec ses mots : **« j'ai besoin de savoir quand j'ai commencé […] puis il y en aura un mi-janvier, chaque mois, puis l'objectif, la photo que j'y mets à la fin »**.

### Ce qui a changé pour lui

- **Progrès = trois vues**, une seule à la fois : **📸 Photos · ⚖️ Poids · 💪 Perfs**. Il arrive toujours sur Photos.
- **Photos = une seule ligne, de haut en bas** : `Départ` (sa première photo, **avec sa date**) → chaque photo suivante (date, « 1 mois après », poids du jour) → `Prochaine photo` (date) → `Objectif` 🏁 (l'image qu'il range lui-même, à la fin). Un seul bouton : « 📸 Ajouter une photo ». Dès qu'il a deux photos, l'avant / après s'affiche tout seul en haut (« Départ · 15 nov. » à côté de « Dernière photo · 12 déc. »).
- **Chaque photo a une date qu'il choisit et peut changer** (champ date dans la fiche ; jamais dans le futur). Pour une photo de la galerie, la date de prise de vue est lue **sur le téléphone** et proposée (« Date lue dans la photo. Tu peux la changer. »). Profil et dos : facultatifs, derrière un lien.
- **Une photo par mois**, le même jour du mois que son départ (départ le 12 décembre → 12 janvier, 12 février…). Il peut en ajouter quand il veut. Accueil : « 📸 Ta photo du mois » le jour venu.
- **Poids** : sa dernière pesée en grand, « ⚖️ Noter ma pesée », la prochaine dans 10 jours, la courbe, la liste. Chaque pesée s'ouvre (avec la photo de ce jour-là s'il y en a une), se corrige, se supprime. Accueil : « ⚖️ Ta pesée » 10 jours après la dernière.
- **Perfs** : « Mes perfs » et « Ma feuille de route » de la v7, inchangés.
- **Disparus de l'écran** : les mots « point d'étape » et « repère », les trois cases Départ / Étape 1 / Objectif, les légendes, « Comparer deux dates », « Comparer avec aujourd'hui », « Flouter les vignettes », la note. La comparaison existe toujours (côte à côte + curseur), ouverte depuis l'avant / après du haut ou depuis une photo.

### Rien n'est perdu

- `migrateRefs()` (au démarrage et après chaque lecture du compte) : l'image rangée dans l'ancienne case « Départ » devient une photo datée. La date se lit dans la légende qu'il avait tapée (`capDate()` : « mi-novembre », « 15/11 », « début décembre 2025 »… ; jamais dans le futur) ; sans date lisible, c'est le jour même, avec « 📅 Vérifie la date » jusqu'à ce qu'il l'ouvre et l'enregistre. Jamais de doublon, même si un autre appareil renvoie l'ancienne case.
- Une image rangée dans « Étape 1 » est gardée : elle apparaît avant l'objectif (« 1er objectif », puis « Objectif final »). Sans elle, une seule ligne « Objectif ».
- Supprimer une photo ne supprime plus la pesée du même jour, et inversement.
- Mêmes lignes dans le compte qu'en v7 (`sport-x`, `spph-…`) : aucun changement côté serveur.

### Règles (en plus de celles de la v7)

- Ne jamais redessiner la fiche pendant qu'il règle une date (le sélecteur de l'iPhone se fermerait) : la saisie met seulement le brouillon à jour.
- Une nouvelle photo sur une date qui en a déjà une : l'appli demande avant de remplacer. Déplacer une photo sur une date déjà prise : refusé.
- Toujours aucun chiffre calculé sur son corps : la vue Poids montre ses pesées, rien d'autre (ni écart, ni rythme, ni objectif).

### Tests

`python3 tests/sport/test_sport.py` : 308 vérifications. Scénario 12 : la ligne (vide, première photo, changer la date, date lue dans la photo, deuxième photo, avant / après, profil et dos, remplacement confirmé, objectif, photo du mois en janvier, suppression, confidentialité). 12 bis : reprise des anciennes cases (dont l'ancien réglage « flouter », le ménage des photos orphelines et `capDate`). 12 ter : la vue Poids. 13 : en plus, l'ancienne case « Départ » lue depuis le compte. 16 : mise en page des trois vues et de leurs fiches à 320, 390 et 430 px.

## v8 : nouveau programme, 3 haut + 2 bas (14/12/2026)

Demande de Mohamed : pas assez de haut du corps (pecs, épaules, triceps une seule fois par semaine), 3 séances du haut et 2 de jambes du lundi au vendredi, le cardio DANS les séances, **du tapis incliné chaque jour**, une course adaptée à son poids (environ 100 kg : protéger chevilles et genoux), charge progressive obligatoire, environ 80 % poids du corps pour le haut, et les « détails » qui changent l'allure (cou, avant-bras, tibias, obliques). Le samedi, il fait ce qu'il veut (foot ou autre).

| Jour | Séance (id) | Contenu |
|---|---|---|
| Lundi | S1 Haut A | dips + tractions (rappel), pompes + oiseau, triceps + curl + élévations ; développé couché ; cou (flexion) + haussements ; HIIT en côte ; tapis incliné |
| Mardi | S3 Bas A | sauts (peu), fentes bulgares + relevés de genoux, tibias + planche ; presse + leg extension ; leg curl + mollets ; tapis incliné |
| Mercredi | S2 Haut B | tractions + dips, australiennes + planche latérale, curl marteau + avant-bras ; tirage vertical + rowing ; marche du fermier + extension des poignets ; HIIT ; tapis |
| Jeudi | S4 Bas B | montées sur caisse + relevés de genoux sur le côté, tibias + relevé de bassin ; roumain + hip thrust ; bûcheron + mollets assis ; tapis incliné |
| Vendredi | S5 Haut C | pompes + australiennes, élévations + triceps ; développé épaules + incliné ; curl barre + poulie ; cou (extension) + haussements ; HIIT ; tapis |
| Samedi | B (au choix) | cou, avant-bras et poigne, tibias + « V », puis sortie longue en marche / course (ou tapis), mollets, tapis |

- **HIIT sans courir** : 4 × (1 min marche rapide pente 12-15 % / 1 min pente 3 %) sur le tapis, les jours du haut seulement. **Tapis incliné** à la fin de chaque séance (12 min les jours du haut, 20 les jours de jambes, +5 min toutes les 4 semaines). Plus aucune course en semaine ; la sortie longue (plan 3 → 6 km en semaine 10, marche / course) est le samedi, sous la clé `B:run` (l'historique `S5:run` est repris au démarrage, `prefs.v8`).
- **Semaine** : `semaine.js` a deux modèles. `TPL` (v8 : S1 S3 S2 S4 S5 B R) à partir du lundi 14/12/2026, `TPL7` avant : les semaines passées se relisent comme avant. Garde-fous v8 : deux séances de jambes collées, jambes collées à la course du samedi.
- **Sport « à la place »** : foot et basket comptent comme la séance du samedi (avant le 14/12 : la séance HIIT).
- **Coach** : jambes = S3, S4, samedi ; haut = S1, S2, S5. « Pas de salle » propose la course du samedi dehors.
- Écran « Ton nouveau programme » une fois (`prefs.tour8`). Trois dessins originaux (cou ×2, tibias) dans `sport/img`.
- Toujours aucun chiffre sur le corps ni la nourriture. Version 15, cache v72. Tests : 35 (moteur) + 313 (navigateur).

## v8.1 : détails le samedi seulement, séances du haut collées, séance en PDF (14/12/2026)

- **Détails une seule fois par semaine, le samedi** (à sa demande : « je veux une fois le samedi ; les autres, tu fais ce qu'il y a à faire »). Cou, trapèzes, avant-bras, tibias, relevés sur le côté et bûcheron ne sont plus dans S1 à S5 ; le samedi (B) les a tous (cou, avant-bras et poigne, tibias + V, puis trapèzes + bûcheron en salle 2 avant la course). En semaine, à la place : dead bug (Bas A), planche (Haut B), relevés de genoux et planche latérale (Bas B), leg curl (Bas B).
- **Récupération** : les jambes ont 48 h entre Bas A (mardi) et Bas B (jeudi), le haut 48 h entre lundi, mercredi et vendredi. Si un échange ou un rattrapage colle deux séances du haut, avertissement et une série en moins sur le haut (`dampFor` → `'upper'`) ; deux séances de jambes collées → une série en moins sur les jambes (`'legs'`). Les charges ne baissent jamais.
- **La séance en PDF, pour un ami** : bouton « 📄 La séance en PDF (pour un ami) » sur la carte du jour, sur chaque jour (fiche du jour) et dans l'aperçu. `sport/pdf.js` fait le PDF dans le téléphone avec jsPDF (`sport/vendor/jspdf.umd.min.js`, MIT, chargé seulement au premier PDF) : mode d'emploi, semaine type, les deux salles, chaque exercice avec son dessin, séries × reps, repos, consigne. Jamais ses charges, ses perfs, son poids ni ses photos. Envoi par le partage du téléphone (WhatsApp…) ou téléchargement.
- Version 16, cache v73. Tests : 35 (moteur) + 318 (navigateur).

## v8.2 : abdos à la fin, et le coach peut régler une séance (15/12/2026)

- **Jamais d'abdos au milieu d'une séance** (« je fais la séance, puis les abdos, puis le tapis ») : Bas A = fentes bulgares (salle 1), presse + leg extension, leg curl + mollets, **puis abdos** (planche + dead bug), puis tapis. Bas B = montées sur caisse (salle 1), roumain + hip thrust, leg curl + mollets assis, **puis abdos** (relevé de bassin + planche latérale), puis tapis. Haut B n'a plus d'abdos : australiennes + oiseau, curl marteau + triceps. Les relevés de genoux suspendus (barre, salle 1) restent le samedi.
- **Le coach IA peut régler une séance à sa façon, pour toutes les fois suivantes** (il disait « ça dépasse ce que je peux ajuster »). Action `modifier` : l'IA renvoie la liste complète des blocs d'exercices (codes du catalogue, salle, séries 2 à 8, 1 à 3 exercices par bloc) ; l'appli la vérifie (codes inconnus ignorés, salle 1 avant salle 2, 14 exercices au plus), la montre avant « Appliquer », puis la garde dans `S.cust[sid]` (synchronisé dans `sport-x`). L'échauffement, les sauts, le HIIT, le tapis, la course et les étirements restent ceux du programme. Bandeau « ✏️ Séance réglée à ta façon » + « ↺ Revenir à la séance d'origine » dans la séance ; action `original` côté IA. Le PDF suit la séance réglée. La surcharge progressive et l'historique des exercices ne changent pas.
- Version 17, cache v74. Tests : 35 (moteur) + 326 (navigateur).

