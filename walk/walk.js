/* ============================================================
   BASE · walkthrough page
   Guided: follows the route, by itself or by the slider.
   Free: drag to look, keys or the on-screen stick to walk.
   ============================================================ */
import { Building, VERSION, webglAvailable } from "../js/bim.js";
import { Walk, EYE } from "../js/walk.js";

const $ = (id) => document.getElementById(id), BASE = window.BASE;
const say = (en, ar) => (BASE.lang === "ar" ? ar : en);
const canvas = $("canvas"), along = $("along"), stick = $("stick");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, finger = matchMedia("(pointer: coarse)").matches;
const PACE = 1.5, SPEED = 2.2;                               // metres a second: guided, free
const STILLS = ["street", "hall", "hall-stair", "first", "second", "roof"];

let b, walk, t = 0, goal = 0, playing = false, free = null, exposure = 1, last = 0, here = null;
const glance = { yaw: 0, pitch: 0 }, keys = new Set(), push = { x: 0, y: 0 };

const MODEL = "villa-walk", began = performance.now(), did = (name, data) => BASE.track?.(name, { model: MODEL, ...data });
did("model_open"); BASE.useModel?.(MODEL, null, false);
if (webglAvailable()) start().catch(failed); else failed();

function failed(err) {
  if (err) console.error(err);
  did("model_fail", { why: err ? err.name : "no-webgl" });
  $("status").hidden = true;
  $("stills").hidden = false;
  fetch("/assets/models/villa-01/walk.json" + VERSION).then((r) => r.json()).then((d) => BASE.onLang(() => {
    $("stills").innerHTML = STILLS.map((id) => {
      const s = d.stops.find((x) => x.id === id), name = say(s.en, s.ar);
      return `<li><img src="/assets/img/walk/${id}.webp" alt="${name}" width="1600" height="900"><p>${name}</p></li>`;
    }).join("");
  }));
}

async function start() {
  b = new Building(canvas, { fine: true, maxDpr: innerWidth < 760 ? 1.5 : 1.75, edgeOpacity: .16 });
  const m = await b.loadModel("/assets/models/villa-01/model.json");
  await Promise.all([b.loadGroup("structure"), b.loadGroup("masonry"), b.loadGroup("openings"), b.loadWalk()]);
  m.elements.forEach((_, i) => b.set(i, 1));
  walk = new Walk(b);
  b.setDaylight(1, 1);
  b.camera.near = .08; b.camera.far = 900;
  $("status").hidden = true; $("dock").hidden = false;
  canvas.classList.add("on");
  const asked = walk.stops.find((s) => "#" + s.id === location.hash);
  if (asked) t = goal = asked.at;
  controls();
  exposure = walk.exposure(eye());
  if (new URLSearchParams(location.search).has("free")) roam(true);
  else if (!calm && !asked) play(true);
  requestAnimationFrame(frame); did("model_load", { ms: Math.round(performance.now() - began) });
}

const eye = () => { const p = free || walk.at(t); return { x: p.x, y: p.y + EYE, z: p.z }; };

function frame(time) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (time - last) / 1000 || 0); last = time;
  if (b.resize()) { b.camera.fov = walk.fov(b.camera.aspect); b.camera.updateProjectionMatrix(); document.documentElement.style.setProperty("--dock", $("dock").offsetHeight + "px"); }
  if (free) stroll(dt); else tour(dt);
  const want = walk.exposure(b.camera.position), gap = want - exposure;
  if (Math.abs(gap) > .004) { exposure += gap * (1 - Math.exp(-dt * 2.5)); b.touch(); }
  b.uniforms.uExposure.value = exposure;
  b.render();
}

function tour(dt) {
  if (playing) { goal = Math.min(1, goal + dt * PACE / walk.metres); if (goal >= 1) { play(false); did("walk_end"); } }
  const step = goal - t;
  if (Math.abs(step) > 1e-6) { t += calm ? step : step * (1 - Math.exp(-dt * 7)); if (Math.abs(goal - t) < 1e-5) t = goal; b.touch(); }
  if (playing && (glance.yaw || glance.pitch)) for (const k in glance) glance[k] = Math.abs(glance[k]) < .002 ? 0 : glance[k] * Math.exp(-dt * 2);
  const p = walk.at(t);
  walk.place(b.camera, { ...p, yaw: p.yaw + glance.yaw, pitch: p.pitch + glance.pitch });
  if (document.activeElement !== along || playing) along.value = Math.round(t * 1000);
  along.style.setProperty("--at", t * 100 + "%");
  caption(walk.stop(t));
}

function stroll(dt) {
  const on = (...codes) => (codes.some((c) => keys.has(c)) ? 1 : 0), turn = on("KeyE") - on("KeyQ");
  let ahead = on("KeyW", "ArrowUp") - on("KeyS", "ArrowDown") - push.y, side = on("KeyD", "ArrowRight") - on("KeyA", "ArrowLeft") + push.x;
  const size = Math.hypot(ahead, side);
  if (size > 1) { ahead /= size; side /= size; }
  if (turn) { free.yaw -= turn * dt * 1.6; b.touch(); }
  free.vx += (side - free.vx) * (1 - Math.exp(-dt * 9)); free.vz += (ahead - free.vz) * (1 - Math.exp(-dt * 9));
  if (Math.hypot(free.vx, free.vz) > .01) {
    const s = Math.sin(free.yaw), c = Math.cos(free.yaw), v = SPEED * dt;
    walk.move(free, (-s * free.vz + c * free.vx) * v, (-c * free.vz - s * free.vx) * v);
    b.touch();
  }
  const climb = free.ground - free.y;
  if (Math.abs(climb) > .001) { free.y += climb * (1 - Math.exp(-dt * 10)); b.touch(); }
  walk.place(b.camera, free);
}

