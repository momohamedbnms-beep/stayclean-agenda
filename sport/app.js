/* Mon Programme (« Le Camp ») — StayClean Agenda. Version 3.2 : la semaine.
   - 5 séances minimum par semaine (lundi → vendredi), la 6e est un bonus. Le week-end est au repos, sauf si une séance
     de la semaine n'a pas été faite : l'appli le sait (journal des séances) et reporte la séance au week-end.
   - Accueil = la semaine (bandeau des 7 jours), les séances à faire, la suivante proposée. « Pas de salle aujourd'hui »
     reporte la séance, « Autre séance » en propose une autre, les courbatures et la fatigue adaptent la proposition.
   - Séance = tout visible d'un coup (séries × répétitions), supersets A1/A2, mode « On est 2 », aucun chrono.
   - Niveau 1 (tirage vers les tractions) ; le niveau 2 viendra avec les maxs de pompes et de tractions.
   - Depuis l'agenda : même compte (cal_items : pesées partagées avec Mes Calories, programme dans settings/sport).
   - Lien ami « sport.html?ami=Prénom » : tout reste sur SON téléphone ; aucun compte, aucune lecture de l'agenda.
   Contenu des séances : sport/data.js (généré par sport/sources/gen_sport.py). */
'use strict';
(function () {
const D = window.SP_DATA || {}; const FR = window.SP_FRAMES || {}; const PL = window.SPPlan;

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
function emptyState() { return { v: 2, uid: null, profile: null, profileAt: 0, log: {}, loads: {}, best: {}, weights: {}, dirtyW: {}, dirtyDoc: false, active: null, prefs: {}, sore: {}, refused: { d: '', ids: [] }, tired: '', skip: {}, maxes: {}, day: {}, waist: {} }; }
let S = emptyState();
try { const raw = localStorage.getItem(KEY); if (raw) S = Object.assign(emptyState(), JSON.parse(raw)); } catch (e) { /* rien */ }
if (!S.prefs) S.prefs = {};
if (!S.sore) S.sore = {};
if (!S.refused) S.refused = { d: '', ids: [] };
if (!S.day) S.day = {};
if (!S.skip) S.skip = {};
if (!S.maxes) S.maxes = {};
if (!S.waist) S.waist = {};
if (!S.best) S.best = {};
/* v1 → v2 : les charges étaient rangées par position (« J1:0 ») */
(function migrate() {
  const map = {}; (D.sessions || []).forEach((s) => (s.old || []).forEach((id, i) => { map[s.id + ':' + i] = id; }));
  for (const k of Object.keys(S.loads)) if (map[k] && !S.loads[map[k]]) { S.loads[map[k]] = S.loads[k]; delete S.loads[k]; }
  if (S.active && !S.active.v3) S.active = null;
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
  const out = { profile: a.profile, profileAt: a.profileAt || 0, log: Object.assign({}, a.log), loads: Object.assign({}, a.loads), best: Object.assign({}, a.best) };
  if (!b) return out;
  if (b.profile && (b.profileAt || 0) > out.profileAt) { out.profile = b.profile; out.profileAt = b.profileAt; }
  out.log = mergeMap(out.log, b.log); out.loads = mergeMap(out.loads, b.loads); out.best = mergeMap(out.best, b.best);
  return out;
}
function docOf(s) { return { v: 2, profile: s.profile, profileAt: s.profileAt, log: s.log, loads: s.loads, best: s.best }; }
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
      const rn = remote ? mergeDoc({ profile: remote.profile, profileAt: remote.profileAt, log: remote.log || {}, loads: remote.loads || {}, best: remote.best || {} }, null) : null;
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
function defaultProfile(prenom) { return { name: prenom || 'Mohamed', startKg: 106, goalKg: 87, startDate: '2026-11-23', heightCm: 184, age: 24 }; }
function P() { return S.profile; }

/* ===== Le programme : semaine, Ramadan, tableau des 6 ===== */
function weekNo(date) { const p = P(); if (!p) return 1; return Math.max(1, Math.floor(diffDays(p.startDate, date || todayISO()) / 7) + 1); }
function isRamadan(date) { const d = date || todayISO(); return !!D.ramadan && d >= D.ramadan[0] && d <= D.ramadan[1]; }
function order(date) { return isRamadan(date) ? D.ramadanOrder : D.sessions.map((s) => s.id); }
function sess(id) { return D.sessions.find((s) => s.id === id); }
function doneLog() { return Object.values(S.log).filter((e) => e && e.done && !e.del).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.at || 0) - (b.at || 0))); }
/* La semaine (lundi → dimanche) : combien de séances faites, lesquelles restent, quels jours. */
function target(date) { return isRamadan(date) ? 4 : 5; }
function board() {
  const t = todayISO(); const ord = order(t); const L = doneLog(); const tg = target(t);
  const W = PL.week({ date: t, log: L, ord, target: tg, skipped: S.skip || {} });
  const refused = S.refused && S.refused.d === t ? S.refused.ids : []; const tired = S.tired === t;
  const args = { order: ord, sessions: D.sessions, done: new Set(Object.keys(W.byId)), log: L, sore: S.sore, date: t, refused, tired };
  const sg = PL.suggest(args); let next = sg.next; let relaxed = false;
  const mode = W.doneToday ? 'done' : (W.skipToday ? 'skip' : (W.todayIn ? (PL.isWeekend(t) ? 'must' : 'train') : (W.need === 0 ? 'ok' : 'rest')));
  if (!next && mode === 'must') { const s2 = PL.suggest(Object.assign({}, args, { log: [] })); if (s2.next) { next = s2.next; relaxed = true; } }
  return { ord, byId: W.byId, next, info: sg.info, rest: sg.rest, count: W.done, target: tg, need: W.need, mode, W, sched: W.sched, relaxed, full: W.need === 0, today: L.filter((e) => e.date === t), bonus: ord.slice(tg) };
}
const DAYN = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
function dayName(d) { return DAYN[PL.dow(d)]; }
function shortName(id) { const s = sess(id); return s ? (s.short || s.name) : id; }
function weekMsg(b) {
  if (b.need === 0) return b.count + '/' + b.target + ' : semaine validée.' + (b.W.left.length ? ' Bonus samedi si tu veux.' : '');
  const list = b.sched.map((x) => dayName(x.date) + ' ' + (x.sid ? shortName(x.sid) : '')).join(' · ');
  const we = b.W.weekendNeeded;
  let m = (b.count ? b.count + ' faite' + (b.count > 1 ? 's' : '') + '. ' : '') + 'Il te manque ' + b.need + ' séance' + (b.need > 1 ? 's' : '') + ' : ' + list + '.';
  if (we) m += ' Le week-end est nécessaire pour tenir ' + b.target + '.';
  if (b.W.shortfall > 0) m = '⚠ Il te manque ' + b.need + ' séances mais il ne reste que ' + b.sched.length + ' jour' + (b.sched.length > 1 ? 's' : '') + ' : fais-en deux le même jour ou garde-les pour lundi.';
  return m;
}
function tiers(w) { return w <= 2 ? 0 : (w <= 6 ? 1 : 2); }
/* La séance d'un jour, compilée en étapes pour le coach */
function plan(sid, date) {
  const s = sess(sid); const w = weekNo(date); const ram = isRamadan(date); const lessOne = w <= 2 || w === 7;
  const adj = (n) => { let x = n; if (x >= 3 && lessOne) x -= 1; if (ram) x = Math.min(x, 3); return x; };
  const exs = [];
  for (const e0 of s.ex) {
    if (ram && (e0.fin || e0.tot)) continue;
    const e = Object.assign({}, e0);
    if (e.runKey && D.run && D.run[e.runKey]) { const T = D.run[e.runKey]; const r = T[Math.min(Math.max(w, 1), T.length) - 1]; e.min = r.min; e.spec = r.spec.slice(); }
    if (e.mode !== 'steady' && e.mode !== 'totale') e.sets = adj(e.sets);
    if (e.mode === 'circuit' && ram) e.sets = 2;
    if (e.vest) { const v = D.vest[tiers(w)]; if (!e.cardio) e.min = parseInt(v[2], 10); e.spec = (e.spec || []).concat([v[1].replace(/^./, (c) => c.toUpperCase())]); }
    if (e.mode === 'totale') {
      const lv = D.totale[tiers(w)]; e.sets = parseInt(lv[1], 10);
      e.work = e.part === 1 ? (tiers(w) === 0 ? 20 : 30) : 30; e.alt = e.part === 1 ? (tiers(w) === 0 ? 40 : 30) : 30;
      e.spec = e.part === 1 ? [] : [tiers(w) === 0 ? 'Marche rapide 6 km/h' : (tiers(w) === 1 ? 'Course 8 km/h' : 'Course 9–10 km/h'), tiers(w) === 0 ? 'Pente 10 %' : 'Pente 6 %'];
    }
    exs.push(e);
  }
  const cnt = {}; exs.forEach((e) => { if (e.grp) { cnt[e.grp] = (cnt[e.grp] || 0) + 1; e.tag = e.grp + cnt[e.grp]; } });
  const L = doneLog(); const cu = PL.catchUp(L.length ? L[L.length - 1].date : null, date || todayISO());
  if (cu.sets || cu.pct) exs.forEach((e) => {
    if (['reps', 'dist', 'timed', 'hold'].includes(e.mode) && !e.fin && e.sets >= 3) e.sets = Math.max(2, e.sets + cu.sets);
    if (e.mode === 'steady' && e.runKey) e.min = Math.round(e.min * (1 + cu.pct));
  });
  return { s, w, ram, exs, cu };
}
function suggestKg(ex) { return PL.nextLoad(ex, S.loads[ex.id]); }

