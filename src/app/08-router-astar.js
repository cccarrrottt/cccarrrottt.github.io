/* Fallback routing: A* over a lattice of the interesting coordinates (obstacle
   margins and endpoints), for arrangements the stock two-bend shapes cannot
   solve. Any clear orthogonal path deforms onto this grid, so it finds a route
   whenever one exists. */
const LATTICE_MARGIN = 14;      // clearance kept around each obstacle
const LATTICE_TURN_COST = 30;   // how much a corner costs, in path-length units
const LATTICE_MAX = 46;         // cap per axis, so the search can't blow up

/* `must`: coordinates thinning may not drop (the endpoints, which the search
   looks up by value). */
function uniqSorted(values, limit, must){
  const out = Array.from(new Set(values.map(v=>Math.round(v)))).sort((a,b)=>a-b);
  if(out.length <= limit) return out;
  // Too many lines: keep the ends and thin the middle evenly rather than
  // truncating one side of the chart away.
  const step = out.length/limit, kept = [];
  for(let i=0;i<limit;i++) kept.push(out[Math.floor(i*step)]);
  kept[kept.length-1] = out[out.length-1];
  (must || []).forEach(v=> kept.push(Math.round(v)));
  return Array.from(new Set(kept)).sort((a,b)=>a-b);
}
function pointInsideAny(x, y, obstacles){
  for(const r of obstacles){
    if(x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1) return true;
  }
  return false;
}
function segmentBlocked(x1, y1, x2, y2, obstacles){
  for(const r of obstacles){
    if(segIntersectsRect(x1,y1,x2,y2,r)) return true;
  }
  return false;
}
// s1/s2 are the stub points; the returned polyline runs between them.
/* How far outside the endpoints' box an obstacle still matters. */
const LATTICE_CORRIDOR = 240;
function latticeRoute(s1, s2, allObstacles, endNormal){
  /* Only boxes near this pair feed the lattice, so its capped budget
     (LATTICE_MAX) goes where the route is. */
  const lo = {x: Math.min(s1.x, s2.x) - LATTICE_CORRIDOR, y: Math.min(s1.y, s2.y) - LATTICE_CORRIDOR};
  const hi = {x: Math.max(s1.x, s2.x) + LATTICE_CORRIDOR, y: Math.max(s1.y, s2.y) + LATTICE_CORRIDOR};
  const obstacles = allObstacles.filter(r=>
    r.x1 >= lo.x && r.x0 <= hi.x && r.y1 >= lo.y && r.y0 <= hi.y);

  const xs = [s1.x, s2.x], ys = [s1.y, s2.y];
  obstacles.forEach(r=>{
    xs.push(r.x0 - LATTICE_MARGIN, r.x1 + LATTICE_MARGIN);
    ys.push(r.y0 - LATTICE_MARGIN, r.y1 + LATTICE_MARGIN);
  });
  // A corridor midway between the two endpoints on each axis gives the
  // search a natural lane to use when it has to go the long way round.
  xs.push((s1.x+s2.x)/2); ys.push((s1.y+s2.y)/2);
  const X = uniqSorted(xs, LATTICE_MAX, [s1.x, s2.x]);
  const Y = uniqSorted(ys, LATTICE_MAX, [s1.y, s2.y]);
  const xi = new Map(X.map((v,i)=>[v,i])), yi = new Map(Y.map((v,i)=>[v,i]));
  const startX = xi.get(Math.round(s1.x)), startY = yi.get(Math.round(s1.y));
  const goalX  = xi.get(Math.round(s2.x)), goalY  = yi.get(Math.round(s2.y));
  if(startX===undefined || startY===undefined || goalX===undefined || goalY===undefined) return null;

  const W = X.length, H = Y.length;
  const blocked = new Uint8Array(W*H);
  for(let i=0;i<W;i++) for(let j=0;j<H;j++){
    if(pointInsideAny(X[i], Y[j], obstacles)) blocked[j*W+i] = 1;
  }
  const idx = (i,j)=> j*W+i;
  const startI = idx(startX,startY), goalI = idx(goalX,goalY);
  blocked[startI] = 0; blocked[goalI] = 0;

  const dist = new Float64Array(W*H).fill(Infinity);
  const prev = new Int32Array(W*H).fill(-1);
  const dirOf = new Int8Array(W*H).fill(-1);   // 0 = arrived horizontally, 1 = vertically
  const seen = new Uint8Array(W*H);
  dist[startI] = 0;
  const heuristic = (i,j)=> Math.abs(X[i]-X[goalX]) + Math.abs(Y[j]-Y[goalY]);

  /* The frontier as a binary heap. Stale entries are left in and skipped when
     they surface; routes are unchanged. */
  /* Room for each cell pushed once per improving neighbour (four). */
  const heapCap = W*H*4 + 8;
  const heapK = new Int32Array(heapCap);
  const heapF = new Float64Array(heapCap);
  let heapN = 0;
  function heapPush(k, f){
    if(heapN >= heapK.length) return;          // the heap is sized for the worst case
    let i = heapN++;
    heapK[i] = k; heapF[i] = f;
    while(i > 0){
      const parent = (i-1) >> 1;
      if(heapF[parent] <= heapF[i]) break;
      const tk = heapK[parent], tf = heapF[parent];
      heapK[parent] = heapK[i]; heapF[parent] = heapF[i];
      heapK[i] = tk; heapF[i] = tf;
      i = parent;
    }
  }
  function heapPop(){
    if(!heapN) return -1;
    const top = heapK[0];
    heapN--;
    if(heapN){
      heapK[0] = heapK[heapN]; heapF[0] = heapF[heapN];
      let i = 0;
      for(;;){
        const l = i*2+1, r = l+1;
        let m = i;
        if(l < heapN && heapF[l] < heapF[m]) m = l;
        if(r < heapN && heapF[r] < heapF[m]) m = r;
        if(m === i) break;
        const tk = heapK[m], tf = heapF[m];
        heapK[m] = heapK[i]; heapF[m] = heapF[i];
        heapK[i] = tk; heapF[i] = tf;
        i = m;
      }
    }
    return top;
  }
  heapPush(startI, heuristic(startX, startY));

  for(;;){
    let best = -1;
    while(heapN){
      const k = heapPop();
      if(!seen[k]){ best = k; break; }
    }
    if(best === -1) return null;
    if(best === goalI) break;
    seen[best] = 1;
    const bi = best%W, bj = (best-bi)/W;
    const neighbours = [[bi-1,bj,0],[bi+1,bj,0],[bi,bj-1,1],[bi,bj+1,1]];
    for(const [ni,nj,ndir] of neighbours){
      if(ni<0||nj<0||ni>=W||nj>=H) continue;
      const nk = idx(ni,nj);
      if(blocked[nk] || seen[nk]) continue;
      if(segmentBlocked(X[bi],Y[bj],X[ni],Y[nj],obstacles)) continue;
      const step = Math.abs(X[ni]-X[bi]) + Math.abs(Y[nj]-Y[bj]);
      const turn = (dirOf[best]!==-1 && dirOf[best]!==ndir) ? LATTICE_TURN_COST : 0;
      const nd = dist[best] + step + turn;
      if(nd < dist[nk]){
        dist[nk] = nd; prev[nk] = best; dirOf[nk] = ndir;
        heapPush(nk, nd + heuristic(ni, nj));
      }
    }
  }
  const path = [];
  for(let k = goalI; k !== -1; k = prev[k]){
    const i = k%W, j = (k-i)/W;
    path.push({x:X[i], y:Y[j]});
    if(k === startI) break;
  }
  path.reverse();
  if(!path.length) return null;
  /* Lattice lines standing for the ends are put back on their true (possibly
     half-unit) coordinates, or the first corner kinks. */
  path[0] = {x: s1.x, y: s1.y};
  if(path.length > 1) path[path.length-1] = {x: s2.x, y: s2.y};
  const n = path.length;
  // Inward from each end, every lattice line within a unit of its
  // neighbour is taken to BE its neighbour's line.
  for(let i = 1; i < n - 1; i++){
    if(Math.abs(path[i].x - path[i-1].x) < 1) path[i].x = path[i-1].x;
    if(Math.abs(path[i].y - path[i-1].y) < 1) path[i].y = path[i-1].y;
  }
  for(let i = n - 2; i > 0; i--){
    const q = path[i], r = path[i+1];
    const slant = Math.abs(q.x - r.x) > 0.01 && Math.abs(q.y - r.y) > 0.01;
    if(!slant) continue;
    if(Math.abs(q.x - r.x) < 1) q.x = r.x;
    else if(Math.abs(q.y - r.y) < 1) q.y = r.y;
  }
  /* Two ends less than a unit out of line: the far run-out is adjusted along
     its normal instead of drawing a slant. */
  if(n === 2 && endNormal){
    const a = path[0], b = path[1];
    if(endNormal.y && Math.abs(a.y - b.y) < 1 && Math.abs(a.x - b.x) > 1) b.y = a.y;
    if(endNormal.x && Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) > 1) b.x = a.x;
  }
  return path;
}

