"""Renders the large villa pictures of the site from a building in the exchange format
(the folder split_villa_model.py or import_revit_export.py writes).

Only modelled elements are shown. The ground, the sky and the surface colours are made here.

Run:  python tools/render_villa.py <folder> hero hero-phone hall ...
Out:  assets/img/villa/<view>.webp   (or OUT=<dir>)"""
import json, math, os, sys, tempfile

import bpy
from mathutils import Vector
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC, VIEWS = sys.argv[1], sys.argv[2:]
OUT = os.environ.get("OUT", os.path.join(HERE, "..", "assets", "img", "villa"))
SCALE = float(os.environ.get("SCALE", 1))
# eye, target (x, up, z as in the model), lens angle, size, samples, exposure
VIEW = {
    "hero":       ((-27, 2.1, 17.5), (9.2, 6.9, -9), 62, (2400, 1350), 110, -.15),
    "hero-phone": ((-27, 2.1, 17.5), (10.4, 1.2, -9), 44, (1000, 1700), 100, -.15),
    "hall":       ((9.2, 2.62, -7.0), (2, 2.75, -11.2), 74, (1800, 1200), 200, 2.1),
    "stair":      ((13.6, 2.62, -8.2), (15.2, 3.1, -14.5), 74, (1800, 1200), 200, 2.6),
}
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
        link.new(pick.outputs["Result"], uv.inputs[0]), link.new(p.outputs[2], uv.inputs[1])
        brick = t.new("ShaderNodeTexBrick")
        brick.offset, brick.inputs["Scale"].default_value = .5, 1
        brick.inputs["Brick Width"].default_value, brick.inputs["Row Height"].default_value = block
        brick.inputs["Mortar Size"].default_value, brick.inputs["Mortar Smooth"].default_value = .005, .3
        joint = [c * .62 for c in colour] if colour[0] > .4 else (.30, .295, .285)
        brick.inputs["Mortar"].default_value = (*joint, 1)
        link.new(uv.outputs[0], brick.inputs["Vector"])
        for k in ("Color1", "Color2"):
            link.new(colour_out, brick.inputs[k])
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
groups["ground"] = ([(x, y, -.02) for x, y in ((-FAR, -FAR), (FAR, -FAR), (FAR, 0), (-FAR, 0), (-FAR, 18), (FAR, 18), (FAR, FAR), (-FAR, FAR), (.02, 0), (.02, 18), (22.2, 0), (22.2, 18))],
                    [(0, 1, 2, 10, 8, 3), (4, 9, 11, 5, 6, 7), (3, 8, 9, 4), (10, 2, 5, 11)])
for name, (verts, faces) in groups.items():
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(mats[name])
    s.collection.objects.link(bpy.data.objects.new(name, mesh))

w = s.world = bpy.data.worlds.new("sky")
w.use_nodes = True
t, link = w.node_tree.nodes, w.node_tree.links
way, split, ramp = t.new("ShaderNodeTexCoord"), t.new("ShaderNodeSeparateXYZ"), t.new("ShaderNodeValToRGB")
link.new(way.outputs["Generated"], split.inputs[0]), link.new(split.outputs[2], ramp.inputs[0]), link.new(ramp.outputs[0], t["Background"].inputs[0])
e = ramp.color_ramp.elements
e[0].position, e[0].color, e[1].position, e[1].color = 0, (.80, .63, .50, 1), .62, (.055, .115, .24, 1)
mid = e.new(.17)
mid.color = (.36, .43, .53, 1)
sun = bpy.data.lights.new("sun", "SUN")
sun.energy, sun.angle, sun.color = 5.2, math.radians(.7), (1, .80, .58)
lamp = bpy.data.objects.new("sun", sun)
s.collection.objects.link(lamp)
lamp.rotation_euler = Vector((.95, -.12, -.52)).to_track_quat("-Z", "Y").to_euler()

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
