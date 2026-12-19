/* ---------------------------------------------------------------------
   Orthogonal (90°) edge routing.
   Picks an exit port (top/bottom/left/right) on each box based on how
   the two boxes actually sit relative to each other — boxes stacked in
   the same column connect top-to-bottom; boxes sitting beside each
   other (same timespan, different branch) connect side-to-side — then
   joins the two ports with axis-aligned segments only.
   ------------------------------------------------------------------ */
const SIDES = ['top','right','bottom','left'];
const OPPOSITE_SIDE = {top:'bottom', bottom:'top', left:'right', right:'left'};
// Unit vector pointing straight out of a node through that side.
const SIDE_NORMAL = {
  top:   {x:0,  y:-1},
  bottom:{x:0,  y: 1},
  left:  {x:-1, y: 0},
  right: {x: 1, y: 0}
};
function sideIsVertical(side){ return side==='top' || side==='bottom'; }

// Picks which side of each box a connector should leave from and arrive at
// when the edge hasn't been given explicit sides by hand.
//
// The rule is simply "whichever axis the two boxes are actually separated
// along". Comparing the two gaps (negative when the boxes overlap on that
// axis) is what makes side-by-side boxes connect side-to-side and stacked
// boxes connect top-to-bottom. The old version could only ever return
// top/bottom for lineage edges, which is why two boxes sitting next to
// each other had their connector climb over the target's roof to reach a
// port on top of it, overlapping the box on the way.
function autoSides(a,b){
  const ax0=a.x, ax1=a.x+a.w, ay0=a.y, ay1=a.y+a.h;
  const bx0=b.x, bx1=b.x+b.w, by0=b.y, by1=b.y+b.h;
  const gapX = Math.max(bx0-ax1, ax0-bx1);   // >0 only when separated horizontally
  const gapY = Math.max(by0-ay1, ay0-by1);   // >0 only when separated vertically

  const acx = a.x + a.w/2, acy = a.y + a.h/2, bcx = b.x + b.w/2, bcy = b.y + b.h/2;
  // Facing sides, when the two boxes are far enough apart on that axis for
  // a connector to live in between. In line, that is a straight run and
  // MIN_SIDE_GAP holds it. Out of line it is a step, which needs a run-out
  // from the source AND a head's stretch into the target (Z_GAP); a gap
  // that holds the one but not the other drew the head over all of the
  // last stretch (the owner's list of 28.11), so such a pair is joined by
  // an L instead where it can be.
  if(gapX > gapY && gapX >= MIN_SIDE_GAP && (Math.abs(acy - bcy) <= 2 || gapX >= Z_GAP)){
    return bx0 >= ax1 ? {from:'right', to:'left'} : {from:'left', to:'right'};
  }
  if(gapY >= MIN_SIDE_GAP && (Math.abs(acx - bcx) <= 2 || gapY >= Z_GAP)){
    return bcy >= acy ? {from:'bottom', to:'top'} : {from:'top', to:'bottom'};
  }
  /* An L: out of one side of the source and into the side of the target
     that faces it across the other axis, with a run-out's worth before
     the turn and a head's stretch after it. The one that arrives along
     the axis the boxes are mostly apart on is tried first, so a child
     below its parent is still entered from the top. */
  const lead = STUB + EDGE_CORNER_R;
  const outSideways = ()=>{
    const from = bcx >= ax1 + lead ? 'right' : bcx <= ax0 - lead ? 'left' : null;
    const to = by0 - acy >= ARROW_LEG ? 'top' : acy - by1 >= ARROW_LEG ? 'bottom' : null;
    return from && to ? {from, to} : null;
  };
  const outUpright = ()=>{
    const from = bcy >= ay1 + lead ? 'bottom' : bcy <= ay0 - lead ? 'top' : null;
    const to = bx0 - acx >= ARROW_LEG ? 'left' : acx - bx1 >= ARROW_LEG ? 'right' : null;
    return from && to ? {from, to} : null;
  };
  if(Math.max(gapX, gapY) >= MIN_SIDE_GAP){
    const ell = gapY >= gapX ? (outSideways() || outUpright()) : (outUpright() || outSideways());
    if(ell) return ell;
    /* No room for an L either: the step stays where it can hold the
       head's stretch and the least of a run-out, the router serving the
       head first (orthPointsAvoiding). Shallower than that, the head
       could not be given its stretch, and the line goes round instead. */
  }
  if(Math.max(gapX, gapY) >= STUB_MIN + ARROW_LEG){
    if(gapX > gapY) return bx0 >= ax1 ? {from:'right', to:'left'} : {from:'left', to:'right'};
    return bcy >= acy ? {from:'bottom', to:'top'} : {from:'top', to:'bottom'};
  }

  // Neither gap can hold a connector — the boxes are side by side almost
  // touching, or stacked almost touching, or overlapping. Squeezing a stub
  // into a gap that small produces a stunted line with its arrowhead
  // jammed against both boxes; the readable answer is to leave the crowded
  // gap alone and wrap around the outside, arriving on the SAME side of
  // the target as it left on the source.
  //
  // The wrap has to go around the axis the boxes are NOT crowded on, or it
  // just runs through the target instead: two boxes side by side wrap over
  // the top or under the bottom, two stacked boxes wrap out to the left or
  // right. Between the two directions, the one whose edges are closest to
  // level wins, since that route has the least climbing to do.
  const overlapX = Math.min(ax1,bx1) - Math.max(ax0,bx0);
  const overlapY = Math.min(ay1,by1) - Math.max(ay0,by0);
  const wrapVertically = overlapY > overlapX;
  if(wrapVertically){
    return Math.abs(ay1-by1) <= Math.abs(ay0-by0)
      ? {from:'bottom', to:'bottom'}
      : {from:'top', to:'top'};
  }
  return Math.abs(ax0-bx0) <= Math.abs(ax1-bx1)
    ? {from:'left', to:'left'}
    : {from:'right', to:'right'};
}

// Where along a side a port sits, given it is index `i` of `count` ports
// sharing that side. Evenly spaced at (i+1)/(count+1) of the side's length,
// so any number of connectors can share a side and they simply pack closer
// together — there's no fixed pool of slots to run out of. A lone connector
// lands at the exact middle, which is what a single arrow has always done.
// The strip of border for one side of one ring: `show` is the thin band
// that lights up, `hit` the wider invisible strip that catches the pointer.
// The hit strip is only a little wider than the visible band. Rings sit 4
// units apart, so a generous strip made the two overlap and the outer one
// always won — picking the inner border became a matter of luck. Narrow
// enough that each ring owns its own space, and the bands are drawn from
// the inside out so the inner one is on top where they still touch.
// The visible band is barely wider than the border it sits on, so lighting
// one up reads as the border brightening rather than as a stripe pasted
// over it. The hit strip stays wider — easy to grab, quiet to look at.
const BAND_W = 2.6, BAND_HIT_DEFAULT = 5;
function sideBandRect(n, h, side, inset, hitW){
  const x = n.x + inset, y = n.y + inset;
  const w = n.w - inset*2, hh = h - inset*2;
  const BAND_HIT = (typeof hitW === 'number' && hitW > 0) ? hitW : BAND_HIT_DEFAULT;
  switch(side){
    case 'top': {
      /* The language chips sit ON the top edge, and they are a control of
         their own — but they are drawn AFTER the handles and therefore lie
         over them, so a pointer on a chip reaches the chip without the
         edge having to give up any of itself.
       *
         It used to give up a great deal: the hit strip started past the
         last chip, so an entry whose chips reached across its width had no
         top edge to drag from at all, and one whose chips were removed
         kept the hole until the whole chart was rebuilt. Both showed up as
         a top edge that lit on hover and started nothing. */
      return {show:{x, y:y-BAND_W/2, width:w, height:BAND_W},
              hit: {x, y:y-BAND_HIT/2, width:w, height:BAND_HIT}};
    }
    case 'bottom': return {show:{x, y:y+hh-BAND_W/2, width:w, height:BAND_W},
                           hit: {x, y:y+hh-BAND_HIT/2, width:w, height:BAND_HIT}};
    case 'left':   return {show:{x:x-BAND_W/2, y, width:BAND_W, height:hh},
                           hit: {x:x-BAND_HIT/2, y, width:BAND_HIT, height:hh}};
    default:       return {show:{x:x+w-BAND_W/2, y, width:BAND_W, height:hh},
                           hit: {x:x+w-BAND_HIT/2, y, width:BAND_HIT, height:hh}};
  }
}

// `ring` insets the port to sit on that border ring rather than the outer
// one, so a connector meets the ring it was drawn from.
/* Where a rippled border actually is at one exact point on it.
 *
 * A rippled border is not a line, it is a band, so "where the border is"
 * has one answer per point. It is the same one line of arithmetic the
 * drawing uses — the wave's offset at that distance along the outline —
 * rather than a second implementation that can drift from it: see
 * pocketOutline, which hands back both the samples the border is drawn
 * from and the way to ask where a point of it stands. */
