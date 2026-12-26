/* Bends set by hand: points a connector must pass through, in chart coordinates
   from the source end. The route goes out along the first port's normal,
   through every bend at right angles, into the last port. Nothing is searched
   or avoided. */
function handBends(style){
  /* A straight connector ignores bends; a kept list waits until it is elbowed
     again. */
  if(style && style.routing === 'straight') return [];
  const list = (style && Array.isArray(style.bends)) ? style.bends : null;
  if(!list || !list.length) return [];
  return list
    .filter(b=> Array.isArray(b) && b.length === 2 &&
                Number.isFinite(b[0]) && Number.isFinite(b[1]))
    .map(b=> ({x: b[0], y: b[1]}));
}
/* A bend less than a grid step off a neighbour's line is squared onto it at
   every draw (ports move as sides fill up). */
const BEND_ABSORB = GRID - 0.5;
/* …only across the target's run-out; a corner further out along the stub's own
   line just lengthens the run-out. */
function absorbBendOffsets(s1, bends, s2, n1, n2){
  const out = bends.map(b=> ({x:b.x, y:b.y}));
  const near = (u, v)=> Math.abs(u - v) > 0.01 && Math.abs(u - v) <= BEND_ABSORB;
  // Forward from the source's run-out, each point against the one before…
  let prev = s1;
  out.forEach((b, i)=>{
    /* The same at the source. */
    const along = i === 0 && n1 ? (n1.x ? 'x' : 'y') : null;
    if(!along){
      if(near(b.x, prev.x)) b.x = prev.x;
      if(near(b.y, prev.y)) b.y = prev.y;
    } else {
      const across = along === 'x' ? 'y' : 'x';
      if(near(b[across], prev[across])) b[across] = prev[across];
      const straightOut = ((b.x - s1.x) * n1.x + (b.y - s1.y) * n1.y) > 0 &&
                          Math.abs(b[across] - s1[across]) < 0.01;
      if(near(b[along], prev[along]) && !straightOut) b[along] = prev[along];
    }
    prev = b;
  });
  // …and the last against the target's, which it has to arrive in line with.
  const last = out[out.length - 1];
  if(last){
    const beyond = !!n2 && ((last.x - s2.x) * n2.x + (last.y - s2.y) * n2.y) > 0;
    if(near(last.x, s2.x) && !(beyond && n2.x)) last.x = s2.x;
    if(near(last.y, s2.y) && !(beyond && n2.y)) last.y = s2.y;
  }
  return out;
}
/* The polyline through the bends turned into right angles: each leg an L,
   oriented by continuity so the run reads as one line. */
/* A bend inside one of the two entries is ignored (the route ends at the
   border); its handle stays where dropped. */
/* …as is one too close to the entry for a corner to fit (EDGE_CORNER_R plus a
   little, round the outermost ring). */
const BEND_DODGE = EDGE_CORNER_R + 4;
function outerRingOf(n){
  return Math.max(0, ringCountOf(n) - 1) * ringStepFor(n);
}
function usableHandBends(style, a, b){
  const list = handBends(style);
  if(!list.length) return list;
  const boxes = [a, b].filter(Boolean).map(n=>{
    const m = outerRingOf(n) + BEND_DODGE;
    return {x0:n.x - m, y0:n.y - m, x1:n.x + n.w + m, y1:n.y + n.h + m};
  });
  if(!boxes.length) return list;
  return list.filter(p=> !boxes.some(r=> p.x > r.x0 && p.x < r.x1 && p.y > r.y0 && p.y < r.y1));
}
/* The shortest run-out a port allows. A stretch moved sideways leaves the port
   square for this far and then steps, so only where the step ends needs
   storing. */
function runOutFloor(port){
  const q = Object.assign({}, port, {head: true});
  return stubLength(q, {x: q.x, y: q.y});
}
/* A pinned route whose entry is carried up to it: the first corner is pushed
   out along the port's normal to the run-out's end, with the stretch it starts,
   instead of the route jumping to another shape. */
