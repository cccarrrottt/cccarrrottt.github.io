/* AMALGAM_PITCH: the least room between two lineages' landings — two corner
   radii and a little over, so the turn onto the bar never squares off. */
/* AMALGAM_GAP: the closest the bar may come to its entry — the merged arrow's
   head, its bead and a little shaft (amalgamGeometry). */
const AMALGAM_GAP = 18, AMALGAM_LEAD = 34, AMALGAM_PITCH = 2 * 6 + 3;
/* Where each merge's bar last ran, in chart coordinates (drawAmalgam); read by
   a drag centring the entry on its bar. */
const amalgamBars = new Map();
/* The bar a click holds, and the drag carrying one. Declared here because the
   first drawing already asks. */
let amalgamBarFocus = null;
let amalgamBarDrag = null;
/* How far a lineage runs straight before the bar: two corner radii and a
   little, so its bend always has room. */
const AMALGAM_APPROACH = EDGE_CORNER_R * 2 + 4;
/* …and the least it is squeezed to while the bar gives way in whole steps
   (amalgamGeometry). Closer, the bar settles between lineages and entry. */
const AMALGAM_SQUEEZE = EDGE_CORNER_R + 2;
/* Joint beads and the junction are the size of a callout's point and a split's
   dot, so all points on the chart read alike. */
const AMALGAM_JOINT_R = LEADER_DOT_R;
const AMALGAM_BEAD_R = LEADER_DOT_R;
/* Closer than this, a held bar leaves no room for the merged arrow's head and
   bead (drawAmalgam steps the foot aside). */
const AMALGAM_CROWDED = ARROW_LEN + AMALGAM_BEAD_R + 0.5;
/* How close two beads may come before they stop reading as two marks. */
const AMALGAM_BEAD_CLEAR = 13;

/* Connectors drawn as part of a merge, rebuilt every redraw; the style popover
   greys their arrowhead toggles, since the merge owns the one arrow. */
const amalgamMemberKeys = new Set();
// One place builds the key, so the two ends can never drift apart.
function edgePairKey(from, to){ return from + '\u0000' + to; }
function isAmalgamMember(from, to){ return amalgamMemberKeys.has(edgePairKey(from, to)); }
/* The merged arrow out of a bar into its amalgam: named by an empty `from` and
   the amalgam it feeds. */
function isMergedArrow(from, to){
  if(from !== '') return false;
  return isMergeNode(nodes.get(to));
}
/* Either piece of a merge, the arrow or a lineage: the merge decides their
   route and ends, so neither has bends or arrowheads of its own. */
function isMergePart(from, to){ return isAmalgamMember(from, to) || isMergedArrow(from, to); }

/* The colour of one border ring of an entry — what the port on that ring
   is drawn in, and so what a connector leaving it inherits. */
function portRingColor(node, ring){
  if(!node) return null;
  /* A split's port is the colour its line arrives in, recomputed every pass, so
     lines out of it follow recolouring upstream. */
  if(isSplitNode(node) && node.parents && node.parents.length){
    const c = splitArriving(node);
    if(c) return c;
  }
  if(node.colors && node.colors.length) return node.colors[ring || 0] || node.colors[0];
  return node.color || null;
}
/* The colour a connector arrives in and leaves in, as drawn: a gradient's last
   and first, its own colour, or its port's. */
function edgeEndColor(from, to, end){
  const inks = edgeInks(from, to);
  return end === 'in' ? inks[0] : inks[inks.length - 1];
}
/* Every colour a connector is drawn in, in order: its own gradient or colour,
   else what it leaves: a merge's colours from a merge, a ring's from anything
   else. `inkDepth` guards against merges that feed each other. */
var inkDepth = 0;   // var: read while the first chart is drawn
function edgeInks(from, to, style){
  style = style || edgeStyleFor(from, to);
  if(style.gradient && style.gradient.length) return style.gradient.slice();
  if(style.colorFixed && style.color) return [style.color];
  const a = nodes.get(from);
  if(a && mergePainted(a) && (inkDepth || 0) < 16){
    inkDepth = (inkDepth || 0) + 1;
    try{
      const cs = amalgamInheritedColors(a).filter(Boolean);
      if(cs.length > 1) return cs;
    } finally { inkDepth--; }
  }
  return [portRingColor(a, style.fromRing) || style.color || null];
}
/* The colour a split's line arrives in, following a chain of splits back;
   `depth` guards against loops. */
var splitDepth = 0;   // var: the first chart is drawn before this part runs
function splitArriving(n){
  const depth = splitDepth || 0;
  if(depth > 64) return null;
  splitDepth = depth + 1;
  try{ return edgeEndColor(n.parents[0], n.id, 'out'); }
  finally{ splitDepth = depth; }
}
/* A split's dot paint: the arriving colour and the leaving colours left to
   right; one colour when all are the same. */
function splitInks(n){
  const own = (n.colors && n.colors.length) ? n.colors[0] : null;
  const into = (n.parents && n.parents.length) ? splitArriving(n) : null;
  const outs = (n.children || []).map(id=> nodes.get(id)).filter(Boolean)
    .sort((p, q)=> (p.x + p.w/2) - (q.x + q.w/2))
    .map(c=> edgeEndColor(n.id, c.id, 'in')).filter(Boolean);
  const all = [into || own].concat(outs).filter(Boolean);
  const out = [];
  all.forEach(c=>{ if(out[out.length - 1] !== c) out.push(c); });
  return out.length ? out : [own || 'var(--ink)'];
}
/* After the lines are drawn: a split's dot takes its arriving colour, and each
   line leaving in another colour tints it from the side it joins. */
function paintSplitDots(){
  edgeLayer && document.querySelectorAll('.node.node-split').forEach(g=>{
    const n = nodes.get(g.dataset.id), dot = g.querySelector(':scope > .bio-ring');
    if(!n || !dot) return;
    g.querySelectorAll(':scope > .split-tint').forEach(t=> t.remove());
    const cx = n.x + n.w / 2, cy = n.y + n.h / 2, r = Math.max(1, n.w / 2);
    const side = (pts)=>{
      const q = pts.find(p=> Math.hypot(p.x - cx, p.y - cy) > r * 0.6);
      if(!q) return null;
      const d = Math.hypot(q.x - cx, q.y - cy);
      return {x: cx + (q.x - cx) / d * r, y: cy + (q.y - cy) / d * r};
    };
    const own = (n.colors && n.colors.length) ? n.colors[0] : null;
    const base = solidInk(((n.parents && n.parents.length) ? splitArriving(n) : null) || own || splitInks(n)[0]);
    /* One disc of colour, no rim: its radius takes in the rim it was drawn
       with (the stylesheet's 2 unless the drawing set its own), so the tints
       below cover all of it and no edge of the arriving colour shows. */
    const reach = r + (parseFloat(dot.style.strokeWidth) || 2) / 2;
    dot.setAttribute('r', reach.toFixed(2));
    dot.style.fill = base;
    dot.style.stroke = 'none';
    const joins = (n.children || []).map(id=>{
      const route = drawnRoutes.get(calloutEdgeKey(n.id, id));
      return {ink: solidInk(edgeEndColor(n.id, id, 'in')), at: route && route.pts ? side(route.pts) : null};
    }).filter((j, i, all)=> j.ink && j.at && !all.slice(i + 1).some(k=> k.at && Math.hypot(k.at.x - j.at.x, k.at.y - j.at.y) < r * 0.5));
    let last = dot;
    joins.forEach((j, i)=>{
      if(j.ink === base) return;
      const gid = defId('split-tint-', n.id + ':' + i);
      const grad = el('radialGradient', {id: gid, gradientUnits: 'userSpaceOnUse',
                                         cx: j.at.x.toFixed(2), cy: j.at.y.toFixed(2), r: (reach * 1.6).toFixed(2)}, edgeDefs);
      el('stop', {offset: '25%', 'stop-color': j.ink}, grad);
      el('stop', {offset: '100%', 'stop-color': j.ink, 'stop-opacity': '0'}, grad);
      const t = el('circle', {class: 'split-tint', cx: cx.toFixed(2), cy: cy.toFixed(2),
                              r: reach.toFixed(2), style: `fill:url(#${gid});stroke:none;pointer-events:none;`}, g);
      g.insertBefore(t, last.nextSibling);
      last = t;
    });
  });
}
/* An amalgam's colours, one per lineage in bar order; while not yet a merge,
   the entry's own. */
function amalgamInheritedColors(n){
  const parents = mergeMembersOf(n).map(id=> nodes.get(id)).filter(Boolean);
  if(parents.length < 2) return (n.colors && n.colors.length) ? n.colors : [n.color];
  return parents
    .slice()
    .sort((p, q)=> (p.x + p.w/2) - (q.x + q.w/2) || (p.y + p.h/2) - (q.y + q.h/2))
    .flatMap(p=> amalgamMemberColors({from: p.id, to: n.id}))
    .filter((c, i, all)=> c !== all[i - 1]);
}
function amalgamMemberColor(e){
  /* A lineage brings the colour it ARRIVES in: the end that runs along the
     bar and into the merge. */
  const inks = edgeInks(e.from, e.to);
  return inks[inks.length - 1] || '#20242b';
}

/* Every colour a lineage carries, its gradient's in order, so the merge goes on
   in all of them. */
/* A lineage's paint: a gradient when it carries more than one colour. */
function lineagePaint(e, style, pts, color){
  const inks = edgeInks(e.from, e.to, style);
  return inks.length > 1 ? makeEdgeGradient(inks, pts) : color;
}
function amalgamMemberColors(e){
  const inks = edgeInks(e.from, e.to);
  return inks.length > 1 ? inks : [amalgamMemberColor(e)];
}
function mergedInks(list){ return list.flatMap(amalgamMemberColors).filter((c, i, all)=> c !== all[i - 1]); }

/* Where a merge's bar hangs and which way it runs, from the entry and lineages
   alone, so it can be asked before ports are assigned. */
