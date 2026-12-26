/* Smart guides: while an entry is carried, dashed lines show when its edges or
   middle line up with another's, and Shift snaps to them. */
// GUIDE_SNAP_PX and GUIDE_OVERHANG are declared in 26-bio-crop.js:
// a merged arrow's drag (15-amalgam.js) draws guides with them too.
const GUIDE_DOT_R = 3.2;      // the mark on a guide that means a PLACE, not a line
/* Bend handles: above the drawing, below the guides. */

/* Bending a connector by hand, for a route that says something the router
   cannot know. */
const BEND_R = 4.2;               // the mark you take hold of
function bendListOf(from, to){
  const st = edgeStyleFor(from, to);
  return (st && Array.isArray(st.bends)) ? st.bends.map(b=> [b[0], b[1]]) : [];
}
/* `sides`, when given, are the sides the route leaves and arrives by
   (resolvePorts); an emptied list takes them too. */
function setBendList(from, to, list, sides){
  const kept = edgeStyleFor(from, to);
  const has = !!(list && list.length);
  setEdgeStyleOverride(from, to, Object.assign({}, kept, {
    bends: has ? list : undefined,
    bendSides: !has ? undefined : (sides || kept.bendSides || undefined)
  }));
}
/* Every straight run of a drawn route as {a, b}: where ghost handles sit and
   what other bends line up with. */
function routeRunsOf(pts){
  const runs = [];
  for(let i = 1; i < (pts || []).length; i++){
    const a = pts[i-1], b = pts[i];
    if(Math.hypot(b.x - a.x, b.y - a.y) < 1) continue;
    runs.push({a, b, vertical: Math.abs(b.x - a.x) < 0.5});
  }
  return runs;
}
/* A connector's drawn line as a polyline, via flattenPathD (getPointAtLength
   walks the path from its start every call). */
function flattenPathD(d){
  const tok = String(d || '').match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi);
  if(!tok) return null;
  const out = [];
  let i = 0, cmd = '', x = 0, y = 0;
  const num = ()=> +tok[i++];
  while(i < tok.length){
    if(/[A-Za-z]/.test(tok[i])) cmd = tok[i++];
    if(cmd === 'M' || cmd === 'L'){
      x = num(); y = num();
      out.push({x, y});
      if(cmd === 'M') cmd = 'L';
    } else if(cmd === 'C'){
      const x1 = num(), y1 = num(), x2 = num(), y2 = num(), x3 = num(), y3 = num();
      for(let k = 1; k <= 6; k++){
        const t = k / 6, u = 1 - t;
        out.push({x: u*u*u*x + 3*u*u*t*x1 + 3*u*t*t*x2 + t*t*t*x3,
                  y: u*u*u*y + 3*u*u*t*y1 + 3*u*t*t*y2 + t*t*t*y3});
      }
      x = x3; y = y3;
    } else return null;
    if(!Number.isFinite(x) || !Number.isFinite(y)) return null;
  }
  return out.length > 1 ? out : null;
}
function drawnLineOf(from, to){
  const sel = `path.edge.struct[data-from="${CSS.escape(from)}"][data-to="${CSS.escape(to)}"]`;
  let best = null, len = 0;
  edgeLayer.querySelectorAll(sel).forEach(p=>{
    if(p.classList.contains('edge-cap') || p.classList.contains('dbl-inner')) return;
    const line = flattenPathD(p.getAttribute('d'));
    if(!line) return;
    let L = 0;
    for(let i = 1; i < line.length; i++) L += Math.hypot(line[i].x - line[i-1].x, line[i].y - line[i-1].y);
    if(L > len){ len = L; best = line; }
  });
  return best && len >= 1 ? best : null;
}
function drawBendHandles(){
  /* What this reaches for is declared later in the file, and nothing needs
     handles on the first pass. */
  let host = null, target = null, picked = null;
  try{
    host = bendLayer;
    paintEdgePick();
    if(readOnlyView) return;
    picked = edgePopover.classList.contains('open') && currentEdgeStyleTarget;
    target = picked || bendHoverTarget;
  }catch(e){ return; }
  while(host.firstChild) host.removeChild(host.firstChild);
  if(!target) return;
  /* Ends first, under the marks: a corner by a port is drawn over its end's
     grip (drawEndGrips). */
  if(picked === target) drawEndGrips(host, target);
  drawBendMarks(host, target);
}
function drawBendMarks(host, target){
  /* A straight connector offers no bends (handBends). */
  if(edgeStyleFor(target.from, target.to).routing === 'straight') return;
  /* A merge's lineage is not bent by hand; the merged arrow is (drawAmalgam). */
  if(isAmalgamMember(target.from, target.to)) return;
  const rec = drawnRoutes.get(calloutEdgeKey(target.from, target.to));
  if(!rec || !rec.pts || rec.pts.length < 2) return;
  const bends = bendListOf(target.from, target.to);
  const pts = rec.pts;
  /* No mark over an end's grip, on the picked connector. */
  const gripped = host.querySelector('.bend-end') ? [pts[0], pts[pts.length - 1]] : [];
  const onGrip = (q)=> gripped.some(t=> Math.hypot(q.x - t.x, q.y - t.y) < ARROW_LEN + 1.5 + BEND_R + 3);

  /* A hollow mark mid every straight stretch: dragging it moves the stretch
     sideways, its neighbours stretching to keep up. */
  const arms = routeArms(pts);
  /* On a curve, marks are drawn on the curve, not on the route. */
  /* …and on the line as drawn: a wavy line swings off its curve and a rounded
     corner cuts inside. */
  const curve = drawnLineOf(target.from, target.to)
    || (edgeStyleFor(target.from, target.to).routing === 'curve' ? curveThrough(pts, CURVE_STEP) : null);
  const onLine = (q)=>{
    if(!curve) return q;
    let best = q, d = Infinity;
    for(let i = 1; i < curve.length; i++){
      const a = curve[i-1], b = curve[i];
      const dx = b.x - a.x, dy = b.y - a.y, L = dx*dx + dy*dy;
      const t = L ? Math.max(0, Math.min(1, ((q.x - a.x)*dx + (q.y - a.y)*dy) / L)) : 0;
      const c = {x: a.x + dx*t, y: a.y + dy*t}, k = Math.hypot(c.x - q.x, c.y - q.y);
      if(k < d){ d = k; best = c; }
    }
    return best;
  };
  /* A merge's arrow, one straight drop, offers a corner a quarter in from
     either end as well as in its middle. */
  const stops = (a, b)=> target.from === '' && arms.length === 2 &&
    Math.hypot(b.x - a.x, b.y - a.y) >= 8 * (BEND_R + 4) ? [0.25, 0.5, 0.75] : [0.5];
  for(let k = 0; k + 1 < arms.length; k++){
    const a = arms[k], b = arms[k + 1];
    for(const t of stops(a, b)){
      const mid = {x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t};
      if(bends.some(q=> Math.hypot(q[0]-mid.x, q[1]-mid.y) < BEND_R*2)) continue;
      if(onGrip(mid)) continue;
      const vertical = Math.abs(a.x - b.x) < 0.5;
      const g = el('g', {class:'bend-ghost ' + (vertical ? 'bend-ghost-v' : 'bend-ghost-h'),
                         'data-arm': k}, host);
      const m = onLine(mid);
      el('circle', {cx:m.x.toFixed(2), cy:m.y.toFixed(2), r:BEND_R + 4,
                    class:'bend-hit'}, g);
      el('circle', {cx:m.x.toFixed(2), cy:m.y.toFixed(2), r:BEND_R - 0.6,
                    class:'bend-mark bend-mark-new'}, g);
      el('title', {}, g).textContent = 'Drag to move this stretch of the connector';
      g.addEventListener('mousedown', ev=> beginBendDrag(ev, target, mid, -1, pts));
      g.addEventListener('click', ev=> ev.stopPropagation());
    }
  }
  /* A corner's mark stands where the line turns, not where the corner was
     written (levelWithPorts, absorbBendOffsets). */
  const turns = arms.slice(1, -1);
  const drawnAt = (b)=>{
    let best = null, d = GRID + 2;
    turns.forEach(q=>{ const k = Math.hypot(q.x - b[0], q.y - b[1]); if(k <= d){ d = k; best = q; } });
    return best ? [best.x, best.y] : b;
  };
  /* Corners the router could not honour (pathFromPorts) are removed when an
     edit settles; an older chart's stay until then, marked hollow and dashed. */
  const parked = !!(redrawEdges.ignored && redrawEdges.ignored.has(calloutEdgeKey(target.from, target.to)));
  bends.forEach((b0, i)=>{
    const b = parked ? b0 : drawnAt(b0);
    const m = onLine({x:b[0], y:b[1]});
    if(onGrip(m)) return;
    const g = el('g', {class:'bend-handle' + (parked ? ' bend-parked' : ''), 'data-i':i}, host);
    el('circle', {cx:m.x.toFixed(2), cy:m.y.toFixed(2), r:BEND_R + 4, class:'bend-hit'}, g);
    el('circle', {cx:m.x.toFixed(2), cy:m.y.toFixed(2), r:BEND_R, class:'bend-mark'}, g);
    el('title', {}, g).textContent = parked
      ? 'The line cannot pass through this corner, so it is set aside and goes with the next change to this connector or its entries. Double-click to take it out now'
      : 'Drag to move this corner; Shift lines it up with the other connectors; double-click to take it out';
    g.addEventListener('mousedown', ev=> beginBendDrag(ev, target, {x:b[0], y:b[1]}, i, pts));
    g.addEventListener('click', ev=> ev.stopPropagation());
    g.addEventListener('dblclick', ev=>{
      ev.stopPropagation(); ev.preventDefault();
      if(readOnlyView) return;
      const list = bendListOf(target.from, target.to);
      list.splice(i, 1);
      applyEdit(()=>{ setBendList(target.from, target.to, list); });
    });
  });
}
/* The picked connector's two ends, squares to carry onto another port of the
   same entry. */
