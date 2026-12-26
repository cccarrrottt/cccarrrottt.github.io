/* Making an entry: the round + in the chart's corner puts one down; everything
   else is set on the entry afterwards. */
const NODE_STYLE_PICKS = [
  {value:'rect',    label:'Default',       hint:'An ordinary entry: a box with its name in it.'},
  {value:'ellipse', label:'Character',     hint:'A portrait circle, with its words on a card beside it.'},
  {value:'textbox', label:'Text',          hint:'A loose line of text on the chart — no connections.'},
  {value:'image',   label:'Image',         hint:'A picture placed on the chart — no connections.'},
  /* Special kinds stand in the "..." card; those picked there also stand in the
     column. */
  {value:'link',    label:'Link',          special:true, hint:'A small circle that goes to another entry on a double press — to join two entries far apart.'},
  {value:'switch',  label:'Switch',        special:true, hint:'A lever with no words: a press moves it on to its next position, for a reader too, and can set scenarios off.'},
  {value:'math',    label:'Math',          special:true, hint:'A number. Two numbers joined make a sum, worked out in an entry of its own.'}
  /* Array is not here: it is a frame round picked entries, in the
     right-click/long-press menu beside Cut and Copy, and Ctrl+G. */
];
function nodeStyleIcon(kind){
  const SVG = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 40 30');
  svg.setAttribute('class', 'node-style-icon');
  const add = (tag, attrs)=>{
    const e = document.createElementNS(SVG, tag);
    Object.entries(attrs).forEach(([k,v])=> e.setAttribute(k, v));
    svg.appendChild(e);
    return e;
  };
  const box = (y, h)=> add('rect', {x:6, y, width:28, height:h, class:'nsi-box'});
  if(kind === 'rect'){
    box(8, 14);
  } else if(kind === 'ellipse'){
    add('circle', {cx:20, cy:15, r:10, class:'nsi-box'});
    add('circle', {cx:20, cy:12, r:3.1, class:'nsi-mark'});
    add('path', {d:'M14.4,22.6 a5.6,5 0 0 1 11.2,0', class:'nsi-mark'});
  } else if(kind === 'link'){
    add('circle', {cx:20, cy:15, r:6.5, class:'nsi-box'});
    add('path', {d:'M17.4,17.6 L22.4,12.6 M18.8,12.6 H22.4 V16.2', class:'nsi-mark'});
  } else if(kind === 'ports'){
    box(10, 10);
    add('circle', {cx:10, cy:15, r:1.8, class:'nsi-fill-soft'});
    [11, 14, 17, 20].forEach(y=> add('circle', {cx:30, cy:y, r:1.5, class:'nsi-fill-soft'}));
  } else if(kind === 'custom'){
    // A box still to be made: dashed, with a + in it.
    add('rect', {x:6, y:7, width:28, height:16, class:'nsi-box', 'stroke-dasharray':'3 2'});
    add('path', {d:'M20,11 V19 M16,15 H24', class:'nsi-line'});
  } else if(kind === 'switch'){
    add('rect', {x:13, y:19, width:14, height:5, rx:1, class:'nsi-box'});
    add('path', {d:'M20,19 L25,9', class:'nsi-line'});
    add('circle', {cx:25.4, cy:8.4, r:2.4, class:'nsi-fill'});
  } else if(kind === 'math'){
    box(8, 14);
    add('path', {d:'M11,15 H17 M14,12 V18 M23,15 H29', class:'nsi-mark'});
  } else if(kind === 'textbox'){
    box(8, 14);
    add('path', {d:'M15,12 H25 M20,12 V19', class:'nsi-mark'});
  } else {
    box(8, 14);
    add('path', {d:'M9,20 L15,14 L19,17.5 L23,13.5 L31,20 Z', class:'nsi-fill-soft'});
    add('circle', {cx:14, cy:12, r:1.9, class:'nsi-fill-soft'});
  }
  return svg;
}
const addFab = document.getElementById('addFab');
const addFabBtn = document.getElementById('addFabBtn');
const addFabStyles = document.getElementById('addFabStyles');
NODE_STYLE_PICKS.forEach(p=>{
  if(SHELVED[p.value]) return;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'node-style-btn';
  b.dataset.value = p.value;
  b.setAttribute('role', 'menuitem');
  b.title = p.label + ' — ' + p.hint;
  b.appendChild(nodeStyleIcon(p.value));
  const cap = document.createElement('span');
  cap.className = 'node-style-cap';
  cap.textContent = p.label;
  b.appendChild(cap);
  b.addEventListener('click', ev=>{
    ev.stopPropagation();
    /* With a mouse, the new entry is carried and put down by a press; a finger
       puts it in the middle. */
    if(ev.pointerType === 'mouse'){ beginPlacing(p.value, at=> addEntryOfStyle(p.value, at)); return; }
    closeAddFab();
    addEntryOfStyle(p.value);
  });
  addFabStyles.appendChild(b);
});
/* Whether it was open, so Escape knows it had something to put away. */
function closeAddFab(){
  const was = addFab.classList.contains('open');
  addFab.classList.remove('open', 'figures', 'presets', 'pinned', 'specials');
  const more = document.getElementById('addFabMore');
  if(more) more.setAttribute('aria-expanded', 'false');
  if(typeof presetKind !== 'undefined') presetKind = null;
  addFabBtn.setAttribute('aria-expanded', 'false');
  return was;
}
/* Hover opens it; leaving the button and the styles shuts it. Asked of the
   pointer type, since a tap sends mouse events too. */
