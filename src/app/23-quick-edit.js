
/* Per-entry quick edit: the entry's settings in the detail drawer, each control
   committing by itself. */
const detailEditToggle = document.getElementById('detailEditToggle');
/* The note belongs to the entry's panel, not its settings. */
const detailNoteBlock = document.getElementById('detailNoteBlock');
function showNoteBlock(on){ if(detailNoteBlock) detailNoteBlock.style.display = on ? '' : 'none'; }
const editLinkInput = document.getElementById('editLinkInput');
const editColorsInput = document.getElementById('editColorsInput');
/* Back to the default outline. */
{
  const reset = document.getElementById('editColorsReset');
  /* An entry with no colours of its own has nothing to reset, so the button is
     disabled. */
  function syncColorsResetState(){
    if(!reset) return;
    /* …including one whose field only shows the colour it is drawn in. */
    const v = editColorsInput.value.trim().toLowerCase();
    const n = selectedId && nodes.get(selectedId);
    const inherited = n && !(n.ownColors && n.ownColors.length) &&
                      v === drawnColorText(n).toLowerCase();
    reset.disabled = !v || !!inherited;
    reset.title = reset.disabled
      ? 'These borders are already the default'
      : 'Back to the default outline';
  }
  if(reset){
    reset.addEventListener('click', ev=>{
      ev.stopPropagation();
      if(reset.disabled || !editColorsInput.value.trim()) return;
      editColorsInput.value = '';
      editColorsInput.dispatchEvent(new Event('input', {bubbles:true}));
      if(typeof paintEditSwatches === 'function') paintEditSwatches();
      flushNodeEditCommit();
      syncColorsResetState();
    });
    editColorsInput.addEventListener('input', syncColorsResetState);
    window.syncColorsResetState = syncColorsResetState;
  }
}
const editShapeInput = document.getElementById('editShapeInput');
const editBgInput = document.getElementById('editBgInput');
// Which side a portrait's card hangs on — see bioSideOf.
const editBioSide = makeChoiceGroup('editBioSide', ()=>{ queueNodeEditCommit(0); });
/* The border style and the corners are not here: they are on the bar that
   appears over an entry as the pointer reaches it — see 37-style-bar.js. */
const editTagsInput = document.getElementById('editTagsInput');
/* An entry's own face and size are set on the in-node editor's toolbar. */
const editCardCheck = document.getElementById('editCardCheck');
const editCardField = document.getElementById('editCardField');
/* Whether a card's picture fills its band or fits whole; its size is set on the
   card. */
const editCardCropCheck = document.getElementById('editCardCropCheck');
/* …and whether the band round a smaller picture is cut away, the frame going
   round the picture. */
const editCardCutCheck = document.getElementById('editCardCutCheck');
const editMediumField = document.getElementById('editMediumField');
function fillCardImageOpts(n){
  if(editCardCropCheck) editCardCropCheck.checked = !!(n && n.cardCrop);
  if(editCardCutCheck) editCardCutCheck.checked = !!(n && n.cardCut);
}
function cardImageOptsFromForm(){
  return { crop: !!(editCardCropCheck && editCardCropCheck.checked),
           cut: !!(editCardCutCheck && editCardCutCheck.checked) };
}
function syncMediumFieldVisibility(){
  if(!editMediumField) return;
  const isCardNow = typeof editCardCheck !== 'undefined' && editCardCheck.checked
    && CARD_CAPABLE.has((editShapeInput && editShapeInput.value) || 'rect');
  editMediumField.style.display = isCardNow ? '' : 'none';
}
/* Crop and cut answer one question, so turning one on turns the other off. */
function exclusiveCardToggle(on, off){
  on.addEventListener('change', ()=>{
    if(on.checked && off && off.checked) off.checked = false;
    queueNodeEditCommit(0);
  });
}
if(editCardCropCheck) exclusiveCardToggle(editCardCropCheck, editCardCutCheck);
if(editCardCutCheck) exclusiveCardToggle(editCardCutCheck, editCardCropCheck);
/* Card layout only for a box: not for a portrait, a bare picture or a bare
   text. */
const CARD_CAPABLE = new Set(['rect']);
/* Whether the entry was on card layout when the form opened, kept apart from
   the checkbox, so a passing look at another archetype does not clear it. */
