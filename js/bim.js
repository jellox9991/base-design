/* ============================================================
   BASE · building renderer
   Shared by the homepage story and the BIM viewer.

   One GLB per discipline, one draw call per GLB. The state of each
   element (shown, lifted, tinted, ghosted) lives in a small texture
   that the shaders read through the element index in _EID.
   ============================================================ */
import * as THREE from "three";
import { GLTFLoader } from "./../assets/vendor/three/GLTFLoader.js";
import { MeshoptDecoder } from "./../assets/vendor/three/meshopt_decoder.module.js";

export { THREE };

export const RED = 0xf90130;
const TEX_W = 64;

/* what each category is drawn with */
const TINT = {
  raft: 0xa09f9b, footing: 0x959490, column: 0xb3b2ae, wall: 0xa9a8a4, beam: 0xacaba7, slab: 0xb9b8b4, stair: 0xb0afab, parapet: 0xb3b2ae,
  "block-white": 0xf6f4ef, "block-black": 0x626367, facade: 0xe9e4da, window: 0x5d7f98, door: 0x7a5a40,
};

/* surface: 0 plain, 1 cast concrete, 2 white block 60 x 20, 3 white block 60 x 25, 4 black block 40 x 20.
   Block faces follow the issued blockwork BOQ, where only the 20 cm white block is 25 cm high. */
const CONCRETE = ["raft", "footing", "neck", "column", "wall", "beam", "slab", "stair", "parapet"];
function surfaceOf(e) {
  if (CONCRETE.includes(e.cat) || e.concrete) return 1;
  const thick = e.t ?? Math.min(e.dims[0], e.dims[2]);
  if (e.cat === "block-white") return Math.abs(thick - .2) < .01 ? 3 : 2;
  return e.cat === "block-black" ? 4 : 0;
}

/* Procedural, so there are no image files to load and nothing stretches. Positions are in metres.
   Every pattern fades out before it gets finer than a pixel. */
const SURFACE = `
  flat varying float vSurface; varying vec3 vFace;
  float bump = 0.;
  float hash3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float noise3(vec3 p){
    vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    vec2 o = vec2(0., 1.);
    return mix(mix(mix(hash3(i), hash3(i + o.yxx), f.x), mix(hash3(i + o.xyx), hash3(i + o.yyx), f.x), f.y),
               mix(mix(hash3(i + o.xxy), hash3(i + o.yxy), f.x), mix(hash3(i + o.xyy), hash3(i + o.yyy), f.x), f.y), f.z);
  }
  /* 1 on a line of the given width (m) at every whole step, thinned to its share of a pixel when far away */
  float seam(float x, float size, float width, float px){
    float d = abs(fract(x / size + .5) - .5) * size, w = max(width, px);
    return (1. - smoothstep(w * .5 - px * .5, w * .5 + px * .5, d)) * min(1., width / px);
  }
  vec3 surface(vec3 base){
    float kind = floor(vSurface / 100.), level = mod(vSurface, 100.) - 10.;
    if (kind < .5) return base;
    vec3 p = vFace, dx = dFdx(p), dy = dFdy(p), n = normalize(cross(dx, dy) + 1e-12);
    float px = max(length(dx), length(dy));
    // axis-aligned faces use exact axes: derivatives are too coarse to carry 20 m of offset
    float u = abs(n.x) > .98 ? p.z : abs(n.z) > .98 ? p.x : dot(p, normalize(vec3(n.z, 0., -n.x) + 1e-6));
    float v = p.y - level, upright = 1. - smoothstep(.5, .7, abs(n.y));
    float grain = 1. - smoothstep(.004, .02, px);
    float fine = grain > 0. ? (noise3(p * 95.) - .5) * grain : 0.;
    if (kind < 1.5) {
      float cloud = noise3(p * 1.1) * .5 + noise3(p * 3.7 + 7.) * .32 + noise3(p * 13. + 3.) * .18;
      float streak = noise3(vec3(u * 5., p.y * .35, 2.)) - .5;
      float tone = 1. + (cloud - .5) * .42 + streak * .1 * upright + fine * .16;
      float hole = grain > 0. ? smoothstep(.8, .86, noise3(p * 42. + 11.)) * grain : 0.;
      float board = max(seam(v, 1.22, .008, px), seam(u, 2.44, .008, px)) * upright;
      bump = fine * .0012 - hole * .003 - board * .002;
      return base * tone * (1. - hole * .3) * (1. - board * .4);
    }
    bool black = kind > 3.5;
    vec2 size = black ? vec2(.4, .2) : vec2(.6, kind > 2.5 ? .25 : .2);
    float row = floor(v / size.y), shift = mod(row, 2.) * .5 * size.x;
    float joint = max(seam(v, size.y, black ? .014 : .009, px), seam(u + shift, size.x, black ? .014 : .009, px)) * upright;
    float each = hash3(vec3(floor((u + shift) / size.x), row, 5.)) - .5;
    float seen = (1. - smoothstep(size.y * .3, size.y * .8, px)) * upright;
    float pit = grain > 0. ? (black ? smoothstep(.52, .8, noise3(p * 190.) * .6 + noise3(p * 85.) * .4) : smoothstep(.74, .9, noise3(p * 120.))) * grain : 0.;
    float tone = 1. + each * (black ? .34 : .1) * seen + (noise3(p * 2.3) - .5) * (black ? .16 : .07) + fine * (black ? .3 : .06);
    bump = fine * (black ? .0014 : .0005) - pit * (black ? .0012 : .001) - joint * .003 * (1. - smoothstep(.0015, .004, px));
    vec3 face = base * tone * (1. - pit * (black ? .4 : .1));
    return mix(face, black ? vec3(.36, .355, .34) : vec3(.42, .41, .39), joint * (black ? .8 : .85));
  }
  /* tilts the normal by the slope of the relief */
  vec3 relief(vec3 n, vec3 at){
    vec3 sx = dFdx(at), sy = dFdy(at), r1 = cross(sy, n), r2 = cross(n, sx);
    float det = dot(sx, r1);
    vec3 g = sign(det) * (dFdx(bump) * r1 + dFdy(bump) * r2);
    return normalize(abs(det) * n - g);
  }`;

