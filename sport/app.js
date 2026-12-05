/* Mon Programme — StayClean Agenda. Version 6 (05/12/2026), refaite de A à Z à la demande de Mohamed.
   - Semaine : lundi → samedi, dimanche repos. 5 séances obligatoires + une 6e le samedi. Moteur : sport/semaine.js.
     Un jour passé non signalé est compté fait et figé ; « Pas fait » renvoie la séance au samedi ; « Changer » échange deux jours.
   - Séance sur un seul écran, en deux salles : ① poids du corps (supersets), ② machines et tapis. Aucun minuteur, aucun « Démarrer ».
     Perfs notées d'une touche par série, seulement sur les exercices ⭐ ; l'objectif du jour se calcule sur la dernière séance.
   - Niveaux de 12 semaines (test en semaine 12), semaines 4 et 8 allégées, course en course/marche puis en continu.
   - Depuis l'agenda : même compte (cal_items : pesées partagées avec Mes Calories, programme dans settings/sport).
   - Lien ami « sport.html?ami=Prénom » : tout reste sur SON téléphone.
   Contenu des séances : sport/data.js (généré par sport/sources/gen_sport.py depuis program6.py). */
'use strict';
(function () {
const D = window.SP_DATA || {}; const WK = window.SPWeek;

/* ===== Utilitaires ===== */
const $ = (s, r) => (r || document).querySelector(s);
/* espaces insécables : « 90 s », « 2 min », « Tirage : » ne se coupent jamais en fin de ligne */
const nb = (s) => s.replace(/(\d) (km\/h|km|kg|min|s|m|%)(?![a-zà-ÿ])/g, '$1\u00a0$2').replace(/ ([:?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
const esc = (s) => nb(String(s == null ? '' : s)).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const _day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit' });
function todayISO() { return window.__SP_TODAY || _day.format(new Date()); }
function parseISO(s) { const p = String(s).split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
function addDays(s, n) { return new Date(parseISO(s) + n * 864e5).toISOString().slice(0, 10); }
function diffDays(a, b) { return Math.round((parseISO(b) - parseISO(a)) / 864e5); }
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
function dShort(s) { const d = new Date(parseISO(s)); return d.getUTCDate() + ' ' + MOIS[d.getUTCMonth()]; }
const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
function dWhen(s) { const t = todayISO(); if (s === t) return 'aujourd’hui'; if (s === addDays(t, -1)) return 'hier'; return JOURS[new Date(parseISO(s)).getUTCDay()] + ' ' + dShort(s); }
function fr(n, dec) { const d = dec == null ? 1 : dec; return Number(n).toLocaleString('fr-BE', { minimumFractionDigits: d, maximumFractionDigits: d }); }
function kgTxt(n) { return Number.isInteger(n) ? String(n) : fr(n, 1); }
function num(v) { if (v == null || v === '') return null; const n = parseFloat(String(v).replace(',', '.').replace(/\s/g, '')); return Number.isFinite(n) ? n : null; }
function uid() { return Math.random().toString(36).slice(2, 10); }
function debounce(fn, ms) { let t; return function () { clearTimeout(t); t = setTimeout(fn, ms); }; }
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2400); }

/* ===== Mode, stockage ===== */
const params = new URLSearchParams(location.search);
const AMI = params.has('ami');
const AMI_NAME = (params.get('ami') || '').replace(/[^\p{L}\p{M} '-]/gu, '').slice(0, 30);
const KEY = 'sp.state.v1';
function emptyState() { return { v: 2, uid: null, profile: null, profileAt: 0, log: {}, loads: {}, best: {}, weights: {}, dirtyW: {}, dirtyDoc: false, active: null, prefs: {}, sore: {}, refused: { d: '', ids: [] }, tired: '', skip: {}, maxes: {}, day: {}, waist: {}, ck: {}, level: null }; }
let S = emptyState();
try { const raw = localStorage.getItem(KEY); if (raw) S = Object.assign(emptyState(), JSON.parse(raw)); } catch (e) { /* rien */ }
if (!S.prefs) S.prefs = {};
if (!S.sore) S.sore = {};
if (!S.refused) S.refused = { d: '', ids: [] };
if (!S.day) S.day = {};
if (!S.skip) S.skip = {};
if (!S.maxes) S.maxes = {};
if (!S.ck) S.ck = {};
if (!S.hist) S.hist = {};
if (!S.waist) S.waist = {};
if (!S.best) S.best = {};
/* v1 → v2 : les charges étaient rangées par position (« J1:0 ») */
(function migrate() {
  const map = {}; (D.sessions || []).forEach((s) => (s.old || []).forEach((id, i) => { map[s.id + ':' + i] = id; }));
  for (const k of Object.keys(S.loads)) if (map[k] && !S.loads[map[k]]) { S.loads[map[k]] = S.loads[k]; delete S.loads[k]; }
  if (S.active && !S.active.v4) S.active = null;
  S.v = 2;
})();
let storeOk = true;
function saveLocal() { try { localStorage.setItem(KEY, JSON.stringify(S)); storeOk = true; } catch (e) { storeOk = false; } }

/* ===== Compte (seulement depuis l'agenda) ===== */
const Acc = { sb: null, uid: null, on: false, state: AMI ? 'ami' : 'local', pulling: null, pushing: false, again: false };
function agendaConf() {
  if (AMI) return null;
  try {
    const db = JSON.parse(localStorage.getItem('stayclean-agenda-v1') || 'null');
    const s = (db && db.settings && db.settings.sync) || {};
    const url = typeof s.url === 'string' ? s.url.trim().replace(/\/+$/, '') : '';
    const key = typeof s.anonKey === 'string' ? s.anonKey.trim() : '';
    if (!/^https?:\/\/[^/]+$/i.test(url) || key.length < 20) return null;
    const p = (db.cpt && db.cpt.profil) || {};
    return { url, key, prenom: String(p.prenom || '').trim() };
  } catch (e) { return null; }
}
function storedUser(conf) {
  try {
    const ref = new URL(conf.url).hostname.split('.')[0];
    const s = JSON.parse(localStorage.getItem('sb-' + ref + '-auth-token') || 'null');
    const u = s && (s.user || (s.currentSession && s.currentSession.user));
    return u && u.id ? u.id : null;
  } catch (e) { return null; }
}
async function connect() {
  const conf = agendaConf(); if (!conf) return;
  const id = storedUser(conf);
  if (!id || !window.supabase || typeof window.supabase.createClient !== 'function') { Acc.state = id ? 'local' : 'signedout'; return; }
  try { Acc.sb = window.supabase.createClient(conf.url, conf.key); } catch (e) { Acc.sb = null; return; }
  let u = id;
  try { const r = await Acc.sb.auth.getSession(); const su = r && r.data && r.data.session && r.data.session.user; if (su && su.id) u = su.id; } catch (e) { /* hors ligne */ }
  if (S.uid && S.uid !== u) { const p = S.prefs; S = emptyState(); S.prefs = p; }
  S.uid = u; Acc.uid = u; Acc.on = true; Acc.state = 'sync';
  if (!S.profile) S.profile = defaultProfile(conf.prenom);
  saveLocal();
  await pull();
  setInterval(() => { if (document.visibilityState === 'visible' && !Player.on) pull(); }, 60000);
}
function netErr(e) { return /fetch|network|load failed|timeout|offline/i.test(String((e && (e.message || e.name)) || e || '')); }
function mergeMap(a, b) { const o = Object.assign({}, a); for (const [k, v] of Object.entries(b || {})) if (!o[k] || (v.at || 0) > (o[k].at || 0) || ((v.at || 0) === (o[k].at || 0) && JSON.stringify(v) < JSON.stringify(o[k]))) o[k] = v; return o; }   // à égalité : le même gagnant sur tous les appareils
function mergeDoc(a, b) {
  const out = { profile: a.profile, profileAt: a.profileAt || 0, log: Object.assign({}, a.log), loads: Object.assign({}, a.loads), best: Object.assign({}, a.best), ck: Object.assign({}, a.ck), maxes: a.maxes || {}, level: a.level || null, hist: Object.assign({}, a.hist) };
  if (!b) return out;
  if (b.profile && (b.profileAt || 0) > out.profileAt) { out.profile = b.profile; out.profileAt = b.profileAt; }
  out.log = mergeMap(out.log, b.log); out.loads = mergeMap(out.loads, b.loads); out.best = mergeMap(out.best, b.best);
  out.ck = mergeMap(out.ck, b.ck); out.hist = mergeMap(out.hist, b.hist); if (b.maxes && (b.maxes.at || 0) > ((out.maxes || {}).at || 0)) out.maxes = b.maxes; if (b.level && (b.level.at || 0) > ((out.level || {}).at || 0)) out.level = b.level;
  return out;
}
function docOf(s) { return { v: 4, profile: s.profile, profileAt: s.profileAt, log: s.log, loads: s.loads, best: s.best, ck: s.ck, maxes: s.maxes, level: s.level, hist: s.hist || {} }; }
async function pull() {
  if (!Acc.on || !Acc.sb) return;
  if (Acc.pulling) return Acc.pulling;
  Acc.pulling = (async () => {
    try {
      const w = await Acc.sb.from('cal_items').select('kind,id,data,deleted,updated_at').eq('user_id', Acc.uid).eq('kind', 'weights');
      if (w.error) throw w.error;
      const d = await Acc.sb.from('cal_items').select('kind,id,data,deleted,updated_at').eq('user_id', Acc.uid).eq('kind', 'settings').eq('id', 'sport');
      if (d.error) throw d.error;
      for (const r of w.data || []) {
        const date = r.id.slice(2);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || S.dirtyW[date]) continue;
        if (r.deleted) delete S.weights[date];
        else if (r.data && Number.isFinite(+r.data.kg)) S.weights[date] = { kg: +r.data.kg, at: Date.parse(r.data.updatedAt || r.data.at || r.updated_at) || 0 };
      }
      const remote = d.data && d.data[0] && !d.data[0].deleted ? d.data[0].data : null;
      const m = mergeDoc(docOf(S), remote);
      const rn = remote ? mergeDoc({ profile: remote.profile, profileAt: remote.profileAt, log: remote.log || {}, loads: remote.loads || {}, best: remote.best || {}, ck: remote.ck || {}, maxes: remote.maxes || {}, level: remote.level || null, hist: remote.hist || {} }, null) : null;
      if (!rn || JSON.stringify(m) !== JSON.stringify(rn)) S.dirtyDoc = true;
      Object.assign(S, m); settle();
      Acc.state = 'sync'; saveLocal(); if (!Player.on) render();
      await push();
    } catch (e) {
      const msg = String((e && (e.message || e.code)) || '');
      Acc.state = netErr(e) ? 'offline' : (/jwt|auth|401/i.test(msg) ? 'signedout' : 'error');
      if (!Player.on) render();
    } finally { Acc.pulling = null; }
  })();
  return Acc.pulling;
}
async function push() {
  if (!Acc.on || !Acc.sb) return;
  if (Acc.pushing) { Acc.again = true; return; }
  Acc.pushing = true;
  try {
    for (const date of Object.keys(S.dirtyW)) {
      const w = S.weights[date];
      const row = w ? { user_id: Acc.uid, kind: 'weights', id: 'w-' + date, data: { id: 'w-' + date, date, kg: w.kg, at: new Date(w.at || Date.now()).toISOString(), updatedAt: new Date().toISOString() }, deleted: false }
                    : { user_id: Acc.uid, kind: 'weights', id: 'w-' + date, data: {}, deleted: true };
      const r = await Acc.sb.from('cal_items').upsert(row, { onConflict: 'user_id,kind,id' });
      if (r.error) throw r.error;
      delete S.dirtyW[date]; saveLocal();
    }
    if (S.dirtyDoc) {
      const r = await Acc.sb.from('cal_items').upsert({ user_id: Acc.uid, kind: 'settings', id: 'sport', data: docOf(S), deleted: false }, { onConflict: 'user_id,kind,id' });
      if (r.error) throw r.error;
      S.dirtyDoc = false; saveLocal();
    }
    Acc.state = 'sync';
  } catch (e) { Acc.state = netErr(e) ? 'offline' : 'error'; }
  finally { Acc.pushing = false; if (Acc.again) { Acc.again = false; push(); } }
}
const pushSoon = debounce(push, 1200);
function changed(doc) { settle(); if (doc) S.dirtyDoc = true; saveLocal(); summary(); if (Acc.on) pushSoon(); if (!Player.on) render(); }

/* ===== Profil ===== */
function defaultProfile(prenom) { return { name: prenom || 'Mohamed', startKg: 103, goalKg: 86, goalMonths: 12, startDate: '2026-11-30', heightCm: 184, age: 24 }; }
function P() { return S.profile; }


/* ===== Le programme v6 : semaine, jours passés, niveaux (moteur de la semaine : sport/semaine.js) ===== */
const VER = 11;
function weekNo(date) { const p = P(); if (!p) return 1; return Math.max(1, Math.floor(diffDays(WK.monday(p.startDate), date || todayISO()) / 7) + 1); }
function isRamadan(date) { const d = date || todayISO(); return !!D.ramadan && d >= D.ramadan[0] && d <= D.ramadan[1]; }
function sess(id) { return D.sessions.find((s) => s.id === id); }
function sname(id) { const s = sess(id); return s ? s.emoji + ' ' + s.short : id; }
/* Autre sport fait à la place : [emoji, nom, séance qu'il remplace, explication] */
const ALT = { foot: ['⚽', 'Foot à 5, sport collectif', 'S4', 'Compte comme ta séance Vitesse & HIIT'], autre: ['🏊', 'Natation, vélo, autre sport', 'B', 'Compte comme ta 6e séance'] };
function doneLog() { return Object.values(S.log).filter((e) => e && e.done && !e.del).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.at || 0) - (b.at || 0))); }
function entries() { return doneLog().map((e) => ({ date: e.date, sids: (e.sids || [e.sid]).filter(sess), auto: !!e.auto, alt: e.alt || '' })).filter((e) => e.sids.length); }
function startDay() { const p = P(); return p && /^\d{4}-\d{2}-\d{2}$/.test(p.startDate || '') ? p.startDate : todayISO(); }
/* Jours qu'il a corrigés lui-même (une séance devinée y a été retirée) : l'appli n'y devine plus rien. */
function skipDays() { const o = {}; Object.values(S.log).forEach((e) => { if (e && e.auto && e.del) o[e.date] = 1; }); return o; }
function wo(x) { return Object.assign({ date: todayISO(), entries: entries(), ck: S.ck, start: startDay(), skip: skipDays() }, x); }
function weekOf(date) { return WK.plan(wo({ week: WK.monday(date || todayISO()) })); }
function wk(date) { return weekOf(date); }
function board() { return wk(); }
function dayOf(date) { const W = weekOf(date); return { W, D: W.days[WK.diff(W.monday, date)] }; }
/* Un jour passé qu'il n'a pas signalé est compté fait, avec la séance affichée ce jour-là : on l'écrit une fois pour toutes
   (identifiant « a-date »), pour que l'historique ne bouge plus jamais tout seul. */
function settle() {
  if (!P()) return false; let ch = false; const now = Date.now();
  /* ce qu'il a dit passe toujours avant une séance devinée (y compris ce qui arrive d'un autre appareil) */
  const live = doneLog(); const said = {}; live.forEach((e) => { if (!e.auto) said[e.date] = 1; });
  live.forEach((e) => { if (e.auto && (said[e.date] || (S.ck[e.date] && S.ck[e.date].st === 'miss'))) { e.del = true; e.at = now; ch = true; } });
  /* « at: 1 » : une séance devinée perd toujours contre une vraie modification lors de la fusion entre appareils */
  WK.fill(wo()).forEach((e) => { const id = 'a-' + e.date; S.log[id] = { id, date: e.date, sid: e.sids[0], sids: e.sids, done: true, auto: true, at: 1 }; ch = true; });
  if (ch) S.dirtyDoc = true; return ch;
}
const DN = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const DL = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOISF = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
function dayLong(d) { return DL[WK.dow(d)]; }
function longDate(d) { return DL[WK.dow(d)].replace(/^./, (c) => c.toUpperCase()) + ' ' + (+d.slice(8)) + ' ' + MOISF[+d.slice(5, 7) - 1]; }
function weekMsg(W) {
  if (!W.left.length) return 'Semaine validée ✅' + (W.bonusDone ? ' 6e séance faite ⭐' : ' La 6e séance du samedi est un plus.');
  return 'Reste à faire : ' + W.left.map((id) => sess(id).short).join(', ') + '.';
}
/* Niveaux trimestriels : test en semaine 12 ; au moins 4 critères sur 5 → niveau suivant, sinon 3 semaines de plus. */
function lvl() { const L = S.level || {}; const p = P(); return { n: L.n || 1, start: L.start || WK.monday(p ? p.startDate : todayISO()), test: L.test || 12, hist: L.hist || [] }; }
function lvlWeek(date) { return Math.max(1, Math.floor(diffDays(lvl().start, date || todayISO()) / 7) + 1); }
function isTestWeek(date) { return lvlWeek(date) === lvl().test; }
function lvlRow(n) { return D.levels.find((x) => x.n === n) || D.levels[D.levels.length - 1]; }
const CRIT = { pl: ['Tractions strictes', 'reps', 1], pu: ['Pompes strictes d’affilée', 'reps', 1], dips: ['Dips aux barres', 'reps', 1], km: ['Sortie longue', 'km', 0.5], broad: ['Saut en longueur sans élan', 'cm', 5] };
function testResults(mon) {
  const end = WK.add(mon, 6); const r = {};
  (S.maxes.hist || []).forEach((h) => { if (h.d >= mon && h.d <= end) Object.keys(CRIT).forEach((k) => { if (h[k] != null && (r[k] == null || h[k] > r[k])) r[k] = h[k]; }); });
  return r;
}
function testVerdict(mon) {
  const row = lvlRow(lvl().n); const r = testResults(mon); const ok = {};
  Object.keys(CRIT).forEach((k) => { ok[k] = r[k] != null && r[k] >= row[k]; });
  return { r, row, ok, pass: Object.values(ok).filter(Boolean).length };
}
function checkLevel() {
  if (AMI) return; const L = lvl(); const tw = WK.add(L.start, (L.test - 1) * 7);
  if (todayISO() <= WK.add(tw, 6)) return;
  const v = testVerdict(tw); const hist = L.hist.concat([{ n: L.n, week: tw, r: v.r, pass: v.pass }]);
  S.level = v.pass >= 4 ? { n: Math.min(5, L.n + 1), start: WK.add(tw, 7), test: 12, hist, at: Date.now() } : { n: L.n, start: L.start, test: L.test + 3, hist, at: Date.now() };
  S.dirtyDoc = true; saveLocal();
}

/* ===== Progression : « Dernière fois : X → objectif du jour : X + 1 » ===== */
const r1 = (x) => Math.round(x * 10) / 10;
const half = (x) => Math.round(x * 2) / 2;
function isDeload(date) { return lvlWeek(date) % 4 === 0 && !isTestWeek(date); }   // semaines 4 et 8 : allégées
function isLight(date) { return isDeload(date) || isTestWeek(date); }
function setsFor(n, date, damp) { if (isLight(date)) n = n >= 5 ? n - 2 : Math.max(2, n - 1); if (damp) n = Math.max(2, n - 1); return n; }
function fill(n, v) { return Array.from({ length: n }, () => v); }
function bump(arr, hi) { const a = arr.slice(); let j = -1; for (let i = 0; i < a.length; i++) if (a[i] < hi && (j < 0 || a[i] < a[j])) j = i; if (j >= 0) a[j] += 1; return a; }
function compact(a) { return a.every((x) => x === a[0]) ? a.length + ' × ' + a[0] : a.join(' · '); }
function lastOf(id) { const L = S.loads[id]; return L && Array.isArray(L.reps) && L.reps.length ? L : null; }
/* Paliers (tractions, dips) : 7 séries de 1 à 3, puis 5 séries de 3 à 5, puis 4 séries de 5 à 8. */
function stageOf(e, reps) {
  const st = e.stages; if (!st) return { n: e.sets, lo: e.lo, hi: e.hi, last: true };
  let k = 0; if (reps) while (k < st.length - 1 && Math.min.apply(null, reps) >= st[k][2]) k++;
  return { n: k === 0 ? e.sets : Math.min(e.sets, st[k][0]), lo: st[k][1], hi: st[k][2], last: k === st.length - 1 };
}
function goalOf(e, date, damp) {
  if (e.ref) {   // rappel : dosé d'après l'exercice principal, toujours facile
    const n = setsFor(e.sets, date, false); const L = lastOf(e.ref); const mx = e.mk ? S.maxes[e.mk] : null;
    const per = L ? Math.max(1, Math.round(Math.min.apply(null, L.reps) * e.pct)) : (mx > 0 ? Math.max(e.lo, Math.round(mx * e.pct0)) : e.lo);
    return { n, lo: per, hi: per, last: '', goal: n + ' × ' + per, nums: null, gkg: null };
  }
  const L = lastOf(e.id); const last = L ? L.reps : null; const st = stageOf(e, last); const n = setsFor(st.n, date, damp);
  const out = { n, lo: st.lo, hi: st.hi, last: last ? (e.kg && L.kg > 0 ? kgTxt(L.kg) + ' kg × ' : '') + compact(last) : '', nums: null, gkg: null, goal: '' };
  if (!last) {   // première fois : calé sur « Mes chiffres »
    const mx = e.mk ? (S.maxes[e.mk] > 0 ? S.maxes[e.mk] : e.mx0) : 0;
    const per = mx > 0 && e.pct ? Math.max(st.lo, Math.min(st.hi, Math.round(mx * e.pct))) : st.lo;
    out.nums = fill(n, per); out.goal = e.kg ? n + ' × ' + st.lo + ' · prends une charge où il te reste 2 reps' : n + ' × ' + per;
    return out;
  }
  const top = last.every((x) => x >= st.hi);
  if (top && e.kg && L.kg != null && e.step > 0) { const kg = r1(L.kg + e.step); out.nums = fill(n, st.lo); out.gkg = kg; out.goal = kgTxt(kg) + ' kg × ' + n + ' × ' + st.lo + ' (+' + kgTxt(e.step) + ' kg)'; return out; }
  if (top && st.last && e.harder) { out.nums = fill(n, st.lo); out.goal = 'Palier atteint : passe à « ' + e.harder + ' », ' + n + ' × ' + st.lo; return out; }
  const base = (last.length < n ? last.concat(fill(n - last.length, last[last.length - 1])) : last.slice(0, n)).map((x) => Math.min(x, st.hi));
  let b = base; const inc = L.full === false ? 0 : (e.inc || 1);   // séries pas toutes faites la dernière fois : on refait la même chose avant d'ajouter
  for (let i = 0; i < inc; i++) b = bump(b, st.hi);
  const gain = b.reduce((a, x) => a + x, 0) - base.reduce((a, x) => a + x, 0);
  out.nums = b; out.gkg = e.kg && L.kg > 0 ? L.kg : null;
  out.goal = (out.gkg != null ? kgTxt(out.gkg) + ' kg × ' : '') + compact(b) + (gain > 0 ? ' (+' + gain + ')' : (L.full === false ? ' · toutes les séries cette fois' : (e.kg ? ' · monte la charge' : '')));
  return out;
}
/* Course. Coureur débutant et lourd : on alterne course et marche, et le fractionné se fait en côte (moins de chocs).
   Sortie longue : 3 km → 6 km (semaine 12) → 10 km (24) → 15 km (36) → 20 km (48) ; semaines 4 et 8 allégées ;
   jamais plus de 10 % (ou 0,5 km) au-dessus de la plus longue sortie notée dans les 30 derniers jours. */
const LONG1 = [3, 3, 3.5, 3, 4, 4.5, 5, 4, 5, 5.5, 6, 6];
const RW1 = ['2 min de course, 1 min de marche', '2 min de course, 1 min de marche', '3 min de course, 1 min de marche', '3 min de course, 1 min de marche', '4 min de course, 1 min de marche', '5 min de course, 1 min de marche',
  '6 min de course, 1 min de marche', '6 min de course, 1 min de marche', '8 min de course, 1 min de marche', '10 min de course, 1 min de marche', 'en continu si c’est facile, sinon 10 min de course, 1 min de marche', 'en continu : c’est ton test'];
const INT1 = [[6, '1 min', '2 min'], [6, '1 min', '2 min'], [8, '1 min', '1 min 30'], [5, '1 min', '2 min'], [5, '2 min', '2 min'], [6, '2 min', '2 min'],
  [5, '3 min', '2 min'], [4, '2 min', '2 min'], [5, '3 min', '2 min'], [4, '4 min', '3 min'], [4, '4 min', '3 min'], [3, '4 min', '3 min']];
function longKm(w) {
  if (w <= 12) return LONG1[Math.max(1, w) - 1]; if (w >= 48) return 20;
  const L = Math.floor((w - 1) / 12); const a = [6, 10, 15][L - 1]; const b = [10, 15, 20][L - 1]; const k = (w - 1) % 12 + 1;
  if (k === 12) return b; const km = a + (b - a) * k / 11.5; return half(k % 4 === 0 ? km * 0.8 : km);
}
function longest30(date) { const from = addDays(date, -30); return doneLog().filter((e) => e.date >= from && e.date < date && (e.sids || [e.sid]).includes('S5') && +e.km > 0).reduce((m, e) => Math.max(m, +e.km), 0); }
function runGoal(R, sid, date) {
  const w = weekNo(date); const L = S.loads[sid + ':run'];
  if (R.t === 'inter') {
    const x = w <= 12 ? INT1[w - 1] : [w <= 24 ? 4 : 5, '4 min', '3 min'];
    return { goal: x[0] + ' × (' + x[1] + ' de course en côte, ' + x[2] + ' de marche)', short: 'fractionné en côte ' + x[0] + ' × ' + x[1], how: '', note: '', last: L && L.reps ? L.reps + ' répétitions' : '', n: x[0] };
  }
  const base = longKm(w); const lg = longest30(date); const light = w % 4 === 0 && w % 12 !== 0; let km = base; let note = light ? 'semaine allégée' : '';
  if (lg > 0) {
    const cap = half(Math.max(lg * 1.1, lg + 0.5));
    if (lg >= base) { km = light ? half(lg * 0.8) : Math.min(20, cap); if (!light && km > base) note = 'tu es en avance sur le plan : +0,5 km par semaine au maximum'; }
    else if (cap < base) { km = cap; note = 'pas plus de 10 % au-dessus de ta plus longue sortie (' + kgTxt(lg) + ' km)'; }
  }
  return { goal: kgTxt(km) + ' km', short: kgTxt(km) + ' km' + (w <= 10 ? ' en course et marche' : ' de course'), how: w <= 12 ? RW1[w - 1] : 'en continu ; marche dès que tu ne peux plus parler', note, last: L && L.km ? kgTxt(L.km) + ' km' : '', km };
}
function tapisDose(bl, date, damp) {
  let min = Math.min(bl.hi, bl.lo + 5 * Math.floor((weekNo(date) - 1) / 4)); if (isLight(date) || damp) min = Math.max(8, min - 5);
  return { min: String(min), speed: bl.speed, c: bl.c || '' };
}
/* Jambes la veille ou le lendemain d'une séance de course : une série en moins sur les jambes, tapis plus court. */
function dampFor(ids, date) {
  if (!ids.includes('S3')) return false; const W = weekOf(date); const i = WK.diff(W.monday, date); const run = (x) => x === 'S4' || x === 'S5';
  return [].concat(i > 0 ? W.layout[i - 1] : [], i < 6 ? W.layout[i + 1] : []).some(run);
}
/* La séance d'un jour, avec les objectifs calculés. */
function plan(sids, date) {
  const ids = Array.isArray(sids) ? sids : String(sids).split(','); const d = date || todayISO(); const id = ids[0]; const s = sess(id);
  const test = isTestWeek(d); const light = isLight(d); const damp = dampFor(ids, d); const blocks = [];
  s.blocks.forEach((b0) => {
    const b = Object.assign({}, b0, { sid: id });
    if (b.t === 'force') { b.ex = b0.ex.map((e, i) => Object.assign({}, e, goalOf(e, d, damp && !!e.leg), { tag: b0.sup ? b0.L + (i + 1) : '' })); if (b.sup) b.n = Math.max.apply(null, b.ex.map((e) => e.n)); }
    if (b.t === 'run') b.goal = runGoal(b.run, id, d);
    if (b.t === 'circuit') b.n = Math.max(2, b.tours + (weekNo(d) >= 5 ? 1 : 0) - (light ? 1 : 0));
    if (b.t === 'tapis') b.dose = tapisDose(b0, d, damp);
    blocks.push(b);
  });
  const tests = test ? ({ S1: ['pu', 'dips'], S2: ['pl'], S3: ['broad'], S5: ['km'] }[id] || []) : [];
  return { ids: [id], s, blocks, test, light, deload: isDeload(d), tests, damp, w: weekNo(d), date: d };
}
/* Résumé d'une séance, par salle : « sauts · 2 supersets » / « 2 exercices · 1 superset · tapis incliné 10 min » */
function menuOf(pl) {
  const z = { 1: [], 2: [] };
  const push = (k, kind, n, txt) => { const a = z[k]; const l = a[a.length - 1]; if (kind && l && l.kind === kind) l.n += n; else a.push({ kind, n, txt }); };
  pl.blocks.forEach((b) => {
    const k = b.z === 2 ? 2 : 1;
    if (b.t === 'force') push(k, b.sup ? 'sup' : 'ex', b.sup ? 1 : b.ex.length);
    else if (b.t === 'note') push(k, '', 0, b.plyo ? 'sauts' : b.title.split(',')[0].toLowerCase());
    else if (b.t === 'circuit') push(k, '', 0, 'circuit ' + b.n + ' tours');
    else if (b.t === 'run') push(k, '', 0, b.goal.short);
    else if (b.t === 'tapis') push(k, '', 0, 'tapis incliné ' + b.dose.min + ' min');
  });
  const txt = (a) => a.map((x) => (x.kind === 'sup' ? x.n + ' superset' + (x.n > 1 ? 's' : '') : (x.kind === 'ex' ? x.n + ' exercice' + (x.n > 1 ? 's' : '') : x.txt))).join(' · ');
  return { z1: txt(z[1]), z2: txt(z[2]) };
}

/* ===== Poids, trajectoire, nutrition (inchangé) ===== */
/* ===== Poids, trajectoire, nutrition ===== */
function weights() { return Object.entries(S.weights).filter(([, v]) => v && Number.isFinite(v.kg)).map(([d, v]) => ({ d, kg: v.kg })).sort((a, b) => (a.d < b.d ? -1 : 1)); }
function lastWeight() { const w = weights(); return w.length ? w[w.length - 1] : null; }
function planKg(date) {
  const p = P(); if (!p) return null; const days = Math.max(1, (p.goalMonths || 5) * 30.44);
  const x = Math.min(1, Math.max(0, diffDays(p.startDate, date) / days));
  return p.startKg - (p.startKg - p.goalKg) * x;
}
function deficit() { const p = P(); if (!p) return 1000; const perDay = (p.startKg - p.goalKg) * 7700 / ((p.goalMonths || 5) * 30.44); return Math.min(500, Math.max(300, Math.round(perDay / 50) * 50)); }
function avg7(date) { let s = 0, n = 0; for (let i = 0; i < 7; i++) { const v = S.weights[addDays(date, -i)]; if (v && Number.isFinite(v.kg)) { s += v.kg; n++; } } return n ? s / n : null; }
function nutrition() {
  const p = P(); const lw = lastWeight(); const kg = lw ? lw.kg : (p ? p.startKg : 106);
  const tdee = (10 * kg + 6.25 * ((p && p.heightCm) || 180) - 5 * ((p && p.age) || 25) + 5) * 1.6;
  const auto = Math.min(3200, Math.max(1800, Math.round((tdee - deficit()) / 50) * 50));
  const target = S.prefs.kcal ? Math.min(3200, Math.max(1500, Math.round(S.prefs.kcal / 50) * 50)) : auto;
  const ADD = [['+ 150 g skyr', 95], ['+ 30 g riz', 105], ['+ 1 banane', 105], ['+ 20 g flocons', 75]];
  const plur = (t) => t.replace(/^\+ (\d+) banane$/, (m, k) => '+ ' + k + ' banane' + (+k > 1 ? 's' : ''));
  let extra = target - D.day.kcal; const adds = []; let i = 0;
  const cnt = ADD.map(() => 0); while (extra >= 75 && i < 12) { cnt[i % ADD.length]++; extra -= ADD[i % ADD.length][1]; i++; }
  ADD.forEach((a, j) => { if (!cnt[j]) return; const m = a[0].match(/^\+\s*(\d+)\s*(.*)$/); adds.push(plur(m && cnt[j] > 1 ? '+ ' + (+m[1] * cnt[j]) + ' ' + m[2] : (cnt[j] > 1 ? cnt[j] + ' × ' : '') + a[0])); });
  const protMin = Math.min(190, Math.round(1.8 * kg / 5) * 5);
  return { target, adds, less: target < D.day.kcal - 100, protMin, protMax: protMin + 20 };
}

/* ===== Résumé pour la carte de l'agenda ===== */
function summary() {
  if (AMI) return;
  let fromAgenda = false; try { fromAgenda = sessionStorage.getItem('sp.from') === 'agenda'; } catch (e) { /* rien */ }
  if (!agendaConf() && !fromAgenda) return;
  try {
    const W = wk(); const t = todayISO(); const lw = lastWeight(); const T = W.today;
    const k = T.kind === 'done' ? 'done' : (S.active && S.active.date === t ? 'active' : (['plan', 'catch', 'bonus'].includes(T.kind) ? 'go' : 'rest'));
    const label = T.alt && ALT[T.alt] ? ALT[T.alt][1] : (T.sids[0] ? sess(T.sids[0]).short : '');
    localStorage.setItem('sp.summary.v1', JSON.stringify({ uid: Acc.uid || S.uid || null, date: t, k, sid: label || null, next: k === 'go' ? T.sids.map((x) => sname(x)).join(' + ') : '', count: W.count, of: 5, kg: lw ? lw.kg : null, at: Date.now() }));
  } catch (e) { /* facultatif */ }
}

/* ===== Briques visuelles ===== */
const IC = {
  gear: '<svg viewBox="0 0 24 24"><path d="M20 7h-9M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>', back: '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>',
  share: '<svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>',
};
/* Dessin d'un exercice : 2 poses (Workout Guide). L'adresse porte la version, pour que le téléphone ne garde jamais un vieux dessin. */
function wg(slug, cls) {
  const n = (D.wg || {})[slug]; if (!n) return `<div class="wg ${cls || ''}"></div>`;
  return `<div class="wg ${cls || ''}${n > 1 ? ' two' : ''}"><img src="sport/img/${slug}-1.svg?v=${VER}" alt="" loading="lazy" decoding="async">${n > 1 ? `<img class="b" src="sport/img/${slug}-2.svg?v=${VER}" alt="" loading="lazy" decoding="async">` : ''}</div>`;
}
const KST = { done: ['✅', 'Fait', 'ok'], miss: ['❌', 'Pas fait', 'no'], plan: ['⏳', 'Prévu', 'plan'], catch: ['🔁', 'Déplacée', 'plan'], bonus: ['⭐', 'En plus', 'bonus'], rest: ['😴', 'Repos', 'rest'] };
function chip(D, today) {
  if (D.kind === 'none') return ''; const k = KST[D.kind] || KST.rest; let ic = k[0]; let tx = k[1];
  const now = today && ['plan', 'catch', 'bonus'].includes(D.kind);
  if (now) { ic = '👉'; tx = 'À faire'; } else if (D.kind === 'catch' && D.late) tx = 'Rattrapage';
  return `<span class="chip ${k[2]}${now ? ' now' : ''}">${ic} ${tx}</span>`;
}
function dayTitle(D) {
  if (D.kind === 'none') return 'Avant le début du programme';
  if (D.alt && ALT[D.alt]) return ALT[D.alt][0] + ' ' + ALT[D.alt][1];
  if (!D.sids.length) return '😴 Repos';
  return D.sids.map((x) => sess(x).emoji + ' ' + sess(x).name).join(' + ');
}
function dayPic(D, cls) {
  if (D.kind === 'none') return `<span class="emo ${cls || ''}">·</span>`;
  if (D.alt && ALT[D.alt]) return `<span class="emo ${cls || ''}">${ALT[D.alt][0]}</span>`;
  if (!D.sids.length) return `<span class="emo ${cls || ''}">😴</span>`;
  return wg(sess(D.sids[0]).pic, cls);
}
function warnHtml(w) { return w && w.length ? `<div class="warn">${w.map((x) => `<span>⚠️ ${esc(x)}</span>`).join('')}</div>` : ''; }
function btn(cls, act, label, attrs) { return `<button class="btn ${cls}" data-act="${act}"${attrs || ''}>${label}</button>`; }

/* ===== Écrans ===== */
let tab = 'home';
const UI = { view: 'jour', wk: 0, mo: null };   // l'appli s'ouvre toujours sur « Aujourd'hui »
function render() {
  renderTop();
  document.querySelectorAll('.screen').forEach((s) => { s.hidden = s.id !== 'tab-' + tab; });
  document.querySelectorAll('.nav__tab').forEach((x) => x.classList.toggle('on', x.dataset.tab === tab));
  if (tab === 'home') renderHome(); else if (tab === 'food') renderFood(); else renderWeight();
}
function renderTop() {
  let back = false; if (!AMI) { try { back = sessionStorage.getItem('sp.from') === 'agenda'; } catch (e) { back = false; } }
  const p = P();
  $('#top').innerHTML = `${back ? `<button class="ib" data-act="go-agenda" aria-label="Retour à l’agenda">${IC.back}</button>` : ''}
    <div class="brand"><b>Mon Programme</b><span>${p ? esc(p.name) + ' · semaine ' + weekNo() + ' · niveau ' + lvl().n : ''}</span></div>
    ${Acc.on || Acc.state === 'offline' || Acc.state === 'error' ? `<span class="dot-sync ${Acc.state}" title="Synchronisé avec ton compte"></span>` : ''}
    <button class="ib" data-act="profile" aria-label="Profil">${IC.gear}</button>`;
}
function coachLine() {
  const L = D.coach || []; if (!L.length) return '';
  return L[(diffDays('2026-01-01', todayISO()) % L.length + L.length) % L.length][0];
}

/* ----- Accueil : Aujourd'hui · Semaine · Mois. Chaque jour s'ouvre et se corrige. ----- */
function seg() {
  const v = UI.view;
  return `<div class="seg">${[['jour', 'Aujourd’hui'], ['semaine', 'Semaine'], ['mois', 'Mois']].map(([k, l]) => `<button class="${v === k ? 'on' : ''}" data-act="view" data-v="${k}">${l}</button>`).join('')}</div>`;
}
function strip(W, t) {
  return `<div class="strip">${W.days.map((D) => {
    const em = D.kind === 'none' ? '' : (D.alt && ALT[D.alt] ? ALT[D.alt][0] : (D.sids.length ? sess(D.sids[0]).emoji : '😴'));
    const mark = D.kind === 'done' ? '✓' : (D.kind === 'miss' ? '✕' : '');
    return `<button class="sd k-${D.kind}${D.date === t ? ' tdy' : ''}" data-act="day" data-d="${D.date}" aria-label="${esc(longDate(D.date))}"><i>${'LMMJVSD'[D.i]}</i><b>${+D.date.slice(8)}</b><span>${em}</span>${mark ? `<em>${mark}</em>` : ''}</button>`;
  }).join('')}</div>`;
}
function menuHtml(pl) {
  const m = menuOf(pl); if (!m.z1 && !m.z2) return '';
  return `<ul class="menu">${m.z1 ? `<li><i>1</i><span><b>Salle poids du corps</b>${esc(m.z1)}</span></li>` : ''}${m.z2 ? `<li><i>2</i><span><b>${esc(pl.s.z2 || 'Salle machines')}</b>${esc(m.z2)}</span></li>` : ''}</ul>`;
}
function dayBtns(d, D) {
  const t = todayISO(); const a = ` data-d="${d}"`;
  if (D.kind === 'none') return '';
  if (d > t) return `<div class="row2">${btn('', 'd-change', '🔄 Changer la séance', a)}</div>`;
  if (D.kind === 'done') return `<div class="row2">${d === t ? btn('', 'd-clear', '↺ Annuler', a) : btn('', 'd-miss', '❌ Pas fait', a)}${btn('', 'd-change', d === t ? '🔄 Autre séance' : '🔄 Autre chose', a)}</div>`;
  if (D.kind === 'miss') return `<div class="row2">${btn('ok', 'd-undo', d === t ? '↺ Finalement j’y vais' : '✅ Finalement fait', a)}${btn('', 'd-change', d === t ? '🔄 Changer' : '🔄 Autre chose', a)}</div>`;
  if (D.kind === 'rest') return `<div class="row2">${btn('', 'd-change', d === t ? '➕ Faire une séance aujourd’hui' : '➕ J’ai fait une séance', a)}</div>`;
  return `<div class="row3">${btn('ok', 'd-done', '✅ Fait', a)}${btn('', 'd-miss', '❌ Pas aujourd’hui', a)}${btn('', 'd-change', '🔄 Changer', a)}</div>`;
}
function heroCard(d, D) {
  const t = todayISO(); const A = S.active && S.active.date === d ? S.active : null; const open = ['plan', 'catch', 'bonus'].includes(D.kind);
  const head = (small, sub) => `<div class="hero-h">${dayPic(D, 'lg')}<div><small>${small}</small><b>${esc(dayTitle(D))}</b>${chip(D, d === t)}${sub ? `<span>${sub}</span>` : ''}</div></div>`;
  if (open) {
    const pl = plan(D.sids, d); const lab = D.kind === 'bonus' ? (D.again ? 'Séance en plus' : '6e séance · facultative') : (D.kind === 'catch' ? (D.late ? 'Rattrapage' : 'Séance déplacée ici') : (d === t ? 'Séance du jour' : 'Séance prévue'));
    return `<div class="hero">${head(lab, esc(pl.s.dur.replace('~', 'environ ')))}${menuHtml(pl)}${warnHtml(D.warn)}
      ${d === t ? btn('pri big', 'open', A ? '▶ Reprendre la séance' : '👀 Voir la séance', ` data-sids="${D.sids.join(',')}" data-d="${d}"`) : btn('big', 'preview', '👀 Voir le contenu de la séance', ` data-sid="${D.sids[0]}" data-d="${d}"`)}${dayBtns(d, D)}</div>`;
  }
  if (D.kind === 'done') {
    const real = !D.alt && D.sids.length && D.sids[0] !== 'R';
    return `<div class="hero">${head(d === t ? 'Aujourd’hui' : 'Ce jour-là', D.alt && ALT[D.alt] ? esc(ALT[D.alt][3]) : (D.auto ? 'Compté fait automatiquement. Tu n’y es pas allé ? Touche « Pas fait ».' : ''))}
      ${real ? btn('big', 'open', '📝 Noter ou corriger mes perfs', ` data-sids="${D.sids.join(',')}" data-d="${d}"`) : ''}${dayBtns(d, D)}</div>`;
  }
  if (D.kind === 'miss') {
    const sid = D.sids[0]; const W = weekOf(d); const to = sid ? W.days.find((x) => x.kind === 'catch' && x.sids[0] === sid) : null;
    const got = sid ? W.days.find((x) => x.kind === 'done' && x.date > d && x.sids.includes(sid)) : null;
    const sub = sid && WK.isMand(sid) ? (got ? 'Rattrapée ' + esc(dayLong(got.date)) + ' ✅' : (to ? 'Elle est recasée ' + esc(dayLong(to.date)) + '.' : (W.left.includes(sid) && W.ti < 7 ? 'À caser un autre jour de la semaine.' : ''))) : '';
    return `<div class="hero">${head(d === t ? 'Pas de séance aujourd’hui' : 'Séance pas faite', sub)}${dayBtns(d, D)}</div>`;
  }
  if (D.kind === 'none') return `<div class="hero">${head('', '')}</div>`;
  return `<div class="hero">${head(d === t ? 'Aujourd’hui' : '', WK.dow(d) === 0 ? 'Le dimanche, tu récupères : c’est là que le corps construit.' : (d >= t ? 'Rien de prévu ce jour-là.' : ''))}${dayBtns(d, D)}</div>`;
}
function dayRow(D, label) {
  const t = todayISO();
  return `<button class="drow${D.date === t ? ' tdy' : ''}" data-act="day" data-d="${D.date}"><span class="dd"><i>${esc(label || DN[WK.dow(D.date)])}</i><b>${+D.date.slice(8)}</b></span>${dayPic(D, 'sm')}<span class="dn">${esc(dayTitle(D))}${D.warn.length ? ' <i class="w">⚠️</i>' : ''}</span>${chip(D, D.date === t)}</button>`;
}
function weekCard(W) {
  const pills = WK.TPL.filter(WK.isMand).map((id) => `<span class="pill${W.done.includes(id) ? ' ok' : ''}">${W.done.includes(id) ? '✓' : sess(id).emoji}<i>${esc(sess(id).short)}</i></span>`).join('') + `<span class="pill star${W.bonusDone ? ' ok' : ''}">${W.bonusDone ? '✓' : '⭐'}<i>6e</i></span>`;
  const t = todayISO();
  const rest = W.left.map((id) => { const Dp = W.days.find((D) => D.sids.includes(id) && ['plan', 'catch'].includes(D.kind)); return sess(id).short + (Dp ? ' (' + (Dp.date === t ? 'aujourd’hui' : dayLong(Dp.date)) + ')' : ' (à caser)'); });
  return `<div class="card wkc"><div class="wk1"><b>Cette semaine</b><em>${W.count}/5</em></div><div class="pills">${pills}</div>
    <p>${W.left.length ? 'Reste : ' + esc(rest.join(' · ')) : '✅ Tes 5 séances sont faites.' + (W.bonusDone ? ' Et la 6e aussi.' : ' La 6e du samedi est un plus.')}</p></div>`;
}
function levelCard() {
  const L = lvl(); const row = lvlRow(L.n); const m = S.maxes || {}; const tw = isTestWeek(); const v = (k) => (m[k] != null ? (k === 'km' ? kgTxt(m[k]) : m[k]) : '?');
  const cell = (k, lab) => `<span><b>${v(k)}<i> / ${k === 'km' ? kgTxt(row[k]) : row[k]}</i></b>${lab}</span>`;
  return `<button class="card lvl" data-act="maxes"><div class="lv1"><b>Niveau ${L.n} · ${esc(row.name)}</b><em>${tw ? '🧪 semaine de test' : 'semaine ' + Math.min(lvlWeek(), L.test) + ' / ' + L.test}</em></div>
    <div class="lv2">${cell('pl', 'tractions')}${cell('pu', 'pompes')}${cell('dips', 'dips')}${cell('km', 'km')}</div><small>Tes chiffres / l’objectif du niveau ${row.to}. Touche pour les mettre à jour.</small></button>`;
}
function todayView() {
  const t = todayISO(); const W = weekOf(t); const T = W.today;
  const y = addDays(t, -1); const n = addDays(t, 1); const Y = dayOf(y).D; const N = dayOf(n).D;
  return `${strip(W, t)}<h2 class="dtitle">${esc(longDate(t))}</h2>${heroCard(t, T)}
    <div class="dlist">${dayRow(Y, 'Hier')}${dayRow(N, 'Demain')}</div>${weekCard(W)}${levelCard()}<p class="coach">« ${esc(coachLine())} »</p>`;
}
function weekView() {
  const t = todayISO(); const mon = WK.add(WK.monday(t), 7 * UI.wk); const W = weekOf(mon); const end = WK.add(mon, 6);
  const lbl = (UI.wk === 0 ? 'Cette semaine · ' : (UI.wk === -1 ? 'Semaine dernière · ' : (UI.wk === 1 ? 'Semaine prochaine · ' : ''))) + (+mon.slice(8)) + ' ' + MOIS[+mon.slice(5, 7) - 1] + ' → ' + (+end.slice(8)) + ' ' + MOIS[+end.slice(5, 7) - 1];
  const past = end < t; const any = W.days.some((D) => D.kind !== 'none');
  return `<div class="navw"><button data-act="wk-nav" data-d="-1" aria-label="Semaine précédente">‹</button><button class="lbl" data-act="wk-nav" data-d="0">${esc(lbl)}${UI.wk ? '<span>revenir à cette semaine</span>' : ''}</button><button data-act="wk-nav" data-d="1" aria-label="Semaine suivante">›</button></div>
    <div class="dlist">${W.days.map((D) => dayRow(D)).join('')}</div>
    ${any ? `<p class="sum"><b>${W.count}/5</b> séances${W.bonusDone ? ' · ⭐ 6e séance faite' : ''}${past && W.left.length ? ' · pas faites : ' + esc(W.left.map((x) => sess(x).short).join(', ')) : ''}. Touche un jour pour le voir ou le corriger.</p>` : '<p class="sum">Avant le début de ton programme.</p>'}`;
}
function monthView() {
  const t = todayISO(); const mc = UI.mo || { y: +t.slice(0, 4), m: +t.slice(5, 7) - 1 }; UI.mo = mc;
  const first = new Date(Date.UTC(mc.y, mc.m, 1)); const start = (first.getUTCDay() + 6) % 7; const n = new Date(Date.UTC(mc.y, mc.m + 1, 0)).getUTCDate();
  const ds = (k) => mc.y + '-' + String(mc.m + 1).padStart(2, '0') + '-' + String(k).padStart(2, '0');
  const map = {}; let w = WK.monday(ds(1)); while (w <= ds(n)) { weekOf(w).days.forEach((D) => { map[D.date] = D; }); w = WK.add(w, 7); }
  let cells = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x) => `<div class="calh">${x}</div>`).join('');
  const tot = Math.ceil((start + n) / 7) * 7; let done = 0; let miss = 0;
  for (let i = 0; i < tot; i++) {
    const k = i - start + 1; if (k < 1 || k > n) { cells += '<div class="md out"></div>'; continue; }
    const d = ds(k); const D = map[d]; if (D.kind === 'done') done++; else if (D.kind === 'miss') miss++;
    const em = D.kind === 'none' || D.kind === 'rest' ? '' : (D.alt && ALT[D.alt] ? ALT[D.alt][0] : (D.sids.length ? sess(D.sids[0]).emoji : ''));
    cells += `<button class="md k-${D.kind}${d === t ? ' tdy' : ''}" data-act="day" data-d="${d}" aria-label="${esc(longDate(d))}"><span>${k}</span><em>${em}</em><i class="dot"></i></button>`;
  }
  const isNow = mc.y === +t.slice(0, 4) && mc.m === +t.slice(5, 7) - 1; const name = MOISF[mc.m].replace(/^./, (c) => c.toUpperCase());
  return `<div class="navw"><button data-act="mo-nav" data-d="-1" aria-label="Mois précédent">‹</button><button class="lbl" data-act="mo-nav" data-d="0">${name} ${mc.y}${isNow ? '' : '<span>revenir à ce mois-ci</span>'}</button><button data-act="mo-nav" data-d="1" aria-label="Mois suivant">›</button></div>
    <div class="cal">${cells}</div>
    <div class="leg"><span><i class="dot k-done"></i>Fait</span><span><i class="dot k-miss"></i>Pas fait</span><span><i class="dot k-plan"></i>Prévu</span></div>
    <p class="sum">${name} : <b>${done}</b> séance${done > 1 ? 's' : ''} faite${done > 1 ? 's' : ''}${miss ? ' · <b>' + miss + '</b> pas faite' + (miss > 1 ? 's' : '') : ''}. Touche un jour pour le voir ou le corriger.</p>`;
}
function renderHome() {
  const el = $('#tab-home'); const p = P();
  if (!p) { el.innerHTML = `<div class="welcome">${wg('running', 'lg')}<h1>Mon Programme</h1><p>5 séances par semaine, une 6e si tu veux. Tu ouvres, tu sais quoi faire.</p>${btn('pri big', 'profile', 'C’est parti')}</div>`; return; }
  const v = UI.view;
  el.innerHTML = seg() + (v === 'semaine' ? weekView() : (v === 'mois' ? monthView() : todayView()));
}

