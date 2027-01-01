/* ============================================================
   BASE · homepage story
   One fixed canvas behind the construction chapters, the walk and the
   BOQ panel. Scroll position is the only input, so scrolling up takes
   the building apart again in the same order.
   ============================================================ */
import { Building, THREE, VERSION, groundPlane, webglAvailable } from "./bim.js";
import { Walk } from "./walk.js";

const story = document.getElementById("story"), canvas = document.getElementById("storyCanvas");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v) => Math.min(1, Math.max(0, v)), mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const BASE = window.BASE;

/* chapter → which elements arrive in it, in what order, and where the camera stands.
   az: degrees around the building, el: degrees above the horizon, d: distance in radii, y: height looked at */
const F = ["F", "B", "G", "1", "2", "R", "T"];
const ORDER = ["footing", "raft", "column", "wall", "beam", "slab", "stair", "parapet"];
const concrete = (e) => ORDER.includes(e.cat);
const outside = (e) => e.boq[0] === 28 || (e.boq.length === 1 && e.boq[0] === 29);
const volumeOf = (e) => e.vol ?? e.share ?? 0;      // stairs have no Revit volume, only a share that paces the total
const on = (floor) => (e) => concrete(e) && e.floor === floor && !outside(e);
const CHAPTERS = {
  hero:        { cam: { az: 222, el: 11, d: 3.9, y: 7 } },
  foundations: { cam: { az: 214, el: 38, d: 3.7, y: -3 }, take: on("F"), level: "F" },
  basement:    { cam: { az: 226, el: 34, d: 3.6, y: -1 }, take: on("B"), level: "B" },
  ground:      { cam: { az: 238, el: 25, d: 3.7, y: 2 }, take: on("G"), level: "G" },
  first:       { cam: { az: 250, el: 21, d: 3.8, y: 4 }, take: on("1"), level: "1" },
  second:      { cam: { az: 262, el: 18, d: 3.9, y: 6 }, take: on("2"), level: "2" },
  roof:        { cam: { az: 274, el: 20, d: 4.0, y: 7 }, take: (e) => concrete(e) && ("RT".includes(e.floor) || outside(e)), level: "R" },
  blocks:      { cam: { az: 252, el: 17, d: 4.0, y: 7 }, take: (e) => e.cat.startsWith("block"), group: "masonry" },
  openings:    { cam: { az: 226, el: 13, d: 4.0, y: 7 }, take: (e) => ["window", "door", "facade"].includes(e.cat), group: "openings" },
  walk:        { cam: { az: 218, el: 9, d: 3.4, y: 6 } },
  boq:         { cam: { az: 214, el: 20, d: 4.2, y: 7 } },
};

const FLIGHT = .42, WALKED = .9;                         // when the camera leaves its orbit, and the share of the section that walks
const sections = $$("[data-chapter]", story).map((el) => ({ el, id: el.dataset.chapter, ...CHAPTERS[el.dataset.chapter] }));
let b, walk = null, arrivals = [], picked = null, bill = [], now = null, W = 0, narrow = false;

/* stills carry the story when there is no WebGL, motion is unwelcome, or the visitor asked the browser to save data */
if (!webglAvailable() || still || navigator.connection?.saveData) fallback();
else new IntersectionObserver((seen, watch) => {          // the model loads when the reader is about a screen away
  if (!seen.some((e) => e.isIntersecting)) return;
  watch.disconnect();
  start().catch((err) => { console.error(err); fallback(); });
}, { rootMargin: "1600px 0px" }).observe(story);

function fallback() {
  story.classList.add("static");
  story.classList.remove("live");
  fetch("/assets/models/villa-01/model.json" + VERSION).then((r) => r.json()).then((m) => { bill = m.boq; panel(); }).catch(() => {});
}

async function start() {
  b = new Building(canvas, { fine: true, maxDpr: innerWidth < 760 ? 1.75 : 2, edgeOpacity: .3 });
  const m = await b.loadModel("/assets/models/villa-01/model.json");
  bill = m.boq;
  await b.loadGroup("structure");
  prepare(m);
  ground();
  story.classList.add("live");
  panel();
  addEventListener("resize", () => b.touch());
  BASE.onLang(() => { now = null; words(); b.touch(); });
  new IntersectionObserver((list) => { seen = list[list.length - 1].isIntersecting; run(); }).observe(story);
  await b.loadGroup("masonry");
  await b.loadGroup("openings");
  await b.loadWalk();
  walk = new Walk(b);
  now = null;
}

