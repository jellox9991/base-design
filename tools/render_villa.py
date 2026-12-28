"""Renders the large villa pictures of the site from a building in the exchange format
(the folder split_villa_model.py or import_revit_export.py writes).

The building holds only modelled elements. The street, planting, sky and surface colours are illustrative and made here.

Run:  python tools/render_villa.py <folder> hero hero-phone
Out:  assets/img/villa/<view>.webp   (or OUT=<dir>)"""
import json, math, os, random, sys, tempfile

import bpy
from mathutils import Vector
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC, VIEWS = sys.argv[1], sys.argv[2:]
OUT = os.environ.get("OUT", os.path.join(HERE, "..", "assets", "img", "villa"))
SCALE = float(os.environ.get("SCALE", 1))
# eye, target (x, up, z as in the model), lens angle, size, samples, exposure
VIEW = {
    "hero":       ((-27, 1.7, 17.5), (9.2, 6.9, -9), 62, (2400, 1350), 110, .1),
    "hall":       ((8.6, 2.65, -7.2), (.6, 2.75, -13.2), 82, (2000, 1125), 120, 2.0),
    "hero-phone": ((-27, 2.1, 17.5), (10.4, -3.0, -9), 44, (1000, 1700), 100, .1),
}
SKY, SUNLIGHT = .075, 6.6         # strength of sky and sun
BEDS = [(-5.0, -4.0, 1.0, 7.4), (-5.0, -4.0, 9.6, 17.0), (2.5, 9.5, -5.4, -4.4), (12.0, 21.0, -5.4, -4.4)]
PALMS = [(-4.5, 18.6, 7.4), (-4.5, 25.0, 6.2), (-4.5, 33.0, 7.0), (22.5, -4.9, 6.4), (29.0, -4.9, 7.4), (37.0, -4.9, 6.2), (47.0, -4.9, 7.0)]
FAR_TREES = [(-6 + k * 9.5, 62 + 9 * math.sin(k * 2.1), 3.2 + math.sin(k * 1.7), 5.6 + 1.5 * math.cos(k * 2.9)) for k in range(-3, 9)] + [(78 + 8 * math.sin(k * 1.3), -44 + k * 11, 3.4 + math.sin(k * 2.3), 6 + 1.4 * math.cos(k * 1.9)) for k in range(12)]
COLOUR = {"block-white": (.80, .785, .75), "block-black": (.105, .107, .115), "facade": (.70, .66, .58), "door": (.20, .10, .05), "window": (.025, .027, .03)}


def material(name, colour, block=None, rough=.85):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t, link = m.node_tree.nodes, m.node_tree.links
    s = t["Principled BSDF"]
    s.inputs["Base Color"].default_value, s.inputs["Roughness"].default_value = (*colour, 1), rough
    if name in ("window", "door"):
        return m
    where, noise = t.new("ShaderNodeNewGeometry"), t.new("ShaderNodeTexNoise")
    link.new(where.outputs["Position"], noise.inputs["Vector"])
    noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value = 1.4, 8
    shade = t.new("ShaderNodeMix")
    shade.data_type = "RGBA"
    lo, hi = [c * .78 for c in colour], [min(1, c * 1.14) for c in colour]
    shade.inputs["A"].default_value, shade.inputs["B"].default_value = (*lo, 1), (*hi, 1)
    link.new(noise.outputs[0], shade.inputs["Factor"])
    colour_out = shade.outputs["Result"]
    if block:
        p, n, uv = t.new("ShaderNodeSeparateXYZ"), t.new("ShaderNodeSeparateXYZ"), t.new("ShaderNodeCombineXYZ")
        link.new(where.outputs["Position"], p.inputs[0]), link.new(where.outputs["True Normal"], n.inputs[0])
        side, over, pick = t.new("ShaderNodeMath"), t.new("ShaderNodeMath"), t.new("ShaderNodeMix")
        side.operation, over.operation, over.inputs[1].default_value = "ABSOLUTE", "GREATER_THAN", .5
        link.new(n.outputs[0], side.inputs[0]), link.new(side.outputs[0], over.inputs[0]), link.new(over.outputs[0], pick.inputs["Factor"])
        link.new(p.outputs[0], pick.inputs["A"]), link.new(p.outputs[1], pick.inputs["B"])
        link.new(p.outputs[0] if name == "paving" else pick.outputs["Result"], uv.inputs[0]), link.new(p.outputs[1 if name == "paving" else 2], uv.inputs[1])
        brick = t.new("ShaderNodeTexBrick")
        brick.offset, brick.inputs["Scale"].default_value = .5, 1
        brick.inputs["Brick Width"].default_value, brick.inputs["Row Height"].default_value = block
        brick.inputs["Mortar Size"].default_value, brick.inputs["Mortar Smooth"].default_value = .005, .3
        joint = [c * .62 for c in colour] if colour[0] > .4 else (.30, .295, .285)
        brick.inputs["Mortar"].default_value = (*joint, 1)
        link.new(uv.outputs[0], brick.inputs["Vector"])
        for k, tone in (("Color1", .90), ("Color2", 1.06)):          # no two blocks are quite the same
            tint = t.new("ShaderNodeMix")
            tint.data_type, tint.blend_type, tint.inputs["Factor"].default_value = "RGBA", "MULTIPLY", 1
            tint.inputs["B"].default_value = (tone, tone, tone, 1)
            link.new(colour_out, tint.inputs["A"]), link.new(tint.outputs["Result"], brick.inputs[k])
        colour_out = brick.outputs["Color"]
        bump = t.new("ShaderNodeBump")
        bump.invert, bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = True, .5, .004
        link.new(brick.outputs["Factor" if "Factor" in brick.outputs else "Fac"], bump.inputs["Height"]), link.new(bump.outputs[0], s.inputs["Normal"])
    link.new(colour_out, s.inputs["Base Color"])
    return m


