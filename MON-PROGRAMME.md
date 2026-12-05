# Mon Programme (« Le Camp ») dans StayClean Agenda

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
