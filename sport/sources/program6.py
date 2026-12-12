# Mon Programme v6 (05/12/2026) — programme athlétique hybride, niveau 1, refait de A à Z à la demande de Mohamed.
# Profil : 24 ans, 1,84 m, départ 103 kg, objectif athlétique ; bras et jambes fins → priorité bras, épaules, dos.
# Niveau de départ : 7 à 8 tractions une par une, 2 à 4 dips, 5 à 7 pompes, 3 km de course.
#
# Les règles qu'il a données :
# - 5 séances obligatoires + une 6e le samedi ; chaque séance doit être efficace (~75 min), jamais « légère ».
# - Sa salle a DEUX pièces : la salle poids du corps (barres, tapis de sol, rameurs, caisses en bois, haltères jusqu'à 10 kg,
#   disques) puis la salle machines (machines, haltères lourds, développé couché, tapis de course). Il ne veut pas faire d'allers-retours :
#   tout le bloc « zone 1 » d'abord, UNE traversée, puis la « zone 2 ».
# - Il aime les supersets (1 traction, 2-3 dips, repos). Paires antagonistes : même progrès, moins de temps (Zhang 2025).
# - Poids du corps d'abord ; machines pour les jambes et quand c'est plus efficace. Jamais d'élastiques, de négatives, de dips sur banc.
# - Abdos et obliques 4 fois par semaine. Tapis incliné à la fin des séances.
# - Course : 103 kg au départ → progression course/marche et fractionné en côte (moins de chocs). Coureurs débutants en surpoids :
#   pas plus de 3 km la première semaine (Nielsen 2014). 6 km à la semaine 12, 10 km à la 24, 15 km à la 36, 20 km à la 48.
#
# Modèle : un exercice porte un identifiant global (i) ; le même exercice dans deux séances partage sa progression.
#   ex   : séries × fourchette lo–hi ; kg = charge notée ; stages = paliers [séries, lo, hi] ; inc = reps gagnées par séance ;
#          mk / pct = point de départ calé sur « Mes chiffres » (max de tractions, pompes, dips).
#   rap  : « rappel » facile, dosé d'après un autre exercice (ref, pct) : on entretient le geste, loin de l'échec.
#   z    : 1 = salle poids du corps, 2 = salle machines. k = dessin Workout Guide (sport/img/<k>-1.svg, CC BY-SA 4.0).

def ex(i, n, k, sets, lo, hi, kg=False, step=0, rest="", eff="", per="", c="", harder="", kgl="kg", stages=None, inc=1, mk="", pct=0, mx0=0, leg=False):
    return {"i": i, "n": n, "k": k, "sets": sets, "lo": lo, "hi": hi, "kg": kg, "step": step, "rest": rest, "eff": eff, "per": per, "c": c,
            "harder": harder, "kgl": kgl, "stages": stages, "inc": inc, "mk": mk, "pct": pct, "mx0": mx0, "leg": leg}

def rap(i, n, k, sets, ref, pct, mk="", pct0=0, lo=1, c=""):
    return {"i": i, "n": n, "k": k, "sets": sets, "ref": ref, "pct": pct, "mk": mk, "pct0": pct0, "lo": lo, "hi": lo, "kg": False, "step": 0,
            "rest": "", "eff": "facile, loin de l’échec", "per": "", "c": c, "harder": "", "kgl": "kg", "stages": None, "inc": 1, "leg": False}

def it(n, k, q="", c=""):
    return {"n": n, "k": k, "q": q, "c": c}

def warm(items, sub="6 min · tu montes doucement en température"):
    return {"t": "warm", "title": "Échauffement", "sub": sub, "items": items}

def note(title, sub, items, plyo=False):
    return {"t": "note", "title": title, "sub": sub, "items": items, "plyo": plyo}

def force(title, exs, sub=""):
    return {"t": "force", "title": title, "sub": sub, "ex": exs}

def sup(letter, title, rounds, rest, exs):
    for e in exs:
        e["sets"] = rounds
    return {"t": "force", "sup": True, "L": letter, "title": title, "rounds": rounds, "rest": rest, "ex": exs}

