/* ============================================================
   BASE · BIM viewer
   Everything shown about an element comes from assets/models/<id>/model.json:
   sizes and volumes measured on the model, quantities copied from the issued BOQ.
   ============================================================ */
import { Building, THREE, VERSION, DISCIPLINE, groundPlane, webglAvailable } from "../js/bim.js";
import { OrbitControls } from "../assets/vendor/three/OrbitControls.js";

const $ = (id) => document.getElementById(id), BASE = window.BASE;
const say = (en, ar) => (BASE.lang === "ar" ? ar : en);
const num = (v, dp) => v.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp });
const ltr = (s) => `<span class="num">${s}</span>`;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

const MODEL = "villa-01", did = (name, data) => { BASE.track?.(name, { model: MODEL, ...data }); BASE.useModel?.(MODEL); };

const FLOORS = ["F", "B", "G", "1", "2", "R"];
const NAME = {
  raft: ["Raft", "لبشة"], footing: ["Footing", "قاعدة"], neck: ["Column neck", "رقبة عمود"], column: ["Column", "عمود"], wall: ["RC wall", "جدار خرساني"],
  beam: ["Beam", "جسر"], slab: ["Slab", "بلاطة"], stair: ["Stair", "درج"], parapet: ["Parapet column", "عمود دروة"],
  "block-white": ["White block wall", "جدار طابوق أبيض"], "block-black": ["Black block wall", "جدار طابوق أسود"],
  window: ["Window", "نافذة"], door: ["Door", "باب"], facade: ["Facade element", "عنصر واجهة"],
};
const SECTIONS = [["F", "Foundations", "الأساسات"], ["B", "Basement", "السرداب"], ["G", "Ground floor", "الدور الأرضي"], ["1", "First floor", "الدور الأول"],
  ["2", "Second floor", "الدور الثاني"], ["R", "Roof rooms", "غرف السطح"], ["X", "Outside works", "الأعمال الخارجية"], ["W", "Blockwork", "الطابوق"]];

const view = {
  layers: new Set(["concrete", "white", "black", "openings"]), floors: new Set(), hidden: new Set(), only: null,
  clear: "", clearBy: 1, clash: null, explode: 0, axis: "", cut: .6, flip: false, selected: -1, row: null, section: "G",
};
const floorOf = (e) => (e.floor === "T" ? "R" : e.floor);
const LAYERS = ["concrete", "white", "black", "openings"];
const layerOf = (e) => (e.cat === "block-white" ? "white" : e.cat === "block-black" ? "black" : DISCIPLINE.concrete.includes(e.cat) ? "concrete" : "openings");
const seeThrough = (e) => e.cat.startsWith("block") || e.cat === "wall" || e.cat === "facade";

let b, controls, model, lift = 0, flight = null;

/* ---------- tabs ---------- */
const tabs = [...document.querySelectorAll('[role="tab"]')];
function openTab(id, focus) {
  for (const t of tabs) {
    const on = t.id === "tab-" + id;
    t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1;
    $(t.getAttribute("aria-controls")).hidden = !on;
    if (on && focus) t.focus();
  }
}
tabs.forEach((t) => {
  t.addEventListener("click", () => openTab(t.id.slice(4)));
  t.addEventListener("keydown", (e) => {
    const forward = document.documentElement.dir === "rtl" ? "ArrowLeft" : "ArrowRight", back = forward === "ArrowLeft" ? "ArrowRight" : "ArrowLeft";
    const d = e.key === forward ? 1 : e.key === back ? -1 : 0;
    if (!d) return;
    const seen = tabs.filter((x) => !x.hidden); openTab(seen[(seen.indexOf(t) + d + seen.length) % seen.length].id.slice(4), true);
  });
});

const began = performance.now();
BASE.track?.("model_open", { model: MODEL }); BASE.useModel?.(MODEL, null, false);
start().catch((err) => {
  console.error(err); BASE.track?.("model_fail", { model: MODEL, why: err?.name });
  $("status").removeAttribute("data-en"); $("status").textContent = say("The model could not load. Reload the page to try again.", "تعذّر تحميل النموذج. أعد تحميل الصفحة وحاول مرة أخرى.");
});

