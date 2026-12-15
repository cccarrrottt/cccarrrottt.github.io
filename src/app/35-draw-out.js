/* ---------------------------------------------------------------------
   Connectors are drawn by dragging out of an entry's border, which is
   both more direct and the only way to choose WHICH border ring the arrow
   belongs to. The old click-one-node-then-the-other mode did the same job
   worse and has been removed; connectNodes below is still what actually
   records a connection, called now from the drag.
   ------------------------------------------------------------------ */
// Resolves an item's parent list to a plain array, regardless of whether
// it was stored as a single string, an array, or omitted/null (root).
function resolveExplicitParents(it){
  const p = parentOf(it);
  if(p===undefined || p===null) return [];
  if(Array.isArray(p)) return p.slice();
  return [p];
}

/* Put a merged entry where its bar can reach it: centred on the middle of
 * the bar, and a short way off it.
 *
   This used to happen only when the entry first BECAME a merge, and it
   centred on the average of the lineages rather than the middle of the
   ground they cover — so a third lineage drawn in left the entry where it
   was, off to one side of a bar that had just grown, and a merge made
   from lineages spread unevenly sat off-centre from the start. It also
   stood the entry a fixed 220 off the lineages' MIDDLE whenever it moved
   it at all, which for a tall column of parents is a long way below the
   last of them. Now every lineage drawn in centres the entry on the bar
   again, and the distance off is measured from the lineages' near edge:
   left as it is when the entry already stands clear of them, and
   otherwise just far enough for the bar and the merged arrow to read. */
function bringAmalgamToItsLineages(found, parentIds){
  const kids = parentIds.map(id=> nodes.get(id)).filter(Boolean);
  if(kids.length < 2) return;
  const n = nodes.get(idOf(found.entry));
  if(!n) return;
  const span = (k, len)=> ({lo: Math.min(...kids.map(p=> p[k])),
                            hi: Math.max(...kids.map(p=> p[k] + p[len])),
                            cLo: Math.min(...kids.map(p=> p[k] + p[len]/2)),
                            cHi: Math.max(...kids.map(p=> p[k] + p[len]/2)),
                            mean: kids.reduce((t, p)=> t + p[k] + p[len]/2, 0) / kids.length});
  const sx = span('x', 'w'), sy = span('y', 'h');
  /* The same reading of the layout amalgamGeometry makes: the bar runs
     across the axis the entry stands clear of its lineages on, or, where
     it is clear on both or on neither, across the way they are spread. */
  const gapX = Math.max(n.x - sx.hi, sx.lo - (n.x + n.w));
  const gapY = Math.max(n.y - sy.hi, sy.lo - (n.y + n.h));
  const across = (sx.cHi - sx.cLo) >= (sy.cHi - sy.cLo) ? 'y' : 'x';
  const off = (gapX > 0 && gapY > 0) ? across
            : gapX > 0 ? 'x' : gapY > 0 ? 'y' : across;
  const along = off === 'x' ? 'y' : 'x';
  const sOff = off === 'x' ? sx : sy, sAlong = along === 'x' ? sx : sy;
  const lenOff = off === 'x' ? 'w' : 'h', lenAlong = along === 'x' ? 'w' : 'h';
  const pos = {x: n.x, y: n.y};
  // Centred on the bar: the middle of the ground the lineages come down on.
  pos[along] = (sAlong.cLo + sAlong.cHi) / 2 - n[lenAlong] / 2;
  const gap = off === 'x' ? gapX : gapY;
  if(!(gap > 0) || gap > AMALGAM_LEASH){
    const after = (n[off] + n[lenOff]/2) >= sOff.mean;
    pos[off] = after ? snapToGrid(sOff.hi + AMALGAM_HOME_GAP)
                     : snapToGrid(sOff.lo - AMALGAM_HOME_GAP - n[lenOff]);
  }
  if(Math.abs(pos.x - n.x) < 1e-6 && Math.abs(pos.y - n.y) < 1e-6) return;
  const opts = entryOpts(found.entry);
  opts.pos = [+(pos.x + (n.growShiftX || 0)).toFixed(2), +(pos.y + (n.growShift || 0)).toFixed(2)];
  putEntry(found.index, found.entry, opts);
}
/* How far a merged entry is stood off its lineages' near edge when it has
   to be moved off them: the bar's own LEAD, and room after it for the
   merged arrow to read as an arrow. */