let addFabTouched = false;
/* Pressed with a mouse, the button pins the menu open until pressed again; a
   card opened from it holds it open too. */
function addFabHeld(){
  return ['pinned', 'figures', 'presets', 'specials'].some(c=> addFab.classList.contains(c));
}
addFab.addEventListener('pointerenter', ev=>{ if(ev.pointerType === 'mouse') openAddFab(); });
addFab.addEventListener('pointerleave', ev=>{ if(ev.pointerType === 'mouse' && !addFabHeld()) closeAddFab(); });
addFabBtn.addEventListener('pointerdown', ev=>{ addFabTouched = ev.pointerType !== 'mouse'; });
addFabBtn.addEventListener('click', ev=>{
  ev.stopPropagation();
  if(addFabTouched){
    if(addFab.classList.contains('open')) closeAddFab(); else openAddFab();
    return;
  }
  if(addFab.classList.contains('pinned')){ closeAddFab(); return; }
  openAddFab();
  addFab.classList.add('pinned');
});
addFab.addEventListener('mousedown', ev=> ev.stopPropagation());
/* A drawer's tab opens beside the menu, so pressing it leaves the menu open. */
document.addEventListener('mousedown', ev=>{
  if(ev.target.closest && ev.target.closest('.side-tab-handle')) return;
  if(!addFab.contains(ev.target) && !addFab.classList.contains('pinned')) closeAddFab();
});

/* A new entry's id: n and the next free number, independent of its words. */
function newEntryId(existingIds){
  let top = 0;
  existingIds.forEach(id=>{ const m = /^n([1-9][0-9]*)$/.exec(String(id)); if(m) top = Math.max(top, +m[1]); });
  return 'n' + (top + 1);
}

// ---- copy / cut / paste
// Snapshots the selection's content and look, without identity or connections,
// into the cross-reload clipboard.
/* Everything the entry has: its stored options from the chart's record. */
function clipOfNode(n){
  const found = workingEntry(n.id);
  let opts = {};
  try{ opts = found ? JSON.parse(JSON.stringify(entryOpts(found.entry))) : {}; }catch(e){ opts = {}; }
  // Where it stood is carried beside it (x, y), not as its own place.
  delete opts.pos;
  // An array is as big as what it holds.
  if(isArrayNode(n)) delete opts.size;
  return {
    id: n.id,
    label: found ? (labelOf(found.entry) || '') : n.label,
    note: (found ? noteOf(found.entry) : n.note) || null,
    shape: (found ? shapeOf(found.entry) : n.shape) || null,
    opts,
    // Where it sat, so a group of entries keeps its own arrangement when
    // it is put down somewhere else.
    x: n.x, y: n.y
  };
}
/* Copy takes the whole selection: a list plus the connectors among its members. */
/* A copied entry is also its link, on the system clipboard, for pasting into a
   link field. */
function copySelectedNode(forCut){
  /* An array is copied with what it holds; without them it would come
     back as a frame round nothing. */
  const ids = withArrayMembers((multiSelection.size > 1)
    ? Array.from(multiSelection).filter(id=> nodes.has(id))
    : (selectedId && nodes.has(selectedId) ? [selectedId] : []));
  /* A split alone is a point on a line, not a thing to copy; among entries it goes with the line it stands on. */
  if(!ids.length || ids.every(id=> isSplitNode(nodes.get(id)))) return false;
  const inSet = new Set(ids);
  const items = ids.map(id=> clipOfNode(nodes.get(id)));
  // Only the links whose BOTH ends are being copied travel with them.
  const links = [];
  ids.forEach(id=>{
    (nodes.get(id).parents || []).forEach(pid=>{
      if(inSet.has(pid)) links.push([pid, id]);
    });
  });
  const head = items[0];
  const url = !forCut && ids.length === 1 ? entryLink(ids[0]) : '';
  writeClipboard(Object.assign({}, head, {items, links}, url ? {entryLink: url} : {}));
  if(url){
    try{ navigator.clipboard.writeText(url).catch(()=>{}); }catch(e){}
  }
  return true;
}
/* …and where the system clipboard refused it, a paste into those fields still
   brings the kept link. */
document.addEventListener('paste', ev=>{
  const f = ev.target;
  if(!f || !f.matches || !f.matches('#editLinkInput, .link-goes-input')) return;
  const text = ev.clipboardData ? ev.clipboardData.getData('text/plain') : '';
  if(text) return;
  const clip = readClipboard();
  if(!clip || !clip.entryLink) return;
  ev.preventDefault();
  f.setRangeText(clip.entryLink, f.selectionStart, f.selectionEnd, 'end');
  f.dispatchEvent(new Event('input', {bubbles: true}));
}, true);


/* Where the mouse is over the chart: a paste goes there. A finger leaves no
   such place. */
var chartPointer = null;
svg.addEventListener('pointermove', ev=>{ chartPointer = ev.pointerType === 'mouse' ? {x: ev.clientX, y: ev.clientY} : null; });
svg.addEventListener('pointerleave', ()=>{ chartPointer = null; });


/* Flowchart figures beside Default in the + menu, and the chart's own
   templates. */
/* No Process: Default already is a rectangle. Older entries keep it
   (isBuiltinFigure). */
