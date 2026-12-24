/* Orthogonal router. Each connector is routed between two stub points pushed
   STUB out of its ports, so it always meets an entry head-on. Candidate
   polylines are scored (node overlap, shared lanes, bends, length) and the
   cheapest wins; routed segments are registered so later connectors steer
   around them. */
const STUB = 18;               // how far a connector runs straight out of its port
/* The least gap that can hold a connector. Narrower, autoSides routes around
   the outside; measured: 26 still draws a step, 24 brings the wrap back. */
const MIN_SIDE_GAP = 26;
/* The least run into an entry that carries a head and turns before it: head,
   corner, and a head's length of line between. */
const ARROW_LEG = 2 * 9.5 + 6;   // 2 × ARROW_LEN + EDGE_CORNER_R
const Z_GAP = STUB + ARROW_LEG;
const PENALTY_NODE = 1000;     // crossing a node box: never acceptable if avoidable
const PENALTY_OVERLAP = 240;   // sharing a lane with an already-drawn connector
const PENALTY_BEND = 22;       // each extra corner
/* Crossing a connector already drawn: worth a short detour, about two
   corners and some length, when one is on offer. */
const PENALTY_CROSS = 60;

// Segments of every connector routed in this pass; cleared by redrawEdges().
let routedSegments = [];
/* …filed by orientation and the line they lie on, in bands wider than
   OVERLAP_TOL, so scorePath asks a candidate only about segments that could
   share its line. Same score, same routes, not quadratic. */
const ROUTED_BAND = 8;
/* …and along the line in chunks, so a candidate reads only the stretch it
   covers. Segments too long to chunk are kept aside and always read. */
const ROUTED_CHUNK = 256, ROUTED_MAX_CHUNKS = 4096;
let routedByLine = {v: new Map(), h: new Map(), wide: []};
let routedAsk = 0;
function resetRoutedSegments(){ routedSegments = []; routedByLine = {v: new Map(), h: new Map(), wide: []}; }
function routedLineOf(seg){
  const vert = Math.abs(seg.x1-seg.x2) < 0.5, horz = Math.abs(seg.y1-seg.y2) < 0.5;
  if(vert === horz) return null;    // a point, or a slant: overlaps nothing
  return vert ? {map: 'v', at: seg.x1, lo: Math.min(seg.y1, seg.y2), hi: Math.max(seg.y1, seg.y2)}
              : {map: 'h', at: seg.y1, lo: Math.min(seg.x1, seg.x2), hi: Math.max(seg.x1, seg.x2)};
}
function routedChunks(line){
  const c0 = Math.floor(line.lo / ROUTED_CHUNK), c1 = Math.floor(line.hi / ROUTED_CHUNK);
  return (Number.isFinite(c0) && Number.isFinite(c1) && c1 - c0 < ROUTED_MAX_CHUNKS) ? [c0, c1] : null;
}
function registerRoutedSegments(pts){
  for(let i=0;i<pts.length-1;i++){
    const seg = {x1:pts[i].x, y1:pts[i].y, x2:pts[i+1].x, y2:pts[i+1].y};
    routedSegments.push(seg);
    const line = routedLineOf(seg);
    if(!line) continue;
    const chunks = routedChunks(line);
    if(!chunks){ routedByLine.wide.push(seg); continue; }
    const band = Math.floor(line.at / ROUTED_BAND), map = routedByLine[line.map];
    if(!map.has(band)) map.set(band, new Map());
    const along = map.get(band);
    for(let c = chunks[0]; c <= chunks[1]; c++){
      if(!along.has(c)) along.set(c, []);
      along.get(c).push(seg);
    }
  }
}
// Every routed segment that could share a line with this one, once each.
function routedNear(seg, visit){
  const line = routedLineOf(seg);
  if(!line) return;
  const ask = ++routedAsk;
  const once = other=>{ if(other.asked !== ask){ other.asked = ask; visit(other); } };
  routedByLine.wide.forEach(once);
  const chunks = routedChunks(line);
  const map = routedByLine[line.map];
  const lo = Math.floor((line.at - OVERLAP_TOL) / ROUTED_BAND);
  const hi = Math.floor((line.at + OVERLAP_TOL) / ROUTED_BAND);
  for(let band = lo; band <= hi; band++){
    const along = map.get(band);
    if(!along) continue;
    if(!chunks){ along.forEach(list=> list.forEach(once)); continue; }
    for(let c = chunks[0]; c <= chunks[1]; c++){
      const list = along.get(c);
      if(list) list.forEach(once);
    }
  }
}
/* Every routed segment at right angles to this one that it crosses inside
   both, not where either ends. */
