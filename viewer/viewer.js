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

const FLOORS = ["F", "B", "G", "1", "2", "R"];
const NAME = {
  raft: ["Raft", "لبشة"], footing: ["Footing", "قاعدة"], neck: ["Column neck", "رقبة عمود"], column: ["Column", "عمود"], wall: ["RC wall", "جدار خرساني"],
  beam: ["Beam", "جسر"], slab: ["Slab", "بلاطة"], stair: ["Stair", "درج"], parapet: ["Parapet column", "عمود دروة"],
  "block-white": ["White block wall", "جدار طابوق أبيض"], "block-black": ["Black block wall", "جدار طابوق أسود"],
  window: ["Window", "نافذة"], door: ["Door", "باب"], facade: ["Facade element", "عنصر واجهة"],
};
const SECTIONS = [["F", "Foundations", "الأساسات"], ["B", "Basement", "السرداب"], ["G", "Ground floor", "الأرضي"], ["1", "First floor", "الأول"],
  ["2", "Second floor", "الثاني"], ["R", "Roof rooms", "غرف السطح"], ["X", "Outside works", "أعمال خارجية"], ["W", "Blockwork", "الطابوق"]];

const view = {
  layers: new Set(["concrete", "architecture"]), floors: new Set(), hidden: new Set(), only: null,
  xray: false, explode: 0, axis: "", cut: .6, flip: false, selected: -1, row: null, section: "G",
};
const floorOf = (e) => (e.floor === "T" ? "R" : e.floor);
const layerOf = (e) => Object.keys(DISCIPLINE).find((d) => DISCIPLINE[d].includes(e.cat));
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
tabs.forEach((t, i) => {
  t.addEventListener("click", () => openTab(t.id.slice(4)));
  t.addEventListener("keydown", (e) => {
    const forward = document.documentElement.dir === "rtl" ? "ArrowLeft" : "ArrowRight", back = forward === "ArrowLeft" ? "ArrowRight" : "ArrowLeft";
    const d = e.key === forward ? 1 : e.key === back ? -1 : 0;
    if (d) openTab(tabs[(i + d + tabs.length) % tabs.length].id.slice(4), true);
  });
});

start().catch((err) => {
  console.error(err);
  $("status").removeAttribute("data-en"); $("status").textContent = say("The model could not load. Reload the page to try again.", "تعذّر تحميل النموذج. أعد تحميل الصفحة للمحاولة مرة أخرى.");
});

async function start() {
  if (!webglAvailable()) return withoutWebgl();
  b = new Building($("canvas"), { edgeOpacity: .32 });
  model = await b.loadModel("../assets/models/villa-01/model.json");
  await b.loadGroup("structure");
  const ground = groundPlane(b, .16); ground.position.y = -.02; b.scene.add(ground);
  controls = new OrbitControls(b.camera, $("canvas"));
  Object.assign(controls, { enableDamping: !calm, dampingFactor: .1, minDistance: 3, maxDistance: b.radius * 9, screenSpacePanning: true });
  controls.addEventListener("change", () => b.touch());
  controls.addEventListener("start", () => { flight = null; $("hint").style.opacity = 0; });
  b.resize(); look("iso", true);
  wire(); BASE.onLang(paint); apply();
  $("status").removeAttribute("data-en"); $("status").textContent = "";
  requestAnimationFrame(frame);
  await b.loadGroup("masonry"); await b.loadGroup("openings");
}

