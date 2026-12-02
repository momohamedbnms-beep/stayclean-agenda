# -*- coding: utf-8 -*-
"""Opération 87, version « performance » (02/12/2026) : tractions, pompes, jambes, course vers 20 km. 6 séances en file (J1 à J6), départ 106 kg.
Source unique pour le PDF et pour l'app."""

# mark : keep = garde 2 reps · keep1 = garde 1 rep · max = dernière série à fond · hold = tiens au max
SESSIONS = [
    {"id": "J1", "cls": "sA", "color": "#5f8aff", "name": "Tractions", "nick": "Le grimpeur", "dur": "45 min",
     "tags": ["Poids du corps", "Dos et bras"], "pic": "hang",
     "warm": "Rameur 5 min, rotations d’épaules, 2 suspensions de 10 s.",
     "ex": [
         {"n": "Tractions (ou négatives)", "d": "5 × 3–6", "r": "2 min 30", "k": "hang", "m": "keep", "c": "Menton au-dessus de la barre. Pas encore ? Monte avec un saut, descends en 5 secondes."},
         {"n": "Rowing australien", "d": "4 × 8–12", "r": "90 s", "k": "row", "m": "keep", "c": "Corps droit, poitrine à la barre. Barre plus basse quand 12 sont faciles."},
         {"n": "Tirage vertical", "w": 1, "d": "3 × 8–10", "r": "90 s", "k": "pulldown", "m": "keep", "c": "Coudes vers les hanches. Il prépare tes tractions."},
         {"n": "Suspension à la barre", "d": "3 × 20–40 s", "r": "60 s", "k": "hang", "m": "hold", "c": "Épaules engagées, gainé. Tiens le plus longtemps possible."},
         {"n": "Relevés de genoux suspendu", "d": "3 × 8–12", "r": "60 s", "k": "kneeraise", "m": "keep1", "c": "Sans balancer. Trop dur ? Chaise romaine."},
     ]},

    {"id": "J2", "cls": "sH", "color": "#ff6257", "name": "Fractionné", "nick": "Le moteur", "dur": "35 min",
     "tags": ["Course", "Vitesse"], "pic": "run",
     "warm": "Marche 5 min, puis 2 min de trot très tranquille.",
     "ex": [
         {"n": "Fractionné course", "d": "34 min", "r": "—", "k": "run", "m": "push", "rk": "inter", "c": "Vite mais propre sur les efforts, tranquille sur les pauses. Tu dois finir en voulant en refaire un."},
     ]},

    {"id": "J3", "cls": "sB", "color": "#ff5a93", "name": "Pompes", "nick": "La poussée", "dur": "40 min",
     "tags": ["Poids du corps", "Pectoraux, épaules, bras"], "pic": "pushup",
     "warm": "Corde 3 min, rotations d’épaules, 10 pompes mains surélevées.",
     "ex": [
         {"n": "Pompes", "d": "5 × 8–15", "r": "90 s", "k": "pushup", "m": "keep", "c": "Poitrine au sol, corps gainé. Trop dur ? Mains sur un banc. Facile ? Pieds surélevés."},
         {"n": "Pompes diamant", "d": "3 × 6–12", "r": "75 s", "k": "pushup", "m": "keep", "c": "Mains rapprochées sous la poitrine : triceps."},
         {"n": "Développé militaire haltères", "w": 1, "d": "4 × 8–10", "r": "90 s", "k": "press", "m": "keep", "c": "Assis, dos calé, gainé. Pas de cambrure."},
         {"n": "Élévations latérales", "w": 1, "d": "3 × 12–15", "r": "60 s", "k": "lateral", "m": "max", "c": "Léger, strict. Ça te rend plus large et plus léger à porter."},
         {"n": "Planche", "d": "3 × 45 s", "r": "45 s", "k": "plank", "m": "clean", "c": "Fessiers serrés, bassin droit."},
     ]},

    {"id": "J4", "cls": "sK", "color": "#2fd6b6", "name": "L’eau", "nick": "Zéro impact", "dur": "40 min",
     "tags": ["Piscine", "Récupération active"], "pic": "swim",
     "warm": "Deux longueurs très tranquilles, n’importe quelle nage.",
     "ex": [
         {"n": "Nage continue", "d": "10 min", "r": "—", "k": "swim", "m": "easy", "c": "Tranquille, tu cherches ton souffle."},
         {"n": "Sprints dans l’eau", "d": "8 × 25 m", "r": "45 s", "k": "swim", "m": "push", "c": "À fond. Cardio sans casser les genoux."},
         {"n": "Nage continue", "d": "10 min", "r": "—", "k": "swim", "m": "easy", "c": "Tu termines relâché."},
         {"n": "Marche", "d": "20 min", "r": "—", "k": "walk", "m": "easy", "c": "Pas de piscine ? Course facile 30 min à la place."},
     ]},

    {"id": "J5", "cls": "sC", "color": "#ff9d33", "name": "Jambes", "nick": "Les fondations", "dur": "45 min",
     "tags": ["Poids du corps", "Jambes et gainage"], "pic": "goblet",
     "warm": "Vélo 5 min, 10 squats à vide, 10 ponts fessiers.",
     "ex": [
         {"n": "Squats", "d": "4 × 12–20", "r": "90 s", "k": "goblet", "m": "keep", "c": "Descends sous les genoux, talons au sol. Ajoute un haltère quand 20 sont faciles."},
         {"n": "Fentes marchées", "d": "3 × 10–16", "x": "par jambe", "r": "75 s", "k": "lunge", "m": "keep", "c": "Grand pas, buste droit, genou arrière frôle le sol."},
         {"n": "Mollets debout", "d": "4 × 15–20", "r": "45 s", "k": "calf", "m": "max", "c": "Une seconde de pause en haut. Ça protège tes chevilles pour courir."},
         {"n": "Relevés de jambes", "d": "3 × 10–15", "r": "60 s", "k": "legraise", "m": "keep1", "c": "Bas du dos collé au sol."},
         {"n": "Mountain climbers", "d": "3 × 30 s", "r": "45 s", "k": "climber", "m": "push", "c": "Rapide, épaules au-dessus des mains."},
     ]},

    {"id": "J6", "cls": "sE", "color": "#46dd88", "name": "La longue", "nick": "Le mental", "dur": "60 min",
     "tags": ["Course", "Endurance"], "pic": "run",
     "warm": "5 min de marche, rotations de chevilles.",
     "ex": [
         {"n": "Sortie longue", "d": "35 min", "r": "—", "k": "run", "m": "steady", "rk": "long", "c": "Allure facile : tu dois pouvoir parler. Marche sans honte quand il le faut."},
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

RUN = {"inter": _inter(), "long": _long()}

REST = {"id": "R", "name": "Repos", "c": "10 000 pas, étirements, sommeil. Le muscle se construit ce jour-là."}

VEST = [("S1–S2", "sans gilet", "30 min"), ("S3–S6", "gilet 5 kg", "40 min"), ("Dès S7", "gilet 10 kg", "45 min")]

TOTALE_LEVELS = [("Semaines 1 et 2", "4 tours", "Corde 20 s, abdos 40 s. Sprint = marche 6 km/h, pente 10 %.", "8 min"),
                 ("Semaines 3 à 6", "5 tours", "Corde 30 s, abdos 30 s. Course 8 km/h, pente 6 %.", "10 min"),
                 ("Dès la semaine 7", "6 tours", "Corde 30 s, abdos 30 s. Course 9 à 10 km/h, pente 6 %.", "12 min")]

MARKS = {"keep": ("keep", "garde 2 reps", "battery-medium"), "keep1": ("keep", "garde 1 rep", "battery-medium"),
         "max": ("max", "dernière série à fond", "fire"), "hold": ("max", "tiens au maximum", "fire"),
         "push": ("max", "intense, geste propre", "lightning"), "clean": ("keep", "stop quand le bassin tombe", "battery-medium"),
         "easy": ("keep", "tranquille", "wind"), "steady": ("keep", "tu dois pouvoir parler", "chat-circle-dots")}

RAMADAN_ORDER = ["J1", "J3", "J4", "J5"]   # pas de course intense pendant le jeûne