function clearOfPort(bends, port){
  const n = SIDE_NORMAL[port && port.side];
  if(!n || !bends.length) return bends;
  const floor = runOutFloor(port);
  const along = (b)=> (b.x - port.x) * n.x + (b.y - port.y) * n.y;
  const key = n.x ? 'x' : 'y';
  const out = bends.map(b=> ({x: b.x, y: b.y}));
  let need = floor;
  for(let i = 0; i < out.length; i++){
    const b = out[i], was = bends[i];
    const d = need - along(b);
    if(d <= 1e-6) break;
    b.x += n.x * d; b.y += n.y * d;
    const next = bends[i + 1];
    if(!next) break;
    const across = Math.abs(next[key] - was[key]) < 0.5;
    if(across){ need = along(b); continue; }
    /* A stretch heading outwards is pushed too, kept at least a grid step long
       so it is not squared away. */
    const run = along(next) - along(was);
    if(run < -0.5) break;
    need = along(b) + Math.min(GRID, Math.max(0, run));
  }
  return out;
}
/* The first and last corners are kept level with their ports as the ports move
   (a stretch moved off the port's level is stored with a step, see shiftArm). */
function levelWithPorts(bends, p1, p2){
  const n1 = SIDE_NORMAL[p1 && p1.side], n2 = SIDE_NORMAL[p2 && p2.side];
  if(!n1 || !n2 || !bends.length) return bends;
  const out = bends.map(b=> ({x: b.x, y: b.y}));
  const k1 = n1.x ? 'x' : 'y', c1 = n1.x ? 'y' : 'x';
  const k2 = n2.x ? 'x' : 'y', c2 = n2.x ? 'y' : 'x';
  const last = out.length - 1;
  /* Which way the line leaves the first corner and arrives at the last follows
     bentRoute's continuity rule. */
  let leaves;
  if(last > 0) leaves = Math.abs(out[1][c1] - out[0][c1]) > 0.5 ? c1 : k1;
  else {
    const first = c2;
    leaves = Math.abs(p2[first] - out[0][first]) > 0.5 ? first : (first === 'x' ? 'y' : 'x');
  }
  let arrives;
  if(last > 0) arrives = Math.abs(out[last - 1][k2] - out[last][k2]) < 0.5 ? c2 : k2;
  else arrives = Math.abs(p1[k1] - out[0][k1]) > 0.5 ? k1 : c1;
  /* A corner levelled onto a corner a pixel away merges with it. */
  const settle = (i, j, k, c, lvl)=>{
    const nb = out[j];
    if(!nb || Math.abs(nb[k] - out[i][k]) > 0.5) return;
    const step = Math.abs(nb[c] - lvl);
    if(step < 0.01 || step > BEND_ABSORB) return;
    const was = nb[c];
    nb[c] = lvl;
    const far = out[2 * j - i];
    if(far && Math.abs(far[c] - was) < 0.5) far[c] = lvl;
  };
  if(leaves === c1){ out[0][c1] = p1[c1]; settle(0, 1, k1, c1, p1[c1]); }
  if(arrives === c2){ out[last][c2] = p2[c2]; settle(last, last - 1, k2, c2, p2[c2]); }
  return out.filter((b, i)=> !i || Math.abs(b.x - out[i - 1].x) > 0.01 || Math.abs(b.y - out[i - 1].y) > 0.01);
}
function pinnedHandBends(style, p1, p2){
  let list = handBends(style);
  if(!list.length) return list;
  list = levelWithPorts(list, p1, p2);
  list = clearOfPort(list, p1);
  list = clearOfPort(list.slice().reverse(), p2).reverse();
  // Anything still inside either entry after that is set aside as before.
  const boxes = [p1, p2].map(p=> nodes.get(p && p.owner)).filter(Boolean).map(n=>{
    const m = outerRingOf(n) + BEND_DODGE;
    return {x0:n.x - m, y0:n.y - m, x1:n.x + n.w + m, y1:n.y + n.h + m};
  });
  return list.filter(p=> !boxes.some(r=> p.x > r.x0 && p.x < r.x1 && p.y > r.y0 && p.y < r.y1));
}
/* A hand-bent route may cross anything but its own two entries (outer rings
   included). */
