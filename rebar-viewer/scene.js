/* ============================================================
   BASE · reinforcement viewer: the 3D part.
   One draw call for every bar, two for the concrete, one for its edges.
   Each element and each bar set has one pixel in a small texture that says hidden, normal, ghost or selected, and its colour,
   so filters never touch the geometry. Bars are drawn along the centrelines of the Revit bars at their modelled diameter.
   ============================================================ */
import * as THREE from "three";
import { OrbitControls } from "../assets/vendor/three/OrbitControls.js";
export { THREE };

export const HIDDEN = 0, NORMAL = 1, GHOST = 2, SELECTED = 3;
const WIDE = 256, FLOORS = 12;

const COMMON = `
precision highp float; precision highp int; precision highp sampler2D;
uniform mat4 modelViewMatrix, projectionMatrix; uniform vec3 uMin; uniform float uStep; uniform float uLift[${FLOORS}];
uniform sampler2D uState, uInfo;
ivec2 cell(int i){ return ivec2(i % ${WIDE}, i / ${WIDE}); }
const vec4 AWAY = vec4(2., 2., 2., 1.);`;
const CUT = `
uniform vec3 uLo, uHi;
bool outside(vec3 p){ return any(lessThan(p, uLo)) || any(greaterThan(p, uHi)); }`;
const ID = `vec4 idColor(float id, float kind){ return vec4(mod(id, 256.) / 255., floor(id / 256.) / 255., kind / 255., 1.); }`;

const concreteVertex = `${COMMON}
in vec4 aPos; uniform float uOpacity, uGhost, uSelected, uSolidPass; uniform bool uPick;
out vec3 vWorld; flat out vec4 vColor; flat out float vId;
void main(){
  int id = int(aPos.w); vec4 s = texelFetch(uState, cell(id), 0); int mode = int(s.a * 255. + .5);
  float alpha = mode == 3 ? uSelected : mode == 2 ? uGhost : uOpacity; bool solid = alpha > .985;
  if(mode == 0 || alpha < .005 || solid != (uSolidPass > .5) || (uPick && mode == 2)){ gl_Position = AWAY; return; }
  vWorld = aPos.xyz * uStep + uMin; vWorld.y += uLift[int(texelFetch(uInfo, cell(id), 0).g * 255. + .5)];
  vColor = vec4(s.rgb, alpha); vId = aPos.w; gl_Position = projectionMatrix * modelViewMatrix * vec4(vWorld, 1.);
}`;
const concreteFragment = `precision highp float; precision highp int;
in vec3 vWorld; flat in vec4 vColor; flat in float vId; uniform bool uPick; uniform float uSolidPass; uniform vec3 uCap; out vec4 color; ${CUT} ${ID}
void main(){
  if(outside(vWorld)) discard;
  if(uPick){ color = idColor(vId, 1.); return; }
  if(!gl_FrontFacing){ if(uSolidPass < .5) discard; color = vec4(uCap, 1.); return; }         // the inside of a cut solid reads as its cut face
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  float light = .62 + .26 * max(dot(n, normalize(vec3(.45, .8, .6))), 0.) + .16 * n.y + .08 * n.x;
  color = vec4(vColor.rgb * light, vColor.a);
}`;
const edgeVertex = `${COMMON}
in vec4 aPos; uniform float uOpacity, uGhost, uSelected; out vec3 vWorld; flat out float vAlpha; flat out float vSel;
void main(){
  int id = int(aPos.w); int mode = int(texelFetch(uState, cell(id), 0).a * 255. + .5);
  if(mode == 0){ gl_Position = AWAY; return; }
  float a = mode == 3 ? 1. : mode == 2 ? uGhost : uOpacity; vAlpha = mode == 3 ? .95 : a < .005 ? 0. : .16 + .4 * a; vSel = mode == 3 ? 1. : 0.;
  if(vAlpha == 0.){ gl_Position = AWAY; return; }
  vWorld = aPos.xyz * uStep + uMin; vWorld.y += uLift[int(texelFetch(uInfo, cell(id), 0).g * 255. + .5)];
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vWorld, 1.); gl_Position.z -= .00006 * gl_Position.w;
}`;
const edgeFragment = `precision highp float; in vec3 vWorld; flat in float vAlpha; flat in float vSel; uniform vec3 uLine; out vec4 color; ${CUT}
void main(){ if(outside(vWorld)) discard; color = vec4(mix(uLine, vec3(.976, .004, .188), vSel), vAlpha); }`;

