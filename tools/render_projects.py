"""Renders the project pictures of the homepage grid from boq/models/<no>.js.

Every slab, column, beam, footing and wall is the element exported from the project's Revit model.
Nothing is added to a building; only the ground and the sky are made here.

Run:  pip install bpy pillow
      python tools/render_projects.py                 (all projects)
      python tools/render_projects.py 012 021         (some)
Out:  assets/img/work/<no>.webp, 4:3, and 2:3 for towers (they take two rows of the grid)."""
import json, math, os, sys, tempfile

import bpy
from mathutils import Vector
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS, OUT = os.path.join(HERE, "..", "boq", "models"), os.path.join(HERE, "..", "assets", "img", "work")
TALL = {"005", "011", "019", "021"}
AZIMUTH = {"009": -62, "016": -58, "021": -40}         # long buildings are seen closer to their long side
SAMPLES = int(os.environ.get("SAMPLES", 96))


def prism(mesh, pts, z0, z1):
    verts, faces = mesh
    n, base = len(pts), len(verts)
    verts += [(x, y, z0) for x, y in pts] + [(x, y, z1) for x, y in pts]
    faces.append([base + i for i in reversed(range(n))])
    faces.append([base + n + i for i in range(n)])
    faces += [[base + i, base + (i + 1) % n, base + n + (i + 1) % n, base + n + i] for i in range(n)]


def concrete():
    m = bpy.data.materials.new("concrete")
    m.use_nodes = True
    t, link = m.node_tree.nodes, m.node_tree.links
    shader = t["Principled BSDF"]
    shader.inputs["Roughness"].default_value = .82
    where = t.new("ShaderNodeNewGeometry")
    total = None
    for scale, amount in ((.35, .5), (2.2, .3), (14, .2)):
        noise, times = t.new("ShaderNodeTexNoise"), t.new("ShaderNodeMath")
        noise.inputs["Scale"].default_value = scale
        noise.inputs["Detail"].default_value = 4
        times.operation, times.inputs[1].default_value = "MULTIPLY", amount
        link.new(where.outputs["Position"], noise.inputs["Vector"])
        link.new(noise.outputs[0], times.inputs[0])
        if total:
            add = t.new("ShaderNodeMath")
            link.new(total, add.inputs[0]), link.new(times.outputs[0], add.inputs[1])
            total = add.outputs[0]
        else:
            total = times.outputs[0]
    ramp = t.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = .3, .7
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (.33, .315, .295, 1), (.58, .565, .54, 1)
    link.new(total, ramp.inputs[0])
    link.new(ramp.outputs[0], shader.inputs["Base Color"])
    return m


def sand():
    m = bpy.data.materials.new("sand")
    m.use_nodes = True
    s = m.node_tree.nodes["Principled BSDF"]
    s.inputs["Base Color"].default_value, s.inputs["Roughness"].default_value = (.46, .39, .32, 1), 1
    return m


def scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device, s.cycles.samples = "CPU", SAMPLES
    s.cycles.use_denoising, s.cycles.max_bounces, s.cycles.diffuse_bounces = True, 5, 4
    s.view_settings.view_transform, s.view_settings.look = "AgX", "AgX - High Contrast"
    s.render.image_settings.file_format = "PNG"
    w = s.world = bpy.data.worlds.new("sky")
    w.use_nodes = True
    t, link = w.node_tree.nodes, w.node_tree.links
    way, split, ramp = t.new("ShaderNodeTexCoord"), t.new("ShaderNodeSeparateXYZ"), t.new("ShaderNodeValToRGB")
    link.new(way.outputs["Generated"], split.inputs[0])
    link.new(split.outputs[2], ramp.inputs[0])
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0, (.86, .74, .62, 1)
    e[1].position, e[1].color = .6, (.13, .25, .46, 1)
    mid = e.new(.16)
    mid.color = (.50, .60, .70, 1)
    link.new(ramp.outputs[0], t["Background"].inputs[0])
    t["Background"].inputs[1].default_value = .85
    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy, sun.angle, sun.color = 5.6, math.radians(.8), (1, .86, .69)
    o = bpy.data.objects.new("sun", sun)
    s.collection.objects.link(o)
    return s, o


