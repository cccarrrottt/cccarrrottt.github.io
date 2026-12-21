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

// HTML → markup: `state` tracks open bold/italic so nesting emits one wrapper;
// the outermost wins.
function isBoldEl(el){
  if(el.tagName==='B' || el.tagName==='STRONG') return true;
  const w = el.style && el.style.fontWeight;
  return w === 'bold' || (parseInt(w,10) >= 600);
}
function isItalicEl(el){
  if(el.tagName==='I' || el.tagName==='EM') return true;
  return el.style && el.style.fontStyle === 'italic';
}
// Colour can arrive as an inline style or, from execCommand on some
// engines, as <font color>. Both normalize to a hex string.
function rgbToHex(v){
  const m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(v);
  if(!m) return null;
  return '#' + [1,2,3].map(i=> Number(m[i]).toString(16).padStart(2,'0')).join('');
}
/* Which chart face an element is set in: the editor's data attribute, else the
   family string. */
function fontKeyOfEl(el){
  const k = el.dataset && el.dataset.font;
  if(k && fontOptions().some(f=> f.key === k)) return k;
  const fam = el.style && el.style.fontFamily;
  if(!fam) return null;
  const norm = fam.replace(/["']/g, '').toLowerCase();
  const hit = fontOptions().find(f=> f.family.replace(/["']/g, '').toLowerCase() === norm);
  return hit ? hit.key : null;
}
/* A run's own size in px: the data attribute, else the inline style. */
function sizeOfEl(el){
  const raw = (el.dataset && el.dataset.size) || (el.style && el.style.fontSize) || '';
  const v = parseFloat(raw);
  if(!Number.isFinite(v) || v < 6 || v > 40) return null;
  return Math.round(v * 10) / 10;
}
function colorOfEl(el){
  const raw = (el.style && el.style.color) || (el.tagName==='FONT' ? el.getAttribute('color') : '');
  if(!raw) return null;
  if(/^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(raw)) return raw;
  return rgbToHex(raw);
}
/* A rule under or through a run: its key is on a data attribute, since browsers
   normalise `wavy` and `double`. */
function underOfEl(el){
  const k = el.getAttribute && el.getAttribute('data-under');
  return (k && LINE_STYLES[k]) ? k : null;
}
function capsOfEl(el){
  return !!(el.getAttribute && el.getAttribute('data-caps'));
}
function strikeOfEl(el){
  const k = el.getAttribute && el.getAttribute('data-strike');
  return (k && LINE_STYLES[k]) ? k : null;
}
/* HTML → markup with a stack of open wrappers, each opener written only once
   something real follows. Stickers and citations are atomic tokens. */
/* `opts.rubyHalf`: text going inside a reading, where `|` and `]` are escaped
   in the text. */
/* A newline at the very end of a block is not content: in pre-wrap the browser
   writes two at the caret. */
function withoutBlockTailNewlines(root){
  const copy = root.cloneNode(true);
  const blocks = [copy].concat([...copy.querySelectorAll('div,p,li')]);
  blocks.forEach(b=>{
    let node = b.lastChild;
    while(node && node.nodeType === 1 &&
          !/^(DIV|P|LI|UL|OL)$/.test(node.tagName) && node.lastChild){
      node = node.lastChild;
    }
    if(node && node.nodeType === 3 && node.nodeValue.slice(-1) === '\n'){
      node.nodeValue = node.nodeValue.slice(0, -1);
    }
  });
  return copy;
}

/* Typing at the start of a reading's half goes into that half, which
   contenteditable cannot tell apart from just before it. */
function insertIntoReading(surface, data){
  const sel = window.getSelection && window.getSelection();
  if(!sel || !sel.rangeCount) return false;
  const r = sel.getRangeAt(0);
  if(!r.collapsed) return false;
  let node = r.startContainer;
  /* Typing just after a reading goes after it, not onto the annotation. */
  if(node.nodeType === 1 && surface.contains(node)){
    const before = node.childNodes[r.startOffset - 1];
    if(before && before.nodeName === 'RUBY'){
      const t = document.createTextNode(data);
      node.insertBefore(t, before.nextSibling);
      const nr = document.createRange();
      nr.setStart(t, data.length); nr.collapse(true);
      sel.removeAllRanges(); sel.addRange(nr);
      return true;
    }
  }
  const host = node.nodeType === 1 ? node : node.parentElement;
  if(!host || !host.closest) return false;
  const ruby = host.closest('ruby');
  if(!ruby || !surface.contains(ruby)) return false;
  let off = r.startOffset;
  if(node.nodeType !== 3){
    /* An empty half — an annotation nobody has written yet — has no text
       node for the character to go into, so it is given one. */
    const t = document.createTextNode('');
    node.insertBefore(t, node.childNodes[off] || null);
    node = t; off = 0;
  }
  node.insertData(off, data);
  const nr = document.createRange();
  nr.setStart(node, off + data.length);
  nr.collapse(true);
  sel.removeAllRanges(); sel.addRange(nr);
  return true;
}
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
function keysAreOnScreen(){
  return document.body.classList.contains('touch-input') &&
         !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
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
// Turns one textarea into a rich field. The textarea stays in the DOM
// (hidden) so nothing that reads or writes `.value` has to change.
/* A word picked inside a reading is that word alone, not merged with the text
   either side. */
function readingWordAt(surface, x, y){
  let r = null;
  try{
    if(document.caretRangeFromPoint) r = document.caretRangeFromPoint(x, y);
    else if(document.caretPositionFromPoint){
      const p = document.caretPositionFromPoint(x, y);
      if(p){ r = document.createRange(); r.setStart(p.offsetNode, p.offset); }
    }
  }catch(e){ r = null; }
  const node = r && r.startContainer;
  if(!node || node.nodeType !== 3 || !surface.contains(node)) return null;
  const host = node.parentElement && node.parentElement.closest('ruby');
  if(!host || !surface.contains(host)) return null;
  const text = node.data, at = Math.min(r.startOffset, text.length);
  let a = 0, b = text.length;
  if(typeof Intl !== 'undefined' && Intl.Segmenter){
    for(const seg of new Intl.Segmenter(undefined, {granularity: 'word'}).segment(text)){
      const end = seg.index + seg.segment.length;
      if(at >= seg.index && (at < end || end === text.length)){
        if(seg.isWordLike !== false){ a = seg.index; b = end; }
        break;
      }
    }
  }
  const out = document.createRange();
  out.setStart(node, a); out.setEnd(node, b);
  return out;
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
function noteLineOf(surface, node){
  let n = node;
  while(n && n.parentNode !== surface) n = n.parentNode;
  return n && n.parentNode === surface ? n : null;
}
/* Bare words in the surface, with their inline neighbours, put into a <div>
   like every other line. */
function gatherNoteLine(surface, node){
  const isBreak = n=> n.nodeType === 1 && (/^(DIV|P|UL|OL)$/.test(n.tagName) || n.tagName === 'BR');
  let first = node, last = node;
  while(first.previousSibling && !isBreak(first.previousSibling)) first = first.previousSibling;
  while(last.nextSibling && !isBreak(last.nextSibling)) last = last.nextSibling;
  const div = document.createElement('div');
  surface.insertBefore(div, first);
  let n = first;
  for(;;){ const next = n.nextSibling; div.appendChild(n); if(n === last) break; n = next; }
  if(div.nextSibling && div.nextSibling.nodeName === 'BR') div.nextSibling.remove();
  return div;
}
/* Whether nothing stands between the start of a line and the caret. */
function caretAtLineStart(line, range){
  const r = document.createRange();
  r.selectNodeContents(line);
  r.setEnd(range.startContainer, range.startOffset);
  if(r.toString().replace(/[​﻿]/g, '') !== '') return false;
  const bits = r.cloneContents();
  return !bits.querySelector || !bits.querySelector('img,[data-media],[data-ref],[data-sticker]');
}
function placeCaret(node, atEnd){
  const sel = window.getSelection();
  const r = document.createRange();
  r.selectNodeContents(node);
  r.collapse(!atEnd);
  sel.removeAllRanges(); sel.addRange(r);
}
let rulePanel = null;
function closeRulePanel(){
  if(!rulePanel) return;
  const {el, rule} = rulePanel;
  rulePanel = null;
  el.remove();
  if(rule) rule.classList.remove('picked');
}
function removeNoteRule(surface, rule){
  closeRulePanel();
  const next = rule.nextElementSibling;
  rule.remove();
  if(next) placeCaret(next, false);
  surface.focus();
  surface.dispatchEvent(new Event('input', {bubbles:true}));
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
function richHtmlToMarkup(root, opts){
  const rubyHalf = !!(opts && opts.rubyHalf);
  if(root && root.nodeType === 1 && !(opts && opts.raw)) root = withoutBlockTailNewlines(root);
  let out = '';
  const pending = [];   // opened, nothing written inside yet
  const active = [];    // opened and committed
  /* Closed but not yet written: each run has its own wrappers, so closes are
     deferred and cancelled against a matching re-open. */
  const closing = [];   // in the order the closes must be written

  function settle(){
    while(closing.length) out += closing.shift().close;
  }
  function flushPending(){
    /* Only the last close due, the outermost, can cancel. */
    while(pending.length && closing.length){
      const open = pending[0], shut = closing[closing.length - 1];
      if(open.open !== shut.open || open.close !== shut.close) break;
      closing.pop();
      pending.shift();
      active.push(shut);
    }
    settle();
    while(pending.length){
      const f = pending.shift();
      out += f.open;
      active.push(f);
    }
  }
  function writeText(t){
    if(t === '') return;
    flushPending();
    out += t;
  }
  function pushFmt(open, close){ pending.push({open, close}); }
  function popFmt(){
    // Closing the innermost wrapper: if it never got any text, it simply
    // never existed.
    if(pending.length){ pending.pop(); return; }
    const f = active.pop();
    if(f) closing.push(f);
  }
  function writeAtomic(tok){
    /* A sticker or citation sits inside the wrappers open around it:
       `{{z:20|…}}` is how either grows. */
    flushPending();
    out += tok;
  }

  function walk(node, state){
    node.childNodes.forEach(child=>{
      /* Typed text is data: anything the markup would read as a mark is
         escaped. */
      if(child.nodeType === 3){
        let t = escapeMarkup(child.nodeValue);
        if(rubyHalf) t = t.replace(/([|\]])/g, '\\$1');
        writeText(t);
        return;
      }
      if(child.nodeType !== 1) return;
      const tag = child.tagName;
      if(tag === 'BR'){ writeText('\n'); return; }
      /* A sticker is an <img> with its key, or a placeholder with the same key;
         the key round-trips. */
      if(child.dataset && child.dataset.sticker){
        writeAtomic(`{{s:${child.dataset.sticker}}}`);
        return;
      }
      if(tag === 'IMG') return;         // any other picture is not ours
      /* A citation is an atomic chip carrying its key, not its displayed
         number. */
      if(child.dataset && child.dataset.ref){
        writeAtomic(`{{r:${child.dataset.ref}}}`);
        return;
      }
      /* A figure, or its placeholder, is an atomic token with its key and any
         dragged width. */
      if(child.dataset && child.dataset.media){
        const w = clampFigureWidth(child.dataset.w);
        writeAtomic(`{{m:${child.dataset.media}${w ? '@' + w : ''}}}`);
        return;
      }
      if(tag === 'RUBY'){
        /* Both halves of a reading are serialised by the same writer:
           `[[base|annotation]]`, each with its own formatting. */
        const rt = child.querySelector('rt');
        const holder = document.createElement('span');
        Array.from(child.childNodes).forEach(c=>{
          if(c.nodeType === 1 && c.tagName === 'RT') return;
          holder.appendChild(c.cloneNode(true));
        });
        const base = richHtmlToMarkup(holder, {rubyHalf:true}).trim();
        const anno = rt ? richHtmlToMarkup(rt, {rubyHalf:true}).replace(/[\u200b\ufeff]/g, '').trim() : '';
        /* A new empty reading is written with a zero-width space while typed,
           so the entry makes room at once. */
        const waiting = !anno && rt && rt.dataset && rt.dataset.fresh;
        if(base) writeText(anno ? `[[${base}|${anno}]]` : waiting ? `[[${base}|\u200b]]` : base);
        return;
      }
      if(tag === 'RT') return;               // handled by its <ruby>
      /* A divider is a line of its own, and what follows it starts the
         next one. */
      if(child.classList && child.classList.contains('note-rule')){
        if(out !== '' && !out.endsWith('\n')) writeText('\n');
        const kind = LINE_STYLES[child.dataset.line] ? child.dataset.line : 'solid';
        const title = String(child.dataset.title || '').replace(/\n/g, ' ').trim();
        writeAtomic(`{{hr:${kind}${title ? '|' + escapeMarkup(title) : ''}}}`);
        writeText('\n');
        return;
      }
      // Block-level children start a new line, except the very first one.
      // An item of a list is a line that starts with its list's mark.
      const isBlock = /^(DIV|P|LI|UL|OL)$/.test(tag);
      if(isBlock && out !== '' && !out.endsWith('\n')) writeText('\n');
      if(tag === 'LI'){
        const owner = child.parentElement && child.parentElement.closest('ul,ol');
        writeAtomic(owner && owner.tagName === 'OL' ? '{{ol}}' : '{{ul}}');
      }
      const bold = !state.bold && isBoldEl(child);
      const italic = !state.italic && isItalicEl(child);
      const color = !state.color && colorOfEl(child);
      const font = !state.font && fontKeyOfEl(child);
      const size = !state.size && sizeOfEl(child);
      const under = !state.under && underOfEl(child);
      const strike = !state.strike && strikeOfEl(child);
      const caps = !state.caps && capsOfEl(child);
      if(bold) pushFmt('**', '**');
      if(italic) pushFmt('*', '*');
      if(color) pushFmt(`{{${color}|`, '}}');
      if(font) pushFmt(`{{f:${font}|`, '}}');
      if(size) pushFmt(`{{z:${size}|`, '}}');
      if(under) pushFmt(`{{u:${under}|`, '}}');
      if(strike) pushFmt(`{{t:${strike}|`, '}}');
      if(caps) pushFmt('{{c|', '}}');
      walk(child, {caps: state.caps || caps, bold: state.bold || bold, italic: state.italic || italic,
                   color: state.color || !!color, font: state.font || !!font,
                   size: state.size || !!size,
                   under: state.under || !!under, strike: state.strike || !!strike});
      if(caps) popFmt();
      if(strike) popFmt();
      if(under) popFmt();
      if(size) popFmt();
      if(font) popFmt();
      if(color) popFmt();
      if(italic) popFmt();
      if(bold) popFmt();
    });
  }
  walk(root, {bold:false, italic:false, color:false, font:false, size:false,
              under:false, strike:false, caps:false});
  settle();
  // Anything still open never received text.
  for(let i = active.length - 1; i >= 0; i--) out += active[i].close;
  /* The browser's bookkeeping blocks are not saved as blank lines. */
  /* …including those inside a run wrapping the whole field. */
  out = out.replace(/^\n+/, '');
  for(let was = null; was !== out; ){
    was = out;
    out = out.replace(/(?:\n|\{\{(?!hr)[^{}|\n]+\|\}\})+((?:\}\})*)$/, '$1');
  }
  return out;
}
