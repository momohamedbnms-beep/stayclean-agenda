/* Mon Programme (« Le Camp ») — StayClean Agenda. Version 4.1 (03/12/2026), programme athlétique hybride (étude transmise par Mohamed).
   - Semaine type : lun S1 Tirage · mar S2 Course qualité · mer S3 Jambes · jeu S4 Poussée · ven repos/Bonus · sam S5 Longue · dim Récup.
   - Check-in du jour : ✅ Fait · ❌ Pas fait (à rattraper) · 🔄 Changer (garde-fous affichés). Rattrapage, fusion : sport/semaine.js.
   - Séance sur un seul écran : échauffement → force → circuit → tapis incliné → étirements. Aucun minuteur, aucun « Démarrer ».
     Par exercice : dessin, séries × reps, repos, objectif du jour, dernière perf, conseil, case à cocher, reps et kg.
   - Niveaux : test en semaine 12 (2 critères sur 3), tableau de bord du corps, historique des semaines.
   - Depuis l'agenda : même compte (cal_items : pesées partagées avec Mes Calories, programme dans settings/sport).
   - Lien ami « sport.html?ami=Prénom » : tout reste sur SON téléphone.
   Contenu des séances : sport/data.js (généré par sport/sources/gen_sport.py depuis program4.py). */
'use strict';
(function () {
const D = window.SP_DATA || {}; const FR = window.SP_FRAMES || {}; const WK = window.SPWeek;

/* ===== Utilitaires ===== */
const $ = (s, r) => (r || document).querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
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
function mmss(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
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
function mergeMap(a, b) { const o = Object.assign({}, a); for (const [k, v] of Object.entries(b || {})) if (!o[k] || (v.at || 0) > (o[k].at || 0)) o[k] = v; return o; }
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
      Object.assign(S, m);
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
function changed(doc) { if (doc) S.dirtyDoc = true; saveLocal(); summary(); if (Acc.on) pushSoon(); if (!Player.on) render(); }

/* ===== Profil ===== */
function defaultProfile(prenom) { return { name: prenom || 'Mohamed', startKg: 103, goalKg: 86, goalMonths: 12, startDate: '2026-11-30', heightCm: 184, age: 24 }; }
function P() { return S.profile; }

/* ===== Le programme v4 : semaine type, check-in, rattrapage, niveaux (moteur : sport/semaine.js) ===== */
function weekNo(date) { const p = P(); if (!p) return 1; return Math.max(1, Math.floor(diffDays(WK.monday(p.startDate), date || todayISO()) / 7) + 1); }
function isRamadan(date) { const d = date || todayISO(); return !!D.ramadan && d >= D.ramadan[0] && d <= D.ramadan[1]; }
function sess(id) { return D.sessions.find((s) => s.id === id); }
function sname(id) { const s = sess(id); return s ? s.emoji + ' ' + s.short : id; }
function doneLog() { return Object.values(S.log).filter((e) => e && e.done && !e.del).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.at || 0) - (b.at || 0))); }
function entries() { return doneLog().map((e) => ({ date: e.date, sids: e.sids || [e.sid] })); }
function trackFrom() { return AMI ? (P() ? P().startDate : todayISO()) : (S.prefs.trackFrom || '2026-12-01'); }
function wk(date) { return WK.plan({ date: date || todayISO(), entries: entries(), ck: S.ck, start: trackFrom() }); }
function board() { return wk(); }
const DN = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const DL = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
function dayName(d) { return DN[WK.dow(d)]; }
function dayLong(d) { return DL[WK.dow(d)]; }
function weekMsg(W) {
  if (W.count >= 5) return '5/5 ✅ Semaine validée.' + (W.bonusDone ? ' ⭐ 6e séance faite.' : ' La 6e séance du samedi est un plus.');
  return W.count + '/5 cette semaine. Reste à faire : ' + W.left.map((id) => sess(id).short).join(', ') + '.';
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

/* ===== Progression : « Dernière fois : X → Objectif aujourd'hui : X+1 » ===== */
const r1 = (x) => Math.round(x * 10) / 10;
function setsFor(e, date, damp) { let n = e.sets; if (isTestWeek(date) && e.t !== 'ladder') n = Math.max(2, n - 1); if (damp) n = Math.max(2, Math.round(n * 0.75)); return n; }
function bump(arr) { const a = arr.slice(); let j = 0; for (let i = 1; i < a.length; i++) if (a[i] < a[j]) j = i; a[j] += 1; return a; }
function fill(n, v) { return Array.from({ length: n }, () => v); }
function goalOf(e, date, damp) {
  const n = setsFor(e, date, damp); const L = S.loads[e.id];
  const reps = L && Array.isArray(L.reps) && L.reps.length ? L.reps.slice(0, Math.max(n, L.reps.length)) : null;
  const lastTxt = reps ? (L.kg > 0 ? kgTxt(L.kg) + ' kg × ' : '') + reps.join('·') : '';
  if (e.t === 'ladder') {
    if (!reps) { const r0 = (S.maxes.pl || 0) >= 4 ? 2 : 1; return { n: e.sets, last: '', goal: e.sets + ' × ' + r0 + ' rep' + (r0 > 1 ? 's' : '') + ' explosive' + (r0 > 1 ? 's (cluster 1+1)' : ''), nums: fill(e.sets, r0) }; }
    const r = Math.max(...reps); const all = reps.every((x) => x >= r); const k = reps.length;
    if (!all) return { n: k, last: k + ' × ' + reps.join('·'), goal: k + ' × ' + r + ' (toutes propres)', nums: fill(k, r) };
    if (k < 8 && r <= 3) return { n: k + 1, last: k + ' × ' + r, goal: (k + 1) + ' × ' + r, nums: fill(k + 1, r) };
    if (r < 3) return { n: 6, last: k + ' × ' + r, goal: '6 × ' + (r + 1) + ' (clusters ' + (r + 1 === 2 ? '1+1' : '1+1+1') + ', 30 s entre)', nums: fill(6, r + 1) };
    return { n: 5, last: k + ' × ' + r, goal: '5 × (3+3) : objectif niveau 2', nums: fill(5, 6) };
  }
  if (!reps) {
    const mk = { 'S1:dips': 'dips', 'S1:defpush': 'pu', 'S2:aus': 'pl' }[e.id]; const mx = mk ? S.maxes[mk] : null;
    if (!e.kg || e.id === 'S1:dips') {
      if (mx != null && mx > 0) { const per = e.id === 'S2:aus' ? Math.min(e.hi, Math.max(e.lo, 6 + 2 * mx)) : Math.max(1, Math.min(e.hi, Math.round(mx * 0.7))); return { n, last: '', goal: n + ' × ' + per + ' (calé sur ton max : ' + mx + ')', nums: fill(n, per), gkg: null }; }
      return { n, last: '', goal: 'Séries propres (' + (e.rir || 'RIR 1–2') + ') : note-les, la suite se calcule seule', nums: null, gkg: null };
    }
    return { n, last: '', goal: n + ' × ' + e.lo + ' : choisis ta charge, note-la une fois', nums: fill(n, e.lo), gkg: null };
  }
  const full = reps.length >= Math.min(n, e.sets) && reps.every((x) => x >= e.hi);
  if (full && e.kg && L.kg != null) {
    const kg = Math.max(0, r1(L.kg + e.step));
    return { n, last: lastTxt, goal: kgTxt(kg) + ' kg × ' + e.lo + (e.step < 0 ? ' (moins d’aide)' : ' (+' + kgTxt(e.step) + ' kg)'), nums: fill(n, e.lo), gkg: kg };
  }
  if (full && e.harder) return { n, last: lastTxt, goal: 'Version plus dure : ' + e.harder + ' → ' + n + ' × ' + e.lo, nums: fill(n, e.lo) };
  const base = reps.length < n ? reps.concat(fill(n - reps.length, reps[reps.length - 1])) : reps.slice(0, n);
  const b = bump(base).map((x) => Math.min(e.hi, x));
  return { n, last: lastTxt, goal: (e.kg && L.kg > 0 ? kgTxt(L.kg) + ' kg × ' : '') + b.join('·') + ' (+1)', nums: b, gkg: e.kg && L.kg > 0 ? L.kg : null };
}
/* Sortie longue : 4,0 km en semaine 1, +8 % toutes les 2 semaines, −25 % une semaine sur 4, plafonds par niveau,
   jamais plus de 1,10 × la plus longue sortie des 30 derniers jours (Frandsen 2025). */
function longKm(w) {
  if (w >= 48) return 20; const cap = w <= 12 ? 6 : (w <= 24 ? 10 : (w <= 36 ? 15 : 18.5));
  const k = Math.min(cap, 4 * Math.pow(1.08, Math.floor((w - 1) / 2))); return r1(w % 4 === 0 ? k * 0.75 : k);
}
function longest30(date) { const from = addDays(date, -30); return doneLog().filter((e) => e.date >= from && e.date < date && (e.sids || [e.sid]).includes('S5') && +e.km > 0).reduce((m, e) => Math.max(m, +e.km), 0); }
function runGoal(R, sid, date) {
  const w = weekNo(date); const L = S.loads[sid + ':run'];
  if (R.t === 'easy') {
    const min = w <= 4 ? 25 : (w <= 8 ? 30 : (w <= 12 ? 35 : 40));
    return { goal: min + ' min de footing en zone 2', last: L && L.km ? kgTxt(L.km) + ' km' : '', min };
  }
  if (R.t === 'inter') {
    if (lvl().n >= 2) return { goal: '4 × 4 min à 90–95 % FC max, 3 min de trot entre', last: L && L.reps ? L.reps + ' répétitions' : '', n: 4 };
    const n = w <= 2 ? 4 : (w <= 4 ? 5 : 6);
    return { goal: n + ' × (2 min vite + 1 min 30 de trot)', last: L && L.reps ? L.reps + ' × 2 min' : '', n };
  }
  const plan = longKm(w); const lg = longest30(date); const km = lg > 0 ? Math.min(plan, r1(lg * 1.1)) : plan;
  return { goal: kgTxt(km) + ' km en zone 2' + (w % 4 === 0 ? ' · semaine allégée (−25 %)' : '') + (lg > 0 && km < plan ? ' · plafond 1,10 × ta plus longue (' + kgTxt(lg) + ' km)' : ''), last: L && L.km ? kgTxt(L.km) + ' km' : '', km };
}
function tapisDose(bl, sid, date, damp) {
  if (damp) return { min: '15', speed: '4,0', c: 'Frein de fatigue : jambes collées à une séance de course.' };
  const w = weekNo(date); let min = bl.lo === bl.hi ? String(bl.lo) : String(Math.min(bl.hi, bl.lo + 5 * Math.floor((w - 1) / 4)));
  if (sid === 'S5' && longKm(w) > 14) min = '10–15';
  return { min, speed: bl.speed, c: bl.c || '' };
}
/* Frein de fatigue : jambes (S3) collées à une séance de course (S4, S5) la veille ou le lendemain */
function dampFor(ids, date) {
  const W = wk(todayISO()); const i = W.days.findIndex((x) => x.date === date); if (i < 0) return false;
  const near = [].concat(i > 0 ? W.days[i - 1].sids : [], i < 6 ? W.days[i + 1].sids : []); const run = (x) => x === 'S4' || x === 'S5';
  return (ids.includes('S3') && near.some(run)) || (ids.some(run) && near.includes('S3'));
}
/* La séance du jour (ou la fusion de deux séances : bloc force et course uniquement) */
function plan(sids, date) {
  const ids = Array.isArray(sids) ? sids : [sids]; const d = date || todayISO(); const fusion = ids.length > 1; const test = isTestWeek(d);
  const damp = dampFor(ids, d); const blocks = [];
  ids.forEach((id, si) => {
    const s = sess(id);
    s.blocks.forEach((b0) => {
      if (fusion && !['force', 'run'].includes(b0.t) && !(b0.t === 'warm' && si === 0)) return;
      const b = Object.assign({}, b0, { sid: id, s, pre: fusion ? s.emoji + ' ' + s.short + ' · ' : '' });
      if (b.t === 'force') b.ex = b0.ex.map((e) => Object.assign({}, e, goalOf(e, d, damp && id === 'S3')));
      if (b.t === 'run') b.goal = runGoal(b.run, id, d);
      if (b.t === 'circuit') b.n = test ? Math.max(2, b.tours - 1) : b.tours + (lvl().n >= 2 ? 1 : 0);
      if (b.t === 'tapis') b.dose = tapisDose(b0, id, d, damp);
      blocks.push(b);
    });
  });
  if (fusion) { const st = []; ids.forEach((id) => sess(id).blocks.filter((x) => x.t === 'stretch').forEach((x) => x.items.forEach((y) => { if (!st.some((z) => z.name === y.name)) st.push(y); }))); if (st.length) blocks.push({ t: 'stretch', title: 'Étirements ciblés', sub: '4 min max', items: st.slice(0, 5), sid: ids[0], s: sess(ids[0]) }); }
  const tests = test ? ids.map((id) => ({ S1: ['pu', 'dips'], S2: ['pl'], S3: ['broad'], S5: ['km'] }[id] || [])).reduce((a, x) => a.concat(x), []) : [];
  return { ids, s: sess(ids[0]), blocks, fusion, test, tests, damp, w: weekNo(d) };
}
function metaOf(pl) {
  const bits = []; const nf = pl.blocks.filter((b) => b.t === 'force').reduce((n, b) => n + b.ex.length, 0);
  if (pl.blocks.some((b) => b.plyo)) bits.push('pliométrie');
  if (nf) bits.push(nf + ' exercices'); if (pl.blocks.some((b) => b.t === 'run')) bits.push(pl.blocks.find((b) => b.t === 'run').goal.goal.split(' · ')[0]);
  const c = pl.blocks.find((b) => b.t === 'circuit'); if (c) bits.push('circuit ' + c.n + ' tours');
  const t = pl.blocks.find((b) => b.t === 'tapis'); if (t) bits.push('tapis 15 % ' + t.dose.min + ' min');
  if (pl.damp) bits.push('🧯 frein de fatigue');
  if (!bits.length && pl.s.dur) bits.push(pl.s.dur);
  return bits.join(' · ');
}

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
    const k = S.active && S.active.date === t ? 'active' : (T.kind === 'done' ? 'done' : (['plan', 'catch', 'fusion'].includes(T.kind) ? 'go' : 'rest'));
    localStorage.setItem('sp.summary.v1', JSON.stringify({ uid: Acc.uid || S.uid || null, date: t, k, sid: T.sids[0] || null, next: k === 'go' ? T.sids.map((x) => sname(x)).join(' + ') : '', count: W.count, of: 5, kg: lw ? lw.kg : null, at: Date.now() }));
  } catch (e) { /* facultatif */ }
}

