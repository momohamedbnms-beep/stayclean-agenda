/* Mon Programme v8 — le moteur de la semaine (logique pure, testée par tests/sport/test_semaine.js).
   Semaine type v8 (à partir du lundi 14/12/2026, 3 haut + 2 bas) : lun S1 Haut A · mar S3 Bas A · mer S2 Haut B · jeu S4 Bas B · ven S5 Haut C ·
   sam B (samedi au choix) · dim repos. Avant le 14/12/2026 : lun S3 Jambes · mar S1 Poussée · mer S4 HIIT · jeu S2 Tirage · ven S5 Sortie longue
   (les semaines passées se relisent avec leur ancien modèle).
   Les règles, telles que Mohamed les a demandées :
   - 5 séances obligatoires (S1–S5), du lundi au samedi. Le dimanche est un repos : rien n'y est jamais planifié.
   - Un jour passé qu'il n'a pas signalé est COMPTÉ FAIT, avec la séance que l'appli affichait ce jour-là. Ce choix est figé
     (fill → l'appli l'enregistre une fois pour toutes) : corriger un jour ne modifie jamais les autres jours déjà passés.
   - « Pas fait » (ck[date] = {st:'miss', sid}) : la séance revient dans la semaine, sur le premier jour libre (en pratique le samedi).
   - « Changer » (ck[date] = {st:'swap', sid}) : la séance choisie se fait ce jour-là ; celle qui était prévue prend le premier jour libre
     (donc le jour d'origine de la séance choisie : un simple échange).
   - Le samedi : la 6e séance, facultative, sauf s'il reste une séance obligatoire à caser.
   - Garde-fous (avertissements, jamais bloquants) : deux séances de jambes collées ; jambes collées à la course du samedi.
   - v7 : il peut faire DEUX séances le même jour. Une séance notée « en plus » (entrée avec extra: true) compte dans la semaine
     (elle libère son jour d'origine) mais ne touche jamais à la séance du jour : celle-ci reste prévue, puis comptée faite. */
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
  const TPL7 = ['S3', 'S1', 'S4', 'S2', 'S5', 'B', 'R'];
  const TPL = ['S1', 'S3', 'S2', 'S4', 'S5', 'B', 'R'];   // v8
  const V8 = '2026-12-14';
  const tplOf = (m) => (m >= V8 ? TPL : TPL7);
  const MAND = ['S1', 'S2', 'S3', 'S4', 'S5'];
  const BONUS = ['B'];
  const isMand = (id) => MAND.includes(id);
  const isLeg = (x) => x === 'S3' || x === 'S4';   // v8 : Bas A et Bas B
  const isRun = (x) => x === 'B';                    // v8 : la course du samedi
  const isUp = (x) => x === 'S1' || x === 'S2' || x === 'S5';   // v8 : Haut A, B, C
  const order = (id, T) => { const i = (T || TPL).indexOf(id); return i < 0 ? 9 : i; };
  const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const OPEN = ['plan', 'catch', 'bonus'];

  /* Avertissements si on met `sids` le jour i (layout = séances par jour, 0 = lundi … 6 = dimanche). */
  function guards(layout, i, sids, T) {
    const near = [].concat(i > 0 ? layout[i - 1] : [], i < 6 ? layout[i + 1] : []); const w = [];
    if (T === TPL7) {   // semaines d'avant le 14/12/2026 : S3 = jambes, S4 et S5 = course
      const run7 = (x) => x === 'S4' || x === 'S5';
      if ((sids.includes('S3') && near.some(run7)) || (sids.some(run7) && near.includes('S3'))) w.push('Jambes et course collées : la séance jambes est allégée d’une série.');
      if (sids.some(run7) && near.some(run7)) w.push('Deux séances de course deux jours de suite : reste tranquille sur la deuxième.');
      return w;
    }
    if (sids.some(isLeg) && near.some(isLeg)) w.push('Deux séances de jambes collées : la deuxième est allégée d’une série.');
    if ((sids.some(isLeg) && near.some(isRun)) || (sids.some(isRun) && near.some(isLeg))) w.push('Jambes et course collées : la séance jambes est allégée d’une série.');
    if (sids.some(isUp) && near.some(isUp)) w.push('Deux séances du haut collées : la deuxième est allégée d’une série sur le haut.');
    return w;
  }

  /* Jours passés non signalés → séances comptées faites. Calculé jour par jour, dans l'ordre, avec ce que l'appli affichait ce jour-là.
     o = { date: aujourd'hui, entries, ck, start, skip?, from?, to? } → [{ date, sids, auto: true }] (seulement les nouveaux jours).
     skip = { date: 1 } : jours qu'il a déjà corrigés lui-même (on n'y devine plus rien). */
  function fill(o) {
    const out = []; const t = o.date; const ck = o.ck || {}; if (!o.start) return out;
    const ents = (o.entries || []).slice(); const has = {}; ents.forEach((e) => { if (!e.extra) has[e.date] = 1; });   // une séance « en plus » ne dit rien de la séance du jour
    let d = o.from && o.from > o.start ? o.from : o.start; const end = o.to && o.to < t ? o.to : t;
    for (; d < end; d = add(d, 1)) {
      if (has[d] || (ck[d] && ck[d].st === 'miss') || (o.skip && o.skip[d])) continue;
      const T = plan({ date: d, entries: ents, ck, start: o.start, raw: true }).today;
      if (T && OPEN.includes(T.kind) && T.sids.length) { const e = { date: d, sids: T.sids.slice(), auto: true }; ents.push(e); has[d] = 1; out.push(e); }
    }
    return out;
  }

  /* o = { date: aujourd'hui, week?: lundi de la semaine voulue, entries: [{date, sids, auto?, alt?, extra?}], ck: {date: {st, sid}}, start: 1er jour du programme }
     → { monday, days: [{date, i, tpl, sids, kind, warn, swapped, auto, alt, late, extra: [séances faites en plus ce jour-là]}], today, ti, done, count, need, bonusDone, todo, left, layout }
     kind : done (fait) · miss (pas fait) · plan (prévu) · catch (séance recasée ; late = rattrapage d'un « pas fait ») · bonus (6e séance)
            · rest (repos) · none (avant le début du programme). */
  function plan(o) {
    const t = o.date; const m = o.week || monday(t); const T = tplOf(m); const ti = diff(m, t); const ck = o.ck || {}; const start = o.start || null;
    let ents = o.entries || [];
    if (!o.raw && start) ents = ents.concat(fill({ date: t, entries: ents, ck, start, skip: o.skip, from: m, to: add(m, 7) }));
    const days = []; for (let i = 0; i < 7; i++) days.push({ date: add(m, i), i, tpl: T[i], sids: [], kind: '', warn: [], swapped: false, auto: false, alt: '', late: false, again: false, extra: [] });
    const done = new Set(); const missed = new Set(); const excused = new Set(); const layout = days.map(() => []); const pend = [];
    for (const D of days) {   // 1) ce qui est noté : fait, pas fait
      let mine = ents.filter((e) => e.date === D.date); const c = ck[D.date];
      mine.filter((e) => e.extra).forEach((e) => (e.sids || []).forEach((x) => { if (!D.extra.includes(x)) D.extra.push(x); done.add(x); }));   // séances en plus : comptées dans la semaine
      mine = mine.filter((e) => !e.extra);
      if (mine.some((e) => !e.auto)) mine = mine.filter((e) => !e.auto);   // une séance qu'il a notée lui-même efface la séance devinée du même jour
      if (mine.length && !(c && c.st === 'miss' && mine.every((e) => e.auto))) {   // … et son « pas fait » aussi
        D.kind = 'done'; mine.forEach((e) => (e.sids || []).forEach((x) => { if (!D.sids.includes(x)) D.sids.push(x); }));
        D.auto = mine.every((e) => !!e.auto); D.alt = (mine.find((e) => e.alt) || {}).alt || '';
        D.sids.forEach((x) => done.add(x)); layout[D.i] = D.sids.filter(isMand);
      } else if (c && c.st === 'miss') { D.kind = 'miss'; D.sids = c.sid && c.sid !== 'R' ? [c.sid] : []; D.sids.forEach((x) => missed.add(x)); }
      else if (start && D.date < start) { D.kind = 'none'; if (isMand(D.tpl)) excused.add(D.tpl); }   // semaine commencée en cours de route : rien à rattraper
      else if (D.i < ti) D.kind = 'rest';
      else pend.push(D);
    }
    const left = MAND.filter((id) => !done.has(id) && !excused.has(id)); const assigned = new Set(); const free = [];
    for (const D of pend) {   // 2) ses choix (« Changer »)
      const c = ck[D.date]; const sw = c && c.st === 'swap' && c.sid ? c.sid : null; if (!sw) continue;
      if (sw === 'R') { D.kind = 'rest'; D.swapped = true; }
      else if (sw === 'B' && !done.has('B')) { D.kind = 'bonus'; D.sids = ['B']; D.swapped = D.tpl !== 'B'; }
      else if (isMand(sw) && !done.has(sw) && !assigned.has(sw)) { D.kind = 'plan'; D.sids = [sw]; D.swapped = D.tpl !== sw; assigned.add(sw); layout[D.i] = [sw]; }
      else if (isMand(sw) && done.has(sw) && c.again) { D.kind = 'bonus'; D.sids = [sw]; D.swapped = true; D.again = true; layout[D.i] = [sw]; }   // une séance déjà faite, refaite exprès : en plus
    }
    for (const D of pend) {   // 3) la semaine type
      if (D.kind) continue; const p = D.tpl;
      if (isMand(p) && left.includes(p) && !assigned.has(p)) { D.kind = 'plan'; D.sids = [p]; assigned.add(p); layout[D.i] = [p]; }
      else if (p === 'R') D.kind = 'rest';
      else free.push(D.i);
    }
    const todo = []; let fl = free.slice();   // 4) les séances sans jour (déplacées ou pas faites) → premier jour libre
    left.filter((id) => !assigned.has(id)).sort((a, b) => order(a, T) - order(b, T)).forEach((sid) => {
      if (!fl.length) { todo.push({ sid, i: null }); return; }
      const D = days[fl[0]]; D.kind = 'catch'; D.sids = [sid]; D.late = missed.has(sid); layout[D.i] = [sid]; todo.push({ sid, i: D.i }); fl = fl.slice(1);
    });
    const bonusDone = done.has('B'); let bonusPlaced = days.some((D) => D.kind === 'bonus' && D.sids[0] === 'B');
    for (const i of fl) {   // 5) jours restés libres : le samedi accueille la 6e séance
      const D = days[i];
      if (!bonusDone && !bonusPlaced && D.tpl === 'B') { D.kind = 'bonus'; D.sids = ['B']; bonusPlaced = true; } else D.kind = 'rest';
    }
    for (const D of days) { if (D.kind === 'done') D.extra = D.extra.filter((x) => !D.sids.includes(x)); D.extra.forEach((x) => { if (isMand(x) && !layout[D.i].includes(x)) layout[D.i].push(x); }); }
    for (const D of pend) if (D.kind === 'plan' || D.kind === 'catch' || D.again) D.warn = guards(layout, D.i, D.sids, T);
    return { monday: m, days, today: ti >= 0 && ti < 7 ? days[ti] : null, ti, done: Array.from(done), count: MAND.filter((id) => done.has(id)).length, need: 5 - Array.from(excused).filter((id) => !done.has(id)).length, bonusDone, todo, left, layout };
  }

  /* Séances proposées pour un jour (bouton « Changer »), avec ce que le choix déplace. o.day = jour visé (défaut : aujourd'hui).
     Jour à venir ou aujourd'hui pas encore fait : séances restantes + 6e séance + repos, avec moves [{sid, to: date|null}], warn, noBonus.
     Jour passé ou déjà fait : toutes les séances (il corrige ce qu'il a fait). */
  function options(o) {
    const day = o.day || o.date; const m = monday(day); const base = plan(Object.assign({}, o, { week: m })); const di = diff(m, day); const T = base.days[di];
    const pending = day >= o.date && T.kind !== 'done'; const out = [];
    const week = tplOf(m).filter(isMand);   // dans l'ordre de la semaine
    const cand = pending ? week.filter((id) => !base.done.includes(id)).concat(base.bonusDone ? ['R'] : ['B', 'R']) : week.concat(['B']);
    const where = (P, id) => P.days.find((D) => D.sids.includes(id) && OPEN.includes(D.kind) && !D.again);
    for (const sid of cand) {
      if (sid === 'R' ? T.kind === 'rest' : (T.sids.length === 1 && T.sids[0] === sid && T.kind !== 'miss' && !T.alt)) continue;
      if (!pending) { out.push({ sid, warn: [], moves: [], noBonus: false, again: false }); continue; }
      const ck2 = Object.assign({}, o.ck); ck2[day] = { st: 'swap', sid };
      const P2 = plan(Object.assign({}, o, { week: m, ck: ck2 })); const moves = [];
      MAND.forEach((id) => { if (id === sid) return; const a = where(base, id); const b = where(P2, id); if (a && (!b || b.date !== a.date)) moves.push({ sid: id, to: b ? b.date : null }); });
      out.push({ sid, warn: P2.days[di].warn, moves, noBonus: sid !== 'B' && !!where(base, 'B') && !where(P2, 'B'), again: false });
    }
    if (pending) for (const sid of week.filter((id) => base.done.includes(id))) {   // refaire une séance déjà faite cette semaine (en plus)
      if (T.again && T.sids[0] === sid) continue;
      const ck2 = Object.assign({}, o.ck); ck2[day] = { st: 'swap', sid, again: true };
      const P2 = plan(Object.assign({}, o, { week: m, ck: ck2 })); const moves = [];
      MAND.forEach((id) => { if (id === sid) return; const a = where(base, id); const b = where(P2, id); if (a && (!b || b.date !== a.date)) moves.push({ sid: id, to: b ? b.date : null }); });
      out.push({ sid, warn: P2.days[di].warn, moves, noBonus: !!where(base, 'B') && !P2.days.some((D) => D.kind === 'bonus' && D.sids[0] === 'B'), again: true });
    }
    return out;
  }

  /* Bilan d'une semaine : X/5, séances manquantes, 6e séance. */
  function summary(entries, mon) {
    const end = add(mon, 6); const done = new Set();
    (entries || []).forEach((e) => { if (e.date >= mon && e.date <= end) (e.sids || []).forEach((s) => done.add(s)); });
    return { monday: mon, count: MAND.filter((x) => done.has(x)).length, missed: MAND.filter((x) => !done.has(x)), bonus: BONUS.some((b) => done.has(b)) };
  }

  return { TPL, TPL7, tplOf, V8, isLeg, isUp, MAND, BONUS, plan, fill, options, guards, summary, monday, add, diff, dow, DAYS, isMand };
});
