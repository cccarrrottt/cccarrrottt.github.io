/* Rich text fields: labels, tabs and notes are stored as markup (**bold**,
   *italic*, [[base|ruby]]) and edited on a contenteditable surface showing the
   formatting. */

function markupToRichHtml(markup){
  /* Parsed first, broken into lines afterwards, so formatting may span a line
     break. */
  const runs = tokenizeLabel(String(markup == null ? '' : markup), {media:true, blocks:true});
  const lines = [[]];
  runs.forEach(t=>{
    const text = (t.type === 'plain') ? (t.text || '') : null;
    if(text === null || text.indexOf('\n') < 0){ lines[lines.length-1].push(t); return; }
    text.split('\n').forEach((part, i)=>{
      if(i > 0) lines.push([]);
      if(part !== '') lines[lines.length-1].push(Object.assign({}, t, {text:part}));
    });
  });
  /* A note's lists and dividers are lines of their own (flattenNoteBlocks):
     consecutive items are one <ul>/<ol>, a divider is one element the caret
     steps over. */
  const lineHtml = ls=> ls.length ? runsToHtml(flattenNoteBlocks(ls)) : '<br>';
  let html = '', list = null;
  const closeList = ()=>{ if(list){ html += `</${list}>`; list = null; } };
  lines.forEach((ls, i)=>{
    const head = ls[0];
    if(head && head.type === 'li'){
      if(list !== head.list){ closeList(); list = head.list; html += `<${list}>`; }
      html += `<li>${lineHtml(ls.slice(1))}</li>`;
      return;
    }
    closeList();
    if(head && head.type === 'rule'){
      html += noteRuleHtml(head.line, head.title);
      const rest = ls.slice(1);
      if(rest.length || i === lines.length - 1) html += `<div>${lineHtml(rest)}</div>`;
      return;
    }
    html += `<div>${lineHtml(ls)}</div>`;
  });
  closeList();
  return html;
}
/* One divider as the editor and the full-size note show it: a line in an
   underline style, inset, its title in a gap. */
function noteRuleHtml(line, title){
  const kind = LINE_STYLES[line] ? line : 'solid';
  const t = String(title || '');
  return `<div class="note-rule" contenteditable="false" data-line="${kind}" data-title="${escapeHtml(t)}">` +
         (t ? `<span class="note-rule-title">${escapeHtml(t)}</span>` : '') + `</div>`;
}

// Colour can arrive as an inline style or, from execCommand on some
// engines, as <font color>. Both normalize to a hex string.
function rgbToHex(v){
  const m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(v);
  if(!m) return null;
  return '#' + [1,2,3].map(i=> Number(m[i]).toString(16).padStart(2,'0')).join('');
}
/* HTML → markup with a stack of open wrappers, each opener written only once
   something real follows. Stickers and citations are atomic tokens. */
/* `opts.rubyHalf`: text going inside a reading, where `|` and `]` are escaped
   in the text. */

const richFields = new Map();   // textarea id -> {textarea, surface}
/* What Enter does once a field has settled; fields with their own button name
   it here. */
/* Whether the keyboard is on screen: a finger has been used and the device's
   pointer is coarse. */
/* How many empty lines a field's surface ends in, past its last words:
   the editor keeps one break more than it shows, so the last is not one. */
function openLinesAtEnd(textarea){
  const rec = textarea && richFields.get(textarea.id);
  if(!rec) return 0;
  const tail = /\n*$/.exec(rec.surface.innerText || '')[0].length;
  return Math.max(0, tail - 1);
}
const richEnterActions = new Map();
/* A field whose Enter is a new line wherever it is typed — the in-node
   field, written as a note is — settles on Ctrl+Enter instead. */
const richEnterBreaks = new Set();
function setRichEnter(id, fn, opts){
  richEnterActions.set(id, fn);
  if(opts && opts.breaks) richEnterBreaks.add(id); else richEnterBreaks.delete(id);
}
function setRichValue(textarea, markup){
  textarea.value = markup;
  const rec = richFields.get(textarea.id);
  if(rec) rec.surface.innerHTML = markupToRichHtml(markup);
}
/* dropEmptyReadings, which lets go of a reading typed away to nothing, is
   in 25b-rich-text.js: only an editor types in these fields. */