/* `out` is how far this outline stands outside the entry's own box — a
   ring's step, a double border's rail — and it is what keeps the rings of
   one entry rippling together: every outline takes its waves from the
   ENTRY'S sides, so the waves of all of them are the same length. */
/* Asked again and again for the same box — by every port on a rippled
   entry on every frame of a carry — and always the same answer, which
   nothing that asks changes: so each box's is kept, a few hundred at most. */
var pocketOutlines = new Map();
function pocketOutline(x, y, w, h, out){
  const key = x + ',' + y + ',' + w + ',' + h + ',' + (out || 0);
  if(pocketOutlines.has(key)) return pocketOutlines.get(key);
  if(pocketOutlines.size > 400) pocketOutlines = new Map();
  const o = pocketOutlineFresh(x, y, w, h, out);
  pocketOutlines.set(key, o);
  return o;
}
function pocketOutlineFresh(x, y, w, h, out){
  const r = Math.max(0, Math.min(POCKET_CORNER_R, w/2 - 1, h/2 - 1));
  const corners = [{x:x + r, y}, {x:x + w - r, y}, {x:x + w, y:y + r},
                   {x:x + w, y:y + h - r}, {x:x + w - r, y:y + h},
                   {x:x + r, y:y + h}, {x, y:y + h - r}, {x, y:y + r},
                   {x:x + r, y}];          // closed: back to where it began
  const samples = sampleRounded(corners, r, POCKET_WAVELEN / WAVE_STEP_DIV);
  const total = samples.length ? samples[samples.length-1].s : 0;
  if(total < POCKET_WAVELEN * 3) return null;
  /* The ripple is laid out from the MIDDLE of each side, not walked
   * round from a corner (owner's choice, from four drawn options).
   *
     Walked round, a ring had to fit a whole number of waves into its own
     length, and the outer rings are longer: on a small entry the third
     ring's waves came out a third longer than the first's, and every ring
     started from a different corner, so the rings drifted into and out of
     step along every side. Here each side carries an even number of
     half-waves fitted to the ENTRY'S side, centred on the side's middle,
     and every ring uses that same wave: an outer ring is the same pattern
     carried further, so the rings run parallel down the middle of each
     side. Each side's wave eases to nothing over its last half-wave, so a
     corner is a clean round turn and two sides never have to agree on a
     phase where they meet. */
  const grow = out || 0;
  const bw = w - grow*2, bh = h - grow*2;
  const r0 = Math.max(0, Math.min(POCKET_CORNER_R, bw/2 - 1, bh/2 - 1));
  const sideWave = (L0, L)=>{
    if(!(L0 > 0) || !(L > 0)) return null;
    const halves = Math.max(2, 2 * Math.round(L0 / POCKET_WAVELEN));
    return {L0, L, hw: L0 / halves};
  };
  const across = sideWave(bw - r0*2, w - r*2), down = sideWave(bh - r0*2, h - r*2);
  const rise = (wave, u)=>{
    if(!wave) return 0;
    const t = Math.max(0, Math.min(1, (wave.L/2 - Math.abs(u)) / wave.hw));
    return POCKET_AMP * Math.sin(Math.PI * (u + wave.L0/2) / wave.hw) * t*t*(3 - 2*t);
  };
  const cx = x + w/2, cy = y + h/2, eps = 1e-6;
  /* How far out the border stands, read off the points it is DRAWN from.
   *
     This used to be the wave's own arithmetic written out a second time,
     with a sign chosen by reasoning about which way the outline is walked
     — and the reasoning was wrong, so every connector into a rippled
     border aimed at the trough when the crest was there and stopped in
     the open air beside it. Nothing reasons about it twice any more: the
     points below are the drawing, and the lookup further down compares
     each of them with the baseline point it came from. A point on a
     corner's arc stays on the arc. */
  const drawn = samples.map(p=>{
    const q = {x: p.x, y: p.y, s: p.s, bx: p.x, by: p.y};
    const inX = p.x >= x + r - eps && p.x <= x + w - r + eps;
    const inY = p.y >= y + r - eps && p.y <= y + h - r + eps;
    if(Math.abs(p.y - y) < eps && inX) q.y = p.y - rise(across, p.x - cx);
    else if(Math.abs(p.y - (y + h)) < eps && inX) q.y = p.y + rise(across, p.x - cx);
    else if(Math.abs(p.x - x) < eps && inY) q.x = p.x - rise(down, p.y - cy);
    else if(Math.abs(p.x - (x + w)) < eps && inY) q.x = p.x + rise(down, p.y - cy);
    return q;
  });
  /* …and it is looked up by WHERE IT IS, not by how far along the outline
     it ought to be. The distance a point is at can be worked out from the
     box, and that arithmetic has to assume how long a rounded
     corner is; the sampler draws that corner as a curve of its own, so the
     two drift apart by a fraction of a corner each time round — a phase
     error that grows with every corner and lands a connector on the wrong
     part of the wave. Matching on the coordinate ALONG the side instead
     asks the drawing where it is and cannot drift. */
  const bySide = {top:[], right:[], bottom:[], left:[]};
  /* Outward is the SIDE'S outward, not the direction from the middle of
     the box. It used to be the latter, which is the same thing only on
     the middle of a side: towards the ends of a long side, and anywhere on
     a short box, the line from the centre leans over, and projecting the
     ripple onto it gave back as little as half of how far the border
     really stood out. That was a fraction of a pixel on a box with room
     round its words, and the whole aim of a connector once the box closed
     to a pixel off them. */
  drawn.forEach(q=>{
    const onTop = Math.abs(q.by - y) < 0.01, onBottom = Math.abs(q.by - (y + h)) < 0.01;
    const onLeft = Math.abs(q.bx - x) < 0.01, onRight = Math.abs(q.bx - (x + w)) < 0.01;
    if(onTop) bySide.top.push({u: q.bx, off: q.by - q.y});
    if(onBottom) bySide.bottom.push({u: q.bx, off: q.y - q.by});
    if(onLeft) bySide.left.push({u: q.by, off: q.bx - q.x});
    if(onRight) bySide.right.push({u: q.by, off: q.x - q.bx});
  });
  SIDES.forEach(side=> bySide[side].sort((a, b)=> a.u - b.u));
  const offAt = (side, u)=>{
    const list = bySide[side] || [];
    if(!list.length) return 0;
    if(u <= list[0].u) return list[0].off;
    if(u >= list[list.length-1].u) return list[list.length-1].off;
    let lo = 0, hi = list.length - 1;
    while(hi - lo > 1){ const mid = (lo + hi) >> 1; if(list[mid].u <= u) lo = mid; else hi = mid; }
    const a = list[lo], b = list[hi];
    const t = (b.u - a.u) > 1e-9 ? (u - a.u) / (b.u - a.u) : 0;
    return a.off + (b.off - a.off) * t;
  };
  return {samples, drawn, total, r, box: {x, y, w, h}, amp: POCKET_AMP,
          offsetAt: (side, px, py)=> offAt(side, sideIsVertical(side) ? px : py)};
}
function pocketOutlineOfRing(n, ring){
  const step = ringStepFor(n);
  const grow = (ring || 0) * step;
  return pocketOutline(n.x - grow, n.y - grow, n.w + grow*2, n.h + grow*2, grow);
}
/* Where an entry's border is, whatever the entry is drawn as.
 *
 * One table, one question, one answer — which is the whole point of it.
 * Every archetype and every border style that does not stand exactly on
 * the box it is measured from says so here, and nothing downstream asks
 * again: the port, the line's end, the arrowhead and the run-out are all
 * placed from this one number. Adding a style means adding a profile; it
 * does not mean finding the six places that assumed a flat edge.
 *
 * A profile answers `offsetAt(side, px, py)` — how far OUT of the box the
 * border stands at that point on that side, negative for inside — and
 * says which KIND of offset it is:
 *
 *   structural   the border is somewhere else entirely, so the port goes
 *                there too (a portrait's rim is a fifth of its width
 *                inside the box at the corners of its square)
 *   a ripple     the border wanders either side of the box while the port
 *                stays on it; only the drawn END moves, and by how much
 *                depends on whether it carries an arrowhead
 *
 * `amp` is how far the ripple can swing, which is what a headless line
 * has to bury itself past to be sure of touching at any phase. */
