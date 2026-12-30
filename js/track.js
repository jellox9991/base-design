/* ============================================================
   BASE · visit statistics, off until js/config.js holds an id
   Nothing loads and nothing is stored about a visit before the visitor agrees.
   Events carry page facts only, never what a client types.
   ============================================================ */
(function(){
"use strict";
var S = window.SITE || {}, B = window.BASE, ar = B.lang === "ar", on = false;
var CAMPAIGN = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];

/* campaign tags from the first page stay with the visit, so the quote can say where it came from */
function visit(){
  try{
    var saved = JSON.parse(sessionStorage.getItem("base-visit") || "null"), q = new URLSearchParams(location.search), found = {};
    CAMPAIGN.forEach(function(k){ var v = q.get(k); if(v) found[k] = v.replace(/[^\p{L}\p{N} ._\-|]/gu, "").slice(0, 80); });
    if(!saved || Object.keys(found).length){
      saved = found; saved.landing = location.pathname;
      if(document.referrer && document.referrer.indexOf(location.origin + "/")) saved.referrer = new URL(document.referrer).hostname;
      sessionStorage.setItem("base-visit", JSON.stringify(saved));
    }
    return saved;
  }catch(e){ return {}; }
}
B.visit = visit();

/* only these names and only short, known values may leave the page */
var ALLOWED = { label:1, view:1, model:1, service:1, method:1, file:1, step:1, layer:1, page:1, language:1, project:1 };
B.track = function(name, data){
  if(!on) return;
  var clean = { page:location.pathname, language:B.lang };
  Object.keys(data || {}).forEach(function(k){ if(ALLOWED[k]) clean[k] = String(data[k]).slice(0, 60); });
  if(window.gtag) window.gtag("event", name, clean);
  if(window.fbq) window.fbq(name === "quote_sent" ? "track" : "trackCustom", name === "quote_sent" ? "Lead" : name, clean);
};

document.addEventListener("click", function(e){
  var a = e.target.closest("a, [data-track]"); if(!a) return;
  if(a.dataset.track) B.track(a.dataset.track, { label:a.dataset.label || "" });
  var href = a.href || "";
  if(href.indexOf("https://wa.me/") === 0) B.track("whatsapp_click");
  if(/\/assets\/samples\//.test(href)) B.track("sample_download", { file:href.split("/").pop() });
});

function load(src){ var s = document.createElement("script"); s.async = true; s.src = src; document.head.appendChild(s); }
function start(){
  on = true;
  if(S.ga4){
    window.dataLayer = window.dataLayer || [];
    window.gtag = function(){ window.dataLayer.push(arguments); };
    window.gtag("js", new Date()); window.gtag("config", S.ga4, { allow_google_signals:false, allow_ad_personalization_signals:false });
    load("https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(S.ga4));
  }
  if(S.metaPixel){
    var f = window.fbq = function(){ f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); };
    window._fbq = f; f.push = f; f.loaded = true; f.version = "2.0"; f.queue = [];
    load("https://connect.facebook.net/en_US/fbevents.js");
    f("set", "autoConfig", false, S.metaPixel); f("init", S.metaPixel); f("track", "PageView");
  }
  var project = /\/projects\/([^\/]+)\//.exec(location.pathname);
  if(project) B.track("project_view", { project:project[1] });
}
function answer(v){ try{ if(v) localStorage.setItem("base-visits", v); return localStorage.getItem("base-visits"); }catch(e){ return null; } }

/* the first visit day is remembered, and sent with a quote request, only after "Allow" */
function firstDay(){
  try{
    var d = localStorage.getItem("base-first") || new Date().toISOString().slice(0, 10);
    localStorage.setItem("base-first", d); B.visit.first_visit = d;
  }catch(e){}
}

if(S.ga4 || S.metaPixel){
  if(answer() === "yes"){ start(); firstDay(); }
  else if(answer() !== "no"){
    var box = document.createElement("div");
    box.className = "ask-visits"; box.setAttribute("role", "region"); box.setAttribute("aria-label", ar ? "إحصاءات الزيارات" : "Visit statistics");
    var p = document.createElement("p"); p.textContent = ar ? "هل تسمح لنا بقياس الزيارات لتحسين الموقع؟ لا نجمع الأسماء أو تفاصيل المشاريع." : "May we measure visits to improve the site? Names and project details are never included.";
    var row = document.createElement("div"); row.className = "cta";
    [["yes", ar ? "أوافق" : "Allow"], ["no", ar ? "لا، شكراً" : "No, thanks"]].forEach(function(x){
      var b = document.createElement("button"); b.type = "button"; b.className = "btn btn-line"; b.textContent = x[1];
      b.addEventListener("click", function(){ answer(x[0]); box.remove(); if(x[0] === "yes"){ start(); firstDay(); } }); row.appendChild(b);
    });
    box.append(p, row); document.body.appendChild(box);
  }
}
})();
