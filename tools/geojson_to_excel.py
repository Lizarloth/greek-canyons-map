"""Φτιάχνει το data/canyons.xlsx από το data/canyons.geojson (για αρχικό πρότυπο ή επαναφορά).

Χρήση: python tools/geojson_to_excel.py [data/canyons.geojson] [data/canyons.xlsx]
"""
import json
import os
import sys

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.comments import Comment

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from canyon_schema import (AREAS, CANYON_COLS, CANYON_SHEET, COMMIT, HELP_SHEET, LISTS_SHEET,
                           OPERATOR_COLS, OPERATOR_SHEET, YESNO)

HEAD_FILL = PatternFill("solid", fgColor="1A73E8")
REQ_FILL = PatternFill("solid", fgColor="D93025")
HEAD_FONT = Font(bold=True, color="FFFFFF")


def coord(v):
    return f"{v[0]}, {v[1]}" if v else None


def header(ws, cols):
    for i, (title, _key, typ, width, helptext) in enumerate(cols, 1):
        c = ws.cell(row=1, column=i, value=title)
        c.font = HEAD_FONT
        c.fill = REQ_FILL if typ.endswith("!") or _key == "name" else HEAD_FILL
        c.alignment = Alignment(wrap_text=True, vertical="center")
        if helptext:
            c.comment = Comment(helptext, "Οδηγίες")
        ws.column_dimensions[c.column_letter].width = width
    ws.row_dimensions[1].height = 42
    ws.freeze_panes = "C2"
    ws.auto_filter.ref = ws.dimensions


