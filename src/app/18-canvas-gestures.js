/* Which entry's decorations are performing. At rest they are still; under the
   pointer, or while picked, they move. */
let hoverLivelyId = null;
function syncTagLiveliness(){
  /* The entry whose settings are open counts as being looked at for as
     long as they are open — that is the whole of "sitting in its menu". */
  /* Selected counts, not only an open panel. */
  /* One entry at a time; once one is picked it is the one, and hover on faded
     entries does nothing. */
  const live = new Set(selectedId ? [selectedId] : [hoverLivelyId].filter(Boolean));
  /* When each performance began, so a decoration rebuilt on a redraw resumes
     where its predecessor was instead of restarting. */
  /* …and forgotten only after a moment of not being looked at, since a rebuild
     leaves and re-enters within one instant. */
  const now = performance.now();
  livelyStart.forEach((_, id)=>{
    if(live.has(id)){ livelyLeft.delete(id); return; }
    if(!livelyLeft.has(id)) livelyLeft.set(id, now);
    else if(now - livelyLeft.get(id) > LIVELY_GRACE){ livelyStart.delete(id); livelyLeft.delete(id); }
  });
  live.forEach(id=>{
    if(livelyLeft.has(id) && now - livelyLeft.get(id) > LIVELY_GRACE) livelyStart.delete(id);
    livelyLeft.delete(id);
    if(!livelyStart.has(id)) livelyStart.set(id, now);
  });
  [...auraLayer.querySelectorAll('.node-aura'),
   ...fanLayer.querySelectorAll(GROUND_PARTS)].forEach(e=>{
    const on = live.has(e.dataset.id);
    const already = e.classList.contains('tag-lively');
    e.classList.toggle('tag-lively', on);
    if(!on){ resumeAnimation(e, null, 0); return; }
    /* A running performance is left alone: setting its delay again would seek
       it. */
    if(already) return;
    const since = performance.now() - (livelyStart.get(e.dataset.id) || performance.now());
    if(e.classList.contains('fanfic-glint') || e.classList.contains('unreleased-glint'))
      resumeAnimation(e, LIVELY_CYCLE.glint, since);
    else {
      /* Rings and sheets carry their own phase (--echo-phase, --sheet-phase);
         an inline delay replaces it, so it is re-applied here, read off each
         piece. */
      const phaseOf = (r, name)=> parseFloat(r.style.getPropertyValue(name)) || 0;
      e.querySelectorAll('.hub-echo, .hub-echo-more').forEach(r=>
        resumeAnimation(r, LIVELY_CYCLE.echo, since, -phaseOf(r, '--echo-phase') * LIVELY_CYCLE.echo));
      e.querySelectorAll('.local-sheet, .local-sheet-more').forEach(r=>
        resumeAnimation(r, LIVELY_CYCLE.sheet, since, -phaseOf(r, '--sheet-phase') * LIVELY_CYCLE.sheet));
    }
  });
}
/* How long one turn of each performance takes, in milliseconds. Kept in
   step with the @keyframes durations in the stylesheet. */
const LIVELY_CYCLE = {echo: 2400, sheet: 1800, glint: 3400};
const livelyStart = new Map();     // entry id -> when its decorations woke
const livelyLeft = new Map();      // entry id -> when it stopped being looked at
const LIVELY_GRACE = 400;          // ms a performance waits to be resumed
/* `stagger` is in milliseconds. */
function resumeAnimation(elm, period, since, stagger){
  if(!elm) return;
  if(!period){ elm.style.removeProperty('animation-delay'); return; }
  const into = ((since % period) + period) % period;
  elm.style.animationDelay = (((stagger || 0) - into) / 1000).toFixed(3) + 's';
}
/* `opts.edgesOnly` is a drag frame: only the connectors, born showing, are
   asked about. */
/* A hidden tag leaves its entries, their ground and scenery and every touching
   connector piece barely there and out of the pointer's way (.tag-hidden), not
   removed. */
/* Whether an entry is faded by a hidden tag: its own, or for a callout pinned
   to a connector, either joined entry's. */
function fadedOnChart(n){
  if(!n) return false;
  if(nodeHidden(n)) return true;
  if(isCalloutNode(n) && n.leader){
    const a = nodes.get(n.leader.from), b = nodes.get(n.leader.to);
    return !!((a && nodeHidden(a)) || (b && nodeHidden(b)));
  }
  return false;
}
function fadeForTags(el, hide){
  el.classList.toggle('tag-hidden', hide);
  if(el.style.display === 'none') el.style.display = '';
}
function applyVisibility(opts){
  const edgesOnly = !!(opts && opts.edgesOnly);
  if(!edgesOnly){
    syncTagLiveliness();
    // What is shown has changed, so the patches drawn for it are stale,
    // and so is the overview.
    markLodStale();
    syncMinimap();
    qNodes('.node').forEach(g=>{
      const n = nodes.get(g.dataset.id);
      fadeForTags(g, fadedOnChart(n));
    });
    // The ground and the scenery both belong to their entry and go when it does.
    [...fanLayer.querySelectorAll(GROUND_PARTS),
     ...auraLayer.querySelectorAll('.node-aura')].forEach(r=>{
      const n = nodes.get(r.dataset.id);
      fadeForTags(r, fadedOnChart(n));
    });
    /* An entry faded over an array gives its hatching back (arrayHatchHoles). */
    nodeDefs.querySelectorAll('mask .hatch-hole').forEach(h=>{
      const want = fadedOnChart(nodes.get(h.dataset.hole)) ? 'none' : '';
      if(h.style.display !== want) h.style.display = want;
    });
  }
  // Every piece of a connector: heads, ring caps and notes live in the layer
  // above the entries.
  qEdges('.edge, .edge-hit, .edge-arrow, .edge-note').forEach(p=>{
    const a = nodes.get(p.dataset.from), b = nodes.get(p.dataset.to);
    const hide = (a && nodeHidden(a)) || (b && nodeHidden(b));
    fadeForTags(p, !!hide);
  });
  /* A callout's leader answers to three entries: the two its connector joins
     and the callout itself. */
  edgeLayer.querySelectorAll('.callout-leader').forEach(g=>{
    const a = nodes.get(g.dataset.from), b = nodes.get(g.dataset.to);
    const c = nodes.get(g.dataset.id);
    const hide = (a && nodeHidden(a)) || (b && nodeHidden(b)) || (c && nodeHidden(c));
    fadeForTags(g, !!hide);
  });
  hopsFollowVisibility();
  scenarioHoldSync();
}

/* ---------------------------------------------------------------------
   Pan / zoom
   ------------------------------------------------------------------ */
let vx=0, vy=0, vs=1;
let dragging=false, dragStart=null;

function computeBounds(){
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  nodes.forEach(n=>{
    minX=Math.min(minX,n.x); minY=Math.min(minY,n.y);
    maxX=Math.max(maxX,n.x+n.w); maxY=Math.max(maxY,n.y+n.h);
  });
  return {minX,minY,maxX,maxY};
}
/* Not cached: fit uses the chart as it is now. */

/* A lifted veil lasts while its entry is in sight (NSFW_TAG). Asked on every
   move, only of lifted entries. */