const AMALGAM_HOME_GAP = AMALGAM_LEAD + 4 * GRID;
// `geom` is optional; when a connector is drawn between two border bands
// it carries which side and which ring each end used, plus the colour of
// the ring it was pulled from — all recorded with the connection so it
// keeps the exact geometry and colour it was drawn with.
function connectNodes(sourceId, targetId, geom){
  const found = workingEntry(targetId);
  if(!found){ flashStatus('That entry could not be found.'); return; }
  const parents = resolveExplicitParents(found.entry);
  const refused = connectRefusal(sourceId, targetId);
  if(refused){ flashStatus(refused === 'itself' ? 'An entry is not connected to itself.' : refused); return; }
  /* Joined already, and of a kind that may be joined again: the new
     connector is the source named again, and is a connector of its own —
     its own look, its own route (nextJoinName). */
  if(parents.some(p=> baseIdOf(p) === sourceId)){
    if(!joinsAgain(sourceId, targetId)){ flashStatus('Those entries are already connected.'); return; }
    sourceId = nextJoinName(sourceId, parents);
  } else if(mathJoin(sourceId, targetId)) return;
  /* An amalgam is brought to its lineages every time one is drawn in.
   *
   * The bar spans the ground the lineages cover and the merged arrow
   * leaves from a point on it, so an entry sitting a thousand pixels away
   * when its second lineage arrives has nothing sensible to draw: the
   * landings all clamp to one end and the arrow strikes off across the
   * chart. And each lineage after that moves the middle of the bar, which
   * is where the entry is meant to stand — see bringAmalgamToItsLineages. */
  /* A merge of all its lineages takes a new one in as it arrives, as an
     amalgam always did; a merge that names its lineages does not. */
  /* …but only a merge that stands. One left `true` on an entry with fewer
     than two lineages is what deleting them used to leave behind (see
     recentreAfterLoss), and it merged the next connectors drawn in at
     once; it is forgotten here instead, so a chart saved like that comes
     right too. */
  /* Where every other line meets the two entries' own ports now, for
     those that were only dealt theirs: said in so many words, so the
     new line takes its port without the rest closing up round it. */
  const portOk = (id, side, i)=>{ const m = nodes.get(id); return Number.isInteger(i) && !!(m && m.ports && m.ports[side] > i); };
  const keepSeats = geom && (portOk(baseIdOf(sourceId), geom.fromSide, geom.fromPort) || portOk(targetId, geom.toSide, geom.toPort))
    ? portsAsSeated([baseIdOf(sourceId), targetId]) : [];
  const stale = entryOpts(found.entry).merge === true && parents.length < 2;
  const willMerge = !stale && entryOpts(found.entry).merge === true && mergeShapeOk(shapeOf(found.entry));
  applyEdit(()=>{
    if(stale){
      const o = entryOpts(found.entry);
      delete o.merge; delete o.bar;
      putEntry(found.index, found.entry, o);
    }
    parents.push(sourceId);
    if(willMerge) bringAmalgamToItsLineages(found, parents);
    setField(found.entry, 'parent', parents.length===1 ? parents[0] : parents);
    putEntry(found.index, found.entry, entryOpts(found.entry));
    if(geom && (SIDES.includes(geom.fromSide) || SIDES.includes(geom.toSide))){
      const existing = EDGE_STYLES.find(s=>s.from===sourceId && s.to===targetId);
      const entry = Object.assign({
        from: sourceId, to: targetId,
        routing: DEFAULT_EDGE_STYLE.routing,
        dash: DEFAULT_EDGE_STYLE.dash,
        arrow: DEFAULT_EDGE_STYLE.arrow
      }, existing || {}, {
        fromSide: SIDES.includes(geom.fromSide) ? geom.fromSide : undefined,
        toSide: SIDES.includes(geom.toSide) ? geom.toSide : undefined,
        fromRing: geom.fromRing || undefined,
        toRing: geom.toRing || undefined,
        fromPort: portOk(baseIdOf(sourceId), geom.fromSide, geom.fromPort) ? geom.fromPort : undefined,
        toPort: portOk(targetId, geom.toSide, geom.toPort) ? geom.toPort : undefined,
        /* The RING, not the colour of the ring.
         *
         * A connector drawn out of a border used to record the colour that
         * border happened to be at the time, which froze it: recolour the
         * entry and its own connectors stayed the old colour, and an
         * amalgam — which wears the colours of the lineages feeding it —
         * went on wearing colours nothing on the chart had any more. The
         * ring is already recorded; the colour is read from it at draw
         * time, so it follows. A colour chosen by hand in the connector's
         * own settings is a different thing and still wins. */
        color: (existing && existing.color) || undefined
      });
      if(existing) EDGE_STYLES[EDGE_STYLES.indexOf(existing)] = entry;
      else EDGE_STYLES.push(entry);
    }
    keepSeats.forEach(o=>{
      let row = EDGE_STYLES.find(s=> s.from === o.from && s.to === o.to);
      if(!row) EDGE_STYLES.push(row = {from: o.from, to: o.to});
      row[o.which + 'Side'] = o.side;
      row[o.which + 'Port'] = o.port;
      delete row[o.which + 'Ring'];
    });
    const look = splitBranchLook(sourceId, targetId);
    if(look){
      const row = EDGE_STYLES.find(s=> s.from === sourceId && s.to === targetId);
      if(row) Object.assign(row, look);
      else EDGE_STYLES.push(Object.assign({from: sourceId, to: targetId}, look));
    }
  });
}
/* Two numbers joined (the owner's list of 29.11, evening) make a sum: not
   a connector from one into the other, but a result of its own that both
   are drawn into, as two lineages are merged into an amalgam, with an out
   arrow to it, and a + on each of their connectors until another operator
   is written there. A number drawn into a result is one more term of it.
   Answers whether it was a sum's to make. */
