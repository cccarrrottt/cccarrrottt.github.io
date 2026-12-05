/* ---------------------------------------------------------------------
   A note riding on a connector.

   Placed at the halfway point of the line measured by length — not by
   vertex count, so an elbowed connector puts its note where the eye reads
   the middle rather than at whichever bend happens to be third. It is set
   just off the line, on whichever side reads as "above" for that stretch's
   direction, and drawn on a small plate so it stays legible where it
   crosses the grid or another connector. Horizontal, never rotated along
   the line: a label you have to tilt your head to read is not a label.
   ------------------------------------------------------------------ */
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
// The midpoint had a name of its own while a note was pinned to it. The
// note rides wherever it was dragged now, so every caller asks for the
// fraction it wants and this stood for nothing but the default.
/* The fraction along a polyline nearest an arbitrary point — the inverse of
   pointAtFraction, which is what turns a pointer position into an anchor.
   Every segment is tested rather than only the nearest vertex: on an elbow
   the closest vertex is often on a different limb from the closest point. */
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
/* Set in the same face the entries are set in. A connector's note is a
   piece of the same chart, and giving it a monospace of its own made it
   read as a different kind of object — a code comment on a diagram rather
   than a remark about the connector. */
/* …which is the chart's DEFAULT face, whatever that is — not a face named
   here. This said Plex while the entries, and the callouts that are
   entries, had moved to the default Arial; a note and a callout on the
   same connector came out in two different faces. */
const EDGE_NOTE_FS = 8.5, EDGE_NOTE_FAMILY = FONT_OPTIONS[0].family;
const EDGE_NOTE_MAXW = 150, EDGE_NOTE_LINE_H = 11;
const EDGE_NOTE_FRAME_W = 0.8;      // .edge-note-plate in the stylesheet
/* The leader line of a callout.
 *
 * A callout is an entry (see calloutAnchorOf) and is drawn with the rest of
 * them; what cannot be drawn there is the line joining it to the point on
 * the connector it is talking about, because that point is a fraction of a
 * route and the routes are not known until the connectors are drawn. So it
 * is drawn here, once per connector, for every callout hanging off it.
 *
 * Into the CONNECTOR layer, below the entries: the card is an entry and is
 * painted over the last few pixels of its own leader, which is what makes
 * the line arrive at the card rather than stop beside it — the same thing
 * an entry's fill does for every connector meeting it. */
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
/* Whether the reader has hold of this callout right now — its anchor or
   the card itself. Both drag states are declared much further down the
   file than the first draw, so they are reached by name at call time
   rather than read at load time. */
/* The view's scale, safely. `vs` is declared with the pan/zoom state far
   below the first draw, and a draw that happens before then only needs a
   sensible default. */
function currentZoom(){
  try{ return vs; }catch(e){ return 1; }
}
/* The colour a callout borrows when it has none: its connector's.
   Worked out the same way routeEdge works it out, so the card, the leader
   and the line are always the one colour. */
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
    /* A group carry counts as well as a solitary one: the members all hold
       their offsets to each other, and a card quietly re-placed from its
       anchor in the middle of that would break the set apart. */
    if(nodeDragState && nodeDragState.members &&
       nodeDragState.members.some(m=> m.id === id)) return true;
    if(nodeDragState && nodeDragState.node && nodeDragState.node.id === id) return true;
  }catch(e){ /* neither exists yet: nothing is being dragged */ }
  return false;
}
/* A card that has just followed its anchor is drawn where it WAS, because
   the entries were drawn before the connectors they hang from were routed.
   The whole of the correction is a translation of one group, so that is
   what is applied — not another render.
 *
 * This used to re-render: renderNodes, then the edges, then the highlights,
 * on a frame. It looked right in isolation and broke dragging outright.
 * Every connector on the chart is routed around every entry, so moving ANY
 * entry can re-route an edge somewhere else, move that edge's callout, and
 * ask for the re-render — in the middle of a drag, on every frame. Rebuilt
 * groups are new elements: the drag went on writing transforms onto the
 * detached ones it had captured at mousedown, the entry stopped following
 * the pointer, and a chart with a single callout on it could no longer be
 * arranged at all.
 *
 * The translation is remembered on the element itself, so it accumulates
 * across the redraws of a drag and is thrown away, correctly and by
 * itself, the moment a real render replaces the group. */
function nudgeCalloutCard(id, dx, dy){
  if(!dx && !dy) return;
  let g = null;
  try{ g = qNode(`.node[data-id="${CSS.escape(id)}"]`); }catch(e){}
  if(!g) return;
  const tx = (+g.dataset.followDX || 0) + dx;
  const ty = (+g.dataset.followDY || 0) + dy;
  g.dataset.followDX = tx; g.dataset.followDY = ty;
  g.setAttribute('transform',
    `translate(${tx.toFixed(2)},${ty.toFixed(2)}) ${g.dataset.rotTransform || ''}`.trim());
  let aura = null;
  try{ aura = auraLayer.querySelector(`.node-aura[data-id="${CSS.escape(id)}"]`); }catch(e){}
  if(aura) aura.setAttribute('transform', `translate(${tx.toFixed(2)},${ty.toFixed(2)})`);
}
/* How far each callout stands off its own anchor.
 *
 * A callout stands off the point it points at by a direction and a
 * distance the reader chose. Move the connector — drag either entry it
 * joins, restyle it, let the router take it a different way — and the
 * point moves while the card stays, so the leader stretched and swung and
 * the remark ended up pointing at its own line from across the chart.
 *
 * The OFFSET is what is remembered, not the anchor's old position, and the
 * card is placed from the anchor every time. Chasing the anchor by adding
 * up its movements instead let the rounding in each step accumulate: over
 * a few frames of a drag the card crept a pixel or two away from where it
 * had been aimed, and the offset the reader set was not quite the offset
 * they kept. Measured afresh from a point that is itself exact, it cannot
 * drift at all. */