/* ===== Poids, trajectoire, nutrition ===== */
function weights() { return Object.entries(S.weights).filter(([, v]) => v && Number.isFinite(v.kg)).map(([d, v]) => ({ d, kg: v.kg })).sort((a, b) => (a.d < b.d ? -1 : 1)); }
function lastWeight() { const w = weights(); return w.length ? w[w.length - 1] : null; }
function planKg(date) {
  const p = P(); if (!p) return null;
  const x = diffDays(p.startDate, date) / 7; if (x <= 0) return p.startKg;
  const k = p.startKg / 106; const st = D.steps; let kg = p.startKg;
  for (let i = 0; i < Math.floor(x) && i < st.length; i++) kg -= st[i] * k;
  const i2 = Math.floor(x); kg -= (i2 < st.length ? st[i2] : 0.75) * k * (x - i2);
  if (x > st.length) kg -= (Math.floor(x) - st.length) * 0.75 * k;
  return Math.max(p.goalKg, kg);
}
function avg7(date) { let s = 0, n = 0; for (let i = 0; i < 7; i++) { const v = S.weights[addDays(date, -i)]; if (v && Number.isFinite(v.kg)) { s += v.kg; n++; } } return n ? s / n : null; }
function nutrition() {
  const p = P(); const lw = lastWeight(); const kg = lw ? lw.kg : (p ? p.startKg : 106);
  const tdee = (10 * kg + 6.25 * ((p && p.heightCm) || 180) - 5 * ((p && p.age) || 25) + 5) * 1.5;
  const auto = Math.min(2600, Math.max(1800, Math.round((tdee - 1100) / 50) * 50));
  const target = S.prefs.kcal ? Math.min(2800, Math.max(1500, Math.round(S.prefs.kcal / 50) * 50)) : auto;
  const ADD = [['+ 150 g skyr', 95], ['+ 30 g riz', 105], ['+ 1 banane', 105], ['+ 20 g flocons', 75]];
  let extra = target - D.day.kcal; const adds = []; let i = 0;
  while (extra >= 75 && i < 8) { const a = ADD[i % ADD.length]; adds.push(a[0]); extra -= a[1]; i++; }
  const protMin = Math.round(1.6 * kg / 5) * 5;
  return { target, adds, less: target < D.day.kcal - 100, protMin, protMax: protMin + 20 };
}

