"""Tests de l'écran Mon Programme v4 (fiche du 03/12/2026).
Lancer : python3 -m http.server 8765 (à la racine du dépôt), puis python3 tests/sport/test_sport.py"""
import json, sys
from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:8765/sport.html'
PROFILE = {'name': 'Mohamed', 'startKg': 102, 'goalKg': 83, 'goalMonths': 5, 'startDate': '2026-11-30', 'heightCm': 183, 'age': 24}
ok = 0; fails = []
def check(name, cond, info=''):
    global ok
    if cond: ok += 1; print('OK  ', name)
    else: fails.append(name); print('FAIL', name, info)
def done(sid, date, **kw):
    i = 'x-' + date + sid
    return {i: dict({'id': i, 'date': date, 'sid': sid, 'sids': [sid], 'done': True, 'at': 1}, **kw)}
def seed(today, log=None, **extra):
    st = {'profile': PROFILE, 'profileAt': 1, 'log': log or {}, 'prefs': {'v4': True}, 'level': {'n': 1, 'start': '2026-11-30', 'test': 12, 'hist': [], 'at': 1}}
    st.update(extra)
    return "window.__SP_TODAY='%s'; localStorage.setItem('sp.state.v1', %s);" % (today, json.dumps(json.dumps(st)))
def L(*pairs):
    out = {}
    for sid, d in pairs: out.update(done(sid, d))
    return out

