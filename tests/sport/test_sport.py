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

PROFILE = {'name': 'T', 'startKg': 103, 'goalKg': 90, 'startDate': '2026-12-01', 'heightCm': 183, 'age': 23, 'mode': 'muscle'}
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

    # 1. file : J1 faite hier -> J2 ; courbatures bas du corps -> la natation passe devant, J2 et J3 restent dans la file
    pg = page(seed('2026-12-02', done('J1', '2026-12-01')))
    check('file : après J1, la suivante est J2', nxt(pg) == 'J2')
    pg.click('[data-act="sore-open"]'); pg.click('[data-z="bas"]'); pg.click('[data-act="sore-ok"]')
    check('courbatures bas du corps : J4 (natation) proposée', nxt(pg) == 'J4', nxt(pg))
    tile = pg.inner_text('.tile.sH'); check('la tuile J2 affiche « courbatures »', 'courbatures' in tile, tile.replace('\n', ' '))
    check('J2 et J3 ne sont pas perdues', set(pg.evaluate("__SP.board().ord.filter(i => !__SP.board().byId[i])")) >= {'J2', 'J3'})
    # refus sans justification
    pg.click('[data-act="refuse"]')
    check('« Pas aujourd’hui » : on passe à la suivante disponible', nxt(pg) in ('J6', None), nxt(pg))
    # 2. séance affichée d'un coup, aucun chrono ni bouton play
    pg.evaluate("__SP.S.refused = {d:'',ids:[]}; __SP.render()")
    pg.click('.cta[data-act="go"]'); pg.wait_for_timeout(200)
    n_ex = pg.evaluate("__SP.Player.pl.exs.length")
    check('toute la séance est affichée d\'un coup', pg.locator('.xc').count() == n_ex, '%d cartes' % n_ex)
    check('aucun bouton play / GO / chrono', pg.locator('[data-act="p-start"],[data-act="p-hold"],[data-act="p-done"]').count() == 0)
    check('l\'exercice suivant reste visible', 'PROCHAIN' in pg.inner_text('.xfoot'))
    check('aucun minuteur dans l\'état', 'timer' not in json.dumps(pg.evaluate("__SP.S.active")))
    pg.locator('.xchip').first.click(); pg.locator('.xchip').nth(1).click()
    check('les séries se cochent', pg.locator('.xchip.ok').count() == 2)
    pg.click('[data-act="p-finish"]'); pg.wait_for_timeout(200)
    check('J4 enregistrée', pg.evaluate("Object.values(__SP.S.log).some(e => e.sid === 'J4' && e.done)"))
    check('aucune erreur JS', not pg.errs, pg.errs)

    # 3. double progression : toutes les séries au haut de la fourchette -> la charge monte
    pg = page(seed('2026-12-02'))
    pg.evaluate("__SP.startPlayer('J1', true)")
    ex = pg.evaluate("__SP.Player.pl.exs[0]"); sets = ex['sets']
    for i in range(sets): pg.click('.xc >> nth=0 >> .xk >> nth=%d' % i)
    check('reps par défaut = haut de la fourchette', pg.evaluate("__SP.S.active.reps['%s'][0]" % ex['id']) == ex['hi'])
    for _ in range(2): pg.click('.xc >> nth=0 >> [data-act="kg+"]')
    kg = pg.evaluate("__SP.S.active.kg['%s']" % ex['id'])
    pg.click('[data-act="p-finish"]')
    sg = pg.evaluate("__SP.suggestKg(__SP.Player.pl.exs[0])")
    check('double progression : +%s kg la fois suivante' % ex['step'], sg['kg'] == round(kg + ex['step'], 1), sg)
    pg.click('[data-act="p-close"]'); pg.evaluate("__SP.startPlayer('J1', true)")
    pg.click('.xc >> nth=0 >> .xk >> nth=0'); pg.click('.xc >> nth=0 >> [data-act="s-r"][data-d="-1"]')
    pg.click('[data-act="p-finish"]')
    check('une série sous le haut de la fourchette : même charge', pg.evaluate("__SP.suggestKg(__SP.Player.pl.exs[0]).up") == 0)

    # 4. nutrition et tour de taille
    pg = page(seed('2026-12-02'))
    pg.click('.nav__tab[data-tab="food"]'); pg.click('[data-act="prot"][data-g="40"]'); pg.click('[data-act="prot"][data-g="25"]'); pg.click('[data-act="cre"]')
    check('protéines cumulées', '65 /' in pg.inner_text('.track .th'), pg.inner_text('.track .th'))
    check('créatine cochée', pg.locator('.cre.on').count() == 1)
    pg.click('[data-act="kcal+"]'); check('cible 2 150 kcal', pg.evaluate("__SP.nutrition().target") == 2150)
    pg.click('.nav__tab[data-tab="weight"]'); pg.click('[data-act="wa-"]'); pg.click('[data-act="save-wa"]')
    check('tour de taille enregistré', pg.evaluate("Object.values(__SP.S.waist)[0]") == 99.5)

    # 5. fatigué : seulement du cardio ; lien ami : fonctionne sans compte
    pg = page(seed('2026-12-02'))
    pg.click('[data-act="tired"]'); check('fatigué : cardio proposé', nxt(pg) in ('J4', 'J6', 'J2') and nxt(pg) != 'J1', nxt(pg))
    ctx = br.new_context(viewport={'width': 390, 'height': 844}); a = ctx.new_page(); aerr = []
    a.on('pageerror', lambda e: aerr.append(str(e))); a.goto(BASE + 'sport.html?ami=Isaac'); a.wait_for_timeout(500)
    check('lien ami : formulaire de profil prérempli', a.locator('input[name="name"]').input_value() == 'Isaac')
    check('lien ami : aucune erreur JS', not aerr, aerr)
    br.close()
print('\n%d/%d vérifications OK' % (sum(checks), len(checks))); raise SystemExit(0 if all(checks) else 1)
