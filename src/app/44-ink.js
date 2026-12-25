/* ---- Notes in the margin: a pencil and an eraser
   Drawn by hand over the field. A stroke is the chart's, kept in SETTINGS.ink
   and saved with it; while a tool is held, the chart takes no other gesture. */
const INK_WIDTH = 2;
const INK_ERASE_PX = 9;           // how near, on screen, the eraser takes a stroke
var inkLayer = null;
var inkTool = null;               // 'pen' | 'eraser' | null
var inkHand = null;               // the stroke or the erasing under way
/* The pencil's colour from the eyedropper; null is the page's ink. Kept with
   each stroke as `c`. */
var inkColour = null;
/* How thick the pencil writes, in the chart's units; kept with a stroke as `w`. */
var inkWidth = INK_WIDTH;

function cleanInk(v){
  if(!Array.isArray(v)) return [];
  return v.filter(s=> s && Array.isArray(s.pts) && s.pts.length >= 4 && s.pts.length % 2 === 0 &&
                      s.pts.every(Number.isFinite))
          .map(s=>{
            const w = Number.isFinite(s.w) && s.w > 0 && s.w <= 40 ? s.w : INK_WIDTH;
            const out = w === INK_WIDTH ? {pts: s.pts.slice()} : {pts: s.pts.slice(), w};
            if(typeof s.c === 'string' && HEX_RE.test(s.c)) out.c = s.c.toLowerCase();
            return out;
          });
}
function inkStrokes(){ return cleanInk(SETTINGS.ink); }
/* A smooth line through the points: straight to the first midpoint, a
   curve about each point to the next midpoint, straight to the last. */