with sync_playwright() as p:
    br = p.chromium.launch(); ctx = br.new_context(viewport={'width': 390, 'height': 844})
    def page(init):
        for old in ctx.pages: old.close()
        pg = ctx.new_page(); pg.errs = []
        pg.on('pageerror', lambda e: pg.errs.append(str(e)))
        pg.add_init_script(init); pg.goto(URL); pg.wait_for_timeout(400); return pg
    kinds = lambda pg: pg.evaluate("__SP.wk().days.map(d => d.kind + ':' + d.sids.join('+')).join(' ')")

    # 1. jeudi : lundi S1 et mardi S2 faits, mercredi pas renseigné
    pg = page(seed('2026-12-03', L(('S1', '2026-11-30'), ('S2', '2026-12-01'))))
    check('semaine type et rattrapage : S3 dimanche (jamais la veille de S5)', kinds(pg) == 'done:S1 done:S2 unknown:S3 plan:S4 bonus:B plan:S5 catch:S3', kinds(pg))
    check('compteur 2/5', pg.inner_text('.bh .cnt').replace(' ', '') == '2/5')
    check('question pour mercredi', 'Mercredi' in pg.inner_text('.askbox'))
    check('aujourd’hui : S4 Poussée avec Fait / Pas fait / Changer', 'Poussée' in pg.inner_text('.qtoday') and pg.locator('[data-act="ck-done"]').count() == 1 and pg.locator('[data-act="ck-miss"]').count() == 1 and pg.locator('[data-act="ck-change"]').count() == 1)
    check('à rattraper : Jambes → dimanche', 'dimanche' in pg.inner_text('.qtodo'))
    check('liste : S3 marquée à rattraper dimanche, pas « manquée »', 'dim.' in pg.inner_text('.qrow.sC'), pg.inner_text('.qrow.sC'))
    # mercredi : coché après coup
    pg.click('.askbox'); pg.click('[data-act="day-mark"][data-sid="S3"]'); pg.wait_for_timeout(150)
    check('mercredi coché : 3/5, vendredi redevient bonus', pg.evaluate("__SP.wk().count") == 3 and kinds(pg).split(' ')[4] == 'bonus:B' and pg.locator('.qtodo').count() == 0, kinds(pg))
    # pas fait aujourd'hui
    pg.click('[data-act="ck-miss"]'); pg.wait_for_timeout(100)
    check('« pas fait » : S4 rattrapée vendredi', kinds(pg).split(' ')[3:5] == ['miss:S4', 'catch:S4'], kinds(pg))
    pg.click('.qtoday [data-act="ck-undo"]'); pg.wait_for_timeout(100)
    check('annuler « pas fait »', pg.evaluate("__SP.wk().today.kind") == 'plan')
    # changer : S5 aujourd'hui (lendemain des jambes) → avertissement, S4 reste à rattraper
    pg.click('[data-act="ck-change"]'); pg.wait_for_timeout(100)
    opt = pg.inner_text('[data-act="ck-swap"][data-sid="S5"]')
    check('changer : garde-fou affiché pour S5 le lendemain des jambes', 'lendemain des jambes' in opt, opt)
    check('changer : piscine et bonus proposés', pg.locator('[data-act="ck-swap"][data-sid="P"]').count() == 1 and pg.locator('[data-act="ck-swap"][data-sid="B"]').count() == 1)
    pg.click('[data-act="ck-swap"][data-sid="S5"]'); pg.wait_for_timeout(100)
    check('changer : S5 aujourd’hui, S4 à rattraper', pg.evaluate("__SP.wk().today.sids[0]") == 'S5' and pg.evaluate("__SP.wk().todo.some(x => x.sid === 'S4' && x.i != null)"), kinds(pg))
    pg.click('.qtoday [data-act="ck-undo"]')
    check('aucune erreur JS (accueil)', not pg.errs, pg.errs)

    # 2. la séance S1 : un seul écran, dans l'ordre, sans minuteur
    pg = page(seed('2026-11-30'))
    pg.click('.qtoday [data-act="open"]'); pg.wait_for_timeout(200)
    heads = pg.eval_on_selector_all('.qb h2', 'els => els.map(e => e.textContent)')
    order = [h for h in ['Échauffement', 'Force', 'Circuit', 'Tapis', 'Étirements'] if any(h in x for x in heads)]
    check('ordre : échauffement → force → circuit → tapis → étirements', order == ['Échauffement', 'Force', 'Circuit', 'Tapis', 'Étirements'] and [i for i, x in enumerate(heads) if 'Tapis' in x][0] > [i for i, x in enumerate(heads) if 'Circuit' in x][0], heads)
    check('6 exercices de force avec dessin, séries × reps, repos, objectif, dernière perf, conseil',
          pg.locator('.qb .qx .qxp').count() >= 6 and pg.locator('.qxg').count() >= 6 and pg.locator('.qxm small').count() >= 6)
    txt = pg.inner_text('#player')
    check('pas de négatives ni d’élastiques', 'égative' not in txt and 'lastique' not in txt.replace('pas d’élastique', ''))
    check('aucun minuteur ni bouton Démarrer / GO', pg.locator('[data-act="p-start"], .timer, [data-act="go"]').count() == 0 and 'Démarrer' not in txt)
    check('tractions en singles : objectif 6 × 1', '6 séries d’1 rep' in txt)
    check('tapis semaine 1 : 10 % et 20 min', '20 min · pente 10 %' in txt)
    pg.fill('input[data-in="reps"][data-x="S1:chin"]', '1,1,1,1,1,1')
    pg.fill('input[data-in="reps"][data-x="S1:lat"]', '12,12,12'); pg.fill('input[data-in="kg"][data-x="S1:lat"]', '40')
    pg.fill('input[data-in="reps"][data-x="S1:aus"]', '9,9,8,8')
    check('saisir des reps coche l’exercice', pg.locator('.qx.on').count() >= 3)
    pg.locator('.tour').first.click(); check('tour de circuit coché', pg.locator('.tour.on').count() == 1)
    pg.click('[data-act="p-finish"]'); pg.wait_for_timeout(200)
    check('séance enregistrée, 1/5', pg.evaluate("__SP.wk().count") == 1 and '1/5' in pg.inner_text('.endv'))
    check('perfs gardées', pg.evaluate("__SP.S.loads['S1:chin'].reps.length") == 6 and pg.evaluate("__SP.S.loads['S1:lat'].kg") == 40)
    g = pg.evaluate("[__SP.goalOf(__SP.plan(['S1'],'2026-12-07').s.force[0],'2026-12-07').goal, __SP.goalOf(__SP.plan(['S1'],'2026-12-07').s.force[2],'2026-12-07').goal, __SP.goalOf(__SP.plan(['S1'],'2026-12-07').s.force[1],'2026-12-07').goal]")
    check('progression tractions : 6 × 1 → 7 × 1', g[0] == '7 × 1', g)
    check('progression charge : haut de fourchette partout → +5 kg', g[1].startswith('45 kg × 8'), g)
    check('progression poids du corps : 9·9·8·8 → +1 rep', g[2] == '9·9·9·8 (+1)', g)
    pg2 = page(seed('2026-12-07', L(('S1', '2026-11-30')), loads={'S1:aus': {'kg': 0, 'reps': [9, 9, 8, 8], 'at': 1}}))
    pg2.click('.qtoday [data-act="open"]'); pg2.wait_for_timeout(150)
    line = pg2.inner_text('.qx[data-x="S1:aus"] .qxg')
    check('affichage « Dernière fois : X → Objectif aujourd’hui : X+1 »', 'Dernière fois : 9·9·8·8' in line and 'Objectif aujourd’hui : 9·9·9·8' in line, line)
    check('aucune erreur JS (séance)', not pg2.errs, pg2.errs)

    # 3. fusion : samedi, S1 et S2 faites → dimanche S3 + S4 en version courte
    pg = page(seed('2026-12-06', L(('S1', '2026-11-30'), ('S2', '2026-12-01'), ('S5', '2026-12-05'))))
    check('dimanche : fusion S3 + S4', pg.evaluate("__SP.wk().today.kind") == 'fusion' and pg.evaluate("__SP.wk().today.sids.join()") == 'S3,S4')
    pg.click('.qtoday [data-act="open"]'); pg.wait_for_timeout(200)
    t2 = pg.inner_text('#player')
    check('fusion : bloc force uniquement (pas de circuit ni de tapis)', 'FUSION' in t2 and pg.locator('.qb h2', has_text='Circuit').count() == 0 and pg.locator('.qb h2', has_text='Tapis').count() == 0 and pg.locator('.qb h2', has_text='Force').count() == 2)

    # 4. semaine test (semaine 12) : volume réduit, tests tractions/pompes/course
    pg = page(seed('2027-02-15'))
    check('semaine 12 : semaine test', pg.evaluate("__SP.plan(['S1'],'2027-02-15').test") and 'TEST' in pg.inner_text('.qtoday'))
    pg.click('.qtoday [data-act="open"]'); pg.wait_for_timeout(200)
    check('test tractions affiché', pg.locator('input[data-in="test"][data-x="pl"]').count() == 1)
    pg.fill('input[data-in="test"][data-x="pl"]', '7'); pg.click('[data-act="p-finish"]'); pg.wait_for_timeout(150)
    check('résultat du test gardé', pg.evaluate("__SP.S.maxes.pl") == 7)

    # 5. tableau de bord : poids moyen (3 pesées), alerte < 0,4 kg en 2 semaines, km, historique
    W = {d: {'kg': kg, 'at': 1} for d, kg in [('2026-11-30', 102.0), ('2026-12-01', 101.8), ('2026-12-02', 101.9), ('2026-12-13', 101.7), ('2026-12-14', 101.6), ('2026-12-15', 101.8)]}
    pg = page(seed('2026-12-16', dict(L(('S1', '2026-12-07'), ('S2', '2026-12-08'), ('S3', '2026-12-09'), ('S4', '2026-12-10')), **done('S5', '2026-12-14', km=4.2)), weights=W))
    pg.click('.nav__tab[data-tab="weight"]'); pg.wait_for_timeout(150)
    dash = pg.inner_text('.dash')
    check('poids moyen = moyenne des 3 dernières pesées', '101,7' in dash, dash)
    check('alerte : moins de 0,4 kg en 2 semaines', '2 000 pas' in pg.inner_text('#tab-weight'))
    check('historique : semaine du 7/12 à 4/5 avec la séance manquée', '4/5' in pg.inner_text('.qhist') and 'Longue' in pg.inner_text('.qhist'), pg.inner_text('.qhist'))
    check('km de la semaine', pg.evaluate("__SP.kmWeek('2026-12-14')") == 4.2)

    # 5 bis. anciennes séances v3 (J1 = tirage, J5 = jambes) reprises en v4
    pg = page(seed('2026-12-03', {'o1': {'id': 'o1', 'date': '2026-11-30', 'sid': 'J5', 'done': True, 'at': 1}, 'o2': {'id': 'o2', 'date': '2026-12-01', 'sid': 'J1', 'done': True, 'at': 1}}))
    check('anciennes séances J5/J1 converties en S3/S1', pg.evaluate("__SP.wk().done.slice().sort().join()") == 'S1,S3' and not pg.errs, pg.errs)

    # 6. profil de la fiche, nutrition, douleur, migration
    pg = page("window.__SP_TODAY='2026-12-03'; localStorage.setItem('sp.state.v1', %s);" % json.dumps(json.dumps({'profile': {'name': 'Mohamed', 'startKg': 106, 'goalKg': 87, 'startDate': '2026-11-23', 'heightCm': 184, 'age': 24}, 'profileAt': 1, 'log': {}})))
    pr = pg.evaluate("__SP.S.profile")
    pg3 = None
    check('migration : 102 kg → 83 kg en 5 mois, 1,83 m', pr['startKg'] == 102 and pr['goalKg'] == 83 and pr['heightCm'] == 183 and pr['goalMonths'] == 5, pr)
    check('trajectoire : ~0,9 kg par semaine', abs(pg.evaluate("__SP.planKg('2026-12-07')") - (102 - 19 * 7 / 152.2)) < 0.05)
    pg.click('.qtoday [data-act="open"]'); pg.click('[data-act="pain"]')
    check('douleur : arrêt et médecin', 'médecin' in pg.inner_text('.pain'))
    check('aucune erreur JS (fin)', not pg.errs, pg.errs)
    br.close()

print('\n%d/%d vérifications OK' % (ok, ok + len(fails)))
sys.exit(1 if fails else 0)