function amalgamGeometry(list, ports){
  const b = nodes.get(list[0].to);
  if(!b) return null;
  const rec0 = ports.get(list[0]);
  if(!rec0) return null;
  const ring = rec0.toRing || 0;
  /* One side for the whole merge: the one most lineages chose. */
  const sideVotes = new Map();
  list.forEach(e=>{
    const r = ports.get(e);
    if(!r || !r.toSide) return;
    sideVotes.set(r.toSide, (sideVotes.get(r.toSide) || 0) + 1);
  });
  let side = rec0.toSide;
  let best = -1;
  SIDES.forEach(sName=>{
    const v = sideVotes.get(sName) || 0;
    if(v > best){ best = v; side = sName; }
  });
  /* …unless entry and lineages plainly say which way the bar runs and which
     side it is on. */
  const pnodes = list.map(e=> nodes.get(e.from)).filter(Boolean);
  const byHand = list.some(e=> SIDES.includes(edgeStyleFor(e.from, e.to).toSide));
  /* A bar put somewhere by hand (fixAmalgamBars) says its own axis, side and
     distance; the entry has no say. */
  const fixed = b.bar || null;
  let resting = null;
  const span = (k, len)=> ({lo: Math.min(...pnodes.map(p=> p[k])),
                            hi: Math.max(...pnodes.map(p=> p[k] + p[len])),
                            mid: pnodes.reduce((t, p)=> t + p[k] + p[len]/2, 0) / pnodes.length});
  const sx = pnodes.length ? span('x', 'w') : null, sy = pnodes.length ? span('y', 'h') : null;
  /* A carried bar is honoured even where a lineage's side was set by hand: the
     side is about leaving the lineage's entry, the bar's place is separate. */
  if(pnodes.length && (!byHand || fixed)){
    const gapX = Math.max(b.x - sx.hi, sx.lo - (b.x + b.w));
    const gapY = Math.max(b.y - sy.hi, sy.lo - (b.y + b.h));
    /* Clear on one axis only, the bar crosses that one; clear on both, it runs
       the way the lineages are spread. */
    const spreadX = Math.max(...pnodes.map(p=> p.x + p.w/2)) - Math.min(...pnodes.map(p=> p.x + p.w/2));
    const spreadY = Math.max(...pnodes.map(p=> p.y + p.h/2)) - Math.min(...pnodes.map(p=> p.y + p.h/2));
    let k = null;
    if(gapX > 0 && gapY > 0) k = spreadX >= spreadY ? 'y' : 'x';
    else if(gapX > 0) k = 'x';
    else if(gapY > 0) k = 'y';
    /* …and never a bar the lineages would have to reach through one another: it
       runs across them only while they stand side by side along it. */
    const queued = (kk)=>{
      const lo = kk === 'x' ? 'y' : 'x', len = kk === 'x' ? 'h' : 'w';
      const iv = pnodes.map(p=> [p[lo], p[lo] + p[len]]).sort((u, v)=> u[0] - v[0]);
      return iv.some((u, i)=> i && u[0] < iv[i-1][1]);
    };
    if(!k && gapX <= 0 && gapY <= 0){
      const kv = sideIsVertical(side) ? 'y' : 'x';
      if(queued(kv) && !queued(kv === 'x' ? 'y' : 'x')) k = kv === 'x' ? 'y' : 'x';
    } else if(k && queued(k) && !queued(k === 'x' ? 'y' : 'x')) k = k === 'x' ? 'y' : 'x';
    if(fixed) k = fixed.k;
    if(k){
      const sp = k === 'x' ? sx : sy, len = k === 'x' ? 'w' : 'h';
      const centre = b[k] + b[len]/2;
      const after = fixed ? fixed.after : centre >= sp.mid;
      const lead = fixed ? fixed.lead : AMALGAM_LEAD;
      const at = after ? sp.hi + lead : sp.lo - lead;
      /* Short of its resting place, the entry is across the bar's line and the
         bar is laid beyond it — but only where no lineage stands straight
         behind the entry. */
      const o = k === 'x' ? 'y' : 'x', olen = k === 'x' ? 'h' : 'w';
      const behind = pnodes.some(p=> p[o] < b[o] + b[olen] && p[o] + p[olen] > b[o]);
      /* An unheld bar rests a LEAD beyond the lineages while there is room and
         gives way to a nearer entry; so an entry clear of its lineages is past
         the bar. */
      const nearEdge = after ? b[k] : b[k] + b[len];
      const clear = after ? nearEdge > sp.hi : nearEdge < sp.lo;
      const past = (!fixed && clear) || (after ? centre >= at : centre < at);
      /* A held bar does not move; the entry faces it from whichever side it is
         on. */
      /* …and, held, it keeps the face it was set to: carried across, the arrow
         goes round to it. */
      /* A sum's result carried clear across the bar is met from its own side:
         the operator is where the line turns, so nothing goes round. */
      const across = fixed && b.math === 'result' && !(b[k] < at && b[k] + b[len] > at);
      const facing = across ? centre >= at
        : fixed ? (typeof fixed.faces === 'boolean' ? fixed.faces : after) : behind ? after : (past === after);
      side = k === 'x' ? (facing ? 'left' : 'right')
                       : (facing ? 'top' : 'bottom');
      resting = {at, k, after, lead, fixed: !!fixed, spLo: sp.lo, spHi: sp.hi, clear,
                 towards: (SIDE_NORMAL[side][k] < 0) === after};
    }
  }
  const nrm = SIDE_NORMAL[side] || {x:0, y:-1};
  // The bar runs along the side, so its axis is the side's own direction.
  const ux = sideIsVertical(side) ? 1 : 0;
  const uy = sideIsVertical(side) ? 0 : 1;
  // The single port everything funnels into: the middle of that edge.
  const port = portOnSide(b, side, 0, 1, ring);
  let nearest = Infinity;
  let towards = true;
  if(resting){
    /* Distance to the resting place and to the lineages beyond. With the entry
       carried past the bar, there is nothing to squeeze. */
    nearest = (resting.at - port[resting.k]) * nrm[resting.k] + AMALGAM_LEAD;
    towards = resting.towards;
  } else list.forEach(e=>{
    const sN = nodes.get(e.from);
    if(!sN) return;
    [[sN.x, sN.y], [sN.x+sN.w, sN.y], [sN.x, sN.y+sN.h], [sN.x+sN.w, sN.y+sN.h]]
      .forEach(([px, py])=>{
        const d = (px - port.x) * nrm.x + (py - port.y) * nrm.y;
        if(d < nearest) nearest = d;
      });
  });
  /* The bar hangs from the lineages, AMALGAM_LEAD below the lowest of them; the
     entry's position does not set it. */
  /* …and when the entry is close enough that the floor takes over, the bar
     gives way in whole grid steps from where it rests. */
  const rest = Number.isFinite(nearest) ? nearest - AMALGAM_LEAD : AMALGAM_GAP;
  let barDist = rest;
  /* A bar that has been put somewhere stays exactly there; if the entry crosses
     it, the merged arrow comes in from the other side. */
  if(resting && resting.fixed) barDist = (resting.at - port[resting.k]) * nrm[resting.k];
  else if(barDist < AMALGAM_GAP){
    barDist = rest + Math.ceil((AMALGAM_GAP - rest) / GRID - 1e-9) * GRID;
    if(towards && Number.isFinite(nearest) && barDist > nearest - AMALGAM_SQUEEZE){
      barDist = Math.max(AMALGAM_GAP, nearest - AMALGAM_APPROACH);
      /* Closer still, the merge shrinks to what the two lines unmerged would
         need and no further: the drop goes down to one corner
         (AMALGAM_SQUEEZE). */
      if(resting && resting.clear && nearest >= AMALGAM_CROWDED && barDist > nearest - AMALGAM_SQUEEZE){
        const share = AMALGAM_CROWDED / (AMALGAM_CROWDED + AMALGAM_SQUEEZE);
        barDist = Math.max(Math.min(AMALGAM_CROWDED, nearest * share), nearest - AMALGAM_SQUEEZE);
      }
    }
  }
  return {b, ring, side, nrm, ux, uy, port, nearest, barDist,
          rest: restingNow(side, port, nrm, barDist, sx, sy),
          cx: port.x + nrm.x * barDist, cy: port.y + nrm.y * barDist};
}
/* Where the bar stands now, said the way a fixed bar is stored (axis, side,
   distance), read off the drawing so writing it moves nothing. */
function restingNow(side, port, nrm, barDist, sx, sy){
  if(!sx || !sy) return null;
  const k = sideIsVertical(side) ? 'y' : 'x';
  const sp = k === 'x' ? sx : sy;
  const at = port[k] + nrm[k] * barDist;
  const after = at >= (sp.lo + sp.hi) / 2;
  return {k, after, lead: Math.max(AMALGAM_LEAD_MIN, after ? at - sp.hi : sp.lo - at)};
}
/* Which side of its entry a lineage leaves by: an entry beyond the bar faces
   it, one short of it faces away, one level with it leaves by the side towards
   it. */
function amalgamFromSide(a, geo, style){
  if(SIDES.includes(style && style.fromSide)) return style.fromSide;
  const {cx, cy, nrm, ux, uy, side} = geo;
  const normOf = (px, py)=> (px - cx)*nrm.x + (py - cy)*nrm.y;
  const corners = [[a.x, a.y], [a.x+a.w, a.y], [a.x, a.y+a.h], [a.x+a.w, a.y+a.h]];
  const ns = corners.map(([px, py])=> normOf(px, py));
  const lo = Math.min(...ns), hi = Math.max(...ns);
  if(lo < 0 && hi > 0){
    // Level with the bar: leave by the side pointing back at the merge.
    const along = (a.x + a.w/2 - cx)*ux + (a.y + a.h/2 - cy)*uy;
    if(sideIsVertical(side)) return along > 0 ? 'left' : 'right';
    return along > 0 ? 'top' : 'bottom';
  }
  const pc = {x: a.x + a.w/2, y: a.y + a.h/2};
  return normOf(pc.x, pc.y) >= 0 ? OPPOSITE_SIDE[side] : side;
}

/* Where lineages land on the bar: each straight under its port; only those
   closer than a pitch are spread, among themselves. */
