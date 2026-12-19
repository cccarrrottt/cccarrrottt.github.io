/* ---------------------------------------------------------------------
   Carrying an entry by hand — the bends that ride with it, the redraw
   each frame asks for, the positions kept at the end — and its grips for
   size, turn and a new connector. Taken out of 18-canvas-gestures.js
   (0.27.2) because a reader runs none of it: every way in is a carry
   beginNodeDrag refuses to readOnlyView, or a grip only the editor builds.
   What the carry's own listeners ask an answer of stays in part 18, where
   tools/lazy.js wants it. On the site
   it is part of the editor's file (LAZY_PARTS), so readers do not
   download it; everywhere else it is a part like any other.
   ------------------------------------------------------------------ */
/* An entry carried up to another used to PUSH it out of the way once the
   gap between two joined entries fell below the router's own threshold
   (0.9.x to 0.10.x). The owner found it more in the way than helpful: the
   reader moves what they take hold of, and nothing else moves. A
   connector squeezed too short is the router's to draw as best it can. */
function carryBends(st, offX, offY){
  if(!st.bendCarry || !st.bendCarry.length) return;
  st.bendCarry.forEach(c=>{
    const moved = c.from ? slideBends(c, offX, offY)
      : c.bends.map(b=> [b[0] + offX, b[1] + offY]);
    c.style.bends = moved.map(b=> [+b[0].toFixed(2), +b[1].toFixed(2)]);
  });
}
/* A connector with ONE end carried keeps its bends — but not all of them
   where they were (the owner's lists of 25.11, 26.11 and 28.11). Pinned
   to the paper, the corners made the stretch out of the carried entry step
   sideways as soon as the entry left its line. The stretch that grows or
   shrinks is the LONGEST one running the way the entry is going, and every
   corner between the carried entry and it goes along. The short stub out
   of either entry is never it unless nothing else runs that way: the
   owner's rule is that a stub grows only when the stretch across it is
   the one taken hold of. It was the FIRST such stretch in 0.28.0 — the
   stub at the carried entry — and the LAST in 0.28.1 — the stub at the
   other entry whenever the line drops, turns and drops into the entry
   being carried (the owner's screenshot of 28.11). Longest is what both
   lists meant: carried down, an entry whose line drops a little, turns and
   drops a long way keeps the little drop, at whichever end it is. A tie
   goes to the one nearer the other end. Each axis on its own, so a carry
   on the slant does both. A stretch at a slant, which the router turns,
   ends the search: it takes up what is left. Worked out from the bends as
   the carry found them, every frame, so carrying back puts every corner
   back. */
function slideBends(c, offX, offY){
  const list = c.bends.map(b=> [b[0], b[1]]);
  const chain = c.reversed ? list.slice().reverse() : list;
  const orig = chain.map(b=> [b[0], b[1]]);
  const pts = [[c.from.x, c.from.y]].concat(orig);
  if(c.to) pts.push([c.to.x, c.to.y]);
  const slide = (axis, off)=>{
    if(!off) return;
    const other = 1 - axis;
    /* Which stretch grows: the longest along the carry, up to the first at
       a slant. With none, nothing is said about this axis and the corners
       stay; with the far end unknown, they all go, as they used to. */
    let grows = -1, longest = -1;
    for(let i = 0; i + 1 < pts.length; i++){
      const run = Math.abs(pts[i + 1][axis] - pts[i][axis]);
      const along = run > BEND_ABSORB;
      const across = Math.abs(pts[i + 1][other] - pts[i][other]) > BEND_ABSORB;
      if(along && run >= longest - BEND_ABSORB){ grows = i; longest = Math.max(longest, run); }
      if(along && across) break;
    }
    if(grows < 0 && !c.to) grows = orig.length;
    for(let k = 0; k < grows; k++) chain[k][axis] = orig[k][axis] + off;
  };
  slide(0, offX);
  slide(1, offY);
  return c.reversed ? chain.reverse() : chain;
}
function queueDragRedraw(st){
  // A page more as the carry reaches the field's edge, at once (see syncField).
  syncField(st);
  if(dragRedrawFrame || dragRedrawTimer) return;
  const owed = st && st.redrawCost > DRAG_REDRAW_BUDGET
    ? Math.min(250, st.redrawCost) - (performance.now() - st.redrawEnd) : 0;
  if(owed > 0){
    dragRedrawTimer = setTimeout(()=>{ dragRedrawTimer = 0; queueDragRedraw(st); }, owed);
    return;
  }
  dragRedrawFrame = requestAnimationFrame(()=>{
    dragRedrawFrame = 0;
    const began = performance.now();
    // Where the carried entries stood when these routes were drawn; see
    // connectorAlignments, which has to allow for the pointer being ahead.
    if(st && st.node) st.drawnOff = {x: st.node.x - st.originX, y: st.node.y - st.originY};
    // The connectors joined to nothing carried keep their routes; see heldRoute.
    if(st && !st.routeMemo) st.routeMemo = seedCarryRoutes();
    const moving = new Set(st ? st.members.map(m=> m.id) : []);
    // The frames round what is carried, which move with it.
    refitArraysForDrag([...moving]).forEach(id=> moving.add(id));
    const budget = st ? carryBudget(st) : null;
    dragRouteHold = st ? {memo: st.routeMemo, moving, budget} : null;
    try{ redrawEdges(); }
    finally{ dragRouteHold = null; }
    applyVisibility({edgesOnly: true});
    /* Every connector has just been rebuilt from nothing, so none of them
       remembers being faded — and the highlight is what says which of them
       belong to the entry being looked at. Without putting it back, picking
       an entry up lit the whole chart for as long as the mouse was down and
       let it settle again the moment it was released. */
    if(selectedId && nodes.has(selectedId)) paintSelectionHighlight(selectedId, {edgesOnly: true});
    /* …nor which of them the far view keeps drawn round the selection
       frame (markLodKept): drawn afresh, every line of it was hidden for
       as long as the hand was down. */
    if(document.body.classList.contains('lod-keeping')) markLodKept(lodKept());
    // A portrait's card is anchored beside its circle, so it has to travel
    // with it. Without this it sat where the circle used to be until the
    // mouse came up, and then jumped. Any card at all, since a portrait
    // asked to keep one open has it whether or not it is the one hovered.
    if(st.members.some(m=>{
         const n = m.node;
         return n && ((m.id === bioCardNodeId) || ((n.shape || '') === 'ellipse' && n.bioCard));
       })) drawBioCard();
    followStyleBar();
    if(st){ st.redrawEnd = performance.now(); st.redrawCost = st.redrawEnd - began; }
    /* A line that waited is drawn by a frame of its own if the hand has
       stopped: it waits for a frame, not for the next move. */
    if(budget && budget.waited && nodeDragState === st) queueDragRedraw(st);
  });
}
/* A frame of a carry draws only as many lines as a frame can afford
 * (the owner's choice of 17.12): the entries follow the hand every frame,
 * and a line that has to be drawn again may wait a frame or two, standing
 * as it was last drawn, while the others are drawn.
 *
 * A carry of part of the chart draws again every line with one end in
 * the hand, and every merge one of its lineages comes from, every frame:
 * at a phone's pace twenty entries' worth was 45 ms a frame, spread over
 * route, heads, notes, callouts and bars, none of it to be left out
 * (docs/performance.md, "What a frame of a carry may leave for the next").
 * So each line remembers what it cost and when it was last drawn, and a
 * frame draws those that have waited longest, as many as
 * CARRY_LINE_BUDGET ms of them, and any that has waited CARRY_MAX_WAIT
 * frames whatever it costs. What waits is kept as keepCarriedDrawing keeps
 * a drawing: its route laid down again for those after it, its hop handed
 * on, its gradients put back (carryMayWait). The drop draws everything, so where a line
 * ends up is never the frame's. */
let CARRY_LINE_BUDGET = 4, CARRY_MAX_WAIT = 3;
function carryBudget(st){
  st.passNo = (st.passNo || 0) + 1;
  if(!st.drewAt) st.drewAt = new Map();
  const need = st.needs || new Map();
  /* What the last frame had to draw is what this one will: the longest
     waiting first, then the cheapest, until the budget is spent. */
  const age = k=> st.passNo - (st.drewAt.get(k) || 0);
  const order = [...need.keys()].sort((a, b)=> age(b) - age(a) || need.get(a) - need.get(b));
  const chosen = new Set();
  let spent = 0;
  for(const k of order){
    if(spent >= CARRY_LINE_BUDGET && age(k) < CARRY_MAX_WAIT) continue;
    chosen.add(k);
    spent += need.get(k);
  }
  st.needs = new Map();
  return {st, need, chosen, waited: 0};
}
/* Whether the drawing a line had last frame may stand for it this one. */
function carryMayWait(pass, key, list, hopLines, prevDefs){
  const b = dragRouteHold && dragRouteHold.budget;
  if(!b || !b.need.has(key) || b.chosen.has(key) || pass.seen.get(key)) return false;
  const old = pass.kept.get(key), c = old && old.carry;
  if(!c || !!list !== !!c.group || (!list && !c.line)) return false;
  const ends = list ? list.map(e=> [e.from, e.to]).concat([['', list[0].to]]) : [key.split('\u0001').slice(1)];
  if(ends.some(([f, t])=> !calloutsStill(f, t))) return false;
  for(const want of pendingCallouts.values()) if(ends.some(([f, t])=> want.to === t && (!f || want.from === f))) return false;
  const layers = EDGE_LAYERS();
  if(!old.pieces.every(p=> p.isConnected && layers.includes(p.parentNode) && !touchedEdgeDrawings.has(p))) return false;
  const missing = defsOfDrawing(old).filter(id=> !document.getElementById(id));
  if(!prevDefs || missing.some(id=> !prevDefs.has(id))) return false;
  missing.forEach(id=>{
    edgeDefs.appendChild(prevDefs.get(id));
    const owner = edgeDefKeys.get(id);
    if(owner && !owner[0].has(owner[1])) owner[0].set(owner[1], id);
  });
  if(list){
    c.routes.forEach(r=> r.segs.forEach(g=> registerRoutedSegments([{x: g.x1, y: g.y1}, {x: g.x2, y: g.y2}])));
  } else {
    const [f, t] = ends[0], ck = calloutEdgeKey(f, t), r = drawnRoutes.get(ck);
    if(r && r.pts && edgeStyleFor(f, t).routing !== 'straight') registerRoutedSegments(r.pts);
    if(c.ignored) redrawEdges.ignored.add(ck);
    restoreAttrs(c.line, c.plain);
    if(c.inner && c.innerPlain) restoreAttrs(c.inner, c.innerPlain);
    if(c.hop) hopLines.push(c.hop);
  }
  b.st.needs.set(key, b.need.get(key));
  b.waited++;
  pass.seen.set(key, 1);
  pass.owners.push({key, carried: old, at: layers.map(L=> L.lastChild)});
  return true;
}
/* …and what a line drawn this frame cost, for the next. */
function carryDrew(key, ms){
  const b = dragRouteHold && dragRouteHold.budget;
  if(!b) return;
  b.st.needs.set(key, ms);
  b.st.drewAt.set(key, b.st.passNo);
}
/* A carry of everything there is moves the drawing, not the lines in it.
 *
 * Picked up whole — every entry in the hand, and every array round them —
 * the chart's drawing after a step is the drawing before it, moved by the
 * step: nothing stays behind for a line to run to, or to route round, or
 * to hop over. So such a carry draws nothing at all. Each layer the
 * entries and their connectors are drawn in is moved by one transform,
 * once a frame, and the page puts the picture it has already painted
 * somewhere else, which on a phone is the difference between a carry
 * that redraws a hundred and fifty lines every frame and one that redraws
 * none (docs/performance.md, 15.12: thirty-six frames a second at a
 * fourth of a phone's speed, against sixty). The entries' places are
 * still written every step, so everything that asks where they are —
 * the field, the style bar, the drop — is told the truth; and the drop
 * takes the layers back and draws the chart where it now stands, as it
 * always did.
 *
 * What is not moved: the field and its grid (they are the paper, and
 * syncField keeps them), the notes in the margin (they are written on
 * the paper), and whatever is drawn for the gesture itself. An array's
 * hatching is ruled on the paper too, so its pattern is moved back by
 * the same step and stays where an ordinary carry leaves it. A carry that
 * leaves anything behind, or carries by a bar or a track, or finds a
 * corner's grips standing, is an ordinary one (carryPlate answers null).
 * So is one in the far view, where the patches would stay behind — but
 * for one whose every entry the selection frame keeps drawn, which has
 * no patch to leave (lodKept). */
