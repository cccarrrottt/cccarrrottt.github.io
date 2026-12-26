/* Orthogonal routing: picks a port side on each box from how the boxes sit
   (stacked: top-bottom; beside: side-side) and joins them with axis-aligned
   segments. */
const SIDES = ['top','right','bottom','left'];
const OPPOSITE_SIDE = {top:'bottom', bottom:'top', left:'right', right:'left'};
// Unit vector pointing straight out of a node through that side.
const SIDE_NORMAL = {
  top:   {x:0,  y:-1},
  bottom:{x:0,  y: 1},
  left:  {x:-1, y: 0},
  right: {x: 1, y: 0}
};
function sideIsVertical(side){ return side==='top' || side==='bottom'; }

// Sides for a connector without sides set by hand: whichever axis the boxes are
// separated along (gaps are negative when they overlap).
function autoSides(a,b){
  const ax0=a.x, ax1=a.x+a.w, ay0=a.y, ay1=a.y+a.h;
  const bx0=b.x, bx1=b.x+b.w, by0=b.y, by1=b.y+b.h;
  const gapX = Math.max(bx0-ax1, ax0-bx1);   // >0 only when separated horizontally
  const gapY = Math.max(by0-ay1, ay0-by1);   // >0 only when separated vertically

  const acx = a.x + a.w/2, acy = a.y + a.h/2, bcx = b.x + b.w/2, bcy = b.y + b.h/2;
  // Facing sides when the gap can hold a connector: MIN_SIDE_GAP in line; out
  // of line a step needs Z_GAP (run-out plus a head's stretch), otherwise an L
  // where possible.
  if(gapX > gapY && gapX >= MIN_SIDE_GAP && (Math.abs(acy - bcy) <= 2 || gapX >= Z_GAP)){
    return bx0 >= ax1 ? {from:'right', to:'left'} : {from:'left', to:'right'};
  }
  if(gapY >= MIN_SIDE_GAP && (Math.abs(acx - bcx) <= 2 || gapY >= Z_GAP)){
    return bcy >= acy ? {from:'bottom', to:'top'} : {from:'top', to:'bottom'};
  }
  /* An L: out of the source, into the target's facing side across the other
     axis, with a run-out before the turn and a head's stretch after. The axis
     the boxes are mostly apart on is tried first. */
  const lead = STUB + EDGE_CORNER_R;
  const outSideways = ()=>{
    const from = bcx >= ax1 + lead ? 'right' : bcx <= ax0 - lead ? 'left' : null;
    const to = by0 - acy >= ARROW_LEG ? 'top' : acy - by1 >= ARROW_LEG ? 'bottom' : null;
    return from && to ? {from, to} : null;
  };
  const outUpright = ()=>{
    const from = bcy >= ay1 + lead ? 'bottom' : bcy <= ay0 - lead ? 'top' : null;
    const to = bx0 - acx >= ARROW_LEG ? 'left' : acx - bx1 >= ARROW_LEG ? 'right' : null;
    return from && to ? {from, to} : null;
  };
  if(Math.max(gapX, gapY) >= MIN_SIDE_GAP){
    const ell = gapY >= gapX ? (outSideways() || outUpright()) : (outUpright() || outSideways());
    if(ell) return ell;
    /* No room for an L: keep the step if it holds the head's stretch and the
       least run-out (orthPointsAvoiding); shallower, go round. */
  }
  if(Math.max(gapX, gapY) >= STUB_MIN + ARROW_LEG){
    if(gapX > gapY) return bx0 >= ax1 ? {from:'right', to:'left'} : {from:'left', to:'right'};
    return bcy >= acy ? {from:'bottom', to:'top'} : {from:'top', to:'bottom'};
  }

  // Neither gap holds a connector: wrap round the outside along the uncrowded
  // axis, arriving on the same side it left; the direction with the most level
  // edges wins.
  const overlapX = Math.min(ax1,bx1) - Math.max(ax0,bx0);
  const overlapY = Math.min(ay1,by1) - Math.max(ay0,by0);
  const wrapVertically = overlapY > overlapX;
  if(wrapVertically){
    return Math.abs(ay1-by1) <= Math.abs(ay0-by0)
      ? {from:'bottom', to:'bottom'}
      : {from:'top', to:'top'};
  }
  return Math.abs(ax0-bx0) <= Math.abs(ax1-bx1)
    ? {from:'left', to:'left'}
    : {from:'right', to:'right'};
}

// Port i of count on a side sits at (i+1)/(count+1) of its length. The border
// strip for one side of one ring: `show` lights up, `hit` catches the pointer,
// narrow enough that each ring owns its own space; drawn inside out.
const BAND_W = 2.6, BAND_HIT_DEFAULT = 5;
function sideBandRect(n, h, side, inset, hitW){
  const x = n.x + inset, y = n.y + inset;
  const w = n.w - inset*2, hh = h - inset*2;
  const BAND_HIT = (typeof hitW === 'number' && hitW > 0) ? hitW : BAND_HIT_DEFAULT;
  switch(side){
    case 'top': {
      /* Language chips sit on the top edge, drawn after the handles, so the
         edge keeps its whole length. */
      return {show:{x, y:y-BAND_W/2, width:w, height:BAND_W},
              hit: {x, y:y-BAND_HIT/2, width:w, height:BAND_HIT}};
    }
    case 'bottom': return {show:{x, y:y+hh-BAND_W/2, width:w, height:BAND_W},
                           hit: {x, y:y+hh-BAND_HIT/2, width:w, height:BAND_HIT}};
    case 'left':   return {show:{x:x-BAND_W/2, y, width:BAND_W, height:hh},
                           hit: {x:x-BAND_HIT/2, y, width:BAND_HIT, height:hh}};
    default:       return {show:{x:x+w-BAND_W/2, y, width:BAND_W, height:hh},
                           hit: {x:x+w-BAND_HIT/2, y, width:BAND_HIT, height:hh}};
  }
}

// `ring` insets the port to sit on that border ring rather than the outer
// one, so a connector meets the ring it was drawn from.
/* Where a rippled border is at one exact point, from the same arithmetic the
   drawing uses (pocketOutline). */
/* `out`: how far this outline stands outside the box (a ring's step, a double
   rail); waves come from the entry's own sides, so all rings ripple together. */