function drawEndGrips(host, target){
  /* A merge's lines have one end of their own each; the other is on the bar. */
  const member = isAmalgamMember(target.from, target.to);
  const rec = drawnRoutes.get(calloutEdgeKey(target.from, target.to));
  const line = drawnLineOf(target.from, target.to) || (rec && rec.pts);
  if(!line || line.length < 2) return;
  /* The end itself is the grip, drawn in the shape of its head over the line's
     end; an end with no head gets a dashed one. */
  const style = edgeStyleFor(target.from, target.to);
  const ends = rec && rec.pts && rec.pts.length >= 2 ? rec.pts : line;
  // The way the line leaves an end, read a few units out where a rounded corner cannot tilt it.
  const outFrom = (pts, i, di)=>{
    let j = i;
    while(j + di >= 0 && j + di < pts.length && Math.hypot(pts[j].x - pts[i].x, pts[j].y - pts[i].y) < 4) j += di;
    return pts[j];
  };
  /* …in the shape of the end: head, T, open head or dashed head, each caught by
     the same round under it. */
  const kindOf = (end)=> end === 'from'
    ? (!style.arrowIn ? 'none' : style.teeIn ? 'tee' : style.openIn ? 'open' : 'head')
    : (style.arrow === false ? 'none' : style.teeOut ? 'tee' : style.openOut ? 'open' : 'head');
  [['from', ends[0], outFrom(line, 0, 1)],
   ['to', ends[ends.length - 1], outFrom(line, line.length - 1, -1)]].forEach(([end, tip, next])=>{
    const id = end === 'from' ? target.from : target.to;
    if(!id || !nodes.has(id) || (member && end === 'to')) return;
    const kind = kindOf(end);
    const deg = Math.atan2(tip.y - next.y, tip.x - next.x) * 180 / Math.PI;
    const g = el('g', {class:'bend-end ' + (kind === 'none' ? 'no-head' : 'on-head end-' + kind), 'data-end': end,
                       transform:`translate(${tip.x.toFixed(2)},${tip.y.toFixed(2)}) rotate(${deg.toFixed(2)})`}, host);
    const grow = el('g', {class:'bend-end-grow'}, g);
    const L = ARROW_LEN + 1.5, H = ARROW_HALF + 1.2;
    el('circle', {cx: (-L / 2).toFixed(2), cy: 0, r: BEND_R + 3, class:'bend-hit'}, grow);
    const T = TEE_HALF + 1.2, w = TEE_W + 1.6;
    const d = kind === 'tee' ? `M${-TEE_GAP},${-T} L${-TEE_GAP},${T} L${-TEE_GAP - w},${T} L${-TEE_GAP - w},${-T} z`
            : kind === 'open' ? `M${-L},${-H} L0,0 L${-L},${H}`
            : `M0,0 L${-L},${-H} L${-L},${H} z`;
    el('path', {d, class:'bend-end-mark'}, grow);
    el('title', {}, g).textContent = 'Drag onto another port of this entry to move this end there';
    g.addEventListener('mousedown', ev=> beginPortMove(ev, target, end));
    g.addEventListener('click', ev=> ev.stopPropagation());
  });
}
/* Carrying an end to another port of its entry, read as connectorDropTarget
   reads a drop; elsewhere, the end stays. */
var portMove = null;
/* An entry with its own ports (opts.ports): a carried end lands on the nearest;
   `ownPortAt` reads which one a drawn end sits on. */
function nearestOwnPort(n, w, edgeKey){
  if(!n || !n.ports) return null;
  let best = null, d = Infinity;
  for(let ring = 0; ring < ringCountOf(n); ring++) PORT_SIDES.forEach(side=>{
    const k = n.ports[side] || 0;
    for(let i = 0; i < k; i++){
      if(edgeKey !== undefined && !ownPortOpen(n, side, i, ring, edgeKey)) continue;
      const p = portOnSide(n, side, i, k, ring);
      const q = Math.hypot(p.x - w.x, p.y - w.y);
      if(q < d){ d = q; best = {side, port: i, ring}; }
    }
  });
  return best;
}
function ownPortAt(n, p){
  if(!n || !n.ports || !p) return null;
  const near = nearestOwnPort(n, p);
  if(!near) return null;
  const q = portOnSide(n, near.side, near.port, n.ports[near.side], near.ring);
  return Math.hypot(q.x - p.x, q.y - p.y) < 1.5 ? near : null;
}
function beginPortMove(ev, target, end){
  if(ev.button !== 0 || readOnlyView) return;
  ev.stopPropagation();
  ev.preventDefault();
  const id = end === 'from' ? target.from : target.to;
  nodeControlsOn(id);
  /* The connector keeps the focus once the end has landed: see the drop below. */
  portMove = {from: target.from, to: target.to, end, id, hit: null,
              picked: edgeSelection.has(calloutEdgeKey(target.from, target.to))};
  if(ev.currentTarget && ev.currentTarget.classList) ev.currentTarget.classList.add('carried');
  svg.classList.add('port-moving');
}
window.addEventListener('mousemove', ev=>{
  if(!portMove) return;
  const hit = connectorDropTarget(ev.clientX, ev.clientY);
  qNodes('.node.connect-target').forEach(g=> g.classList.remove('connect-target'));
  qNodes('.node-handle.drop-target').forEach(h=> h.classList.remove('drop-target'));
  /* Its own entry, or any other that may take this end (moveEndToNode). */
  portMove.hit = hit && (hit.node.id === portMove.id || !endMoveRefusal(portMove, hit.node.id)) ? hit : null;
  if(portMove.hit && portMove.hit.node.ports){
    const own = nearestOwnPort(portMove.hit.node, clientToWorld(ev.clientX, ev.clientY), calloutEdgeKey(portMove.from, portMove.to));
    if(own) Object.assign(portMove.hit, {side: own.side, port: own.port, ring: own.ring, handle: null});
  }
  qNodes('.fixed-port.near').forEach(c=> c.classList.remove('near'));
  if(portMove.hit && Number.isInteger(portMove.hit.port)){
    const dot = portMove.hit.g.querySelector(`.fixed-port[data-port="${portMove.hit.side}-${portMove.hit.port}"][data-ring="${portMove.hit.ring || 0}"]`);
    if(dot) dot.classList.add('near');
  }
  if(portMove.hit){
    portMove.hit.g.classList.add('connect-target');
    if(portMove.hit.handle) portMove.hit.handle.classList.add('drop-target');
  }
  drawPortMovePreview(portMove);
});
/* The connector as it would be with this end there, drawn dashed until let go,
   routed as the chart would. */
