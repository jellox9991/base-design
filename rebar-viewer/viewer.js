/* ============================================================
   BASE · reinforcement viewer: panels, quantities, selection, guided tour.
   Any project in the same format opens here: the page only names its folder (docs: docs/REBAR_VIEWER.md).
   Counts, diameters and hosts come from the Revit export. Volumes, lengths and weights are calculated from its geometry.
   ============================================================ */
import { Scene3D, supported, HIDDEN, NORMAL, GHOST, SELECTED } from "./scene.js";

const VERSION = new URL(import.meta.url).search, $ = (id) => document.getElementById(id), BASE = window.BASE, app = $("app"), root = app.dataset.project;
const ar = BASE.lang === "ar", say = (en, a) => (ar ? a : en), two = (p) => p[ar ? 1 : 0];
const num = (v, dp = 0) => v.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp }), ltr = (s) => `<span class="num" dir="ltr">${s}</span>`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, phone = matchMedia("(max-width:900px)");
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const DIA = { 8: "#ffd60a", 10: "#ff9500", 12: "#ff3b30", 14: "#af52de", 16: "#3b82f6", 18: "#32d3e6", 20: "#34c759", 22: "#ff6fb1", 25: "#3040b0", 28: "#a2693f", 32: "#ff2fd0" };
const SPARE = ["#ffd60a", "#34c759", "#32d3e6", "#ff9500", "#af52de", "#ff6fb1", "#3b82f6", "#a2693f", "#ff3b30", "#9adf5b", "#c9b8ff", "#e0c08a", "#7fd1b9"];
const STEEL = hex("#d9774f"), CONCRETE = hex("#cfccc4"), RED = hex("#f90130");
const kg = (d) => d * d / 162, M_FLOOR = 3.2;                       // metres between floors at 100%

const S = { concrete: true, rebar: true, color: "dia", opacity: .18, mode: "xray", kinds: new Set(), floors: new Set(), dias: new Set(), hidden: new Set(), only: null, focus: null, sel: new Set(), barSet: null, light: false, showDia: null };
let M, V, ready = false, opened = performance.now();
const once = new Set(), ID = root.split("/").filter(Boolean).pop(), note = (name, data) => BASE.track(name, { model: ID, ...data });      // names and facts are the ones js/track.js and the office counter know
const track = (name, data) => { note(name, data); BASE.useModel?.(ID); }, trackOnce = (name, data) => { const k = name + (data?.layer || ""); if (!once.has(k)) { once.add(k); track(name, data); } };

/* ---------- loading ---------- */
const progress = (text, value) => { $("loadText").textContent = text; $("loadBar").value = value; };
function part(name, onProgress) {
  const f = M.files[name], url = new URL(f.url, new URL(root, location.href)).href + VERSION;
  const here = () => import("./decode.js" + VERSION).then((m) => m.load(url, f.bytes, onProgress));
  return new Promise((done, fail) => {
    let w; try { w = new Worker(new URL("./decode.js" + VERSION, import.meta.url), { type: "module" }); } catch (e) { here().then(done, fail); return; }
    w.onmessage = ({ data }) => { if (data.progress !== undefined) return onProgress(data.progress); w.terminate(); data.out ? done(data.out) : here().then(done, fail); };      // a worker that cannot fetch gets a second try on the page
    w.onerror = () => { w.terminate(); here().then(done, fail); };
    w.postMessage({ url, total: f.bytes });
  });
}
start().catch((e) => { console.error(e); $("loadBar").hidden = true; progress(say("The model could not load. Reload the page to try again.", "تعذّر تحميل النموذج. أعد تحميل الصفحة وحاول مرة أخرى."), 0); app.classList.add("failed"); note("model_fail", { why: e.name || "Error" }); });

async function start() {
  note("model_open"); BASE.useModel?.(ID, app, false);
  M = await fetch(root + "project.json" + VERSION).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  M.kinds.forEach((_, i) => M.elements.some((e) => e[0] === i) && S.kinds.add(i)); M.floors.forEach((_, i) => S.floors.add(i)); M.diameters.forEach((d) => S.dias.add(d));
  M.elements.forEach((e) => { e.sets = []; }); M.sets.forEach((s, i) => { if (s[0] >= 0) M.elements[s[0]].sets.push(i); });
  buildPanels(); quantities();
  if (!supported()) return fallback();
  try { V = new Scene3D($("canvas"), M, { calm }); } catch (e) { return fallback(); }
  $("canvas").addEventListener("webglcontextlost", (e) => { e.preventDefault(); progress(say("The 3D view stopped. Reload the page to open it again.", "توقف العرض ثلاثي الأبعاد. أعد تحميل الصفحة لمتابعة الاستعراض."), 0); $("loadBar").hidden = true; $("load").hidden = false; });
  const share = M.files.concrete.bytes / (M.files.concrete.bytes + M.files.rebar.bytes) * 80, steel = part("rebar", (p) => { S.steel = p; if (ready) progress(say("Loading reinforcement data", "جارٍ تحميل بيانات حديد التسليح"), share + p * (80 - share)); });
  steel.catch(() => {});
  V.addConcrete(await part("concrete", (p) => progress(say("Loading concrete structure", "جارٍ تحميل الهيكل الخرساني"), p * share)));
  ready = true; V.theme(false); wire(); buildCube(); apply(); view(M.cameras?.start || [.78, .5, 1], true); app.classList.add("on");
  progress(say("Loading reinforcement data", "جارٍ تحميل بيانات حديد التسليح"), share + (S.steel || 0) * (80 - share));
  const bars = await steel, breathe = () => new Promise((r) => setTimeout(r, 30));
  progress(say(`Preparing ${num(M.totals.bars)} reinforcement bars`, `جارٍ تجهيز ${num(M.totals.bars)} سيخ حديد`), 86); await breathe();
  V.addRebar(bars); progress(say("Optimizing interactive viewer", "جارٍ تجهيز العرض التفاعلي"), 95); await breathe();
  apply(); $("load").hidden = true; app.classList.add("done");
  note("model_load", { ms: Math.round(performance.now() - opened) });
  if (location.hash === "#tour") tour.start();
}
function fallback() {
  $("load").hidden = false; $("loadBar").hidden = true; app.classList.add("flat");
  progress(say("This device cannot open the 3D model. The quantities are listed on this page.", "جهازك لا يدعم عرض النموذج ثلاثي الأبعاد. يمكنك الاطلاع على الكميات في هذه الصفحة."), 0); note("model_fail", { why: "no-webgl" });
}