let cardWanted = false;
function syncCardFieldVisibility(){
  const shape = editShapeInput.value || 'rect';
  const ok = CARD_CAPABLE.has(shape);
  editCardField.style.display = ok ? '' : 'none';
  editCardCheck.checked = ok && cardWanted;
}
function setTextColorControls(target, on){
  document.querySelectorAll(`[data-hex-for="${target}"], [data-hex-square-for="${target}"], [data-hex-reset="${target}"]`)
    .forEach(elm=>{ elm.hidden = !on; });
}
function syncTextColorVisibility(){
  /* A merge's entry wears its lineages' gradient and offers no text colour of
     its own. */
  const shape = editShapeInput.value || 'rect';
  const n = selectedId ? nodes.get(selectedId) : null;
  const on = !(n && mergePainted(n) && mergeShapeOk(shape));
  /* The in-node field is on this list too. */
  ['nodeEditorText', 'detailNoteInput'].forEach(t=> setTextColorControls(t, on));
}
/* Every entry has a border colour to set, a merge's entry included. */
function syncColorFieldVisibility(){
  const field = document.getElementById('editColorsField');
  if(field) field.hidden = false;
  /* A link node's link is an entry of this chart, by link or id. */
  const link = document.getElementById('editLinkInput');
  const shape = document.getElementById('editShapeInput');
  if(link && shape){
    const goes = shape.value === 'link';
    const label = document.querySelector('label[for="editLinkInput"]');
    if(label) label.textContent = goes ? 'Goes to' : 'Link URL';
    link.placeholder = goes ? 'A link to an entry, or its id' : 'https://…';
  }
}
const editMultiLangCheck = document.getElementById('editMultiLangCheck');
const editLangTabsField = document.getElementById('editLangTabsField');
const editLangTabList = document.getElementById('editLangTabList');
document.getElementById('editLangTabAdd').onclick = (ev)=>{
  ev.stopPropagation();
  const chip = makeLangTabRow(editLangTabList, null);
  const field = chip.querySelector('.lang-tab-name');
  if(field) field.focus();
};
const detailEditStatusEl = document.getElementById('detailEditStatus');
editMultiLangCheck.addEventListener('change', ()=>{
  editLangTabsField.style.display = editMultiLangCheck.checked ? '' : 'none';
});

// Shared by the detail-edit form and the Add Node form — both offer the
// same curated font list.
function populateFontOptions(selectEl){
  selectEl.innerHTML = '';
  fontOptions().forEach(f=>{
    const opt = document.createElement('option');
    opt.value = f.key; opt.textContent = f.label;
    selectEl.appendChild(opt);
  });
}

function parseTagsField(raw){
  return raw.trim() ? raw.split(',').map(s=>s.trim()).filter(Boolean) : [];
}
/* Language-tab chips, like Tags: one per tab with an ×, and a +. A chip carries
   the tab's name; its words are written on the entry. */
function langTabChipsHost(){ return editLangTabList; }
function makeLangTabRow(list, tab){
  const chip = document.createElement('span');
  chip.className = 'tag-chip lang-tab-chip';
  chip.dataset.text = (tab && tab.text) || '';

  const name = document.createElement('input');
  name.type = 'text';
  name.className = 'lang-tab-name';
  name.placeholder = 'EN';
  name.maxLength = 8;
  name.value = (tab && tab.tag) || '';
  name.size = 3;

  /* Typing a tab shows on the entry live; the debounced commit does the real
     write and owns the undo step. */
  const preview = ()=>{
    const n = selectedId && nodes.get(selectedId);
    if(!n) return;
    const tabs = collectLangTabs(list);
    n.langTabs = tabs.length ? tabs : null;
    n.multiLang = true;
    // A tab that has just lost its name stops existing, so an index
    // pointing past the end has to come back to the default.
    const active = activeLangTab.get(n.id);
    if(active != null && (!n.langTabs || active >= n.langTabs.length)) activeLangTab.set(n.id, null);
    /* renderNodes draws afresh and visibility is applied after, so it is
       applied here. */
    renderNodes();
    applyVisibility();
    if(selectedId && nodes.has(selectedId)) paintSelectionHighlight(selectedId);
    paintMultiSelection();
  };
  name.addEventListener('input', ()=>{
    preview();
    queueNodeEditCommit();
  });
  /* A country code becomes its flag on leaving the field, not on every key. */
  name.addEventListener('change', ()=>{
    const flag = flagForCode(name.value);
    if(!flag || flag === name.value) return;
    name.value = flag;
    name.dispatchEvent(new Event('input'));
  });
  // A chip is as wide as the name in it, like every other chip in this row.
  name.addEventListener('input', ()=>{ name.size = Math.max(2, name.value.length + 1); });
  name.size = Math.max(2, name.value.length + 1);

  const del = document.createElement('button');
  del.type = 'button';
  del.textContent = '\u00d7';
  del.title = 'Remove this tab';
  del.addEventListener('click', ev=>{
    ev.stopPropagation();
    chip.remove();
    preview();
    queueNodeEditCommit(0);
  });

  chip.appendChild(name);
  chip.appendChild(del);
  list.appendChild(chip);
  return chip;
}
function fillLangTabs(list, tabs){
  list.innerHTML = '';
  (tabs || []).forEach(t=> makeLangTabRow(list, t));
}
/* A chip with no name is skipped, not an error; a named tab with no words is a
   tab. */
