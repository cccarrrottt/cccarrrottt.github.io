/* Gestures only an editor makes on the canvas: a connector dropped on an entry,
   a nudge, a carry, a split slid along its line. Lazy on the site. */
function amalgamBarClamp(st, offX, offY){
  let out = null;
  if(!st || !st.members) return null;
  /* Entry and bar do not move each other: the entry goes where it is put, and
     the arrow follows. */
  /* A lineage stays on its own side of the bar, so a parent cannot walk through
     it. */
  st.members.forEach(m=>{
    const p = m.node;
    if(!p || isMergeNode(p)) return;
    nodes.forEach(b=>{
      if(!isMergeNode(b) || !mergeMembersOf(b).includes(p.id)) return;
      // A merge being carried along with its lineage keeps its own shape.
      if(st.members.some(o=> o.id === b.id)) return;
      const bar = amalgamBars.get(b.id);
      if(!bar) return;
      const vertical = bar.axis === 'x';      // the bar runs along x
      const pc0 = vertical ? m.originY + p.h/2 : m.originX + p.w/2;
      const bc  = vertical ? b.y + b.h/2 : b.x + b.w/2;
      const dir = pc0 >= bc ? 1 : -1;         // which side the lineage is on
      /* How close a lineage may come: to the squeezed merge, not AMALGAM_LEAD,
         which the bar gives up first. */
      /* …the squeezed merge: the arrow's head and bead with one corner of
         lineage above (amalgamGeometry). */
      const clear = AMALGAM_CROWDED + AMALGAM_SQUEEZE;
      const entryEdge = vertical ? (dir > 0 ? b.y + b.h : b.y)
                                 : (dir > 0 ? b.x + b.w : b.x);
      const origin = vertical ? m.originY : m.originX;
      const size   = vertical ? p.h : p.w;
      /* Measured against the offset already held by the clamps above, so two
         merges do not double the shift. */
      const base   = out || {x: offX, y: offY};
      const want   = origin + (vertical ? base.y : base.x);
      const facing = dir > 0 ? want : want + size;      // the edge facing the entry
      /* The wall never pushes a lineage further out than it already stood, so
         an old chart's parent inside it does not jump. */
      const facing0 = dir > 0 ? origin : origin + size;
      const wall    = entryEdge + dir * clear;
      const limit   = dir > 0 ? Math.min(wall, facing0) : Math.max(wall, facing0);
      if(dir * (facing - limit) >= 0) return;           // still clear
      const shift = limit - facing;
      out = vertical ? {x: base.x, y: base.y + shift}
                     : {x: base.x + shift, y: base.y};
    });
  });
  return out;
}
function connectorDropTarget(clientX, clientY){
  // The rubber band is pointer-events:none and a handle resolves to its node,
  // so closest('.node') is right either way.
  let el0 = document.elementFromPoint(clientX, clientY);
  const nodeG = el0 && el0.closest && el0.closest('.node');
  if(!nodeG) return null;
  /* A finger's pointer events stay where it went down, so an entry it travels
     to never builds its strips by itself; they are built here. */
  if(nodeControlsWanted.has(nodeG.dataset.id)){
    nodeControlsOn(nodeG.dataset.id);
    el0 = document.elementFromPoint(clientX, clientY) || el0;
  }
  const target = nodes.get(nodeG.dataset.id);
  if(!target) return null;
  const handle = el0.closest('.node-handle');
  const w = clientToWorld(clientX, clientY);
  return {
    node: target,
    side: handle ? handle.dataset.side : nearestSide(target, w.x, w.y),
    ring: handle ? Number(handle.dataset.ring) || 0 : 0,
    handle,
    g: nodeG
  };
}
function nudgePicked(dx, dy){
  if(readOnlyView || nodeDragState || !selectedId) return false;
  const n = nodes.get(selectedId);
  const g = n && qNode(`.node[data-id="${CSS.escape(n.id)}"]`);
  if(!g) return false;
  const rect = svg.getBoundingClientRect();
  const x = rect.left + vx + (n.x + n.w/2) * vs, y = rect.top + vy + (n.y + n.h/2) * vs;
  const mouse = (type, cx, cy, target)=> target.dispatchEvent(new MouseEvent(type,
    {bubbles: true, cancelable: true, button: 0, buttons: type === 'mouseup' ? 0 : 1, clientX: cx, clientY: cy}));
  mouse('mousedown', x, y, g);
  if(!nodeDragState) return false;
  /* The step is snapped to the grid, so the hand goes exactly one step. */
  const sx = dx * GRID * vs, sy = dy * GRID * vs;
  if(Math.hypot(sx, sy) < DRAG_THRESHOLD + 1) mouse('mousemove', x + Math.sign(sx) * 40, y + Math.sign(sy) * 40, window);
  mouse('mousemove', x + sx, y + sy, window);
  mouse('mouseup', x + sx, y + sy, window);
  return true;
}
/* Everything that has to travel when one entry moves, gathered once. */
function dragPiece(id){
  const m = nodes.get(id);
  /* An array is refitted round its members, not slid (refitArraysForDrag). */
  return { id, node: m, g: isArrayNode(m) ? null : qNode(`.node[data-id="${CSS.escape(id)}"]`),
           // The scenery behind an entry — a hub's echo, a stack's back
           // sheets — lives in its own layer and has to travel too.
           aura: auraLayer.querySelector(`.node-aura[data-id="${CSS.escape(id)}"]`),
           /* …and so does the fan-fiction weave, in a layer below. */
           fan: [...fanLayer.querySelectorAll(
                   GROUND_PARTS.split(', ')
                     .map(sel=> `${sel}[data-id="${CSS.escape(id)}"]`).join(', '))],
           originX: m.x, originY: m.y };
}
/* Connectors with one end carried, and what their bends slide from
   (slideBends); asked here, where a carry begins. */