/* ---------- which elements and bars are in the picture ---------- */
const inPlay = (i) => { const e = M.elements[i]; return S.kinds.has(e[0]) && S.floors.has(e[1]) && !S.hidden.has(i) && (!S.only || S.only.has(i)); };
const barOn = (s) => S.dias.has(s[1]) && (s[0] < 0 ? loose() : (inPlay(s[0]) && (!S.focus || S.focus.has(s[0]))));
const loose = () => !S.only && !S.focus && !S.sel.size;          // bars whose host is not in the model belong to the whole, never to an element
const tint = (s) => (s[0] < 0 && S.color !== "dia" ? STEEL : S.color === "dia" ? hex(DIA[s[1]] || "#ffffff") : S.color === "kind" ? hex(SPARE[M.elements[s[0]][0] % SPARE.length]) : S.color === "floor" ? hex(SPARE[M.elements[s[0]][1] % SPARE.length]) : STEEL);
function apply() {
  if (V && ready) {
    const u = V.shared; u.uOpacity.value = S.concrete ? S.opacity : 0; u.uSelected.value = +($("selClear")?.value ?? 65) >= 100 ? 0 : 1 - ($("selClear")?.value ?? 65) / 100; u.uGhost.value = S.light ? .1 : .055;
    V.paint((i) => { if (!inPlay(i)) return [HIDDEN, 0, 0, 0]; if (S.sel.has(i)) return [SELECTED, ...RED]; if (S.focus && !S.focus.has(i)) return [GHOST, ...CONCRETE]; return [S.concrete ? NORMAL : HIDDEN, ...CONCRETE]; },
      (i) => { const s = M.sets[i]; if (!S.rebar || !barOn(s)) return [HIDDEN, 0, 0, 0]; return S.barSet === i ? [SELECTED, 255, 255, 255] : [S.sel.has(s[0]) ? SELECTED : NORMAL, ...tint(s)]; });
  }
  marks(); quantities();
}
function marks() {
  document.querySelectorAll("[data-mode]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.mode === S.mode));
  for (const [name, set] of [["dia", S.dias], ["kind", S.kinds], ["floor", S.floors]]) document.querySelectorAll(`input[data-${name}]`).forEach((b) => { b.checked = set.has(+b.getAttribute("data-" + name)); });
  $("opacity").value = Math.round((1 - S.opacity) * 100); $("opacityOut").textContent = Math.round((1 - S.opacity) * 100) + "%"; $("opacity").disabled = !S.concrete;
  document.querySelectorAll("#dias i").forEach((i) => { i.style.background = DIA[i.dataset.d] || "#fff"; });
  document.querySelectorAll("#kinds i,#floors i").forEach((i) => { i.hidden = S.color !== i.dataset.by; });
}

/* ---------- quantities ---------- */
const sum = (els, barOk = (s) => S.dias.has(s[1]), free = false) => { const r = { m3: 0, kg: 0, m: 0, bars: 0, n: 0 }, add = (s) => { if (barOk(s)) { r.kg += s[3] * kg(s[1]); r.m += s[3]; r.bars += s[2]; } }; if (free) M.sets.forEach((s) => s[0] < 0 && add(s)); for (const i of els) { r.n++; r.m3 += M.elements[i][3]; for (const k of M.elements[i].sets) add(M.sets[k]); } return r; };
const scopeOf = () => (S.sel.size ? [...S.sel] : M.elements.map((_, i) => i).filter((i) => inPlay(i) && (!S.focus || S.focus.has(i))));
function quantities() {
  const T = sum(M.elements.map((_, i) => i), () => true, true), list = scopeOf(), C = sum(list, undefined, loose()), shown = M.elements.filter((_, i) => inPlay(i)).length, m3 = say("m³", "م³"), t = say("t", "طن");
  const line = (label, from, a, b) => `<tr><th scope="row">${label}<small>${from}</small></th><td>${a}</td><td>${b}</td></tr>`, rv = say("Revit", "من Revit"), ca = say("calculated", "محسوب"), ratio = (q) => (q.m3 ? num(q.kg / q.m3, 1) : "—");
  $("totals").innerHTML = line(say("Concrete", "الخرسانة"), ca, ltr(num(T.m3, 1)) + " " + m3, ltr(num(C.m3, C.m3 < 10 ? 2 : 1)) + " " + m3) + line(say("Reinforcement", "حديد التسليح"), ca, ltr(num(T.kg / 1000, 2)) + " " + t, ltr(num(C.kg / 1000, 2)) + " " + t)
    + line(say("Reinforcement, kg", "وزن الحديد، كجم"), ca, ltr(num(T.kg)), ltr(num(C.kg))) + line(say("Bars", "عدد الأسياخ"), rv, ltr(num(T.bars)), ltr(num(C.bars))) + line(say("Bar length, m", "إجمالي طول الأسياخ، م"), ca, ltr(num(T.m)), ltr(num(C.m)))
    + line(say("Steel per m³", "الحديد لكل م³ خرسانة"), ca, ltr(ratio(T)) + " " + say("kg", "كجم"), ltr(ratio(C)) + " " + say("kg", "كجم")) + line(say("Visible elements", "العناصر الظاهرة"), rv, ltr(num(T.n)), ltr(num(shown))) + line(say("Selected elements", "العناصر المحددة"), rv, "", ltr(num(S.sel.size)));
  $("scopeNote").textContent = S.sel.size ? say("The second column counts the selected elements, with the diameters that are switched on.", "يعرض العمود الثاني كميات العناصر المحددة، للأقطار المختارة فقط.") : say("The second column follows the filters. A section cut does not change it.", "يتغير العمود الثاني حسب خيارات العرض، ولا يتأثر بصندوق القطع.");
  const inside = new Set(list); if (loose()) inside.add(-1); const rows = M.diameters.map((d) => { const r = { d, bars: 0, m: 0 }; for (const s of M.sets) if (s[1] === d && inside.has(s[0]) && S.dias.has(d)) { r.bars += s[2]; r.m += s[3]; } r.kg = r.m * kg(d); return r; }), all = rows.reduce((a, r) => a + r.kg, 0) || 1;
  $("byDia").innerHTML = `<thead><tr><th scope="col">Ø</th><th scope="col">${say("Bars", "العدد")}</th><th scope="col">${say("m", "م")}</th><th scope="col">${say("kg", "كجم")}</th><th scope="col">%</th></tr></thead><tbody>` + rows.map((r) => `<tr><th scope="row"><button type="button" data-spread="${r.d}" aria-expanded="${S.showDia === r.d}"><i style="background:${DIA[r.d] || "#fff"}"></i>${ltr(r.d)}</button></th><td>${ltr(num(r.bars))}</td><td>${ltr(num(r.m))}</td><td>${ltr(num(r.kg))}</td><td>${ltr(num(r.kg / all * 100, 1))}</td></tr>`).join("") + "</tbody>";
  const d = S.showDia; $("spread").innerHTML = "";
  if (d) {
    const by = (k, names) => names.map((n, i) => { let bars = 0, w = 0; for (const s of M.sets) if (s[1] === d && s[0] >= 0 && inside.has(s[0]) && M.elements[s[0]][k] === i) { bars += s[2]; w += s[3] * kg(d); } return bars ? `<tr><th scope="row">${esc(two(n.name))}</th><td>${ltr(num(bars))}</td><td>${ltr(num(w))}</td></tr>` : ""; }).join("");
    $("spread").innerHTML = [[say("by floor", "حسب الدور"), by(1, M.floors)], [say("by element", "حسب العنصر"), by(0, M.kinds)]].map(([n, r]) => `<h3>${ltr("Ø" + d)} ${n}</h3><table class="qt"><thead><tr><th></th><th scope="col">${say("Bars", "العدد")}</th><th scope="col">${say("kg", "كجم")}</th></tr></thead><tbody>${r}</tbody></table>`).join("");
  }
}

/* ---------- panels ---------- */
const MODES = [["solid", "Complete structure", "الهيكل كاملاً", { concrete: true, rebar: true, opacity: 1 }], ["concrete", "Concrete only", "الخرسانة فقط", { concrete: true, rebar: false, opacity: 1 }], ["rebar", "Rebar only", "حديد التسليح فقط", { concrete: false, rebar: true, color: "steel" }],
  ["xray", "Transparent concrete with rebar", "خرسانة شفافة مع الحديد", { concrete: true, rebar: true, opacity: .18 }], ["dia", "Rebar by diameter", "حديد التسليح حسب القطر", { concrete: false, rebar: true, color: "dia" }], ["kind", "Rebar by element", "حديد التسليح حسب العنصر", { concrete: false, rebar: true, color: "kind" }], ["floor", "Rebar by floor", "حديد التسليح حسب الدور", { concrete: false, rebar: true, color: "floor" }]];
function setMode(id) { S.mode = id; Object.assign(S, MODES.find((m) => m[0] === id)[3]); }
function buildPanels() {
  $("modes").innerHTML = MODES.map(([id, en, a]) => `<button type="button" data-mode="${id}" aria-pressed="false">${say(en, a)}</button>`).join("");
  const count = (k, i) => M.elements.filter((e) => e[k] === i).length, bars = (d) => M.sets.reduce((a, s) => a + (s[1] === d ? s[2] : 0), 0);
  $("dias").innerHTML = M.diameters.map((d) => `<label><input type="checkbox" data-dia="${d}" checked><i data-d="${d}"></i><span class="num" dir="ltr">Ø${d}</span><small class="num">${num(bars(d))}</small></label>`).join("");
  const rows = (name, items, k) => items.map((x, i) => (count(k, i) ? `<div><label><input type="checkbox" data-${name}="${i}" checked><i data-by="${name}" style="background:${SPARE[i % SPARE.length]}" hidden></i><span>${esc(two(x.name))}</span><small class="num">${count(k, i)}</small></label><button type="button" data-solo="${name}:${i}" aria-label="${say("Only", "فقط")}: ${esc(two(x.name))}">${say("only", "فقط")}</button></div>` : "")).join("");
  $("kinds").innerHTML = rows("kind", M.kinds, 0); $("floors").innerHTML = rows("floor", M.floors, 1);
  $("explodeFloors").innerHTML = M.floors.map((f, i) => `<button type="button" data-solo="floor:${i}">${esc(two(f.name))}</button>`).join("") + `<button type="button" data-all="floor">${say("All floors", "جميع الأدوار")}</button>`;
  $("views").innerHTML = VIEWS.map(([id, en, a]) => `<button type="button" data-view="${id}">${say(en, a)}</button>`).join("");
  $("cuts").innerHTML = [["plan", "Horizontal cut", "قطاع أفقي"], ["across", "Vertical cut across", "قطاع رأسي عرضي"], ["along", "Vertical cut along", "قطاع رأسي طولي"], ["", "Reset section", "إلغاء القطاع"]].map(([id, en, a]) => `<button type="button" data-cut="${id}">${say(en, a)}</button>`).join("");
  $("axes").innerHTML = [["X", 0, "Length", "الطول"], ["Y", 2, "Width", "العرض"], ["Z", 1, "Height", "الارتفاع"]].map(([n, k, en, a]) => `<div class="axis"><b dir="ltr">${n}</b><span>${say(en, a)}</span><output class="num" dir="ltr" id="cutOut${k}"></output><div class="pair" dir="ltr"><input type="range" min="0" max="1000" value="0" data-axis="${k}" data-end="lo" aria-label="${n} ${say("lower limit", "الحد الأدنى")}"><input type="range" min="0" max="1000" value="1000" data-axis="${k}" data-end="hi" aria-label="${n} ${say("upper limit", "الحد الأعلى")}"></div></div>`).join("");
  document.querySelectorAll('[data-fold]').forEach((b) => b.addEventListener("click", () => fold(b.dataset.fold, b.getAttribute("aria-expanded") === "true")));
  document.querySelectorAll("[data-sheet]").forEach((b) => b.addEventListener("click", () => { const open = b.getAttribute("aria-pressed") === "true"; document.querySelectorAll("[data-sheet]").forEach((x) => { const on = x === b && !open; x.setAttribute("aria-pressed", on); $(x.dataset.sheet).classList.toggle("open", on); }); }));
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-spread]"); if (b) { const d = +b.dataset.spread; S.showDia = S.showDia === d ? null : d; quantities(); document.querySelector(`[data-spread="${d}"]`)?.focus(); } });
  document.addEventListener("change", filters); document.addEventListener("click", clicks); marks();
}
function fold(side, shut) { app.classList.toggle("no-" + side, shut); const b = document.querySelector(`[data-fold="${side}"]`); b.setAttribute("aria-expanded", !shut); b.textContent = shut ? (side === "left" ? say("Show", "العرض") : say("Quantities", "الكميات")) : say("Hide", "إخفاء"); }
function filters(e) {
  const b = e.target; for (const [name, set] of [["dia", S.dias], ["kind", S.kinds], ["floor", S.floors]]) if (b.hasAttribute("data-" + name)) {
    const v = +b.getAttribute("data-" + name); b.checked ? set.add(v) : set.delete(v); S.focus = null; if (name !== "dia") keepSelection(); apply();
    if (name === "dia") track("model_isolate", { layer: "D" + v }); if (name === "floor") track("model_floor", { floor: M.floors[v].id });
  }
}
function clicks(e) {
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
  if (d.mode) { setMode(d.mode); apply(); }
  if (d.all) { const [set, from] = { dia: [S.dias, M.diameters], kind: [S.kinds, M.kinds.map((_, i) => i)], floor: [S.floors, M.floors.map((_, i) => i)] }[d.all]; from.forEach((v) => set.add(v)); S.focus = S.only = null; apply(); }
  if (d.solo) { const [name, i] = d.solo.split(":"), set = name === "kind" ? S.kinds : S.floors; set.clear(); set.add(+i); S.focus = S.only = null; keepSelection(); apply(); if (V) view(null); if (name === "floor") track("model_floor", { floor: M.floors[i].id }); }
  if (d.act) act(d.act);
}
function keepSelection() { S.sel = new Set([...S.sel].filter(inPlay)); S.barSet = null; describe(); }