function collectLangTabs(list){
  const out = [];
  list.querySelectorAll('.lang-tab-chip').forEach(chip=>{
    const tag = chip.querySelector('.lang-tab-name').value.trim();
    if(tag) out.push({tag, text: chip.dataset.text || ''});
  });
  return out;
}
/* The entry holds the words, so the chips carry them back before the form is
   read. */
function syncLangTabTexts(n){
  const host = langTabChipsHost();
  if(!host || !n || !Array.isArray(n.langTabs)) return;
  const chips = [...host.querySelectorAll('.lang-tab-chip')];
  let i = 0;
  chips.forEach(chip=>{
    if(!chip.querySelector('.lang-tab-name').value.trim()) return;
    const tab = n.langTabs[i++];
    if(tab && typeof tab.text === 'string') chip.dataset.text = tab.text;
  });
}

/* Languages on with no tabs left is switched off as the settings are left. */
function offWhenNoTabsLeft(){
  const id = detailEditForm.dataset.entry;
  delete detailEditForm.dataset.entry;
  if(detailEditForm.style.display !== 'block' || readOnlyView) return null;
  if(!editMultiLangCheck.checked || collectLangTabs(editLangTabList).length) return null;
  /* Off on the form first, so a commit still waiting writes it in the same
     step as the tab that was taken away; and written here if none was. */
  editMultiLangCheck.checked = false;
  editLangTabsField.style.display = 'none';
  return id || null;
}
function writeLanguagesOff(id){
  const found = workingEntry(id);
  if(!found) return;
  const opts = entryOpts(found.entry);
  if(!opts.multiLang && !opts.langTabs) return;
  applyEdit(()=>{
    delete opts.multiLang;
    delete opts.langTabs;
    putEntry(found.index, found.entry, opts);
  });
}
function setEditStatus(kind, msg){ detailEditStatusEl.className = 'editor-status show ' + kind; detailEditStatusEl.textContent = msg; }
function clearEditStatus(){ detailEditStatusEl.className = 'editor-status'; detailEditStatusEl.textContent = ''; }
function closeEditForm(){
  // A change still sitting in the typing pause is a change the user made;
  // closing settles it rather than throwing it away.
  const emptied = offWhenNoTabsLeft();
  flushNodeEditCommit();
  if(emptied) writeLanguagesOff(emptied);
  endLabelPreview(false);
  detailEditForm.style.display = 'none';
  detailEditToggle.classList.remove('active');
  showNoteBlock(true);
  clearEditStatus();
  syncTagLiveliness();
}

