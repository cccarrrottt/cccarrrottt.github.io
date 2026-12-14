/* Cutting and pasting entries: moved from 34-add-node.js out of a
   reader's program (8.12). Lazy on the site. */
function pasteClipboardNode(){
  const clip = readClipboard();
  /* A picture element legitimately has no label, so testing for one
     refused a perfectly good clipboard: copy an image, paste, and the page
     said there was nothing to paste while holding it. */
  const hasSomething = clip && (clip.label || clip.id ||
    (Array.isArray(clip.items) && clip.items.length));
  if(!hasSomething){ setSaveState('ok', 'Nothing on the clipboard'); setTimeout(refreshSaveUI, 1400); return; }
  const items = (Array.isArray(clip.items) && clip.items.length) ? clip.items : [clip];
  const links = Array.isArray(clip.links) ? clip.links : [];
  const existingIds = new Set(workingNodes.map(it=>idOf(it)));
  /* A copy lands under the mouse when it is on the chart, else in the
     middle of what is on screen — always, wherever the
     entries it was copied from happen to be. Pasting beside the originals
     is only ever right while you are still looking at them, and the reader
     who pans across the chart and pastes is not: they are looking at where
     they want the copy. A group keeps its own arrangement: the spot places
     the group's top-left corner, and everything else keeps its offset from
     it. viewCentreSpot steps aside from anything already sitting there, so
     a run of pastes cascades rather than stacking. */
  const home = viewCentreSpot(items[0].shape || 'rect');
  const originX = Math.min(...items.map(it=> typeof it.x === 'number' ? it.x : 0));
  const originY = Math.min(...items.map(it=> typeof it.y === 'number' ? it.y : 0));
  const idMap = new Map();
  const made = [];
  applyEdit(()=>{
    items.forEach(it=>{
      const opts = Object.assign({}, it.opts || {});
      opts.pos = [ snapToGrid(home.x + ((it.x || 0) - originX)),
                   snapToGrid(home.y + ((it.y || 0) - originY)) ];
      const newId = newEntryId(existingIds);
      existingIds.add(newId);
      idMap.set(it.id || it.label, newId);
      made.push(newId);
      if(it.shape === 'array') delete opts.pos;
      workingNodes.push(newEntry({id: newId, label: it.label, note: it.note || undefined, shape: it.shape || undefined}, Object.keys(opts).length ? opts : undefined));
    });
    /* An array's members are pointed at the copies made with it; one whose
       members did not come along goes back off the chart. */
    for(let i = workingNodes.length - 1; i >= 0; i--){
      const entry = workingNodes[i];
      if(!made.includes(idOf(entry)) || shapeOf(entry) !== 'array') continue;
      const ms = arrayMembersOf(optsOf(entry)).map(id=> idMap.get(id)).filter(Boolean);
      if(ms.length) optsOf(entry).members = ms;
      else { workingNodes.splice(i, 1); made.splice(made.indexOf(idOf(entry)), 1); }
    }
    // The connections INSIDE the group come with it, pointing at the copies.
    links.forEach(([from, to])=>{
      const f = idMap.get(from), t = idMap.get(to);
      if(!f || !t) return;
      const entry = workingNodes.find(x=> x[0] === t);
      if(!entry) return;
      const parents = resolveExplicitParents(entry);
      if(parents.includes(f)) return;
      parents.push(f);
      setField(entry, 'parent', parents.length === 1 ? parents[0] : parents);
    });
    /* And a merge that names its lineages names the copies, as an array
       does its members; one left naming fewer than two is no merge. */
    workingNodes.forEach(entry=>{
      if(!made.includes(idOf(entry)) || !optsOf(entry) || !Array.isArray(optsOf(entry).merge)) return;
      const ms = optsOf(entry).merge.map(id=> idMap.get(id)).filter(Boolean);
      if(ms.length >= 2) optsOf(entry).merge = ms; else delete optsOf(entry).merge;
    });
  });
  // Each paste starts from where the group was PUT, so a run of them walks
  // across the chart instead of landing on top of itself.
  writeClipboard(Object.assign({}, clip, {
    x: home.x, y: home.y,
    items: items.map(it=> Object.assign({}, it, {
      x: home.x + ((it.x || 0) - originX),
      y: home.y + ((it.y || 0) - originY)
    }))
  }));
  if(made.length > 1) setSelection(made, made[0]);
  else if(made.length) selectNode(made[0]);
}
function cutSelectedNode(){
  /* Copy takes the whole selection, so cut has to remove the whole
     selection. It removed the primary entry only, which meant a lasso of
     twelve followed by Ctrl+X put twelve on the clipboard, took one off the
     chart, and left the reader believing eleven had been cut. */
  const ids = withArrayMembers((multiSelection.size > 1)
    ? Array.from(multiSelection).filter(id=> nodes.has(id))
    : (selectedId && nodes.has(selectedId) ? [selectedId] : []));
  if(!ids.length) return;
  if(!copySelectedNode(true)) return;
  if(ids.length > 1) deleteNodes(ids);
  else deleteNode(ids[0]);
}
/* Where something made or pasted lands, which only the one editing
   asks (moved from 34-add-node.js in the fourth review, 14.12). */
