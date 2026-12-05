# Mon Programme v4.1 — programme athlétique hybride (étude transmise par Mohamed le 03/12/2026), niveau 1.
# Profil : 24 ans, 1,84 m, 103 kg → 86 kg athlétique. 5 séances obligatoires + 1 bonus facultative (S6).
# Chaque séance : échauffement RAMP → bloc principal (pliométrie / agilité toujours en premier, à frais)
#                 → tapis incliné 15 % (toujours à la fin, sans tenir les poignées) → étirements ciblés (4 min).
# Interdits : tractions négatives, élastiques, dips sur banc. Poids du corps + haltères pour les bras, machines pour les jambes.
# k = dessin Workout Guide (sport/img/<k>-1.svg, CC BY-SA 4.0, Bryl Lim / Everkinetic).
# t : reps (fourchette lo–hi ; kg = charge ; kgl = libellé du champ) · ladder (tractions en clusters)

def ex(i, n, k, t, sets, lo=None, hi=None, kg=False, step=0, rest="", rir="", per="", c="", harder="", lv="", kgl="kg"):
    return {"i": i, "n": n, "k": k, "t": t, "sets": sets, "lo": lo, "hi": hi, "kg": kg, "step": step, "rest": rest, "rir": rir,
            "per": per, "c": c, "harder": harder, "lv": lv, "kgl": kgl}

def it(n, k, q="", c=""):
    return {"n": n, "k": k, "q": q, "c": c}

def warm(items, sub="8–10 min · zéro étirement statique avant l’effort"):
    return {"t": "warm", "title": "Échauffement RAMP", "sub": sub, "items": items}

def stretch(items):
    return {"t": "stretch", "title": "Étirements ciblés", "sub": "4 min max · doux, respiration lente", "items": items}

def tapis(lo, hi, speed, c=""):
    return {"t": "tapis", "lo": lo, "hi": hi, "speed": speed, "c": c}