var portPreviewLayer = null;
function drawPortMovePreview(st){
  if(!portPreviewLayer){
    portPreviewLayer = el('g', {id:'portPreviewLayer', style:'pointer-events:none;'}, viewport);
  }
  while(portPreviewLayer.firstChild) portPreviewLayer.removeChild(portPreviewLayer.firstChild);
  if(!st || !st.hit) return;
  const own = Number.isInteger(st.hit.port);
  const key = st.hit.side + '|' + (st.hit.ring || 0) + '|' + (own ? st.hit.port : '');
  const e = structEdges.find(x=> x.from === st.from && x.to === st.to);
  const a = nodes.get(st.from), b = nodes.get(st.to);
  if(!e || !a || !b) return;
  let route = st.previewKey === key ? st.preview : null;
  if(!route){
    const now = resolvePorts(structEdges).get(e);
    if(!now || !now.p1 || !now.p2) return;
    const n = st.end === 'from' ? a : b;
    const port = Object.assign(own ? portOnSide(n, st.hit.side, st.hit.port, n.ports[st.hit.side], st.hit.ring || 0)
                                   : portOnSide(n, st.hit.side, 0, 1, st.hit.ring || 0),
                               {owner: n.id, side: st.hit.side, ring: st.hit.ring || 0});
    const style = Object.assign({}, edgeStyleFor(st.from, st.to),
      st.end === 'from' ? {fromSide: st.hit.side, fromRing: st.hit.ring || undefined}
                        : {toSide: st.hit.side, toRing: st.hit.ring || undefined});
    const keptSegs = routedSegments, keptLines = routedByLine, keptPass = routePass;
    routedSegments = []; routedByLine = {v: new Map(), h: new Map(), wide: []}; routePass = null;
    try{
      route = pathFromPortsFresh(st.end === 'from' ? port : now.p1, st.end === 'from' ? now.p2 : port,
                                 style, new Set([a.id, b.id]), 0);
    }catch(err){ route = null; }
    finally{ routedSegments = keptSegs; routedByLine = keptLines; routePass = keptPass; }
    st.preview = route; st.previewKey = key;
    st.previewHeads = {from: !!style.arrowIn, to: style.arrow !== false};
  }
  if(!route || !route.pts || route.pts.length < 2) return;
  el('path', {d: route.d, class:'port-preview'}, portPreviewLayer);
  const pts = route.pts;
  const headAt = (tip, back)=>{
    const deg = Math.atan2(tip.y - back.y, tip.x - back.x) * 180 / Math.PI;
    drawArrowHead(portPreviewLayer, tip.x, tip.y, deg, 'var(--accent)', '', '').classList.add('port-preview-head');
  };
  if(st.previewHeads.to) headAt(pts[pts.length - 1], pts[pts.length - 2]);
  if(st.previewHeads.from) headAt(pts[0], pts[1]);
}
window.addEventListener('mouseup', ()=>{
  const st = portMove;
  if(!st) return;
  portMove = null;
  drawPortMovePreview(null);
  svg.classList.remove('port-moving');
  qNodes('.fixed-port.near').forEach(c=> c.classList.remove('near'));
  qNodes('.node.connect-target').forEach(g=> g.classList.remove('connect-target'));
  qNodes('.node-handle.drop-target').forEach(h=> h.classList.remove('drop-target'));
  if(!st.hit) return;
  suppressNodeClick = true;
  setTimeout(()=>{ suppressNodeClick = false; }, 0);
  if(st.hit.node && st.hit.node.id !== st.id){
    const moved = moveEndToNode(st, st.hit);
    if(!moved) return;
    Object.assign(st, moved);
  }
  else if(Number.isInteger(st.hit.port)) moveToOwnPort(st.from, st.to, st.end, st.hit.side, st.hit.port, st.hit.ring);
  else movePortTo(st.from, st.to, st.end, st.hit.side, st.hit.ring);
  if(st.picked && !edgeSelection.has(calloutEdgeKey(st.from, st.to))){
    edgeSelection.set(calloutEdgeKey(st.from, st.to), {from: st.from, to: st.to});
    paintEdgePick();
  }
  /* …and a connector carried by its handles alone is picked now. */
  if(!(edgePopover.classList.contains('open') && currentEdgeStyleTarget &&
       currentEdgeStyleTarget.from === st.from && currentEdgeStyleTarget.to === st.to)){
    openEdgeStylePopover(st.from, st.to);
  }
  paintEdgePick();
  showBendsFor(st.from, st.to);
});
/* Why this end may not go to that entry, or null. A split's, a merge's or a
   sum's lines stay where their construction put them. */
function endMoveRefusal(st, id){
  const keep = st.end === 'from' ? st.to : baseIdOf(st.from);
  const fixed = x=>{ const n = nodes.get(x); return !n || isSplitNode(n) || !!(n.math || n.merge); };
  const here = workingEntry(st.to), was = here && entryOpts(here.entry);
  if(fixed(baseIdOf(st.from)) || fixed(st.to) || fixed(id) || (was && (was.math || was.merge))) return 'fixed';
  return st.end === 'from' ? connectRefusal(id, keep) : connectRefusal(keep, id);
}
/* The end goes to another entry: the connector keeps its look, takes the face
   or port it was let go at, and loses its corners, made for the old route. */
function moveEndToNode(st, hit){
  const id = hit.node.id;
  if(endMoveRefusal(st, id)) return null;
  const kept = Object.assign({}, EDGE_STYLES.find(s=> s.from === st.from && s.to === st.to) || {});
  delete kept.from; delete kept.to; delete kept.bends; delete kept.bendSides;
  const k = st.end === 'from' ? 'from' : 'to';
  delete kept[k + 'Port']; delete kept[k + 'Ring']; delete kept[k + 'Side'];
  if(SIDES.includes(hit.side)) kept[k + 'Side'] = hit.side;
  if(Number.isInteger(hit.port)) kept[k + 'Port'] = hit.port;
  if(hit.ring) kept[k + 'Ring'] = hit.ring;
  let from = st.from, to = st.to;
  applyEdit(()=>{
    const old = workingEntry(st.to);
    const left = resolveExplicitParents(old.entry).filter(p=> p !== st.from);
    const into = st.end === 'from' ? old : workingEntry(id);
    const parents = st.end === 'from' ? left : resolveExplicitParents(into.entry);
    from = st.end === 'from' ? nextJoinName(id, parents) : nextJoinName(baseIdOf(st.from), parents);
    to = into === old ? st.to : id;
    if(into !== old){
      setField(old.entry, 'parent', left.length === 0 ? undefined : left.length === 1 ? left[0] : left);
      putEntry(old.index, old.entry, entryOpts(old.entry));
    }
    parents.push(from);
    setField(into.entry, 'parent', parents.length === 1 ? parents[0] : parents);
    putEntry(into.index, into.entry, entryOpts(into.entry));
    const idx = EDGE_STYLES.findIndex(s=> s.from === st.from && s.to === st.to);
    if(idx >= 0) EDGE_STYLES.splice(idx, 1);
    setEdgeStyleOverride(from, to, kept);
  });
  return {from, to};
}
/* An end carried to an occupied own port swaps places with the connector there. */
function moveToOwnPort(from, to, end, side, port, ring){
  const id = end === 'from' ? from : to;
  const n = nodes.get(id);
  if(!n || !n.ports || !(n.ports[side] > port)) return false;
  const seats = resolvePorts(structEdges);
  const endAt = (e, which)=>{ const r = seats.get(e); return r ? ownPortAt(n, which === 'from' ? r.p1 : r.p2) : null; };
  const me = structEdges.find(e=> e.from === from && e.to === to);
  if(!me) return false;
  const was = endAt(me, end);
  if(was && was.side === side && was.port === port && (was.ring || 0) === (ring || 0)) return false;
  /* Every other end stays at its port, said explicitly. */
  let other = null;
  const stay = [];
  structEdges.forEach(e=>{
    ['from', 'to'].forEach(which=>{
      if((e === me && which === end) || e[which] !== id) return;
      const at = endAt(e, which);
      if(!at) return;
      if(!other && at.side === side && at.port === port) other = {e, which};
      else stay.push({e, which, at});
    });
  });
  const put = (f, t, which, s, p, r)=>{
    const kept = edgeStyleFor(f, t);
    const sk = which === 'from' ? 'fromSide' : 'toSide', pk = which === 'from' ? 'fromPort' : 'toPort';
    const rk = which === 'from' ? 'fromRing' : 'toRing';
    const pin = Array.isArray(kept.bendSides) && kept.bendSides.length === 2
      ? (which === 'from' ? [s, kept.bendSides[1]] : [kept.bendSides[0], s]) : kept.bendSides;
    setEdgeStyleOverride(f, t, Object.assign({}, kept, {[sk]: s, [pk]: p, [rk]: r || undefined, bendSides: pin}));
  };
  applyEdit(()=>{
    put(from, to, end, side, port, ring);
    if(other && was) put(other.e.from, other.e.to, other.which, was.side, was.port, was.ring);
    stay.forEach(o=>{
      const st = edgeStyleFor(o.e.from, o.e.to);
      if(st[o.which === 'from' ? 'fromPort' : 'toPort'] == null) put(o.e.from, o.e.to, o.which, o.at.side, o.at.port, o.at.ring);
    });
  });
  return true;
}
function movePortTo(from, to, end, side, ring){
  if(!SIDES.includes(side)) return false;
  const kept = edgeStyleFor(from, to);
  const sideKey = end === 'from' ? 'fromSide' : 'toSide', ringKey = end === 'from' ? 'fromRing' : 'toRing';
  if(kept[sideKey] === side && (kept[ringKey] || 0) === (ring || 0)) return false;
  /* Corners pinned to the faces they were set from (bendSides) are
     pinned to this one now: the face was chosen by hand after them. */
  const pin = Array.isArray(kept.bendSides) && kept.bendSides.length === 2
    ? (end === 'from' ? [side, kept.bendSides[1]] : [kept.bendSides[0], side]) : kept.bendSides;
  applyEdit(()=>{
    setEdgeStyleOverride(from, to, Object.assign({}, kept, {[sideKey]: side, [ringKey]: ring || undefined,
                                                            bendSides: pin}));
  });
  return true;
}
/* The connector under the pointer shows its handles without its panel, and
   loses them a moment after the pointer leaves. */