/* Kept per box: asked by every port on every frame of a carry, always the same. */
var pocketOutlines = new Map();
function pocketOutline(x, y, w, h, out){
  const key = x + ',' + y + ',' + w + ',' + h + ',' + (out || 0);
  if(pocketOutlines.has(key)) return pocketOutlines.get(key);
  if(pocketOutlines.size > 400) pocketOutlines = new Map();
  const o = pocketOutlineFresh(x, y, w, h, out);
  pocketOutlines.set(key, o);
  return o;
}
function pocketOutlineFresh(x, y, w, h, out){
  const r = Math.max(0, Math.min(POCKET_CORNER_R, w/2 - 1, h/2 - 1));
  const corners = [{x:x + r, y}, {x:x + w - r, y}, {x:x + w, y:y + r},
                   {x:x + w, y:y + h - r}, {x:x + w - r, y:y + h},
                   {x:x + r, y:y + h}, {x, y:y + h - r}, {x, y:y + r},
                   {x:x + r, y}];          // closed: back to where it began
  const samples = sampleRounded(corners, r, POCKET_WAVELEN / WAVE_STEP_DIV);
  const total = samples.length ? samples[samples.length-1].s : 0;
  if(total < POCKET_WAVELEN * 3) return null;
  /* The ripple is laid from the middle of each side: an even number of
     half-waves fitted to the entry's side, the same for every ring, easing to
     nothing at each corner so corners are clean turns. */
  const grow = out || 0;
  const bw = w - grow*2, bh = h - grow*2;
  const r0 = Math.max(0, Math.min(POCKET_CORNER_R, bw/2 - 1, bh/2 - 1));
  const sideWave = (L0, L)=>{
    if(!(L0 > 0) || !(L > 0)) return null;
    const halves = Math.max(2, 2 * Math.round(L0 / POCKET_WAVELEN));
    return {L0, L, hw: L0 / halves};
  };
  const across = sideWave(bw - r0*2, w - r*2), down = sideWave(bh - r0*2, h - r*2);
  const rise = (wave, u)=>{
    if(!wave) return 0;
    const t = Math.max(0, Math.min(1, (wave.L/2 - Math.abs(u)) / wave.hw));
    return POCKET_AMP * Math.sin(Math.PI * (u + wave.L0/2) / wave.hw) * t*t*(3 - 2*t);
  };
  const cx = x + w/2, cy = y + h/2, eps = 1e-6;
  /* How far out the border stands, read off the drawn points. */
  const drawn = samples.map(p=>{
    const q = {x: p.x, y: p.y, s: p.s, bx: p.x, by: p.y};
    const inX = p.x >= x + r - eps && p.x <= x + w - r + eps;
    const inY = p.y >= y + r - eps && p.y <= y + h - r + eps;
    if(Math.abs(p.y - y) < eps && inX) q.y = p.y - rise(across, p.x - cx);
    else if(Math.abs(p.y - (y + h)) < eps && inX) q.y = p.y + rise(across, p.x - cx);
    else if(Math.abs(p.x - x) < eps && inY) q.x = p.x - rise(down, p.y - cy);
    else if(Math.abs(p.x - (x + w)) < eps && inY) q.x = p.x + rise(down, p.y - cy);
    return q;
  });
  /* …looked up by the coordinate along the side, which cannot drift the way a
     distance along the outline does. */
  const bySide = {top:[], right:[], bottom:[], left:[]};
  /* Outward is the side's normal, not the direction from the box's centre. */
  drawn.forEach(q=>{
    const onTop = Math.abs(q.by - y) < 0.01, onBottom = Math.abs(q.by - (y + h)) < 0.01;
    const onLeft = Math.abs(q.bx - x) < 0.01, onRight = Math.abs(q.bx - (x + w)) < 0.01;
    if(onTop) bySide.top.push({u: q.bx, off: q.by - q.y});
    if(onBottom) bySide.bottom.push({u: q.bx, off: q.y - q.by});
    if(onLeft) bySide.left.push({u: q.by, off: q.bx - q.x});
    if(onRight) bySide.right.push({u: q.by, off: q.x - q.bx});
  });
  SIDES.forEach(side=> bySide[side].sort((a, b)=> a.u - b.u));
  const offAt = (side, u)=>{
    const list = bySide[side] || [];
    if(!list.length) return 0;
    if(u <= list[0].u) return list[0].off;
    if(u >= list[list.length-1].u) return list[list.length-1].off;
    let lo = 0, hi = list.length - 1;
    while(hi - lo > 1){ const mid = (lo + hi) >> 1; if(list[mid].u <= u) lo = mid; else hi = mid; }
    const a = list[lo], b = list[hi];
    const t = (b.u - a.u) > 1e-9 ? (u - a.u) / (b.u - a.u) : 0;
    return a.off + (b.off - a.off) * t;
  };
  return {samples, drawn, total, r, box: {x, y, w, h}, amp: POCKET_AMP,
          offsetAt: (side, px, py)=> offAt(side, sideIsVertical(side) ? px : py)};
}
function pocketOutlineOfRing(n, ring){
  const step = ringStepFor(n);
  const grow = (ring || 0) * step;
  return pocketOutline(n.x - grow, n.y - grow, n.w + grow*2, n.h + grow*2, grow);
}
/* Where an entry's border is, for every archetype and border style, in one
   table: ports, line ends, arrowheads and run-outs all read it. A new style
   adds a profile. `offsetAt(side, px, py)` is how far out of the box the border
   stands (negative inside); `kind` says whether the port moves with it
   (structural) or stays and the line's end follows (ripple). */