// Clearance in two parts: the port-to-stub legs are checked against other nodes
// only; everything between against every node, the two endpoints included, so a
// route cannot tunnel through its own target.
/* An end's own leg may touch its own entry but not the far one (shrunk by a
   pixel, so arriving is not crossing). */
function crossesFarEntry(a, b, owner){
  const n = owner && nodes.get(owner);
  if(!n) return false;
  return segIntersectsRect(a.x, a.y, b.x, b.y, {x0: n.x + 1, y0: n.y + 1, x1: n.x + n.w - 1, y1: n.y + n.h - 1});
}
function pathClearParts(pts, midObstacles, endObstacles){
  for(let i=0;i<pts.length-1;i++){
    const a = pts[i], b = pts[i+1];
    const isEnd = (i === 0 || i === pts.length-2);
    const rects = isEnd ? endObstacles : midObstacles;
    if(isEnd && pts.length > 2){
      const p1 = pts[0], p2 = pts[pts.length-1];
      if(i === 0 && p2.owner !== p1.owner && crossesFarEntry(a, b, p2.owner)) return false;
      if(i === pts.length-2 && p1.owner !== p2.owner && crossesFarEntry(a, b, p1.owner)) return false;
    }
    let hit = false;
    obstaclesNear(rects, a.x, a.y, b.x, b.y, rect=>{
      if(segIntersectsRect(a.x,a.y,b.x,b.y,rect)){ hit = true; return false; }
    });
    if(hit) return false;
  }
  return true;
}