function figurePicks(){
  return [
    {value:'decision',    label:'Decision'},
    {value:'terminator',  label:'Start / end'},
    {value:'data',        label:'Data'},
    {value:'predefined',  label:'Subroutine'},
    {value:'document',    label:'Document'},
    {value:'database',    label:'Database'},
    {value:'manualInput', label:'Manual input'},
    {value:'manualOp',    label:'Manual step'},
    {value:'preparation', label:'Preparation'},
    {value:'delay',       label:'Delay'},
    {value:'display',     label:'Display'},
    {value:'storedData',  label:'Stored data'},
    {value:'connector',   label:'Connector'},
    {value:'offPage',     label:'Off-page'},
    {value:'extract',     label:'Extract'},
    {value:'merge',       label:'Merge'}
  ];
}
function isBuiltinFigure(v){ return typeof v === 'string' && (v === 'process' || figurePicks().some(p=> p.value === v)); }
/* A template's outline: closed runs "M x y L x y … Z" in 0–100. The first run
   is the outline, the rest inner lines. */
function parseFigurePath(d){
  if(typeof d !== 'string' || d.length > 20000) return null;
  const runs = [];
  const re = /([MLZ])([^MLZ]*)/g;
  let m, cur = null;
  while((m = re.exec(d))){
    const nums = m[2].trim() ? m[2].trim().split(/[\s,]+/).map(Number) : [];
    if(nums.some(v=> !Number.isFinite(v) || v < -0.001 || v > 100.001)) return null;
    if(m[1] === 'M'){ cur = []; runs.push(cur); }
    else if(m[1] === 'Z'){ cur = null; continue; }
    if(!cur || nums.length % 2) return null;
    for(let i = 0; i < nums.length; i += 2) cur.push({x: nums[i] / 100, y: nums[i+1] / 100});
  }
  if(!runs.length || runs[0].length < 3) return null;
  return runs.filter(r=> r.length >= 2);
}
/* A template's width/height proportion, since the outline is kept in a square. */
function figureAspectOf(v){
  const a = +v;
  return Number.isFinite(a) && a >= 0.05 && a <= 20 ? Math.round(a * 1000) / 1000 : 0;
}
function figureOf(v, shape){
  if(shape && shape !== 'rect') return null;
  if(isBuiltinFigure(v)) return v;
  if(v && typeof v === 'object' && !Array.isArray(v)){
    const runs = parseFigurePath(v.d);
    if(runs) return {name: typeof v.name === 'string' ? v.name : 'Template', d: v.d, runs, ar: figureAspectOf(v.ar)};
  }
  return null;
}
/* The figure this entry is drawn as, if any. A card has bands to divide
   and a merge wears its lineages round a box, so both stay boxes. */
function nodeFigure(n){
  if(!n || !n.figure) return null;
  if(mergePainted(n)) return null;
  /* A card keeps its figure: bands laid out in the box the figure holds words
     in. Not on a card turned a quarter. */
  if(n.card){ const t = quarterTurnOf(n); if(t === 90 || t === 270) return null; }
  return n.figure;
}
function figureArc(cx, cy, rx, ry, a0, a1, steps){
  const out = [];
  const k = steps || 16;
  for(let i = 0; i <= k; i++){
    const a = a0 + (a1 - a0) * i / k;
    out.push({x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a)});
  }
  return out;
}
/* How far in from the side a curved end has to stand the words, for words
   `ih` tall in a figure `H` tall whose end is a half-ellipse `rx` across. */
function curvedEndInset(rx, H, ih){
  const t = Math.min(1, ih / H);
  return rx * (1 - Math.sqrt(Math.max(0, 1 - t * t)));
}
/* Depth of a curved-end figure's words against its height. A function: the
   first drawing asks before this part runs. */
function figureCurveH(){ return 1.3; }
/* The outline, any lines inside it, and where the words are centred, for a
   figure W by H standing at the origin. */