async function start() {
  if (!webglAvailable()) return withoutWebgl();
  b = new Building($("canvas"), { edgeOpacity: .32 });
  model = await b.loadModel("/assets/models/villa-01/model.json");
  await b.loadGroup("structure");
  const ground = groundPlane(b, .16); ground.position.y = -.02; b.scene.add(ground);
  controls = new OrbitControls(b.camera, $("canvas"));
  Object.assign(controls, { enableDamping: !calm, dampingFactor: .1, minDistance: 3, maxDistance: b.radius * 9, screenSpacePanning: true });
  controls.addEventListener("change", () => b.touch());
  controls.addEventListener("start", () => { flight = null; $("hint").style.opacity = 0; });
  b.resize(); look("iso", true);
  wire(); BASE.onLang(paint); apply();
  $("status").removeAttribute("data-en"); $("status").textContent = "";
  requestAnimationFrame(frame); BASE.track?.("model_load", { model: MODEL, ms: Math.round(performance.now() - began) });
  await b.loadGroup("masonry"); await b.loadGroup("openings");
}

/* the BOQ and a still image remain useful without 3D */
async function withoutWebgl() {
  BASE.track?.("model_fail", { model: MODEL, why: "no-webgl" });
  document.querySelector(".cams-end").hidden = true;
  model = await fetch("/assets/models/villa-01/model.json" + VERSION).then((r) => r.json());
  $("canvas").hidden = true; document.querySelector(".view-still").hidden = false; document.querySelector(".cams").hidden = true; $("hint").hidden = true;
  $("status").removeAttribute("data-en"); $("status").textContent = "";
  for (const t of tabs.slice(0, 3)) t.hidden = true;
  openTab("boq"); wireBoq(); BASE.onLang(paintBoq);
}

/* ---------- state → model ---------- */
function apply() {
  const rows = view.row === null ? null : new Set([view.row]);
  model.elements.forEach((e, i) => {
    const f = floorOf(e);
    let shown = view.layers.has(layerOf(e)) && (!view.floors.size || view.floors.has(f)) && !view.hidden.has(i);
    let ghost = view.clear === "all" || (view.clear && seeThrough(e)) ? view.clearBy : 0, red = i === view.selected;
    if (view.only !== null && i !== view.only) ghost = 1;
    if (rows) { red = e.boq.some((r) => rows.has(String(r))); ghost = red ? 0 : 1; if (red) shown = true; }
    if (view.clash) { red = view.clash.elements.includes(i); ghost = red ? 0 : 1; if (red) shown = true; }
    b.set(i, shown ? 1 : 0, (FLOORS.indexOf(f) - 1) * lift, red ? 1 : 0, red ? 0 : ghost);
  });
  const lo = b.box.min, hi = b.box.max, cut = b.uniforms.uCut.value;
  if (view.axis) {
    const a = view.axis, up = a === "y" ? lift * 4 : 0, at = lo[a] + (hi[a] + up - lo[a]) * view.cut, s = view.flip ? -1 : 1;
    cut.set(a === "x" ? s : 0, a === "y" ? s : 0, a === "z" ? s : 0, at * s);
    $("cutAt").textContent = a === "y" ? (at >= 0 ? "+" : "−") + num(Math.abs(at), 2) + " m" : num(at - lo[a], 2) + " m";
  } else cut.set(0, 1, 0, 1e6);
  b.uniforms.uGhost.value = view.clear && view.only === null && !rows ? .28 : .25;
  b.touch(true);
}

function visibleBox() {
  const box = new THREE.Box3(), rise = new THREE.Vector3();      // where the floors will settle, not where they are now
  model.elements.forEach((e, i) => { if (b.state[i * 4] > .5 && b.state[i * 4 + 3] < .5) { const x = b.elementBox(i); if (x) box.union(x.translate(rise.set(0, (FLOORS.indexOf(floorOf(e)) - 1) * (view.explode - lift), 0))); } });
  return box.isEmpty() ? b.box.clone() : box;
}

/* ---------- camera ---------- */
const DIRECTION = { iso: [-.72, .42, .82], top: [0, 1, .0001], front: [-1, .06, 0], side: [0, .06, 1] };
function look(name, now) {
  const box = name === "fit" ? visibleBox() : b.box.clone().expandByVector(new THREE.Vector3(0, view.explode * 2.4, 0));
  const target = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
  const dir = name === "fit" ? b.camera.position.clone().sub(controls.target) : new THREE.Vector3(...DIRECTION[name]);
  const half = THREE.MathUtils.degToRad(b.camera.fov / 2), d = r / Math.sin(half) * Math.max(1, 1 / b.camera.aspect);
  const position = target.clone().addScaledVector(dir.normalize(), d);
  if (now || calm) { controls.target.copy(target); b.camera.position.copy(position); controls.update(); b.touch(); return; }
  flight = { start: performance.now(), from: b.camera.position.clone(), to: position, a: controls.target.clone(), b: target };
}