function nsfwPiecesOf(id){
  return [...qNodes('.node.nsfw').filter(g=> g.dataset.id === id),
          ...viewport.querySelectorAll(`.nsfw-scenery[data-nsfw="${CSS.escape(id)}"]`)];
}
function liftNsfwVeil(id){
  nsfwOpen.add(id);
  nsfwPiecesOf(id).forEach(p=> p.classList.add('nsfw-open'));
}
function veilWhatLeftView(){
  const W = svg.clientWidth, H = svg.clientHeight;
  if(!W || !H) return;
  const x0 = -vx/vs, y0 = -vy/vs, x1 = x0 + W/vs, y1 = y0 + H/vs;
  [...nsfwOpen].forEach(id=>{
    const n = nodes.get(id);
    const seen = n && n.x < x1 && n.x + n.w > x0 && n.y < y1 && n.y + n.h > y0;
    if(seen) return;
    nsfwOpen.delete(id);
    /* Veiled again, it is closed in the panel too, after this frame. */
    if(selectedId === id) setTimeout(()=>{ if(selectedId === id && !nsfwOpen.has(id)) deselect(); });
    nsfwPiecesOf(id).forEach(p=> p.classList.remove('nsfw-open'));
  });
}
function applyTransform(){
  viewport.setAttribute('transform',`translate(${vx},${vy}) scale(${vs})`);
  if(nsfwOpen.size) veilWhatLeftView();
  markViewMoving();
  followWithPhoneBar();
  syncAlignGrid();
  positionSwapButton();
  // Far enough out, the entries give way to patches; see syncLod.
  syncLod();
  /* The in-node field moves and scales with the drawing, so typed text matches
     its final size. */
  if(typeof nodeEditorTarget !== 'undefined' && nodeEditorTarget){
    syncNodeEditorLook();
    positionNodeEditor();
  }
  /* And a moving picture's player stands on its picture: left where it
     was, a zoom carried the picture away from under it. */
  if(typeof picturePlayerFor !== 'undefined' && picturePlayerFor) placePicturePlayer();
  /* Where the middle of the view stands on the chart, the point ⌖ returns to.
     The zoom is not shown. */
  const mid = viewCentre();
  showCoord(`x${Math.round(mid.x)} · y${Math.round(mid.y)}`);
  rememberView();
  syncMinimap();
  scenariosInView();
  // A zoom makes what glows its own size again, so its pictures too.
  glowViewScaled();
}
/* The coordinates are written once a pan rests: rewriting them every frame
   relaid the whole drawing (~40 of 56 ms at 600 entries). */
function showCoord(text){
  const t = document.getElementById('coord');
  if(t.textContent === text) return;
  if(t.textContent.length !== text.length) t.parentNode.style.setProperty('--coord-len', text.length);
  t.textContent = text;
}
/* The chart point at the middle of the view, and the view put back on one. */
/* The chart's size on screen, kept rather than measured on every movement. */
function svgSize(){
  if(!svgSize.memo){
    const r = svg.getBoundingClientRect();
    svgSize.memo = {width: r.width, height: r.height};
    if(window.ResizeObserver && !svgSize.watch){
      svgSize.watch = new ResizeObserver(()=>{ svgSize.memo = null; });
      svgSize.watch.observe(svg);
    }
  }
  return svgSize.memo;
}
function viewCentre(){
  const r = svgSize();
  return {x: (r.width/2 - vx) / vs, y: (r.height/2 - vy) / vs};
}
function centreViewOn(x, y, s){
  const r = svgSize();
  vs = s;
  vx = r.width/2 - x * vs;
  vy = r.height/2 - y * vs;
  applyTransform();
}
/* The view is kept between visits as middle and zoom, not offsets. The first
   visit opens on the origin. */
const VIEW_KEY = 'rizomatica.view:' + STORE_KEY.slice(STORE_PREFIX.length);
const OLD_VIEW_KEY = 'rizomatica.view';
function rememberView(){
  clearTimeout(rememberView.timer);
  rememberView.timer = setTimeout(()=>{
    const mid = viewCentre();
    try{ localStorage.setItem(VIEW_KEY, JSON.stringify({x: +mid.x.toFixed(1), y: +mid.y.toFixed(1),
                                                        s: +vs.toFixed(4)})); }catch(e){}
  }, 250);
}
function openingView(){
  let v = null;
  try{ v = JSON.parse(localStorage.getItem(VIEW_KEY) || localStorage.getItem(OLD_VIEW_KEY) || 'null'); }catch(e){ v = null; }
  if(v && Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.s) && v.s > 0)
    centreViewOn(v.x, v.y, Math.min(3, Math.max(0.08, v.s)));
  else centreViewOn(0, 0, 1);
}
document.getElementById('coordHome').addEventListener('click', ev=>{
  ev.stopPropagation();
  centreViewOn(0, 0, vs);
});

/* While the view moves under a finger, nothing glows: a phone repaints every
   drop shadow every frame. */
/* On a desktop removing the glow costs more than it saves, so it stays. */
function markViewMoving(){
  const b = document.body;
  if(!b.classList.contains('touch-input')) return;
  if(!b.classList.contains('view-moving')) b.classList.add('view-moving');
  clearTimeout(markViewMoving.timer);
  markViewMoving.timer = setTimeout(()=> b.classList.remove('view-moving'), 160);
}
/* The same while a finger carries entries: on a phone a big glowing group went
   at 10 fps, without glow at 120. */
function markCarryMoving(st){
  const b = document.body;
  if(!st || st.glowOff || !b.classList.contains('touch-input')) return;
  st.glowOff = true;
  // The glow drawn once instead, read while it still shines.
  carryGlowPictures(st);
  b.classList.add('carry-moving');
  const watch = ()=>{
    if(nodeDragState === st){ glowPicsCheck(); requestAnimationFrame(watch); return; }
    dropGlowPictures();
    b.classList.remove('carry-moving');
  };
  requestAnimationFrame(watch);
}
/* On a phone the top bar hides as the chart is carried up and returns as it is
   carried down; the wordmark and search stay. */
function followWithPhoneBar(){
  const f = followWithPhoneBar;
  const same = f.vs === vs && f.vy != null;
  const moved = same ? vy - f.vy : 0, across = same && f.vx != null ? vx - f.vx : 0;
  f.vy = vy; f.vx = vx; f.vs = vs;
  if(!moved || !dragging || !document.body.classList.contains('touch-input')) return;
  if(!f.narrow) f.narrow = window.matchMedia('(max-width: 720px)');
  if(!f.narrow.matches) return;
  /* Only a mostly vertical carry counts. */
  if(Math.abs(moved) < 2 * Math.abs(across)) return;
  // A run of moves the same way, so a finger that wavers does not flicker it.
  f.run = (Math.sign(f.run || 0) === Math.sign(moved) ? f.run : 0) + moved;
  /* In two steps: the upper bar first, the toolbar after further carrying.
     Carried down, both return. */
  if(f.run < -PHONE_BAR_SECOND) setPhoneBarHidden(2);
  else if(f.run < -28) setPhoneBarHidden(Math.max(1, setPhoneBarHidden.level || 0));
  else if(f.run > 28) setPhoneBarHidden(0);
}
var PHONE_BAR_SECOND = 160;
/* How much of the bar is put away: 0 none, 1 the upper part, 2 the toolbar too.
   true and false are 2 and 0. */
