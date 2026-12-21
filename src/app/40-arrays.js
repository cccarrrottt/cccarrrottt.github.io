/* Arrays: a border round several entries. An array is an entry (shape 'array')
   whose box is worked out: the smallest holding every entry in opts.members,
   with their outer borders and tabs. */
function isArrayNode(n){ return !!n && (n.shape || '') === 'array'; }
/* The gap between members and the frame is TEE_GAP, one clearance for the whole
   chart. */
function arrayPad(a){ return 2.5 + borderHalfOf(a); }
/* The four hatchings an array's ground may take; entries have none. */
function arrayHatches(){ return ['diag-r', 'diag-l', 'vert', 'horiz']; }
function arrayMembersOf(opts){
  const list = opts && Array.isArray(opts.members) ? opts.members : [];
  return [...new Set(list.filter(id=> typeof id === 'string' && id))];
}
/* The members as the model holds them, without ids naming nothing, the array
   itself, or a cycle. Asked once, when the model is built. */
function settleArrayMembers(){
  nodes.forEach(n=>{
    if(!isArrayNode(n)) return;
    n.members = (n.members || []).filter(id=> id !== n.id && nodes.has(id));
  });
  const holds = (a, target, seen)=>{
    if(seen.has(a.id)) return false;
    seen.add(a.id);
    return a.members.some(id=>{
      if(id === target) return true;
      const m = nodes.get(id);
      return isArrayNode(m) && holds(m, target, seen);
    });
  };
  nodes.forEach(n=>{
    if(!isArrayNode(n)) return;
    n.members = n.members.filter(id=>{
      const m = nodes.get(id);
      return !(isArrayNode(m) && holds(m, n.id, new Set()));
    });
  });
}
// How many arrays deep this one goes: 0 holds only entries.
function arrayDepth(a, seen){
  seen = seen || new Set();
  if(seen.has(a.id)) return 0;
  seen.add(a.id);
  let d = 0;
  (a.members || []).forEach(id=>{
    const m = nodes.get(id);
    if(isArrayNode(m)) d = Math.max(d, 1 + arrayDepth(m, seen));
  });
  return d;
}
// Every array, innermost first — the order they have to be fitted in.
function arraysInFitOrder(){
  return [...nodes.values()].filter(isArrayNode)
    .map(a=> ({a, d: arrayDepth(a)}))
    .sort((p, q)=> p.d - q.d)
    .map(p=> p.a);
}
/* Every entry an array holds, through the arrays inside it too. */
function arrayMembersDeep(a, out){
  out = out || new Set();
  (a.members || []).forEach(id=>{
    if(out.has(id)) return;
    out.add(id);
    const m = nodes.get(id);
    if(isArrayNode(m)) arrayMembersDeep(m, out);
  });
  return out;
}
/* The arrays that hold any of these entries, however far out. */
function arraysHolding(ids){
  const want = new Set(ids);
  const out = new Set();
  let grew = true;
  while(grew){
    grew = false;
    nodes.forEach(a=>{
      if(!isArrayNode(a) || out.has(a.id)) return;
      if(a.members.some(id=> want.has(id) || out.has(id))){ out.add(a.id); grew = true; }
    });
  }
  return out;
}
/* A selection with its arrays opened up: carrying, copying or cutting an
   array means its members too, or the frame would leave without what it
   frames. */
function withArrayMembers(ids){
  const out = new Set(ids);
  ids.forEach(id=>{
    const n = nodes.get(id);
    if(isArrayNode(n)) arrayMembersDeep(n).forEach(m=> out.add(m));
  });
  return [...out];
}
/* How far past its box an entry's drawing reaches (outer rings, ripple, second
   rail, tabs), so the frame clears it. */
function outerReachOf(m){
  const side = (ringCountOf(m) - 1) * ringStepFor(m) + borderHalfOf(m);
  return {side, top: side + tabReachOf(m)};
}
/* Where the array stands, from its members as drawn (and nested arrays fitted).
   With no member left, it is not drawn. */
