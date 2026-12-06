"""Μετατρέπει το data/canyons.xlsx στο data/canyons.geojson που διαβάζει ο χάρτης.

Χρήση: python tools/excel_to_geojson.py [data/canyons.xlsx] [data/canyons.geojson]
Αν βρει λάθη, τα τυπώνει με τη γραμμή του Excel και ΔΕΝ αλλάζει το geojson.
"""
import json
import os
import re
import sys
import unicodedata

from openpyxl import load_workbook

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from canyon_schema import CANYON_COLS, CANYON_SHEET, COMMIT, OPERATOR_COLS, OPERATOR_SHEET

LICENSE = "CC BY-NC-SA 4.0 — δεδομένα από OpenCanyon (opencanyon.org) και την ομάδα"
GREECE = (34.0, 42.2, 19.0, 30.0)  # lat min/max, lon min/max
DUR = re.compile(r"^\d+(h(\d+)?|min)$")

errors, warnings = [], []


def norm_header(s):
    return re.sub(r"\s+", " ", str(s or "")).strip().lower()


def read_sheet(wb, name, cols):
    if name not in wb.sheetnames:
        errors.append(f"Λείπει το φύλλο «{name}».")
        return []
    ws = wb[name]
    rows = list(ws.iter_rows(values_only=True))
    if not rows:
        return []
    head = [norm_header(h) for h in rows[0]]
    idx = {}
    for title, key, *_ in cols:
        t = norm_header(title)
        if t in head:
            idx[key] = head.index(t)
        else:
            warnings.append(f"{name}: λείπει η στήλη «{title}» (θα θεωρηθεί κενή).")
    out = []
    for n, row in enumerate(rows[1:], 2):
        if row is None or all(v is None or str(v).strip() == "" for v in row):
            continue
        rec = {k: (row[i] if i < len(row) else None) for k, i in idx.items()}
        rec = {k: (v.strip() if isinstance(v, str) else v) for k, v in rec.items()}
        rec = {k: (None if v == "" else v) for k, v in rec.items()}
        rec["_row"] = n
        out.append(rec)
    return out


def num(v, where, field, integer=False, lo=None, hi=None):
    if v is None:
        return None
    try:
        x = float(str(v).replace(",", ".").replace("m", "").strip())
    except ValueError:
        errors.append(f"{where}: «{field}» πρέπει να είναι αριθμός (βρέθηκε «{v}»).")
        return None
    if lo is not None and not (lo <= x <= hi):
        errors.append(f"{where}: «{field}» πρέπει να είναι από {lo} έως {hi} (βρέθηκε {v}).")
        return None
    if integer or x == int(x):
        return int(round(x))
    return x


def coord(v, where, field, required=False):
    if v is None:
        if required:
            errors.append(f"{where}: λείπει η «{field}» (υποχρεωτική).")
        return None
    parts = re.findall(r"-?\d+(?:[.,]\d+)?", str(v))
    if len(parts) == 4 and "," in str(v) and "." not in str(v):  # 37,3987, 21,8208
        parts = [parts[0] + "." + parts[1], parts[2] + "." + parts[3]]
    if len(parts) != 2:
        errors.append(f"{where}: «{field}» πρέπει να είναι «lat, lon», π.χ. 37.3987, 21.8208 (βρέθηκε «{v}»).")
        return None
    lat, lon = (float(p.replace(",", ".")) for p in parts)
    inside = lambda a, b: GREECE[0] <= a <= GREECE[1] and GREECE[2] <= b <= GREECE[3]
    if not inside(lat, lon):
        if inside(lon, lat):
            warnings.append(f"{where}: «{field}» είχε ανάποδα lat/lon, διορθώθηκε αυτόματα.")
            lat, lon = lon, lat
        else:
            errors.append(f"{where}: «{field}» ({v}) είναι εκτός Ελλάδας.")
            return None
    return [round(lat, 6), round(lon, 6)]


def slug(s):
    s = unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-") or "canyon"


def dur(v, where, field):
    if v is None:
        return None
    s = str(v).replace(" ", "").replace("ώρες", "h").replace("ώρα", "h").replace("λεπτά", "min").replace("'", "min")
    m = re.match(r"^(\d+):(\d{2})(:00)?$", s)
    if m:
        s = f"{int(m[1])}h{m[2] if m[2] != '00' else ''}"
    if not DUR.match(s):
        warnings.append(f"{where}: «{field}» = «{v}». Καλύτερα σε μορφή 25min, 2h ή 1h30.")
        return str(v)
    return s