function setPhoneBarHidden(hide){
  const f = setPhoneBarHidden;
  const bar = document.querySelector('.topbar');
  const level = hide === true ? 2 : hide === false ? 0 : Math.max(0, Math.min(2, hide | 0));
  if(!bar || (f.level || 0) === level) return;
  const was = f.level || 0;
  f.level = level;
  f.hidden = level > 0;
  clearTimeout(f.timer);
  cancelAnimationFrame(f.frame);
  /* What the bar gives up or takes back goes into the view frame by frame, so
     nothing moves under the finger. Measured from the canvas, not the bar. */
  let top = svg.getBoundingClientRect().top;
  const settle = ()=>{
    const now = svg.getBoundingClientRect().top;
    const h = top - now;
    top = now;
    if(!h) return;
    vy += h;
    if(dragStart) dragStart.vy += h;
    followWithPhoneBar.vy = vy;
    applyTransform();
  };
  /* The row folds and unfolds: hiding, buttons fade then the bar closes;
     showing, the reverse. */
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FADE = reduced ? 0 : 150, FOLD = reduced ? 0 : 200;
  /* The classes each step wears: slid fades, gone gives the height up. */
  const STEPS = [['slid', 'gone'], ['slid2', 'gone2']];
  const wear = (lv, which)=> STEPS.forEach((st, i)=> bar.classList.toggle(st[which], i < lv));
  const heightOf = (lv)=>{
    const had = STEPS.map(st=> bar.classList.contains(st[1]));
    wear(lv, 1);
    const h = bar.getBoundingClientRect().height;
    STEPS.forEach((st, i)=> bar.classList.toggle(st[1], had[i]));
    return h;
  };
  const fold = (from, to, done)=>{
    bar.style.height = from + 'px';
    bar.classList.add('folding');
    bar.getBoundingClientRect();
    bar.style.transition = FOLD ? `height ${FOLD}ms ease` : 'none';
    bar.style.height = to + 'px';
    const until = performance.now() + FOLD;
    const step = ()=>{
      settle();
      if(performance.now() < until){ f.frame = requestAnimationFrame(step); return; }
      bar.style.height = ''; bar.style.transition = '';
      bar.classList.remove('folding');
      done();
      settle();
    };
    f.frame = requestAnimationFrame(step);
  };
  if(level > was){
    wear(level, 0);
    f.timer = setTimeout(()=>{
      top = svg.getBoundingClientRect().top;
      fold(heightOf(was), heightOf(level), ()=> wear(level, 1));
    }, FADE);
  } else {
    const from = bar.getBoundingClientRect().height;
    wear(level, 1);
    const to = bar.getBoundingClientRect().height;
    fold(from, to, ()=>{});
    f.timer = setTimeout(()=> wear(level, 0), FOLD);
  }
}
/* A bar put away on a phone is back when the window is no longer one. */
window.matchMedia('(max-width: 720px)').addEventListener('change', (q)=>{ if(!q.matches) setPhoneBarHidden(false); });
function fitToView(padding){
  padding = padding||60;
  const rect = svg.getBoundingClientRect();
  const bounds = computeBounds();
  if(!Number.isFinite(bounds.minX)) return;   // nothing to fit
  const w = Math.max(1, bounds.maxX-bounds.minX), h = Math.max(1, bounds.maxY-bounds.minY);
  const sx = (rect.width-padding*2)/w, sy=(rect.height-padding*2)/h;
  vs = Math.min(sx,sy, 1);
  vx = -bounds.minX*vs + padding;
  vy = -bounds.minY*vs + padding;
  applyTransform();
}


function flyToNode(id){
  const n = nodes.get(id);
  if(!n) return;
  const rect = svg.getBoundingClientRect();
  /* Near enough to read — unless that would not fit it on the screen, as
     an array round much of the chart would not: then as near as fits. */
  vs = Math.min(Math.max(vs, 0.85),
                Math.max(0.05, (rect.width - 120) / Math.max(1, n.w)),
                Math.max(0.05, (rect.height - 120) / Math.max(1, n.h)));
  vx = -(n.x+n.w/2)*vs + rect.width/2;
  vy = -(n.y+n.h/2)*vs + rect.height/2;
  applyTransform();
}

/* Dragging empty canvas pans; with Shift (or starting with Ctrl/Cmd) it draws a
   selection box. */
let marqueeState = null;
let suppressCanvasClick = false;
const marqueeRect = el('rect', {class:'marquee', style:'display:none;'}, viewport);

svg.addEventListener('mousedown', ()=>{ keyboardOnChart = true; }, true);
svg.addEventListener('mousedown', e=>{
  if(e.target.closest('.node')) return;
  if(e.button === 0 && (e.shiftKey || e.ctrlKey || e.metaKey) && !readOnlyView){
    const w = clientToWorld(e.clientX, e.clientY);
    marqueeState = { x0: w.x, y0: w.y, additive: e.ctrlKey || e.metaKey };
    marqueeRect.style.display = '';
    marqueeRect.setAttribute('x', w.x);
    marqueeRect.setAttribute('y', w.y);
    marqueeRect.setAttribute('width', 0);
    marqueeRect.setAttribute('height', 0);
    e.preventDefault();
    return;
  }
  dragging = true; dragStart = {x:e.clientX,y:e.clientY,vx,vy};
  /* A pan is not a text selection. */
  e.preventDefault();
  svg.classList.add('grabbing');
});

window.addEventListener('mousemove', e=>{
  if(!marqueeState) return;
  const w = clientToWorld(e.clientX, e.clientY);
  const x = Math.min(marqueeState.x0, w.x), y = Math.min(marqueeState.y0, w.y);
  const width = Math.abs(w.x - marqueeState.x0), height = Math.abs(w.y - marqueeState.y0);
  marqueeRect.setAttribute('x', x);
  marqueeRect.setAttribute('y', y);
  marqueeRect.setAttribute('width', width);
  marqueeRect.setAttribute('height', height);
  marqueeRect.setAttribute('stroke-width', 1/vs);
  marqueeState.box = {x, y, width, height};
});

window.addEventListener('mouseup', ()=>{
  const st = marqueeState;
  marqueeState = null;
  if(!st) return;
  marqueeRect.style.display = 'none';
  const box = st.box;
  // A click with no drag behind it is not a selection gesture.
  if(!box || (box.width < 3 && box.height < 3)) return;
  suppressCanvasClick = true;
  setTimeout(()=>{ suppressCanvasClick = false; }, 0);
  const hits = [];
  /* Entries faded by a hidden tag are taken too. */
  nodes.forEach(n=>{
    // Anything the box touches counts, not only what it fully contains —
    // matching how a lasso reads to the hand.
    if(n.x < box.x + box.width && n.x + n.w > box.x &&
       n.y < box.y + box.height && n.y + n.h > box.y) hits.push(n.id);
  });
  if(!hits.length){ if(!st.additive) deselect(); return; }
  if(st.additive) hits.forEach(id=> multiSelection.add(id));
  setSelection(st.additive ? Array.from(multiSelection) : hits, hits[0]);
});
window.addEventListener('mousemove', e=>{
  if(!dragging) return;
  chartCarriedAt = performance.now();
  const wasX = vx, wasY = vy;
  vx = dragStart.vx + (e.clientX-dragStart.x);
  vy = dragStart.vy + (e.clientY-dragStart.y);
  keepFieldInView(wasX, wasY);
  applyTransform();
});
/* The click after a pan is not a click on empty canvas, so a pan does not
   deselect. */
const PAN_CLICK_SLOP = 4;
window.addEventListener('mouseup', e=>{
  if(dragging && dragStart &&
     Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y) > PAN_CLICK_SLOP){
    suppressCanvasClick = true;
    setTimeout(()=>{ suppressCanvasClick = false; }, 0);
  }
  dragging=false; dragStart=null; svg.classList.remove('grabbing');
});

