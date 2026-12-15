/* Mon Programme — StayClean Agenda. Version 6 (05/12/2026), refaite de A à Z à la demande de Mohamed.
   - Semaine : lundi → samedi, dimanche repos. 5 séances obligatoires + une 6e le samedi. Moteur : sport/semaine.js.
     Un jour passé non signalé est compté fait et figé ; « Pas fait » renvoie la séance au samedi ; « Changer » échange deux jours.
   - Séance sur un seul écran, en deux salles : ① poids du corps (supersets), ② machines et tapis. Aucun minuteur, aucun « Démarrer ».
     Perfs notées d'une touche par série, seulement sur les exercices ⭐ ; l'objectif du jour se calcule sur la dernière séance.
   - Niveaux de 12 semaines (test en semaine 12), semaines 4 et 8 allégées, course en course/marche puis en continu.
   - Depuis l'agenda : même compte (cal_items : pesées partagées avec Mes Calories, programme dans settings/sport).
   - Lien ami « sport.html?ami=Prénom » : tout reste sur SON téléphone.
   Contenu des séances : sport/data.js (généré par sport/sources/gen_sport.py depuis program6.py).
   v7 (12/12/2026) :
   - Progrès (refait en v7.1, le 12/12 au soir) : trois vues. Photos = une ligne de photos datées, du départ à l'objectif, une par mois
     (photos privées, sport/photos.js) ; Poids = une pesée tous les 10 jours, chacune s'ouvre ; Perfs = courbes, feuille de route, bilans.
     Plus d'objectif en kilos ni de tour de taille.
   - Deux séances le même jour : séance du programme « en plus » (entrée extra: true) ou sport plaisir (S.fun) ; rien ne s'efface.
   - Surcharge progressive sur TOUS les exercices de force : ✓ = fait comme prévu → l'objectif monte ; « À battre aujourd'hui ».
   - Coach : adaptations immédiates (allégée, courte, reportée, autre séance) et IA en texte libre avec la clé de l'agenda.
   - Compte : lignes en plus « sport-x », « sport-h-… » (historique complet) et « spph-… » (photos, en morceaux), toutes privées. */
'use strict';
(function () {
const D = window.SP_DATA || {}; const WK = window.SPWeek; const PH = window.SPPhotos;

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
function emptyState() { return { v: 2, uid: null, profile: null, profileAt: 0, log: {}, loads: {}, best: {}, weights: {}, dirtyW: {}, dirtyDoc: false, active: null, prefs: {}, sore: {}, refused: { d: '', ids: [] }, tired: '', skip: {}, maxes: {}, day: {}, waist: {}, ck: {}, level: null, hist: {}, fun: {}, steps: {}, refs: {}, mod: {}, cust: {}, phUp: {}, phDel: {}, rowAt: {}, rowHash: {} }; }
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
['fun', 'steps', 'refs', 'mod', 'phUp', 'phDel', 'rowAt', 'rowHash'].forEach((k) => { if (!S[k] || typeof S[k] !== 'object') S[k] = {}; });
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
const Acc = { sb: null, uid: null, on: false, state: AMI ? 'ami' : 'local', pulling: null, pushing: false, again: false, xReady: false };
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
  out.ck = mergeMap(out.ck, b.ck); out.hist = mergeHist(out.hist, b.hist); if (b.maxes && (b.maxes.at || 0) > ((out.maxes || {}).at || 0)) out.maxes = b.maxes; if (b.level && (b.level.at || 0) > ((out.level || {}).at || 0)) out.level = b.level;
  return out;
}
function docOf(s) { return { v: 4, profile: s.profile, profileAt: s.profileAt, log: s.log, loads: s.loads, best: s.best, ck: s.ck, maxes: s.maxes, level: s.level, hist: s.hist || {} }; }
/* ----- v7 : ce qui ne tient pas dans la ligne « sport » du compte (une ligne fait moins de 100 Ko) ----- */
/* Historique des perfs : on réunit les séances des deux côtés, sans jamais en perdre. */
function mergeHist(a, b) {
  const o = Object.assign({}, a);
  for (const [k, v] of Object.entries(b || {})) {
    if (!v || !Array.isArray(v.list)) continue; const mine = o[k] && Array.isArray(o[k].list) ? o[k] : null;
    if (!mine) { o[k] = v; continue; }
    const newer = (v.at || 0) > (mine.at || 0) || ((v.at || 0) === (mine.at || 0) && JSON.stringify(v) > JSON.stringify(mine)) ? v : mine; const older = newer === v ? mine : v;
    const by = {}; older.list.forEach((x) => { by[x.d] = x; }); newer.list.forEach((x) => { by[x.d] = x; });
    o[k] = { list: Object.keys(by).sort().map((d) => by[d]), at: Math.max(v.at || 0, mine.at || 0) };
  }
  return o;
}
/* La ligne « sport » ne garde que les 12 dernières séances par exercice ; tout l'historique part dans « sport-h-… ». */
function trimDoc(doc) { const h = {}; Object.keys(doc.hist || {}).forEach((k) => { const v = doc.hist[k]; h[k] = v && Array.isArray(v.list) ? { list: v.list.slice(-12), at: v.at || 0 } : v; }); return Object.assign({}, doc, { hist: h }); }
/* Lignes en plus (même table privée, kind « settings ») :
   « sport-x » : photos datées (steps), images objectif (refs), sports plaisir, réglages du coach · « sport-h-2026b » : tout l'historique des perfs, par semestre. */
const semOf = (d) => d.slice(0, 4) + (+d.slice(5, 7) <= 6 ? 'a' : 'b');
function xDocs() {
  const o = { 'sport-x': { v: 1, steps: S.steps, refs: S.refs, fun: S.fun, mod: S.mod, cust: S.cust || {} } };
  Object.keys(S.hist || {}).forEach((k) => histOf(k).forEach((x) => { const id = 'sport-h-' + semOf(x.d); const doc = o[id] || (o[id] = { v: 1, ex: {} }); (doc.ex[k] || (doc.ex[k] = { list: [], at: S.hist[k].at || 0 })).list.push(x); }));
  return o;
}
function xMerge(id, data) {
  if (!data || typeof data !== 'object') return;
  if (id === 'sport-x') {
    S.steps = mergeMap(S.steps, data.steps); S.fun = mergeMap(S.fun, data.fun); S.mod = mergeMap(S.mod, data.mod); S.cust = mergeMap(S.cust || {}, data.cust);
    if (data.refs && (data.refs.at || 0) > ((S.refs || {}).at || 0)) S.refs = data.refs;
    migrateRefs();   // une image restée dans l'ancienne case « Départ » (autre appareil) devient une photo datée
  } else if (id.indexOf('sport-h-') === 0 && data.ex) S.hist = mergeHist(S.hist, data.ex);
}
const hashOf = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return s.length + ':' + h; };
/* On ne relit que les lignes qui ont changé sur le serveur. Tant que cette lecture n'a pas réussi une fois, on n'écrit rien :
   un téléphone neuf ne peut donc jamais effacer ce qui est déjà dans le compte. */
async function pullX() {
  const idx = await Acc.sb.from('cal_items').select('id,updated_at,deleted').eq('user_id', Acc.uid).eq('kind', 'settings').like('id', 'sport-%');
  if (idx.error) throw idx.error; let ch = false;
  for (const r of idx.data || []) {
    if (r.deleted || (r.updated_at && S.rowAt[r.id] === r.updated_at)) continue;
    const g = await Acc.sb.from('cal_items').select('id,data,updated_at,deleted').eq('user_id', Acc.uid).eq('kind', 'settings').eq('id', r.id);
    if (g.error) throw g.error; const row = (g.data || []).find((x) => x.id === r.id); if (!row || row.deleted) continue;
    xMerge(row.id, row.data); if (row.updated_at) S.rowAt[row.id] = row.updated_at; ch = true;
  }
  Acc.xReady = true; return ch;
}
async function pushX() {
  const docs = xDocs();
  for (const id of Object.keys(docs)) {
    const js = JSON.stringify(docs[id]); const h = hashOf(js); if (S.rowHash[id] === h || js.length > 95000) continue;
    const r = await Acc.sb.from('cal_items').upsert({ user_id: Acc.uid, kind: 'settings', id, data: docs[id], deleted: false }, { onConflict: 'user_id,kind,id' });
    if (r.error) throw r.error; S.rowHash[id] = h; saveLocal();
  }
}
/* Photos : sauvegardées en morceaux de moins de 100 Ko dans SES lignes privées (« spph-<photo>-<n° du morceau> »).
   La table est protégée ligne par ligne : seul son compte peut les lire. Rien n'est jamais mis dans le site. */
const CH = 90000; let phBusy = false; const phWait = {};
async function phUpload(id) {
  const data = await PH.get(id); if (!data) return; const parts = PH.chunks(data, CH);
  for (let k = 0; k < parts.length; k++) {
    const r = await Acc.sb.from('cal_items').upsert({ user_id: Acc.uid, kind: 'settings', id: 'spph-' + id + '-' + k, data: { k, n: parts.length, d: parts[k] }, deleted: false }, { onConflict: 'user_id,kind,id' });
    if (r.error) throw r.error;
  }
}
async function phDownload(id) {
  const r = await Acc.sb.from('cal_items').select('id,data,deleted').eq('user_id', Acc.uid).eq('kind', 'settings').like('id', 'spph-' + id + '-%');
  if (r.error || !r.data) return null; const rows = r.data.filter((x) => !x.deleted && x.data && typeof x.data.d === 'string').sort((a, b) => a.data.k - b.data.k);
  if (!rows.length || rows.length !== rows[0].data.n) return null;
  const data = rows.map((x) => x.data.d).join(''); if (data.indexOf('data:image/') !== 0) return null; await PH.put(id, data); return data;
}
async function phRemoteDel(id) {
  const r = await Acc.sb.from('cal_items').select('id,deleted').eq('user_id', Acc.uid).eq('kind', 'settings').like('id', 'spph-' + id + '-%'); if (r.error) throw r.error;
  for (const x of r.data || []) { if (x.deleted) continue; const u = await Acc.sb.from('cal_items').upsert({ user_id: Acc.uid, kind: 'settings', id: x.id, data: {}, deleted: true }, { onConflict: 'user_id,kind,id' }); if (u.error) throw u.error; }
}
async function phFlush() {   // envoie les photos en attente, efface du compte celles qu'il a supprimées
  if (!Acc.on || !Acc.sb || phBusy) return; phBusy = true; let did = false;
  try {
    for (const id of Object.keys(S.phDel)) { await phRemoteDel(id); delete S.phDel[id]; saveLocal(); did = true; }
    for (const id of Object.keys(S.phUp)) { await phUpload(id); delete S.phUp[id]; saveLocal(); did = true; }
  } catch (e) { /* on réessaiera plus tard : la photo est dans le téléphone, rien n'est perdu */ }
  finally { phBusy = false; if (did && tab === 'weight' && !Player.on && $('#sheet').hidden) renderWeight(); }
}
function phDrop(id) { if (!id) return; PH.del(id); if (S.phUp[id]) delete S.phUp[id]; else if (!AMI && agendaConf()) S.phDel[id] = 1; }   // supprimée partout
function phUrl(id) {   // l'image : depuis le téléphone, sinon depuis son compte (photo prise sur un autre appareil)
  return PH.get(id).then((v) => { if (v || !Acc.on || !Acc.sb) return v; if (!phWait[id]) phWait[id] = phDownload(id).catch(() => null).then((x) => { delete phWait[id]; return x; }); return phWait[id]; });
}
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
      if (!rn || JSON.stringify(trimDoc(m)) !== JSON.stringify(trimDoc(rn))) S.dirtyDoc = true;
      Object.assign(S, m); settle();
      Acc.state = 'sync'; saveLocal(); if (!Player.on) render();
      try { if (await pullX()) { settle(); saveLocal(); if (!Player.on && $('#sheet').hidden) render(); } } catch (e) { if (netErr(e)) Acc.state = 'offline'; }   // lignes v7 : ne bloquent jamais le reste
      await push(); phFlush();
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
      const r = await Acc.sb.from('cal_items').upsert({ user_id: Acc.uid, kind: 'settings', id: 'sport', data: trimDoc(docOf(S)), deleted: false }, { onConflict: 'user_id,kind,id' });
      if (r.error) throw r.error;
      S.dirtyDoc = false; saveLocal();
    }
    if (Acc.xReady) await pushX();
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
const VER = 17;
function weekNo(date) { const p = P(); if (!p) return 1; return Math.max(1, Math.floor(diffDays(WK.monday(p.startDate), date || todayISO()) / 7) + 1); }
function isRamadan(date) { const d = date || todayISO(); return !!D.ramadan && d >= D.ramadan[0] && d <= D.ramadan[1]; }
function sess(id) { return D.sessions.find((s) => s.id === id); }
function sname(id) { const s = sess(id); return s ? s.emoji + ' ' + s.short : id; }
/* Autre sport fait à la place : [emoji, nom, séance qu'il remplace, explication] */
const ALT = { foot: ['⚽', 'Foot à 5', 'B', 'Compte comme ta séance du samedi'], basket: ['🏀', 'Basket', 'B', 'Compte comme ta séance du samedi'], autre: ['🏅', 'Autre sport', 'B', 'Compte comme ta 6e séance'] };
/* v7 · Sport plaisir fait EN PLUS de la séance : rangé à part (S.fun), il ne touche jamais au programme. */
const FUN = { foot: ['⚽', 'Foot à 5'], basket: ['🏀', 'Basket'], autre: ['🏅', 'Autre sport'] };
function funList() { return Object.values(S.fun).filter((f) => f && !f.del && f.date); }
function funOf(d) { return funList().filter((f) => f.date === d).sort((a, b) => (a.at || 0) - (b.at || 0)); }
function funName(f) { const x = FUN[f.k] || FUN.autre; return x[0] + ' ' + (f.name || x[1]); }
/* La séance qu'un sport fait « à la place » remplace : le samedi depuis la v8 ; avant le 14/12/2026, la séance HIIT (S4). */
function altSid(k, d) { const x = ALT[k] || ALT.autre; return k !== 'autre' && d < WK.V8 ? 'S4' : x[2]; }
function altTxt(k, d) { return k !== 'autre' && d < WK.V8 ? 'Compte comme ta séance Vitesse & HIIT' : (ALT[k] || ALT.autre)[3]; }
function altName(e) { const x = ALT[e.alt] || ALT.autre; return x[0] + ' ' + (e.name || x[1]); }
function altOf(d) { return doneLog().find((e) => e.date === d && e.alt && !e.extra) || null; }
function extrasOf(d) { return doneLog().filter((e) => e.date === d && e.extra); }
function funCount(from, to) { return funList().filter((f) => f.date >= from && f.date <= to).length + doneLog().filter((e) => e.alt && e.date >= from && e.date <= to).length; }
function doneLog() { return Object.values(S.log).filter((e) => e && e.done && !e.del).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.at || 0) - (b.at || 0))); }
function entries() { return doneLog().map((e) => ({ date: e.date, sids: (e.sids || [e.sid]).filter(sess), auto: !!e.auto, alt: e.alt || '', extra: !!e.extra })).filter((e) => e.sids.length); }
function startDay() { const p = P(); return p && /^\d{4}-\d{2}-\d{2}$/.test(p.startDate || '') ? p.startDate : todayISO(); }
/* Jours qu'il a corrigés lui-même (une séance devinée y a été retirée) : l'appli n'y devine plus rien. */
/* Exception (v7) : un jour où il n'y a qu'une séance « en plus », sans « pas fait » ni séance notée par lui, n'a pas été corrigé par lui.
   C'est la trace d'un appareil resté sur l'ancienne version, qui ne connaît pas les séances « en plus » : la séance du jour y est de nouveau comptée faite. */
function skipDays() {
  const o = {}; const extra = {}; const base = {}; doneLog().forEach((e) => { if (e.extra) extra[e.date] = 1; else if (!e.auto) base[e.date] = 1; });
  Object.values(S.log).forEach((e) => { if (e && e.auto && e.del && !(extra[e.date] && !base[e.date] && !(S.ck[e.date] && S.ck[e.date].st === 'miss'))) o[e.date] = 1; });
  return o;
}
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
  const live = doneLog(); const said = {}; live.forEach((e) => { if (!e.auto && !e.extra) said[e.date] = 1; });   // une séance « en plus » ne dit rien de la séance du jour
  live.forEach((e) => { if (e.auto && (said[e.date] || (S.ck[e.date] && S.ck[e.date].st === 'miss'))) { e.del = true; e.at = now; ch = true; } });
  /* « at: 1 » : une séance devinée perd toujours contre une vraie modification lors de la fusion entre appareils */
  WK.fill(wo()).forEach((e) => { const id = 'a-' + e.date; const old = S.log[id];   // un jour remis en « compté fait » doit l'emporter sur son ancienne suppression lors de la fusion
    S.log[id] = { id, date: e.date, sid: e.sids[0], sids: e.sids, done: true, auto: true, at: old && old.del ? (old.at || 0) + 1 : 1 }; ch = true; });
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
/* Niveaux : test en fin de cycle (niveau 1 : semaine 10, avant le ramadan ; ensuite 12 semaines, 16 si le cycle démarre pendant le ramadan) ;
   au moins 4 critères sur 5 → niveau suivant, sinon 3 semaines de plus. */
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
  S.level = v.pass >= 4 ? { n: Math.min(5, L.n + 1), start: WK.add(tw, 7), test: 12 + (isRamadan(WK.add(tw, 7)) ? 4 : 0), hist, at: Date.now() } : { n: L.n, start: L.start, test: L.test + 3, hist, at: Date.now() };
  S.dirtyDoc = true; saveLocal();
}

/* ===== Progression : « Dernière fois : X → objectif du jour : X + 1 » ===== */
const r1 = (x) => Math.round(x * 10) / 10;
const half = (x) => Math.round(x * 2) / 2;
function isDeload(date) { return lvlWeek(date) % 4 === 0 && !isTestWeek(date); }   // semaines 4 et 8 : allégées
function isLight(date) { return isDeload(date) || isTestWeek(date); }
function setsFor(n, date, damp) { if (isLight(date)) n = n >= 5 ? n - 2 : Math.max(2, n - 1); else if (isRamadan(date)) n = Math.max(2, n - 1); if (damp) n = Math.max(2, n - 1); return n; }   // ramadan : charges gardées, une série en moins
function fill(n, v) { return Array.from({ length: n }, () => v); }
function bump(arr, hi) { const a = arr.slice(); let j = -1; for (let i = 0; i < a.length; i++) if (a[i] < hi && (j < 0 || a[i] < a[j])) j = i; if (j >= 0) a[j] += 1; return a; }
function compact(a) { return a.every((x) => x === a[0]) ? a.length + ' × ' + a[0] : a.join(' · '); }
/* La dernière séance AVANT ce jour-là : rouvrir la séance du jour pour la corriger ne fait donc jamais monter l'objectif deux fois. */
function lastOf(id, date) {
  const h = histOf(id);
  if (h.length && date) { const b = h.filter((x) => x.d < date); if (b.length) { const x = b[b.length - 1]; return { kg: x.kg, reps: x.reps, full: x.f !== 0 }; } return null; }
  const L = S.loads[id]; return L && Array.isArray(L.reps) && L.reps.length && !(date && L.d && L.d >= date) ? L : null;
}
/* Paliers (tractions, dips) : 7 séries de 1 à 3, puis 5 séries de 3 à 5, puis 4 séries de 5 à 8. */
function stageOf(e, reps) {
  const st = e.stages; if (!st) return { n: e.sets, lo: e.lo, hi: e.hi, last: true };
  let k = 0; if (reps) while (k < st.length - 1 && Math.min.apply(null, reps) >= st[k][2]) k++;
  return { n: k === 0 ? e.sets : Math.min(e.sets, st[k][0]), lo: st[k][1], hi: st[k][2], last: k === st.length - 1 };
}
function goalOf(e, date, damp) {
  if (e.ref) {   // rappel : dosé d'après l'exercice principal, toujours facile
    const n = setsFor(e.sets, date, false); const L = lastOf(e.ref, date); const mx = e.mk ? S.maxes[e.mk] : null;
    const per = L ? Math.max(1, Math.round(Math.min.apply(null, L.reps) * e.pct)) : (mx > 0 ? Math.max(e.lo, Math.round(mx * e.pct0)) : e.lo);
    return { n, lo: per, hi: per, last: '', goal: n + ' × ' + per, nums: null, gkg: null };
  }
  const L = lastOf(e.id, date); const last = L ? L.reps : null; const st = stageOf(e, last); const n = setsFor(st.n, date, damp);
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
  const hb = histOf(e.id).filter((x) => x.d < date).slice(-3);   // 3 séances sans progrès : on change un levier, et on le dit
  if (hb.length === 3 && !damp && !isLight(date) && !isRamadan(date) && sc(hb[2]) <= sc(hb[0]) && sc(hb[1]) <= sc(hb[0])) {
    if (hb.some((x) => x.f === 0)) out.stuck = 'Même objectif depuis 3 séances : prends 30 s de repos en plus entre les séries.';
    else { const lo = Math.min.apply(null, b); out.nums = b.concat([lo]); out.n = n + 1; out.goal += ' + 1 série de ' + lo; out.stuck = '3 séances sans progrès : une série de plus aujourd’hui.'; }
  }
  return out;
}
/* Course. Coureur débutant et lourd : on alterne course et marche, et le fractionné se fait en côte (moins de chocs).
   Sortie longue : 3 km → 6 km (semaine 12) → 10 km (24) → 15 km (36) → 20 km (48) ; semaines 4 et 8 allégées ;
   jamais plus de 10 % (ou 0,5 km) au-dessus de la plus longue sortie notée dans les 30 derniers jours. */