const calloutOffsets = new Map();
/* Did this connector simply MOVE?
 *
 * Every point shifted by the same vector means both entries were carried
 * together and the drawing is the one that was there before, somewhere
 * else. Anything else — one entry dragged, a knee re-routed, a port
 * reassigned — is a connector of a different shape, and the two cases want
 * opposite things from an anchor on it. */
function routeShift(prev, now){
  if(!prev || !now || prev.length !== now.length || !now.length) return null;
  const dx = now[0].x - prev[0].x, dy = now[0].y - prev[0].y;
  for(let i = 1; i < now.length; i++){
    if(Math.abs((now[i].x - prev[i].x) - dx) > 0.01) return null;
    if(Math.abs((now[i].y - prev[i].y) - dy) > 0.01) return null;
  }
  return {dx, dy};
}
/* The fraction is how an anchor is WRITTEN DOWN, not what it means.
 *
 * A fraction of a polyline is a place on that polyline and nowhere else:
 * lengthen one leg of a connector and every fraction along it slides,
 * so dragging an entry down dragged the callout's anchor along the line
 * with it — away from the thing the reader had aimed it at, which was
 * usually a place on the drawing rather than a proportion of a route.
 *
 * What the anchor means is a POINT. So the point is what is kept: the
 * fraction is recomputed from it on every pass, and written back to the
 * entry so a saved chart opens where it closed. A connector that merely
 * moved carries its anchor along; one that changed shape leaves it where
 * it was, on the nearest part of its new self. */
function persistLeaderAt(id, at){
  const found = workingEntry(id);
  if(!found) return;
  const o = entryOpts(found.entry);
  if(!o.leader) return;
  o.leader = Object.assign({}, o.leader, {at: +at.toFixed(4)});
  putEntry(found.index, found.entry, o);
}
/* A leader wears a line of its own, chosen apart from its connector's.
 *
 * It is the same vocabulary — the five patterns and the wave a connector
 * is offered — because a reader who has learned what a dotted line means
 * on this chart should not find the word missing on the one line that
 * points at a remark. But it is the CALLOUT's choice, kept on its anchor:
 * a dashed lineage with a plain remark hung on it is an ordinary thing to
 * want, and so is the reverse.
 *
 * Solid is the absence of the field, so every chart written before this
 * opens exactly as it was. The straight forms stay a <line>, which is what
 * the rest of the program reads the two ends from; the double is two of
 * them, the paper one laid down the middle as on a connector; the wave is
 * the connector's own wavyPath over the two ends, in its short form,
 * because a leader is usually shorter than two whole waves. The list of
 * them, LEADER_LINES, is kept by calloutAnchorOf, which reads it first. */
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
/* The colour a connector's gradient (makeEdgeGradient) has at a point:
   its stops, read off the gradient itself, at the point's share of the
   way along the gradient's axis. Null for a paint that is not a sweep. */
