/* Gestures only an editor makes on the canvas — a connector dropped on an
   entry, a picked entry nudged, a piece carried, a split slid along its
   track: moved from 18-canvas-gestures.js out of a reader's program
   (8.12). Lazy on the site. */
function amalgamBarClamp(st, offX, offY){
  let out = null;
  if(!st || !st.members) return null;
  /* The amalgam itself used to be held between its bar's two ends, so the
     merged arrow always left the bar straight ahead. The arrow turns
     corners now (see amalgamStem), and the owner's rule is that the entry
     and its bar do not move each other in any way — so the entry goes
     where it is put, and only the arrow follows it. */
  /* And a LINEAGE stays on its own side of the bar.
   *
   * The bar hangs a fixed clearance short of the nearest parent, and may not
   * be pushed inside the entry it feeds — so once a parent is dragged close
   * enough, the bar stops retreating and the parent walks straight through
   * it and out the other side. What that leaves is a lineage that has to
   * come back the way it went: out of the box on the far side, round, and
   * onto a bar now standing between it and its own entry. On the chart it
   * reads as a connector that has lost its mind, and there is no position
   * past the bar that is ever the one somebody wanted.
   *
   * So the parent stops where the bar would: the same two clearances the
   * geometry already uses, measured between the entry's facing edge and the
   * parent's. Which side the parents are on is taken from where the drag
   * STARTED, so a hand that keeps pushing cannot flip the whole merge
   * inside out by crossing the line in one frame. */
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
      /* How close a lineage may come, and why it is this close.
       *
       * The wall used to stand a whole AMALGAM_LEAD further out, which is
       * the distance the bar likes to keep from its nearest parent — but
       * that distance is what the bar GIVES UP first: it stops retreating
       * at AMALGAM_GAP from the entry, and from there on the room between
       * a parent and the bar is the parent's own run-up. So the limit is
       * the one the shape really imposes: the bar at its innermost, plus
       * the shortest run-up a turn onto it can be drawn with. Anything
       * further out was an invisible wall a parent could not pass for no
       * reason it could see. */
      /* …and the bar's innermost is now the squeezed merge, the arrow's
         head and bead with one corner of lineage above it — the length
         the same lines unmerged would need (amalgamGeometry). */
      const clear = AMALGAM_CROWDED + AMALGAM_SQUEEZE;
      const entryEdge = vertical ? (dir > 0 ? b.y + b.h : b.y)
                                 : (dir > 0 ? b.x + b.w : b.x);
      const origin = vertical ? m.originY : m.originX;
      const size   = vertical ? p.h : p.w;
      /* Measured against the offset already held by the clamps above, not
         against the raw one: with two merges to answer to, a shift worked
         out from the untouched offset and then added to a held one moved
         the entry twice as far as either limit asked for — which is the
         jump a lineage made when it was pushed against the wall. */
      const base   = out || {x: offX, y: offY};
      const want   = origin + (vertical ? base.y : base.x);
      const facing = dir > 0 ? want : want + size;      // the edge facing the entry
      /* And the wall never pushes a lineage further out than it already
         stood. A chart drawn before this limit existed — or one whose
         merge was made after the parents were placed — can perfectly well
         have a parent inside it, and a limit applied to that position
         meant the first pixel of any drag threw the entry out to the wall:
         pick it up to nudge it DOWN and it jumped up instead, which is not
         a limit, it is a rearrangement nobody asked for. Where it stands
         is allowed; the wall only stops it going further in. */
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
  // The rubber band and the handles' own hit circles sit under the cursor;
  // the band is pointer-events:none, and a handle resolves to its node
  // anyway, so closest('.node') gives the right answer either way.
  let el0 = document.elementFromPoint(clientX, clientY);
  const nodeG = el0 && el0.closest && el0.closest('.node');
  if(!nodeG) return null;
  /* An entry whose strips were never built is one the pointer had not
     reached before (see nodeControlsWanted). Arriving on its pad — which
     spans its outer rings — builds them by itself for a mouse. A finger
     is different: its pointer events stay with the element it went down
     on, so nothing arrives as it travels, and the entry it is over is
     built here. Built, the point is asked
     again, so the ring it lands on is told as it always was. */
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
  /* The carry snaps the distance the hand went to the grid, so the hand
     goes exactly the step. A step that is shorter on screen than a press
     is allowed to wander first goes out further and comes back to it. */
  const sx = dx * GRID * vs, sy = dy * GRID * vs;
  if(Math.hypot(sx, sy) < DRAG_THRESHOLD + 1) mouse('mousemove', x + Math.sign(sx) * 40, y + Math.sign(sy) * 40, window);
  mouse('mousemove', x + sx, y + sy, window);
  mouse('mouseup', x + sx, y + sy, window);
  return true;
}
/* Everything that has to travel when one entry moves, gathered once. */
function dragPiece(id){
  const m = nodes.get(id);
  /* An array is not slid along with the rest: it is fitted again round
     its members as they go (see refitArraysForDrag), which also covers a
     drag that takes only some of them. */
  return { id, node: m, g: isArrayNode(m) ? null : qNode(`.node[data-id="${CSS.escape(id)}"]`),
           // The scenery behind an entry — a hub's echo, a stack's back
           // sheets — lives in its own layer and has to travel too.
           aura: auraLayer.querySelector(`.node-aura[data-id="${CSS.escape(id)}"]`),
           /* …and so does the fan-fiction weave, which is in a layer
              below even that one. It was left behind for the whole of
              every drag and only caught up when the entry was dropped:
              the entry slid out of its own patch. */
           fan: [...fanLayer.querySelectorAll(
                   GROUND_PARTS.split(', ')
                     .map(sel=> `${sel}[data-id="${CSS.escape(id)}"]`).join(', '))],
           originX: m.x, originY: m.y };
}
/* Which connectors have one end carried, and what their bends slide
   from: see slideBends (18b-carry.js). Here rather than there because a
   carry begins here, and asks for the answer. */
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
/* Where a carried split goes: to the nearest point of its line, but never
 * further along the line than the hand has moved.
 *
   The nearest point alone jumped (the owner's list of 15.11). Where the
   line turns, a hand inside the corner is as far from one leg as from the
   other, and as it crossed that middle the dot leapt from one leg to the
   other, skipping the corner and every part of the line between. A dot
   that may go only as far along as the hand went cannot skip anything:
   it runs round the corner after the hand instead, and on a straight
   stretch, where the nearest point never jumps, nothing changes. */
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
/* Why a connector from one entry may not end on another, or null when it
   may. An entry in an array may not be joined to the array — the frame is
   drawn round it, and a line from inside the frame to the frame says
   nothing the frame does not — nor an array to what it holds; and two
   entries already joined are not joined twice, unless one of them is of
   a kind made with Multi-connecting on (joinsAgain). */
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
/* Whether one entry may be joined to another that it is joined to
   already (the owner's word of 9.12: Multi-connecting lets «one entry
   join the second several times»). Either end of a kind made with it on
   will do; a sum's numbers and a merge's lineages are joined once. */