/* A press on the chart settles whatever field was being typed in, since the
   chart keeps the browser's default (focus) off its presses. */
svg.addEventListener('pointerdown', ev=>{
  const t = ev.target;
  if(t && t.closest && t.closest('[data-id], [data-from], [data-to]')) return;
  const a = document.activeElement;
  if(!a || a === document.body || svg.contains(a)) return;
  if(a.closest && a.closest('#nodeEditor')) return;
  if(a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) a.blur();
}, true);

/* When the hand last carried the chart (pan or wheel); hover right after is the
   chart sliding, not the pointer arriving (chartUnderHand). */
let chartCarriedAt = -1e9;
function chartUnderHand(){
  return dragging || !!marqueeState || performance.now() - chartCarriedAt < 180;
}
svg.addEventListener('wheel', e=>{
  // In another page the wheel scrolls that page; Ctrl (and a pinch, which says Ctrl) zooms.
  if(EMBED && window.top !== window.self && !e.ctrlKey && !e.metaKey){ embedWheelHint(); return; }
  chartCarriedAt = performance.now(); chartWheel(e);
}, {passive:false});
/* The wheel zooms the chart over its menus too; what scrolls in a menu still
   scrolls as far as it goes. */
const WHEEL_OVER_MENUS = '#styleBar, #edgePopover, #freeMenu, #touchMenu, #nodeEditor, .sticker-picker, #editTagsMenu, #picturePlayer, .tb-drop';
document.addEventListener('wheel', e=>{
  const t = e.target;
  if(!t || !t.closest || svg.contains(t)) return;
  const pop = t.closest(WHEEL_OVER_MENUS);
  if(!pop) return;
  for(let n = t; n && n !== pop.parentElement; n = n.parentElement){
    if(!/(auto|scroll)/.test(getComputedStyle(n).overflowY) || n.scrollHeight <= n.clientHeight + 1) continue;
    if(e.deltaY < 0 ? n.scrollTop > 0 : n.scrollTop + n.clientHeight < n.scrollHeight - 1) return;
  }
  chartWheel(e);
}, {passive:false});
function chartWheel(e){
  e.preventDefault();
  const rect = svg.getBoundingClientRect();
  const mx = e.clientX-rect.left, my = e.clientY-rect.top;
  const factor = Math.exp(-e.deltaY*0.0016);
  const newScale = Math.min(3, Math.max(0.08, vs*factor));
  const wx = (mx - vx)/vs, wy=(my-vy)/vs;
  // A zoom from a view on the field stays on it; one from off it is left as it is.
  const onField = viewOnField();
  vx = mx - wx*newScale; vy = my - wy*newScale;
  vs = newScale;
  if(onField) keepFieldInView();
  /* A pan's origin moves with the zoom, so zooming mid-pan does not throw the
     chart sideways. */
  if(dragging && dragStart){
    dragStart.vx = vx - (e.clientX - dragStart.x);
    dragStart.vy = vy - (e.clientY - dragStart.y);
  }
  applyTransform();
  /* A wheel turned while carrying asks the carry again, so what is held stays
     under the hand at the new scale. */
  if(e.buttons & 1){
    window.dispatchEvent(new MouseEvent('mousemove', {bubbles:true, clientX:e.clientX, clientY:e.clientY,
      buttons:e.buttons, shiftKey:e.shiftKey, ctrlKey:e.ctrlKey, metaKey:e.metaKey, altKey:e.altKey}));
  }
}

/* Touch is in 38-touch.js. */

// The alignment grid is this reader's view setting, offered to everyone.
document.getElementById('gridToggle').onclick = ()=> setAlignGrid(!alignGridOn);
setAlignGrid(alignGridOn);

/* Light or dark, the reader's choice, remembered in this browser if it can be. */
const THEME_KEY = 'rizomatica.theme';
function setTheme(dark){
  const root = document.documentElement;
  if(dark) root.setAttribute('data-theme', 'dark');
  else root.setAttribute('data-theme', 'light');
  try{ localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); }catch(e){}
  const btn = document.getElementById('themeToggle');
  if(btn){
    btn.classList.toggle('active', !!dark);
    btn.title = dark ? 'Light background' : 'Dark background';
  }
}
function themeIsDark(){ return document.documentElement.getAttribute('data-theme') === 'dark'; }
{
  let saved = null;
  try{ saved = localStorage.getItem(THEME_KEY); }catch(e){}
  if(EMBED_THEME) saved = EMBED_THEME;
  setTheme(saved === 'dark');
  const btn = document.getElementById('themeToggle');
  /* Drawn again, since a see-through colour's ends are mixed with the
     paper they stand on (see solidInk), and the paper has changed. */
  if(btn) btn.onclick = ()=>{ setTheme(!themeIsDark()); headPaper = null; rebuildChart(); };
}


/* Dragging nodes: a translate() on the node's <g>, edges redrawn live. n.x/n.y
   track the translate; positions are written once on release. */
// `var`: the merge's arithmetic asks which entries are in the hand (see
// entryBeingCarried), and it runs on the first draw, before this line has.
var nodeDragState = null;
function entryBeingCarried(id){
  const st = nodeDragState;
  return !!(st && st.moved && st.members.some(m=> m.id === id));
}
let suppressNodeClick = false;
/* How long a click waits for a second one: under the system's ~500 ms, short
   enough to feel immediate. */
const DOUBLE_CLICK_GRACE = 220;
let nodeClickTimer = null;
// Declared here because applyTransform() re-anchors the bio card from the first
// fitToView().
let bioCardNodeId = null;
// A clicked card stays put; a hovered one comes and goes with the pointer.
let bioCardPinned = false;
let bioHoverTimer = null;
const DRAG_THRESHOLD = 4; // px of pointer travel before a click becomes a drag

/* The ruling shown while dragging is the alignment grid itself, switched on for
   the drag. */
/* Ctrl/Cmd places off the grid; Shift puts back on it. */
function dragIsFree(e){ return !!(e.ctrlKey || e.metaKey); }
/* How far a new merge is placed from its lineages (bringAmalgamToItsLineages). */
const AMALGAM_LEASH = 520;

/* Where a callout carried alone has its leader pinned, read from the leader as
   drawn, so the card swings about the visible dot. */