function bendSlides(group){
  const out = [];
  EDGE_STYLES.forEach(o=>{
    if(!Array.isArray(o.bends) || !o.bends.length || !o.from || o.from === o.to) return;
    const inFrom = group.includes(o.from), inTo = group.includes(o.to);
    if(inFrom === inTo) return;
    const r = drawnRoutes.get(calloutEdgeKey(o.from, o.to));
    if(!r || !r.pts || r.pts.length < 2) return;
    const port = inFrom ? r.pts[0] : r.pts[r.pts.length - 1];
    const far = inFrom ? r.pts[r.pts.length - 1] : r.pts[0];
    out.push({style: o, bends: o.bends.map(b=> [b[0], b[1]]), from: {x: port.x, y: port.y},
              to: {x: far.x, y: far.y}, reversed: inTo});
  });
  return out;
}
/* A carried split goes to the nearest point of its line, but no further along
   than the hand moved, so it does not leap across a corner. */
function carrySplitAlong(track, x, y){
  const want = nearestOnTrack(track, x, y);
  if(want.s == null) return want;
  if(track.at == null || !track.hand){
    track.at = want.s; track.hand = {x, y};
    return want;
  }
  const reach = Math.hypot(x - track.hand.x, y - track.hand.y) + 1;
  track.hand = {x, y};
  const step = want.s - track.at;
  if(Math.abs(step) <= reach){ track.at = want.s; return want; }
  track.at = Math.max(track.lo, Math.min(track.hi, track.at + Math.sign(step) * reach));
  return pointOnTrack(track, track.at);
}
/* Why a connector may not end on an entry, or null. Not between an array and
   what it holds; not twice between two entries, unless joinsAgain. */
function connectRefusal(fromId, toId){
  const from = nodes.get(fromId), to = nodes.get(toId);
  if(!from || !to) return 'That entry could not be found.';
  if(fromId === toId) return 'itself';
  if((to.parents || []).some(p=> baseIdOf(p) === fromId) && !joinsAgain(fromId, toId)) return 'Those entries are already connected.';
  /* A split goes on from the one line it stands on: a second line into
     it would make it a meeting of two, which a merge is for. */
  if(isSplitNode(to) && (to.parents || []).length) return 'A split goes on from one line: draw out of it instead.';
  if(isArrayNode(to) && arrayMembersDeep(to).has(fromId)) return 'An entry in an array is not connected to the array.';
  if(isArrayNode(from) && arrayMembersDeep(from).has(toId)) return 'An array is not connected to what it holds.';
  return null;
}
/* Whether two entries already joined may be joined again (Multi-connecting). A
   sum's numbers and a merge's lineages are joined once. */
