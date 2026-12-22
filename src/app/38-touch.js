/* =========================================================================
   A FINGER, READ AS A MOUSE
   Every gesture was written for a mouse, so touches are translated into mouse
   events: one finger is the mouse, two pan and zoom. */
const TOUCH_SLOP = 8;          // px a finger may wander and still be a tap
const TOUCH_HOLD = 420;        // ms of stillness that turns a press into a hold
const TOUCH_DOUBLE = 330;      // ms between two taps that make a double
const TOUCH_DOUBLE_REACH = 26; // px apart two taps may land and still be a double
/* Carried as soon as the finger moves: the canvas, and the grip that sizes
   a picture in a note (small, and pressed for no other reason). */
const TOUCH_NOW = '#canvas, .fig-grip';
/* Carried only after a hold, so that a finger moving on them still
   scrolls the panel they are in. */
const TOUCH_HELD = '.draggable-row, .rich-surface:not(.locked) .rich-figure';
/* Never translated: fields take the finger as they take the mouse. A picture in
   a note is still carried. */
const TOUCH_NATIVE = 'input, textarea, select, [contenteditable="true"]';

/* Guides for a finger: a toolbar button stands for Shift while carrying. */
let touchGuides = false;
const guideToggle = document.getElementById('guideToggle');
if(guideToggle) guideToggle.addEventListener('click', ()=>{
  touchGuides = !touchGuides;
  guideToggle.setAttribute('aria-pressed', touchGuides ? 'true' : 'false');
});
/* Hops beside the guides (drawHops): SETTINGS.hops, saved and undoable, so
   readers see what the author chose. */
const hopsToggle = document.getElementById('hopsToggle');
if(hopsToggle) hopsToggle.addEventListener('click', ()=>{
  applyEdit(()=>{ if(SETTINGS.hops === false) delete SETTINGS.hops; else SETTINGS.hops = false; });
});
/* On the toolbar for a mouse too: a carry while it is lit is made with Shift
   held (moves and release only). */
['mousemove', 'mouseup'].forEach(type=> window.addEventListener(type, (ev)=>{
  if(!touchGuides || ev.shiftKey || !ev.isTrusted) return;
  if(type === 'mousemove' && !(ev.buttons & 1)) return;
  Object.defineProperty(ev, 'shiftKey', {value: true});
}, true));
/* Undo and redo, which a phone has not got as keys: one button in two
   halves. Greyed when there is nothing to step to, asked again after
   every touch. */
const touchTools = document.getElementById('touchTools');
function syncTouchTools(){ syncUndoButtons(); }
if(touchTools){
  touchTools.addEventListener('mousedown', ev=> ev.stopPropagation());
  touchTools.addEventListener('click', ev=>{
    ev.stopPropagation();
    const b = ev.target.closest('button');
    if(!b || b.disabled || readOnlyView) return;
    if(b.dataset.act === 'undo') undoLastEdit(); else redoLastEdit();
    syncTouchTools();
  });
  document.addEventListener('touchend', ()=> setTimeout(syncTouchTools, 0), {passive: true});
  syncTouchTools();
}
/* Cut, copy, paste and delete above the finger on a long press; an unselected
   entry is added first. */
const touchMenu = (()=>{
  const m = document.createElement('div');
  m.className = 'touch-menu';
  m.id = 'touchMenu';
  m.hidden = true;
  m.setAttribute('role', 'menu');
  [['cut', 'Cut'], ['copy', 'Copy'], ['paste', 'Paste'], ['array', 'Array'],
   ['merge', 'Merge'], ['unmerge', 'Unmerge'], ['split', 'Split'], ['branch', 'New line'], ['background', 'Background'], ['switch', 'Switch'], ['ports', 'Ports'], ['template', 'Save as template'], ['delete', 'Delete']].forEach(([act, label])=>{
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.act = act;
    b.textContent = label;
    if(act === 'delete') b.className = 'danger';
    m.appendChild(b);
  });
  m.addEventListener('mousedown', ev=> ev.stopPropagation());
  m.addEventListener('click', ev=>{
    ev.stopPropagation();
    const b = ev.target.closest('button');
    if(!b) return;
    closeTouchMenu();
    if(readOnlyView) return;
    const act = b.dataset.act;
    if(act === 'cut') cutSelectedNode();
    else if(act === 'copy') copySelectedNode();
    else if(act === 'paste') pasteClipboardNode();
    else if(act === 'array') makeArrayOfSelection();
    else if((act === 'merge' || act === 'unmerge') && currentEdgeStyleTarget){
      const {from, to} = currentEdgeStyleTarget;
      closeEdgePopover();
      if(act === 'merge') mergeEdge(from, to); else unmergeEdge(from, to);
    }
    /* Split where the menu was asked for, then the next entry picked is
       where the new line goes; New line on a split asks for another. */
    else if(act === 'split' && currentEdgeStyleTarget){
      const {from, to} = currentEdgeStyleTarget;
      const f = splitFractionAt(from, to, touchMenu.at.x, touchMenu.at.y);
      closeEdgePopover();
      const id = f == null ? null : splitEdgeAt(from, to, f);
      if(id){ selectNode(id); beginSplitBranch(id); }
    }
    else if(act === 'branch' && selectedId) beginSplitBranch(selectedId);
    else if(act === 'background') openBackgroundMenu(touchMenu.at.x, touchMenu.at.y);
    else if(act === 'switch' && selectedId) openSwitchMenu(touchMenu.at.x, touchMenu.at.y, selectedId);
    else if(act === 'ports' && selectedId) openPortsMenu(touchMenu.at.x, touchMenu.at.y, selectedId);
    else if(act === 'template' && selectedId) saveAsTemplate(selectedId);
    else if(act === 'delete') deletePicked();
    syncTouchTools();
  });
  const host = document.querySelector('.app > .main');
  if(host) host.appendChild(m);
  return m;
})();
/* `kind`: 'selection' (or true) offers everything; 'edge' Delete and Merge/Unmerge;
   anything else Paste. The merged arrow goes by Unmerge. */