let bendHoverTarget = null;
let bendHoverTimer = null;
const BEND_HOVER_LINGER = 300;
function showBendsFor(from, to){
  clearTimeout(bendHoverTimer);
  if(bendHoverTarget && bendHoverTarget.from === from && bendHoverTarget.to === to) return;
  bendHoverTarget = {from, to};
  drawBendHandles();
}
function letBendsGo(){
  clearTimeout(bendHoverTimer);
  bendHoverTimer = setTimeout(()=>{
    // A handle in the hand is not let go of because the pointer outran it.
    if(bendDrag) return letBendsGo();
    bendHoverTarget = null;
    drawBendHandles();
  }, BEND_HOVER_LINGER);
}
{
  const leaves = (ev)=>{
    const to = ev.relatedTarget;
    if(to && to.closest && (to.closest('#bendLayer') || to.closest('.edge-hit'))) return;
    letBendsGo();
  };
  svg.addEventListener('mouseover', ev=>{
    if(readOnlyView || !ev.target.closest) return;
    const hit = ev.target.closest('.edge-hit');
    if(hit && !writingElsewhere(null, hit.dataset) && !focusElsewhere({from: hit.dataset.from, to: hit.dataset.to})) showBendsFor(hit.dataset.from, hit.dataset.to);
    else if(ev.target.closest('#bendLayer')) clearTimeout(bendHoverTimer);
  });
  svg.addEventListener('mouseout', ev=>{
    if(ev.target.closest && (ev.target.closest('.edge-hit') || ev.target.closest('#bendLayer'))) leaves(ev);
  });
}
/* A connector whose panel is open is lit; nothing else steps back. */
function edgeIsPicked(from, to){
  const t = edgePopover.classList.contains('open') ? currentEdgeStyleTarget : null;
  return !!t && t.from === from && t.to === to;
}
function paintEdgePick(){
  const t = edgePopover.classList.contains('open') ? currentEdgeStyleTarget : null;
  qEdges('.edge-picked').forEach(p=> p.classList.remove('edge-picked'));
  if(!t) return;
  // Every connector picked with it — see edgeSelection.
  edgeGroupFor(t.from, t.to).forEach(({from, to})=>{
    const sel = `[data-from="${CSS.escape(from)}"][data-to="${CSS.escape(to)}"]`;
    // Its note too: the note is the connector's words.
    const lit = qEdges(`.edge${sel}:not(.dbl-inner):not(.amalgam-through), .edge-arrow${sel}, .edge-note${sel}`);
    lit.forEach(p=> p.classList.add('edge-picked'));
  });
}
/* A dragged bend lines up with other connectors, not with entries. */
function bendAlignments(skipKey){
  const xs = [], ys = [];
  drawnRoutes.forEach((rec, key)=>{
    if(key === skipKey || !rec || !rec.pts) return;
    routeRunsOf(rec.pts).forEach(run=>{
      if(run.vertical) xs.push(run.a.x);
      else ys.push(run.a.y);
    });
  });
  EDGE_STYLES.forEach(st=>{
    if(!st || !Array.isArray(st.bends)) return;
    if(calloutEdgeKey(st.from, st.to) === skipKey) return;
    st.bends.forEach(b=>{ xs.push(b[0]); ys.push(b[1]); });
  });
  return {xs, ys};
}
/* Moving a route by its stretches and corners: the route is a list of arms,
   edited in place, not rebuilt through points. */
// The drawn route with every straight stretch made one arm: repeats and
// points in the middle of a stretch dropped, the two ends kept.
function routeArms(pts){
  const p = [];
  (pts || []).forEach(q=>{
    const last = p[p.length - 1];
    if(last && Math.abs(last.x - q.x) < 0.5 && Math.abs(last.y - q.y) < 0.5) return;
    p.push({x:q.x, y:q.y});
  });
  for(let i = 1; i < p.length - 1; i++){
    const a = p[i-1], b = p[i], c = p[i+1];
    const vert = Math.abs(a.x - b.x) < 0.5 && Math.abs(b.x - c.x) < 0.5;
    const horz = Math.abs(a.y - b.y) < 0.5 && Math.abs(b.y - c.y) < 0.5;
    if(vert || horz){ p.splice(i, 1); i--; }
  }
  return p;
}
function armIsVertical(a, b){ return Math.abs(a.x - b.x) < 0.5; }
/* The arms with arm k moved to `v`. A port end cannot move: the line runs out
   square and steps across (`jog`, not written down; bendsFromArms). */
function shiftArm(P, k, v, p1, p2){
  const n = P.length;
  const key = armIsVertical(P[k], P[k + 1]) ? 'x' : 'y';
  const Q = P.map(q=> Object.assign({}, q));
  const atStart = k === 0, atEnd = k + 1 === n - 1;
  /* The merged arrow's start slides along its bar with the stretch out of it
     (drawAmalgam). */
  const slide = atStart && !!(p1 && p1.slides) && armIsVertical(P[0], P[1]) === sideIsVertical(p1.side);
  if(slide) Q[0][key] = v;
  if(!atStart) Q[k][key] = v;
  if(!atEnd) Q[k + 1][key] = v;
  const jogAt = (port)=>{
    const nrm = SIDE_NORMAL[port.side] || {x:0, y:0};
    const L = runOutFloor(port);
    const j = {x: port.x + nrm.x * L, y: port.y + nrm.y * L, jog: true};
    const w = {x: j.x, y: j.y};
    w[key] = v;
    return [j, w];
  };
  /* An end's own stretch moved sideways steps out at the run-out; if that is
     the whole stretch, the step is placed on the next. */
  const roomFor = (port, near, far)=>{
    const nrm = SIDE_NORMAL[port.side];
    if(!nrm || far <= 0 || far >= Q.length - 1) return;
    const along = key === 'x' ? 'y' : 'x';
    const L = runOutFloor(port);
    const depth = (Q[near][along] - port[along]) * nrm[along];
    if(depth >= L + GRID - 0.5) return;
    if(Math.abs(Q[near][along] - Q[far][along]) > 0.5) return;
    const lvl = port[along] + nrm[along] * (L + GRID);
    Q[near][along] = lvl;
    Q[far][along] = lvl;
  };
  if(atStart && !slide && Math.abs(v - P[0][key]) > 0.5) roomFor(p1, 1, 2);
  if(atEnd && Math.abs(v - P[n - 1][key]) > 0.5) roomFor(p2, n - 2, n - 3);
  if(atEnd){ const [j, w] = jogAt(p2); Q.splice(n - 1, 0, w, j); }
  if(atStart && !slide){ const [j, w] = jogAt(p1); Q.splice(1, 0, j, w); }
  return Q;
}
/* A stair a pixel or two high is taken out of a set of arms. */
function squareNicks(Q){
  let P = Q.map(q=> Object.assign({}, q));
  const fixedPt = (i)=> i === 0 || i === P.length - 1 || !!P[i].jog;
  for(let guard = 0; guard < 8; guard++){
    let done = true;
    for(let i = 1; i + 2 < P.length; i++){
      const a = P[i], b = P[i + 1];
      const L = Math.hypot(b.x - a.x, b.y - a.y);
      if(L < 0.01 || L > BEND_ABSORB) continue;
      const before = P[i - 1], after = P[i + 2];
      const vNick = armIsVertical(a, b);
      if(armIsVertical(before, a) === vNick || armIsVertical(b, after) === vNick) continue;
      const key = vNick ? 'x' : 'y';
      if((a[key] - before[key]) * (after[key] - b[key]) <= 0) continue;
      const across = vNick ? 'y' : 'x';
      if(i - 1 >= 1 && !fixedPt(i - 1) && !fixedPt(i)){ P[i - 1][across] = b[across]; a[across] = b[across]; }
      else if(!fixedPt(i + 1) && !fixedPt(i + 2)){ b[across] = a[across]; after[across] = a[across]; }
      else continue;
      P = P.filter((q, k)=> k === 0 || Math.hypot(q.x - P[k - 1].x, q.y - P[k - 1].y) > 0.01 || q.jog);
      done = false;
      break;
    }
    if(done) break;
  }
  return P;
}
function foldsBack(Q){
  for(let i = 1; i + 2 < Q.length; i++){
    const a = Q[i], b = Q[i + 1], before = Q[i - 1], after = Q[i + 2];
    if(Math.hypot(b.x - a.x, b.y - a.y) > BEND_ABSORB) continue;
    const v = armIsVertical(a, b) && Math.abs(b.y - a.y) > 0.01;
    const key = v ? 'x' : 'y';
    const d1 = a[key] - before[key], d2 = after[key] - b[key];
    if(Math.abs(d1) > 0.5 && Math.abs(d2) > 0.5 && d1 * d2 < 0) return true;
  }
  return false;
}
// What is written down for a set of arms: every corner, but the two ends
// and the start of a step out of a port.
function bendsFromArms(Q){
  const out = [];
  for(let i = 1; i < Q.length - 1; i++){
    const a = Q[i-1], b = Q[i], c = Q[i+1];
    if(b.jog) continue;
    const turns = armIsVertical(a, b) !== armIsVertical(b, c);
    if(turns) out.push([+b.x.toFixed(2), +b.y.toFixed(2)]);
  }
  return out;
}
/* How far apart two routes are as shapes: the furthest any point of one lies
   from the other. */
