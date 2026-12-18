#!/usr/bin/env python3
"""Mes Formations : l'outil de Claude pour ranger une leçon dans l'appli.

Mohamed colle toute la page de la plateforme (menu des leçons, notes sous la vidéo,
commentaires, transcription). Cet outil retrouve ce qui compte, vérifie les leçons
et tient le catalogue à jour. Aucune dépendance : Python 3.8+.

  python3 formation/outils/formation.py page <copie.txt>        lit la page (JSON) : leçon en cours, notes, transcription
  python3 formation/outils/formation.py vus <copie.txt>         coche « vue » les leçons terminées sur la plateforme
  python3 formation/outils/formation.py ajouter <lecon.json>    vérifie une leçon, l'ajoute au catalogue et met le cerveau à jour
  python3 formation/outils/formation.py cerveau                 reconstruit formation/cerveau.json (règles, missions, versions)
  python3 formation/outils/formation.py verifier                vérifie le catalogue, toutes les leçons et le cerveau

Le cerveau : chaque leçon porte ses « regles » (ce que le formateur enseigne, une règle = un objet). L'outil les
rassemble dans formation/cerveau.json, avec les missions de formation/missions.json, et tient l'historique des
versions : une version nouvelle à chaque fois que les règles changent. Les prompts de l'appli sont construits à partir
de ce fichier (formation/moteur.js), jamais écrits à la main.
"""
import json, os, re, sys, datetime

RACINE = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
CATALOGUE = os.path.join(RACINE, "formation", "catalogue.json")
LECONS = os.path.join(RACINE, "formation", "lecons")
MISSIONS = os.path.join(RACINE, "formation", "missions.json")
CERVEAU = os.path.join(RACINE, "formation", "cerveau.json")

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

# ---------- Le cerveau : règles de chaque leçon ----------
TYPES = ("seuil", "regle", "methode", "piege", "outil")
FORCES = ("prerequis", "conseil", "repere")
OPS = (">=", ">", "<=", "<", "entre", "=")
RE_TS = re.compile(r"^(\d{1,2}:\d{2}(:\d{2})?( · \d{1,2}:\d{2}(:\d{2})?)*|note|commentaire|reponse)$")
LIM_REGLE = {"t": 70, "r": 340, "p": 240, "flou": 220, "check": 110}
CHAMPS_REGLE = {"id", "t", "type", "force", "m", "r", "p", "si", "sauf", "seuil", "flou", "ts", "c", "cle", "principal", "echo", "valide", "check", "elim", "pour"}
CHAMPS_SEUIL = {"mes", "profil", "op", "v", "v2", "u", "sur", "ctx", "outil", "haut"}


def conf_missions():
    return json.load(open(MISSIONS, encoding="utf-8"))


