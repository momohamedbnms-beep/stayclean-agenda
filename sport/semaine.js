/* Mon Programme v4 — le moteur de la semaine (logique pure, testée par tests/sport/test_semaine.js).
   Semaine type : lun S1 · mar S2 · mer S3 · jeu S4 · ven repos/Bonus · sam S5 · dim Récup.
   - 5 séances obligatoires (S1–S5) à faire avant dimanche soir ; une séance obligatoire n'est jamais supprimée.
   - Check-in du jour : fait (journal), pas fait (ck[date] = {st:'miss'}), changer (ck[date] = {st:'swap', sid}).
   - Une séance à rattraper va sur le prochain jour libre (repos, bonus, récup, ou jour dont la séance est déjà faite).
   - Plus de séances à rattraper que de jours : fusion en version courte (bloc force uniquement) sur le dernier jour libre.
   - Garde-fous (avertissements, jamais bloquants) : jambes la veille de la sortie longue, même groupe deux jours de suite,
     plus de 3 jours d'affilée avec séance obligatoire (hors semaine type).
   - Bonus (B, piscine P) : ne compte jamais dans les 5. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SPWeek = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const MS = 864e5;
  const parse = (s) => Date.parse(s + 'T00:00:00Z');
  const iso = (t) => new Date(t).toISOString().slice(0, 10);
  const add = (s, n) => iso(parse(s) + n * MS);
  const diff = (a, b) => Math.round((parse(b) - parse(a)) / MS);
  const dow = (s) => new Date(parse(s)).getUTCDay();
  const monday = (s) => add(s, -((dow(s) + 6) % 7));
  const TPL = ['S1', 'S2', 'S3', 'S4', 'B', 'S5', 'R'];
  const MAND = ['S1', 'S2', 'S3', 'S4', 'S5'];
  const BONUS = ['B', 'P'];
  const GRP = { S1: 'tirage', S2: 'course', S3: 'jambes', S4: 'poussee', S5: 'course' };
  const GRPN = { tirage: 'tirage (dos, biceps)', course: 'course', jambes: 'jambes', poussee: 'poussée (pecs, épaules)' };
  const isMand = (id) => MAND.includes(id);
  const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

  /* Avertissements si on met `sids` le jour i (layout = séances par jour, indices 0 = lundi … 6 = dimanche). */
  function guards(layout, i, sids) {
    const w = []; const prev = i > 0 ? layout[i - 1] : []; const next = i < 6 ? layout[i + 1] : [];
    if (sids.includes('S3') && next.includes('S5')) w.push('Jambes la veille de la sortie longue : tes jambes seront lourdes demain.');
    if (sids.includes('S5') && prev.includes('S3')) w.push('Sortie longue le lendemain des jambes : tes jambes seront lourdes.');
    for (const s of sids) {
      const g = GRP[s]; if (!g) continue;
      if (prev.some((x) => x !== s && GRP[x] === g) || prev.includes(s)) w.push('Même groupe que la veille : ' + GRPN[g] + '.');
      if (next.some((x) => x !== s && GRP[x] === g) || next.includes(s)) w.push('Même groupe que le lendemain : ' + GRPN[g] + '.');
    }
    const isTpl = sids.length === 1 && TPL[i] === sids[0];
    if (sids.some(isMand) && !isTpl) {
      let n = 1;
      for (let j = i - 1; j >= 0 && layout[j].some(isMand); j--) n++;
      for (let j = i + 1; j < 7 && layout[j].some(isMand); j++) n++;
      if (n > 3) w.push(n + ' jours d’affilée avec séance obligatoire : garde un jour de repos si tu peux.');
    }
    return Array.from(new Set(w));
  }

  /* o = { date, entries: [{date, sids:[…]}], ck: {date: {st, sid}} }
     Retourne { monday, days:[{date,i,tpl,sids,kind,warn,swapped}], today, done, count, bonusDone, todo:[{sid, i|null, fused}], left } */
  function plan(o) {
    const t = o.date; const m = monday(t); const ti = diff(m, t); const ck = o.ck || {};
    const days = []; for (let i = 0; i < 7; i++) days.push({ date: add(m, i), i, tpl: TPL[i], sids: [], kind: '', warn: [] });
    const byDay = days.map(() => []);
    (o.entries || []).forEach((e) => { const i = diff(m, e.date); if (i >= 0 && i < 7 && e.date <= t) (e.sids || []).forEach((s) => { if (!byDay[i].includes(s)) byDay[i].push(s); }); });
    const done = new Set([].concat(...byDay));
    const layout = days.map(() => []);
    for (let i = 0; i <= ti; i++) {
      const D = days[i]; const c = ck[D.date];
      if (byDay[i].length) { D.kind = 'done'; D.sids = byDay[i].slice(); layout[i] = D.sids.slice(); continue; }
      if (c && c.st === 'miss') { D.kind = 'miss'; D.sids = c.sid ? [c.sid] : (isMand(TPL[i]) ? [TPL[i]] : []); continue; }
      if (i < ti) { D.kind = isMand(TPL[i]) ? 'unknown' : 'rest'; D.sids = isMand(TPL[i]) ? [TPL[i]] : []; }
    }
    const left = MAND.filter((id) => !done.has(id));
    const assigned = new Set(); const free = [];
    const startI = days[ti].kind ? ti + 1 : ti;
    const sw = ck[t] && ck[t].st === 'swap' && ck[t].sid && !done.has(ck[t].sid) && !days[ti].kind ? ck[t].sid : null;
    for (let i = startI; i < 7; i++) {
      const D = days[i];
      if (i === ti && sw) { D.kind = isMand(sw) ? 'plan' : (sw === 'R' ? 'recup' : 'bonus'); D.sids = [sw]; D.swapped = true; if (isMand(sw)) assigned.add(sw); layout[i] = isMand(sw) ? [sw] : []; continue; }
      const tp = TPL[i];
      if (isMand(tp) && left.includes(tp) && !assigned.has(tp)) { D.kind = 'plan'; D.sids = [tp]; assigned.add(tp); layout[i] = [tp]; }
      else free.push(i);
    }
    const C = left.filter((id) => !assigned.has(id));
    const todo = [];
    const place = (sid, i) => { const D = days[i]; D.kind = 'catch'; D.sids = [sid]; layout[i] = [sid]; todo.push({ sid, i, fused: false }); };
    const pick = (sid, list) => { const ok = list.find((i) => !guards(layout, i, [sid]).length); return ok != null ? ok : list[0]; };
    let fl = free.slice();
    if (C.length <= fl.length) {
      for (const sid of C) { const i = pick(sid, fl); place(sid, i); fl = fl.filter((x) => x !== i); }
    } else if (fl.length) {
      const nf = fl.length;
      const solo = C.slice(0, fl.length - 1); const fuse = C.slice(fl.length - 1, fl.length + 1);
      for (const sid of solo) { const i = pick(sid, fl.slice(0, -1)); place(sid, i); fl = fl.filter((x) => x !== i); }
      const last = fl[fl.length - 1]; fl = fl.filter((x) => x !== last);
      days[last].kind = 'fusion'; days[last].sids = fuse.slice(); layout[last] = fuse.slice(); fuse.forEach((sid) => todo.push({ sid, i: last, fused: true }));
      C.slice(nf + 1).forEach((sid) => todo.push({ sid, i: null, fused: false }));
    } else {
      const fut = days.filter((D) => D.i >= startI && (D.kind === 'plan' || D.kind === 'catch'));
      const last = fut.length ? fut[fut.length - 1] : null;
      const extra = last ? C.slice(0, 1) : [];
      if (last) { last.kind = 'fusion'; last.sids = last.sids.concat(extra); layout[last.i] = last.sids.slice(); extra.forEach((sid) => todo.push({ sid, i: last.i, fused: true })); }
      C.slice(extra.length).forEach((sid) => todo.push({ sid, i: null, fused: false }));
    }
    const bonusDone = BONUS.some((b) => done.has(b));
    let bonusPlaced = days.some((D) => D.kind === 'bonus');
    for (const i of fl) {
      const D = days[i];
      if (D.tpl === 'R') { D.kind = 'recup'; D.sids = ['R']; }
      else if (!bonusDone && !bonusPlaced) { D.kind = 'bonus'; D.sids = ['B']; bonusPlaced = true; }
      else { D.kind = 'rest'; D.sids = []; }
    }
    for (const D of days) if (D.i >= startI && ['plan', 'catch', 'fusion'].includes(D.kind)) D.warn = guards(layout, D.i, D.sids);
    const count = MAND.filter((id) => done.has(id)).length;
    return { monday: m, days, today: days[ti], ti, done: Array.from(done), count, bonusDone, todo, left, layout };
  }

  /* Ce que donnerait chaque séance si on la fait aujourd'hui à la place de celle prévue (bouton « Changer »). */
  function options(o) {
    const P = plan(o); const T = P.today; const out = [];
    const cand = MAND.filter((id) => !P.done.includes(id)).concat(['B', 'P', 'R']);
    for (const sid of cand) {
      if (T.sids.length === 1 && T.sids[0] === sid && !T.swapped) continue;
      const lay = P.layout.map((x, i) => (i > P.ti ? x.filter((y) => y !== sid) : x.slice())); lay[P.ti] = isMand(sid) ? [sid] : [];
      const warn = isMand(sid) ? guards(lay, P.ti, [sid]) : [];
      let better = null;
      if (warn.length) for (let i = P.ti + 1; i < 7; i++) { const D = P.days[i]; if (['bonus', 'recup', 'rest'].includes(D.kind) && !guards(P.layout, i, [sid]).length) { better = D.date; break; } }
      out.push({ sid, warn, better });
    }
    return out;
  }

  /* Bilan d'une semaine passée : X/5, séances manquées, bonus. */
  function summary(entries, mon) {
    const end = add(mon, 6); const done = new Set();
    (entries || []).forEach((e) => { if (e.date >= mon && e.date <= end) (e.sids || []).forEach((s) => done.add(s)); });
    return { monday: mon, count: MAND.filter((x) => done.has(x)).length, missed: MAND.filter((x) => !done.has(x)), bonus: BONUS.some((b) => done.has(b)) };
  }

  return { TPL, MAND, BONUS, GRP, plan, options, guards, summary, monday, add, diff, dow, DAYS, isMand };
});