/* ===== Briques visuelles ===== */
const LV = { lourd: ['LOURD', 'garde 2 reps'], moyen: ['SOLIDE', 'garde 2 reps'], controle: ['CONTRÔLÉ', 'lent et propre'], explosif: ['EXPLOSIF', 'vite et fort'],
  gainage: ['GAINAGE', 'tiens propre'], facile: ['TRANQUILLE', 'respire'], endurance: ['ENDURANCE', 'tu dois pouvoir parler'] };
function anim(k, cls) { const f = FR[k] || []; if (!f.length) return ''; return f.length > 1 ? `<div class="anim ${cls || ''}"><div class="fa">${f[0]}</div><div class="fb">${f[1]}</div></div>` : `<div class="anim one ${cls || ''}">${f[0]}</div>`; }
function still(k) { const f = FR[k] || []; return f.length ? `<div class="anim still">${f[f.length - 1]}</div>` : ''; }
const IC = {
  board: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><path d="M15 15l5 5M20 15l-5 5"/></svg>',
  food: '<svg viewBox="0 0 24 24"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>',
  scale: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5"/><path d="M8 10a5 5 0 0 1 8 0M12 10.2l1.6-1.8"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><path d="M20 7h-9M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>', back: '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>',
  vol: '<svg viewBox="0 0 24 24"><path d="M11 5 6 9H2v6h4l5 4V5zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>',
  mute: '<svg viewBox="0 0 24 24"><path d="M11 5 6 9H2v6h4l5 4V5zM22 9l-6 6M16 9l6 6"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 4v16l13-8z" fill="currentColor" stroke="none"/></svg>',
  share: '<svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>',
};
function ring(frac, label, sub, cls) {
  const R = 88, C = 2 * Math.PI * R;
  return `<div class="ring ${cls || ''}"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="${R}" class="rb"/><circle cx="100" cy="100" r="${R}" class="rf" style="stroke-dasharray:${C.toFixed(1)};stroke-dashoffset:${(C * (1 - Math.max(0, Math.min(1, frac)))).toFixed(1)}"/></svg><div class="rt"><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</div></div>`;
}

