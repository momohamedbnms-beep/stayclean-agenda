/* ===== Vault — cryptographie =====
   Uniquement l'API Web Crypto du navigateur (implémentation native, maintenue et auditée par les éditeurs
   de navigateurs). Aucune cryptographie maison, aucune bibliothèque tierce.

   Modèle (enveloppe) :
   - une clé de coffre aléatoire AES-GCM 256 bits chiffre toutes les données ;
   - cette clé est « emballée » (chiffrée) séparément par :
       · le mot de passe maître  → PBKDF2-SHA256, 600 000 itérations, sel aléatoire de 16 octets ;
       · la clé de secours        → HKDF-SHA256 (160 bits d'aléa) ;
       · chaque appareil biométrique (passkey + extension WebAuthn PRF) → HKDF-SHA256 ;
   - chaque chiffrement utilise un IV aléatoire de 12 octets et des données associées (AAD) qui lient
     le texte chiffré à son rôle : un bloc ne peut pas être échangé contre un autre.
   Le serveur et l'appareil ne voient jamais que du texte chiffré. */
(function () {
  'use strict';
  const C = window.crypto && window.crypto.subtle;
  const enc = new TextEncoder();
  const dec = new TextDecoder();
  const KDF_ITER = 600000;            // recommandation OWASP 2023 pour PBKDF2-HMAC-SHA256
  const VERSION = 1;

  function rand(n) { const b = new Uint8Array(n); crypto.getRandomValues(b); return b; }
  function b64(u8) { let s = ''; const a = new Uint8Array(u8); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); }
  function unb64(s) { const bin = atob(String(s || '')); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  const aad = (role) => enc.encode('stayclean-vault/v1/' + role);

  async function pwKey(password, salt, iter) {
    const base = await C.importKey('raw', enc.encode(String(password).normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
    return C.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter || KDF_ITER }, base, { name: 'AES-GCM', length: 256 }, false, ['wrapKey', 'unwrapKey']);
  }
  async function hkdfKey(secret, salt, info) {
    const base = await C.importKey('raw', secret, 'HKDF', false, ['deriveKey']);
    return C.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: enc.encode(info) }, base, { name: 'AES-GCM', length: 256 }, false, ['wrapKey', 'unwrapKey']);
  }
  async function wrap(vk, kek, role) {
    const iv = rand(12);
    const ct = await C.wrapKey('raw', vk, kek, { name: 'AES-GCM', iv, additionalData: aad('wrap/' + role) });
    return { iv: b64(iv), ct: b64(ct) };
  }
  async function unwrap(w, kek, role, extractable) {
    return C.unwrapKey('raw', unb64(w.ct), kek, { name: 'AES-GCM', iv: unb64(w.iv), additionalData: aad('wrap/' + role) },
      { name: 'AES-GCM', length: 256 }, !!extractable, ['encrypt', 'decrypt']);
  }

  /* Clé de secours : 160 bits, lisible en 8 groupes de 5 caractères (alphabet sans 0/O/1/I/L) */
  const RK_ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  function newRecoveryKey() {
    let out = '';
    while (out.length < 40) { const b = rand(1)[0]; if (b < RK_ALPHA.length * 8) out += RK_ALPHA[b % RK_ALPHA.length]; }
    return out.match(/.{5}/g).join('-');
  }
  function normRecovery(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }

  /* --- Création d'un coffre --- */
  async function createVault(password) {
    const vk = await C.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
    const salt = rand(16);
    const recovery = newRecoveryKey();
    const rsalt = rand(16);
    const env = {
      v: VERSION,
      kdf: { alg: 'PBKDF2-SHA256', it: KDF_ITER, salt: b64(salt) },
      wraps: {
        pw: await wrap(vk, await pwKey(password, salt), 'pw'),
        rec: Object.assign({ salt: b64(rsalt) }, await wrap(vk, await hkdfKey(enc.encode(normRecovery(recovery)), rsalt, 'recovery'), 'rec')),
        pk: []
      },
      keyId: b64(rand(9)),
      rev: 0,
      data: null
    };
    return { env, vk, recovery };
  }

  async function unlockWithPassword(env, password, extractable) {
    const kek = await pwKey(password, unb64(env.kdf.salt), env.kdf.it);
    return unwrap(env.wraps.pw, kek, 'pw', extractable);   // lève une erreur si le mot de passe est faux
  }
  async function unlockWithRecovery(env, recovery, extractable) {
    const r = env.wraps.rec;
    return unwrap(r, await hkdfKey(enc.encode(normRecovery(recovery)), unb64(r.salt), 'recovery'), 'rec', extractable);
  }
  async function rewrapPassword(env, vk, newPassword) {
    const salt = rand(16);
    env.kdf = { alg: 'PBKDF2-SHA256', it: KDF_ITER, salt: b64(salt) };
    env.wraps.pw = await wrap(vk, await pwKey(newPassword, salt), 'pw');
  }
  async function rewrapRecovery(env, vk) {
    const recovery = newRecoveryKey(); const rsalt = rand(16);
    env.wraps.rec = Object.assign({ salt: b64(rsalt) }, await wrap(vk, await hkdfKey(enc.encode(normRecovery(recovery)), rsalt, 'recovery'), 'rec'));
    return recovery;
  }

  /* --- Données --- */
  async function seal(vk, obj, role) {
    const iv = rand(12);
    const ct = await C.encrypt({ name: 'AES-GCM', iv, additionalData: aad(role) }, vk, enc.encode(JSON.stringify(obj)));
    return { iv: b64(iv), ct: b64(ct) };
  }
  async function open(vk, box, role) {
    const pt = await C.decrypt({ name: 'AES-GCM', iv: unb64(box.iv), additionalData: aad(role) }, vk, unb64(box.ct));
    return JSON.parse(dec.decode(pt));
  }
  async function sealBytes(vk, bytes, role) {
    const iv = rand(12);
    const ct = new Uint8Array(await C.encrypt({ name: 'AES-GCM', iv, additionalData: aad(role) }, vk, bytes));
    const out = new Uint8Array(12 + ct.length); out.set(iv, 0); out.set(ct, 12); return out;
  }
  async function openBytes(vk, blob, role) {
    const u = new Uint8Array(blob);
    return new Uint8Array(await C.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12), additionalData: aad(role) }, vk, u.subarray(12)));
  }

  /* Nouvelle clé de coffre (révocation de tous les appareils) : les données sont rechiffrées par l'appelant */
  async function rotate(env, password) {
    const vk = await C.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
    await rewrapPassword(env, vk, password);
    const recovery = await rewrapRecovery(env, vk);
    env.wraps.pk = [];
    env.keyId = b64(rand(9));
    return { vk, recovery };
  }

  /* --- Déverrouillage biométrique : passkey de la plateforme + extension PRF (Face ID / Touch ID / Windows Hello).
     Le secret PRF ne sort jamais de l'authentificateur sans vérification biométrique ; il emballe la clé du coffre. --- */
  function prfSupported() { return !!(window.PublicKeyCredential && navigator.credentials && window.isSecureContext); }
  async function platformAvailable() {
    try { return prfSupported() && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch (e) { return false; }
  }
  async function prfEval(credIdB64, salt) {
    const cred = await navigator.credentials.get({ publicKey: {
      challenge: rand(32), rpId: location.hostname, userVerification: 'required', timeout: 60000,
      allowCredentials: [{ type: 'public-key', id: unb64(credIdB64) }],
      extensions: { prf: { eval: { first: salt } } }
    } });
    const r = cred && cred.getClientExtensionResults && cred.getClientExtensionResults();
    const out = r && r.prf && r.prf.results && r.prf.results.first;
    if (!out) { const e = new Error('prf_unsupported'); e.code = 'prf_unsupported'; throw e; }
    return new Uint8Array(out);
  }
  async function addPasskey(env, vk, label) {
    const userId = rand(16);
    const cred = await navigator.credentials.create({ publicKey: {
      challenge: rand(32),
      rp: { id: location.hostname, name: 'Vault' },
      user: { id: userId, name: 'vault', displayName: 'Vault — coffre privé' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'preferred', userVerification: 'required' },
      timeout: 60000,
      extensions: { prf: {} }
    } });
    const ext = cred.getClientExtensionResults ? cred.getClientExtensionResults() : {};
    if (ext.prf && ext.prf.enabled === false) { const e = new Error('prf_unsupported'); e.code = 'prf_unsupported'; throw e; }
    const credId = b64(cred.rawId);
    const psalt = rand(32);
    const secret = await prfEval(credId, psalt);
    const hsalt = rand(16);
    const w = await wrap(vk, await hkdfKey(secret, hsalt, 'passkey'), 'pk');
    const entry = Object.assign({ id: credId, psalt: b64(psalt), hsalt: b64(hsalt), label: label || 'Cet appareil', at: Date.now() }, w);
    env.wraps.pk = (env.wraps.pk || []).filter((p) => p.id !== credId).concat([entry]);
    return entry;
  }
  async function unlockWithPasskey(env, entry, extractable) {
    const secret = await prfEval(entry.id, unb64(entry.psalt));
    return unwrap(entry, await hkdfKey(secret, unb64(entry.hsalt), 'passkey'), 'pk', extractable);
  }

  /* --- Mots de passe : génération (aléa cryptographique, sans biais) et estimation locale de la solidité --- */
  function randInt(n) {               // entier uniforme dans [0, n)
    const lim = Math.floor(0x100000000 / n) * n; const b = new Uint32Array(1);
    do { crypto.getRandomValues(b); } while (b[0] >= lim);
    return b[0] % n;
  }
  const SETS = { lower: 'abcdefghijkmnopqrstuvwxyz', upper: 'ABCDEFGHJKLMNPQRSTUVWXYZ', digits: '23456789', symbols: '!#$%&*+-=?@^_~' };
  function generate(opts) {
    const o = Object.assign({ length: 20, lower: true, upper: true, digits: true, symbols: true }, opts || {});
    const pools = ['lower', 'upper', 'digits', 'symbols'].filter((k) => o[k]).map((k) => SETS[k]);
    if (!pools.length) pools.push(SETS.lower);
    const len = Math.max(pools.length, Math.min(128, o.length | 0));
    const all = pools.join('');
    for (;;) {                           // une de chaque famille choisie, garantie par tirage (pas par insertion forcée)
      let s = ''; for (let i = 0; i < len; i++) s += all[randInt(all.length)];
      if (pools.every((p) => [...s].some((c) => p.includes(c)))) return s;
    }
  }
  function passphrase(opts) {
    const o = Object.assign({ words: 6, sep: '-', capitalize: true, number: true }, opts || {});
    const W = window.VaultData.WORDS;
    const parts = [];
    for (let i = 0; i < o.words; i++) { let w = W[randInt(W.length)]; if (o.capitalize) w = w[0].toUpperCase() + w.slice(1); parts.push(w); }
    if (o.number) parts[randInt(parts.length)] += String(randInt(100));
    return parts.join(o.sep);
  }
  function passphraseBits(o) { const n = window.VaultData.WORDS.length; return Math.round(o.words * Math.log2(n) + (o.number ? Math.log2(100) + Math.log2(o.words) : 0)); }
  function generatedBits(o) {
    let n = 0; ['lower', 'upper', 'digits', 'symbols'].forEach((k) => { if (o[k]) n += SETS[k].length; });
    return Math.round((o.length | 0) * Math.log2(Math.max(n, 2)));
  }
  /* Estimation prudente : familles de caractères, motifs fréquents, mots courants, répétitions. Rien ne quitte l'appareil. */
  const COMMON = ['password', 'motdepasse', 'azerty', 'qwerty', 'soleil', 'bonjour', 'admin', 'welcome', 'iloveyou', 'abc', 'stayclean', 'ecommerce', 'mohamed', 'bruxelles', 'belgique', 'maroc', 'tanger', 'test', 'login', 'secret', 'letmein', 'dragon', 'football', 'monkey', 'master', 'shopify', 'google', 'apple', 'ionos', 'facebook', 'instagram'];
  function strength(pw) {
    const s = String(pw || '');
    if (!s) return { bits: 0, score: 0, label: 'Vide' };
    let pool = 0;
    if (/[a-z]/.test(s)) pool += 26; if (/[A-Z]/.test(s)) pool += 26; if (/\d/.test(s)) pool += 10; if (/[^A-Za-z0-9]/.test(s)) pool += 33;
    let bits = s.length * Math.log2(Math.max(pool, 2));
    const low = s.toLowerCase();
    const penalties = [];
    COMMON.forEach((w) => { if (low.includes(w)) { bits -= w.length * 3.5; penalties.push('mot courant'); } });
    if (/(19|20)\d{2}/.test(s)) { bits -= 8; penalties.push('année'); }
    if (/(.)\1{2,}/.test(s)) { bits -= 8; penalties.push('répétition'); }
    if (/(0123|1234|2345|3456|4567|5678|6789|abcd|qwer|azer)/i.test(s)) { bits -= 10; penalties.push('suite'); }
    if (/^[A-Z][a-z]+[^A-Za-z0-9]?\d+[^A-Za-z0-9]?$/.test(s) || /^[A-Z]?[a-z]+[@#!$.]\d+$/.test(s)) { bits -= 14; penalties.push('modèle Mot@1234'); }
    bits = Math.max(0, Math.round(bits));
    const score = bits < 40 ? 1 : bits < 60 ? 2 : bits < 80 ? 3 : 4;
    return { bits, score, label: ['Vide', 'Faible', 'Moyen', 'Solide', 'Excellent'][score], penalties };
  }
  /* Empreinte locale pour repérer les mots de passe réutilisés (jamais stockée, jamais envoyée) */
  async function fingerprint(s) { const h = await C.digest('SHA-256', enc.encode(String(s))); return b64(h); }

  window.VaultCrypto = {
    KDF_ITER, b64, unb64, rand, randInt,
    createVault, unlockWithPassword, unlockWithRecovery, rewrapPassword, rewrapRecovery, rotate,
    seal, open, sealBytes, openBytes,
    prfSupported, platformAvailable, addPasskey, unlockWithPasskey,
    generate, passphrase, passphraseBits, generatedBits, strength, fingerprint, normRecovery
  };
})();
