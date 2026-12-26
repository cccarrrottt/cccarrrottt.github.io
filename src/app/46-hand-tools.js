/* ---- The eyedropper, the style brush and what a new entry starts as
   Two more tools in the hand beside the pencil and eraser, taken up and put
   down the same way. */
var handTool = null;
const PIPETTE_HOLD_MS = 500;              // 'pipette' | 'paint' | null
var paintLook = null;             // {kind:'node'|'edge', look}
const NODE_LOOK_KEYS = ['colors', 'bg', 'border', 'decor', 'square', 'font', 'fontSize', 'align', 'hatch'];
const EDGE_LOOK_KEYS = ['routing', 'dash', 'arrow', 'arrowIn', 'teeOut', 'teeIn', 'openOut', 'openIn', 'sinusoid',
                        'noteBg', 'noteFrame', 'noteSquare', 'color', 'colorFixed', 'gradient', 'square'];

function setHandTool(tool){
  if(readOnlyView) tool = null;
  handTool = tool === handTool ? null : tool;
  if(handTool && inkTool) setInkTool(null);
  if(handTool !== 'paint') paintLook = null;
  if(handTool === 'paint'){
    paintLook = lookOfPicked();
    if(!paintLook){
      handTool = null;
      flashStatus('Pick an entry or a connector first: the brush takes its style');
    }
  }
  document.body.classList.toggle('hand-pipette', handTool === 'pipette');
  document.body.classList.toggle('hand-paint', handTool === 'paint');
  [['pipetteTool', 'pipette'], ['stylePaintTool', 'paint']].forEach(([id, t])=>{
    const b = document.getElementById(id);
    if(b){ b.classList.toggle('active', handTool === t); b.setAttribute('aria-pressed', handTool === t ? 'true' : 'false'); }
  });
}

/* ---- The eyedropper ---- */
function hexOfPaint(v){
  if(!v || v === 'none' || v.startsWith('url(')) return null;
  const m = /^rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)(?:[ ,/]+([\d.]+))?\s*\)$/.exec(v.trim());
  if(m){
    if(m[4] !== undefined && +m[4] === 0) return null;
    return '#' + [m[1], m[2], m[3]].map(x=> (+x).toString(16).padStart(2, '0')).join('');
  }
  return HEX_RE.test(v) ? v.toLowerCase() : null;
}
/* What is drawn at the point pressed: the element's fill, or its line; a
   gradient answers with its chart colour. */
function colourAtTarget(t){
  if(!t || !t.closest) return null;
  const cs = getComputedStyle(t);
  const fill = hexOfPaint(cs.fill), stroke = hexOfPaint(cs.stroke);
  const isText = t.tagName === 'text' || t.tagName === 'tspan';
  let c = isText ? (fill || stroke) : (fill && fill !== '#ffffff' && cs.fillOpacity !== '0' ? fill : (stroke || fill));
  if(c) return c;
  const g = t.closest('.node');
  const n = g && nodes.get(g.dataset.id);
  if(n && typeof n.color === 'string' && HEX_RE.test(n.color)) return n.color.toLowerCase();
  const from = t.getAttribute('data-from'), to = t.getAttribute('data-to');
  if(from && to){ const st = edgeStyleFor(from, to); if(st && HEX_RE.test(st.color || '')) return st.color.toLowerCase(); }
  return null;
}
/* A colour taken goes to the clipboard, the button's corner and the pencil,
   until ↺ gives the pencil its own ink back. */
/* A finger's press grants no right to the clipboard until it lifts, so a code
   taken on the way down is written on the way up. */