function borderProfileOf(n, ring){
  if(!n) return null;
  /* A figure's outline is somewhere else entirely, and the port goes there
     (see figureProfile): a decision is met at its points. */
  const fig = nodeFigure(n);
  if(fig){
    const grow = (ring || 0) * ringStepFor(n);
    return figureProfile(fig, {x: n.x - grow, y: n.y - grow, w: n.w + grow*2, h: n.h + grow*2});
  }
  /* A card cut to its picture is met at its words: the top of the bands
     under the picture (cardBodyRun, worked out by renderNodes), as though
     the picture were not there (the owner's list of 25.11). It was met
     where the frame steps round the picture, which put every line from
     above on the picture's top edge. */
  if(n.card && n.cardBodyRun){
    const grow = (ring || 0) * ringStepFor(n);
    return figureProfile({runs: [n.cardBodyRun]}, {x: n.x - grow, y: n.y - grow, w: n.w + grow*2, h: n.h + grow*2});
  }
  if(isWavyBorder(n)){
    const o = pocketOutlineOfRing(n, ring || 0);
    if(!o) return null;
    return {kind:'ripple', amp: o.amp, structural: false,
            offsetAt: (side, px, py)=> o.offsetAt(side, px, py)};
  }
  if(isRoundShape(n)){
    /* A portrait is a circle drawn inside the square the chart reasons
       with — and so is a link node. On the middle of a side the two touch; anywhere else the rim
       is inside the square, by more the further along the side you go. */
    const step = ringStepFor(n);
    const rr = n.w/2 + (ring || 0) * step;
    const cx = n.x + n.w/2, cy = n.y + n.h/2;
    /* A rippled portrait's rim is the circle's, swung in and out by the
       ripple at that angle — read at the point the plain circle would have
       given, which is near enough for a wave a pixel and a half deep. */
    const wavy = isWavyPortrait(n);
    return {kind:'circle', amp: 0, structural: true,
            offsetAt: (side, px, py)=>{
              const d = sideIsVertical(side) ? (px - cx) : (py - cy);
              let r = rr;
              if(wavy){
                const k0 = Math.sqrt(Math.max(0, rr*rr - d*d));
                const nrm = SIDE_NORMAL[side] || {x:0, y:0};
                const ox = sideIsVertical(side) ? d : nrm.x * k0;
                const oy = sideIsVertical(side) ? nrm.y * k0 : d;
                r = rippledRadius(rr, Math.atan2(oy, ox), rippleCount(n.w/2));
              }
              const k = r*r - d*d;
              return (k > 0 ? Math.sqrt(k) : 0) - rr;
            }};
  }
  return null;
}
/* wavyDropAt lived here: how deep a rippled border is at an arbitrary
   point along a side, for a port that had just been moved to one. Ports
   do not move any more, so the drop is read once, where the port is, by
   portOnSide itself. */
/* Where an arrowhead's TIP has to stand for the head to meet a rippled
 * border and not cut into it.
 *
 * The tip used to go exactly on the wave at the port — right for a point,
 * wrong for a triangle. The head widens as it leaves its tip, and the
 * ripple rises and falls under it faster than the head's sides slope
 * away, so beside a trough the neighbouring crests pushed up into the
 * head, and the border's own stroke, half of which stands outside the
 * wave's centre line, sat over the tip. So the head is lowered onto the
 * border the way a real triangle would come to rest on it: for every
 * point across its width, how high the stroked border stands there, less
 * how far the head's side has already risen at that distance from the
 * tip — and the tip stands at the highest of those. The head then
 * touches the border, at the tip or on a flank, and crosses it nowhere. */
/* wavyHeadDrop stood here, with the half-stroke constant it spent, and
   worked out how far an arrowhead had to stand off a ripple so that no
   crest beside its tip could push into a flank. Both are gone: the head
   goes to the border at its own point and is cut off at the outline, so
   there is nothing left for it to stand clear of. */
function portOnSide(n, side, i, count, ring){
  const t = (i+1)/(count+1);
  // Carried on the port so a ring cap knows how far it has to reach back
  // across the rings — which is not the same distance on every archetype.
  const step = ringStepFor(n);
  // Carried on the port so a ring cap knows whether the border it meets
  // ripples, and by how much.
  const wavy = isWavyBorder(n);
  const inset = -(ring || 0) * step;
  const x = n.x + inset, y = n.y + inset;
  const w = n.w - inset*2, h = n.h - inset*2;
  /* A card is ONE box, and its ports are spread over the whole of each
     side like any other entry's.
   *
     They used to skip the picture band on the two upright sides, on the
     grounds that a connector meeting the middle of a photograph reads as
     an accident — but what that produced was worse: an entry whose
     geometry the reader can see and whose connectors behave as though it
     were a different, shorter box, with the whole fan crowded into the
     lower two thirds and shifting the moment a picture was added or taken
     away. A band inside an entry is not a second entry; adding one changes
     the entry's size, and its size is the whole of what a connector has to
     know. */
  /* …but a card cut to its picture has no frame beside the picture, and
     there its upright sides are the body's alone: a line meeting the left
     or right side meets the words, spread over them, not the air beside
     the picture (the owner's sketch of 26.11). */
  // Upright only: a turned card's words are met through its profile.
  const bodyTop = n.card && n.cardBodyRun && !quarterTurnOf(n) ? n.y + n.cardBodyRun[0].y * n.h + inset : y;
  const sideY = bodyTop + (y + h - bodyTop) * t;
  /* Carried on the port so a cap and a run-out both know how much of the
     entry's own border still stands OUTSIDE this ring. */
  const rings = ringCountOf(n);
  const at = {
    top:    {x:x + w*t, y},
    bottom: {x:x + w*t, y:y + h},
    left:   {x,         y:sideY},
    right:  {x:x + w,   y:sideY}
  }[side] || {x:x + w, y:sideY};
  /* And where the border really is at that point — see borderProfileOf,
     which is the one place any archetype's answer lives. A profile that
     MOVES the border takes the port with it; one that ripples about the
     box leaves the port on the box and tells the line's end and its
     arrowhead how far to go (see sinkEnds). */
  const prof = borderProfileOf(n, ring || 0);
  const nrm = SIDE_NORMAL[side] || {x:0, y:0};
  let drop = 0, sunk = 0;
  if(prof && prof.structural){
    const move = prof.offsetAt(side, at.x, at.y);
    at.x += nrm.x * move; at.y += nrm.y * move;
    /* How far this port stands INSIDE the box the router reasons with —
       the obstacle the other connectors keep out of, and the box this
       one's own run-out is measured from. A quarter of the way along a
       portrait's top edge the rim is a tenth of its width down inside the
       square, so a run-out of the ordinary length left the corner, and
       everything the router hangs off it, still inside the box and over
       the picture. See stubLength, which spends it. */
    sunk = Math.max(0, -move);
  } else if(prof){
    drop = prof.offsetAt(side, at.x, at.y);
  }
  /* `span` is the length shared out along this side, `slots` how many
     connectors are sharing it, `slot` which one this is — the spacing, and
     the whole of what decides where a port stands. */
  return {x:at.x, y:at.y, side, ring:ring||0, step, wavy, rings, drop, sunk,
          // How far the border can swing either side of the box — what a
          // line with no head has to get under to be sure of touching.
          band: prof ? (prof.amp || 0) : 0,
          owner: n.id, span: sideIsVertical(side) ? w : y + h - bodyTop,
          slot: i, slots: count};
}
/* A port does not travel along its side at all, and the three helpers
   that let it — portSlack, movePortAlong, nudgePortAlong — are gone with
   the alignment pass that was their only caller. The end of a connector
   is fastened where the geometry put it; the bending happens along the
   line. A rippled border's drop is therefore worked out once, where the
   port is, and never again at some new place along the side. */
/* `cut`, when given, is asked for each leg by the index of the point it
   ends at, and what it answers is written on that leg before the leg
   ends: a hop over a crossing line (seatHops) is spliced in that way, so
   the corners are rounded exactly as they would be without it. */