detailEditToggle.onclick = (ev)=>{
  ev.stopPropagation();
  if(!selectedId) return;
  const n = nodes.get(selectedId);
  if(!n) return;
  const opening = detailEditForm.style.display === 'none' || !detailEditForm.style.display;
  if(opening){
    editLinkInput.value = n.link || '';
    /* The field shows the entry's actual colour, so it can be nudged. */
    editColorsInput.value = drawnColorText(n);
    if(paintEditSwatches) paintEditSwatches();
    /* Empty means on the paper, so it stays blank without a background of its
       own. */
    editBgInput.value = (n.bg && n.bg.length) ? n.bg.join(', ') : '';
    if(paintEditBgSwatches) paintEditBgSwatches();
    if(typeof window.syncBgResetState === 'function') window.syncBgResetState();
    editShapeInput.value = n.shape || 'rect';
    editImageInput.value = n.image || '';
    if(editBioCardCheck) editBioCardCheck.checked = !!n.bioCard;
    if(editPopCardCheck) editPopCardCheck.checked = !!n.popCard;
    if(editPopText) editPopText.value = n.popText || '';
    editBioSide.value = bioSideOf(n);
    syncBioCardField(editShapeInput);
    syncLabelFieldForShape(editShapeInput);
    editTagsInput.value = (n.tags && n.tags.length) ? n.tags.join(', ') : '';
    if(repaintEditTags) repaintEditTags();
    editCardCheck.checked = !!n.card;
    cardWanted = !!n.card;
    /* After the card switch is set from the entry, so the picture field matches
       this entry. */
    fillCardImageOpts(n);
    fillMediaTypeForm(n);
    syncMediumFieldVisibility();
    syncImageFieldVisibility(editShapeInput, editImageField);
    if(typeof window.syncColorsResetState === 'function') window.syncColorsResetState();
    syncCardFieldVisibility();
    syncTextColorVisibility();
    syncColorFieldVisibility();
    editMultiLangCheck.checked = !!n.multiLang;
    fillLangTabs(editLangTabList, n.langTabs);
    editLangTabsField.style.display = n.multiLang ? '' : 'none';
    detailEditForm.style.display = 'block';
    detailEditForm.dataset.entry = n.id;
    detailEditToggle.classList.add('active');
    showNoteBlock(false);
    clearEditStatus();
    beginNodeEditSession();
  } else {
    closeEditForm();
  }
  // Opening settings is looking at the entry: its decorations perform
  // (syncTagLiveliness).
  syncTagLiveliness();
};

/* Every control commits by itself: typed fields after a short pause, picked
   ones at once. */
// Reached by id rather than through the module consts: several of those
// are declared further down the file than this block runs.
['editLinkInput','editColorsInput','editBgInput','editTagsInput',
 'editImageInput','editPopText'].forEach(id=>{
  const field = document.getElementById(id);
  if(!field) return;
  field.addEventListener('input', ()=> queueNodeEditCommit());
  field.addEventListener('blur', ()=> flushNodeEditCommit());
});
['editShapeInput','editMultiLangCheck','editCardCheck','editBioCardCheck','editPopCardCheck'].forEach(id=>{
  const field = document.getElementById(id);
  if(!field) return;
  field.addEventListener('change', ()=>{
    // Turning card layout on reveals the picture field it needs — and is
    // the only thing that changes what the reader asked for.
    if(id === 'editCardCheck'){
      cardWanted = editCardCheck.checked;
      syncImageFieldVisibility(editShapeInput, editImageField);
      syncMediumFieldVisibility();
    }
    queueNodeEditCommit(0);
  });
});


/* Live label preview: typing is drawn onto the entry, box growth and wrapping
   included, touching only the rendered model. */
let labelPreview = null;      // {id, original} while a preview is running
let labelPreviewFrame = 0;

/* Which text the preview paints: a field opened on a language tab edits that
   tab. */
function beginLabelPreview(id, input, tab){
  const n = nodes.get(id);
  if(!n) return;
  /* The field is always named by the caller. */
  const field = input;
  if(!field) return;
  const k = (tab === undefined || tab === null) ? null : tab;
  if(labelPreview && labelPreview.id === id && labelPreview.input === field &&
     labelPreview.tab === k) return;
  endLabelPreview(false);
  const original = (k !== null && n.langTabs && n.langTabs[k])
    ? (n.langTabs[k].text || '') : n.label;
  labelPreview = { id, original, input: field, tab: k };
}
/* What the entry is drawn with while typed: the field's value plus what it
   cannot say yet, such as a trailing space. */