def render(no):
    text = open(os.path.join(MODELS, no + ".js"), encoding="utf-8").read()
    model = json.loads(text[text.index("(") + 1:text.rindex(")")])
    s, sun = scene()
    mesh = ([], [])
    for i, r in enumerate(model["e"]):
        pts = [(r[k] / 10, r[k + 1] / 10) for k in range(4, len(r), 2)]
        # faces that share a plane fight over it, so each element shrinks by a different amount, under 15 mm
        slip = .001 + (i * .618034 % 1) * .014
        cx, cy = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
        pts = [(x + slip * (cx > x or -1), y + slip * (cy > y or -1)) for x, y in pts]
        prism(mesh, pts, r[1] / 10 + slip, r[2] / 10 - slip)
    data = bpy.data.meshes.new(no)
    data.from_pydata(*mesh[:1], [], mesh[1])
    data.materials.append(concrete())
    building = bpy.data.objects.new(no, data)
    s.collection.objects.link(building)
    bevel = building.modifiers.new("edge", "BEVEL")
    bevel.width, bevel.segments, bevel.limit_method = .025, 1, "ANGLE"
    far = 3000
    ground = bpy.data.meshes.new("ground")
    ground.from_pydata([(-far, -far, -.04), (far, -far, -.04), (far, far, -.04), (-far, far, -.04)], [], [(0, 1, 2, 3)])
    ground.materials.append(sand())
    s.collection.objects.link(bpy.data.objects.new("ground", ground))

    tall = no in TALL
    s.render.resolution_x, s.render.resolution_y = (1000, 1500) if tall else (1200, 900)
    az = math.radians(AZIMUTH.get(no, -50))
    sun.rotation_euler = Vector((-math.cos(az - .95), -math.sin(az - .95), -.62)).to_track_quat("-Z", "Y").to_euler()
    cam = bpy.data.cameras.new("cam")
    cam.sensor_fit, cam.angle = "HORIZONTAL", math.radians(24 if tall else 30)
    cam.clip_end = 5000
    eye = bpy.data.objects.new("cam", cam)
    s.collection.objects.link(eye)
    s.camera = eye
    above = [v for v in mesh[0] if v[2] > 0]
    top = max(v[2] for v in above)
    look = Vector((0, 0, top * (.5 if tall else .42)))
    aspect = s.render.resolution_y / s.render.resolution_x
    # step back until every corner sits inside the frame
    half, d = math.tan(cam.angle / 2), 20
    while True:
        height = 1.7 + top * .3 + d * (.05 if tall else .085)
        at = Vector((math.cos(az) * d, math.sin(az) * d, height))
        turn = (look - at).to_track_quat("-Z", "Y")
        back = turn.inverted()
        fits = all(p.z < -1 and abs(p.x) < -p.z * half * .9 and abs(p.y) < -p.z * half * aspect * (.9 if tall else .8)
                   for p in (back @ (Vector(v) - at) for v in above))
        if fits:
            break
        d *= 1.02
    eye.location, eye.rotation_euler = at, turn.to_euler()

    with tempfile.TemporaryDirectory() as tmp:
        s.render.filepath = os.path.join(tmp, "x.png")
        bpy.ops.render.render(write_still=True)
        os.makedirs(OUT, exist_ok=True)
        Image.open(s.render.filepath).convert("RGB").save(os.path.join(OUT, no + ".webp"), quality=82, method=6)
    print("rendered", no, flush=True)


for no in sys.argv[1:] or sorted(f[:3] for f in os.listdir(MODELS) if f.endswith(".js")):
    render(no)