function mathJoin(sourceId, targetId){
  const a = nodes.get(sourceId), b = nodes.get(targetId);
  if(!a || !b || !a.math || !b.math) return false;
  const plus = (from, to)=>{
    const row = EDGE_STYLES.find(s=> s.from === from && s.to === to);
    if(row){ if(!mathOpOf(row.note)) row.note = '+'; }
    else EDGE_STYLES.push({from, to, note: '+'});
  };
  if(b.math === 'result'){
    const found = workingEntry(targetId);
    if(!found) return false;
    applyEdit(()=>{
      const parents = resolveExplicitParents(found.entry);
      parents.push(sourceId);
      setField(found.entry, 'parent', parents.length === 1 ? parents[0] : parents);
      const opts = entryOpts(found.entry);
      opts.merge = true;
      putEntry(found.index, found.entry, opts);
      bringAmalgamToItsLineages(found, parents);
      plus(sourceId, targetId);
    });
    return true;
  }
  if(b.math !== 'number') return false;
  const id = newEntryId(new Set(workingNodes.map(it=> idOf(it))));
  const spot = mathResultSpot(a, b, String(mathFormat((mathNumberOf(a.label) || 0) + (mathNumberOf(b.label) || 0))));
  applyEdit(()=>{
    workingNodes.push(newEntry({id, label: '', parent: [sourceId, targetId]}, Object.assign({pos: [spot.x, spot.y], merge: true, math: 'result'}, spot.bar ? {bar: spot.bar} : {})));
    plus(sourceId, id);
    plus(targetId, id);
  });
  selectNode(id);
  return true;
}
/* Where a sum's result is put (the owner's sketch of 30.11): over the
   middle of its two numbers, the bar between them and it, or below the
   bar in the gap between the two, or the same turned the other way —
   under them, or above the bar laid under them. Two numbers one above
   the other are the same turned a quarter: to the right, between them
   on the right, to the left, between them on the left. The first of
   these where the result, the bar and the arrow to it touch nothing else
   on the chart is taken, and the first of all where nothing is free.
   `bar` is the bar put where that answer needs it, for the two answers
   between the numbers, where the bar is not where a merge puts its own;
   the others leave it to the merge. */
const MATH_RESULT_GAP = 40, MATH_BETWEEN_DROP = 16, MATH_CLEAR = 12;
function mathResultSpot(a, b, words){
  const w = Math.max(9, measureText(words, {fontSize: NODE_FS}) + 2), h = NODE_FIT_MINH / 2;
  const across = Math.abs((a.x + a.w / 2) - (b.x + b.w / 2)) >= Math.abs((a.y + a.h / 2) - (b.y + b.h / 2));
  /* Worked out along one axis, `u` along the two numbers and `v` across
     them, and turned back at the end. */
  const U = across ? 'x' : 'y', V = across ? 'y' : 'x', UL = across ? 'w' : 'h', VL = across ? 'h' : 'w';
  const [p, q] = [a, b].sort((m, n)=> m[U] - n[U]);
  const lo = Math.min(p[V], q[V]), hi = Math.max(p[V] + p[VL], q[V] + q[VL]);
  const mid = (p[U] + p[UL] / 2 + q[U] + q[UL] / 2) / 2;
  const ru = across ? w : h, rv = across ? h : w;
  const gap = q[U] - (p[U] + p[UL]);
  const k = across ? 'y' : 'x';
  const tries = [
    {v: lo - AMALGAM_LEAD - MATH_RESULT_GAP - rv, barV: lo - AMALGAM_LEAD},
    gap >= ru + 2 * MATH_CLEAR ? {v: hi + MATH_BETWEEN_DROP, barV: lo - AMALGAM_LEAD,
                                  bar: {k, after: false, lead: AMALGAM_LEAD, faces: true}} : null,
    {v: hi + AMALGAM_LEAD + MATH_RESULT_GAP, barV: hi + AMALGAM_LEAD},
    gap >= ru + 2 * MATH_CLEAR ? {v: lo - MATH_BETWEEN_DROP - rv, barV: hi + AMALGAM_LEAD,
                                  bar: {k, after: true, lead: AMALGAM_LEAD, faces: false}} : null
  ];
  /* Side by side, the first answer is over them; one over the other, it
     is to their right, which is the same list from its other end. */
  if(!across) tries.push(tries.shift(), tries.shift());
  const box = (u0, v0, du, dv)=> across ? {x: u0, y: v0, w: du, h: dv} : {x: v0, y: u0, w: dv, h: du};
  const others = [...nodes.values()].filter(n=> n.id !== a.id && n.id !== b.id && !nodeHidden(n) && !isArrayNode(n));
  const hits = r=> others.filter(n=> n.x < r.x + r.w + MATH_CLEAR && n.x + n.w > r.x - MATH_CLEAR &&
                                    n.y < r.y + r.h + MATH_CLEAR && n.y + n.h > r.y - MATH_CLEAR).length;
  /* Where every place is taken, the one that is taken least: the first in
     the list would put the result on whatever made it the worst. */
  const cost = t=>{
    const res = box(mid - ru / 2, t.v, ru, rv);
    const bar = box(p[U] + p[UL] / 2, t.barV - 2, q[U] + q[UL] / 2 - (p[U] + p[UL] / 2), 4);
    const near = t.v < t.barV ? t.v + rv : t.v;
    const arrow = box(mid - 2, Math.min(near, t.barV), 4, Math.abs(near - t.barV));
    return 2 * hits(res) + hits(bar) + hits(arrow);
  };
  const open = tries.filter(Boolean);
  let pick = open[0], least = Infinity;
  for(const t of open){ const c = cost(t); if(c < least){ least = c; pick = t; } if(!c) break; }
  const at = box(mid - ru / 2, pick.v, ru, rv);
  /* Not on the grid: the arrow leaves the bar from the middle of the two
     numbers, and a result a few units off that would take it in by a
     step. */
  /* A result grows about its middle from a box a grid step wide (see
     growShiftX in renderNodes), so that is the box its place is said of. */
  return {x: round2(at.x + (w - GRID) / 2), y: round2(at.y), bar: pick.bar || null};
}
/* A new line out of a split looks like the line the split was set on (the
 * owner's list of 24.10, evening).
 *
   It came out in the default look whatever the line was — a dashed curve
   split in two went on as a dashed curve to where it always went, and as a
   plain orthogonal line to the new entry, which read as a different line
   altogether rather than a branch of this one. The look is the stretch
   into the dot's: how it is routed, dashed, waved, cornered and coloured.
   Its END is the continuation's, the stretch out that the line always
   ended in, since the stretch in has none. Sides, rings, bends and notes
   belong to where a stretch runs and what it says, so none is copied. */