function roundedPath(pts, r, cut){
  if(r >= CURVE_CORNER_R) return polylinePath(curveThrough(pts, CURVE_STEP));
  if(pts.length<=2) return `M${pts[0].x},${pts[0].y}${cut ? cut(1) : ''} L${pts[1].x},${pts[1].y}`;
  const segLen=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
  let d = `M${pts[0].x},${pts[0].y}`;
  for(let i=1;i<pts.length-1;i++){
    if(cut) d += cut(i);
    const prev=pts[i-1], cur=pts[i], next=pts[i+1];
    const l1=segLen(prev,cur), l2=segLen(cur,next);
    /* Two corners sharing a leg each get half of it, so their arcs cannot
       run into one another. A leg that ends at a PORT has no corner at its
       far end to share with, so the arc may use all of it — which is what
       keeps the bend the same shape whether the run-out from the entry is
       long or short. Without that, a connector between two close entries
       had its corners squeezed down to nearly square while a long one kept
       generous ones, and the two read as different kinds of line. */
    const cap1 = (i === 1) ? l1 : l1/2;
    const cap2 = (i === pts.length-2) ? l2 : l2/2;
    const rr=Math.max(0, Math.min(r, cap1, cap2));
    const ax = l1 ? (prev.x-cur.x)/l1 : 0, ay = l1 ? (prev.y-cur.y)/l1 : 0;
    const bx = l2 ? (next.x-cur.x)/l2 : 0, by = l2 ? (next.y-cur.y)/l2 : 0;
    /* Not every point in the list is a corner. The run-out points are kept
       through the tidy pass on purpose — the clearance check identifies
       them by position — so a connector that leaves an entry and goes
       straight on arrives here with two or three points sitting on one
       line, and each of them was written out as its own curve. Straight
       curves, so nothing showed; but the connector was three commands
       longer than it needed to be for every one of them, and any rounding
       in the arithmetic had somewhere to become a visible kink. A point
       whose two legs point the same way is passed straight through. */
    if(Math.abs(ax + bx) < 1e-6 && Math.abs(ay + by) < 1e-6) continue;
    /* …and neither is a point sitting on top of its neighbour. A corner
       needs two legs; a leg of no length gives it no direction to turn
       from, and what came out was `L here Q here here` — an arc of zero
       radius at a place where the line does not bend. Invisible, and
       still a corner as far as anything counting them is concerned,
       which is how a lineage squeezed into a short run-out came to be
       reported as carrying a kink it did not have. */
    if(l1 < 0.01 || l2 < 0.01) continue;
    /* A square corner is just the corner — see edgeCornerR. Written as an
       arc of no radius it was square to look at and still a curve to
       anything reading the path. */
    if(rr <= 0){ d += ` L${cur.x},${cur.y}`; continue; }
    d += ` L${cur.x+ax*rr},${cur.y+ay*rr} Q${cur.x},${cur.y} ${cur.x+bx*rr},${cur.y+by*rr}`;
  }
  const last = pts[pts.length-1];
  if(cut) d += cut(pts.length-1);
  d += ` L${last.x},${last.y}`;
  return d;
}
// Corner radius for edge elbows - a fixed constant that echoes the rx:5 on
// node boxes; not user-adjustable (routing/line-style are, per edge).
// Small enough that the shortest run-out a connector is ever given still
// has room for the full arc, so every elbow on the chart is the same shape.
const EDGE_CORNER_R = 6;
/* …unless the connector is asked for square corners, which turns every
   elbow into a plain right angle. A sinusoid ignores it: its wave is laid
   along a rounded line for the same reason a rippled border's is (see
   hasSquareCorners), and a wave cannot turn a right angle. */
/* A CURVE is the orthogonal route drawn as one smooth stroke.
 *
 * It goes where an elbowed connector goes — round the same entries,
 * through the same corridors, with the same marks to bend it by — and the
 * route's corners are not places it turns but places it is DRAWN TOWARDS:
 * the route is the control polygon of a clamped cubic B-spline, so the
 * line leaves its entry square, bows out towards the corners without
 * reaching them, and comes in square to the other. Two entries one above
 * the other, joined side to side, get the single bow a hand draws; the
 * first version kept the elbow's straight middle and only rounded its two
 * corners, which was a bracket, not a curve.
 *
 * A clamped spline starts and ends on its first and last points and
 * leaves along the first and last legs, so the arrowheads, which are set
 * from the route, sit exactly where the line meets them. Asked for square
 * corners as well, it is still a curve: the routing is the more specific
 * of the two choices. */
const CURVE_CORNER_R = 1e6;
const CURVE_STEP = 2;
/* The B-spline over `raw`, as points about `step` apart along it. A route
   with points in a line would pull the stroke straight there, so those
   are dropped first; two points are a straight line, three a parabola. */
/* `ends` says which ends carry a head ({start, end}): only those are laid
   straight (see straightenTail). */
function curveThrough(raw, step, ends){
  const M = mergeCollinear(raw);
  if(M.length < 3) return M.map(q=> ({x:q.x, y:q.y}));
  let c = M.length === 3 ? filletOver(M, step) : bsplineOver(easeCurveEnds(M), step);
  if(ends && ends.end) c = straightenTail(c);
  if(ends && ends.start) c = straightenTail(c.reverse()).reverse();
  return c;
}
/* A curve's last arrowhead's length, laid straight along the head.
 *
   The head is set on the chord of that stretch (see curveHeads), but the
   line it meets left the spline still bending: its last few units came in
   at a slant to the head and the stroke's square end stood a notch off the
   head's base. So the stretch under the head is made straight, on the
   head's own axis.
 *
   Only under a head. It was done at both ends whether or not they had
   one, so that turning a head on would not move the line — and a bare end
   leaving an entry where the curve turns hard was held straight for a
   dozen units and then made to turn in what was left, which is a kink
   with no head to excuse it. A head moves the line by those few units;
   that is the lesser surprise.
 *
   How the line gets onto that axis is the whole difficulty. It used to be
   by pulling the drawn points sideways onto it and easing the pull off
   over a few units — which is not a curve, it is a correction laid on one,
   and where the spline was turning hard near its end the correction
   showed as a kink: the stroke ran straight out of the entry and then
   broke onto the curve. Now the stretch between the axis and the curve is
   drawn afresh, as one cubic that leaves the spline along the spline's own
   direction and arrives on the axis along the axis: the same direction on
   both sides of both joins, so there is nothing for the eye to catch on. */
function straightenTail(c){
  if(c.length < 4) return c;
  let total = 0;
  for(let i = 1; i < c.length; i++) total += Math.hypot(c[i].x - c[i-1].x, c[i].y - c[i-1].y);
  /* Held straight a little past the head's base, so the line's own last
     step before the head is already on the axis; joined to the spline a
     few heads' lengths further back, where it has room to turn. */
  const hold = Math.min(ARROW_TRIM + 4, total / 4), ease = Math.min(ARROW_LEN * 3, total / 3);
  const tip = c[c.length - 1];
  const cut = cutAlong(c, 0, hold);
  const base = cut[cut.length - 1];
  const L = Math.hypot(tip.x - base.x, tip.y - base.y);
  if(!(L > 0.01)) return c;
  const ux = (tip.x - base.x) / L, uy = (tip.y - base.y) / L;
  // Where the spline is left: the point `hold + ease` back from the tip.
  let s = 0, j = c.length - 1;
  while(j > 1 && s < hold + ease){ s += Math.hypot(c[j].x - c[j-1].x, c[j].y - c[j-1].y); j--; }
  const J = c[j], pj = c[Math.max(0, j - 1)], nj = c[j + 1];
  const tl = Math.hypot(nj.x - pj.x, nj.y - pj.y);
  if(!(tl > 0)) return c;
  const tx = (nj.x - pj.x) / tl, ty = (nj.y - pj.y) / tl;
  const span = Math.hypot(base.x - J.x, base.y - J.y);
  const m = span / 3;
  const c1 = {x: J.x + tx * m, y: J.y + ty * m}, c2 = {x: base.x - ux * m, y: base.y - uy * m};
  const out = c.slice(0, j + 1);
  const steps = Math.max(2, Math.ceil(span / CURVE_STEP));
  for(let i = 1; i <= steps; i++){
    const t = i / steps, r = 1 - t;
    out.push({x: r*r*r*J.x + 3*r*r*t*c1.x + 3*r*t*t*c2.x + t*t*t*base.x,
              y: r*r*r*J.y + 3*r*r*t*c1.y + 3*r*t*t*c2.y + t*t*t*base.y});
  }
  const runs = Math.max(1, Math.ceil(L / CURVE_STEP));
  for(let i = 1; i <= runs; i++){
    const t = i / runs;
    out.push({x: base.x + (tip.x - base.x) * t, y: base.y + (tip.y - base.y) * t});
  }
  return out;
}
/* How a curve leaves and enters its entries (the owner's list of 1.11).
 *
 * The spline leaves along its first leg, and how hard it then turns is
 * set by how long that leg is against the next: the curvature where a
 * cubic starts goes as the next leg over the SQUARE of the first. The
 * first leg is a port's stub — a dozen units — and the next is the run
 * across to the other entry, a few hundred: the line left its entry
 * square and turned through a right angle in a couple of units, a hook,
 * then ran smoothly on as if nothing had happened.
 *
 * So the first and last legs are lengthened, along themselves, to a part
 * of the leg that follows them, as a hand drawing the line swings out
 * from the entry before it turns. Only the control polygon is: the line
 * still leaves the port square and still meets nothing it did not, and
 * an end whose stub is already long enough is left as it was. */
const CURVE_LEAD = 0.3, CURVE_LEAD_MAX = 120;
function easeCurveEnds(M){
  const P = M.map(q=> ({x:q.x, y:q.y}));
  const n = P.length - 1;
  const want = (a, b, c)=> Math.min(CURVE_LEAD_MAX, CURVE_LEAD * Math.hypot(c.x - b.x, c.y - b.y));
  const lead = [want(M[0], M[1], M[2]), want(M[n], M[n-1], M[n-2])];
  [[0, 1], [n, n-1]].forEach(([e, k], i)=>{
    const L = Math.hypot(M[k].x - M[e].x, M[k].y - M[e].y);
    if(!(L > 0) || L >= lead[i]) return;
    P[k] = {x: M[e].x + (M[k].x - M[e].x) / L * lead[i], y: M[e].y + (M[k].y - M[e].y) / L * lead[i]};
  });
  return P;
}
/* A route with one corner, drawn round it as wide as its two legs allow.
 *
   Three points used to be a parabola — the spline of a three-point
   polygon — which turns at the short leg's end as sharply as the legs
   are unequal: a stub of a dozen units into a run of two hundred came out
   a hook. A curve that leaves along one leg and arrives along the other
   cannot turn wider than the shorter of them without leaving the corner's
   box, so it turns on that radius: the shorter leg is all arc, the longer
   straight up to it, and equal legs are a quarter of a circle. */