function calloutDragAnchor(st){
  if(!st || !st.node || st.members.length !== 1) return null;
  const n = st.node;
  if(!isCalloutNode(n) || !n.leader) return null;
  const dot = edgeLayer.querySelector(
    `.callout-leader[data-id="${CSS.escape(n.id)}"] .leader-dot`);
  if(!dot) return null;
  return {x: +dot.getAttribute('cx'), y: +dot.getAttribute('cy')};
}
function beginNodeDrag(ev, n, g){
  if(ev.button !== 0 || readOnlyView) return;
  /* A drawing whose entry is no longer in the model is not carried. */
  if(!n || !nodes.has(n.id)) return;
  // The chips and link badge riding on the node are their own controls.
  if(ev.target.closest('.lang-chip, a, .node-handle, .node-resize')) return;
  /* While one entry is open, another cannot be carried. */
  if(document.body.classList.contains('entry-open') &&
     !(selectedId === n.id || multiSelection.has(n.id))) return;
  ev.stopPropagation();   // don't let the canvas start a pan underneath
  // …nor the browser start selecting text as the entry is carried about.
  ev.preventDefault();
  // Dragging any member of a multi-selection moves the whole set, keeping
  // their relative positions.
  /* …and carrying an array carries what is in it. */
  // Only what the model holds: a name in the set it no longer has carries nothing.
  const group = withArrayMembers((multiSelection.size > 1 && multiSelection.has(n.id))
    ? Array.from(multiSelection)
    : [n.id]).filter(id=> nodes.has(id));
  /* Where in the card the press landed, so a swung callout keeps that
     point under the pointer instead of snapping its middle to it. */
  const grabAt = clientToWorld(ev.clientX, ev.clientY);
  nodeDragState = {
    node: n, g,
    startClientX: ev.clientX, startClientY: ev.clientY,
    // The chart point taken hold of — see the wheel, which may rescale
    // the chart under the hand in the middle of the carry.
    grabX: grabAt.x, grabY: grabAt.y,
    grabDX: (n.x + n.w/2) - grabAt.x,
    grabDY: (n.y + n.h/2) - grabAt.y,
    originX: n.x, originY: n.y,
    members: group.map(dragPiece),
    /* Hand-set bends of connectors the group carries whole move with it: bends
       are in chart coordinates. */
    /* A parent carried alone keeps to its own stretch of its bar; see
       barLeashFor. */
    barLeash: group.length === 1 ? barLeashFor(n.id, {x: n.x + n.w/2, y: n.y + n.h/2}) : [],
    /* A split carried alone goes along the line it splits (see
       splitTrackOf); Ctrl takes it anywhere, as it takes an entry off
       the grid. */
    splitLine: group.length === 1 && isSplitNode(n) ? splitTrackOf(n) : null,
    bendCarry: EDGE_STYLES
      .filter(o=> Array.isArray(o.bends) && o.bends.length && group.includes(o.to) &&
                  (group.includes(o.from) || (o.from === '' && mergeCarriedWhole(o.to, group))))
      .map(o=> ({style: o, bends: o.bends.map(b=> [b[0], b[1]])}))
      .concat(bendSlides(group)),
    moved: false
  };
}
/* A merge's arrow with its entry and all lineages in the group is carried
   whole, bends included. */
/* The point of a split's track nearest to (x, y), within its ends. */
function nearestOnTrack(track, x, y){
  const L = track.line;
  let best = null, d = Infinity, run = 0;
  for(let i = 1; i < L.length; i++){
    const a = L[i-1], b = L[i], dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
    if(len > 0){
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (len * len)));
      const s = Math.max(track.lo, Math.min(track.hi, run + t * len));
      if(s >= run && s <= run + len){
        const c = {x: a.x + dx * (s - run) / len, y: a.y + dy * (s - run) / len, s};
        const k = Math.hypot(c.x - x, c.y - y);
        if(k < d){ d = k; best = c; }
      }
    }
    run += len;
  }
  return best || {x, y, s: null};
}
/* The point a given way along a split's track. */
function pointOnTrack(track, s){
  const L = track.line;
  let run = 0;
  for(let i = 1; i < L.length; i++){
    const a = L[i-1], b = L[i], len = Math.hypot(b.x - a.x, b.y - a.y);
    if(len > 0 && s <= run + len) return {x: a.x + (b.x - a.x) * (s - run) / len, y: a.y + (b.y - a.y) * (s - run) / len, s};
    run += len;
  }
  const z = L[L.length - 1];
  return {x: z.x, y: z.y, s: run};
}
function mergeCarriedWhole(id, group){
  const m = nodes.get(id);
  if(!m || !isMergeNode(m)) return false;
  const members = mergeMembersOf(m);
  return members.length > 0 && members.every(p=> group.includes(p));
}