function frame() {
  requestAnimationFrame(frame);
  b.resize();
  if (flight) {
    const t = Math.min(1, (performance.now() - flight.start) / 700), k = t * t * (3 - 2 * t);
    b.camera.position.lerpVectors(flight.from, flight.to, k); controls.target.lerpVectors(flight.a, flight.b, k);
    b.touch(); if (t === 1) flight = null;
  }
  if (Math.abs(lift - view.explode) > .002) { lift = calm ? view.explode : lift + (view.explode - lift) * .2; apply(); }
  else if (lift !== view.explode) { lift = view.explode; apply(); }
  controls.update(); b.render();
}

/* ---------- controls ---------- */
function wire() {
  document.querySelector(".cams").addEventListener("click", (e) => { const c = e.target.closest("[data-cam]"); if (c) look(c.dataset.cam); });
  $("layers").addEventListener("change", (e) => { view.layers[e.target.checked ? "add" : "delete"](e.target.value); paintLayers(); apply(); });
  $("layers").addEventListener("click", (e) => {
    const only = e.target.closest("[data-only]")?.dataset.only; if (!only) return;
    const alone = view.layers.size === 1 && view.layers.has(only);
    view.layers = new Set(alone ? LAYERS : [only]); clearRow(); paintLayers(); apply(); did("model_isolate", { layer: only });
  });
  $("clear").addEventListener("click", (e) => { const c = e.target.closest("[data-clear]"); if (c) { view.clear = c.dataset.clear; paintLayers(); apply(); } });
  $("clearBy").addEventListener("input", (e) => { view.clearBy = e.target.value / 100; apply(); });
  $("reset").addEventListener("click", () => { reset(); did("model_reset"); });
  $("full").addEventListener("click", () => { fullscreen(); did("model_full"); });
  document.addEventListener("fullscreenchange", paintFull);
  $("floors").addEventListener("click", (e) => {
    const f = e.target.closest("[data-f]"); if (!f) return;
    if (!f.dataset.f) view.floors.clear(); else view.floors[view.floors.has(f.dataset.f) ? "delete" : "add"](f.dataset.f);
    if (f.dataset.f) did("model_floor", { floor: f.dataset.f });
    clearRow(); paintFloors(); apply(); $("floors").querySelector(`[data-f="${f.dataset.f}"]`).focus();
  });
  $("explode").addEventListener("input", (e) => { view.explode = e.target.value / 100 * 4.5; if (view.explode > 0) did("model_explode"); });
  $("axis").addEventListener("click", (e) => {
    const a = e.target.closest("[data-axis]"); if (!a) return;
    view.axis = a.dataset.axis; view.flip = view.axis === "x" || view.axis === "z" ? view.flip : false;
    for (const x of $("axis").children) x.setAttribute("aria-pressed", x === a);
    $("cutRow").hidden = !view.axis; apply(); if (view.axis) did("model_section");
  });
  $("cut").addEventListener("input", (e) => { view.cut = e.target.value / 1000; apply(); });
  $("flip").addEventListener("click", () => { view.flip = !view.flip; apply(); });

  const canvas = $("canvas");
  canvas.addEventListener("wheel", () => did("model_zoom"), { passive: true });
  let down = null, fingers = 0;
  canvas.addEventListener("pointerdown", (e) => { fingers++; if (fingers === 2) did("model_zoom"); down = fingers === 1 && e.button === 0 ? [e.clientX, e.clientY] : null; });
  const lift1 = () => { fingers = Math.max(0, fingers - 1); };
  canvas.addEventListener("pointercancel", lift1);
  canvas.addEventListener("pointerup", (e) => {
    lift1();
    if (!down) return;
    if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return did("model_rotate");
    const r = canvas.getBoundingClientRect();
    select(b.pick((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2));
  });
  canvas.addEventListener("keydown", (e) => {
    if (e.key === "Escape") select(-1);
    if (e.key === "f" || e.key === "F") look("fit");
    if (e.key === "h" || e.key === "H") hideSelected();
  });
  $("info").addEventListener("click", (e) => {
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "hide") hideSelected();
    if (act === "only") { if (view.only === null) did("model_isolate", { layer: "one-element" }); view.only = view.only === null ? view.selected : null; apply(); paintInfo(); }
    if (act === "all") { view.hidden.clear(); view.only = null; apply(); paintInfo(); }
    if (act === "row") { view.section = e.target.closest("[data-section]").dataset.section; pickRow(e.target.closest("[data-row]").dataset.row); openTab("boq", true); }
  });
  wireBoq();
}