function carryPlate(st){
  if(!st || st.members.length < 2 || st.alongBar || st.splitLine || bendLayer.firstChild) return null;
  if(lodLevel && lodKept().size < nodes.size) return null;
  const ids = new Set(st.members.map(m=> m.id));
  const rides = (n)=> ids.has(n.id) ||
    (isArrayNode(n) && n.members.length > 0 && n.members.every(id=> rides(nodes.get(id) || {})));
  for(const n of nodes.values()) if(!rides(n)) return null;
  const layers = [fanLayer, auraLayer, backLayer, arrayLayer, underGlowLayer, edgeLayer, leaderHitLayer,
                  nodeLayer, arrowLayer, frontLayer, bioCardLayer];
  const ruled = [...nodeDefs.querySelectorAll('pattern')].filter(p=> /^hatch-/.test(p.id));
  carryPlateNow = {st, layers, was: layers.map(l=> l.getAttribute('transform')),
                   ruled: ruled.map(p=> [p, p.getAttribute('patternTransform') || '']),
                   x: 0, y: 0, frame: 0};
  return carryPlateNow;
}
/* One step of such a carry: the places written at once, the drawing
   moved at the next frame. */
function movePlate(st, offX, offY){
  const p = carryPlateNow;
  st.members.forEach(m=>{
    m.node.x = m.originX + offX;
    m.node.y = m.originY + offY;
  });
  p.x = offX; p.y = offY;
  syncField(st);
  if(p.frame) return;
  p.frame = requestAnimationFrame(()=>{
    p.frame = 0;
    const by = p.x || p.y ? `translate(${p.x},${p.y})` : null;
    p.layers.forEach((l, i)=> setOrDrop(l, 'transform', by ? (p.was[i] ? `${by} ${p.was[i]}` : by) : p.was[i]));
    p.ruled.forEach(([pat, was])=> setOrDrop(pat, 'patternTransform',
      by ? `translate(${-p.x},${-p.y}) ${was}`.trim() : was || null));
    followStyleBar();
  });
}
function setOrDrop(node, name, value){
  if(value === null || value === '') node.removeAttribute(name);
  else if(node.getAttribute(name) !== value) node.setAttribute(name, value);
}
/* The carry's drawing put back where an ordinary carry would have it:
   the layers where they were, each entry moved by its own transform. At
   the drop, and before anything draws while the hand is still down — a
   drawing made then is made where the entries now stand, and a layer
   still moved would move it twice. The rest of such a carry is an
   ordinary one. */
function dropCarryPlate(){
  const p = carryPlateNow;
  if(!p) return;
  carryPlateNow = null;
  if(p.frame) cancelAnimationFrame(p.frame);
  p.layers.forEach((l, i)=> setOrDrop(l, 'transform', p.was[i]));
  p.ruled.forEach(([pat, was])=> setOrDrop(pat, 'patternTransform', was || null));
  p.st.plate = false;
  const {x, y} = p;
  p.st.members.forEach(m=>{
    if(m.g) m.g.setAttribute('transform', `translate(${x},${y}) ${m.g.dataset.rotTransform || ''}`.trim());
    if(m.aura) m.aura.setAttribute('transform', `translate(${x},${y})`);
    (m.fan || []).forEach(f=> f.setAttribute('transform',
      `translate(${x},${y}) ${f.dataset.rotTransform || ''}`.trim()));
  });
}
/* A line between two entries carried together keeps the shape it was
   carried in when the hand lets go (the owner's choice of 16.12). Routed
   again at the drop, it went round the entries that had stayed behind
   and came out another shape — a little, or a lot — every time the group
   was moved. So the route as carried is written down as its corners,
   which a line given corners passes through as they are (pathFromPorts):
   the connector becomes one laid by hand, as a line whose corners have
   been dragged is, and no longer finds its own way. Only where the line
   was carried whole, is routed rather than straight, has no corners yet
   and is no part of a merge; and only the corners that give back the
   very line (routeWithBends), or none at all. Asked before the drop's
   drawing, so the drawing is the line kept. */
function pinCarriedShapes(st){
  const ids = new Set(st.members.map(m=> m.id));
  const memo = st.routeMemo || seedCarryRoutes();
  /* A carry of everything moved the drawing and drew nothing
     (carryPlate), so what the router steers clear of, the other lines as
     last drawn, still stands where the carry began. Each trial below is
     routed among them as they will be drawn, moved by the plate's step:
     among them as they were, it came out another shape than the drop
     then drew, and a carry of everything was pinned to corners where an
     ordinary carry was not — when no frame had happened to draw. */
  const plate = carryPlateNow;
  // …and the entries too: the boxes it keeps out of are kept between passes (obstacleAll).
  invalidateObstacles();
  const was = plate && (plate.x || plate.y) ? new Map(drawnRoutes) : null;
  if(was) was.forEach((r, k)=>{
    if(r && r.pts) drawnRoutes.set(k, Object.assign({}, r, {pts: r.pts.map(q=> ({x: q.x + plate.x, y: q.y + plate.y}))}));
  });
  try{ pinCarriedShapesAmong(st, ids, memo); }
  finally{ if(was) was.forEach((r, k)=> drawnRoutes.set(k, r)); }
}
function pinCarriedShapesAmong(st, ids, memo){
  structEdges.forEach(e=>{
    if(!ids.has(e.from) || !ids.has(e.to) || isMergePart(e.from, e.to)) return;
    const style = edgeStyleFor(e.from, e.to);
    if(style.routing === 'straight' || bendListOf(e.from, e.to).length) return;
    const kept = memo.get(edgePairKey(e.from, e.to) + '|carried'), a = nodes.get(e.from);
    if(!kept || !kept.fromAt || !a || kept.pts.length < 4) return;
    const dx = a.x - kept.fromAt.x, dy = a.y - kept.fromAt.y;
    const pts = kept.pts.map(q=> ({x: q.x + dx, y: q.y + dy}));
    const auto = routeWithBends(e.from, e.to, []);
    if(auto && samePolyline(auto.pts, pts)) return;
    const at = (list)=> list.map(q=> [+q.x.toFixed(2), +q.y.toFixed(2)]);
    for(const list of [at(pts.slice(2, -2)), at(pts.slice(1, -1))]){
      if(!list.length) continue;
      const r = routeWithBends(e.from, e.to, list);
      if(r && samePolyline(r.pts, pts)){ setBendList(e.from, e.to, list); return; }
    }
  });
}
/* The arrays again, from where their members are now — for a drag, which
   moves entries without drawing the chart again. Returns the arrays that
   moved, so their connectors are routed afresh with the rest.
 *
 * An entry carried over an array it is not in moves no frame, but it
 * moves a hole in the hatching: drawn only from where the chart stood,
 * the lines ran over the carried entry's border, and stayed where it had
 * been (the owner's list of 28.11). So the hatched arrays are drawn again
 * while anything carried is over one, and once more as it leaves. */
/* A frame a carry does not change is not drawn again (the owner's list
 * of 16.12, the next steps of a phone's carry): every frame of a carry
 * that reached one array drew all of them, which was a fifth of the
 * frame. An array with nothing carried in it or over it is kept as it
 * stands; one whose every member is carried, with nothing that stays
 * behind standing on it, is moved with them as a carried entry is —
 * its hatching moved back, since that is ruled on the paper. Anything
 * else is drawn again. */
function boxesMeet(m, a){
  return m.x < a.x + a.w + 4 && m.x + m.w > a.x - 4 && m.y - 20 < a.y + a.h + 4 && m.y + m.h > a.y - 4;
}
function refitArraysForDrag(moving){
  const arrays = [...nodes.values()].filter(isArrayNode);
  if(!arrays.length) return new Set();
  const touched = arraysHolding(moving);
  const carried = new Set(moving);
  // Where each frame now stands, innermost first as a pass fits them.
  arraysInFitOrder().forEach(fitArray);
  const keep = new Map(), under = new Set();
  arrays.forEach(a=>{
    const was = arrayDrawnAt.get(a.id);
    if(!a.fitted || !was || was.w !== a.w || was.h !== a.h ||
       !arrayLayer.querySelector(`.node[data-id="${cssEscape(a.id)}"]`)) return;
    const over = a.hatch && moving.some(id=>{ const m = nodes.get(id); return m && !isArrayNode(m) && boxesMeet(m, a); });
    if(over) under.add(a.id);
    if(!touched.has(a.id)){
      if(!over && !arraysUnderCarry.has(a.id) && was.x === a.x && was.y === a.y) keep.set(a.id, null);
      return;
    }
    if(![...arrayMembersDeep(a)].every(id=> carried.has(id))) return;
    const still = [...nodes.values()].some(m=> !carried.has(m.id) && !isArrayNode(m) &&
      (boxesMeet(m, was) || boxesMeet(m, a)));
    if(!still) keep.set(a.id, {x: a.x - was.x, y: a.y - was.y});
  });
  arraysUnderCarry = under;
  if(keep.size < arrays.length) renderNodes({arraysOnly: true, keep});
  else arrays.forEach(a=> moveKeptArray(a, keep.get(a.id)));
  return touched;
}
/* A kept frame, moved by how far its members have gone since it was
   drawn — nothing, for one nothing reached. */
function moveKeptArray(a, by){
  if(!by) return;
  const g = arrayLayer.querySelector(`.node[data-id="${cssEscape(a.id)}"]`);
  if(!g) return;
  const t = by.x || by.y ? `translate(${by.x},${by.y})` : null;
  if(t) g.setAttribute('transform', t); else g.removeAttribute('transform');
  nodeDefs.querySelectorAll(`pattern[data-array-def="${cssEscape(a.id)}"]`).forEach(p=>{
    if(!p.dataset.ruled) p.dataset.ruled = p.getAttribute('patternTransform') || '';
    const v = t ? `translate(${-by.x},${-by.y}) ${p.dataset.ruled}`.trim() : p.dataset.ruled;
    if(v) p.setAttribute('patternTransform', v); else p.removeAttribute('patternTransform');
  });
}
/* Behind every array drawn before it, as drawOne puts a new one: the
   last in fitting order first in the layer. */