SESSIONS = [
    {"id": "S1", "emoji": "🔥", "name": "Poussée & triceps", "short": "Poussée", "cls": "sB", "kind": "muscu", "pic": "dip", "dur": "~70 min",
     "blocks": [
         warm([it("Marche ou corde", "jump-rope", "3 min"), it("Rotations épaules et poignets", "arm-circles", "1 min"), it("Pompes légères", "incline-push-up", "2 × 8")]),
         {"t": "force", "title": "Force & callisthénie", "sub": "séries classiques", "ex": [
             ex("dips", "Dips aux barres parallèles", "dip", "reps", 4, 6, 10, kg=True, step=-5, kgl="aide kg", rest="2 min 30", rir="RIR 1–2",
                c="Buste quasi droit, descente contrôlée à 90°. Moins de 6 : machine dips assistée (aide en kg). Jamais de dips sur banc.",
                lv="Niv. 2 : +5 kg · Niv. 3–4 : +10–15 kg ou 15–20 reps"),
             ex("defpush", "Pompes en déficit", "push-up", "reps", 4, 10, 15, rest="2 min", rir="RIR 1",
                c="Mains sur poignées ou haltères, poitrine plus bas que les mains. Moins de 10 : mains sur un banc.",
                harder="pieds surélevés", lv="Niv. 2 : pieds surélevés · Niv. 3 : explosives · Niv. 4 : lestées"),
             ex("incl", "Développé incliné haltères (30°)", "incline-dumbbell-press", "reps", 3, 8, 12, kg=True, step=2, rest="2 min", rir="RIR 1–2",
                c="Banc à 30°, coudes à 45°, descente contrôlée.", lv="+2 kg par palier"),
             ex("latr", "Élévations latérales haltères", "lateral-raise", "reps", 4, 12, 15, kg=True, step=1, rest="75 s", rir="RIR 0–1",
                c="Contrôlé, coudes légèrement fléchis : c’est la largeur d’épaules.", lv="Reps puis charge"),
             ex("ohtri", "Extension triceps haltère au-dessus de la tête", "dumbbell-overhead-tricep-extension", "reps", 4, 10, 14, kg=True, step=2, rest="90 s", rir="RIR 0–1",
                c="Assis, étirement maximal derrière la tête : 1,5 × plus de triceps qu’à la poulie.", lv="Charge dès 4 × 14"),
         ]},
         tapis(25, 30, "4,3–4,6", "Jusqu’à 40 min aux niveaux 3–4."),
         stretch([it("Pectoraux à la porte (90° / 90°)", "doorway-chest-stretch", "3 × 30 s / côté"), it("Épaule croisée", "cross-body-shoulder-stretch", "2 × 30 s / côté"), it("Triceps bras derrière la tête", "overhead-tricep-extension", "30 s / côté")]),
     ]},

    {"id": "S2", "emoji": "💪", "name": "Tirage & biceps", "short": "Tirage", "cls": "sA", "kind": "muscu", "pic": "chin-up", "dur": "~75 min",
     "blocks": [
         warm([it("Rameur ou marche", "rowing", "3 min"), it("Cercles d’omoplates", "arm-circles", "1 min"), it("Australiennes faciles, barre haute", "inverted-row", "2 × 8")]),
         {"t": "force", "title": "Tractions & tirage", "sub": "zéro négative, zéro élastique", "ex": [
             ex("chin", "Tractions supination en clusters", "chin-up", "ladder", 6, 1, 3, rest="2 min", rir="zéro échec",
                c="Concentrique vif, 1 rep explosive et propre, tu lâches. Jamais de descente lente seule.",
                lv="Niv. 2 : 5 × (3+3) · Niv. 3 : 4 × 8–10 · Niv. 4 : 4 × 12–15 (pronation dès 6 supi)"),
             ex("aus", "Tractions australiennes", "inverted-row", "reps", 4, 8, 12, rest="2 min", rir="RIR 1 · tempo 2 s / 2 s",
                c="Barre à hauteur de hanches, corps gainé, poitrine à la barre.", harder="pause 2 s en haut, puis pieds surélevés",
                lv="Niv. 2 : pause 2 s · Niv. 3 : pieds surélevés · Niv. 4 : lestées ou archer"),
             ex("dbrow", "Rowing haltère unilatéral", "one-arm-dumbbell-row", "reps", 3, 8, 10, kg=True, step=2, per="/ côté", rest="90 s", rir="RIR 1",
                c="Appui banc, tirage vers la hanche, dos plat.", lv="Progression en kg"),
             ex("oiseau", "Oiseau buste penché haltères", "bent-over-rear-delt-raise", "reps", 3, 12, 15, kg=True, step=1, rest="75 s", rir="RIR 1",
                c="Deltoïde arrière : équilibre l’épaule face aux pompes et aux dips."),
             ex("icurl", "Curl incliné haltères (banc 45°)", "incline-dumbbell-curl", "reps", 4, 8, 12, kg=True, step=1, rest="90 s", rir="RIR 0–1",
                c="Coudes en arrière du buste : étirement maximal du biceps."),
             ex("hcurl", "Curl marteau", "hammer-curl", "reps", 2, 10, 14, kg=True, step=1, rest="75 s", rir="RIR 0–1", c="Pouces vers le haut : brachial et avant-bras."),
             ex("rcurl", "Curl inversé (pronation)", "reverse-curl", "reps", 2, 10, 14, kg=True, step=1, rest="75 s", rir="RIR 0–1", c="Paumes vers le bas : avant-bras plus épais."),
         ]},
         {"t": "note", "title": "Grip & omoplates", "sub": "3 tours · 90 s", "items": [it("Suspension active", "dead-hang", "30–45 s", "Viser 60 s, puis lestée."), it("Tirages scapulaires", "scapular-pull-up", "8–10", "Bras tendus, tu rapproches les omoplates.")]},
         tapis(25, 35, "4,3–4,6", "Le plus gros bloc tapis de la semaine (jambes fraîches)."),
         stretch([it("Grand dorsal au mur", "childs-pose", "2 × 30 s"), it("Biceps et avant-bras", "doorway-chest-stretch", "2 × 30 s / côté"), it("Ouverture thoracique", "torso-twist-stretch", "2 × 30 s")]),
     ]},

    {"id": "S3", "emoji": "🦵", "name": "Jambes, pliométrie & gainage", "short": "Jambes", "cls": "sC", "kind": "muscu", "pic": "leg-press", "dur": "~70 min",
     "blocks": [
         warm([it("Vélo ou petit footing", "cycling", "4 min"), it("Ponts fessiers", "glute-bridge", "2 × 10"), it("Balancements de jambes et chevilles", "leg-swings-stretch", "10 / côté")], "10 min · progressif"),
         {"t": "note", "plyo": True, "title": "Pliométrie à frais", "sub": "~47 contacts · explosivité max · 90 s", "items": [
             it("Sauts verticaux (CMJ)", "jump-squat", "3 × 5", "Élan des bras, réception souple."), it("Sauts en longueur sans élan", "jump-squat", "3 × 4", "Pieds joints, tu tiens la réception."),
             it("Rebonds sur place (pogo)", "jump-rope", "2 × 10", "Chevilles raides, contact au sol minimal.")],
          "lv": "Niv. 2 : 65 contacts · Niv. 3–4 : 80–100 + drop jumps 20–30 cm"},
         {"t": "force", "title": "Force jambes (machines)", "sub": "force lourde = meilleure économie de course", "ex": [
             ex("press", "Presse à cuisses inclinée (ou hack squat)", "leg-press", "reps", 4, 6, 10, kg=True, step=10, rest="2 min 30", rir="RIR 1–2",
                c="~80 % de ton max, descente à 90°, ne verrouille pas les genoux."),
             ex("bulg", "Fentes bulgares haltères", "bulgarian-split-squat", "reps", 3, 8, 10, kg=True, step=2, per="/ jambe", rest="2 min", rir="RIR 1–2",
                c="Pied arrière sur un banc : stabilité de foulée et fessiers."),
             ex("lcurl", "Leg curl ASSIS machine", "seated-leg-curl", "reps", 4, 10, 12, kg=True, step=5, rest="90 s", rir="RIR 0–1",
                c="Hanches fléchies, amplitude complète : +52 % d’ischios vs couché."),
             ex("rdl", "Soulevé de terre roumain haltères", "dumbbell-romanian-deadlift", "reps", 3, 8, 10, kg=True, step=2, rest="2 min", rir="RIR 2",
                c="Étirement profond ischios et fessiers, dos droit."),
             ex("calf", "Mollets debout genou tendu", "standing-calf-raise", "reps", 4, 12, 15, kg=True, step=5, rest="75 s", rir="RIR 0–1",
                c="Pause 2 s en bas, étirement maximal : blinde le tendon d’Achille."),
             ex("legr", "Relevés de jambes suspendus", "hanging-leg-raise", "reps", 4, 10, 15, rest="60 s", rir="contrôlé",
                c="Sans balancer. Trop dur : genoux pliés.", harder="planche lestée 45 s ou roue abdominale"),
         ]},
         tapis(15, 20, "4,0–4,2", "Plafonné après jambes lourdes pour protéger le tendon d’Achille."),
         stretch([it("Fléchisseurs de hanche (psoas)", "kneeling-hip-flexor-stretch", "2 × 30 s / côté"), it("Ischios", "hamstring-stretch", "2 × 30 s / côté"), it("Mollets", "wall-calf-stretch", "2 × 30 s / côté")]),
     ]},

    {"id": "S4", "emoji": "⚡", "name": "Vitesse, HIIT & circuit hybride", "short": "HIIT", "cls": "sH", "kind": "course", "pic": "running", "dur": "~75 min",
     "blocks": [
         warm([it("Footing léger", "running", "4 min"), it("Montées de genoux, talons-fesses", "high-knees", "2 × 20 m"), it("Accélérations progressives", "running", "3 × 40 m")], "10 min · tonique"),
         {"t": "note", "title": "Agilité à frais", "sub": "100 % vitesse · 90 s de repos complet", "items": [
             it("Navette 5-10-5 (pro-agility)", "lateral-shuffle", "4 passages (2 gauche / 2 droite)", "Appuis bas, pousse fort à chaque changement.")],
          "lv": "Chronomètre-la une fois par trimestre"},
         {"t": "run", "run": {"t": "inter", "c": "Vraiment intense sur les efforts (tu ne peux pas parler), trot très lent sur les pauses."}},
         {"t": "circuit", "title": "Circuit métabolique athlétique", "tours": 3, "min": "15–20", "rest": "20–30 s de transition, 2 min à la fin du tour", "st": [
             it("Pompes explosives", "explosive-push-up", "30 s"), it("Tractions australiennes", "inverted-row", "30 s"), it("Fentes dynamiques", "walking-lunge", "30 s"),
             it("Dips aux barres", "dip", "30 s"), it("Burpees ou mountain climbers", "burpee", "30 s")]},
         {"t": "force", "title": "Rappel bras (superset)", "sub": "3 tours · 60 s · bras 2-3 fois par semaine", "ex": [
             ex("curl", "Curl haltères", "bicep-curl", "reps", 3, 10, 12, kg=True, step=1, rest="enchaîne", rir="RIR 0–1", c="Coudes fixes, pas d’élan."),
             ex("ohtri", "Extension triceps au-dessus de la tête", "dumbbell-overhead-tricep-extension", "reps", 3, 10, 12, kg=True, step=1, rest="enchaîne", rir="RIR 0–1", c="Étirement complet derrière la tête."),
             ex("latr", "Élévations latérales", "lateral-raise", "reps", 3, 12, 15, kg=True, step=1, rest="60 s", rir="RIR 0–1", c="Léger et strict."),
         ]},
         tapis(15, 20, "4,0–4,2", "Retour au calme après le HIIT."),
         stretch([it("Pectoraux à la porte", "doorway-chest-stretch", "2 × 30 s"), it("Épaule croisée", "cross-body-shoulder-stretch", "2 × 30 s"), it("Hanches", "kneeling-hip-flexor-stretch", "2 × 30 s"), it("Mollets", "wall-calf-stretch", "2 × 30 s")]),
     ]},

    {"id": "S5", "emoji": "🏃", "name": "Sortie longue zone 2", "short": "Longue", "cls": "sE", "kind": "course", "pic": "running", "dur": "~60–115 min",
     "blocks": [
         {"t": "note", "title": "Rappel tractions (frais, avant de courir)", "sub": "10 min · loin de l’échec", "items": [
             it("Clusters tractions supination", "chin-up", "4 × 1–2 reps propres", "Concentrique vif, zéro négative."), it("Tractions australiennes", "inverted-row", "2 × 10")]},
         warm([it("Footing très lent", "running", "3 min"), it("Mobilité chevilles et hanches", "leg-swings-stretch", "2 min"), it("Lignes droites souples", "running", "2 × 60 m")], "6 min · souple"),
         {"t": "run", "run": {"t": "long", "c": "Zone 2 stricte : tu dois pouvoir faire des phrases complètes. Zéro « zone grise ». Marche si besoin."}},
         {"t": "note", "title": "Prévention course", "sub": "8 min · contrôlé", "items": [
             it("Mollets debout lents", "standing-calf-raise", "3 × 15"), it("Dead bug", "dead-bug", "3 × 40 s"), it("Planche latérale", "side-plank", "3 × 40 s")]},
         tapis(15, 15, "4,0", "10–15 min très lent quand la sortie dépasse 14 km."),
         stretch([it("Ischios", "hamstring-stretch", "2 × 30 s / côté"), it("Mollets", "wall-calf-stretch", "2 × 30 s / côté"), it("Fessiers et hanches", "worlds-greatest-stretch", "2 × 30 s / côté"), it("Psoas", "kneeling-hip-flexor-stretch", "2 × 30 s / côté")]),
     ]},

    # S6 (v5.2) : une vraie 6e séance, le samedi. Haut du corps (2e fréquence tractions / dips / bras, priorité de l'étude)
    # + gainage + moteur aérobie en zone 2 (volume pour le 20 km), sans charger les jambes entre la sortie longue et les jambes du lundi.
    {"id": "B", "emoji": "⭐", "name": "S6 · Haut du corps & moteur", "short": "S6", "cls": "sK", "kind": "bonus", "pic": "pull-up", "dur": "~65 min",
     "blocks": [
         warm([it("Rameur", "rowing", "4 min"), it("Cercles d’épaules et omoplates", "arm-circles", "1 min"), it("Australiennes faciles", "inverted-row", "2 × 8")]),
         {"t": "force", "title": "Force haut du corps (2e fréquence)", "sub": "séries classiques", "ex": [
             ex("chin", "Tractions supination en clusters", "chin-up", "ladder", 5, 1, 3, rest="2 min", rir="zéro échec",
                c="2e séance de tractions de la semaine : c’est la fréquence qui fait progresser. Jamais de négative."),
             ex("dips", "Dips aux barres parallèles", "dip", "reps", 3, 6, 10, kg=True, step=-5, kgl="aide kg", rest="2 min", rir="RIR 1–2",
                c="Buste quasi droit, 90°. Moins de 6 : machine dips assistée."),
             ex("ohp", "Développé épaules haltères assis", "seated-dumbbell-press", "reps", 3, 8, 12, kg=True, step=2, rest="2 min", rir="RIR 1–2",
                c="Dos calé, gainé, coudes sous les poignets, sans cambrer."),
             ex("row", "Rowing haltère unilatéral", "one-arm-dumbbell-row", "reps", 3, 10, 12, kg=True, step=2, per="/ côté", rest="90 s", rir="RIR 1", c="Tire vers la hanche, dos plat."),
             ex("icurl", "Curl incliné haltères", "incline-dumbbell-curl", "reps", 3, 10, 12, kg=True, step=1, rest="enchaîne", rir="RIR 0–1", c="Superset avec l’extension triceps."),
             ex("ohtri", "Extension triceps au-dessus de la tête", "dumbbell-overhead-tricep-extension", "reps", 3, 10, 12, kg=True, step=1, rest="75 s", rir="RIR 0–1", c="Étirement complet derrière la tête."),
         ]},
         {"t": "circuit", "title": "Gainage athlète", "tours": 3, "min": "8", "rest": "45 s à la fin du tour", "st": [
             it("Relevés de jambes suspendus", "hanging-leg-raise", "10"), it("Planche", "plank", "45 s"), it("Dead bug", "dead-bug", "12 / côté")]},
         {"t": "run", "run": {"t": "easy", "c": "Zone 2 : tu peux parler en phrases complètes. Si les jambes tirent après la sortie longue : tapis 15 % à 4,5 km/h, même durée + 10 min."}},
         stretch([it("Grand dorsal", "childs-pose", "2 × 30 s"), it("Pectoraux à la porte", "doorway-chest-stretch", "2 × 30 s / côté"), it("Mollets", "wall-calf-stretch", "2 × 30 s / côté"), it("Psoas", "kneeling-hip-flexor-stretch", "2 × 30 s / côté")]),
     ]},

    {"id": "R", "emoji": "🛌", "name": "Repos", "short": "Repos", "cls": "sN", "kind": "recup", "pic": "walking", "dur": "",
     "blocks": [{"t": "note", "title": "Repos", "sub": "sommeil 7 à 9 h", "items": [it("Repos complet : sommeil, protéines, eau", "walking", "la récupération fait partie du programme")]}]},
]

