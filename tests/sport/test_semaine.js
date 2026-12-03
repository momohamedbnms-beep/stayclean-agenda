/* Tests du moteur de la semaine (sport/semaine.js) : node tests/sport/test_semaine.js */
'use strict';
const assert = require('assert');
const W = require('../../sport/semaine.js');
let n = 0;
function t(name, fn) { fn(); n++; console.log('OK  ' + name); }
const E = (...a) => a.map(([date, ...sids]) => ({ date, sids }));
const kinds = (P) => P.days.map((D) => D.kind + ':' + D.sids.join('+')).join(' ');

t('lundi, semaine vierge : semaine type (S1 S2 S3 S4 bonus S5 récup)', () => {
  const P = W.plan({ date: '2026-11-30', entries: [] });
  assert.strictEqual(kinds(P), 'plan:S1 plan:S2 plan:S3 plan:S4 bonus:B plan:S5 recup:R');
  assert.strictEqual(P.count, 0); assert.strictEqual(P.today.sids[0], 'S1');
  assert.ok(P.days.every((D) => !D.warn.length), 'aucun avertissement sur la semaine type');
});
t('mercredi, lundi et mardi faits : 2/5, aujourd’hui S3', () => {
  const P = W.plan({ date: '2026-12-02', entries: E(['2026-11-30', 'S1'], ['2026-12-01', 'S2']) });
  assert.strictEqual(P.count, 2); assert.strictEqual(P.today.kind, 'plan'); assert.deepStrictEqual(P.today.sids, ['S3']);
});
t('jeudi, mercredi non fait : S4 aujourd’hui, S3 rattrapée dimanche (jamais la veille de S5)', () => {
  const P = W.plan({ date: '2026-12-03', entries: E(['2026-11-30', 'S1'], ['2026-12-01', 'S2']) });
  assert.strictEqual(kinds(P), 'done:S1 done:S2 unknown:S3 plan:S4 bonus:B plan:S5 catch:S3');
  assert.deepStrictEqual(P.todo, [{ sid: 'S3', i: 6, fused: false }]);
});
t('« pas fait » aujourd’hui : la séance passe en à rattraper', () => {
  const P = W.plan({ date: '2026-12-03', entries: E(['2026-11-30', 'S1'], ['2026-12-01', 'S2'], ['2026-12-02', 'S3']), ck: { '2026-12-03': { st: 'miss', sid: 'S4' } } });
  assert.strictEqual(P.today.kind, 'miss'); assert.deepStrictEqual(P.todo.map((x) => x.sid + '@' + x.i), ['S4@4']);
  assert.strictEqual(P.days[4].kind, 'catch');
});
t('« changer » : S4 aujourd’hui à la place de S3, S3 reste à rattraper', () => {
  const P = W.plan({ date: '2026-12-02', entries: E(['2026-11-30', 'S1'], ['2026-12-01', 'S2']), ck: { '2026-12-02': { st: 'swap', sid: 'S4' } } });
  assert.deepStrictEqual(P.today.sids, ['S4']); assert.ok(P.today.swapped);
  assert.ok(P.todo.some((x) => x.sid === 'S3' && x.i != null), 'S3 replacée dans la semaine');
  assert.notStrictEqual(P.days[4].sids[0], 'S3', 'pas S3 la veille de S5');
});
t('fusion : samedi, 2 séances en retard et un seul jour libre → version courte dimanche', () => {
  const P = W.plan({ date: '2026-12-05', entries: E(['2026-11-30', 'S1'], ['2026-12-01', 'S2']) });
  assert.deepStrictEqual(P.today.sids, ['S5']); assert.strictEqual(P.days[6].kind, 'fusion'); assert.deepStrictEqual(P.days[6].sids, ['S3', 'S4']);
});
t('fusion limitée à 2 séances : le reste est compté manqué', () => {
  const P = W.plan({ date: '2026-12-06', entries: [] });
  assert.strictEqual(P.today.kind, 'fusion'); assert.strictEqual(P.today.sids.length, 2);
  assert.strictEqual(P.todo.filter((x) => x.i == null).length, 3);
});
t('bonus fait : ne compte pas dans les 5', () => {
  const P = W.plan({ date: '2026-12-04', entries: E(['2026-11-30', 'S1'], ['2026-12-04', 'B']) });
  assert.strictEqual(P.count, 1); assert.ok(P.bonusDone);
});
t('séance faite en avance : son jour se libère', () => {
  const P = W.plan({ date: '2026-12-01', entries: E(['2026-11-30', 'S1', 'S3']) });
  assert.strictEqual(P.days[2].kind === 'plan', false); assert.strictEqual(P.count, 2);
});
t('garde-fou : S3 la veille de S5 signalé', () => {
  const lay = [[], [], [], [], ['S3'], ['S5'], []];
  assert.ok(W.guards(lay, 4, ['S3']).some((w) => /veille de la sortie longue/.test(w)));
});
t('garde-fou : même groupe deux jours de suite (course)', () => {
  const lay = [[], ['S2'], ['S5'], [], [], [], []];
  assert.ok(W.guards(lay, 2, ['S5']).some((w) => /Même groupe/.test(w)));
});
t('garde-fou : 4 jours d’affilée hors semaine type → avertissement', () => {
  const lay = [['S1'], ['S2'], ['S3'], ['S4'], ['S5'], [], []];
  assert.ok(W.guards(lay, 4, ['S5']).some((w) => /d’affilée/.test(w)));
  assert.ok(!W.guards(lay, 3, ['S4']).some((w) => /d’affilée/.test(w)), 'semaine type : pas d’alerte');
});
t('changer : options avec avertissements et meilleur jour proposé', () => {
  const o = W.options({ date: '2026-12-02', entries: E(['2026-11-30', 'S1'], ['2026-12-01', 'S2']) });
  const s5 = o.find((x) => x.sid === 'S5'); assert.ok(s5.warn.length, 'S5 après S2 : même groupe');
  assert.ok(!o.find((x) => x.sid === 'S4').warn.length);
  assert.ok(o.some((x) => x.sid === 'P') && o.some((x) => x.sid === 'B'));
});
t('bilan d’une semaine passée : X/5 et séances manquées', () => {
  const r = W.summary(E(['2026-11-23', 'S1'], ['2026-11-25', 'S3'], ['2026-11-27', 'B']), '2026-11-23');
  assert.strictEqual(r.count, 2); assert.deepStrictEqual(r.missed, ['S2', 'S4', 'S5']); assert.ok(r.bonus);
});
console.log('\n' + n + ' tests OK');