def stretch(items):
    return {"t": "stretch", "title": "Étirements", "sub": "3 min · doux, respiration lente", "items": items}

def tapis(lo, hi, speed, c=""):
    return {"t": "tapis", "lo": lo, "hi": hi, "speed": speed, "c": c}

def zone(z, *blocks):
    for b in blocks:
        b["z"] = z
    return list(blocks)

# ---- exercices partagés entre plusieurs séances (une seule progression) ----
def chin(rounds):
    return ex("chin", "Traction, paumes vers toi", "chin-up", rounds, 1, 3, stages=[[7, 1, 3], [5, 3, 5], [4, 5, 8]], mk="pl", pct=0.4,
              eff="jamais jusqu’à l’échec", harder="tractions lestées",
              c="Menton au-dessus de la barre, tu redescends en contrôlant sans traîner. Une rep ne passe pas ? Tu arrêtes les tractions et tu finis au tirage vertical.")

def dips(rounds):
    return ex("dips", "Dips aux barres", "dip", rounds, 1, 4, stages=[[7, 1, 4], [5, 4, 6], [4, 6, 10]], mk="dips", pct=0.6, mx0=3,
              eff="jamais jusqu’à l’échec", harder="dips lestés (+5 kg)",
              c="Buste presque droit, descends jusqu’à avoir les coudes à 90°, remonte fort. Chaque rep propre.")

def pushup(rounds):
    return ex("pushup", "Pompes", "push-up", rounds, 3, 12, inc=2, mk="pu", pct=0.6, mx0=6, eff="garde 1 ou 2 reps en réserve", harder="pieds surélevés",
              c="Corps gainé comme une planche, poitrine à un poing du sol, pousse fort. Des séries courtes et propres : c’est le total qui compte.")

def aus(rounds):
    return ex("aus", "Tractions australiennes", "inverted-row", rounds, 6, 12, eff="garde 1 ou 2 reps en réserve", harder="pieds surélevés",
              c="Barre à hauteur de hanches, corps droit, tire la poitrine jusqu’à la barre, pause 1 s en haut.")

def chin_rappel(rounds):
    return rap("chinr", "Traction, paumes vers toi (rappel)", "chin-up", rounds, "chin", 0.75, mk="pl", pct0=0.4, lo=1,
               c="Une rep nette, tu lâches. Refaire le geste souvent, c’est ce qui débloque les tractions.")

def pushup_rappel(rounds):
    return rap("pushr", "Pompes (rappel)", "push-up", rounds, "pushup", 0.75, mk="pu", pct0=0.45, lo=2, c="Faciles et parfaites. Tu dois finir chaque série avec de la marge.")

def dips_rappel(rounds):
    return rap("dipsr", "Dips aux barres (rappel)", "dip", rounds, "dips", 0.75, mk="dips", pct0=0.45, lo=1, c="Propres et faciles : la grosse séance de dips, c’est mardi et jeudi.")

def curl(rounds=3):
    return ex("curl", "Curl haltères", "bicep-curl", rounds, 10, 12, kg=True, step=1, kgl="kg / main", eff="la dernière rep doit être dure", c="Coudes collés au corps, zéro élan, redescends lentement.")

def ohtri(rounds=3):
    return ex("ohtri", "Extension triceps au-dessus de la tête", "dumbbell-overhead-tricep-extension", rounds, 10, 14, kg=True, step=1,
              eff="la dernière rep doit être dure", c="Un haltère tenu à deux mains, coudes serrés vers le plafond, descends loin derrière la tête.")

def latr(rounds=3):
    return ex("latr", "Élévations latérales", "lateral-raise", rounds, 12, 15, kg=True, step=1, kgl="kg / main", eff="la dernière rep doit être dure",
              c="Monte les bras jusqu’à l’horizontale, sans élan. C’est ce qui élargit les épaules.")

def knee(rounds=3):
    return ex("knee", "Relevés de genoux, suspendu à la barre", "hanging-knee-raise", rounds, 8, 12, harder="jambes tendues",
              c="Monte les genoux vers la poitrine sans te balancer, redescends lentement. Ta poigne travaille aussi : c’est bon pour les tractions.")

