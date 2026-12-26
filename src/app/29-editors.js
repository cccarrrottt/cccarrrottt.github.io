
/* The entry editor commits as you work, with no Apply: typing settles after a
   short pause, so a sentence is one edit. */
let nodeEditUndoPushed = false;   // one undo step per editing session
let nodeEditTimer = 0;

function beginNodeEditSession(){ nodeEditUndoPushed = false; }
function pushNodeEditUndoOnce(){
  if(nodeEditUndoPushed) return;
  pushUndo();
  nodeEditUndoPushed = true;
}
function queueNodeEditCommit(delay){
  if(nodeEditTimer) clearTimeout(nodeEditTimer);
  nodeEditTimer = setTimeout(()=>{ nodeEditTimer = 0; commitNodeEdit(); }, delay === undefined ? 480 : delay);
}
function flushNodeEditCommit(){
  if(!nodeEditTimer) return;
  clearTimeout(nodeEditTimer); nodeEditTimer = 0;
  commitNodeEdit();
}

function commitNodeEdit(){
  if(!selectedId || readOnlyView) return;
  if(detailEditForm.style.display !== 'block') return;
  const id = selectedId;
  clearEditStatus();
  /* The words are typed on the entry, but written back, since putEntry rewrites
     the whole record. */
  const kept0 = nodes.get(id);
  const newLabel = (kept0 && kept0.label) || '';
  /* An empty label is an edit like any other. */
  endLabelPreview(true);
  const newLink = editLinkInput.value.trim();
  const colorsRaw = editColorsInput.value.trim();
  let newColors = [];
  if(colorsRaw){
    newColors = colorsRaw.split(',').map(s=>s.trim()).filter(Boolean);
    for(const c of newColors){
      if(!HEX_RE.test(c)){
        setEditStatus('err', `"${c}" isn't a valid hex color yet (e.g. #c23b22) — the borders keep their current colours.`);
        return;
      }
    }
  }
  /* The field shows the drawn colour, which is not the entry's own; the default
     is not written back as one. */
  /* …and the same for colours an entry wears from its tags: shown in the
     box, they are not the entry's to keep. */
  if(kept0 && !(kept0.ownColors && kept0.ownColors.length) &&
     newColors.join(', ').toLowerCase() === drawnColorText(kept0).toLowerCase()){
    newColors = [];
  }
  const bgRaw = editBgInput.value.trim();
  let newBg = [];
  if(bgRaw){
    newBg = bgRaw.split(',').map(s=>s.trim()).filter(Boolean);
    for(const c of newBg){
      if(!HEX_RE.test(c)){
        setEditStatus('err', `"${c}" isn't a valid hex color yet (e.g. #f4e9c9) — the fill keeps what it has.`);
        return;
      }
    }
  }
  const newShape = editShapeInput.value==='rect' ? undefined : editShapeInput.value;
  /* A card keeps its picture too. */
  const cardNow = editCardCheck.checked && CARD_CAPABLE.has(editShapeInput.value || 'rect');
  /* What a card holds stays with an entry that could wear the card again, so
     turning card layout off and on loses nothing. */
  const cardKept = cardNow || CARD_CAPABLE.has(editShapeInput.value || 'rect');
  const newImage = (newShape==='ellipse' || newShape==='image' || cardKept)
    ? editImageInput.value.trim() : '';
  /* …less whatever this archetype cannot wear. Changing an entry INTO a
     portrait is the other way the two scenery tags can arrive on one. */
  const newTags = keepAllowedTags(parseTagsField(editTagsInput.value), newShape);
  /* The entry's own face and size are carried through. */
  const newFont = (kept0 && kept0.font) || undefined;
  const newFontSizeRaw = (kept0 && kept0.fontSize != null) ? String(kept0.fontSize) : '';
  let newFontSize;
  if(newFontSizeRaw){
    newFontSize = Number(newFontSizeRaw);
    if(!Number.isFinite(newFontSize) || newFontSize<6 || newFontSize>28){
      setEditStatus('err', 'Font size has to be between 6 and 28.');
      return;
    }
  }
  const newCard = cardNow;
  const newMultiLang = editMultiLangCheck.checked;
  /* The chips carry each tab's words, read back from the entry before the form
     is collected. */
  syncLangTabTexts(nodes.get(id));
  const newLangTabs = newMultiLang ? collectLangTabs(editLangTabList) : [];
  // Turning multi-language on before naming a tab is a normal
  // half-finished state, not an error to shout about — an unnamed chip is
  // not a tab yet.
  pushNodeEditUndoOnce();
  let dropped = 0;
  commitEntry(()=>{
    const found = workingEntry(id);
    if(!found) return;
    const entry = found.entry;
    /* A size set by hand stays when the words change — see
       commitNodeEditorText, which says why. */
    setField(entry, 'label', newLabel);
    setField(entry, 'shape', newShape);   // the note has its own editor in the drawer
    const opts = entryOpts(entry);
    if(newLink) opts.link = newLink; else delete opts.link;
    if(newColors.length) opts.colors = capColors(newColors, newShape); else delete opts.colors;
    if(newBg.length) opts.bg = newBg; else delete opts.bg;
    /* opts.border and opts.square are carried through untouched: they are
       set from the entry's hover bar, not from this form. */
    if(newTags.length) opts.tags = newTags; else delete opts.tags;
    if(newFont) opts.font = newFont; else delete opts.font;
    if(newFontSize) opts.fontSize = newFontSize; else delete opts.fontSize;
    const hadImage = opts.image;
    if(newImage) opts.image = newImage; else delete opts.image;
    /* Each layout keeps its own size: the one being left is put by (otherSize)
       and the other comes back. */
    if(!!opts.card !== newCard){
      const leaving = opts.size;
      const coming = opts.otherSize || (newCard ? leaving : null);
      if(coming) opts.size = coming; else delete opts.size;
      if(leaving) opts.otherSize = leaving; else delete opts.otherSize;
    }
    if(newCard) opts.card = true; else delete opts.card;
    /* Both belong to a card that HAS a picture: they are answers about
       one, and kept with it while the card is off. */
    const cardImg = cardImageOptsFromForm();
    if(cardKept && newImage && cardImg.crop) opts.cardCrop = true; else delete opts.cardCrop;
    if(cardKept && newImage && cardImg.cut && !cardImg.crop) opts.cardCut = true; else delete opts.cardCut;
    /* The picture's size is set on the picture and carried through; it goes
       with its card or picture. */
    /* …and a new picture starts at the card's width. */
    if(!cardKept || !newImage || newImage !== hadImage){ delete opts.cardImgH; delete opts.cardImgW; }
    /* A card that lets its picture go loses the band and that much of a
       hand-set height. */
    const was = nodes.get(id);
    if(hadImage && !newImage && newCard && was && was.card && Array.isArray(opts.size) && opts.size.length === 2 &&
       was.cardTop > 0.5)
      opts.size = [opts.size[0], Math.max(NODE_MINH, Math.round(opts.size[1] - was.cardTop))];
    /* The card's middle line comes from its medium; a hand-typed one is dropped
       on the first edit. */
    delete opts.medium;
    mediaTypeOptsFromForm(opts, cardKept);
    /* Only a portrait keeps a card, so the choice goes with the archetype
       rather than lingering on an entry that has no card at all. */
    const pop = newShape !== 'ellipse' && editPopCardCheck && editPopCardCheck.checked &&
                boxMayHaveCard(newShape, opts.figure);
    if(pop) opts.popCard = true; else delete opts.popCard;
    const popWords = editPopText ? editPopText.value.trim() : '';
    if(pop && popWords) opts.popText = popWords; else delete opts.popText;
    const carded = newShape === 'ellipse' || pop;
    if(carded && editBioCardCheck && editBioCardCheck.checked)
      opts.bioCard = true;
    else delete opts.bioCard;
    const side = editBioSide.value;
    if(carded && (side === 'left' || side === 'right')) opts.bioSide = side;
    else delete opts.bioSide;
    if(newMultiLang) opts.multiLang = true; else delete opts.multiLang;
    if(newMultiLang && newLangTabs.length) opts.langTabs = newLangTabs; else delete opts.langTabs;
    putEntry(found.index, entry, opts);
    /* Connectors of removed borders go after the entry is written back: one of
       them may rewrite the same entry. */
    dropped = dropEdgesOnMissingRings(id, opts.colors ? opts.colors.length : 1);
  });
  if(dropped) setEditStatus('ok', dropped === 1
    ? 'One connector belonged to a border that is gone, and went with it.'
    : `${dropped} connectors belonged to borders that are gone, and went with them.`);
}