/* Where a brand-new entry should land: the middle of whatever the reader is
   currently looking at. The chart's origin is often far off screen after any
   amount of panning, so dropping a new box there means it appears to have
   gone nowhere. This reads the visible rectangle of the canvas, converts its
   centre back into chart coordinates, offsets by half the box so the box —
   not its corner — is centred, and snaps to the grid like a drag would. If
   something is already sitting there, it steps down and right until it finds
   clear ground, so two entries made in a row don't stack. */
// Where a paste lands: under the mouse on the chart, or else the middle of
// what is on show, clear of what is there.
function viewCentreSpot(shapeVal){
  const rect = visibleCanvasRect();
  const w = shapeVal==='ellipse' ? BIO_SIZE : shapeVal==='link' ? LINK_NODE_SIZE : shapeVal==='image' ? IMAGE_DEFAULT_W : 120;
  const h = shapeVal==='ellipse' ? BIO_SIZE : shapeVal==='link' ? LINK_NODE_SIZE : shapeVal==='image' ? IMAGE_DEFAULT_H : NODE_MINH;
  const under = !!chartPointer;
  const c = under ? clientToWorld(chartPointer.x, chartPointer.y)
                  : clientToWorld(rect.left + rect.width/2, rect.top + rect.height/2);
  let x = snapToGrid(c.x - w/2), y = snapToGrid(c.y - h/2);
  const taken = [...nodes.values()].filter(n=> !isArrayNode(n)).map(n=>({x:n.x, y:n.y, w:n.w, h:n.h}));
  const clash = (px,py)=> taken.some(t=> px < t.x + t.w + 6 && px + w + 6 > t.x &&
                                         py < t.y + t.h + 6 && py + h + 6 > t.y);
  for(let i=0; i<40 && clash(x,y); i++){ x += GRID; y += GRID; }
  return {x, y};
}
/* The part of the canvas a reader can actually see. The panels are drawn
   OVER the canvas rather than beside it, so the canvas's own rectangle
   runs on underneath them — and an entry placed at the middle of that
   rectangle lands half-hidden behind whichever panel is open. */
function visibleCanvasRect(){
  const rect = svg.getBoundingClientRect();
  let left = rect.left, right = rect.right;
  /* A panel counts as covering its side of the canvas if it sits anywhere
     in the outer part of it — not only when it is flush against the edge.
     Both of these are inset by a margin, so testing for flushness found
     neither of them and the entry went on landing underneath them. */
  const edgeBand = rect.width * 0.4;
  const panel = document.getElementById('detail');
  if(panel && getComputedStyle(panel).display !== 'none'){
    const p = panel.getBoundingClientRect();
    if(p.width && p.right > right - edgeBand) right = Math.min(right, p.left);
  }
  /* The tabs at the left edge, open or shut: a shut one is a strip, and
     an open one is a panel — either way the chart under it is not on show. */
  /* Asked of the tabs and the open page, not of the sections that hold
     them: those are only a grouping now, and draw no box of their own. */
  document.querySelectorAll('.side-tab-handle, .side-tab.open .side-tab-body').forEach(tab=>{
    const p = tab.getBoundingClientRect();
    if(p.width && p.left < left + edgeBand) left = Math.max(left, p.right);
  });
  if(right - left < 120){ left = rect.left; right = rect.right; }
  return {left, right, top: rect.top, bottom: rect.bottom,
          width: right - left, height: rect.height};
}
