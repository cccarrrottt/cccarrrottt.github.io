/* Carrying a callout's anchor, its card and a connector's note: the
   editor's, moved from 11-edge-notes.js out of a reader's program (8.12).
   Lazy on the site. */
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
function beginNoteDrag(ev, from, to, pts){
  if(ev.button !== 0 || readOnlyView) return;
  if(!pts || pts.length < 2) return;
  const st = edgeStyleFor(from, to);
  const at = (typeof st.noteAt === 'number') ? st.noteAt : 0.5;
  ev.preventDefault();
  noteDrag = {from, to, pts, at, moved:false,
              startX: ev.clientX, startY: ev.clientY};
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
