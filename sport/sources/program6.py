# Mon Programme v6 (05/12/2026), revu en v8 (14/12/2026) — programme athlétique hybride, niveau 1.
# v8, à sa demande : 3 séances du haut + 2 de jambes du lundi au vendredi, tapis incliné à la fin de CHAQUE séance, HIIT en marche
# inclinée (pas de course : il pèse environ 100 kg, on protège chevilles et genoux), samedi au choix avec les « détails »
# (cou, trapèzes, avant-bras, tibias, obliques — UNE fois par semaine, le samedi seulement, à sa demande) et la course.
# v8.2 (15/12/2026) : jamais d'abdos au milieu d'une séance : le muscle du jour d'abord, puis les abdos, puis le tapis. en marche / course. Haut ≈ 80 % poids du corps ; jambes surtout aux machines.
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

# ---- v8 (14/12/2026) : les « détails » qui changent l'allure (cou, trapèzes, avant-bras, tibias, obliques) ----
def shrug(rounds=3):
    return ex("shrug", "Haussements d’épaules, haltères lourds", "dumbbell-shrug", rounds, 12, 15, kg=True, step=2, kgl="kg / main", eff="la dernière rep doit être dure",
              c="Bras tendus, monte les épaules vers les oreilles, pause 1 s en haut, redescends lentement. Les trapèzes donnent un cou plus épais.")

def neckf(rounds=3):
    return ex("neckf", "Cou : flexion, allongé sur le dos", "neck-flexion", rounds, 15, 20, kg=True, step=1.25, kgl="kg",
              eff="léger, lent, jamais d’à-coup",
              c="Allongé sur un banc, la tête dépasse. Un petit disque sur le front, tenu à deux mains sur une serviette. Rentre le menton vers la poitrine, redescends lentement. Commence sans poids.")

def necke(rounds=3):
    return ex("necke", "Cou : extension, allongé sur le ventre", "neck-extension", rounds, 15, 20, kg=True, step=1.25, kgl="kg",
              eff="léger, lent, jamais d’à-coup",
              c="Sur le ventre sur un banc, la tête dépasse. Un petit disque derrière la tête, tenu à deux mains. Relève la tête jusqu’à regarder devant toi, redescends lentement. Commence sans poids.")

def tib(rounds=3):
    return ex("tib", "Tibias contre le mur", "tibialis-raise", rounds, 15, 25, harder="sur une seule jambe",
              c="Dos et fesses contre le mur, talons à 30 cm du mur. Monte les pointes de pieds le plus haut possible, pause 1 s. Ça donne du volume devant le tibia et protège tes tibias quand tu cours.")

def wcurl(rounds=3):
    return ex("wcurl", "Avant-bras : curl des poignets", "wrist-curl", rounds, 15, 20, kg=True, step=1, kgl="kg / main", eff="brûlure à la fin, c’est normal",
              c="Avant-bras posés sur le banc, paumes vers le haut, poignets dans le vide. Laisse rouler l’haltère dans les doigts, puis remonte en pliant les poignets.")

def wext(rounds=3):
    return ex("wext", "Avant-bras : extension des poignets", "wrist-extension", rounds, 15, 20, kg=True, step=1, kgl="kg / main", eff="léger et lent",
              c="Même position, paumes vers le bas. Relève le dos de la main. C’est le dessus de l’avant-bras, celui qu’on voit manches relevées.")

def hammer(rounds=3):
    return ex("hammer", "Curl marteau", "hammer-curl", rounds, 8, 12, kg=True, step=1, kgl="kg / main", eff="la dernière rep doit être dure",
              c="Pouces vers le haut, coudes collés au corps. Il épaissit le bras et l’avant-bras en même temps.")

def farmer(rounds=3):
    return ex("farmer", "Marche du fermier, haltères lourds", "farmer-carry", rounds, 30, 45, kg=True, step=2, kgl="kg / main", per="s",
              c="Un haltère lourd dans chaque main, épaules basses, ventre serré, petits pas. Avant-bras, poigne, trapèzes et gainage d’un coup.")

