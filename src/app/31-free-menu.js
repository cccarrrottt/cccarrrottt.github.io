/* The free-element menu: a picture or text block has no lineage, so a small
   card opens beside it instead of the entry panel. */
const freeMenuImagePart = document.getElementById('freeMenuImagePart');
const freeMenuTextPart = document.getElementById('freeMenuTextPart');
const freeMenuImageUrl = document.getElementById('freeMenuImageUrl');
const freeMenuFont = document.getElementById('freeMenuFont');
const freeMenuFontSize = document.getElementById('freeMenuFontSize');

function positionFreeMenu(evt, n){
  const host = document.querySelector('.app > .main').getBoundingClientRect();
  const rect = freeMenu.getBoundingClientRect();
  const margin = 10;
  let x = 16, y = 16;
  if(evt && typeof evt.clientX === 'number'){
    x = evt.clientX - host.left + 14;
    y = evt.clientY - host.top + 14;
  } else if(n){
    // Opened without a pointer (a double-click, say): anchor to the
    // element's own top-right corner in screen space.
    const svgRect = svg.getBoundingClientRect();
    x = svgRect.left - host.left + vx + (n.x + n.w) * vs + 14;
    y = svgRect.top  - host.top  + vy + n.y * vs;
  }
  x = Math.max(margin, Math.min(x, host.width - rect.width - margin));
  y = Math.max(margin, Math.min(y, host.height - rect.height - margin));
  freeMenu.style.left = x + 'px';
  freeMenu.style.top = y + 'px';
  keepClearOfEntryPanel(freeMenu);
}

function closeFreeMenu(){
  if(!freeMenuId) return;
  flushFreeMenuCommit();
  endLabelPreview(false);
  freeMenuId = null;
  freeMenuUndoPushed = false;
  freeMenu.classList.remove('open');
}

function openFreeMenu(id, evt){
  const n = nodes.get(id);
  if(!n || document.body.classList.contains('read-only')) return;
  if(freeMenuId && freeMenuId !== id) closeFreeMenu();
  freeMenuId = id;
  const isImage = (n.shape||'') === 'image';
  document.getElementById('freeMenuTitle').textContent = isImage ? 'Image' : 'Text';
  freeMenuImagePart.style.display = isImage ? '' : 'none';
  freeMenuTextPart.style.display  = isImage ? 'none' : '';
  /* A picture is deleted like an entry (Delete or the menu), not from this
     card. */
  document.getElementById('freeMenuActions').hidden = isImage;
  if(isImage){
    freeMenuImageUrl.value = n.image || '';
  } else {
    populateFontOptions(freeMenuFont);
    freeMenuFont.value = n.font || FONT_OPTIONS[0].key;
    freeMenuFontSize.value = n.fontSize || '';
  }
  freeMenuUndoPushed = false;
  freeMenu.classList.add('open');
  positionFreeMenu(evt, n);
}

document.getElementById('freeMenuClose').onclick = (ev)=>{ ev.stopPropagation(); closeFreeMenu(); };
freeMenu.addEventListener('click', ev=> ev.stopPropagation());
wireImagePicker('freeMenuImagePick', 'freeMenuImageClear', 'freeMenuImageUrl');

/* The free-element menu commits as you use it too — one undo step for the
   whole time the menu is open, the same as the entry editor. */
let freeMenuUndoPushed = false;
let freeMenuTimer = 0;
function queueFreeMenuCommit(delay){
  if(freeMenuTimer) clearTimeout(freeMenuTimer);
  freeMenuTimer = setTimeout(()=>{ freeMenuTimer = 0; commitFreeMenu(); }, delay === undefined ? 480 : delay);
}
function flushFreeMenuCommit(){
  if(!freeMenuTimer) return;
  clearTimeout(freeMenuTimer); freeMenuTimer = 0;
  commitFreeMenu();
}
function commitFreeMenu(){
  const id = freeMenuId;
  if(!id || readOnlyView) return;
  const n = nodes.get(id);
  if(!n) return;
  const isImage = (n.shape||'') === 'image';
  const url = freeMenuImageUrl.value.trim();
  const font = freeMenuFont.value === FONT_OPTIONS[0].key ? null : freeMenuFont.value;
  const sizeRaw = freeMenuFontSize.value.trim();
  const fontSize = sizeRaw ? Number(sizeRaw) : null;
  endLabelPreview(true);
  if(!freeMenuUndoPushed){
    pushUndo();
    freeMenuUndoPushed = true;
  }
  commitEntry(()=>{
    const found = workingEntry(id);
    if(!found) return;
    const opts = entryOpts(found.entry);
    if(isImage){
      if(url) opts.image = url; else delete opts.image;
      /* Its stacking is set from the hover bar, not here. */
    } else {
      /* The words are typed on the caption; here only its face and size. */
      if(font) opts.font = font; else delete opts.font;
      if(fontSize && Number.isFinite(fontSize)) opts.fontSize = fontSize; else delete opts.fontSize;
      /* The angle is set by the caption's corner handle, not here. */
    }
    putEntry(found.index, found.entry, opts);
  });
}