/* ---------- selection ---------- */
const alike = (i) => { const e = M.elements[i]; return M.elements.map((_, k) => k).filter((k) => M.elements[k][0] === e[0] && M.elements[k][2] === e[2]); };
function select(i, more) { S.barSet = null; if (i === null) S.sel.clear(); else if (more) S.sel.has(i) ? S.sel.delete(i) : S.sel.add(i); else S.sel = new Set([i]); if (!S.sel.size) { S.focus = null; V.spin = false; } describe(); apply(); }
function describe() {
  const box = $("element"), n = S.sel.size; box.hidden = !n; if (!n) { box.innerHTML = ""; return; }
  const keep = $("selClear")?.value ?? 65, ids = [...S.sel], e = M.elements[ids[0]], q = sum(ids, () => true), [mark, size] = M.types[e[2]], one = n === 1 || ids.every((i) => M.elements[i][0] === e[0] && M.elements[i][2] === e[2]);
  const dl = (rows) => `<dl class="qty">${rows.filter(Boolean).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>`, dias = M.diameters.map((d) => { let k = 0; ids.forEach((i) => M.elements[i].sets.forEach((s) => { if (M.sets[s][1] === d) k += M.sets[s][2]; })); return k ? `${ltr("Ø" + d)} × ${ltr(num(k))}` : ""; }).filter(Boolean).join(say(", ", "، "));
  let html = `<h2 class="what">${one ? esc(two(M.kinds[e[0]].name)) + (mark ? " " + ltr(esc(mark)) : "") : say("Several elements", "عدة عناصر")}</h2>` + dl([n > 1 && [say("Selected", "العناصر المحددة"), ltr(n)], one && size && [say("Size", "المقاس"), ltr(esc(size))], (n === 1) && [say("Floor", "الدور"), esc(two(M.floors[e[1]].name))],
    [say("Concrete", "الخرسانة"), ltr(num(q.m3, 3)) + " " + say("m³", "م³")], [say("Bars", "عدد الأسياخ"), ltr(num(q.bars))], dias && [say("Diameters", "الأقطار"), dias], q.bars && [say("Bar length", "إجمالي طول الأسياخ"), ltr(num(q.m, 1)) + " " + say("m", "م")], q.bars && [say("Steel weight", "وزن الحديد"), ltr(num(q.kg, 1)) + " " + say("kg", "كجم")], q.bars && [say("Steel per m³", "الحديد لكل م³ خرسانة"), ltr(num(q.kg / q.m3, 1)) + " " + say("kg", "كجم")]]);
  if (!q.bars) html += `<p class="fine">${say("No bars in the Revit model are hosted by this element.", "لا توجد أسياخ مرتبطة بهذا العنصر في نموذج Revit.")}</p>`;
  if (S.barSet !== null) { const s = M.sets[S.barSet]; html += `<h3>${say("Bar set you clicked", "مجموعة الأسياخ التي اخترتها")}</h3>` + dl([[say("Diameter", "القطر"), ltr("Ø" + s[1] + " mm")], [say("Bars in the set", "عدد أسياخ المجموعة"), ltr(s[2])], [say("Average length", "متوسط الطول"), ltr(num(s[3] / s[2], 2)) + " " + say("m", "م")], [say("Weight", "الوزن"), ltr(num(s[3] * kg(s[1]), 1)) + " " + say("kg", "كجم")]]); }
  else if (q.bars && n === 1) html += `<p class="fine">${say("Click the selected element again to pick one of its bars.", "انقر على العنصر المحدد مرة أخرى لاختيار أحد أسياخه.")}</p>`;
  const acts = [["isolate", "Isolate selected", "عزل المحدد"], ["hide", "Hide selected", "إخفاء المحدد"], ["similar", "Show similar elements", "عرض العناصر المشابهة"], q.bars && ["bars", "Show associated reinforcement", "عرض حديد التسليح المرتبط"], ["zoom", "Zoom to selected", "تقريب العرض إلى المحدد"], ["orbit", "Orbit around it", "الدوران حول العنصر"], ["floor", "Only this floor", "هذا الدور فقط"], ["restore", "Restore all", "إظهار جميع العناصر"]].filter(Boolean);
  html += `<div class="acts">${acts.map(([id, en, a]) => `<button type="button" data-act="${id}"${id === "orbit" ? ` aria-pressed="${!!V?.spin}"` : ""}>${say(en, a)}</button>`).join("")}</div><label class="range" for="selClear"><span>${say("Selection transparency", "شفافية العنصر المحدد")}</span></label><input type="range" id="selClear" min="0" max="100" value="${keep}">`;
  box.innerHTML = html; $("selClear").addEventListener("input", apply);
}
function restore() { S.hidden.clear(); S.only = S.focus = S.barSet = null; S.sel.clear(); V.spin = false; M.kinds.forEach((_, i) => M.elements.some((e) => e[0] === i) && S.kinds.add(i)); M.floors.forEach((_, i) => S.floors.add(i)); M.diameters.forEach((d) => S.dias.add(d)); describe(); }
function act(id) {
  const ids = [...S.sel]; if (id !== "restore" && !ids.length) return;
  if (id === "isolate") { S.only = new Set(ids); S.focus = null; track("model_isolate", { layer: M.kinds[M.elements[ids[0]][0]].id }); }
  if (id === "hide") { ids.forEach((i) => S.hidden.add(i)); S.sel.clear(); S.focus = null; describe(); }
  if (id === "similar") { S.sel = new Set(ids.flatMap(alike).filter((i) => !S.hidden.has(i))); S.sel.forEach((i) => { S.kinds.add(M.elements[i][0]); S.floors.add(M.elements[i][1]); }); S.only = null; S.focus = new Set(S.sel); describe(); }
  if (id === "bars") { S.focus = new Set(ids); S.rebar = true; if (S.mode === "concrete") setMode("xray"); track("model_isolate", { layer: "bars" }); $("selClear").value = 85; }
  if (id === "floor") { S.floors = new Set(ids.map((i) => M.elements[i][1])); S.only = S.focus = null; }
  if (id === "orbit") { V.spin = !V.spin; describe(); if (V.spin) V.look(null, V.boxOf(ids), { pad: 1.7 }); }
  if (id === "restore") restore();
  apply(); if (id === "zoom" || id === "isolate" || id === "bars") V.look(null, V.boxOf(ids), { pad: id === "zoom" ? 1.6 : 1.25 }); if (id === "restore" || id === "similar" || id === "floor") view(null);
  document.querySelector(`[data-act="${id}"]`)?.focus({ preventScroll: true });
}