const CROSS_CLEAR = 2, ROUTED_MAX_BANDS = 1024;
function routedAcross(seg, visit){
  const line = routedLineOf(seg);
  if(!line) return;
  const ask = ++routedAsk;
  const crosses = o=>{
    if(o.asked === ask) return;
    o.asked = ask;
    const other = routedLineOf(o);
    if(!other || other.map === line.map) return;
    if(other.at > line.lo + CROSS_CLEAR && other.at < line.hi - CROSS_CLEAR &&
       line.at > other.lo + CROSS_CLEAR && line.at < other.hi - CROSS_CLEAR) visit(o);
  };
  routedByLine.wide.forEach(crosses);
  const map = routedByLine[line.map === 'h' ? 'v' : 'h'];
  const b0 = Math.floor(line.lo / ROUTED_BAND), b1 = Math.floor(line.hi / ROUTED_BAND);
  const c = Math.floor(line.at / ROUTED_CHUNK);
  if(!(b1 - b0 < ROUTED_MAX_BANDS)){
    map.forEach(along=> along.forEach(list=> list.forEach(crosses)));
    return;
  }
  for(let band = b0; band <= b1; band++){
    const along = map.get(band);
    const list = along && along.get(c);
    if(list) list.forEach(crosses);
  }
}
// Two axis-aligned segments overlap when collinear with a shared stretch: they
// would read as one thick line. Crossing at right angles is fine.
const OVERLAP_TOL = 3;
function segmentsOverlap(a, b){
  const aVert = Math.abs(a.x1-a.x2) < 0.5, bVert = Math.abs(b.x1-b.x2) < 0.5;
  const aHorz = Math.abs(a.y1-a.y2) < 0.5, bHorz = Math.abs(b.y1-b.y2) < 0.5;
  if(aVert && bVert){
    if(Math.abs(a.x1-b.x1) > OVERLAP_TOL) return 0;
    const lo = Math.max(Math.min(a.y1,a.y2), Math.min(b.y1,b.y2));
    const hi = Math.min(Math.max(a.y1,a.y2), Math.max(b.y1,b.y2));
    return Math.max(0, hi-lo);
  }
  if(aHorz && bHorz){
    if(Math.abs(a.y1-b.y1) > OVERLAP_TOL) return 0;
    const lo = Math.max(Math.min(a.x1,a.x2), Math.min(b.x1,b.x2));
    const hi = Math.min(Math.max(a.x1,a.x2), Math.max(b.x1,b.x2));
    return Math.max(0, hi-lo);
  }
  return 0;
}
function pathLength(pts){
  let t=0;
  for(let i=0;i<pts.length-1;i++) t += Math.abs(pts[i+1].x-pts[i].x) + Math.abs(pts[i+1].y-pts[i].y);
  return t;
}
function countBends(pts){
  let bends = 0;
  for(let i=1;i<pts.length-1;i++){
    const inVert = Math.abs(pts[i].x-pts[i-1].x) < 0.5;
    const outVert = Math.abs(pts[i+1].x-pts[i].x) < 0.5;
    if(inVert !== outVert) bends++;
  }
  return bends;
}
function scorePath(pts, obstacles){
  let score = pathLength(pts) + countBends(pts)*PENALTY_BEND;
  for(let i=0;i<pts.length-1;i++){
    const a=pts[i], b=pts[i+1];
    obstaclesNear(obstacles, a.x, a.y, b.x, b.y, rect=>{
      if(segIntersectsRect(a.x,a.y,b.x,b.y,rect)) score += PENALTY_NODE;
    });
    const seg = {x1:a.x,y1:a.y,x2:b.x,y2:b.y};
    routedNear(seg, other=>{
      const shared = segmentsOverlap(seg, other);
      if(shared > 8) score += PENALTY_OVERLAP;
    });
    routedAcross(seg, ()=>{ score += PENALTY_CROSS; });
  }
  return score;
}
// Drops repeated points and collinear middles, so bend counting and the corner
// renderer see a clean polyline.
function tidyPoints(pts){
  const out = [];
  for(const p of pts){
    const last = out[out.length-1];
    if(last && !p.keep && Math.abs(last.x-p.x)<0.5 && Math.abs(last.y-p.y)<0.5) continue;
    out.push({x:p.x, y:p.y, side:p.side, ring:p.ring, keep:p.keep, owner:p.owner});
  }
  // Stub points stay: the clearance check finds the port-to-stub segments by
  // position.
  for(let i=1;i<out.length-1;i++){
    if(out[i].keep) continue;
    const a=out[i-1], b=out[i], c=out[i+1];
    const abVert = Math.abs(a.x-b.x)<0.5, bcVert = Math.abs(b.x-c.x)<0.5;
    const abHorz = Math.abs(a.y-b.y)<0.5, bcHorz = Math.abs(b.y-c.y)<0.5;
    if((abVert && bcVert) || (abHorz && bcHorz)){ out.splice(i,1); i--; }
  }
  return out;
}
/* A route ends on the border it meets. On a rippled (pocket) border the end
   moves along the port's normal (sinkEnds), which keeps the route square. */
