const DASH_PATTERNS = { solid: null, dashed: '7 5', dotted: '1.5 4', dashdot: '9 4 1.5 4', double: null };

/* A double connector: one line with a gutter, like `text-decoration-style:
   double`. SVG has no double stroke, so it is the line at extra width and a
   narrower stroke of the field's colour over it. */
function isDoubleDash(style){ return !!style && style.dash === 'double'; }
/* A line is solid, in the shade its colour shows on paper (solidInk), so
   crossings show no darker patches. */
function edgePath(attrs, style, layer){
  const target = layer || edgeLayer;
  if(attrs.stroke) attrs = Object.assign({}, attrs, {stroke: solidInk(attrs.stroke)});
  /* A connector's own weight, as a multiple of the stock one: widths are
     multiplied by --ew. */
  if(style && style.weight && style.weight !== 1)
    attrs = Object.assign({}, attrs, {style: ((attrs.style || '') + `--ew:${style.weight};`)});
  if(!isDoubleDash(style)) return el('path', attrs, target);
  const cls = attrs.class || 'edge';
  const outer = el('path', Object.assign({}, attrs, {class: cls + ' dbl-outer'}), target);
  const inner = Object.assign({}, attrs, {class: cls + ' dbl-inner'});
  delete inner.stroke;
  delete inner['stroke-dasharray'];
  delete inner['stroke-dashoffset'];
  el('path', inner, target);
  return outer;
}

/* A curve's heads point along the curve's last head-length chord, not the
   route, so head and line meet without a notch. */
function curveHeads(pts, headIn, headOut){
  const c = curveThrough(pts, CURVE_STEP, {start: !!headIn, end: headOut !== false});
  if(c.length < 2) return null;
  const cut = cutAlong(c, ARROW_TRIM, ARROW_TRIM);
  const deg = (a, b)=> Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
  return {out: deg(cut[cut.length - 1], c[c.length - 1]), in: deg(cut[0], c[0])};
}
/* A headless end runs on to its port under the border, which is solid and
   covers it, so no seam shows. */
function edgeHit(d, from, to){
  const hit = el('path', {class:'edge-hit', d, 'data-from':from, 'data-to':to}, edgeLayer);
  hit.addEventListener('click', ev=>{
    ev.stopPropagation();
    /* A connector dimmed behind a selection does not open on a click: the click
       lets go of the selection, as on empty canvas. */
    if(edgeIsStepBack(from, to)){
      closeFreeMenu();
      closeBioCard();
      deselect();
      return;
    }
    /* Shift or Ctrl adds it to the picked connectors (edgeSelection). Let go
       of, the panel moves to another picked one or closes. */
    if((ev.shiftKey || ev.ctrlKey || ev.metaKey) && !readOnlyView &&
       (edgeSelection.size || edgePopover.classList.contains('open'))){
      edgeSelectionToggle(from, to);
      const k = calloutEdgeKey(from, to);
      if(edgeSelection.has(k)) openEdgeStylePopover(from, to, ev);
      else if(edgeSelection.size){
        const next = [...edgeSelection.values()].pop();
        if(edgeSelection.size === 1) edgeSelection.clear();
        openEdgeStylePopover(next.from, next.to, ev);
      } else closeEdgePopover();
      paintEdgePick();
      return;
    }
    edgeSelection.clear();
    openEdgeStylePopover(from, to, ev);
  });
  hit.addEventListener('dblclick', ev=>{
    ev.stopPropagation();
    ev.preventDefault();
    if(edgeIsStepBack(from, to)) return;
    startEdgeNote(from, to, ev);
  });
  return hit;
}
function edgeIsStepBack(from, to){
  if(!selectedId && !multiSelection.size) return false;
  const sel = `[data-from="${CSS.escape(from)}"][data-to="${CSS.escape(to)}"]`;
  const parts = qEdges(`.edge${sel}`);
  if(!parts.length) return false;
  return parts.every(p=> p.classList.contains('dim'));
}

/* A redrawn connector is born at full strength and dimmed a moment later;
   without the transition suppressed, every dimmed line flared on each redraw. */
let edgeFadeFrame = 0;
function silenceEdgeFade(){
  edgeLayer.classList.add('no-fade');
  arrowLayer.classList.add('no-fade');
  if(edgeFadeFrame) cancelAnimationFrame(edgeFadeFrame);
  edgeFadeFrame = requestAnimationFrame(()=>{
    edgeFadeFrame = requestAnimationFrame(()=>{
      edgeFadeFrame = 0;
      edgeLayer.classList.remove('no-fade');
      arrowLayer.classList.remove('no-fade');
    });
  });
}
/* While an entry is carried, unrelated connectors keep their routes: routing is
   order-sensitive and would otherwise make them flicker between near-equal
   routes. */
let dragRouteHold = null;   // {memo: Map, moving: Set} while a drag draws
function heldRouteSig(rec, style){
  return [rec.p1.x, rec.p1.y, rec.p2.x, rec.p2.y, rec.lane || 0]
           .map(v=> (+v).toFixed(2)).join(',') + '|' + JSON.stringify(style);
}
/* The routes the last pass that held nothing drew, as heldRoute keeps
   them: a carry or a typing that grows a box starts from these. */
let passRoutes = new Map();
function seedCarryRoutes(){ return new Map(passRoutes); }
function heldRoute(e, a, b, style, rec){
  const hold = dragRouteHold;
  if(!hold || !rec || !rec.p1 || !rec.p2) return null;
  const inFrom = hold.moving.has(e.from), inTo = hold.moving.has(e.to);
  if(inFrom && inTo) return carriedRoute(e, a, b, style, rec, hold);
  if(inFrom || inTo) return null;
  const key = edgePairKey(e.from, e.to);
  const sig = heldRouteSig(rec, style);
  const kept = hold.memo.get(key);
  /* Where the carried entries stood when the route was made: a route that
     went round one of them is made again once it has moved away. */
  const now = carriedBoxes(hold);
  const freed = kept && staleDetour(kept.pts, kept.near || hold.origin, now);
  if(kept && kept.sig === sig && !freed && !kept.pts.some((q, i)=>{
       const r = kept.pts[i+1];
       return r && [...hold.moving].some(id=>{
         const m = nodes.get(id);
         return m && segHitsBox(q.x, q.y, r.x, r.y, m.x, m.y, m.x + m.w, m.y + m.h);
       });
     })){
    if(kept.registered) registerRoutedSegments(kept.pts);
    return kept.result;
  }
  const before = routedSegments.length;
  const result = routeEdge(a, b, style, rec);
  hold.memo.set(key, {sig, result, pts: result.pts, registered: routedSegments.length > before, near: now});
  return result;
}
function carriedBoxes(hold){
  if(!hold.boxes) hold.boxes = [...hold.moving].map(id=> nodes.get(id)).filter(Boolean)
    .map(m=> ({id: m.id, x: m.x, y: m.y, w: m.w, h: m.h}));
  return hold.boxes;
}
/* Whether a route hugs a box that has since moved a cell or more: it went round it. */
function staleDetour(pts, then, now){
  if(!then || !pts) return false;
  const pad = 2 * GRID;
  return then.some(b=>{
    const c = now.find(q=> q.id === b.id);
    if(!c || Math.hypot(c.x - b.x, c.y - b.y) < GRID) return false;
    return pts.some((q, i)=>{ const r = pts[i+1];
      return r && segHitsBox(q.x, q.y, r.x, r.y, b.x - pad, b.y - pad, b.x + b.w + pad, b.y + b.h + pad); });
  });
}
/* …and is not drawn at all while it would come out the same: drawing every
   connector each frame of a carry was most of a phone's frame. */