const LONG1 = [3, 3, 3.5, 3, 4, 4.5, 5, 4, 5.5, 6, 6, 6];   // v7 : 6 km en semaine 10, la semaine du test
const RW1 = ['2 min de course, 1 min de marche', '2 min de course, 1 min de marche', '3 min de course, 1 min de marche', '3 min de course, 1 min de marche', '4 min de course, 1 min de marche', '5 min de course, 1 min de marche',
  '6 min de course, 1 min de marche', '6 min de course, 1 min de marche', '8 min de course, 1 min de marche', 'c’est ton test : 10 min de course, 1 min de marche, ou en continu si c’est facile', 'en continu si c’est facile, sinon 10 min de course, 1 min de marche', 'en continu'];
const INT1 = [[6, '1 min', '2 min'], [6, '1 min', '2 min'], [8, '1 min', '1 min 30'], [5, '1 min', '2 min'], [5, '2 min', '2 min'], [6, '2 min', '2 min'],
  [5, '3 min', '2 min'], [4, '2 min', '2 min'], [5, '3 min', '2 min'], [4, '4 min', '3 min'], [4, '4 min', '3 min'], [3, '4 min', '3 min']];
function longKm(w) {
  if (w <= 12) return LONG1[Math.max(1, w) - 1]; if (w >= 48) return 20;
  const L = Math.floor((w - 1) / 12); const a = [6, 10, 15][L - 1]; const b = [10, 15, 20][L - 1]; const k = (w - 1) % 12 + 1;
  if (k === 12) return b; const km = a + (b - a) * k / 11.5; return half(k % 4 === 0 ? km * 0.8 : km);
}
function longest30(date) { const from = addDays(date, -30); return doneLog().filter((e) => e.date >= from && e.date < date && +e.km > 0).reduce((m, e) => Math.max(m, +e.km), 0); }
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
/* Jambes collées à une autre séance de jambes ou à la course du samedi : une série en moins sur les jambes, tapis plus court.
   (Semaines d'avant le 14/12/2026 : jambes = S3, course = S4 et S5.) */
function dampFor(ids, date) {
  const W = weekOf(date); const old = WK.tplOf(W.monday) === WK.TPL7;
  const leg = old ? (x) => x === 'S3' : WK.isLeg; const run = old ? (x) => x === 'S4' || x === 'S5' : (x) => x === 'B';
  const i = WK.diff(W.monday, date); const near = [].concat(i > 0 ? W.layout[i - 1] : [], i < 6 ? W.layout[i + 1] : []).filter((x) => !ids.includes(x));
  if (ids.some(leg)) return near.some((x) => run(x) || leg(x)) ? 'legs' : false;
  if (!old && ids.some(WK.isUp)) return near.some(WK.isUp) ? 'upper' : false;   // v8.1 : deux séances du haut collées (rattrapage, échange)
  return false;
}
/* La séance d'un jour, avec les objectifs calculés. */
/* Séance courte (coach) : échauffement, les deux premiers supersets de la salle 1 (ou le circuit), un exercice lourd, la course, étirements. */
function shortBlocks(blocks) {
  let sup = 0; let heavy = 0;
  return blocks.map((b) => {
    if (b.t === 'warm' || b.t === 'stretch' || b.t === 'run') return b;
    if (b.t === 'circuit') return ++sup <= 2 ? b : null;
    if (b.t !== 'force') return null;
    if (b.sup) return b.z !== 2 && ++sup <= 2 ? b : null;
    return ++heavy <= 1 ? Object.assign({}, b, { ex: b.ex.slice(0, 1) }) : null;
  }).filter(Boolean);
}
/* ===== v8.2 · Une séance réglée à sa façon par le coach (ordre des exercices, exercices, séries), gardée pour toutes les fois suivantes.
   S.cust[sid] = { blocks: [{ title, z, ex: [{ id, sets }], rest }], at } ; blocks: null = séance d'origine. L'échauffement, le HIIT, les sauts,
   le tapis, la course et les étirements restent ceux du programme ; seuls les blocs d'exercices sont remplacés, toujours salle 1 puis salle 2. */