/* How far a headless line goes past the ripple, under the entry's fill, so it
   never stops just short. */
const POCKET_BITE = 1.5;
/* The ripple's real amplitude (a cubic reaches 3/4 of its control points),
   which anything clearing the wave is measured against. */
const POCKET_DEEP = POCKET_AMP;
/* How far under an outer ring a headless line is carried; hidden by the ring's
   own 1.6 stroke. */
const POCKET_UNDERLAP = 0.7;
/* Half a connector's stroke (`.edge.struct` in style.css). */
const EDGE_HALF = 0.8, EDGE_DBL_HALF = DOUBLE_BAND_W / 2;
/* Half an entry border's stroke. */
const BORDER_HALF = 0.8;
/* Where a headless line stops on an open (outer) rippled ring: see sinkEnds. */
function openRingEnd(port){
  const n = nodes.get(port.owner);
  const prof = n && borderProfileOf(n, port.ring || 0);
  if(!prof || prof.structural) return (port.drop || 0) - POCKET_UNDERLAP;
  const half = port.lineHalf || EDGE_HALF;
  const vert = sideIsVertical(port.side);
  let hi = -Infinity;
  for(let k = -4; k <= 4; k++){
    const u = half * k / 4;
    const o = vert ? prof.offsetAt(port.side, port.x + u, port.y)
                   : prof.offsetAt(port.side, port.x, port.y + u);
    if(o > hi) hi = o;
  }
  return hi - BORDER_HALF;
}
function sinkEnds(pts, p1, p2){
  if(!pts || pts.length < 2) return pts;
  const out = pts.map(q=> ({...q}));
  const put = (idx, port)=>{
    const nrm = port && SIDE_OUT[port.side];
    if(!nrm) return;
    /* A head goes on the wave at its own point; a headless line goes inside it,
       under the fill, so no phase of the ripple leaves it short. */
    /* Only ring 0 has a fill. On outer rings a headless line stops just under
       the border's stroke, or it shows in the gap between rings. */
    /* Both are read off the drawn border (pocketOutline). A border that does
       not wander needs neither. */
    /* A head meets the border at its own point; the entry's outline clips what
       crosses the wave (outsideClipId). */
    /* On an open ring the end is placed from the highest wave point under the
       line's whole width, so the square end's low corner stays inside the
       stroke. */
    let off;
    if(port.head) off = port.drop || 0;
    else if(port.band > 0 && (port.ring || 0) > 0){
      off = openRingEnd(port);
    } else {
      off = (port.drop || 0) - (port.band > 0 ? POCKET_BITE : 0);
    }
    if(!off) return;
    out[idx] = Object.assign({}, out[idx],
      {x: out[idx].x + nrm[0]*off, y: out[idx].y + nrm[1]*off});
  };
  put(0, p1); put(out.length-1, p2);
  return out;
}
/* Repair pass: every segment runs along an axis, so no diagonal reaches the
   paper. A diagonal pair becomes two segments, ordered so the line still leaves
   and arrives along the ports' normals. */
