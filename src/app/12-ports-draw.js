const SIDE_OUT = {top:[0,-1], bottom:[0,1], left:[-1,0], right:[1,0]};
/* An arrowhead's tip goes on the port, for every archetype, rippled borders
   included. */
function portTip(port){
  /* The point the route already ends at; sinkEnds has put it on the real
     border. */
  return {x: port.x, y: port.y};
}
/* Every piece of a connector carries its two entries, so the tag filter finds
   heads and caps in their own layer. */
/* One ring's outline as a path (ripple, circle or rounded box), for clipping. */
function ringOutlinePath(n, ring){
  const grow = (ring || 0) * ringStepFor(n);
  const x = n.x - grow, y = n.y - grow, w = n.w + grow*2, h = n.h + grow*2;
  if(isWavyBorder(n)) return wavyRectPath(x, y, w, h, grow);
  if(isRoundShape(n)){
    const r = w/2, cx = x + w/2, cy = y + h/2;
    return `M${cx-r},${cy} a${r},${r} 0 1 0 ${r*2},0 a${r},${r} 0 1 0 ${-r*2},0 Z`;
  }
  const rr = hasSquareCorners(n) ? 0 : Math.max(0, 5 + grow);
  return `M${x+rr},${y} H${x+w-rr} A${rr},${rr} 0 0 1 ${x+w},${y+rr} ` +
         `V${y+h-rr} A${rr},${rr} 0 0 1 ${x+w-rr},${y+h} ` +
         `H${x+rr} A${rr},${rr} 0 0 1 ${x},${y+h-rr} ` +
         `V${y+rr} A${rr},${rr} 0 0 1 ${x+rr},${y} Z`;
}
/* The ground a ring cap may be drawn on: outside the ring's stroke (not its
   centre line), within the entry's outermost border. */
const ringCapClips = new Map();
/* Which cache a clip made here belongs to, so a carry can restore it
   (keepCarriedDrawing, 14-edges-draw.js). */
const edgeDefKeys = new Map();
function ringCapClipId(n, ring, reach){
  const key = n.id + '|' + ring;
  if(ringCapClips.has(key)) return ringCapClips.get(key);
  const id = defId('ringcap-', n.id) + '-r' + ring;
  const pad = Math.max(2, reach) + 3;
  const bx = n.x - pad, by = n.y - pad, bw = n.w + pad*2, bh = n.h + pad*2;
  const mask = el('mask', {id, maskUnits:'userSpaceOnUse', x:bx, y:by,
                           width:bw, height:bh}, edgeDefs);
  el('rect', {x:bx, y:by, width:bw, height:bh, fill:'#fff'}, mask);
  el('path', {d: ringOutlinePath(n, ring), fill:'#000', stroke:'#000',
              'stroke-width': BORDER_HALF * 2}, mask);
  ringCapClips.set(key, id);
  edgeDefKeys.set(id, [ringCapClips, key]);
  return id;
}
function drawRingCap(port, paint, dash, from, to, dbl, lineD){
  const ring = (port && port.ring) || 0;
  const out = port && SIDE_OUT[port.side];
  if(!out) return;
  /* How much of the entry's own border stands between this port and the open
     chart: the rings outside the one it meets (rings step outward). */
  const outside = Math.max(0, ((port && port.rings) || 1) - 1 - ring);
  /* Far enough to pass the outermost ring, ripple included. */
  const wave = (port && port.wavy) ? POCKET_DEEP + 1.5 : 0;
  const reach = outside ? outside * (port.step || RING_STEP) + 1 + wave : 0;
  if(reach <= 0) return;
  /* On a ripple the cap starts an amplitude further in, so it meets the border
     at a trough too. */
  /* The cap starts on the border, not where a buried headless line stops. */
  const startDrop = (port.wavy && typeof port.drop === 'number') ? port.drop : 0;
  const sx = port.x + out[0]*startDrop, sy = port.y + out[1]*startDrop;
  /* The cap is the connector's own path drawn again above the outer rings,
     clipped to the ring's outside, so it keeps the line's style and the head's
     trim. */
  const owner = nodes.get(port.owner);
  const clipId = (lineD && owner) ? ringCapClipId(owner, ring, reach) : null;
  const attrs = clipId ? {
    class: 'edge struct edge-cap',
    d: lineD, stroke: paint, mask: `url(#${clipId})`,
    'data-from': from || '', 'data-to': to || ''
  } : {
    class: 'edge struct edge-cap',
    d: `M${sx.toFixed(2)},${sy.toFixed(2)} L${(port.x + out[0]*reach).toFixed(2)},${(port.y + out[1]*reach).toFixed(2)}`,
    stroke: paint, 'data-from': from || '', 'data-to': to || ''
  };
  if(dash) attrs['stroke-dasharray'] = dash;
  /* …and a double line stays double. */
  if(dbl){
    el('path', Object.assign({}, attrs, {class: attrs.class + ' dbl-outer'}), arrowLayer);
    const inner = Object.assign({}, attrs, {class: attrs.class + ' dbl-inner'});
    delete inner.stroke;
    el('path', inner, arrowLayer);
    return;
  }
  el('path', attrs, arrowLayer);
}
/* Arrowheads go under the entry, so the border draws over the tip; a head
   belonging to an inner ring goes above. */