/* …with a small margin, so a run along the border counts as crossing. */
const OWN_BOX_CLEAR = 3;
function ownEndBoxes(p1, p2){
  return [p1, p2].map(p=> nodes.get(p && p.owner)).filter(Boolean).map(n=>{
    const m = OWN_BOX_CLEAR + outerRingOf(n);
    return {x0:n.x - m, y0:n.y - m, x1:n.x + n.w + m, y1:n.y + n.h + m};
  });
}
/* Whether a hand-bent route is one nobody would draw: a leg through its own
   entries, or a run turning straight back. Then the bends are ignored. */
function handRouteBroken(pts, p1, p2){
  if(!pts || pts.length < 2) return true;
  const boxes = ownEndBoxes(p1, p2);
  for(let i = 1; i < pts.length - 2; i++){
    const a = pts[i], b = pts[i+1];
    if(boxes.some(r=> segIntersectsRect(a.x, a.y, b.x, b.y, r))) return true;
  }
  for(let i = 0; i + 2 < pts.length; i++){
    const u = segDir(pts[i], pts[i+1]), v = segDir(pts[i+1], pts[i+2]);
    if(u && v && u.x === -v.x && u.y === -v.y) return true;
  }
  return false;
}
function bentRoute(p1, p2, handBendsList){
  const s1 = stubPoint(p1, handBendsList[0]);
  const s2 = stubPoint(p2, handBendsList[handBendsList.length - 1]);
  const n1 = SIDE_NORMAL[p1.side] || {x:0, y:-1};
  const n2 = SIDE_NORMAL[p2.side] || {x:0, y:-1};
  const bends = absorbBendOffsets(s1, handBendsList, s2, n1, n2);
  /* A bend on a run-out is taken as the run-out's end. */
  const onRunOut = (b, p, s, n)=>{
    if(!b) return;
    const across = n.x ? Math.abs(b.y - s.y) : Math.abs(b.x - s.x);
    const out = (b.x - p.x) * n.x + (b.y - p.y) * n.y;
    const len = (s.x - p.x) * n.x + (s.y - p.y) * n.y;
    if(across < 0.5 && out > -0.5 && out < len){ b.x = s.x; b.y = s.y; }
  };
  onRunOut(bends[0], p1, s1, n1);
  onRunOut(bends[bends.length - 1], p2, s2, n2);
  const chain = [s1, ...bends, s2];
  const out = [p1, s1];
  const boxes = ownEndBoxes(p1, p2);
  const cuts = (u, v)=> boxes.some(r=> segIntersectsRect(u.x, u.y, v.x, v.y, r));
  const clearRun = (pts)=> pts.every((q, k)=> !k || !cuts(pts[k-1], q));
  /* Whether a run from u to v lies along n in direction `sign`; detects a line
     doubling back at a stub. */
  const along = (u, v, n, sign)=>{
    const dx = v.x - u.x, dy = v.y - u.y;
    const across = Math.abs(dx * n.y - dy * n.x);
    return across < 0.5 && sign * (dx * n.x + dy * n.y) > 0.5;
  };
  const turnsBack = (pts, first, last)=>
    (first && pts.length > 1 && along(pts[0], pts[1], n1, -1)) ||
    (last && pts.length > 1 && along(pts[pts.length - 2], pts[pts.length - 1], n2, 1));
  /* A detour stands BEND_DODGE outside a box: a corner's radius and a
     little, so the turn has room to round without touching the border. */
  /* One leg of the chain: an L where clear, else a Z round whichever entry was
     in the way, still finishing on the required axis. */
  const legVia = (a, b, firstAxis, first, last)=>{
    const fine = (pts)=> clearRun(pts) && !turnsBack(pts, first, last);
    const corner = firstAxis === 'x' ? {x:b.x, y:a.y} : {x:a.x, y:b.y};
    if(fine([a, corner, b])) return [corner];
    /* Where the last L would hit the stub from the wrong side, the other L
       reaches it from the side. */
    if(last){
      const other = firstAxis === 'x' ? {x:a.x, y:b.y} : {x:b.x, y:a.y};
      if(fine([a, other, b])) return [other];
    }
    const lanes = [];
    boxes.forEach(r=>{
      if(firstAxis === 'x'){ lanes.push(r.y0 - BEND_DODGE, r.y1 + BEND_DODGE); }
      else { lanes.push(r.x0 - BEND_DODGE, r.x1 + BEND_DODGE); }
    });
    const from = firstAxis === 'x' ? a.y : a.x;
    lanes.sort((u, v)=> Math.abs(u - from) - Math.abs(v - from));
    for(const lane of lanes){
      const via = firstAxis === 'x'
        ? [{x:a.x, y:lane}, {x:b.x, y:lane}]
        : [{x:lane, y:a.y}, {x:lane, y:b.y}];
      if(fine([a, via[0], via[1], b])) return via;
    }
    return [corner];
  };
  // Which axis the previous leg arrived on: 'x' means it was horizontal.
  let arrived = n1.x ? 'x' : 'y';
  for(let i = 1; i < chain.length; i++){
    const a = chain[i-1], b = chain[i];
    const last = (i === chain.length - 1);
    let firstAxis;
    if(last){
      // The final leg must ARRIVE along the target port's normal, so it
      // leaves this corner on the other axis.
      firstAxis = n2.x ? 'y' : 'x';
    } else {
      // Carry on across the axis the last leg ended on…
      firstAxis = arrived === 'x' ? 'y' : 'x';
      /* …unless carrying on takes the leg through an entry and turning first
         does not. */
      const alt = firstAxis === 'x' ? 'y' : 'x';
      const bad = (axis)=>{
        const c = axis === 'x' ? {x:b.x, y:a.y} : {x:a.x, y:b.y};
        return cuts(a, c) || cuts(c, b) || turnsBack([a, c, b], i === 1, false);
      };
      if(bad(firstAxis) && !bad(alt)) firstAxis = alt;
    }
    out.push(...legVia(a, b, firstAxis, i === 1, last), b);
    arrived = firstAxis === 'x' ? 'y' : 'x';
  }
  out.push(p2);
  return tidyPoints(out);
}
/* Route reuse: a pass records its routing calls in order; while the chart
   around is unchanged and each call so far matches, the next pass returns last
   time's answers. The first differing call ends reuse for the rest of the pass. */
