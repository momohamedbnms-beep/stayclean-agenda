/* Mes Formations (18/12/2026)
   Fiches de cours vidéo par vidéo, rangées par module, avec l'importance de chaque leçon.
   Données de la formation : formation/data.js (statique). Fiches : formation/fiches/<formation>/.
   Ce que tu notes (statut de chaque leçon, dernière fiche ouverte) reste sur cet appareil : localStorage « fm.state.v1 ».
   Le résumé de la carte de l'accueil est écrit dans « fm.summary.v1 ». Rien n'est lu ni écrit dans l'agenda. */
(function () {
  "use strict";
  var D = window.FM_DATA || { formations: [], fiches: {} };
  var KEY = "fm.state.v1";
  var STATUTS = [
    ["todo", "⚪", "À étudier"],
    ["learn", "🔵", "En apprentissage"],
    ["practice", "🟠", "À pratiquer"],
    ["done", "🟢", "Maîtrisé"],
    ["review", "🟣", "À réviser"]
  ];
  var PRIO = { 3: ["🔴", "Essentiel"], 2: ["🟠", "Important"], 1: ["⚪", "Bonus"] };

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} writeSummary(); }
  var S = load(); S.s = S.s || {}; S.tab = S.tab || "dossiers"; S.bonusOpen = !!S.bonusOpen;

  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function norm(t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }

  var F = D.formations[0];
  var FICHES = (D.fiches && F && D.fiches[F.id]) || {};
  var ALL = []; // toutes les leçons, avec leur module
  if (F) F.modules.forEach(function (m) { m.l.forEach(function (l, i) { l.m = m; l.i = i + 1; ALL.push(l); }); });
  function byId(id) { for (var i = 0; i < ALL.length; i++) if (ALL[i].id === id) return ALL[i]; return null; }
  function statut(id) { return S.s[id] || "todo"; }
  function stInfo(id) { var k = statut(id); for (var i = 0; i < STATUTS.length; i++) if (STATUTS[i][0] === k) return STATUTS[i]; return STATUTS[0]; }
  function fiche(id) { return FICHES[id] || null; }
  function ficheUrl(id, ext) { var f = fiche(id); return f ? "formation/fiches/" + F.id + "/" + f.slug + "." + ext : ""; }

  function writeSummary() {
    if (!F) return;
    var nf = 0, nd = 0;
    ALL.forEach(function (l) { if (fiche(l.id)) nf++; if (statut(l.id) === "done") nd++; });
    try { localStorage.setItem("fm.summary.v1", JSON.stringify({ at: Date.now(), fiches: nf, maitrise: nd, total: ALL.length, last: S.last || "" })); } catch (e) {}
  }

  /* ---------- Rendu ---------- */
  var app = document.getElementById("app");
  function route() { var h = location.hash.replace(/^#\/?/, ""); var m = /^m\/(\d+)$/.exec(h); return m ? { mod: +m[1] } : {}; }

  function hero(title, eb, by, withStats) {
    var h = '<header class="hero"><div class="top"><button class="back" data-act="back" aria-label="Retour">‹</button><span class="eb">' + esc(eb) + "</span></div>" +
      "<h1>" + esc(title) + '</h1><div class="by">' + esc(by) + "</div>";
    if (withStats) {
      var nf = 0, nd = 0; ALL.forEach(function (l) { if (fiche(l.id)) nf++; if (statut(l.id) === "done") nd++; });
      h += '<div class="stats"><div><b>' + nf + '</b><span>fiche' + (nf > 1 ? "s" : "") + " sur " + ALL.length + '</span></div><div><b>' + nd + '</b><span>maîtrisée' + (nd > 1 ? "s" : "") + '</span></div><div><b>' + (F.vuPlateforme || 0) + "</b><span>vues sur la plateforme</span></div></div>";
    }
    return h + "</header>";
  }

  function lessonRow(l, showMod) {
    var st = stInfo(l.id), f = fiche(l.id), p = PRIO[l.p];
    var ch = '<span class="chip c-p' + l.p + '">' + p[0] + " " + p[1] + "</span>";
    if (f) ch += '<span class="chip c-fiche">📄 Fiche</span>';
    if (l.quiz) ch += '<span class="chip c-quiz">Quiz</span>';
    if (l.vu) ch += '<span class="chip c-vu">✓ Vue</span>';
    return '<button class="les' + (f ? " has" : "") + '" data-act="lesson" data-id="' + l.id + '">' +
      '<span class="st" title="' + esc(st[2]) + '">' + st[1] + '</span><span class="bd"><span class="cd">' + l.id + (showMod ? " · " + esc(l.m.t) : "") + '</span><span class="tt">' + esc(l.t) + '</span><span class="ch">' + ch + "</span></span>" +
      (f ? '<span class="go">›</span>' : "") + "</button>";
  }

  function nextBlock() {
    var l = S.last && byId(S.last);
    var k = "Reprendre";
    if (!l || !fiche(l.id)) {
      var best = null;
      ALL.forEach(function (x) { if (fiche(x.id) && statut(x.id) !== "done" && (!best || x.p > best.p)) best = x; });
      l = best; k = "Fiche à étudier";
    }
    if (!l) return "";
    return '<button class="next" data-act="lesson" data-id="' + l.id + '"><span class="ic">📖</span><span><span class="k">' + k + '</span><span class="t">' + l.id + " · " + esc(l.t) + '</span></span><span class="go">›</span></button>';
  }

  function viewHome() {
    var q = norm(S.q);
    var h = hero(F.t, "Mes formations", F.by, true) + nextBlock();
    h += '<div class="seg" role="tablist">' + [["dossiers", "Dossiers"], ["importance", "Par importance"], ["fiches", "Mes fiches"]].map(function (t) {
      return '<button data-act="tab" data-tab="' + t[0] + '" class="' + (S.tab === t[0] ? "on" : "") + '">' + t[1] + "</button>";
    }).join("") + "</div>";
    h += '<input class="search" id="q" type="search" placeholder="Chercher une leçon…" value="' + esc(S.q || "") + '" autocomplete="off">';

    if (q) {
      var res = ALL.filter(function (l) { return norm(l.t + " " + l.m.t + " " + l.id).indexOf(q) >= 0; });
      h += res.length ? '<div class="list">' + res.map(function (l) { return lessonRow(l, true); }).join("") + "</div>" : '<div class="empty">Aucune leçon trouvée.</div>';
    } else if (S.tab === "importance") {
      [3, 2, 1].forEach(function (p) {
        var ls = ALL.filter(function (l) { return l.p === p; });
        var open = p !== 1 || S.bonusOpen;
        h += '<div class="group">' + PRIO[p][0] + " " + PRIO[p][1] + " · " + ls.length + (p === 1 ? '<button data-act="bonus">' + (open ? "Replier" : "Afficher") + "</button>" : "") + "</div>";
        if (open) h += '<div class="list">' + ls.map(function (l) { return lessonRow(l, true); }).join("") + "</div>";
      });
      h += '<p class="legend">L\'importance est une suggestion pour Lampe et Maison (Google Shopping + référencement). Ordre de la formation à l\'intérieur de chaque groupe.</p>';
    } else if (S.tab === "fiches") {
      var fs = ALL.filter(function (l) { return fiche(l.id); });
      h += fs.length ? '<div class="list">' + fs.map(function (l) { return lessonRow(l, true); }).join("") + "</div>" : '<div class="empty">Aucune fiche pour l\'instant.</div>';
      h += '<p class="legend">Nouvelle fiche : colle la transcription de la vidéo dans Claude (projet ecom) et écris « fiche suivante ».</p>';
    } else {
      F.modules.forEach(function (m) {
        var n = m.l.length, nf = 0, nd = 0;
        m.l.forEach(function (l) { if (fiche(l.id)) nf++; if (statut(l.id) === "done") nd++; });
        var p = PRIO[m.p];
        h += '<button class="folder p' + m.p + '" data-act="mod" data-n="' + m.n + '"><span class="row1"><span class="num">M' + pad(m.n) + '</span><span class="tt">' + esc(m.t) + '</span></span>' +
          '<span class="meta"><span class="chip c-p' + m.p + '">' + p[0] + " " + p[1] + "</span><span>" + n + " leçon" + (n > 1 ? "s" : "") + "</span>" + (nf ? "<span>· " + nf + " fiche" + (nf > 1 ? "s" : "") + "</span>" : "") + (nd ? "<span>· " + nd + " maîtrisée" + (nd > 1 ? "s" : "") + "</span>" : "") + "</span>" +
          '<span class="bar" data-done="' + (nd / n) + '" data-fiche="' + (Math.max(0, nf - nd) / n) + '"><i class="b-done"></i><i class="b-fiche"></i></span></button>';
      });
      h += '<p class="legend">Barre : vert = maîtrisé, bleu = fiche faite. Couleur du bord : 🔴 essentiel, 🟠 important, ⚪ bonus.</p>';
    }
    return h;
  }

  function viewModule(n) {
    var m = null; F.modules.forEach(function (x) { if (x.n === n) m = x; });
    if (!m) { location.hash = ""; return viewHome(); }
    var p = PRIO[m.p];
    var h = hero(m.t, "Module " + pad(m.n) + " · " + F.t, m.l.length + " leçons", false);
    h += '<div class="mhead"><span class="chip c-p' + m.p + '">' + p[0] + " " + p[1] + '</span><div class="why">' + esc(m.why || "") + "</div></div>";
    h += '<div class="list">' + m.l.map(function (l) { return lessonRow(l, false); }).join("") + "</div>";
    return h;
  }

  function render() {
    if (!F) { app.innerHTML = '<div class="empty">Aucune formation.</div>'; return; }
    var r = route();
    var y = window.scrollY;
    app.innerHTML = r.mod != null ? viewModule(r.mod) : viewHome();
    [].forEach.call(app.querySelectorAll(".bar"), function (b) {
      b.children[0].style.width = (parseFloat(b.dataset.done) * 100) + "%";
      b.children[1].style.width = (parseFloat(b.dataset.fiche) * 100) + "%";
    });
    var q = document.getElementById("q");
    if (q) q.addEventListener("input", function () { S.q = q.value; var pos = q.selectionStart; render(); var q2 = document.getElementById("q"); if (q2) { q2.focus(); try { q2.setSelectionRange(pos, pos); } catch (e) {} } });
    return y;
  }

  /* ---------- Feuille d'une leçon ---------- */
  var layer = document.getElementById("sheet");
  function openLesson(id) {
    var l = byId(id); if (!l) return;
    var f = fiche(id), p = PRIO[l.p];
    var h = '<div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(l.t) + '"><div class="grab"></div>' +
      '<div class="cd">' + l.id + " · MODULE " + pad(l.m.n) + " · " + esc(l.m.t.toUpperCase()) + "</div><h2>" + esc(l.t) + "</h2>" +
      '<span class="chip c-p' + l.p + '">' + p[0] + " " + p[1] + "</span>" + (l.vu ? ' <span class="chip c-vu">✓ Vue sur la plateforme</span>' : "") +
      '<div class="why">' + esc(l.m.why || "") + "</div>";
    if (f) {
      h += '<div class="btns"><a class="bt main" data-act="open" data-id="' + id + '" href="' + ficheUrl(id, "html") + '">📖 Ouvrir la fiche' + (f.min ? " · " + f.min + " min" : "") + "</a>" +
        '<div class="bt-row"><a class="bt" href="' + ficheUrl(id, "pdf") + '" target="_blank" rel="noopener">PDF</a><a class="bt" href="' + ficheUrl(id, "md") + '" target="_blank" rel="noopener" download>Markdown</a></div></div>';
    } else {
      var phrase = "Fais la fiche de " + l.id + " (" + l.t + ") et range-la dans Mes Formations.";
      h += '<div class="nof"><b>Pas encore de fiche</b>Copie la transcription de cette vidéo sur la plateforme, colle-la dans Claude (projet ecom) avec cette phrase :<br><i>« ' + esc(phrase) + ' »</i><br><button class="copy" data-act="copy" data-txt="' + esc(phrase) + '">Copier la phrase</button></div>';
    }
    h += '<div class="lbl">Mon statut</div><div class="stl">' + STATUTS.map(function (s) {
      return '<button data-act="status" data-id="' + id + '" data-s="' + s[0] + '" class="' + (statut(id) === s[0] ? "on" : "") + '"><span>' + s[1] + "</span>" + s[2] + "</button>";
    }).join("") + '</div><button class="close" data-act="close">Fermer</button></div>';
    layer.innerHTML = h; layer.hidden = false;
  }
  function closeSheet() { layer.hidden = true; layer.innerHTML = ""; }

  var tt;
  function toast(t) { var el = document.getElementById("toast"); el.textContent = t; el.hidden = false; clearTimeout(tt); tt = setTimeout(function () { el.hidden = true; }, 1600); }

  /* ---------- Actions ---------- */
  document.addEventListener("click", function (e) {
    if (e.target === layer) { closeSheet(); return; }
    var b = e.target.closest("[data-act]"); if (!b) return;
    var a = b.dataset.act;
    if (a === "back") {
      if (route().mod != null) { history.length > 1 && document.referrer.indexOf(location.host) >= 0 ? history.back() : (location.hash = ""); return; }
      location.href = "./"; return;
    }
    if (a === "tab") { S.tab = b.dataset.tab; S.q = ""; save(); render(); return; }
    if (a === "bonus") { S.bonusOpen = !S.bonusOpen; save(); render(); return; }
    if (a === "mod") { location.hash = "#/m/" + b.dataset.n; return; }
    if (a === "lesson") { openLesson(b.dataset.id); return; }
    if (a === "close") { closeSheet(); return; }
    if (a === "open") { S.last = b.dataset.id; if (statut(S.last) === "todo") S.s[S.last] = "learn"; save(); return; } /* le lien s'ouvre normalement */
    if (a === "status") { S.s[b.dataset.id] = b.dataset.s; if (b.dataset.s === "todo") delete S.s[b.dataset.id]; save(); openLesson(b.dataset.id); render(); toast("Statut enregistré"); return; }
    if (a === "copy") {
      var t = b.dataset.txt;
      var ok = function () { toast("Phrase copiée"); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, function () {});
      return;
    }
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !layer.hidden) closeSheet(); });
  window.addEventListener("hashchange", function () { closeSheet(); render(); window.scrollTo(0, 0); });
  window.addEventListener("pageshow", function () { S = load(); S.s = S.s || {}; S.tab = S.tab || "dossiers"; render(); });

  writeSummary();
  render();
})();
