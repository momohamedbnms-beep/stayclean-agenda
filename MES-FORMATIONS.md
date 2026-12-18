# Mes Formations dans StayClean Agenda

Carte **MES FORMATIONS** de l'accueil : la formation **Ecom Durability** (Yass, Google Ads e-commerce), module par module.
Version 2 (18/12/2026) : chaque leçon s'affiche **dans l'appli**, plus de longs documents.
Version 3 (18/12/2026) : **le cerveau** (chaque règle de la formation, rangée et cherchable) et **les prompts**, reconstruits tout seuls à chaque nouvelle leçon, à coller dans Claude pour appliquer la formation à un projet.

## Version 3 : cerveau et prompts

Barre : **Formation · Cerveau · Prompts · Réviser** (colonne de gauche sur Mac, à partir de 960 px).

- **Prompts** : le « prompt actuel » = tout ce qui a été étudié, en un bouton **Copier**. Trois objectifs : Plan d'action, Audit, Nouveautés (seulement les règles ajoutées par la dernière version). Un prompt **par mission** (recherche de niche, produits, marges, puis boutique, offre, Shopping, Search, scaling, SEO, e-mail, Meta, service client… dès que la formation les aborde) ; une mission pas encore étudiée affiche « Pas encore étudié » et ne donne pas de prompt ; avec au moins 8 règles glanées dans d'autres leçons, elle devient « partielle » (prompt disponible, qui dit clairement ce qui manque). Réglages : détail (complet ou essentiel) et crédits (économe, zéro crédit, approfondi). Historique des versions, favoris, recherche en langage courant.
- **Mes projets** : les prompts sont écrits pour le projet actif (Lampe et Maison par défaut, ou un autre, ou « tout projet »). Les informations et les chiffres du projet restent **sur l'appareil** et ne sont ajoutés au prompt qu'au moment de la copie.
- **Cerveau** : toutes les règles, filtrées par mission et par type (obligatoires, chiffres, méthodes, pièges, outils), avec pour chacune la règle, le pourquoi, les conditions, les exceptions, le flou éventuel et la source (leçon + repère de temps). « Les chiffres clés » = tous les seuils en un tableau. Export : dossier Markdown ou JSON.
- **Vérifier ma niche** : Mohamed tape ses chiffres (recherches, collections, produits, CPC, concurrents, prix d'achat et de vente) ; le coefficient, la marge et le score de niche (prix de vente ÷ CPC) se calculent tout seuls ; l'appli compare le tout aux seuils du formateur, règle par règle, et donne un verdict (GO sur les critères étudiés, À corriger, NO-GO, En attente, Non évaluable). Un critère obligatoire raté n'est jamais caché par une bonne moyenne ; ce n'est pas une promesse de ventes.
- **Une leçon** : 4 onglets — Comprendre, Pratiquer, Mémoriser, Prompt (le prompt de cette leçon : l'appliquer au projet, ou s'entraîner).

Ce que la V3 ne fait pas : pas de serveur, donc l'appli n'exécute rien elle-même (pas de recherche en ligne, pas de connexion Shopify ou Google Ads, pas de compteur de crédits) ; l'exécution se fait dans Claude, avec ses connecteurs, à partir du prompt copié. Pas d'export ZIP ou PDF de plusieurs fichiers.

## Ce que voit Mohamed

- **Modules** : les 20 modules (Pour commencer, puis 1 à 19). Une icône par module ; tuile foncée = essentiel pour Lampe et Maison. Barre : vert = maîtrisé, bleu = fiche prête. Bouton **Actualiser** en haut à droite.
- **Un module** : l'importance et pourquoi, la progression, « Ce module en bref » (l'idée clé de chaque leçon prête), les fiches prêtes, puis les autres leçons repliées.
- **Une leçon** : l'idée clé, « En 30 secondes » (3 à 5 lignes), puis des blocs qui s'ouvrent et se ferment : chiffres, tableau, avantages et inconvénients, comment faire, débutant ou pro, pièges, calculateur, outils et liens, à copier, les mots, pour Lampe et Maison, me tester, à vérifier. Statut en un geste ; « J'ai compris » ; fiche suivante. Menu ⋯ : PDF (tous les blocs ouverts, A4), envoi vers Notes ou Notion, copie en Markdown.
- **Essentiels** : les leçons qui comptent le plus, dans l'ordre de la formation ; les « importantes » repliées en dessous.
- **Réviser** : les questions de toutes les fiches en cartes ; « Je savais » espace la carte (1, 3, 7, 14, 30 jours), « À revoir » la remet au lendemain. Pastille = cartes du jour.
- **Pose ta question** (en haut de Prompts) : une question libre devient un prompt complet. Le moteur (`pourQuestion` dans `formation/moteur.js`) choisit les règles utiles : mots de la question, groupes de synonymes, poids selon la rareté du mot, puis les règles obligatoires des 3 sujets les plus touchés (environ 60 à 80 règles, 15 000 tokens). Le prompt demande à Claude de reformuler la question en demande complète, de répondre avec les codes des règles, de faire le travail et de dire ce qu'il n'a pas pu vérifier. La question reste sur l'appareil (`S.pr.q`).
- Une leçon sans fiche explique quoi faire : copier toute la page de la plateforme et la coller dans Claude.