export const DISCIPLINE = {
  concrete: ["raft", "footing", "neck", "column", "wall", "beam", "slab", "stair", "parapet"],
  rebar: ["rebar"],
  architecture: ["block-white", "block-black", "window", "door", "facade"],
  mep: ["duct", "pipe", "fixture"],
};

export function webglAvailable() {
  try { return !!document.createElement("canvas").getContext("webgl2"); } catch (e) { return false; }
}

export class Building {
  constructor(canvas, { shadows = true, maxDpr = 2, edge = 0x000000, edgeOpacity = .28 } = {}) {
    this.canvas = canvas;
    this.maxDpr = maxDpr;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.shadowMap.enabled = shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(28, 1, 1, 400);
    this.sky = new THREE.HemisphereLight(0xffffff, 0x77736c, 1.55);
    this.sun = new THREE.DirectionalLight(0xfff6ea, 2.3);
    this.scene.add(this.sky, this.sun, this.sun.target);
    this.uniforms = {
      uState: { value: null }, uTint: { value: null },
      uCut: { value: new THREE.Vector4(0, 1, 0, 1e6) },       // keep where dot(p, xyz) <= w
      uCutFill: { value: new THREE.Color(0x2a2a2c) },
      uRed: { value: new THREE.Color(RED) },
      uGhost: { value: .4 },                                  // outline strength of ghosted elements
    };
    this.solidMaterial = this.patch(new THREE.MeshLambertMaterial({
      flatShading: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
    this.edgeMaterial = this.patch(new THREE.LineBasicMaterial({ color: edge, transparent: true, opacity: edgeOpacity, depthWrite: false }));
    this.depthMaterial = this.patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }));
    this.solids = [];
    this.dirty = true;
  }

  async loadModel(url) {
    this.base = url.replace(/[^/]*$/, "");
    const m = this.model = await fetch(url).then((r) => { if (!r.ok) throw new Error(url + " " + r.status); return r.json(); });
    this.count = m.elements.length;
    const rows = Math.ceil(this.count / TEX_W);
    this.state = new Float32Array(TEX_W * rows * 4);
    const tint = new Float32Array(TEX_W * rows * 4), c = new THREE.Color();
    const floorZ = Object.fromEntries(m.levels.map((l) => [l.id, l.base ?? l.z]));
    m.elements.forEach((e, i) => { 
      c.setHex(TINT[e.cat] || 0xcccccc).toArray(tint, i * 4);
      tint[i * 4 + 3] = surfaceOf(e) * 100 + 10 + (floorZ[e.floor] || 0);      // block courses start at the floor
    });
    const texture = (data) => {
      const t = new THREE.DataTexture(data, TEX_W, rows, THREE.RGBAFormat, THREE.FloatType);
      t.needsUpdate = true;
      return t;
    };
    this.uniforms.uState.value = this.stateTexture = texture(this.state);
    this.uniforms.uTint.value = texture(tint);
    const [lo, hi] = m.bounds.map((b) => new THREE.Vector3(...b));
    this.box = new THREE.Box3(lo, hi);
    this.center = this.box.getCenter(new THREE.Vector3());
    this.radius = this.box.getSize(new THREE.Vector3()).length() / 2;
    this.setSun();
    return m;
  }