function borderProfileOf(n, ring){
  if(!n) return null;
  /* A figure's outline is somewhere else entirely, and the port goes there
     (see figureProfile): a decision is met at its points. */
  const fig = nodeFigure(n);
  if(fig && !(n.card && n.cardBodyRun)){
    const grow = (ring || 0) * ringStepFor(n);
    return figureProfile(fig, {x: n.x - grow, y: n.y - grow, w: n.w + grow*2, h: n.h + grow*2});
  }
  /* A card cut to its picture is met at its words: the top of the bands under
     the picture (cardBodyRun, from renderNodes). */
  if(n.card && n.cardBodyRun){
    const grow = (ring || 0) * ringStepFor(n);
    return figureProfile({runs: [n.cardBodyRun]}, {x: n.x - grow, y: n.y - grow, w: n.w + grow*2, h: n.h + grow*2});
  }
  if(isWavyBorder(n)){
    const o = pocketOutlineOfRing(n, ring || 0);
    if(!o) return null;
    return {kind:'ripple', amp: o.amp, structural: false,
            offsetAt: (side, px, py)=> o.offsetAt(side, px, py)};
  }
  if(isRoundShape(n)){
    /* A portrait or link is a circle inside the router's square: touching at
       the middle of each side, inside it elsewhere. */
    const step = ringStepFor(n);
    const rr = n.w/2 + (ring || 0) * step;
    const cx = n.x + n.w/2, cy = n.y + n.h/2;
    /* A rippled portrait's rim is the circle swung by the ripple at that angle. */
    const wavy = isWavyPortrait(n);
    return {kind:'circle', amp: 0, structural: true,
            offsetAt: (side, px, py)=>{
              const d = sideIsVertical(side) ? (px - cx) : (py - cy);
              let r = rr;
              if(wavy){
                const k0 = Math.sqrt(Math.max(0, rr*rr - d*d));
                const nrm = SIDE_NORMAL[side] || {x:0, y:0};
                const ox = sideIsVertical(side) ? d : nrm.x * k0;
                const oy = sideIsVertical(side) ? nrm.y * k0 : d;
                r = rippledRadius(rr, Math.atan2(oy, ox), rippleCount(n.w/2));
              }
              const k = r*r - d*d;
              return (k > 0 ? Math.sqrt(k) : 0) - rr;
            }};
  }
  return null;
}
function portOnSide(n, side, i, count, ring){
  const t = (i+1)/(count+1);
  // Carried on the port so a ring cap knows how far it has to reach back
  // across the rings — which is not the same distance on every archetype.
  const step = ringStepFor(n);
  // Carried on the port so a ring cap knows whether the border it meets
  // ripples, and by how much.
  const wavy = isWavyBorder(n);
  const inset = -(ring || 0) * step;
  const x = n.x + inset, y = n.y + inset;
  const w = n.w - inset*2, h = n.h - inset*2;
  /* A card is one box: ports spread over each whole side. */
  /* …but a cut card has no frame beside its picture, so its upright sides
     belong to the body. */
  // Upright only: a turned card's words are met through its profile.
  const bodyTop = n.card && n.cardBodyRun && !quarterTurnOf(n) ? n.y + n.cardBodyRun[0].y * n.h + inset : y;
  const sideY = bodyTop + (y + h - bodyTop) * t;
  /* A lever is met at its block, the part with words. */
  if(n.lever && !ring && !n.rot){
    const b = leverBaseOf(n);
    const p = {top: {x: b.x + b.w * t, y: b.y}, bottom: {x: b.x + b.w * t, y: b.y + b.h},
               left: {x: b.x, y: b.y + b.h * t}, right: {x: b.x + b.w, y: b.y + b.h * t}}[side] || {x: b.x + b.w, y: b.y + b.h * t};
    const sunk = side === 'top' ? p.y - n.y : side === 'bottom' ? n.y + n.h - p.y
               : side === 'left' ? p.x - n.x : n.x + n.w - p.x;
    return {x: p.x, y: p.y, side, ring: 0, step, wavy: false, rings: ringCountOf(n), drop: 0, sunk: Math.max(0, sunk),
            band: 0, owner: n.id, span: sideIsVertical(side) ? b.w : b.h, slot: i, slots: count};
  }
  /* Carried on the port so a cap and a run-out both know how much of the
     entry's own border still stands OUTSIDE this ring. */
  const rings = ringCountOf(n);
  const at = {
    top:    {x:x + w*t, y},
    bottom: {x:x + w*t, y:y + h},
    left:   {x,         y:sideY},
    right:  {x:x + w,   y:sideY}
  }[side] || {x:x + w, y:sideY};
  /* Where the border is at that point (borderProfileOf). A structural profile
     moves the port; a ripple leaves it and tells the line's end and head how
     far to go (sinkEnds). */
  const prof = borderProfileOf(n, ring || 0);
  const nrm = SIDE_NORMAL[side] || {x:0, y:0};
  let drop = 0, sunk = 0;
  if(prof && prof.structural){
    const move = prof.offsetAt(side, at.x, at.y);
    at.x += nrm.x * move; at.y += nrm.y * move;
    /* How far the port stands inside the router's box; stubLength adds it to
       the run-out. */
    sunk = Math.max(0, -move);
  } else if(prof){
    drop = prof.offsetAt(side, at.x, at.y);
  }
  /* `span`: the length shared along this side, `slots`: how many share it,
     `slot`: which one. */
  return {x:at.x, y:at.y, side, ring:ring||0, step, wavy, rings, drop, sunk,
          // How far the border can swing either side of the box — what a
          // line with no head has to get under to be sure of touching.
          band: prof ? (prof.amp || 0) : 0,
          owner: n.id, span: sideIsVertical(side) ? w : y + h - bodyTop,
          slot: i, slots: count};
}
/* Ports never move along their side; bending happens along the line. */
/* `cut(i)`, when given, is written into each leg before it ends: how a hop over
   a crossing (seatHops) is spliced in with corners unchanged. */
function roundedPath(pts, r, cut){
  if(r >= CURVE_CORNER_R) return polylinePath(curveThrough(pts, CURVE_STEP));
  if(pts.length<=2) return `M${pts[0].x},${pts[0].y}${cut ? cut(1) : ''} L${pts[1].x},${pts[1].y}`;
  const segLen=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
  let d = `M${pts[0].x},${pts[0].y}`;
  for(let i=1;i<pts.length-1;i++){
    if(cut) d += cut(i);
    const prev=pts[i-1], cur=pts[i], next=pts[i+1];
    const l1=segLen(prev,cur), l2=segLen(cur,next);
    /* Two corners sharing a leg get half of it each; a leg ending at a port
       gives its corner all of it, so bends look the same on short and long
       run-outs. */
    const cap1 = (i === 1) ? l1 : l1/2;
    const cap2 = (i === pts.length-2) ? l2 : l2/2;
    const rr=Math.max(0, Math.min(r, cap1, cap2));
    const ax = l1 ? (prev.x-cur.x)/l1 : 0, ay = l1 ? (prev.y-cur.y)/l1 : 0;
    const bx = l2 ? (next.x-cur.x)/l2 : 0, by = l2 ? (next.y-cur.y)/l2 : 0;
    /* Collinear points pass straight through. */
    if(Math.abs(ax + bx) < 1e-6 && Math.abs(ay + by) < 1e-6) continue;
    /* …as do zero-length legs. */
    if(l1 < 0.01 || l2 < 0.01) continue;
    /* A square corner is just the corner (edgeCornerR). */
    if(rr <= 0){ d += ` L${cur.x},${cur.y}`; continue; }
    d += ` L${cur.x+ax*rr},${cur.y+ay*rr} Q${cur.x},${cur.y} ${cur.x+bx*rr},${cur.y+by*rr}`;
  }
  const last = pts[pts.length-1];
  if(cut) d += cut(pts.length-1);
  d += ` L${last.x},${last.y}`;
  return d;
}
// Corner radius for connector elbows: small enough that the shortest run-out
// still holds the full arc.
const EDGE_CORNER_R = 6;
/* …unless square corners are asked for. A sinusoid ignores it (see
   hasSquareCorners). */