function arrowLayerFor(ring, port){
  const outside = Math.max(0, ((port && port.rings) || 1) - 1 - (ring || 0));
  return outside > 0 ? arrowLayer : edgeLayer;
}

/* The line stops at the head's back edge (a shade short of it), so a gradient
   line never shows through the head. */
const ARROW_TRIM = ARROW_LEN - 1.2;
function arrowTrimmed(from, to, trim){
  const t = (typeof trim === 'number') ? trim : ARROW_TRIM;
  const dx = to.x - from.x, dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  if(t <= 0 || len <= t) return {x: to.x, y: to.y};
  return {x: to.x - dx/len*t, y: to.y - dy/len*t};
}
/* How much line a head at this end covers; the same for every port. */
function headCut(port){
  return ARROW_TRIM;
}
// The same trim applied to the end (or start) of a routed point list, so a
// rounded or wavy path can be built already short of its arrowhead.
/* `cutIn`/`cutOut`, when given, say how much an end gives up — a T gives
   up less than an arrow does (see TEE_GAP). */
function trimForHeads(pts, headIn, headOut, portIn, portOut, cutIn, cutOut){
  if(!headIn && !headOut) return pts;
  const out = pts.map(p=>({...p}));
  if(headOut && out.length >= 2){
    const t = arrowTrimmed(out[out.length-2], out[out.length-1],
                           typeof cutOut === 'number' ? cutOut : headCut(portOut));
    out[out.length-1] = {...out[out.length-1], x:t.x, y:t.y};
  }
  if(headIn && out.length >= 2){
    const t = arrowTrimmed(out[1], out[0], typeof cutIn === 'number' ? cutIn : headCut(portIn));
    out[0] = {...out[0], x:t.x, y:t.y};
  }
  return out;
}
// The merged arrow of an amalgam, which has no single source entry.
function drawAmalgamArrow(port, cx, cy, ring, paint, toId, open){
  const tip = portTip(port);
  /* Cut off at the border it arrives at, like any head. */
  drawArrowHead(arrowLayerFor(ring, port), tip.x, tip.y,
                Math.atan2(port.y - cy, port.x - cx) * 180/Math.PI, paint, '', toId,
                (port && port.wavy) ? toId : null, (port && port.ring) || 0, open);
}
/* Everything outside an entry's outline, as a clip: heads are drawn over the
   entry and cut there, so on a ripple they stop exactly at the border. */
/* Keyed by entry and ring, so a head meeting a middle ring is cut at that ring. */
const outsideClips = new Map();
function outsideClipId(nodeId, ring){
  const r = Math.max(0, Math.round(ring || 0));
  const key = nodeId + '|' + r;
  if(outsideClips.has(key)) return outsideClips.get(key);
  const n = nodes.get(nodeId);
  if(!isWavyBorder(n)){ outsideClips.set(key, null); return null; }
  const id = defId('outside-', nodeId) + '-r' + r;
  const clip = el('clipPath', {id, clipPathUnits:'userSpaceOnUse'}, edgeDefs);
  const pad = 4000;
  /* Ring r's outline: the box grown by r steps, built as renderNodes draws it. */
  const grow = r * ringStepFor(n);
  const rx = n.x - grow, ry = n.y - grow, rw = n.w + grow*2, rh = n.h + grow*2;
  const box = `M${rx-pad},${ry-pad} H${rx+rw+pad} V${ry+rh+pad} H${rx-pad} Z `;
  el('path', {d: box + wavyRectPath(rx, ry, rw, rh, grow), 'clip-rule':'evenodd'}, clip);
  outsideClips.set(key, id);
  edgeDefKeys.set(id, [outsideClips, key]);
  return id;
}
/* Ends are painted opaque in the colour their translucent line looks on paper,
   so overlaps do not show darker. */