function spreadLandings(wanted, pinned, pitch){
  const n = wanted.length;
  if(n < 2) return wanted.slice();
  const place = (s, t)=>{
    const out = [wanted[s]];
    for(let i = s + 1; i <= t; i++) out.push(Math.max(wanted[i], out[out.length-1] + pitch));
    let sum = 0, cnt = 0;
    for(let i = s; i <= t; i++){
      if(!pinned[i]) continue;
      sum += out[i - s] - wanted[i]; cnt++;
    }
    if(!cnt){
      for(let i = s; i <= t; i++) sum += out[i - s] - wanted[i];
      cnt = t - s + 1;
    }
    const shift = sum / cnt;
    return out.map(v=> v - shift);
  };
  // First guess at the clusters: a lineage starts a new one when it is
  // clear of where the previous one was pushed to.
  let clusters = [];
  let pushed = -Infinity;
  for(let i = 0; i < n; i++){
    if(!clusters.length || wanted[i] >= pushed + pitch) clusters.push({s:i, t:i});
    else clusters[clusters.length-1].t = i;
    pushed = Math.max(wanted[i], pushed + pitch);
  }
  let placed = clusters.map(c=> place(c.s, c.t));
  for(let guard = 0; guard < n; guard++){
    let merged = false;
    for(let k = 1; k < clusters.length; k++){
      const prevLast = placed[k-1][placed[k-1].length - 1];
      if(placed[k][0] < prevLast + pitch - 1e-6){
        clusters.splice(k - 1, 2, {s: clusters[k-1].s, t: clusters[k].t});
        placed.splice(k - 1, 2, place(clusters[k-1].s, clusters[k-1].t));
        merged = true;
        break;
      }
    }
    if(!merged) break;
  }
  return [].concat(...placed);
}
/* The merged arrow's path from the bar to its port, square like every
   connector, wherever the entry stands. */
function amalgamStem(geo, from, pnodes){
  const {b, side, nrm, ux, uy, ring} = geo;
  const R = EDGE_CORNER_R, M = R + 2;
  const along = q=> q.x*ux + q.y*uy, perp = q=> q.x*nrm.x + q.y*nrm.y;
  const pt = (a, p)=> ({x: ux*a + nrm.x*p, y: uy*a + nrm.y*p});
  const corners = [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]].map(([x, y])=> ({x, y}));
  const aLo = Math.min(...corners.map(along)), aHi = Math.max(...corners.map(along));
  const pLo = Math.min(...corners.map(perp)), pHi = Math.max(...corners.map(perp));
  const jA = along(from), jP = perp(from);
  const cA = (aLo + aHi)/2, cP = (pLo + pHi)/2;
  /* How far from a corner the arrow may meet a side: at most a quarter of the
     side. */
  const mA = Math.min(M, (aHi - aLo) / 4), mP = Math.min(M, (pHi - pLo) / 4);
  // A port at a given place along a given side.
  const portAt = (s, coord)=>{
    const lo = sideIsVertical(s) ? b.x : b.y, len = sideIsVertical(s) ? b.w : b.h;
    const t = Math.max(0.05, Math.min(0.95, (coord - lo) / len));
    return portOnSide(b, s, 2*t - 1, 1, ring);
  };
  const toward = (dir)=> ux ? (dir > 0 ? 'left' : 'right') : (dir > 0 ? 'top' : 'bottom');
  /* Where the crossing turns: the last leg gets the head and a corner first,
     the first leg the rest. */
  /* …and where the gap is deep enough, a stub's length out of the bar and fixed
     there, so the stretch out of the bar does not jitter with the entry. */
  const knee = (j, f)=>{
    const g = f - j, sg = Math.sign(g) || 1, need = ARROW_LEN + R + 2;
    if(Math.abs(g) - STUB >= Math.max(need, ARROW_LEG)) return j + sg * STUB;
    if(Math.abs(g) / 2 >= need) return (j + f) / 2;
    return f - sg * Math.max(Math.abs(g) / 2, Math.min(need, Math.abs(g) - R));
  };
  /* The entry wholly on one side of the bar: in by the facing side, at its
     middle. */
  const facing = portOnSide(b, side, 0, 1, ring);
  if(jP > pHi + 0.5){
    const fA = along(facing), fP = perp(facing);
    if(Math.abs(jA - fA) < 0.5) return {pts: [from, {x: facing.x, y: facing.y}], port: facing};
    const mid = knee(jP, fP);
    return {pts: [from, pt(jA, mid), pt(fA, mid), {x: facing.x, y: facing.y}], port: facing};
  }
  const dir = cA >= jA ? 1 : -1;
  const lineagesBeyond = pnodes.length &&
    pnodes.reduce((t, p)=> t + perp({x: p.x + p.w/2, y: p.y + p.h/2}), 0) / pnodes.length > jP;
  // Level with the bar: straight along its line into the near side.
  /* …and so does a bar running through the entry near its edge, where two turns
     have no room. */
  const level = jP >= pLo + mP && jP <= pHi - mP || (geo.barDist < AMALGAM_CROWDED && jP > pLo + 1 && jP < pHi - 1);
  if(level && (dir > 0 ? jA < aLo : jA > aHi)){
    const port = portAt(toward(dir), ux ? from.y : from.x);
    return {pts: [from, {x: port.x, y: port.y}], port};
  }
  const clear = dir > 0 ? jA <= aLo - 2*R : jA >= aHi + 2*R;
  const crowded = geo.barDist < AMALGAM_CROWDED;
  if(clear && ((lineagesBeyond && Math.abs(jP - cP) >= 2*R) || (crowded && Math.abs(jP - cP) > 1))){
    // Straight on from the bar to the entry's level, then in by its side.
    const port = portOnSide(b, toward(dir), 0, 1, ring);
    return {pts: [from, pt(jA, perp(port)), {x: port.x, y: port.y}], port};
  }
  if(!lineagesBeyond && Math.abs(jP - pHi) >= 2*R && jP > pHi){
    // Along the bar's line past its end, then in by the facing side.
    const port = geo.port;
    return {pts: [from, pt(along(port), jP), {x: port.x, y: port.y}], port};
  }
  // Two turns, through the middle of the gap, into the facing side.
  const port = portAt(side, ux ? Math.max(aLo + mA, Math.min(aHi - mA, from.x))
                               : Math.max(aLo + mA, Math.min(aHi - mA, from.y)));
  const mid = knee(jP, perp(port));
  return {pts: [from, pt(jA, mid), pt(along(port), mid), {x: port.x, y: port.y}], port};
}
/* Where a merge's lineages put themselves to hop (drawHops), while it is drawn. */
var lineageHops = null;
/* A merge is drawn in named steps, each handing the next one record (the
   layout, `m`). */
var barJointNow = null;
function drawAmalgam(list, ports){
  const geo = amalgamGeometry(list, ports);
  if(!geo) return;
  const m = amalgamLayout(geo, list, ports);
  amalgamSeams(m);
  /* Where the bar's lineages meet, for a sum's operator (drawEdgeNote). Only
     while this merge's lines are drawn. */
  /* …and where each lineage lands, in bar order, so every operator of a sum of
     three or more has its own joint. */
  barJointNow = {to: m.b.id, at: m.dimple, ux: m.ux, uy: m.uy, junction: m.junction,
                 lands: m.allMembers.map((e, i)=> ({from: e.from, off: m.landingsAll[i], at: barPoint(m, m.landingsAll[i]),
                                                     ink: amalgamMemberColors(e)}))};
  try{
    m.members.forEach((e, i)=> drawBarLineage(m, e, i));
    drawBarReach(m);
    m.departed.forEach(d=> drawDepartedLineage(m, d));
  } finally { barJointNow = null; }
  amalgamBars.get(m.b.id).pieces = m.barPieces;
  drawWayThrough(m);
  const colors = mergedInks(m.allMembers);
  // It leaves from a point ON the bar, so the bar and the arrow are one
  // continuous shape rather than a line crossing another line.
  const stem = amalgamStem(geo, m.dimple, m.allMembers.map(e=> nodes.get(e.from)).filter(Boolean));
  drawMergedArrow(m.b, stem, colors, m.ring, geo.side);
  drawBarBeads(m, colors);
}

/* A point on the bar, so far along it from where it hangs. */
function barPoint(m, off){ return {x: m.cx + m.ux*off, y: m.cy + m.uy*off}; }

