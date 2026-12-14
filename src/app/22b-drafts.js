/* The bar that offers the editor's draft back, and the owner's view of
   the page as a reader sees it: moved from 22-file-comments.js so a
   reader's program does not carry them (8.12). Lazy on the site. */
function showDraftBar(draft, stale){
  hideDraftBar();
  draftOffer = draft;
  const bar = document.createElement('div');
  bar.id = 'draftBar';
  bar.className = 'draft-bar';
  bar.setAttribute('role', 'alert');
  let when = '';
  try{
    when = new Date(draft.at).toLocaleString(undefined,
      {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'});
  }catch(e){}
  bar.innerHTML =
    `<div class="draft-words"><b>Unsaved changes were kept</b>` +
    `<span>${escapeHtml(when ? 'from ' + when + ', ' : '')}when this page last closed without saving.` +
    (stale ? ' The chart has been saved since then; restoring will put back the older version.' : '') +
    `</span></div>` +
    `<button type="button" class="draft-restore">Restore</button>` +
    `<button type="button" class="draft-discard">Discard</button>`;
  bar.querySelector('.draft-restore').addEventListener('click', ()=>{
    const d = draftOffer;
    hideDraftBar();
    if(d && d.data) restoreChartData(d.data);
    setSaveState('dirty', 'Restored — not saved yet');
  });
  bar.querySelector('.draft-discard').addEventListener('click', ()=>{
    hideDraftBar();
    if(!isDirty()) dropDraft();
  });
  document.body.appendChild(bar);
}
function setReaderPreview(on){
  on = !!on;
  if(on === readerPreview) return;
  if(on){
    if(readOnlyView) return;
    readerPreview = true;
    document.body.classList.add('reader-preview');
    try{ closeNodeEditor(); }catch(e){}
    try{ deselect(); }catch(e){}
    markReadOnly();
  } else {
    readerPreview = false;
    document.body.classList.remove('reader-preview');
    readOnlyView = false;
    document.body.classList.remove('read-only');
    try{ rebuildChart(); }catch(e){}
    try{ refreshSaveUI(); }catch(e){}
  }
  const b = document.getElementById('readerToggle');
  if(b){
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    /* Lit as every other toolbar button is while it is on (.icon-btn.active):
       it was the one drawn with only its outline and glyph in the accent
       (the owner's list of 7.11). */
    b.classList.toggle('active', !!on);
    b.title = on ? 'Back to editing' : 'See the chart as a reader sees it';
  }
}
/* Written only after an edit, so only the one editing writes one
   (moved from 22-file-comments.js in the fourth review, 14.12). */
function writeDraftNow(){
  clearTimeout(draftTimer);
  draftTimer = 0;
  if(!draftLooked) return;
  if(readOnlyView || !isDirty()){ dropDraft(); return; }
  /* Handed over as it is: the store takes its own copy at the moment of
     the put, so a later edit cannot reach into the kept one. */
  draftDo('readwrite', st=> st.put({at: Date.now(), base: draftBase, data: chartData()}, STORE_KEY));
}