var headPaper = null;
const solidStops = new WeakMap();
function solidInk(paint){
  if(typeof paint !== 'string' || !paint) return paint;
  const grad = /^url\(#([^)]+)\)$/.exec(paint);
  if(grad){
    const g = document.getElementById(grad[1]);
    if(!g) return paint;
    if(solidStops.has(g)) return solidStops.get(g);
    const stops = [...g.querySelectorAll('stop')];
    let out = paint;
    if(stops.some(st=> rgbaOf(st.getAttribute('stop-color')).a < 1)){
      const copy = g.cloneNode(true);
      copy.id = g.id + '-solid';
      copy.querySelectorAll('stop').forEach(st=> st.setAttribute('stop-color', solidInk(st.getAttribute('stop-color'))));
      g.parentNode.appendChild(copy);
      out = `url(#${copy.id})`;
    }
    solidStops.set(g, out);
    return out;
  }
  const c = rgbaOf(paint);
  if(c.a >= 1) return paint;
  if(!headPaper){
    const svg = document.getElementById('canvas');
    headPaper = rgbaOf((svg && getComputedStyle(svg).getPropertyValue('--paper').trim()) || '#ffffff');
  }
  const mix = k=> Math.round(c[k] * c.a + headPaper[k] * (1 - c.a));
  return `rgb(${mix('r')},${mix('g')},${mix('b')})`;
}
/* Any colour CSS takes, as numbers: the browser reads it, so a name, a
   short hex with its see-through or an rgba() all come out the same. */
const rgbaCache = new Map();
function rgbaOf(color){
  if(rgbaCache.has(color)) return rgbaCache.get(color);
  if(!rgbaOf.ctx) rgbaOf.ctx = document.createElement('canvas').getContext('2d');
  const ctx = rgbaOf.ctx;
  ctx.fillStyle = '#000';
  ctx.fillStyle = String(color || '#000');
  const v = ctx.fillStyle;
  let out;
  if(v[0] === '#') out = {r: parseInt(v.slice(1, 3), 16), g: parseInt(v.slice(3, 5), 16), b: parseInt(v.slice(5, 7), 16), a: 1};
  else {
    const m = v.match(/[\d.]+/g) || [0, 0, 0, 1];
    out = {r: +m[0], g: +m[1], b: +m[2], a: m.length > 3 ? +m[3] : 1};
  }
  rgbaCache.set(color, out);
  return out;
}
/* `open` draws the same head as two strokes, a ">" with nothing between
   them — see OPEN_CUT. */
function drawArrowHead(parent, x, y, angleDeg, fill, from, to, clipTo, clipRing, open){
  fill = solidInk(fill);
  const a = angleDeg * Math.PI / 180;
  const cos = Math.cos(a), sin = Math.sin(a);
  const at = (lx, ly)=> `${(x + lx*cos - ly*sin).toFixed(2)},${(y + lx*sin + ly*cos).toFixed(2)}`;
  const attrs = {class: open ? 'edge-arrow edge-open' : 'edge-arrow', 'data-from': from || '', 'data-to': to || ''};
  const clip = clipTo ? outsideClipId(clipTo, clipRing || 0) : null;
  if(clip) attrs['clip-path'] = `url(#${clip})`;
  const g = el('g', attrs, parent);
  if(open){
    /* Stroked at the line's weight, its point set back half that weight, so it
       meets the border where a filled head does. */
    const v = -OPEN_CUT;
    el('path', {d:`M${at(v - ARROW_LEN, -ARROW_HALF)} L${at(v, 0)} L${at(v - ARROW_LEN, ARROW_HALF)}`,
                fill: 'none', stroke: fill}, g);
  } else {
    el('path', {d:`M${at(0,0)} L${at(-ARROW_LEN,-ARROW_HALF)} L${at(-ARROW_LEN,ARROW_HALF)} z`, fill}, g);
  }
  return g;
}
/* An open head gives up only that half weight of its line. */
const OPEN_CUT = 0.8;
/* What an end gives up of its line, whatever is drawn there. */
function endCutFor(tee, open, port, id){
  return tee ? TEE_CUT + teeBack(port, id) : open ? OPEN_CUT : headCut(port);
}
/* A T: a bar across the line, standing TEE_GAP off the border (the story stops
   short of what it points at). Filled, so gradients paint it like heads. */
/* Gap counted from the border's outer edge (see teeBack). */
const TEE_GAP = 2.5, TEE_W = 2, TEE_HALF = ARROW_HALF + 1;
/* How much of its line a T gives up: the gap, and the bar's near half, so
   the line ends inside the bar and not a hair short of it. */
const TEE_CUT = TEE_GAP + TEE_W / 2;
/* `back`: how far the port is inside the outermost border's outer edge. */
function teeBack(port, id){
  const n = nodes.get(id);
  return portClearance(port) + (n ? borderHalfOf(n) : NODE_BORDER_W / 2);
}
function drawTeeHead(parent, x, y, angleDeg, fill, from, to, back){
  fill = solidInk(fill);
  const a = angleDeg * Math.PI / 180;
  const cos = Math.cos(a), sin = Math.sin(a);
  const at = (lx, ly)=> `${(x + lx*cos - ly*sin).toFixed(2)},${(y + lx*sin + ly*cos).toFixed(2)}`;
  const g = el('g', {class:'edge-arrow edge-tee', 'data-from': from || '', 'data-to': to || ''}, parent);
  const near = -TEE_GAP - (back || 0), far = near - TEE_W;
  el('path', {d:`M${at(near,-TEE_HALF)} L${at(near,TEE_HALF)} L${at(far,TEE_HALF)} L${at(far,-TEE_HALF)} z`, fill}, g);
  return g;
}
// The direction an arrowhead at the START should point: back out of the
// source, i.e. the reverse of the first segment's heading.
function startAngleDeg(pts){
  for(let i=1;i<pts.length;i++){
    const dx = pts[i].x - pts[0].x, dy = pts[i].y - pts[0].y;
    if(Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5){
      return Math.atan2(-dy, -dx) * 180 / Math.PI;
    }
  }
  return 0;
}

// nodes
