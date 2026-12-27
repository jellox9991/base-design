"""Turns a Revit export (bim-export/<id>/, see FORMAT.md) into the files pack_bim.mjs reads.

Volumes and areas are the ones Revit reports. BOQ quantities are copied from the issued
workbook rows in boq.json and boq-block.json and are never summed from elements.

Run:  python tools/import_revit_export.py <export folder> <work folder>
Then: cd tools && node pack_bim.mjs <work folder> [--private <folder outside the repository>]
"""
import json
import os
import re
import struct
import sys

import numpy as np

FLOOR = {"FD": "F", "B": "B", "G": "G", "F1": "1", "F2": "2", "RF": "R", "TR": "R", "EX": "B"}
SECTION = dict(FLOOR, EX="X")
LEVELS = [("F", "FD", "Foundations", "الأساسات"), ("B", "B", "Basement", "السرداب"), ("G", "G", "Ground floor", "الأرضي"),
          ("1", "F1", "First floor", "الأول"), ("2", "F2", "Second floor", "الثاني"), ("R", "RF", "Roof rooms", "غرف السطح")]
FINISH = .1          # Revit levels are finished floors; the structure and block walls start this much lower
NAMES = {"Beams B40": "Beams, K 400", "External stairs": "Outside stair"}
SMALLEST = .3        # lever handles and hinges, half the triangles of a door


def triangles(path):
    """{node name: triangle corners, n x 3 x 3}"""
    data = open(path, "rb").read()
    size = struct.unpack("<I", data[12:16])[0]
    doc, blob = json.loads(data[20:20 + size]), data[28 + size:]

    def accessor(i):
        a = doc["accessors"][i]
        view = doc["bufferViews"][a["bufferView"]]
        kind = {5126: "<f4", 5125: "<u4", 5123: "<u2"}[a["componentType"]]
        width = {"SCALAR": 1, "VEC3": 3}[a["type"]]
        assert "byteStride" not in view or view["byteStride"] == np.dtype(kind).itemsize * width
        start = view.get("byteOffset", 0) + a.get("byteOffset", 0)
        return np.frombuffer(blob, kind, a["count"] * width, start).reshape(-1, width)

    out = {}
    for node in doc["nodes"]:
        if "mesh" not in node:
            continue
        assert not {"matrix", "translation", "rotation", "scale"} & set(node), "nodes must be in building coordinates"
        parts = [accessor(p["attributes"]["POSITION"])[accessor(p["indices"]).ravel()] for p in doc["meshes"][node["mesh"]]["primitives"]]
        out[node["name"]] = np.concatenate(parts).reshape(-1, 3, 3).astype(float)
    return out


def without_small_parts(tri):
    """Drops connected pieces shorter than SMALLEST."""
    _, corner = np.unique(np.round(tri.reshape(-1, 3), 3), axis=0, return_inverse=True)
    corner = corner.reshape(-1, 3)
    parent = list(range(corner.max() + 1))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for a, b, c in corner:
        parent[find(a)] = find(b)
        parent[find(b)] = find(c)
    piece = np.array([find(a) for a in corner[:, 0]])
    keep = [p for p in np.unique(piece) if np.ptp(tri[piece == p].reshape(-1, 3), axis=0).max() >= SMALLEST]
    return tri[np.isin(piece, keep)]


def category(e):
    if e["cat"] in ("block", "parapet") or (e["cat"] == "facade" and "block" in e["mat"].lower()):
        return "block-white" if "White" in e["mat"] else "block-black"
    if e["cat"] == "column" and e["boq"] in PARAPET_COLUMNS:
        return "parapet"
    return e["cat"]


src, out = sys.argv[1], sys.argv[2]
read = lambda name: json.load(open(os.path.join(src, name), encoding="utf-8"))
building, elements = read("building.json"), read("elements.json")
concrete, block = read("boq.json"), read("boq-block.json")
PARAPET_COLUMNS = {r["no"] for r in concrete if r["en"] == "Parapet columns"}