# Niveaux trimestriels (12 semaines). Passage : au moins 4 critères sur 5, sinon 3 semaines de plus ciblées sur le critère manquant.
LEVELS = [
    {"n": 1, "to": 2, "name": "Base & moteur", "pl": 5, "pu": 35, "dips": 8, "km": 6, "broad": 205, "kg": 99, "unlock": "Pieds surélevés, dips +5 kg, clusters 5 × (3+3), HIIT 4 × 4 min"},
    {"n": 2, "to": 3, "name": "Force & volume", "pl": 10, "pu": 50, "dips": 12, "km": 10, "broad": 220, "kg": 95, "unlock": "Pompes explosives, australiennes pieds surélevés, tractions 4 × 8–10, plyométrie 80–100 contacts"},
    {"n": 3, "to": 4, "name": "Puissance & seuil", "pl": 15, "pu": 55, "dips": 15, "km": 15, "broad": 235, "kg": 90, "unlock": "Tractions lestées, seuil allure 20 km, 3e sortie course (S6 option C)"},
    {"n": 4, "to": 5, "name": "Pic 20 km & élite hybride", "pl": 18, "pu": 60, "dips": 20, "km": 20, "broad": 245, "kg": 86, "unlock": "Tu cours tes 20 km (semaine 48)"},
]
