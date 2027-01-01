/* ============================================================
   BASE · the price calculation of the calculator page
   Holds no price: every rate and factor arrives in the published price file.
   Whole fils, whole hundredths of a square metre, whole basis points (10000 = 1.00).
   A missing rate is never guessed and never zero: that service is priced after review.
   The office checks every request again with its own copy of this calculation.
   ============================================================ */
(function(root, make){ if(typeof module === "object" && module.exports) module.exports = make(); else root.PRICING = make(); })(typeof self !== "undefined" ? self : this, function(){
"use strict";
var ONE = 10000, ONEN = 10000n;
var COUNTRIES = ["kw", "sa", "ae", "qa", "bh", "om", "other"];
var TYPES = ["villa", "villas", "building", "tower", "chalet", "commercial", "office", "warehouse", "industrial", "hotel", "hospital", "school", "interior", "existing", "other"];
var LODS = ["200", "300", "350", "400", "unsure"], COMPLEXITY = ["simple", "standard", "complex", "high"];
var FILES = ["dwg", "pdf", "rvt", "scan", "sketch", "cloud", "incomplete"], DELIVERY = ["flexible", "standard", "priority", "urgent"];
var KINDS = ["basement", "ground", "upper", "roof"], REPEAT = ["unique", "identical", "minor", "major", "different"];
var MEP_PARTS = ["hvac", "plumbing", "elec", "fire"], BIM = ["arch", "struct", "rebar"].concat(MEP_PARTS, "mep");
var BOQ = ["boq_structural", "boq_finishing", "boq_complete", "qty_concrete", "qty_rebar", "qty_block", "bbs", "cutting"];
var COORD = ["clash", "coord", "federated", "reports", "openings"], CONVERT = ["cad2revit", "pdf2revit"];
var MANUAL = ["quality", "shop", "asbuilt", "docs", "schedules", "ifc", "monthly", "dedicated", "multiproject", "partner"];
var SERVICES = BOQ.concat(BIM, "mech", "multi", COORD, CONVERT, MANUAL);
var ORDER = ["arch", "struct", "rebar", "mep"].concat(MEP_PARTS, "coordination", BOQ, CONVERT, MANUAL);
var VILLAS = ["villa", "villas"];
var FAMILY = { arch:"arch", struct:"structure", rebar:"structure", coordination:"arch" };
var MAX_ROWS = 60, MAX_AREA_C = 100000000, MAX_FLOORS = 200, MAX_COPIES = 200;
var has = function(list, x){ return list.indexOf(x) >= 0; }, get = function(o, k){ return o && Object.prototype.hasOwnProperty.call(o, k) && o[k] != null ? o[k] : null; };

function Invalid(errors){ var e = new Error(errors.map(function(x){ return x.join(":"); }).join(", ")); e.errors = errors; return e; }
function count(j, key, top, errors, def){ var v = j[key] === undefined ? def : j[key]; if(typeof v !== "number" || Math.floor(v) !== v || v < 0 || v > top){ errors.push([key, "range"]); return def; } return v; }
function pick(j, key, allowed, errors, def){ var v = j[key] === undefined ? def : j[key]; if(typeof v !== "string" || !has(allowed, v)){ errors.push([key, "unknown"]); return def; } return v; }
function areaC(v){ if(typeof v !== "number" && typeof v !== "string") return null; var m = /^([0-9]{1,7})(?:\.([0-9]{1,2})0*)?$/.exec(String(v)); return m ? +m[1] * 100 + +((m[2] || "") + "00").slice(0, 2) : null; }

function read(j){
  if(!j || typeof j !== "object" || Array.isArray(j)) throw Invalid([["input", "type"]]);
  var e = [], asked = j.services, files = j.files === undefined ? ["dwg"] : j.files;
  if(!Array.isArray(asked) || asked.length > SERVICES.length || asked.some(function(s){ return !has(SERVICES, s); })){ e.push(["services", "unknown"]); asked = []; }
  if(!Array.isArray(files) || files.length > FILES.length || files.some(function(f){ return !has(FILES, f); })){ e.push(["files", "unknown"]); files = []; }
  var out = { country:pick(j, "country", COUNTRIES, e, "kw"), type:pick(j, "type", TYPES, e, "villa"), mode:pick(j, "mode", ["quick", "detailed"], e, "quick"), lod:pick(j, "lod", LODS, e, "300"),
    complexity:pick(j, "complexity", COMPLEXITY, e, "standard"), delivery:pick(j, "delivery", DELIVERY, e, "standard"), same_inside:pick(j, "same_inside", ["yes", "unsure", "no"], e, "unsure"),
    services:SERVICES.filter(function(s){ return has(asked, s); }), files:FILES.filter(function(f){ return has(files, f); }), buildings:count(j, "buildings", MAX_COPIES, e, 1), copies:count(j, "copies", MAX_COPIES, e, 0), plot_c:null };
  if(out.buildings < 1) e.push(["buildings", "range"]);
  if(j.plot != null && j.plot !== ""){ out.plot_c = areaC(j.plot); if(out.plot_c === null || out.plot_c > MAX_AREA_C) e.push(["plot", "range"]); }
  if(out.mode === "quick"){
    var a = areaC(j.area || 0);
    out.area_c = a === null ? 0 : a; out.floors = count(j, "floors", MAX_FLOORS, e, 0); out.basements = count(j, "basements", 20, e, 0); out.same_floors = count(j, "same_floors", MAX_FLOORS, e, 0); out.levels = [];
    if(a === null || a > MAX_AREA_C) e.push(["area", "range"]);
    if(out.same_floors > Math.max(out.floors - 1, 0)) e.push(["same_floors", "range"]);
  } else {
    var rows = j.levels, sum = function(kinds, by){ return out.levels.reduce(function(n, x){ return n + (!kinds || has(kinds, x.kind) ? x.count * (by ? x[by] : 1) : 0); }, 0); };
    if(!Array.isArray(rows) || rows.length > MAX_ROWS){ e.push(["levels", "range"]); rows = []; }
    out.levels = rows.map(function(r, i){
      r = r && typeof r === "object" && !Array.isArray(r) ? r : {};
      var bad = [], c = areaC(r.area || 0), lv = { kind:pick(r, "kind", KINDS, bad, "upper"), area_c:c || 0, count:count(r, "count", MAX_FLOORS, bad, 1), repeat:pick(r, "repeat", REPEAT, bad, "unique") };
      if(c === null || c > MAX_AREA_C || lv.count < 1) bad.push(["area", "range"]);
      bad.forEach(function(b){ e.push(["levels." + i + "." + b[0], b[1]]); });
      return lv;
    });
    out.area_c = sum(null, "area_c"); out.floors = sum(["ground", "upper"]); out.basements = sum(["basement"]); out.same_floors = 0;
    if(out.area_c > MAX_AREA_C || out.floors > MAX_FLOORS) e.push(["levels", "range"]);
  }
  if(e.length) throw Invalid(e);
  return out;
}

var B = BigInt;
function halfUp(num, den){ return (2n * num + den) / (2n * den); }
function toStep(fils, step){ return halfUp(fils, step) * step; }
function atLeast(fils, low, step){ return big(toStep(fils, step), (low + step - 1n) / step * step); }       // the lowest price is rounded up
function big(a, b){ return a > b ? a : b; }

function effective(rules, q, family){            // [numerator, denominator] of the area the price is based on; the real area never changes
  function weight(kind){
    if(kind === "unique" || kind === "different") return ONE;
    if(kind === "identical" && family !== "arch") kind = { yes:"identical", unsure:"minor", no:"major" }[q.same_inside];
    return get(rules.repeat, kind);
  }
  var num, den = ONEN, w;
  if(q.mode === "quick"){
    num = B(q.area_c) * ONEN;
    if(q.same_floors >= 2){
      w = weight("identical"); if(w === null) return null;
      var n = B(q.floors + q.basements);
      num = B(q.area_c) * (n * ONEN - B(q.same_floors - 1) * B(ONE - w)); den = n * ONEN;
    }
  } else {
    var seen = false; num = 0n;
    for(var i = 0; i < q.levels.length; i++){
      var lv = q.levels[i];
      if(lv.repeat === "unique" || lv.repeat === "different") num += B(lv.area_c) * B(lv.count) * ONEN;
      else {
        w = weight(lv.repeat); if(w === null) return null;
        var first = lv.repeat !== "identical" && seen ? 0 : 1;
        num += B(lv.area_c) * (B(first) * ONEN + B(lv.count - first) * B(w));
      }
      seen = seen || lv.kind === "upper";
    }
  }
  if(q.copies){ w = get(rules.repeat, "building"); if(w === null) return null; num *= ONEN + B(q.copies) * B(w); den *= ONEN; }
  return [num, den];
}

function expand(asked){                          // what is charged, and what is already inside something else
  var s = {}, inside = {};
  asked.forEach(function(x){ s[x] = 1; });
  function any(list){ return list.some(function(x){ return s[x]; }); }
  function drop(list){ list.forEach(function(x){ delete s[x]; }); }
  function add(list){ list.forEach(function(x){ s[x] = 1; }); }
  function swallow(whole, parts){ parts.forEach(function(p){ if(s[p] && p !== whole){ delete s[p]; inside[p] = whole; } }); }
  if(s.multi){ drop(["multi"]); add(["arch", "struct", "mep", "coordination"]); inside.multi = "arch"; }
  if(s.mep) swallow("mep", ["mech"].concat(MEP_PARTS));
  if(s.mech){ drop(["mech"]); add(["hvac", "fire"]); }
  if(MEP_PARTS.every(function(p){ return s[p]; })){ drop(MEP_PARTS); add(["mep"]); }
  if(any(COORD)){ drop(COORD); add(["coordination"]); }
  if(s.boq_structural && s.boq_finishing){ drop(["boq_structural", "boq_finishing"]); add(["boq_complete"]); }
  if(s.boq_complete) swallow("boq_complete", ["boq_structural", "boq_finishing"]);
  ["boq_complete", "boq_structural"].forEach(function(w){ if(s[w]) swallow(w, ["qty_concrete", "qty_rebar", "qty_block"]); });
  if(any(BIM)) swallow("modelling", CONVERT);
  return [ORDER.filter(function(x){ return s[x]; }), inside];
}

function bestFile(table, q){
  if(has(q.files, "incomplete")) return null;
  var known = q.files.map(function(f){ return get(table, f); }).filter(function(v){ return v !== null; });
  return known.length ? Math.min.apply(null, known) : null;
}

function boqLine(boq, sid, q, eff){              // { num, den, low } or the reason it needs a person
  if(!has(boq.countries, q.country)) return "country";
  var total, den, low, i;
  if(has(boq.fixed_types, q.type)){
    var fixed = get(get(boq.fixed, sid), q.basements ? "basement" : "plain");
    if(fixed === null) return "not_published";
    var std = boq.standard, extra = get(boq.extra, sid) || {}, over = [[q.floors - std.floors, get(extra, "floor"), "floors"], [q.basements - std.basements, get(extra, "basement"), "basements"]];
    total = B(fixed) * ONEN * 100n;
    if(q.area_c > boq.review_area_c) return "large";
    for(i = 0; i < 2; i++) if(over[i][0] > 0){ if(over[i][1] === null) return over[i][2]; total += B(over[i][0]) * B(over[i][1]) * ONEN * 100n; }
    if(q.area_c > std.area_c){ if(get(extra, "m2") === null) return "large"; total += B(q.area_c - std.area_c) * B(extra.m2) * ONEN; }
    den = ONEN * 100n;
    var more = q.type === "villas" ? q.buildings - 1 : 0;
    if(q.copies + more){ if(get(boq, "villa_copy") === null) return "copies"; total *= ONEN + B(q.copies) * B(boq.villa_copy) + B(more) * ONEN; den *= ONEN; }
    low = 0n;
  } else if(get(boq.area_types, q.type)){
    var rate = get(boq.area_types[q.type], sid);
    if(!rate || get(rate, "rate") === null) return "type";
    if(!eff) return "repetition";
    total = eff[0] * B(rate.rate); den = eff[1] * 100n; low = B(rate.min);
  } else return "type";
  var factors = [[get(boq.complexity, q.complexity), "complexity"], [bestFile(boq.files, q), "files"], [get(boq.delivery, q.delivery), "delivery"]];
  for(i = 0; i < 3; i++){ if(factors[i][0] === null) return factors[i][1]; total *= B(factors[i][0]); den *= ONEN; }
  return { num:total, den:den, low:low };
}

function villaPrices(rules, q){                  // the villa price list of a version over the general one, for villas in Kuwait; an empty place means the general price
  var v = rules.villa;
  if(!v || q.country !== "kw" || !has(VILLAS, q.type)) return rules;
  var out = Object.assign({}, rules, { basement:v.basement }), off = { on:false, bp:0 };
  ["services", "lod", "complexity", "delivery"].forEach(function(k){
    out[k] = Object.assign({}, rules[k]);
    Object.keys(v[k]).forEach(function(x){
      var n = v[k][x];
      if(k === "services"){ if(n.rate !== null) out[k][x] = Object.assign({}, rules[k][x] || {}, n); }
      else if(n !== null) out[k][x] = n;
    });
  });
  out.bundles = { two:off, three:{ on:true, bp:v.three }, five:{ on:true, bp:v.five }, complete:off, cap:Math.max(v.three, v.five), each:true };
  return out;
}
function calculate(rules, j){
  var q = read(j), general = rules; rules = villaPrices(rules, q);
  var step = B(rules.round_fils), x2 = expand(q.services), codes = x2[0], inside = x2[1], archEff = effective(rules, q, "arch"), copies = 1 + q.copies;
  var out = { version:rules.version, input:q, lines:[], review:[], included:inside, notes:[], actual_c:q.area_c * copies, effective_c:archEff ? Number(halfUp(archEff[0], archEff[1])) : null, subtotal:0, discount:0, discount_bp:0, total:null, lod:null, delivery:"review" };
  var missing = [["services", !codes.length], ["area", !q.area_c], ["floors", !(q.floors + q.basements)], ["files", !q.files.length]].filter(function(m){ return m[1]; }).map(function(m){ return m[0]; });
  if(missing.length){ out.status = "incomplete"; out.missing = missing; return out; }
  function review(id, why){ out.review.push({ id:id, why:why }); }
  var stop = [["complexity", get(rules.complexity, q.complexity) === null], ["type", has(rules.review_types, q.type)], ["large", q.area_c * copies > rules.limits.area_c], ["buildings", q.buildings > 1 && q.type !== "villas"]].filter(function(m){ return m[1]; }).map(function(m){ return m[0]; });
  var lod = q.lod === "unsure" ? rules.lod_suggested : q.lod, priced = {}, anyBim = codes.some(function(c){ return has(BIM, c) || c === "coordination"; });
  if(anyBim){ out.lod = lod; if(q.lod === "unsure") out.notes.push("lod_suggested"); }
  var disciplines = {}; codes.forEach(function(c){ if(has(BIM, c)) disciplines[has(MEP_PARTS, c) ? "mep" : c] = 1; });
  codes.forEach(function(c){
    if(has(MANUAL, c) || has(CONVERT, c)) return review(c, "ask");
    if(stop.length) return review(c, stop[0]);
    var eff = effective(rules, q, has(BOQ, c) ? "structure" : FAMILY[c] || "mep"), fils;
    if(has(BOQ, c)){
      var got = boqLine(rules.boq, c, q, eff);
      if(typeof got === "string") return review(c, got);
      fils = atLeast(halfUp(got.num, got.den), got.low, step);
      if(fils <= 0n) return review(c, "not_published");
      priced[c] = { id:c, fils:fils, full:fils, low:fils, bim:false }; return;
    }
    var svc = get(rules.services, c) || {};
    if(!svc.on || get(svc, "rate") === null || get(svc, "min") === null) return review(c, "not_published");
    if(!eff) return review(c, "repetition");
    if(c === "coordination" && Object.keys(disciplines).length < 2) return review(c, "one_discipline");
    var use = rules !== general && rules.villa.services[c].rate === null ? general : rules;      // not in the villa list: the general price with its own factors
    var factors = [[get(use.country, q.country), "country"], [get(use.complexity, q.complexity), "complexity"], [bestFile(use.files, q), "files"], [get(use.delivery, q.delivery), "delivery"]];
    if(q.basements && use.basement) factors.push([use.basement, "basements"]);
    if(svc.lod) factors.push([has(svc.lod_review || [], lod) ? null : get(use.lod, lod), "lod"]);
    var stopAt = factors.filter(function(f){ return f[0] === null; })[0];
    if(stopAt) return review(c, stopAt[1]);
    var num = eff[0] * B(svc.rate), den = eff[1] * 100n, low = B(svc.min);
    factors.forEach(function(f){ num *= B(f[0]); den *= ONEN; });
    fils = halfUp(num, den);
    priced[c] = { id:c, fils:atLeast(fils, low, step), full:fils, low:low, bim:true, minimum:fils < low, effective_c:Number(halfUp(eff[0], eff[1])) };
  });
  var parts = MEP_PARTS.filter(function(c){ return priced[c]; }), whole = get(rules.services, "mep") || {};
  if(parts.length >= 2 && whole.on && get(whole, "rate") !== null && get(whole, "min") !== null){
    var w = calculate(general, Object.assign({}, j, { services:["mep"] }));
    if(w.total && parts.reduce(function(n, c){ return n + priced[c].fils; }, 0n) > B(w.total)){
      parts.forEach(function(c){ delete priced[c]; inside[c] = "mep"; });
      var e2 = effective(rules, q, "mep");
      priced.mep = { id:"mep", fils:B(w.total), full:B(w.lines[0].raw), low:B(whole.min), bim:true, minimum:w.lines[0].minimum, effective_c:Number(halfUp(e2[0], e2[1])) };
      out.notes.push("mep_better");
    }
  }
  var lines = ORDER.filter(function(c){ return priced[c]; }).map(function(c){ return priced[c]; });
  var eligible = lines.filter(function(x){ return x.bim && (get(rules.services, x.id) || {}).discount; }), kinds = {}, b = rules.bundles, bp = 0;
  eligible.forEach(function(x){ kinds[has(MEP_PARTS, x.id) ? "mep" : x.id] = 1; });
  var n = Object.keys(kinds).length;
  if(b.each && eligible.length > 1) n = eligible.reduce(function(s, x){ return s + (x.id === "mep" ? MEP_PARTS.length : 1); }, 0);
  if(priced.arch && priced.struct && priced.mep && priced.coordination && b.complete.on) bp = b.complete.bp;
  else if(n >= 5 && b.five) bp = b.five.bp;
  else if(n >= 3 && b.three.on) bp = b.three.bp;
  else if(n >= 2 && b.two.on) bp = b.two.bp;
  bp = Math.min(bp, b.cap);
  var off = eligible.reduce(function(s, x){ var d = x.fils * B(bp) / ONEN, room = big(x.fils - x.low, 0n); return s + (d < room ? d : room); }, 0n) / step * step;
  var sub = lines.reduce(function(s, x){ return s + x.fils; }, 0n), total = sub - off;
  out.discount_bp = off ? bp : 0; out.subtotal = Number(sub); out.discount = Number(off);
  if(lines.some(function(x){ return x.minimum; })) out.notes.push("minimum");
  if(anyBim && q.mode === "quick" && q.same_floors >= 2) out.notes.push("equal_floors");
  if(anyBim && (q.same_floors >= 2 || q.copies || q.levels.some(function(lv){ return lv.repeat !== "unique" && lv.repeat !== "different"; }))) out.notes.push("repetition");
  if(total > B(rules.limits.total)){
    out.review = lines.map(function(x){ return { id:x.id, why:"large" }; }).concat(out.review);
    lines = []; total = 0n; out.subtotal = out.discount = out.discount_bp = 0;
  }
  out.lines = lines.map(function(x){ return { id:x.id, fils:Number(x.fils), raw:Number(x.full), minimum:!!x.minimum, effective_c:x.effective_c === undefined ? null : x.effective_c }; });
  if(lines.length === 1 && !out.review.length && lines[0].id === "boq_structural" && q.type === "villa" && q.delivery === "standard" && !q.copies && rules.delivery_text.structural_villa) out.delivery = "structural_villa";
  if(lines.length && total > 0n){ out.total = Number(total); out.status = out.review.length ? "partial" : "estimate"; } else out.status = "review";
  return out;
}
return { calculate:calculate, read:read, areaC:areaC, SERVICES:SERVICES, MEP_PARTS:MEP_PARTS, BIM:BIM, BOQ:BOQ, COORD:COORD };
});