function inkPathOf(pts){
  const f = v=> (Math.round(v * 10) / 10).toString();
  if(pts.length === 2 || pts.length === 4 && pts[0] === pts[2] && pts[1] === pts[3]){
    // A dot: a stroke the hand did not move is still a mark.
    return `M${f(pts[0])},${f(pts[1])} l0.01,0`;
  }
  let d = `M${f(pts[0])},${f(pts[1])}`;
  if(pts.length === 4) return d + ` L${f(pts[2])},${f(pts[3])}`;
  for(let i = 2; i < pts.length - 2; i += 2){
    const mx = (pts[i] + pts[i + 2]) / 2, my = (pts[i + 1] + pts[i + 3]) / 2;
    d += ` Q${f(pts[i])},${f(pts[i + 1])} ${f(mx)},${f(my)}`;
  }
  return d + ` L${f(pts[pts.length - 2])},${f(pts[pts.length - 1])}`;
}
function drawInk(list){
  if(!inkLayer) return;
  const strokes = list || inkStrokes();
  inkLayer.textContent = '';
  strokes.forEach((s, i)=>{
    el('path', Object.assign({class:'ink-stroke', d: inkPathOf(s.pts), 'stroke-width': s.w || INK_WIDTH,
                'data-ink': String(i)}, s.c ? {style: 'stroke:' + s.c} : {}), inkLayer);
  });
}
/* How far a world point is from a stroke. */
function inkDistance(s, x, y){
  const p = s.pts;
  let best = Math.hypot(x - p[0], y - p[1]);
  for(let i = 0; i + 3 < p.length; i += 2){
    const ax = p[i], ay = p[i + 1], dx = p[i + 2] - ax, dy = p[i + 3] - ay;
    const L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0;
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}
function inkErase(hand, w){
  const reach = INK_ERASE_PX / vs;
  const before = hand.list.length;
  hand.list = hand.list.filter(s=> inkDistance(s, w.x, w.y) > reach + (s.w || INK_WIDTH) / 2);
  if(hand.list.length !== before){ hand.changed = true; drawInk(hand.list); }
}
/* A second finger while a tool is held means moving the map: the stroke under
   way is dropped and nothing is written until every finger lifts. */
var inkFingers = new Set(), inkPinched = false;
function inkAbandon(){
  const hand = inkHand;
  inkHand = null;
  if(!hand) return;
  try{ svg.releasePointerCapture(hand.id); }catch(e){}
  if(hand.path) hand.path.remove();
  drawInk();
}
function inkFingerGone(ev){
  if(ev.pointerType !== 'touch') return;
  inkFingers.delete(ev.pointerId);
  if(!inkFingers.size) inkPinched = false;
}
function inkDown(ev){
  if(!inkTool || readOnlyView) return;
  if(ev.button !== undefined && ev.button !== 0) return;
  if(ev.pointerType === 'touch'){
    inkFingers.add(ev.pointerId);
    if(inkFingers.size > 1 || inkPinched){ inkPinched = true; inkAbandon(); return; }
  }
  /* The chart does not see this press at all: not the entry under it,
     not the pan, not the marquee. */
  ev.preventDefault();
  ev.stopPropagation();
  const w = clientToWorld(ev.clientX, ev.clientY);
  if(inkTool === 'pen'){
    const path = el('path', Object.assign({class:'ink-stroke ink-wet', 'stroke-width': inkWidth},
                                          inkColour ? {style: 'stroke:' + inkColour} : {}), inkLayer);
    inkHand = {tool:'pen', id: ev.pointerId, pts:[w.x, w.y], last:{x: ev.clientX, y: ev.clientY}, path};
    path.setAttribute('d', inkPathOf(inkHand.pts));
  } else {
    inkHand = {tool:'eraser', id: ev.pointerId, list: inkStrokes(), changed:false};
    inkErase(inkHand, w);
  }
  try{ svg.setPointerCapture(ev.pointerId); }catch(e){}
}
function inkMove(ev){
  if(!inkHand || ev.pointerId !== inkHand.id) return;
  ev.preventDefault();
  const w = clientToWorld(ev.clientX, ev.clientY);
  if(inkHand.tool === 'pen'){
    if(Math.hypot(ev.clientX - inkHand.last.x, ev.clientY - inkHand.last.y) < 1.5) return;
    inkHand.last = {x: ev.clientX, y: ev.clientY};
    inkHand.pts.push(Math.round(w.x * 10) / 10, Math.round(w.y * 10) / 10);
    inkHand.path.setAttribute('d', inkPathOf(inkHand.pts));
  } else inkErase(inkHand, w);
}
function inkUp(ev){
  inkFingerGone(ev);
  if(!inkHand || ev.pointerId !== inkHand.id) return;
  ev.preventDefault();
  const hand = inkHand;
  inkHand = null;
  try{ svg.releasePointerCapture(ev.pointerId); }catch(e){}
  if(hand.tool === 'pen'){
    hand.path.remove();
    const p = hand.pts.map(v=> Math.round(v * 10) / 10);
    if(p.length === 2) p.push(p[0], p[1]);
    applyEdit(()=>{
      const stroke = {pts: p};
      if(inkWidth !== INK_WIDTH) stroke.w = inkWidth;
      if(inkColour) stroke.c = inkColour;
      SETTINGS.ink = inkStrokes().concat([stroke]);
    });
  } else if(hand.changed){
    applyEdit(()=>{ if(hand.list.length) SETTINGS.ink = hand.list; else delete SETTINGS.ink; });
  }
  drawInk();
  syncField();
}

inkLayer = el('g', {class:'ink-layer', id:'inkLayer'}, viewport);
drawInk();
syncField();
svg.addEventListener('pointerdown', inkDown, true);
svg.addEventListener('pointermove', inkMove, true);
svg.addEventListener('pointerup', inkUp, true);
svg.addEventListener('pointercancel', inkUp, true);
/* A tool in the hand keeps every other gesture off the chart: the mouse
   and touch events a press would have sent go nowhere. */
['mousedown', 'touchstart', 'click', 'dblclick', 'contextmenu'].forEach(type=>
  svg.addEventListener(type, ev=>{ if(inkTool){ ev.stopPropagation(); if(type !== 'touchstart') ev.preventDefault(); } }, true));
document.addEventListener('keydown', ev=>{ if(ev.key === 'Escape' && inkTool) setInkTool(null); });
['inkPen', 'inkEraser'].forEach((id, i)=>{
  const b = document.getElementById(id);
  /* The pencil in the hand, pressed again, offers its thickness; pressed
     with the list open, it is put down. */
  if(b) b.addEventListener('click', ev=>{
    ev.stopPropagation();
    if(!i && inkTool === 'pen' && !b.classList.contains('dropped')){ openInkWidths(b); return; }
    setInkTool(i ? 'eraser' : 'pen');
  });
});