/* A curve is the orthogonal route drawn as one stroke: the route is the control
   polygon of a clamped cubic B-spline, so the line leaves and enters square and
   bows toward the corners. Arrowheads set from the route sit where the line
   meets them. */
const CURVE_CORNER_R = 1e6;
const CURVE_STEP = 2;
/* The B-spline over `raw`, sampled about `step` apart. Collinear points are
   dropped first. */
/* `ends` says which ends carry a head ({start, end}): only those are laid
   straight (see straightenTail). */
function curveThrough(raw, step, ends){
  const M = mergeCollinear(raw);
  if(M.length < 3) return M.map(q=> ({x:q.x, y:q.y}));
  let c = M.length === 3 ? filletOver(M, step) : bsplineOver(easeCurveEnds(M), step);
  if(ends && ends.end) c = straightenTail(c);
  if(ends && ends.start) c = straightenTail(c.reverse()).reverse();
  return c;
}
/* The stretch under a curve's arrowhead is made straight on the head's axis,
   only where there is a head. */
function straightenTail(c){
  if(c.length < 4) return c;
  let total = 0;
  for(let i = 1; i < c.length; i++) total += Math.hypot(c[i].x - c[i-1].x, c[i].y - c[i-1].y);
  /* Held straight a little past the head's base, joined to the spline a few
     heads back. */
  const hold = Math.min(ARROW_TRIM + 4, total / 4), ease = Math.min(ARROW_LEN * 3, total / 3);
  const tip = c[c.length - 1];
  const cut = cutAlong(c, 0, hold);
  const base = cut[cut.length - 1];
  const L = Math.hypot(tip.x - base.x, tip.y - base.y);
  if(!(L > 0.01)) return c;
  const ux = (tip.x - base.x) / L, uy = (tip.y - base.y) / L;
  // Where the spline is left: the point `hold + ease` back from the tip.
  let s = 0, j = c.length - 1;
  while(j > 1 && s < hold + ease){ s += Math.hypot(c[j].x - c[j-1].x, c[j].y - c[j-1].y); j--; }
  const J = c[j], pj = c[Math.max(0, j - 1)], nj = c[j + 1];
  const tl = Math.hypot(nj.x - pj.x, nj.y - pj.y);
  if(!(tl > 0)) return c;
  const tx = (nj.x - pj.x) / tl, ty = (nj.y - pj.y) / tl;
  const span = Math.hypot(base.x - J.x, base.y - J.y);
  const m = span / 3;
  const c1 = {x: J.x + tx * m, y: J.y + ty * m}, c2 = {x: base.x - ux * m, y: base.y - uy * m};
  const out = c.slice(0, j + 1);
  const steps = Math.max(2, Math.ceil(span / CURVE_STEP));
  for(let i = 1; i <= steps; i++){
    const t = i / steps, r = 1 - t;
    out.push({x: r*r*r*J.x + 3*r*r*t*c1.x + 3*r*t*t*c2.x + t*t*t*base.x,
              y: r*r*r*J.y + 3*r*r*t*c1.y + 3*r*t*t*c2.y + t*t*t*base.y});
  }
  const runs = Math.max(1, Math.ceil(L / CURVE_STEP));
  for(let i = 1; i <= runs; i++){
    const t = i / runs;
    out.push({x: base.x + (tip.x - base.x) * t, y: base.y + (tip.y - base.y) * t});
  }
  return out;
}
/* First and last control legs are lengthened toward the next leg, so a curve
   swings out of its entry instead of hooking (curvature goes as next leg over
   first leg squared). The line still leaves the port square. */
const CURVE_LEAD = 0.3, CURVE_LEAD_MAX = 120;
function easeCurveEnds(M){
  const P = M.map(q=> ({x:q.x, y:q.y}));
  const n = P.length - 1;
  const want = (a, b, c)=> Math.min(CURVE_LEAD_MAX, CURVE_LEAD * Math.hypot(c.x - b.x, c.y - b.y));
  const lead = [want(M[0], M[1], M[2]), want(M[n], M[n-1], M[n-2])];
  [[0, 1], [n, n-1]].forEach(([e, k], i)=>{
    const L = Math.hypot(M[k].x - M[e].x, M[k].y - M[e].y);
    if(!(L > 0) || L >= lead[i]) return;
    P[k] = {x: M[e].x + (M[k].x - M[e].x) / L * lead[i], y: M[e].y + (M[k].y - M[e].y) / L * lead[i]};
  });
  return P;
}
/* A one-corner route is drawn as a fillet as wide as the shorter leg allows;
   equal legs make a quarter circle. */