function select(i) {
  view.selected = i; view.only = null; view.clash = null; clearRow();
  apply(); paintInfo();
  if (i >= 0) { openTab("info"); did("model_element", { element: model.elements[i].cat }); }
}
/* everything back to the first view */
function reset() {
  Object.assign(view, { layers: new Set(LAYERS), only: null, clear: "", clearBy: 1, clash: null, explode: 0, axis: "", cut: .6, flip: false, selected: -1, row: null });
  view.floors.clear(); view.hidden.clear();
  $("explode").value = 0; $("cut").value = 600; $("clearBy").value = 100; $("cutRow").hidden = true;
  for (const x of $("axis").children) x.setAttribute("aria-pressed", !x.dataset.axis);
  paint(); apply(); look("iso");
}

/* iPhones have no full screen for pages, so there the panel folds away instead */
function fullscreen() {
  const app = $("app"), root = document.documentElement, fold = () => { app.classList.toggle("wide"); paintFull(); };
  if (document.fullscreenElement) document.exitFullscreen();
  else if (root.requestFullscreen && !app.classList.contains("wide")) root.requestFullscreen().catch(fold);
  else fold();
}
function paintFull() {
  const on = !!document.fullscreenElement || $("app").classList.contains("wide");
  document.body.classList.toggle("is-full", on); $("full").setAttribute("aria-pressed", on);
  $("full").textContent = on ? say("Exit", "خروج من ملء الشاشة") : say("Full screen", "ملء الشاشة"); b.touch();
}

function hideSelected() {
  if (view.selected < 0) return;
  view.hidden.add(view.selected); view.only = null; view.selected = -1; apply(); paintInfo();
}
function clearRow() { if (view.row !== null) { view.row = null; paintBoq(); } }

/* ---------- panel text ---------- */
function paint() { paintLayers(); paintClashes(); paintFull(); paintFloors(); paintInfo(); paintBoq(); paintAbsent(); }

function paintAbsent() {
  $("absent").textContent = say("Reinforcement and MEP are not in this web model.", "لا يتضمن هذا النموذج حديد التسليح ولا أعمال MEP.");
}

function paintLayers() {
  for (const box of $("layers").querySelectorAll("input")) box.checked = view.layers.has(box.value);
  for (const x of $("layers").querySelectorAll("[data-only]")) x.setAttribute("aria-pressed", view.layers.size === 1 && view.layers.has(x.dataset.only));
  for (const x of $("clear").children) x.setAttribute("aria-pressed", x.dataset.clear === view.clear);
  $("clearBy").hidden = !view.clear;
}

/* Coordination issues. model.clashes = [{ id, status: "open" | "resolved", trades: ["structure", "mep"], floor, elements: [index, index],
   title: { en, ar }, note: { en, ar }, decision: { en, ar } }]. The tab appears only when the model carries that list. */
const STATUS = { open: ["Open", "مفتوحة"], resolved: ["Resolved", "تم حلها"] };
const TRADE = { structure: ["Structure", "إنشائي"], architecture: ["Architecture", "معماري"], mep: ["MEP", "أعمال MEP"] };
const safe = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
function paintClashes() {
  const list = model.clashes || [], pane = $("pane-clash");
  $("tab-clash").hidden = !list.length; if (!list.length) return;
  pane.innerHTML = `<p>${say("Choose an issue to see the two elements in red.", "اختر ملاحظة لتمييز العنصرين المتعارضين باللون الأحمر.")}</p><ul class="issues">${list.map((c) => {
    const on = view.clash === c, level = model.levels.find((l) => l.id === c.floor);
    return `<li><button type="button" data-clash="${safe(c.id)}" aria-pressed="${on}"><b>${safe(c.id)}</b><span>${safe(c.title[BASE.lang])}</span><em>${say(...STATUS[c.status])}</em></button>
      ${on ? `<p>${c.trades.map((t) => say(...TRADE[t])).join(say(" and ", " و"))}${level ? say(", ", "، ") + level[BASE.lang] : ""}. ${safe(c.note?.[BASE.lang])}</p>${c.decision ? `<p>${say("Decision: ", "القرار: ")}${safe(c.decision[BASE.lang])}</p>` : ""}` : ""}</li>`;
  }).join("")}</ul>`;
  pane.onclick = (e) => {
    const id = e.target.closest("[data-clash]")?.dataset.clash; if (!id) return;
    const c = list.find((x) => String(x.id) === id); view.clash = view.clash === c ? null : c;
    Object.assign(view, { selected: -1, only: null, row: null }); paintClashes(); paintBoq(); apply(); look(view.clash ? "fit" : "iso");
    pane.querySelector(`[data-clash="${CSS.escape(id)}"]`).focus();
  };
}

