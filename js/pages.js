/* ============================================================
   BASE · project filters, drawing-to-model slider, level of development tabs
   Each part starts only where its markup is on the page.
   ============================================================ */
(function(){
"use strict";
var $$ = function(s, el){ return [].slice.call((el || document).querySelectorAll(s)); };
var track = function(name, data){ if(window.BASE.track) window.BASE.track(name, data); };

/* ---------- filters ---------- */
var grid = document.getElementById("grid");
if(grid){
  var works = $$(".work:not(.ask)", grid), ask = grid.querySelector(".ask"), found = document.getElementById("found"), sort = document.getElementById("sort");
  var on = { kind:"", scope:"" }, q = new URLSearchParams(location.search);
  ["kind", "scope"].forEach(function(k){ if(q.get(k) && document.querySelector("[data-" + k + '="' + CSS.escape(q.get(k)) + '"]')) on[k] = q.get(k); });
  var show = function(){
    var places = 0, n = 0;
    works.forEach(function(w){
      var yes = (!on.kind || w.dataset.kind === on.kind) && (!on.scope || w.dataset.scopes.split(" ").indexOf(on.scope) >= 0);
      w.hidden = !yes; if(yes){ n++; places += w.classList.contains("tall") ? 2 : 1; }
    });
    ask.hidden = places % 2 === 0 && n > 0;                        // fills the place left over beside an odd picture
    $$(".filters button").forEach(function(b){ var k = "kind" in b.dataset ? "kind" : "scope"; b.setAttribute("aria-pressed", b.dataset[k] === on[k]); });
    found.textContent = n === 0 ? found.dataset.none : n === 1 ? found.dataset.one : found.dataset.many.replace("#", n);
  };
  $$(".filters button").forEach(function(b){
    b.addEventListener("click", function(){
      var k = "kind" in b.dataset ? "kind" : "scope"; on[k] = b.dataset[k]; show();
      var u = new URL(location.href); if(on[k]) u.searchParams.set(k, on[k]); else u.searchParams.delete(k);
      history.replaceState(null, "", u);
    });
  });
  sort.addEventListener("change", function(){
    var key = sort.value;
    works.sort(function(a, b){ return key === "no" ? a.dataset.no.localeCompare(b.dataset.no) : b.dataset[key] - a.dataset[key]; }).forEach(function(w){ grid.insertBefore(w, ask); });
  });
  show();
}

/* ---------- drawing against model ---------- */
$$("[data-compare]").forEach(function(box){
  var range = box.querySelector("input"), chips = $$("[data-view]", box.parentNode), rtl = document.documentElement.dir === "rtl";
  var set = function(v){ box.style.setProperty("--at", v + "%"); };
  range.addEventListener("input", function(){ set(rtl ? 100 - range.value : +range.value); });
  chips.forEach(function(c){
    c.addEventListener("click", function(){
      chips.forEach(function(x){ x.setAttribute("aria-pressed", x === c); });
      $$("img", box).forEach(function(img){ img.src = "/assets/img/compare/" + c.dataset.view + "-" + img.dataset.side + ".webp"; });
      track("compare_view", { view:c.dataset.view });
    });
  });
});

/* ---------- tabs ---------- */
$$("[data-tabs]").forEach(function(box){
  var tabs = $$('[role="tab"]', box), rtl = document.documentElement.dir === "rtl";
  var open = function(t, focus){
    tabs.forEach(function(x){ var on = x === t; x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1; document.getElementById(x.getAttribute("aria-controls")).hidden = !on; });
    if(focus) t.focus();
  };
  tabs.forEach(function(t, i){
    t.addEventListener("click", function(){ open(t); });
    t.addEventListener("keydown", function(e){
      var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if(!d) return;
      e.preventDefault(); open(tabs[(i + (rtl ? -d : d) + tabs.length) % tabs.length], true);
    });
  });
});
})();