window.addEventListener('mousemove', e=>{
  if(!nodeDragState) return;
  const st = nodeDragState;
  const dxScreen = e.clientX - st.startClientX, dyScreen = e.clientY - st.startClientY;
  if(!st.moved && Math.hypot(dxScreen, dyScreen) < DRAG_THRESHOLD) return;
  if(!st.moved){
    st.moved = true;
    st.g.classList.add('dragging');
    /* Snapshot before anything changes (applyEdit's `before`): the drag edits
       data live. */
    st.before = takeSnapshot();
    /* Every merge this carry touches has its bar fixed where it stands
       (fixAmalgamBars). */
    st.barsFixed = fixAmalgamBars(st.members.map(m=> m.id), st.alongBar);
    /* Carried by its junction, the junction's bead swells in the hand;
       every redraw of the drag draws it so (see drawAmalgam). */
    if(st.alongBar) qEdges(`.amalgam-junction[data-to="${CSS.escape(st.node.id)}"]`).forEach(c=> c.classList.add('bead-carried'));
    /* Carried as a parent, the bead where its line meets a merge's bar
       swells the same way. */
    else st.members.forEach(m=> qEdges(`.amalgam-joint[data-lands="${CSS.escape(m.id)}"]`).forEach(c=> c.classList.add('bead-carried')));
  }
  /* Screen pixels to world units. The snap is applied to the dragged node and
     the same offset to the rest, so a group keeps its spacing. Ctrl lifts off
     the grid, Shift snaps. */
  /* A callout is carried about its anchor, not the grid: Shift snaps its angle
     and distance. */
  const anchor = calloutDragAnchor(st);
  if(anchor){
    const p = clientToWorld(e.clientX, e.clientY);
    const half = {x: st.node.w/2, y: st.node.h/2};
    let dir = Math.atan2((p.y + st.grabDY) - anchor.y, (p.x + st.grabDX) - anchor.x) * 180/Math.PI;
    let len = Math.hypot((p.x + st.grabDX) - anchor.x, (p.y + st.grabDY) - anchor.y);
    if(e.shiftKey) dir = Math.round(dir / LEADER_AIM_STEP) * LEADER_AIM_STEP;
    if(!dragIsFree(e)) len = snapToGrid(len);
    len = Math.max(LEADER_AIM_MIN, len);
    const a = dir * Math.PI / 180;
    const cx = anchor.x + Math.cos(a) * len, cy = anchor.y + Math.sin(a) * len;
    /* To the hundredth: rounding the card's corner moved its centre and broke a
       snapped angle. */
    const px2 = (v)=> Math.round(v * 100) / 100;
    const dOffX = px2(cx - half.x) - st.originX;
    const dOffY = px2(cy - half.y) - st.originY;
    clearGuides();
    document.body.classList.toggle('leader-snapping', !!e.shiftKey);
    if(e.shiftKey) paintLeaderAim(anchor, {dir, len}, true);
    else while(leaderPickLayer.firstChild) leaderPickLayer.removeChild(leaderPickLayer.firstChild);
    st.members.forEach(m=>{
      m.node.x = m.originX + dOffX;
      m.node.y = m.originY + dOffY;
      if(m.g) m.g.setAttribute('transform',
        `translate(${dOffX},${dOffY}) ${m.g.dataset.rotTransform || ''}`.trim());
      if(m.aura) m.aura.setAttribute('transform', `translate(${dOffX},${dOffY})`);
      (m.fan || []).forEach(f=> f.setAttribute('transform',
        `translate(${dOffX},${dOffY}) ${f.dataset.rotTransform || ''}`.trim()));
    });
    queueDragRedraw(st);
    return;
  }
  const free = dragIsFree(e);
  /* Measured on the chart, so a wheel turned mid-carry does not throw it off. */
  const hand = clientToWorld(e.clientX, e.clientY);
  const rawX = st.originX + (hand.x - st.grabX), rawY = st.originY + (hand.y - st.grabY);
  const placedX = free ? Math.round(rawX)
    : e.shiftKey ? snapToGrid(rawX)
    : st.originX + snapToGrid(rawX - st.originX);
  const placedY = free ? Math.round(rawY)
    : e.shiftKey ? snapToGrid(rawY)
    : st.originY + snapToGrid(rawY - st.originY);
  let offX = placedX - st.originX, offY = placedY - st.originY;
  if(st.splitLine && !free){
    const t = st.splitLine;
    if(t.at == null){
      /* Where the dot stands and where the hand stands, as the carry
         begins — what the first step is measured from. */
      t.at = nearestOnTrack(t, st.originX + st.node.w/2, st.originY + st.node.h/2).s;
      t.hand = {x: st.originX + st.node.w/2, y: st.originY + st.node.h/2};
    }
    const c = carrySplitAlong(t, rawX + st.node.w/2, rawY + st.node.h/2);
    offX = Math.round((c.x - st.node.w/2 - st.originX) * 100) / 100;
    offY = Math.round((c.y - st.node.h/2 - st.originY) * 100) / 100;
    clearGuides();
    st.members.forEach(m=>{
      m.node.x = m.originX + offX;
      m.node.y = m.originY + offY;
      if(m.g) m.g.setAttribute('transform', `translate(${offX},${offY}) ${m.g.dataset.rotTransform || ''}`.trim());
    });
    queueDragRedraw(st);
    return;
  }
  /* An amalgam cannot be dragged past the end of its own bar. */
  /* Guides first, then the leash. An alignment is an offer; the leash is a
     limit the shape imposes, and a limit outranks an offer. */
  /* Guides only with Shift: unasked they pull the entry off where the hand put
     it. */
  /* Judged from the hand, not the snapped position, so half-step alignments are
     reachable. */
  if(e.shiftKey && !free){
    const g = alignGuides(st, rawX - st.originX, rawY - st.originY, free);
    if(g.hitX) offX = g.x;
    if(g.hitY) offY = g.y;
  } else clearGuides();
  /* A merge's entry stays between its bar's ends (amalgamBarClamp): a limit
     outranks a guide. */
  const barHeld = amalgamBarClamp(st, offX, offY);
  if(barHeld){ offX = barHeld.x; offY = barHeld.y; clearGuides(); }
  const leashed = applyBarLeash(st, offX, offY);
  if(leashed){ offX = leashed.x; offY = leashed.y; }
  /* Carried by its junction, an entry moves only along its bar, within its
     reach. */
  if(st.alongBar){
    const bar = amalgamBars.get(st.node.id);
    const k = st.alongBar, len = k === 'x' ? st.node.w : st.node.h;
    if(k === 'x') offY = 0; else offX = 0;
    /* With Shift, guides along the one axis the junction moves on. */
    let lined = false;
    if(e.shiftKey && !free){
      const g = alignGuides(st, k === 'x' ? rawX - st.originX : 0, k === 'y' ? rawY - st.originY : 0, free, k);
      if(k === 'x' && g.hitX){ offX = g.x; lined = true; }
      if(k === 'y' && g.hitY){ offY = g.y; lined = true; }
    }
    if(bar){
      const origin = k === 'x' ? st.originX : st.originY;
      const held = st.heldAt0 !== null && st.heldAt0 !== undefined;
      const centre = (held ? st.heldAt0 : origin + len/2) + (k === 'x' ? offX : offY);
      const kept = Math.max(bar.lo, Math.min(bar.hi, centre));
      if(Math.abs(kept - centre) > 1e-6) lined = false;
      if(k === 'x') offX += kept - centre; else offY += kept - centre;
      if(held && st.node.bar) st.node.bar.at = +(st.heldAt0 + (k === 'x' ? offX : offY)).toFixed(2);
    }
    if(!lined) clearGuides();
  }
  carryBends(st, offX, offY);
  carryMeterBegin(st);
  markCarryMoving(st);
  /* Everything in the hand: the drawing is moved, not drawn (carryPlate). */
  if(st.plate === undefined) st.plate = carryPlate(st);
  if(st.plate){ movePlate(st, offX, offY); return; }
  st.members.forEach(m=>{
    m.node.x = m.originX + offX;
    m.node.y = m.originY + offY;
    // Compose with the element's own rotation rather than replacing it.
    if(m.g) m.g.setAttribute('transform',
      `translate(${offX},${offY}) ${m.g.dataset.rotTransform || ''}`.trim());
    if(m.aura) m.aura.setAttribute('transform', `translate(${offX},${offY})`);
    (m.fan || []).forEach(f=> f.setAttribute('transform',
      `translate(${offX},${offY}) ${f.dataset.rotTransform || ''}`.trim()));
  });
  /* Entries move on every pointer event; connectors, the expensive part, are
     redrawn at most once a frame. */
  queueDragRedraw(st);
});
/* …and no more often than the chart can afford: a slow redraw is followed by a
   pause, so carried entries keep moving. */
let dragRedrawFrame = 0, dragRedrawTimer = 0;
const DRAG_REDRAW_BUDGET = 24;

window.addEventListener('mouseup', ()=>{
  const st = nodeDragState;
  nodeDragState = null;
  if(!st) return;
  // The layers a whole carry moved go back first; see carryPlate.
  dropCarryPlate();
  dropGlowPictures();
  qEdges('.bead-carried').forEach(c=> c.classList.remove('bead-carried'));
  // A frame still owing from the drag would draw over what settling the
  // drag is about to draw, from a state that no longer exists.
  /* The owed drawing tells callouts where their anchors ended, so a drop that
     moved anything draws the connectors before the rebuild. */
  const owed = !!(dragRedrawFrame || dragRedrawTimer);
  if(owed){
    cancelAnimationFrame(dragRedrawFrame); dragRedrawFrame = 0;
    clearTimeout(dragRedrawTimer); dragRedrawTimer = 0;
  }
  st.g.classList.remove('dragging');
  clearGuides();
  // The rays a swung callout was snapping to go with the gesture.
  document.body.classList.remove('leader-snapping');
  while(leaderPickLayer.firstChild) leaderPickLayer.removeChild(leaderPickLayer.firstChild);
  if(!st.moved) return;
  // Swallow the click after this mouseup; cleared on the next tick, since a
  // drag does not always produce one.
  suppressNodeClick = true;
  setTimeout(()=>{ suppressNodeClick = false; }, 0);
  if(st.node.x===st.originX && st.node.y===st.originY){
    // Snapped back to where it started — and the bends with it, and any
    // bar the carry fixed, since nothing has been done.
    if(owed) redrawEdges();
    carryBends(st, 0, 0);
    if(st.heldAt0 !== null && st.heldAt0 !== undefined && st.node.bar) st.node.bar.at = st.heldAt0;
    unfixAmalgamBars(st.barsFixed);
    return;
  }
  if(st.alongBar && st.node.bar && Number.isFinite(st.node.bar.at)) writeBarSpec(st.node.id, st.node.bar);
  /* Bends no longer needed go with the drop (pruneHandBends), in the same undo
     step. */
  const ids = new Set(st.members.map(m=> m.id));
  // A line carried whole keeps the shape it was carried in; see pinCarriedShapes.
  pinCarriedShapes(st);
  redrawEdges();
  const touched = structEdges.filter(e=> ids.has(e.from) || ids.has(e.to))
                             .map(e=> ({from: e.from, to: e.to}));
  dropIgnoredBends(new Set(touched.map(e=> calloutEdgeKey(e.from, e.to))));
  /* Not a line with both ends carried: its corners moved with it. */
  pruneHandBends(touched.filter(e=> !(ids.has(e.from) && ids.has(e.to))));
  // One step of undo for the whole gesture.
  // An array's place is its members'; it has none of its own to write.
  saveNodePositions(st.members.filter(m=> !isArrayNode(m.node))
                      .map(m=>({id:m.id, x:m.node.x, y:m.node.y})), st.before);
});