/* ----- Feuilles : un jour, changer, contenu d'une séance, mes chiffres, douleur ----- */
function sheet(title, body) {
  $('#sheet').className = 'sheet' + (Player.on ? ' over' : '');
  $('#sheet').innerHTML = `<div class="sh"><h1>${esc(title)}</h1><button class="ib close" data-act="close" aria-label="Fermer">${IC.x}</button></div><div class="shb">${body}</div>`;
  openSheet();
}
function openSheet() { $('#sheet').hidden = false; $('#sheet').scrollTop = 0; document.body.classList.add('locked'); }
function closeSheet() { $('#sheet').hidden = true; if (!Player.on) document.body.classList.remove('locked'); }
function daySheet(d) {
  const t = todayISO(); const { D } = dayOf(d); const open = ['plan', 'catch', 'bonus'].includes(D.kind);
  const see = !open && D.kind === 'miss' && D.sids.length ? btn('', 'preview', '👀 Voir le contenu de la séance', ` data-sid="${D.sids[0]}" data-d="${d}"`) : '';
  sheet(d === t ? 'Aujourd’hui · ' + longDate(d) : longDate(d), heroCard(d, D) + see);
}
/* « Changer » : jour à venir → il choisit la séance (celle qu'il déplace se recase toute seule) ; jour passé → il dit ce qu'il a fait. */
function changeSheet(d) {
  const t = todayISO(); const { D } = dayOf(d); const pending = d >= t && D.kind !== 'done'; const opts = WK.options(wo({ day: d }));
  const cons = (o) => { const L = o.moves.map((m) => '→ ' + sess(m.sid).short + (m.to ? ' passe à ' + dayLong(m.to) : ' : à caser un autre jour')); if (o.noBonus) L.push('→ pas de 6e séance cette semaine'); return L.concat(o.warn.map((w) => '⚠️ ' + w)); };
  const row = (o) => { const s = sess(o.sid); const L = pending ? cons(o) : [];
    return `<button class="opt" data-act="d-pick" data-d="${d}" data-sid="${o.sid}"${o.again ? ' data-again="1"' : ''}>${o.sid === 'R' ? '<span class="emo sm">😴</span>' : wg(s.pic, 'sm')}<span><b>${o.sid === 'R' ? (d === t ? 'Repos aujourd’hui' : 'Repos ce jour-là') : esc(s.emoji + ' ' + s.name)}</b>${L.map((x) => `<small>${esc(x)}</small>`).join('')}</span></button>`; };
  const rows = opts.filter((o) => !o.again).map(row).join(''); const more = opts.filter((o) => o.again).map(row).join('');
  const alt = d <= t ? `<h3 class="sub">${d === t ? 'Tu fais un autre sport aujourd’hui ?' : 'Tu as fait un autre sport ?'}</h3>` + Object.keys(ALT).map((k) => `<button class="opt" data-act="d-pick" data-d="${d}" data-sid="${ALT[k][2]}" data-alt="${k}"><span class="emo sm">${ALT[k][0]}</span><span><b>${esc(ALT[k][1])}</b><small>${esc(ALT[k][3])}</small></span></button>`).join('') : '';
  const back = D.swapped && pending ? btn('wide', 'd-reset', '↺ Revenir à la séance prévue', ` data-d="${d}"`) : '';
  const intro = pending ? (d === t ? 'Quelle séance aujourd’hui ? Celle que tu déplaces se recase toute seule dans la semaine.' : 'Quelle séance ce jour-là ?') : 'Qu’as-tu fait ce jour-là ?';
  sheet((pending ? 'Changer · ' : 'Corriger · ') + longDate(d), `<p class="hint">${intro}</p>${rows}${more ? `<h3 class="sub">Refaire une séance déjà faite (en plus)</h3>${more}` : ''}${alt}${back}`);
}
function previewSheet(sid, d) {
  const date = d || todayISO(); const pl = plan([sid], date); const s = pl.s;
  sheet(s.emoji + ' ' + s.name, `<p class="hint">${esc(s.dur.replace('~', 'Environ '))}${date > todayISO() ? ' · prévue ' + esc(dayLong(date)) : ''}</p><div class="ro">${sessionHtml(pl, null, true)}</div>`);
}
let maxDraft = null;
function maxSheet() {
  const m = S.maxes || {}; const L = lvl(); const row = lvlRow(L.n);
  if (!maxDraft) { maxDraft = {}; Object.keys(CRIT).forEach((k) => { maxDraft[k] = m[k] || 0; }); }
  const rw = (k) => `<div class="maxrow"><div><b>${esc(CRIT[k][0])}</b><small>objectif du niveau ${row.to} : ${k === 'km' ? kgTxt(row[k]) : row[k]} ${esc(CRIT[k][1])}</small></div><div class="stepper"><button class="stp" data-act="mx-" data-k="${k}" data-s="${CRIT[k][2]}" aria-label="Moins">−</button><b>${k === 'km' ? kgTxt(maxDraft[k]) : maxDraft[k]}</b><button class="stp" data-act="mx+" data-k="${k}" data-s="${CRIT[k][2]}" aria-label="Plus">+</button></div></div>`;
  const hist = (L.hist || []).map((h) => `<span>Test du niveau ${h.n} (${esc(dShort(h.week))}) : ${h.pass}/5 ${h.pass >= 4 ? '✅' : '· 3 semaines de plus'}</span>`).join('');
  sheet('Mes chiffres', `<p class="hint">Niveau ${L.n} · ${esc(row.name)}. Mets ton maximum d’affilée, propre. Les séances se calent dessus. Test officiel en semaine ${L.test} : 4 objectifs sur 5 et tu passes au niveau ${row.to}.</p>
    ${Object.keys(CRIT).map(rw).join('')}
    <p class="hint">Le niveau ${row.to} débloque : ${esc(row.unlock)}.</p>
    ${btn('pri big', 'mx-save', 'Enregistrer')}
    <div class="mxh">${hist}${(m.hist || []).slice(-5).reverse().map((h) => `<span>${esc(dShort(h.d))} : ${Object.keys(CRIT).filter((k) => h[k] != null).map((k) => (k === 'km' ? kgTxt(h[k]) : h[k]) + ' ' + CRIT[k][0].split(' ')[0].toLowerCase()).join(' · ')}</span>`).join('')}</div>`);
}
/* Montré une seule fois après la mise à jour : ce qui a changé, en quatre lignes. */
function tourSheet() {
  const li = (ic, t, d) => `<div class="tour1"><span>${ic}</span><div><b>${t}</b><small>${d}</small></div></div>`;
  sheet('Ton appli a été refaite', `<p class="hint">Quatre choses à savoir, et c’est tout.</p>
    ${li('✅', 'Un jour passé est compté fait', 'Ta semaine ne bouge plus toute seule. Tu touches un jour seulement pour le corriger : pas fait, autre séance, autre sport.')}
    ${li('🔄', 'Pas envie de la séance du jour ?', 'Touche « Changer » et prends-en une autre : celle que tu déplaces se recase toute seule. Une séance pas faite passe au samedi. Le dimanche reste un repos.')}
    ${li('🏋️', 'Deux salles, un seul changement', 'Chaque séance commence dans la salle poids du corps (supersets), puis finit dans la salle machines (charges lourdes, tapis incliné).')}
    ${li('⭐', 'Tes perfs en une touche', 'Sur les exercices importants, une case par série : tu la touches, c’est noté. L’appli calcule l’objectif de la fois suivante.')}
    ${btn('pri big', 'tour-ok', 'C’est parti')}`);
}
function painSheet() {
  sheet('⚠️ Douleur', `<div class="pain"><b>Arrête la séance maintenant.</b><p>Douleur vive à une articulation, douleur à la poitrine, vertiges ou essoufflement anormal : tu arrêtes, tu t’assois, et tu consultes un médecin. Douleur à la poitrine ou malaise qui ne passe pas : appelle le 112.</p></div>
    ${btn('wide', 'p-quit', 'Quitter la séance')}`);
}

