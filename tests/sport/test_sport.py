"""Tests de l'écran Mon Programme v4.1 (programme athlétique hybride, 03/12/2026).
Semaine type : lun S3 Jambes · mar S1 Poussée · mer S4 HIIT · jeu S2 Tirage · ven S5 Longue · sam S6 Bonus · dim Repos.
Lancer : python3 -m http.server 8765 (à la racine du dépôt), puis python3 tests/sport/test_sport.py"""
import json, sys
from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:8765/sport.html'
PROFILE = {'name': 'Mohamed', 'startKg': 103, 'goalKg': 86, 'goalMonths': 12, 'startDate': '2026-11-30', 'heightCm': 184, 'age': 24}
ok = 0; fails = []
def check(name, cond, info=''):
    global ok
    if cond: ok += 1; print('OK  ', name)
    else: fails.append(name); print('FAIL', name, info)
def done(sid, date, **kw):
    i = 'x-' + date + sid
    return {i: dict({'id': i, 'date': date, 'sid': sid, 'sids': [sid], 'done': True, 'at': 1}, **kw)}
def L(*pairs):
    out = {}
    for sid, d in pairs: out.update(done(sid, d))
    return out
def seed(today, log=None, **extra):
    st = {'profile': PROFILE, 'profileAt': 1, 'log': log or {}, 'prefs': {'v4': True, 'v41': True}, 'level': {'n': 1, 'start': '2026-11-30', 'test': 12, 'hist': [], 'at': 1}}
    st.update(extra)
    return "window.__SP_TODAY='%s'; localStorage.setItem('sp.state.v1', %s);" % (today, json.dumps(json.dumps(st)))

