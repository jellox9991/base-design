/* ============================================================
   BASE Interior · scroll walk, transformation, sliders and soft arrivals
   Without this script every picture is on the page, one below the other.
   ============================================================ */
(function(){
"use strict";
var D = document, root = D.documentElement, ar = window.BASE.lang === "ar", net = navigator.connection || {};
var $$ = function(s, el){ return [].slice.call((el || D).querySelectorAll(s)); };
var calm = matchMedia("(prefers-reduced-motion: reduce)").matches, light = net.saveData || /2g/.test(net.effectiveType || "");
var track = function(n, d){ if(window.BASE.track) window.BASE.track(n, d); };
var clamp = function(v){ return Math.max(0, Math.min(1, v)); };

/* ---------- pictures open as they come into view ---------- */
if(!calm && "IntersectionObserver" in window){
  root.classList.add("in-soft");
  var seen = new IntersectionObserver(function(list){ list.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add("seen"); seen.unobserve(e.target); } }); }, { rootMargin:"0px 0px -8% 0px" });
  $$("[data-in]").forEach(function(x){ seen.observe(x); });
}

/* how far a tall track has passed its sticky screen, 0 to 1 */
function passed(el){ var r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); }
function placeOf(el, t){ var r = el.getBoundingClientRect(); return scrollY + r.top + t * (r.height - innerHeight); }
var live = [];
function frame(){ live.forEach(function(f){ f(); }); }
var waiting = 0; addEventListener("scroll", function(){ if(!waiting) waiting = requestAnimationFrame(function(){ waiting = 0; frame(); }); }, { passive:true }); addEventListener("resize", frame);

/* ---------- the walk: the scroll moves the film, room by room ---------- */
var tour = D.querySelector("[data-tour]");
if(tour && !calm){
  tour.classList.add("in-live");
  var run = tour.querySelector(".in-track"), screen = tour.querySelector(".in-screen"), shots = $$("figure", screen), rooms = $$("[data-room]", tour), play = tour.querySelector(".in-play");
  var starts = shots.map(function(f){ return +f.dataset.at; }), film = null, length = 0, at = -1, goal = 0, now = 0, loop = 0, rolling = 0;
  var spot = function(t){ var i = starts.length - 1; while(i > 0 && t < starts[i] - .05) i--; return i; };
  var room = function(i){
    if(i === at) return; at = i;
    shots.forEach(function(s, k){ s.classList.toggle("on", k === i); }); rooms.forEach(function(b, k){ b.setAttribute("aria-pressed", k === i); });
    var b = rooms[i], box = b.parentNode; box.scrollTo({ left:b.offsetLeft - box.offsetLeft - 20, behavior:"smooth" });
    track("interior_room", { room:i + 1 });
  };
  var step = function(){          // the film follows the scroll softly, and asks for a new picture only when the last one is there
    loop = 0; now += (goal - now) * .16; if(Math.abs(goal - now) < .01) now = goal;
    if(film && length && !film.seeking && Math.abs(film.currentTime - now) > .015) film.currentTime = now;
    if(now !== goal || (film && film.seeking)) loop = requestAnimationFrame(step);
  };
  var follow = function(){
    var t = passed(run), total = length || starts[starts.length - 1] + 4; goal = t * (total - .05); room(spot(goal)); if(!loop) loop = requestAnimationFrame(step);
  };
  live.push(follow);
  var load = function(){
    if(film || light) return;
    film = D.createElement("video"); film.muted = film.playsInline = true; film.preload = "auto"; film.setAttribute("aria-hidden", "true"); film.src = tour.dataset.tour + (innerWidth * (devicePixelRatio || 1) < 1300 ? "-small" : "") + ".mp4";
    film.addEventListener("loadedmetadata", function(){ length = film.duration; follow(); });
    film.addEventListener("seeked", function(){ screen.classList.add("playing"); }); film.addEventListener("error", function(){ screen.classList.remove("playing"); film = null; length = 0; light = true; });
    screen.insertBefore(film, screen.firstChild); film.load();
    play.hidden = false; play.textContent = play.dataset.play;
  };
  new IntersectionObserver(function(l){ if(l[l.length - 1].isIntersecting) load(); }, { rootMargin:"900px" }).observe(run);
  rooms.forEach(function(b, i){ b.addEventListener("click", function(){ stop(); var total = length || starts[starts.length - 1] + 4; scrollTo({ top:placeOf(run, (starts[i] + .6) / total), behavior:"smooth" }); track("interior_tour", { room:i + 1 }); }); });
  /* the button walks by itself: the page scrolls at the speed of the film; any touch of the visitor takes over */
  var stop = function(){ if(rolling){ cancelAnimationFrame(rolling); rolling = 0; play.textContent = play.dataset.play; } };
  play.addEventListener("click", function(){
    if(rolling){ stop(); return; }
    if(passed(run) > .98) scrollTo({ top:placeOf(run, 0), behavior:"auto" });
    var from = passed(run) * length, t0 = performance.now(); play.textContent = play.dataset.pause; track("interior_tour", { play:1 });
    var go = function(n){ var s = from + (n - t0) / 1000; if(s >= length){ stop(); return; } scrollTo({ top:placeOf(run, s / length), behavior:"instant" }); rolling = requestAnimationFrame(go); }; rolling = requestAnimationFrame(go);
  });
  ["wheel", "touchstart", "keydown"].forEach(function(t){ addEventListener(t, stop, { passive:true }); });
}

