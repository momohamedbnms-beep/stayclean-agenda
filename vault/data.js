/* ===== Vault — modèles, services, catégories, recherche =====
   Données statiques uniquement : aucun secret, aucun identifiant réel. */
(function () {
  'use strict';

  /* Champs : type text | secret | email | url | tel | date | money | note | choice | toggle | list
     copy : bouton Copier ; mask : affiché masqué par défaut */
  const F = {
    accountName: { label: 'Nom du compte', type: 'text', copy: true },
    username: { label: 'Identifiant', type: 'text', copy: true },
    adminUser: { label: 'Identifiant administrateur', type: 'text', copy: true },
    email: { label: 'Adresse e-mail', type: 'email', copy: true },
    password: { label: 'Mot de passe', type: 'secret', copy: true, mask: true },
    customerNo: { label: 'Numéro client', type: 'text', copy: true },
    orderNo: { label: 'Numéro de commande', type: 'text', copy: true },
    phone: { label: 'Téléphone associé', type: 'tel', copy: true },
    recoveryEmail: { label: 'Adresse de récupération', type: 'email', copy: true },
    twofa: { label: 'Double authentification', type: 'choice', options: ['Non déclarée', 'Application', 'SMS', 'Clé de sécurité', 'Passkey'] },
    recoveryCodes: { label: 'Codes de récupération', type: 'note', copy: true, mask: true },
    apiKey: { label: 'Clé API', type: 'secret', copy: true, mask: true },
    licenseKey: { label: 'Clé de licence', type: 'secret', copy: true, mask: true },
    domains: { label: 'Domaines associés', type: 'list', copy: true },
    domain: { label: 'Domaine associé', type: 'text', copy: true },
    hosting: { label: 'Hébergement', type: 'text', copy: true },
    host: { label: 'Hébergeur', type: 'text', copy: true },
    adminUrl: { label: 'URL d’administration', type: 'url', copy: true },
    plugins: { label: 'Plugins et licences', type: 'note' },
    techNotes: { label: 'Notes techniques', type: 'note' },
    appleId: { label: 'Identifiant Apple', type: 'email', copy: true },
    trustedPhone: { label: 'Téléphone de confiance', type: 'tel', copy: true },
    recoveryOptions: { label: 'Options de récupération', type: 'note' },
    devices: { label: 'Appareils associés', type: 'note' },
    network: { label: 'Réseau', type: 'text' },
    profileUrl: { label: 'URL du profil', type: 'url', copy: true },
    accountType: { label: 'Type de compte', type: 'choice', options: ['Personnel', 'Professionnel'] },
    store: { label: 'Boutique', type: 'text', copy: true },
    subscription: { label: 'Abonnement', type: 'text' },
    linkedAccount: { label: 'Compte associé', type: 'text' },
    price: { label: 'Montant', type: 'money' },
    cycle: { label: 'Facturation', type: 'choice', options: ['Mensuelle', 'Annuelle'] },
    renewal: { label: 'Prochaine échéance', type: 'date' },
    autoRenew: { label: 'Renouvellement automatique', type: 'toggle' },
    cancelUrl: { label: 'Lien officiel de résiliation', type: 'url' },
    paymentAlias: { label: 'Moyen de paiement (alias)', type: 'text', hint: 'Un surnom, par exemple « Revolut pro ». Jamais de numéro de carte, de cryptogramme ni de code PIN.' },
    content: { label: 'Contenu', type: 'note', mask: true, copy: true }
  };

  const RENEW = ['price', 'cycle', 'renewal', 'autoRenew', 'paymentAlias', 'cancelUrl'];
  const T = {
    universal: { label: 'Modèle universel', kind: 'login', fields: ['username', 'email', 'password', 'phone', 'twofa'] },
    ionos: { label: 'Hébergement et domaines', kind: 'login', fields: ['accountName', 'customerNo', 'orderNo', 'email', 'password', 'domains', 'hosting', 'renewal', 'price', 'cycle', 'autoRenew', 'paymentAlias', 'twofa'] },
    wordpress: { label: 'Site WordPress', kind: 'login', fields: ['adminUrl', 'adminUser', 'email', 'password', 'host', 'domain', 'plugins', 'techNotes'] },
    apple: { label: 'Compte Apple', kind: 'login', fields: ['appleId', 'email', 'password', 'trustedPhone', 'recoveryOptions', 'devices', 'twofa'] },
    social: { label: 'Réseau social', kind: 'login', fields: ['network', 'username', 'email', 'password', 'phone', 'profileUrl', 'accountType', 'twofa'] },
    shopify: { label: 'Boutique Shopify', kind: 'login', fields: ['store', 'domain', 'email', 'username', 'password', 'adminUrl', 'subscription', 'price', 'cycle', 'renewal', 'twofa'] },
    subscription: { label: 'Abonnement', kind: 'subscription', fields: ['linkedAccount', 'price', 'cycle', 'renewal', 'autoRenew', 'paymentAlias', 'cancelUrl'] },
    google: { label: 'Compte Google', kind: 'login', fields: ['email', 'password', 'phone', 'recoveryEmail', 'twofa', 'recoveryCodes'] },
    ads: { label: 'Compte publicitaire', kind: 'login', fields: ['email', 'customerNo', 'password', 'paymentAlias', 'twofa'] },
    finance: { label: 'Banque et paiement', kind: 'login', fields: ['email', 'username', 'password', 'customerNo', 'phone', 'twofa'], warn: 'Ne note jamais ici un code PIN, un cryptogramme ni un numéro de carte complet.' },
    ai: { label: 'Outil d’intelligence artificielle', kind: 'login', fields: ['email', 'password', 'apiKey', 'subscription', 'price', 'cycle', 'renewal', 'twofa'] },
    software: { label: 'Logiciel et licence', kind: 'login', fields: ['email', 'password', 'licenseKey', 'subscription', 'price', 'cycle', 'renewal', 'twofa'] },
    admin: { label: 'Administration', kind: 'login', fields: ['customerNo', 'email', 'username', 'password', 'phone'] },
    note: { label: 'Note sécurisée', kind: 'note', fields: ['content'] },
    document: { label: 'Document confidentiel', kind: 'document', fields: [] },
    domainT: { label: 'Nom de domaine', kind: 'domain', fields: ['host', 'customerNo', 'renewal', 'price', 'cycle', 'autoRenew', 'paymentAlias'] },
    apikey: { label: 'Clé API', kind: 'login', fields: ['apiKey', 'email', 'techNotes'] }
  };

  /* Catégories (id, libellé, icône) */
  const CATS = [
    ['sites', 'Sites internet', 'globe'], ['social', 'Réseaux sociaux', 'at'], ['ecommerce', 'E-commerce', 'bag'],
    ['finance', 'Banques et finances', 'bank'], ['ai', 'Intelligence artificielle', 'spark'], ['marketing', 'Marketing', 'megaphone'],
    ['admin', 'Administration', 'stamp'], ['software', 'Logiciels', 'app'], ['fun', 'Divertissement', 'play'], ['other', 'Autres', 'dots']
  ];
  const SPACES = [
    { id: 'perso', name: 'Personnel', color: '#3563FF' },
    { id: 'stayclean', name: 'StayClean', color: '#15966A' },
    { id: 'daws', name: 'DAWS', color: '#B07A2A' },
    { id: 'autres', name: 'Autres entreprises', color: '#828690' }
  ];

  /* Services préparés. Pastille : initiales sur la couleur de la marque (dessins locaux, aucun logo chargé à distance). */
  const S = [
    ['ionos', 'IONOS', 'ionos.be', '#0B2A63', 'IO', 'sites', 'ionos', 'stayclean', ['hébergement', 'hebergement', 'hébergeur', 'domaine', 'domaines', 'serveur', 'hosting', 'mail pro']],
    ['wordpress', 'WordPress', 'wordpress.com', '#21759B', 'W', 'sites', 'wordpress', 'stayclean', ['site', 'wp', 'blog', 'admin site']],
    ['apple', 'Apple', 'account.apple.com', '#1D1D1F', 'A', 'admin', 'apple', 'perso', ['icloud', 'iphone', 'apple id', 'app store', 'identifiant apple']],
    ['google', 'Google', 'myaccount.google.com', '#4285F4', 'G', 'admin', 'google', 'perso', ['compte google', 'drive']],
    ['gmail', 'Gmail', 'mail.google.com', '#D93025', 'M', 'admin', 'google', 'perso', ['mail', 'email', 'e-mail', 'messagerie']],
    ['outlook', 'Outlook', 'outlook.live.com', '#0F6CBD', 'O', 'admin', 'universal', 'perso', ['mail', 'hotmail', 'email', 'microsoft']],
    ['facebook', 'Facebook', 'facebook.com', '#1877F2', 'f', 'social', 'social', 'perso', ['fb', 'meta', 'réseau']],
    ['instagram', 'Instagram', 'instagram.com', '#D62976', 'Ig', 'social', 'social', 'perso', ['insta', 'ig', 'réseau']],
    ['snapchat', 'Snapchat', 'snapchat.com', '#FFFC00', 'S', 'social', 'social', 'perso', ['snap', 'réseau']],
    ['tiktok', 'TikTok', 'tiktok.com', '#111111', 'Tk', 'social', 'social', 'perso', ['tik tok', 'réseau', 'vidéo']],
    ['whatsappb', 'WhatsApp Business', 'business.whatsapp.com', '#1DAA61', 'Wa', 'social', 'social', 'stayclean', ['whatsapp', 'wa', 'messagerie pro']],
    ['shopify', 'Shopify', 'admin.shopify.com', '#5E8E3E', 'Sh', 'ecommerce', 'shopify', 'autres', ['boutique', 'shop', 'e-commerce', 'store']],
    ['revolut', 'Revolut', 'app.revolut.com', '#191C1F', 'R', 'finance', 'finance', 'perso', ['banque', 'compte bancaire', 'carte']],
    ['revolutb', 'Revolut Business', 'business.revolut.com', '#0666EB', 'RB', 'finance', 'finance', 'stayclean', ['banque pro', 'banque', 'business']],
    ['paypal', 'PayPal', 'paypal.com', '#003087', 'P', 'finance', 'finance', 'perso', ['paiement']],
    ['stripe', 'Stripe', 'dashboard.stripe.com', '#635BFF', 'S', 'finance', 'finance', 'stayclean', ['paiement', 'encaissement']],
    ['chatgpt', 'ChatGPT', 'chatgpt.com', '#0D8A6A', 'AI', 'ai', 'ai', 'perso', ['openai', 'gpt', 'ia']],
    ['claude', 'Claude', 'claude.ai', '#C96442', 'C', 'ai', 'ai', 'perso', ['anthropic', 'ia']],
    ['gemini', 'Gemini', 'gemini.google.com', '#3E6FD8', 'Ge', 'ai', 'ai', 'perso', ['google ia', 'bard', 'ia']],
    ['higgsfield', 'Higgsfield', 'higgsfield.ai', '#16171B', 'Hf', 'ai', 'ai', 'perso', ['vidéo ia', 'image ia', 'ia']],
    ['canva', 'Canva', 'canva.com', '#0E9FB0', 'Ca', 'marketing', 'software', 'perso', ['design', 'visuel']],
    ['gads', 'Google Ads', 'ads.google.com', '#E8A300', 'Ad', 'marketing', 'ads', 'stayclean', ['publicité', 'publicitaire', 'pub', 'ads', 'adwords', 'campagne']],
    ['ganalytics', 'Google Analytics', 'analytics.google.com', '#E37400', 'An', 'marketing', 'google', 'stayclean', ['statistiques', 'ga4', 'analytics']],
    ['gsc', 'Google Search Console', 'search.google.com/search-console', '#3F7BE0', 'SC', 'marketing', 'google', 'stayclean', ['seo', 'référencement', 'search console']],
    ['metabiz', 'Meta Business', 'business.facebook.com', '#0866FF', 'Mb', 'marketing', 'ads', 'stayclean', ['publicité', 'publicitaire', 'pub', 'meta ads', 'facebook ads', 'business manager']],
    ['xerius', 'Xerius', 'xerius.be', '#2D5B8C', 'X', 'admin', 'admin', 'stayclean', ['cotisations', 'caisse sociale', 'indépendant']],
    ['spotify', 'Spotify', 'spotify.com', '#1DB954', 'Sp', 'fun', 'subscription', 'perso', ['musique', 'abonnement']],
    ['microsoft', 'Microsoft', 'account.microsoft.com', '#5E5E5E', 'Ms', 'software', 'software', 'perso', ['office', 'windows', '365']],
    ['amazon', 'Amazon', 'amazon.fr', '#232F3E', 'a', 'ecommerce', 'universal', 'perso', ['achats', 'prime']],
    ['adobe', 'Adobe', 'account.adobe.com', '#D61A0C', 'Ad', 'software', 'software', 'perso', ['creative cloud', 'photoshop']],
    ['lightroom', 'Lightroom', 'lightroom.adobe.com', '#1A73C7', 'Lr', 'software', 'software', 'perso', ['photo', 'retouche']]
  ].map((r) => ({ id: r[0], name: r[1], domain: r[2], color: r[3], mono: r[4], cat: r[5], tpl: r[6], space: r[7], tags: r[8] }));
  const SERVICES = Object.fromEntries(S.map((s) => [s.id, s]));

  /* Recherche : mots outils ignorés et rapprochements (tout se fait sur l'appareil) */
  const STOP = new Set(['mon', 'ma', 'mes', 'le', 'la', 'les', 'de', 'du', 'des', 'un', 'une', 'pour', 'sur', 'et', 'a', 'au', 'aux', 'l', 'd', 'en', 'compte', 'comptes', 'acces', 'accès']);
  const SYN = {
    hebergement: ['hosting', 'hebergeur', 'serveur', 'ionos', 'hostinger', 'ovh'], hebergeur: ['hebergement', 'hosting'],
    publicitaire: ['ads', 'publicite', 'pub', 'campagne'], pub: ['ads', 'publicite', 'publicitaire'], publicite: ['ads', 'publicitaire', 'pub'],
    domaine: ['domaines', 'dns', 'nom de domaine'], banque: ['finance', 'bancaire', 'revolut'], mail: ['email', 'gmail', 'outlook', 'messagerie'],
    ia: ['intelligence', 'ai', 'chatgpt', 'claude', 'gemini'], musique: ['spotify'], boutique: ['shopify', 'shop', 'e-commerce'],
    site: ['sites', 'wordpress', 'domaine'], reseau: ['social', 'instagram', 'facebook', 'tiktok', 'snapchat'], insta: ['instagram'],
    iphone: ['apple', 'icloud'], icloud: ['apple'], cotisation: ['xerius'], abonnement: ['abonnements', 'subscription']
  };
  /* « numéro client IONOS » → on montre directement le champ demandé */
  const FIELD_INTENT = [
    [/num[eé]ro\s*(de\s*)?client|n°\s*client|customer/i, 'customerNo'],
    [/num[eé]ro\s*(de\s*)?commande|commande/i, 'orderNo'],
    [/mot\s*de\s*passe|mdp|password/i, 'password'],
    [/identifiant|login|username|pseudo/i, 'username'],
    [/e-?mail|adresse mail/i, 'email'],
    [/cl[eé]\s*api|api\s*key/i, 'apiKey'],
    [/codes?\s*de\s*r[eé]cup[eé]ration|backup codes/i, 'recoveryCodes'],
    [/t[eé]l[eé]phone|num[eé]ro\s*de\s*t[eé]l/i, 'phone'],
    [/renouvellement|[eé]ch[eé]ance|expire/i, 'renewal']
  ];

  /* Liste de mots pour les phrases de passe (français courant, sans accents pour se taper partout) */
  const WORDS = Array.from(new Set(('abeille abricot acier adresse agneau aigle aiguille aimant album algue allumette amande ambre ami ampoule ananas ancre ange anneau antenne arbre arc argent armoire arome artiste asperge atelier atlas aube auberge automne avenue avion avocat bagage baguette baie balai balcon baleine ballon bambou banane banc bandeau barque bassin bateau bougie berger beurre biche bijou biscuit blason bleuet bocal boisson boite bonnet bosquet bouche bouclier boudin bouleau boussole bouton branche brebis brioche brique brise brocante brume bureau buisson cabane cactus cadeau cadre cafe cahier caille caillou calcul calme camion canal canard canne canot cape capitaine caramel carnet carotte carte cascade casque castor cave cedre cerise cerf chaise chalet chameau champ chanson chapeau charbon chariot chateau chaton chemin cheminee chene cheval chevre chiffre chocolat ciel cigale cinema cirque citron clairiere clavier clef cloche clocher clou coffre colibri colline comete compas comptoir concert conte coquille corail corbeau corde cornet costume coton couleur coupole courage couronne cousin crabe craie crayon creme crepe cristal crochet cuivre cygne dauphin delta dentelle desert diamant dinde disque domino donjon dragon drapeau dune eclair ecole ecorce ecran ecureuil edredon eglise elan email emeraude encre enigme epee epice epine equipe escalier espace etable etang etoile ete facteur falaise famille farine fauteuil fenetre fer ferme festin feuille ficelle figue filet flamme fleur fleuve flocon flute foin fontaine foret fourmi fraise framboise frene fromage fruit fumee fusee gadget galet galette gant garage gateau gazelle gazon geant gelee genou girafe glace gland globe gomme gourde graine grange grenade grenier griffe grillon grotte guepard guitare hamac hameau harpe herbe heron hibou hirondelle homard horizon horloge hotel houblon huile huitre hutte igloo ile image indigo insecte iris ivoire jade jardin jasmin jeton jonc journal joyau jungle jument kayak kiwi lac lagune laine lampe lanterne lapin laurier lavande legume lettre levure lezard licorne lierre lilas limace lime lin lion livre loup loutre lucarne lumiere lune lutin luxe lynx macaron magie maillot maison manche mangue manteau marais marbre marche marin marmotte marron masque matin medaille melon menthe meteore miel miroir moineau montagne moulin mouette mousse moustache mouton muguet mur musique myrtille nacre nappe navire neige nectar nid noisette noix nomade nuage nuit oasis ocean ocre odeur oeillet ogre oiseau olive ombre onde opale orage orange orchidee oreiller orge orme ortie otarie ouragan ours outil palais palmier panda panier papier papillon paquet parapluie parc parfum passage pastel patin paume pavot pecheur peigne pelican pelouse perle perroquet phare piano pieuvre pigeon pilote pinceau pingouin pirate piscine piste pivoine placard plage planete plateau plume poche poete poirier poisson poivre pollen pomme pont port portail potager poterie pouce poulain poulet poupee prairie prune puits pyramide quai quartz quille racine radeau radis raisin rameau rampe rapide recolte refuge regard renard requin rideau riviere robot rocher roseau rossignol roue ruban ruche ruisseau sable sabot safran saison salade sapin sardine satin sauge saule savon sceau scarabe secret seigle sel sentier serpent sifflet signal silex singe sirop soleil sommet sorbet souris statue sucre sureau tableau tambour tapis tasse taureau tempete temple terrasse theiere tigre tilleul timbre tiroir toile tomate tonneau torche tortue toucan tour train trefle tresor tribu tricot trompette tronc tulipe tunnel turquoise vague vallee vanille velours vent verger vernis verre vigne village violon voile volcan voyage wagon yacht yaourt zebre zenith zeste').split(/\s+/).filter(Boolean)));

  window.VaultData = { F, T, CATS, SPACES, SERVICES, SERVICE_LIST: S, STOP, SYN, FIELD_INTENT, WORDS, RENEW };
})();