/* every element gets a chapter and a moment inside it, sweeping across the plan */
function prepare(m) {
  /* elements that share BOQ rows form one pool: issued quantity over modelled volume */
  const qty = Object.fromEntries(m.boq.map((r) => [r.no, r.qty])), pools = [];
  for (const e of m.elements) {
    if (!concrete(e) || !e.boq.length) continue;
    const hit = pools.filter((p) => e.boq.some((r) => p.rows.has(r)));
    const pool = { rows: new Set(e.boq), vol: volumeOf(e) };
    for (const p of hit) { p.rows.forEach((r) => pool.rows.add(r)); pool.vol += p.vol; pools.splice(pools.indexOf(p), 1); }
    pools.push(pool);
  }
  const billed = (e) => {
    const pool = pools.find((p) => p.rows.has(e.boq[0]));
    return pool ? volumeOf(e) / pool.vol * [...pool.rows].reduce((t, r) => t + qty[r], 0) : 0;
  };
  sections.forEach((s, ci) => {
    if (!s.take) return;
    const mine = [];
    m.elements.forEach((e, i) => { if (s.take(e)) mine.push({ i, e }); });
    for (const x of mine) {
      x.key = (concrete(x.e) ? ORDER.indexOf(x.e.cat) : F.indexOf(x.e.floor)) * 1000 + x.e.at[0] + x.e.at[2];
    }
    mine.sort((p, q) => p.key - q.key);
    mine.forEach((x, n) => {
      arrivals.push({ i: x.i, chapter: ci, at: mine.length > 1 ? n / (mine.length - 1) : 0,
        m3: concrete(x.e) ? billed(x.e) : 0 });
    });
  });
  // the running total only counts issued rows; rows with nothing modelled arrive with the first element of their chapter
  const covered = new Set(m.elements.filter(concrete).flatMap((e) => e.boq));
  const first = arrivals.find((a) => sections[a.chapter].id === "foundations");
  first.m3 += m.boq.filter((r) => r.unit === "m3" && !covered.has(r.no)).reduce((t, r) => t + r.qty, 0);
}

let plane, plot, ring;
function ground() {
  plane = groundPlane(b); plane.position.y = -.02; b.scene.add(plane);
  const { min, max } = b.box, corners = (y, o) => [[min.x - o, y, min.z - o], [max.x + o, y, min.z - o], [max.x + o, y, max.z + o], [min.x - o, y, max.z + o]].map((p) => new THREE.Vector3(...p));
  const loop = (pts, color, opacity) => new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
  plot = loop(corners(0, 0), 0x888888, .8);
  b.scene.add(plot);
  ring = loop(corners(0, 1.2), 0xf90130, 1);            // the level being built
  b.scene.add(ring);
}

/* reading position: whole number = chapter at rest, fraction = on the way to the next */
function position() {
  const mid = innerHeight * .5;
  let i = 0;
  for (let k = 0; k < sections.length; k++) if (sections[k].el.getBoundingClientRect().top <= mid) i = k;
  const r = sections[i].el.getBoundingClientRect();
  const t = clamp((mid - r.top) / r.height);
  return { i, t };
}

/* nothing is drawn or measured while the story is off the screen */
let seen = false, running = false;
function run() { if (seen && !running) { running = true; requestAnimationFrame(frame); } }
function frame(time) {
  if (!seen) { running = false; return; }
  requestAnimationFrame(frame);
  if (b.resize() || W !== innerWidth) { W = innerWidth; narrow = W < 860; now = null; }
  const target = position(), goal = target.i + target.t;
  if (now === null) now = goal;
  const step = goal - now;
  now = Math.abs(step) < .0004 ? goal : now + step * .16;
  const idle = now < .5 || eyes();                          // the finished building turns slowly at first
  if (now !== frame.last || idle || b.changed || b.dirty) { draw(now, time); frame.last = now; }
}

