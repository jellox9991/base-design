"""Split boq/villa/model.json back into its Revit elements.

The villa page ships one triangle list per layer. The exporter wrote the
elements one after another and every element is a closed solid, so walking the
list and cutting each time all edges are paired gives the elements back.

Output is the exchange format that tools/pack_bim.mjs reads (the same one a
direct Revit export uses):
    <out>/building.json   levels and origin
    <out>/elements.json   one record per element
    <out>/boq.json        rows of the issued BOQ (copied from boq/villa/)
    <out>/geometry.json   triangle soup per element, metres, Y up

Run:  python tools/split_villa_model.py <out>
"""
import base64
import json
import os
import re
import sys

import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SRC = os.path.join(ROOT, "boq", "villa", "model.json")
PAGE = os.path.join(ROOT, "boq", "villa", "index.html")

# top of each floor's structure, metres; the BOQ groups columns with the roof they carry
FLOOR_TOPS = [("B", 1.0), ("G", 5.7), ("1", 10.0), ("2", 14.3), ("R", 99.0)]
FLOOR_BASES = [("B", -3.6), ("G", 0.0), ("1", 5.4), ("2", 9.7), ("R", 14.0), ("T", 18.0)]

LEVELS = [
    {"id": "F", "en": "Foundations", "ar": "الأساسات", "z": -4.40},
    {"id": "B", "en": "Basement", "ar": "السرداب", "z": -3.55},
    {"id": "G", "en": "Ground floor", "ar": "الأرضي", "z": 0.95},
    {"id": "1", "en": "First floor", "ar": "الأول", "z": 5.65},
    {"id": "2", "en": "Second floor", "ar": "الثاني", "z": 9.95},
    {"id": "R", "en": "Roof rooms", "ar": "غرف السطح", "z": 14.25},
]

# BOQ row numbers (boq/villa/index.html) by category and floor
CONCRETE_ROWS = {
    "raft": {"F": [2]}, "footing": {"F": [3]},
    "column": {"B": [4], "G": [9], "1": [15], "2": [19], "R": [24]},
    "wall": {"B": [5]},
    "beam": {"B": [6], "G": [10, 11], "1": [16], "2": [20], "R": [25]},
    "slab": {"B": [7, 29], "G": [12], "1": [17], "2": [21], "R": [26]},
    "parapet": {"G": [14], "1": [14], "2": [23], "R": [23], "T": [27]},
}


def quantised(layer):
    return np.frombuffer(base64.b64decode(layer), dtype="<u2").reshape(-1, 3, 3)


def solid_end(q, start, limit):
    """Index after the closed solid that begins at `start`, or None."""
    pending = {}
    for i in range(start, min(len(q), start + limit)):
        a, b, c = (tuple(v) for v in q[i].tolist())
        for e in ((a, b), (b, c), (c, a)):
            if e[0] == e[1]:
                continue
            back = (e[1], e[0])
            if pending.get(back):
                pending[back] -= 1
                if not pending[back]:
                    del pending[back]
            else:
                pending[e] = pending.get(e, 0) + 1
        if not pending:
            return i + 1
    return None


def solids(q):
    """(start, end) of every element. An element whose mesh is not watertight
    runs up to the next place where two closed solids follow each other."""
    out, s = [], 0
    while s < len(q):
        e = solid_end(q, s, 1500)
        if e is None:
            e = s + 1
            while e < len(q):
                a = solid_end(q, e, 160)
                if a and a - e >= 4 and (a == len(q) or solid_end(q, a, 160)):
                    break
                e += 1
        out.append((s, e))
        s = e
    return out


def volume(p):
    p = p - p.reshape(-1, 3).min(0)
    return float(np.einsum("ij,ij->i", p[:, 0], np.cross(p[:, 1], p[:, 2])).sum() / 6)


def bounds(p):
    v = p.reshape(-1, 3)
    return v.min(0), v.max(0)


def merge_touching(parts, tol):
    """Join parts whose bounding boxes touch: footings that the raft join cut
    into pieces, or the leaf, frame and glass of one window."""
    box = [bounds(p) for p in parts]
    parent = list(range(len(parts)))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for i in range(len(parts)):
        for j in range(i):
            if (box[i][0] <= box[j][1] + tol).all() and (box[j][0] <= box[i][1] + tol).all():
                parent[find(i)] = find(j)
    groups = {}
    for i, p in enumerate(parts):
        groups.setdefault(find(i), []).append(p)
    return [np.concatenate(g) for g in groups.values()]