def main(src, dst):
    fc = json.load(open(src, encoding="utf-8"))
    wb = Workbook()
    ws = wb.active
    ws.title = CANYON_SHEET
    header(ws, CANYON_COLS)
    ops = wb.create_sheet(OPERATOR_SHEET)
    header(ops, OPERATOR_COLS)

    areas = sorted(set(AREAS) | {f["properties"].get("area") for f in fc["features"] if f["properties"].get("area")})
    r = 2
    orow = 2
    for f in sorted(fc["features"], key=lambda f: (f["properties"].get("area") or "", f["properties"]["name"])):
        p = dict(f["properties"])
        p["start"] = [f["geometry"]["coordinates"][1], f["geometry"]["coordinates"][0]]
        src_list = p.get("sources") or []
        for n in range(3):
            s = src_list[n] if n < len(src_list) else {}
            p[f"src{n+1}_name"] = s.get("name")
            p[f"src{n+1}_url"] = s.get("url")
        p["verified"] = "Ναι" if p.get("verified") else "Όχι"
        for i, (_t, key, typ, _w, _h) in enumerate(CANYON_COLS, 1):
            v = p.get(key)
            if typ.startswith("coord"):
                v = coord(v)
            ws.cell(row=r, column=i, value=v)
        for o in p.get("operators") or []:
            links = o.get("links") or []
            vals = dict(o, canyon_id=p["id"])
            for n in range(2):
                l = links[n] if n < len(links) else {}
                vals[f"l{n+1}_name"] = l.get("name")
                vals[f"l{n+1}_url"] = l.get("url")
            for i, (_t, key, *_rest) in enumerate(OPERATOR_COLS, 1):
                ops.cell(row=orow, column=i, value=vals.get(key))
            orow += 1
        r += 1

    # Λίστες για τα dropdown
    ls = wb.create_sheet(LISTS_SHEET)
    for j, (title, vals) in enumerate([("Περιοχές", areas), ("Δυσκολία 1-7", list(range(1, 8))),
                                       ("Δέσμευση", COMMIT), ("Ναι/Όχι", YESNO)], 1):
        ls.cell(row=1, column=j, value=title).font = Font(bold=True)
        for i, v in enumerate(vals, 2):
            ls.cell(row=i, column=j, value=v)
        ls.column_dimensions[ls.cell(row=1, column=j).column_letter].width = 18
    ls.sheet_state = "hidden"

    def col_of(key, cols):
        from openpyxl.utils import get_column_letter
        return get_column_letter([c[1] for c in cols].index(key) + 1)

    last = 1000
    def dv(formula, key, cols, sheet, msg):
        d = DataValidation(type="list", formula1=formula, allow_blank=True, showErrorMessage=True,
                           errorTitle="Μη έγκυρη τιμή", error=msg)
        L = col_of(key, cols)
        d.add(f"{L}2:{L}{last}")
        sheet.add_data_validation(d)

    dv(f"={LISTS_SHEET}!$A$2:$A${len(areas)+1}", "area", CANYON_COLS, ws, "Διάλεξε περιοχή από τη λίστα (ή πρόσθεσε νέα στο φύλλο Λίστες).")
    dv(f"={LISTS_SHEET}!$B$2:$B$8", "vertical", CANYON_COLS, ws, "Αριθμός 1 έως 7.")
    dv(f"={LISTS_SHEET}!$B$2:$B$8", "aquatic", CANYON_COLS, ws, "Αριθμός 1 έως 7.")
    dv(f"={LISTS_SHEET}!$C$2:$C$7", "commitment", CANYON_COLS, ws, "I έως VI.")
    dv(f"={LISTS_SHEET}!$D$2:$D$3", "verified", CANYON_COLS, ws, "Ναι ή Όχι.")
    from openpyxl.utils import get_column_letter
    idcol = get_column_letter(1)
    d = DataValidation(type="list", formula1=f"={CANYON_SHEET}!${idcol}$2:${idcol}${last}", allow_blank=True,
                       showErrorMessage=True, errorTitle="Άγνωστο φαράγγι",
                       error="Βάλε Κωδικό που υπάρχει στο φύλλο Φαράγγια.")
    d.add(f"A2:A{last}")
    ops.add_data_validation(d)

    # Οδηγίες
    hs = wb.create_sheet(HELP_SHEET, 0)
    hs.column_dimensions["A"].width = 30
    hs.column_dimensions["B"].width = 95
    lines = [
        ("Φαράγγια Ελλάδας · αρχείο δεδομένων", None),
        (None, None),
        ("Πώς δουλεύει", "Κάθε γραμμή στο φύλλο «Φαράγγια» είναι ένα φαράγγι στον χάρτη. Οι εταιρείες που το κάνουν μπαίνουν στο φύλλο «Εταιρείες», μία γραμμή για κάθε εκδρομή, με τον Κωδικό του φαραγγιού."),
        ("Νέο φαράγγι", "Πρόσθεσε γραμμή στο τέλος. Υποχρεωτικά: Όνομα (λατινικά) και Αρχή (lat, lon). Τα υπόλοιπα συμπληρώνονται σιγά σιγά."),
        ("Συντεταγμένες", "Στο Google Maps κάνε δεξί κλικ στο σημείο και πάτα τους αριθμούς για αντιγραφή. Επικόλλησε όπως είναι, π.χ. 37.3987, 21.8208."),
        ("Χρόνοι", "Γράψε τους όπως 25min, 2h, 1h30."),
        ("Κενά κελιά", "Αφήνονται κενά. Δεν εμφανίζονται στον χάρτη."),
        ("Κωδικός", "Μην αλλάζετε τον Κωδικό ενός φαραγγιού που υπάρχει: είναι μέρος των links που κοινοποιούνται στο Facebook."),
        ("Διαγραφή", "Για να βγει ένα φαράγγι από τον χάρτη, σβήστε ολόκληρη τη γραμμή του."),
        ("Πηγές και πνευματικά", "Γράψτε με δικά σας λόγια και βάλτε link στην πηγή. Μην αντιγράφετε κείμενα ή φωτογραφίες άλλων σελίδων."),
        ("Ανέβασμα (μόνο ο διαχειριστής)", "Στο GitHub: data → Add file → Upload files → σύρε το canyons.xlsx (ίδιο όνομα) → Commit changes. Σε 1–2 λεπτά ο χάρτης ενημερώνεται. Αν κάτι είναι λάθος, το GitHub δείχνει ποια γραμμή φταίει και ο χάρτης μένει όπως ήταν."),
        (None, None),
        ("Στήλες", "Περάστε το ποντίκι πάνω από τον τίτλο κάθε στήλης για οδηγίες. Οι κόκκινοι τίτλοι είναι υποχρεωτικοί."),
    ]
    for i, (a, b) in enumerate(lines, 1):
        hs.cell(row=i, column=1, value=a).font = Font(bold=True, size=14 if i == 1 else 11)
        c = hs.cell(row=i, column=2, value=b)
        c.alignment = Alignment(wrap_text=True, vertical="top")
    r0 = len(lines) + 2
    for i, (title, _k, typ, _w, helptext) in enumerate(CANYON_COLS):
        hs.cell(row=r0 + i, column=1, value=title).font = Font(bold=True)
        hs.cell(row=r0 + i, column=2, value=helptext).alignment = Alignment(wrap_text=True)
    wb.active = 1
    wb.save(dst)
    print(f"OK: {r-2} φαράγγια, {orow-2} εκδρομές → {dst}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "data/canyons.geojson",
         sys.argv[2] if len(sys.argv) > 2 else "data/canyons.xlsx")
