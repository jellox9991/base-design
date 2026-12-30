"""Pack the model of the older villa page (boq/villa/) for download: model.json -> model.bin

    python tools/pack_villa_page.py           write boq/villa/model.bin
    python tools/pack_villa_page.py --check   fail unless model.bin unpacks to exactly the corners in model.json

model.json stays the source (tools/split_villa_model.py reads it too). The packed file holds the same whole numbers in the
same order: repeated corners are stored once, differences instead of values, high and low bytes apart, then gzip.
Nothing is rounded.  Layout: uint32 header length, header (JSON), then per layer x, y, z and the corner order.
"""
import array
import base64
import gzip
import json
import os
import struct
import sys

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "boq", "villa")


def split(values):
    last, lo, hi = 0, bytearray(), bytearray()
    for v in values:
        d = (v - last) & 0xFFFF
        last = v
        lo.append(d & 255)
        hi.append(d >> 8)
    return bytes(lo + hi)


def join(data):
    n, last, out = len(data) // 2, 0, array.array("H")
    for i in range(n):
        last = (last + data[i] + (data[n + i] << 8)) & 0xFFFF
        out.append(last)
    return out


def corners(model):
    return {k: array.array("H", base64.b64decode(v)) for k, v in model["layers"].items()}


def pack(model):
    head, body = {"min": model["min"], "max": model["max"], "layers": []}, b""
    for name, flat in corners(model).items():
        points, order = {}, []
        for i in range(0, len(flat), 3):
            order.append(points.setdefault(tuple(flat[i:i + 3]), len(points)))
        assert len(points) < 65536 and len(flat) % 3 == 0, name
        body += b"".join(split([p[k] for p in points]) for k in range(3)) + split(order)
        head["layers"].append([name, len(points), len(order)])
    text = json.dumps(head, separators=(",", ":")).encode()
    return gzip.compress(struct.pack("<I", len(text)) + text + body, 9, mtime=0)


def unpack(data):
    data = gzip.decompress(data)
    n = struct.unpack_from("<I", data)[0]
    head, at, out = json.loads(data[4:4 + n]), 4 + n, {}
    for name, points, order in head["layers"]:
        axes = [join(data[at + k * points * 2:at + (k + 1) * points * 2]) for k in range(3)]
        at += points * 6
        out[name] = array.array("H", (axis[i] for i in join(data[at:at + order * 2]) for axis in axes))
        at += order * 2
    return head, out


if __name__ == "__main__":
    with open(os.path.join(HERE, "model.json"), encoding="utf-8") as fh:
        model = json.load(fh)
    path = os.path.join(HERE, "model.bin")
    if "--check" not in sys.argv:
        with open(path, "wb") as fh:
            fh.write(pack(model))
    with open(path, "rb") as fh:
        head, got = unpack(fh.read())
    same = got == corners(model) and head["min"] == model["min"] and head["max"] == model["max"]
    print("model.bin", os.path.getsize(path), "bytes,", "same corners as model.json" if same else "DIFFERENT from model.json")
    sys.exit(not same)