/* ===== Assiette (inchangé) ===== */
function recipesBlock() {
  const rec = (r) => `<div class="rcp"><div class="mh"><b>${esc(r.name)}</b><i>${esc(r.when)}</i></div>
    <div class="ri">${r.items.map((x) => `<span><b>${esc(x[0])}</b> ${esc(x[1])}</span>`).join('')}</div>
    <ol>${r.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></div>`;
  return `<div class="bh"><h1>Recettes</h1></div>${(D.recipes || []).map(rec).join('')}
    <div class="supps"><b>À acheter</b>${(D.supps || []).map((x) => `<div><b>${esc(x[0])}</b><span>${esc(x[1])}</span><small>${esc(x[2])}</small></div>`).join('')}</div>`;
}
function dayRec(t) { return S.day[t] || { prot: 0, cre: false }; }
function trackCard(n) {
  const t = todayISO(); const d = dayRec(t); const pct = Math.min(100, Math.round(100 * d.prot / n.protMax));
  return `<div class="track"><div class="th"><b>Protéines</b><span>${d.prot} / ${n.protMin}–${n.protMax} g</span></div><div class="tbar${d.prot >= n.protMin ? ' ok' : ''}"><i style="width:${pct}%"></i></div>
    <div class="tb"><button data-act="prot" data-g="16">+16 skyr</button><button data-act="prot" data-g="25">+25 shake</button><button data-act="prot" data-g="40">+40 plat</button><button data-act="prot" data-g="-10" aria-label="Retirer 10 g">−10</button></div>
    <button class="cre${d.cre ? ' on' : ''}" data-act="cre">${d.cre ? '✓' : '○'} Créatine 5 g · tous les jours, même sans sport</button>
    <div class="kc"><span>Cible calories</span><button class="stp" data-act="kcal-" aria-label="Moins">−</button><b>${n.target.toLocaleString('fr-BE')}</b><button class="stp" data-act="kcal+" aria-label="Plus">+</button></div>
    <div class="sat"><b>Pour tenir sans avoir faim</b><span>Soupe de légumes avant le plat · skyr 300 g le soir · riz ou pommes de terre en plus · mange lentement.</span></div></div>`;
}
function renderFood() {
  const n = nutrition(); const ram = isRamadan();
  const meal = (m) => `<div class="meal"><div class="mi">${m.svg}</div><div class="mt"><div class="mh"><b>${esc(m.name)}</b><i>${esc(m.when)}</i></div>
    ${m.items.map((x) => `<div class="ig"><b>${esc(x[0])}</b><span>${esc(x[1])}</span></div>`).join('')}</div></div>`;
  $('#tab-food').innerHTML = `<div class="bh"><h1>Ton assiette</h1></div>
    <div class="totb"><div><b>${n.target.toLocaleString('fr-BE')}</b><span>kcal</span></div><div><b>${D.day.p} g</b><span>protéines</span></div><div><b>3 L</b><span>d’eau</span></div></div>
    ${trackCard(n)}
    ${n.adds.length ? `<div class="plus">Pour toi : ${n.adds.map(esc).join(' · ')}</div>` : ''}${n.less ? '<div class="plus">Pour toi : riz 60 g</div>' : ''}
    ${D.meals.map(meal).join('')}
    ${recipesBlock()}
    <div class="swaps"><div><b>Poulet ⇄</b><span>dinde 300 g · bœuf 5 % 300 g · poisson 380 g · saumon 250 g</span></div>
    <div><b>Riz ⇄</b><span>pdt 400 g · pâtes 90 g · semoule 90 g · pain 120 g</span></div></div>
    <div class="rules"><div>⚖️<span>Tout pesé cru</span></div><div>💧<span>Zéro calorie liquide</span></div><div>🍕<span>1 repas libre / sem.</span></div><div>🍲<span>Chez maman : ½ légumes</span></div></div>
    ${ram ? '<div class="plus">🌙 Iftar : 3 dattes, soupe, l’assiette (riz 70 g) · Soirée : 200 g skyr · Suhoor : le bol</div>' : ''}`;
}

