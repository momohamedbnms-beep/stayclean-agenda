#!/usr/bin/env python3
"""Mes Formations : l'outil de Claude pour ranger une leçon dans l'appli.

Mohamed colle toute la page de la plateforme (menu des leçons, notes sous la vidéo,
commentaires, transcription). Cet outil retrouve ce qui compte, vérifie les leçons
et tient le catalogue à jour. Aucune dépendance : Python 3.8+.

  python3 formation/outils/formation.py page <copie.txt>        lit la page (JSON) : leçon en cours, notes, transcription
  python3 formation/outils/formation.py vus <copie.txt>         coche « vue » les leçons terminées sur la plateforme
  python3 formation/outils/formation.py ajouter <lecon.json>    vérifie une leçon et l'ajoute au catalogue
  python3 formation/outils/formation.py verifier                vérifie le catalogue et toutes les leçons
"""
import json, os, re, sys, datetime

RACINE = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
CATALOGUE = os.path.join(RACINE, "formation", "catalogue.json")
LECONS = os.path.join(RACINE, "formation", "lecons")

STATUTS = ("Terminée", "Leçon", "Quiz")
RE_MODULE = re.compile(r"^\d+ leçons?$")
RE_LECTEUR = re.compile(r"^\d{1,2}:\d{2}(:\d{2})? / (\d{1,2}:\d{2}(:\d{2})?)$")
RE_TEMPS = re.compile(r"^(\d{1,2}):(\d{2})(?::(\d{2}))?$")
RE_PROGRES = re.compile(r"(\d+) sur (\d+) complétés")


def norm(t):
    t = t.replace("’", "'").replace("\u00a0", " ")
    t = re.sub(r"[🆕🚀🔥🚨·]", " ", t)
    return re.sub(r"\s+", " ", t).strip(" ·").lower()


def secondes(t):
    m = RE_TEMPS.match(t)
    if not m:
        return None
    a, b, c = m.group(1), m.group(2), m.group(3)
    return int(a) * 3600 + int(b) * 60 + int(c) if c else int(a) * 60 + int(b)