/* ---------- camera ---------- */
const VIEWS = [["iso1", "Isometric, front right", "أيزومتري أمامي أيمن", [1, .8, 1]], ["iso2", "Isometric, front left", "أيزومتري أمامي أيسر", [-1, .8, 1]], ["iso3", "Isometric, back right", "أيزومتري خلفي أيمن", [1, .8, -1]], ["iso4", "Isometric, back left", "أيزومتري خلفي أيسر", [-1, .8, -1]],
  ["top", "Top", "من الأعلى", [0, 1, .0001]], ["front", "Front", "من الأمام", [0, 0, 1]], ["back", "Back", "من الخلف", [0, 0, -1]], ["right", "Right side", "من اليمين", [1, 0, 0]], ["left", "Left side", "من اليسار", [-1, 0, 0]], ["below", "Below", "من الأسفل", [0, -1, .0001]]];
function view(dir, now) { const only = M.elements.map((_, i) => i).filter((i) => inPlay(i) && (!S.focus || S.focus.has(i))); V.look(dir, V.boxOf(only), { now, pad: phone.matches ? 1.08 : 1.06 }); }
function buildCube() {
  const faces = [["front", "translateZ(32px)"], ["back", "rotateY(180deg) translateZ(32px)"], ["right", "rotateY(90deg) translateZ(32px)"], ["left", "rotateY(-90deg) translateZ(32px)"], ["top", "rotateX(90deg) translateZ(32px)"], ["below", "rotateX(-90deg) translateZ(32px)"]], box = $("cubeBox");
  box.innerHTML = faces.map(([id, tr]) => { const v = VIEWS.find((x) => x[0] === id); return `<button type="button" data-view="${id}" style="transform:${tr}" aria-label="${say(v[1], v[2])}">${say({ right: "Right", left: "Left" }[id] || v[1], { right: "يمين", left: "يسار", front: "أمام", back: "خلف", top: "أعلى", below: "أسفل" }[id])}</button>`; }).join("");
  V.onFrame = () => { const e = V.camera.matrixWorldInverse.elements, f = (v) => (Math.abs(v) < 1e-5 ? 0 : v.toFixed(5)); box.style.transform = `matrix3d(${f(e[0])},${f(-e[1])},${f(e[2])},0,${f(-e[4])},${f(e[5])},${f(-e[6])},0,${f(e[8])},${f(-e[9])},${f(e[10])},0,0,0,0,1)`; };
}