function figureLayout(fig, W, H){
  const P = (x, y)=> ({x, y});
  const PI = Math.PI;
  let outline, marks = [], parts = [], cx = W/2, cy = H/2;
  switch(fig){
    case 'decision':
      outline = [P(W/2,0), P(W,H/2), P(W/2,H), P(0,H/2)]; break;
    case 'terminator': {
      const r = Math.min(H/2, W/2);
      outline = [...figureArc(W - r, H/2, r, H/2, -PI/2, PI/2), ...figureArc(r, H/2, r, H/2, PI/2, 3*PI/2)];
      break;
    }
    case 'data': {
      const s = Math.min(H * 0.35, W / 3);
      outline = [P(s,0), P(W,0), P(W - s,H), P(0,H)]; break;
    }
    case 'predefined': {
      const d = Math.min(Math.max(4, H * 0.35), W / 5);
      outline = [P(0,0), P(W,0), P(W,H), P(0,H)];
      marks = [[P(d,0), P(d,H)], [P(W - d,0), P(W - d,H)]];
      break;
    }
    case 'document': {
      const a = H * 0.07;
      const wave = [];
      for(let i = 24; i >= 0; i--){ const x = W * i / 24; wave.push(P(x, H - a + a * Math.sin(2 * PI * i / 24))); }
      outline = [P(0,0), P(W,0), ...wave];
      cy = (H - 2*a) / 2;
      break;
    }
    case 'database': {
      const ry = Math.min(Math.max(3, H * 0.12), H / 4);
      outline = [...figureArc(W/2, H - ry, W/2, ry, PI, 0), ...figureArc(W/2, ry, W/2, ry, 0, -PI)];
      marks = [figureArc(W/2, ry, W/2, ry, PI, 0)];
      cy = (2*ry + H - ry) / 2;
      break;
    }
    case 'manualInput': {
      const t = H * 0.28;
      outline = [P(0,t), P(W,0), P(W,H), P(0,H)];
      cy = (t + H) / 2;
      break;
    }
    case 'manualOp': {
      const d = Math.min(H * 0.3, W / 3);
      outline = [P(0,0), P(W,0), P(W - d,H), P(d,H)]; break;
    }
    case 'preparation': {
      const d = Math.min(H * 0.3, W / 3);
      outline = [P(d,0), P(W - d,0), P(W,H/2), P(W - d,H), P(d,H), P(0,H/2)]; break;
    }
    case 'delay': {
      const r = Math.min(H/2, W);
      outline = [P(0,0), ...figureArc(W - r, H/2, r, H/2, -PI/2, PI/2), P(0,H)];
      cx = (W - curvedEndInset(r, H, H / figureCurveH())) / 2;
      break;
    }
    case 'display': {
      const d = Math.min(H * 0.3, W / 3), rx = Math.min(H * 0.3, W / 3);
      outline = [P(0,H/2), P(d,0), ...figureArc(W - rx, H/2, rx, H/2, -PI/2, PI/2), P(d,H)];
      const ih = H / figureCurveH();
      cx = (d * ih / H + W - curvedEndInset(rx, H, ih)) / 2;
      break;
    }
    case 'storedData': {
      const d = Math.min(H * 0.25, W / 3);
      /* The right side cut in, the left bowed out: a drum seen side on. */
      const cut = [];
      for(let i = 0; i <= 16; i++){
        const a = -PI/2 + PI * i / 16;
        cut.push(P(W - d * Math.cos(a), H/2 + H/2 * Math.sin(a)));
      }
      outline = [P(d,0), ...cut, P(d,H), ...figureArc(d, H/2, d, H/2, PI/2, 3*PI/2)];
      const ih = H / 1.2;
      cx = (curvedEndInset(d, H, ih) + W - d - 2) / 2;
      break;
    }
    case 'connector':
      outline = figureArc(W/2, H/2, W/2, H/2, 0, 2*PI, 40).slice(0, -1); break;
    case 'offPage': {
      const p = H * 0.3;
      outline = [P(0,0), P(W,0), P(W,H - p), P(W/2,H), P(0,H - p)];
      cy = (H - p) / 2;
      break;
    }
    case 'extract':
      outline = [P(W/2,0), P(W,H), P(0,H)]; cy = H * 0.72; break;
    case 'merge':
      outline = [P(0,0), P(W,0), P(W/2,H)]; cy = H * 0.28; break;
    case 'process':
      outline = [P(0,0), P(W,0), P(W,H), P(0,H)]; break;
    default: {
      if(fig && fig.runs){
        const sc = (r)=> r.map(p=> P(p.x * W, p.y * H));
        outline = sc(fig.runs[0]);
        /* Its words stand where their own proportion has most room (figureFit). */
        const spot = templatePlaceOf(fig, fig.wordsAspect || 1);
        cx = W * spot.ux; cy = H * spot.uy;
        /* A template with several closed shapes: all are filled and picked as
           the entry, not only the largest. */
        fig.runs.slice(1).forEach(r=>{
          const a = r[0], b = r[r.length - 1];
          (r.length >= 3 && Math.hypot(a.x - b.x, a.y - b.y) <= 3 ? parts : marks).push(sc(r));
        });
      } else outline = [P(0,0), P(W,0), P(W,H), P(0,H)];
    }
  }
  return {outline, marks, parts, cx, cy};
}
/* The box a figure needs round words whose ink, with the entry's inset
   round it, is iw by ih. */
/* The inverse of figureFit, for a hand-set size: found by asking figureFit and
   scaling. */
function figureInnerOf(fig, W, H, card){
  let iw = Math.max(1, W), ih = Math.max(1, H);
  for(let k = 0; k < 24; k++){
    const f = figureFit(fig, iw, ih, card);
    if(!(f.w > 0 && f.h > 0)) break;
    const sw = W / f.w, sh = H / f.h;
    iw = Math.max(1, iw * sw); ih = Math.max(1, ih * sh);
    if(Math.abs(sw - 1) < 1e-4 && Math.abs(sh - 1) < 1e-4) break;
  }
  return {w: iw, h: ih};
}
function figureFit(fig, iw, ih, card){
  switch(fig){
    case 'decision':    return {w: iw * 2, h: ih * 2};
    case 'terminator': {
      const H = ih * figureCurveH();
      return {w: Math.max(H, iw + 2 * curvedEndInset(H/2, H, ih)), h: H};
    }
    case 'data': case 'manualOp': case 'preparation': {
      const k = fig === 'data' ? 0.35 : 0.3;
      return {w: iw + 2 * k * ih, h: ih};
    }
    /* The words stand clear of a bar as they do of a border: the bar is
       a line of the figure, and the inset is measured from its middle. */
    case 'predefined':  return {w: iw + 2 * (Math.max(4, ih * 0.35) + 2), h: ih};
    case 'document':    return {w: iw, h: ih / 0.86};
    case 'database': {
      const H = ih / 0.64 >= 25 ? ih / 0.64 : ih + 9;
      return {w: iw, h: H};
    }
    case 'manualInput': return {w: iw, h: ih / 0.72};
    case 'delay': {
      const H = ih * figureCurveH();
      return {w: Math.max(H * 0.75, iw + curvedEndInset(H/2, H, ih)), h: H};
    }
    case 'display': {
      const H = ih * figureCurveH(), d = H * 0.3;
      return {w: iw + d * ih / H + curvedEndInset(d, H, ih) + d * 0.2, h: H};
    }
    case 'storedData': {
      const H = ih * 1.2, d = H * 0.25;
      return {w: iw + curvedEndInset(d, H, ih) + d + 2, h: H};
    }
    case 'connector': { const D = Math.hypot(iw, ih); return {w: D, h: D}; }
    case 'offPage':     return {w: Math.max(iw, ih * 0.9), h: ih / 0.7};
    case 'extract': case 'merge': return {w: iw * 2, h: ih * 2};
    case 'process':     return {w: iw, h: ih};
    default: {
      /* A template holds its words in the room it has, as a drawn figure
         does. A card's bands and picture are far more than words, so a card
         keeps the template's usual margin, never less than round one cell. */
      const room = (a, ih, words)=>{ const t = templateRoomOf(fig, a, words); return t > 0 ? {w: (fig.ar || 1) * ih / t, h: ih / t} : null; };
      if(fig && fig.runs && !card) fig.wordsAspect = iw / ih;
      const held = fig && fig.runs ? room(iw / ih, ih, iw > GRID + 0.01 || ih > GRID + 0.01) : null;
      if(held && !card) return held;
      let w = iw / 0.6, h = ih / 0.6;
      const ar = fig && (fig.ar || (fig.runs ? 1 : 0));
      if(ar){ if(w / h < ar) w = h * ar; else h = w / ar; }
      const cell = fig && fig.runs ? room(1, GRID, false) : null;
      return cell ? {w: Math.max(w, cell.w), h: Math.max(h, cell.h)} : {w, h};
    }
  }
}
/* Where a template's words stand, as fractions of its box, and how tall, in
   heights of the box, a rectangle of aspect `a` there may be: in the middle
   of the roomiest rectangle the outline holds, so a template holds its
   words, and one grid cell when empty, as a drawn figure does. */