function draw(p, time) {
  const i = Math.min(sections.length - 1, Math.floor(p)), t = p - i;
  build(p);
  /* camera: hold through the middle of a chapter, travel across its end */
  const next = sections[Math.min(sections.length - 1, i + 1)].cam, c = sections[i].cam, k = ease(clamp((t - .35) / .65));
  const cam = Object.fromEntries(Object.keys(c).map((n) => [n, mix(c[n], next[n], k)]));
  if (p < 1) cam.az += Math.sin(time / 9000) * 7 * (1 - clamp(p * 2));
  if (picked) { cam.el += 4; }
  /* 1 while the camera is on foot */
  const foot = walk ? ease(p < WALK ? clamp((p - WALK + FLIGHT) / FLIGHT) : 1 - clamp((p - WALK - WALKED) / (1 - WALKED))) : 0;
  aim(cam, mix(side(i), side(Math.min(sections.length - 1, i + 1)), k) * (1 - foot));
  if (foot) onFoot(clamp((p - WALK) / (WALKED - .04)), foot);
  else if (b.camera.fov !== 28) { b.camera.fov = 28; b.camera.near = 1; b.camera.updateProjectionMatrix(); }
  /* night to daylight while the block walls close the building */
  const day = clamp((p - DAY) * 4), whole = walk ? Math.max(1 - clamp((p - .45) * 4), clamp((p - OPEN + .1) * 2)) : 0;
  story.style.setProperty("--day", day.toFixed(3));
  document.body.classList.toggle("on-light", day > .5 && foot < .5 && story.getBoundingClientRect().bottom > 60);
  b.sky.intensity = mix(.8, 1.9, day); b.sun.intensity = mix(2.9, 2.5, day);
  /* the baked daylight belongs to the finished building, so it leaves while parts are missing or picked out */
  b.setDaylight(whole * (picked ? 1 - clamp((p - WALK - .98) * 8) : 1), foot);
  b.uniforms.uExposure.value = foot ? mix(.92, exposure, foot) : .92;
  b.edgeMaterial.opacity = mix(mix(.42, picked && p > sections.length - 1.4 ? .5 : .26, day), .16, foot);
  plot.material.opacity = mix(.55, .35, day) * (p > .5 ? 1 : 0) * (1 - foot);
  plane.material.opacity = mix(.0, .2, day) * (1 - foot);
  plane.visible = foot < 1;
  b.touch(); b.render();
  hud(p); progress(p);
}
/* how far visitors get: started at the first building chapter, finished at the BOQ */
function progress(p) {
  const note = (name) => window.BASE.track?.(name, { model: name.startsWith("walk") ? "home-walk" : "home-villa" });
  if (p > 1.2) { note("villa_start"); }
  if (walk && p > WALK + .1 && p < WALK + 1) note("walk_start");
  if (walk && p > WALK + .85) note("walk_end");
  if (p > sections.length - 1.3) note("villa_end");
}
const WALK = sections.findIndex((s) => s.id === "walk"), OPEN = sections.findIndex((s) => s.id === "openings");

/* camera on the walking route, blended with the orbit on the way in and out */
let exposure = .92, glanced = 0, here = null;
const place = document.getElementById("tourPlace"), from = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
function onFoot(t, foot) {
  const { camera } = b;
  from.p.copy(camera.position); from.q.copy(camera.quaternion);
  walk.place(camera, walk.at(t));
  const want = walk.exposure(camera.position);
  exposure = Math.abs(want - exposure) < .01 ? want : exposure + (want - exposure) * (1 - Math.exp(-(performance.now() - glanced) / 350));
  glanced = performance.now();
  camera.position.lerpVectors(from.p, camera.position.clone(), foot);
  camera.quaternion.copy(from.q.slerp(camera.quaternion, foot));
  camera.fov = mix(28, walk.fov(camera.aspect), foot); camera.near = mix(1, .08, foot); camera.far = 900;
  camera.updateProjectionMatrix();
  const stop = walk.stop(t);
  if (stop !== here && foot > .5) { here = stop; words(); }
}
function words() { if (here) place.textContent = here[BASE.lang]; }

/* the eye is still getting used to the light */
function eyes() { return walk && now > WALK - FLIGHT && Math.abs(walk.exposure(b.camera.position) - exposure) > .02; }

const DAY = sections.findIndex((s) => s.id === "blocks") - .32;

/* how far the building moves off centre to leave room for the text */
function side() { return 1; }

function aim(c, shift) {
  const { camera, center, radius, w, h } = b, a = c.az * Math.PI / 180, e = c.el * Math.PI / 180;
  const fit = narrow ? Math.max(1, .82 / camera.aspect) * 1.02 : Math.max(1, 1.35 / camera.aspect) * 1.07;
  const d = c.d * radius * fit * (narrow && now < 1 ? 1 + .22 * (1 - now) : 1);   // smaller above the hero text on phones
  const look = new THREE.Vector3(center.x, c.y, center.z);
  camera.position.set(Math.cos(a) * Math.cos(e) * d, Math.sin(e) * d, -Math.sin(a) * Math.cos(e) * d).add(look);
  camera.lookAt(look);
  const rtl = document.documentElement.dir === "rtl" ? -1 : 1;
  if (narrow) camera.setViewOffset(w, h, 0, h * .17 * shift, w, h);
  else camera.setViewOffset(w, h, -w * .18 * shift * rtl, h * .035, w, h);
}

