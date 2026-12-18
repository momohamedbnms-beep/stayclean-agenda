/* Mes Formations (v3, 18/12/2026)
   La formation module par module ; chaque leçon s'affiche dans l'appli en 4 onglets (Comprendre, Pratiquer, Mémoriser, Prompt).
   V3 : le cerveau (toutes les règles de la formation, cherchables), les prompts reconstruits à chaque nouvelle leçon
   (prompt actuel, par mission, par leçon, nouveautés seules), « Vérifier ma niche » et mes projets.
   - Contenu : formation/catalogue.json (modules, leçons, fiches prêtes) et formation/lecons/<id>.json, lus sur le réseau
     à chaque ouverture (cache « no-cache » : toujours la dernière version, hors ligne grâce au service worker).
   - Bouton « Actualiser » + vérification au retour dans l'appli : une nouvelle fiche publiée apparaît toute seule.
   - Le cerveau : formation/cerveau.json (fabriqué par l'outil) ; les prompts : formation/moteur.js (FMMoteur).
   - Sur l'appareil seulement (localStorage « fm.state.v1 ») : statut de chaque leçon, révisions, calculateur,
     mes projets (proj), mes chiffres, mes favoris (fav) et mes réglages de prompts (pr).
   - Résumé de la carte de l'accueil : « fm.summary.v1 ». Rien n'est lu ni écrit dans l'agenda ni dans Supabase. */
