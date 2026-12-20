/* Writing in a text: toolbar commands, colour over a selection, the hex box's
   held selection, the note's commit. Editor only, lazy on the site. */
/* A reading is one thing: a selection ending inside one is widened to cover it,
   so the <ruby> is never split. */
function widenOverRuby(surface, range){
  if(!range) return range;
  const halfOf = (node)=>{
    const e = node && (node.nodeType === 1 ? node : node.parentElement);
    if(!e || !e.closest) return null;
    const r = e.closest('ruby');
    if(!r || !surface.contains(r)) return null;
    return {ruby: r, anno: !!e.closest('rt')};
  };
  const h1 = halfOf(range.startContainer), h2 = halfOf(range.endContainer);
  if(!h1 && !h2) return range;
  /* A selection wholly within one half of a reading is left alone; only one
     straddling both is widened. */
  if(h1 && h2 && h1.ruby === h2.ruby && h1.anno === h2.anno) return range;
  const a = h1 && h1.ruby, b = h2 && h2.ruby;
  const wide = range.cloneRange();
  if(a) wide.setStartBefore(a);
  if(b) wide.setEndAfter(b);
  const sel = window.getSelection && window.getSelection();
  if(sel){ sel.removeAllRanges(); sel.addRange(wide); }
  return wide;
}
// Applies a formatting command to whichever rich surface has focus.
/* A colour put on words replaces what they wore: one colour per run. */
function carriesColour(el){
  return el.nodeType === 1 &&
    (!!(el.style && el.style.color) || (el.tagName === 'FONT' && el.hasAttribute('color')));
}
function dropColour(el){
  if(el.style) el.style.removeProperty('color');
  if(el.tagName === 'FONT') el.removeAttribute('color');
  // A span or font left with nothing to say is let go of altogether.
  const bare = (el.tagName === 'SPAN' || el.tagName === 'FONT') &&
    Array.from(el.attributes).every(at=> at.name === 'style' && !at.value.trim());
  if(bare && el.parentNode){
    while(el.firstChild) el.parentNode.insertBefore(el.firstChild, el);
    el.parentNode.removeChild(el);
  }
}
function takeColourOver(span, surface){
  Array.from(span.querySelectorAll('*')).filter(carriesColour).forEach(dropColour);
  for(let a = span.parentNode; a && a !== surface && surface.contains(a); ){
    const up = a.parentNode;
    if(carriesColour(a)){
      const side = (start)=>{
        const r = document.createRange();
        if(start){ r.setStart(a, 0); r.setEndBefore(span); }
        else { r.setStartAfter(span); r.setEnd(a, a.childNodes.length); }
        const frag = r.extractContents();
        if(!frag.textContent) return null;
        const twin = a.cloneNode(false);
        twin.appendChild(frag);
        return twin;
      };
      const before = side(true), after = side(false);
      if(before) up.insertBefore(before, a);
      if(after) up.insertBefore(after, a.nextSibling);
      dropColour(a);
    }
    a = up;
  }
}
/* The parts of a selection in each of a field's lines, or null if it lies in
   one; empty parts are left out. */
function linePartsOf(surface, range){
  const isLine = (n)=> n && n.nodeType === 1 && n.parentNode === surface && /^(DIV|P)$/.test(n.tagName);
  const lineOf = (c, off, end)=>{
    if(c === surface) return surface.childNodes[end ? off - 1 : off] || null;
    while(c && c.parentNode !== surface) c = c.parentNode;
    return c;
  };
  const a = lineOf(range.startContainer, range.startOffset, false);
  const b = lineOf(range.endContainer, range.endOffset, true);
  if(!a || !b || a === b || !isLine(a) || !isLine(b)) return null;
  const parts = [];
  for(let n = a; n; n = n.nextSibling){
    if(isLine(n)){
      const r = document.createRange();
      r.selectNodeContents(n);
      if(n === a && range.startContainer !== surface) r.setStart(range.startContainer, range.startOffset);
      if(n === b && range.endContainer !== surface) r.setEnd(range.endContainer, range.endOffset);
      if(!r.collapsed && (r.toString() || r.cloneContents().querySelector('[data-sticker], [data-ref], [data-media]'))) parts.push(r);
    }
    if(n === b) break;
  }
  return parts.length ? parts : null;
}
/* A look put round a selection crossing lines is applied line by line: a span
   round blocks lays out with empty line boxes. */