function filletOver(P, step){
  const [a, b, c] = P;
  const L1 = Math.hypot(b.x - a.x, b.y - a.y), L2 = Math.hypot(c.x - b.x, c.y - b.y);
  if(!(L1 > 0) || !(L2 > 0)) return P.map(q=> ({x:q.x, y:q.y}));
  const u1 = {x: (b.x - a.x) / L1, y: (b.y - a.y) / L1}, u2 = {x: (c.x - b.x) / L2, y: (c.y - b.y) / L2};
  const r = Math.min(L1, L2);
  const s = {x: b.x - u1.x * r, y: b.y - u1.y * r}, e = {x: b.x + u2.x * r, y: b.y + u2.y * r};
  // A cubic's best stand-in for a circle's arc, for an angle of any size.
  const cos = Math.max(-1, Math.min(1, -(u1.x * u2.x + u1.y * u2.y)));
  const turn = Math.PI - Math.acos(cos);
  const k = r * 4 / 3 * Math.tan(turn / 4) / Math.max(1e-6, Math.tan(turn / 2));
  const c1 = {x: s.x + u1.x * k, y: s.y + u1.y * k}, c2 = {x: e.x - u2.x * k, y: e.y - u2.y * k};
  const st = step || CURVE_STEP;
  const out = [{x: a.x, y: a.y}];
  const line = (p, q)=>{
    const len = Math.hypot(q.x - p.x, q.y - p.y), m = Math.max(1, Math.ceil(len / st));
    for(let i = 1; i <= m; i++) out.push({x: p.x + (q.x - p.x) * i / m, y: p.y + (q.y - p.y) * i / m});
  };
  line(a, s);
  const arcN = Math.max(4, Math.ceil(r * turn / st));
  for(let i = 1; i <= arcN; i++){
    const t = i / arcN, w = 1 - t;
    out.push({x: w*w*w*s.x + 3*w*w*t*c1.x + 3*w*t*t*c2.x + t*t*t*e.x,
              y: w*w*w*s.y + 3*w*w*t*c1.y + 3*w*t*t*c2.y + t*t*t*e.y});
  }
  line(e, c);
  // Equal legs leave nothing straight; the repeated point is dropped.
  return out.filter((q, i)=> !i || Math.hypot(q.x - out[i-1].x, q.y - out[i-1].y) > 1e-6);
}
function bsplineOver(P, step){
  const p = Math.min(3, P.length - 1), n = P.length - 1;
  const span = n - p + 1;
  const knots = [];
  for(let i = 0; i <= n + p + 1; i++) knots.push(Math.min(span, Math.max(0, i - p)));
  let len = 0;
  for(let i = 1; i < P.length; i++) len += Math.hypot(P[i].x - P[i-1].x, P[i].y - P[i-1].y);
  const count = Math.max(8, Math.min(800, Math.ceil(len / (step || CURVE_STEP))));
  const at = (t)=>{
    let k = p;
    while(k < n && t >= knots[k + 1]) k++;
    const d = [];
    for(let j = 0; j <= p; j++) d.push({x: P[k - p + j].x, y: P[k - p + j].y});
    for(let r = 1; r <= p; r++){
      for(let j = p; j >= r; j--){
        const i = k - p + j;
        const den = knots[i + p - r + 1] - knots[i];
        const a = den ? (t - knots[i]) / den : 0;
        d[j] = {x: (1 - a) * d[j-1].x + a * d[j].x, y: (1 - a) * d[j-1].y + a * d[j].y};
      }
    }
    return d[p];
  };
  const out = [];
  for(let i = 0; i <= count; i++){
    const t = i === count ? span : span * i / count;
    out.push(i === count ? {x: P[n].x, y: P[n].y} : at(t));
  }
  return out;
}
/* A run of points with `a` taken off its start and `b` off its end,
   measured along it. */
function cutAlong(pts, a, b){
  if(pts.length < 2 || (!(a > 0) && !(b > 0))) return pts;
  const trimStart = (list, by)=>{
    let left = by;
    for(let i = 1; i < list.length; i++){
      const p = list[i-1], q = list[i], len = Math.hypot(q.x - p.x, q.y - p.y);
      if(len >= left){
        const t = len ? left / len : 0;
        return [{x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t}, ...list.slice(i)];
      }
      left -= len;
    }
    return list.slice(-1);
  };
  let out = a > 0 ? trimStart(pts, a) : pts;
  if(b > 0) out = trimStart(out.slice().reverse(), b).reverse();
  return out.length > 1 ? out : pts;
}
function polylinePath(pts){
  return pts.map((q, i)=> `${i ? 'L' : 'M'}${+q.x.toFixed(2)},${+q.y.toFixed(2)}`).join(' ');
}
function edgeCornerR(style){
  if(style && style.routing === 'curve') return CURVE_CORNER_R;
  return (style && style.square) ? 0 : EDGE_CORNER_R;
}

/* ---------------------------------------------------------------------
   A rectangle whose four sides ripple — the 'pocket reality' archetype,
   echoing the wavy connector style.

   Each side carries a whole number of arcs, laid out from its own corner,
   so a side starts and ends on the baseline and the four corners meet
   without a step. The arcs alternate which way they bulge, and they are
   set shallower here than on a connector: a border has to read as an edge
   that ripples rather than as a row of scallops stuck to a box, and a
   shallow ripple is also what lets two rings nest at the ordinary spacing.
   ------------------------------------------------------------------ */
/* ---------------------------------------------------------------------
   Waves, drawn along a line rather than instead of one.

   Every earlier attempt built the wavy shape from scratch: arcs laid out
   run by run, a phase grid to keep neighbouring runs and rings in step,
   flats so a crest never sat on a corner, and a separate piece of
   arithmetic answering "where exactly is this border" for anything that
   had to meet it. Each of those was a place for the wave to disagree with
   itself, and the corners were the worst of them — a wave cannot turn a
   right angle, so it stopped short of every bend and started again after.

   This draws the ORDINARY line first — the same rounded polyline every
   other connector is drawn as, the same rounded rectangle every other
   border is — and then runs a wave ALONG it: the path is walked at even
   steps and each point is pushed out along its own normal by
   `amp * sin(2π s / λ)`, where s is how far along the line the point is.
   A corner is not a special case any more: the line curves and the wave
   goes round with it. There is no phase grid, because the phase is the
   distance travelled; there are no flats, because there is nothing to
   protect; and where the border is at any point is the one line of
   arithmetic above rather than a second implementation of the drawing.

   The wavelength is stretched a hair so a whole number of waves fits the
   line exactly, which is what makes a closed border meet itself and an
   open run start and end on the baseline.
   ------------------------------------------------------------------ */
/* How finely the line is walked, as a fraction of one wavelength. Eight
   steps a wave is smooth at these amplitudes and keeps the drawn path
   short enough not to matter. */
/* How many samples one wavelength is drawn from. The wave is emitted as
   CURVES rather than as a chain of straight segments (see smoothPath), and
   a curve through six points a wavelength is smoother than a polyline
   through ten was — and shorter to write down. A sine drawn as line
   segments is a zigzag with the corners rounded off by nothing at all:
   at the sizes this chart is read at, the eye finds every one of them. */
const WAVE_STEP_DIV = 6;
/* The line itself, as points, with its corners already rounded — a
   rounded polyline sampled at roughly `step` apart, carrying the distance
   travelled with each point so the wave knows where it is. */
