/* ============================================================
   BASE · the reinforcement film on the homepage.
   The picture is always there. The film is fetched only when the section is close, never on data saver or reduced motion.
   ============================================================ */
(function(){
"use strict";
var box = document.querySelector("[data-film]"), ar = window.BASE.lang === "ar", net = navigator.connection || {};
if(!box || !("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches || net.saveData || /2g/.test(net.effectiveType || "")) return;
var video, wanted = true, button;
function label(){ button.textContent = wanted ? (ar ? "إيقاف الفيديو" : "Pause film") : (ar ? "تشغيل الفيديو" : "Play film"); }
function make(){
  video = document.createElement("video"); video.muted = video.loop = video.playsInline = true; video.setAttribute("aria-hidden", "true"); video.preload = "auto";
  video.src = box.dataset.film + (innerWidth * (devicePixelRatio || 1) < 1300 ? "-small" : "") + ".mp4";
  video.addEventListener("playing", function(){ video.classList.add("on"); if(!button){ button = document.createElement("button"); button.type = "button"; label(); button.addEventListener("click", function(){ wanted = !wanted; wanted ? video.play() : video.pause(); label(); }); box.appendChild(button); } });
  box.insertBefore(video, box.firstChild.nextSibling);
}
new IntersectionObserver(function(list){
  var near = list[list.length - 1].isIntersecting;
  if(near && !video) make();
  if(video){ if(near && wanted) video.play().catch(function(){}); else video.pause(); }
}, { rootMargin:"200px" }).observe(box);
})();