/* ---------- section box ---------- */
function setCut() {
  const c = V.cut; c.on = c.lo.some((v) => v > 0) || c.hi.some((v) => v < 1);
  const g = [[V.min.x, V.max.x], [V.min.y, V.top()], [V.min.z, V.max.z]];
  g.forEach(([lo, hi], k) => { document.querySelector(`[data-axis="${k}"][data-end="lo"]`).value = c.lo[k] * 1000; document.querySelector(`[data-axis="${k}"][data-end="hi"]`).value = c.hi[k] * 1000; $("cutOut" + k).textContent = `${num((k === 1 ? lo : 0) + (hi - lo) * c.lo[k], 2)} – ${num((k === 1 ? lo : 0) + (hi - lo) * c.hi[k], 2)} m`; });
  document.querySelector('[data-pop="cut"]').classList.toggle("used", c.on); V.applyCut(); if (c.on) trackOnce("model_section");
}
/* ---------- everything the visitor can press ---------- */
function wire() {
  const canvas = $("canvas"); let down = null;
  canvas.addEventListener("pointerdown", (e) => { down = e.isPrimary ? [e.clientX, e.clientY, performance.now()] : null; canvas.classList.add("held"); });
  addEventListener("pointerup", () => canvas.classList.remove("held"));
  canvas.addEventListener("pointerup", (e) => {
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) trackOnce("model_rotate");
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6 || performance.now() - down[2] > 700 || e.button) return;
    let hit = V.pick(e.clientX, e.clientY); const more = e.shiftKey || e.ctrlKey || e.metaKey;
    if (hit && !more && S.sel.size === 1 && S.sel.has(hit.element)) { const bar = hit.set !== undefined ? hit : V.pick(e.clientX, e.clientY, true); if (bar && bar.element === hit.element && bar.set !== S.barSet) { S.barSet = bar.set; describe(); apply(); return; } }
    if (hit?.set !== undefined && !more) { select(hit.element); S.barSet = hit.set; describe(); apply(); } else select(hit ? hit.element : null, more && !!hit);
    if (hit) track("model_element", { element: M.kinds[M.elements[hit.element][0]].id });
  });
  canvas.addEventListener("wheel", () => trackOnce("model_zoom"), { passive: true });
  V.onTouch = () => { tour.pause(); if (S.sel.size && V.spin) { V.spin = false; describe(); } };
  $("opacity").addEventListener("input", () => { S.opacity = 1 - $("opacity").value / 100; S.mode = S.opacity === 1 ? "solid" : S.rebar ? "xray" : "concrete"; apply(); trackOnce("model_isolate", { layer: "see-through" }); });
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-view]"); if (b) { view(VIEWS.find((v) => v[0] === b.dataset.view)[3]); if (b.closest(".pop") && phone.matches) pop(null); } const c = e.target.closest("[data-cut]"); if (c) { const k = { plan: 1, across: 0, along: 2 }[c.dataset.cut]; V.cut.lo = [0, 0, 0]; V.cut.hi = [1, 1, 1]; if (k !== undefined) V.cut.hi[k] = .55; setCut(); } });
  $("axes").addEventListener("input", (e) => { const k = +e.target.dataset.axis, end = e.target.dataset.end; let v = e.target.value / 1000; v = end === "lo" ? Math.min(v, V.cut.hi[k] - .01) : Math.max(v, V.cut.lo[k] + .01); V.cut[end][k] = v; setCut(); });
  $("explode").addEventListener("input", () => explode($("explode").value / 100));
  document.querySelectorAll("[data-pop]").forEach((b) => b.addEventListener("click", () => pop(b.getAttribute("aria-expanded") === "true" ? null : b.dataset.pop)));
  $("fit").addEventListener("click", () => (S.sel.size ? V.look(null, V.boxOf([...S.sel]), { pad: 1.6 }) : view(null)));
  $("ortho").addEventListener("click", () => { const on = V.camera !== V.ortho; V.setOrtho(on); $("ortho").setAttribute("aria-pressed", on); });
  $("theme").addEventListener("click", () => { S.light = !S.light; document.body.dataset.theme = S.light ? "light" : "dark"; $("theme").setAttribute("aria-pressed", S.light); V.theme(S.light); apply(); });
  $("reset").addEventListener("click", () => { reset(); track("model_reset"); });
  $("full").addEventListener("click", () => { const el = document.documentElement; if (document.fullscreenElement) document.exitFullscreen(); else if (el.requestFullscreen) el.requestFullscreen().catch(() => big(true)); else big(!document.body.classList.contains("is-full")); });
  document.addEventListener("fullscreenchange", () => big(!!document.fullscreenElement));
  $("tourStart").addEventListener("click", () => tour.start()); $("tourPrev").addEventListener("click", () => tour.go(tour.at - 1)); $("tourNext").addEventListener("click", () => tour.go(tour.at + 1)); $("tourPlay").addEventListener("click", () => (tour.playing ? tour.pause() : tour.play())); $("tourAgain").addEventListener("click", () => { tour.go(0); tour.play(); }); $("tourExit").addEventListener("click", () => tour.exit());
  addEventListener("keydown", (e) => { if (e.key !== "Escape") return; if (document.querySelector(".pop:not([hidden])")) pop(null); else if (!$("tour").hidden) tour.exit(); else if (S.sel.size) select(null); });
  setCut();
}
function pop(id) { document.querySelectorAll(".pop").forEach((p) => { p.hidden = p.id !== "pop-" + id; }); document.querySelectorAll("[data-pop]").forEach((b) => b.setAttribute("aria-expanded", b.dataset.pop === id)); }
function explode(k) { V.explode(k * M_FLOOR); $("explode").value = k * 100; $("explodeOut").textContent = Math.round(k * 100) + "%"; document.querySelector('[data-pop="explode"]').classList.toggle("used", k > 0); setCut(); if (k > 0) trackOnce("model_explode"); }
function big(on) { document.body.classList.toggle("is-full", on); $("full").setAttribute("aria-pressed", on); if (on) trackOnce("model_full"); }
function reset() { tour.exit(true); restore(); setMode("xray"); S.color = "dia"; V.cut.lo = [0, 0, 0]; V.cut.hi = [1, 1, 1]; explode(0); setCut(); apply(); view(M.cameras?.start || [.78, .5, 1]); }