function wordInReadingOnly(surface){
  const pick = (x, y)=>{
    const r = readingWordAt(surface, x, y);
    if(!r) return;
    const sel = window.getSelection();
    sel.removeAllRanges(); sel.addRange(r);
  };
  surface.addEventListener('dblclick', ev=> pick(ev.clientX, ev.clientY));
  /* A long press picks a word as a double click does, and settles it a
     moment after: the pick is put right once the browser has made it. */
  let press = null;
  surface.addEventListener('pointerdown', ev=>{
    press = ev.pointerType === 'mouse' ? null : {x: ev.clientX, y: ev.clientY, t: Date.now(), moved: false};
  });
  surface.addEventListener('pointermove', ev=>{
    if(press && Math.hypot(ev.clientX - press.x, ev.clientY - press.y) > 8) press.moved = true;
  });
  document.addEventListener('selectionchange', ()=>{
    if(!press || press.moved || Date.now() - press.t < 350 || Date.now() - press.t > 2500) return;
    const sel = window.getSelection();
    if(!sel.rangeCount || sel.isCollapsed || !surface.contains(sel.anchorNode)) return;
    const r = readingWordAt(surface, press.x, press.y);
    press = null;
    if(!r) return;
    const cur = sel.getRangeAt(0);
    if(cur.startContainer === r.startContainer && cur.startOffset === r.startOffset &&
       cur.endContainer === r.endContainer && cur.endOffset === r.endOffset) return;
    sel.removeAllRanges(); sel.addRange(r);
  });
}
/* contentEditable is set only when it changes: setting it restyles the page
   even to the same value. */
function setEditable(el, value){
  if(el && el.getAttribute('contenteditable') !== value) el.contentEditable = value;
}
function makeRichField(textarea){
  if(!textarea || richFields.has(textarea.id)) return;
  /* A surface already beside this textarea came with a saved page; it is
     reused, not doubled. */
  const prev = textarea.previousElementSibling;
  if(prev && prev.classList && prev.classList.contains('rich-surface')) prev.remove();
  const surface = document.createElement('div');
  surface.className = 'rich-surface';
  surface.contentEditable = 'true';
  surface.spellcheck = false;
  surface.dataset.placeholder = textarea.getAttribute('placeholder') || '';
  // Match the box it replaces, so the two forms keep their proportions.
  if(textarea.rows) surface.style.minHeight = (textarea.rows * 20 + 14) + 'px';
  textarea.parentNode.insertBefore(surface, textarea);
  textarea.style.display = 'none';
  /* Before the field's text is read, so the markup and the field agree. */
  surface.addEventListener('input', (ev)=>{ if(!ev.isComposing) dropEmptyReadings(surface); }, true);
  /* …and one left without them goes when the field is left, or the caret
     goes elsewhere in it. */
  /* A reading being typed in its own box (openReadingBox) is not left. */
  const boxed = ()=> typeof readingBox !== 'undefined' && !!readingBox && readingBox.surface === surface;
  surface.addEventListener('focusout', ()=>{
    if(!surface.querySelector('rt[data-fresh]') || boxed()) return;
    dropEmptyReadings(surface, true);
    textarea.value = richHtmlToMarkup(surface);
  });
  document.addEventListener('selectionchange', ()=>{
    const fresh = surface.querySelector('rt[data-fresh]');
    if(!fresh || boxed()) return;
    const sel = window.getSelection();
    if(sel && sel.rangeCount && fresh.contains(sel.getRangeAt(0).startContainer)) return;
    dropEmptyReadings(surface, true);
    textarea.value = richHtmlToMarkup(surface);
  });
  surface.addEventListener('input', ()=>{ textarea.value = richHtmlToMarkup(surface); });
  wordInReadingOnly(surface);
  // See insertIntoReading: a character typed inside a reading is placed by
  // hand, because the browser puts it in the wrong half at either edge.
  surface.addEventListener('beforeinput', ev=>{
    if(ev.inputType !== 'insertText' || typeof ev.data !== 'string' || !ev.data) return;
    if(!insertIntoReading(surface, ev.data)) return;
    ev.preventDefault();
    // The surface's own input listener above writes the textarea.
    surface.dispatchEvent(new Event('input', {bubbles:true}));
  });
  /* Enter finishes, Shift+Enter breaks the line: a field is set, not composed. */
  /* …except with an on-screen keyboard, where Enter breaks the line and a tap
     elsewhere settles the field. */
  surface.addEventListener('keydown', ev=>{
    if(ev.key !== 'Enter' || ev.isComposing) return;
    /* A document's Enter is the browser's own: a new line, an item after
       an item, out of a list from an empty one. See makeRichDocument. */
    if(richDocFields.has(textarea.id) && !ev.shiftKey) return;
    ev.preventDefault();
    const settles = (ev.ctrlKey || ev.metaKey) && richEnterBreaks.has(textarea.id);
    if(!settles && (ev.shiftKey || keysAreOnScreen() || richEnterBreaks.has(textarea.id))){ document.execCommand('insertLineBreak'); surface.dispatchEvent(new Event('input', {bubbles:true})); return; }
    // The surface reaches the textarea before the field settles, so the last
    // keystroke is never lost.
    surface.dispatchEvent(new Event('input', {bubbles:true}));
    const done = richEnterActions.get(textarea.id);
    surface.blur();
    if(done) done();
  });
  // and paste comes in as plain text so foreign markup can't leak in.
  surface.addEventListener('paste', ev=>{
    ev.preventDefault();
    const text = (ev.clipboardData || window.clipboardData).getData('text/plain');
    document.execCommand('insertText', false, text);
  });
  wireFigureHandles(surface, textarea);
  richFields.set(textarea.id, {textarea, surface});
  setRichValue(textarea, textarea.value);
}