let exCat = null;
function catalog() {   // tous les exercices du programme, avec la salle où ils se font
  if (exCat) return exCat; exCat = {};
  D.sessions.forEach((s) => s.blocks.forEach((b) => { if (b.t === 'force') b.ex.forEach((e) => { if (!exCat[e.id] && !e.ref) exCat[e.id] = Object.assign({}, e, { z: b.z }); }); }));
  return exCat;
}
function custOf(id) {
  const c = (S.cust || {})[id]; if (!c || !Array.isArray(c.blocks) || !c.blocks.length) return null; const C = catalog(); const s = sess(id); let L = 0;
  const mk = (cb, i) => {
    const ex = cb.ex.filter((x) => C[x.id]).map((x) => Object.assign({}, C[x.id], { sets: Math.max(2, Math.min(8, +x.sets || C[x.id].sets)) })); if (!ex.length) return null;
    const b = { t: 'force', title: cb.title || ex.map((e) => e.name).join(' + '), sub: '', ex, z: cb.z === 2 ? 2 : 1, id: id + ':c' + i, cust: true };
    if (ex.length > 1) Object.assign(b, { sup: true, L: String.fromCharCode(65 + L++), rounds: Math.max.apply(null, ex.map((e) => e.sets)), rest: cb.rest || '60 s après les deux' });
    else ex[0].rest = cb.rest || ex[0].rest;
    return b;
  };
  const cb = c.blocks.map(mk).filter(Boolean); const z1 = cb.filter((b) => b.z === 1); const z2 = cb.filter((b) => b.z === 2);
  const out = []; let put1 = false; let put2 = false; const rest = s.blocks.filter((b) => b.t !== 'force');
  rest.forEach((b) => {
    if (!put1 && (b.z === 2 || !(b.t === 'warm' || b.t === 'note'))) { out.push.apply(out, z1); put1 = true; }
    if (!put2 && b.z === 2 && (b.t === 'note' || b.t === 'tapis' || b.t === 'run' || b.t === 'stretch')) { out.push.apply(out, z2); put2 = true; }
    out.push(b);
  });
  if (!put1) out.push.apply(out, z1); if (!put2) out.push.apply(out, z2);
  return out;
}
function plan(sids, date) {
  const ids = Array.isArray(sids) ? sids : String(sids).split(','); const d = date || todayISO(); const id = ids[0]; const s = sess(id);
  const test = isTestWeek(d); const light = isLight(d); const damp = dampFor(ids, d); const mod = modOf(d); const lite = mod === 'light'; let blocks = [];
  (custOf(id) || s.blocks).forEach((b0) => {
    const b = Object.assign({}, b0, { sid: id });
    if (b.t === 'force') { b.ex = b0.ex.map((e, i) => Object.assign({}, e, goalOf(e, d, (damp === 'legs' && !!e.leg) || (damp === 'upper' && !e.leg) || lite), { tag: b0.sup ? b0.L + (i + 1) : '' })); if (b.sup) b.n = Math.max.apply(null, b.ex.map((e) => e.n)); }
    if (b.t === 'run') b.goal = runGoal(b.run, id, d);
    if (b.t === 'circuit') b.n = Math.max(2, b.tours + (weekNo(d) >= 5 ? 1 : 0) - (light ? 1 : 0) - (lite ? 1 : 0));
    if (b.t === 'tapis') b.dose = tapisDose(b0, d, damp || lite);
    blocks.push(b);
  });
  if (mod === 'short') blocks = shortBlocks(blocks); else if (mod === 'out') blocks = blocks.filter((b) => b.t === 'warm' || b.t === 'run' || b.t === 'stretch');
  const tests = test ? ({ S1: ['pu', 'dips'], S2: ['pl'], S3: ['broad'], B: ['km'] }[id] || []) : [];
  return { ids: [id], s, blocks, test, light, deload: isDeload(d), tests, damp, w: weekNo(d), date: d, mod, ram: isRamadan(d) && !light };
}
/* Résumé d'une séance, par salle : « sauts · 2 supersets » / « 2 exercices · 1 superset · tapis incliné 10 min » */
function menuOf(pl) {
  const z = { 1: [], 2: [] };
  const push = (k, kind, n, txt) => { const a = z[k]; const l = a[a.length - 1]; if (kind && l && l.kind === kind) l.n += n; else a.push({ kind, n, txt }); };
  pl.blocks.forEach((b) => {
    const k = b.z === 2 ? 2 : 1;
    if (b.t === 'force') push(k, b.sup ? 'sup' : 'ex', b.sup ? 1 : b.ex.length);
    else if (b.t === 'note') { const t0 = b.title.split(',')[0]; push(k, '', 0, b.plyo ? 'sauts' : (t0.indexOf('HIIT') === 0 ? t0 : t0.toLowerCase())); }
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
function deficit() { const p = P(); if (!p) return 1000; const perDay = (p.startKg - p.goalKg) * 7700 / ((p.goalMonths || 5) * 30.44); return Math.min(500, Math.max(300, Math.round(perDay / 50) * 50)); }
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
  if (D.alt && ALT[D.alt]) { const e = altOf(D.date); return e ? altName(e) : ALT[D.alt][0] + ' ' + ALT[D.alt][1]; }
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
    const mark = D.kind === 'done' ? '✓' : (D.kind === 'miss' ? '✕' : ''); const more = D.kind === 'none' ? 0 : D.extra.length + funOf(D.date).length;
    return `<button class="sd k-${D.kind}${D.date === t ? ' tdy' : ''}" data-act="day" data-d="${D.date}" aria-label="${esc(longDate(D.date))}"><i>${'LMMJVSD'[D.i]}</i><b>${+D.date.slice(8)}</b><span>${em}</span>${mark ? `<em>${mark}</em>` : ''}${more ? `<u>+${more}</u>` : ''}</button>`;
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
  if (D.kind === 'rest') return D.swapped ? `<div class="row2">${btn('', 'd-change', '🔄 Changer', a)}</div>` : '';   // repos choisi : il peut revenir dessus ; repos normal : « ➕ Ajouter » suffit
  return `<div class="row3">${btn('ok', 'd-done', '✅ Fait', a)}${btn('', 'd-miss', '❌ Pas aujourd’hui', a)}${btn('', 'd-change', '🔄 Changer', a)}</div>`;
}
/* « À battre aujourd'hui » : la course et les exercices clés, dernière fois → aujourd'hui. */
function beatHtml(pl) {
  const ex = allEx(pl).filter((e) => !e.ref && e.goal); const T = trackList(); const rows = [];
  pl.blocks.filter((b) => b.t === 'run').forEach((b) => rows.push([b.run.t === 'inter' ? 'Fractionné en côte' : 'Sortie longue', b.goal.last, b.goal.goal]));
  const easy = pl.light || pl.ram || pl.mod === 'light';   // semaine ou séance allégée : on n'affiche pas un « avant » qui ferait croire à un recul
  const short = (e) => {   // la charge si elle monte, sinon le total de répétitions (ou de secondes)
    const L = lastOf(e.id, pl.date); const u = ' ' + (e.per || 'reps'); const tot = e.nums ? sum(e.nums) : 0;
    if (!L || !tot) return ['', e.goal.split(' · ')[0].split(' (')[0]];
    if (e.gkg != null && L.kg > 0 && e.gkg > L.kg) return [kgTxt(L.kg) + ' kg', kgTxt(e.gkg) + ' kg'];
    const kg = e.kg && L.kg > 0 ? kgTxt(L.kg) + ' kg · ' : ''; const d = tot - sum(L.reps);
    return [easy ? '' : kg + sum(L.reps) + u, (easy ? kg : '') + tot + u + (d > 0 && !easy ? ' (+' + d + ')' : '')];
  };
  ex.filter((e) => T.includes(e.id)).concat(ex.filter((e) => !T.includes(e.id))).forEach((e) => { if (!rows.some((r) => r[3] === e.id)) { const x = short(e); rows.push([e.name.split(',')[0], x[0], x[1], e.id]); } });
  return rows.length ? `<div class="beat"><h3>🎯 À battre aujourd’hui</h3>${rows.slice(0, 3).map((r) => `<div><b>${esc(r[0])}</b><span>${r[1] ? esc(r[1]) + ' → ' : ''}<u>${esc(r[2])}</u></span></div>`).join('')}</div>` : '';
}
function heroCard(d, D) {
  const t = todayISO(); const A = S.active && S.active.date === d && !S.active.extra ? S.active : null; const open = ['plan', 'catch', 'bonus'].includes(D.kind);
  const n = nActs(d, D); const two = n > 1 ? `<span class="chip two">${n} séances</span>` : ''; const more = actsHtml(d, D);
  const head = (small, sub) => `<div class="hero-h">${dayPic(D, 'lg')}<div><small>${small}</small><b>${esc(dayTitle(D))}</b>${chip(D, d === t)}${two}${sub ? `<span>${sub}</span>` : ''}</div></div>`;
  if (open) {
    const pl = plan(D.sids, d); const lab = D.kind === 'bonus' ? (D.again ? 'Séance en plus' : 'Samedi · au choix') : (D.kind === 'catch' ? (D.late ? 'Rattrapage' : 'Séance déplacée ici') : (d === t ? 'Séance du jour' : 'Séance prévue'));
    const dur = pl.mod === 'short' ? 'environ 45 min · séance courte' : (pl.mod === 'out' ? 'dehors, sans la salle' : pl.s.dur.replace('~', 'environ ') + (pl.mod === 'light' ? ' · allégée' : ''));
    return `<div class="hero">${head(lab, esc(dur))}${warnHtml(D.warn)}
      ${d === t ? btn('pri big', 'open', A ? '▶ Reprendre la séance' : '👀 Voir la séance', ` data-sids="${D.sids.join(',')}" data-d="${d}"`) : btn('big', 'preview', '👀 Voir le contenu de la séance', ` data-sid="${D.sids[0]}" data-d="${d}"`)}
      ${d === t ? beatHtml(pl) : ''}${menuHtml(pl)}${dayBtns(d, D)}
      ${d === t ? btn('coachb', 'coach', '🧑‍🏫 Coach : adapter ma séance') : ''}${d === t && !pl.mod && LEGS.includes(D.sids[0]) && nActs(addDays(d, -1), dayOf(addDays(d, -1)).D) > 1 ? '<p class="hint2">Hier, deux séances : si tes jambes sont lourdes, touche Coach puis « Séance allégée » (charges gardées, une série en moins).</p>' : ''}${more}${pdfBtn(D.sids[0], d)}</div>`;
  }
  if (D.kind === 'done') {
    const real = !D.alt && D.sids.length && D.sids[0] !== 'R';
    return `<div class="hero">${head(d === t ? 'Aujourd’hui' : 'Ce jour-là', D.alt && ALT[D.alt] ? esc(altTxt(D.alt, D.date)) : (D.auto ? 'Compté fait automatiquement. Tu n’y es pas allé ? Touche « Pas fait ».' : ''))}
      ${real ? btn('big', 'open', '📝 Noter ou corriger mes perfs', ` data-sids="${D.sids.join(',')}" data-d="${d}"`) : ''}${dayBtns(d, D)}${more}${real ? pdfBtn(D.sids[0], d) : ''}</div>`;
  }
  if (D.kind === 'miss') {
    const sid = D.sids[0]; const W = weekOf(d); const to = sid ? W.days.find((x) => x.kind === 'catch' && x.sids[0] === sid) : null;
    const got = sid ? W.days.find((x) => x.kind === 'done' && x.date > d && x.sids.includes(sid)) : null;
    const sub = sid && WK.isMand(sid) ? (got ? 'Rattrapée ' + esc(dayLong(got.date)) + ' ✅' : (to ? 'Elle est recasée ' + esc(dayLong(to.date)) + '.' : (W.left.includes(sid) && W.ti < 7 ? 'À caser un autre jour de la semaine.' : ''))) : '';
    return `<div class="hero">${head(d === t ? 'Pas de séance aujourd’hui' : 'Séance pas faite', sub)}${dayBtns(d, D)}${more}</div>`;
  }
  if (D.kind === 'none') return `<div class="hero">${head('', '')}</div>`;
  return `<div class="hero">${head(d === t ? 'Aujourd’hui' : '', WK.dow(d) === 0 ? 'Le dimanche, tu récupères : c’est là que le corps construit.' : (d >= t ? 'Rien de prévu ce jour-là.' : ''))}${dayBtns(d, D)}${more}</div>`;
}
function dayRow(D, label) {
  const t = todayISO();
  return `<button class="drow${D.date === t ? ' tdy' : ''}" data-act="day" data-d="${D.date}"><span class="dd"><i>${esc(label || DN[WK.dow(D.date)])}</i><b>${+D.date.slice(8)}</b></span>${dayPic(D, 'sm')}<span class="dn">${esc(dayTitle(D))}${D.kind !== 'none' && D.extra.length + funOf(D.date).length ? ' <i class="pl">+' + (D.extra.length + funOf(D.date).length) + '</i>' : ''}${D.warn.length ? ' <i class="w">⚠️</i>' : ''}</span>${chip(D, D.date === t)}</button>`;
}
/* Une ligne : où en est la semaine. Elle ouvre la vue Semaine. */
function weekCard(W) {
  const t = todayISO(); const fun = funCount(W.monday, WK.add(W.monday, 6));
  const rest = W.left.map((id) => { const Dp = W.days.find((D) => D.sids.includes(id) && ['plan', 'catch'].includes(D.kind)); return sess(id).short + (Dp ? ' (' + (Dp.date === t ? 'aujourd’hui' : dayLong(Dp.date)) + ')' : ' (à caser)'); });
  return `<button class="card wkc" data-act="view" data-v="semaine"><div class="wk1"><b>Cette semaine</b><em>${W.count}/5 séances</em></div>
    <p>${fun ? '➕ ' + fun + ' sport' + (fun > 1 ? 's' : '') + ' plaisir · ' : ''}${W.left.length ? 'Reste : ' + esc(rest.join(' · ')) : '✅ Tes 5 séances sont faites.' + (W.bonusDone ? ' Et la 6e aussi.' : ' La 6e du samedi est un plus.')}</p></button>`;
}
function todayView() {
  const t = todayISO(); const W = weekOf(t); const T = W.today;
  return `${strip(W, t)}<h2 class="dtitle">${esc(longDate(t))}</h2>${heroCard(t, T)}${stepCard()}${weekCard(W)}`;   // v7 : l'essentiel ; hier et demain s'ouvrent par la bande
}
function weekView() {
  const t = todayISO(); const mon = WK.add(WK.monday(t), 7 * UI.wk); const W = weekOf(mon); const end = WK.add(mon, 6);
  const lbl = (UI.wk === 0 ? 'Cette semaine · ' : (UI.wk === -1 ? 'Semaine dernière · ' : (UI.wk === 1 ? 'Semaine prochaine · ' : ''))) + (+mon.slice(8)) + ' ' + MOIS[+mon.slice(5, 7) - 1] + ' → ' + (+end.slice(8)) + ' ' + MOIS[+end.slice(5, 7) - 1];
  const past = end < t; const any = W.days.some((D) => D.kind !== 'none');
  return `<div class="navw"><button data-act="wk-nav" data-d="-1" aria-label="Semaine précédente">‹</button><button class="lbl" data-act="wk-nav" data-d="0">${esc(lbl)}${UI.wk ? '<span>revenir à cette semaine</span>' : ''}</button><button data-act="wk-nav" data-d="1" aria-label="Semaine suivante">›</button></div>
    <div class="dlist">${W.days.map((D) => dayRow(D)).join('')}</div>
    ${any ? `<p class="sum"><b>${W.count}/5</b> séances${W.bonusDone ? ' · ⭐ 6e séance faite' : ''}${funCount(mon, end) ? ' · ' + funCount(mon, end) + ' sport' + (funCount(mon, end) > 1 ? 's' : '') + ' plaisir' : ''}${past && W.left.length ? ' · pas faites : ' + esc(W.left.map((x) => sess(x).short).join(', ')) : ''}. Touche un jour pour le voir ou le corriger.</p>` : '<p class="sum">Avant le début de ton programme.</p>'}`;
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
  const alt = d <= t ? `<h3 class="sub">${d === t ? 'Tu fais un autre sport aujourd’hui ?' : 'Tu as fait un autre sport ?'}</h3>` + Object.keys(ALT).map((k) => `<button class="opt" data-act="d-pick" data-d="${d}" data-sid="${altSid(k, d)}" data-alt="${k}"><span class="emo sm">${ALT[k][0]}</span><span><b>${esc(ALT[k][1])} à la place</b><small>${esc(ALT[k][3])}</small></span></button>`).join('') + `<p class="hint">En plus de ta séance ? Ferme, puis touche « ➕ Ajouter ».</p>` : '';
  const back = D.swapped && pending ? btn('wide', 'd-reset', '↺ Revenir à la séance prévue', ` data-d="${d}"`) : '';
  const intro = pending ? (d === t ? 'Quelle séance aujourd’hui ? Celle que tu déplaces se recase toute seule dans la semaine.' : 'Quelle séance ce jour-là ?') : 'Qu’as-tu fait ce jour-là ?';
  sheet((pending ? 'Changer · ' : 'Corriger · ') + longDate(d), `<p class="hint">${intro}</p>${rows}${more ? `<h3 class="sub">Refaire une séance déjà faite (en plus)</h3>${more}` : ''}${alt}${back}`);
}
function previewSheet(sid, d) {
  const date = d || todayISO(); const pl = plan([sid], date); const s = pl.s;
  sheet(s.emoji + ' ' + s.name, `<p class="hint">${esc(s.dur.replace('~', 'Environ '))}${date > todayISO() ? ' · prévue ' + esc(dayLong(date)) : ''}</p><div class="ro">${sessionHtml(pl, null, true)}</div>${pdfBtn(sid, date)}`);
}
/* ===== v8.1 · La séance en PDF, pour un ami : la séance type (séries, reps, repos, consignes, dessins), sans ses charges ni ses perfs. ===== */
function pdfBtn(sid, d) { return sid && sess(sid) && sid !== 'R' ? btn('wide pdfb', 'pdf', '📄 La séance en PDF (pour un ami)', ` data-sid="${sid}" data-d="${d}"`) : ''; }
let pdfOut = null;   // { blob, name, sid, d }
function pdfSheet(sid, d) {
  const s = sess(sid); pdfOut = null;
  sheet('📄 ' + s.short + ' en PDF', `<p class="hint">${esc(s.name)} · ${esc(longDate(d))}.<br>La séance type : séries, répétitions, repos, consignes et dessins. Ton ami comprend tout seul. Jamais tes charges, tes perfs ni ton poids.</p><div id="pdfz"><p class="hint">⏳ Préparation du PDF…</p></div>`);
  const W = weekOf(d); const DN0 = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  const week = WK.tplOf(W.monday).slice(0, 6).map((id, i) => DN0[i] + ' : ' + sess(id).name + (id === 'B' ? ' (facultatif)' : '')).concat(['Dimanche : repos']);
  window.SPPdf.session(Object.assign({}, s, { blocks: custOf(sid) || s.blocks }), { dayLabel: longDate(d), fileDay: (+d.slice(8)) + ' ' + MOISF[+d.slice(5, 7) - 1], week, ver: VER }).then((r) => {
    pdfOut = Object.assign({ sid, d }, r); const z = $('#pdfz'); if (!z) return;
    const can = (() => { try { return !!(navigator.canShare && navigator.canShare({ files: [new File([r.blob], r.name, { type: 'application/pdf' })] })); } catch (e) { return false; } })();
    z.innerHTML = `<p class="hint">✅ Prêt : ${esc(r.name)} (${Math.max(1, Math.round(r.blob.size / 1024))} Ko)</p>${can ? btn('pri big', 'pdf-share', '📤 Envoyer (WhatsApp, Messages…)') : ''}${btn(can ? 'big' : 'pri big', 'pdf-dl', '⬇️ Télécharger le PDF')}`;
  }).catch(() => { const z = $('#pdfz'); if (z) z.innerHTML = '<p class="hint">Le PDF n’a pas pu être préparé. La première fois, il faut internet. Réessaie dans un instant.</p>'; });
}
function pdfShare() {
  if (!pdfOut) return; const f = new File([pdfOut.blob], pdfOut.name, { type: 'application/pdf' });
  navigator.share({ files: [f], title: pdfOut.name }).catch(() => {});
}
function pdfDl() {
  if (!pdfOut) return; const u = URL.createObjectURL(pdfOut.blob); const a = document.createElement('a'); a.href = u; a.download = pdfOut.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000);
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
/* ===== v7 · Deux séances le même jour : une séance du programme en plus, ou un sport plaisir (en plus, ou à la place) ===== */
function nActs(d, Dy) { return (Dy.kind === 'done' ? 1 : 0) + Dy.extra.length + funOf(d).length; }
function actsHtml(d, Dy) {
  const t = todayISO(); if (Dy.kind === 'none' || d > t) return '';
  const rows = extrasOf(d).map((e) => `<div class="xrow"><span>${esc(sname(e.sids[0]))}</span><em>✅ en plus</em><button data-act="open" data-sids="${e.sids.join(',')}" data-d="${d}" data-x="1" aria-label="Noter mes perfs">📝</button><button data-act="x-del" data-id="${esc(e.id)}" aria-label="Retirer">${IC.x}</button></div>`)
    .concat(funOf(d).map((f) => `<div class="xrow"><span>${esc(funName(f))}</span><em>✅ en plus</em><button data-act="f-del" data-id="${esc(f.id)}" aria-label="Retirer">${IC.x}</button></div>`)).join('');
  return `${rows ? `<div class="xacts">${rows}</div>` : ''}${btn('add', 'd-add', d === t ? '➕ Ajouter une séance ou un sport' : '➕ J’ai fait une autre séance ou un sport', ` data-d="${d}"`)}`;
}
let addDraft = null;   // { d, k: 'foot' | 'basket' | 'autre', name }
function addSheet() {
  const A = addDraft; const d = A.d; const t = todayISO(); const { W, D: Dy } = dayOf(d);
  const said = doneLog().some((e) => e.date === d && !e.auto && !e.extra);   // sa séance du jour est déjà notée par lui : un sport ne peut plus la remplacer
  const place = !said && Dy.kind !== 'rest' && Dy.kind !== 'none';
  const have = Dy.extra.concat(Dy.kind === 'done' || ['plan', 'catch', 'bonus'].includes(Dy.kind) ? Dy.sids : []);
  const list = WK.TPL.filter((x) => x !== 'R' && !have.includes(x)); const left = list.filter((x) => !W.done.includes(x)); const again = list.filter((x) => W.done.includes(x));
  const legsDay = have.some((x) => LEGS.includes(x)) || funOf(d).length > 0;
  const opt = (sid) => { const s = sess(sid); return `<button class="opt" data-act="x-add" data-d="${d}" data-sid="${sid}">${wg(s.pic, 'sm')}<span><b>${esc(s.emoji + ' ' + s.name)}</b>${legsDay && LEGS.includes(sid) ? '<small>⚠️ Deux efforts pour les jambes le même jour : garde de la marge.</small>' : ''}</span></button>`; };
  sheet((d === t ? 'Ajouter · aujourd’hui' : 'Ajouter · ' + longDate(d)), `
    <h3 class="sub first">Un sport plaisir</h3>
    <div class="seg3">${Object.keys(FUN).map((k) => `<button class="${A.k === k ? 'on' : ''}" data-act="f-k" data-k="${k}">${FUN[k][0]} ${FUN[k][1].replace('Autre sport', 'Autre')}</button>`).join('')}</div>
    ${A.k === 'autre' ? `<label class="fld">Quel sport ?<input data-in="fname" maxlength="30" value="${esc(A.name)}" placeholder="Boxe, natation, vélo…"></label>` : ''}
    ${btn('pri big', 'f-plus', '➕ En plus de ma séance')}
    ${place ? btn('big', 'f-place', '🔁 À la place de ma séance') + `<p class="hint">À la place : ${A.k === 'autre' ? 'il compte comme ta 6e séance' : (d < WK.V8 ? 'il compte comme ta séance Vitesse & HIIT' : 'il compte comme ta séance du samedi')}, et la séance du jour se recase dans la semaine.</p>` : ''}
    ${left.length || again.length ? `<h3 class="sub">Une séance du programme, en plus</h3><p class="hint">${d === t ? 'Elle s’ouvre : tu notes tes perfs, puis « Séance faite ».' : 'Elle est comptée faite ce jour-là, en plus de l’autre.'}</p>` : ''}${left.map(opt).join('')}
    ${again.length ? `<h3 class="sub">${left.length ? 'Ou refaire' : 'Refaire'} une séance déjà faite cette semaine</h3>${again.map(opt).join('')}` : ''}`);
}
function logExtra(d, sid) { const id = 'e-' + d + '-' + uid(); S.log[id] = { id, date: d, sid, sids: [sid], done: true, manual: true, extra: true, at: Date.now() }; return id; }
function twoMsg(d) { const n = nActs(d, dayOf(d).D); return n > 1 ? ' ' + n + ' séances ' + (d === todayISO() ? 'aujourd’hui' : 'ce jour-là') + '.' : ''; }

/* ===== v7 · Coach : il dit comment il se sent, l'appli adapte la séance du jour ou la reprogramme. =====
   Réponses immédiates (sans réseau), et une IA en texte libre si une clé est déjà réglée dans l'agenda.
   Entraînement uniquement : jamais de diagnostic, jamais de chiffres sur la nourriture ou le corps, jamais de morale. */
const LEGS = ['S3', 'S4', 'B']; const UPPER = ['S1', 'S2', 'S5'];   // v8 : 3 haut, 2 bas ; le samedi court
const MODS = { light: ['🪶', 'Séance allégée', 'Charges gardées, une série en moins partout.'], short: ['⏱', 'Séance courte · 45 min', 'L’essentiel : les supersets et un exercice lourd.'], out: ['🌳', 'Dehors, sans salle', 'Échauffement, la course, étirements.'] };
function modOf(d) { const m = S.mod[d]; return m && m.k && MODS[m.k] ? m.k : ''; }
function setMod(k) { S.mod[todayISO()] = { k, at: Date.now() }; }
function missDay(d) {   // « Pas fait » / « Reporter » : la séance du jour repart dans la semaine
  const { D: Dy } = dayOf(d); const sid = WK.TPL[Dy.i] === 'R' ? '' : (Dy.kind === 'done' && Dy.alt ? plannedFor(d) : (Dy.sids[0] || ''));
  wipeDay(d); S.ck[d] = sid ? { st: 'miss', sid, at: Date.now() } : { st: '', at: Date.now() };   // un jour de repos redevient simplement un repos
  closeSheet(); changed(true);
  const W = weekOf(d); const to = sid ? W.days.find((x) => x.kind === 'catch' && x.sids[0] === sid) : null;
  return '❌ Noté.' + (sid && WK.isMand(sid) && W.left.includes(sid) ? ' ' + sess(sid).short + (to ? ' passe à ' + dayLong(to.date) + '.' : ' : à caser un autre jour.') : '');
}
function swapTo(area) {   // une séance encore à faire cette semaine, dans l'autre zone du corps
  const t = todayISO(); return WK.options(wo({ day: t })).find((o) => !o.again && area.includes(o.sid)) || null;
}
let coach = { q: '', busy: false, view: '', ai: null };
function coachSheet() {
  const t = todayISO(); const { D: Dy } = dayOf(t); const open = ['plan', 'catch', 'bonus'].includes(Dy.kind); const sid = open ? Dy.sids[0] : ''; const s = sid ? sess(sid) : null; const mod = modOf(t);
  const act = (a, ic, title, sub, attrs) => `<button class="opt" data-act="${a}"${attrs || ''}><span class="emo sm">${ic}</span><span><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span></button>`;
  const light = act('c-mod', '🪶', 'Séance allégée', 'Tes charges ne bougent pas, une série en moins partout.', ' data-k="light"');
  const short = act('c-mod', '⏱', 'Séance courte · 45 min', 'Les supersets et un exercice lourd, rien d’autre.', ' data-k="short"');
  const later = act('c-later', '📅', 'Reporter la séance', 'Elle se recase toute seule dans la semaine.');
  const swap = (o, why) => (o ? act('c-swap', '🔄', 'Faire ' + esc(sess(o.sid).short) + ' aujourd’hui', esc(why + (o.moves.length ? ' ' + o.moves.map((m) => sess(m.sid).short + (m.to ? ' passe à ' + dayLong(m.to) : ' reste à caser')).join(', ') + '.' : '')), ` data-sid="${o.sid}"`) : '');
  let body = '';
  if (!open) body = `<p class="hint">${Dy.kind === 'done' ? 'Ta séance du jour est faite. Récupère bien.' : 'Pas de séance prévue aujourd’hui.'}</p>`;
  else if (coach.view === 'forme') body = `<p class="hint">Pas en forme : on garde la séance, on enlève du volume. Jamais les charges.</p>${light}${short}${later}`;
  else if (coach.view === 'temps') body = `<p class="hint">Peu de temps : l’essentiel seulement.</p>${short}${later}`;
  else if (coach.view === 'courb') body = `<p class="hint">Où sont les courbatures ?</p><div class="row2">${btn('', 'c-view', '🦵 Jambes', ' data-v="courb-j"')}${btn('', 'c-view', '💪 Haut du corps', ' data-v="courb-h"')}</div>`;
  else if (coach.view === 'courb-j' || coach.view === 'courb-h') {
    const legs = coach.view === 'courb-j'; const hit = (legs ? LEGS : UPPER).includes(sid); const o = hit ? swapTo(legs ? UPPER : LEGS) : null;
    body = hit ? `<p class="hint">${esc(s.short)} tape pile dedans. Le mieux : une séance qui laisse cette zone tranquille.</p>${swap(o, 'Ta zone courbaturée se repose.')}${light}${later}`
      : `<p class="hint">Bonne nouvelle : ${esc(s.short)} ne tape pas dans cette zone. Vas-y, avec un échauffement un peu plus long.</p>${light}`;
  } else if (coach.view === 'mal') body = `<div class="pain"><b>On ne force jamais sur une douleur.</b><p>Douleur vive à une articulation, douleur à la poitrine, vertiges ou essoufflement anormal : tu arrêtes et tu consultes un médecin. Douleur à la poitrine ou malaise qui ne passe pas : appelle le 112.</p></div>
      <p class="hint">Si c’est une simple gêne à un endroit précis, fais une séance qui ne le sollicite pas.</p>${swap(swapTo(LEGS.includes(sid) ? UPPER : LEGS), 'Une séance qui laisse cette zone au repos.')}${later}`;
  else if (coach.view === 'salle') {
    const cur = sid === 'B'; const o = cur ? null : (WK.options(wo({ day: t })).find((x) => !x.again && x.sid === 'B') || null);
    body = `<p class="hint">Sans salle, la meilleure séance est une course dehors.</p>${cur ? act('c-mod', '🌳', esc(s.short) + ' dehors, sans la salle', 'Échauffement, la course, étirements.', ' data-k="out"') : (o ? act('c-out', '🌳', esc(sess(o.sid).short) + ' dehors aujourd’hui', esc('La partie salle saute.' + (o.moves.length ? ' ' + o.moves.map((m) => sess(m.sid).short + (m.to ? ' passe à ' + dayLong(m.to) : ' reste à caser')).join(', ') + '.' : '')), ` data-sid="${o.sid}"`) : '')}${later}`;
  } else if (coach.view === 'sport') {
    const hit = LEGS.includes(sid); const o = hit ? swapTo(UPPER) : null;
    body = hit ? `<p class="hint">${esc(s.short)} le matin et un match le soir, c’est beaucoup pour les jambes le même jour.</p>${swap(o, 'Tes jambes sont fraîches pour ce soir.')}${light}`
      : `<p class="hint">Rien à changer : ${esc(s.short)} laisse tes jambes fraîches pour ce soir. Après le match, touche « ➕ Ajouter » pour le noter.</p>`;
  } else body = `${mod ? `<div class="ban">${MODS[mod][0]} ${MODS[mod][1]} activée pour aujourd’hui.${btn('', 'c-mod', '↺ Revenir à la séance complète', ' data-k=""')}</div>` : ''}
    <p class="hint">${s ? 'Aujourd’hui : ' + esc(s.name) + '. ' : ''}Dis-moi ce qui se passe, j’adapte.</p>
    ${act('c-view', '😮‍💨', 'Pas en forme', 'Fatigué, mal dormi, pas d’énergie.', ' data-v="forme"')}${act('c-view', '🦵', 'Courbatures', '', ' data-v="courb"')}${act('c-view', '⚠️', 'J’ai mal quelque part', '', ' data-v="mal"')}
    ${act('c-view', '⏱', 'Peu de temps', '', ' data-v="temps"')}${act('c-view', '🏠', 'Pas de salle aujourd’hui', '', ' data-v="salle"')}${act('c-view', '⚽', 'J’ai un sport ce soir', '', ' data-v="sport"')}`;
  const key = aiConf(); const R = coach.ai;
  const ai = `<h3 class="sub">Ou écris-le avec tes mots</h3>
    ${key ? `<label class="fld"><textarea data-in="coach-q" rows="3" maxlength="300" placeholder="Ex. : j’ai mal dormi et j’ai une heure devant moi">${esc(coach.q)}</textarea></label>
      ${btn('big', 'c-ask', coach.busy ? '… le coach réfléchit' : '💬 Demander au coach')}
      ${R ? `<div class="aians"><p>${esc(R.message)}</p>${R.blocks ? custPreview(R.blocks) : ''}${R.action && R.action !== 'aucune' ? btn('pri big', 'c-apply', 'Appliquer : ' + esc(aiLabel(R))) : ''}</div>` : ''}
      <p class="hint">Le coach IA ne voit que ton entraînement (séance du jour, semaine, dernières perfs). Jamais tes photos ni ton poids.</p>`
    : '<p class="hint">Pour un coach IA en texte libre, règle ta clé une fois dans l’agenda : Réglages → Analyse (IA). Les réponses ci-dessus marchent sans.</p>'}`;
  sheet('🧑‍🏫 Coach', (coach.view ? `<button class="lnk back" data-act="c-view" data-v="">‹ Retour</button>` : '') + body + (coach.view ? '' : ai));
}
/* La clé IA est celle de l'agenda, sur CE téléphone (jamais envoyée ailleurs qu'au fournisseur choisi). */
function aiConf() {
  if (AMI) return null;
  try { const db = JSON.parse(localStorage.getItem('stayclean-agenda-v1') || 'null'); const s = (db && db.settings) || {};
    const ant = typeof s.apiKey === 'string' && /^sk-ant-/.test(s.apiKey.trim()) ? s.apiKey.trim() : ''; const gem = typeof s.geminiKey === 'string' && s.geminiKey.trim().length > 20 ? s.geminiKey.trim() : '';
    if (s.provider === 'anthropic' && ant) return { p: 'anthropic', key: ant }; if (gem) return { p: 'gemini', key: gem }; if (ant) return { p: 'anthropic', key: ant };
  } catch (e) { /* rien */ }
  return null;
}
function custPreview(blocks) {   // ce que deviendra la séance, avant qu'il appuie sur « Appliquer »
  const C = catalog(); let z = 0;
  return '<ol class="custp">' + blocks.map((b) => { const h = b.z !== z ? `<li class="z">${b.z === 1 ? 'Salle poids du corps' : 'Salle machines'}</li>` : ''; z = b.z;
    return h + `<li><b>${esc(b.title || (b.ex.length > 1 ? 'Superset' : 'Exercice'))}</b> · ${b.ex.map((x) => esc(C[x.id].name) + ' ' + (x.sets || C[x.id].sets) + ' séries').join(' + ')}</li>`; }).join('') + '</ol>';
}
const AI_ACTS = { modifier: 'régler la séance comme ça', original: 'revenir à la séance d’origine', aucune: 'rien à changer', alleger: 'séance allégée', courte: 'séance courte de 45 min', reporter: 'reporter la séance', changer: 'changer de séance', arret: 'pas de séance aujourd’hui' };
function aiLabel(R) { if ((R.action === 'modifier' || R.action === 'original') && R.sid) return (R.action === 'modifier' ? 'régler ' : 'remettre d’origine ') + sess(R.sid).short + ' (toutes les fois suivantes)'; return R.action === 'changer' && R.sid && sess(R.sid) ? 'faire ' + sess(R.sid).short + ' aujourd’hui' : (AI_ACTS[R.action] || ''); }
function aiPrompt(q) {
  const t = todayISO(); const W = weekOf(t); const T = W.today; const open = ['plan', 'catch', 'bonus'].includes(T.kind); const sid = open ? T.sids[0] : '';
  const opts = open ? WK.options(wo({ day: t })).filter((o) => !o.again && o.sid !== 'R').map((o) => o.sid + ' = ' + sess(o.sid).name) : [];
  const perfs = KEYX.map((id) => { const h = histOf(id); return h.length ? perfName(id) + ' : ' + perfTxt(id, h[h.length - 1]) : ''; }).filter(Boolean);
  return 'Tu es le coach sportif d’un sportif amateur, dans son appli d’entraînement. Tu réponds en français, tu le tutoies, en 2 phrases maximum, sans morale.\n'   // aucun nom, aucune donnée personnelle : seulement l'entraînement
    + 'RÈGLES STRICTES : tu ne parles que d’entraînement. Jamais de diagnostic médical. Si son message évoque une douleur vive, une douleur à la poitrine, des vertiges ou un essoufflement anormal : action "arret" et tu lui dis de consulter un médecin. '
    + 'Tu ne donnes JAMAIS de chiffre sur la nourriture, les calories, le poids ou le corps, et tu ne commentes pas son alimentation. On ne baisse jamais les charges : on enlève une série ou on raccourcit.\n'
    + 'CONTEXTE : séance prévue aujourd’hui : ' + (sid ? sess(sid).name : 'aucune') + '. Séances faites cette semaine : ' + W.count + '/5. Séances encore possibles aujourd’hui à la place : ' + (opts.join(' ; ') || 'aucune') + '. Dernières perfs : ' + (perfs.join(' ; ') || 'aucune encore') + '.\n'
    + 'Tu choisis UNE action parmi : "aucune" (la séance reste telle quelle), "alleger" (une série en moins partout, charges gardées), "courte" (45 minutes : les supersets et un exercice lourd), "reporter" (la séance se recase dans la semaine), "changer" (une autre séance de la liste : donne son code dans "sid"), "arret" (pas de séance, repos).\n'
    + 'Tu peux aussi RÉGLER UNE SÉANCE À SA FAÇON, de façon durable (ordre des exercices, regrouper ou séparer, changer un exercice, nombre de séries) : action "modifier", "sid" = la séance, et "blocs" = la nouvelle liste COMPLÈTE de ses blocs d’exercices, dans l’ordre. '
    + 'Chaque bloc : {"titre":"…","salle":1 ou 2,"exos":[{"id":"…","series":3}],"repos":"60 s"} ; 1 exercice = exercice seul, 2 ou 3 = superset enchaîné. Tous les blocs salle 1 viennent avant les blocs salle 2 (une seule fois dans chaque salle). '
    + 'Utilise SEULEMENT les codes du catalogue. Garde les exercices clés de la séance (tractions, dips, pompes, développé couché, tirage vertical, presse) sauf s’il demande de les retirer. Garde la surcharge progressive : ne baisse jamais les charges. '
    + 'L’échauffement, les sauts, le HIIT, le tapis, la course et les étirements restent à leur place automatiquement. Pour revenir à la séance du programme : action "original" et "sid". Tu ne refuses jamais un réglage de séance qu’il demande, sauf s’il est dangereux.\n'
    + 'SÉANCES ACTUELLES (blocs dans l’ordre, salle : codes) : ' + D.sessions.filter((x) => x.id !== 'R').map((x) => x.id + ' ' + x.short + ' = ' + plan([x.id], t).blocks.filter((b) => b.t === 'force').map((b) => 'S' + b.z + ':' + b.ex.map((e) => e.id + '×' + e.sets).join('+')).join(' | ')).join(' ; ') + '.\n'
    + 'CATALOGUE (code = exercice, salle) : ' + Object.values(catalog()).map((e) => e.id + '=' + e.name + ' (' + e.z + ')').join(' ; ') + '.\n'
    + 'Réponds UNIQUEMENT avec ce JSON : {"message":"…","action":"…","sid":"","blocs":[]}\n'
    + 'SON MESSAGE : « ' + q.replace(/[«»]/g, '"').slice(0, 300) + ' »';
}
function aiParse(txt) {   // on ne garde que ce qu'on attend ; tout le reste est ignoré
  let o = null; try { const m = String(txt || '').match(/\{[\s\S]*\}/); o = m ? JSON.parse(m[0]) : null; } catch (e) { o = null; }
  if (!o || typeof o.message !== 'string') return null;
  let msg = o.message.replace(/\s+/g, ' ').trim().slice(0, 400); const action = AI_ACTS[o.action] ? o.action : 'aucune'; const sid = typeof o.sid === 'string' && sess(o.sid) && o.sid !== 'R' ? o.sid : '';
  if (/calori|kcal|régime|jeûn|manger moins|kilos? (à|a) perdre|perdre du poids|perte de poids/i.test(msg)) msg = 'Je m’occupe de ton entraînement. Voilà ce que je te propose pour aujourd’hui.';   // jamais de conseil sur la nourriture ou le poids
  let blocks = null;
  if (action === 'modifier' && sid && Array.isArray(o.blocs)) {   // on ne garde que des blocs valides : codes connus, 1 à 3 exercices, 2 à 8 séries, salle 1 avant salle 2
    const C = catalog();
    blocks = o.blocs.slice(0, 10).map((b) => ({ title: String((b && b.titre) || '').replace(/[<>]/g, '').slice(0, 50), z: +(b && b.salle) === 2 ? 2 : 1, rest: String((b && b.repos) || '').replace(/[<>]/g, '').slice(0, 30),
      ex: (Array.isArray(b && b.exos) ? b.exos : []).slice(0, 3).map((x) => ({ id: String((x && x.id) || x || ''), sets: Math.max(2, Math.min(8, Math.round(+(x && x.series)) || 0)) || 0 })).filter((x) => C[x.id]) }))
      .filter((b) => b.ex.length);
    blocks.sort((a, b) => a.z - b.z);
    if (!blocks.length || blocks.reduce((n, b) => n + b.ex.length, 0) > 14) blocks = null;
  }
  const act = (action === 'changer' || action === 'original') && !sid ? 'aucune' : (action === 'modifier' && !blocks ? 'aucune' : action);
  return { message: msg, action: act, sid, blocks };
}
function aiCall(prompt) {
  const c = aiConf(); if (!c) return Promise.reject(new Error('clé'));
  if (c.p === 'anthropic') return fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-api-key': c.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 400, messages: [{ role: 'user', content: [{ type: 'text', text: prompt }] }] }) })
    .then((r) => r.json().then((j) => { if (!r.ok) throw new Error('ia'); return (j.content || []).filter((x) => x.type === 'text').map((x) => x.text).join('\n'); }));
  return fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': c.key },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 1024, responseMimeType: 'application/json', thinkingConfig: { thinkingBudget: 0 } } }) })
    .then((r) => r.json().then((j) => { if (!r.ok) throw new Error('ia'); return ((((j.candidates || [])[0] || {}).content || {}).parts || []).map((x) => x.text || '').join(''); }));
}
function coachAsk() {
  const q = coach.q.trim(); if (q.length < 3 || coach.busy) { if (q.length < 3) toast('Écris-moi en une phrase ce qui se passe.'); return; }
  coach.busy = true; coach.ai = null; coachSheet();
  aiCall(aiPrompt(q)).then(aiParse).then((R) => { coach.ai = R || { message: 'Je n’ai pas compris la réponse. Utilise les boutons au-dessus : ils font la même chose.', action: 'aucune', sid: '' }; },
    () => { coach.ai = { message: 'Le coach IA ne répond pas (connexion ou clé). Les boutons au-dessus marchent sans lui.', action: 'aucune', sid: '' }; })
    .then(() => { coach.busy = false; if (!$('#sheet').hidden && !Player.on) coachSheet(); });
}
function coachApply(R) {
  const t = todayISO(); let msg = '';
  if ((R.action === 'modifier' && R.blocks) || R.action === 'original') {   // réglage durable d'une séance : possible n'importe quel jour
    S.cust = S.cust || {}; S.cust[R.sid] = { blocks: R.action === 'modifier' ? R.blocks : null, at: Date.now() };
    msg = R.action === 'modifier' ? '✏️ ' + sess(R.sid).short + ' réglée à ta façon, pour toutes les fois suivantes.' : '↺ ' + sess(R.sid).short + ' : retour à la séance du programme.';
    coach.ai = null; coach.q = ''; coach.view = ''; closeSheet(); changed(true); toast(msg); return;
  }
  if (!['plan', 'catch', 'bonus'].includes(dayOf(t).D.kind)) { coach.ai = null; closeSheet(); return; }   // rien à adapter : la séance du jour est déjà faite, ou c'est un repos
  if (R.action === 'alleger') { setMod('light'); msg = '🪶 Séance allégée : charges gardées, une série en moins.'; }
  else if (R.action === 'courte') { setMod('short'); msg = '⏱ Séance courte : 45 minutes, l’essentiel.'; }
  else if (R.action === 'reporter' || R.action === 'arret') { msg = missDay(t); }
  else if (R.action === 'changer' && R.sid) { S.ck[t] = { st: 'swap', sid: R.sid, at: Date.now() }; msg = '🔄 Aujourd’hui : ' + sess(R.sid).short + '.'; }
  coach.ai = null; coach.q = ''; coach.view = ''; closeSheet(); changed(true); if (msg) toast(msg);
}
/* Montré une seule fois après la mise à jour : ce qui a changé. */
function tourSheet() {
  const li = (ic, t, d) => `<div class="tour1"><span>${ic}</span><div><b>${t}</b><small>${d}</small></div></div>`;
  sheet('Ton nouveau programme', `<p class="hint">À partir de cette semaine : plus de haut du corps, du tapis incliné chaque jour, et les détails qui changent l’allure.</p>
    ${li('💪', '3 séances du haut, 2 de jambes', 'Lundi Haut A (poussée), mardi Bas A, mercredi Haut B (tirage), jeudi Bas B, vendredi Haut C (épaules et bras). Chaque muscle du haut travaille 3 fois par semaine, tes bras aussi.')}
    ${li('🚶', 'Tapis incliné à chaque séance', 'À la fin, en marche, pente 8 à 12 %. Les jours du haut, 8 min de HIIT en côte avant, sans courir : tes chevilles et tes genoux sont épargnés.')}
    ${li('🧩', 'Les détails, le samedi', 'Cou, trapèzes, avant-bras, tibias, obliques : une fois par semaine, le samedi. Du lundi au vendredi, tu fais ta séance, c’est tout.')}
    ${li('⭐', 'Samedi au choix', 'Les détails puis la course en marche / course, ou ton foot : touche « ➕ Ajouter ». C’est toi qui décides.')}
    ${li('🎯', 'Charge progressive partout', '✓ = fait comme prévu : l’objectif monte la fois suivante. La charge ne baisse jamais.')}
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

/* ===== Progrès v7.1 (12/12/2026, refait à la demande de Mohamed : « j'ai rien compris ») : trois vues simples =====
   📸 Photos : UNE ligne de photos datées, de haut en bas : son départ → une photo par mois → son objectif à la fin.
   ⚖️ Poids  : un bouton, une pesée tous les 10 jours, chaque pesée s'ouvre.
   💪 Perfs  : ses exercices et sa feuille de route (inchangés).
   Aucun objectif en kilos, aucun « plan », aucun tour de taille. Plus de « point d'étape », de cases sans date ni de réglages. */
const POSES = [['face', 'Face'], ['profil', 'Profil'], ['dos', 'Dos']];
/* Ce qu'il vise, à la fin de la ligne. (Une image rangée dans l'ancienne case « Étape 1 » est gardée : c'est son 1er objectif.) */
function goalList() { const R = S.refs || {}; const two = !!(R.etape1 && R.etape1.ph); return (two ? [['etape1', '1er objectif', 'En chemin', '🎯']] : []).concat([['objectif', two ? 'Objectif final' : 'Objectif', 'La ligne d’arrivée', '🏁']]); }
function stepRec(d) { const s = S.steps[d]; return s && !s.del ? s : null; }
function stepPh(d) { const s = stepRec(d); return s && s.ph ? s.ph : {}; }
function stepDates() {
  const o = {}; Object.keys(S.weights).forEach((d) => { if (S.weights[d] && Number.isFinite(S.weights[d].kg)) o[d] = 1; });
  Object.keys(S.steps).forEach((d) => { const s = stepRec(d); if (s && (s.note || Object.keys(s.ph || {}).length)) o[d] = 1; });
  return Object.keys(o).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
}
function photoDates() { return Object.keys(S.steps).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Object.keys(stepPh(d)).length).sort(); }
function mainPh(d) { const ph = stepPh(d); return ph.face || ph.profil || ph.dos || ''; }
function addMonths(d, k) { const m0 = +d.slice(5, 7) - 1 + k; const y = +d.slice(0, 4) + Math.floor(m0 / 12); const m = ((m0 % 12) + 12) % 12; const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); return y + '-' + String(m + 1).padStart(2, '0') + '-' + String(Math.min(+d.slice(8, 10), last)).padStart(2, '0'); }
/* Une photo par mois, le même jour du mois que son départ (départ mi-décembre → mi-janvier, mi-février…). Une pesée tous les 10 jours. */
function photoDue() {
  const L = photoDates(); const t = todayISO(); if (!L.length) return { first: null, last: null, next: t, n: 0, due: true };
  const first = L[0]; const last = L[L.length - 1]; const min = addDays(last, 15); let next = first; let i = 0;
  while (next < min && i < 600) { i++; next = addMonths(first, i); }
  return { first, last, next, n: L.length, due: t >= next };
}
function weighDue() { const lw = lastWeight(); const last = lw ? lw.d : null; const next = last ? addDays(last, 10) : todayISO(); return { last, next, due: todayISO() >= next }; }
function yr(d) { return d.slice(0, 4) !== todayISO().slice(0, 4) ? ' ' + d.slice(0, 4) : ''; }
/* Le poids d'un jour de photo : la pesée de ce jour-là, sinon la plus proche à 5 jours près. */
function kgNear(d) {
  if (S.weights[d] && Number.isFinite(S.weights[d].kg)) return { kg: S.weights[d].kg, d };
  let best = null; weights().forEach((w) => { const n = Math.abs(diffDays(w.d, d)); if (n <= 5 && (!best || n < best.n)) best = { kg: w.kg, d: w.d, n }; }); return best;
}
function sinceTxt(d0, d) {
  const n = diffDays(d0, d); const pl = (x, w) => x + ' ' + w + (x > 1 && w !== 'mois' ? 's' : '') + ' après';
  if (n < 7) return pl(Math.max(1, n), 'jour'); if (n < 25) return pl(Math.round(n / 7), 'semaine'); return pl(Math.max(1, Math.round(n / 30.44)), 'mois');
}
/* Une image : en vignette (t) dans les listes, en grand seulement quand il l'ouvre. */
function phImg(id, cls, t) { return `<img class="ph ${cls || ''}" data-ph="${esc(id)}"${t ? ' data-t="1"' : ''} alt="" decoding="async">`; }
function phThumb(id) { return PH.get(id + ':t').then((t) => t || phUrl(id).then((d) => (d ? PH.thumb(id, d) : null))); }
function hydrate(root) { (root || document).querySelectorAll('img[data-ph]:not([src])').forEach((im) => { (im.dataset.t ? phThumb(im.dataset.ph) : phUrl(im.dataset.ph)).then((u) => { if (u) im.src = u; else im.classList.add('miss'); }); }); }
function phUsed() { const o = {}; Object.keys(S.steps).forEach((d) => Object.values(stepPh(d)).forEach((id) => { o[id] = 1; })); Object.values(S.refs || {}).forEach((r) => { if (r && typeof r === 'object' && r.ph) o[r.ph] = 1; }); return o; }
function newPhId() { return 'p' + Date.now().toString(36) + uid().slice(0, 4); }
/* Lit une date dans un petit texte : « mi-novembre », « 15 novembre », « début octobre 2025 », « 15/11 ». → 'AAAA-MM-JJ' ou ''.
   Un mois sans jour = le 15. Jamais dans le futur : « mi-décembre » tapé le 12 décembre = aujourd'hui. */
function capDate(cap) {
  const t = todayISO(); const s = String(cap || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); let day = 0; let mon = 0; let year = 0;
  const m1 = /(?:^|[^\d])(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?(?!\d)/.exec(s);
  if (m1) { day = +m1[1]; mon = +m1[2]; year = m1[3] ? (+m1[3] < 100 ? 2000 + +m1[3] : +m1[3]) : 0; }
  else {
    const M = /\b(janvier|janv|fevrier|fevr|fev|mars|avril|avr|mai|juin|juillet|juil|aout|septembre|octobre|oct|novembre|nov|decembre|dec)\b/.exec(s); if (!M) return '';
    mon = ['jan', 'fev', 'mar', 'avr', 'mai', 'juin', 'juil', 'aou', 'sep', 'oct', 'nov', 'dec'].findIndex((p) => M[1].indexOf(p) === 0) + 1;
    const before = s.slice(0, M.index); const dm = /(\d{1,2})\s*(?:er)?\s*$/.exec(before); const ym = /\b(20\d{2})\b/.exec(s); year = ym ? +ym[1] : 0;
    day = dm ? +dm[1] : (/debut\s*(?:de\s*)?$/.test(before) ? 1 : (/fin\s*(?:de\s*)?$/.test(before) ? 28 : 15));
  }
  if (!(mon >= 1 && mon <= 12 && day >= 1 && day <= 31)) return '';
  const iso = (y) => y + '-' + String(mon).padStart(2, '0') + '-' + String(Math.min(day, new Date(Date.UTC(y, mon, 0)).getUTCDate())).padStart(2, '0');
  if (!year) { year = +t.slice(0, 4); if (iso(year) > t) { if (iso(year).slice(0, 7) === t.slice(0, 7)) return t; year--; } }
  const d = iso(year); return d <= t && d >= '2015-01-01' ? d : '';
}
/* L'ancienne case « Départ » (une image sans date) devient sa première photo DATÉE. La date se lit dans la légende qu'il avait
   tapée (« mi-novembre ») ; sinon c'est le jour même, avec « vérifie la date » : il la corrige d'une touche. Rien n'est perdu. */
function migrateRefs() {
  const R = S.refs || {}; const r = R.depart; if (!r || typeof r !== 'object') return false; const now = Date.now();
  if (r.ph && !Object.keys(S.steps).some((d) => Object.values(stepPh(d)).includes(r.ph))) {
    const guess = capDate(r.cap); let d = guess || todayISO(); let i = 0; while (Object.keys(stepPh(d)).length && i++ < 90) d = addDays(d, -1);
    const old = stepRec(d); S.steps[d] = { date: d, note: (old && old.note) || '', ph: { face: r.ph }, at: now }; if (!guess) S.steps[d].q = 1;
  }
  const R2 = Object.assign({}, R); delete R2.depart; R2.at = now; S.refs = R2; return true;
}
/* Accueil : une carte quand c'est le jour de la photo du mois, sinon quand c'est le jour de la pesée. */
function stepCard() {
  if (!P()) return ''; const p = photoDue(); const w = weighDue();
  const card = (act, ic, t, s) => `<button class="card stepc" data-act="${act}"><span>${ic}</span><div><b>${t}</b><small>${s}</small></div></button>`;
  if (p.due) return card('step-new', '📸', p.last ? 'Ta photo du mois' : 'Ta photo de départ', p.last ? 'La dernière date du ' + esc(dShort(p.last) + yr(p.last)) + '. Même endroit, même lumière : 1 minute.' : 'Elle marque le jour où tu as commencé. 1 minute.');
  if (w.due) return card('w-new', '⚖️', 'Ta pesée', (w.last ? 'La dernière date du ' + esc(dShort(w.last) + yr(w.last)) + '. ' : '') + '10 secondes.');
  return '';
}
/* ----- 📸 Photos : la ligne, de haut en bas : Départ (daté) → une photo par mois → la prochaine → l'objectif ----- */
function photosView() {
  const L = photoDates(); const p = photoDue(); const R = S.refs || {}; const last = L[L.length - 1]; const wait = Object.keys(S.phUp).length;
  const row = (d, i) => { const w = kgNear(d); const n = Object.keys(stepPh(d)).length; const s = stepRec(d);
    return `<button class="tl1${i === 0 ? ' first' : ''}" data-act="step" data-d="${d}"><i class="dot"></i>${phImg(mainPh(d), '', 1)}<span><small>${i === 0 ? 'Départ' : esc(sinceTxt(L[0], d))}</small><b>${esc(longDate(d) + yr(d))}</b>${w ? `<em>${fr(w.kg)} kg</em>` : ''}${s && s.q ? '<u>📅 Vérifie la date</u>' : (n > 1 ? `<u class="n">${n} photos</u>` : '')}</span></button>`; };
  const start = L.length ? '' : '<button class="tl1 first empty" data-act="step-new"><i class="dot"></i><span class="noph">＋</span><span><small>Départ</small><b>Ta première photo</b><em>Elle marque le jour où tu as commencé</em></span></button>';
  const next = !L.length ? '<div class="tl1 mini"><i class="dot"></i><span><b>Puis une photo chaque mois</b></span></div>' : `<button class="tl1 next${p.due ? ' due' : ''}" data-act="step-new"><i class="dot"></i><span class="noph">${p.due ? '📸' : '＋'}</span><span><small>${p.due ? 'C’est le moment' : 'Prochaine photo'}</small><b>${p.due ? 'Ta photo du mois' : esc(longDate(p.next) + yr(p.next))}</b>${p.due ? '' : '<em>Une photo par mois</em>'}</span></button>`;
  const goal = ([k, lab, sub, ic]) => { const r = R[k]; const has = !!(r && r.ph);
    return `<button class="tl1 goal${has ? '' : ' empty'}" data-act="ref" data-k="${k}"><i class="dot">${ic}</i>${has ? phImg(r.ph, '', 1) : '<span class="noph">＋</span>'}<span><small>${sub}</small><b>${lab}</b>${has ? '' : '<em>Ajoute l’image du physique que tu vises</em>'}</span></button>`; };
  const fig = (d, lab) => `<figure>${phImg(mainPh(d))}<figcaption>${lab} · ${esc(dShort(d) + yr(d))}</figcaption></figure>`;
  const pair = L.length > 1 ? `<button class="card ba" data-act="cmp"><div class="cmp2">${fig(L[0], 'Départ')}${fig(last, 'Dernière photo')}</div><small>Touche pour comparer en grand</small></button>` : '';
  return `${L.length ? '' : '<p class="lead">Ta ligne de photos : ton départ, une photo chaque mois, et ton objectif au bout.</p>'}${pair}
    ${btn((p.due ? 'pri ' : '') + 'big', 'step-new', L.length ? '📸 Ajouter une photo' : '📸 Ajouter ma photo de départ')}
    <div class="tl">${start}${L.map(row).join('')}${next}${goalList().map(goal).join('')}</div>
    <p class="hint lock">🔒 Tes photos sont privées : ${Acc.on ? (wait ? 'dans ton téléphone, sauvegarde dans ton compte en cours' : 'dans ton téléphone et sauvegardées dans ton compte ✓') : 'elles restent dans ton téléphone'}. Jamais sur le site.</p>`;
}
/* Ajouter ou modifier une photo : la photo, SA DATE (toujours modifiable), et le poids de ce jour-là s'il le connaît. */
let stepDraft = null;   // { d, d0 : date d'origine quand il modifie une photo déjà rangée, kg, ph, fresh : photos choisies pendant la saisie, more, dTouched, exif }
function stepSheet(d) {
  const t = todayISO();
  if (d) { const ph = stepPh(d); stepDraft = { d, d0: d, kg: '', ph: Object.assign({}, ph), fresh: [], more: !!(ph.profil || ph.dos) }; }
  else if (!stepDraft) stepDraft = { d: t, d0: '', kg: '', ph: {}, fresh: [], more: false };
  const Dr = stepDraft; const w = S.weights[Dr.d]; const none = !photoDates().length;
  const tile = ([k, lab], big) => `<label class="pht${big ? ' big' : ''}${Dr.ph[k] ? ' has' : ''}">${Dr.ph[k] ? phImg(Dr.ph[k], '', big ? 0 : 1) : '<i>📷</i>'}<b>${Dr.ph[k] ? (big ? 'Changer la photo' : lab) : (big ? 'Touche ici pour prendre ta photo ou la choisir dans ta galerie' : lab)}</b><input class="vh" type="file" accept="image/*" data-file="step" data-k="${k}"></label>`;
  sheet(Dr.d0 ? 'Photo du ' + dShort(Dr.d0) + yr(Dr.d0) : (none ? 'Ma photo de départ' : 'Ajouter une photo'), `
    ${tile(POSES[0], true)}
    ${Dr.more ? `<div class="phts two">${tile(POSES[1])}${tile(POSES[2])}</div>` : '<button class="lnk ctr" data-act="step-more">＋ Ajouter aussi profil et dos (facultatif)</button>'}
    <label class="fld">Date de la photo<input type="date" data-in="step-d" value="${esc(Dr.d)}" max="${t}"></label>
    ${Dr.exif ? '<p class="hint dh">📅 Date lue dans la photo. Tu peux la changer.</p>' : ''}
    <label class="fld">Mon poids ce jour-là, en kg (facultatif)<input data-in="step-kg" inputmode="decimal" autocomplete="off" placeholder="${w && Number.isFinite(w.kg) ? esc(fr(w.kg)) : ''}" value="${esc(Dr.kg)}"></label>
    ${btn('pri big', 'step-save', 'Enregistrer')}
    ${Dr.d0 ? btn('wide del', 'step-del', '🗑 Supprimer cette photo', ` data-d="${Dr.d0}"`) : ''}`);
  hydrate($('#sheet'));
}
function saveStep() {
  const Dr = stepDraft; if (!Dr) return; const kg = num(Dr.kg); const now = Date.now();
  if (!Object.keys(Dr.ph).length) { toast('Ajoute d’abord ta photo.'); return; }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(Dr.d) || Dr.d > todayISO() || Dr.d < '2000-01-01') { toast('Vérifie la date de la photo.'); return; }
  if (Dr.kg.trim() && !(kg > 40 && kg < 300)) { toast('Vérifie ton poids.'); return; }
  const moved = !!Dr.d0 && Dr.d0 !== Dr.d; const there = !Dr.d0 || moved ? stepPh(Dr.d) : {};   // des photos déjà rangées à la date choisie ?
  if (Object.keys(there).length) {
    if (moved) { toast('Tu as déjà une photo à cette date. Choisis une autre date.'); return; }
    if (!confirm('Tu as déjà une photo le ' + dShort(Dr.d) + yr(Dr.d) + '. La remplacer ?')) return;
    Object.values(there).forEach(phDrop);
  }
  if (Dr.d0) { const before = stepPh(Dr.d0); Object.keys(before).forEach((k) => { if (before[k] !== Dr.ph[k]) phDrop(before[k]); }); }   // photo remplacée : l'ancienne est supprimée partout
  const keep = stepRec(Dr.d0 || Dr.d);
  if (moved) S.steps[Dr.d0] = { date: Dr.d0, del: true, ph: {}, at: now };
  S.steps[Dr.d] = { date: Dr.d, note: keep ? keep.note || '' : '', ph: Object.assign({}, Dr.ph), at: now };
  if (kg != null) { S.weights[Dr.d] = { kg: r1(kg), at: now }; S.dirtyW[Dr.d] = 1; }
  stepDraft = null; closeSheet(); changed(false); phFlush(); toast('📸 Photo enregistrée');
}
function delStep(d) {   // la photo seulement : la pesée de ce jour-là, s'il y en a une, reste dans « Poids »
  dropDraft(); Object.values(stepPh(d)).forEach(phDrop); S.steps[d] = { date: d, del: true, ph: {}, at: Date.now() };
  closeSheet(); changed(false); phFlush(); toast('Photo supprimée');
}
function stepView(d) {
  const ph = stepPh(d); const n = Object.keys(ph).length; if (!n) { wDraft = null; weighSheet(d); return; }
  const L = photoDates(); const i = L.indexOf(d); const prev = i > 0 ? L[i - 1] : null; const w = kgNear(d); const s = stepRec(d);
  const pics = POSES.filter(([k]) => ph[k]).map(([k, lab]) => `<figure class="phv${n === 1 ? ' one' : ''}" data-act="zoom" data-ph="${esc(ph[k])}">${phImg(ph[k])}${n > 1 ? `<figcaption>${lab}</figcaption>` : ''}</figure>`).join('');
  sheet((i === 0 ? 'Départ · ' : '') + longDate(d) + yr(d), `
    ${s && s.q ? '<p class="hint dq">📅 Vérifie la date de cette photo : si ce n’est pas la bonne, touche « Changer la date » plus bas.</p>' : ''}
    ${n > 1 ? `<div class="phrow">${pics}</div>` : pics}
    ${w || (s && s.note) ? `<div class="stepv">${w ? `<div class="kgv"><b>${fr(w.kg)}</b><small>kg${w.d !== d ? ' · pesée du ' + esc(dShort(w.d)) : ''}</small></div>` : ''}${s && s.note ? `<p class="note">« ${esc(s.note)} »</p>` : ''}</div>` : ''}
    ${prev ? bilanHtml(prev, d, 'Depuis la photo du ' + dShort(prev) + yr(prev)) : ''}
    ${L.length > 1 ? btn('wide', 'cmp', i === 0 ? '↔ Comparer avec ma dernière photo' : '↔ Comparer avec mon départ', ` data-d="${d}"`) : ''}
    ${btn('wide', 'step-edit', '✏️ Changer la date, le poids ou la photo', ` data-d="${d}"`)}`);
  hydrate($('#sheet'));
}
function zoom(id) {
  let z = $('#zoom'); if (!z) { z = document.createElement('div'); z.id = 'zoom'; z.className = 'zoom'; z.dataset.act = 'zoom-x'; document.body.appendChild(z); }
  z.innerHTML = phImg(id); z.hidden = false; hydrate(z);
}
/* Son objectif : l'image qu'il range lui-même à la fin de la ligne. Ouverte, elle s'affiche à côté de sa dernière photo. */
function refSheet(k) {
  if (k !== 'objectif' && k !== 'etape1') return; const G = goalList().find((x) => x[0] === k) || [k, 'Objectif'];
  const r = (S.refs || {})[k]; const has = !!(r && r.ph); const L = photoDates(); const last = L[L.length - 1]; const lp = last ? mainPh(last) : '';
  sheet((k === 'objectif' ? '🏁' : '🎯') + ' Mon ' + G[1].toLowerCase(), `${has ? (lp ? `<div class="cmp2"><figure data-act="zoom" data-ph="${esc(lp)}">${phImg(lp)}<figcaption>Ta dernière photo · ${esc(dShort(last) + yr(last))}</figcaption></figure><figure data-act="zoom" data-ph="${esc(r.ph)}">${phImg(r.ph)}<figcaption>${G[1]}</figcaption></figure></div>`
      : `<figure class="phv one" data-act="zoom" data-ph="${esc(r.ph)}">${phImg(r.ph)}</figure><p class="hint">Quand tu auras ajouté une photo de toi, elle s’affichera ici, à côté de ton objectif.</p>`)
    : '<p class="hint">Choisis dans ta galerie l’image du physique que tu vises. Elle reste à la fin de ta ligne de photos. Elle est privée, comme les autres.</p>'}
    <label class="btn big${has ? '' : ' pri'}">📷 ${has ? 'Changer l’image' : 'Choisir l’image'}<input class="vh" type="file" accept="image/*" data-file="ref" data-k="${k}"></label>
    ${has ? btn('wide del', 'ref-del', '🗑 Retirer cette image', ` data-k="${k}"`) : ''}`);
  hydrate($('#sheet'));
}
function setRef(k, patch) { const R = Object.assign({}, S.refs || {}); R[k] = Object.assign({}, R[k], patch); R.at = Date.now(); S.refs = R; }
/* Comparer en grand : deux photos côte à côte, puis au curseur. */
let cmp = null;
function cmpOpts() {
  const o = []; const L = photoDates();
  L.forEach((d, i) => { const ph = stepPh(d); const w = kgNear(d); o.push({ key: d, lab: (i === 0 ? 'Départ · ' : '') + dShort(d) + yr(d) + (w ? ' · ' + fr(w.kg) + ' kg' : ''), ph: (pose) => ph[pose] || ph.face || ph.profil || ph.dos }); });
  goalList().forEach(([k, lab]) => { const r = (S.refs || {})[k]; if (r && r.ph) o.push({ key: 'ref:' + k, lab, ph: () => r.ph }); });
  return o;
}
function cmpSheet(a, b) {
  const O = cmpOpts(); if (O.length < 2) { sheet('Comparer', '<p class="hint">Il faut deux photos pour comparer.</p>'); return; }
  const dated = O.filter((x) => x.key.indexOf('ref:') !== 0);
  if (!cmp) cmp = { a: (dated[0] || O[0]).key, b: (dated[dated.length - 1] || O[O.length - 1]).key, pose: 'face', x: 50 };
  if (a) cmp.a = a; if (b) cmp.b = b;
  if (!O.some((x) => x.key === cmp.a)) cmp.a = O[0].key;
  if (!O.some((x) => x.key === cmp.b) || cmp.b === cmp.a) cmp.b = (O.slice().reverse().find((x) => x.key !== cmp.a) || O[0]).key;
  const A = O.find((x) => x.key === cmp.a); const B = O.find((x) => x.key === cmp.b); const poses = dated.some((x) => Object.keys(stepPh(x.key)).length > 1);
  const sel = (k, cur) => `<select data-in="cmp-${k}" aria-label="${k === 'a' ? 'Avant' : 'Après'}">${O.map((x) => `<option value="${esc(x.key)}"${x.key === cur ? ' selected' : ''}>${esc(x.lab)}</option>`).join('')}</select>`;
  sheet('Comparer', `<div class="cmps">${sel('a', cmp.a)}<span>↔</span>${sel('b', cmp.b)}</div>
    ${poses ? `<div class="seg3">${POSES.map(([k, lab]) => `<button class="${cmp.pose === k ? 'on' : ''}" data-act="cmp-pose" data-k="${k}">${lab}</button>`).join('')}</div>` : ''}
    <div class="cmp2"><figure>${phImg(A.ph(cmp.pose))}<figcaption>${esc(A.lab)}</figcaption></figure><figure>${phImg(B.ph(cmp.pose))}<figcaption>${esc(B.lab)}</figcaption></figure></div>
    <h3 class="sub">Avant / après, au doigt</h3>
    <div class="cmpx" style="--x:${cmp.x}%">${phImg(B.ph(cmp.pose), 'a')}${phImg(A.ph(cmp.pose), 'b')}<i></i></div>
    <input class="rng" type="range" min="0" max="100" value="${cmp.x}" data-in="cmp-x" aria-label="Curseur avant / après">`);
  hydrate($('#sheet'));
}
/* ----- ⚖️ Poids : un bouton, la courbe, et chaque pesée s'ouvre (avec la photo de ce jour-là s'il y en a une) ----- */
function wchart() {   // ses pesées, rien d'autre ; chaque point s'ouvre
  const W = weights(); const X0 = 34; const X1 = 350; const Y0 = 14; const Y1 = 150; const ys = W.map((x) => x.kg); const lo = Math.floor(Math.min.apply(null, ys) - 1); const hi = Math.ceil(Math.max.apply(null, ys) + 1);
  const d0 = W[0].d; const span = Math.max(1, diffDays(d0, W[W.length - 1].d)); const x = (d) => X0 + (X1 - X0) * diffDays(d0, d) / span; const y = (kg) => Y1 - (Y1 - Y0) * (kg - lo) / (hi - lo);
  const step = (hi - lo) > 12 ? 5 : ((hi - lo) > 5 ? 2 : 1); let g = '';
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) g += `<line x1="${X0}" x2="${X1}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${X0 - 5}" y="${y(v) + 4}" class="gt" text-anchor="end">${v}</text>`;
  const pts = W.map((w) => `${x(w.d).toFixed(1)},${y(w.kg).toFixed(1)}`).join(' ');
  return `<svg class="chart" viewBox="0 0 360 170" role="img" aria-label="Tes pesées">${g}<polyline points="${pts}" class="wl"/>${W.map((w) => `<circle cx="${x(w.d).toFixed(1)}" cy="${y(w.kg).toFixed(1)}" r="4" class="wd"/><circle cx="${x(w.d).toFixed(1)}" cy="${y(w.kg).toFixed(1)}" r="15" class="hit" data-act="w-open" data-d="${w.d}"/>`).join('')}<text x="${X0}" y="166" class="gt">${esc(dShort(d0) + yr(d0))}</text><text x="${X1}" y="166" class="gt" text-anchor="end">${esc(dShort(W[W.length - 1].d) + yr(W[W.length - 1].d))}</text></svg>`;
}
let wDraft = null;   // { d, kg, kg0 : ce que la case contenait à l'ouverture, was : une pesée déjà notée qu'il a ouverte }
function weighSheet(d) {
  const t = todayISO();
  if (d || !wDraft) { const date = d || t; const w = S.weights[date]; const kg = w && Number.isFinite(w.kg) ? fr(w.kg) : ''; wDraft = { d: date, kg, kg0: kg, was: !!d && !!kg }; }
  const Dr = wDraft; const lw = lastWeight(); const ph = stepPh(Dr.d);
  const pics = Dr.was ? POSES.filter(([k]) => ph[k]).map(([k]) => `<figure class="phv" data-act="zoom" data-ph="${esc(ph[k])}">${phImg(ph[k])}</figure>`).join('') : '';
  sheet(Dr.was ? 'Pesée du ' + dShort(Dr.d) + yr(Dr.d) : 'Ma pesée', `
    ${pics ? `<div class="phrow sm">${pics}</div>` : ''}
    <label class="fld kgf">Mon poids (kg)<input data-in="w-kg" inputmode="decimal" autocomplete="off" placeholder="${lw ? esc(fr(lw.kg)) : ''}" value="${esc(Dr.kg)}"></label>
    ${Dr.was ? '' : `<label class="fld">Date<input type="date" data-in="w-d" value="${esc(Dr.d)}" max="${t}"></label>`}
    ${btn('pri big', 'w-save', 'Enregistrer')}${Dr.was ? btn('wide del', 'w-del', '🗑 Supprimer cette pesée', ` data-d="${Dr.d}"`) : ''}`);
  hydrate($('#sheet'));
}
function saveWeigh() {
  const Dr = wDraft; if (!Dr) return; const kg = num(Dr.kg);
  if (!(kg > 40 && kg < 300)) { toast('Vérifie ton poids.'); return; }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(Dr.d) || Dr.d > todayISO() || Dr.d < '2000-01-01') { toast('Vérifie la date.'); return; }
  S.weights[Dr.d] = { kg: r1(kg), at: Date.now() }; S.dirtyW[Dr.d] = 1; wDraft = null; closeSheet(); changed(false); toast('⚖️ Pesée enregistrée');
}
function delWeigh(d) { if (S.weights[d]) { delete S.weights[d]; S.dirtyW[d] = 1; } wDraft = null; closeSheet(); changed(false); toast('Pesée supprimée'); }
function weighView() {
  const W = weights(); const lw = W[W.length - 1]; const w = weighDue();
  const row = (x) => `<button class="stp1 w" data-act="w-open" data-d="${x.d}"><span><b>${esc(longDate(x.d) + yr(x.d))}</b>${Object.keys(stepPh(x.d)).length ? '<small>📷 photo ce jour-là</small>' : ''}</span><em>${fr(x.kg)}<i> kg</i></em></button>`;
  return `${lw ? `<div class="wnow"><b>${fr(lw.kg)}</b><i>kg</i><small>${esc(longDate(lw.d) + yr(lw.d))}</small></div>` : '<p class="lead">Une pesée tous les 10 jours. Tu notes ton poids, c’est tout.</p>'}
    ${btn((w.due ? 'pri ' : '') + 'big', 'w-new', '⚖️ Noter ma pesée')}
    ${lw ? `<p class="hint">${w.due ? 'C’est le moment : ta dernière pesée date du ' + esc(dShort(lw.d) + yr(lw.d)) + '.' : 'Prochaine pesée : ' + esc(longDate(w.next).toLowerCase() + yr(w.next)) + '. Une tous les 10 jours.'}</p>` : ''}
    ${W.length > 1 ? wchart() : ''}
    ${W.length ? `<h3 class="sub">Toutes mes pesées</h3><div class="steps">${W.slice().reverse().map(row).join('')}</div>` : ''}`;
}

/* ----- Mes perfs : une carte par exercice clé (force) et par course, avec sa courbe, son record, sa tendance ----- */
const KEYX = ['chin', 'dips', 'pushup', 'bench', 'latpull', 'press'];
const RUNX = { 'B:run': ['Sortie longue', 'km'] };   // v8 : la sortie longue du samedi (son historique d'avant est repris)
let EXM = null;
function exMap() { if (!EXM) { EXM = {}; D.sessions.forEach((s) => s.blocks.forEach((b) => (b.ex || []).forEach((e) => { if (!e.ref && !EXM[e.id]) EXM[e.id] = e; }))); } return EXM; }
function sum(a) { return a.reduce((s, v) => s + v, 0); }
/* Valeur d'une séance, pour savoir si ça monte : la charge d'abord, puis les répétitions par série. */
function sc(x) { return (x.kg || 0) * 1000 + (x.reps && x.reps.length ? 10 * sum(x.reps) / x.reps.length : 0); }
function perfName(id) { return RUNX[id] ? RUNX[id][0] : (exMap()[id] ? exMap()[id].name.split(',')[0] : id); }
function perfTxt(id, x) { if (RUNX[id]) return kgTxt(x.reps[0]) + ' ' + RUNX[id][1]; const e = exMap()[id]; return (e && e.kg && x.kg ? kgTxt(x.kg) + ' kg × ' : '') + compact(x.reps); }
function trend(h) { if (h.length < 2) return null; const l = h.slice(-3); const a = sc(l[0]); const b = sc(l[l.length - 1]); return b > a ? ['📈 en progrès', 'ok'] : (b === a ? ['➖ stable', ''] : ['⚠️ à relancer', 'no']); }
function spark(vals, big) {
  if (vals.length < 2) return ''; const lo = Math.min.apply(null, vals); const hi = Math.max.apply(null, vals); const W = big ? 340 : 96; const H = big ? 90 : 34; const p = big ? 8 : 4;
  const x = (i) => p + (W - 2 * p) * i / (vals.length - 1); const y = (v) => (hi === lo ? H / 2 : H - p - (H - 2 * p) * (v - lo) / (hi - lo));
  return `<svg class="spark${big ? ' big' : ''}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><polyline points="${vals.map((v, i) => x(i).toFixed(1) + ',' + y(v).toFixed(1)).join(' ')}"/>${(big ? vals : vals.slice(-1)).map((v, j) => { const i = big ? j : vals.length - 1; return `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="${big ? 3.5 : 3}"/>`; }).join('')}</svg>`;
}
function pcard(id) {
  const h = histOf(id); const last = h[h.length - 1]; const tr = trend(h);
  return `<button class="pcard" data-act="perf" data-x="${esc(id)}"><span><b>${esc(perfName(id))}</b><small>${last ? esc(perfTxt(id, last)) + ' · ' + esc(dShort(last.d)) : 'pas encore noté'}</small>${tr ? `<i class="trd ${tr[1]}">${tr[0]}</i>` : ''}</span>${spark(h.map(sc))}</button>`;
}
function otherPerfs() { return Object.keys(S.hist || {}).filter((id) => histOf(id).length && exMap()[id] && !KEYX.includes(id)); }
function perfsBlock() {
  const others = otherPerfs();
  return `<section class="pblk"><h2>💪 Mes perfs</h2>
    <h3 class="sub">Force</h3><div class="pcards">${KEYX.filter((id) => exMap()[id]).map(pcard).join('')}</div>
    <h3 class="sub">Course</h3><div class="pcards">${Object.keys(RUNX).map(pcard).join('')}</div>
    ${others.length ? btn('wide', 'perf-all', 'Tous mes exercices (' + others.length + ' de plus)') : ''}
    <p class="hint">Pendant la séance, touche ✓ sur un exercice : c’est noté, et l’objectif monte la fois suivante.</p></section>`;
}
function perfSheet(id) {
  const h = histOf(id); const e = exMap()[id]; const pb = S.best[id] || {}; const tr = trend(h); const n = h.length;
  const next = e ? goalOf(e, addDays(todayISO(), 1), false).goal : '';
  const rows = h.slice().reverse().map((x) => `<div><b>${esc(dShort(x.d) + yr(x.d))}</b><span>${esc(perfTxt(id, x))}${x.f === 0 ? ' · pas tout' : ''}</span></div>`).join('');
  const lv = LV.find((x) => x[2] === id);
  sheet(perfName(id), `${n > 1 ? spark(h.map(sc), true) : ''}
    <div class="kp3">${tr ? `<div><b>${tr[0]}</b><span>tendance</span></div>` : ''}${pb.kg != null ? `<div><b>🏆 ${kgTxt(pb.kg)} kg</b><span>record</span></div>` : (pb.reps != null ? `<div><b>🏆 ${pb.reps}</b><span>record d’affilée</span></div>` : '')}<div><b>${n}</b><span>séance${n > 1 ? 's' : ''} notée${n > 1 ? 's' : ''}</span></div></div>
    ${next ? `<p class="goal">🎯 Prochain objectif : <b>${esc(next)}</b></p>` : ''}${lv ? `<p class="hint">Objectif du niveau : ${lv[0] === 'km' ? kgTxt(lvlRow(lvl().n)[lv[0]]) : lvlRow(lvl().n)[lv[0]]} · ${esc(projTxt(lv[0], lv[2], lvlRow(lvl().n)[lv[0]]))}</p>` : ''}
    ${rows ? `<h3 class="sub">Toutes mes séances</h3><div class="qhist">${rows}</div>` : '<p class="hint">Pas encore de séance notée ici. Touche ✓ pendant la séance.</p>'}`);
}
function perfAllSheet() { sheet('Tous mes exercices', `<div class="pcards">${otherPerfs().map(pcard).join('')}</div>`); }

/* ----- Ma feuille de route : niveau, blocs d'un mois, dates des tests, « à ce rythme », bilans ----- */
const LV = [['pl', 'Tractions', 'chin'], ['pu', 'Pompes', 'pushup'], ['dips', 'Dips', 'dips'], ['km', 'Sortie longue (km)', 'B:run']];
function lvPts(k, hid) {   // ce qu'il a fait de mieux, jour par jour : ses séries et ses tests
  const by = {}; if (k !== 'pu') histOf(hid).forEach((x) => { by[x.d] = Math.max(by[x.d] || 0, Math.max.apply(null, x.reps)); });   // pompes : seul un maximum d'affilée compte
  ((S.maxes && S.maxes.hist) || []).forEach((m) => { if (m[k] != null) by[m.d] = Math.max(by[m.d] || 0, m[k]); });
  return Object.keys(by).sort().map((d) => ({ d, v: by[d] }));
}
/* Droite qui passe au mieux par ses 8 dernières séances → le jour où elle atteint l'objectif. Performances uniquement. */
function projDate(pts, target) {
  const p = pts.slice(-8); if (p.length < 3) return { st: 'few', n: 3 - p.length };
  const last = p[p.length - 1]; const x0 = parseISO(p[0].d) / 864e5; const xs = p.map((q) => parseISO(q.d) / 864e5 - x0); const ys = p.map((q) => q.v); const n = p.length; const mx = sum(xs) / n; const my = sum(ys) / n;
  let a = 0; let b = 0; xs.forEach((x, i) => { a += (x - mx) * (ys[i] - my); b += (x - mx) * (x - mx); }); const slope = b > 0 ? a / b : 0;
  if (!(slope > 0)) return { st: 'flat' }; const days = Math.ceil((target - last.v) / slope); if (days > 540) return { st: 'far' };
  return { st: 'ok', date: addDays(last.d, Math.max(1, days)) };
}
function kmWeekOf(target) { const m = WK.monday(startDay()); for (let w = Math.max(1, weekNo()); w <= 60; w++) if (longKm(w) >= target) return WK.add(m, (w - 1) * 7); return null; }
function projTxt(k, hid, target) {
  if ((S.maxes[k] || 0) >= target) return '✅ objectif atteint';
  if (k === 'km') { const d = kmWeekOf(target); return d ? 'selon ton plan de course : semaine du ' + dShort(d) + yr(d) : ''; }
  const p = projDate(lvPts(k, hid), target);
  if (p.st === 'ok') return 'à ce rythme : vers le ' + dShort(p.date) + yr(p.date);
  if (p.st === 'few') return k === 'pu' ? 'ton maximum d’affilée se mesure au test (ou note-le ici en touchant la carte)' : 'encore ' + p.n + ' séance' + (p.n > 1 ? 's' : '') + ' notée' + (p.n > 1 ? 's' : '') + ' pour estimer la date';
  return p.st === 'far' ? 'encore loin : une rep de plus à chaque séance' : 'pas de progrès sur les dernières séances : à relancer';
}
/* Tests de niveau à venir. Le premier est en semaine 10 (avant le ramadan), puis des cycles de 12 semaines. */
function roadmap() {
  const out = []; const L = lvl(); let start = L.start; let test = L.test; let n = L.n;
  for (let i = 0; i < 4 && n <= D.levels.length; i++) { const tw = WK.add(start, (test - 1) * 7); out.push({ n, tw, row: lvlRow(n) }); start = WK.add(tw, 7); test = 12 + (isRamadan(start) ? 4 : 0); n++; }
  return out;
}
function blocksOf(L) { return [['Base', 1, 4, 'Technique propre, une rep de plus à chaque séance, course en course et marche.'], ['Volume', 5, 8, 'Tapis incliné plus long, une rep de plus partout, sortie du samedi plus longue.'], ['Intensité et test', 9, L.test, 'Charges plus lourdes, tapis plus pentu, puis le test de niveau.']].filter((b) => b[1] <= L.test); }
function roadBlock() {
  const L = lvl(); const w = Math.min(lvlWeek(), L.test); const R = roadmap(); const row = lvlRow(L.n); const m = S.maxes || {}; const blk = blocksOf(L); const cur = blk.findIndex((b) => w >= b[1] && w <= b[2]);
  const val = (k, v) => (k === 'km' ? kgTxt(v) : v);
  const bar = ([k, lab, hid]) => { const v = m[k] || 0; const t = row[k]; const pc = Math.max(4, Math.min(100, Math.round(100 * v / t)));
    return `<div class="lvb"><div><b>${lab}</b><span>${val(k, v)} / ${val(k, t)}</span></div><i><u style="width:${pc}%"></u></i><small>${esc(projTxt(k, hid, t))}</small></div>`; };
  return `<section class="pblk"><h2>🧭 Ma feuille de route</h2>
    <div class="blks">${blk.map((b, i) => `<div class="${i === cur ? 'on' : (i < cur ? 'ok' : '')}"><b>${b[0]}</b><span>sem. ${b[1]}${b[2] > b[1] ? ' à ' + b[2] : ''}</span></div>`).join('')}</div>
    <p class="hint">${cur >= 0 ? '<b>Ce mois-ci · ' + blk[cur][0] + '.</b> ' + esc(blk[cur][3]) + ' ' : ''}Semaine ${w} sur ${L.test}${isTestWeek() ? ' : c’est la semaine du test 🧪' : ''}.</p>
    <button class="card lvl" data-act="maxes"><div class="lv1"><b>Niveau ${L.n} · ${esc(row.name)}</b><em>test : sem. du ${esc(dShort(R[0].tw))}</em></div>${LV.map(bar).join('')}<small>Touche pour mettre tes chiffres à jour. 4 objectifs sur 5 au test : niveau ${row.to}.</small></button>
    <div class="road">${R.map((r, i) => `<div><i>${i === 0 ? '👉' : '·'}</i><span><b>Test du niveau ${r.n}</b>${esc(r.row.pl + ' tractions · ' + r.row.pu + ' pompes · ' + r.row.dips + ' dips · ' + kgTxt(r.row.km) + ' km')}</span><em>${i === 0 ? '' : 'vers le '}${esc(dShort(r.tw) + yr(r.tw))}</em></div>`).join('')}</div>
    <p class="hint">Dates recalculées par l’appli : un test raté ajoute 3 semaines.</p>
    <h3 class="sub">Mes bilans</h3><div class="row4">${[[10, '10 jours'], [30, '1 mois'], [90, '3 mois'], [180, '6 mois']].map(([n, l]) => btn('', 'bilan', l, ` data-n="${n}"`)).join('')}</div>
    ${historyBox()}</section>`;
}
/* Ce qu'il a fait entre deux dates (« from » exclu, « to » inclus). */
function bilan(from, to) {
  const log = doneLog().filter((e) => e.date > from && e.date <= to); const fun = funList().filter((f) => f.date > from && f.date <= to).length + log.filter((e) => e.alt).length;
  const r = { sessions: log.filter((e) => !e.alt).length, fun, km: r1(log.reduce((a, e) => a + (+e.km || 0), 0)), up: 0, same: 0, down: 0, ups: [] };
  Object.keys(S.hist || {}).forEach((id) => { const h = histOf(id); const inP = h.filter((x) => x.d > from && x.d <= to); if (!inP.length) return; const before = h.filter((x) => x.d <= from); const a = before.length ? before[before.length - 1] : inP[0]; const b = inP[inP.length - 1]; if (a === b) return;
    const c = sc(b) - sc(a); if (c > 0) { r.up++; r.ups.push(id); } else if (c < 0) r.down++; else r.same++; });
  return r;
}
function bilanHtml(from, to, title) {
  const B = bilan(from, to); const bits = [`🏋️ <b>${B.sessions}</b> séance${B.sessions > 1 ? 's' : ''}`];
  if (B.fun) bits.push(`⚽ <b>${B.fun}</b> sport${B.fun > 1 ? 's' : ''} plaisir`); if (B.km) bits.push(`🏃 <b>${kgTxt(B.km)}</b> km`);
  bits.push(`📈 <b>${B.up}</b> exercice${B.up > 1 ? 's' : ''} en hausse`); if (B.same) bits.push(`➖ <b>${B.same}</b> tenu${B.same > 1 ? 's' : ''}`);
  return `<div class="bil"><h3 class="sub">${esc(title)}</h3><p>${bits.join(' · ')}</p>${B.ups.length ? `<small>En hausse : ${esc(B.ups.slice(0, 6).map(perfName).join(', '))}</small>` : ''}</div>`;
}
function bilanSheet(n) {
  const t = todayISO(); const from = addDays(t, -n); const title = { 10: 'Bilan des 10 jours', 30: 'Bilan du mois', 90: 'Bilan des 3 mois', 180: 'Bilan des 6 mois' }[n] || 'Bilan';
  const L = stepDates().filter((d) => Object.keys(stepPh(d)).length); const inP = L.filter((d) => d >= from); const a = n >= 180 ? L[0] : inP[0]; const b = L[L.length - 1];
  const fig = (d) => { const ph = stepPh(d); const w = S.weights[d]; return `<figure>${phImg(ph.face || ph.profil || ph.dos)}<figcaption>${esc(dShort(d) + yr(d))}${w ? ' · ' + fr(w.kg) + ' kg' : ''}</figcaption></figure>`; };
  const pics = a && b && a !== b ? `<div class="cmp2">${fig(a)}${fig(b)}</div>` : '<p class="hint">Deux photos dans la période, et ton avant / après s’affiche ici.</p>';
  const rows = KEYX.concat(Object.keys(RUNX)).map((id) => { const h = histOf(id); const inQ = h.filter((x) => x.d > from); if (!inQ.length) return ''; const prev = h.filter((x) => x.d <= from).slice(-1)[0] || inQ[0]; const last = inQ[inQ.length - 1];
    return `<div><b>${esc(perfName(id))}</b><span>${prev !== last ? esc(perfTxt(id, prev)) + ' → ' : ''}<u>${esc(perfTxt(id, last))}</u></span></div>`; }).join('');
  const row = lvlRow(lvl().n); const weak = LV.map(([k, lab]) => ({ lab, r: (S.maxes[k] || 0) / row[k], v: S.maxes[k] || 0, t: row[k], k })).sort((x, y) => x.r - y.r)[0];
  sheet(title, `${bilanHtml(from, t, 'Depuis le ' + dShort(from) + yr(from))}${pics}
    ${rows ? `<h3 class="sub">Force et course</h3><div class="qhist perfq">${rows}</div>` : '<p class="hint">Pas encore de perf notée sur la période.</p>'}
    ${n >= 30 && weak && weak.r < 1 ? `<div class="axe"><b>🎯 L’axe de la suite : ${esc(weak.lab.toLowerCase())}</b><span>${weak.k === 'km' ? kgTxt(weak.v) : weak.v} sur ${weak.k === 'km' ? kgTxt(weak.t) : weak.t} pour le niveau ${row.to}. C’est là que tu as le plus à gagner : ne saute aucune séance qui le travaille.</span></div>` : ''}`);
  hydrate($('#sheet'));
}
function historyBox() {
  const t = todayISO(); const p = P(); if (!p) return '';
  const start = WK.monday(p.startDate); const out = []; let m = WK.add(WK.monday(t), -7);
  for (let i = 0; i < 8 && m >= start; i++, m = WK.add(m, -7)) {
    const Wm = weekOf(m); const fun = funCount(m, WK.add(m, 6));
    out.push(`<div><b>${Wm.count}/5${Wm.bonusDone ? ' ⭐' : ''}</b><span>sem. du ${esc(dShort(m))}${Wm.left.length ? ' · pas faites : ' + esc(Wm.left.map((x) => sess(x).short).join(', ')) : ' · complète ✅'}${fun ? ' · ' + fun + ' sport' + (fun > 1 ? 's' : '') + ' plaisir' : ''}</span></div>`);
  }
  return out.length ? `<h3 class="sub">Semaines passées</h3><div class="qhist">${out.join('')}</div>` : '';
}
function kmWeek(date) { const m = WK.monday(date || todayISO()); const e = WK.add(m, 6); return r1(doneLog().filter((x) => x.date >= m && x.date <= e).reduce((a, x) => a + (+x.km || 0), 0)); }
/* L'écran Progrès : trois vues, une seule à la fois. Il arrive toujours sur ses photos. */
let pview = 'photos';
const PVIEWS = [['photos', '📸 Photos'], ['poids', '⚖️ Poids'], ['perfs', '💪 Perfs']];
function renderWeight() {
  const el = $('#tab-weight'); if (!P()) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="bh"><h1>Mes progrès</h1></div>
    <div class="seg3 pv">${PVIEWS.map(([k, lab]) => `<button class="${pview === k ? 'on' : ''}" data-act="pview" data-k="${k}">${lab}</button>`).join('')}</div>
    ${pview === 'perfs' ? perfsBlock() + roadBlock() : `<section class="pblk">${pview === 'poids' ? weighView() : photosView()}</section>`}`;
  hydrate(el);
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
/* Séance déjà notée ce jour-là : on la rouvre avec ce qu'il avait mis, pour corriger sans rien fausser. */
function refill(A) {
  const pl = plan(A.sids, A.date);
  allEx(pl).forEach((e) => { if (e.ref) return; const x = histOf(e.id).find((q) => q.d === A.date); if (!x) return;
    if (isTracked(e)) A.sets[e.id] = x.reps.slice(); A.ok[e.id] = x.f === 0 && !isTracked(e) ? 2 : 1; if (e.kg && x.kg > 0) A.kg[e.id] = kgTxt(x.kg); });
  pl.blocks.filter((b) => b.t === 'run').forEach((b) => { const k = b.sid + ':run'; const x = histOf(k).find((q) => q.d === A.date); if (!x) return; A.ok[k] = true; if (b.run.t === 'long') A.km = kgTxt(x.reps[0]); else A.runReps = String(x.reps[0]); });
}
function startPlayer(sids, date, extra) {
  const d = date || todayISO(); const ids = Array.isArray(sids) ? sids : String(sids).split(',');
  const same = S.active && S.active.v4 && S.active.date === d && S.active.sids.join() === ids.join() && !!S.active.extra === !!extra;
  if (!same) { stash(); S.active = { v4: true, id: 'l-' + d + '-' + uid(), sids: ids, date: d, startedAt: Date.now(), ok: {}, sets: {}, kg: {}, km: '', runReps: '', test: {} }; if (extra) S.active.extra = true; refill(S.active); }
  if (!S.active.sets) S.active.sets = {}; if (!S.active.kg) S.active.kg = {}; if (!S.active.test) S.active.test = {};
  Player.on = true; Player.sel = null; Player.pl = plan(ids, d); endedView = false; $('#toast').hidden = true;
  saveLocal(); summary(); closeSheet();
  $('#player').hidden = false; document.body.classList.add('locked'); drawPlayer(); $('#player').scrollTop = 0;
}
function chk(k, A) { return `<button class="chk${A.ok[k] ? ' on' : ''}" data-act="x-ok" data-k="${esc(k)}" aria-label="Fait">✓</button>`; }
/* Une touche par exercice : ✓ fait comme prévu (l'objectif montera) → ½ pas tout (même objectif la prochaine fois) → rien. */
function tri(k, A) { const v = A.ok[k]; return `<button class="chk${v === 2 ? ' half' : (v ? ' on' : '')}" data-act="x-ok" data-k="${esc(k)}" data-tri="1" aria-label="Fait comme prévu">${v === 2 ? '½' : '✓'}</button>`; }
function doseTxt(e) { return e.n + ' × ' + (e.lo === e.hi ? e.lo : e.lo + '–' + e.hi) + (e.per ? ' ' + e.per : ''); }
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
  let h = `<div class="exh">${wg(e.pic)}<div class="exm">${tag ? `<i class="tag">${tag}</i>` : ''}<b>${esc(e.name)}</b><span class="dose">${esc(dose)}</span></div>${ro || tr ? '' : (e.ref ? chk(e.id, A) : tri(e.id, A))}</div>`;
  if (!e.ref && e.goal) h += `<p class="goal">🎯 <b>${esc(e.goal)}</b>${e.last ? `<i>Dernière fois : ${esc(e.last)}</i>` : ''}${e.stuck ? `<i class="stk">⚠️ ${esc(e.stuck)}</i>` : ''}</p>`;
  if (!ro && !tr && !e.ref && e.kg) {   // charge : il la tape une fois, elle revient toute seule ensuite
    const L = lastOf(e.id, A.date); const kgv = A.kg[e.id] != null ? A.kg[e.id] : (e.gkg != null ? kgTxt(e.gkg) : (L && L.kg > 0 ? kgTxt(L.kg) : ''));
    h += `<label class="kgin one">Charge (${esc(e.kgl || 'kg')})<input data-in="kg" data-x="${esc(e.id)}" inputmode="decimal" placeholder="?" value="${esc(kgv)}"></label>`;
  }
  h += `<p class="cue">${esc(e.cue)}</p>`;
  const h4 = e.ref ? [] : histOf(e.id).slice(-4); if (h4.length > 1) h += `<p class="evo">📈 ${h4.map((x) => esc((e.kg && x.kg ? kgTxt(x.kg) + ' kg × ' : '') + compact(x.reps))).join(' → ')}</p>`;
  return h;
}
/* Les cases à toucher : une par série (ou par tour dans un superset, les deux exercices l'un sous l'autre). */
function trackPanel(list, A, sup, all) {
  if (!list.length) return '';
  const sel = Player.sel; const se = sel ? list.find((e) => e.id === sel.x) : null;
  const rows = list.map((e) => {
    const sets = A.sets[e.id] || []; const n = Math.max(e.n, sets.length);
    const bx = Array.from({ length: n }, (_, i) => { const v = sets[i];
      return `<button class="sb${v != null ? ' on' : ''}${se === e && sel.i === i ? ' sel' : ''}" data-act="set-tap" data-x="${esc(e.id)}" data-i="${i}" aria-label="${esc(e.name)}, série ${i + 1}"><b>${v != null ? v : setTarget(e, i, A)}</b><i>${v != null ? '✓' : i + 1}</i></button>`; }).join('');
    const kgv = A.kg[e.id] != null ? A.kg[e.id] : (e.gkg != null ? kgTxt(e.gkg) : (S.loads[e.id] && S.loads[e.id].kg > 0 ? kgTxt(S.loads[e.id].kg) : ''));
    return `<div class="rrow">${sup ? `<span class="rl"><i class="tag">${e.tag}</i>${esc(e.name.split(',')[0])}</span>` : ''}${e.kg ? `<label class="kgin">Charge (${esc(e.kgl || 'kg')})<input data-in="kg" data-x="${esc(e.id)}" inputmode="decimal" placeholder="?" value="${esc(kgv)}"></label>` : ''}<div class="sets" style="--n:${Math.min(8, Math.max(5, n))}">${bx}</div></div>`;
  }).join('');
  const ids = esc(list.map((e) => e.id).join(',')); const full = all || list; const fids = esc(full.map((e) => e.id).join(',')); const open = full.some((e) => !exOn(e, A));
  const cur = se ? (A.sets[se.id] || [])[sel.i] : null;
  const st = se ? `<div class="sst"><span>${sup ? se.tag + ' · tour ' : 'Série '}${sel.i + 1}</span><button data-act="set-adj" data-x="${esc(se.id)}" data-v="-1" aria-label="Moins">−</button><b>${cur != null ? cur : '–'}</b><button data-act="set-adj" data-x="${esc(se.id)}" data-v="1" aria-label="Plus">+</button><button class="clr" data-act="set-clr" data-x="${esc(se.id)}">effacer</button></div>` : '';
  return `<div class="rounds">${sup ? '<p class="rh">Coche tes tours</p>' : ''}${rows}${st}
    <div class="fillr"><button class="addb" data-act="set-add" data-xs="${ids}">＋ ${sup ? 'un tour' : 'une série'}</button>${open ? `<button class="fillb" data-act="x-fill" data-xs="${fids}">✓ Tout fait comme prévu</button>` : '<span class="alld">✓ Tout est noté</span>'}</div>
    ${S.prefs.hintSets ? '' : '<p class="hint2">Touche une case après chaque série : le chiffre prévu est déjà dedans. Retouche-la pour le corriger.</p>'}</div>`;
}
function blockOf(id) { return Player.pl.blocks.find((b) => b.t === 'force' && b.ex.some((x) => x.id === id)); }
function exOf(id) { const b = blockOf(id); return b ? b.ex.find((x) => x.id === id) : null; }
function redraw(id) {
  const b = blockOf(id); const el = b ? document.querySelector('#player [data-b="' + b.id + '"]') : null;
  if (el) el.outerHTML = blockHtml(b, S.active, Player.pl, false); else drawPlayer();
}
/* Enregistre ce qui a été noté (à la fin de la séance, ou si elle est restée ouverte). */
/* Perf notée avec une ancienne version (une seule ligne, sans historique) → premier point de l'historique. */
function legacyHist(id, before) {
  const L = S.loads[id]; if (!L || !Array.isArray(L.reps) || !L.reps.length || histOf(id).length || (L.d && L.d >= before)) return;
  const d0 = L.d || (L.at > 1e12 ? new Date(L.at).toISOString().slice(0, 10) : ''); const e = { d: d0 && d0 < before ? d0 : addDays(before, -1), kg: L.kg || 0, reps: L.reps.slice() }; if (L.full === false) e.f = 0;
  S.hist[id] = { list: [e], at: 1 };
}
function runDone(A, b) {   // ce qu'il a couru : ce qu'il a tapé, sinon l'objectif du jour s'il a coché ✓
  const k = b.sid + ':run'; const km = numIn(A.km); const rr = parseInt(A.runReps, 10); const ok = !!(A.ok && A.ok[k]);
  if (b.run.t === 'long') return km != null && km > 0 ? km : (ok && b.goal && b.goal.km > 0 ? b.goal.km : null);
  return Number.isFinite(rr) && rr > 0 ? rr : (ok && b.goal && b.goal.n > 0 ? b.goal.n : null);
}
/* → { recs: records battus, up / same / down : exercices en hausse, tenus, en dessous par rapport à la séance d'avant } */
function savePerf(A, pl) {
  const now = Date.now(); const recs = []; const up = {}; const MK = { chin: 'pl', pushup: 'pu', dips: 'dips' }; const res = { recs, up: 0, same: 0, down: 0 }; if (!S.hist) S.hist = {};
  const keep = (id, entry) => {   // une ligne par exercice et par jour ; tout l'historique est gardé
    legacyHist(id, A.date);
    const before = histOf(id).filter((x) => x.d < A.date); const prev = before[before.length - 1];
    const list = histOf(id).filter((x) => x.d !== A.date).concat([entry]).sort((a, b) => (a.d < b.d ? -1 : (a.d > b.d ? 1 : 0)));
    S.hist[id] = { list, at: now }; if (prev) { const c = sc(entry) - sc(prev); if (c > 0) res.up++; else if (c < 0) res.down++; else res.same++; }
    return list[list.length - 1];
  };
  allEx(pl).forEach((e) => {
    if (e.ref) return; let reps = (A.sets && A.sets[e.id] || []).filter((x) => x != null); const okv = A.ok && A.ok[e.id]; const L0 = lastOf(e.id, A.date); let part = false;
    if (!reps.length || !isTracked(e)) {
      if (okv === 2) { if (!L0) return; reps = L0.reps.slice(); part = true; }   // « pas tout » : même objectif la prochaine fois
      else if (okv && e.nums && e.nums.length) reps = e.nums.slice(0, e.n);   // ✓ fait comme prévu : l'objectif du jour est noté
      else if (!reps.length || !isTracked(e)) return;
    }
    let kg = e.kg ? numIn(A.kg && A.kg[e.id]) : 0;
    if (e.kg && kg == null) kg = e.gkg != null ? e.gkg : (L0 && L0.kg != null ? L0.kg : null);
    if (part) kg = e.kg ? L0.kg : 0;
    const mx = Math.max.apply(null, reps); const pb = S.best[e.id] || {};
    if (!part) {
      if (MK[e.id] && mx > (S.maxes[MK[e.id]] || 0)) up[MK[e.id]] = mx;
      if (e.kg && kg > 0) { if (pb.kg != null && kg > pb.kg) recs.push(e.name + ' : ' + kgTxt(kg) + ' kg'); if (pb.kg == null || kg > pb.kg) S.best[e.id] = { kg, at: now }; }
      else if (!e.kg) { if (pb.reps != null && mx > pb.reps) recs.push(e.name + ' : ' + mx + ' d’affilée'); if (pb.reps == null || mx > pb.reps) S.best[e.id] = { reps: mx, at: now }; }
    }
    const entry = { d: A.date, kg: e.kg ? kg : 0, reps }; if (part || reps.length < e.n) entry.f = 0;
    const top = keep(e.id, entry); S.loads[e.id] = { kg: top.kg, reps: top.reps, full: top.f !== 0, d: top.d, at: now };
  });
  pl.blocks.filter((b) => b.t === 'run').forEach((b) => {
    const k = b.sid + ':run'; const v = runDone(A, b); if (v == null) return;
    const L = Object.assign({}, S.loads[k]); if (b.run.t === 'long') L.km = v; else L.reps = v; L.at = now; S.loads[k] = L;
    keep(k, { d: A.date, kg: 0, reps: [v] });
    if (b.run.t === 'long' && v > (S.maxes.km || 0)) up.km = v;
  });
  const T = {}; Object.keys(CRIT).forEach((k) => { const v = numIn(A.test && A.test[k]); if (v != null && v > 0) T[k] = v; });
  if (Object.keys(up).length || Object.keys(T).length) {   // « Mes chiffres » suit ce qu'il fait vraiment, et chaque nouveau maximum est daté
    const m = S.maxes; const same = (m.hist || []).find((h) => h.d === A.date) || {};
    const hist = (m.hist || []).filter((h) => h.d !== A.date).concat([Object.assign({}, same, { d: A.date }, up, T)]).sort((a, b) => (a.d < b.d ? -1 : (a.d > b.d ? 1 : 0)));
    S.maxes = Object.assign({}, m, up, T, { at: now, hist });
  }
  return res;
}
function itemsHtml(items) {
  return `<div class="items">${items.map((x) => `<div class="it">${wg(x.pic, 'sm')}<span><b>${esc(x.name)}</b>${x.q ? `<em>${esc(x.q)}</em>` : ''}${x.cue ? `<small>${esc(x.cue)}</small>` : ''}</span></div>`).join('')}</div>`;
}
function blk(icon, title, sub, body, cls, right, id) { return `<section class="blk ${cls || ''}"${id ? ` data-b="${id}"` : ''}><h3><span>${icon}</span><b>${esc(title)}</b>${right || ''}</h3>${sub ? `<p class="bsub">${esc(sub)}</p>` : ''}${body}</section>`; }
function blockHtml(b, A, pl, ro) {
  if (b.t === 'force') {
    const tog = (e) => (ro || e.ref ? '' : `<button class="trkb" data-act="trk" data-x="${esc(e.id)}">${isTracked(e) ? '⭐ Série par série · revenir à une touche' : '☆ Noter série par série'}</button>`);
    const cls = (e) => 'ex' + (!ro && exOn(e, A) ? (A.ok[e.id] === 2 && !isTracked(e) ? ' half' : ' on') : '');
    if (!b.sup) return blk('🏋️', b.title, b.sub, b.ex.map((e) => `<div class="${cls(e)}" data-x="${esc(e.id)}">${exHead(e, A, ro)}${!ro && isTracked(e) ? trackPanel([e], A, false) : ''}${tog(e)}</div>`).join(''), '', '', b.id);
    const sub = b.n + ' tours · enchaîne ' + b.ex.map((e) => e.tag).join(' → ') + ' sans pause · repos ' + b.rest;
    return blk('🔁', (b.ex.length > 2 ? 'Triplé ' : 'Superset ') + b.L + ' · ' + b.title, sub,
      `<div class="pair">${b.ex.map((e) => `<div class="${cls(e)}" data-x="${esc(e.id)}">${exHead(e, A, ro, e.tag)}${tog(e)}</div>`).join('')}</div>${ro ? '' : (b.ex.some(isTracked) ? trackPanel(b.ex.filter(isTracked), A, true, b.ex) : (b.ex.some((e) => !exOn(e, A)) ? `<button class="fillb all" data-act="x-fill" data-xs="${esc(b.ex.map((e) => e.id).join(','))}">✓ Tout le superset fait comme prévu</button>` : '<span class="alld all">✓ Superset noté</span>'))}`, 'sup', '', b.id);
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
function custBan(pl) { const id = pl.ids[0]; return custOf(id) ? `<p class="ban cust">✏️ Séance réglée à ta façon par le coach. ${btn('lnk', 'cust-reset', '↺ Revenir à la séance d’origine', ` data-sid="${id}"`)}</p>` : ''; }
function sessionHtml(pl, A, ro) {
  let h = custBan(pl); let z = 0; const s = pl.s;
  if (pl.test && !ro && pl.tests.length) h += blk('🧪', 'Test de niveau', 'Volume réduit cette semaine. Après l’échauffement, donne ton maximum et note-le :', pl.tests.map((k) => `<label class="kgin">${esc(CRIT[k][0])} (${esc(CRIT[k][1])})<input data-in="test" data-x="${k}" inputmode="decimal" value="${esc(A.test[k] != null ? A.test[k] : '')}"></label>`).join(''), 'test');
  pl.blocks.forEach((b) => {
    if (b.z && b.z !== z) { z = b.z; h += `<div class="zone z${z}"><span>${z}</span><div><b>${z === 1 ? 'Salle poids du corps' : esc(s.z2 || 'Salle machines')}</b><small>${z === 1 ? 'Tu fais tout ce bloc ici, puis tu changes de salle une seule fois.' : 'Tu finis ici : plus aucun aller-retour.'}</small></div></div>`; }
    h += blockHtml(b, A, pl, ro);
  });
  return h;
}
function drawPlayer() {
  const A = S.active; const pl = Player.pl; const s = pl.s; const t = todayISO();
  let h = `<header class="phd"><button class="ib" data-act="p-quit" aria-label="Fermer">${IC.x}</button><div><small>${esc(A.extra ? 'Séance en plus' : (A.date === t ? 'Séance du jour' : longDate(A.date)))} · semaine ${pl.w} · niveau ${lvl().n}</small><h1>${esc(s.emoji + ' ' + s.name)}</h1></div><button class="ib painb" data-act="pain" aria-label="Douleur">⚠️</button></header>`;
  if (pl.deload) h += '<p class="ban">🌙 Semaine allégée : une série en moins partout. C’est voulu, c’est là que le corps progresse.</p>';
  if (pl.damp) h += pl.damp === 'upper' ? '<p class="ban">🧯 Deux séances du haut collées : une série en moins sur le haut, tes charges ne bougent pas.</p>' : '<p class="ban">🧯 Jambes collées à une autre séance de jambes ou à la course : une série en moins sur les jambes, tapis plus court.</p>';
  if (pl.ram) h += '<p class="ban">🌙 Ramadan : tes charges ne bougent pas, une série en moins. Fais ta séance à l’heure qui te va.</p>';
  if (pl.mod && MODS[pl.mod]) h += `<p class="ban">${MODS[pl.mod][0]} ${MODS[pl.mod][1]} (coach). ${MODS[pl.mod][2]}</p>`;
  h += beatHtml(pl);
  if (!S.prefs.hintTri) h += '<p class="hint2 tip">✓ = fait comme prévu : l’objectif monte la prochaine fois. Retouche pour « pas tout » (½). Sur les exercices ⭐, une case par série.</p>';
  h += sessionHtml(pl, A, false);
  h += `<div class="pfoot">${btn('pri big', 'p-finish', '✅ Séance faite')}</div><p class="credit">Dessins : Workout Guide (Bryl Lim, d’après Everkinetic), CC BY-SA 4.0, couleur modifiée.</p>`;
  $('#player').className = 'player'; $('#player').innerHTML = h;
}
const numIn = (v) => { const x = parseFloat(String(v == null ? '' : v).replace(',', '.')); return Number.isFinite(x) ? x : null; };
function finish() {
  const A = S.active; const pl = Player.pl; const now = Date.now(); const R = savePerf(A, pl); const recs = R.recs;
  const lr = pl.blocks.find((b) => b.t === 'run' && b.run.t === 'long'); const km = lr ? runDone(A, lr) : numIn(A.km);
  const same = doneLog().filter((e) => e.date === A.date && !!e.extra === !!A.extra); const prev = same.find((e) => (e.sids || [e.sid]).join() === A.sids.join() && !e.alt);
  if (!A.extra) same.forEach((e) => { if (e !== prev) { e.del = true; e.at = now; } });   // la séance du jour remplace celle qui était notée ; les séances « en plus » et les sports plaisir ne bougent jamais
  const id = prev ? prev.id : A.id;
  S.log[id] = { id, date: A.date, sid: A.sids[0], sids: A.sids, done: true, km: km || (prev && prev.km) || null, at: now }; if (A.extra) S.log[id].extra = true;
  if (!A.extra && S.ck[A.date] && S.ck[A.date].st === 'miss') S.ck[A.date] = { st: '', at: now };
  S.active = null; changed(true);
  const W = weekOf(A.date); endedView = true; const n = nActs(A.date, dayOf(A.date).D); const ov = R.up + R.same + R.down;
  $('#player').className = 'player ended';
  $('#player').innerHTML = `<div class="endv"><div class="burst">✓</div><h1>Séance faite</h1>
    ${recs.length ? `<div class="recs">${recs.map((r) => `<span>🏆 Record · ${esc(r)}</span>`).join('')}</div>` : ''}
    ${ov ? `<div class="ovr"><b>Surcharge</b><span>${R.up} exercice${R.up > 1 ? 's' : ''} en hausse${R.same ? ' · ' + R.same + ' tenu' + (R.same > 1 ? 's' : '') : ''}${R.down ? ' · ' + R.down + ' à reprendre' : ''}</span></div>` : ''}
    <div class="bravo"><b>${W.count}/5</b><span>${esc(weekMsg(W))}${n > 1 ? ' ' + n + ' séances ' + (A.date === todayISO() ? 'aujourd’hui' : 'ce jour-là') + '.' : ''}</span></div>
    <p class="coach">« ${esc(coachLine())} »</p>${btn('pri big', 'p-close', 'Fermer')}</div>`;
}
function closePlayer() { Player.on = false; $('#player').hidden = true; document.body.classList.remove('locked'); endedView = false; render(); }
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
  closeSheet(); changed(true); toast('C’est enregistré.');
}
async function share() {
  const name = (prompt('Prénom de ton ami ?', '') || '').trim();
  const url = location.origin + location.pathname + '?ami=' + encodeURIComponent(name || '1');
  const text = (name ? name + ', v' : 'V') + 'oici le programme Mon Programme. Ouvre le lien, mets ton poids, puis « Ajouter à l’écran d’accueil ».';
  try { if (navigator.share) { await navigator.share({ title: 'Mon Programme', text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('Lien copié.'); } catch (e) { prompt('Copie ce lien :', url); }
}

/* ===== Actions ===== */
/* Efface la séance DU JOUR (jamais une séance « en plus » ni un sport plaisir). */
function wipeDay(d) { const now = Date.now(); doneLog().filter((e) => e.date === d && !e.extra).forEach((e) => { e.del = true; e.at = now; }); }
function dropDraft() { if (!stepDraft) return; (stepDraft.fresh || []).forEach((id) => { PH.del(id); delete S.phUp[id]; }); stepDraft = null; saveLocal(); }   // saisie abandonnée : les photos choisies entre-temps ne restent nulle part
/* La séance que l'appli affichait ce jour-là, sans tenir compte de ce qui y est noté. */
function plannedFor(d) { const ck = Object.assign({}, S.ck); delete ck[d]; const T = WK.plan({ date: d, entries: entries().filter((e) => e.date !== d), ck, start: startDay(), raw: true }).today; return T && ['plan', 'catch', 'bonus'].includes(T.kind) ? T.sids[0] : ''; }
function logDay(d, sid, alt) { const id = 'm-' + d + '-' + uid(); S.log[id] = { id, date: d, sid, sids: [sid], done: true, manual: true, at: Date.now() }; if (alt) S.log[id].alt = alt; return id; }
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act; const A = S.active; const t = todayISO();
  switch (a) {
    case 'tab': tab = b.dataset.tab; closeSheet(); render(); scrollTo(0, 0); break;
    case 'close': if (!S.prefs.tour8) { S.prefs.tour7 = S.prefs.tour8 = true; saveLocal(); } dropDraft(); addDraft = null; wDraft = null; coach.view = ''; coach.ai = null; closeSheet(); if (Acc.on) pushSoon(); if (!Player.on) render(); break;
    case 'tour-ok': S.prefs.tour7 = S.prefs.tour8 = true; saveLocal(); closeSheet(); render(); break;
    case 'profile': profileSheet(); break;
    case 'share': share(); break;
    case 'go-agenda': location.href = 'index.html'; break;
    /* v7.1 · Progrès : ses trois vues, ses photos datées, son objectif, ses pesées, la comparaison */
    case 'pview': pview = b.dataset.k; renderWeight(); scrollTo(0, 0); break;
    case 'step-new': dropDraft(); stepSheet(); break;
    case 'step-more': if (stepDraft) { stepDraft.more = true; stepSheet(); } break;
    case 'step': stepView(b.dataset.d); break;
    case 'step-edit': dropDraft(); stepSheet(b.dataset.d); break;
    case 'step-save': saveStep(); break;
    case 'step-del': { const d = b.dataset.d; const n = Object.keys(stepPh(d)).length; if (!confirm('Supprimer ' + (n > 1 ? 'les ' + n + ' photos' : 'la photo') + ' du ' + dShort(d) + yr(d) + ' ?')) return; delStep(d); break; }
    case 'w-new': wDraft = null; weighSheet(); break;
    case 'w-open': wDraft = null; weighSheet(b.dataset.d); break;
    case 'w-save': saveWeigh(); break;
    case 'w-del': { const d = b.dataset.d; if (!confirm('Supprimer la pesée du ' + dShort(d) + yr(d) + ' ?')) return; delWeigh(d); break; }
    case 'zoom': zoom(b.dataset.ph); break;
    case 'zoom-x': b.hidden = true; b.innerHTML = ''; break;
    case 'ref': refSheet(b.dataset.k); break;
    case 'ref-del': { const k = b.dataset.k; const r = (S.refs || {})[k]; if (r && r.ph) phDrop(r.ph); setRef(k, { ph: '', cap: '' }); closeSheet(); changed(false); phFlush(); break; }
    case 'cmp': { cmp = null; const d = b.dataset.d || null; const L = photoDates(); if (d && L.length > 1 && d === L[0]) cmpSheet(d, L[L.length - 1]); else cmpSheet(null, d); break; }
    case 'cmp-pose': if (cmp) { cmp.pose = b.dataset.k; cmpSheet(); } break;
    /* v7 · perfs, bilans */
    case 'perf': perfSheet(b.dataset.x); break;
    case 'perf-all': perfAllSheet(); break;
    case 'bilan': bilanSheet(+b.dataset.n); break;
    /* v7 · deux séances le même jour : une séance en plus, un sport plaisir en plus ou à la place */
    case 'd-add': addDraft = { d: b.dataset.d, k: 'foot', name: '' }; addSheet(); break;
    case 'f-k': if (addDraft) { addDraft.k = b.dataset.k; addSheet(); } break;
    case 'f-plus': { const F = addDraft; if (!F) break; if (F.k === 'autre' && !F.name.trim()) { toast('Écris le nom du sport.'); break; } const id = 'f-' + F.d + '-' + uid();
      S.fun[id] = { id, date: F.d, k: F.k, name: F.k === 'autre' ? F.name.trim().slice(0, 30) : '', at: Date.now() }; addDraft = null; closeSheet(); changed(false); toast('✅ ' + funName(S.fun[id]) + ' ajouté.' + twoMsg(F.d)); break; }
    case 'f-place': { const F = addDraft; if (!F) break; if (F.k === 'autre' && !F.name.trim()) { toast('Écris le nom du sport.'); break; }
      wipeDay(F.d); const id = logDay(F.d, altSid(F.k, F.d), F.k); if (F.k === 'autre') S.log[id].name = F.name.trim().slice(0, 30); S.ck[F.d] = { st: '', at: Date.now() }; if (A && A.date === F.d && !A.extra) S.active = null;
      addDraft = null; closeSheet(); changed(true); toast('✅ ' + altName(S.log[id]) + ' à la place de ta séance : elle se recase dans la semaine.'); break; }
    case 'f-del': { const f = S.fun[b.dataset.id]; if (f) { f.del = true; f.at = Date.now(); } closeSheet(); changed(false); toast('Retiré'); break; }
    case 'x-add': { const d = b.dataset.d; const sid = b.dataset.sid; addDraft = null; if (d === t) { closeSheet(); startPlayer([sid], d, true); break; }
      logExtra(d, sid); closeSheet(); changed(true); toast('✅ ' + sess(sid).short + ' ajoutée.' + twoMsg(d)); break; }
    case 'x-del': { const e = S.log[b.dataset.id]; if (e) { e.del = true; e.at = Date.now(); if (A && A.extra && A.date === e.date) S.active = null; } closeSheet(); changed(true); toast('Retiré'); break; }
    /* v7 · coach */
    case 'coach': coach.view = ''; coach.ai = null; coachSheet(); break;
    case 'c-view': coach.view = b.dataset.v; coachSheet(); break;
    case 'c-mod': { const k = b.dataset.k; setMod(k); coach.view = ''; closeSheet(); changed(false); toast(k && MODS[k] ? MODS[k][0] + ' ' + MODS[k][1] + '. ' + MODS[k][2] : '↺ Séance complète remise'); break; }
    case 'c-later': coach.view = ''; toast(missDay(t)); break;
    case 'c-swap': { const sid = b.dataset.sid; S.ck[t] = { st: 'swap', sid, at: Date.now() }; coach.view = ''; closeSheet(); changed(true); toast('🔄 Aujourd’hui : ' + sess(sid).short + '. Le reste se recase tout seul.'); break; }
    case 'c-out': { const sid = b.dataset.sid; S.ck[t] = { st: 'swap', sid, at: Date.now() }; setMod('out'); coach.view = ''; closeSheet(); changed(true); toast('🌳 Aujourd’hui : ' + sess(sid).short + ', dehors.'); break; }
    case 'c-ask': coachAsk(); break;
    case 'c-apply': if (coach.ai) coachApply(coach.ai); break;
    case 'cust-reset': { const id = b.dataset.sid; if (!confirm('Revenir à la séance ' + sess(id).short + ' du programme ?')) return; S.cust[id] = { blocks: null, at: Date.now() }; changed(true); toast('↺ ' + sess(id).short + ' : séance du programme.'); if (Player.on) closePlayer(); break; }
    /* assiette (inchangée) */
    case 'prot': { const d = Object.assign({ prot: 0, cre: false }, S.day[t]); d.prot = Math.max(0, d.prot + (+b.dataset.g)); S.day[t] = d; saveLocal(); renderFood(); break; }
    case 'cre': { const d = Object.assign({ prot: 0, cre: false }, S.day[t]); d.cre = !d.cre; S.day[t] = d; saveLocal(); renderFood(); break; }
    case 'kcal-': case 'kcal+': S.prefs.kcal = Math.min(3200, Math.max(1500, (S.prefs.kcal || nutrition().target) + (a === 'kcal+' ? 50 : -50))); saveLocal(); renderFood(); break;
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
    case 'd-miss': toast(missDay(b.dataset.d)); break;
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
    case 'open': closeSheet(); startPlayer(b.dataset.sids.split(','), b.dataset.d || t, b.dataset.x === '1'); break;
    case 'preview': previewSheet(b.dataset.sid, b.dataset.d); break;
    case 'pdf': pdfSheet(b.dataset.sid, b.dataset.d || todayISO()); break;
    case 'pdf-share': pdfShare(); break;
    case 'pdf-dl': pdfDl(); break;
    case 'pain': painSheet(); break;
    case 'x-ok': { const k = b.dataset.k; if (b.dataset.tri) { const v = A.ok[k]; A.ok[k] = v === 2 ? 0 : (v ? 2 : 1); S.prefs.hintTri = true; saveLocal(); redraw(k); break; }
      A.ok[k] = !A.ok[k]; b.classList.toggle('on', !!A.ok[k]); const c = b.closest('.ex, .blk'); if (c && b.classList.contains('chk')) c.classList.toggle('on', !!A.ok[k]); saveLocal(); break; }
    case 'x-fill': { const ids = b.dataset.xs.split(','); ids.forEach((id) => { const e = exOf(id); if (!e) return;
        if (!isTracked(e)) { if (!A.ok[id]) A.ok[id] = e.ref ? true : 1; return; }   // une seule touche valide tout le superset
        const sets = A.sets[id] || (A.sets[id] = []); for (let i = 0; i < e.n; i++) if (sets[i] == null) sets[i] = setTarget(e, i, A); A.ok[id] = true; });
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
  const el = ev.target.closest('[data-in]'); if (!el) return; const k = el.dataset.in; const v = el.value;
  if (k === 'fname') { if (addDraft) addDraft.name = v.slice(0, 30); return; }
  if (k === 'step-kg') { if (stepDraft) stepDraft.kg = v.slice(0, 8); return; }
  if (k === 'step-d') {   // la date de la photo : il la choisit librement ; la fiche n'est jamais redessinée pendant qu'il la règle
    if (!stepDraft) return; stepDraft.d = v; stepDraft.dTouched = true; stepDraft.exif = false; const h = $('#sheet .dh'); if (h) h.remove();
    const w = S.weights[v]; const kgEl = $('#sheet [data-in="step-kg"]'); if (kgEl) kgEl.placeholder = w && Number.isFinite(w.kg) ? fr(w.kg) : ''; return;
  }
  if (k === 'w-kg') { if (wDraft) wDraft.kg = v.slice(0, 8); return; }
  if (k === 'w-d') {   // changer la date d'une pesée : si ce jour-là a déjà une pesée, elle s'affiche pour être corrigée
    if (!wDraft) return; wDraft.d = v; if (wDraft.kg !== wDraft.kg0) return;
    const w = S.weights[v]; wDraft.kg = wDraft.kg0 = w && Number.isFinite(w.kg) ? fr(w.kg) : ''; const kgEl = $('#sheet [data-in="w-kg"]'); if (kgEl) kgEl.value = wDraft.kg; return;
  }
  if (k === 'coach-q') { coach.q = v.slice(0, 300); return; }
  if (k === 'cmp-a' || k === 'cmp-b') { if (cmp) { cmp[k.slice(4)] = v; cmpSheet(); } return; }
  if (k === 'cmp-x') { if (cmp) cmp.x = +v; const c = el.parentNode.querySelector('.cmpx'); if (c) c.style.setProperty('--x', (+v) + '%'); return; }
  if (!S.active) return; const A = S.active; const val = v.slice(0, 40);
  if (k === 'kg') A.kg[el.dataset.x] = val; else if (k === 'test') A.test[el.dataset.x] = val; else A[k] = val;
  saveSoon();
});
/* Une photo choisie (galerie ou appareil) : réduite ici, rangée dans le téléphone, puis sauvegardée dans SON compte. Jamais ailleurs. */
document.addEventListener('change', (ev) => {
  const f = ev.target.closest('input[data-file]'); if (!f || !f.files || !f.files[0]) return; const kind = f.dataset.file; const k = f.dataset.k; const file = f.files[0];
  Promise.all([PH.resize(file), kind === 'step' && k === 'face' ? PH.takenAt(file) : '']).then(([data, taken]) => { const id = newPhId(); return PH.put(id, data).then((ok) => { if (!ok) throw new Error('stockage'); return PH.thumb(id, data); }).then(() => [id, taken]); }).then(([id, taken]) => {
    PH.persist(); const cloud = !AMI && !!agendaConf();
    if (kind === 'step') {
      if (!stepDraft) { PH.del(id); return; }
      const old = stepDraft.ph[k]; if (old && stepDraft.fresh.includes(old)) { PH.del(old); delete S.phUp[old]; }
      stepDraft.ph[k] = id; stepDraft.fresh.push(id); if (cloud) S.phUp[id] = 1;
      /* une nouvelle photo prise un autre jour : sa date se règle toute seule (il peut toujours la changer) */
      if (k === 'face' && !stepDraft.d0 && !stepDraft.dTouched) { const t = todayISO(); const ok = !!taken && taken <= t && taken >= '2015-01-01'; stepDraft.d = ok ? taken : t; stepDraft.exif = ok && taken !== t; }
      saveLocal(); stepSheet();
    } else if (kind === 'ref') {
      const r = (S.refs || {})[k]; if (r && r.ph) phDrop(r.ph); if (cloud) S.phUp[id] = 1; setRef(k, { ph: id }); changed(false); phFlush(); refSheet(k);
    }
  }).catch((e) => toast(e && e.message === 'stockage' ? 'Ton téléphone a refusé de garder la photo (navigation privée ou mémoire pleine).' : 'Cette image n’a pas pu être lue. Essaie avec une autre.'));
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
/* v7 (12/12/2026) : test de niveau avancé à la semaine 10 (avant le ramadan) ; les sorties longues déjà notées entrent dans l'historique */
if (!S.prefs.v7) {
  let ch = false;
  if (!AMI && S.level && S.level.n === 1 && S.level.test === 12 && !(S.level.hist || []).length) { S.level = Object.assign({}, S.level, { test: 10, at: Date.now() }); ch = true; }
  Object.keys(S.loads || {}).forEach((id) => legacyHist(id, todayISO()));
  if (!histOf('S5:run').length) { const by = {}; doneLog().forEach((e) => { if ((e.sids || [e.sid]).includes('S5') && +e.km > 0) by[e.date] = { d: e.date, kg: 0, reps: [+e.km] }; }); if (Object.keys(by).length) S.hist['S5:run'] = { list: Object.keys(by).sort().map((d) => by[d]), at: 1 }; }
  S.prefs.v7 = true; if (ch) S.dirtyDoc = true; saveLocal();
}
/* v8 (14/12/2026) : la sortie longue passe au samedi (B). Son historique et sa dernière sortie suivent. */
if (!S.prefs.v8) {
  const a = (S.hist['S5:run'] || {}).list || [];
  if (a.length) { S.hist = mergeHist(S.hist, { 'B:run': { list: a, at: Date.now() } }); S.dirtyDoc = true; }
  if (S.loads['S5:run'] && !S.loads['B:run']) { S.loads['B:run'] = S.loads['S5:run']; S.dirtyDoc = true; }
  S.prefs.v8 = true; saveLocal();
}
/* v7.1 (12/12/2026) : l'image qu'il avait rangée dans la case « Départ » devient sa première photo datée (rien n'est perdu). */
if (migrateRefs()) saveLocal();
/* Au passage à un nouveau bloc d'un mois (Volume, Intensité) : une seule fois, ce qui change. */
function blockNote() {
  if (AMI || S.prefs.blk === 'off') return; const L = lvl(); const w = Math.min(lvlWeek(), L.test); const blk = blocksOf(L); const i = blk.findIndex((b) => w >= b[1] && w <= b[2]); const key = L.n + ':' + i;
  if (i < 1 || S.prefs.blk === key) return; S.prefs.blk = key; saveLocal();
  sheet('Ce qui change ce mois-ci', `<div class="tour1"><span>🧭</span><div><b>Bloc ${i + 1} · ${blk[i][0]} (semaines ${blk[i][1]} à ${blk[i][2]})</b><small>${esc(blk[i][3])}</small></div></div>
    <p class="hint">Tes charges continuent de monter d’une séance à l’autre. Test de niveau en semaine ${L.test}.</p>${btn('pri big', 'close', 'Compris')}`);
}
if (S.active && (!S.active.v4 || S.active.date !== todayISO())) stash();   // séance d'un autre jour restée ouverte : ses perfs sont gardées
/* Avec un compte, on attend la fusion avec le serveur avant de figer les jours passés (un autre appareil a peut-être déjà corrigé). */
const waitSync = !AMI && !!agendaConf() && navigator.onLine !== false;
if (!waitSync && settle()) saveLocal();
checkLevel();
render(); summary();
if (!S.profile) profileSheet(); else if (!S.prefs.tour8) tourSheet(); else blockNote();
/* Ménage : une photo qui n'est plus rattachée à rien (saisie abandonnée) ne reste pas dans le téléphone. */
setTimeout(() => { if (stepDraft || !PH) return; const used = phUsed(); PH.keys().then((ks) => { let ch = false; ks.forEach((id) => { if (!used[id]) { PH.del(id); if (S.phUp[id]) { delete S.phUp[id]; ch = true; } } }); if (ch) saveLocal(); }); }, 9000);
connect().then(() => { if (settle()) { saveLocal(); if (Acc.on) pushSoon(); } summary(); if (!Player.on) render(); });
setTimeout(checkVersion, 4000);
window.__SP = { VER, UI, weekOf, dayOf, lvl, longKm, runGoal, dampFor, get S() { return S; }, Acc, board, wk, weekMsg, daySheet, changeSheet, plan, menuOf, nutrition, goalOf, settle, kmWeek, pull, push, render, Player, startPlayer, drawPlayer, finish, entries,
  photoDue, weighDue, photoDates, stepDates, capDate, migrateRefs, addMonths, bilan, projDate, roadmap, xDocs, mergeHist, trimDoc, aiParse, aiPrompt, funOf, lastOf, savePerf, phFlush, PH };
})();