function openTouchMenu(x, y, kind, byMouse){
  /* Open paper offers Paste, and the field's ground (49-background.js). */
  let offers = (kind === true || kind === 'selection') ? ['cut', 'copy', 'paste', 'array', 'delete']
    : kind === 'edge' ? [] : ['paste', 'background'];
  if(kind === 'edge'){
    const t = currentEdgeStyleTarget;
    const can = t ? mergeOffersFor(t.from, t.to) : {};
    if(t && t.from !== '') offers.push('delete');
    if(can.merge) offers.push('merge');
    /* Not on a sum's lines (the owner's list of 1.12): a number drawn
       into a sum is a term of it, taken out by taking its line away. */
    const mathLine = t && (isMathEdge(t.from, t.to) || (nodes.get(t.from) || {}).math === 'result' ||
                          (t.from === '' && (nodes.get(t.to) || {}).math === 'result'));
    if(can.unmerge && !mathLine) offers.push('unmerge');
    if(t && splitOffered(t.from, t.to)) offers.push('split');
  }
  /* A split, held on its own, offers a new line out of it. */
  /* …nothing for a split: Delete removes it and rejoins the line. */
  if((kind === true || kind === 'selection') && multiSelection.size <= 1 && isSplitNode(nodes.get(selectedId))){
    offers = ['branch', 'delete'];
  }
  /* One boxed entry held alone may have ports fixed, become a switch or be
     saved as a template (51-switch.js, 52-templates.js), unless SHELVED. */
  /* A switch is made from the + menu, and set up from its own bar (the
     owner's list of 4.12): it is no longer offered here. */
  if((kind === true || kind === 'selection') && multiSelection.size <= 1 && switchable(nodes.get(selectedId))){
    const sn = nodes.get(selectedId);
    /* …and Ports only on an entry that was made with them (the owner's
       list of 30.11, evening; see openPortsMenu). */
    offers.push(...['ports', 'template'].filter(a=> !SHELVED[a] && (a !== 'ports' || sn.ports)));
  }
  touchMenu.at = {x, y};
  touchMenu.querySelectorAll('button').forEach(b=>{
    b.hidden = !offers.includes(b.dataset.act);
  });
  /* An array is made round two entries or more (see makeArrayOfSelection);
     with fewer picked there is nothing for it to hold. */
  const arr = touchMenu.querySelector('[data-act="array"]');
  if(arr && !arr.hidden) arr.hidden = multiSelection.size < 2;
  touchMenu.hidden = false;
  const host = document.querySelector('.app > .main').getBoundingClientRect();
  const w = touchMenu.offsetWidth, h = touchMenu.offsetHeight;
  if(byMouse){
    /* From a right click it opens where menus open under a mouse: its
       corner at the pointer, turned back from an edge it would run over. */
    let left = x - host.left + 2, top = y - host.top + 2;
    if(left + w > host.width - 4) left = x - host.left - w - 2;
    if(top + h > host.height - 4) top = y - host.top - h - 2;
    touchMenu.style.left = Math.max(4, left) + 'px';
    touchMenu.style.top = Math.max(4, top) + 'px';
    return;
  }
  // Above the finger, clear of it; under it where there is no room above.
  let top = y - host.top - h - 28;
  if(top < 4) top = y - host.top + 28;
  touchMenu.style.left = Math.max(4, Math.min(x - host.left - w/2, host.width - w - 4)) + 'px';
  touchMenu.style.top = top + 'px';
}
function closeTouchMenu(){ touchMenu.hidden = true; }
document.addEventListener('touchstart', ev=>{
  if(!touchMenu.hidden && !touchMenu.contains(ev.target)) closeTouchMenu();
}, {passive: true, capture: true});
/* Which menu a held tap asks for: selected entry, the whole menu; unselected,
   the same after adding ('add'); connector, Delete; empty canvas, Paste. */
function touchMenuFor(st){
  if(readOnlyView || !st.held) return null;
  const g = st.target.closest && st.target.closest('.node');
  if(g){
    const id = g.dataset.id;
    if(!id) return null;
    return (selectedId === id || multiSelection.has(id)) ? 'selection' : 'add';
  }
  const line = st.target.closest && st.target.closest('.edge-hit');
  if(line && line.dataset.to) return 'edge';
  /* A stretch of a merge's bar offers what its lineage's connector does. */
  if(st.target.closest && st.target.closest('.amalgam-bar-hit')) return 'bar';
  const thing = '.edge-hit, .amalgam-bar-hit, .amalgam-junction-hit, .edge-note, .leader-line-hit, .leader-dot-hit, #bendLayer, .bio-card-g, .node-aura';
  return (svg.contains(st.target) && !st.target.closest(thing)) ? 'canvas' : null;
}
/* Open paper: on the chart, and on nothing that answers to a tap of its
   own — the things a held tap there would not offer Paste over either. */
const TOUCH_THINGS = '.node, .edge-hit, .amalgam-bar-hit, .edge-note, .leader-line-hit, .leader-dot-hit, #bendLayer, .bio-card-g, .node-aura, .lod-patch';
function touchOnOpenCanvas(target){
  return !!target && svg.contains(target) && !target.closest(TOUCH_THINGS);
}
/* A double tap on paper zooms in by two about the tap; from fully in, out to
   the whole chart. */
