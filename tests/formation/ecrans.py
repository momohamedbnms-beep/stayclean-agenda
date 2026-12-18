"""Mes Formations v3 — test des écrans (Playwright).
Lancer un serveur à la racine du dépôt (python3 -m http.server 8765), puis : python3 tests/formation/ecrans.py [adresse de formation.html]
Vérifie : ancien état conservé, copie des prompts (actuel, audit, nouveautés, mission, leçon), réglages, projets, « Vérifier ma niche »,
recherche et filtres du cerveau, exports, tableau des chiffres, leçon en onglets, raccourci clavier."""
import json, sys
from playwright.sync_api import sync_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/formation.html"
errs=[]
echecs=[]
def ok(n,c,extra=""):
    if not c: echecs.append(n)
    print(("OK  " if c else "ÉCHEC ")+n+(" · "+str(extra) if extra!="" else ""))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])  # adapter le chemin du navigateur si besoin
    ctx=b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,permissions=["clipboard-read","clipboard-write"],accept_downloads=True)
    pg=ctx.new_page()
    pg.on("console",lambda m: errs.append(m.text) if m.type=="error" and "favicon" not in m.text and "404" not in m.text else None)
    pg.on("pageerror",lambda e: errs.append("PAGEERROR "+str(e)))
    # état ancien (v2) conservé
    pg.goto(BASE); pg.evaluate("localStorage.setItem('fm.state.v1', JSON.stringify({s:{'M03-L03':'done','M03-L04':'practice'},cards:{'M03-L03#0':{b:2,d:'2026-12-25'}},calc:{pa:'20',pv:'99',tv:21},last:'M03-L04'}))")
    pg.goto(BASE+"#/"); pg.reload(); pg.wait_for_timeout(700)
    st=pg.evaluate("window.__FM.state()")
    ok("ancien état gardé (statuts, cartes, calculateur)", st["s"].get("M03-L03")=="done" and st["cards"]["M03-L03#0"]["b"]==2 and st["calc"]["tv"]==21)
    ok("accueil : bandeau prompt + 4 onglets", pg.locator(".now--mini").count()==1 and pg.locator(".nav__tab").count()==4)
    # copie depuis l'accueil
    pg.click(".now--mini [data-act=cp]"); pg.wait_for_timeout(300)
    t=pg.evaluate("navigator.clipboard.readText()")
    ok("copie du prompt actuel (accueil)", t.startswith("PROMPT ACTUEL — Plan d'action") and "## Mon projet : Lampe et Maison" in t and "M03-L05-R11" in t, len(t))
    ok("aucun 'undefined' / 'NaN' dans le prompt", "undefined" not in t and "NaN" not in t and "[object" not in t)
    # prompts
    pg.click(".nav__tab[data-h=prompts]"); pg.wait_for_timeout(300)
    pg.click(".seg--dark [data-v=audit]"); pg.wait_for_timeout(200)
    pg.click(".now [data-act=cp]"); pg.wait_for_timeout(250)
    t=pg.evaluate("navigator.clipboard.readText()"); ok("objectif Audit pris en compte", t.startswith("PROMPT ACTUEL — Audit") and "Fais l'audit complet" in t)
    pg.click(".seg--dark [data-v=maj]"); pg.wait_for_timeout(200); pg.click(".now [data-act=cp]"); pg.wait_for_timeout(250)
    t=pg.evaluate("navigator.clipboard.readText()"); neuve=pg.evaluate("(()=>{var C=window.__FM.cerveau();return C.regles.filter(r=>r.v===C.v&&r.force!=='repere'&&!r.m.includes('perso'))[0].id})()")
    ok("Nouveautés seules", t.startswith("MISE À JOUR") and neuve in t and "M03-L05-R11 " not in t and "M03-L05-R11]" not in t, neuve)
    pg.click(".seg--dark [data-v=plan]"); pg.wait_for_timeout(200)
    # mission
    pg.click(".mcard__go[data-id=niche]"); pg.wait_for_timeout(300)
    ok("feuille mission ouverte", pg.locator(".sheet__title").inner_text()=="Recherche de niche")
    pg.click(".sheet [data-act=cp]"); pg.wait_for_timeout(250)
    t=pg.evaluate("navigator.clipboard.readText()"); ok("prompt mission niche", t.startswith("PROMPT « Recherche de niche »") and "Ce que j'attends" in t and "Pas encore étudié pour cette mission" in t)
    pg.click(".sheet [data-act=fav]"); pg.wait_for_timeout(250); ok("favori enregistré", pg.evaluate("window.__FM.state().fav.niche")==1)
    pg.click(".sheet [data-act=voir]"); pg.wait_for_timeout(250); ok("aperçu", pg.locator(".copy--long").count()==1 and "PROMPT « Recherche de niche »" in pg.locator(".copy--long").inner_text())
    pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
    # réglages
    pg.click("[data-act=reglages]"); pg.wait_for_timeout(200); pg.click(".sheet [data-v=essentiel]"); pg.wait_for_timeout(250)
    ok("réglage Essentiel gardé + feuille rouverte", pg.evaluate("window.__FM.state().pr.detail")=="essentiel" and pg.locator(".sheet__title").inner_text()=="Réglages des prompts")
    a=pg.evaluate("window.__FM.prompt('complet').meta.tokens"); pg.click(".sheet [data-v=complet]"); pg.wait_for_timeout(200); c=pg.evaluate("window.__FM.prompt('complet').meta.tokens")
    ok("Essentiel plus court que Complet", a<c, (a,c)); pg.keyboard.press("Escape")
    # recherche de prompt
    pg.fill(".search input","ma niche est-elle rentable"); pg.wait_for_timeout(250)
    ids=pg.evaluate("[...document.querySelectorAll('#pres .mcard__go')].map(x=>x.dataset.id)"); ok("recherche « ma niche est-elle rentable » → niche + marges", "niche" in ids and "finance" in ids, ids)
    pg.fill(".search input",""); pg.wait_for_timeout(150)
    # projets
    pg.click(".pbar"); pg.wait_for_timeout(200); pg.click(".sheet [data-act=projet-on][data-id='']"); pg.wait_for_timeout(250)
    t=pg.evaluate("window.__FM.prompt('complet').texte"); ok("mode universel : pas de projet dans le prompt", "Lampe et Maison" not in t and "Je ne te donne pas de projet précis" in t)
    pg.click(".pbar"); pg.wait_for_timeout(200); pg.click(".sheet [data-act=projet-new]"); pg.wait_for_timeout(300)
    pg.fill("[data-pf=nom]","Serres de balcon"); pg.fill("[data-pf=niche]","Mini-serres"); pg.select_option("[data-pf=type]","mono"); pg.fill("[data-pf=notes]","Budget test 300 €"); pg.wait_for_timeout(600)
    pg.click(".acts [data-act=back]"); pg.wait_for_timeout(300)
    t=pg.evaluate("window.__FM.prompt('mission:niche').texte"); ok("nouveau projet actif et injecté", "## Mon projet : Serres de balcon" in t and "Budget test 300 €" in t and "micro-niche mono" in t)
    # vérifier
    pg.goto(BASE+"#/verifier"); pg.wait_for_timeout(400)
    champs=pg.evaluate("[...document.querySelectorAll('[data-mes]')].map(x=>x.dataset.mes)")
    print("   champs (mono) :",champs)
    for k,v in {"rech_total":"16000","rech_col":"1500","collections":"6","produits":"60","cpc":"0,31","concurrents":"3","pa":"30","pv":"80"}.items():
        if k in champs: pg.fill("[data-mes=%s]"%k,v)
    pg.wait_for_timeout(600)
    ok("vérif mono : verdict En attente (coches à faire)", "En attente" in pg.locator(".verd__t").inner_text(), pg.locator(".verd__n").inner_text().replace("\n"," "))
    pg.fill("[data-mes=cpc]","0,5"); pg.wait_for_timeout(200); ok("CPC 0,50 → À corriger", "corriger" in pg.locator(".verd__t").inner_text())
    pg.fill("[data-mes=cpc]","0,31"); pg.wait_for_timeout(200)
    n=pg.locator("#vres .chk").count()
    for i in range(n): pg.locator("#vres .chk").nth(i).click(); pg.wait_for_timeout(60)
    pg.wait_for_timeout(200); ok("tout coché → GO", "GO" in pg.locator(".verd__t").inner_text(), pg.locator(".verd__t").inner_text())
    pg.click("[data-act=cp][data-p=verif]"); pg.wait_for_timeout(250); t=pg.evaluate("navigator.clipboard.readText()")
    ok("prompt d'audit avec mes chiffres", "Audit" in t.split("\n")[0] and "coût par clic : 0,31 €" in t and "saisis par moi" in t)
    pg.click(".seg [data-v=classique]"); pg.wait_for_timeout(250); ok("profil Classique : 1 500 par collection → À corriger", "corriger" in pg.locator(".verd__t").inner_text())
    # cerveau
    pg.goto(BASE+"#/cerveau"); pg.wait_for_timeout(400)
    pg.fill(".search input","cpc"); pg.wait_for_timeout(250); ok("recherche cerveau « cpc »", pg.locator("#res .rule").count()>=5, pg.locator("#res .rule").count())
    pg.fill(".search input",""); pg.wait_for_timeout(150); pg.click(".chipb[data-act=ft][data-v=seuil]"); pg.wait_for_timeout(200)
    ok("filtre Chiffres", pg.locator("#res .rule").count()==pg.evaluate("window.__FM.cerveau().regles.filter(r=>r.type==='seuil').length") or pg.locator("#res .btn[data-act=tout]").count()>0, pg.locator("#res .rule").count())
    pg.click("[data-act=export]"); pg.wait_for_timeout(200)
    with pg.expect_download() as d: pg.click(".sheet [data-f=md]")
    f=d.value; path=f.path(); txt=open(path,encoding="utf-8").read()
    ok("export Markdown téléchargé", f.suggested_filename.startswith("cerveau-ecom-durability-v") and "## 02 · Le cerveau" in txt and "Lampe et Maison" not in txt, (f.suggested_filename,len(txt)))
    pg.click("[data-act=export]"); pg.wait_for_timeout(200)
    with pg.expect_download() as d: pg.click(".sheet [data-f=json]")
    js=json.load(open(d.value.path(),encoding="utf-8")); ok("export JSON structuré", len(js["knowledge"])==pg.evaluate("window.__FM.cerveau().regles.length") and "thresholds" in js["knowledge"][0], len(js["knowledge"]))
    # chiffres clés
    pg.goto(BASE+"#/seuils"); pg.wait_for_timeout(300); ok("tableau des chiffres", pg.locator(".tbl--seuils tbody tr").count()>=6, pg.locator(".tbl--seuils tbody tr").count())
    pg.click(".cell[data-act=regle] >> nth=0"); pg.wait_for_timeout(200); ok("règle ouverte depuis le tableau", pg.locator(".sheet .rule[open]").count()==1); pg.keyboard.press("Escape")
    # leçon en onglets
    pg.goto(BASE+"#/l/M03-L05"); pg.wait_for_timeout(500)
    ok("leçon : 4 onglets", pg.locator(".ltab").count()==4)
    pg.click(".ltab[data-t=x]"); pg.wait_for_timeout(200); ok("onglet Prompt visible", pg.locator(".lpan[data-pan=x]").is_visible() and not pg.locator(".lpan[data-pan=c]").is_visible())
    pg.click(".lpan[data-pan=x] [data-v=entrainer]"); pg.wait_for_timeout(250); ok("reste sur l'onglet Prompt après changement", pg.locator(".lpan[data-pan=x]").is_visible())
    pg.click(".lpan[data-pan=x] [data-act=cp]"); pg.wait_for_timeout(250); t=pg.evaluate("navigator.clipboard.readText()"); ok("prompt de leçon (entraînement)", t.startswith("PROMPT DE LEÇON") and "Fais-moi travailler cette leçon" in t)
    pg.click(".ltab[data-t=m]"); pg.wait_for_timeout(150); ok("onglet Mémoriser : quiz", pg.locator(".lpan[data-pan=m] .fold--quiz").count()==1)
    ok("statut manuel conservé", pg.evaluate("window.__FM.state().s['M03-L03']")=="done")
    # clavier
    pg.goto(BASE+"#/"); pg.wait_for_timeout(300); pg.keyboard.press("/"); pg.wait_for_timeout(300)
    ok("touche / → recherche du cerveau", pg.evaluate("location.hash")=="#/cerveau" and pg.evaluate("document.activeElement && document.activeElement.dataset.in")=="q")
    print("erreurs console :",errs)
    b.close()
if echecs or errs:
    print("ÉCHEC ·",len(echecs),"vérification(s) :",echecs); sys.exit(1)
print("OK · tous les écrans")