const SPLIT_LOOK_KEYS = ['routing', 'dash', 'sinusoid', 'square', 'color', 'colorFixed', 'gradient'];
const SPLIT_END_KEYS = ['arrow', 'teeOut', 'openOut'];
function splitBranchLook(dot, to){
  const n = nodes.get(dot);
  if(!isSplitNode(n)) return null;
  const into = EDGE_STYLES.find(s=> s.to === dot);
  const on = EDGE_STYLES.find(s=> s.from === dot && s.to !== to);
  const look = {};
  if(into) SPLIT_LOOK_KEYS.forEach(k=>{ if(into[k] !== undefined) look[k] = Array.isArray(into[k]) ? into[k].slice() : into[k]; });
  if(on) SPLIT_END_KEYS.forEach(k=>{ if(on[k] !== undefined) look[k] = on[k]; });
  return Object.keys(look).length ? look : null;
}

/* ---------------------------------------------------------------------
   Splitting a connector.

   A coloured dot is set on a connector, and the line goes on out of it as
   connectors of their own: the one it always went to, and as many more as
   are drawn out of the dot after it (the owner's list of 24.10, evening).
   The dot is an entry — a split, see isSplitNode — so the stretch into it
   and every stretch out of it is a connector like any other, styled,
   bent, ended and split again on its own.

   Where on the line: where it was pointed at, or the place the program
   offers when the pointer was near one — the same places Shift offers a
   remark on a connector (connectorSnaps): the middle, the middle of each
   leg and the twentieths.
   ------------------------------------------------------------------ */
// Screen pixels within which the pointer takes the place on offer.
const SPLIT_SNAP_PX = 12;
function splitOffered(from, to){
  if(!from || readOnlyView) return false;
  const a = nodes.get(from), b = nodes.get(to);
  if(!a || !b || isArrayNode(a) || isArrayNode(b)) return false;
  // A merge is drawn as one figure from its lineages; it is not cut into.
  if(isAmalgamMember(from, to) || isMergedArrow(from, to) || isMergeNode(b)) return false;
  // Nor a sum's, which counts what is drawn straight into it.
  if(a.math || b.math) return false;
  return !!drawnLineOf(from, to);
}
/* The fraction along the drawn line a split at this point of the screen
   stands at: the offered place when the pointer is near one, else the
   point of the line nearest the pointer. */