function orderArrays(ids){
  const want = ids.map(id=> arrayLayer.querySelector(`.node[data-id="${cssEscape(id)}"]`)).filter(Boolean).reverse();
  const now = [...arrayLayer.children];
  if(want.length === now.length && want.every((g, i)=> g === now[i])) return;
  want.forEach(g=> arrayLayer.appendChild(g));
}
// Writes the dropped position into the node's saved entry. Deliberately
// quiet on success — the page reloads itself after a publish, and a node
// snapping into place is its own confirmation; only failures speak up.
// One undo step for the whole move, however many nodes it covered.
function saveNodePositions(list, before){
  const dropAt = performance.now();
  applyEdit(()=>{
    list.forEach(({id, x, y})=>{
      const found = workingEntry(id);
      if(!found) return;
      const opts = entryOpts(found.entry);
      // Back into the co-ordinate opts.pos is written in: the top of a
      // default-height box, not the top of this one. Without this the
      // entry climbed by half its extra height on every single drop.
      const n = nodes.get(id);
      /* Two decimals. Every ordinary drag hands whole numbers in and gets
         them back unchanged; a callout swung about its anchor does not,
         and rounding its corner here would put back exactly the half-pixel
         tilt the drag was careful not to introduce. */
      opts.pos = [+(+x + ((n && n.growShiftX) || 0)).toFixed(2), +(y + ((n && n.growShift) || 0)).toFixed(2)];
      putEntry(found.index, found.entry, opts);
    });
  }, before, {moved: true});
  carryMeterDrop(dropAt);
}
function beginNodeResize(ev, n, g, corner){
  if(ev.button !== 0 || readOnlyView) return;
  ev.stopPropagation();
  ev.preventDefault();
  nodeResizeState = {
    node: n, g,
    // Which corner is being pulled, as a pair of signs: which way this
    // corner has to move for the box to get bigger. The corner diagonally
    // opposite is the one that stays where it is.
    corner: corner || {key:'se', sx:1, sy:1},
    startClientX: ev.clientX, startClientY: ev.clientY,
    // The shift the entry is currently drawn with. Giving it a fixed size
    // takes that shift away, so the stored position has to lose it too or
    // the box drops by exactly that much the moment you resize it.
    growShift: n.growShift || 0,
    growShiftX: n.growShiftX || 0,
    originX: n.x, originY: n.y,
    originW: n.w, originH: n.h, moved: false,
    // On the chart, as an entry's carry is — see the wheel.
    grab: clientToWorld(ev.clientX, ev.clientY),
    picture: cardPictureAsDrawn(n)
  };
}
/* The size a card's picture is seen at, when nothing has set it: the
 * part of its band the picture covers, kept entire.
 *
   Resizing a card is resizing the CARD (the owner's list of 1.11). A
   picture with no size of its own is drawn as large as its band allows,
   and the band takes whatever the words leave — so a corner pulled out
   made the picture bigger and the card around it barely changed, and a
   corner pulled in shrank the picture. Its size is written down where
   the resize starts, as it is seen, and from then on the card grows and
   shrinks round it; the band it no longer covers is the blurred picture.
   There is no other way to size it (the owner's list of 15.11). */
function cardPictureAsDrawn(n){
  if(!n || !n.card || !n.image || (n.cardImgW != null && n.cardImgH != null)) return null;
  const band = n.cardImgBand;
  if(!band || !(band.h > 0.5)) return null;
  const bw = n.cardImgW != null ? n.cardImgW : n.w, bh = n.cardImgH != null ? n.cardImgH : band.h;
  const r = imageAspect(n.image);
  if(!r || n.cardCrop) return {w: round2(bw), h: round2(bh)};
  const w = Math.min(bw, bh / r);
  return {w: round2(w), h: round2(w * r)};
}
function beginNodeRotate(ev, n, g){
  if(ev.button !== 0 || readOnlyView) return;
  ev.stopPropagation();
  ev.preventDefault();
  nodeRotateState = {
    node: n, g,
    cx: n.x + n.w/2, cy: n.y + n.h/2,
    start: n.rot || 0, moved: false,
    startClientX: ev.clientX, startClientY: ev.clientY
  };
  // Where the hand took hold, as an angle about the centre — so the
  // caption turns BY what the hand turns rather than jumping to it.
  const p = clientToWorld(ev.clientX, ev.clientY);
  nodeRotateState.grab = Math.atan2(p.y - nodeRotateState.cy, p.x - nodeRotateState.cx) * 180/Math.PI;
  document.body.classList.add('rotating');
}
/* Standing an entry on another side, about its own middle.
 *
 * The position an entry keeps is the top-left of its box, and turning a
 * box that is not square moves its top-left — so a turn that only wrote
 * the angle down would swing the entry off to one side every time, and
 * four quarter turns would walk it across the chart. The turn is made,
 * the new box measured, and the position moved by however far the middle
 * went, so the entry turns where it stands. One undo step for both. */
function turnEntryTo(id, deg){
  if(readOnlyView) return;
  const n = nodes.get(id);
  if(!n || !quarterTurnable(n)) return;
  const to = ((Math.round(deg / 90) * 90) % 360 + 360) % 360;
  if(to === quarterTurnOf(n)) { rebuildChart(); return; }
  const cx = n.x + n.w/2, cy = n.y + n.h/2;
  const pinned = !!n.pos;
  applyEdit(()=>{
    const found = workingEntry(id);
    if(!found) return;
    const opts = entryOpts(found.entry);
    if(to) opts.rot = to; else delete opts.rot;
    /* A size set by hand is the size of the box as drawn, so it turns
       with it. */
    if(Array.isArray(opts.size) && opts.size.length === 2) opts.size = [opts.size[1], opts.size[0]];
    putEntry(found.index, found.entry, opts);
  });
  const m = nodes.get(id);
  if(!pinned || !m) return;
  /* Not rounded to the grid: rounding moved the middle by up to half a
     step, so a box turned in place visibly hopped, and four turns did not
     bring it back to where it started. */
  const dx = round2(cx - (m.x + m.w/2)), dy = round2(cy - (m.y + m.h/2));
  if(!dx && !dy) return;
  const found = workingEntry(id);
  if(!found) return;
  const opts = entryOpts(found.entry);
  if(!Array.isArray(opts.pos)) return;
  opts.pos = [+(opts.pos[0] + dx).toFixed(2), +(opts.pos[1] + dy).toFixed(2)];
  putEntry(found.index, found.entry, opts);
  rebuildChart();
  refreshSaveUI();
}
function beginConnectorDrag(ev, n, side, ring, ringColor, port){
  if(ev.button !== 0 || readOnlyView) return;
  ev.stopPropagation();
  ev.preventDefault();
  /* From an entry whose ports are fixed, the line leaves from the port
     it was drawn from — the one pressed, or the nearest on that side —
     and is kept there (13.12): it used to be dealt a port in turn with
     the rest, and the ones already there moved to make room. */
  const own = Number.isInteger(port) ? port : ownPortOnSide(n, side, clientToWorld(ev.clientX, ev.clientY));
  connectorDragState = {
    from: n, fromSide: side, fromRing: ring || 0, color: ringColor || null, fromPort: own,
    start: own != null ? portOnSide(n, side, own, n.ports[side], 0) : portOnSide(n, side, 0, 1, ring || 0)
  };
  svg.classList.add('connector-dragging');
  // The rubber band wears the colour the finished connector will have.
  rubberBand.setAttribute('stroke', ringColor || 'var(--accent)');
  rubberBand.style.display = '';
}

/* ---- from part 16: a tag renamed, and a row of a side list carried ----
 * Moved here, out of the reader's program, with the owner's list of 1.12
 * (evening); the state they share with part 16 (listDrag,
 * listDragEndedAt, LIST_DRAG_THRESHOLD) is still declared there. */
/* A tag renamed: on every entry that carries it, in its category, with its
   colour. Refused, with the reason in the status, when the new name is
   taken, reserved, or the name of a tag that acts — renaming into one
   would make every entry carrying it start doing something. */
function renameTag(oldTag, raw){
  const tag = (raw || '').trim();
  if(!tag || tag === oldTag || readOnlyView){ buildSideTabs(); return; }
  if(tag === UNTAGGED || tag === UNGROUPED || tagIsSpecial(tag)){
    setLegendStatus('err', 'That name is reserved.'); buildSideTabs(); return;
  }
  if(tagExists(tag)){ setLegendStatus('err', `“${tag}” already exists.`); buildSideTabs(); return; }
  if(hiddenTags.has(oldTag)){ hiddenTags.delete(oldTag); hiddenTags.add(tag); }
  applyEdit(()=>{
    TAG_CATS.forEach(c=>{ const i = c.tags.indexOf(oldTag); if(i >= 0) c.tags[i] = tag; });
    const colour = tagColorOf(oldTag);
    if(colour){ setTagColorIn(oldTag, null); setTagColorIn(tag, colour); }
    workingNodes.forEach(t=>{
      const opts = t[6];
      if(!opts || !Array.isArray(opts.tags)) return;
      const i = opts.tags.indexOf(oldTag);
      if(i >= 0) opts.tags[i] = tag;
    });
  });
  buildSideTabs();
}

function beginListDrag(ev, kind, key, label){
  if(ev.button !== 0 || readOnlyView) return;
  /* Not on a control. A row carries an eye, a delete button, a select —
     pressing one of those is pressing it, not picking the row up. */
  if(ev.target.closest('button, select, input, a')) return;
  ev.preventDefault();
  listDrag = {kind, key, label, startX:ev.clientX, startY:ev.clientY,
              moved:false, ghost:null, target:null, where:null};
}
function listDragGhost(){
  if(listDrag.ghost) return listDrag.ghost;
  const g = document.createElement('div');
  g.className = 'list-drag-ghost';
  g.textContent = listDrag.label;
  document.body.appendChild(g);
  listDrag.ghost = g;
  document.body.classList.add('list-dragging');
  return g;
}
function clearListDragMarks(){
  document.querySelectorAll('.drop-into, .drop-before, .drop-after, .drop-onto')
    .forEach(e=> e.classList.remove('drop-into','drop-before','drop-after','drop-onto'));
}
function listDropUnder(x, y){
  const under = document.elementFromPoint(x, y);
  if(!under || !under.closest) return null;
  if(listDrag.kind === 'tag'){
    /* Over the chart, with entries picked, the tag goes onto every one of
       them (the owner's list of 22.11, evening): pick an area, then carry
       the tag out of the drawer onto it. Anywhere on the chart counts —
       the picking already said where. */
    /* …onto the ENTRY under the pointer (the owner's list of 1.12,
       evening): it was the chart as a whole, which took the tag for
       whatever was picked, so with nothing picked a tag dropped on an
       entry did nothing, and with an entry open the whole chart lit up.
       Dropped on one of the picked entries, it goes onto all of them. */
    const g = listDrag.key !== UNTAGGED && under.closest('#canvas') && under.closest('.node');
    if(g && g.dataset.id && workingEntry(g.dataset.id) && !isArrayNode(nodes.get(g.dataset.id))){
      listDrag.onto = g.dataset.id;
      return {el: g, where: 'onto'};
    }
    listDrag.onto = null;
    const grp = under.closest('.legend-group');
    if(!grp) return null;
    /* The uncategorised block IS a place to drop: dropping there is how a
       tag comes back OUT of a category, which nothing offered before. The
       Special group is not — what is in it is there because of what it is,
       not because anybody filed it. */
    if(grp.dataset.cat === UNGROUPED && !grp.classList.contains('legend-loose')) return null;
    return {el: grp, where: 'into'};
  }
  if(listDrag.kind === 'mediaField'){
    /* A field goes before or after another field of its own kind: on a
       row of the list by its height, on a chip of the line by its width. */
    const [kindId, fid] = listDrag.key.split('\u0000');
    const at = under.closest('.media-field, .media-chip');
    const box = at && at.closest('.media-kind');
    if(!at || !box || box.dataset.kind !== kindId || at.dataset.field === fid) return null;
    const r = at.getBoundingClientRect();
    const across = at.classList.contains('media-chip');
    return {el: at, where: (across ? x < r.left + r.width/2 : y < r.top + r.height/2) ? 'before' : 'after'};
  }
  const row = under.closest('.ref-item');
  if(!row || row.dataset.key === listDrag.key) return null;
  const r = row.getBoundingClientRect();
  return {el: row, where: y < r.top + r.height/2 ? 'before' : 'after'};
}
/* Pointer events, so a row picked up by a finger (the grip of a field
   in the Media drawer) is carried as one picked up by the mouse is. */
