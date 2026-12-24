/* A note on a connector: at a fraction of the line's length, just off it on the
   side that reads as above, on a small plate. Always horizontal. */
// A point a given fraction of the way along a polyline, with the unit
// direction of the segment it lands on.
function pointAtFraction(pts, f){
  let total = 0;
  const lens = [];
  for(let i=0;i<pts.length-1;i++){
    const l = Math.hypot(pts[i+1].x-pts[i].x, pts[i+1].y-pts[i].y);
    lens.push(l); total += l;
  }
  if(!total) return {x:pts[0].x, y:pts[0].y, dx:1, dy:0};
  const want = total * Math.max(0, Math.min(1, f));
  let run = 0;
  for(let i=0;i<lens.length;i++){
    if(run + lens[i] >= want || i === lens.length-1){
      const t = lens[i] ? (want - run)/lens[i] : 0;
      const a = pts[i], b = pts[i+1];
      return {x: a.x + (b.x-a.x)*t, y: a.y + (b.y-a.y)*t,
              dx: (b.x-a.x)/(lens[i]||1), dy: (b.y-a.y)/(lens[i]||1)};
    }
    run += lens[i];
  }
  return {x:pts[0].x, y:pts[0].y, dx:1, dy:0};
}
/* The fraction along a polyline nearest a point (inverse of pointAtFraction);
   every segment is tested, not just vertices. */
function fractionNearest(pts, px, py){
  let total = 0; const lens = [];
  for(let i=0;i<pts.length-1;i++){
    const l = Math.hypot(pts[i+1].x-pts[i].x, pts[i+1].y-pts[i].y);
    lens.push(l); total += l;
  }
  if(!total) return 0;
  let best = 0, bestD = Infinity, run = 0;
  for(let i=0;i<lens.length;i++){
    const a = pts[i], b = pts[i+1], L = lens[i];
    if(L > 0){
      let t = ((px-a.x)*(b.x-a.x) + (py-a.y)*(b.y-a.y)) / (L*L);
      t = Math.max(0, Math.min(1, t));
      const qx = a.x + (b.x-a.x)*t, qy = a.y + (b.y-a.y)*t;
      const d = (px-qx)*(px-qx) + (py-qy)*(py-qy);
      if(d < bestD){ bestD = d; best = (run + L*t) / total; }
    }
    run += L;
  }
  return best;
}
const EDGE_NOTE_OFFSET = 11;
/* How far a plate's nearest edge stands off its line, at the least. */
const EDGE_NOTE_CLEAR = 4;
// Kept in step with .edge-note-text in the stylesheet.
/* Notes use the chart's default face, like entries and callouts. */
const EDGE_NOTE_FS = 8.5, EDGE_NOTE_FAMILY = FONT_OPTIONS[0].family;
const EDGE_NOTE_MAXW = 150, EDGE_NOTE_LINE_H = 11;
const EDGE_NOTE_FRAME_W = 0.8;      // .edge-note-plate in the stylesheet
/* A callout's leader, drawn here once routes are known (the anchor is a
   fraction of a route). In the connector layer, so the card, an entry, paints
   over the leader's end. */
const LEADER_DOT_R = 2.6;
function placePendingCallouts(from, to, pts){
  if(!pendingCallouts.size) return;
  let moved = false;
  pendingCallouts.forEach((want, id)=>{
    if(want.from !== from || want.to !== to) return;
    const n = nodes.get(id);
    pendingCallouts.delete(id);
    if(!n) return;
    const m = pointAtFraction(pts, want.at);
    const a = want.dir * Math.PI / 180;
    const cx = m.x + Math.cos(a) * want.len, cy = m.y + Math.sin(a) * want.len;
    const found = workingEntry(id);
    if(!found) return;
    const opts = entryOpts(found.entry);
    opts.pos = [Math.round(cx - n.w/2), Math.round(cy - n.h/2)];
    putEntry(found.index, found.entry, opts);
    moved = true;
  });
  if(moved) requestAnimationFrame(()=> rebuildChart());
}
function calloutEdgeKey(from, to){ return from + '::' + to; }
/* Whether the reader holds this callout (anchor or card); the drag states are
   declared later and read by name at call time. */
/* The view's scale, with a default before `vs` exists. */
function currentZoom(){
  try{ return vs; }catch(e){ return 1; }
}
/* A callout with no colour takes its connector's, worked out as routeEdge does. */
function calloutInheritedColor(n){
  if(!n || !n.leader) return null;
  try{
    const st = edgeStyleFor(n.leader.from, n.leader.to) || {};
    if(st.colorFixed && st.color) return st.color;
    const a = nodes.get(n.leader.from);
    const ring = st.fromRing || 0;
    return (a ? portRingColor(a, ring) : null) || st.color || (a && a.color) || null;
  }catch(e){ return null; }
}
function calloutBeingMoved(id){
  try{
    if(anchorDrag && anchorDrag.id === id) return true;
    /* Group carries count too, so a card is not re-placed mid-carry. */
    if(nodeDragState && nodeDragState.members &&
       nodeDragState.members.some(m=> m.id === id)) return true;
    if(nodeDragState && nodeDragState.node && nodeDragState.node.id === id) return true;
  }catch(e){ /* neither exists yet: nothing is being dragged */ }
  return false;
}
/* Each callout's offset from its anchor: what is remembered, so the card
   follows when the connector moves. */
const calloutOffsets = new Map();
/* Did the connector just move whole (every point shifted alike)? Then the
   drawing is the same, elsewhere. */
function routeShift(prev, now){
  if(!prev || !now || prev.length !== now.length || !now.length) return null;
  const dx = now[0].x - prev[0].x, dy = now[0].y - prev[0].y;
  for(let i = 1; i < now.length; i++){
    if(Math.abs((now[i].x - prev[i].x) - dx) > 0.01) return null;
    if(Math.abs((now[i].y - prev[i].y) - dy) > 0.01) return null;
  }
  return {dx, dy};
}
/* A leader's own line style, from the connectors' vocabulary, kept on the
   callout's anchor. Solid is the absent default; straight forms stay a <line>. */
function drawLeaderLine(g, a, b, ink, line){
  const ends = {x1:a.x.toFixed(2), y1:a.y.toFixed(2), x2:b.x.toFixed(2), y2:b.y.toFixed(2)};
  if(line === 'sinusoid'){
    el('path', {class:'leader-line leader-wavy', d: wavyPath([a, b], 0, 0, true),
                stroke: ink}, g);
    return;
  }
  if(line === 'double'){
    el('line', Object.assign({class:'leader-line dbl-outer', stroke: ink}, ends), g);
    el('line', Object.assign({class:'leader-line dbl-inner'}, ends), g);
    return;
  }
  const attrs = Object.assign({class:'leader-line', stroke: ink}, ends);
  if(DASH_PATTERNS[line]) attrs['stroke-dasharray'] = DASH_PATTERNS[line];
  el('line', attrs, g);
}
/* The colour of a connector's gradient at a point, from its stops; null if not
   a sweep. */
