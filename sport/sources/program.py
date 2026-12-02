# -*- coding: utf-8 -*-
"""Opération 87, version « performance », niveau 1 (02/12/2026) : tirage vers les tractions, pompes, jambes, course vers 20 km.
5 séances minimum par semaine (lundi → vendredi, le week-end sert seulement à rattraper), la 6e est un bonus. Départ 106 kg.
Source unique pour le PDF et pour l'app."""

# mark : keep = garde 2 reps · keep1 = garde 1 rep · max = dernière série à fond · hold = tiens au max
# g : lettre du superset (A, B, C). Deux exercices avec la même lettre s'enchaînent sans pause (A1 puis A2), repos après le 2e.
# Ordre de la file : jambes d'abord (frais en début de semaine), tirage, vitesse, pompes, longue ; le bonus ferme la liste.
SESSIONS = [
    {"id": "J5", "cls": "sC", "color": "#ff9d33", "name": "Jambes", "short": "Jambes", "nick": "Les fondations", "dur": "45 min",
     "tags": ["Niveau 1", "Jambes et gainage"], "pic": "goblet",
     "warm": "Vélo 5 min, 10 squats à vide, 10 ponts fessiers.",
     "ex": [
         {"n": "Squats", "g": "A", "d": "4 × 12–20", "r": "90 s", "k": "goblet", "m": "keep", "c": "Descends sous les genoux, talons au sol. Ajoute un haltère quand 20 sont faciles."},
         {"n": "Mollets debout", "g": "A", "d": "4 × 15–20", "r": "90 s", "k": "calf", "m": "max", "c": "Une seconde de pause en haut. Ça protège tes chevilles pour courir."},
         {"n": "Fentes marchées", "g": "B", "d": "3 × 10–16", "x": "par jambe", "r": "90 s", "k": "lunge", "m": "keep", "c": "Grand pas, buste droit, genou arrière frôle le sol."},
         {"n": "Relevés de jambes", "g": "B", "d": "3 × 10–15", "r": "90 s", "k": "legraise", "m": "keep1", "c": "Bas du dos collé au sol."},
         {"n": "Mountain climbers", "d": "3 × 30 s", "r": "45 s", "k": "climber", "m": "push", "c": "Rapide, épaules au-dessus des mains."},
     ]},

    {"id": "J1", "cls": "sA", "color": "#5f8aff", "name": "Tirage", "short": "Tirage", "nick": "Le grimpeur", "dur": "45 min",
     "tags": ["Niveau 1", "Dos et bras, vers les tractions"], "pic": "row",
     "warm": "Rameur 5 min, rotations d’épaules, 2 suspensions de 10 s.",
     "ex": [
         {"n": "Rowing australien", "g": "A", "d": "4 × 8–12", "r": "90 s", "k": "row", "m": "keep", "c": "Corps droit, poitrine à la barre. Barre plus basse quand 12 sont faciles : c’est ton chemin vers la traction."},
         {"n": "Gainage creux", "g": "A", "d": "4 × 20–30 s", "r": "90 s", "k": "crunch", "m": "clean", "c": "Dos collé au sol, jambes et épaules décollées. Stop quand le dos se cambre."},
         {"n": "Tirage vertical", "g": "B", "w": 1, "d": "4 × 8–12", "r": "90 s", "k": "pulldown", "m": "keep", "c": "Coudes vers les hanches. Même mouvement que la traction, avec une charge réglable."},
         {"n": "Négatives de tractions", "g": "B", "d": "4 × 3–5", "r": "90 s", "k": "hang", "m": "keep", "c": "Monte avec un saut ou une chaise, menton au-dessus de la barre, descends en 5 secondes."},
         {"n": "Curl haltères", "g": "C", "w": 1, "d": "3 × 10–12", "r": "60 s", "k": "curl", "m": "keep", "c": "Coudes collés, sans élan. Des biceps forts aident la traction."},
         {"n": "Suspension à la barre", "g": "C", "d": "3 × max", "r": "60 s", "k": "hang", "m": "hold", "c": "Épaules engagées, gainé. Tiens le plus longtemps possible."},
     ]},

    {"id": "J2", "cls": "sH", "color": "#ff6257", "name": "Fractionné", "short": "Fract.", "nick": "Le moteur", "dur": "35 min",
     "tags": ["Course", "Vitesse"], "pic": "run",
     "warm": "Marche 5 min, puis 2 min de trot très tranquille.",
     "ex": [
         {"n": "Fractionné course", "d": "34 min", "r": "—", "k": "run", "m": "push", "rk": "inter", "c": "Vite mais propre sur les efforts, tranquille sur les pauses. Tu dois finir en voulant en refaire un."},
     ]},

    {"id": "J3", "cls": "sB", "color": "#ff5a93", "name": "Pompes", "short": "Pompes", "nick": "La poussée", "dur": "40 min",
     "tags": ["Niveau 1", "Pectoraux, épaules, bras"], "pic": "pushup",
     "warm": "Corde 3 min, rotations d’épaules, 10 pompes mains surélevées.",
     "ex": [
         {"n": "Pompes", "g": "A", "d": "5 × 8–15", "r": "90 s", "k": "pushup", "m": "keep", "c": "Poitrine au sol, corps gainé. Trop dur ? Mains sur un banc. Facile ? Pieds surélevés."},
         {"n": "Planche", "g": "A", "d": "5 × 30–45 s", "r": "90 s", "k": "plank", "m": "clean", "c": "Fessiers serrés, bassin droit."},
         {"n": "Développé militaire haltères", "g": "B", "w": 1, "d": "4 × 8–10", "r": "90 s", "k": "press", "m": "keep", "c": "Assis, dos calé, gainé. Pas de cambrure."},
         {"n": "Élévations latérales", "g": "B", "w": 1, "d": "4 × 12–15", "r": "90 s", "k": "lateral", "m": "max", "c": "Léger, strict. Ça te rend plus large et plus léger à porter."},
         {"n": "Pompes diamant", "d": "3 × 6–12", "r": "75 s", "k": "pushup", "m": "keep", "c": "Mains rapprochées sous la poitrine : triceps."},
     ]},

    {"id": "J6", "cls": "sE", "color": "#46dd88", "name": "La longue", "short": "Longue", "nick": "Le mental", "dur": "60 min",
     "tags": ["Course", "Endurance"], "pic": "run",
     "warm": "5 min de marche, rotations de chevilles.",
     "ex": [
         {"n": "Sortie longue", "d": "35 min", "r": "—", "k": "run", "m": "steady", "rk": "long", "c": "Allure facile : tu dois pouvoir parler. Marche sans honte quand il le faut."},
     ]},

    {"id": "J4", "cls": "sK", "color": "#2fd6b6", "name": "Footing et gainage", "short": "Bonus", "nick": "Le souffle", "dur": "40 min", "bonus": True,
     "tags": ["Bonus", "Course facile, gainage"], "pic": "run",
     "warm": "Marche 5 min, mobilité des hanches.",
     "ex": [
         {"n": "Footing facile", "d": "25 min", "r": "—", "k": "run", "m": "easy", "rk": "easy", "c": "Très tranquille, tu parles sans effort. C’est ta base pour les 20 km."},
         {"n": "Planche latérale", "g": "A", "d": "3 × 30 s", "x": "par côté", "r": "60 s", "k": "plank", "m": "clean", "c": "Corps aligné, hanche haute."},
         {"n": "Relevés de jambes", "g": "A", "d": "3 × 10–15", "r": "60 s", "k": "legraise", "m": "keep1", "c": "Bas du dos collé au sol."},
         {"n": "Planche", "d": "3 × 45 s", "r": "45 s", "k": "plank", "m": "clean", "c": "Fessiers serrés, bassin droit."},
     ]},
]