function amalgamLayout(geo, list, ports){
  const {b, ring, side, nrm, ux, uy} = geo;

  // Members read along the bar in the order their sources actually lie, so
  // the lines fan in without crossing each other.
  let members = list.slice().sort((m1,m2)=>{
    const s1 = nodes.get(m1.from), s2 = nodes.get(m2.from);
    if(!s1 || !s2) return 0;
    return sideIsVertical(side)
      ? (s1.x + s1.w/2) - (s2.x + s2.w/2)
      : (s1.y + s1.h/2) - (s2.y + s2.h/2);
  });
  /* A straight lineage keeps its place on the bar and gives up only its elbows:
     it runs to the same landing in one line. */
  const allMembers = members;
  let n = members.length;
  /* Where the bar hangs (amalgamGeometry). */
  const {cx, cy} = geo;
  /* The junction lies on the bar, straight; the bar does not sag towards it. */

  /* The bar runs from the first lineage's line to the last; each member owns
     the stretch to the midpoints with its neighbours. */
  /* Each lineage lands under the port it leaves by, not under its entry's
     middle. */
  /* A lineage leaving along the bar's axis runs out of its entry first and then
     turns, so it lands a stub beyond its port. */
  const runOutAlong = (p)=>{
    const pn = p && SIDE_NORMAL[p.side];
    if(!pn) return 0;
    const alongBar = pn.x * ux + pn.y * uy;
    if(Math.abs(alongBar) < 0.5) return 0;
    return alongBar * stubLength(Object.assign({}, p, {head: true}), null);
  };
  const alongOf = (e)=>{
    const rec = ports.get(e);
    const p = rec && rec.p1;
    const src = nodes.get(e.from);
    let c;
    if(p) c = (sideIsVertical(side) ? p.x : p.y) + runOutAlong(p);
    else if(src) c = sideIsVertical(side) ? src.x + src.w/2 : src.y + src.h/2;
    else return 0;
    const base = sideIsVertical(side) ? cx : cy;
    /* Straight under the lineage, with no cap tied to the entry's position. */
    return c - base;
  };
  const wantedAll = members.map(alongOf);
  const landingsAll = spreadLandings(wantedAll,
    members.map(e=> !entryBeingCarried(e.from)), AMALGAM_PITCH);
  /* Which straight lineages leave the bar: one that would come straight down
     anyway stays; others run on a slant where that crosses nothing — at either
     end of the bar, or into the junction. */
  const leaves = new Map();
  const straightAt = (i)=> edgeStyleFor(members[i].from, members[i].to).routing === 'straight' &&
                           !!(ports.get(members[i]) && ports.get(members[i]).p1);
  if(n >= 2){
    if(straightAt(0)) leaves.set(0, 'end');
    if(straightAt(n-1)) leaves.set(n-1, 'end');
    if(leaves.size === n){
      // Two lineages, both straight: the one nearer the entry keeps the bar.
      leaves.delete(Math.abs(landingsAll[0]) <= Math.abs(landingsAll[n-1]) ? 0 : n-1);
    }
  }
  const keptIdx = members.map((_, i)=> i).filter(i=> !leaves.has(i));
  const kLo = landingsAll[keptIdx[0]], kHi = landingsAll[keptIdx[keptIdx.length - 1]];
  const junctionK = Math.max(kLo, Math.min(kHi, 0));
  const ptOn = (off)=> ({x: cx + ux*off, y: cy + uy*off});
  const startOf = (i)=>{ const p = ports.get(members[i]).p1; return {x: p.x, y: p.y}; };
  const endOf = (i)=> leaves.get(i) === 'end' ? ptOn(i === 0 ? kLo : kHi)
                    : leaves.get(i) === 'junction' ? ptOn(junctionK) : ptOn(landingsAll[i]);
  const crosses = (a, b, c, d)=>{
    const den = (b.x - a.x)*(d.y - c.y) - (b.y - a.y)*(d.x - c.x);
    if(Math.abs(den) < 1e-9) return false;
    const t = ((c.x - a.x)*(d.y - c.y) - (c.y - a.y)*(d.x - c.x)) / den;
    const u = ((c.x - a.x)*(b.y - a.y) - (c.y - a.y)*(b.x - a.x)) / den;
    // Meeting at an end — the bead, a landing — is not crossing.
    const e = 0.02;
    return t > e && t < 1 - e && u > e && u < 1 - e;
  };
  for(let i = 1; i < n - 1; i++){
    if(leaves.has(i) || !straightAt(i)) continue;
    if(i === keptIdx[0] || i === keptIdx[keptIdx.length - 1]) continue;
    if(Math.abs(landingsAll[i] - junctionK) < 0.5) continue;
    const a = startOf(i), b2 = ptOn(junctionK);
    let blocked = false;
    for(let j = 0; j < n && !blocked; j++){
      if(j === i || !(ports.get(members[j]) && ports.get(members[j]).p1)) continue;
      blocked = crosses(a, b2, startOf(j), endOf(j));
    }
    if(!blocked) leaves.set(i, 'junction');
  }
  /* The bar is laid out from the lineages that stay on it; their landings are
     everyone's, so one leaving moves no other. */
  const departed = [];
  leaves.forEach((how, i)=> departed.push({e: members[i], how, start: startOf(i)}));
  const keep = members.map((_, i)=> !leaves.has(i));
  members = members.filter((_, i)=> keep[i]);
  const landings = landingsAll.filter((_, i)=> keep[i]);
  n = members.length;
  /* The junction is the middle of the ground the lineages cover, which the
     entry does not move. */
  /* Two points: the SEAM, where colours hand over, is the middle of the
     lineages' ground and fixed; the FOOT, where the arrow leaves, is in front
     of the entry. */
  /* Taken from every lineage, departed ones included, then held on the drawn
     bar. */
  const seam = Math.max(landings[0], Math.min(landings[n-1],
    (landingsAll[0] + landingsAll[landingsAll.length - 1]) / 2));
  /* The merged arrow leaves the bar in front of the entry, snapping to a
     landing when nearly on one. */
  /* …unless the arrow is bent by hand: then it leaves straight under its first
     corner. */
  const outStyle = edgeStyleFor('', b.id);
  const footBend = outStyle.routing !== 'straight' && outStyle.bends && outStyle.bends.length
    ? outStyle.bends[0] : null;
  const heldAt = !footBend && b.bar && Number.isFinite(b.bar.at) ? b.bar.at - (ux ? cx : cy) : null;
  let foot = footBend ? (ux ? footBend[0] - cx : footBend[1] - cy) : (heldAt ?? 0);
  /* A held bar stays put however close the entry is carried, but with no room
     for the arrow's head, the foot steps along the bar to the side. */
  /* …only while the bar runs through the entry. An entry wholly on one side is
     fed by the face towards the bar. */
  const across = [[b.x, b.y], [b.x + b.w, b.y + b.h]].map(([x, y])=> (x - cx) * nrm.x + (y - cy) * nrm.y);
  const straddles = Math.min(...across) < 0.5 && Math.max(...across) > -0.5;
  if(!footBend && straddles){
    const lo = ux ? b.x - cx : b.y - cy, hi = lo + (ux ? b.w : b.h);
    const clear = 2 * EDGE_CORNER_R + AMALGAM_JOINT_R + 2;
    const room = [lo - clear, hi + clear].filter(v=> v >= landings[0] && v <= landings[n-1]);
    if(room.length) foot = room.sort((u, v)=> Math.abs(u) - Math.abs(v))[0];
  }
  const junction = Math.max(landings[0], Math.min(landings[n-1], foot));
  /* Where the bar is, kept for the drag that wants to centre the entry on
     it — see alignGuides. In chart coordinates, along the bar's own axis. */
  amalgamBars.set(b.id, {
    axis: ux ? 'x' : 'y',
    lo: (ux ? cx : cy) + landings[0],
    hi: (ux ? cx : cy) + landings[n-1],
    /* Where the bar lies on the other axis, for the guide's mark at its middle
       while centring. */
    cross: ux ? cy : cx,
    /* Where the bar stands, in the form a fixed bar is kept in — what a
       drag writes down when it first takes hold of it (fixAmalgamBars). */
    rest: geo.rest,
    /* Where each lineage lands and where its port would put it; guides use the
       first, a parent carried along the bar the second. */
    landings: allMembers.map((e, i)=> ({from: e.from,
                                        at: (ux ? cx : cy) + landingsAll[i],
                                        port: (ux ? cx : cy) + wantedAll[i]}))
  });
  /* The bar is straight: the level the lineages arrive at. */
  return {geo, ports, b, ring, side, nrm, ux, uy, cx, cy, allMembers, members, n,
          landings, landingsAll, departed, seam, junction,
          dimple: {x: cx + ux*junction, y: cy + uy*junction},
          runOutAlong,
          /* Filled in as the lineages are drawn, and read by the steps
             after them. */
          barEnds: new Map(), spans: [], starts: [], stretches: [], barPieces: [], departedEnds: []};
}

function amalgamSeams(m){
  const {b, members, n, landings, seam, junction} = m;
  /* Each lineage's stretch: midpoint to midpoint with its neighbours. Both legs
     of its rounded turn are guaranteed (AMALGAM_APPROACH and half the gap). */
  /* A lineage's colour runs from its landing towards the junction, until the
     next lineage takes over. */
  const bounds = landings.map((o, i)=>{
    if(o < seam){
      const nxt = (i+1 < n) ? landings[i+1] : o;
      return {lo: o, hi: Math.min(nxt, seam)};
    }
    if(o > seam){
      const prv = (i > 0) ? landings[i-1] : o;
      return {lo: Math.max(prv, seam), hi: o};
    }
    return {lo: o, hi: o};
  });
  m.bounds = bounds;
  // Whose stretch is where, in chart coordinates — what a click on the
  // bar asks to find the lineage it landed on.
  amalgamBars.get(b.id).stretches = members.map((e, i)=> ({from: e.from,
    lo: (m.ux ? m.cx : m.cy) + bounds[i].lo, hi: (m.ux ? m.cx : m.cy) + bounds[i].hi}));

  /* A note on a merge's lineage is a note like any other. */

  /* Where beads will stand, worked out before drawing so a lineage's end can
     stop at its bead's edge (barEndOf). Beads are painted last. */
  const joints = [];
  for(let i = 0; i < n - 1; i++){
    const jAt = bounds[i].hi;                       // == bounds[i+1].lo
    if(Math.abs(jAt - junction) < AMALGAM_BEAD_CLEAR) continue;
    /* Never the same point twice: no beads stacked on one pixel. */
    if(joints.some(j=> Math.abs(j.at - jAt) < 0.75)) continue;
    /* A joint holds every colour of the two lineages it joins, in bar order. */
    const pairAt = amalgamMemberColors(members[i]).concat(amalgamMemberColors(members[i+1]))
      .filter((c, k, all)=> c !== all[k - 1]);
    /* No bead at the bar's middle unless something changes there. */
    if(Math.abs(jAt - seam) < 0.75 && pairAt.length < 2) continue;
    joints.push({at: jAt, pair: pairAt, i});
  }
  m.joints = joints;
  m.junctionBead = !edgeStyleFor('', b.id).arrowIn;
  /* The lineage next to the junction runs on into it — see the reach
     below — so that is where its line, and its end, are. */
  m.reachK = Math.abs(junction - seam) <= 0.5 ? -1
    : junction > seam ? bounds.findIndex(r=> Math.abs(r.hi - seam) < 1e-6 && r.lo < seam)
                      : bounds.findIndex(r=> Math.abs(r.lo - seam) < 1e-6 && r.hi > seam);
}

/* A lineage's end at the bar: the tip of its head, its direction, and where the
   line under it stops. */
