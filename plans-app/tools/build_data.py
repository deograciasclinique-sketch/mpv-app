"""Transforme les plans d'action (exports markdown) en données pour l'application Plans 2027 Bobo.

Usage : python3 build_data.py <dossier des .md> <fichier www/data.js>
"""
import json
import re
import sys
from pathlib import Path

import markdown

MOIS = {
    "janv": 1, "janvier": 1, "févr": 2, "fév": 2, "février": 2, "mars": 3, "avr": 4, "avril": 4,
    "mai": 5, "juin": 6, "juil": 7, "juillet": 7, "août": 8, "sept": 9, "septembre": 9,
    "oct": 10, "octobre": 10, "nov": 11, "novembre": 11, "déc": 12, "décembre": 12,
}
MOIS_RE = r"(janvier|janv|février|févr|fév|mars|avril|avr|mai|juin|juillet|juil|août|septembre|sept|octobre|oct|novembre|nov|décembre|déc)\b"

PLANS = [
    # id, fichier, type, libellé court, chef
    ("general", "00-general.md", "general", "Plan général de l'assemblée", "Pasteur principal et Comité Directeur"),
    ("dmf", "01-dmf.md", "dep", "Mission et Formation", "Marc TOHOUNKON"),
    ("dc", "02-dc.md", "dep", "Communication", "TRAORE Faisal"),
    ("dac", "03-dac.md", "dep", "Arts et Culture", "QUANKOE Nora"),
    ("df", "04-df.md", "dep", "Finances", "Tatiana KAMBOU"),
    ("dp", "05-dp.md", "dep", "Protocole", "Charles ASSIGNON"),
    ("ddsef", "06-ddsef.md", "dep", "Socioéconomique et Famille", "KOEVI Cécile"),
    ("dpli", "07-dpli.md", "dep", "Patrimoine et Logistique", "Géraud SEFA O."),
    ("dajr", "08-dajr.md", "dep", "Affaires Juridiques", "Armel DOTEH"),
    ("hommes", "11-hommes.md", "groupe", "Groupe des Hommes", "Responsable à nommer"),
    ("femmes", "12-femmes.md", "groupe", "Groupe des Femmes", "Responsable à nommer"),
    ("jeunes", "13-jeunes.md", "groupe", "Groupe des Jeunes", "Responsable à nommer"),
    ("plusjeunes", "14-plusjeunes.md", "groupe", "Groupe des Plus jeunes (enfants)", "Responsable à nommer"),
]


def unesc(s):
    return re.sub(r"\\([_\[\]*#\-.()!|`])", r"\1", s)


def plain(s):
    return unesc(s).replace("**", "").strip()


def sections(md):
    out, cur = {}, None
    for line in md.splitlines():
        if line.startswith("## "):
            cur = plain(line[3:])
            out[cur] = []
        elif cur is not None:
            out[cur].append(line)
    return out


def table(lines):
    rows = [l for l in lines if l.startswith("|")]
    res = []
    for l in rows:
        if re.match(r"^\|\s*-", l):
            continue
        t = l.strip().strip("|")
        res.append([plain(c) for c in re.split(r"(?<!\\)\|", t)])
    return res


def tables(lines):
    """Toutes les tables d'une section, dans l'ordre."""
    out, buf = [], []
    for l in lines + [""]:
        if l.startswith("|"):
            buf.append(l)
        elif buf:
            out.append(table(buf))
            buf = []
    return out


def dates(text, toutes=False):
    """Première et dernière date (AAAA-MM-JJ) citées dans le texte d'une date prévue."""
    t = text.lower()
    t = re.sub(r"\b\d+(er|e)\s+(samedi|dimanche|lundi|week)", r"\2", t)  # « 2e dimanche », « 1er samedi »
    t = t.replace("1er", "1")
    toks = []
    for m in re.finditer(r"(\d{1,2})(?!\s*e\b)(?![\d])|" + MOIS_RE + r"|(2027|2028)", t):
        if m.group(1) and not m.group(0) in ("2027", "2028"):
            toks.append(("j", int(m.group(1))))
        elif m.group(2):
            toks.append(("m", MOIS[m.group(2)]))
        elif m.group(3):
            toks.append(("a", int(m.group(3))))
    found, pend = [], []
    for k, v in toks:
        if k == "j":
            pend.append(v)
        elif k == "m":
            if pend:
                for d in pend:
                    found.append([2027, v, d])
                pend = []
            else:
                found.append([2027, v, 15])  # mois seul (« Septembre ») : milieu du mois
        elif k == "a" and found:
            found[-1][0] = v
    found = [f for f in found if 1 <= f[2] <= 31]
    if not found:
        return [] if toutes else (None, None)
    fmt = lambda f: "%04d-%02d-%02d" % tuple(f)
    found.sort()
    if toutes:  # liste de dates séparées (« 27 juin, 26 sept., 19 déc. »), pas une période (« 4 – 10 janv. »)
        return [fmt(f) for f in found] if len(found) > 1 and "–" not in text else []
    return fmt(found[0]), fmt(found[-1])


