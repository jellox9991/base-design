"""Prepares the walk through a building: daylight, where a person can stand, and the guided route.

Reads the exchange files (elements.json, geometry.json) and writes into the packed model folder
  light.bin   daylight volume, gzip: ambient colour (3 bytes) and main direction (3 bytes) per probe
  nav.bin     floor height for every 10 cm of floor a person can reach from the street, gzip
  walk.json   grid sizes, route and stops

Daylight is ray traced through the real openings: sky, sun and two bounces. Glass lets it through.

Run:  python tools/bake_walk.py <work folder> <packed model folder>        (needs numpy and numba)
"""
import gzip
import heapq
import json
import math
import os
import sys

import numpy as np
from numba import njit, prange

SRC, OUT = sys.argv[1], sys.argv[2]
elements = json.load(open(os.path.join(SRC, "elements.json"), encoding="utf-8"))
geometry = json.load(open(os.path.join(SRC, "geometry.json"), encoding="utf-8"))

CELL = .1
ORIGIN = np.array([-4., -4.6, -21.])
SIZE = (np.array([28.5, 25., 25.]) / CELL).round().astype(int)
ALBEDO = {"block-white": .78, "block-black": .3, "facade": .6, "door": .3, "window": .15}
GROUND = .42
SUN = np.array([math.cos(-2.35), .95, -math.sin(-2.35)])          # same sun as Building.setSun in js/bim.js
SUN /= np.linalg.norm(SUN)
SUN_POWER, SKY_ZENITH, SKY_EDGE = 3.4, np.array([.62, .8, 1.05]), np.array([1.0, 1.02, 1.05])
SUN_TINT = np.array([1., .93, .82])


@njit
def voxelise(tri, grid, origin, h, value):
    for k in range(tri.shape[0]):
        a = tri[k, 0]
        u, v = tri[k, 1] - a, tri[k, 2] - a
        n = int(max(math.sqrt((u * u).sum()), math.sqrt((v * v).sum()), math.sqrt(((v - u) ** 2).sum())) / (h * .4)) + 1
        for i in range(n + 1):
            for j in range(n + 1 - i):
                p = (a + u * i / n + v * j / n - origin) / h
                grid[int(p[0]), int(p[1]), int(p[2])] = value


def is_glass(tri):
    """Panes: faces square to a thin window, away from its two outer planes."""
    axis = int(np.argmin(np.ptp(tri.reshape(-1, 3), axis=0)))
    n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    at, lo, hi = tri[:, 0, axis], tri[:, :, axis].min(), tri[:, :, axis].max()
    if hi - lo > .1:
        return np.zeros(len(tri), bool)
    return (np.abs(n[:, axis]) > .9 * np.linalg.norm(n, axis=1)) & (at > lo + .004) & (at < hi - .004)


solid, body = np.zeros(SIZE, np.uint8), np.zeros(SIZE, np.uint8)     # light, and what stops a person
for e in elements:
    tri = np.array(geometry[e["id"]]).reshape(-1, 3, 3)
    voxelise(tri, body, ORIGIN, CELL, 1)
    if e["cat"] == "window":
        tri = tri[~is_glass(tri)]
    voxelise(tri, solid, ORIGIN, CELL, int(ALBEDO.get(e["cat"], .5) * 255))
street = int(round(-ORIGIN[1] / CELL)) - 1
x = np.arange(SIZE[0]) * CELL + ORIGIN[0] + CELL / 2
z = np.arange(SIZE[2]) * CELL + ORIGIN[2] + CELL / 2
outside = ~((x[:, None] > .35) & (x[:, None] < 22.22) & (z[None] < 0) & (z[None] > -18))
for g, v in ((solid, int(GROUND * 255)), (body, 1)):
    layer = g[:, street, :]
    layer[outside] = v

# ---------- where a person can stand ----------