def mmss(s):
    return "%02d:%02d" % (s // 60, s % 60)


def lire_lignes(chemin):
    brut = open(chemin, encoding="utf-8").read()
    lignes = []
    for l in brut.split("\n"):
        l = re.sub(r"^\s*\d+\t", "", l)  # numéros de ligne éventuels (copie depuis un outil)
        lignes.append(l.rstrip())
    return lignes


def lire_page(chemin):
    L = lire_lignes(chemin)
    pleines = [(i, l.strip()) for i, l in enumerate(L) if l.strip()]
    res = {"progression": None, "modules": [], "courant": None}

    for _, l in pleines:
        m = RE_PROGRES.search(l)
        if m:
            res["progression"] = {"faites": int(m.group(1)), "total": int(m.group(2))}
            break

    # 1. Le menu des leçons : un module = une ligne suivie de « N leçons », une leçon = une ligne suivie de son statut.
    fin_menu = next((k for k, (_, l) in enumerate(pleines) if RE_LECTEUR.match(l)), len(pleines))
    k = 0
    while k < fin_menu - 1:
        l, suiv = pleines[k][1], pleines[k + 1][1]
        if RE_MODULE.match(suiv):
            m = re.match(r"^(\d+)\.\s*(.*)$", l)
            res["modules"].append({"n": int(m.group(1)) if m else 0, "t": m.group(2) if m else l, "l": []})
            k += 2
            continue
        if suiv in STATUTS and res["modules"]:
            mod = res["modules"][-1]
            mod["l"].append({"id": "M%02d-L%02d" % (mod["n"], len(mod["l"]) + 1), "t": l, "statut": suiv})
            k += 2
            continue
        k += 1

    # 2. La leçon ouverte : titre après « Masquer la transcription », notes jusqu'à « Commentaires ».
    duree = None
    for _, l in pleines:
        m = RE_LECTEUR.match(l)
        if m:
            duree = m.group(2)
            break
    try:
        i_titre = next(k for k, (_, l) in enumerate(pleines) if l == "Masquer la transcription") + 1
    except StopIteration:
        return res
    titre = pleines[i_titre][1]
    i_com = next((k for k in range(i_titre + 1, len(pleines)) if pleines[k][1] == "Commentaires"), len(pleines))
    notes = [l for _, l in pleines[i_titre + 1:i_com]]
    liens = sorted(set(re.findall(r"https?://[^\s)»\"']+", "\n".join(notes))))

    # 3. Les commentaires des élèves (entre « Commentaires » et « Transcription »).
    i_tr = next((k for k in range(i_com, len(pleines)) if pleines[k][1] == "Transcription"), len(pleines))
    commentaires = [l for _, l in pleines[i_com + 1:i_tr] if l not in ("Dites bonjour !", "Soyez le premier à commenter cette leçon", "Foxy Ecom")]

    # 4. La transcription : un repère de temps, puis le texte dit.
    segs, t_cour = [], None
    for _, l in pleines[i_tr + 1:]:
        s = secondes(l)
        if s is not None:
            t_cour = s
            continue
        if t_cour is not None:
            segs.append([t_cour, l])
    trous = []
    for a, b in zip(segs, segs[1:]):
        if b[0] - a[0] >= 6:
            trous.append(mmss(a[0]) + "–" + mmss(b[0]))

    # 5. Quelle leçon du menu est ouverte ? Titre identique ; s'il y en a plusieurs, on les donne toutes.
    candidats = [l["id"] for mod in res["modules"] for l in mod["l"] if norm(l["t"]) == norm(titre)]
    res["courant"] = {
        "titre": titre,
        "candidats": candidats,
        "duree": duree,
        "notes": notes,
        "liens": liens,
        "commentaires": commentaires,
        "transcription": " ".join(t for _, t in segs),
        "repères": [[mmss(t), x] for t, x in segs],
        "trous": trous,
        "mots": len(" ".join(t for _, t in segs).split()),
    }
    return res


def charger():
    return json.load(open(CATALOGUE, encoding="utf-8"))


def enregistrer(cat):
    cat["build"] = datetime.datetime.now().strftime("%Y%m%d%H%M%S")
    with open(CATALOGUE, "w", encoding="utf-8") as f:
        json.dump(cat, f, ensure_ascii=False, indent=1)
        f.write("\n")


def cmd_page(chemin):
    r = lire_page(chemin)
    sortie = dict(r)
    sortie["modules"] = [{"n": m["n"], "t": m["t"], "leçons": len(m["l"]), "terminées": sum(1 for l in m["l"] if l["statut"] == "Terminée")} for m in r["modules"]]
    print(json.dumps(sortie, ensure_ascii=False, indent=1))


def cmd_vus(chemin):
    r, cat = lire_page(chemin), charger()
    par_id = {l["id"]: l for m in cat["modules"] for l in m["l"]}
    ecarts, n = [], 0
    for m in r["modules"]:
        for l in m["l"]:
            c = par_id.get(l["id"])
            if not c:
                ecarts.append(l["id"] + " absent du catalogue")
                continue
            if norm(c["t"]) != norm(l["t"]) and not c.get("quiz"):
                ecarts.append("%s : « %s » (catalogue) / « %s » (page)" % (l["id"], c["t"], l["t"]))
            if l["statut"] == "Terminée":
                c["vu"] = 1
                n += 1
            else:
                c.pop("vu", None)
    cat["formation"]["vus"] = n
    enregistrer(cat)
    print("Leçons vues : %d sur %d" % (n, cat["formation"]["total"]))
    for e in ecarts:
        print("ÉCART", e)


# Règles de forme : peu de texte, une idée par ligne.
LIMITES = {"titre": 60, "idee": 190, "bref": 100}
BLOCS = {
    "chiffres": {"v": 16, "l": 60, "n": 110},
    "tableau": None, "etapes": {"t": 80, "d": 150}, "versus": None,
    "pieges": {"t": 90, "d": 150}, "calcul": None, "outils": {"n": 40, "d": 90, "info": 50}, "pluscons": None,
    "copier": None, "mots": {"m": 30, "d": 150}, "lm": None, "quiz": {"q": 150, "r": 240}, "verifier": None,
}
PRIVE = [
    (r"1688", "lien ou prix de fournisseur 1688"),
    (r"prix d['’]usine|co[uû]t (r[ée]el|livr[ée]) (de|d['’]|du) ?[A-ZÉ]", "coût d'achat réel"),
    (r"\bIBAN\b|\bBIC\b", "coordonnées bancaires"),
    (r"(?<![\w.])\+?\d{2}[ .]?\d[ .]?\d{2}[ .]?\d{2}[ .]?\d{2}[ .]?\d{2}(?!\d)", "numéro de téléphone"),
    (r"[\w.+-]+@(?!lampeetmaison\.com)[\w-]+\.[\w.]+", "adresse e-mail"),
    (r"mot de passe\s*:", "mot de passe"),
]


def verifier_lecon(j, ids):
    err = []
    def long(champ, txt, maxi):
        if not isinstance(txt, str) or not txt.strip():
            err.append("%s vide" % champ)
        elif len(txt) > maxi:
            err.append("%s trop long (%d > %d) : %s…" % (champ, len(txt), maxi, txt[:50]))
    for c in ("id", "titre", "video", "duree", "date", "idee", "bref", "blocs"):
        if c not in j:
            err.append("champ manquant : " + c)
    if err:
        return err
    if not re.match(r"^M\d{2}-L\d{2}$", j["id"]) or j["id"] not in ids:
        err.append("id inconnu du catalogue : " + j["id"])
    long("titre", j["titre"], LIMITES["titre"])
    long("idee", j["idee"], LIMITES["idee"])
    if not 3 <= len(j["bref"]) <= 5:
        err.append("bref : 3 à 5 lignes")
    for e, t in j["bref"]:
        long("bref", t, LIMITES["bref"])
    for b in j["blocs"]:
        k = b.get("k")
        if k not in BLOCS:
            err.append("bloc inconnu : %s" % k)
            continue
        lim = BLOCS[k]
        for it in b.get("items", []):
            if isinstance(it, dict) and lim:
                for champ, maxi in lim.items():
                    if champ in it:
                        long("%s.%s" % (k, champ), it[champ], maxi)
            elif isinstance(it, str):
                long(k, it, 220)
            if isinstance(it, dict) and it.get("u") and not str(it["u"]).startswith("https://"):
                err.append("lien non https : " + it["u"])
        if k == "tableau" and (not b.get("cols") or not b.get("rows")):
            err.append("tableau sans colonnes ou lignes")
        if k == "versus":
            for paire in b.get("items", []):
                if len(paire) != 2:
                    err.append("versus : 2 côtés par ligne")
        if k == "pluscons":
            for t in b.get("plus", []) + b.get("moins", []):
                long("pluscons", t, 120)
        if k == "tableau":
            for r in b.get("rows", []):
                for t in r:
                    if len(t) > 40:
                        err.append("tableau : case trop longue : " + t)
        if k == "copier" and not b.get("texte"):
            err.append("copier sans texte")
    texte = json.dumps(j, ensure_ascii=False)
    for motif, quoi in PRIVE:
        if re.search(motif, texte):
            err.append("donnée privée possible (%s) : le dépôt est public" % quoi)
    return err


def cmd_ajouter(chemin, force=False):
    cat = charger()
    ids = {l["id"] for m in cat["modules"] for l in m["l"]}
    j = json.load(open(chemin, encoding="utf-8"))
    err = verifier_lecon(j, ids)
    if err and not force:
        print("REFUSÉ")
        for e in err:
            print(" -", e)
        sys.exit(1)
    dest = os.path.join(LECONS, j["id"] + ".json")
    if os.path.abspath(chemin) != os.path.abspath(dest):
        with open(dest, "w", encoding="utf-8") as f:
            json.dump(j, f, ensure_ascii=False, indent=1)
            f.write("\n")
    minutes = max(2, round(len(json.dumps(j, ensure_ascii=False).split()) / 180))
    cat["fiches"][j["id"]] = {"titre": j["titre"], "idee": j["idee"], "min": minutes, "date": j["date"]}
    cat["fiches"] = dict(sorted(cat["fiches"].items()))
    enregistrer(cat)
    print("Ajoutée : %s · %s (%d min de lecture) · %d fiches au total" % (j["id"], j["titre"], minutes, len(cat["fiches"])))


def cmd_verifier():
    cat = charger()
    ids = {l["id"] for m in cat["modules"] for l in m["l"]}
    ok = True
    fichiers = sorted(f[:-5] for f in os.listdir(LECONS) if f.endswith(".json"))
    for f in fichiers:
        err = verifier_lecon(json.load(open(os.path.join(LECONS, f + ".json"), encoding="utf-8")), ids)
        for e in err:
            ok = False
            print(f, "→", e)
        if f not in cat["fiches"]:
            ok = False
            print(f, "→ absente du catalogue (lancer « ajouter »)")
    for f in cat["fiches"]:
        if f not in fichiers:
            ok = False
            print(f, "→ dans le catalogue mais fichier absent")
    print("OK" if ok else "À CORRIGER", "·", len(fichiers), "leçons")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    a = sys.argv[1:]
    if len(a) >= 2 and a[0] == "page":
        cmd_page(a[1])
    elif len(a) >= 2 and a[0] == "vus":
        cmd_vus(a[1])
    elif len(a) >= 2 and a[0] == "ajouter":
        cmd_ajouter(a[1], force="--forcer" in a)
    elif a[:1] == ["verifier"]:
        cmd_verifier()
    else:
        print(__doc__)
        sys.exit(2)