function beadAround(m, off){
  if(m.junctionBead && Math.abs(off - m.junction) < AMALGAM_BEAD_R + 1) return {c: m.junction, r: AMALGAM_BEAD_R};
  const j = m.joints.find(j=> Math.abs(j.at - off) < 0.75);
  return j ? {c: j.at, r: AMALGAM_JOINT_R} : {c: off, r: 0};
}
function barEndCut(style){ return style.barEnd === 'tout' ? TEE_CUT : style.barEnd === 'oout' ? OPEN_CUT : ARROW_TRIM; }
function barEndOf(m, style, from, endOff){
  if(!style.barEnd) return null;
  const s = Math.sign(endOff - from);
  if(!s) return null;
  const {c, r} = beadAround(m, endOff);
  let tipOff = c - s*r;
  // A stretch too short to hold the head before the bead: at its end.
  if(s * (tipOff - from) < ARROW_LEN) tipOff = endOff;
  const tip = barPoint(m, tipOff);
  return {x: tip.x, y: tip.y, ang: Math.atan2(m.uy*s, m.ux*s) * 180 / Math.PI,
          line: barPoint(m, tipOff - s*barEndCut(style)), cut: s*(endOff - tipOff) + barEndCut(style)};
}
/* …and one arriving at a point rather than along the bar: the end of a
   route, or a straight line to the bar's end or the junction. */
function pointEndOf(m, style, prev, at, off){
  if(!style.barEnd) return null;
  const len = Math.hypot(at.x - prev.x, at.y - prev.y);
  if(len < 0.5) return null;
  const dx = (at.x - prev.x) / len, dy = (at.y - prev.y) / len;
  const {r} = typeof off === 'number' ? beadAround(m, off) : {r: 0};
  const back = len - r > ARROW_LEN ? r : 0;
  return {x: at.x - dx*back, y: at.y - dy*back, ang: Math.atan2(dy, dx) * 180 / Math.PI,
          cut: back + barEndCut(style)};
}
function lastBefore(pts, at){
  let k = pts.length - 1;
  while(k > 0 && Math.hypot(pts[k].x - at.x, pts[k].y - at.y) < 0.5) k--;
  return pts[k];
}

/* One lineage that keeps the bar. Leaves for later steps: its bar end
   (barEnds), the bar pieces and starts, its stretches, and its hit and glow
   data. */
function drawBarLineage(m, e, i){
  const {b, ports, geo, side, nrm, n, landings, seam, junction} = m;
  const a = nodes.get(e.from);
  const recM = ports.get(e);
  if(!a || !recM || !recM.p1) return;
  /* …and no hand-set bends: the merge decides its whole route. */
  const style = Object.assign({}, edgeStyleFor(e.from, e.to), {bends: undefined});
  const color = amalgamMemberColor(e);
  const dash = DASH_PATTERNS[style.dash];
  const o = landings[i];
  const {lo, hi} = m.bounds[i];

  /* It comes straight down onto its landing and turns once, inward along the
     bar. */
  /* Its whole stretch is on the junction side of its landing, so it turns once
     and runs to the end. */
  const inward = (o < seam) ? hi : lo;
  const land = barPoint(m, o);

  /* It leaves by the middle of the side amalgamFromSide chose (resolvePorts);
     the landing is placed under the port (alongOf). */
  const p1raw = recM.p1 || portOnSide(a, amalgamFromSide(a, geo, style), 0, 1, style.fromRing || 0);
  const run = Math.abs(m.runOutAlong(p1raw));
  const p1 = run ? Object.assign({}, p1raw, {stub: run}) : p1raw;
  // Approached head-on, from the side the lineages are on.
  /* …from whichever side of the bar the lineage is on, so no hooked corner. */
  const beyond = (p1raw.x - land.x) * nrm.x + (p1raw.y - land.y) * nrm.y >= 0;
  const target = {x: land.x, y: land.y, side: beyond ? side : OPPOSITE_SIDE[side],
                  ring: 0, stub: AMALGAM_APPROACH};
  const routed = pathFromPorts(p1, target, style, new Set([a.id, b.id]), recM.lane || 0).pts;
  /* A curve onto the bar turns once, as onto an entry: it leaves straight at
     the bar. */
  const curved = onCurve(style) && (i === 0 || i === n-1);
  const out = SIDE_OUT[p1raw.side];
  const square = out && Math.abs(out[0] * nrm.x + out[1] * nrm.y) > 0.99;
  const pts = curved && square
    ? [routed[0], (()=>{ const k = (p1.x - land.x) * nrm.x + (p1.y - land.y) * nrm.y;
                         return {x: p1.x - nrm.x * k, y: p1.y - nrm.y * k}; })()]
    : routed;
  /* Only the two end lineages round their turn onto the bar; between them the
     join is a T and stays square. */
  const onEnd = (i === 0 || i === n-1);
  const bar = Math.abs(inward - o) > 0.5 ? barPoint(m, inward) : null;
  /* Its own ends, as any connector's: head or T at its entry, and one at the
     bar. */
  const cutIn = mergeMemberCutIn(style, p1, e.from);
  /* Its end at the bar: along its stretch, at the junction for the one that
     runs on, or at its landing. */
  const tail = i === m.reachK ? barEndOf(m, style, o, junction)
    : bar ? barEndOf(m, style, o, inward)
    : pointEndOf(m, style, lastBefore(pts, land), land, o);
  if(tail) m.barEnds.set(i, tail);
  const own = i === m.reachK ? null : tail;
  let ptsD = (cutIn && !style.sinusoid) ? trimForHeads(pts, true, false, p1, null, cutIn) : pts;
  if(own && !bar && !style.sinusoid) ptsD = trimForHeads(ptsD, false, true, null, null, null, own.cut);
  const joined = (bar && onEnd) ? ptsD.concat([own && !style.sinusoid ? own.line : bar]) : ptsD;
  let d = style.sinusoid ? wavyPath(joined, cutIn, own && (onEnd || !bar) ? own.cut : 0)
                         : roundedPath(joined, edgeCornerR(style));
  /* A wavy lineage waves along its stretch of the bar too, started afresh at
     the landing so the T stays a T. */
  if(bar && !onEnd){
    const stop = own ? own.line : bar;
    d += style.sinusoid ? ' ' + wavyPath([land, bar], 0, own ? own.cut : 0, true)
                        : ` L${stop.x.toFixed(2)},${stop.y.toFixed(2)}`;
    m.stretches[i] = {land, bar, wavy: !!style.sinusoid};
  }
  /* `joined` carries the bar leg only for the end lineages; a note anchors on
     what the reader sees. */
  /* …and on a curve its notes, callouts and lit bar go along the curve. */
  const swung = curved && !style.sinusoid;
  const notePts = swung ? curveThrough(bar ? pts.concat([bar]) : pts, CURVE_STEP)
    : bar ? pts.concat([bar]) : pts;
  /* The curve from where it is nearest the corner on: the stretch that
     is its turn onto the bar and its run along it. */
  const onBar = (line, end)=>{
    let k = 0, best = Infinity;
    line.forEach((q, j)=>{ const dd = Math.hypot(q.x - land.x, q.y - land.y); if(dd < best){ best = dd; k = j; } });
    const run = line.slice(k);
    if(end) run.push(end);
    return polylinePath(run);
  };
  // A gradient runs the length of the lineage, bar stretch and all.
  const paint = lineagePaint(e, style, notePts, color);
  if(bar){
    const piece = style.sinusoid ? wavyPath([land, bar], 0, 0, true)
      : `M${land.x.toFixed(2)},${land.y.toFixed(2)} L${bar.x.toFixed(2)},${bar.y.toFixed(2)}`;
    /* Lit as far as the line goes, not to the bar point, so no white notch
       shows in the glow. */
    const lit = swung ? onBar(curveThrough(joined, CURVE_STEP))
      : !own ? piece : style.sinusoid ? wavyPath([land, bar], 0, own.cut, true)
      : `M${land.x.toFixed(2)},${land.y.toFixed(2)} L${own.line.x.toFixed(2)},${own.line.y.toFixed(2)}`;
    m.barPieces.push({from: e.from, d: lit});
    m.spans.push({lo: Math.min(o, inward), hi: Math.max(o, inward), d: swung ? onBar(notePts) : piece,
                  stroke: paint, style, from: e.from});
  }
  m.starts.push({from: e.from, at: o});
  const attrs = {class:'edge struct amalgam-member', d, stroke: paint,
                 'data-from':e.from, 'data-to':e.to};
  if(dash){
    attrs['stroke-dasharray'] = dash;
    if(cutIn) attrs['stroke-dashoffset'] = cutIn.toFixed(2);
  }
  const drawn = edgePath(attrs, style, edgeLayer);
  /* A lineage set in front hops over what it crosses, as any connector does. */
  if(lineageHops && style.plane === 'front' && !style.sinusoid && !swung && !curved && edgeCornerR(style) < CURVE_CORNER_R)
    lineageHops.push({from: e.from, to: e.to, style, paint, dash, el: drawn, wave: null, pts: joined,
                      after: d.slice(roundedPath(joined, edgeCornerR(style)).length),
                      inner: isDoubleDash(style) ? drawn.nextElementSibling : null, cornerR: edgeCornerR(style)});
  drawRingCap(pts[0], paint, dash, e.from, e.to, isDoubleDash(style), d);
  drawMergeMemberEnds(e, style, pts, p1, paint, tail);
  /* The note is anchored on the line as seen, bar leg and all. */
  /* Asked every time: drawEdgeNote decides whether there is anything to draw. */
  /* In the line's own paint, gradient included. */
  drawEdgeNote(style.note, notePts, style.notePos, e.from, e.to,
                              style.noteAt, paint, style.noteBg);
  drawCalloutLeaders(e.from, e.to, notePts, paint);
  edgeHit(d, e.from, e.to);
}

/* The one arrow from the bar into the entry, carrying every colour. It has no
   source entry: filtering one parent leaves it to the rest. */
/* The lineage next to the junction runs on into it, covering the bar between
   the seam and the foot. */
