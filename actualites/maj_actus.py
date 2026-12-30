#!/usr/bin/env python3
"""Met à jour les actualités de Brienon-sur-Armançon et alentours.

Source : flux RSS de recherche Google Actualités (gratuit, sans compte), qui
regroupe L'Yonne Républicaine, ici (France Bleu) Auxerre, France 3 Bourgogne,
L'Indépendant de l'Yonne, jds.fr, etc.

Ce que fait le script :
  1. lit deux recherches (Brienon, puis les communes voisines) ;
  2. garde les titres qui citent une commune du secteur ;
  3. écarte les faits divers pénibles (meurtre, incendie, décès, cambriolage...)
     pour garder une page de commerce agréable ;
  4. écrit actus.json et, si on lui donne la page, remplace la liste
     entre les repères ACTUS-DEBUT et ACTUS-FIN de index.html.

Usage :  python3 maj_actus.py [chemin/vers/index.html]
Aucune bibliothèque à installer (Python 3.9+).
"""
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from zoneinfo import ZoneInfo

ICI = Path(__file__).resolve().parent

RECHERCHES = [
    ("brienon", "Brienon when:60d"),
    ("alentours", '(Migennes OR "Saint-Florentin" OR Esnon OR Champlost OR '
                  '"Bligny-en-Othe" OR "Mont-Saint-Sulpice" OR Ormoy OR Venizy OR '
                  'Paroy-en-Othe OR Bellechaume OR Chailley OR Germigny OR Vergigny) '
                  'Yonne when:30d'),
]
COMMUNES = re.compile(
    r"Brienon|Migennes|Saint-Florentin|Esnon|Champlost|Bligny-en-Othe|"
    r"Mont-Saint-Sulpice|Ormoy|Venizy|Paroy-en-Othe|Bellechaume|Chailley|"
    r"Germigny|Vergigny|Héry|Seignelay|Avrolles|Turny", re.I)
A_ECARTER = re.compile(
    r"meurtre|tué|\bdécès|décéd|obsèques|s'est éteint|incendie|perd la vie|péri|"
    r"agress|cambriol|vol par|braquage|héroïne|drogue|stupéfiant|\bviol|noyade|"
    r"accident|\bmort|garde à vue|interpell|condamn|tribunal|prison|détention|"
    r"suicide|fugue|disparus|"
    # pages automatiques de résultats d'élections, sans vraie nouvelle locale
    r"élection présidentielle|résultats? (des )?(municipales|législatives|européennes)|"
    r"\bmesinfos\b", re.I)
RUBRIQUES = [  # (mot-clé, rubrique) : première correspondance gagnante
    (r"basket|foot|tir à l|archer|pétanque|handball|supercross|SX |rugby|judo|course|sporti", "Sport"),
    (r"noël|téléthon|foire|fête|marché|comité des fêtes|feu d'artifice", "Fêtes"),
    (r"théâtre|concert|spectacle|chante|exposition|musée|cinéma|livre|peintre|harmonie|céramique", "Culture"),
    (r"municipal|conseil|maire|élection|travaux|route|rue |fermeture|déviation|eau|déchets", "Vie locale"),
    (r"entreprise|commerce|emploi|recrut|entrepreneu|boutique|magasin", "Économie"),
    (r"jeu|escape|loisir|balade|randonnée", "Loisirs"),
]
MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août",
        "sept.", "oct.", "nov.", "déc."]
MOIS_LONGS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet",
              "août", "septembre", "octobre", "novembre", "décembre"]
MAX_ACTUS = 12      # sur la page
MAX_ALENTOURS = 5   # au plus, pour que Brienon reste en tête
ATTENTES = (30, 60, 120)          # secondes entre deux essais si Google refuse
ALERTE_APRES = timedelta(hours=24)  # sans mise à jour depuis ce délai : échec signalé


def telecharger(req):
    """Lit l'adresse ; réessaie si la panne est passagère (429, 5xx, réseau)."""
    for attente in (*ATTENTES, None):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.read()
        except OSError as e:  # HTTPError, URLError et délai dépassé en font partie
            definitif = (isinstance(e, urllib.error.HTTPError)
                         and e.code != 429 and e.code < 500)
            if definitif or attente is None:
                raise
            print(f"  {e} : nouvel essai dans {attente} s", file=sys.stderr)
            time.sleep(attente)