function splitFractionAt(from, to, clientX, clientY){
  const pts = drawnLineOf(from, to);
  if(!pts) return null;
  const w = clientToWorld(clientX, clientY);
  const f = fractionNearest(pts, w.x, w.y);
  const sn = nearestSnapRecord(pts, f);
  if(sn){
    const q = pointAtFraction(pts, sn.f), mine = pointAtFraction(pts, f);
    if(Math.hypot(q.x - mine.x, q.y - mine.y) * vs <= SPLIT_SNAP_PX) return sn.f;
  }
  return Math.max(0.02, Math.min(0.98, f));
}
function splitEdgeAt(from, to, f){
  if(!splitOffered(from, to)) return null;
  const pts = drawnLineOf(from, to);
  const at = pointAtFraction(pts, f);
  const found = workingEntry(to);
  if(!found || !at) return null;
  const id = newEntryId(new Set(workingNodes.map(e=> idOf(e))));
  /* The dot wears the line's colour, as drawn: a split is a point OF that
     line. A gradient or a colour the line only inherits is read off the
     drawing as the plain colour nearest it, its first. */
  const line = edgeLayer.querySelector(`path.edge.struct[data-from="${CSS.escape(from)}"][data-to="${CSS.escape(to)}"]`);
  const stroke = line && line.getAttribute('stroke');
  const style = edgeStyleFor(from, to);
  const colour = /^#[0-9a-f]{3,8}$/i.test(stroke || '') ? stroke
               : (style.gradient && style.gradient[0]) || null;
  const own = EDGE_STYLES.find(s=> s.from === from && s.to === to) || null;
  const noteAt = own && typeof own.noteAt === 'number' ? own.noteAt : 0.5;
  /* Each half keeps the look the whole had, and the ends it has: the
     stretch in keeps the start, the stretch out keeps the end. A note,
     and the remarks hung on the line, go with the half they stood on. */
  const bent = own ? splitBends(own, pts, f) : null;
  const halves = own ? (()=>{
    const drop = (o, keys)=>{ keys.forEach(k=> delete o[k]); return o; };
    const base = drop(Object.assign({}, own), ['bends', 'bendSides', 'bendLock']);
    const noteKeys = Object.keys(own).filter(k=> /^note/.test(k));
    const into = drop(Object.assign({}, base, {from, to: id, arrow: false}),
                      ['teeOut', 'openOut', 'toSide', 'toRing'].concat(noteAt < f ? [] : noteKeys));
    const out = drop(Object.assign({}, base, {from: id, to}),
                     ['arrowIn', 'teeIn', 'openIn', 'fromSide', 'fromRing'].concat(noteAt < f ? noteKeys : []));
    if(noteAt < f && 'noteAt' in into) into.noteAt = +(noteAt / f).toFixed(4);
    if(noteAt >= f && 'noteAt' in out) out.noteAt = +((noteAt - f) / (1 - f)).toFixed(4);
    if(bent){
      Object.assign(into, bent.into);
      Object.assign(out, bent.out);
    }
    return [into, out];
  })() : [{from, to: id, arrow: false}];
  applyEdit(()=>{
    const dot = {pos: [round2(at.x - SPLIT_SIZE / 2), round2(at.y - SPLIT_SIZE / 2)]};
    if(colour) dot.colors = [colour];
    workingNodes.push(newEntry({id, label: '', parent: from, shape: 'split'}, dot));
    const parents = resolveExplicitParents(found.entry).map(p=> p === from ? id : p);
    setField(found.entry, 'parent', parents.length === 1 ? parents[0] : parents);
    putEntry(found.index, found.entry, entryOpts(found.entry));
    for(let k = EDGE_STYLES.length - 1; k >= 0; k--){
      if(EDGE_STYLES[k].from === from && EDGE_STYLES[k].to === to) EDGE_STYLES.splice(k, 1);
    }
    halves.forEach(h=> EDGE_STYLES.push(h));
    workingNodes.forEach((e, i)=>{
      const o = optsOf(e);
      if(!o || !o.leader || o.leader.from !== from || o.leader.to !== to) return;
      const a = typeof o.leader.at === 'number' ? o.leader.at : 0.5;
      const leader = Object.assign({}, o.leader, a < f
        ? {to: id, at: +(a / f).toFixed(4)}
        : {from: id, at: +((a - f) / (1 - f)).toFixed(4)});
      delete leader.snap;
      putEntry(i, e, Object.assign({}, o, {leader}));
    });
  });
  return id;
}
/* The corners a line was bent through by hand, shared between its halves
 * (the owner's list of 24.10, evening).
 *
   A split used to drop them all: corners are stored where they stand on
   the chart, not along the line, and which half each belonged to went
   unasked — so both halves came out routed afresh, and a line laid round
   something by hand was straightened through it by being cut. Each corner
   goes to the half it stands on, read off the line as drawn. One within a
   few units of the dot goes to neither: the dot is the turn there now.
   A half that keeps corners keeps the sides it was pinned by, and meets
   the dot along the leg the dot was set on, so the line runs through the
   dot the way it ran through that place. Nothing comes back for a line
   with no corners, which goes on being routed as before. */
const SPLIT_BEND_CLEAR = SPLIT_SIZE * 2;
function splitBends(own, pts, f){
  const list = handBends(own);
  if(!list.length || !pts || pts.length < 2) return null;
  const total = pts.reduce((t, p, i)=> i ? t + Math.hypot(p.x - pts[i-1].x, p.y - pts[i-1].y) : 0, 0);
  if(!(total > 0)) return null;
  const at = pointAtFraction(pts, f);
  const before = [], after = [];
  list.forEach(b=>{
    if(Math.hypot(b.x - at.x, b.y - at.y) < SPLIT_BEND_CLEAR) return;
    (fractionNearest(pts, b.x, b.y) < f ? before : after).push([b.x, b.y]);
  });
  // Which way the line runs through the dot: in by one side, out by the other.
  const ahead = pointAtFraction(pts, Math.min(1, f + 1 / total));
  const back = pointAtFraction(pts, Math.max(0, f - 1 / total));
  const dx = ahead.x - back.x, dy = ahead.y - back.y;
  const outSide = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : (dy >= 0 ? 'bottom' : 'top');
  const inSide = OPPOSITE_SIDE[outSide];
  const sides = Array.isArray(own.bendSides) && own.bendSides.length === 2 ? own.bendSides : null;
  const half = (bends, s1, s2)=> bends.length
    ? Object.assign({bends}, sides ? {bendSides: [s1, s2]} : {})
    : {};
  return {
    into: Object.assign(half(before, sides && sides[0], inSide), {toSide: inSide}),
    out: Object.assign(half(after, outSide, sides && sides[1]), {fromSide: outSide})
  };
}
/* After a split, the next entry picked is where its second line goes. A
   var: drawing asks it, and may before this part has run. */
