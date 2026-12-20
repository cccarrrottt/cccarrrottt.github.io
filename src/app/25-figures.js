/* Placing and sizing a figure in a comment: carry it, or pull its corner, as
   elsewhere on the chart. */
const FIGURE_DRAG_SLOP = 4;      // px before a press becomes a carry
let figureDrag = null;
let figureSize = null;

/* The width of the figure's column: the surface's content box. */
function surfaceColumnWidth(surface){
  const cs = getComputedStyle(surface);
  const pad = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
  return Math.max(20, surface.clientWidth - pad);
}
/* Where a carried figure would land: between two of the surface's own
   lines, chosen by which half of which line the pointer is in. */
function figureDropSpot(surface, y){
  const kids = [...surface.children].filter(k=> k !== figureDrag.mark);
  for(const k of kids){
    const r = k.getBoundingClientRect();
    if(y < r.top + r.height/2) return {node:k, before:true};
    if(y <= r.bottom) return {node:k, before:false};
  }
  const last = kids[kids.length - 1];
  return last ? {node:last, before:false} : null;
}
function wireFigureHandles(surface, textarea){
  surface.addEventListener('mousedown', ev=>{
    if(ev.button !== 0 || surface.classList.contains('locked')) return;
    const grip = ev.target.closest && ev.target.closest('.fig-grip');
    const fig = ev.target.closest && ev.target.closest('.rich-figure');
    if(!fig || !surface.contains(fig)) return;
    if(grip){
      ev.preventDefault(); ev.stopPropagation();
      figureSize = {surface, textarea, fig,
                    column: surfaceColumnWidth(surface),
                    startX: ev.clientX,
                    startW: fig.getBoundingClientRect().width};
      fig.classList.add('sizing');
      return;
    }
    /* A video's own controls are inside the figure and are the reason the
       clip is there at all — pressing play must not pick the figure up. */
    if(ev.target.tagName === 'VIDEO') return;
    ev.preventDefault();
    figureDrag = {surface, textarea, fig, startX: ev.clientX, startY: ev.clientY,
                  moved: false, mark: null, spot: null};
  });
}
window.addEventListener('mousemove', ev=>{
  if(figureSize){
    const w = clampFigureWidth(
      (figureSize.startW + (ev.clientX - figureSize.startX)) / figureSize.column * 100);
    if(w){ figureSize.fig.dataset.w = w; figureSize.fig.style.width = w + '%'; }
    return;
  }
  if(!figureDrag) return;
  const st = figureDrag;
  if(!st.moved){
    if(Math.hypot(ev.clientX - st.startX, ev.clientY - st.startY) < FIGURE_DRAG_SLOP) return;
    st.moved = true;
    st.fig.classList.add('dragging');
    document.body.classList.add('figure-dragging');
    st.mark = document.createElement('div');
    st.mark.className = 'rich-drop-mark';
    st.mark.contentEditable = 'false';
  }
  const spot = figureDropSpot(st.surface, ev.clientY);
  st.spot = spot;
  if(spot){
    if(spot.before) st.surface.insertBefore(st.mark, spot.node);
    else st.surface.insertBefore(st.mark, spot.node.nextSibling);
  }
}, true);
window.addEventListener('mouseup', ()=>{
  if(figureSize){
    const st = figureSize; figureSize = null;
    st.fig.classList.remove('sizing');
    st.textarea.value = richHtmlToMarkup(st.surface);
    st.surface.dispatchEvent(new Event('input', {bubbles:true}));
    return;
  }
  const st = figureDrag; figureDrag = null;
  if(!st) return;
  document.body.classList.remove('figure-dragging');
  st.fig.classList.remove('dragging');
  if(!st.moved || !st.mark || !st.mark.parentNode){
    if(st.mark && st.mark.parentNode) st.mark.remove();
    return;
  }
  /* The figure moves as its own line. */
  const line = document.createElement('div');
  const oldLine = st.fig.parentNode;
  line.appendChild(st.fig);
  st.mark.parentNode.insertBefore(line, st.mark);
  st.mark.remove();
  /* And the line it came out of goes if there is nothing left in it. */
  if(oldLine && oldLine !== st.surface && oldLine.parentNode === st.surface &&
     !oldLine.textContent.trim() && !oldLine.querySelector('img,video,.rich-figure')){
    oldLine.remove();
  }
  st.textarea.value = richHtmlToMarkup(st.surface);
  st.surface.dispatchEvent(new Event('input', {bubbles:true}));
}, true);