var templateRooms = null;
function templateShapeOf(fig){
  const ar = fig.ar || 1, run = fig.runs[0].map(p=> ({x: p.x * ar, y: p.y}));
  const inside = (x, y)=>{
    let c = false;
    for(let i = 0, j = run.length - 1; i < run.length; j = i++){
      const p = run[i], q = run[j];
      if((p.y > y) !== (q.y > y) && x < (q.x - p.x) * (y - p.y) / (q.y - p.y) + p.x) c = !c;
    }
    return c;
  };
  const fits = (cx, cy, h, a)=>{
    const hw = h * a / 2, hh = h / 2, x0 = cx - hw, x1 = cx + hw, y0 = cy - hh, y1 = cy + hh;
    if(![[x0,y0],[x1,y0],[x1,y1],[x0,y1]].every(([x, y])=> inside(x, y))) return false;
    /* No stretch of the outline may pass through it, vertex or not. */
    for(let i = 0, j = run.length - 1; i < run.length; j = i++){
      const p = run[j], dx = run[i].x - p.x, dy = run[i].y - p.y;
      let t0 = 0, t1 = 1;
      const clip = (q, r)=>{
        if(q === 0) return r > 0;
        const t = r / q;
        if(q < 0){ if(t > t1) return false; if(t > t0) t0 = t; }
        else { if(t < t0) return false; if(t < t1) t1 = t; }
        return true;
      };
      if(clip(-dx, p.x - x0) && clip(dx, x1 - p.x) && clip(-dy, p.y - y0) && clip(dy, y1 - p.y) && t1 - t0 > 1e-9) return false;
    }
    return true;
  };
  const most = (cx, cy, a, steps)=>{
    if(run.length < 3 || !inside(cx, cy)) return 0;
    let lo = 0, hi = Math.min(1, ar / a);
    for(let k = 0; k < steps; k++){ const h = (lo + hi) / 2; if(fits(cx, cy, h, a)) lo = h; else hi = h; }
    return lo;
  };
  /* For words of aspect `a`, the place in the outline that holds the tallest
     rectangle of that aspect, wherever it is: the words stand in its middle,
     so the figure is never made larger than the outline needs. */
  const best = (a)=>{
    let at = {x: ar / 2, y: 0.5}, h = most(at.x, at.y, a, 16);
    const N = 16;
    for(let i = 1; i < N; i++) for(let j = 1; j < N; j++){
      const t = most(ar * i / N, j / N, a, 14);
      if(t > h + 1e-6){ h = t; at = {x: ar * i / N, y: j / N}; }
    }
    for(let pass = 0, d = 0.5 / N; pass < 4; pass++, d /= 2){
      const b0 = at;
      for(let i = -2; i <= 2; i++) for(let j = -2; j <= 2; j++){
        const x = b0.x + i * d * ar, y = b0.y + j * d, t = most(x, y, a, 20);
        if(t > h + 1e-6){ h = t; at = {x, y}; }
      }
    }
    return {ux: at.x / ar, uy: at.y, h};
  };
  return {best};
}
function templateSpotOf(fig){
  if(!templateRooms || templateRooms.size > 4096) templateRooms = new Map();
  const key = fig.d + '|' + fig.ar;
  let t = templateRooms.get(key);
  if(!t){ t = {shape: templateShapeOf(fig), rooms: new Map()}; templateRooms.set(key, t); }
  return t;
}
/* Where words of aspect `a` stand in a template, and how tall they may be. */
function templatePlaceOf(fig, a){
  const t = templateSpotOf(fig), k = Math.round(Math.log(a || 1) * 200);
  if(!t.rooms.has(k)) t.rooms.set(k, t.shape.best(a || 1));
  return t.rooms.get(k);
}
/* …kept a little clear of the outline when it holds words, so they never
   touch it; an empty one closes on its grid cell. */