function filletOver(P, step){
  const [a, b, c] = P;
  const L1 = Math.hypot(b.x - a.x, b.y - a.y), L2 = Math.hypot(c.x - b.x, c.y - b.y);
  if(!(L1 > 0) || !(L2 > 0)) return P.map(q=> ({x:q.x, y:q.y}));
  const u1 = {x: (b.x - a.x) / L1, y: (b.y - a.y) / L1}, u2 = {x: (c.x - b.x) / L2, y: (c.y - b.y) / L2};
  const r = Math.min(L1, L2);
  const s = {x: b.x - u1.x * r, y: b.y - u1.y * r}, e = {x: b.x + u2.x * r, y: b.y + u2.y * r};
  // A cubic's best stand-in for a circle's arc, for an angle of any size.
  const cos = Math.max(-1, Math.min(1, -(u1.x * u2.x + u1.y * u2.y)));
  const turn = Math.PI - Math.acos(cos);
  const k = r * 4 / 3 * Math.tan(turn / 4) / Math.max(1e-6, Math.tan(turn / 2));
  const c1 = {x: s.x + u1.x * k, y: s.y + u1.y * k}, c2 = {x: e.x - u2.x * k, y: e.y - u2.y * k};
  const st = step || CURVE_STEP;
  const out = [{x: a.x, y: a.y}];
  const line = (p, q)=>{
    const len = Math.hypot(q.x - p.x, q.y - p.y), m = Math.max(1, Math.ceil(len / st));
    for(let i = 1; i <= m; i++) out.push({x: p.x + (q.x - p.x) * i / m, y: p.y + (q.y - p.y) * i / m});
  };
  line(a, s);
  const arcN = Math.max(4, Math.ceil(r * turn / st));
  for(let i = 1; i <= arcN; i++){
    const t = i / arcN, w = 1 - t;
    out.push({x: w*w*w*s.x + 3*w*w*t*c1.x + 3*w*t*t*c2.x + t*t*t*e.x,
              y: w*w*w*s.y + 3*w*w*t*c1.y + 3*w*t*t*c2.y + t*t*t*e.y});
  }
  line(e, c);
  // Equal legs leave nothing straight; the repeated point is dropped.
  return out.filter((q, i)=> !i || Math.hypot(q.x - out[i-1].x, q.y - out[i-1].y) > 1e-6);
}
function bsplineOver(P, step){
  const p = Math.min(3, P.length - 1), n = P.length - 1;
  const span = n - p + 1;
  const knots = [];
  for(let i = 0; i <= n + p + 1; i++) knots.push(Math.min(span, Math.max(0, i - p)));
  let len = 0;
  for(let i = 1; i < P.length; i++) len += Math.hypot(P[i].x - P[i-1].x, P[i].y - P[i-1].y);
  const count = Math.max(8, Math.min(800, Math.ceil(len / (step || CURVE_STEP))));
  const at = (t)=>{
    let k = p;
    while(k < n && t >= knots[k + 1]) k++;
    const d = [];
    for(let j = 0; j <= p; j++) d.push({x: P[k - p + j].x, y: P[k - p + j].y});
    for(let r = 1; r <= p; r++){
      for(let j = p; j >= r; j--){
        const i = k - p + j;
        const den = knots[i + p - r + 1] - knots[i];
        const a = den ? (t - knots[i]) / den : 0;
        d[j] = {x: (1 - a) * d[j-1].x + a * d[j].x, y: (1 - a) * d[j-1].y + a * d[j].y};
      }
    }
    return d[p];
  };
  const out = [];
  for(let i = 0; i <= count; i++){
    const t = i === count ? span : span * i / count;
    out.push(i === count ? {x: P[n].x, y: P[n].y} : at(t));
  }
  return out;
}
/* A run of points with `a` taken off its start and `b` off its end,
   measured along it. */
function cutAlong(pts, a, b){
  if(pts.length < 2 || (!(a > 0) && !(b > 0))) return pts;
  const trimStart = (list, by)=>{
    let left = by;
    for(let i = 1; i < list.length; i++){
      const p = list[i-1], q = list[i], len = Math.hypot(q.x - p.x, q.y - p.y);
      if(len >= left){
        const t = len ? left / len : 0;
        return [{x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t}, ...list.slice(i)];
      }
      left -= len;
    }
    return list.slice(-1);
  };
  let out = a > 0 ? trimStart(pts, a) : pts;
  if(b > 0) out = trimStart(out.slice().reverse(), b).reverse();
  return out.length > 1 ? out : pts;
}
function polylinePath(pts){
  return pts.map((q, i)=> `${i ? 'L' : 'M'}${+q.x.toFixed(2)},${+q.y.toFixed(2)}`).join(' ');
}
function edgeCornerR(style){
  if(style && style.routing === 'curve') return CURVE_CORNER_R;
  return (style && style.square) ? 0 : EDGE_CORNER_R;
}

/* A rectangle whose sides ripple (the wavy border). */
/* A wave run along an ordinary line: the rounded polyline is walked at even
   steps and each point pushed along its normal by amp·sin(2πs/λ), so corners
   are handled by the line itself. */
/* Samples per wavelength; emitted as curves (smoothPath). */
const WAVE_STEP_DIV = 6;
/* A rounded polyline sampled about `step` apart, with distance along it. */
function sampleRounded(pts, r, step){
  const out = [];
  let run = 0;
  const push = (x, y)=>{
    const last = out[out.length-1];
    if(last){
      const d = Math.hypot(x - last.x, y - last.y);
      if(d < 1e-9) return;
      run += d;
    }
    out.push({x, y, s: run});
  };
  const line = (ax, ay, bx, by)=>{
    const len = Math.hypot(bx-ax, by-ay);
    const n = Math.max(1, Math.ceil(len / step));
    for(let i = 1; i <= n; i++) push(ax + (bx-ax)*i/n, ay + (by-ay)*i/n);
  };
  const quad = (ax, ay, cx, cy, bx, by)=>{
    const rough = Math.hypot(cx-ax, cy-ay) + Math.hypot(bx-cx, by-cy);
    const n = Math.max(2, Math.ceil(rough / step));
    for(let i = 1; i <= n; i++){
      const t = i/n, mt = 1 - t;
      push(mt*mt*ax + 2*mt*t*cx + t*t*bx, mt*mt*ay + 2*mt*t*cy + t*t*by);
    }
  };
  if(!pts || pts.length < 2) return out;
  push(pts[0].x, pts[0].y);
  let from = {x: pts[0].x, y: pts[0].y};
  for(let i = 1; i < pts.length - 1; i++){
    const a = pts[i-1], c = pts[i], b = pts[i+1];
    const l1 = Math.hypot(c.x-a.x, c.y-a.y), l2 = Math.hypot(b.x-c.x, b.y-c.y);
    if(l1 < 1e-9 || l2 < 1e-9) continue;
    const rr = Math.max(0, Math.min(r, l1/2, l2/2));
    const inX = c.x + (a.x-c.x)/l1*rr, inY = c.y + (a.y-c.y)/l1*rr;
    const outX = c.x + (b.x-c.x)/l2*rr, outY = c.y + (b.y-c.y)/l2*rr;
    line(from.x, from.y, inX, inY);
    quad(inX, inY, c.x, c.y, outX, outY);
    from = {x: outX, y: outY};
  }
  const end = pts[pts.length-1];
  line(from.x, from.y, end.x, end.y);
  return out;
}
/* Catmull-Rom as cubic Béziers through every point. Every sampled style goes
   through here, so all are smooth. */