function fitArray(a){
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  (a.members || []).forEach(id=>{
    const m = nodes.get(id);
    if(!m || (isArrayNode(m) && !m.fitted)) return;
    const r = outerReachOf(m);
    x0 = Math.min(x0, m.x - r.side); y0 = Math.min(y0, m.y - r.top);
    x1 = Math.max(x1, m.x + m.w + r.side); y1 = Math.max(y1, m.y + m.h + r.side);
  });
  a.fitted = Number.isFinite(x0);
  if(!a.fitted) return false;
  const pad = arrayPad(a);
  a.x = round2(x0 - pad); a.y = round2(y0 - pad);
  a.w = round2(x1 - x0 + pad * 2); a.h = round2(y1 - y0 + pad * 2);
  a.size = {w: a.w, h: a.h};
  return true;
}
/* An array is hidden when everything in it is: a frame round nothing
   that is shown says nothing. */
function arrayHidden(a){
  const ms = a.members || [];
  return !ms.length || ms.every(id=>{ const m = nodes.get(id); return !m || nodeHidden(m); });
}
/* The hatching as a pattern in the array's colour, half see-through; no ground
   under it. */
function arrayHatchPaint(a, colour){
  if(!a.hatch) return null;
  const id = defId('hatch-', a.id);
  const S = 7;
  const turn = a.hatch === 'diag-r' ? 45 : a.hatch === 'diag-l' ? -45 : 0;
  const p = el('pattern', {id, patternUnits:'userSpaceOnUse', width:S, height:S,
                           patternTransform: turn ? `rotate(${turn})` : ''}, nodeDefs);
  el('path', {d: a.hatch === 'horiz' ? `M0,${S/2} H${S}` : `M${S/2},0 V${S}`,
              stroke: colour, 'stroke-width': 1, 'stroke-opacity': 0.5, fill:'none'}, p);
  return `url(#${id})`;
}
/* The hatching stops at every entry over it, borders included
   (arrayHatchHoles). */
function arrayHatchHoles(a){
  const x0 = a.x - 2, y0 = a.y - 2, x1 = a.x + a.w + 2, y1 = a.y + a.h + 2;
  const over = [];
  nodes.forEach(m=>{
    if(m === a || isArrayNode(m) || nodeFigure(m)) return;
    if(m.x > x1 || m.y - 20 > y1 || m.x + m.w < x0 || m.y + m.h < y0) return;
    over.push(m);
  });
  if(!over.length) return null;
  const id = defId('hatch-holes-', a.id);
  const mask = el('mask', {id, maskUnits:'userSpaceOnUse', x: x0, y: y0, width: x1 - x0, height: y1 - y0}, nodeDefs);
  el('rect', {x: x0, y: y0, width: x1 - x0, height: y1 - y0, fill:'#fff'}, mask);
  /* A hair past the outermost ring's outer edge. */
  const clear = 1;
  over.forEach(m=>{
    const out = outerReachOf(m).side + clear;
    if(isRoundShape(m)){
      el('ellipse', {cx: m.x + m.w/2, cy: m.y + m.h/2, rx: m.w/2 + out, ry: m.h/2 + out, fill:'#000', class:'hatch-hole', 'data-hole': m.id}, mask);
    } else {
      const corner = hasSquareCorners(m) ? 0 : (m.cornerAt == null ? 5 : m.cornerAt) + out;
      /* …but a side at the array's own gap is cut through to the frame, so no
         stubs remain in that band. */
      const gap = arrayPad(a) + outerReachOf(m).side + 1;
      const l = m.x - a.x <= gap ? a.x - 2 : m.x - out;
      const t = m.y - a.y <= gap ? a.y - 2 : m.y - out;
      const r = a.x + a.w - (m.x + m.w) <= gap ? a.x + a.w + 2 : m.x + m.w + out;
      const b = a.y + a.h - (m.y + m.h) <= gap ? a.y + a.h + 2 : m.y + m.h + out;
      /* An entry just under the array is let in for its tabs only; an empty
         rect is skipped. */
      if(r > l && b > t) el('rect', {x: l, y: t, width: r - l, height: b - t,
                  rx: corner, fill:'#000', class:'hatch-hole', 'data-hole': m.id}, mask);
    }
    // …and under the tabs it stands on its top edge, which are its border too.
    (m.tabHoles || []).forEach(t=> el('rect', {x: t.x - clear, y: t.y - clear, width: t.w + clear*2, height: t.h + clear,
                                               rx: t.r + clear, fill:'#000', class:'hatch-hole', 'data-hole': m.id}, mask));
  });
  return `url(#${id})`;
}
/* Whether a pass that draws the arrays again leaves this one as it
   stands (refitArraysForDrag). */