function sweepColourAt(paint, p){
  const id = /^url\(#(edgegrad-\d+)\)$/.exec(paint || '');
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
/* A callout with no colour of its own is drawn in calloutInheritedColor
   before its connector exists; once the leader's colour is known the card
   takes that instead, so the two are one colour however the connector is
   painted. Only what was drawn in the inherited colour changes. */
function recolourCalloutCard(n, ink, wear){
  const was = calloutInheritedColor(n);
  if(!was || !ink) return;
  /* `wear` is what the card is drawn in, the line's colours across it
     when the line has several; the words typed over it take `ink`, one
     colour, which is all a field's text can be. */
  /* …and the field typed over its words takes it too (the owner's list of
     31.10: the words were written in the colour from before the leader
     was drawn, which is not the one on the chart). */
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
  /* The drawing is the pass's own plus this, so it is what the next pass
     asks after: a card recoloured here was "touched since it was drawn"
     and drawn afresh on every edit anywhere on the chart (code 1, 2.11). */
  if(rec && rec.pieces[0] === g){ rec.calloutInk = paint; rec.after = drawingSig(rec.pieces); }
}
/* `pts` is the line as drawn, which is what the callouts stand on;
   `route`, when the line is drawn through its route rather than along it
   (a curve), is the route, which is what drawnRoutes has always kept —
   the bend handles stand on its corners. The drawn line is kept beside it
   as `line`, for whatever turns a click into a place on the line. */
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
    /* Kept on its leg, or on the middle it was snapped to — see
       settleAnchor. Unless somebody else has set the fraction since — an
       undo, a paste, the reader's own drag of the dot — in which case the
       fraction is the newer of the two and is taken as it stands. */
    const busyDot = !!(anchorDrag && anchorDrag.id === n.id);
    const f0 = n.leader.at;
    /* Only a callout PUT on the middle keeps to it. A callout is aimed by
       hand, and landing on exactly one half along the way is not a
       statement about the middle; a note that has never been moved is. */
    const snap = n.leader.snap || null;
    const f = busyDot ? f0 : settleAnchor(pts, f0, snap,
                                          calloutBeingMoved(n.id) ? null : held, false, onCurve(edgeStyleFor(from, to)));
    if(Math.abs(f - n.leader.at) > 1e-4){
      n.leader.at = f;
      persistLeaderAt(n.id, f);
    }
    const m = pointAtFraction(pts, n.leader.at);
    leaderAnchors.set(n.id, heldAnchor(pts, n.leader.at));
    /* While the reader has hold of either the card or the dot, what the
       offset should be is exactly what they are setting — so it is read
       rather than applied. Every other frame it is applied. */
    const busy = calloutBeingMoved(n.id);
    const off = calloutOffsets.get(n.id);
    /* The card standing somewhere other than where this left it means
       something else moved it — a paste, an undo, an import, a position
       written straight into the entry. Following would drag it back to
       where the offset says it belongs, quietly undoing whatever just
       happened; instead the offset yields, and the new arrangement is the
       one that is kept. */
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
    /* A drafting leader's words stay where they are put. They used to be
       pulled square over the place they mark whenever the leader stood
       within 15° of upright, so a shelf dropped near square jumped to it
       and could not be set a little off (the owner's report, 22.10). A T
       is still one key away: Shift snaps a callout's angle to eighths of
       a turn, and straight up from its anchor centres the words on it. */
    const cx = n.x + n.w/2, cy = n.y + n.h/2;
    /* The card belongs to its connector, so the leader is painted in the
       connector's own stroke — a gradient included, which is a paint
       server reference and works as a stroke. A callout with a colour of
       its own overrules that: it was chosen. */
    /* …and where the connector runs through two colours, in the one it
       has at the anchor: the leader is a few units of that sweep, and the
       card at its far end took the colour of the connector's START, so the
       remark and its leader were two colours (the owner's report, 22.10). */
    const own = !!(n.colors && n.colors.length);
    const ink = own ? n.colors[0] : (sweepColourAt(paint, m) || paint || 'var(--line)');
    /* The card wears the line's colours across itself, its own sweep
       (1.12); the leader stays the colour the line has where it leaves. */
    if(!own) recolourCalloutCard(n, ink, ownGradientOf(paint));
    /* A drafting leader, as on an engineering drawing: no card, the words
       standing on a shelf as wide as they are, and the leader running from
       the place it points at to the NEAR end of the shelf — or, where the
       place is under the shelf, straight up to it, square to a level line
       as the owner drew it. The shelf is drawn here with the line rather
       than with the entry, because the two are one stroke on paper: it
       wears the leader's own pattern, and is dimmed, hidden and recoloured
       with it. */
    if(n.leader.shelf){
      /* The leader never crosses its own words. With the place it marks
         ABOVE them, a shelf under the words would have the leader come
         down through them to reach it — so there the words hang UNDER the
         shelf instead, and the leader meets the shelf from above, as it
         meets one under the words from below. */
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
    /* Carried a little INTO the card. rectBorderPoint answers for a sharp
       rectangle and the card's corners are rounded, so a leader arriving
       near a corner ended at the square corner — a line hanging in the air
       a few pixels short of the card it belongs to. */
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
    /* Two decimals, not whole numbers: a followed card is placed by
       arithmetic rather than by hand, and rounding it to the grid on
       every frame is exactly how the drift got in. */
    o.pos = [+(wx + (n.growShiftX || 0)).toFixed(2), +(wy + (n.growShift || 0)).toFixed(2)];
    putEntry(found.index, found.entry, o);
  }
}
/* The anchor's dot and the two invisible handles over the line and the
   dot, the same for a leader to a card and one to a shelf. */
function finishLeader(g, n, m, edge, ink, pts){
  /* Only the dot actually being carried is drawn lifted. The drag used
     to say so with a class on <body>, which every dot on the chart
     matched — so sliding one anchor swelled all of them, and nothing
     said which was in the hand. The leaders are redrawn every frame of
     that drag, so the mark is put back here, on the one that moves. */
  const carried = !!(anchorDrag && anchorDrag.moved && anchorDrag.id === n.id);
  el('circle', {class: carried ? 'leader-dot lifted' : 'leader-dot',
                cx:m.x.toFixed(2), cy:m.y.toFixed(2),
                r:LEADER_DOT_R, fill:ink}, g);
  /* The dot is a handle. Where a callout ATTACHES is as much a decision
     as where it stands, and until now it could only be set once, in the
     second half of the placing gesture — to move it a reader had to
     delete the card and make another. It slides along the connector, and
     the card comes with it, so the pair keep the offset they were aimed
     at. A separate invisible circle catches the pointer, because a dot
     two and a half pixels across is not something anyone can hit. */
  if(!readOnlyView){
    /* The leader's own line is a place to point at, too: its look is
       chosen ON it, where the reader is looking at the line, rather than
       on the card at the other end of it — see the style bar. Laid down
       before the dot's handle, so the dot keeps the pointer where the
       two meet. Wide in screen pixels, for the reason the dot's is. */
    const lineHit = el('line', {class:'leader-line-hit', 'data-id':n.id,
                                x1:m.x.toFixed(2), y1:m.y.toFixed(2),
                                x2:edge.x.toFixed(2), y2:edge.y.toFixed(2),
                                'stroke-width': Math.max(4, 9 / (currentZoom() || 1))},
                       leaderHitLayer);
    lineHit.addEventListener('mousedown', ev=> ev.stopPropagation());
    /* Sized in SCREEN pixels. A radius in chart units is a generous
       target zoomed in and a two-pixel speck zoomed out, which is
       exactly when a reader is most likely to be re-aiming things. */
    const hit = el('circle', {class:'leader-dot-hit', 'data-id':n.id,
                              cx:m.x.toFixed(2), cy:m.y.toFixed(2),
                              r: Math.max(5, 11 / (currentZoom() || 1))}, leaderHitLayer);
    el('title', {}, hit).textContent =
      'Drag along the connector to move where this callout attaches';
    /* The dot grows under the pointer. The handle is a good deal bigger
       than the mark it stands for, so without this the cursor changed
       over a patch of blank line and nothing said what it was over. The
       two are in different layers now, so this is done by hand rather
       than with a :hover rule. */
    const dot = g.querySelector('.leader-dot');
    if(dot){
      hit.addEventListener('mouseenter', ()=> dot.classList.add('lifted'));
      hit.addEventListener('mouseleave', ()=> dot.classList.remove('lifted'));
    }
    const route = pts.map(q=> ({x:q.x, y:q.y}));
    hit.addEventListener('mousedown', ev=> beginAnchorDrag(ev, n.id, route));
  }
}
/* ---------------------------------------------------------------------
   Sliding a callout's anchor along its connector.

   The same three ways of placing everything else on this chart: a plain
   drag steps in grid-sized pieces along the line, Ctrl comes off the grid,
   and Shift offers the five places a callout usually wants — the two ends,
   the quarters and the middle — drawn as beads while the key is down, so
   the snap is something you aim at rather than something that happens to
   you.

   The card travels with the dot. The reader aimed the leader once; sliding
   where it attaches is not an invitation to re-aim it, so where the card
   stands relative to the LINE is what is held constant — which side of it,
   how far clear of it, and how far ahead or behind the dot.

   Relative to the line, not to the page. A fixed offset on the page was
   right only while the dot stayed on the leg it started on: carried round
   a bend, a card that stood to the right of a line going down ended up
   standing on the line going left, or across it. The card keeps to the
   same hand of the line instead — on its left going down is below it once
   the line has turned to go left — and as far clear of it as it was,
   measured from the card's own edge, so a wide card turning a corner is
   not thrown further out than a narrow one.
   ------------------------------------------------------------------ */
// `var`, not `let`: the leaders are drawn by a function above that reads
// this to know which dot is in the hand, and a `let` would be unreachable
// if anything drew them before this line had run.
var anchorDrag = null;
function beginAnchorDrag(ev, id, pts){
  if(ev.button !== 0 || readOnlyView) return;
  ev.stopPropagation(); ev.preventDefault();
  const n = nodes.get(id);
  if(!n || !n.leader || !pts || pts.length < 2) return;
  const at = pointAtFraction(pts, n.leader.at);
  /* The card's place in the frame of the leg the dot is on: `along` the
     way the line runs, and `side` × (half the card across the line + `gap`)
     out to its left. See cardBesideLine. */
  const cx = n.x + n.w/2 - at.x, cy = n.y + n.h/2 - at.y;
  const lx = at.dy, ly = -at.dx;                 // the line's left hand
  const across = cx*lx + cy*ly;
  anchorDrag = {id, pts, moved:false,
                startX: ev.clientX, startY: ev.clientY,
                along: cx*at.dx + cy*at.dy,
                side: across < 0 ? -1 : 1,
                gap: Math.abs(across) - halfAcross(n, lx, ly),
                at: n.leader.at};
}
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
function anchorFractionAt(ev, st){
  const p = clientToWorld(ev.clientX, ev.clientY);
  let f = fractionNearest(st.pts, p.x, p.y);
  if(ev.shiftKey){
    const sn = nearestSnapRecord(st.pts, f);
    st.snap = snapNameFor(st.pts, sn);
    return sn ? sn.f : f;
  }
  st.snap = null;
  if(ev.ctrlKey || ev.metaKey) return f;
  /* A plain drag steps. The step is the ruled grid's, measured along the
     line, so a point placed by hand lands on the same rhythm everything
     else on the chart is placed on. */
  const total = polylineLength(st.pts);
  if(total > 0){
    const step = GRID / total;
    f = Math.round(f / step) * step;
  }
  return Math.max(0, Math.min(1, f));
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
  /* `pos` as well as x/y. The renderer reads a hand-placed entry's y back
     out of `pos` on every pass — that is what keeps a box that has grown
     centred on where it was put — so setting only x and y moved the card
     sideways and left it at its old height: the leader stretched instead
     of the card following. */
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
    /* Two decimals, not whole pixels. The card is not being placed by
       hand here — it is being carried by the dot, keeping an offset the
       reader aimed once — so rounding it to the grid on release moved it
       up to half a pixel sideways and tilted the leader by a fraction of
       a degree, every time, cumulatively. */
    opts.pos = [+(n.x + (n.growShiftX || 0)).toFixed(2), +(n.y + ((n && n.growShift) || 0)).toFixed(2)];
    putEntry(found.index, found.entry, opts);
  });
});
/* Where the segment from an outside point to a rectangle's centre crosses
   the rectangle's border. Solved as a ray/slab intersection rather than by
   testing four edges: one expression, and it cannot fall between two edges
   at a corner the way the four-way test does. */