/* ===== Résumé pour la carte de l'agenda ===== */
function summary() {
  if (AMI) return;
  let fromAgenda = false; try { fromAgenda = sessionStorage.getItem('sp.from') === 'agenda'; } catch (e) { /* rien */ }
  if (!agendaConf() && !fromAgenda) return;
  try {
    const b = board(); const t = todayISO(); const lw = lastWeight(); const n = b.next && sess(b.next);
    const k = S.active && S.active.date === t ? 'active' : (b.today.length ? 'done' : ((b.mode === 'train' || b.mode === 'must') ? 'go' : 'rest'));
    localStorage.setItem('sp.summary.v1', JSON.stringify({ uid: Acc.uid || S.uid || null, date: t, k, sid: k === 'active' ? S.active.sid : (b.today.length ? b.today[b.today.length - 1].sid : null), next: n && (b.mode === 'train' || b.mode === 'must') ? n.id + ' · ' + n.name : '', count: b.count, of: b.target, kg: lw ? lw.kg : null, at: Date.now() }));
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
    <div class="brand"><b>${AMI ? 'LE CAMP' : 'OPÉRATION 87'}</b><span>${p ? esc(p.name) + ' · semaine ' + weekNo() : ''}</span></div>
    <span class="dot-sync ${Acc.state}" title="${Acc.on ? 'Synchronisé avec ton compte' : 'Gardé sur ce téléphone'}"></span>
    <button class="ib" data-act="profile" aria-label="Profil">${IC.gear}</button>`;
}
function coachLine() {
  const L = (D.coach || []).filter((c) => !(AMI && c[1])); if (!L.length) return '';
  return L[(diffDays('2026-01-01', todayISO()) % L.length + L.length) % L.length][0];
}
function unknownDays(b, t) { return b.W.days.filter((d) => d < t && !PL.isWeekend(d) && !b.W.entries.some((e) => e.date === d) && !S.skip[d]); }
function bonusDay(b, t) {
  const sat = b.W.days[5]; if (sat < t || b.W.entries.some((e) => e.date === sat) || b.sched.some((x) => x.date === sat)) return null;
  const rest = b.W.left.filter((id) => !b.sched.some((x) => x.sid === id));
  return rest.length ? { date: sat, sid: rest[0] } : null;
}
function weekStrip(b, t) {
  const L = ['L', 'M', 'M', 'J', 'V', 'S', 'D']; const bd = bonusDay(b, t);
  return '<div class="wstrip">' + b.W.days.map((d, i) => {
    const ents = b.W.entries.filter((e) => e.date === d); const pl = b.sched.find((x) => x.date === d);
    let cls = ''; let txt = '';
    if (ents.length) { cls = 'done'; txt = '✓ ' + ents.map((e) => shortName(e.sid)).join('+'); }
    else if (S.skip[d] && d <= t) { cls = 'miss'; txt = 'sauté'; }
    else if (d < t) { cls = PL.isWeekend(d) ? 'off' : 'ask'; txt = PL.isWeekend(d) ? 'repos' : '?'; }
    else if (pl) { cls = 'plan' + (PL.isWeekend(d) ? ' must' : ''); txt = pl.sid ? shortName(pl.sid) : ''; }
    else if (bd && bd.date === d) { cls = 'bonusd'; txt = 'bonus'; }
    else { cls = 'off'; txt = 'repos'; }
    return `<button class="wd ${cls}${d === t ? ' today' : ''}" data-act="day" data-d="${d}"><i>${L[i]}</i><b>${+d.slice(8)}</b><small>${esc(txt)}</small></button>`;
  }).join('') + '</div>';
}
function askBox(b, t) {
  const u = unknownDays(b, t); if (!u.length) return '';
  const names = u.map((d) => ({ 'lun.': 'lundi', 'mar.': 'mardi', 'mer.': 'mercredi', 'jeu.': 'jeudi', 'ven.': 'vendredi' }[dayName(d)] || dayName(d)));
  const list = names.length > 1 ? names.slice(0, -1).join(', ') + ' et ' + names[names.length - 1] : names[0];
  return `<button class="askbox" data-act="day" data-d="${u[0]}"><b>${esc(list.charAt(0).toUpperCase() + list.slice(1))} : tu t’es entraîné ?</b><span>Touche le jour dans le bandeau et coche la séance faite. Sinon : « pas d’entraînement ».</span></button>`;
}
/* Un jour de la semaine : cocher la séance faite ce jour-là (aujourd'hui ou avant), annuler, ou dire « pas d'entraînement ». */
function daySheet(d) {
  const t = todayISO(); const b = board(); const ents = b.W.entries.filter((e) => e.date === d);
  const label = (d === t ? 'Aujourd’hui' : ({ 'lun.': 'Lundi', 'mar.': 'Mardi', 'mer.': 'Mercredi', 'jeu.': 'Jeudi', 'ven.': 'Vendredi', 'sam.': 'Samedi', 'dim.': 'Dimanche' }[dayName(d)])) + ' ' + dShort(d);
  let body = '';
  if (d > t) {
    const pl = b.sched.find((x) => x.date === d); const bd = bonusDay(b, t);
    body = `<p class="hint">${pl && pl.sid ? 'Prévu : ' + esc(sess(pl.sid).name) + (PL.isWeekend(d) ? ' (rattrapage)' : '') : (bd && bd.date === d ? 'Bonus si tu veux : ' + esc(sess(bd.sid).name) : 'Repos.')}</p>`;
  } else {
    const done = ents.map((e) => `<div class="dday on"><b>✓ ${esc(sess(e.sid).name)}</b><button data-act="day-undo" data-id="${esc(e.id)}" data-d="${d}">Annuler</button></div>`).join('');
    const others = b.ord.filter((id) => !b.byId[id]).map((id) => `<button class="dday" data-act="day-mark" data-sid="${id}" data-d="${d}"><b>${esc(sess(id).name)}</b><span>${b.bonus.includes(id) ? 'bonus' : 'cocher'}</span></button>`).join('');
    const elsewhere = b.ord.filter((id) => b.byId[id] && b.byId[id].date !== d).map((id) => `<div class="dday off"><b>${esc(sess(id).name)}</b><span>faite ${esc(dWhen(b.byId[id].date))}</span></div>`).join('');
    body = `<p class="hint">Quelle séance as-tu faite ${d === t ? 'aujourd’hui' : 'ce jour-là'} ? Touche-la pour la barrer.</p>${done}${others}${elsewhere}
      ${ents.length ? '' : `<button class="ghost wide${S.skip[d] ? ' on' : ''}" data-act="day-skip" data-d="${d}">${S.skip[d] ? '✓ Pas d’entraînement ce jour-là' : 'Pas d’entraînement ce jour-là'}</button>`}`;
  }
  $('#sheet').className = 'sheet sN';
  $('#sheet').innerHTML = `<div class="sh flat"><button class="ib close" data-act="close" aria-label="Fermer">${IC.x}</button><h1>${esc(label.toUpperCase())}</h1></div><div class="shb">${body}</div>`;
  openSheet();
}
function levelCard() {
  const m = S.maxes || {};
  return `<button class="lvlcard" data-act="maxes"><div><b>NIVEAU 1</b><span>Tractions ${m.pl != null ? m.pl : '?'} · Pompes ${m.pu != null ? m.pu : '?'}</span></div><em>Mes chiffres</em></button>`;
}
function renderHome() {
  const el = $('#tab-home'); const p = P();
  if (!p) { el.innerHTML = `<div class="welcome">${anim('swing', 'hero')}<h1>LE CAMP</h1><p>5 séances par semaine.</p><button class="cta" data-act="profile">C’EST PARTI</button></div>`; return; }
  const t = todayISO(); const b = board(); const ram = isRamadan(t);
  const active = S.active && S.active.date === t ? S.active : null;
  const tiles = b.ord.map((id, i) => {
    const s = sess(id); const e = b.byId[id]; const inf = b.info[id]; const isB = b.bonus.includes(id);
    const play = b.mode === 'train' || b.mode === 'must';
    const pl = b.sched.find((x) => x.sid === id);
    const st = e ? 'done' : (play && id === b.next ? 'next' : (inf ? 'blk' : ''));
    const sub = e ? '✓ ' + dWhen(e.date) : (inf ? statusTxt(inf) : (pl ? 'prévue ' + dayName(pl.date) : (isB ? 'bonus' : s.dur)));
    return `<button class="tile ${s.cls} ${st}${isB ? ' bonus' : ''}" data-act="preview" data-sid="${id}">
      <span class="tn">${isB ? '+' : i + 1}</span>${e ? still(s.pic) : anim(s.pic)}
      <span class="tl"><b>${esc(s.name)}</b><small>${esc(sub)}</small></span>
      ${e ? '<svg class="cross" viewBox="0 0 100 100" aria-label="faite"><path d="M20 20 80 80M80 20 20 80"/></svg>' : ''}${st === 'next' && !active ? '<span class="nx">GO</span>' : ''}</button>`;
  }).join('');
  const nx = b.next && sess(b.next);
  let cta = '';
  if (active) { const s = sess(active.sid); cta = `<button class="cta ${s.cls}" data-act="resume">${IC.play}<span>REPRENDRE · ${esc(s.name)}</span></button>`; }
  else if (b.mode === 'done') cta = `<div class="bravo"><b>${b.count}/${b.target} ✓</b><span>Séance du jour faite. ${b.need === 0 ? 'Semaine validée.' : 'Repos, on continue demain.'}</span></div>`;
  else if (b.mode === 'skip') cta = `<div class="restbox"><b>Pas de salle aujourd’hui</b><span>${esc(weekMsg(b))}</span></div><button class="link" data-act="unskip">Finalement j’y vais</button>`;
  else if ((b.mode === 'train' || b.mode === 'must') && nx) cta = `${b.mode === 'must' ? `<div class="mustbox">Rattrapage obligatoire : ${b.need} séance${b.need > 1 ? 's' : ''} à caser avant dimanche soir.${b.relaxed ? ' Tes muscles ne sont pas tout à fait reposés : fais-la plus légère.' : ''}</div>` : ''}<button class="cta ${nx.cls}" data-act="go" data-sid="${nx.id}">${IC.play}<span>GO · ${esc(nx.name)}</span></button>`;
  else if (b.mode === 'train' || b.mode === 'must') cta = `<div class="restbox"><b>Rien de dispo sans forcer</b><span>Tout est en récupération ou refusé. Une tuile reste cliquable si tu veux quand même y aller.</span></div>`;
  else cta = `<div class="restbox"><b>Repos aujourd’hui</b><span>${esc(weekMsg(b))}</span></div>${nx ? `<button class="ghost wide" data-act="go" data-sid="${nx.id}">Faire quand même : ${esc(nx.name)}</button>` : ''}`;
  const sore = Object.keys(S.sore).filter((z) => PL.diffDays(S.sore[z], t) >= 0 && PL.diffDays(S.sore[z], t) < PL.SORE_DAYS);
  const play = b.mode === 'train' || b.mode === 'must';
  const acts = (active || b.mode === 'done') ? '' : `<div class="quick"><button data-act="sore-open">${sore.length ? '🔥 Courbatures : ' + sore.map((z) => ZN[z]).join(', ') : '🔥 Courbatures'}</button>
    <button data-act="refuse"${play && b.next ? '' : ' disabled'}>🔁 Autre séance</button>
    <button data-act="skip"${b.mode === 'skip' ? ' disabled' : ''}>🚫 Pas de salle aujourd’hui</button>
    <button data-act="tired" class="${S.tired === t ? 'on' : ''}">${S.tired === t ? '😴 Fatigué ✓' : '😴 Fatigué'}</button></div>`;
  const lw = lastWeight(); const n = nutrition();
  el.innerHTML = `<div class="bh"><h1>TA SEMAINE</h1><span class="cnt"><b>${b.count}</b>/${b.target}</span></div>
    ${ram ? '<p class="ram">🌙 Ramadan : 4 séances</p>' : ''}
    ${weekStrip(b, t)}${askBox(b, t)}${(b.mode === 'train' || b.mode === 'must' || b.mode === 'done') ? `<p class="wmsg">${esc(weekMsg(b))}</p>` : ''}
    ${cta}${acts}
    <div class="board">${tiles}</div>
    ${levelCard()}
    <p class="coach">${esc(coachLine())}</p>
    <div class="minis"><button class="mini" data-act="tab" data-tab="weight">${IC.scale}<b>${lw ? kgTxt(lw.kg) : '—'}<small> kg</small></b></button>
    <button class="mini" data-act="tab" data-tab="food">${IC.food}<b>${n.target.toLocaleString('fr-BE')}<small> kcal</small></b></button></div>`;
}
const ZN = { haut: 'haut du corps', bas: 'bas du corps', dos: 'dos', bras: 'bras', epaules: 'épaules', cardio: 'cardio' };
function statusTxt(inf) {
  if (inf.type === 'recup') return 'à caser · dès ' + dWhen(inf.until);
  if (inf.type === 'sore') return 'courbatures · dès ' + dWhen(inf.until);
  if (inf.type === 'refused') return 'pas aujourd’hui';
  if (inf.type === 'tired') return 'trop fatigué';
  return '';
}
function soreSheet() {
  const t = todayISO();
  const chips = PL.ZONES.map((z) => { const on = S.sore[z] && PL.diffDays(S.sore[z], t) >= 0 && PL.diffDays(S.sore[z], t) < PL.SORE_DAYS;
    return `<button class="zchip${on ? ' on' : ''}" data-act="sore-z" data-z="${z}">${esc(ZN[z])}</button>`; }).join('');
  $('#sheet').className = 'sheet sN';
  $('#sheet').innerHTML = `<div class="sh flat"><button class="ib close" data-act="close" aria-label="Fermer">${IC.x}</button><h1>COURBATURES</h1></div>
    <div class="shb"><p class="hint">Touche les zones qui tirent. Elles sont mises au repos 48 h, la séance proposée s’adapte. Rien n’est perdu : les séances reviennent après.</p>
    <div class="zchips">${chips}</div>
    <button class="cta" data-act="sore-ok">OK</button><button class="link" data-act="sore-clear">Plus de courbatures</button></div>`;
  openSheet();
}
function doseTxt(x) {
  if (x.mode === 'reps') return `${x.sets}<i>×</i>${esc(x.reps)}`;
  if (x.mode === 'dist') return `${x.sets}<i>×</i>${esc(x.dist)}`;
  if (x.mode === 'timed') return `${x.sets}<i>×</i>${esc(x.secTxt || x.sec + ' s')}`;
  if (x.mode === 'hold') return `${x.sets}<i>×</i>max`;
  if (x.mode === 'steady') return `${x.min} min`;
  return `${x.sets} tours`;
}
function maxSheet() {
  const m = S.maxes || {}; const pu = m.pu != null ? m.pu : 0; const pl = m.pl != null ? m.pl : 0;
  maxDraft = maxDraft || { pu, pl };
  const row = (k, lab, goal) => `<div class="maxrow"><div><b>${lab}</b><small>repère niveau 2 : ${goal}</small></div><div class="mxc"><button class="stp" data-act="mx-" data-k="${k}" aria-label="Moins">−</button><b>${maxDraft[k]}</b><button class="stp" data-act="mx+" data-k="${k}" aria-label="Plus">+</button></div></div>`;
  $('#sheet').className = 'sheet sN';
  $('#sheet').innerHTML = `<div class="sh flat"><button class="ib close" data-act="close" aria-label="Fermer">${IC.x}</button><h1>MES CHIFFRES</h1></div>
    <div class="shb"><p class="hint">Le maximum que tu fais d’affilée, bien propre. Niveau 1 maintenant : rowing australien, négatives, tirage vertical. Quand ces chiffres montent (dans 2 à 3 mois), tu les donnes à Claude et on construit le niveau 2.</p>
    ${row('pl', 'Tractions (strictes)', 5)}${row('pu', 'Pompes (propres)', 25)}
    <button class="cta" data-act="mx-save">ENREGISTRER</button>
    ${(m.hist || []).length ? `<div class="mxh">${m.hist.slice(-5).reverse().map((h) => `<span>${esc(dShort(h.d))} : ${h.pl} tractions · ${h.pu} pompes</span>`).join('')}</div>` : ''}</div>`;
  openSheet();
}
let maxDraft = null;
function previewSheet(sid) {
  const t = todayISO(); const pl = plan(sid, t); const s = pl.s; const b = board(); const e = b.byId[sid];
  const rows = pl.exs.map((x) => `<div class="row lv-${x.lvl}">${still(x.pic)}<div><b>${x.tag ? `<u class="tg">${x.tag}</u> ` : ''}${esc(x.name)}</b><span class="lvb">${LV[x.lvl][0]}${x.fin ? ' · ☠ FINISHER' : ''}</span></div><em>${doseTxt(x)}</em></div>`).join('');
  $('#sheet').className = 'sheet ' + s.cls;
  $('#sheet').innerHTML = `<div class="sh"><button class="ib close" data-act="close" aria-label="Fermer">${IC.x}</button>
      <span class="shn">${order(t).indexOf(s.id) + 1}</span>${anim(s.pic, 'hero')}<h1>${esc(s.name)}</h1>
      <div class="chips"><span>⏱ ${esc(s.dur)}</span><span>${pl.exs.length} exos</span>${pl.w <= 2 ? '<span>S1–2 : −1 série</span>' : ''}${b.info[sid] && !e ? `<span class="warn">${esc(statusTxt(b.info[sid]))}</span>` : ''}${pl.cu && pl.cu.sets > 0 ? `<span class="warn">Rattrapage +${pl.cu.sets} série${pl.cu.sets > 1 ? 's' : ''}</span>` : ''}</div></div>
    <div class="shb">${rows}
      ${e ? `<div class="donebox"><span>✓ Faite ${esc(dWhen(e.date))}</span><button data-act="undone" data-id="${esc(e.id)}">Annuler</button></div>`
          : `<button class="cta ${s.cls}" data-act="go" data-sid="${s.id}">${IC.play}<span>GO</span></button>
             <div class="already"><span>Déjà faite ?</span>${b.W.days.filter((d) => d <= t).map((d) => `<button data-act="mark" data-sid="${s.id}" data-d="${d}">${d === t ? 'Auj.' : dayName(d) + ' ' + (+d.slice(8))}</button>`).join('')}</div>`}</div>`;
  openSheet();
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
function renderWeight() {
  const p = P(); const t = todayISO(); const lw = lastWeight();
  if (wDraft == null) wDraft = S.weights[t] ? S.weights[t].kg : (lw ? lw.kg : (p ? p.startKg : 100));
  const a7 = avg7(t); let verdict = '';
  if (p && p.mode !== 'muscle' && a7 != null && weekNo() > 1) { const d = a7 - planKg(t); verdict = Math.abs(d) <= 1 ? '✓ Dans le plan' : (d > 1 ? '⚠ Au-dessus du plan : riz 50 g ou +2 000 pas' : '⚡ Plus vite que le plan : +1 banane'); }
  $('#tab-weight').innerHTML = `<div class="bh"><h1>TON POIDS</h1></div>
    <div class="wcard"><button class="stp" data-act="w-" aria-label="Moins">−</button><div class="wv"><b>${fr(wDraft)}</b><small>kg</small></div><button class="stp" data-act="w+" aria-label="Plus">+</button></div>
    <button class="cta" data-act="save-w">${S.weights[t] ? 'MODIFIER' : 'ENREGISTRER'} · ${esc(dShort(t))}</button>
    <div class="kpis"><div><b>${p && lw ? fr(p.mode === 'muscle' ? lw.kg - p.startKg : p.startKg - lw.kg) : '—'}</b><span>${p && p.mode === 'muscle' ? 'kg depuis le départ' : 'kg perdus'}</span></div><div><b>${a7 != null ? fr(a7) : '—'}</b><span>moy. 7 jours</span></div><div><b>${p ? kgTxt(p.goalKg) : '—'}</b><span>objectif</span></div></div>
    ${verdict ? `<p class="verdict">${esc(verdict)}</p>` : ''}${p ? chart() : ''}
    ${waistCard()}
    <div class="wl-list">${weights().slice(-6).reverse().map((w) => `<div><b>${fr(w.kg)}</b><span>${esc(dWhen(w.d))}</span><button data-act="del-w" data-d="${w.d}" aria-label="Supprimer">${IC.x}</button></div>`).join('')}</div>`;
}

/* ===== La séance : tout est visible d'un coup, aucun chrono ni son automatique (tu gères tes chronos) ===== */
const Player = { on: false, pl: null };
let endedView = false;
function fmtRest(n) { return n >= 60 ? Math.floor(n / 60) + ' min' + (n % 60 ? ' ' + String(n % 60).padStart(2, '0') : '') : n + ' s'; }
function startPlayer(sid, fresh) {
  const t = todayISO();
  if (fresh || !S.active || S.active.date !== t || S.active.sid !== sid) S.active = { v3: true, id: 'l-' + t + '-' + uid(), sid, date: t, startedAt: Date.now(), kg: {}, reps: {}, ok: {} };
  Player.on = true; Player.pl = plan(sid, t); endedView = false; $('#toast').hidden = true;
  const A = S.active; Player.pl.exs.forEach((e) => { if (e.kg && A.kg[e.id] == null) { const sg = suggestKg(e); A.kg[e.id] = sg.kg != null ? sg.kg : 0; } });
  saveLocal(); summary(); closeSheet();
  $('#player').hidden = false; document.body.classList.add('locked'); drawPlayer(); $('#player').scrollTop = 0;
}
function okCount(e, A) { return (A.ok[e.id] || []).filter(Boolean).length; }
const BW = ['pushup', 'row'];
function xDetail(e) {
  if (e.mode === 'totale') return e.part === 1 ? `Corde ${e.work} s, puis abdos ${e.alt} s, sans pause` : `Sprint ${e.work} s, marche ${e.alt} s` + ((e.spec || []).length ? ' · ' + e.spec.join(' · ') : '');
  if (e.mode === 'circuit') return e.stations.map((x) => x.name + ' ' + (x.sec ? x.sec + ' s' : x.reps)).join(' · ');
  if (e.mode === 'steady') return (e.spec || []).join(' · ');
  if (e.mode === 'hold') return 'Tiens au max';
  return '';
}
function exCard(e, A) {
  const lv = LV[e.lvl] || LV.moyen; const ok = A.ok[e.id] || []; const reps = A.reps[e.id] || [];
  const unit = (e.mode === 'circuit' || e.mode === 'totale') ? 'Tour' : 'Série'; const useReps = e.mode === 'reps' && e.hi;
  let rows = '';
  for (let i = 0; i < e.sets; i++) {
    const on = !!ok[i]; const d = `data-x="${esc(e.id)}" data-i="${i}"`;
    if (useReps) { const r = reps[i] != null ? reps[i] : e.hi;
      rows += `<div class="xr${on ? ' ok' : ''}"><button class="xk" data-act="s-tog" ${d} aria-label="${unit} ${i + 1}">${on ? '✓' : i + 1}</button><span>${unit} ${i + 1}</span>
        <div class="xp"><button data-act="s-r" data-d="-1" ${d} aria-label="Moins de reps">−</button><b>${r}</b><button data-act="s-r" data-d="1" ${d} aria-label="Plus de reps">+</button><small>reps</small></div></div>`;
    } else rows += `<button class="xchip${on ? ' ok' : ''}" data-act="s-tog" ${d} aria-label="${unit} ${i + 1}">${on ? '✓' : i + 1}</button>`;
  }
  let kg = '';
  if (e.kg) { const k = A.kg[e.id]; const sg = suggestKg(e);
    kg = `<div class="xkg"><button class="stp" data-act="kg-" data-x="${esc(e.id)}" aria-label="Moins lourd">−</button><div><b>${k ? kgTxt(k) : (BW.includes(e.pic) ? 'PDC' : '? kg')}</b><small>${k ? 'kg' : (BW.includes(e.pic) ? 'poids du corps' : 'choisis ta charge')}</small></div><button class="stp" data-act="kg+" data-x="${esc(e.id)}" aria-label="Plus lourd">+</button></div>
      ${sg.last != null ? `<p class="xh2">${sg.up ? `▲ +${kgTxt(sg.up)} kg : tu avais fini toutes les séries en haut` : `Dernière fois : ${kgTxt(sg.last)} kg${e.hi ? ' · vise ' + e.hi + ' reps partout pour monter' : ''}`}</p>` : (e.hi ? `<p class="xh2">Vise ${e.hi} reps partout, puis la charge monte.</p>` : '')}`; }
  if (!e.kg && e.mode === 'reps' && e.hi) { const l = S.loads[e.id];
    kg = l && l.reps && l.reps.length ? `<p class="xh2">${PL.isFull(e, l) ? '▲ Palier atteint : passe à la variante plus dure' : 'Dernière fois : ' + l.reps.join(' · ') + ' · vise ' + e.hi + ' partout'}</p>` : `<p class="xh2">Vise ${e.hi} reps partout, puis la variante plus dure.</p>`; }
  const det = xDetail(e);
  return `<article class="xc lv-${e.lvl}${okCount(e, A) >= e.sets ? ' fin' : ''}"><div class="xhd">${anim(e.pic)}<div><b>${e.tag ? `<u class="tg">${e.tag}</u> ` : ''}${esc(e.name)}</b><em>${doseTxt(e)}${e.per ? ' ' + esc(e.per) : ''}</em>
      <span class="lvb">${lv[0]}${e.fin ? ' · ☠ FINISHER' : ''}${e.lastMax ? ' · 🔥 dernière à fond' : ''}</span></div></div>
    ${det ? `<p class="xdet">${esc(det)}</p>` : ''}${e.cue ? `<p class="cue">${esc(e.cue)}</p>` : ''}
    ${e.rest ? `<p class="xrest">Repos ${fmtRest(e.rest)} entre les séries</p>` : ''}${kg}<div class="${useReps ? 'xrows' : 'xchips'}">${rows}</div></article>`;
}
function cardsHtml(pl, A) {
  const duo = !!S.prefs.duo; let out = ''; let i = 0; const ex = pl.exs;
  while (i < ex.length) {
    const g = ex[i].grp;
    if (!g) { out += exCard(ex[i], A); i++; continue; }
    let j = i; while (j < ex.length && ex[j].grp === g) j++;
    const grp = ex.slice(i, j); const rest = Math.max(...grp.map((e) => e.rest || 0));
    const tags = grp.map((e) => e.tag);
    out += `<section class="ss"><div class="ssh"><b>SUPERSET ${g}</b><span>${grp.length > 1 ? tags.join(' puis ') + ', sans pause' : 'une seule'}${rest ? ' · repos ' + fmtRest(rest) + ' après le tour' : ''}</span></div>
      ${duo && grp.length > 1 ? `<p class="ssd">À deux : toi ${tags[0]}, ton ami ${tags[1]}. Vous échangez à chaque série, comme ça personne n’attend.</p>` : ''}
      ${grp.map((e) => exCard(e, A)).join('')}</section>`;
    i = j;
  }
  return out;
}
function drawPlayer() {
  const A = S.active; const pl = Player.pl; const s = pl.s; const sc = $('#player').scrollTop;
  const total = pl.exs.reduce((n, e) => n + e.sets, 0); const done = pl.exs.reduce((n, e) => n + okCount(e, A), 0);
  const nx = pl.exs.find((e) => okCount(e, A) < e.sets);
  $('#player').className = 'player xp3 ' + s.cls;
  $('#player').innerHTML = `<div class="xtop"><button class="ib" data-act="p-quit" aria-label="Quitter">${IC.x}</button><div><b>${esc(s.name)}</b><span>${done}/${total} séries</span></div></div>
    <div class="xbar"><i style="width:${total ? Math.round(100 * done / total) : 0}%"></i></div>
    ${pl.cu && (pl.cu.sets || pl.cu.pct) ? `<div class="xcu">${pl.cu.soft ? 'Reprise douce : −1 série, tu reviens de loin.' : `Rattrapage : +${pl.cu.sets} série${pl.cu.sets > 1 ? 's' : ''} (${pl.cu.missed} jour${pl.cu.missed > 1 ? 's' : ''} sans séance)`}</div>` : ''}
    <ol class="xsum">${pl.exs.map((e) => `<li><b>${e.tag ? `<u class="tg">${e.tag}</u> ` : ''}${esc(e.name)}</b> <span>${doseTxt(e)}</span></li>`).join('')}</ol>
    <button class="duo${S.prefs.duo ? ' on' : ''}" data-act="duo">👥 On s’entraîne à 2 ${S.prefs.duo ? '✓' : ''}</button>
    <div class="xwarm"><b>Échauffement</b><span>${s.warm.min} min · ${esc((s.warm.spec || []).join(' · '))}</span></div>
    ${cardsHtml(pl, A)}
    <div class="xfoot">${nx ? `<div class="xnext">${still(nx.pic)}<div><small>PROCHAIN</small><b>${esc(nx.name)}</b><span>${doseTxt(nx)}${nx.kg && A.kg[nx.id] ? ' · ' + kgTxt(A.kg[nx.id]) + ' kg' : ''}</span></div></div>` : '<div class="xnext all"><b>Tout est coché ✓</b></div>'}
      <button class="cta done" data-act="p-finish">TERMINER LA SÉANCE</button></div>`;
  $('#player').scrollTop = sc;
}
function finish() {
  const A = S.active; const pl = Player.pl; const t = Date.now(); const recs = [];
  for (const e of pl.exs) {
    const ok = A.ok[e.id] || []; const kgv = A.kg[e.id];
    const track = e.kg || (e.mode === 'reps' && e.hi);
    if (!track || !ok.some(Boolean) || (e.kg && (!Number.isFinite(kgv) || kgv < 0))) continue;
    const done = []; for (let i = 0; i < e.sets; i++) if (ok[i]) done.push((A.reps[e.id] || [])[i] != null ? A.reps[e.id][i] : (e.hi || 0));
    if (!e.kg) {   // poids du corps : on garde les répétitions, record = meilleure série
      const mx = Math.max(...done); const pb = S.best[e.id] && S.best[e.id].reps;
      if (pb != null && mx > pb) recs.push(e.name + ' ' + mx + ' reps'); if (pb == null || mx > pb) S.best[e.id] = { reps: mx, at: t };
      S.loads[e.id] = { kg: 0, reps: done, hi: e.hi, at: t }; continue;
    }
    const prevBest = (S.best[e.id] && S.best[e.id].kg) || (S.loads[e.id] && S.loads[e.id].kg) || null;
    if (kgv > 0 && prevBest != null && kgv > prevBest) recs.push(e.name + ' ' + kgTxt(kgv) + ' kg');
    if (kgv > 0 && (prevBest == null || kgv > prevBest)) S.best[e.id] = { kg: kgv, at: t };
    S.loads[e.id] = { kg: kgv, reps: done, hi: e.hi || null, at: t };
  }
  const sets = pl.exs.reduce((n, e) => n + okCount(e, A), 0); const of = pl.exs.reduce((n, e) => n + e.sets, 0);
  const mins = Math.max(1, Math.round((t - A.startedAt) / 60000));
  S.log[A.id] = { id: A.id, date: A.date, sid: A.sid, done: true, sets, of, kg: A.kg, min: mins, at: t };
  S.active = null; changed(true);
  const b = board();
  endedView = true;
  $('#player').className = 'player ' + pl.s.cls + ' ended';
  $('#player').innerHTML = `<div class="endv"><div class="burst">✓</div><h1>SÉANCE FAITE</h1>
    <div class="kpis"><div><b>${mins}</b><span>min</span></div><div><b>${sets}</b><span>séries</span></div><div><b>${recs.length}</b><span>record${recs.length > 1 ? 's' : ''}</span></div></div>
    ${recs.length ? `<div class="recs">${recs.map((r) => `<span>🏆 ${esc(r)}</span>`).join('')}</div>` : ''}
    <p class="coach">${esc(coachLine())}</p>
    ${b.need === 0 ? `<div class="bravo"><b>${b.count}/${b.target} ✓</b><span>Semaine validée. Le bonus est facultatif.</span></div>` : `<div class="restbox"><b>${b.count}/${b.target} cette semaine</b><span>${esc(weekMsg(b))}</span></div>`}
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
    case 'preview': previewSheet(b.dataset.sid); break;
    case 'close': closeSheet(); render(); break;
    case 'go': {
      if (board().today.length && !confirm('Tu as déjà fait une séance aujourd’hui. On en fait une deuxième ?')) return;
      startPlayer(b.dataset.sid, true); break;
    }
    case 'resume': startPlayer(A.sid, false); break;
    case 'mark': { const d = b.dataset.d; const id = 'm-' + d + '-' + uid(); S.log[id] = { id, date: d, sid: b.dataset.sid, done: true, manual: true, at: Date.now() }; delete S.skip[d];
      closeSheet(); changed(true); toast('✓ ' + sess(b.dataset.sid).name + ' barrée'); break; }
    case 'undone': { const e = Object.values(S.log).find((x) => x.id === b.dataset.id); if (e) { e.del = true; e.at = Date.now(); } closeSheet(); changed(true); break; }
    case 'profile': profileSheet(); break;
    case 'share': share(); break;
    case 'w-': wDraft = Math.round((wDraft - 0.1) * 10) / 10; renderWeight(); break;
    case 'w+': wDraft = Math.round((wDraft + 0.1) * 10) / 10; renderWeight(); break;
    case 'save-w': { const t = todayISO(); if (!(wDraft > 40 && wDraft < 300)) return; S.weights[t] = { kg: wDraft, at: Date.now() }; S.dirtyW[t] = 1; changed(false); toast('Pesée enregistrée'); break; }
    case 'del-w': { const d = b.dataset.d; if (!confirm('Supprimer la pesée ' + dWhen(d) + ' ?')) return; delete S.weights[d]; S.dirtyW[d] = 1; wDraft = null; changed(false); break; }
    case 'go-agenda': location.href = 'index.html'; break;
    /* courbatures, refus, fatigue */
    case 'sore-open': soreSheet(); break;
    case 'sore-z': { const z = b.dataset.z; const t = todayISO(); if (S.sore[z] && PL.diffDays(S.sore[z], t) < PL.SORE_DAYS) delete S.sore[z]; else S.sore[z] = t; saveLocal(); soreSheet(); break; }
    case 'sore-clear': S.sore = {}; saveLocal(); closeSheet(); changed(false); break;
    case 'sore-ok': closeSheet(); changed(false); break;
    case 'refuse': { const t = todayISO(); const bd = board(); if (!bd.next) break; const ids = S.refused && S.refused.d === t ? S.refused.ids.slice() : []; ids.push(bd.next); S.refused = { d: t, ids }; changed(false); break; }
    case 'day': daySheet(b.dataset.d); break;
    case 'day-mark': { const d = b.dataset.d; const id = 'm-' + d + '-' + uid(); S.log[id] = { id, date: d, sid: b.dataset.sid, done: true, manual: true, at: Date.now() };
      delete S.skip[d]; changed(true); toast('✓ ' + sess(b.dataset.sid).name + ' barrée'); const u = unknownDays(board(), todayISO()); if (u.length) daySheet(u[0]); else closeSheet(); break; }
    case 'day-undo': { const e = S.log[b.dataset.id]; if (e) { e.del = true; e.at = Date.now(); } changed(true); daySheet(b.dataset.d); break; }
    case 'day-skip': { const d = b.dataset.d; if (S.skip[d]) delete S.skip[d]; else S.skip[d] = true; changed(false); const u = unknownDays(board(), todayISO()); if (S.skip[d] && u.length) daySheet(u[0]); else closeSheet(); break; }
    case 'skip': { const t = todayISO(); S.skip[t] = true; changed(false); toast('Noté : on rattrape plus tard dans la semaine.'); break; }
    case 'unskip': { delete S.skip[todayISO()]; changed(false); break; }
    case 'duo': S.prefs.duo = !S.prefs.duo; saveLocal(); drawPlayer(); break;
    case 'maxes': maxDraft = null; maxSheet(); break;
    case 'mx-': case 'mx+': { const k = b.dataset.k; maxDraft[k] = Math.max(0, Math.min(200, maxDraft[k] + (a === 'mx+' ? 1 : -1))); maxSheet(); break; }
    case 'mx-save': { const t = todayISO(); const m = S.maxes; const hist = (m.hist || []).filter((h) => h.d !== t); hist.push({ d: t, pl: maxDraft.pl, pu: maxDraft.pu });
      S.maxes = { pl: maxDraft.pl, pu: maxDraft.pu, at: Date.now(), hist }; maxDraft = null; closeSheet(); changed(false); toast('Chiffres enregistrés'); break; }
    case 'tired': { const t = todayISO(); S.tired = S.tired === t ? '' : t; changed(false); break; }
    /* nutrition, taille */
    case 'prot': { const t = todayISO(); const d = Object.assign({ prot: 0, cre: false }, S.day[t]); d.prot = Math.max(0, d.prot + (+b.dataset.g)); S.day[t] = d; saveLocal(); renderFood(); break; }
    case 'cre': { const t = todayISO(); const d = Object.assign({ prot: 0, cre: false }, S.day[t]); d.cre = !d.cre; S.day[t] = d; saveLocal(); renderFood(); break; }
    case 'kcal-': case 'kcal+': S.prefs.kcal = Math.min(2800, Math.max(1500, (S.prefs.kcal || nutrition().target) + (a === 'kcal+' ? 50 : -50))); saveLocal(); renderFood(); break;
    case 'wa-': waistDraft = Math.round((waistDraft - 0.5) * 10) / 10; renderWeight(); break;
    case 'wa+': waistDraft = Math.round((waistDraft + 0.5) * 10) / 10; renderWeight(); break;
    case 'save-wa': { const t = todayISO(); if (!(waistDraft > 40 && waistDraft < 250)) return; S.waist[t] = waistDraft; saveLocal(); renderWeight(); toast('Tour de taille enregistré'); break; }
    /* séance */
    case 's-tog': { const id = b.dataset.x; const i = +b.dataset.i; const ok = A.ok[id] = A.ok[id] || []; ok[i] = !ok[i]; const ex = Player.pl.exs.find((e) => e.id === id);
      if (ok[i] && ex && ex.hi) { A.reps[id] = A.reps[id] || []; if (A.reps[id][i] == null) A.reps[id][i] = ex.hi; } saveLocal(); drawPlayer(); break; }
    case 's-r': { const id = b.dataset.x; const i = +b.dataset.i; const ex = Player.pl.exs.find((e) => e.id === id); const r = A.reps[id] = A.reps[id] || [];
      r[i] = Math.max(0, Math.min(99, (r[i] != null ? r[i] : (ex.hi || 0)) + (+b.dataset.d))); saveLocal(); drawPlayer(); break; }
    case 'kg-': case 'kg+': { const e = Player.pl.exs.find((x) => x.id === b.dataset.x); const st = e.step || 2.5; A.kg[e.id] = Math.max(0, Math.round(((A.kg[e.id] || 0) + (a === 'kg+' ? st : -st)) * 10) / 10); saveLocal(); drawPlayer(); break; }
    case 'p-finish': { const n = Player.pl.exs.reduce((m, e) => m + okCount(e, A), 0); if (!n && !confirm('Aucune série cochée. Terminer quand même ?')) return; finish(); break; }
    case 'p-quit': if (endedView || confirm('Quitter ? Ta séance reste en cours, tu la reprends quand tu veux.')) closePlayer(); break;
    case 'p-close': closePlayer(); break;
    default: break;
  }
});
document.addEventListener('submit', (ev) => { const f = ev.target.closest('[data-form="profile"]'); if (!f) return; ev.preventDefault(); saveProfile(f); });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (Player.on && !endedView) { drawPlayer(); } else if (!Player.on) { render(); if (Acc.on) pull(); }
});
window.addEventListener('online', () => { if (Acc.on) pull(); });

/* ===== Démarrage ===== */
if (!S.profile && !AMI) { const c = agendaConf(); if (c) S.profile = defaultProfile(c.prenom); }
if (S.active && S.active.date !== todayISO()) {   // séance d'un autre jour jamais terminée : comptée si des séries ont été faites
  const A = S.active; const done = Object.values(A.ok || {}).reduce((n, a) => n + a.filter(Boolean).length, 0);
  if (done) S.log[A.id] = { id: A.id, date: A.date, sid: A.sid, done: true, sets: done, kg: A.kg, at: Date.now() };
  S.active = null; saveLocal();
}
render(); summary();
if (!S.profile) profileSheet();
connect().then(() => { summary(); if (!Player.on) render(); });
window.__SP = { get S() { return S; }, Acc, board, weekMsg, daySheet, plan, suggestKg, nutrition, planKg, pull, push, render, Player, startPlayer, drawPlayer, finish };
})();