/* the BOQ and a still image remain useful without 3D */
async function withoutWebgl() {
  model = await fetch("../assets/models/villa-01/model.json" + VERSION).then((r) => r.json());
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
    let ghost = view.xray && seeThrough(e), red = i === view.selected;
    if (view.only !== null && i !== view.only) ghost = true;
    if (rows) { red = e.boq.some((r) => rows.has(String(r))); ghost = !red; if (red) shown = true; }
    b.set(i, shown ? 1 : 0, (FLOORS.indexOf(f) - 1) * lift, red ? 1 : 0, ghost && !red ? 1 : 0);
  });
  const lo = b.box.min, hi = b.box.max, cut = b.uniforms.uCut.value;
  if (view.axis) {
    const a = view.axis, up = a === "y" ? lift * 4 : 0, at = lo[a] + (hi[a] + up - lo[a]) * view.cut, s = view.flip ? -1 : 1;
    cut.set(a === "x" ? s : 0, a === "y" ? s : 0, a === "z" ? s : 0, at * s);
    $("cutAt").textContent = a === "y" ? (at >= 0 ? "+" : "−") + num(Math.abs(at), 2) + " m" : num(at - lo[a], 2) + " m";
  } else cut.set(0, 1, 0, 1e6);
  b.uniforms.uGhost.value = view.xray && view.only === null && !rows ? .28 : .25;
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
  $("layers").addEventListener("change", (e) => { view.layers[e.target.checked ? "add" : "delete"](e.target.value); apply(); });
  $("xray").addEventListener("change", (e) => { view.xray = e.target.checked; apply(); });
  $("floors").addEventListener("click", (e) => {
    const f = e.target.closest("[data-f]"); if (!f) return;
    if (!f.dataset.f) view.floors.clear(); else view.floors[view.floors.has(f.dataset.f) ? "delete" : "add"](f.dataset.f);
    clearRow(); paintFloors(); apply(); $("floors").querySelector(`[data-f="${f.dataset.f}"]`).focus();
  });
  $("explode").addEventListener("input", (e) => { view.explode = e.target.value / 100 * 4.5; });
  $("axis").addEventListener("click", (e) => {
    const a = e.target.closest("[data-axis]"); if (!a) return;
    view.axis = a.dataset.axis; view.flip = view.axis === "x" || view.axis === "z" ? view.flip : false;
    for (const x of $("axis").children) x.setAttribute("aria-pressed", x === a);
    $("cutRow").hidden = !view.axis; apply();
  });
  $("cut").addEventListener("input", (e) => { view.cut = e.target.value / 1000; apply(); });
  $("flip").addEventListener("click", () => { view.flip = !view.flip; apply(); });

  const canvas = $("canvas");
  let down = null, fingers = 0;
  canvas.addEventListener("pointerdown", (e) => { fingers++; down = fingers === 1 && e.button === 0 ? [e.clientX, e.clientY] : null; });
  const lift1 = () => { fingers = Math.max(0, fingers - 1); };
  canvas.addEventListener("pointercancel", lift1);
  canvas.addEventListener("pointerup", (e) => {
    lift1();
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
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
    if (act === "only") { view.only = view.only === null ? view.selected : null; apply(); paintInfo(); }
    if (act === "all") { view.hidden.clear(); view.only = null; apply(); paintInfo(); }
    if (act === "row") { view.section = e.target.closest("[data-section]").dataset.section; pickRow(e.target.closest("[data-row]").dataset.row); openTab("boq", true); }
  });
  wireBoq();
}

function select(i) {
  view.selected = i; view.only = null; clearRow();
  apply(); paintInfo();
  if (i >= 0) openTab("info");
}
function hideSelected() {
  if (view.selected < 0) return;
  view.hidden.add(view.selected); view.only = null; view.selected = -1; apply(); paintInfo();
}
function clearRow() { if (view.row !== null) { view.row = null; paintBoq(); } }

/* ---------- panel text ---------- */
function paint() { paintFloors(); paintInfo(); paintBoq(); paintAbsent(); }

function paintAbsent() {
  $("absent").textContent = say("Reinforcement and MEP are not in this web model, so they stay off.", "حديد التسليح والأعمال الكهروميكانيكية غير موجودة في هذا النموذج، لذلك هي غير مفعّلة.");
}

function paintFloors() {
  $("floors").innerHTML = [["", say("All", "الكل")], ...FLOORS.map((id) => { const l = model.levels.find((x) => x.id === id); return [id, l[BASE.lang]]; })]
    .map(([id, name]) => `<button type="button" data-f="${id}" aria-pressed="${id ? view.floors.has(id) : !view.floors.size}">${name}</button>`).join("");
}

function size(e) {
  const [x, y, z] = e.dims, long = Math.max(x, z), short = Math.min(x, z), m = say(" m", " م");
  const row = (en, ar, v) => [say(en, ar), ltr(v) + m];
  if (e.cat === "column" || e.cat === "parapet") return [row("Section", "المقطع", `${num(short, 2)} × ${num(long, 2)}`), row("Height", "الارتفاع", num(y, 2))];
  if (e.cat === "beam") return [row("Length", "الطول", num(long, 2)), row("Width × depth", "العرض × العمق", `${num(short, 2)} × ${num(y, 2)}`)];
  if (["slab", "raft", "footing"].includes(e.cat)) return [row("Overall plan size", "أبعاد المسقط", `${num(long, 2)} × ${num(short, 2)}`), row("Thickness", "السماكة", num(y, 2))];
  if (e.cat === "wall" || e.cat.startsWith("block")) return [row("Length", "الطول", num(long, 2)), row("Height", "الارتفاع", num(y, 2)), row("Thickness", "السماكة", num(e.t ?? short, 2))];
  return [row("Overall size", "الأبعاد الكلية", `${num(long, 2)} × ${num(short, 2)} × ${num(y, 2)}`)];
}

const rowById = (no) => model.boq.find((r) => String(r.no) === String(no));
const unit = (r) => (r.unit === "m3" ? say(" m³", " م³") : say(" m²", " م²"));
const sectionOf = (r) => (r.unit === "m2" ? "W" : r.floor);