/* ===== Progrès : poids, tour de taille, semaines passées ===== */
function chart() {
  const p = P(); const mus = p.mode === 'muscle'; const W = weights().filter((w) => w.d >= p.startDate); const t = todayISO();
  const span = Math.max(28, diffDays(p.startDate, t > addDays(p.startDate, 119) ? t : addDays(p.startDate, 119)));
  const ys = W.map((x) => x.kg).concat(mus ? [p.startKg] : [p.startKg, p.goalKg]);
  const lo = Math.floor(Math.min(...ys) - 1), hi = Math.ceil(Math.max(...ys) + 1);
  const X0 = 30, X1 = 352, Y0 = 14, Y1 = 196;
  const x = (d) => X0 + (X1 - X0) * Math.max(0, Math.min(1, diffDays(p.startDate, d) / span));
  const y = (kg) => Y1 - (Y1 - Y0) * (kg - lo) / (hi - lo);
  let pl = ''; for (let k = 0; k <= span; k += 3) { const d = addDays(p.startDate, k); pl += `${x(d).toFixed(1)},${y(planKg(d)).toFixed(1)} `; }
  const pts = W.map((w) => `${x(w.d).toFixed(1)},${y(w.kg).toFixed(1)}`).join(' ');
  const step = (hi - lo) > 12 ? 5 : 2; let g = '';
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) g += `<line x1="${X0}" x2="${X1}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${X0 - 5}" y="${y(v) + 4}" class="gt" text-anchor="end">${v}</text>`;
  return `<svg class="chart" viewBox="0 0 360 210" role="img" aria-label="Évolution du poids">${g}${mus ? '' : `<polyline points="${pl}" class="pl"/>`}${pts ? `<polyline points="${pts}" class="wl"/>` : ''}${W.slice(-30).map((w) => `<circle cx="${x(w.d).toFixed(1)}" cy="${y(w.kg).toFixed(1)}" r="3.5" class="wd"/>`).join('')}</svg>
    <div class="legend"><span><i class="lw"></i>toi</span>${mus ? '' : '<span><i class="lp"></i>le plan</span>'}</div>`;
}
let wDraft = null; let waistDraft = null;
function waistList() { return Object.entries(S.waist).map(([d, cm]) => ({ d, cm })).sort((a, b) => (a.d < b.d ? -1 : 1)); }
function waistCard() {
  const t = todayISO(); const L = waistList(); const last = L.length ? L[L.length - 1] : null;
  if (waistDraft == null) waistDraft = S.waist[t] != null ? S.waist[t] : (last ? last.cm : 100);
  const first = L.length ? L[0] : null;
  return `<div class="waist"><div class="wh"><b>Tour de taille</b><span>${first && last && first !== last ? fr(last.cm - first.cm) + ' cm depuis ' + dShort(first.d) : 'mesure au nombril, le matin'}</span></div>
    <div class="wc"><button class="stp" data-act="wa-" aria-label="Moins">−</button><div class="wv"><b>${fr(waistDraft)}</b><small>cm</small></div><button class="stp" data-act="wa+" aria-label="Plus">+</button></div>
    <button class="cta" data-act="save-wa">${S.waist[t] != null ? 'Modifier' : 'Enregistrer'} · taille</button></div>`;
}
/* ===== Tableau de bord du corps (pesée du dimanche matin, tour de taille, km, tractions, X/5) ===== */
function avg3(upTo) { const w = weights().filter((x) => x.d <= upTo).slice(-3); return w.length ? w.reduce((a, x) => a + x.kg, 0) / w.length : null; }
function kmWeek(date) { const m = WK.monday(date || todayISO()); const e = WK.add(m, 6); return r1(doneLog().filter((x) => x.date >= m && x.date <= e).reduce((a, x) => a + (+x.km || 0), 0)); }
function lastWaist() { const k = Object.keys(S.waist || {}).sort(); return k.length ? S.waist[k[k.length - 1]] : null; }
function sundayBox(t) {
  if (WK.dow(t) !== 0) return '';
  const firstSunday = +t.slice(8) <= 7;
  return `<div class="qtodo"><b>☀️ Dimanche matin, à jeun</b><span>⚖️ Pèse-toi (le poids moyen prend tes 3 dernières pesées)</span><span>📏 Tour de taille au nombril</span>${firstSunday ? '<span>📸 Photos de face, de profil et de dos (1 fois par mois)</span>' : ''}</div>`;
}
function historyBox() {
  const t = todayISO(); const p = P(); if (!p) return '';
  const start = WK.monday(p.startDate); const out = []; let m = WK.add(WK.monday(t), -7);
  for (let i = 0; i < 8 && m >= start; i++, m = WK.add(m, -7)) {
    const Wm = weekOf(m); const r = { count: Wm.count, bonus: Wm.bonusDone, missed: Wm.left };
    out.push(`<div><b>${r.count}/5${r.bonus ? ' ⭐' : ''}</b><span>sem. du ${esc(dShort(m))}${r.missed.length ? ' · pas faites : ' + esc(r.missed.map((x) => sess(x).short).join(', ')) : ' · complète ✅'}</span></div>`);
  }
  return out.length ? `<h3 class="qh">Semaines passées</h3><div class="qhist">${out.join('')}</div>` : '';
}
function renderWeight() {
  const p = P(); const t = todayISO(); const lw = lastWeight(); const W = wk(t);
  if (wDraft == null) wDraft = S.weights[t] ? S.weights[t].kg : (lw ? lw.kg : (p ? p.startKg : 100));
  const a3 = avg3(t); const wa = lastWaist();
  let verdict = '';
  if (p && a3 != null && weekNo() > 1) { const d = a3 - planKg(t); verdict = Math.abs(d) <= 1 ? '✓ Dans le plan' : (d > 1 ? '⚠ Au-dessus du plan' : '⚡ Plus vite que le plan'); }
  $('#tab-weight').innerHTML = `<div class="bh"><h1>Mes progrès</h1></div>${perfBox()}
    <div class="dash"><div><b>${a3 != null ? fr(a3) : '—'}</b><span>⚖️ poids moyen</span></div><div><b>${wa != null ? fr(wa) : '—'}</b><span>📏 taille (cm)</span></div>
      <div><b>${fr(kmWeek(t))}</b><span>🏃 km cette sem.</span></div><div><b>${S.maxes.pl != null ? S.maxes.pl : '—'}</b><span>💪 tractions max</span></div><div><b>${W.count}/5</b><span>✅ séances</span></div></div>
    ${sundayBox(t)}
    <div class="wcard"><button class="stp" data-act="w-" aria-label="Moins">−</button><div class="wv"><b>${fr(wDraft)}</b><small>kg</small></div><button class="stp" data-act="w+" aria-label="Plus">+</button></div>
    <button class="cta" data-act="save-w">${S.weights[t] ? 'Modifier' : 'Enregistrer'} · ${esc(dShort(t))}</button>
    <div class="kpis"><div><b>${p && lw ? fr(p.startKg - lw.kg) : '—'}</b><span>kg perdus</span></div><div><b>${p ? kgTxt(planKg(t)) : '—'}</b><span>plan aujourd’hui</span></div><div><b>${p ? kgTxt(p.goalKg) : '—'}</b><span>objectif</span></div></div>
    ${verdict ? `<p class="verdict">${esc(verdict)}</p>` : ''}${p ? chart() : ''}
    ${waistCard()}
    ${historyBox()}
    <div class="wl-list">${weights().slice(-6).reverse().map((w) => `<div><b>${fr(w.kg)}</b><span>${esc(dWhen(w.d))}</span><button data-act="del-w" data-d="${w.d}" aria-label="Supprimer">${IC.x}</button></div>`).join('')}</div>`;
}

