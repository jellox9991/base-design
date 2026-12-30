/* ============================================================
   BASE · project page: the picture first, then the live model over it (js/project.js)
   ============================================================ */
const box = document.querySelector("[data-project]"), view = box.querySelector(".case-view"), canvas = view.querySelector("canvas");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches, BASE = window.BASE;
let scene = null, running = false, visible = false;

function frame(now) {
  if (!visible || document.hidden) { running = false; return; }
  scene.tick(now); view.classList.add("live");
  requestAnimationFrame(frame);
}
function run() { if (scene && visible && !document.hidden && !running) { running = true; requestAnimationFrame(frame); } }

function turned() { BASE.track?.("model_rotate", { model: box.dataset.project, project: box.dataset.project }); BASE.useModel?.(box.dataset.project, view); }
let able = null;
const webgl = () => { if (able === null) try { const gl = document.createElement("canvas").getContext("webgl2"); able = !!gl; gl?.getExtension("WEBGL_lose_context")?.loseContext(); } catch (e) { able = false; } return able; };

async function start() {
  const began = performance.now(), model = box.dataset.project;
  BASE.track?.("model_open", { model });
  if (!webgl()) { BASE.track?.("model_fail", { model, why: "no-webgl" }); return; }                                            // the picture stays
  try {
    const { ProjectView } = await import("/js/project.js" + new URL(import.meta.url).search);
    BASE.getModel(box.dataset.project, (data) => {
      try { scene = new ProjectView(canvas, { still }); scene.controls.enableZoom = false; scene.load(data); view.classList.add("ready"); run(); BASE.track?.("model_load", { model, ms: Math.round(performance.now() - began) }); } catch (e) { console.warn("3D view unavailable", e); BASE.track?.("model_fail", { model, why: e.name }); }
    });
  } catch (e) { console.warn("3D view unavailable", e); BASE.track?.("model_fail", { model, why: e.name }); }         // the picture stays
}
new IntersectionObserver((list) => { visible = list[list.length - 1].isIntersecting; run(); }).observe(view);
document.addEventListener("visibilitychange", run);
view.addEventListener("click", (e) => { const b = e.target.closest("[data-turn]"); if (b && scene) { scene.spin(+b.dataset.turn); turned(); } });
canvas.addEventListener("pointerdown", turned, { once: true });
/* phones ask first: the picture is enough for most visits and the model costs data and battery */
const later = window.requestIdleCallback || ((f) => setTimeout(f, 300));
const open = view.querySelector(".case-open");
if (matchMedia("(max-width: 860px)").matches || navigator.connection?.saveData) {
  open.hidden = !webgl();
  open.addEventListener("click", () => { open.disabled = true; open.textContent = "…"; start(); });
} else if (document.readyState === "complete") later(start); else addEventListener("load", () => later(start));