function copyColourCode(c){
  const write = ()=>{
    const old = ()=>{
      const t = document.createElement('textarea');
      t.value = c; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
      document.body.appendChild(t); t.select();
      try{ document.execCommand('copy'); }catch(e){}
      t.remove();
    };
    try{ if(navigator.clipboard) navigator.clipboard.writeText(c).catch(old); else old(); }catch(e){ old(); }
  };
  const ua = navigator.userActivation;
  if(!ua || ua.isActive){ write(); return; }
  const up = ()=>{ ['pointerup', 'touchend', 'click'].forEach(t=> document.removeEventListener(t, up, true)); write(); };
  ['pointerup', 'touchend', 'click'].forEach(t=> document.addEventListener(t, up, true));
}
function takeColour(c){
  const sw = document.getElementById('pipetteSwatch');
  if(sw){ sw.hidden = false; sw.style.background = c; }
  const back = document.getElementById('pipetteReset');
  if(back) back.hidden = false;
  inkColour = c;
  copyColourCode(c);
  flashStatus(`Colour copied: ${c} — the pencil writes in it`);
}
function forgetTakenColour(){
  inkColour = null;
  const sw = document.getElementById('pipetteSwatch');
  if(sw){ sw.hidden = true; sw.style.background = ''; }
  const back = document.getElementById('pipetteReset');
  if(back) back.hidden = true;
  flashStatus('The pencil writes in its own ink again');
}
/* The exact screen pixel where the browser allows (EyeDropper, Chromium);
   elsewhere what the chart draws under the press. */
function pickScreenColour(){
  if(typeof window.EyeDropper !== 'function') return false;
  let d;
  try{ d = new window.EyeDropper(); }catch(e){ return false; }
  d.open().then(r=>{
    const c = hexOfPaint(r && r.sRGBHex || '');
    if(c) takeColour(c);
  }).catch(()=>{});
  return true;
}

/* ---- The style brush ---- */
function pickLook(src, keys){
  const out = {};
  keys.forEach(k=>{ if(src && src[k] !== undefined) out[k] = JSON.parse(JSON.stringify(src[k])); });
  return out;
}
function lookOfPicked(){
  if(selectedId && nodes.has(selectedId)){
    const found = workingEntry(selectedId);
    if(found) return {kind:'node', look: pickLook(entryOpts(found.entry), NODE_LOOK_KEYS)};
  }
  const e = typeof currentEdgeStyleTarget !== 'undefined' && currentEdgeStyleTarget;
  if(e) return {kind:'edge', look: pickLook(edgeStyleFor(e.from, e.to), EDGE_LOOK_KEYS)};
  return null;
}
/* Giving the look: to entries or to connectors, any number of them, in
   one step of undo. */
function paintNodes(ids){
  if(!paintLook || paintLook.kind !== 'node') return false;
  ids = ids.filter(id=> workingEntry(id));
  if(!ids.length) return false;
  applyEdit(()=> ids.forEach(id=>{
    const f = workingEntry(id);
    const opts = entryOpts(f.entry);
    NODE_LOOK_KEYS.forEach(k=>{ if(paintLook.look[k] === undefined) delete opts[k]; else opts[k] = JSON.parse(JSON.stringify(paintLook.look[k])); });
    putEntry(f.index, f.entry, opts);
  }));
  return true;
}
function paintNode(id){ return paintNodes([id]); }
function paintEdges(pairs){
  if(!paintLook || paintLook.kind !== 'edge' || !pairs.length) return false;
  applyEdit(()=> pairs.forEach(([from, to])=>{
    const kept = Object.assign({}, edgeStyleFor(from, to));
    EDGE_LOOK_KEYS.forEach(k=>{ if(paintLook.look[k] === undefined) delete kept[k]; else kept[k] = JSON.parse(JSON.stringify(paintLook.look[k])); });
    setEdgeStyleOverride(from, to, kept);
  }));
  return true;
}
function paintEdge(from, to){ return paintEdges([[from, to]]); }
/* What a drawn area holds: entries wholly inside, or connectors with both ends
   inside. Arrays and links keep their look. */