Statuts, révisions, valeurs du calculateur, projets, chiffres, favoris, question en cours et réglages de prompts restent **sur l'appareil** (localStorage `fm.state.v1`) ; ils ne passent pas d'un appareil à l'autre. Rien n'est lu ni écrit dans l'agenda ni dans Supabase. Le résumé de la carte de l'accueil est écrit dans `fm.summary.v1`.

## Comment c'est construit

| Élément | Rôle |
|---|---|
| `formation.html` | La page (même appli installée, même portée que l'agenda). Politique stricte : aucun script ni style en ligne, rien de distant. |
| `formation/app.js` | Le code, sans étape de compilation. Lit le catalogue et les leçons avec `cache: "no-cache"` (toujours la dernière version publiée, hors ligne grâce au service worker). Vérifie les nouveautés au retour dans l'appli et avec Actualiser ; recharge tout seul si `catalogue.app` change. |
| `formation/app.css` | Même famille que Mon Coran : jetons de couleur à contraste vérifié (≥ 4,5:1), Rubik hébergée (`formation/fonts/`, licence OFL), cartes à ombres douces, barre du bas flottante, `<details>` pour les blocs, mode sombre automatique, impression A4. |
| `formation/catalogue.json` | Les modules et leurs leçons (titre, importance `p` : 3 essentiel, 2 important, 1 bonus ; `vu` = « Terminée » sur la plateforme), les fiches prêtes, `build` (date de publication) et `app` (version du code attendue). |
| `formation/lecons/MXX-LXX.json` | Une leçon : `titre`, `video`, `duree`, `date`, `idee`, `bref` (3 à 5 lignes `[emoji, texte]`), `blocs` (voir plus bas). `**gras**` autorisé. `"c": 1` sur un élément = ajout de Claude (petite étoile rose). |
| `formation/outils/formation.py` | L'outil de Claude : lire la page collée, mettre à jour les leçons vues, vérifier et ajouter une leçon, reconstruire le cerveau (`cerveau`), tout contrôler (`verifier`). |
| `formation/missions.json` | Réglages écrits à la main : les missions (quelles leçons, rôle, objectif, livrables, données, outils), les mesures de « Vérifier ma niche », les profils (classique, mono, une collection). |
| `formation/cerveau.json` | **Fabriqué par l'outil**, jamais à la main : toutes les règles de toutes les leçons, l'état de chaque mission (prêt, partiel, à venir), les nuances entre leçons, l'historique des versions. Une nouvelle version naît dès qu'une règle est ajoutée, changée ou retirée. |
| `formation/moteur.js` | Le moteur (`FMMoteur`), partagé par l'appli et les tests : `construire` (un prompt + sa fiche : version, règles, leçons, taille estimée), `evaluer` (Vérifier ma niche), `tableauSeuils`, `chercher`, `dossier` (Markdown), `donnees` (JSON). |
| `tests/formation/` | `moteur.test.js` (node) : chaque prompt cite ses règles, rien d'indéfini, aucune donnée privée, verdicts. `ecrans.py` (Playwright) : copie des prompts, projets, vérification, exports, onglets. |

Blocs possibles (`k`) : `chiffres` (items `v`, `l`, `n`), `tableau` (`cols`, `rows`), `pluscons` (`plus`, `moins`), `etapes` (`t`, `d`), `versus` (paires débutant / pro), `pieges` (`t`, `d`), `calcul` (calculateur de marge), `outils` (`n`, `d`, `info`, `u` en https), `copier` (`titre`, `texte`), `mots` (`m`, `d`), `lm` (phrases pour Lampe et Maison), `quiz` (`q`, `r`), `verifier` (phrases). Chaque bloc peut avoir un `titre`.

## Les règles (le cerveau)

Chaque leçon porte ses règles dans `"regles": [...]` (la clé est obligatoire, `[]` si la leçon n'apprend aucune règle) :

```json
{"id": "M03-L05-R11", "t": "titre (70 car. max)", "type": "seuil|regle|methode|piege|outil", "force": "prerequis|conseil|repere",
 "m": ["niche"], "r": "la règle (340 car. max)", "p": "pourquoi", "si": ["condition"], "sauf": ["exception"],
 "seuil": {"mes": "rech_col", "profil": "classique", "op": ">=", "v": 5000, "u": "recherches/mois", "ctx": "…", "outil": "…"},
 "flou": "ce qui reste ambigu dans la vidéo", "ts": "05:02", "valide": "niche", "check": "case à cocher (110 car. max)"}
```

- `force` : `prerequis` = obligatoire selon le formateur, `conseil`, `repere` = un exemple ou un ordre de grandeur (jamais présenté comme une règle).
- `ts` : repère de temps dans la vidéo, ou `note` (note sous la vidéo), `reponse` (réponse écrite du formateur sous la vidéo), `commentaire` (un élève, avec `"c": 1` : ce n'est pas le formateur qui parle).
- `seuil.mes` branche la règle sur « Vérifier ma niche » (il faut alors `"valide": "niche"`) ; `check` en fait une case à cocher ; `pour` limite à certains profils ; `elim` = éliminatoire.
- Deux leçons qui disent presque la même chose : même `cle`, `principal` sur l'une, `echo` sur l'autre (l'écho ne part pas dans les prompts).
- Deux leçons qui semblent se contredire : `"nuances": [{"id": "M03-L05-N01", "t": "…", "note": "…", "ids": ["…"], "c": 1}]`. On garde les deux, on n'arbitre pas à la place du formateur.
- Rien d'inventé : un chiffre absent de la vidéo n'entre pas ; le texte des vidéos n'est pas recopié (notes courtes, reformulées).

Correspondance avec le cahier des charges « E-commerce OS » : 🎓 formation = règle sans `c` ; hors formateur = `"c": 1` ; ⚠️ incertitude = `flou` et bloc `verifier` ; 📊 donnée réelle = chiffres tapés par Mohamed (sur l'appareil) ; les autres sources (officielle, déduction, optimisation externe, simulation) sont demandées à Claude dans le prompt, qui doit les étiqueter.

## Ajouter une leçon (fait par Claude, automatiquement)

Mohamed colle **toute la page** de la vidéo (menu des leçons, notes, commentaires, transcription). Claude :

1. `python3 formation/outils/formation.py page <copie.txt>` : leçon ouverte (id, titre, durée), notes et liens sous la vidéo, commentaires, transcription, passages manquants.
2. `python3 formation/outils/formation.py vus <copie.txt>` : coche les leçons terminées sur la plateforme.
3. Écrit `formation/lecons/MXX-LXX.json` : la fiche (courte, une idée par ligne, rien d'inventé ; ce qui est incertain va dans `verifier`) et ses `regles`.
4. `python3 formation/outils/formation.py ajouter formation/lecons/MXX-LXX.json` : refuse un texte trop long, un bloc inconnu, un lien non https, une règle mal formée ou une donnée privée ; ajoute la fiche au catalogue et **reconstruit le cerveau** (nouvelle version des prompts).
5. `python3 formation/outils/formation.py verifier` puis `node tests/formation/moteur.test.js` ; publie sur `main`, vérifie en ligne. Sur l'iPhone : Actualiser (ou rouvrir l'appli) : la nouvelle fiche et la nouvelle version du prompt arrivent ensemble.

Quand le code change : mettre la même valeur dans `APP` (`formation/app.js`), `catalogue.json` → `app`, et les `?v=` de `formation.html`.

## Attention

Le dépôt et GitHub Pages sont **publics** (pages en `noindex`, donc pas dans Google, mais lisibles par qui a l'adresse). Jamais de prix d'achat réels, de marges réelles, de fournisseurs, de chiffres de compte ou de données personnelles dans une leçon : le bloc `lm` n'utilise que des informations déjà publiques (prix affichés sur le site, nombre de produits en ligne) ; les vrais chiffres se tapent dans le calculateur, qui reste sur l'appareil.
Même règle pour le cerveau, les missions et les prompts publiés : les informations d'un projet (niche, notes, chiffres) vivent dans `fm.state.v1` sur l'appareil et ne sont ajoutées qu'au prompt copié. Aucune clé, aucun mot de passe, aucun jeton dans le dépôt.