/* A run off true by a unit or less is levelled by sliding an end along its
   neighbouring run; the ports never move. */
function levelSlivers(pts){
  if(!pts || pts.length < 3) return pts;
  const out = pts.map(q=> ({...q}));
  const last = out.length - 1;
  for(let i = 1; i <= last; i++){
    const a = out[i-1], b = out[i];
    const dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y);
    for(const [off, along, key, other] of [[dy, dx, 'y', 'x'], [dx, dy, 'x', 'y']]){
      if(!(off > 0.01 && off <= 1 && along > off * 4)) continue;
      // b can slide if its next run is square to this one (shares `other`).
      if(i < last && Math.abs(out[i+1][other] - b[other]) < 0.01){ b[key] = a[key]; break; }
      // …or a can, if its previous run is.
      if(i - 1 > 0 && Math.abs(out[i-2][other] - a[other]) < 0.01){ a[key] = b[key]; break; }
    }
  }
  return out;
}
function squareUp(pts, p1, p2){
  if(!pts || pts.length < 2) return pts;
  const vert = (side)=> side === 'top' || side === 'bottom';
  const out = [pts[0]];
  for(let i = 1; i < pts.length; i++){
    const a = out[out.length-1], b = pts[i];
    const dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y);
    if(dx > 0.5 && dy > 0.5){
      let cameVert;
      if(i === 1 && p1 && p1.side) cameVert = vert(p1.side);
      else if(i === pts.length-1 && p2 && p2.side) cameVert = !vert(p2.side);
      else {
        const prev = out[out.length-2];
        cameVert = prev ? Math.abs(prev.x - a.x) < 0.5 : dy >= dx;
      }
      out.push(cameVert ? {x:a.x, y:b.y} : {x:b.x, y:a.y});
    }
    out.push(b);
  }
  return out;
}
// Every reasonable way to join two stubs; the scoring picks.
/* How far past its run-out a connector turns on an open run: near the source,
   so a drag lengthens the far leg instead of sliding the corner. Short runs use
   the midpoint. */
const ELBOW_LEAD = 34;
/* Where each connector's crossbar was last drawn. Offered first, so a drag
   lengthens a leg instead of moving the bar. Cleared with the model. */