function sampleRounded(pts, r, step){
  const out = [];
  let run = 0;
  const push = (x, y)=>{
    const last = out[out.length-1];
    if(last){
      const d = Math.hypot(x - last.x, y - last.y);
      if(d < 1e-9) return;
      run += d;
    }
    out.push({x, y, s: run});
  };
  const line = (ax, ay, bx, by)=>{
    const len = Math.hypot(bx-ax, by-ay);
    const n = Math.max(1, Math.ceil(len / step));
    for(let i = 1; i <= n; i++) push(ax + (bx-ax)*i/n, ay + (by-ay)*i/n);
  };
  const quad = (ax, ay, cx, cy, bx, by)=>{
    const rough = Math.hypot(cx-ax, cy-ay) + Math.hypot(bx-cx, by-cy);
    const n = Math.max(2, Math.ceil(rough / step));
    for(let i = 1; i <= n; i++){
      const t = i/n, mt = 1 - t;
      push(mt*mt*ax + 2*mt*t*cx + t*t*bx, mt*mt*ay + 2*mt*t*cy + t*t*by);
    }
  };
  if(!pts || pts.length < 2) return out;
  push(pts[0].x, pts[0].y);
  let from = {x: pts[0].x, y: pts[0].y};
  for(let i = 1; i < pts.length - 1; i++){
    const a = pts[i-1], c = pts[i], b = pts[i+1];
    const l1 = Math.hypot(c.x-a.x, c.y-a.y), l2 = Math.hypot(b.x-c.x, b.y-c.y);
    if(l1 < 1e-9 || l2 < 1e-9) continue;
    const rr = Math.max(0, Math.min(r, l1/2, l2/2));
    const inX = c.x + (a.x-c.x)/l1*rr, inY = c.y + (a.y-c.y)/l1*rr;
    const outX = c.x + (b.x-c.x)/l2*rr, outY = c.y + (b.y-c.y)/l2*rr;
    line(from.x, from.y, inX, inY);
    quad(inX, inY, c.x, c.y, outX, outY);
    from = {x: outX, y: outY};
  }
  const end = pts[pts.length-1];
  line(from.x, from.y, end.x, end.y);
  return out;
}
/* A smooth line through a row of points.
 *
 * Catmull-Rom, written out as cubic Béziers — the curve passes through
 * every point it is given and its tangent at each one is the direction
 * from the point before to the point after, which is exactly what a wave
 * sampled at even distances wants. The alternative was to draw the samples
 * as straight segments, and that is a zigzag: however finely a sine is
 * sampled, every sample is a corner, and on a stroked line at any zoom the
 * corners are what the eye picks up first.
 *
 * It is the only thing in this file that turns points into a path, so any
 * line style built out of samples is smooth for free. */
function smoothPath(pts, closed){
  if(!pts || !pts.length) return '';
  const f = (p)=> `${p.x.toFixed(2)},${p.y.toFixed(2)}`;
  const list = pts.slice();
  /* A closed outline is handed back with its last point on top of its
     first; the curve closes itself, so the duplicate would only be a
     zero-length segment with an undefined tangent. */
  if(closed && list.length > 2){
    const a = list[0], b = list[list.length-1];
    if(Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6) list.pop();
  }
  if(list.length === 1) return `M${f(list[0])}`;
  if(list.length === 2) return `M${f(list[0])} L${f(list[1])}`;
  const n = list.length;
  const at = (i)=> closed ? list[((i % n) + n) % n] : list[Math.max(0, Math.min(n - 1, i))];
  let d = `M${f(list[0])}`;
  const last = closed ? n : n - 1;
  for(let i = 0; i < last; i++){
    const p0 = at(i-1), p1 = at(i), p2 = at(i+1), p3 = at(i+2);
    d += ` C${f({x: p1.x + (p2.x - p0.x)/6, y: p1.y + (p2.y - p0.y)/6})}` +
         ` ${f({x: p2.x - (p3.x - p1.x)/6, y: p2.y - (p3.y - p1.y)/6})}` +
         ` ${f(p2)}`;
  }
  return d + (closed ? ' Z' : '');
}
/* The wave's own length, once it has been stretched to fit `len` exactly.
   Whole waves only: an open run then begins and ends on its baseline, and
   a closed one meets itself. */
function waveLambda(len, want){
  const n = Math.max(1, Math.round(len / want));
  return len / n;
}
/* How far the wave stands off the line at distance `s` along it. Positive
   is to the LEFT of the direction of travel — (-dy, dx) — so a caller
   choosing a sign is choosing a side. */
function waveOffsetAt(s, amp, lam){
  return amp * Math.sin(2 * Math.PI * s / lam);
}
/* The wave, as a path. `trim` (from, to) is the stretch actually drawn:
   an arrowhead covers the rest, and the wave is faded out over half a
   wavelength as it reaches a trimmed end so the visible line meets the
   head on the baseline rather than half-way up a crest. */
/* The points a wave is DRAWN from — the one place the shape exists.
 *
 * Everything that has to know where a wavy line really is reads this
 * array: the path emitter below, and the border query that tells a
 * connector where to stop (see pocketOutline). They cannot disagree about
 * a sign, a phase or a corner, because there is only one answer and both
 * of them read it. That is the whole point: the last three rounds each
 * had a version of "the drawing moved and the connectors did not", and
 * each was fixed by writing the same arithmetic out a second time. */
function waveOffsetPoints(samples, amp, lam, from, to, closed){
  if(!samples || !samples.length) return [];
  const total = samples[samples.length-1].s;
  const lo = Math.max(0, from || 0);
  const hi = Math.min(total, (typeof to === 'number') ? to : total);
  const fade = lam / 2;
  /* A trimmed end lands exactly where it was asked to, not on the last
     sample short of it. Samples are a sixth of a wave apart, and dropping
     whatever lay past the last whole one ended the line up to that much
     before its arrowhead — a gap behind the head that came and went as the
     route changed length, since a move or a new bend shifts where the
     samples fall. The end point is put on the stretch between the two
     samples either side of it, and takes that stretch's direction. */
  const between = (s)=>{
    for(let i = 1; i < samples.length; i++){
      const a = samples[i-1], b = samples[i];
      if(b.s < s - 1e-6) continue;
      const t = b.s > a.s ? (s - a.s) / (b.s - a.s) : 0;
      return {x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, s, a, b};
    }
    return null;
  };
  const list = [];
  if(!closed && lo > 1e-6){ const q = between(lo); if(q) list.push(q); }
  samples.forEach((p, i)=>{
    if(p.s < lo + (list.length ? 1e-6 : -1e-6) || p.s > hi + 1e-6) return;
    if(!closed && hi < total - 1e-6 && p.s > hi - 1e-6) return;
    list.push({x: p.x, y: p.y, s: p.s,
               a: samples[Math.max(0, i-1)], b: samples[Math.min(samples.length-1, i+1)]});
  });
  if(!closed && hi < total - 1e-6){ const q = between(hi); if(q) list.push(q); }
  const out = [];
  for(let i = 0; i < list.length; i++){
    const p = list[i];
    const a = p.a, b = p.b;
    let dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    /* The wave is faded out over half a wavelength as it reaches a trimmed
       end, so the visible line meets whatever covers the rest — an
       arrowhead, usually — on its baseline rather than half-way up a
       crest. */
    /* …and it is held flat for a quarter of a wave before that end, so
       the line runs into the head along the head's own axis. Faded right
       up to the end it still swung into the head from one side — on a
       curve, where the head's axis and the wave's last swing disagree
       most, the end of the line stood off the back of the head as a gap
       with a hook in it. */
    const hold = lam / 4;
    let k = 1;
    if(!closed){
      if(lo > 0.01) k = Math.min(k, Math.max(0, (p.s - lo - hold) / fade));
      if(hi < total - 0.01) k = Math.min(k, Math.max(0, (hi - p.s - hold) / fade));
    }
    const off = waveOffsetAt(p.s, amp, lam) * k;
    out.push({x: p.x - dy*off, y: p.y + dx*off, s: p.s, bx: p.x, by: p.y});
  }
  return out;
}
// Many small scallops rather than a few big ones: a fine ripple reads as
// a deliberate frame, where a long slow wave just looks like a wobbly box.
/* A ripple, not a squiggle.
 *
 * Six was a zigzag: at that length the wave's own sides are steeper than
 * they are long, so whatever it is drawn with — segments or curves — what
 * the eye reads is a row of teeth. Ten gives each half-wave room to be a
 * curve, and against an amplitude of one and a half it reads as an edge
 * that ripples rather than as a saw. */
const POCKET_WAVELEN = 10;
// How far a ripple stands off its own baseline — the height of one
// half-wave, and so how deep a pocket reality's border really is. Declared
// here rather than up beside the other border constants because it is
// derived from the two above it.
/* Shallower than a connector's, deliberately.
 *
 * A connector's wave is the whole of the line — it can afford to swing.
 * A pocket's is a BORDER: it has to read as an edge that ripples, not as a
 * row of scallops stuck to a box, and at a connector's 5.3 the crests were
 * tall enough to be shapes in their own right. At 1.6 they were barely
 * there. This sits between the two, and is only possible because the rings
 * share one phase grid (wavyRectPath, wavySideOpenPath) and so stay exactly the ring
 * spacing apart however deep the ripple is. */
/* How far the ripple swings either side of the border it is drawn along.
   Enough to read as an edge that ripples, and shallow enough that two
   rings a step apart keep daylight between them. */
const POCKET_AMP = 1.5;
// Kept under its old name for the things measured against the ripple's
// depth — see POCKET_DEEP, which is now simply the amplitude.
const POCKET_LIFT = POCKET_AMP;
/* Held back from the rx an ordinary entry's rectangle uses: the ripple
   wants as much of each side as it can get, and a wave goes round a small
   corner as happily as along a straight. */
