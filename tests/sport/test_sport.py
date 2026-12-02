"""Mon Programme v3 (sport.html) — banc d'essai Playwright, sans réseau ni Supabase.
Couvre : file adaptative, remplacement, courbatures, refus, fatigue, séance affichée d'un coup sans chrono,
double progression, protéines/créatine, tour de taille, lien ami.
Lancer : python3 -m http.server 8765 (racine du dépôt), puis python3 tests/sport/test_sport.py
(la logique pure se teste à part : node tests/sport/test_planning.js)"""
import os, json
from playwright.sync_api import sync_playwright

BASE = os.environ.get('SP_BASE', 'http://127.0.0.1:8765/')
checks = []
def check(name, cond, extra=''):
    checks.append(bool(cond)); print(('OK   ' if cond else 'FAIL ') + name + (('  ' + str(extra)) if extra else ''))

PROFILE = {'name': 'T', 'startKg': 106, 'goalKg': 87, 'startDate': '2026-12-01', 'heightCm': 184, 'age': 24}
def seed(day, log=None, extra=None):
    st = {'profile': PROFILE, 'profileAt': 1, 'log': log or {}}
    st.update(extra or {})
    return "window.__SP_TODAY='%s'; if(!localStorage.getItem('sp.state.v1')) localStorage.setItem('sp.state.v1', %s);" % (day, json.dumps(json.dumps(st)))
def done(sid, date): return {'x-' + sid: {'id': 'x-' + sid, 'date': date, 'sid': sid, 'done': True, 'at': 1}}
def nxt(pg): return pg.evaluate("__SP.board().next")