/* a segment joins point i with point i + 1; when their tags differ they belong to different bars and nothing is drawn */
const barVertex = `${COMMON}
in vec3 position; in vec4 aFrom, aTo; uniform float uPixel, uOrtho, uOpacity; uniform bool uPick; out vec3 vWorld, vNormal; flat out vec3 vColor; flat out float vId; flat out float vSel;
void main(){
  if(aFrom.w != aTo.w || aFrom.xyz == aTo.xyz){ gl_Position = AWAY; return; }
  float id = mod(aFrom.w, 32768.); vec4 s = texelFetch(uState, cell(int(id)), 0), info = texelFetch(uInfo, cell(int(id)), 0) * 255.; int mode = int(s.a * 255. + .5);
  if(mode == 0){ gl_Position = AWAY; return; }
  vec3 up = vec3(0., uLift[int(info.g + .5)], 0.), a = aFrom.xyz * uStep + uMin + up, b = aTo.xyz * uStep + uMin + up, along = normalize(b - a);
  vec3 side = normalize(cross(along, abs(along.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), over = cross(along, side);
  vec3 p = position.z < .5 ? a : b; float away = -(modelViewMatrix * vec4(p, 1.)).z;
  float r = max(info.r * .0005, uPixel * mix(max(away, 0.), 1., uOrtho) * (uPick ? 1.5 : uOpacity > .985 ? .02 : .42));   // never thinner than a pixel, or distant bars would flicker; true size when solid concrete hides them
  vNormal = side * position.x + over * position.y; vWorld = p + vNormal * r;
  vColor = s.rgb; vId = id; vSel = mode == 3 ? 1. : 0.; gl_Position = projectionMatrix * modelViewMatrix * vec4(vWorld, 1.);
}`;
const barFragment = `precision highp float; precision highp int;
in vec3 vWorld, vNormal; flat in vec3 vColor; flat in float vId; flat in float vSel; uniform bool uPick; uniform vec3 uEye; out vec4 color; ${CUT} ${ID}
void main(){
  if(outside(vWorld)) discard;
  if(uPick){ color = idColor(vId, 2.); return; }
  if(!gl_FrontFacing){ color = vec4(vColor * 1.05, 1.); return; }
  vec3 n = normalize(vNormal), l = normalize(vec3(.45, .8, .6));
  float d = max(dot(n, l), 0.), k = pow(max(dot(n, normalize(l + uEye)), 0.), 28.);
  color = vec4(vColor * (.5 + .1 * n.y + .55 * d + .12 * vSel) + .16 * k, 1.);
}`;

export function supported() {
  try { const c = document.createElement("canvas"); return !!c.getContext("webgl2") && typeof DecompressionStream === "function"; } catch (e) { return false; }
}