function smoothPath(pts, closed){
  if(!pts || !pts.length) return '';
  const f = (p)=> `${p.x.toFixed(2)},${p.y.toFixed(2)}`;
  const list = pts.slice();
  /* Drops a closed outline's duplicate last point. */
  if(closed && list.length > 2){
    const a = list[0], b = list[list.length-1];
    if(Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6) list.pop();
  }
  if(list.length === 1) return `M${f(list[0])}`;
  if(list.length === 2) return `M${f(list[0])} L${f(list[1])}`;
  const n = list.length;
  const at = (i)=> closed ? list[((i % n) + n) % n] : list[Math.max(0, Math.min(n - 1, i))];
  let d = `M${f(list[0])}`;
  const last = closed ? n : n - 1;
  for(let i = 0; i < last; i++){
    const p0 = at(i-1), p1 = at(i), p2 = at(i+1), p3 = at(i+2);
    d += ` C${f({x: p1.x + (p2.x - p0.x)/6, y: p1.y + (p2.y - p0.y)/6})}` +
         ` ${f({x: p2.x - (p3.x - p1.x)/6, y: p2.y - (p3.y - p1.y)/6})}` +
         ` ${f(p2)}`;
  }
  return d + (closed ? ' Z' : '');
}
/* Wavelength stretched to fit `len` in whole waves, so runs start and end on
   the baseline. */
function waveLambda(len, want){
  const n = Math.max(1, Math.round(len / want));
  return len / n;
}
/* Wave offset at distance `s`; positive is to the left of travel. */
function waveOffsetAt(s, amp, lam){
  return amp * Math.sin(2 * Math.PI * s / lam);
}
/* The wave as a path; `trim` is the stretch actually drawn, faded out near
   trimmed ends. */
/* The points a wave is drawn from: the path and the border query
   (pocketOutline) both read them, so they cannot disagree. */
function waveOffsetPoints(samples, amp, lam, from, to, closed){
  if(!samples || !samples.length) return [];
  const total = samples[samples.length-1].s;
  const lo = Math.max(0, from || 0);
  const hi = Math.min(total, (typeof to === 'number') ? to : total);
  const fade = lam / 2;
  /* A trimmed end lands exactly where asked, interpolated between samples. */
  const between = (s)=>{
    for(let i = 1; i < samples.length; i++){
      const a = samples[i-1], b = samples[i];
      if(b.s < s - 1e-6) continue;
      const t = b.s > a.s ? (s - a.s) / (b.s - a.s) : 0;
      return {x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, s, a, b};
    }
    return null;
  };
  const list = [];
  if(!closed && lo > 1e-6){ const q = between(lo); if(q) list.push(q); }
  samples.forEach((p, i)=>{
    if(p.s < lo + (list.length ? 1e-6 : -1e-6) || p.s > hi + 1e-6) return;
    if(!closed && hi < total - 1e-6 && p.s > hi - 1e-6) return;
    list.push({x: p.x, y: p.y, s: p.s,
               a: samples[Math.max(0, i-1)], b: samples[Math.min(samples.length-1, i+1)]});
  });
  if(!closed && hi < total - 1e-6){ const q = between(hi); if(q) list.push(q); }
  const out = [];
  for(let i = 0; i < list.length; i++){
    const p = list[i];
    const a = p.a, b = p.b;
    let dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    /* Faded over half a wave to a trimmed end, so the line meets the head on
       its baseline. */
    /* …and held flat for a quarter wave before it, so the line runs into the
       head along its axis. */
    const hold = lam / 4;
    let k = 1;
    if(!closed){
      if(lo > 0.01) k = Math.min(k, Math.max(0, (p.s - lo - hold) / fade));
      if(hi < total - 0.01) k = Math.min(k, Math.max(0, (hi - p.s - hold) / fade));
    }
    const off = waveOffsetAt(p.s, amp, lam) * k;
    out.push({x: p.x - dy*off, y: p.y + dx*off, s: p.s, bx: p.x, by: p.y});
  }
  return out;
}
// Many small scallops rather than a few big ones: a fine ripple reads as
// a deliberate frame, where a long slow wave just looks like a wobbly box.
/* Border wavelength: long enough to read as a ripple, not a saw. */
const POCKET_WAVELEN = 10;
// How far a ripple stands off its baseline.
/* Border ripple amplitude: visible, and leaving daylight between rings. */
const POCKET_AMP = 1.5;
// Kept under its old name for the things measured against the ripple's
// depth — see POCKET_DEEP, which is now simply the amplitude.
const POCKET_LIFT = POCKET_AMP;
/* A smaller corner radius for rippled outlines. */
const POCKET_CORNER_R = 2.5;
/* The waved outline (pocketOutline's points). `out` as in pocketOutline. */
function wavyRectPath(x, y, w, h, out){
  const o = pocketOutline(x, y, w, h, out);
  if(!o) return roundedRectPath(x, y, w, h, POCKET_CORNER_R);
  return smoothPath(o.drawn, true);
}
/* A plain rounded rectangle, for the entry too small to carry a wave. */
function roundedRectPath(x, y, w, h, r){
  const rr = Math.max(0, Math.min(r, w/2, h/2));
  return `M${(x+rr).toFixed(2)},${y.toFixed(2)} H${(x+w-rr).toFixed(2)}` +
         ` Q${(x+w).toFixed(2)},${y.toFixed(2)} ${(x+w).toFixed(2)},${(y+rr).toFixed(2)}` +
         ` V${(y+h-rr).toFixed(2)} Q${(x+w).toFixed(2)},${(y+h).toFixed(2)} ${(x+w-rr).toFixed(2)},${(y+h).toFixed(2)}` +
         ` H${(x+rr).toFixed(2)} Q${x.toFixed(2)},${(y+h).toFixed(2)} ${x.toFixed(2)},${(y+h-rr).toFixed(2)}` +
         ` V${(y+rr).toFixed(2)} Q${x.toFixed(2)},${y.toFixed(2)} ${(x+rr).toFixed(2)},${y.toFixed(2)} Z`;
}
/* One side of the same outline, cut from its drawn points, for the strip a
   connector is drawn from. */
function wavySideOpenPath(x, y, w, h, side, out){
  const o = pocketOutline(x, y, w, h, out);
  if(!o) return '';
  const r = o.r, eps = 1e-6;
  const on = {
    top:    q=> Math.abs(q.by - y) < eps && q.bx >= x + r - eps && q.bx <= x + w - r + eps,
    right:  q=> Math.abs(q.bx - (x + w)) < eps && q.by >= y + r - eps && q.by <= y + h - r + eps,
    bottom: q=> Math.abs(q.by - (y + h)) < eps && q.bx >= x + r - eps && q.bx <= x + w - r + eps,
    left:   q=> Math.abs(q.bx - x) < eps && q.by >= y + r - eps && q.by <= y + h - r + eps
  }[side];
  if(!on) return '';
  /* Drops the closing point so each side is one run in drawing order. */
  const pts = o.drawn.slice(0, -1).filter(on);
  return pts.length > 1 ? smoothPath(pts, false) : '';
}