function joinsAgain(fromId, toId){
  const a = workingEntry(fromId), b = workingEntry(toId);
  if(!a || !b) return false;
  const oa = entryOpts(a.entry), ob = entryOpts(b.entry);
  if(oa.math || ob.math || ob.merge === true) return false;
  return oa.multi === true || ob.multi === true;
}
/* The name the next connector from `fromId` into an entry with these
   parents goes by: the entry's own the first time, then "A~~2", "A~~3"…
   — the first free one, so a connector taken away leaves its name to be
   used again (AGAIN, the chart's core). */
function nextJoinName(fromId, parents){
  if(!parents.includes(fromId)) return fromId;
  for(let k = 2; ; k++){
    const name = fromId + AGAIN + k;
    if(!parents.includes(name)) return name;
  }
}
/* …and a connector with BOTH its entries carried is carried with them.
 *
 * Its two ends move by the same step, so the route it had is still its
 * route, moved by that step — and routing it again, against every other
 * line on the chart, is by far the dearest thing a drag does: with a
 * hundred and fifty entries picked up together the drag was re-routing a
 * hundred and fifty connectors per frame, at a quarter of a second a
 * frame. It is moved instead, as long as both ports moved by one and the
 * same step and nothing about its look but its carried bends has changed;
 * otherwise it is routed afresh. The drop redraws everything from nothing,
 * so whatever a moved route steps over is settled there. */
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
/* A split goes only along its line, so the pointer over it is the
   two-headed arrow of that line's way at the dot, as a merge's junction
   is (the owner's list of 19.11). Asked when the pointer arrives, since
   the line is routed after the dot is drawn. */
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