# Progression de course sur 16 semaines : fractionné (J2) et sortie longue (J6). « min » = durée totale de la séance.
def _inter():
    out = []
    for w in range(1, 17):
        if w <= 4: out.append({"min": 23, "spec": ["6 × (1 min course vite", "2 min marche)"]})
        elif w <= 8: out.append({"min": 34, "spec": ["6 × (2 min vite", "2 min trot)"]})
        elif w <= 12: out.append({"min": 40, "spec": ["5 × (4 min soutenu", "2 min trot)"]})
        else: out.append({"min": 42, "spec": ["4 × (6 min soutenu", "2 min trot)"]})
    return out

def _long():
    out = [{"min": 30, "spec": ["Course-marche", "3 min course / 1 min marche × 7"]},
           {"min": 35, "spec": ["Course-marche", "4 min course / 1 min marche × 7"]},
           {"min": 40, "spec": ["Course-marche", "5 min course / 1 min marche × 7"]}]
    for km in (5, 6, 7, 8, 9, 10, 12, 13, 14, 16, 17, 18, 20):
        out.append({"min": round(km * 7), "spec": [f"{km} km", "Allure facile, tu peux parler"]})
    return out

def _easy():
    return [{"min": 20 + 5 * ((w - 1) // 4), "spec": ["Footing facile", "Tu peux parler, sans forcer"]} for w in range(1, 17)]

RUN = {"inter": _inter(), "long": _long(), "easy": _easy()}

REST = {"id": "R", "name": "Repos", "c": "10 000 pas, étirements, sommeil. Le muscle se construit ce jour-là."}

VEST = [("S1–S2", "sans gilet", "30 min"), ("S3–S6", "gilet 5 kg", "40 min"), ("Dès S7", "gilet 10 kg", "45 min")]

TOTALE_LEVELS = [("Semaines 1 et 2", "4 tours", "Corde 20 s, abdos 40 s. Sprint = marche 6 km/h, pente 10 %.", "8 min"),
                 ("Semaines 3 à 6", "5 tours", "Corde 30 s, abdos 30 s. Course 8 km/h, pente 6 %.", "10 min"),
                 ("Dès la semaine 7", "6 tours", "Corde 30 s, abdos 30 s. Course 9 à 10 km/h, pente 6 %.", "12 min")]

MARKS = {"keep": ("keep", "garde 2 reps", "battery-medium"), "keep1": ("keep", "garde 1 rep", "battery-medium"),
         "max": ("max", "dernière série à fond", "fire"), "hold": ("max", "tiens au maximum", "fire"),
         "push": ("max", "intense, geste propre", "lightning"), "clean": ("keep", "stop quand le bassin tombe", "battery-medium"),
         "easy": ("keep", "tranquille", "wind"), "steady": ("keep", "tu dois pouvoir parler", "chat-circle-dots")}

RAMADAN_ORDER = ["J5", "J1", "J3", "J4"]   # pas de course intense pendant le jeûne : 4 séances