/* ===== Écrans ===== */
let tab = 'home';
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
    <div class="brand"><b>${AMI || !p ? 'LE CAMP' : 'OPÉRATION ' + Math.round(p.goalKg)}</b><span>${p ? esc(p.name) + ' · semaine ' + weekNo() : ''}</span></div>
    <span class="dot-sync ${Acc.state}" title="${Acc.on ? 'Synchronisé avec ton compte' : 'Gardé sur ce téléphone'}"></span>
    <button class="ib" data-act="profile" aria-label="Profil">${IC.gear}</button>`;
}
function coachLine() {
  const L = (D.coach || []).filter((c) => !(AMI && c[1])); if (!L.length) return '';
  return L[(diffDays('2026-01-01', todayISO()) % L.length + L.length) % L.length][0];
}
/* ===== Accueil v5 : Aujourd'hui · Semaine · Mois (comme l'agenda StayClean). Chaque jour s'ouvre et se corrige. ===== */
const KST = { done: ['✅', 'Fait', 'ok'], miss: ['❌', 'Pas fait', 'no'], unknown: ['❓', 'À renseigner', 'ask'], plan: ['⏳', 'Prévu', 'plan'], catch: ['🔁', 'Rattrapage', 'catch'], bonus: ['⭐', '6e séance', 'bonus'], recup: ['😴', 'Repos', 'rest'], rest: ['😴', 'Repos', 'rest'], none: ['', '—', 'rest'] };
const MOISF = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const UI5 = { wk: 0, mo: null };
function weekOf(date) { return WK.plan({ date: todayISO(), week: WK.monday(date), entries: entries(), ck: S.ck, start: trackFrom() }); }
function dayOf(date) { const W = weekOf(date); return { W, D: W.days[WK.diff(W.monday, date)] }; }
function longDate(d) { const x = new Date(d + 'T12:00:00'); return DL[x.getDay()].replace(/^./, (c) => c.toUpperCase()) + ' ' + x.getDate() + ' ' + MOISF[x.getMonth()]; }
function chip(kind, today) { if (kind === 'none') return ''; const k = KST[kind] || KST.rest; return `<span class="chip5 ${k[2]}">${k[0]} ${today && kind === 'plan' ? 'Aujourd’hui' : k[1]}</span>`; }
function sessName(D) { if (D.kind === 'none') return 'Avant le début du suivi'; return D.sids.length ? D.sids.map((x) => sess(x).emoji + ' ' + sess(x).name).join(' + ') : '😴 Repos'; }
function warnHtml(w) { return w && w.length ? `<div class="qwarn">${w.map((x) => `<span>⚠️ ${esc(x)}</span>`).join('')}</div>` : ''; }
function seg() {
  const v = S.prefs.view || 'jour';
  return `<div class="seg5">${[['jour', 'Aujourd’hui'], ['semaine', 'Semaine'], ['mois', 'Mois']].map(([k, l]) => `<button class="${v === k ? 'on' : ''}" data-act="view" data-v="${k}">${l}</button>`).join('')}</div>`;
}
function dayBtns(d, D, big) {
  const t = todayISO(); if (d > t) return `<div class="qbtn"><button data-act="d-change" data-d="${d}">🔄 Changer</button></div>`;
  if (D.kind === 'none') return '';
  if (D.kind === 'done' && D.auto) return `<div class="qbtn${big ? '' : ' sm'}"><button class="no" data-act="d-miss" data-d="${d}">❌ Pas fait</button><button data-act="d-change" data-d="${d}">🔄 Autre séance</button></div>`;
  if (D.kind === 'done') return `<div class="qbtn${big ? '' : ' sm'}"><button data-act="d-clear" data-d="${d}">↺ Annuler</button><button data-act="d-change" data-d="${d}">🔄 Autre séance faite</button></div>`;
  if (D.kind === 'miss') return `<div class="qbtn${big ? '' : ' sm'}"><button class="ok" data-act="d-miss" data-d="${d}">↺ Finalement fait</button><button data-act="d-change" data-d="${d}">🔄 Changer</button></div>`;
  return `<div class="qbtn${big ? '' : ' sm'}"><button class="ok" data-act="d-done" data-d="${d}">✅ Fait</button><button class="no${D.kind === 'miss' ? ' on' : ''}" data-act="d-miss" data-d="${d}">❌ Pas fait</button><button data-act="d-change" data-d="${d}">🔄 Changer</button></div>`;
}
function todayView() {
  const t = todayISO(); const W = weekOf(t); const T = W.today; const A = S.active && S.active.date === t ? S.active : null;
  let card;
  if (T.sids.length && T.kind !== 'rest' && T.kind !== 'recup') {
    const pl = plan(T.sids, t); const s = pl.s;
    card = `<div class="tcard"><div class="tc1">${wg(s.pic)}<div><b>${esc(sessName(T))}</b>${chip(T.kind, true)}<small>${esc(metaOf(pl))}</small></div></div>${warnHtml(T.warn)}
      ${T.kind === 'done' ? '' : `<button class="cta5" data-act="open" data-sids="${T.sids.join(',')}">${A ? '▶ Reprendre la séance' : '👀 Voir la séance'}</button>`}
      ${T.kind === 'done' ? `<button class="cta5 ghost5" data-act="open" data-sids="${T.sids.join(',')}">📝 Noter mes perfs</button>` : ''}${dayBtns(t, T, true)}</div>`;
  } else card = `<div class="tcard"><div class="tc1">${wg('walking')}<div><b>😴 Repos</b>${chip('rest')}<small>Récupère, dors 7 à 9 h.</small></div></div>${dayBtns(t, T, true)}</div>`;
  const y = addDays(t, -1); const Y = dayOf(y).D;
  const yCard = `<div class="ycard"><div class="yc1"><small>HIER · ${esc(longDate(y))}</small><b>${esc(sessName(Y))}</b>${chip(Y.kind)}</div>${Y.kind === 'rest' || Y.kind === 'recup' ? `<div class="qbtn sm"><button data-act="d-change" data-d="${y}">🔄 J’ai fait une séance</button></div>` : dayBtns(y, Y, false)}</div>`;
  const unk = W.days.filter((D) => D.kind === 'unknown' && D.date !== y);
  const ask = unk.length ? `<button class="ask5" data-act="view" data-v="semaine">❓ ${unk.length} jour${unk.length > 1 ? 's' : ''} à renseigner cette semaine (${unk.map((D) => dayName(D.date)).join(', ')}) → ouvrir la semaine</button>` : '';
  const pills = WK.MAND.map((id) => `<span class="pill5${W.done.includes(id) ? ' ok' : ''}">${sess(id).emoji}<i>${esc(sess(id).short)}</i></span>`).join('');
  const rest = W.left.map((id) => { const x = W.todo.find((z) => z.sid === id); const Dp = W.days.find((D) => D.sids.includes(id) && ['plan', 'catch'].includes(D.kind)); return `<span>${esc(sname(id))} · ${Dp ? (Dp.date === t ? 'aujourd’hui' : dayLong(Dp.date)) + (Dp.kind === 'catch' ? ' (rattrapage)' : '') : (x ? 'choisis un jour avec 🔄 Changer' : '')}</span>`; }).join('');
  return `<h2 class="dtitle">${esc(longDate(t))}</h2>${card}${yCard}${ask}
    <div class="wcard5"><div class="wc1"><b>Cette semaine</b><em>${W.count}/5${W.bonusDone ? ' · ⭐ bonus' : ''}</em></div><div class="pills5">${pills}</div>
    ${W.left.length ? `<div class="rest5"><small>RESTE À FAIRE</small>${rest}</div>` : '<p class="ok5">✅ Semaine validée. La 6e séance du samedi est un plus.</p>'}</div>`;
}
function weekView() {
  const t = todayISO(); const mon = WK.add(WK.monday(t), 7 * UI5.wk); const W = weekOf(mon);
  const lbl = 'Semaine du ' + (+mon.slice(8)) + ' ' + MOIS[+mon.slice(5, 7) - 1] + ' au ' + (+WK.add(mon, 6).slice(8)) + ' ' + MOIS[+WK.add(mon, 6).slice(5, 7) - 1];
  const rows = W.days.map((D) => `<button class="drow${D.date === t ? ' tdy' : ''}" data-act="day" data-d="${D.date}"><span class="dd"><i>${DN[WK.dow(D.date)]}</i><b>${+D.date.slice(8)}</b></span>
    ${D.sids.length ? wg(sess(D.sids[0]).pic, 'sm') : '<span class="nopic"></span>'}<span class="dn">${esc(sessName(D))}${D.warn.length ? ' <i class="w">⚠️</i>' : ''}</span>${chip(D.kind, D.date === t)}</button>`).join('');
  return `<div class="nav5"><button data-act="wk-nav" data-d="-1" aria-label="Semaine précédente">‹</button><button class="lbl" data-act="wk-nav" data-d="0">${esc(lbl)}${UI5.wk ? '<span>revenir à aujourd’hui</span>' : ''}</button><button data-act="wk-nav" data-d="1" aria-label="Semaine suivante">›</button></div>
    <div class="dlist">${rows}</div><p class="sum5"><b>${W.count}/5</b> séances obligatoires${W.bonusDone ? ' · ⭐ bonus fait' : ''}. Touche un jour pour le voir ou le corriger.</p>`;
}
function monthView() {
  const t = todayISO(); const mc = UI5.mo || { y: +t.slice(0, 4), m: +t.slice(5, 7) - 1 }; UI5.mo = mc;
  const first = new Date(mc.y, mc.m, 1, 12); const start = (first.getDay() + 6) % 7; const n = new Date(mc.y, mc.m + 1, 0).getDate();
  const ds = (k) => mc.y + '-' + String(mc.m + 1).padStart(2, '0') + '-' + String(k).padStart(2, '0');
  const map = {}; let w = WK.monday(ds(1)); while (w <= ds(n)) { weekOf(w).days.forEach((D) => { map[D.date] = D; }); w = WK.add(w, 7); }
  let cells = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x) => `<div class="mh5">${x}</div>`).join('');
  const tot = Math.ceil((start + n) / 7) * 7; const st = { done: 0, miss: 0, unknown: 0 };
  for (let i = 0; i < tot; i++) {
    const k = i - start + 1; if (k < 1 || k > n) { cells += '<div class="md5 out"></div>'; continue; }
    const d = ds(k); const D = map[d] || { kind: 'rest', sids: [] }; if (st[D.kind] != null && D.sids.some(WK.isMand)) st[D.kind]++;
    const lab = D.sids.length ? sess(D.sids[0]).emoji : '';
    cells += `<button class="md5 k-${D.kind}${d === t ? ' tdy' : ''}" data-act="day" data-d="${d}"><span>${k}</span><i class="dot5"></i><em>${['rest', 'recup', 'none'].includes(D.kind) ? '' : lab}</em></button>`;
  }
  const isNow = mc.y === +t.slice(0, 4) && mc.m === +t.slice(5, 7) - 1;
  return `<div class="nav5"><button data-act="mo-nav" data-d="-1" aria-label="Mois précédent">‹</button><button class="lbl" data-act="mo-nav" data-d="0">${MOISF[mc.m].replace(/^./, (c) => c.toUpperCase())} ${mc.y}${isNow ? '' : '<span>revenir à aujourd’hui</span>'}</button><button data-act="mo-nav" data-d="1" aria-label="Mois suivant">›</button></div>
    <div class="mgrid5">${cells}</div>
    <div class="leg5"><span><i class="dot5 k-done"></i>Fait</span><span><i class="dot5 k-miss"></i>Pas fait</span><span><i class="dot5 k-plan"></i>Prévu</span></div>
    <p class="sum5">${MOISF[mc.m].replace(/^./, (c) => c.toUpperCase())} : <b>${st.done}</b> séance${st.done > 1 ? 's' : ''} faite${st.done > 1 ? 's' : ''} · <b>${st.miss}</b> pas faite${st.miss > 1 ? 's' : ''}</p>`;
}
function renderHome() {
  const el = $('#tab-home'); const p = P();
  if (!p) { el.innerHTML = `<div class="welcome">${wg('running')}<h1>Mon Programme</h1><p>5 séances par semaine.</p><button class="cta5" data-act="profile">C’est parti</button></div>`; return; }
  const v = S.prefs.view || 'jour'; const lw = lastWeight(); const n = nutrition();
  el.innerHTML = `<div class="v5">${seg()}${v === 'semaine' ? weekView() : (v === 'mois' ? monthView() : todayView())}
    ${v === 'jour' ? `${levelCard()}<div class="minis"><button class="mini" data-act="tab" data-tab="weight">${IC.scale}<b>${lw ? kgTxt(lw.kg) : '—'}<small> kg</small></b></button>
    <button class="mini" data-act="tab" data-tab="food">${IC.food}<b>${n.target.toLocaleString('fr-BE')}<small> kcal</small></b></button></div>` : ''}</div>`;
}
function sheet(title, body) {
  $('#sheet').className = 'sheet sN' + (Player.on ? ' over' : '');
  $('#sheet').innerHTML = `<div class="sh flat"><button class="ib close" data-act="close" aria-label="Fermer">${IC.x}</button><h1>${esc(title)}</h1></div><div class="shb">${body}</div>`;
  openSheet();
}
/* Un jour, passé ou futur : ce qui était prévu, ce qui a été fait, et tout se corrige. */
function daySheet(d) {
  const t = todayISO(); const { D } = dayOf(d);
  const s0 = D.sids.length ? sess(D.sids[0]) : null;
  const head = `<div class="tcard"><div class="tc1">${wg(s0 ? s0.pic : 'walking')}<div><b>${esc(sessName(D))}</b>${chip(D.kind, d === t)}${D.swapped ? '<small>Séance changée pour ce jour</small>' : ''}</div></div>${warnHtml(D.warn)}${dayBtns(d, D, true)}</div>`;
  const view = s0 && D.kind !== 'rest' ? (d === t && D.kind !== 'done' ? `<button class="cta5" data-act="open" data-sids="${D.sids.join(',')}">👀 Voir la séance</button>` : `<button class="cta5 ghost5" data-act="preview" data-sid="${D.sids[0]}">👀 Voir le contenu de la séance</button>`) : '';
  const tip = D.auto ? '<p class="hint">Compté comme fait automatiquement. Tu n’y es pas allé ? Touche ❌ Pas fait.</p>' : (D.kind === 'none' ? '<p class="hint">Avant le début de ton suivi (1er décembre) : rien à faire.</p>' : '');
  sheet(longDate(d), `${tip}${head}${view}`);
}
/* « Changer » : la séance prévue (ou faite) pour un jour donné */
function changeSheet(d) {
  d = d || todayISO(); const t = todayISO(); const { D } = dayOf(d);
  const opts = WK.options({ date: t, day: d, entries: entries(), ck: S.ck, start: trackFrom() });
  const rows = opts.map((o) => { const s = sess(o.sid);
    return `<button class="dday${o.warn.length ? ' wr' : ''}" data-act="d-swap" data-d="${d}" data-sid="${o.sid}"><b>${esc(s.emoji + ' ' + s.name)}</b><span>${WK.isMand(o.sid) ? 'obligatoire' : (o.sid === 'R' ? 'repos' : '⭐ bonus')}</span>
      ${o.warn.length ? `<i>${o.warn.map((w) => '⚠️ ' + esc(w)).join('<br>')}${o.better ? '<br>👉 Mieux : ' + esc(dayLong(o.better)) : ''}</i>` : ''}</button>`; }).join('');
  const back = D.swapped ? `<button class="ghost wide" data-act="d-unswap" data-d="${d}">↺ Revenir à la séance prévue (${esc(sname(WK.TPL[(WK.dow(d) + 6) % 7]))})</button>` : '';
  sheet('Changer · ' + longDate(d), `<p class="hint">${D.kind === 'done' ? 'Quelle séance as-tu faite ce jour-là ?' : (d <= t ? 'Choisis la séance de ce jour. Celle qui était prévue reste à faire dans la semaine.' : 'Choisis la séance prévue ce jour-là.')}</p>${rows}${back}`);
}
function levelCard() {
  const L = lvl(); const row = lvlRow(L.n); const m = S.maxes || {}; const tw = isTestWeek();
  return `<button class="lvlcard" data-act="maxes"><div><b>NIVEAU ${L.n} · ${esc(row.name.toUpperCase())}${tw ? ' · 🧪 TEST' : ''}</b><span>Semaine ${lvlWeek()}/${L.test} · tractions ${m.pl != null ? m.pl : '?'} · pompes ${m.pu != null ? m.pu : '?'} · dips ${m.dips != null ? m.dips : '?'} · course ${m.km != null ? kgTxt(m.km) + ' km' : '?'}</span>
    <span>Niveau ${row.to} : ${row.pl} tractions · ${row.pu} pompes · ${row.dips} dips · ${kgTxt(row.km)} km · ${row.broad} cm (4 sur 5)</span></div><em>Mes chiffres</em></button>`;
}
function previewSheet(sid) {
  const t = todayISO(); const s = sess(sid); const pl = plan([sid], t); const W = wk(t); const rows = [];
  pl.blocks.forEach((b) => {
    if (b.t === 'force') b.ex.forEach((e) => rows.push(`<div class="prow">${wg(e.pic)}<div><b>${esc(e.name)}</b><span>${esc(doseTxt(e))}${e.rir ? ' · ' + esc(e.rir) : ''} · repos ${esc(e.rest)}</span><em>🎯 ${esc(e.goal)}</em></div></div>`));
    else if (b.t === 'run') rows.push(`<div class="prow">${wg('running')}<div><b>Course</b><em>🎯 ${esc(b.goal.goal)}</em></div></div>`);
    else if (b.t === 'circuit') rows.push(`<div class="prow">${wg(b.st[0].pic)}<div><b>${esc(b.title)} · ${b.n} tours</b><span>${esc(b.st.map((x) => x.name + ' ' + x.q).join(' · '))}</span></div></div>`);
    else if (b.t === 'tapis') rows.push(`<div class="prow">${wg('treadmill-incline-walk')}<div><b>Tapis incliné 15 %</b><span>${esc(b.dose.min)} min · ${esc(b.dose.speed)} km/h · sans les poignées</span></div></div>`);
    else rows.push(`<div class="prow">${wg(b.items[0].pic)}<div><b>${esc(b.title)}</b><span>${esc(b.items.map((x) => x.name + (x.q ? ' ' + x.q : '')).join(' · '))}</span></div></div>`);
  });
  const doneHere = W.done.includes(sid);
  const chips = W.days.filter((x) => x.date <= t).map((x) => `<button data-act="day-mark" data-sid="${sid}" data-d="${x.date}">${x.date === t ? 'auj.' : dayName(x.date) + ' ' + (+x.date.slice(8))}</button>`).join('');
  sheet(s.emoji + ' ' + s.name.toUpperCase(), `${s.dur ? `<p class="hint">${esc(s.dur)}</p>` : ''}${rows.join('')}
    ${doneHere ? '<p class="hint">✅ Déjà faite cette semaine.</p>' : `<div class="already"><span>Déjà faite ?</span>${chips}</div>
    <button class="cta ${s.cls}" data-act="ck-swap" data-sid="${sid}">La faire aujourd’hui</button>`}`);
}
function maxSheet() {
  const m = S.maxes || {}; const L = lvl(); const row = lvlRow(L.n);
  if (!maxDraft) { maxDraft = {}; Object.keys(CRIT).forEach((k) => { maxDraft[k] = m[k] || 0; }); }
  const rw = (k) => `<div class="maxrow"><div><b>${esc(CRIT[k][0])}</b><small>niveau ${row.to} : ${row[k]} ${esc(CRIT[k][1])}</small></div><div class="mxc"><button class="stp" data-act="mx-" data-k="${k}" data-s="${CRIT[k][2]}" aria-label="Moins">−</button><b>${k === 'km' ? kgTxt(maxDraft[k]) : maxDraft[k]}</b><button class="stp" data-act="mx+" data-k="${k}" data-s="${CRIT[k][2]}" aria-label="Plus">+</button></div></div>`;
  const hist = (L.hist || []).map((h) => `<span>Test niveau ${h.n} (${esc(dShort(h.week))}) : ${h.pass}/5 ${h.pass >= 4 ? '✅' : '↻ 3 semaines de plus'}</span>`).join('');
  sheet('MES CHIFFRES', `<p class="hint">Niveau ${L.n} · ${esc(row.name)}. Le maximum d’affilée, propre. Test officiel en semaine ${L.test} (volume réduit) : 4 critères sur 5 = niveau suivant.</p>
    ${Object.keys(CRIT).map(rw).join('')}
    <p class="hint">Niveau ${row.to} débloque : ${esc(row.unlock)}. Repère de poids : ${row.kg} kg.</p>
    <button class="cta" data-act="mx-save">ENREGISTRER</button>
    <div class="mxh">${hist}${(m.hist || []).slice(-5).reverse().map((h) => `<span>${esc(dShort(h.d))} : ${Object.keys(CRIT).filter((k) => h[k] != null).map((k) => (k === 'km' ? kgTxt(h[k]) : h[k]) + ' ' + CRIT[k][0].split(' ')[0].toLowerCase()).join(' · ')}</span>`).join('')}</div>`);
}
function painSheet() {
  sheet('⚠️ DOULEUR', `<div class="pain"><b>Arrête la séance maintenant.</b><p>Douleur articulaire vive, douleur à la poitrine, vertiges ou essoufflement anormal : tu arrêtes, tu t’assois, et tu consultes un médecin. Douleur à la poitrine ou malaise qui ne passe pas : appelle le 112.</p></div>
    <button class="ghost wide" data-act="p-quit">Quitter la séance</button>`);
}
function openSheet() { $('#sheet').hidden = false; $('#sheet').scrollTop = 0; document.body.classList.add('locked'); }
function closeSheet() { $('#sheet').hidden = true; document.body.classList.remove('locked'); }
function recipesBlock() {
  const rec = (r) => `<div class="rcp"><div class="mh"><b>${esc(r.name)}</b><i>${esc(r.when)}</i></div>
    <div class="ri">${r.items.map((x) => `<span><b>${esc(x[0])}</b> ${esc(x[1])}</span>`).join('')}</div>
    <ol>${r.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></div>`;
  return `<div class="bh"><h1>RECETTES</h1></div>${(D.recipes || []).map(rec).join('')}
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
  $('#tab-food').innerHTML = `<div class="bh"><h1>TON ASSIETTE</h1></div>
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
    <button class="cta" data-act="save-wa">${S.waist[t] != null ? 'MODIFIER' : 'ENREGISTRER'} · taille</button></div>`;
}
/* ===== Tableau de bord du corps (pesée du dimanche matin, tour de taille, km, tractions, X/5) ===== */
function avg3(upTo) { const w = weights().filter((x) => x.d <= upTo).slice(-3); return w.length ? w.reduce((a, x) => a + x.kg, 0) / w.length : null; }
function kmWeek(date) { const m = WK.monday(date || todayISO()); const e = WK.add(m, 6); return r1(doneLog().filter((x) => x.date >= m && x.date <= e).reduce((a, x) => a + (+x.km || 0), 0)); }
function lastWaist() { const k = Object.keys(S.waist || {}).sort(); return k.length ? S.waist[k[k.length - 1]] : null; }
function dashAlert(t) {
  const w = weights(); if (!w.length || diffDays(w[0].d, t) < 14) return '';
  const now = avg3(t); const before = avg3(addDays(t, -14)); if (now == null || before == null) return '';
  return before - now < 0.4 ? '⚠️ Moins de 0,4 kg perdu en 2 semaines : revois tes portions ou ajoute 2 000 pas par jour.' : '';
}
function sundayBox(t) {
  if (WK.dow(t) !== 0) return '';
  const firstSunday = +t.slice(8) <= 7;
  return `<div class="qtodo"><b>☀️ DIMANCHE MATIN, À JEUN</b><span>⚖️ Pèse-toi (le poids moyen prend tes 3 dernières pesées)</span><span>📏 Tour de taille au nombril</span>${firstSunday ? '<span>📸 Photos de face, de profil et de dos (1 fois par mois)</span>' : ''}</div>`;
}
function historyBox() {
  const t = todayISO(); const p = P(); if (!p) return '';
  const start = WK.monday(p.startDate); const out = []; let m = WK.add(WK.monday(t), -7);
  for (let i = 0; i < 8 && m >= start; i++, m = WK.add(m, -7)) {
    const Wm = weekOf(m); const r = { count: Wm.count, bonus: Wm.bonusDone, missed: Wm.left };
    out.push(`<div><b>${r.count}/5${r.bonus ? ' ⭐' : ''}</b><span>sem. du ${esc(dShort(m))}${r.missed.length ? ' · manqué : ' + esc(r.missed.map((x) => sess(x).short).join(', ')) : ' · complète ✅'}</span></div>`);
  }
  return out.length ? `<h3 class="qh">HISTORIQUE</h3><div class="qhist">${out.join('')}</div>` : '';
}
function renderWeight() {
  const p = P(); const t = todayISO(); const lw = lastWeight(); const W = wk(t);
  if (wDraft == null) wDraft = S.weights[t] ? S.weights[t].kg : (lw ? lw.kg : (p ? p.startKg : 100));
  const a3 = avg3(t); const wa = lastWaist(); const al = dashAlert(t);
  let verdict = '';
  if (p && a3 != null && weekNo() > 1) { const d = a3 - planKg(t); verdict = Math.abs(d) <= 1 ? '✓ Dans le plan' : (d > 1 ? '⚠ Au-dessus du plan' : '⚡ Plus vite que le plan'); }
  $('#tab-weight').innerHTML = `<div class="bh"><h1>TABLEAU DE BORD</h1></div>
    <div class="dash"><div><b>${a3 != null ? fr(a3) : '—'}</b><span>⚖️ poids moyen</span></div><div><b>${wa != null ? fr(wa) : '—'}</b><span>📏 taille (cm)</span></div>
      <div><b>${fr(kmWeek(t))}</b><span>🏃 km cette sem.</span></div><div><b>${S.maxes.pl != null ? S.maxes.pl : '—'}</b><span>💪 tractions max</span></div><div><b>${W.count}/5</b><span>✅ séances</span></div></div>
    ${al ? `<p class="verdict bad">${esc(al)}</p>` : ''}${sundayBox(t)}
    <div class="wcard"><button class="stp" data-act="w-" aria-label="Moins">−</button><div class="wv"><b>${fr(wDraft)}</b><small>kg</small></div><button class="stp" data-act="w+" aria-label="Plus">+</button></div>
    <button class="cta" data-act="save-w">${S.weights[t] ? 'MODIFIER' : 'ENREGISTRER'} · ${esc(dShort(t))}</button>
    <div class="kpis"><div><b>${p && lw ? fr(p.startKg - lw.kg) : '—'}</b><span>kg perdus</span></div><div><b>${p ? kgTxt(planKg(t)) : '—'}</b><span>plan aujourd’hui · niv. ${lvl().n} → ${lvlRow(lvl().n).kg}</span></div><div><b>${p ? kgTxt(p.goalKg) : '—'}</b><span>objectif</span></div></div>
    ${verdict ? `<p class="verdict">${esc(verdict)}</p>` : ''}${p ? chart() : ''}
    ${waistCard()}
    ${historyBox()}
    <div class="wl-list">${weights().slice(-6).reverse().map((w) => `<div><b>${fr(w.kg)}</b><span>${esc(dWhen(w.d))}</span><button data-act="del-w" data-d="${w.d}" aria-label="Supprimer">${IC.x}</button></div>`).join('')}</div>`;
}

