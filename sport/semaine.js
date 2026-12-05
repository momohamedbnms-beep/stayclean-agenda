/* Mon Programme v4 — le moteur de la semaine (logique pure, testée par tests/sport/test_semaine.js).
   Semaine type (v4.1, étude hybride) : lun S3 Jambes · mar S1 Poussée · mer S4 HIIT · jeu S2 Tirage · ven S5 Sortie longue · sam S6 Bonus · dim Repos.
   Jambes et course jamais collées (48 h) ; l'ordre reste libre (bouton « Changer »).
   - 5 séances obligatoires (S1–S5) à faire avant dimanche soir ; une séance obligatoire n'est jamais supprimée.
   - Check-in du jour : fait (journal), pas fait (ck[date] = {st:'miss'}), changer (ck[date] = {st:'swap', sid}).
   - Une séance à rattraper va sur le prochain jour libre (repos, bonus, récup, ou jour dont la séance est déjà faite).
   - v5 : plus de fusion ; un jour passé non noté est « à renseigner », pas « manqué ».
   - Garde-fous (avertissements, jamais bloquants) : jambes (S3) collées à une séance de course (S4, S5) → frein de fatigue
     (volume jambes −25 %, tapis 15 min à 4,0 km/h) ; deux séances de course deux jours de suite.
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
  const TPL = ['S3', 'S1', 'S4', 'S2', 'S5', 'B', 'R'];
  const MAND = ['S1', 'S2', 'S3', 'S4', 'S5'];
  const BONUS = ['B'];
  const GRP = { S1: 'poussee', S2: 'tirage', S3: 'jambes', S4: 'course', S5: 'course' };
  const GRPN = { tirage: 'tirage (dos, biceps)', course: 'course', jambes: 'jambes', poussee: 'poussée (pecs, épaules)' };
  const isMand = (id) => MAND.includes(id);
  const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

  /* Avertissements si on met `sids` le jour i (layout = séances par jour, indices 0 = lundi … 6 = dimanche). */
  function guards(layout, i, sids) {
    const w = []; const prev = i > 0 ? layout[i - 1] : []; const next = i < 6 ? layout[i + 1] : [];
    const run = (x) => x === 'S4' || x === 'S5'; const near = prev.concat(next);
    if ((sids.includes('S3') && near.some(run)) || (sids.some(run) && near.includes('S3'))) w.push('Jambes collées à une séance de course : frein de fatigue (jambes −25 %, tapis 15 min à 4,0 km/h).');
    for (const s of sids) {
      const g = GRP[s]; if (!g || s === 'S3') continue;
      if (prev.some((x) => GRP[x] === g)) w.push('Même groupe que la veille : ' + GRPN[g] + '.');
      if (next.some((x) => GRP[x] === g)) w.push('Même groupe que le lendemain : ' + GRPN[g] + '.');
    }
    return Array.from(new Set(w));
  }

  /* o = { date: aujourd'hui, week: lundi de la semaine voulue (défaut : celle d'aujourd'hui), entries: [{date, sids}], ck: {date: {st, sid}} }
     v5.1 : jour passé non signalé = fait (« done », auto) à partir de o.start ; avant o.start = « none » ; « miss » seulement s'il l'a dit.
     v5.2 : entraînement du lundi au samedi ; le samedi = 6e séance (facultative) ou rattrapage ; le dimanche = repos, jamais planifié.
     Une séance pas encore faite est suggérée en rattrapage (« catch ») sur un jour libre à venir (samedi, dimanche, ou jour dont la
     séance est déjà faite), en respectant les garde-fous. Pas de fusion : s'il n'y a pas de jour libre, elle reste dans « todo » (i: null).
     Retourne { monday, days:[{date,i,tpl,planned,sids,kind,warn,swapped}], today, ti, done, count, bonusDone, todo, left, layout } */
  function plan(o) {
    const t = o.date; const m = o.week || monday(t); const ti = diff(m, t); const ck = o.ck || {};
    const days = []; for (let i = 0; i < 7; i++) {
      const d = add(m, i); const c = ck[d]; const sw = c && c.st === 'swap' && c.sid ? c.sid : null;
      days.push({ date: d, i, tpl: TPL[i], planned: sw || TPL[i], swapped: !!sw, sids: [], kind: '', warn: [] });
    }
    const byDay = days.map(() => []);
    (o.entries || []).forEach((e) => { const i = diff(m, e.date); if (i >= 0 && i < 7 && e.date <= t) (e.sids || []).forEach((x) => { if (!byDay[i].includes(x)) byDay[i].push(x); }); });
    const layout = days.map(() => []); const pend = []; const used = new Set(); const missed = new Set(); const auto = [];
    for (const D of days) {   // 1) ce que Mohamed a noté : fait, pas fait
      const c = ck[D.date];
      if (byDay[D.i].length) { D.kind = 'done'; D.sids = byDay[D.i].slice(); layout[D.i] = D.sids.filter(isMand); D.sids.forEach((x) => used.add(x)); }
      else if (c && c.st === 'miss') { D.kind = 'miss'; D.sids = [c.sid || D.planned]; missed.add(D.sids[0]); }
      else if (D.i < ti) auto.push(D);
      else pend.push(D);
    }
    for (const D of auto) {   // 2) jours passés non signalés : comptés faits, sans doublon dans la semaine (v5.2)
      if (o.start && D.date < o.start) { D.kind = 'none'; D.sids = []; D.excused = D.planned; if (D.planned !== 'R') used.add(D.planned); continue; }
      if (D.planned === 'R' && !D.swapped) { D.kind = 'rest'; D.sids = []; continue; }
      let sid = D.planned;
      if (used.has(sid) || missed.has(sid)) sid = MAND.find((x) => !used.has(x) && !missed.has(x)) || (used.has('B') ? null : 'B');
      if (!sid) { D.kind = 'rest'; D.sids = []; continue; }
      D.kind = 'done'; D.auto = true; D.sids = [sid]; used.add(sid); if (isMand(sid)) layout[D.i] = [sid];
    }
    const done = new Set(Array.from(used).filter((x) => x !== 'R'));
    const left = MAND.filter((id) => !done.has(id)); const assigned = new Set(); const free = [];
    for (const D of pend) {
      const p = D.planned;
      if (isMand(p) && left.includes(p) && !assigned.has(p)) { D.kind = 'plan'; D.sids = [p]; assigned.add(p); layout[D.i] = [p]; }
      else if (D.swapped && p === 'B') { D.kind = 'bonus'; D.sids = ['B']; }
      else if (D.swapped && p === 'R') { D.kind = 'recup'; D.sids = ['R']; }
      else if (D.tpl === 'R' && !D.swapped) { D.kind = 'recup'; D.sids = ['R']; }   // v5.2 : dimanche = repos, jamais de rattrapage
      else free.push(D.i);
    }
    const C = left.filter((id) => !assigned.has(id)); const todo = []; let fl = free.slice();
    for (const sid of C) {
      if (!fl.length) { todo.push({ sid, i: null }); continue; }
      const ok = fl.find((i) => !guards(layout, i, [sid]).length); const i = ok != null ? ok : fl[0];
      const D = days[i]; D.kind = 'catch'; D.sids = [sid]; layout[i] = [sid]; todo.push({ sid, i }); fl = fl.filter((x) => x !== i);
    }
    const bonusDone = BONUS.some((b) => done.has(b)); let bonusPlaced = days.some((D) => D.kind === 'bonus');
    for (const i of fl) {
      const D = days[i];
      if (!bonusDone && !bonusPlaced && D.tpl === 'B') { D.kind = 'bonus'; D.sids = ['B']; bonusPlaced = true; }
      else if (D.tpl === 'R') { D.kind = 'recup'; D.sids = ['R']; }
      else { D.kind = 'rest'; D.sids = []; }
    }
    for (const D of pend) if (['plan', 'catch'].includes(D.kind)) D.warn = guards(layout, D.i, D.sids);
    const count = MAND.filter((id) => done.has(id)).length;
    return { monday: m, days, today: ti >= 0 && ti < 7 ? days[ti] : null, ti, done: Array.from(done), count, bonusDone, todo, left, layout };
  }

  /* Séances possibles pour un jour (bouton « Changer »), avec avertissements et meilleur jour proposé. o.day = jour visé (défaut : aujourd'hui) */
  function options(o) {
    const P = plan(Object.assign({}, o, { week: monday(o.day || o.date) })); const di = diff(P.monday, o.day || o.date); const T = P.days[di]; const out = [];
    const cand = T.kind === 'done' || T.kind === 'miss' ? MAND.concat(['B', 'R']) : MAND.filter((id) => !P.done.includes(id)).concat(P.bonusDone ? ['R'] : ['B', 'R']);
    for (const sid of cand) {
      if (T.sids.length === 1 && T.sids[0] === sid) continue;
      const lay = P.layout.map((x, i) => (i !== di ? x.filter((y) => y !== sid) : x.slice())); lay[di] = isMand(sid) ? [sid] : [];
      const warn = isMand(sid) ? guards(lay, di, [sid]) : [];
      let better = null;
      if (warn.length) for (let i = Math.max(di + 1, P.ti); i < 7; i++) { const D = P.days[i]; if (i !== di && ['bonus', 'recup', 'rest'].includes(D.kind) && !guards(P.layout, i, [sid]).length) { better = D.date; break; } }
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