export class Scene3D {
  constructor(canvas, model, { calm = false } = {}) {
    this.model = model; this.canvas = canvas; this.calm = calm; this.lift = 0; this.liftTo = 0; this.spin = false; this.raf = 0; this.scale = this.moving = 1; this.flight = null; this.onFrame = () => {};
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", alpha: false });
    this.renderer.autoClear = false; this.renderer.info.autoReset = false;
    this.scene = new THREE.Scene(); this.persp = new THREE.PerspectiveCamera(38, 1, .1, 400); this.ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 400); this.camera = this.persp;
    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, { enableDamping: !calm, dampingFactor: .12, screenSpacePanning: true, minDistance: .4, autoRotateSpeed: 1.6 });
    this.controls.addEventListener("change", () => this.wake());
    this.controls.addEventListener("start", () => { this.flight = null; this.wake(); this.onTouch?.(); });
    const g = model.grid; this.min = new THREE.Vector3(...g.min); this.max = new THREE.Vector3(...g.max); this.box = new THREE.Box3(this.min, this.max);
    this.radius = this.box.getSize(new THREE.Vector3()).length() / 2; this.controls.maxDistance = this.radius * 8;
    this.cut = { lo: [0, 0, 0], hi: [1, 1, 1], on: false };
    const texture = (n) => { const t = new THREE.DataTexture(new Uint8Array(WIDE * Math.ceil(n / WIDE) * 4), WIDE, Math.ceil(n / WIDE)); t.needsUpdate = true; return t; };
    this.elState = texture(model.elements.length); this.elInfo = texture(model.elements.length); this.setState = texture(model.sets.length); this.setInfo = texture(model.sets.length);
    model.elements.forEach((e, i) => { this.elInfo.image.data[i * 4 + 1] = e[1]; });
    model.sets.forEach((s, i) => { this.setInfo.image.data[i * 4] = s[1]; this.setInfo.image.data[i * 4 + 1] = s[0] < 0 ? 0 : model.elements[s[0]][1]; });
    const same = this.shared = { uMin: { value: this.min }, uStep: { value: g.step }, uLift: { value: new Float32Array(FLOORS) }, uLo: { value: new THREE.Vector3() }, uHi: { value: new THREE.Vector3() }, uPick: { value: false },
      uOpacity: { value: 1 }, uGhost: { value: .06 }, uSelected: { value: .4 }, uCap: { value: new THREE.Vector3(.42, .2, .22) }, uLine: { value: new THREE.Vector3() }, uPixel: { value: 0 }, uOrtho: { value: 0 }, uEye: { value: new THREE.Vector3() } };
    this.material = (vertexShader, fragmentShader, info, state, more = {}, extra = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms: { ...same, uState: { value: state }, uInfo: { value: info }, ...extra }, ...more });
    this.watch = new ResizeObserver(() => this.resize()); this.watch.observe(canvas.parentElement);
    this.awake = () => { if (document.hidden) { cancelAnimationFrame(this.raf); this.raf = 0; } else this.wake(); };
    document.addEventListener("visibilitychange", this.awake);
    this.applyCut(); this.resize();
  }

  /* ---------- geometry ---------- */
  addConcrete({ position, index, edge }) {
    const n = this.model.elements.length, b = this.boxes = new Float32Array(n * 6), step = this.model.grid.step, min = this.min.toArray();
    for (let i = 0; i < n; i++) b.set([1e9, 1e9, 1e9, -1e9, -1e9, -1e9], i * 6);
    for (let i = 0; i < position.length; i += 4) { const o = position[i + 3] * 6; for (let k = 0; k < 3; k++) { const v = position[i + k] * step + min[k]; if (v < b[o + k]) b[o + k] = v; if (v > b[o + 3 + k]) b[o + 3 + k] = v; } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("aPos", new THREE.Uint16BufferAttribute(position, 4)); geo.setIndex(new THREE.BufferAttribute(index, 1));
    this.solid = new THREE.Mesh(geo, this.material(concreteVertex, concreteFragment, this.elInfo, this.elState, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }, { uSolidPass: { value: 1 } }));
    this.glass = new THREE.Mesh(geo, this.material(concreteVertex, concreteFragment, this.elInfo, this.elState, { transparent: true, depthWrite: false }, { uSolidPass: { value: 0 } }));
    const lines = new THREE.BufferGeometry(); lines.setAttribute("aPos", new THREE.Uint16BufferAttribute(edge, 4)); lines.setDrawRange(0, edge.length / 4);
    this.edges = new THREE.LineSegments(lines, this.material(edgeVertex, edgeFragment, this.elInfo, this.elState, { transparent: true, depthWrite: false }));
    [this.solid, this.edges, this.glass].forEach((m, i) => { m.frustumCulled = false; m.renderOrder = [0, 3, 2][i]; this.scene.add(m); });
    const size = Math.max(this.max.x - this.min.x, this.max.z - this.min.z) * 1.6, half = Math.ceil(size / 2 / 2) * 2, pts = [];
    for (let i = -half; i <= half; i += 2) pts.push(-half, 0, i, half, 0, i, i, 0, -half, i, 0, half);
    const grid = new THREE.BufferGeometry(); grid.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    this.ground = new THREE.LineSegments(grid, new THREE.LineBasicMaterial({ transparent: true, opacity: .5 })); this.ground.position.y = this.min.y - .02; this.scene.add(this.ground);
    this.wake();
  }
  addRebar({ bar }) {
    this.bars = bar; const n = this.model.sets.length, from = this.setFrom = new Uint32Array(n + 1); let last = -1;
    for (let i = 0; i < bar.length; i += 4) { const s = bar[i + 3] & 32767; if (s !== last) { from[s] = i; last = s; } } from[n] = bar.length;
    this.buffer = new THREE.InstancedInterleavedBuffer(bar.slice(), 4, 1); this.buffer.setUsage(THREE.DynamicDrawUsage);
    const tube = (sides) => {
      const p = [], ix = []; for (let e = 0; e < 2; e++) for (let k = 0; k < sides; k++) { const a = k / sides * Math.PI * 2; p.push(Math.cos(a), Math.sin(a), e); }
      for (let k = 0; k < sides; k++) { const a = k, b = (k + 1) % sides, c = a + sides, d = b + sides; ix.push(a, b, c, b, d, c); }
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
      g.setAttribute("aFrom", new THREE.InterleavedBufferAttribute(this.buffer, 4, 0)); g.setAttribute("aTo", new THREE.InterleavedBufferAttribute(this.buffer, 4, 4)); return g;
    };
    this.tubes = [tube(3), tube(8)];
    this.rebar = new THREE.Mesh(this.tubes[0], this.material(barVertex, barFragment, this.setInfo, this.setState, { side: THREE.DoubleSide })); this.rebar.frustumCulled = false; this.rebar.renderOrder = 1; this.rebar.visible = false; this.scene.add(this.rebar);      // hidden until paint() has set how many bars to draw
    this.shown = null;
  }
  /* element(i) and set(i) give [mode, r, g, b] */
  paint(element, set) {
    const write = (tex, n, f) => { const d = tex.image.data; for (let i = 0; i < n; i++) { const [m, r, g, b] = f(i); d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = b; d[i * 4 + 3] = m; } tex.needsUpdate = true; };
    write(this.elState, this.model.elements.length, element);
    if (this.rebar) {
      write(this.setState, this.model.sets.length, set);
      const d = this.setState.image.data, key = this.model.sets.map((_, i) => (d[i * 4 + 3] ? 1 : 0)).join("");
      if (key !== this.shown) {                    // only visible bars are sent to the graphics card
        this.shown = key; let at = 0; const out = this.buffer.array;
        for (let i = 0; i < key.length; i++) if (key[i] === "1") { const part = this.bars.subarray(this.setFrom[i], this.setFrom[i + 1]); out.set(part, at); at += part.length; }
        this.buffer.clearUpdateRanges(); if (at) this.buffer.addUpdateRange(0, at); this.buffer.needsUpdate = true;
        for (const t of this.tubes) t.instanceCount = Math.max(0, at / 4 - 1); this.rebar.visible = at > 0;
      }
    }
    this.wake();
  }
  theme(light) {
    const bg = light ? 0xeeedeb : 0x101012; this.renderer.setClearColor(bg, 1); this.shared.uLine.value.setScalar(light ? .1 : .92);
    this.shared.uCap.value.set(...(light ? [.72, .36, .38] : [.5, .2, .23])); if (this.ground) { this.ground.material.color.set(light ? 0xd4d2ce : 0x242428); } this.wake();
  }

  /* ---------- section and separated floors ---------- */
  top() { return this.max.y + this.liftTo * (this.model.floors.length - 1); }
  applyCut() {
    const lo = [this.min.x, this.min.y, this.min.z], hi = [this.max.x, this.max.y + this.lift * (this.model.floors.length - 1), this.max.z], c = this.cut, pad = .02;
    this.shared.uLo.value.set(...lo.map((v, k) => (c.lo[k] <= 0 ? -1e6 : v + (hi[k] - v) * c.lo[k])));
    this.shared.uHi.value.set(...hi.map((v, k) => (c.hi[k] >= 1 ? 1e6 : lo[k] + (v - lo[k]) * c.hi[k])));
    if (!this.frameBox) { this.frameBox = new THREE.Box3Helper(new THREE.Box3(), 0xf90130); this.frameBox.material.transparent = true; this.frameBox.material.opacity = .7; this.scene.add(this.frameBox); }
    this.frameBox.visible = c.on; this.frameBox.box.min.set(...lo.map((v, k) => v + (hi[k] - v) * c.lo[k] - (c.lo[k] <= 0 ? pad : 0))); this.frameBox.box.max.set(...hi.map((v, k) => lo[k] + (v - lo[k]) * c.hi[k] + (c.hi[k] >= 1 ? pad : 0)));
    this.wake();
  }
  explode(metres, now) { this.liftTo = metres; if (now || this.calm) this.setLift(metres); this.wake(); }
  setLift(v) { this.lift = v; const u = this.shared.uLift.value; for (let i = 0; i < FLOORS; i++) u[i] = i * v; this.applyCut(); }

  /* ---------- camera ---------- */
  boxOf(list) {
    const box = new THREE.Box3(), b = this.boxes;
    for (const i of list) { const up = this.model.elements[i][1] * this.liftTo; box.min.min(new THREE.Vector3(b[i * 6], b[i * 6 + 1] + up, b[i * 6 + 2])); box.max.max(new THREE.Vector3(b[i * 6 + 3], b[i * 6 + 4] + up, b[i * 6 + 5])); }
    return box.isEmpty() ? this.box.clone().setFromPoints([this.min, new THREE.Vector3(this.max.x, this.top(), this.max.z)]) : box;
  }
  look(dir, box, { now = false, pad = 1.04, ms = 900, below = 76 } = {}) {
    const c = box.getCenter(new THREE.Vector3()), d = dir ? new THREE.Vector3(...dir).normalize() : this.camera.position.clone().sub(this.controls.target).normalize();
    /* the distance and centre at which the eight corners fit the free part of the picture, above the toolbar */
    const right = new THREE.Vector3(0, 1, 0).cross(d); if (right.lengthSq() < 1e-6) right.set(1, 0, 0); right.normalize(); const up = d.clone().cross(right), bar = Math.min(.25, below / this.size[1]), th = Math.tan(this.persp.fov * Math.PI / 360), tw = th * this.persp.aspect, p = new THREE.Vector3(); let dist = .5;
    const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => p.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(c).clone()).map((q) => [q.dot(right), q.dot(up), q.dot(d)]); let sx = 0, sy = 0;
    for (let k = 0; k < 6; k++) {
      dist = Math.max(.5, ...corners.map(([x, y, z]) => z + Math.max(Math.abs(x - sx) / tw, Math.abs(y - sy) / (th * (1 - bar)))));
      const u = corners.map(([x, , z]) => (x - sx) / (dist - z)), v = corners.map(([, y, z]) => (y - sy) / (dist - z)); sx += (Math.max(...u) + Math.min(...u)) / 2 * dist * .8; sy += (Math.max(...v) + Math.min(...v)) / 2 * dist * .8;
    }
    c.addScaledVector(right, sx).addScaledVector(up, sy - th * bar * dist * pad);
    dist = Math.max(dist * pad, 1.2); const to = c.clone().addScaledVector(d, dist);
    if (now || this.calm) { this.controls.target.copy(c); this.camera.position.copy(to); this.fitOrtho(); this.controls.update(); this.flight = null; this.wake(); return; }
    this.flight = { t0: performance.now(), ms, c0: this.controls.target.clone(), c1: c, d0: this.dist(), d1: dist, q0: this.camera.position.clone().sub(this.controls.target).normalize(), q1: d }; this.wake();
  }
  dist() { return this.camera === this.ortho ? this.ortho.userData.dist / this.ortho.zoom : this.camera.position.distanceTo(this.controls.target); }
  fitOrtho(dist = this.camera.position.distanceTo(this.controls.target)) {
    const h = dist * Math.tan(this.persp.fov * Math.PI / 360), a = this.persp.aspect; Object.assign(this.ortho, { left: -h * a, right: h * a, top: h, bottom: -h, zoom: 1 }); this.ortho.userData.dist = dist; this.ortho.updateProjectionMatrix();
  }
  setOrtho(on) {
    const from = this.camera, to = on ? this.ortho : this.persp; if (from === to) return;
    const dir = from.position.clone().sub(this.controls.target).normalize(), dist = this.dist(); to.position.copy(this.controls.target).addScaledVector(dir, dist); this.camera = to; this.controls.object = to; if (on) this.fitOrtho(dist); this.flight = null; this.controls.update(); this.wake();
  }
  direction() { return this.camera.position.clone().sub(this.controls.target).normalize(); }

  /* ---------- what is under the pointer ---------- */
  pick(x, y, barsOnly) {
    const r = this.canvas.getBoundingClientRect(), w = Math.round(r.width), h = Math.round(r.height), px = new Uint8Array(4);
    this.spot ||= new THREE.WebGLRenderTarget(1, 1); this.planes(); const list = [this.solid, this.glass], hide = [this.edges, this.ground, this.frameBox].map((o) => [o, o?.visible]);
    hide.forEach(([o]) => { if (o) o.visible = false; }); if (barsOnly) list.forEach((m) => { m.visible = false; });
    this.glass.material.blending = THREE.NoBlending; this.glass.material.depthWrite = true; this.shared.uPick.value = true;
    this.camera.setViewOffset(w, h, Math.floor(x - r.left), Math.floor(y - r.top), 1, 1); const clear = this.renderer.getClearColor(new THREE.Color()).clone();
    this.renderer.setRenderTarget(this.spot); this.renderer.setClearColor(0, 0); this.renderer.clear(); this.renderer.render(this.scene, this.camera); this.renderer.readRenderTargetPixels(this.spot, 0, 0, 1, 1, px);
    this.renderer.setRenderTarget(null); this.renderer.setClearColor(clear, 1); this.camera.clearViewOffset(); this.shared.uPick.value = false; this.glass.material.blending = THREE.NormalBlending; this.glass.material.depthWrite = false;
    hide.forEach(([o, v]) => { if (o) o.visible = v; }); list.forEach((m) => { m.visible = true; });
    const id = px[0] + px[1] * 256; return px[2] === 1 ? { element: id } : px[2] === 2 ? { set: id, element: this.model.sets[id][0] } : null;
  }

  /* ---------- drawing, only when something changes ---------- */
  resize() {
    const p = this.canvas.parentElement, w = Math.max(1, p.clientWidth), h = Math.max(1, p.clientHeight);
    this.size = [w, h]; this.persp.aspect = w / h; this.persp.updateProjectionMatrix(); if (this.ortho.userData.dist) { const z = this.ortho.zoom, d = this.ortho.userData.dist; this.fitOrtho(d); this.ortho.zoom = z; this.ortho.updateProjectionMatrix(); }
    this.ratio(); this.draw();
  }
  ratio() { const full = Math.min(devicePixelRatio || 1, 2); this.renderer.setPixelRatio(full * this.scale); this.renderer.setSize(...this.size, false); }
  planes() {
    const cam = this.camera, far = cam.position.distanceTo(this.controls.target), reach = this.radius * 1.5 + this.lift * this.model.floors.length + 4;
    if (cam === this.persp) { const c = new THREE.Vector3((this.min.x + this.max.x) / 2, (this.min.y + this.top()) / 2, 0), d = cam.position.distanceTo(c); cam.near = Math.max(.04, d - reach); cam.far = d + reach * 2; } else { cam.near = -reach * 3; cam.far = far + reach * 3; }
    cam.updateProjectionMatrix();
    const h = this.size[1]; this.shared.uOrtho.value = cam === this.ortho ? 1 : 0; this.shared.uPixel.value = cam === this.ortho ? 2 * this.ortho.top / this.ortho.zoom / h : 2 * Math.tan(cam.fov * Math.PI / 360) / h; this.shared.uEye.value.copy(this.direction());
    if (this.rebar) { const near = this.shared.uPixel.value * (cam === this.ortho ? 1 : this.dist()); this.rebar.geometry = this.tubes[.007 / near > 1.6 ? 1 : 0]; }
  }
  wake() { if (!this.raf && !document.hidden && !this.gone) this.raf = requestAnimationFrame((t) => this.frame(t)); }
  frame(now) {
    this.raf = 0; if (this.gone) return; let more = false; const f = this.flight, gap = now - (this.last || 0); this.last = now;
    if (f) {
      const k = Math.min(1, (now - f.t0) / f.ms), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2, a = Math.acos(THREE.MathUtils.clamp(f.q0.dot(f.q1), -1, 1)), d = f.q0.clone();
      if (a > .001 && a < 3.13) d.multiplyScalar(Math.sin((1 - e) * a) / Math.sin(a)).addScaledVector(f.q1, Math.sin(e * a) / Math.sin(a)); else d.lerp(f.q1, e).normalize();
      const dist = f.d0 * (f.d1 / f.d0) ** e; this.controls.target.lerpVectors(f.c0, f.c1, e); this.camera.position.copy(this.controls.target).addScaledVector(d, dist); if (this.camera === this.ortho) this.fitOrtho(dist);
      if (k === 1) this.flight = null; more = true;
    }
    if (Math.abs(this.liftTo - this.lift) > .002) { this.setLift(this.lift + (this.liftTo - this.lift) * Math.min(1, gap > 100 ? .16 : gap * .009)); more = true; } else if (this.lift !== this.liftTo) this.setLift(this.liftTo);
    this.controls.autoRotate = this.spin; more = this.controls.update() || more || this.spin;
    /* slower devices draw fewer pixels while moving and the full picture at rest */
    if (more && gap < 250) { this.slow = (this.slow || 16) * .85 + gap * .15; if (this.slow > 34 && this.moving > .5) { this.moving = Math.max(.5, this.moving - .15); this.slow = 24; } }
    if (more && this.scale !== this.moving) { this.scale = this.moving; this.ratio(); }
    clearTimeout(this.rest); if (more) this.wake(); if (this.scale < 1) this.rest = setTimeout(() => { if (this.gone) return; this.scale = 1; this.ratio(); this.draw(); }, 220);
    this.draw();
  }
  draw() { if (this.gone || !this.solid) return; this.planes(); this.renderer.info.reset(); this.renderer.clear(); this.renderer.render(this.scene, this.camera); this.onFrame(); }
  dispose() {
    this.gone = true; cancelAnimationFrame(this.raf); clearTimeout(this.rest); this.watch.disconnect(); document.removeEventListener("visibilitychange", this.awake); this.controls.dispose();
    this.scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); this.tubes?.forEach((t) => t.dispose()); [this.elState, this.elInfo, this.setState, this.setInfo, this.spot].forEach((t) => t?.dispose()); this.renderer.dispose();
  }
}