window.addEventListener('pointermove', ev=>{
  if(!listDrag) return;
  if(!listDrag.moved){
    if(Math.hypot(ev.clientX - listDrag.startX, ev.clientY - listDrag.startY) < LIST_DRAG_THRESHOLD) return;
    listDrag.moved = true;
  }
  const g = listDragGhost();
  g.style.left = (ev.clientX + 12) + 'px';
  g.style.top  = (ev.clientY + 12) + 'px';
  clearListDragMarks();
  const hit = listDropUnder(ev.clientX, ev.clientY);
  listDrag.target = hit ? hit.el : null;
  listDrag.where = hit ? hit.where : null;
  if(hit) hit.el.classList.add('drop-' + hit.where);
  /* Carried onto the chart, the ghost says how many entries it lands on. */
  if(listDrag.kind === 'tag')
    g.textContent = listDrag.label + (hit && hit.where === 'onto' ? ' \u2192 ' + tagDropTargets(listDrag.onto).length : '');
});
/* What a tag carried onto an entry lands on: that entry, or every entry
   picked when it is one of them. */
function tagDropTargets(onto){
  const ids = new Set(multiSelection);
  if(selectedId) ids.add(selectedId);
  if(onto && !ids.has(onto)) return workingEntry(onto) ? [onto] : [];
  return [...ids].filter(id=> nodes.has(id) && workingEntry(id));
}
function tagPickedEntries(tag, onto){
  const ids = tagDropTargets(onto);
  let added = 0;
  applyEdit(()=> ids.forEach(id=>{
    const found = workingEntry(id);
    if(!found) return;
    const opts = entryOpts(found.entry);
    const tags = Array.isArray(opts.tags) ? opts.tags : (opts.tags = []);
    if(tags.indexOf(tag) < 0){ tags.push(tag); added++; }
    putEntry(found.index, found.entry, opts);
  }));
  buildSideTabs();
  setLegendStatus('ok', added ? 'Entries given the tag: ' + added : 'Every picked entry already has this tag.');
}
function endListDrag(){
  const st = listDrag;
  listDrag = null;
  if(!st) return;
  if(st.ghost) st.ghost.remove();
  document.body.classList.remove('list-dragging');
  clearListDragMarks();
  if(st.moved) listDragEndedAt = Date.now();
  if(!st.moved || !st.target) return;
  if(st.kind === 'tag' && st.where === 'onto'){
    tagPickedEntries(st.key, st.onto);
    return;
  }
  if(st.kind === 'tag'){
    const cat = st.target.dataset.cat;
    if(!cat) return;
    if(cat === UNGROUPED){
      if(!st.target.classList.contains('legend-loose')) return;
      applyEdit(()=> assignTagCategory(st.key, ''));
      buildSideTabs();
      setLegendStatus('ok', `“${st.key}” is out of its category.`);
      return;
    }
    applyEdit(()=> assignTagCategory(st.key, cat));
    buildSideTabs();
    setLegendStatus('ok', `“${st.key}” is now under ${cat}.`);
  } else if(st.kind === 'ref'){
    reorderRef(st.key, st.target.dataset.key, st.where);
  } else if(st.kind === 'mediaField'){
    const [kindId, fid] = st.key.split('\u0000');
    moveMediaField(kindId, fid, st.target.dataset.field, st.where);
  }
}
window.addEventListener('pointerup', endListDrag);
window.addEventListener('pointercancel', endListDrag);

/* Whether a connector or a merge can stand as it was drawn last frame,
   and what its drawing did to the pass done for it — the half of a
   carry's keeping (redrawEdges, 14-edges-draw.js) only a carry asks, so
   it is the editor's. A reader's page answers undefined: draw it. */
/* A callout standing still on a line that is drawn as it was would be
   placed and inked as it was; one being carried or aimed is not. */
function calloutsStill(from, to){
  const list = calloutsByEdge.get(calloutEdgeKey(from, to));
  return !list || list.every(n=> !dragRouteHold.moving.has(n.id) && !calloutBeingMoved(n.id));
}
/* The defs a drawing names, and those it made: what has to be in edgeDefs
   for it to be kept undrawn. Read off its markup once, when first asked. */
