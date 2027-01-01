/* ============================================================
   BASE Interior · a made-to-measure piece, taken apart
   Two pieces built here from their real parts, in metres: a wardrobe and
   a sofa. The slider pulls them open, the swatches change the finish, and
   the drawing is made from the same numbers as the model.
   ============================================================ */
import * as THREE from "three";
import { OrbitControls } from "./../assets/vendor/three/OrbitControls.js";

const V = document.documentElement.dataset.models || new URL(import.meta.url).search;
const T = (p, ar) => p[ar ? 1 : 0];
/* wardrobe: overall size, panel, door gap. Sofa: overall size */
const R = { w: 2.4, h: 2.6, d: .6, t: .018, plinth: .08, bays: 3 }, S = { w: 2.6, h: .72, d: 1.0, arm: .24, seat: .42 };
const WOOD = [["Walnut", "جوز", "#70503a"], ["Natural oak", "بلوط طبيعي", "#b18a5f"], ["Pale ash", "دردار فاتح", "#cdb694"], ["Smoked", "مدخّن", "#3b2f26"], ["Ivory lacquer", "لاكيه عاجي", "#e3dccf"]];
const CLOTH = [["Ivory bouclé", "بوكليه عاجي", "#d3c9b9"], ["Sand linen", "كتان رملي", "#bba586"], ["Camel velvet", "مخمل جملي", "#a06f43"], ["Olive", "زيتوني", "#6d6f4f"], ["Charcoal", "فحمي", "#46433f"]];
const DOOR = [["Clear glass", "زجاج شفاف"], ["Bronze glass", "زجاج برونزي"], ["Wood", "خشب"]];

