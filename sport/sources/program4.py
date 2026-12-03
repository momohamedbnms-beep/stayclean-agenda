# Mon Programme v4 — niveau 1 (semaines 1 à 12), d'après la fiche de Mohamed du 03/12/2026.
# Ordre de chaque séance : échauffement → force → circuit / finisher → tapis incliné → étirements.
# Pas d'élastiques, pas de répétitions négatives. Machines pour les jambes, haltères pour les bras.
# t : reps (fourchette lo–hi, kg = charge) · ladder (tractions en singles) · amrap (s'arrêter 1-2 reps avant l'échec)
#     time (secondes) · note (consigne simple)
# k : dessin (sport/sources/fig.py). Dessins partagés quand il n'y en a pas d'exact (presse = squat, dips = triceps).

def ex(i, n, k, t, sets, lo=None, hi=None, kg=False, step=0, rest="", per="", c="", harder=""):
    return {"i": i, "n": n, "k": k, "t": t, "sets": sets, "lo": lo, "hi": hi, "kg": kg, "step": step, "rest": rest, "per": per, "c": c, "harder": harder}

def st(n, k, q):
    return {"n": n, "k": k, "q": q}

SESSIONS = [
    {"id": "S1", "emoji": "💪", "name": "Haut – Tirage + biceps", "short": "Tirage", "cls": "sA", "color": "#5f8aff", "kind": "muscu", "pic": "pullup",
     "warm": ["3 min de cardio léger", "Rotations d’épaules", "2 × 20 s de suspension à la barre", "2 × 8 tractions scapulaires (omoplates serrées, bras tendus)"],
     "force": [
         ex("chin", "Tractions supination en singles", "pullup", "ladder", 6, 1, 3, rest="60–90 s", c="Paumes vers toi, menton au-dessus de la barre, descente contrôlée. Une rep propre, tu lâches, tu repars."),
         ex("aus", "Rowing australien", "row", "reps", 4, 8, 12, rest="90 s", c="Barre à hauteur de hanches, corps gainé, poitrine à la barre.", harder="barre plus basse"),
         ex("lat", "Tirage vertical machine (poulie haute)", "pulldown", "reps", 3, 8, 12, kg=True, step=5, rest="90 s", c="Coudes vers les hanches, poitrine sortie. Même mouvement que la traction."),
         ex("dbrow", "Rowing haltère un bras", "rowlow", "reps", 3, 10, 12, kg=True, step=2, per="par bras", rest="90 s", c="Dos plat, coude qui frôle la hanche, pas d’élan."),
         ex("icurl", "Curl haltères incliné", "curl", "reps", 3, 10, 12, kg=True, step=1, rest="75 s", c="Banc incliné, bras qui pendent derrière le corps : étirement complet."),
         ex("hcurl", "Curl marteau", "curl", "reps", 2, 12, 15, kg=True, step=1, rest="60 s", c="Pouces vers le haut, coudes collés au corps."),
     ],
     "circuit": {"tours": 3, "min": "8–10", "st": [st("Rowing australiens", "row", "10"), st("Gainage", "plank", "20 s"), st("Swings kettlebell (ou haltère)", "swing", "15"), st("Montées de genoux", "run", "20")]},
     "tapis": {"lo": 20, "hi": 40},
     "stretch": ["Grand dorsal (suspendu ou à genoux)", "Biceps contre un mur", "Avant-bras", "Haut du dos"]},

    {"id": "S2", "emoji": "🏃", "name": "Course qualité + agilité", "short": "Qualité", "cls": "sH", "color": "#ff6257", "kind": "course", "pic": "run",
     "warm": ["5 min de marche rapide", "Montées de genoux 2 × 20 m", "Talons-fesses 2 × 20 m", "Pas chassés 2 × 20 m"],
     "run": {"t": "inter", "base": 6, "cap": 12, "c": "Course soutenue mais propre, marche active. +1 répétition par semaine."},
     "circuit": {"tours": 3, "min": "8", "agility": True, "st": [st("Échelle de rythme ou pas rapides au sol", "run", "20 s"), st("Pas chassés", "walk", "20 s"), st("Squats sautés légers", "goblet", "10"), st("Repos", "", "30 s")]},
     "tapis": {"lo": 10, "hi": 15},
     "stretch": ["Mollets", "Ischios", "Fléchisseurs de hanche", "Quadriceps"]},

    {"id": "S3", "emoji": "🦵", "name": "Bas du corps + gainage", "short": "Jambes", "cls": "sC", "color": "#ff9d33", "kind": "muscu", "pic": "goblet",
     "warm": ["3 min de vélo", "Squats au poids du corps 2 × 10", "Fentes marchées 2 × 8", "Ouverture de hanches"],
     "force": [
         ex("press", "Presse à cuisses", "goblet", "reps", 4, 8, 12, kg=True, step=5, rest="2 min", c="Pieds largeur d’épaules, descends jusqu’à 90°, ne verrouille pas les genoux."),
         ex("gob", "Squat goblet", "goblet", "reps", 3, 10, 10, kg=True, step=2, rest="90 s", c="Haltère contre la poitrine, talons au sol, buste droit."),
         ex("rdl", "Soulevé de terre roumain haltères", "rdl", "reps", 3, 10, 10, kg=True, step=2, rest="90 s", c="Jambes presque tendues, dos droit, les haltères glissent le long des cuisses."),
         ex("bulg", "Fentes bulgares", "lunge", "reps", 3, 8, 8, kg=True, step=2, per="par jambe", rest="90 s", c="Pied arrière sur un banc, genou avant au-dessus du pied."),
         ex("lcurl", "Leg curl machine", "legcurl", "reps", 3, 12, 12, kg=True, step=5, rest="75 s", c="Lent à la descente, hanches collées au banc."),
         ex("calf", "Mollets debout", "calf", "reps", 3, 15, 15, kg=True, step=5, rest="60 s", c="Une seconde en haut. Protège tes chevilles pour courir."),
     ],
     "circuit": {"tours": 3, "min": "8", "title": "GAINAGE", "st": [st("Planche", "plank", "30–45 s"), st("Planche latérale", "plank", "20 s par côté"), st("Dead bug", "legraise", "10 par côté")]},
     "tapis": {"lo": 20, "hi": 30},
     "stretch": ["Quadriceps", "Ischios", "Fessiers", "Adducteurs", "Mollets"]},

    {"id": "S4", "emoji": "🔥", "name": "Haut – Poussée + triceps/épaules", "short": "Poussée", "cls": "sB", "color": "#ff5a93", "kind": "muscu", "pic": "pushup",
     "warm": ["3 min de cardio", "Rotations d’épaules", "Pompes inclinées (mains surélevées) 2 × 10"],
     "force": [
         ex("push", "Pompes", "pushup", "amrap", 5, 5, 20, rest="90 s", c="Arrête-toi 1-2 reps avant l’échec. Moins de 5 reps : mains sur un banc.", harder="pieds surélevés"),
         ex("incl", "Développé haltères incliné", "incline", "reps", 3, 8, 12, kg=True, step=2, rest="90 s", c="Banc à 30°, coudes à 45°, descente contrôlée."),
         ex("dips", "Dips machine assistée (contrepoids)", "pushdown", "reps", 3, 8, 12, kg=True, step=-5, rest="90 s", c="Le kg = l’aide : moins d’aide quand c’est facile. Dips libres dès 3 propres."),
         ex("ohp", "Développé épaules haltères assis", "press", "reps", 3, 8, 12, kg=True, step=2, rest="90 s", c="Dos calé, gainé, pas de cambrure."),
         ex("latr", "Élévations latérales", "lateral", "reps", 4, 12, 20, kg=True, step=1, rest="60 s", c="Léger et strict : c’est ce qui élargit les épaules."),
         ex("tri", "Pompes serrées ou extension triceps haltère", "pushdown", "reps", 3, 10, 12, rest="60 s", c="Coudes serrés. Au-dessus de la tête : coudes vers le plafond.", harder="pieds surélevés ou haltère plus lourd"),
     ],
     "circuit": {"tours": 3, "min": "8–10", "st": [st("Pompes", "pushup", "8"), st("Élévations latérales légères", "lateral", "10"), st("Mountain climbers", "climber", "20"), st("Burpees adaptés (sans saut au début)", "climber", "15")]},
     "tapis": {"lo": 20, "hi": 40},
     "stretch": ["Pectoraux (cadre de porte)", "Épaules (bras croisé)", "Triceps (bras derrière la tête)", "Poignets"]},

    {"id": "S5", "emoji": "🏃", "name": "Sortie longue", "short": "Longue", "cls": "sE", "color": "#46dd88", "kind": "course", "pic": "run",
     "warm": ["5 min de marche", "Gammes légères"],
     "run": {"t": "long", "km0": 3.5, "c": "Allure où tu peux parler. Alterne course et marche au début, sans honte."},
     "tapis": {"lo": 0, "hi": 10, "opt": True},
     "stretch": ["Mollets", "Ischios", "Quadriceps", "Fessiers", "Psoas", "Bas du dos"]},

    {"id": "B", "emoji": "⚡", "name": "Bonus – Circuit transpiration", "short": "Bonus", "cls": "sK", "color": "#2fd6b6", "kind": "bonus", "pic": "swing",
     "warm": ["3 min de cardio léger", "Mobilité hanches et épaules"],
     "circuit": {"tours": 4, "tours2": 5, "min": "20–25", "rest": "1 min entre les tours", "st": [st("Squats goblet", "goblet", "10"), st("Pompes", "pushup", "8"), st("Rowings australiens", "row", "10"), st("Fentes alternées", "lunge", "12"), st("Swings", "swing", "15"), st("Corde à sauter (ou pas chassés)", "rope", "30 s"), st("Gainage", "plank", "30 s")]},
     "alt": "Ou piscine : 20–40 min, nage libre et mixte, intensité facile à moyenne.",
     "tapis": {"lo": 15, "hi": 20},
     "stretch": ["Corps entier : 30–45 s par étirement"]},

    {"id": "P", "emoji": "🏊", "name": "Piscine libre", "short": "Piscine", "cls": "sK", "color": "#2fd6b6", "kind": "bonus", "pic": "swim",
     "warm": ["5 min de nage très facile"],
     "free": ["20–40 min de nage libre et mixte", "Intensité facile à moyenne", "Compte comme ⭐ bonus"],
     "stretch": ["Épaules", "Dos", "Hanches"]},

    {"id": "R", "emoji": "🧘", "name": "Récupération", "short": "Récup", "cls": "sN", "color": "#9aa3ff", "kind": "recup", "pic": "walk",
     "free": ["20–30 min de mobilité et d’étirements du corps entier", "Marche de 30–45 min", "Piscine facile si tu as envie"],
     "stretch": []},
]

# Niveaux : test toutes les 12 semaines (la semaine 12 est une semaine TEST, volume réduit).
LEVELS = [
    {"n": 1, "to": 2, "month": 3, "pl": 6, "pu": 30, "km": 10, "unlock": "Dips libres, sauts plus hauts"},
    {"n": 2, "to": 3, "month": 6, "pl": 10, "pu": 40, "km": 15, "unlock": "Tractions lestées légères, plyométrie"},
    {"n": 3, "to": 4, "month": 9, "pl": 13, "pu": 50, "km": 20, "unlock": "Préparation chrono semi-marathon"},
    {"n": 4, "to": 5, "month": 12, "pl": 15, "pu": 50, "km": 21.1, "unlock": "Phase prise de masse"},
]
