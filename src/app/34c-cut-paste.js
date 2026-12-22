/* Cutting and pasting entries: moved from 34-add-node.js out of a
   reader's program (8.12). Lazy on the site. */
function pasteClipboardNode(){
  const clip = readClipboard();
  /* A picture element has no label and is still something to paste. */
  const hasSomething = clip && (clip.label || clip.id ||
    (Array.isArray(clip.items) && clip.items.length));
  if(!hasSomething){ setSaveState('ok', 'Nothing on the clipboard'); setTimeout(refreshSaveUI, 1400); return; }
  const items = (Array.isArray(clip.items) && clip.items.length) ? clip.items : [clip];
  const links = Array.isArray(clip.links) ? clip.links : [];
  const existingIds = new Set(workingNodes.map(it=>idOf(it)));
  /* A copy lands under the mouse when it is on the chart, else in the middle of
     the view. */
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
  /* Cut removes the whole selection, as copy takes it. */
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
/* Where a new entry lands: the middle of what the reader sees. */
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
/* The visible part of the canvas, less the panels drawn over it. */
function visibleCanvasRect(){
  const rect = svg.getBoundingClientRect();
  let left = rect.left, right = rect.right;
  /* A panel covers its side if it sits anywhere in the outer part of it, not
     only flush. */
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

/* An array made of the picked entries, and undone. */
/* Making one: round whatever is picked, two entries or more. The new
   array is selected, so the bar for its look is a pointer away. */
function makeArrayOfSelection(){
  if(readOnlyView) return null;
  const ids = (multiSelection.size > 1 ? [...multiSelection] : [])
    .filter(id=> nodes.has(id));
  if(ids.length < 2){
    setSaveState('ok', 'Pick two entries or more to put them in an array');
    setTimeout(refreshSaveUI, 1600);
    return null;
  }
  const id = newEntryId(new Set(workingNodes.map(it=> idOf(it))));
  applyEdit(()=> workingNodes.push(newEntry({id, label: '', shape: 'array'}, {members: ids})));
  selectNode(id);
  paintMultiSelection();
  return id;
}
/* Taking an array apart: the frame goes, everything in it stays. Every
   array picked, or failing that the arrays round the picked entries. */
function ungroupSelection(){
  if(readOnlyView) return false;
  const picked = (multiSelection.size ? [...multiSelection] : selectedId ? [selectedId] : [])
    .filter(id=> nodes.has(id));
  let doomed = picked.filter(id=> isArrayNode(nodes.get(id)));
  if(!doomed.length){
    doomed = [...nodes.values()].filter(a=> isArrayNode(a) && a.members.some(id=> picked.includes(id)))
      .map(a=> a.id);
  }
  if(!doomed.length) return false;
  return deleteNodes(doomed);
}

/* The menu a long press or a right click opens on what is picked: cut,
   copy, paste and the rest, all editing. */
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

/* What Delete removes: the open connector, or the picked entries. Shared with
   the phone's delete button; answers whether anything went. */
function deletePicked(){
  if(readOnlyView) return false;
  if(edgePopover.classList.contains('open') && currentEdgeStyleTarget){
    deleteOpenConnector();
    return true;
  }
  if(multiSelection.size > 1){
    deleteNodes(Array.from(multiSelection));
    return true;
  }
  if(selectedId){
    deleteNode(selectedId);
    return true;
  }
  return false;
}
function setDecorPick(id){
  const next = (id && nodes.has(id)) ? id : null;
  if(next === decorPick) return;
  decorPick = next;
  auraLayer.querySelectorAll('.node-aura').forEach(g=>{
    g.classList.toggle('picked', g.dataset.id === decorPick ||
      g.dataset.id === selectedId || multiSelection.has(g.dataset.id));
  });
}