mesh = {}
for name in ("concrete.glb", "masonry.glb", "openings.glb"):
    mesh.update(triangles(os.path.join(src, name)))
missing = [e["id"] for e in elements if e["id"] not in mesh]
assert not missing and len(mesh) == len(elements), "elements and meshes differ: %s" % missing[:5]

rows = [{"no": r["no"], "floor": SECTION[r["floor"]], "en": NAMES.get(r["en"], r["en"]), "ar": r["ar"], "unit": "m3", "qty": r["qty"], "grade": r["grade"]} for r in concrete]
rows += [{"no": r["no"], "floor": None, "en": r["en"].replace(" AAC", "").replace(" cement", "").replace("50 mm", "5 cm").replace("00 mm", "0 cm"), "ar": re.sub(r"\s*\(.*\)", "", r["ar"]),
          "unit": "m2", "qty": r["area"], "blocks": r["qty"]} for r in block]

records, geometry, drawn = [], {}, {}
for i, e in enumerate(elements):
    tri, cat = mesh[e["id"]], category(e)
    # two copies of one solid in the same place would flicker, so only the first is drawn
    solid = (cat, np.unique(np.round(tri.reshape(-1, 3), 3), axis=0).tobytes())
    if solid in drawn:
        print("same solid drawn once: %s, %s" % (drawn[solid], e["id"]))
        continue
    drawn[solid] = e["id"]
    if cat in ("window", "door"):
        tri = without_small_parts(tri)
    a, b, c = tri[:, 0], tri[:, 1], tri[:, 2]
    p = tri.reshape(-1, 3)
    record = {"id": str(i + 1), "cat": cat, "floor": FLOOR[e["floor"]], "dims": np.round(np.ptp(p, axis=0), 2).tolist(),
              "vol": e["vol"], "mat": (re.search(r"K ?\d+", e["mat"] or "") or [None])[0], "boq": [] if e["boq"] is None else [e["boq"]]}
    if e["vol"] is None and record["boq"]:           # stairs: paces the running total, never shown
        record["share"] = round(abs(float(np.einsum("ij,ij->", a, np.cross(b, c)) / 6)), 3)
    if cat.startswith("block"):
        record["t"] = int(re.search(r"(\d+) mm", e["type"])[1]) / 1000 if "mm" in e["type"] else round(float(np.ptp(p, axis=0)[[0, 2]].min()), 2)
    if cat == "facade":
        record["concrete"] = True
    records.append(record)
    geometry[record["id"]] = np.round(p.ravel(), 4).tolist()

print("%d elements, %s" % (len(records), {c: sum(r["cat"] == c for r in records) for c in sorted({r["cat"] for r in records})}))
check = []
for r in rows:
    mine = [e for e in elements if e["boq"] == r["no"]]
    if not mine:
        print("%-4s %-34s %10.3f   not modelled" % (r["no"], r["en"], r["qty"]))
        continue
    values = [e["vol"] if r["unit"] == "m3" else e["area"] for e in mine]
    total = None if None in values else round(sum(values), 3)
    check.append({"rows": [r["no"]], "boq": r["qty"], "model": total})
    print("%-4s %-34s %10.3f %10s %s" % (r["no"], r["en"], r["qty"], total, "" if total is None else "%+.2f%%" % (100 * (total / r["qty"] - 1))))

heights = {l["id"]: l["z"] for l in building["levels"]}
os.makedirs(out, exist_ok=True)
for name, value in {
    "building.json": {"schema": building["schema"], "id": building["id"], "revit": building["revit"], "clearedForPublic": building["clearedForPublic"],
                      "levels": [{"id": i, "en": en, "ar": ar, "z": heights[l], "base": round(heights[l] - FINISH, 2)} for i, l, en, ar in LEVELS]},
    "elements.json": records, "boq.json": rows, "check.json": check, "geometry.json": geometry,
}.items():
    json.dump(value, open(os.path.join(out, name), "w", encoding="utf-8"), ensure_ascii=False)