const ROUTE_BLIND = new Set(['label', 'note', 'tags', 'align', 'link', 'langTabs', 'multiLang', 'medium', 'image',
                             'font', 'fontSize', 'color', 'colors', 'ownColors', 'bg', 'labelInk',
                             /* What a reader turns: where a switch or a lever
                                stands, what a sum comes to. Its box is in
                                the key already if that moved it. */
                             'switch', 'lever', 'mathValue']);
let routePass = null, routeLast = null;
function routeWorldKey(){
  const parts = [];
  nodes.forEach(n=>{
    const o = {};
    for(const k in n) if(!ROUTE_BLIND.has(k)) o[k] = n[k];
    o.rings = ringCountOf(n);
    parts.push(o);
  });
  return JSON.stringify([parts, SETTINGS]);
}
function beginRoutePass(){
  if(dragRouteHold){ routePass = null; routeLast = null; return; }
  const world = routeWorldKey();
  routePass = {world, calls: [], reuse: !!routeLast && routeLast.world === world, prev: routeLast};
}
function endRoutePass(){
  if(routePass) routeLast = {world: routePass.world, calls: routePass.calls};
  routePass = null;
}
/* A merge being drawn writes down what it was routed along, to be laid
   down again if a carry keeps its drawing (keepCarriedAmalgam). */
