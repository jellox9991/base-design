/* ============================================================
   BASE · project view — one project's structure in the project window
   Every slab, column, beam, footing and RC wall of boq/models/<no>.js, in sun and sky light.
   One sun and four sky lights cast shadows. While the view is still they move over the whole
   sky and the frames are averaged, so shade gathers under slabs as it does outdoors.
   ============================================================ */
import * as THREE from "three";
import { OrbitControls } from "./../assets/vendor/three/OrbitControls.js";

/* same view and sun as the project pictures (tools/render_projects.py) */
const TALL = { "005": 1, "011": 1, "019": 1, "021": 1 };
const AZIMUTH = { "009": -62, "016": -58, "021": -40 };
const ROUNDS = 40, SKIES = 4;                       // 40 frames x 4 directions of sky
const HORIZON = new THREE.Color(.84, .72, .60), MIDDLE = new THREE.Color(.46, .59, .73), ZENITH = new THREE.Color(.10, .22, .46);
const GROUND = new THREE.Color(.40, .345, .285);

const NOISE = `
  varying vec3 vAt;
  float hash3(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float noise3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
/* cast concrete: clouding, run marks, formwork joints and tie holes, each fading out before it gets finer than a pixel */
const CONCRETE = `
  vec3 n0 = normalize(cross(dFdx(vAt), dFdy(vAt)) + 1e-12);
  float px = max(length(dFdx(vAt)), length(dFdy(vAt))), upright = 1. - smoothstep(.5, .7, abs(n0.y));
  float along = abs(n0.x) > abs(n0.z) ? vAt.z : vAt.x;
  float tone = .80 + .34 * (noise3(vAt * .35) * .5 + noise3(vAt * 2.2) * .3 + noise3(vAt * 14.) * .2 * (1. - smoothstep(.02, .08, px)));
  tone -= .06 * upright * smoothstep(.45, .85, noise3(vec3(along * 3.1, vAt.y * .22, 4.)));
  vec2 cell = vec2(fract(along / 1.22), fract(vAt.y / 2.44)), edge = min(cell, 1. - cell) * vec2(1.22, 2.44);
  float near1 = 1. - smoothstep(.012, .05, px);
  tone *= 1. - .24 * near1 * upright * (1. - smoothstep(.006, .006 + px * 1.5, min(edge.x, edge.y)));
  vec2 tie = abs(vec2(fract(along / .61) - .5, fract(vAt.y / 1.22) - .5)) * vec2(.61, 1.22);
  tone *= 1. - .45 * near1 * upright * (1. - smoothstep(.016, .016 + px * 1.5, length(tie)));
  diffuseColor.rgb *= tone;`;

const QUAD = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";

export class ProjectView {
  /* close: frame only what stands above the ground, so a basement does not make the building small */
  constructor(canvas, { still = false, close = false } = {}) {
    this.canvas = canvas; this.still = still; this.close = close;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, powerPreference: "high-performance" });
    if (!r.extensions.has("EXT_color_buffer_float") && !r.extensions.has("EXT_color_buffer_half_float")) {
      r.dispose();
      throw new Error("no half-float render targets");                  // the project picture stays
    }
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
    r.outputColorSpace = THREE.LinearSRGBColorSpace;                    // the last pass does the tone curve and sRGB
    const small = matchMedia("(pointer:coarse)").matches;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 1, 6000);
    this.sun = this.lamp(small ? 2048 : 4096, new THREE.Color(1, .80, .60), 4.5);
    this.skies = Array.from({ length: SKIES }, () => this.lamp(small ? 512 : 1024, new THREE.Color(), 1));
    this.scene.add(new THREE.HemisphereLight(new THREE.Color(.62, .62, .64), new THREE.Color(.62, .53, .44), .2));   // light that has bounced around inside
    this.material = new THREE.MeshLambertMaterial({ color: new THREE.Color(.55, .535, .51) });
    this.material.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = position;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\n" + NOISE).replace("#include <color_fragment>", "#include <color_fragment>\n" + CONCRETE);
    };
    this.addSite();

    const target = (type, depth, samples) => new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer: depth, samples, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.frame = target(THREE.HalfFloatType, true, 4);
    this.sum = target(THREE.HalfFloatType, false, 0);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.add = new THREE.ShaderMaterial({
      vertexShader: QUAD, depthTest: false, depthWrite: false, transparent: true,
      uniforms: { map: { value: null }, share: { value: 1 } },
      fragmentShader: "uniform sampler2D map; uniform float share; varying vec2 vUv; void main(){ gl_FragColor = vec4(min(texture2D(map, vUv).rgb, 30.), share); }",
    });
    this.show = new THREE.ShaderMaterial({
      vertexShader: QUAD, depthTest: false, depthWrite: false, uniforms: { map: { value: null } },
      fragmentShader: `uniform sampler2D map; varying vec2 vUv;
        vec3 film(vec3 x){ x *= .74; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
        void main(){
          vec3 c = film(texture2D(map, vUv).rgb);
          c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, 1.12);
          c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c));
          c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
          gl_FragColor = vec4(c, 1.);
        }`,
    });
    this.flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const c = this.controls = new OrbitControls(this.camera, canvas);
    c.enablePan = false; canvas.style.touchAction = "pan-y";          // on a phone, up and down still scrolls the window
    c.enableDamping = !still; c.dampingFactor = .14; c.rotateSpeed = .6;
    c.minPolarAngle = .25; c.maxPolarAngle = Math.PI / 2 - .012;
    c.addEventListener("change", () => { this.round = 0; });
    c.addEventListener("start", () => { this.turn = 0; });
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.round = 0; this.turn = 0; this.shown = 0; this.resize();
    canvas.addEventListener("webglcontextrestored", () => { this.round = 0; this.lit = false; });
    addEventListener("pagehide", (e) => { if (!e.persisted) this.dispose(); });
  }

  /* gives the graphics memory back */
  dispose() {
    this.scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); o.shadow?.map?.dispose(); });
    for (const x of [this.frame, this.sum, this.quad.geometry, this.add, this.show, this.renderer]) x.dispose();
  }

  lamp(size, colour, power) {
    const l = new THREE.DirectionalLight(colour, power);
    l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.bias = -.0004;
    this.scene.add(l, l.target);
    return l;
  }

  /* the open plot and the sky: made here, not part of any project */
  addSite() {
    const site = new THREE.Mesh(new THREE.CircleGeometry(3500, 96).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: GROUND }));
    site.receiveShadow = true; site.position.y = -.04;
    site.material.onBeforeCompile = (s) => {
      s.uniforms.uFar = { value: HORIZON };
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = position;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uFar;" + NOISE)
        .replace("#include <color_fragment>", "diffuseColor.rgb *= .90 + .12 * noise3(vAt * .09) + .08 * noise3(vAt * .7) + .06 * noise3(vAt * 5.);")
        .replace("#include <opaque_fragment>", "#include <opaque_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uFar, smoothstep(60., 1500., length(vViewPosition)));");
    };
    const dome = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 32), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: HORIZON }, b: { value: MIDDLE }, c: { value: ZENITH } },
      vertexShader: "varying vec3 vWay; void main(){ vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `uniform vec3 a, b, c; varying vec3 vWay; void main(){ float h = max(normalize(vWay).y, 0.);
        gl_FragColor = vec4(mix(mix(a, b, smoothstep(0., .17, h)), c, smoothstep(.12, .75, h)), 1.); }`,
    }));
    this.scene.add(site, dome);
  }

  /* model: the prepared data of boq/boq.js, els = [{ z0, z1, pts }] in metres */
  /* upTo: height in metres to build up to. mark: one kind of element in red. keep: leave the camera where it is */
  load(model, { grow = true, upTo = Infinity, mark = null, keep = false } = {}) {
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); }
    const upright = (e) => e.k === 1 || e.k === 4;
    const els = model.els.filter((e) => e.z1 > .05 && (upright(e) ? e.z0 < upTo - .6 : (e.z0 + e.z1) / 2 < upTo))
      .map((e) => (upright(e) && e.z1 > upTo ? { ...e, z1: upTo } : e)).sort((a, b) => a.z0 - b.z0 || a.z1 - b.z1);
    const at = [], normal = [], tint = [], tri = (n, ...p) => { for (const v of p) { at.push(v[0], v[2], -v[1]); normal.push(n[0], n[2], -n[1]); } };
    this.ends = [];
    let top = 0;
    els.forEach((e, i) => {
      // faces that share a plane fight over it, so each element shrinks by a different amount, under 15 mm
      const slip = .001 + (i * .618034 % 1) * .014, z0 = e.z0 + slip, z1 = e.z1 - slip;
      const ring = e.pts.map((p) => new THREE.Vector2(p[0] + slip * (e.cx > p[0] ? 1 : -1), p[1] + slip * (e.cy > p[1] ? 1 : -1)));
      if (THREE.ShapeUtils.isClockWise(ring)) ring.reverse();
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(ring, [])) {
        const [p, q, r] = [ring[a], ring[b], ring[c]];
        tri([0, 0, 1], [p.x, p.y, z1], [q.x, q.y, z1], [r.x, r.y, z1]);
        tri([0, 0, -1], [p.x, p.y, z0], [r.x, r.y, z0], [q.x, q.y, z0]);
      }
      ring.forEach((p, k) => {
        const q = ring[(k + 1) % ring.length], len = Math.hypot(q.x - p.x, q.y - p.y) || 1, n = [(q.y - p.y) / len, (p.x - q.x) / len, 0];
        tri(n, [p.x, p.y, z0], [q.x, q.y, z0], [q.x, q.y, z1]);
        tri(n, [p.x, p.y, z0], [q.x, q.y, z1], [p.x, p.y, z1]);
      });
      this.ends.push(at.length / 3);
      if (mark !== null) while (tint.length < at.length) tint.push(...(e.k === mark ? [1.5, .12, .16] : [1, 1, 1]));
      top = Math.max(top, z1);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
    if (mark !== null) g.setAttribute("color", new THREE.Float32BufferAttribute(tint, 3));
    if (this.material.vertexColors !== (mark !== null)) { this.material.vertexColors = mark !== null; this.material.needsUpdate = true; }
    g.computeBoundingBox();
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.scene.add(this.mesh);
    if (keep && this.box) { this.shown = 1; this.round = 0; this.lit = false; return; }
    this.outline = g.attributes.position;                 // the whole building: the frame stays the same when floors are taken off
    this.lit = false;
    this.box = g.boundingBox.clone(); this.box.min.y = 0;
    this.ball = this.box.getBoundingSphere(new THREE.Sphere());
    this.top = top; this.tall = !!TALL[model.no];
    this.angle = THREE.MathUtils.degToRad(AZIMUTH[model.no] ?? -50);
    this.shown = grow && !this.still ? 0 : 1; this.born = 0;
    this.place();
  }

  /* step back until every part of the building sits inside the frame */
  place() {
    if (!this.box) return;
    const { camera, box, top, tall } = this, a = this.angle, mid = box.getCenter(new THREE.Vector3());
    camera.fov = tall ? 30 : 27; camera.updateProjectionMatrix();
    const look = new THREE.Vector3(mid.x, top * (tall ? .5 : .42), mid.z), p = new THREE.Vector3();
    const corners = this.outline, v = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), h = v * camera.aspect;
    let d = 15;
    for (let fits = false; !fits && d < 3000; d *= 1.02) {
      camera.position.set(mid.x + Math.cos(a) * d, 1.7 + top * .3 + d * (tall ? .07 : .12), mid.z - Math.sin(a) * d);
      camera.lookAt(look); camera.updateMatrixWorld();
      fits = true;
      for (let i = 0; i < corners.count && fits; i += 7) {
        p.fromBufferAttribute(corners, i); if (this.close) p.y = Math.max(0, p.y);
        p.applyMatrix4(camera.matrixWorldInverse);
        fits = p.z < -1 && Math.abs(p.x) < -p.z * h * .92 && Math.abs(p.y) < -p.z * v * .88;
      }
    }
    const c = this.controls;
    c.target.copy(look); c.minDistance = d * .3; c.maxDistance = d * 1.5; c.update();
    const s = a - .95;
    this.sunWay = new THREE.Vector3(Math.cos(s), .62, -Math.sin(s)).normalize();
    this.round = 0; this.turn = 0;
  }

  spin(step) { this.turn += step * Math.PI / 4; if (this.still) { this.orbit(this.turn); this.turn = 0; } }
  orbit(angle) {
    const o = this.camera.position.clone().sub(this.controls.target).applyAxisAngle(this.camera.up, angle);
    this.camera.position.copy(this.controls.target).add(o); this.camera.lookAt(this.controls.target); this.round = 0;
  }

  resize() {
    const r = this.canvas.getBoundingClientRect(), w = Math.max(2, r.width), h = Math.max(2, r.height), dpr = Math.min(devicePixelRatio || 1, 2);
    if (w === this.w && h === this.h && dpr === this.dpr) return;
    this.w = w; this.h = h; this.dpr = dpr;
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false);
    this.frame.setSize(w * dpr | 0, h * dpr | 0); this.sum.setSize(w * dpr | 0, h * dpr | 0);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.place();
  }

  aim(light, way) {
    const { center, radius } = this.ball, cam = light.shadow.camera;
    light.target.position.copy(center); light.position.copy(center).addScaledVector(way, radius * 1.2);
    if (cam.right !== radius) {
      cam.left = cam.bottom = -radius; cam.right = cam.top = radius; cam.near = radius * .1; cam.far = radius * 14; cam.updateProjectionMatrix();
      light.shadow.normalBias = 1.6 * 2 * radius / light.shadow.mapSize.x;
    }
    light.target.updateMatrixWorld(); light.updateMatrixWorld();
  }

  /* directions spread evenly over the sky and, for a fifth of them, up from the lit ground */
  light(round) {
    const way = new THREE.Vector3(), total = this.skies.length;
    this.skies.forEach((l, k) => {
      const i = round * total + k, turn = ((i * .754877666 + k / total) % 1) * Math.PI * 2;
      const below = k === total - 1 && round % 5 !== 0 && round > 0;
      const u = round === 0 ? [.75, .45, .45, .45][k] : ((i * .569840291 + .37) % 1), up = below ? -Math.max(.12, u) : Math.max(.03, u);
      const flat = Math.sqrt(1 - up * up), a = round === 0 ? this.angle * -1 + [2.6, .5, -1.1, 4.0][k] : turn;
      way.set(Math.cos(a) * flat, up, Math.sin(a) * flat);
      if (below) l.color.copy(GROUND).multiplyScalar(.85);
      else l.color.copy(HORIZON).lerp(MIDDLE, Math.min(1, up / .2)).lerp(ZENITH, THREE.MathUtils.smoothstep(up, .15, .95) * .75);
      l.intensity = (below ? 2.2 : 2.6) * Math.PI / total;
      this.aim(l, way);
    });
    way.copy(this.sunWay);
    if (round) {                                          // the sun is a small disc, so far shadows soften
      const r = .011 * Math.sqrt((round * .618034) % 1), a = round * 2.39996;
      way.x += Math.cos(a) * r; way.y += Math.sin(a) * r; way.z += Math.sin(a * 1.7) * r * .6; way.normalize();
    }
    this.aim(this.sun, way);
    this.renderer.shadowMap.needsUpdate = true;
  }

  pass(material, target) {
    this.quad.material = material; this.renderer.setRenderTarget(target); this.renderer.render(this.quad, this.flat);
  }

  /* one animation frame; returns false when there is nothing left to draw */
  tick(now) {
    if (!this.mesh) return false;
    this.controls.update();
    if (Math.abs(this.turn) > .001) { const s = this.turn * .12; this.turn -= s; this.orbit(s); }
    if (this.shown < 1) {                                // it rises from the ground, element by element
      this.born ||= now;
      this.shown = Math.min(1, (now - this.born) / 1500); this.round = 0; this.lit = false;
      const n = Math.max(1, Math.round(this.ends.length * (1 - (1 - this.shown) ** 2)));
      this.mesh.geometry.setDrawRange(0, this.ends[n - 1]);
    }
    if (this.round >= ROUNDS) return false;
    const r = this.renderer, cam = this.camera, round = this.round;
    if (round || !this.lit) { this.light(round); this.lit = round === 0; }
    r.autoClear = true;
    const w = this.frame.width, h = this.frame.height;
    if (round) cam.setViewOffset(w, h, (round * .754877666) % 1 - .5, (round * .569840291) % 1 - .5, w, h); else cam.clearViewOffset();
    r.setRenderTarget(this.frame); r.render(this.scene, cam);
    cam.clearViewOffset();
    r.autoClear = false;
    // the quick first frame shows while the view moves; averaging starts over with the second
    this.add.uniforms.map.value = this.frame.texture; this.add.uniforms.share.value = round < 2 ? 1 : 1 / round;
    if (round < 1) this.show.uniforms.map.value = this.frame.texture;
    else {
      this.pass(this.add, this.sum);
      if (round < 6) { this.round++; return true; }      // too few directions yet: keep the quick frame up
      this.show.uniforms.map.value = this.sum.texture;
    }
    this.pass(this.show, null);
    if (this.shown >= 1 && Math.abs(this.turn) <= .001) this.round++;
    return true;
  }
}