def chiffres(code):
    """Champs de la ligne « 2. Chiffres : a ... / b ... » du modèle de rapport."""
    line = next((l for l in code if re.match(r"^\s*2\.\s*Chiffres", l)), "")
    body = line.split(":", 1)[1] if ":" in line else ""
    # « X (a ... / b ...) » -> « X a », « X b »
    def expand(m):
        pre = m.group(1).strip()
        return " / ".join(f"{pre} {p.strip()}" for p in m.group(2).split("/"))
    body = re.sub(r"([^/()]+)\(([^()]*)\)", expand, body)
    fields = []
    for p in body.split("/"):
        lab = re.sub(r"\.\.\.|…", "", p).strip(" .")
        if lab:
            fields.append(lab[0].upper() + lab[1:])
    return fields


def code_blocks(lines):
    out, buf, inside = [], [], False
    for l in lines:
        if l.startswith("```"):
            if inside:
                out.append(buf)
                buf = []
            inside = not inside
        elif inside:
            buf.append(l)
    return out


def actions_from(rows, general=False):
    head, body = rows[0], rows[1:]
    acts = []
    for i, r in enumerate(body):
        r = r + [""] * (len(head) - len(r))
        d0, d1 = dates(r[0])
        rec = bool(re.search(r"chaque|dernier week-end", r[0], re.I))
        a = {
            "id": f"a{i+1}",
            "quand": r[0],
            "action": r[1],
            "debut": d0,
            "fin": d1,
            "recurrent": rec,
            "aConfirmer": "date fixée par la coordination" in r[0],
        }
        if "week-end" not in r[0] and (ds := dates(r[0], True)):
            a["dates"] = ds
        if not general and len(head) >= 6:
            a["resp"] = r[2]
            a["indic"] = r[3]
        acts.append(a)
    return acts


def build(md_dir):
    plans = []
    for pid, fn, typ, court, chef in PLANS:
        md = (Path(md_dir) / fn).read_text(encoding="utf-8")
        title = plain(md.splitlines()[0][2:])
        secs = sections(md)
        p = {"id": pid, "type": typ, "court": court, "chef": chef, "titre": title}
        if "Ma semaine type" in secs:
            p["semaine"] = [plain(re.sub(r"^\s*\d+\.\s*", "", l)) for l in secs["Ma semaine type"] if re.match(r"^\s*\d+\.", l)]
        rap = next((k for k in secs if k.startswith("Mon rapport du dimanche")), None)
        if rap:
            cb = code_blocks(secs[rap])
            p["rapportTitre"] = rap
            p["modele"] = cb[0] if cb else []
            p["chiffres"] = chiffres(p["modele"])
            extra = [plain(l) for l in secs[rap] if l.strip() and not l.startswith("```") and not (cb and l in cb[0])]
            p["rapportNote"] = " ".join(extra)
        if "Actions datées 2027" in secs:
            p["actions"] = actions_from(tables(secs["Actions datées 2027"])[0])
        if typ == "general":
            # le plan général : ses actions sont les dates clés de l'assemblée
            cal = next((k for k in secs if k.startswith("Calendrier")), None)
            tbs = tables(secs[cal]) if cal else []
            dk = next((t for t in tbs if t and t[0][:2] == ["Date", "Événement"]), None)
            if dk:
                p["actions"] = actions_from(dk, general=True)
        # texte complet du plan (sans la ligne de visa), en HTML
        body = "\n".join(l for l in md.splitlines()[1:] if not l.startswith("Visa du Pasteur"))
        p["html"] = markdown.markdown(body, extensions=["tables", "fenced_code"])
        # un montant (« 25 468 F », « 30 % ») ne se coupe jamais en fin de ligne
        p["html"] = re.sub(r"(?<=\d) (?=\d{3}\b|%|F\b)", "\u00a0", p["html"])
        plans.append(p)
    return plans


if __name__ == "__main__":
    data = build(sys.argv[1])
    Path(sys.argv[2]).write_text("window.PLANS = " + json.dumps(data, ensure_ascii=False) + ";\n", encoding="utf-8")
    for p in data:
        print(p["id"], len(p.get("semaine", [])), "tâches,", len(p.get("chiffres", [])), "chiffres,", len(p.get("actions", [])), "actions")
