/* Mon Programme v7 — ses photos de progression, privées.
   - Une photo choisie est réduite sur le téléphone (1080 px, JPEG) : le fichier d'origine n'est jamais gardé, et la
     réduction retire au passage les données cachées de la photo (lieu, appareil).
   - Elle est rangée dans le téléphone (IndexedDB), jamais dans le code du site ni dans une adresse publique.
   - Avec un compte, sport/app.js la sauvegarde en morceaux dans SES lignes privées (voir « spph- » dans app.js).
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
  function put(id, data) { mem.set(id, data); return tx('readwrite', (s) => s.put(data, id)).then(() => true, () => false); }
  function get(id) {
    if (mem.has(id)) return Promise.resolve(mem.get(id));
    return tx('readonly', (s) => s.get(id)).then((v) => { if (v) mem.set(id, v); return v || null; }, () => null);
  }
  function del(id) { mem.delete(id); return tx('readwrite', (s) => s.delete(id)).then(() => true, () => false); }
  function keys() { return tx('readonly', (s) => s.getAllKeys()).then((k) => k || [], () => []); }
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
  function chunks(s, n) { const o = []; for (let i = 0; i < s.length; i += n) o.push(s.slice(i, i + n)); return o; }
  /* Demande au téléphone de ne pas effacer ces données tout seul (quand il le permet). */
  function persist() { try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* rien */ } }
  root.SPPhotos = { put, get, del, keys, resize, chunks, persist };
})(typeof self !== 'undefined' ? self : this);
