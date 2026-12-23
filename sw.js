var V = "stayclean-agenda-cache-v81";
/* v81 (23/12/2026) : Agenda — rappels d'appels / RDV : toucher la notification ouvre (ou ramène) l'app. */
/* v79 (18/12/2026) : MES FORMATIONS v3 — le cerveau (toutes les règles de la formation, formation/cerveau.json), les prompts reconstruits à chaque leçon (formation/moteur.js), « Vérifier ma niche », mes projets sur l'appareil, leçon en 4 onglets, colonne de navigation sur Mac. */
/* v78 (18/12/2026) : MES FORMATIONS v2 — même famille visuelle que Mon Coran : module par module, chaque leçon dans l'appli (idée clé, 30 secondes, blocs qui s'ouvrent), Essentiels, Réviser, bouton Actualiser ; contenu lu dans formation/catalogue.json et formation/lecons/ (réseau d'abord, comme le reste). */
/* v77 (18/12/2026) : MES FORMATIONS — fiches de cours vidéo par vidéo (formation.html + formation/), rangées par module et par importance ; statuts gardés sur l'appareil. */
/* v75 (18/12/2026) : VAULT — coffre-fort personnel (vault.html + vault/), chiffré sur l'appareil ; seul son code passe par ce cache, jamais ses données (texte chiffré dans IndexedDB et dans l'espace privé du compte). */
/* v74 (15/12/2026) : Mon Programme v8.2 — abdos à la fin des séances (jamais au milieu) ; le coach peut régler une séance à sa façon, pour toutes les fois suivantes. */
/* v73 (14/12/2026) : Mon Programme v8.1 — les « détails » (cou, trapèzes, avant-bras, tibias, V) seulement le samedi, à sa demande. */
/* v72 (14/12/2026) : Mon Programme v8 — 3 séances du haut + 2 de jambes, tapis incliné à chaque séance, HIIT en marche inclinée, samedi « détails » (cou, avant-bras, tibias, obliques) et course en marche / course. */
/* v71 (12/12/2026) : Mon Programme v7.1 — Progrès refait : une ligne de photos datées (départ → une photo par mois → objectif), pesées à part, trois vues ; l'image de l'ancienne case « Départ » devient une photo datée. */
/* v70 (12/12/2026) : Mon Programme v7 — un appareil resté sur l'ancienne version ne peut plus faire disparaître la séance du jour à cause d'une séance « en plus ». */
/* v69 (12/12/2026) : MON PROGRAMME v7 — points d'étape tous les 10 jours (pesée + photos privées, jamais dans ce cache ni dans le site), deux séances le même jour et sport plaisir, surcharge progressive en une touche, coach, Progrès refait ; nouveau fichier sport/photos.js. */
/* v68 (05/12/2026) : MON PROGRAMME v6 — refait de A à Z : semaine stable (jours passés figés, Jambes du lundi 30/11), échange de séances, programme en 2 salles avec supersets, abdos et obliques, nouveau design ; les dessins sont versionnés (?v=) et une seule version par dessin reste en cache. */
/* v67 (05/12/2026) : MON PROGRAMME v5.2 — lundi→samedi, dimanche repos, rattrapage le samedi, vraie 6e séance (haut du corps + footing zone 2), plus de doublon de séance dans la semaine. */
/* v59 (23/11/2026) : MON PROGRAMME v2 — le coach (tableau des 6 séances à barrer, séance guidée série par série, voix, polices embarquées). */
/* v58 (23/11/2026) : MON PROGRAMME (sport.html, « Le Camp ») remplace la carte MES CALORIES ; lien ami « sport.html?ami=1 ». */
/* v57 (12/11/2026) : section « Vidéos à publier » retirée à la demande de Mohamed. */
var CORE = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./icon-180.png"];
self.addEventListener("install", function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(V).then(function (c) { return c.addAll(CORE); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (ks) {
      return Promise.all(ks.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});
/* v53 (10/11/2026) : nouveau module admin.js (Assistant compta : relevés Revolut, pièces, TVA, Xerius, rappels).
   Réseau en priorité (toujours la dernière version en ligne), cache seulement
   en secours si hors-ligne.
   v35 (26/09/2026) :
   - on ne met en cache que les réponses valides (plus de page d'erreur 404/500 servie hors ligne) ;
   - une seule version par fichier : finance.js?v=… remplace l'ancienne au lieu de s'empiler ;
   - le repli sur index.html ne concerne que les pages, jamais un script (sinon erreur de syntaxe). */
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  var url = new URL(e.request.url);
  if (url.origin !== location.origin) return; /* API et fonts passent en direct */
  /* v51 : la page elle-même est toujours redemandée au serveur (jamais le cache du navigateur) */
  var req = e.request.mode === "navigate" ? fetch(url.href, { cache: "no-store", credentials: "same-origin" }) : fetch(e.request);
  e.respondWith(
    req.then(function (res) {
      if (res && res.ok && res.type === "basic") {
        var cp = res.clone();
        caches.open(V).then(function (c) {
          if (url.search && /\.(js|css|svg)$/.test(url.pathname)) {
            c.keys().then(function (ks) {
              ks.forEach(function (k) { var u = new URL(k.url); if (u.pathname === url.pathname && u.search !== url.search) c.delete(k); });
            });
          }
          c.put(e.request, cp);
        });
      }
      return res;
    }).catch(function () {
      return caches.match(e.request).then(function (r) {
        if (r) return r;
        if (e.request.mode === "navigate") return caches.match("./index.html");
        return new Response("", { status: 504, statusText: "Hors ligne" });
      });
    })
  );
});

/* v52 (10/11/2026) — Compta → À payer : bloc « Mes cotisations sociales » (combien, quand, où payer), budget à prévoir,
   « Réduire mes cotisations ? » calculé avec les RDV ; la TVA d'un trimestre en retard reste affichée ; TVA comptée
   seulement depuis le début de l'activité. */
/* v51 (04/11/2026) — Agenda : la page est toujours rechargée depuis le serveur (cache: no-store) pour que l'iPhone
   ait la dernière version ; l'app vérifie aussi sa version à chaque retour (APP_BUILD dans index.html). */
/* v50 (02/11/2026) — Mon Coran : apprendre les plus courtes d'abord (longueur réelle), le moins de versets d'abord ou
   l'ordre des écoles ; date prévue de chaque sourate ; lecteur audio sur deux lignes sur téléphone. Même règle
   « réseau d'abord ». */
/* v49 (02/11/2026) — Mon Coran : 16 récitateurs — Maher Al-Muaiqly et les voix les plus aimées des auditeurs
   (EveryAyah, verset par verset), ▶ pour écouter chaque voix dans les réglages ; repères mot à mot quran-align pour
   6 d'entre elles (coran/data/timing/). Même règle « réseau d'abord ». */
/* v48 (02/11/2026) — Mon Coran : dans « À apprendre », celles en cours en haut ; la récitation qui continue sur un onglet
   ne cache plus la barre du bas ; ouvrir une fiche retire le message précédent (il couvrait ses boutons). */
/* v47 (02/11/2026) — Mon Coran : « Mémoriser » redessiné pour s'y retrouver — en haut, combien de sourates connues,
   en cours, à réviser ; trois listes (À réviser avec « Récitée », Connues, À apprendre avec ✓ pour cocher) ; la fiche
   d'une sourate ; révisions espacées (le lendemain, 3 jours, 1 semaine, 2 semaines, puis chaque mois) ; conseils et
   hadiths sur une page à part. Même règle « réseau d'abord ». */
/* v46 (02/11/2026) — Mon Coran : sauvegarde sans rien installer — tant que la table qr_items n'existe pas, la progression
   suit sur tous les appareils via l'espace de fichiers privé du compte (bucket mp-files, dossier « mon-coran ») ;
   bascule automatique vers la table dès qu'elle existe. Même règle « réseau d'abord ». */
/* v45 (02/11/2026) — Mon Coran : « Mémoriser » sourate par sourate (ta sourate du moment avec un objectif en jours,
   « Je la connais » passe à la suivante, liste « Mes sourates » à cocher, réviser, conseils et hadiths sur l'ordre) ;
   la carte de l'agenda affiche la sourate en cours et son objectif. Même règle « réseau d'abord ». */
/* v44 (29/10/2026) — Mon Coran : « Ton coach » (ce que tu rates souvent, lettres confondues, aujourd'hui, évolution),
   révision ciblée, examen de mes points faibles ; fiches de révision à jour (10 ou 15 questions). Même règle « réseau d'abord ». */
/* v43 (29/10/2026) — Mon Coran : la progression suit sur tous les appareils (connexion au compte dans Mon Coran,
   fusion téléphone/Mac sans rien effacer, activation guidée de la sauvegarde) ; examens de 10 ou 15 questions,
   réponse choisie puis validée, enchaînement, plus d'oral par IA. Même règle « réseau d'abord ». */
/* v42 (28/10/2026) — Mon Coran : « Mémoriser » juz par juz et groupe par groupe (coran/data/groupes.json),
   statuts déclarés seulement, « Mes progrès » en carte des 30 juz, plus de minutes. Même règle « réseau d'abord ». */
/* v41 (28/10/2026) — Mon Coran : « Lire et écrire l'arabe » en 10 chapitres (Étudier, M'entraîner, Examens blancs,
   Fiches PDF), examens notés par l'appli avec clavier arabe et partie orale. Même règle « réseau d'abord ». */
/* v40 (27/10/2026) — Mon Coran : onglet « Lire et écrire l'arabe » (coran/arabe.js) et fiches PDF (coran/fiches/).
   Même règle « réseau d'abord » ; les fiches ne sont mises en cache qu'une fois ouvertes. */
/* v39 (27/10/2026) — Mon Coran : voix principale Al-Luhaidan avec repères par verset (coran/data/timing/),
   suivi du texte pendant la récitation, « Je la connais à 100 % ». Même règle « réseau d'abord ». */
/* v38 (27/10/2026) — Mon Coran (coran.html + coran/) : nouvelle carte de l'accueil.
   Même règle « réseau d'abord » : le texte d'une sourate reste lisible hors ligne une fois ouvert
   (ou après « Garder le texte hors ligne » dans ses réglages). L'audio n'est jamais mis en cache ici :
   il est téléchargé sourate par sourate, à la demande, dans le stockage de Mon Coran. */
/* v37 (13/10/2026) — Mes Calories (calories.html) : nouvelle carte de l'accueil.
   Rien ne change ici : la page et ses fichiers passent par la même règle « réseau d'abord ». */
/* v36 (13/10/2026) — Ma Paperasse : rappels sur le téléphone, même appli fermée.
   La fonction Supabase « mp-push » envoie au plus un rappel par jour, à l'heure choisie.
   Texte discret par défaut (« 2 choses à faire »), sans montant ni nom. */
self.addEventListener("push", function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (er) { d = { body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Ma Paperasse", {
    body: d.body || "Ouvre Ma Paperasse pour voir quoi faire.",
    icon: "icon-192.png",
    tag: d.tag || "ma-paperasse",
    data: { url: d.url || "paperasse.html" }
  }));
});
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var url = new URL((e.notification.data && e.notification.data.url) || "paperasse.html", self.registration.scope).href;
  /* Ma Paperasse déjà ouverte : on la montre. L'agenda ouvert : on le montre et c'est lui qui décide
     (il n'ouvre Ma Paperasse que si rien n'est en cours, pour ne jamais perdre un devis). */
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
    var mine = list.filter(function (c) { return c.url.indexOf(self.registration.scope) === 0; });
    var pap = mine.filter(function (c) { return c.url.indexOf("paperasse.html") !== -1; })[0];
    if (pap && "focus" in pap) return pap.focus();
    var other = mine[0];
    if (other && "focus" in other) {
      return other.focus().then(function (w) { (w || other).postMessage({ type: "mp-open" }); })
        .catch(function () { other.postMessage({ type: "mp-open" }); });
    }
    return self.clients.openWindow(url);
  }));
});

/* v81 (23/12/2026) : toucher une notification de rappel → ouvre l'app (ou la remet devant si elle est déjà ouverte). */
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var cible = (e.notification.data && e.notification.data.url) || "./";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) { if ("focus" in cs[i]) return cs[i].focus(); }
    if (self.clients.openWindow) return self.clients.openWindow(cible);
  }));
});
