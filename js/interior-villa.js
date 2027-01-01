/* ============================================================
   BASE Interior · the concept villa in real time
   One mesh per room and material (role). The light of day and night is
   rendered once and stored as pictures; colours and materials are live,
   so every style shows under the same honest light.
   ============================================================ */
import * as THREE from "three";
import { GLTFLoader } from "./../assets/vendor/three/GLTFLoader.js";
import { MeshoptDecoder } from "./../assets/vendor/three/meshopt_decoder.module.js";

const V = document.documentElement.dataset.models || new URL(import.meta.url).search, EYE = 1.55, SHEET = 40, RANGE = 4;
const ROOMS = {   /* plan box x0 x1 y0 y1 in metres, floor, name, where to stand, where to look */
  hall: [[0, 9, 0, 6.3], 0, ["Entrance hall", "صالة المدخل"], [1.0, 3.9], [6.6, 2.6, 1.7]],
  living: [[0, 9, 6.3, 14], 0, ["Living room", "صالة المعيشة"], [1.15, 7.0], [6.2, 11.4, 2.2]],
  diwaniya: [[-8.2, 0, 0, 6], 0, ["Diwaniya", "الديوانية"], [-.9, 2.9], [-7, 3.1, 1.45]],
  dining: [[9, 15.3, 7.8, 14], 0, ["Dining room", "غرفة الطعام"], [9.75, 8.6], [13.3, 11.8, 1.3]],
  kitchen: [[9, 15.3, 2.2, 7.8], 0, ["Kitchen", "المطبخ"], [9.9, 7.0], [13.3, 3.4, 1.25]],
  bedroom: [[9, 15.3, 6.5, 14], 1, ["Master bedroom", "غرفة النوم الرئيسية"], [9.95, 7.5], [14.3, 11.2, 1.1]],
  wardrobe: [[11.1, 15.3, 1, 6.5], 1, ["Walk-in wardrobe", "غرفة الملابس"], [13.15, 6.2], [13.2, 2, 1.3]]
};
const MEAN = { boucle:[.502, .48, .444], concrete:[.469, .441, .398], dark:[.036, .023, .016], fabric:[.547, .523, .483], floor:[.516, .447, .36], marble:[.574, .506, .424], oak:[.356, .207, .092], rug:[.467, .442, .405], terracotta:[.483, .223, .11], trav:[.562, .469, .343], travfloor:[.616, .53, .409], walnut:[.162, .081, .041], wood:[.241, .205, .178] };
const SIZE = { boucle:.6, concrete:3, dark:2.4, fabric:.5, floor:3, marble:3, oak:2.4, rug:1.6, terracotta:2.4, trav:2.4, travfloor:2.4, walnut:2.4, wood:2 };
/* finishes: [name en, name ar, swatch, tile, colour or null for the tile's own, roughness] */
const PICK = {
  wall: { name:["Walls", "الجدران"], roles:["wall"], list:[["Warm plaster", "جص دافئ", "#cdc2b2", "concrete", "#cdc2b2", .85], ["Soft white", "أبيض ناعم", "#e9e4da", "", "#e9e4da", .8], ["Clay", "طيني", "#b98e73", "concrete", "#b98e73", .9], ["Sage", "أخضر مريمي", "#8f9784", "", "#8f9784", .85], ["Travertine", "ترافرتين", "#d2bd9c", "trav", null, .5], ["Deep brown", "بني عميق", "#4b3d34", "concrete", "#4b3d34", .8]] },
  floor: { name:["Floor", "الأرضية"], roles:["floor", "oak"], list:[["Cream marble", "رخام كريمي", "#cfc0a8", "floor", null, .16], ["Travertine", "ترافرتين", "#d8cab4", "travfloor", null, .42], ["Natural oak", "بلوط طبيعي", "#b38c60", "oak", null, .42], ["Walnut", "جوز", "#6d4c36", "walnut", null, .38], ["Terracotta", "طين محروق", "#bf825a", "terracotta", null, .6]] },
  wood: { name:["Woodwork", "الأعمال الخشبية"], roles:["wood"], list:[["Walnut", "جوز", "#70503a", "wood", "#70503a", .4], ["Natural oak", "بلوط طبيعي", "#b18a5f", "wood", "#b18a5f", .45], ["Pale ash", "دردار فاتح", "#cdb694", "wood", "#cdb694", .5], ["Smoked", "مدخّن", "#33281f", "wood", "#33281f", .4], ["Ivory lacquer", "لاكيه عاجي", "#e3dccf", "", "#e3dccf", .3]] },
  cloth: { name:["Upholstery", "أقمشة الجلسات"], roles:["sofa", "linen"], list:[["Ivory bouclé", "بوكليه عاجي", "#d3c9b9", "boucle", "#d3c9b9", 1], ["Sand linen", "كتان رملي", "#bba586", "fabric", "#bba586", 1], ["Camel velvet", "مخمل جملي", "#a06f43", "fabric", "#a06f43", .8], ["Olive", "زيتوني", "#6d6f4f", "fabric", "#6d6f4f", 1], ["Rust", "صدئي", "#8a4a30", "fabric", "#8a4a30", 1], ["Charcoal", "فحمي", "#3d3b39", "fabric", "#3d3b39", 1]] },
  stone: { name:["Feature stone", "الحجر"], roles:["marble"], list:[["Veined cream", "كريمي بعروق", "#d9cfc1", "marble", null, .14], ["Dark marble", "رخام داكن", "#2c2320", "dark", null, .12], ["Travertine", "ترافرتين", "#cfbfa6", "trav", null, .45], ["White", "أبيض", "#efece6", "marble", "#efece6", .14]] }
};
const STYLES = [   /* name, wall floor wood cloth stone, chair, curtains, rug, metal */
  [["Contemporary luxury", "فخامة معاصرة"], [0, 0, 0, 0, 0], "#7c614b", "#bcae9a", "#cfc4b3", "#b18d5c"],
  [["Modern minimalist", "بسيط حديث"], [1, 1, 4, 0, 3], "#8f8a82", "#e4dfd6", "#dcd8d0", "#2b2a29"],
  [["Mediterranean", "متوسطي"], [1, 4, 1, 1, 2], "#b3673f", "#e6dcc8", "#d9c8a8", "#7a5c3a"],
  [["Modern classical", "كلاسيكي حديث"], [3, 0, 3, 0, 1], "#57685f", "#a98660", "#cabfae", "#c09a58"],
  [["Japandi", "جاباندي"], [1, 2, 2, 1, 2], "#4a3a2c", "#d8ccb8", "#cfc3ae", "#2b2622"],
  [["Warm modern", "حديث دافئ"], [2, 3, 0, 4, 2], "#6b4630", "#a98b70", "#b99f84", "#8c6a44"]
];
/* the same contrast as the rendered pictures: the picture curve of the renderer, a little deeper and with its colour kept */
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace("color = agxDefaultContrastApprox( color );", "color = agxDefaultContrastApprox( color ); color = pow( max( color, 0. ), vec3( 1.16 ) ); color = mix( vec3( dot( color, vec3( .2126, .7152, .0722 ) ) ), color, 1.22 );");
const T = (p, ar) => p[ar ? 1 : 0];
const lin = (hex) => new THREE.Color(hex);

