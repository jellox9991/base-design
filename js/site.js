/* ============================================================
   BASE · shared by every page: language, contact details, menu, form
   Text lives in the HTML as data-en / data-ar pairs.
   ============================================================ */
(function(){
"use strict";

var root = document.documentElement, listeners = [];
var $ = function(s, el){ return (el||document).querySelector(s); };
var $$ = function(s, el){ return Array.prototype.slice.call((el||document).querySelectorAll(s)); };

var lang = root.lang === "ar" ? "ar" : "en";
try{ lang = localStorage.getItem("boq-lang") || lang; }catch(e){}
var asked = /[?&]lang=(ar|en)\b/.exec(location.search);      // shareable link in either language
if(asked) lang = asked[1];
if(lang !== "ar") lang = "en";

var BASE = window.BASE = {
  lang: lang,
  fmt: function(n, dp){
    if(n == null) return "—";
    return n.toLocaleString(BASE.lang === "ar" ? "ar-EG" : "en-US", { minimumFractionDigits: dp||0, maximumFractionDigits: dp||0 });
  },
  /* runs now and after every switch */
  onLang: function(fn){ listeners.push(fn); fn(BASE.lang); }
};

function applyLang(){
  lang = BASE.lang;
  root.lang = lang; root.dir = lang === "ar" ? "rtl" : "ltr";
  $$("[data-en]").forEach(function(el){ el.textContent = el.getAttribute("data-" + lang); });
  $$("[data-en-ph]").forEach(function(el){ el.placeholder = el.getAttribute("data-" + lang + "-ph"); });
  $$("[data-en-label]").forEach(function(el){ el.setAttribute("aria-label", el.getAttribute("data-" + lang + "-label")); });
  var title = $("title"); if(title.dataset.titleAr) document.title = lang === "ar" ? title.dataset.titleAr : title.dataset.titleEn;
  $$(".lang").forEach(function(b){ b.textContent = lang === "ar" ? "English" : "عربي"; b.lang = lang === "ar" ? "en" : "ar"; });
}
$$(".lang").forEach(function(b){
  b.addEventListener("click", function(){
    BASE.lang = lang === "ar" ? "en" : "ar";
    try{ localStorage.setItem("boq-lang", BASE.lang); }catch(e){}
    applyLang(); listeners.forEach(function(fn){ fn(BASE.lang); });
  });
});

/* contact details come from js/config.js; the HTML keeps the current values in case it fails to load */
var site = window.SITE || {};
if(site.whatsapp) $$("[data-wa]").forEach(function(a){ a.href = "https://wa.me/" + site.whatsapp; });
if(site.phoneDisplay) $$("[data-phone]").forEach(function(el){ el.textContent = site.phoneDisplay; });
if(site.email) $$("[data-mail]").forEach(function(a){ a.href = "mailto:" + site.email; a.textContent = site.email; });

/* menu on small screens */
var menu = $("#menu"), menuBtn = $("#menuBtn");
if(menuBtn){
  var setMenu = function(open){ menu.classList.toggle("open", open); menuBtn.setAttribute("aria-expanded", open); };
  menuBtn.addEventListener("click", function(){ setMenu(!menu.classList.contains("open")); });
  menu.addEventListener("click", function(e){ if(e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", function(e){ if(e.key === "Escape") setMenu(false); });
}
var nav = $("#nav");
if(nav){
  var solid = function(){ nav.classList.toggle("solid", scrollY > 40); };
  addEventListener("scroll", solid, { passive:true }); solid();
}
var yr = $("#yr"); if(yr) yr.textContent = new Date().getFullYear();

/* ---------- inquiry form ----------
   Sends through Formspree (js/config.js formEndpoint). With no endpoint, or when the
   send fails, the same message goes to WhatsApp, so no lead is lost. */
var T = {
  sending:{ en:"Sending…", ar:"جارٍ الإرسال…" },
  ok:{ en:"Your request was sent. We reply within one working day.", ar:"وصلنا طلبك. نرد عليك خلال يوم عمل." },
  wa:{ en:"Your request is ready in WhatsApp. Attach the drawings there and send it.", ar:"طلبك جاهز في واتساب. أرفق المخططات هناك وأرسله." },
  err:{ en:"The form could not send your request. Your answers are still here.", ar:"تعذّر إرسال الطلب من النموذج. بياناتك ما زالت موجودة." },
  waLink:{ en:"Send it on WhatsApp", ar:"أرسله على واتساب" },
  missing:{ en:"Add your name and phone number so we can reply.", ar:"اكتب اسمك ورقم هاتفك حتى نرد عليك." }
};
var form = $("#contactForm");
if(form){
  var note = $("#formNote"), send = form.querySelector('[type="submit"]');
  var kind = /[?&]for=(\w+)/.exec(location.search);
  if(kind && form.elements.scope.querySelector('[value="' + kind[1] + '"]')) form.elements.scope.value = kind[1];

  var say = function(k, cls){ note.textContent = T[k][lang]; note.className = "form-note" + (cls ? " " + cls : ""); };
  var answers = function(){                              // [label, value] for every filled field
    return $$("[name]", form).filter(function(el){ return el.name !== "_gotcha" && el.value.trim(); }).map(function(el){
      return [$("span", el.closest("label")).textContent, el.tagName === "SELECT" ? el.options[el.selectedIndex].text : el.value.trim(), el.name];
    });
  };
  var waUrl = function(){
    return "https://wa.me/" + (site.whatsapp || "96597116574") + "?text=" +
      encodeURIComponent(answers().map(function(a){ return a[0] + ": " + a[1]; }).join("\n"));
  };
  form.addEventListener("submit", function(e){
    e.preventDefault();
    var bad = ["name","phone"].filter(function(n){
      var el = form.elements[n], empty = !el.value.trim();
      el.classList.toggle("is-bad", empty); el.setAttribute("aria-invalid", empty);
      return empty;
    });
    if(bad.length){ say("missing", "is-err"); form.elements[bad[0]].focus(); return; }
    if(form.elements._gotcha.value){ say("ok", "is-ok"); form.reset(); return; }        // bot
    if(!site.formEndpoint){ window.open(waUrl(), "_blank", "noopener"); say("wa", "is-ok"); return; }
    var d = new FormData(form);
    answers().forEach(function(a){ d.set(a[2], a[1]); });
    d.set("_subject", "Project inquiry: " + form.elements.type.options[form.elements.type.selectedIndex].text + " · " + form.elements.name.value.trim());
    say("sending"); send.disabled = true;
    fetch(site.formEndpoint, { method:"POST", body:d, headers:{ Accept:"application/json" } })
      .then(function(r){ if(!r.ok) throw new Error(r.status); say("ok", "is-ok"); form.reset(); })
      .catch(function(){
        say("err", "is-err");
        var a = document.createElement("a");
        a.href = waUrl(); a.target = "_blank"; a.rel = "noopener"; a.textContent = T.waLink[lang];
        note.append(" ", a);
      })
      .then(function(){ send.disabled = false; });
  });
  form.addEventListener("input", function(e){ e.target.classList.remove("is-bad"); e.target.removeAttribute("aria-invalid"); });
}

applyLang();
})();