  /* name: structure | masonry | openings. Resolves to false when the model has no such file. */
  async loadGroup(name) {
    const entry = this.model.files[name];
    if (!entry) return false;
    this.loader = this.loader || new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const gltf = await this.loader.loadAsync(this.base + entry.file);
    const found = [];
    gltf.scene.traverse((o) => { if (o.isMesh || o.isLineSegments) found.push(o); });
    for (const o of found) {
      o.updateWorldMatrix(true, false);
      o.matrixWorld.decompose(o.position, o.quaternion, o.scale);
      o.frustumCulled = false;
      if (o.isLineSegments) { o.material = this.edgeMaterial; o.renderOrder = 1; }
      else {
        o.material = this.solidMaterial; o.customDepthMaterial = this.depthMaterial;
        o.castShadow = o.receiveShadow = this.renderer.shadowMap.enabled;
        this.solids.push(this.indexSolid(o));
      }
      this.scene.add(o);
    }
    this.touch(true);
    return true;
  }

  patch(material) {
    const textured = material.isMeshLambertMaterial;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>
          attribute float _eid; uniform sampler2D uState; uniform sampler2D uTint;
          varying vec4 vState; varying vec3 vTint; varying vec3 vPlace;
          ${textured ? "flat varying float vSurface; varying vec3 vFace;" : ""}`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          int eid = int(_eid + .5); ivec2 cell = ivec2(eid % ${TEX_W}, eid / ${TEX_W});
          vState = texelFetch(uState, cell, 0); vTint = texelFetch(uTint, cell, 0).rgb;
          ${textured ? "vSurface = texelFetch(uTint, cell, 0).a; vFace = (modelMatrix * vec4(transformed, 1.)).xyz;" : ""}
          transformed.y += vState.y / modelMatrix[1][1];
          vPlace = (modelMatrix * vec4(transformed, 1.)).xyz;`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>
          uniform vec4 uCut; uniform vec3 uCutFill; uniform vec3 uRed; uniform float uGhost;
          varying vec4 vState; varying vec3 vTint; varying vec3 vPlace;
          float screenDoor(vec2 p){ return fract(52.9829189 * fract(dot(floor(p), vec2(.06711056, .00583715)))); }
          ${textured ? SURFACE : ""}`)
        .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
          if (dot(vPlace, uCut.xyz) > uCut.w) discard;
          if (vState.x${material.isLineBasicMaterial ? "" : " * (1. - vState.w)"} <= screenDoor(gl_FragCoord.xy)) discard;`);
      // a ghosted element keeps only its outline, so what is behind it stays readable
      if (material.isLineBasicMaterial) {
        shader.fragmentShader = shader.fragmentShader.replace("#include <color_fragment>", "diffuseColor.a *= mix(1., uGhost, vState.w);");
      }
      if (textured) {
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <color_fragment>", "diffuseColor.rgb = surface(mix(vTint, uRed, vState.z));")
          .replace("#include <normal_fragment_maps>", "normal = relief(normal, -vViewPosition);")
          .replace("#include <opaque_fragment>", `if (!gl_FrontFacing && uCut.w < 1e5) outgoingLight = mix(uCutFill, uRed, vState.z);
          #include <opaque_fragment>`);
      }
    };
    return material;
  }

  /* triangles and bounds per element, for picking */
  indexSolid(mesh) {
    const g = mesh.geometry, pos = g.attributes.position, eid = g.attributes._eid, index = g.index.array;
    const xyz = new Float32Array(pos.count * 3), v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).toArray(xyz, i * 3);
    const parts = new Map();
    for (let i = 0; i < index.length; i += 3) {
      const e = eid.getX(index[i]);
      let p = parts.get(e);
      if (!p) parts.set(e, p = { tri: [], box: new THREE.Box3() });
      for (let k = 0; k < 3; k++) { p.tri.push(index[i + k]); p.box.expandByPoint(v.fromArray(xyz, index[i + k] * 3)); }
    }
    return { xyz, parts };
  }

  elementBox(i) {
    for (const s of this.solids) if (s.parts.has(i)) return s.parts.get(i).box.clone().translate(new THREE.Vector3(0, this.state[i * 4 + 1], 0));
    return null;
  }

  /* nearest solid element under a point in normalised device coordinates */
  pick(x, y) {
    const caster = new THREE.Raycaster(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), hit = new THREE.Vector3();
    caster.setFromCamera(new THREE.Vector2(x, y), this.camera);
    const cut = this.uniforms.uCut.value, ray = new THREE.Ray();
    let best = -1, near = Infinity;
    for (const s of this.solids) for (const [e, part] of s.parts) {
      const o = e * 4, lift = this.state[o + 1];
      if (this.state[o] < .5 || this.state[o + 3] > .5) continue;
      ray.copy(caster.ray); ray.origin.y -= lift;
      if (!ray.intersectsBox(part.box)) continue;
      for (let i = 0; i < part.tri.length; i += 3) {
        a.fromArray(s.xyz, part.tri[i] * 3); b.fromArray(s.xyz, part.tri[i + 1] * 3); c.fromArray(s.xyz, part.tri[i + 2] * 3);
        if (!ray.intersectTriangle(a, b, c, false, hit)) continue;
        if (hit.x * cut.x + (hit.y + lift) * cut.y + hit.z * cut.z > cut.w) continue;
        const d = hit.distanceToSquared(ray.origin);
        if (d < near) { near = d; best = e; }
      }
    }
    return best;
  }

  /* shown 0..1, lift in metres, red 0..1, ghost 0..1 */
  set(i, shown, lift = 0, red = 0, ghost = 0) {
    const o = i * 4, s = this.state;
    if (s[o] === shown && s[o + 1] === lift && s[o + 2] === red && s[o + 3] === ghost) return;
    s[o] = shown; s[o + 1] = lift; s[o + 2] = red; s[o + 3] = ghost;
    this.changed = true;
  }

  touch(shadows) { this.dirty = true; if (shadows) this.changed = true; }

  setSun(azimuth = -2.35, height = .95) {
    const r = this.radius * 2.2, s = this.radius * 1.25, cam = this.sun.shadow.camera;
    this.sun.target.position.copy(this.center);
    this.sun.position.set(Math.cos(azimuth) * r, r * height, -Math.sin(azimuth) * r).add(this.center);
    Object.assign(cam, { left: -s, right: s, top: s, bottom: -s, near: 1, far: r * 3 });
    cam.updateProjectionMatrix();
    const size = Math.min(innerWidth, innerHeight) < 700 ? 1024 : 2048;
    this.sun.shadow.mapSize.set(size, size);
    this.sun.shadow.bias = -.0004; this.sun.shadow.normalBias = .03;
    this.sun.shadow.radius = 3;
  }

  /* returns true when the canvas changed size */
  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, this.maxDpr);
    if (!w || !h || (this.w === w && this.h === h && this.dpr === dpr)) return false;
    Object.assign(this, { w, h, dpr });
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
    return true;
  }

  render() {
    if (this.changed) { this.stateTexture.needsUpdate = true; this.renderer.shadowMap.needsUpdate = true; this.changed = false; this.dirty = true; }
    if (!this.dirty) return false;
    this.renderer.render(this.scene, this.camera);
    this.dirty = false;
    return true;
  }
}

/* contact shadow on the ground, with the footprint left open so the basement stays visible */
export function groundPlane(building, opacity = .22) {
  const { min, max } = building.box, far = 60;
  const shape = new THREE.Shape([[min.x - far, -min.z + far], [max.x + far, -min.z + far], [max.x + far, -max.z - far], [min.x - far, -max.z - far]].map((p) => new THREE.Vector2(...p)));
  shape.holes.push(new THREE.Path([[min.x, -min.z], [min.x, -max.z], [max.x, -max.z], [max.x, -min.z]].map((p) => new THREE.Vector2(...p))));
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity, depthWrite: false }));
  mesh.receiveShadow = true;
  return mesh;
}
