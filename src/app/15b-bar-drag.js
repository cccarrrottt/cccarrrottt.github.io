/* Carrying a merge's bar, and the guides and leash it is carried by:
   moved from 15-amalgam.js out of a reader's program (8.12). Lazy on the
   site. */
/* Levels a carried bar can line up with, and the guide that shows it, as for an
   entry or a corner. */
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
/* A parent carried along its bar stays between its neighbours' lineages, so
   colours never change hands; the two at the ends are free outward. */
function barLeashFor(id, originCentre){
  const out = [];
  amalgamsFedBy(id).forEach(b=>{
    const bar = amalgamBars.get(b.id);
    const list = (bar.landings || []).slice().sort((a, c)=> a.at - c.at);
    const i = list.findIndex(l=> l.from === id);
    if(i < 0) return;
    const centre = bar.axis === 'x' ? originCentre.x : originCentre.y;
    /* The end lineages set the bar's length, so only a neighbour stops a
       lineage, at the least room two landings need. */
    const lo = i > 0 ? list[i-1].at + AMALGAM_PITCH : -Infinity;
    const hi = i < list.length - 1 ? list[i+1].at - AMALGAM_PITCH : Infinity;
    out.push({amalgam: b.id, axis: bar.axis, portOff: list[i].port - centre,
              span: {lo: bar.lo, hi: bar.hi},
              lo: Math.min(lo, list[i].at), hi: Math.max(hi, list[i].at)});
  });
  return out;
}
/* The places are the bar divided evenly, symmetric about its middle: the slots
   the lineages would take spaced out evenly. */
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
/* What a single carried entry can line up with on a bar: the bar, its places,
   and the point being placed (the amalgam's middle, a parent's port). */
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
/* A picked bar glows like a picked connector (.edge-picked), on a trace of the
   bar alone, since the lineages' own paths also run off it. */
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
