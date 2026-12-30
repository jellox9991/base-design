/* ============================================================
   BASE · loads one project model (boq/models/<no>.js) and prepares it for drawing
   ============================================================ */
(function(){
"use strict";
var B = window.BASE, VERSION = document.documentElement.dataset.models || (/\?.*$/.exec(document.currentScript.src) || [""])[0], MODEL_DIR = "/boq/models/";
var MODELS = {}, WAIT = {};      // WAIT: who asked, until the file arrives
window.BOQ_MODEL = function(m){
  MODELS[m.no] = prepModel(m);
  (WAIT[m.no]||[]).forEach(function(f){ f(MODELS[m.no]); }); delete WAIT[m.no];
};
function getModel(no, cb){
  if(MODELS[no]){ cb(MODELS[no]); return; }
  if(WAIT[no]){ WAIT[no].push(cb); return; }
  WAIT[no] = [cb];
  var s = document.createElement("script"); s.src = MODEL_DIR + no + ".js" + VERSION; s.async = true;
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
B.getModel = getModel; B.hull2d = hull2d;
})();
