/* Tests de la logique de planning (sport/planning.js). Lancer : node tests/sport/test_planning.js */
const assert = require('assert');
const P = require('../../sport/planning.js');

const SESS = [
  { id: 'J1', zones: ['haut', 'dos', 'epaules', 'bras'], heavy: true },
  { id: 'J2', zones: ['cardio', 'bas'] },
  { id: 'J3', zones: ['bas'], heavy: true },
  { id: 'J4', zones: ['cardio'] },
  { id: 'J5', zones: ['haut', 'bas', 'bras'] },
  { id: 'J6', zones: ['cardio'] },
];
const ORDER = SESS.map((s) => s.id);
const done = (...ids) => new Set(ids);
const log = (...pairs) => pairs.map(([sid, date]) => ({ sid, date, done: true }));
const sug = (o) => P.suggest(Object.assign({ order: ORDER, sessions: SESS, done: done(), log: [], sore: {}, date: '2026-12-02', refused: [], tired: false }, o));
let n = 0; const t = (name, fn) => { fn(); n++; console.log('OK   ' + name); };

t('départ : la première séance de la file', () => assert.strictEqual(sug({}).next, 'J1'));

t('file : après J1 faite hier, J2 est la suivante', () => {
  const r = sug({ done: done('J1'), log: log(['J1', '2026-12-01']) });
  assert.strictEqual(r.next, 'J2');
});

t('saut de jour : rien ne se décale, la séance non faite reste en tête', () => {
  // J1 faite le 28, rien le 29, 30, 1er : le 2 on reprend à J2, pas de rattrapage forcé
  const r = sug({ done: done('J1'), log: log(['J1', '2026-11-28']) });
  assert.strictEqual(r.next, 'J2'); assert.deepStrictEqual(r.left, ['J2', 'J3', 'J4', 'J5', 'J6']);
});

t('remplacement : jambes (J3) remplacées par natation (J4), J3 reste dans la file et n\'est pas perdue', () => {
  const r = sug({ done: done('J1', 'J2', 'J4'), log: log(['J1', '2026-11-29'], ['J2', '2026-11-30'], ['J4', '2026-12-01']) });
  assert.ok(r.left.includes('J3')); assert.ok(r.left.includes('J5'));
});

t('récupération : jamais le même groupe à moins de 48 h (J2 faite hier bloque J3 « bas »)', () => {
  const r = sug({ done: done('J1', 'J2'), log: log(['J1', '2026-11-30'], ['J2', '2026-12-01']) });
  assert.strictEqual(r.info.J3.type, 'recup'); assert.strictEqual(r.next, 'J4'); // J3 bloquée, la natation passe devant
  assert.strictEqual(r.left[0], 'J3');                                           // mais J3 reste en tête de file
});

t('récupération : 48 h écoulées, la séance bloquée revient en tête', () => {
  const r = sug({ done: done('J1', 'J2', 'J4'), log: log(['J1', '2026-11-30'], ['J2', '2026-11-30'], ['J4', '2026-12-01']) });
  assert.strictEqual(r.next, 'J3');
});

t('séance lourde : 72 h (J3 lourde faite il y a 2 jours bloque encore J5)', () => {
  const r = sug({ done: done('J1', 'J2', 'J3'), log: log(['J1', '2026-11-27'], ['J2', '2026-11-29'], ['J3', '2026-11-30']) });
  assert.strictEqual(r.info.J5.type, 'recup'); assert.strictEqual(r.info.J5.until, '2026-12-03');
  const r2 = sug({ done: done('J1', 'J2', 'J3'), date: '2026-12-03', log: log(['J1', '2026-11-27'], ['J2', '2026-11-29'], ['J3', '2026-11-30']) });
  assert.strictEqual(r2.info.J5, undefined);
});

t('courbatures « bas du corps » : jambes et séances avec jambes bloquées 48 h, natation proposée', () => {
  const r = sug({ done: done('J1'), log: log(['J1', '2026-11-30']), sore: { bas: '2026-12-02' } });
  assert.strictEqual(r.info.J2.type, 'sore'); assert.strictEqual(r.info.J3.type, 'sore'); assert.strictEqual(r.info.J5.type, 'sore');
  assert.strictEqual(r.next, 'J4');
});