/* ===== La séance : un seul écran, salle 1 puis salle 2. Aucun minuteur, aucun bouton « Démarrer ». ===== */
const Player = { on: false, pl: null, sel: null };
let endedView = false;
function allEx(pl) { return [].concat.apply([], pl.blocks.filter((b) => b.t === 'force').map((b) => b.ex)); }
/* Exercices dont il note les perfs (⭐) : peu, les importants. Les autres : une simple coche. */
const TRK0 = ['chin', 'dips', 'pushup', 'bench', 'latpull', 'press'];
function trackList() { return Array.isArray(S.prefs.track6) ? S.prefs.track6 : TRK0; }
function isTracked(e) { return !e.ref && trackList().includes(e.id); }
function histOf(id) { const h = S.hist && S.hist[id]; return h && Array.isArray(h.list) ? h.list : []; }
function stash() {   // une séance restée ouverte : ce qui a été noté est enregistré avant d'en ouvrir une autre
  const A = S.active; if (!A) return; try { savePerf(A, plan(A.sids, A.date)); } catch (e) { /* séance illisible : ignorée */ }
  S.active = null;
}
function startPlayer(sids, date) {
  const d = date || todayISO(); const ids = Array.isArray(sids) ? sids : String(sids).split(',');
  const same = S.active && S.active.v4 && S.active.date === d && S.active.sids.join() === ids.join();
  if (!same) { stash(); S.active = { v4: true, id: 'l-' + d + '-' + uid(), sids: ids, date: d, startedAt: Date.now(), ok: {}, sets: {}, kg: {}, km: '', runReps: '', test: {} }; }
  if (!S.active.sets) S.active.sets = {}; if (!S.active.kg) S.active.kg = {}; if (!S.active.test) S.active.test = {};
  Player.on = true; Player.sel = null; Player.pl = plan(ids, d); endedView = false; $('#toast').hidden = true;
  saveLocal(); summary(); closeSheet();
  $('#player').hidden = false; document.body.classList.add('locked'); drawPlayer(); $('#player').scrollTop = 0;
}
function chk(k, A) { return `<button class="chk${A.ok[k] ? ' on' : ''}" data-act="x-ok" data-k="${esc(k)}" aria-label="Fait">✓</button>`; }
function doseTxt(e) { return e.n + ' × ' + (e.lo === e.hi ? e.lo : e.lo + '–' + e.hi) + (e.per ? ' ' + e.per : ''); }
function ruleTxt(e) {
  if (e.kg && e.step > 0) return 'Quand tu fais ' + e.hi + ' partout : +' + kgTxt(e.step) + ' kg.';
  if (e.stages) return 'Une rep de plus à chaque séance, sans jamais forcer.';
  if (e.harder) return 'Quand tu fais ' + e.hi + ' partout : ' + e.harder + '.';
  return '';
}
function setTarget(e, i, A) {
  if (e.nums && e.nums.length) return e.nums[Math.min(i, e.nums.length - 1)];
  const cur = A.sets[e.id] || []; for (let j = i - 1; j >= 0; j--) if (cur[j] != null) return cur[j];
  return e.lo || 1;
}
function exOn(e, A) { return isTracked(e) ? (A.sets[e.id] || []).filter((x) => x != null).length >= e.n : !!A.ok[e.id]; }
/* Un exercice : dessin, nom, dose, objectif du jour, consigne. */
function exHead(e, A, ro, tag) {
  const tr = !ro && isTracked(e);
  const dose = doseTxt(e) + (e.eff ? ' · ' + e.eff : '') + (e.rest ? ' · repos ' + e.rest : '');
  let h = `<div class="exh">${wg(e.pic)}<div class="exm">${tag ? `<i class="tag">${tag}</i>` : ''}<b>${esc(e.name)}</b><span class="dose">${esc(dose)}</span></div>${!ro && !tr ? chk(e.id, A) : ''}</div>`;
  if (tr) h += `<p class="goal">🎯 <b>${esc(e.goal)}</b>${e.last ? `<i>Dernière fois : ${esc(e.last)}</i>` : ''}</p>`;
  else if (!e.ref) { const r = ruleTxt(e); if (r) h += `<p class="rule">📈 ${esc(r)}</p>`; }
  h += `<p class="cue">${esc(e.cue)}</p>`;
  if (tr) { const h4 = histOf(e.id).slice(-4); if (h4.length > 1) h += `<p class="evo">📈 ${h4.map((x) => esc((e.kg && x.kg ? kgTxt(x.kg) + ' kg × ' : '') + compact(x.reps))).join(' → ')}</p>`; }
  return h;
}
/* Les cases à toucher : une par série (ou par tour dans un superset, les deux exercices l'un sous l'autre). */
function trackPanel(list, A, sup) {
  if (!list.length) return '';
  const sel = Player.sel; const se = sel ? list.find((e) => e.id === sel.x) : null;
  const rows = list.map((e) => {
    const sets = A.sets[e.id] || []; const n = Math.max(e.n, sets.length);
    const bx = Array.from({ length: n }, (_, i) => { const v = sets[i];
      return `<button class="sb${v != null ? ' on' : ''}${se === e && sel.i === i ? ' sel' : ''}" data-act="set-tap" data-x="${esc(e.id)}" data-i="${i}" aria-label="${esc(e.name)}, série ${i + 1}"><b>${v != null ? v : setTarget(e, i, A)}</b><i>${v != null ? '✓' : i + 1}</i></button>`; }).join('');
    const kgv = A.kg[e.id] != null ? A.kg[e.id] : (e.gkg != null ? kgTxt(e.gkg) : (S.loads[e.id] && S.loads[e.id].kg > 0 ? kgTxt(S.loads[e.id].kg) : ''));
    return `<div class="rrow">${sup ? `<span class="rl"><i class="tag">${e.tag}</i>${esc(e.name.split(',')[0])}</span>` : ''}${e.kg ? `<label class="kgin">Charge (${esc(e.kgl || 'kg')})<input data-in="kg" data-x="${esc(e.id)}" inputmode="decimal" placeholder="?" value="${esc(kgv)}"></label>` : ''}<div class="sets" style="--n:${Math.min(8, Math.max(5, n))}">${bx}</div></div>`;
  }).join('');
  const ids = esc(list.map((e) => e.id).join(',')); const open = list.some((e) => (A.sets[e.id] || []).filter((x) => x != null).length < e.n);
  const cur = se ? (A.sets[se.id] || [])[sel.i] : null;
  const st = se ? `<div class="sst"><span>${sup ? se.tag + ' · tour ' : 'Série '}${sel.i + 1}</span><button data-act="set-adj" data-x="${esc(se.id)}" data-v="-1" aria-label="Moins">−</button><b>${cur != null ? cur : '–'}</b><button data-act="set-adj" data-x="${esc(se.id)}" data-v="1" aria-label="Plus">+</button><button class="clr" data-act="set-clr" data-x="${esc(se.id)}">effacer</button></div>` : '';
  return `<div class="rounds">${sup ? '<p class="rh">Coche tes tours</p>' : ''}${rows}${st}
    <div class="fillr"><button class="addb" data-act="set-add" data-xs="${ids}">＋ ${sup ? 'un tour' : 'une série'}</button>${open ? `<button class="fillb" data-act="x-fill" data-xs="${ids}">✓ Tout fait comme prévu</button>` : '<span class="alld">✓ Tout est noté</span>'}</div>
    ${S.prefs.hintSets ? '' : '<p class="hint2">Touche une case après chaque série : le chiffre prévu est déjà dedans. Retouche-la pour le corriger.</p>'}</div>`;
}
function blockOf(id) { return Player.pl.blocks.find((b) => b.t === 'force' && b.ex.some((x) => x.id === id)); }
function exOf(id) { const b = blockOf(id); return b ? b.ex.find((x) => x.id === id) : null; }
function redraw(id) {
  const b = blockOf(id); const el = b ? document.querySelector('#player [data-b="' + b.id + '"]') : null;
  if (el) el.outerHTML = blockHtml(b, S.active, Player.pl, false); else drawPlayer();
}
/* Enregistre ce qui a été noté (à la fin de la séance, ou si elle est restée ouverte). */
function savePerf(A, pl) {
  const now = Date.now(); const recs = []; const up = {}; const MK = { chin: 'pl', pushup: 'pu', dips: 'dips' }; if (!S.hist) S.hist = {};
  allEx(pl).forEach((e) => {
    if (e.ref) return; const reps = (A.sets && A.sets[e.id] || []).filter((x) => x != null); if (!reps.length) return;
    let kg = e.kg ? numIn(A.kg && A.kg[e.id]) : 0;
    if (e.kg && kg == null) kg = e.gkg != null ? e.gkg : (S.loads[e.id] && S.loads[e.id].kg != null ? S.loads[e.id].kg : null);
    const mx = Math.max.apply(null, reps); const pb = S.best[e.id] || {};
    if (MK[e.id] && mx > (S.maxes[MK[e.id]] || 0)) up[MK[e.id]] = mx;
    if (e.kg && kg > 0) { if (pb.kg != null && kg > pb.kg) recs.push(e.name + ' : ' + kgTxt(kg) + ' kg'); if (pb.kg == null || kg > pb.kg) S.best[e.id] = { kg, at: now }; }
    else if (!e.kg) { if (pb.reps != null && mx > pb.reps) recs.push(e.name + ' : ' + mx + ' d’affilée'); if (pb.reps == null || mx > pb.reps) S.best[e.id] = { reps: mx, at: now }; }
    const list = histOf(e.id).filter((x) => x.d !== A.date).concat([{ d: A.date, kg: e.kg ? kg : 0, reps }]).sort((a, b) => (a.d < b.d ? -1 : (a.d > b.d ? 1 : 0))).slice(-12);
    S.hist[e.id] = { list, at: now }; const top = list[list.length - 1]; S.loads[e.id] = { kg: top.kg, reps: top.reps, full: top.d !== A.date || reps.length >= e.n, at: now };
  });
  pl.blocks.filter((b) => b.t === 'run').forEach((b) => {
    const k = b.sid + ':run'; const km = numIn(A.km); const rr = parseInt(A.runReps, 10);
    const L = Object.assign({}, S.loads[k]); if (km != null && km > 0) L.km = km; if (Number.isFinite(rr) && rr > 0) L.reps = rr;
    if (L.km || L.reps) { L.at = now; S.loads[k] = L; }
    if (b.run.t === 'long' && km != null && km > (S.maxes.km || 0)) up.km = km;
  });
  if (Object.keys(up).length) S.maxes = Object.assign({}, S.maxes, up, { at: now });   // « Mes chiffres » suit ce qu'il fait vraiment
  const T = {}; Object.keys(CRIT).forEach((k) => { const v = numIn(A.test && A.test[k]); if (v != null && v > 0) T[k] = v; });
  if (Object.keys(T).length) { const m = S.maxes; const hist = (m.hist || []).concat([Object.assign({ d: A.date }, T)]); S.maxes = Object.assign({}, m, T, { at: now, hist }); }
  return recs;
}
function itemsHtml(items) {
  return `<div class="items">${items.map((x) => `<div class="it">${wg(x.pic, 'sm')}<span><b>${esc(x.name)}</b>${x.q ? `<em>${esc(x.q)}</em>` : ''}${x.cue ? `<small>${esc(x.cue)}</small>` : ''}</span></div>`).join('')}</div>`;
}
function blk(icon, title, sub, body, cls, right, id) { return `<section class="blk ${cls || ''}"${id ? ` data-b="${id}"` : ''}><h3><span>${icon}</span><b>${esc(title)}</b>${right || ''}</h3>${sub ? `<p class="bsub">${esc(sub)}</p>` : ''}${body}</section>`; }
function blockHtml(b, A, pl, ro) {
  if (b.t === 'force') {
    const tog = (e) => (ro || e.ref ? '' : `<button class="trkb" data-act="trk" data-x="${esc(e.id)}">${isTracked(e) ? '⭐ Perfs notées · ne plus noter' : '☆ Noter mes perfs ici'}</button>`);
    const cls = (e) => 'ex' + (!ro && exOn(e, A) ? ' on' : '');
    if (!b.sup) return blk('🏋️', b.title, b.sub, b.ex.map((e) => `<div class="${cls(e)}" data-x="${esc(e.id)}">${exHead(e, A, ro)}${!ro && isTracked(e) ? trackPanel([e], A, false) : ''}${tog(e)}</div>`).join(''), '', '', b.id);
    const sub = b.n + ' tours · enchaîne ' + b.ex.map((e) => e.tag).join(' → ') + ' sans pause · repos ' + b.rest;
    return blk('🔁', (b.ex.length > 2 ? 'Triplé ' : 'Superset ') + b.L + ' · ' + b.title, sub,
      `<div class="pair">${b.ex.map((e) => `<div class="${cls(e)}" data-x="${esc(e.id)}">${exHead(e, A, ro, e.tag)}${tog(e)}</div>`).join('')}</div>${ro ? '' : trackPanel(b.ex.filter(isTracked), A, true)}`, 'sup', '', b.id);
  }
  if (b.t === 'warm' || b.t === 'stretch' || b.t === 'note') {
    const icon = b.t === 'warm' ? '🔥' : (b.t === 'stretch' ? '🧘' : (b.plyo ? '💥' : '🎯'));
    return blk(icon, b.title, b.sub, itemsHtml(b.items), !ro && A.ok[b.id] ? 'on' : '', ro || !b.z ? '' : chk(b.id, A));
  }
  if (b.t === 'run') {
    const R = b.run; const k = b.sid + ':run'; const G = b.goal; const inter = R.t === 'inter';
    const sub2 = [G.how, G.note].filter(Boolean).join(' · ');
    return blk('🏃', inter ? 'Fractionné en côte' : 'Sortie longue', inter ? 'Marche vite 3 min pour t’échauffer, puis :' : 'Une allure où tu peux parler.',
      `<div class="ex${!ro && A.ok[k] ? ' on' : ''}"><div class="exh">${wg(inter ? 'treadmill-incline-walk' : 'running')}<div class="exm"><b>${esc(G.goal)}</b>${sub2 ? `<span class="dose">${esc(sub2)}</span>` : ''}</div>${ro ? '' : chk(k, A)}</div>
      ${G.last ? `<p class="goal"><i>Dernière fois : ${esc(G.last)}</i></p>` : ''}<p class="cue">${esc(R.c)}</p>
      ${ro ? '' : (inter ? `<label class="kgin">répétitions faites<input data-in="runReps" inputmode="numeric" placeholder="${G.n}" value="${esc(A.runReps || '')}"></label>` : `<label class="kgin">km faits<input data-in="km" inputmode="decimal" placeholder="${esc(kgTxt(G.km))}" value="${esc(A.km || '')}"></label>`)}</div>`);
  }
  if (b.t === 'circuit') {
    const tours = ro ? '' : `<div class="tours">${Array.from({ length: b.n }, (_, i) => `<button class="tour${A.ok[b.id + ':' + i] ? ' on' : ''}" data-act="x-ok" data-k="${b.id}:${i}">Tour ${i + 1}</button>`).join('')}</div>`;
    return blk('⚡', b.title, b.n + ' tours · ' + b.min + ' min · enchaîne les 5 ateliers, repos ' + b.rest, `<div class="circ">${b.st.map((x, i) => `<div class="st"><i>${i + 1}</i>${wg(x.pic, 'sm')}<span><b>${esc(x.name)}</b><em>${esc(x.q)}</em></span></div>`).join('')}</div>${tours}`);
  }
  if (b.t === 'tapis') {
    const T = b.dose; const k = b.sid + ':tapis';
    return blk('⛰️', 'Tapis incliné', 'pour finir',
      `<div class="ex${!ro && A.ok[k] ? ' on' : ''}"><div class="exh">${wg('treadmill-incline-walk')}<div class="exm"><b>${esc(T.min)} min · pente 15 % · ${esc(T.speed)} km/h</b><span class="dose">sans tenir les poignées · 12 % si les mollets tirent</span></div>${ro ? '' : chk(k, A)}</div>${T.c ? `<p class="cue">${esc(T.c)}</p>` : ''}</div>`);
  }
  return '';
}
function sessionHtml(pl, A, ro) {
  let h = ''; let z = 0; const s = pl.s;
  if (pl.test && !ro && pl.tests.length) h += blk('🧪', 'Test de niveau', 'Volume réduit cette semaine. Après l’échauffement, donne ton maximum et note-le :', pl.tests.map((k) => `<label class="kgin">${esc(CRIT[k][0])} (${esc(CRIT[k][1])})<input data-in="test" data-x="${k}" inputmode="decimal" value="${esc(A.test[k] != null ? A.test[k] : '')}"></label>`).join(''), 'test');
  pl.blocks.forEach((b) => {
    if (b.z && b.z !== z) { z = b.z; h += `<div class="zone z${z}"><span>${z}</span><div><b>${z === 1 ? 'Salle poids du corps' : esc(s.z2 || 'Salle machines')}</b><small>${z === 1 ? 'Tu fais tout ce bloc ici, puis tu changes de salle une seule fois.' : 'Tu finis ici : plus aucun aller-retour.'}</small></div></div>`; }
    h += blockHtml(b, A, pl, ro);
  });
  return h;
}
function drawPlayer() {
  const A = S.active; const pl = Player.pl; const s = pl.s; const t = todayISO();
  let h = `<header class="phd"><button class="ib" data-act="p-quit" aria-label="Fermer">${IC.x}</button><div><small>${esc(A.date === t ? 'Séance du jour' : longDate(A.date))} · semaine ${pl.w} · niveau ${lvl().n}</small><h1>${esc(s.emoji + ' ' + s.name)}</h1></div><button class="ib painb" data-act="pain" aria-label="Douleur">⚠️</button></header>`;
  if (pl.deload) h += '<p class="ban">🌙 Semaine allégée : une série en moins partout. C’est voulu, c’est là que le corps progresse.</p>';
  if (pl.damp) h += '<p class="ban">🧯 Jambes collées à une séance de course : une série en moins sur les jambes, tapis plus court.</p>';
  h += sessionHtml(pl, A, false);
  h += `<div class="pfoot">${btn('pri big', 'p-finish', '✅ Séance faite')}</div><p class="credit">Dessins : Workout Guide (Bryl Lim, d’après Everkinetic), CC BY-SA 4.0, couleur modifiée.</p>`;
  $('#player').className = 'player'; $('#player').innerHTML = h;
}
const numIn = (v) => { const x = parseFloat(String(v == null ? '' : v).replace(',', '.')); return Number.isFinite(x) ? x : null; };
function finish() {
  const A = S.active; const pl = Player.pl; const now = Date.now(); const recs = savePerf(A, pl); const km = numIn(A.km);
  const same = doneLog().filter((e) => e.date === A.date); const prev = same.find((e) => (e.sids || [e.sid]).join() === A.sids.join() && !e.alt);
  same.forEach((e) => { if (e !== prev) { e.del = true; e.at = now; } });   // une séance par jour : celle qu'il vient de faire
  const id = prev ? prev.id : A.id;
  S.log[id] = { id, date: A.date, sid: A.sids[0], sids: A.sids, done: true, km: km || (prev && prev.km) || null, at: now };
  if (S.ck[A.date] && S.ck[A.date].st === 'miss') S.ck[A.date] = { st: '', at: now };
  S.active = null; changed(true);
  const W = weekOf(A.date); endedView = true;
  $('#player').className = 'player ended';
  $('#player').innerHTML = `<div class="endv"><div class="burst">✓</div><h1>Séance faite</h1>
    ${recs.length ? `<div class="recs">${recs.map((r) => `<span>🏆 Record · ${esc(r)}</span>`).join('')}</div>` : ''}
    <div class="bravo"><b>${W.count}/5</b><span>${esc(weekMsg(W))}</span></div>
    <p class="coach">« ${esc(coachLine())} »</p>${btn('pri big', 'p-close', 'Fermer')}</div>`;
}
function closePlayer() { Player.on = false; $('#player').hidden = true; document.body.classList.remove('locked'); endedView = false; render(); }
/* Mes perfs (onglet Progrès) : l'évolution des exercices notés */
function perfBox() {
  const names = {}; D.sessions.forEach((s) => s.blocks.forEach((b) => (b.ex || []).forEach((e) => { names[e.id] = e; })));
  const ids = Object.keys(S.hist || {}).filter((id) => names[id] && histOf(id).length).sort((a, b) => (trackList().indexOf(a) + 99) % 99 - (trackList().indexOf(b) + 99) % 99);
  if (!ids.length) return `<div class="card perf"><b>Mes perfs</b><p>Pendant la séance, touche une case après chaque série sur tes exercices ⭐ (tractions, dips, pompes, développé couché, tirage vertical, presse). Ton évolution s’affichera ici.</p></div>`;
  return `<div class="card perf"><b>Mes perfs</b>${ids.map((id) => { const e = names[id]; const h = histOf(id); const first = h[0]; const last = h[h.length - 1]; const pb = S.best[id] || {};
    const one = (x) => (e.kg && x.kg ? kgTxt(x.kg) + ' kg × ' : '') + compact(x.reps);
    return `<div class="pr"><span><b>${esc(e.name)}</b><small>${h.length > 1 ? esc(dShort(first.d)) + ' : ' + esc(one(first)) + ' → ' : ''}${esc(dShort(last.d))} : <u>${esc(one(last))}</u></small></span>${pb.kg != null ? `<em>🏆 ${kgTxt(pb.kg)} kg</em>` : (pb.reps != null ? `<em>🏆 ${pb.reps}</em>` : '')}</div>`; }).join('')}</div>`;
}