function drawBarReach(m){
  const {members, bounds, seam, junction} = m;
  if(m.reachK < 0) return;
  const k = m.reachK;
  const e = members[k];
  if(!e) return;
  const style = edgeStyleFor(e.from, e.to);
  /* Its end, if it has one, is at the junction, and the line stops
     under it. */
  const tail = m.barEnds.get(k);
  const from = barPoint(m, seam), to = tail ? tail.line : barPoint(m, junction);
  /* Drawn over the neighbour's stretch, it takes that stretch's shape (its
     ripple). */
  const j = junction > seam ? bounds.findIndex(r=> Math.abs(r.lo - seam) < 1e-6 && r.hi > seam)
                            : bounds.findIndex(r=> Math.abs(r.hi - seam) < 1e-6 && r.lo < seam);
  const under = j >= 0 ? m.stretches[j] : null;
  /* …unless the lineage carrying it on is wavy itself: then its own ripple runs
     on. */
  const d = style.sinusoid
    ? wavyPath([from, barPoint(m, junction)], 0, tail ? tail.cut : 0, true)
    : (under && under.wavy)
    ? wavyPath([under.land, under.bar], Math.hypot(under.land.x - to.x, under.land.y - to.y), 0, true)
    : `M${from.x.toFixed(2)},${from.y.toFixed(2)} L${to.x.toFixed(2)},${to.y.toFixed(2)}`;
  const attrs = {class:'edge struct amalgam-reach',
                 d,
                 stroke: amalgamMemberColor(e), 'data-from':e.from, 'data-to':e.to};
  const dash = DASH_PATTERNS[style.dash];
  if(dash) attrs['stroke-dasharray'] = dash;
  edgePath(attrs, Object.assign({}, style, {sinusoid: false}), edgeLayer);
  m.barPieces.push({from: e.from, d});
  m.spans.push({lo: Math.min(seam, junction), hi: Math.max(seam, junction), d,
                stroke: amalgamMemberColor(e), style, from: e.from});
}

/* A lineage that left the bar: one straight line from its port to the bar's end
   or the junction (`leaves` in amalgamLayout), with everything a lineage
   carries. */
function drawDepartedLineage(m, {e, how, start}){
  const {ports, allMembers, members, n, landings, junction, dimple} = m;
  const style = Object.assign({}, edgeStyleFor(e.from, e.to), {bends: undefined});
  const color = amalgamMemberColor(e);
  const dash = DASH_PATTERNS[style.dash];
  const end = how === 'end'
    ? barPoint(m, landings[allMembers.indexOf(e) === 0 ? 0 : n - 1])
    : dimple;
  const pts = [start, end];
  const p1 = ports.get(e).p1;
  const cutIn = mergeMemberCutIn(style, p1, e.from);
  /* Its end off the bead standing there. */
  const nearJunction = Math.hypot(end.x - dimple.x, end.y - dimple.y) < AMALGAM_BEAD_CLEAR;
  const tail = pointEndOf(m, style, start, end, nearJunction ? junction : null);
  if(tail && how === 'end' && !nearJunction){
    const len = Math.hypot(end.x - start.x, end.y - start.y);
    if(len - AMALGAM_JOINT_R > ARROW_LEN){
      tail.x -= (end.x - start.x) / len * AMALGAM_JOINT_R;
      tail.y -= (end.y - start.y) / len * AMALGAM_JOINT_R;
      tail.cut += AMALGAM_JOINT_R;
    }
  }
  const s0 = cutIn && !style.sinusoid ? arrowTrimmed(end, start, cutIn) : start;
  const e0 = tail && !style.sinusoid ? arrowTrimmed(start, end, tail.cut) : end;
  const d = style.sinusoid ? wavyPath(pts, cutIn, tail ? tail.cut : 0)
                           : `M${s0.x.toFixed(2)},${s0.y.toFixed(2)} L${e0.x.toFixed(2)},${e0.y.toFixed(2)}`;
  const paint = lineagePaint(e, style, pts, color);
  const attrs = {class:'edge struct amalgam-member amalgam-direct', d, stroke: paint,
                 'data-from':e.from, 'data-to':e.to};
  if(dash){
    attrs['stroke-dasharray'] = dash;
    if(cutIn) attrs['stroke-dashoffset'] = cutIn.toFixed(2);
  }
  edgePath(attrs, style, edgeLayer);
  drawRingCap(p1, paint, dash, e.from, e.to, isDoubleDash(style), d);
  drawMergeMemberEnds(e, style, pts, p1, paint, tail);
  drawEdgeNote(style.note, pts, style.notePos, e.from, e.to, style.noteAt, paint, style.noteBg);
  drawCalloutLeaders(e.from, e.to, pts, paint);
  edgeHit(d, e.from, e.to);
  m.barPieces.push({from: e.from, d});
  if(how === 'end') m.starts.push({from: e.from, at: landings[allMembers.indexOf(e) === 0 ? 0 : n - 1]});
  if(how === 'end') m.departedEnds.push({at: end, pair: [color,
    amalgamMemberColor(allMembers.indexOf(e) === 0 ? members[0] : members[n - 1])],
    from: e.from, to: (allMembers.indexOf(e) === 0 ? members[0] : members[n - 1]).from});
}

/* The way through: picking a lineage lights the stretches of other lineages
   between it and the junction too, so the lit path is unbroken. */
function drawWayThrough(m){
  const {b, junction} = m;
  m.starts.forEach(({from, at})=>{
    const lo = Math.min(at, junction) - 0.5, hi = Math.max(at, junction) + 0.5;
    m.spans.forEach(sp=>{
      if(sp.from === from || sp.lo < lo || sp.hi > hi) return;
      const attrs = {class:'edge struct amalgam-through', d: sp.d, stroke: sp.stroke,
                     'data-from': from, 'data-to': b.id};
      const dash = DASH_PATTERNS[sp.style.dash];
      if(dash) attrs['stroke-dasharray'] = dash;
      edgePath(attrs, Object.assign({}, sp.style, {sinusoid: false}), edgeLayer);
    });
  });
}

/* A bead over the junction, where three strokes of three colours meet, so the
   meeting shows no nicks. */
/* A bead at every joint, where one lineage's colour hands over to the next. */
/* Except a joint the junction bead already stands on. */
/* No bead at the bar's middle: it is where the arithmetic puts every seam of an
   even merge, not a hand-over. */
function drawBarBeads(m, colors){
  const {b, ux, uy, members, n, landings, junction, dimple} = m;
  const viaOf = (off)=> m.starts.filter(s=> (s.at - off) * (junction - off) < 0).map(s=> s.from);
  /* The grip on the bar goes in before the beads, which stay the last
     thing painted — they cover the seams — and take no pointer. */
  drawBarGrip(b.id, barPoint(m, landings[0]), barPoint(m, landings[n-1]), ux);
  /* A parent's landing bead swells while that parent is carried; each bead
     names whose landing it is. */
  const carriedHere = (nodeDragState && nodeDragState.moved && !nodeDragState.alongBar)
    ? new Set(nodeDragState.members.map(c=> c.id)) : null;
  const landsAt = jAt=>{
    const k = landings.findIndex(o=> Math.abs(o - jAt) < 0.75);
    return k >= 0 ? members[k].from : '';
  };
  /* A sum's operators mark its joins, so its bar carries no beads. */
  const beaded = b.math !== 'result';
  if(beaded) m.joints.forEach(({at: jAt, pair, i})=>{
    const jp = barPoint(m, jAt);
    const r = AMALGAM_JOINT_R;
    /* A seam is marked whether or not the colour changes: it marks the join. */
    const jointPaint = makeEdgeGradient(pair, [
      {x: jp.x - ux*r, y: jp.y - uy*r},
      {x: jp.x + ux*r, y: jp.y + uy*r}
    ]);
    const lands = landsAt(jAt);
    const jointCarried = !!(lands && carriedHere && carriedHere.has(lands));
    beadGround(jp, r, jointCarried);
    el('circle', {class:'amalgam-bead amalgam-joint' + (jointCarried ? ' bead-carried' : ''),
                  cx:jp.x.toFixed(2), cy:jp.y.toFixed(2),
                  r, fill:solidInk(jointPaint), 'data-from':'', 'data-to':b.id, 'data-lands':lands,
                  'data-pair': members[i].from + '\u0000' + members[i+1].from,
                  'data-via': viaOf(jAt).join('\u0000')}, edgeLayer);
  });

  /* A lineage running to the bar's end is marked there too, unless the
     junction's bead is on it. */
  if(beaded) m.departedEnds.forEach(({at, pair, from, to})=>{
    if(Math.hypot(at.x - dimple.x, at.y - dimple.y) < AMALGAM_BEAD_CLEAR) return;
    const r = AMALGAM_JOINT_R;
    const paint = makeEdgeGradient(pair, [{x: at.x - ux*r, y: at.y - uy*r}, {x: at.x + ux*r, y: at.y + uy*r}]);
    const endCarried = !!(carriedHere && carriedHere.has(from));
    beadGround(at, r, endCarried);
    el('circle', {class:'amalgam-bead amalgam-joint' + (endCarried ? ' bead-carried' : ''),
                  cx:at.x.toFixed(2), cy:at.y.toFixed(2),
                  r, fill:solidInk(paint), 'data-from':'', 'data-to':b.id, 'data-lands':from, 'data-pair': from + '\u0000' + to}, edgeLayer);
  });

  drawJunctionGrip(b.id, dimple, ux);
  /* The merged arrow given an end of its own at the bar marks the joint
     itself, and a bead laid over it would hide it. */
  if(edgeStyleFor('', b.id).arrowIn) return;
  const beadR = AMALGAM_BEAD_R;
  const beadPaint = makeEdgeGradient(colors, [
    {x: dimple.x - ux*beadR, y: dimple.y - uy*beadR},
    {x: dimple.x + ux*beadR, y: dimple.y + uy*beadR}
  ]);
  const carried = !!(nodeDragState && nodeDragState.moved && nodeDragState.alongBar && nodeDragState.node.id === b.id);
  beadGround(dimple, beadR, carried);
  el('circle', {class:'amalgam-bead amalgam-junction' + (carried ? ' bead-carried' : ''), cx:dimple.x.toFixed(2), cy:dimple.y.toFixed(2),
                r:beadR, fill:solidInk(beadPaint), 'data-from':'', 'data-to':b.id}, edgeLayer);
}
/* How much of a lineage's start its own end gives up: an arrowhead's or a
   T's worth, as on any connector (see redrawEdges), or nothing. */