/* ---------- guided tour: only the stages this model has ---------- */
const tour = {
  at: 0, playing: false, timer: 0,
  stages() {
    const has = (...ids) => new Set(M.kinds.flatMap((k, i) => (ids.includes(k.id) && S0.has(i) ? [i] : []))), S0 = new Set(M.elements.map((e) => e[0]));
    const FOOT = has("blinding", "footing", "raft", "strap", "wall"), COL = has("column", "neck", "parapet"), BEAM = has("beam", "tie"), SLAB = has("slab", "step"), STAIR = has("stair");
    const q = (set) => sum(M.elements.flatMap((e, i) => (set.has(e[0]) ? [i] : [])), () => true), b = (set) => num(q(set).bars), t = (set) => num(q(set).kg / 1000, 1), n = (set) => num(q(set).n), T = M.totals;
    return [[null, "solid", [.78, .5, 1], ["The complete model", "النموذج كاملاً"], [`${num(T.elements)} concrete elements, exactly as they were modelled in Revit.`, `${num(T.elements)} عنصراً خرسانياً كما نُمذجت على Revit.`]],
      [FOOT, "concrete", [.7, .8, 1], ["Foundations", "الأساسات"], ["Blinding first, then the footings that carry each column.", "خرسانة النظافة أولاً، ثم القواعد التي تحمل الأعمدة."]],
      [FOOT, "bars", [.6, .55, 1], ["Foundation reinforcement", "تسليح الأساسات"], [`${b(FOOT)} bars, ${t(FOOT)} tonnes.`, `عدد الأسياخ ${b(FOOT)}، بوزن ${t(FOOT)} طن.`]],
      [COL, "concrete", [1, .3, .8], ["Columns", "الأعمدة"], [`${n(COL)} columns, necks and parapet columns, from the footings to the roof.`, `${n(COL)} عنصراً تشمل الأعمدة والرقاب وأعمدة الدروة، من القواعد حتى السطح.`]],
      [COL, "bars", [1, .15, .5], ["Column reinforcement", "تسليح الأعمدة"], [`Vertical bars and ties: ${b(COL)} bars, ${t(COL)} tonnes.`, `الأسياخ الرأسية والكانات: ${b(COL)} سيخاً، بوزن ${t(COL)} طن.`]],
      [BEAM, "concrete", [-.8, .55, 1], ["Beams", "الجسور"], [`${n(BEAM)} ground and floor beams carry the slabs to the columns.`, `${n(BEAM)} جسراً أرضياً وعلوياً تنقل أحمال البلاطات إلى الأعمدة.`]],
      [BEAM, "bars", [-.6, .35, 1], ["Beam reinforcement", "تسليح الجسور"], [`Top bars, bottom bars and stirrups: ${b(BEAM)} bars, ${t(BEAM)} tonnes.`, `الحديد العلوي والسفلي والكانات: ${b(BEAM)} سيخاً، بوزن ${t(BEAM)} طن.`]],
      [SLAB, "bars", [.4, 1, .8], ["Slab reinforcement", "تسليح البلاطات"], [`The mesh in every slab panel: ${b(SLAB)} bars, ${t(SLAB)} tonnes.`, `شبكة الحديد في جميع البلاطات: ${b(SLAB)} سيخاً، بوزن ${t(SLAB)} طن.`]],
      [STAIR, "bars", [1, .4, -.3], ["Staircase reinforcement", "تسليح الأدراج"], [`Waist, landing and step bars: ${b(STAIR)} bars.`, `حديد الشاحط والبسطات والدرجات: ${b(STAIR)} سيخاً.`]],
      [null, "rebar", [-.78, .45, 1], ["All the reinforcement", "حديد التسليح كاملاً"], [`${num(T.bars)} bars. Colours show the diameter.`, `${num(T.bars)} سيخاً. يميّز اللون قطر كل سيخ.`]],
      [null, "xray", [.78, .5, 1], ["Concrete and steel together", "الخرسانة والحديد معاً"], ["One coordinated model. Now explore it yourself.", "نموذج واحد منسّق. والآن استعرضه بنفسك."]]].filter(([set, how]) => !set || (set.size && (how !== "bars" || q(set).bars)));
  },
  start() { if (!V?.rebar) return; this.list = this.stages(); pop(null); $("tour").hidden = false; app.classList.add("touring"); document.querySelectorAll("[data-sheet]").forEach((x) => { x.setAttribute("aria-pressed", false); $(x.dataset.sheet).classList.remove("open"); }); restore(); V.cut.lo = [0, 0, 0]; V.cut.hi = [1, 1, 1]; explode(0); setCut(); track("villa_start"); this.go(0); this.play(); $("tourPlay").focus(); },
  go(i) {
    const n = this.list.length; if (i < 0) i = 0; if (i >= n) { this.pause(); return; } this.at = i; const [set, how, dir, title, text] = this.list[i]; restore();
    setMode(how === "bars" ? "xray" : how === "rebar" ? "dia" : how); S.color = "dia"; S.concrete = how !== "rebar"; if (how === "bars") S.opacity = .1;
    if (set) S.focus = new Set(M.elements.flatMap((e, k) => (set.has(e[0]) ? [k] : [])));
    apply(); view(dir); $("tourAt").textContent = `${i + 1} / ${n}`; $("tourTitle").textContent = two(title); $("tourText").textContent = two(text); $("tourPrev").disabled = i === 0; $("tourNext").disabled = i === n - 1;
    if (i === n - 1) trackOnce("villa_end"); if (this.playing) this.wait();
  },
  wait() { clearTimeout(this.timer); this.timer = setTimeout(() => { if (this.at === this.list.length - 1) this.pause(); else this.go(this.at + 1); }, 6500); },
  play() { this.playing = true; if (this.at === this.list.length - 1) this.go(0); this.label(); this.wait(); },
  pause() { this.playing = false; clearTimeout(this.timer); this.label(); },
  label() { $("tourPlay").textContent = this.playing ? say("Pause", "إيقاف مؤقت") : say("Play", "تشغيل"); },
  exit(quiet) { this.pause(); if ($("tour").hidden) return; $("tour").hidden = true; app.classList.remove("touring"); if (!quiet) { restore(); setMode("xray"); S.color = "dia"; apply(); view([.78, .5, 1]); $("tourStart").focus(); } },
};

/* ---------- leaving and coming back ---------- */
document.addEventListener("visibilitychange", () => { if (document.hidden) tour.pause(); });
addEventListener("pagehide", (e) => { if (!e.persisted) V?.dispose(); });
addEventListener("pageshow", (e) => { if (e.persisted) V?.wake(); });
