/* Undo, redo and keeping an edited chart in the browser: an editor's
   alone, moved from 21-edit-model.js so a reader's program does not
   carry them (8.12). */
/* Saving off the site: the chart goes into this browser's storage
   for this document. No reload, because nothing about the page changed —
   only what it will find next time it opens.

   Browser storage is a convenience, not an archive: it belongs to one
   browser on one machine and a cleared cache takes it with it. Export is
   the real save, and the failure message says so rather than pretending
   the work is safe. */
function saveToBrowser(){
  if(!STORAGE_OK) throw new Error('this browser will not let the page store anything. Use Export to keep your work.');
  try{
    localStorage.setItem(STORE_KEY, JSON.stringify(chartData()));
  }catch(e){
    const full = e && (e.name === 'QuotaExceededError' || e.code === 22);
    throw new Error(full
      ? 'the chart is larger than this browser will store (embedded pictures are the usual reason). Use Export to keep it as a file.'
      : 'could not write to this browser\u2019s storage.');
  }
  savedParts = snapshotParts();
  saveBtn.textContent = 'Saved';
  setSaveState('ok', 'Saved in this browser');
  clearTimeout(saveStateTimer);
  saveStateTimer = setTimeout(refreshSaveUI, 2600);
}
function undoLastEdit(){
  if(!undoStack.length){ setSaveState('ok', 'Nothing to undo'); setTimeout(refreshSaveUI, 1200); return; }
  redoStack.push(takeSnapshot());
  while(redoStack.length > LOCAL_UNDO_LIMIT) redoStack.shift();
  restoreSnapshot(undoStack.pop());
  rebuildChart();
  repaintOpenPanels();
  refreshSaveUI();
}
function redoLastEdit(){
  if(!redoStack.length){ setSaveState('ok', 'Nothing to redo'); setTimeout(refreshSaveUI, 1200); return; }
  undoStack.push(takeSnapshot());
  while(undoStack.length > LOCAL_UNDO_LIMIT) undoStack.shift();
  restoreSnapshot(redoStack.pop());
  rebuildChart();
  repaintOpenPanels();
  refreshSaveUI();
}
/* What is making this chart big, in one sentence.
 *
 * Almost always the answer is one embedded picture or clip: everything
 * else on this chart is text, and text does not reach a megabyte. Naming
 * the heaviest thing turns "too large" from a dead end into an
 * instruction. */
function heaviestPartOfChart(){
  const items = [];
  (typeof MEDIA !== 'undefined' ? MEDIA : []).forEach(m=>{
    if(m && typeof m.src === 'string') items.push({what:`the figure “${m.name || m.key}”`, n:m.src.length});
  });
  (typeof STICKERS !== 'undefined' ? STICKERS : []).forEach(x=>{
    if(x && typeof x.src === 'string') items.push({what:`the sticker “${x.name || x.key}”`, n:x.src.length});
  });
  workingNodes.forEach(it=>{
    const img = it && optsOf(it) && optsOf(it).image;
    if(typeof img === 'string') items.push({what:`the picture on “${stripMarkup(labelOf(it) || idOf(it))}”`, n:img.length});
  });
  if(!items.length) return 'the chart itself has grown past what can be saved.';
  items.sort((a,b)=> b.n - a.n);
  const mb = (items[0].n / 1048576).toFixed(1);
  return `${items[0].what} alone is about ${mb} MB. Remove or shrink it, then save again;`;
}
