/* ============================================================
   BASE · building renderer
   Shared by the homepage story and the BIM viewer.

   One GLB per discipline, one draw call per GLB. The state of each
   element (shown, lifted, tinted, ghosted) lives in a small texture
   that the shaders read through the element index in _EID.

   Daylight inside the building is baked by tools/bake_walk.py into a
   small 3D texture: colour of the light at a point and the side it
   mostly comes from. uLit blends from the plain studio light to it.
   ============================================================ */
import * as THREE from "three";
import { GLTFLoader } from "./../assets/vendor/three/GLTFLoader.js";
import { MeshoptDecoder } from "./../assets/vendor/three/meshopt_decoder.module.js";

/* model files have their own version (data-models on the page, written by tools/build_site.py), so they stay in the browser when only a page changes */
export const VERSION = document.documentElement.dataset.models || new URL(import.meta.url).search;

export { THREE };

export const RED = 0xf90130;
const TEX_W = 64;

/* what each category is drawn with */
const TINT = {
  raft: 0xa09f9b, footing: 0x959490, column: 0xb3b2ae, wall: 0xa9a8a4, beam: 0xacaba7, slab: 0xb9b8b4, stair: 0xb0afab, parapet: 0xb3b2ae,
  "block-white": 0xf6f4ef, "block-black": 0x626367, facade: 0xe9e4da, window: 0x4a4e52, door: 0x7a5a40,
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
      float tone = 1. + (cloud - .5) * .32 + streak * .1 * upright + fine * .16;
      float hole = grain > 0. ? smoothstep(.8, .88, noise3(p * 105. + 11.)) * grain : 0.;
      float board = max(seam(v, 1.22, .008, px), seam(u, 2.44, .008, px)) * upright;
      bump = fine * .0008 - hole * .0007 - board * .002;
      return base * tone * (1. - hole * .35) * (1. - board * .4);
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

const DAYLIGHT = `
  uniform float uLit, uSunLit, uExposure, uTop; uniform highp sampler3D uAround, uToward; uniform vec3 uLow, uSpan;
  vec3 daylight(vec3 p, vec3 n){
    vec3 q = (p + n * .33 - uLow) / uSpan, a = texture(uAround, q).rgb, d = texture(uToward, q).rgb * 2. - 1.;
    return a * a * uTop * max(.26, 1. + 1.7 * dot(d, n))
      + vec3(.024, .0227, .0207) * (.7 + .3 * n.y + .22 * n.x);   // low site lighting, so rooms without a window stay readable
  }
  /* highlights roll off slowly, so sun on white block keeps its joints */
  vec3 expose(vec3 c){ c *= uExposure; return c * (1. + c / 70.) / (1. + c); }`;

export const DISCIPLINE = {
  concrete: ["raft", "footing", "neck", "column", "wall", "beam", "slab", "stair", "parapet"],
  rebar: ["rebar"],
  architecture: ["block-white", "block-black", "window", "door", "facade"],
  mep: ["duct", "pipe", "fixture"],
};

/* asked once; the test context is given back at once, because a browser allows only a few */
let able = null;
export function webglAvailable() {
  if (able === null) try {
    const gl = document.createElement("canvas").getContext("webgl2");
    able = !!gl; gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch (e) { able = false; }
  return able;
}

export class Building {
  constructor(canvas, { shadows = true, fine = false, maxDpr = 2, edge = 0x000000, edgeOpacity = .28 } = {}) {
    this.canvas = canvas;
    this.maxDpr = maxDpr; this.fine = fine;               // fine: sharper shadows, for views from inside
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.shadowMap.enabled = shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(28, 1, 1, 400);
    this.sky = new THREE.HemisphereLight(0xffffff, 0x77736c, 1.55);
    this.sun = new THREE.DirectionalLight(0xfff6ea, 2.3);
    this.sun.castShadow = shadows;
    this.scene.add(this.sky, this.sun, this.sun.target);
    this.uniforms = {
      uState: { value: null }, uTint: { value: null },
      uCut: { value: new THREE.Vector4(0, 1, 0, 1e6) },       // keep where dot(p, xyz) <= w
      uCutFill: { value: new THREE.Color(0x2a2a2c) },
      uRed: { value: new THREE.Color(RED) },
      uGhost: { value: .4 },                                  // outline strength of ghosted elements
      uLit: { value: 0 }, uSunLit: { value: 1 }, uExposure: { value: 1 }, uTop: { value: 1 },
      uAround: { value: null }, uToward: { value: null }, uLow: { value: new THREE.Vector3() }, uSpan: { value: new THREE.Vector3(1, 1, 1) },
      uSky: { value: 0 },
    };
    this.solidMaterial = this.patch(new THREE.MeshLambertMaterial({
      flatShading: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
    this.edgeMaterial = this.patch(new THREE.LineBasicMaterial({ color: edge, transparent: true, opacity: edgeOpacity, depthWrite: false }));
    this.depthMaterial = this.patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }));
    this.glassMaterial = this.patch(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false }));
    this.solids = [];
    this.dirty = true;
    this.quality = 1; this.slow = 0; this.drawn = 0;
    canvas.addEventListener("webglcontextrestored", () => this.touch(true));      // the graphics card took the picture away: draw it again
    addEventListener("pagehide", (e) => { if (!e.persisted) this.dispose(); });
  }

  /* gives the graphics memory back */
  dispose() {
    this.scene.traverse((o) => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) m.dispose(); });
    for (const u of Object.values(this.uniforms)) if (u.value?.isTexture) u.value.dispose();
    this.renderer.dispose();
  }

  /* a device that cannot keep up gets fewer pixels, in at most three steps. Shapes and quantities never change. */
  pace(now) {
    const gap = now - this.drawn; this.drawn = now;
    if (gap > 250 || this.quality <= .55) return;                  // a pause between two drawings says nothing about speed
    this.slow = Math.max(0, this.slow + (gap > 45 ? 1 : -1));
    if (this.slow > 20) { this.slow = 0; this.quality *= .8; }
  }

  async loadModel(url) {
    this.base = url.replace(/[^/]*$/, "");
    const m = this.model = await fetch(url + VERSION).then((r) => { if (!r.ok) throw new Error(url + " " + r.status); return r.json(); });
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
    const gltf = await this.loader.loadAsync(this.base + entry.file + VERSION);
    const found = [];
    gltf.scene.traverse((o) => { if (o.isMesh || o.isLineSegments) found.push(o); });
    for (const o of found) {
      o.updateWorldMatrix(true, false);
      o.matrixWorld.decompose(o.position, o.quaternion, o.scale);
      o.frustumCulled = false;
      if (o.isLineSegments) { o.material = this.edgeMaterial; o.renderOrder = 1; }
      else if (o.name === "glass") { o.material = this.glassMaterial; o.renderOrder = 2; this.solids.push(this.indexSolid(o)); }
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
    const textured = material.isMeshLambertMaterial, glass = material.isMeshBasicMaterial;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>
          attribute float _eid; uniform sampler2D uState; uniform sampler2D uTint;
          varying vec4 vState; varying vec3 vTint; varying vec3 vPlace;
          ${textured ? "flat varying float vSurface; varying vec3 vFace;" : ""}`)
        // the files carry no normals (faces are flat); shadow lookups still need one
        .replace("#include <beginnormal_vertex>", "vec3 objectNormal = vec3(0., 1., 0.);")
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
          ${textured ? SURFACE + DAYLIGHT : ""}`)
        .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
          if (dot(vPlace, uCut.xyz) > uCut.w) discard;
          if (vState.x${material.isLineBasicMaterial ? "" : " * (1. - vState.w)"} <= screenDoor(gl_FragCoord.xy)) discard;`);
      // a ghosted element keeps only its outline, so what is behind it stays readable
      if (material.isLineBasicMaterial) {
        shader.fragmentShader = shader.fragmentShader.replace("#include <color_fragment>", "diffuseColor.a *= mix(1., uGhost, vState.w);");
      }
      // clear from inside and face on, sky-coloured at a slant and from outside
      if (glass) {
        shader.fragmentShader = shader.fragmentShader.replace("#include <color_fragment>", `
          vec3 look = normalize(vPlace - cameraPosition), pane = normalize(cross(dFdx(vPlace), dFdy(vPlace)));
          float slant = pow(1. - abs(dot(look, pane)), 4.);
          vec3 seen = reflect(look, pane);
          diffuseColor.rgb = mix(mix(vec3(.62, .7, .76), vec3(.24, .4, .6), smoothstep(-.05, .7, seen.y)), uRed, vState.z);
          diffuseColor.a = max(mix(.3, .92, slant), vState.z * .7);`);
      }
      if (textured) {
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <color_fragment>", "diffuseColor.rgb = surface(mix(vTint, uRed, vState.z));")
          .replace("#include <normal_fragment_maps>", "normal = relief(normal, -vViewPosition);")
          .replace("#include <opaque_fragment>", `if (uLit > 0.) {
            vec3 side = inverseTransformDirection(normal, viewMatrix);
            outgoingLight = mix(outgoingLight, expose(reflectedLight.directDiffuse * uSunLit + diffuseColor.rgb * daylight(vFace, side)), uLit);
          }
          if (!gl_FrontFacing && uCut.w < 1e5) outgoingLight = mix(uCutFill, uRed, vState.z);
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

  /* baked daylight and the walking data next to it: walk.json, light.bin, nav.bin */
  async loadWalk() {
    const data = await fetch(this.base + "walk.json" + VERSION).then((r) => { if (!r.ok) throw new Error("walk.json " + r.status); return r.json(); });
    const unpack = async (name) => new Uint8Array(await new Response((await fetch(this.base + name + VERSION)).body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
    const [light, nav] = await Promise.all([unpack("light.bin"), unpack("nav.bin")]);
    const [w, h, d] = data.light.size, n = w * h * d, u = this.uniforms;
    const volume = (first) => {
      const rgba = new Uint8Array(n * 4);
      for (let c = 0; c < 3; c++) for (let i = 0, from = (first + c) * n; i < n; i++) rgba[i * 4 + c] = light[from + i];
      const t = new THREE.Data3DTexture(rgba, w, h, d);
      t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
      return t;
    };
    u.uAround.value = volume(0); u.uToward.value = volume(3); u.uTop.value = data.light.top;
    u.uSpan.value.set(w, h, d).multiplyScalar(data.light.step);
    u.uLow.value.fromArray(data.light.low).addScalar(-data.light.step / 2);
    data.around = light; data.nav.floor = nav;
    this.surroundings();
    return this.walk = data;
  }

  /* open ground and sky, for views from eye level. Neighbouring plots are not in the model, so none are shown. */
  surroundings() {
    const { min, max } = this.box, far = 400, u = this.uniforms;
    const shape = new THREE.Shape([[-far, -far], [far, -far], [far, far], [-far, far]].map((p) => new THREE.Vector2(...p)));
    shape.holes.push(new THREE.Path([[min.x, -min.z], [min.x, -max.z], [max.x, -max.z], [max.x, -min.z]].map((p) => new THREE.Vector2(...p))));
    const paving = new THREE.MeshLambertMaterial({ color: 0xb9ab97, transparent: true });
    paving.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u);
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nflat varying float vSurface; varying vec3 vFace;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSurface = 0.; vFace = (modelMatrix * vec4(transformed, 1.)).xyz;");
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nuniform float uSky; ${SURFACE + DAYLIGHT}`)
        .replace("#include <color_fragment>", `
          float px = max(length(dFdx(vFace)), length(dFdy(vFace)));
          float joint = max(seam(vFace.x, .6, .008, px), seam(vFace.z, .6, .008, px));
          diffuseColor.rgb *= (.86 + .28 * noise3(vFace * .7)) * (1. - .45 * joint) * (.93 + .14 * hash3(vec3(floor(vFace.xz / .6), 1.)) * (1. - smoothstep(.1, .4, px)));`)
        .replace("#include <opaque_fragment>", `
          float away = length(vFace.xz - uLow.xz - uSpan.xz * .5);
          vec3 open = vec3(.95, 1., 1.08), near = daylight(vFace + vec3(0., .1, 0.), vec3(0., 1., 0.));
          vec3 around = mix(near, open, smoothstep(9., 15., away));
          outgoingLight = expose(reflectedLight.directDiffuse * uSunLit + diffuseColor.rgb * around);
          outgoingLight = mix(outgoingLight, vec3(.72, .77, .8), smoothstep(30., 260., away));
          diffuseColor.a = uSky;
          #include <opaque_fragment>`);
    };
    this.paving = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), paving);
    this.paving.position.y = -.015; this.paving.receiveShadow = true; this.paving.renderOrder = -1;
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(380, 32, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, transparent: true, depthWrite: false, uniforms: { uSky: u.uSky, uSunAt: { value: this.sun.position.clone().sub(this.center).normalize() } },
      vertexShader: "varying vec3 vWay; void main(){ vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `uniform float uSky; uniform vec3 uSunAt; varying vec3 vWay;
        void main(){
          vec3 d = normalize(vWay); float up = max(d.y, 0.), s = max(dot(d, uSunAt), 0.);
          vec3 c = mix(vec3(.72, .77, .8), vec3(.17, .34, .6), pow(up, .55)) + vec3(1., .86, .66) * (pow(s, 6.) * .12 + pow(s, 90.) * .3);
          gl_FragColor = vec4(c, uSky);
          #include <colorspace_fragment>
        }` }));
    this.dome.renderOrder = -2; this.dome.position.copy(this.center);
    this.scene.add(this.dome, this.paving);
    this.setDaylight(0, 0);
  }

  /* lit: 0 studio light, 1 baked daylight. sky: how far the ground and sky have faded in. */
  setDaylight(lit, sky) {
    if (!this.walk && !this.dome) return;
    const u = this.uniforms;
    u.uLit.value = lit; u.uSky.value = sky;
    u.uSunLit.value = 2.3 * Math.PI / this.sun.intensity;                 // a little under the 3.4 of the bake, to keep detail in the sun
    this.dome.visible = this.paving.visible = sky > .001;
  }

  /* brightness of the baked daylight at a point, for the eye to adapt to */
  brightness(p) {
    const { size: [w, h, d], low, step, top } = this.walk.light, n = w * h * d, a = this.walk.around;
    const at = [p.x, p.y, p.z].map((v, k) => Math.min([w, h, d][k] - 1, Math.max(0, Math.round((v - low[k]) / step))));
    const i = at[0] + w * (at[1] + h * at[2]), sq = (c) => (a[c * n + i] / 255) ** 2 * top;
    return .3 * sq(0) + .6 * sq(1) + .1 * sq(2);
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
    const r = this.radius * 2.2, s = this.radius * 1.25, cam = this.sun.shadow.camera, away = r * Math.hypot(1, height);
    this.sun.target.position.copy(this.center);
    this.sun.position.set(Math.cos(azimuth) * r, r * height, -Math.sin(azimuth) * r).add(this.center);
    Object.assign(cam, { left: -s, right: s, top: s, bottom: -s, near: Math.max(1, away - s), far: away + s });
    cam.updateProjectionMatrix();
    const small = Math.min(innerWidth, innerHeight) < 700, size = Math.min(this.renderer.capabilities.maxTextureSize, (small ? 1024 : 2048) * (this.fine ? 2 : 1));
    this.sun.shadow.mapSize.set(size, size);
    this.sun.shadow.bias = -.0005; this.sun.shadow.normalBias = .02;
    this.sun.shadow.radius = 3;
  }

  /* returns true when the canvas changed size */
  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight, dpr = Math.max(Math.min(1, devicePixelRatio || 1), Math.min(devicePixelRatio || 1, this.maxDpr) * this.quality);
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
    this.pace(performance.now());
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
