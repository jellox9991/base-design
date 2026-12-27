/* ============================================================
   BASE · BOQ — the project archive
   Plain JS, no libraries. Needs js/site.js for language and numbers.
   1 helpers      2 Revit-style renderer of the real models
   3 tower ascent 4 projects + dialog      5 gallery, totals, start
   ============================================================ */
(function(){
"use strict";

var P = window.BOQ_PROJECTS || [];
/* models live next to this script (boq/models/), whichever page loads it */
var MODEL_DIR = (document.currentScript && document.currentScript.src || "boq/boq.js").replace(/[^\/]*$/, "") + "models/";
var B = window.BASE, fmt = B.fmt;
var LANG = B.lang;
var REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
var $ = function(s, el){ return (el||document).querySelector(s); };
var $$ = function(s, el){ return Array.prototype.slice.call((el||document).querySelectorAll(s)); };

/* ---------- 1. helpers ---------- */
function t(p){ return p[LANG] || p.en; }
var KIND = {
  tower:{ en:"Tower", ar:"برج" }, villa:{ en:"Villa", ar:"فيلا" },
  chalet:{ en:"Chalet", ar:"شاليه" }, commercial:{ en:"Commercial", ar:"تجاري" }
};
var L = {
  conc:{ en:"Concrete", ar:"خرسانة" }, steel:{ en:"Steel", ar:"حديد" },
  ratio:{ en:"kg / m³", ar:"كغ / م³" }, levels:{ en:"Storeys", ar:"أدوار" },
  src:{ en:"Source", ar:"المصدر" }, proj:{ en:"Project", ar:"مشروع" },
  t:{ en:"t", ar:"طن" }, m3:{ en:"m³", ar:"م³" }, na:{ en:"not published", ar:"غير منشور" },
  kasra:{ en:"Kasra plot", ar:"قسيمة كسرة" }
};
function l(k){ return L[k][LANG]; }

/* totals across the archive */
var TOT = { concrete:0, steel:0, projects:P.length, levels:0 };
P.forEach(function(p){ TOT.concrete += p.concrete||0; TOT.steel += p.steel||0; TOT.levels += p.levels||0; });
TOT.concrete = Math.round(TOT.concrete); TOT.steel = Math.round(TOT.steel);

/* ---------- 2. Revit "Realistic" renderer for the REAL models ----------
   boq/models/<no>.js holds every slab, column, beam, footing and RC wall of
   the project's Revit model (exported by tools/build_boq_models.py).
   A View draws one model in true isometric, element by element, bottom-up,
   so a build animation is just "draw a few more elements each frame".   */
var C30 = Math.cos(Math.PI/6), S30 = Math.sin(Math.PI/6);

function fitCanvas(cv){
  var dpr = Math.min(window.devicePixelRatio||1, 2);
  var r = cv.getBoundingClientRect();
  var W = Math.max(1, Math.round(r.width*dpr)), H = Math.max(1, Math.round(r.height*dpr));
  if(cv.width !== W || cv.height !== H){ cv.width = W; cv.height = H; }
  return { W:W, H:H, dpr:dpr };
}

/* --- model loading --- */
var MODELS = {}, WAIT = {};
window.BOQ_MODEL = function(m){
  MODELS[m.no] = prepModel(m);
  (WAIT[m.no]||[]).forEach(function(f){ f(MODELS[m.no]); }); delete WAIT[m.no];
};
function getModel(no, cb){
  if(MODELS[no]){ cb(MODELS[no]); return; }
  if(WAIT[no]){ WAIT[no].push(cb); return; }
  WAIT[no] = [cb];
  var s = document.createElement("script"); s.src = MODEL_DIR + no + ".js"; s.async = true;
  s.onerror = function(){ delete WAIT[no]; };
  document.head.appendChild(s);
}
function hull2d(pts){
  pts = pts.slice().sort(function(a,b){ return a[0]-b[0] || a[1]-b[1]; });
  function cr(o,a,b){ return (a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0]); }
  var lo = [], hi = [], i;
  for(i=0;i<pts.length;i++){ while(lo.length>1 && cr(lo[lo.length-2],lo[lo.length-1],pts[i]) <= 0) lo.pop(); lo.push(pts[i]); }
  for(i=pts.length-1;i>=0;i--){ while(hi.length>1 && cr(hi[hi.length-2],hi[hi.length-1],pts[i]) <= 0) hi.pop(); hi.push(pts[i]); }
  return lo.slice(0,-1).concat(hi.slice(0,-1));
}
function prepModel(m){
  var all = [];
  var els = m.e.map(function(r){
    var pts = [], cx = 0, cy = 0, i;
    for(i=4;i<r.length;i+=2){ pts.push([r[i]/10, r[i+1]/10]); cx += r[i]/10; cy += r[i+1]/10; }
    cx /= pts.length; cy /= pts.length;
    var e = { k:r[0], z0:r[1]/10, z1:r[2]/10, v:r[3]/10, pts:pts, cx:cx, cy:cy };
    if(e.z1 > 0) for(i=0;i<pts.length;i++) all.push(pts[i]);
    return e;
  });
  var vol = 0; els.forEach(function(e){ vol += e.v; });
  return { no:m.no, w:m.bb[0], d:m.bb[1], zmin:m.bb[2], zmax:m.bb[3], vol:vol, els:els,
           lv:(m.lv||[]).map(function(l){ return [l[0]/10, l[1]]; }), hull:hull2d(all.length ? all : [[0,0],[1,0],[0,1]]) };
}

/* --- concrete texture: tinted tiles, one per shade step --- */
var TILES = null, SHADES = 14;
function tiles(){
  if(TILES) return TILES;
  var noise = document.createElement("canvas"); noise.width = noise.height = 128;
  var nx = noise.getContext("2d"), img = nx.createImageData(128,128), d = img.data, i;
  for(i=0;i<d.length;i+=4){
    var px = (i/4)%128, py = Math.floor(i/4/128);
    var n = Math.random()*26 - 13 + Math.sin(py*.09 + px*.011)*4;
    if(Math.random() < .01) n -= 34;
    d[i] = d[i+1] = d[i+2] = 128 + n; d[i+3] = 255;
  }
  nx.putImageData(img,0,0);
  TILES = { light:[], dark:[] };
  [["light",[208,204,196]],["dark",[150,147,141]]].forEach(function(spec){
    for(var k=0;k<SHADES;k++){
      var f = .5 + .55*k/(SHADES-1), c = document.createElement("canvas"); c.width = c.height = 128;
      var x = c.getContext("2d");
      x.fillStyle = "rgb("+Math.min(255,Math.round(spec[1][0]*f))+","+Math.min(255,Math.round(spec[1][1]*f))+","+Math.min(255,Math.round(spec[1][2]*f))+")";
      x.fillRect(0,0,128,128);
      x.globalAlpha = .16; x.globalCompositeOperation = "overlay"; x.drawImage(noise,0,0);
      TILES[spec[0]].push(c);
    }
  });
  return TILES;
}

/* --- a View: one model on one canvas at one angle --- */
function View(cv, M, o){
  this.cv = cv; this.M = M; this.o = o || {};
  this.rot = this.o.rot == null ? -0.62 : this.o.rot;
  this.order(); this.reset();
}
View.prototype.order = function(){
  var ca = Math.cos(this.rot), sa = Math.sin(this.rot), M = this.M;
  var keys = M.els.map(function(e, i){ return [Math.round(e.z0*2), (e.cx*ca - e.cy*sa) + (e.cx*sa + e.cy*ca), i]; });
  keys.sort(function(a,b){ return a[0]-b[0] || a[1]-b[1]; });
  this.list = keys.map(function(k){ return M.els[k[2]]; });
  this.zkey = keys.map(function(k){ return k[0]/2; });
};
View.prototype.reset = function(){
  var f = fitCanvas(this.cv), W = f.W, H = f.H, ctx = this.cv.getContext("2d"), o = this.o, M = this.M;
  this.ctx = ctx; this.dpr = f.dpr; this.W = W; this.H = H; this.i = 0; this.vol = 0;
  var VP = this.VP = !!o.viewport;
  var pats = this.pats = (VP ? tiles().light : tiles().dark).map(function(t){ return ctx.createPattern(t, "repeat"); });
  var r = Math.hypot(M.w, M.d)/2;
  var pad = o.pad == null ? .1 : o.pad;
  var ca = this.ca = Math.cos(this.rot), sa = this.sa = Math.sin(this.rot);
  /* fit the model's real on-screen outline at this angle, not a worst-case circle */
  var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  M.hull.forEach(function(p){
    var X = p[0]*ca - p[1]*sa, Y = p[0]*sa + p[1]*ca, u = (X - Y)*C30, v = (X + Y)*S30;
    x0 = Math.min(x0, u); x1 = Math.max(x1, u);
    y0 = Math.min(y0, v - M.zmax); y1 = Math.max(y1, v - M.zmin);
  });
  var s = this.s = Math.min(W*(1-2*pad)/Math.max(1, x1 - x0), H*(1-2*pad)/Math.max(1, y1 - y0)) * (o.zoom||1);
  var ox = W*(o.cx == null ? .5 : o.cx) - s*(x0 + x1)/2, oy = H*(o.cy == null ? .5 : o.cy) - s*(y0 + y1)/2;
  this.pr = function(x,y,z){ var X = x*ca - y*sa, Y = x*sa + y*ca; return [ox + (X - Y)*C30*s, oy + (X + Y)*S30*s - z*s]; };
  /* camera-fixed sun, upper left (Revit default) */
  var Lx = -.15, Ly = 1.1, Lz = 1.3, Ln = Math.hypot(Lx,Ly,Lz);
  this.L = [Lx/Ln, Ly/Ln, Lz/Ln];
  ctx.setTransform(1,0,0,1,0,0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  ctx.clearRect(0,0,W,H);
  if(VP){
    var bg = ctx.createLinearGradient(0,0,0,H);
    bg.addColorStop(0,"#b9d0e4"); bg.addColorStop(.5,"#e4edf4"); bg.addColorStop(.64,"#f4f2ed"); bg.addColorStop(1,"#d9d4c9");
    ctx.fillStyle = bg; ctx.fillRect(0,0,W,H);
  } else {
    var g0 = this.pr(0,0,0), gr = ctx.createRadialGradient(g0[0], g0[1], 0, g0[0], g0[1], r*s*1.8);
    gr.addColorStop(0, "rgba(249,1,48,.13)"); gr.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(g0[0], g0[1], r*s*2.1*C30, r*s*2.1*S30, 0, 0, Math.PI*2); ctx.fill();
  }
  if(!o.noShadow) this.shadow(M.zmax);
  if(VP) this.chrome();
};
View.prototype.shadow = function(h){
  var ctx = this.ctx, L = this.L, ca = this.ca, sa = this.sa, pr = this.pr;
  var sl = Math.hypot(L[0],L[1]), SX = -L[0]/sl, SY = -L[1]/sl;
  var wx = SX*ca + SY*sa, wy = -SX*sa + SY*ca, len = Math.max(2, h)*.5, pts = [];
  this.M.hull.forEach(function(p){ pts.push(pr(p[0],p[1],0)); pts.push(pr(p[0]+wx*len, p[1]+wy*len, 0)); });
  var hp = hull2d(pts);
  ctx.save(); ctx.filter = "blur(" + Math.round(5*this.dpr) + "px)";
  ctx.fillStyle = this.VP ? "rgba(70,62,50,.26)" : "rgba(0,0,0,.6)";
  ctx.beginPath(); hp.forEach(function(p,i){ i ? ctx.lineTo(p[0],p[1]) : ctx.moveTo(p[0],p[1]); }); ctx.closePath(); ctx.fill();
  ctx.restore();
};
View.prototype.el = function(e){
  var ctx = this.ctx, pr = this.pr, ca = this.ca, sa = this.sa, L = this.L, pats = this.pats, pts = e.pts, n = pts.length, k;
  ctx.lineWidth = Math.max(.6, this.dpr*.55); ctx.lineJoin = "round";
  ctx.strokeStyle = this.VP ? "rgba(45,40,32,.22)" : "rgba(0,0,0,.42)";
  var dim = (e.k === 3 || e.z1 <= 0) ? .9 : 1;
  for(k=0;k<n;k++){
    var A = pts[k], B = pts[(k+1)%n], nx = B[1]-A[1], ny = -(B[0]-A[0]), ln = Math.hypot(nx,ny);
    if(!ln) continue; nx /= ln; ny /= ln;
    var NX = nx*ca - ny*sa, NY = nx*sa + ny*ca;
    if(NX + NY <= 0) continue;
    var lit = .5 + .5*Math.max(0, NX*L[0] + NY*L[1]);
    var a = pr(A[0],A[1],e.z0), b = pr(B[0],B[1],e.z0), c = pr(B[0],B[1],e.z1), d = pr(A[0],A[1],e.z1);
    ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.lineTo(c[0],c[1]); ctx.lineTo(d[0],d[1]); ctx.closePath();
    ctx.fillStyle = pats[Math.max(0, Math.min(SHADES-1, Math.round(((lit*dim) - .5)/.55*(SHADES-1))))]; ctx.fill(); ctx.stroke();
  }
  var top = .5 + .5*L[2];
  ctx.beginPath();
  for(k=0;k<n;k++){ var p = pr(pts[k][0], pts[k][1], e.z1); k ? ctx.lineTo(p[0],p[1]) : ctx.moveTo(p[0],p[1]); }
  ctx.closePath();
  ctx.fillStyle = pats[Math.max(0, Math.min(SHADES-1, Math.round(((top*dim) - .5)/.55*(SHADES-1))))]; ctx.fill(); ctx.stroke();
};
View.prototype.drawTo = function(n){
  n = Math.min(n, this.list.length);
  for(; this.i < n; this.i++){ var e = this.list[this.i]; this.el(e); this.vol += e.v; }
  if(this.VP && this.i >= this.list.length && !this.chromed){ this.chromed = true; this.chrome(); }
};
View.prototype.done = function(){ return this.i >= this.list.length; };
View.prototype.indexAtZ = function(z){              /* elements with z0 <= z */
  var lo = 0, hi = this.zkey.length;
  while(lo < hi){ var mid = (lo+hi) >> 1; if(this.zkey[mid] <= z) lo = mid+1; else hi = mid; }
  return lo;
};
/* ViewCube + {3D} view name */
View.prototype.chrome = function(){
  var ctx = this.ctx, dpr = this.dpr, W = this.W, H = this.H, ca = this.ca, sa = this.sa;
  var R = Math.min(Math.min(W,H)*.07, 19*dpr), cx = W - R*2.3, cy = R*2.2;
  function p(x,y,z){ var X = x*ca - y*sa, Y = x*sa + y*ca; return [cx + (X - Y)*C30*R, cy + (X + Y)*S30*R - z*R]; }
  ctx.save();
  ctx.lineWidth = Math.max(1, dpr*.7); ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.strokeStyle = "rgba(90,105,125,.5)";
  ctx.beginPath(); ctx.ellipse(cx, cy + R*.8, R*1.65, R*.82, 0, 0, Math.PI*2); ctx.stroke();
  var nP = p(0,-1.8,-.8);
  ctx.fillStyle = "rgba(60,75,95,.9)"; ctx.font = "600 " + Math.round(R*.5) + "px Outfit, sans-serif"; ctx.fillText("N", nP[0], nP[1]);
  var c = [[-1,-1],[1,-1],[1,1],[-1,1]], LBL = ["BACK","RIGHT","FRONT","LEFT"], k;
  ctx.strokeStyle = "rgba(95,110,130,.9)";
  for(k=0;k<4;k++){
    var A = c[k], B = c[(k+1)%4], nx = B[1]-A[1], ny = -(B[0]-A[0]);
    var NX = nx*ca - ny*sa, NY = nx*sa + ny*ca; if(NX + NY <= 0) continue;
    var q = [p(A[0]*.8,A[1]*.8,-.8),p(B[0]*.8,B[1]*.8,-.8),p(B[0]*.8,B[1]*.8,.8),p(A[0]*.8,A[1]*.8,.8)];
    ctx.fillStyle = (NX - NY) > 0 ? "#eef1f4" : "#e0e5ea";
    ctx.beginPath(); q.forEach(function(pt,i){ i ? ctx.lineTo(pt[0],pt[1]) : ctx.moveTo(pt[0],pt[1]); }); ctx.closePath(); ctx.fill(); ctx.stroke();
    var mid = p((A[0]+B[0])*.4,(A[1]+B[1])*.4,0), faceW = Math.abs(q[1][0] - q[0][0]);
    ctx.font = Math.max(6*dpr, Math.round(R*.25)) + "px Outfit, sans-serif";
    if(ctx.measureText(LBL[k]).width < faceW*.9){ ctx.fillStyle = "rgba(55,68,86,.85)"; ctx.fillText(LBL[k], mid[0], mid[1]); }
  }
  var top = c.map(function(a){ return p(a[0]*.8,a[1]*.8,.8); });
  ctx.fillStyle = "#f8fafb"; ctx.beginPath(); top.forEach(function(pt,i){ i ? ctx.lineTo(pt[0],pt[1]) : ctx.moveTo(pt[0],pt[1]); }); ctx.closePath(); ctx.fill(); ctx.stroke();
  var tc = p(0,0,.8); ctx.fillStyle = "rgba(55,68,86,.85)"; ctx.fillText("TOP", tc[0], tc[1]);
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "rgba(50,60,75,.8)"; ctx.font = (10.5*dpr) + "px Outfit, sans-serif";
  ctx.fillText("{3D}  ·  Realistic", 10*dpr, H - 10*dpr);
  ctx.restore();
};

/* ---------- 3. tower ascent — the real Al-Riggae model, cut by scroll ---------- */
var asc = { sec:$("#ascent"), cv:$("#towerCanvas"), p:0, visible:false, view:null, cut:-1e9, label:"" };
var ASC_P = P.filter(function(p){ return p.no === "021"; })[0] || P[0];
function ascProgress(){
  var r = asc.sec.getBoundingClientRect(), span = r.height - window.innerHeight;
  return Math.max(0, Math.min(1, -r.top / Math.max(1, span)));
}
function prettyLevel(name){
  var n = String(name || "").replace(/^RG\s*/i, "").replace(/\b(level|lvl)\b/ig, "").trim();
  return n ? n.toUpperCase() : "—";
}
function updateAscent(){
  var v = asc.view, M = MODELS[ASC_P.no];
  if(!v || !M){ return; }
  var q = M.vol ? Math.min(1, v.vol / M.vol) : 0;
  var lv = M.lv.filter(function(l){ return !/^\s*level\s*\d+\s*$/i.test(l[1]) && l[0] <= asc.cut + .05; });
  var name = lv.length ? prettyLevel(lv[lv.length-1][1]) : (LANG === "ar" ? "الأساسات" : "FOUNDATIONS");
  if(name !== asc.label){ asc.label = name; $("#aLevel").textContent = name; }
  $("#aConc").textContent = fmt(Math.round(ASC_P.concrete*q));
  $("#aSteel").textContent = fmt(ASC_P.steel*q, 1);
  $("#aBar").style.width = (q*100).toFixed(2) + "%";
}
function ascentFrame(){
  var M = MODELS[ASC_P.no]; if(!M) return;
  var mobile = window.innerWidth < 860;
  if(!asc.view) asc.view = new View(asc.cv, M, { rot:-0.62, cx:.5, cy:.5, pad: mobile ? .05 : .04 });
  var target = ascProgress();
  asc.p += (target - asc.p) * (REDUCED ? 1 : .14);
  var v = asc.view, cut = M.zmin + (M.zmax - M.zmin + .5) * Math.min(1, asc.p*1.05);
  asc.cut = cut;
  var idx = v.indexAtZ(cut);
  if(idx < v.i - 2){ v.reset(); }                     /* scrolled back: redraw up to the cut */
  v.drawTo(Math.min(idx, v.i + (REDUCED || v.i === 0 ? 1e9 : 900)));
  updateAscent();
}

/* ---------- 4. projects + modal ---------- */
var filter = "all", sortKey = "concrete", list = [];
function sorted(){
  var a = P.slice();
  a.sort(function(x,y){
    if(sortKey === "no") return x.no < y.no ? -1 : 1;
    var vx = x[sortKey], vy = y[sortKey];
    if(vx == null && vy == null) return x.no < y.no ? -1 : 1;
    if(vx == null) return 1; if(vy == null) return -1;
    return vy - vx;
  });
  return a;
}
function floorsOf(p){ return p.floors ? p.floors[LANG] || p.floors.en : (fmt(p.levels) + " " + l("levels")); }
var cardArt = [];
function renderCards(){
  var grid = $("#grid");
  list = sorted().filter(function(p){ return filter === "all" || p.kind === filter; });
  grid.innerHTML = list.map(function(p, i){
    var tx = t(p);
    return '<article class="card" data-i="'+i+'" tabindex="0" role="button" aria-label="'+tx.name+'">'+
      '<div class="card-top"><span><b>'+p.no+'</b> · '+KIND[p.kind][LANG]+(p.kasra ? ' · '+l("kasra") : '')+'</span><span>'+p.source+'</span></div>'+
      '<span class="card-arrow" aria-hidden="true">'+(LANG==="ar"?"↖":"↗")+'</span>'+
      '<div class="card-art"><canvas></canvas></div>'+
      '<h3>'+tx.name+'</h3><p class="place">'+tx.place+' · '+floorsOf(p)+'</p>'+
      '<div class="card-q">'+
        '<div><small>'+l("conc")+'</small>'+(p.concrete!=null ? '<b>'+fmt(Math.round(p.concrete))+'</b><em>'+l("m3")+'</em>' : '<b class="na">'+l("na")+'</b>')+'</div>'+
        '<div><small>'+l("steel")+'</small>'+(p.steel!=null ? '<b>'+fmt(p.steel,1)+'</b><em>'+l("t")+'</em>' : '<b class="na">'+l("na")+'</b>')+'</div>'+
      '</div></article>';
  }).join("");
  cardArt = $$(".card", grid).map(function(el, i){
    var c = { el:el, cv:$("canvas", el), p:list[i], view:null, inview:false };
    el.addEventListener("pointermove", function(e){
      var r = el.getBoundingClientRect();
      el.style.setProperty("--mx", (e.clientX - r.left) + "px"); el.style.setProperty("--my", (e.clientY - r.top) + "px");
    });
    el.addEventListener("click", function(){ openModal(i); });
    el.addEventListener("keydown", function(e){ if(e.key === "Enter" || e.key === " "){ e.preventDefault(); openModal(i); } });
    io.observe(el);
    return c;
  });
}
function cardsFrame(){
  var budget = 2400;                                  /* elements per frame across all cards */
  cardArt.forEach(function(c){
    if(!c.inview || budget <= 0) return;
    if(!c.view){
      var M = MODELS[c.p.no];
      if(!M){ getModel(c.p.no, function(){}); return; }
      c.view = new View(c.cv, M, { rot:-0.62, viewport:true, cx:.47, cy:.54, pad:.1 });
    }
    if(c.view.done()) return;
    var step = REDUCED ? 1e9 : Math.max(6, Math.ceil(c.view.list.length/55));
    var before = c.view.i; c.view.drawTo(c.view.i + step); budget -= c.view.i - before;
  });
}

var modalIdx = -1, modal = { el:$("#modal"), cv:$("#modalCanvas"), view:null, rot:-0.62 };
function openModal(i){
  modalIdx = i; modal.view = null; modal.rot = -0.62; fillModal();
  modal.el.classList.add("open"); modal.el.setAttribute("aria-hidden","false");
  document.body.style.overflow = "hidden";
  setTimeout(function(){ $(".modal-x").focus(); }, 50);
}
function closeModal(){
  modal.el.classList.remove("open"); modal.el.setAttribute("aria-hidden","true");
  document.body.style.overflow = ""; var c = cardArt[modalIdx]; modalIdx = -1; modal.view = null;
  if(c) c.el.focus();
}
function fillModal(){
  var p = list[modalIdx]; if(!p) return; var tx = t(p);
  $("#mNo").textContent = l("proj") + " " + p.no + " · " + KIND[p.kind][LANG] + (p.kasra ? " · " + l("kasra") : "") + " · " + l("src") + ": " + p.source;
  $("#mName").textContent = tx.name; $("#mPlace").textContent = tx.place + " · " + floorsOf(p);
  $("#mScope").textContent = tx.scope; $("#mNote").textContent = tx.note;
  var ratio = (p.concrete && p.steel) ? fmt(Math.round(p.steel*1000/p.concrete)) : "—";
  $("#mStats").innerHTML =
    '<div><small>'+l("conc")+' '+l("m3")+'</small><b>'+(p.concrete!=null?fmt(p.concrete,1):"—")+'</b></div>'+
    '<div><small>'+l("steel")+' '+l("t")+'</small><b>'+(p.steel!=null?fmt(p.steel,1):"—")+'</b></div>'+
    '<div><small>'+l("ratio")+'</small><b>'+ratio+'</b></div>';
}
function modalFrame(){
  if(modalIdx < 0) return;
  var p = list[modalIdx], M = MODELS[p.no];
  if(!M){ getModel(p.no, function(){}); return; }
  if(!modal.view) modal.view = new View(modal.cv, M, { rot:modal.rot, viewport:true, cx:.5, cy:.52, pad:.1 });
  var v = modal.view;
  if(!v.done()) v.drawTo(v.i + (REDUCED ? 1e9 : Math.max(8, Math.ceil(v.list.length/70))));
}
function rotateModal(d){ modal.rot += d*Math.PI/4; modal.view = null; }
function stepModal(d){ if(!list.length) return; modalIdx = (modalIdx + d + list.length) % list.length; modal.view = null; fillModal(); }

/* ---------- 5. gallery, totals, start ---------- */
var io = new IntersectionObserver(function(ents){
  ents.forEach(function(e){
    var el = e.target, c = cardArt.filter(function(x){ return x.el === el; })[0];
    if(c){ c.inview = e.isIntersecting; if(c.inview) getModel(c.p.no, function(){}); }
    if(e.isIntersecting) el.classList.add("in");
  });
}, { rootMargin:"0px 0px -8% 0px", threshold:.08 });

function initReel(){
  var r = $("#reel"), down = false, sx = 0, sl = 0;
  r.addEventListener("pointerdown", function(e){ if(e.pointerType !== "mouse") return; down = true; sx = e.clientX; sl = r.scrollLeft; r.classList.add("drag"); });
  window.addEventListener("pointerup", function(){ down = false; r.classList.remove("drag"); });
  r.addEventListener("pointermove", function(e){ if(down){ r.scrollLeft = sl - (e.clientX - sx); } });
}

function showTotals(){
  $$(".count").forEach(function(el){ el.textContent = fmt(TOT[el.dataset.key]); });
}

function onScroll(){
  var r = asc.sec.getBoundingClientRect();
  asc.visible = r.bottom > 0 && r.top < innerHeight;
  if(r.top < innerHeight*2) getModel(ASC_P.no, function(){});
}

function frame(now){
  if(asc.visible) ascentFrame(now);
  cardsFrame(); modalFrame();
  requestAnimationFrame(frame);
}

function wire(){
  $$("#filters button").forEach(function(b){
    b.addEventListener("click", function(){
      filter = b.dataset.f; $$("#filters button").forEach(function(x){ x.classList.toggle("on", x === b); }); renderCards();
    });
  });
  $("#sort").addEventListener("change", function(e){ sortKey = e.target.value; renderCards(); });
  $$("[data-close]").forEach(function(b){ b.addEventListener("click", closeModal); });
  $("#mPrev").addEventListener("click", function(){ stepModal(-1); });
  $("#mNext").addEventListener("click", function(){ stepModal(1); });
  $("#mRotL").addEventListener("click", function(){ rotateModal(-1); });
  $("#mRotR").addEventListener("click", function(){ rotateModal(1); });
  document.addEventListener("keydown", function(e){
    if(modalIdx < 0) return;
    if(e.key === "Escape") closeModal();
    if(e.key === "ArrowRight") stepModal(LANG === "ar" ? -1 : 1);
    if(e.key === "ArrowLeft") stepModal(LANG === "ar" ? 1 : -1);
  });
  window.addEventListener("scroll", onScroll, { passive:true });
  var rz = 0, lastW = innerWidth;
  window.addEventListener("resize", function(){
    if(innerWidth === lastW) return;                  // a phone's address bar sliding away
    lastW = innerWidth; clearTimeout(rz);
    rz = setTimeout(function(){ cardArt.forEach(function(c){ c.view = null; }); asc.view = null; modal.view = null; onScroll(); }, 200);
  });
}

B.onLang(function(lang){
  LANG = lang;
  renderCards(); showTotals();
  asc.label = ""; updateAscent();
  if(modalIdx >= 0) fillModal();
});
wire(); initReel(); onScroll();
requestAnimationFrame(frame);
})();
