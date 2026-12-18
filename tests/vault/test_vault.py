"""Banc d'essai de Vault — données fictives uniquement, aucun serveur réel.
python3 tests/vault/test_vault.py  (sert le dépôt sur http://localhost:8765)"""
import json, os, re, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.environ.get('VAULT_SHOTS', '/tmp/vault-shots')
os.makedirs(OUT, exist_ok=True)
PORT = 8765
URL = f'http://localhost:{PORT}/vault.html'
PW = 'Fictif-Coffre-Essai-2026!Zq'          # mot de passe de test, fictif
PW2 = 'Nouveau-Fictif-Essai-77#Kp'
SECRET = 'Valeur-Fictive-Secrete-9!x'
checks, fails = 0, []

def ok(cond, msg):
    global checks
    checks += 1
    if not cond:
        fails.append(msg); print('ÉCHEC :', msg)

def shot(page, name):
    page.wait_for_timeout(350)
    page.screenshot(path=f'{OUT}/{name}.png')

srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)
errors = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={'width': 1440, 'height': 900}, color_scheme='dark')
        ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=f'http://localhost:{PORT}')
        page = ctx.new_page()
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and 'supabase' not in m.text.lower() and 'jsdelivr' not in m.text and 'ERR_' not in m.text else None)
        page.on('pageerror', lambda e: (errors.append('pageerror: ' + str(e)), print('PAGEERROR', e)))
        page.goto(URL)
        page.wait_for_selector('[data-act=setup]')
        shot(page, '01-creation-ordi-sombre')

        # --- Création
        page.click('[data-act=setup]')
        page.fill('form[data-form=setup] input[name=pw]', 'azerty123')
        page.fill('form[data-form=setup] input[name=pw2]', 'azerty123')
        page.click('form[data-form=setup] button[type=submit]')
        ok(page.locator('.form__err').is_visible() and page.locator('[data-weak-ok]').count() == 1, 'mot de passe faible : avertissement + case à cocher')
        page.fill('form[data-form=setup] input[name=pw]', PW)
        page.fill('form[data-form=setup] input[name=pw2]', PW)
        shot(page, '02-creation-mot-de-passe')
        page.click('form[data-form=setup] button[type=submit]')
        page.wait_for_selector('[data-reckey]', timeout=20000)
        rk = '-'.join(page.locator('[data-reckey] span').all_inner_texts())
        ok(re.fullmatch(r'([A-Z2-9]{5}-){7}[A-Z2-9]{5}', rk) is not None, 'clé de secours au bon format')
        shot(page, '03-cle-de-secours')
        ok(page.locator('[data-act=rec-done]').is_disabled(), 'bouton bloqué tant que la clé n’est pas confirmée')
        page.check('[data-rec-ok]')
        page.click('[data-act=rec-done]')
        page.wait_for_selector('.sb')
        ok(page.locator('.lrow').count() == 31, f'31 comptes préparés (vu {page.locator(".lrow").count()})')
        shot(page, '04-coffre-ordi-sombre')

        # --- Rien en clair hors mémoire
        st = page.evaluate("""async () => { const db = await new Promise(r => { const q = indexedDB.open('stayclean-vault'); q.onsuccess = () => r(q.result); });
            const env = await new Promise(r => { const t = db.transaction('kv').objectStore('kv').get('env|local'); t.onsuccess = () => r(t.result); });
            return { env: JSON.stringify(env), ls: JSON.stringify(Object.assign({}, localStorage)), ss: JSON.stringify(Object.assign({}, sessionStorage)), url: location.href }; }""")
        ok('IONOS' not in st['env'] and 'WordPress' not in st['env'], 'IndexedDB : aucun nom de compte en clair')
        ok(PW not in st['env'] and PW not in st['ls'], 'mot de passe maître jamais stocké')
        ok('IONOS' not in st['ls'] and 'vault' not in st['ls'].lower().replace('vault.theme', ''), 'localStorage : rien du coffre')
        ok(st['ss'] == '{}', 'sessionStorage vide')

        # --- Compléter IONOS
        page.click('.lrow:has-text("IONOS")')
        page.wait_for_selector('.det__todo')
        shot(page, '05-fiche-a-completer')
        page.click('.det__todo [data-act=edit]')
        page.fill('[name="f:customerNo"]', 'DEMO-000111')
        page.fill('[name="f:orderNo"]', 'CMD-FICTIVE-42')
        page.fill('[name="f:email"]', 'demo@exemple.be')
        page.fill('[name="f:password"]', SECRET)
        page.fill('[name="f:domains"]', 'exemple-demo.be')
        page.fill('[name="f:price"]', '96,00')
        page.select_option('[name="f:cycle"]', 'Annuelle')
        renew = time.strftime('%Y-%m-%d', time.localtime(time.time() + 6 * 86400))
        page.fill('[name="f:renewal"]', renew)
        page.select_option('[name="f:twofa"]', 'Application')
        page.select_option('[data-addfield]', 'custom:text')
        page.fill('.crow__l', 'Contrat')
        page.fill('.crow input[name^="cv:"]', 'Hébergement pro (fictif)')
        shot(page, '06-formulaire-ionos')
        page.click('form[data-form=item] button[type=submit]')
        page.wait_for_selector('.frow[data-k=customerNo]', timeout=10000)
        ok(SECRET not in page.inner_text('.det'), 'mot de passe masqué par défaut')
        ok(page.locator('.frow[data-k=customerNo] .fv').inner_text() == 'DEMO-000111', 'numéro client affiché'); ok(page.locator('.frow--missing').count() == 1, 'champs vides repliés')
        shot(page, '07-fiche-ionos')
        page.click('.frow[data-k=password] [data-act=reveal]')
        ok(SECRET in page.locator('.frow[data-k=password] .fv').inner_text(), 'Afficher révèle le mot de passe')
        shot(page, '08-mot-de-passe-affiche')
        page.click('.frow[data-k=password] [data-act=hide]')
        ok(SECRET not in page.inner_text('.det'), 'Masquer')
        page.click('.frow[data-k=password] [data-act=copy]')
        page.wait_for_timeout(200)
        ok(page.evaluate('navigator.clipboard.readText()') == SECRET, 'Copier')
        st = page.evaluate("""async () => { await new Promise(r => setTimeout(r, 400)); const db = await new Promise(r => { const q = indexedDB.open('stayclean-vault'); q.onsuccess = () => r(q.result); });
            return await new Promise(r => { const t = db.transaction('kv').objectStore('kv').get('env|local'); t.onsuccess = () => r(JSON.stringify(t.result)); }); }""")
        ok(SECRET not in st and 'DEMO-000111' not in st, 'après enregistrement : toujours chiffré')

        # --- Un seul mot de passe affiché à la fois
        page.click('.lrow:has-text("Apple")')
        page.click('.det [data-act=edit]')
        page.fill('[name="f:password"]', SECRET)  # réutilisé exprès
        page.click('form[data-form=item] button[type=submit]')
        page.wait_for_timeout(300)
        ok(page.locator('.lrow:has-text("Apple") .adot--red').count() == 1, 'mot de passe réutilisé signalé')

        # --- Espace DAWS + Instagram
        page.click('.lrow:has-text("Instagram")')
        page.click('.det [data-act=edit]')
        page.select_option('form[data-form=item] [name=space]', 'daws')
        page.fill('[name="f:username"]', '@compte.fictif')
        page.click('form[data-form=item] button[type=submit]')
        page.wait_for_timeout(300)

        # --- Recherche locale
        s = lambda q: page.evaluate('q => window.__vault.search(q)', q)
        ok(s('mon hébergement')[:1] == ['IONOS'], f'« mon hébergement » → IONOS ({s("mon hébergement")[:3]})')
        ok('IONOS' in s('domaine StayClean')[:2], f'« domaine StayClean » ({s("domaine StayClean")[:3]})')
        ok(s('Instagram DAWS')[:1] == ['Instagram'], f'« Instagram DAWS » ({s("Instagram DAWS")})')
        ok(s('compte Apple')[:1] == ['Apple'], f'« compte Apple » ({s("compte Apple")[:3]})')
        r = s('mon compte publicitaire')
        ok(set(r[:2]) == {'Google Ads', 'Meta Business'}, f'« mon compte publicitaire » ({r[:3]})')
        ok(s('numéro client IONOS')[:1] == ['IONOS'], f'« numéro client IONOS » ({s("numéro client IONOS")})')
        ok(s('instgram')[:1] == ['Instagram'], 'faute de frappe tolérée')

        mod = 'Meta' if sys.platform == 'darwin' else 'Control'
        page.keyboard.press(f'{mod}+k')
        page.wait_for_selector('.pal')
        page.keyboard.type('numéro client IONOS')
        page.wait_for_timeout(200)
        ok('DEMO-000111' in page.inner_text('.pal__res'), 'palette : le numéro client apparaît directement')
        shot(page, '09-recherche-cmdk')
        page.keyboard.press('Enter')
        page.wait_for_timeout(300)
        ok(page.evaluate('navigator.clipboard.readText()') == 'DEMO-000111', 'Entrée copie le numéro client')
        ok(page.locator('.frow.is-intent[data-k=customerNo]').count() == 1, 'le champ demandé est mis en avant')

        # --- Tri et filtres
        page.click('[data-act=sort][data-sort=space]')
        ok(page.locator('.list__group').count() >= 3, 'classement par entreprise')
        shot(page, '10-tri-entreprise')
        page.click('[data-act=sort][data-sort=alpha]')
        page.click('[data-act=space][data-space=daws]')
        ok(page.locator('.lrow').count() == 1, 'espace DAWS')
        page.click('[data-act=clear-filter]')
        page.click('[data-act=cat][data-cat=ai]')
        ok(page.locator('.lrow').count() == 4, 'catégorie IA (ChatGPT, Claude, Gemini, Higgsfield)')
        page.click('[data-act=cat][data-cat=ai]')

        # --- Favoris, corbeille
        page.click('.lrow:has-text("IONOS")'); page.click('.det [data-act=fav]')
        page.click('[data-act=nav][data-nav=fav]')
        ok(page.locator('.lrow').count() == 1, 'favoris')
        page.click('[data-act=nav][data-nav=all]')
        page.click('.lrow:has-text("Lightroom")'); page.click('.det [data-act=trash]')
        ok(page.locator('.lrow').count() == 30, 'mis à la corbeille')
        page.click('[data-act=nav][data-nav=trash]')
        ok(page.locator('.lrow').count() == 1, 'corbeille')
        page.click('.lrow'); page.click('.det [data-act=restore]')
        page.click('[data-act=nav][data-nav=all]')
        ok(page.locator('.lrow').count() == 31, 'restauré')

        # --- Ajout d'un abonnement et d'une note
        page.click('[data-act=add]')
        page.wait_for_selector('.tpls')
        shot(page, '11-ajouter')
        page.click('[data-act=pick-svc][data-svc=spotify]')
        page.wait_for_selector('form[data-form=item]')
        page.click('.sheet__head [data-act=close]'); page.wait_for_timeout(250)
        page.click('[data-act=add]'); page.click('[data-act=pick-tpl][data-tpl=note]')
        page.fill('form[data-form=item] [name=title]', 'Note fictive')
        page.fill('[name="f:content"]', 'Contenu fictif confidentiel')
        page.click('form[data-form=item] button[type=submit]')
        page.wait_for_timeout(300)
        ok(page.locator('.lrow:has-text("Note fictive")').count() == 1, 'note sécurisée ajoutée')
        page.click('.lrow:has-text("Spotify")'); page.click('.det [data-act=edit]')
        page.fill('[name="f:price"]', '11,99'); page.select_option('[name="f:cycle"]', 'Mensuelle')
        page.fill('[name="f:renewal"]', time.strftime('%Y-%m-%d', time.localtime(time.time() + 2 * 86400)))
        page.click('form[data-form=item] button[type=submit]'); page.wait_for_timeout(300)

        # --- Pages
        page.click('[data-act=nav][data-nav=subs]')
        page.wait_for_selector('.kpis')
        tot = page.locator('.kpi').first.inner_text()
        ok('19,99' in tot.replace('\u202f', ' ').replace('\xa0', ' '), f'total mensuel 8 + 11,99 ({tot})')
        shot(page, '12-abonnements')
        page.click('[data-act=nav][data-nav=security]')
        page.wait_for_selector('.sec__score')
        shot(page, '13-sante')
        page.click('[data-act=generator]')
        g1 = page.locator('[data-gen-out]').text_content()
        page.click('[data-act=gen-again]')
        ok(g1 != page.locator('[data-gen-out]').text_content() and len(g1) == 20, 'générateur aléatoire')
        page.click('[data-act=gen-mode][data-mode=phrase]')
        ok(page.locator('[data-gen-out]').text_content().count('-') == 6, 'phrase de passe 7 mots')
        shot(page, '14-generateur')
        page.click('.sheet__head [data-act=close]'); page.wait_for_timeout(250)
        page.click('[data-act=nav][data-nav=settings]')
        shot(page, '15-parametres')

        # --- Verrouillage
        page.keyboard.press(f'{mod}+Shift+l')
        page.wait_for_selector('.lock__title:has-text("Bienvenue Mohamed")')
        ok(page.locator('#shell').inner_html() == '', 'verrouillé : plus rien du coffre dans la page')
        shot(page, '16-verrouillage-ordi')
        page.fill('input[name=pw]', 'faux-mot-de-passe')
        page.click('.lock__form button[type=submit]')
        page.wait_for_selector('.lock__err:not([hidden])')
        page.fill('input[name=pw]', PW)
        page.click('.lock__form button[type=submit]')
        page.wait_for_selector('.sb', timeout=20000)
        page.click('[data-act=nav][data-nav=security]')
        ok('Tentatives de mot de passe refusées' in page.inner_text('.activity'), 'échec journalisé après ouverture')

        # --- Rechargement : données conservées
        page.reload(); page.wait_for_selector('input[name=pw]')
        page.fill('input[name=pw]', PW); page.click('.lock__form button[type=submit]')
        page.wait_for_selector('.sb', timeout=20000)
        ok(page.locator('.lrow').count() == 32, 'persistant après rechargement')

        # --- Clé de secours
        page.click('[data-act=lock]'); page.wait_for_selector('[data-act=recovery]')
        page.click('[data-act=recovery]')
        page.fill('form[data-form=recover] [name=rk]', rk.lower().replace('-', ' '))
        page.fill('form[data-form=recover] [name=pw]', PW2); page.fill('form[data-form=recover] [name=pw2]', PW2)
        page.click('form[data-form=recover] button[type=submit]')
        page.wait_for_selector('[data-reckey]', timeout=20000)
        page.check('[data-rec-ok]'); page.click('[data-act=rec-done]')
        page.click('[data-act=lock]'); page.wait_for_selector('input[name=pw]')
        page.fill('input[name=pw]', PW); page.click('.lock__form button[type=submit]')
        page.wait_for_selector('.lock__err:not([hidden])')
        page.fill('input[name=pw]', PW2); page.click('.lock__form button[type=submit]')
        page.wait_for_selector('.sb', timeout=20000)
        ok(True, 'nouveau mot de passe après la clé de secours')

        # --- Export chiffré
        page.click('[data-act=nav][data-nav=settings]')
        with page.expect_download() as dl:
            page.click('[data-act=export]')
            page.fill('form[data-form=reauth] [name=pw]', PW2)
            page.click('form[data-form=reauth] button[type=submit]')
        exp = open(dl.value.path()).read()
        ok('stayclean-vault-export' in exp and SECRET not in exp and 'IONOS' not in exp, 'export chiffré')

        # --- Clair
        page.click('[data-act=nav][data-nav=all]')
        page.select_option if False else None
        page.evaluate("() => { document.documentElement.dataset.theme = 'light'; }")
        page.click('.lrow:has-text("IONOS")')
        shot(page, '17-ordi-clair')
        page.click('[data-act=nav][data-nav=subs]'); shot(page, '18-abonnements-clair')
        page.click('[data-act=nav][data-nav=security]'); shot(page, '19-sante-clair')
        ctx.close()

        # --- Mobile (iPhone), démo puis vrai coffre
        for scheme in ('dark', 'light'):
            m = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, color_scheme=scheme)
            mp = m.new_page()
            mp.on('pageerror', lambda e: errors.append('pageerror mobile: ' + str(e)))
            mp.goto(URL); mp.wait_for_selector('[data-act=demo]')
            shot(mp, f'm-{scheme}-01-accueil-verrouille')
            mp.click('[data-act=demo]'); mp.wait_for_selector('.mhome')
            shot(mp, f'm-{scheme}-02-accueil')
            mp.screenshot(path=f'{OUT}/m-{scheme}-02b-accueil-complet.png', full_page=True)
            mp.click('.fav >> nth=0'); mp.wait_for_selector('.det')
            ok(mp.locator('.det__back').count() == 1, 'mobile : fiche en 2 gestes')
            shot(mp, f'm-{scheme}-03-fiche')
            mp.click('.frow[data-k=password] [data-act=reveal]'); shot(mp, f'm-{scheme}-04-fiche-affichee')
            mp.click('.det__back')
            mp.click('[data-act=mtab][data-tab=vault]'); mp.wait_for_selector('.mvault')
            shot(mp, f'm-{scheme}-05-coffre')
            mp.fill('[data-input=q]', 'hébergement'); mp.wait_for_timeout(200); shot(mp, f'm-{scheme}-06-recherche'); mp.fill('[data-input=q]', ''); mp.wait_for_timeout(150)
            mp.click('[data-act=mtab][data-tab=home]'); mp.click('.msearch'); mp.keyboard.type('numéro client'); shot(mp, f'm-{scheme}-06b-palette'); mp.keyboard.press('Escape')
            mp.click('.tab--add'); mp.wait_for_selector('.tpls'); shot(mp, f'm-{scheme}-07-ajouter')
            mp.click('[data-act=pick-svc][data-svc=ionos]'); shot(mp, f'm-{scheme}-08-formulaire')
            mp.click('.sheet__head [data-act=close]'); mp.wait_for_timeout(250)
            mp.click('[data-act=mtab][data-tab=security]'); shot(mp, f'm-{scheme}-09-securite')
            mp.screenshot(path=f'{OUT}/m-{scheme}-09b-securite-complet.png', full_page=True)
            mp.click('[data-act=mtab][data-tab=home]'); mp.click('[data-act=mview][data-v=subs] >> nth=0'); shot(mp, f'm-{scheme}-10-abonnements')
            mp.screenshot(path=f'{OUT}/m-{scheme}-10b-abonnements-complet.png', full_page=True)
            mp.click('[data-act=mtab][data-tab=profile]'); shot(mp, f'm-{scheme}-11-profil')
            ow = mp.evaluate('document.documentElement.scrollWidth')
            ok(ow <= 390, f'mobile {scheme} : pas de débordement horizontal ({ow})')
            m.close()

        # --- Petit écran (iPhone SE) et tablette
        for (w, h, name) in ((320, 568, 'se'), (900, 1180, 'tablette')):
            m = b.new_context(viewport={'width': w, 'height': h}, color_scheme='dark')
            mp = m.new_page(); mp.goto(URL); mp.click('[data-act=demo]'); mp.wait_for_timeout(400)
            if w < 760: mp.click('.fav >> nth=0')
            else: mp.click('.lrow >> nth=1')
            shot(mp, f'{name}-fiche')
            ok(mp.evaluate('document.documentElement.scrollWidth') <= w, f'{name} : pas de débordement')
            m.close()
        b.close()
finally:
    srv.terminate()

ok(not errors, 'aucune erreur JavaScript : ' + ' | '.join(errors[:5]))
print(f'{checks} vérifications, {len(fails)} échec(s)')
sys.exit(1 if fails else 0)