/* Which way a segment runs, or nothing if it runs both ways at once. */
function segDir(a, b){
  const dx = b.x - a.x, dy = b.y - a.y;
  if(Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return null;
  if(Math.abs(dx) < 0.5) return {x:0, y: dy > 0 ? 1 : -1};
  if(Math.abs(dy) < 0.5) return {x: dx > 0 ? 1 : -1, y:0};
  return null;
}
function isOrthPath(pts){
  for(let i = 0; i < pts.length - 1; i++) if(!segDir(pts[i], pts[i+1])) return false;
  return true;
}
/* Ends always leave and arrive square to their sides; a simplification may not
   turn the last leg. */
function sameEndDirs(a, b){
  const a0 = segDir(a[0], a[1]), b0 = segDir(b[0], b[1]);
  const a1 = segDir(a[a.length-2], a[a.length-1]);
  const b1 = segDir(b[b.length-2], b[b.length-1]);
  if(!a0 || !b0 || !a1 || !b1) return false;
  return a0.x === b0.x && a0.y === b0.y && a1.x === b1.x && a1.y === b1.y;
}
/* Removes needless bends: the lattice answers with staircases. Three segments
   are replaced by two while the route stays clear and keeps its ends, until
   nothing collapses. */
function straightenOrth(pts, ok){
  if(!pts || pts.length < 5) return pts;
  let cur = pts;
  for(let pass = 0; pass < 8; pass++){
    let changed = false;
    for(let i = 0; i + 3 < cur.length && !changed; i++){
      const A = cur[i], D = cur[i+3];
      for(const mid of [{x:A.x, y:D.y}, {x:D.x, y:A.y}]){
        const cand = tidyPoints(cur.slice(0, i+1).concat([mid], cur.slice(i+3)));
        if(cand.length >= cur.length) continue;
        if(!isOrthPath(cand) || !sameEndDirs(cand, pts)) continue;
        if(!ok(cand)) continue;
        cur = cand; changed = true; break;
      }
    }
    if(!changed) break;
  }
  return cur;
}
function orthPointsAvoiding(p1, p2, excludeIds, lane, curve){
  const endObstacles = obstacleRects(excludeIds);   // everything but the two endpoints
  const midObstacles = obstacleRects(null);         // every node, endpoints included
  let s1 = stubPoint(p1, p2), s2 = stubPoint(p2, p1);
  /* The far end's stretch must hold the head, its corner and some line
     (ARROW_LEG), whether or not the head is on, so toggling a head moves no
     line. */
  const arrowRunOut = (p, other)=>{
    if(typeof p.stub === 'number') return p.stub;
    return Math.max(stubLength(p, other), ARROW_LEG);
  };
  /* Facing ports across a gap too narrow for such a step go round instead. Not
     for collinear ports or curves. */
  let goRound = false;
  {
    const f1 = SIDE_NORMAL[p1.side], f2 = SIDE_NORMAL[p2.side];
    if(!curve && f1 && f2 && f1.x === -f2.x && f1.y === -f2.y
       && typeof p1.stub !== 'number' && typeof p2.stub !== 'number'){
      const room = (p2.x - p1.x) * f1.x + (p2.y - p1.y) * f1.y;
      const across = Math.abs((p2.x - p1.x) * f1.y) + Math.abs((p2.y - p1.y) * f1.x);
      if(across > 0.5 && room > 0 && room < ARROW_LEG + STUB_MIN){
        goRound = true;
        const len = stubLength(p1, null);
        s1 = {x: p1.x + f1.x * len, y: p1.y + f1.y * len, keep: true};
      }
    }
  }
  {
    const n = SIDE_NORMAL[p2.side];
    const room = n ? (p1.x - p2.x) * n.x + (p1.y - p2.y) * n.y : 0;
    if(n && typeof p2.stub !== 'number' && (goRound || room <= 0 || room >= ARROW_LEG + STUB_MIN)){
      const len = goRound ? Math.max(stubLength(p2, null), ARROW_LEG) : arrowRunOut(p2, p1);
      s2 = {x: p2.x + n.x * len, y: p2.y + n.y * len, keep: true};
    }
  }
  /* Ports facing the same way share one run-out level, so the bridge is
     straight and neither end folds back; the shorter grows. */
  const n1 = SIDE_NORMAL[p1.side], n2 = SIDE_NORMAL[p2.side];
  if(n1 && n2 && n1.x === n2.x && n1.y === n2.y){
    /* The same level, not the same distance. */
    const proj = (q)=> q.x*n1.x + q.y*n1.y;
    /* Measured from the ports with a full run-out each: stubs shortened for
       facing ports must not set the level for same-facing ones. */
    const runOut = (p)=> (typeof p.stub === 'number') ? p.stub : p === p2 ? arrowRunOut(p, null) : stubLength(p, null);
    const lvl = Math.max(proj(p1) + runOut(p1), proj(p2) + runOut(p2));
    const put = (p)=>{
      const d = lvl - proj(p);
      return {x: p.x + n1.x*d, y: p.y + n1.y*d, keep: true};
    };
    const l1 = put(p1), l2 = put(p2);
    /* …unless the shared level is past the other entry; then each keeps its own
       and the route goes round. */
    /* …or past a third entry: the stretched run-out stops a run-out short of
       that box (or keeps its own if that is shorter). */
    const clipped = (p, l)=>{
      const full = Math.abs(proj(l) - proj(p));
      let room = full;
      obstaclesNear(endObstacles, p.x, p.y, l.x, l.y, rect=>{
        if(!segIntersectsRect(p.x, p.y, l.x, l.y, rect)) return;
        const face = n1.y > 0 ? rect.y0 - p.y : n1.y < 0 ? p.y - rect.y1
                   : n1.x > 0 ? rect.x0 - p.x : p.x - rect.x1;
        room = Math.min(room, face - 4);
      });
      if(room >= full) return l;
      if(room < runOut(p)) return null;
      return {x: p.x + n1.x*room, y: p.y + n1.y*room, keep: true};
    };
    if(!crossesFarEntry(p1, l1, p2.owner) && !crossesFarEntry(p2, l2, p1.owner)){
      const c1 = clipped(p1, l1), c2 = clipped(p2, l2);
      if(c1 && c2){ s1 = c1; s2 = c2; }
    }
  }
  /* Facing ports not in line: a step whose bar runs a full run-out from the
     source and stays there, so moving the far entry changes only the stretch
     with the head. If the gap is short, the head's stretch is served first. */
  /* A curve keeps the bar in the middle, where it can swing. */
  let hold = null;
  if(!curve && !goRound && n1 && n2 && n1.x === -n2.x && n1.y === -n2.y
     && typeof p1.stub !== 'number' && typeof p2.stub !== 'number'){
    const room = (p2.x - p1.x) * n1.x + (p2.y - p1.y) * n1.y;
    const across = Math.abs((p2.x - p1.x) * n1.y) + Math.abs((p2.y - p1.y) * n1.x);
    if(across > 0.5 && room > 0){
      const full = stubLength(p1, null);
      const len2 = stubLength(p2, p1);
      let lead = full;
      if(room - full < ARROW_LEG) lead = room - Math.max(len2, Math.min(ARROW_LEG, room - STUB_MIN));
      if(lead >= STUB_MIN - 1e-6){
        s1 = {x: p1.x + n1.x * lead, y: p1.y + n1.y * lead, keep: true};
        hold = sideIsVertical(p1.side) ? 'v' : 'h';
      }
    }
  }
  const lanes = [];
  if(lane) lanes.push(lane, -lane);
  // Clearance is compared first; the score only breaks ties between equally
  // clear candidates.
  let best = null, bestScore = Infinity, bestClear = false, bestMid = null;
  const consider = joins=>{
    for(const mid of joins){
      const pts = tidyPoints([p1, ...mid, p2]);
      /* When going round, a shape that steps across the gap after all is
         rejected. */
      if(goRound && headRunOf(unfoldEnds(pts, p1, p2)) < ARROW_LEG - 0.5) continue;
      const clear = pathClearParts(pts, midObstacles, endObstacles);
      if(bestClear && !clear) continue;
      const sc = scorePath(pts, endObstacles);
      if(clear && !bestClear){ bestClear = true; bestScore = sc; best = pts; bestMid = mid; continue; }
      /* Better by more than rounding; ties go to the earlier candidate. */
      if(sc < bestScore - 1e-6){ bestScore = sc; best = pts; bestMid = mid; }
    }
  };
  const barKey = routeBarKey(p1, p2);
  consider(joinCandidates(s1, s2, lanes, barKey ? routeBars.get(barKey) : null, hold));
  // The search runs only when no stock shape clears, against the full obstacle
  // set.
  if(!bestClear){
    const routed = latticeRoute(s1, s2, midObstacles, SIDE_NORMAL[p2.side]);
    if(routed){
      const pts = tidyPoints([p1, ...routed, p2]);
      // Taken whenever it clears, however bendy; then straightened
      // (straightenOrth).
      if(pathClearParts(pts, midObstacles, endObstacles)){
        best = straightenOrth(pts,
          cand=> pathClearParts(cand, midObstacles, endObstacles));
        bestClear = true;
      }
    }
  }
  /* A route from the search has no crossbar to remember. */
  if(barKey){
    const bar = barOfMid(bestMid);
    if(bar) routeBars.set(barKey, bar); else routeBars.delete(barKey);
  }
  return unfoldEnds(best || tidyPoints([p1, s1, s2, p2]), p1, p2);
}
/* How long the straight run into the far end is, through any points that
   only sit on it. */
function headRunOf(pts){
  let run = 0;
  for(let i = pts.length - 1; i > 0; i--){
    const b = pts[i], a = pts[i-1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if(i < pts.length - 1){
      const c = pts[i+1];
      const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
      const dot = (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y);
      if(Math.abs(cross) > 0.5 * len || dot <= 0) break;
    }
    run += len;
  }
  return run;
}
/* No end runs out past the level its route comes back to: the run-out is pulled
   back to that level, never inside its border (portClearance). */
function unfoldEnds(pts, p1, p2){
  if(!pts || pts.length < 3) return pts;
  const out = pts.map(q=> ({...q}));
  const fix = (iPort, iStub, iNext, port)=>{
    const a = out[iPort], bq = out[iStub], c = out[iNext];
    const nx = bq.x - a.x, ny = bq.y - a.y;
    const len = Math.hypot(nx, ny);
    if(len < 0.01) return;
    const ux2 = nx/len, uy2 = ny/len;
    const over = (bq.x - c.x)*ux2 + (bq.y - c.y)*uy2;
    if(over <= 0.01) return;
    /* …and never onto the port itself, or the run-out disappears and the line
       goes diagonal. */
    /* Facing ports closer than two run-outs share the gap, a couple of units
       each. */
    const facing = OPPOSITE_SIDE[p1.side] === p2.side &&
      ((p2.x - p1.x) * (SIDE_NORMAL[p1.side] || {x:0}).x + (p2.y - p1.y) * (SIDE_NORMAL[p1.side] || {y:0}).y) > 0;
    const floor = facing ? Math.min(Math.max(STUB_MIN, portClearance(port)), Math.max(2, portClearance(port) + 2))
                         : Math.max(STUB_MIN, portClearance(port));
    const pull = Math.min(over, Math.max(0, len - floor));
    bq.x -= ux2*pull; bq.y -= uy2*pull;
  };
  fix(0, 1, 2, p1);
  fix(out.length-1, out.length-2, out.length-3, p2);
  return tidyPoints(out);
}
/* The wavy connector style, from the same half-waves as the rippled border;
   straight lead-ins at ends and elbows so every corner meets the baseline. */
/* Half-wave length and swing, matched to the rippled border. */
const EDGE_WAVE_LEN = 14;
const EDGE_WAVE_PEAK = 1.6;
/* Nothing stands between the wave and a bend any more: the line is drawn
   first, corners and all, and the wave is run along it — see wavyPath. */
/* Merges collinear points first, so stubs on a straight run do not split it
   into separate runs. */
function mergeCollinear(pts){
  if(pts.length < 3) return pts;
  const out = [pts[0]];
  for(let i=1;i<pts.length-1;i++){
    const a = out[out.length-1], b = pts[i], c = pts[i+1];
    const ux = b.x-a.x, uy = b.y-a.y, vx = c.x-b.x, vy = c.y-b.y;
    // |cross| scaled by leg lengths, so the tolerance is the same on long and
    // short runs.
    const cross = Math.abs(ux*vy - uy*vx);
    const scale = Math.hypot(ux,uy) * Math.hypot(vx,vy);
    const sameWay = (ux*vx + uy*vy) > 0;
    if(scale > 0 && sameWay && cross / scale < 0.002) continue;   // drop b
    out.push(b);
  }
  out.push(pts[pts.length-1]);
  return out;
}
/* `trimIn`/`trimOut`: how much each end a head covers. The wave is laid on the
   full line and those parts are not drawn, so a head never shifts the pattern. */
/* `short` lets a run down to one wave ripple (a merge lineage's stretch);
   ordinary connectors under two waves are straight. */
function wavyPath(rawPts, trimIn, trimOut, short, cornerR){
  const wave = wavyPoints(rawPts, trimIn, trimOut, short, cornerR);
  if(wave) return smoothPath(wave, false);
  const pts = mergeCollinear(rawPts), last = pts[pts.length-1];
  return `M${pts[0].x},${pts[0].y} L${last.x},${last.y}`;
}
/* The ripple's points, each with its baseline point and distance, or null where
   straight; drawHops uses them. */
function wavyPoints(rawPts, trimIn, trimOut, short, cornerR){
  const cutIn = Math.max(0, trimIn || 0), cutOut = Math.max(0, trimOut || 0);
  const pts = mergeCollinear(rawPts);
  const step = EDGE_WAVE_LEN / WAVE_STEP_DIV;
  /* A curve's wave runs along the curve itself — see curveThrough —
     sampled at the same spacing the rounded route is. */
  const samples = cornerR >= CURVE_CORNER_R
    ? sampleRounded(curveThrough(pts, step / 2, {start: cutIn > 0, end: cutOut > 0}), 0, step)
    : sampleRounded(pts, EDGE_CORNER_R, step);
  if(samples.length < 3) return null;
  const total = samples[samples.length-1].s;
  if(total < EDGE_WAVE_LEN * (short ? 0.75 : 2)) return null;
  const lam = waveLambda(total, EDGE_WAVE_LEN);
  /* Which side the wave starts on: up for a horizontal start, left for a
     downward one, as notes do. */
  const a0 = samples[0], a1 = samples[Math.min(2, samples.length-1)];
  const dx = a1.x - a0.x, dy = a1.y - a0.y;
  const nx = -dy, ny = dx;
  const leansWrong = Math.abs(ny) > Math.abs(nx) ? ny > 0 : nx > 0;
  const amp = leansWrong ? -EDGE_WAVE_PEAK : EDGE_WAVE_PEAK;
  return waveOffsetPoints(samples, amp, lam, cutIn, total - cutOut, false);
}
// The arrowhead angle is the skeleton's last tangent, not the wavy curve's;
// zero-length segments are skipped.
function endAngleDeg(pts){
  for(let i=pts.length-1;i>0;i--){
    const a = pts[i-1], b = pts[i];
    const dx = b.x-a.x, dy = b.y-a.y;
    if(Math.hypot(dx,dy) > 0.01) return Math.atan2(dy,dx) * 180/Math.PI;
  }
  return 90;
}
// Path and arrowhead angle between two picked ports, per the edge's style.
// Routing shape and sinusoid compose freely.