@njit
def reach(body, start, radius, tall, step):
    nx, ny, nz = body.shape
    seen, queue = np.zeros(body.shape, np.uint8), [start]
    seen[start] = 1
    while queue:
        a, b, c = queue.pop()
        for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            i, k = a + dx, c + dz
            if i < radius or k < radius or i >= nx - radius or k >= nz - radius:
                continue
            for j in range(b + step, b - step - 1, -1):
                if not body[i, j, k] or body[i, j + 1, k]:
                    continue
                free = True
                for p in range(-radius, radius + 1):
                    for q in range(-radius, radius + 1):
                        if p * p + q * q <= radius * radius and body[i + p, j + step + 2:j + tall, k + q].any():
                            free = False
                if free and not seen[i, j, k]:
                    seen[i, j, k] = 1
                    queue.append((i, j, k))
                break
    return seen


def cell(p):
    return tuple(int(v) for v in ((np.array(p) - ORIGIN) / CELL + [0, -.5, 0]).astype(int))


start = (cell((-2, 0, -9))[0], street, cell((-2, 0, -9))[2])
stand = reach(body, start, 1, 19, 2)
stand[:, :street, :] = 0                              # the basement is left out: one of its walls is missing from the model
roomy = reach(body, start, 2, 19, 2)
roomy[:, :street, :] = 0
layers = np.zeros((SIZE[0], SIZE[2], 6), np.uint8)    # up to six floors above each other, as cell heights, 0 = none
count = np.zeros((SIZE[0], SIZE[2]), int)
for i, j, k in np.argwhere(stand):
    if count[i, k] < 6:
        layers[i, k, count[i, k]] = j + 1
        count[i, k] += 1

# ---------- guided route ----------
near_wall = np.zeros(SIZE, np.float32)


def crowding(i, j, k):
    """walking close to a wall costs more"""
    c = 0.
    for r, w in ((3, 1.2), (5, .5), (7, .2)):
        for a, b in ((r, 0), (-r, 0), (0, r), (0, -r), (r * 2 // 3, r * 2 // 3), (-r * 2 // 3, r * 2 // 3), (r * 2 // 3, -r * 2 // 3), (-r * 2 // 3, -r * 2 // 3)):
            if body[min(max(i + a, 0), SIZE[0] - 1), j + 10, min(max(k + b, 0), SIZE[2] - 1)]:
                c += w
    return c


def snap(p):
    pts = np.argwhere(roomy)
    d = ((pts * CELL + ORIGIN + [CELL / 2, CELL, CELL / 2] - p) ** 2 * [1, 4, 1]).sum(1)
    return tuple(int(v) for v in pts[d.argmin()])


def path(a, b):
    best, came, heap = {a: 0.}, {}, [(0., a)]
    while heap:
        _, n = heapq.heappop(heap)
        if n == b:
            out = [n]
            while n in came:
                n = came[n]
                out.append(n)
            return out[::-1]
        for dx in (-1, 0, 1):
            for dz in (-1, 0, 1):
                if not dx and not dz:
                    continue
                for dy in (0, 1, -1, 2, -2):
                    m = (n[0] + dx, n[1] + dy, n[2] + dz)
                    if not (0 <= m[0] < SIZE[0] and 0 <= m[2] < SIZE[2]) or not roomy[m]:
                        continue
                    g = best[n] + math.hypot(dx, dz) * (1 + crowding(*m)) + abs(dy) * .2
                    if g < best.get(m, 1e9):
                        best[m] = g
                        came[m] = n
                        heapq.heappush(heap, (g + math.dist(m, b), m))
                    break
    raise SystemExit("no way from %s to %s" % (a, b))


STOPS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "walk_stops.json"), encoding="utf-8"))
route, marks = [], []
for n, s in enumerate(STOPS):
    here = snap(np.array(s["at"], float))
    if n:
        route += path(last, here)[1:]
    else:
        route = [here]
    marks.append(len(route) - 1)
    last = here
line = np.array(route) * CELL + ORIGIN + [CELL / 2, CELL, CELL / 2]


def smooth(v, width):
    n = np.arange(-width * 3, width * 3 + 1)
    w = np.exp(-n ** 2 / (2. * width ** 2))
    w /= w.sum()
    return np.convolve(np.pad(v, width * 3, mode="edge"), w, "valid")