def calf(rounds=3):
    return ex("calf", "Mollets debout", "standing-calf-raise", rounds, 12, 15, kg=True, step=5, leg=True,
              c="Pause 2 s en bas, monte le plus haut possible. Des mollets solides protègent ton tendon d’Achille.")

def ohp(sets=3):
    return ex("ohp", "Développé épaules, haltères assis", "seated-dumbbell-press", sets, 8, 12, kg=True, step=2, kgl="kg / main", rest="90 s",
              eff="garde 2 reps en réserve", c="Dos calé contre le dossier, ventre serré, pousse droit au-dessus de la tête sans cambrer.")

RAMEUR = it("Rameur, tranquille", "rowing", "3 min")
EPAULES = it("Cercles d’épaules et de poignets", "arm-circles", "1 min")
SUSP = it("Suspension à la barre", "dead-hang", "2 × 15 s", "Bras tendus, épaules loin des oreilles.")
POMPES_HAUT = it("Pompes mains surélevées", "incline-push-up", "2 × 6")
AUS_FACILE = it("Tractions australiennes faciles", "inverted-row", "1 × 6")

SESSIONS = [
    {"id": "S3", "emoji": "🦵", "name": "Jambes & abdos", "short": "Jambes", "cls": "sC", "kind": "muscu", "pic": "leg-press", "dur": "~75 min",
     "blocks": zone(1,
         warm([RAMEUR, it("Squats sans poids", "bodyweight-squat", "2 × 10"), it("Ponts fessiers", "glute-bridge", "2 × 10"),
               it("Balancements de jambes", "leg-swings-stretch", "10 / côté")]),
         note("Sauts, à frais", "explosif · 1 min de repos entre les séries · réception douce", [
             it("Saut sur caisse", "jump-squat", "3 × 4", "Saute sur la caisse, redescends en marchant : zéro choc pour les genoux."),
             it("Saut en longueur sans élan", "jump-squat", "3 × 3", "Pieds joints, tu tiens la réception 2 secondes. C’est un de tes tests de niveau."),
             it("Petits rebonds sur place", "jump-rope", "2 × 10", "Jambes presque tendues, contacts très courts : ça prépare tes tendons à la course.")], plyo=True),
         sup("A", "jambes + abdos", 3, "90 s après les deux", [
             ex("bulg", "Fentes bulgares", "bulgarian-split-squat", 3, 8, 12, kg=True, step=2, kgl="kg / main", per="/ jambe", leg=True, eff="garde 2 reps en réserve",
                c="Pied arrière posé sur le banc, buste droit, descends lentement. Sans poids au début ; à 12 partout, prends des haltères."),
             knee()]),
         sup("B", "gainage", 3, "45 s", [
             ex("plank", "Planche sur les avant-bras", "plank", 3, 30, 45, per="s", c="Fessiers et ventre serrés, corps droit de la tête aux talons."),
             ex("deadbug", "Dead bug", "dead-bug", 3, 8, 10, per="/ côté", c="Sur le dos, bas du dos collé au sol. Bras et jambe opposés s’allongent lentement.")]),
     ) + zone(2,
         force("Force jambes", [
             ex("press", "Presse à cuisses", "leg-press", 4, 8, 10, kg=True, step=10, rest="2 min", eff="garde 2 reps en réserve", leg=True,
                c="Pieds largeur d’épaules, descends jusqu’à avoir les genoux à 90°, pousse sans verrouiller les genoux en haut."),
             ex("rdl", "Soulevé de terre roumain, haltères", "dumbbell-romanian-deadlift", 3, 8, 10, kg=True, step=2, kgl="kg / main", rest="90 s", eff="garde 2 reps en réserve", leg=True,
                c="Recule les fesses, dos plat, les haltères glissent le long des jambes. Tu dois sentir l’arrière des cuisses s’étirer.")],
               "lourd et propre : des jambes fortes rendent la course plus facile"),
         sup("C", "arrière de cuisse + mollets", 3, "75 s", [
             ex("lcurl", "Leg curl assis", "seated-leg-curl", 3, 10, 12, kg=True, step=5, leg=True, eff="la dernière rep doit être dure", c="Amplitude complète, retour lent sur 2 secondes."),
             calf()]),
         tapis(10, 15, "4,0–4,3", "Court après les jambes : on ménage tes mollets."),
         stretch([it("Fléchisseurs de hanche", "kneeling-hip-flexor-stretch", "2 × 30 s / côté"), it("Arrière des cuisses", "hamstring-stretch", "2 × 30 s / côté"),
                  it("Mollets au mur", "wall-calf-stretch", "2 × 30 s / côté")]),
     )},

    {"id": "S1", "emoji": "🔥", "name": "Poussée : pecs, épaules, triceps", "short": "Poussée", "cls": "sB", "kind": "muscu", "pic": "dip", "dur": "~75 min",
     "blocks": zone(1,
         warm([RAMEUR, EPAULES, POMPES_HAUT, SUSP]),
         sup("A", "force", 6, "90 s après les deux", [dips(6), chin_rappel(6)]),
         sup("B", "volume", 4, "75 s", [
             pushup(4),
             ex("oiseau", "Oiseau, buste penché", "bent-over-rear-delt-raise", 4, 12, 15, kg=True, step=1, kgl="kg / main", eff="léger et lent",
                c="Buste penché, dos plat, écarte les bras sur les côtés. L’arrière d’épaule garde tes épaules en bonne santé.")]),
         sup("C", "épaules + triceps", 3, "60 s", [latr(), ohtri()]),
     ) + zone(2,
         force("Force : barre et haltères lourds", [
             ex("bench", "Développé couché à la barre", "bench-press", 4, 6, 10, kg=True, step=2.5, rest="2 min", eff="garde 2 reps en réserve",
                c="Omoplates serrées, pieds au sol, la barre descend au milieu de la poitrine. Demande à quelqu’un de te parer dès que c’est lourd."),
             ohp()]),
         tapis(15, 25, "4,3–4,8"),
         stretch([it("Pectoraux contre un montant", "doorway-chest-stretch", "2 × 30 s / côté"), it("Épaule, bras croisé", "cross-body-shoulder-stretch", "2 × 30 s / côté"),
                  it("Triceps, bras derrière la tête", "overhead-tricep-extension", "30 s / côté")]),
     )},

    {"id": "S4", "emoji": "⚡", "name": "Vitesse & HIIT", "short": "HIIT", "cls": "sH", "kind": "course", "pic": "running", "dur": "~75 min",
     "blocks": zone(1,
         warm([it("Rameur, de plus en plus vite", "rowing", "3 min"), it("Montées de genoux", "high-knees", "2 × 20 s"), it("Squats sans poids", "bodyweight-squat", "10"),
               POMPES_HAUT]),
         note("Agilité, à frais", "à fond · repos complet 1 min entre les passages", [
             it("Navette 5-10-5", "lateral-shuffle", "4 passages", "Appuis bas, pousse fort à chaque changement de direction. Pas la place ? Pas chassés, 4 × 10 m.")]),
         {"t": "circuit", "title": "Circuit athlète", "tours": 3, "min": "18–20", "rest": "1 min 30 à la fin de chaque tour", "st": [
             it("Tractions australiennes", "inverted-row", "8"), it("Pompes mains surélevées", "incline-push-up", "8"), it("Montées sur caisse", "step-up", "8 / jambe"),
             it("Rameur, vite", "rowing", "200 m"), it("Mountain climbers", "mountain-climber", "20")]},
         sup("A", "bras & épaules", 3, "60 s après les trois", [curl(), ohtri(), latr()]),
     ) + zone(2,
         {"t": "run", "run": {"t": "inter", "c": "Sur le tapis, pente 4 à 6 %. Pendant l’effort tu ne peux plus parler ; tu récupères en marchant. La côte donne le même travail du cœur avec moins de chocs pour tes genoux et tes tibias."}},
         tapis(8, 12, "4,0–4,3", "Retour au calme."),
         stretch([it("Mollets au mur", "wall-calf-stretch", "2 × 30 s / côté"), it("Fléchisseurs de hanche", "kneeling-hip-flexor-stretch", "2 × 30 s / côté"),
                  it("Pectoraux contre un montant", "doorway-chest-stretch", "2 × 30 s")]),
     )},

    {"id": "S2", "emoji": "💪", "name": "Tirage : dos & biceps", "short": "Tirage", "cls": "sA", "kind": "muscu", "pic": "chin-up", "dur": "~75 min",
     "blocks": zone(1,
         warm([RAMEUR, EPAULES, SUSP, it("Tirages d’omoplates", "scapular-pull-up", "2 × 6", "Bras tendus, tu montes seulement en serrant les omoplates."), AUS_FACILE]),
         sup("A", "force", 7, "90 s à 2 min après les deux", [chin(7), dips(7)]),
         sup("B", "dos + obliques", 4, "75 s", [
             aus(4),
             ex("sidepl", "Planche latérale", "side-plank", 4, 20, 40, per="s / côté", c="Sur un avant-bras, hanches hautes, corps aligné. Ce sont tes obliques qui tiennent.")]),
         sup("C", "biceps + obliques", 3, "60 s", [
             curl(),
             ex("twist", "Rotations russes", "russian-twist", 3, 16, 20, harder="avec un disque de 5 kg",
                c="Assis, buste incliné en arrière, pieds au sol. Ce sont les épaules qui tournent, pas seulement les bras.")]),
     ) + zone(2,
         force("Force dos", [
             ex("latpull", "Tirage vertical, prise serrée paumes vers toi", "close-grip-lat-pulldown", 4, 8, 10, kg=True, step=5, rest="2 min", eff="garde 2 reps en réserve",
                c="C’est ta traction à charge réglable : poitrine sortie, tire la barre en haut du torse, coudes vers les hanches."),
             ex("dbrow", "Rowing haltère lourd, un bras", "one-arm-dumbbell-row", 3, 8, 10, kg=True, step=2, per="/ côté", rest="75 s", eff="garde 2 reps en réserve",
                c="Une main et un genou sur le banc, dos plat, tire l’haltère vers la hanche.")],
               "les machines donnent le volume que les tractions ne donnent pas encore"),
         tapis(15, 25, "4,3–4,8"),
         stretch([it("Grand dorsal", "childs-pose", "2 × 30 s"), it("Biceps et avant-bras", "doorway-chest-stretch", "2 × 30 s / côté"), it("Haut du dos, en rotation", "torso-twist-stretch", "2 × 30 s")]),
     )},

    {"id": "S5", "emoji": "🏃", "name": "Sortie longue", "short": "Longue", "cls": "sE", "kind": "course", "pic": "running", "dur": "~60–80 min", "z2": "Course, puis salle machines",
     "blocks": zone(1,
         warm([it("Rameur ou marche rapide", "rowing", "3 min"), it("Balancements de jambes", "leg-swings-stretch", "10 / côté"), it("Ponts fessiers", "glute-bridge", "10")],
              "4 min · souple"),
         sup("A", "rappel haut du corps", 4, "1 min", [chin_rappel(4), pushup_rappel(4)]),
         note("Gainage du coureur", "2 tours · enchaîne sans pause", [
             it("Dead bug", "dead-bug", "8 / côté"), it("Planche latérale", "side-plank", "20–30 s / côté"), it("Pont fessier sur une jambe", "single-leg-glute-bridge", "8 / côté")]),
     ) + zone(2,
         {"t": "run", "run": {"t": "long", "c": "Sur le tapis (pente 1 %) ou dehors. Tu dois pouvoir parler en phrases complètes ; sinon tu ralentis ou tu marches. Douleur vive à un tibia, un genou ou au tendon d’Achille : tu arrêtes de courir et tu finis en marchant."}},
         force("Mollets blindés", [calf(), ex("soleus", "Mollets assis", "seated-calf-raise", 2, 15, 20, kg=True, step=5, leg=True, c="Genoux pliés, lent, pause en bas.")],
               "5 min : la meilleure assurance contre les blessures de course"),
         tapis(8, 10, "4,0", "Retour au calme, très tranquille."),
         stretch([it("Arrière des cuisses", "hamstring-stretch", "2 × 30 s / côté"), it("Mollets au mur", "wall-calf-stretch", "2 × 30 s / côté"),
                  it("Fléchisseurs de hanche", "kneeling-hip-flexor-stretch", "2 × 30 s / côté"), it("Fessiers et hanches", "worlds-greatest-stretch", "2 × 30 s / côté")]),
     )},

    {"id": "B", "emoji": "⭐", "name": "6e séance · haut du corps & abdos", "short": "6e séance", "cls": "sK", "kind": "bonus", "pic": "pull-up", "dur": "~75 min",
     "blocks": zone(1,
         warm([RAMEUR, EPAULES, SUSP, AUS_FACILE]),
         sup("A", "force", 6, "90 s après les deux", [chin(6), dips_rappel(6)]),
         sup("B", "volume + épaules larges", 4, "75 s après les trois", [pushup(4), aus(4), latr(4)]),   # v7 : épaules plus larges (élévations latérales 3 fois par semaine)
         sup("C", "abdos & obliques", 3, "45 s après les trois", [
             knee(),
             ex("bicy", "Crunch vélo", "bicycle-crunch", 3, 16, 20, c="Coude vers le genou opposé, lentement, le bas du dos reste au sol."),
             ex("hollow", "Gainage creux", "hollow-body-hold", 3, 20, 30, per="s", c="Sur le dos, bras et jambes décollés, bas du dos écrasé au sol. Trop dur : plie les genoux.")]),
     ) + zone(2,
         force("Épaules", [ohp()]),
         sup("D", "bras lourds", 3, "60 s", [
             ex("ezcurl", "Curl à la barre (ou haltères lourds)", "ez-bar-curl", 3, 8, 12, kg=True, step=2.5, eff="la dernière rep doit être dure", c="Coudes fixes, buste immobile, descente lente."),
             ex("pushdown", "Triceps à la poulie", "tricep-pushdown", 3, 10, 14, kg=True, step=2.5, eff="la dernière rep doit être dure", c="Coudes collés au corps, tends les bras à fond, remonte lentement.")]),
         tapis(20, 30, "4,5–5,0", "Ton moteur de la semaine : une allure où tu peux encore parler."),
         stretch([it("Grand dorsal", "childs-pose", "2 × 30 s"), it("Pectoraux contre un montant", "doorway-chest-stretch", "2 × 30 s / côté"), it("Mollets au mur", "wall-calf-stretch", "2 × 30 s / côté")]),
     )},

    {"id": "R", "emoji": "😴", "name": "Repos", "short": "Repos", "cls": "sN", "kind": "recup", "pic": "walking", "dur": "",
     "blocks": [{"t": "note", "z": 0, "title": "Repos", "sub": "", "items": [it("Sommeil, protéines, eau", "walking", "7 à 9 h de sommeil", "C’est pendant le repos que le corps construit.")]}]},
]

# Niveaux de 12 semaines. Passage : au moins 4 critères sur 5, sinon 3 semaines de plus.
LEVELS = [
    {"n": 1, "to": 2, "name": "Base", "pl": 5, "pu": 25, "dips": 8, "km": 6, "broad": 205, "unlock": "pompes pieds surélevés, dips lestés, tractions par séries de 4 à 5"},
    {"n": 2, "to": 3, "name": "Force & volume", "pl": 10, "pu": 40, "dips": 12, "km": 10, "broad": 220, "unlock": "pompes explosives, tractions en pronation, fractionné 5 × 4 min"},
    {"n": 3, "to": 4, "name": "Puissance", "pl": 15, "pu": 50, "dips": 15, "km": 15, "broad": 235, "unlock": "tractions lestées, allure 20 km, 3e sortie de course"},
    {"n": 4, "to": 5, "name": "Objectif 20 km", "pl": 18, "pu": 60, "dips": 20, "km": 20, "broad": 245, "unlock": "tu cours tes 20 km"},
]