with sync_playwright() as p:
    br = p.chromium.launch()
    def page(init):
        ctx = br.new_context(viewport={'width': 390, 'height': 844}); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.add_init_script(init); pg.goto(BASE + 'sport.html'); pg.wait_for_timeout(500); pg.errs = errs; return pg

    # 1. la semaine : mercredi, J5 (lundi) et J1 (mardi) faites -> 2/5, la suivante est J2 (le fractionné)
    pg = page(seed('2026-12-02', dict(done('J5', '2026-11-30'), **done('J1', '2026-12-01'))))
    check('semaine : 2 séances faites sur 5', pg.evaluate("[__SP.board().count, __SP.board().target]") == [2, 5])
    check('semaine : la suivante est J2', nxt(pg) == 'J2', nxt(pg))
    check('bandeau : 7 jours affichés', pg.locator('.wstrip .wd').count() == 7)
    check('bandeau : lundi et mardi cochés', pg.locator('.wstrip .wd.done').count() == 2)
    check('niveau 1 affiché', 'NIVEAU 1' in pg.inner_text('.lvlcard'))
    check('plus de natation dans le programme', not pg.evaluate("D = window.SP_DATA; D.sessions.some(s => /L’eau|piscine|natation|swim/i.test(JSON.stringify(s)))"))
    # pas de salle aujourd'hui : la séance manquante est reportée, le week-end devient nécessaire
    pg.click('[data-act="skip"]')
    check('« pas de salle » : mode saut', pg.evaluate("__SP.board().mode") == 'skip')
    msg = pg.inner_text('.restbox'); check('« pas de salle » : le week-end est annoncé', 'sam.' in msg and 'week-end' in msg, msg)
    check('« pas de salle » : un jour de week-end marqué obligatoire', pg.locator('.wstrip .wd.must').count() == 1)
    pg.click('[data-act="unskip"]'); check('« finalement j\'y vais » : retour en mode séance', pg.evaluate("__SP.board().mode") == 'train')
    # courbatures bas du corps : J2 (course) bloquée, J3 (pompes) proposée, J2 reste dans la file
    pg.click('[data-act="sore-open"]'); pg.click('[data-z="bas"]'); pg.click('[data-act="sore-ok"]')
    check('courbatures bas du corps : pompes proposées', nxt(pg) == 'J3', nxt(pg))
    check('courbatures : J2 reste à faire', pg.evaluate("!__SP.board().byId['J2']"))
    pg.click('[data-act="refuse"]')
    check('« autre séance » : on passe à une autre', nxt(pg) not in ('J3', 'J2'), nxt(pg))
    # week-end : samedi avec 4 séances faites -> la 5e est obligatoire ; avec 5 faites -> repos
    four = {}; [four.update(done(sid, d)) for sid, d in (('J5', '2026-11-30'), ('J1', '2026-12-01'), ('J2', '2026-12-02'), ('J3', '2026-12-03'))]
    pg = page(seed('2026-12-05', four))
    check('samedi, 4 faites : rattrapage obligatoire', pg.evaluate("__SP.board().mode") == 'must' and nxt(pg) == 'J6', nxt(pg))
    check('samedi, 4 faites : avertissement visible', pg.locator('.mustbox').count() == 1)
    five = dict(four); five.update(done('J6', '2026-12-04'))
    pg = page(seed('2026-12-05', five))
    check('samedi, 5 faites : repos, semaine validée', pg.evaluate("__SP.board().mode") == 'ok' and 'validée' in pg.inner_text('.restbox'))
    check('samedi, 5 faites : aucune obligation', pg.locator('.mustbox').count() == 0)
    pg = page(seed('2026-12-07'))
    check('lundi : nouvelle semaine, 0/5', pg.evaluate("[__SP.board().count, __SP.board().mode]") == [0, 'train'])
    check('lundi : première séance = jambes (J5)', nxt(pg) == 'J5')

    # 1 bis. jours passés non renseignés : on coche lundi et mardi après coup, samedi redevient un bonus
    pg = page(seed('2026-12-02'))
    check('jours passés : lundi et mardi marqués « ? »', pg.locator('.wstrip .wd.ask').count() == 2)
    check('jours passés : question affichée', 'Lundi et mardi' in pg.inner_text('.askbox'), pg.inner_text('.askbox'))
    pg.click('.askbox'); pg.click('[data-act="day-mark"][data-sid="J5"]')
    pg.click('[data-act="day-mark"][data-sid="J1"]')
    check('lundi et mardi cochés : 2/5', pg.evaluate("__SP.board().count") == 2)
    check('lundi = jambes, mardi = tirage', pg.evaluate("Object.values(__SP.S.log).filter(e=>!e.del).map(e=>e.date+e.sid).sort().join()") == '2026-11-30J5,2026-12-01J1')
    check('aujourd\'hui : fractionné, puis jeudi et vendredi, pas de week-end obligatoire', pg.evaluate("__SP.board().sched.map(x=>x.date.slice(8)+x.sid).join()") == '02J2,03J3,04J6' and pg.locator('.wd.must').count() == 0)
    check('samedi affiché en bonus', 'bonus' in pg.inner_text('.wstrip .wd >> nth=5'))
    check('plus de question une fois les jours renseignés', pg.locator('.askbox').count() == 0)
    pg.click('.wstrip .wd >> nth=0'); pg.click('[data-act="day-undo"]')
    check('annuler une séance cochée', pg.evaluate("__SP.board().count") == 1)
    pg.click('[data-act="day-skip"]')
    check('« pas d\'entraînement ce jour-là » enregistré', pg.evaluate("!!__SP.S.skip['2026-11-30']") and pg.locator('.wstrip .wd.miss').count() == 1)
    check('aucune erreur JS (jours)', not pg.errs, pg.errs)

    # 2. séance affichée d'un coup : supersets A1/A2, aucun chrono ni bouton play
    pg = page(seed('2026-12-02'))
    pg.evaluate("__SP.startPlayer('J1', true)"); pg.wait_for_timeout(200)
    n_ex = pg.evaluate("__SP.Player.pl.exs.length")
    check('toute la séance est affichée d\'un coup', pg.locator('.xc').count() == n_ex, '%d cartes' % n_ex)
    check('niveau 1 : rowing australien, négatives, tirage vertical (pas de tractions strictes)', pg.evaluate("(()=>{const n=__SP.Player.pl.exs.map(e=>e.name).join('|');return /Rowing australien/.test(n)&&/Négatives/.test(n)&&/Tirage vertical/.test(n)&&!/^Tractions/.test(n)})()"))
    check('supersets A, B, C affichés', pg.locator('.ss').count() == 3, pg.locator('.ss').count())
    check('étiquettes A1 / A2', pg.locator('.tg', has_text='A1').count() >= 1 and pg.locator('.tg', has_text='A2').count() >= 1)
    check('séries × répétitions visibles (ex. 3×8–12)', '×8–12' in pg.inner_text('.xsum').replace(' ', '').replace('\n', ''), pg.inner_text('.xsum')[:120])
    check('aucun bouton play / GO / chrono', pg.locator('[data-act="p-start"],[data-act="p-hold"],[data-act="p-done"]').count() == 0)
    check('mode à 2 : message d\'échange affiché', (pg.click('[data-act="duo"]') or True) and pg.locator('.ssd').count() >= 1)
    check('l\'exercice suivant reste visible', 'PROCHAIN' in pg.inner_text('.xfoot'))
    check('aucun minuteur dans l\'état', 'timer' not in json.dumps(pg.evaluate("__SP.S.active")))
    pg.locator('.xchip').first.click(); pg.locator('.xchip').nth(1).click()
    check('les séries se cochent', pg.locator('.xchip.ok').count() + pg.locator('.xr.ok').count() >= 2)
    pg.click('[data-act="p-finish"]'); pg.wait_for_timeout(200)
    check('J1 enregistrée', pg.evaluate("Object.values(__SP.S.log).some(e => e.sid === 'J1' && e.done)"))
    check('fin de séance : compteur de la semaine', '1/5' in pg.inner_text('.endv'), pg.inner_text('.endv')[:200])
    check('aucune erreur JS', not pg.errs, pg.errs)
    # mes chiffres (niveau 2 plus tard)
    pg = page(seed('2026-12-02'))
    pg.click('[data-act="maxes"]'); pg.click('[data-act="mx+"][data-k="pl"]'); pg.click('[data-act="mx+"][data-k="pu"]'); pg.click('[data-act="mx+"][data-k="pu"]'); pg.click('[data-act="mx-save"]')
    check('mes chiffres enregistrés', pg.evaluate("[__SP.S.maxes.pl, __SP.S.maxes.pu]") == [1, 2])

    # 3. double progression : toutes les séries au haut de la fourchette -> la charge monte
    pg = page(seed('2026-12-02'))
    pg.evaluate("__SP.startPlayer('J3', true)")
    ex = pg.evaluate("__SP.Player.pl.exs[2]"); sets = ex['sets']
    for i in range(sets): pg.click('.xc >> nth=2 >> .xk >> nth=%d' % i)
    check('reps par défaut = haut de la fourchette', pg.evaluate("__SP.S.active.reps['%s'][0]" % ex['id']) == ex['hi'])
    for _ in range(2): pg.click('.xc >> nth=2 >> [data-act="kg+"]')
    kg = pg.evaluate("__SP.S.active.kg['%s']" % ex['id'])
    pg.click('[data-act="p-finish"]')
    sg = pg.evaluate("__SP.suggestKg(__SP.Player.pl.exs[2])")
    check('double progression : +%s kg la fois suivante' % ex['step'], sg['kg'] == round(kg + ex['step'], 1), sg)
    pg.click('[data-act="p-close"]'); pg.evaluate("__SP.startPlayer('J3', true)")
    pg.click('.xc >> nth=2 >> .xk >> nth=0'); pg.click('.xc >> nth=2 >> [data-act="s-r"][data-d="-1"]')
    pg.click('[data-act="p-finish"]')
    check('une série sous le haut de la fourchette : même charge', pg.evaluate("__SP.suggestKg(__SP.Player.pl.exs[2]).up") == 0)
    # poids du corps : les répétitions sont gardées, palier atteint = variante plus dure
    pg.click('[data-act="p-close"]'); pg.evaluate("__SP.startPlayer('J1', true)")
    ns = pg.evaluate("__SP.Player.pl.exs[0].sets")
    for i in range(ns): pg.click('.xc >> nth=0 >> .xk >> nth=%d' % i)
    pg.click('[data-act="p-finish"]'); pg.click('[data-act="p-close"]')
    check('rowing australien : répétitions gardées', pg.evaluate("__SP.S.loads['J1:row'] && __SP.S.loads['J1:row'].reps.length") == ns)
    pg.evaluate("__SP.S.log = {}; __SP.startPlayer('J1', true)")
    check('rowing australien : palier atteint affiché', 'Palier atteint' in pg.inner_text('.xc >> nth=0'))
    pg.click('[data-act="p-quit"]'); pg.evaluate("__SP.S.active = null; __SP.Player.on = false; document.querySelector('#player').hidden = true; document.body.classList.remove('locked')")

    # rattrapage : 3 jours sans séance -> +2 séries sur les exercices à séries
    pg2 = page(seed('2026-12-02', done('J1', '2026-11-26')))
    base = pg2.evaluate("__SP.plan('J3', '2026-11-26').exs[0].sets"); more = pg2.evaluate("__SP.plan('J3', '2026-12-02').exs[0].sets")
    check('rattrapage : +2 séries après 3 jours de semaine sautés', more == base + 2, (base, more))
    pg3 = page(seed('2026-11-30', done('J1', '2026-11-27')))
    check('rattrapage : pas de surcharge après un week-end de repos', pg3.evaluate("__SP.plan('J3', '2026-11-30').cu.sets") == 0)
    # course : la sortie longue progresse avec les semaines (3 sem. = course-marche, sem. 16 = 20 km)
    pg2.evaluate("__SP.S.profile.startDate = '2026-12-01'")
    wk1 = pg2.evaluate("__SP.plan('J6','2026-12-02').exs[0].spec.join(' ')"); pg2.evaluate("__SP.S.profile.startDate = '2026-08-01'")
    wk16 = pg2.evaluate("__SP.plan('J6','2026-12-02').exs[0].spec.join(' ')")
    check('sortie longue : semaine 1 en course-marche', 'Course-marche' in wk1, wk1); check('sortie longue : semaine 16 = 20 km', '20 km' in wk16, wk16)

    # 4. nutrition et tour de taille
    pg = page(seed('2026-12-02'))
    pg.click('.nav__tab[data-tab="food"]'); pg.click('[data-act="prot"][data-g="40"]'); pg.click('[data-act="prot"][data-g="25"]'); pg.click('[data-act="cre"]')
    check('protéines cumulées', '65 /' in pg.inner_text('.track .th'), pg.inner_text('.track .th'))
    check('créatine cochée', pg.locator('.cre.on').count() == 1)
    base_k = pg.evaluate("__SP.nutrition().target"); pg.click('[data-act="kcal+"]'); check('cible calories réglable (+50)', pg.evaluate("__SP.nutrition().target") == base_k + 50)
    check('recettes et compléments affichés', pg.locator('.rcp').count() == 2 and pg.locator('.supps').count() == 1)
    pg.click('.nav__tab[data-tab="weight"]'); pg.click('[data-act="wa-"]'); pg.click('[data-act="save-wa"]')
    check('tour de taille enregistré', pg.evaluate("Object.values(__SP.S.waist)[0]") == 99.5)

    # 5. fatigué : seulement du cardio ; lien ami : fonctionne sans compte
    pg = page(seed('2026-12-02'))
    pg.click('[data-act="tired"]'); check('fatigué : cardio proposé (pas de séance de force)', nxt(pg) in ('J2', 'J4', 'J6'), nxt(pg))
    ctx = br.new_context(viewport={'width': 390, 'height': 844}); a = ctx.new_page(); aerr = []
    a.on('pageerror', lambda e: aerr.append(str(e))); a.goto(BASE + 'sport.html?ami=Isaac'); a.wait_for_timeout(500)
    check('lien ami : formulaire de profil prérempli', a.locator('input[name="name"]').input_value() == 'Isaac')
    check('lien ami : aucune erreur JS', not aerr, aerr)
    br.close()
print('\n%d/%d vérifications OK' % (sum(checks), len(checks))); raise SystemExit(0 if all(checks) else 1)