easy = np.stack([smooth(line[:, 0], 4), smooth(line[:, 1], 5), smooth(line[:, 2], 4)], 1)
hits = sum(body[tuple(((p + [0, h, 0] - ORIGIN) / CELL).astype(int))] for p in easy for h in (.6, 1.2, 1.65))
length = np.r_[0, np.cumsum(np.linalg.norm(np.diff(easy, axis=0), axis=1))]
even = np.linspace(0, length[-1], int(length[-1] / .25) + 1)
points = np.stack([np.interp(even, length, easy[:, i]) for i in range(3)], 1)
print("reachable floor %.0f m2, route %.0f m, body hits %d" % (stand.sum() * CELL ** 2, length[-1], hits))

# ---------- daylight ----------
STEP = .3
LOW = np.array([-.6, -.3, -18.6])
PROBES = (np.array([23.4, 19.8, 19.2]) / STEP).round().astype(int) + 1


def directions(n):
    i = np.arange(n) + .5
    y, a = 1 - 2 * i / n, math.pi * (1 + 5 ** .5) * i
    r = np.sqrt(1 - y * y)
    return np.stack([r * np.cos(a), y, r * np.sin(a)], 1)


@njit
def cast(solid, p, d, origin, h):
    """first solid cell along a ray: distance and the axis it was entered by, or -1"""
    q = (p - origin) / h
    c = np.floor(q).astype(np.int64)
    s = np.where(d > 0, 1, -1)
    inv = np.where(np.abs(d) > 1e-9, 1 / np.where(np.abs(d) > 1e-9, d, 1.), 1e9)
    t = np.empty(3)
    for a in range(3):
        t[a] = ((c[a] + (1 if s[a] > 0 else 0)) - q[a]) * inv[a] if abs(d[a]) > 1e-9 else 1e9
    while True:
        a = 0 if t[0] < t[1] and t[0] < t[2] else (1 if t[1] < t[2] else 2)
        far = t[a]
        c[a] += s[a]
        t[a] += abs(inv[a])
        if c[a] < 0 or c[a] >= solid.shape[a]:
            return -1., -1, 0
        if solid[c[0], c[1], c[2]]:
            return far * h, a, int(solid[c[0], c[1], c[2]])


@njit
def lookup(vol, p, low, step):
    q = (p - low) / step
    out = np.zeros(6)
    i = np.floor(q).astype(np.int64)
    f = q - i
    for a in range(2):
        for b in range(2):
            for c in range(2):
                w = (f[0] if a else 1 - f[0]) * (f[1] if b else 1 - f[1]) * (f[2] if c else 1 - f[2])
                x, y, z = min(max(i[0] + a, 0), vol.shape[0] - 1), min(max(i[1] + b, 0), vol.shape[1] - 1), min(max(i[2] + c, 0), vol.shape[2] - 1)
                out += w * vol[x, y, z]
    return out


@njit(parallel=True)
def trace(solid, before, dirs, probes, low, step, origin, h, sun, sun_power, sun_tint, zenith, edge, ground):
    out = np.zeros((probes[0], probes[1], probes[2], 6))
    bad = np.zeros((probes[0], probes[1], probes[2]), np.uint8)
    for x in prange(probes[0]):
        for y in range(probes[1]):
            for z in range(probes[2]):
                p = low + np.array([x, y, z]) * step + .013
                c = ((p - origin) / h).astype(np.int64)
                if solid[c[0], c[1], c[2]]:
                    bad[x, y, z] = 1
                    continue
                total = np.zeros(6)
                for k in range(dirs.shape[0]):
                    d = dirs[k]
                    far, axis, albedo = cast(solid, p, d, origin, h)
                    if far < 0:
                        if d[1] > 0:
                            light = edge + (zenith - edge) * math.sqrt(d[1])
                        else:
                            light = ground * (sun_power * sun[1] * sun_tint + .9)
                    else:
                        n = np.zeros(3)
                        n[axis] = -1. if d[axis] > 0 else 1.
                        at = p + d * far + n * h * .6
                        facing = (n * sun).sum()
                        got = lookup(before, at + n * step * .6, low, step)
                        around = np.maximum(got[:3] * 1., 0) * max(0., 1 + 2 * (got[3:] * n).sum())
                        if facing > 0:
                            blocked, _, _ = cast(solid, at, sun, origin, h)
                            if blocked < 0:
                                around = around + sun_power * facing * sun_tint
                        light = around * albedo / 255.
                    total[:3] += light
                    total[3:] += light.mean() * d
                total /= dirs.shape[0]
                total[3:] /= max(total[:3].mean(), 1e-6)
                out[x, y, z] = total
    return out, bad


