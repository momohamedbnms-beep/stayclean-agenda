/* Logique de planning de « Mon Programme » : fonctions pures, sans écran (testables avec node).
   File de séances + récupération musculaire + courbatures + progression. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SPPlan = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const MS = 864e5;
  const ZONES = ['haut', 'bas', 'dos', 'bras', 'epaules', 'cardio'];
  function parseISO(s) { const p = String(s).split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function diffDays(a, b) { return Math.round((parseISO(b) - parseISO(a)) / MS); }
  /* 48 h de repos pour une séance normale, 72 h après une séance lourde */
  function lockDays(sess) { return sess && sess.heavy ? 3 : 2; }
  const SORE_DAYS = 2;

  /* Zones bloquées à la date donnée : { zone: { type: 'recup' | 'sore', until: 'AAAA-MM-JJ' } }.
     Le cardio n'est jamais bloqué par une séance faite, seulement par des courbatures déclarées. */
  function blockedZones(sessions, log, sore, date) {
    const out = {}; const byId = {}; (sessions || []).forEach((s) => { byId[s.id] = s; });
    const put = (z, type, until) => { if (!out[z] || until > out[z].until) out[z] = { type, until }; };
    for (const e of log || []) {
      if (!e || !e.done || e.del) continue;
      const s = byId[e.sid]; if (!s) continue;
      const n = lockDays(s); const d = diffDays(e.date, date);
      if (d < 0 || d >= n) continue;
      const until = new Date(parseISO(e.date) + n * MS).toISOString().slice(0, 10);
      for (const z of s.zones || []) if (z !== 'cardio') put(z, 'recup', until);
    }
    for (const [z, d0] of Object.entries(sore || {})) {
      const d = diffDays(d0, date);
      if (d < 0 || d >= SORE_DAYS) continue;
      put(z, 'sore', new Date(parseISO(d0) + SORE_DAYS * MS).toISOString().slice(0, 10));
    }
    return out;
  }
  /* Une séance est bloquée si l'une de ses zones l'est. Retourne null ou { type, until, zones }. */
  function sessionBlock(sess, blocked) {
    const hit = (sess.zones || []).filter((z) => blocked[z]);
    if (!hit.length) return null;
    const sore = hit.some((z) => blocked[z].type === 'sore');
    const until = hit.map((z) => blocked[z].until).sort().pop();
    return { type: sore ? 'sore' : 'recup', until, zones: hit };
  }
  function cardioOnly(sess) { return (sess.zones || []).every((z) => z === 'cardio'); }

  /* Quelle séance proposer ?
     o = { order: [ids], sessions, done: Set des ids faits dans le cycle, log, sore, date, refused: [ids refusées aujourd'hui], tired: bool }
     Les séances bloquées ou refusées restent dans la file, elles ne sont jamais perdues. */
  function suggest(o) {
    const byId = {}; o.sessions.forEach((s) => { byId[s.id] = s; });
    const blocked = blockedZones(o.sessions, o.log, o.sore, o.date);
    const left = o.order.filter((id) => !o.done.has(id));
    const info = {}; let next = null;
    for (const id of left) {
      const s = byId[id]; const b = sessionBlock(s, blocked);
      if (b) info[id] = b;
      else if ((o.refused || []).includes(id)) info[id] = { type: 'refused' };
      else if (o.tired && !cardioOnly(s)) info[id] = { type: 'tired' };
      else if (!next) next = id;
    }
    return { next, info, blocked, left, rest: !next && left.length > 0 };
  }

  /* Double progression : toutes les séries au haut de la fourchette => la charge monte la fois suivante. */
  function nextLoad(ex, last) {
    if (!last || !Number.isFinite(last.kg)) return { kg: null, up: 0 };
    const reps = last.reps || [];
    const full = isFull(ex, last);
    if ((full || last.feel === 'facile') && ex.step) return { kg: Math.round((last.kg + ex.step) * 10) / 10, up: ex.step, last: last.kg };
    return { kg: last.kg, up: 0, last: last.kg };
  }
  /* Palier atteint : toutes les séries au haut de la fourchette (pour les exercices au poids du corps aussi). */
  function isFull(ex, last) {
    const reps = (last && last.reps) || [];
    return !!(ex.hi && ex.sets && reps.length >= ex.sets && reps.slice(0, ex.sets).every((r) => r >= ex.hi));
  }
  /* Rattrapage : après des jours sautés, un peu plus (+1 série dès 1 jour, +2 dès 3 jours, +10 % de durée par jour pour la course, plafonné à +20 %).
     Au-delà de 7 jours sans séance (maladie, voyage) : reprise douce, −1 série. */
  function catchUp(lastDate, date) {
    if (!lastDate) return { missed: 0, sets: 0, pct: 0, soft: false };
    const missed = Math.max(0, diffDays(lastDate, date) - 1);
    if (missed >= 8) return { missed, sets: -1, pct: -0.2, soft: true };
    return { missed, sets: missed >= 3 ? 2 : (missed >= 1 ? 1 : 0), pct: Math.min(0.2, 0.1 * missed), soft: false };
  }
  return { ZONES, blockedZones, sessionBlock, suggest, nextLoad, isFull, catchUp, lockDays, diffDays, SORE_DAYS };
});