def hlr(rounds=3):
    return ex("hlr", "Relevés de genoux sur le côté, suspendu", "hanging-knee-raise", rounds, 6, 10, per="/ côté", harder="jambes tendues",
              c="Suspendu à la barre, monte les genoux vers une épaule, puis vers l’autre. Sans te balancer. C’est le travail des obliques et du bas du ventre (le « V »).")

def chop(rounds=3):
    return ex("chop", "Bûcheron à la poulie", "cable-woodchop", rounds, 10, 12, kg=True, step=2.5, per="/ côté", eff="tourne avec le buste, pas avec les bras",
              c="Poulie en haut, tire en diagonale vers la hanche opposée, bras presque tendus. Ce sont les obliques qui tournent.")

def oiseau(rounds=4):
    return ex("oiseau", "Oiseau, buste penché", "bent-over-rear-delt-raise", rounds, 12, 15, kg=True, step=1, kgl="kg / main", eff="léger et lent",
              c="Buste penché, dos plat, écarte les bras sur les côtés. L’arrière d’épaule donne l’épaule ronde vue de côté.")

def sidepl(rounds=4):
    return ex("sidepl", "Planche latérale", "side-plank", rounds, 20, 40, per="s / côté", c="Sur un avant-bras, hanches hautes, corps aligné. Ce sont tes obliques qui tiennent.")

def plank(rounds=3):
    return ex("plank", "Planche sur les avant-bras", "plank", rounds, 30, 45, per="s", c="Fessiers et ventre serrés, corps droit de la tête aux talons.")

RAMEUR = it("Rameur, tranquille", "rowing", "3 min")
EPAULES = it("Cercles d’épaules et de poignets", "arm-circles", "1 min")
SUSP = it("Suspension à la barre", "dead-hang", "2 × 15 s", "Bras tendus, épaules loin des oreilles.")
POMPES_HAUT = it("Pompes mains surélevées", "incline-push-up", "2 × 6")
AUS_FACILE = it("Tractions australiennes faciles", "inverted-row", "1 × 6")

def hiit():   # v8 : le HIIT se fait en marchant sur le tapis en côte : le cœur travaille, les chevilles et les genoux sont épargnés
    return note("HIIT en côte, sans courir", "8 min · tu marches vite en côte, tu ne cours pas", [
        it("Côte forte, marche rapide", "treadmill-incline-walk", "4 × 1 min", "Pente 12 à 15 %, 5 à 5,5 km/h, sans tenir les barres. Tu dois souffler fort."),
        it("Récupération, pente douce", "walking", "4 × 1 min", "Pente 3 %, 4 km/h. Tu reprends ton souffle et tu repars.")])

TAPIS_C = "Pente 8 à 12 %, sans tenir les barres. Pour progresser : la durée d’abord, puis la pente, jamais les deux la même semaine. Pas de course en pente."