function pathFromPorts(p1,p2,style,excludeIds,lane){
  if(!carriedRoutes) return pathFromPortsAsked(p1,p2,style,excludeIds,lane);
  const before = routedSegments.length;
  const r = pathFromPortsAsked(p1,p2,style,excludeIds,lane);
  carriedRoutes.push({pts: r.pts.map(q=> ({x: q.x, y: q.y})), segs: routedSegments.slice(before)});
  return r;
}
function pathFromPortsAsked(p1,p2,style,excludeIds,lane){
  const pass = routePass;
  if(!pass) return pathFromPortsFresh(p1,p2,style,excludeIds,lane);
  const key = JSON.stringify([p1, p2, style || null, excludeIds ? [...excludeIds] : null, lane || 0]);
  const was = pass.reuse && pass.prev.calls[pass.calls.length];
  let got;
  if(was && was.key === key){
    if(was.registered) registerRoutedSegments(was.pts);
    got = was;
  } else {
    pass.reuse = false;
    const before = routedSegments.length;
    const r = pathFromPortsFresh(p1,p2,style,excludeIds,lane);
    got = {key, d: r.d, angleDeg: r.angleDeg, ignored: r.ignored,
           pts: r.pts.map(q=> Object.assign({}, q)), registered: routedSegments.length > before};
  }
  pass.calls.push(got);
  // A copy each time: what is handed out is drawn from, and may be added to.
  return {d: got.d, angleDeg: got.angleDeg, pts: got.pts.map(q=> Object.assign({}, q)), ignored: got.ignored};
}
function pathFromPortsFresh(p1,p2,style,excludeIds,lane){
  style = style || DEFAULT_EDGE_STYLE;
  /* The router learns which ends carry a head (they need a straight run, see
     stubLength); only its copies of the ports change. */
  /* …and the line's width, for sinkEnds on open rings. */
  const lineHalf = isDoubleDash(style) ? EDGE_DBL_HALF : EDGE_HALF;
  const r1 = Object.assign({}, p1, {head: !!style.arrowIn, lineHalf});
  const r2 = Object.assign({}, p2, {head: style.arrow !== false, lineHalf});
  /* Routes are always worked out as though both ends carried heads, so toggling
     a head changes only what is drawn at the end, never the route. */
  const q1 = Object.assign({}, r1, {head: true});
  const q2 = Object.assign({}, r2, {head: true});
  /* Hand bends take the route over: no search, no avoidance. */
  let hand = style.bendSides ? pinnedHandBends(style, q1, q2)
    : usableHandBends(style, nodes.get(p1 && p1.owner), nodes.get(p2 && p2.owner));
  let bent = hand.length ? bentRoute(q1, q2, hand) : null;
  /* Bends that cannot be honoured cleanly are ignored; they are removed once
     the edit settles (dropIgnoredBends), since a drag may still make them good. */
  let ignored = false;
  if(bent && handRouteBroken(bent, q1, q2)){ hand = []; bent = null; ignored = true; }
  const pts = sinkEnds(
    bent ? bent
      : style.routing === 'straight' ? [p1,p2]
      : squareUp(levelSlivers(orthPointsAvoiding(q1,q2,excludeIds,lane,style.routing === 'curve')), q1, q2),
    r1, r2);
  if(style.routing !== 'straight' || hand.length) registerRoutedSegments(pts);
  const d = style.sinusoid ? wavyPath(pts, 0, 0, false, edgeCornerR(style)) : roundedPath(pts, edgeCornerR(style));
  /* `ignored` says the route was drawn without bends it was given — see
     dropIgnoredBends, which takes such bends out when an edit settles. */
  return { d, angleDeg: endAngleDeg(pts), pts, ignored };
}
// ports is {p1, p2, lane} from resolvePorts(); when absent, fall back to
// the automatic sides at each side's midpoint.
function routeEdge(a,b,style,ports){
  let p1, p2, lane = 0;
  if(ports){ p1 = ports.p1; p2 = ports.p2; lane = ports.lane || 0; }
  else {
    const sides = autoSides(a,b);
    p1 = portOnSide(a, sides.from, 0, 1);
    p2 = portOnSide(b, sides.to, 0, 1);
  }
  return pathFromPorts(p1,p2,style,new Set([a.id,b.id]),lane);
}

/* Port assignment for every lineage in one pass: side (saved fromSide/toSide or
   the geometric guess), then position. Ports on a side are ordered by where
   their far ends lie, so fans do not cross; spacing is (i+1)/(count+1). */
/* `sideOverrides`: edge -> {fromSide, toSide} decided elsewhere (a merge's
   lineages), counted when spacing. */
/* A connector sent to the side a callout's leader uses moves to the next best
   side. */
const SIDE_FALLBACK = {top:['bottom','right','left'], bottom:['top','right','left'],
                       left:['right','top','bottom'], right:['left','top','bottom']};
