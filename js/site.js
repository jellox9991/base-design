/* ============================================================
   BASE · shared by every page: language, menu, moving numbers
   Each language has its own address, so there is nothing to translate here.
   ============================================================ */
(function(){
"use strict";
var root = document.documentElement, lang = root.lang === "ar" ? "ar" : "en";
var $ = function(s){ return document.querySelector(s); };
var other = $(".lang");

function store(value){ try{ if(value) localStorage.setItem("boq-lang", value); return localStorage.getItem("boq-lang"); }catch(e){ return null; } }

/* old shared links carry ?lang=ar. A returning visitor who enters from outside gets the language chosen last time. */
var asked = /[?&]lang=(ar|en)\b/.exec(location.search), inside = document.referrer.indexOf(location.origin + "/") === 0;
var want = asked ? asked[1] : inside ? null : store();
if(asked) store(want);
if(other && want && want !== lang){
  var query = location.search.replace(/([?&])lang=(ar|en)&?/, "$1").replace(/[?&]$/, "");
  location.replace(other.getAttribute("href") + query + location.hash);
}
if(other) other.addEventListener("click", function(){
  store(other.lang);
  other.href = other.getAttribute("href").split(/[?#]/)[0] + location.search.replace(/([?&])lang=(ar|en)&?/, "$1").replace(/[?&]$/, "") + location.hash;
});

window.BASE = {
  lang: lang,
  fmt: function(n, dp){ return n == null ? "—" : n.toLocaleString("en-US", { minimumFractionDigits: dp||0, maximumFractionDigits: dp||0 }); },
  onLang: function(fn){ fn(lang); }            // the 3D scripts write their labels through this
};

/* menu on small screens */
var menu = $("#menu"), menuBtn = $("#menuBtn");
if(menuBtn){
  var setMenu = function(open){ menu.classList.toggle("open", open); menuBtn.setAttribute("aria-expanded", open); };
  menuBtn.addEventListener("click", function(){ setMenu(!menu.classList.contains("open")); });
  menu.addEventListener("click", function(e){ if(e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", function(e){ if(e.key === "Escape" && menu.classList.contains("open")){ setMenu(false); menuBtn.focus(); } });
}
/* the Explore 3D list closes when the visitor goes elsewhere */
var more = $(".nav-more");
if(more){
  document.addEventListener("click", function(e){ if(!more.contains(e.target) || e.target.closest("a")) more.open = false; });
  more.addEventListener("keydown", function(e){ if(e.key === "Escape" && more.open){ more.open = false; more.querySelector("summary").focus(); e.stopPropagation(); } });
}
var nav = $("#nav");
if(nav){
  var solid = function(){ nav.classList.toggle("solid", scrollY > 40); };
  addEventListener("scroll", solid, { passive:true }); solid();
}

/* totals count up once, the first time they are seen */
var counts = [].slice.call(document.querySelectorAll(".count[data-to]"));
if(counts.length && "IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches){
  var seen = new IntersectionObserver(function(list){
    list.forEach(function(entry){
      if(!entry.isIntersecting) return;
      seen.unobserve(entry.target);
      var el = entry.target, to = +el.dataset.to, start = performance.now();
      (function step(now){
        var k = Math.min(1, Math.max(0, (now - start) / 1100)), eased = 1 - Math.pow(1 - k, 3);
        el.textContent = window.BASE.fmt(Math.round(to * eased));
        if(k < 1) requestAnimationFrame(step);
      })(start);
    });
  }, { threshold:.6 });
  counts.forEach(function(el){ seen.observe(el); });
}
})();
