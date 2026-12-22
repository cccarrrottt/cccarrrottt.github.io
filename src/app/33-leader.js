/* Aiming the leader: the first click picks the point on the line, the second
   puts the card down where the reader wants it. */
/* How far a callout stands off its anchor before the pointer says otherwise. */
const CALLOUT_GAP = 34;
// LEADER_AIM_STEP and LEADER_AIM_MIN are declared in 26-bio-crop.js:
// the gestures' part aims the leader with them.
function leaderAimAt(ev, anchor){
  const p = clientToWorld(ev.clientX, ev.clientY);
  let dx = p.x - anchor.x, dy = p.y - anchor.y;
  let dir = Math.atan2(dy, dx) * 180 / Math.PI;
  let len = Math.hypot(dx, dy);
  if(ev.shiftKey) dir = Math.round(dir / LEADER_AIM_STEP) * LEADER_AIM_STEP;
  // Ctrl is "off the grid" here exactly as it is when dragging an entry.
  if(!(ev.ctrlKey || ev.metaKey)) len = snapToGrid(len);
  return {dir, len: Math.max(LEADER_AIM_MIN, len)};
}
function paintLeaderAim(anchor, aim, snapping){
  while(leaderPickLayer.firstChild) leaderPickLayer.removeChild(leaderPickLayer.firstChild);
  const a = aim.dir * Math.PI / 180;
  const tip = {x: anchor.x + Math.cos(a)*aim.len, y: anchor.y + Math.sin(a)*aim.len};
  /* Shift's eight directions are drawn as dashed guides out of the anchor. */
  if(snapping){
    const reach = Math.max(aim.len, CALLOUT_GAP*2) + GUIDE_OVERHANG*2;
    for(let k = 0; k < 8; k++){
      const ang = k * LEADER_AIM_STEP * Math.PI / 180;
      el('line', {class:'align-guide', x1:anchor.x.toFixed(2), y1:anchor.y.toFixed(2),
                  x2:(anchor.x + Math.cos(ang)*reach).toFixed(2),
                  y2:(anchor.y + Math.sin(ang)*reach).toFixed(2)}, leaderPickLayer);
    }
  }
  el('circle', {class:'leader-ghost', cx:anchor.x.toFixed(2), cy:anchor.y.toFixed(2), r:5},
     leaderPickLayer);
  el('line', {class:'leader-aim', x1:anchor.x.toFixed(2), y1:anchor.y.toFixed(2),
              x2:tip.x.toFixed(2), y2:tip.y.toFixed(2)}, leaderPickLayer);
  el('circle', {class:'leader-aim-tip', cx:tip.x.toFixed(2), cy:tip.y.toFixed(2), r:3.4},
     leaderPickLayer);
}
svg.addEventListener('mousemove', ev=>{
  if(!leaderPick) return;
  if(leaderPick.phase === 'aim'){
    leaderPick.aim = leaderAimAt(ev, leaderPick.anchor);
    document.body.classList.toggle('leader-snapping', ev.shiftKey);
    paintLeaderAim(leaderPick.anchor, leaderPick.aim, ev.shiftKey);
    return;
  }
  document.body.classList.toggle('leader-snapping', ev.shiftKey);
  paintLeaderGhost(leaderFractionAt(ev));
});
/* The click after a swallowed press is swallowed too. */
/* Set on the press, and expires, since the click may never come. */
const SWALLOW_WINDOW = 700;   // ms a press may claim the click that follows
let swallowUntil = 0;
/* leaderJustPlaced (declared in 26-bio-crop.js) is true between placing a
   leader and the placing click finishing; the outside-click closer ignores it. */
svg.addEventListener('click', ev=>{
  if(performance.now() > swallowUntil) return;
  swallowUntil = 0;
  ev.preventDefault(); ev.stopPropagation();
}, true);
svg.addEventListener('mousedown', ev=>{
  if(!leaderPick) return;
  // Swallowed so the click does not also pan the chart or clear the
  // selection out from under the popover that started this.
  ev.preventDefault(); ev.stopPropagation();
  swallowUntil = performance.now() + SWALLOW_WINDOW;
  if(leaderPick.phase !== 'aim'){
    /* First click: the point on the line. */
    const f = leaderFractionAt(ev);
    leaderPick.phase = 'aim';
    leaderPick.at = f;
    leaderPick.snap = leaderPick.snapName || null;
    leaderPick.anchor = pointAtFraction(leaderPick.pts, f);
    leaderPick.aim = null;
    setStyleStatus('ok', 'Now click where the note should stand — Shift snaps the angle, Ctrl comes off the grid, Escape cancels.');
    paintLeaderAim(leaderPick.anchor, {dir:-90, len:CALLOUT_GAP*2}, false);
    return;
  }
  const {from, to, at, anchor, snap} = leaderPick;
  const aim = leaderPick.aim || leaderAimAt(ev, leaderPick.anchor);
  endCalloutPick();
  leaderJustPlaced = true;
  setTimeout(()=>{ leaderJustPlaced = false; }, 0);
  clearStyleStatus();
  /* The second click makes the callout, a new entry pointing back at the chosen
     place; a connector can carry any number. */
  const a = aim.dir * Math.PI / 180;
  const cx = anchor.x + Math.cos(a) * aim.len;
  const cy = anchor.y + Math.sin(a) * aim.len;
  addCalloutAt(from, to, at, cx, cy, snap);
}, true);
/* A new callout centred on a point, created empty with its editor open. */
/* Centred by the box it is drawn as: an empty remark is a grid step square,
   centred on the reference height (growShift). */