function routeApart(p, q){
  const dist = (pt, pts)=>{
    let best = Infinity;
    for(let i = 1; i < pts.length; i++){
      const a = pts[i-1], b = pts[i];
      const dx = b.x - a.x, dy = b.y - a.y, L = dx*dx + dy*dy;
      const t = L ? Math.max(0, Math.min(1, ((pt.x - a.x)*dx + (pt.y - a.y)*dy) / L)) : 0;
      best = Math.min(best, Math.hypot(a.x + t*dx - pt.x, a.y + t*dy - pt.y));
    }
    return best;
  };
  const dense = (pts)=>{
    const out = [];
    for(let i = 1; i < pts.length; i++){
      const a = pts[i-1], b = pts[i];
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4));
      for(let k = 0; k <= n; k++) out.push({x: a.x + (b.x - a.x)*k/n, y: a.y + (b.y - a.y)*k/n});
    }
    return out;
  };
  if(!p || !q || p.length < 2 || q.length < 2) return Infinity;
  let worst = 0;
  dense(p).forEach(pt=>{ worst = Math.max(worst, dist(pt, q)); });
  dense(q).forEach(pt=>{ worst = Math.max(worst, dist(pt, p)); });
  return worst;
}
/* How far a drawn route may differ from its arms: ends sink a few pixels into a
   rippled border (sinkEnds). */
const ARM_FOLLOW_TOL = 4;
let bendDrag = null;
function beginBendDrag(ev, target, at, index, pts){
  if(ev.button !== 0 || readOnlyView) return;
  ev.stopPropagation(); ev.preventDefault();
  const p = clientToWorld(ev.clientX, ev.clientY);
  const e = structEdges.find(x=> x.from === target.from && x.to === target.to);
  const ports = e ? resolvePorts(structEdges).get(e)
    : target.from === '' ? mergedArrowPorts.get(target.to) : null;
  if(!ports || !ports.p1 || !ports.p2) return;
  /* The arms of the line as it is drawn now, with its two ends put back on
     their ports — the drawing sinks them into a rippled border. */
  const P = routeArms(pts);
  if(P.length < 2) return;
  P[0] = {x: ports.p1.x, y: ports.p1.y};
  P[P.length - 1] = {x: ports.p2.x, y: ports.p2.y};
  /* A merge's drop taken a quarter in from an end steps aside there: the
     drop is cut at the mark and only the stretch out of the bar moves. */
  let split = false;
  if(index < 0 && target.from === '' && P.length === 2){
    const a = P[0], b = P[1], L2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
    const t = L2 ? ((at.x - a.x) * (b.x - a.x) + (at.y - a.y) * (b.y - a.y)) / L2 : 0.5;
    if(t < 0.4 || t > 0.6){
      const c = {x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t};
      P.splice(1, 0, c, {x: c.x, y: c.y});
      split = true;
    }
  }
  /* What was taken: a hollow mark is its arm; a corner is the two arms meeting
     there, or the arm it lies on. */
  const near = (q)=> Math.hypot(q.x - at.x, q.y - at.y);
  let corner = -1;
  if(index >= 0){
    for(let i = 1; i < P.length - 1; i++){ if(near(P[i]) < 2.5){ corner = i; break; } }
  }
  let arm = split ? 0 : -1;
  if(corner < 0 && !split){
    let best = Infinity;
    for(let k = 0; k + 1 < P.length; k++){
      const a = P[k], b = P[k + 1];
      const d = armIsVertical(a, b)
        ? Math.abs(at.x - a.x) + Math.max(0, Math.min(a.y, b.y) - at.y, at.y - Math.max(a.y, b.y))
        : Math.abs(at.y - a.y) + Math.max(0, Math.min(a.x, b.x) - at.x, at.x - Math.max(a.x, b.x));
      if(d < best){ best = d; arm = k; }
    }
  }
  /* The corner or arm moves by the hand's movement, not to the hand. */
  let anchor;
  if(corner > 0) anchor = {x: P[corner].x, y: P[corner].y};
  else {
    const a = P[arm], b = P[arm + 1];
    anchor = armIsVertical(a, b)
      ? {x: a.x, y: Math.max(Math.min(a.y, b.y), Math.min(Math.max(a.y, b.y), at.y))}
      : {x: Math.max(Math.min(a.x, b.x), Math.min(Math.max(a.x, b.x), at.x)), y: a.y};
  }
  bendDrag = {
    target, moved: false, P, corner, arm,
    p1: ports.p1, p2: ports.p2,
    sides: [ports.p1.side, ports.p2.side],
    startX: ev.clientX, startY: ev.clientY,
    from: {x: p.x, y: p.y}, anchor,
    at: {x: anchor.x, y: anchor.y}
  };
  document.body.classList.add('bending');
}
window.addEventListener('mousemove', ev=>{
  const st = bendDrag;
  if(!st) return;
  if(!st.moved){
    if(Math.hypot(ev.clientX - st.startX, ev.clientY - st.startY) < DRAG_THRESHOLD) return;
    st.moved = true;
    // Before the first live change: see applyEdit's `before`.
    st.before = takeSnapshot();
    st.good = bendListOf(st.target.from, st.target.to);
    st.goodSides = edgeStyleFor(st.target.from, st.target.to).bendSides;
  }
  const p = clientToWorld(ev.clientX, ev.clientY);
  let x = st.anchor.x + (p.x - st.from.x), y = st.anchor.y + (p.y - st.from.y);
  const free = ev.ctrlKey || ev.metaKey;
  /* An arm moves only sideways, a corner both ways. */
  let movesX = true, movesY = true;
  if(st.corner < 0){
    const vertical = armIsVertical(st.P[st.arm], st.P[st.arm + 1]);
    movesX = vertical; movesY = !vertical;
  }
  clearGuides();
  if(ev.shiftKey && !free){
    const key = calloutEdgeKey(st.target.from, st.target.to);
    const {xs, ys} = bendAlignments(key);
    const tol = GUIDE_SNAP_PX / (vs || 1);
    const near = (v, list)=>{
      let best = null;
      list.forEach(t=>{ const d = t - v;
        if(Math.abs(d) <= tol && (!best || Math.abs(d) < Math.abs(best.d))) best = {d, at:t}; });
      return best;
    };
    const gx = movesX && near(x, xs), gy = movesY && near(y, ys);
    /* An axis with no guide keeps the grid. */
    if(!gx) x = snapToGrid(x);
    if(!gy) y = snapToGrid(y);
    if(gx){
      x = gx.at;
      el('line', {class:'align-guide align-guide-line', x1:x.toFixed(2), x2:x.toFixed(2),
                  y1:(y - 240).toFixed(2), y2:(y + 240).toFixed(2)}, guideLayer);
    }
    if(gy){
      y = gy.at;
      el('line', {class:'align-guide align-guide-line', y1:y.toFixed(2), y2:y.toFixed(2),
                  x1:(x - 240).toFixed(2), x2:(x + 240).toFixed(2)}, guideLayer);
    }
  } else if(!free){
    x = snapToGrid(x); y = snapToGrid(y);
  } else { x = Math.round(x); y = Math.round(y); }
  /* A stretch out of a port moved less than a grid step off the port's line is
     asked for on that line (absorbBendOffsets). */
  const lastArm = st.P.length - 2;
  const hug = (k, port)=>{
    if(armIsVertical(st.P[k], st.P[k + 1])){ if(Math.abs(x - port.x) <= BEND_ABSORB) x = port.x; }
    else if(Math.abs(y - port.y) <= BEND_ABSORB) y = port.y;
  };
  if(st.corner > 0){
    if(st.corner === 1) hug(0, st.p1);
    if(st.corner === lastArm) hug(lastArm, st.p2);
  } else {
    if(st.arm === 0) hug(0, st.p1);
    if(st.arm === lastArm) hug(lastArm, st.p2);
  }
  /* …and likewise a stretch within a step of the parallel stretch two along. */
  const level = (k)=>{
    if(k < 0 || k > lastArm) return;
    const vertical = armIsVertical(st.P[k], st.P[k + 1]);
    [k - 2, k + 2].forEach(j=>{
      if(j < 0 || j > lastArm) return;
      const c = vertical ? st.P[j].x : st.P[j].y;
      if(vertical){ if(Math.abs(x - c) <= BEND_ABSORB) x = c; }
      else if(Math.abs(y - c) <= BEND_ABSORB) y = c;
    });
  };
  if(st.corner > 0){ level(st.corner - 1); level(st.corner); }
  else level(st.arm);
  if(!movesX) x = st.at.x;
  if(!movesY) y = st.at.y;
  if(x === st.at.x && y === st.at.y && st.tried) return;
  st.tried = true;
  st.at = {x, y};
  /* The arms as they would be; a corner's later arm moved first. */
  let Q;
  if(st.corner > 0){
    const k = st.corner;
    const after = armIsVertical(st.P[k], st.P[k + 1]) ? x : y;
    const before = armIsVertical(st.P[k - 1], st.P[k]) ? x : y;
    Q = shiftArm(shiftArm(st.P, k, after, st.p1, st.p2), k - 1, before, st.p1, st.p2);
  } else {
    const v = armIsVertical(st.P[st.arm], st.P[st.arm + 1]) ? x : y;
    Q = shiftArm(st.P, st.arm, v, st.p1, st.p2);
  }
  Q = squareNicks(Q);
  /* A shape folding back on itself a step away is not taken. */
  if(foldsBack(Q)) return;
  const list = bendsFromArms(Q);
  // Live, without a step of undo per frame: the drawn style is set, and
  // the drop below is what writes it down.
  setBendList(st.target.from, st.target.to, list, st.sides);
  redrawEdges();
  /* …and only if the router draws what was asked; otherwise the line stays as
     it was. */
  const rec = drawnRoutes.get(calloutEdgeKey(st.target.from, st.target.to));
  if(!rec || routeApart(rec.pts, Q) > ARM_FOLLOW_TOL){
    setBendList(st.target.from, st.target.to, st.good, st.goodSides);
    redrawEdges();
  } else {
    st.good = list;
    st.goodSides = st.sides;
  }
  applyVisibility();
  if(selectedId && nodes.has(selectedId)) paintSelectionHighlight(selectedId);
});
window.addEventListener('mouseup', ()=>{
  const st = bendDrag;
  bendDrag = null;
  if(!st) return;
  document.body.classList.remove('bending');
  clearGuides();
  if(!st.moved) return;
  /* The click that ends the drag would otherwise reach the connector under
     it and re-open the panel on top of what was just done. */
  suppressNodeClick = true;
  setTimeout(()=>{ suppressNodeClick = false; }, 0);
  applyEdit(()=>{
    pruneHandBends([st.target]);
  }, st.before);
  refreshSaveUI();
  drawBendHandles();
});
/* Bends that no longer change the route are taken out. */
/* "The same line" as a reader judges it: same shape, every corner within half a
   step. */