document.getElementById('freeMenuDelete').onclick = (ev)=>{
  ev.stopPropagation();
  const id = freeMenuId;
  if(!id) return;
  endLabelPreview(true);
  freeMenuTimer && clearTimeout(freeMenuTimer);
  freeMenuTimer = 0;
  closeFreeMenu();
  deleteNode(id);
};

['freeMenuImageUrl','freeMenuFontSize'].forEach(id=>{
  const f = document.getElementById(id);
  if(!f) return;
  f.addEventListener('input', ()=> queueFreeMenuCommit());
  f.addEventListener('blur', ()=> flushFreeMenuCommit());
});
document.getElementById('freeMenuFont').addEventListener('change', ()=> queueFreeMenuCommit(0));

/* Eighths of a turn with Shift on the rotate handle, as a callout's leader
   snaps. */
// ROT_SNAP (45°) is declared in 26-bio-crop.js: the gestures read it.

let currentEdgeNaturalColor = '#20242b'; // this edge's color with no override — what "Default" resets to

/* Connectors picked together like entries: Shift/Ctrl-click adds or removes;
   the panel stays on the last clicked. */
function edgeSelectionToggle(from, to){
  const t = currentEdgeStyleTarget;
  if(t && edgePopover.classList.contains('open') && !edgeSelection.size){
    edgeSelection.set(calloutEdgeKey(t.from, t.to), {from: t.from, to: t.to});
  }
  const k = calloutEdgeKey(from, to);
  if(edgeSelection.has(k)) edgeSelection.delete(k);
  else edgeSelection.set(k, {from, to});
}
/* What a change made on this connector applies to: every picked one when
   it is one of them, itself alone otherwise. */
function edgeGroupFor(from, to){
  if(edgeSelection.size > 1 && edgeSelection.has(calloutEdgeKey(from, to))) return [...edgeSelection.values()];
  return [{from, to}];
}
function openEdgeStylePopover(from, to, evt){
  /* A reader gets no settings panel for a line. */
  if(readOnlyView) return;
  // Another connector starts a fresh undo session.
  if(currentEdgeStyleTarget && (currentEdgeStyleTarget.from!==from || currentEdgeStyleTarget.to!==to)){
    edgeEditUndoPushed = false;
  }
  currentEdgeStyleTarget = {from, to};
  let style = edgeStyleFor(from, to);
  const structEdge = structEdges.find(e=>e.from===from && e.to===to);
  currentEdgeNaturalColor = (structEdge && structEdge.color) || '#20242b';
  const a = nodes.get(from), b = nodes.get(to);
  /* The merged arrow has no source entry; what it comes from is the
     merge, and that is what the panel calls it. */
  edgeStyleLabelEl.textContent = (a ? stripMarkup(a.label) : from === '' ? 'Merge' : from) + ' → ' + (b ? stripMarkup(b.label) : to);
  edgeStyleLabelEl.title = edgeStyleLabelEl.textContent;
  styleRoutingSel.value = style.routing;
  /* A lineage into a merge: the bar decides its route; its paint and ends are
     its own. */
  const mergedEdge = isMergePart(from, to);
  const mergedOut = isMergedArrow(from, to);
  const gradBtn = styleGradientBtn;
  if(gradBtn){
    gradBtn.disabled = false;
    gradBtn.title = 'Gradient along the connector';
  }
  /* …nor bent by hand, so ⟳ is greyed. */
  {
    const clearBtn = document.getElementById('styleBendsClear');
    if(clearBtn){
      clearBtn.disabled = mergedEdge;
      clearBtn.classList.toggle('disabled', mergedEdge);
      clearBtn.title = mergedEdge
        ? 'Set by the amalgam: the merge decides where this runs'
        : 'Route it again — take every bend set by hand out';
    }
  }
  /* The merged arrow is painted like any connector; by default it carries every
     lineage's colour. */
  if(mergedOut){
    const cs = amalgamInheritedColors(b);
    if(cs && cs.length) currentEdgeNaturalColor = cs[0];
  }
  stylePaintMode.value = style.gradient ? 'gradient' : (style.color ? 'solid' : 'default');
  styleColorInput.value = (style.gradient ? style.gradient[0] : style.color) || currentEdgeNaturalColor;
  styleColor2Input.value = style.gradient ? style.gradient[1] : '';
  syncColorRow();
  clearStyleStatus();
  edgePopover.classList.add('open');
  positionEdgePopover(evt);
  /* The line's marks go up with the panel. */
  drawBendHandles();
}
// The paint the popover's controls currently describe: nothing (inherit),
// one colour, or a gradient between two.
function currentPaint(){
  const mode = stylePaintMode.value;
  if(mode === 'default') return {};
  const c1 = readHex(styleColorInput);
  if(!c1) return {};
  if(mode === 'gradient'){
    const c2 = readHex(styleColor2Input);
    if(c2) return {gradient: [c1, c2]};
  }
  /* `colorFixed` marks a colour someone chose, which beats the border the
     connector was drawn from. */
  return {color: c1, colorFixed: true};
}
/* One undo step per popover session, same idea as the entry editor: a run
   of tweaks to one connector collapses into a single Ctrl+Z. */