function templateRoomOf(fig, a, words){ return templatePlaceOf(fig, a).h * (words ? 0.88 : 1); }
/* A figure's outline as drawn: each ring and double line is the outline offset
   along its normals, not a scaled polygon. */
function figureOutlineD(fig, x, y, W, H, o){
  o = o || {};
  let pts = cleanRun(figureLayout(fig, W, H).outline.map(p=> ({x: x + p.x, y: y + p.y})));
  if(pts.length < 3) return figurePolyD(pts, 0, 0, true);
  /* A rippled figure ripples outside its outline (POCKET_LIFT), never into the
     words. */
  const off = (o.off || 0) - (o.wavy ? figureRipple().amp : 0);
  if(off) pts = offsetRun(pts, off);
  if(o.wavy){
    const w = waveRun(pts);
    if(w) return smoothPath(w, true);
  }
  if(o.r > 0) return roundedRunD(pts, o.r);
  return figurePolyD(pts, 0, 0, true);
}
function cleanRun(pts){
  const out = [];
  pts.forEach(p=>{
    const q = out[out.length - 1];
    if(!q || Math.hypot(p.x - q.x, p.y - q.y) > 0.01) out.push(p);
  });
  while(out.length > 2 && Math.hypot(out[0].x - out[out.length-1].x, out[0].y - out[out.length-1].y) <= 0.01) out.pop();
  return out;
}
function runSignedArea(pts){
  let a = 0;
  pts.forEach((p, i)=>{ const q = pts[(i + 1) % pts.length]; a += p.x * q.y - q.x * p.y; });
  return a / 2;
}
/* Each side's normal into the figure: the outline may be walked either
   way round, and the sign of its area says which. */
function runNormals(pts){
  const s = runSignedArea(pts) >= 0 ? 1 : -1;
  return pts.map((p, i)=>{
    const q = pts[(i + 1) % pts.length];
    const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    return {x: s * -(q.y - p.y) / len, y: s * (q.x - p.x) / len, len};
  });
}
/* Every side moved in by d, each corner where the two moved sides meet —
   held to four times d at a needle-sharp point, as a stroke's miter is. */
/* The part of a closed run at or below `y`, closed along that line. */
function clipRunBelow(pts, y){
  const out = [];
  pts.forEach((a, i)=>{
    const b = pts[(i + 1) % pts.length];
    const ina = a.y >= y, inb = b.y >= y;
    if(ina) out.push(a);
    if(ina !== inb) out.push({x: a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y), y});
  });
  return out;
}
function offsetRun(pts, d){
  const N = runNormals(pts);
  const out = [];
  pts.forEach((p, i)=>{
    const a = N[(i - 1 + pts.length) % pts.length], b = N[i];
    let mx = a.x + b.x, my = a.y + b.y;
    const ml = Math.hypot(mx, my);
    const cos = ml < 1e-6 ? 0 : (mx * a.x + my * a.y) / ml;
    /* A near cusp is bevelled rather than mitred into a spike. */
    if(cos < 0.15){
      out.push({x: p.x + a.x * d, y: p.y + a.y * d}, {x: p.x + b.x * d, y: p.y + b.y * d});
      return;
    }
    const k = d / cos;
    out.push({x: p.x + mx / ml * k, y: p.y + my / ml * k});
  });
  return untangleRun(cleanRun(out));
}
/* Inside a function: a card cut to its picture is drawn at start-up,
   before this part has run. */
function cornerTurn(){ return 20 * Math.PI / 180; }
/* How far a corner turns and what each side gives up to round it:
   r·tan(turn/2), never past a side's middle. */
function runCorners(pts, r){
  const n = pts.length;
  return pts.map((p, i)=>{
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    const ux = p.x - a.x, uy = p.y - a.y, vx = b.x - p.x, vy = b.y - p.y;
    const lu = Math.hypot(ux, uy) || 1, lv = Math.hypot(vx, vy) || 1;
    const turn = Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy) / (lu * lv))));
    if(!(turn > cornerTurn()) || !(r > 0)) return {p, turn, cut: 0};
    /* A blunt corner is cut so its curve stands visibly off the corner. */
    const half = Math.min(turn, 2.8) / 2;
    const cut = Math.min(Math.max(r * Math.tan(half), Math.min(r * Math.SQRT1_2 / Math.sin(half), r * 1.6)), r * 2, lu / 3, lv / 3);
    return {p, turn, cut,
            a: {x: p.x - ux / lu * cut, y: p.y - uy / lu * cut},
            b: {x: p.x + vx / lv * cut, y: p.y + vy / lv * cut}};
  });
}
function roundedRunD(pts, r){
  const C = runCorners(pts, r);
  const f = q=> q.x.toFixed(2) + ',' + q.y.toFixed(2);
  const start = C[0].cut ? C[0].b : C[0].p;
  let d = 'M' + f(start);
  for(let k = 1; k <= C.length; k++){
    const c = C[k % C.length];
    if(c.cut) d += ' L' + f(c.a) + ' Q' + f(c.p) + ' ' + f(c.b);
    else if(k < C.length) d += ' L' + f(c.p);
  }
  return d + ' Z';
}
/* Rippled like a box's border: each run between corners carries an even number
   of half-waves easing out at the corners. */