/* ===== La séance : un seul écran, dans l'ordre de l'étude. Aucun minuteur, aucun bouton « Démarrer ». ===== */
const Player = { on: false, pl: null };
let endedView = false;
function wg(slug, cls) {
  const n = (D.wg || {})[slug]; if (!n) return still(slug);
  return `<div class="wg ${cls || ''}${n > 1 ? ' two' : ''}"><img src="sport/img/${slug}-1.svg" alt="" loading="lazy" decoding="async">${n > 1 ? `<img class="b" src="sport/img/${slug}-2.svg" alt="" loading="lazy" decoding="async">` : ''}</div>`;
}
function allEx(pl) { return [].concat(...pl.blocks.filter((b) => b.t === 'force').map((b) => b.ex)); }
function startPlayer(sids, fresh) {
  const t = todayISO(); const ids = Array.isArray(sids) ? sids : String(sids).split(',');
  const same = S.active && S.active.v4 && S.active.date === t && S.active.sids.join() === ids.join();
  if (!same) S.active = { v4: true, id: 'l-' + t + '-' + uid(), sids: ids, date: t, startedAt: Date.now(), ok: {}, reps: {}, kg: {}, sets: {}, km: '', runReps: '', test: {} };
  if (!S.active.sets) S.active.sets = {}; Player.sel = null;
  Player.on = true; Player.pl = plan(ids, t); endedView = false; $('#toast').hidden = true;
  saveLocal(); summary(); closeSheet();
  $('#player').hidden = false; document.body.classList.add('locked'); drawPlayer(); $('#player').scrollTop = 0;
}
function chk(k, A) { return `<button class="chk${A.ok[k] ? ' on' : ''}" data-act="x-ok" data-k="${esc(k)}" aria-label="Fait">✓</button>`; }
function doseTxt(e) {
  if (e.t === 'ladder') return e.n + ' × ' + (e.nums ? e.nums[0] : 1) + ' rep' + ((e.nums && e.nums[0] > 1) ? 's (clusters)' : '');
  return e.n + ' × ' + (e.lo === e.hi ? e.lo : e.lo + '–' + e.hi) + (e.per ? ' ' + e.per : '');
}
/* ===== v5.1 : saisie rapide des perfs, seulement sur les exercices suivis ⭐ ===== */
const TRK0 = ['S1:dips', 'S1:defpush', 'S1:incl', 'S2:chin', 'S2:aus', 'S2:dbrow', 'S3:press', 'S3:bulg', 'B:chin', 'B:dips', 'B:ohp'];
function trackList() { return Array.isArray(S.prefs.track) ? S.prefs.track : TRK0; }
function isTracked(id) { return trackList().includes(id); }
function histOf(id) { const h = S.hist && S.hist[id]; return h && Array.isArray(h.list) ? h.list : []; }
function evoLine(e) {
  const h = histOf(e.id).slice(-4); if (h.length < 2) return '';
  return `<small class="evo">📈 ${h.map((x) => (x.kg ? kgTxt(x.kg) + ' kg × ' : '') + x.reps.join('·')).map(esc).join(' → ')}</small>`;
}
function setTarget(e, i, A) {
  const cur = (A.sets[e.id] || []); if (e.nums && e.nums[i] != null) return e.nums[i];
  for (let j = i - 1; j >= 0; j--) if (cur[j] != null) return cur[j];
  const L = S.loads[e.id]; if (L && L.reps && L.reps[i] != null) return L.reps[i];
  return e.lo || 1;
}
function exCard(e, A) {
  const tr = isTracked(e.id); const on = A.ok[e.id];
  let h = `<div class="qx${on ? ' on' : ''}${tr ? ' trk' : ''}" data-x="${esc(e.id)}"><div class="qxp">${wg(e.pic)}</div>
    <div class="qxm"><b>${esc(e.name)}</b><span class="qxd">${esc(doseTxt(e))}${e.rir ? ' · ' + esc(e.rir) : ''} · repos ${esc(e.rest)}</span>
      <span class="qxg">${e.last ? `<i>Dernière fois : ${esc(e.last)}</i> → ` : ''}🎯 ${esc(e.goal)}</span>`;
  if (tr) {
    const sets = A.sets[e.id] || []; const n = Math.max(e.n, sets.length); const sel = Player.sel && Player.sel.x === e.id ? Player.sel.i : -1;
    const boxes = Array.from({ length: n }, (_, i) => { const v = sets[i]; const tg = setTarget(e, i, A);
      const known = (e.nums && e.nums[i] != null) || (S.loads[e.id] && S.loads[e.id].reps) || (sets.slice(0, i).some((x) => x != null));
      return `<button class="sb${v != null ? ' on' : ''}${sel === i ? ' sel' : ''}" data-act="set-tap" data-x="${esc(e.id)}" data-i="${i}" aria-label="Série ${i + 1}">${v != null ? v : (known ? tg : '–')}<i>S${i + 1}</i></button>`; }).join('');
    const kgv = A.kg[e.id] != null ? A.kg[e.id] : (e.gkg != null ? kgTxt(e.gkg) : (S.loads[e.id] && S.loads[e.id].kg > 0 ? kgTxt(S.loads[e.id].kg) : ''));
    h += `${evoLine(e)}<div class="sets">${boxes}<button class="sb add" data-act="set-add" data-x="${esc(e.id)}" aria-label="Ajouter une série">+</button></div>
      ${sel >= 0 ? `<div class="sst"><span>Série ${sel + 1}</span><button data-act="set-adj" data-x="${esc(e.id)}" data-v="-1" aria-label="Moins">−</button><b>${sets[sel] != null ? sets[sel] : '–'}</b><button data-act="set-adj" data-x="${esc(e.id)}" data-v="1" aria-label="Plus">+</button><button class="clr" data-act="set-clr" data-x="${esc(e.id)}">effacer</button></div>` : '<small class="hint2">Touche une case après chaque série (déjà réglée sur l’objectif). Touche-la encore pour corriger.</small>'}
      ${e.kg ? `<div class="qin"><label>${esc(e.kgl || 'kg')}<input data-in="kg" data-x="${esc(e.id)}" inputmode="decimal" placeholder="?" value="${esc(kgv)}"></label></div>` : ''}
      <small>${esc(e.cue)}</small>${e.lv ? `<small class="lv">📈 ${esc(e.lv)}</small>` : ''}<button class="trkb" data-act="trk" data-x="${esc(e.id)}">⭐ Suivi · retirer</button></div></div>`;
  } else {
    h += `<small>${esc(e.cue)}</small><button class="trkb" data-act="trk" data-x="${esc(e.id)}">☆ Suivre mes perfs</button></div>${chk(e.id, A)}</div>`;
  }
  return h;
}
function redrawEx(id) {
  const e = allEx(Player.pl).find((x) => x.id === id); const el = document.querySelector('#player .qx[data-x="' + CSS.escape(id) + '"]');
  if (e && el) el.outerHTML = exCard(e, S.active); else drawPlayer();
}
/* Enregistre les perfs saisies (appelé à la fin, et au démarrage si une séance d'un autre jour n'a pas été terminée) */
function savePerf(A, pl) {
  const t = Date.now(); const recs = []; if (!S.hist) S.hist = {};
  allEx(pl).forEach((e) => {
    let reps = (A.sets && A.sets[e.id] || []).filter((x) => x != null);
    if (!reps.length) reps = parseReps(A.reps && A.reps[e.id], e.n) || [];
    if (!reps.length) return;
    let kg = e.kg ? numIn(A.kg && A.kg[e.id]) : 0;
    if (e.kg && kg == null) kg = e.gkg != null ? e.gkg : (S.loads[e.id] ? S.loads[e.id].kg : null);
    const mx = Math.max(...reps); const pb = S.best[e.id] || {};
    if (e.kg && e.step > 0 && kg != null) { if (pb.kg != null && kg > pb.kg) recs.push(e.name + ' ' + kgTxt(kg) + ' kg'); if (pb.kg == null || kg > pb.kg) S.best[e.id] = { kg, at: t }; }
    else if (!e.kg) { if (pb.reps != null && mx > pb.reps) recs.push(e.name + ' ' + mx + ' reps'); if (pb.reps == null || mx > pb.reps) S.best[e.id] = { reps: mx, at: t }; }
    S.loads[e.id] = { kg: e.kg ? kg : 0, reps, at: t };
    const list = histOf(e.id).filter((x) => x.d !== A.date).concat([{ d: A.date, kg: e.kg ? kg : 0, reps }]).slice(-12);
    S.hist[e.id] = { list, at: t };
  });
  pl.blocks.filter((b) => b.t === 'run').forEach((b) => {
    const k = b.sid + ':run'; const km = numIn(A.km); const rr = parseInt(A.runReps, 10);
    const L = Object.assign({}, S.loads[k]); if (km != null && km > 0) L.km = km; if (Number.isFinite(rr) && rr > 0) L.reps = rr;
    if (L.km || L.reps) { L.at = t; S.loads[k] = L; }
  });
  const T = {}; Object.keys(CRIT).forEach((k) => { const v = numIn(A.test && A.test[k]); if (v != null && v > 0) T[k] = v; });
  if (Object.keys(T).length) { const m = S.maxes; const hist = (m.hist || []).concat([Object.assign({ d: A.date }, T)]); S.maxes = Object.assign({}, m, T, { at: t, hist }); }
  return recs;
}