def storeys(p, levels):
    """Split a multi-storey stair between its flights: pieces that share a
    corner stay together and go with the storey their middle is in."""
    parent = {}

    def find(v):
        while parent[v] != v:
            parent[v] = parent[parent[v]]
            v = parent[v]
        return v

    keys = [[tuple(v) for v in t] for t in np.round(p, 3).tolist()]
    for t in keys:
        for v in t:
            parent.setdefault(v, v)
        parent[find(t[0])] = find(t[1])
        parent[find(t[1])] = find(t[2])
    pieces = {}
    for i, t in enumerate(keys):
        pieces.setdefault(find(t[0]), []).append(i)
    out = [[] for _ in range(len(levels) + 1)]
    for index in pieces.values():
        lo, hi = bounds(p[index])
        out[int(np.searchsorted(levels, (lo[1] + hi[1]) / 2))] += index
    return [p[sorted(index)] for index in out]


def by_top(y):
    return next(f for f, top in FLOOR_TOPS if y < top)


def by_base(y):
    return [f for f, base in FLOOR_BASES if y >= base][-1]


def concrete(parts):
    """The layer keeps Revit's category order, so position in the list plus the
    level is enough to name each element."""
    out = []

    def add(cat, floor, p, rows=None):
        if rows is None:
            rows = CONCRETE_ROWS[cat][floor]
        out.append((cat, floor, p, rows))

    add("raft", "F", parts[0])
    first_column = next(i for i, p in enumerate(parts) if np.ptp(p.reshape(-1, 3)[:, 1]) > 4)
    for p in parts[1:first_column]:
        add("footing", "F", p)
    heights = [np.ptp(p.reshape(-1, 3)[:, 1]) for p in parts]
    stage = "column"
    for i, p in enumerate(parts[first_column:], first_column):
        lo, hi = bounds(p)
        size = hi - lo
        if stage == "column" and max(heights[i:i + 8]) < 1.2:
            stage = "beam"
        elif stage == "beam" and abs(size[1] - .16) < .01 and min(size[0], size[2]) > .5:
            stage = "slab"
        elif stage == "slab" and len(p) > 5000:
            stage = "stair"
        elif stage == "stair" and lo[1] > 5 and size[1] > 1.25 and max(size[0], size[2]) < 1.4:
            stage = "parapet"
        elif stage == "parapet" and lo[1] < 0:
            stage = "wall"
        if stage == "stair":
            v = volume(p)
            if len(p) > 5000:                            # one stair over three storeys
                for floor, flight in zip("G12", storeys(p, (5.6, 9.9))):
                    add("stair", floor, flight, [{"G": 13, "1": 18, "2": 22}[floor]])
            elif lo[1] < -3 and max(size[0], size[2]) > 10 or .68 < v < .70:
                add("stair", "B", p, [28])               # outside stair
            elif abs(size[1] - .16) < .01 or abs(size[1] - .2) < .01:
                outside = hi[1] < .3
                add("slab", by_top(hi[1]), p, [29] if outside else [])
            elif lo[1] > -.1 and hi[1] < .9:
                add("stair", "B", p, [])                 # entrance steps
            else:
                add("stair", by_top(hi[1] - .1), p, [8] if hi[1] < 1 else [13])
        elif stage == "wall" and size[1] < 1:
            add("beam", "B", p)
        elif stage == "parapet":
            f = by_base(lo[1])
            add("parapet", f, p)
        else:
            add(stage, by_top(hi[1]), p)
    return out


def masonry(parts, colour):
    out = []
    for p in parts:
        lo, hi = bounds(p)
        size = hi - lo
        t = round(float(min(size[0], size[2])) * 100)
        rows = ({15: [1, 4], 20: [2, 5], 25: [3]} if colour == "white" else {10: [7], 15: [8], 20: [6, 9]}).get(t, [])
        out.append(("block-" + colour, by_base(lo[1]), p, ["B%d" % r for r in rows]))
    return out


def openings(parts, cat):
    # lever handles and hinges are a few centimetres long and half the triangles
    keep = [p for p in parts if np.ptp(p.reshape(-1, 3), axis=0).max() > .3]
    return [(cat, by_base(bounds(p)[0][1]), p, []) for p in merge_touching(keep, .03)]


def boq_rows():
    """The issued rows, read from the page that already publishes them."""
    page = open(PAGE, encoding="utf-8").read()
    names = {
        "صبة النظافة": "Blinding", "رافت (لبشة)": "Raft", "قواعد": "Footings", "أعمدة": "Columns",
        "حوائط خرسانية": "RC walls", "جسور": "Beams", "جسور B40": "Beams, K 400", "بلاطة": "Slab", "الدرج": "Stairs",
        "أعمدة الدروة (شمعات)": "Parapet columns", "الدرج الخارجي": "Outside stair",
        "بلاطات البسطات والحوش": "Landing and yard slabs",
    }
    sections = {"الأساسات": "F", "سقف السرداب": "B", "سقف الأرضي": "G", "سقف الأول": "1", "سقف الثاني": "2",
                "سقف غرف السطح": "R", "أعمال خارجية": "X"}
    out = []

    def table(name):
        body = re.search(r"const %s=\[(.*?)\n\];" % name, page, re.S).group(1)
        return json.loads("[" + body.strip().rstrip(",") + "]")

    floor = None
    for r in table("CONC"):
        if len(r) == 1:
            floor = sections[r[0]]
            continue
        out.append({"no": r[0], "floor": floor, "en": names[r[1]], "ar": r[1], "unit": "m3", "qty": r[2], "grade": r[3]})
    en = ["Facade block, white, 15 cm", "Facade block, white, 20 cm", "Facade block, white, 25 cm", "External block, white, 15 cm",
          "External block, white, 20 cm", "Roof parapet block, black, 20 cm", "Internal block, black, 10 cm",
          "Internal block, black, 15 cm", "Internal block, black, 20 cm"]
    for r in table("BRICK"):
        if len(r) == 1:
            continue
        out.append({"no": "B%d" % r[0], "floor": None, "en": en[r[0] - 1], "ar": re.sub(r"\s*\(.*\)", "", r[1]),
                    "unit": "m2", "qty": r[3], "blocks": r[2]})
    return out