/* ===== Profil, partage ===== */
/* ===== Profil, partage ===== */
function profileSheet() {
  const p = P() || { name: AMI_NAME || '', startKg: '', goalKg: '', startDate: todayISO(), heightCm: '', age: '' };
  $('#sheet').className = 'sheet';
  $('#sheet').innerHTML = `<div class="sh flat"><button class="ib close" data-act="close" aria-label="Fermer">${IC.x}</button><h1>${P() ? 'Profil' : 'Ton profil'}</h1></div>
    <div class="shb"><form class="form" data-form="profile">
      <label>Prénom<input name="name" value="${esc(p.name)}" autocomplete="given-name" required></label>
      <div class="two"><label>Poids actuel<input name="startKg" inputmode="decimal" value="${p.startKg !== '' ? esc(kgTxt(p.startKg)) : ''}" placeholder="kg" required></label>
      <label>Objectif<input name="goalKg" inputmode="decimal" value="${p.goalKg !== '' ? esc(kgTxt(p.goalKg)) : ''}" placeholder="kg" required></label></div>
      <div class="two"><label>Taille<input name="heightCm" inputmode="numeric" value="${esc(p.heightCm)}" placeholder="cm" required></label>
      <label>Âge<input name="age" inputmode="numeric" value="${esc(p.age)}" required></label></div>
      <label>Semaine 1 à partir du<input name="startDate" type="date" value="${esc(p.startDate)}" required></label>
      <button class="cta" type="submit">Enregistrer</button></form>
      ${AMI ? '' : `<button class="row-btn" data-act="share">${IC.share}<span>Envoyer le programme à un ami</span></button>
      <p class="hint">Son lien n’ouvre que le programme, sur son téléphone : pas de compte, rien de StayClean, son poids à lui.</p>
      <a class="link" href="calories.html">Ancienne appli Mes Calories</a>`}</div>`;
  openSheet();
}
function saveProfile(form) {
  const f = new FormData(form);
  const mode = P() && P().mode === 'muscle' ? 'muscle' : undefined;
  const p = { mode, name: String(f.get('name') || '').trim().slice(0, 40), startKg: num(f.get('startKg')), goalKg: num(f.get('goalKg')), heightCm: num(f.get('heightCm')), age: num(f.get('age')), startDate: String(f.get('startDate') || '') };
  if (!p.name || !(p.startKg > 40 && p.startKg < 300) || !(p.goalKg > 40 && p.goalKg < 300 && (mode === 'muscle' || p.goalKg < p.startKg)) || !(p.heightCm > 120 && p.heightCm < 230) || !(p.age > 12 && p.age < 100) || !/^\d{4}-\d{2}-\d{2}$/.test(p.startDate)) { toast('Vérifie les chiffres : objectif plus bas que le poids actuel.'); return; }
  S.profile = p; S.profileAt = Date.now();
  if (!weights().length) { S.weights[todayISO()] = { kg: p.startKg, at: Date.now() }; S.dirtyW[todayISO()] = 1; }
  wDraft = null; closeSheet(); changed(true); toast('C’est enregistré.');
}
async function share() {
  const name = (prompt('Prénom de ton ami ?', '') || '').trim();
  const url = location.origin + location.pathname + '?ami=' + encodeURIComponent(name || '1');
  const text = (name ? name + ', v' : 'V') + 'oici le programme Mon Programme. Ouvre le lien, mets ton poids, puis « Ajouter à l’écran d’accueil ».';
  try { if (navigator.share) { await navigator.share({ title: 'Mon Programme', text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('Lien copié.'); } catch (e) { prompt('Copie ce lien :', url); }
}

/* ===== Actions ===== */
function wipeDay(d) { const now = Date.now(); doneLog().filter((e) => e.date === d).forEach((e) => { e.del = true; e.at = now; }); }
/* La séance que l'appli affichait ce jour-là, sans tenir compte de ce qui y est noté. */
function plannedFor(d) { const ck = Object.assign({}, S.ck); delete ck[d]; const T = WK.plan({ date: d, entries: entries().filter((e) => e.date !== d), ck, start: startDay(), raw: true }).today; return T && ['plan', 'catch', 'bonus'].includes(T.kind) ? T.sids[0] : ''; }
function logDay(d, sid, alt) { const id = 'm-' + d + '-' + uid(); S.log[id] = { id, date: d, sid, sids: [sid], done: true, manual: true, at: Date.now() }; if (alt) S.log[id].alt = alt; return id; }
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act; const A = S.active; const t = todayISO();
  switch (a) {
    case 'tab': tab = b.dataset.tab; closeSheet(); render(); scrollTo(0, 0); break;
    case 'close': if (!S.prefs.tour6) { S.prefs.tour6 = true; saveLocal(); } closeSheet(); if (!Player.on) render(); break;
    case 'tour-ok': S.prefs.tour6 = true; saveLocal(); closeSheet(); render(); break;
    case 'profile': profileSheet(); break;
    case 'share': share(); break;
    case 'go-agenda': location.href = 'index.html'; break;
    /* poids, taille, assiette (inchangés) */
    case 'w-': wDraft = Math.round((wDraft - 0.1) * 10) / 10; renderWeight(); break;
    case 'w+': wDraft = Math.round((wDraft + 0.1) * 10) / 10; renderWeight(); break;
    case 'save-w': { if (!(wDraft > 40 && wDraft < 300)) return; S.weights[t] = { kg: wDraft, at: Date.now() }; S.dirtyW[t] = 1; changed(false); toast('Pesée enregistrée'); break; }
    case 'del-w': { const d = b.dataset.d; if (!confirm('Supprimer la pesée ' + dWhen(d) + ' ?')) return; delete S.weights[d]; S.dirtyW[d] = 1; wDraft = null; changed(false); break; }
    case 'prot': { const d = Object.assign({ prot: 0, cre: false }, S.day[t]); d.prot = Math.max(0, d.prot + (+b.dataset.g)); S.day[t] = d; saveLocal(); renderFood(); break; }
    case 'cre': { const d = Object.assign({ prot: 0, cre: false }, S.day[t]); d.cre = !d.cre; S.day[t] = d; saveLocal(); renderFood(); break; }
    case 'kcal-': case 'kcal+': S.prefs.kcal = Math.min(3200, Math.max(1500, (S.prefs.kcal || nutrition().target) + (a === 'kcal+' ? 50 : -50))); saveLocal(); renderFood(); break;
    case 'wa-': waistDraft = Math.round((waistDraft - 0.5) * 10) / 10; renderWeight(); break;
    case 'wa+': waistDraft = Math.round((waistDraft + 0.5) * 10) / 10; renderWeight(); break;
    case 'save-wa': { if (!(waistDraft > 40 && waistDraft < 250)) return; S.waist[t] = waistDraft; saveLocal(); renderWeight(); toast('Tour de taille enregistré'); break; }
    /* vues */
    case 'view': UI.view = b.dataset.v; UI.wk = 0; UI.mo = null; closeSheet(); render(); scrollTo(0, 0); break;
    case 'wk-nav': UI.wk = +b.dataset.d === 0 ? 0 : UI.wk + (+b.dataset.d); render(); break;
    case 'mo-nav': { const dd = +b.dataset.d; if (!dd) UI.mo = null; else { const mc = UI.mo; let m = mc.m + dd; let y = mc.y; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } UI.mo = { y, m }; } render(); break; }
    case 'day': daySheet(b.dataset.d); break;
    /* un jour : fait, pas fait, changer */
    case 'd-done': { const d = b.dataset.d; const { D } = dayOf(d); const ids = D.sids.filter((x) => x !== 'R'); if (!ids.length) { changeSheet(d); break; }
      if (A && A.date === d && A.sids.join() === ids.join()) { try { savePerf(A, plan(ids, d)); } catch (e) { /* rien */ } S.active = null; }
      wipeDay(d); logDay(d, ids[0]); if (S.ck[d] && S.ck[d].st === 'miss') S.ck[d] = { st: '', at: Date.now() };
      closeSheet(); changed(true); toast('✅ ' + sess(ids[0]).short + ' : fait. Bien joué.'); break; }
    case 'd-miss': { const d = b.dataset.d; const { D } = dayOf(d); const sid = WK.TPL[D.i] === 'R' ? '' : (D.kind === 'done' && D.alt ? plannedFor(d) : (D.sids[0] || ''));
      wipeDay(d); S.ck[d] = sid ? { st: 'miss', sid, at: Date.now() } : { st: '', at: Date.now() };   // un jour de repos redevient simplement un repos
      closeSheet(); changed(true);
      const W = weekOf(d); const to = sid ? W.days.find((x) => x.kind === 'catch' && x.sids[0] === sid) : null;
      toast('❌ Noté.' + (sid && WK.isMand(sid) && W.left.includes(sid) ? ' ' + sess(sid).short + (to ? ' passe à ' + dayLong(to.date) + '.' : ' : à caser un autre jour.') : '')); break; }
    case 'd-undo': { const d = b.dataset.d; const c = S.ck[d] || {}; S.ck[d] = { st: '', at: Date.now() };
      if (d < t) { const sid = c.sid && sess(c.sid) ? c.sid : plannedFor(d); if (sid) logDay(d, sid); }
      closeSheet(); changed(true); toast(d < t ? '✅ Compté comme fait' : '↺ C’est reparti'); break; }
    case 'd-clear': { const d = b.dataset.d; wipeDay(d); closeSheet(); changed(true); toast('↺ Annulé'); break; }
    case 'd-change': changeSheet(b.dataset.d); break;
    case 'd-reset': { const d = b.dataset.d; S.ck[d] = { st: '', at: Date.now() }; closeSheet(); changed(true); toast('↺ Séance prévue remise'); break; }
    case 'd-pick': { const d = b.dataset.d; const sid = b.dataset.sid; const alt = b.dataset.alt || ''; const { D } = dayOf(d); const pending = d >= t && D.kind !== 'done'; let msg;
      if (pending && !alt) {
        const o = WK.options(wo({ day: d })).find((x) => x.sid === sid && !!x.again === !!b.dataset.again);
        S.ck[d] = b.dataset.again ? { st: 'swap', sid, again: true, at: Date.now() } : { st: 'swap', sid, at: Date.now() };
        msg = '🔄 ' + (d === t ? 'Aujourd’hui' : longDate(d)) + ' : ' + (sid === 'R' ? 'repos' : sess(sid).short) + '.' + (o && o.moves.length ? ' ' + o.moves.map((m) => sess(m.sid).short + (m.to ? ' passe à ' + dayLong(m.to) : ' reste à caser')).join(', ') + '.' : '');
      } else {
        wipeDay(d); logDay(d, sid, alt); S.ck[d] = { st: '', at: Date.now() }; if (A && A.date === d) S.active = null;
        msg = '✅ ' + longDate(d) + ' : ' + (alt ? ALT[alt][1] : sess(sid).short);
      }
      closeSheet(); changed(true); toast(msg); break; }
    /* séance */
    case 'open': closeSheet(); startPlayer(b.dataset.sids.split(','), b.dataset.d || t); break;
    case 'preview': previewSheet(b.dataset.sid, b.dataset.d); break;
    case 'pain': painSheet(); break;
    case 'x-ok': { const k = b.dataset.k; A.ok[k] = !A.ok[k]; b.classList.toggle('on', !!A.ok[k]); const c = b.closest('.ex, .blk'); if (c && b.classList.contains('chk')) c.classList.toggle('on', !!A.ok[k]); saveLocal(); break; }
    case 'x-fill': { const ids = b.dataset.xs.split(','); ids.forEach((id) => { const e = exOf(id); if (!e) return; const sets = A.sets[id] || (A.sets[id] = []);
        for (let i = 0; i < e.n; i++) if (sets[i] == null) sets[i] = setTarget(e, i, A); A.ok[id] = true; });
      S.prefs.hintSets = true; Player.sel = null; saveLocal(); redraw(ids[0]); break; }
    case 'set-tap': { const id = b.dataset.x; const i = +b.dataset.i; const e = exOf(id); if (!e) break; const sets = A.sets[id] || (A.sets[id] = []);
      if (sets[i] == null) { sets[i] = setTarget(e, i, A); Player.sel = null; } else Player.sel = Player.sel && Player.sel.x === id && Player.sel.i === i ? null : { x: id, i };
      A.ok[id] = sets.some((x) => x != null); S.prefs.hintSets = true; saveLocal(); redraw(id); break; }
    case 'set-adj': { const id = b.dataset.x; const sel = Player.sel; if (!sel || sel.x !== id) break; const sets = A.sets[id] || (A.sets[id] = []);
      sets[sel.i] = Math.max(0, Math.min(300, (sets[sel.i] != null ? sets[sel.i] : 0) + (+b.dataset.v))); A.ok[id] = true; saveLocal(); redraw(id); break; }
    case 'set-clr': { const id = b.dataset.x; const sel = Player.sel; if (!sel || sel.x !== id) break; const sets = A.sets[id] || [];
      sets[sel.i] = null; while (sets.length && sets[sets.length - 1] == null) sets.pop(); A.ok[id] = sets.some((x) => x != null); Player.sel = null; saveLocal(); redraw(id); break; }
    case 'set-add': { const ids = b.dataset.xs.split(','); ids.forEach((id) => { const e = exOf(id); if (!e) return; const sets = A.sets[id] || (A.sets[id] = []);
        const n = Math.max(e.n, sets.length); for (let i = sets.length; i < n; i++) sets[i] = null; sets[n] = null; });
      Player.sel = null; saveLocal(); redraw(ids[0]); break; }
    case 'trk': { const id = b.dataset.x; const L = trackList().slice(); const k = L.indexOf(id); if (k >= 0) L.splice(k, 1); else L.push(id);
      S.prefs.track6 = L; Player.sel = null; saveLocal(); redraw(id); break; }
    case 'p-finish': finish(); break;
    case 'p-quit': closeSheet(); if (!endedView && A) toast('Ce que tu as noté est gardé.'); closePlayer(); break;
    case 'p-close': closePlayer(); break;
    /* mes chiffres */
    case 'maxes': maxDraft = null; maxSheet(); break;
    case 'mx-': case 'mx+': { const k = b.dataset.k; const st = +b.dataset.s; maxDraft[k] = Math.max(0, Math.min(400, r1(maxDraft[k] + (a === 'mx+' ? st : -st)))); maxSheet(); break; }
    case 'mx-save': { const m = S.maxes; const hist = (m.hist || []).filter((h) => h.d !== t); hist.push(Object.assign({ d: t }, maxDraft));
      S.maxes = Object.assign({}, m, maxDraft, { at: Date.now(), hist }); maxDraft = null; closeSheet(); changed(true); toast('Chiffres enregistrés'); break; }
    default: break;
  }
});
const saveSoon = debounce(() => saveLocal(), 400);
document.addEventListener('input', (ev) => {
  const el = ev.target.closest('[data-in]'); if (!el || !S.active) return; const A = S.active; const k = el.dataset.in; const v = el.value.slice(0, 40);
  if (k === 'kg') A.kg[el.dataset.x] = v; else if (k === 'test') A.test[el.dataset.x] = v; else A[k] = v;
  saveSoon();
});
document.addEventListener('submit', (ev) => { const f = ev.target.closest('[data-form="profile"]'); if (!f) return; ev.preventDefault(); saveProfile(f); });
/* Nouvelle version en ligne ? L'appli se recharge toute seule (jamais pendant une séance). */
function checkVersion() {
  if (Player.on || !navigator.onLine) return;
  fetch('sport/version.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => {
    if (!j || !(j.v > VER) || Player.on) return; let seen = '';
    try { seen = sessionStorage.getItem('sp.reload') || ''; sessionStorage.setItem('sp.reload', String(j.v)); } catch (e) { return; }
    if (seen !== String(j.v)) location.reload();
  }).catch(() => { /* hors ligne */ });
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || Player.on) return;
  if (settle()) saveLocal(); render(); summary(); if (Acc.on) pull(); checkVersion();
});
window.addEventListener('online', () => { if (Acc.on) pull(); });