function joinsAgain(fromId, toId){
  const a = workingEntry(fromId), b = workingEntry(toId);
  if(!a || !b) return false;
  const oa = entryOpts(a.entry), ob = entryOpts(b.entry);
  if(oa.math || ob.math || ob.merge === true) return false;
  return oa.multi === true || ob.multi === true;
}
/* The name of the next connector into an entry: its own first, then "A~~2",
   "A~~3"…, the first free one (AGAIN). */
function nextJoinName(fromId, parents){
  if(!parents.includes(fromId)) return fromId;
  for(let k = 2; ; k++){
    const name = fromId + AGAIN + k;
    if(!parents.includes(name)) return name;
  }
}
/* A connector with both ends carried moves with them, its route moved by the
   step rather than routed again. */
function carriedRoute(e, a, b, style, rec, hold){
  const key = edgePairKey(e.from, e.to) + '|carried';
  const look = JSON.stringify(Object.assign({}, style, {bends: undefined}));
  const kept = hold.memo.get(key);
  if(kept && kept.look === look && (rec.lane || 0) === kept.lane){
    const dx = rec.p1.x - kept.p1.x, dy = rec.p1.y - kept.p1.y;
    if(Math.abs(rec.p2.x - kept.p2.x - dx) < 0.01 && Math.abs(rec.p2.y - kept.p2.y - dy) < 0.01){
      const pts = kept.pts.map(q=> ({x: q.x + dx, y: q.y + dy}));
      if(kept.registered) registerRoutedSegments(pts);
      const d = style.sinusoid ? wavyPath(pts, 0, 0, false, edgeCornerR(style)) : roundedPath(pts, edgeCornerR(style));
      /* …and says by how much, so a drawing made of the route it moved
         can be moved with it rather than drawn (carriedShift). */
      return {d, angleDeg: kept.result.angleDeg, pts, shift: {x: dx, y: dy, base: kept.result}};
    }
  }
  const before = routedSegments.length;
  const result = routeEdge(a, b, style, rec);
  hold.memo.set(key, {look, lane: rec.lane || 0, p1: {x: rec.p1.x, y: rec.p1.y}, p2: {x: rec.p2.x, y: rec.p2.y},
                      fromAt: {x: a.x, y: a.y},
                      result, pts: result.pts.map(q=> ({x: q.x, y: q.y})), registered: routedSegments.length > before});
  return result;
}
/* Over a split, the pointer is the two-headed arrow of its line at the dot.
   Asked on arrival, since the line is routed after the dot is drawn. */
function aimSplitCursor(g){
  const hit = g.querySelector('.split-hit'), n = nodes.get(g.dataset.id);
  if(!hit || !n || readOnlyView) return;
  const t = splitTrackOf(n);
  if(!t){ hit.style.cursor = ''; return; }
  const cx = n.x + n.w/2, cy = n.y + n.h/2;
  let best = null, d = Infinity;
  for(let i = 1; i < t.line.length; i++){
    const a = t.line[i-1], b = t.line[i], dx = b.x - a.x, dy = b.y - a.y, len2 = dx*dx + dy*dy;
    if(!len2) continue;
    const k = Math.max(0, Math.min(1, ((cx - a.x) * dx + (cy - a.y) * dy) / len2));
    const e = Math.hypot(a.x + dx*k - cx, a.y + dy*k - cy);
    if(e < d){ d = e; best = {dx, dy}; }
  }
  if(!best){ hit.style.cursor = ''; return; }
  const deg = (Math.atan2(best.dy, best.dx) * 180 / Math.PI + 180) % 180;
  hit.style.cursor = deg < 22.5 || deg >= 157.5 ? 'ew-resize'
    : deg < 67.5 ? 'nwse-resize' : deg < 112.5 ? 'ns-resize' : 'nesw-resize';
}