/* …half a step, not a whole one, so a deliberate one-step offset survives. */
const BEND_SAME_TOL = GRID / 2 + 0.5;
function samePolyline(a, b, tol){
  const t = (typeof tol === 'number') ? tol : 0.6;
  const norm = (pts)=> tidyPoints((pts || []).map(q=> ({x:q.x, y:q.y})));
  const p = norm(a), q = norm(b);
  if(p.length !== q.length) return false;
  for(let i = 0; i < p.length; i++){
    if(Math.abs(p[i].x - q[i].x) > t || Math.abs(p[i].y - q[i].y) > t) return false;
  }
  return true;
}
/* What this connector would be with other bends: the trial list put in place,
   routed normally, put back. */
function routeWithBends(from, to, bends){
  const e = structEdges.find(x=> x.from === from && x.to === to);
  const a = nodes.get(from), b = nodes.get(to);
  if(!e || !a || !b) return null;
  const idx = EDGE_STYLES.findIndex(st=> st.from === from && st.to === to);
  const held = idx >= 0 ? EDGE_STYLES[idx] : null;
  let out = null;
  try{
    setBendList(from, to, bends);
    const ports = resolvePorts(structEdges);
    /* Routed against the other connectors only, not its own ghost. */
    const key = calloutEdgeKey(from, to);
    resetRoutedSegments();
    drawnRoutes.forEach((r, k)=>{ if(k !== key && r && r.pts) registerRoutedSegments(r.pts); });
    out = routeEdge(a, b, edgeStyleFor(from, to), ports.get(e));
  } finally {
    // Exactly as it was, record and all: a round trip through setBendList
    // would leave defaults written down that were implicit before.
    const now = EDGE_STYLES.findIndex(st=> st.from === from && st.to === to);
    if(held){ if(now >= 0) EDGE_STYLES[now] = held; else EDGE_STYLES.push(held); }
    else if(now >= 0) EDGE_STYLES.splice(now, 1);
  }
  return out;
}
/* Bends the line was drawn without are taken out when an edit settles. */
function ignoredBendRoutes(){
  const out = new Map();
  (redrawEdges.ignored || new Set()).forEach(k=>{
    // The line it is drawn along, and the bends it is given: either changing is the edit reaching it.
    const r = drawnRoutes.get(k);
    out.set(k, (r && r.pts ? JSON.stringify(r.pts.map(q=> [q.x, q.y])) : '') + '|' +
               (r ? JSON.stringify(bendListOf(r.from, r.to)) : ''));
  });
  return out;
}
function dropIgnoredBends(only, was){
  const ignored = redrawEdges.ignored;
  if(!ignored || !ignored.size) return false;
  try{ if(bendDrag) return false; }catch(e){ return false; }
  const now = was ? ignoredBendRoutes() : null;
  let changed = false;
  ignored.forEach(k=>{
    const e = structEdges.find(x=> calloutEdgeKey(x.from, x.to) === k);
    if(!e || (only && !only.has(k)) || !bendListOf(e.from, e.to).length) return;
    if(was && was.has(k) && was.get(k) === now.get(k)) return;
    setBendList(e.from, e.to, []);
    changed = true;
  });
  if(changed) rebuildChart();
  return changed;
}
function pruneHandBends(pairs){
  const seen = new Set();
  const todo = (pairs || []).filter(pr=>{
    const k = calloutEdgeKey(pr.from, pr.to);
    if(seen.has(k)) return false;
    seen.add(k);
    return bendListOf(pr.from, pr.to).length > 0 && !isMergePart(pr.from, pr.to);
  });
  if(!todo.length) return false;
  let changed = false;
  todo.forEach(pr=>{
    const rec = drawnRoutes.get(calloutEdgeKey(pr.from, pr.to));
    if(!rec || !rec.pts) return;
    const auto = routeWithBends(pr.from, pr.to, []);
    if(auto && samePolyline(auto.pts, rec.pts, BEND_SAME_TOL)){
      setBendList(pr.from, pr.to, []);
      changed = true;
      return;
    }
    const list = bendListOf(pr.from, pr.to);
    const kept = dropIdleBends(pr.from, pr.to, list);
    if(kept.length !== list.length){ setBendList(pr.from, pr.to, kept); changed = true; }
  });
  // The trial routes above were recorded as drawn; the next redraw starts
  // that record again from nothing, so nothing is steered by them.
  return changed;
}
/* A bend dropped back on a straight run is removed on release. */
function dropIdleBends(from, to, list){
  if(!list.length) return list;
  const rec = drawnRoutes.get(calloutEdgeKey(from, to));
  const pts = rec && rec.pts;
  if(!pts || pts.length < 2) return list;
  let kept = list.slice();
  for(let i = kept.length - 1; i >= 0; i--){
    const trial = kept.slice();
    trial.splice(i, 1);
    const r = routeWithBends(from, to, trial);
    if(r && samePolyline(r.pts, pts)) kept = trial;
  }
  return kept;
}
function clearGuides(){
  while(guideLayer.firstChild) guideLayer.removeChild(guideLayer.firstChild);
}
/* The alignment nearest on one axis. `mine` are the group's near edge, middle
   and far edge; every other entry offers the same. */
