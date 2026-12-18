# Mes Formations dans StayClean Agenda

Carte **MES FORMATIONS** de l'accueil : la formation **Ecom Durability** (Yass, Google Ads e-commerce), module par module.
Version 2 (18/12/2026) : chaque leçon s'affiche **dans l'appli**, plus de longs documents.

## Ce que voit Mohamed

- **Modules** : les 20 modules (Pour commencer, puis 1 à 19). Une icône par module ; tuile foncée = essentiel pour Lampe et Maison. Barre : vert = maîtrisé, bleu = fiche prête. Bouton **Actualiser** en haut à droite.
- **Un module** : l'importance et pourquoi, la progression, « Ce module en bref » (l'idée clé de chaque leçon prête), les fiches prêtes, puis les autres leçons repliées.
- **Une leçon** : l'idée clé, « En 30 secondes » (3 à 5 lignes), puis des blocs qui s'ouvrent et se ferment : chiffres, tableau, avantages et inconvénients, comment faire, débutant ou pro, pièges, calculateur, outils et liens, à copier, les mots, pour Lampe et Maison, me tester, à vérifier. Statut en un geste ; « J'ai compris » ; fiche suivante. Menu ⋯ : PDF (tous les blocs ouverts, A4), envoi vers Notes ou Notion, copie en Markdown.
- **Essentiels** : les leçons qui comptent le plus, dans l'ordre de la formation ; les « importantes » repliées en dessous.
- **Réviser** : les questions de toutes les fiches en cartes ; « Je savais » espace la carte (1, 3, 7, 14, 30 jours), « À revoir » la remet au lendemain. Pastille = cartes du jour.
- Une leçon sans fiche explique quoi faire : copier toute la page de la plateforme et la coller dans Claude.

Statuts, révisions et valeurs du calculateur restent **sur l'appareil** (localStorage `fm.state.v1`) ; ils ne passent pas d'un appareil à l'autre. Rien n'est lu ni écrit dans l'agenda ni dans Supabase. Le résumé de la carte de l'accueil est écrit dans `fm.summary.v1`.

## Comment c'est construit

| Élément | Rôle |
|---|---|
| `formation.html` | La page (même appli installée, même portée que l'agenda). Politique stricte : aucun script ni style en ligne, rien de distant. |
| `formation/app.js` | Le code, sans étape de compilation. Lit le catalogue et les leçons avec `cache: "no-cache"` (toujours la dernière version publiée, hors ligne grâce au service worker). Vérifie les nouveautés au retour dans l'appli et avec Actualiser ; recharge tout seul si `catalogue.app` change. |
| `formation/app.css` | Même famille que Mon Coran : jetons de couleur à contraste vérifié (≥ 4,5:1), Rubik hébergée (`formation/fonts/`, licence OFL), cartes à ombres douces, barre du bas flottante, `<details>` pour les blocs, mode sombre automatique, impression A4. |
| `formation/catalogue.json` | Les modules et leurs leçons (titre, importance `p` : 3 essentiel, 2 important, 1 bonus ; `vu` = « Terminée » sur la plateforme), les fiches prêtes, `build` (date de publication) et `app` (version du code attendue). |
| `formation/lecons/MXX-LXX.json` | Une leçon : `titre`, `video`, `duree`, `date`, `idee`, `bref` (3 à 5 lignes `[emoji, texte]`), `blocs` (voir plus bas). `**gras**` autorisé. `"c": 1` sur un élément = ajout de Claude (petite étoile rose). |
| `formation/outils/formation.py` | L'outil de Claude : lire la page collée, mettre à jour les leçons vues, vérifier et ajouter une leçon. |

Blocs possibles (`k`) : `chiffres` (items `v`, `l`, `n`), `tableau` (`cols`, `rows`), `pluscons` (`plus`, `moins`), `etapes` (`t`, `d`), `versus` (paires débutant / pro), `pieges` (`t`, `d`), `calcul` (calculateur de marge), `outils` (`n`, `d`, `info`, `u` en https), `copier` (`titre`, `texte`), `mots` (`m`, `d`), `lm` (phrases pour Lampe et Maison), `quiz` (`q`, `r`), `verifier` (phrases). Chaque bloc peut avoir un `titre`.

## Ajouter une leçon (fait par Claude, automatiquement)

Mohamed colle **toute la page** de la vidéo (menu des leçons, notes, commentaires, transcription). Claude :

1. `python3 formation/outils/formation.py page <copie.txt>` : leçon ouverte (id, titre, durée), notes et liens sous la vidéo, commentaires, transcription, passages manquants.
2. `python3 formation/outils/formation.py vus <copie.txt>` : coche les leçons terminées sur la plateforme.
3. Écrit `formation/lecons/MXX-LXX.json` : court, une idée par ligne, rien d'inventé ; ce qui est incertain va dans `verifier`.
4. `python3 formation/outils/formation.py ajouter formation/lecons/MXX-LXX.json` : refuse un texte trop long, un bloc inconnu, un lien non https ou une donnée privée ; ajoute la fiche au catalogue.
5. Teste la page, publie sur `main`, vérifie en ligne. Sur l'iPhone : Actualiser (ou rouvrir l'appli).

Quand le code change : mettre la même valeur dans `APP` (`formation/app.js`), `catalogue.json` → `app`, et les `?v=` de `formation.html`.

## Attention

Le dépôt et GitHub Pages sont **publics** (pages en `noindex`, donc pas dans Google, mais lisibles par qui a l'adresse). Jamais de prix d'achat réels, de marges réelles, de fournisseurs, de chiffres de compte ou de données personnelles dans une leçon : le bloc `lm` n'utilise que des informations déjà publiques (prix affichés sur le site, nombre de produits en ligne) ; les vrais chiffres se tapent dans le calculateur, qui reste sur l'appareil.