const CALLOUT_DEFAULT_W = GRID, CALLOUT_DEFAULT_H = NODE_GROW_REF;
function addCalloutAt(from, to, at, cx, cy, snap){
  if(readOnlyView) return null;
  if(from && to && isMathEdge(from, to)){ flashStatus('A sum’s connector takes no callout'); return null; }
  const ids = new Set(workingNodes.map(it=> idOf(it)));
  const id = newEntryId(ids);
  const opts = {pos: [Math.round(cx - CALLOUT_DEFAULT_W/2),
                      Math.round(cy - CALLOUT_DEFAULT_H/2)]};
  if(from && to) opts.leader = validSnap(snap) ? {from, to, at, snap} : {from, to, at};
  applyEdit(()=> workingNodes.push(newEntry({id, label: '', shape: 'callout'}, opts)));
  /* A new callout has no words yet, and the field is where they come
     from — so it opens on the card itself, as it would on a double click. */
  if(!openNodeEditor(id)) openEntrySettings(id);
  return id;
}
/* A callout is dragged like any entry. */

/* Escape leaves at any stage; nothing is written before the second click. */
document.addEventListener('keydown', ev=>{
  if(ev.key !== 'Escape') return;
  if(!leaderPick) return;
  ev.stopPropagation();
  endCalloutPick();
  clearStyleStatus();
}, true);

/* Closing keeps the change; Ctrl+Z is the way back. */
function closeEdgePopover(){
  endCalloutPick();
  /* An unwritten placeholder note is removed on close. */
  if(currentEdgeStyleTarget && !readOnlyView){
    const {from, to} = currentEdgeStyleTarget;
    const kept = edgeStyleFor(from, to);
    if(kept.note && !kept.note.trim()){
      const bare = Object.assign({}, kept);
      delete bare.note; delete bare.notePos; delete bare.noteAt;
      delete bare.noteDir; delete bare.noteLen;
      setEdgeStyleOverride(from, to, bare);
      refreshSaveUI();
    }
  }
  edgePopover.classList.remove('open');
  currentEdgeStyleTarget = null;
  edgeSelection.clear();
  edgeEditUndoPushed = false;
  redrawEdges();
  applyVisibility();
  /* The selection wash is repainted after this redraw too. */
  if(selectedId && nodes.has(selectedId)) paintSelectionHighlight(selectedId);
  // …and come down with it, whether or not the redraw above reached them.
  drawBendHandles();
}

document.getElementById('styleClose').onclick = ()=> closeEdgePopover();
// Non-modal: a document-level listener, in the capture phase, closes the
// popover on any click outside it.
/* Pickers a toolbar opens count as inside, though they live at the end of the
   body. */
/* A click in any menu leaves the popover open; only the canvas closes it. */
const MENU_SURFACES = ['#stickerPicker', '#refPicker', '.tb-drop', '.ask-overlay', '.crop-overlay',
  '.detail', '.side-tabs', '.file-popover', '.about-overlay',
  '.topbar', '.legend-add-menu', '.tag-menu', '.mini-toolbar', '.touch-menu',
  /* The connector's bar stays up beside its panel (see the style bar's
     mousedown), and a press on it is work on the same connector. */
  '#styleBar'].join(',');
function inPopoverSatellite(target){
  return !!(target && target.closest && target.closest(MENU_SURFACES));
}
document.addEventListener('click', e=>{
  if(!edgePopover.classList.contains('open')) return;
  if(edgePopover.contains(e.target)) return;
  if(inPopoverSatellite(e.target)) return;
  /* …but not while the popover waits for a click on the chart to place a
     leader. */
  if(typeof leaderPick !== 'undefined' && leaderPick) return;
  /* …nor on the click that finishes that gesture. */
  if(typeof leaderJustPlaced !== 'undefined' && leaderJustPlaced) return;
  /* A bend handle belongs to this panel. */
  if(e.target && e.target.closest && e.target.closest('#bendLayer')) return;
  /* Nor is Shift or Ctrl on another connector: that picks it beside this
     one (see edgeSelection), and the panel stays to work on both. */
  if((e.shiftKey || e.ctrlKey || e.metaKey) && e.target && e.target.closest && e.target.closest('.edge-hit')) return;
  closeEdgePopover();
}, true);

/* The connector whose panel is open, deleted — by the Delete key or the
   long-press menu; the panel itself no longer carries a button for it. */
function deleteOpenConnector(){
  if(!currentEdgeStyleTarget) return false;
  const {from,to} = currentEdgeStyleTarget;
  // The merged arrow goes with its merge, never on its own.
  const list = edgeGroupFor(from, to).filter(t=> !isMergedArrow(t.from, t.to));
  if(!list.length) return false;
  clearStyleStatus();
  if(deleteEdges(list)) closeEdgePopover();
  return true;
}

/* The anchor means a point; the fraction is how it is stored, recomputed from
   the point each pass and written back. */
function persistLeaderAt(id, at){
  const found = workingEntry(id);
  if(!found) return;
  const o = entryOpts(found.entry);
  if(!o.leader) return;
  o.leader = Object.assign({}, o.leader, {at: +at.toFixed(4)});
  putEntry(found.index, found.entry, o);
}
