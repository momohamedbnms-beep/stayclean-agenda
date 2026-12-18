# Vault — mon coffre-fort personnel

6e carte de l'accueil : **VAULT** (`vault.html` + `vault/`). Tous les accès (identifiants, mots de passe, numéros client et de commande, domaines, abonnements, clés API, codes de récupération, notes et documents) au même endroit, chiffrés sur l'appareil.

## Sécurité
- Chiffrement **AES-256-GCM** avec l'API Web Crypto du navigateur (aucune crypto maison, aucune bibliothèque tierce).
- Clé du coffre aléatoire, emballée par : le **mot de passe maître** (PBKDF2-SHA256, 600 000 itérations), la **clé de secours** (160 bits, HKDF) et chaque appareil **Face ID / Touch ID** (passkey + extension WebAuthn PRF).
- La session StayClean ne suffit pas : sans mot de passe maître, biométrie ou clé de secours, le coffre est illisible.
- Stockage : IndexedDB `stayclean-vault` (texte chiffré seulement) ; synchronisation dans l'espace privé du compte (bucket `mp-files`, dossier `<compte>/vault/`, règles RLS existantes : le compte seul). Rien dans localStorage, l'URL, les journaux, les notifications, l'analytique ni une IA.
- Page isolée : CSP stricte (pas de script ni de style en ligne), refus d'être affichée dans un cadre, logos dessinés localement, aucun script de suivi.
- Verrouillage auto (1 à 30 min, et après 30 s en arrière-plan), verrouillage manuel (⇧⌘L), masquage auto des mots de passe, effacement du presse-papiers, réauthentification pour les opérations sensibles, export chiffré, révocation des appareils (rotation de clé), suppression du coffre.

## Limites connues
- **Pas d'audit indépendant** : à faire valider avant d'y mettre les accès les plus critiques.
- Vault partage l'origine `github.io` de l'agenda : un script malveillant injecté dans une autre page de la même origine pourrait viser la page. Idéal : héberger Vault sur son propre domaine.
- Synchronisation au niveau du fichier, avec fusion élément par élément avant chaque envoi.
- Biométrie : Safari 18+ / Chrome 116+ (PRF). Sinon, mot de passe maître.
- Rappels de renouvellement affichés à l'ouverture du coffre (le serveur ne peut pas lire les dates, donc pas de notification push).

## Tests
`python3 tests/vault/test_vault.py` — données fictives uniquement (49 vérifications : création, chiffrement au repos, champs, recherche locale, palette ⌘K, tri, favoris, corbeille, abonnements, santé, générateur, verrouillage, clé de secours, export, mobile clair/sombre, petit écran, tablette).
