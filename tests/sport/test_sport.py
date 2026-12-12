"""Tests de l'écran Mon Programme v7 (12/12/2026 ; scénarios 1 à 9 : la base v6, 10 à 16 : la v7).
Semaine type : lun S3 Jambes · mar S1 Poussée · mer S4 HIIT · jeu S2 Tirage · ven S5 Longue · sam B (6e séance) · dim repos.
Lancer : python3 -m http.server 8765 (à la racine du dépôt), puis python3 tests/sport/test_sport.py"""
import json, os, struct, sys, tempfile, urllib.request, zlib
from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:8765/'
URL = BASE + 'sport.html'
PROFILE = {'name': 'Mohamed', 'startKg': 103, 'goalKg': 86, 'goalMonths': 12, 'startDate': '2026-11-30', 'heightCm': 184, 'age': 24}
ok = 0; fails = []
def check(name, cond, info=''):
    global ok
    if cond: ok += 1; print('OK  ', name)
    else: fails.append(name); print('FAIL', name, info)
def seed(today, **extra):
    st = {'profile': PROFILE, 'profileAt': 1, 'log': {}, 'ck': {}, 'maxes': {'pl': 0, 'pu': 5, 'at': 1}, 'prefs': {'v4': True, 'v41': True, 'tour6': True, 'tour7': True, 'v7': True, 'blk': 'off'},
          'level': {'n': 1, 'start': '2026-11-30', 'test': 12, 'hist': [], 'at': 1}}
    st.update(extra)
    return "window.__SP_TODAY='%s'; if (!sessionStorage.getItem('seeded')) { localStorage.clear(); localStorage.setItem('sp.state.v1', %s); sessionStorage.setItem('seeded', '1'); }" % (today, json.dumps(json.dumps(st)))
def entry(sid, date, **kw):
    i = 'x-' + date
    return {i: dict({'id': i, 'date': date, 'sid': sid, 'sids': [sid], 'done': True, 'at': 1}, **kw)}

