/* ============================================================
   BASE · quote form: five steps, a summary, then Formspree or WhatsApp
   Without this script the form is one long page that still posts to Formspree.
   No prices are calculated here.
   data-kind="interior": the same form with the questions of BASE Interior and with files (js/upload.js).
   ============================================================ */
(function(){
"use strict";
var S = window.SITE || {}, B = window.BASE, ar = B.lang === "ar", form = document.getElementById("quoteForm");
if(!form) return;
var $ = function(id){ return document.getElementById(id); }, $$ = function(s, el){ return [].slice.call((el || form).querySelectorAll(s)); };
var say = function(en, a){ return ar ? a : en; }, note = $("formNote"), steps = $$(".step"), marks = $$(".stepper li"), at = 1, far = 1, LAST = steps.length;
var KIND = form.dataset.kind || "bim", inside = KIND === "interior", files = function(){ return B.files ? B.files.names() : []; };
/* a preview or a copy on another address shows what would be sent, and sends nothing */
var trial = !/(^|\.)basebimkw\.com$|^localhost$|^127\./.test(location.hostname);
var DRAFT = inside ? "base-quote-interior" : "base-quote", query = new URLSearchParams(location.search);

/* ---------- reading the answers ---------- */
function fields(){            // [{ name, label, text, value }] for everything filled in, in page order
  var out = [], seen = {};
  [].forEach.call(form.elements, function(el){
    var n = el.name; if(!n || n.charAt(0) === "_" || n === "language" || n === "cf-turnstile-response" || seen[n]) return;
    if(el.type === "checkbox" || el.type === "radio"){
      seen[n] = 1;
      var picked = $$('[name="' + n + '"]:checked'); if(!picked.length) return;
      out.push({ name:n, step:stepOf(el), label:el.closest("fieldset").querySelector("legend").textContent.split(/[.?؟]/)[0], text:picked.map(function(p){ return p.nextElementSibling.textContent; }).join(ar ? "، " : ", "), value:picked.map(function(p){ return p.value; }) });
    } else if(el.value.trim()){
      out.push({ name:n, step:stepOf(el), label:el.closest("label").querySelector("span").textContent.replace(/\s*\(.*\)/, ""), text:el.tagName === "SELECT" ? el.options[el.selectedIndex].text : el.value.trim(), value:el.value.trim() });
    }
  });
  return out.map(function(f){ return Object.assign(f, { text:plain(f.text), value:Array.isArray(f.value) ? f.value : plain(f.value) }); });
}
/* no control characters and no hidden direction marks in what is sent on; the text itself stays as typed */
function plain(s){ return String(s).replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "").slice(0, 2000); }
function stepOf(el){ return +el.closest(".step").dataset.step; }
var ref = (query.get("ref") || "").replace(/[^a-z0-9\-]/g, "").slice(0, 60);
function code(n){ var a = new Uint8Array(n), s = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; crypto.getRandomValues(a); return [].map.call(a, function(x){ return s[x % 32]; }).join(""); }
var id = "WEB-" + new Date().toISOString().slice(2, 10).replace(/-/g, "") + "-" + code(6), opened = Date.now();
var SHORT = { services:["Services", "الخدمات"], have:["Drawings available", "المخططات المتوفرة"], deliverables:["Files wanted", "الملفات المطلوبة"], reach:["Reply by", "طريقة الرد"], name:["Name", "الاسم"], details:["Details", "التفاصيل"],
  rooms:["Rooms", "المساحات"], style:["Style", "الأسلوب"], package:["Package", "الباقة"] };
function named(f){ return SHORT[f.name] ? SHORT[f.name][ar ? 1 : 0] : f.label; }

/* the same record for WhatsApp, the mailbox and a later link to the office system (docs: LEAD_ADAPTER.md) */
function lead(){
  var o = { schema:1, lead_id:id, date:new Date().toISOString(), language:B.lang, status:"new_enquiry", lead_source:"website", page:location.pathname, similar_to:ref || null, campaign:B.visit || {} };
  fields().forEach(function(f){ o[f.name] = f.value; });
  ["basements", "floors", "typical", "area"].forEach(function(k){ if(o[k] != null) o[k] = +o[k]; });
  if(inside){ ["style", "package"].forEach(function(k){ if(o[k]) o[k] = o[k][0]; }); o.division = "interior"; o.services = ["interior"]; if(files().length) o.files = files().map(function(f){ return (f.role === "plan" ? "plan: " : "picture: ") + f.name; }); }
  return o;
}
function message(){
  var lines = [inside ? say("Hello BASE Interior, I would like an interior design quote.", "السلام عليكم، أرغب بعرض سعر للتصميم الداخلي.") : say("Hello BASE, I would like a quote.", "السلام عليكم، أرغب بعرض سعر."), ""];
  fields().forEach(function(f){ lines.push(named(f) + ": " + f.text); });
  if(ref) lines.push(say("Similar to", "مشابه لمشروع") + ": " + ref.replace(/-/g, " "));
  lines.push("", say("Request no.", "رقم الطلب") + ": " + id, inside ? say("I will attach the plans and pictures here.", "سأرفق المخططات والصور هنا.") : say("I will attach the drawings here.", "سأرفق المخططات هنا."));
  return lines.join("\n");
}
function waUrl(){ return "https://wa.me/" + (S.whatsapp || "96597116574") + "?text=" + encodeURIComponent(message()); }

/* ---------- checks ---------- */
function digits(s){ return s.replace(/[٠-٩]/g, function(d){ return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }).replace(/[۰-۹]/g, function(d){ return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); }); }
function problem(step){       // [element, message] or null
  var e = form.elements;
  if(inside && step === 1){
    if(!e.type.value) return [e.type, say("Choose the property type.", "اختر نوع العقار.")];
    var odd = ["area", "floors"].filter(function(n){ return !e[n].validity.valid; })[0];
    if(odd) return [e[odd], say("Enter a positive number.", "أدخل رقماً صحيحاً موجباً.")];
    if(!$$('[name="rooms"]:checked').length) return [$$('[name="rooms"]')[0], say("Choose at least one room.", "اختر مساحة واحدة على الأقل.")];
  }
  if(!inside && step === 1 && !$$('[name="services"]:checked').length) return [$$('[name="services"]')[0], say("Choose at least one service.", "اختر خدمة واحدة على الأقل.")];
  if(!inside && step === 2){
    var bad = ["basements", "floors", "typical", "area"].filter(function(n){ return !e[n].validity.valid; })[0];
    if(bad) return [e[bad], say("Enter a positive number.", "أدخل رقماً صحيحاً موجباً.")];
    if(e.typical.value && e.floors.value && +e.typical.value > +e.floors.value) return [e.typical, say("Repeated floors cannot be more than all floors above ground.", "عدد الأدوار المتكررة لا يمكن أن يزيد على كل الأدوار فوق الأرض.")];
    if(e.deadline.value && e.deadline.value < e.deadline.min) return [e.deadline, say("The date has already passed.", "هذا التاريخ مضى.")];
  }
  if(step === 4){
    if(!e.name.value.trim()) return [e.name, say("Add your name so we know who to reply to.", "اكتب اسمك لنعرف على من نرد.")];
    if(!/^\+?[\d\s().\-]{8,24}$/.test(digits(e.phone.value.trim())) || digits(e.phone.value).replace(/\D/g, "").length < 8) return [e.phone, say("Add a WhatsApp number with at least 8 digits.", "أدخل رقم واتساب من 8 أرقام على الأقل.")];
    if(e.email.value.trim() && !e.email.validity.valid) return [e.email, say("Check the email address, or leave it empty.", "راجع البريد الإلكتروني أو اتركه فارغاً.")];
    if(e.reach.value === "email" && !e.email.value.trim()) return [e.email, say("Add an email address so we can reply by email.", "أضف البريد الإلكتروني لنرد عليك بالبريد.")];
  }
  return null;
}
function clear(){ note.textContent = ""; note.className = "form-note"; $$(".is-bad").forEach(function(x){ x.classList.remove("is-bad"); }); $$("[aria-invalid]").forEach(function(x){ x.removeAttribute("aria-invalid"); x.removeAttribute("aria-describedby"); }); }
function complain(p){
  clear(); note.textContent = p[1]; note.className = "form-note is-err";
  (p[0].closest("fieldset") || p[0]).classList.add("is-bad"); p[0].setAttribute("aria-invalid", "true"); p[0].setAttribute("aria-describedby", "formNote"); p[0].focus();
}