/* A figure's ripple is finer than a box's. */
function figureRipple(){ return {amp: 1, len: 7}; }
function waveRun(pts){
  const {amp: AMP, len: LEN} = figureRipple();
  const C = runCorners(pts, POCKET_CORNER_R);
  const N = runNormals(pts);
  const per = pts.reduce((s, p, i)=> s + N[i].len, 0);
  if(per < LEN * 3) return null;
  const step = LEN / WAVE_STEP_DIV;
  const corners = C.map((c, i)=> c.cut ? i : -1).filter(i=> i >= 0);
  const closedLoop = !corners.some(i=> C[i].turn > cornerTurn());
  const n = pts.length;
  const out = [];
  /* A run from corner i to j, sampled and pushed out along each side's normal. */
  const waveAlong = (seq, closed)=>{
    const segs = [];
    for(let k = 0; k + 1 < seq.length; k++){
      const a = seq[k].q, b = seq[k + 1].q;
      segs.push({a, b, nrm: seq[k].nrm, len: Math.hypot(b.x - a.x, b.y - a.y)});
    }
    const L = segs.reduce((s, g)=> s + g.len, 0);
    if(!(L > 0)) return;
    const halves = Math.max(2, 2 * Math.round(L / LEN));
    const hw = L / halves;
    let u = 0;
    segs.forEach(g=>{
      const k = Math.max(1, Math.ceil(g.len / step));
      for(let t = 0; t < k; t++){
        const s = u + g.len * t / k;
        const ease = closed ? 1 : (()=>{ const e = Math.max(0, Math.min(1, Math.min(s, L - s) / hw)); return e*e*(3 - 2*e); })();
        const rise = AMP * Math.sin(Math.PI * s / hw) * ease;
        out.push({x: g.a.x + (g.b.x - g.a.x) * t / k - g.nrm.x * rise,
                  y: g.a.y + (g.b.y - g.a.y) * t / k - g.nrm.y * rise});
      }
      u += g.len;
    });
  };
  if(closedLoop){
    const seq = pts.map((p, i)=> ({q: p, nrm: N[i]}));
    seq.push({q: pts[0], nrm: N[0]});
    waveAlong(seq, true);
    return out;
  }
  const bend = (c)=>{
    for(let t = 0; t <= 4; t++){
      const v = t / 4, w = 1 - v;
      out.push({x: w*w*c.a.x + 2*w*v*c.p.x + v*v*c.b.x, y: w*w*c.a.y + 2*w*v*c.p.y + v*v*c.b.y});
    }
  };
  corners.forEach((i, k)=>{
    const j = corners[(k + 1) % corners.length];
    bend(C[i]);
    const seq = [{q: C[i].b, nrm: N[i]}];
    for(let m = (i + 1) % n; m !== j; m = (m + 1) % n) seq.push({q: pts[m], nrm: N[m]});
    seq.push({q: C[j].a, nrm: N[(j - 1 + n) % n]});
    waveAlong(seq, false);
  });
  return out;
}
function figurePolyD(pts, x, y, close){
  return pts.map((p, i)=> (i ? 'L' : 'M') + (x + p.x).toFixed(2) + ',' + (y + p.y).toFixed(2)).join(' ') + (close ? ' Z' : '');
}
/* Where the outline stands for a port on `side` at (px, py), out of the box or
   in (as borderProfileOf answers). */
function figureProfile(fig, box){
  const L = figureLayout(fig, box.w, box.h);
  const pts = L.outline.map(p=> ({x: box.x + p.x, y: box.y + p.y}));
  return {kind:'figure', amp: 0, structural: true,
    offsetAt: (side, px, py)=>{
      const vert = side === 'top' || side === 'bottom';
      const hits = [];
      for(let i = 0; i < pts.length; i++){
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if(vert){
          if((a.x - px) * (b.x - px) > 0 || a.x === b.x) continue;
          hits.push(a.y + (b.y - a.y) * (px - a.x) / (b.x - a.x));
        } else {
          if((a.y - py) * (b.y - py) > 0 || a.y === b.y) continue;
          hits.push(a.x + (b.x - a.x) * (py - a.y) / (b.y - a.y));
        }
      }
      if(!hits.length) return 0;
      if(side === 'top')    return box.y - Math.min(...hits);
      if(side === 'bottom') return Math.max(...hits) - (box.y + box.h);
      if(side === 'left')   return box.x - Math.min(...hits);
      return Math.max(...hits) - (box.x + box.w);
    }};
}

/* The templates the chart keeps for its menu: a name and an outline each,
   and nothing that does not read as one. */
function cleanFigureTemplates(v){
  if(!Array.isArray(v)) return [];
  return v.filter(t=> t && typeof t === 'object' && parseFigurePath(t.d))
          .map(t=>{
            const out = {name: typeof t.name === 'string' && t.name.trim() ? t.name.trim().slice(0, 60) : 'Template', d: t.d};
            const ar = figureAspectOf(t.ar);
            if(ar) out.ar = ar;
            return out;
          });
}
/* An SVG file read as a template: shapes walked with their transforms, sampled
   into points in the hundred-unit square. The file itself never enters the
   page. */
const FIGURE_SVG_TAGS = ['path', 'rect', 'circle', 'ellipse', 'polygon', 'polyline', 'line'];
const FIGURE_SVG_ATTRS = ['d', 'points', 'x', 'y', 'width', 'height', 'cx', 'cy', 'r', 'rx', 'ry',
                          'x1', 'y1', 'x2', 'y2', 'transform'];