/* A field written as a document (the drawer's note): same look open as shut,
   Enter a new line, lists are lists, three dashes and Enter a divider, pressed
   to choose its line and title. */
const richDocFields = new Set();
let rulePanel = null;
function closeRulePanel(){
  if(!rulePanel) return;
  const {el, rule} = rulePanel;
  rulePanel = null;
  el.remove();
  if(rule) rule.classList.remove('picked');
}
document.addEventListener('pointerdown', ev=>{
  if(!rulePanel) return;
  if(rulePanel.el.contains(ev.target) || rulePanel.rule.contains(ev.target)) return;
  closeRulePanel();
}, true);
function makeRichDocument(textarea){
  const rec = textarea && richFields.get(textarea.id);
  if(!rec) return;
  richDocFields.add(textarea.id);
  const surface = rec.surface;
  const changed = ()=> surface.dispatchEvent(new Event('input', {bubbles:true}));
  surface.addEventListener('mousedown', ev=>{
    const rule = ev.target.closest && ev.target.closest('.note-rule');
    if(!rule || !surface.contains(rule) || surface.contentEditable !== 'true') return;
    if(ev.target.closest('.note-rule-title.naming')) return;
    ev.preventDefault();
    if(ev.detail >= 2){ nameNoteRule(surface, rule); return; }
    surface.focus({preventScroll:true});
    openRulePanel(surface, rule);
  });
  surface.addEventListener('keydown', ev=>{
    if(ev.isComposing) return;
    if(rulePanel && rulePanel.surface === surface){
      if(ev.key === 'Delete' || ev.key === 'Backspace'){ ev.preventDefault(); removeNoteRule(surface, rulePanel.rule); return; }
      if(ev.key === 'Escape'){ ev.preventDefault(); ev.stopPropagation(); closeRulePanel(); return; }
      closeRulePanel();
    }
    const sel = window.getSelection();
    if(!sel || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    if(!range.collapsed || !surface.contains(range.startContainer)) return;
    let line = noteLineOf(surface, range.startContainer);
    /* Three dashes and Enter make a divider on any line, the first included. */
    if(ev.key === 'Enter' && !ev.shiftKey && line && !(line.classList && line.classList.contains('note-rule')) &&
       !(line.nodeType === 1 && /^(UL|OL)$/.test(line.tagName))){
      if(!(line.nodeType === 1 && /^(DIV|P)$/.test(line.tagName))) line = gatherNoteLine(surface, line);
      const before = document.createRange();
      before.selectNodeContents(line);
      before.setEnd(range.startContainer, range.startOffset);
      if(before.toString() === '---'){
        ev.preventDefault();
        const rest = document.createRange();
        rest.selectNodeContents(line);
        rest.setStart(range.startContainer, range.startOffset);
        const tail = rest.extractContents();
        const holder = document.createElement('div');
        holder.innerHTML = noteRuleHtml('solid', '');
        const rule = holder.firstChild;
        const after = document.createElement('div');
        if(tail.textContent || (tail.querySelector && tail.querySelector('img,[data-media],[data-ref],[data-sticker]'))) after.appendChild(tail);
        else after.appendChild(document.createElement('br'));
        line.replaceWith(rule);
        rule.after(after);
        placeCaret(after, false);
        if(after.firstChild && after.firstChild.nodeName !== 'BR'){
          const r = document.createRange(); r.setStart(after, 0); r.collapse(true);
          const sel2 = window.getSelection(); sel2.removeAllRanges(); sel2.addRange(r);
        }
        changed();
        return;
      }
    }
    /* The line after a divider may be a list, whose first item is then
       the line the caret starts. */
    const first = line && /^(UL|OL)$/.test(line.tagName) ? line.firstElementChild : line;
    if((ev.key === 'Backspace' || ev.key === 'Delete') && first && /^(DIV|LI)$/.test(first.tagName) &&
       first.contains(range.startContainer) &&
       line.previousElementSibling && line.previousElementSibling.classList.contains('note-rule') &&
       caretAtLineStart(first, range)){
      ev.preventDefault();
      const rule = line.previousElementSibling;
      const back = document.createElement('div');
      back.textContent = '---';
      rule.replaceWith(back);
      // The line after it was only the room left for the caret: it goes.
      if(line.tagName === 'DIV' && !line.textContent && !line.querySelector('img,[data-media],[data-ref],[data-sticker]')) line.remove();
      placeCaret(back, true);
      changed();
    }
  });
}