function paintFloors() {
  $("floors").innerHTML = [["", say("All", "الكل")], ...FLOORS.map((id) => { const l = model.levels.find((x) => x.id === id); return [id, l[BASE.lang]]; })]
    .map(([id, name]) => `<button type="button" data-f="${id}" aria-pressed="${id ? view.floors.has(id) : !view.floors.size}">${name}</button>`).join("");
}

function size(e) {
  const [x, y, z] = e.dims, long = Math.max(x, z), short = Math.min(x, z), m = say(" m", " م");
  const row = (en, ar, v) => [say(en, ar), ltr(v) + m];
  if (e.cat === "column" || e.cat === "parapet") return [row("Section", "أبعاد المقطع", `${num(short, 2)} × ${num(long, 2)}`), row("Height", "الارتفاع", num(y, 2))];
  if (e.cat === "beam") return [row("Length", "الطول", num(long, 2)), row("Width × depth", "العرض × العمق", `${num(short, 2)} × ${num(y, 2)}`)];
  if (["slab", "raft", "footing"].includes(e.cat)) return [row("Overall plan size", "أبعاد المسقط الكلية", `${num(long, 2)} × ${num(short, 2)}`), row("Thickness", "السماكة", num(y, 2))];
  if (e.cat === "wall" || e.cat.startsWith("block")) return [row("Length", "الطول", num(long, 2)), row("Height", "الارتفاع", num(y, 2)), row("Thickness", "السماكة", num(e.t ?? short, 2))];
  return [row("Overall size", "الأبعاد الكلية", `${num(long, 2)} × ${num(short, 2)} × ${num(y, 2)}`)];
}

const rowById = (no) => model.boq.find((r) => String(r.no) === String(no));
const unit = (r) => (r.unit === "m3" ? say(" m³", " م³") : say(" m²", " م²"));
const sectionOf = (r) => (r.unit === "m2" ? "W" : r.floor);

function paintInfo() {
  const e = model.elements[view.selected], reset = view.hidden.size ? `<button type="button" class="btn btn-line" data-act="all">${say("Show hidden", "إظهار العناصر المخفية")}</button>` : "";
  if (!e) {
    $("info").innerHTML = `<p>${say("Click any element in the model to see its size, material and BOQ row.", "انقر على أي عنصر في النموذج لعرض أبعاده ومادته وبنده في جدول الكميات.")}</p><div class="cta" style="margin-top:18px">${reset}</div>`;
    return;
  }
  const level = model.levels.find((l) => l.id === floorOf(e)), facts = size(e);
  if (e.vol) facts.push([say("Volume in the model", "الحجم حسب النموذج"), ltr(num(e.vol, 3)) + say(" m³", " م³")]);
  if (e.mat) facts.push([say("Concrete grade", "رتبة الخرسانة"), ltr(e.mat)]);
  const rows = e.boq.map(rowById);
  $("info").innerHTML = `<p class="what">${say(...NAME[e.cat])}</p><p class="where">${level[BASE.lang]}</p>
    <dl class="qty">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
    <h2>${rows.length > 1 ? say("Counted in one of these BOQ rows", "العنصر محسوب ضمن أحد هذه البنود") : say("BOQ row", "بند جدول الكميات")}</h2>
    ${rows.length ? `<table class="bill"><tbody>${rows.map((r) => `<tr><td><button type="button" data-act="row" data-row="${r.no}" data-section="${sectionOf(r)}">${r[BASE.lang]}${r.floor ? ", " + SECTIONS.find((s) => s[0] === r.floor)[BASE.lang === "ar" ? 2 : 1] : ""}</button></td><td class="num">${num(r.qty, r.unit === "m3" ? 3 : 2)}${unit(r)}</td></tr>`).join("")}</tbody></table>`
      : `<p>${say("This element is not linked to a row in the sample BOQ.", "هذا العنصر غير مرتبط بأي بند في عينة جدول الكميات.")}</p>`}
    <div class="cta" style="margin-top:22px"><button type="button" class="btn btn-line" data-act="hide">${say("Hide", "إخفاء")}</button>
    <button type="button" class="btn btn-line" data-act="only">${view.only === null ? say("Isolate", "عزل") : say("Show the rest", "إظهار بقية العناصر")}</button>${reset}</div>`;
}

