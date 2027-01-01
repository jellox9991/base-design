/* ============================================================
   BASE · calculator page
   Reads the answers, asks js/pricing-engine.js for the estimate and shows it.
   What leaves this page is the answers. The office works out the price again, so a changed total here changes nothing there.
   ============================================================ */
(function(){
"use strict";
var S = window.SITE || {}, B = window.BASE, P = window.PRICING, ar = B.lang === "ar", form = document.getElementById("priceForm");
if(!form) return;
var $ = function(id){ return document.getElementById(id); }, $$ = function(s, el){ return [].slice.call((el || form).querySelectorAll(s)); };
var say = function(en, a){ return ar ? a : en; }, KEEP = "base-price", rules = null, result = null, failed = false, currency = "KWD", refs = {}, events = {}, started = false, acted = false;
var API = (S.pricingEndpoint || "").replace(/\/$/, "");

/* ---------- words ---------- */
var NAMES = { coordination:say("Coordination and clash detection", "التنسيق وكشف التعارضات") };
$$(".card input[name=services]").forEach(function(i){ NAMES[i.value] = i.parentNode.querySelector("b").textContent; });
var WHY = {
  not_published:say("Priced after we see the drawings", "نحدد السعر بعد مراجعة المخططات"), country:say("Priced for your country after review", "نحدد السعر لبلدك بعد مراجعة المشروع"), large:say("Large project, priced after review", "مشروع كبير، نحدد سعره بعد المراجعة"),
  floors:say("More floors than a usual villa, priced after review", "عدد الأدوار أكثر من الفيلا الاعتيادية، نحدد السعر بعد المراجعة"), basements:say("More than one basement, priced after review", "أكثر من سرداب، نحدد السعر بعد المراجعة"),
  copies:say("Repeated buildings, priced after review", "مبانٍ متكررة، نحدد السعر بعد المراجعة"), type:say("This type of building is priced after review", "نحدد سعر هذا النوع من المباني بعد المراجعة"), repetition:say("Repeated floors, priced after review", "أدوار متكررة، نحدد السعر بعد المراجعة"),
  complexity:say("Special design, priced after review", "تصميم خاص، نحدد السعر بعد المراجعة"), files:say("Priced after we see these files", "نحدد السعر بعد الاطلاع على هذه الملفات"), delivery:say("Faster delivery is agreed with you", "نتفق معك على سعر التسليم السريع"),
  lod:say("This level of detail is priced after review", "نحدد سعر مستوى التفاصيل هذا بعد المراجعة"), one_discipline:say("Coordination needs two models or more", "يحتاج التنسيق إلى نموذجين على الأقل"), buildings:say("Different buildings, priced after review", "مبانٍ بتصاميم مختلفة، نحدد السعر بعد المراجعة"),
  ask:say("Priced after we talk about it", "نحدد السعر بعد التواصل معك") };
var KIND = { basement:say("Basement", "سرداب"), ground:say("Ground floor", "الدور الأرضي"), upper:say("Upper floor", "دور علوي"), roof:say("Roof rooms", "غرف السطح") };
var REPEAT = { unique:say("Its own plan", "مخطط مستقل"), identical:say("The same plan on all of them", "المخطط نفسه لجميع هذه الأدوار"), minor:say("Like another floor, small changes", "مشابه لدور آخر مع تعديلات بسيطة"), major:say("Like another floor, big changes", "مشابه لدور آخر مع تعديلات كبيرة"), different:say("Each one is different", "كل دور بمخطط مختلف") };
var UNIT = say("KWD", "د.ك"), SLOW = say("Delivery schedule subject to drawing review and availability.", "نحدد مدة التسليم بعد مراجعة المخططات وحسب جدول العمل.");
var FAST = say("Usually 4 to 5 hours after we receive the complete drawings, depending on the workload and our confirmation.", "غالباً خلال 4 إلى 5 ساعات من استلام المخططات كاملة، حسب ضغط العمل وبعد تأكيدنا للموعد.");
function listed(a){ return a.join(ar ? "، " : ", "); }
function money(fils, bare){ var s = B.fmt(fils / 1000, 3); return bare ? s : s + " " + UNIT; }
function m2(c){ return B.fmt(c / 100, c % 100 ? 2 : 0) + " " + say("m²", "م²"); }

/* ---------- reading the answers ---------- */
function plain(v){            // Arabic and Persian digits, thousands and decimal marks
  return String(v).replace(/[٠-٩]/g, function(d){ return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }).replace(/[۰-۹]/g, function(d){ return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); }).replace(/٫/g, ".").replace(/[٬,\s\u200e\u200f]/g, "").trim();
}
function area(el, bad){ var v = plain(el.value); if(!v) return 0; if(/^\d{0,7}(\.\d{0,2})?$/.test(v) && /\d/.test(v)) return v.replace(/^\./, "0.").replace(/\.$/, ""); bad.push(el); return 0; }
function whole(el, bad, none, top){ var v = plain(el.value); if(!v) return none; if(/^\d{1,3}$/.test(v) && +v <= top) return +v; bad.push(el); return none; }
function picked(name){ return $$('[name="' + name + '"]:checked').map(function(x){ return x.value; }); }
function read(){
  var e = form.elements, bad = [], mode = picked("mode")[0];
  var j = { country:e.country.value, type:e.type.value, mode:mode, lod:picked("lod")[0] || "300", complexity:picked("complexity")[0], delivery:picked("delivery")[0], same_inside:picked("same_inside")[0], services:picked("services"), files:picked("files"),
            buildings:Math.max(1, whole(e.buildings, bad, 1, 200)), copies:whole(e.copies, bad, 0, 200) }, plot = area(e.plot, bad);
  if(plot) j.plot = plot;
  if(mode === "quick"){
    j.area = area(e.area, bad); j.floors = whole(e.floors, bad, 0, 200); j.basements = whole(e.basements, bad, 0, 20); j.same_floors = $("sameBox").hidden ? 0 : whole(e.same_floors, bad, 0, 200);
    if(j.same_floors > Math.max(j.floors - 1, 0)){ if(j.floors) bad.push(e.same_floors); j.same_floors = Math.max(j.floors - 1, 0); }
  } else j.levels = $$(".row").map(function(r){
    var n = r.querySelector("[data-k=count]"), kind = r.querySelector("[data-k=kind]").value, many = kind === "upper" || kind === "basement";
    return { kind:kind, area:area(r.querySelector("[data-k=area]"), bad), count:many ? Math.max(1, whole(n, bad, 1, 200)) : 1, repeat:r.querySelector("[data-k=repeat]").value };
  });
  $$("[aria-invalid]").forEach(function(x){ x.removeAttribute("aria-invalid"); });
  bad.forEach(function(x){ x.setAttribute("aria-invalid", "true"); });
  return { j:j, bad:bad };
}

/* ---------- floors ---------- */
function row(v){
  var r = document.createElement("div"); r.className = "row"; v = v || {};
  function cell(name, el, key){ var l = document.createElement("label"), s = document.createElement("span"); s.textContent = name; el.dataset.k = key; l.append(s, el); r.append(l); return el; }
  function choose(map, value){ var s = document.createElement("select"); Object.keys(map).forEach(function(k){ s.add(new Option(map[k], k, false, k === value)); }); return s; }
  function input(value){ var i = document.createElement("input"); i.type = "text"; i.inputMode = "decimal"; i.dir = "ltr"; i.maxLength = 12; i.autocomplete = "off"; i.value = value || ""; return i; }
  cell(say("Floor", "الدور"), choose(KIND, v.kind || "upper"), "kind"); cell(say("Area, m²", "المساحة (م²)"), input(v.area), "area"); cell(say("How many", "عدد الأدوار"), input(v.count || 1), "count"); cell(say("Plan", "المخطط"), choose(REPEAT, v.repeat || "unique"), "repeat");
  var tools = document.createElement("div"); tools.className = "tools";
  [["⧉", say("Copy this floor", "نسخ هذا الدور"), function(){ var c = row(value(r)); r.after(c); c.querySelector("[data-k=area]").focus(); }], ["×", say("Remove this floor", "حذف هذا الدور"), function(){ var next = r.nextElementSibling || r.previousElementSibling; r.remove(); (next || $("rows").parentNode).querySelector("button,input").focus(); }]].forEach(function(t){
    var b = document.createElement("button"); b.type = "button"; b.textContent = t[0]; b.title = t[1]; b.setAttribute("aria-label", t[1]); b.addEventListener("click", function(){ t[2](); update(); }); tools.append(b); });
  r.append(tools); shape(r); return r;
}
function value(r){ var o = {}; [].forEach.call(r.querySelectorAll("[data-k]"), function(x){ o[x.dataset.k] = x.value; }); return o; }
function shape(r){ var one = ["ground", "roof"].indexOf(r.querySelector("[data-k=kind]").value) >= 0; r.querySelector("[data-k=count]").parentNode.style.visibility = one ? "hidden" : ""; }
function starter(){ $("rows").append(row({ kind:"ground" }), row({ kind:"upper" }), row({ kind:"upper" })); }
$$("[data-add]").forEach(function(b){ b.addEventListener("click", function(){
  if($$(".row").length >= 60) return;
  var r = row({ kind:b.dataset.add }); if(b.dataset.add === "basement") $("rows").prepend(r); else $("rows").append(r); r.querySelector("[data-k=area]").focus(); update();
}); });

/* ---------- drawing the quotation ---------- */
function line(name, small, val, cls){ var d = document.createElement("div"), dt = document.createElement("dt"), dd = document.createElement("dd"); if(cls) d.className = cls; dt.textContent = name; if(small){ var s = document.createElement("small"); s.textContent = small; dt.append(s); } var b = document.createElement("bdi"); b.textContent = val; dd.append(b); d.append(dt, dd); return d; }
var shown = 0, timer = 0;
function roll(to){
  cancelAnimationFrame(timer); var from = shown, t0 = performance.now(); shown = to;
  if(from === to || !from || matchMedia("(prefers-reduced-motion: reduce)").matches){ $("total").textContent = money(to, true); return; }
  (function step(t){ var k = Math.min(1, Math.max(0, (t - t0) / 380)); k = 1 - Math.pow(1 - k, 3); $("total").textContent = money(k === 1 ? to : Math.round((from + (to - from) * k) / 1000) * 1000, true); if(k < 1) timer = requestAnimationFrame(step); })(t0);
}
function converted(fils){ var r = rules.currency.rates[currency]; return r ? B.fmt(Math.round(fils * r / 1e9)) + " " + currency : ""; }
var MISSING = { area:say("the area", "المساحة"), floors:say("the number of floors", "عدد الأدوار"), services:say("a service", "خدمة واحدة على الأقل"), files:say("the drawings you have", "المخططات المتوفرة") };
function floorsText(q){ return (q.basements ? (q.basements === 1 ? say("1 basement, ", "سرداب واحد، ") : say(q.basements + " basements, ", "السراديب: " + q.basements + "، ")) : "") + (q.floors === 1 ? say("1 floor", "دور واحد") : say(q.floors + " floors", "الأدوار: " + q.floors)); }
function typeText(){ return form.elements.type.selectedOptions[0].text; }
function lineName(x){ return NAMES[x.id]; }
function notes(){
  var out = [], n = result.notes, has = function(k){ return n.indexOf(k) >= 0; };
  if(result.status === "partial") out.push(say("The total covers the services with a price. The others are added in the official quotation.", "يشمل الإجمالي الخدمات المسعّرة فقط، وتُضاف بقية الخدمات في عرض السعر الرسمي."));
  if(has("lod_suggested")) out.push(say("Calculated with LOD " + result.lod + ". We confirm the level with you.", "السعر محسوب على مستوى التفاصيل LOD " + result.lod + ". نؤكد المستوى المناسب معك."));
  if(has("minimum")) out.push(say("A service at its lowest price does not go down with a smaller area.", "وصلت هذه الخدمة إلى حدها الأدنى، ولن ينخفض سعرها مع مساحة أصغر."));
  if(has("mep_better")) out.push(say("The complete MEP model costs less than the parts you chose, so we show it instead.", "نموذج MEP المتكامل أوفر من الأنظمة التي اخترتها منفصلة، لذلك اعتمدناه بدلاً منها."));
  if(has("repetition") && result.effective_c && result.effective_c !== result.actual_c) out.push(say("Because floors repeat, BIM is priced on " + m2(result.effective_c) + ". Your real area stays " + m2(result.actual_c) + ". We confirm the repetition from the drawings.", "نظراً لتكرار الأدوار، حُسب سعر نمذجة BIM على " + m2(result.effective_c) + ". المساحة الفعلية لمشروعك هي " + m2(result.actual_c) + ". نتأكد من تكرار الأدوار عند مراجعة المخططات."));
  if(has("equal_floors")) out.push(say("We assumed all floors have about the same area. Enter them floor by floor for a closer price.", "افترضنا أن مساحات الأدوار متقاربة. للحصول على سعر أدق، أدخل مساحة كل دور."));
  out.push(result.delivery === "structural_villa" ? FAST : SLOW);
  return out;
}
var spoken = 0;
function draw(){
  var box = $("lines"), total = $("totalBox"), ready = result && result.status !== "incomplete", priced = ready && result.total !== null, text;
  box.textContent = ""; $("notes").textContent = ""; $("other").hidden = true;
  $("what").textContent = ready ? typeText() + " · " + m2(result.actual_c) + " · " + floorsText(result.input) : "";
  if(ready){
    result.lines.forEach(function(x){ box.append(line(lineName(x), inside(x.id) || (x.minimum ? say("Lowest price for this service", "الحد الأدنى لسعر هذه الخدمة") : ""), money(x.fils))); });
    if(result.discount) box.append(line(say("Package discount", "خصم الباقة"), B.fmt(result.discount_bp / 100, result.discount_bp % 100 ? 1 : 0) + "%", "\u2066−" + money(result.discount, true) + "\u2069 " + UNIT, "off"));
    result.review.forEach(function(x){ box.append(line(lineName(x), inside(x.id), WHY[x.why], "later")); });
    notes().forEach(function(n){ var li = document.createElement("li"); li.textContent = n; $("notes").append(li); });
  }
  total.classList.toggle("words", !priced); $("unit").hidden = !priced; $("legal").hidden = !ready; $("totalName").hidden = !priced;
  if(priced){ $("total").style.direction = ""; roll(result.total); text = money(result.total); if(currency !== "KWD"){ $("other").textContent = say("About ", "حوالي ") + "\u2066" + converted(result.total) + "\u2069" + say(". Exchange rates of ", ". أسعار الصرف بتاريخ ") + "\u2066" + rules.currency.updated.split("-").reverse().join("/") + "\u2069" + say(". The price is in KWD.", ". السعر المعتمد بالدينار الكويتي."); $("other").hidden = false; } }
  else {
    shown = 0; cancelAnimationFrame(timer);
    text = failed ? say("Prices cannot be loaded now. Send us the project and we price it.", "تعذّر تحميل الأسعار حالياً. أرسل لنا بيانات المشروع ونجهّز لك عرض السعر.") : !result ? say("Check the marked number.", "راجع الرقم في الخانة المحددة.") : result.status === "incomplete" ? say("Add ", "لإظهار السعر، أضف ") + listed(result.missing.map(function(k){ return MISSING[k]; })) + "." : say("Priced after review", "السعر بعد المراجعة");
    $("total").textContent = text; $("total").style.direction = ar ? "rtl" : "";
  }
  $("barTotal").textContent = priced ? text : ready ? say("After review", "بعد المراجعة") : say("Not complete yet", "أكمل البيانات"); $("barName").textContent = result && result.status === "partial" ? say("Estimate so far", "السعر التقديري حتى الآن") : say("Estimated total", "إجمالي السعر التقديري");
  ["official", "chat", "pdf"].forEach(function(k){ $(k).disabled = !(ready || (failed && k === "chat")); });
  clearTimeout(spoken); spoken = setTimeout(function(){ $("say").textContent = ready ? say("Estimate: ", "السعر التقديري: ") + text : ""; }, 900);
}
function inside(id){ var a = Object.keys(result.included).filter(function(k){ return result.included[k] === id && NAMES[k] && k !== "multi" && k !== "mech"; }).map(function(k){ return NAMES[k]; }); return a.length ? say("Includes ", "يشمل ") + listed(a) : ""; }

function update(){
  var r = read(), s = r.j.services, model = s.some(function(x){ return P.BIM.indexOf(x) >= 0 || x === "mech" || x === "multi" || P.COORD.indexOf(x) >= 0; });
  var quick = r.j.mode === "quick"; $("quick").hidden = !quick; $("detailed").hidden = quick; $("lodBox").hidden = !model;
  var wide = ["villa", "chalet"].indexOf(r.j.type) < 0, before = $("sameBox").hidden; $("sameBox").hidden = !(quick && (r.j.floors > 3 || (wide && r.j.floors > 2)));
  if(before !== $("sameBox").hidden) r = read();
  var j = r.j, repeats = quick ? j.same_floors > 1 : j.levels.some(function(x){ return x.repeat !== "unique" && x.repeat !== "different"; });
  $("insideBox").hidden = !(repeats && s.some(function(x){ return x !== "arch" && (P.BIM.indexOf(x) >= 0 || x === "mech" || x === "multi" || P.BOQ.indexOf(x) >= 0); }));
  if(!quick) $("rowSum").textContent = B.fmt(j.levels.reduce(function(a, x){ return a + Math.round(+x.area * 100) * x.count; }, 0) / 100);
  try{ result = rules && !r.bad.length ? P.calculate(rules, j) : null; }catch(e){ result = null; }
  $$(".svc").forEach(function(d){ var n = d.querySelectorAll("input:checked").length; d.querySelector("[data-picked]").textContent = n ? say(n + " chosen", "الخدمات المختارة: " + n) : ""; });
  $$(".card input[name=services]").forEach(function(i){
    var whole = result && result.included[i.value], c = i.parentNode, old = c.querySelector(".in"); if(i.value === "multi" || i.value === "mech") whole = null; if(old) old.remove(); c.classList.toggle("inside", !!whole);
    if(whole){ var t = document.createElement("em"); t.className = "in"; t.textContent = whole === "modelling" ? say("Included in the model", "مشمول في سعر النموذج") : say("Included in ", "مشمول ضمن ") + NAMES[whole]; c.lastChild.append(t); }
  });
  draw(); save();
  if(result && result.status !== "incomplete" && !events.estimate_ready){ event("estimate_ready"); }
}

/* ---------- the answers stay while the tab is open, also when the language changes ---------- */
function save(){
  try{ var o = { rows:$$(".row").map(value), checks:{}, text:{} }; [].forEach.call(form.elements, function(x){ if(!x.name) return; if(x.type === "radio" || x.type === "checkbox"){ if(x.checked) (o.checks[x.name] = o.checks[x.name] || []).push(x.value); } else o.text[x.name] = x.value; }); sessionStorage.setItem(KEEP, JSON.stringify(o)); }catch(e){}
}
function restore(){
  try{ var o = JSON.parse(sessionStorage.getItem(KEEP)); if(!o) return false;
    [].forEach.call(form.elements, function(x){ if(!x.name) return; if(x.type === "radio" || x.type === "checkbox") x.checked = (o.checks[x.name] || []).indexOf(x.value) >= 0; else if(typeof o.text[x.name] === "string") x.value = o.text[x.name]; });
    o.rows.slice(0, 60).forEach(function(v){ $("rows").append(row(v)); }); return true;
  }catch(e){ return false; }
}

/* ---------- sending ---------- */
function today(){ return new Date(Date.now() + 108e5).toISOString().slice(0, 10); }                        // the day in Kuwait
function reference(id, day){                                    // the office works out the same number from the same request
  return crypto.subtle.digest("SHA-256", new TextEncoder().encode(day + "|" + id)).then(function(h){
    var n = [].reduce.call(new Uint8Array(h), function(a, x){ return a * 256n + BigInt(x); }, 0n), out = "", L = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
    for(var i = 0; i < 8; i++){ out += L[Number(n % 30n)]; n /= 30n; }
    return "BQ-" + day.slice(2).replace(/-/g, "") + "-" + out;
  });
}
function newId(){ var a = crypto.getRandomValues(new Uint8Array(16)); return [].map.call(a, function(x){ return (x < 16 ? "0" : "") + x.toString(16); }).join(""); }
function request(kind, who){
  var j = read().j, key = kind + JSON.stringify([j, who || {}, result && result.version]);
  refs[key] = refs[key] || { id:newId() };                       // the same request pressed again keeps its number, so it is stored once
  var o = { schema:1, request_id:refs[key].id, kind:kind, language:B.lang, day:today(), version:rules ? rules.version : "", shown_fils:result && result.total !== null ? result.total : null, campaign:B.visit || {}, input:j };
  if(who) o.contact = who;
  return { body:o, slot:refs[key] };
}
function send(req, ms, more){
  if(!API) return Promise.resolve(null);
  if(req.slot.ref) return Promise.resolve(req.slot.answer);
  var stop = new AbortController(), t = setTimeout(function(){ stop.abort(); }, ms);
  return fetch(API + "/v1/quotes", { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify(Object.assign({}, req.body, more || {})), signal:stop.signal }).then(function(r){ return r.json(); })
    .then(function(a){ clearTimeout(t); if(!a || !a.ok || !/^BQ-\d{6}-[0-9A-Z]{8}$/.test(a.ref || "")) return a && a.why ? a : null; req.slot.ref = a.ref; req.slot.answer = a; return a; }).catch(function(){ clearTimeout(t); return null; });
}
function services(){ return result ? result.lines.concat(result.review).map(function(x){ return lineName(x); }) : read().j.services.map(function(x){ return NAMES[x]; }); }
function message(ref, total){
  var e = form.elements, q = result && result.input, out = [say("Hello, I received a preliminary quotation from the BASE Design website and would like to discuss the price and confirm the final quotation.", "السلام عليكم، حصلت على سعر تقديري من موقع BASE Design، وأرغب بمناقشة السعر واعتماد العرض النهائي."), ""];
  var add = function(en, a, v){ if(v) out.push(say(en, a) + ": " + v); };
  add("Project type", "نوع المشروع", typeText()); add("Location", "موقع المشروع", e.country.selectedOptions[0].text);
  if(q){ add("Built-up area", "إجمالي مسطحات البناء", m2(result.actual_c)); add("Floors", "عدد الأدوار", String(q.floors)); add("Basements", "عدد السراديب", String(q.basements)); if(result.lod) add("Level of detail", "مستوى التفاصيل", q.lod === "unsure" ? say("Not sure", "غير متأكد") : "LOD " + q.lod); }
  out.push("", say("Services:", "الخدمات المطلوبة:")); services().forEach(function(x){ out.push("- " + x); });
  out.push("", say("Estimated price", "إجمالي السعر التقديري") + ": " + (total ? B.fmt(total / 1000, total % 1000 ? 3 : 0) + " " + UNIT + (result.status === "partial" ? say(" (part of the services)", " (لجزء من الخدمات)") : "") : say("after review", "بعد المراجعة")));
  if(ref) out.push(say("Reference", "الرقم المرجعي") + ": " + ref);
  out.push("", say("I would like to review the price and send the drawings for a final quotation.", "أرغب بمراجعة السعر معكم، وسأرسل المخططات للحصول على عرض السعر النهائي."));
  return out.join("\n");
}
function waUrl(ref, total){ return "https://wa.me/" + (S.whatsapp || "96597116574") + "?text=" + encodeURIComponent(message(ref, total)); }
function tell(el, text, cls){ el.textContent = text; el.className = el.className.replace(/ ?is-(ok|err)/g, "") + (cls ? " " + cls : ""); }
function changed(a){ return a && a.ok && result && a.total !== result.total; }

$("chat").addEventListener("click", function(){
  acted = true; event("pricing_whatsapp"); B.track("whatsapp_click", { label:"pricing" });
  var mine = result ? result.total : null;
  if(!API || !result){ window.open(waUrl("", mine), "_blank", "noopener"); return; }
  var w = window.open("", "_blank"); if(w) w.opener = null;       // opened now, because a browser blocks it after waiting
  send(request("whatsapp"), 2500).then(function(a){
    var url = a && a.ok ? waUrl(a.ref, a.total) : waUrl("", mine);
    if(changed(a)) tell($("actNote"), say("Our prices were updated. The message has the current price.", "حدّثنا أسعارنا، والرسالة تتضمن السعر الحالي."));
    if(w && !w.closed) w.location.replace(url); else location.href = url;
  });
});

/* the official request */
var ask = $("ask"), askForm = $("askForm"), human = null, asked = false, closeWord = $("askClose").textContent;
/* Cloudflare Turnstile, as on the quote form: loads only when this window opens and js/config.js holds a key */
function guard(){
  if(!S.turnstileSiteKey || asked) return;
  asked = true;
  var s = document.createElement("script"); s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; s.async = true;
  s.onload = function(){ window.turnstile.ready(function(){ $("human").hidden = false; human = window.turnstile.render("#human", { sitekey:S.turnstileSiteKey, language:B.lang, theme:"dark", appearance:"interaction-only", "response-field":false }); }); };
  s.onerror = function(){ asked = false; s.remove(); };
  document.head.appendChild(s);
}
function proof(){ return human === null ? "" : window.turnstile.getResponse(human) || ""; }
$("official").addEventListener("click", function(){
  if($("askSend").hidden){ $("askSend").hidden = false; $("askClose").textContent = closeWord; tell($("askNote"), ""); }       // a new request after one that was sent
  if(ask.showModal) ask.showModal(); else ask.setAttribute("open", "");
  guard();
});
$("askClose").addEventListener("click", function(){ ask.close(); });
function finish(ref, a){
  var n = $("askNote"), l = document.createElement("a"); l.href = waUrl(ref, a && a.ok ? a.total : result.total); l.target = "_blank"; l.rel = "noopener"; l.textContent = say("Send the drawings on WhatsApp", "أرسل المخططات عبر واتساب");
  tell(n, say("We received your request ", "استلمنا طلبك رقم ") + ref + say(". We review it and reply with the final price.", ". نراجعه ونرسل لك السعر النهائي.") + (changed(a) ? say(" Our prices were updated: the estimate is now ", " حدّثنا أسعارنا، والسعر التقديري الآن ") + money(a.total) + "." : ""), "is-ok"); n.append(" ", l);
  $("askSend").hidden = true; $("askClose").textContent = say("Close", "إغلاق"); acted = true; event("pricing_request"); B.track("form_submit", { method:"form" });
}
askForm.addEventListener("submit", function(ev){
  ev.preventDefault();
  var f = askForm.elements, n = $("askNote"), who = { name:f.name.value.trim(), company:f.company.value.trim(), phone:plain(f.phone.value).replace(/[^\d+]/g, ""), email:f.email.value.trim(), note:f.note.value.trim() };
  $$("[aria-invalid]", askForm).forEach(function(x){ x.removeAttribute("aria-invalid"); });
  var bad = !who.name ? [f.name, say("Write your name.", "اكتب اسمك حتى نتمكن من التواصل معك.")] : !/^\+?\d{8,15}$/.test(who.phone) ? [f.phone, say("Write a WhatsApp number with at least 8 digits.", "أدخل رقم واتساب صحيحاً من 8 أرقام على الأقل.")] : who.email && !f.email.validity.valid ? [f.email, say("Check the email address, or leave it empty.", "تأكد من صحة البريد الإلكتروني، أو اترك الخانة فارغة.")] : null;
  if(bad){ bad[0].setAttribute("aria-invalid", "true"); bad[0].focus(); tell(n, bad[1], "is-err"); return; }
  if(f._gotcha.value){ tell(n, say("Your request was sent.", "تم إرسال طلبك بنجاح."), "is-ok"); return; }
  var last = 0; try{ last = +sessionStorage.getItem("base-sent") || 0; }catch(x){}
  if(Date.now() - last < 30000){ tell(n, say("A request was just sent. Wait half a minute before sending another.", "أرسلت طلباً قبل قليل. انتظر نصف دقيقة ثم حاول مرة أخرى."), "is-err"); return; }
  var req = request("official", who), btn = $("askSend"), token = proof();
  if(S.turnstileSiteKey && !token){ guard(); tell(n, say("One moment, we are checking that you are not a robot. Then press Send again, or use WhatsApp.", "لحظات من فضلك، نتحقق من أنك لست برنامجاً آلياً. بعدها اضغط إرسال مرة أخرى، أو تواصل معنا عبر واتساب."), "is-err"); return; }
  btn.disabled = true; tell(n, say("Sending…", "جارٍ الإرسال…"));
  send(req, 9000, token ? { "cf-turnstile-response":token } : null).then(function(a){
    return a && a.ok ? [a.ref, a] : reference(req.body.request_id, req.body.day).then(function(r){ return [r, a]; });
  }).then(function(got){
    var ref = got[0], a = got[1];
    return mail(req.body, who, ref, a, token).then(function(){ return true; }, function(){ return !!(a && a.ok); }).then(function(ok){       // one of the two is enough
      btn.disabled = false; if(human !== null) window.turnstile.reset(human);
      if(!ok) throw new Error("not sent");
      try{ sessionStorage.setItem("base-sent", Date.now()); }catch(x){}
      finish(ref, a);
    });
  }).catch(function(){
    btn.disabled = false; tell(n, say("The request could not be sent. Your answers are still here. ", "تعذّر إرسال الطلب. بياناتك محفوظة في الصفحة. "), "is-err");
    var l = document.createElement("a"); l.href = waUrl("", result.total); l.target = "_blank"; l.rel = "noopener"; l.textContent = say("Send it on WhatsApp instead", "أرسل الطلب عبر واتساب"); n.append(l);
  });
});
function mail(body, who, ref, a, token){
  if(!S.formEndpoint) return Promise.reject(new Error("off"));
  var d = new FormData(), total = a && a.ok ? a.total : result.total;
  d.append(say("Name", "الاسم"), who.name); d.append(say("WhatsApp", "واتساب"), who.phone); if(who.company) d.append(say("Company", "الشركة"), who.company); if(who.email) d.append("email", who.email); if(who.note) d.append(say("Notes", "ملاحظات"), who.note);
  d.append(say("Project", "المشروع"), $("what").textContent); d.append(say("Services", "الخدمات"), listed(services()));
  d.append(a && a.ok ? "Estimate" : "Estimate shown (not checked)", total ? money(total) : say("after review", "بعد المراجعة")); d.append("Reference", ref);
  if(token) d.append("cf-turnstile-response", token);
  if(body) d.append("lead_json", JSON.stringify(body));
  d.append("_subject", "Price request " + ref + ": " + (who.company || who.name));
  return fetch(S.formEndpoint, { method:"POST", body:d, headers:{ Accept:"application/json" } }).then(function(r){ if(!r.ok) throw new Error(r.status); });
}

$("pdf").addEventListener("click", function(){
  var b = this; b.disabled = true; acted = true; event("pricing_pdf"); B.track("sample_download", { file:"estimate" });
  var last = Object.keys(refs).map(function(k){ return refs[k]; }).filter(function(x){ return x.ref && x.answer.total === result.total; }).pop();
  window.PRICING_PDF({ ar:ar, title:say("Preliminary estimate", "سعر تقديري"), ref:last ? last.ref : "", date:new Date(), what:[[say("Project type", "نوع المشروع"), typeText()], [say("Location", "موقع المشروع"), form.elements.country.selectedOptions[0].text], [say("Built-up area", "إجمالي مسطحات البناء"), m2(result.actual_c)], [say("Floors", "الأدوار"), floorsText(result.input)]].concat(result.lod ? [[say("Level of detail", "مستوى التفاصيل"), "LOD " + result.lod]] : []),
    lines:result.lines.map(function(x){ return [lineName(x), inside(x.id), money(x.fils)]; }).concat(result.discount ? [[say("Package discount", "خصم الباقة"), "", "\u2066−" + money(result.discount, true) + "\u2069 " + UNIT]] : [], result.review.map(function(x){ return [lineName(x), WHY[x.why], say("After review", "بعد المراجعة")]; })),
    total:result.total !== null ? money(result.total) : say("After review", "بعد المراجعة"), totalName:$("totalName").textContent, notes:notes().concat($("other").hidden ? [] : [$("other").textContent]), legal:$("legal").textContent, foot:(S.phoneDisplay || "") + "   ·   " + (S.email || "") + "   ·   basebimkw.com" })
    .then(function(){ b.disabled = false; }, function(){ b.disabled = false; tell($("actNote"), say("The PDF could not be made on this device.", "تعذّر إنشاء ملف PDF على هذا الجهاز."), "is-err"); });
});

/* ---------- anonymous totals, only for visitors who agreed ---------- */
function event(name){ if(events[name]) return; events[name] = 1; B.track(name); }
addEventListener("pagehide", function(){
  var yes = null; try{ if(!localStorage.getItem("base-not-me") && navigator.doNotTrack !== "1" && !navigator.globalPrivacyControl) yes = localStorage.getItem("base-visits"); }catch(e){}
  if(!API || yes !== "yes") return;
  if(started && !acted) events.pricing_abandon = 1;
  var j = read().j, a = result ? result.actual_c / 100 : 0;
  try{ navigator.sendBeacon(API + "/v1/counts", JSON.stringify({ events:Object.keys(events), services:j.services, type:j.type, country:j.country, language:B.lang, band:a ? ["10000", "5000", "2000", "1000", "500", "0"].filter(function(x){ return a >= +x; })[0] : null })); }catch(e){}
});

/* ---------- start ---------- */
var bar = $("barOpen"), sheet = $("sheet");
function openSheet(on){ sheet.classList.toggle("open", on); bar.setAttribute("aria-expanded", on); bar.querySelector("i").textContent = on ? say("Close", "إغلاق") : say("Details", "التفاصيل"); }
bar.addEventListener("click", function(){ openSheet(!sheet.classList.contains("open")); });
document.addEventListener("keydown", function(e){ if(e.key === "Escape" && !ask.open && sheet.classList.contains("open")){ openSheet(false); bar.focus(); } });
document.addEventListener("click", function(e){ if(sheet.classList.contains("open") && !sheet.contains(e.target) && !bar.contains(e.target) && !ask.contains(e.target)) openSheet(false); });
form.addEventListener("input", function(e){ if(!started){ started = true; event("pricing_start"); } var r = e.target.closest(".row"); if(r) shape(r); if(e.target.name === "services") B.track("service_select", { service:e.target.value }); $("actNote").textContent = ""; update(); });
form.addEventListener("submit", function(e){ e.preventDefault(); });
$("reset").addEventListener("click", function(){ form.reset(); $("rows").textContent = ""; starter(); try{ sessionStorage.removeItem(KEEP); }catch(e){} update(); scrollTo(0, 0); });
$("currency").addEventListener("change", function(){ currency = this.value; draw(); });

if(!restore()) starter();
var want = (new URLSearchParams(location.search).get("for") || "").split(",");
if(want[0] && !picked("services").length) $$(".card input[name=services]").forEach(function(i){ if(want.indexOf(i.value) >= 0){ i.checked = true; i.closest("details").open = true; } });
$$(".svc").forEach(function(d){ if(d.querySelector("input:checked")) d.open = true; });
update(); event("pricing_open");
function load(url){ return fetch(url, { credentials:"omit" }).then(function(r){ if(!r.ok) throw new Error(r.status); return r.json(); }).then(function(j){ if(!j || j.schema !== 1 || !j.boq || !j.services) throw new Error("prices"); return j; }); }
(API ? load(API + "/v1/prices").catch(function(){ return load("/assets/data/pricing-rules.json"); }) : load("/assets/data/pricing-rules.json")).then(function(j){
  rules = j; var cur = Object.keys(j.currency.rates);
  if(cur.length){ ["KWD"].concat(cur).forEach(function(c){ $("currency").add(new Option(c, c)); }); $("curBox").hidden = false; }
  update();
}).catch(function(){ failed = true; draw(); });
})();