def glass():
    """thin panes: a clear pass and a mirror share, so light still enters the rooms"""
    m = bpy.data.materials.new("glass")
    m.use_nodes = True
    t, link = m.node_tree.nodes, m.node_tree.links
    clear, mirror, mix, fresnel = t.new("ShaderNodeBsdfTransparent"), t.new("ShaderNodeBsdfGlossy"), t.new("ShaderNodeMixShader"), t.new("ShaderNodeFresnel")
    clear.inputs[0].default_value, mirror.inputs["Roughness"].default_value, fresnel.inputs[0].default_value = (.82, .87, .88, 1), .01, 1.7
    link.new(fresnel.outputs[0], mix.inputs[0]), link.new(clear.outputs[0], mix.inputs[1]), link.new(mirror.outputs[0], mix.inputs[2])
    link.new(mix.outputs[0], t["Material Output"].inputs[0])
    return m


def panes(tri):
    size = [max(p[a] for t in tri for p in t) - min(p[a] for t in tri for p in t) for a in range(3)]
    axis = size.index(min(size))
    if size[axis] > .1:
        return [False] * len(tri)
    lo, hi = min(p[axis] for t in tri for p in t), max(p[axis] for t in tri for p in t)
    return [all(abs(p[axis] - t[0][axis]) < 1e-4 and lo + .004 < p[axis] < hi - .004 for p in t) for t in tri]


bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.render.engine, s.cycles.device = "CYCLES", "CPU"
s.cycles.use_denoising, s.cycles.max_bounces, s.cycles.diffuse_bounces, s.cycles.transparent_max_bounces = True, 9, 7, 16
s.view_settings.view_transform, s.view_settings.look = "AgX", "AgX - High Contrast"

mats = {k: material(k, c, {"block-white": (.6, .2), "block-black": (.4, .2)}.get(k), .45 if k == "window" else .85) for k, c in COLOUR.items()}
mats["concrete"], mats["glass"], mats["ground"] = material("concrete", (.42, .405, .38)), glass(), material("ground", (.40, .34, .27), rough=1)
groups = {}
geometry = json.load(open(os.path.join(SRC, "geometry.json"), encoding="utf-8"))
for i, e in enumerate(json.load(open(os.path.join(SRC, "elements.json"), encoding="utf-8"))):
    g = geometry[e["id"]]
    # faces that share a plane fight over it: each element shrinks by its own few millimetres, blocks a little more than concrete
    slip = (.004 if e["cat"].startswith("block") else .0005) + (i * .618034 % 1) * .003
    mid = [(max(g[a::3]) + min(g[a::3])) / 2 for a in range(3)]
    g = [v + (slip if v < mid[k % 3] else -slip) for k, v in enumerate(g)]
    tri = [[(g[i + k], -g[i + k + 2], g[i + k + 1]) for k in (0, 3, 6)] for i in range(0, len(g), 9)]
    flat = panes(tri) if e["cat"] == "window" else [False] * len(tri)
    name = "concrete" if e.get("concrete") or e["cat"] not in COLOUR else e["cat"]
    for t, pane in zip(tri, flat):
        verts, faces = groups.setdefault("glass" if pane else name, ([], []))
        faces.append((len(verts), len(verts) + 1, len(verts) + 2))
        verts += t
