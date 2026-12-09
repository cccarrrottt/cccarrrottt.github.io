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