def lire_flux(requete):
    url = ("https://news.google.com/rss/search?q=" + urllib.parse.quote(requete)
           + "&hl=fr&gl=FR&ceid=FR:fr")
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (actus locales)"})
    racine = ET.fromstring(telecharger(req))
    for item in racine.iter("item"):
        titre = (item.findtext("title") or "").strip()
        source = (item.findtext("source") or "").strip()
        if source and titre.endswith(" - " + source):
            titre = titre[: -len(source) - 3].strip()
        titre = re.sub(r"\s+-\s*$", "", titre)
        try:
            date = parsedate_to_datetime(item.findtext("pubDate"))
        except Exception:
            continue
        yield {"titre": titre, "lien": (item.findtext("link") or "").strip(),
               "source": source.rstrip(" -"), "date": date}


def rubrique(titre, zone):
    for motif, nom in RUBRIQUES:
        if re.search(motif, titre, re.I):
            return nom
    return "Alentours" if zone == "alentours" else "Brienon"


def date_courte(d):
    return f"{d.day} {MOIS[d.month - 1]}"


def collecter():
    vus, actus = set(), []
    limite = datetime.now(timezone.utc) - timedelta(days=60)
    for zone, requete in RECHERCHES:
        try:
            items = list(lire_flux(requete))
        except Exception as e:  # une source en panne ne bloque pas le reste
            print(f"! {zone} : {e}", file=sys.stderr)
            continue
        for it in items:
            cle = re.sub(r"\W+", "", it["titre"].lower())[:60]
            if (cle in vus or it["date"] < limite or not COMMUNES.search(it["titre"])
                    or A_ECARTER.search(it["titre"])):
                continue
            if zone == "brienon" and not re.search(r"Brien", it["titre"], re.I):
                continue
            vus.add(cle)
            actus.append({**it, "zone": zone, "rubrique": rubrique(it["titre"], zone)})
    actus.sort(key=lambda a: a["date"], reverse=True)
    brienon = [a for a in actus if a["zone"] == "brienon"]
    alentours = [a for a in actus if a["zone"] == "alentours"][:MAX_ALENTOURS]
    choix = sorted(brienon[: MAX_ACTUS - len(alentours)] + alentours,
                   key=lambda a: a["date"], reverse=True)
    return choix


def mise_a_jour_recente():
    """Vrai si la dernière mise à jour réussie date de moins de ALERTE_APRES."""
    try:
        derniere = json.loads((ICI / "actus.json").read_text("utf-8"))["mis_a_jour"]
        return datetime.now(timezone.utc) - datetime.fromisoformat(derniere) < ALERTE_APRES
    except (OSError, ValueError, KeyError, TypeError):
        return False


def main():
    actus = collecter()
    if not actus:
        print("Aucune actualité récupérée : fichiers laissés tels quels.", file=sys.stderr)
        if mise_a_jour_recente():  # panne passagère : le prochain passage rattrapera
            print("::warning::Actualités non mises à jour cette fois-ci, "
                  "nouvel essai au prochain passage.")
            return 0
        return 1
    maintenant = datetime.now(timezone.utc)
    sortie = {
        "mis_a_jour": maintenant.isoformat(timespec="minutes"),
        "actus": [{"rubrique": a["rubrique"], "titre": a["titre"], "source": a["source"],
                   "date": a["date"].date().isoformat(), "zone": a["zone"],
                   "lien": a["lien"]} for a in actus],
    }
    (ICI / "actus.json").write_text(json.dumps(sortie, ensure_ascii=False, indent=1), "utf-8")
    print(f"{len(actus)} actualités écrites dans actus.json")

    if len(sys.argv) > 1:  # remplace la liste dans la page
        page = Path(sys.argv[1])
        html = page.read_text("utf-8")
        lignes = ",\n".join(json.dumps(
            [a["rubrique"], a["titre"], f'{a["source"]} · {date_courte(a["date"])}', a["lien"]],
            ensure_ascii=False) for a in actus)
        paris = maintenant.astimezone(ZoneInfo("Europe/Paris"))
        maj = f"{paris.day} {MOIS_LONGS[paris.month - 1]} {paris.year} à {paris:%H} h {paris:%M}"
        bloc = (f'/* ACTUS-DEBUT : liste remplacée à chaque mise à jour */\n'
                f'const MAJ="{maj}";\nconst NEWS=[\n{lignes}];\n/* ACTUS-FIN */')
        neuf, n = re.subn(r"/\* ACTUS-DEBUT.*?/\* ACTUS-FIN \*/", lambda m: bloc, html, flags=re.S)
        if n != 1:
            print("! Repères ACTUS-DEBUT / ACTUS-FIN introuvables dans la page.", file=sys.stderr)
            return 1
        if neuf != html:
            page.write_text(neuf, "utf-8")
            print(f"Page mise à jour : {page}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