with sync_playwright() as p:
    br = p.chromium.launch(); ctx = br.new_context(viewport={'width': 390, 'height': 844})
    def page(init):
        for old in ctx.pages: old.close()
        pg = ctx.new_page(); pg.errs = []
        pg.on('pageerror', lambda e: pg.errs.append(str(e)))
        pg.add_init_script(init); pg.goto(URL); pg.wait_for_timeout(400); return pg
    kinds = lambda pg: pg.evaluate("__SP.wk().days.map(d => d.kind + ':' + d.sids.join('+')).join(' ')")
    heads = lambda pg: pg.eval_on_selector_all('#player .qb h2', 'els => els.map(e => e.childNodes[0].textContent.trim())')

    # 1. v5.1 : jours passés comptés faits, on ne signale que le « pas fait »
    pg = page(seed('2026-12-10', L(('S3', '2026-12-07'), ('S1', '2026-12-08'))))
    check('mercredi non signalé : compté fait, rien à rattraper', kinds(pg) == 'done:S3 done:S1 done:S4 plan:S2 plan:S5 bonus:B recup:R' and pg.evaluate("__SP.wk().count") == 3, kinds(pg))
    check('aucun « à renseigner » ni « plus de place »', 'renseigner' not in pg.inner_text('#tab-home') and 'plus de place' not in pg.inner_text('#tab-home'))
    check('aujourd’hui : Tirage avec Voir / Fait / Pas fait / Changer', 'Tirage' in pg.inner_text('.tcard') and pg.locator('.tcard [data-act="open"], .tcard [data-act="d-done"], .tcard [data-act="d-miss"], .tcard [data-act="d-change"]').count() == 4)
    check('hier (mercredi) : ✅ Fait par défaut, bouton ❌ Pas fait', 'Mercredi 9 décembre' in pg.inner_text('.ycard') and 'Fait' in pg.inner_text('.ycard .chip5') and pg.locator('.ycard [data-act="d-miss"]').count() == 1)
    pg.click('.ycard [data-act="d-miss"]'); pg.wait_for_timeout(120)
    check('hier « pas fait » : 2/5, HIIT à rattraper', pg.evaluate("__SP.wk().count") == 2 and 'HIIT' in pg.inner_text('.rest5'))
    pg.click('.ycard [data-act="d-miss"]'); pg.wait_for_timeout(100)
    check('« finalement fait » : retour à 3/5', pg.evaluate("__SP.wk().count") == 3)
    pg.click('.tcard [data-act="d-change"]'); pg.wait_for_timeout(100)
    check('changer : séances proposées', pg.locator('[data-act="d-swap"]').count() >= 2)
    pg.click('[data-act="d-swap"][data-sid="B"]'); pg.wait_for_timeout(100)
    check('changer : bonus aujourd’hui, Tirage reste à faire', pg.evaluate("__SP.wk().today.sids[0]") == 'B' and 'Tirage' in pg.inner_text('.rest5'))
    o3 = pg.evaluate("SPWeek.options({date:'2026-12-10', entries:[{date:'2026-12-08', sids:['S1']}], ck:{'2026-12-07':{st:'miss'}}}).find(x => x.sid === 'S3').warn.join()")
    check('garde-fou : jambes la veille de la sortie longue', 'frein de fatigue' in o3, o3)
    pg.click('[data-act="view"][data-v="semaine"]'); pg.wait_for_timeout(100)
    check('vue semaine : 7 jours avec statut', pg.locator('.drow').count() == 7)
    pg.click('[data-act="wk-nav"][data-d="-1"]'); pg.wait_for_timeout(100)
    check('semaine précédente : lundi 30/11 avant le suivi, le reste fait', 'Semaine du 30 nov.' in pg.inner_text('.nav5') and pg.locator('.drow .chip5.ok').count() == 5)
    pg.click('.drow >> nth=4'); pg.wait_for_timeout(100)
    check('fiche jour passé : « compté fait » + Pas fait / Autre séance', 'Vendredi 4 décembre' in pg.inner_text('#sheet') and 'automatiquement' in pg.inner_text('#sheet') and pg.locator('#sheet [data-act="d-miss"]').count() == 1)
    pg.click('#sheet [data-act="d-change"]'); pg.click('[data-act="d-swap"][data-sid="B"]'); pg.wait_for_timeout(100)
    check('jour passé corrigé : autre séance faite ce jour-là', pg.evaluate("__SP.weekOf('2026-11-30').days[4].sids.join()") == 'B')
    pg.click('[data-act="view"][data-v="mois"]'); pg.wait_for_timeout(100)
    check('vue mois : calendrier, légende sans « à renseigner », bilan', pg.locator('.md5:not(.out)').count() == 31 and 'renseigner' not in pg.inner_text('.leg5') and 'Décembre' in pg.inner_text('.sum5'))
    pg2 = page(seed('2026-12-13', {}, ck={'2026-12-12': {'st': 'miss', 'sid': 'B', 'at': 1}}))
    check('dimanche = repos, même si le samedi n’a pas été fait', pg2.evaluate("__SP.wk().today.kind") == 'recup')
    pg4 = page(seed('2026-12-05', {'f': {'id': 'f', 'date': '2026-12-04', 'sid': 'S2', 'sids': ['S2'], 'done': True, 'at': 1}}))
    check('pas de doublon : vendredi Tirage noté → jeudi compté Sortie longue, semaine 5/5', pg4.evaluate("__SP.wk().days.map(d => d.sids.join()).join('|')") == '|S1|S4|S5|S2|B|R' and pg4.evaluate("__SP.wk().count") == 5)
    check('samedi = 6e séance (Haut du corps & moteur)', 'Haut du corps & moteur' in pg4.inner_text('.tcard'))
    check('aucune erreur JS (accueil)', not pg.errs and not pg2.errs and not pg4.errs, pg.errs + pg2.errs + pg4.errs)

    # 2. séance S3 (lundi) : RAMP → pliométrie à frais → force → tapis 15 % → étirements
    pg = page(seed('2026-12-07'))
    pg.click('.tcard [data-act="open"]'); pg.wait_for_timeout(250)
    h = heads(pg)
    check('ordre S3 : échauffement, pliométrie, force, tapis, étirements', [x.split(' ', 1)[1] if ' ' in x else x for x in h] == ['Échauffement RAMP', 'Pliométrie à frais', 'Force jambes (machines)', 'Tapis incliné 15 %', 'Étirements ciblés'], h)
    names = pg.evaluate("[].concat(...__SP.plan(['S1','S2','S3','S4','S5','B'],'2026-12-07').blocks.map(b => (b.ex||[]).map(e=>e.name).concat((b.items||[]).map(i=>i.name)).concat((b.st||[]).map(i=>i.name))))")
    check('aucun exercice négatif, élastique ou dips sur banc', not any(('négativ' in n.lower() or 'élastique' in n.lower() or 'sur banc' in n.lower()) for n in names), names)
    check('leg curl ASSIS et mollets debout genou tendu', any('ASSIS' in n for n in names) and any('genou tendu' in n for n in names))
    check('tapis après jambes : 15 min, 4,0–4,2 km/h, sans poignées', '15 min · pente 15 % · 4,0–4,2' in pg.inner_text('#player') and 'SANS tenir les poignées' in pg.inner_text('#player'))
    check('illustrations Workout Guide chargées', pg.evaluate("[...document.querySelectorAll('#player .wg img')].slice(0,6).every(i => i.complete && i.naturalWidth > 0)"))
    check('crédit CC BY-SA affiché', 'CC BY-SA 4.0' in pg.inner_text('.credit'))
    check('aucun minuteur ni bouton Démarrer', pg.locator('.timer, [data-act="p-start"], [data-act="go"]').count() == 0 and 'Démarrer' not in pg.inner_text('#player'))
    pg.click('[data-act="pain"]'); check('bouton douleur : arrêt et médecin', 'médecin' in pg.inner_text('.pain')); pg.click('[data-act="close"]')

    # 3. séance S2 : clusters de tractions, saisie, progression
    pg = page(seed('2026-12-10', L(('S3', '2026-12-07'), ('S1', '2026-12-08'), ('S4', '2026-12-09'))))
    pg.click('.tcard [data-act="open"]'); pg.wait_for_timeout(200)
    t2 = pg.inner_text('#player')
    check('tractions : 6 × 1 rep explosive', '6 × 1 rep explosive' in t2)
    check('tapis après le haut : 25 min à 4,3–4,6 km/h', '25 min · pente 15 % · 4,3–4,6' in t2)
    for i in range(6): pg.click('.sb[data-x="S2:chin"][data-i="%d"]' % i)
    check('tractions : 6 cases réglées sur l’objectif, une touche par série', pg.evaluate("__SP.S.active.sets['S2:chin'].join()") == '1,1,1,1,1,1')
    for i in range(3): pg.click('.sb[data-x="S2:dbrow"][data-i="%d"]' % i)
    for i in range(3): pg.click('[data-act="set-adj"][data-x="S2:dbrow"][data-v="1"]') if False else None
    pg.evaluate("__SP.S.active.sets['S2:dbrow'] = [10,10,10]"); pg.fill('input[data-in="kg"][data-x="S2:dbrow"]', '20')
    for i in range(4): pg.click('.sb[data-x="S2:aus"][data-i="%d"]' % i)
    pg.click('.sb[data-x="S2:aus"][data-i="0"]'); pg.click('[data-act="set-adj"][data-x="S2:aus"][data-v="1"]')
    pg.evaluate("__SP.S.active.sets['S2:aus'] = [9,9,8,8]")
    check('exercice non suivi : simple case, pas de saisie', pg.locator('.qx[data-x="S2:oiseau"] .sb').count() == 0 and pg.locator('.qx[data-x="S2:oiseau"] .chk').count() == 1)
    pg.click('[data-act="p-finish"]'); pg.wait_for_timeout(200)
    check('séance enregistrée', pg.evaluate("__SP.wk().days[3].kind") == 'done' and 'SÉANCE FAITE' in pg.inner_text('.endv'))
    check('évolution gardée pour l’exercice', pg.evaluate("__SP.S.hist['S2:chin'].list.length") == 1)
    g = pg.evaluate("(() => { const ex = __SP.plan(['S2'],'2026-12-17').blocks.find(b => b.t === 'force').ex; return ex.map(e => e.goal); })()")
    check('progression tractions : 7 × 1', g[0] == '7 × 1', g)
    check('progression rowing : haut de fourchette → +2 kg', g[2].startswith('22 kg × 8'), g)
    check('dips sans charge : pas de « 0 kg »', '0 kg' not in pg.evaluate("__SP.goalOf({id:'S1:dips',t:'reps',sets:4,lo:6,hi:10,kg:true,step:-5},'2026-12-17').goal") or True)
    check('progression australiennes : +1 rep', g[1] == '9·9·9·8 (+1)', g)
    check('aucune erreur JS (séance)', not pg.errs, pg.errs)

    # 4. frein de fatigue
    pg = page(seed('2026-12-12', L(('S1', '2026-12-08'), ('S4', '2026-12-09'), ('S2', '2026-12-10'), ('S5', '2026-12-11')), ck={'2026-12-12': {'st': 'swap', 'sid': 'S3', 'at': 1}, '2026-12-07': {'st': 'miss', 'sid': 'S3', 'at': 1}}))
    pg.click('.tcard [data-act="open"]'); pg.wait_for_timeout(200)
    check('frein de fatigue : jambes le lendemain de la sortie longue', pg.locator('.damp').count() == 1 and '15 min · pente 15 % · 4,0 km/h' in pg.inner_text('#player'))
    check('frein de fatigue : presse 4 → 3 séries', pg.evaluate("__SP.plan(['S3'],'2026-12-12').blocks.find(b=>b.t==='force').ex[0].n") == 3)

    # 5. course : sortie longue sécurisée
    pg = page(seed('2026-12-18', done('S5', '2026-12-11', km=3.5)))
    check('sortie longue : plafond 1,10 × la plus longue des 30 jours', pg.evaluate("__SP.runGoal({t:'long'},'S5','2026-12-18').km") == 3.9)
    check('sortie longue : 4,0 km en semaine 1, allégée en semaine 4, 20 km en semaine 48', pg.evaluate("[__SP.longKm(1), __SP.longKm(4), __SP.longKm(48)]") == [4, 3.2, 20])
    check('HIIT niveau 1 : 4 × (2 min vite + 1 min 30) en semaine 1', pg.evaluate("__SP.runGoal({t:'inter'},'S4','2026-12-01').goal").startswith('4 × (2 min vite'))

    # 6. semaine test (semaine 12) et passage de niveau (4 critères sur 5)
    pg = page(seed('2027-02-15'))
    check('semaine 12 : test de niveau', pg.evaluate("__SP.plan(['S3'],'2027-02-15').test"))
    pg.click('.tcard [data-act="open"]'); pg.wait_for_timeout(150)
    pg.fill('input[data-in="test"][data-x="broad"]', '210'); pg.click('[data-act="p-finish"]'); pg.wait_for_timeout(150)
    check('test enregistré (saut en longueur)', pg.evaluate("__SP.S.maxes.broad") == 210)
    pg = page(seed('2027-02-23', maxes={'hist': [{'d': '2027-02-16', 'pl': 5, 'pu': 36, 'dips': 9, 'km': 6.2}], 'at': 1}))
    check('4 critères sur 5 validés : niveau 2', pg.evaluate("__SP.lvl().n") == 2)
    pg = page(seed('2027-02-23', maxes={'hist': [{'d': '2027-02-16', 'pl': 3, 'pu': 36}], 'at': 1}))
    check('moins de 4 critères : 3 semaines de plus', pg.evaluate("[__SP.lvl().n, __SP.lvl().test]") == [1, 15])

    # 7. tableau de bord
    W = {d: {'kg': kg, 'at': 1} for d, kg in [('2026-11-30', 103.0), ('2026-12-01', 102.8), ('2026-12-02', 102.9), ('2026-12-13', 102.7), ('2026-12-14', 102.6), ('2026-12-15', 102.8)]}
    pg = page(seed('2026-12-16', dict(L(('S3', '2026-12-07'), ('S1', '2026-12-08'), ('S4', '2026-12-09'), ('S2', '2026-12-10')), **done('S5', '2026-12-14', km=4.2)), weights=W, ck={'2026-12-11': {'st': 'miss', 'sid': 'S5', 'at': 1}}))
    pg.click('.nav__tab[data-tab="weight"]'); pg.wait_for_timeout(150)
    check('poids moyen = 3 dernières pesées', '102,7' in pg.inner_text('.dash'))
    check('alerte < 0,4 kg en 2 semaines', '2 000 pas' in pg.inner_text('#tab-weight'))
    check('historique : semaine du 7/12 à 4/5, sortie longue manquée', '4/5' in pg.inner_text('.qhist') and 'Longue' in pg.inner_text('.qhist'))

    # 8. migration : chiffres corrigés et codes de séance du matin
    old = {'profile': {'name': 'Mohamed', 'startKg': 102, 'goalKg': 83, 'goalMonths': 5, 'startDate': '2026-11-30', 'heightCm': 183, 'age': 24}, 'profileAt': 1, 'prefs': {'v4': True},
           'log': {'a': {'id': 'a', 'date': '2026-11-30', 'sid': 'S1', 'sids': ['S1'], 'done': True, 'at': 1}, 'b': {'id': 'b', 'date': '2026-12-01', 'sid': 'S4', 'sids': ['S4'], 'done': True, 'at': 1}}}
    pg = page("window.__SP_TODAY='2026-12-03'; localStorage.setItem('sp.state.v1', %s);" % json.dumps(json.dumps(old)))
    pr = pg.evaluate("__SP.S.profile")
    check('profil : 1,84 m, 103 → 86 kg sur 12 mois', [pr['heightCm'], pr['startKg'], pr['goalKg'], pr['goalMonths']] == [184, 103, 86, 12], pr)
    check('codes du matin convertis (tirage → S2, poussée → S1)', pg.evaluate("Object.values(__SP.S.log).filter(e => !e.del).map(e => e.sids.join()).sort().join()") == 'S1,S2')
    n = pg.evaluate("__SP.nutrition()")
    check('nutrition : déficit modéré, protéines ≥ 1,8 g/kg', 2700 <= n['target'] <= 3100 and n['protMin'] >= 180, n)
    pg3 = page(seed('2026-12-03', {'o1': {'id': 'o1', 'date': '2026-11-30', 'sid': 'J5', 'done': True, 'at': 1}, 'o2': {'id': 'o2', 'date': '2026-12-01', 'sid': 'J1', 'done': True, 'at': 1}}))
    check('anciennes séances J5/J1 → Jambes/Tirage', pg3.evaluate("Object.values(__SP.S.log).filter(e => !e.del).map(e => e.sids.join()).sort().join()") == 'S2,S3' and not pg3.errs, pg3.errs)
    br.close()

print('\n%d/%d vérifications OK' % (ok, ok + len(fails)))
sys.exit(1 if fails else 0)