SESSIONS = [
    # ---------- lundi : Haut A, poussée lourde ----------
    {"id": "S1", "emoji": "🔥", "name": "Haut A · poussée : pecs, épaules, triceps", "short": "Haut A", "cls": "sB", "kind": "muscu", "pic": "dip", "dur": "~75 min",
     "blocks": zone(1,
         warm([RAMEUR, EPAULES, POMPES_HAUT, SUSP]),
         sup("A", "force", 6, "90 s après les deux", [dips(6), chin_rappel(6)]),
         sup("B", "volume + arrière d’épaule", 4, "75 s", [pushup(4), oiseau(4)]),
         sup("C", "bras + épaules larges", 3, "60 s après les trois", [ohtri(), curl(), latr()]),
     ) + zone(2,
         force("Force : développé couché", [
             ex("bench", "Développé couché à la barre", "bench-press", 4, 6, 10, kg=True, step=2.5, rest="2 min", eff="garde 2 reps en réserve",
                c="Omoplates serrées, pieds au sol, la barre descend au milieu de la poitrine. Demande à quelqu’un de te parer dès que c’est lourd.")]),
         hiit(),
         tapis(12, 20, "4,5–5,5", TAPIS_C),
         stretch([it("Pectoraux contre un montant", "doorway-chest-stretch", "2 × 30 s / côté"), it("Épaule, bras croisé", "cross-body-shoulder-stretch", "2 × 30 s / côté")]),
     )},

    # ---------- mardi : Bas A, quadriceps ----------
    {"id": "S3", "emoji": "🦵", "name": "Bas A · quadriceps & abdos", "short": "Bas A", "cls": "sC", "kind": "muscu", "pic": "leg-press", "dur": "~75 min",
     "blocks": zone(1,
         warm([RAMEUR, it("Squats sans poids", "bodyweight-squat", "2 × 10"), it("Ponts fessiers", "glute-bridge", "2 × 10"),
               it("Balancements de jambes", "leg-swings-stretch", "10 / côté")]),
         note("Sauts, à frais (peu, mais bien)", "explosif · 1 min de repos · réception douce, jamais de rebonds", [
             it("Saut sur caisse", "jump-squat", "3 × 3", "Saute sur une caisse basse, redescends en marchant : zéro choc pour les genoux."),
             it("Saut en longueur sans élan", "jump-squat", "2 × 3", "Pieds joints, tu tiens la réception 2 secondes. C’est un de tes tests de niveau. Une douleur au genou : tu sautes cette partie.")], plyo=True),
         force("Jambes : fentes bulgares", [
             ex("bulg", "Fentes bulgares", "bulgarian-split-squat", 3, 8, 12, kg=True, step=2, kgl="kg / main", per="/ jambe", leg=True, rest="90 s", eff="garde 2 reps en réserve",
                c="Pied arrière posé sur le banc, buste droit, descends lentement. À 12 partout, l’haltère monte.")]),
     ) + zone(2,
         force("Force quadriceps", [
             ex("press", "Presse à cuisses", "leg-press", 4, 8, 12, kg=True, step=10, rest="2 min", eff="garde 2 reps en réserve", leg=True,
                c="Pieds largeur d’épaules, descends jusqu’à avoir les genoux à 90°, pousse sans verrouiller les genoux en haut."),
             ex("lext", "Leg extension", "leg-extension", 3, 10, 15, kg=True, step=5, leg=True, eff="la dernière rep doit être dure",
                c="Tends les jambes à fond, pause 1 s en haut, redescends en 2 secondes. C’est le volume du devant de la cuisse.")],
               "les machines : là où tes jambes prennent le plus vite"),
         sup("A", "arrière de cuisse + mollets", 3, "75 s", [
             ex("lcurl", "Leg curl assis", "seated-leg-curl", 3, 10, 12, kg=True, step=5, leg=True, eff="la dernière rep doit être dure", c="Amplitude complète, retour lent sur 2 secondes."),
             calf()]),
         sup("B", "abdos, une fois les jambes finies", 3, "45 s", [plank(3), ex("deadbug", "Dead bug", "dead-bug", 3, 8, 10, per="/ côté", c="Sur le dos, bas du dos collé au sol. Bras et jambe opposés s’allongent lentement.")]),
         tapis(20, 25, "4,5–5,0", TAPIS_C),
         stretch([it("Fléchisseurs de hanche", "kneeling-hip-flexor-stretch", "2 × 30 s / côté"), it("Arrière des cuisses", "hamstring-stretch", "2 × 30 s / côté"),
                  it("Mollets au mur", "wall-calf-stretch", "2 × 30 s / côté")]),
     )},

    # ---------- mercredi : Haut B, tirage lourd ----------
    {"id": "S2", "emoji": "💪", "name": "Haut B · tirage : dos & biceps", "short": "Haut B", "cls": "sA", "kind": "muscu", "pic": "chin-up", "dur": "~75 min",
     "blocks": zone(1,
         warm([RAMEUR, EPAULES, SUSP, it("Tirages d’omoplates", "scapular-pull-up", "2 × 6", "Bras tendus, tu montes seulement en serrant les omoplates."), AUS_FACILE]),
         sup("A", "force", 7, "90 s à 2 min après les deux", [chin(7), dips(7)]),
         sup("B", "dos + arrière d’épaule", 4, "75 s", [aus(4), oiseau(4)]),
         sup("C", "bras", 3, "60 s après les deux", [hammer(), ohtri()]),
     ) + zone(2,
         force("Force dos", [
             ex("latpull", "Tirage vertical, prise serrée paumes vers toi", "close-grip-lat-pulldown", 4, 8, 10, kg=True, step=5, rest="2 min", eff="garde 2 reps en réserve",
                c="C’est ta traction à charge réglable : poitrine sortie, tire la barre en haut du torse, coudes vers les hanches. Le dos large fait le « V »."),
             ex("dbrow", "Rowing haltère lourd, un bras", "one-arm-dumbbell-row", 3, 8, 10, kg=True, step=2, per="/ côté", rest="75 s", eff="garde 2 reps en réserve",
                c="Une main et un genou sur le banc, dos plat, tire l’haltère vers la hanche.")],
               "les machines donnent le volume que les tractions ne donnent pas encore"),
         hiit(),
         tapis(12, 20, "4,5–5,5", TAPIS_C),
         stretch([it("Grand dorsal", "childs-pose", "2 × 30 s"), it("Haut du dos, en rotation", "torso-twist-stretch", "2 × 30 s")]),
     )},

    # ---------- jeudi : Bas B, arrière de cuisse, fessiers, obliques ----------
    {"id": "S4", "emoji": "🍑", "name": "Bas B · arrière de cuisse, fessiers & abdos", "short": "Bas B", "cls": "sH", "kind": "muscu", "pic": "hip-thrust", "dur": "~75 min",
     "blocks": zone(1,
         warm([RAMEUR, it("Ponts fessiers", "glute-bridge", "2 × 10"), it("Squats sans poids", "bodyweight-squat", "10"), it("Balancements de jambes", "leg-swings-stretch", "10 / côté")]),
         force("Jambes : montées sur caisse", [
             ex("stepup", "Montées sur caisse, haltères", "step-up", 3, 8, 12, kg=True, step=2, kgl="kg / main", per="/ jambe", leg=True, rest="90 s", eff="garde 2 reps en réserve",
                c="Pose tout le pied sur la caisse, pousse avec la jambe du haut, redescends en contrôlant. Sans sauter.")]),
     ) + zone(2,
         force("Force arrière de cuisse & fessiers", [
             ex("rdl", "Soulevé de terre roumain, haltères", "dumbbell-romanian-deadlift", 4, 8, 10, kg=True, step=2, kgl="kg / main", rest="2 min", eff="garde 2 reps en réserve", leg=True,
                c="Recule les fesses, dos plat, les haltères glissent le long des jambes. Tu dois sentir l’arrière des cuisses s’étirer."),
             ex("hipthr", "Hip thrust à la barre (ou à la machine)", "hip-thrust", 3, 8, 12, kg=True, step=5, rest="90 s", eff="garde 2 reps en réserve", leg=True,
                c="Haut du dos sur le banc, barre sur les hanches avec une mousse. Pousse avec les talons, serre les fessiers 1 s en haut.")]),
         sup("A", "arrière de cuisse + mollets", 3, "60 s après les deux", [
             ex("lcurl", "Leg curl assis", "seated-leg-curl", 3, 10, 12, kg=True, step=5, leg=True, eff="la dernière rep doit être dure", c="Amplitude complète, retour lent sur 2 secondes."),
             ex("soleus", "Mollets assis", "seated-calf-raise", 3, 15, 20, kg=True, step=5, leg=True, c="Genoux pliés, lent, pause en bas.")]),
         sup("B", "abdos, une fois les jambes finies", 3, "45 s", [
             ex("revcr", "Relevé de bassin au sol", "reverse-crunch", 3, 10, 15, harder="sur un banc incliné",
                c="Sur le dos, genoux pliés. Décolle le bassin du sol en ramenant les genoux vers la poitrine, sans élan."),
             sidepl(3)]),
         tapis(20, 25, "4,5–5,0", TAPIS_C),
         stretch([it("Arrière des cuisses", "hamstring-stretch", "2 × 30 s / côté"), it("Fessiers et hanches", "worlds-greatest-stretch", "2 × 30 s / côté"),
                  it("Mollets au mur", "wall-calf-stretch", "2 × 30 s / côté")]),
     )},

    # ---------- vendredi : Haut C, épaules, bras, haut des pecs ----------
    {"id": "S5", "emoji": "🎯", "name": "Haut C · épaules, bras & haut des pecs", "short": "Haut C", "cls": "sE", "kind": "muscu", "pic": "lateral-raise", "dur": "~75 min",
     "blocks": zone(1,
         warm([RAMEUR, EPAULES, POMPES_HAUT, SUSP]),
         sup("A", "volume haut du corps", 4, "75 s après les deux", [pushup(4), aus(4)]),
         sup("B", "épaules larges + triceps", 4, "60 s après les deux", [latr(4), ohtri(4)]),
     ) + zone(2,
         force("Épaules & haut des pecs", [
             ohp(3),
             ex("incdb", "Développé incliné, haltères", "incline-dumbbell-press", 3, 8, 12, kg=True, step=2, kgl="kg / main", rest="90 s", eff="garde 2 reps en réserve",
                c="Banc incliné à 30°, omoplates serrées, descends les haltères au niveau du haut de la poitrine. C’est le haut des pecs, sous la clavicule.")]),
         sup("C", "bras lourds", 3, "60 s", [
             ex("ezcurl", "Curl à la barre (ou haltères lourds)", "ez-bar-curl", 3, 8, 12, kg=True, step=2.5, eff="la dernière rep doit être dure", c="Coudes fixes, buste immobile, descente lente."),
             ex("pushdown", "Triceps à la poulie", "tricep-pushdown", 3, 10, 14, kg=True, step=2.5, eff="la dernière rep doit être dure", c="Coudes collés au corps, tends les bras à fond, remonte lentement.")]),
         hiit(),
         tapis(12, 20, "4,5–5,5", TAPIS_C),
         stretch([it("Pectoraux contre un montant", "doorway-chest-stretch", "2 × 30 s / côté"), it("Triceps, bras derrière la tête", "overhead-tricep-extension", "30 s / côté")]),
     )},

    # ---------- samedi : au choix. Les « détails » qui changent l'allure, puis la course en marche / course (ou son foot) ----------
    {"id": "B", "emoji": "⭐", "name": "Samedi au choix · détails & course", "short": "Samedi", "cls": "sK", "kind": "bonus", "pic": "farmer-carry", "dur": "~60–75 min",
     "z2": "Course ou tapis, puis salle machines",
     "blocks": zone(1,
         warm([it("Rameur ou marche rapide", "rowing", "3 min"), EPAULES, it("Balancements de jambes", "leg-swings-stretch", "10 / côté")], "4 min · souple"),
         note("Ton samedi, comme tu veux", "facultatif · un foot ou un basket compte aussi (« ➕ Ajouter »)", [
             it("Les détails d’abord (30 min)", "farmer-carry", "", "Cou, trapèzes, avant-bras, tibias, le « V » : les petits muscles qu’on oublie et qui changent l’allure. C’est le seul jour où tu les fais."),
             it("Puis la course en marche / course", "running", "", "Ou le tapis incliné, si tes chevilles ou tes genoux tirent.")]),
         sup("A", "cou", 3, "45 s", [neckf(3), necke(3)]),
         sup("B", "avant-bras & poigne", 3, "45 s après les trois", [wcurl(3), wext(3),
             ex("hang", "Suspension la plus longue", "dead-hang", 3, 20, 45, per="s", harder="à une main, en alternant",
                c="Bras tendus, épaules loin des oreilles. Ta poigne tient tes tractions.")]),
         sup("C", "tibias + V", 3, "45 s", [tib(3), hlr(3)]),
     ) + zone(2,
         sup("D", "trapèzes + obliques", 3, "45 s", [shrug(3), chop(3)]),
         {"t": "run", "run": {"t": "long", "c": "En marche / course, sur le plat (tapis pente 1 % ou dehors), avec de bonnes chaussures. Tu dois pouvoir parler en phrases complètes. Jamais plus de 10 % de plus que la semaine d’avant. Douleur à un tibia, un genou, une cheville ou au tendon d’Achille : tu arrêtes de courir et tu finis au tapis incliné."}},
         force("Mollets blindés", [calf(2)], "5 min : la meilleure assurance contre les blessures de course"),
         tapis(10, 15, "4,5", "Retour au calme en marche inclinée. " + TAPIS_C),
         stretch([it("Arrière des cuisses", "hamstring-stretch", "2 × 30 s / côté"), it("Mollets au mur", "wall-calf-stretch", "2 × 30 s / côté"),
                  it("Fléchisseurs de hanche", "kneeling-hip-flexor-stretch", "2 × 30 s / côté")]),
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