def main(src, dst):
    wb = load_workbook(src, data_only=True)
    canyons = read_sheet(wb, CANYON_SHEET, CANYON_COLS)
    ops = read_sheet(wb, OPERATOR_SHEET, OPERATOR_COLS)
    feats, ids = [], {}
    for r in canyons:
        where = f"{CANYON_SHEET}, γραμμή {r['_row']}"
        name = r.get("name")
        if not name:
            errors.append(f"{where}: λείπει το «Όνομα (λατινικά)».")
            continue
        cid = slug(r.get("id") or name)
        if r.get("id") and cid != str(r["id"]).strip():
            warnings.append(f"{where}: ο Κωδικός «{r['id']}» έγινε «{cid}».")
        if cid in ids:
            errors.append(f"{where}: ο Κωδικός «{cid}» υπάρχει ήδη στη γραμμή {ids[cid]}.")
            continue
        ids[cid] = r["_row"]
        v = num(r.get("vertical"), where, "Κάθετη δυσκολία", True, 1, 7)
        a = num(r.get("aquatic"), where, "Υδάτινη δυσκολία", True, 1, 7)
        c = r.get("commitment")
        c = str(c).upper().strip() if c is not None else None
        if c and c not in COMMIT:
            errors.append(f"{where}: «Δέσμευση» πρέπει να είναι I έως VI (βρέθηκε «{c}»).")
            c = None
        start = coord(r.get("start"), where, "Αρχή", required=True)
        if not start:
            continue
        sources = [{"name": r.get(f"src{n}_name") or "Πηγή", "url": str(r[f"src{n}_url"])}
                   for n in (1, 2, 3) if r.get(f"src{n}_url")]
        for s in sources:
            if not s["url"].startswith("http"):
                errors.append(f"{where}: το link πηγής «{s['url']}» πρέπει να ξεκινά με http.")
        verified = str(r.get("verified") or "").strip().lower() in ("ναι", "yes", "true", "1", "ν")
        p = {
            "id": cid, "name": str(name), "name_el": r.get("name_el"), "area": r.get("area") or "Άλλη περιοχή",
            "grade": f"v{v} a{a} {c}" if v and a and c else None,
            "vertical": v, "aquatic": a, "commitment": c,
            "rating": num(r.get("rating"), where, "Βαθμός ομορφιάς", False, 0, 5),
            "rappels": num(r.get("rappels"), where, "Αριθμός ραπέλ", True),
            "max_rappel_m": num(r.get("max_rappel_m"), where, "Μέγιστο ραπέλ"),
            "length_m": num(r.get("length_m"), where, "Μήκος"),
            "rope": r.get("rope"),
            "time_approach": dur(r.get("time_approach"), where, "Προσέγγιση"),
            "time_descent": dur(r.get("time_descent"), where, "Κατάβαση"),
            "time_return": dur(r.get("time_return"), where, "Επιστροφή"),
            "shuttle_km": num(r.get("shuttle_km"), where, "Shuttle"),
            "water": r.get("water"), "season": r.get("season"),
            "start": start,
            "end": coord(r.get("end"), where, "Τέλος"),
            "parking_entry": coord(r.get("parking_entry"), where, "Πάρκινγκ εισόδου"),
            "parking_exit": coord(r.get("parking_exit"), where, "Πάρκινγκ εξόδου"),
            "anchors": r.get("anchors"),
            "last_descent": str(r["last_descent"])[:10] if r.get("last_descent") else None,
            "notes": r.get("notes"),
            "sources": sources,
            "verified": verified,
            "operators": [],
        }
        if p["grade"] is None and (v or a or c):
            p["grade"] = " ".join(x for x in [v and f"v{v}", a and f"a{a}", c] if x)
        if not sources:
            warnings.append(f"{where}: δεν έχει πηγή.")
        feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [start[1], start[0]]}, "properties": p})

    by_id = {f["properties"]["id"]: f["properties"] for f in feats}
    for r in ops:
        where = f"{OPERATOR_SHEET}, γραμμή {r['_row']}"
        cid = slug(r.get("canyon_id") or "")
        if cid not in by_id:
            errors.append(f"{where}: ο Κωδικός φαραγγιού «{r.get('canyon_id')}» δεν υπάρχει στο φύλλο {CANYON_SHEET}.")
            continue
        if not r.get("name"):
            errors.append(f"{where}: λείπει η «Εταιρεία».")
            continue
        links = [{"name": r.get(f"l{n}_name") or "Σελίδα", "url": str(r[f"l{n}_url"])} for n in (1, 2) if r.get(f"l{n}_url")]
        o = {k: (str(r[k]) if r.get(k) is not None else None) for k in ("name", "offer", "season", "duration", "min_age", "price_from", "details")}
        o["links"] = links
        by_id[cid]["operators"].append({k: v for k, v in o.items() if v not in (None, [])} | {"links": links})

    report = []
    if warnings:
        report.append("Προειδοποιήσεις (ο χάρτης ενημερώνεται κανονικά):")
        report += [f"  - {w}" for w in warnings]
    if errors:
        report.append("ΛΑΘΗ (ο χάρτης ΔΕΝ ενημερώθηκε, διόρθωσε το Excel και ανέβασέ το ξανά):")
        report += [f"  - {e}" for e in errors]
    print("\n".join(report) if report else "Κανένα πρόβλημα.")
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as fh:
            fh.write(("## ❌ Το Excel έχει λάθη\n" if errors else f"## ✅ Ο χάρτης ενημερώθηκε: {len(feats)} φαράγγια\n"))
            fh.write("\n".join(f"- {x.strip(' -')}" for x in report[0:] if not x.endswith(":")) + "\n")
    if errors:
        sys.exit(1)
    fc = {"type": "FeatureCollection", "license": LICENSE, "features": feats}
    with open(dst, "w", encoding="utf-8") as fh:
        json.dump(fc, fh, ensure_ascii=False, indent=1)
        fh.write("\n")
    print(f"OK: {len(feats)} φαράγγια, {sum(len(f['properties']['operators']) for f in feats)} εκδρομές → {dst}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "data/canyons.xlsx",
         sys.argv[2] if len(sys.argv) > 2 else "data/canyons.geojson")
