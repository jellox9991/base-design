/* ============================================================
   BASE · visit measurement. First party, anonymous, off until js/config.js holds an address.

   Before the visitor answers:  one page count and contact clicks. Nothing is stored in the browser for it.
   "Allow":                     a random visit number (this tab) and visitor number (90 days) join the pages of a visit.
   "No, thanks", or a browser that asks not to be tracked: nothing is sent.
   Never sent: what someone types, names, numbers, files, exact location, device fingerprints.
   ============================================================ */
(function(){
"use strict";
var S = window.SITE || {}, B = window.BASE, ar = B.lang === "ar", D = document, URL_ = S.eventEndpoint || "";
var CAMPAIGN = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
var own = /(^|\.)basebimkw\.com$/.test(location.hostname);                     // previews and local copies never count
function get(store, k){ try{ return JSON.parse(window[store].getItem(k) || "null"); }catch(e){ return null; } }
function put(store, k, v){ try{ if(v === null) window[store].removeItem(k); else window[store].setItem(k, JSON.stringify(v)); }catch(e){} }
function rnd(){ var a = new Uint32Array(4), s = ""; crypto.getRandomValues(a); for(var i = 0; i < 4; i++) s += ("000000" + a[i].toString(36)).slice(-6); return s; }

/* ---------- the owner's own devices: ?not-me=1 stops counting here, ?not-me=0 starts again ---------- */
var me = /[?&]not-me=([01])\b/.exec(location.search);
if(me){ put("localStorage", "base-not-me", me[1] === "1" ? 1 : null); try{ var clean = new URL(location.href); clean.searchParams.delete("not-me"); history.replaceState(null, "", clean); }catch(e){} }
var skip = !!get("localStorage", "base-not-me") || navigator.webdriver === true;
var refuses = navigator.globalPrivacyControl === true || navigator.doNotTrack === "1";
function answer(v){ try{ if(v) localStorage.setItem("base-visits", v); return localStorage.getItem("base-visits"); }catch(e){ return null; } }

/* ---------- where this visit came from: the link's own tags and the name of the website before this one ---------- */
function arrival(){
  var out = {}, q = new URLSearchParams(location.search);
  CAMPAIGN.forEach(function(k){ var v = q.get(k); if(v && !/@|\d{8}/.test(v)) out[k] = v.replace(/[^\p{L}\p{N} ._\-|]/gu, "").slice(0, 80); });
  if(q.has("gclid") || q.has("gbraid") || q.has("wbraid")) out.ad = "g";
  try{ if(D.referrer && D.referrer.indexOf(location.origin + "/") !== 0) out.ref = new URL(D.referrer).hostname; }catch(e){ out.ref = "?"; }
  return out;
}
var here = arrival(), entry = !D.referrer || D.referrer.indexOf(location.origin + "/") !== 0;
/* kept in this tab only, so an enquiry can say which link brought it; a "no" removes it */
B.visit = (function(){
  if(answer() === "no" || refuses){ put("sessionStorage", "base-visit", null); return {}; }
  var saved = get("sessionStorage", "base-visit");
  if(!saved || here.utm_source || here.utm_campaign){ saved = Object.assign({}, here); saved.landing = location.pathname; if(saved.ref) saved.referrer = saved.ref; put("sessionStorage", "base-visit", saved); }
  return saved;
})();

/* ---------- queue ---------- */
var full = false, sent = false, queue = [], heat = [], sid = rnd(), basic = sid, vid = null, first = null, back = false, born = Date.now();
var active = 0, given = 0, deep = 0, touched = Date.now(), once = {}, model = null, modelTime = 0;
var on = !!URL_ && own && !skip && !refuses && answer() !== "no";
var EARLY = { page_view:1, whatsapp_click:1, email_click:1, phone_click:1, form_submit:1 };
var waiting = [];
var MANY = /^(whatsapp_click|email_click|phone_click|model_floor|model_element|boq_row|model_isolate|filter_select|nav_click|form_submit)$/, seen = 0;

function page(){ return location.pathname; }
function add(name, data, when){
  if(!on) return;
  if(!full && !EARLY[name]){ if(waiting.length < 30) waiting.push([name, data, Date.now()]); return; }      // stays in memory, and is dropped unless the visitor agrees
  if(!MANY.test(name)){ var k = name + JSON.stringify(data || {}); if(once[k]) return; once[k] = 1; }
  if(++seen > 150) return;                                                     // a page can never flood the counter
  queue.push({ n:name, at:when || Date.now(), p:page(), d:data || {} });
  if(queue.length >= 40) flush();
}
function flush(){
  if(on && (answer() === "no" || get("localStorage", "base-not-me"))) forget();      // refused meanwhile in another tab, or before this page came back with the Back button
  var time = full ? active - given : 0;
  if(!on || (!queue.length && !time && !heat.length)) return;
  var now = Date.now(), body = { sid:sid, full:full, lang:B.lang, entry:entry, landing:full ? (B.visit.landing || page()) : page(), src:full ? B.visit : here, age:Math.round((now - born) / 1000),
    ev:queue.map(function(e){ return { n:e.n, p:e.p, t:Math.round((now - e.at) / 1000), d:e.d }; }) };
  if(full){ body.vid = vid; body.ret = back; body.first = first; body.active = time; body.scroll = deep; body.heat = heat; if(sent && basic !== sid) body.was = basic; given = active; }
  queue = []; heat = []; if(!full) sent = true; else basic = sid;
  body = JSON.stringify(body);
  try{ if(!(navigator.sendBeacon && navigator.sendBeacon(URL_, body))) fetch(URL_, { method:"POST", body:body, keepalive:true, credentials:"omit" }).catch(function(){}); }catch(e){}
}

/* the one door for the other scripts: B.track("model_floor", { model:"villa-01", floor:"G" }) */
B.track = function(name, data){
  add(name, data);
  var lead = name === "form_submit" && data && data.method === "form" && data.kind !== "interior", interior = name === "form_submit" && data && data.method === "form" && data.kind === "interior", out = Object.assign({ page:page(), language:B.lang }, data);
  if(interior){ out.content_category = "interior"; out.lead_type = "interior"; }      // the interior leads are told apart from BIM and BOQ in Google and Meta
  if(window.gtag) window.gtag("event", lead || interior ? "generate_lead" : name, out);
  if(window.fbq) window.fbq(lead || interior ? "track" : "trackCustom", lead || interior ? "Lead" : name, out);
};
/* seconds a model is on screen and in use, from the first touch */
B.useModel = function(name, el, now){
  if(!model || model.name !== name){ model = { name:name, used:!!now, visible:true }; if(el && "IntersectionObserver" in window) new IntersectionObserver(function(l){ model.visible = l[l.length - 1].isIntersecting; }).observe(el); }
  if(now !== false) model.used = true;
};

/* ---------- page facts ---------- */
var SERVICE = { "bim-modelling":"modelling", "architectural-bim":"architectural", "structural-bim":"structural", "mep-bim":"mep", "reinforcement-modelling":"reinforcement", "bim-coordination":"coordination", "clash-detection":"clash",
  "cad-to-revit":"cad_to_revit", "monthly-bim-support":"monthly", "bim-outsourcing":"outsourcing", "shop-drawings":"shop_drawings", "deliverables":"lod", "quantity-takeoff":"quantities", "kuwait-boq":"kuwait_boq", "interior-design":"interior" };
function facts(){
  var part = page().replace(/^\/ar\//, "/").split("/"), project = part[1] === "projects" && part[2];
  if(SERVICE[part[1]]) B.track("service_view", { service:SERVICE[part[1]] });
  if(project) B.track("project_view", { project:project });
  if(part[1] === "contact") B.track("form_open", { kind:part[2] === "interior" ? "interior" : "bim" });
}
D.addEventListener("click", function(e){
  touched = Date.now();
  if(full && !e.target.closest("form") && heat.length < 40 && e.isTrusted){ var h = D.documentElement; heat.push({ p:page(), x:Math.min(19, Math.floor(e.pageX / h.scrollWidth * 20)), y:Math.min(99, Math.floor(e.pageY / h.scrollHeight * 100)) }); }
  var s = e.target.closest("summary"), project = (D.querySelector("[data-project]") || {}).dataset;
  if(s && project && !s.closest("header")) B.track("details_open", { project:project.project });
  var a = e.target.closest("a[href]"); if(!a) return;
  var href = a.href;
  if(href.indexOf("https://wa.me/") === 0){ B.track("whatsapp_click"); if(!full) flush(); }
  else if(href.indexOf("mailto:") === 0) B.track("email_click");
  else if(href.indexOf("tel:") === 0) B.track("phone_click");
  else if(/\/assets\/samples\//.test(href)) B.track("sample_download", { file:href.split("/").pop().split("?")[0] });
  else if(a.classList.contains("lang")) B.track("language_change", { to:a.lang });
  else if(a.origin === location.origin){
    var ref = /[?&]ref=([a-z0-9\-]+)/.exec(a.search);
    if(ref) B.track("similar_quote", { project:ref[1] });
    if(/for=(monthly|partner)|\/monthly-bim-support\//.test(a.pathname + a.search)) B.track("monthly_click");
    if(a.closest("header, nav, footer")) B.track("nav_click", { to:a.pathname });
  }
}, true);

function measure(){
  var bottom = function(){ var h = D.documentElement, p = Math.min(100, Math.round((scrollY + innerHeight) / Math.max(1, h.scrollHeight) * 100)); if(p > deep){ [25, 50, 75, 90].forEach(function(x){ if(deep < x && p >= x && h.scrollHeight > innerHeight * 1.3) add("scroll", { to:x }); }); deep = p; } };
  var tick = 0; addEventListener("scroll", function(){ touched = Date.now(); if(!tick) tick = requestAnimationFrame(function(){ tick = 0; bottom(); }); }, { passive:true });
  ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"].forEach(function(t){ addEventListener(t, function(){ touched = Date.now(); }, { passive:true }); });
  setInterval(function(){
    if(D.hidden || Date.now() - touched > 30000) return;                       // no reading time while nobody is there
    active++; if(model && model.used && model.visible) modelTime++;
    if(active - given >= 60) flush();
  }, 1000);
  bottom();
}

/* loading speed as real visitors get it */
var speed = {}, shift = 0;
function look(type, fn, extra){ try{ new PerformanceObserver(function(l){ l.getEntries().forEach(fn); }).observe(Object.assign({ type:type, buffered:true }, extra)); }catch(e){} }
look("largest-contentful-paint", function(e){ speed.lcp = Math.round(e.startTime); });
look("layout-shift", function(e){ if(!e.hadRecentInput){ shift += e.value; speed.cls = Math.round(shift * 1000) / 1000; } });
look("event", function(e){ if(e.interactionId) speed.inp = Math.max(speed.inp || 0, Math.round(e.duration)); }, { durationThreshold:40 });
function timing(){ var n = performance.getEntriesByType && performance.getEntriesByType("navigation")[0]; if(!n) return; if(n.responseStart > 0) speed.ttfb = Math.round(n.responseStart); if(n.loadEventEnd > 0) speed.load = Math.round(n.loadEventEnd); if(speed.cls == null) speed.cls = 0; add("speed", speed); }
addEventListener("error", function(e){
  var t = e.target;
  if(t && t !== window && (t.src || t.href)){ try{ var u = new URL(t.src || t.href); if(u.origin === location.origin) add("file_fail", { file:u.pathname }); }catch(x){} return; }
  if(e.filename && e.filename.indexOf(location.origin) === 0) add("js_error", { file:new URL(e.filename).pathname + "-" + (e.lineno || 0), why:(e.error && e.error.name) || "Error" });
}, true);

/* ---------- start, agree, refuse ---------- */
function begin(){
  full = true;
  var s = get("sessionStorage", "base-sid"), v = get("localStorage", "base-vid"), now = Date.now();
  if(!v || !v.id || now - v.at > 90 * 864e5) v = { id:rnd(), at:now, first:B.visit, sid:null };
  if(!s || now - s.t > 30 * 60e3) s = { id:rnd(), pages:0, before:0, back:!!v.sid };
  s.t = now; s.pages++; v.sid = s.id; sid = s.id; vid = v.id; back = s.back; first = v.first;
  put("sessionStorage", "base-sid", s); put("localStorage", "base-vid", v); put("sessionStorage", "base-visit", B.visit);
  measure(); facts();
  waiting.forEach(function(w){ add(w[0], w[1], w[2]); }); waiting = [];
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
}
function load(src){ var s = D.createElement("script"); s.async = true; s.src = src; D.head.appendChild(s); }
function forget(){ on = false; full = false; queue = []; heat = []; waiting = []; put("sessionStorage", "base-sid", null); put("sessionStorage", "base-visit", null); put("localStorage", "base-vid", null); B.visit = {}; }
function choose(v){
  answer(v);
  if(v === "no") forget(); else if(!full){ on = !!URL_ && own && !skip && !refuses; if(on) open(); begin(); setTimeout(flush, 1500); }
  settings();
}
function leave(){
  if(full && !leave.done){
    leave.done = true; timing(); add("page_leave", { s:active, scroll:deep });
    if(modelTime) add("model_time", { model:model.name, s:modelTime });
    if(B.formLeft) B.formLeft();
    var s = get("sessionStorage", "base-sid"); if(s){ s.t = Date.now(); s.before = (s.before || 0) + active; put("sessionStorage", "base-sid", s); }
  }
  flush();
}
function open(){                                   // once for a page: at the start, or when a visitor who had refused allows it here
  if(open.done) return;
  open.done = true;
  add("page_view");
  addEventListener("pagehide", leave);
  addEventListener("pageshow", function(e){ if(e.persisted){ leave.done = false; once = {}; active = given = modelTime = 0; add("page_view"); } });
  D.addEventListener("visibilitychange", function(){ if(D.hidden) flush(); });
}
if(on){
  open();
  if(answer() === "yes") begin();
  setTimeout(flush, 5000);
}

/* the question: both answers look the same and are one tap */
var box = null;
function ask(){
  box = D.createElement("div");
  box.className = "ask-visits"; box.setAttribute("role", "region"); box.setAttribute("aria-label", ar ? "إحصاءات الزيارات" : "Visit statistics");
  var p = D.createElement("p"), a = D.createElement("a"), row = D.createElement("div");
  p.textContent = ar ? "هل تسمح لنا بقياس زيارتك دون هوية لتحسين الموقع؟ لا نجمع الأسماء أو ما تكتبه. " : "May we measure your visit anonymously to improve this site? Names and what you type are never included. ";
  a.href = ar ? "/ar/privacy/#visits" : "/privacy/#visits"; a.textContent = ar ? "التفاصيل" : "Details"; p.appendChild(a); row.className = "cta";
  [["yes", ar ? "أوافق" : "Allow"], ["no", ar ? "لا، شكراً" : "No, thanks"]].forEach(function(x){
    var b = D.createElement("button"); b.type = "button"; b.className = "btn btn-line"; b.textContent = x[1];
    b.addEventListener("click", function(){ box.remove(); box = null; choose(x[0]); }); row.appendChild(b);
  });
  box.append(p, row); D.body.appendChild(box);
}
/* the same choice again on the privacy page, at any time */
function settings(){
  var place = D.getElementById("visitChoice"); if(!place) return;
  place.textContent = "";
  var now = D.createElement("p"), row = D.createElement("div"), v = answer(); row.className = "cta";
  now.setAttribute("role", "status");
  now.textContent = skip ? (ar ? "هذا الجهاز مستثنى من الإحصاءات." : "This device is left out of the statistics.") : refuses ? (ar ? "متصفحك يطلب عدم التتبع، لذلك لا نقيس زياراتك." : "Your browser asks not to be tracked, so your visits are not measured.")
    : v === "yes" ? (ar ? "اختيارك الآن: مسموح." : "Your choice now: allowed.") : v === "no" ? (ar ? "اختيارك الآن: غير مسموح. لا يُرسل شيء." : "Your choice now: not allowed. Nothing is sent.") : (ar ? "لم تختر بعد." : "You have not chosen yet.");
  [["yes", ar ? "أوافق على القياس" : "Allow measurement"], ["no", ar ? "لا تقِس زياراتي" : "Do not measure my visits"]].forEach(function(x){
    var b = D.createElement("button"); b.type = "button"; b.className = "btn btn-line"; b.textContent = x[1]; b.setAttribute("aria-pressed", v === x[0]);
    b.addEventListener("click", function(){ if(box){ box.remove(); box = null; } choose(x[0]); }); row.appendChild(b);
  });
  place.append(now, row);
}
if((URL_ || S.ga4 || S.metaPixel) && own && !skip && !refuses && !answer()) ask();
settings();
})();