function mergeMemberCutIn(style, port, fromId){
  // A bare end runs on under the border, as any connector's does.
  if(!style.arrowIn) return 0;
  return endCutFor(style.teeIn, style.openIn, port, fromId);
}
/* A lineage's two ends: at its entry, ordinary; at the bar, barEnd (barEndOf).
   A T at the bar stands its gap off the bead. */
function drawMergeMemberEnds(e, style, pts, port, paint, tail){
  if(style.arrowIn && pts.length >= 2 && port){
    const tip = portTip(Object.assign({}, port, {x: pts[0].x, y: pts[0].y}));
    if(style.teeIn) drawTeeHead(arrowLayer, tip.x, tip.y, startAngleDeg(pts), paint, e.from, e.to,
                                teeBack(port, e.from));
    else drawArrowHead(arrowLayerFor(port.ring, port), tip.x, tip.y, startAngleDeg(pts), paint,
                       e.from, e.to, port.wavy ? e.from : null, port.ring || 0, style.openIn);
  }
  if(tail){
    const g = style.barEnd === 'tout' ? drawTeeHead(arrowLayer, tail.x, tail.y, tail.ang, paint, e.from, e.to, 0)
      : drawArrowHead(arrowLayer, tail.x, tail.y, tail.ang, paint, e.from, e.to, null, 0, style.barEnd === 'oout');
    /* Marked as the end at the bar, lit with a picked bar (paintBarFocus). */
    g.classList.add('bar-end');
  }
}
/* The merged arrow takes a connector's look from the style stored under an
   empty source (isMergedArrow): dashes, waves, notes, lighting. */
/* The merged arrow's two ends by entry, for bend drags (beginBendDrag), since
   resolvePorts does not answer for it. */
const mergedArrowPorts = new Map();
function drawMergedArrow(b, stem, colors, ring, side){
  const os = edgeStyleFor('', b.id);
  /* It may be bent by hand: its corners route it from the bar, leaving square,
     to the stem's port. A route pinned by hand is pinned at both ends. */
  /* …only while the entry is on the side of the bar they were set on; carried
     across, the arrow goes to the other face like an unbent one. */
  const set = os.routing !== 'straight' && os.bends && os.bends.length && os.bendSides ? os.bendSides : null;
  /* Its end carried to another port (drawEndGrips) is a hand-set side and
     outranks the stem's face; the drag also writes it into the pin. */
  /* A face set by hand is kept wherever the entry goes; unset, it is the face
     the bar's side names (amalgamGeometry). */
  const handSide = SIDES.includes(os.toSide) ? os.toSide : SIDES.includes(side) ? side : null;
  const pinned = set && set[1] === (handSide || stem.port.side) ? set : null;
  /* Bent, it arrives at the middle of its side, as any connector does. */
  const hasBends = os.routing !== 'straight' && os.bends && os.bends.length && !(set && !pinned);
  /* The stem is trusted only where it really ends on that face. */
  const ask = handSide ? portOnSide(b, handSide, 0, 1, ring) : null;
  const last = stem.pts[stem.pts.length - 1];
  const before = [...stem.pts].reverse().find(q=> Math.hypot(q.x - last.x, q.y - last.y) > 0.5);
  const nrmH = handSide && SIDE_NORMAL[handSide];
  const stemFits = !ask || (stem.port.side === handSide &&
    (sideIsVertical(handSide) ? Math.abs(last.y - ask.y) < 1 : Math.abs(last.x - ask.x) < 1) &&
    /* …and comes to it from outside the box, not up through it. */
    (!before || (before.x - last.x) * nrmH.x + (before.y - last.y) * nrmH.y > 0.5));
  let head = hasBends ? portOnSide(b, pinned ? pinned[1] : (handSide || stem.port.side), 0, 1, ring)
    : !stemFits ? ask : stem.port;
  /* `slides`: the one end that is not fixed; a bend drag carries it along the
     bar (shiftArm). */
  const start = {x: stem.pts[0].x, y: stem.pts[0].y, side: pinned ? pinned[0] : (OPPOSITE_SIDE[side] || side), ring: 0,
                 stub: AMALGAM_APPROACH, slides: true};
  let route = os.routing === 'straight' ? [stem.pts[0], head === stem.port ? stem.pts[stem.pts.length - 1] : head] : stem.pts;
  if(hasBends || (head !== stem.port && os.routing !== 'straight')){
    let bent = pathFromPorts(start, head, os, new Set([b.id]), 0);
    /* Corners that cannot reach the hand-set face give way to it, and are kept
       for when they fit again. */
    if((bent.ignored || bent.pts.length < 2) && handSide && hasBends){
      const free = Object.assign({}, os, {bends: null, bendSides: null});
      const plain = Object.assign({}, start, {side: OPPOSITE_SIDE[side] || side});
      head = portOnSide(b, handSide, 0, 1, ring);
      bent = pathFromPorts(plain, head, free, new Set([b.id]), 0);
    }
    if(!bent.ignored && bent.pts.length >= 2) route = bent.pts;
    else head = stem.port;
  }
  mergedArrowPorts.set(b.id, {p1: start, p2: head});
  /* Every lineage's colour unless it has been given its own: a colour or a
     gradient set on it, as on any connector (the owner's ask). */
  const paint = os.gradient ? makeEdgeGradient(os.gradient, route)
    : (os.colorFixed && os.color) ? os.color
    : makeEdgeGradient(colors, route);
  /* Its own ends: head, T or nothing into the entry; head, T or nothing at the
     bar. */
  const headOut = os.arrow !== false, teeOut = headOut && os.teeOut;
  const cutOut = !headOut ? 0 : teeOut ? TEE_CUT + teeBack(head, b.id) : os.openOut ? OPEN_CUT : ARROW_TRIM;
  const cutIn = !os.arrowIn ? 0 : os.teeIn ? TEE_CUT : os.openIn ? OPEN_CUT : ARROW_TRIM;
  let d, from;
  if(os.sinusoid){
    d = wavyPath(route, cutIn, cutOut, false, edgeCornerR(os));
    from = route[route.length - 2];
  } else if(os.routing === 'curve' && route.length > 2){
    const cut = cutAlong(curveThrough(route, CURVE_STEP, {start: cutIn > 0, end: cutOut > 0}), cutIn, cutOut);
    d = polylinePath(cut);
    from = cut[cut.length - 2] || route[route.length - 2];
  } else {
    from = route[route.length - 2];
    const tip = arrowTrimmed(from, {x: head.x, y: head.y}, cutOut);
    const start = cutIn ? arrowTrimmed(route[1], route[0], cutIn) : route[0];
    const shaft = [start].concat(route.slice(1, -1)).concat([tip]);
    d = shaft.length > 2 ? roundedPath(shaft, edgeCornerR(os))
      : `M${shaft[0].x.toFixed(2)},${shaft[0].y.toFixed(2)} L${tip.x.toFixed(2)},${tip.y.toFixed(2)}`;
  }
  const dash = DASH_PATTERNS[os.dash];
  const attrs = {class:'edge struct amalgam-out', d, stroke: paint, 'data-from':'', 'data-to':b.id};
  if(dash){
    attrs['stroke-dasharray'] = dash;
    if(cutIn) attrs['stroke-dashoffset'] = cutIn.toFixed(2);
  }
  edgePath(attrs, os, edgeLayer);
  drawRingCap(head, paint, dash, '', b.id, isDoubleDash(os), d);
  if(teeOut){
    const tip = portTip(head);
    drawTeeHead(arrowLayer, tip.x, tip.y, Math.atan2(head.y - from.y, head.x - from.x) * 180/Math.PI,
                paint, '', b.id, teeBack(head, b.id));
  } else if(headOut) drawAmalgamArrow(head, from.x, from.y, ring, paint, b.id, os.openOut);
  if(os.arrowIn){
    const at = route[0];
    if(os.teeIn) drawTeeHead(arrowLayer, at.x, at.y, startAngleDeg(route), paint, '', b.id, 0);
    else drawArrowHead(arrowLayer, at.x, at.y, startAngleDeg(route), paint, '', b.id, null, 0, os.openIn);
  }
  /* The merged arrow's note and callouts wear its gradient too, not its first colour. */
  /* On the line as drawn: on a curve, the curve, not its route. */
  const onLine = os.routing === 'curve' && !os.sinusoid && route.length > 2
    ? curveThrough(route, CURVE_STEP, {start: cutIn > 0, end: cutOut > 0}) : route;
  drawEdgeNote(os.note, onLine, os.notePos, '', b.id, os.noteAt, paint, os.noteBg);
  drawCalloutLeaders('', b.id, onLine, paint, route);
  edgeHit(d, '', b.id);
}
/* A disc of paper under a bead, never dimmed, so a faded bead does not show the
   bar through it. */
/* …as big as the bead is drawn, including when it grows while carried. The bead
   is solid ink. */
function beadGround(at, r, carried){
  el('circle', {class:'amalgam-bead-ground' + (carried ? ' bead-carried' : ''), cx:at.x.toFixed(2), cy:at.y.toFixed(2), r}, edgeLayer);
}
redrawEdges();

/* Places on a merge's bar, shown with Shift while carrying an amalgam or a
   parent: the middle, halfway between lineages, and under any lineage. */
function amalgamsFedBy(id){
  const out = [];
  nodes.forEach(b=>{
    if(!isMergeNode(b) || !mergeMembersOf(b).includes(id)) return;
    if(amalgamBars.get(b.id)) out.push(b);
  });
  return out;
}
/* Two parents swap places: offered when exactly two selected entries each feed
   a merge. Each takes the other's middle. */