var splitAiming = null;
function beginSplitBranch(id){
  if(!nodes.has(id)) return;
  splitAiming = id;
  document.body.classList.add('split-aiming');
  flashStatus('Pick the entry the new line from the split goes to');
}
function endSplitBranch(){
  splitAiming = null;
  document.body.classList.remove('split-aiming');
}
document.addEventListener('click', ev=>{
  if(!splitAiming) return;
  const dot = splitAiming;
  endSplitBranch();
  const g = ev.target && ev.target.closest && ev.target.closest('.node');
  if(!g || g.dataset.id === dot) return;
  ev.stopPropagation(); ev.preventDefault();
  connectNodes(dot, g.dataset.id);
}, true);
document.addEventListener('keydown', ev=>{ if(splitAiming && ev.key === 'Escape') endSplitBranch(); }, true);

// Removes one connection (an existing arrow) - the inverse of connectNodes.
// Drops sourceId from the target's parent list, and also drops any
// per-edge style override that was set on that connection, since it no
// longer applies to anything once the connection is gone.
/* Taking a border away takes its connectors with it.
 *
 * A connector remembers which border ring it was pulled from, and that is
 * the whole point of a multi-bordered entry: pull from the black ring and
 * the connector is black, from the grey one and it is grey. Remove that
 * ring and the connector is remembering a border that no longer exists —
 * it fell back to the outermost one and silently became a lineage of a
 * different colour, joining a line it was never drawn from. So it goes
 * with the border it belonged to, the way an entry's connectors go when
 * the entry does. Must run inside an edit that is already open. */
function dropEdgesOnMissingRings(nodeId, rings){
  const doomed = EDGE_STYLES.filter(e=>
    (baseIdOf(e.from) === nodeId && (e.fromRing || 0) >= rings) ||
    (e.to   === nodeId && (e.toRing   || 0) >= rings));
  if(!doomed.length) return 0;
  doomed.forEach(e=>{
    const found = workingEntry(e.to);
    if(found){
      const parents = resolveExplicitParents(found.entry).filter(p=> p !== e.from);
      recentreAfterLoss(found, parents);
      setField(found.entry, 'parent', parents.length === 0 ? undefined
                     : (parents.length === 1 ? parents[0] : parents));
      putEntry(found.index, found.entry, entryOpts(found.entry));
    }
    const i = EDGE_STYLES.indexOf(e);
    if(i >= 0) EDGE_STYLES.splice(i, 1);
  });
  return doomed.length;
}
/* …and every time one is taken away. A lineage leaving shortens the bar
   from one end, so its middle moves, and the entry left standing over the
   old middle has its merged arrow leaving from a point that is no longer
   the middle of anything. The same placement as a lineage arriving; with
   one lineage left there is no bar, and nothing to centre on. */
function recentreAfterLoss(found, remaining){
  const opts = entryOpts(found.entry);
  /* A lineage that leaves is no longer one of the merge's: a merge naming
     its lineages forgets it, and one left naming fewer than two is not a
     merge any more. */
  if(Array.isArray(opts.merge)){
    const kept = opts.merge.filter(id=> remaining.includes(id));
    if(kept.length >= 2) opts.merge = kept; else { delete opts.merge; delete opts.bar; }
    putEntry(found.index, found.entry, opts);
  } else if(opts.merge === true && remaining.length < 2){
    /* …and so is a merge of every lineage left with fewer than two. It
       used to stay `true` on an entry with one parent or none, drawing
       nothing — until connectors were drawn into it again, when they
       merged at once, as if the merge deleted along with its lines had
       been waiting for them (the owner's list of 24.10, evening). */
    delete opts.merge; delete opts.bar;
    putEntry(found.index, found.entry, opts);
  }
  const members = opts.merge === true ? remaining : (opts.merge || []);
  if(opts.merge && mergeShapeOk(shapeOf(found.entry)) && members.length >= 2) bringAmalgamToItsLineages(found, members);
}
/* Merging, from a connector's menu (the owner's rework, 23.10).
 *
 * Two lineages running into the same entry can be made one: they come down
 * onto one bar, and one arrow leaves it for the entry, which wears their
 * colours. Merge on a lineage that is not in a merge yet merges every
 * lineage of the entry, as an amalgam did; on one left out of a merge that
 * stands, it joins that merge. Unmerge takes one lineage out, and on the
 * merged arrow ends the merge altogether. Each is one step of undo. */
function mergeOffersFor(from, to){
  const found = workingEntry(to);
  const n = nodes.get(to);
  if(!found || !n || !mergeShapeOk(shapeOf(found.entry))) return {merge: false, unmerge: false};
  if(from === '') return {merge: false, unmerge: isMergeNode(n)};
  const parents = resolveExplicitParents(found.entry);
  if(!parents.includes(from)) return {merge: false, unmerge: false};
  const inMerge = isMergeNode(n) && mergeMembersOf(n).includes(from);
  return {merge: !inMerge && mergeFellowsOf(from, to, parents).length >= 2, unmerge: inMerge};
}
/* Which side of an entry a connector comes into, as drawn: the side of
   the box its last point is nearest. */