function wireBoq() {
  $("boq").addEventListener("click", (e) => {
    const s = e.target.closest("[data-s]"), r = e.target.closest("[data-row]");
    if (s) { view.section = s.dataset.s; pickRow(null); $("boq").querySelector(`[data-s="${view.section}"]`).focus(); }
    if (r) { pickRow(view.row === r.dataset.row ? null : r.dataset.row); $("boq").querySelector(`[data-row="${r.dataset.row}"]`).focus(); }
  });
}
function pickRow(no) { if (no !== null) did("boq_row", { element: "row-" + no }); view.row = no; view.clash = null; view.selected = -1; view.only = null; paintBoq(); if (b) { apply(); paintInfo(); } }

function paintBoq() {
  const ar = BASE.lang === "ar", W = view.section === "W", rows = model.boq.filter((r) => sectionOf(r) === view.section), dp = W ? 2 : 3;
  const chosen = view.row === null ? null : rowById(view.row), check = chosen && model.check.find((c) => c.rows.map(String).includes(view.row));
  $("boq").innerHTML = `<div class="chips">${SECTIONS.map(([id, en, a]) => `<button type="button" data-s="${id}" aria-pressed="${id === view.section}">${ar ? a : en}</button>`).join("")}</div>
    <table class="bill"><thead><tr><th scope="col">${say("Item", "البند")}</th><th scope="col" class="num">${W ? say("Blocks", "العدد (حبة)") : say("Grade", "رتبة الخرسانة")}</th><th scope="col" class="num">${W ? say("m²", "م²") : say("m³", "م³")}</th></tr></thead>
    <tbody>${rows.map((r) => `<tr><td><button type="button" data-row="${r.no}" aria-pressed="${view.row === String(r.no)}">${ar ? r.ar : r.en}</button></td><td class="num">${W ? num(r.blocks, 0) : r.grade}</td><td class="num">${num(r.qty, dp)}</td></tr>`).join("")}</tbody>
    <tfoot><tr><td colspan="2">${say("Subtotal", "الإجمالي الفرعي")}</td><td class="num">${num(rows.reduce((t, r) => t + r.qty, 0), dp)}</td></tr></tfoot></table>
    ${chosen ? `<p class="fine">${check && check.model === null
      ? say("Revit reports no volume for stairs, so this row is shown but not compared.", "لا يحسب Revit حجم الأدراج، لذلك نعرض هذا البند دون مقارنة.")
      : check
      ? (check.rows.length > 1
        ? say(`This row is measured together with ${check.rows.length - 1} other. BOQ total ${num(check.boq, 2)}, web model ${num(check.model, 2)}${unit(chosen)}.`, `هذا البند محسوب مع بنود أخرى. إجمالي جدول الكميات ${num(check.boq, 2)}، وفي النموذج ${num(check.model, 2)}${unit(chosen)}.`)
        : say(`BOQ ${num(check.boq, 2)}, web model ${num(check.model, 2)}${unit(chosen)}.`, `في جدول الكميات ${num(check.boq, 2)}، وفي النموذج ${num(check.model, 2)}${unit(chosen)}.`)
          + (W ? say(" The BOQ takes length by height less openings. The model area is net after joins.", " يحسب الجدول الطول × الارتفاع بعد خصم الفتحات، أما مساحة النموذج فهي صافية بعد خصم التقاطعات أيضاً.") : ""))
      : say("This row is in the BOQ but has no geometry in the web model.", "هذا البند موجود في جدول الكميات، ولا يوجد له عنصر في هذا النموذج.")}</p>` : ""}`;
}
