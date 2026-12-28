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

async function start() {
  try {
    const { ProjectView } = await import("/js/project.js" + new URL(import.meta.url).search);
    BASE.getModel(box.dataset.project, (model) => {
      try { scene = new ProjectView(canvas, { still }); scene.controls.enableZoom = false; scene.load(model); view.classList.add("ready"); run(); } catch (e) { console.warn("3D view unavailable", e); }
    });
  } catch (e) { console.warn("3D view unavailable", e); }         // the picture stays
}
new IntersectionObserver((list) => { visible = list[list.length - 1].isIntersecting; run(); }).observe(view);
document.addEventListener("visibilitychange", run);
view.addEventListener("click", (e) => { const b = e.target.closest("[data-turn]"); if (b && scene) { scene.spin(+b.dataset.turn); BASE.track?.("model_interaction", { model: box.dataset.project }); } });
canvas.addEventListener("pointerdown", () => BASE.track?.("model_interaction", { model: box.dataset.project }), { once: true });
const later = window.requestIdleCallback || ((f) => setTimeout(f, 300));
if (document.readyState === "complete") later(start); else addEventListener("load", () => later(start));