/* Which alignments within reach to offer; index 1 on both sides is
   middle-to-middle. */
function nearestAlignment(mine, others, tol){
  const BONUS = [ [0, 2.5, 3.5],
                  [2.5, -3.5, 2.5],
                  [3.5, 2.5, 0] ];
  let best = null, bestScore = Infinity;
  others.forEach(o=>{
    o.at.forEach((target, oi)=>{
      mine.forEach((m, mi)=>{
        const d = target - m;
        if(Math.abs(d) > tol) return;
        const score = Math.abs(d) + ((BONUS[mi] || [])[oi] || 0);
        // Whether this is the one alignment a reader is nearly always
        // after: the two entries' own middles, on top of each other.
        const mid = (mi === 1 && oi === 1);
        if(score < bestScore - 0.001){ bestScore = score; best = {d, at: target, with: [o], mid}; }
        else if(best && Math.abs(target - best.at) < 0.01 && best.with.indexOf(o) < 0){
          best.with.push(o);
        }
      });
    });
  });
  return best;
}
/* Lining up connectors too: the ports of joined entries, so a line need not
   step by a few pixels. */
function routeRuns(pts){
  const out = [];
  for(let i = 0; i < pts.length - 1; i++){
    const a = pts[i], b = pts[i+1];
    if(Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) > 4)
      out.push({axis:'x', v:a.x, lo:Math.min(a.y,b.y), hi:Math.max(a.y,b.y)});
    else if(Math.abs(a.y - b.y) < 0.5 && Math.abs(a.x - b.x) > 4)
      out.push({axis:'y', v:a.y, lo:Math.min(a.x,b.x), hi:Math.max(a.x,b.x)});
  }
  return out;
}
const RUN_NEIGHBOURHOOD = 120;   // how far apart two runs may be and still read as one line
/* `shift`: how far the carried entries moved since drawnRoutes was drawn, a
   frame ago. */
function connectorAlignments(moving, shift){
  const sx = (shift && shift.x) || 0, sy = (shift && shift.y) || 0;
  const best = {x:null, y:null};
  const take = (axis, d, a, b)=>{
    const cur = best[axis];
    if(!cur || Math.abs(d) < Math.abs(cur.d)) best[axis] = {d, a, b};
  };
  const mine = [], others = [];
  drawnRoutes.forEach(rec=>{
    const pts = rec && rec.pts;
    if(!pts || pts.length < 2) return;
    const aM = moving.has(rec.from), bM = moving.has(rec.to);
    const runs = routeRuns(pts);
    if(!aM && !bM){ runs.forEach(r=> others.push(r)); return; }
    /* Only the run nearest the carried end is worth lining up. */
    runs.forEach(r=> mine.push(r.axis === 'x'
      ? {axis:'x', v:r.v + sx, lo:r.lo + sy, hi:r.hi + sy}
      : {axis:'y', v:r.v + sy, lo:r.lo + sx, hi:r.hi + sx}));
    if(aM === bM) return;                    // both ends carried: nothing to meet
    const raw = aM ? pts[0] : pts[pts.length-1];
    const p = {x: raw.x + sx, y: raw.y + sy};
    const q = aM ? pts[pts.length-1] : pts[0];
    const lead = aM ? pts[1] : pts[pts.length-2];
    const sideways = Math.abs(lead.x - p.x) >= Math.abs(lead.y - p.y);
    if(sideways) take('y', q.y - p.y, p, q);
    else take('x', q.x - p.x, p, q);
  });
  mine.forEach(m=> others.forEach(o=>{
    if(m.axis !== o.axis) return;
    // Only where the two would actually lie alongside each other.
    if(Math.max(m.lo, o.lo) > Math.min(m.hi, o.hi) + RUN_NEIGHBOURHOOD) return;
    const a = m.axis === 'x' ? {x:m.v, y:(m.lo+m.hi)/2} : {x:(m.lo+m.hi)/2, y:m.v};
    const b = o.axis === 'x' ? {x:o.v, y:(o.lo+o.hi)/2} : {x:(o.lo+o.hi)/2, y:o.v};
    take(m.axis, o.v - m.v, a, b);
  }));
  return best;
}
/* And places on a merge's bar (barTargetsFor), for any single carried entry
   belonging to a bar. */