FAR = 3000


def box(name, x0, x1, y0, y1, z0, z1):
    v, f = groups.setdefault(name, ([], []))
    n = len(v)
    v += [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
    f += [tuple(n + k for k in q) for q in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))]


# street corner in front of the villa: road, kerb, paving and planted strips
PLOT = (-2.2, 24.5, -2.6, 20.5)
mats["road"], mats["paving"] = material("road", (.085, .085, .088), rough=.8), material("paving", (.41, .375, .33), (1.2, .6), .75)
mats["kerb"], mats["line"], mats["soil"] = material("kerb", (.52, .51, .48)), material("line", (.75, .74, .70)), material("soil", (.12, .085, .055), rough=1)
groups["ground"] = ([(x, y, -.17) for x, y in ((-FAR, -FAR), (FAR, -FAR), (FAR, FAR), (-FAR, FAR))], [(0, 1, 2, 3)])
WALK, ROAD = 3.4, 11
x0, x1, y0, y1 = PLOT
box("paving", -400, x0 - WALK - ROAD, y0 - WALK, 400, -.2, -.02), box("kerb", x0 - WALK - ROAD, x0 - WALK - ROAD + .16, y0 - WALK, 400, -.2, 0), box("paving", -400, x0 - WALK - ROAD, -400, y0 - WALK - ROAD, -.2, -.02)
box("kerb", x0 - WALK - ROAD, x0 - WALK - ROAD + .16, -400, y0 - WALK - ROAD, -.2, 0), box("kerb", -400, x0 - WALK - ROAD + .16, y0 - WALK - ROAD, y0 - WALK - ROAD + .16, -.2, 0)
box("road", -400, x0 - WALK - ROAD, y0 - WALK - ROAD, y0 - WALK, -.2, -.15), box("kerb", -400, x0 - WALK - ROAD, y0 - WALK - .16, y0 - WALK, -.2, 0)
box("road", x0 - WALK - ROAD, x0 - WALK, -400, 400, -.2, -.15), box("road", x0 - WALK, 400, y0 - WALK - ROAD, y0 - WALK, -.2, -.15)
for a, b, c, d in ((x0 - WALK, 0.0, y0 - WALK, 400), (0.0, 400, y0 - WALK, 0.0)):
    box("paving", a, b, c, d, -.2, -.02)
for a, b, c, d in ((x0 - WALK - .16, x0 - WALK, y0 - WALK - .16, 400), (x0 - WALK, 400, y0 - WALK - .16, y0 - WALK)):
    box("kerb", a, b, c, d, -.2, .0)
for k in range(-30, 40):
    if not -4 < k * 5 + 12 < 0:
        box("line", x0 - WALK - ROAD / 2 - .06, x0 - WALK - ROAD / 2 + .06, k * 5, k * 5 + 2.2, -.16, -.146)
    if k > 0:
        box("line", k * 5, k * 5 + 2.2, y0 - WALK - ROAD / 2 - .06, y0 - WALK - ROAD / 2 + .06, -.16, -.146)

# ----- planting: date palms and low shrubs, grown from a few rules
rnd = random.Random(7)


def leaf_material(name, colour):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t, link = m.node_tree.nodes, m.node_tree.links
    who, ramp, mix, thin = t.new("ShaderNodeNewGeometry"), t.new("ShaderNodeValToRGB"), t.new("ShaderNodeMixShader"), t.new("ShaderNodeBsdfTranslucent")
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (*[c * .6 for c in colour], 1), (*[c * 1.5 for c in colour], 1)
    link.new(who.outputs["Random Per Island"], ramp.inputs[0]), link.new(ramp.outputs[0], t["Principled BSDF"].inputs["Base Color"]), link.new(ramp.outputs[0], thin.inputs[0])
    t["Principled BSDF"].inputs["Roughness"].default_value, mix.inputs[0].default_value = .5, .3
    link.new(t["Principled BSDF"].outputs[0], mix.inputs[1]), link.new(thin.outputs[0], mix.inputs[2]), link.new(mix.outputs[0], t["Material Output"].inputs[0])
    return m