function defsOfDrawing(rec){
  const c = rec.carry;
  if(!c.refs) c.refs = [...new Set([...rec.sig.matchAll(/url\(#([^)"'\s]+)\)/g)].map(m=> m[1]).concat(c.made || []))];
  return c.refs;
}
function restoreAttrs(elm, list){
  const want = new Map(list);
  [...elm.attributes].forEach(a=>{ if(!want.has(a.name)) elm.removeAttribute(a.name); });
  want.forEach((v, k)=>{ if(elm.getAttribute(k) !== v) elm.setAttribute(k, v); });
}
function keepCarriedDrawing(pass, key, e, held, portRec, hopLines, prevDefs){
  const n = pass.seen.get(key) || 0;
  const k = n ? key + '\u0001' + n : key;
  const old = pass.kept.get(k);
  const c = old && old.carry;
  if(!c || c.group) return false;
  const T = c.result === held ? null : carriedShift(c, held);
  if(c.result !== held && !T) return false;
  if(c.ports !== carriedPortSig(portRec, T)) return false;
  const ck = calloutEdgeKey(e.from, e.to);
  if(T && (c.look !== carriedLook(edgeStyleFor(e.from, e.to)) || !c.wrote || c.reach.some(id=> !dragRouteHold.moving.has(id)))) return false;
  if(!(T ? calloutsCarried(e.from, e.to) : calloutsStill(e.from, e.to))) return false;
  for(const want of pendingCallouts.values()) if(want.from === e.from && want.to === e.to) return false;
  const layers = EDGE_LAYERS();
  if(!old.pieces.every(p=> p.isConnected && layers.includes(p.parentNode) && !touchedEdgeDrawings.has(p))) return false;
  const missing = defsOfDrawing(old).filter(id=> !document.getElementById(id));
  if(!prevDefs || missing.some(id=> !prevDefs.has(id))) return false;
  missing.forEach(id=>{
    edgeDefs.appendChild(prevDefs.get(id));
    const owner = edgeDefKeys.get(id);
    if(owner && !owner[0].has(owner[1])) owner[0].set(owner[1], id);
  });
  if(c.ignored) redrawEdges.ignored.add(ck);
  restoreAttrs(c.line, c.plain);
  if(c.inner && c.innerPlain) restoreAttrs(c.inner, c.innerPlain);
  if(T) shiftCarriedDrawing(old, c, T, ck, hopLines);
  else if(c.hop) hopLines.push(c.hop);
  pass.seen.set(key, n + 1);
  // Where it would have been drawn: after what each layer ends in now.
  pass.owners.push({key: k, carried: old, at: layers.map(L=> L.lastChild)});
  return true;
}
function keepCarriedAmalgam(pass, key, list, ports, prevDefs){
  const hold = dragRouteHold;
  const old = !pass.seen.get(key) && pass.kept.get(key);
  const c = old && old.carry;
  if(!hold || !c || !c.group) return false;
  /* Carried whole — every entry its drawing reaches carried — it is moved
     by the step its entry has gone since it was drawn; carried in part,
     it is drawn. */
  let T = null;
  if(list.some(e=> hold.moving.has(e.from) || hold.moving.has(e.to))){
    const b = nodes.get(list[0].to);
    if(!b || !c.anchor || !c.wrote || c.reach.some(id=> !hold.moving.has(id))) return false;
    T = {x: b.x - c.anchor.x, y: b.y - c.anchor.y};
  }
  if(c.ports !== amalgamInputSig(list, ports, T)) return false;
  const to = list[0].to;
  const ends = list.map(e=> [e.from, e.to]).concat([['', to]]);
  if(ends.some(([f, t])=> !(T ? calloutsCarried(f, t) : calloutsStill(f, t)))) return false;
  for(const want of pendingCallouts.values()) if(want.to === to) return false;
  const boxes = [...hold.moving].map(id=> nodes.get(id)).filter(Boolean);
  if(!T && c.routes.some(r=> r.pts.some((q, i)=>{
       const z = r.pts[i + 1];
       return z && boxes.some(m=> segHitsBox(q.x, q.y, z.x, z.y, m.x, m.y, m.x + m.w, m.y + m.h));
     }))) return false;
  const layers = EDGE_LAYERS();
  if(!old.pieces.every(p=> p.isConnected && layers.includes(p.parentNode) && !touchedEdgeDrawings.has(p))) return false;
  const missing = defsOfDrawing(old).filter(id=> !document.getElementById(id));
  if(!prevDefs || missing.some(id=> !prevDefs.has(id))) return false;
  missing.forEach(id=>{
    edgeDefs.appendChild(prevDefs.get(id));
    const owner = edgeDefKeys.get(id);
    if(owner && !owner[0].has(owner[1])) owner[0].set(owner[1], id);
  });
  const dx = T ? T.x : 0, dy = T ? T.y : 0;
  c.routes.forEach(r=> r.segs.forEach(g=> registerRoutedSegments([{x: g.x1 + dx, y: g.y1 + dy}, {x: g.x2 + dx, y: g.y2 + dy}])));
  if(T){ moveDrawing(old, c, T); c.sigD = undefined; }
  pass.seen.set(key, 1);
  pass.owners.push({key, carried: old, at: layers.map(L=> L.lastChild)});
  return true;
}

/* What a drawing is kept by, written down as it is drawn: its ports,
   what it added to
   edgeDefs, its line as it was before any hop was cut into it. Only a
   page that can carry writes it down; a reader's answers undefined, and
   nothing is kept. */
function carriedPortSig(rec, T){
  if(!rec) return 'null';
  const back = p=> p && T ? Object.assign({}, p, {x: p.x - T.x, y: p.y - T.y}) : p;
  const r = T ? Object.assign({}, rec, {p1: back(rec.p1), p2: back(rec.p2)}) : rec;
  return JSON.stringify(r, (k, v)=> typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);
}
/* What a connector looks like, but for the bends a group carries with it,
   which move with the route. A wave is never moved: its ripple is laid out
   from its ends, and its hops from its own points. */
function carriedLook(style){ return JSON.stringify(Object.assign({}, style, {bends: undefined})); }
/* How far a connector with both ends carried has gone since it was drawn:
   its route then and now are one route moved (carriedRoute), and the step
   between the two is the step the drawing takes. */
function carriedShift(c, held){
  const now = held && held.shift, then = c.result && (c.result.shift || {x: 0, y: 0, base: c.result});
  if(!now || !then || c.look === null || now.base !== then.base) return null;
  return {x: now.x - then.x, y: now.y - then.y};
}
/* …and the drawing taking it: every piece moved by the same step, its
   gradients and clips with it since they are drawn in its own space, and
   what the pass keeps of where the line is — its route, its note's place,
   its points for the hops — moved by the same step. */
function moveDrawing(old, c, T){
  /* By the style's translate, not the transform attribute: a bead swelling
     in the hand is scaled by the stylesheet's transform, which would put
     the attribute out of play; translate is laid on top of both. The
     drawing's style as drawn is what it is put back to when a pick or a
     fade lets go of it (keepEdgeDrawings), so that is where it is said. */
  if(!c.st) c.st = old.attrs.map(a=> a[1]);
  const by = T.x || T.y ? `translate:${+T.x.toFixed(3)}px ${+T.y.toFixed(3)}px;` : '';
  old.pieces.forEach((p, i)=>{
    const was = c.st[i];
    const want = by ? (was ? was.replace(/;?\s*$/, ';') + by : by) : was;
    old.attrs[i][1] = want;
    if(want === null) p.removeAttribute('style');
    else if(p.getAttribute('style') !== want) p.setAttribute('style', want);
    // Its glow's picture goes where it goes (carryGlowPictures).
    if(p.__glowPic) p.__glowPic.style.translate = p.style.translate;
  });
  c.keptUndrawn = true;
  moveWrote(c, T);
}
function shiftCarriedDrawing(old, c, T, ck, hopLines){
  moveDrawing(old, c, T);
  c.sigD = null;
  const move = list=> list && list.map(q=> ({x: q.x + T.x, y: q.y + T.y}));
  if(c.hop) hopLines.push(Object.assign({}, c.hop, {pts: move(c.hop.pts), off: T}));
  carryShifts.set(ck, T);
}
function carryStash(portRec, style){
  return {ports: carriedPortSig(portRec), defs0: edgeDefs.lastChild,
          look: style.sinusoid ? null : carriedLook(style)};
}
function amalgamInputSig(list, ports, T){
  const back = p=> p && T ? Object.assign({}, p, {x: p.x - T.x, y: p.y - T.y}) : p;
  return JSON.stringify(list.map(e=>{
    const rec = ports.get(e) || null, style = edgeStyleFor(e.from, e.to);
    return [e.from, e.to, rec && T ? Object.assign({}, rec, {p1: back(rec.p1), p2: back(rec.p2)}) : rec,
            T && Array.isArray(style.bends) ? Object.assign({}, style, {bends: style.bends.map(q=> [q[0] - T.x, q[1] - T.y])}) : style];
  }), (k, v)=> typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);
}
function amalgamStash(list, ports){
  return {ports: amalgamInputSig(list, ports), routes: [], defs0: edgeDefs.lastChild, group: true};
}
/* The ids of what a drawing added to edgeDefs: a callout's card wears a
   gradient made with its line's, and names it from outside the drawing. */
function madeDefsSince(mark){
  const out = [];
  for(let d = mark ? mark.nextSibling : edgeDefs.firstChild; d; d = d.nextSibling) if(d.id) out.push(d.id);
  return out;
}
function stashDrawnGroup(stash, wrote, list){
  stash.made = madeDefsSince(stash.defs0);
  const b = nodes.get(list[0].to);
  stash.anchor = b ? {x: b.x, y: b.y} : null;
  return stashWrote(stash, wrote, list.flatMap(e=> [e.from, e.to]));
}
/* What a drawing wrote down for the rest of the chart — its lines'
   routes, a merge's bar, its notes and callouts' places — and every entry
   those reach: a drawing carried whole is moved with all of it. */
function stashWrote(stash, wrote, ends){
  stash.wrote = wrote;
  const reach = new Set(ends);
  (wrote || []).forEach(([map, k, v])=>{
    if(map === drawnRoutes && v){ reach.add(v.from); reach.add(v.to); }
    if(map === leaderAnchors) reach.add(k);
  });
  reach.delete(''); reach.delete(undefined);
  stash.reach = [...reach];
  return stash;
}
/* …and moving it: every place it wrote down, by the step it takes. */
function moveWrote(c, T){
  (c.wrote || []).forEach(([map, k, v])=>{
    if(v === undefined) map.delete(k);
    else map.set(k, movedRecord(map, v, T));
  });
}
/* A callout on a line carried whole is carried with it, by the hand,
   or the line cannot be moved as it was drawn: the card would stay. A
   carried card is not placed again from its anchor (calloutBeingMoved),
   so its leader is the one drawn, moved. */
function calloutsCarried(from, to){
  const list = calloutsByEdge.get(calloutEdgeKey(from, to));
  return !list || list.every(n=> dragRouteHold.moving.has(n.id));
}
/* The maps a drawing writes its places into, listened to while a merge
   is drawn: its set and delete are the map's own again at the end. */
function carryLogged(){ return [drawnRoutes, noteAnchors, leaderRoutes, leaderAnchors, routeBars, amalgamBars]; }
function carryLogStart(){
  const log = [];
  carryLogged().forEach(map=>{
    map.set = function(k, v){ log.push([this, k, v]); return Map.prototype.set.call(this, k, v); };
    map.delete = function(k){ log.push([this, k, undefined]); return Map.prototype.delete.call(this, k); };
  });
  return log;
}
function carryLogStop(log){
  if(log) carryLogged().forEach(map=>{ delete map.set; delete map.delete; });
}
/* A place a drawing wrote down, moved by the step its drawing takes. */
function movedRecord(map, v, T){
  const move = list=> list && list.map(q=> ({x: q.x + T.x, y: q.y + T.y}));
  if(map === leaderRoutes) return move(v);
  if(map === drawnRoutes) return Object.assign({}, v, {pts: move(v.pts), line: move(v.line)});
  if(map === noteAnchors || map === leaderAnchors) return Object.assign({}, v, {x: v.x + T.x, y: v.y + T.y, pts: move(v.pts)});
  if(map === routeBars) return Object.assign({}, v, {v: v.v + T[v.axis]});
  if(map === amalgamBars){
    const along = T[v.axis], across = v.axis === 'x' ? T.y : T.x;
    return Object.assign({}, v, {lo: v.lo + along, hi: v.hi + along, cross: v.cross + across,
      landings: (v.landings || []).map(l=> Object.assign({}, l, {at: l.at + along, port: l.port + along}))});
  }
  return v;
}
function attrsOf(elm){ return [...elm.attributes].map(a=> [a.name, a.value]); }
function stashDrawn(stash, ignored, line, style, hopLines){
  stash.made = madeDefsSince(stash.defs0);
  stash.ignored = !!ignored;
  stash.line = line;
  stash.inner = isDoubleDash(style) ? line.nextElementSibling : null;
  stash.plain = attrsOf(line);
  stash.innerPlain = stash.inner ? attrsOf(stash.inner) : null;
  const h = hopLines[hopLines.length - 1];
  stash.hop = h && h.el === line ? h : null;
}
/* What the next carry starts from: a whole pass's route, held as
   heldRoute holds one, so the first frame of a carry keeps every drawing
   it can rather than routing the whole chart again (seedCarryRoutes).
   And the same route as carriedRoute holds one, for a connector both of
   whose ends the carry picks up: it is moved from the first frame, as it
   stood, where it was routed again there among entries that had stayed
   behind, and came out another shape (the owner's note of 16.12). */
function notePassRoute(e, portRec, style, routed, registered){
  const key = edgePairKey(e.from, e.to);
  passRoutes.set(key, {sig: heldRouteSig(portRec, style), result: routed, pts: routed.pts, registered});
  const from = nodes.get(e.from);
  passRoutes.set(key + '|carried', {look: JSON.stringify(Object.assign({}, style, {bends: undefined})),
    fromAt: from ? {x: from.x, y: from.y} : null,
    lane: portRec.lane || 0, p1: {x: portRec.p1.x, y: portRec.p1.y}, p2: {x: portRec.p2.x, y: portRec.p2.y},
    result: routed, pts: routed.pts.map(q=> ({x: q.x, y: q.y})), registered});
}

/* A meter of a carry's frames, for a phone, where there is no profiler
 * to hand (the owner's choice of 17.12: the bench's slowed processor
 * cannot say what the owner's own phone does). Opened with #fps at the
 * end of the address; it says, while an entry is carried, how many
 * frames a second the page has drawn over the last second, and once it
 * is let go the whole carry's middle frame rate, its longest frame and
 * how long the drop held the page until the next frame. It only counts
 * frames; nothing of the carry waits on it. */
let carryMeterBox = null, carryMeterLast = null;
function carryMeterOn(){ return /(?:^#|&)fps(?=&|$)/.test(location.hash || ''); }
function carryMeterShow(text){
  if(!carryMeterBox){
    carryMeterBox = document.createElement('div');
    carryMeterBox.className = 'carry-meter';
    carryMeterBox.setAttribute('translate', 'no');
    document.body.appendChild(carryMeterBox);
  }
  carryMeterBox.textContent = text;
}
/* Asked on every move of a carry, a whole one (carryPlate) included,
   which draws nothing and so never comes to queueDragRedraw. */
function carryMeterBegin(st){
  if(st && !st.meter) st.meter = carryMeterStart(st);
}
/* …and, with #fps&trial=noglow (or nolines, nodim, several by commas),
   a trial: one thing the browser paints is put out for the carry only,
   so the phone itself says what its frames cost, which a bench without
   the phone's graphics cannot. The chart is not changed; it is drawn
   whole again once the carry ends. */
const CARRY_TRIALS = ['noglow', 'nolines', 'nodim'];
function carryTrials(){
  const m = /(?:^#|&)trial=([a-z,]+)(?=&|$)/.exec(location.hash || '');
  return m ? m[1].split(',').filter(t=> CARRY_TRIALS.includes(t)) : [];
}
/* The selection frame pulled by a finger is metered the same way
   (markAreaMoving), as a frame rather than a carry, for as long as its
   hand is down. */
function carryMeterStart(st, name = 'carry', going = ()=> nodeDragState === st){
  if(!carryMeterOn()) return {off: true};
  const m = {times: [performance.now()], trials: name === 'carry' ? carryTrials() : [], name};
  m.trials.forEach(t=> document.body.classList.add('carry-trial-' + t));
  // The frame after the hand lets go is the drop's, counted apart.
  const tick = t=>{
    if(!going()){ carryMeterEnd(m); return; }
    m.times.push(t);
    carryMeterShow(`${name === 'carry' ? 'carrying' : name}: ${m.times.filter(x=> x > t - 1000).length} fps` + (name === 'carry' ? glowMeterText(true) : ''));
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  carryMeterLast = m;
  return m;
}
/* The middle gap between frames, as frames a second, and the longest:
   an average would let one long frame hide among many short ones. */
function carryMeterEnd(m){
  m.trials.forEach(t=> document.body.classList.remove('carry-trial-' + t));
  const gaps = m.times.slice(1).map((t, i)=> t - m.times[i]).sort((a, b)=> a - b);
  if(!gaps.length) return;
  m.summary = (m.trials.length ? `trial ${m.trials.join(', ')} · ` : '') +
    `${m.name}: ${Math.round(1000 / gaps[gaps.length >> 1])} fps · longest frame ${Math.round(gaps[gaps.length - 1])} ms` +
    (m.name === 'carry' ? glowMeterText(false) : '');
  carryMeterShow(m.summary + (m.drop != null ? ` · drop ${m.drop} ms` : ''));
}
function glowMeterText(now){
  const g = glowTally;
  if(!g || !document.body.classList.contains('touch-input')) return '';
  return ` · glow ${now ? glowPics.length : g.most}/${g.pieces}, ahead ${g.ahead}` +
    (g.lost ? `, lost ${g.lost}` : '') + (g.bad ? `, unmade ${g.bad}` : '') + (g.fail ? ` · ${g.fail}` : '');
}
function carryMeterDrop(at){
  const m = carryMeterLast;
  if(!m) return;
  carryMeterLast = null;
  // Read in the frame itself: its own time stamp is when it was due, which may be before the drop.
  requestAnimationFrame(()=>{
    m.drop = Math.round(performance.now() - at);
    if(m.summary) carryMeterShow(m.summary + ` · drop ${m.drop} ms`);
  });
}
/* The glow of a carry, as pictures.
 *
   A finger's carry puts the glow out (markCarryMoving), because a
   phone blurs every glow again on every frame anything under it moves:
   10 frames a second with it on the owner's phone, 120 without. So the
   glow of whatever the carry moves whole — the entries in the hand, the
   lit lines between them, and in a carry of everything, all of it — is
   drawn once, as it is drawn on the chart, into a bitmap laid where it
   shone, and the bitmap moves with its owner as the owner does. A glow is
   the same light over and over; only the blur is dear, and a bitmap does
   not blur again.

   Each glowing piece is copied, with every style that shapes its light
   written on it, into an SVG of its own with its own filter: #sel-halo as
   it is (its light is all it draws), a row of drop-shadows as the shadows
   alone, the piece itself being still on the chart, drawn over them as
   its shadows were drawn under it. The browser draws that SVG into a
   canvas at the screen's own scale — many pieces to a sheet, one canvas
   (glowPicsMade) — and each piece's part of it is copied into a canvas
   of its own, laid under the piece (glowPicLay).
   A picture in the piece goes in as data (glowInlinePictures). A piece
   the copy cannot carry faithfully — words, whose fonts a picture cannot
   load, anything clipped or masked by the stylesheet — has no picture and stays unlit until the drop, as it did
   before. A piece that is drawn anew while the hand is down loses its
   picture with its old drawing (glowPicsCheck). Pictures are kept by
   what they show (glowPicCache), so a group carried again is lit at once. */
const GLOW_PIC_STYLE = ['fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-opacity', 'stroke-width',
  'stroke-dasharray', 'stroke-dashoffset', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit',
  'opacity', 'display', 'visibility', 'vector-effect', 'paint-order', 'transform', 'transform-origin',
  'transform-box', 'clip-rule', 'marker-start', 'marker-mid', 'marker-end',
  // A line's note is words, and the light round words is their shape.
  'font-family', 'font-size', 'font-weight', 'font-style', 'font-stretch', 'letter-spacing', 'word-spacing',
  'text-anchor', 'dominant-baseline', 'alignment-baseline', 'baseline-shift', 'white-space'];
const GLOW_PIC_MAX = 400;
/* How long a drop-shadow's blur is for each deviation of the blur that
   draws it. The stylesheet's own words would make it two; measured
   against Chromium's drawing of the chart's glow it is one (a picture
   made with two was visibly the narrower), at every zoom. */
let GLOW_BLUR_PER_SD = 1;
const glowPicCache = new Map();
let glowPics = [], glowPicRun = 0;
/* What carries a picture: the pieces of the moving drawing whose filter
   is a glow, read before the carry puts the glow out. */
function glowPieces(st){
  /* An array carried whole is moved, not drawn, while its members go
     (moveKeptArray), so its frame has a picture too; one drawn again
     loses it (glowPicsCheck). */
  /* The light of what stands on a line is drawn under the lines
     (seatUnderGlows), seated a frame after a pick; seated now, a carry
     begun at once has it too. */
  seatUnderGlows();
  const roots = st.plate ? [viewport] : [
    ...underGlowLayer.querySelectorAll('.under-glow'),
    ...st.members.flatMap(m=> [m.g, m.aura, ...(m.fan || []),
      m.id && isArrayNode(nodes.get(m.id) || {}) ? arrayLayer.querySelector(`.node[data-id="${cssEscape(m.id)}"]`) : null]).filter(Boolean),
    ...qEdges('.lit')];
  const out = [], seen = new Set();
  const look = (e)=>{
    if(seen.has(e)) return;
    seen.add(e);
    const cs = getComputedStyle(e), f = cs.filter;
    // One the chart does not show has no light to keep.
    if(cs.display === 'none') return;
    if(f && f !== 'none' && (/^url\(/.test(f) || /^(\s*drop-shadow\([^()]*(\([^()]*\)[^()]*)*\))+\s*$/.test(f))) out.push([e, f]);
  };
  roots.forEach(r=>{ look(r); r.querySelectorAll('*').forEach(look); });
  // A piece inside another lit one is in its picture already.
  return out.filter(([e])=> !out.some(([o])=> o !== e && o.contains(e)));
}
/* What became of a carry's glow, for the meter (#fps): how many pieces
   glow, how many were made ahead, how many are laid now and at most,
   how many were taken up as their piece was drawn again, and the last
   reason a sheet could not be made. A bench has no phone's browser, so
   the phone says itself why its glow is out. */
let glowTally = null;
function carryGlowPictures(st){
  const run = ++glowPicRun;
  let pieces;
  glowTally = {pieces: 0, ahead: 0, most: 0, lost: 0, bad: 0, fail: ''};
  try{ pieces = glowPieces(st); }catch(e){ glowTally.fail = 'scan: ' + e.message; return; }
  glowTally.pieces = pieces.length;
  const dpr = window.devicePixelRatio || 1;
  /* Everything read before anything is laid: a picture put in makes the
     next reading of where a piece is lay the page out again. */
  const plans = pieces.map(([e, f])=>{
    const ready = glowPrepared(e, f, dpr);
    return [e, f, ready, ready ? ready.job : glowPicJob(e, f, dpr)];
  });
  const cold = [];
  plans.forEach(([e, f, ready, job])=>{
    if(!job) return;
    const kept = ready ? ready.pic : glowPicKept(job);
    const lay = (rec)=>{
      if(run !== glowPicRun || !rec || !e.isConnected || !e.parentNode || e.__glowPic) return;
      glowPicLay(e, f, job, rec, glowWhere(e));
    };
    if(ready) glowTally.ahead++;
    if(kept) lay(kept); else cold.push([job, lay]);
  });
  // What was not made ahead is made now, all of it in one picture.
  if(cold.length) glowPicsMade(cold.map(c=> c[0])).then(recs=> recs.forEach((r, i)=> cold[i][1](r)), ()=>{});
}
/* A picture laid under its piece: the part of a sheet of pictures
   (glowPicsMade) that is this piece's light, where the light shone — an
   SVG viewport onto the sheet's image, which shows only its own part.
   It is an image rather than a canvas in a foreignObject: one of those
   in the drawing moved the lines beside it by a pixel while it stood
   there, and a canvas drawn by the graphics processor showed nothing. */
function glowPicLay(e, f, job, rec, where){
  const pic = document.createElementNS(NS, 'svg');
  pic.setAttribute('class', 'glow-pic');
  pic.setAttribute('aria-hidden', 'true');
  ['x', 'y', 'width', 'height'].forEach(k=> pic.setAttribute(k, job.box[k]));
  pic.setAttribute('viewBox', `${rec.ax} ${rec.ay} ${job.W} ${job.H}`);
  pic.setAttribute('preserveAspectRatio', 'none');
  const im = document.createElementNS(NS, 'image');
  im.setAttribute('href', rec.sheet.url);
  im.setAttribute('width', rec.sheet.W);
  im.setAttribute('height', rec.sheet.H);
  pic.appendChild(im);
  if(job.opacity < 1) pic.style.opacity = job.opacity;
  if(e.style.translate) pic.style.translate = e.style.translate;
  e.parentNode.insertBefore(pic, e);
  e.__glowPic = pic;
  e.classList.add('glow-pictured');
  glowPics.push({pic, e, sig: glowSig(e), f, where});
  if(glowTally) glowTally.most = Math.max(glowTally.most, glowPics.length);
}
/* A picture no longer kept: its sheet's file is let go with the last
   picture that is part of it. */
function glowPicForget(key){
  const rec = glowPicCache.get(key);
  if(!rec) return;
  glowPicCache.delete(key);
  if(--rec.sheet.kept <= 0) URL.revokeObjectURL(rec.sheet.url);
}
/* A picture kept by what it shows, the newest last. */
function glowPicKept(job){
  const rec = glowPicCache.get(job.key);
  if(!rec) return null;
  glowPicCache.delete(job.key);
  glowPicCache.set(job.key, rec);
  return rec;
}
/* Pictures made, as few sheets as hold them: each sheet is one SVG drawn
   once into one file, and every picture is its part of it. Drawn one to
   a picture, a group's took two seconds on a slowed processor, almost
   all of it waiting on the browser to open each SVG; the drawing itself
   was a few milliseconds a picture. A sheet's file is let go when no
   kept picture is part of it (glowPicForget). */
/* A sheet is at most 2048 square: a phone's graphics hold a bitmap that
   size whatever else they hold. A sheet the browser cannot open — the
   owner's phone said so of a whole chart's (19.12), and a bench's browser
   opened it — is made again as two, each half as many pictures, down to
   one picture alone: what one piece cannot show costs only its own
   light. */
const GLOW_SHEET = 2048, GLOW_GAP = 2;
/* Pictures being made, by what they show: a carry that starts while its
   pictures are still being made ahead waits for those rather than making
   them a second time beside them, which doubled the wait. */
const glowPicMaking = new Map();
function glowPicsMade(jobs){
  const waits = [], fresh = [];
  jobs.forEach((j, i)=>{
    if(glowPicMaking.has(j.key)) waits.push([i, glowPicMaking.get(j.key)]);
    else fresh.push(i);
  });
  const out = jobs.map(()=> null);
  const making = glowSheetsMade(jobs, fresh, out);
  fresh.forEach(i=>{
    const key = jobs[i].key;
    const done = making.then(()=> out[i]);
    glowPicMaking.set(key, done);
    done.then(()=>{ if(glowPicMaking.get(key) === done) glowPicMaking.delete(key); });
  });
  return Promise.all([making, ...waits.map(([i, w])=> w.then(rec=>{ out[i] = rec; }))]).then(()=> out);
}
/* The pictures of jobs[i] for each i of `which`, packed on as few sheets
   as hold them (tallest first, row by row), each written into out[i]. */
function glowSheetsMade(jobs, which, out){
  const sheets = [];
  let sheet = null, x = 0, y = 0, row = 0;
  [...which].sort((a, b)=> jobs[b].H - jobs[a].H).forEach(i=>{
    const j = jobs[i];
    // One taller or wider than a shared sheet has one of its own.
    if(j.W > GLOW_SHEET || j.H > GLOW_SHEET){ sheets.push({places: [{i, ax: 0, ay: 0}], W: j.W, H: j.H}); return; }
    if(sheet && x + j.W > GLOW_SHEET){ x = 0; y += row + GLOW_GAP; row = 0; }
    if(!sheet || y + j.H > GLOW_SHEET){ sheet = {places: [], W: 0, H: 0}; sheets.push(sheet); x = 0; y = 0; row = 0; }
    sheet.places.push({i, ax: x, ay: y});
    sheet.W = Math.max(sheet.W, x + j.W);
    sheet.H = Math.max(sheet.H, y + j.H);
    x += j.W + GLOW_GAP;
    row = Math.max(row, j.H);
  });
  return Promise.all(sheets.map(sh=>{
    // Each picture's names its own, so two pictures' filters do not meet.
    const body = sh.places.map(({i, ax, ay})=> jobs[i].svg.replace(/glow-pic-/g, `glow-pic-${i}-`)
      .replace(/^<svg /, `<svg x="${ax}" y="${ay}" `)).join('');
    const svg = `<svg xmlns="${NS}" xmlns:xlink="http://www.w3.org/1999/xlink" width="${sh.W}" height="${sh.H}">${body}</svg>`;
    return glowInlinePictures(svg).then(full=> glowSheetPaint(full, sh.W, sh.H)).then(made=>{
      if(!made) throw new Error('no file');
      const sheet = {url: made.url, img: made.img, W: sh.W, H: sh.H, kept: 0};
      sh.places.forEach(({i, ax, ay})=>{
        const rec = {sheet, ax, ay};
        out[i] = rec;
        glowPicForget(jobs[i].key);
        glowPicCache.set(jobs[i].key, rec);
        sheet.kept++;
      });
      while(glowPicCache.size > GLOW_PIC_MAX) glowPicForget(glowPicCache.keys().next().value);
    }).catch(e=>{
      if(glowTally){
        glowTally.fail = String(e && (e.message || e.name) || e).slice(0, 60);
        if(sh.places.length === 1) glowTally.bad++;
      }
      if(sh.places.length < 2) return;
      const half = sh.places.length >> 1, ids = sh.places.map(p=> p.i);
      return Promise.all([glowSheetsMade(jobs, ids.slice(0, half), out), glowSheetsMade(jobs, ids.slice(half), out)]);
    });
  }));
}
/* Made ahead. A picture takes a moment to draw — on a phone, a group's
   took the best part of a second, and the glow was out for as long — so
   whatever is picked on a touch screen has its pictures drawn while the
   page is idle, and a carry that starts on them lays them at once. What
   was made is kept on the piece with what it was made from, its own
   attributes, its filter and the scale; a piece drawn again since, or
   the view zoomed, makes it again at the carry. */
let glowPrepTimer = 0, glowPrepRun = 0;
function glowPrepareSoon(){
  if(!document.body.classList.contains('touch-input') || readOnlyView) return;
  clearTimeout(glowPrepTimer);
  const run = ++glowPrepRun;
  glowPrepTimer = setTimeout(()=> glowIdle(()=> glowPrepare(run)), 120);
}
/* The pictures are drawn at the scale the view shows them, so a zoom
   (a pinch, the wheel, a link) makes them again for what is picked; a
   pan, which changes no scale, asks nothing. */
let glowPrepScale = 0;
function glowViewScaled(){
  if(vs === glowPrepScale) return;
  glowPrepScale = vs;
  if(multiSelection.size || selectedId) glowPrepareSoon();
}
function glowIdle(fn){
  if(window.requestIdleCallback) window.requestIdleCallback(fn, {timeout: 1000});
  else setTimeout(()=> fn(null), 0);
}
function glowPrepare(run){
  if(run !== glowPrepRun || nodeDragState) return;
  const ids = multiSelection.size > 1 ? [...multiSelection] : selectedId ? [selectedId] : [];
  if(!ids.length) return;
  // What a carry of them would take in hand (beginNodeDrag).
  const members = withArrayMembers(ids).filter(id=> nodes.has(id)).map(dragPiece);
  let pieces;
  try{ pieces = glowPieces({members}); }catch(e){ return; }
  const dpr = window.devicePixelRatio || 1;
  // Read a few at a time, between what the page has to do; drawn together.
  const todo = [];
  const step = (deadline)=>{
    if(run !== glowPrepRun || nodeDragState) return;
    while(pieces.length && (!deadline || deadline.timeRemaining() > 2)){
      const [e, f] = pieces.shift();
      if(!e.isConnected || glowPrepared(e, f, dpr)) continue;
      const job = glowPicJob(e, f, dpr);
      if(!job) continue;
      const mark = glowPrepMark(e, f, dpr);
      const kept = glowPicKept(job);
      if(kept) e.__glowPrep = {mark, job, pic: kept};
      else todo.push([e, mark, job]);
      if(!deadline) break;
    }
    if(pieces.length){ glowIdle(step); return; }
    if(todo.length) glowPicsMade(todo.map(t=> t[2])).then(recs=> recs.forEach((rec, i)=>{
      if(rec) todo[i][0].__glowPrep = {mark: todo[i][1], job: todo[i][2], pic: rec};
    }), ()=>{});
  };
  glowIdle(step);
}
function glowPrepMark(e, f, dpr){
  const P = e.parentNode && e.parentNode.getScreenCTM && e.parentNode.getScreenCTM();
  return glowSig(e) + '|' + f + '|' + (P ? Math.hypot(P.a, P.b) * dpr : 0).toFixed(4);
}
function glowPrepared(e, f, dpr){
  const p = e.__glowPrep;
  return p && glowPicCache.get(p.job.key) === p.pic && p.mark === glowPrepMark(e, f, dpr) ? p : null;
}
/* What a piece's drawing is, so a piece drawn again shows: its own
   attributes, but for the class and the style, which a carry changes
   without changing its shape. */
function glowSig(e){
  let s = '';
  for(const a of e.attributes) if(a.name !== 'class' && a.name !== 'style') s += a.name + '=' + a.value + ';';
  return s;
}
function glowPicsCheck(){
  const lost = [];
  glowPics = glowPics.filter(g=>{
    if(g.e.isConnected && g.e.previousSibling === g.pic && glowSig(g.e) === g.sig) return true;
    glowPicGone(g);
    if(glowTally) glowTally.lost++;
    lost.push(g);
    return false;
  });
  lost.forEach(glowRelay);
}
/* An entry or a line drawn again as it was — an array's frame, or every
   line of a far view, redrawn when the carry begins — is another element
   with the same light: its piece is found where the old one stood in it
   and given a picture of its own,
   a few times a carry (GLOW_RELAYS): one drawn anew on every frame stays unlit, since drawing on
   every frame is what the pictures are there to spare. */
function glowWhere(e){
  const g = e.closest('.node[data-id]');
  const line = !g && e.closest('[data-from][data-to]');
  const top = g || line;
  if(!top || !top.parentNode) return null;
  const path = [];
  for(let at = e; at !== top; at = at.parentNode) path.unshift(glowKin(at.parentNode).indexOf(at));
  if(g) return {id: g.dataset.id, layer: g.parentNode, path, tag: e.tagName};
  /* A line is found again by its two ends, among the pieces of its
     layer drawn for the same two: a far view's carry draws every line
     afresh on its first frame. */
  const cls = glowClassOf(line);
  const sel = `:scope > ${line.tagName}[data-from="${cssEscape(line.dataset.from)}"][data-to="${cssEscape(line.dataset.to)}"]`;
  const nth = [...line.parentNode.querySelectorAll(sel)].filter(c=> glowClassOf(c) === cls).indexOf(line);
  return {line: sel, cls, nth, layer: line.parentNode, path, tag: e.tagName};
}
function glowKin(parent){ return [...parent.children].filter(c=> !c.classList.contains('glow-pic')); }
/* What a piece is drawn as, without what a pick, a fade or the far view
   lays on it and takes off again: a line drawn afresh is lit a moment
   after it is drawn. */
const GLOW_PASSING = new Set(['glow-pictured', 'lit', 'lod-keep', 'dim', 'picked', 'no-fade', 'selected', 'active']);
function glowClassOf(e){ return [...e.classList].filter(c=> !GLOW_PASSING.has(c)).join(' '); }
const GLOW_RELAYS = 3;
let glowRelays = new Map();
function glowRelay(g){
  const w = g.where;
  if(!w) return;
  const name = (w.line ? w.line + '#' + w.cls + '#' + w.nth : w.id) + '/' + w.path.join('.');
  const n = glowRelays.get(name) || 0;
  if(n >= GLOW_RELAYS) return;
  glowRelays.set(name, n + 1);
  let at = w.line ? [...w.layer.querySelectorAll(w.line)].filter(c=> glowClassOf(c) === w.cls)[w.nth]
    : w.layer.querySelector(`:scope > .node[data-id="${cssEscape(w.id)}"]`);
  for(const i of w.path) at = at && glowKin(at)[i];
  if(!at || at === g.e || at.tagName !== w.tag || at.__glowPic) return;
  const job = glowPicJob(at, g.f, window.devicePixelRatio || 1);
  if(!job) return;
  const run = glowPicRun, sig = glowSig(at);
  const lay = (rec)=>{
    if(!rec || run !== glowPicRun || !at.parentNode || at.__glowPic || glowSig(at) !== sig) return;
    glowPicLay(at, g.f, job, rec, w);
  };
  // A few times a carry: a piece drawn anew on every frame is not drawn a picture on every frame.
  const kept = glowPicKept(job);
  if(kept) lay(kept); else glowPicsMade([job]).then(r=> lay(r[0]), ()=>{});
}
function glowPicGone(g){
  g.pic.remove();
  g.e.classList.remove('glow-pictured');
  if(g.e.__glowPic === g.pic) g.e.__glowPic = null;
}
function dropGlowPictures(){
  glowPicRun++;
  glowRelays = new Map();
  glowPics.forEach(glowPicGone);
  glowPics = [];
}
/* One piece's picture, as a job: where it lies in its parent's space, the
   scale it is drawn at, and the SVG that draws its light. */
function glowPicJob(e, f, dpr){
  const parent = e.parentNode;
  if(!parent || !parent.getScreenCTM || !e.getScreenCTM) return null;
  /* Words are drawn in the picture as in the chart, but in the faces
     the phone has: an SVG drawn as an image loads none from the page, so
     a face the page fetched is stood in for by the next it names, which
     a blur all but hides. Nothing of another document, and no use of
     something outside the piece, can be drawn there. */
  if(e.closest('foreignObject') || e.querySelector('foreignObject, use')) return null;
  if(/^(text|foreignObject|use)$/i.test(e.tagName)) return null;
  const cs = getComputedStyle(e);
  /* A mask or a clip the piece names itself goes with it into the
     picture, and is applied there after the light as it is here; one a
     stylesheet gives it would not. */
  const own = (k, v)=> !v || v === 'none' || (e.getAttribute(k) && v.includes('#' + e.getAttribute(k).replace(/^url\(["']?#|["']?\)$/g, '')));
  if(cs.display === 'none' || !own('clip-path', cs.clipPath) || !own('mask', cs.mask)) return null;
  const P = parent.getScreenCTM(), E = e.getScreenCTM();
  if(!P || !E) return null;
  const M = P.inverse().multiply(E);
  let bb;
  try{ bb = e.getBBox(); }catch(err){ return null; }
  if(!(bb.width > 0 || bb.height > 0)) return null;
  const filter = glowFilterOf(f);
  if(!filter) return null;
  /* Room for the light: the stroke, and three times the widest blur, in
     the piece's own units, and the region #sel-halo gives itself. */
  const sw = Math.max(0, ...[e, ...e.querySelectorAll('*')].map(n=> parseFloat(getComputedStyle(n).strokeWidth) || 0));
  const pad = sw + filter.reach * 3 + 2;
  const fx = filter.region ? Math.max(bb.width, bb.height) * 0.3 : 0;
  const x0 = bb.x - pad - fx, y0 = bb.y - pad - fx, x1 = bb.x + bb.width + pad + fx, y1 = bb.y + bb.height + pad + fx;
  const corners = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y])=> [M.a * x + M.c * y + M.e, M.b * x + M.d * y + M.f]);
  const bx = Math.min(...corners.map(c=> c[0])), by = Math.min(...corners.map(c=> c[1]));
  const bw = Math.max(...corners.map(c=> c[0])) - bx, bh = Math.max(...corners.map(c=> c[1])) - by;
  const k = Math.hypot(P.a, P.b) * dpr;
  const W = Math.ceil(bw * k), H = Math.ceil(bh * k);
  if(!(W > 0 && H > 0) || W * H > 4096 * 4096) return null;
  const copy = glowCopy(e);
  copy.removeAttribute('transform');
  copy.style.transform = 'none';
  copy.style.filter = 'url(#glow-pic-f)';
  const defs = glowDefsOf(copy, filter.def);
  const box = {x: +bx.toFixed(3), y: +by.toFixed(3), width: +bw.toFixed(3), height: +bh.toFixed(3)};
  /* Drawn from the corner of its own box, and with the names of what it
     brings along numbered afresh: the same light somewhere else, or drawn
     again under new names, is the same picture. */
  let svg = `<svg xmlns="${NS}" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" ` +
    `viewBox="0 0 ${box.width} ${box.height}" preserveAspectRatio="none"><defs>${defs}</defs>` +
    `<g transform="translate(${-box.x},${-box.y}) matrix(${[M.a, M.b, M.c, M.d, M.e, M.f].map(v=> +v.toFixed(6)).join(' ')})">` +
    new XMLSerializer().serializeToString(copy) + '</g></svg>';
  [...new Set([...defs.matchAll(/\sid="([^"]+)"/g)].map(m=> m[1]))].filter(id=> id !== 'glow-pic-f').forEach((id, i)=>{
    svg = svg.split(`id="${id}"`).join(`id="glow-pic-${i}"`).split(`#${id}`).join(`#glow-pic-${i}`);
  });
  // A character no XML may hold, wherever else it comes from, is let go (see glowCopy).
  svg = svg.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const opacity = parseFloat(cs.opacity);
  return {key: svg, svg, W, H, box, opacity: isFinite(opacity) ? opacity : 1};
}
/* The piece, and everything in it, with what shapes its light written on
   it: the page's stylesheet does not reach a picture. */
function glowCopy(e){
  const copy = e.cloneNode(true);
  const from = [e, ...e.querySelectorAll('*')], to = [copy, ...copy.querySelectorAll('*')];
  /* What the piece names within itself — a note's words laid along a
     path of its own — keeps a name, a new one, which the picture's are
     numbered with (glowPicsMade); every other name goes. */
  const hrefOf = c=> c.getAttribute('href') || c.getAttributeNS('http://www.w3.org/1999/xlink', 'href');
  const inner = new Map();
  to.forEach(c=>{
    const h = hrefOf(c);
    if(h && h[0] === '#' && copy.querySelector(`[id="${cssEscape(h.slice(1))}"]`) && !inner.has(h.slice(1)))
      inner.set(h.slice(1), 'glow-pic-t' + inner.size);
  });
  to.forEach(c=>{
    const h = hrefOf(c);
    if(h && inner.has(h.slice(1))){
      c.removeAttributeNS('http://www.w3.org/1999/xlink', 'href');
      c.setAttribute('href', '#' + inner.get(h.slice(1)));
    }
  });
  to.forEach((c, i)=>{
    const cs = getComputedStyle(from[i]);
    c.removeAttribute('class');
    if(inner.has(c.getAttribute('id'))) c.setAttribute('id', inner.get(c.getAttribute('id')));
    else c.removeAttribute('id');
    c.removeAttribute('filter');
    /* What the page keeps on a piece for itself draws nothing, and a
       joint's pair is two ids joined by a NUL, which no XML may hold: one
       such bead made the whole chart's sheet an SVG no browser opens, and
       the owner's phone carried with no glow at all (19.12). */
    [...c.attributes].forEach(a=>{ if(/^data-/.test(a.name)) c.removeAttribute(a.name); });
    // A paint by a pattern or a gradient is named and brought along (glowDefsOf).
    let s = 'filter:none;';
    GLOW_PIC_STYLE.forEach(p=>{
      let v = cs.getPropertyValue(p);
      if(!v) return;
      if(/^marker-/.test(p) && v !== 'none') return;
      s += `${p}:${v.replace(/"/g, "'")};`;
    });
    c.setAttribute('style', s);
  });
  return copy;
}
/* The filter of a picture, from the piece's own: #sel-halo copied as it
   is, or a row of drop-shadows as the shadows alone — each one cast by
   what the ones before it have made, as the stylesheet casts them, then
   laid together with the last one lowest. */
function glowFilterOf(f){
  const url = /^url\(["']?#([^"')]+)["']?\)$/.exec(f.trim());
  if(url){
    const src = document.getElementById(url[1]);
    if(!src || src.tagName.toLowerCase() !== 'filter') return null;
    const def = src.cloneNode(true);
    def.setAttribute('id', 'glow-pic-f');
    const blurs = [...def.querySelectorAll('feGaussianBlur')].map(b=> parseFloat(b.getAttribute('stdDeviation')) || 0);
    return {def: new XMLSerializer().serializeToString(def), reach: blurs.reduce((a, b)=> a + b, 0), region: true};
  }
  const shadows = [...f.matchAll(/drop-shadow\(((?:[^()]|\([^()]*\))*)\)/g)].map(m=>{
    const s = m[1];
    const colour = (/(rgba?\([^()]*\)|#[0-9a-f]{3,8}|[a-z]+)/i.exec(s) || [])[1] || 'black';
    const lengths = (s.replace(colour, '').match(/-?[\d.]+px/g) || []).map(v=> parseFloat(v));
    return {colour, dx: lengths[0] || 0, dy: lengths[1] || 0, sd: (lengths[2] || 0) / GLOW_BLUR_PER_SD};
  });
  if(!shadows.length) return null;
  let fe = '', last = 'SourceGraphic', reach = 0;
  shadows.forEach((s, i)=>{
    reach += s.sd + Math.hypot(s.dx, s.dy);
    fe += `<feGaussianBlur in="${last}" stdDeviation="${s.sd}" result="b${i}"/>` +
      `<feOffset in="b${i}" dx="${s.dx}" dy="${s.dy}" result="o${i}"/>` +
      `<feFlood flood-color="${s.colour}"/><feComposite in2="o${i}" operator="in" result="s${i}"/>` +
      `<feMerge result="r${i}"><feMergeNode in="s${i}"/><feMergeNode in="${last}"/></feMerge>`;
    last = `r${i}`;
  });
  fe += '<feMerge>' + shadows.map((s, i)=> `<feMergeNode in="s${shadows.length - 1 - i}"/>`).join('') + '</feMerge>';
  return {def: `<filter id="glow-pic-f" filterUnits="userSpaceOnUse" x="-100000" y="-100000" width="200000" height="200000" ` +
    `color-interpolation-filters="sRGB">${fe}</filter>`, reach, region: false};
}
/* What the copy names by its id — a mask, a gradient — brought along. */
function glowDefsOf(copy, filterDef){
  let defs = filterDef;
  const have = new Set(), want = [copy];
  while(want.length){
    const n = want.pop();
    [n, ...n.querySelectorAll('*')].forEach(c=>{
      [...c.attributes].forEach(a=>{
        for(const m of a.value.matchAll(/url\(["']?#([^"')]+)["']?\)|^#(.+)$/g)){
          const id = m[1] || m[2];
          if(!id || have.has(id) || id === 'glow-pic-f') continue;
          have.add(id);
          const src = document.getElementById(id);
          if(!src) continue;
          const d = src.cloneNode(true);
          defs += new XMLSerializer().serializeToString(d);
          want.push(d);
        }
      });
    });
  }
  return defs;
}
/* A sheet's SVG drawn into a canvas, pixel for pixel, and written out as
   a file an image can name — decoded before it is handed on, so the
   first frame it is laid in shows it. WebP without loss: as a PNG, a
   whole chart's sheet took a second and a half to write on a slowed
   processor, and the glow was out for as long; as WebP, a few tenths. A
   browser that writes no WebP gives a PNG. */
function glowSheetPaint(svg, W, H){
  const svgUrl = URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml'}));
  const img = new Image();
  img.src = svgUrl;
  /* decode() may refuse an SVG that the same image, loaded, draws: so a
     refusal waits for the load, and only a drawing that fails fails. */
  const loaded = img.decode().catch(()=> img.complete ? null : new Promise((res, rej)=>{
    img.onload = res; img.onerror = ()=> rej(new Error('svg: not loaded'));
  }));
  return loaded.then(()=>{
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    try{ cv.getContext('2d').drawImage(img, 0, 0, W, H); }
    catch(e){ throw new Error('svg: ' + (e.message || e.name)); }
    return glowSheetFile(cv, 'image/webp').catch(()=> glowSheetFile(cv, 'image/png'));
  }).finally(()=> URL.revokeObjectURL(svgUrl));
}
/* The canvas written as a file of that type, and opened again: a file
   the browser cannot open is no picture. */
function glowSheetFile(cv, type){
  return new Promise(res=> cv.toBlob(res, type, 1)).then(blob=>{
    if(!blob) throw new Error('file: none written');
    const url = URL.createObjectURL(blob);
    const shown = new Image();
    shown.src = url;
    return shown.decode().then(()=> ({url, img: shown}), e=>{
      URL.revokeObjectURL(url);
      throw new Error(`file (${blob.type}): ` + (e.message || e.name));
    });
  });
}
/* A picture inside a picture is not fetched: an SVG drawn as an image
   loads nothing from outside itself. So a picture's own glow carries its
   file inside, as data, read once a file (glowDataOf). One that cannot
   be read — from another site that does not allow it — makes no glow. */
const glowDataOf = new Map();
function glowInlinePictures(svg){
  const hrefs = [...new Set([...svg.matchAll(/<image\b[^>]*?\s(?:[a-z0-9]+:)?href="([^"]+)"/g)].map(m=> m[1]))]
    .filter(h=> !/^data:/.test(h));
  if(!hrefs.length) return Promise.resolve(svg);
  return Promise.all(hrefs.map(h=>{
    const raw = h.replace(/&amp;/g, '&');
    // Named by what it is, should the server not say so: a data address
    // whose type is not a picture's draws nothing.
    const ext = (/\.([a-z0-9]+)(?:[?#]|$)/i.exec(raw) || [])[1];
    const type = {png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif'}[(ext || '').toLowerCase()];
    if(!glowDataOf.has(raw)) glowDataOf.set(raw, fetch(raw).then(r=> r.ok ? r.blob() : Promise.reject())
      .then(b=> /^image\//.test(b.type) || !type ? b : new Blob([b], {type}))
      .then(b=> new Promise((res, rej)=>{ const fr = new FileReader(); fr.onload = ()=> res(fr.result); fr.onerror = rej; fr.readAsDataURL(b); })));
    return glowDataOf.get(raw).then(d=> [h, d]);
  })).then(pairs=>{
    pairs.forEach(([h, d])=>{ svg = svg.split(`"${h}"`).join(`"${d}"`); });
    return svg;
  });
}