function sweepColourAt(paint, p){
  const id = /^url\(#(edgegrad-[\w-]+)\)$/.exec(paint || '');
  const grad = id && document.getElementById(id[1]);
  if(!grad) return null;
  const x1 = +grad.getAttribute('x1'), y1 = +grad.getAttribute('y1');
  const x2 = +grad.getAttribute('x2'), y2 = +grad.getAttribute('y2');
  const L2 = (x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1);
  const t = L2 ? Math.max(0, Math.min(1, ((p.x - x1) * (x2 - x1) + (p.y - y1) * (y2 - y1)) / L2)) : 0;
  const stops = [...grad.querySelectorAll('stop')].map(s=> ({
    at: parseFloat(s.getAttribute('offset')) / 100, c: s.getAttribute('stop-color')}));
  if(!stops.length) return null;
  const rgb = h=>{ const v = (h || '').replace('#', ''); const f = v.length === 3 ? v.replace(/./g, '$&$&') : v;
                   return [0, 2, 4].map(i=> parseInt(f.substr(i, 2), 16) || 0); };
  let k = 0;
  while(k < stops.length - 2 && t > stops[k + 1].at) k++;
  const a = stops[k], b = stops[Math.min(k + 1, stops.length - 1)];
  const u = b.at > a.at ? Math.max(0, Math.min(1, (t - a.at) / (b.at - a.at))) : 0;
  // Only a hex pair can be mixed by hand; anything else is the nearer stop.
  if(!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(a.c || '') || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(b.c || ''))
    return u < 0.5 ? a.c : b.c;
  const ca = rgb(a.c), cb = rgb(b.c);
  return '#' + ca.map((v, i)=> Math.round(v + (cb[i] - v) * u).toString(16).padStart(2, '0')).join('');
}
/* A callout without a colour is recoloured to its leader's once that is known. */
function recolourCalloutCard(n, ink, wear){
  const was = calloutInheritedColor(n);
  if(!was || !ink) return;
  /* `wear`: the card's paint (several colours when the line has them); typed
     words take `ink`. */
  /* …and so does the field typed over its words. */
  if(n.labelInk === was) n.labelInk = ink;
  const g = qNode(`.node[data-id="${CSS.escape(n.id)}"]`);
  if(!g) return;
  /* A drawing kept from the pass before (drawOrKeep) already wears the
     leader's colour of then, which is what changes if the leader's has. */
  const rec = drawnEntries.get(n.id);
  const from = new Set([was]);
  if(rec && rec.pieces[0] === g && rec.calloutInk) from.add(rec.calloutInk);
  const paint = wear || ink;
  from.delete(paint);
  if(from.size) g.querySelectorAll('[stroke], [fill]').forEach(e=>{
    if(from.has(e.getAttribute('stroke'))) e.setAttribute('stroke', paint);
    if(from.has(e.getAttribute('fill'))) e.setAttribute('fill', paint);
  });
  /* Recorded as part of the pass's drawing, so the card is kept next time. */
  if(rec && rec.pieces[0] === g){ rec.calloutInk = paint; rec.after = drawingSig(rec.pieces); }
}
/* `pts`: the line as drawn (callouts stand on it); `route`: the route when
   drawn through it (a curve), for bend handles; `line`: the drawn line, for
   clicks. */
function drawCalloutLeaders(from, to, pts, paint, route){
  if(pts && pts.length > 1){
    const copy = list=> list.map(q=> ({x:q.x, y:q.y}));
    drawnRoutes.set(calloutEdgeKey(from, to),
                    {from, to, pts: copy(route || pts), line: copy(pts)});
  }
  placePendingCallouts(from, to, pts);
  const list = calloutsByEdge.get(calloutEdgeKey(from, to));
  if(!list || !list.length || !pts || pts.length < 2) return;
  const routeKey = calloutEdgeKey(from, to);
  leaderRoutes.set(routeKey, pts.map(q=> ({x:q.x, y:q.y})));
  list.forEach(n=>{
    const held = leaderAnchors.get(n.id);
    /* Kept on its leg or snapped middle (settleAnchor), unless the fraction was
       set since (undo, paste, a drag). */
    const busyDot = !!(anchorDrag && anchorDrag.id === n.id);
    const f0 = n.leader.at;
    /* Only a callout put on the middle keeps to it. */
    const snap = n.leader.snap || null;
    const f = busyDot ? f0 : settleAnchor(pts, f0, snap,
                                          calloutBeingMoved(n.id) ? null : held, false, onCurve(edgeStyleFor(from, to)));
    if(Math.abs(f - n.leader.at) > 1e-4){
      n.leader.at = f;
      persistLeaderAt(n.id, f);
    }
    const m = pointAtFraction(pts, n.leader.at);
    leaderAnchors.set(n.id, heldAnchor(pts, n.leader.at));
    /* While the card or dot is held, the offset is read rather than applied. */
    const busy = calloutBeingMoved(n.id);
    const off = calloutOffsets.get(n.id);
    /* A card moved by something else (paste, undo, import): the offset yields. */
    const movedElsewhere = off &&
      (Math.abs(n.x - off.setX) > 0.25 || Math.abs(n.y - off.setY) > 0.25);
    if(!off || busy || movedElsewhere){
      calloutOffsets.set(n.id, {dx: n.x - m.x, dy: n.y - m.y, setX: n.x, setY: n.y});
    } else {
      const wx = m.x + off.dx, wy = m.y + off.dy;
      if(Math.abs(wx - n.x) > 0.25 || Math.abs(wy - n.y) > 0.25){
        placeCalloutCard(n, wx, wy);
        calloutOffsets.set(n.id, {dx: off.dx, dy: off.dy, setX: wx, setY: wy});
      }
    }
    /* A drafting leader's words stay where put; Shift snaps the angle to
       eighths. */
    const cx = n.x + n.w/2, cy = n.y + n.h/2;
    /* The leader is painted in the connector's stroke, gradient included,
       unless the callout has its own colour. */
    /* …in the colour the connector has at the anchor. */
    const own = !!(n.colors && n.colors.length);
    const ink = own ? n.colors[0] : (sweepColourAt(paint, m) || paint || 'var(--line)');
    /* The card wears the line's colours across itself, its own sweep; the leader stays the colour the line has where it leaves. */
    if(!own) recolourCalloutCard(n, ink, ownGradientOf(paint));
    /* A drafting leader: no card, words on a shelf as wide as they are, the
       leader meeting the shelf's near end (or straight up when under it). The
       shelf is drawn with the line and shares its style. */
    if(n.leader.shelf){
      /* With the anchor above the words, they hang under the shelf, so the
         leader never crosses them. */
      const hang = m.y < n.y;
      calloutLeaderSides.set(n.id, hang ? 'top' : 'bottom');
      const sy = hang ? n.y : n.y + n.h;
      const under = m.x >= n.x && m.x <= n.x + n.w;
      const end = under ? {x: m.x, y: sy} : {x: m.x <= cx ? n.x : n.x + n.w, y: sy};
      const g = el('g', {class:'callout-leader leader-shelved', 'data-id':n.id,
                         'data-from':from, 'data-to':to}, edgeLayer);
      // The leader first, so `.leader-line` in a query is the leader itself.
      drawLeaderLine(g, m, end, ink, n.leader.line);
      const shelfG = el('g', {class:'leader-shelf'}, g);
      drawLeaderLine(shelfG, {x: n.x, y: sy}, {x: n.x + n.w, y: sy}, ink, n.leader.line);
      finishLeader(g, n, m, end, ink, pts);
      return;
    }
    /* Which edge the line ends up meeting, kept for the next render — see
       calloutLeaderSide, and the port it stops from existing. */
    calloutLeaderSides.set(n.id, sideFacing(n, m.x, m.y));
    /* Carried a little into the card, since rectBorderPoint ignores rounded
       corners. */
    const rim = rectBorderPoint(n.x, n.y, n.w, n.h, cx, cy, m.x, m.y);
    const dx = cx - rim.x, dy = cy - rim.y;
    const len = Math.hypot(dx, dy);
    const into = Math.min(6, len);
    const edge = len < 0.01 ? rim : {x: rim.x + dx/len*into, y: rim.y + dy/len*into};
    const g = el('g', {class:'callout-leader', 'data-id':n.id,
                       'data-from':from, 'data-to':to}, edgeLayer);
    drawLeaderLine(g, m, edge, ink, n.leader.line);
    finishLeader(g, n, m, edge, ink, pts);
  });
}
/* A callout card put somewhere by arithmetic rather than by hand: drawn
   there now, and written into its entry. */
function placeCalloutCard(n, wx, wy){
  nudgeCalloutCard(n.id, wx - n.x, wy - n.y);
  n.x = wx; n.y = wy;
  n.pos = {x: wx + (n.growShiftX || 0), y: wy + (n.growShift || 0)};
  const found = workingEntry(n.id);
  if(found){
    const o = entryOpts(found.entry);
    /* Two decimals, so following does not drift. */
    o.pos = [+(wx + (n.growShiftX || 0)).toFixed(2), +(wy + (n.growShift || 0)).toFixed(2)];
    putEntry(found.index, found.entry, o);
  }
}
/* The anchor's dot and the two invisible handles over the line and the
   dot, the same for a leader to a card and one to a shelf. */
function finishLeader(g, n, m, edge, ink, pts){
  /* Only the dot in the hand is drawn lifted. */
  const carried = !!(anchorDrag && anchorDrag.moved && anchorDrag.id === n.id);
  el('circle', {class: carried ? 'leader-dot lifted' : 'leader-dot',
                cx:m.x.toFixed(2), cy:m.y.toFixed(2),
                r:LEADER_DOT_R, fill:ink}, g);
  /* The dot is a handle: it slides along the connector and the card follows,
     keeping its offset. A larger invisible circle catches the pointer. */
  if(!readOnlyView){
    /* The leader line is a hit target for choosing its look; laid under the
       dot's handle. */
    const lineHit = el('line', {class:'leader-line-hit', 'data-id':n.id,
                                x1:m.x.toFixed(2), y1:m.y.toFixed(2),
                                x2:edge.x.toFixed(2), y2:edge.y.toFixed(2),
                                'stroke-width': Math.max(4, 9 / (currentZoom() || 1))},
                       leaderHitLayer);
    lineHit.addEventListener('mousedown', ev=> ev.stopPropagation());
    /* Sized in screen pixels. */
    const hit = el('circle', {class:'leader-dot-hit', 'data-id':n.id,
                              cx:m.x.toFixed(2), cy:m.y.toFixed(2),
                              r: Math.max(5, 11 / (currentZoom() || 1))}, leaderHitLayer);
    el('title', {}, hit).textContent =
      'Drag along the connector to move where this callout attaches';
    /* The dot grows under the pointer (set by hand: dot and handle are in
       different layers). */
    const dot = g.querySelector('.leader-dot');
    if(dot){
      hit.addEventListener('mouseenter', ()=> dot.classList.add('lifted'));
      hit.addEventListener('mouseleave', ()=> dot.classList.remove('lifted'));
    }
    const route = pts.map(q=> ({x:q.x, y:q.y}));
    hit.addEventListener('mousedown', ev=> beginAnchorDrag(ev, n.id, route));
  }
}
/* Sliding an anchor along its connector: grid steps by default, Ctrl off the
   grid, Shift snaps to ends, quarters and middle (shown as beads). The card
   keeps its place relative to the line. */
// `var`: read by the leader drawing above before this line runs.
var anchorDrag = null;
/* Half of an upright card's extent across a line whose left hand is (lx, ly). */
function halfAcross(n, lx, ly){
  return Math.abs(lx) * n.w/2 + Math.abs(ly) * n.h/2;
}
/* Where the card's top-left goes for a dot at `at`, keeping to the hand of
   the line, the clearance and the lead it was picked up with. */
function cardBesideLine(st, n, at){
  const lx = at.dy, ly = -at.dx;
  const out = st.side * (halfAcross(n, lx, ly) + st.gap);
  return {x: at.x + at.dx*st.along + lx*out - n.w/2,
          y: at.y + at.dy*st.along + ly*out - n.h/2};
}
function polylineLength(pts){
  let t = 0;
  for(let i = 1; i < pts.length; i++) t += Math.hypot(pts[i].x - pts[i-1].x, pts[i].y - pts[i-1].y);
  return t;
}
window.addEventListener('mousemove', ev=>{
  const st = anchorDrag;
  if(!st) return;
  if(!st.moved){
    if(Math.hypot(ev.clientX - st.startX, ev.clientY - st.startY) < DRAG_THRESHOLD) return;
    st.moved = true;
    document.body.classList.add('leader-reaiming');
  }
  const n = nodes.get(st.id);
  if(!n) return;
  st.at = anchorFractionAt(ev, st);
  const at = pointAtFraction(st.pts, st.at);
  n.leader.at = st.at;
  if(st.snap) n.leader.snap = st.snap; else delete n.leader.snap;
  /* `pos` too: the renderer reads y back from it. */
  const place = cardBesideLine(st, n, at);
  n.x = place.x;
  n.y = place.y;
  n.pos = {x: n.x + (n.growShiftX || 0), y: n.y + (n.growShift || 0)};
  document.body.classList.toggle('leader-snapping', !!ev.shiftKey);
  while(leaderPickLayer.firstChild) leaderPickLayer.removeChild(leaderPickLayer.firstChild);
  if(ev.shiftKey) paintConnectorSnaps(st.pts);
  renderNodes();
  redrawEdges();
  applyVisibility();
  if(selectedId && nodes.has(selectedId)) paintSelectionHighlight(selectedId);
  followStyleBar();
  paintMultiSelection();
});
window.addEventListener('mouseup', ()=>{
  const st = anchorDrag;
  anchorDrag = null;
  if(!st) return;
  document.body.classList.remove('leader-reaiming');
  document.body.classList.remove('leader-snapping');
  while(leaderPickLayer.firstChild) leaderPickLayer.removeChild(leaderPickLayer.firstChild);
  if(!st.moved) return;
  /* The click that ends this drag would otherwise reach the canvas and
     close the card the reader is working in. */
  leaderJustPlaced = true;
  setTimeout(()=>{ leaderJustPlaced = false; }, 0);
  const n = nodes.get(st.id);
  if(!n) return;
  applyEdit(()=>{
    const found = workingEntry(st.id);
    if(!found) return;
    const opts = entryOpts(found.entry);
    opts.leader = Object.assign({}, opts.leader, {at: +st.at.toFixed(4)});
    // The kind of place it was put on, or none: see settleAnchor.
    if(st.snap) opts.leader.snap = st.snap; else delete opts.leader.snap;
    /* Two decimals, not grid-rounded, so the leader does not tilt a little on
       every release. */
    opts.pos = [+(n.x + (n.growShiftX || 0)).toFixed(2), +(n.y + ((n && n.growShift) || 0)).toFixed(2)];
    putEntry(found.index, found.entry, opts);
  });
});
/* Where a segment from an outside point to a rectangle's centre crosses its
   border (ray/slab). */
function rectBorderPoint(x, y, w, h, cx, cy, fromX, fromY){
  const dx = cx - fromX, dy = cy - fromY;
  if(!dx && !dy) return {x:cx, y:cy};
  const tx = dx ? (w/2) / Math.abs(dx) : Infinity;
  const ty = dy ? (h/2) / Math.abs(dy) : Infinity;
  const t = Math.min(tx, ty);
  return {x: cx - dx*t, y: cy - dy*t};
}

/* Double-click a note to edit it, as for an entry. */
function wireNoteEditing(g, from, to, pts){
  g.style.pointerEvents = 'auto';
  /* A reader can neither move a note nor write in it, so it offers no
     gesture: an I-beam over words nobody can edit is a promise the page
     does not keep. */
  g.style.cursor = readOnlyView ? 'default' : 'grab';
  g.addEventListener('mousedown', ev=>{
    ev.stopPropagation();
    beginNoteDrag(ev, from, to, pts);
  });
  g.addEventListener('click', ev=> ev.stopPropagation());
  g.addEventListener('dblclick', ev=>{
    ev.stopPropagation(); ev.preventDefault();
    if(readOnlyView) return;
    openEdgeNoteEditor(from, to);
  });
}
/* Sliding a note along its connector, with the same grid, Ctrl and Shift rules
   as a callout's anchor. */
let noteDrag = null;
/* Which way "above" points on a leg: left of travel (+1) or right (−1). */
function noteSideOfLeg(m){
  let px = -m.dy, py = m.dx;
  return (Math.abs(py) > Math.abs(px) ? py > 0 : px > 0) ? -1 : 1;
}
/* -1 when a note moved from one place on the line to another must turn
   its word to stay on the same side of it. */
function noteSideTurn(pts, a, b){
  if(!pts || pts.length < 2 || !(typeof a === 'number') || !(typeof b === 'number')) return 1;
  return noteSideOfLeg(pointAtFraction(pts, a)) * noteSideOfLeg(pointAtFraction(pts, b));
}
window.addEventListener('mousemove', ev=>{
  const st = noteDrag;
  if(!st) return;
  if(!st.moved){
    if(Math.hypot(ev.clientX - st.startX, ev.clientY - st.startY) < DRAG_THRESHOLD) return;
    st.moved = true;
    st.before = takeSnapshot();
    document.body.classList.add('leader-reaiming');
  }
  const was = st.at;
  st.at = anchorFractionAt(ev, st);
  /* Live on the drawn style, without a step of undo per frame — the drop
     below is what writes it down. The same shape the bend drag uses. */
  const kept = edgeStyleFor(st.from, st.to);
  /* Carried round a bend, a note keeps to its side of the line. */
  const side = noteSideTurn(st.pts, was, st.at);
  const pos = kept.notePos || 'above';
  const turned = side < 0 && (pos === 'above' || pos === 'below') ? (pos === 'above' ? 'below' : 'above') : pos;
  setEdgeStyleOverride(st.from, st.to, Object.assign({}, kept, {noteAt: st.at, noteSnap: st.snap || null, notePos: turned}));
  document.body.classList.toggle('leader-snapping', !!ev.shiftKey);
  while(leaderPickLayer.firstChild) leaderPickLayer.removeChild(leaderPickLayer.firstChild);
  // A note says which place it has taken; see paintConnectorSnaps.
  if(ev.shiftKey) paintConnectorSnaps(st.pts, st.at);
  redrawEdges();
  applyVisibility();
  followStyleBar();
});
window.addEventListener('mouseup', ()=>{
  const st = noteDrag;
  noteDrag = null;
  if(!st) return;
  document.body.classList.remove('leader-reaiming');
  document.body.classList.remove('leader-snapping');
  while(leaderPickLayer.firstChild) leaderPickLayer.removeChild(leaderPickLayer.firstChild);
  if(!st.moved) return;
  /* The click that ends the drag would otherwise reach the connector under
     it and re-open the panel on top of what was just done. */
  suppressNodeClick = true;
  setTimeout(()=>{ suppressNodeClick = false; }, 0);
  applyEdit(()=>{
    const kept = edgeStyleFor(st.from, st.to);
    setEdgeStyleOverride(st.from, st.to,
      Object.assign({}, kept, {noteAt: +st.at.toFixed(4), noteSnap: st.snap || null},
                    kept.notePos && kept.notePos !== 'above' ? {} : {notePos: undefined}));
  }, st.before);
  refreshSaveUI();
});
/* A connector's note is a plate on, above or below the line; cards on leaders
   are callouts. */
/* A note asked for but not yet written: the one case where an empty plate is
   drawn, so the field has somewhere to open. `var`: read by the first draw. */
var noteStarting = null;
/* Where a sum's operator stands: on the joint for a sum of two; for more, on
   each stretch of bar between two numbers (the joint if inside it, else the
   stretch's middle). */
function mathJointOf(bj, from){
  const lands = bj.lands || [];
  const k = lands.findIndex(l=> l.from === from);
  if(k <= 0 || lands.length < 3) return bj;
  const a = lands[k - 1], b = lands[k], lo = Math.min(a.off, b.off), hi = Math.max(a.off, b.off);
  if(bj.junction > lo + 0.5 && bj.junction < hi - 0.5) return bj;
  return {to: bj.to, at: {x: (a.at.x + b.at.x) / 2, y: (a.at.y + b.at.y) / 2}, ux: bj.ux, uy: bj.uy};
}
/* How tall a sum's sign is drawn: its strokes' cell of ten, in chart units. */
const MATH_SIGN_H = 11;
/* A glyph's strokes (STROKE_CHARS: absolute M, L, H, V, C, A, Z) scaled by k
   and moved to (ox, oy). */
function placedStrokes(d, k, ox, oy){
  const ARGS = {M: 2, L: 2, H: 1, V: 1, C: 6, A: 7};
  const X = v=> +(ox + v * k).toFixed(2), Y = v=> +(oy + v * k).toFixed(2), S = v=> +(v * k).toFixed(2);
  const out = [];
  let cmd = null, a = [];
  for(const tk of d.match(/[MLHVCAZ]|-?(?:\d+\.?\d*|\.\d+)/g) || []){
    if(tk === 'Z'){ out.push('Z'); continue; }
    if(/[MLHVCA]/.test(tk)){ cmd = tk; a = []; continue; }
    a.push(+tk);
    if(a.length < ARGS[cmd]) continue;
    if(cmd === 'H') out.push('H' + X(a[0]));
    else if(cmd === 'V') out.push('V' + Y(a[0]));
    else if(cmd === 'A') out.push(`A${S(a[0])} ${S(a[1])} ${a[2]} ${a[3]} ${a[4]} ${X(a[5])} ${Y(a[6])}`);
    else{
      const pts = [];
      for(let n = 0; n < a.length; n += 2) pts.push(X(a[n]) + ' ' + Y(a[n + 1]));
      out.push(cmd + pts.join(' '));
      if(cmd === 'M') cmd = 'L';
    }
    a = [];
  }
  return out.join('');
}
/* A sum's operator wears the colours that meet at it, in bar order, as the
   junction's bead of a merge does. */
function mathJointPaint(bj, from, at, reach){
  const lands = (bj.lands || []).slice().sort((a, b)=> a.off - b.off);
  const k = lands.findIndex(l=> l.from === from);
  const two = lands.length < 3 || k <= 0 ? lands : [lands[k - 1], lands[k]];
  const inks = two.map(l=> l.ink).filter(Boolean);
  if(!inks.length) return null;
  return makeEdgeGradient(inks, [{x: at.x - bj.ux * reach, y: at.y - bj.uy * reach},
                                 {x: at.x + bj.ux * reach, y: at.y + bj.uy * reach}]);
}
function drawEdgeNote(text, pts, pos, from, to, at, paint, bg){
  /* An empty note is drawn only while being written; an emptied note is deleted
     on commit. */
  const writing = (nodeEditorTarget && nodeEditorTarget.kind === 'note' &&
                   nodeEditorTarget.from === from && nodeEditorTarget.to === to) ||
                  (noteStarting && noteStarting.from === from && noteStarting.to === to);
  if(!text && !writing) return;
  /* One operator between two numbers: the first number's connector draws none. */
  const sum = !writing && isMathEdge(from, to) ? nodes.get(to) : null;
  if(sum && sum.mathFirst === from) return;
  if(sum && typeof at !== 'number') at = 1;
  /* Where along the line it rides; dragged by the plate (see noteDrag). */
  const stored = (typeof at === 'number' && at >= 0 && at <= 1) ? at : 0.5;
  /* Kept as a place on a leg (settleAnchor); a newer fraction is taken as it
     stands. */
  const key = calloutEdgeKey(from, to);
  const held = noteAnchors.get(key);
  let sliding = false;
  try{ sliding = !!(noteDrag && noteDrag.from === from && noteDrag.to === to); }catch(e){}
  const styleNow = edgeStyleFor(from, to);
  /* A note that has never been moved stands on the middle, and belongs
     there in the same way as one put there with Shift. */
  const snap = styleNow.noteSnap || (Math.abs(stored - 0.5) < 1e-9 ? 'mid' : null);
  let f = sliding ? stored : settleAnchor(pts, stored, snap, held, false, onCurve(styleNow));
  if(Math.abs(f - stored) > 1e-4){
    f = +f.toFixed(4);
    setEdgeStyleOverride(from, to, Object.assign({}, styleNow, {noteAt: f}));
  }
  const m = pointAtFraction(pts, f);
  noteAnchors.set(key, heldAnchor(pts, f));
  // The perpendicular, pointing up for a horizontal run and left for a vertical
  // one, flipped for below.
  let px = -m.dy, py = m.dx;
  if(Math.abs(py) > Math.abs(px) ? py > 0 : px > 0){ px = -px; py = -py; }
  // "on" puts the plate on the line.
  const off = pos === 'on' ? 0 : (pos === 'below' ? -EDGE_NOTE_OFFSET : EDGE_NOTE_OFFSET);
  let x = m.x + px * off;
  let y = m.y + py * off;
  /* A sum's operator stands over the joint where its numbers' lines meet;
     placed once its size is known. */
  const joint = sum && barJointNow && barJointNow.to === to ? mathJointOf(barJointNow, from) : null;
  if(joint){ x = joint.at.x; y = joint.at.y - EDGE_NOTE_OFFSET; }
  const jointBar = joint ? barJointNow : null;
  /* Only the side asked for: notes are placed by the reader, never moved away
     from entries. */
  const g = el('g', {class:'edge-note' + (joint ? ' math-op' : ''), 'data-from':from, 'data-to':to}, arrowLayer);
  /* A sum's operator is its junction: taken in hand, it carries the result
     along the bar, never itself along a number's line. */
  if(joint && !readOnlyView){
    g.addEventListener('mousedown', ev=>{
      if(ev.button !== 0) return;
      if(holdJunction(ev, to, joint.ux)){ ev.preventDefault(); ev.stopImmediatePropagation(); }
    }, true);
  }
  /* Written along the line when asked (noteAlong), except while being edited. */
  if(styleNow.noteAlong && text && !writing && !sum){
    wireNoteEditing(g, from, to, pts);
    drawNoteAlong(g, text, pts, f, m, px, py, pos, paint, bg, styleNow);
    return;
  }
  /* Double-click opens the field over the plate; wireNoteEditing is the one
     place the gestures are wired. */
  wireNoteEditing(g, from, to, pts);
  /* The plate's frame and corners are the note's own, set from its hover
     bar; a bare note is its words on whatever ground it names. */
  const noteStyle = edgeStyleFor(from, to);
  const plate = el('rect', {class:'edge-note-plate' + (noteStyle.noteFrame ? '' : ' bare'),
                            rx: noteStyle.noteSquare ? 0 : 3}, g);
  const t = el('text', {class:'edge-note-text', x, y}, g);
  /* In the connector's ink (gradients included); no colour control. */
  /* The plate's background, if the connector names one. */
  if(bg) plate.style.fill = bg;
  if(paint){
    paint = ownGradientOf(paint);
    t.style.fill = paint;
    /* The frame takes the connector's paint too. */
    if(noteStyle.noteFrame) plate.style.stroke = paint;
  }
  /* Laid out by renderNodeText, so notes take all text markup. Each tspan is
     placed at an absolute x, so centring comes from the layout. */
  /* Inline style: the stylesheet's text-anchor:middle beats an attribute. */
  t.style.textAnchor = 'start';
  const fit = { maxWidth: EDGE_NOTE_MAXW, fontSize: EDGE_NOTE_FS, family: EDGE_NOTE_FAMILY };
  const maxChars = Math.max(10, Math.round(EDGE_NOTE_MAXW / (EDGE_NOTE_FS * 0.58)));
  /* A sum's sign is drawn in the strokes the buttons draw it in. */
  const sign = sum && STROKE_CHARS[mathOpOf(text)];
  const k = MATH_SIGN_H / 10;
  let signPath = null;
  if(sign){
    /* Laid out in the chart's own units, so a gradient across the square
       reads the same on the sign as on its frame. */
    signPath = el('path', {class: 'edge-note-sign', d: placedStrokes(sign[1], k, x - sign[0] * k / 2, y - 5 * k),
                           fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round'}, g);
    t.remove();
  } else renderNodeText(t, text, y, x, maxChars, EDGE_NOTE_LINE_H, EDGE_NOTE_FS / NODE_FS,
                 {fontSize: EDGE_NOTE_FS, family: EDGE_NOTE_FAMILY}, fit);
  // Sized from what the text actually measures, so the plate fits the
  // words rather than a guess at their width.
  /* Sized from the ink, a pixel clear of the frame (see textInsetFor). */
  const ink = signPath ? null : inkBoxOf(t, Array.from(g.childNodes).filter(c=> c !== t && c !== plate));
  const bb = signPath ? {x: x - sign[0] * k / 2, y: y - GRID / 2, width: sign[0] * k, height: GRID}
                     : (ink || t.getBBox());
  const inset = TEXT_GAP + (noteStyle.noteFrame ? EDGE_NOTE_FRAME_W / 2 : 0);
  /* An empty plate gets the size of a short word. */
  const emptyW = EDGE_NOTE_FS * 4, emptyH = EDGE_NOTE_LINE_H;
  const tw = bb.width || emptyW, th = bb.height || emptyH;
  const tx = bb.width ? bb.x : (x - emptyW/2), ty = bb.height ? bb.y : (y - emptyH*0.75);
  let px2 = tx - inset, py2 = ty - inset, pw = tw + inset*2, ph = th + inset*2;
  /* A sum's sign is one grid cell, the smallest entry, whatever the sign. */
  if(sum){
    const cx = tx + tw / 2, cy = ty + th / 2;
    pw = ph = Math.max(GRID, tw, th);
    px2 = cx - pw / 2; py2 = cy - ph / 2;
    /* …in the colours that meet there, across the square as it stands. */
    const ink = jointBar && mathJointPaint(jointBar, from, {x: cx, y: cy}, pw / 2);
    if(ink){
      t.style.fill = ink;
      if(noteStyle.noteFrame) plate.style.stroke = ink;
      paint = ink;
    }
    if(signPath) signPath.style.stroke = paint || 'currentColor';
  }
  /* Rounded no more than its inset (see inkCornerR). */
  if(!noteStyle.noteSquare) plate.setAttribute('rx', inset.toFixed(2));
  plate.setAttribute('x', px2.toFixed(2));
  plate.setAttribute('y', py2.toFixed(2));
  plate.setAttribute('width', pw.toFixed(2));
  plate.setAttribute('height', ph.toFixed(2));
  /* The plate is placed, not the text's anchor, so above and below mirror and
     on is centred. */
  /* …and its near edge clears the line (its half extent along the
     perpendicular). */
  let cxT = x, cyT = y;
  if(joint){
    /* It stood over the joint by the plate's own size, clear of the bar
       and to one side of the arrow… */
    /* A sum's operator stands on the joint where the arrow leaves the bar. */
    const J = joint.at;
    cxT = J.x;
    cyT = J.y;
  } else if(pos !== 'on'){
    const plen = Math.hypot(px, py) || 1, ux = px / plen, uy = py / plen;
    const reach = Math.abs(ux) * pw / 2 + Math.abs(uy) * ph / 2;
    const want = Math.max(EDGE_NOTE_OFFSET, EDGE_NOTE_CLEAR + reach);
    const sgn = pos === 'below' ? -1 : 1;
    cxT = m.x + ux * want * sgn; cyT = m.y + uy * want * sgn;
  }
  const dx = cxT - (px2 + pw/2), dy = cyT - (py2 + ph/2);
  if(Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01){
    g.setAttribute('transform', `translate(${dx.toFixed(2)},${dy.toFixed(2)})`);
  }
}

/* A note written along its line, on an offset copy of the line on the note's
   side ("on" writes on the line over a band of ground). Leftward lines are
   reversed so text is never upside down. Plain words only. */
let noteAlongSeq = 0;
/* How round a corner the words take. */
const NOTE_ALONG_TURN = EDGE_NOTE_FS * 3.2;
function noteAlongFillet(pts, side){
  if(pts.length < 3) return pts.slice();
  const out = [pts[0]];
  for(let i = 1; i < pts.length - 1; i++){
    const a = pts[i-1], p = pts[i], b = pts[i+1];
    const la = Math.hypot(p.x - a.x, p.y - a.y), lb = Math.hypot(b.x - p.x, b.y - p.y);
    if(!la || !lb){ out.push(p); continue; }
    const ux = (p.x - a.x) / la, uy = (p.y - a.y) / la, vx = (b.x - p.x) / lb, vy = (b.y - p.y) / lb;
    const turn = Math.acos(Math.max(-1, Math.min(1, ux*vx + uy*vy)));
    if(turn < 0.05){ out.push(p); continue; }
    /* The outside of a turn is not rounded: words go round the corner at full
       distance (see drawNoteAlong). */
    if(side && ((uy + vy) * (vx - ux) - (ux + vx) * (vy - uy)) * side < 0){
      out.push({x: p.x, y: p.y, outer: true});
      continue;
    }
    // As round as the legs allow: never past the middle of either.
    const cut = Math.min(NOTE_ALONG_TURN * Math.tan(turn / 2), la / 2, lb / 2);
    const s0 = {x: p.x - ux*cut, y: p.y - uy*cut}, s1 = {x: p.x + vx*cut, y: p.y + vy*cut};
    // A quadratic through the corner, sampled finely enough to read as an arc.
    for(let k = 0; k <= 8; k++){
      const t = k / 8, u = 1 - t;
      out.push({x: u*u*s0.x + 2*u*t*p.x + t*t*s1.x, y: u*u*s0.y + 2*u*t*p.y + t*t*s1.y});
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
function drawNoteAlong(g, text, pts, f, m, px, py, pos, paint, bg, style){
  /* As far off the line as a level plate's middle (EDGE_NOTE_OFFSET). */
  const reach = EDGE_NOTE_OFFSET;
  const off = pos === 'on' ? 0 : reach * (pos === 'below' ? -1 : 1);
  // The side asked for, as a multiple of the line's own left normal.
  const sign = (m.dy * px - m.dx * py) >= 0 ? 1 : -1;
  /* Points closer than a tenth of a unit merge, so each has a direction. */
  const line = [];
  noteAlongFillet(pts, off * sign).forEach(p=>{
    const q = line[line.length - 1];
    if(!q || Math.hypot(p.x - q.x, p.y - q.y) > 0.1) line.push(p);
  });
  /* Each point moves along the bisector of its legs, keeping both at the full
     distance. */
  const unit = (a, b)=>{ const L = Math.hypot(b.x - a.x, b.y - a.y) || 1; return {x: (b.x - a.x) / L, y: (b.y - a.y) / L}; };
  const moved = line.flatMap((p, i)=>{
    const u = i > 0 ? unit(line[i-1], p) : unit(p, line[i+1] || p);
    const v = i < line.length - 1 ? unit(p, line[i+1]) : u;
    /* An outside corner, left sharp by the rounding: an arc round it at
       the full distance, from the one leg's side to the other's. */
    if(p.outer){
      const a0 = Math.atan2(-u.x * sign * off, u.y * sign * off);
      let sweep = Math.atan2(-v.x * sign * off, v.y * sign * off) - a0;
      while(sweep > Math.PI) sweep -= 2 * Math.PI;
      while(sweep < -Math.PI) sweep += 2 * Math.PI;
      const r = Math.abs(off), steps = 8;
      return Array.from({length: steps + 1}, (_, k)=>{
        const ang = a0 + sweep * k / steps;
        return {x: p.x + r * Math.cos(ang), y: p.y + r * Math.sin(ang)};
      });
    }
    let nx = (u.y + v.y), ny = -(u.x + v.x);
    const L = Math.hypot(nx, ny);
    if(L < 1e-6){ nx = u.y; ny = -u.x; } else { nx /= L; ny /= L; }
    const k = Math.max(0.5, nx * u.y - ny * u.x);
    return [{x: p.x + nx * off * sign / k, y: p.y + ny * off * sign / k}];
  });
  let total = 0;
  for(let i = 1; i < moved.length; i++) total += Math.hypot(moved[i].x - moved[i-1].x, moved[i].y - moved[i-1].y);
  /* Words stand level with their point on the line, not the same fraction of
     the copy. */
  let at = alongNearest(moved, alongPoint(pts, f));
  const leftwards = m.dx < -1e-6 || (Math.abs(m.dx) <= 1e-6 && m.dy < 0);
  const run = leftwards ? moved.slice().reverse() : moved;
  if(leftwards) at = total - at;
  const id = 'note-along-' + (++noteAlongSeq);
  el('path', {id, class:'edge-note-along-path', fill:'none', stroke:'none',
              d: run.map((p, i)=> (i ? 'L' : 'M') + p.x.toFixed(2) + ',' + p.y.toFixed(2)).join(' ')}, g);
  /* The paper ring round the words is a second copy drawn first (paint-order
     fails along a path). */
  const words = stripMarkup(text).replace(/\s+/g, ' ').trim();
  /* Centred on the line by their ink. */
  const lay = (cls)=>{
    const t = el('text', {class:'edge-note-text ' + cls}, g);
    t.style.textAnchor = 'middle';
    const tp = el('textPath', {href: '#' + id}, t);
    const span = el('tspan', {}, tp);
    span.textContent = words;
    return {t, tp, span};
  };
  const ring = lay('edge-note-along-ring');
  const ink = lay('edge-note-along' + (pos === 'on' ? ' on-line' : ''));
  const measured = noteAlongMeasure(words, ink.t);
  const inkH = measured.ink;
  [ring, ink].forEach(w=> w.span.setAttribute('dy', ((inkH.up - inkH.down) / 2).toFixed(2)));
  if(paint) ink.t.style.fill = ownGradientOf(paint);
  if(bg) ring.t.style.stroke = bg;
  /* Held inside the line: a note slid near an end ran its words off it,
     and a path drops the letters it has no room for. */
  const half = measured.len / 2;
  if(half * 2 >= total) at = total / 2;
  else at = Math.max(half, Math.min(total - half, at));
  ring.tp.setAttribute('startOffset', at.toFixed(2));
  ink.tp.setAttribute('startOffset', at.toFixed(2));
  /* A band of ground round the words, bending with them, with the connector's
     ink at its edges when framed: the plate laid along the line. */
  if(half > 0){
    /* Framed by the same flag as a level note; old noteAlongFrame is read too. */
    const framed = noteFramed(style);
    const pad = TEXT_GAP;
    /* The letters' ink, scaled to the length the path actually gives
       them (its advance and the canvas's can differ by a hair). */
    const k = inkH.adv ? half * 2 / inkH.adv : 1;
    const a0 = Number.isFinite(inkH.from) ? at + inkH.from * k : at - half;
    const a1 = Number.isFinite(inkH.to) ? at + inkH.to * k : at + half;
    const piece = alongSlice(run, a0 - pad, a1 + pad);
    /* The ink runs a frame's width past the ground at each end. */
    const outer = alongSlice(run, a0 - pad - EDGE_NOTE_FRAME_W, a1 + pad + EDGE_NOTE_FRAME_W);
    if(piece.length > 1){
      /* A step a hair long at an end would turn its square cap askew. */
      const thin = (q)=> q.filter((p, i)=> i === 0 || i === q.length - 1 ||
        (Math.hypot(p.x - q[0].x, p.y - q[0].y) > 0.5 && Math.hypot(p.x - q[q.length - 1].x, p.y - q[q.length - 1].y) > 0.5));
      const dOf = (q)=> thin(q).map((p, i)=> (i ? 'L' : 'M') + p.x.toFixed(2) + ',' + p.y.toFixed(2)).join(' ');
      const d = dOf(piece);
      const band = inkH.up + inkH.down + TEXT_GAP * 2;
      const round = !!(style && style.noteSquare === false);
      /* Ends cut square; rounding applies to turns. */
      const look = {fill:'none', 'stroke-linecap': 'butt',
                    'stroke-linejoin': round ? 'round' : 'miter'};
      /* Round and straight, it is a plate turned to the line's angle, with
         a plate's corners — rounded by its inset, as the level one is. */
      const p0 = piece[0], pN = piece[piece.length - 1];
      const L = Math.hypot(pN.x - p0.x, pN.y - p0.y);
      const straight = L > 0 && piece.every(q=>
        Math.abs((q.x - p0.x) * (pN.y - p0.y) - (q.y - p0.y) * (pN.x - p0.x)) / L < 0.05);
      if(round && straight){
        const turn = `translate(${((p0.x + pN.x) / 2).toFixed(2)} ${((p0.y + pN.y) / 2).toFixed(2)}) ` +
                     `rotate(${(Math.atan2(pN.y - p0.y, pN.x - p0.x) * 180 / Math.PI).toFixed(3)})`;
        const box = (cls, w, h, r)=> el('rect', {class: cls, x: (-w / 2).toFixed(2), y: (-h / 2).toFixed(2),
          width: w.toFixed(2), height: h.toFixed(2), rx: r.toFixed(2), transform: turn});
        const ground = box('edge-note-along-ground plate-like', L, band, TEXT_GAP);
        if(bg) ground.style.fill = bg;
        g.insertBefore(ground, ring.t);
        if(framed){
          const F = EDGE_NOTE_FRAME_W;
          const edge = box('edge-note-along-frame plate-like', L + F * 2, band + F * 2, TEXT_GAP + F);
          if(paint) edge.style.fill = paint;
          g.insertBefore(edge, ground);
        }
        return;
      }
      /* Bent with a curve, the band's joins are round: a miter on its dense
         points stands out as a spike. */
      if(!straight) look['stroke-linejoin'] = 'round';
      const ground = el('path', Object.assign({class:'edge-note-along-ground', d,
                                               'stroke-width': band.toFixed(2)}, look));
      if(bg) ground.style.stroke = bg;
      g.insertBefore(ground, ring.t);
      if(framed){
        const edge = el('path', Object.assign({class:'edge-note-along-frame', d: outer.length < 2 ? d : dOf(outer),
                                               'stroke-width': (band + EDGE_NOTE_FRAME_W * 2).toFixed(2)}, look));
        if(paint) edge.style.stroke = paint;
        g.insertBefore(edge, ground);
      }
    }
  }
}
/* Whether a note is framed (noteFrame, or the old noteAlongFrame). */
function noteFramed(style){
  return !!style && (style.noteFrame !== false || style.noteAlongFrame === true);
}
/* A note's ink and advance along a line, cached by words and face (faceOf);
   cleared by fontsLanded. */
const noteAlongCache = new Map();
function noteAlongMeasure(words, t){
  const face = faceOf(t);
  const key = words + '\u0000' + face.font + '\u0000' + face.spacing;
  const hit = noteAlongCache.get(key);
  if(hit) return hit;
  let len = 0;
  try{ len = t.getComputedTextLength(); }catch(e){}
  const out = {ink: noteAlongInk(words, face), len};
  if(noteAlongCache.size >= MEASURE_CACHE_MAX) noteAlongCache.clear();
  noteAlongCache.set(key, out);
  return out;
}
function noteAlongInk(words, face){
  const fallback = {up: EDGE_NOTE_FS * 0.72, down: EDGE_NOTE_FS * 0.21};
  if(!inkCtx || !words || !face) return fallback;
  inkCtx.font = `${face.style} ${face.weight} ${(face.size || EDGE_NOTE_FS) * INK_SCALE}px ${face.family}`;
  const m = inkCtx.measureText(words);
  if(!Number.isFinite(m.actualBoundingBoxAscent) || !(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent > 0)) return fallback;
  /* …and across: the ink's start and end against the advance, centred on the
     given point, so the band fits the letters like a plate. */
  const adv = m.width / INK_SCALE;
  const l = Number.isFinite(m.actualBoundingBoxLeft) ? m.actualBoundingBoxLeft / INK_SCALE : 0;
  const r = Number.isFinite(m.actualBoundingBoxRight) ? m.actualBoundingBoxRight / INK_SCALE : adv;
  return {up: m.actualBoundingBoxAscent / INK_SCALE, down: Math.max(0, m.actualBoundingBoxDescent / INK_SCALE),
          from: -adv / 2 - l, to: -adv / 2 + r, adv};
}
/* The point a fraction of the way along a line, by length. */
function alongPoint(pts, f){
  let total = 0;
  for(let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i-1].x, pts[i].y - pts[i-1].y);
  let left = total * Math.max(0, Math.min(1, f));
  for(let i = 1; i < pts.length; i++){
    const L = Math.hypot(pts[i].x - pts[i-1].x, pts[i].y - pts[i-1].y);
    if(left <= L && L > 0){
      const t = left / L;
      return {x: pts[i-1].x + (pts[i].x - pts[i-1].x) * t, y: pts[i-1].y + (pts[i].y - pts[i-1].y) * t};
    }
    left -= L;
  }
  return pts[pts.length - 1];
}
/* How far along a line the point of it nearest to a given one lies. */
function alongNearest(pts, q){
  let best = Infinity, bestAt = 0, run = 0;
  for(let i = 1; i < pts.length; i++){
    const a = pts[i-1], b = pts[i];
    const dx = b.x - a.x, dy = b.y - a.y, L2 = dx*dx + dy*dy, L = Math.sqrt(L2);
    const t = L2 ? Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / L2)) : 0;
    const d = Math.hypot(a.x + dx*t - q.x, a.y + dy*t - q.y);
    if(d < best - 1e-9){ best = d; bestAt = run + L * t; }
    run += L;
  }
  return bestAt;
}
/* The stretch of a line between two lengths along it, as points. */
function alongSlice(pts, s0, s1){
  const out = [];
  let run = 0;
  for(let i = 1; i < pts.length; i++){
    const a = pts[i-1], b = pts[i];
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    const at = (s)=> ({x: a.x + (b.x - a.x) * (s - run) / (L || 1), y: a.y + (b.y - a.y) * (s - run) / (L || 1)});
    if(run + L >= s0 && run <= s1){
      if(!out.length) out.push(at(Math.max(s0, run)));
      if(run + L <= s1) out.push(b); else { out.push(at(s1)); break; }
    }
    run += L;
  }
  return out;
}
// The outward normal of the side a port sits on.

/* Shift snaps an anchor to twentieths of the line: fine enough for a dozen
   remarks, coarse enough that two readers land on the same value. */
const LEADER_SNAP_STEPS = 20;
/* …without the two ends, which sit on the ports. */
const LEADER_SNAPS = Array.from({length: LEADER_SNAP_STEPS - 1},
                                (_, i)=> +((i + 1) / LEADER_SNAP_STEPS).toFixed(4));
/* Every place Shift offers on one connector, with its kind: step (the
   twentieths), mid (the connector's middle), leg (the middle of each straight
   run long enough to hold a remark). */
const SNAP_LEG_MIN = GRID * 4;   // a run-out from a port is not a leg worth labelling
/* …only as many twentieths as the line's length allows (at least SNAP_STEP_MIN
   apart). */
const SNAP_STEP_MIN = GRID * 3;
const SNAP_DIVISORS = [20, 10, 5, 4, 2];
function connectorSnaps(pts){
  const {legs, total} = (pts && pts.length >= 2) ? routeLegs(pts) : {legs: [], total: 0};
  const parts = total ? (SNAP_DIVISORS.find(k=> total / k >= SNAP_STEP_MIN) || 2) : LEADER_SNAP_STEPS;
  const out = LEADER_SNAPS.filter(f=> Math.abs(f * parts - Math.round(f * parts)) < 1e-6)
    .map(f=> ({f, kind: Math.abs(f - 0.5) < 1e-9 ? 'mid' : 'step'}));
  if(!total) return out;
  legs.forEach(leg=>{
    if(leg.len < SNAP_LEG_MIN) return;
    const f = (leg.start + leg.len / 2) / total;
    if(Math.abs(f - 0.5) * total < 1) return;
    for(let i = out.length - 1; i >= 0; i--){
      if(out[i].kind === 'step' && Math.abs(out[i].f - f) * total < 1) out.splice(i, 1);
    }
    out.push({f: +f.toFixed(4), kind: 'leg'});
  });
  return out.sort((a, b)=> a.f - b.f);
}
function nearestSnapRecord(pts, f){
  let best = null;
  connectorSnaps(pts).forEach(sn=>{
    if(!best || Math.abs(sn.f - f) < Math.abs(best.f - f)) best = sn;
  });
  return best;
}
/* Every straight leg of a route in order; all are counted so a leg's number is
   stable. */
function routeLegs(pts){
  const legs = [];
  let total = 0;
  for(let i = 1; i < (pts || []).length; i++){
    const L = Math.hypot(pts[i].x - pts[i-1].x, pts[i].y - pts[i-1].y);
    if(L <= 0) continue;
    const horiz = Math.abs(pts[i].y - pts[i-1].y) < 0.5;
    const last = legs[legs.length - 1];
    if(last && last.horiz === horiz) last.len += L;
    else legs.push({start: total, len: L, horiz});
    total += L;
  }
  return {legs, total};
}
/* The name a snap is written under — see validSnap. A step has none: it
   is a fraction like any other, and is kept like one. */
function snapNameFor(pts, sn){
  if(!sn) return null;
  if(sn.kind === 'mid') return 'mid';
  if(sn.kind !== 'leg') return null;
  const {legs, total} = routeLegs(pts);
  if(!total) return null;
  const i = legs.findIndex(l=> Math.abs((l.start + l.len/2) / total - sn.f) < 1e-3);
  return i >= 0 ? 'leg:' + i : null;
}
function fractionForSnap(pts, snap){
  if(snap === 'mid') return 0.5;
  const m = /^leg:(\d+)$/.exec(snap || '');
  if(!m) return null;
  const {legs, total} = routeLegs(pts);
  const leg = legs[+m[1]];
  if(!leg || !total) return null;
  return (leg.start + leg.len/2) / total;
}
/* An anchor is kept as a leg and a share of that leg, so it moves with its part
   of the connector as the route changes. */
function legPlace(pts, f){
  const {legs, total} = routeLegs(pts);
  const d = f * total;
  let i = legs.findIndex(l=> d <= l.start + l.len + 1e-6);
  if(i < 0) i = legs.length - 1;
  const leg = legs[i];
  return {leg: i, t: leg && leg.len ? (d - leg.start) / leg.len : 0, legs: legs.length};
}
function settleAnchor(pts, stored, snap, held, busy, curve){
  if(!pts || pts.length < 2) return stored;
  /* A curve has no stable legs, so its share of the whole line is kept. */
  if(curve && snap !== 'mid') return stored;
  if(snap){
    const f = fractionForSnap(pts, snap);
    if(f !== null) return f;
  }
  if(!held || busy || Math.abs(held.at - stored) > 1e-6) return stored;
  const {legs, total} = routeLegs(pts);
  if(total && held.legs === legs.length && legs[held.leg]){
    const leg = legs[held.leg];
    return Math.max(0, Math.min(1, (leg.start + leg.len * held.t) / total));
  }
  const shift = routeShift(held.pts, pts);
  return fractionNearest(pts, held.x + (shift ? shift.dx : 0), held.y + (shift ? shift.dy : 0));
}
function onCurve(style){ return !!style && style.routing === 'curve' && !style.sinusoid; }
function heldAnchor(pts, f){
  const m = pointAtFraction(pts, f);
  return Object.assign({x: m.x, y: m.y, at: f, pts: pts.map(q=> ({x:q.x, y:q.y}))},
                       legPlace(pts, f));
}