// Obstacle-avoiding orthogonal routing: an elbow that would cut through another
// entry skirts round it.
function segIntersectsRect(x1,y1,x2,y2,rect){
  if(Math.abs(x1-x2) < 0.5){ // vertical segment at x=x1
    const x=x1, segY0=Math.min(y1,y2), segY1=Math.max(y1,y2);
    if(x < rect.x0 || x > rect.x1) return false;
    return segY1 > rect.y0 && segY0 < rect.y1;
  }
  if(Math.abs(y1-y2) < 0.5){ // horizontal segment at y=y1
    const y=y1, segX0=Math.min(x1,x2), segX1=Math.max(x1,x2);
    if(y < rect.y0 || y > rect.y1) return false;
    return segX1 > rect.x0 && segX0 < rect.x1;
  }
  return false; // diagonal segments never occur in orthogonal routing
}
/* Does a straight run cross a box? Liang–Barsky, so diagonals count too. */
/* The suite's reference answer, and how a drag tells whether a held route
   crosses a carried entry (heldRoute). */
function segHitsBox(x1, y1, x2, y2, bx0, by0, bx1, by1){
  let t0 = 0, t1 = 1;
  const dx = x2 - x1, dy = y2 - y1;
  const p = [-dx, dx, -dy, dy];
  const q = [x1 - bx0, bx1 - x1, y1 - by0, by1 - y1];
  for(let i = 0; i < 4; i++){
    if(Math.abs(p[i]) < 1e-9){ if(q[i] < 0) return false; continue; }
    const r = q[i] / p[i];
    if(p[i] < 0){ if(r > t1) return false; if(r > t0) t0 = r; }
    else       { if(r < t0) return false; if(r < t1) t1 = r; }
  }
  return true;
}
// Boxes (with a margin) of every node but this edge's own ends.
/* Obstacle boxes, built once per pass and shared (each edge asked twice, which
   built tens of thousands of rects). `obstacleEpoch` is bumped wherever
   geometry changes. */
let obstacleEpoch = 0;
let obstacleAllCache = null, obstacleAllEpoch = -1;
function invalidateObstacles(){ obstacleEpoch++; }
function obstacleAll(){
  if(obstacleAllEpoch === obstacleEpoch && obstacleAllCache) return obstacleAllCache;
  obstacleAllCache = buildObstacleRects();
  obstacleAllCache.index = obstacleIndexOf(obstacleAllCache);
  obstacleAllEpoch = obstacleEpoch;
  return obstacleAllCache;
}
function obstacleRects(excludeIds){
  const all = obstacleAll();
  if(!excludeIds || !excludeIds.size) return all;
  const some = all.filter(r=> !excludeIds.has(r.id));
  // The subset is asked through the whole set's index, minus the same ids.
  some.index = all.index; some.skip = excludeIds;
  return some;
}
/* Boxes a level or upright segment can cross, filed in bands of x and of y and
   sorted along the other axis, so a leg reads only boxes within reach. Same
   test, same routes. */
const OBSTACLE_BAND = 128;
function obstacleIndexOf(rects){
  const file = (map, lo, hi, r, from)=>{
    for(let b = Math.floor(lo / OBSTACLE_BAND); b <= Math.floor(hi / OBSTACLE_BAND); b++){
      if(!map.has(b)) map.set(b, {list: [], reach: 0});
      const band = map.get(b);
      band.list.push(r);
      band.reach = Math.max(band.reach, from(r));
    }
  };
  const v = new Map(), h = new Map();
  rects.forEach(r=>{
    if(!(r.x1 - r.x0 < 1e6 && r.y1 - r.y0 < 1e6)) return;   // nothing sane to file; asked by walking
    file(v, r.x0, r.x1, r, q=> q.y1 - q.y0);
    file(h, r.y0, r.y1, r, q=> q.x1 - q.x0);
  });
  v.forEach(b=> b.list.sort((a, c)=> a.y0 - c.y0));
  h.forEach(b=> b.list.sort((a, c)=> a.x0 - c.x0));
  const odd = rects.filter(r=> !(r.x1 - r.x0 < 1e6 && r.y1 - r.y0 < 1e6));
  return {v, h, odd};
}
// Calls visit(rect) for every box of `rects` this segment might cross —
// a superset of the ones segIntersectsRect says it does.
function obstaclesNear(rects, x1, y1, x2, y2, visit){
  const index = rects.index;
  if(!index){ for(const r of rects) if(visit(r) === false) return; return; }
  const skip = rects.skip;
  let band, lo, hi, start;
  if(Math.abs(x1 - x2) < 0.5){
    band = index.v.get(Math.floor(x1 / OBSTACLE_BAND));
    lo = Math.min(y1, y2); hi = Math.max(y1, y2); start = r=> r.y0;
  } else if(Math.abs(y1 - y2) < 0.5){
    band = index.h.get(Math.floor(y1 / OBSTACLE_BAND));
    lo = Math.min(x1, x2); hi = Math.max(x1, x2); start = r=> r.x0;
  } else return;
  for(const r of index.odd) if(!(skip && skip.has(r.id)) && visit(r) === false) return;
  if(!band) return;
  // A unit of slack, so rounding in a box's own size can never leave it out.
  const list = band.list, from = lo - band.reach - 1;
  // The first box that could still reach the segment.
  let a = 0, b = list.length;
  while(a < b){ const m = (a + b) >> 1; if(start(list[m]) < from) a = m + 1; else b = m; }
  for(let i = a; i < list.length; i++){
    const r = list[i];
    if(start(r) >= hi) break;
    if(skip && skip.has(r.id)) continue;
    if(visit(r) === false) return;
  }
}
function buildObstacleRects(){
  const rects = [];
  nodes.forEach((n,id)=>{
    // Free pictures and captions are decoration: the router does not see them.
    if(n.shape === 'image' || n.shape === 'textbox') return;
    /* Nor callouts: a remark about the drawing, placed beside its own
       connector. */
    if(n.shape === 'callout') return;
    /* Nor an array: everything in it is reached by crossing its frame. */
    if(n.shape === 'array') return;
    rects.push({id, x0:n.x-6, y0:n.y-6, x1:n.x+n.w+6, y1:n.y+n.h+6});
  });
  return rects;
}

