#!/usr/bin/env python3
"""Écrit quinte/quinte.json : les prochaines courses du quinté, pour la fiche PMU.

Source : le programme officiel du PMU (le même que lit l'automatisation
« Course du dimanche »). Seules des informations sportives sont gardées :
ni cote, ni pronostic, ni gain.

La page choisit elle-même la prochaine course d'après l'heure, et n'affiche
rien si toutes les courses connues sont passées.

Usage :  python3 quinte/maj_quinte.py
Aucune bibliothèque à installer (Python 3.9+).
"""
import json
import re
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

SORTIE = Path(__file__).resolve().parent / "quinte.json"
PARIS = ZoneInfo("Europe/Paris")
SOURCE = "https://online.turfinfo.api.pmu.fr/rest/client/61/programme/"
JOURS = 4                     # aujourd'hui et les 3 jours suivants
ATTENTES = (20, 60)           # secondes entre deux essais si le PMU ne répond pas
DISCIPLINES = {
    "ATTELE": "Trot attelé", "MONTE": "Trot monté", "PLAT": "Galop, plat",
    "HAIE": "Galop, haies", "HAIES": "Galop, haies",
    "STEEPLECHASE": "Galop, steeple-chase",
    "CROSS": "Galop, cross-country", "CROSS_COUNTRY": "Galop, cross-country",
}


PETITS_MOTS = {"de", "du", "des", "la", "le", "les", "l", "d", "et", "en", "au", "aux", "sur", "a"}
SIGLES = {"PMU", "RTL", "RMC", "UNIRE", "II", "III", "IV"}


def joli(texte):
    """« PRIX DE GIVERNY » devient « Prix de Giverny »."""
    def mot(m):
        t = m.group()
        if t in SIGLES:
            return t
        return t.lower() if m.start() and t.lower() in PETITS_MOTS else t.capitalize()
    return re.sub(r"[^\W\d_]+", mot, texte.strip())


def lire_programme(jour):
    """Programme du jour, ou None s'il n'est pas encore publié."""
    req = urllib.request.Request(SOURCE + jour.strftime("%d%m%Y"),
                                 headers={"Accept": "application/json"})
    for attente in (*ATTENTES, None):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                corps = r.read()
            return json.loads(corps)["programme"] if corps.strip() else None
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            if attente is None or (e.code < 500 and e.code != 429):
                raise
        except OSError:
            if attente is None:
                raise
        time.sleep(attente)


def date_paris(ms):
    return datetime.fromtimestamp(ms / 1000, PARIS).date()


def quintes(programme, jour):
    """Courses du quinté de ce jour, hors courses annulées."""
    if date_paris(programme["date"]) != jour:
        raise ValueError(f"le programme reçu n'est pas celui du {jour}")
    for reunion in programme["reunions"]:
        for c in reunion.get("courses") or []:
            if not any(re.fullmatch(r"(E_)?QUINTE_PLUS", p.get("typePari") or "")
                       for p in c.get("paris") or []):
                continue
            if re.search(r"ANNUL|REPORT|SUPPRIM", c.get("statut") or ""):
                continue
            if date_paris(c["heureDepart"]) != jour:
                raise ValueError(f"heure de départ incohérente le {jour}")
            yield {
                "depart": c["heureDepart"],
                "nom": joli(c["libelle"]),
                "hippodrome": joli(reunion["hippodrome"]["libelleCourt"]),
                "reunion": reunion["numOfficiel"],
                "course": c["numOrdre"],
                "discipline": DISCIPLINES.get(c.get("discipline"), ""),
                "distance": c["distance"] if c.get("distanceUnit") == "METRE" else None,
                "partants": c.get("nombreDeclaresPartants") or None,
            }


def main():
    aujourdhui = datetime.now(PARIS).date()
    courses, erreurs = [], 0
    for n in range(JOURS):
        jour = aujourdhui + timedelta(days=n)
        try:
            programme = lire_programme(jour)
            trouvees = list(quintes(programme, jour)) if programme else []
        except (OSError, ValueError, KeyError, TypeError) as e:
            print(f"::warning::Quinté du {jour} illisible : {e!r}")
            erreurs += 1
            continue
        print(jour, trouvees or "pas encore de quinté publié")
        courses += trouvees
    if not courses:
        # L'ancien fichier reste : la page n'en montre que les courses à venir.
        print("::error::Aucun quinté trouvé, fichier laissé tel quel.")
        return 1
    courses.sort(key=lambda c: c["depart"])
    if erreurs:  # un jour illisible : garder ce qu'on savait déjà de lui
        try:
            connues = {date_paris(c["depart"]) for c in courses}
            anciennes = json.loads(SORTIE.read_text("utf-8"))["courses"]
            courses = sorted(courses + [c for c in anciennes
                                        if date_paris(c["depart"]) >= aujourdhui
                                        and date_paris(c["depart"]) not in connues],
                             key=lambda c: c["depart"])
        except (OSError, ValueError, KeyError, TypeError):
            pass
    SORTIE.write_text(json.dumps({"courses": courses}, ensure_ascii=False, indent=1) + "\n",
                      "utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