mats["frond"], mats["leaf"], mats["trunk"] = leaf_material("frond", (.10, .145, .055)), leaf_material("leaf", (.085, .125, .045)), material("trunk", (.20, .145, .10), rough=1)


def palm(x, y, height, base=-.02):
    v, f = groups.setdefault("trunk", ([], []))
    lean, rings, sides = (rnd.uniform(-.25, .25), rnd.uniform(-.25, .25)), int(height * 7), 12
    for k in range(rings):                                        # each ring flares out: the cut leaf bases
        n, h = len(v), k / rings
        for z, rad in ((h * height, .17), ((h + 1 / rings) * height, .235)):
            wide = rad * (1.25 - .3 * h)
            v += [(x + lean[0] * h * h + wide * math.cos(q * math.tau / sides + k * .26) * rnd.uniform(.93, 1.07), y + lean[1] * h * h + wide * math.sin(q * math.tau / sides + k * .26) * rnd.uniform(.93, 1.07), base + z) for q in range(sides)]
        f += [(n + q, n + (q + 1) % sides, n + sides + (q + 1) % sides, n + sides + q) for q in range(sides)]
        f.append(tuple(n + sides + q for q in range(sides)))
    top = Vector((x + lean[0], y + lean[1], base + height))
    v, f = groups.setdefault("frond", ([], []))
    count = 74
    for k in range(count):
        way, rise = k * 2.39996 + rnd.uniform(-.2, .2), 1.35 - 1.75 * k / count + rnd.uniform(-.1, .1)
        flat, length = Vector((math.cos(way), math.sin(way), 0)), rnd.uniform(2.3, 3.0)
        at, slope, steps = top.copy(), rise, 34
        across = Vector((-flat.y, flat.x, 0))
        for j in range(steps):
            u = j / steps
            along = flat * math.cos(slope) + Vector((0, 0, math.sin(slope)))
            up, nxt = across.cross(along) * -1, at + along * (length / steps)
            n = len(v)
            v += [at + across * .018, nxt + across * .014, nxt - across * .014, at - across * .018]
            f.append((n, n + 1, n + 2, n + 3))
            if u > .14:
                size = .52 * math.sin(math.pi * min(1, .16 + .86 * u)) ** .6 + .05
                for side in (-1, 1):
                    tip = at + across * side * size * .72 + along * size * .62 + up * size * rnd.uniform(.12, .34) - Vector((0, 0, size * .14))
                    n = len(v)
                    v += [at - along * .03, at + along * .036, tip]
                    f.append((n, n + 1, n + 2))
            at, slope = nxt, slope - (.022 + .052 * u)


def shrub(x, y, r, tall, base, leaf=1):
    v, f = groups.setdefault("leaf", ([], []))
    for _ in range(int(2600 * r * tall / leaf ** 1.6)):
        a, q, d = rnd.uniform(0, math.tau), rnd.uniform(0, 1), rnd.uniform(.72, 1.05)
        ring = math.sqrt(1 - (q * .98) ** 2)
        c = Vector((x + r * d * ring * math.cos(a), y + r * d * ring * math.sin(a), base + tall * d * q))
        u = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(.5, 1))).normalized()
        w_ = u.cross(Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1)))).normalized()
        n, g = len(v), rnd.uniform(.035, .06) * leaf
        v += [c - u * g, c + w_ * g * .5, c + u * g, c - w_ * g * .5]
        f.append((n, n + 1, n + 2, n + 3))


def bed(a, b, c, d):
    box("kerb", a, b, c, d, -.02, .10), box("soil", a + .1, b - .1, c + .1, d - .1, .0, .115)
    n = max(3, int(max(b - a, d - c) / .42))
    for k in range(n):
        u = (k + .5) / n
        x, y = (a + (b - a) * u, (c + d) / 2) if b - a > d - c else ((a + b) / 2, c + (d - c) * u)
        shrub(x + rnd.uniform(-.06, .06), y + rnd.uniform(-.06, .06), rnd.uniform(.24, .34), rnd.uniform(.36, .58), .11)


for spot in json.loads(os.environ.get("BEDS", "null")) or BEDS:
    bed(*spot)
