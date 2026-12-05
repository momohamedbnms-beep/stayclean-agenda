/* Tests du moteur de la semaine v4.1 (sport/semaine.js) : node tests/sport/test_semaine.js
   Semaine type : lun S3 · mar S1 · mer S4 · jeu S2 · ven S5 · sam Bonus · dim Repos */
'use strict';
const assert = require('assert');
const W = require('../../sport/semaine.js');
let n = 0;
function t(name, fn) { fn(); n++; console.log('OK  ' + name); }
const E = (...a) => a.map(([date, ...sids]) => ({ date, sids }));
const kinds = (P) => P.days.map((D) => D.kind + ':' + D.sids.join('+')).join(' ');

t('lundi, semaine vierge : semaine type sans avertissement', () => {
  const P = W.plan({ date: '2026-12-07', entries: [] });
  assert.strictEqual(kinds(P), 'plan:S3 plan:S1 plan:S4 plan:S2 plan:S5 bonus:B recup:R');
  assert.ok(P.days.every((D) => !D.warn.length));
});
t('jeudi, lundi-mardi-mercredi faits : 3/5, aujourd’hui S2', () => {
  const P = W.plan({ date: '2026-12-10', entries: E(['2026-12-07', 'S3'], ['2026-12-08', 'S1'], ['2026-12-09', 'S4']) });
  assert.strictEqual(P.count, 3); assert.deepStrictEqual(P.today.sids, ['S2']);
});
t('mercredi non renseigné : S4 rattrapée dimanche (pas collée à la sortie longue du vendredi)', () => {
  const P = W.plan({ date: '2026-12-10', entries: E(['2026-12-07', 'S3'], ['2026-12-08', 'S1']) });
  assert.strictEqual(kinds(P), 'done:S3 done:S1 unknown:S4 plan:S2 plan:S5 bonus:B catch:S4');
});
t('« pas fait » : la séance passe en à rattraper', () => {
  const P = W.plan({ date: '2026-12-08', entries: E(['2026-12-07', 'S3']), ck: { '2026-12-08': { st: 'miss', sid: 'S1' } } });
  assert.strictEqual(P.today.kind, 'miss'); assert.ok(P.todo.some((x) => x.sid === 'S1' && x.i != null));
});
t('« changer » : S2 aujourd’hui (mardi) à la place de S1, S1 replacée', () => {
  const P = W.plan({ date: '2026-12-08', entries: E(['2026-12-07', 'S3']), ck: { '2026-12-08': { st: 'swap', sid: 'S2' } } });
  assert.deepStrictEqual(P.today.sids, ['S2']); assert.ok(P.todo.some((x) => x.sid === 'S1' && x.i != null));
});
t('samedi, deux séances en retard : rattrapages proposés samedi et dimanche, pas de fusion', () => {
  const P = W.plan({ date: '2026-12-12', entries: E(['2026-12-07', 'S3'], ['2026-12-08', 'S1'], ['2026-12-11', 'S5']) });
  assert.deepStrictEqual(P.today.sids, ['S2']); assert.deepStrictEqual(P.days[6].sids, ['S4']);
  assert.ok(!P.days.some((D) => D.kind === 'fusion'));
});
t('dimanche, rien de fait : un seul rattrapage proposé, le reste dans « reste à faire »', () => {
  const P = W.plan({ date: '2026-12-13', entries: [] });
  assert.strictEqual(P.today.kind, 'catch'); assert.strictEqual(P.todo.filter((x) => x.i == null).length, 4);
  assert.ok(P.days.slice(0, 6).every((D) => D.kind === 'unknown' || D.kind === 'rest'), 'jours passés non notés = à renseigner');
});
t('semaine passée : jours non notés « à renseigner », jours notés gardés', () => {
  const P = W.plan({ date: '2026-12-16', week: '2026-12-07', entries: E(['2026-12-07', 'S3']), ck: { '2026-12-08': { st: 'miss' } } });
  assert.strictEqual(P.days[0].kind, 'done'); assert.strictEqual(P.days[1].kind, 'miss'); assert.strictEqual(P.days[2].kind, 'unknown'); assert.strictEqual(P.today, null);
});
t('semaine future : tout est prévu selon la semaine type', () => {
  const P = W.plan({ date: '2026-12-05', week: '2026-12-14', entries: [] });
  assert.strictEqual(P.days.map((D) => D.kind).join(), 'plan,plan,plan,plan,plan,bonus,recup');
});
t('séance changée un jour passé (hier) : le jour garde la séance choisie', () => {
  const P = W.plan({ date: '2026-12-05', entries: E(['2026-12-04', 'S2']), ck: { '2026-12-04': { st: 'swap', sid: 'S2' } } });
  assert.strictEqual(P.days[4].kind, 'done'); assert.deepStrictEqual(P.days[4].sids, ['S2']);
});
t('bonus fait : ne compte pas dans les 5', () => {
  const P = W.plan({ date: '2026-12-12', entries: E(['2026-12-07', 'S3'], ['2026-12-12', 'B']) });
  assert.strictEqual(P.count, 1); assert.ok(P.bonusDone);
});
t('garde-fou : jambes collées à la course → frein de fatigue', () => {
  assert.ok(W.guards([[], [], [], [], ['S3'], ['S5'], []], 4, ['S3']).some((w) => /frein de fatigue/.test(w)));
  assert.ok(W.guards([[], ['S4'], ['S3'], [], [], [], []], 2, ['S3']).some((w) => /frein de fatigue/.test(w)));
});
t('garde-fou : deux séances de course deux jours de suite', () => {
  assert.ok(W.guards([[], [], [], ['S4'], ['S5'], [], []], 4, ['S5']).some((w) => /Même groupe/.test(w)));
});
t('changer : avertissement pour S5 le lendemain des jambes, bonus proposé', () => {
  const o = W.options({ date: '2026-12-08', entries: E(['2026-12-07', 'S3']) });
  assert.ok(o.find((x) => x.sid === 'S5').warn.length); assert.ok(!o.find((x) => x.sid === 'S2').warn.length);
  assert.ok(o.some((x) => x.sid === 'B'));
});
t('bilan d’une semaine passée', () => {
  const r = W.summary(E(['2026-11-30', 'S3'], ['2026-12-02', 'S1'], ['2026-12-05', 'B']), '2026-11-30');
  assert.strictEqual(r.count, 2); assert.deepStrictEqual(r.missed, ['S1', 'S2', 'S4', 'S5'].filter((x) => x !== 'S1')); assert.ok(r.bonus);
});
console.log('\n' + n + ' tests OK');
