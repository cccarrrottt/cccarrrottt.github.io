/* Carrying a merge's bar, and the guides and leash it is carried by:
   moved from 15-amalgam.js out of a reader's program (8.12). Lazy on the
   site. */
/* The levels a bar being carried can be lined up with, and the line that
 * says so.
 *
   Every other thing the hand carries — an entry, a corner — shows a guide
   when it comes level with something, and the bar was the one that showed
   nothing: it could only be put on the grid, and lining it up with the
   bottom of a row of entries or with the run of another merge's bar was a
   matter of squinting. It is offered the same three places an entry offers
   on the bar's own level — near edge, middle, far edge of every entry — and
   the level of every connector run and every other bar lying the same way.
   The bar's lineages and its own merged arrow are left out: they move with
   it. The level is a straight function of `lead` (the bar stands `lead`
   beyond its lineages), so a level found is turned back into a lead. */
function barGuide(st, lead){
  clearGuides();
  const rec = amalgamBars.get(st.id);
  if(!rec || typeof st.cross0 !== 'number') return null;
  const k = st.spec.k, sgn = st.spec.after ? 1 : -1;
  const at = st.cross0 + (lead - st.spec.lead) * sgn;
  const tol = GUIDE_SNAP_PX / (vs || 1);
  const len = k === 'x' ? 'w' : 'h', o = k === 'x' ? 'y' : 'x', olen = k === 'x' ? 'h' : 'w';
  let best = null;
  const offer = (v, lo, hi)=>{
    const d = v - at;
    if(Math.abs(d) > tol || (best && Math.abs(best.d) <= Math.abs(d))) return;
    const next = st.spec.lead + (v - st.cross0) * sgn;
    if(next < AMALGAM_LEAD_MIN) return;
    best = {d, v, lo, hi, lead: next};
  };
  nodes.forEach(n=>{
    if(n.id === st.id || nodeHidden(n)) return;
    [n[k], n[k] + n[len] / 2, n[k] + n[len]].forEach(v=> offer(v, n[o], n[o] + n[olen]));
  });
  amalgamBars.forEach((r, id)=>{
    if(id !== st.id && r.axis === rec.axis) offer(r.cross, r.lo, r.hi);
  });
  drawnRoutes.forEach(r=>{
    if(!r || !r.pts || r.to === st.id || r.from === st.id) return;
    routeRuns(r.pts).forEach(run=>{ if(run.axis === k) offer(run.v, run.lo, run.hi); });
  });
  if(!best) return null;
  const lo = Math.min(rec.lo, best.lo), hi = Math.max(rec.hi, best.hi);
  const flat = k === 'y';
  el('line', {class:'align-guide align-guide-line',
              x1: flat ? (lo - GUIDE_OVERHANG).toFixed(2) : best.v.toFixed(2),
              x2: flat ? (hi + GUIDE_OVERHANG).toFixed(2) : best.v.toFixed(2),
              y1: flat ? best.v.toFixed(2) : (lo - GUIDE_OVERHANG).toFixed(2),
              y2: flat ? best.v.toFixed(2) : (hi + GUIDE_OVERHANG).toFixed(2)}, guideLayer);
  return best;
}
/* The parent's leash along its bar, taken when the drag starts.
 *
 * A parent carried along the bar stays between the lineages either side of
 * it: past a neighbour the lineages would cross and the colours the bar is
 * divided into would change hands. The two at the ends are free outward —
 * they are what sets the bar's length. Two
 * parents that really are meant to change places are swapped with the
 * button that appears when both are selected (see the swap below). The
 * junction the merged arrow leaves from is not a neighbour; a lineage may
 * pass over it. */
function barLeashFor(id, originCentre){
  const out = [];
  amalgamsFedBy(id).forEach(b=>{
    const bar = amalgamBars.get(b.id);
    const list = (bar.landings || []).slice().sort((a, c)=> a.at - c.at);
    const i = list.findIndex(l=> l.from === id);
    if(i < 0) return;
    const centre = bar.axis === 'x' ? originCentre.x : originCentre.y;
    /* The lineages at the two ends are what the bar's length IS, so they
       may go outward as far as they like; only a neighbour stops a
       lineage, and only at the least room two landings need. */
    const lo = i > 0 ? list[i-1].at + AMALGAM_PITCH : -Infinity;
    const hi = i < list.length - 1 ? list[i+1].at - AMALGAM_PITCH : Infinity;
    out.push({amalgam: b.id, axis: bar.axis, portOff: list[i].port - centre,
              span: {lo: bar.lo, hi: bar.hi},
              lo: Math.min(lo, list[i].at), hi: Math.max(hi, list[i].at)});
  });
  return out;
}
/* The places are the bar divided evenly, from its middle outward.
 *
 * A merge of n lineages has n even slots across its bar — the positions
 * the lineages would stand at if they were spaced out evenly — and they
 * are laid out symmetrically about the middle, so the division is the
 * same on both sides. With an odd number of lineages one slot IS the
 * middle; with an even number the middle falls between two, and is
 * offered as a place of its own. The amalgam, which stands under the bar
 * rather than on it, is also offered each lineage where it actually lands.
 *
 * `span` fixes the ends the division is made between; a parent carried
 * along its bar measures from where the bar was when it was picked up,
 * since the bar grows and shrinks under it as it goes. */