def verifier_regles(j, conf):
    """Vérifie les règles d'une leçon. Renvoie la liste des erreurs."""
    err = []
    if "regles" not in j:
        return ["champ manquant : regles (liste des règles de la leçon ; [] si la vidéo n'enseigne rien d'applicable)"]
    missions = {m["id"] for m in conf["missions"]}
    mesures, validations = conf["mesures"], {v["id"]: v for v in conf["validations"]}
    vus = set()
    for r in j["regles"]:
        rid = r.get("id", "?")
        def e(msg):
            err.append("%s : %s" % (rid, msg))
        if not re.match(r"^%s-R\d{2}$" % re.escape(j["id"]), str(rid)):
            e("id attendu : %s-R01, R02…" % j["id"])
        if rid in vus:
            e("id en double")
        vus.add(rid)
        for c in ("t", "type", "force", "m", "r", "ts"):
            if c not in r:
                e("champ manquant : " + c)
        inconnus = set(r) - CHAMPS_REGLE
        if inconnus:
            e("champs inconnus : " + ", ".join(sorted(inconnus)))
        if r.get("type") not in TYPES:
            e("type inconnu : %s" % r.get("type"))
        if r.get("force") not in FORCES:
            e("force inconnue : %s" % r.get("force"))
        m = r.get("m") or []
        if not m or any(x not in missions for x in m):
            e("missions inconnues ou absentes : %s" % m)
        for c, maxi in LIM_REGLE.items():
            if c in r:
                if not isinstance(r[c], str) or not r[c].strip():
                    e(c + " vide")
                elif len(r[c]) > maxi:
                    e("%s trop long (%d > %d)" % (c, len(r[c]), maxi))
        for c in ("si", "sauf"):
            for x in r.get(c, []):
                if not isinstance(x, str) or not x.strip() or len(x) > 200:
                    e(c + " : phrase vide ou trop longue")
        if not RE_TS.match(str(r.get("ts", ""))):
            e("repère de temps invalide : %s (mm:ss, « note », « reponse » ou « commentaire »)" % r.get("ts"))
        s = r.get("seuil")
        if r.get("type") == "seuil" and not s:
            e("type seuil sans seuil chiffré")
        if s:
            if set(s) - CHAMPS_SEUIL:
                e("seuil : champs inconnus : " + ", ".join(sorted(set(s) - CHAMPS_SEUIL)))
            if s.get("op") not in OPS:
                e("seuil : opérateur inconnu : %s" % s.get("op"))
            if not isinstance(s.get("v"), (int, float)) or isinstance(s.get("v"), bool):
                e("seuil : valeur non numérique")
            if s.get("op") == "entre" and not (isinstance(s.get("v2"), (int, float)) and s["v2"] > s.get("v", 0)):
                e("seuil « entre » : v2 doit être plus grand que v")
            if not s.get("u"):
                e("seuil : unité manquante")
            if "mes" in s:
                if s["mes"] not in mesures:
                    e("seuil : mesure inconnue : %s (voir missions.json)" % s["mes"])
                if not r.get("valide"):
                    e("seuil mesurable sans « valide » (quelle vérification l'utilise)")
            if "profil" in s:
                profils = [p[0] for v in validations.values() for p in v.get("profils", [])]
                if s["profil"] not in profils:
                    e("seuil : profil inconnu : %s" % s["profil"])
        if "valide" in r and r["valide"] not in validations:
            e("vérification inconnue : %s" % r["valide"])
        if "check" in r and not r.get("valide"):
            e("« check » sans « valide »")
        if "pour" in r:
            profils = [p[0] for v in validations.values() for p in v.get("profils", [])]
            if not r["pour"] or any(x not in profils for x in r["pour"]):
                e("« pour » : profils inconnus : %s" % r["pour"])
    for n in j.get("nuances", []):
        if not re.match(r"^%s-N\d{2}$" % re.escape(j["id"]), str(n.get("id", ""))):
            err.append("nuance : id attendu %s-N01…" % j["id"])
        for c in ("t", "note", "ids"):
            if not n.get(c):
                err.append("nuance %s : champ manquant : %s" % (n.get("id"), c))
        if len(n.get("t", "")) > 70 or len(n.get("note", "")) > 340:
            err.append("nuance %s : texte trop long" % n.get("id"))
    return err


def nettoyer_titre(t):
    return re.sub(r"\s+", " ", re.sub(r"[🆕🚀🔥🚨]", " ", t)).strip()