function paintArea(a, b){
  const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
  const inside = n=> n && n.x >= x0 && n.y >= y0 && n.x + n.w <= x1 && n.y + n.h <= y1;
  if(paintLook.kind === 'node'){
    const ids = [...nodes.values()].filter(n=> inside(n) && !isArrayNode(n) && !isLinkNode(n) && !nodeHidden(n)).map(n=> n.id);
    return paintNodes(ids);
  }
  const pairs = structEdges.filter(e=> inside(nodes.get(e.from)) && inside(nodes.get(e.to))).map(e=> [e.from, e.to]);
  return paintEdges(pairs);
}
var paintDrag = null;
function paintDragMove(ev){
  if(!paintDrag) return;
  const w = clientToWorld(ev.clientX, ev.clientY);
  paintDrag.to = w;
  const a = paintDrag.from;
  marqueeRect.setAttribute('x', Math.min(a.x, w.x)); marqueeRect.setAttribute('y', Math.min(a.y, w.y));
  marqueeRect.setAttribute('width', Math.abs(w.x - a.x)); marqueeRect.setAttribute('height', Math.abs(w.y - a.y));
  marqueeRect.setAttribute('stroke-width', 1 / vs);
  marqueeRect.style.display = '';
}
function paintDragEnd(ev){
  if(!paintDrag) return;
  paintDragMove(ev);
  const d = paintDrag;
  paintDrag = null;
  marqueeRect.style.display = 'none';
  window.removeEventListener('pointermove', paintDragMove, true);
  window.removeEventListener('pointerup', paintDragEnd, true);
  window.removeEventListener('pointercancel', paintDragEnd, true);
  if(Math.hypot(d.to.x - d.from.x, d.to.y - d.from.y) * vs < 6){ paintMissed(); return; }
  if(paintArea(d.from, d.to)) setHandTool(null);
  else flashStatus(paintLook && paintLook.kind === 'edge' ? 'No connector has both its ends inside that area'
                                                        : 'No entry stands wholly inside that area');
}
function paintMissed(){
  flashStatus(paintLook && paintLook.kind === 'edge' ? 'The brush holds a connector’s style: press a connector, or draw round several'
                                                     : 'The brush holds an entry’s style: press an entry, or draw round several');
}

/* A press with a hand tool: the chart never sees it. */
function handDown(ev){
  if(!handTool || readOnlyView) return;
  if(ev.button !== undefined && ev.button !== 0) return;
  ev.preventDefault();
  ev.stopPropagation();
  const t = document.elementFromPoint(ev.clientX, ev.clientY);
  if(handTool === 'pipette'){
    const c = colourAtTarget(t);
    if(c){ takeColour(c); setHandTool(null); }
    else flashStatus('No colour there');
    return;
  }
  const g = t && t.closest && t.closest('.node');
  const hit = t && t.closest && t.closest('[data-from][data-to]');
  /* One press gives the look once and puts the brush down; pressed beside
     things, the brush draws an area and gives it to all. */
  const kindHit = paintLook && (paintLook.kind === 'node' ? g && g.dataset.id : hit);
  if(kindHit){
    const done = paintLook.kind === 'node' ? paintNode(g.dataset.id)
                                           : paintEdge(hit.getAttribute('data-from'), hit.getAttribute('data-to'));
    if(done) setHandTool(null);
    return;
  }
  if(!paintLook) return;
  const w = clientToWorld(ev.clientX, ev.clientY);
  paintDrag = {from: w, to: w};
  window.addEventListener('pointermove', paintDragMove, true);
  window.addEventListener('pointerup', paintDragEnd, true);
  window.addEventListener('pointercancel', paintDragEnd, true);
}
svg.addEventListener('pointerdown', handDown, true);
['mousedown', 'touchstart', 'click', 'dblclick', 'contextmenu'].forEach(type=>
  svg.addEventListener(type, ev=>{ if(handTool){ ev.stopPropagation(); if(type !== 'touchstart') ev.preventDefault(); } }, true));