function edgeEntrySide(from, to){
  const n = nodes.get(to);
  const rec = drawnRoutes.get(calloutEdgeKey(from, to));
  const pts = rec && (rec.line || rec.pts);
  if(!n || !pts || !pts.length) return null;
  const q = pts[pts.length - 1];
  const d = {top: Math.abs(q.y - n.y), bottom: Math.abs(q.y - (n.y + n.h)),
             left: Math.abs(q.x - n.x), right: Math.abs(q.x - (n.x + n.w))};
  return Object.keys(d).reduce((a, b)=> d[b] < d[a] ? b : a);
}
/* The lineages a connector would merge with: only those coming into the
   same port of the entry (the owner's list of 29.10). Two lines meeting
   an entry on different sides have no bar to share, and a merge made of
   them pulled one of them round the box to reach it. Into an entry that
   is already a merge, the port is the one its arrow comes into. */
function mergeFellowsOf(from, to, parents){
  const n = nodes.get(to);
  const side = edgeEntrySide(from, to);
  if(isMergeNode(n)){
    const arrow = mergedArrowPorts.get(to);
    const at = arrow && arrow.p2 ? arrow.p2.side : edgeEntrySide('', to);
    return (!side || !at || side === at) ? mergeMembersOf(n).concat([from]) : [];
  }
  if(!side) return parents.slice();
  return parents.filter(p=> edgeEntrySide(p, to) === side);
}
function mergeEdge(from, to){
  if(!mergeOffersFor(from, to).merge) return false;
  const found = workingEntry(to);
  applyEdit(()=>{
    const opts = entryOpts(found.entry);
    const parents = resolveExplicitParents(found.entry);
    const named = Array.isArray(opts.merge) ? opts.merge.filter(id=> parents.includes(id)) : [];
    /* A merge that names its lineages takes this one in; with nothing
       standing, every lineage on this one's port merges — and, when that
       is all of them, every one drawn in later. */
    const fellows = mergeFellowsOf(from, to, parents);
    opts.merge = named.length >= 2 ? named.concat([from])
               : fellows.length === parents.length ? true : fellows;
    putEntry(found.index, found.entry, opts);
    bringAmalgamToItsLineages(found, opts.merge === true ? parents : opts.merge);
  });
  return true;
}
function unmergeEdge(from, to){
  if(!mergeOffersFor(from, to).unmerge) return false;
  const found = workingEntry(to);
  const n = nodes.get(to);
  applyEdit(()=>{
    const opts = entryOpts(found.entry);
    const kept = from === '' ? [] : mergeMembersOf(n).filter(id=> id !== from);
    if(kept.length >= 2) opts.merge = kept;
    else { delete opts.merge; delete opts.bar; }
    putEntry(found.index, found.entry, opts);
  });
  return true;
}
/* Several at once, as one step of undo — the connectors picked together
   (see edgeSelection). Each is looked up as it goes, since taking one
   parent off an entry rewrites that entry for the next. */
function deleteEdges(list){
  if(!list.every(t=> workingEntry(t.to))){ setStyleStatus('err', 'That node could not be found.'); return false; }
  /* The line into a split is what the split divides (the owner's list of
     14.12): with it gone the dot divides nothing, so it goes, and every
     line out of it with it — and of a split further along, the same. */
  list = list.slice();
  for(let k = 0; k < list.length; k++){
    const e = workingEntry(list[k].to);
    if(!e || shapeOf(e.entry) !== 'split') continue;
    splitChildrenOf(list[k].to).forEach(c=>{
      resolveExplicitParents(workingEntry(c).entry).filter(p=> baseIdOf(p) === list[k].to).forEach(p=>{
        if(!list.some(t=> t.from === p && t.to === c)) list.push({from: p, to: c});
      });
    });
  }
  applyEdit(()=>{
    list.forEach(({from: sourceId, to: targetId})=>{
      const found = workingEntry(targetId);
      if(!found) return;
      const parents = resolveExplicitParents(found.entry).filter(p=>p!==sourceId);
      recentreAfterLoss(found, parents);
      setField(found.entry, 'parent', parents.length===0 ? undefined : (parents.length===1 ? parents[0] : parents));
      putEntry(found.index, found.entry, entryOpts(found.entry));
      const idx = EDGE_STYLES.findIndex(s=>s.from===sourceId && s.to===targetId);
      if(idx>=0) EDGE_STYLES.splice(idx,1);
    });
  });
  /* A sum's result goes with its connector (the owner's list of 30.11):
     one left with fewer than two numbers to count is not a sum, and goes
     with whatever still ran into it — in the same step of undo. */
  const spent = [...new Set(list.map(t=> t.to))].filter(id=>{
    const e = workingEntry(id);
    return e && mathKindOf(entryOpts(e.entry), shapeOf(e.entry)) === 'result' && resolveExplicitParents(e.entry).length < 2;
  });
  /* …and so does a split left with nothing going on out of it (the
     owner's list of 13.12): a dot that continues no line is a dot on
     nothing, and the stretch into it a line to nowhere. */
  const bare = [...new Set(list.map(t=> baseIdOf(t.from)))].filter(id=>{
    const e = workingEntry(id);
    return e && shapeOf(e.entry) === 'split' && !splitChildrenOf(id).length;
  });
  if(spent.length || bare.length){
    const depth = undoStack.length;
    deleteNodes(spent.concat(bare));
    if(undoStack.length > depth) undoStack.pop();
  }
  return true;
}

/* The entries a split's lines go on to, as the chart now has them. */
function splitChildrenOf(id){
  return workingNodes.filter(it=> resolveExplicitParents(it).some(p=> baseIdOf(p) === id)).map(idOf);
}
/* Every end of a line on these entries' own ports, at the port it is
   drawn at, that no hand has put there (fromPort/toPort unset). */