let edgeEditUndoPushed = false;
/* The note the popover describes: typed, or a pinned note's placeholder. */
function noteFromForm(){
  /* The words are written on the drawing; this panel carries them through. */
  if(!currentEdgeStyleTarget) return undefined;
  const kept = edgeStyleFor(currentEdgeStyleTarget.from, currentEdgeStyleTarget.to);
  return (kept && kept.note) || undefined;
}
function applyLiveEdgeStyle(){
  if(!currentEdgeStyleTarget || readOnlyView) return;
  if(!edgeEditUndoPushed){
    pushUndo();
    edgeEditUndoPushed = true;
  }
  const paint = currentPaint();
  const group = edgeGroupFor(currentEdgeStyleTarget.from, currentEdgeStyleTarget.to);
  let anyCallout = false;
  group.forEach(target=>{
  // Sides and rings are set by dragging between border bands, not here —
  // carried through untouched so styling an edge never moves its ends.
  const kept = edgeStyleFor(target.from, target.to);
  setEdgeStyleOverride(target.from, target.to, {
    routing: styleRoutingSel.value,
    /* Line, corners and ends come from the connector's hover bar; the note's
       side and backing from its own bar — carried through here. */
    dash: kept.dash, sinusoid: kept.sinusoid || undefined,
    arrow: kept.arrow, arrowIn: kept.arrowIn || undefined,
    teeOut: kept.teeOut || undefined, teeIn: kept.teeIn || undefined,
    openOut: kept.openOut || undefined, openIn: kept.openIn || undefined,
    barEnd: kept.barEnd || undefined,
    square: kept.square ? undefined : false,
    note: noteFromForm(),
    notePos: noteFromForm() ? (kept.notePos || 'above') : undefined,
    /* Where the note rides is set by dragging its plate; carried through. */
    noteAt: (typeof kept.noteAt === 'number' && kept.noteAt !== 0.5) ? kept.noteAt : undefined,
    noteSnap: kept.noteSnap || undefined,
    noteBg: kept.noteBg || undefined,
    // Set on the note itself, from its hover bar — carried through here.
    noteFrame: kept.noteFrame === false ? false : undefined,
    noteSquare: kept.noteSquare === false ? false : undefined,
    noteAlong: kept.noteAlong || undefined,
    noteAlongFrame: kept.noteAlongFrame || undefined,
    color: paint.color,
    /* …and that it was chosen. */
    colorFixed: paint.colorFixed || undefined,
    gradient: paint.gradient,
    fromSide: kept.fromSide || undefined,
    toSide: kept.toSide || undefined,
    fromRing: kept.fromRing || undefined,
    toRing: kept.toRing || undefined,
    // Placed on the drawing, not in this form — carried through untouched
    // so restyling a connector never straightens a route somebody bent.
    bends: (kept.bends && kept.bends.length) ? kept.bends : undefined,
    bendSides: (kept.bends && kept.bends.length && kept.bendSides) ? kept.bendSides : undefined
  });
  if(connectorHasCallout(target.from, target.to)) anyCallout = true;
  });
  /* A callout on this connector is an entry, so recolouring the connector
     redraws its callouts too. */
  if(anyCallout){
    renderNodes();
    if(selectedId && nodes.has(selectedId)) paintSelectionHighlight(selectedId);
    paintMultiSelection();
  }
  redrawEdges();
  applyVisibility();
  refreshSaveUI();
}
/* A note is written by double-clicking the connector, at the spot
   double-clicked. */
