/* Tests du moteur de la semaine v6 (sport/semaine.js) : node tests/sport/test_semaine.js
   Semaine type : lun S3 · mar S1 · mer S4 · jeu S2 · ven S5 · sam B (6e séance) · dim repos */
'use strict';
const assert = require('assert');
const W = require('../../sport/semaine.js');
let n = 0;
function t(name, fn) { fn(); n++; console.log('OK  ' + name); }
const E = (...a) => a.map(([date, ...sids]) => ({ date, sids }));
const kinds = (P) => P.days.map((D) => D.kind + ':' + D.sids.join('+')).join(' ');
const START = '2026-11-30';   // lundi

t('lundi, semaine vierge : la semaine type, sans avertissement', () => {
  const P = W.plan({ date: '2026-12-07', entries: [], start: START });
  assert.strictEqual(kinds(P), 'plan:S3 plan:S1 plan:S4 plan:S2 plan:S5 bonus:B rest:');
  assert.ok(P.days.every((D) => !D.warn.length)); assert.strictEqual(P.count, 0);
});
t('jeudi, rien de signalé : lundi-mardi-mercredi comptés faits (auto), 3/5', () => {
  const P = W.plan({ date: '2026-12-10', entries: [], start: START });
  assert.strictEqual(kinds(P), 'done:S3 done:S1 done:S4 plan:S2 plan:S5 bonus:B rest:');
  assert.ok(P.days.slice(0, 3).every((D) => D.auto)); assert.strictEqual(P.count, 3); assert.deepStrictEqual(P.today.sids, ['S2']);
});
t('le lundi 30 novembre fait partie du programme : Jambes y apparaît', () => {
  const P = W.plan({ date: '2026-12-05', entries: [], start: START });
  assert.strictEqual(kinds(P), 'done:S3 done:S1 done:S4 done:S2 done:S5 bonus:B rest:'); assert.strictEqual(P.count, 5);
});
t('avant le début du programme : rien à faire ni à rattraper', () => {
  const P = W.plan({ date: '2026-12-11', entries: [], start: '2026-12-09' });
  assert.strictEqual(kinds(P), 'none: none: done:S4 done:S2 plan:S5 bonus:B rest:'); assert.strictEqual(P.need, 3); assert.strictEqual(P.todo.length, 0);
  const Q = W.plan({ date: '2026-12-11', week: '2026-11-30', entries: [], start: '2026-12-09' });
  assert.ok(Q.days.every((D) => D.kind === 'none'));
});
t('« pas fait » mercredi : le HIIT passe au samedi (rattrapage), la 6e séance saute', () => {
  const P = W.plan({ date: '2026-12-10', entries: [], ck: { '2026-12-09': { st: 'miss', sid: 'S4' } }, start: START });
  assert.strictEqual(kinds(P), 'done:S3 done:S1 miss:S4 plan:S2 plan:S5 catch:S4 rest:');
  assert.ok(P.days[5].late); assert.deepStrictEqual(P.todo, [{ sid: 'S4', i: 5 }]); assert.strictEqual(P.count, 2);
  assert.ok(P.days[5].warn.join().includes('deux jours de suite'));
});
t('deux « pas fait » : une séance le samedi, l’autre reste à caser, jamais le dimanche', () => {
  const P = W.plan({ date: '2026-12-10', entries: [], ck: { '2026-12-08': { st: 'miss', sid: 'S1' }, '2026-12-09': { st: 'miss', sid: 'S4' } }, start: START });
  assert.strictEqual(kinds(P), 'done:S3 miss:S1 miss:S4 plan:S2 plan:S5 catch:S1 rest:');
  assert.deepStrictEqual(P.todo, [{ sid: 'S1', i: 5 }, { sid: 'S4', i: null }]);
});
t('« pas aujourd’hui » : la séance du jour passe au samedi', () => {
  const P = W.plan({ date: '2026-12-08', entries: [], ck: { '2026-12-08': { st: 'miss', sid: 'S1' } }, start: START });
  assert.strictEqual(kinds(P), 'done:S3 miss:S1 plan:S4 plan:S2 plan:S5 catch:S1 rest:');
});
t('changer : pas envie de jambes lundi → Tirage aujourd’hui, Jambes prend le jeudi (échange)', () => {
  const P = W.plan({ date: '2026-12-07', entries: [], ck: { '2026-12-07': { st: 'swap', sid: 'S2' } }, start: START });
  assert.strictEqual(kinds(P), 'plan:S2 plan:S1 plan:S4 catch:S3 plan:S5 bonus:B rest:');
  assert.ok(P.days[0].swapped && !P.days[3].late); assert.ok(P.days[3].warn.join().includes('allégée'));
});
t('changer : repos aujourd’hui → la séance du jour passe au samedi', () => {
  const P = W.plan({ date: '2026-12-09', entries: [], ck: { '2026-12-09': { st: 'swap', sid: 'R' } }, start: START });
  assert.strictEqual(kinds(P), 'done:S3 done:S1 rest: plan:S2 plan:S5 catch:S4 rest:');
});
t('changer : 6e séance aujourd’hui → la séance du jour passe au samedi', () => {
  const P = W.plan({ date: '2026-12-09', entries: [], ck: { '2026-12-09': { st: 'swap', sid: 'B' } }, start: START });
  assert.strictEqual(kinds(P), 'done:S3 done:S1 bonus:B plan:S2 plan:S5 catch:S4 rest:');
});
t('un choix périmé (séance déjà faite) est ignoré', () => {
  const P = W.plan({ date: '2026-12-10', entries: E(['2026-12-07', 'S2']), ck: { '2026-12-10': { st: 'swap', sid: 'S2' } }, start: START });
  assert.strictEqual(kinds(P), 'done:S2 done:S1 done:S4 catch:S3 plan:S5 bonus:B rest:');
});
t('fill : jours passés figés une fois pour toutes, dimanche jamais rempli, samedi = 6e séance', () => {
  const F = W.fill({ date: '2026-12-14', entries: [], ck: {}, start: START });
  assert.deepStrictEqual(F.map((e) => e.date.slice(5) + ':' + e.sids.join()), ['11-30:S3', '12-01:S1', '12-02:S4', '12-03:S2', '12-04:S5', '12-05:B', '12-07:S3', '12-08:S1', '12-09:S4', '12-10:S2', '12-11:S5', '12-12:B']);
  assert.ok(F.every((e) => e.auto));
  assert.deepStrictEqual(W.fill({ date: '2026-12-14', entries: F, ck: {}, start: START }), []);
});
t('fill : une séance notée plus tard dans la semaine n’est jamais doublée', () => {
  const F = W.fill({ date: '2026-12-05', entries: E(['2026-12-04', 'S2']), ck: {}, start: START });
  assert.deepStrictEqual(F.map((e) => e.date.slice(8) + ':' + e.sids.join()), ['30:S3', '01:S1', '02:S4', '03:S5']);
});
t('fill : « pas fait » respecté, la séance est rattrapée le samedi suivant', () => {
  const F = W.fill({ date: '2026-12-07', entries: [], ck: { '2026-12-02': { st: 'miss', sid: 'S4' } }, start: START });
  assert.deepStrictEqual(F.map((e) => e.date.slice(8) + ':' + e.sids.join()), ['30:S3', '01:S1', '03:S2', '04:S5', '05:S4']);
});
t('stabilité : corriger un jour ne change aucun autre jour déjà passé', () => {
  const F = W.fill({ date: '2026-12-11', entries: [], ck: {}, start: '2026-12-07' });   // lun S3, mar S1, mer S4, jeu S2
  const ents = F.filter((e) => e.date !== '2026-12-09').concat(E(['2026-12-09', 'S2']));   // il corrige mercredi : c'était Tirage
  const P = W.plan({ date: '2026-12-11', entries: ents, ck: {}, start: '2026-12-07' });
  assert.strictEqual(kinds(P), 'done:S3 done:S1 done:S2 done:S2 plan:S5 catch:S4 rest:');
  assert.deepStrictEqual(W.fill({ date: '2026-12-11', entries: ents, ck: {}, start: '2026-12-07' }), []);
});
t('autre sport : le foot du vendredi compte comme HIIT, la sortie longue passe au samedi', () => {
  const ents = E(['2026-12-07', 'S3'], ['2026-12-08', 'S1'], ['2026-12-09', 'S4'], ['2026-12-10', 'S2']).concat([{ date: '2026-12-11', sids: ['S4'], alt: 'foot' }]);
  const P = W.plan({ date: '2026-12-12', entries: ents, ck: {}, start: START });
  assert.strictEqual(kinds(P), 'done:S3 done:S1 done:S4 done:S2 done:S4 catch:S5 rest:');
  assert.strictEqual(P.days[4].alt, 'foot'); assert.strictEqual(P.count, 4); assert.ok(!P.days[5].late);
});
t('semaine passée : affichée telle qu’elle a été vécue', () => {
  const P = W.plan({ date: '2026-12-16', week: '2026-12-07', entries: E(['2026-12-07', 'S3'], ['2026-12-08', 'S1'], ['2026-12-10', 'S2'], ['2026-12-11', 'S5'], ['2026-12-12', 'S4']), ck: { '2026-12-09': { st: 'miss', sid: 'S4' } }, start: START });
  assert.strictEqual(kinds(P), 'done:S3 done:S1 miss:S4 done:S2 done:S5 done:S4 rest:'); assert.strictEqual(P.count, 5); assert.strictEqual(P.today, null);
});
t('semaine à venir : la semaine type, un choix sur un jour futur est respecté', () => {
  const P = W.plan({ date: '2026-12-10', week: '2026-12-14', entries: [], ck: { '2026-12-15': { st: 'swap', sid: 'S5' } }, start: START });
  assert.strictEqual(kinds(P), 'plan:S1 plan:S5 plan:S2 plan:S4 catch:S3 bonus:B rest:');   // v8 : la semaine du 14/12 suit le modèle 3 haut / 2 bas
  assert.ok(P.days[1].warn.join().includes('haut collées') && P.days[4].warn.join().includes('jambes collées'));   // Haut C mardi collé au Haut A du lundi ; Bas A recasé le vendredi, collé au Bas B du jeudi
});
t('séance notée un dimanche : elle compte', () => {
  const P = W.plan({ date: '2026-12-14', week: '2026-12-07', entries: E(['2026-12-13', 'S4']), ck: { '2026-12-09': { st: 'miss', sid: 'S4' } }, start: START });
  assert.strictEqual(P.days[6].kind, 'done'); assert.strictEqual(P.count, 5);
});
t('options (jour à venir) : séances restantes, ce que le choix déplace, garde-fous', () => {
  const O = W.options({ date: '2026-12-07', entries: [], ck: {}, start: START });
  assert.deepStrictEqual(O.map((x) => x.sid), ['S1', 'S4', 'S2', 'S5', 'B', 'R']);
  const s2 = O.find((x) => x.sid === 'S2'); assert.deepStrictEqual(s2.moves, [{ sid: 'S3', to: '2026-12-10' }]); assert.ok(!s2.noBonus);
  const r = O.find((x) => x.sid === 'R'); assert.deepStrictEqual(r.moves, [{ sid: 'S3', to: '2026-12-12' }]); assert.ok(r.noBonus);
  assert.ok(!O.find((x) => x.sid === 'S5').warn.length);
  const O2 = W.options({ date: '2026-12-08', entries: E(['2026-12-07', 'S3']), ck: {}, start: START });
  const s5 = O2.find((x) => x.sid === 'S5'); assert.ok(s5.warn.join().includes('deux jours de suite')); assert.deepStrictEqual(s5.moves, [{ sid: 'S1', to: '2026-12-11' }]);
});
t('options (jour déjà fait ou passé) : toutes les séances, sans déplacement', () => {
  const O = W.options({ date: '2026-12-10', day: '2026-12-08', entries: [], ck: {}, start: START });
  assert.deepStrictEqual(O.map((x) => x.sid), ['S3', 'S4', 'S2', 'S5', 'B']); assert.ok(O.every((x) => !x.moves.length));
});
t('refaire exprès une séance déjà faite : elle vient en plus, rien ne bouge autour', () => {
  const ents = E(['2026-12-07', 'S3'], ['2026-12-08', 'S1'], ['2026-12-09', 'S4'], ['2026-12-10', 'S2'], ['2026-12-11', 'S5']);
  const O = W.options({ date: '2026-12-12', entries: ents, ck: {}, start: START });
  assert.deepStrictEqual(O.map((x) => x.sid + (x.again ? '+' : '')), ['R', 'S3+', 'S1+', 'S4+', 'S2+', 'S5+']);
  assert.ok(O.find((x) => x.sid === 'S2').noBonus);
  const P = W.plan({ date: '2026-12-12', entries: ents, ck: { '2026-12-12': { st: 'swap', sid: 'S2', again: true } }, start: START });
  assert.strictEqual(kinds(P), 'done:S3 done:S1 done:S4 done:S2 done:S5 bonus:S2 rest:'); assert.ok(P.days[5].again); assert.strictEqual(P.count, 5);
  assert.deepStrictEqual(W.fill({ date: '2026-12-13', from: '2026-12-12', entries: ents, ck: { '2026-12-12': { st: 'swap', sid: 'S2', again: true } }, start: START }).map((e) => e.sids.join()), ['S2']);
});
t('ce qu’il a dit passe avant une séance devinée (deux appareils) : séance notée, « pas fait », jour déjà corrigé', () => {
  const ents = [{ date: '2026-12-07', sids: ['S3'], auto: true }, { date: '2026-12-08', sids: ['S1'], auto: true }, { date: '2026-12-08', sids: ['S2'] }, { date: '2026-12-09', sids: ['S4'], auto: true }];
  const P = W.plan({ date: '2026-12-10', entries: ents, ck: { '2026-12-07': { st: 'miss', sid: 'S3' } }, start: START });
  assert.strictEqual(kinds(P), 'miss:S3 done:S2 done:S4 catch:S3 plan:S5 catch:S1 rest:'); assert.ok(!P.days[1].auto);
  const F = W.fill({ date: '2026-12-10', entries: [], ck: {}, start: '2026-12-07', skip: { '2026-12-08': 1 } });
  assert.deepStrictEqual(F.map((e) => e.date.slice(8) + ':' + e.sids.join()), ['07:S3', '09:S4']);
  assert.strictEqual(kinds(W.plan({ date: '2026-12-10', entries: [], ck: {}, start: '2026-12-07', skip: { '2026-12-08': 1 } })), 'done:S3 rest: done:S4 plan:S2 plan:S5 catch:S1 rest:');
});
t('garde-fous des semaines d’avant le 14/12 : jambes collées à une course, deux courses d’affilée', () => {
  assert.ok(W.guards([[], ['S4'], [], [], [], [], []], 0, ['S3'], W.TPL7).length === 1);
  assert.ok(W.guards([[], ['S4'], [], [], [], [], []], 2, ['S5'], W.TPL7)[0].includes('deux jours de suite'));
  assert.deepStrictEqual(W.guards([['S3'], [], [], [], [], [], []], 2, ['S1'], W.TPL7), []);
});
/* ---------- v8 (14/12/2026) : 3 séances du haut, 2 de jambes, samedi au choix ---------- */
t('v8 : la semaine du 14 décembre suit le modèle 3 haut / 2 bas, sans avertissement', () => {
  const P = W.plan({ date: '2026-12-14', entries: [], ck: {}, start: START });
  assert.strictEqual(kinds(P), 'plan:S1 plan:S3 plan:S2 plan:S4 plan:S5 bonus:B rest:');
  assert.ok(P.days.every((D) => !D.warn.length)); assert.deepStrictEqual(W.tplOf('2026-12-14'), W.TPL); assert.deepStrictEqual(W.tplOf('2026-12-07'), W.TPL7);
});
t('v8 : la semaine d’avant reste lue avec son ancien modèle (rien ne bouge dans l’historique)', () => {
  const ents = E(['2026-12-07', 'S3'], ['2026-12-08', 'S1'], ['2026-12-09', 'S4'], ['2026-12-10', 'S2'], ['2026-12-11', 'S5']);
  const P = W.plan({ date: '2026-12-14', week: '2026-12-07', entries: ents, ck: {}, start: START });
  assert.strictEqual(kinds(P), 'done:S3 done:S1 done:S4 done:S2 done:S5 done:B rest:');
  const F = W.fill({ date: '2026-12-14', entries: [], ck: {}, start: '2026-12-07' });
  assert.deepStrictEqual(F.map((e) => e.date.slice(8) + ':' + e.sids.join()), ['07:S3', '08:S1', '09:S4', '10:S2', '11:S5', '12:B']);
});
t('v8 : jeudi rien de signalé : lun Haut A, mar Bas A, mer Haut B comptés faits', () => {
  const F = W.fill({ date: '2026-12-17', entries: [], ck: {}, start: '2026-12-14' });
  assert.deepStrictEqual(F.map((e) => e.date.slice(8) + ':' + e.sids.join()), ['14:S1', '15:S3', '16:S2']);
});
t('v8 : lundi raté → le Haut A revient samedi, et le haut reste 3 fois dans la semaine', () => {
  const P = W.plan({ date: '2026-12-15', entries: [], ck: { '2026-12-14': { st: 'miss', sid: 'S1' } }, start: START });
  assert.strictEqual(kinds(P), 'miss:S1 plan:S3 plan:S2 plan:S4 plan:S5 catch:S1 rest:'); assert.ok(P.days[5].late);
});
t('v8 : garde-fous : deux séances de jambes collées, jambes collées à la course du samedi', () => {
  assert.ok(W.guards([[], [], [], ['S4'], [], [], []], 4, ['S3'])[0].includes('jambes collées'));
  assert.ok(W.guards([[], [], [], [], [], ['B'], []], 4, ['S4'])[0].includes('course'));
  assert.deepStrictEqual(W.guards([['S1'], ['S3'], ['S2'], ['S4'], [], [], []], 4, ['S5']), []);
});
t('bilan d’une semaine', () => {
  const S = W.summary(E(['2026-12-07', 'S3'], ['2026-12-08', 'S1'], ['2026-12-12', 'B']), '2026-12-07');
  assert.strictEqual(S.count, 2); assert.deepStrictEqual(S.missed, ['S2', 'S4', 'S5']); assert.ok(S.bonus);
});
/* Simulation : 300 « vies » de 6 semaines avec des actions au hasard (fait, pas fait, changer, autre sport, corriger hier).
   À chaque jour : aucune erreur, le dimanche n'est jamais planifié, une séance à faire n'apparaît qu'une fois,
   et surtout l'historique ne bouge jamais tout seul (seul le jour qu'il corrige change). */