/* ---------- moving between steps ---------- */
function show(n, quiet){
  at = n; far = Math.max(far, n);
  steps.forEach(function(s, i){ s.classList.toggle("on", i + 1 === n); });
  marks.forEach(function(m, i){ m.classList.toggle("done", i + 1 < n); if(i + 1 === n) m.setAttribute("aria-current", "step"); else m.removeAttribute("aria-current"); m.firstChild.disabled = i + 1 > far; });
  $("back").style.visibility = n === 1 ? "hidden" : ""; $("next").hidden = n === LAST;
  if(n === LAST){ summary(); guard(); }
  if(!quiet){ steps[n - 1].querySelector("h2").focus({ preventScroll:true }); var top = form.getBoundingClientRect().top; if(top < 0 || top > innerHeight * .5) form.scrollIntoView(); B.track("form_step", { step:n, kind:KIND }); }
}
function go(n){
  clear();
  for(var i = at; i < n; i++){ var p = problem(i); if(p){ if(at !== i) show(i, true); complain(p); return; } }
  show(n);
}
function summary(){
  var box = $("summary"); box.textContent = "";
  fields().concat(ref ? [{ name:"ref", label:say("Similar to", "مشابه لمشروع"), text:ref.replace(/-/g, " ") }] : []).concat(files().length ? [{ name:"files", label:say("Files", "الملفات"), text:files().map(function(f){ return f.name; }).join(ar ? "، " : ", ") }] : []).forEach(function(f){
    var row = document.createElement("div"), dt = document.createElement("dt"), dd = document.createElement("dd");
    dt.textContent = named(f); dd.textContent = f.text; if(f.name === "phone" || f.name === "email") dd.dir = "ltr"; row.append(dt, dd); box.append(row);
  });
}

