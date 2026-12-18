# Mes Formations dans StayClean Agenda

Carte **MES FORMATIONS** de l'accueil (18/12/2026) : les fiches de cours de la formation **Ecom Durability** (Yass, Google Ads e-commerce), vidéo par vidéo.

## Ce qu'on y trouve

- **Dossiers** : un dossier par module (M00 à M19), avec le nombre de leçons, de fiches faites et de leçons maîtrisées. Le bord de couleur donne l'importance du module.
- **Par importance** : toutes les leçons rangées en 🔴 Essentiel, 🟠 Important, ⚪ Bonus (ordre de la formation à l'intérieur de chaque groupe). C'est une **suggestion pour Lampe et Maison** (Google Shopping + référencement), modifiable dans `formation/data.js` (`p` : 3, 2 ou 1).
- **Mes fiches** : seulement les leçons qui ont une fiche.
- **Recherche** dans les titres.
- **Fiche d'une leçon** : ouvrir la fiche (HTML), le PDF, le Markdown, et choisir son statut : ⚪ À étudier, 🔵 En apprentissage, 🟠 À pratiquer, 🟢 Maîtrisé, 🟣 À réviser. Ouvrir une fiche « À étudier » la passe en « En apprentissage ».
- « ✓ Vue » = leçon marquée « Terminée » sur la plateforme au 18/12/2026 (13 sur 193).

Les statuts restent **sur l'appareil** (localStorage `fm.state.v1`) : ils ne suivent pas d'un appareil à l'autre. Rien n'est lu ni écrit dans l'agenda ni dans Supabase.

## Ajouter une fiche

1. Générer la fiche (prompt « fiches de cours ») : trois fichiers `MXX-LXX-Titre.html`, `.pdf`, `.md`.
2. Les déposer dans `formation/fiches/ecom-durability/`.
3. Dans la fiche HTML : ajouter le bouton retour `<a class="btn" href="../../../formation.html">‹</a>` au début de `.topbar-in`, et `<meta name="robots" content="noindex, nofollow">`.
4. Dans `formation/data.js`, ajouter la ligne dans `fiches["ecom-durability"]` : `"MXX-LXX": {"slug": "MXX-LXX-Titre", "min": 10, "date": "AAAA-MM-JJ"}`.
5. Changer `?v=` de `formation/data.js` dans `formation.html`, puis publier sur `main`.

Le code de chaque leçon (`M03-L03`) = numéro du module sur la plateforme + rang de la leçon dans le module (quiz compris).

## Attention

Le dépôt et GitHub Pages sont **publics** : une fiche publiée est lisible par toute personne qui a son adresse (pages en `noindex`, donc pas dans Google).