function arrayKept(opts, id){ return !!(opts && opts.keep && opts.keep.has(id)); }

/* Making one: round whatever is picked, two entries or more. The new
   array is selected, so the bar for its look is a pointer away. */
function makeArrayOfSelection(){
  if(readOnlyView) return null;
  const ids = (multiSelection.size > 1 ? [...multiSelection] : [])
    .filter(id=> nodes.has(id));
  if(ids.length < 2){
    setSaveState('ok', 'Pick two entries or more to put them in an array');
    setTimeout(refreshSaveUI, 1600);
    return null;
  }
  const id = newEntryId(new Set(workingNodes.map(it=> idOf(it))));
  applyEdit(()=> workingNodes.push(newEntry({id, label: '', shape: 'array'}, {members: ids})));
  selectNode(id);
  paintMultiSelection();
  return id;
}
/* Taking an array apart: the frame goes, everything in it stays. Every
   array picked, or failing that the arrays round the picked entries. */
function ungroupSelection(){
  if(readOnlyView) return false;
  const picked = (multiSelection.size ? [...multiSelection] : selectedId ? [selectedId] : [])
    .filter(id=> nodes.has(id));
  let doomed = picked.filter(id=> isArrayNode(nodes.get(id)));
  if(!doomed.length){
    doomed = [...nodes.values()].filter(a=> isArrayNode(a) && a.members.some(id=> picked.includes(id)))
      .map(a=> a.id);
  }
  if(!doomed.length) return false;
  return deleteNodes(doomed);
}
/* After a deletion, members leave their arrays; an emptied array goes, and so
   may its parent. Within the deletion's undo step. */
function pruneArrayMembers(doomed){
  const gone = new Set(doomed);
  let changed = true;
  while(changed){
    changed = false;
    for(let i = workingNodes.length - 1; i >= 0; i--){
      const it = workingNodes[i];
      if(!it || shapeOf(it) !== 'array' || gone.has(idOf(it))) continue;
      const opts = (optsOf(it) || {});
      const before = arrayMembersOf(opts);
      const kept = before.filter(id=> !gone.has(id));
      if(kept.length === before.length) continue;
      if(!kept.length){
        gone.add(idOf(it));
        workingNodes.splice(i, 1);
        for(let k = EDGE_STYLES.length - 1; k >= 0; k--){
          if(EDGE_STYLES[k].from === idOf(it) || EDGE_STYLES[k].to === idOf(it)) EDGE_STYLES.splice(k, 1);
        }
        workingNodes.forEach(o=>{
          const ps = resolveExplicitParents(o);
          if(!ps.includes(idOf(it))) return;
          const rest = ps.filter(p=> p !== idOf(it));
          o[2] = rest.length === 0 ? undefined : rest.length === 1 ? rest[0] : rest;
        });
      } else {
        setField(it, 'opts', Object.assign({}, opts, {members: kept}));
      }
      changed = true;
    }
  }
}