/* ---------- draft: survives a language switch, gone when the tab closes ---------- */
function save(){ try{ var o = {}; fields().forEach(function(f){ o[f.name] = f.value; }); sessionStorage.setItem(DRAFT, JSON.stringify(o)); }catch(e){} }
function pick(name, value){
  $$('[name="' + name + '"]').forEach(function(el){
    if(el.type === "checkbox" || el.type === "radio"){ if([].concat(value).indexOf(el.value) >= 0) el.checked = true; }
    else if(el.tagName !== "SELECT" || [].some.call(el.options, function(o){ return o.value === value; })) el.value = value;
  });
}
try{ var kept = JSON.parse(sessionStorage.getItem(DRAFT) || "{}"); Object.keys(kept).forEach(function(k){ if(/^[a-z]+$/.test(k)) pick(k, kept[k]); }); }catch(e){}

/* links such as /contact/?for=boq&type=villa open the form with that choice made */
if(/(^|,)interior(,|$)/.test(query.get("for") || "") && !inside){ location.replace((ar ? "/ar" : "") + "/contact/interior/" + location.search.replace(/([?&])for=[^&]*&?/, "$1")); return; }
if(inside && /^[a-z]+$/.test(query.get("package") || "")) pick("package", query.get("package"));
if(inside && /^[a-z]+$/.test(query.get("style") || "")) pick("style", query.get("style"));
var OLD = { bim:"structural", both:"boq", partner:"monthly", outsourcing:"monthly", project:"" }, wanted = query.get("for") || "";
if(wanted in OLD) wanted = OLD[wanted];
if(/^[a-z]+(,[a-z]+)*$/.test(wanted)) pick("services", wanted.split(","));
if(query.get("for") === "both") pick("services", "structural");
if(["monthly", "partner", "outsourcing"].indexOf(query.get("for")) >= 0) pick("type", "office");
if(/^[a-z]+$/.test(query.get("type") || "")) pick("type", query.get("type"));
if(form.elements.deadline) form.elements.deadline.min = new Date().toLocaleDateString("en-CA");