with sync_playwright() as p:
    br = p.chromium.launch(); ctx = None
    def page(init, url=URL, w=390, keep=False):
        global ctx
        if ctx and not keep: ctx.close()
        ctx = br.new_context(viewport={'width': w, 'height': 844}); ctx.route('**/cdn.jsdelivr.net/**', lambda r: r.abort())
        pg = ctx.new_page(); pg.errs = []; pg.set_default_timeout(5000)
        pg.on('pageerror', lambda e: pg.errs.append(str(e)))
        pg.on('console', lambda m: pg.errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        pg.add_init_script(init); pg.goto(url); pg.wait_for_timeout(350); return pg
    def reload(pg, today):
        pg.add_init_script("window.__SP_TODAY='%s';" % today); pg.reload(); pg.wait_for_timeout(350)
    week = lambda pg, d=None: pg.evaluate("(d) => __SP.weekOf(d).days.map(x => x.kind + ':' + x.sids.join('+')).join(' ')", d)
    tap = lambda pg, sel: (pg.click(sel), pg.wait_for_timeout(120))
    home = lambda pg: pg.inner_text('#tab-home')
    toast = lambda pg: pg.inner_text('#toast')

    # ---------- 1. Son téléphone, samedi 5 décembre : la semaine s'affiche juste, Jambes compris ----------
    pg = page(seed('2026-12-05'))
    check('semaine du 30 nov. : lundi Jambes, 5 séances faites, samedi 6e séance', week(pg) == 'done:S3 done:S1 done:S4 done:S2 done:S5 bonus:B rest:', week(pg))
    check('les jours passés sont écrits une fois pour toutes (a-date)', pg.evaluate("['2026-11-30','2026-12-01','2026-12-02','2026-12-03','2026-12-04'].every(d => __SP.S.log['a-' + d] && __SP.S.log['a-' + d].auto)"))
    t = home(pg)
    check('aucun « à renseigner », « plus de place », « manqué », « fusion »', not any(w in t.lower() for w in ['renseigner', 'plus de place', 'manqu', 'fusion', 'récup']), t)
    check('accueil : bande de la semaine avec lundi 30 coché', pg.locator('.strip .sd').count() == 7 and pg.locator('.strip .sd.k-done').count() == 5 and '30' in pg.inner_text('.strip .sd >> nth=0'))
    check('accueil : carte du jour, 6e séance facultative, 2 salles', '6e séance' in pg.inner_text('.hero') and 'Salle poids du corps' in pg.inner_text('.hero .menu') and 'Salle machines' in pg.inner_text('.hero .menu'))
    check('accueil simplifié (v7) : la bande, la carte du jour, une ligne ; plus de liste hier/demain ni de niveau', pg.locator('#tab-home .dlist').count() == 0 and pg.locator('#tab-home .lvl').count() == 0 and pg.locator('#tab-home .coach').count() == 0)
    check('accueil : 5/5 sur la ligne de la semaine', '5/5' in pg.inner_text('.wkc'))
    check('ses chiffres de départ : 1 traction, 5 pompes, 3 dips, 3 km', pg.evaluate("[__SP.S.maxes.pl, __SP.S.maxes.pu, __SP.S.maxes.dips, __SP.S.maxes.km].join()") == '1,5,3,3')
    # vendredi : il a joué au foot à 5, pas couru
    tap(pg, '.strip .sd >> nth=4')
    check('fiche d’hier : compté fait automatiquement, Pas fait / Autre chose', 'Vendredi 4 décembre' in pg.inner_text('#sheet') and 'automatiquement' in pg.inner_text('#sheet') and pg.locator('#sheet [data-act="d-miss"]').count() == 1)
    tap(pg, '#sheet [data-act="d-change"]')
    check('corriger : toutes les séances + autre sport', pg.locator('#sheet .opt').count() == 8 and 'Foot à 5' in pg.inner_text('#sheet') and 'Basket' in pg.inner_text('#sheet'))
    tap(pg, '#sheet [data-alt="foot"]')
    check('foot vendredi : compte comme HIIT, la sortie longue passe à aujourd’hui', week(pg) == 'done:S3 done:S1 done:S4 done:S2 done:S4 catch:S5 rest:' and 'Sortie longue' in pg.inner_text('.hero') and 'déplacée' in pg.inner_text('.hero').lower(), week(pg))
    check('foot affiché dans la semaine', '⚽' in pg.inner_text('.strip .sd >> nth=4'))
    # mercredi : il n'y est pas allé
    tap(pg, '.strip .sd >> nth=2'); tap(pg, '#sheet [data-act="d-miss"]')
    check('mercredi « pas fait » : seul mercredi change', week(pg) == 'done:S3 done:S1 miss:S4 done:S2 done:S4 catch:S5 rest:', week(pg))
    reload(pg, '2026-12-05')
    check('après rechargement : rien n’a bougé', week(pg) == 'done:S3 done:S1 miss:S4 done:S2 done:S4 catch:S5 rest:', week(pg))
    tap(pg, '.strip .sd >> nth=2'); tap(pg, '#sheet [data-act="d-undo"]')
    check('mercredi « finalement fait » : la même séance revient', week(pg) == 'done:S3 done:S1 done:S4 done:S2 done:S4 catch:S5 rest:', week(pg))
    reload(pg, '2026-12-07')
    check('le lundi suivant : samedi compté fait (sortie longue), semaine 5/5, nouvelle semaine', week(pg, '2026-12-05') == 'done:S3 done:S1 done:S4 done:S2 done:S4 done:S5 rest:' and week(pg) == 'plan:S3 plan:S1 plan:S4 plan:S2 plan:S5 bonus:B rest:', week(pg, '2026-12-05'))
    check('aucune erreur JavaScript (1)', not pg.errs, pg.errs)

    # ---------- 2. Jeudi 10 décembre : pas aujourd'hui, changer, remettre ----------
    pg = page(seed('2026-12-10'))
    check('jeudi : Tirage à faire, 3/5', week(pg) == 'done:S3 done:S1 done:S4 plan:S2 plan:S5 bonus:B rest:' and 'Tirage' in pg.inner_text('.hero') and 'À faire' in pg.inner_text('.hero') and '3/5' in pg.inner_text('.wkc'), week(pg))
    check('4 boutons : voir, fait, pas aujourd’hui, changer', pg.locator('.hero [data-act="open"], .hero [data-act="d-done"], .hero [data-act="d-miss"], .hero [data-act="d-change"]').count() == 4)
    tap(pg, '.hero [data-act="d-miss"]')
    check('pas aujourd’hui : Tirage passe à samedi (rattrapage)', week(pg) == 'done:S3 done:S1 done:S4 miss:S2 plan:S5 catch:S2 rest:' and 'samedi' in toast(pg) and 'samedi' in pg.inner_text('.hero'), week(pg) + toast(pg))
    tap(pg, '.hero [data-act="d-undo"]')
    check('finalement j’y vais : retour au plan', week(pg) == 'done:S3 done:S1 done:S4 plan:S2 plan:S5 bonus:B rest:', week(pg))
    tap(pg, '.hero [data-act="d-change"]')
    sh = pg.inner_text('#sheet')
    check('changer : Sortie longue (Tirage passe à vendredi), 6e séance, repos, refaire, autre sport', pg.locator('#sheet .opt').count() == 9 and 'Tirage passe à vendredi' in sh and 'Refaire une séance' in sh and 'Repos aujourd’hui' in sh, sh)
    tap(pg, '#sheet [data-act="d-pick"][data-sid="S5"]')
    check('échange : sortie longue aujourd’hui, tirage demain', week(pg) == 'done:S3 done:S1 done:S4 plan:S5 catch:S2 bonus:B rest:' and 'Tirage passe à vendredi' in toast(pg) and 'Sortie longue' in pg.inner_text('.hero'), week(pg) + toast(pg))
    tap(pg, '.hero [data-act="d-change"]'); tap(pg, '#sheet [data-act="d-reset"]')
    check('revenir à la séance prévue', week(pg) == 'done:S3 done:S1 done:S4 plan:S2 plan:S5 bonus:B rest:', week(pg))
    tap(pg, '.hero [data-act="d-change"]'); tap(pg, '#sheet [data-act="d-pick"][data-sid="R"]')
    check('repos aujourd’hui : Tirage passe à samedi, pas de 6e séance', week(pg) == 'done:S3 done:S1 done:S4 rest: plan:S5 catch:S2 rest:', week(pg))
    tap(pg, '.hero [data-act="d-change"]'); tap(pg, '#sheet [data-act="d-pick"][data-again="1"][data-sid="S3"]')
    check('refaire les jambes en plus : Tirage reste à faire samedi', week(pg) == 'done:S3 done:S1 done:S4 bonus:S3 plan:S5 catch:S2 rest:' and 'en plus' in pg.inner_text('.hero').lower(), week(pg))
    tap(pg, '.hero [data-act="d-change"]'); tap(pg, '#sheet [data-act="d-reset"]')
    tap(pg, '.hero [data-act="d-done"]')
    check('fait d’une touche : 4/5, carte verte', week(pg) == 'done:S3 done:S1 done:S4 done:S2 plan:S5 bonus:B rest:' and 'Fait' in pg.inner_text('.hero .chip') and '4/5' in pg.inner_text('.wkc'), week(pg))
    tap(pg, '.hero [data-act="d-clear"]')
    check('annuler : retour à « à faire »', week(pg) == 'done:S3 done:S1 done:S4 plan:S2 plan:S5 bonus:B rest:', week(pg))
    check('aucune erreur JavaScript (2)', not pg.errs, pg.errs)

    # ---------- 3. La séance : 2 salles, supersets, cases, objectifs ----------
    tap(pg, '.hero [data-act="open"]')
    z = pg.eval_on_selector_all('#player .zone b', 'els => els.map(e => e.textContent)')
    check('séance : salle poids du corps puis salle machines', z == ['Salle poids du corps', 'Salle machines'], z)
    heads = pg.eval_on_selector_all('#player .blk h3 b', 'els => els.map(e => e.textContent)')
    check('séance Tirage : échauffement, 3 supersets, force dos, tapis, étirements', len(heads) == 7 and heads[1].startswith('Superset A') and heads[4] == 'Force dos' and heads[5] == 'Tapis incliné', heads)
    check('aucun minuteur, aucun bouton Démarrer', pg.locator('#player [data-act="go"], #player .timer').count() == 0 and 'Démarrer' not in pg.inner_text('#player'))
    supA = pg.inner_text('#player .blk.sup >> nth=0')
    check('superset A : 7 tours, traction 7 × 1 + dips 7 × 2, cases côte à côte', '7 tours' in supA and 'A1' in supA and 'A2' in supA and pg.locator('#player .blk.sup >> nth=0 >> .rrow').count() == 2 and pg.locator('#player .blk.sup >> nth=0 >> .sb').count() == 14, supA)
    check('objectifs calés sur ses chiffres : tractions 7 × 1, dips 7 × 2', pg.evaluate("__SP.Player.pl.blocks[1].ex.map(e => e.goal).join('|')") == '7 × 1|7 × 2')
    box = pg.locator('#player .blk.sup >> nth=0 >> .rrow >> nth=0 >> .sb')
    box.nth(0).click(); pg.wait_for_timeout(80)
    check('une touche = série faite au chiffre prévu', pg.evaluate("__SP.S.active.sets.chin.join()") == '1' and 'on' in pg.locator('#player .blk.sup >> nth=0 >> .rrow >> nth=0 >> .sb >> nth=0').get_attribute('class'))
    pg.locator('#player .blk.sup >> nth=0 >> .rrow >> nth=0 >> .sb >> nth=0').click(); pg.wait_for_timeout(80)
    tap(pg, '#player .sst [data-v="1"]')
    check('retoucher la case : + / − pour corriger', pg.evaluate("__SP.S.active.sets.chin.join()") == '2')
    tap(pg, '#player .blk.sup >> nth=0 >> [data-act="x-fill"]')
    check('« tout fait comme prévu » remplit les deux exercices', pg.evaluate("__SP.S.active.sets.chin.join() + '|' + __SP.S.active.sets.dips.join()") == '2,1,1,1,1,1,1|2,2,2,2,2,2,2')
    check('exercices sans ⭐ (v7) : une touche et un objectif du jour', pg.locator('#player .ex[data-x="aus"] .chk[data-tri]').count() == 1 and '🎯' in pg.inner_text('#player .ex[data-x="aus"]'))
    tap(pg, '#player .ex[data-x="aus"] [data-act="trk"]')
    check('☆ : je note aussi cet exercice', pg.locator('#player [data-b="S2:b2"] .rrow').count() == 1 and 'aus' in pg.evaluate("__SP.S.prefs.track6.join()"))
    tap(pg, '#player .ex[data-x="aus"] [data-act="trk"]')
    pg.fill('#player [data-in="kg"][data-x="latpull"]', '45'); tap(pg, '#player .ex[data-x="latpull"] [data-act="x-fill"]')
    tap(pg, '#player .painb')
    check('bouton douleur : consigne d’arrêt', '112' in pg.inner_text('#sheet') and pg.evaluate("getComputedStyle(document.querySelector('#sheet')).zIndex") == '50')
    tap(pg, '#sheet [data-act="close"]')
    tap(pg, '#player [data-act="p-finish"]')
    check('séance faite : 4/5, perfs enregistrées', '4/5' in pg.inner_text('#player') and pg.evaluate("JSON.stringify([__SP.S.loads.chin.reps, __SP.S.loads.dips.reps, __SP.S.loads.latpull.kg, __SP.S.loads.latpull.reps])") == '[[2,1,1,1,1,1,1],[2,2,2,2,2,2,2],45,[8,8,8,8]]', pg.evaluate("JSON.stringify(__SP.S.loads)"))
    check('« Mes chiffres » suit : 2 tractions d’affilée', pg.evaluate("__SP.S.maxes.pl") == 2)
    tap(pg, '#player [data-act="p-close"]')
    check('retour à l’accueil : jeudi fait', 'Fait' in pg.inner_text('.hero .chip') and week(pg) == 'done:S3 done:S1 done:S4 done:S2 plan:S5 bonus:B rest:')
    g = pg.evaluate("__SP.plan(['B'], '2026-12-12').blocks[1].ex.map(e => e.goal + ' / ' + e.last).join(' | ')")
    check('samedi : la traction progresse d’une rep, les dips en rappel', g.startswith('2 · 2 · 1 · 1 · 1 · 1 (+1) / 2 · 1 · 1 · 1 · 1 · 1 · 1') and g.endswith('| 6 × 2 / '), g)
    g = pg.evaluate("__SP.plan(['S2'], '2026-12-17').blocks[4].ex[0].goal")
    check('tirage vertical : 45 kg, +1 rep', g == '45 kg × 9 · 8 · 8 · 8 (+1)', g)
    tap(pg, '[data-act="tab"][data-tab="weight"]')
    pr = pg.inner_text('#tab-weight')
    check('onglet Progrès : mes perfs listées, aucune consigne sur les portions', 'Traction' in pr and 'Dips' in pr and 'Tirage vertical' in pr and 'portions' not in pr and pg.locator('#tab-weight .pcard').count() >= 8, pr)
    tap(pg, '[data-act="tab"][data-tab="food"]')
    check('onglet Assiette : toujours là', 'Ton assiette' in pg.inner_text('#tab-food') and pg.locator('#tab-food .meal').count() == 3)
    tap(pg, '[data-act="tab"][data-tab="home"]')
    check('aucune erreur JavaScript (3)', not pg.errs, pg.errs)

    # ---------- 4. Semaine, mois, jours à venir, aperçu ----------
    tap(pg, '[data-act="view"][data-v="semaine"]')
    check('vue semaine : 7 jours, statut sur chacun', pg.locator('.dlist .drow').count() == 7 and pg.locator('.dlist .drow .chip').count() == 7 and 'Cette semaine' in pg.inner_text('.navw'))
    tap(pg, '[data-act="wk-nav"][data-d="-1"]')
    check('semaine dernière : lundi 30 Jambes fait', 'Semaine dernière' in pg.inner_text('.navw') and 'Jambes' in pg.inner_text('.dlist .drow >> nth=0') and 'Fait' in pg.inner_text('.dlist .drow >> nth=0'))
    tap(pg, '[data-act="wk-nav"][data-d="-1"]')
    check('avant le programme : rien', 'Avant le début' in pg.inner_text('#tab-home') and pg.locator('.dlist .drow .chip').count() == 0)
    tap(pg, '[data-act="wk-nav"][data-d="0"]'); tap(pg, '[data-act="wk-nav"][data-d="1"]')
    check('semaine prochaine : la semaine type', pg.evaluate("__SP.weekOf('2026-12-14').days.map(x => x.kind + ':' + x.sids.join()).join(' ')") == 'plan:S3 plan:S1 plan:S4 plan:S2 plan:S5 bonus:B rest:')
    tap(pg, '.dlist .drow >> nth=0')
    check('jour à venir : contenu + changer, pas de bouton Fait', pg.locator('#sheet [data-act="preview"]').count() == 1 and pg.locator('#sheet [data-act="d-change"]').count() == 1 and pg.locator('#sheet [data-act="d-done"]').count() == 0)
    tap(pg, '#sheet [data-act="preview"]')
    check('aperçu d’une séance : lecture seule', 'Presse à cuisses' in pg.inner_text('#sheet') and pg.locator('#sheet .chk, #sheet .sb, #sheet input, #sheet [data-act="trk"]').count() == 0)
    tap(pg, '#sheet [data-act="close"]')
    tap(pg, '[data-act="view"][data-v="mois"]')
    check('vue mois : décembre, jours cliquables, total', 'Décembre 2026' in pg.inner_text('.navw') and pg.locator('.cal .md:not(.out)').count() == 31 and pg.locator('.cal .md.k-done').count() == 9 and 'séances faites' in pg.inner_text('.sum'), pg.inner_text('.sum'))
    tap(pg, '.cal .md.k-done >> nth=0')
    check('mois : un jour s’ouvre', 'Mardi 1 décembre' in pg.inner_text('#sheet'))
    tap(pg, '#sheet [data-act="close"]')
    tap(pg, '[data-act="mo-nav"][data-d="-1"]')
    check('mois précédent : novembre, lundi 30 fait', 'Novembre 2026' in pg.inner_text('.navw') and pg.locator('.cal .md.k-done').count() == 1)
    tap(pg, '[data-act="view"][data-v="jour"]')
    tap(pg, '[data-act="tab"][data-tab="weight"]'); tap(pg, '[data-act="maxes"]'); tap(pg, '#sheet [data-act="mx+"][data-k="pu"]'); tap(pg, '#sheet [data-act="mx-save"]'); tap(pg, '[data-act="tab"][data-tab="home"]')
    check('mes chiffres : modifiables', pg.evaluate("__SP.S.maxes.pu") == 6)
    check('aucune erreur JavaScript (4)', not pg.errs, pg.errs)

    # ---------- 5. Dimanche, autre sport, noter un jour passé ----------
    pg = page(seed('2026-12-13', ck={'2026-12-09': {'st': 'miss', 'sid': 'S4', 'at': 5}}))
    check('dimanche : repos, rien de planifié, HIIT rattrapé le samedi', week(pg) == 'done:S3 done:S1 miss:S4 done:S2 done:S5 done:S4 rest:' and 'Repos' in pg.inner_text('.hero') and pg.locator('.hero [data-act="open"]').count() == 0, week(pg))
    tap(pg, '.hero [data-act="d-add"]')
    check('dimanche : il peut quand même ajouter une séance ou un sport', pg.locator('#sheet .opt').count() >= 3 and 'Un sport plaisir' in pg.inner_text('#sheet') and pg.locator('#sheet [data-act="f-place"]').count() == 0)
    tap(pg, '#sheet [data-act="f-k"][data-k="autre"]'); pg.fill('#sheet [data-in="fname"]', 'Natation'); tap(pg, '#sheet [data-act="f-plus"]')
    check('natation le dimanche (v7) : sport plaisir en plus, le dimanche reste un repos', week(pg) == 'done:S3 done:S1 miss:S4 done:S2 done:S5 done:S4 rest:' and '+1' in pg.inner_text('.strip .sd >> nth=6') and 'Natation' in pg.inner_text('.hero .xacts'), week(pg))
    tap(pg, '.strip .sd >> nth=3'); tap(pg, '#sheet [data-act="open"]')
    check('noter les perfs d’un jour passé', 'Jeudi 10 décembre' in pg.inner_text('#player .phd'))
    tap(pg, '#player .blk.sup >> nth=0 >> [data-act="x-fill"]'); tap(pg, '#player [data-act="p-finish"]'); tap(pg, '#player [data-act="p-close"]')
    check('jour passé noté : la séance reste ce jour-là, perfs datées', week(pg).split(' ')[3] == 'done:S2' and pg.evaluate("__SP.S.hist.chin.list[0].d") == '2026-12-10' and pg.evaluate("Object.values(__SP.S.log).filter(e => e.date === '2026-12-10' && !e.del).length") == 1)
    check('aucune erreur JavaScript (5)', not pg.errs, pg.errs)

    # ---------- 5 bis. Cas rares : cases, séries incomplètes, charge oubliée, « pas fait » sur un autre sport ou un dimanche ----------
    pg = page(seed('2026-12-08'))
    tap(pg, '.hero [data-act="open"]')
    tap(pg, '#player [data-b="S1:b1"] [data-act="set-add"]')
    check('« + un tour » : une case de plus sur chaque exercice noté du superset', pg.locator('#player [data-b="S1:b1"] .sb').count() == 7)
    for i in range(3): tap(pg, '#player [data-b="S1:b1"] .sb >> nth=%d' % i)
    tap(pg, '#player [data-b="S1:b1"] .sb >> nth=2'); tap(pg, '#player .sst [data-act="set-clr"]')
    check('effacer une case', pg.evaluate("__SP.S.active.sets.dips.join()") == '2,2')
    tap(pg, '#player .ex[data-x="bench"] [data-act="x-fill"]')
    tap(pg, '#player [data-act="p-finish"]'); tap(pg, '#player [data-act="p-close"]')
    L = pg.evaluate("JSON.stringify([__SP.S.loads.dips, __SP.S.loads.bench].map(x => [x.reps, x.kg, x.full]))")
    check('séries incomplètes et charge non saisie : enregistrées telles quelles', L == '[[[2,2],0,false],[[6,6,6,6],null,true]]', L)
    g = pg.evaluate("[__SP.plan(['S2'], '2026-12-10').blocks[1].ex[1].goal, __SP.plan(['S1'], '2026-12-15').blocks[4].ex[0].goal].join(' | ')")
    check('la fois suivante : dips à refaire en entier, développé couché +1 rep sans inventer de charge', g == '7 × 2 · toutes les séries cette fois | 7 · 6 · 6 · 6 (+1)', g)
    reload(pg, '2026-12-12')
    tap(pg, '.hero [data-act="d-change"]'); tap(pg, '#sheet [data-alt="foot"]')
    check('autre sport aujourd’hui : jour fait', week(pg).split(' ')[5] == 'done:S4' and 'Foot' in pg.inner_text('.hero'), week(pg))
    reload(pg, '2026-12-13')
    tap(pg, '.strip .sd >> nth=5'); tap(pg, '#sheet [data-act="d-miss"]')
    check('« pas fait » sur un jour de foot : c’est la 6e séance prévue qui n’a pas été faite', week(pg).split(' ')[5] == 'miss:B', week(pg))
    tap(pg, '.hero [data-act="d-add"]'); tap(pg, '#sheet [data-act="x-add"][data-sid="B"]')
    check('dimanche (v7) : la 6e séance s’ouvre comme séance en plus', 'Séance en plus' in pg.inner_text('#player .phd') and pg.evaluate("__SP.S.active.extra") is True)
    tap(pg, '#player [data-act="p-finish"]'); tap(pg, '#player [data-act="p-close"]')
    check('dimanche : 6e séance comptée, le dimanche reste un repos', week(pg).split(' ')[6] == 'rest:' and pg.evaluate("__SP.weekOf().days[6].extra.join()") == 'B' and pg.evaluate("__SP.weekOf().bonusDone") and 'en plus' in pg.inner_text('.hero .xacts'), week(pg))
    reload(pg, '2026-12-14')
    tap(pg, '[data-act="view"][data-v="semaine"]'); tap(pg, '[data-act="wk-nav"][data-d="-1"]'); tap(pg, '.dlist .drow >> nth=6'); tap(pg, '#sheet [data-act="x-del"]')
    check('retirer la séance en plus du dimanche : il redevient un simple repos', week(pg, '2026-12-13').split(' ')[6] == 'rest:' and pg.evaluate("__SP.weekOf('2026-12-13').days[6].extra.length") == 0 and not pg.evaluate("__SP.weekOf('2026-12-13').bonusDone") and week(pg, '2026-12-13').startswith('done:S3 done:S1 done:S4 done:S2 done:S5 miss:B'), week(pg, '2026-12-13'))
    check('aucune erreur JavaScript (5 bis)', not pg.errs, pg.errs)

    # ---------- 5 ter. Compte : fusion avec le serveur, puis jours passés figés et renvoyés ----------
    remote = {'v': 4, 'profile': PROFILE, 'profileAt': 5, 'log': dict(entry('S2', '2026-12-08', manual=True, at=50)), 'loads': {'chin': {'kg': 0, 'reps': [2, 2, 1, 1, 1, 1, 1], 'at': 60}}, 'best': {}, 'ck': {'2026-12-07': {'st': 'miss', 'sid': 'S3', 'at': 40}},
              'maxes': {'pl': 2, 'pu': 6, 'dips': 3, 'km': 3, 'at': 99999999999999}, 'level': {'n': 1, 'start': '2026-11-30', 'test': 12, 'hist': [], 'at': 2}, 'hist': {}}
    fake = """
      localStorage.setItem('stayclean-agenda-v1', JSON.stringify({ settings: { sync: { url: 'https://abc.supabase.co', anonKey: 'k'.repeat(40) } }, cpt: { profil: { prenom: 'Mohamed' } } }));
      localStorage.setItem('sb-abc-auth-token', JSON.stringify({ user: { id: 'u1' } }));
      window.__UP = [];
      window.supabase = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: { user: { id: 'u1' } } } }) },
        from: () => { const q = { f: {}, select() { return q; }, eq(k, v) { q.f[k] = v; return q; }, like(k, v) { q.f[k + '~'] = v; return q; },
            then(res) { res({ error: null, data: q.f['id~'] ? [] : (q.f.kind === 'settings' ? [{ kind: 'settings', id: 'sport', data: %s, deleted: false }] : []) }); },
            upsert: async (row) => { window.__UP.push(row); return { error: null }; } }; return q; } }) };
    """ % json.dumps(remote)
    pg = page(seed('2026-12-10') + fake); pg.wait_for_timeout(1700)
    check('compte : données du serveur fusionnées, « pas fait » du lundi respecté, mardi noté ailleurs gardé', week(pg) == 'miss:S3 done:S2 done:S4 catch:S3 plan:S5 catch:S1 rest:' and pg.evaluate("__SP.Acc.state") == 'sync', week(pg))
    up = pg.evaluate("window.__UP.filter(r => r.kind === 'settings' && r.id === 'sport').map(r => Object.keys(r.data.log).sort().join())")
    check('compte : les jours figés sont renvoyés au serveur, sans séance devinée là où il a parlé', len(up) >= 1 and 'a-2026-12-09' in up[-1] and 'a-2026-11-30' in up[-1] and pg.evaluate("['2026-12-07', '2026-12-08'].every(d => !__SP.S.log['a-' + d] || __SP.S.log['a-' + d].del)"), up)
    check('compte : ses chiffres et ses perfs du serveur sont repris', pg.evaluate("__SP.S.maxes.pl") == 2 and pg.evaluate("__SP.S.loads.chin.reps.join()") == '2,2,1,1,1,1,1')
    check('carte de l’agenda : résumé écrit', json.loads(pg.evaluate("localStorage.getItem('sp.summary.v1')") or '{}').get('k') == 'go')
    check('aucune erreur JavaScript (5 ter)', not pg.errs, pg.errs)

    # ---------- 6. Programme : contenu, semaines allégées, course, test ----------
    pg = page(seed('2026-12-07'))
    S = pg.evaluate("['S3','S1','S4','S2','S5','B'].map(id => { const pl = __SP.plan([id], '2026-12-07'); return { id, z: pl.blocks.map(b => b.z), sup: pl.blocks.filter(b => b.sup).length, ex: [].concat(...pl.blocks.filter(b => b.t === 'force').map(b => b.ex.map(e => e.id))), tapis: pl.blocks.filter(b => b.t === 'tapis').length, m: __SP.menuOf(pl) }; })")
    check('chaque séance : salle 1 puis salle 2, sans retour', all(s['z'] == sorted(s['z']) and 1 in s['z'] and 2 in s['z'] for s in S), [s['z'] for s in S])
    check('chaque séance : au moins un superset et le tapis incliné à la fin', all(s['sup'] >= 1 and s['tapis'] == 1 for s in S), [(s['id'], s['sup'], s['tapis']) for s in S])
    allx = [x for s in S for x in s['ex']]
    check('abdos et obliques 4 jours par semaine', sum(1 for s in S if any(x in s['ex'] for x in ['knee', 'plank', 'deadbug', 'sidepl', 'twist', 'bicy', 'hollow'])) >= 3 and 'sidepl' in allx and 'twist' in allx)
    check('tractions 4 jours, dips 3 jours, pompes 3 jours', sum(1 for s in S if 'chin' in s['ex'] or 'chinr' in s['ex']) == 4 and sum(1 for s in S if 'dips' in s['ex'] or 'dipsr' in s['ex']) == 3 and sum(1 for s in S if 'pushup' in s['ex'] or 'pushr' in s['ex']) == 3)
    check('développé couché avec charge à noter', pg.evaluate("__SP.plan(['S1'], '2026-12-08').blocks.find(b => b.z === 2).ex[0].id") == 'bench')
    check('résumé par salle', S[0]['m']['z1'] == 'sauts · 2 supersets' and S[0]['m']['z2'].startswith('2 exercices · 1 superset · tapis incliné'), S[0]['m'])
    r = pg.evaluate("[2, 3, 4, 8, 11, 12, 13, 24, 36, 48].map(w => __SP.longKm(w)).join()")
    check('sortie longue : 3 km → 6 (sem. 12) → 10 (24) → 15 (36) → 20 (48), semaines 4 et 8 allégées', r == '3,3.5,3,4,6,6,6.5,10,15,20', r)
    check('v7 : 5,5 km en semaine 9 et 6 km en semaine 10 (la semaine du test)', pg.evaluate("[__SP.longKm(9), __SP.longKm(10)].join()") == '5.5,6')
    g = pg.evaluate("[__SP.plan(['S4'], '2026-12-09').blocks.find(b => b.t === 'run').goal.goal, __SP.plan(['S5'], '2026-12-11').blocks.find(b => b.t === 'run').goal.goal + ' ' + __SP.plan(['S5'], '2026-12-11').blocks.find(b => b.t === 'run').goal.how]")
    check('semaine 2 : fractionné en côte 6 × 1 min, sortie 3 km en course/marche', g[0] == '6 × (1 min de course en côte, 2 min de marche)' and g[1] == '3 km 2 min de course, 1 min de marche', g)
    d = pg.evaluate("(() => { const a = __SP.plan(['S2'], '2026-12-10'); const b = __SP.plan(['S2'], '2026-12-24'); return [a.deload, a.blocks[1].n, b.deload, b.blocks[1].n, b.blocks[4].ex[0].n, a.blocks[4].ex[0].n].join(); })()")
    check('semaine 4 allégée : 5 tours au lieu de 7, 3 séries au lieu de 4', d == 'false,7,true,5,3,4', d)
    reload(pg, '2027-02-18')
    tap(pg, '.hero [data-act="open"]')
    check('semaine 12 : test de niveau dans la séance', 'Test de niveau' in pg.inner_text('#player') and pg.locator('#player [data-in="test"]').count() == 1)
    tap(pg, '#player [data-act="p-quit"]')
    check('quitter la séance sans la finir : rien de perdu, pas de fenêtre', pg.locator('#player').is_hidden() and pg.evaluate("!!__SP.S.active"))
    check('aucune erreur JavaScript (6)', not pg.errs, pg.errs)

    # ---------- 7. Reprise de ses données v5.2 ----------
    old = {'loads': {'S2:chin': {'kg': 0, 'reps': [1, 1, 1, 1, 1, 1, 1], 'at': 9}, 'S1:dips': {'kg': 20, 'reps': [3, 3, 2, 2], 'at': 9}, 'S1:defpush': {'kg': 0, 'reps': [5, 4, 4, 3], 'at': 9}},
           'hist': {'S2:chin': {'list': [{'d': '2026-12-03', 'kg': 0, 'reps': [1, 1, 1, 1, 1, 1, 1]}], 'at': 9}}, 'best': {'S2:chin': {'reps': 1, 'at': 9}},
           'log': dict(entry('S2', '2026-12-04', manual=True)), 'ck': {'2026-12-02': {'st': 'miss', 'sid': 'S4', 'at': 3}, '2026-12-03': {'st': 'swap', 'sid': 'S2', 'at': 3}},
           'prefs': {'v4': True, 'v41': True, 'view': 'semaine', 'track': ['S1:dips'], 'trackFrom': '2026-12-01'},
           'active': {'v4': True, 'id': 'l-2026-12-05-zz', 'sids': ['B'], 'date': '2026-12-05', 'startedAt': 1, 'ok': {'B:chin': True}, 'reps': {}, 'kg': {}, 'sets': {'B:chin': [1, 1, 1]}, 'km': '', 'runReps': '', 'test': {}}}
    pg = page(seed('2026-12-05', **old))
    check('reprise : semaine cohérente, Jambes lundi, « pas fait » de mercredi respecté, aucune séance en double', week(pg) == 'done:S3 done:S1 miss:S4 done:S4 done:S2 catch:S5 rest:', week(pg))
    check('reprise : perfs v5 conservées sous le nouvel exercice', pg.evaluate("JSON.stringify([__SP.S.loads.chin.reps, __SP.S.loads.dips.reps, __SP.S.loads.dips.kg, __SP.S.loads.pushup.reps, __SP.S.hist.chin.list.length, __SP.S.best.chin.reps])") == '[[1,1,1,1,1,1,1],[3,3,2,2],0,[5,4,4,3],1,1]')
    check('reprise : séance en cours du matin gardée (cases déjà cochées)', pg.evaluate("__SP.S.active && __SP.S.active.sets.chin.join()") == '1,1,1')
    check('mise à jour : « ce qui a changé » montré une seule fois', 'Ce qui a changé' in pg.inner_text('#sheet') and pg.locator('#sheet .tour1').count() == 5)
    tap(pg, '#sheet [data-act="tour-ok"]'); reload(pg, '2026-12-05')
    check('après « C’est parti » : plus jamais montré', pg.locator('#sheet').is_hidden())
    check('reprise : l’appli s’ouvre sur Aujourd’hui, aucune erreur', pg.locator('.hero').count() == 1 and pg.locator('.strip').count() == 1 and not pg.errs, pg.errs)

    # ---------- 8. Lien ami, premier lancement ----------
    pg = page("window.__SP_TODAY='2026-12-09'; if (!sessionStorage.getItem('seeded')) { localStorage.clear(); localStorage.setItem('sp.state.v1', JSON.stringify({ prefs: { tour6: true } })); sessionStorage.setItem('seeded', '1'); }", URL + '?ami=Sam')
    check('lien ami : profil à remplir', pg.locator('#sheet [data-form="profile"]').count() == 1 and pg.input_value('#sheet [name="name"]') == 'Sam')
    pg.fill('#sheet [name="startKg"]', '80'); pg.fill('#sheet [name="goalKg"]', '75'); pg.fill('#sheet [name="heightCm"]', '178'); pg.fill('#sheet [name="age"]', '30'); pg.click('#sheet [type="submit"]'); pg.wait_for_timeout(200)
    check('ami qui commence un mercredi : rien à rattraper avant', week(pg) == 'none: none: plan:S4 plan:S2 plan:S5 bonus:B rest:' and 'HIIT' in pg.inner_text('.hero'), week(pg))
    check('aucune erreur JavaScript (8)', not pg.errs, pg.errs)

    # ---------- 9. Audit technique : dessins, mise en page, version ----------
    pg = page(seed('2026-12-10'))
    slugs = pg.evaluate("Object.keys(SP_DATA.wg)")
    bad = []
    for sl in slugs:
        for f in (1, 2):
            try:
                with urllib.request.urlopen(BASE + 'sport/img/%s-%d.svg' % (sl, f)) as r: body = r.read().decode('utf-8')
                if '#23405A' not in body or 'fill="#fff"' in body: bad.append(sl + ' couleur')
            except Exception as e: bad.append('%s-%d %s' % (sl, f, e))
    check('les %d dessins existent, en bleu nuit' % len(slugs), not bad and len(slugs) >= 50, bad[:5])
    used = pg.evaluate("(() => { const u = new Set(); SP_DATA.sessions.forEach(s => { u.add(s.pic); s.blocks.forEach(b => (b.ex || []).concat(b.items || [], b.st || []).forEach(x => u.add(x.pic))); }); return [...u].filter(x => !SP_DATA.wg[x]); })()")
    check('chaque exercice a son dessin', used == [], used)
    tap(pg, '.hero [data-act="open"]'); pg.wait_for_timeout(500)
    im = pg.evaluate("(() => { const a = [...document.querySelectorAll('#player .wg img')]; a.forEach(i => i.scrollIntoView()); return a.length; })()"); pg.wait_for_timeout(700)
    imgs = pg.evaluate("[...document.querySelectorAll('#player .wg img')].map(i => [i.getAttribute('src'), i.complete && i.naturalWidth > 0])")
    check('dessins de la séance chargés, adresse versionnée (plus de vieux dessin en cache)', im > 20 and all('?v=' in s and okk for s, okk in imgs), [x for x in imgs if not x[1]][:3])
    ov = pg.evaluate("[...document.querySelectorAll('#player *')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'visible' && e.clientWidth > 0).map(e => e.className).slice(0, 5)")
    check('séance : rien ne dépasse en largeur', pg.evaluate("document.querySelector('#player').scrollWidth <= 390") and not ov, ov)
    small = pg.evaluate("[...document.querySelectorAll('#player button')].filter(b => { const r = b.getBoundingClientRect(); return r.width > 0 && (r.height < 36 || r.width < 36); }).map(b => b.className + ':' + Math.round(b.getBoundingClientRect().width) + 'x' + Math.round(b.getBoundingClientRect().height)).slice(0, 6)")
    check('séance : boutons assez grands pour le pouce', not small, small)
    tap(pg, '#player [data-act="p-quit"]')
    for v in ['jour', 'semaine', 'mois']:
        tap(pg, '[data-act="view"][data-v="%s"]' % v)
        pg.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)"); pg.wait_for_timeout(120)
        gap = pg.evaluate("(() => { const els = [...document.querySelectorAll('#tab-home > *, #tab-home .dlist > *')].filter(e => e.getBoundingClientRect().height > 0); const last = Math.max(...els.map(e => e.getBoundingClientRect().bottom)); return Math.round(document.querySelector('.nav').getBoundingClientRect().top - last); })()")
        check('vue %s : rien de caché derrière la barre du bas (%d px de marge)' % (v, gap), gap >= 16, gap)
        wide = pg.evaluate("document.documentElement.scrollWidth")
        check('vue %s : pas de défilement horizontal' % v, wide <= 390, wide)
    tap(pg, '[data-act="view"][data-v="jour"]')
    check('version : fichier version.json = version de l’appli', pg.evaluate("fetch('sport/version.json').then(r => r.json()).then(j => j.v === __SP.VER)"))
    html = urllib.request.urlopen(URL).read().decode('utf-8')
    check('page : thème clair, plus de police inutile, fichiers versionnés', 'content="light"' in html and 'anton' not in html and html.count('?v=12') == 5 and 'sport/photos.js' in html and 'pics.css' not in html)
    check('aucune erreur JavaScript (9)', not pg.errs, pg.errs)
    br.close()

print('\n%d OK, %d échec(s)' % (ok, len(fails)))
if fails: print('ÉCHECS :', fails); sys.exit(1)