function swappableParents(){
  if(readOnlyView || multiSelection.size !== 2) return null;
  const ids = [...multiSelection];
  if(!ids.every(id=> nodes.has(id) && amalgamsFedBy(id).length)) return null;
  return ids;
}
const swapParentsBtn = (()=>{
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'swap-parents-btn';
  b.title = 'Swap these two lineages on their bar';
  b.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.6 2.6 7.9 8.3l5.7 5.7V10.6c3.4.2 5.9 2 7.4 5.2.3-4.8-2.6-8.7-7.4-9.1z"/><path d="M10.4 21.4l5.7-5.7-5.7-5.7v3.4c-3.4-.2-5.9-2-7.4-5.2-.3 4.8 2.6 8.7 7.4 9.1z"/></svg>';
  b.hidden = true;
  b.addEventListener('mousedown', ev=> ev.stopPropagation());
  b.addEventListener('click', ev=>{
    ev.stopPropagation();
    const ids = swappableParents();
    if(ids) swapParents(ids);
  });
  const host = document.querySelector('.app > .main');
  if(host) host.appendChild(b);
  return b;
})();
function positionSwapButton(){
  const ids = swappableParents();
  if(!ids || (typeof nodeDragState !== 'undefined' && nodeDragState && nodeDragState.moved)){
    swapParentsBtn.hidden = true;
    return;
  }
  const [a, b] = ids.map(id=> nodes.get(id));
  const host = document.querySelector('.app > .main').getBoundingClientRect();
  const sr = svg.getBoundingClientRect();
  const top = Math.min(a.y, b.y);
  const cx = ((a.x + a.w/2) + (b.x + b.w/2)) / 2;
  swapParentsBtn.hidden = false;
  swapParentsBtn.style.left = (sr.left - host.left + cx * vs + vx) + 'px';
  swapParentsBtn.style.top = (sr.top - host.top + top * vs + vy - 34) + 'px';
}

/* Taking hold of a merge's bar: a click picks it, and it is carried along the
   merged arrow's axis. */
function drawBarGrip(id, a, z, ux){
  if(Math.hypot(z.x - a.x, z.y - a.y) < 1) return;
  const d = `M${a.x.toFixed(2)},${a.y.toFixed(2)} L${z.x.toFixed(2)},${z.y.toFixed(2)}`;
  if(amalgamBarFocus === id) paintBarFocus(id);
  const hit = el('path', {class:'amalgam-bar-hit' + (ux ? ' across-y' : ' across-x'), d,
                          'data-amalgam': id}, edgeLayer);
  hit.addEventListener('mousedown', ev=>{
    /* Whether the pressed lineage was already picked is asked at the first
       press: the following click lets its panel go. */
    const s = barStretchAt(id, ev.clientX, ev.clientY);
    if(s && edgeIsPicked(s.from, id)) barPressedPicked = {id, from: s.from, at: performance.now()};
    beginBarDrag(ev, id);
  });
  hit.addEventListener('click', ev=>{
    ev.stopPropagation();
    if(amalgamBarDrag && amalgamBarDrag.swallow) return;
    /* A held tap on glass arrives as a click with a key down (see
       touchModsFor), and a held tap is the phone's double click here. */
    if(ev.shiftKey || ev.ctrlKey || ev.metaKey){ openBarStretch(id, ev); return; }
    setBarFocus(id);
  });
  hit.addEventListener('dblclick', ev=>{
    ev.stopPropagation();
    ev.preventDefault();
    /* On a picked lineage, a double click on its stretch of the bar opens its
       note, as on the rest of the line. */
    const s = barStretchAt(id, ev.clientX, ev.clientY);
    const was = barPressedPicked;
    barPressedPicked = null;
    if(s && !readOnlyView && was && was.id === id && was.from === s.from
       && performance.now() - was.at < 1000){
      setBarFocus(null);
      startEdgeNote(s.from, id, ev);
      return;
    }
    openBarStretch(id, ev);
  });
}
/* The junction is held like a callout's point: carried along the bar, the entry
   moving with it (`alongBar` in beginNodeDrag). */
function drawJunctionGrip(id, at, ux){
  if(readOnlyView) return;
  const hit = el('circle', {class:'amalgam-junction-hit ' + (ux ? 'along-x' : 'along-y'),
                            cx: at.x.toFixed(2), cy: at.y.toFixed(2), r: 7, 'data-amalgam': id}, edgeLayer);
  hit.addEventListener('mousedown', ev=> holdJunction(ev, id, ux));
  hit.addEventListener('click', ev=>{ ev.stopPropagation(); setBarFocus(id); });
}
/* The junction taken in hand: the entry and its merged arrow follow it along
   the bar. A sum's operator is held the same way. */
function holdJunction(ev, id, ux){
  const n = nodes.get(id), g = qNode(`.node[data-id="${CSS.escape(id)}"]`);
  if(!n || !g) return false;
  beginNodeDrag(ev, n, g);
  const st = nodeDragState;
  if(!st || st.node !== n) return false;
  ev.stopPropagation();
  st.alongBar = ux ? 'x' : 'y';
  /* A held junction rides with the entry, so the line keeps its shape. */
  st.heldAt0 = n.bar && Number.isFinite(n.bar.at) ? n.bar.at : null;
  const out = EDGE_STYLES.find(o=> o.from === '' && o.to === id);
  if(out && Array.isArray(out.bends) && out.bends.length && !st.bendCarry.some(c=> c.style === out))
    st.bendCarry.push({style: out, bends: out.bends.map(q=> [q[0], q[1]])});
  return true;
}
var barPressedPicked = null;
function setBarFocus(id){
  const next = (id && !readOnlyView) ? id : null;
  if(next === amalgamBarFocus) return;
  amalgamBarFocus = next;
  edgeLayer.querySelectorAll('.amalgam-bar-focus').forEach(p=> p.remove());
  arrowLayer.querySelectorAll('.bar-end.bar-picked').forEach(g=> g.classList.remove('bar-picked'));
  if(!next) return;
  paintBarFocus(next);
}
/* Fix a bar where it stands: the first time anything of a merge is picked up,
   its bar is written down and stays. */
function barSpecFor(id){
  const b = nodes.get(id);
  if(b && b.bar) return Object.assign({}, b.bar);
  const rec = amalgamBars.get(id);
  return rec && rec.rest ? Object.assign({}, rec.rest) : null;
}
function writeBarSpec(id, spec){
  const found = workingEntry(id);
  if(!found) return;
  const opts = entryOpts(found.entry);
  if(spec){
    opts.bar = {k: spec.k, after: !!spec.after, lead: +(+spec.lead).toFixed(2)};
    if(typeof spec.faces === 'boolean') opts.bar.faces = spec.faces;
    if(Number.isFinite(spec.at)) opts.bar.at = +(+spec.at).toFixed(2);
  }
  else delete opts.bar;
  putEntry(found.index, found.entry, opts);
}
let barDragFrame = 0;
window.addEventListener('mousemove', ev=>{
  const st = amalgamBarDrag;
  if(!st || st.swallow) return;
  const dx = ev.clientX - st.x0, dy = ev.clientY - st.y0;
  if(!st.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
  if(!st.moved){
    st.moved = true;
    st.before = takeSnapshot();
    setBarFocus(st.id);
    document.body.classList.add('bar-carrying');
  }
  // Along the merged arrow's axis only: the bar is laid across `k`.
  // On the chart, not the screen — see the wheel in 18-canvas-gestures.
  const hand = clientToWorld(ev.clientX, ev.clientY);
  const along = st.spec.k === 'y' ? hand.y - st.grab.y : hand.x - st.grab.x;
  const step = dragIsFree(ev) ? Math.round(along) : snapToGrid(along);
  st.lead = Math.max(AMALGAM_LEAD_MIN, st.spec.lead + (st.spec.after ? step : -step));
  /* Places are offered only with Shift. */
  if(dragIsFree(ev) || !ev.shiftKey) clearGuides();
  else {
    /* Measured from where the hand is, not from the grid step it was
       rounded to: a level a few units off the grid could otherwise never
       be reached. */
    const raw = Math.max(AMALGAM_LEAD_MIN, st.spec.lead + (st.spec.after ? along : -along));
    const g = barGuide(st, raw);
    if(g) st.lead = g.lead;
  }
  const b = nodes.get(st.id);
  if(b) b.bar = Object.assign({}, st.spec, {lead: st.lead});
  if(barDragFrame) return;
  barDragFrame = requestAnimationFrame(()=>{
    barDragFrame = 0;
    redrawEdges();
    applyVisibility();
    if(selectedId && nodes.has(selectedId)) paintSelectionHighlight(selectedId);
    paintMultiSelection();
  });
});
window.addEventListener('mouseup', ()=>{
  const st = amalgamBarDrag;
  if(!st || st.swallow) return;
  if(barDragFrame){ cancelAnimationFrame(barDragFrame); barDragFrame = 0; }
  document.body.classList.remove('bar-carrying');
  clearGuides();
  if(!st.moved){ amalgamBarDrag = null; return; }
  // The click the browser sends after a carry is not a click on the bar.
  st.swallow = true;
  setTimeout(()=>{ if(amalgamBarDrag === st) amalgamBarDrag = null; }, 0);
  const b = nodes.get(st.id);
  if(Math.abs(st.lead - st.spec.lead) < 1e-6){
    if(b) b.bar = st.had ? st.spec : null;
    redrawEdges();
    return;
  }
  applyEdit(()=> writeBarSpec(st.id, Object.assign({}, st.spec, {lead: st.lead})), st.before);
  setBarFocus(st.id);
});
/* A press anywhere else lets the bar go, as it lets anything picked go;
   so does Escape. */
svg.addEventListener('mousedown', ()=> setBarFocus(null));
document.addEventListener('keydown', ev=>{ if(ev.key === 'Escape') setBarFocus(null); });
// Which lineage's stretch of the bar a point on the screen is on.
function barStretchAt(id, clientX, clientY){
  const rec = amalgamBars.get(id);
  if(!rec || !rec.stretches || !rec.stretches.length) return null;
  const p = clientToWorld(clientX, clientY);
  const at = rec.axis === 'x' ? p.x : p.y;
  let best = null, bestD = Infinity;
  rec.stretches.forEach(s=>{
    const d = at < s.lo ? s.lo - at : at > s.hi ? at - s.hi : 0;
    if(d < bestD){ bestD = d; best = s; }
  });
  return best;
}