for x, y, h in json.loads(os.environ.get("PALMS", "null")) or PALMS:
    palm(x, y, h, .1)
for x, y, wide, tall in FAR_TREES:
    box("trunk", x - .15, x + .15, y - .15, y + .15, -.2, tall * .5), shrub(x, y, wide * .6, tall * .55, tall * .42, 2.6)
    for k in range(7):                                            # a crown of uneven clumps
        a, d = k * .9 + rnd.uniform(-.3, .3), wide * rnd.uniform(.45, .8)
        shrub(x + d * math.cos(a), y + d * math.sin(a), wide * rnd.uniform(.3, .5), tall * rnd.uniform(.2, .34), tall * rnd.uniform(.3, .62), 2.6)
for name, (verts, faces) in groups.items():
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(mats[name])
    s.collection.objects.link(bpy.data.objects.new(name, mesh))

w = s.world = bpy.data.worlds.new("sky")
w.use_nodes = True
t, link = w.node_tree.nodes, w.node_tree.links
SUN = Vector((.95, -.34, -.46))
way, sky, noise, ramp = t.new("ShaderNodeTexCoord"), t.new("ShaderNodeTexSky"), t.new("ShaderNodeTexNoise"), t.new("ShaderNodeValToRGB")
kinds = [k.identifier for k in sky.bl_rna.properties["sky_type"].enum_items]
sky.sky_type = next(k for k in ("MULTIPLE_SCATTERING", "NISHITA") if k in kinds)
sky.sun_disc, sky.sun_elevation, sky.sun_rotation = False, math.asin(-SUN.z / SUN.length), math.atan2(-SUN.x, -SUN.y)
stretch, cloud = t.new("ShaderNodeMapping"), t.new("ShaderNodeMix")
stretch.inputs["Scale"].default_value = (1.1, 1.6, 6.5)
link.new(way.outputs["Generated"], stretch.inputs[0]), link.new(stretch.outputs[0], noise.inputs["Vector"])
noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value, noise.inputs["Roughness"].default_value, noise.inputs["Distortion"].default_value = 1.5, 9, .58, .5
link.new(noise.outputs[0], ramp.inputs[0])
ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = .47, .80
ramp.color_ramp.elements[1].color = (.62, .62, .62, 1)
cloud.data_type, cloud.inputs["B"].default_value = "RGBA", (7.5, 7.1, 6.7, 1)
link.new(ramp.outputs[0], cloud.inputs["Factor"]), link.new(sky.outputs[0], cloud.inputs["A"])
link.new(cloud.outputs["Result"], t["Background"].inputs[0])
t["Background"].inputs[1].default_value = SKY
sun = bpy.data.lights.new("sun", "SUN")
sun.energy, sun.angle, sun.color = SUNLIGHT, math.radians(.6), (1, .79, .56)
lamp = bpy.data.objects.new("sun", sun)
s.collection.objects.link(lamp)
lamp.rotation_euler = SUN.to_track_quat("-Z", "Y").to_euler()

os.makedirs(OUT, exist_ok=True)
for view in VIEWS:
    eye, look, angle, (width, height), samples, exposure = VIEW[view]
    s.render.resolution_x, s.render.resolution_y, s.cycles.samples = int(width * SCALE), int(height * SCALE), max(16, int(samples * SCALE))
    s.view_settings.exposure = exposure
    cam = bpy.data.cameras.new(view)
    cam.sensor_fit, cam.angle, cam.clip_end = "HORIZONTAL", math.radians(angle), 6000
    o = bpy.data.objects.new(view, cam)
    s.collection.objects.link(o)
    a, b = Vector((eye[0], -eye[2], eye[1])), Vector((look[0], -look[2], look[1]))
    # upright lines stay upright: aim level and shift the lens
    level = Vector((b.x, b.y, a.z))
    o.location, o.rotation_euler = a, (level - a).to_track_quat("-Z", "Y").to_euler()
    cam.shift_y = (b.z - a.z) / (level - a).length / (2 * math.tan(cam.angle / 2))
    s.camera = o
    with tempfile.TemporaryDirectory() as tmp:
        s.render.filepath = os.path.join(tmp, "x.png")
        bpy.ops.render.render(write_still=True)
        Image.open(s.render.filepath).convert("RGB").save(os.path.join(OUT, view + ".webp"), quality=84, method=6)
    print("rendered", view, flush=True)