def construire_cerveau(cat):
    """Rassemble les règles de toutes les leçons, calcule la couverture des missions et tient les versions.
    Renvoie (cerveau, erreurs, rapport)."""
    conf, err = conf_missions(), []
    ancien = json.load(open(CERVEAU, encoding="utf-8")) if os.path.exists(CERVEAU) else None
    place = {l["id"]: (m, i + 1) for m in cat["modules"] for i, l in enumerate(m["l"])}
    regles, nuances, lecons = [], [], {}
    for fid in sorted(cat["fiches"]):
        chemin = os.path.join(LECONS, fid + ".json")
        if not os.path.exists(chemin):
            continue
        j = json.load(open(chemin, encoding="utf-8"))
        mod, rang = place[fid]
        lecons[fid] = {"t": j["titre"], "video": j["video"], "duree": j["duree"], "m": mod["n"], "i": rang, "date": j["date"], "nb": len(j.get("regles", []))}
        for r in j.get("regles", []):
            rr = dict(r)
            rr["l"] = fid
            regles.append(rr)
        for n in j.get("nuances", []):
            nn = dict(n)
            nn["l"] = fid
            nuances.append(nn)
    ids = [r["id"] for r in regles]
    if len(ids) != len(set(ids)):
        err.append("règles en double dans le cerveau")
    principaux = {}
    for r in regles:
        if r.get("principal"):
            if r.get("cle") in principaux:
                err.append("deux règles « principal » pour la clé %s : %s et %s" % (r.get("cle"), principaux[r["cle"]], r["id"]))
            principaux[r.get("cle")] = r["id"]
    for n in nuances:
        for x in n.get("ids", []):
            if x not in ids:
                err.append("nuance %s : règle inconnue %s" % (n["id"], x))

    # Versions : une nouvelle version dès que des règles sont ajoutées, modifiées ou retirées.
    def empreinte(r):
        return json.dumps({k: v for k, v in r.items() if k not in ("v", "maj", "l")}, ensure_ascii=False, sort_keys=True)
    versions = list(ancien["versions"]) if ancien else []
    avant = {r["id"]: r for r in ancien["regles"]} if ancien else {}
    plus = [r["id"] for r in regles if r["id"] not in avant]
    modif = [r["id"] for r in regles if r["id"] in avant and empreinte(r) != empreinte(avant[r["id"]])]
    moins = [{"id": k, "t": v["t"]} for k, v in avant.items() if k not in ids]
    v_cour = versions[-1]["v"] if versions else 0
    nouvelle = None
    if plus or modif or moins:
        v_cour += 1
        touchees = sorted({x[:7] for x in plus + modif} | {x["id"][:7] for x in moins})
        nouvelle = {"v": v_cour, "date": datetime.date.today().isoformat(), "lecons": touchees, "plus": plus, "modif": modif, "moins": moins, "total": len(regles)}
        versions.append(nouvelle)
    for r in regles:
        r["v"] = avant[r["id"]]["v"] if r["id"] in avant else v_cour
        if r["id"] in modif:
            r["maj"] = v_cour
        elif r["id"] in avant and "maj" in avant[r["id"]]:
            r["maj"] = avant[r["id"]]["maj"]
    for n in nuances:
        n["v"] = max([r["v"] for r in regles if r["id"] in n.get("ids", [])] or [v_cour])

    # Missions : couverture (leçons étudiées dans leurs modules) et état.
    missions = []
    for m in conf["missions"]:
        total = faites = 0
        reste = []
        for n, a, b in m.get("mods", []):
            mod = next((x for x in cat["modules"] if x["n"] == n), None)
            if not mod:
                err.append("mission %s : module %s inconnu" % (m["id"], n))
                continue
            for i, l in enumerate(mod["l"], 1):
                if a <= i <= b and not l.get("quiz"):
                    total += 1
                    if l["id"] in cat["fiches"]:
                        faites += 1
                    else:
                        reste.append(nettoyer_titre(l["t"]))
        nb = sum(1 for r in regles if m["id"] in r["m"])
        if m.get("base"):
            etat = "base"
        elif m.get("hors"):
            etat = "hors"
        elif m.get("transversal"):
            etat = "pret" if nb >= 5 else "avenir"
        elif faites:
            etat = "pret"
        elif nb >= 8:  # moins de 8 règles glanées ailleurs : trop mince pour un prompt de mission
            etat = "partiel"
        else:
            etat = "avenir"
        if etat in ("pret", "partiel"):
            for c in ("role", "objectif", "livrables", "donnees", "outils"):
                if not m.get(c):
                    err.append("mission %s : elle a des règles mais pas de « %s » dans missions.json" % (m["id"], c))
        mm = dict(m)
        mm.update({"couv": {"faites": faites, "total": total}, "reste": reste, "nb": nb, "etat": etat})
        maj = [r["v"] for r in regles if m["id"] in r["m"]] + [r.get("maj", 0) for r in regles if m["id"] in r["m"]]
        mm["maj"] = max(maj) if maj else 0
        missions.append(mm)

    cerveau = {
        "v": v_cour,
        "date": versions[-1]["date"] if versions else datetime.date.today().isoformat(),
        "build": cat.get("build", ""),
        "formation": {"t": cat["formation"]["t"], "by": cat["formation"]["by"], "total": cat["formation"]["total"]},
        "modules": [{"n": m["n"], "court": m["court"], "nb": sum(1 for l in m["l"] if not l.get("quiz"))} for m in cat["modules"]],
        "lecons": lecons,
        "missions": missions,
        "mesures": conf["mesures"],
        "saisies": conf["saisies"],
        "validations": conf["validations"],
        "regles": regles,
        "nuances": nuances,
        "versions": versions,
    }
    texte = json.dumps(cerveau, ensure_ascii=False)
    for motif, quoi in PRIVE:
        if re.search(motif, texte):
            err.append("donnée privée possible dans le cerveau (%s) : le dépôt est public" % quoi)
    rapport = "Cerveau v%d · %d règles · %d leçons" % (v_cour, len(regles), len(lecons))
    if nouvelle:
        rapport += " · nouvelle version : +%d règle(s), %d modifiée(s), %d retirée(s)" % (len(plus), len(modif), len(moins))
    else:
        rapport += " · règles inchangées (pas de nouvelle version)"
    return cerveau, err, rapport