/* ---------- Cloudflare Turnstile: loads on the last step only, and only when js/config.js holds a key ---------- */
var check = null, asked = false;
function guard(){
  if(!S.turnstileSiteKey || asked) return;
  asked = true;
  var box = document.createElement("div"), s = document.createElement("script"); box.className = "check";
  form.querySelector('.step[data-step="' + LAST + '"] .cta').before(box);
  s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; s.async = true;
  s.onload = function(){ window.turnstile.ready(function(){ check = window.turnstile.render(box, { sitekey:S.turnstileSiteKey, language:B.lang, theme:"dark", appearance:"interaction-only", "response-field":false }); }); };
  s.onerror = function(){ asked = false; box.remove(); };
  document.head.appendChild(s);
}
function passed(){ return !S.turnstileSiteKey || !!(check !== null && window.turnstile.getResponse(check)); }

/* ---------- sending ---------- */
/* the same answers are sent once: a second press, a reload or the back button does not make a second request */
function mark(){ var s = JSON.stringify(fields().map(function(f){ return [f.name, f.value]; })), h = 5381; for(var i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + "." + s.length; }
function done(text){ clear(); note.textContent = text; note.className = "form-note is-ok"; }
function finished(){ ended = true; try{ sessionStorage.removeItem(DRAFT); }catch(e){} form.classList.add("sent"); }
function attach(no){ var a = document.createElement("a"); a.href = "https://wa.me/" + (S.whatsapp || "96597116574") + "?text=" + encodeURIComponent(say("Drawings for request ", "مخططات الطلب ") + (no || id)); a.target = "_blank"; a.rel = "noopener"; a.textContent = say("Attach the drawings on WhatsApp", "أرفق المخططات على واتساب"); note.append(" ", a); }

$("byWhatsapp").addEventListener("click", function(){
  window.open(waUrl(), "_blank", "noopener"); ended = true; B.track("form_submit", { method:"whatsapp", kind:KIND });      // the answers stay, the form is not "left"
  done(say("Your request is ready in WhatsApp. Attach the drawings there and send it.", "طلبك جاهز في واتساب. أرفق المخططات هناك وأرسله."));
});
form.addEventListener("submit", function(e){
  e.preventDefault();
  if(at < LAST){ go(at + 1); return; }                     // Enter inside a step moves on
  for(var i = 1; i < LAST; i++){ var p = problem(i); if(p){ show(i, true); complain(p); return; } }
  if(form.elements._gotcha.value){ done(say("Your request was sent.", "تم إرسال طلبك.")); return; }     // a bot filled the hidden field
  if(!passed()){ clear(); note.textContent = say("One moment, we are checking that you are not a robot. Then press Send again, or use WhatsApp.", "لحظة، نتأكد أنك لست روبوتاً. ثم اضغط إرسال مرة أخرى، أو استخدم واتساب."); note.className = "form-note is-err"; guard(); return; }
  var same = mark(), before = ""; try{ before = sessionStorage.getItem("base-sent-what") || ""; }catch(x){}
  if(before === same){ done(say("This request was already sent. Change something to send a new one.", "أُرسل هذا الطلب من قبل. غيّر أي معلومة لإرسال طلب جديد.")); var no = ""; try{ no = sessionStorage.getItem("base-sent-id") || ""; }catch(x){} attach(no); return; }
  var last = 0; try{ last = +sessionStorage.getItem("base-sent") || 0; }catch(x){}
  if(Date.now() - last < 30000){ clear(); note.textContent = say("A request was just sent. Wait half a minute before sending another.", "أُرسل طلب للتو. انتظر نصف دقيقة قبل إرسال طلب آخر."); note.className = "form-note is-err"; return; }
  if(trial){ brief(); return; }
  if(!S.formEndpoint){ $("byWhatsapp").click(); return; }

  var d = new FormData(), L = lead(), send = form.querySelector('[type="submit"]');
  fields().forEach(function(f){ d.append(f.name === "email" ? "email" : named(f), f.text); });
  d.append("Request no.", id); if(ref) d.append("Similar to", ref);
  d.append("Page", L.page + " (" + B.lang + ")");
  Object.keys(L.campaign).forEach(function(k){ if(k !== "ref" && k !== "ad") d.append(k, L.campaign[k]); });
  if(L.files) d.append(say("Files", "الملفات"), L.files.join("\n"));
  d.append("lead_json", JSON.stringify(L)); d.append("Time on form", Math.round((Date.now() - opened) / 1000) + " s");
  if(check !== null) d.append("cf-turnstile-response", window.turnstile.getResponse(check) || "");
  d.append("_subject", (inside ? "Interior design request " : "Quote request ") + id + ": " + (L.company || L.name));
  clear(); note.textContent = say("Sending…", "جارٍ الإرسال…"); send.disabled = true;
  var stop = new AbortController(), wait = setTimeout(function(){ stop.abort(); }, 25000);
  fetch(S.formEndpoint, { method:"POST", body:d, headers:{ Accept:"application/json" }, signal:stop.signal }).then(function(r){
    clearTimeout(wait);
    if(!r.ok) throw new Error(r.status);
    try{ sessionStorage.setItem("base-sent", Date.now()); sessionStorage.setItem("base-sent-what", same); sessionStorage.setItem("base-sent-id", id); }catch(x){}
    if(check !== null) window.turnstile.reset(check);      // a check counts once
    var kept = S.leadEndpoint ? fetch(S.leadEndpoint, { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify(L) }).then(function(r){ return r.ok; }).catch(function(){ return false; }) : Promise.resolve(false);      // the mailbox already has it
    B.track("form_submit", { method:"form", kind:KIND });
    var sent = say("Your request " + id + " was sent. We usually reply within one working day.", "وصلنا طلبك رقم " + id + ". نرد غالباً خلال يوم عمل.");
    if(!files().length){ done(sent); attach(); finished(); return; }
    ended = true; note.textContent = sent + " " + say("Uploading the files…", "جارٍ رفع الملفات…");
    return kept.then(function(ok){ return ok ? B.files.send(id, function(p){ note.textContent = sent + " " + say("Uploading the files, ", "جارٍ رفع الملفات، ") + Math.round(p * 100) + "%"; }) : files().map(function(f){ return f.name; }); }).catch(function(){ return files().map(function(f){ return f.name; }); }).then(function(lost){
      if(lost.length){ done(sent + " " + say("These files did not arrive: ", "لم تصل هذه الملفات: ") + lost.join(ar ? "، " : ", ") + "."); attach(); } else done(sent + " " + say("The files arrived too.", "ووصلت الملفات أيضاً."));
      finished(); });
  }).catch(function(){
    clearTimeout(wait); if(check !== null) window.turnstile.reset(check);
    send.disabled = false; clear(); note.className = "form-note is-err";
    note.textContent = say("The form could not send your request. Your answers are still here. Use the WhatsApp button to send the same request.", "تعذّر إرسال الطلب من النموذج. بياناتك ما زالت موجودة. استخدم زر واتساب لإرسال الطلب نفسه.");
  });
});

/* the preview: the project brief exactly as the office receives it */
function brief(){
  var box = document.createElement("pre"); box.className = "brief"; box.dir = "ltr"; box.textContent = JSON.stringify(lead(), null, 1); [].forEach.call(form.querySelectorAll(".brief"), function(x){ x.remove(); });
  done(say("Preview: nothing was sent. This is the brief the office will receive.", "معاينة: لم يُرسل شيء. هذا هو الملخص الذي سيصل إلى المكتب.")); note.after(box); form.querySelector('[type="submit"]').disabled = false;
}

/* ---------- start ---------- */
form.noValidate = true; form.classList.add("stepped");
[form.querySelector(".stepper"), form.querySelector(".step-nav"), $("byWhatsapp")].forEach(function(x){ x.hidden = false; });
marks.forEach(function(m, i){ m.firstChild.addEventListener("click", function(){ go(i + 1); }); });
$("next").addEventListener("click", function(){ go(at + 1); }); $("back").addEventListener("click", function(){ clear(); show(at - 1); });
var begun = false, ended = false;
function start(){ if(!begun){ begun = true; B.track("form_start", { kind:KIND }); } }
B.formLeft = function(){ if(begun && !ended) B.track("form_abandon", { step:at, kind:KIND }); };      // the step only, never the answers
form.addEventListener("input", function(e){ start(); if(e.target.getAttribute("aria-invalid")) clear(); save(); });
form.addEventListener("files", function(){ start(); });
form.addEventListener("change", function(e){ if(e.target.name === "services" && e.target.checked) B.track("service_select", { service:e.target.value }); save(); });
show(1, true);
})();