const TOUCH_ZOOM_MAX = 3, TOUCH_ZOOM_MS = 220;
let touchZoomAnim = 0;
function touchZoomAt(x, y){
  const rect = svg.getBoundingClientRect();
  const from = {vs, vx, vy};
  let to;
  if(vs >= TOUCH_ZOOM_MAX - 1e-3){
    fitToView();
    to = {vs, vx, vy};
  } else {
    const mx = x - rect.left, my = y - rect.top;
    const s = Math.min(TOUCH_ZOOM_MAX, vs * 2);
    const wx = (mx - vx) / vs, wy = (my - vy) / vs;
    to = {vs: s, vx: mx - wx * s, vy: my - wy * s};
  }
  vs = from.vs; vx = from.vx; vy = from.vy;
  const t0 = performance.now(), id = ++touchZoomAnim;
  /* Eased in log scale, the tapped world point kept under the finger. */
  const step = (now)=>{
    if(id !== touchZoomAnim) return;
    const k = Math.min(1, (now - t0) / TOUCH_ZOOM_MS);
    const e = 1 - Math.pow(1 - k, 3);
    const s = Math.exp(Math.log(from.vs) + (Math.log(to.vs) - Math.log(from.vs)) * e);
    /* The pivot is solved from the two views, so zooming out pivots too. */
    const d = to.vs - from.vs;
    if(Math.abs(d) > 1e-9){
      const px = (from.vx * to.vs - to.vx * from.vs) / d;
      const py = (from.vy * to.vs - to.vy * from.vs) / d;
      vx = px + (from.vx - px) * s / from.vs;
      vy = py + (from.vy - py) * s / from.vs;
    } else {
      vx = from.vx + (to.vx - from.vx) * e;
      vy = from.vy + (to.vy - from.vy) * e;
    }
    vs = s;
    if(k >= 1){ vs = to.vs; vx = to.vx; vy = to.vy; }
    applyTransform();
    if(k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function touchCarryMods(st){
  return st.mods || (touchGuides ? {shift: true} : null);
}

let touchGesture = null;
let touchLastTap = null;
let touchHoverChain = [];

/* A class once the page is touched: a laptop with a touch screen is both. */
function noteTouchInput(){
  if(!document.body.classList.contains('touch-input')) document.body.classList.add('touch-input');
}

function touchMouse(type, target, x, y, mods, detail){
  if(!target) return true;
  const up = type === 'mouseup' || type === 'click' || type === 'dblclick';
  const ev = new MouseEvent(type, {
    bubbles: true, cancelable: true, composed: true, view: window,
    clientX: x, clientY: y, screenX: x, screenY: y,
    button: 0, buttons: up ? 0 : 1, detail: detail || 0,
    shiftKey: !!(mods && mods.shift), ctrlKey: !!(mods && mods.ctrl),
  });
  return target.dispatchEvent(ev);
}

/* Hover for a finger: what was last touched; enter and leave are sent to every
   element crossed, as a mouse sends them. */
function touchHoverAt(el, x, y){
  const prev = touchHoverChain[0] || null;
  if(prev !== el){
    if(prev && prev.isConnected) prev.dispatchEvent(new MouseEvent('mouseout', {bubbles:true, view:window, relatedTarget: el}));
    if(el) el.dispatchEvent(new MouseEvent('mouseover', {bubbles:true, view:window, relatedTarget: prev,
                                                         clientX: x || 0, clientY: y || 0}));
  }
  const chain = [];
  for(let n = el; n && n.nodeType === 1; n = n.parentNode) chain.push(n);
  const keep = new Set(chain);
  const was = new Set(touchHoverChain);
  touchHoverChain.forEach(n=>{
    if(!keep.has(n) && n.isConnected) n.dispatchEvent(new MouseEvent('mouseleave', {bubbles:false, view:window}));
  });
  for(let i = chain.length - 1; i >= 0; i--){
    if(!was.has(chain[i])) chain[i].dispatchEvent(new MouseEvent('mouseenter', {bubbles:false, view:window}));
  }
  touchHoverChain = chain;
}

function touchTargetAt(x, y){
  return document.elementFromPoint(x, y) || document.documentElement;
}

/* Where a click lands after a press and a release on two different
   things: the nearest element holding both, as a browser does it. */
function touchClickTarget(a, b){
  if(!a || !a.isConnected) return b;
  if(!b) return a;
  for(let n = a; n; n = n.parentNode) if(n.contains && n.contains(b)) return n;
  return b;
}

/* The press is sent late: nothing goes to the chart until the finger moves or
   lifts, so a pinch picks nothing up. */
function touchPress(st, mods){
  st.mods = mods || null;
  st.pressed = true;
  touchHoverAt(st.target, st.x0, st.y0);
  const free = touchMouse('mousedown', st.target, st.x0, st.y0, st.mods, 1);
  /* A real press moves focus off a field; the cancelled touch did not, so it is
     done here. */
  const active = document.activeElement;
  if(free && active && active !== document.body && !st.target.contains(active)) active.blur();
}

function touchHeld(st){
  st.held = true;
  if(navigator.vibrate){ try { navigator.vibrate(12); } catch(e){ /* not offered */ } }
}

function touchModsFor(st){
  if(!st.held) return null;
  /* Shift on open canvas draws the selection box; elsewhere the hold means
     Ctrl. */
  return st.target.closest('.node') ? {ctrl: true} : {shift: true};
}

/* ---- two fingers ---------------------------------------------------- */
/* What is under the fingers stays there; the basis is retaken when a finger
   joins or leaves. */
function pinchBasis(st, touches){
  const rect = svg.getBoundingClientRect();
  let cx = 0, cy = 0;
  for(const t of touches){ cx += t.clientX; cy += t.clientY; }
  cx = cx / touches.length - rect.left; cy = cy / touches.length - rect.top;
  st.pinch = {
    n: touches.length,
    d: touches.length > 1 ? Math.hypot(touches[0].clientX - touches[1].clientX,
                                       touches[0].clientY - touches[1].clientY) : 0,
    vs, wx: (cx - vx) / vs, wy: (cy - vy) / vs,
  };
}
var pinchOnField = false;
function pinchMove(st, touches){
  if(!st.pinch || st.pinch.n !== touches.length){ pinchBasis(st, touches); pinchOnField = viewOnField(); }
  const p = st.pinch, rect = svg.getBoundingClientRect();
  let cx = 0, cy = 0;
  for(const t of touches){ cx += t.clientX; cy += t.clientY; }
  cx = cx / touches.length - rect.left; cy = cy / touches.length - rect.top;
  if(touches.length > 1 && p.d > 0){
    const d = Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
    vs = Math.min(3, Math.max(0.08, p.vs * d / p.d));
  }
  vx = cx - p.wx * vs;
  vy = cy - p.wy * vs;
  // As the wheel does: a view on the field stays on it, one off it is the hand's.
  if(pinchOnField) keepFieldInView();
  applyTransform();
}

/* ---- the listeners -------------------------------------------------- */
document.addEventListener('touchstart', ev=>{
  noteTouchInput();
  const t0 = ev.changedTouches[0];
  let target = ev.target && ev.target.nodeType === 1 ? ev.target : null;
  /* A finger is a blob: when it lands on a connector strip of a box it is
     plainly on, it is given to the box. */
  if(target && target.closest('.node-handle')){
    const exact = document.elementFromPoint(t0.clientX, t0.clientY);
    if(exact && !exact.closest('.node-handle') &&
       exact.closest('.node') === target.closest('.node')) target = exact;
  }

  /* A gesture still open while this is the only finger is closed, not joined. */
  if(touchGesture && ev.touches.length === 1){
    const old = touchGesture;
    touchGesture = null;
    clearTimeout(old.holdTimer);
    if(old.pressed && !old.pinch) touchMouse('mouseup', touchTargetAt(old.x, old.y), old.x, old.y, old.mods);
  }
  /* A second finger on the canvas pinches, unless the first is carrying
     something. */
  if(touchGesture){
    const st = touchGesture;
    if(st.kind !== 'now' || !svg.contains(st.target)) return;
    ev.preventDefault();
    if(st.pressed && !st.pinch){
      /* Carrying, unless a pencil or eraser is in hand: then two fingers move
         the map (44-ink.js). */
      if(!dragging && !(typeof inkTool !== 'undefined' && inkTool)) return;
      touchMouse('mouseup', touchTargetAt(st.x, st.y), st.x, st.y, st.mods);
    }
    clearTimeout(st.holdTimer);
    st.pressed = true;                   // nothing more is said to the chart
    st.cancelled = true;
    pinchBasis(st, ev.touches);
    return;
  }
  if(!target || ev.touches.length !== 1) return;
  /* Buttons are pressed, not carried; a video's controls are its own. */
  if(target.closest('button, a, video')) return;
  const now = target.closest(TOUCH_NOW);
  const held = !now && target.closest(TOUCH_HELD);
  if(!now && !held) return;
  if(!target.closest('.fig-grip, .rich-figure') && target.closest(TOUCH_NATIVE)) return;

  const st = {
    kind: now ? 'now' : 'held', target, id: t0.identifier,
    x0: t0.clientX, y0: t0.clientY, x: t0.clientX, y: t0.clientY,
    pressed: false, held: false, cancelled: false, mods: null, pinch: null,
  };
  touchGesture = st;
  touchFollow(target);
  st.holdTimer = setTimeout(()=>{
    if(touchGesture !== st || st.pressed || st.cancelled) return;
    touchHeld(st);
    /* A held row or picture is picked up at once — the hold is how it was
       asked for, and the finger is still on it. */
    if(st.kind === 'held') touchPress(st, null);
  }, TOUCH_HOLD);
  /* On the canvas the finger is ours: no scroll, no page zoom, no late
     compatibility events. */
  if(st.kind === 'now') ev.preventDefault();
}, {passive: false, capture: true});

function touchMoved(ev){
  if(ev.rizomaticaSeen) return;
  ev.rizomaticaSeen = true;
  const st = touchGesture;
  if(!st) return;
  if(st.pinch){ ev.preventDefault(); pinchMove(st, ev.touches); return; }
  const t = Array.from(ev.touches).find(t=> t.identifier === st.id);
  if(!t) return;
  st.x = t.clientX; st.y = t.clientY;
  const far = Math.hypot(st.x - st.x0, st.y - st.y0) > TOUCH_SLOP;
  if(st.kind === 'held'){
    /* Moved before the hold came: it is a scroll, and the panel has it. */
    if(!st.pressed){ if(far){ clearTimeout(st.holdTimer); touchGesture = null; touchFollow(null); } return; }
  } else if(!st.pressed){
    if(!far) return;
    clearTimeout(st.holdTimer);
    /* A reader carries nothing, so every drag on the chart pans. */
    if(readOnlyView && svg.contains(st.target)) st.target = svg;
    touchPress(st, touchModsFor(st));
  }
  ev.preventDefault();
  const under = touchTargetAt(st.x, st.y);
  touchHoverAt(under, st.x, st.y);
  touchMouse('mousemove', under, st.x, st.y, touchCarryMods(st));
}

function touchFinish(ev, cancelled){
  if(ev.rizomaticaSeen) return;
  ev.rizomaticaSeen = true;
  const st = touchGesture;
  if(!st) return;
  if(st.pinch){
    ev.preventDefault();
    if(ev.touches.length) pinchBasis(st, ev.touches);
    else { touchGesture = null; touchFollow(null); }
    return;
  }
  if(!Array.from(ev.changedTouches).some(t=> t.identifier === st.id)) return;
  touchGesture = null;
  touchFollow(null);
  clearTimeout(st.holdTimer);
  if(st.kind === 'held' && !st.pressed) return;    // a tap or a scroll: the browser's
  ev.preventDefault();
  const under = touchTargetAt(st.x, st.y);
  if(st.pressed){
    touchMouse('mouseup', under, st.x, st.y, touchCarryMods(st));
    /* A carry ends in a click, as it does under a mouse; the places that
       carry already swallow that one. A row has no click to give. */
    if(!cancelled && st.kind === 'now') touchMouse('click', touchClickTarget(st.target, under), st.x, st.y, st.mods, 1);
    touchLastTap = null;
    return;
  }
  if(cancelled) return;
  /* A held tap opens the menu, after taking hold of what was held the way a tap
     would. */
  const menu = touchMenuFor(st);
  if(menu === 'bar'){
    touchLastTap = null;
    const bar = st.target.closest('.amalgam-bar-hit');
    openBarStretch(bar.dataset.amalgam, {clientX: st.x0, clientY: st.y0, stopPropagation(){}});
    if(edgePopover.classList.contains('open') && currentEdgeStyleTarget) openTouchMenu(st.x0, st.y0, 'edge');
    return;
  }
  if(menu){
    touchLastTap = null;
    if(menu === 'add' || menu === 'edge'){
      /* A connector held while another one's panel is open is picked
         beside it, as an entry held beside the selection is. */
      const line = menu === 'edge' && st.target.closest('.edge-hit');
      const t = currentEdgeStyleTarget;
      const beside = !!(line && t && edgePopover.classList.contains('open') &&
        (t.from !== line.dataset.from || t.to !== line.dataset.to));
      const mods = (menu === 'add' || beside) ? {ctrl: true} : null;
      touchPress(st, mods);
      touchMouse('mouseup', under, st.x0, st.y0, mods, 1);
      touchMouse('click', touchClickTarget(st.target, under), st.x0, st.y0, mods, 1);
      /* Only over what the tap really took hold of. */
      const id = st.target.closest('.node') && st.target.closest('.node').dataset.id;
      const got = menu === 'add' ? (selectedId === id || multiSelection.has(id))
        : edgePopover.classList.contains('open') && !!currentEdgeStyleTarget;
      if(!got) return;
    }
    openTouchMenu(st.x0, st.y0, menu === 'edge' ? 'edge' : menu === 'canvas' ? 'canvas' : 'selection');
    return;
  }
  /* A tap — or a held tap, which is a Ctrl-click. The whole press is sent
     now, and a second tap close behind the first is a double click. */
  const mods = touchModsFor(st);
  const prev = touchLastTap;
  const isDouble = !mods && prev && ev.timeStamp - prev.t < TOUCH_DOUBLE &&
    Math.hypot(st.x0 - prev.x, st.y0 - prev.y) < TOUCH_DOUBLE_REACH;
  const detail = isDouble ? 2 : 1;
  touchPress(st, mods);
  touchMouse('mouseup', under, st.x0, st.y0, mods, detail);
  const at = touchClickTarget(st.target, under);
  touchMouse('click', at, st.x0, st.y0, mods, detail);
  if(isDouble){
    if(touchOnOpenCanvas(st.target)) touchZoomAt(st.x0, st.y0);
    else touchMouse('dblclick', at, st.x0, st.y0, mods, 2);
    touchLastTap = null;
    return;
  }
  touchLastTap = mods ? null : {t: ev.timeStamp, x: st.x0, y: st.y0};
  /* After a tap, mouse arrival is resent so hovering offers what it offers a
     mouse (the style bar above all). */
  /* …at the place tapped, not (0, 0). */
  const rest = touchHoverChain[0];
  if(rest && rest.isConnected) rest.dispatchEvent(new MouseEvent('mouseover',
    {bubbles:true, view:window, relatedTarget: null, clientX: st.x0, clientY: st.y0}));
}
const touchEnded = ev=> touchFinish(ev, false);
const touchCancelled = ev=> touchFinish(ev, true);
document.addEventListener('touchmove', touchMoved, {passive: false, capture: true});
document.addEventListener('touchend', touchEnded, {passive: false, capture: true});
document.addEventListener('touchcancel', touchCancelled, {passive: false, capture: true});

/* A touch belongs to the element it began on even after that leaves the page,
   so events are listened for on the window too. */
let touchFollowed = null;
function touchFollow(el){
  if(touchFollowed){
    touchFollowed.removeEventListener('touchmove', touchMoved);
    touchFollowed.removeEventListener('touchend', touchEnded);
    touchFollowed.removeEventListener('touchcancel', touchCancelled);
  }
  touchFollowed = el;
  if(!el) return;
  el.addEventListener('touchmove', touchMoved, {passive: false});
  el.addEventListener('touchend', touchEnded, {passive: false});
  el.addEventListener('touchcancel', touchCancelled, {passive: false});
}

/* A held finger is a modifier here, not a request for the browser's own
   menu — which on a phone would otherwise open over whatever the hold was
   for. */
document.addEventListener('contextmenu', ev=>{
  if(touchGesture) ev.preventDefault();
}, true);

/* The same menu from a right click: Cut, Copy, Paste, Array, Delete over what
   was clicked. */
svg.addEventListener('contextmenu', ev=>{
  if(touchGesture || readOnlyView) return;
  const t = ev.target;
  if(t.closest && t.closest('[contenteditable="true"], [contenteditable="plaintext-only"], input, textarea')) return;
  /* Nothing on the chart gets the browser's menu. */
  ev.preventDefault();
  const st = {held: true, target: t};
  let kind = touchMenuFor(st), id = null;
  if(kind === 'add') id = t.closest('.node').dataset.id;
  if(!kind || kind === 'bar'){
    const held = rightClickHolds(t, ev);
    if(!held) return;
    kind = held.kind; id = held.id;
  }
  closeTouchMenu();
  const click = ()=> t.dispatchEvent(new MouseEvent('click', {bubbles: true, cancelable: true,
                                                              clientX: ev.clientX, clientY: ev.clientY, button: 0}));
  if(kind === 'add' && id && (selectedId === id || multiSelection.has(id))) kind = 'selection';
  if(kind === 'add'){
    /* Picked quietly: the menu is what was asked for, not the entry's
       panel, which a left click would open. */
    selectNode(id, {quiet: true});
    paintMultiSelection();
    openTouchMenu(ev.clientX, ev.clientY, 'selection', true);
  } else if(kind === 'edge'){
    click();
    if(!edgePopover.classList.contains('open')) return;
    openTouchMenu(ev.clientX, ev.clientY, 'edge', true);
  } else if(kind === 'held-edge'){
    // Already taken hold of by rightClickHolds.
    if(!edgePopover.classList.contains('open')) return;
    openTouchMenu(ev.clientX, ev.clientY, 'edge', true);
  } else {
    openTouchMenu(ev.clientX, ev.clientY, kind, true);
  }
});
/* What a right click on something else stands for: a bar stretch is its
   lineage, a note or corner its line, a callout's point its callout. */
function rightClickHolds(t, ev){
  if(!t.closest) return null;
  const note = t.closest('.edge-note');
  if(note){
    openEdgeStylePopover(note.dataset.from, note.dataset.to, ev);
    return {kind: 'held-edge'};
  }
  const bar = t.closest('.amalgam-bar-hit');
  if(bar){
    openBarStretch(bar.dataset.amalgam, ev);
    return {kind: 'held-edge'};
  }
  if(t.closest('#bendLayer')) return currentEdgeStyleTarget ? {kind: 'held-edge'} : {kind: 'canvas'};
  const one = t.closest('.amalgam-junction-hit, .leader-line-hit, .leader-dot-hit, .node-aura, .node-aura-hit, .bio-card-g');
  const id = one && (one.dataset.amalgam || one.dataset.id);
  if(id && nodes.has(id)) return {kind: 'add', id};
  return svg.contains(t) ? {kind: 'canvas'} : null;
}
/* A mouse puts the menu away the way a finger does: by pressing anywhere
   else, or with Escape. */
document.addEventListener('mousedown', ev=>{
  if(!touchMenu.hidden && !touchMenu.contains(ev.target)) closeTouchMenu();
}, true);
document.addEventListener('keydown', ev=>{
  if(ev.key === 'Escape' && !touchMenu.hidden){ closeTouchMenu(); ev.stopPropagation(); }
}, true);

/* ---- the entry's sheet on a phone
   The panel is a sheet from the bottom; it comes up folded, and is opened by
   its handle. */
const entrySheet = document.getElementById('detail');
const entrySheetHead = entrySheet && entrySheet.querySelector('.detail-head');
const phoneSheet = window.matchMedia('(max-width: 720px)');
const SHEET_SWIPE = 24, SHEET_TAP = 8, SHEET_TAGS_SHOWN = 64;
function setEntrySheet(state){
  if(!entrySheet) return;
  if(state === 'peek') measureSheetPeek();
  entrySheet.classList.toggle('peek', state === 'peek');
  entrySheet.classList.toggle('full', state === 'full');
  /* A bar or a menu floating over the chart moves off the sheet as it
     rises (keepClearOfEntryPanel), once it has risen. */
  clearTimeout(setEntrySheet.later);
  setEntrySheet.later = setTimeout(clearFloatersOfPanel, 240);
}
function entrySheetState(){
  return !entrySheet || !entrySheet.classList.contains('open') ? null
       : entrySheet.classList.contains('peek') ? 'peek'
       : entrySheet.classList.contains('full') ? 'full' : 'half';
}
/* The room an open sheet may take: from under the top bar down. */
function measureSheetRoom(){
  if(!entrySheet) return;
  const bar = document.querySelector('.topbar');
  const top = bar ? bar.getBoundingClientRect().bottom : 0;
  /* With the keyboard up, the sheet stands above it (--sheet-lift,
     measureSheetRoom). */
  // Not the page zoomed in by a pinch, which shrinks it the same way.
  const vv = window.visualViewport && !(window.visualViewport.scale > 1.01) ? window.visualViewport : null;
  const seen = vv ? vv.offsetTop + vv.height : window.innerHeight;
  /* From where the sheet stands, not innerHeight: 100vh and innerHeight part
     on a phone whose address bar or keyboard is up. */
  const host = entrySheet.offsetParent;
  const floor = host ? host.getBoundingClientRect().bottom : window.innerHeight;
  const lift = Math.max(0, Math.round(floor - seen));
  entrySheet.style.setProperty('--sheet-lift', lift + 'px');
  entrySheet.style.setProperty('--sheet-room', Math.max(160, Math.round(seen - Math.max(top, vv ? vv.offsetTop : 0) - 8)) + 'px');
}
function measureSheetPeek(){
  if(!entrySheet || !entrySheetHead) return;
  const tags = document.getElementById('detailTags');
  const tagsH = tags && tags.offsetParent ? Math.min(SHEET_TAGS_SHOWN, tags.offsetHeight) : 0;
  entrySheet.style.setProperty('--sheet-peek', (entrySheetHead.offsetHeight + tagsH + 1) + 'px');
}
if(entrySheet && entrySheetHead){
  /* Folded is where it rests, open or shut. */
  if(phoneSheet.matches) setEntrySheet('peek');
  measureSheetRoom();
  let wasOpen = entrySheet.classList.contains('open');
  let refold = null;
  new MutationObserver(()=>{
    const open = entrySheet.classList.contains('open');
    if(open && !wasOpen){
      clearTimeout(refold);
      measureSheetRoom();
      /* The fold is measured for the entry now in it, with no easing:
         it is still rising, and two movements at once is the jump. */
      if(phoneSheet.matches){
        entrySheet.classList.add('sheet-dragging');
        setEntrySheet('peek');
        requestAnimationFrame(()=> requestAnimationFrame(()=>{
          if(!swipe) entrySheet.classList.remove('sheet-dragging');
        }));
      }
    } else if(!open && wasOpen && phoneSheet.matches){
      refold = setTimeout(()=>{ if(!entrySheet.classList.contains('open')) setEntrySheet('peek'); }, 220);
    }
    wasOpen = open;
  }).observe(entrySheet, {attributes: true, attributeFilter: ['class']});
  phoneSheet.addEventListener('change', q=> setEntrySheet(q.matches ? 'peek' : null));
  /* The fold is the heading and the tags, whatever entry fills them. */
  if(typeof ResizeObserver === 'function'){
    const ro = new ResizeObserver(()=>{ if(entrySheet.classList.contains('peek')) measureSheetPeek(); });
    ro.observe(entrySheetHead);
    const tags = document.getElementById('detailTags');
    if(tags) ro.observe(tags);
  }
  window.addEventListener('resize', measureSheetRoom);
  if(window.visualViewport){
    window.visualViewport.addEventListener('resize', measureSheetRoom);
    // The page scrolled under the keyboard moves what is seen as well.
    window.visualViewport.addEventListener('scroll', measureSheetRoom);
  }
  /* Anything in it being written in opens it: a field folded out of
     sight under the heading is a field nobody can see. */
  const unfold = ()=>{ if(entrySheetState() === 'peek') setEntrySheet('full'); };
  const toggle = document.getElementById('detailEditToggle');
  if(toggle) toggle.addEventListener('click', unfold, true);
  entrySheet.addEventListener('focusin', ev=>{ if(!entrySheetHead.contains(ev.target)) unfold(); });

  /* The heading is a handle: the sheet follows the finger and settles on folded
     or open, or goes if pulled past its fold. */
  let swipe = null;
  const heightNow = ()=> entrySheet.getBoundingClientRect().height;
  const pxOf = (name, fallback)=>{
    const v = parseFloat(getComputedStyle(entrySheet).getPropertyValue(name));
    return isFinite(v) ? v : fallback;
  };
  entrySheetHead.addEventListener('pointerdown', ev=>{
    if(!phoneSheet.matches || !entrySheetState()) return;
    if(ev.target.closest && ev.target.closest('button, a, input')) return;
    swipe = {id: ev.pointerId, y0: ev.clientY, x0: ev.clientX, h0: heightNow(), moved: false,
             t0: performance.now(), lastY: ev.clientY, lastT: performance.now(), v: 0};
    try{ entrySheetHead.setPointerCapture(ev.pointerId); }catch(e){}
  });
  entrySheetHead.addEventListener('pointermove', ev=>{
    const st = swipe;
    if(!st || ev.pointerId !== st.id) return;
    const dy = ev.clientY - st.y0;
    if(!st.moved && Math.hypot(ev.clientX - st.x0, dy) <= SHEET_TAP) return;
    st.moved = true;
    const now = performance.now();
    if(now > st.lastT) st.v = (ev.clientY - st.lastY) / (now - st.lastT);
    st.lastY = ev.clientY; st.lastT = now;
    entrySheet.classList.add('sheet-dragging');
    const room = pxOf('--sheet-room', window.innerHeight * 0.8);
    entrySheet.style.maxHeight = Math.max(24, Math.min(room, st.h0 - dy)) + 'px';
  });
  const settle = (ev)=>{
    const st = swipe;
    if(!st || ev.pointerId !== st.id) return;
    swipe = null;
    const now = entrySheetState();
    const h = heightNow();
    entrySheet.classList.remove('sheet-dragging');
    entrySheet.style.maxHeight = '';
    if(!now) return;
    if(!st.moved){ setEntrySheet(now === 'peek' ? 'full' : 'peek'); return; }
    const peek = pxOf('--sheet-peek', 96), room = pxOf('--sheet-room', window.innerHeight * 0.8);
    /* A flick decides by its direction; a slow drag by where it was let
       go — under the fold it puts the sheet away, as ✕ does. */
    const flick = Math.abs(st.v) > 0.5 ? Math.sign(st.v) : 0;
    if(h < peek - SHEET_SWIPE || (flick > 0 && now === 'peek')){ deselect(); return; }
    if(flick < 0) setEntrySheet('full');
    else if(flick > 0) setEntrySheet('peek');
    else setEntrySheet(h > (peek + Math.min(room, entrySheet.scrollHeight)) / 2 ? 'full' : 'peek');
  };
  entrySheetHead.addEventListener('pointerup', settle);
  entrySheetHead.addEventListener('pointercancel', ev=>{
    if(!swipe || ev.pointerId !== swipe.id) return;
    swipe = null;
    entrySheet.classList.remove('sheet-dragging');
    entrySheet.style.maxHeight = '';
  });
}

/* A phone keeps :hover on the last thing tapped, so hover rules are scoped to a
   real mouse. */
function splitSelectors(text){
  const out = [];
  let depth = 0, from = 0;
  for(let i = 0; i < text.length; i++){
    const ch = text[i];
    if(ch === '(' || ch === '[') depth++;
    else if(ch === ')' || ch === ']') depth--;
    else if(ch === ',' && !depth){ out.push(text.slice(from, i).trim()); from = i + 1; }
  }
  out.push(text.slice(from).trim());
  return out.filter(Boolean);
}
function dropHoverRules(list){
  let dropped = 0;
  for(let i = list.cssRules.length - 1; i >= 0; i--){
    const r = list.cssRules[i];
    if(r.cssRules && !r.selectorText){ dropped += dropHoverRules(r); continue; }
    if(!r.selectorText || !r.selectorText.includes(':hover')) continue;
    const keep = splitSelectors(r.selectorText).filter(s=> !s.includes(':hover'));
    if(keep.length) r.selectorText = keep.join(', ');
    else list.deleteRule(i);
    dropped++;
  }
  return dropped;
}
function dropHoverOnTouch(){
  if(!window.matchMedia || !matchMedia('(hover: none)').matches) return;
  [...document.styleSheets].forEach(sheet=>{
    let rules = null;
    try{ rules = sheet.cssRules; }catch(e){ return; }   // another host's, the fonts'
    if(rules) dropHoverRules(sheet);
  });
}
dropHoverOnTouch();

/* ---- The phone's bar takes as many keys a row as fit */
const PHONE_KEYS_LEAST = 5;
function fitPhoneKeys(){
  const bar = document.querySelector('.topbar');
  if(!bar) return;
  if(!phoneSheet.matches){
    if(bar.style.getPropertyValue('--keys')) bar.style.removeProperty('--keys');
    return;
  }
  /* Not while the bar is folding or folded (followWithPhoneBar). */
  if(bar.matches('.slid, .gone, .folding, .slid2, .gone2')) return;
  const keys = [...bar.children].filter(k=> k.classList.contains('icon-btn') && k.offsetParent !== null);
  const most = Math.max(PHONE_KEYS_LEAST, keys.length);
  const set = n=>{ if(bar.style.getPropertyValue('--keys') !== String(n)) bar.style.setProperty('--keys', String(n)); };
  /* What stands at the right of the keys' first row, wherever the
     account's layout put it. */
  const wallOf = top=> Math.min(bar.getBoundingClientRect().right - 6,
    ...[...bar.children].filter(c=> !c.classList.contains('icon-btn') && c.offsetParent !== null
      && !c.matches('.brand, .search-wrap, .toolrow, .topbar-stats, .save-state'))
      .map(c=> c.getBoundingClientRect())
      .filter(r=> r.width && Math.abs(r.top - top) < 30)
      .map(r=> r.left));
  /* n keys fit when the n-th ends short of the wall and the grid still fits the
     bar. */
  const fits = n=>{
    const row = keys.slice(0, n);
    if(!row.length) return true;
    const top = row[0].getBoundingClientRect().top;
    return Math.max(...row.map(k=> k.getBoundingClientRect().right)) <= wallOf(top) - 6 && bar.scrollWidth <= bar.clientWidth + 1;
  };
  /* Worked out from one measurement of the bar, not a layout per count. */
  let n = most;
  if(keys.length > 1){
    const a = keys[0].getBoundingClientRect(), b = keys[1].getBoundingClientRect();
    const pitch = Math.abs(b.top - a.top) < 4 ? b.left - a.left : a.width + (parseFloat(getComputedStyle(bar).columnGap) || 0);
    if(pitch > 0) n = Math.max(PHONE_KEYS_LEAST, Math.min(most, Math.floor((wallOf(a.top) - 6 - a.left + (pitch - a.width)) / pitch)));
  }
  for(; n > PHONE_KEYS_LEAST; n--){
    set(n);
    if(fits(n)) return;
  }
  set(PHONE_KEYS_LEAST);
}
{
  const bar = document.querySelector('.topbar');
  let queued = false;
  const later = ()=>{ if(queued) return; queued = true; requestAnimationFrame(()=>{ queued = false; fitPhoneKeys(); }); };
  if(bar){
    /* A key shown or hidden, not the bar's own classes or style. */
    new MutationObserver(list=>{ if(list.some(m=> m.target !== bar)) later(); })
      .observe(bar, {attributes: true, subtree: true, childList: true, attributeFilter: ['hidden', 'style']});
    /* …and once it has unfolded, counted again. */
    new MutationObserver(()=>{ if(!bar.matches('.slid, .gone, .folding, .slid2, .gone2')) later(); })
      .observe(bar, {attributes: true, attributeFilter: ['class']});
  }
  window.addEventListener('resize', later);
  phoneSheet.addEventListener('change', later);
  later();
}