export async function open(box, base, ar, progress, track) {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const phone = Math.min(screen.width, screen.height) < 700, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = el("canvas"); canvas.tabIndex = 0; canvas.setAttribute("aria-label", ar ? "الفيلا ثلاثية الأبعاد: اسحب للنظر، وانقر للمشي" : "The villa in 3D: drag to look, tap to walk");
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  gl.setPixelRatio(Math.min(devicePixelRatio || 1, phone ? 1.6 : 1.75)); gl.toneMapping = THREE.AgXToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, .05, 90), pm = new THREE.PMREMGenerator(gl);

  /* ---------- files ---------- */
  const bitmap = async (name, small) => {
    const r = await fetch(base + name + V); if (!r.ok) throw Error(name + " " + r.status); const b = await r.blob();
    let p = await createImageBitmap(b, { colorSpaceConversion: "none", premultiplyAlpha: "none" });
    if (small && phone) p = await createImageBitmap(p, { resizeWidth: p.width >> 1, resizeHeight: p.height >> 1, resizeQuality: "high" });
    return p;
  };
  const texture = (p, srgb) => { const t = new THREE.Texture(p); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t; };
  let got = 0; const part = (n) => { got += n; progress(Math.min(.99, got)); };
  const keys = Object.keys(ROOMS), sets = {};
  const light = async (mode, step) => {
    if (sets[mode]) return sets[mode];
    const s = { maps: {}, env: {} };
    await Promise.all([...keys.map(async (r) => { const t = texture(await bitmap(r + "-" + mode + ".webp", true)); t.channel = 1; s.maps[r] = t; part(step); }),
      (async () => {
        const p = await bitmap("room-" + mode + ".webp"), c = new OffscreenCanvas(p.width, p.height), x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(p, 0, 0);
        const w = p.width, h = p.height / keys.length;
        keys.forEach((r, i) => {
          const d = x.getImageData(0, i * h, w, h).data, f = new Uint16Array(w * h * 4);
          for (let y = 0; y < h; y++) for (let k = 0; k < w; k++) { const a = (y * w + k) * 4, b = ((h - 1 - y) * w + k) * 4; for (let q = 0; q < 3; q++) f[b + q] = THREE.DataUtils.toHalfFloat((d[a + q] / 255) ** 2 * 16); f[b + 3] = 15360; }
          const t = new THREE.DataTexture(f, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; s.env[r] = pm.fromEquirectangular(t).texture; t.dispose();
        }); part(step);
      })(),
      (async () => { const t = texture(await bitmap("garden-" + mode + ".webp")); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; s.garden = t; part(step); })()]);
    return sets[mode] = s;
  };
  const model = async () => {
    const r = await fetch(base + "villa.glb" + V); if (!r.ok) throw Error("villa " + r.status);
    const total = 5.3e6, rd = r.body.getReader(), all = []; for (;;) { const { done, value } = await rd.read(); if (done) break; all.push(value); part(value.length / total * .5); }
    const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); return l.parseAsync(await new Blob(all).arrayBuffer(), "");
  };
  const tiles = {};
  const tile = (n) => tiles[n] = tiles[n] || bitmap("t-" + n + ".webp").then((p) => { const t = texture(p, true), k = SHEET / SIZE[n]; t.wrapS = t.wrapT = /oak|walnut|terra|travf/.test(n) ? THREE.RepeatWrapping : THREE.MirroredRepeatWrapping; t.repeat.set(k, -k); t.updateMatrix(); return t; });
  const [file, nav, first] = await Promise.all([model(), fetch(base + "nav.json" + V).then((r) => r.json()), light("day", .05)]);

  /* ---------- materials ---------- */
  const mats = {};
  const lit = (m) => {     /* stored light: squared, in units of the picture; the room reflection stays, its diffuse part is already in the light */
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace("#include <lights_fragment_maps>", THREE.ShaderChunk.lights_fragment_maps.replace("lightMapTexel.rgb * lightMapIntensity", "lightMapTexel.rgb * lightMapTexel.rgb * lightMapIntensity").replace("iblIrradiance += getIBLIrradiance( geometryNormal );", ""));
    }; m.customProgramCacheKey = () => "lit"; m.lightMapIntensity = RANGE * Math.PI; return m;
  };
  const META = { brass: ["#b18d5c", .27], bronze: ["#4f4136", .38], gold: [null, .28], mirror: ["#f3f2ef", .02] };
  const make = (role) => {
    if (role === "glow") return new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(5, 5, 5) });
    if (role === "glass") return new THREE.MeshStandardMaterial({ color: "#fff", roughness: .03, transparent: true, opacity: .1, side: THREE.DoubleSide, depthWrite: false });
    if (role === "leaf") return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: THREE.DoubleSide });
    if (role === "shade") return lit(new THREE.MeshStandardMaterial({ color: "#fff1da", roughness: .9, emissive: "#ffd9a8", emissiveIntensity: .55, side: THREE.DoubleSide }));
    if (role === "sheer") return lit(new THREE.MeshStandardMaterial({ color: "#f5f1e9", roughness: 1, transparent: true, opacity: .62, side: THREE.DoubleSide, depthWrite: false }));
    if (META[role]) return lit(new THREE.MeshStandardMaterial({ color: META[role][0] || "#fff", vertexColors: !META[role][0], roughness: META[role][1], metalness: 1 }));
    return lit(new THREE.MeshStandardMaterial({ color: role === "black" ? "#1c1a19" : role === "ceil" ? "#ebe6de" : "#fff", vertexColors: /misc|cloth|timber/.test(role), roughness: role === "black" ? .4 : .8, side: role === "drape" || role === "cloth" ? THREE.DoubleSide : THREE.FrontSide }));
  };
  const world = new THREE.Group(); scene.add(world); const solid = [];
  file.scene.updateMatrixWorld(true);
  file.scene.traverse((o) => { if (!o.isMesh) return; const [room, role] = o.name.split("__"), key = room + "__" + role; if (!role) return; const m = mats[key] = mats[key] || make(role); m.userData = { room, role }; o.material = m; if (role === "glass" || role === "sheer") o.renderOrder = 2; else solid.push(o); });
  world.add(file.scene);
  /* the garden, seen from inside through a round picture */
  const garden = new THREE.Mesh(new THREE.SphereGeometry(34, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { map: { value: null } }, vertexShader: "varying vec3 w; void main(){ w = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: "uniform sampler2D map; varying vec3 w; void main(){ vec3 d = normalize(w); vec4 t = texture2D(map, vec2(atan(d.z, d.x) * .15915494 + .5, .5 - asin(clamp(d.y, -1., 1.)) * .31830989)); gl_FragColor = vec4(t.rgb * t.rgb * 8., 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" })); garden.position.set(4.5, 1.6, -9); garden.renderOrder = -1; scene.add(garden);

  const paint = async (role, tileName, hex, rough) => {
    const t = tileName ? await tile(tileName) : null;
    for (const k in mats) if (mats[k].userData.role === role) { const m = mats[k]; if (!!m.map !== !!t) m.needsUpdate = true; m.map = t; if (hex) { m.color.set(hex); if (t) { const q = MEAN[tileName]; m.color.r /= q[0]; m.color.g /= q[1]; m.color.b /= q[2]; } } else m.color.set("#fff"); m.roughness = rough; }
  };
  const state = { mode: "day", style: 0, pick: {} };
  const choose = async (group, i) => { state.pick[group] = i; const f = PICK[group].list[i]; await Promise.all(PICK[group].roles.map((r) => paint(r, r === "linen" && f[3] === "boucle" ? "fabric" : f[3], f[4], f[5]))); ui(); draw(); };
  const style = async (i) => {
    state.style = i; const s = STYLES[i]; await Promise.all([...Object.keys(PICK).map((g, k) => choose(g, s[1][k])), paint("chair", "fabric", s[2], .85), paint("drape", "fabric", s[3], 1), paint("rug", "rug", s[4], 1), paint("trav", "trav", null, .5), paint("dark", "dark", null, .15)]);
    for (const k in mats) if (mats[k].userData.role === "brass") mats[k].color.set(s[5]); ui(); draw();
  };
  const sky = (mode) => { const s = sets[mode]; state.mode = mode; for (const k in mats) { const m = mats[k], r = m.userData.room; if (m.isMeshBasicMaterial) continue; m.envMap = s.env[r]; m.envMapIntensity = 1; if (!/leaf|glass/.test(m.userData.role)) m.lightMap = s.maps[r]; } garden.material.uniforms.map.value = s.garden; gl.toneMappingExposure = mode === "day" ? 1.5 : 1.9; ui(); draw(); };

  /* ---------- where one can walk ---------- */
  const bits = nav.free.map((b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0))), W = nav.w, H = nav.h, G = nav.g;
  const at = { x: 0, y: 0, f: 0, yaw: 0, pitch: 0 }; let path = [], dragging = null, keysDown = new Set(), turn = null, dirty = true, running = 0, last = 0, here = "";
  const cell = (x, y) => [Math.floor((x - nav.x) / G), Math.floor((y - nav.y) / G)], free = (i, j, f) => { if (i < 0 || j < 0 || i >= W || j >= H) return false; const k = j * W + i; return bits[f][k >> 3] >> (7 - (k & 7)) & 1; };
  const open_ = (x, y) => { const c = cell(x, y); return free(c[0], c[1], at.f); };
  const nearest = (x, y, f, reach = 25) => { const [a, b] = cell(x, y); let best = null, d = 1e9; for (let j = b - reach; j <= b + reach; j++) for (let i = a - reach; i <= a + reach; i++) { const q = (i - a) ** 2 + (j - b) ** 2; if (q < d && free(i, j, f)) { d = q; best = [i, j]; } } return best; };
  const sees = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2) || 1; for (let k = 0; k <= n; k++) if (!free(Math.round(a[0] + (b[0] - a[0]) * k / n), Math.round(a[1] + (b[1] - a[1]) * k / n), at.f)) return false; return true; };
  const walkTo = (x, y) => {
    const s = nearest(at.x, at.y, at.f), e = nearest(x, y, at.f); if (!s || !e) return; const from = new Int32Array(W * H).fill(-1), q = [s[1] * W + s[0]], goal = e[1] * W + e[0]; from[q[0]] = q[0];
    for (let h = 0; h < q.length && from[goal] < 0; h++) { const c = q[h], i = c % W, j = (c - i) / W; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const k = (j + b) * W + i + a; if (from[k] < 0 && free(i + a, j + b, at.f) && free(i + a, j, at.f) && free(i, j + b, at.f)) { from[k] = c; q.push(k); } } }
    if (from[goal] < 0) return; const way = []; for (let c = goal; ; c = from[c]) { way.push([c % W, Math.floor(c / W)]); if (from[c] === c) break; } way.reverse();
    path = []; for (let i = 0; i < way.length - 1;) { let j = way.length - 1; while (j > i + 1 && !sees(way[i], way[j])) j--; path.push([nav.x + (way[j][0] + .5) * G, nav.y + (way[j][1] + .5) * G]); i = j; } turn = null; draw();
  };
  const where = () => { let b = "hall", d = 1e9; for (const r in ROOMS) { const [q, f] = ROOMS[r]; if (f !== at.f) continue; const e = Math.max(q[0] - at.x, at.x - q[1], q[2] - at.y, at.y - q[3], 0); if (e < d) { d = e; b = r; } } return b; };
  const go = (r) => { const q = ROOMS[r]; at.f = q[1]; const n = nearest(q[3][0], q[3][1], at.f); at.x = nav.x + (n[0] + .5) * G; at.y = nav.y + (n[1] + .5) * G; const dx = q[4][0] - at.x, dy = q[4][1] - at.y; at.yaw = Math.atan2(-dx, dy); at.pitch = Math.atan2(q[4][2] - EYE, Math.hypot(dx, dy)); path = []; veil(); draw(); };
  const veil = () => { if (calm || !canvas.animate) return; canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 650, easing: "ease-out" }); };
  const turnBy = (a, want) => { let d = want - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

  /* ---------- drawing: only when something moves ---------- */
  const draw = () => { dirty = true; if (!running) { last = performance.now(); running = requestAnimationFrame(step); } };
  const step = (n) => {
    running = 0; const dt = Math.min(.06, (n - last) / 1000); last = n; let more = false; const v = 1.9 * dt;
    const k = (a, b) => (keysDown.has(a) || keysDown.has(b) ? 1 : 0), fwd = k("ArrowUp", "KeyW") - k("ArrowDown", "KeyS"), side = k("KeyD", "KeyE") - k("KeyA", "KeyQ"), spin = k("ArrowLeft", "_") - k("ArrowRight", "_");
    if (fwd || side || spin) { path = []; at.yaw += spin * 1.5 * dt; const sx = -Math.sin(at.yaw) * fwd + Math.cos(at.yaw) * side, sy = Math.cos(at.yaw) * fwd + Math.sin(at.yaw) * side; if (open_(at.x + sx * v, at.y)) at.x += sx * v; if (open_(at.x, at.y + sy * v)) at.y += sy * v; more = true; }
    if (path.length) { let go_ = v; while (path.length && go_ > 0) { const p = path[0], dx = p[0] - at.x, dy = p[1] - at.y, d = Math.hypot(dx, dy); if (d <= go_) { at.x = p[0]; at.y = p[1]; go_ -= d; path.shift(); } else { at.x += dx / d * go_; at.y += dy / d * go_; go_ = 0; if (!dragging && d > .3) at.yaw += turnBy(at.yaw, Math.atan2(-dx, dy)) * Math.min(1, dt * 2.2); } } at.pitch += (0 - at.pitch) * Math.min(1, dt); more = true; }
    camera.position.set(at.x, nav.z[at.f] + EYE, -at.y); camera.rotation.set(at.pitch, at.yaw, 0, "YXZ");
    const r = where(); if (r !== here) { here = r; ui(); track("interior_villa_room", { room: keys.indexOf(r) + 1 }); }
    world.traverse((o) => { if (o.isMesh) { const q = ROOMS[o.material.userData.room]; o.visible = !q || q[1] === at.f || o.material.userData.room === "living" || o.material.userData.room === "hall" || at.y > 6; } });
    gl.render(scene, camera); dirty = false; if (more || dirty) running = requestAnimationFrame(step);
  };
  const fit = () => { const w = box.clientWidth, h = box.clientHeight; gl.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 76 : 60; camera.updateProjectionMatrix(); draw(); };

  /* ---------- hands ---------- */
  const ray = new THREE.Raycaster(), pt = new THREE.Vector2();
  canvas.addEventListener("pointerdown", (e) => { if (e.button) return; dragging = { x: e.clientX, y: e.clientY, id: e.pointerId, far: 0 }; canvas.setPointerCapture(e.pointerId); help.hidden = true; });
  canvas.addEventListener("pointermove", (e) => { if (!dragging || e.pointerId !== dragging.id) return; const dx = e.clientX - dragging.x, dy = e.clientY - dragging.y; dragging.far += Math.abs(dx) + Math.abs(dy); dragging.x = e.clientX; dragging.y = e.clientY; if (dragging.far < 5) return; const k = camera.fov * Math.PI / 180 / canvas.clientHeight * 1.2; at.yaw += dx * k; at.pitch = Math.max(-1.1, Math.min(1.1, at.pitch + dy * k)); draw(); });
  const up = (e) => {
    if (!dragging || e.pointerId !== dragging.id) return; const tap = dragging.far < 7 && e.type === "pointerup"; dragging = null; if (!tap) return;
    const q = canvas.getBoundingClientRect(); pt.set((e.clientX - q.left) / q.width * 2 - 1, 1 - (e.clientY - q.top) / q.height * 2); ray.setFromCamera(pt, camera); const hit = ray.intersectObjects(solid.filter((o) => o.visible), false)[0];
    if (hit) walkTo(hit.point.x - ray.ray.direction.x * .3, -hit.point.z + ray.ray.direction.z * .3);
  };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("keydown", (e) => { if (/^Arrow|^Key[WASDQE]$/.test(e.code) && !e.ctrlKey && !e.metaKey) { keysDown.add(e.code); e.preventDefault(); draw(); } if (e.code === "Escape") shut(); });
  canvas.addEventListener("keyup", (e) => keysDown.delete(e.code)); canvas.addEventListener("blur", () => keysDown.clear());

  /* ---------- controls ---------- */
  const bar = el("div", "in-v-rooms"), panel = el("div", "in-v-panel"), tools = el("div", "in-v-tools"), help = el("p", "in-v-help", phone ? (ar ? "اسحب للنظر حولك، وانقر على الأرض للمشي" : "Drag to look around. Tap the floor to walk.") : (ar ? "اسحب للنظر حولك، وانقر على الأرض للمشي، أو استخدم الأسهم" : "Drag to look around. Click the floor to walk, or use the arrow keys."));
  bar.setAttribute("role", "group"); bar.setAttribute("aria-label", ar ? "الغرف" : "Rooms"); panel.hidden = true; panel.id = "villa-finishes";
  const button = (host, text, fn, cls) => { const b = el("button", cls, text); b.type = "button"; b.addEventListener("click", fn); host.append(b); return b; };
  const roomB = {}; for (const r of keys) roomB[r] = button(bar, T(ROOMS[r][2], ar), () => go(r));
  const finB = button(tools, ar ? "الأسلوب والمواد" : "Style and materials", () => { panel.hidden = !panel.hidden; help.hidden = true; finB.setAttribute("aria-expanded", !panel.hidden); box.classList.toggle("open", !panel.hidden); }); finB.setAttribute("aria-expanded", "false"); finB.setAttribute("aria-controls", panel.id);
  const nightB = button(tools, "", async () => { const to = state.mode === "day" ? "night" : "day"; nightB.disabled = true; nightB.textContent = ar ? "لحظة" : "One moment"; try { await light(to, 0); veil(); sky(to); track("interior_villa_light", { mode: to }); } finally { nightB.disabled = false; ui(); } });
  const shut = () => { box.classList.remove("on", "open"); cancelAnimationFrame(running); running = 0; size.disconnect(); [canvas, bar, panel, tools, help].forEach((x) => x.remove()); for (const m in sets) { Object.values(sets[m].maps).forEach((t) => t.dispose()); Object.values(sets[m].env).forEach((t) => t.dispose()); sets[m].garden.dispose(); } solid.forEach((o) => o.geometry.dispose()); gl.dispose(); gl.forceContextLoss(); const b = box.querySelector("[data-enter]"); b.disabled = false; b.textContent = ar ? "ابدأ التجوّل" : "Start walking"; b.focus(); };
  button(tools, ar ? "إغلاق" : "Close", shut);
  const group = (title, cls) => { const f = el("fieldset", cls); f.append(el("legend", "", title)); const d = el("div"); f.append(d); panel.append(f); return d; };
  const styleB = [], styleBox = group(ar ? "الأسلوب" : "Style", "in-v-styles"); STYLES.forEach((s, i) => styleB.push(button(styleBox, T(s[0], ar), () => { style(i); track("interior_villa_style", { style: i + 1 }); })));
  const dots = {}; for (const g in PICK) { const d = group(T(PICK[g].name, ar)); dots[g] = PICK[g].list.map((f, i) => { const b = button(d, "", () => { choose(g, i); track("interior_villa_finish", { group: g, pick: i + 1 }); }, "dot"); b.style.setProperty("--c", f[2]); b.title = T(f, ar); b.setAttribute("aria-label", T(f, ar)); return b; }); }
  panel.append(el("p", "", ar ? "يتغيّر اللون والمادة، ويبقى التوزيع كما هو. الفيلا تصوّر تصميمي من بيس." : "Colours and materials change, the layout stays. This villa is a BASE design concept."));
  function ui() { for (const r in roomB) { roomB[r].setAttribute("aria-pressed", r === here); } styleB.forEach((b, i) => b.setAttribute("aria-pressed", i === state.style)); for (const g in dots) dots[g].forEach((b, i) => b.setAttribute("aria-pressed", i === state.pick[g])); nightB.textContent = state.mode === "day" ? (ar ? "عرض ليلي" : "See it at night") : (ar ? "عرض نهاري" : "See it by day"); if (roomB[here] && bar.scrollWidth > bar.clientWidth) { const b = roomB[here]; bar.scrollTo({ left: b.offsetLeft - bar.clientWidth / 2 + b.offsetWidth / 2, behavior: "smooth" }); } }
  sky("day"); await style(0); box.append(canvas, bar, tools, panel, help); box.classList.add("on");
  const size = new ResizeObserver(fit); size.observe(box); fit(); go("living"); progress(1); canvas.focus({ preventScroll: true }); void first;
  return { go, style, choose, sky, light, at, draw, close: shut };
}
