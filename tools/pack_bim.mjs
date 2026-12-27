/* Packs a building in the exchange format into the files the site loads.

   in   <dir>/building.json, elements.json, boq.json, check.json, geometry.json (triangles per element),
        written by split_villa_model.py or import_revit_export.py
   out  assets/models/<id>/
          model.json        levels, elements (id, category, floor, centre, dimensions, volume, BOQ rows), BOQ rows,
                            and the modelled total next to the issued total
          structure.glb     concrete
          masonry.glb       block walls
          openings.glb      windows, doors and facade trim

   Each GLB holds one mesh of triangles and one of outline edges; window panes get a third, so
   the page can draw them as glass. Every vertex carries
   the index of its element in _EID, so the page can move, hide or tint an element
   without a draw call of its own.

   Run:  cd tools && npm install && node pack_bim.mjs <dir>                          */
import { readFileSync, writeFileSync, mkdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { Document, NodeIO, Primitive } from "@gltf-transform/core";
import { EXTMeshoptCompression, KHRMeshQuantization } from "@gltf-transform/extensions";
import { meshopt } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptDecoder } from "meshoptimizer";

const GROUPS = {
  structure: ["raft", "footing", "neck", "column", "wall", "beam", "slab", "stair", "parapet"],
  masonry: ["block-white", "block-black"],
  openings: ["window", "door", "facade"],
};
const CREASE = Math.cos((28 * Math.PI) / 180);

const src = process.argv[2];
const read = (name) => JSON.parse(readFileSync(path.join(src, name), "utf8"));
const building = read("building.json"), elements = read("elements.json"), boq = read("boq.json"), check = read("check.json"), geometry = read("geometry.json");
// --private <dir> packs an uncleared building for a private preview, outside this repository
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), hidden = process.argv.indexOf("--private");
const target = hidden > 0 ? path.resolve(process.argv[hidden + 1]) : path.join(root, "assets", "models");
if (hidden > 0 && !path.relative(root, target).startsWith("..")) throw new Error("--private needs a folder outside the repository");
if (!building.clearedForPublic && hidden < 0) throw new Error(building.id + " is not cleared for public use, so it stays out of the site folder");

const out = path.join(target, building.id);
mkdirSync(out, { recursive: true });

/* welded vertices, triangles and crease edges of one element */
function weld(soup) {
  const at = new Map(), pos = [], tri = [];
  for (let i = 0; i < soup.length; i += 9) {
    const t = [];
    for (let k = 0; k < 9; k += 3) {
      const p = [soup[i + k], soup[i + k + 1], soup[i + k + 2]];
      const key = p.map((v) => Math.round(v * 1000)).join();
      if (!at.has(key)) { at.set(key, pos.length / 3); pos.push(...p); }
      t.push(at.get(key));
    }
    if (t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) tri.push(t);
  }
  const normal = ([a, b, c]) => {
    const u = [0, 1, 2].map((k) => pos[b * 3 + k] - pos[a * 3 + k]), v = [0, 1, 2].map((k) => pos[c * 3 + k] - pos[a * 3 + k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    return n.map((x) => x / l);
  };
  const sides = new Map();
  for (const t of tri) {
    const n = normal(t);
    for (let k = 0; k < 3; k++) {
      const a = t[k], b = t[(k + 1) % 3], key = Math.min(a, b) + "_" + Math.max(a, b);
      if (!sides.has(key)) sides.set(key, []);
      sides.get(key).push(n);
    }
  }
  const edges = [];
  for (const [key, ns] of sides) {
    const flat = ns.length > 1 && ns.every((n) => n[0] * ns[0][0] + n[1] * ns[0][1] + n[2] * ns[0][2] > CREASE);
    if (!flat) edges.push(key.split("_").map(Number));
  }
  return { pos, tri, edges };
}

/* window panes: faces square to a thin window, away from its two outer planes (same rule as bake_walk.py) */
function paneTest({ pos, tri }) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  pos.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
  const size = lo.map((v, k) => hi[k] - v), axis = size.indexOf(Math.min(...size));
  if (size[axis] > .1) return () => false;
  return (t) => t.every((v) => {
    const at = pos[v * 3 + axis];
    return Math.abs(at - pos[t[0] * 3 + axis]) < 1e-4 && at > lo[axis] + .004 && at < hi[axis] - .004;
  });
}

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });

const files = {};
for (const [name, cats] of Object.entries(GROUPS)) {
  const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene();
  const solid = { pos: [], eid: [], index: [] }, glass = { pos: [], eid: [], index: [] }, line = { pos: [], eid: [], index: [] };
  elements.forEach((e, eid) => {
    if (!cats.includes(e.cat)) return;
    const w = weld(geometry[e.id]), pane = e.cat === "window" ? paneTest(w) : () => false;
    for (const [part, tris] of [[solid, w.tri.filter((t) => !pane(t))], [glass, w.tri.filter(pane)]]) {
      if (!tris.length) continue;
      const base = part.pos.length / 3;
      part.pos.push(...w.pos);
      for (let i = 0; i < w.pos.length / 3; i++) part.eid.push(eid);
      for (const t of tris) part.index.push(...t.map((v) => v + base));
    }
    if (e.cat === "door") return;
    const seen = new Map();
    for (const edge of w.edges) for (const v of edge) {
      if (!seen.has(v)) { seen.set(v, line.pos.length / 3); line.pos.push(...w.pos.slice(v * 3, v * 3 + 3)); line.eid.push(eid); }
      line.index.push(seen.get(v));
    }
  });
  if (!solid.index.length) continue;
  for (const [part, g, mode] of [["solid", solid, Primitive.Mode.TRIANGLES], ["edges", line, Primitive.Mode.LINES], ["glass", glass, Primitive.Mode.TRIANGLES]]) {
    if (!g.index.length) continue;
    const accessor = (type, array) => doc.createAccessor().setBuffer(buffer).setType(type).setArray(array);
    const prim = doc.createPrimitive().setMode(mode).setIndices(accessor("SCALAR", new Uint32Array(g.index)))
      .setAttribute("POSITION", accessor("VEC3", new Float32Array(g.pos)))
      .setAttribute("_EID", accessor("SCALAR", new Uint16Array(g.eid)));
    scene.addChild(doc.createNode(part).setMesh(doc.createMesh(part).addPrimitive(prim)));
  }
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "medium", quantizePosition: 16 }));
  const file = path.join(out, name + ".glb");
  await io.write(file, doc);
  files[name] = { file: name + ".glb", bytes: statSync(file).size, triangles: (solid.index.length + glass.index.length) / 3 };
}

function centre(soup) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  soup.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
  return lo.map((v, k) => +((v + hi[k]) / 2).toFixed(2));
}

const model = {
  schema: building.schema, id: building.id, revit: building.revit, unit: "m", files, levels: building.levels,
  bounds: elements.reduce((b, e) => {
    const s = geometry[e.id];
    for (let i = 0; i < s.length; i++) { b[0][i % 3] = Math.min(b[0][i % 3], s[i]); b[1][i % 3] = Math.max(b[1][i % 3], s[i]); }
    return b;
  }, [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]),
  elements: elements.map(({ id, ...e }) => ({ ...e, at: centre(geometry[id]) })),
  boq,
  check: check.map(({ rows, boq, model }) => ({ rows, boq, model })),
};
writeFileSync(path.join(out, "model.json"), JSON.stringify(model));
console.log(files, "model.json", statSync(path.join(out, "model.json")).size);