/* Dashes per side: each side of a border and each leg of a connector gets its
   own pattern, stretched to start and end on a whole dash, so every corner is
   one dash turning it. Straight runs are sides, curves are turns split at their
   middle. Returns a dasharray summing to the path's length, and its offset. */
function pathRuns(d){
  const tok = String(d || '').match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi);
  if(!tok) return null;
  const segs = [];
  let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, closed = false;
  const num = ()=> +tok[i++];
  const line = (nx, ny)=>{
    const len = Math.hypot(nx - x, ny - y);
    if(len > 1e-6) segs.push({len, curve: false, dx: (nx - x) / len, dy: (ny - y) / len});
    x = nx; y = ny;
  };
  const bez = (pts)=>{
    let len = 0, px = x, py = y;
    const n = pts.length - 1;
    for(let k = 1; k <= 8; k++){
      const t = k / 8;
      /* de Casteljau on [here, …pts] */
      let q = [{x, y}].concat(pts);
      while(q.length > 1){ const r = []; for(let m = 0; m + 1 < q.length; m++) r.push({x: q[m].x + (q[m+1].x - q[m].x) * t, y: q[m].y + (q[m+1].y - q[m].y) * t}); q = r; }
      len += Math.hypot(q[0].x - px, q[0].y - py); px = q[0].x; py = q[0].y;
    }
    if(len > 1e-6) segs.push({len, curve: true});
    x = pts[n].x; y = pts[n].y;
  };
  while(i < tok.length){
    if(/[A-Za-z]/.test(tok[i])) cmd = tok[i++];
    if(cmd === 'M'){ x = sx = num(); y = sy = num(); if(segs.length) return null; cmd = 'L'; }
    else if(cmd === 'L') line(num(), num());
    else if(cmd === 'H') line(num(), y);
    else if(cmd === 'V') line(x, num());
    else if(cmd === 'Q'){ const a = {x: num(), y: num()}, b = {x: num(), y: num()}; bez([a, b]); }
    else if(cmd === 'C'){ const a = {x: num(), y: num()}, b = {x: num(), y: num()}, c = {x: num(), y: num()}; bez([a, b, c]); }
    else if(cmd === 'Z' || cmd === 'z'){ line(sx, sy); closed = true; if(i < tok.length) return null; }
    else return null;
    if(!Number.isFinite(x) || !Number.isFinite(y)) return null;
  }
  return segs.length ? {segs, closed} : null;
}
/* Side lengths, corner middle to corner middle; for a closed outline the piece
   over the seam comes first, with how far into it the path starts. */
function runPieces(runs){
  const pieces = [];
  let acc = 0, prev = null;
  runs.segs.forEach(s=>{
    if(s.curve){
      acc += s.len / 2; pieces.push(acc); acc = s.len / 2; prev = null; return;
    }
    if(prev && prev.dx * s.dx + prev.dy * s.dy < 0.86){ pieces.push(acc); acc = 0; }
    acc += s.len; prev = s;
  });
  if(!runs.closed){ pieces.push(acc); return {pieces, offset: 0}; }
  /* The tail runs into the first side as one piece over the seam, unless the
     seam is a corner. */
  const first = runs.segs[0], last = runs.segs[runs.segs.length - 1];
  const seamIsCorner = !first.curve && !last.curve && (first.dx * last.dx + first.dy * last.dy < 0.86);
  if(seamIsCorner){ pieces.push(acc); return {pieces, offset: 0}; }
  if(!pieces.length) return {pieces: [acc], offset: 0};
  pieces[0] += acc;
  return {pieces, offset: acc};
}
function fittedDash(d, dash){
  const pat = String(dash || '').trim().split(/[\s,]+/).map(Number).filter(v=> v >= 0);
  if(pat.length < 2 || pat.length % 2) return null;
  const runs = pathRuns(d);
  if(!runs) return null;
  const {pieces, offset} = runPieces(runs);
  const P = pat.reduce((a, b)=> a + b, 0), d0 = pat[0];
  const out = [];
  const push = (v, isDash)=>{
    /* A dash ending a side and the one starting the next are one dash. */
    if(isDash && out.length % 2 === 1){ out[out.length - 1] += v; return; }
    if(!isDash && out.length % 2 === 0){ out.push(0); }
    out.push(v);
  };
  pieces.forEach(L=>{
    if(!(L > 0)) return;
    const n = Math.max(0, Math.round((L - d0) / P));
    const k = L / (n * P + d0);
    for(let r = 0; r < n; r++) pat.forEach((v, j)=> push(v * k, j % 2 === 0));
    push(d0 * k, true);
  });
  if(out.length % 2) out.push(0);
  return {array: out.map(v=> v.toFixed(2)).join(' '), offset};
}
/* Puts the fitted pattern on a drawn path, or the plain one where the
   path is not one this can read. */
function fitDashOn(elm, dash){
  if(!elm || !dash) return;
  const f = fittedDash(elm.getAttribute('d'), dash);
  if(!f){ elm.setAttribute('stroke-dasharray', dash); return; }
  elm.setAttribute('stroke-dasharray', f.array);
  if(f.offset) elm.setAttribute('stroke-dashoffset', f.offset.toFixed(2));
  else elm.removeAttribute('stroke-dashoffset');
  elm.dataset.fitDash = dash;
}
/* …and the same for a rect, whose outline is worked out from its box. */
function rectOutlineD(x, y, w, h, rx){
  const r = Math.max(0, Math.min(rx || 0, w / 2, h / 2));
  const f = v=> (+v).toFixed(2);
  if(!r) return `M${f(x)},${f(y)} L${f(x + w)},${f(y)} L${f(x + w)},${f(y + h)} L${f(x)},${f(y + h)} Z`;
  return `M${f(x + r)},${f(y)} L${f(x + w - r)},${f(y)} Q${f(x + w)},${f(y)} ${f(x + w)},${f(y + r)}` +
         ` L${f(x + w)},${f(y + h - r)} Q${f(x + w)},${f(y + h)} ${f(x + w - r)},${f(y + h)}` +
         ` L${f(x + r)},${f(y + h)} Q${f(x)},${f(y + h)} ${f(x)},${f(y + h - r)}` +
         ` L${f(x)},${f(y + r)} Q${f(x)},${f(y)} ${f(x + r)},${f(y)} Z`;
}
