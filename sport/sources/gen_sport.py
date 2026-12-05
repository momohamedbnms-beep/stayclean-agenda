# -*- coding: utf-8 -*-
"""Génère sport/data.js pour l'appli « Mon Programme » de StayClean Agenda.
Lancer : python3 sport/sources/gen_sport.py .   (depuis la racine du dépôt)
Sources : program6.py (séances v6, niveaux), plan.py (repas, recettes), build.py (illustrations des repas).
Dessins des exercices : Workout Guide (CC BY-SA 4.0), recolorés en bleu nuit et copiés dans sport/img/.
Ne jamais modifier sport/data.js à la main."""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import plan
import program6 as P6

REPO = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(REPO, "sport")

# ---------- séances ----------
S6 = []; WG = set(); IDS = {}
for s0 in P6.SESSIONS:
    o = json.loads(json.dumps(s0)); WG.add(o["pic"]); seen = set()
    for bi, bl in enumerate(o["blocks"]):
        bl["id"] = o["id"] + ":b" + str(bi)
        for e in bl.get("ex", []):
            e["id"] = e.pop("i"); e["name"] = e.pop("n"); e["pic"] = e.pop("k"); e["cue"] = e.pop("c"); WG.add(e["pic"])
            if e["id"] in seen: raise SystemExit("exercice en double dans %s : %s" % (o["id"], e["id"]))
            seen.add(e["id"])
            sig = json.dumps({k: e.get(k) for k in ("name", "lo", "hi", "kg", "step", "stages", "inc", "ref")}, sort_keys=True)
            if IDS.setdefault(e["id"], sig) != sig: raise SystemExit("même identifiant, exercice différent : " + e["id"])
        for key in ("items", "st"):
            for x in bl.get(key, []):
                x["name"] = x.pop("n"); x["pic"] = x.pop("k"); x["cue"] = x.pop("c"); WG.add(x["pic"])
    S6.append(o)
for e in [e for s in S6 for b in s["blocks"] for e in b.get("ex", [])]:
    if e.get("ref") and e["ref"] not in IDS: raise SystemExit("rappel sans exercice de référence : " + e["id"])
for extra in ("treadmill-incline-walk", "running", "walking"): WG.add(extra)

# ---------- dessins Workout Guide : 2 poses par exercice, trait bleu nuit écrit dans le fichier ----------
WGSRC = os.environ.get("WG_ASSETS", "/tmp/wg/repo/packages/workout-guide/assets")
IMG = os.path.join(OUT, "img"); os.makedirs(IMG, exist_ok=True)
wgf = {}
for slug in sorted(WG):
    n = 0
    for fno in (1, 2):
        src = os.path.join(WGSRC, slug, "frame-%d.svg" % fno); dst = os.path.join(IMG, "%s-%d.svg" % (slug, fno))
        if os.path.exists(src):
            svg = open(src, encoding="utf-8").read().replace('fill="#fff"', 'fill="#23405A"').replace('fill="#ffffff"', 'fill="#23405A"').replace('fill="white"', 'fill="#23405A"')
            open(dst, "w", encoding="utf-8").write(svg); n += 1
        elif os.path.exists(dst): n += 1
    if not n: raise SystemExit("dessin manquant : " + slug)
    wgf[slug] = n
keep = {"%s-%d.svg" % (slug, f) for slug in wgf for f in (1, 2)} | {"ATTRIBUTION.md"}
for f in os.listdir(IMG):
    if f not in keep: os.remove(os.path.join(IMG, f))

# ---------- repas (illustrations) ----------
try:
    import build
    ILL = {"bol": build.il_bowl(), "assiette": build.il_plate(False), "shake": build.il_shake()}
except Exception as err:
    raise SystemExit("illustrations des repas indisponibles : %s" % err)

def tot(items):
    t = plan.tot(items)
    return {k: round(t[k]) for k in ("kcal", "p", "c", "f", "fib")}

FOODS_FR = {"flocons": "flocons d’avoine", "skyr": "skyr nature", "whey": "whey", "banane": "banane", "noix": "noix",
            "poulet": "poulet (cru)", "riz": "riz (sec)", "legumes": "légumes", "huile": "huile d’olive", "pomme": "pomme", "dattes": "dattes", "psyllium": "psyllium blond", "chia": "graines de chia"}
def items(lst):
    return [[{"banane": "1", "pomme": "1"}.get(n, f"{g} g"), FOODS_FR.get(n, n)] for n, g in lst]

COACH = [  # une phrase par jour
    "Pas d’envie ? Pas grave. T’as un plan.", "Une séance à la fois.", "Pas parfait. Juste fait.",
    "La discipline, c’est faire même sans envie.", "La régularité bat l’intensité.",
    "Ce que tu fais aujourd’hui se voit dans 6 semaines.", "Personne ne la fera à ta place.", "Commence. La motivation arrive après.",
    "Le corps suit. La tête décide.", "Un athlète, ça se fabrique. Séance après séance.",
]

data = {
    "v": 6, "sessions": S6, "levels": P6.LEVELS, "wg": wgf, "ramadan": ["2027-02-08", "2027-03-09"], "coach": [[c, 0] for c in COACH],
    "recipes": plan.RECIPES, "supps": plan.SUPPS,
    "meals": [
        {"id": "bol", "name": "Le bol", "when": "10 h 30", "items": items(plan.MEALS["bol"]) + [["5 g", "créatine"]], "tot": tot(plan.MEALS["bol"]), "svg": ILL["bol"]},
        {"id": "shake", "name": "Le shake", "when": "après la séance", "items": items(plan.MEALS["shake"]) + [["300 ml", "eau"]], "tot": tot(plan.MEALS["shake"]), "svg": ILL["shake"]},
        {"id": "assiette", "name": "L’assiette", "when": "17 h 30", "items": items(plan.MEALS["assiette"]), "tot": tot(plan.MEALS["assiette"]), "svg": ILL["assiette"]},
    ],
    "day": tot(plan.DAY),
}
js = ("/* Généré par sport/sources/gen_sport.py — ne pas modifier à la main. */\n"
      "window.SP_DATA = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")
open(os.path.join(OUT, "data.js"), "w", encoding="utf-8").write(js)
print("data.js : %.0f Ko · %d séances · %d dessins Workout Guide" % (len(js) / 1024, len(S6), len(wgf)))
for s in S6:
    print(" ", s["id"], s["name"])
    for b in s["blocks"]:
        if b.get("ex"):
            print("     z%s %s%s : %s" % (b.get("z"), ("superset " + b["L"] + " · ") if b.get("sup") else "", b["title"],
                                       " + ".join("%s %s×%s%s" % (e["name"], e["sets"], e["lo"] if e["lo"] == e["hi"] else "%s–%s" % (e["lo"], e["hi"]), " (rappel)" if e.get("ref") else "") for e in b["ex"])))