function previewedLabel(input){
  const open = typeof openLinesAtEnd === 'function' ? openLinesAtEnd(input) : 0;
  const value = (input.value || '').replace(/[ \u00a0]((?:\}\})*)(?=\n|$)/g, ' $1\u200b');
  return value + (open ? '\n'.repeat(open) + '\u200b' : '');
}
function renderLabelPreview(){
  if(!labelPreview) return;
  const n = nodes.get(labelPreview.id);
  if(!n) return;
  const k = labelPreview.tab;
  /* …and a line just opened at the end, so the box grows before a letter is
     typed. */
  const shown = previewedLabel(labelPreview.input);
  if(k !== null && k !== undefined && n.langTabs && n.langTabs[k]){
    n.langTabs[k].text = shown;
  } else {
    n.label = shown;
  }
  /* Only the entry being written in is redrawn (renderNodes({only})), its
     connectors only if its box moved. */
  const id = labelPreview.id;
  if(previewDrawsOne(n)){
    const box = [n.x, n.y, n.w, n.h].join();
    renderNodes({only: previewDrawn(id)});
    if(box !== [n.x, n.y, n.w, n.h].join()){
      const moving = new Set([id]);
      const refit = refitArraysForDrag([id]);
      refit.forEach(a=> moving.add(a));
      // An entry that goes to a frame turns with it as it grows.
      const aimed = [...refit].flatMap(a=> previewDrawn(a).slice(1));
      if(aimed.length) renderNodes({only: aimed});
      if(!labelPreview.routeMemo) labelPreview.routeMemo = seedCarryRoutes();
      dragRouteHold = {memo: labelPreview.routeMemo, moving};
      try{ redrawEdges(); }
      finally{ dragRouteHold = null; }
    }
  } else {
    renderNodes();
    redrawEdges();
  }
  applyVisibility();
  // Every entry has just been drawn afresh, so the highlight has to be put
  // back — otherwise the chart lights up whole on every keystroke.
  if(selectedId && nodes.has(selectedId)) paintSelectionHighlight(selectedId);
  paintMultiSelection();
  drawBioCard();
  const g = qNode(`.node[data-id="${cssEscape(labelPreview.id)}"]`);
  if(g){ g.classList.add('selected'); nodeControlsOn(labelPreview.id); }
  // The entry has just changed shape under the field, so the field follows.
  if(typeof nodeEditorTarget !== 'undefined' && nodeEditorTarget) positionNodeEditor();
}
function previewDrawsOne(n){ return !n.math; }
function previewDrawn(id){
  const out = [id];
  nodes.forEach(m=>{
    if(m.id === id || !m.link) return;
    const to = linkNodeTarget(m) || entryLinkTarget(m.link);
    if(to && to.id === id) out.push(m.id);
  });
  return out;
}
function queueLabelPreview(){
  if(!labelPreview) return;
  if(labelPreviewFrame) cancelAnimationFrame(labelPreviewFrame);
  labelPreviewFrame = requestAnimationFrame(()=>{ labelPreviewFrame = 0; renderLabelPreview(); });
}
// commit=false restores the text from before the form opened; commit=true drops
// the preview, since the edit redraws anyway.
function endLabelPreview(commit){
  if(!labelPreview) return;
  const prev = labelPreview;
  labelPreview = null;
  if(labelPreviewFrame){ cancelAnimationFrame(labelPreviewFrame); labelPreviewFrame = 0; }
  if(commit) return;
  const n = nodes.get(prev.id);
  // Put back into the text the preview was painting: a tab's, or the label.
  const tab = prev.tab !== null && prev.tab !== undefined && n && n.langTabs ? n.langTabs[prev.tab] : null;
  if(tab && tab.text !== prev.original){
    tab.text = prev.original;
    renderNodes(); redrawEdges(); applyVisibility(); paintMultiSelection();
    drawBioCard();
  } else if(!tab && n && n.label !== prev.original){
    n.label = prev.original;
    renderNodes(); redrawEdges(); applyVisibility(); paintMultiSelection();
    drawBioCard();
  }
}

/* Select the entry and open its settings: what a double click on something with
   no words of its own asks for. */
function openEntrySettings(id){
  /* A link node has no drawer: everything it is is on its bar (the
     owner's list of 28.10), wherever it is asked to be opened from. */
  if(isLinkNode(nodes.get(id))){
    if(selectedId !== id){ selectNode(id); paintMultiSelection(); }
    askWhereLinkGoes(id);
    return;
  }
  if(selectedId !== id){ selectNode(id); paintMultiSelection(); }
  if(isBareSpecial(nodes.get(id))) return;
  if(detailEditForm.style.display === 'none' || !detailEditForm.style.display){
    detailEditToggle.onclick({stopPropagation(){}});
  }
}