/* place every element for reading position p */
let volume = 0;
function build(p) {
  volume = 0;
  const hero = clamp((p - .5) / .42), boq = sections.findIndex((s) => s.id === "boq"), done = OPEN + 1;
  const dim = picked ? clamp((p - boq + .02) * 8) : 0;
  for (const a of arrivals) {
    /* chapter progress runs over the first 70 % of the section, starting a little before it is centred */
    const local = clamp((p - a.chapter + .12) / .72);
    let shown = clamp((local * 1.18 - a.at) / .18);
    if (p < 1) { const top = 1 - (a.chapter - 1 + a.at) / done; shown = Math.max(shown, 1 - clamp((hero * 1.25 - top) / .25)); }
    const v = ease(shown);
    b.set(a.i, v, (1 - v) * 2.4, picked?.has(a.i) ? dim : 0, picked && !picked.has(a.i) ? dim : 0);
    if (p >= .6) volume += a.m3 * v;
  }
}

/* level under construction and running concrete total */
const hudBox = document.getElementById("storyHud"), total = document.getElementById("storyTotal"), levelName = document.getElementById("storyLevel");
function hud(p) {
  const s = sections[Math.min(sections.length - 1, Math.floor(p + .12))], level = p > .7 && b.model.levels.find((l) => l.id === s.level);
  hudBox.classList.toggle("on", !!level);
  ring.visible = !!level;
  if (!level) return;
  ring.position.y = level.z;
  levelName.textContent = level[BASE.lang] + " \u2066" + (level.z >= 0 ? "+" : "\u2212") + Math.abs(level.z).toFixed(2) + "\u2069";
  total.textContent = volume.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/* ---------- BOQ panel ---------- */
const FLOORS = [
  ["F", "Foundations", "الأساسات"], ["B", "Basement", "السرداب"], ["G", "Ground", "الدور الأرضي"], ["1", "First", "الدور الأول"],
  ["2", "Second", "الدور الثاني"], ["R", "Roof rooms", "غرف السطح"], ["X", "Outside works", "الأعمال الخارجية"], ["W", "Blockwork", "الطابوق"],
];
let floor = "G", row = null;
const rowsOf = (f) => bill.filter((r) => (f === "W" ? r.unit === "m2" : r.floor === f));
const num = (v, dp) => v.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp });

function panel() {
  const tabs = document.getElementById("boqFloors"), body = document.getElementById("boqRows");
  const paint = () => {
    const ar = BASE.lang === "ar", unit = floor === "W" ? (ar ? "م²" : "m²") : (ar ? "م³" : "m³");
    tabs.innerHTML = FLOORS.map(([id, en, a]) => `<button type="button" data-f="${id}" aria-pressed="${id === floor}">${ar ? a : en}</button>`).join("");
    const rows = rowsOf(floor), sum = rows.reduce((t, r) => t + r.qty, 0), dp = floor === "W" ? 2 : 3;
    body.innerHTML = rows.map((r) => `<tr><td><button type="button" data-row="${r.no}" aria-pressed="${row === String(r.no)}">${ar ? r.ar : r.en}</button></td>
      <td class="num">${r.grade || num(r.blocks, 0) + (ar ? " حبة" : " blocks")}</td><td class="num">${num(r.qty, dp)}</td></tr>`).join("");
    document.getElementById("boqUnit").textContent = unit;
    document.getElementById("boqSum").textContent = num(sum, dp);
  };
  const choose = () => {
    if (!b) return;
    const nos = row === null ? rowsOf(floor).map((r) => r.no) : rowsOf(floor).filter((r) => String(r.no) === row).map((r) => r.no);
    picked = new Set();
    b.model.elements.forEach((e, i) => { if (e.boq.some((n) => nos.includes(n))) picked.add(i); });
    b.touch();
  };
  tabs.addEventListener("click", (ev) => { const f = ev.target.closest("[data-f]"); if (f) { floor = f.dataset.f; row = null; paint(); choose(); tabs.querySelector(`[data-f="${floor}"]`).focus(); } });
  body.addEventListener("click", (ev) => {
    const r = ev.target.closest("[data-row]"); if (!r) return;
    row = row === r.dataset.row ? null : r.dataset.row; paint(); choose(); body.querySelector(`[data-row="${r.dataset.row}"]`).focus();
  });
  BASE.onLang(paint); choose();
}