function avoidLeaderSide(n, side){
  if(!isCalloutNode(n)) return side;
  const taken = calloutLeaderSide(n);
  if(!taken || taken !== side) return side;
  return (SIDE_FALLBACK[side] || [])[0] || side;
}
function sideWithPorts(n, side, other){
  const fixed = n && n.ports;
  if(!fixed || fixed[side]) return side;
  const cx = n.x + n.w / 2, cy = n.y + n.h / 2;
  const ox = other.x + other.w / 2 - cx, oy = other.y + other.h / 2 - cy;
  const normal = {top: [0, -1], right: [1, 0], bottom: [0, 1], left: [-1, 0]};
  let best = side, bestDot = -Infinity;
  PORT_SIDES.forEach(k=>{
    if(!fixed[k]) return;
    const d = normal[k][0] * ox + normal[k][1] * oy;
    if(d > bestDot){ bestDot = d; best = k; }
  });
  return best;
}
/* The entry's own port on `side` nearest a point, of those this border may
   take, or null if that side's ports are not fixed or all are taken elsewhere. */
function ownPortOnSide(n, side, w, ring){
  const k = n && n.ports && n.ports[side];
  if(!k || !w) return null;
  let best = null, d = Infinity;
  for(let i = 0; i < k; i++){
    if(!ownPortOpen(n, side, i, ring || 0)) continue;
    const p = portOnSide(n, side, i, k, ring || 0);
    const q = Math.hypot(p.x - w.x, p.y - w.y);
    if(q < d){ d = q; best = i; }
  }
  return best;
}
/* A fixed port is one place on its side, whichever border meets it: a
   connector on one border closes it on the others. Filled each pass from the
   seats drawn (hideTakenOwnPorts): key "side-i" -> [{ring, edge}]. */
