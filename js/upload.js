/* ============================================================
   BASE · files of an interior inquiry: plans and pictures
   Checked by their first bytes, pictures are made smaller here (which also removes the place they were taken),
   then sent in parts to our own intake, where each part is encrypted for the office. Nothing is sent before "Send request".
   ============================================================ */
(function(){
"use strict";
var form = document.getElementById("quoteForm"); if(!form || !form.querySelector("[data-files]")) return;
var ar = window.BASE.lang === "ar", MOST = 10, EACH = 12 * 1048576, ALL = 30 * 1048576, PART = 1500000, list = [];
var say = function(en, a){ return ar ? a : en; };
function kindOf(b){
  var s = String.fromCharCode.apply(null, b.subarray(0, 12));
  if(s.slice(0, 5) === "%PDF-") return "pdf"; if(/^AC10[0-9]{2}/.test(s)) return "dwg"; if(b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return "jpg";
  if(s.slice(1, 4) === "PNG" && b[0] === 0x89) return "png"; if(s.slice(0, 4) === "RIFF" && s.slice(8, 12) === "WEBP") return "webp"; if(s.slice(4, 8) === "ftyp" && /^(heic|heix|mif1|msf1)$/.test(s.slice(8, 12))) return "heic"; return "";
}
function size(n){ return n > 1e6 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB"; }
function smaller(file, type){      // pictures wider than 2400 px are redrawn; what the browser cannot read stays as it is
  if(!/^(jpg|png|webp|heic)$/.test(type) || !window.createImageBitmap) return Promise.resolve([file, type]);
  return createImageBitmap(file, { imageOrientation:"from-image" }).then(function(im){
    var k = Math.min(1, 2400 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
    var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); im.close();
    return new Promise(function(ok){ c.toBlob(function(b){ ok(b ? [b, "jpg"] : [file, type]); }, "image/jpeg", .86); });
  }).catch(function(){ return [file, type]; });
}
function total(){ return list.reduce(function(n, f){ return n + f.data.size; }, 0); }
function add(files, role, box){
  var bad = box.querySelector(".in-files"), line = function(t){ var li = document.createElement("li"); li.className = "bad"; li.textContent = t; bad.append(li); setTimeout(function(){ li.remove(); }, 9000); };
  return [].reduce.call(files, function(p, file){ return p.then(function(){
    if(list.length >= MOST){ line(say("Ten files are enough for a first look. Send the rest on WhatsApp.", "عشرة ملفات تكفي كبداية. أرسل الباقي على واتساب.")); return; }
    return file.slice(0, 16).arrayBuffer().then(function(b){
      var type = kindOf(new Uint8Array(b));
      if(!type || (role === "reference" && type === "dwg")){ line(file.name + ": " + say("this file type is not accepted", "نوع الملف غير مقبول")); return; }
      return smaller(file, type).then(function(r){
        if(r[0].size > EACH){ line(file.name + ": " + say("larger than 12 MB, please send it on WhatsApp", "أكبر من 12 ميغابايت، أرسله على واتساب")); return; }
        if(total() + r[0].size > ALL){ line(file.name + ": " + say("the files together are over 30 MB, send this one on WhatsApp", "مجموع الملفات تجاوز 30 ميغابايت، أرسل هذا الملف على واتساب")); return; }
        list.push({ name:file.name.replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069<>:"/\\|?*]/g, " ").trim().slice(0, 90) || "file", role:role, type:r[1], data:r[0] }); draw();
      });
    });
  }); }, Promise.resolve());
}
function draw(){
  [].forEach.call(form.querySelectorAll("[data-drop]"), function(box){
    var ul = box.querySelector(".in-files"); [].slice.call(ul.querySelectorAll("li:not(.bad)")).forEach(function(x){ x.remove(); });
    list.forEach(function(f){ if(f.role !== box.dataset.drop) return;
      var li = document.createElement("li"), s = document.createElement("span"), b = document.createElement("button"); s.textContent = f.name + " · " + size(f.data.size); s.dir = "auto"; b.type = "button"; b.textContent = say("Remove", "حذف"); b.setAttribute("aria-label", b.textContent + " " + f.name);
      b.addEventListener("click", function(){ list.splice(list.indexOf(f), 1); draw(); }); li.append(s, b); ul.append(li); });
  });
  form.dispatchEvent(new CustomEvent("files"));
}
[].forEach.call(form.querySelectorAll("[data-drop]"), function(box){
  var input = box.querySelector("input"), role = box.dataset.drop;
  input.addEventListener("change", function(){ var f = [].slice.call(input.files); input.value = ""; add(f, role, box); });
  ["dragover", "dragenter"].forEach(function(t){ box.addEventListener(t, function(e){ e.preventDefault(); box.classList.add("over"); }); }); ["dragleave", "drop"].forEach(function(t){ box.addEventListener(t, function(){ box.classList.remove("over"); }); });
  box.addEventListener("drop", function(e){ e.preventDefault(); add(e.dataTransfer.files, role, box); });
});
/* one part: four bytes with the length of the description, the description, the bytes of the file */
function part(f, i, n, of, lead){
  return f.data.slice(i * PART, (i + 1) * PART).arrayBuffer().then(function(b){
    var head = new TextEncoder().encode(JSON.stringify({ lead_id:lead, file:n, files:of, part:i, parts:Math.ceil(f.data.size / PART), size:f.data.size, role:f.role, type:f.type, name:f.name })), out = new Uint8Array(4 + head.length + b.byteLength);
    new DataView(out.buffer).setUint32(0, head.length); out.set(head, 4); out.set(new Uint8Array(b), 4 + head.length);
    var go = function(again){ return fetch(window.SITE.fileEndpoint, { method:"POST", headers:{ "Content-Type":"application/octet-stream" }, body:out }).then(function(r){ if(!r.ok) throw Object.assign(new Error(r.status), { stop:r.status >= 400 && r.status < 500 && r.status !== 429 }); })
      .catch(function(e){ if(again && !e.stop) return new Promise(function(ok){ setTimeout(ok, 1500); }).then(function(){ return go(false); }); throw e; }); };
    return go(true);
  });
}
window.BASE.files = {
  names:function(){ return list.map(function(f){ return { role:f.role, name:f.name, type:f.type, size:f.data.size }; }); },
  /* sends every file; gives back the names that did not arrive */
  send:function(lead, step){
    var lost = [], n = 0, all = list.reduce(function(a, f){ return a + Math.ceil(f.data.size / PART); }, 0);
    if(!window.SITE.fileEndpoint) return Promise.resolve(list.map(function(f){ return f.name; }));
    return list.reduce(function(p, f, k){ return p.then(function(){ var parts = Math.ceil(f.data.size / PART), q = Promise.resolve(); for(var i = 0; i < parts; i++) (function(i){ q = q.then(function(){ return part(f, i, k, list.length, lead).then(function(){ step(++n / all); }); }); })(i); return q.catch(function(){ lost.push(f.name); }); }); }, Promise.resolve()).then(function(){ return lost; });
  }
};
})();