t('courbatures : levées après 48 h', () => {
  const r = sug({ done: done('J1'), log: log(['J1', '2026-11-25']), sore: { bas: '2026-11-30' } });
  assert.strictEqual(r.next, 'J2');
});

t('courbatures partout sauf cardio : il reste du cardio', () => {
  const r = sug({ sore: { haut: '2026-12-02', bas: '2026-12-02', dos: '2026-12-02', bras: '2026-12-02', epaules: '2026-12-02' } });
  assert.strictEqual(r.next, 'J4');
});

t('courbatures « cardio » + tout le reste : repos', () => {
  const sore = {}; P.ZONES.forEach((z) => { sore[z] = '2026-12-02'; });
  const r = sug({ sore });
  assert.strictEqual(r.next, null); assert.strictEqual(r.rest, true);
});

t('refus sans justification : la séance passe derrière aujourd\'hui, reste dans la file', () => {
  const r = sug({ refused: ['J1'] });
  assert.strictEqual(r.next, 'J2'); assert.strictEqual(r.left[0], 'J1'); assert.strictEqual(r.info.J1.type, 'refused');
});

t('fatigué : seulement du cardio proposé', () => {
  const r = sug({ tired: true });
  assert.strictEqual(r.next, 'J4'); assert.strictEqual(r.info.J1.type, 'tired');
});

t('une séance faite il y a plus de 3 jours ne bloque plus rien', () => {
  const b = P.blockedZones(SESS, log(['J1', '2026-11-28']), {}, '2026-12-02');
  assert.deepStrictEqual(b, {});
});

t('double progression : toutes les séries au haut de la fourchette => la charge monte', () => {
  const ex = { sets: 3, lo: 8, hi: 12, step: 2.5 };
  assert.strictEqual(P.nextLoad(ex, { kg: 20, reps: [12, 12, 12] }).kg, 22.5);
  assert.strictEqual(P.nextLoad(ex, { kg: 20, reps: [12, 12, 10] }).kg, 20);
  assert.strictEqual(P.nextLoad(ex, { kg: 20, reps: [12, 12] }).kg, 20);
  assert.strictEqual(P.nextLoad(ex, null).kg, null);
});

t('rattrapage : rien si tu t\'es entraîné hier ou aujourd\'hui', () => {
  assert.deepStrictEqual(P.catchUp('2026-12-01', '2026-12-02'), { missed: 0, sets: 0, pct: 0, soft: false });
  assert.strictEqual(P.catchUp('2026-12-02', '2026-12-02').sets, 0);
});
t('rattrapage : 1 jour sauté = +1 série, 3 jours = +2 séries, durée de course +10 % par jour (max +20 %)', () => {
  const a = P.catchUp('2026-11-30', '2026-12-02'); assert.strictEqual(a.missed, 1); assert.strictEqual(a.sets, 1); assert.strictEqual(a.pct, 0.1);
  const b = P.catchUp('2026-11-26', '2026-12-02'); assert.strictEqual(b.missed, 3); assert.strictEqual(b.sets, 2); assert.strictEqual(b.pct, 0.2);
  assert.strictEqual(P.catchUp('2026-11-25', '2026-12-02').pct, 0.2);
});
t('rattrapage : plus de 7 jours sans séance = reprise douce (−1 série), jamais de surcharge', () => {
  const r = P.catchUp('2026-11-20', '2026-12-02'); assert.strictEqual(r.soft, true); assert.strictEqual(r.sets, -1);
});
t('palier atteint (poids du corps) : toutes les séries au haut de la fourchette', () => {
  const ex = { sets: 5, hi: 6 };
  assert.strictEqual(P.isFull(ex, { reps: [6, 6, 6, 6, 6] }), true);
  assert.strictEqual(P.isFull(ex, { reps: [6, 6, 6, 6, 5] }), false);
  assert.strictEqual(P.isFull(ex, null), false);
});


