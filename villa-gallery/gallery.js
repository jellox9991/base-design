/* ============================================================
   BASE · villa gallery: one live view (js/project.js) that changes villa, storey and highlight
   The address keeps the villa (#granada-villa), so one villa can be shared.
   ============================================================ */
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], BASE = window.BASE;
const view = $("#vgView"), canvas = view.querySelector("canvas"), poster = view.querySelector("img"), open = view.querySelector(".case-open");
const tools = $("#vgTools"), levels = $("#vgLevels"), strip = $("#vgStrip"), links = $$("[data-villa]"), marks = $$("[data-mark]");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
let scene = null, starting = false, visible = false, running = false, data = null, now = links[0], upTo = Infinity, mark = null, turned = "";

const id = () => now.dataset.villa, track = (name, more) => BASE.track?.(name, { model: id(), project: id(), ...more });

function frame(time) {
  if (!visible || document.hidden || !scene) { running = false; return; }
  scene.tick(time); if (data) view.classList.add("live");
  requestAnimationFrame(frame);
}
const run = () => { if (scene && visible && !document.hidden && !running) { running = true; requestAnimationFrame(frame); } };

/* storeys end at the roof levels of the model; levels closer than 1.5 m are one storey */
function heights(model) {
  const out = [];
  for (const [z, name] of model.lv) if (z > 2 && /roof/i.test(name) && !/basement/i.test(name) && (!out.length || z - out[out.length - 1] > 1.5)) out.push(z);
  return out.slice(0, -1);
}
function drawTools() {
  const ends = heights(data), all = [...ends.map((z, i) => [z, String(i + 1)]), [Infinity, levels.dataset.all]];
  levels.replaceChildren(...all.map(([z, text]) => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = text; b.setAttribute("aria-pressed", z === upTo);
    b.addEventListener("click", () => { upTo = z; [...levels.children].forEach((x) => x.setAttribute("aria-pressed", x === b)); redraw(); track("model_floor", { floor: text }); });
    return b;
  }));
  for (const b of marks) { b.disabled = !data.els.some((e) => e.k === +b.dataset.mark && e.z1 > .05); b.setAttribute("aria-pressed", +b.dataset.mark === mark); }
  tools.hidden = tools.inert = false;
}
const redraw = () => { scene.load(data, { upTo, mark, keep: true }); run(); };

function show() {                                          // the chosen villa in the live view
  const no = id(), began = performance.now();
  BASE.getModel(no, (model) => {
    if (no !== id()) return;                               // another villa was chosen while this one loaded
    try {
      data = model; scene.load(data, { grow: !still }); drawTools(); view.classList.add("ready"); run();
      track("model_load", { ms: Math.round(performance.now() - began) });
    } catch (e) { fail(e); }
  });
}
function fail(e) { console.warn("3D view unavailable", e); track("model_fail", { why: e.name }); view.classList.remove("live"); tools.hidden = true; }

function choose(a, moved = true) {
  if (a === now && moved) return;
  now = a; data = null; tools.inert = true;              // no storey or highlight until the new model is here
  upTo = Infinity; mark = null;
  for (const x of links) x === a ? x.setAttribute("aria-current", "true") : x.removeAttribute("aria-current");
  for (const p of $$("[data-panel]")) p.hidden = p.dataset.panel !== id();
  const img = a.querySelector("img");
  view.classList.remove("live");
  poster.srcset = img.srcset; poster.src = img.src; poster.alt = poster.alt.replace(/^(\S+( of)?) .*/, "$1 ") + a.innerText.trim();
  strip.scrollTo({ left: strip.scrollLeft + a.getBoundingClientRect().left - strip.getBoundingClientRect().left - (strip.clientWidth - a.offsetWidth) / 2, behavior: still ? "auto" : "smooth" });
  if (moved) { history.replaceState(null, "", "#" + a.dataset.slug); track("model_open"); }
  if (scene) show(); else tools.hidden = true;
}

let able = null;
const webgl = () => { if (able === null) try { const gl = document.createElement("canvas").getContext("webgl2"); able = !!gl; gl?.getExtension("WEBGL_lose_context")?.loseContext(); } catch (e) { able = false; } return able; };
async function start() {
  if (starting) return;
  starting = true; track("model_open");
  if (!webgl()) { track("model_fail", { why: "no-webgl" }); return; }                       // the pictures stay
  try {
    const { ProjectView } = await import("/js/project.js");
    scene = new ProjectView(canvas, { still, close: true }); scene.controls.enableZoom = false; show();
  } catch (e) { fail(e); }
}

strip.addEventListener("click", (e) => {
  const a = e.target.closest("[data-villa]");
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
  e.preventDefault(); choose(a);
});
for (const b of marks) b.addEventListener("click", () => {
  mark = mark === +b.dataset.mark ? null : +b.dataset.mark;
  marks.forEach((x) => x.setAttribute("aria-pressed", +x.dataset.mark === mark)); redraw();
  if (mark !== null) track("model_isolate", { layer: ["slabs", "columns", "beams", "", "walls"][mark] });
});
const spin = (step) => { if (scene && data) { scene.spin(step); run(); rotated(); } };
function rotated() { if (scene && turned !== id()) { turned = id(); track("model_rotate"); } }
view.addEventListener("click", (e) => { const b = e.target.closest("[data-turn]"); if (b) spin(+b.dataset.turn); });
canvas.addEventListener("pointerdown", rotated);
canvas.addEventListener("keydown", (e) => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (s) { e.preventDefault(); spin(s); } });
new IntersectionObserver((list) => { visible = list[list.length - 1].isIntersecting; run(); }).observe(view);
document.addEventListener("visibilitychange", run);
const fromAddress = () => links.find((a) => a.dataset.slug === location.hash.slice(1));
addEventListener("hashchange", () => { const a = fromAddress(); if (a) choose(a); });
if (fromAddress()) choose(fromAddress(), false);

/* phones ask first, as on the project pages */
const later = window.requestIdleCallback || ((f) => setTimeout(f, 300));
if (matchMedia("(max-width: 860px)").matches || navigator.connection?.saveData) {
  open.hidden = !webgl();
  open.addEventListener("click", () => { open.disabled = true; open.textContent = "…"; start(); });
} else if (document.readyState === "complete") later(start); else addEventListener("load", () => later(start));