/* Drawing a connector by dragging between side handles; both sides are saved
   with the edge. */
let connectorDragState = null;
const rubberBand = el('path', {class:'connector-rubber', style:'display:none;'}, viewport);
/* A cross at the pointer over an entry the connector may not end on, sized
   against the zoom. */
const connectorRefusedMark = (()=>{
  const g = el('g', {class:'connector-refused', style:'display:none;'}, viewport);
  el('circle', {cx:0, cy:0, r:7}, g);
  el('path', {d:'M-3.2,-3.2L3.2,3.2M3.2,-3.2L-3.2,3.2'}, g);
  return g;
})();

// Pointer position in world (pre-transform) coordinates.
function clientToWorld(clientX, clientY){
  const rect = svg.getBoundingClientRect();
  return { x: (clientX - rect.left - vx)/vs, y: (clientY - rect.top - vy)/vs };
}
// Which side of a box a point is closest to — how a drop decides where the
// arrow lands when it wasn't released exactly on one of the handles.
function nearestSide(n, wx, wy){
  const d = {
    left:   Math.abs(wx - n.x),
    right:  Math.abs(wx - (n.x + n.w)),
    top:    Math.abs(wy - n.y),
    bottom: Math.abs(wy - (n.y + n.h))
  };
  return SIDES.reduce((best,s)=> d[s] < d[best] ? s : best, 'top');
}

/* Resizing a box: the live record updates as you go and opts.size is written
   once on release. */
let nodeResizeState = null;
window.addEventListener('mousemove', e=>{
  if(!nodeResizeState) return;
  const st = nodeResizeState;
  if(!st.moved && Math.hypot(e.clientX - st.startClientX, e.clientY - st.startClientY) < DRAG_THRESHOLD) return;
  const hand = clientToWorld(e.clientX, e.clientY);
  const dx = hand.x - st.grab.x, dy = hand.y - st.grab.y;
  if(!st.moved && st.picture){
    st.node.cardImgW = st.picture.w;
    st.node.cardImgH = st.picture.h;
  }
  st.moved = true;
  const c = st.corner;
  /* The floor is one grid step, an empty entry's size, so a corner drag never
     jumps the box bigger. */
  let w = Math.max(GRID, snapToGrid(st.originW + dx*c.sx));
  let h = Math.max(GRID, snapToGrid(st.originH + dy*c.sy));
  /* A portrait is a circle: the larger of the two movements is the size. */
  if((st.node.shape || '') === 'ellipse'){
    const side = Math.max(BIO_MIN_SIZE,
      snapToGrid(st.originW + Math.max(dx*c.sx, dy*c.sy)));
    w = h = side;
  }
  /* A switch is square, whichever way its corner is pulled: the same rule, its own floor. */
  else if(st.node.lever){
    w = h = Math.max(GRID, snapToGrid(st.originW + Math.max(dx*c.sx, dy*c.sy)));
  }
  /* Never smaller than the entry closes to by itself (see n.minSize):
     the words stay a pixel inside the border however far in the corner
     is pulled. */
  const floor = st.node.minSize;
  if(floor){ w = Math.max(w, floor.w); h = Math.max(h, floor.h); }
  if(st.node.lever) w = h = Math.max(w, h);
  const place = (w, h)=>{
    st.node.size = {w, h};
    /* Pulling a top or left corner moves the origin, so the entry is marked as
       placed by hand. */
    if(c.sx < 0 || c.sy < 0){
      const nx = c.sx < 0 ? st.originX + (st.originW - w) : st.originX;
      const ny = c.sy < 0 ? st.originY + (st.originH - h) : st.originY;
      // Both: `pos` for the next rebuild, `x`/`y` for this redraw.
      st.node.pos = {x: nx, y: ny};
      st.node.x = nx; st.node.y = ny;
    }
    renderNodes();
  };
  place(w, h);
  /* A callout wraps to the width it is given, so a narrower one needs a
     taller floor — known only once it has been laid out at that width. */
  const again = st.node.minSize;
  if(again && (again.w > w + 0.01 || again.h > h + 0.01)){
    place(Math.max(w, again.w), Math.max(h, again.h));
  }
  redrawEdges();
  applyVisibility();
  if(selectedId && nodes.has(selectedId)) paintSelectionHighlight(selectedId);
  paintMultiSelection();
  followStyleBar();
  /* A portrait's card is redrawn as its circle grows. */
  drawBioCard();
});
window.addEventListener('mouseup', ()=>{
  const st = nodeResizeState;
  nodeResizeState = null;
  if(!st || !st.moved) return;
  const size = st.node.size;
  applyEdit(()=>{
    const found = workingEntry(st.node.id);
    if(!found) return;
    const opts = entryOpts(found.entry);
    opts.size = [size.w, size.h];
    if(st.picture){ opts.cardImgW = st.picture.w; opts.cardImgH = st.picture.h; }
    const moved = st.corner.sx < 0 || st.corner.sy < 0;
    if(moved){
      // A fixed size takes no growth offset, so the drawn top-left IS the
      // position to write down.
      opts.pos = [st.node.x, st.node.y];
    } else if((st.growShift || st.growShiftX) && Array.isArray(opts.pos)){
      opts.pos = [opts.pos[0] - st.growShiftX, opts.pos[1] - st.growShift];
    }
    putEntry(found.index, found.entry, opts);
  });
});

/* Turning a caption by its handle. */
let nodeRotateState = null;
function applyNodeRotation(n, g, deg){
  const a = ((Math.round(deg) % 360) + 360) % 360;
  n.rot = a || undefined;
  if(!g) return a;
  const t = a ? `rotate(${a},${(n.x + n.w/2).toFixed(2)},${(n.y + n.h/2).toFixed(2)})` : '';
  if(t){ g.dataset.rotTransform = t; g.setAttribute('transform', t); }
  else { delete g.dataset.rotTransform; g.removeAttribute('transform'); }
  return a;
}
window.addEventListener('mousemove', e=>{
  const st = nodeRotateState;
  if(!st) return;
  if(!st.moved){
    if(Math.hypot(e.clientX - st.startClientX, e.clientY - st.startClientY) < DRAG_THRESHOLD) return;
    st.moved = true;
  }
  const p = clientToWorld(e.clientX, e.clientY);
  const now = Math.atan2(p.y - st.cy, p.x - st.cx) * 180/Math.PI;
  let deg = st.start + (now - st.grab);
  if(e.shiftKey) deg = Math.round(deg / ROT_SNAP) * ROT_SNAP;
  st.at = applyNodeRotation(st.node, st.g, deg);
  followStyleBar();
});
window.addEventListener('mouseup', ()=>{
  const st = nodeRotateState;
  nodeRotateState = null;
  if(!st) return;
  document.body.classList.remove('rotating');
  if(!st.moved) return;
  // The click that ends the drag must not also select or open anything.
  suppressNodeClick = true;
  setTimeout(()=>{ suppressNodeClick = false; }, 0);
  applyEdit(()=>{
    const found = workingEntry(st.node.id);
    if(!found) return;
    const opts = entryOpts(found.entry);
    if(st.at) opts.rot = st.at; else delete opts.rot;
    putEntry(found.index, found.entry, opts);
  });
});



