/* ===== Vault — Mon coffre-fort personnel =====
   Application de StayClean Agenda, à part des autres : ses données ne passent jamais par l'agenda,
   par les journaux, par un outil d'analyse, par une IA ni par une URL.
   - Tout est chiffré sur l'appareil (vault/crypto.js) avant d'être enregistré ou envoyé.
   - Le serveur (espace de fichiers privé du compte, bucket « mp-files », dossier « <compte>/vault/ »)
     ne reçoit que du texte chiffré.
   - La session StayClean sert seulement à synchroniser : sans le mot de passe maître (ou la biométrie
     de l'appareil, ou la clé de secours), le coffre reste illisible. */
(function () {
  'use strict';

  /* --- Jamais dans un cadre ni pilotée par la page qui l'a ouverte --- */
  if (window.top !== window.self) { document.documentElement.textContent = ''; return; }
  try { window.opener = null; } catch (e) { /* rien */ }

  const VC = window.VaultCrypto;
  const VD = window.VaultData;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Array.from(VC.rand(9), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 14);
  const now = () => Date.now();
  const ic = (n, cls) => `<svg class="i${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="#i-${n}"/></svg>`;

  /* ===== Hôte : même compte et même serveur que l'agenda (lecture seule de ses réglages) ===== */
  const AGENDA_DB_KEY = 'stayclean-agenda-v1';
  const DEFAULT_ACCOUNT = { url: 'https://rgfanwbyzsfjlhwwhudg.supabase.co', key: 'sb_publishable_WHb6CLrjubW_GxRGdKbPWA_B6SnRFNU' };
  const BUCKET = 'mp-files';
  const Host = { sb: null };
  function agendaDB() { try { const d = JSON.parse(localStorage.getItem(AGENDA_DB_KEY) || 'null'); return d && typeof d === 'object' ? d : null; } catch (e) { return null; } }
  function syncConf() {
    const db = agendaDB(); const s = (db && db.settings && db.settings.sync) || {};
    const url = typeof s.url === 'string' ? s.url.trim().replace(/\/+$/, '') : ''; const key = typeof s.anonKey === 'string' ? s.anonKey.trim() : '';
    if (/^https:\/\/[^/]+$/i.test(url) && key.length > 20) return { url, key };
    return DEFAULT_ACCOUNT;
  }
  function firstName() {
    const db = agendaDB(); const p = (db && db.cpt && db.cpt.profil) || {};
    return String(p.prenom || '').trim() || 'Mohamed';
  }
  function initHost() {
    if (Host.sb) return Host.sb;
    if (!window.supabase || typeof window.supabase.createClient !== 'function') return null;
    const c = syncConf();
    try { Host.sb = window.supabase.createClient(c.url, c.key); } catch (e) { Host.sb = null; }
    return Host.sb;
  }
  function storedUser() {
    try {
      const ref = new URL(syncConf().url).hostname.split('.')[0];
      const s = JSON.parse(localStorage.getItem(`sb-${ref}-auth-token`) || 'null');
      const u = s && (s.user || (s.currentSession && s.currentSession.user));
      return u && u.id ? u.id : null;
    } catch (e) { return null; }
  }
  async function sessionUser() {
    if (Host.sb) { try { const { data } = await Host.sb.auth.getSession(); const u = data && data.session && data.session.user; if (u && u.id) return u.id; } catch (e) { /* hors ligne */ } }
    return storedUser();
  }

  /* ===== Stockage local : IndexedDB, uniquement du texte chiffré ===== */
  let _db = null;
  function idb() {
    if (_db) return _db;
    _db = new Promise((res, rej) => {
      const r = indexedDB.open('stayclean-vault', 1);
      r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv'); if (!d.objectStoreNames.contains('files')) d.createObjectStore('files'); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    return _db;
  }
  async function idbOp(store, mode, fn) { const d = await idb(); return new Promise((res, rej) => { const t = d.transaction(store, mode); const q = fn(t.objectStore(store)); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); }
  const idbGet = (s, k) => idbOp(s, 'readonly', (o) => o.get(k));
  const idbPut = (s, k, v) => idbOp(s, 'readwrite', (o) => o.put(v, k));
  const idbDel = (s, k) => idbOp(s, 'readwrite', (o) => o.delete(k));
  const idbClear = (s) => idbOp(s, 'readwrite', (o) => o.clear());

  /* ===== État ===== */
  const St = {
    owner: 'local', uid: null, env: null, vk: null, data: null, demo: false,
    fps: new Map(), lastActive: now(), hiddenAt: 0, syncing: false, sync: { state: 'idle', at: 0 }, remoteOk: false
  };
  const ui = {
    nav: 'all', space: null, cat: null, q: '', sort: 'alpha', sel: null, mtab: 'home', mview: 'home',
    reveal: null, revealTimer: null, filter: null
  };
  const isMobile = () => window.matchMedia('(max-width: 759px)').matches;
  const defaultData = () => ({
    v: 1, items: [], spaces: VD.SPACES.map((s) => Object.assign({}, s)), activity: [], reminded: {},
    settings: { autoLock: 5, revealSec: 20, clipSec: 30, theme: 'system', at: 0 }, created: now()
  });

  /* ===== Thème ===== */
  function applyTheme() {
    const t = (St.data && St.data.settings.theme) || localStorage.getItem('vault.theme') || 'system';
    const dark = t === 'dark' || (t === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const m = $('meta[name="theme-color"]'); if (m) m.setAttribute('content', dark ? '#0C0D10' : '#F7F8FA');
  }
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

  /* ===== Utilitaires d'affichage ===== */
  const fmtMoney = (n) => new Intl.NumberFormat('fr-BE', { style: 'currency', currency: 'EUR', maximumFractionDigits: n % 1 ? 2 : 0 }).format(n || 0);
  const pad = (n) => String(n).padStart(2, '0');
  const isoToday = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  function daysUntil(iso) { if (!iso) return null; const a = new Date(isoToday() + 'T00:00:00'); const b = new Date(iso + 'T00:00:00'); if (isNaN(b)) return null; return Math.round((b - a) / 86400000); }
  const fmtDate = (iso) => { if (!iso) return ''; const d = new Date(iso + 'T00:00:00'); return isNaN(d) ? iso : d.toLocaleDateString('fr-BE', { day: 'numeric', month: 'long', year: 'numeric' }); };
  const fmtShort = (iso) => { const d = new Date(iso + 'T00:00:00'); return isNaN(d) ? '' : d.toLocaleDateString('fr-BE', { day: 'numeric', month: 'short' }); };
  function fmtWhen(t) {
    if (!t) return 'jamais'; const d = new Date(t); const diff = (now() - t) / 1000;
    if (diff < 60) return 'à l’instant'; if (diff < 3600) return `il y a ${Math.floor(diff / 60)} min`;
    if (new Date().toDateString() === d.toDateString()) return `aujourd’hui à ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    return d.toLocaleDateString('fr-BE', { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }) + ` à ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  function maskId(s) {
    s = String(s || ''); if (!s) return '';
    const at = s.indexOf('@');
    if (at > 0) { const l = s.slice(0, at); const dm = s.slice(at + 1); const dot = dm.lastIndexOf('.'); const host = dot > 0 ? dm.slice(0, dot) : dm; return `${l.slice(0, Math.min(2, l.length))}•••@${host.slice(0, 1)}•••${dot > 0 ? dm.slice(dot) : ''}`; }
    if (s.length <= 3) return s[0] + '••';
    return s.slice(0, 2) + '•••' + s.slice(-1);
  }
  function hostOf(url) { try { return new URL(normUrl(url)).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }
  function normUrl(u) { u = String(u || '').trim(); if (!u) return ''; if (!/^https?:\/\//i.test(u)) u = 'https://' + u; try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch (e) { return ''; } }
  function hueOf(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
  const TILE_TONES = ['#3B4252', '#2F4F6F', '#3D5A50', '#5B4A3A', '#4B3F63', '#30505A', '#5A3D47'];
  function tileOf(it) {
    const s = it.service && VD.SERVICES[it.service];
    if (s) return { c: s.color, t: s.mono || s.name[0], light: isLight(s.color) };
    const name = it.title || '?'; const parts = name.trim().split(/\s+/);
    const t = (parts.length > 1 ? parts[0][0] + parts[1][0] : name.slice(0, 2)).toUpperCase();
    return { c: TILE_TONES[hueOf(name) % TILE_TONES.length], t, light: false };
  }
  function isLight(hex) { const n = parseInt(hex.slice(1), 16); const r = n >> 16, g = (n >> 8) & 255, b = n & 255; return (0.299 * r + 0.587 * g + 0.114 * b) > 170; }
  function tile(it, size) {
    const t = tileOf(it);
    const kind = tplOf(it).kind;
    const glyph = !it.service && kind === 'note' ? ic('note') : !it.service && kind === 'document' ? ic('file') : esc(t.t);
    return `<span class="tile tile--${size || 'm'}${t.light ? ' tile--light' : ''}" data-c="${esc(t.c)}" aria-hidden="true">${glyph}</span>`;
  }
  /* CSP : pas d'attribut style dans le HTML ; les couleurs sont posées après le rendu */
  function paint(root) { $$('[data-c]', root || document).forEach((el) => el.style.setProperty('--c', el.dataset.c)); }

  /* ===== Modèle d'élément ===== */
  const tplOf = (it) => VD.T[it.tpl] || VD.T.universal;
  const spaceOf = (id) => (St.data.spaces.find((s) => s.id === id) || { id, name: 'Sans espace', color: '#828690' });
  const catOf = (id) => VD.CATS.find((c) => c[0] === id) || VD.CATS[VD.CATS.length - 1];
  const val = (it, k) => (it.fields && it.fields[k] != null ? it.fields[k] : '');
  const live = () => St.data.items.filter((i) => !i.deletedAt);
  function primaryId(it) { return val(it, 'username') || val(it, 'adminUser') || val(it, 'appleId') || val(it, 'email') || val(it, 'store') || val(it, 'customerNo') || ''; }
  function fieldKeys(it) { const ks = tplOf(it).fields.slice(); Object.keys(it.fields || {}).forEach((k) => { if (!ks.includes(k) && VD.F[k]) ks.push(k); }); return ks; }
  function isEmptyItem(it) { return !Object.values(it.fields || {}).some((v) => v !== '' && v != null && v !== false) && !(it.custom || []).some((c) => c.value) && !it.notes && !(it.files || []).length; }
  function subInfo(it) {
    const price = parseFloat(String(val(it, 'price')).replace(',', '.'));
    if (!(price > 0)) return null;
    const annual = val(it, 'cycle') === 'Annuelle';
    let next = val(it, 'renewal') || '';
    if (next && val(it, 'autoRenew') && daysUntil(next) < 0) {        // échéance passée et renouvellement auto : on avance
      const d = new Date(next + 'T00:00:00');
      while (daysUntil(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`) < 0) { if (annual) d.setFullYear(d.getFullYear() + 1); else d.setMonth(d.getMonth() + 1); }
      next = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    }
    return { price, annual, monthly: annual ? price / 12 : price, yearly: annual ? price : price * 12, next, days: daysUntil(next) };
  }
  function itemAlerts(it) {
    const a = [];
    const pw = val(it, 'password');
    if (pw) {
      const s = VC.strength(pw); if (s.score <= 2) a.push({ k: 'weak', t: 'Mot de passe faible', lvl: 'red' });
      const fp = St.fps.get(it.id); if (fp && [...St.fps.entries()].some(([id, f]) => id !== it.id && f === fp && !(St.data.items.find((x) => x.id === id) || {}).deletedAt)) a.push({ k: 'reused', t: 'Mot de passe réutilisé', lvl: 'red' });
      const tf = val(it, 'twofa'); if (fieldKeys(it).includes('twofa') && (!tf || tf === 'Non déclarée')) a.push({ k: 'no2fa', t: 'Double authentification non déclarée', lvl: 'amber' });
    }
    if (tplOf(it).kind === 'login' && !pw && !primaryId(it)) a.push({ k: 'incomplete', t: 'À compléter', lvl: 'muted' });
    const si = subInfo(it); const r = val(it, 'renewal');
    const d = si ? si.days : daysUntil(r);
    if (r && d != null && d < 0 && !(si && val(it, 'autoRenew'))) a.push({ k: 'expired', t: 'Échéance dépassée', lvl: 'red' });
    else if (r && d != null && d <= 30) a.push({ k: 'renew', t: d === 0 ? 'Renouvellement aujourd’hui' : `Renouvellement dans ${d} j`, lvl: d <= 7 ? 'amber' : 'muted' });
    return a;
  }
  async function refreshFingerprints() {
    St.fps = new Map();
    for (const it of St.data.items) { const pw = val(it, 'password'); if (pw && !it.deletedAt) St.fps.set(it.id, await VC.fingerprint(pw)); }
  }
  function log(a, title) {
    if (!St.data) return;
    St.data.activity.unshift({ id: uid(), t: now(), a, title: title || '' });
    St.data.activity = St.data.activity.slice(0, 300);
  }
  const ACT_LABEL = {
    create: 'Coffre créé', unlock: 'Déverrouillage (mot de passe)', unlock_bio: 'Déverrouillage biométrique', unlock_rec: 'Déverrouillage avec la clé de secours',
    fails: 'Tentatives de mot de passe refusées', reveal: 'Mot de passe affiché', copy: 'Valeur copiée', add: 'Élément ajouté', edit: 'Élément modifié',
    trash: 'Mis à la corbeille', restore: 'Restauré', purge: 'Supprimé définitivement', export: 'Export chiffré', import: 'Import',
    pw_change: 'Mot de passe maître changé', rec_new: 'Nouvelle clé de secours', bio_add: 'Biométrie activée', bio_remove: 'Appareil retiré', rotate: 'Clé du coffre renouvelée (appareils révoqués)', file: 'Document ajouté'
  };

  /* ===== Enregistrement (chiffré) ===== */
  let saveChain = Promise.resolve();
  function persist() {
    if (!St.vk || !St.data) return Promise.resolve();
    St.data.updatedAt = now();
    if (St.demo) return Promise.resolve();
    saveChain = saveChain.then(async () => {
      St.env.data = await VC.seal(St.vk, St.data, 'data');
      St.env.rev = (St.env.rev || 0) + 1; St.env.savedAt = now(); St.dirty = true;
      await idbPut('kv', 'env|' + St.owner, St.env);
      schedulePush();
    }).catch(() => toast('Enregistrement impossible sur cet appareil. Réessaie.', 'err'));
    return saveChain;
  }

  /* ===== Synchronisation (texte chiffré seulement) ===== */
  const remotePath = () => `${St.uid}/vault/vault.json`;
  const remoteFile = (id) => `${St.uid}/vault/f/${id}.bin`;
  let pushTimer = null;
  function schedulePush() { if (!St.uid || St.demo) return; clearTimeout(pushTimer); pushTimer = setTimeout(() => syncNow(), 1200); }
  function setSync(state) { St.sync = { state, at: state === 'ok' ? now() : St.sync.at }; const el = $('#syncState'); if (el) el.innerHTML = syncLabel(); }
  function syncLabel() {
    if (St.demo) return `${ic('info')}<span>Démonstration · rien n’est enregistré</span>`;
    if (!St.uid) return `${ic('device')}<span>Chiffré · sur cet appareil seulement</span>`;
    const s = St.sync.state;
    if (s === 'busy') return `${ic('refresh', 'spin')}<span>Synchronisation…</span>`;
    if (s === 'offline') return `${ic('cloud-off')}<span>Hors ligne · chiffré sur l’appareil</span>`;
    if (s === 'err') return `${ic('alert')}<span>Synchronisation en attente</span>`;
    if (s === 'nobucket') return `${ic('device')}<span>Espace privé absent · sur cet appareil</span>`;
    if (s === 'conflict') return `${ic('alert')}<span>Un autre coffre existe sur ton compte</span>`;
    return `${ic('cloud')}<span>Chiffré · synchronisé ${St.sync.at ? fmtWhen(St.sync.at) : ''}</span>`;
  }
  async function remoteGet() {
    const { data, error } = await Host.sb.storage.from(BUCKET).download(remotePath(), { cacheNonce: now() });
    if (error) {
      const msg = String(error.message || error.error || ''); const st = String(error.status || error.statusCode || '');
      if (/bucket not found/i.test(msg)) { const e = new Error('nobucket'); e.code = 'nobucket'; throw e; }
      if (st === '404' || st === '400' || /not.?found/i.test(msg)) return null;
      throw error;
    }
    try { const j = JSON.parse(await data.text()); return j && j.v && j.wraps ? j : null; } catch (e) { return null; }
  }
  async function remotePut(env) {
    const { error } = await Host.sb.storage.from(BUCKET).upload(remotePath(), new Blob([JSON.stringify(env)], { type: 'application/json' }), { upsert: true, contentType: 'application/json', cacheControl: '0' });
    if (error) throw error;
  }
  function mergeData(a, b) {            // a = local, b = distant ; élément par élément, le plus récent gagne
    const out = Object.assign({}, a);
    const map = new Map(a.items.map((i) => [i.id, i]));
    for (const it of b.items) { const cur = map.get(it.id); if (!cur || (it.updatedAt || 0) > (cur.updatedAt || 0)) map.set(it.id, it); }
    out.items = [...map.values()];
    const sp = new Map(a.spaces.map((s) => [s.id, s])); b.spaces.forEach((s) => { const c = sp.get(s.id); if (!c || (s.at || 0) > (c.at || 0)) sp.set(s.id, s); }); out.spaces = [...sp.values()];
    const act = new Map(); a.activity.concat(b.activity).forEach((x) => act.set(x.id, x)); out.activity = [...act.values()].sort((x, y) => y.t - x.t).slice(0, 300);
    out.reminded = Object.assign({}, b.reminded, a.reminded);
    out.settings = (b.settings.at || 0) > (a.settings.at || 0) ? b.settings : a.settings;
    return out;
  }
  async function syncNow() {
    if (!St.uid || St.demo || !Host.sb || !St.vk || St.syncing) return;
    if (navigator.onLine === false) { setSync('offline'); return; }
    St.syncing = true; setSync('busy');
    try {
      const remote = await remoteGet();
      if (remote && remote.keyId !== St.env.keyId) {
        if (remote.rotatedFrom === St.env.keyId) {
          /* la clé a été renouvelée sur un autre appareil : on reprend son coffre et on redemande le déverrouillage */
          St.env = remote; await idbPut('kv', 'env|' + St.owner, remote);
          lock('La clé du coffre a été renouvelée sur un autre appareil. Déverrouille à nouveau.'); return;
        }
        if (St.env.rotatedFrom !== remote.keyId) { setSync('conflict'); return; }   // un autre coffre existe : on n'écrase jamais
      } else if (remote && remote.data) {
        const rd = await VC.open(St.vk, remote.data, 'data');
        const before = JSON.stringify(St.data);
        St.data = mergeData(St.data, rd);
        if ((remote.wrapsAt || 0) > (St.env.wrapsAt || 0)) { St.env.wraps = remote.wraps; St.env.kdf = remote.kdf; St.env.wrapsAt = remote.wrapsAt; }
        if (JSON.stringify(St.data) !== before) { await refreshFingerprints(); render(); }
        if (!St.dirty && (St.env.wrapsAt || 0) <= (remote.wrapsAt || 0)) {
          /* rien de neuf ici : on garde simplement la version du compte sur l'appareil */
          St.env.data = await VC.seal(St.vk, St.data, 'data'); St.env.rev = remote.rev || 0;
          await idbPut('kv', 'env|' + St.owner, St.env);
        }
      }
      if (!remote || St.dirty || remote.keyId !== St.env.keyId || (St.env.wrapsAt || 0) > (remote.wrapsAt || 0)) {
        St.dirty = false;
        St.env.data = await VC.seal(St.vk, St.data, 'data');
        St.env.rev = Math.max(St.env.rev || 0, (remote && remote.rev) || 0) + 1;
        try { await remotePut(St.env); } catch (e) { St.dirty = true; throw e; }
        await idbPut('kv', 'env|' + St.owner, St.env);
      }
      await pushPendingFiles();
      St.remoteOk = true; setSync('ok');
    } catch (e) {
      if (e && e.code === 'nobucket') setSync('nobucket'); else if (navigator.onLine === false) setSync('offline'); else setSync('err');
    } finally { St.syncing = false; }
  }
  async function pushPendingFiles() {
    const pend = (await idbGet('kv', 'pendingFiles|' + St.owner)) || [];
    const left = [];
    for (const id of pend) {
      const blob = await idbGet('files', id);
      if (!blob) continue;
      const { error } = await Host.sb.storage.from(BUCKET).upload(remoteFile(id), new Blob([blob], { type: 'application/octet-stream' }), { upsert: true, contentType: 'application/octet-stream', cacheControl: '0' });
      if (error) left.push(id);
    }
    await idbPut('kv', 'pendingFiles|' + St.owner, left);
  }
  async function getFileBytes(id) {
    let blob = await idbGet('files', id);
    if (!blob && St.uid && Host.sb) {
      const { data, error } = await Host.sb.storage.from(BUCKET).download(remoteFile(id), { cacheNonce: now() });
      if (!error && data) { blob = new Uint8Array(await data.arrayBuffer()); await idbPut('files', id, blob); }
    }
    return blob;
  }
  async function removeFiles(ids) {
    for (const id of ids) await idbDel('files', id).catch(() => {});
    if (St.uid && Host.sb && ids.length) await Host.sb.storage.from(BUCKET).remove(ids.map(remoteFile)).catch(() => {});
  }

  /* ===== Verrouillage ===== */
  let idleTimer = null;
  function touch() { St.lastActive = now(); }
  function startIdle() {
    clearInterval(idleTimer);
    idleTimer = setInterval(() => {
      if (!St.vk) return;
      const mins = (St.data && St.data.settings.autoLock) || 5;
      if (now() - St.lastActive > mins * 60000) lock('Verrouillé après inactivité.');
    }, 5000);
  }
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((ev) => document.addEventListener(ev, touch, { passive: true }));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { St.hiddenAt = now(); document.body.classList.add('is-private'); hideReveal(); }
    else {
      document.body.classList.remove('is-private');
      if (St.vk && St.hiddenAt && now() - St.hiddenAt > 30000) lock('Verrouillé pendant ton absence.');
      else if (St.vk) syncNow();
    }
  });
  window.addEventListener('pagehide', () => { if (St.vk) wipe(); });
  function wipe() { St.vk = null; St.data = null; St.fps = new Map(); hideReveal(); ui.sel = null; }
  function lock(msg) {
    if (St.demo) { St.demo = false; St.env = St.realEnv || null; }
    wipe(); closeSheet(); closePalette(); $('#toasts').innerHTML = '';
    $('#shell').hidden = true; $('#shell').innerHTML = ''; $('#tabbar').hidden = true;
    renderLock(msg);
  }

  /* ===== Écran de verrouillage et création ===== */
  const LOGO = '<svg class="logo" viewBox="0 0 64 64" aria-hidden="true"><use href="#vault-mark"/></svg>';
  async function boot() {
    applyTheme();
    initHost();
    St.uid = await sessionUser();
    St.owner = St.uid || 'local';
    let env = await idbGet('kv', 'env|' + St.owner).catch(() => null);
    if (!env && St.uid) { const loc = await idbGet('kv', 'env|local').catch(() => null); if (loc) { env = loc; await idbPut('kv', 'env|' + St.owner, loc); await idbDel('kv', 'env|local'); } }
    if (St.uid && Host.sb && navigator.onLine !== false) {
      try { const r = await remoteGet(); if (r && (!env || r.keyId !== env.keyId && r.rotatedFrom === env.keyId || (r.keyId === env.keyId && (r.rev || 0) > (env.rev || 0)))) { env = r; await idbPut('kv', 'env|' + St.owner, r); } St.remoteOk = true; }
      catch (e) { St.remoteOk = false; }
    }
    St.env = env || null;
    $('#splash').classList.add('is-gone');
    renderLock();
  }
  function renderLock(msg) {
    const L = $('#lock'); L.hidden = false;
    const hasEnv = !!St.env;
    const pks = hasEnv ? (St.env.wraps.pk || []) : [];
    L.innerHTML = `
      <a class="icon-btn lock__back" href="./" data-act="home" aria-label="Retour à StayClean">${ic('chev-l')}</a>
      <div class="lock__card" role="dialog" aria-labelledby="lockTitle">
        <div class="lock__mark">${LOGO}</div>
        ${hasEnv ? `
          <h1 id="lockTitle" class="lock__title">Bienvenue ${esc(firstName())}</h1>
          <p class="lock__sub">Votre espace privé</p>
          ${msg ? `<p class="lock__msg">${esc(msg)}</p>` : ''}
          <form class="lock__form" data-form="unlock" autocomplete="off">
            ${pks.length ? `<button type="button" class="btn btn--bio" data-act="unlock-bio">${ic('faceid')}<span>Déverrouiller avec la biométrie</span></button><div class="lock__or"><span>ou</span></div>` : ''}
            <label class="field field--lock"><span class="sr">Mot de passe maître</span>
              <input type="password" name="pw" placeholder="Mot de passe maître" autocomplete="current-password" required spellcheck="false" autocapitalize="off">
              <button type="button" class="field__eye" data-act="peek" aria-label="Afficher le mot de passe">${ic('eye')}</button>
            </label>
            <p class="lock__err" role="alert" hidden></p>
            <button class="btn btn--primary btn--lg" type="submit"><span>Déverrouiller</span>${ic('arrow-r')}</button>
          </form>
          <button type="button" class="lock__link" data-act="recovery">Mot de passe oublié ? Utiliser la clé de secours</button>`
        : `
          <h1 id="lockTitle" class="lock__title">Vault</h1>
          <p class="lock__sub">Mon coffre-fort personnel</p>
          ${msg ? `<p class="lock__msg">${esc(msg)}</p>` : ''}
          <ul class="lock__points">
            <li>${ic('lock')}<span><b>Chiffré sur ton appareil</b> avant tout enregistrement. Le serveur ne voit qu’un bloc illisible.</span></li>
            <li>${ic('key')}<span><b>Un mot de passe maître</b> que toi seul connais. Ta connexion StayClean ne suffit pas.</span></li>
            <li>${ic('faceid')}<span><b>Face ID ou Touch ID</b> pour l’ouvrir en un geste, sur les appareils compatibles.</span></li>
          </ul>
          ${St.uid && !St.remoteOk && navigator.onLine === false ? `<p class="lock__msg">Hors ligne : si tu as déjà un coffre sur un autre appareil, connecte-toi à internet avant d’en créer un.</p>` : ''}
          <button type="button" class="btn btn--primary btn--lg" data-act="setup">${ic('plus')}<span>Créer mon coffre</span></button>
          ${!St.uid ? `<p class="lock__hint">${ic('info')}Tu n’es pas connecté à StayClean sur cet appareil : le coffre restera sur cet appareil seulement (export chiffré possible).</p>` : ''}`}
        <button type="button" class="lock__demo" data-act="demo">Voir une démonstration (données fictives)</button>
      </div>
      <p class="lock__foot">${ic('shield')}Chiffrement AES-256 · PBKDF2 600 000 itérations · aucune donnée en clair hors de cet écran</p>`;
    const pw = $('input[name=pw]', L); if (pw && !isMobile()) setTimeout(() => pw.focus(), 60);
  }
  async function doUnlock(form) {
    const pw = form.pw.value; const err = $('.lock__err', form); const btn = $('button[type=submit]', form);
    if (!pw) return;
    const fails = (await idbGet('kv', 'fails|' + St.owner).catch(() => 0)) || 0;
    const wait = fails >= 5 ? Math.min(30000, 1000 * Math.pow(2, fails - 5)) : 0;
    btn.disabled = true; btn.classList.add('is-busy'); err.hidden = true;
    if (wait) await new Promise((r) => setTimeout(r, wait));
    try {
      const vk = await VC.unlockWithPassword(St.env, pw);
      form.pw.value = '';
      await openVault(vk, 'unlock', fails);
    } catch (e) {
      await idbPut('kv', 'fails|' + St.owner, fails + 1).catch(() => {});
      err.textContent = fails + 1 >= 5 ? 'Mot de passe incorrect. Pour ta sécurité, chaque essai prend un peu plus de temps.' : 'Mot de passe incorrect.';
      err.hidden = false; form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
      btn.disabled = false; btn.classList.remove('is-busy'); form.pw.select();
    }
  }
  async function openVault(vk, how, fails) {
    const data = St.env.data ? await VC.open(vk, St.env.data, 'data') : defaultData();
    St.vk = vk; St.data = Object.assign(defaultData(), data);
    await idbPut('kv', 'fails|' + St.owner, 0).catch(() => {});
    if (fails) log('fails', `${fails} essai${fails > 1 ? 's' : ''}`);
    log(how);
    purgeOldTrash();
    await refreshFingerprints();
    persist();
    $('#lock').classList.add('is-opening');
    setTimeout(() => { $('#lock').hidden = true; $('#lock').classList.remove('is-opening'); $('#lock').innerHTML = ''; }, 260);
    touch(); startIdle(); applyTheme();
    ui.nav = 'all'; ui.mtab = 'home'; ui.mview = 'home'; ui.sel = null;
    render();
    checkReminders();
    syncNow();
  }
  async function unlockBio() {
    const list = St.env.wraps.pk || [];
    for (const entry of list) {
      try { const vk = await VC.unlockWithPasskey(St.env, entry); await openVault(vk, 'unlock_bio', 0); return; }
      catch (e) { if (e && e.name === 'NotAllowedError') { lockError('Biométrie annulée. Utilise ton mot de passe maître.'); return; } }
    }
    lockError('La biométrie n’a pas pu ouvrir le coffre sur cet appareil. Utilise ton mot de passe maître.');
  }
  function lockError(m) { const e = $('.lock__err'); if (e) { e.textContent = m; e.hidden = false; } }

  /* --- Création --- */
  function setupSheet() {
    openSheet(`
      <header class="sheet__head"><h2>Créer ton coffre</h2><button class="icon-btn" data-act="close" aria-label="Fermer">${ic('x')}</button></header>
      <form class="sheet__body form" data-form="setup" autocomplete="off" novalidate>
        <p class="muted">Choisis un mot de passe maître <b>long</b> et <b>unique</b>, que tu n’utilises nulle part ailleurs. Une phrase de plusieurs mots est idéale. Personne ne peut le récupérer à ta place.</p>
        <label class="field"><span class="field__label">Mot de passe maître</span>
          <span class="field__row"><input type="password" name="pw" autocomplete="new-password" required spellcheck="false" autocapitalize="off">
          <button type="button" class="icon-btn" data-act="peek" aria-label="Afficher">${ic('eye')}</button>
          <button type="button" class="icon-btn" data-act="suggest-pass" aria-label="Proposer une phrase de passe">${ic('dice')}</button></span>
          <span class="meter" data-meter><i></i><i></i><i></i><i></i></span><span class="field__hint" data-meter-label>Conseillé : 12 caractères ou plus.</span>
        </label>
        <label class="field"><span class="field__label">Confirme-le</span><input type="password" name="pw2" autocomplete="new-password" required spellcheck="false" autocapitalize="off"></label>
        <label class="check"><input type="checkbox" name="prep" checked><span>Préparer mes 31 comptes (IONOS, WordPress, Apple, Google…) vides, à compléter</span></label>
        <p class="form__err" role="alert" hidden></p>
        <button class="btn btn--primary btn--lg" type="submit">Créer le coffre</button>
      </form>`);
  }
  /* Mot de passe maître faible : on prévient, puis c'est le choix de Mohamed (case à cocher) */
  function weakOk(form, pw, fail) {
    if (!pw) { fail('Saisis un mot de passe.'); return false; }
    if (pw.length >= 12 && VC.strength(pw).score >= 3) return true;
    let box = $('[data-weak-ok]', form);
    if (box && box.checked) return true;
    if (!box) {
      const err = $('.form__err', form);
      err.insertAdjacentHTML('beforebegin', `<label class="check check--warn"><input type="checkbox" data-weak-ok><span>Je garde ce mot de passe quand même. Je sais qu’il est plus facile à deviner si quelqu’un récupère une copie chiffrée du coffre.</span></label>`);
    }
    fail('Ce mot de passe est faible. Coche la case ci-dessus pour le garder quand même.');
    return false;
  }
  async function doSetup(form) {
    const err = $('.form__err', form); const pw = form.pw.value; const s = VC.strength(pw);
    const fail = (m) => { err.textContent = m; err.hidden = false; };
    if (!weakOk(form, pw, fail)) return;
    if (pw !== form.pw2.value) return fail('Les deux mots de passe ne sont pas identiques.');
    const btn = $('button[type=submit]', form); btn.disabled = true; btn.textContent = 'Chiffrement…';
    const { env, vk, recovery } = await VC.createVault(pw);
    const data = defaultData();
    if (form.prep.checked) data.items = VD.SERVICE_LIST.map((s, i) => newItem({ service: s.id, tpl: s.tpl, title: s.name, url: 'https://' + s.domain, space: s.space, cat: s.cat, prepared: true, createdAt: now() + i }));
    St.env = env; St.data = data;
    St.vk = await crypto.subtle.importKey('raw', await crypto.subtle.exportKey('raw', vk), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
    log('create');
    St.env.data = await VC.seal(St.vk, data, 'data'); St.env.wrapsAt = now();
    await idbPut('kv', 'env|' + St.owner, St.env);
    form.pw.value = ''; form.pw2.value = '';
    showRecovery(recovery, true);
  }
  function showRecovery(key, firstTime) {
    openSheet(`
      <header class="sheet__head"><h2>Ta clé de secours</h2></header>
      <div class="sheet__body">
        <p class="muted">Si tu oublies ton mot de passe maître, c’est le <b>seul</b> moyen d’ouvrir ton coffre. Note-la sur papier ou garde-la dans un endroit sûr, hors de ce téléphone. Elle ne sera plus affichée.</p>
        <div class="reckey" data-reckey>${key.split('-').map((g) => `<span>${esc(g)}</span>`).join('')}</div>
        <div class="row gap">
          <button class="btn" data-act="rec-copy">${ic('copy')}<span>Copier</span></button>
          <button class="btn" data-act="rec-dl">${ic('download')}<span>Télécharger</span></button>
        </div>
        <label class="check"><input type="checkbox" data-rec-ok><span>Je l’ai mise en lieu sûr</span></label>
        <button class="btn btn--primary btn--lg" data-act="rec-done" disabled>${firstTime ? 'Ouvrir mon coffre' : 'Terminé'}</button>
      </div>`, { locked: true });
    St.pendingRecovery = key; St.recFirst = firstTime;
  }
  async function recoveryFlow() {
    openSheet(`
      <header class="sheet__head"><h2>Clé de secours</h2><button class="icon-btn" data-act="close" aria-label="Fermer">${ic('x')}</button></header>
      <form class="sheet__body form" data-form="recover" autocomplete="off" novalidate>
        <p class="muted">Saisis ta clé de secours (8 groupes de 5 caractères), puis choisis un nouveau mot de passe maître.</p>
        <label class="field"><span class="field__label">Clé de secours</span><input name="rk" class="mono" required spellcheck="false" autocapitalize="characters" placeholder="XXXXX-XXXXX-…"></label>
        <label class="field"><span class="field__label">Nouveau mot de passe maître</span><input type="password" name="pw" autocomplete="new-password" required spellcheck="false"><span class="meter" data-meter><i></i><i></i><i></i><i></i></span><span class="field__hint" data-meter-label></span></label>
        <label class="field"><span class="field__label">Confirme-le</span><input type="password" name="pw2" autocomplete="new-password" required spellcheck="false"></label>
        <p class="form__err" role="alert" hidden></p>
        <button class="btn btn--primary btn--lg" type="submit">Ouvrir et changer le mot de passe</button>
      </form>`);
  }
  async function doRecover(form) {
    const err = $('.form__err', form); const fail = (m) => { err.textContent = m; err.hidden = false; };
    const pw = form.pw.value;
    if (!weakOk(form, pw, fail)) return;
    if (pw !== form.pw2.value) return fail('Les deux mots de passe ne sont pas identiques.');
    let vk;
    try { vk = await VC.unlockWithRecovery(St.env, form.rk.value, true); } catch (e) { return fail('Clé de secours incorrecte.'); }
    await VC.rewrapPassword(St.env, vk, pw); St.env.wrapsAt = now();
    const key = await VC.rewrapRecovery(St.env, vk);
    const vk2 = await crypto.subtle.importKey('raw', await crypto.subtle.exportKey('raw', vk), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
    closeSheet();
    await openVault(vk2, 'unlock_rec', 0);
    log('pw_change'); log('rec_new'); persist();
    showRecovery(key, false);
  }

  /* ===== Démonstration : coffre en mémoire, jamais enregistré ===== */
  function demoData() {
    const d = defaultData();
    const mk = (o) => newItem(Object.assign({ createdAt: now() - 864e5 * Math.random() * 60 }, o));
    const plus = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
    d.items = [
      mk({ service: 'ionos', tpl: 'ionos', title: 'IONOS', url: 'https://ionos.be', space: 'stayclean', cat: 'sites', fav: true, fields: { accountName: 'Compte démo', customerNo: 'DEMO-000111', orderNo: 'CMD-DEMO-42', email: 'demo@exemple.be', password: 'Exemple@2024', domains: 'exemple-demo.be\nautre-demo.com', hosting: 'Web Hosting Plus', renewal: plus(19), price: '96', cycle: 'Annuelle', autoRenew: true, paymentAlias: 'Carte pro (alias)', twofa: 'Application' } }),
      mk({ service: 'wordpress', tpl: 'wordpress', title: 'Site vitrine (démo)', url: 'https://exemple-demo.be', space: 'stayclean', cat: 'sites', fields: { adminUrl: 'https://exemple-demo.be/wp-admin', adminUser: 'admin-demo', email: 'demo@exemple.be', password: VC.generate({ length: 22 }), host: 'IONOS', domain: 'exemple-demo.be', plugins: 'Plugin de cache — licence démo' } }),
      mk({ service: 'apple', tpl: 'apple', title: 'Apple', url: 'https://account.apple.com', space: 'perso', cat: 'admin', fav: true, fields: { appleId: 'prenom.demo@icloud.com', password: VC.passphrase({ words: 6 }), trustedPhone: '+32 400 00 00 00', twofa: 'Application', devices: 'iPhone de démonstration' } }),
      mk({ service: 'instagram', tpl: 'social', title: 'Instagram', url: 'https://instagram.com', space: 'perso', cat: 'social', fav: true, fields: { network: 'Instagram', username: '@compte.demo', email: 'demo@exemple.be', password: 'Exemple@2024', accountType: 'Personnel', twofa: 'Non déclarée' } }),
      mk({ service: 'gads', tpl: 'ads', title: 'Google Ads', url: 'https://ads.google.com', space: 'stayclean', cat: 'marketing', fields: { email: 'pub.demo@exemple.be', customerNo: '000-000-0000', password: 'Soleil1234', twofa: 'SMS' } }),
      mk({ service: 'metabiz', tpl: 'ads', title: 'Meta Business', url: 'https://business.facebook.com', space: 'stayclean', cat: 'marketing', fields: { email: 'pub.demo@exemple.be', password: VC.generate({ length: 18 }), twofa: 'Application' } }),
      mk({ service: 'shopify', tpl: 'shopify', title: 'Boutique démo', url: 'https://admin.shopify.com', space: 'autres', cat: 'ecommerce', fields: { store: 'boutique-demo', domain: 'boutique-demo.com', email: 'shop@exemple.be', password: VC.generate({ length: 20 }), subscription: 'Basic', price: '36', cycle: 'Mensuelle', renewal: plus(6), twofa: 'Application' } }),
      mk({ service: 'spotify', tpl: 'subscription', title: 'Spotify', url: 'https://spotify.com', space: 'perso', cat: 'fun', fields: { linkedAccount: 'demo@exemple.be', price: '11.99', cycle: 'Mensuelle', renewal: plus(3), autoRenew: true, cancelUrl: 'https://www.spotify.com/account/' } }),
      mk({ service: 'chatgpt', tpl: 'ai', title: 'ChatGPT', url: 'https://chatgpt.com', space: 'perso', cat: 'ai', fields: { email: 'demo@exemple.be', password: VC.generate({ length: 24 }), subscription: 'Plus', price: '23', cycle: 'Mensuelle', renewal: plus(12), twofa: 'Application' } }),
      mk({ service: 'revolutb', tpl: 'finance', title: 'Revolut Business', url: 'https://business.revolut.com', space: 'stayclean', cat: 'finance', fields: { email: 'pro.demo@exemple.be', password: VC.generate({ length: 20 }), phone: '+32 400 00 00 01', twofa: 'Application' } }),
      mk({ service: 'xerius', tpl: 'admin', title: 'Xerius', url: 'https://xerius.be', space: 'stayclean', cat: 'admin', fields: { customerNo: 'XR-DEMO-0000', email: 'demo@exemple.be' } }),
      mk({ service: 'claude', tpl: 'ai', title: 'Claude', url: 'https://claude.ai', space: 'perso', cat: 'ai' }),
      mk({ tpl: 'domainT', title: 'exemple-demo.be', url: 'https://exemple-demo.be', space: 'stayclean', cat: 'sites', fields: { host: 'IONOS', renewal: plus(26), price: '12', cycle: 'Annuelle', autoRenew: false } }),
      mk({ tpl: 'note', title: 'Codes Wi-Fi bureau (démo)', space: 'perso', cat: 'other', fields: { content: 'Réseau : Bureau-Demo\nCode : exemple-de-code' } }),
      mk({ tpl: 'apikey', title: 'Clé API Stripe (test)', space: 'stayclean', cat: 'software', fields: { apiKey: 'sk_test_DEMO_' + VC.generate({ length: 24, symbols: false }), techNotes: 'Clé de test fictive' } })
    ];
    d.items[0].lastUsed = now() - 36e5; d.items[2].lastUsed = now() - 72e5; d.items[3].lastUsed = now() - 864e5;
    d.activity = [{ id: uid(), t: now(), a: 'unlock', title: '' }];
    return d;
  }
  async function startDemo() {
    St.realEnv = St.env; St.demo = true;
    St.vk = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    St.data = demoData();
    await refreshFingerprints();
    closeSheet();
    $('#lock').hidden = true; $('#lock').innerHTML = '';
    touch(); startIdle(); ui.nav = 'all'; ui.mtab = 'home'; ui.mview = 'home'; ui.sel = null;
    render(); checkReminders();
  }

  /* ===== Éléments ===== */
  function newItem(o) {
    const t = now();
    return Object.assign({ id: uid(), service: null, tpl: 'universal', title: '', url: '', space: 'perso', cat: 'other', fav: false, fields: {}, custom: [], notes: '', files: [], createdAt: t, updatedAt: t, lastUsed: 0, deletedAt: 0 }, o);
  }
  function getItem(id) { return St.data.items.find((i) => i.id === id); }
  function saveItem(it) { it.updatedAt = now(); const i = St.data.items.findIndex((x) => x.id === it.id); if (i >= 0) St.data.items[i] = it; else St.data.items.push(it); }
  function purgeOldTrash() {
    const old = St.data.items.filter((i) => i.deletedAt && now() - i.deletedAt > 30 * 864e5);
    if (!old.length) return;
    old.forEach((i) => removeFiles((i.files || []).map((f) => f.id)));
    St.data.items = St.data.items.filter((i) => !old.includes(i));
  }

  /* ===== Filtrage, tri, recherche locale ===== */
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function haystack(it) {
    const s = it.service && VD.SERVICES[it.service];
    const parts = [it.title, s && s.name, s && s.domain, hostOf(it.url), spaceOf(it.space).name, catOf(it.cat)[1], tplOf(it).label, s && s.tags.join(' '),
      val(it, 'username'), val(it, 'adminUser'), val(it, 'email'), val(it, 'appleId'), val(it, 'store'), val(it, 'domain'), val(it, 'domains'), val(it, 'hosting'), val(it, 'host'), val(it, 'network'), val(it, 'subscription'), val(it, 'customerNo'), val(it, 'orderNo')];
    if (subInfo(it)) parts.push('abonnement abonnements');
    if (tplOf(it).kind === 'domain' || val(it, 'domains') || val(it, 'domain')) parts.push('domaine domaines');
    if (val(it, 'hosting') || val(it, 'host')) parts.push('hebergement hebergeur');
    return norm(parts.filter(Boolean).join(' '));
  }
  function search(q, list) {
    const nq = norm(q).replace(/[^a-z0-9@.\s-]/g, ' ');
    let intent = null; VD.FIELD_INTENT.forEach(([re, k]) => { if (!intent && re.test(q)) intent = k; });
    let toks = nq.split(/\s+/).filter((t) => t && !VD.STOP.has(t));
    if (intent) toks = toks.filter((t) => !/^(numero|client|commande|mot|passe|mdp|identifiant|login|email|mail|cle|api|codes?|recuperation|telephone|renouvellement|echeance)$/.test(t));
    if (!toks.length && !intent) return { items: list.slice(), intent: null };
    const scored = [];
    for (const it of list) {
      const h = haystack(it); const title = norm(it.title + ' ' + ((VD.SERVICES[it.service] || {}).name || ''));
      let score = 0; let ok = true;
      for (const t of toks) {
        const alts = [t].concat(VD.SYN[t] || []);
        let best = 0;
        for (const a of alts) {
          if (title.startsWith(a)) best = Math.max(best, 10);
          else if (new RegExp('\\b' + a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(title)) best = Math.max(best, 8);
          else if (h.includes(a)) best = Math.max(best, a === t ? 5 : 3);
          else if (a.length >= 4 && fuzzy(title, a)) best = Math.max(best, 2);
        }
        if (!best) { ok = false; break; } score += best;
      }
      if (!ok) continue;
      if (intent && !val(it, intent) && !fieldKeys(it).includes(intent)) continue;
      if (intent && val(it, intent)) score += 3;
      if (it.fav) score += 1; score += Math.min(2, (it.lastUsed || 0) / 1e13);
      scored.push([score, it]);
    }
    scored.sort((a, b) => b[0] - a[0] || a[1].title.localeCompare(b[1].title, 'fr'));
    return { items: scored.map((x) => x[1]), intent };
  }
  function fuzzy(h, t) { let i = 0; for (const c of h) { if (c === t[i]) i++; if (i === t.length) return true; } return false; }
  function filtered() {
    let list = ui.nav === 'trash' ? St.data.items.filter((i) => i.deletedAt) : live();
    switch (ui.nav) {
      case 'fav': list = list.filter((i) => i.fav); break;
      case 'recent': list = list.filter((i) => i.lastUsed).sort((a, b) => b.lastUsed - a.lastUsed).slice(0, 30); break;
      case 'logins': list = list.filter((i) => tplOf(i).kind === 'login'); break;
      case 'notes': list = list.filter((i) => tplOf(i).kind === 'note'); break;
      case 'docs': list = list.filter((i) => tplOf(i).kind === 'document' || (i.files || []).length); break;
      case 'domains': list = list.filter((i) => tplOf(i).kind === 'domain' || val(i, 'domains') || val(i, 'domain') || i.service === 'ionos'); break;
      case 'subs': list = list.filter((i) => subInfo(i)); break;
      default: break;
    }
    if (ui.space) list = list.filter((i) => i.space === ui.space);
    if (ui.cat) list = list.filter((i) => i.cat === ui.cat);
    if (ui.filter) list = list.filter((i) => itemAlerts(i).some((a) => a.k === ui.filter));
    if (ui.q) return search(ui.q, list);
    if (ui.nav !== 'recent') {
      const by = { alpha: (a, b) => a.title.localeCompare(b.title, 'fr'), recent: (a, b) => (b.lastUsed || b.updatedAt) - (a.lastUsed || a.updatedAt),
        cat: (a, b) => catOf(a.cat)[1].localeCompare(catOf(b.cat)[1], 'fr') || a.title.localeCompare(b.title, 'fr'),
        space: (a, b) => spaceOf(a.space).name.localeCompare(spaceOf(b.space).name, 'fr') || a.title.localeCompare(b.title, 'fr') };
      list.sort(by[ui.sort] || by.alpha);
    }
    return { items: list, intent: null };
  }

  /* ===== Rendu principal ===== */
  const NAV = [
    ['all', 'Tous les éléments', 'grid'], ['fav', 'Favoris', 'star'], ['recent', 'Récemment consultés', 'clock'],
    ['logins', 'Identifiants', 'key'], ['notes', 'Notes sécurisées', 'note'], ['docs', 'Documents', 'file'], ['domains', 'Domaines', 'globe'],
    ['subs', 'Abonnements', 'repeat'], ['security', 'Sécurité', 'shield'], ['trash', 'Corbeille', 'trash']
  ];
  const PAGE_NAVS = new Set(['security', 'subs-page', 'settings']);
  function render() {
    if (!St.data) return;
    const shell = $('#shell'); shell.hidden = false;
    document.body.classList.toggle('is-demo', St.demo);
    if (isMobile()) renderMobile(shell); else renderDesktop(shell);
    $('#tabbar').hidden = !isMobile();
    if (isMobile()) renderTabbar();
    paint(shell);
  }
  function countFor(nav) {
    const l = live();
    switch (nav) {
      case 'all': return l.length; case 'fav': return l.filter((i) => i.fav).length; case 'trash': return St.data.items.filter((i) => i.deletedAt).length;
      case 'subs': return l.filter((i) => subInfo(i)).length; case 'security': { const n = health().issues; return n || ''; }
      default: return '';
    }
  }
  function renderDesktop(shell) {
    const page = ui.nav === 'security' ? renderSecurity() : ui.nav === 'subs' ? null : ui.nav === 'settings' ? renderSettings() : null;
    const isSubs = ui.nav === 'subs' && !ui.sel;
    shell.className = 'shell' + (page || isSubs ? ' shell--page' : '');
    shell.innerHTML = `
      <aside class="sb" aria-label="Navigation du coffre">
        <div class="sb__brand">${LOGO}<div><b>Vault</b><span>Coffre-fort personnel</span></div>
          <a class="icon-btn sb__home" href="./" data-act="home" aria-label="Retour à StayClean">${ic('chev-l')}</a></div>
        <button class="sb__search" data-act="palette">${ic('search')}<span>Rechercher</span><kbd>${/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'} K</kbd></button>
        <nav class="sb__nav">${NAV.map(([id, label, icon]) => `<button class="sb__item${ui.nav === id && !ui.space && !ui.cat ? ' is-on' : ''}" data-act="nav" data-nav="${id}">${ic(icon)}<span>${label}</span><em>${countFor(id)}</em></button>`).join('')}</nav>
        <div class="sb__sec"><span>Espaces</span></div>
        <nav class="sb__nav">${St.data.spaces.map((s) => `<button class="sb__item${ui.space === s.id ? ' is-on' : ''}" data-act="space" data-space="${esc(s.id)}"><span class="dot" data-c="${esc(s.color)}"></span><span>${esc(s.name)}</span><em>${live().filter((i) => i.space === s.id).length}</em></button>`).join('')}
          <button class="sb__item sb__item--add" data-act="add-space">${ic('plus')}<span>Ajouter un espace</span></button></nav>
        <div class="sb__sec"><span>Catégories</span></div>
        <nav class="sb__nav">${VD.CATS.map(([id, label, icon]) => `<button class="sb__item${ui.cat === id ? ' is-on' : ''}" data-act="cat" data-cat="${id}">${ic(icon)}<span>${label}</span><em>${live().filter((i) => i.cat === id).length || ''}</em></button>`).join('')}</nav>
        <div class="sb__foot">
          <div class="sb__sync" id="syncState">${syncLabel()}</div>
          <div class="row">
            <button class="sb__item" data-act="nav" data-nav="settings">${ic('settings')}<span>Paramètres</span></button>
            <button class="icon-btn" data-act="lock" aria-label="Verrouiller maintenant" title="Verrouiller (⇧⌘L)">${ic('lock')}</button>
          </div>
        </div>
      </aside>
      ${page ? `<main class="page">${page}</main>` : isSubs ? `<main class="page">${renderSubs()}</main>` : `
      <section class="col col--list" aria-label="Liste">${renderListCol()}</section>
      <section class="col col--detail" aria-label="Détails">${ui.sel && getItem(ui.sel) ? renderDetail(getItem(ui.sel)) : renderDetailEmpty()}</section>`}`;
  }
  function listTitle() {
    if (ui.space) return spaceOf(ui.space).name;
    if (ui.cat) return catOf(ui.cat)[1];
    if (ui.filter) return { weak: 'Mots de passe faibles', reused: 'Mots de passe réutilisés', no2fa: 'Sans double authentification', incomplete: 'À compléter', renew: 'À renouveler', expired: 'Échéances dépassées' }[ui.filter];
    return (NAV.find((n) => n[0] === ui.nav) || NAV[0])[1];
  }
  function renderListCol() {
    const { items, intent } = filtered();
    const grouped = !ui.q && (ui.sort === 'cat' || ui.sort === 'space') && ui.nav !== 'recent';
    let rows = ''; let last = null;
    items.forEach((it) => {
      if (grouped) { const g = ui.sort === 'cat' ? catOf(it.cat)[1] : spaceOf(it.space).name; if (g !== last) { rows += `<li class="list__group">${esc(g)}</li>`; last = g; } }
      rows += rowHtml(it, intent);
    });
    return `
      <header class="list__head">
        <div class="list__title"><h2>${esc(listTitle())}</h2>${ui.filter || ui.space || ui.cat ? `<button class="chip chip--x" data-act="clear-filter">${ic('x')}<span>Effacer</span></button>` : ''}</div>
        <div class="list__tools">
          <label class="search">${ic('search')}<input type="search" data-input="q" value="${esc(ui.q)}" placeholder="Rechercher un compte…" aria-label="Rechercher" spellcheck="false" autocomplete="off"></label>
          ${ui.nav === 'trash' ? '' : `<button class="btn btn--primary" data-act="add">${ic('plus')}<span>Ajouter</span></button>`}
        </div>
        ${ui.nav === 'recent' || ui.q ? '' : `<div class="seg" role="tablist" aria-label="Trier">${[['alpha', 'A–Z'], ['recent', 'Récents'], ['cat', 'Catégorie'], ['space', 'Entreprise']].map(([k, l]) => `<button role="tab" aria-selected="${ui.sort === k}" class="seg__b${ui.sort === k ? ' is-on' : ''}" data-act="sort" data-sort="${k}">${l}</button>`).join('')}</div>`}
      </header>
      ${items.length ? `<ul class="list" role="listbox" aria-label="${esc(listTitle())}">${rows}</ul>` : emptyList()}
      ${ui.nav === 'trash' && items.length ? `<p class="list__note">${ic('info')}Les éléments sont supprimés définitivement après 30 jours.</p>` : ''}`;
  }
  function rowHtml(it, intent) {
    const al = itemAlerts(it).filter((a) => a.lvl !== 'muted');
    const sp = spaceOf(it.space);
    const sub = intent && val(it, intent) ? `<span class="row__intent">${esc(VD.F[intent].label)} · ${VD.F[intent].mask ? '••••••' : esc(String(val(it, intent)).split('\n')[0])}</span>` : `<span class="row__id">${esc(maskId(primaryId(it))) || (isEmptyItem(it) ? '<i>À compléter</i>' : esc(hostOf(it.url) || tplOf(it).label))}</span>`;
    return `<li class="lrow${ui.sel === it.id ? ' is-sel' : ''}" role="option" aria-selected="${ui.sel === it.id}" data-act="open" data-id="${it.id}" tabindex="0">
      ${tile(it)}
      <span class="lrow__main"><span class="lrow__t">${esc(it.title || 'Sans titre')}</span>${sub}</span>
      <span class="lrow__meta">
        ${al.length ? `<span class="adot adot--${al[0].lvl}" title="${esc(al.map((a) => a.t).join(' · '))}"></span>` : ''}
        <span class="spill" data-c="${esc(sp.color)}">${esc(sp.name)}</span>
        ${it.fav ? `<span class="star is-on" aria-label="Favori">${ic('star-fill')}</span>` : ''}
      </span>
      ${val(it, 'password') && !it.deletedAt ? `<span class="lrow__quick"><button class="icon-btn icon-btn--s" data-act="quick-copy" data-id="${it.id}" data-k="password" aria-label="Copier le mot de passe" title="Copier le mot de passe">${ic('key')}</button></span>` : ''}
    </li>`;
  }
  function emptyList() {
    if (ui.q) return `<div class="empty">${ic('search', 'empty__i')}<h3>Aucun résultat</h3><p>Rien ne correspond à « ${esc(ui.q)} ». Essaie le nom du service, un espace ou « numéro client ».</p></div>`;
    if (ui.nav === 'trash') return `<div class="empty">${ic('trash', 'empty__i')}<h3>Corbeille vide</h3><p>Ce que tu supprimes reste ici 30 jours.</p></div>`;
    if (ui.nav === 'fav') return `<div class="empty">${ic('star', 'empty__i')}<h3>Pas encore de favoris</h3><p>Touche l’étoile d’un compte pour l’avoir toujours sous la main.</p></div>`;
    if (ui.nav === 'recent') return `<div class="empty">${ic('clock', 'empty__i')}<h3>Rien de consulté</h3><p>Les comptes que tu ouvres apparaîtront ici.</p></div>`;
    return `<div class="empty">${ic('vault', 'empty__i')}<h3>Rien ici pour l’instant</h3><p>Ajoute ton premier élément : identifiant, note, document ou abonnement.</p><button class="btn btn--primary" data-act="add">${ic('plus')}<span>Ajouter</span></button></div>`;
  }
  function renderDetailEmpty() {
    const h = health();
    return `<div class="dempty">
      <div class="dempty__mark">${LOGO}</div>
      <h3>Sélectionne un élément</h3>
      <p>${live().length} élément${live().length > 1 ? 's' : ''} chiffré${live().length > 1 ? 's' : ''} · santé du coffre ${h.score}/100</p>
      <div class="dempty__keys"><span><kbd>${/Mac/.test(navigator.platform) ? '⌘' : 'Ctrl'}</kbd><kbd>K</kbd> rechercher</span><span><kbd>N</kbd> ajouter</span><span><kbd>⇧</kbd><kbd>${/Mac/.test(navigator.platform) ? '⌘' : 'Ctrl'}</kbd><kbd>L</kbd> verrouiller</span></div>
    </div>`;
  }

  /* --- Fiche d'un compte --- */
  function fieldRow(it, k, def, opts) {
    const v = val(it, k); const o = opts || {};
    const empty = v === '' || v == null || v === false;
    const revealed = ui.reveal && ui.reveal.id === it.id && ui.reveal.k === k;
    let shown;
    if (empty) shown = `<span class="fv__empty">Non renseigné</span>`;
    else if (def.type === 'toggle') shown = v ? 'Oui' : 'Non';
    else if (def.type === 'date') { const d = daysUntil(v); shown = `${esc(fmtDate(v))}${d != null ? ` <span class="fv__sub${d < 0 ? ' is-red' : d <= 30 ? ' is-amber' : ''}">${d < 0 ? `il y a ${-d} j` : d === 0 ? 'aujourd’hui' : `dans ${d} j`}</span>` : ''}`; }
    else if (def.type === 'money') shown = esc(fmtMoney(parseFloat(String(v).replace(',', '.')) || 0)) + (val(it, 'cycle') ? ` <span class="fv__sub">/${val(it, 'cycle') === 'Annuelle' ? 'an' : 'mois'}</span>` : '');
    else if (def.mask && !revealed) shown = `<span class="fv__mask" aria-label="Masqué">${'•'.repeat(def.type === 'note' ? 16 : 12)}</span>`;
    else if (def.mask) shown = `<span class="fv__secret">${colorize(String(v))}</span>`;
    else if (def.type === 'url') shown = `<a class="fv__link" href="${esc(normUrl(v))}" target="_blank" rel="noopener noreferrer">${esc(String(v).replace(/^https?:\/\//, ''))}</a>`;
    else if (def.type === 'note' || def.type === 'list') shown = `<span class="fv__multi">${esc(v)}</span>`;
    else if (k === 'twofa') shown = v === 'Non déclarée' ? `<span class="fv__warn">${ic('alert')}Non déclarée</span>` : `<span class="fv__ok">${ic('check')}${esc(v)}</span>`;
    else shown = esc(v);
    const isIntent = ui.intent === k;
    const strengthHtml = k === 'password' && !empty ? (() => { const s = VC.strength(v); return `<span class="pwq pwq--${s.score}" title="${s.bits} bits estimés"><i></i><i></i><i></i><i></i><b>${s.label}</b></span>`; })() : '';
    return `<div class="frow${isIntent ? ' is-intent' : ''}${o.custom ? ' frow--custom' : ''}" data-k="${esc(k)}">
      <div class="frow__l"><span class="flabel">${esc(o.label || def.label)}</span><div class="fv${def.mask ? ' fv--mono' : ''}">${shown}</div>${strengthHtml}</div>
      <div class="frow__a">
        ${def.mask && !empty ? `<button class="icon-btn icon-btn--s" data-act="${revealed ? 'hide' : 'reveal'}" data-id="${it.id}" data-k="${esc(k)}" aria-label="${revealed ? 'Masquer' : 'Afficher'}" title="${revealed ? 'Masquer' : 'Afficher'}">${ic(revealed ? 'eye-off' : 'eye')}</button>` : ''}
        ${(def.copy || o.custom) && !empty && def.type !== 'toggle' ? `<button class="icon-btn icon-btn--s" data-act="copy" data-id="${it.id}" data-k="${esc(k)}" aria-label="Copier ${esc(o.label || def.label)}" title="Copier">${ic('copy')}</button>` : ''}
        ${it.deletedAt ? '' : `<button class="icon-btn icon-btn--s" data-act="edit-field" data-id="${it.id}" data-k="${esc(k)}" aria-label="Modifier ${esc(o.label || def.label)}" title="Modifier">${ic('pencil')}</button>`}
      </div>
    </div>`;
  }
  function colorize(s) { return [...s].map((c) => /\d/.test(c) ? `<b class="cd">${esc(c)}</b>` : /[^A-Za-zÀ-ÿ0-9\s]/.test(c) ? `<b class="cs">${esc(c)}</b>` : esc(c)).join(''); }
  function renderDetail(it) {
    const s = it.service && VD.SERVICES[it.service]; const sp = spaceOf(it.space); const tpl = tplOf(it);
    const keys = fieldKeys(it); const al = itemAlerts(it);
    const filled = (k) => { const v = val(it, k); return !(v === '' || v == null || v === false); };
    const allEmpty = isEmptyItem(it);
    const accKeys = keys.filter((k) => !VD.RENEW.includes(k));
    const renKeys0 = keys.filter((k) => VD.RENEW.includes(k));
    /* champs vides repliés : on ne montre que ce qui est renseigné, le reste se complète d'un geste */
    const idKeys = allEmpty ? [] : accKeys.filter(filled); const secretKeys = [];
    const renKeys = allEmpty ? [] : renKeys0.filter((k) => filled(k) || (k === 'autoRenew' && filled('renewal')));
    const missing = allEmpty ? [] : keys.filter((k) => !filled(k) && !renKeys.includes(k));
    const url = normUrl(it.url || (s ? 'https://' + s.domain : ''));
    const si = subInfo(it);
    return `
      <article class="det" aria-label="${esc(it.title)}">
        <header class="det__head">
          ${isMobile() ? `<button class="icon-btn det__back" data-act="back" aria-label="Retour">${ic('chev-l')}</button>` : ''}
          ${tile(it, 'xl')}
          <div class="det__id">
            <h1>${esc(it.title || 'Sans titre')}</h1>
            ${url ? `<a class="det__url" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(hostOf(url))}</a>` : `<span class="det__url">${esc(tpl.label)}</span>`}
            <div class="det__chips"><span class="spill" data-c="${esc(sp.color)}">${esc(sp.name)}</span><span class="chip">${ic(catOf(it.cat)[2])}${esc(catOf(it.cat)[1])}</span></div>
          </div>
          <div class="det__actions">
            ${it.deletedAt ? `<button class="btn" data-act="restore" data-id="${it.id}">${ic('undo')}<span>Restaurer</span></button><button class="btn btn--danger" data-act="purge" data-id="${it.id}">${ic('trash')}<span>Supprimer</span></button>` : `
            ${url ? `<a class="btn btn--primary" href="${esc(url)}" target="_blank" rel="noopener noreferrer" data-act="open-site" data-id="${it.id}">${ic('external')}<span>Ouvrir le site</span></a>` : ''}
            <button class="icon-btn${it.fav ? ' is-fav' : ''}" data-act="fav" data-id="${it.id}" aria-pressed="${it.fav}" aria-label="${it.fav ? 'Retirer des favoris' : 'Ajouter aux favoris'}" title="Favori">${ic(it.fav ? 'star-fill' : 'star')}</button>
            <button class="icon-btn" data-act="edit" data-id="${it.id}" aria-label="Modifier" title="Modifier">${ic('pencil')}</button>
            <button class="icon-btn" data-act="trash" data-id="${it.id}" aria-label="Mettre à la corbeille" title="Corbeille">${ic('trash')}</button>`}
          </div>
        </header>
        ${al.length ? `<div class="det__alerts">${al.map((a) => `<span class="alert alert--${a.lvl}">${ic(a.lvl === 'red' ? 'alert' : a.k === 'incomplete' ? 'pencil' : 'clock')}${esc(a.t)}</span>`).join('')}</div>` : ''}
        ${tpl.warn ? `<p class="det__warn">${ic('info')}${esc(tpl.warn)}</p>` : ''}
        ${isEmptyItem(it) && !it.deletedAt ? `<div class="det__todo"><div><b>Compte prêt à compléter</b><span>${esc(keys.slice(0, 5).map((k) => VD.F[k].label).join(' · '))}${keys.length > 5 ? '…' : ''}. Chiffré sur cet appareil dès l’enregistrement.</span></div><button class="btn btn--primary" data-act="edit" data-id="${it.id}">${ic('pencil')}<span>Compléter</span></button></div>` : ''}
        ${idKeys.length || missing.length ? `<section class="card"><h3 class="card__t">Accès</h3>${idKeys.map((k) => fieldRow(it, k, VD.F[k])).join('')}${missing.length && !it.deletedAt ? `<button class="frow frow--missing" data-act="edit-field" data-id="${it.id}" data-k="${esc(missing[0])}">${ic('plus')}<span>À compléter : ${esc(missing.map((k) => VD.F[k].label).join(' · '))}</span></button>` : ''}</section>` : ''}
        ${(it.custom || []).length ? `<section class="card"><h3 class="card__t">Champs personnalisés</h3>${it.custom.map((c) => fieldRow({ id: it.id, deletedAt: it.deletedAt, fields: { ['c:' + c.id]: c.value }, tpl: it.tpl }, 'c:' + c.id, { label: c.label, type: c.type, mask: c.type === 'secret', copy: true }, { custom: true, label: c.label })).join('')}</section>` : ''}
        ${renKeys.length ? `<section class="card"><h3 class="card__t">Abonnement et renouvellement${si ? `<span class="card__aside">${esc(fmtMoney(si.monthly))}/mois · ${esc(fmtMoney(si.yearly))}/an</span>` : ''}</h3>${renKeys.map((k) => fieldRow(it, k, VD.F[k])).join('')}</section>` : ''}
        <section class="card"><h3 class="card__t">Notes privées</h3><div class="frow"><div class="frow__l"><div class="fv fv__multi">${it.notes ? esc(it.notes) : '<span class="fv__empty">Aucune note</span>'}</div></div><div class="frow__a">${it.deletedAt ? '' : `<button class="icon-btn icon-btn--s" data-act="edit-field" data-id="${it.id}" data-k="notes" aria-label="Modifier les notes">${ic('pencil')}</button>`}</div></div></section>
        <section class="card"><h3 class="card__t">Documents associés${it.deletedAt ? '' : `<button class="link-btn" data-act="attach" data-id="${it.id}">${ic('plus')}Ajouter</button>`}</h3>
          ${(it.files || []).length ? `<ul class="files">${it.files.map((f) => `<li>${ic('file')}<span class="files__n">${esc(f.name)}<small>${esc(fmtSize(f.size))} · chiffré</small></span><button class="icon-btn icon-btn--s" data-act="file-open" data-id="${it.id}" data-f="${esc(f.id)}" aria-label="Ouvrir ${esc(f.name)}">${ic('download')}</button>${it.deletedAt ? '' : `<button class="icon-btn icon-btn--s" data-act="file-del" data-id="${it.id}" data-f="${esc(f.id)}" aria-label="Retirer ${esc(f.name)}">${ic('x')}</button>`}</li>`).join('')}</ul>` : `<p class="fv__empty pad">Aucun document. Contrats, factures, captures : tout est chiffré avant d’être enregistré.</p>`}
        </section>
        <p class="det__meta">Dernière modification ${esc(fmtWhen(it.updatedAt))}${it.lastUsed ? ` · consulté ${esc(fmtWhen(it.lastUsed))}` : ''} · créé ${esc(fmtWhen(it.createdAt))}</p>
      </article>`;
  }
  const fmtSize = (n) => n > 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' Mo' : Math.max(1, Math.round(n / 1e3)) + ' Ko';

  /* ===== Santé du coffre ===== */
  function health() {
    const l = live(); const c = { weak: [], reused: [], no2fa: [], incomplete: [], expired: [], renew: [], domains: [] };
    l.forEach((it) => {
      itemAlerts(it).forEach((a) => { if (c[a.k]) c[a.k].push(it); });
      const r = val(it, 'renewal'); const d = daysUntil(r);
      if ((tplOf(it).kind === 'domain' || val(it, 'domains') || val(it, 'domain')) && r && d != null && d <= 60) c.domains.push(it);
    });
    const withPw = l.filter((i) => val(i, 'password')).length || 1;
    const score = Math.max(0, Math.round(100 - 40 * c.weak.length / withPw - 35 * c.reused.length / withPw - 15 * c.no2fa.length / withPw - 10 * Math.min(1, c.expired.length / 3)));
    return Object.assign(c, { score: l.some((i) => val(i, 'password')) ? score : 100, issues: c.weak.length + c.reused.length + c.expired.length });
  }
  function renderSecurity() {
    const h = health();
    const tiles = [
      ['weak', 'Mots de passe faibles', h.weak.length, 'red', 'Trop courts ou prévisibles.'],
      ['reused', 'Mots de passe réutilisés', h.reused.length, 'red', 'Un même mot de passe sur plusieurs comptes.'],
      ['no2fa', 'Sans double authentification', h.no2fa.length, 'amber', 'Aucune protection supplémentaire déclarée.'],
      ['incomplete', 'Informations incomplètes', h.incomplete.length, 'muted', 'Comptes préparés à compléter.'],
      ['domains', 'Domaines bientôt expirés', h.domains.length, 'amber', 'Dans les 60 prochains jours.'],
      ['renew', 'Abonnements à renouveler', h.renew.length, 'muted', 'Dans les 30 prochains jours.']
    ];
    const ring = 2 * Math.PI * 52; const off = ring * (1 - h.score / 100);
    const tone = h.score >= 80 ? 'good' : h.score >= 55 ? 'mid' : 'bad';
    return `
      <header class="page__head"><div><h1>Santé de mon coffre</h1><p class="muted">Analyse faite sur cet appareil. Aucun mot de passe ne le quitte.</p></div></header>
      <div class="sec">
        <section class="card sec__score">
          <svg class="ring ring--${tone}" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52"/><circle class="ring__v" cx="60" cy="60" r="52" stroke-dasharray="${ring.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/></svg>
          <div class="sec__num"><b>${h.score}</b><span>sur 100</span></div>
          <div class="sec__txt"><h3>${h.score >= 80 ? 'Ton coffre est en bonne santé' : h.score >= 55 ? 'Quelques points à renforcer' : 'Des accès sont exposés'}</h3><p class="muted">${h.issues ? `${h.issues} point${h.issues > 1 ? 's' : ''} à corriger en priorité.` : 'Rien d’urgent à corriger.'}</p>
          <button class="btn" data-act="generator">${ic('dice')}<span>Générateur de mots de passe</span></button></div>
        </section>
        <div class="sec__grid">${tiles.map(([k, l, n, lvl, sub]) => `<button class="stat stat--${n ? lvl : 'ok'}" data-act="health-filter" data-f="${k}"><span class="stat__n">${n}</span><span class="stat__l">${l}</span><span class="stat__s">${n ? sub : 'Rien à signaler.'}</span>${ic('chev-r', 'stat__go')}</button>`).join('')}</div>
        <section class="card"><h3 class="card__t">Dernières activités de sécurité</h3>
          <ul class="activity">${St.data.activity.slice(0, 12).map((a) => `<li><span class="activity__i">${ic(/unlock/.test(a.a) ? 'unlock' : a.a === 'fails' ? 'alert' : a.a === 'copy' ? 'copy' : a.a === 'reveal' ? 'eye' : /trash|purge/.test(a.a) ? 'trash' : 'shield')}</span><span class="activity__t">${esc(ACT_LABEL[a.a] || a.a)}${a.title ? ` · <b>${esc(a.title)}</b>` : ''}</span><time>${esc(fmtWhen(a.t))}</time></li>`).join('') || '<li class="muted">Aucune activité.</li>'}</ul>
        </section>
      </div>`;
  }

  /* ===== Abonnements ===== */
  function renderSubs() {
    const subs = live().map((i) => [i, subInfo(i)]).filter((x) => x[1]);
    const tot = subs.reduce((a, [, s]) => a + s.monthly, 0);
    const perso = subs.filter(([i]) => i.space === 'perso').reduce((a, [, s]) => a + s.monthly, 0);
    const bySpace = {}; subs.forEach(([i, s]) => { bySpace[i.space] = (bySpace[i.space] || 0) + s.monthly; });
    const upcoming = subs.filter(([, s]) => s.next).sort((a, b) => a[1].days - b[1].days);
    const months = []; const d0 = new Date(); d0.setDate(1);
    for (let m = 0; m < 12; m++) {
      const d = new Date(d0.getFullYear(), d0.getMonth() + m, 1); const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
      const due = []; subs.forEach(([i, s]) => {
        if (!s.next) return; const n = new Date(s.next + 'T00:00:00');
        if (s.annual) { if (n.getMonth() === d.getMonth() && (n.getFullYear() === d.getFullYear() || val(i, 'autoRenew'))) due.push([i, s.price]); }
        else if (`${n.getFullYear()}-${pad(n.getMonth() + 1)}` <= key && (val(i, 'autoRenew') || `${n.getFullYear()}-${pad(n.getMonth() + 1)}` === key)) due.push([i, s.price]);
      });
      months.push({ d, due, sum: due.reduce((a, x) => a + x[1], 0) });
    }
    const maxM = Math.max(1, ...months.map((m) => m.sum));
    return `
      <header class="page__head"><div><h1>Abonnements</h1><p class="muted">${subs.length} abonnement${subs.length > 1 ? 's' : ''} suivi${subs.length > 1 ? 's' : ''} · rappels 30, 7, 3 et 1 jour avant</p></div>
        <button class="btn btn--primary" data-act="add-sub">${ic('plus')}<span>Ajouter un abonnement</span></button></header>
      ${subs.length ? `
      <div class="kpis">
        <div class="kpi"><span>Total mensuel</span><b>${esc(fmtMoney(tot))}</b></div>
        <div class="kpi"><span>Total annuel</span><b>${esc(fmtMoney(tot * 12))}</b></div>
        <div class="kpi"><span>Personnel</span><b>${esc(fmtMoney(perso))}<small>/mois</small></b></div>
        <div class="kpi"><span>Professionnel</span><b>${esc(fmtMoney(tot - perso))}<small>/mois</small></b></div>
      </div>
      <div class="subs">
        <section class="card"><h3 class="card__t">Prochaines échéances</h3>
          <ul class="upc">${upcoming.map(([i, s]) => `<li data-act="open" data-id="${i.id}" tabindex="0">${tile(i, 's')}<span class="upc__m"><b>${esc(i.title)}</b><small>${esc(fmtDate(s.next))}${val(i, 'autoRenew') ? ' · auto' : ''}</small></span><span class="upc__d${s.days <= 7 ? ' is-amber' : ''}${s.days < 0 ? ' is-red' : ''}">${s.days < 0 ? 'dépassée' : s.days === 0 ? 'aujourd’hui' : `J−${s.days}`}</span><span class="upc__p">${esc(fmtMoney(s.price))}</span></li>`).join('') || '<li class="muted pad">Aucune date renseignée.</li>'}</ul>
        </section>
        <section class="card"><h3 class="card__t">Répartition par entreprise</h3>
          <ul class="bars">${Object.entries(bySpace).sort((a, b) => b[1] - a[1]).map(([sid, v]) => { const sp = spaceOf(sid); return `<li><span class="bars__l"><span class="dot" data-c="${esc(sp.color)}"></span>${esc(sp.name)}</span><span class="bars__t"><i data-w="${Math.round(100 * v / tot)}" data-c="${esc(sp.color)}"></i></span><b>${esc(fmtMoney(v))}<small>/mois</small></b></li>`; }).join('')}</ul>
        </section>
        <section class="card subs__cal"><h3 class="card__t">Calendrier de renouvellement</h3>
          <div class="cal">${months.map((m) => `<div class="cal__m${m.due.length ? ' has' : ''}"><span class="cal__n">${esc(m.d.toLocaleDateString('fr-BE', { month: 'short' }))}${m.d.getMonth() === 0 || m === months[0] ? ` <small>${m.d.getFullYear()}</small>` : ''}</span><span class="cal__bar"><i data-h="${Math.round(100 * m.sum / maxM)}"></i></span><b>${m.sum ? esc(fmtMoney(m.sum)) : '—'}</b><span class="cal__who">${m.due.slice(0, 3).map(([i]) => tile(i, 'xs')).join('')}</span></div>`).join('')}</div>
        </section>
      </div>` : `<div class="empty">${ic('repeat', 'empty__i')}<h3>Aucun abonnement suivi</h3><p>Renseigne le montant et la prochaine échéance d’un compte (IONOS, Spotify, Shopify…) pour voir ici tes totaux et tes rappels.</p><button class="btn btn--primary" data-act="add-sub">${ic('plus')}<span>Ajouter un abonnement</span></button></div>`}`;
  }
  function applyBars(root) {
    $$('[data-w]', root).forEach((el) => el.style.setProperty('--w', el.dataset.w + '%'));
    $$('[data-h]', root).forEach((el) => el.style.setProperty('--h', Math.max(4, +el.dataset.h) + '%'));
  }
  function checkReminders() {
    const out = [];
    live().forEach((it) => {
      const si = subInfo(it); const r = si ? si.next : val(it, 'renewal'); const d = daysUntil(r);
      if (d == null || d < 0) return;
      const th = [1, 3, 7, 30].find((t) => d <= t); if (!th) return;
      const key = `${it.id}|${r}|${th}`;
      if (St.data.reminded[key]) return;
      St.data.reminded[key] = now(); out.push([it, d]);
    });
    if (!out.length) return;
    if (!St.demo) persist();
    const first = out.sort((a, b) => a[1] - b[1])[0];
    toast(out.length === 1 ? `${first[0].title} : renouvellement ${first[1] === 0 ? 'aujourd’hui' : `dans ${first[1]} jour${first[1] > 1 ? 's' : ''}`}.` : `${out.length} renouvellements approchent. Le plus proche : ${first[0].title}.`, 'info', 6000);
  }

  /* ===== Paramètres ===== */
  function renderSettings() {
    const s = St.data.settings; const pks = (St.env && St.env.wraps.pk) || [];
    const opt = (name, list, cur) => `<select data-setting="${name}">${list.map(([v, l]) => `<option value="${v}"${String(cur) === String(v) ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
    return `
      <header class="page__head"><div><h1>Paramètres</h1><p class="muted">${St.demo ? 'Démonstration : rien n’est enregistré.' : 'Ces réglages sont chiffrés avec le coffre.'}</p></div></header>
      <div class="settings">
        <section class="card"><h3 class="card__t">Verrouillage</h3>
          <div class="srow"><div><b>Verrouillage automatique</b><span>Après une période sans activité. Aussi dès que l’appli reste plus de 30 s en arrière-plan.</span></div>${opt('autoLock', [[1, '1 minute'], [5, '5 minutes'], [15, '15 minutes'], [30, '30 minutes']], s.autoLock)}</div>
          <div class="srow"><div><b>Masquage automatique</b><span>Un mot de passe affiché se masque seul.</span></div>${opt('revealSec', [[10, '10 secondes'], [20, '20 secondes'], [60, '1 minute']], s.revealSec)}</div>
          <div class="srow"><div><b>Effacer le presse-papiers</b><span>Après une copie, quand le système le permet.</span></div>${opt('clipSec', [[15, '15 secondes'], [30, '30 secondes'], [60, '1 minute'], [90, '90 secondes']], s.clipSec)}</div>
          <div class="srow"><div><b>Verrouiller maintenant</b><span>Raccourci : ⇧ ${/Mac/.test(navigator.platform) ? '⌘' : 'Ctrl'} L</span></div><button class="btn" data-act="lock">${ic('lock')}<span>Verrouiller</span></button></div>
        </section>
        <section class="card"><h3 class="card__t">Biométrie et appareils</h3>
          ${pks.length ? pks.map((p) => `<div class="srow"><div><b>${ic('faceid')} ${esc(p.label)}</b><span>Activé ${esc(fmtWhen(p.at))}</span></div><button class="btn btn--ghost-danger" data-act="bio-remove" data-pk="${esc(p.id)}">Révoquer</button></div>`).join('') : `<p class="muted pad">Aucun appareil biométrique. Le mot de passe maître reste toujours possible.</p>`}
          <div class="srow"><div><b>Face ID / Touch ID sur cet appareil</b><span id="bioSupport">Vérification…</span></div><button class="btn" data-act="bio-add" ${St.demo ? 'disabled' : ''}>${ic('faceid')}<span>Activer</span></button></div>
          <div class="srow"><div><b>Révoquer tous les appareils</b><span>Nouvelle clé de coffre : les données sont rechiffrées, la biométrie est retirée partout et les anciennes copies ne s’ouvrent plus avec elle.</span></div><button class="btn btn--ghost-danger" data-act="rotate" ${St.demo ? 'disabled' : ''}>Révoquer</button></div>
        </section>
        <section class="card"><h3 class="card__t">Mot de passe maître et secours</h3>
          <div class="srow"><div><b>Changer le mot de passe maître</b><span>Demande ton mot de passe actuel.</span></div><button class="btn" data-act="pw-change" ${St.demo ? 'disabled' : ''}>Changer</button></div>
          <div class="srow"><div><b>Nouvelle clé de secours</b><span>L’ancienne ne fonctionnera plus.</span></div><button class="btn" data-act="rec-new" ${St.demo ? 'disabled' : ''}>Générer</button></div>
        </section>
        <section class="card"><h3 class="card__t">Sauvegarde</h3>
          <div class="srow"><div><b>Export chiffré</b><span>Un fichier illisible sans ton mot de passe maître ou ta clé de secours, documents compris.</span></div><button class="btn" data-act="export" ${St.demo ? 'disabled' : ''}>${ic('download')}<span>Exporter</span></button></div>
          <div class="srow"><div><b>Importer une sauvegarde</b><span>Fusionne une sauvegarde Vault dans ce coffre.</span></div><button class="btn" data-act="import" ${St.demo ? 'disabled' : ''}>${ic('upload')}<span>Importer</span></button></div>
          <div class="srow"><div><b>Synchronisation</b><span>${St.uid ? 'Texte chiffré dans l’espace privé de ton compte StayClean. Personne d’autre n’y a accès, et même toi sans mot de passe maître tu n’y lis rien.' : 'Pas de compte StayClean connecté sur cet appareil : le coffre reste ici.'}</span></div><span class="sync-inline">${syncLabel()}</span></div>
        </section>
        <section class="card"><h3 class="card__t">Apparence</h3>
          <div class="srow"><div><b>Thème</b><span>Le mode sombre suit ton téléphone par défaut.</span></div>${opt('theme', [['system', 'Comme le système'], ['light', 'Clair'], ['dark', 'Sombre']], s.theme)}</div>
        </section>
        <section class="card"><h3 class="card__t">Espaces</h3>
          ${St.data.spaces.map((sp) => `<div class="srow"><div><b><span class="dot" data-c="${esc(sp.color)}"></span> ${esc(sp.name)}</b><span>${live().filter((i) => i.space === sp.id).length} élément(s)</span></div><button class="btn" data-act="space-rename" data-space="${esc(sp.id)}">Renommer</button></div>`).join('')}
          <div class="srow"><div><b>Ajouter un espace</b><span>Une entreprise, un projet, la famille…</span></div><button class="btn" data-act="add-space">${ic('plus')}<span>Ajouter</span></button></div>
        </section>
        <section class="card"><h3 class="card__t">Sécurité technique</h3>
          <ul class="guar">
            <li>${ic('check')}Chiffrement AES-256-GCM sur l’appareil, clé dérivée par PBKDF2-SHA256 (600 000 itérations), avec l’API Web Crypto du navigateur.</li>
            <li>${ic('check')}Le serveur ne stocke qu’un bloc chiffré dans l’espace privé de ton compte (règles : toi seul).</li>
            <li>${ic('check')}Rien dans localStorage, l’URL, les journaux, les notifications, l’analytique ni une IA. Aucun script publicitaire ni de suivi.</li>
            <li>${ic('check')}Page isolée : politique de sécurité du contenu stricte, aucun cadre, logos dessinés localement.</li>
            <li>${ic('alert')}<span>Pas encore d’audit indépendant. Fais valider le code par un spécialiste avant d’y mettre tes accès les plus critiques (banque, Apple, e-mail principal).</span></li>
          </ul>
        </section>
        <section class="card card--danger"><h3 class="card__t">Zone sensible</h3>
          <div class="srow"><div><b>Supprimer le coffre</b><span>Efface le coffre de cet appareil et de ton compte. Irréversible.</span></div><button class="btn btn--danger" data-act="vault-delete" ${St.demo ? 'disabled' : ''}>Supprimer</button></div>
        </section>
      </div>`;
  }

  /* ===== Mobile ===== */
  function renderTabbar() {
    const t = $('#tabbar');
    const tabs = [['home', 'Accueil', 'home'], ['vault', 'Coffre', 'vault'], ['add', 'Ajouter', 'plus'], ['security', 'Sécurité', 'shield'], ['profile', 'Profil', 'user']];
    t.innerHTML = `<div class="tabbar__in">${tabs.map(([id, l, i]) => id === 'add' ? `<button class="tab tab--add" data-act="add" aria-label="Ajouter">${ic(i)}</button>` : `<button class="tab${ui.mtab === id ? ' is-on' : ''}" data-act="mtab" data-tab="${id}" aria-current="${ui.mtab === id ? 'page' : 'false'}">${ic(i)}<span>${l}</span></button>`).join('')}</div>`;
  }
  function renderMobile(shell) {
    shell.className = 'shell shell--m';
    let body;
    if (ui.mview === 'detail' && ui.sel && getItem(ui.sel)) body = renderDetail(getItem(ui.sel));
    else if (ui.mtab === 'home') body = renderMHome();
    else if (ui.mtab === 'vault') body = renderMVault();
    else if (ui.mtab === 'security') body = ui.mview === 'subs' ? `<div class="mpage"><button class="mback" data-act="mview" data-v="home">${ic('chev-l')}Retour</button>${renderSubs()}</div>` : `<div class="mpage">${renderSecurity()}</div>`;
    else body = `<div class="mpage">${renderMProfile()}</div>`;
    if (ui.mview === 'subs' && ui.mtab !== 'security') body = `<div class="mpage"><button class="mback" data-act="mview" data-v="home">${ic('chev-l')}Retour</button>${renderSubs()}</div>`;
    shell.innerHTML = `${St.demo ? `<div class="demo-bar">${ic('info')}Démonstration · données fictives · rien n’est enregistré <button data-act="lock">Quitter</button></div>` : ''}${body}`;
    applyBars(shell);
  }
  function renderMHome() {
    const l = live(); const favs = l.filter((i) => i.fav); const rec = l.filter((i) => i.lastUsed).sort((a, b) => b.lastUsed - a.lastUsed).slice(0, 4);
    const h = health(); const ren = l.map((i) => [i, subInfo(i) ? subInfo(i).next : val(i, 'renewal')]).filter(([, r]) => r && daysUntil(r) != null && daysUntil(r) >= -7 && daysUntil(r) <= 45).sort((a, b) => daysUntil(a[1]) - daysUntil(b[1])).slice(0, 4);
    const hr = new Date().getHours();
    return `<div class="mhome">
      <header class="mhome__top">
        <a class="icon-btn" href="./" data-act="home" aria-label="Retour à StayClean">${ic('chev-l')}</a>
        <div class="mhome__brand">${LOGO}<b>Vault</b></div>
        <button class="icon-btn" data-act="lock" aria-label="Verrouiller">${ic('lock')}</button>
      </header>
      <h1 class="mhome__hi">${hr < 5 || hr >= 18 ? 'Bonsoir' : 'Bonjour'} ${esc(firstName())}</h1>
      <button class="msearch" data-act="palette">${ic('search')}<span>Rechercher un compte, un numéro…</span></button>
      <section class="msec"><header><h2>Favoris</h2><button class="link-btn" data-act="mgo" data-nav="fav">Tout voir</button></header>
        ${favs.length ? `<div class="favs">${favs.slice(0, 12).map((i) => `<button class="fav" data-act="open" data-id="${i.id}">${tile(i, 'l')}<span>${esc(i.title)}</span></button>`).join('')}</div>` : `<p class="muted msec__empty">Touche l’étoile d’un compte pour l’épingler ici.</p>`}
      </section>
      <section class="msec"><header><h2>Accès rapides</h2></header>
        <div class="quick">${[['logins', 'Identifiants', 'key'], ['notes', 'Notes', 'note'], ['docs', 'Documents', 'file'], ['domains', 'Domaines', 'globe'], ['subs', 'Abonnements', 'repeat'], ['gen', 'Générateur', 'dice']].map(([n, l2, i]) => `<button class="qk" data-act="${n === 'gen' ? 'generator' : n === 'subs' ? 'mview' : 'mgo'}" data-nav="${n}" data-v="subs">${ic(i)}<span>${l2}</span></button>`).join('')}</div>
      </section>
      ${rec.length ? `<section class="msec"><header><h2>Derniers consultés</h2></header><ul class="list list--m">${rec.map((i) => rowHtml(i)).join('')}</ul></section>` : ''}
      <section class="msec"><header><h2>Alertes de sécurité</h2><button class="link-btn" data-act="mtab" data-tab="security">Santé ${h.score}/100</button></header>
        ${h.issues || h.no2fa.length ? `<div class="malerts">${[['weak', 'faible', 'faibles', h.weak.length, 'red'], ['reused', 'réutilisé', 'réutilisés', h.reused.length, 'red'], ['no2fa', 'sans double authentification', 'sans double authentification', h.no2fa.length, 'amber'], ['expired', 'échéance dépassée', 'échéances dépassées', h.expired.length, 'red']].filter((x) => x[3]).map(([k, s1, s2, n, lvl]) => `<button class="malert malert--${lvl}" data-act="health-filter" data-f="${k}"><b>${n}</b><span>${k === 'weak' || k === 'reused' ? `mot${n > 1 ? 's' : ''} de passe ${n > 1 ? s2 : s1}` : k === 'no2fa' ? `compte${n > 1 ? 's' : ''} ${s1}` : n > 1 ? s2 : s1}</span>${ic('chev-r')}</button>`).join('')}</div>` : `<p class="mok">${ic('check')}Aucune alerte.</p>`}
      </section>
      <section class="msec"><header><h2>Renouvellements à venir</h2><button class="link-btn" data-act="mview" data-v="subs">Abonnements</button></header>
        ${ren.length ? `<ul class="upc">${ren.map(([i, r]) => { const d = daysUntil(r); const si = subInfo(i); return `<li data-act="open" data-id="${i.id}">${tile(i, 's')}<span class="upc__m"><b>${esc(i.title)}</b><small>${esc(fmtDate(r))}</small></span><span class="upc__d${d <= 7 ? ' is-amber' : ''}${d < 0 ? ' is-red' : ''}">${d < 0 ? 'dépassée' : d === 0 ? 'aujourd’hui' : `J−${d}`}</span>${si ? `<span class="upc__p">${esc(fmtMoney(si.price))}</span>` : ''}</li>`; }).join('')}</ul>` : `<p class="muted msec__empty">Rien dans les 45 prochains jours.</p>`}
      </section>
      <p class="mfoot" id="syncState">${syncLabel()}</p>
    </div>`;
  }
  function renderMVault() {
    const { items, intent } = filtered();
    const chips = [['all', 'Tout'], ['fav', 'Favoris'], ['logins', 'Identifiants'], ['notes', 'Notes'], ['docs', 'Documents'], ['domains', 'Domaines'], ['subs', 'Abonnements'], ['trash', 'Corbeille']];
    return `<div class="mvault">
      <header class="mvault__head"><h1>${esc(ui.space || ui.cat || ui.filter ? listTitle() : 'Coffre')}</h1>${ui.space || ui.cat || ui.filter ? `<button class="chip chip--x" data-act="clear-filter">${ic('x')}<span>Effacer</span></button>` : ''}</header>
      <label class="search search--m">${ic('search')}<input type="search" data-input="q" value="${esc(ui.q)}" placeholder="Rechercher" aria-label="Rechercher" spellcheck="false" autocomplete="off"></label>
      <div class="mchips">${chips.map(([n, l]) => `<button class="mchip${ui.nav === n && !ui.space && !ui.cat ? ' is-on' : ''}" data-act="nav" data-nav="${n}">${l}</button>`).join('')}
        ${St.data.spaces.map((s) => `<button class="mchip${ui.space === s.id ? ' is-on' : ''}" data-act="space" data-space="${esc(s.id)}"><span class="dot" data-c="${esc(s.color)}"></span>${esc(s.name)}</button>`).join('')}</div>
      ${ui.q ? '' : `<div class="seg seg--m">${[['alpha', 'A–Z'], ['recent', 'Récents'], ['cat', 'Catégorie'], ['space', 'Entreprise']].map(([k, l]) => `<button class="seg__b${ui.sort === k ? ' is-on' : ''}" data-act="sort" data-sort="${k}">${l}</button>`).join('')}</div>`}
      ${items.length ? `<ul class="list list--m">${(() => { let last = null; return items.map((it) => { let g = ''; if (!ui.q && (ui.sort === 'cat' || ui.sort === 'space')) { const k = ui.sort === 'cat' ? catOf(it.cat)[1] : spaceOf(it.space).name; if (k !== last) { g = `<li class="list__group">${esc(k)}</li>`; last = k; } } return g + rowHtml(it, intent); }).join(''); })()}</ul>` : emptyList()}
    </div>`;
  }
  function renderMProfile() {
    return `<div class="mprof">
      <div class="mprof__id">${LOGO}<div><b>${esc(firstName())}</b><span>${St.uid ? 'Compte StayClean · coffre synchronisé chiffré' : 'Coffre sur cet appareil'}</span></div></div>
      ${renderSettings()}
      <a class="btn btn--block" href="./" data-act="home">${ic('chev-l')}<span>Retour à StayClean</span></a>
    </div>`;
  }

  /* ===== Feuilles (modales) ===== */
  let sheetLocked = false; let lastFocus = null; let sheetGen = 0;
  function openSheet(html, o) {
    const L = $('#sheet'); sheetGen++; if (L.hidden) lastFocus = document.activeElement;
    sheetLocked = !!(o && o.locked);
    L.innerHTML = `<div class="sheet__scrim" data-act="${sheetLocked ? '' : 'close'}"></div><div class="sheet${o && o.wide ? ' sheet--wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
    L.hidden = false; requestAnimationFrame(() => L.classList.add('is-on'));
    paint(L);
    const f = $('input:not([type=hidden]):not([type=checkbox]),select,textarea,button.btn--primary', L); if (f && !isMobile()) f.focus({ preventScroll: true });
  }
  function closeSheet() {
    const L = $('#sheet'); if (!L || L.hidden) return; L.classList.remove('is-on');
    const g = sheetGen; setTimeout(() => { if (g === sheetGen) { L.hidden = true; L.innerHTML = ''; } }, 180); sheetLocked = false;
    if (lastFocus && lastFocus.focus && document.contains(lastFocus)) lastFocus.focus();
  }

  /* --- Réauthentification pour les opérations sensibles --- */
  function reauth(reason) {
    return new Promise((resolve) => {
      if (St.demo) { resolve(null); return; }
      openSheet(`
        <header class="sheet__head"><h2>Confirme que c’est toi</h2><button class="icon-btn" data-act="close" aria-label="Fermer">${ic('x')}</button></header>
        <form class="sheet__body form" data-form="reauth" autocomplete="off">
          <p class="muted">${esc(reason)}</p>
          <label class="field"><span class="field__label">Mot de passe maître</span><input type="password" name="pw" autocomplete="current-password" required spellcheck="false"></label>
          <p class="form__err" role="alert" hidden></p>
          <button class="btn btn--primary btn--lg" type="submit">Confirmer</button>
        </form>`);
      St.reauth = { resolve };
    });
  }
  async function doReauth(form) {
    try { const vk = await VC.unlockWithPassword(St.env, form.pw.value, true); const r = St.reauth; St.reauth = null; const pw = form.pw.value; form.pw.value = ''; closeSheet(); r.resolve({ vk, pw }); }
    catch (e) { const er = $('.form__err', form); er.textContent = 'Mot de passe incorrect.'; er.hidden = false; }
  }

  /* --- Ajout : choix du modèle --- */
  function addPicker(preset) {
    const tpls = [['universal', 'Identifiant', 'key'], ['note', 'Note sécurisée', 'note'], ['document', 'Document', 'file'], ['domainT', 'Nom de domaine', 'globe'], ['subscription', 'Abonnement', 'repeat'], ['apikey', 'Clé API', 'code']];
    openSheet(`
      <header class="sheet__head"><h2>Ajouter</h2><button class="icon-btn" data-act="close" aria-label="Fermer">${ic('x')}</button></header>
      <div class="sheet__body">
        <label class="search">${ic('search')}<input type="search" data-input="svc" placeholder="Chercher un service (IONOS, Instagram…)" spellcheck="false" autocomplete="off"></label>
        <h4 class="sheet__h">Modèles</h4>
        <div class="tpls">${tpls.map(([id, l, i]) => `<button class="tplb" data-act="pick-tpl" data-tpl="${id}">${ic(i)}<span>${l}</span></button>`).join('')}</div>
        <h4 class="sheet__h">Services</h4>
        <div class="svcs" data-svcs>${VD.SERVICE_LIST.map((s) => `<button class="svc" data-act="pick-svc" data-svc="${s.id}" data-name="${esc(norm(s.name + ' ' + s.tags.join(' ')))}">${tile({ service: s.id, title: s.name, tpl: s.tpl }, 's')}<span>${esc(s.name)}</span></button>`).join('')}</div>
      </div>`, { wide: true });
    if (preset) pickTpl(preset);
  }
  function pickTpl(tpl, svc) {
    const s = svc && VD.SERVICES[svc];
    const it = newItem(s ? { service: s.id, tpl: s.tpl, title: s.name, url: 'https://' + s.domain, space: s.space, cat: s.cat } : { tpl, cat: tpl === 'note' ? 'other' : tpl === 'domainT' ? 'sites' : tpl === 'subscription' ? 'fun' : tpl === 'apikey' ? 'software' : 'other', space: ui.space || 'perso' });
    it._new = true; editForm(it);
  }

  /* --- Formulaire d'un élément --- */
  function inputFor(k, def, v, extra) {
    const name = `f:${k}`;
    const id = 'in-' + k.replace(/[^a-z0-9]/gi, '');
    if (def.type === 'choice') return `<select id="${id}" name="${esc(name)}"><option value="">—</option>${def.options.map((o) => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    if (def.type === 'toggle') return `<span class="switch"><input id="${id}" type="checkbox" name="${esc(name)}"${v ? ' checked' : ''}><i></i></span>`;
    if (def.type === 'note' || def.type === 'list') return `<textarea id="${id}" name="${esc(name)}" rows="${def.type === 'list' ? 2 : 3}" spellcheck="${def.mask ? 'false' : 'true'}" ${def.mask ? 'autocomplete="off"' : ''} placeholder="${def.type === 'list' ? 'Un par ligne' : ''}">${esc(v)}</textarea>`;
    const t = { secret: 'password', email: 'email', url: 'url', tel: 'tel', date: 'date', money: 'text' }[def.type] || 'text';
    return `<span class="field__row"><input id="${id}" name="${esc(name)}" type="${t}" value="${esc(v)}" ${def.type === 'money' ? 'inputmode="decimal" placeholder="0,00 €"' : ''} ${def.type === 'secret' ? 'autocomplete="new-password" spellcheck="false" autocapitalize="off" class="mono"' : 'autocomplete="off"'} ${def.type === 'email' || def.type === 'url' ? 'autocapitalize="off" spellcheck="false"' : ''}>${def.type === 'secret' ? `<button type="button" class="icon-btn" data-act="peek" aria-label="Afficher">${ic('eye')}</button>${k === 'password' ? `<button type="button" class="icon-btn" data-act="gen-into" data-target="${id}" aria-label="Générer">${ic('dice')}</button>` : ''}` : ''}${extra || ''}</span>${k === 'password' ? `<span class="meter" data-meter><i></i><i></i><i></i><i></i></span><span class="field__hint" data-meter-label></span>` : ''}${def.hint ? `<span class="field__hint">${esc(def.hint)}</span>` : ''}`;
  }
  function editForm(it, focusKey) {
    St.editing = JSON.parse(JSON.stringify(it));
    const keys = fieldKeys(it);
    const extraKeys = ['username', 'email', 'password', 'phone', 'recoveryEmail', 'customerNo', 'orderNo', 'twofa', 'recoveryCodes', 'apiKey', 'licenseKey', 'domain', 'price', 'cycle', 'renewal', 'autoRenew', 'cancelUrl'].filter((k) => !keys.includes(k));
    const tpl = tplOf(it);
    openSheet(`
      <header class="sheet__head">${tile(it, 'm')}<h2>${it._new ? 'Nouvel élément' : 'Modifier'}</h2><button class="icon-btn" data-act="close" aria-label="Fermer">${ic('x')}</button></header>
      <form class="sheet__body form" data-form="item" autocomplete="off" novalidate>
        ${tpl.warn ? `<p class="det__warn">${ic('info')}${esc(tpl.warn)}</p>` : ''}
        <div class="grid2">
          <label class="field"><span class="field__label">Nom</span><input name="title" value="${esc(it.title)}" required placeholder="${tpl.kind === 'note' ? 'Titre de la note' : 'Nom du compte'}"></label>
          ${tpl.kind === 'note' ? '' : `<label class="field"><span class="field__label">Adresse du site</span><input name="url" type="url" value="${esc(it.url)}" placeholder="exemple.com" autocapitalize="off" spellcheck="false"></label>`}
          <label class="field"><span class="field__label">Espace</span><select name="space">${St.data.spaces.map((s) => `<option value="${esc(s.id)}"${it.space === s.id ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
          <label class="field"><span class="field__label">Catégorie</span><select name="cat">${VD.CATS.map(([id, l]) => `<option value="${id}"${it.cat === id ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
        </div>
        <div class="fgroup">${keys.map((k) => `<label class="field${focusKey === k ? ' is-focus' : ''}" for="in-${k.replace(/[^a-z0-9]/gi, '')}"><span class="field__label">${esc(VD.F[k].label)}</span>${inputFor(k, VD.F[k], val(it, k))}</label>`).join('')}</div>
        <div class="fgroup" data-custom>${(it.custom || []).map((c) => customRow(c)).join('')}</div>
        <div class="addf">
          <select data-addfield aria-label="Ajouter un champ"><option value="">+ Ajouter un champ…</option>${extraKeys.map((k) => `<option value="${k}">${esc(VD.F[k].label)}</option>`).join('')}<option value="custom:text">Champ libre (texte)</option><option value="custom:secret">Champ libre (secret)</option><option value="custom:url">Champ libre (lien)</option><option value="custom:date">Champ libre (date)</option></select>
        </div>
        <label class="field"><span class="field__label">Notes privées</span><textarea name="notes" rows="3">${esc(it.notes)}</textarea></label>
        <label class="check"><input type="checkbox" name="fav"${it.fav ? ' checked' : ''}><span>Ajouter aux favoris</span></label>
        <p class="form__err" role="alert" hidden></p>
        <div class="form__actions"><button type="button" class="btn" data-act="close">Annuler</button><button class="btn btn--primary" type="submit">${it._new ? 'Enregistrer' : 'Enregistrer les modifications'}</button></div>
      </form>`, { wide: true });
    const f = focusKey && $(`[name="${focusKey === 'notes' ? 'notes' : 'f:' + focusKey}"]`, $('#sheet'));
    if (f) setTimeout(() => { f.focus(); f.scrollIntoView({ block: 'center' }); }, 80);
    $$('[data-meter]', $('#sheet')).forEach((m) => { const inp = m.parentElement.querySelector('input[type=password],input.mono'); if (inp) updateMeter(inp); });
  }
  function customRow(c) {
    const t = { secret: 'password', url: 'url', date: 'date' }[c.type] || 'text';
    return `<div class="crow" data-cid="${esc(c.id)}"><input class="crow__l" name="cl:${esc(c.id)}" value="${esc(c.label)}" placeholder="Nom du champ" aria-label="Nom du champ"><span class="field__row"><input name="cv:${esc(c.id)}" type="${t}" value="${esc(c.value)}" ${c.type === 'secret' ? 'class="mono" autocomplete="new-password"' : 'autocomplete="off"'} aria-label="Valeur">${c.type === 'secret' ? `<button type="button" class="icon-btn" data-act="peek" aria-label="Afficher">${ic('eye')}</button>` : ''}<button type="button" class="icon-btn" data-act="crow-del" aria-label="Retirer ce champ">${ic('x')}</button></span><input type="hidden" name="ct:${esc(c.id)}" value="${esc(c.type)}"></div>`;
  }
  async function saveForm(form) {
    const it = St.editing; const err = $('.form__err', form);
    const title = form.title.value.trim();
    if (!title) { err.textContent = 'Donne un nom à cet élément.'; err.hidden = false; form.title.focus(); return; }
    it.title = title; it.url = form.url ? (form.url.value.trim() ? normUrl(form.url.value) || form.url.value.trim() : '') : '';
    it.space = form.space.value; it.cat = form.cat.value; it.notes = form.notes.value; it.fav = form.fav.checked;
    const fields = {};
    $$('[name^="f:"]', form).forEach((el) => { const k = el.name.slice(2); fields[k] = el.type === 'checkbox' ? el.checked : el.value.trim ? (VD.F[k] && (VD.F[k].type === 'note' || VD.F[k].type === 'list') ? el.value.replace(/\s+$/, '') : el.value.trim()) : el.value; });
    if (fields.price) { const p = parseFloat(String(fields.price).replace(/\s/g, '').replace(',', '.').replace(/[^0-9.]/g, '')); fields.price = p > 0 ? String(p) : ''; }
    if (/\d{4,}|\b(cvv|cvc|pin)\b/i.test(fields.paymentAlias || '')) { err.textContent = 'Moyen de paiement : indique seulement un alias, jamais un numéro de carte ni un code.'; err.hidden = false; return; }
    it.fields = fields;
    it.custom = $$('.crow', form).map((r) => { const id = r.dataset.cid; return { id, label: (form['cl:' + id].value || 'Champ').trim(), type: form['ct:' + id].value, value: form['cv:' + id].value }; }).filter((c) => c.label || c.value);
    const isNew = it._new; delete it._new; delete it.prepared;
    if (it.tpl === 'document' && isNew) it.cat = it.cat || 'other';
    saveItem(it); log(isNew ? 'add' : 'edit', it.title);
    await refreshFingerprints(); persist();
    closeSheet(); ui.sel = it.id; if (isMobile()) ui.mview = 'detail';
    if (ui.nav === 'trash' || ui.nav === 'settings' || ui.nav === 'security') ui.nav = 'all';
    render(); toast(isNew ? 'Ajouté et chiffré.' : 'Modifications enregistrées.', 'ok');
    if (isNew && it.tpl === 'document') attach(it.id);
  }
  function updateMeter(inp) {
    const wrap = inp.closest('.field'); if (!wrap) return;
    const m = $('[data-meter]', wrap); const l = $('[data-meter-label]', wrap); if (!m) return;
    const s = VC.strength(inp.value);
    m.className = 'meter meter--' + s.score;
    if (l) l.textContent = inp.value ? `${s.label} · environ ${s.bits} bits${s.penalties && s.penalties.length ? ' · ' + [...new Set(s.penalties)].join(', ') : ''}` : (inp.name === 'pw' ? 'Conseillé : 12 caractères ou plus.' : '');
  }

  /* --- Modifier un seul champ --- */
  function editField(id, k) {
    const it = getItem(id); if (!it) return;
    if (k.startsWith('c:')) { editForm(it); return; }
    if (k === 'notes') { editForm(it, 'notes'); return; }
    editForm(it, k);
  }

  /* --- Générateur --- */
  function generator(targetId) {
    const g = St.gen || (St.gen = { mode: 'random', length: 20, lower: true, upper: true, digits: true, symbols: true, words: 7, sep: '-' });
    openSheet(`
      <header class="sheet__head"><h2>Générateur de mots de passe</h2><button class="icon-btn" data-act="close" aria-label="Fermer">${ic('x')}</button></header>
      <div class="sheet__body gen" data-gen data-target="${esc(targetId || '')}">
        <div class="seg">${[['random', 'Aléatoire'], ['phrase', 'Phrase de passe']].map(([k, l]) => `<button class="seg__b${g.mode === k ? ' is-on' : ''}" data-act="gen-mode" data-mode="${k}">${l}</button>`).join('')}</div>
        <div class="gen__out mono" data-gen-out aria-live="polite"></div>
        <div class="gen__q" data-gen-q></div>
        <div class="row gap"><button class="btn" data-act="gen-again">${ic('refresh')}<span>Régénérer</span></button><button class="btn" data-act="gen-copy">${ic('copy')}<span>Copier</span></button>${targetId ? `<button class="btn btn--primary" data-act="gen-use">Utiliser</button>` : ''}</div>
        ${g.mode === 'random' ? `
          <label class="range"><span>Longueur <b data-gen-len>${g.length}</b></span><input type="range" min="8" max="64" value="${g.length}" data-gen-opt="length"></label>
          <div class="toggles">${[['upper', 'Majuscules'], ['lower', 'Minuscules'], ['digits', 'Chiffres'], ['symbols', 'Caractères spéciaux']].map(([k, l]) => `<label class="check"><input type="checkbox" data-gen-opt="${k}"${g[k] ? ' checked' : ''}><span>${l}</span></label>`).join('')}</div>`
        : `<label class="range"><span>Mots <b data-gen-len>${g.words}</b></span><input type="range" min="4" max="10" value="${g.words}" data-gen-opt="words"></label>
          <label class="field"><span class="field__label">Séparateur</span><select data-gen-opt="sep">${[['-', 'Tiret'], ['.', 'Point'], ['_', 'Souligné'], [' ', 'Espace']].map(([v, l]) => `<option value="${v}"${g.sep === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`}
        <p class="muted small">${ic('shield')} Aléa cryptographique de l’appareil (crypto.getRandomValues), sans biais. Rien n’est envoyé.</p>
      </div>`);
    regen();
  }
  function regen() {
    const g = St.gen; const out = $('[data-gen-out]'); if (!out) return;
    const v = g.mode === 'random' ? VC.generate(g) : VC.passphrase({ words: g.words, sep: g.sep, capitalize: true, number: true });
    St.genVal = v; out.innerHTML = `<span>${colorize(v)}</span>`;
    const bits = g.mode === 'random' ? VC.generatedBits(g) : VC.passphraseBits({ words: g.words, number: true });
    const sc = bits < 50 ? 1 : bits < 70 ? 2 : bits < 90 ? 3 : 4;
    $('[data-gen-q]').innerHTML = `<span class="pwq pwq--${sc}"><i></i><i></i><i></i><i></i><b>${['', 'Faible', 'Moyen', 'Solide', 'Excellent'][sc]} · ${bits} bits d’entropie</b></span>`;
  }

  /* ===== Palette de recherche (⌘K / Ctrl K) ===== */
  let palSel = 0;
  function openPalette() {
    const P = $('#palette'); palGen++; P.hidden = false;
    P.innerHTML = `<div class="pal__scrim" data-act="pal-close"></div><div class="pal" role="dialog" aria-label="Recherche">
      <label class="pal__in">${ic('search')}<input type="search" data-input="pal" placeholder="« numéro client IONOS », « mon hébergement », « Instagram »…" spellcheck="false" autocomplete="off" aria-label="Rechercher"><kbd>Échap</kbd></label>
      <ul class="pal__res" data-pal-res role="listbox"></ul>
      <footer class="pal__foot"><span><kbd>↑</kbd><kbd>↓</kbd> naviguer</span><span><kbd>↵</kbd> ouvrir</span><span>${ic('shield')} Recherche locale, rien n’est envoyé</span></footer></div>`;
    requestAnimationFrame(() => P.classList.add('is-on'));
    palSel = 0; palRender(''); $('[data-input=pal]').focus();
  }
  let palGen = 0;
  function closePalette() { const P = $('#palette'); if (!P || P.hidden) return; P.classList.remove('is-on'); const g = ++palGen; setTimeout(() => { if (g === palGen) { P.hidden = true; P.innerHTML = ''; } }, 150); }
  function palRender(q) {
    const res = $('[data-pal-res]'); if (!res) return;
    const actions = [['add', 'Ajouter un élément', 'plus'], ['generator', 'Générer un mot de passe', 'dice'], ['go-security', 'Santé de mon coffre', 'shield'], ['go-subs', 'Abonnements', 'repeat'], ['lock', 'Verrouiller', 'lock']];
    const { items, intent } = q ? search(q, live()) : { items: live().filter((i) => i.lastUsed).sort((a, b) => b.lastUsed - a.lastUsed).slice(0, 6), intent: null };
    const acts = q ? actions.filter((a) => norm(a[1]).includes(norm(q))) : actions;
    St.palItems = items.slice(0, 8).map((i) => ({ t: 'item', id: i.id, intent })).concat(acts.map((a) => ({ t: 'act', act: a[0] })));
    if (palSel >= St.palItems.length) palSel = 0;
    res.innerHTML = (items.length ? `<li class="pal__h">${q ? 'Comptes' : 'Récemment consultés'}</li>` : q ? `<li class="pal__none">Aucun compte pour « ${esc(q)} »</li>` : '') +
      items.slice(0, 8).map((it, n) => `<li class="pal__r${n === palSel ? ' is-sel' : ''}" role="option" data-act="pal-pick" data-n="${n}">${tile(it, 's')}<span class="pal__m"><b>${esc(it.title)}</b><small>${intent && val(it, intent) ? `${esc(VD.F[intent].label)} · ${VD.F[intent].mask ? '••••••' : esc(String(val(it, intent)).split('\n')[0])}` : esc(spaceOf(it.space).name + ' · ' + catOf(it.cat)[1])}</small></span>${intent && val(it, intent) && !VD.F[intent].mask ? `<span class="pal__hint">↵ copier</span>` : ''}</li>`).join('') +
      (acts.length ? `<li class="pal__h">Actions</li>` + acts.map((a, n) => `<li class="pal__r${items.slice(0, 8).length + n === palSel ? ' is-sel' : ''}" role="option" data-act="pal-pick" data-n="${items.slice(0, 8).length + n}"><span class="pal__ai">${ic(a[2])}</span><span class="pal__m"><b>${esc(a[1])}</b></span></li>`).join('') : '');
    paint(res);
  }
  function palPick(n) {
    const x = St.palItems && St.palItems[n]; if (!x) return;
    closePalette();
    if (x.t === 'item') {
      if (x.intent) { const it = getItem(x.id); if (it && val(it, x.intent) && !VD.F[x.intent].mask) copyValue(it, x.intent); }
      openItem(x.id, x.intent);
    } else if (x.act === 'go-security') { goNav('security'); }
    else if (x.act === 'go-subs') { goNav('subs'); }
    else handle(x.act, {});
  }
  function goNav(n) {
    ui.sel = null; ui.space = null; ui.cat = null; ui.filter = null; ui.q = '';
    if (isMobile()) { if (n === 'security') { ui.mtab = 'security'; ui.mview = 'home'; } else if (n === 'subs') { ui.mtab = 'home'; ui.mview = 'subs'; } else if (n === 'settings') { ui.mtab = 'profile'; ui.mview = 'home'; } else { ui.nav = n; ui.mtab = 'vault'; ui.mview = 'home'; } }
    else ui.nav = n;
    render();
  }

  /* ===== Actions sur les valeurs ===== */
  function hideReveal() { if (ui.revealTimer) clearTimeout(ui.revealTimer); ui.revealTimer = null; if (ui.reveal) { ui.reveal = null; if (St.data) rerenderDetail(); } }
  function rerenderDetail() {
    if (!St.data) return;
    const it = ui.sel && getItem(ui.sel); if (!it) return;
    const host = isMobile() ? $('#shell') : $('.col--detail');
    if (!host) return;
    const y = (isMobile() ? document.scrollingElement : host).scrollTop;
    if (isMobile()) render(); else { host.innerHTML = renderDetail(it); paint(host); }
    (isMobile() ? document.scrollingElement : host).scrollTop = y;
  }
  function fieldValue(it, k) { if (k.startsWith('c:')) { const c = (it.custom || []).find((x) => 'c:' + x.id === k); return c ? c.value : ''; } return val(it, k); }
  async function copyValue(it, k) {
    const v = String(fieldValue(it, k) || ''); if (!v) return;
    try { await navigator.clipboard.writeText(v); } catch (e) { toast('Copie refusée par le navigateur.', 'err'); return; }
    it.lastUsed = now(); log('copy', it.title); persist();
    const secs = St.data.settings.clipSec || 30;
    const label = k.startsWith('c:') ? 'Valeur' : (VD.F[k] || { label: 'Valeur' }).label;
    toast(`Copié : ${label}. Effacé du presse-papiers dans ${secs} s.`, 'ok');
    clearTimeout(St.clipTimer);
    St.clipTimer = setTimeout(async () => { try { if (document.hasFocus()) await navigator.clipboard.writeText(''); } catch (e) { /* le système ne le permet pas */ } }, secs * 1000);
  }
  function openItem(id, intent) {
    const it = getItem(id); if (!it) return;
    hideReveal();
    ui.sel = id; ui.intent = intent || null;
    if (!it.deletedAt) { it.lastUsed = now(); persist(); }
    if (isMobile()) { ui.mview = 'detail'; render(); window.scrollTo(0, 0); }
    else {
      if (PAGE_NAVS.has(ui.nav) || ui.nav === 'subs') { ui.nav = it.deletedAt ? 'trash' : 'all'; render(); }
      else { $$('.lrow').forEach((r) => { const on = r.dataset.id === id; r.classList.toggle('is-sel', on); r.setAttribute('aria-selected', on); }); const d = $('.col--detail'); if (d) { d.innerHTML = renderDetail(it); paint(d); d.scrollTop = 0; } else render(); }
    }
    if (intent) setTimeout(() => { const r = $(`.frow[data-k="${intent}"]`); if (r) r.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 60);
  }

  /* --- Documents chiffrés --- */
  function attach(id) { St.attachTo = id; $('#fileIn').value = ''; $('#fileIn').click(); }
  async function onFile(e) {
    const f = e.target.files && e.target.files[0]; const it = St.attachTo && getItem(St.attachTo); if (!f || !it) return;
    if (f.size > 10 * 1024 * 1024) { toast('10 Mo maximum par document.', 'err'); return; }
    if (St.demo) { toast('Démonstration : les documents ne sont pas enregistrés.', 'info'); return; }
    const fid = uid();
    const bytes = new Uint8Array(await f.arrayBuffer());
    const sealed = await VC.sealBytes(St.vk, bytes, 'file/' + fid);
    bytes.fill(0);
    await idbPut('files', fid, sealed);
    const pend = (await idbGet('kv', 'pendingFiles|' + St.owner)) || []; pend.push(fid); await idbPut('kv', 'pendingFiles|' + St.owner, pend);
    it.files = (it.files || []).concat([{ id: fid, name: f.name.slice(0, 120), size: f.size, type: f.type || 'application/octet-stream', at: now() }]);
    saveItem(it); log('file', it.title); persist(); rerenderDetail(); render();
    toast('Document chiffré et ajouté.', 'ok');
  }
  async function openFile(id, fid) {
    const it = getItem(id); const meta = it && (it.files || []).find((f) => f.id === fid); if (!meta) return;
    const blob = await getFileBytes(fid); if (!blob) { toast('Document introuvable sur cet appareil. Vérifie ta connexion.', 'err'); return; }
    try {
      const bytes = await VC.openBytes(St.vk, blob, 'file/' + fid);
      const url = URL.createObjectURL(new Blob([bytes], { type: meta.type }));
      const a = document.createElement('a'); a.href = url; a.download = meta.name; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) { toast('Ce document ne peut pas être déchiffré.', 'err'); }
  }

  /* ===== Export / import chiffrés ===== */
  async function doExport() {
    const r = await reauth('L’export contient tout ton coffre, chiffré. Confirme ton mot de passe maître.'); if (!r) return;
    await saveChain;
    const files = {};
    for (const it of St.data.items) for (const f of it.files || []) { const b = await getFileBytes(f.id); if (b) files[f.id] = VC.b64(b); }
    const out = { format: 'stayclean-vault-export', v: 1, at: new Date().toISOString(), env: St.env, files };
    const url = URL.createObjectURL(new Blob([JSON.stringify(out)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `vault-sauvegarde-chiffree-${isoToday()}.json`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    log('export'); persist(); toast('Sauvegarde chiffrée téléchargée. Elle s’ouvre avec ton mot de passe maître ou ta clé de secours.', 'ok', 6000);
  }
  async function onImportFile(e) {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    let j; try { j = JSON.parse(await f.text()); } catch (er) { toast('Ce fichier n’est pas une sauvegarde Vault.', 'err'); return; }
    if (!j || j.format !== 'stayclean-vault-export' || !j.env) { toast('Ce fichier n’est pas une sauvegarde Vault.', 'err'); return; }
    St.importing = j;
    openSheet(`<header class="sheet__head"><h2>Importer une sauvegarde</h2><button class="icon-btn" data-act="close" aria-label="Fermer">${ic('x')}</button></header>
      <form class="sheet__body form" data-form="import" autocomplete="off"><p class="muted">Sauvegarde du ${esc(new Date(j.at).toLocaleString('fr-BE'))}. Saisis le mot de passe maître <b>de cette sauvegarde</b> (ou sa clé de secours).</p>
      <label class="field"><span class="field__label">Mot de passe maître ou clé de secours</span><input type="password" name="pw" required spellcheck="false"></label>
      <p class="form__err" role="alert" hidden></p><button class="btn btn--primary btn--lg" type="submit">Importer</button></form>`);
  }
  async function doImport(form) {
    const j = St.importing; const err = $('.form__err', form);
    let vk; try { vk = await VC.unlockWithPassword(j.env, form.pw.value); } catch (e) { try { vk = await VC.unlockWithRecovery(j.env, form.pw.value); } catch (e2) { err.textContent = 'Mot de passe ou clé incorrects.'; err.hidden = false; return; } }
    const d = await VC.open(vk, j.env.data, 'data');
    let n = 0;
    for (const it of d.items) {
      const files = [];
      for (const f of it.files || []) { if (!j.files[f.id]) continue; const bytes = await VC.openBytes(vk, VC.unb64(j.files[f.id]), 'file/' + f.id); const nid = uid(); await idbPut('files', nid, await VC.sealBytes(St.vk, bytes, 'file/' + nid)); const pend = (await idbGet('kv', 'pendingFiles|' + St.owner)) || []; pend.push(nid); await idbPut('kv', 'pendingFiles|' + St.owner, pend); files.push(Object.assign({}, f, { id: nid })); }
      const cur = getItem(it.id);
      if (!cur || (it.updatedAt || 0) > (cur.updatedAt || 0)) { saveItem(Object.assign({}, it, { files: files.length ? files : (cur ? cur.files : []) })); n++; }
    }
    d.spaces.forEach((s) => { if (!St.data.spaces.find((x) => x.id === s.id)) St.data.spaces.push(s); });
    St.importing = null; form.pw.value = '';
    log('import', `${n} élément(s)`); await refreshFingerprints(); persist(); closeSheet(); render();
    toast(`${n} élément${n > 1 ? 's' : ''} importé${n > 1 ? 's' : ''}.`, 'ok');
  }

  /* ===== Toasts ===== */
  function toast(msg, kind, ms) {
    const T = $('#toasts'); const el = document.createElement('div');
    el.className = 'toast toast--' + (kind || 'info'); el.innerHTML = `${ic(kind === 'err' ? 'alert' : kind === 'ok' ? 'check' : 'info')}<span>${esc(msg)}</span>`;
    T.appendChild(el); while (T.children.length > 2) T.firstChild.remove(); requestAnimationFrame(() => el.classList.add('is-on'));
    setTimeout(() => { el.classList.remove('is-on'); setTimeout(() => el.remove(), 220); }, ms || 3200);
  }

  /* ===== Gestion des actions ===== */
  async function handle(act, d, el, ev) {
    switch (act) {
      case 'setup': setupSheet(); break;
      case 'demo': startDemo(); break;
      case 'unlock-bio': unlockBio(); break;
      case 'recovery': recoveryFlow(); break;
      case 'close': if (!sheetLocked) { if (St.reauth) { St.reauth.resolve(null); St.reauth = null; } closeSheet(); } break;
      case 'peek': { const inp = el.parentElement.querySelector('input'); if (inp) { const show = inp.type === 'password'; inp.type = show ? 'text' : 'password'; el.innerHTML = ic(show ? 'eye-off' : 'eye'); el.setAttribute('aria-label', show ? 'Masquer' : 'Afficher'); } break; }
      case 'suggest-pass': { const p = VC.passphrase({ words: 5, sep: '-', capitalize: true, number: true }); const f = el.closest('form'); f.pw.value = p; f.pw.type = 'text'; f.pw2.value = ''; updateMeter(f.pw); toast('Phrase proposée. Retiens-la, puis recopie-la dans la confirmation.', 'info', 5000); break; }
      case 'rec-copy': try { await navigator.clipboard.writeText(St.pendingRecovery); toast('Clé copiée. Colle-la dans un endroit sûr, puis vide ton presse-papiers.', 'ok'); setTimeout(() => navigator.clipboard.writeText('').catch(() => {}), 60000); } catch (e) { toast('Copie impossible : recopie-la à la main.', 'err'); } break;
      case 'rec-dl': { const url = URL.createObjectURL(new Blob([`Vault — clé de secours\n\n${St.pendingRecovery}\n\nGarde ce fichier hors de ton téléphone (papier, clé USB) et supprime cette copie.\n`], { type: 'text/plain' })); const a = document.createElement('a'); a.href = url; a.download = 'vault-cle-de-secours.txt'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000); break; }
      case 'rec-done': { St.pendingRecovery = null; sheetLocked = false; closeSheet(); if (St.recFirst) { St.recFirst = false; await openVault(St.vk, 'unlock', 0); if (await VC.platformAvailable()) setTimeout(() => toast('Astuce : active Face ID / Touch ID dans Profil → Biométrie.', 'info', 6000), 1200); } break; }
      case 'lock': lock(); break;
      case 'home': wipe(); location.href = './'; break;
      case 'palette': openPalette(); break;
      case 'pal-close': closePalette(); break;
      case 'pal-pick': palPick(+d.n); break;
      case 'nav': ui.nav = d.nav; ui.space = null; ui.cat = null; ui.filter = null; ui.q = ''; ui.sel = (d.nav === 'security' || d.nav === 'settings' || d.nav === 'subs') ? null : ui.sel; if (ui.sel && !filtered().items.some((i) => i.id === ui.sel)) ui.sel = null; if (isMobile()) { ui.mview = 'home'; } render(); break;
      case 'mgo': ui.nav = d.nav; ui.space = null; ui.cat = null; ui.filter = null; ui.q = ''; ui.mtab = 'vault'; ui.mview = 'home'; render(); break;
      case 'space': ui.space = ui.space === d.space ? null : d.space; ui.cat = null; ui.filter = null; if (PAGE_NAVS.has(ui.nav) || ui.nav === 'subs' || ui.nav === 'trash') ui.nav = 'all'; render(); break;
      case 'cat': ui.cat = ui.cat === d.cat ? null : d.cat; ui.space = null; ui.filter = null; if (PAGE_NAVS.has(ui.nav) || ui.nav === 'subs' || ui.nav === 'trash') ui.nav = 'all'; render(); break;
      case 'clear-filter': ui.space = null; ui.cat = null; ui.filter = null; render(); break;
      case 'sort': ui.sort = d.sort; render(); break;
      case 'mtab': ui.mtab = d.tab; ui.mview = 'home'; ui.sel = null; hideReveal(); render(); window.scrollTo(0, 0); break;
      case 'mview': ui.mview = d.v; if (d.v === 'subs') ui.mtab = ui.mtab === 'security' ? 'security' : 'home'; render(); window.scrollTo(0, 0); break;
      case 'back': ui.mview = 'home'; ui.sel = null; hideReveal(); render(); break;
      case 'open': openItem(d.id); break;
      case 'add': if (ui.nav === 'subs' && !isMobile()) addPicker('subscription'); else addPicker(); break;
      case 'add-sub': pickTpl('subscription'); break;
      case 'pick-tpl': pickTpl(d.tpl); break;
      case 'pick-svc': pickTpl(null, d.svc); break;
      case 'edit': editForm(getItem(d.id)); break;
      case 'edit-field': editField(d.id, d.k); break;
      case 'crow-del': el.closest('.crow').remove(); break;
      case 'gen-into': generator(d.target); break;
      case 'generator': generator(); break;
      case 'gen-mode': St.gen.mode = d.mode; generator($('[data-gen]').dataset.target); break;
      case 'gen-again': regen(); break;
      case 'gen-copy': try { await navigator.clipboard.writeText(St.genVal); toast(`Copié. Effacé du presse-papiers dans ${St.data.settings.clipSec || 30} s.`, 'ok'); clearTimeout(St.clipTimer); St.clipTimer = setTimeout(() => { if (document.hasFocus()) navigator.clipboard.writeText('').catch(() => {}); }, (St.data.settings.clipSec || 30) * 1000); } catch (e) { toast('Copie refusée.', 'err'); } break;
      case 'gen-use': { const t = $('[data-gen]').dataset.target; const v = St.genVal; const form = St.editing; closeSheet(); setTimeout(() => { editForm(form); const inp = document.getElementById(t); if (inp) { inp.value = v; updateMeter(inp); } }, 200); break; }
      case 'fav': { const it = getItem(d.id); it.fav = !it.fav; saveItem(it); persist(); render(); break; }
      case 'reveal': { const it = getItem(d.id); if (ui.revealTimer) clearTimeout(ui.revealTimer); ui.reveal = { id: d.id, k: d.k }; log('reveal', it.title); it.lastUsed = now(); persist(); rerenderDetail(); ui.revealTimer = setTimeout(hideReveal, (St.data.settings.revealSec || 20) * 1000); break; }
      case 'hide': hideReveal(); break;
      case 'copy': copyValue(getItem(d.id), d.k); break;
      case 'quick-copy': ev && ev.stopPropagation(); copyValue(getItem(d.id), d.k); break;
      case 'open-site': { const it = getItem(d.id); it.lastUsed = now(); persist(); break; }
      case 'trash': { const it = getItem(d.id); it.deletedAt = now(); saveItem(it); log('trash', it.title); await refreshFingerprints(); persist(); ui.sel = null; ui.mview = 'home'; render(); toastUndo(it); break; }
      case 'undo-trash': { const it = getItem(d.id); if (it) { it.deletedAt = 0; saveItem(it); await refreshFingerprints(); persist(); render(); } break; }
      case 'restore': { const it = getItem(d.id); it.deletedAt = 0; saveItem(it); log('restore', it.title); await refreshFingerprints(); persist(); ui.sel = null; render(); toast('Restauré.', 'ok'); break; }
      case 'purge': confirmSheet('Supprimer définitivement ?', `« ${getItem(d.id).title} » et ses documents seront effacés de cet appareil et de ton compte. Irréversible.`, 'Supprimer', async () => { const it = getItem(d.id); await removeFiles((it.files || []).map((f) => f.id)); St.data.items = St.data.items.filter((x) => x.id !== d.id); log('purge', it.title); persist(); ui.sel = null; render(); }); break;
      case 'attach': attach(d.id); break;
      case 'file-open': openFile(d.id, d.f); break;
      case 'file-del': confirmSheet('Retirer ce document ?', 'Il sera effacé de cet appareil et de ton compte.', 'Retirer', async () => { const it = getItem(d.id); it.files = it.files.filter((f) => f.id !== d.f); saveItem(it); await removeFiles([d.f]); persist(); rerenderDetail(); }); break;
      case 'health-filter': ui.filter = d.f === 'domains' ? null : d.f; ui.nav = d.f === 'domains' ? 'domains' : 'all'; ui.space = null; ui.cat = null; ui.q = ''; ui.sel = null; if (isMobile()) { ui.mtab = 'vault'; ui.mview = 'home'; } render(); break;
      case 'add-space': spaceSheet(); break;
      case 'space-rename': spaceSheet(d.space); break;
      case 'bio-add': bioAdd(); break;
      case 'bio-remove': { const r = await reauth('Révoquer la biométrie de cet appareil.'); if (!r) break; St.env.wraps.pk = St.env.wraps.pk.filter((p) => p.id !== d.pk); St.env.wrapsAt = now(); log('bio_remove'); persist(); render(); toast('Appareil révoqué.', 'ok'); break; }
      case 'pw-change': pwChange(); break;
      case 'rec-new': { const r = await reauth('Générer une nouvelle clé de secours. L’ancienne ne fonctionnera plus.'); if (!r) break; const key = await VC.rewrapRecovery(St.env, r.vk); St.env.wrapsAt = now(); log('rec_new'); persist(); showRecovery(key, false); break; }
      case 'rotate': rotate(); break;
      case 'export': doExport(); break;
      case 'import': $('#importIn').value = ''; $('#importIn').click(); break;
      case 'vault-delete': vaultDelete(); break;
      default: break;
    }
  }
  function toastUndo(it) {
    const T = $('#toasts'); const el = document.createElement('div'); el.className = 'toast toast--info';
    el.innerHTML = `${ic('trash')}<span>« ${esc(it.title)} » mis à la corbeille.</span><button class="toast__b" data-act="undo-trash" data-id="${it.id}">Annuler</button>`;
    T.appendChild(el); requestAnimationFrame(() => el.classList.add('is-on')); setTimeout(() => { el.classList.remove('is-on'); setTimeout(() => el.remove(), 220); }, 5000);
  }
  function confirmSheet(title, text, ok, fn) {
    St.confirmFn = fn;
    openSheet(`<header class="sheet__head"><h2>${esc(title)}</h2></header><div class="sheet__body"><p class="muted">${esc(text)}</p><div class="form__actions"><button class="btn" data-act="close">Annuler</button><button class="btn btn--danger" data-confirm>${esc(ok)}</button></div></div>`);
  }
  function spaceSheet(id) {
    const sp = id ? spaceOf(id) : null;
    openSheet(`<header class="sheet__head"><h2>${sp ? 'Renommer l’espace' : 'Nouvel espace'}</h2><button class="icon-btn" data-act="close" aria-label="Fermer">${ic('x')}</button></header>
      <form class="sheet__body form" data-form="space" data-id="${esc(id || '')}"><label class="field"><span class="field__label">Nom</span><input name="name" value="${esc(sp ? sp.name : '')}" required maxlength="40" placeholder="Ex. VertiBaby"></label>
      <div class="swatches">${['#3563FF', '#15966A', '#B07A2A', '#8B5CF6', '#E5484D', '#0EA5B7', '#828690'].map((c, i) => `<label class="sw"><input type="radio" name="color" value="${c}"${(sp ? sp.color === c : i === 3) ? ' checked' : ''}><i data-c="${c}"></i></label>`).join('')}</div>
      <button class="btn btn--primary btn--lg" type="submit">${sp ? 'Enregistrer' : 'Créer l’espace'}</button></form>`);
  }
  async function bioAdd() {
    if (!(await VC.platformAvailable())) { toast('Aucune biométrie disponible sur cet appareil ou ce navigateur.', 'err', 5000); return; }
    const r = await reauth('Activer Face ID / Touch ID sur cet appareil.'); if (!r) return;
    try {
      const ua = navigator.userAgent; const label = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Mac/.test(ua) ? 'Mac' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'PC Windows' : 'Cet appareil';
      await VC.addPasskey(St.env, r.vk, label); St.env.wrapsAt = now(); log('bio_add', label); persist(); render(); toast('Biométrie activée sur cet appareil.', 'ok');
    } catch (e) {
      toast(e && e.code === 'prf_unsupported' ? 'Ce navigateur ne permet pas encore d’ouvrir un coffre chiffré avec la biométrie (extension PRF). Le mot de passe maître reste disponible.' : 'Activation annulée.', 'err', 7000);
    }
  }
  function pwChange() {
    openSheet(`<header class="sheet__head"><h2>Changer le mot de passe maître</h2><button class="icon-btn" data-act="close" aria-label="Fermer">${ic('x')}</button></header>
      <form class="sheet__body form" data-form="pwchange" autocomplete="off" novalidate>
        <label class="field"><span class="field__label">Mot de passe actuel</span><input type="password" name="old" required autocomplete="current-password"></label>
        <label class="field"><span class="field__label">Nouveau mot de passe</span><input type="password" name="pw" required autocomplete="new-password"><span class="meter" data-meter><i></i><i></i><i></i><i></i></span><span class="field__hint" data-meter-label></span></label>
        <label class="field"><span class="field__label">Confirme-le</span><input type="password" name="pw2" required autocomplete="new-password"></label>
        <p class="form__err" role="alert" hidden></p><button class="btn btn--primary btn--lg" type="submit">Changer</button></form>`);
  }
  async function doPwChange(form) {
    const err = $('.form__err', form); const fail = (m) => { err.textContent = m; err.hidden = false; };
    let vk; try { vk = await VC.unlockWithPassword(St.env, form.old.value, true); } catch (e) { return fail('Mot de passe actuel incorrect.'); }
    if (!weakOk(form, form.pw.value, fail)) return;
    if (form.pw.value !== form.pw2.value) return fail('Les deux mots de passe ne sont pas identiques.');
    await VC.rewrapPassword(St.env, vk, form.pw.value); St.env.wrapsAt = now();
    form.old.value = form.pw.value = form.pw2.value = '';
    log('pw_change'); persist(); closeSheet(); toast('Mot de passe maître changé.', 'ok');
  }
  async function rotate() {
    const r = await reauth('Renouveler la clé du coffre : tes données sont rechiffrées, la biométrie est retirée de tous les appareils et une nouvelle clé de secours est créée.'); if (!r) return;
    const oldKey = St.env.keyId; const oldVk = St.vk;
    const { vk, recovery } = await VC.rotate(St.env, r.pw);
    for (const it of St.data.items) for (const f of it.files || []) { const b = await getFileBytes(f.id); if (!b) continue; const bytes = await VC.openBytes(oldVk, b, 'file/' + f.id); await idbPut('files', f.id, await VC.sealBytes(vk, bytes, 'file/' + f.id)); const pend = (await idbGet('kv', 'pendingFiles|' + St.owner)) || []; if (!pend.includes(f.id)) pend.push(f.id); await idbPut('kv', 'pendingFiles|' + St.owner, pend); }
    St.env.rotatedFrom = oldKey; St.env.wrapsAt = now();
    St.vk = await crypto.subtle.importKey('raw', await crypto.subtle.exportKey('raw', vk), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
    log('rotate'); await persist(); await syncNow();
    showRecovery(recovery, false); render();
  }
  async function vaultDelete() {
    const r = await reauth('Supprimer définitivement ton coffre, de cet appareil et de ton compte.'); if (!r) return;
    confirmSheet('Supprimer le coffre ?', 'Tous les éléments, documents et réglages seront effacés. Sans export chiffré, rien ne pourra être récupéré.', 'Supprimer le coffre', async () => {
      const ids = St.data.items.flatMap((i) => (i.files || []).map((f) => f.id));
      await removeFiles(ids);
      if (St.uid && Host.sb) await Host.sb.storage.from(BUCKET).remove([remotePath()]).catch(() => {});
      await idbDel('kv', 'env|' + St.owner); await idbDel('kv', 'pendingFiles|' + St.owner).catch(() => {});
      St.env = null; lock('Coffre supprimé.');
    });
  }

  /* ===== Écouteurs ===== */
  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-act],[data-confirm]'); if (!el) return;
    if (el.hasAttribute('data-confirm')) { const fn = St.confirmFn; St.confirmFn = null; closeSheet(); if (fn) fn(); return; }
    const act = el.dataset.act; if (!act) return;
    if (el.tagName === 'A' && act !== 'home') { if (act === 'open-site') handle(act, el.dataset, el, ev); return; }
    if (el.tagName !== 'INPUT') ev.preventDefault();
    handle(act, el.dataset, el, ev);
  });
  document.addEventListener('keydown', (ev) => {
    const mod = ev.metaKey || ev.ctrlKey;
    if (mod && ev.key.toLowerCase() === 'k' && St.vk) { ev.preventDefault(); if ($('#palette').hidden) openPalette(); else closePalette(); return; }
    if (mod && ev.shiftKey && ev.key.toLowerCase() === 'l' && St.vk) { ev.preventDefault(); lock(); return; }
    if (ev.key === 'Escape') { if (!$('#palette').hidden) { closePalette(); return; } if (!$('#sheet').hidden && !sheetLocked) { handle('close', {}); return; } }
    if (!$('#palette').hidden && St.palItems) {
      if (ev.key === 'ArrowDown') { ev.preventDefault(); palSel = (palSel + 1) % St.palItems.length; palRender($('[data-input=pal]').value); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); palSel = (palSel - 1 + St.palItems.length) % St.palItems.length; palRender($('[data-input=pal]').value); }
      else if (ev.key === 'Enter') { ev.preventDefault(); palPick(palSel); }
      return;
    }
    const typing = /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '');
    if (!typing && St.vk && $('#sheet').hidden) {
      if (ev.key === 'n' && !mod) { ev.preventDefault(); addPicker(); }
      else if (ev.key === '/') { ev.preventDefault(); const s = $('[data-input=q]'); if (s) s.focus(); else openPalette(); }
      else if ((ev.key === 'ArrowDown' || ev.key === 'ArrowUp') && !isMobile()) {
        const rows = $$('.lrow'); if (!rows.length) return; ev.preventDefault();
        let i = rows.findIndex((r) => r.dataset.id === ui.sel); i = ev.key === 'ArrowDown' ? Math.min(rows.length - 1, i + 1) : Math.max(0, i - 1);
        openItem(rows[i].dataset.id); rows[i].scrollIntoView({ block: 'nearest' }); rows[i].focus();
      }
    }
    if (ev.key === 'Enter' && document.activeElement && document.activeElement.classList.contains('lrow')) openItem(document.activeElement.dataset.id);
  });
  let qTimer = null;
  document.addEventListener('input', (ev) => {
    const t = ev.target;
    if (t.dataset.input === 'q') { clearTimeout(qTimer); qTimer = setTimeout(() => { ui.q = t.value; const pos = t.selectionStart; if (isMobile()) { render(); } else { const c = $('.col--list'); c.innerHTML = renderListCol(); paint(c); } const n = $('[data-input=q]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { /* type search */ } } }, 60); }
    else if (t.dataset.input === 'pal') { palSel = 0; palRender(t.value); }
    else if (t.dataset.input === 'svc') { const q = norm(t.value); $$('[data-svcs] .svc').forEach((b) => { b.hidden = q && !b.dataset.name.includes(q); }); }
    else if (t.type === 'password' || t.classList.contains('mono')) updateMeter(t);
    if (t.dataset.genOpt) { St.gen[t.dataset.genOpt] = t.type === 'checkbox' ? t.checked : t.type === 'range' ? +t.value : t.value; if (t.type === 'range') $('[data-gen-len]').textContent = t.value; if (t.type === 'checkbox' && !['lower', 'upper', 'digits', 'symbols'].some((k) => St.gen[k])) { St.gen.lower = true; $('[data-gen-opt=lower]').checked = true; } regen(); }
  });
  document.addEventListener('change', (ev) => {
    const t = ev.target;
    if (t.dataset.setting) { const k = t.dataset.setting; St.data.settings[k] = /^\d+$/.test(t.value) ? +t.value : t.value; St.data.settings.at = now(); if (k === 'theme') { localStorage.setItem('vault.theme', t.value); applyTheme(); } persist(); toast('Réglage enregistré.', 'ok'); }
    if (t.dataset.genOpt === 'sep') { St.gen.sep = t.value; regen(); }
    if (t.hasAttribute('data-addfield') && t.value) {
      const v = t.value; t.value = '';
      const form = t.closest('form');
      if (v.startsWith('custom:')) { const c = { id: uid(), label: '', type: v.slice(7), value: '' }; $('[data-custom]', form).insertAdjacentHTML('beforeend', customRow(c)); const r = $(`[data-cid="${c.id}"] .crow__l`, form); if (r) r.focus(); }
      else { const box = $('.fgroup', form); box.insertAdjacentHTML('beforeend', `<label class="field" for="in-${v}"><span class="field__label">${esc(VD.F[v].label)}</span>${inputFor(v, VD.F[v], '')}</label>`); t.querySelector(`option[value="${v}"]`).remove(); const i = $(`#in-${v}`, form); if (i) i.focus(); }
    }
    if (t.matches('[data-rec-ok]')) $('[data-act=rec-done]').disabled = !t.checked;
  });
  document.addEventListener('submit', async (ev) => {
    const f = ev.target; if (!f.dataset.form) return; ev.preventDefault();
    const fn = { unlock: doUnlock, setup: doSetup, recover: doRecover, item: saveForm, reauth: doReauth, pwchange: doPwChange, import: doImport, space: doSpace }[f.dataset.form];
    if (fn) { const b = $('button[type=submit]', f); if (b && f.dataset.form !== 'unlock') b.disabled = true; try { await fn(f); } finally { if (b && document.contains(b)) b.disabled = false; } }
  });
  async function doSpace(f) {
    const name = f.name.value.trim(); if (!name) return; const color = (f.querySelector('input[name=color]:checked') || {}).value || '#828690';
    if (f.dataset.id) { const sp = St.data.spaces.find((s) => s.id === f.dataset.id); sp.name = name; sp.color = color; sp.at = now(); }
    else St.data.spaces.push({ id: 'sp-' + uid(), name, color, at: now() });
    persist(); closeSheet(); render();
  }
  $('#fileIn').addEventListener('change', onFile);
  $('#importIn').addEventListener('change', onImportFile);
  let lastMobile = isMobile();
  window.addEventListener('resize', () => { const m = isMobile(); if (m !== lastMobile) { lastMobile = m; if (St.data) { if (m && ui.sel) ui.mview = 'detail'; render(); } } });
  window.addEventListener('online', () => { if (St.vk) syncNow(); });
  window.addEventListener('offline', () => { if (St.vk) setSync('offline'); });
  setInterval(() => { if (St.vk && !document.hidden) syncNow(); }, 120000);
  /* Support biométrique affiché dans les paramètres */
  new MutationObserver(async () => { const el = $('#bioSupport'); if (el && !el.dataset.done) { el.dataset.done = '1'; el.textContent = (await VC.platformAvailable()) ? 'Disponible sur cet appareil (nécessite un navigateur compatible PRF : Safari 18+, Chrome 116+).' : 'Non disponible sur cet appareil ou ce navigateur.'; } }).observe(document.body, { childList: true, subtree: true });
  /* rendu des barres après chaque rendu desktop */
  new MutationObserver(() => applyBars(document)).observe($('#shell'), { childList: true, subtree: false });

  /* Les tests automatisés (données fictives) pilotent l'appli par ce point d'entrée, seulement en local */
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__vault = { St, ui, render, health, search: (q) => search(q, live()).items.map((i) => i.title), lock };

  if (!(window.crypto && crypto.subtle && window.indexedDB)) { $('#splash').classList.add('is-gone'); $('#lock').hidden = false; $('#lock').innerHTML = `<div class="lock__card"><div class="lock__mark">${LOGO}</div><h1 class="lock__title">Navigateur non compatible</h1><p class="lock__sub">Vault a besoin d’une connexion sécurisée (https) et d’un navigateur récent.</p></div>`; return; }
  boot().catch(() => { $('#splash').classList.add('is-gone'); renderLock('Impossible de lire le coffre sur cet appareil. Recharge la page.'); });
})();