/* Every toolbar names the one surface it acts on. */
// The A button takes its colour from the hex box beside it in the same
// toolbar, so each toolbar carries its own current colour.
function toolbarHex(btn){
  const bar = btn.closest('.mini-toolbar');
  const box = bar && bar.querySelector('.tb-hex');
  return box ? hexFieldValue(box.value) : null;
}
document.querySelectorAll('.mini-toolbar button').forEach(btn=>{
  btn.addEventListener('mousedown', ev=> ev.preventDefault());  // keep the selection alive
  btn.addEventListener('click', (ev)=>{
    ev.stopPropagation();
    /* Named, always: a button with no target is a bug. */
    const targetId = btn.dataset.wrapTarget;
    if(!targetId) return;
    const kind = btn.dataset.wrap;
    const arg = kind === 'color' ? toolbarHex(btn) : undefined;
    const rec = richFields.get(targetId);
    if(!rec) return;
    applyRichCommand(rec.surface, kind, arg);
    rec.textarea.value = richHtmlToMarkup(rec.surface);
    // Bold, colour and the rest show up on the entry as you apply them,
    // the same as typing does.
    if(targetId === 'nodeEditorText') queueLabelPreview();
  });
});
/* ---- a colour is a square
   Every colour is a square; pressed, it becomes the box its code is typed in.
   Enter or leaving keeps, Escape restores, empty removes. */
