/* ---------------------------------------------------------------------
   Rich text fields.

   The label and language-tab boxes store their formatting as markup —
   **bold**, *italic*, [[base|ruby]] — and that's still exactly what gets
   saved. What changed is that you no longer type or read it: each of those
   boxes is now a contenteditable surface showing the formatting itself, so
   pressing Bold makes the selected words bold on the spot instead of
   dropping asterisks around them.

   The original <textarea> is kept, hidden, as the single source of truth:
   every keystroke in the editable surface writes markup back into it, so
   all the save/validate code goes on reading `.value` and never has to
   know any of this exists. Going the other way — loading a node into the
   form — goes through setRichValue().
   ------------------------------------------------------------------ */

function markupToRichHtml(markup){
  /* Parsed FIRST, broken into lines afterwards.
   *
   * It used to be the other way round: the stored markup was split on its
   * newlines and each line handed to the reader on its own. That is only
   * correct while no piece of formatting spans a break — and the moment
   * one does, which is what happens the instant you press Shift+Enter in
   * the middle of an underlined phrase, the first line holds an opening
   * `{{u:solid|` with no end and the second an end with no opening.
   * Neither parses, so both were printed as the literal characters: the
   * markup itself appearing in the words, in the editor and on the chart.
   *
   * The whole value is read once, which is the only way a wrapper spanning
   * a break can be understood at all, and the RUNS are then cut at their
   * newlines — each fragment keeping everything the run carried, so the
   * underline simply continues onto the next line. */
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
  /* A note's lists and dividers are lines of their own (see
     flattenNoteBlocks): the items of one list on consecutive lines are
     one <ul> or <ol>, which is what the browser's own Enter and Backspace
     know how to carry on and leave, and a divider is one element the
     caret steps over. Anything of the kind in the middle of a line is
     left as words. A divider at the very end is followed by an empty
     line, or there would be nowhere after it to put the caret. */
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
/* One divider, as the editor and the note read full size show it: a line
   in one of the kinds a text can be underlined with, inset from the sides,
   with its title in a gap in the middle. It is one element the caret steps
   over, carrying what it is so the writer can read it back. */
function noteRuleHtml(line, title){
  const kind = LINE_STYLES[line] ? line : 'solid';
  const t = String(title || '');
  return `<div class="note-rule" contenteditable="false" data-line="${kind}" data-title="${escapeHtml(t)}">` +
         (t ? `<span class="note-rule-title">${escapeHtml(t)}</span>` : '') + `</div>`;
}

// HTML -> markup. Walks the editable surface and re-emits the stored form.
// `state` tracks whether we're already inside bold/italic so nesting emits
// one wrapper rather than an unparseable pile of asterisks — the markup
// format has no notion of nested emphasis, so the outermost one wins.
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
/* Which of the chart's faces an element is set in, if any. The key is read
   from the data attribute the editor writes; falling back to matching the
   family string keeps text pasted from an older copy working. */
function fontKeyOfEl(el){
  const k = el.dataset && el.dataset.font;
  if(k && fontOptions().some(f=> f.key === k)) return k;
  const fam = el.style && el.style.fontFamily;
  if(!fam) return null;
  const norm = fam.replace(/["']/g, '').toLowerCase();
  const hit = fontOptions().find(f=> f.family.replace(/["']/g, '').toLowerCase() === norm);
  return hit ? hit.key : null;
}
/* The size a run is set at, in px, if it carries one of its own. Read from
   the data attribute the editor writes, falling back to the inline style so
   text pasted from elsewhere keeps its sizes. */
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
/* A rule under a run or through it, as the editor holds it. The style key
   is kept on a data attribute rather than read back out of the computed
   decoration, because a browser normalises those and `wavy` and `double`
   would come back as something else on the way round. */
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
/* HTML -> markup.
 *
 * The writer keeps its open wrappers on a stack, and writes an opener
 * lazily: one is only committed once something real follows it, so a
 * wrapper the user left empty disappears instead of closing on nothing.
 *
 * A sticker and a citation are atomic — they are one token, never text to
 * be split — but they are not exempt from the run they sit in. A size
 * wrapper around one is the whole mechanism by which either of them is
 * enlarged, so the wrappers stay open across it. */
/* `opts.rubyHalf` says this text is going inside a reading, where a bare
   `|` divides the two halves and a bare `]` ends the unit. Those two
   characters are escaped in the TEXT rather than stripped out of the
   finished markup — stripping was the obvious thing and was wrong, because
   the finished markup contains structural `|`s of its own: an annotation
   written in red came back as `{{#c23b22anno}}`, the wrapper's own divider
   gone and the colour with it. */
/* A newline at the very END of a block is not content.
 *
 * The surface is set in pre-wrap, so a line break inside a block is a real
 * newline character rather than an element — and when the caret is at the
 * end of the block the browser writes TWO of them: one for the break and
 * one to stand where the caret now is, because a block's last newline is
 * not drawn. Read back literally, that second one became a blank line in
 * the value: press Shift+Enter once at the end of a label and everything
 * moved down two lines instead of one.
 *
 * The rule is general, not a patch on that one gesture: whatever ends a
 * block, the block boundary is what separates it from the next, so a
 * newline sitting immediately before that boundary says nothing. Taken
 * off a COPY, so the caret in the live surface is not disturbed. */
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
function richHtmlToMarkup(root, opts){
  const rubyHalf = !!(opts && opts.rubyHalf);
  if(root && root.nodeType === 1 && !(opts && opts.raw)) root = withoutBlockTailNewlines(root);
  let out = '';
  const pending = [];   // opened, nothing written inside yet
  const active = [];    // opened and committed
  /* Closed, but the close not yet written.
   *
   * The editor gives every run its own wrappers, so a bold sentence is a
   * row of separate <b> elements — one per run — and writing each close
   * the moment it was reached produced `**Bold ****[[…]]**** tail**`.
   * Four asterisks in a row is not two closes and two opens to the
   * grammar; it is a run of four, and what came back was plain text with
   * the reading in it destroyed. A whole label could be wrecked by typing
   * one character into it.
   *
   * So a close waits. If the very next thing opened is the same wrapper,
   * with nothing written between, then it never closed at all and both
   * marks disappear — which is also what the reader means by one bold
   * phrase rather than three touching ones. */
  const closing = [];   // in the order the closes must be written

  function settle(){
    while(closing.length) out += closing.shift().close;
  }
  function flushPending(){
    /* A deferred close cancels against a matching re-open. The one that
       can cancel is the LAST close due — the outermost — because
       everything closed inside it has to be written first either way. */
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
    /* A sticker or a citation now sits INSIDE the wrappers that are open
       around it, and has to: that `{{z:20|…}}` is the only way either of
       them is ever made bigger, and stepping out of it — which is what
       this did — was exactly why the size picker offered a change that
       never arrived on the chart.
       It was safe to step out only while the grammar was flat, when a
       wrapper's body stopped at the first `}` and `{{#c23b22|Word{{r:bw}}}}`
       fell through as literal text. Bodies are matched by brace depth now,
       so the nesting reads back the way it was written. */
    flushPending();
    out += tok;
  }

  function walk(node, state){
    node.childNodes.forEach(child=>{
      /* Typed text is DATA, so anything in it that the markup would read
         as a mark is escaped on the way out. Without this, typing an
         ordinary "2 * 3 = 6 and 4 * 5 = 20" stored those asterisks raw and
         the chart rendered the middle of the sentence in italics with both
         of them swallowed — formatting the reader never asked for, out of
         a sentence they simply typed. */
      if(child.nodeType === 3){
        let t = escapeMarkup(child.nodeValue);
        if(rubyHalf) t = t.replace(/([|\]])/g, '\\$1');
        writeText(t);
        return;
      }
      if(child.nodeType !== 1) return;
      const tag = child.tagName;
      if(tag === 'BR'){ writeText('\n'); return; }
      /* A sticker in the editor is an <img> carrying its key — or, when
         its picture has been removed from the library, a placeholder
         carrying the same key. Either way the key is what round-trips. */
      if(child.dataset && child.dataset.sticker){
        writeAtomic(`{{s:${child.dataset.sticker}}}`);
        return;
      }
      if(tag === 'IMG') return;         // any other picture is not ours
      /* A citation is one atomic chip carrying its key. Its visible text is
         the current number, which is exactly why the KEY round-trips —
         reading the "[3]" back would freeze a position that is only true
         until the list is reordered. */
      if(child.dataset && child.dataset.ref){
        writeAtomic(`{{r:${child.dataset.ref}}}`);
        return;
      }
      /* A figure — or the placeholder left where one used to be — is one
         atomic token carrying its key, exactly like a citation, plus the
         width it has been dragged to if it has been dragged to one. */
      if(child.dataset && child.dataset.media){
        const w = clampFigureWidth(child.dataset.w);
        writeAtomic(`{{m:${child.dataset.media}${w ? '@' + w : ''}}}`);
        return;
      }
      if(tag === 'RUBY'){
        /* Both halves are markup of their own, so both are serialised by
           the same writer that produced them — an annotation set in red
           over a plain word comes back as red over plain, rather than as
           two bare strings that lost whatever was done to them.
         *
           A reading is written as `[[base|annotation]]`, so neither half
           may hold a bare `|` or `]`: the scanner that finds the divider
           and the end stops at the first of either, and a base with a
           bracket in it came back as the literal characters
           `[[Ark]2|reading]]` printed on the chart, the reading gone. Both
           are ordinary editable text, so that is one keystroke away. */
        const rt = child.querySelector('rt');
        const holder = document.createElement('span');
        Array.from(child.childNodes).forEach(c=>{
          if(c.nodeType === 1 && c.tagName === 'RT') return;
          holder.appendChild(c.cloneNode(true));
        });
        const base = richHtmlToMarkup(holder, {rubyHalf:true}).trim();
        const anno = rt ? richHtmlToMarkup(rt, {rubyHalf:true}).replace(/[\u200b\ufeff]/g, '').trim() : '';
        /* A reading just made and still empty is written as one, with
           nothing in it but a zero-width space, while it is being typed:
           the entry drawn from the field then makes room over its line
           at once (the owner's list of 29.11 — the entry did not grow
           when Ruby was pressed, so there was nowhere to see the reading
           appear). Left empty, it goes before the field is (dropEmptyReadings). */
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
  /* The browser's own bookkeeping blocks — the empty <div><br></div> a
     contenteditable starts life with, and whatever it leaves at the end —
     should not become blank lines in the saved value. */
  /* …and that includes the ones inside a run. A face, a colour or a size
     put on the whole field wraps everything in it, so the line an Enter
     opened at the end came out as `{{f:plex|words\n}}`: past the trim
     above, saved with the chart, and drawn as nothing — the box stayed one
     line while the field had two and the caret went down under the box
     (the owner's video of 7.12). The breaks at the end come off however
     many runs close after them, and so does a run left holding nothing
     on a last line of its own (a rule's title is not such a run). */
  out = out.replace(/^\n+/, '');
  for(let was = null; was !== out; ){
    was = out;
    out = out.replace(/(?:\n|\{\{(?!hr)[^{}|\n]+\|\}\})+((?:\}\})*)$/, '$1');
  }
  return out;
}

/* Typing inside a reading goes where the caret is.
 *
 * A reading is a `<ruby>` holding two pieces of text — the word and the
 * annotation over it — and a collapsed caret sitting at the very start of
 * either of them is a position contenteditable cannot tell apart from the
 * position just BEFORE that piece. Left to itself the browser resolves the
 * tie the wrong way every time: a character typed at the head of the word
 * landed in the text in front of the reading, taking whatever formatting
 * that text had rather than the reading's; a character typed at the head
 * of the annotation landed on the END of the word underneath it, so the
 * reading being annotated silently grew a letter and the annotation did
 * not change at all.
 *
 * The caret's own range says exactly which half it is in, so once the
 * caret is anywhere inside a reading the character is placed by hand and
 * the browser is not consulted. Everywhere else it behaves as it always
 * has — this only takes over where the ambiguity exists. */
function insertIntoReading(surface, data){
  const sel = window.getSelection && window.getSelection();
  if(!sel || !sel.rangeCount) return false;
  const r = sel.getRangeAt(0);
  if(!r.collapsed) return false;
  let node = r.startContainer;
  /* Just AFTER a reading is outside it, and the browser does not think so:
     a letter typed there went on the end of the annotation. So the
     letter is given a text of its own after the reading, and the caret
     follows it (the owner's list of 8.12). */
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
/* What Enter does in a given rich field once its text has been settled and
   the field has let go of the keyboard. Blurring alone is enough for the
   fields that commit as you type; the ones with a button of their own name
   it here so Enter and the button are the same gesture. */
/* Whether the keys being typed with are drawn on the screen: a finger
   has been used on this page, and the device's own pointer is one. A
   laptop with a touch screen that was touched once still has its keys. */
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
/* A word picked inside a reading is that word, and nothing either side.
 *
 * The browser finds a word by walking the text, and a reading's two halves
 * are text like any other to it: a double click (or a long press) on
 * "Оптимус" in Some[[Optimus|Оптимус]]Prime picked "SomeOptimusОптимусPrime",
 * the base, the annotation and every letter touching them (the owner's
 * list of 11.11). So the word under the pointer is found again within the
 * one piece of text it is in — the annotation's, or the base's — and the
 * selection is put on that alone. */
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
/* A field made writable or not, only when that changes.
 *
 * Setting contentEditable makes the browser style the whole page before
 * it returns, even to the value it already has — and selecting an entry
 * set two fields to what they already were, so every tap that added an
 * entry to a selection on a phone paid for a full restyle twice (the
 * owner's report, 22.11). */
function setEditable(el, value){
  if(el && el.getAttribute('contenteditable') !== value) el.contentEditable = value;
}
function makeRichField(textarea){
  if(!textarea || richFields.has(textarea.id)) return;
  /* If a surface is already sitting beside this textarea, that is one this
     page was SAVED with — an exported copy, or any other route that
     captured the live DOM rather than the source. Building a second one
     leaves two editors stacked on the same field, and the toolbar acts on
     whichever it finds first, which is not the one being typed into. The
     existing surface is adopted instead; setRichValue below refills it. */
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
  /* Enter finishes; Shift+Enter is the line break.
   *
   * A text field on this chart is not a document being composed — it is a
   * label or a note being SET, and the reader almost always wants to look
   * at what they typed rather than keep typing. So Enter does what pressing
   * the field's own button does: it settles the text and hands the keyboard
   * back to the chart, which is also what makes the arrow keys, Delete and
   * every other shortcut work again without having to click away first.
   *
   * A break is still one keystroke away. Shift+Enter inserts a BREAK rather
   * than letting the browser start whatever block it fancies — contenteditable
   * answers a plain Enter with a <div> or a <p> depending on the browser, and
   * the markup reader then has to guess at line boundaries. */
  /* …except on a keyboard drawn on the screen (the owner's list of 1.11).
     A phone's has no Shift+Enter to give, so a field there could hold one
     line and no more; its Enter is the break, and the field is settled
     the way everything else on a phone is let go of — a tap anywhere
     else, or the ✓ on the field's own toolbar. */
  surface.addEventListener('keydown', ev=>{
    if(ev.key !== 'Enter' || ev.isComposing) return;
    /* A document's Enter is the browser's own: a new line, an item after
       an item, out of a list from an empty one. See makeRichDocument. */
    if(richDocFields.has(textarea.id) && !ev.shiftKey) return;
    ev.preventDefault();
    const settles = (ev.ctrlKey || ev.metaKey) && richEnterBreaks.has(textarea.id);
    if(!settles && (ev.shiftKey || keysAreOnScreen() || richEnterBreaks.has(textarea.id))){ document.execCommand('insertLineBreak'); surface.dispatchEvent(new Event('input', {bubbles:true})); return; }
    // Whatever is in the surface reaches the textarea BEFORE the field is
    // asked to settle (the input listener above writes it, first of all the
    // field's listeners), so a field that settles from `.value` never loses
    // the last thing typed into it.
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


/* ---------------------------------------------------------------------
   A field written as a document — the note in the drawer (19.11).

   It is written the way it is read: the same look open as shut, Enter a
   new line, a list a list. Three dashes alone on a line, and Enter, make
   a divider. A divider is pressed to choose its kind of line and to give
   it a title; pressed and then Delete, it is gone; with the caret at the
   start of the line after it, Backspace or Delete makes it the three
   dashes it was typed as again.
   ------------------------------------------------------------------ */
const richDocFields = new Set();
/* The browser's list commands leave lists wherever they like — inside the
   line they were made from, with a stray break after. A list is a line of
   the document's own here, so it is lifted to the top. */
function tidyNoteLists(surface){
  // Moving a node takes the caret out of it, so where it was is put back.
  const sel = window.getSelection();
  const r = sel && sel.rangeCount ? sel.getRangeAt(0) : null;
  const at = r && [r.startContainer, r.startOffset, r.endContainer, r.endOffset];
  let moved = false;
  surface.querySelectorAll(':scope > div > ul, :scope > div > ol').forEach(list=>{
    const host = list.parentNode;
    if([...host.childNodes].every(c=> c === list || (c.nodeType === 1 && c.tagName === 'BR') ||
                                     (c.nodeType === 3 && !c.nodeValue.trim()))){
      host.replaceWith(list);
      moved = true;
    }
  });
  if(moved && at && surface.contains(at[0]) && surface.contains(at[2])){
    const back = document.createRange();
    back.setStart(at[0], at[1]); back.setEnd(at[2], at[3]);
    sel.removeAllRanges(); sel.addRange(back);
  }
}
function noteLineOf(surface, node){
  let n = node;
  while(n && n.parentNode !== surface) n = n.parentNode;
  return n && n.parentNode === surface ? n : null;
}
/* Bare words standing straight in the surface, with whatever inline
   neighbours they share a line with, put into a <div> of their own — the
   shape every other line of a note already has. */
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
function openRulePanel(surface, rule){
  closeRulePanel();
  rule.classList.add('picked');
  const el = document.createElement('div');
  el.className = 'rule-panel';
  const changed = ()=> surface.dispatchEvent(new Event('input', {bubbles:true}));
  const kinds = document.createElement('div');
  kinds.className = 'rule-kinds';
  Object.keys(LINE_STYLES).forEach(k=>{
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = LINE_STYLES[k].label;
    b.title = k;
    b.dataset.line = k;
    b.classList.toggle('on', (rule.dataset.line || 'solid') === k);
    b.addEventListener('mousedown', ev=> ev.preventDefault());
    b.addEventListener('click', ev=>{
      ev.stopPropagation();
      rule.dataset.line = k;
      kinds.querySelectorAll('button').forEach(x=> x.classList.toggle('on', x === b));
      changed();
    });
    kinds.appendChild(b);
  });
  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'rule-del';
  del.textContent = 'Remove the line';
  del.addEventListener('mousedown', ev=> ev.preventDefault());
  del.addEventListener('click', ev=>{ ev.stopPropagation(); removeNoteRule(surface, rule); });
  el.append(kinds, del);
  document.body.appendChild(el);
  const box = rule.getBoundingClientRect();
  const w = 220;
  el.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, box.left + box.width / 2 - w / 2)) + 'px';
  el.style.top = Math.min(window.innerHeight - 120, box.bottom + 6) + 'px';
  rulePanel = {el, rule, surface};
}
/* A divider's title, typed where it stands, over the line at its left
   (the owner's note of 19.11): a double click on the divider. Enter or
   leaving keeps it, Escape puts back what was there, and a title typed
   away to nothing is no title. */
function nameNoteRule(surface, rule){
  closeRulePanel();
  const was = rule.dataset.title || '';
  let t = rule.querySelector('.note-rule-title');
  if(!t){ t = document.createElement('span'); t.className = 'note-rule-title'; rule.insertBefore(t, rule.firstChild); }
  t.contentEditable = 'plaintext-only';
  t.classList.add('naming');
  t.spellcheck = false;
  t.focus();
  try{ const r = document.createRange(); r.selectNodeContents(t); const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); }catch(e){}
  const changed = ()=> surface.dispatchEvent(new Event('input', {bubbles:true}));
  let done = false;
  const finish = keep=>{
    if(done) return;
    done = true;
    t.removeEventListener('keydown', onKey);
    t.removeEventListener('blur', onBlur);
    t.removeEventListener('input', onInput);
    t.contentEditable = 'false';
    t.removeAttribute('contenteditable');
    t.classList.remove('naming');
    const v = keep ? (t.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80) : was;
    rule.dataset.title = v;
    if(v) t.textContent = v; else t.remove();
    changed();
    const next = rule.nextElementSibling;
    if(next){ surface.focus({preventScroll:true}); placeCaret(next, false); }
  };
  function onInput(ev){ ev.stopPropagation(); rule.dataset.title = (t.textContent || '').replace(/\s+/g, ' ').trim(); changed(); }
  function onKey(ev){
    ev.stopPropagation();
    if(ev.key === 'Enter'){ ev.preventDefault(); finish(true); }
    else if(ev.key === 'Escape'){ ev.preventDefault(); finish(false); }
  }
  function onBlur(){ finish(true); }
  t.addEventListener('keydown', onKey);
  t.addEventListener('blur', onBlur);
  t.addEventListener('input', onInput);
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
    /* Three dashes and Enter make a divider — on any line, the first one
       included (20.11). The first line of a field emptied by hand is not
       a <div> but bare words straight in the surface, which the browser
       leaves when everything is selected and deleted; it is gathered into
       one first, as the line it is. And what stands after the caret is
       carried down to the line after the divider, as Enter would. */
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