function startEdgeNote(from, to, ev){
  if(readOnlyView) return;
  const kept = edgeStyleFor(from, to);
  if(kept.note){
    openEdgeNoteEditor(from, to);
    return;
  }
  let at = 0.5;
  const rec = drawnRoutes.get(calloutEdgeKey(from, to));
  // On the line as drawn, which is where the note will stand.
  const line = rec && (rec.line || rec.pts);
  if(ev && line && line.length > 1){
    const p = clientToWorld(ev.clientX, ev.clientY);
    at = Math.max(0, Math.min(1, fractionNearest(line, p.x, p.y)));
  }
  applyEdit(()=>{
    const i = EDGE_STYLES.findIndex(s=> s.from === from && s.to === to);
    const raw = i >= 0 ? EDGE_STYLES[i] : {from, to};
    const next = Object.assign({}, raw, {note: '', notePos: raw.notePos || 'above', noteAt: at});
    if(i >= 0) EDGE_STYLES[i] = next; else EDGE_STYLES.push(next);
  });
  /* An empty note draws no plate, so it is marked as started and redrawn first. */
  noteStarting = {from, to};
  redrawEdges();
  openEdgeNoteEditor(from, to);
}
// Whether any callout card hangs off this connector — see applyLiveEdgeStyle.
function connectorHasCallout(from, to){
  let found = false;
  nodes.forEach(n=>{
    if(found || !isCalloutNode(n) || !n.leader) return;
    if(n.leader.from === from && n.leader.to === to) found = true;
  });
  return found;
}
/* Each colour a square (see squareForHexInput). Empty, the first shows the
   colour the line would take anyway, and the second the first. */
squareForHexInput(styleColorInput, {title: 'the line’s colour',
  fallback: ()=> currentEdgeNaturalColor || null});
squareForHexInput(styleColor2Input, {title: 'where the gradient ends',
  fallback: ()=> readHex(styleColorInput) || currentEdgeNaturalColor || null});
[styleColorInput, styleColor2Input].forEach(input=>{
  input.addEventListener('input', ()=>{ syncColorRow(); applyLiveEdgeStyle(); });
  input.addEventListener('click', ev=> ev.stopPropagation());
});
{
  const clear = document.getElementById('styleBendsClear');
  if(clear) clear.addEventListener('click', ev=>{
    ev.stopPropagation();
    if(!currentEdgeStyleTarget || readOnlyView) return;
    const {from, to} = currentEdgeStyleTarget;
    if(!bendListOf(from, to).length) return;
    applyEdit(()=>{ setBendList(from, to, []); });
  });
}
/* ---- picking where a leader note is pinned
   Beads along the connector, chosen by eye, rather than a fraction typed. */
/* The beads in the picking layer; `current` rings the one the placed thing sits
   on. */
const SNAP_BEAD_R = {step: 2.2, leg: 3.2, mid: 4.2};
function paintConnectorSnaps(pts, current){
  connectorSnaps(pts).forEach(sn=>{
    const q = pointAtFraction(pts, sn.f);
    el('circle', {class:`leader-snap leader-snap-${sn.kind}`,
                  cx:q.x.toFixed(2), cy:q.y.toFixed(2), r:SNAP_BEAD_R[sn.kind]}, leaderPickLayer);
    if(typeof current === 'number' && Math.abs(current - sn.f) < 1e-4){
      el('circle', {class:'leader-snap-current', cx:q.x.toFixed(2), cy:q.y.toFixed(2),
                    r:SNAP_BEAD_R[sn.kind] + 3}, leaderPickLayer);
    }
  });
}
let leaderPick = null;   // {from, to, pts} while picking