function portsAsSeated(ids){
  const seats = resolvePorts(structEdges);
  const out = [];
  structEdges.forEach(e=>{
    const r = seats.get(e);
    if(!r) return;
    const style = edgeStyleFor(e.from, e.to);
    ['from', 'to'].forEach(which=>{
      const id = baseIdOf(e[which]), n = nodes.get(id);
      if(!ids.includes(id) || !n || !n.ports || style[which + 'Port'] != null) return;
      const at = ownPortAt(n, which === 'from' ? r.p1 : r.p2);
      if(at) out.push({from: e.from, to: e.to, which, side: at.side, port: at.port});
    });
  });
  return out;
}
// Removes a node entirely. Any other item that listed it as a parent loses
// that connection, and any per-edge style that touched it goes too.
// Deleting several at once, as one undo step: every parent link into any
// of them goes, and so does every per-edge style that touched one.
/* A connector's settings popover belongs to a connector. When either end
   of it goes, so does the popover — otherwise it stayed open, still
   titled with the entry that had just been deleted, and pressing anything
   in it wrote a fresh style row for a pair of ids where one no longer
   exists. That row is then saved into the chart and kept for good. */
function closePopoverIfTouching(ids){
  if(!currentEdgeStyleTarget) return;
  const set = ids instanceof Set ? ids : new Set(ids);
  if(set.has(baseIdOf(currentEdgeStyleTarget.from)) || set.has(currentEdgeStyleTarget.to)){
    closeEdgePopover();
  }
}
function deleteNodes(ids){
  const doomed = new Set(ids.filter(id=> workingIndex(id) !== -1));
  if(!doomed.size) return false;
  /* …and a sum left with fewer than two numbers goes with them, and so on
     down a sum counted into another (the owner's list of 30.11). */
  for(let grew = true; grew;){
    grew = false;
    workingNodes.forEach(it=>{
      if(doomed.has(idOf(it)) || mathKindOf(entryOpts(it), shapeOf(it)) !== 'result') return;
      const parents = resolveExplicitParents(it);
      if(parents.some(p=> doomed.has(baseIdOf(p))) && parents.filter(p=> !doomed.has(baseIdOf(p))).length < 2){ doomed.add(idOf(it)); grew = true; }
    });
    /* A split whose every line out goes goes with them (13.12): see
       deleteEdges. Only one that had a line among them — a chart's other
       dots are not this deletion's business. */
    workingNodes.forEach(it=>{
      const id = idOf(it);
      if(doomed.has(id) || shapeOf(it) !== 'split') return;
      const out = splitChildrenOf(id);
      if(out.length && out.every(c=> doomed.has(c))){ doomed.add(id); grew = true; return; }
      /* …and one whose line in comes from an entry that goes (14.12):
         it would divide nothing. Its lines out go with it, not on to an
         entry that is gone. */
      const into = resolveExplicitParents(it);
      if(into.length && into.every(p=> doomed.has(baseIdOf(p)))){ doomed.add(id); grew = true; }
    });
  }
  closePopoverIfTouching(doomed);
  /* A split taken away gives its lines back to the line it stood on: what
     came out of it comes from what went into it, as it always did in the
     lineage (lineageParentsOf). */
  const handedOn = (id, seen)=>{
    const e = workingNodes[workingIndex(baseIdOf(id))];
    if(!e || (shapeOf(e) || '') !== 'split' || seen.has(id)) return [id];
    seen.add(id);
    return resolveExplicitParents(e).flatMap(p=> doomed.has(baseIdOf(p)) ? handedOn(p, seen) : [p]);
  };
  applyEdit(()=>{
    workingNodes.forEach((it,idx)=>{
      if(doomed.has(idOf(it))) return;
      const parents = resolveExplicitParents(it);
      // A connector drawn again from an entry ("A~~2") goes with it too.
      const remaining = [...new Set(parents.flatMap(p=> !doomed.has(baseIdOf(p)) ? [p] : handedOn(p, new Set())
                                                          .filter(q=> !doomed.has(baseIdOf(q)) && q !== idOf(it))))];
      if(remaining.length === parents.length && remaining.every((p, i)=> p === parents[i])) return;
      const out = entryInMemory(it);
      setField(out, 'parent', remaining.length===0 ? undefined : (remaining.length===1 ? remaining[0] : remaining));
      workingNodes[idx] = out;
      recentreAfterLoss({entry: out, index: idx}, remaining);
    });
    for(let i=workingNodes.length-1;i>=0;i--){
      if(doomed.has(workingNodes[i][0])) workingNodes.splice(i,1);
    }
    for(let k=EDGE_STYLES.length-1;k>=0;k--){
      if(doomed.has(baseIdOf(EDGE_STYLES[k].from)) || doomed.has(EDGE_STYLES[k].to)) EDGE_STYLES.splice(k,1);
    }
    pruneArrayMembers(doomed);
  });
  deselect();
  return true;
}

// One entry is a set of one: the same edit, the same undo step.
function deleteNode(nodeId){
  if(workingIndex(nodeId) === -1){ setEditStatus('err', 'That node could not be found.'); return false; }
  return deleteNodes([nodeId]);
}