var carriedDefs = null;     // the last pass's defs, by id, while a carry draws
var carryShifts = new Map(); // a connector's key -> the step its kept drawing is moved by, this pass
var carryPlateNow = null;    // a carry of everything, moving the layers rather than drawing (carryPlate)
/* A merge is kept likewise (heldRoute): while none of its entries is carried
   and nothing changed, it is drawn as it was. */
var carriedRoutes = null;   // the routes a merge being drawn in a carry asks for
/* A connector drawn as it was keeps its drawing, as entries do (drawOrKeep): it
   is still routed, but the browser restyles only what changed. */
var drawnEdges = new Map();        // key -> {sig, pieces, attrs}
const EDGE_LAYERS = ()=> [edgeLayer, arrowLayer, leaderHitLayer];
function edgeDrawingSig(pieces){
  const layers = EDGE_LAYERS();
  return pieces.map(p=> layers.indexOf(p.parentNode) + ':' + p.outerHTML).join('\u0002');
}
/* A MutationObserver says whether a drawing was touched since it was drawn;
   rereading markup cost as much as keeping saves. A class or style on the outer
   element is put back before comparing. */
const touchedEdgeDrawings = new Set();
function noteEdgeMutations(records){
  const layers = EDGE_LAYERS();
  records.forEach(r=>{
    let t = r.target;
    if(layers.includes(t)) return;
    while(t && t.parentNode && !layers.includes(t.parentNode)) t = t.parentNode;
    if(!t || !t.parentNode) return;
    if(r.type === 'attributes' && t === r.target && (r.attributeName === 'class' || r.attributeName === 'style')) return;
    touchedEdgeDrawings.add(t);
  });
}
const edgeMutations = new MutationObserver(noteEdgeMutations);
let edgeDrawingsWatched = false;
/* Not while a pass draws: what it appends is new, and what it does to
   the drawings it keeps is put back before they are compared. */