// Like applyEdit, but without its own undo push — the session already
// pushed one, so a run of small changes stays one step.
function commitEntry(mutate){
  mutate();
  rebuildChart();
  refreshSaveUI();
}

/* Edge style popover: a small card near the click, live-previewed, closed by ✕
   or a click outside. */

/* A strip of small buttons that behaves like a <select>: one value, read with
   .value. */
function makeChoiceGroup(id, onChange){
  const root = document.getElementById(id);
  const buttons = Array.from(root.querySelectorAll('button'));
  const group = {
    root,
    get value(){
      const on = buttons.find(b=>b.classList.contains('on'));
      return on ? on.dataset.value : buttons[0].dataset.value;
    },
    set value(v){
      buttons.forEach(b=> b.classList.toggle('on', b.dataset.value === v));
      if(!buttons.some(b=>b.classList.contains('on'))) buttons[0].classList.add('on');
    }
  };
  buttons.forEach(b=> b.addEventListener('click', ev=>{
    ev.stopPropagation();
    group.value = b.dataset.value;
    if(onChange) onChange();
  }));
  return group;
}
// Path stays a real dropdown: its two options need words to tell apart,
// where the others read fine as symbols.
const styleRoutingSel = document.getElementById('styleRouting');
styleRoutingSel.addEventListener('change', ()=> applyLiveEdgeStyle());
styleRoutingSel.addEventListener('click', ev=> ev.stopPropagation());
dressSelect(styleRoutingSel);
/* The connector's paint — 'default', 'solid' or 'gradient' — as one value; on
   the panel it is Fill (inherited or custom) and a gradient switch. */
