/* Mon Programme v8.1 — une séance en PDF, à envoyer à un ami (14/12/2026).
   Demande de Mohamed : « mon ami me demande le programme : un PDF avec le même design, une image, l'aperçu,
   il sait ce qu'il doit faire et il ne me pose aucune question ».
   Le PDF est fait dans le téléphone (jsPDF, chargé seulement au premier PDF). Il ne contient que la séance
   type : séries, répétitions, repos, consignes et dessins. Jamais ses charges, ses perfs, son poids ni ses photos.
   window.SPPdf.session(s, { date, dayLabel, week, ver }) → Promise<{ blob, name }> */
(function (root) {
  'use strict';
  const NAVY = [35, 64, 90]; const INK = [14, 34, 51]; const MUTE = [94, 114, 132]; const BLUE = [43, 120, 190]; const SOFT = [234, 240, 245]; const LINE = [224, 232, 239]; const GREEN = [28, 154, 94];
  let lib = null;
  function load(ver) {
    if (root.jspdf) return Promise.resolve(root.jspdf);
    if (lib) return lib;
    lib = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'sport/vendor/jspdf.umd.min.js?v=' + (ver || 1); s.onload = () => (root.jspdf ? res(root.jspdf) : rej(new Error('jsPDF'))); s.onerror = () => { lib = null; rej(new Error('réseau')); }; document.head.appendChild(s); });
    return lib;
  }
  /* Les polices de base du PDF n'ont pas les émojis ni certains signes : on les remplace par leur équivalent simple. */
  function T(s) {
    return String(s == null ? '' : s).replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/×/g, 'x').replace(/[·•]/g, '-').replace(/→/g, '->').replace(/[–—]/g, '-')
      .replace(/ | /g, ' ').replace(/[^\u0000-ÿ]/g, '').replace(/\s+/g, ' ').trim();
  }
  const imgCache = {};
  function pic(slug, ver) {   // dessin de l'exercice → PNG (fond blanc) pour le PDF
    if (!slug) return Promise.resolve(null);
    if (imgCache[slug]) return imgCache[slug];
    imgCache[slug] = new Promise((res) => {
      const im = new Image(); im.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = 220; const g = c.getContext('2d'); g.fillStyle = '#EAF0F5'; g.fillRect(0, 0, 220, 220); g.drawImage(im, 10, 10, 200, 200); res(c.toDataURL('image/jpeg', 0.82)); } catch (e) { res(null); } };
      im.onerror = () => res(null); im.src = 'sport/img/' + slug + '-1.svg?v=' + (ver || 1);
    });
    return imgCache[slug];
  }
  function presc(e) {   // « 3 x 8-12 / jambe » ; un « rappel » se fait facile
    if (e.ref) return e.sets + ' x 1 à 2 reps faciles';
    const r = e.lo === e.hi ? String(e.lo) : e.lo + '-' + e.hi; return e.sets + ' x ' + r + (e.per ? ' ' + e.per : '');
  }
  function session(s, o) {
    o = o || {};
    return load(o.ver).then((J) => {
      const slugs = ['treadmill-incline-walk', 'running']; s.blocks.forEach((b) => { (b.ex || []).forEach((e) => slugs.push(e.pic)); (b.items || []).forEach((x) => slugs.push(x.pic)); });
      return Promise.all(slugs.map((x) => pic(x, o.ver))).then((imgs) => { const P = {}; slugs.forEach((x, i) => { P[x] = imgs[i]; }); return build(J, s, o, P); });
    });
  }
  function build(J, s, o, P) {
    const doc = new J.jsPDF({ unit: 'mm', format: 'a4' }); const W = 210; const H = 297; const M = 14; const CW = W - 2 * M; let y = 0; let page = 1;
    const col = (c) => doc.setTextColor(c[0], c[1], c[2]); const fill = (c) => doc.setFillColor(c[0], c[1], c[2]);
    const font = (st, sz) => { doc.setFont('helvetica', st); doc.setFontSize(sz); };
    const lines = (txt, w) => doc.splitTextToSize(T(txt), w);
    const lh = (sz) => sz * 0.42;
    function foot() { font('normal', 8); col(MUTE); doc.text(T('Mon Programme - ' + (o.dayLabel || '') + ' - page ' + page), M, H - 8); doc.text(T('Douleur vive, douleur à la poitrine, vertiges : tu arrêtes et tu consultes un médecin.'), W - M, H - 8, { align: 'right' }); }
    function need(h) { if (y + h > H - 16) { foot(); doc.addPage(); page++; y = M; } }
    function text(txt, x, w, st, sz, c, gap) { const L = lines(txt, w); font(st, sz); col(c); L.forEach((l) => { need(lh(sz) + 1); doc.text(l, x, y + lh(sz)); y += lh(sz) + 0.8; }); y += gap || 0; return L.length; }
    /* ---- en-tête ---- */
    fill(NAVY); doc.rect(0, 0, W, 38, 'F'); font('bold', 9); doc.setTextColor(255, 255, 255); doc.text('MON PROGRAMME', M, 11);
    font('bold', 19); doc.text(lines(s.name, CW).slice(0, 2), M, 20); font('normal', 10.5); doc.text(T((o.dayLabel ? o.dayLabel + ' - ' : '') + (s.dur || '').replace('~', 'environ ')), M, 33);
    y = 46;
    /* ---- mode d'emploi ---- */
    const how = ['Tu fais tout dans l’ordre, de haut en bas : d’abord la salle poids du corps, puis la salle machines (une seule fois).',
      'Superset : tu enchaînes les exercices A1 puis A2 sans pause, puis tu prends le repos indiqué. Tu recommences pour le nombre de tours.',
      '3 x 8-12 = 3 séries de 8 à 12 répétitions. « Garde 2 reps en réserve » : tu t’arrêtes quand tu pourrais encore en faire 2.',
      'Avec une charge : prends un poids avec lequel la dernière répétition est dure. La fois suivante, une rep de plus ; en haut de la fourchette partout, tu montes le poids.'];
    let hh = 6; font('normal', 9.5); how.forEach((h) => { hh += lines('- ' + h, CW - 8).length * (lh(9.5) + 0.8); });
    fill(SOFT); doc.roundedRect(M, y, CW, hh + 11, 3, 3, 'F'); y += 5; text('Comment lire cette fiche', M + 4, CW - 8, 'bold', 10.5, BLUE, 1);
    how.forEach((h) => text('- ' + h, M + 4, CW - 8, 'normal', 9.5, INK)); y += 9;
    if (o.week && o.week.length) {   // la semaine type, en une ligne par jour
      need(12); text('La semaine type', M, CW, 'bold', 10.5, BLUE, 0.5);
      o.week.forEach((w) => text(w, M, CW, 'normal', 9, MUTE)); y += 3;
    }
    /* ---- les blocs ---- */
    let z = 0;
    const rowH = 21;
    function exRow(img, name, sub, cue, tag) {
      font('normal', 8.8); const C = cue ? lines(cue, CW - 30).slice(0, 4) : []; const h = Math.max(rowH, 8 + lh(11) + (sub ? 5 : 0) + C.length * (lh(8.8) + 0.6) + 2);
      need(h + 2); const y0 = y;
      if (img) { try { doc.addImage(img, 'JPEG', M, y0 + 1, 19, 19); } catch (e) { /* dessin manquant : on continue */ } } else { fill(SOFT); doc.roundedRect(M, y0 + 1, 19, 19, 2, 2, 'F'); }
      const x = M + 24; y = y0 + 1.5;
      if (tag) { fill(BLUE); doc.roundedRect(x, y + 0.4, 8, 4.6, 1.2, 1.2, 'F'); font('bold', 8); doc.setTextColor(255, 255, 255); doc.text(T(tag), x + 4, y + 3.8, { align: 'center' }); }
      const nx = tag ? x + 10 : x; font('bold', 11); col(INK); doc.text(lines(name, CW - 30 - (tag ? 10 : 0))[0], nx, y + lh(11)); y += lh(11) + 1.6;
      if (sub) { font('bold', 9.8); col(BLUE); doc.text(lines(sub, CW - 30)[0], x, y + lh(9.8)); y += lh(9.8) + 1.4; }
      font('normal', 8.8); col(MUTE); C.forEach((l) => { doc.text(l, x, y + lh(8.8)); y += lh(8.8) + 0.6; });
      y = Math.max(y, y0 + rowH) + 2; doc.setDrawColor(LINE[0], LINE[1], LINE[2]); doc.line(M + 24, y - 1, W - M, y - 1);
    }
    function head(title, sub) { need(16 + rowH + 4); y += 2; font('bold', 12.5); col(INK); doc.text(lines(title, CW)[0], M, y + lh(12.5)); y += lh(12.5) + 1.5; if (sub) text(sub, M, CW, 'normal', 9, MUTE); y += 1.5; }
    s.blocks.forEach((b) => {
      if (b.z && b.z !== z) {
        z = b.z; need(14); fill(z === 1 ? NAVY : BLUE); doc.roundedRect(M, y, CW, 10, 2.5, 2.5, 'F'); font('bold', 11); doc.setTextColor(255, 255, 255);
        doc.text(T(z + '   ' + (z === 1 ? 'Salle poids du corps' : (s.z2 || 'Salle machines')) + (z === 1 ? '  (tout ce bloc ici)' : '  (tu finis ici)')), M + 4, y + 6.6); y += 14;
      }
      if (b.t === 'warm' || b.t === 'stretch' || b.t === 'note') {
        head(b.title, b.sub); (b.items || []).forEach((x) => exRow(P[x.pic], x.name, x.q, x.cue, ''));
      } else if (b.t === 'force') {
        head(b.sup ? (b.ex.length > 2 ? 'Triplé ' : 'Superset ') + b.L + ' - ' + b.title : b.title, b.sup ? b.rounds + ' tours - enchaîne ' + b.ex.map((e, i) => b.L + (i + 1)).join(' puis ') + ' sans pause - repos ' + b.rest : b.sub);
        b.ex.forEach((e, i) => exRow(P[e.pic], e.name, presc(e) + (e.rest && !b.sup ? ' - repos ' + e.rest : '') + (e.eff ? ' - ' + e.eff : ''), e.cue + (e.harder ? ' Trop facile : ' + e.harder + '.' : ''), b.sup ? b.L + (i + 1) : ''));
      } else if (b.t === 'tapis') {
        head('Tapis incliné', b.lo + ' à ' + b.hi + ' min - vitesse ' + b.speed + ' km/h'); exRow(P['treadmill-incline-walk'], 'Marche sur tapis incliné', 'Pente 8 à 12 %', b.c, '');
      } else if (b.t === 'run') {
        head('Course', 'en marche / course, à une allure où tu peux parler'); exRow(P.running, b.run.t === 'long' ? 'Sortie en marche / course' : 'Fractionné', 'Commence par 2 min de course, 1 min de marche', b.run.c, '');
      } else if (b.t === 'circuit') {
        head(b.title, b.tours + ' tours - ' + b.rest); (b.st || []).forEach((x) => exRow(P[x.pic], x.name, x.q, x.cue, ''));
      }
    });
    need(14); y += 3; fill([226, 244, 234]); doc.roundedRect(M, y, CW, 11, 2.5, 2.5, 'F'); font('bold', 10); col(GREEN);
    doc.text(T('Fini ! Bois, mange des protéines, et dors bien : c’est au repos que le muscle se construit.'), M + 4, y + 7); y += 14;
    foot();
    const name = T(('Seance ' + String(s.short || s.name).replace(/[^\p{L}\p{N} ]/gu, ' ') + ' ' + (o.fileDay || '')).replace(/\s+/g, ' ')).trim() + '.pdf';
    return { blob: doc.output('blob'), name };
  }
  root.SPPdf = { session, T };
})(typeof self !== 'undefined' ? self : this);