/* Every colour field keeps its # at the front. */
const HEX_FIELD = '.hex-box, .tb-hex';
function hexFieldValue(v){ return v.trim() === '#' ? '' : v.trim(); }
// What each field held when it was entered: one left as empty as it came
// changed nothing, and must not say it did.
const hexFieldEnteredEmpty = new WeakSet();
document.addEventListener('focusin', ev=>{
  const f = ev.target;
  if(!f || !f.matches || !f.matches(HEX_FIELD)) return;
  if(hexFieldValue(f.value)) hexFieldEnteredEmpty.delete(f);
  else { hexFieldEnteredEmpty.add(f); f.value = '#'; }
}, true);
document.addEventListener('input', ev=>{
  const f = ev.target;
  if(!f || !f.matches || !f.matches(HEX_FIELD)) return;
  // Only while somebody is typing in it: a field emptied as it is left
  // (below), or written by the program, is taken as it is.
  if(document.activeElement !== f) return;
  hexFieldEnteredEmpty.delete(f);
  const v = f.value, at = f.selectionStart == null ? v.length : f.selectionStart;
  const want = '#' + v.replace(/[#\s]/g, '');
  if(v === want) return;
  // The caret stays after the same characters it was after.
  const kept = v.slice(0, at).replace(/[#\s]/g, '').length;
  f.value = want;
  try{ f.setSelectionRange(kept + 1, kept + 1); }catch(e){}
}, true);
document.addEventListener('keydown', ev=>{
  const f = ev.target;
  if(!f || !f.matches || !f.matches(HEX_FIELD)) return;
  const a = f.selectionStart, b = f.selectionEnd;
  if(a !== b) return;
  if((ev.key === 'Backspace' && a <= 1) || (ev.key === 'Delete' && a === 0)) ev.preventDefault();
}, true);
/* A paste goes in without # and spaces, before the field's length cuts it. */
document.addEventListener('paste', ev=>{
  const f = ev.target;
  if(!f || !f.matches || !f.matches(HEX_FIELD) || !ev.clipboardData) return;
  const text = ev.clipboardData.getData('text').replace(/[#\s]/g, '');
  ev.preventDefault();
  f.setRangeText(text, f.selectionStart, f.selectionEnd, 'end');
  f.dispatchEvent(new Event('input', {bubbles: true}));
}, true);
document.addEventListener('focusout', ev=>{
  const f = ev.target;
  if(f && f.matches && f.matches(HEX_FIELD) && f.value.trim() === '#'){
    f.value = '';
    if(!hexFieldEnteredEmpty.has(f)) f.dispatchEvent(new Event('input', {bubbles: true}));
  }
}, true);
/* The square in front of a field. `fallback` is shown while empty (an inherited
   colour, or dashed "none"); `onEnter` for a field whose Enter acts; `onClick`
   for a square whose click acts. */
function squareForHexInput(input, o){
  if(!input) return null;
  o = o || {};
  const sq = document.createElement('button');
  sq.type = 'button';
  sq.className = 'hex-square' + (o.cls ? ' ' + o.cls : '');
  // A toolbar's field is found by what it colours; so is its square.
  if(input.dataset.hexFor) sq.dataset.hexSquareFor = input.dataset.hexFor;
  input.before(sq);
  input.classList.add('hex-box', 'hex-shut');
  const paint = ()=>{
    const v = hexFieldValue(input.value), ok = HEX_RE.test(v);
    const fb = o.fallback ? o.fallback() : null;
    sq.style.background = ok ? v : (fb || '');
    // Dashed only when there is no colour at all: an inherited one is shown,
    // with the dashed edge a default colour wears (.inherited).
    sq.classList.toggle('unset', !ok && !fb);
    sq.classList.toggle('inherited', (!ok && !!fb) || (ok && !!o.isDefault && !!o.isDefault()));
    sq.title = (ok ? v : fb ? `${fb} — inherited` : 'No colour set') +
               (o.title ? ` — ${o.title}` : '') +
               (o.onClick ? '; click to use it, double-click to change it' : '; press to change');
    input.style.setProperty('--swatch', ok ? v : (fb || 'transparent'));
  };
  let was = null, prefilled = null;
  const isOpen = ()=> !input.classList.contains('hex-shut');
  const open = ()=>{
    if(isOpen()) return;
    const cur = openHexBox.current;
    if(cur && cur.box !== input) cur.close(true);
    openHexBox.current = {box: input, close: keep=> close(keep)};
    was = input.value;
    /* An empty field opens on the colour in use, to be typed over. */
    prefilled = null;
    if(!HEX_RE.test(hexFieldValue(input.value)) && o.fallback){
      const fb = o.fallback();
      if(fb && HEX_RE.test(fb)){ prefilled = fb.toLowerCase(); input.value = fb; }
    }
    sq.classList.add('hex-shut');
    input.classList.remove('hex-shut');
    input.focus();
    input.select();
  };
  const close = keep=>{
    if(!isOpen()) return;
    if(openHexBox.current && openHexBox.current.box === input) openHexBox.current = null;
    // Kept only when it is a colour, or empty; anything else is put back.
    const v = hexFieldValue(input.value);
    if(prefilled && v.toLowerCase() === prefilled) input.value = was;
    prefilled = null;
    if(keep && v !== '' && !HEX_RE.test(v)) keep = false;
    if(!keep && was !== null && input.value !== was){
      input.value = was;
      input.dispatchEvent(new Event('input', {bubbles:true}));
    }
    input.classList.add('hex-shut');
    sq.classList.remove('hex-shut');
    paint();
  };
  sq.addEventListener('mousedown', ev=>{
    ev.stopPropagation();
    /* A toolbar's square must not take the selection away from the words
       it is about to colour — see rememberSurfaceSelection. */
    if(o.keepSelection) ev.preventDefault();
    if(o.onPress) o.onPress();
  });
  sq.addEventListener('click', ev=>{
    ev.stopPropagation();
    if(o.onClick) o.onClick(input.value.trim());
    else open();
  });
  if(o.onClick){
    sq.addEventListener('dblclick', ev=>{ ev.stopPropagation(); open(); });
    // A long press on a phone ends in contextmenu; so does a right click.
    sq.addEventListener('contextmenu', ev=>{ ev.preventDefault(); ev.stopPropagation(); open(); });
  }
  input.addEventListener('input', paint);
  input.addEventListener('keydown', ev=>{
    if(ev.key !== 'Enter' && ev.key !== 'Escape') return;
    ev.preventDefault();
    ev.stopPropagation();
    if(ev.key === 'Enter'){
      if(o.onEnter) o.onEnter(input.value.trim());
      close(true);
    } else close(false);
  });
  input.addEventListener('blur', ()=> close(true));
  const rec = {square: sq, paint, open, close};
  input._hexSquare = rec;
  paint();
  return rec;
}
/* One code open at a time: pressing another square keeps the open code and
   opens the new one. */
function pathToSquare(el){
  const steps = [];
  let at = el;
  while(at && at.parentElement && !at.id){
    steps.unshift(Array.prototype.indexOf.call(at.parentElement.children, at));
    at = at.parentElement;
  }
  const root = at && at.id ? at.id : null;
  return ()=>{
    let n = root ? document.getElementById(root) : null;
    for(const i of steps){ if(!n) return null; n = n.children[i]; }
    return n;
  };
}
const HEX_SQUARE_SEL = '.hex-square, .swatch-pick';
document.addEventListener('pointerdown', ev=>{
  const cur = openHexBox.current;
  const sq = cur && ev.target.closest && ev.target.closest(HEX_SQUARE_SEL);
  if(!sq || sq.disabled) return;
  ev.preventDefault();
  ev.stopPropagation();
  const find = pathToSquare(sq);
  cur.close(true);
  const again = find();
  if(again && again.matches(HEX_SQUARE_SEL)){
    const field = again.classList.contains('hex-square') ? again.nextElementSibling : null;
    if(field && field._hexSquare) field._hexSquare.open();
    else again.click();
  }
  /* Only after the square opened, and only this press's click. */
  const swallow = e=>{ e.stopPropagation(); e.preventDefault(); drop(); };
  const drop = ()=>{
    document.removeEventListener('click', swallow, {capture: true});
    document.removeEventListener('pointerdown', drop, {capture: true});
  };
  document.addEventListener('click', swallow, {capture: true});
  setTimeout(()=> document.addEventListener('pointerdown', drop, {capture: true}), 0);
  setTimeout(drop, 600);
}, true);
/* The square follows its field: repainted after the field was written to
   by the program, and shown or hidden with it. */
function paintHexSquare(input){
  if(input && input._hexSquare) input._hexSquare.paint();
}
function showHexSquare(input, on){
  if(!input || !input._hexSquare) return;
  if(!on) input._hexSquare.close(true);
  input._hexSquare.square.style.display = on ? '' : 'none';
}
/* Seen but not in use (a gradient's second colour while off): greyed in place. */
function enableHexSquare(input, on){
  if(!input || !input._hexSquare) return;
  if(!on) input._hexSquare.close(true);
  input._hexSquare.square.disabled = !on;
}
/* A list of colours is a row of squares and a dashed one to add. Emptied, a
   colour leaves the list; the comma-separated field remains the value. */
/* `inherited`: the squares show a colour handed down (.inherited, dashed). */
/* `fallback` is the colour an empty list stands for, which its one
   square then shows, dashed, rather than a blank to press. */
function wireSwatchStrip(inputId, stripId, inherited, fallback){
  const input = document.getElementById(inputId);
  const strip = document.getElementById(stripId);
  if(!input || !strip) return;
  input.classList.add('hex-shut');
  const write = (parts)=>{
    input.value = parts.join(', ');
    input.dispatchEvent(new Event('input', {bubbles:true}));
    input.dispatchEvent(new Event('blur'));
    if(typeof flushNodeEditCommit === 'function') flushNodeEditCommit();
  };
  const paint = ()=>{
    strip.innerHTML = '';
    const parts = input.value.split(',').map(s=>s.trim()).filter(Boolean);
    parts.forEach((c, i)=>{
      const chip = document.createElement('span');
      chip.className = 'swatch-chip swatch-pick';
      const ok = HEX_RE.test(c);
      if(ok && inherited && inherited()) chip.classList.add('inherited');
      chip.style.background = ok ? c : 'transparent';
      chip.title = (ok ? c : c + ' — not a valid hex color') + '; press to change, empty to remove';
      if(!ok) chip.style.boxShadow = '0 0 0 1px var(--accent) inset';
      chip.addEventListener('mousedown', ev=> ev.stopPropagation());
      chip.addEventListener('click', ev=>{
        ev.stopPropagation();
        if(readOnlyView) return;
        openHexBox(chip, {value: c, placeholder: c, swatch: ok ? c : null,
          onCommit: v=>{
            const next = parts.slice();
            if(v) next[i] = v; else next.splice(i, 1);
            if(next.join(', ') !== parts.join(', ')) write(next);
          }});
      });
      strip.appendChild(chip);
    });
    /* An empty list draws the dashed add square, not the word "default". */
    const add = document.createElement('span');
    const fb = !parts.length && fallback ? fallback() : null;
    add.className = 'swatch-chip swatch-pick ' + (fb ? 'inherited' : 'swatch-blank');
    if(fb) add.style.background = fb;
    add.title = parts.length ? 'Add another colour'
      : fb ? `${fb} — the default; press to set one` : 'No colour set — the default is used; press to set one';
    add.addEventListener('mousedown', ev=> ev.stopPropagation());
    add.addEventListener('click', ev=>{
      ev.stopPropagation();
      if(readOnlyView) return;
      openHexBox(add, {value: '', placeholder: fb || input.placeholder || '#20242b', swatch: fb,
        onCommit: v=>{ if(v) write(parts.concat([v])); }});
    });
    strip.appendChild(add);
  };
  input.addEventListener('input', paint);
  paint();
  return paint;
}
const paintEditSwatches = wireSwatchStrip('editColorsInput', 'editColorsSwatches', ()=>{
  const n = selectedId && nodes.get(selectedId);
  const v = hexFieldValue(document.getElementById('editColorsInput').value).toLowerCase();
  return !!n && !(n.ownColors && n.ownColors.length) && v === drawnColorText(n).toLowerCase();
});
const paintEditBgSwatches = wireSwatchStrip('editBgInput', 'editBgSwatches', null,
  ()=> selectedId ? entryGroundShown(selectedId) : null);
/* The background field: empty means on the paper, and stays empty. Reset
   empties it. */
{
  const field = document.getElementById('editBgInput');
  const reset = document.getElementById('editBgReset');
  if(field && reset){
    const sync = ()=>{
      reset.disabled = !hexFieldValue(field.value);
      reset.title = reset.disabled ? 'This entry is already on the paper'
                                   : 'Back to the paper';
    };
    reset.addEventListener('click', ev=>{
      ev.stopPropagation();
      if(!hexFieldValue(field.value)) return;
      field.value = '';
      if(paintEditBgSwatches) paintEditBgSwatches();
      field.dispatchEvent(new Event('input', {bubbles:true}));
      flushNodeEditCommit();
      sync();
    });
    field.addEventListener('input', sync);
    window.syncBgResetState = sync;
  }
}
/* Emptying the border field restores the default. */
{
  const field = document.getElementById('editColorsInput');
  let restoreTimer = null;
  const restoreIfEmpty = ()=>{
    if(hexFieldValue(field.value) !== '') return;
    const n = selectedId && nodes.get(selectedId);
    field.value = n ? drawnColorText(n) : DEFAULT_NODE_COLOR;
    if(paintEditSwatches) paintEditSwatches();
    field.dispatchEvent(new Event('input', {bubbles:true}));
  };
  field.addEventListener('input', ()=>{
    clearTimeout(restoreTimer);
    if(hexFieldValue(field.value) === '') restoreTimer = setTimeout(restoreIfEmpty, 700);
  });
  field.addEventListener('blur', ()=>{ clearTimeout(restoreTimer); restoreIfEmpty(); });
}

// The hex boxes keep a live swatch of what the A button will apply, and
// must not steal focus from the text being coloured.
/* Black, like every other "no colour set yet" field on the chart. The old
   default was the accent, which meant the box always suggested a change. */
const DEFAULT_TEXT_COLOR = '#20242b';
document.querySelectorAll('.tb-hex[data-hex-for]').forEach(box=>{
  const paint = ()=>{
    const v = hexFieldValue(box.value);
    const ok = HEX_RE.test(v);
    box.classList.toggle('bad', !ok);
    // Empty draws an empty swatch, the same as an unset border colour does,
    // rather than a stale colour that no longer describes the field.
    box.style.setProperty('--swatch', ok ? v : 'transparent');
  };
  /* As the border field: emptying restores the default, after a pause so
     select-all-and-retype is not fought. */
  let restoreTimer = null;
  const restoreIfEmpty = ()=>{
    if(hexFieldValue(box.value) !== '') return;
    box.value = DEFAULT_TEXT_COLOR;
    paint();
  };
  box.addEventListener('input', ()=>{
    paint();
    clearTimeout(restoreTimer);
    if(hexFieldValue(box.value) === '') restoreTimer = setTimeout(restoreIfEmpty, 700);
  });
  box.addEventListener('blur', ()=>{ clearTimeout(restoreTimer); restoreIfEmpty();
    /* The held highlight goes when the caret moves elsewhere. */
    paintHeldSelection(null); });
  box.addEventListener('click', ev=> ev.stopPropagation());

  /* Focusing the hex box keeps the text selection: remembered on the way in,
     restored on the way out. */
  box.addEventListener('focus', ()=> rememberSurfaceSelection(box));
  if(!hexFieldValue(box.value)) box.value = DEFAULT_TEXT_COLOR;
  paint();
  /* Behind its square: a click puts its colour on the chosen words; a double
     click opens the code with them held. */
  squareForHexInput(box, {
    keepSelection: true,
    title: 'the colour of the chosen words',
    /* The ink the words have when nobody coloured them is a default like
       any other, and wears the same dashed edge. */
    isDefault: ()=> hexFieldValue(box.value).toLowerCase() === String(DEFAULT_TEXT_COLOR).toLowerCase(),
    onPress: ()=> rememberSurfaceSelection(box),
    onClick: v=>{ if(HEX_RE.test(v)) applyHexFromBox(box, v); },
    onEnter: v=>{ if(HEX_RE.test(v)) applyHexFromBox(box, v); }
  });
});

/* The words a toolbar was last pointed at, so a trip to the hex box and
   back does not lose them. */
const heldSelection = new Map();
function surfaceForHexBox(box){
  const bar = box.closest('.mini-toolbar');
  return bar ? surfaceForToolbar(bar) : null;
}
/* The remembered words stay visibly chosen while the hex box has focus. */
const heldHighlight = (()=>{
  try{
    if(typeof Highlight !== 'function' || !window.CSS || !CSS.highlights) return null;
    const h = new Highlight();
    CSS.highlights.set('held-selection', h);
    return h;
  }catch(e){ return null; }
})();
function paintHeldSelection(range){
  if(!heldHighlight) return;
  try{
    heldHighlight.clear();
    if(range) heldHighlight.add(range);
  }catch(e){}
}
/* The last run picked in any editing surface, since a scripted focus change
   clears the live selection. */
let lastSurfaceRange = null;   // {surface, range}
document.addEventListener('selectionchange', ()=>{
  const sel = window.getSelection && window.getSelection();
  if(!sel || !sel.rangeCount) return;
  const r = sel.getRangeAt(0);
  if(r.collapsed) return;
  const c = r.commonAncestorContainer;
  const host = c && c.nodeType === 1 ? c : (c && c.parentNode);
  const surface = host && host.closest ? host.closest('.rich-surface') : null;
  if(surface) lastSurfaceRange = {surface, range: r.cloneRange()};
});
/* Reset clears the whole text's formatting, so its own colour returns. */
document.querySelectorAll('[data-hex-reset]').forEach(btn=>{
  btn.addEventListener('mousedown', ev=> ev.preventDefault());
  btn.addEventListener('click', ev=>{
    ev.stopPropagation();
    /* On a field with colour it sits by the hex box; on a connector's note and
       a callout, written in the line's ink, it is alone. */
    const box = btn.parentNode.querySelector('.tb-hex');
    const surface = box ? surfaceForHexBox(box)
                        : surfaceForToolbar(btn.closest('.mini-toolbar'));
    if(!surface) return;
    if(box) heldSelection.delete(box);
    paintHeldSelection(null);
    surface.focus({preventScroll:true});
    const all = document.createRange();
    all.selectNodeContents(surface);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(all);
    /* Everything, not only the colour. */
    if(box) applyRichCommand(surface, 'uncolor');
    applyRichCommand(surface, 'unfont');
    applyRichCommand(surface, 'unsize');
    applyRichCommand(surface, 'unstyle');
    if(box){
      box.value = DEFAULT_TEXT_COLOR;
      box.dispatchEvent(new Event('input', {bubbles:true}));
    } else {
      // No box to fire the commit for us, so the field says so itself.
      surface.dispatchEvent(new Event('input', {bubbles:true}));
    }
  });
});

['detailNoteInput','nodeEditorText','chartTaglineField']
  .forEach(id=> makeRichField(document.getElementById(id)));
/* The line under the wordmark, in About (showTagline, 20-about.js):
   taken on Enter, or when the caret leaves it for anything but its own
   toolbar. */
{
  const f = document.getElementById('chartTaglineField');
  const rec = f && richFields.get(f.id);
  if(rec){
    setRichEnter(f.id, takeTagline);
    rec.surface.addEventListener('focusout', ev=>{
      const bar = document.getElementById('chartTaglineBar');
      if(bar && ev.relatedTarget && bar.contains(ev.relatedTarget)) return;
      takeTagline();
    });
    taglineFieldReady = true;
    showTagline();
  }
}
/* The note is a document (the owner's list of 19.11): Enter starts the
   next line, as in any editor, and the note is settled as it is written. */
makeRichDocument(document.getElementById('detailNoteInput'));
/* Typing redraws the element on the next frame. Captions, callouts and
   connector notes are written on the drawing by one field. */
['nodeEditorText'].forEach(id=>{
  const rec = richFields.get(id);
  if(!rec) return;
  rec.surface.addEventListener('input', ()=> queueLabelPreview());
});


/* The note editor in the detail drawer, opened where it stands. */
const detailNoteInput = document.getElementById('detailNoteInput');
const detailNoteEditBtn = document.getElementById('detailNoteEdit');
const detailNoteToolbar = document.getElementById('detailNoteToolbar');
const detailNoteSurface = richFields.get('detailNoteInput').surface;
let detailNoteEditing = false;

function setDetailNoteEditing(on){
  detailNoteEditing = on;
  setEditable(detailNoteSurface, on ? 'true' : 'false');
  detailNoteSurface.classList.toggle('locked', !on);
  detailNoteSurface.classList.toggle('doc-open', on);
  // The inline min-height from makeRichField outranks .locked, so it is cleared
  // by hand.
  detailNoteSurface.style.minHeight = '';
  detailNoteToolbar.style.display = on ? '' : 'none';
  detailNoteEditBtn.classList.toggle('active', on);
  if(!on) closeRulePanel();
  if(on){
    detailNoteSurface.focus();
    /* At the end of what is written: inside the last line, or the last
       item of a list that ends it — never between a list's items. */
    let last = detailNoteSurface.lastElementChild;
    while(last && /^(UL|OL)$/.test(last.tagName) && last.lastElementChild) last = last.lastElementChild;
    placeCaret(last || detailNoteSurface, true);
  }
}
function showDetailNote(markup){
  setRichValue(detailNoteInput, markup);
  setDetailNoteEditing(false);
  syncNoteExpandBtn();
}
/* No full-size button for an empty note. */
function syncNoteExpandBtn(){
  const btn = document.getElementById('detailNoteExpand');
  if(!btn) return;
  const text = (detailNoteInput && detailNoteInput.value || '').trim();
  btn.style.display = text ? '' : 'none';
}
/* The note settles as it is written, like every other field. */
let detailNoteUndoPushed = false;
let detailNoteTimer = 0;
let detailNoteOwner = null;      // the entry the open editor belongs to
function flushDetailNoteCommit(){
  if(detailNoteTimer){ clearTimeout(detailNoteTimer); detailNoteTimer = 0; }
  commitDetailNote();
}
detailNoteSurface.addEventListener('input', ()=>{
  syncNoteExpandBtn();
  if(detailNoteEditing) queueDetailNoteCommit();
});
detailNoteSurface.addEventListener('blur', ()=>{ if(detailNoteEditing) flushDetailNoteCommit(); });
detailNoteEditBtn.onclick = (ev)=>{
  ev.stopPropagation();
  if(!selectedId || readOnlyView) return;
  if(detailNoteEditing){ flushDetailNoteCommit(); setDetailNoteEditing(false); return; }
  detailNoteOwner = selectedId;
  detailNoteUndoPushed = false;
  setDetailNoteEditing(true);
};

// Colours are typed as hex rather than picked from a swatch, so an exact
// value can be pasted in and read back out. HEX_RE is in 01-store.js.
function readHex(input){
  // A field holding only its # is an empty one (see HEX_FIELD).
  const v = hexFieldValue(input.value);
  const ok = HEX_RE.test(v);
  input.classList.toggle('bad', v !== '' && !ok);
  return ok ? v : null;
}
function openHexBox(anchor, o){
  if(!anchor || !anchor.isConnected) return null;
  const box = document.createElement('input');
  box.type = 'text';
  box.className = 'hex-box';
  box.maxLength = 9;
  box.spellcheck = false;
  box.value = o.value || '';
  box.placeholder = o.placeholder || '';
  if(o.title) box.title = o.title;
  const show = ()=>{
    const v = box.value.trim();
    box.classList.toggle('bad', !!v && !HEX_RE.test(v));
    box.style.setProperty('--swatch', HEX_RE.test(v) ? v : (o.swatch || 'transparent'));
  };
  show();
  anchor.replaceWith(box);
  let done = false;
  const finish = keep=>{
    if(done) return;
    done = true;
    if(openHexBox.current && openHexBox.current.box === box) openHexBox.current = null;
    const v = hexFieldValue(box.value);
    if(box.isConnected) box.replaceWith(anchor);
    if(keep && (v === '' || HEX_RE.test(v))) o.onCommit(v || null);
    else if(o.onCancel) o.onCancel();
  };
  box.addEventListener('mousedown', ev=> ev.stopPropagation());
  box.addEventListener('click', ev=> ev.stopPropagation());
  box.addEventListener('input', show);
  box.addEventListener('keydown', ev=>{
    ev.stopPropagation();
    if(ev.key === 'Enter'){ ev.preventDefault(); finish(true); }
    if(ev.key === 'Escape'){ ev.preventDefault(); finish(false); }
  });
  box.addEventListener('blur', ()=> finish(true));
  openHexBox.current = {box, close: keep=> finish(keep)};
  box.focus();
  box.select();
  return box;
}