def ecrire_cerveau(cat):
    cerveau, err, rapport = construire_cerveau(cat)
    if err:
        print("CERVEAU REFUSÉ")
        for e in err:
            print(" -", e)
        sys.exit(1)
    with open(CERVEAU, "w", encoding="utf-8") as f:
        json.dump(cerveau, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print(rapport)
    prets = [m["court"] + (" (partiel)" if m["etat"] == "partiel" else "") for m in cerveau["missions"] if m["etat"] in ("pret", "partiel")]
    print("Prompts par mission disponibles :", ", ".join(prets) or "aucun")


def cmd_cerveau():
    ecrire_cerveau(charger())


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
    err += verifier_regles(j, conf_missions())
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
    fiche = {k: v for k, v in j.items() if k not in ("regles", "nuances")}  # le temps de lecture ne compte que la fiche
    minutes = max(2, round(len(json.dumps(fiche, ensure_ascii=False).split()) / 180))
    cat["fiches"][j["id"]] = {"titre": j["titre"], "idee": j["idee"], "min": minutes, "date": j["date"]}
    cat["fiches"] = dict(sorted(cat["fiches"].items()))
    enregistrer(cat)
    print("Ajoutée : %s · %s (%d min de lecture) · %d fiches au total" % (j["id"], j["titre"], minutes, len(cat["fiches"])))
    ecrire_cerveau(cat)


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
    cerveau, err, _ = construire_cerveau(cat)
    for e in err:
        ok = False
        print("cerveau →", e)
    if not os.path.exists(CERVEAU):
        ok = False
        print("cerveau → fichier absent (lancer « cerveau »)")
    else:
        publie = json.load(open(CERVEAU, encoding="utf-8"))
        cle = lambda c: json.dumps([c["regles"], c["nuances"], c["missions"], c["lecons"], c["mesures"]], ensure_ascii=False, sort_keys=True)
        sans_v = lambda c: dict(c, regles=[{k: v for k, v in r.items() if k not in ("v", "maj")} for r in c["regles"]], nuances=[{k: v for k, v in n.items() if k != "v"} for n in c["nuances"]], missions=[{k: v for k, v in m.items() if k != "maj"} for m in c["missions"]])
        if cle(sans_v(publie)) != cle(sans_v(cerveau)):
            ok = False
            print("cerveau → pas à jour par rapport aux leçons ou aux missions (lancer « cerveau »)")
    print("OK" if ok else "À CORRIGER", "·", len(fichiers), "leçons ·", len(cerveau["regles"]), "règles · cerveau v%d" % cerveau["v"])
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    a = sys.argv[1:]
    if len(a) >= 2 and a[0] == "page":
        cmd_page(a[1])
    elif len(a) >= 2 and a[0] == "vus":
        cmd_vus(a[1])
    elif len(a) >= 2 and a[0] == "ajouter":
        cmd_ajouter(a[1], force="--forcer" in a)
    elif a[:1] == ["cerveau"]:
        cmd_cerveau()
    elif a[:1] == ["verifier"]:
        cmd_verifier()
    else:
        print(__doc__)
        sys.exit(2)