const POCKET_CORNER_R = 2.5;
/* The outline, waved — the points pocketOutline lays out, and nothing
   else. `out` is how far the outline stands outside the entry's own box
   (see pocketOutline), which is where its waves are measured from. */
function wavyRectPath(x, y, w, h, out){
  const o = pocketOutline(x, y, w, h, out);
  if(!o) return roundedRectPath(x, y, w, h, POCKET_CORNER_R);
  return smoothPath(o.drawn, true);
}
/* A plain rounded rectangle, for the entry too small to carry a wave. */
function roundedRectPath(x, y, w, h, r){
  const rr = Math.max(0, Math.min(r, w/2, h/2));
  return `M${(x+rr).toFixed(2)},${y.toFixed(2)} H${(x+w-rr).toFixed(2)}` +
         ` Q${(x+w).toFixed(2)},${y.toFixed(2)} ${(x+w).toFixed(2)},${(y+rr).toFixed(2)}` +
         ` V${(y+h-rr).toFixed(2)} Q${(x+w).toFixed(2)},${(y+h).toFixed(2)} ${(x+w-rr).toFixed(2)},${(y+h).toFixed(2)}` +
         ` H${(x+rr).toFixed(2)} Q${x.toFixed(2)},${(y+h).toFixed(2)} ${x.toFixed(2)},${(y+h-rr).toFixed(2)}` +
         ` V${(y+rr).toFixed(2)} Q${x.toFixed(2)},${y.toFixed(2)} ${(x+rr).toFixed(2)},${y.toFixed(2)} Z`;
}
/* One side of that same outline, left open: the strip a reader grabs to
   draw a connector is the border lit up, so it has to be the very same
   curve. Cut out of the outline's own drawn points rather than drawn
   again; the wave is already at rest where a side ends, so the cut needs
   no fading. */
function wavySideOpenPath(x, y, w, h, side, out){
  const o = pocketOutline(x, y, w, h, out);
  if(!o) return '';
  const r = o.r, eps = 1e-6;
  const on = {
    top:    q=> Math.abs(q.by - y) < eps && q.bx >= x + r - eps && q.bx <= x + w - r + eps,
    right:  q=> Math.abs(q.bx - (x + w)) < eps && q.by >= y + r - eps && q.by <= y + h - r + eps,
    bottom: q=> Math.abs(q.by - (y + h)) < eps && q.bx >= x + r - eps && q.bx <= x + w - r + eps,
    left:   q=> Math.abs(q.bx - x) < eps && q.by >= y + r - eps && q.by <= y + h - r + eps
  }[side];
  if(!on) return '';
  /* The outline closes on the top-left corner, so its last point repeats
     its first on the top side; walking all but that keeps each side one
     unbroken run in drawing order. */
  const pts = o.drawn.slice(0, -1).filter(on);
  return pts.length > 1 ? smoothPath(pts, false) : '';
}

// ---- obstacle-avoiding orthogonal routing -------------------------------
// If an elbow's direct path would cut straight through some OTHER node's
// box (one it isn't actually connecting to), it should skirt around that
// node instead of overlapping it. Only orthogonal routing gets this — a
// straight or sinusoid line has no axis-aligned segments to reroute.
function segIntersectsRect(x1,y1,x2,y2,rect){
  if(Math.abs(x1-x2) < 0.5){ // vertical segment at x=x1
    const x=x1, segY0=Math.min(y1,y2), segY1=Math.max(y1,y2);
    if(x < rect.x0 || x > rect.x1) return false;
    return segY1 > rect.y0 && segY0 < rect.y1;
  }
  if(Math.abs(y1-y2) < 0.5){ // horizontal segment at y=y1
    const y=y1, segX0=Math.min(x1,x2), segX1=Math.max(x1,x2);
    if(y < rect.y0 || y > rect.y1) return false;
    return segX1 > rect.x0 && segX0 < rect.x1;
  }
  return false; // diagonal segments never occur in orthogonal routing
}
/* Does a straight run cross an axis-aligned box? Liang–Barsky, so a
   DIAGONAL run counts — the router's own test above answers "no" to
   everything that is not level or upright, which is every lineage of an
   amalgam. */
/* The regression suite uses it as the reference answer the drawing's own
   shortcuts are checked against, and a drag uses it to tell whether a
   held route now runs through a carried entry (see heldRoute). */
function segHitsBox(x1, y1, x2, y2, bx0, by0, bx1, by1){
  let t0 = 0, t1 = 1;
  const dx = x2 - x1, dy = y2 - y1;
  const p = [-dx, dx, -dy, dy];
  const q = [x1 - bx0, bx1 - x1, y1 - by0, by1 - y1];
  for(let i = 0; i < 4; i++){
    if(Math.abs(p[i]) < 1e-9){ if(q[i] < 0) return false; continue; }
    const r = q[i] / p[i];
    if(p[i] < 0){ if(r > t1) return false; if(r > t0) t0 = r; }
    else       { if(r < t0) return false; if(r < t1) t1 = r; }
  }
  return true;
}
// Bounding boxes (with a small margin) of every node except the ones this
// edge actually connects — those are excluded since the path is *supposed*
// to touch them.
/* The boxes a connector has to keep out of.

   Every edge asks for this twice — once for the full set and once with its
   own two endpoints left out — so on a chart of 120 entries a single
   redraw was building twenty-eight THOUSAND rectangle objects, all of them
   identical from one edge to the next. The set only changes when the
   entries move, and the entries only move between redraws, so it is built
   once per pass and then shared: asking for a subset now filters that one
   array instead of walking every node again.

   `obstacleEpoch` is bumped wherever geometry changes, which is the same
   moment redrawEdges is about to run. */
let obstacleEpoch = 0;
let obstacleAllCache = null, obstacleAllEpoch = -1;
function invalidateObstacles(){ obstacleEpoch++; }
function obstacleAll(){
  if(obstacleAllEpoch === obstacleEpoch && obstacleAllCache) return obstacleAllCache;
  obstacleAllCache = buildObstacleRects();
  obstacleAllCache.index = obstacleIndexOf(obstacleAllCache);
  obstacleAllEpoch = obstacleEpoch;
  return obstacleAllCache;
}
function obstacleRects(excludeIds){
  const all = obstacleAll();
  if(!excludeIds || !excludeIds.size) return all;
  const some = all.filter(r=> !excludeIds.has(r.id));
  // The subset is asked through the whole set's index, minus the same ids.
  some.index = all.index; some.skip = excludeIds;
  return some;
}
/* The boxes a segment can cross, without asking every box.
 *
 * The router tests each leg of each candidate shape of each connector
 * against every box: at six hundred entries, moving one entry spent about
 * a hundred milliseconds in that walk alone. But a leg is level or upright
 * (segIntersectsRect answers no to anything else), so the only boxes it can
 * cross are those standing across its one coordinate. Each box is filed in
 * every band of x it spans, and of y; a band is sorted by where its boxes
 * start along the other axis, and remembers its tallest, so a leg reads
 * only the boxes that begin within its reach. Every box that could answer
 * yes is still asked, by the same test, so a route cannot come out
 * differently — the suite compares them ("the router asks only the boxes a
 * leg can cross"). */