export async function open(piece, ar, track) {
  const view = piece.querySelector(".in-piece-view"), ui = piece.querySelector(".in-piece-ui"), base = piece.dataset.piece, still = view.querySelector("picture,img");
  const canvas = document.createElement("canvas"); canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", ar ? "قطعة أثاث ثلاثية الأبعاد يمكن تدويرها وتفكيكها" : "A piece of furniture in 3D that can be turned and pulled apart");
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true }); gl.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); gl.toneMapping = THREE.AgXToneMapping; gl.toneMappingExposure = 1.02; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color("#d9d1c6");
  /* a small photo studio for the reflections */
  const room = new THREE.Scene(), pane = (c, k, sx, sy, sz, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); room.add(m); };
  pane("#b9aea0", .55, 12, 7, 12, 0, 3, 0); pane("#fff3e2", 9, 3.4, .05, 2.4, -1, 6.2, 2); pane("#eef4ff", 5, .05, 4, 4, -5.8, 3, 2); pane("#ffe2bd", 4, .05, 3.4, 2, 5.8, 3, 3.4); const pm = new THREE.PMREMGenerator(gl); scene.environment = pm.fromScene(room, .03).texture;
  const sun = new THREE.DirectionalLight("#fff1de", 2.3); sun.position.set(-3, 5.5, 4.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -3, far: 16 }); sun.shadow.radius = 7; sun.shadow.bias = -.0004; sun.shadow.normalBias = .01; scene.add(sun);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(14, 48), new THREE.ShadowMaterial({ opacity: .3 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const camera = new THREE.PerspectiveCamera(30, 1.4, .1, 60), orbit = new OrbitControls(camera, canvas); orbit.enableZoom = false; orbit.enablePan = false; orbit.minPolarAngle = .6; orbit.maxPolarAngle = 1.56; orbit.addEventListener("change", () => draw());

  const load = (n, k, sx = 1, sy = 1) => new Promise((ok) => new THREE.TextureLoader().load(base + "t-" + n + ".webp" + V, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.repeat.set(sx / k, sy / k); t.anisotropy = 8; ok(t); }, undefined, () => ok(null)));
  const [tw, tf, tb] = await Promise.all([load("wood", 2), load("fabric", .5), load("boucle", .6)]);
  const M = (o) => new THREE.MeshStandardMaterial(o), setTint = (m, hex, q) => { m.color.set(hex); if (m.map) { m.color.r /= q[0]; m.color.g /= q[1]; m.color.b /= q[2]; } };
  const mat = { wood: M({ map: tw, roughness: .42 }), front: M({ map: tw, roughness: .4 }), inner: M({ color: "#cbb594", roughness: .6 }), steel: M({ color: "#c9c7c2", metalness: 1, roughness: .25 }), brass: M({ color: "#b18d5c", metalness: 1, roughness: .28 }), bronze: M({ color: "#4f4136", metalness: 1, roughness: .38 }), led: new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffd29a").multiplyScalar(3) }), glass: new THREE.MeshPhysicalMaterial({ color: "#fff", roughness: .03, transparent: true, opacity: .16, depthWrite: false, envMapIntensity: 1.6 }),
    pine: M({ color: "#c9a273", roughness: .7 }), web: M({ color: "#8c8372", roughness: 1 }), foam: M({ color: "#ead9a8", roughness: 1 }), fibre: M({ color: "#f4f1ea", roughness: 1 }), cloth: M({ map: tb, roughness: 1 }), rubber: M({ color: "#1b1a19", roughness: .6 }) };
  /* boxes whose texture is in metres, with softened edges where asked */
  const box = (w, h, d, m, r = 0) => {
    let g; if (r) { const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r, q = Math.min(r, .09); s.absarc(a, b, q, 0, Math.PI / 2); s.absarc(-a, b, q, Math.PI / 2, Math.PI); s.absarc(-a, -b, q, Math.PI, 1.5 * Math.PI); s.absarc(a, -b, q, 1.5 * Math.PI, 2 * Math.PI); const e = Math.min(r * .8, d / 2 - .004); g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * e, bevelEnabled: true, bevelThickness: e, bevelSize: 0.0001 + r * .35, bevelOffset: -r * .35, bevelSegments: 5, curveSegments: 8 }); g.translate(0, 0, -(d - 2 * e) / 2); } else g = new THREE.BoxGeometry(w, h, d);
    const p = g.attributes.position, n = g.attributes.normal, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); u[i * 2] = ax > ay && ax > az ? p.getZ(i) : p.getX(i); u[i * 2 + 1] = ay > ax && ay > az ? p.getZ(i) : p.getY(i); } g.setAttribute("uv", new THREE.BufferAttribute(u, 2));
    const o = new THREE.Mesh(g, m); o.castShadow = m !== mat.glass && m !== mat.led; o.receiveShadow = m !== mat.glass; return o;
  };
  const rod = (r, l, m, axis = "x") => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 20), m); if (axis === "x") o.rotation.z = Math.PI / 2; if (axis === "z") o.rotation.x = Math.PI / 2; o.castShadow = true; return o; };
  /* every part remembers where it belongs and which way it leaves: [x,y,z] at full opening, and when */
  const put = (host, o, at, out = [0, 0, 0], from = 0) => { o.position.set(...at); o.userData = { at, out, from }; host.add(o); return o; };
  const group = (...list) => { const g = new THREE.Group(); list.forEach(([o, x, y, z]) => { o.position.set(x, y, z); g.add(o); }); return g; };

  const wardrobe = new THREE.Group(), sofa = new THREE.Group(), doors = [];
  {
    const { w, h, d, t, plinth, bays } = R, bw = (w - t) / bays, ih = h - plinth - 2 * t, y0 = plinth + t, zf = d / 2;
    put(wardrobe, box(t, h, d, mat.wood), [-w / 2 + t / 2, h / 2, 0], [-.55, 0, 0]); put(wardrobe, box(t, h, d, mat.wood), [w / 2 - t / 2, h / 2, 0], [.55, 0, 0]);
    put(wardrobe, box(w - 2 * t, t, d, mat.wood), [0, h - t / 2, 0], [0, .42, 0]); put(wardrobe, box(w - 2 * t, t, d, mat.wood), [0, plinth + t / 2, 0], [0, -.0, 0]); put(wardrobe, box(w - 2 * t, plinth, t, mat.bronze), [0, plinth / 2, zf - .05], [0, 0, .32]);
    put(wardrobe, box(w - 2 * t, h - plinth, .008, mat.wood), [0, (h + plinth) / 2, -zf + .004], [0, 0, -.75]);
    for (let i = 1; i < bays; i++) put(wardrobe, box(t, ih, d - .01, mat.wood), [-w / 2 + t / 2 + bw * i, y0 + ih / 2, 0], [(i - 1.5) * .36, 0, 0]);
    const cx = (i) => -w / 2 + t / 2 + bw * (i + .5), cw = bw - t, sh = (i) => (i - 1) * .36;
    for (const i of [0, 2]) { put(wardrobe, group([rod(.012, cw, mat.brass), 0, 0, 0], [box(.006, .05, .03, mat.brass), -cw / 2 + .003, 0, 0], [box(.006, .05, .03, mat.brass), cw / 2 - .003, 0, 0]), [cx(i), 2.3, 0], [sh(i), .0, .42]); put(wardrobe, box(cw, t, d - .05, mat.wood), [cx(i), .62, .01], [sh(i), 0, .36]); put(wardrobe, box(cw - .04, .006, .012, mat.led), [cx(i), 2.57, zf - .09], [sh(i), .2, .5]); }
    for (let k = 0; k < 4; k++) { const y = 1.12 + .37 * k; put(wardrobe, box(cw, t, d - .05, mat.wood), [cx(1), y, .01], [0, (k - 1) * .05, .42 + .1 * k]); put(wardrobe, box(cw - .04, .005, .01, mat.led), [cx(1), y - .013, zf - .05], [0, (k - 1) * .05 - .06, .56 + .1 * k]); }
    for (let k = 0; k < 4; k++) {     /* drawers: front, box of four sides, bottom, two runners */
      const fh = .235, y = y0 + .012 + (fh + .004) * k + fh / 2, L = d - .09, bwid = cw - .05, o = .5 + .13 * (3 - k);
      put(wardrobe, group([box(cw - .006, fh, t, mat.front), 0, 0, 0], [box(.2, .012, .018, mat.brass), 0, fh / 2 - .035, .017]), [cx(1), y, zf - t / 2 - .03], [0, 0, o + .22]);
      put(wardrobe, group([box(.014, fh - .07, L, mat.inner), -bwid / 2, 0, 0], [box(.014, fh - .07, L, mat.inner), bwid / 2, 0, 0], [box(bwid, fh - .07, .014, mat.inner), 0, 0, -L / 2], [box(bwid, fh - .07, .014, mat.inner), 0, 0, L / 2 - .007], [box(bwid, .008, L, mat.inner), 0, -fh / 2 + .045, 0]), [cx(1), y - .015, -.03], [0, 0, o]);
      for (const s of [-1, 1]) put(wardrobe, group([box(.012, .04, L, mat.steel), 0, 0, 0], [box(.008, .022, L * .92, mat.steel), -s * .008, 0, .02]), [cx(1) + s * (cw / 2 - .008), y - .06, -.03], [s * .14, 0, o * .45]);
    }
    for (let i = 0; i < bays; i++) {  /* doors in a slim metal frame, each on three concealed hinges */
      const dw = bw - .004, dh = h - plinth - .004, f = .022, g = group([box(f, dh, .022, mat.bronze), -dw / 2 + f / 2, 0, 0], [box(f, dh, .022, mat.bronze), dw / 2 - f / 2, 0, 0], [box(dw - 2 * f, f, .022, mat.bronze), 0, dh / 2 - f / 2, 0], [box(dw - 2 * f, f, .022, mat.bronze), 0, -dh / 2 + f / 2, 0]), leaf = box(dw - 2 * f, dh - 2 * f, .006, mat.glass); leaf.renderOrder = 3; g.add(leaf); const pull = box(.014, .7, .03, mat.brass); pull.position.set((i === 2 ? -1 : 1) * (dw / 2 - .05), -.1, .024); g.add(pull); doors.push(leaf);
      put(wardrobe, g, [cx(i), plinth + .002 + dh / 2, zf + .013], [(i - 1) * .5, 0, 1.25]);
      for (const y of [.28, 1.35, 2.42]) { const s = i === 2 ? 1 : -1, hinge = group([rod(.0175, .012, mat.steel, "z"), 0, 0, .012], [box(.045, .014, .02, mat.steel), s * .018, 0, -.004], [box(.012, .05, .045, mat.steel), s * .038, 0, -.03]); put(wardrobe, hinge, [cx(i) + s * (cw / 2 - .045), y, zf - .01], [(i - 1) * .43, 0, .85]); }
    }
  }
  {
    const { w, d, arm } = S, iw = w - 2 * arm, n = 2, sw = iw / n, c = mat.cloth;
    for (const a of [-1, 1]) for (const b of [-1, 1]) put(sofa, rod(.022, .1, mat.bronze, "y"), [a * (w / 2 - .14), .05, b * (d / 2 - .13)], [0, -.0, 0]);
    put(sofa, group([box(w - .04, .1, .03, mat.pine), 0, 0, d / 2 - .04], [box(w - .04, .1, .03, mat.pine), 0, 0, -d / 2 + .04], [box(.03, .1, d - .1, mat.pine), -w / 2 + .05, 0, 0], [box(.03, .1, d - .1, mat.pine), w / 2 - .05, 0, 0], [box(.04, .1, d - .1, mat.pine), 0, 0, 0], [box(iw, .4, .03, mat.pine), 0, .27, -d / 2 + .06], [box(.03, .36, d - .12, mat.pine), -w / 2 + .12, .25, 0], [box(.03, .36, d - .12, mat.pine), w / 2 - .12, .25, 0]), [0, .15, 0], [0, .12, 0]);
    const net = new THREE.Group(); for (let i = 0; i < 16; i++) { const o = box(.05, .004, d - .14, mat.web); o.position.x = -iw / 2 + iw / 16 * (i + .5); net.add(o); } for (let i = 0; i < 6; i++) { const o = box(iw, .004, .05, mat.web); o.position.set(0, .004, -d / 2 + .14 + .135 * i); net.add(o); } put(sofa, net, [0, .205, 0], [0, .33, 0]);
    for (const a of [-1, 1]) { put(sofa, box(arm - .03, S.h - .18, d - .04, mat.foam, .05), [a * (w / 2 - arm / 2), .1 + (S.h - .14) / 2, 0], [a * .5, .1, 0], 1); put(sofa, box(arm, S.h - .12, d, c, .06), [a * (w / 2 - arm / 2), .1 + (S.h - .12) / 2, 0], [a * .95, .1, 0]); }
    put(sofa, box(iw + .02, .1, d - .02, c, .04), [0, .17, .0], [0, -.0, .85]);
    for (let i = 0; i < n; i++) {
      const x = -iw / 2 + sw * (i + .5), q = (i - .5);
      put(sofa, box(sw - .04, .15, d - .32, mat.foam, .03), [x, .32, .11], [q * .2, .56, 0], 1); put(sofa, box(sw - .025, .19, d - .3, mat.fibre, .05), [x, .32, .11], [q * .2, .84, 0], 1); put(sofa, box(sw - .006, .21, d - .27, c, .07), [x, .32, .125], [q * .2, 1.15, 0]);
      put(sofa, box(sw - .05, .4, .15, mat.foam, .06), [x, .57, -d / 2 + .22], [q * .2, .75, -.45], 1); const b = put(sofa, box(sw - .01, .46, .23, c, .09), [x, .58, -d / 2 + .215], [q * .2, 1.0, -.85]); b.rotation.x = -.1;
    }
  }
  scene.add(wardrobe, sofa);

  /* ---------- state ---------- */
  const state = { piece: "wardrobe", open: 0, want: 0, wood: 0, cloth: 0, door: 0, mode: "model" }; let running = 0, seen = true;
  const ease = (v) => v * v * (3 - 2 * v);
  const spread = () => { const k = ease(state.open); for (const g of [wardrobe, sofa]) for (const o of g.children) { const { at, out, from } = o.userData; o.position.set(at[0] + out[0] * k, at[1] + out[1] * k, at[2] + out[2] * k); o.visible = !from || k > .02; } };
  const look = () => {
    const a = state.piece === "wardrobe", k = ease(state.open), tgt = a ? [0, 1.28 + .1 * k, .3 * k] : [0, .36 + .52 * k, 0], wide = camera.aspect < 1.2 ? 1.25 : 1, r = (a ? 6.5 + 2.1 * k : 5.6 + 1.8 * k) * wide, dir = camera.position.clone().sub(orbit.target).normalize(); orbit.target.set(...tgt); camera.position.copy(orbit.target).addScaledVector(dir, r); orbit.update();
  };
  const draw = () => { if (!running) running = requestAnimationFrame(step); };
  const step = () => { running = 0; const d = state.want - state.open; if (Math.abs(d) > .001) { state.open += d * .14; spread(); look(); draw(); } else if (d) { state.open = state.want; spread(); look(); } if (seen && state.mode === "model") gl.render(scene, camera); };
  const finish = () => {
    setTint(mat.wood, WOOD[state.wood][2], [.241, .205, .178]); mat.front.color.copy(mat.wood.color); const plain = state.wood === 4; for (const m of [mat.wood, mat.front]) { if (!!m.map === plain) { m.map = plain ? null : tw; m.needsUpdate = true; } } if (plain) { mat.wood.color.set(WOOD[4][2]); mat.front.color.set(WOOD[4][2]); } else { setTint(mat.wood, WOOD[state.wood][2], [.241, .205, .178]); mat.front.color.copy(mat.wood.color); }
    mat.cloth.map = state.cloth ? tf : tb; setTint(mat.cloth, CLOTH[state.cloth][2], state.cloth ? [.547, .523, .483] : [.502, .48, .444]); mat.glass.color.set(state.door === 1 ? "#5a4230" : "#ffffff"); mat.glass.opacity = state.door === 1 ? .55 : .16; doors.forEach((o) => { o.material = state.door === 2 ? mat.front : mat.glass; }); draw();
  };
  const choose = (p) => { state.piece = p; wardrobe.visible = p === "wardrobe"; sofa.visible = !wardrobe.visible; orbit.target.set(0, 1, 0); camera.position.set(p === "wardrobe" ? -2.3 : -2.6, p === "wardrobe" ? 2.0 : 2.5, 5); look(); build(); paper(); draw(); };

  /* ---------- the drawing, from the same sizes ---------- */
  const sheet = document.createElement("div"); sheet.hidden = true; sheet.className = "in-piece-sheet";
  const paper = () => {
    const mm = (v) => Math.round(v * 1000), k = 180, out = [], L = (x1, y1, x2, y2, c = "") => out.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"${c ? ` class="${c}"` : ""}/>`), B = (x, y, w, h, c = "") => out.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}"${c ? ` class="${c}"` : ""}/>`), W = (x, y, s, c = "", r = 0) => out.push(`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}"${c ? ` class="${c}"` : ""}${r ? ` transform="rotate(${r} ${x.toFixed(1)} ${y.toFixed(1)})"` : ""}>${s}</text>`);
    const H = (x1, x2, y, v) => { L(x1, y, x2, y, "d"); for (const x of [x1, x2]) L(x - 4, y + 4, x + 4, y - 4, "d"); W((x1 + x2) / 2, y - 6, v); }, U = (y1, y2, x, v) => { L(x, y1, x, y2, "d"); for (const y of [y1, y2]) L(x - 4, y + 4, x + 4, y - 4, "d"); W(x - 6, (y1 + y2) / 2, v, "", -90); };
    const name = (p, x, y) => W(x, y, T(p, ar), "n");
    if (state.piece === "wardrobe") {
      const { w, h, d, t, plinth, bays } = R, x = 110, y = 70, bw = (w - t) / bays * k; B(x, y, w * k, h * k, "b"); L(x, y + (h - plinth) * k, x + w * k, y + (h - plinth) * k); for (let i = 1; i < bays; i++) { B(x + bw * i, y + t * k, t * k, (h - plinth - 2 * t) * k); }
      const Y = (v) => y + (h - v) * k; for (const i of [0, 2]) { L(x + bw * i + 4, Y(.62), x + bw * (i + 1), Y(.62)); L(x + bw * i + 4, Y(2.3), x + bw * (i + 1), Y(2.3), "c"); W(x + bw * (i + .5), Y(2.3) + 20, ar ? "علّاقة Ø24" : "Rail Ø24"); } for (let a = 0; a < 4; a++) { B(x + bw + 4, Y(1.12 + .37 * a + .009), bw - 4, t * k); B(x + bw + 5, Y(plinth + t + .012 + .239 * a + .235), bw - 6, .235 * k); }
      H(x, x + w * k, y - 24, mm(w)); for (let i = 0; i < bays; i++) H(x + bw * i + 1.6, x + bw * (i + 1) + 1.6, y + h * k + 30, mm((w - t) / bays)); U(y, y + h * k, x - 36, mm(h)); U(y + (h - plinth) * k, y + h * k, x - 12, mm(plinth)); name(["Front elevation, doors removed", "الواجهة بدون الأبواب"], x + w * k / 2, y + h * k + 62);
      const sx = 660; B(sx, y, d * k, h * k, "b"); B(sx + d * k, y, 4, (h - plinth) * k); L(sx + 3, y + 4, sx + 3, y + (h - plinth) * k); for (let a = 0; a < 4; a++) B(sx + 4, Y(1.12 + .37 * a + .009), (d - .05) * k, t * k); for (let a = 0; a < 4; a++) { B(sx + 10, Y(plinth + .05 + .239 * a + .17), (d - .09) * k - 4, .165 * k, "c"); } H(sx, sx + d * k, y - 24, mm(d)); name(["Section", "مقطع"], sx + d * k / 2, y + h * k + 62);
      const px = 860, py = 120; B(px, py, 150, 13, "h"); B(px - 13, py - 46, 13, 150, "h"); out.push(`<circle cx="${px + 46}" cy="${py + 6}" r="21"/><path d="M${px + 46} ${py + 20} L${px + 46} ${py + 44} L${px + 4} ${py + 56} L${px + 4} ${py + 76}"/>`); H(px, px + 46, py - 34, "22.5"); H(px + 25, px + 67, py - 10, "Ø35"); name(["Concealed hinge, 110°", "مفصلة مخفية 110°"], px + 62, py + 132);
      const rx = 860, ry = 380; B(rx - 13, ry - 50, 13, 130, "h"); B(rx + 14, ry - 40, 10, 92, "h"); B(rx, ry, 5, 30); B(rx + 5, ry + 6, 5, 18); B(rx + 24, ry + 46, 110, 6, "h"); H(rx, rx + 14, ry - 62, "13"); name(["Soft-close runner", "سكة إغلاق هادئ"], rx + 62, ry + 112);
      name([`Panels ${mm(t)} mm · back 8 mm · LED 2700 K`, `ألواح ${mm(t)} مم · ظهر 8 مم · إضاءة 2700K`], 925, 548);
    } else {
      const { w, h, d, arm } = S, x = 90, y = 90, q = 200; B(x, y, w * q, h * q - 20, "b"); B(x, y, arm * q, h * q - 20); B(x + (w - arm) * q, y, arm * q, h * q - 20); L(x + arm * q, y + (h - .42) * q, x + (w - arm) * q, y + (h - .42) * q); L(x + arm * q, y + (h - .21) * q, x + (w - arm) * q, y + (h - .21) * q); L(x + w / 2 * q, y, x + w / 2 * q, y + (h - .21) * q); H(x, x + w * q, y - 22, mm(w)); H(x, x + arm * q, y + h * q + 24, mm(arm)); H(x + arm * q, x + (w - arm) * q, y + h * q + 24, mm(w - 2 * arm)); U(y, y + h * q, x - 20, mm(h)); name(["Front elevation", "الواجهة"], x + w * q / 2, y + h * q + 54);
      const py = 350; B(x, py, w * q, d * q, "b"); B(x, py, arm * q, d * q); B(x + (w - arm) * q, py, arm * q, d * q); L(x + arm * q, py + .22 * q, x + (w - arm) * q, py + .22 * q); L(x + w / 2 * q, py, x + w / 2 * q, py + d * q); U(py, py + d * q, x - 20, mm(d)); name(["Plan", "مسقط أفقي"], x + w * q / 2, py + d * q + 34);
      const sx = 720, sy = 150, z = 1.5; const lay = [["Cover", "القماش", 8], ["Fibre wrap", "طبقة ألياف", 20], ["Foam core 35 kg/m³", "إسفنج 35 كغ/م³", 74], ["Webbing", "أحزمة مشدودة", 8], ["Timber frame", "هيكل خشب", 48]]; let yy = sy; for (const [a, b, hh] of lay) { B(sx, yy, 130, hh * z, a === "Timber frame" ? "h" : ""); L(sx + 130, yy + hh * z / 2, sx + 152, yy + hh * z / 2, "d"); out.push(`<text x="${sx + 158}" y="${yy + hh * z / 2 + 5}" class="l">${T([a, b], ar)}</text>`); yy += hh * z; } name(["Seat build-up", "طبقات المقعد"], sx + 90, yy + 34);
    }
    sheet.innerHTML = `<svg viewBox="0 0 1080 660" role="img" aria-label="${ar ? "رسم تصنيع بالمقاسات بالمليمتر" : "Workshop drawing with sizes in millimetres"}" direction="ltr">${out.join("")}<text x="1060" y="648" class="e">${ar ? "تصوّر تصميمي · المقاسات بالمليمتر" : "Concept drawing · sizes in millimetres"}</text></svg>`;
  };

  /* ---------- controls ---------- */
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const set = (title, list, now, fn, dot) => { const f = el("fieldset"); f.append(el("legend", "", title)); const d = el("div", "sw"); list.forEach((p, i) => { const b = el("button", dot ? "dot" : "", dot ? "" : T(p, ar)); b.type = "button"; if (dot) { b.style.setProperty("--c", p[2]); b.title = T(p, ar); b.setAttribute("aria-label", T(p, ar)); } b.setAttribute("aria-pressed", i === now); b.addEventListener("click", () => { [...d.children].forEach((x) => x.setAttribute("aria-pressed", x === b)); fn(i); }); d.append(b); }); f.append(d); return f; };
  const build = () => {
    const a = state.piece === "wardrobe"; ui.replaceChildren(set(ar ? "القطعة" : "Piece", [["Wardrobe", "خزانة ملابس"], ["Sofa", "كنبة"]], a ? 0 : 1, (i) => { state.want = state.open = 0; spread(); choose(i ? "sofa" : "wardrobe"); ui.querySelectorAll(".sw")[0].children[i].focus(); track("interior_piece", { piece: i + 1 }); }),
      set(ar ? "العرض" : "View", [["Model", "المجسّم"], ["Workshop drawing", "رسم الورشة"]], state.mode === "model" ? 0 : 1, (i) => { state.mode = i ? "drawing" : "model"; sheet.hidden = !i; canvas.hidden = !!i; track("interior_piece", { view: i + 1 }); draw(); }));
    const label = el("label", "", ar ? "افتح القطعة" : "Pull it open"), r = el("input"); r.type = "range"; r.min = 0; r.max = 100; r.value = state.want * 100; r.addEventListener("input", () => { state.want = r.value / 100; draw(); }); r.addEventListener("change", () => track("interior_piece", { open: Math.round(r.value / 25) })); label.append(r); ui.append(label);
    if (a) ui.append(set(ar ? "الخشب" : "Wood", WOOD, state.wood, (i) => { state.wood = i; finish(); }, true), set(ar ? "الأبواب" : "Doors", DOOR, state.door, (i) => { state.door = i; finish(); })); else ui.append(set(ar ? "القماش" : "Fabric", CLOTH, state.cloth, (i) => { state.cloth = i; finish(); }, true));
  };
  const fit = () => { const w = view.clientWidth, h = view.clientHeight; if (!w) return; gl.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); look(); draw(); };
  finish(); spread(); view.append(canvas, sheet); choose("wardrobe"); new ResizeObserver(fit).observe(view); new IntersectionObserver((l) => { seen = l[l.length - 1].isIntersecting; if (seen) draw(); }).observe(view); fit(); gl.render(scene, camera); if (still) still.remove(); return { state, draw };
}