document.addEventListener('keydown', ev=>{ if(ev.key === 'Escape' && handTool) setHandTool(null); });
[['pipetteTool', 'pipette'], ['stylePaintTool', 'paint']].forEach(([id, t])=>{
  const b = document.getElementById(id);
  if(b){
    b.addEventListener('mousedown', ev=> ev.stopPropagation());
    b.addEventListener('click', ev=>{
      ev.stopPropagation();
      if(t === 'pipette' && handTool !== 'pipette' && !readOnlyView){
        if(inkTool) setInkTool(null);
        if(handTool) setHandTool(null);
        if(pickScreenColour()) return;
      }
      setHandTool(t);
    });
  }
});

/* On a phone a long press on the eyedropper holding a colour copies its code
   again; Safari sends no contextmenu, so the finger is timed. */
{
  const tool = document.getElementById('pipetteTool');
  let held = null, copied = false;
  const copyTaken = ()=>{
    copied = true;
    copyColourCode(inkColour);
    flashStatus(`Colour copied: ${inkColour}`);
  };
  if(tool){
    tool.addEventListener('pointerdown', ev=>{
      copied = false;
      if(ev.pointerType !== 'touch' || !inkColour) return;
      clearTimeout(held);
      held = setTimeout(copyTaken, PIPETTE_HOLD_MS);
    });
    ['pointerup', 'pointerleave'].forEach(t=> tool.addEventListener(t, ()=> clearTimeout(held)));
    tool.addEventListener('contextmenu', ev=>{
      if(!inkColour || !matchMedia('(pointer: coarse)').matches) return;
      ev.preventDefault();
      clearTimeout(held);
      if(!copied) copyTaken();
    });
    tool.addEventListener('click', ev=>{ if(copied){ copied = false; ev.stopImmediatePropagation(); } }, true);
  }
}
{
  const back = document.getElementById('pipetteReset');
  if(back){
    back.addEventListener('mousedown', ev=> ev.stopPropagation());
    back.addEventListener('click', ev=>{ ev.stopPropagation(); forgetTakenColour(); });
  }
}

/* ---- Presets ---- */
function setPresetField(kind, key, value){
  applyEdit(()=>{
    const all = cleanPresets(SETTINGS.presets);
    const p = Object.assign({}, all[kind] || {});
    if(value === undefined) delete p[key]; else p[key] = value;
    all[kind] = p;
    const next = cleanPresets(all);
    if(Object.keys(next).length) SETTINGS.presets = next; else delete SETTINGS.presets;
  });
}
function setInkTool(tool){
  if(readOnlyView) tool = null;
  inkTool = tool === inkTool ? null : tool;
  inkHand = null;
  // One tool in the hand: the eyedropper or the brush is put down (46-hand-tools.js).
  if(inkTool && typeof handTool !== 'undefined' && handTool) setHandTool(null);
  document.body.classList.toggle('ink-pen', inkTool === 'pen');
  document.body.classList.toggle('ink-eraser', inkTool === 'eraser');
  const pen = document.getElementById('inkPen'), er = document.getElementById('inkEraser');
  if(pen){ pen.classList.toggle('active', inkTool === 'pen'); pen.setAttribute('aria-pressed', inkTool === 'pen' ? 'true' : 'false'); }
  if(er){ er.classList.toggle('active', inkTool === 'eraser'); er.setAttribute('aria-pressed', inkTool === 'eraser' ? 'true' : 'false'); }
  closeTbDrop();
}
/* The pencil's thickness, offered as a border's is: the same times of its
   own, the last pick kept. */
const INK_WIDTHS = WEIGHT_TIMES.map(k=> k * INK_WIDTH);
try{ const kept = +localStorage.getItem('rizomatica.inkWidth'); if(INK_WIDTHS.includes(kept)) inkWidth = kept; }catch(e){}
function openInkWidths(pen){
  openTbDrop(pen, WEIGHT_TIMES.map(k=>({value: k * INK_WIDTH, title: 'The pencil ' + weightLabel(k) + ' as heavy',
    html: strokeLabel(weightLabel(k))})),
    inkWidth, w=>{
      inkWidth = w;
      try{ localStorage.setItem('rizomatica.inkWidth', String(w)); }catch(e){}
    }, 'weights');
}