const OBSTACLE_BAND = 128;
function obstacleIndexOf(rects){
  const file = (map, lo, hi, r, from)=>{
    for(let b = Math.floor(lo / OBSTACLE_BAND); b <= Math.floor(hi / OBSTACLE_BAND); b++){
      if(!map.has(b)) map.set(b, {list: [], reach: 0});
      const band = map.get(b);
      band.list.push(r);
      band.reach = Math.max(band.reach, from(r));
    }
  };
  const v = new Map(), h = new Map();
  rects.forEach(r=>{
    if(!(r.x1 - r.x0 < 1e6 && r.y1 - r.y0 < 1e6)) return;   // nothing sane to file; asked by walking
    file(v, r.x0, r.x1, r, q=> q.y1 - q.y0);
    file(h, r.y0, r.y1, r, q=> q.x1 - q.x0);
  });
  v.forEach(b=> b.list.sort((a, c)=> a.y0 - c.y0));
  h.forEach(b=> b.list.sort((a, c)=> a.x0 - c.x0));
  const odd = rects.filter(r=> !(r.x1 - r.x0 < 1e6 && r.y1 - r.y0 < 1e6));
  return {v, h, odd};
}
// Calls visit(rect) for every box of `rects` this segment might cross —
// a superset of the ones segIntersectsRect says it does.
function obstaclesNear(rects, x1, y1, x2, y2, visit){
  const index = rects.index;
  if(!index){ for(const r of rects) if(visit(r) === false) return; return; }
  const skip = rects.skip;
  let band, lo, hi, start;
  if(Math.abs(x1 - x2) < 0.5){
    band = index.v.get(Math.floor(x1 / OBSTACLE_BAND));
    lo = Math.min(y1, y2); hi = Math.max(y1, y2); start = r=> r.y0;
  } else if(Math.abs(y1 - y2) < 0.5){
    band = index.h.get(Math.floor(y1 / OBSTACLE_BAND));
    lo = Math.min(x1, x2); hi = Math.max(x1, x2); start = r=> r.x0;
  } else return;
  for(const r of index.odd) if(!(skip && skip.has(r.id)) && visit(r) === false) return;
  if(!band) return;
  // A unit of slack, so rounding in a box's own size can never leave it out.
  const list = band.list, from = lo - band.reach - 1;
  // The first box that could still reach the segment.
  let a = 0, b = list.length;
  while(a < b){ const m = (a + b) >> 1; if(start(list[m]) < from) a = m + 1; else b = m; }
  for(let i = a; i < list.length; i++){
    const r = list[i];
    if(start(r) >= hi) break;
    if(skip && skip.has(r.id)) continue;
    if(visit(r) === false) return;
  }
}
function buildObstacleRects(){
  const rects = [];
  nodes.forEach((n,id)=>{
    // Free-standing pictures and text blocks are decoration laid over the
    // chart, not stations on it. Routing around them would bend the
    // lineage out of shape to dodge a caption — and a backdrop image would
    // make the whole area impassable — so the router simply doesn't see
    // them; a connector crosses them the way it crosses the grid.
    if(n.shape === 'image' || n.shape === 'textbox') return;
    /* Nor a callout. It is a remark ABOUT the drawing rather than a part
       of what the drawing describes, and it is placed by hand beside the
       very connector it belongs to — so treating it as something to route
       around made every connector bend to avoid the note explaining it. A
       line crosses a callout the way it crosses a caption. */
    if(n.shape === 'callout') return;
    /* Nor an array: everything in it is reached by crossing its frame. */
    if(n.shape === 'array') return;
    rects.push({id, x0:n.x-6, y0:n.y-6, x1:n.x+n.w+6, y1:n.y+n.h+6});
  });
  return rects;
}

/* =========================================================================
   DASHES LAID SIDE BY SIDE
   -------------------------------------------------------------------------
   A dash pattern is measured from a path's start and runs on round every
   corner, so where it happens to be when it reaches one is chance: half a
   dash on one side, a gap swallowing the corner, a dot just short of it.
   Each side of a border and each leg of a connector is given its own
   pattern instead (the owner's list of 25.11), stretched or squeezed a
   little to start and end on a whole dash, so every corner is one dash
   turning it — the way a draughtsman dashes a box.
 *
   Worked out from the path's own commands: a straight run is a side, a
   curve (a rounded corner, a hop) is a turn whose middle is where one
   side gives way to the next, and two straight runs meeting at an angle
   meet at a corner. The answer is a dasharray that sums to the path's
   length, and the offset that puts its start where the path starts. */
function pathRuns(d){
  const tok = String(d || '').match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi);
  if(!tok) return null;
  const segs = [];
  let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, closed = false;
  const num = ()=> +tok[i++];
  const line = (nx, ny)=>{
    const len = Math.hypot(nx - x, ny - y);
    if(len > 1e-6) segs.push({len, curve: false, dx: (nx - x) / len, dy: (ny - y) / len});
    x = nx; y = ny;
  };
  const bez = (pts)=>{
    let len = 0, px = x, py = y;
    const n = pts.length - 1;
    for(let k = 1; k <= 8; k++){
      const t = k / 8;
      /* de Casteljau on [here, …pts] */
      let q = [{x, y}].concat(pts);
      while(q.length > 1){ const r = []; for(let m = 0; m + 1 < q.length; m++) r.push({x: q[m].x + (q[m+1].x - q[m].x) * t, y: q[m].y + (q[m+1].y - q[m].y) * t}); q = r; }
      len += Math.hypot(q[0].x - px, q[0].y - py); px = q[0].x; py = q[0].y;
    }
    if(len > 1e-6) segs.push({len, curve: true});
    x = pts[n].x; y = pts[n].y;
  };
  while(i < tok.length){
    if(/[A-Za-z]/.test(tok[i])) cmd = tok[i++];
    if(cmd === 'M'){ x = sx = num(); y = sy = num(); if(segs.length) return null; cmd = 'L'; }
    else if(cmd === 'L') line(num(), num());
    else if(cmd === 'H') line(num(), y);
    else if(cmd === 'V') line(x, num());
    else if(cmd === 'Q'){ const a = {x: num(), y: num()}, b = {x: num(), y: num()}; bez([a, b]); }
    else if(cmd === 'C'){ const a = {x: num(), y: num()}, b = {x: num(), y: num()}, c = {x: num(), y: num()}; bez([a, b, c]); }
    else if(cmd === 'Z' || cmd === 'z'){ line(sx, sy); closed = true; if(i < tok.length) return null; }
    else return null;
    if(!Number.isFinite(x) || !Number.isFinite(y)) return null;
  }
  return segs.length ? {segs, closed} : null;
}
/* The lengths of the sides, from one corner's middle to the next. For a
   closed outline the piece that runs over the seam is put first, with
   how far into it the path starts. */
function runPieces(runs){
  const pieces = [];
  let acc = 0, prev = null;
  runs.segs.forEach(s=>{
    if(s.curve){
      acc += s.len / 2; pieces.push(acc); acc = s.len / 2; prev = null; return;
    }
    if(prev && prev.dx * s.dx + prev.dy * s.dy < 0.86){ pieces.push(acc); acc = 0; }
    acc += s.len; prev = s;
  });
  if(!runs.closed){ pieces.push(acc); return {pieces, offset: 0}; }
  /* The tail runs on into the first side: one piece over the seam. If
     the seam is itself a corner (two straight sides meeting there), the
     tail is a side of its own. */
  const first = runs.segs[0], last = runs.segs[runs.segs.length - 1];
  const seamIsCorner = !first.curve && !last.curve && (first.dx * last.dx + first.dy * last.dy < 0.86);
  if(seamIsCorner){ pieces.push(acc); return {pieces, offset: 0}; }
  if(!pieces.length) return {pieces: [acc], offset: 0};
  pieces[0] += acc;
  return {pieces, offset: acc};
}
function fittedDash(d, dash){
  const pat = String(dash || '').trim().split(/[\s,]+/).map(Number).filter(v=> v >= 0);
  if(pat.length < 2 || pat.length % 2) return null;
  const runs = pathRuns(d);
  if(!runs) return null;
  const {pieces, offset} = runPieces(runs);
  const P = pat.reduce((a, b)=> a + b, 0), d0 = pat[0];
  const out = [];
  const push = (v, isDash)=>{
    /* A dash ending a side and the one starting the next are one dash. */
    if(isDash && out.length % 2 === 1){ out[out.length - 1] += v; return; }
    if(!isDash && out.length % 2 === 0){ out.push(0); }
    out.push(v);
  };
  pieces.forEach(L=>{
    if(!(L > 0)) return;
    const n = Math.max(0, Math.round((L - d0) / P));
    const k = L / (n * P + d0);
    for(let r = 0; r < n; r++) pat.forEach((v, j)=> push(v * k, j % 2 === 0));
    push(d0 * k, true);
  });
  if(out.length % 2) out.push(0);
  return {array: out.map(v=> v.toFixed(2)).join(' '), offset};
}
/* Puts the fitted pattern on a drawn path, or the plain one where the
   path is not one this can read. */
function fitDashOn(elm, dash){
  if(!elm || !dash) return;
  const f = fittedDash(elm.getAttribute('d'), dash);
  if(!f){ elm.setAttribute('stroke-dasharray', dash); return; }
  elm.setAttribute('stroke-dasharray', f.array);
  if(f.offset) elm.setAttribute('stroke-dashoffset', f.offset.toFixed(2));
  else elm.removeAttribute('stroke-dashoffset');
  elm.dataset.fitDash = dash;
}
/* …and the same for a rect, whose outline is worked out from its box. */
function rectOutlineD(x, y, w, h, rx){
  const r = Math.max(0, Math.min(rx || 0, w / 2, h / 2));
  const f = v=> (+v).toFixed(2);
  if(!r) return `M${f(x)},${f(y)} L${f(x + w)},${f(y)} L${f(x + w)},${f(y + h)} L${f(x)},${f(y + h)} Z`;
  return `M${f(x + r)},${f(y)} L${f(x + w - r)},${f(y)} Q${f(x + w)},${f(y)} ${f(x + w)},${f(y + r)}` +
         ` L${f(x + w)},${f(y + h - r)} Q${f(x + w)},${f(y + h)} ${f(x + w - r)},${f(y + h)}` +
         ` L${f(x + r)},${f(y + h)} Q${f(x)},${f(y + h)} ${f(x)},${f(y + h - r)}` +
         ` L${f(x)},${f(y + r)} Q${f(x)},${f(y)} ${f(x + r)},${f(y)} Z`;
}