/* ===== Démarrage ===== */
if (!S.profile && !AMI) { const c = agendaConf(); if (c) S.profile = defaultProfile(c.prenom); }
/* séances notées avec les tout premiers programmes (J1…J6, piscine) → codes actuels */
(function () { const M = { J1: 'S2', J2: 'S4', J3: 'S1', J4: 'B', J5: 'S3', J6: 'S5', P: 'B' }; let ch = false;
  Object.values(S.log).forEach((e) => { if (!e) return; const ids = e.sids || [e.sid]; if (ids.some((x) => M[x])) { e.sids = ids.map((x) => M[x] || x); e.sid = e.sids[0]; e.at = Date.now(); ch = true; } });
  Object.values(S.log).forEach((e) => { if (e && !e.del && (e.sids || [e.sid]).some((x) => !sess(x))) { e.sids = (e.sids || [e.sid]).filter((x) => sess(x)); if (!e.sids.length) e.del = true; else e.sid = e.sids[0]; e.at = Date.now(); ch = true; } });
  if (ch) { S.dirtyDoc = true; saveLocal(); } })();
/* v4.1 (03/12/2026) : profil de Mohamed, niveau 1 à partir du lundi 30 novembre */
if (!AMI && S.profile && !S.prefs.v41) {
  Object.assign(S.profile, { startKg: 103, goalKg: 86, goalMonths: 12, heightCm: 184, age: 24, startDate: '2026-11-30' }); S.profileAt = Date.now();
  if (S.prefs.v4) {   // codes de la toute première v4 du 3 décembre au matin
    const M = { S1: 'S2', S2: 'S4', S4: 'S1', P: 'B' }; const mp = (x) => M[x] || x;
    Object.values(S.log).forEach((e) => { if (!e) return; const ids = (e.sids || [e.sid]).map(mp); e.sids = ids; e.sid = ids[0]; e.at = Date.now(); });
    Object.values(S.ck).forEach((c) => { if (c && c.sid) { c.sid = mp(c.sid); c.at = Date.now(); } });
    S.loads = {}; S.best = {};
  }
  S.level = { n: 1, start: '2026-11-30', test: 12, hist: [], at: Date.now() };
  S.prefs.v4 = true; S.prefs.v41 = true; S.prefs.kcal = null; S.dirtyDoc = true; saveLocal();
}
/* v6 (05/12/2026) : un exercice = une seule progression, quel que soit le jour → les perfs déjà notées suivent */
if (!S.prefs.v6) {
  const M = { 'S2:chin': 'chin', 'B:chin': 'chin', 'S1:dips': 'dips', 'B:dips': 'dips', 'S1:defpush': 'pushup', 'S2:aus': 'aus', 'S3:press': 'press', 'S3:bulg': 'bulg', 'S2:dbrow': 'dbrow', 'B:row': 'dbrow',
    'B:ohp': 'ohp', 'S3:lcurl': 'lcurl', 'S3:rdl': 'rdl', 'S3:calf': 'calf', 'S1:latr': 'latr', 'S4:latr': 'latr', 'S1:ohtri': 'ohtri', 'S4:ohtri': 'ohtri', 'B:ohtri': 'ohtri', 'S4:curl': 'curl', 'S2:oiseau': 'oiseau' };
  const NOKG = { chin: 1, dips: 1, pushup: 1, aus: 1 }; let ch = false;
  Object.keys(M).forEach((o) => { const n = M[o];
    ['loads', 'best', 'hist'].forEach((k) => { const v = S[k] && S[k][o]; if (!v || (S[k][n] && (S[k][n].at || 0) >= (v.at || 0))) return;
      const c = JSON.parse(JSON.stringify(v)); if (NOKG[n]) { if (k === 'loads') c.kg = 0; if (k === 'best') delete c.kg; if (k === 'hist' && Array.isArray(c.list)) c.list.forEach((x) => { x.kg = 0; }); }
      if (k === 'best' && NOKG[n] && c.reps == null) return; S[k][n] = c; ch = true; }); });
  if (S.active && S.active.date === todayISO()) { const A = S.active; ['sets', 'kg', 'ok'].forEach((k) => { if (A[k]) Object.keys(M).forEach((o) => { if (A[k][o] != null && A[k][M[o]] == null) A[k][M[o]] = A[k][o]; }); }); }
  /* ses chiffres, tels qu'il les a donnés le 5 décembre : une traction à la fois, 2 à 4 dips, 3 km de course */
  if (!AMI && S.profile) { const m = S.maxes; const add = {}; if (!(m.pl > 0)) add.pl = 1; if (m.dips == null) add.dips = 3; if (m.km == null) add.km = 3;
    if (Object.keys(add).length) { S.maxes = Object.assign({}, m, add, { at: Date.now() }); ch = true; } }
  S.prefs.v6 = true; if (ch) S.dirtyDoc = true; saveLocal();
}
if (S.active && (!S.active.v4 || S.active.date !== todayISO())) stash();   // séance d'un autre jour restée ouverte : ses perfs sont gardées
/* Avec un compte, on attend la fusion avec le serveur avant de figer les jours passés (un autre appareil a peut-être déjà corrigé). */
const waitSync = !AMI && !!agendaConf() && navigator.onLine !== false;
if (!waitSync && settle()) saveLocal();
checkLevel();
render(); summary();
if (!S.profile) profileSheet(); else if (!S.prefs.tour6) tourSheet();
connect().then(() => { if (settle()) { saveLocal(); if (Acc.on) pushSoon(); } summary(); if (!Player.on) render(); });
setTimeout(checkVersion, 4000);
window.__SP = { VER, UI, weekOf, dayOf, lvl, longKm, runGoal, dampFor, get S() { return S; }, Acc, board, wk, weekMsg, daySheet, changeSheet, plan, menuOf, nutrition, planKg, goalOf, settle, avg3, kmWeek, pull, push, render, Player, startPlayer, drawPlayer, finish, entries };
})();