function itemsHtml(items) {
  return `<div class="qit">${items.map((x) => `<div>${wg(x.pic, 'sm')}<span><b>${esc(x.name)}</b>${x.q ? `<em>${esc(x.q)}</em>` : ''}${x.cue ? `<small>${esc(x.cue)}</small>` : ''}</span></div>`).join('')}</div>`;
}
function blk(icon, title, sub, body, cls) { return `<section class="qb ${cls || ''}"><h2>${icon} ${esc(title)}${sub ? ` <em>${esc(sub)}</em>` : ''}</h2>${body}</section>`; }
const BICON = { warm: '🔥', force: '🏋️', note: '🎯', run: '🏃', circuit: '⚡', tapis: '⛰️', stretch: '🧘' };
function blockHtml(b, A, pl) {
  const ttl = b.pre + (b.title || '');
  if (b.t === 'force') return blk('🏋️', ttl, b.sub, b.ex.map((e) => exCard(e, A)).join(''));
  if (b.t === 'warm' || b.t === 'stretch' || b.t === 'note') {
    const icon = b.t === 'warm' ? '🔥' : (b.t === 'stretch' ? '🧘' : (b.plyo ? '💥' : '🎯'));
    return blk(icon, ttl, b.sub, `<div class="qlinechk">${itemsHtml(b.items)}${chk(b.id, A)}</div>${b.lv ? `<p class="hint lv">📈 ${esc(b.lv)}</p>` : ''}`);
  }
  if (b.t === 'run') {
    const R = b.run; const k = b.sid + ':run';
    return blk('🏃', b.pre + (R.t === 'inter' ? 'HIIT course (fractionné polarisé)' : (R.t === 'easy' ? 'Moteur : footing zone 2' : 'Sortie longue zone 2')), R.t === 'inter' ? '20–24 min' : 'test de parole',
      `<div class="qx${A.ok[k] ? ' on' : ''}"><div class="qxp">${wg('running')}</div><div class="qxm"><b>${esc(b.goal.goal)}</b>
      <span class="qxg">${b.goal.last ? `<i>Dernière fois : ${esc(b.goal.last)}</i> → ` : ''}🎯 Objectif aujourd’hui</span><small>${esc(R.c)}</small>
      <div class="qin">${R.t === 'inter' ? `<label>répétitions faites<input data-in="runReps" inputmode="numeric" placeholder="${b.goal.n}" value="${esc(A.runReps || '')}"></label>` : ''}<label>km<input data-in="km" inputmode="decimal" placeholder="${R.t === 'long' ? esc(kgTxt(b.goal.km)) : ''}" value="${esc(A.km || '')}"></label></div></div>${chk(k, A)}</div>`);
  }
  if (b.t === 'circuit') {
    const tours = Array.from({ length: b.n }, (_, i) => `<button class="tour${A.ok[b.id + ':' + i] ? ' on' : ''}" data-act="x-ok" data-k="${b.id}:${i}">Tour ${i + 1}</button>`).join('');
    return blk('⚡', ttl, b.n + ' tours · ' + b.min + ' min · ' + b.rest, `<div class="qst">${b.st.map((x) => `<div>${wg(x.pic)}<b>${esc(x.q)}</b><span>${esc(x.name)}</span></div>`).join('')}</div><div class="tours">${tours}</div>`);
  }
  if (b.t === 'tapis') {
    const T = b.dose; const k = b.sid + ':tapis';
    return blk('⛰️', 'Tapis incliné 15 %', 'toujours à la fin', `<div class="qx${A.ok[k] ? ' on' : ''}"><div class="qxp">${wg('treadmill-incline-walk')}</div><div class="qxm"><b>${esc(T.min)} min · pente 15 % · ${esc(T.speed)} km/h</b><small>SANS tenir les poignées.${T.c ? ' ' + esc(T.c) : ''}${pl.w <= 2 ? ' Si les mollets ou le tendon d’Achille tirent : 12 %.' : ''}</small></div>${chk(k, A)}</div>`);
  }
  return '';
}
function drawPlayer() {
  const A = S.active; const pl = Player.pl; const s = pl.s;
  const title = pl.ids.map((x) => sess(x).emoji + ' ' + sess(x).name).join(' + ');
  let h = `<header class="qhd"><button class="ib" data-act="p-quit" aria-label="Fermer">${IC.x}</button><div><small>${pl.fusion ? '🔀 FUSION · VERSION COURTE (force uniquement)' : 'SÉANCE DU JOUR · semaine ' + pl.w + ' · niveau ' + lvl().n}${pl.test ? ' · 🧪 TEST' : ''}</small><h1>${esc(title)}</h1></div><button class="ib painb" data-act="pain" aria-label="Douleur">⚠️</button></header>`;
  if (pl.damp) h += `<p class="damp">🧯 Frein de fatigue : jambes collées à une séance de course. Volume jambes −25 %, tapis 15 min à 4,0 km/h.</p>`;
  if (pl.test && pl.tests.length) h += blk('🧪', 'TEST DE NIVEAU', 'volume réduit cette semaine', pl.tests.map((k) => `<div class="qx test"><div class="qxm"><b>${esc(CRIT[k][0])} · max</b><div class="qin"><label>${esc(CRIT[k][1])}<input data-in="test" data-x="${k}" inputmode="decimal" value="${esc(A.test[k] != null ? A.test[k] : '')}"></label></div></div></div>`).join(''), 'test');
  pl.blocks.forEach((b) => { h += blockHtml(b, A, pl); });
  h += `<p class="credit">Illustrations : Workout Guide (Bryl Lim, d’après Everkinetic), CC BY-SA 4.0, couleur modifiée.</p>`;
  h += `<div class="qfoot"><button class="cta ${s.cls}" data-act="p-finish">✅ SÉANCE FAITE</button></div>`;
  $('#player').className = 'player qv ' + s.cls; $('#player').innerHTML = h;
}
function parseReps(txt, n) {
  const a = String(txt || '').split(/[\s,.;/+x×-]+/).map((x) => parseInt(x, 10)).filter((x) => Number.isFinite(x) && x >= 0 && x < 200);
  if (!a.length) return null; if (a.length === 1 && n > 1) return Array.from({ length: n }, () => a[0]); return a;
}
const numIn = (v) => { const x = parseFloat(String(v || '').replace(',', '.')); return Number.isFinite(x) ? x : null; };
function finish() {
  const A = S.active; const pl = Player.pl; const t = Date.now(); const recs = savePerf(A, pl);
  const km = numIn(A.km);
  const prev = doneLog().find((e) => e.date === A.date && (e.sids || [e.sid]).join() === A.sids.join());
  const id = prev ? prev.id : A.id;
  S.log[id] = { id, date: A.date, sid: A.sids[0], sids: A.sids, done: true, km: km || (prev && prev.km) || null, min: Math.max(1, Math.round((t - A.startedAt) / 60000)), at: t };
  if (S.ck[A.date] && S.ck[A.date].st) S.ck[A.date] = { st: '', at: Date.now() };
  S.active = null; changed(true);
  const W = wk();
  endedView = true;
  $('#player').className = 'player ' + pl.s.cls + ' ended';
  $('#player').innerHTML = `<div class="endv"><div class="burst">✓</div><h1>SÉANCE FAITE</h1>
    ${recs.length ? `<div class="recs">${recs.map((r) => `<span>🏆 ${esc(r)}</span>`).join('')}</div>` : ''}
    <div class="bravo"><b>${W.count}/5${W.bonusDone ? ' ⭐' : ''}</b><span>${esc(weekMsg(W))}</span></div>
    <p class="coach">${esc(coachLine())}</p>
    <button class="cta" data-act="p-close">FERMER</button></div>`;
}
function closePlayer() { Player.on = false; $('#player').hidden = true; document.body.classList.remove('locked'); endedView = false; render(); }