var ownPortsTaken = new Map();
function ownPortOpen(n, side, i, ring, edgeKey){
  const t = n && (ownPortsTaken.get(n.id) || new Map()).get(side + '-' + i);
  return !t || t.every(x=> x.ring === ring || (edgeKey && x.edge === edgeKey));
}
function resolvePorts(edgesList, sideOverrides){
  const ends = [];   // one entry per edge end
  edgesList.forEach(e=>{
    const a = nodes.get(e.from), b = nodes.get(e.to);
    if(!a || !b) return;
    const style = edgeStyleFor(e.from, e.to);
    const auto = autoSides(a,b);
    const over = sideOverrides && sideOverrides.get(e);
    /* A hand-bent connector takes its sides from its bends, not the geometric
       guess, which flips as entries move. */
    const bendChain = usableHandBends(style, a, b);
    const firstBend = bendChain[0], lastBend = bendChain[bendChain.length - 1];
    /* Better still, the sides are stored with the bends (bendSides); older
       charts fall back on reading them. */
    const pinned = style.bendSides && handBends(style).length;
    const autoFrom = pinned ? style.bendSides[0]
      : firstBend ? sideFacing(a, firstBend.x, firstBend.y) : auto.from;
    const autoTo = pinned ? style.bendSides[1]
      : lastBend ? sideFacing(b, lastBend.x, lastBend.y) : auto.to;
    let fromSide = (over && over.fromSide) || style.fromSide || autoFrom;
    let toSide = (over && over.toSide) || style.toSide || autoTo;
    /* …but never the side a callout's own leader already occupies. */
    fromSide = avoidLeaderSide(a, fromSide);
    toSide = avoidLeaderSide(b, toSide);
    /* An entry with its ports fixed is met only on a side that has one:
       a side with none gives way to the side with ports that best faces
       the other end. */
    fromSide = sideWithPorts(a, fromSide, b);
    toSide = sideWithPorts(b, toSide, a);
    ends.push({edge:e, end:'from', nodeId:e.from, node:a, side:fromSide, ring:style.fromRing, port:style.fromPort,
               other:b, merged: !!over});
    ends.push({edge:e, end:'to',   nodeId:e.to,   node:b, side:toSide,   ring:style.toRing,   port:style.toPort,   other:a});
  });

  /* One spacing family per side, across all rings, so connectors on different
     rings of one edge do not overlap. */
  const groups = new Map();  // "nodeId|side" -> [end, ...]
  ends.forEach(en=>{
    // A connector drawn again from an entry ("A~~2") is one more on A's side.
    const key = baseIdOf(en.nodeId) + '|' + en.side;
    if(!groups.has(key)) groups.set(key, []);
    groups.get(key).push(en);
  });

  const result = new Map();  // edge -> {p1, p2, lane}
  groups.forEach(list=>{
    // Ordered by the far node's x on a top/bottom side, by its y on a
    // left/right side.
    const byX = sideIsVertical(list[0].side);
    list.sort((m1,m2)=> byX
      ? (m1.other.x+m1.other.w/2) - (m2.other.x+m2.other.w/2)
      : (m1.other.y+m1.other.h/2) - (m2.other.y+m2.other.h/2));
    const seat = (en, i, count)=>{
      const p = portOnSide(en.node, en.side, i, count, en.ring||0);
      if(!result.has(en.edge)) result.set(en.edge, {lane:0});
      const rec = result.get(en.edge);
      if(en.end==='from'){ rec.p1 = p; }
      else { rec.p2 = p; rec.toSide = en.side; rec.toRing = en.ring||0; }
      // Index on the busier side becomes the lane offset, so connectors leaving
      // a crowded side bend on their own mid-lines.
      rec.lane = Math.max(rec.lane, i*12);
    };
    /* A lineage feeding a merge leaves by the middle of its side (shared about
       the middle if several). */
    const mergedEnds = list.filter(en=> en.merged);
    const plainEnds = list.filter(en=> !en.merged);
    /* Every connector on a side of a split meets it at the middle: one line
       forking. */
    const fixed = list[0].node.ports;
    if(fixed){
      /* Fixed ports: connectors spread over them in order, sharing when there
         are more connectors than ports. */
      /* An end put on a port by hand (fromPort/toPort) keeps it; the rest share
         what is left. */
      const k = fixed[list[0].side] || 1;
      const pinned = new Map();
      /* Two put on one port by hand share it. */
      list.forEach(en=>{ if(Number.isInteger(en.port) && en.port < k) pinned.set(en, en.port); });
      pinned.forEach((i, en)=> seat(en, i, k));
      const rest = list.filter(en=> !pinned.has(en));
      const open = [...Array(k).keys()].filter(i=> ![...pinned.values()].includes(i));
      const slots = open.length ? open : [...Array(k).keys()];
      const q = slots.length, m = rest.length;
      rest.forEach((en, j)=> seat(en, slots[m === 1 ? Math.floor((q - 1) / 2)
        : m <= q ? Math.round(j * (q - 1) / (m - 1)) : Math.min(q - 1, Math.floor(j * q / m))], k));
    } else if(isSplitNode(list[0].node)){
      list.forEach(en=> seat(en, 0, 1));
    } else if(mergedEnds.length && plainEnds.length){
      const total = list.length;
      const outward = [...Array(total).keys()]
        .sort((p,q)=> Math.abs((q+1)/(total+1) - 0.5) - Math.abs((p+1)/(total+1) - 0.5));
      const slots = outward.slice(0, plainEnds.length).sort((p,q)=> p - q);
      plainEnds.forEach((en, k)=> seat(en, slots[k], total));
      mergedEnds.forEach((en, k)=> seat(en, k, mergedEnds.length));
    } else {
      list.forEach((en, i)=> seat(en, i, list.length));
    }
  });
  /* Ports are never moved to straighten a connector; steps are the route's
     problem. */
  return result;
}


// Archetype paint helpers: a filled box needs contrast-checked text; a merge
// (mergePainted) paints border and text with its lineages' gradient.
const svgDefs = document.getElementById('svgDefs');
// svgDefs holds what is made once. Connector defs go in edgeDefs (emptied by
// redrawEdges), entry defs in nodeDefs (emptied by each render), so neither
// pass deletes what the other uses.
const edgeDefs = el('g', {id:'edgeDefs'}, svgDefs);
/* Entry clips, cleared every render, so a stale clip with the same id never
   wins. */
const nodeDefs = el('g', {id:'nodeDefs'}, svgDefs);