function caption(s) {
  if (here === s) return;
  here = s;
  $("place").textContent = say(s.en, s.ar);
  for (const el of $("stops").querySelectorAll("button")) el.toggleAttribute("aria-current", el.dataset.id === s.id);
}

function play(on) {
  if (on && free) roam(false);
  if (on && goal >= 1) goal = t = 0;
  playing = on;
  words();
}

function roam(on) {
  if (on && !free) {
    const p = walk.at(t);
    playing = false;
    free = { ...p, yaw: p.yaw + glance.yaw, pitch: p.pitch + glance.pitch, ground: walk.floor(p.x, p.z, p.y) ?? p.y, vx: 0, vz: 0 };
    if (matchMedia('(pointer:fine)').matches) canvas.focus({ preventScroll: true });
  } else if (!on && free) {
    /* back on the route at the nearest point of the same floor */
    const d = walk.route.map((q) => Math.hypot(q[0] - free.x, (q[1] - free.y) * 3, q[2] - free.z));
    t = goal = d.indexOf(Math.min(...d)) / (d.length - 1);
    free = null;
  }
  glance.yaw = glance.pitch = 0;
  stick.hidden = !free;
  words(); b.touch();
}

function words() {
  $("play").textContent = playing ? say("Pause", "إيقاف مؤقت") : say("Play the tour", "ابدأ الجولة");
  $("play").setAttribute("aria-pressed", playing); $("free").setAttribute("aria-pressed", !!free);
  $("help").textContent = free
    ? finger ? say("Move with the stick, drag to look.", "استخدم عصا التحكم للتحرك، واسحب لتغيير اتجاه النظر.") : say("Drag to look, W A S D or arrows to walk.", "اسحب لتغيير اتجاه النظر، وتحرّك بـ W A S D أو مفاتيح الأسهم.")
    : say("The modelled structure, walls and openings. Finishes are not in the model.", "الهيكل والجدران والفتحات كما هي في النموذج. التشطيبات غير مشمولة.");
  if (free) { here = null; $("place").textContent = say("Walk freely", "تجوّل حر"); }
}

function controls() {
  BASE.onLang(() => {
    $("stops").innerHTML = walk.stops.map((s) => `<li><button type="button" data-id="${s.id}">${say(s.en, s.ar)}</button></li>`).join("");
    here = null; words();
  });
  const begin = () => { did("walk_start"); BASE.useModel?.(MODEL); };
  $("play").addEventListener("click", () => { begin(); play(!playing); });
  $("free").addEventListener("click", () => { begin(); roam(!free); });
  $("stops").addEventListener("click", (ev) => {
    const s = walk.stops.find((x) => x.id === ev.target.closest("button")?.dataset.id);
    if (!s) return;
    if (free) roam(false);
    play(false); glance.yaw = glance.pitch = 0;
    if (Math.abs(s.at - t) > .12) t = s.at + (t < s.at ? -.03 : .03);          // far stops: arrive with a short walk
    goal = s.at;
  });
  along.addEventListener("input", () => { begin(); if (free) roam(false); play(false); goal = along.value / 1000; if (goal > .98) did("walk_end"); });
  addEventListener("keydown", (ev) => {
    if (ev.target.closest("input,button,a") || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    if (!/^(Key[WASDQE]|Arrow)/.test(ev.code)) return;
    ev.preventDefault(); keys.add(ev.code);
    if (!free) roam(true);
  });
  addEventListener("keyup", (ev) => keys.delete(ev.code));
  addEventListener("blur", () => keys.clear());

  let hold = null;
  canvas.addEventListener("pointerdown", (ev) => { begin(); hold = { id: ev.pointerId, x: ev.clientX, y: ev.clientY }; canvas.setPointerCapture(ev.pointerId); if (playing) play(false); });
  canvas.addEventListener("pointermove", (ev) => {
    if (!hold || hold.id !== ev.pointerId) return;
    const k = b.camera.fov * Math.PI / 180 / innerHeight, who = free || glance;
    who.yaw += (ev.clientX - hold.x) * k;
    const base = free ? 0 : walk.at(t).pitch;
    who.pitch = Math.min(1.3 - base, Math.max(-1.3 - base, who.pitch + (ev.clientY - hold.y) * k));
    hold.x = ev.clientX; hold.y = ev.clientY; b.touch();
  });
  for (const e of ["pointerup", "pointercancel"]) canvas.addEventListener(e, () => { hold = null; });
  canvas.addEventListener("wheel", (ev) => { if (free) return; ev.preventDefault(); play(false); goal = Math.min(1, Math.max(0, goal + ev.deltaY / 1000 * 1.6 / walk.metres)); }, { passive: false });

  const knob = stick.firstElementChild;
  const lean = (ev) => {
    const r = stick.getBoundingClientRect(); let x = (ev.clientX - r.left) / r.width * 2 - 1, y = (ev.clientY - r.top) / r.height * 2 - 1;
    const l = Math.max(1, Math.hypot(x, y)); push.x = x / l; push.y = y / l;
    knob.style.transform = `translate(${push.x * 34}px,${push.y * 34}px)`;
  };
  stick.addEventListener("pointerdown", (ev) => { stick.setPointerCapture(ev.pointerId); lean(ev); });
  stick.addEventListener("pointermove", (ev) => { if (stick.hasPointerCapture(ev.pointerId)) lean(ev); });
  for (const e of ["pointerup", "pointercancel"]) stick.addEventListener(e, () => { push.x = push.y = 0; knob.style.transform = ""; });
}

window.WALK = { get building() { return b; }, get walk() { return walk; }, get state() { return { t, goal, playing, free: free && { ...free }, exposure }; } };
