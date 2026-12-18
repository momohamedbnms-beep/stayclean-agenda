/* Mes Formations v3 — tests du moteur de prompts (node tests/formation/moteur.test.js).
   Lit le cerveau publié (formation/cerveau.json) : rien n'est inventé, tout prompt doit citer ses règles. */
var path = require("path"), fs = require("fs");
var racine = path.join(__dirname, "..", "..");
var M = require(path.join(racine, "formation", "moteur.js"));
var C = JSON.parse(fs.readFileSync(path.join(racine, "formation", "cerveau.json"), "utf8"));
var ok = 0, ko = 0;
function t(nom, cond, extra) { if (cond) ok++; else { ko++; console.log("ÉCHEC " + nom + (extra !== undefined ? " · " + JSON.stringify(extra) : "")); } }
var PROJET = { nom: "Boutique test", site: "exemple.test", niche: "Objets de test", marches: "France", type: "classique", etape: "", objectif: "", produits: "", notes: "", mes: { cpc: "0,31", pa: "20", pv: "60" } };
/* Mêmes interdits que l'outil (formation/outils/formation.py, PRIVE) : le dépôt est public. */
var PRIVE = /(1688|[\w.+-]+@[\w-]+\.[a-z]{2,}|\+32|\b0\d{3}[ .]?\d{2}[ .]?\d{2}[ .]?\d{2}\b)/i;
function propre(nom, txt) {
  t(nom + " : pas de undefined / NaN / [object", !/undefined|NaN|\[object/.test(txt));
  t(nom + " : aucune donnée privée", !PRIVE.test(txt), (PRIVE.exec(txt) || [])[0]);
}
function echo(r) { return r.echo && C.regles.some(function (x) { return x.cle === r.cle && x.principal; }); }
var utiles = C.regles.filter(function (r) { return !M.horsPrompt(C, r) && !echo(r); });

/* 1. Prompt complet : toutes les règles utiles, aucune règle « hors prompt » */
["plan", "audit"].forEach(function (obj) {
  var R = M.construire(C, { cible: "complet", objectif: obj, detail: "complet", conso: "eco", projet: PROJET });
  propre("complet/" + obj, R.texte);
  t("complet/" + obj + " : toutes les règles utiles citées", utiles.every(function (r) { return R.texte.indexOf(r.id) >= 0; }), utiles.filter(function (r) { return R.texte.indexOf(r.id) < 0; }).map(function (r) { return r.id; }).slice(0, 5));
  t("complet/" + obj + " : règles hors prompt absentes", C.regles.filter(function (r) { return M.horsPrompt(C, r); }).every(function (r) { return R.texte.indexOf(r.id) < 0; }));
  t("complet/" + obj + " : méta cohérente", R.meta.regles === utiles.length && R.meta.version === C.v && R.meta.tokens > 0, [R.meta.regles, utiles.length]);
  t("complet/" + obj + " : projet injecté", R.texte.indexOf("Boutique test") >= 0 && R.texte.indexOf("0,31") >= 0);
  t("complet/" + obj + " : garde-fous présents", /Garde-fous/.test(R.texte) && /Format de ta réponse/.test(R.texte));
});
/* 2. Sans projet : universel */
var U = M.construire(C, { cible: "complet", objectif: "plan" });
propre("universel", U.texte);
t("universel : pas de projet", U.texte.indexOf("Boutique test") < 0);
/* 3. Essentiel < complet ; zéro crédit mentionné */
var E = M.construire(C, { cible: "complet", objectif: "plan", detail: "essentiel", conso: "zero" });
t("essentiel plus court", E.meta.car < U.meta.car, [E.meta.car, U.meta.car]);
/* 4. Chaque mission disponible */
C.missions.forEach(function (m) {
  if (m.etat !== "pret" && m.etat !== "partiel") return;
  ["plan", "audit"].forEach(function (obj) {
    var R = M.construire(C, { cible: "mission", mission: m.id, objectif: obj, projet: PROJET });
    propre("mission " + m.id + "/" + obj, R.texte);
    t("mission " + m.id + " : au moins une règle à elle", C.regles.some(function (r) { return r.m.indexOf(m.id) >= 0 && R.texte.indexOf(r.id) >= 0; }));
  });
});
/* 5. Chaque leçon qui a des règles */
Object.keys(C.lecons).forEach(function (id) {
  var siennes = C.regles.filter(function (r) { return r.l === id; });
  if (!siennes.length) return;
  ["appliquer", "entrainer"].forEach(function (obj) {
    var R = M.construire(C, { cible: "lecon", lecon: id, objectif: obj, projet: PROJET });
    propre("leçon " + id + "/" + obj, R.texte);
    if (obj === "appliquer") t("leçon " + id + " : ses règles utiles citées", siennes.filter(function (r) { return !M.horsPrompt(C, r); }).every(function (r) { return R.texte.indexOf(r.id) >= 0; }));
  });
});
/* 6. Nouveautés seules : uniquement les règles de la dernière version */
if (C.versions.length > 1) {
  var der = C.versions[C.versions.length - 1];
  var N = M.construire(C, { cible: "complet", objectif: "maj", depuis: der.v - 1 });
  propre("nouveautés", N.texte);
  var nouvelles = C.regles.filter(function (r) { return r.v === der.v && !M.horsPrompt(C, r); }), anciennes = C.regles.filter(function (r) { return r.v < der.v && !(r.maj && r.maj >= der.v); });
  t("nouveautés : les nouvelles règles y sont", nouvelles.filter(function (r) { return !echo(r); }).every(function (r) { return N.texte.indexOf(r.id) >= 0; }));
  t("nouveautés : pas les anciennes", anciennes.every(function (r) { return N.texte.indexOf(r.id + " ") < 0 && N.texte.indexOf(r.id + "]") < 0 && N.texte.indexOf(r.id + ")") < 0; }));
}
/* 7. Vérifier ma niche */
(C.validations[0].profils || []).forEach(function (pf) {
  var prof = pf[0];
  var vide = M.evaluer(C, "niche", prof, {}, {});
  t("vérif " + prof + " vide → attente ou non évaluable", vide.verdict === "attente" || vide.verdict === "nonevaluable", vide.verdict);
  /* valeurs qui respectent tous les seuils obligatoires de ce profil */
  var val = {}, coches = {};
  vide.manuels.forEach(function (m) { coches[m.id] = 1; });
  C.regles.forEach(function (r) {
    var s = r.seuil;
    if (!s || !s.mes || r.valide !== "niche" || (s.profil && s.profil !== prof) || (r.pour && r.pour.indexOf(prof) < 0) || C.mesures[s.mes].calc) return;
    var x = s.op === "entre" ? (s.v + s.v2) / 2 : s.op === ">=" || s.op === "=" ? s.v : s.op === ">" ? s.v + 1 : s.op === "<=" ? s.v : s.v - 0.05;
    if (r.force === "prerequis" || val[s.mes] === undefined) val[s.mes] = String(x).replace(".", ",");
  });
  val.pa = "20"; val.pv = "80"; /* coefficient 4, marge 75 % */
  var bon = M.evaluer(C, "niche", prof, val, coches);
  t("vérif " + prof + " conforme → go", bon.verdict === "go", [bon.verdict, bon.lignes.filter(function (l) { return l.res === "ko" || (l.res === "vide" && l.force === "prerequis"); }).map(function (l) { return l.id; })]);
  t("vérif " + prof + " : comptes cohérents", bon.comptes.bloquants === 0 && bon.comptes.evalues <= bon.comptes.total);
  var obl = bon.lignes.filter(function (l) { return l.force === "prerequis" && !C.mesures[l.mes].calc; })[0];
  if (obl) {
    var r0 = C.regles.filter(function (r) { return r.id === obl.id; })[0], mauvais = JSON.parse(JSON.stringify(val));
    mauvais[obl.mes] = String(r0.seuil.op === "<" || r0.seuil.op === "<=" ? r0.seuil.v * 3 : r0.seuil.v / 10).replace(".", ",");
    var bad = M.evaluer(C, "niche", prof, mauvais, coches);
    t("vérif " + prof + " : un obligatoire raté → à corriger ou no-go", bad.verdict === "corriger" || bad.verdict === "nogo", [obl.id, bad.verdict]);
  }
  var sansCoche = M.evaluer(C, "niche", prof, val, {});
  if (vide.manuels.some(function (m) { return m.force === "prerequis"; })) t("vérif " + prof + " : coches obligatoires manquantes → attente", sansCoche.verdict === "attente", sansCoche.verdict);
});
t("vérif d'un objet inconnu → non évaluable", M.evaluer(C, "inconnu", "classique", {}, {}).verdict === "nonevaluable");
/* 8. Tableau des seuils, recherche, exports */
var T = M.tableauSeuils(C, "niche");
t("tableau des seuils : des lignes", T.lignes.length >= 5 && T.profils.length >= 2, [T.lignes.length, T.profils.length]);
var Q = M.chercher(C, "cpc");
t("recherche « cpc » : des règles", Q.regles.length >= 3, Q.regles.length);
t("recherche vide", M.chercher(C, "   ").vide === true);
var D = M.dossier(C);
t("dossier : toutes les règles", C.regles.every(function (r) { return D.indexOf(r.id) >= 0; }));
propre("dossier", D);
var J = M.donnees(C);
t("données : une entrée par règle", J.knowledge.length === C.regles.length);
t("données : seuils structurés", J.knowledge.filter(function (k) { return k.thresholds.length; }).length === C.regles.filter(function (r) { return r.seuil; }).length);
propre("données", JSON.stringify(J).replace(/null/g, ""));
/* 9. Chaque règle a une source lisible */
t("chaque règle a une source", C.regles.every(function (r) { return /Leçon|Introduction/.test(M.source(C, r)); }));

/* Question libre → prompt complet */
(function () {
  var qs = [
    ["Est-ce que la Suède est un bon pays pour lancer mes lampes ?", ["M03-L14-R01", "M03-L18-R03", "M03-L13-R12"]],
    ["combien je dois mettre en budget pub au début", ["M03-L12-R27", "M03-L12-R28", "M03-L16-R20"]],
    ["Comment je trouve un produit winner", ["M03-L21-R01", "M03-L22-R01", "M03-L21-R07"]],
    ["quelle marge minimum je dois avoir", ["M03-L05-R16", "M03-L04-R07"]]
  ];
  qs.forEach(function (x) {
    var R = M.construire(C, { cible: "question", q: x[0] });
    t("question recopiée : " + x[0], R.texte.indexOf("## Ma question\n" + x[0]) >= 0);
    x[1].forEach(function (id) { t("règle " + id + " jointe pour « " + x[0] + " »", R.texte.indexOf(id) >= 0); });
    t("texte propre : " + x[0], !/undefined|NaN|\[object/.test(R.texte));
    t("prompt plus court que le complet : " + x[0], R.meta.tokens < 30000);
  });
  var V = M.construire(C, { cible: "question", q: "bonjour" });
  t("question sans mot utile : règles obligatoires + avertissement", V.meta.trouve === 0 && V.meta.regles > 0 && V.meta.manques.some(function (m) { return /Aucune règle/.test(m); }));
})();
console.log((ko ? "ÉCHEC" : "OK") + " · " + ok + " vérifications réussies" + (ko ? ", " + ko + " en échec" : "") + " · cerveau v" + C.v + " · " + C.regles.length + " règles");
process.exit(ko ? 1 : 0);