const addFabFigures = document.createElement('div');
addFabFigures.className = 'add-fab-figures';
addFabFigures.id = 'addFabFigures';
addFabFigures.setAttribute('role', 'menu');
addFab.appendChild(addFabFigures);
const figureFileInput = document.createElement('input');
figureFileInput.type = 'file';
figureFileInput.accept = '.svg,image/svg+xml';
figureFileInput.hidden = true;
addFab.appendChild(figureFileInput);
var FIGURE_PAGE = 8, figurePage = 0;
figureFileInput.addEventListener('change', ()=>{
  const f = figureFileInput.files && figureFileInput.files[0];
  figureFileInput.value = '';
  if(!f) return;
  if(f.size > 2e6){ flashStatus('That file is too big to be a template.'); return; }
  f.text().then(text=>{
    const t = figureTemplateOfSvg(text, f.name);
    if(!t){ flashStatus('No outline could be read from that SVG.'); return; }
    applyEdit(()=>{ SETTINGS.figures = cleanFigureTemplates(SETTINGS.figures).concat([t]); });
    openAddFab();
    openFigureMenu(true);
  });
});
/* The button itself, beside Default: a small one, so Default is still the
   one thing a quick press finds. */
(()=>{
  const def = addFabStyles.querySelector('.node-style-btn[data-value="rect"]');
  if(!def) return;
  const row = document.createElement('div');
  row.className = 'add-fab-row';
  def.replaceWith(row);
  const more = document.createElement('button');
  more.type = 'button';
  more.id = 'addFabCustomize';
  more.className = 'add-fab-customize';
  more.title = 'More shapes — the flowchart figures, and templates of your own';
  more.setAttribute('aria-haspopup', 'menu');
  more.setAttribute('aria-expanded', 'false');
  /* A triangle that folds and unfolds, opening more of what Default puts down. */
  more.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 9.5h11L12 16z" fill="currentColor"/></svg>';
  more.addEventListener('click', ev=>{ ev.stopPropagation(); openPresetMenu(null); openSpecialsMenu(false); openFigureMenu(); });
  row.appendChild(more);
  row.appendChild(def);
})();
/* The gear on Default, Character and Link: what that kind is put down
   with (presets, 46-hand-tools.js). */
['rect', 'ellipse', 'link'].forEach(kind=>{
  const b = addFabStyles.querySelector(`.node-style-btn[data-value="${kind}"]`);
  if(!b) return;
  let row = b.parentElement;
  if(!row.classList.contains('add-fab-row')){
    row = document.createElement('div');
    row.className = 'add-fab-row';
    b.replaceWith(row);
    row.appendChild(b);
  }
  const gear = document.createElement('button');
  gear.type = 'button';
  gear.className = 'add-fab-preset';
  gear.dataset.kind = kind;
  gear.title = 'What a new ' + (NODE_STYLE_PICKS.find(p=> p.value === kind) || {label: kind}).label + ' entry starts as';
  gear.setAttribute('aria-haspopup', 'dialog');
  gear.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round">' +
                   '<path d="' + gearPathD(12, 12, 9.2, 6.6, 8) + '"/><circle cx="12" cy="12" r="2.6"/></svg>';
  gear.addEventListener('click', ev=>{ ev.stopPropagation(); openFigureMenu(false); openSpecialsMenu(false); openPresetMenu(presetKind === kind ? null : kind); });
  row.appendChild(gear);
});
/* The card of a kind's preset, where the figures' card stands. Every
   field has a ⟲ back to the page's default, live only once it is set. */
const addFabPresets = document.createElement('div');
addFabPresets.className = 'add-fab-presets';
addFabPresets.id = 'addFabPresets';
addFab.appendChild(addFabPresets);
var presetKind = null;

/* A gear's outline: `teeth` flat-topped teeth between radii r0 and r1. */
function gearPathD(cx, cy, r1, r0, teeth){
  const pts = [];
  const step = 2 * Math.PI / teeth;
  for(let i = 0; i < teeth; i++){
    const a = i * step - Math.PI / 2;
    [[-0.28, r0], [-0.15, r1], [0.15, r1], [0.28, r0]].forEach(([k, r])=>{
      const t = a + k * step;
      pts.push((cx + r * Math.cos(t)).toFixed(2) + ',' + (cy + r * Math.sin(t)).toFixed(2));
    });
  }
  return 'M' + pts.join(' L') + ' Z';
}
/* An outline moved inward crosses itself where the figure is thin; the loops
   are cut out. */
function untangleRun(pts){
  const cross = (p, q, r, s)=>{
    const dx1 = q.x - p.x, dy1 = q.y - p.y, dx2 = s.x - r.x, dy2 = s.y - r.y;
    const den = dx1 * dy2 - dy1 * dx2;
    if(Math.abs(den) < 1e-9) return null;
    const t = ((r.x - p.x) * dy2 - (r.y - p.y) * dx2) / den;
    const u = ((r.x - p.x) * dy1 - (r.y - p.y) * dx1) / den;
    return (t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6) ? {x: p.x + dx1 * t, y: p.y + dy1 * t} : null;
  };
  let run = pts;
  for(let guard = 0; guard < 64 && run.length > 3; guard++){
    const n = run.length;
    let hit = null;
    for(let i = 0; i < n && !hit; i++){
      for(let j = i + 2; j < n && !hit; j++){
        if((j + 1) % n === i) continue;
        const x = cross(run[i], run[(i + 1) % n], run[j], run[(j + 1) % n]);
        if(x) hit = {i, j, x};
      }
    }
    if(!hit) break;
    const {i, j, x} = hit;
    /* Points i+1…j are one side of the crossing, the rest the other. */
    const inner = j - i;
    run = inner <= n - inner
      ? run.slice(0, i + 1).concat([x], run.slice(j + 1))
      : [x].concat(run.slice(i + 1, j + 1));
  }
  return run;
}