function barPlacesFor(barRec, _carried, withLandings, span){
  const all = (barRec.landings || []).map(l=> l.at).sort((a, b)=> a - b);
  const n = all.length;
  if(n < 2) return [];
  const lo = span ? span.lo : all[0], hi = span ? span.hi : all[n - 1];
  const mid = (lo + hi) / 2, step = (hi - lo) / (n - 1);
  const places = [];
  const put = (at, kind)=>{
    const same = places.find(p=> Math.abs(p.at - at) < 1);
    if(same){ if(kind === 'mid') same.kind = 'mid'; return; }
    places.push({at, kind});
  };
  put(mid, 'mid');
  for(let i = 0; i < n; i++){
    const off = (i - (n - 1) / 2) * step;
    put(mid + off, Math.abs(off) < 1e-6 ? 'mid' : 'slot');
  }
  if(withLandings) all.forEach(at=> put(at, 'lineage'));
  // `_carried` names the parent in the hand. It is not left out: every
  // slot, its own included, is somewhere it may be put.
  return places.sort((a, b)=> a.at - b.at);
}
/* What a single carried entry can line up with on a bar, if anything:
   the bar, the places on it, and which point of the entry is being placed
   — its middle for the amalgam, its port for a parent. */
function barTargetsFor(st){
  if(!st || !st.members || st.members.length !== 1) return [];
  const m = st.members[0], n = m.node;
  if(!n) return [];
  const out = [];
  const own = amalgamBars.get(m.id);
  if(own && isMergeNode(n)){
    out.push({bar: own, places: barPlacesFor(own, null, true), portOff: 0});
  }
  amalgamsFedBy(m.id).forEach(b=>{
    const bar = amalgamBars.get(b.id);
    const mine = (bar.landings || []).find(l=> l.from === m.id);
    if(!mine) return;
    const leash = st.barLeash && st.barLeash.find(l=> l.amalgam === b.id);
    out.push({bar, places: barPlacesFor(bar, m.id, false, leash ? leash.span : null),
              portOff: leash ? leash.portOff : 0});
  });
  return out;
}
/* A picked bar is lit the way a picked connector is — the same glow
   (.edge-picked), round the bar and nothing else. It used to wear a halo
   of its own, a wide band of accent under the line, which read as some
   other kind of picked from every line beside it.

   The glow cannot go on the lineages' own paths: each one is the line
   coming down AND its stretch of the bar, so lighting it lit the whole
   lineage. Each stretch is traced again under the chart in paper, the
   lineage's own weight, and the glow is that tracing's shadow: the paper
   is lost against the page, the stretch drawn over it hides the rest,
   and what shows is the glow — along waves and through dashes as the
   stretch itself goes. */
function paintBarFocus(id){
  const rec = amalgamBars.get(id);
  (rec && rec.pieces || []).forEach(p=>{
    const sel = `.edge.amalgam-member[data-from="${CSS.escape(p.from)}"][data-to="${CSS.escape(id)}"]:not(.dbl-inner)`;
    const line = edgeLayer.querySelector(sel);
    const w = line ? getComputedStyle(line).strokeWidth : '';
    const glow = el('path', {class:'amalgam-bar-focus', d: p.d, 'data-amalgam': id}, edgeLayer);
    if(w) glow.style.strokeWidth = w;
    edgeLayer.insertBefore(glow, edgeLayer.firstChild);
  });
  arrowLayer.querySelectorAll(`.bar-end[data-to="${CSS.escape(id)}"]`).forEach(g=> g.classList.add('bar-picked'));
}
function swapParents(ids){
  if(!ids || ids.length !== 2) return;
  const [a, b] = ids.map(id=> nodes.get(id));
  if(!a || !b) return;
  const ca = {x: a.x + a.w/2, y: a.y + a.h/2}, cb = {x: b.x + b.w/2, y: b.y + b.h/2};
  applyEdit(()=>{
    [[a, cb], [b, ca]].forEach(([n, c])=>{
      const found = workingEntry(n.id);
      if(!found) return;
      const opts = entryOpts(found.entry);
      const x = c.x - n.w/2, y = c.y - n.h/2;
      opts.pos = [+(x + (n.growShiftX || 0)).toFixed(2), +(y + (n.growShift || 0)).toFixed(2)];
      putEntry(found.index, found.entry, opts);
    });
  });
  setSelection(ids, ids[0]);
}
function applyBarLeash(st, offX, offY){
  if(!st || !st.barLeash || !st.barLeash.length || st.members.length !== 1) return null;
  const m = st.members[0], n = m.node;
  let x = offX, y = offY, held = false;
  st.barLeash.forEach(l=>{
    const along = l.axis === 'x';
    const centre = along ? m.originX + x + n.w/2 : m.originY + y + n.h/2;
    const port = centre + l.portOff;
    const kept = Math.max(l.lo, Math.min(l.hi, port));
    if(Math.abs(kept - port) < 1e-6) return;
    held = true;
    if(along) x += kept - port; else y += kept - port;
  });
  return held ? {x, y} : null;
}
function beginBarDrag(ev, id){
  if(ev.button !== 0 || readOnlyView) return;
  ev.stopPropagation();
  ev.preventDefault();
  closeStyleBar();
  const spec = barSpecFor(id);
  if(!spec) return;
  const b = nodes.get(id);
  const rec = amalgamBars.get(id);
  amalgamBarDrag = {id, spec, had: !!(b && b.bar), x0: ev.clientX, y0: ev.clientY,
                    grab: clientToWorld(ev.clientX, ev.clientY),
                    moved: false, before: null, lead: spec.lead,
                    cross0: rec ? rec.cross : null};
}