function rectBorderPoint(x, y, w, h, cx, cy, fromX, fromY){
  const dx = cx - fromX, dy = cy - fromY;
  if(!dx && !dy) return {x:cx, y:cy};
  const tx = dx ? (w/2) / Math.abs(dx) : Infinity;
  const ty = dy ? (h/2) / Math.abs(dy) : Infinity;
  const t = Math.min(tx, ty);
  return {x: cx - dx*t, y: cy - dy*t};
}

/* A note opens its own editor on a double click, the same gesture that
   opens an entry's. Reaching a note's text used to mean finding the
   connector's own thin line, opening its popover, and then finding the
   note field in it — three steps to correct a typo you were already
   pointing at. */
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
/* ---------------------------------------------------------------------
   Sliding a note along its connector.

   The same three ways of placing everything else on this chart, and the
   same three a callout's anchor already uses: a plain drag steps in
   grid-sized pieces measured along the line, Ctrl comes off the grid, and
   Shift offers the five places a remark usually wants — the two ends, the
   quarters and the middle — drawn as beads while the key is down.

   A callout is an entry and carries its card with it; a note is a plate on
   the line and carries nothing, so this is the simpler half of the same
   gesture and shares its arithmetic.
   ------------------------------------------------------------------ */
let noteDrag = null;
/* Which way "above" points on a leg, as the line runs: the left of the
   way it goes (+1) or the right (-1). A note's side is the same word on
   every leg — up on a level one, left on an upright one — so it is on
   the same side of the running line only where this agrees. */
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
function beginNoteDrag(ev, from, to, pts){
  if(ev.button !== 0 || readOnlyView) return;
  if(!pts || pts.length < 2) return;
  const st = edgeStyleFor(from, to);
  const at = (typeof st.noteAt === 'number') ? st.noteAt : 0.5;
  ev.preventDefault();
  noteDrag = {from, to, pts, at, moved:false,
              startX: ev.clientX, startY: ev.clientY};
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
  /* Carried round a bend, it keeps to its side of the line as the line
     runs (the owner's list of 4.12, with a video): "above" is up on a
     level leg and left on an upright one, so going round a corner kept
     the word and jumped to the line's other side. Where the turn would
     do that, the word turns with it. */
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
/* A connector's note is a PLATE: a few words laid on, above or below the
   line at its midpoint. The card standing off on a leader is not a
   placement of this note any more — it is a callout, an entry of its own,
   and there can be any number of them on one connector. */
/* A note that has been asked for and not yet written.
 *
 * Its words go on the plate, so the plate is how it gets them — and a note
 * with no words has no plate, which is a circle with no way in. This is the
 * one case where an empty plate is drawn anyway: between the panel's button
 * asking for a note and the field opening on it. Cleared when the field
 * closes, whatever the field decided; an empty note is then drawn by
 * nothing and, having no words, is taken out of the style on commit.
 *
 * Deliberately `var` and deliberately here rather than beside the button
 * that sets it: the first draw happens while the page is starting up, long
 * before the panel's own part has run, and a `let` would be in its dead
 * zone rather than merely undefined. */
var noteStarting = null;
/* Where a sum's operator stands: between the number before it on the bar
   and its own. A sum of two has one operator, and it stands on the joint
   where the arrow leaves. Of three or more, each stands on the stretch of
   bar between its two numbers: on the joint when the joint lies inside
   that stretch, otherwise at the stretch's middle — the joint often sits
   right on a number's landing, and both stretches that meet there took
   it, one operator over another (the owner's list of 4.12). */
function mathJointOf(bj, from){
  const lands = bj.lands || [];
  const k = lands.findIndex(l=> l.from === from);
  if(k <= 0 || lands.length < 3) return bj;
  const a = lands[k - 1], b = lands[k], lo = Math.min(a.off, b.off), hi = Math.max(a.off, b.off);
  if(bj.junction > lo + 0.5 && bj.junction < hi - 0.5) return bj;
  return {to: bj.to, at: {x: (a.at.x + b.at.x) / 2, y: (a.at.y + b.at.y) / 2}, ux: bj.ux, uy: bj.uy};
}
function drawEdgeNote(text, pts, pos, from, to, at, paint, bg){
  /* An empty note is drawn only while it is being written.
   *
   * The words go on the plate, which left a connector carrying no note with
   * nothing to double-click and therefore no way to write a first one. The
   * panel's button makes an empty note and opens the field; the plate has
   * to exist for the field to stand on, and has to disappear again if
   * nothing is typed — which it does, because an emptied note is deleted on
   * commit and this then draws nothing. */
  const writing = (nodeEditorTarget && nodeEditorTarget.kind === 'note' &&
                   nodeEditorTarget.from === from && nodeEditorTarget.to === to) ||
                  (noteStarting && noteStarting.from === from && noteStarting.to === to);
  if(!text && !writing) return;
  /* Between two numbers there is one operator (the owner's list of
     30.11): the first of a sum's numbers is taken as it is, so its
     connector draws none, and the next one's sits by the bar's joint,
     where the two meet, until it is carried somewhere else. */
  const sum = !writing && isMathEdge(from, to) ? nodes.get(to) : null;
  if(sum && sum.mathFirst === from) return;
  if(sum && typeof at !== 'number') at = 1;
  /* Where along the line it rides. It was pinned to the halfway point,
     which is the right place to START and the wrong place to be stuck: a
     remark belongs where the thing it remarks on is, and on a long
     connector crossing a crowded chart the middle is often the one stretch
     with no room for it. Dragged along the plate itself; see noteDrag. */
  const stored = (typeof at === 'number' && at >= 0 && at <= 1) ? at : 0.5;
  /* …and where it rides is kept as a PLACE ON A LEG — see settleAnchor.
   * A note put on the middle of the connector, or on the middle of one of
   * its legs, keeps to that middle however the line changes; one put
   * anywhere else keeps its share of the leg it is on. The fraction is
   * rewritten to match, so a saved chart opens where it closed. A fraction
   * set by somebody since — the reader's own drag, an undo — is the newer
   * word and is taken as it stands. */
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
  // The perpendicular, flipped so it always points away from the viewer's
  // idea of "under" the line — up for a horizontal run, left for a
  // vertical one — and then flipped again if the note belongs below.
  let px = -m.dy, py = m.dx;
  if(Math.abs(py) > Math.abs(px) ? py > 0 : px > 0){ px = -px; py = -py; }
  // Zero offset puts the plate squarely on the line, which is the point of
  // the "on" setting: the note interrupts its own connector, so there is
  // no doubt which line it belongs to.
  const off = pos === 'on' ? 0 : (pos === 'below' ? -EDGE_NOTE_OFFSET : EDGE_NOTE_OFFSET);
  let x = m.x + px * off;
  let y = m.y + py * off;
  /* A sum's operator stands over the joint where its two numbers' lines
     meet, whichever way the arrow leaves it (the owner's word on the
     placements of 30.11). Over it exactly when the arrow goes down; to
     its side, still over the bar, when the arrow takes the place above;
     and on a bar that stands upright, above the joint on the side the
     arrow does not go. Not carried along the line, so it never drifts
     onto one number's own stretch. Where the plate finally stands is
     worked out below, once its size is known. */
  const joint = sum && barJointNow && barJointNow.to === to ? mathJointOf(barJointNow, from) : null;
  if(joint){ x = joint.at.x; y = joint.at.y - EDGE_NOTE_OFFSET; }
  /* The side it was asked for, and nothing else.
   *
   * A note that would have landed on an entry used to be tried further out
   * and then on the other side. The test was made with the widest plate a
   * note can ever have — a hundred and fifty units — whatever the note
   * actually said, so a three-letter remark stepped away from boxes it was
   * nowhere near, and flipped from above its line to below it whenever an
   * edit anywhere on the chart moved something into that imaginary width.
   * Where a note stands is the reader's decision now, made by the side
   * setting and by sliding the plate along its line; the chart does not
   * second-guess it. */
  const g = el('g', {class:'edge-note', 'data-from':from, 'data-to':to}, arrowLayer);
  /* Written ALONG the line instead, when the connector asks for it — the
     words bending with every turn of the line (the owner's toggle, 22.10).
     Only while nobody is writing in it: the field opens over a level
     plate, as it does for every other note. */
  if(styleNow.noteAlong && text && !writing){
    wireNoteEditing(g, from, to, pts);
    drawNoteAlong(g, text, pts, f, m, px, py, pos, paint, bg, styleNow);
    return;
  }
  /* The note is written ON the note. Double-click the plate and the field
     opens over it, in the note's own face and size — the same gesture, and
     the same field, that every other piece of text on this chart uses. The
     connector's panel keeps the placement, the ground and the callout
     button; the box that held a copy of the words is gone from it.
     wireNoteEditing is the one place those gestures are wired: they used
     to be wired here as well, and a double click opened the field twice. */
  wireNoteEditing(g, from, to, pts);
  /* The plate's frame and corners are the note's own, set from its hover
     bar; a bare note is its words on whatever ground it names. */
  const noteStyle = edgeStyleFor(from, to);
  const plate = el('rect', {class:'edge-note-plate' + (noteStyle.noteFrame ? '' : ' bare'),
                            rx: noteStyle.noteSquare ? 0 : 3}, g);
  const t = el('text', {class:'edge-note-text', x, y}, g);
  /* Written in the CONNECTOR'S ink, whatever that is at this moment — a
     remark on a line belongs to the line, and a plate in the chart's
     default black hanging off a coloured connector read as a second,
     unrelated thing. There is no colour control on it for the same
     reason: the answer is never the reader's to give. A gradient is a
     paint server and serves a fill just as it serves a stroke, so a
     connector running through two colours writes its note in both. */
  /* And the ground it is written on, when the connector names one. The ink
     is the connector's and is not the reader's to choose; the plate's
     background is, and it is the one thing a remark on a busy part of the
     chart usually needs — something to sit on. */
  if(bg) plate.style.fill = bg;
  if(paint){
    paint = ownGradientOf(paint);
    t.style.fill = paint;
    /* And so is the plate around them. The words already took the
       connector's ink; the border they sit in stayed the chart's default
       line colour, so a remark on a red connector was red type inside a
       grey box — two objects where there is one. Same paint, so a gradient
       runs round the plate exactly as it runs through the text. */
    if(noteStyle.noteFrame) plate.style.stroke = paint;
  }
  /* Laid out through the same renderer every other piece of text on the
     chart uses, so a connector's note takes bold, italic, ruby, colour and
     stickers exactly as an entry's label does — one text engine, one set of
     rules, rather than a second impoverished kind of text that happens to
     live on a line. renderNodeText clears the element and centres the block
     on the point it is given, which is the anchor already computed above.

     text-anchor:middle in the stylesheet centres a plain string, but every
     tspan this produces is placed at an absolute x, so the centring has to
     come from the layout — hence the explicit anchor override. */
  /* Inline style, not the presentation attribute. .edge-note-text sets
     text-anchor:middle in the stylesheet, and a stylesheet rule beats a
     presentation attribute — so the attribute was silently ignored and
     every tspan re-centred on its own absolute x, sliding each word half
     its width to the left and printing them on top of one another. */
  t.style.textAnchor = 'start';
  const fit = { maxWidth: EDGE_NOTE_MAXW, fontSize: EDGE_NOTE_FS, family: EDGE_NOTE_FAMILY };
  const maxChars = Math.max(10, Math.round(EDGE_NOTE_MAXW / (EDGE_NOTE_FS * 0.58)));
  renderNodeText(t, text, y, x, maxChars, EDGE_NOTE_LINE_H, EDGE_NOTE_FS / NODE_FS,
                 {fontSize: EDGE_NOTE_FS, family: EDGE_NOTE_FAMILY}, fit);
  // Sized from what the text actually measures, so the plate fits the
  // words rather than a guess at their width.
  /* …and from its INK, rules and stickers included, a pixel clear of the
     plate's frame on every side — the same margin a box keeps round its
     label (see textInsetFor). The text's own box is the face's whole
     height whatever the letters do, so a plate built on it stood four
     pixels off a word above and three below, and a rule under the word
     was not in it at all. */
  const ink = inkBoxOf(t, Array.from(g.childNodes).filter(c=> c !== t && c !== plate));
  const bb = ink || t.getBBox();
  const inset = TEXT_GAP + (noteStyle.noteFrame ? EDGE_NOTE_FRAME_W / 2 : 0);
  /* A plate with nothing on it yet is still a plate. Measured from the
     text, an empty note is zero by zero — nothing to see, nothing to put a
     field on and nothing to take hold of — so it gets the size of a short
     word until there is a word. */
  const emptyW = EDGE_NOTE_FS * 4, emptyH = EDGE_NOTE_LINE_H;
  const tw = bb.width || emptyW, th = bb.height || emptyH;
  const tx = bb.width ? bb.x : (x - emptyW/2), ty = bb.height ? bb.y : (y - emptyH*0.75);
  const px2 = tx - inset, py2 = ty - inset, pw = tw + inset*2, ph = th + inset*2;
  /* And no rounder than keeps that pixel across the corner too: a corner
     of radius r keeps it only while r is no more than the inset itself
     (see inkCornerR). */
  if(!noteStyle.noteSquare) plate.setAttribute('rx', inset.toFixed(2));
  plate.setAttribute('x', px2.toFixed(2));
  plate.setAttribute('y', py2.toFixed(2));
  plate.setAttribute('width', pw.toFixed(2));
  plate.setAttribute('height', ph.toFixed(2));
  /* The PLATE is placed, not the text's anchor.
   *
     A line of type is not centred on the point it is laid out from — there
     is more of it above the baseline than below — so a plate drawn around
     it sits low by that difference. Offsetting the anchor by the same
     amount either side of the line therefore put the plate a hair above
     the line for "above" and five times as far below it for "below": the
     two settings were meant to mirror each other and visibly did not.
     Measuring the drawn box and shifting the whole note by the difference
     makes them mirror images, and puts "on" squarely on the line. */
  /* …and far enough off the line that the plate's near edge clears it.
     The middle stood EDGE_NOTE_OFFSET off whatever the plate's size, which
     is right for a word over a level line and wrong beside an upright
     one: there the plate's half WIDTH faces the line, and a word wider
     than twice the offset lay against its own connector or across it (the
     owner's list of 11.11, on a short leg). The plate's reach towards the
     line is its half extent along the perpendicular. */
  let cxT = x, cyT = y;
  if(joint){
    /* It stood over the joint by the plate's own size, clear of the bar
       and to one side of the arrow (the owner's word on 30.11)… */
    /* …and since the owner's list of 1.12, ON the joint: the plate stands
       where the arrow out of the sum leaves the bar, in the place of the
       point it docks at. */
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

/* A note written along its line.
 *
 * The words run on a copy of the line moved off it to the note's side, so
 * "above" and "below" keep the meaning they have for a plate — the side
 * picked at the point the note rides — and the copy keeps that side all
 * the way along, round every bend. "On" writes on the line itself, over a
 * band of the note's ground so the line does not run through the letters.
 * A line running leftwards is turned round first, so the words never read
 * upside down. Plain words only: a path carries one run of text, and
 * marks, ruby and stickers have nowhere to go on it.
 */
let noteAlongSeq = 0;
/* How round the path the words run on takes a corner. A square elbow
   folded every letter that reached it onto its neighbours (the owner's
   report, 22.10); round, a word turns the corner one letter at a time. */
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
    /* The outside of a turn is not rounded here: the words go round the
       corner itself, at their full distance from it (see drawNoteAlong).
       Rounding the line first and then stepping off it cut across the
       corner — on an elbowed connector the letters came down onto the
       elbow (the owner's report, 23.10). */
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
  /* As far off the line as a level plate's middle (EDGE_NOTE_OFFSET): the
     words stood nearer than the plate's did, so turning a note along its
     line moved it (the owner's list of 30.10). That is clear of a wave's
     crest too. */
  const reach = EDGE_NOTE_OFFSET;
  const off = pos === 'on' ? 0 : reach * (pos === 'below' ? -1 : 1);
  // The side asked for, as a multiple of the line's own left normal.
  const sign = (m.dy * px - m.dx * py) >= 0 ? 1 : -1;
  /* Points closer than a tenth of a unit are one point. The rounding
     meets the next corner's at the middle of a short leg, and a curve is
     already sampled finely, so the line came here with points doubled —
     and a point's direction, taken from its two neighbours, was then
     taken from two copies of the same place: nothing, so that point was
     not moved off the line at all. The words ran in and out of their own
     connector, each letter turned its own way (the owner's report, 23.10). */
  const line = [];
  noteAlongFillet(pts, off * sign).forEach(p=>{
    const q = line[line.length - 1];
    if(!q || Math.hypot(p.x - q.x, p.y - q.y) > 0.1) line.push(p);
  });
  /* Each point is moved along the bisector of the two legs that meet at
     it, by as much as keeps both legs at the full distance — so a turn
     keeps its distance too rather than cutting the corner. */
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
  /* Where along the copy the words stand: level with the point the note
     rides on the line itself, not the same fraction of the copy. The copy
     above a bend is shorter than the one below it, so a fraction of each
     put the words somewhere else along the line every time the side was
     changed (the owner's report, 23.10). */
  let at = alongNearest(moved, alongPoint(pts, f));
  const leftwards = m.dx < -1e-6 || (Math.abs(m.dx) <= 1e-6 && m.dy < 0);
  const run = leftwards ? moved.slice().reverse() : moved;
  if(leftwards) at = total - at;
  const id = 'note-along-' + (++noteAlongSeq);
  el('path', {id, class:'edge-note-along-path', fill:'none', stroke:'none',
              d: run.map((p, i)=> (i ? 'L' : 'M') + p.x.toFixed(2) + ',' + p.y.toFixed(2)).join(' ')}, g);
  /* The ring of paper round the words is a second copy of them, drawn
     first. On the words themselves (paint-order) it did not work along a
     path: a path's letters are painted one at a time, ring and all, so
     each letter's ring was laid over the letter before it and ate its
     edge — an o came out a c (the owner's report, 23.10). */
  const words = stripMarkup(text).replace(/\s+/g, ' ').trim();
  /* Centred on the line by their INK, as a level plate is built round its
     words' ink (the owner's list of 1.11). They were set on the middle of
     the face's box, which is not the middle of the letters: the words sat
     a few units low in their band, and the band, sized from the face
     rather than from the letters, stood further off them than a plate's
     frame does. The baseline goes onto the line, and down by half of
     what the letters reach above it less what they reach below. */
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
  /* A band of the note's ground round the words, bending as they do — the
     plate laid along the line — and, framed, the connector's ink at its
     edges. Two strokes of one stretch of the copy, the wider in ink under
     the narrower in ground; square or round at its ends and turns as the
     plate's corners are.
   *
     The same distances as the plate's: the ground a TEXT_GAP past the
     letters, the frame's ink beyond that. And there whether framed or
     not, as a plate is: unframed, the words were ringed letter by letter
     instead, so the paper round a note was a box on a level note and the
     outline of its letters on one along its line (the owner's list of
     1.11). */
  if(half > 0){
    /* Framed by the flag a level note is framed by, so the frame button
       means one thing whichever way the words run (the owner's list of
       3.11). A chart from before kept the along-the-line frame apart, as
       noteAlongFrame, and is read as framed where it says so. */
    const framed = noteFramed(style);
    const pad = TEXT_GAP;
    /* The letters' ink, scaled to the length the path actually gives
       them (its advance and the canvas's can differ by a hair). */
    const k = inkH.adv ? half * 2 / inkH.adv : 1;
    const a0 = Number.isFinite(inkH.from) ? at + inkH.from * k : at - half;
    const a1 = Number.isFinite(inkH.to) ? at + inkH.to * k : at + half;
    const piece = alongSlice(run, a0 - pad, a1 + pad);
    /* The ink runs a frame's width past the ground at either end, or a
       square band showed its frame above and below the words and nothing
       at their ends (the owner's list of 30.10). */
    const outer = alongSlice(run, a0 - pad - EDGE_NOTE_FRAME_W, a1 + pad + EDGE_NOTE_FRAME_W);
    if(piece.length > 1){
      const dOf = (q)=> q.map((p, i)=> (i ? 'L' : 'M') + p.x.toFixed(2) + ',' + p.y.toFixed(2)).join(' ');
      const d = dOf(piece);
      const band = inkH.up + inkH.down + TEXT_GAP * 2;
      const round = !!(style && style.noteSquare === false);
      /* Its ends are cut square either way, as far out as a plate's
         sides: a round cap reached half the band past them, and a plate's
         corners are rounded by no more than its inset. Round, it is the
         turns that are round. */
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
/* How far a note's letters reach above their baseline and below it, in
   the note's face — the same measure inkBoxOf takes of a level note. A
   note with no ink measures as a capital and a descender would. */
function noteFramed(style){
  return !!style && (style.noteFrame !== false || style.noteAlongFrame === true);
}
/* What a note's words measure along a line, remembered by the words and
   the face they are set in (faceOf): the ink above and below the baseline
   and across, and the length the line lays them out to. That length is
   the advance of the words, whatever the line — a path too short for them
   drops letters from the drawing, not from the length — so it is the same
   on every frame of a carry, and asking it of the layout each time laid
   out the whole page each time. Emptied with the other measures when a
   face arrives (fontsLanded). */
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
  /* …and across: where the letters' ink starts and ends against the
     advance the path lays them out by, centred on the point given. The
     band was built on the advance, a unit wider than the letters, where a
     plate is built on their ink (the owner's list of 2.11). */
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

/* Where Shift offers to put a callout's anchor.
 *
 * Five — the ends, the quarters and the middle — were the places a note
 * usually wants when a connector could carry only one. A connector can
 * carry any number of them now, and a row of remarks along one line needs
 * somewhere to sit that is neither on top of its neighbour nor at a
 * fraction nobody chose. Twentieths are fine enough to place a dozen
 * along a line and coarse enough that two readers pointing at the same
 * place land on the same value. */
const LEADER_SNAP_STEPS = 20;
/* …without the two ends. A remark at the very end of a connector sits on
   the port, under the arrowhead or inside the entry's border — nobody aims
   there, and two beads standing on the boxes only got in the way of the
   ones that mattered. */
const LEADER_SNAPS = Array.from({length: LEADER_SNAP_STEPS - 1},
                                (_, i)=> +((i + 1) / LEADER_SNAP_STEPS).toFixed(4));
/* Every place Shift offers on one connector, each with the kind of place
 * it is.
 *
 *   step — the twentieths, the fine rhythm along the whole line;
 *   mid  — the middle of the connector, the place a remark most often
 *          belongs, drawn so it cannot be mistaken for a step;
 *   leg  — the middle of each straight run of an orthogonal route. The
 *          twentieths are measured along the whole line and so land on a
 *          leg wherever they happen to; the middle of a leg is where the
 *          eye puts a label on it, and it was not on offer at all.
 *
 * A leg too short to carry a remark offers nothing, and a leg whose middle
 * IS the connector's middle is the connector's middle. A step within a
 * unit of a leg's middle gives way to it. */
const SNAP_LEG_MIN = GRID * 4;   // a run-out from a port is not a leg worth labelling
function connectorSnaps(pts){
  const out = LEADER_SNAPS.map(f=> ({f, kind: Math.abs(f - 0.5) < 1e-9 ? 'mid' : 'step'}));
  if(!pts || pts.length < 2) return out;
  const {legs, total} = routeLegs(pts);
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
/* The straight legs of a route, every one of them, in order. The snaps
   above only OFFER the long ones, but a leg's number has to mean the same
   leg whatever its length, so the numbering counts them all. */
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
/* Where an anchor sits, as a leg and a share of that leg.
 *
 * A remark belongs to a PART of its connector. Kept as a fraction of the
 * whole route it slid round corners whenever anything re-routed the line;
 * kept as a point it stayed behind while the part it was on shrank under
 * it, and got shoved along by whatever was shrinking it — a merge's
 * lineage being slid along its bar pushed the callout on its neighbour's
 * stretch ahead of it. Kept as "this far along this leg", it moves with
 * the leg: a stretch that shrinks carries its remark with it, in
 * proportion, and a leg that does not change keeps it exactly. When the
 * route has a different number of legs there is no "this leg" any more,
 * and the nearest point of the new route is used instead. */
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
  /* A curve is drawn through its route, as a run of short chords, and
     has no legs to keep a place on: their number changes whenever the
     curve does, and the nearest point to where the remark was could be
     anywhere along a curve that has swung away from it — a note on one
     left the line and stood far off it once an entry was moved (the
     owner's list of 22.11, night). On a curve the share of the way is
     kept as it is. */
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