t('simulation : 300 × 6 semaines d’actions au hasard, historique stable', () => {
  let seed = 12345; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }; const pick = (a) => a[Math.floor(rnd() * a.length)];
  let changes = 0;
  for (let life = 0; life < 300; life++) {
    const start = W.add('2026-11-30', Math.floor(rnd() * 7)); let ents = []; const ck = {}; let shown = {};
    for (let k = 0; k < 42; k++) {
      const today = W.add(start, k); const o = () => ({ date: today, entries: ents, ck, start });
      const past = () => { const out = {}; for (let m = W.monday(start); m <= today; m = W.add(m, 7)) W.plan(Object.assign(o(), { week: m })).days.forEach((D) => { if (D.date < today) out[D.date] = D.kind + ':' + D.sids.join('+') + (D.alt ? '/' + D.alt : ''); }); return out; };
      ents = ents.concat(W.fill(o()));   // l'appli fige les jours passés à l'ouverture
      const before = past();
      for (const d of Object.keys(shown)) assert.strictEqual(before[d], shown[d], 'jour passé modifié pendant la nuit : ' + d + ' (vie ' + life + ', jour ' + k + ')');
      let P = W.plan(o()); const touched = {}; const act = rnd(); const T = P.today;
      if (act < 0.12 && ['plan', 'catch', 'bonus'].includes(T.kind)) { ck[today] = { st: 'miss', sid: T.sids[0] }; }
      else if (act < 0.3) { const O = W.options(o()); if (O.length && T.kind !== 'done') { const x = pick(O); ck[today] = x.again ? { st: 'swap', sid: x.sid, again: true } : { st: 'swap', sid: x.sid }; } }
      else if (act < 0.4 && k > 0) {   // il corrige hier
        const y = W.add(today, -1); const Y = W.plan(Object.assign(o(), { week: W.monday(y) })).days[W.diff(W.monday(y), y)];
        if (Y.kind !== 'none') { touched[y] = 1; changes++; ents = ents.filter((e) => e.date !== y); if (rnd() < 0.5) { ck[y] = { st: 'miss', sid: Y.sids[0] || '' }; } else { delete ck[y]; ents.push({ date: y, sids: [pick(['S1', 'S2', 'S3', 'S4', 'S5', 'B'])], alt: rnd() < 0.3 ? 'foot' : '' }); } }
      } else if (act < 0.75 && ['plan', 'catch', 'bonus'].includes(T.kind)) { ents.push({ date: today, sids: T.sids.slice() }); if (ck[today] && ck[today].st === 'miss') delete ck[today]; }
      ents = ents.concat(W.fill(o())); P = W.plan(o()); const after = past();
      for (const d of Object.keys(after)) if (!touched[d]) assert.strictEqual(after[d], before[d], 'une action d’aujourd’hui a modifié un autre jour passé : ' + d + ' (vie ' + life + ', jour ' + k + ')');
      shown = after;
      assert.ok(['rest', 'done', 'none'].includes(P.days[6].kind) || (ck[P.days[6].date] && ck[P.days[6].date].st), 'dimanche planifié tout seul (vie ' + life + ')');
      const open = [].concat(...P.days.filter((D) => (D.kind === 'plan' || D.kind === 'catch')).map((D) => D.sids)); assert.strictEqual(new Set(open).size, open.length, 'séance prévue deux fois');
      assert.ok(open.every((x) => !P.done.includes(x)), 'séance déjà faite encore prévue'); assert.ok(P.count >= 0 && P.count <= 5);
      assert.ok(P.todo.every((x) => x.i === null || x.i >= P.ti), 'rattrapage placé dans le passé');
    }
  }
  assert.ok(changes > 500);
});
/* ----- v7 : deux séances le même jour ----- */
const X = (date, ...sids) => ({ date, sids, extra: true });
t('v7 · séance en plus aujourd’hui : elle compte, la séance du jour reste prévue, son jour d’origine se libère', () => {
  const P = W.plan({ date: '2026-12-08', entries: [X('2026-12-08', 'S2')], start: START });
  assert.strictEqual(kinds(P), 'done:S3 plan:S1 plan:S4 rest: plan:S5 bonus:B rest:');
  assert.deepStrictEqual(P.today.extra, ['S2']); assert.strictEqual(P.today.kind, 'plan'); assert.strictEqual(P.count, 2);
  assert.deepStrictEqual(P.layout[1], ['S1', 'S2']);
});
t('v7 · le lendemain : la séance du jour est comptée faite, la séance en plus est toujours là', () => {
  const P = W.plan({ date: '2026-12-09', entries: [X('2026-12-08', 'S2')], start: START });
  assert.strictEqual(kinds(P), 'done:S3 done:S1 plan:S4 rest: plan:S5 bonus:B rest:');
  assert.ok(P.days[1].auto); assert.deepStrictEqual(P.days[1].extra, ['S2']); assert.strictEqual(P.count, 3);
  const F = W.fill({ date: '2026-12-09', entries: [X('2026-12-08', 'S2')], ck: {}, start: '2026-12-07' });
  assert.deepStrictEqual(F.map((e) => e.date.slice(8) + ':' + e.sids.join()), ['07:S3', '08:S1']);
});
t('v7 · « pas fait » ne retire que la séance du jour ; la même séance notée deux fois ne compte qu’une fois', () => {
  const P = W.plan({ date: '2026-12-09', entries: [X('2026-12-08', 'S2')], ck: { '2026-12-08': { st: 'miss', sid: 'S1' } }, start: START });
  assert.strictEqual(kinds(P), 'done:S3 miss:S1 plan:S4 catch:S1 plan:S5 bonus:B rest:'); assert.deepStrictEqual(P.days[1].extra, ['S2']);
  const Q = W.plan({ date: '2026-12-09', entries: [{ date: '2026-12-08', sids: ['S1'] }, X('2026-12-08', 'S1')], start: START });
  assert.deepStrictEqual(Q.days[1].extra, []); assert.strictEqual(Q.count, 2);
});
t('v7 · un dimanche avec une séance en plus reste un repos, et les 5 séances + la 6e le même jour qu’une autre', () => {
  const P = W.plan({ date: '2026-12-14', week: '2026-12-07', entries: [X('2026-12-13', 'S4')], start: START });
  assert.strictEqual(P.days[6].kind, 'rest'); assert.deepStrictEqual(P.days[6].extra, ['S4']); assert.strictEqual(P.count, 5);
  const Q = W.plan({ date: '2026-12-12', entries: [{ date: '2026-12-12', sids: ['B'] }, X('2026-12-12', 'S5')], start: START });
  assert.strictEqual(Q.today.kind, 'done'); assert.ok(Q.bonusDone); assert.deepStrictEqual(Q.today.extra, ['S5']);
});
console.log('\n' + n + ' tests OK');