function watchEdgeDrawings(on){
  edgeDrawingsWatched = on;
  if(!on){ noteEdgeMutations(edgeMutations.takeRecords()); edgeMutations.disconnect(); return; }
  EDGE_LAYERS().forEach(L=> edgeMutations.observe(L, {subtree: true, childList: true, attributes: true, characterData: true}));
}
watchEdgeDrawings(true);
function beginEdgeDrawings(){
  /* A mark after what the last pass drew, which nothing this pass can
     take away from under it. */
  /* A pass that never finished left its layers unwatched since: nothing
     it or the one before drew can be vouched for. */
  if(!edgeDrawingsWatched) drawnEdges = new Map();
  watchEdgeDrawings(false);
  return {kept: drawnEdges, owners: [], seen: new Map(),
          start: EDGE_LAYERS().map(L=> L.appendChild(document.createComment('pass')))};
}
function edgeDrawing(pass, key, draw){
  const layers = EDGE_LAYERS();
  const marks = layers.map(L=> L.lastChild);
  draw();
  const pieces = [];
  layers.forEach((L, i)=>{
    for(let e = marks[i] ? marks[i].nextSibling : L.firstChild; e; e = e.nextSibling) pieces.push(e);
  });
  if(!pieces.length) return;
  // Two connectors between the same two entries are told apart by order.
  const n = pass.seen.get(key) || 0;
  pass.seen.set(key, n + 1);
  const owner = {key: n ? key + '\u0001' + n : key, pieces};
  pass.owners.push(owner);
  return owner;
}
function keepEdgeDrawings(pass){
  const layers = EDGE_LAYERS();
  const swap = new Map();          // new element -> the old one kept for it
  // Drawings kept undrawn, by the element of their layer they follow.
  const after = layers.map(()=> new Map());
  drawnEdges = new Map();
  pass.owners.forEach(o=>{
    /* Not drawn at all this pass (keepCarriedDrawing): its pieces stand
       where they stood, and a mark for each holds its place in the order. */
    if(o.carried){
      const old = o.carried;
      old.pieces.forEach((p, i)=>{
        const m = after[layers.indexOf(p.parentNode)], at = o.at[layers.indexOf(p.parentNode)];
        if(!m.has(at)) m.set(at, []);
        m.get(at).push(p);
        ['class', 'style'].forEach((a, k)=>{
          const v = old.attrs[i][k];
          if(v === null){ if(p.hasAttribute(a)) p.removeAttribute(a); }
          else if(p.getAttribute(a) !== v) p.setAttribute(a, v);
        });
      });
      if(old.carry) old.carry.keptUndrawn = true;
      drawnEdges.set(o.key, old);
      return;
    }
    const old = pass.kept.get(o.key);
    const intact = old && old.pieces.length === o.pieces.length &&
      old.pieces.every(p=> p.isConnected && !touchedEdgeDrawings.has(p));
    if(intact) old.pieces.forEach((p, i)=> ['class', 'style'].forEach((a, k)=>{
      const v = old.attrs[i][k];
      if(v === null){ if(p.hasAttribute(a)) p.removeAttribute(a); }
      else if(p.getAttribute(a) !== v) p.setAttribute(a, v);
    }));
    const sig = edgeDrawingSig(o.pieces);
    if(intact && old.sig === sig){
      o.pieces.forEach((p, i)=> swap.set(p, old.pieces[i]));
      old.carry = o.carry || null;
      drawnEdges.set(o.key, old);
      return;
    }
    drawnEdges.set(o.key, {sig, pieces: o.pieces, carry: o.carry || null,
      attrs: o.pieces.map(p=> [p.getAttribute('class'), p.getAttribute('style')])});
  });
  /* What a carry keeps of each drawing, pointed at the pieces that stay. */
  const live = p=> (p && swap.get(p)) || p;
  drawnEdges.forEach(rec=>{
    const c = rec.carry;
    if(!c) return;
    c.line = live(c.line); c.inner = live(c.inner);
    if(c.hop){ c.hop.el = live(c.hop.el); c.hop.inner = live(c.hop.inner); }
    /* The hops cut into a line kept undrawn are this pass's: the markup
       it is compared by next time is what it is now. */
    const d = c.line ? c.line.getAttribute('d') : null;
    if(c.keptUndrawn && d !== c.sigD){ rec.sig = edgeDrawingSig(rec.pieces); c.refs = null; }
    c.keptUndrawn = false;
    c.sigD = d;
  });
  /* The hops hold the lines they were cut into, to take a hop out again
     when what it crosses is hidden (hopsFollowVisibility). */
  hoppedLines.forEach(rec=>{
    if(swap.has(rec.line.el)) rec.line.el = swap.get(rec.line.el);
    if(rec.line.inner && swap.has(rec.line.inner)) rec.line.inner = swap.get(rec.line.inner);
  });
  /* Each layer becomes what this pass drew, in order, a kept drawing standing
     in for its new one. Unkept old drawings go. */
  layers.forEach((L, i)=>{
    const want = [];
    const follow = e=>{ const list = after[i].get(e); if(list) list.forEach(p=> want.push(p)); };
    follow(pass.start[i]);
    for(let e = pass.start[i].nextSibling; e; e = e.nextSibling){ want.push(swap.get(e) || e); follow(e); }
    const keep = new Set(want);
    for(let e = L.firstChild; e;){ const next = e.nextSibling; if(!keep.has(e)) L.removeChild(e); e = next; }
    let cur = L.firstChild;
    want.forEach(p=>{ if(p === cur) cur = cur.nextSibling; else L.insertBefore(p, cur); });
  });
  hopsOverTheirLines();
  // What this pass did to its own drawings is what they are now.
  touchedEdgeDrawings.clear();
  watchEdgeDrawings(true);
}
function redrawEdges(){
  // Drawn where the entries stand, so not inside layers a carry has moved.
  if(carryPlateNow) dropCarryPlate();
  /* The connectors this pass draws without the bends they were given;
     read by the bend handles and by dropIgnoredBends. */
  redrawEdges.ignored = new Set();
  silenceEdgeFade();
  /* What the last pass drew stays where it is until this one has drawn
     the same connectors again and compared (see keepEdgeDrawings). */
  const pass = beginEdgeDrawings();
  // Gradients and markers are made fresh each call, so their group is cleared
  // first, or every live preview would leak defs.
  /* …and a connector's gradients are named by the connector (edgeGradFor), so a
     kept drawing still finds its gradient. */
  carriedDefs = dragRouteHold ? new Map() : null;
  carryShifts = new Map();
  if(!dragRouteHold) passRoutes = new Map();
  for(let c = edgeDefs.firstChild; c;){
    const next = c.nextSibling;
    /* The sheet clipping faded lines under heads is rewritten only when it
       changes (clipLinesUnderHeads): replacing a stylesheet restyles the page. */
    if(c !== headClipSheet){
      if(carriedDefs && c.id) carriedDefs.set(c.id, c);
      edgeDefs.removeChild(c);
    }
    c = next;
  }
  edgeGradSeq = 0;
  // The clips live in edgeDefs, so the cache goes with them.
  outsideClips.clear();
  ringCapClips.clear();

  // Routing avoids what is already drawn (scorePath), so the record starts
  // empty each redraw.
  resetRoutedSegments();
  // Entries have just been laid out or moved; the obstacle set is stale.
  invalidateObstacles();
  beginRoutePass();
  let ports = resolvePorts(structEdges);
  const hopLines = [];

  /* Amalgamation: lineages arriving at the same edge of an amalgam stop short
     and line up into one bar, a stretch of each parent's colour end to end,
     with a single arrow from the bar to the entry. */
  const amalgamGroups = new Map();   // "to|side|ring" -> [edge, ...]
  const merged = new Set();
  amalgamMemberKeys.clear();
  structEdges.forEach(e=>{
    const b = nodes.get(e.to);
    if(!b || !isMergeNode(b) || !mergeMembersOf(b).includes(e.from)) return;
    const rec = ports.get(e);
    if(!rec || !rec.p2) return;
    /* Grouped by entry and border ring, not by arrival side, so dragging an
       amalgam sideways does not split its bar. */
    const key = e.to + '|' + (rec.toRing||0);
    if(!amalgamGroups.has(key)) amalgamGroups.set(key, []);
    amalgamGroups.get(key).push(e);
  });
  amalgamGroups.forEach(list=>{
    if(list.length <= 1) return;
    list.forEach(e=>{ merged.add(e); amalgamMemberKeys.add(edgePairKey(e.from, e.to)); });
  });

  /* Ports again, now the merges are known: which side a lineage leaves by
     depends on where the bar hangs. */
  const sideOverrides = new Map();
  amalgamGroups.forEach(list=>{
    if(list.length <= 1) return;
    const geo = amalgamGeometry(list, ports);
    if(!geo) return;
    list.forEach(e=>{
      const a = nodes.get(e.from);
      if(!a) return;
      sideOverrides.set(e, {fromSide: amalgamFromSide(a, geo, edgeStyleFor(e.from, e.to)),
                            toSide: geo.side});
    });
  });
  if(sideOverrides.size) ports = resolvePorts(structEdges, sideOverrides);

  /* While an entry is carried, a connector that would be drawn exactly
     as it was last frame is not drawn at all (keepCarriedDrawing). */
  const carrying = !!dragRouteHold;
  const prevDefs = carrying ? carriedDefs : null;
  /* A line whose corners were set by hand cannot step aside, so it is routed
     first: every line routed after it knows where it runs and counts what it
     would cross. Drawn in its own turn, as before. */
  const firstRouted = new Map();
  if(!carrying) structEdges.forEach(e=>{
    if(merged.has(e) || !ports.get(e)) return;
    const style = edgeStyleFor(e.from, e.to);
    if(!Array.isArray(style.bends) || !style.bends.length) return;
    const a = nodes.get(e.from), b = nodes.get(e.to);
    if(!a || !b) return;
    const before = routedSegments.length;
    firstRouted.set(e, {routed: routeEdge(a, b, style, ports.get(e)), registered: routedSegments.length > before});
  });
  /* A line set behind is drawn first and one set in front last, so each
     lies under or over what it crosses. */
  const planeRank = (e)=>{ const p = edgeStyleFor(e.from, e.to).plane; return p === 'front' ? 1 : p === 'back' ? -1 : 0; };
  const drawOrder = structEdges.some(e=> planeRank(e))
    ? structEdges.map((e, i)=> ({e, i, r: planeRank(e)})).sort((p, q)=> p.r - q.r || p.i - q.i).map(p=> p.e)
    : structEdges;
  drawOrder.forEach(e=>{
    const key = 'e\u0001' + e.from + '\u0001' + e.to;
    const a0 = !merged.has(e) && nodes.get(e.from), b0 = a0 && nodes.get(e.to);
    const held = b0 ? heldRoute(e, a0, b0, edgeStyleFor(e.from, e.to), ports.get(e)) : null;
    if(carrying && held && keepCarriedDrawing(pass, key, e, held, ports.get(e), hopLines, prevDefs)) return;
    // …or, drawn again, may wait for a later frame (carryMayWait).
    if(carrying && !merged.has(e) && carryMayWait(pass, key, null, hopLines, prevDefs)) return;
    const began = carrying ? performance.now() : 0;
    let stash = null;
    const wrote = carrying ? carryLogStart() : null;
    let owner;
    const nth = pass.seen.get(key) || 0;
    edgeGradFor = defId('edgegrad-', nth ? key + '\u0001' + nth : key); edgeGradOf = 0;
    try{ owner = edgeDrawing(pass, key, ()=>{
    if(merged.has(e)) return;
    const a = nodes.get(e.from), b = nodes.get(e.to);
    if(!a||!b) return;
    const style = edgeStyleFor(e.from, e.to);
    stash = carryStash(ports.get(e), style);
    const before = routedSegments.length;
    const early = firstRouted.get(e);
    const routed = held || (early && early.routed) || routeEdge(a,b,style,ports.get(e));
    /* Kept for the next carry (seedCarryRoutes), so its first frame reuses
       drawings instead of routing everything. */
    if(stash) stash.result = routed;
    if(!carrying && ports.get(e)) notePassRoute(e, ports.get(e), style, routed, early ? early.registered : routedSegments.length > before);
    const { d, angleDeg, pts, ignored } = routed;
    if(ignored) redrawEdges.ignored.add(calloutEdgeKey(e.from, e.to));
    const dash = DASH_PATTERNS[style.dash];
    /* An uncoloured connector out of a merge runs in the merge's colours. */
    const inks = style.gradient || style.colorFixed ? null : edgeInks(e.from, e.to, style);
    const grad = style.gradient || (inks && inks.length > 1 ? inks : null);
    /* A connector with no colour of its own takes the border ring it leaves
       from, as an amalgam's members do. */
    const edgeColor = style.colorFixed ? style.color
      : (portRingColor(a, style.fromRing) || style.color || e.color);
    // One gradient serves the line and both heads, so the colour runs
    // through the whole connector without a seam at the tips.
    const paint = grad ? makeEdgeGradient(grad, pts) : edgeColor;
    // Arrowheads point in the connector's overall (skeleton-path)
    // direction, never the local tangent of its rendered (possibly wavy)
    // curve.
    const headOut = style.arrow !== false, headIn = !!style.arrowIn;
    /* The line stops where its heads begin (trimForHeads). A wavy line is told
       where its heads are, so its ripple stays put (wavyPath). */
    const rec = ports.get(e) || {};
    const teeIn = headIn && style.teeIn, teeOut = headOut && style.teeOut;
    /* A headless end runs on under the solid border to its port. */
    const cutIn = !headIn ? 0 : endCutFor(teeIn, style.openIn, rec.p1, e.from);
    const cutOut = !headOut ? 0 : endCutFor(teeOut, style.openOut, rec.p2, e.to);
    const drawPts = style.sinusoid ? pts
      : trimForHeads(pts, headIn, headOut, rec.p1, rec.p2, cutIn, cutOut);
    const drawD = style.sinusoid ? wavyPath(pts, cutIn, cutOut, false, edgeCornerR(style))
      : drawPts === pts ? d
      /* A curve is cut where its heads begin by measuring along the CURVE,
         not by shortening the route under it — see curveHeads. */
      : style.routing === 'curve' ? polylinePath(cutAlong(curveThrough(pts, CURVE_STEP, {start: cutIn > 0, end: cutOut > 0}), cutIn, cutOut))
      : style.routing === 'straight'
        ? `M${drawPts[0].x},${drawPts[0].y} L${drawPts[drawPts.length-1].x},${drawPts[drawPts.length-1].y}`
        : roundedPath(drawPts, edgeCornerR(style));
    const bent = style.routing === 'curve' ? curveHeads(pts, headIn, headOut) : null;
    const attrs = {class:'edge struct', d: drawD, stroke: paint, 'data-from':e.from,'data-to':e.to};
    if(dash){
      attrs['stroke-dasharray'] = dash;
      /* The dash pattern is offset by what the head took, so turning a head on
         never shifts the rhythm. */
      if(cutIn) attrs['stroke-dashoffset'] = cutIn.toFixed(2);
    }
    const drawnLine = edgePath(attrs, style, edgeLayer);
    /* Leg by leg, each starting and ending on a whole dash (fittedDash). Not on
       curves or ripples. */
    if(dash && !style.sinusoid && style.routing !== 'curve') fitDashOn(drawnLine, dash);
    /* A candidate to hop over the lines it crosses (drawHops): any routed line
       but a curve; a ripple with its own points. */
    const wave = style.sinusoid ? wavyPoints(pts, cutIn, cutOut, false, edgeCornerR(style)) : null;
    if(style.routing !== 'curve' && edgeCornerR(style) < CURVE_CORNER_R && drawPts.length > 1 && (wave || !style.sinusoid))
      hopLines.push({from: e.from, to: e.to, style, paint, dash, el: drawnLine, wave,
                     pts: style.routing === 'straight' && !wave ? [drawPts[0], drawPts[drawPts.length - 1]] : drawPts,
                     inner: isDoubleDash(style) ? drawnLine.nextElementSibling : null,
                     cornerR: style.routing === 'straight' ? 0 : edgeCornerR(style)});
    const last = pts[pts.length-1], first = pts[0];
    /* A connector from an inner ring ends under the outer rings, which are
       drawn over it. Short caps redraw that buried end above them. */
    /* Capped from the port records: the router's points lose side and ring. */
    const dbl = isDoubleDash(style);
    /* The port records, not the drawn ends: on a rippled border the drawn end
       is carried under the fill. */
    /* The drawn path (`drawD`), not the full route, so the cap does not redraw
       the stretch under a head. */
    drawRingCap(rec.p1 || {x:first.x, y:first.y}, paint, dash, e.from, e.to, dbl, drawD);
    drawRingCap(rec.p2 || {x:last.x, y:last.y}, paint, dash, e.from, e.to, dbl, drawD);
    const tipOut = rec.p2 ? portTip(Object.assign({}, rec.p2, {x:last.x, y:last.y})) : last;
    const tipIn  = rec.p1 ? portTip(Object.assign({}, rec.p1, {x:first.x, y:first.y})) : first;
    /* A head is cut to the entry's outline only where it is drawn above the
       entry (an inner ring's). */
    const clipHead = (port)=> (arrowLayerFor(port && port.ring, port) === arrowLayer
                               && port && port.wavy);
    /* The head's layer is the port's ring: a held or carried route's points
       lack it. */
    /* A T stands off the border, so it never reaches the entry's fill or
       its ripple: it goes on the layer above the entries, uncut. */
    if(teeOut) drawTeeHead(arrowLayer, tipOut.x, tipOut.y, bent ? bent.out : angleDeg, paint, e.from, e.to,
                           teeBack(rec.p2, e.to));
    else if(headOut) drawArrowHead(arrowLayerFor((rec.p2 || last).ring, rec.p2), tipOut.x, tipOut.y,
                              bent ? bent.out : angleDeg, paint, e.from, e.to,
                              clipHead(rec.p2) ? e.to : null,
                              rec.p2 ? rec.p2.ring : 0, style.openOut);
    if(teeIn) drawTeeHead(arrowLayer, tipIn.x, tipIn.y, bent ? bent.in : startAngleDeg(pts), paint, e.from, e.to,
                          teeBack(rec.p1, e.from));
    else if(headIn) drawArrowHead(arrowLayerFor((rec.p1 || first).ring, rec.p1), tipIn.x, tipIn.y,
                             bent ? bent.in : startAngleDeg(pts), paint, e.from, e.to,
                             clipHead(rec.p1) ? e.from : null,
                             rec.p1 ? rec.p1.ring : 0, style.openIn);
    /* Asked every time: drawEdgeNote decides whether there is anything to draw. */
    /* A note and a callout's dot sit on the line as drawn, uncut by heads: on a
       curve, the curve, not its route. */
    const onLine = style.routing === 'curve' && !style.sinusoid
      ? curveThrough(pts, CURVE_STEP, {start: cutIn > 0, end: cutOut > 0}) : pts;
    drawEdgeNote(style.note, onLine, style.notePos, e.from, e.to, style.noteAt, paint, style.noteBg);
    // Every callout hanging off this connector, now that its route is known.
    drawCalloutLeaders(e.from, e.to, onLine, paint, pts);
    edgeHit(d, e.from, e.to);
    if(stash) stashDrawn(stash, ignored, drawnLine, style, hopLines);
    }); }
    finally{ carryLogStop(wrote); edgeGradFor = null; }
    if(owner && stash && stash.line) owner.carry = stashWrote(stash, wrote, [e.from, e.to]);
    if(carrying && owner) carryDrew(key, performance.now() - began);
  });

  amalgamGroups.forEach((list, key)=>{
    if(list.length <= 1) return;
    const gkey = 'a\u0001' + key;
    if(carrying && keepCarriedAmalgam(pass, gkey, list, ports, prevDefs)) return;
    if(carrying && carryMayWait(pass, gkey, list, hopLines, prevDefs)) return;
    const began = carrying ? performance.now() : 0;
    const stash = amalgamStash(list, ports);
    carriedRoutes = stash ? stash.routes : null;
    const wrote = carrying ? carryLogStart() : null;
    let owner;
    edgeGradFor = defId('edgegrad-', gkey); edgeGradOf = 0;
    lineageHops = hopLines;
    try{ owner = edgeDrawing(pass, gkey, ()=> drawAmalgam(list, ports)); }
    finally{ carriedRoutes = null; carryLogStop(wrote); edgeGradFor = null; lineageHops = null; }
    if(owner && stash) owner.carry = stashDrawnGroup(stash, wrote, list);
    if(carrying && owner) carryDrew(gkey, performance.now() - began);
  });
  // Every line is down, so every crossing is known.
  /* The chart can do without them: the button beside the guides turns
     them off for everyone who reads it (SETTINGS.hops). */
  drawHops(SETTINGS.hops === false ? [] : hopLines);
  syncHopsToggle();
  hideTakenOwnPorts(ports);
  endRoutePass();
  keepEdgeDrawings(pass);
  paintSplitDots();
  clipLinesUnderHeads();
  flushPendingCallouts();
  // The bend handles stand on the route that has just been drawn.
  drawBendHandles();
}
/* A converted callout whose connector is never drawn (a style left for a pair
   no longer joined) is placed beside its entries rather than at the origin. */
