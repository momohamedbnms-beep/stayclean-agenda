/* Mes Formations (v2, 18/12/2026)
   La formation module par module ; chaque leçon s'affiche dans l'appli : l'idée clé, l'essentiel en 30 secondes,
   puis des blocs qui s'ouvrent et se ferment (chiffres, étapes, pièges, outils, quiz…).
   - Contenu : formation/catalogue.json (modules, leçons, fiches prêtes) et formation/lecons/<id>.json, lus sur le réseau
     à chaque ouverture (cache « no-cache » : toujours la dernière version, hors ligne grâce au service worker).
   - Bouton « Actualiser » + vérification au retour dans l'appli : une nouvelle fiche publiée apparaît toute seule.
   - Sur l'appareil seulement (localStorage « fm.state.v1 ») : statut de chaque leçon, révisions, calculateur.
   - Résumé de la carte de l'accueil : « fm.summary.v1 ». Rien n'est lu ni écrit dans l'agenda ni dans Supabase. */
(function () {
  "use strict";
  var APP = "2026-12-18c";
  var KEY = "fm.state.v1";

  var $app = document.getElementById("app");
  var $nav = document.getElementById("nav");
  var $sheet = document.getElementById("sheet");
  var $toasts = document.getElementById("toasts");

  /* ---------- État sur l'appareil ---------- */
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } }
  var S = load();
  function norm() { S.s = S.s || {}; S.cards = S.cards || {}; S.calc = S.calc || {}; }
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
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>'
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
    try { localStorage.setItem("fm.summary.v1", JSON.stringify({ at: Date.now(), fiches: f.length, maitrise: nd, total: ALL.length, last: S.last || "" })); } catch (e) {}
  }

  /* ---------- Navigation ---------- */
  function parse() {
    var h = location.hash.replace(/^#\/?/, ""), m;
    if ((m = /^m\/(\d+)$/.exec(h))) return { v: "mod", n: +m[1] };
    if ((m = /^l\/(M\d{2}-L\d{2})$/.exec(h))) return { v: "les", id: m[1] };
    if (h === "essentiels") return { v: "ess" };
    if (h === "reviser") return { v: "rev" };
    return { v: "home" };
  }
  function go(h) { closeSheet(); history.pushState({ fm: 1 }, "", "#/" + h); render(true); }
  function tab(h) { closeSheet(); history.replaceState(history.state, "", "#/" + h); render(true); }
  function back() {
    var r = parse();
    if (r.v === "home" || r.v === "ess" || r.v === "rev") { location.href = "./"; return; }
    if (history.state && history.state.fm) { history.back(); return; }
    var l = r.v === "les" && BYID[r.id];
    history.replaceState(null, "", l ? "#/m/" + l.m.n : "#/");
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
  function vHome() {
    var F = CAT.formation, f = fiches(), nd = f.filter(function (id) { return stOf(id) === "done"; }).length;
    var h = top(BRAND, REFRESH);
    h += '<section class="hero"><div><p class="hero__k">Ma formation</p><h1 class="hero__t">' + esc(F.t) + '</h1><p class="hero__n">' + esc(F.by) + '</p></div><div class="hero__art" aria-hidden="true">' + ic("cap", "xl") + "</div></section>";
    h += '<section class="stats" aria-label="Où j\'en suis">' +
      '<div class="stat"><b>' + f.length + '</b><span><i class="dot dot--brand"></i>' + (f.length > 1 ? "fiches" : "fiche") + "</span></div>" +
      '<div class="stat"><b>' + nd + '</b><span><i class="dot dot--ok"></i>' + (nd > 1 ? "maîtrisées" : "maîtrisée") + "</span></div>" +
      '<div class="stat"><b>' + (F.vus || 0) + '</b><span><i class="dot dot--rose"></i>vues / ' + F.total + "</span></div></section>";
    var r = resume();
    if (r) h += r;
    h += '<h2 class="sec">Les modules</h2><ul class="list">' + CAT.modules.map(mRow).join("") + "</ul>";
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
    h += '<header class="phead"><h1 class="screen-title">Les essentiels</h1><p class="sub">Ce qui compte le plus pour Lampe et Maison, dans l\'ordre de la formation.</p></header>';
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
    var h = top('<span class="top__t">' + modLabel(l.m) + " · Leçon " + l.i + "</span>", '<button class="ib" data-act="menu" data-id="' + j.id + '" aria-label="Exporter : PDF, Markdown">' + ic("more") + "</button>");
    h += '<p class="print-head">' + esc(CAT.formation.t) + " · " + modLabel(l.m) + " · Leçon " + l.i + " · « " + esc(j.video) + " »</p>";
    h += '<header class="lhead"><p class="lhead__k">' + esc(l.m.court) + '</p><h1 class="ptitle">' + fmt(j.titre) + "</h1>" +
      '<div class="lmeta"><span>' + ic("play", "sm") + esc(j.duree) + " de vidéo</span><span>" + ic("clock", "sm") + (f.min || 3) + " min de lecture</span></div>" +
      '<button class="stpill" data-act="status" data-id="' + j.id + '" aria-label="Changer le statut">' + stIcon(j.id, true) + esc(ST[st].l) + ic("down", "sm") + "</button></header>";
    h += '<section class="idea"><p class="idea__k">' + ic("bulb", "sm") + "L'idée clé</p><p class=\"idea__t\">" + fmt(j.idee) + "</p></section>";
    h += '<section class="bref" aria-label="En 30 secondes"><h2 class="card__h">En 30 secondes</h2><ul>' + j.bref.map(function (b) { return '<li><span class="bref__e" aria-hidden="true">' + esc(b[0]) + "</span><span>" + fmt(b[1]) + "</span></li>"; }).join("") + "</ul></section>";
    h += '<div class="folds">' + j.blocs.map(block).join("") + "</div>";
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
  function navHTML(active) {
    var due = 0;
    try { due = dueCards().length; } catch (e) {}
    return '<div class="nav__bar">' + [["", "Modules", "grid"], ["essentiels", "Essentiels", "star"], ["reviser", "Réviser", "cards"]].map(function (t) {
      return '<button class="nav__tab' + (active === t[0] ? " is-active" : "") + '" data-act="tab" data-h="' + t[0] + '"' + (active === t[0] ? ' aria-current="page"' : "") + ">" + ic(t[2]) + "<span>" + t[1] + "</span>" +
        (t[0] === "reviser" && due ? '<span class="nav__badge">' + due + "</span>" : "") + "</button>";
    }).join("") + "</div>";
  }
  function setNav(active) {
    if (active == null) { $nav.hidden = true; document.body.classList.remove("has-nav"); return; }
    $nav.innerHTML = navHTML(active); $nav.hidden = false; document.body.classList.add("has-nav");
  }
  function after() {
    [].forEach.call($app.querySelectorAll(".mbar"), function (b) {
      b.children[0].style.width = Math.max(0, Math.min(1, +b.dataset.a)) * 100 + "%";
      b.children[1].style.width = Math.max(0, Math.min(1, +b.dataset.b)) * 100 + "%";
    });
    [].forEach.call($app.querySelectorAll("[data-calc]"), calcRun);
  }
  function show(html, scrollTop) { $app.innerHTML = html; after(); if (scrollTop) window.scrollTo(0, 0); }
  var LOADING = '<div class="loading"><span class="spin"></span>Chargement…</div>';
  function render(scrollTop) {
    if (!CAT) return;
    var r = parse();
    if (r.v === "les") {
      setNav(null);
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
    if (r.v === "mod") { setNav(null); document.title = "Module " + r.n + " · Mes Formations"; return show(vModule(r.n), scrollTop); }
    document.title = "Mes Formations · StayClean";
    if (r.v === "rev") {
      setNav("reviser");
      var missing = fiches().filter(function (id) { return !LES[id]; });
      if (missing.length) {
        show(top(BRAND) + LOADING, scrollTop);
        Promise.all(missing.map(function (id) { return getLesson(id).catch(function () {}); })).then(function () { if (parse().v === "rev") { show(vRev(), false); setNav("reviser"); } });
        return;
      }
      return show(vRev(), scrollTop);
    }
    if (r.v === "ess") { setNav("essentiels"); return show(vEss(), scrollTop); }
    setNav("");
    show(vHome(), scrollTop);
  }
  function errorBox(msg) {
    return '<div class="empty">' + ic("refresh", "xl") + "<h2>" + esc(msg) + '</h2><p>Vérifie ta connexion, puis réessaie.</p><button class="btn btn--primary" data-act="retry">' + ic("refresh", "sm") + "Réessayer</button></div>";
  }

  /* ---------- Feuilles du bas et bulles ---------- */
  var lastFocus = null;
  function openSheet(title, body) {
    lastFocus = document.activeElement;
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
    var before = fiches(), build = CAT && CAT.build;
    try { if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) navigator.serviceWorker.getRegistration().then(function (r) { if (r) r.update(); }).catch(function () {}); } catch (e) {}
    loadCat().then(function () {
      lastCheck = Date.now();
      if (versionCheck()) return;
      var nouv = fiches().filter(function (x) { return before.indexOf(x) < 0; });
      if (CAT.build !== build) { LES = {}; if (parse().v !== "les") render(false); setTimeout(prefetch, 300); }
      if (nouv.length) toast(nouv.length > 1 ? nouv.length + " nouvelles fiches" : "Nouvelle fiche : " + CAT.fiches[nouv[0]].titre);
      else if (manual) toast("Tout est à jour · " + plur(fiches().length, "fiche", "fiches"));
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
      case "retry": start(); break;
    }
  });
  document.addEventListener("input", function (e) {
    var root = e.target.closest && e.target.closest("[data-calc]");
    if (!root) return;
    S.calc[e.target.dataset.c] = e.target.value;
    calcRun(root);
    clearTimeout(input.t); input.t = setTimeout(save, 400);
  });
  function input() {}
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeSheet(); });
  window.addEventListener("storage", function (e) { if (e.key === KEY) { S = load(); norm(); render(false); } });

  /* ---------- Démarrage ---------- */
  function prefetch() {
    var missing = fiches().filter(function (id) { return !LES[id]; });
    if (!missing.length) return;
    Promise.all(missing.map(function (id) { return getLesson(id).catch(function () {}); })).then(function () {
      var v = parse().v;
      if (!$nav.hidden) $nav.innerHTML = navHTML(v === "ess" ? "essentiels" : v === "rev" ? "reviser" : "");
    });
  }
  function start() {
    $app.innerHTML = top(BRAND) + LOADING;
    loadCat().then(function () {
      lastCheck = Date.now();
      if (versionCheck()) return;
      render(true);
      setTimeout(prefetch, 600);
    }, function () {
      $app.innerHTML = top(BRAND) + errorBox("Impossible de charger tes formations.");
    });
  }
  start();
  window.__FM = { state: function () { return S; }, cat: function () { return CAT; }, toMD: function (id) { return LES[id] ? toMD(LES[id]) : ""; }, refresh: refresh };
})();