function routeBarKey(p1, p2){
  if(!p1 || !p2 || !p1.owner || !p2.owner) return null;
  return `${p1.owner}\u0000${p1.side}\u0000${p2.owner}\u0000${p2.side}`;
}
/* The lane a four-point candidate runs through, if it has one. */
function barOfMid(mid){
  if(!mid || mid.length !== 2) return null;
  const a = mid[0], b = mid[1];
  if(Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) > 0.5) return {axis:'x', v:a.x};
  if(Math.abs(a.y - b.y) < 0.5 && Math.abs(a.x - b.x) > 0.5) return {axis:'y', v:a.y};
  return null;
}
function joinCandidates(s1, s2, extraLanes, remembered, hold){
  const mx = (s1.x+s2.x)/2, my = (s1.y+s2.y)/2;
  const list = [];
  /* For two facing ports, the step whose bar sits at the end of the source's
     run-out comes first (see orthPointsAvoiding). */
  if(hold === 'v') list.push([s1, {x:s2.x, y:s1.y}, s2]);
  else if(hold === 'h') list.push([s1, {x:s1.x, y:s2.y}, s2]);
  /* The remembered bar first, so it wins ties. */
  if(remembered){
    if(remembered.axis === 'x') list.push([s1, {x:remembered.v, y:s1.y}, {x:remembered.v, y:s2.y}, s2]);
    else list.push([s1, {x:s1.x, y:remembered.v}, {x:s2.x, y:remembered.v}, s2]);
  }
  /* Anchored bars before midpoint ones, so they win ties. */
  const dx = s2.x - s1.x, dy = s2.y - s1.y;
  if(Math.abs(dx) > ELBOW_LEAD*3){
    const ax = s1.x + Math.sign(dx)*ELBOW_LEAD;
    list.push([s1, {x:ax,y:s1.y}, {x:ax,y:s2.y}, s2]);
  }
  if(Math.abs(dy) > ELBOW_LEAD*3){
    const ay = s1.y + Math.sign(dy)*ELBOW_LEAD;
    list.push([s1, {x:s1.x,y:ay}, {x:s2.x,y:ay}, s2]);
  }
  /* The bar anchored to the far end too, for when the source is dragged.
     Offered second. */
  if(Math.abs(dx) > ELBOW_LEAD*3){
    const bx = s2.x - Math.sign(dx)*ELBOW_LEAD;
    list.push([s1, {x:bx,y:s1.y}, {x:bx,y:s2.y}, s2]);
  }
  if(Math.abs(dy) > ELBOW_LEAD*3){
    const by = s2.y - Math.sign(dy)*ELBOW_LEAD;
    list.push([s1, {x:s1.x,y:by}, {x:s2.x,y:by}, s2]);
  }
  list.push(
    [s1, {x:mx,y:s1.y}, {x:mx,y:s2.y}, s2],   // H–V–H through a vertical lane
    [s1, {x:s1.x,y:my}, {x:s2.x,y:my}, s2],   // V–H–V through a horizontal lane
    [s1, {x:s2.x,y:s1.y}, s2],                // single elbow, horizontal first
    [s1, {x:s1.x,y:s2.y}, s2]                 // single elbow, vertical first
  );
  // Offset lanes keep parallel connectors from merging into one line.
  (extraLanes||[]).forEach(off=>{
    list.push([s1, {x:mx+off,y:s1.y}, {x:mx+off,y:s2.y}, s2]);
    list.push([s1, {x:s1.x,y:my+off}, {x:s2.x,y:my+off}, s2]);
  });
  return list;
}
/* How far a connector runs straight out of its port before it may turn; shrinks
   with the room in front of the port, so close entries get a plain step, not a
   hook. */
/* As short as a lineage's run to a merge bar, so the two read alike. */
const STUB_MIN = AMALGAM_LEAD_MIN;
/* …and never shorter than the entry's extra border rings in front of the port. */
/* Extra border rings in front of a port; a pocket's ripple is not one. See
   stubLength. */
function portClearance(p){
  if(!p) return 0;
  const outside = Math.max(0, ((p.rings || 1) - 1) - (p.ring || 0));
  return outside * (p.step || RING_STEP);
}
function stubLength(p, other){
  /* Clear the rings, a corner and a head, so the line leaves, turns, then
     arrives. One plain border keeps the old minimum. */
  /* A ripple only widens the minimum if it is deeper than it. */
  const dec = portClearance(p);
  /* An end with a head needs a straight run of the head plus the corner behind
     it, or the head detaches from its line. */
  const headRoom = p.head ? ARROW_LEN + EDGE_CORNER_R : 0;
  /* …plus how far a port on a round entry sits inside the router's box
     (portOnSide). */
  const sunk = Math.max(0, p.sunk || 0);
  const floor = sunk + Math.max(headRoom,
    dec ? dec + EDGE_CORNER_R + ARROW_LEN : Math.max(STUB_MIN, dec + 1));
  if(!other) return Math.max(STUB, floor);
  const nrm = SIDE_NORMAL[p.side];
  if(!nrm) return Math.max(STUB, floor);
  /* Room is measured along the port's normal toward the other end. Ports facing
     away get the shortest run-out. */
  const room = (other.x - p.x) * nrm.x + (other.y - p.y) * nrm.y;
  if(room <= 0) return floor;
  return Math.max(floor, Math.min(STUB, room / 2.4));
}
function stubPoint(p, other){
  const nrm = SIDE_NORMAL[p.side] || {x:0,y:0};
  // A port may name its own run-out (the merge bar does).
  const len = (typeof p.stub === 'number') ? p.stub : stubLength(p, other);
  return {x: p.x + nrm.x*len, y: p.y + nrm.y*len, keep: true};
}

