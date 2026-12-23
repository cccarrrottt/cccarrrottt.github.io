/* The draft bar and the owner's reader view: editor only, lazy on the site. */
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
    try{ closeNodeEditor(); }catch(e){ caughtFault('closeNodeEditor', e); }
    try{ deselect(); }catch(e){ caughtFault('deselect', e); }
    markReadOnly();
  } else {
    readerPreview = false;
    document.body.classList.remove('reader-preview');
    readOnlyView = false;
    document.body.classList.remove('read-only');
    try{ rebuildChart(); }catch(e){ caughtFault('rebuildChart', e); }
    try{ refreshSaveUI(); }catch(e){ caughtFault('refreshSaveUI', e); }
  }
  const b = document.getElementById('readerToggle');
  if(b){
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    /* Lit like every toolbar button that is on (.icon-btn.active). */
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

/* A chart coming in checked, and taken in: Import and a merged Save, both
   an editor's. */
function validateNodes(val){
  if(!Array.isArray(val) || val.length===0) throw new Error('must be a non-empty array of node entries.');
  const ids = new Set();
  val.forEach((it,j)=>{
    if(!isEntry(it) || typeof idOf(it)!=='string' || typeof labelOf(it)!=='string'){
      throw new Error(`node #${j+1} needs at least [id, label] (both strings).`);
    }
    if(ids.has(idOf(it))) throw new Error(`duplicate node id "${idOf(it)}".`);
    /* An id may use any script but no control character or line break. */
    if(/[\u0000-\u001f\u007f]/.test(idOf(it))){
      throw new Error(`node #${j+1}: the id contains a control character.`);
    }
    if(!idOf(it).trim()) throw new Error(`node #${j+1}: the id is blank.`);
    ids.add(idOf(it));
    const parent = parentOf(it);
    if(parent!==undefined && parent!==null && typeof parent!=='string' &&
       !(Array.isArray(parent) && parent.every(p=>typeof p==='string'))){
      throw new Error(`node "${idOf(it)}": parent must be a string, an array of strings, or omitted.`);
    }
    const opts = optsOf(it);
    if(opts!==undefined && opts!==null){
      if(typeof opts!=='object') throw new Error(`node "${idOf(it)}": opts must be an object.`);
      if(opts.link!==undefined && typeof opts.link!=='string') throw new Error(`node "${idOf(it)}": opts.link must be a string.`);
      if(opts.colors!==undefined && !(Array.isArray(opts.colors) && opts.colors.every(c=>typeof c==='string'))) throw new Error(`node "${idOf(it)}": opts.colors must be an array of strings.`);
      if(opts.bg!==undefined && !(Array.isArray(opts.bg) && opts.bg.every(c=>typeof c==='string'))) throw new Error(`node "${idOf(it)}": opts.bg must be an array of strings.`);
      if(opts.border!==undefined && !(typeof opts.border==='string' && BORDER_STYLES[opts.border])) throw new Error(`node "${idOf(it)}": opts.border must be one of ${Object.keys(BORDER_STYLES).join(', ')}.`);
      if(opts.tags!==undefined && !(Array.isArray(opts.tags) && opts.tags.every(t=>typeof t==='string'))) throw new Error(`node "${idOf(it)}": opts.tags must be an array of strings.`);
      if(opts.font!==undefined && typeof opts.font!=='string') throw new Error(`node "${idOf(it)}": opts.font must be a string.`);
      if(opts.fontSize!==undefined && typeof opts.fontSize!=='number') throw new Error(`node "${idOf(it)}": opts.fontSize must be a number.`);
      if(opts.image!==undefined && typeof opts.image!=='string') throw new Error(`node "${idOf(it)}": opts.image must be a string.`);
      if(opts.size!==undefined && !(Array.isArray(opts.size) && opts.size.length===2 && opts.size.every(v=>typeof v==='number' && Number.isFinite(v)))){
        throw new Error(`node "${idOf(it)}": opts.size must be a [w, h] pair of numbers.`);
      }
      if(opts.multiLang!==undefined && typeof opts.multiLang!=='boolean') throw new Error(`node "${idOf(it)}": opts.multiLang must be a boolean.`);
      if(opts.pos!==undefined && !(Array.isArray(opts.pos) && opts.pos.length===2 && opts.pos.every(v=>typeof v==='number' && Number.isFinite(v)))){
        throw new Error(`node "${idOf(it)}": opts.pos must be a [x, y] pair of numbers.`);
      }
      if(opts.langTabs!==undefined){
        if(!Array.isArray(opts.langTabs) || !opts.langTabs.every(t=>t && typeof t==='object' && typeof t.tag==='string' && typeof t.text==='string')){
          throw new Error(`node "${idOf(it)}": opts.langTabs must be an array of {tag, text} string pairs.`);
        }
      }
    }
  });
}
/* A file's connector styles, checked before they replace the open chart's; only
   a style that is not a record or has unnamed ends is refused (edgeStyleFor
   drops the rest). */
function validateEdgeStyles(val){
  if(!Array.isArray(val)) throw new Error('the connector styles must be a list.');
  val.forEach((st, j)=>{
    if(!st || typeof st !== 'object' || Array.isArray(st)){
      throw new Error(`connector style #${j+1} is not a record.`);
    }
    if(typeof st.from !== 'string' || typeof st.to !== 'string' || !st.to){
      throw new Error(`connector style #${j+1} needs the ids of both its ends (from, to).`);
    }
  });
}

function importChartFromText(text){
  const c = chartOfText(text);
  const listed = c.nodes;
  if(!listed || !listed.length){
    throw new Error('that file has no Rizomatica API chart in it.');
  }
  const nodesIn = listed.map(entryInMemory);
  const stylesIn = c.edgeStyles || [];
  const stickersIn = sanitizeStickers(c.stickers || []);
  const mediaIn = sanitizeMedia(c.media || []);
  const commentsIn = c.comments || [];
  /* An older file without categories is a chart with none. */
  const catsIn = sanitizeTagCats(c.tagCats || []);
  const refsIn = sanitizeRefs(c.refs || []);
  /* And the chart's own settings. */
  const settingsIn = c.settings;
  /* A file written in a form this page does not know yet is a file from a
     newer page; read by this one it would come out partly, and wrongly. */
  if(settingsIn && typeof settingsIn.format === 'number' && settingsIn.format > DATA_FORMAT){
    throw new Error('that chart was saved by a newer version of the page. Open it there, or update this copy.');
  }
  // Validate before replacing anything, so a bad file leaves the open
  // chart untouched rather than half-overwritten.
  validateNodes(nodesIn);
  validateEdgeStyles(stylesIn);
  applyEdit(()=>{
    workingNodes = nodesIn;
    refill(EDGE_STYLES, stylesIn);
    refill(STICKERS, stickersIn);
    refill(MEDIA, mediaIn);
    refill(COMMENTS, commentsIn);
    refill(TAG_CATS, catsIn);
    refill(REFS, refsIn);
    takeSettings(settingsIn);
    // Last, so a step that adds an entry adds it to the chart coming in.
    migrateChart(chartFormatOf(settingsIn));
    rebuildStickerMap();
    rebuildMediaMap();
  });
  return nodesIn.length;
}