/* ---------- the transformation: seven pictures from one camera ---------- */
var change = D.querySelector("[data-change]");
if(change){
  var part = change.closest("section"), layers = $$(".in-stack img", change), marks = $$(".in-steps li", change), on = -1;
  var stage = function(i){ if(i === on) return; on = i; layers.forEach(function(x, k){ x.classList.toggle("on", k <= i); x.style.zIndex = k; }); marks.forEach(function(x, k){ x.classList.toggle("on", k === i); }); };
  if(!calm){
    part.classList.add("in-live"); change.style.setProperty("--long", "560svh"); layers.forEach(function(x){ x.loading = "eager"; });
    live.push(function(){ stage(Math.min(layers.length - 1, Math.floor(passed(change) * layers.length))); });
    marks.forEach(function(m, i){ m.firstChild.addEventListener("click", function(){ scrollTo({ top:placeOf(change, (i + .5) / layers.length), behavior:"smooth" }); track("interior_stage", { stage:i + 1 }); }); });
  }
}
$$("[data-wipe]").forEach(function(box){
  var chips = $$("[data-stage]", box.parentNode), img = box.querySelector('[data-side="drawing"]');
  box.querySelector("input").addEventListener("input", function(){ box.style.setProperty("--at", this.value + "%"); });
  chips.forEach(function(c){ c.addEventListener("click", function(){ chips.forEach(function(x){ x.setAttribute("aria-pressed", x === c); }); img.removeAttribute("srcset"); img.src = c.dataset.stage; img.alt = c.textContent; track("interior_compare", { stage:chips.indexOf(c) + 1 }); }); });
});
$$('[data-event="interior_style"] [role="tab"]').forEach(function(b){ b.addEventListener("click", function(){ track("interior_style", { style:b.id.slice(3) }); }); });

/* ---------- 3D parts load only when they are wanted ---------- */
var villa = D.querySelector("[data-villa]"), piece = D.querySelector("[data-piece]");
function gl(){ try{ return !!D.createElement("canvas").getContext("webgl2"); }catch(e){ return false; } }
if(villa){
  var enter = villa.querySelector("[data-enter]"), say = enter.textContent;
  if(!gl()) enter.hidden = true;
  enter.addEventListener("click", function(){
    enter.disabled = true; enter.textContent = enter.dataset.wait; track("model_open", { model:"interior-villa" });
    import("/js/interior-villa.js").then(function(m){ return m.open(villa.querySelector(".in-villa-box"), villa.dataset.villa, ar, function(p){ enter.textContent = enter.dataset.wait + " " + Math.round(p * 100) + "%"; }, track); })
      .catch(function(e){ console.warn(e); enter.disabled = false; enter.textContent = enter.dataset.fail; setTimeout(function(){ enter.textContent = say; }, 5000); });
  });
}
if(piece && gl() && "IntersectionObserver" in window){
  var near = new IntersectionObserver(function(l){ if(l[l.length - 1].isIntersecting){ near.disconnect(); import("/js/interior-piece.js").then(function(m){ m.open(piece, ar, track); }).catch(function(e){ console.warn(e); }); } }, { rootMargin:"500px" }); near.observe(piece);
}
frame();
})();