function wrapInlineRuns(frag, wrap){
  const isBlock = (n)=> n.nodeType === 1 && /^(DIV|P)$/.test(n.tagName);
  if(!Array.from(frag.childNodes).some(isBlock)){ wrap.appendChild(frag); return wrap; }
  let run = null;
  Array.from(frag.childNodes).forEach(n=>{
    if(isBlock(n)){
      run = null;
      if(!n.textContent && !n.querySelector('[data-sticker], [data-ref], [data-media]')) return;
      const w = wrap.cloneNode(false);
      while(n.firstChild) w.appendChild(n.firstChild);
      n.appendChild(w);
      return;
    }
    if(!run){ run = wrap.cloneNode(false); frag.insertBefore(run, n); }
    run.appendChild(n);
  });
  return frag;
}
/* The words just given a face or size stay chosen, so a second press works on
   them. */
function reselect(sel, first, last){
  if(!sel || !first || !last || !first.parentNode || !last.parentNode) return;
  const back = document.createRange();
  back.setStartBefore(first); back.setEndAfter(last);
  sel.removeAllRanges(); sel.addRange(back);
}
/* A command run line by line, last first, then the words picked again as one;
   true if it did, false if the selection is in one line. */
function runPerLine(surface, sel, range, again){
  /* A select-all starts and ends on the field itself; its ends are moved into
     the lines. */
  const isLine = (n)=> n && n.nodeType === 1 && /^(DIV|P)$/.test(n.tagName);
  if(range.startContainer === surface){
    const line = surface.childNodes[range.startOffset];
    if(isLine(line)) range.setStart(line, 0);
  }
  if(range.endContainer === surface){
    const line = surface.childNodes[range.endOffset - 1];
    if(isLine(line)) range.setEnd(line, line.childNodes.length);
  }
  const parts = linePartsOf(surface, range);
  if(!parts) return false;
  const done = [];
  for(let k = parts.length - 1; k >= 0; k--){
    sel.removeAllRanges(); sel.addRange(parts[k]);
    again();
    if(sel.rangeCount) done.push(sel.getRangeAt(0).cloneRange());
  }
  if(done.length){
    const all = document.createRange();
    all.setStart(done[done.length - 1].startContainer, done[done.length - 1].startOffset);
    all.setEnd(done[0].endContainer, done[0].endOffset);
    sel.removeAllRanges(); sel.addRange(all);
  }
  return true;
}
function applyRichCommand(surface, kind, arg, restyle, hadAll){
  surface.focus({preventScroll:true});
  // Ask for tags rather than inline styles, so what comes back out is
  // <b>/<i> and maps straight onto the stored markup.
  try{ document.execCommand('styleWithCSS', false, false); }catch(e){}
  /* Every command reads the live selection, so widening it here reaches all,
     execCommand bold and italic included. */
  {
    const sel0 = window.getSelection && window.getSelection();
    if(sel0 && sel0.rangeCount){
      const r0 = sel0.getRangeAt(0);
      if(!r0.collapsed && surface.contains(r0.commonAncestorContainer)) widenOverRuby(surface, r0);
    }
  }
  /* Lists are the browser's own; pressed again over a list, the button removes
     it. */
  if(kind === 'ul' || kind === 'ol'){
    document.execCommand(kind === 'ul' ? 'insertUnorderedList' : 'insertOrderedList');
    tidyNoteLists(surface);
    return;
  }
  if(kind === 'bold'){ document.execCommand('bold'); return; }
  if(kind === 'italic'){ document.execCommand('italic'); return; }
  /* Taking a colour off: stripped from the covered elements, since there is no
     execCommand for inherit. */
  /* Size, like face: strip, then wrap; the two stay independent. */
  if(kind === 'size' || kind === 'unsize'){
    const sel = window.getSelection && window.getSelection();
    if(!sel || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    if(range.collapsed || !surface.contains(range.commonAncestorContainer)) return;
    if(runPerLine(surface, sel, range, ()=> applyRichCommand(surface, kind, arg))){
      surface.dispatchEvent(new Event('input', {bubbles:true}));
      return;
    }
    const frag = range.extractContents();
    const strip = (node)=>{
      Array.from(node.childNodes).forEach(child=>{
        if(child.nodeType !== 1) return;
        strip(child);
        const elx = child;
        if(!sizeOfEl(elx)) return;
        if(elx.dataset) delete elx.dataset.size;
        if(elx.style) elx.style.removeProperty('font-size');
        const bare = elx.tagName === 'SPAN' &&
          (!elx.getAttribute('style') || !elx.getAttribute('style').trim()) &&
          !elx.getAttribute('data-font') && !elx.getAttribute('data-size');
        if(bare){
          while(elx.firstChild) node.insertBefore(elx.firstChild, elx);
          node.removeChild(elx);
        }
      });
    };
    strip(frag);
    if(kind === 'size'){
      const px = Math.round(parseFloat(arg) * 10) / 10;
      if(!Number.isFinite(px) || px < 6 || px > 40){ range.insertNode(frag); return; }
      const wrap = document.createElement('span');
      wrap.style.fontSize = px + 'px';
      wrap.dataset.size = String(px);
      wrap.appendChild(frag);
      range.insertNode(wrap);
      reselect(sel, wrap, wrap);
    } else {
      const first = frag.firstChild, last = frag.lastChild;
      range.insertNode(frag);
      reselect(sel, first, last);
    }
    surface.dispatchEvent(new Event('input', {bubbles:true}));
    return;
  }
  /* A rule under or through the words, toggling. Citations are stepped around.
     `restyle` changes a rule's style in place. */
  /* Small capitals toggle like a rule. */
  if(kind === 'caps'){
    const sel = window.getSelection && window.getSelection();
    if(!sel || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    if(range.collapsed || !surface.contains(range.commonAncestorContainer)) return;
    const had = hadAll !== undefined ? hadAll : capsStateOf(surface);
    const unCap = (elx)=>{
      elx.removeAttribute('data-caps');
      elx.style.removeProperty('font-variant');
      elx.style.removeProperty('font-variant-caps');
      const bare = elx.tagName === 'SPAN' && (!elx.getAttribute('style') || !elx.getAttribute('style').trim()) &&
        ![...elx.attributes].some(a=> a.name.startsWith('data-'));
      if(bare){
        const up = elx.parentNode;
        while(elx.firstChild) up.insertBefore(elx.firstChild, elx);
        up.removeChild(elx);
      }
    };
    const frag = range.extractContents();
    const strip = (node)=> Array.from(node.childNodes).forEach(child=>{
      if(child.nodeType !== 1) return;
      strip(child);
      if(capsOfEl(child)) unCap(child);
    });
    strip(frag);
    const mark = document.createElement('span');
    let first, last;
    if(had){
      mark.appendChild(frag);
      range.insertNode(mark);
      for(let a = mark.parentNode; a && a !== surface && surface.contains(a); ){
        const up = a.parentNode;
        if(a.nodeType === 1 && capsOfEl(a)){
          const side = (start)=>{
            const r = document.createRange();
            if(start){ r.setStart(a, 0); r.setEndBefore(mark); }
            else { r.setStartAfter(mark); r.setEnd(a, a.childNodes.length); }
            const part = r.extractContents();
            if(!part.textContent) return null;
            const twin = a.cloneNode(false);
            twin.appendChild(part);
            return twin;
          };
          const before = side(true), after = side(false);
          if(before) up.insertBefore(before, a);
          if(after) up.insertBefore(after, a.nextSibling);
          unCap(a);
        }
        a = up;
      }
      first = mark.firstChild; last = mark.lastChild;
      while(mark.firstChild) mark.parentNode.insertBefore(mark.firstChild, mark);
      mark.parentNode.removeChild(mark);
    } else {
      /* Inside each line, never round lines: a span holding a line's
         block is not a run the markup can say. */
      mark.style.fontVariant = 'small-caps';
      mark.setAttribute('data-caps', '1');
      const made = wrapInlineRuns(frag, mark);
      first = made === mark ? mark : made.firstChild;
      last = made === mark ? mark : made.lastChild;
      range.insertNode(made);
    }
    if(first && last && first.parentNode && last.parentNode){
      const back = document.createRange();
      back.setStartBefore(first); back.setEndAfter(last);
      sel.removeAllRanges(); sel.addRange(back);
    }
    surface.dispatchEvent(new Event('input', {bubbles:true}));
    return;
  }
  if(kind === 'under' || kind === 'strike'){
    const attr = kind === 'under' ? 'data-under' : 'data-strike';
    const line = kind === 'under' ? 'underline' : 'line-through';
    const other = kind === 'under' ? 'data-strike' : 'data-under';
    const otherLine = kind === 'under' ? 'line-through' : 'underline';
    const style = LINE_STYLES[arg] ? arg : 'solid';
    const sel = window.getSelection && window.getSelection();
    if(!sel || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    if(range.collapsed || !surface.contains(range.commonAncestorContainer)) return;
    const had = hadAll !== undefined ? hadAll : !restyle && !!lineStateOf(surface)[kind === 'under' ? 'under' : 'strike'];
    /* A selection across lines is ruled or cleared line by line; on or off is
       decided once for all of it. */
    const parts = linePartsOf(surface, range);
    if(parts){
      const done = [];
      for(let k = parts.length - 1; k >= 0; k--){
        sel.removeAllRanges(); sel.addRange(parts[k]);
        applyRichCommand(surface, kind, arg, restyle, had);
        if(sel.rangeCount) done.push(sel.getRangeAt(0).cloneRange());
      }
      if(done.length){
        const all = document.createRange();
        all.setStart(done[done.length - 1].startContainer, done[done.length - 1].startOffset);
        all.setEnd(done[0].endContainer, done[0].endOffset);
        sel.removeAllRanges(); sel.addRange(all);
      }
      return;
    }
    const frag = range.extractContents();
    // Strip whatever this kind of rule the selection already carries.
    const strip = (node)=>{
      Array.from(node.childNodes).forEach(child=>{
        if(child.nodeType !== 1) return;
        strip(child);
        if(!child.getAttribute || !child.getAttribute(attr)) return;
        child.removeAttribute(attr);
        const keeps = child.getAttribute(other);
        child.style.textDecorationLine = keeps ? otherLine : '';
        if(keeps) child.style.textDecorationStyle = (LINE_STYLES[keeps] || LINE_STYLES.solid).css;
        /* …and its style, so an emptied span goes. */
        else child.style.removeProperty('text-decoration-style');
        const bare = child.tagName === 'SPAN' && !keeps &&
          (!child.getAttribute('style') || !child.getAttribute('style').trim()) &&
          !child.getAttribute('data-font') && !child.getAttribute('data-size') &&
          !child.getAttribute('data-ref') && !child.getAttribute('data-sticker');
        if(bare){
          while(child.firstChild) node.insertBefore(child.firstChild, child);
          node.removeChild(child);
        }
      });
    };
    strip(frag);
    if(had){
      /* The rule may be on a run around the selection; then it is split round
         the selection. */
      const mark = document.createElement('span');
      mark.appendChild(frag);
      range.insertNode(mark);
      for(let a = mark.parentNode; a && a !== surface && surface.contains(a); ){
        const up = a.parentNode;
        if(a.nodeType === 1 && a.getAttribute(attr)){
          const side = (start)=>{
            const r = document.createRange();
            if(start){ r.setStart(a, 0); r.setEndBefore(mark); }
            else { r.setStartAfter(mark); r.setEnd(a, a.childNodes.length); }
            const part = r.extractContents();
            if(!part.textContent) return null;
            const twin = a.cloneNode(false);
            twin.appendChild(part);
            return twin;
          };
          const before = side(true), after = side(false);
          if(before) up.insertBefore(before, a);
          if(after) up.insertBefore(after, a.nextSibling);
          a.removeAttribute(attr);
          const keeps = a.getAttribute(other);
          a.style.textDecorationLine = keeps ? otherLine : '';
          if(keeps) a.style.textDecorationStyle = (LINE_STYLES[keeps] || LINE_STYLES.solid).css;
          else a.style.removeProperty('text-decoration-style');
          const bare = a.tagName === 'SPAN' && !keeps &&
            (!a.getAttribute('style') || !a.getAttribute('style').trim()) &&
            !a.getAttribute('data-font') && !a.getAttribute('data-size') &&
            !a.getAttribute('data-ref') && !a.getAttribute('data-sticker');
          if(bare){
            while(a.firstChild) up.insertBefore(a.firstChild, a);
            up.removeChild(a);
          }
        }
        a = up;
      }
      const first = mark.firstChild, last = mark.lastChild;
      while(mark.firstChild) mark.parentNode.insertBefore(mark.firstChild, mark);
      const host = mark.parentNode;
      host.removeChild(mark);
      if(first && last){
        const back = document.createRange();
        back.setStartBefore(first); back.setEndAfter(last);
        sel.removeAllRanges(); sel.addRange(back);
      }
    } else {
      /* One wrapper round the whole selection; a citation is exempt because
         `.ref-chip` is an atomic inline box, which decorations do not enter. */
      const wrap = document.createElement('span');
      wrap.style.textDecorationLine = line;
      wrap.style.textDecorationStyle = (LINE_STYLES[style] || LINE_STYLES.solid).css;
      wrap.setAttribute(attr, style);
      range.insertNode(wrapInlineRuns(frag, wrap));
    }
    surface.dispatchEvent(new Event('input', {bubbles:true}));
    return;
  }
  if(kind === 'font' || kind === 'unfont'){
    const sel = window.getSelection && window.getSelection();
    if(!sel || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    // Only words in this field: the selection may be anywhere on the page.
    if(range.collapsed || !surface.contains(range.commonAncestorContainer)) return;
    if(runPerLine(surface, sel, range, ()=> applyRichCommand(surface, kind, arg))){
      surface.dispatchEvent(new Event('input', {bubbles:true}));
      return;
    }
    const frag = range.extractContents();
    // Strip any face already on the selection, then wrap it in the new one.
    const strip = (node)=>{
      Array.from(node.childNodes).forEach(child=>{
        if(child.nodeType !== 1) return;
        strip(child);
        const el = child;
        if(!fontKeyOfEl(el)) return;
        if(el.dataset) delete el.dataset.font;
        if(el.style) el.style.removeProperty('font-family');
        const bare = el.tagName === 'SPAN' &&
          (!el.getAttribute('style') || !el.getAttribute('style').trim()) &&
          !el.getAttribute('data-font');
        if(bare){
          while(el.firstChild) node.insertBefore(el.firstChild, el);
          node.removeChild(el);
        }
      });
    };
    strip(frag);
    if(kind === 'font'){
      const wrap = document.createElement('span');
      wrap.style.fontFamily = fontFamilyFor(arg);
      wrap.dataset.font = arg;
      wrap.appendChild(frag);
      range.insertNode(wrap);
      reselect(sel, wrap, wrap);
    } else {
      const first = frag.firstChild, last = frag.lastChild;
      range.insertNode(frag);
      reselect(sel, first, last);
    }
    surface.dispatchEvent(new Event('input', {bubbles:true}));
    return;
  }
  /* Bold, italic and readings off: unwrapped by hand, since execCommand only
     toggles. */
  if(kind === 'unstyle'){
    const sel = window.getSelection && window.getSelection();
    if(!sel || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    if(range.collapsed || !surface.contains(range.commonAncestorContainer)) return;
    const frag = range.extractContents();
    const strip = (node)=>{
      Array.from(node.childNodes).forEach(child=>{
        if(child.nodeType !== 1) return;
        strip(child);
        const t = child.tagName;
        if(t === 'RUBY'){
          /* A reading is content: clearing formatting clears it inside the
             reading but keeps the annotation. */
          child.removeAttribute('style');
          return;
        }
        if(t === 'RT'){ child.removeAttribute('style'); return; }
        if(t === 'B' || t === 'STRONG' || t === 'I' || t === 'EM' || t === 'U'){
          while(child.firstChild) node.insertBefore(child.firstChild, child);
          node.removeChild(child);
          return;
        }
        if(t === 'SPAN' && child.style){
          child.style.removeProperty('font-weight');
          child.style.removeProperty('font-style');
          child.style.removeProperty('text-decoration-line');
          child.style.removeProperty('text-decoration-style');
          child.style.removeProperty('text-decoration-color');
          child.removeAttribute('data-under');
          child.removeAttribute('data-strike');
          const bare = (!child.getAttribute('style') || !child.getAttribute('style').trim()) &&
            !child.getAttribute('data-font') && !child.getAttribute('data-size') &&
            !child.getAttribute('data-sticker') && !child.getAttribute('data-ref');
          if(bare){
            while(child.firstChild) node.insertBefore(child.firstChild, child);
            node.removeChild(child);
          }
        }
      });
    };
    strip(frag);
    range.insertNode(frag);
    surface.dispatchEvent(new Event('input', {bubbles:true}));
    return;
  }
  if(kind === 'uncolor'){
    const sel = window.getSelection && window.getSelection();
    if(!sel || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    if(range.collapsed || !surface.contains(range.commonAncestorContainer)) return;
    // Re-emit the selected content with every colour carrier unwrapped.
    const frag = range.extractContents();
    const strip = (node)=>{
      Array.from(node.childNodes).forEach(child=>{
        if(child.nodeType !== 1) return;
        strip(child);
        const el = child;
        const carriesColor = (el.style && el.style.color) || el.tagName === 'FONT';
        if(!carriesColor) return;
        if(el.style) el.style.removeProperty('color');
        if(el.tagName === 'FONT') el.removeAttribute('color');
        /* Unwrap colour-only spans, but not a citation or a sticker
           placeholder, which are spans too. */
        const atomic = el.getAttribute &&
          (el.getAttribute('data-ref') || el.getAttribute('data-sticker'));
        const bare = !atomic && (el.tagName === 'FONT' ||
          (el.tagName === 'SPAN' && (!el.getAttribute('style') || !el.getAttribute('style').trim())));
        if(bare){
          while(el.firstChild) node.insertBefore(el.firstChild, el);
          node.removeChild(el);
        }
      });
    };
    strip(frag);
    range.insertNode(frag);
    surface.dispatchEvent(new Event('input', {bubbles:true}));
    return;
  }
  if(kind === 'color'){
    const hex = arg;
    if(!HEX_RE.test(hex || '')) return;
    const sel = window.getSelection();
    if(!sel || sel.rangeCount === 0 || sel.isCollapsed) return;
    const range = sel.getRangeAt(0);
    if(!surface.contains(range.commonAncestorContainer)) return;
    if(runPerLine(surface, sel, range, ()=> applyRichCommand(surface, kind, arg))){
      surface.dispatchEvent(new Event('input', {bubbles:true}));
      return;
    }
    // Wrapped by hand, not execCommand('foreColor'), so it maps onto {{#hex|…}}
    // on every engine.
    const span = document.createElement('span');
    span.style.color = hex;
    try{
      range.surroundContents(span);
    }catch(e){
      // surroundContents refuses a selection that only partly covers an
      // element; extracting and re-inserting handles that case.
      span.appendChild(range.extractContents());
      range.insertNode(span);
    }
    takeColourOver(span, surface);
    const pick = document.createRange();
    pick.selectNodeContents(span);
    sel.removeAllRanges();
    sel.addRange(pick);
    /* A hand-made change fires `input` itself, which every commit hangs off. */
    surface.dispatchEvent(new Event('input', {bubbles:true}));
    return;
  }
  if(kind === 'ruby'){
    const sel = window.getSelection();
    if(!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if(!surface.contains(range.commonAncestorContainer)) return;

    // Ruby cannot nest: a caret inside a reading or a selection spanning one is
    // refused.
    let anchor = range.commonAncestorContainer;
    if(anchor.nodeType === 3) anchor = anchor.parentNode;
    const enclosing = anchor && anchor.closest ? anchor.closest('ruby') : null;
    if(enclosing){
      const rt = enclosing.querySelector('rt');
      if(rt) caretIntoReading(surface, rt);
      return;
    }
    /* Nothing picked: the press is about the reading the caret just left, or
       its word; never a new reading over nothing. */
    if(range.collapsed){
      const near = readingBesideCaret(surface, range);
      if(near){ caretIntoReading(surface, near.querySelector('rt') || near); return; }
      const word = wordAroundCaret(range);
      if(!word) return;
      sel.removeAllRanges();
      sel.addRange(word);
      applyRichCommand(surface, 'ruby');
      return;
    }
    const contents = range.cloneContents();
    if(contents.querySelector && contents.querySelector('ruby')) return;

    /* A selection containing a sticker or citation gets no reading:
       range.toString() would drop them. */
    const holder = document.createElement('div');
    holder.appendChild(range.cloneContents());
    if(holder.querySelector('[data-sticker], [data-ref]')) return;
    /* The word keeps its formatting under the reading. */
    const frag = range.extractContents();
    const ruby = document.createElement('ruby');
    const probe = document.createElement('div');
    probe.appendChild(frag.cloneNode(true));
    if(probe.querySelector('div, p, br')){
      if(!probe.textContent.trim()){ range.insertNode(frag); return; }
      ruby.appendChild(document.createTextNode(probe.textContent));
    } else {
      if(!probe.textContent.trim()){ range.insertNode(frag); return; }
      ruby.appendChild(frag);
    }
    /* Empty, waiting for its words; held open while the caret is in it, gone
       when left empty. */
    const rt = document.createElement('rt');
    rt.textContent = '\u200b';
    rt.dataset.fresh = '1';
    ruby.appendChild(rt);
    range.insertNode(ruby);
    caretIntoReading(surface, rt);
    // Same as the colour: inserted by hand, so the commit has to be told.
    surface.dispatchEvent(new Event('input', {bubbles:true}));
  }
}
/* The caret goes inside the reading's text, after its zero-width space, so
   typing stays in it. */
function caretIntoReading(surface, rt){
  if(!rt) return;
  surface.focus({preventScroll:true});
  let t = rt.lastChild;
  if(!t || t.nodeType !== 3){ t = document.createTextNode(rt.textContent ? '' : '\u200b'); rt.appendChild(t); }
  const sel = window.getSelection();
  const r = document.createRange();
  r.setStart(t, t.data.length);
  r.collapse(true);
  sel.removeAllRanges();
  sel.addRange(r);
  const at = sel.rangeCount ? sel.getRangeAt(0).startContainer : null;
  const held = at && rt.contains(at);
  if(!held || readingBoxWanted) openReadingBox(surface, rt);
}
/* A test's way to have the box whatever the browser does. */
var readingBoxWanted = false;
function openReadingBox(surface, rt){
  closeReadingBox();
  const ruby = rt.closest('ruby');
  const box = document.createElement('input');
  box.type = 'text';
  box.className = 'reading-box';
  box.setAttribute('aria-label', 'Reading');
  box.value = rt.textContent.replace(/[\u200b\ufeff]/g, '');
  const at = (ruby || rt).getBoundingClientRect();
  box.style.left = Math.max(4, at.left + at.width / 2 - 60) + 'px';
  box.style.top = Math.max(4, at.top - 30) + 'px';
  document.body.appendChild(box);
  readingBox = {box, rt, surface};
  box.addEventListener('input', ()=>{
    rt.textContent = box.value || '\u200b';
    if(box.value) delete rt.dataset.fresh; else rt.dataset.fresh = '1';
    surface.dispatchEvent(new Event('input', {bubbles:true}));
  });
  box.addEventListener('keydown', ev=>{
    ev.stopPropagation();
    if(ev.key === 'Enter' || ev.key === 'Escape'){ ev.preventDefault(); closeReadingBox(true); }
  });
  box.addEventListener('blur', ()=> setTimeout(()=>{ if(readingBox && readingBox.box === box) closeReadingBox(); }, 0));
  box.focus();
}
var readingBox = null;
/* Done with the box: the caret goes back into the words, after the word
   the reading is over, and a reading left with nothing in it goes. */
function closeReadingBox(back){
  const h = readingBox;
  if(!h) return;
  readingBox = null;
  h.box.remove();
  const ruby = h.rt.closest('ruby');
  if(back && ruby && ruby.isConnected){
    h.surface.focus({preventScroll:true});
    const r = document.createRange();
    r.setStartAfter(ruby); r.collapse(true);
    const sel = window.getSelection();
    sel.removeAllRanges(); sel.addRange(r);
  }
  if(typeof dropEmptyReadings === 'function') dropEmptyReadings(h.surface, true);
  h.surface.dispatchEvent(new Event('input', {bubbles:true}));
}
/* A reading typed to nothing is removed; its word stands alone again. */
/* The reading being typed in a box of its own in this field, if any
   (openReadingBox, 25b-rich-text.js). */
function boxedReading(surface){
  return typeof readingBox !== 'undefined' && readingBox && readingBox.surface === surface ? readingBox.rt : null;
}
function dropEmptyReadings(surface, leaving){
  surface.querySelectorAll('ruby').forEach(ruby=>{
    const rt = ruby.querySelector('rt');
    if(rt && boxedReading(surface) === rt) return;
    const sel = window.getSelection();
    const hadCaret = !!(sel && sel.rangeCount && ruby.contains(sel.getRangeAt(0).startContainer));
    if(rt && rt.textContent.replace(/[\u200b\ufeff]/g, '') !== ''){
      delete rt.dataset.fresh;
      tidyReadingSpace(rt, sel);
      return;
    }
    /* A reading just made waits for its words while the caret is in it. */
    if(rt && rt.dataset.fresh && hadCaret && !leaving) return;
    if(rt) rt.remove();
    const parent = ruby.parentNode, last = ruby.lastChild;
    while(ruby.firstChild) parent.insertBefore(ruby.firstChild, ruby);
    const after = ruby.nextSibling;
    ruby.remove();
    if(hadCaret && sel){
      const r = document.createRange();
      if(last && last.parentNode === parent) r.setStartAfter(last);
      else if(after) r.setStartBefore(after);
      else r.selectNodeContents(parent), r.collapse(false);
      r.collapse(true);
      sel.removeAllRanges(); sel.addRange(r);
    }
  });
}
/* The zero-width space a new reading was opened with goes once it has
   words, the caret kept where it was among them (dropEmptyReadings). */
function tidyReadingSpace(rt, sel){
  const walk = document.createTreeWalker(rt, NodeFilter.SHOW_TEXT);
  for(let t = walk.nextNode(); t; t = walk.nextNode()){
    const i = t.data.indexOf('\u200b');
    if(i < 0 || t.data.length < 2) continue;
    const here = sel && sel.rangeCount && sel.getRangeAt(0).startContainer === t ? sel.getRangeAt(0).startOffset : -1;
    t.data = t.data.slice(0, i) + t.data.slice(i + 1);
    if(here >= 0){
      const r = document.createRange();
      r.setStart(t, Math.min(t.data.length, here > i ? here - 1 : here)); r.collapse(true);
      sel.removeAllRanges(); sel.addRange(r);
    }
  }
}
/* A reading the caret stands against: just after one, or just before. */
function readingBesideCaret(surface, range){
  const c = range.startContainer, o = range.startOffset;
  const rubyOf = n=> n && n.nodeType === 1 ? (n.tagName === 'RUBY' ? n : n.querySelector && [...n.querySelectorAll('ruby')].pop()) : null;
  let before = null, after = null;
  if(c.nodeType === 3){
    if(o === 0) before = c.previousSibling;
    if(o === c.data.length) after = c.nextSibling;
    if(o === 0 && !before && c.parentNode !== surface) before = c.parentNode.previousSibling;
  } else {
    before = c.childNodes[o - 1] || null;
    after = c.childNodes[o] || null;
  }
  const hit = rubyOf(before) || (after && after.nodeType === 1 && after.tagName === 'RUBY' ? after : null);
  return hit && surface.contains(hit) ? hit : null;
}
/* The word a caret stands in or at the end of, as a range, or null. */
function wordAroundCaret(range){
  const c = range.startContainer;
  if(c.nodeType !== 3) return null;
  const text = c.data, at = range.startOffset;
  const isW = ch=> /[\p{L}\p{N}_'’-]/u.test(ch);
  let a = at, b = at;
  while(a > 0 && isW(text[a - 1])) a--;
  while(b < text.length && isW(text[b])) b++;
  if(a === b) return null;
  const r = document.createRange();
  r.setStart(c, a); r.setEnd(c, b);
  return r;
}
function rememberSurfaceSelection(box){
  const surface = surfaceForHexBox(box);
  if(!surface) return;
  let held = null;
  const sel = window.getSelection && window.getSelection();
  if(sel && sel.rangeCount){
    const r = sel.getRangeAt(0);
    if(!r.collapsed && surface.contains(r.commonAncestorContainer)) held = r.cloneRange();
  }
  if(!held && lastSurfaceRange && lastSurfaceRange.surface === surface){
    held = lastSurfaceRange.range;
  }
  if(!held) return;
  heldSelection.set(box, held);
  paintHeldSelection(held);
}
function restoreSurfaceSelection(box){
  const surface = surfaceForHexBox(box);
  if(!surface) return surface;
  /* A live selection in the surface wins over the remembered one. */
  const sel = window.getSelection && window.getSelection();
  if(sel && sel.rangeCount){
    const live = sel.getRangeAt(0);
    if(!live.collapsed && surface.contains(live.commonAncestorContainer)){
      heldSelection.delete(box);
      paintHeldSelection(null);
      return surface;
    }
  }
  const held = heldSelection.get(box);
  if(!held){ paintHeldSelection(null); return surface; }
  paintHeldSelection(null);
  surface.focus({preventScroll:true});
  const s2 = window.getSelection();
  s2.removeAllRanges();
  s2.addRange(held);
  return surface;
}
function applyHexFromBox(box, hex){
  const surface = restoreSurfaceSelection(box) || surfaceForHexBox(box);
  if(!surface) return;
  applyRichCommand(surface, 'color', hex);
}
function commitDetailNote(){
  const id = detailNoteOwner;
  if(!id || readOnlyView) return;
  const n = nodes.get(id);
  if(!n) return;
  const text = detailNoteInput.value.trim();
  if((n.note || '') === text) return;
  if(!detailNoteUndoPushed){ pushUndo(); detailNoteUndoPushed = true; }
  commitEntry(()=>{
    const found = workingEntry(id);
    if(!found) return;
    setField(found.entry, 'note', text || undefined);
    putEntry(found.index, found.entry, entryOpts(found.entry));
  });
}
function queueDetailNoteCommit(){
  if(detailNoteTimer) clearTimeout(detailNoteTimer);
  detailNoteTimer = setTimeout(()=>{ detailNoteTimer = 0; commitDetailNote(); }, 480);
}
/* Only writing in a field reaches this, so it is here rather than in
   the part a reader runs (moved in the fourth review, 14.12). */
/* Lists the browser made are lifted to the top level as lines of their own. */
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