/* ===== Profil, partage ===== */
function profileSheet() {
  const p = P() || { name: AMI_NAME || '', startKg: '', goalKg: '', startDate: todayISO(), heightCm: '', age: '' };
  $('#sheet').className = 'sheet sN';
  $('#sheet').innerHTML = `<div class="sh flat"><button class="ib close" data-act="close" aria-label="Fermer">${IC.x}</button><h1>${P() ? 'PROFIL' : 'TON PROFIL'}</h1></div>
    <div class="shb"><form class="form" data-form="profile">
      <label>Prénom<input name="name" value="${esc(p.name)}" autocomplete="given-name" required></label>
      <div class="two"><label>Poids actuel<input name="startKg" inputmode="decimal" value="${p.startKg !== '' ? esc(kgTxt(p.startKg)) : ''}" placeholder="kg" required></label>
      <label>Objectif<input name="goalKg" inputmode="decimal" value="${p.goalKg !== '' ? esc(kgTxt(p.goalKg)) : ''}" placeholder="kg" required></label></div>
      <div class="two"><label>Taille<input name="heightCm" inputmode="numeric" value="${esc(p.heightCm)}" placeholder="cm" required></label>
      <label>Âge<input name="age" inputmode="numeric" value="${esc(p.age)}" required></label></div>
      <label>Semaine 1 à partir du<input name="startDate" type="date" value="${esc(p.startDate)}" required></label>
      <button class="cta" type="submit">ENREGISTRER</button></form>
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
  const text = (name ? name + ', v' : 'V') + 'oici le programme Le Camp. Ouvre le lien, mets ton poids, puis « Ajouter à l’écran d’accueil ».';
  try { if (navigator.share) { await navigator.share({ title: 'Le Camp', text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('Lien copié.'); } catch (e) { prompt('Copie ce lien :', url); }
}

/* ===== Actions ===== */
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act; const A = S.active;
  switch (a) {
    case 'tab': tab = b.dataset.tab; closeSheet(); render(); scrollTo(0, 0); break;
    case 'close': closeSheet(); render(); break;
    case 'profile': profileSheet(); break;
    case 'share': share(); break;
    case 'w-': wDraft = Math.round((wDraft - 0.1) * 10) / 10; renderWeight(); break;
    case 'w+': wDraft = Math.round((wDraft + 0.1) * 10) / 10; renderWeight(); break;
    case 'save-w': { const t = todayISO(); if (!(wDraft > 40 && wDraft < 300)) return; S.weights[t] = { kg: wDraft, at: Date.now() }; S.dirtyW[t] = 1; changed(false); toast('Pesée enregistrée'); break; }
    case 'del-w': { const d = b.dataset.d; if (!confirm('Supprimer la pesée ' + dWhen(d) + ' ?')) return; delete S.weights[d]; S.dirtyW[d] = 1; wDraft = null; changed(false); break; }
    case 'go-agenda': location.href = 'index.html'; break;
    /* nutrition, taille */
    case 'prot': { const t = todayISO(); const d = Object.assign({ prot: 0, cre: false }, S.day[t]); d.prot = Math.max(0, d.prot + (+b.dataset.g)); S.day[t] = d; saveLocal(); renderFood(); break; }
    case 'cre': { const t = todayISO(); const d = Object.assign({ prot: 0, cre: false }, S.day[t]); d.cre = !d.cre; S.day[t] = d; saveLocal(); renderFood(); break; }
    case 'kcal-': case 'kcal+': S.prefs.kcal = Math.min(3200, Math.max(1500, (S.prefs.kcal || nutrition().target) + (a === 'kcal+' ? 50 : -50))); saveLocal(); renderFood(); break;
    case 'wa-': waistDraft = Math.round((waistDraft - 0.5) * 10) / 10; renderWeight(); break;
    case 'wa+': waistDraft = Math.round((waistDraft + 0.5) * 10) / 10; renderWeight(); break;
    case 'save-wa': { const t = todayISO(); if (!(waistDraft > 40 && waistDraft < 250)) return; S.waist[t] = waistDraft; saveLocal(); renderWeight(); toast('Tour de taille enregistré'); break; }
    /* v5.1 : séries en un geste */
    case 'set-tap': { const id = b.dataset.x; const i = +b.dataset.i; const e = allEx(Player.pl).find((x) => x.id === id); if (!e) break;
      const sets = A.sets[id] || (A.sets[id] = []);
      if (sets[i] == null) { sets[i] = setTarget(e, i, A); Player.sel = { x: id, i }; }
      else Player.sel = Player.sel && Player.sel.x === id && Player.sel.i === i ? null : { x: id, i };
      A.ok[id] = sets.some((x) => x != null); saveLocal(); redrawEx(id); break; }
    case 'set-adj': { const id = b.dataset.x; const sel = Player.sel; if (!sel || sel.x !== id) break; const sets = A.sets[id] || (A.sets[id] = []);
      sets[sel.i] = Math.max(0, Math.min(200, (sets[sel.i] != null ? sets[sel.i] : 0) + (+b.dataset.v))); A.ok[id] = true; saveLocal(); redrawEx(id); break; }
    case 'set-clr': { const id = b.dataset.x; const sel = Player.sel; if (!sel || sel.x !== id) break; const sets = A.sets[id] || [];
      sets[sel.i] = null; A.ok[id] = sets.some((x) => x != null); Player.sel = null; saveLocal(); redrawEx(id); break; }
    case 'set-add': { const id = b.dataset.x; const e = allEx(Player.pl).find((x) => x.id === id); const sets = A.sets[id] || (A.sets[id] = []);
      const n = Math.max(e ? e.n : 0, sets.length); sets[n] = setTarget(e, n, A); Player.sel = { x: id, i: n }; A.ok[id] = true; saveLocal(); redrawEx(id); break; }
    case 'trk': { const id = b.dataset.x; const L = trackList().slice(); const k = L.indexOf(id); if (k >= 0) L.splice(k, 1); else L.push(id);
      S.prefs.track = L; Player.sel = null; saveLocal(); redrawEx(id); break; }
    /* v5 : vues et jours */
    case 'view': S.prefs.view = b.dataset.v; if (b.dataset.v === 'semaine') UI5.wk = 0; saveLocal(); closeSheet(); render(); break;
    case 'wk-nav': UI5.wk = +b.dataset.d === 0 ? 0 : UI5.wk + (+b.dataset.d); render(); break;
    case 'mo-nav': { const dd = +b.dataset.d; if (!dd) UI5.mo = null; else { const mc = UI5.mo; let m = mc.m + dd, y = mc.y; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } UI5.mo = { y, m }; } render(); break; }
    case 'd-done': { const d = b.dataset.d; const { D } = dayOf(d); const ids = D.sids.filter((x) => x !== 'R');
      if (!ids.length) { changeSheet(d); break; }
      const id = 'm-' + d + '-' + uid(); S.log[id] = { id, date: d, sid: ids[0], sids: ids, done: true, manual: true, at: Date.now() };
      if (S.ck[d] && S.ck[d].st === 'miss') S.ck[d] = { st: '', at: Date.now() };
      if (d === todayISO() && S.active && S.active.date === d) S.active = null;
      closeSheet(); changed(true); toast('✅ ' + longDate(d) + ' : ' + ids.map((x) => sess(x).short).join(' + ') + ' fait'); break; }
    case 'd-miss': { const d = b.dataset.d; const { D } = dayOf(d);
      S.ck[d] = S.ck[d] && S.ck[d].st === 'miss' ? { st: '', at: Date.now() } : { st: 'miss', sid: D.sids[0] || '', at: Date.now() };
      if (S.ck[d].st) doneLog().filter((e) => e.date === d).forEach((e) => { e.del = true; e.at = Date.now(); });
      closeSheet(); changed(true); toast(S.ck[d].st ? '❌ Noté : pas fait' + (WK.isMand(D.sids[0]) ? ', à rattraper' : '') : '✅ Compté comme fait'); break; }
    case 'd-clear': { const d = b.dataset.d; doneLog().filter((e) => e.date === d).forEach((e) => { e.del = true; e.at = Date.now(); });
      if (S.ck[d] && S.ck[d].st === 'miss') S.ck[d] = { st: '', at: Date.now() }; closeSheet(); changed(true); toast('↺ Effacé'); break; }
    case 'd-change': changeSheet(b.dataset.d); break;
    case 'd-swap': { const d = b.dataset.d; const sid = b.dataset.sid; const { D } = dayOf(d);
      if (D.kind === 'done') { doneLog().filter((e) => e.date === d).forEach((e) => { e.del = true; e.at = Date.now(); });
        if (sid !== 'R') { const id = 'm-' + d + '-' + uid(); S.log[id] = { id, date: d, sid, sids: [sid], done: true, manual: true, at: Date.now() }; } }
      S.ck[d] = { st: 'swap', sid, at: Date.now() };
      closeSheet(); changed(true); toast('🔄 ' + longDate(d) + ' : ' + sname(sid)); break; }
    case 'd-unswap': { const d = b.dataset.d; S.ck[d] = { st: '', at: Date.now() }; closeSheet(); changed(true); break; }
    /* v4 : check-in du jour, jours, changer */
    case 'open': closeSheet(); startPlayer(b.dataset.sids.split(','), false); break;
    case 'preview': previewSheet(b.dataset.sid); break;
    case 'pain': painSheet(); break;
    case 'ck-done': {
      const t = todayISO(); const T = wk(t).today; const ids = T.sids.length ? T.sids : [];
      if (!ids.length) { changeSheet(); break; }
      const id = 'm-' + t + '-' + uid(); S.log[id] = { id, date: t, sid: ids[0], sids: ids, done: true, manual: true, at: Date.now() };
      S.ck[t] = { st: '', at: Date.now() }; if (S.active && S.active.date === t) S.active = null; changed(true); toast('✅ Noté. Tes perfs : « Noter mes perfs ».'); break;
    }
    case 'ck-miss': { const t = todayISO(); const T = wk(t).today; S.ck[t] = { st: 'miss', sid: T.sids[0] || '', at: Date.now() }; changed(true); toast('❌ Noté : à rattraper dans la semaine.'); break; }
    case 'ck-undo': { S.ck[todayISO()] = { st: '', at: Date.now() }; changed(true); break; }
    case 'ck-change': changeSheet(); break;
    case 'ck-swap': { const t = todayISO(); const sid = b.dataset.sid; S.ck[t] = { st: 'swap', sid, at: Date.now() }; closeSheet(); changed(true); toast('🔄 Aujourd’hui : ' + sname(sid)); break; }
    case 'day': daySheet(b.dataset.d); break;
    case 'day-mark': { const d = b.dataset.d; const id = 'm-' + d + '-' + uid(); S.log[id] = { id, date: d, sid: b.dataset.sid, sids: [b.dataset.sid], done: true, manual: true, at: Date.now() };
      S.ck[d] = { st: '', at: Date.now() }; changed(true); toast('✅ ' + sname(b.dataset.sid) + ' cochée');
      const u = wk().days.find((x) => x.kind === 'unknown'); if (u) daySheet(u.date); else closeSheet(); break; }
    case 'day-undo': { const e = S.log[b.dataset.id]; if (e) { e.del = true; e.at = Date.now(); } changed(true); daySheet(b.dataset.d); break; }
    case 'day-miss': { const d = b.dataset.d; if (S.ck[d] && S.ck[d].st === 'miss') S.ck[d] = { st: '', at: Date.now() }; else S.ck[d] = { st: 'miss', sid: b.dataset.sid || '', at: Date.now() };
      changed(true); const u = wk().days.find((x) => x.kind === 'unknown'); if (u) daySheet(u.date); else closeSheet(); break; }
    case 'maxes': maxDraft = null; maxSheet(); break;
    case 'mx-': case 'mx+': { const k = b.dataset.k; const st = +b.dataset.s; maxDraft[k] = Math.max(0, Math.min(400, r1(maxDraft[k] + (a === 'mx+' ? st : -st)))); maxSheet(); break; }
    case 'mx-save': { const t = todayISO(); const m = S.maxes; const hist = (m.hist || []).filter((h) => h.d !== t); hist.push(Object.assign({ d: t }, maxDraft));
      S.maxes = Object.assign({}, m, maxDraft, { at: Date.now(), hist }); maxDraft = null; closeSheet(); changed(true); toast('Chiffres enregistrés'); break; }
    /* séance */
    case 'x-ok': { const k = b.dataset.k; A.ok[k] = !A.ok[k]; b.classList.toggle('on', !!A.ok[k]); const c = b.closest('.qx'); if (c && b.classList.contains('chk')) c.classList.toggle('on', !!A.ok[k]); saveLocal(); break; }
    case 'x-fill': { const e = allEx(Player.pl).find((x) => x.id === b.dataset.x); if (!e || !e.nums) break;
      A.reps[e.id] = e.nums.join(','); if (e.kg && A.kg[e.id] == null && e.gkg != null) A.kg[e.id] = String(e.gkg); A.ok[e.id] = true; saveLocal(); drawPlayer(); break; }
    case 'p-finish': finish(); break;
    case 'p-quit': closeSheet(); if (endedView || confirm('Quitter ? Ce que tu as noté reste là, tu reprends quand tu veux.')) closePlayer(); break;
    case 'p-close': closePlayer(); break;
    default: break;
  }
});
const saveSoon = debounce(() => saveLocal(), 400);
document.addEventListener('input', (ev) => {
  const el = ev.target.closest('[data-in]'); if (!el || !S.active) return; const A = S.active; const k = el.dataset.in; const v = el.value.slice(0, 40);
  if (k === 'reps') A.reps[el.dataset.x] = v; else if (k === 'kg') A.kg[el.dataset.x] = v; else if (k === 'test') A.test[el.dataset.x] = v; else A[k] = v;
  if (k === 'reps' && v && !A.ok[el.dataset.x]) { A.ok[el.dataset.x] = true; const c = el.closest('.qx'); if (c) { c.classList.add('on'); const b = c.querySelector('.chk'); if (b) b.classList.add('on'); } }
  saveSoon();
});
document.addEventListener('submit', (ev) => { const f = ev.target.closest('[data-form="profile"]'); if (!f) return; ev.preventDefault(); saveProfile(f); });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (Player.on && !endedView) { drawPlayer(); } else if (!Player.on) { render(); if (Acc.on) pull(); }
});
window.addEventListener('online', () => { if (Acc.on) pull(); });

/* ===== Démarrage ===== */
if (!S.profile && !AMI) { const c = agendaConf(); if (c) S.profile = defaultProfile(c.prenom); }
if (S.active && (!S.active.v4 || S.active.date !== todayISO())) {   // séance d'un autre jour jamais terminée : comptée si quelque chose a été coché
  const A = S.active; try { if (A.v4) savePerf(A, plan(A.sids, A.date)); } catch (e) { /* séance illisible : ignorée */ }
  if (A.v4 && Object.values(A.ok || {}).some(Boolean)) S.log[A.id] = { id: A.id, date: A.date, sid: A.sids[0], sids: A.sids, done: true, at: Date.now() };
  S.active = null; saveLocal();
}
/* v4 : fiche du 03/12/2026 (1,83 m, ~102 kg au départ, objectif ~83 kg en 5 mois, niveau 1 à partir du lundi 30/11) */
if (!AMI && S.profile && !S.prefs.v4 && false) {
  Object.assign(S.profile, { startKg: 102, goalKg: 83, goalMonths: 5, heightCm: 183, startDate: '2026-11-30' }); delete S.profile.mode; S.profileAt = Date.now();
  if (!S.level) S.level = { n: 1, start: '2026-11-30', test: 12, hist: [], at: Date.now() };
  S.prefs.v4 = true; S.dirtyDoc = true; saveLocal();
}
/* séances notées avec l'ancien programme (J1…J6) → codes v4 */
(function () { const M = { J1: 'S2', J2: 'S4', J3: 'S1', J4: 'B', J5: 'S3', J6: 'S5', P: 'B' }; let ch = false;
  Object.values(S.log).forEach((e) => { if (!e) return; const ids = e.sids || [e.sid]; if (ids.some((x) => M[x])) { e.sids = ids.map((x) => M[x] || x); e.sid = e.sids[0]; e.at = Date.now(); ch = true; } });
  Object.values(S.log).forEach((e) => { if (e && (e.sids || [e.sid]).some((x) => !sess(x))) { e.sids = (e.sids || [e.sid]).filter((x) => sess(x)); if (!e.sids.length) e.del = true; else e.sid = e.sids[0]; ch = true; } });
  if (ch) { S.dirtyDoc = true; saveLocal(); } })();
/* v4.1 (étude hybride, 03/12/2026) : 1,84 m, 103 kg → 86 kg en 12 mois ; codes de séance d'hier → nouveaux codes */
if (!AMI && S.profile && !S.prefs.v41) {
  Object.assign(S.profile, { startKg: 103, goalKg: 86, goalMonths: 12, heightCm: 184, age: 24, startDate: '2026-11-30' }); S.profileAt = Date.now();
  if (S.prefs.v4) {   // v4 du matin : S1 tirage, S2 course qualité, S4 poussée, P piscine
    const M = { S1: 'S2', S2: 'S4', S4: 'S1', P: 'B' }; const mp = (x) => M[x] || x;
    Object.values(S.log).forEach((e) => { if (!e) return; const ids = (e.sids || [e.sid]).map(mp); e.sids = ids; e.sid = ids[0]; e.at = Date.now(); });
    Object.values(S.ck).forEach((c) => { if (c && c.sid) { c.sid = mp(c.sid); c.at = Date.now(); } });
    S.loads = {}; S.best = {};
  }
  S.level = { n: 1, start: '2026-11-30', test: 12, hist: [], at: Date.now() };
  S.prefs.v4 = true; S.prefs.v41 = true; S.prefs.kcal = null; S.dirtyDoc = true; saveLocal();
}
checkLevel();
render(); summary();
if (!S.profile) profileSheet();
connect().then(() => { summary(); if (!Player.on) render(); });
window.__SP = { UI5, weekOf, dayOf, lvl, longKm, runGoal, dampFor, get S() { return S; }, Acc, board, wk, weekMsg, daySheet, plan, nutrition, planKg, goalOf, avg3, kmWeek, pull, push, render, Player, startPlayer, drawPlayer, finish };
})();