def main(out_dir):
    d = json.load(open(SRC, encoding="utf-8"))
    lo, span = np.array(d["min"]), np.array(d["max"]) - np.array(d["min"])
    parts = {}
    for name, layer in d["layers"].items():
        q = quantised(layer)
        metres = lo + q / 65535 * span
        parts[name] = [metres[a:b] for a, b in solids(q)]
    found = concrete(parts["concrete"])
    found += masonry(parts["white"], "white") + masonry(parts["black"], "black")
    # the ceiling cornice inside the ground floor is decoration, not construction, so it is left out.
    # Its curved profile is the only trim with thousands of triangles
    trim = [p for p in parts["facade"] if len(p) < 1000]
    found += [("facade", by_base(max(bounds(p)[0][1], 0)), p, []) for p in trim]
    found += openings(parts["window"], "window") + openings(parts["door"], "door")

    # footings: one element per connected group of pieces
    pieces = [f[2] for f in found if f[0] == "footing"]
    at = next(i for i, f in enumerate(found) if f[0] == "footing")
    found = [f for f in found if f[0] != "footing"]
    # the thin strips under the raft edge touch every footing, so they stay apart
    thin = [p for p in pieces if np.ptp(p.reshape(-1, 3)[:, 1]) < .125]
    pads = [p for p in pieces if np.ptp(p.reshape(-1, 3)[:, 1]) >= .125]
    found[at:at] = [("footing", "F", p, [3]) for p in merge_touching(pads, .004) + thin]

    rows = boq_rows()
    grade = {r["no"]: r.get("grade") for r in rows}
    elements, geometry = [], {}
    for i, (cat, floor, p, boq) in enumerate(found):
        a, b = bounds(p)
        solid = cat not in ("window", "door", "facade")
        elements.append({
            "id": str(i + 1), "cat": cat, "floor": floor,
            "dims": [round(float(v), 2) for v in (b - a)],
            "vol": round(volume(p), 3) if solid else None,
            "mat": grade.get(boq[0]) if len(boq) == 1 else ("K 300" if boq and cat in ("slab", "stair", "parapet") else None),
            "boq": boq,
        })
        geometry[str(i + 1)] = np.round(p.reshape(-1), 4).tolist()

    os.makedirs(out_dir, exist_ok=True)

    def write(name, value):
        with open(os.path.join(out_dir, name), "w", encoding="utf-8") as f:
            json.dump(value, f, ensure_ascii=False)

    write("building.json", {"schema": "base-bim/1", "id": "villa-01", "revit": "2022", "clearedForPublic": True,
                            "source": "boq/villa/model.json", "levels": LEVELS})
    write("elements.json", elements)
    write("boq.json", rows)
    write("geometry.json", geometry)

    print("%d elements" % len(elements))
    print("%-34s %10s %10s %8s" % ("BOQ rows", "BOQ", "model", "diff"))
    groups = {}
    for e in elements:
        if e["boq"]:
            key = tuple(e["boq"])
            scale = 1.0 if not str(key[0]).startswith("B") else 1 / min(e["dims"][0], e["dims"][2])
            groups[key] = groups.get(key, 0) + e["vol"] * scale
    # groups that share a row are compared together
    pools = []
    for key, v in groups.items():
        hit = [p for p in pools if set(p[0]) & set(key)]
        for p in hit:
            pools.remove(p)
        pools.append((sorted(set(key).union(*[p[0] for p in hit]), key=str), v + sum(p[1] for p in hit)))
    qty = {r["no"]: r for r in rows}
    report = []
    for key, v in pools:
        total = sum(qty[k]["qty"] for k in key)
        report.append({"rows": key, "boq": round(total, 3), "model": round(v, 3), "diff": round((v - total) / total, 4)})
        print("%-34s %10.3f %10.3f %7.2f%%" % (",".join(map(str, key)), total, v, 100 * (v - total) / total))
    write("check.json", report)


if __name__ == "__main__":
    main(sys.argv[1])