function paintInfo() {
  const e = model.elements[view.selected], reset = view.hidden.size ? `<button type="button" class="btn btn-line" data-act="all">${say("Show hidden", "أظهر المخفي")}</button>` : "";
  if (!e) {
    $("info").innerHTML = `<p>${say("Click any element in the model to see its size, material and BOQ row.", "انقر على أي عنصر في النموذج لترى أبعاده ومادته وبند الكميات.")}</p><div class="cta" style="margin-top:18px">${reset}</div>`;
    return;
  }
  const level = model.levels.find((l) => l.id === floorOf(e)), facts = size(e);
  if (e.vol) facts.push([say("Volume in the model", "الحجم في النموذج"), ltr(num(e.vol, 3)) + say(" m³", " م³")]);
  if (e.mat) facts.push([say("Concrete grade", "رتبة الخرسانة"), ltr(e.mat)]);
  const rows = e.boq.map(rowById);
  $("info").innerHTML = `<p class="what">${say(...NAME[e.cat])}</p><p class="where">${level[BASE.lang]}</p>
    <dl class="qty">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
    <h2>${rows.length > 1 ? say("Counted in one of these BOQ rows", "محسوب ضمن أحد هذه البنود") : say("BOQ row", "بند الكميات")}</h2>
    ${rows.length ? `<table class="bill"><tbody>${rows.map((r) => `<tr><td><button type="button" data-act="row" data-row="${r.no}" data-section="${sectionOf(r)}">${r[BASE.lang]}${r.floor ? ", " + SECTIONS.find((s) => s[0] === r.floor)[BASE.lang === "ar" ? 2 : 1] : ""}</button></td><td class="num">${num(r.qty, r.unit === "m3" ? 3 : 2)}${unit(r)}</td></tr>`).join("")}</tbody></table>`
      : `<p>${say("This element is not linked to a row in the sample BOQ.", "هذا العنصر غير مرتبط ببند في عينة جدول الكميات.")}</p>`}
    <div class="cta" style="margin-top:22px"><button type="button" class="btn btn-line" data-act="hide">${say("Hide", "إخفاء")}</button>
    <button type="button" class="btn btn-line" data-act="only">${view.only === null ? say("Isolate", "عزل") : say("Show the rest", "أظهر الباقي")}</button>${reset}</div>`;
}

function wireBoq() {
  $("boq").addEventListener("click", (e) => {
    const s = e.target.closest("[data-s]"), r = e.target.closest("[data-row]");
    if (s) { view.section = s.dataset.s; pickRow(null); $("boq").querySelector(`[data-s="${view.section}"]`).focus(); }
    if (r) { pickRow(view.row === r.dataset.row ? null : r.dataset.row); $("boq").querySelector(`[data-row="${r.dataset.row}"]`).focus(); }
  });
}
function pickRow(no) { view.row = no; view.selected = -1; view.only = null; paintBoq(); if (b) { apply(); paintInfo(); } }

function paintBoq() {
  const ar = BASE.lang === "ar", W = view.section === "W", rows = model.boq.filter((r) => sectionOf(r) === view.section), dp = W ? 2 : 3;
  const chosen = view.row === null ? null : rowById(view.row), check = chosen && model.check.find((c) => c.rows.map(String).includes(view.row));
  $("boq").innerHTML = `<div class="chips">${SECTIONS.map(([id, en, a]) => `<button type="button" data-s="${id}" aria-pressed="${id === view.section}">${ar ? a : en}</button>`).join("")}</div>
    <table class="bill"><thead><tr><th scope="col">${say("Item", "البند")}</th><th scope="col" class="num">${W ? say("Blocks", "حبة") : say("Grade", "الرتبة")}</th><th scope="col" class="num">${W ? say("m²", "م²") : say("m³", "م³")}</th></tr></thead>
    <tbody>${rows.map((r) => `<tr><td><button type="button" data-row="${r.no}" aria-pressed="${view.row === String(r.no)}">${ar ? r.ar : r.en}</button></td><td class="num">${W ? num(r.blocks, 0) : r.grade}</td><td class="num">${num(r.qty, dp)}</td></tr>`).join("")}</tbody>
    <tfoot><tr><td colspan="2">${say("Subtotal", "المجموع")}</td><td class="num">${num(rows.reduce((t, r) => t + r.qty, 0), dp)}</td></tr></tfoot></table>
    ${chosen ? `<p class="fine">${check && check.model === null
      ? say("Revit reports no volume for stairs, so this row is shown but not compared.", "لا يعطي ريفيت حجماً للأدراج، لذلك يظهر هذا البند دون مقارنة.")
      : check
      ? (check.rows.length > 1
        ? say(`This row is measured together with ${check.rows.length - 1} other. BOQ total ${num(check.boq, 2)}, web model ${num(check.model, 2)}${unit(chosen)}.`, `هذا البند مقاس مع بنود أخرى. مجموع الجدول ${num(check.boq, 2)}، والنموذج ${num(check.model, 2)}${unit(chosen)}.`)
        : say(`BOQ ${num(check.boq, 2)}, web model ${num(check.model, 2)}${unit(chosen)}.`, `الجدول ${num(check.boq, 2)}، والنموذج ${num(check.model, 2)}${unit(chosen)}.`)
          + (W ? say(" The BOQ takes length by height less openings. The model area is net after joins.", " الجدول يحسب الطول × الارتفاع ناقص الفتحات، ومساحة النموذج صافية بعد التقاطعات.") : ""))
      : say("This row is in the BOQ but has no geometry in the web model.", "هذا البند موجود في الجدول وليس له عنصر في هذا النموذج.")}</p>` : ""}`;
}