function flushPendingCallouts(){
  if(!pendingCallouts.size) return;
  let moved = false;
  [...pendingCallouts.entries()].forEach(([id, want])=>{
    pendingCallouts.delete(id);
    const n = nodes.get(id);
    const near = nodes.get(want.from) || nodes.get(want.to);
    const found = workingEntry(id);
    if(!n || !found) return;
    const cx = near ? near.x + near.w/2 : 0;
    const cy = near ? near.y + near.h + 60 : 0;
    const opts = entryOpts(found.entry);
    opts.pos = [Math.round(cx - n.w/2), Math.round(cy)];
    delete opts.leader;
    putEntry(found.index, found.entry, opts);
    moved = true;
  });
  if(moved) requestAnimationFrame(()=> rebuildChart());
}

/* AMALGAM_GAP is the closest the bar may come to the entry; AMALGAM_LEAD its
   clearance below the nearest parent it hangs from, so the merged arrow
   lengthens and shortens like a real connector. */

/* Hops: where two connectors truly cross, one arches over the other. Only at a
   real crossing at a fair angle (HOP_MIN_ANGLE), on straight legs clear of
   turns, heads and the crossed line's ends; crossings an arch apart share one. */
const HOP_R = 4.5, HOP_R_DOUBLE = 6;
const HOP_MIN_ANGLE = 35;          // degrees between the two lines
let hoppedLines = [];
/* A route's points without repeats and without those on a straight run between
   their neighbours: such a point is no turn, and a crossing beside it must not be kept off it. */
