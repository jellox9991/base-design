/* ============================================================
   BASE · the estimate as an A4 PDF, made in the browser
   The page is drawn on a canvas, so Arabic letters join correctly without sending anything to a server.
   ============================================================ */
window.PRICING_PDF = function(d){
"use strict";
var W = 1488, H = 2105, M = 120, pages = [], c, y, x0 = d.ar ? W - M : M, x1 = d.ar ? M : W - M;      // 180 dots an inch
var HEAD = '"Readex Pro",sans-serif', BODY = '"IBM Plex Sans Arabic",sans-serif';
function sheet(){
  var v = document.createElement("canvas"); v.width = W; v.height = H; c = v.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, W, H); c.direction = d.ar ? "rtl" : "ltr"; c.textBaseline = "alphabetic"; pages.push(v); y = M;
  c.fillStyle = "#f90130"; c.fillRect(0, H - 14, W, 14); put(d.foot, W / 2, H - 56, 22, BODY, "#4d4c49", "center", "ltr");
}
function put(t, x, at, size, face, color, align, dir){ c.font = size + "px " + face; c.fillStyle = color || "#111"; c.textAlign = align; c.direction = dir || (d.ar ? "rtl" : "ltr"); c.fillText(t, x, at); }
function start(t, size, face, color){ put(t, x0, y, size, face, color, d.ar ? "right" : "left"); }
function end(t, at, size, face, color){ put(t, x1, at, size, face, color, d.ar ? "left" : "right"); }
function rule(color, h){ c.fillStyle = color; c.fillRect(M, y, W - 2 * M, h || 2); }
function wrap(t, size, face, width){ c.font = size + "px " + face; var out = [], line = ""; String(t).split(" ").forEach(function(w){ var n = line ? line + " " + w : w; if(c.measureText(n).width > width && line){ out.push(line); line = w; } else line = n; }); if(line) out.push(line); return out; }
function room(h){ if(y + h > H - 130) sheet(); }
function para(t, size, color, width, gap){ wrap(t, size, BODY, width || W - 2 * M).forEach(function(l){ room(size * 1.6); y += size * 1.6; start(l, size, BODY, color); }); y += gap || 0; }

var logo = new Image(), ready = new Promise(function(ok){ logo.onload = logo.onerror = ok; logo.src = "/assets/img/brand/logo.png"; });
var faces = document.fonts ? Promise.all(["300 40px " + HEAD, "400 40px " + HEAD, "400 24px " + BODY].map(function(f){ return document.fonts.load(f, d.ar ? "عرض 1" : "Aa1"); })) : Promise.resolve();
return Promise.all([ready, faces]).then(function(){
  sheet();
  c.fillStyle = "#0a0a0b"; c.fillRect(0, 0, W, 200);                     // the logo is white
  if(logo.naturalWidth){ var h = 62, w = h * logo.naturalWidth / logo.naturalHeight; c.drawImage(logo, d.ar ? W - M - w : M, 70, w, h); }
  var day = d.date.getDate() + "/" + (d.date.getMonth() + 1) + "/" + d.date.getFullYear();
  put(day, x1, d.ref ? 96 : 114, 24, BODY, "#fff", d.ar ? "left" : "right", "ltr"); if(d.ref) put(d.ref, x1, 134, 24, BODY, "#fff", d.ar ? "left" : "right", "ltr");
  y = 300; start(d.title, 54, HEAD); y += 40;
  d.what.forEach(function(r){ y += 42; start(r[0], 24, BODY, "#4d4c49"); put(r[1], d.ar ? x0 - 330 : x0 + 330, y, 26, BODY, "#111", d.ar ? "right" : "left"); });
  y += 44; rule("#f90130", 4); y += 8;
  d.lines.forEach(function(r){
    var small = r[1] ? wrap(r[1], 21, BODY, W - 2 * M - 380) : []; room(70 + small.length * 32);
    y += 50; start(r[0], 28, HEAD); end(r[2], y, 27, HEAD);
    small.forEach(function(l){ y += 32; start(l, 21, BODY, "#4d4c49"); }); y += 22; rule("#d5d3cf");
  });
  room(150); y += 92; start(d.totalName, 28, BODY, "#4d4c49"); end(d.total, y, 52, HEAD); y += 34; rule("#111", 3); y += 18;
  d.notes.forEach(function(n){ para(n, 22, "#4d4c49", 0, 8); });
  y += 18; para(d.legal, 21, "#111", 0, 0);
  return Promise.all(pages.map(function(v){ return new Promise(function(ok, no){ v.toBlob(function(b){ if(b) b.arrayBuffer().then(ok, no); else no(new Error("canvas")); }, "image/jpeg", .9); }); }));
}).then(function(pics){
  /* a small PDF: one JPEG for each page */
  var enc = new TextEncoder(), parts = [], at = 0, xref = [], add = function(x){ var b = typeof x === "string" ? enc.encode(x) : new Uint8Array(x); parts.push(b); at += b.length; };
  var obj = function(n, body){ xref[n] = at; add(n + " 0 obj\n"); body(); add("\nendobj\n"); };
  add("%PDF-1.4\n"); obj(1, function(){ add("<</Type/Catalog/Pages 2 0 R>>"); }); obj(2, function(){ add("<</Type/Pages/Count " + pics.length + "/Kids[" + pics.map(function(_, i){ return (3 + i * 3) + " 0 R"; }).join(" ") + "]>>"); });
  pics.forEach(function(p, i){
    var n = 3 + i * 3, draw = "q 595.28 0 0 841.89 0 0 cm /P Do Q";
    obj(n, function(){ add("<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Contents " + (n + 1) + " 0 R/Resources<</XObject<</P " + (n + 2) + " 0 R>>>>>>"); });
    obj(n + 1, function(){ add("<</Length " + draw.length + ">>stream\n" + draw + "\nendstream"); });
    obj(n + 2, function(){ add("<</Type/XObject/Subtype/Image/Width " + W + "/Height " + H + "/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length " + p.byteLength + ">>stream\n"); add(p); add("\nendstream"); });
  });
  var from = at, n = xref.length; add("xref\n0 " + n + "\n0000000000 65535 f \n" + xref.slice(1).map(function(o){ return ("0000000000" + o).slice(-10) + " 00000 n \n"; }).join("") + "trailer\n<</Size " + n + "/Root 1 0 R>>\nstartxref\n" + from + "\n%%EOF");
  var a = document.createElement("a"), url = URL.createObjectURL(new Blob(parts, { type:"application/pdf" }));
  a.href = url; a.download = "BASE-estimate" + (d.ref ? "-" + d.ref : "") + ".pdf"; document.body.append(a); a.click(); a.remove(); setTimeout(function(){ URL.revokeObjectURL(url); }, 60000);
});
};