function barAlignment(st, offX, offY){
  let best = null;
  barTargetsFor(st).forEach(t=>{
    const m = st.members[0], n = m.node;
    const c = (t.bar.axis === 'x' ? m.originX + offX + n.w/2 : m.originY + offY + n.h/2) + t.portOff;
    t.places.forEach(pl=>{
      const d = pl.at - c;
      if(!best || Math.abs(d) < Math.abs(best.d)) best = {axis: t.bar.axis, d, at: pl.at, bar: t.bar,
                                                          place: pl, portOff: t.portOff};
    });
  });
  return best;
}
function paintBarPlaces(st){
  barTargetsFor(st).forEach(t=>{
    t.places.forEach(pl=>{
      const x = t.bar.axis === 'x' ? pl.at : t.bar.cross;
      const y = t.bar.axis === 'x' ? t.bar.cross : pl.at;
      el('circle', {class:`align-guide align-guide-dot bar-place bar-place-${pl.kind}`,
                    cx:x.toFixed(2), cy:y.toFixed(2),
                    r: pl.kind === 'mid' ? GUIDE_DOT_R + 1 : GUIDE_DOT_R - 0.6}, guideLayer);
    });
  });
}
/* `only`: the one axis the thing can move along; the other offers nothing. */
function alignGuides(st, offX, offY, free, only){
  clearGuides();
  if(free || !st || !st.members || !st.members.length) return {x: offX, y: offY, hitX:false, hitY:false};
  const moving = new Set(st.members.map(m=> m.id));
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  st.members.forEach(m=>{
    const nx = m.originX + offX, ny = m.originY + offY;
    x0 = Math.min(x0, nx);            y0 = Math.min(y0, ny);
    x1 = Math.max(x1, nx + m.node.w); y1 = Math.max(y1, ny + m.node.h);
  });
  if(!Number.isFinite(x0)) return {x: offX, y: offY, hitX:false, hitY:false};
  const tol = GUIDE_SNAP_PX / (vs || 1);
  const xs = [], ys = [];
  nodes.forEach(o=>{
    if(moving.has(o.id) || nodeHidden(o)) return;
    xs.push({node:o, at:[o.x, o.x + o.w/2, o.x + o.w]});
    ys.push({node:o, at:[o.y, o.y + o.h/2, o.y + o.h]});
  });
  let gx = nearestAlignment([x0, (x0+x1)/2, x1], xs, tol);
  let gy = nearestAlignment([y0, (y0+y1)/2, y1], ys, tol);
  /* The connectors' own offers, and the amalgam's bar, on the same terms
     as the boxes: within the same tolerance, and the nearest one wins. */
  const drawn = st.drawnOff || {x: 0, y: 0};
  const conn = connectorAlignments(moving, {x: offX - drawn.x, y: offY - drawn.y});
  const barA = barAlignment(st, offX, offY);
  paintBarPlaces(st);
  let px = null, py = null;                 // an extra offer, if it beats the box
  const offer = (cand, axis)=>{
    if(!cand || Math.abs(cand.d) > tol) return;
    const box = axis === 'x' ? gx : gy;
    const held = axis === 'x' ? px : py;
    /* A middle-to-middle alignment is not replaced by a connector offer a pixel
       nearer. */
    if(box && box.mid) return;
    if(box && Math.abs(box.d) <= Math.abs(cand.d)) return;
    if(held && Math.abs(held.d) <= Math.abs(cand.d)) return;
    if(axis === 'x'){ gx = null; px = cand; } else { gy = null; py = cand; }
  };
  if(conn.x) offer({d: conn.x.d, at: conn.x.b.x, span:[conn.x.a, conn.x.b]}, 'x');
  if(conn.y) offer({d: conn.y.d, at: conn.y.b.y, span:[conn.y.a, conn.y.b]}, 'y');
  if(barA) offer({d: barA.d, at: barA.at, bar: barA.bar}, barA.axis);
  if(only === 'x'){ gy = null; py = null; }
  if(only === 'y'){ gx = null; px = null; }
  const outX = offX + (gx ? gx.d : (px ? px.d : 0));
  const outY = offY + (gy ? gy.d : (py ? py.d : 0));
  // Drawn against the boxes as they will be once the snap is applied.
  const bx0 = x0 + (outX - offX), bx1 = x1 + (outX - offX);
  const by0 = y0 + (outY - offY), by1 = y1 + (outY - offY);
  if(gx){
    let lo = by0, hi = by1;
    gx.with.forEach(o=>{ lo = Math.min(lo, o.node.y); hi = Math.max(hi, o.node.y + o.node.h); });
    el('line', {class:'align-guide', x1:gx.at.toFixed(2), x2:gx.at.toFixed(2),
                y1:(lo - GUIDE_OVERHANG).toFixed(2), y2:(hi + GUIDE_OVERHANG).toFixed(2)}, guideLayer);
  }
  if(gy){
    let lo = bx0, hi = bx1;
    gy.with.forEach(o=>{ lo = Math.min(lo, o.node.x); hi = Math.max(hi, o.node.x + o.node.w); });
    el('line', {class:'align-guide', y1:gy.at.toFixed(2), y2:gy.at.toFixed(2),
                x1:(lo - GUIDE_OVERHANG).toFixed(2), x2:(hi + GUIDE_OVERHANG).toFixed(2)}, guideLayer);
  }
  /* The extra offers get the same line, drawn along whatever they joined:
     the two ports for a connector, the bar and the entry for a merge. */
  const paintExtra = (c, vertical)=>{
    if(!c) return;
    let lo, hi;
    if(c.bar){
      lo = Math.min(c.bar.lo, vertical ? by0 : bx0);
      hi = Math.max(c.bar.hi, vertical ? by1 : bx1);
    } else {
      const a = c.span[0], b = c.span[1];
      lo = Math.min(vertical ? a.y : a.x, vertical ? b.y : b.x);
      hi = Math.max(vertical ? a.y : a.x, vertical ? b.y : b.x);
    }
    el('line', {class:'align-guide align-guide-line',
                x1: vertical ? c.at.toFixed(2) : (lo - GUIDE_OVERHANG).toFixed(2),
                x2: vertical ? c.at.toFixed(2) : (hi + GUIDE_OVERHANG).toFixed(2),
                y1: vertical ? (lo - GUIDE_OVERHANG).toFixed(2) : c.at.toFixed(2),
                y2: vertical ? (hi + GUIDE_OVERHANG).toFixed(2) : c.at.toFixed(2)}, guideLayer);
    /* …and a mark on the point of the bar aimed at. */
    if(c.bar && typeof c.bar.cross === 'number'){
      const at = typeof c.mark === 'number' ? c.mark : c.at;
      el('circle', {class:'align-guide align-guide-dot bar-place-taken',
                    cx: (vertical ? at : c.bar.cross).toFixed(2),
                    cy: (vertical ? c.bar.cross : at).toFixed(2),
                    r: GUIDE_DOT_R + 2.5}, guideLayer);
    }
  };
  paintExtra(px, true);
  paintExtra(py, false);
  return {x: outX, y: outY, hitX: !!(gx || px), hitY: !!(gy || py)};
}

/* Choosing "on a leader line" is the request to place it. */
function edgePointsFor(from, to){
  // The routed polyline as last drawn — the hit path carries it, and it is
  // the same geometry the note will be drawn against.
  const hit = edgeLayer.querySelector(
    `path.edge-hit[data-from="${cssEscape(from)}"][data-to="${cssEscape(to)}"]`);
  if(!hit) return null;
  const len = hit.getTotalLength();
  if(!len) return null;
  // Sampled rather than parsed: a wavy connector's rendered path is not the
  // skeleton, and sampling gives the same answer for both.
  const out = [];
  const steps = Math.max(8, Math.min(120, Math.round(len / 6)));
  for(let i=0;i<=steps;i++){ const p = hit.getPointAtLength(len*i/steps); out.push({x:p.x, y:p.y}); }
  return out;
}
function beginCalloutPick(){
  if(!currentEdgeStyleTarget || readOnlyView) return;
  const {from, to} = currentEdgeStyleTarget;
  const pts = edgePointsFor(from, to);
  if(!pts){ setStyleStatus('err', 'This connector is not on screen to point at.'); return; }
  leaderPick = {from, to, pts, phase:'point', at:null, anchor:null, aim:null};
  document.body.classList.add('leader-picking');
  setStyleStatus('ok', 'Click the connector where the callout should attach — Escape cancels.');
  paintLeaderGhost(0.5);
}
function endCalloutPick(){
  if(!leaderPick) return;
  leaderPick = null;
  document.body.classList.remove('leader-picking');
  while(leaderPickLayer.firstChild) leaderPickLayer.removeChild(leaderPickLayer.firstChild);
}
function paintLeaderGhost(f){
  while(leaderPickLayer.firstChild) leaderPickLayer.removeChild(leaderPickLayer.firstChild);
  if(!leaderPick) return;
  const m = pointAtFraction(leaderPick.pts, f);
  el('circle', {class:'leader-ghost', cx:m.x.toFixed(2), cy:m.y.toFixed(2), r:5}, leaderPickLayer);
  if(document.body.classList.contains('leader-snapping')){
    paintConnectorSnaps(leaderPick.pts);
  }
}
function leaderFractionAt(ev){
  const p = clientToWorld(ev.clientX, ev.clientY);
  let f = fractionNearest(leaderPick.pts, p.x, p.y);
  if(ev.shiftKey){
    const sn = nearestSnapRecord(leaderPick.pts, f);
    if(sn) f = sn.f;
    leaderPick.snapName = snapNameFor(leaderPick.pts, sn);
  } else leaderPick.snapName = null;
  return f;
}

/* A merge's bars held where the owner put them. */
/* Every merge a carried set touches has its bar fixed in the same undo step;
   answers what was fixed, so a drag back can undo it. */
function fixAmalgamBars(ids, along){
  const carried = new Set(ids);
  const fixed = [];
  nodes.forEach(b=>{
    if(!isMergeNode(b) || b.bar) return;
    if(!carried.has(b.id) && !mergeMembersOf(b).some(p=> carried.has(p))) return;
    const spec = barSpecFor(b.id);
    if(!spec) return;
    b.bar = spec;
    writeBarSpec(b.id, spec);
    fixed.push(b.id);
  });
  /* A merge carried away leaves its junction, and a sum its operator, where
     it stands, and the line routes freely after it. */
  fixed.held = [];
  if(!along) carried.forEach(id=>{
    const b = nodes.get(id);
    if(!b || !isMergeNode(b) || !b.bar || 'at' in b.bar) return;
    if(edgeStyleFor('', id).bends) return;
    const rec = drawnRoutes.get(calloutEdgeKey('', id));
    const bar = amalgamBars.get(id);
    if(!rec || !rec.pts || !rec.pts.length || !bar) return;
    b.bar.at = round2(rec.pts[0][bar.axis]);
    writeBarSpec(id, b.bar);
    fixed.held.push(id);
  });
  return fixed;
}
function unfixAmalgamBars(list){
  ((list && list.held) || []).forEach(id=>{
    const b = nodes.get(id);
    if(b && b.bar){ delete b.bar.at; writeBarSpec(id, b.bar); }
  });
  (list || []).forEach(id=>{
    const b = nodes.get(id);
    if(b) b.bar = null;
    writeBarSpec(id, null);
  });
}
function openBarStretch(id, ev){
  const s = barStretchAt(id, ev.clientX, ev.clientY);
  if(!s || readOnlyView) return;
  setBarFocus(null);
  openEdgeStylePopover(s.from, id, ev);
}