function straightRun(all){
  const pts = all.filter((p, i)=> !i || Math.hypot(p.x - all[i-1].x, p.y - all[i-1].y) >= 0.5);
  if(pts.length < 3) return pts.length > 1 ? pts : all;
  // Every point left out lies on the chord that stands for it, so a curve stays one.
  const onChord = (a, c, b)=>{
    const dx = c.x - a.x, dy = c.y - a.y, len = Math.hypot(dx, dy);
    const t = ((b.x - a.x) * dx + (b.y - a.y) * dy) / (len * len);
    return t > 0 && t < 1 && Math.abs((b.x - a.x) * dy - (b.y - a.y) * dx) / len < 0.35;
  };
  const out = [pts[0]];
  let skipped = [];
  for(let i = 1; i < pts.length - 1; i++){
    const a = out[out.length - 1], c = pts[i+1], run = skipped.concat([pts[i]]);
    if(run.every(b=> onChord(a, c, b))) skipped = run;
    else { out.push(pts[i]); skipped = []; }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
function hopSegments(line){
  const out = [], pts = line.hopPts || (line.hopPts = straightRun(line.pts));
  let at = 0;
  for(let i = 1; i < pts.length; i++){
    const a = pts[i-1], b = pts[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if(len >= 0.5) out.push({a, b, len, at, i, first: i === 1, last: i === pts.length - 1});
    at += len;
  }
  return out;
}
function segCross(a, b, c, d, atEnds){
  const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y;
  const den = rx * sy - ry * sx;
  if(Math.abs(den) < 1e-9) return null;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den;
  const u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den;
  if(t <= 0 || t >= 1 || u < 0 || u > 1 || (!atEnds && (u === 0 || u === 1))) return null;
  return {t, u, x: a.x + rx * t, y: a.y + ry * t};
}
/* An entry's own port that a connector meets is not marked: the line's end is
   the mark. Said in a stylesheet, so drawn entries stay untouched. */
var takenPortsSheet = null;
function hideTakenOwnPorts(ports){
  if(!takenPortsSheet){
    takenPortsSheet = document.createElement('style');
    takenPortsSheet.id = 'takenPortsSheet';
    document.head.appendChild(takenPortsSheet);
  }
  const rules = [];
  ownPortsTaken = new Map();
  const mark = (n, p, e)=>{
    if(!n || !n.ports || !p || !Number.isInteger(p.slot) || p.slots !== n.ports[p.side]) return;
    const key = p.side + '-' + p.slot;
    if(!ownPortsTaken.has(n.id)) ownPortsTaken.set(n.id, new Map());
    const at = ownPortsTaken.get(n.id);
    if(!at.has(key)) at.set(key, []);
    at.get(key).push({ring: p.ring || 0, edge: calloutEdgeKey(e.from, e.to)});
  };
  if(ports) ports.forEach((rec, e)=>{ mark(nodes.get(e.from), rec.p1, e); mark(nodes.get(e.to), rec.p2, e); });
  /* Its mark goes on every border, and a border it is not on can no longer
     be drawn from it. */
  ownPortsTaken.forEach((at, id)=> at.forEach((list, key)=>{
    const node = `.node[data-id="${cssEscape(id)}"]`;
    rules.push(`${node} .fixed-port[data-port="${key}"]`);
    rules.push(`${node} .port-catch[data-port="${key}"]` + [...new Set(list.map(x=> x.ring))].map(r=> `:not([data-ring="${r}"])`).join(''));
  }));
  const text = rules.length ? rules.join(',\n') + '{display:none;}' : '';
  if(takenPortsSheet.textContent !== text) takenPortsSheet.textContent = text;
}
function planeRankOf(style){ return style && style.plane === 'front' ? 1 : style && style.plane === 'back' ? -1 : 0; }
function drawHops(lines){
  hoppedLines = [];
  if(!lines.length) return;
  const own = new Set(lines.map(l=> calloutEdgeKey(l.from, l.to)));
  /* What can be crossed: every line on the chart as drawn, the merges'
     lineages and arrows as well as the ordinary ones. */
  const crossed = [];
  drawnRoutes.forEach((r, key)=>{
    const L = r.line || r.pts;
    if(!L || L.length < 2) return;
    let run = 0, total = 0;
    for(let i = 1; i < L.length; i++) total += Math.hypot(L[i].x - L[i-1].x, L[i].y - L[i-1].y);
    for(let i = 1; i < L.length; i++){
      const a = L[i-1], b = L[i], len = Math.hypot(b.x - a.x, b.y - a.y);
      if(len >= 0.5) crossed.push({key, from: r.from, to: r.to, a, b, len, at: run, total});
      run += len;
    }
  });
  // Filed by band, as the router files its segments, so a line asks only what is near it.
  const BAND = 160, bands = new Map();
  const bandsOf = (a, b)=>{
    const out = [];
    for(let x = Math.floor(Math.min(a.x, b.x) / BAND); x <= Math.floor(Math.max(a.x, b.x) / BAND); x++)
      for(let y = Math.floor(Math.min(a.y, b.y) / BAND); y <= Math.floor(Math.max(a.y, b.y) / BAND); y++) out.push(x + ',' + y);
    return out;
  };
  crossed.forEach(c=> bandsOf(c.a, c.b).forEach(k=>{ if(!bands.has(k)) bands.set(k, []); bands.get(k).push(c); }));
  const cosMin = Math.cos((90 - HOP_MIN_ANGLE) * Math.PI / 180);
  lines.forEach(line=>{
    const key = calloutEdgeKey(line.from, line.to);
    const r = isDoubleDash(line.style) ? HOP_R_DOUBLE : HOP_R;
    const hops = [];
    hopSegments(line).forEach(seg=>{
      // Level or upright to within half a unit: a route rounded off its grid still is.
      const level = Math.abs(seg.b.y - seg.a.y) < 0.5, upright = !level && Math.abs(seg.b.x - seg.a.x) < 0.5;
      if(!level && !upright) return;
      /* Clear of the turn at either end, and of the line's own ends; the
         drawn line already stops where a head begins. */
      const clearA = seg.first ? 1 : line.cornerR;
      const clearB = seg.last ? 1 : line.cornerR;
      const keepA = clearA + r + 1, keepB = clearB + r + 1;
      if(seg.len <= keepA + keepB) return;
      const seen = new Set(), here = [];
      bandsOf(seg.a, seg.b).forEach(k=> (bands.get(k) || []).forEach(c=>{
        if(seen.has(c) || c.key === key) return;
        seen.add(c);
        // A crossing on one of the crossed line's own points counts too.
        const x = segCross(seg.a, seg.b, c.a, c.b, true);
        if(!x) return;
        const along = x.t * seg.len;
        if(along < keepA || seg.len - along < keepB) return;
        // At a fair angle: |sin| between the two at least that of HOP_MIN_ANGLE.
        const cos = Math.abs(((seg.b.x - seg.a.x) * (c.b.x - c.a.x) + (seg.b.y - seg.a.y) * (c.b.y - c.a.y)) / (seg.len * c.len));
        if(cos > cosMin) return;
        // Clear of the crossed line's ends, and of its heads where it has them.
        const onC = c.at + x.u * c.len, cs = edgeStyleFor(c.from, c.to);
        if(onC < (cs.arrowIn ? ARROW_LEN : 0) + r + 1 || c.total - onC < (cs.arrow ? ARROW_LEN : 0) + r + 1) return;
        /* Who goes over: a line set in front of the other, else the level
           one of two that could both hop; an upright line hops only over
           one that cannot. */
        const ahead = planeRankOf(line.style) - planeRankOf(edgeStyleFor(c.from, c.to));
        if(ahead < 0) return;
        if(!ahead && upright){
          const other = own.has(c.key) && lines.find(l=> calloutEdgeKey(l.from, l.to) === c.key);
          const otherLevel = Math.abs(c.b.y - c.a.y) < 0.5;
          if(other && otherLevel) return;
          if(!other && Math.abs(c.b.y - c.a.y) < Math.abs(c.b.x - c.a.x)) return;
        }
        here.push({s: along, x: x.x, y: x.y, over: c});
      }));
      if(!here.length) return;
      // Crossings an arch apart share one.
      here.sort((p, q)=> p.s - q.s);
      let group = [here[0]];
      const flush = ()=> hops.push({seg, level, clearA, clearB, from: group[0], to: group[group.length - 1], over: group.map(g=> g.over)});
      for(let i = 1; i < here.length; i++){
        if(here[i].s - group[group.length - 1].s < 2 * r + 3) group.push(here[i]);
        else { flush(); group = [here[i]]; }
      }
      flush();
    });
    if(hops.length) seatHops(line, hops, r);
  });
}
/* Writes each hop into the line's own path, bulging up for a level line and
   right for an upright one. */
function seatHops(line, hops, r){
  /* A line a carry moved by a transform is written in its own space,
     where it stands as it was drawn (shiftCarriedDrawing). */
  const off = line.off || {x: 0, y: 0};
  const f = (v)=> `${+(v.x - off.x).toFixed(3)},${+(v.y - off.y).toFixed(3)}`;
  const K = 0.5523;                  // a quarter of an ellipse, as a cubic
  /* A ripple is laid flat as it comes to a hop, as at an arrowhead, so the arch
     stands on the line. */
  const FADE = EDGE_WAVE_LEN / 2, HOLD = 2.5;
  const list = [];
  hops.forEach(h=>{
    const seg = h.seg;
    const ux = (seg.b.x - seg.a.x) / seg.len, uy = (seg.b.y - seg.a.y) / seg.len;
    const nx = h.level ? 0 : 1, ny = h.level ? -1 : 0;
    const at = (s, up)=> ({x: seg.a.x + ux * s + nx * (up || 0), y: seg.a.y + uy * s + ny * (up || 0)});
    const a = Math.min(h.from.s, h.to.s) - r, b = Math.max(h.from.s, h.to.s) + r;
    const m = (a + b) / 2, rx = (b - a) / 2;
    const cmds = ` L${f(at(a))} C${f(at(a, r * K))} ${f(at(m - rx * K, r))} ${f(at(m, r))}`
               + ` C${f(at(m + rx * K, r))} ${f(at(b, r * K))} ${f(at(b))}`;
    let onLeg = null;
    if(line.wave){
      // The fade has to fit on the leg, or it would end at a corner.
      if(a - FADE - HOLD < h.clearA || b + FADE + HOLD > seg.len - h.clearB) return;
      onLeg = [];
      line.wave.forEach((p, n)=>{
        const rx2 = p.bx - seg.a.x, ry2 = p.by - seg.a.y;
        const along = rx2 * ux + ry2 * uy;
        if(Math.abs(rx2 * -uy + ry2 * ux) > 0.5 || along < -0.01 || along > seg.len + 0.01) return;
        if(along > a - FADE - HOLD - 0.01 && along < b + FADE + HOLD + 0.01) onLeg.push({n, along});
      });
      if(!onLeg.some(q=> q.along < a) || !onLeg.some(q=> q.along > b)) return;
    }
    const prev = list.length && list[list.length - 1];
    // Two hops whose fades would meet on a ripple: the first keeps its place.
    if(onLeg && prev && prev.onLeg && prev.leg === seg.i && prev.b + FADE + HOLD > a - FADE - HOLD) return;
    list.push({leg: seg.i, s: a, a, b, cmds, onLeg,
               overFrom: h.over.map(o=> o.from).join('\u0001'), overTo: h.over.map(o=> o.to).join('\u0001')});
  });
  if(!list.length) return;
  list.sort((p, q)=> p.leg - q.leg || p.s - q.s);
  const plain = line.el.getAttribute('d');
  const build = (shown)=>{
    if(!shown.length) return plain;
    if(line.wave){
      const pts = line.wave.map(p=> Object.assign({}, p));
      let d = '', from = 0;
      shown.forEach(h=>{
        let last = -1, next = -1;
        h.onLeg.forEach(q=>{
          const dist = q.along < h.a ? h.a - q.along : q.along > h.b ? q.along - h.b : 0;
          const k = Math.max(0, Math.min(1, (dist - HOLD) / FADE)), p = pts[q.n];
          p.x = p.bx + (p.x - p.bx) * k; p.y = p.by + (p.y - p.by) * k;
          if(q.along < h.a) last = Math.max(last, q.n);
          else if(q.along > h.b && next < 0) next = q.n;
        });
        const piece = pts.slice(from, last + 1);
        d += from ? smoothPath(piece).replace(/^M/, ' L') : smoothPath(piece);
        d += h.cmds;
        from = next;
      });
      return d + smoothPath(pts.slice(from)).replace(/^M/, ' L');
    }
    const cut = (i)=> shown.filter(h=> h.leg === i).map(h=> h.cmds).join('');
    if(line.style.routing === 'straight')
      return `M${f(line.pts[0])}${cut(1)} L${f(line.pts[line.pts.length - 1])}`;
    const pts = line.hopPts || line.pts;
    return roundedPath(line.off ? pts.map(p=> ({x: p.x - off.x, y: p.y - off.y})) : pts, line.cornerR, cut) + (line.after || '');
  };
  const rec = {line, list, build, shown: null};
  hoppedLines.push(rec);
  showHops(rec, list);
}
/* The arch is over the line it crosses, so a line with hops is drawn just
   after the last line it crosses; once the layers stand in their order
   (keepEdgeDrawings), so a kept drawing and a fresh one stand alike. */
function hopsOverTheirLines(){
  hoppedLines.forEach(rec=>{
    const line = rec.line, parent = line.el && line.el.parentNode;
    if(!parent) return;
    const mine = [line.el, line.inner].filter(Boolean);
    let after = null;
    rec.list.forEach(h=>{
      const tos = h.overTo.split('\u0001');
      h.overFrom.split('\u0001').forEach((fr, i)=>{
        parent.querySelectorAll(`:scope > .edge[data-from="${cssEscape(fr)}"][data-to="${cssEscape(tos[i])}"]`).forEach(o=>{
          const last = o.classList.contains('dbl-outer') && o.nextElementSibling ? o.nextElementSibling : o;
          if(!after || (after.compareDocumentPosition(last) & 4 /* following */)) after = last;
        });
      });
    });
    if(after && !mine.includes(after) && !(line.el.compareDocumentPosition(after) & 2 /* preceding */))
      mine.reduce((at, e)=>{ parent.insertBefore(e, at.nextSibling); return e; }, after);
  });
}
function showHops(rec, shown){
  const key = shown.map(h=> rec.list.indexOf(h)).join(',');
  if(rec.shown === key) return;
  rec.shown = key;
  const d = rec.build(shown);
  rec.line.el.setAttribute('d', d);
  if(rec.line.inner) rec.line.inner.setAttribute('d', d);
  if(rec.line.el.dataset.fitDash) fitDashOn(rec.line.el, rec.line.el.dataset.fitDash);
  /* What the hops are over, for whoever asks the line (the suite does). */
  rec.line.el.dataset.hops = shown.length;
  rec.line.el.dataset.hopsOver = shown.map(h=> h.overTo).join('\u0002');
}
function syncHopsToggle(){
  const b = document.getElementById('hopsToggle');
  const on = SETTINGS.hops === false ? 'false' : 'true';
  if(b && b.getAttribute('aria-pressed') !== on) b.setAttribute('aria-pressed', on);
}
/* A hop over a line its tags have hidden is a hop over nothing: it is
   taken out, and the line runs straight through again. */
function hopsFollowVisibility(){
  const hidden = (froms, tos)=>{
    const f = (froms || '').split('\u0001'), t = (tos || '').split('\u0001');
    return f.every((x, i)=>{
      const a = nodes.get(x), b = nodes.get(t[i]);
      return (a && nodeHidden(a)) || (b && nodeHidden(b));
    });
  };
  hoppedLines.forEach(rec=> showHops(rec, rec.list.filter(h=> !hidden(h.overFrom, h.overTo))));
}

/* A faded line is clipped under its own head, or the two overlapping faded inks
   make a dark notch. */
function clipLinesUnderHeads(){
  const heads = new Map();
  // A head stands in the arrow layer or, under an entry, in the lines' own.
  [edgeLayer, arrowLayer].flatMap(L=> [...L.querySelectorAll('.edge-arrow:not(.edge-open)')]).forEach(g=>{
    const key = (g.getAttribute('data-from') || '') + '\u0000' + (g.getAttribute('data-to') || '');
    const d = [...g.querySelectorAll('path')].map(p=> p.getAttribute('d') || '').join(' ');
    if(!d.trim()) return;
    heads.set(key, (heads.get(key) || '') + ' ' + d);
  });
  if(!heads.size){ if(headClipSheet){ headClipSheet.remove(); headClipSheet = null; } return; }
  const q = v=> '"' + String(v).replace(/[\\"]/g, '\\$&').replace(/\n/g, '\\a ') + '"';
  const rules = [];
  let i = 0;
  heads.forEach((d, key)=>{
    const [from, to] = key.split('\u0000');
    const id = 'headclip-' + (i++);
    /* The clip is the line's own box: one as wide as the plane cost ~60 ms a
       fade. */
    const drawn = drawnRoutes.get(calloutEdgeKey(from, to));
    /* A drawing a carry moved by a transform is clipped in its own space,
       where it stands as it was drawn (shiftCarriedDrawing). */
    const T = carryShifts.get(calloutEdgeKey(from, to));
    const pts = drawn && (T ? (drawn.line || drawn.pts).map(p=> ({x: p.x - T.x, y: p.y - T.y})) : (drawn.line || drawn.pts));
    let box = 'M-1e5 -1e5H1e5V1e5H-1e5Z';
    if(pts && pts.length){
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      pts.forEach(p=>{ x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); });
      // Room for the widest line, a wave either side, and the head itself.
      const m = 40;
      box = ['M', x0 - m, y0 - m, 'H', x1 + m, 'V', y1 + m, 'H', x0 - m, 'Z'].join(' ');
    }
    const clip = el('clipPath', {id, clipPathUnits: 'userSpaceOnUse'}, edgeDefs);
    el('path', {d: box + ' ' + d, 'clip-rule': 'evenodd'}, clip);
    const at = `[data-from=${q(from)}][data-to=${q(to)}]`;
    rules.push(`.edge.dim${at}, .edge.tag-hidden${at}{clip-path:url(#${id});}`);
  });
  const text = rules.join('\n');
  if(!headClipSheet || !headClipSheet.isConnected){
    headClipSheet = document.createElementNS('http://www.w3.org/2000/svg', 'style');
    headClipSheet.textContent = text;
    edgeDefs.appendChild(headClipSheet);
  } else if(headClipSheet.textContent !== text) headClipSheet.textContent = text;
}
var headClipSheet = null;