const styleFillSel = document.getElementById('styleFill');
const styleGradientBtn = document.getElementById('styleGradient');
const stylePaintMode = {
  get value(){
    if(styleFillSel.value !== 'custom') return 'default';
    return styleGradientBtn.classList.contains('on') ? 'gradient' : 'solid';
  },
  set value(v){
    styleFillSel.value = v === 'default' ? 'default' : 'custom';
    styleGradientBtn.classList.toggle('on', v === 'gradient');
  }
};
styleFillSel.addEventListener('change', ()=>{ syncColorRow(); applyLiveEdgeStyle(); });
styleFillSel.addEventListener('click', ev=> ev.stopPropagation());
dressSelect(styleFillSel);
styleGradientBtn.addEventListener('click', ev=>{
  ev.stopPropagation();
  if(styleGradientBtn.disabled) return;
  styleGradientBtn.classList.toggle('on');
  syncColorRow(); applyLiveEdgeStyle();
});
{
  const btn = document.getElementById('styleAddCallout');
  if(btn) btn.addEventListener('click', ev=>{
    ev.stopPropagation();
    if(leaderPick){ endCalloutPick(); clearStyleStatus(); return; }
    beginCalloutPick();
  });
}
const styleColorInput = document.getElementById('styleColor');
const styleColor2Input = document.getElementById('styleColor2');
const styleColorRow = document.getElementById('styleColorRow');

// Shows only the fields the chosen paint mode actually uses.
function syncColorRow(){
  const mode = stylePaintMode.value;
  styleColorRow.hidden = mode === 'default';
  enableHexSquare(styleColor2Input, mode === 'gradient');
  readHex(styleColorInput); readHex(styleColor2Input);
  paintHexSquare(styleColorInput);
  paintHexSquare(styleColor2Input);
}

const edgeStyleLabelEl = document.getElementById('edgeStyleLabel');
const styleStatusEl = document.getElementById('styleStatus');
function setStyleStatus(kind, msg){ styleStatusEl.className = 'editor-status show ' + kind; styleStatusEl.textContent = msg; }
function clearStyleStatus(){ styleStatusEl.className = 'editor-status'; styleStatusEl.textContent = ''; }

function isDefaultEdgeStyle(style){
  return style.routing===DEFAULT_EDGE_STYLE.routing && style.dash===DEFAULT_EDGE_STYLE.dash &&
    style.arrow===DEFAULT_EDGE_STYLE.arrow && !style.arrowIn && !style.teeOut && !style.teeIn && !style.openOut && !style.openIn && !style.barEnd && !style.plane && !style.sinusoid &&
    !style.note && !style.color &&
    !style.gradient && !style.fromSide && !style.toSide && !style.fromRing && !style.toRing &&
    style.fromPort == null && style.toPort == null &&
    style.square !== false && !(style.bends && style.bends.length) && !(style.weight && style.weight !== 1);
}
function setEdgeStyleOverride(from, to, style){
  const idx = EDGE_STYLES.findIndex(s=>s.from===from && s.to===to);
  if(isDefaultEdgeStyle(style)){
    if(idx>=0) EDGE_STYLES.splice(idx,1);
  } else if(idx>=0){
    EDGE_STYLES[idx] = {from,to,...style};
  } else {
    EDGE_STYLES.push({from,to,...style});
  }
}
// Positions the (already-visible) popover near the click that opened it,
// clamped so it never runs off the edge of the chart area.
function positionEdgePopover(evt){
  // edgePopover's nearest positioned ancestor is .main (not .app — .main is
  // itself position:relative), so its left/top are relative to .main.
  const host = document.querySelector('.app > .main').getBoundingClientRect();
  const rect = edgePopover.getBoundingClientRect();
  const margin = 10;
  let x = 16, y = 16;
  if(evt && typeof evt.clientX === 'number'){
    x = evt.clientX - host.left + 14;
    y = evt.clientY - host.top + 14;
  }
  x = Math.max(margin, Math.min(x, host.width - rect.width - margin));
  y = Math.max(margin, Math.min(y, host.height - rect.height - margin));
  edgePopover.style.left = x + 'px';
  edgePopover.style.top = y + 'px';
  keepClearOfEntryPanel(edgePopover);
}