volume = np.zeros((*PROBES, 6))
for bounce, rays in enumerate((96, 160, 900)):
    volume, bad = trace(solid, volume, directions(rays), PROBES, LOW, STEP, ORIGIN, CELL, SUN, SUN_POWER, SUN_TINT, SKY_ZENITH, SKY_EDGE, GROUND)
    # probes inside walls take the average of their free neighbours
    for _ in range(3):
        known = np.pad((bad == 0).astype(float), 1)
        value = np.pad(volume, [(1, 1)] * 3 + [(0, 0)]) * known[..., None]
        near, weight = np.zeros_like(volume), np.zeros(bad.shape)
        for a in range(3):
            for s in (-1, 1):
                near += np.roll(value, s, a)[1:-1, 1:-1, 1:-1]
                weight += np.roll(known, s, a)[1:-1, 1:-1, 1:-1]
        fill = (bad == 1) & (weight > 0)
        volume[fill] = near[fill] / weight[fill][:, None]
        bad[fill] = 0
    print("daylight pass %d, mean %.3f" % (bounce + 1, volume[..., :3].mean()))



@njit(parallel=True)
def settle(volume, solid, low, step, origin, h):
    """averages each probe with the neighbours it can see, which takes out the ray noise"""
    out = np.zeros(volume.shape)
    nx, ny, nz = volume.shape[:3]
    for x in prange(nx):
        for y in range(ny):
            for z in range(nz):
                total, weight = volume[x, y, z] * 1., 1.
                for a in range(-1, 2):
                    for b in range(-1, 2):
                        for c in range(-1, 2):
                            i, j, k = x + a, y + b, z + c
                            far = abs(a) + abs(b) + abs(c)
                            if far == 0 or i < 0 or j < 0 or k < 0 or i >= nx or j >= ny or k >= nz:
                                continue
                            clear = True
                            for s in range(1, 8):
                                p = low + (np.array([x, y, z]) + np.array([a, b, c]) * (s / 8.)) * step + .013
                                q = ((p - origin) / h).astype(np.int64)
                                if solid[q[0], q[1], q[2]]:
                                    clear = False
                                    break
                            if clear:
                                w = .5 ** far
                                total += volume[i, j, k] * w
                                weight += w
                out[x, y, z] = total / weight
    return out


volume = settle(settle(volume, solid, LOW, STEP, ORIGIN, CELL), solid, LOW, STEP, ORIGIN, CELL)
TOP = 4.
packed = np.empty(volume.shape, np.uint8)
packed[..., :3] = np.round(np.sqrt(np.clip(volume[..., :3] / TOP, 0, 1)) * 255)
packed[..., 3:] = np.round(np.clip(volume[..., 3:], -1, 1) * 127 + 128)
packed[..., 3:] = packed[..., 3:] // 4 * 4                 # the direction needs less detail, and packs smaller

os.makedirs(OUT, exist_ok=True)
# texture order: x fastest, then y, then z; one channel after another packs best
light = gzip.compress(packed.transpose(3, 2, 1, 0).tobytes(), 9, mtime=0)
nav = gzip.compress(layers.transpose(2, 1, 0).tobytes(), 9, mtime=0)
open(os.path.join(OUT, "light.bin"), "wb").write(light)
open(os.path.join(OUT, "nav.bin"), "wb").write(nav)
json.dump({
    "light": {"size": PROBES.tolist(), "low": LOW.tolist(), "step": STEP, "top": TOP},
    "nav": {"size": [int(SIZE[0]), int(SIZE[2]), 6], "origin": ORIGIN.tolist(), "cell": CELL},
    "route": np.round(points, 2).tolist(),
    "stops": [{"id": s["id"], "en": s["en"], "ar": s["ar"], "look": s.get("look"),
               "at": round(float(length[m] / length[-1]), 4)} for s, m in zip(STOPS, marks)],
}, open(os.path.join(OUT, "walk.json"), "w", encoding="utf-8"), ensure_ascii=False)
print("light %d KB, nav %d KB" % (len(light) / 1024, len(nav) / 1024))
