/* Mon Programme v7.1 — ses photos de progression, privées.
   - Une photo choisie est réduite sur le téléphone (1080 px, JPEG) : le fichier d'origine n'est jamais gardé, et la
     réduction retire au passage les données cachées de la photo (lieu, appareil).
   - Elle est rangée dans le téléphone (IndexedDB), jamais dans le code du site ni dans une adresse publique.
   - Avec un compte, sport/app.js la sauvegarde en morceaux dans SES lignes privées (voir « spph- » dans app.js).
   - Les listes n'affichent que des vignettes (360 px, rangées sous « <id>:t ») : le téléphone n'ouvre jamais toutes les grandes
     photos à la fois, et il n'en garde que quelques-unes en mémoire.
   Ce fichier ne fait que ranger, relire, effacer et réduire : il ne sait rien du reste de l'appli. */
(function (root) {
  'use strict';
  const DB = 'sp-photos'; const ST = 'ph'; let dbp = null; const mem = new Map();
  function db() {
    if (!dbp) dbp = new Promise((res, rej) => {
      let r; try { r = indexedDB.open(DB, 1); } catch (e) { rej(e); return; }
      r.onupgradeneeded = () => { r.result.createObjectStore(ST); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('bloqué'));
    });
    return dbp;
  }
  function tx(mode, fn) {
    return db().then((d) => new Promise((res, rej) => {
      const t = d.transaction(ST, mode); const q = fn(t.objectStore(ST));
      t.oncomplete = () => res(q ? q.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
    }));
  }
  /* id → image (texte « data:image/jpeg;base64,… »). Si le téléphone refuse d'écrire, la photo reste au moins en mémoire. */
  const isT = (id) => String(id).slice(-2) === ':t';
  function remember(id, data) {   // en mémoire : toutes les vignettes, mais seulement les 6 dernières grandes photos
    mem.delete(id); mem.set(id, data);
    if (!isT(id)) { const big = Array.from(mem.keys()).filter((k) => !isT(k)); while (big.length > 6) mem.delete(big.shift()); }
  }
  function put(id, data) { remember(id, data); return tx('readwrite', (s) => s.put(data, id)).then(() => true, () => false); }
  function get(id) {
    if (mem.has(id)) return Promise.resolve(mem.get(id));
    return tx('readonly', (s) => s.get(id)).then((v) => { if (v) remember(id, v); return v || null; }, () => null);
  }
  function del(id) { mem.delete(id); mem.delete(id + ':t'); return tx('readwrite', (s) => { s.delete(id); return s.delete(id + ':t'); }).then(() => true, () => false); }   // la photo et sa vignette
  function keys() { return tx('readonly', (s) => s.getAllKeys()).then((k) => (k || []).filter((id) => !isT(id)), () => []); }   // les photos (sans les vignettes)
  function shrink(data, max, quality) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => { try { const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight, 1)); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', quality || 0.7)); } catch (e) { rej(e); } };
      im.onerror = () => rej(new Error('image illisible')); im.src = data;
    });
  }
  /* La vignette d'une photo : relue si elle existe, sinon fabriquée (à partir de `full` s'il est fourni) puis rangée. */
  function thumb(id, full) {
    return get(id + ':t').then((t) => t || (full ? Promise.resolve(full) : get(id)).then((d) => (d ? shrink(d, 360).then((s) => put(id + ':t', s).then(() => s)) : null))).catch(() => null);
  }
  /* Réduit une photo de la galerie ou de l'appareil photo. → Promise<texte data:image/jpeg> */
  function resize(file, max, quality) {
    return new Promise((res, rej) => {
      if (!file || !/^image\//.test(file.type || 'image/')) { rej(new Error('pas une image')); return; }
      const url = URL.createObjectURL(file); const im = new Image();
      im.onload = () => {
        try {
          const big = Math.max(im.naturalWidth, im.naturalHeight); if (!big) throw new Error('image vide');
          const k = Math.min(1, (max || 1080) / big); const w = Math.max(1, Math.round(im.naturalWidth * k)); const h = Math.max(1, Math.round(im.naturalHeight * k));
          const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
          g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
          const out = c.toDataURL('image/jpeg', quality || 0.72); URL.revokeObjectURL(url);
          if (out.indexOf('data:image/jpeg') !== 0) throw new Error('conversion'); res(out);
        } catch (e) { URL.revokeObjectURL(url); rej(e); }
      };
      im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image illisible')); };
      im.src = url;
    });
  }
  /* La date de prise de vue que l'appareil a écrite dans la photo (JPEG) : lue ici, sur le téléphone, pour proposer la bonne date
     quand il range une ancienne photo. → Promise<'AAAA-MM-JJ'>, ou '' si la photo n'en porte pas (capture d'écran, image reçue…). */
  function exifDate(v, t, end) {   // t : début du bloc TIFF dans le fichier
    if (t + 8 > end) return ''; const mark = v.getUint16(t); const le = mark === 0x4949; if (!le && mark !== 0x4D4D) return '';
    const u16 = (o) => v.getUint16(o, le); const u32 = (o) => v.getUint32(o, le);
    const dir = (off, want) => {   // → les dates trouvées dans ce dossier, et l'adresse du sous-dossier « Exif »
      const o = {}; const a = t + off; if (off < 8 || a + 2 > end) return o; const cnt = u16(a);
      for (let i = 0; i < cnt; i++) {
        const e = a + 2 + i * 12; if (e + 12 > end) break; const tag = u16(e);
        if (tag === 0x8769) o.sub = u32(e + 8);
        else if (want.indexOf(tag) >= 0 && u16(e + 2) === 2 && u32(e + 4) >= 10) { const at = t + u32(e + 8); if (at + 10 <= end) { let s = ''; for (let j = 0; j < 10; j++) s += String.fromCharCode(v.getUint8(at + j)); o[tag] = s; } }
      }
      return o;
    };
    const a = dir(u32(t + 4), [0x0132]); const b = a.sub ? dir(a.sub, [0x9003, 0x9004]) : {};
    const m = /^(\d{4})[:\-](\d{2})[:\-](\d{2})$/.exec(b[0x9003] || b[0x9004] || a[0x0132] || '');
    return m && +m[1] >= 2000 && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31 ? m[1] + '-' + m[2] + '-' + m[3] : '';
  }
  function takenAt(file) {
    try {
      if (!file || !file.slice) return Promise.resolve('');
      const head = file.slice(0, 262144);
      const buf = head.arrayBuffer ? head.arrayBuffer() : new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsArrayBuffer(head); });
      return buf.then((b) => {
        const v = new DataView(b); const n = v.byteLength; if (n < 12 || v.getUint16(0) !== 0xFFD8) return ''; let p = 2;
        while (p + 4 <= n) {
          if (v.getUint8(p) !== 0xFF) return ''; const m = v.getUint8(p + 1); const len = v.getUint16(p + 2);
          if (m === 0xE1 && p + 10 <= n && v.getUint32(p + 4) === 0x45786966 && v.getUint16(p + 8) === 0) return exifDate(v, p + 10, Math.min(n, p + 2 + len));
          if (m === 0xDA || len < 2) return ''; p += 2 + len;
        }
        return '';
      }).catch(() => '');
    } catch (e) { return Promise.resolve(''); }
  }
  function chunks(s, n) { const o = []; for (let i = 0; i < s.length; i += n) o.push(s.slice(i, i + n)); return o; }
  /* Demande au téléphone de ne pas effacer ces données tout seul (quand il le permet). */
  function persist() { try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* rien */ } }
  root.SPPhotos = { put, get, del, keys, thumb, resize, takenAt, chunks, persist };
})(typeof self !== 'undefined' ? self : this);