window.addEventListener('mousemove', e=>{
  if(!connectorDragState) return;
  const st = connectorDragState;
  const w = clientToWorld(e.clientX, e.clientY);
  rubberBand.setAttribute('d', `M${st.start.x},${st.start.y} L${w.x},${w.y}`);
  const hit = connectorDropTarget(e.clientX, e.clientY);
  qNodes('.node.connect-target').forEach(g=>g.classList.remove('connect-target'));
  qNodes('.node-handle.drop-target').forEach(h=>h.classList.remove('drop-target'));
  /* Back on the entry it came from it is refused too, once it has been away. */
  if(!hit || hit.node.id !== st.from.id) st.away = true;
  const refused = !hit ? null
    : hit.node.id === st.from.id ? (st.away ? 'itself' : null)
    : connectRefusal(st.from.id, hit.node.id);
  if(hit && !refused && hit.node.id !== st.from.id){
    hit.g.classList.add('connect-target');
    if(hit.handle) hit.handle.classList.add('drop-target');
  }
  connectorRefusedMark.style.display = refused ? '' : 'none';
  if(refused) connectorRefusedMark.setAttribute('transform',
    `translate(${w.x.toFixed(2)},${w.y.toFixed(2)}) scale(${(1 / vs).toFixed(4)})`);
});

window.addEventListener('mouseup', e=>{
  const st = connectorDragState;
  if(!st) return;
  connectorDragState = null;
  svg.classList.remove('connector-dragging');
  rubberBand.style.display = 'none';
  rubberBand.removeAttribute('d');
  connectorRefusedMark.style.display = 'none';
  qNodes('.node.connect-target').forEach(g=>g.classList.remove('connect-target'));
  qNodes('.node-handle.drop-target').forEach(h=>h.classList.remove('drop-target'));
  const hit = connectorDropTarget(e.clientX, e.clientY);
  if(!hit) return;                                   // released on empty canvas
  if(hit.node.id === st.from.id) return;             // released back on itself
  const refused = connectRefusal(st.from.id, hit.node.id);
  if(refused){ flashStatus(refused); return; }
  const caught = hit.handle && /-(\d+)$/.exec(hit.handle.dataset.port || '');
  connectNodes(st.from.id, hit.node.id, {
    fromSide: st.fromSide, toSide: hit.side,
    fromRing: st.fromRing, toRing: hit.ring,
    fromPort: st.fromPort,
    toPort: caught ? +caught[1] : ownPortOnSide(hit.node, hit.side, clientToWorld(e.clientX, e.clientY), hit.ring),
    color: st.color
  });
});


/* Arrow keys: with entries picked, move one grid step (Shift: five); Alt+arrow
   walks along the open entry's lines — up to its source, down to what came of
   it, sideways to siblings. */
const NUDGE_STEPS = 1, NUDGE_STEPS_SHIFT = 5;
function walkLineage(way){
  if(!selectedId) return false;
  const m = lineageStep(selectedId, way);
  if(!m) return false;
  selectNode(m.id); flyToNode(m.id);
  return true;
}
const ARROW_WAYS = {ArrowUp: ['up', 0, -1], ArrowDown: ['down', 0, 1], ArrowLeft: ['left', -1, 0], ArrowRight: ['right', 1, 0]};
document.addEventListener('keydown', e=>{
  const way = ARROW_WAYS[e.key];
  if(!way || e.ctrlKey || e.metaKey || !selectedId || typingInField()) return;
  if(askOverlay.classList.contains('open')) return;
  const steps = e.shiftKey ? NUDGE_STEPS_SHIFT : NUDGE_STEPS;
  const done = e.altKey ? walkLineage(way[0]) : nudgePicked(way[1] * steps, way[2] * steps);
  if(done) e.preventDefault();
});
/* The line a split stands on, as routed when it is taken: the stretch in and
   the stretch out that carries straight on. */
function splitTrackOf(n){
  // The routes, not the strokes: a wavy line's stroke swings off its route.
  const routeOf = (f, t)=>{ const r = drawnRoutes.get(calloutEdgeKey(f, t)); return r && r.pts; };
  const into = (n.parents || [])[0];
  const a = into && routeOf(into, n.id);
  if(!a || a.length < 2) return null;
  const p = a[a.length - 2], q = a[a.length - 1];
  const ux = q.x - p.x, uy = q.y - p.y, ul = Math.hypot(ux, uy) || 1;
  let best = null, bestDot = -Infinity;
  nodes.forEach(c=>{
    if(!(c.parents || []).includes(n.id)) return;
    const b = routeOf(n.id, c.id);
    if(!b || b.length < 2) return;
    const k = b.findIndex(r=> Math.hypot(r.x - b[0].x, r.y - b[0].y) > 1);
    if(k < 0) return;
    const vx = b[k].x - b[0].x, vy = b[k].y - b[0].y;
    const dot = (ux * vx + uy * vy) / (ul * (Math.hypot(vx, vy) || 1));
    if(dot > bestDot){ bestDot = dot; best = b; }
  });
  const line = best ? a.concat(best) : a.slice();
  let total = 0;
  for(let i = 1; i < line.length; i++) total += Math.hypot(line[i].x - line[i-1].x, line[i].y - line[i-1].y);
  const keep = SPLIT_SIZE + ARROW_LEN;
  return total > 2 * keep ? {line, lo: keep, hi: total - keep} : null;
}
/* The next entry along the open one's lines, one way: through splits, never
   into a frame. */
function lineageStep(id, way){
  const n = nodes.get(id);
  if(!n) return null;
  const stopsAt = m=> m && !isArrayNode(m) && !isSplitNode(m);
  const parentsOf = m=> (m.parents || []).map(p=> nodes.get(p)).filter(Boolean);
  const childrenOf = m=> [...nodes.values()].filter(c=> (c.parents || []).includes(m.id));
  const midX = m=> m.x + m.w/2, midY = m=> m.y + m.h/2;
  // Through splits: what is on the far side of one, the way the walk goes.
  const beyond = (list, next)=>{
    const out = [], seen = new Set();
    const go = m=>{ if(!m || seen.has(m.id)) return; seen.add(m.id); if(stopsAt(m)) out.push(m); else if(isSplitNode(m)) next(m).forEach(go); };
    list.forEach(go);
    return out;
  };
  const nearestTo = list=> list.sort((a, b)=> Math.hypot(midX(a) - midX(n), midY(a) - midY(n)) - Math.hypot(midX(b) - midX(n), midY(b) - midY(n)))[0] || null;
  if(way === 'up') return nearestTo(beyond(parentsOf(n), parentsOf));
  if(way === 'down') return nearestTo(beyond(childrenOf(n), childrenOf));
  // Beside: what came of the same entries as this one, nearest on that side.
  const fellows = beyond(beyond(parentsOf(n), parentsOf).flatMap(childrenOf), childrenOf).filter(m=> m.id !== n.id);
  const sign = way === 'left' ? -1 : 1;
  const onSide = fellows.filter(m=> (midX(m) - midX(n)) * sign > 0.5);
  return onSide.sort((a, b)=> Math.abs(midX(a) - midX(n)) - Math.abs(midX(b) - midX(n)))[0] || null;
}