(function () {
  "use strict";
  var APP = "2026-12-18f";
  var KEY = "fm.state.v1";

  var $app = document.getElementById("app");
  var $nav = document.getElementById("nav");
  var $sheet = document.getElementById("sheet");
  var $toasts = document.getElementById("toasts");

  /* ---------- État sur l'appareil ---------- */
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } }
  var S = load();
  function norm() { S.s = S.s || {}; S.cards = S.cards || {}; S.calc = S.calc || {}; S.pr = S.pr || {}; S.fav = S.fav || {}; }
  norm();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} summary(); }

  var CAT = null, LES = {}, ALL = [], BYID = {}, lastCheck = 0, busy = false, REV = { show: false };

  /* ---------- Outils ---------- */
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  /* Typographie française : pas de « : », « % », « € » ou « » » seuls en début de ligne, ni de nombre coupé (5 000). */
  function typo(s) { return s.replace(/(\d) (\d{3})(?!\d)/g, "$1\u202F$2").replace(/ ([:;!?»€%])/g, "\u202F$1").replace(/« /g, "«\u202F"); }
  function fmt(t) { return typo(esc(t)).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>"); }
  function plain(t) { return String(t || "").replace(/\*\*(.+?)\*\*/g, "$1"); }
  function plur(n, un, des) { return n + " " + (n > 1 ? des : un); }
  function today() { return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); }
  function addDays(d, n) { var p = d.split("-"), t = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n)); return t.toISOString().slice(0, 10); }
  function num(v) { var x = parseFloat(String(v).replace(/\s/g, "").replace(",", ".")); return isFinite(x) ? x : NaN; }
  function eur(x, d) { return x.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d }); }

  /* Icônes au trait, dessinées pour l'appli (24 × 24). */
  var IC = {
    back: '<path d="M15 18l-6-6 6-6"/>', chev: '<path d="M9 6l6 6-6 6"/>', down: '<path d="M6 9l6 6 6-6"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/>', rotate: '<path d="M4 12a8 8 0 1 0 2.34-5.66"/><path d="M4 4v5h5"/>',
    more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    cap: '<path d="M2.5 9.5L12 5l9.5 4.5L12 14z"/><path d="M6.5 11.6V16c0 1.4 2.5 3 5.5 3s5.5-1.6 5.5-3v-4.4"/><path d="M21.5 9.5V15"/>',
    play: '<circle cx="12" cy="12" r="9"/><path d="M10.2 8.6v6.8l5.4-3.4z"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3 2"/>',
    bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.1V16h5v-.1c0-.8.4-1.6 1.1-2.1A6 6 0 0 0 12 3z"/>',
    spark: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
    star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
    cards: '<rect x="3" y="7" width="13" height="13" rx="2.5"/><path d="M8 4h10.5A2.5 2.5 0 0 1 21 6.5V17"/>',
    hash: '<path d="M5 20v-7M12 20V4M19 20v-11"/>', table: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 10h18M10 10v10"/>',
    scale: '<path d="M12 4v16M8 20h8M5 7.5h14"/><path d="M5 7.5l-2.5 5a2.5 2.5 0 0 0 5 0zM19 7.5l-2.5 5a2.5 2.5 0 0 0 5 0z"/>',
    list: '<path d="M10 6h10M10 12h10M10 18h10M4 6h1M4 12h1M4 18h1"/>', swap: '<path d="M7 7h13M16 3l4 4-4 4"/><path d="M17 17H4M8 13l-4 4 4 4"/>',
    alert: '<path d="M12 4L2.8 19.5h18.4z"/><path d="M12 10v4M12 16.8v.2"/>',
    calc: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7h7M8.5 11h.01M12 11h.01M15.5 11h.01M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01M8.5 18h.01M12 18h3.5"/>',
    link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/>',
    book: '<path d="M3 5.5c2.6-1.1 5.6-.9 9 1.2v13c-3.4-2.1-6.4-2.3-9-1.2z"/><path d="M21 5.5c-2.6-1.1-5.6-.9-9 1.2v13c3.4-2.1 6.4-2.3 9-1.2z"/>',
    lamp: '<path d="M8 3h8l3.5 8h-15z"/><path d="M12 11v7M8 21h8"/>',
    quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .9-1 1.6v.4"/><path d="M12 16.8v.2"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    ext: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M19 14v4.5A1.5 1.5 0 0 1 17.5 20h-12A1.5 1.5 0 0 1 4 18.5v-12A1.5 1.5 0 0 1 5.5 5H10"/>',
    print: '<path d="M7 9V3.5h10V9"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v6.5H7z"/>',
    share: '<path d="M12 15V3.5M8 7.5l4-4 4 4"/><path d="M5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12"/>',
    md: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M6.5 15V9l2.5 3 2.5-3v6M16 9v6M14 13l2 2 2-2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.8v.2"/>',
    /* modules */
    compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    shield: '<path d="M12 3l7.5 3v5.5c0 4.6-3.1 8-7.5 9.5-4.4-1.5-7.5-4.9-7.5-9.5V6z"/><path d="M9 12l2 2 4-4"/>',
    bag: '<path d="M5.5 8h13l-1 12.5h-11z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
    sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    tag: '<path d="M3.5 12.5V4.5a1 1 0 0 1 1-1h8l8.5 8.5-9 9z"/><circle cx="8.5" cy="8.5" r="1.5"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    cart: '<path d="M3 4h2.2l2.2 11a2 2 0 0 0 2 1.6h7.5a2 2 0 0 0 1.9-1.4L21 8H6"/><circle cx="10" cy="20" r="1.2"/><circle cx="17" cy="20" r="1.2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.8-3.8"/>', trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 7l8.5 6 8.5-6"/>',
    megaphone: '<path d="M4 10v4h3l7 4.5v-13L7 10z"/><path d="M17.5 9a4 4 0 0 1 0 6"/>',
    percent: '<path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    headset: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    /* v3 */
    brain: '<path d="M9.5 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5.2A3 3 0 0 0 6 17a3 3 0 0 0 5.9.7V6.4A2.5 2.5 0 0 0 9.5 4z"/><path d="M14.5 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5.2A3 3 0 0 1 18 17a3 3 0 0 1-5.9.7V6.4A2.5 2.5 0 0 1 14.5 4z"/>',
    bolt: '<path d="M13 3L5 13.5h6L10 21l9-11.5h-6.5z"/>',
    box: '<path d="M12 3l8 4.2v9.6L12 21l-8-4.2V7.2z"/><path d="M4 7.2l8 4.3 8-4.3M12 11.5V21"/>',
    store: '<path d="M4 9.5V19a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V9.5"/><path d="M3 9.5L5 4h14l2 5.5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/><path d="M10 20v-5h4v5"/>'
  };
  function ic(n, cls) { return '<svg class="i' + (cls ? " " + cls : "") + '" viewBox="0 0 24 24" aria-hidden="true">' + (IC[n] || IC.grid) + "</svg>"; }

  /* ---------- Statuts ---------- */
  var ST = {
    todo: { l: "À étudier", d: "Pas encore étudiée de près" },
    learn: { l: "En cours", d: "Je l'étudie" },
    practice: { l: "À pratiquer", d: "Comprise, reste à l'appliquer" },
    done: { l: "Maîtrisée", d: "Je sais le faire" },
    review: { l: "À réviser", d: "À revoir bientôt" }
  };
  var ST_ORDER = ["todo", "learn", "practice", "done", "review"];
  function stOf(id) { return ST[S.s[id]] ? S.s[id] : "todo"; }
  function stIcon(id, hasFiche) {
    var s = stOf(id), inner = s === "done" ? ic("check", "xs") : s === "review" ? ic("rotate", "xs") : s === "practice" ? ic("bulb", "xs") : "";
    return '<span class="sti sti--' + s + (hasFiche ? " sti--fiche" : "") + '" aria-hidden="true">' + inner + "</span>";
  }
  function setStatus(id, s) {
    if (s === "todo") delete S.s[id]; else S.s[id] = s;
    save();
  }

  /* ---------- Données ---------- */
  function fetchJSON(url) {
    return fetch(url, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
  }
  function index() {
    ALL = []; BYID = {};
    CAT.modules.forEach(function (m) { m.l.forEach(function (l, i) { l.m = m; l.i = i + 1; ALL.push(l); BYID[l.id] = l; }); });
  }
  function loadCat() { return fetchJSON("formation/catalogue.json").then(function (c) { CAT = c; index(); summary(); return c; }); }
  function getLesson(id) {
    if (LES[id]) return Promise.resolve(LES[id]);
    return fetchJSON("formation/lecons/" + id + ".json").then(function (j) { LES[id] = j; return j; });
  }
  function fiches() { return CAT ? Object.keys(CAT.fiches) : []; }
  function fiche(id) { return CAT && CAT.fiches[id] || null; }
  function versionCheck() {
    if (CAT && CAT.app && CAT.app !== APP) {
      var k = "fm.reload." + CAT.app;
      try { if (!sessionStorage.getItem(k)) { sessionStorage.setItem(k, "1"); location.reload(); return true; } } catch (e) {}
    }
    return false;
  }
  function summary() {
    if (!CAT) return;
    var f = fiches(), nd = f.filter(function (id) { return stOf(id) === "done"; }).length;
    try { localStorage.setItem("fm.summary.v1", JSON.stringify({ at: Date.now(), fiches: f.length, maitrise: nd, total: ALL.length, last: S.last || "", regles: BR ? BR.regles.length : 0, v: BR ? BR.v : 0 })); } catch (e) {}
  }

  /* ---------- Navigation ---------- */
  function parse() {
    var h = location.hash.replace(/^#\/?/, ""), m;
    if ((m = /^m\/(\d+)$/.exec(h))) return { v: "mod", n: +m[1] };
    if ((m = /^l\/(M\d{2}-L\d{2})$/.exec(h))) return { v: "les", id: m[1] };
    if ((m = /^projet\/([\w-]+)$/.exec(h))) return { v: "projet", id: m[1] };
    if (h === "essentiels") return { v: "ess" };
    if (h === "reviser") return { v: "rev" };
    if (h === "cerveau" || h === "prompts" || h === "seuils" || h === "verifier") return { v: h };
    return { v: "home" };
  }
  var TAB_DE = { home: "", ess: "", mod: "", les: "", cerveau: "cerveau", seuils: "cerveau", verifier: "cerveau", prompts: "prompts", projet: "prompts", rev: "reviser" };
  var RACINE = { home: 1, ess: 1, cerveau: 1, prompts: 1, rev: 1 };
  function go(h) { closeSheet(); history.pushState({ fm: 1 }, "", "#/" + h); render(true); }
  function tab(h) { closeSheet(); history.replaceState(history.state, "", "#/" + h); render(true); }
  function back() {
    var r = parse();
    if (RACINE[r.v]) { location.href = "./"; return; }
    if (history.state && history.state.fm) { history.back(); return; }
    var l = r.v === "les" && BYID[r.id];
    history.replaceState(null, "", l ? "#/m/" + l.m.n : r.v === "mod" ? "#/" : r.v === "projet" ? "#/prompts" : "#/cerveau");
    render(true);
  }
  window.addEventListener("popstate", function () { closeSheet(); render(true); });

  /* ---------- Morceaux d'écran ---------- */
  function top(mid, end) {
    return '<header class="top"><button class="ib" data-act="back" aria-label="Retour">' + ic("back") + '</button><div class="top__mid">' + (mid || "") + '</div><div class="top__end">' + (end || "") + "</div></header>";
  }
  var BRAND = '<span class="brand">' + ic("cap", "sm") + "Mes Formations</span>";
  var REFRESH = '<button class="ib" data-act="refresh" aria-label="Actualiser">' + ic("refresh") + "</button>";
  function modLabel(m) { return m.n ? "Module " + m.n : "Pour commencer"; }
  function counts(list) {
    var nf = 0, nd = 0;
    list.forEach(function (l) { if (fiche(l.id)) { nf++; if (stOf(l.id) === "done") nd++; } });
    return { nf: nf, nd: nd, n: list.length };
  }
  function bar(c) { return '<span class="mbar" data-a="' + (c.nd / c.n) + '" data-b="' + ((c.nf - c.nd) / c.n) + '"><i></i><i></i></span>'; }

  function mRow(m) {
    var c = counts(m.l);
    return '<li><button class="row" data-act="mod" data-n="' + m.n + '"><span class="mic mic--p' + m.p + '">' + ic(m.icon) + '</span><span class="row__main">' +
      '<span class="row__k">' + modLabel(m) + (m.p === 3 ? " · <em>Essentiel</em>" : "") + "</span>" +
      '<span class="row__t">' + esc(m.court) + "</span>" +
      (c.nf ? bar(c) + '<span class="row__s">' + plur(c.nf, "fiche prête", "fiches prêtes") + " sur " + c.n + "</span>" : '<span class="row__s">' + plur(c.n, "leçon", "leçons") + "</span>") +
      "</span>" + ic("chev", "sm") + "</button></li>";
  }
  function lRow(l, withMod) {
    var f = fiche(l.id);
    var k = (withMod ? esc(l.m.court) + " · " : "") + "Leçon " + l.i + (l.vu ? " · vue" : "");
    return '<li><button class="row' + (f ? "" : " lrow--off") + '" data-act="' + (f ? "les" : "nofiche") + '" data-id="' + l.id + '">' + stIcon(l.id, !!f) +
      '<span class="row__main"><span class="row__k">' + k + '</span><span class="row__t">' + esc(f ? f.titre : l.t) + "</span>" +
      (f ? '<span class="row__s">' + esc(l.t) + "</span>" : "") + "</span>" + (f ? ic("chev", "sm") : "") + "</button></li>";
  }
  function nextFiche(fromId) {
    var i = fromId ? ALL.indexOf(BYID[fromId]) : -1;
    for (var k = i + 1; k < ALL.length; k++) if (fiche(ALL[k].id)) return ALL[k];
    return null;
  }

  /* ---------- Accueil ---------- */
  function segForm(cur) {
    return '<div class="seg" role="group" aria-label="Affichage">' + [["", "Modules"], ["essentiels", "Essentiels"]].map(function (o) { return '<button class="seg__b' + (o[0] === cur ? " is-on" : "") + '" data-act="tab" data-h="' + o[0] + '" aria-pressed="' + (o[0] === cur) + '">' + o[1] + "</button>"; }).join("") + "</div>";
  }
  function vHome() {
    var F = CAT.formation, f = fiches(), nd = f.filter(function (id) { return stOf(id) === "done"; }).length;
    var h = top(BRAND, REFRESH);
    h += '<section class="hero"><div><p class="hero__k">Ma formation</p><h1 class="hero__t">' + esc(F.t) + '</h1><p class="hero__n">' + esc(F.by) + '</p></div><div class="hero__art" aria-hidden="true">' + ic("cap", "xl") + "</div></section>";
    h += '<section class="stats" aria-label="Où j\'en suis">' +
      '<div class="stat"><b>' + f.length + '</b><span><i class="dot dot--brand"></i>' + (f.length > 1 ? "fiches" : "fiche") + "</span></div>" +
      '<div class="stat"><b>' + nd + '</b><span><i class="dot dot--ok"></i>' + (nd > 1 ? "maîtrisées" : "maîtrisée") + "</span></div>" +
      '<div class="stat"><b>' + (F.vus || 0) + '</b><span><i class="dot dot--rose"></i>vues / ' + F.total + "</span></div></section>";
    h += bandeauPrompt();
    var r = resume();
    if (r) h += r;
    h += segForm("") + '<ul class="list">' + CAT.modules.map(mRow).join("") + "</ul>";
    h += '<p class="fine center">« Essentiel » : le classement de Claude pour Lampe et Maison.</p>';
    return h;
  }
  function resume() {
    var l = S.last && BYID[S.last], k = "Reprendre";
    if (!l || !fiche(l.id) || stOf(l.id) === "done") {
      l = null;
      for (var i = 0; i < ALL.length; i++) if (fiche(ALL[i].id) && stOf(ALL[i].id) !== "done") { l = ALL[i]; break; }
      k = "À étudier";
    }
    if (!l) return "";
    return '<button class="resume" data-act="les" data-id="' + l.id + '"><span class="resume__k">' + ic("play", "sm") + k + " · " + modLabel(l.m) + " · Leçon " + l.i + '</span><span class="resume__t">' + esc(fiche(l.id).titre) + "</span>" + ic("chev") + "</button>";
  }

  /* ---------- Module ---------- */
  function vModule(n) {
    var m = null;
    CAT.modules.forEach(function (x) { if (x.n === n) m = x; });
    if (!m) return vHome();
    var c = counts(m.l);
    var h = top('<span class="top__t">' + modLabel(m) + "</span>");
    h += '<header class="phead"><span class="mic mic--lg mic--p' + m.p + '">' + ic(m.icon) + '</span><h1 class="ptitle">' + esc(m.court) + "</h1>" +
      (m.p === 3 ? '<span class="chip chip--p3">' + ic("star", "xs") + "Essentiel pour Lampe et Maison</span>" : m.p === 2 ? '<span class="chip chip--p2">Important</span>' : '<span class="chip">Bonus</span>') +
      '<p class="why">' + esc(m.why) + "</p></header>";
    h += '<section class="prog"><div class="prog__l"><span><b>' + c.nf + "</b> " + (c.nf > 1 ? "fiches prêtes" : "fiche prête") + " · <b>" + c.nd + "</b> " + (c.nd > 1 ? "maîtrisées" : "maîtrisée") + "</span><span>" + plur(c.n, "leçon", "leçons") + "</span></div>" + bar(c) + "</section>";
    var ready = m.l.filter(function (l) { return fiche(l.id); }), rest = m.l.filter(function (l) { return !fiche(l.id); });
    if (ready.length) {
      h += '<section class="brief"><h2 class="card__h">' + ic("bulb", "sm") + "Ce module en bref</h2><ul>" + ready.map(function (l) {
        return '<li><button class="brief__r" data-act="les" data-id="' + l.id + '"><span class="brief__n">' + l.i + '</span><span class="brief__t">' + fmt(fiche(l.id).idee) + "</span>" + ic("chev", "sm") + "</button></li>";
      }).join("") + "</ul></section>";
      h += '<h2 class="sec">Fiches prêtes</h2><ul class="list">' + ready.map(function (l) { return lRow(l, false); }).join("") + "</ul>";
      if (rest.length) h += '<details class="fold fold--plain"><summary>' + ic("list", "sm") + '<span class="fold__t">Les autres leçons</span><span class="fold__n">' + rest.length + "</span>" + ic("down", "fold__chev") + '</summary><div class="fold__b"><ul class="list">' + rest.map(function (l) { return lRow(l, false); }).join("") + "</ul></div></details>";
    } else {
      h += '<div class="hint">' + ic("info", "sm") + "<span>Pas encore de fiche dans ce module. Colle la page d'une de ses vidéos dans Claude : la fiche arrive ici toute seule.</span></div>";
      h += '<ul class="list">' + m.l.map(function (l) { return lRow(l, false); }).join("") + "</ul>";
    }
    return h;
  }

  /* ---------- Essentiels ---------- */
  function vEss() {
    var h = top(BRAND, REFRESH);
    h += '<header class="phead"><h1 class="screen-title">Les essentiels</h1><p class="sub">Ce qui compte le plus pour Lampe et Maison, dans l\'ordre de la formation.</p></header>' + segForm("essentiels");
    function groups(p) {
      var out = "";
      CAT.modules.forEach(function (m) {
        var ls = m.l.filter(function (l) { return l.p === p; });
        if (ls.length) out += '<h2 class="sec">' + modLabel(m) + " · " + esc(m.court) + '</h2><ul class="list">' + ls.map(function (l) { return lRow(l, false); }).join("") + "</ul>";
      });
      return out;
    }
    var n2 = ALL.filter(function (l) { return l.p === 2; }).length;
    h += groups(3);
    h += '<details class="fold fold--plain"><summary>' + ic("star", "sm") + '<span class="fold__t">Importantes ensuite</span><span class="fold__n">' + n2 + "</span>" + ic("down", "fold__chev") + '</summary><div class="fold__b folds">' + groups(2) + "</div></details>";
    return h;
  }

  /* ---------- Réviser (cartes) ---------- */
  var BOX = [1, 3, 7, 14, 30];
  function deck() {
    var cards = [];
    fiches().forEach(function (id) {
      var j = LES[id];
      if (!j) return;
      j.blocs.forEach(function (b) { if (b.k === "quiz") b.items.forEach(function (q, i) { cards.push({ cid: id + "#" + i, id: id, q: q.q, r: q.r }); }); });
    });
    return cards;
  }
  function dueCards() {
    var t = today();
    return deck().filter(function (c) { var x = S.cards[c.cid]; return !x || x.d <= t; })
      .sort(function (a, b) { var xa = S.cards[a.cid], xb = S.cards[b.cid]; return (xa ? xa.b + 1 : 0) - (xb ? xb.b + 1 : 0); });
  }
  function vRev() {
    var h = top(BRAND);
    h += '<header class="phead"><h1 class="screen-title">Réviser</h1><p class="sub">Les questions de tes fiches, au bon moment : celles que tu sais reviennent de moins en moins souvent.</p></header>';
    var all = deck(), due = dueCards(), known = all.filter(function (c) { var x = S.cards[c.cid]; return x && x.b >= 3; }).length;
    if (!all.length) return h + '<div class="empty">' + ic("cards", "xl") + "<h2>Pas encore de questions</h2><p>Elles arrivent avec tes fiches.</p></div>";
    h += '<div class="deckbar"><span><b>' + due.length + "</b> " + (due.length > 1 ? "cartes" : "carte") + " pour aujourd'hui</span><span>" + known + " / " + all.length + " bien sues</span></div>";
    if (!due.length) return h + '<div class="empty">' + ic("check", "xl") + "<h2>C'est tout pour aujourd'hui</h2><p>Reviens demain : les prochaines cartes seront prêtes.</p></div>";
    var c = due[0], l = BYID[c.id];
    h += '<div class="deck"><article class="flash"><p class="flash__k">' + esc(fiche(c.id).titre) + " · " + modLabel(l.m) + '</p><p class="flash__q">' + fmt(c.q) + "</p>" +
      (REV.show ? '<p class="flash__r">' + fmt(c.r) + '</p><div class="flash__acts"><button class="btn btn--ko" data-act="rev-ko" data-c="' + esc(c.cid) + '">' + ic("rotate", "sm") + "À revoir</button><button class=\"btn btn--ok\" data-act=\"rev-ok\" data-c=\"" + esc(c.cid) + '">' + ic("check", "sm") + "Je savais</button></div>"
        : '<div class="flash__acts"><button class="btn btn--primary" data-act="rev-show" data-c="' + esc(c.cid) + '">Voir la réponse</button><button class="btn btn--soft" data-act="les" data-id="' + c.id + '">Ouvrir la fiche</button></div>') +
      "</article></div>";
    return h;
  }

  /* ---------- Leçon ---------- */
  var BL = {
    chiffres: ["Les chiffres", "hash"], tableau: ["En un tableau", "table"], pluscons: ["Les + et les −", "scale"], etapes: ["Comment faire", "list"],
    versus: ["Débutant ou pro", "swap"], pieges: ["Les pièges", "alert"], calcul: ["Calculateur de marge", "calc"], outils: ["Outils et liens", "link"],
    copier: ["À copier", "copy"], mots: ["Les mots", "book"], lm: ["Pour Lampe et Maison", "lamp"], quiz: ["Me tester", "quiz"], verifier: ["À vérifier", "eye"]
  };
  function mk(it) { return it && it.c ? '<span class="mk" title="Ajout de Claude">' + ic("spark", "xs") + "</span>" : ""; }
  function fold(b, inner, n, open) {
    var d = BL[b.k];
    return '<details class="fold fold--' + b.k + '"' + (open ? " open" : "") + '><summary><span class="fold__ic">' + ic(d[1]) + '</span><span class="fold__t">' + fmt(b.titre || d[0]) + "</span>" + (n ? '<span class="fold__n">' + n + "</span>" : "") + ic("down", "fold__chev") + '</summary><div class="fold__b">' + inner + "</div></details>";
  }
  var cpN = 0;
  function block(b) {
    var it = b.items || [];
    switch (b.k) {
      case "chiffres":
        return fold(b, '<div class="tiles">' + it.map(function (x) { return '<div class="tile"><b>' + fmt(x.v) + "</b><span>" + fmt(x.l) + mk(x) + "</span>" + (x.n ? "<small>" + fmt(x.n) + "</small>" : "") + "</div>"; }).join("") + "</div>", it.length);
      case "tableau":
        return fold(b, '<div class="tbl"><table><thead><tr>' + b.cols.map(function (c, i) { return i ? '<th scope="col">' + esc(c) + "</th>" : '<th scope="col"><span class="sr-only">Critère</span></th>'; }).join("") + "</tr></thead><tbody>" +
          b.rows.map(function (r) { return "<tr>" + r.map(function (c, i) { return i ? "<td>" + fmt(c) + "</td>" : '<th scope="row">' + fmt(c) + "</th>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>", b.rows.length);
      case "pluscons":
        return fold(b, '<p class="pc__h">Avantages</p><ul class="pc pc--plus">' + (b.plus || []).map(function (t) { return "<li>" + ic("plus", "sm") + "<span>" + fmt(t) + "</span></li>"; }).join("") + "</ul>" +
          '<p class="pc__h">Inconvénients</p><ul class="pc pc--moins">' + (b.moins || []).map(function (t) { return "<li>" + ic("minus", "sm") + "<span>" + fmt(t) + "</span></li>"; }).join("") + "</ul>", (b.plus || []).length + (b.moins || []).length);
      case "etapes":
        return fold(b, '<ol class="steps">' + it.map(function (x, i) { return '<li><span class="steps__n">' + (i + 1) + '</span><div><p class="steps__t">' + fmt(x.t) + mk(x) + "</p>" + (x.d ? '<p class="steps__d">' + fmt(x.d) + "</p>" : "") + "</div></li>"; }).join("") + "</ol>", it.length);
      case "versus":
        return fold(b, '<div class="vs__lbl"><span>Débutant</span><span>Pro</span></div><ul class="vs">' + it.map(function (p) { return '<li><p class="vs__no">' + ic("x", "sm") + "<span>" + fmt(p[0]) + '</span></p><p class="vs__yes">' + ic("check", "sm") + "<span>" + fmt(p[1]) + "</span></p></li>"; }).join("") + "</ul>", it.length);
      case "pieges":
        return fold(b, '<ul class="warns">' + it.map(function (x) { return "<li>" + ic("alert", "sm") + '<div><p class="warns__t">' + fmt(x.t) + mk(x) + "</p>" + (x.d ? '<p class="warns__d">' + fmt(x.d) + "</p>" : "") + "</div></li>"; }).join("") + "</ul>", it.length);
      case "calcul":
        return fold(b, calcHTML(), 0);
      case "outils":
        return fold(b, '<ul class="tools">' + it.map(function (x) {
          var u = /^https:\/\//.test(x.u || "") ? x.u : "";
          var inner = '<span class="tool__main"><span class="tool__n">' + esc(x.n) + '</span><span class="tool__d">' + fmt(x.d) + "</span>" + (x.info ? '<span class="tool__i">' + fmt(x.info) + "</span>" : "") + "</span>";
          return "<li>" + (u ? '<a class="tool" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + inner + ic("ext", "sm") + "</a>" : '<div class="tool">' + inner + "</div>") + "</li>";
        }).join("") + "</ul>", it.length);
      case "copier":
        cpN++;
        return fold(b, '<pre class="copy" id="cp' + cpN + '">' + esc(b.texte) + '</pre><button class="btn btn--soft btn--sm" data-act="copy" data-for="cp' + cpN + '">' + ic("copy", "sm") + "Copier</button>", 0);
      case "mots":
        return fold(b, '<dl class="words">' + it.map(function (x) { return "<div><dt>" + esc(x.m) + "</dt><dd>" + fmt(x.d) + mk(x) + "</dd></div>"; }).join("") + "</dl>", it.length);
      case "lm":
        return fold(b, '<ul class="lm">' + it.map(function (t) { return "<li>" + ic("lamp", "sm") + "<span>" + fmt(t) + "</span></li>"; }).join("") + '</ul><p class="fine">' + ic("spark", "xs") + " Appliqué à ta boutique par Claude.</p>", it.length);
      case "quiz":
        return fold(b, it.map(function (q) { return '<details class="qa"><summary><span>' + fmt(q.q) + '</span><span class="qa__see">Voir</span></summary><p>' + fmt(q.r) + "</p></details>"; }).join("") + '<p class="fine">Ces questions reviennent aussi dans l\'onglet Réviser.</p>', it.length);
      case "verifier":
        return fold(b, '<ul class="ver">' + it.map(function (t) { return "<li>" + ic("eye", "sm") + "<span>" + fmt(t) + "</span></li>"; }).join("") + "</ul>", it.length);
    }
    return "";
  }
  function vLesson(j) {
    var l = BYID[j.id], f = fiche(j.id) || {}, st = stOf(j.id), nx = nextFiche(j.id);
    cpN = 0;
    var par = { c: "", p: "", m: "" };
    j.blocs.forEach(function (b) { par[TABOF[b.k] || "c"] += block(b); });
    var regles = BR ? BR.regles.filter(function (r) { return r.l === j.id; }) : [];
    var tabs = LTABS.filter(function (t) { return t[0] === "c" || (t[0] === "x" ? regles.length : par[t[0]]); });
    var cur = UI.lt[j.id] || "c";
    if (!tabs.some(function (t) { return t[0] === cur; })) cur = "c";
    function pan(k, inner) { return '<section class="lpan" data-pan="' + k + '"' + (k === cur ? "" : " hidden") + ">" + inner + "</section>"; }
    var h = top('<span class="top__t">' + modLabel(l.m) + " · Leçon " + l.i + "</span>", '<button class="ib" data-act="menu" data-id="' + j.id + '" aria-label="Exporter : PDF, Markdown">' + ic("more") + "</button>");
    h += '<p class="print-head">' + esc(CAT.formation.t) + " · " + modLabel(l.m) + " · Leçon " + l.i + " · « " + esc(j.video) + " »</p>";
    h += '<header class="lhead"><p class="lhead__k">' + esc(l.m.court) + '</p><h1 class="ptitle">' + fmt(j.titre) + "</h1>" +
      '<div class="lmeta"><span>' + ic("play", "sm") + esc(j.duree) + " de vidéo</span><span>" + ic("clock", "sm") + (f.min || 3) + " min de lecture</span></div>" +
      '<button class="stpill" data-act="status" data-id="' + j.id + '" aria-label="Changer le statut">' + stIcon(j.id, true) + esc(ST[st].l) + ic("down", "sm") + "</button></header>";
    h += '<div class="ltabs" role="tablist">' + tabs.map(function (t) { return '<button class="ltab' + (t[0] === cur ? " is-on" : "") + '" role="tab" aria-selected="' + (t[0] === cur) + '" data-act="ltab" data-id="' + j.id + '" data-t="' + t[0] + '">' + ic(t[2], "sm") + "<span>" + t[1] + "</span></button>"; }).join("") + "</div>";
    h += pan("c", '<section class="idea"><p class="idea__k">' + ic("bulb", "sm") + "L'idée clé</p><p class=\"idea__t\">" + fmt(j.idee) + "</p></section>" +
      '<section class="bref" aria-label="En 30 secondes"><h2 class="card__h">En 30 secondes</h2><ul>' + j.bref.map(function (b) { return '<li><span class="bref__e" aria-hidden="true">' + esc(b[0]) + "</span><span>" + fmt(b[1]) + "</span></li>"; }).join("") + "</ul></section>" +
      (par.c ? '<div class="folds">' + par.c + "</div>" : ""));
    if (par.p) h += pan("p", '<div class="folds">' + par.p + "</div>");
    if (par.m) h += pan("m", '<div class="folds">' + par.m + "</div>");
    if (regles.length) h += pan("x", panPrompt(j, regles));
    h += '<div class="acts">' + (st === "done" ? '<p class="done-note">' + ic("check") + "Leçon maîtrisée</p>" : '<button class="btn btn--primary btn--xl" data-act="setst" data-id="' + j.id + '" data-s="done">' + ic("check") + "J'ai compris : maîtrisée</button>") +
      (nx ? '<button class="btn btn--soft btn--xl" data-act="les" data-id="' + nx.id + '">Fiche suivante' + ic("chev", "sm") + "</button>" : "") + "</div>";
    h += '<p class="foot">' + ic("spark", "xs") + "<span>= ajout de Claude ; le reste vient de la vidéo de Yass.</span></p>";
    return h;
  }

  /* ---------- Calculateur de marge (valeurs gardées sur l'appareil) ---------- */
  function calcHTML() {
    var c = S.calc, pa = c.pa != null ? c.pa : "48", pv = c.pv != null ? c.pv : "129", tv = c.tv || 0;
    return '<div class="calc" data-calc><div class="calc__in">' +
      '<label class="field"><span>Prix d\'achat livré</span><span class="field__w"><input type="text" inputmode="decimal" autocomplete="off" data-c="pa" value="' + esc(pa) + '" aria-label="Prix d\'achat livré en euros"><em>€</em></span></label>' +
      '<label class="field"><span>Prix de vente</span><span class="field__w"><input type="text" inputmode="decimal" autocomplete="off" data-c="pv" value="' + esc(pv) + '" aria-label="Prix de vente en euros"><em>€</em></span></label></div>' +
      '<div class="seg" role="group" aria-label="TVA retirée du prix">' + [[0, "Sans TVA"], [20, "TVA 20 %"], [21, "TVA 21 %"]].map(function (t) { return '<button class="seg__b' + (tv === t[0] ? " is-on" : "") + '" data-act="tva" data-v="' + t[0] + '" aria-pressed="' + (tv === t[0]) + '">' + t[1] + "</button>"; }).join("") + "</div>" +
      '<div class="calc__out"><div><b data-o="mg">—</b><span>marge</span></div><div><b data-o="cf">—</b><span>coefficient</span></div><div><b data-o="pm">—</b><span>prix minimum</span></div></div>' +
      '<p class="verdict" data-o="vd"></p><p class="fine">« Prix minimum » : pour garder 60 % de marge. Avec la TVA, la marge se calcule hors taxes.</p></div>';
  }
  function calcRun(root) {
    var q = function (s) { return root.querySelector(s); };
    var pa = num(q('[data-c="pa"]').value), pv = num(q('[data-c="pv"]').value), tv = S.calc.tv || 0;
    var mg = q('[data-o="mg"]'), cf = q('[data-o="cf"]'), pm = q('[data-o="pm"]'), vd = q('[data-o="vd"]');
    if (!(pa > 0) || !(pv > 0)) { mg.textContent = cf.textContent = pm.textContent = "—"; vd.textContent = ""; vd.className = "verdict"; return; }
    var ht = pv / (1 + tv / 100), m = (ht - pa) / ht * 100;
    mg.textContent = eur(m, 1) + " %";
    cf.textContent = "×" + eur(ht / pa, 2);
    pm.textContent = eur(pa * 2.5 * (1 + tv / 100), 2) + " €";
    var ok = m >= 60, mid = !ok && m >= 55;
    vd.className = "verdict " + (ok ? "verdict--ok" : mid ? "verdict--mid" : "verdict--ko");
    vd.textContent = ok ? "Passe la règle des 60 %" : mid ? "Limite : un peu sous 60 %" : "Ne passe pas : marge trop faible";
  }

  /* ---------- Rendu ---------- */
  var TABS = [["", "Formation", "cap"], ["cerveau", "Cerveau", "brain"], ["prompts", "Prompts", "bolt"], ["reviser", "Réviser", "cards"]];
  function navHTML(active) {
    var due = 0, p = null;
    try { due = dueCards().length; } catch (e) {}
    try { p = actif(); } catch (e) {}
    return '<div class="nav__brand">' + BRAND + '</div><div class="nav__bar">' + TABS.map(function (t) {
      return '<button class="nav__tab' + (active === t[0] ? " is-active" : "") + '" data-act="tab" data-h="' + t[0] + '"' + (active === t[0] ? ' aria-current="page"' : "") + ">" + ic(t[2]) + "<span>" + t[1] + "</span>" +
        (t[0] === "reviser" && due ? '<span class="nav__badge">' + due + "</span>" : "") + "</button>";
    }).join("") + '</div><div class="nav__foot"><button class="nav__proj" data-act="projets">' + ic("store", "sm") + "<span>" + (p ? esc(p.nom || "Sans nom") : "Tout projet") + '</span></button><a class="nav__home" href="./">' + ic("back", "sm") + "StayClean Agenda</a></div>";
  }
  /* La barre est toujours là sur Mac (colonne de gauche) ; sur iPhone elle se cache dans une leçon ou un sous-écran (off). */
  function setNav(active, off) {
    $nav.innerHTML = navHTML(active); $nav.hidden = false;
    document.body.classList.add("has-nav"); document.body.classList.toggle("nav-off", !!off);
  }
  function after(root) {
    root = root || $app;
    [].forEach.call(root.querySelectorAll(".mbar"), function (b) {
      b.children[0].style.width = Math.max(0, Math.min(1, +b.dataset.a)) * 100 + "%";
      b.children[1].style.width = Math.max(0, Math.min(1, +b.dataset.b)) * 100 + "%";
    });
    [].forEach.call(root.querySelectorAll("[data-calc]"), calcRun);
  }
  function show(html, scrollTop) { $app.innerHTML = html; after(); if (scrollTop) window.scrollTo(0, 0); }
  var LOADING = '<div class="loading"><span class="spin"></span>Chargement…</div>';
  function render(scrollTop) {
    if (!CAT) return;
    var r = parse(), on = TAB_DE[r.v] || "";
    if (r.v === "les") {
      setNav(on, true);
      var l = BYID[r.id];
      if (!l || !fiche(r.id)) { history.replaceState(null, "", "#/"); return render(true); }
      document.title = fiche(r.id).titre + " · Mes Formations";
      if (!LES[r.id]) show(top('<span class="top__t">' + modLabel(l.m) + " · Leçon " + l.i + "</span>") + LOADING, scrollTop);
      getLesson(r.id).then(function (j) {
        var r2 = parse();
        if (r2.v !== "les" || r2.id !== j.id) return;
        if (scrollTop && (S.last !== j.id || stOf(j.id) === "todo")) { S.last = j.id; if (stOf(j.id) === "todo") S.s[j.id] = "learn"; save(); }
        show(vLesson(j), scrollTop);
      }, function () {
        show(top('<span class="top__t">' + modLabel(l.m) + "</span>") + errorBox("Cette fiche ne se charge pas."), scrollTop);
      });
      return;
    }
    if (r.v === "mod") { setNav(on, true); document.title = "Module " + r.n + " · Mes Formations"; return show(vModule(r.n), scrollTop); }
    document.title = "Mes Formations · StayClean";
    if (r.v === "rev") {
      setNav(on);
      var missing = fiches().filter(function (id) { return !LES[id]; });
      if (missing.length) {
        show(top(BRAND) + LOADING, scrollTop);
        Promise.all(missing.map(function (id) { return getLesson(id).catch(function () {}); })).then(function () { if (parse().v === "rev") { show(vRev(), false); setNav(on); } });
        return;
      }
      return show(vRev(), scrollTop);
    }
    if (r.v === "ess") { setNav(on); return show(vEss(), scrollTop); }
    if (r.v === "cerveau") { setNav(on); return show(vCerveau(), scrollTop); }
    if (r.v === "prompts") { setNav(on); return show(vPrompts(), scrollTop); }
    if (r.v === "seuils" || r.v === "verifier" || r.v === "projet") {
      if (!BR) { history.replaceState(null, "", "#/cerveau"); return render(true); }
      setNav(on, true);
      return show(r.v === "seuils" ? vSeuils() : r.v === "verifier" ? vVerifier() : vProjet(r.id), scrollTop);
    }
    setNav(on);
    show(vHome(), scrollTop);
  }
  function errorBox(msg) {
    return '<div class="empty">' + ic("refresh", "xl") + "<h2>" + esc(msg) + '</h2><p>Vérifie ta connexion, puis réessaie.</p><button class="btn btn--primary" data-act="retry">' + ic("refresh", "sm") + "Réessayer</button></div>";
  }

  /* ---------- Feuilles du bas et bulles ---------- */
  var lastFocus = null;
  function openSheet(title, body) {
    lastFocus = document.activeElement;
    $sheet.dataset.k = "";
    $sheet.innerHTML = '<div class="sheet-wrap"><div class="sheet-scrim" data-act="close"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="sheet__grab"></div><div class="sheet__head"><h2 class="sheet__title">' + esc(title) + '</h2><button class="ib ib--sm" data-act="close" aria-label="Fermer">' + ic("x") + '</button></div><div class="sheet__body">' + body + "</div></div></div>";
    $sheet.hidden = false;
    document.body.classList.add("has-sheet");
    var b = $sheet.querySelector(".sheet__body button, .sheet__body a");
    if (b) b.focus({ preventScroll: true });
  }
  function closeSheet() {
    if ($sheet.hidden) return;
    $sheet.hidden = true; $sheet.innerHTML = ""; document.body.classList.remove("has-sheet");
    if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }); } catch (e) {}
  }
  function toast(t, bad) {
    var el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = ic(bad ? "info" : "check", "sm") + "<span>" + esc(t) + "</span>";
    $toasts.appendChild(el);
    setTimeout(function () { el.classList.add("is-out"); setTimeout(function () { el.remove(); }, 320); }, 2400);
  }
  function sheetStatus(id) {
    var cur = stOf(id);
    openSheet("Où j'en suis", ST_ORDER.map(function (s) {
      return '<button class="opt' + (s === cur ? " is-on" : "") + '" data-act="setst" data-id="' + id + '" data-s="' + s + '">' + '<span class="sti sti--' + s + ' sti--fiche">' + (s === "done" ? ic("check", "xs") : s === "review" ? ic("rotate", "xs") : s === "practice" ? ic("bulb", "xs") : "") + '</span><span class="opt__main"><span class="opt__t">' + ST[s].l + '</span><span class="opt__d">' + ST[s].d + "</span></span>" + (s === cur ? ic("check", "sm") : "") + "</button>";
    }).join(""));
  }
  function sheetMenu(id) {
    openSheet("Exporter la fiche",
      '<button class="opt" data-act="print" data-id="' + id + '">' + ic("print") + '<span class="opt__main"><span class="opt__t">Enregistrer en PDF</span><span class="opt__d">Tous les blocs ouverts, format A4</span></span></button>' +
      '<button class="opt" data-act="share" data-id="' + id + '">' + ic("share") + '<span class="opt__main"><span class="opt__t">Envoyer vers Notes ou Notion</span><span class="opt__d">Le texte de la fiche en Markdown</span></span></button>' +
      '<button class="opt" data-act="copymd" data-id="' + id + '">' + ic("md") + '<span class="opt__main"><span class="opt__t">Copier en Markdown</span><span class="opt__d">À coller où tu veux</span></span></button>');
  }
  function sheetNoFiche(id) {
    var l = BYID[id];
    openSheet(l.t, '<p class="sub">' + modLabel(l.m) + " · Leçon " + l.i + (l.vu ? " · déjà vue sur la plateforme" : "") + "</p>" +
      '<div class="hint">' + ic("info", "sm") + "<span>Pas encore de fiche pour cette vidéo.</span></div>" +
      '<ol class="how"><li>Ouvre la vidéo sur la plateforme.</li><li>Sélectionne toute la page (Cmd + A) et copie-la.</li><li>Colle-la dans Claude, projet « ecom lampe et maison ».</li></ol>' +
      '<p class="fine">La fiche est rangée ici toute seule. Touche Actualiser sur l\'accueil pour la voir.</p>');
  }

  /* ---------- Export Markdown ---------- */
  function toMD(j) {
    var l = BYID[j.id], o = [];
    o.push("# " + plain(j.titre), "", "*" + CAT.formation.t + " · " + modLabel(l.m) + " · Leçon " + l.i + " · « " + j.video + " » (" + j.duree + ")*", "", "> **L'idée clé** : " + j.idee, "", "## En 30 secondes", "");
    j.bref.forEach(function (b) { o.push("- " + b[0] + " " + b[1]); });
    j.blocs.forEach(function (b) {
      var t = b.titre || BL[b.k][0], it = b.items || [];
      if (b.k === "calcul") return;
      o.push("", "## " + t, "");
      if (b.k === "chiffres") it.forEach(function (x) { o.push("- **" + x.v + "** " + x.l + (x.n ? " — " + x.n : "")); });
      if (b.k === "tableau") { o.push("| " + b.cols.join(" | ") + " |", "|" + b.cols.map(function () { return "---"; }).join("|") + "|"); b.rows.forEach(function (r) { o.push("| " + r.join(" | ") + " |"); }); }
      if (b.k === "pluscons") { o.push("**Avantages**"); (b.plus || []).forEach(function (x) { o.push("- ➕ " + x); }); o.push("", "**Inconvénients**"); (b.moins || []).forEach(function (x) { o.push("- ➖ " + x); }); }
      if (b.k === "etapes") it.forEach(function (x, i) { o.push((i + 1) + ". **" + x.t + "**" + (x.d ? " — " + x.d : "")); });
      if (b.k === "versus") it.forEach(function (p) { o.push("- ❌ " + p[0] + " → ✅ " + p[1]); });
      if (b.k === "pieges") it.forEach(function (x) { o.push("- ⚠️ **" + x.t + "**" + (x.d ? " — " + x.d : "")); });
      if (b.k === "outils") it.forEach(function (x) { o.push("- **" + x.n + "** : " + x.d + (x.info ? " (" + x.info + ")" : "") + (x.u ? " — " + x.u : "")); });
      if (b.k === "copier") o.push("```", b.texte, "```");
      if (b.k === "mots") it.forEach(function (x) { o.push("- **" + x.m + "** : " + x.d); });
      if (b.k === "lm" || b.k === "verifier") it.forEach(function (x) { o.push("- " + x); });
      if (b.k === "quiz") it.forEach(function (q) { o.push("- **" + q.q + "**", "  - " + q.r); });
    });
    o.push("", "---", "*Fiche Mes Formations · " + (fiche(j.id) || {}).date + "*");
    return o.join("\n").replace(/\n{3,}/g, "\n\n") + "\n";
  }
  function copyText(t) {
    function legacy() {
      var ta = document.createElement("textarea");
      ta.value = t; ta.setAttribute("readonly", ""); ta.className = "sr-only";
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) {}
      ta.remove();
      return ok;
    }
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t).then(function () { return true; }, function () { return legacy(); });
    return Promise.resolve(legacy());
  }
  var opened = null;
  function openAll() { opened = [].map.call(document.querySelectorAll("details"), function (d) { var was = d.open; d.open = true; return [d, was]; }); }
  function restoreAll() { if (opened) opened.forEach(function (p) { p[0].open = p[1]; }); opened = null; }
  window.addEventListener("beforeprint", function () { if (!opened) openAll(); });
  window.addEventListener("afterprint", restoreAll);

  /* ---------- Actualiser ---------- */
  function refresh(manual) {
    if (busy) return;
    busy = true;
    var btn = document.querySelector('[data-act="refresh"]');
    if (btn) btn.classList.add("is-spin");
    var before = fiches(), build = CAT && CAT.build, v0 = BR && BR.v;
    try { if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) navigator.serviceWorker.getRegistration().then(function (r) { if (r) r.update(); }).catch(function () {}); } catch (e) {}
    Promise.all([loadCat(), loadBrain().catch(function () {})]).then(function () {
      lastCheck = Date.now();
      if (versionCheck()) return;
      var nouv = fiches().filter(function (x) { return before.indexOf(x) < 0; });
      var pv = BR && v0 && BR.v !== v0 ? " · prompt v" + BR.v : "";
      if (CAT.build !== build || pv) { LES = {}; var rv = parse().v; if (rv !== "les" && rv !== "projet" && rv !== "verifier") render(false); setTimeout(prefetch, 300); }
      if (nouv.length) toast((nouv.length > 1 ? nouv.length + " nouvelles fiches" : "Nouvelle fiche : " + CAT.fiches[nouv[0]].titre) + pv);
      else if (manual) toast("Tout est à jour · " + plur(fiches().length, "fiche", "fiches") + (BR ? " · prompt v" + BR.v : ""));
    }, function () {
      if (manual) toast("Pas de connexion : réessaie dans un moment", true);
    }).then(function () {
      busy = false;
      var b = document.querySelector('[data-act="refresh"]');
      if (b) b.classList.remove("is-spin");
    });
  }
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible" && CAT && Date.now() - lastCheck > 60000) refresh(false);
  });

  /* ---------- Actions ---------- */
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-act]");
    if (!b) return;
    var a = b.dataset.act, id = b.dataset.id;
    switch (a) {
      case "back": back(); break;
      case "tab": tab(b.dataset.h); break;
      case "mod": go("m/" + b.dataset.n); break;
      case "les": REV.show = false; go("l/" + id); break;
      case "nofiche": sheetNoFiche(id); break;
      case "status": sheetStatus(id); break;
      case "setst":
        setStatus(id, b.dataset.s); closeSheet(); render(false);
        toast(b.dataset.s === "done" ? "Bravo : leçon maîtrisée" : "Statut : " + ST[b.dataset.s].l);
        break;
      case "menu": sheetMenu(id); break;
      case "print": closeSheet(); openAll(); setTimeout(function () { window.print(); }, 80); break;
      case "share":
        closeSheet();
        getLesson(id).then(function (j) {
          var md = toMD(j);
          if (navigator.share) navigator.share({ title: plain(j.titre), text: md }).catch(function () {});
          else copyText(md).then(function (ok) { toast(ok ? "Fiche copiée en Markdown" : "Copie impossible sur cet appareil", !ok); });
        });
        break;
      case "copymd":
        closeSheet();
        getLesson(id).then(function (j) { copyText(toMD(j)).then(function (ok) { toast(ok ? "Fiche copiée en Markdown" : "Copie impossible sur cet appareil", !ok); }); });
        break;
      case "copy": {
        var el = document.getElementById(b.dataset.for);
        if (el) copyText(el.textContent).then(function (ok) { toast(ok ? "Copié" : "Copie impossible sur cet appareil", !ok); });
        break;
      }
      case "tva": {
        S.calc.tv = +b.dataset.v; save();
        var root = b.closest("[data-calc]");
        [].forEach.call(root.querySelectorAll(".seg__b"), function (x) { var on = x === b; x.classList.toggle("is-on", on); x.setAttribute("aria-pressed", on); });
        calcRun(root);
        break;
      }
      case "rev-show": REV.show = true; render(false); break;
      case "rev-ok": case "rev-ko": {
        var cid = b.dataset.c, x = S.cards[cid] || { b: 0 }, t = today();
        if (a === "rev-ok") { var nb = Math.min((x.b || 0) + 1, BOX.length); S.cards[cid] = { b: nb, d: addDays(t, BOX[nb - 1]) }; }
        else S.cards[cid] = { b: 0, d: addDays(t, 1) };
        REV.show = false; save(); render(false);
        break;
      }
      case "close": closeSheet(); break;
      case "refresh": refresh(true); break;
      /* ----- v3 ----- */
      case "go": go(b.dataset.h); break;
      case "seg": {
        var n = b.dataset.n, v = b.dataset.v, sh = !$sheet.hidden && $sheet.dataset.k;
        if (n === "obj" || n === "detail" || n === "conso") { S.pr[n] = v; save(); }
        else if (n === "vp") { cible().type = v; save(); }
        else if (n.indexOf("lp:") === 0) UI.lp[n.slice(3)] = v;
        render(false);
        if (sh === "reglages") sheetReglages(); else if (sh && sh.indexOf("mission:") === 0) sheetMission(sh.slice(8));
        break;
      }
      case "cp": copierPrompt(b.dataset.p, b); break;
      case "voir": sheetVoir(b.dataset.p); break;
      case "partager": {
        var R = faire(b.dataset.p);
        if (navigator.share) navigator.share({ title: R.meta.titre, text: R.texte }).catch(function () {});
        else copyText(R.texte).then(function (ok) { toast(ok ? "Prompt copié" : "Copie impossible sur cet appareil", !ok); });
        break;
      }
      case "reglages": sheetReglages(); break;
      case "mission": sheetMission(id); break;
      case "avenir": sheetAvenir(id); break;
      case "sources": UI.fm = id; UI.ft = ""; UI.q = ""; UI.tout = {}; go("cerveau"); break;
      case "fav": if (S.fav[id]) delete S.fav[id]; else S.fav[id] = 1; save(); render(false); sheetMission(id); break;
      case "chq": UI.q = UI.pq; UI.fm = ""; UI.ft = ""; tab("cerveau"); break;
      case "projets": sheetProjets(); break;
      case "projet-on": P().actif = id || ""; save(); closeSheet(); render(false); toast(id ? "Prompts écrits pour " + (projet(id).nom || "ce projet") : "Prompts universels"); break;
      case "projet-edit": go("projet/" + id); break;
      case "projet-new": {
        var np = { id: "p" + Date.now().toString(36), nom: "", site: "", niche: "", marches: "", type: "", etape: "", objectif: "", produits: "", notes: "", claude: "", mes: {}, coches: {} };
        P().liste.push(np); P().actif = np.id; save(); go("projet/" + np.id);
        break;
      }
      case "projet-del":
        openSheet("Supprimer ce projet ?", '<p class="sub">Ses informations et ses chiffres seront effacés de cet appareil.</p><button class="btn btn--ko btn--xl" data-act="projet-del2" data-id="' + id + '">Supprimer</button><button class="btn btn--soft btn--xl" data-act="close">Garder</button>');
        break;
      case "projet-del2": {
        var Pj = P();
        Pj.liste = Pj.liste.filter(function (x) { return x.id !== id; });
        if (Pj.actif === id) Pj.actif = Pj.liste[0] ? Pj.liste[0].id : "";
        save(); closeSheet(); history.replaceState(null, "", "#/prompts"); render(true); toast("Projet supprimé");
        break;
      }
      case "fm": UI.fm = b.dataset.v; UI.tout = {}; majCerveau(); break;
      case "ft": UI.ft = b.dataset.v; UI.tout = {}; majCerveau(); break;
      case "tout": UI.tout[b.dataset.g] = 1; majCerveau(); break;
      case "regle": sheetRegle(id); break;
      case "coche": {
        var cc = cible().coches;
        if (cc[id]) delete cc[id]; else cc[id] = 1;
        save();
        var vr = document.getElementById("vres");
        if (vr) vr.innerHTML = resVerif();
        break;
      }
      case "export": sheetExport(); break;
      case "exp": {
        closeSheet();
        var nomf = "cerveau-ecom-durability-v" + BR.v;
        if (b.dataset.f === "json") telecharger(nomf + ".json", JSON.stringify(M.donnees(BR), null, 1), "application/json");
        else if (b.dataset.f === "md") telecharger(nomf + ".md", M.dossier(BR), "text/markdown");
        else copyText(M.dossier(BR)).then(function (ok) { toast(ok ? "Dossier copié" : "Copie impossible sur cet appareil", !ok); });
        break;
      }
      case "ltab": {
        UI.lt[id] = b.dataset.t;
        [].forEach.call($app.querySelectorAll(".lpan"), function (x) { x.hidden = x.dataset.pan !== b.dataset.t; });
        [].forEach.call($app.querySelectorAll(".ltab"), function (x) { var on = x === b; x.classList.toggle("is-on", on); x.setAttribute("aria-selected", on); });
        var hd = $app.querySelector(".lhead"), y = hd ? hd.offsetTop + hd.offsetHeight : 0;
        if (window.scrollY > y) window.scrollTo(0, y);
        break;
      }
      case "retry": start(); break;
    }
  });
  document.addEventListener("input", function (e) {
    var t = e.target, d = t.dataset || {};
    if (d.in) {
      UI[d.in] = t.value; UI.tout = {};
      var box = document.getElementById(d.in === "q" ? "res" : "pres");
      if (box) { box.innerHTML = d.in === "q" ? listeRegles() : listeMissions(); after(box); }
      return;
    }
    if (t.hasAttribute && t.hasAttribute("data-qq")) {
      S.pr.q = t.value;
      clearTimeout(input.q);
      input.q = setTimeout(function () { var z = document.getElementById("qinfo"); if (z) z.innerHTML = fmt(infoQuestion()); save(); }, 250);
      return;
    }
    if (d.mes) {
      cible().mes[d.mes] = t.value;
      var vr = document.getElementById("vres");
      if (vr) vr.innerHTML = resVerif();
      clearTimeout(input.t); input.t = setTimeout(save, 400);
      return;
    }
    if (d.pf) {
      var r = parse(), p = r.v === "projet" && projet(r.id);
      if (p) { p[d.pf] = t.value; clearTimeout(input.t); input.t = setTimeout(save, 400); }
      return;
    }
    var root = t.closest && t.closest("[data-calc]");
    if (!root) return;
    S.calc[t.dataset.c] = t.value;
    calcRun(root);
    clearTimeout(input.t); input.t = setTimeout(save, 400);
  });
  function input() {}
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { closeSheet(); return; }
    var tag = (e.target.tagName || "").toLowerCase(), saisie = tag === "input" || tag === "textarea" || tag === "select";
    if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !saisie)) { /* recherche : « / » ou Cmd + K */
      e.preventDefault(); closeSheet();
      var v = parse().v;
      if (v !== "cerveau" && v !== "prompts") tab("cerveau");
      var z = $app.querySelector(".search input");
      if (z) { z.focus(); z.select(); }
    }
  });
  window.addEventListener("storage", function (e) { if (e.key === KEY) { S = load(); norm(); render(false); } });

  /* ====================================================================================================
     V3 — le cerveau, les prompts, mes projets
     Le cerveau (formation/cerveau.json) rassemble les règles de toutes les leçons ; le moteur (formation/moteur.js)
     en tire les prompts. Mes projets, mes chiffres et mes réglages restent sur l'appareil (fm.state.v1).
     ==================================================================================================== */
  var M = window.FMMoteur, BR = null;
  var UI = { q: "", fm: "", ft: "", pq: "", tout: {}, lt: {}, lp: {} };
  /* Projet proposé au départ : uniquement des informations déjà publiques (site, prix affichés). */
  var LM = { id: "lm", nom: "Lampe et Maison", site: "lampeetmaison.com", niche: "Luminaires design : appliques murales et lampes sans fil rechargeables", marches: "France, Belgique", type: "classique", etape: "", objectif: "",
    produits: "ORBE, applique ronde : 99 €\nCOROLLE, applique fleur plissée : 119 €\nMIRO, MALMO et LYSA, lampes sans fil : 45 €, 59 € et 39 €\n5 produits en ligne", notes: "", claude: "ecom lampe et maison", mes: {}, coches: {} };
  function P() { if (!S.proj) S.proj = { actif: "lm", liste: [JSON.parse(JSON.stringify(LM))] }; return S.proj; }
  function projet(id) { var l = P().liste; for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  function actif() { return projet(P().actif); }
  function libre() { S.libre = S.libre || { mes: {}, coches: {}, type: "classique" }; return S.libre; }
  function cible() { var p = actif() || libre(); p.mes = p.mes || {}; p.coches = p.coches || {}; return p; }
  function loadBrain() { return fetchJSON("formation/cerveau.json").then(function (c) { BR = c; summary(); return c; }); }
  function lecTitre(id) { var l = BR.lecons[id]; return l ? l.t : id; }

  /* ---------- Fabriquer un prompt ---------- */
  function baseDe(p) {
    var a = String(p || "complet").split(":");
    if (a[0] === "mission") return { cible: "mission", mission: a[1], objectif: S.pr.obj || "plan" };
    if (a[0] === "lecon") return { cible: "lecon", lecon: a[1], objectif: UI.lp[a[1]] || "appliquer" };
    if (a[0] === "maj") return { cible: "complet", objectif: "maj", version: +a[1], depuis: +a[1] - 1 };
    if (a[0] === "verif") return { cible: "mission", mission: "niche", objectif: "audit", verif: 1 };
    if (a[0] === "question") return { cible: "question", objectif: "question" };
    return { cible: "complet", objectif: S.pr.obj || "plan" };
  }
  function faire(p) {
    var b = baseDe(p), o = { cible: b.cible, mission: b.mission, lecon: b.lecon, objectif: b.objectif, detail: S.pr.detail || "complet", conso: S.pr.conso || "eco", projet: actif() };
    if (b.cible === "question") o.q = S.pr.q || "";
    if (b.version) o.version = b.version;
    if (b.depuis != null) o.depuis = b.depuis;
    if (b.verif && !o.projet) { var L = libre(); o.projet = { nom: "Niche à vérifier", type: L.type, mes: L.mes }; }
    return M.construire(BR, o);
  }
  function eclair(btn) {
    if (!btn || btn.dataset.w) return;
    var w = btn.innerHTML; btn.dataset.w = "1"; btn.classList.add("is-ok");
    btn.innerHTML = ic("check", btn.classList.contains("ib") ? "" : "sm") + (btn.classList.contains("ib") ? "" : "Copié");
    setTimeout(function () { if (btn.isConnected) { btn.innerHTML = w; btn.classList.remove("is-ok"); delete btn.dataset.w; } }, 1500);
  }
  function copierPrompt(p, btn) {
    if (p === "question" && !String(S.pr.q || "").trim()) {
      toast("Écris d'abord ta question", true);
      var z = document.querySelector("[data-qq]"); if (z) z.focus();
      return;
    }
    var R = faire(p);
    copyText(R.texte).then(function (ok) {
      if (ok) eclair(btn);
      toast(ok ? "Prompt copié : colle-le dans Claude" : "Copie impossible sur cet appareil", !ok);
    });
  }
  function telecharger(nom, texte, type) {
    try {
      var blob = new Blob([texte], { type: type + ";charset=utf-8" }), file = null;
      try { file = new File([blob], nom, { type: type }); } catch (e) {}
      if (file && navigator.canShare && navigator.canShare({ files: [file] }) && /iPhone|iPad|iPod/.test(navigator.userAgent)) { navigator.share({ files: [file], title: nom }).catch(function () {}); return; }
      var a = document.createElement("a"), u = URL.createObjectURL(blob);
      a.href = u; a.download = nom; a.className = "sr-only";
      document.body.appendChild(a); a.click();
      setTimeout(function () { a.remove(); URL.revokeObjectURL(u); }, 800);
      toast("Fichier enregistré : " + nom);
    } catch (e) { copyText(texte).then(function (ok) { toast(ok ? "Téléchargement impossible : texte copié à la place" : "Export impossible sur cet appareil", !ok); }); }
  }

  /* ---------- Morceaux communs ---------- */
  function seg(nom, opts, cur, cls) {
    return '<div class="seg' + (cls ? " " + cls : "") + '" role="group">' + opts.map(function (o) { return '<button class="seg__b' + (o[0] === cur ? " is-on" : "") + '" data-act="seg" data-n="' + nom + '" data-v="' + o[0] + '" aria-pressed="' + (o[0] === cur) + '">' + o[1] + "</button>"; }).join("") + "</div>";
  }
  function barreProjet() {
    var p = actif();
    return '<button class="pbar" data-act="projets"><span class="pbar__ic">' + ic("store", "sm") + '</span><span class="pbar__main"><span class="pbar__k">Prompts écrits pour</span><span class="pbar__t">' + (p ? esc(p.nom) : "Tout projet (universel)") + "</span></span>" + ic("down", "sm") + "</button>";
  }
  var TYPE_IC = { seuil: "hash", regle: "check", methode: "list", piege: "alert", outil: "link" };
  function regleHTML(r) {
    var l = BR.lecons[r.l], src = l ? modLabel({ n: l.m }) + " · Leçon " + l.i + (/^\d/.test(r.ts) ? " · " + r.ts.replace(/ · /g, ", ") : r.ts === "note" ? " · note sous la vidéo" : r.ts === "reponse" ? " · réponse du formateur sous la vidéo" : " · commentaire") : r.l;
    function kv(k, v) { return v ? '<div class="kv"><span>' + k + "</span><p>" + fmt(v) + "</p></div>" : ""; }
    return '<details class="rule rule--' + r.type + '"><summary><span class="rule__ic">' + ic(TYPE_IC[r.type]) + '</span><span class="rule__main"><span class="rule__t">' + fmt(r.t) + "</span>" +
      (r.seuil || r.force === "prerequis" ? '<span class="rule__sub">' + (r.seuil ? '<span class="rule__s">' + fmt(M.seuilTexte(r.seuil)) + "</span>" : "") + (r.force === "prerequis" ? '<span class="rule__o">Obligatoire</span>' : "") + "</span>" : "") + "</span>" + ic("down", "fold__chev") + "</summary>" +
      '<div class="rule__b"><p class="rule__r">' + fmt(r.r) + "</p>" + (r.seuil && M.seuilContexte(r.seuil) ? kv("Où", M.seuilContexte(r.seuil)) : "") + kv("Pourquoi", r.p) + kv("Condition", (r.si || []).join(" ; ")) + kv("Sauf", (r.sauf || []).join(" ; ")) +
      (r.flou ? '<p class="rule__flou">' + ic("alert", "sm") + "<span>" + fmt(r.flou) + "</span></p>" : "") +
      '<div class="rule__src"><span class="tag' + (r.c ? " tag--c" : "") + '">' + (r.c ? "💡 Hors formateur" : "🎓 Formation") + '</span><button class="lnk" data-act="les" data-id="' + r.l + '">' + esc(src) + '</button><span class="rule__id">' + r.id + "</span></div></div></details>";
  }

  /* ---------- Prompts ---------- */
  function derniere() {
    var v = BR.versions[BR.versions.length - 1];
    if (!v) return "";
    return "Depuis la version " + (v.v - 1) + " : " + plur(v.plus.length, "règle nouvelle", "règles nouvelles") + (v.modif.length ? ", " + v.modif.length + " modifiée" + (v.modif.length > 1 ? "s" : "") : "") + " (" + v.lecons.map(lecTitre).join(" ; ") + ").";
  }
  function bandeauPrompt() {
    if (!BR) return "";
    return '<section class="now now--mini"><button class="now__go" data-act="tab" data-h="prompts"><span class="now__k">' + ic("bolt", "sm") + 'Prompt actuel</span><span class="now__t">' + fmt("Version " + BR.v + " · " + plur(BR.regles.length, "règle", "règles")) + '</span></button><button class="btn btn--light btn--sm" data-act="cp" data-p="complet">' + ic("copy", "sm") + "Copier</button></section>";
  }
  function carteMission(m) {
    var c = m.couv, part = m.etat === "partiel";
    return '<article class="mcard"><button class="mcard__go" data-act="mission" data-id="' + m.id + '"><span class="mic mic--p' + (part ? 2 : 3) + '">' + ic(m.icon) + '</span><span class="row__main"><span class="row__t">' + esc(m.t) + (S.fav[m.id] ? ic("star", "xs fav") : "") + '</span><span class="row__s">' +
      fmt(plur(m.nb, "règle", "règles") + (c.total ? " · " + plur(c.faites, "leçon", "leçons") + " sur " + c.total : "") + (part ? " · partiel" : "")) + "</span>" +
      (c.total ? '<span class="mbar" data-a="0" data-b="' + c.faites / c.total + '"><i></i><i></i></span>' : "") + '</span></button><button class="ib ib--soft" data-act="cp" data-p="mission:' + m.id + '" aria-label="Copier le prompt ' + esc(m.t) + '">' + ic("copy") + "</button></article>";
  }
  function listeMissions() {
    var ms = BR.missions.filter(function (m) { return !m.base && !m.hors; }), q = UI.pq.trim(), res = null, h = "";
    if (q) { res = M.chercher(BR, q); ms = res.missions; }
    var prets = ms.filter(function (m) { return m.etat === "pret" || m.etat === "partiel"; }), avenir = ms.filter(function (m) { return m.etat === "avenir"; });
    prets = prets.slice().sort(function (a, b) { return (S.fav[b.id] ? 1 : 0) - (S.fav[a.id] ? 1 : 0); });
    if (q && !ms.length) h += '<div class="hint">' + ic("info", "sm") + "<span>Aucun prompt ne correspond. Essaie un autre mot : niche, marge, produits…</span></div>";
    if (prets.length) h += '<h2 class="sec">' + (q ? "Prompts trouvés" : "Par mission") + '</h2><div class="mgrid">' + prets.map(carteMission).join("") + "</div>";
    if (q && res.regles.length) h += '<button class="row row--solo" data-act="chq">' + ic("brain") + '<span class="row__main"><span class="row__t">' + fmt(plur(res.regles.length, "règle", "règles") + " dans le cerveau") + '</span><span class="row__s">Voir ce que la formation dit sur « ' + esc(q) + " »</span></span>" + ic("chev", "sm") + "</button>";
    if (avenir.length) {
      var rows = avenir.map(function (m) { return '<li><button class="row lrow--off" data-act="avenir" data-id="' + m.id + '"><span class="mic mic--p1">' + ic(m.icon) + '</span><span class="row__main"><span class="row__t">' + esc(m.t) + '</span><span class="row__s">Méthode pas encore étudiée · ' + plur(m.couv.total, "leçon", "leçons") + "</span></span></button></li>"; }).join("");
      h += q ? '<h2 class="sec">Pas encore étudié</h2><ul class="list">' + rows + "</ul>"
        : '<details class="fold fold--plain"><summary>' + ic("clock", "sm") + '<span class="fold__t">Pas encore étudié</span><span class="fold__n">' + avenir.length + "</span>" + ic("down", "fold__chev") + '</summary><div class="fold__b"><ul class="list">' + rows + "</ul></div></details>";
    }
    return h;
  }
  function historique() {
    var vs = BR.versions.slice().reverse();
    return '<details class="fold fold--plain"><summary>' + ic("rotate", "sm") + '<span class="fold__t">Historique des versions</span><span class="fold__n">' + vs.length + "</span>" + ic("down", "fold__chev") + '</summary><div class="fold__b"><ul class="list">' + vs.map(function (v) {
      var t = lecTitre(v.lecons[0]) + (v.lecons.length > 1 ? " et " + (v.lecons.length - 1) + " autre(s)" : "");
      return '<li><div class="row"><span class="vnum">v' + v.v + '</span><button class="row__main row__main--b" data-act="voir" data-p="maj:' + v.v + '"><span class="row__t">' + fmt(t) + '</span><span class="row__s">' + fmt(M.dateFr(v.date) + " · +" + plur(v.plus.length, "règle", "règles") + (v.modif.length ? ", " + v.modif.length + " modifiée(s)" : "") + " → " + v.total) + '</span></button><button class="ib ib--soft" data-act="cp" data-p="maj:' + v.v + '" aria-label="Copier les nouveautés de la version ' + v.v + '">' + ic("copy") + "</button></div></li>";
    }).join("") + "</ul></div></details>";
  }
  function vPrompts() {
    var h = top(BRAND, REFRESH);
    h += '<header class="phead"><h1 class="screen-title">Prompts</h1><p class="sub">Tout ce que tu as étudié, prêt à coller dans Claude.</p></header>';
    if (!BR) return h + errorBox("Le cerveau ne se charge pas.");
    var obj = S.pr.obj || "plan", R = faire("complet"), m = R.meta, nl = Object.keys(BR.lecons).length;
    h += barreProjet();
    h += blocQuestion();
    h += '<section class="now"><div class="now__top"><span class="now__k">' + ic("bolt", "sm") + 'Prompt actuel</span><span class="now__v">v' + BR.v + " · " + esc(M.dateFr(BR.date)) + "</span></div>" +
      '<p class="now__t">' + fmt(plur(nl, "leçon", "leçons") + " sur " + BR.formation.total + " · " + plur(m.regles, "règle", "règles")) + "</p>" +
      seg("obj", [["plan", "Plan d'action"], ["audit", "Audit"], ["maj", "Nouveautés"]], obj, "seg--dark") +
      '<button class="btn btn--light btn--xl" data-act="cp" data-p="complet">' + ic("copy") + (obj === "maj" ? "Copier les nouveautés" : "Copier le prompt actuel") + "</button>" +
      '<div class="now__row"><button class="lnk" data-act="voir" data-p="complet">Voir le prompt</button><span>' + fmt("≈ " + M.nf(m.tokens) + " tokens") + '</span><button class="lnk" data-act="reglages">Réglages</button></div>' +
      (obj === "maj" ? '<p class="now__m">' + ic("info", "sm") + "<span>" + fmt(derniere()) + "</span></p>" : "") +
      (m.tokens > 30000 ? '<p class="now__m">' + ic("info", "sm") + "<span>Long pour un seul message : préfère un prompt par mission, ou le niveau « Essentiel » dans Réglages.</span></p>" : "") + "</section>";
    h += '<label class="search">' + ic("search", "sm") + '<input type="search" data-in="pq" placeholder="Que veux-tu faire ?" value="' + esc(UI.pq) + '" autocomplete="off" enterkeyhint="search" aria-label="Chercher un prompt"></label>';
    h += '<div id="pres" class="stack">' + listeMissions() + "</div>";
    h += historique();
    h += '<p class="fine center">Colle le prompt dans Claude : c\'est lui qui a les outils (Semrush, Trendtrack, Shopify). Rien n\'est envoyé depuis cette page.</p>';
    return h;
  }
  /* Une question libre → un prompt complet : les règles utiles de la formation, mon projet, et la question reformulée par Claude. */
  function infoQuestion() {
    var q = String(S.pr.q || "").trim();
    if (!q) return "Exemples : « La Suède est-elle un bon pays pour mes lampes ? » · « Quel budget pour tester 20 produits ? » · « Comment trouver un produit gagnant ? »";
    var Q = M.pourQuestion(BR, q), noms = Q.missions.map(function (id) { return M.mission(BR, id).t; });
    if (!Q.trouve) return "Aucune règle ne répond directement à ces mots : le prompt joindra les règles obligatoires. Ajoute des mots précis (marge, CPC, collection, pays…).";
    return plur(Q.ids.length, "règle utile", "règles utiles") + " sur " + BR.regles.length + (noms.length ? " · sujets : " + noms.join(", ") : "");
  }
  function blocQuestion() {
    return '<section class="ask"><div class="ask__top"><span class="ask__k">' + ic("bolt", "sm") + 'Pose ta question</span></div>' +
      '<label class="fld fld--ask"><span class="sr-only">Ta question</span><textarea data-qq rows="3" placeholder="Pose n\'importe quelle question sur ton projet ou ta formation…">' + esc(S.pr.q || "") + "</textarea></label>" +
      '<p class="ask__i" id="qinfo">' + fmt(infoQuestion()) + "</p>" +
      '<div class="ask__b"><button class="btn btn--primary" data-act="cp" data-p="question">' + ic("copy", "sm") + 'Copier le prompt</button><button class="btn btn--soft" data-act="voir" data-p="question">' + ic("eye", "sm") + "Voir</button></div>" +
      '<p class="fine">L\'appli fabrique le prompt avec les règles de ta formation qui touchent ta question et ton projet. Colle-le dans Claude : il reformule ta question, répond et fait le travail.</p></section>';
  }
  function chips(list) { return '<div class="chiprow">' + list.map(function (t) { return '<span class="chip">' + t + "</span>"; }).join("") + "</div>"; }
  function sheetMission(id) {
    var m = M.mission(BR, id), R = faire("mission:" + id), me = R.meta, obj = S.pr.obj || "plan";
    function liste(t, arr, icn) { return '<details class="fold fold--plain"><summary>' + ic(icn, "sm") + '<span class="fold__t">' + t + '</span><span class="fold__n">' + arr.length + "</span>" + ic("down", "fold__chev") + '</summary><div class="fold__b"><ul class="dots">' + arr.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul></div></details>"; }
    openSheet(m.t, '<p class="sub">' + fmt(m.desc) + "</p>" +
      chips([m.etat === "partiel" ? "Partiel" : "Prêt", fmt(plur(me.regles, "règle", "règles") + " dont " + me.obligatoires + " obligatoire" + (me.obligatoires > 1 ? "s" : "")), "v" + BR.v + " · " + M.dateFr(BR.date), fmt("≈ " + M.nf(me.tokens) + " tokens")]) +
      (m.etat === "partiel" ? '<div class="hint">' + ic("info", "sm") + "<span>Partiel : les leçons de cette mission ne sont pas encore étudiées. Ses règles viennent d'autres leçons.</span></div>" : "") +
      barreProjet() + seg("obj", [["plan", "Plan d'action"], ["audit", "Audit"], ["maj", "Nouveautés"]], obj) +
      '<button class="btn btn--primary btn--xl" data-act="cp" data-p="mission:' + id + '">' + ic("copy") + "Copier le prompt</button>" +
      '<div class="acts2"><button class="btn btn--soft" data-act="voir" data-p="mission:' + id + '">' + ic("eye", "sm") + 'Voir</button><button class="btn btn--soft" data-act="sources" data-id="' + id + '">' + ic("brain", "sm") + 'Les règles</button><button class="btn btn--soft' + (S.fav[id] ? " is-on" : "") + '" data-act="fav" data-id="' + id + '" aria-pressed="' + !!S.fav[id] + '">' + ic("star", "sm") + "Favori</button></div>" +
      liste("Ce que tu obtiens", m.livrables.map(fmt), "check") + liste("Données à réunir", m.donnees.map(fmt), "file") + liste("Outils utiles", m.outils.map(fmt), "link") +
      liste("Leçons utilisées", me.lecons.map(function (l) { return '<button class="lnk" data-act="les" data-id="' + l + '">' + fmt(lecTitre(l)) + "</button>"; }), "cap") +
      (m.reste.length ? liste("Reste à étudier", m.reste.map(esc), "clock") : ""));
    $sheet.dataset.k = "mission:" + id;
    after($sheet);
  }
  function sheetAvenir(id) {
    var m = M.mission(BR, id);
    openSheet(m.t, '<p class="sub">' + fmt(m.desc) + '</p><div class="hint">' + ic("info", "sm") + "<span>Méthode de la formation pas encore étudiée : aucun prompt n'est proposé, pour ne rien inventer. Colle les vidéos de ce sujet dans Claude pour le débloquer.</span></div>" +
      '<p class="pc__h">' + plur(m.reste.length, "leçon à étudier", "leçons à étudier") + '</p><ul class="dots">' + m.reste.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>");
  }
  function sheetVoir(p) {
    var R = faire(p), me = R.meta;
    openSheet("Aperçu du prompt", chips([fmt(plur(me.regles, "règle", "règles")), plur(me.lecons.length, "leçon", "leçons"), fmt("≈ " + M.nf(me.tokens) + " tokens (estimation)")]) +
      (me.manques.length ? '<div class="hint">' + ic("info", "sm") + "<span><b>À savoir</b> : " + me.manques.map(fmt).join(" · ") + "</span></div>" : "") +
      '<div class="acts2"><button class="btn btn--primary" data-act="cp" data-p="' + esc(p) + '">' + ic("copy", "sm") + 'Copier</button><button class="btn btn--soft" data-act="partager" data-p="' + esc(p) + '">' + ic("share", "sm") + 'Partager</button><a class="btn btn--soft" href="https://claude.ai/" target="_blank" rel="noopener noreferrer">' + ic("ext", "sm") + "Ouvrir Claude</a></div>" +
      '<pre class="copy copy--long" tabindex="0">' + esc(R.texte) + "</pre>");
  }
  function sheetReglages() {
    var d = S.pr.detail || "complet", c = S.pr.conso || "eco";
    openSheet("Réglages des prompts", '<p class="pc__h">Niveau de détail</p>' + seg("detail", [["complet", "Complet"], ["essentiel", "Essentiel"]], d) +
      '<p class="fine">' + (d === "complet" ? "Chaque règle avec son pourquoi, ses exceptions, ses flous et sa source." : "Une ligne par règle, sans les simples repères : plus court, moins de tokens.") + "</p>" +
      '<p class="pc__h">Outils payants</p>' + seg("conso", [["eco", "Économe"], ["zero", "Zéro crédit"], ["appro", "Approfondi"]], c) +
      '<p class="fine">' + fmt(M.CONSO[c][1].split(". ").slice(1, 2).join("") + ".") + "</p>" +
      '<p class="fine">Ces réglages valent pour tous les prompts et restent sur cet appareil.</p>');
    $sheet.dataset.k = "reglages";
  }
  function sheetProjets() {
    var Pj = P();
    openSheet("Mes projets", '<p class="sub">Le projet choisi est décrit dans chaque prompt. Tes projets restent sur cet appareil.</p>' +
      Pj.liste.map(function (p) {
        return '<div class="optrow"><button class="opt' + (Pj.actif === p.id ? " is-on" : "") + '" data-act="projet-on" data-id="' + p.id + '">' + ic("store") + '<span class="opt__main"><span class="opt__t">' + esc(p.nom || "Sans nom") + '</span><span class="opt__d">' + esc(p.niche || p.site || "À compléter") + "</span></span>" + (Pj.actif === p.id ? ic("check", "sm") : "") + '</button><button class="ib ib--soft" data-act="projet-edit" data-id="' + p.id + '" aria-label="Modifier ' + esc(p.nom) + '">' + ic("sliders") + "</button></div>";
      }).join("") +
      '<button class="opt' + (!Pj.actif ? " is-on" : "") + '" data-act="projet-on" data-id="">' + ic("globe") + '<span class="opt__main"><span class="opt__t">Tout projet (universel)</span><span class="opt__d">Le prompt demande à Claude de découvrir le projet</span></span>' + (!Pj.actif ? ic("check", "sm") : "") + "</button>" +
      '<button class="btn btn--soft" data-act="projet-new">' + ic("plus", "sm") + "Ajouter un projet ou une niche</button>");
  }
  function vProjet(id) {
    var p = projet(id);
    if (!p) return vPrompts();
    function champ(k, label, ph, lignes) {
      return '<label class="fld"><span>' + label + "</span>" + (lignes ? '<textarea data-pf="' + k + '" rows="' + lignes + '" placeholder="' + esc(ph) + '">' + esc(p[k] || "") + "</textarea>" : '<input type="text" data-pf="' + k + '" value="' + esc(p[k] || "") + '" placeholder="' + esc(ph) + '" autocomplete="off">') + "</label>";
    }
    function choix(k, label, opts) { return '<label class="fld"><span>' + label + '</span><select data-pf="' + k + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + ((p[k] || "") === o[0] ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join("") + "</select></label>"; }
    var h = top('<span class="top__t">Mon projet</span>');
    h += '<header class="phead"><h1 class="ptitle">' + esc(p.nom || "Nouveau projet") + '</h1><p class="sub">Ce que tu écris ici est glissé dans tes prompts au moment de la copie. Rien ne quitte cet appareil.</p></header>';
    h += '<section class="card form">' + champ("nom", "Nom du projet", "Ex. : Lampe et Maison") + champ("site", "Site", "Ex. : maboutique.com") + champ("niche", "Ce que je vends (ou veux vendre)", "Ex. : appliques murales design") + champ("marches", "Pays visés", "Ex. : France, Belgique") +
      choix("type", "Type de niche", M.TYPES_NICHE) + choix("etape", "Où j'en suis", [["", "À préciser"]].concat(M.ETAPES)) + champ("objectif", "Mon objectif", "Ex. : premières ventes rentables en Shopping") + "</section>";
    h += '<section class="card form">' + champ("produits", "Produits et prix", "Un produit par ligne", 4) + champ("notes", "Notes privées (coûts, budget, état des comptes…)", "Ce que Claude doit savoir", 4) + champ("claude", "Nom de son projet Claude, s'il en a un", "Ex. : ecom lampe et maison") + "</section>";
    h += '<div class="acts"><button class="btn btn--primary btn--xl" data-act="back">' + ic("check") + "C'est noté</button>" + (P().liste.length > 1 ? '<button class="btn btn--ghost" data-act="projet-del" data-id="' + p.id + '">Supprimer ce projet</button>' : "") + "</div>";
    return h;
  }

  /* ---------- Le cerveau ---------- */
  var FILTRES_T = [["", "Tout"], ["prerequis", "Obligatoires"], ["seuil", "Chiffres"], ["methode", "Méthodes"], ["piege", "Pièges"], ["outil", "Outils"]];
  function listeRegles() {
    var q = UI.q.trim(), rs = q ? M.chercher(BR, q).regles : BR.regles.slice();
    if (UI.fm) rs = rs.filter(function (r) { return r.m.indexOf(UI.fm) >= 0; });
    if (UI.ft) rs = rs.filter(function (r) { return UI.ft === "prerequis" ? r.force === "prerequis" : r.type === UI.ft; });
    if (!rs.length) return '<div class="empty">' + ic("search", "xl") + "<h2>Rien trouvé</h2><p>Essaie un autre mot, ou enlève un filtre.</p></div>";
    if (q) return '<p class="fine">' + plur(rs.length, "règle trouvée", "règles trouvées") + '</p><div class="rules">' + rs.slice(0, 60).map(regleHTML).join("") + "</div>";
    return [["prerequis", "Obligatoires"], ["conseil", "Conseils"], ["repere", "Repères"]].map(function (g) {
      var l = rs.filter(function (r) { return r.force === g[0]; });
      if (!l.length) return "";
      var max = UI.tout[g[0]] ? l.length : 30;
      return '<h2 class="sec">' + g[1] + '<span class="fold__n">' + l.length + '</span></h2><div class="rules">' + l.slice(0, max).map(regleHTML).join("") + "</div>" +
        (l.length > max ? '<button class="btn btn--soft" data-act="tout" data-g="' + g[0] + '">Afficher les ' + (l.length - max) + " autres</button>" : "");
    }).join("");
  }
  function filtres() {
    var ms = BR.missions.filter(function (m) { return m.nb; });
    return '<div class="chips" role="group" aria-label="Filtrer par sujet"><button class="chipb' + (!UI.fm ? " is-on" : "") + '" data-act="fm" data-v="">Tout</button>' + ms.map(function (m) { return '<button class="chipb' + (UI.fm === m.id ? " is-on" : "") + '" data-act="fm" data-v="' + m.id + '">' + esc(m.court) + "<i>" + m.nb + "</i></button>"; }).join("") + "</div>" +
      '<div class="chips chips--t" role="group" aria-label="Filtrer par type">' + FILTRES_T.map(function (f) { return '<button class="chipb chipb--t' + (UI.ft === f[0] ? " is-on" : "") + '" data-act="ft" data-v="' + f[0] + '">' + f[1] + "</button>"; }).join("") + "</div>";
  }
  function vCerveau() {
    var h = top(BRAND, '<button class="ib" data-act="export" aria-label="Exporter le cerveau">' + ic("share") + "</button>" + REFRESH);
    h += '<header class="phead"><h1 class="screen-title">Le cerveau</h1><p class="sub">Ce que la formation t\'a appris, règle par règle. Rien d\'inventé : chaque règle renvoie à sa vidéo.</p></header>';
    if (!BR) return h + errorBox("Le cerveau ne se charge pas.");
    var nobl = BR.regles.filter(function (r) { return r.force === "prerequis"; }).length;
    h += '<section class="stats" aria-label="Le cerveau en chiffres"><div class="stat"><b>' + BR.regles.length + '</b><span><i class="dot dot--brand"></i>règles</span></div><div class="stat"><b>' + nobl + '</b><span><i class="dot dot--rose"></i>obligatoires</span></div><div class="stat"><b>' + Object.keys(BR.lecons).length + '</b><span><i class="dot dot--ok"></i>leçons</span></div></section>';
    h += '<div class="duo"><button class="tilebtn" data-act="go" data-h="seuils">' + ic("hash") + '<b>Les chiffres clés</b><span>Tous les seuils en un tableau</span></button><button class="tilebtn tilebtn--rose" data-act="go" data-h="verifier">' + ic("shield") + "<b>Vérifier ma niche</b><span>Mes chiffres face aux règles</span></button></div>";
    h += '<label class="search">' + ic("search", "sm") + '<input type="search" data-in="q" placeholder="Chercher : CPC, marge, collection…" value="' + esc(UI.q) + '" autocomplete="off" enterkeyhint="search" aria-label="Chercher dans le cerveau"></label>';
    h += '<div id="filt">' + filtres() + '</div><div id="res" class="stack">' + listeRegles() + "</div>";
    if (BR.nuances.length) h += '<details class="fold fold--plain"><summary>' + ic("scale", "sm") + '<span class="fold__t">Nuances entre leçons</span><span class="fold__n">' + BR.nuances.length + "</span>" + ic("down", "fold__chev") + '</summary><div class="fold__b"><ul class="nuances">' + BR.nuances.map(function (n) { return "<li><b>" + fmt(n.t) + "</b><p>" + fmt(n.note) + '</p><span class="rule__id">' + n.ids.join(" · ") + (n.c ? " · lecture de Claude" : "") + "</span></li>"; }).join("") + "</ul></div></details>";
    return h;
  }
  function sheetExport() {
    openSheet("Exporter le cerveau",
      '<button class="opt" data-act="exp" data-f="md">' + ic("md") + '<span class="opt__main"><span class="opt__t">Dossier complet (Markdown)</span><span class="opt__d">Prompt maître, règles, chiffres, nuances, sources, historique</span></span></button>' +
      '<button class="opt" data-act="exp" data-f="json">' + ic("layers") + '<span class="opt__main"><span class="opt__t">Données structurées (JSON)</span><span class="opt__d">Une règle = un objet, pour un autre outil ou une autre IA</span></span></button>' +
      '<button class="opt" data-act="exp" data-f="copie">' + ic("copy") + '<span class="opt__main"><span class="opt__t">Copier le dossier complet</span><span class="opt__d">À coller dans les documents d\'un projet Claude</span></span></button>');
  }
  function vSeuils() {
    var h = top('<span class="top__t">Les chiffres clés</span>');
    h += '<header class="phead"><h1 class="ptitle">Les chiffres clés</h1><p class="sub">Tous les seuils donnés par le formateur. Touche une ligne pour ouvrir la règle.</p></header>';
    (BR.validations || []).forEach(function (v) {
      var T = M.tableauSeuils(BR, v.id);
      if (!T.lignes.length) return;
      var cols = T.profils.concat([["tous", "Toujours"]]);
      h += '<div class="tbl tbl--seuils"><table><thead><tr><th scope="col">Critère</th>' + cols.map(function (c) { return '<th scope="col">' + esc(c[1]) + "</th>"; }).join("") + "</tr></thead><tbody>" +
        T.lignes.map(function (l) {
          return '<tr><th scope="row">' + esc(l.critere) + "</th>" + cols.map(function (c) {
            return "<td>" + ((l.cases[c[0]] || []).map(function (x) { return '<button class="cell cell--' + x.force + '" data-act="regle" data-id="' + x.id + '">' + fmt(x.court) + (c[0] === "tous" && x.ctx ? "<small>" + fmt(x.ctx) + "</small>" : "") + "</button>"; }).join("") || '<span class="cell cell--vide">—</span>') + "</td>";
          }).join("") + "</tr>";
        }).join("") + "</tbody></table></div>";
    });
    var autres = BR.regles.filter(function (r) { return r.seuil && !r.seuil.mes; });
    if (autres.length) h += '<h2 class="sec">Autres chiffres<span class="fold__n">' + autres.length + '</span></h2><div class="rules">' + autres.map(regleHTML).join("") + "</div>";
    h += '<p class="fine center">Un chiffre en gras foncé est un prérequis du formateur ; les autres sont des conseils.</p><button class="btn btn--primary btn--xl" data-act="go" data-h="verifier">' + ic("shield") + "Vérifier ma niche avec ces chiffres</button>";
    return h;
  }
  var RES = { ok: "Validé", haut: "Au-dessus de la fourchette", ko: "Non validé", vide: "À renseigner", opt: "Peut mieux faire" };
  function resVerif() {
    var c = cible(), prof = c.type || "classique", E = M.evaluer(BR, "niche", prof, c.mes, c.coches), k = E.comptes, V = M.VERDICTS[E.verdict];
    var h = '<h2 class="sec">Face aux règles du formateur</h2><ul class="list vlist">' + E.lignes.map(function (l) {
      return '<li><button class="row vrow" data-act="regle" data-id="' + l.id + '"><span class="vdot vdot--' + l.res + '"></span><span class="row__main"><span class="row__t">' + esc(l.critere) + " : " + fmt(l.regle) + '</span><span class="row__s">' + (l.res === "vide" ? "À renseigner" : fmt("Toi : " + l.valeurTexte + " · " + RES[l.res])) + (l.force === "prerequis" ? "" : " · conseil") + "</span></span>" + ic("chev", "sm") + "</button></li>";
    }).join("") + "</ul>";
    if (E.manuels.length) h += '<h2 class="sec">À vérifier toi-même</h2><ul class="list">' + E.manuels.map(function (x) {
      return '<li><button class="row chk' + (x.fait ? " is-on" : "") + '" data-act="coche" data-id="' + x.id + '" aria-pressed="' + x.fait + '"><span class="chk__b">' + ic("check", "xs") + '</span><span class="row__main"><span class="row__t">' + fmt(x.check) + '</span><span class="row__s">' + (x.force === "prerequis" ? "Obligatoire" : "Conseil") + " · " + x.id + "</span></span></button></li>";
    }).join("") + "</ul>";
    h += '<section class="verd verd--' + E.verdict + '"><p class="verd__k">Verdict</p><p class="verd__t">' + V[0] + '</p><p class="verd__d">' + V[1] + '</p><div class="verd__n"><span><b>' + k.conformes + "</b> sur " + k.evalues + " conformes</span><span><b>" + k.evalues + "</b> sur " + k.total + " renseignés</span><span><b>" + k.bloquants + "</b> bloquant" + (k.bloquants > 1 ? "s" : "") + "</span></div></section>";
    h += '<p class="fine center">Chiffres saisis par toi, pas vérifiés par l\'appli. Un bon verdict n\'est pas une promesse de ventes.</p>';
    return h;
  }
  function vVerifier() {
    var c = cible(), prof = c.type || "classique", val = BR.validations[0], E = M.evaluer(BR, "niche", prof, c.mes, c.coches);
    var h = top('<span class="top__t">Vérifier ma niche</span>');
    h += '<header class="phead"><h1 class="ptitle">Vérifier ma niche</h1><p class="sub">Tape tes chiffres : l\'appli les compare aux seuils du formateur, règle par règle.</p></header>';
    h += barreProjet() + seg("vp", val.profils, prof);
    h += '<section class="card form form--2">' + E.saisies.map(function (k) {
      var d = BR.mesures[k];
      return '<label class="fld"><span>' + esc(d.l) + '</span><span class="field__w"><input type="text" inputmode="decimal" autocomplete="off" data-mes="' + k + '" value="' + esc(c.mes[k] == null ? "" : c.mes[k]) + '" aria-label="' + esc(d.l) + '">' + (d.u ? "<em>" + esc(d.u) + "</em>" : "") + "</span>" + (d.aide ? "<small>" + fmt(d.aide) + "</small>" : "") + "</label>";
    }).join("") + "</section>";
    h += '<div id="vres" class="stack">' + resVerif() + "</div>";
    h += '<button class="btn btn--primary btn--xl" data-act="cp" data-p="verif">' + ic("copy") + "Copier le prompt d'audit avec mes chiffres</button>";
    h += '<p class="fine center">Claude relève alors les vrais chiffres (Semrush, annonces Google) et te dit quoi corriger.</p>';
    return h;
  }

  /* ---------- La leçon : 4 onglets ---------- */
  var TABOF = { chiffres: "c", tableau: "c", pluscons: "c", mots: "c", versus: "c", etapes: "p", pieges: "p", outils: "p", calcul: "p", copier: "p", lm: "p", quiz: "m", verifier: "m" };
  var LTABS = [["c", "Comprendre", "bulb"], ["p", "Pratiquer", "list"], ["m", "Mémoriser", "quiz"], ["x", "Prompt", "bolt"]];
  function panPrompt(j, regles) {
    var o = UI.lp[j.id] || "appliquer", R = faire("lecon:" + j.id);
    return barreProjet() + seg("lp:" + j.id, [["appliquer", "Appliquer à mon projet"], ["entrainer", "M'entraîner"]], o) +
      '<button class="btn btn--primary btn--xl" data-act="cp" data-p="lecon:' + j.id + '">' + ic("copy") + "Copier le prompt de la leçon</button>" +
      '<div class="now__row now__row--ink"><button class="lnk" data-act="voir" data-p="lecon:' + j.id + '">Voir le prompt</button><span>' + fmt("≈ " + M.nf(R.meta.tokens) + " tokens") + "</span></div>" +
      '<h2 class="sec">Ce que le cerveau retient de cette leçon<span class="fold__n">' + regles.length + '</span></h2><div class="rules">' + M.trier(regles).map(regleHTML).join("") + "</div>";
  }
  function sheetRegle(id) {
    var r = null;
    BR.regles.forEach(function (x) { if (x.id === id) r = x; });
    if (r) openSheet("La règle", '<div class="rules">' + regleHTML(r).replace("<details", "<details open") + "</div>");
  }
  function majCerveau() {
    var f = document.getElementById("filt"), r = document.getElementById("res");
    if (f) f.innerHTML = filtres();
    if (r) r.innerHTML = listeRegles();
  }

  /* ---------- Démarrage ---------- */
  function prefetch() {
    var missing = fiches().filter(function (id) { return !LES[id]; });
    if (!missing.length) return;
    Promise.all(missing.map(function (id) { return getLesson(id).catch(function () {}); })).then(function () {
      $nav.innerHTML = navHTML(TAB_DE[parse().v] || "");
    });
  }
  function start() {
    $app.innerHTML = top(BRAND) + LOADING;
    Promise.all([loadCat(), loadBrain().catch(function () { BR = null; })]).then(function () {
      lastCheck = Date.now();
      if (versionCheck()) return;
      render(true);
      setTimeout(prefetch, 600);
    }, function () {
      $app.innerHTML = top(BRAND) + errorBox("Impossible de charger tes formations.");
    });
  }
  start();
  window.__FM = { state: function () { return S; }, cat: function () { return CAT; }, toMD: function (id) { return LES[id] ? toMD(LES[id]) : ""; }, refresh: refresh, cerveau: function () { return BR; }, prompt: function (p) { return faire(p); } };
})();