const ORD = ['J5', 'J1', 'J2', 'J3', 'J6', 'J4'];
const wk = (date, entries, skipped) => P.week({ date, ord: ORD, target: 5, log: entries.map(([sid, d]) => ({ sid, date: d, done: true })), skipped: skipped || {} });
t('rattrapage : le repos du week-end ne compte pas comme jours sautés (vendredi → lundi)', () => {
  const r = P.catchUp('2026-11-27', '2026-11-30'); assert.strictEqual(r.missed, 0); assert.strictEqual(r.sets, 0);
});
t('semaine : lundi, rien de fait, 5 séances du lundi au vendredi, week-end au repos', () => {
  const w = wk('2026-11-30', []);
  assert.strictEqual(w.need, 5); assert.deepStrictEqual(w.sched.map((x) => x.date), ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']);
  assert.strictEqual(w.weekendNeeded, false); assert.strictEqual(w.todayIn, true);
  assert.deepStrictEqual(w.sched.map((x) => x.sid), ['J5', 'J1', 'J2', 'J3', 'J6']);
});
t('semaine : mercredi sauté, la séance manquante est reportée au samedi', () => {
  const w = wk('2026-12-02', [['J5', '2026-11-30'], ['J1', '2026-12-01']], { '2026-12-02': true });
  assert.strictEqual(w.need, 3); assert.deepStrictEqual(w.sched.map((x) => x.date), ['2026-12-03', '2026-12-04', '2026-12-05']);
  assert.strictEqual(w.weekendNeeded, true); assert.strictEqual(w.todayIn, false); assert.strictEqual(w.skipToday, true);
  assert.deepStrictEqual(w.sched.map((x) => x.sid), ['J2', 'J3', 'J6']);
});
t('semaine : 5 séances faites avant samedi, le week-end reste libre (le bonus est facultatif)', () => {
  const w = wk('2026-12-05', [['J5', '2026-11-30'], ['J1', '2026-12-01'], ['J2', '2026-12-02'], ['J3', '2026-12-03'], ['J6', '2026-12-04']]);
  assert.strictEqual(w.need, 0); assert.strictEqual(w.sched.length, 0); assert.strictEqual(w.todayIn, false);
  assert.deepStrictEqual(w.left, ['J4']);
});
t('semaine : samedi avec une séance manquante, elle est à faire samedi', () => {
  const w = wk('2026-12-05', [['J5', '2026-11-30'], ['J1', '2026-12-01'], ['J2', '2026-12-02'], ['J3', '2026-12-03']]);
  assert.strictEqual(w.need, 1); assert.strictEqual(w.todayIn, true); assert.strictEqual(w.sched[0].sid, 'J6');
});
t('semaine : dimanche, il manque 3 séances mais un seul jour : le manque est signalé', () => {
  const w = wk('2026-12-06', [['J5', '2026-11-30'], ['J1', '2026-12-01']]);
  assert.strictEqual(w.need, 3); assert.strictEqual(w.sched.length, 1); assert.strictEqual(w.shortfall, 2);
});
t('semaine : les séances de la semaine précédente ne comptent pas', () => {
  const w = wk('2026-11-30', [['J5', '2026-11-27'], ['J1', '2026-11-29']]);
  assert.strictEqual(w.done, 0); assert.strictEqual(w.need, 5);
});
t('semaine : une séance déjà faite aujourd\'hui n\'occupe plus le jour', () => {
  const w = wk('2026-12-01', [['J5', '2026-11-30'], ['J1', '2026-12-01']]);
  assert.strictEqual(w.doneToday, true); assert.strictEqual(w.todayIn, false); assert.deepStrictEqual(w.sched.map((x) => x.date), ['2026-12-02', '2026-12-03', '2026-12-04']);
});
t('semaine : en avance (5 faites en 4 jours), plus rien à planifier', () => {
  const w = wk('2026-12-03', [['J5', '2026-11-30'], ['J1', '2026-12-01'], ['J2', '2026-12-01'], ['J3', '2026-12-02'], ['J6', '2026-12-03']]);
  assert.strictEqual(w.need, 0); assert.strictEqual(w.sched.length, 0);
});

console.log('\n' + n + ' tests OK');
