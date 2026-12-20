/* The in-node editor: an entry's words are typed on the entry itself, in a
   field laid over its drawing. */
const nodeEditor = document.getElementById('nodeEditor');
const nodeEditorText = document.getElementById('nodeEditorText');
/* `var`: applyTransform asks for it during boot, before this line, and a `let`
   would be in its dead zone even under typeof. */
var nodeEditorUndoPushed = false, nodeEditorCommitTimer = 0;
var noteEditorPaintFrame = 0;
/* What the field is open on: an entry's label, a portrait's card, a connector's
   note, or a callout. */
function sameEditorTarget(a, b){
  if(!a || !b || a.kind !== b.kind) return false;
  // Two tabs of one entry are two different pieces of text, so moving
  // between them is opening the field somewhere else, not staying put.
  return a.kind === 'entry'
    ? (a.id === b.id && (a.tab ?? null) === (b.tab ?? null))
    : (a.from === b.from && a.to === b.to);
}
/* Which of an entry's texts is shown: its label or a language tab. */
function shownTabOf(id){
  const n = nodes.get(id);
  if(!n || !n.langTabs || !n.langTabs.length) return null;
  const k = activeLangTab.get(id);
  return (k == null || k < 0 || k >= n.langTabs.length) ? null : k;
}
/* Where the field goes: over the entry's box, a portrait's card, or a note's
   plate. */
function nodeEditorBoxFor(t){
  if(!t) return null;
  if(t.kind === 'note'){
    const plate = arrowLayer && arrowLayer.querySelector(
      `.edge-note[data-from="${cssEscape(t.from)}"][data-to="${cssEscape(t.to)}"] .edge-note-plate`);
    if(!plate) return null;
    const num = (k)=> parseFloat(plate.getAttribute(k) || '0');
    return {x:num('x'), y:num('y'), w:num('width'), h:num('height')};
  }
  const n = nodes.get(t.id);
  if(!n) return null;
  if((n.shape || '') === 'ellipse'){
    const g = bioCardLayer && bioCardLayer.querySelector(
      `.bio-card-g[data-id="${cssEscape(n.id)}"]`);
    /* The card's own rectangle, as it recorded it, not the group's box with the
       stub. */
    const box = g && g.dataset.box && g.dataset.box.split(' ').map(Number);
    if(box && box.length === 4 && box.every(v=> Number.isFinite(v))){
      const [bx, by, bw, bh] = box;
      const turn = quarterTurnOf(n);
      if(!turn) return {x:bx, y:by, w:bw, h:bh};
      /* A turned portrait's card: the field stands at the card's turned middle,
         turned too; `outer` is the card as drawn. */
      const px = n.x + n.w/2, py = n.y + n.h/2;
      const a = turn * Math.PI / 180, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
      const dx = bx + bw/2 - px, dy = by + bh/2 - py;
      const mx = px + dx*c - dy*s, my = py + dx*s + dy*c;
      const side = turn % 180 ? {w: bh, h: bw} : {w: bw, h: bh};
      return {x: mx - bw/2, y: my - bh/2, w: bw, h: bh, turn,
              outer: {x: mx - side.w/2, y: my - side.h/2, w: side.w, h: side.h}};
    }
  }
  /* A turned entry: the field is the upright box, turned to match; `outer` is
     the box as drawn, for the toolbar to clear. */
  const turn = quarterTurnOf(n);
  const outer = {x:n.x, y:n.y, w:n.w, h:(n.h || 0)};
  /* A card's heading band below the picture, found in the upright card and
     turned with it. */
  if(n.card && n.cardHead && n.cardHead.h > 0){
    const sideways = turn === 90 || turn === 270;
    const uw = sideways ? outer.h : outer.w, uh = sideways ? outer.w : outer.h;
    const cx = n.x + outer.w/2, cy = n.y + outer.h/2;
    const dy = n.cardHead.top + n.cardHead.h/2 - uh/2;
    const a = turn * Math.PI / 180;
    const mx = cx - dy*Math.round(Math.sin(a)), my = cy + dy*Math.round(Math.cos(a));
    const band = {x: mx - uw/2, y: my - n.cardHead.h/2, w: uw, h: n.cardHead.h};
    return Object.assign(band, turn ? {turn, outer} : {outer});
  }
  if(turn === 90 || turn === 270){
    return {x: n.x + (outer.w - outer.h)/2, y: n.y + (outer.h - outer.w)/2,
            w: outer.h, h: outer.w, turn, outer};
  }
  return turn ? Object.assign({turn, outer}, outer) : outer;
}
/* The toolbar's height can change after placing (a face arrives, a row wraps),
   so the field is placed again. */
let nodeEditorBarH = 0;
if(typeof ResizeObserver === 'function'){
  const bar = document.getElementById('nodeEditorBar');
  if(bar) new ResizeObserver(()=>{
    const h = bar.getBoundingClientRect().height;
    if(Math.abs(h - nodeEditorBarH) < 0.5) return;
    nodeEditorBarH = h;
    if(nodeEditorTarget && !nodeEditor.hidden) positionNodeEditor();
  }).observe(bar);
}
function positionNodeEditor(){
  const box = nodeEditorBoxFor(nodeEditorTarget);
  if(!box){ closeNodeEditor(true); return; }
  const rec = richFields.get('nodeEditorText');
  if(!rec) return;
  const host = document.querySelector('.app > .main').getBoundingClientRect();
  const r = svg.getBoundingClientRect();
  const left = (r.left - host.left) + box.x*vs + vx;
  const top  = (r.top  - host.top ) + box.y*vs + vy;
  /* The field is the entry's width, so a label wraps as on the entry; the
     toolbar keeps its own width. */
  /* Whether the thing under the field wraps: a card and a plate do, at a fixed
     width; a label is one line that may run past its box. */
  const tn = nodeEditorTarget.kind === 'entry' ? nodes.get(nodeEditorTarget.id) : null;
  /* A note or callout widens with its words up to its own ceiling, then folds;
     the field does the same. */
  const remark = nodeEditorTarget.kind === 'note' || (tn && isCalloutNode(tn));
  /* …but a callout balances its lines (renderNodes), so the field folds where
     the callout does. */
  const fitW = !remark ? 0
    : nodeEditorTarget.kind === 'note' ? EDGE_NOTE_MAXW
    : tn.w - 2 * textInsetFor(tn) + 1;
  const wraps = !remark && !!(tn && (tn.shape || '') === 'ellipse');
  nodeEditor.dataset.wrap = remark ? 'fit' : wraps ? 'on' : 'off';
  /* The field starts as the box it stands on, never bigger. */
  const w = box.w*vs, hBox = box.h*vs;
  const surf = rec.surface.style;
  const lineH = parseFloat(rec.surface.dataset.lineH) || 0;
  // Measured upright; turned to match a turned entry only at the end.
  surf.transform = '';
  surf.minHeight = '0px';
  surf.height = '';
  surf.padding = '0px';
  if(lineH) surf.lineHeight = lineH.toFixed(2) + 'px';
  const edgePx = 2 * (parseFloat(surf.borderWidth) || 0);
  surf.maxWidth = remark ? (fitW * vs + edgePx).toFixed(2) + 'px' : '';
  if(wraps){
    surf.minWidth = '';
    surf.width = w + 'px';
  } else {
    surf.width = '';
    surf.minWidth = '0px';
  }
  /* Never squeezed to fit: the field keeps the drawing's line height. */
  const fitted = rec.surface.getBoundingClientRect();
  const padY = Math.max(0, (hBox - fitted.height) / 2);
  /* Empty, the field is the box's width, so the caret is centred. */
  const empty = !rec.surface.textContent.replace(/\u200b/g, '') && !rec.surface.querySelector('img, video, .sticker-glyph');
  const padX = wraps || empty ? 0 : Math.max(0, (w - fitted.width) / 2);
  surf.padding = padY.toFixed(2) + 'px ' + padX.toFixed(2) + 'px';
  // The padding is inside the ceiling's box, so the ceiling makes room for it.
  if(remark) surf.maxWidth = (fitW * vs + edgePx + 2 * padX).toFixed(2) + 'px';
  /* A line slightly wider or taller than the box hangs over the field's edge
     rather than enlarging it. */
  const hang = Math.max(0, (fitted.height - hBox) / 2);
  if(!wraps){
    surf.minWidth = w + 'px';
    if(empty){ surf.width = w + 'px'; surf.maxWidth = ''; }
    if(!remark && fitted.width > w && fitted.width - w < 4*vs) surf.width = w + 'px';
  }
  const bar = document.getElementById('nodeEditorBar');
  const barH = bar ? bar.getBoundingClientRect().height : 0;
  nodeEditorBarH = barH;
  const gap = 4;
  /* Centred vertically on the entry, where it writes its words. */
  const fieldH = rec.surface.getBoundingClientRect().height || NODE_EDITOR_MINH * vs;
  const fieldTop = top + (box.h*vs - fieldH)/2;
  const outerTop = box.outer ? (r.top - host.top) + box.outer.y*vs + vy : fieldTop;
  const barW = bar ? bar.getBoundingClientRect().width : w;
  /* Grown past the entry, it grows both ways, as a centred label does. */
  const fieldW = rec.surface.getBoundingClientRect().width || w;
  /* Only where it may grow; a wrapping field starts where its box starts. */
  const fieldLeft = wraps ? left : left - Math.max(0, (fieldW - box.w*vs) / 2);
  /* The field stands on its entry; only the toolbar is kept on the page. */
  const x = fieldLeft;
  const barX = Math.max(6, Math.min(fieldLeft, host.width - barW - 6));
  if(bar) bar.style.marginLeft = (barX - x).toFixed(2) + 'px';
  /* Over a turned entry the field is drawn taller than it is laid out, so
     the toolbar is held off by the difference to stay clear of it. */
  const lift = Math.max(0, fieldTop - outerTop);
  /* With no room above, the toolbar goes under the entry. */
  const above = fieldTop + hang - barH - gap - lift;
  /* On a phone the toolbar goes under the field when there is room, clear of
     the phone's own cut/copy/paste menu. */
  const touch = document.body.classList.contains('touch-input');
  const handles = touch ? 26 : 0;
  const vv = window.visualViewport;
  const viewBottom = (vv ? vv.offsetTop + vv.height : window.innerHeight) - host.top;
  const roomUnder = fieldTop + fieldH + handles + gap + barH <= viewBottom - 6;
  const under = above < 6 || (touch && roomUnder);
  nodeEditor.classList.toggle('bar-under', under);
  /* The toolbar's gap is from the box, which stands `hang` inside the field. */
  const sep = (gap + lift - hang).toFixed(2) + 'px';
  if(bar){
    bar.style.marginBottom = under ? '' : sep;
    bar.style.marginTop = under ? (gap + lift - hang + handles).toFixed(2) + 'px' : '';
  }
  const y = under ? fieldTop : above;
  surf.transform = box.turn ? `rotate(${box.turn}deg)` : '';
  surf.transformOrigin = box.turn ? 'center' : '';
  nodeEditor.style.left = x + 'px';
  nodeEditor.style.top  = y + 'px';
  /* Readings seated again now the field has its final width. */
  if(!fieldComposing) seatFieldReadings(rec.surface);
  alignEditorOnInk();
}
/* The last word on placement: the field is moved onto the words it covers,
   letter on letter, since the drawing does not centre its ink exactly. */
function alignEditorOnInk(){
  const t = nodeEditorTarget;
  const rec = richFields.get('nodeEditorText');
  if(!t || !rec || nodeEditor.hidden) return;
  /* Measured with lines where their layout puts them; the previous seating is
     rewritten or removed afterwards. */
  seatWritten = false;
  let drawn = null;
  try{ drawn = holdLines([...rec.surface.children], {translate: 'none'}, ()=> alignEditorOnInkHeld(t, rec)); }
  finally{ if(!seatWritten) writeSheet(nodeEditorSeat, ''); }
  // Measured against the lines as they are seated.
  if(drawn) seatInlinesOnDrawing(rec.surface, drawn);
}
/* The lines' own style, for as long as `measure` takes, and back as it was. */
function holdLines(lines, props, measure){
  const was = lines.map(l=> l.getAttribute('style'));
  lines.forEach(l=> Object.keys(props).forEach(k=> l.style.setProperty(k, props[k])));
  try{ return measure(); }
  finally{ lines.forEach((l, i)=>{ if(was[i] === null) l.removeAttribute('style'); else l.setAttribute('style', was[i]); }); }
}
/* A sheet written only when what it says changes: rewritten, even with
   the same words, it restyles the page. */
function writeSheet(sheet, text){
  if(sheet && sheet.textContent !== text) sheet.textContent = text;
  if(sheet && sheet === nodeEditorSeat) seatWritten = true;
}
var seatWritten = false;
function alignEditorOnInkHeld(t, rec){
  const box = nodeEditorBoxFor(t);
  if(!box || box.turn) return;
  let drawn = [];
  if(t.kind === 'note'){
    const g = arrowLayer.querySelector(
      `.edge-note[data-from="${cssEscape(t.from)}"][data-to="${cssEscape(t.to)}"]`);
    if(g) drawn = [...g.querySelectorAll('.edge-note-text')];
  } else {
    const n = nodes.get(t.id);
    if(!n || t.tab != null) return;
    const g = (n.shape || '') === 'ellipse'
      ? bioCardLayer.querySelector(`.bio-card-g[data-id="${cssEscape(n.id)}"]`)
      : qNode(`.node[data-id="${cssEscape(n.id)}"]`);
    if(g) drawn = [...g.querySelectorAll(':scope > .node-label-text, :scope .node-label-text')];
  }
  stretchLinesToDrawing(rec.surface, drawn);
  /* Stickers are drawn beside the text, so the line's ink runs on to the last
     sticker. */
  const glyphs = drawn.length ? [...new Set(drawn.map(e=> e.parentNode))]
    .flatMap(h=> [...h.querySelectorAll(':scope > .sticker-glyph, :scope > .sticker-missing')]) : [];
  let l = Infinity, tp = Infinity, r = -Infinity, b = -Infinity;
  drawn.forEach(e=>{
    const q = e.getBoundingClientRect();
    if(!q.width || !q.height) return;
    l = Math.min(l, q.left); tp = Math.min(tp, q.top);
    r = Math.max(r, q.right); b = Math.max(b, q.bottom);
  });
  glyphs.forEach(e=>{
    const q = e.getBoundingClientRect();
    if(!q.width) return;
    l = Math.min(l, q.left); r = Math.max(r, q.right);
  });
  if(!(r > l)) return;
  letterRange.selectNodeContents(rec.surface);
  const f = letterRange.getBoundingClientRect();
  letGoOfLetter();
  if(!f.width || !f.height) return;
  let dx = (l + r)/2 - (f.left + f.right)/2;
  let dy = (tp + b)/2 - (f.top + f.bottom)/2;
  /* Vertically by the first letter's baseline, not the block's ink. */
  const firstDrawn = drawn.flatMap(e=> [...e.querySelectorAll('tspan')])
    .find(e=> !e.querySelector('tspan') && !e.classList.contains('ruby-anno') &&
               !e.classList.contains('text-gap') && /\S/.test(e.textContent));
  const walker = document.createTreeWalker(rec.surface, NodeFilter.SHOW_TEXT);
  let firstTyped = null, tn;
  while((tn = walker.nextNode())){
    if(tn.parentElement && tn.parentElement.closest('rt')) continue;
    if(/\S/.test(tn.textContent)){ firstTyped = tn; break; }
  }
  if(firstDrawn && firstTyped){
    const i = firstDrawn.textContent.search(/\S/), j = firstTyped.textContent.search(/\S/);
    if(firstDrawn.textContent[i] === firstTyped.textContent[j]){
      try{
        const e = firstDrawn.getExtentOfChar(i), m = firstDrawn.getScreenCTM();
        const q = letterBox(firstTyped, j);
        if(m && q.height){
          const pen = firstDrawn.getStartPositionOfChar(i);
          const start = new DOMPoint(pen.x, pen.y).matrixTransform(m);
          /* Across by the same letter's pen, not the block's middle. */
          dx = start.x - q.left;
          const below = new DOMPoint(e.x, e.y + e.height).matrixTransform(m).y - start.y;
          dy = start.y - (q.bottom - below);
        }
      }catch(err){ /* a letter the drawing cannot give a box for: the block's middle stands */ }
    }
  }
  if(Math.abs(dx) > (r - l)/2 || Math.abs(dy) > (b - tp)/2) return;
  nodeEditor.style.left = (parseFloat(nodeEditor.style.left) + dx).toFixed(3) + 'px';
  nodeEditor.style.top = (parseFloat(nodeEditor.style.top) + dy).toFixed(3) + 'px';
  seatLinesOnPixels(rec.surface, drawn);
  return drawn;
}
/* Every letter measured through one reused Range: live ranges are kept up to
   date by the page until collected. */
const letterRange = document.createRange();
function letterBox(tn, j){
  letterRange.setStart(tn, j); letterRange.setEnd(tn, j + 1);
  const q = letterRange.getBoundingClientRect();
  letGoOfLetter();
  return q;
}
function letGoOfLetter(){ letterRange.setStart(document, 0); letterRange.collapse(true); }
/* What is not a letter (a sticker, a reading) stands where the drawing has it
   too. */
function seatInlinesOnDrawing(surface, drawn){
  if(!surface || !drawn || !drawn.length || fieldComposing) return;
  const near = (dx, dy)=> Math.abs(dx) <= 4 && Math.abs(dy) <= 4;
  const holders = [...new Set(drawn.map(e=> e.parentNode).filter(Boolean))];
  const drawnStickers = holders.flatMap(h=> [...h.querySelectorAll(':scope > .sticker-glyph, :scope > .sticker-missing')]);
  const typedStickers = [...surface.querySelectorAll('.sticker-inline, .sticker-missing-inline')].filter(e=> !e.closest('rt'));
  typedStickers.forEach(e=> e.style.removeProperty('translate'));
  if(drawnStickers.length === typedStickers.length){
    typedStickers.forEach((e, i)=>{
      const a = drawnStickers[i].getBoundingClientRect(), b = e.getBoundingClientRect();
      if(!a.width || !b.width) return;
      const dx = (a.left + a.width/2) - (b.left + b.width/2), dy = (a.top + a.height/2) - (b.top + b.height/2);
      if(near(dx, dy) && (Math.abs(dx) > 0.02 || Math.abs(dy) > 0.02)) e.style.translate = `${dx.toFixed(3)}px ${dy.toFixed(3)}px`;
    });
  }
  const annos = drawn.flatMap(e=> [...e.querySelectorAll('tspan.ruby-anno')])
    .filter(t=> !(t.parentElement && t.parentElement.closest('.ruby-anno')));
  const rts = [...surface.querySelectorAll('rt')];
  rts.forEach(rt=> rt.style.removeProperty('translate'));
  if(!rts.length || annos.length !== rts.length) return;
  /* A reading is seated by its offset from its own word, as drawn; the word
     carries the line's correction to both. */
  const drawnLetters = [];
  drawn.flatMap(e=> [...e.querySelectorAll('tspan')])
    .filter(e=> !e.querySelector('tspan') && !e.closest('.ruby-anno') && !e.classList.contains('text-gap'))
    .forEach(el=>{ const t = el.textContent; for(let i = 0; i < t.length; i++) if(/\S/.test(t[i])) drawnLetters.push({el, i, ch: t[i]}); });
  const typedAt = new Map();
  {
    const w = document.createTreeWalker(surface, NodeFilter.SHOW_TEXT);
    let tn, k = 0;
    while((tn = w.nextNode())){
      if(tn.parentElement && tn.parentElement.closest('rt')) continue;
      const t = tn.textContent;
      for(let j = 0; j < t.length; j++) if(/\S/.test(t[j])){ if(!typedAt.has(tn)) typedAt.set(tn, []); typedAt.get(tn).push({j, k: k++}); }
    }
  }
  const penOf = (el, i)=>{ const m = el.getScreenCTM(), p = el.getStartPositionOfChar(i); return new DOMPoint(p.x, p.y).matrixTransform(m); };
  const firstLetter = (root, skip)=>{
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let tn;
    while((tn = w.nextNode())){
      if(skip && skip.contains(tn)) continue;
      const j = tn.textContent.search(/\S/);
      if(j >= 0) return {tn, j};
    }
    return null;
  };
  /* Where a typed letter stands: its pen across, its baseline down — the
     baseline from an empty mark set just before the text it is in. */
  const htmlPen = (tn, j)=>{
    const left = letterBox(tn, j).left;
    const mark = document.createElement('span');
    mark.style.cssText = 'display:inline-block;width:0;height:0;';
    tn.parentNode.insertBefore(mark, tn);
    const base = mark.getBoundingClientRect().bottom;
    mark.remove();
    return {x: left, y: base};
  };
  const was = seatingReadings;
  seatingReadings = true;
  try{
    rts.forEach((rt, i)=>{
      const a = annos[i], at = a.textContent.search(/\S/);
      const r = firstLetter(rt), w = firstLetter(rt.parentElement, rt);
      if(at < 0 || !r || !w || r.tn.textContent[r.j] !== a.textContent[at]) return;
      const slot = (typedAt.get(w.tn) || []).find(x=> x.j === w.j);
      const d = slot && drawnLetters[slot.k];
      if(!d || d.ch !== w.tn.textContent[w.j]) return;
      try{
        const A = penOf(a, at), D = penOf(d.el, d.i);
        const R = htmlPen(r.tn, r.j), W = htmlPen(w.tn, w.j);
        const dx = (A.x - D.x) - (R.x - W.x), dy = (A.y - D.y) - (R.y - W.y);
        if(near(dx, dy) && (Math.abs(dx) > 0.02 || Math.abs(dy) > 0.02)) rt.style.translate = `${dx.toFixed(3)}px ${dy.toFixed(3)}px`;
      }catch(err){ /* a letter the drawing cannot place: the reading stands as worked out */ }
    });
  } finally {
    if(surface._sizesWatcher) surface._sizesWatcher.takeRecords();
    seatingReadings = was;
  }
}
/* Across a line, letters drift as it goes on: the drawing places each word by
   measured widths. */
var nodeEditorStretch = null;
function stretchLinesToDrawing(surface, drawn){
  if(!nodeEditorStretch){
    nodeEditorStretch = document.createElement('style');
    nodeEditorStretch.id = 'nodeEditorStretch';
    document.head.appendChild(nodeEditorStretch);
  }
  stretchLinesToDrawing.last = null;
  if(!surface || !drawn || !drawn.length) return writeSheet(nodeEditorStretch, '');
  const drawnX = [];
  drawn.flatMap(e=> [...e.querySelectorAll('tspan')])
    .filter(e=> !e.querySelector('tspan') && !e.classList.contains('ruby-anno') && !e.classList.contains('text-gap'))
    .forEach(el=>{
      const t = el.textContent;
      let m = null;
      for(let i = 0; i < t.length; i++){
        if(!/\S/.test(t[i])) continue;
        let x = NaN;
        try{ m = m || el.getScreenCTM(); x = new DOMPoint(el.getExtentOfChar(i).x, 0).matrixTransform(m).x; }catch(err){}
        drawnX.push(x);
      }
    });
  /* The field's letters, by line, in the order the drawing's are listed. */
  const typed = [];
  const walker = document.createTreeWalker(surface, NodeFilter.SHOW_TEXT);
  let tn;
  while((tn = walker.nextNode())){
    if(tn.parentElement && tn.parentElement.closest('rt')) continue;
    let line = tn.parentNode;
    while(line && line.parentNode !== surface && line !== surface) line = line.parentNode;
    const t = tn.textContent;
    for(let j = 0; j < t.length; j++) if(/\S/.test(t[j])) typed.push({tn, j, line: line !== surface ? line : null});
  }
  if(typed.length !== drawnX.length || typed.length < 3) return writeSheet(nodeEditorStretch, '');
  const at = ()=> typed.map(p=>{
    const q = letterBox(p.tn, p.j);
    return {x: q.left, y: q.bottom};
  });
  const lines = [...surface.children];
  /* In ems, so a larger run and a reading over its word, measured at
     their own sizes on the drawing, are spaced in proportion to them. */
  const rule = (n, ls, ws)=> `#nodeEditor .rich-surface > :nth-child(${n + 1}){letter-spacing:${ls}em;word-spacing:${ws}em;}`;
  /* Laid out three ways by the lines' own style, set and removed at once, since
     rewriting a stylesheet restyles the page. */
  const spaced = (ls, ws)=> holdLines(lines, {'letter-spacing': ls, 'word-spacing': ws}, at);
  // As the lines stand with no rule of their own: what they inherit.
  const before = spaced('inherit', 'inherit');
  const byLetter = spaced('0.05em', '0em');
  const bySpace = spaced('0em', '0.05em');
  const rules = [];
  lines.forEach((line, n)=>{
    const idx = [];
    typed.forEach((p, i)=>{ if(p.line === line && Number.isFinite(drawnX[i])) idx.push(i); });
    if(idx.length < 3) return;
    /* One row of letters: a line the field has wrapped is left alone. */
    if(idx.some(i=> Math.abs(before[i].y - before[idx[0]].y) > 2)) return;
    /* Two ways to move letters (after each letter, after each space), fitted by
       least squares. */
    const o = idx[0];
    let aa = 0, ab = 0, bb = 0, ae = 0, be = 0, off = 0;
    idx.forEach(i=>{
      const base = before[i].x - before[o].x;
      const e = (drawnX[i] - drawnX[o]) - base;
      const a = (byLetter[i].x - byLetter[o].x) - base, b = (bySpace[i].x - bySpace[o].x) - base;
      aa += a*a; ab += a*b; bb += b*b; ae += a*e; be += b*e; off = Math.max(off, Math.abs(e));
    });
    if(off < 0.25) return;
    let ls = 0, ws = 0;
    const det = aa*bb - ab*ab;
    if(bb > 1e-6 && Math.abs(det) > 1e-9 * aa * bb){ ls = (ae*bb - be*ab) / det; ws = (aa*be - ab*ae) / det; }
    else if(aa > 0) ls = ae / aa;
    if(!Number.isFinite(ls) || !Number.isFinite(ws)) return;
    /* Written only where it moves some letter by a fifth of a pixel: less
       is the two sides agreeing, and a rule would only be noise. */
    let most = 0;
    idx.forEach(i=>{
      const base = before[i].x - before[o].x;
      most = Math.max(most, Math.abs(ls * ((byLetter[i].x - byLetter[o].x) - base) + ws * ((bySpace[i].x - bySpace[o].x) - base)));
    });
    ls *= 0.05; ws *= 0.05;
    if(most < 0.2 || Math.abs(ls) > 0.08 || Math.abs(ws) > 0.3) return;
    rules.push(rule(n, +ls.toFixed(5), +ws.toFixed(5)));
  });
  writeSheet(nodeEditorStretch, rules.join('\n'));
  stretchLinesToDrawing.last = {drawnX, typed};
}
/* Baselines agree to a hundredth, yet the paint can be a pixel off: Chromium
   snaps an HTML line to the nearest pixel, so each line is offset to land where
   the drawing paints. */
var nodeEditorSeat = null;
function seatLinesOnPixels(surface, drawn){
  if(!nodeEditorSeat){
    nodeEditorSeat = document.createElement('style');
    nodeEditorSeat.id = 'nodeEditorSeat';
    document.head.appendChild(nodeEditorSeat);
  }
  if(!surface || !drawn || !drawn.length) return writeSheet(nodeEditorSeat, '');
  const lifted = holdLines([...surface.children], {translate: 'none'}, ()=> seatRulesFor(surface, drawn));
  writeSheet(nodeEditorSeat, lifted);
}
function seatRulesFor(surface, drawn){
  const dpr = window.devicePixelRatio || 1;
  const letters = [];
  drawn.flatMap(e=> [...e.querySelectorAll('tspan')])
    .filter(e=> !e.querySelector('tspan') && !e.classList.contains('ruby-anno') && !e.classList.contains('text-gap'))
    .forEach(el=>{ const t = el.textContent; for(let i = 0; i < t.length; i++) if(/\S/.test(t[i])) letters.push({el, i, ch: t[i]}); });
  const lines = new Map();
  const walker = document.createTreeWalker(surface, NodeFilter.SHOW_TEXT);
  let k = 0, tn;
  while((tn = walker.nextNode())){
    if(tn.parentElement && tn.parentElement.closest('rt')) continue;
    const t = tn.textContent;
    for(let j = 0; j < t.length; j++){
      if(!/\S/.test(t[j])) continue;
      let line = tn.parentNode;
      while(line && line.parentNode !== surface && line !== surface) line = line.parentNode;
      const at = k++;
      if(!line || line === surface || line.nodeType !== 1 || lines.has(line)) continue;
      lines.set(line, {tn, j, at});
    }
  }
  /* Across, each line onto the drawing's letters as a whole, by the mean of its
     letters' misses. */
  const across = new Map();
  const st = stretchLinesToDrawing.last;
  if(st && st.typed.length === st.drawnX.length){
    const sum = new Map();
    st.typed.forEach((p, i)=>{
      if(!p.line || p.tn.parentNode == null || !Number.isFinite(st.drawnX[i])) return;
      const s0 = sum.get(p.line) || [0, 0];
      s0[0] += st.drawnX[i] - letterBox(p.tn, p.j).left; s0[1]++;
      sum.set(p.line, s0);
    });
    sum.forEach((v, line)=>{ const dx = v[0] / v[1]; if(Math.abs(dx) > 0.02 && Math.abs(dx) <= 4) across.set(line, dx); });
  }
  const rules = [];
  [...surface.children].forEach((line, n)=>{
    const one = lines.get(line);
    const d = one && letters[one.at];
    const dx = across.get(line) || 0;
    const put = lift=>{
      if(Math.abs(lift) > 1e-3 || dx) rules.push(`#nodeEditor .rich-surface > :nth-child(${n + 1}){translate:${dx.toFixed(4)}px ${lift.toFixed(4)}px;}`);
    };
    if(!d || d.ch !== one.tn.textContent[one.j]){ put(0); return; }
    try{
      const m = d.el.getScreenCTM(), pen = d.el.getStartPositionOfChar(d.i), e = d.el.getExtentOfChar(d.i);
      const bs = new DOMPoint(pen.x, pen.y).matrixTransform(m).y;
      const below = new DOMPoint(e.x, e.y + e.height).matrixTransform(m).y - bs;
      const bh = letterBox(one.tn, one.j).bottom - below;
      const lift = (dpr === 1 ? Math.floor(bs + 1e-3) : Math.round(bs * dpr) / dpr) + 1 / dpr - Math.round(bh);
      put(Math.abs(lift) <= 1.5 ? lift : 0);
    }catch(err){ put(0); /* a letter the drawing cannot place: the line stands as laid out up and down */ }
  });
  return rules.join('\n');
}
const NODE_EDITOR_MINH = 22;
/* A phone zooms the page into a focused field set smaller than 16px; prevented
   here, since nearly every field is. */
const viewportMeta = document.querySelector('meta[name="viewport"]');
const viewportFree = viewportMeta ? viewportMeta.getAttribute('content') : '';
function holdPageZoom(on){
  if(!viewportMeta) return;
  viewportMeta.setAttribute('content', on ? viewportFree + ', maximum-scale=1' : viewportFree);
}
/* Whether this entry writes its words on itself. A picture has no words at
   all; everything else that carries text does. */
function nodeTakesInlineEditor(n){
  if(!n || readOnlyView) return false;
  /* A lever has no words, and a result's are worked out (the owner's
     list of 29.11, evening). */
  if(n.lever || n.math === 'result') return false;
  return (n.shape || '') !== 'image';
}
function openNodeEditor(id, opts){
  const n = nodes.get(id);
  if(!n || !nodeTakesInlineEditor(n)) return false;
  // Picking an entry for a scenario is not writing in it.
  if(scnPickSwallows()) return false;
  /* A portrait's words live on its card, so the card has to be up before
     there is anywhere to put the field. */
  if((n.shape || '') === 'ellipse' && !bioCardLayer.querySelector(
       `.bio-card-g[data-id="${cssEscape(id)}"]`)){
    openBioCard(id);
  }
  return openTextEditorOn({kind:'entry', id, tab: shownTabOf(id)}, opts);
}
/* And the same field on a connector's note. */
/* A sum's connector note is picked from the operators, not written. */
const MATH_OP_PICKS = ['+', '−', '×', '÷', '^', '%'];
const MATH_OP_TITLES = {'+': 'Add', '−': 'Take away', '×': 'Multiply', '÷': 'Divide', '^': 'Raise to the power', '%': 'The remainder'};
function openMathOpDrop(from, to){
  const g = document.querySelector(`.edge-note[data-from="${CSS.escape(from)}"][data-to="${CSS.escape(to)}"]`);
  if(!g) return false;
  const now = mathOpOf(edgeStyleFor(from, to).note) || '+';
  openBarDrop(g, MATH_OP_PICKS.map(v=> [v, strokeLabel(v), MATH_OP_TITLES[v]]), now, v=>{
    if(v === now) return;
    applyEdit(()=> setEdgeStyleOverride(from, to, Object.assign({}, edgeStyleFor(from, to), {note: v})));
  });
  return true;
}
function openEdgeNoteEditor(from, to, opts){
  if(readOnlyView) return false;
  if(isMathEdge(from, to)) return openMathOpDrop(from, to);
  const st = edgeStyleFor(from, to);
  /* Words, or a note just asked for: every edge carries an empty `note`, so
     emptiness alone means nothing. */
  const starting = noteStarting && noteStarting.from === from && noteStarting.to === to;
  if(!st || (!st.note && !starting)) return false;
  const target = {kind:'note', from, to};
  /* A note along its line has no plate until it is being written, so it is
     marked as being written first. */
  if(st.noteAlong && !(nodeEditorTarget && sameEditorTarget(nodeEditorTarget, target))){
    if(nodeEditorTarget) closeNodeEditor(true);
    nodeEditorTarget = target;
    redrawEdges();
    nodeEditorTarget = null;
    const opened = openTextEditorOn(target, opts);
    if(!opened){ redrawEdges(); applyVisibility(); }
    return opened;
  }
  return openTextEditorOn(target, opts);
}
function openTextEditorOn(target, opts){
  if(readOnlyView) return false;
  if(nodeEditorTarget && !sameEditorTarget(nodeEditorTarget, target)) closeNodeEditor(true);
  if(!nodeEditorBoxFor(target)) return false;
  nodeEditorTarget = target;
  nodeEditorUndoPushed = false;
  if(target.kind === 'entry'){
    selectNode(target.id, {quiet:true, keepEditForm:true, keepSelection:true});
    paintMultiSelection();
    const nn = nodes.get(target.id);
    const tab = (target.tab != null && nn.langTabs) ? nn.langTabs[target.tab] : null;
    setRichValue(nodeEditorText, (tab ? tab.text : nn.label) || '');
  } else {
    setRichValue(nodeEditorText, edgeStyleFor(target.from, target.to).note || '');
  }
  nodeEditor.hidden = false;
  veilDrawnWords(target);
  syncNodeEditorLook();
  /* Only an entry needs the live preview; a note's plate is redrawn by its
     connector. */
  if(target.kind === 'entry') beginLabelPreview(target.id, nodeEditorText, target.tab);
  positionNodeEditor();
  const rec = richFields.get('nodeEditorText');
  if(rec && !(opts && opts.focus === false)){
    holdPageZoom(true);
    rec.surface.focus({preventScroll:true});
    try{
      const sel = window.getSelection();
      const r = (opts && opts.at && caretInFieldAt(rec.surface, opts.at.clientX, opts.at.clientY)) || caretAtEndOf(rec.surface);
      sel.removeAllRanges(); sel.addRange(r);
    }catch(e){}
  }
  return true;
}
/* The caret goes where the double click was: the field lies letter on letter
   over the drawing. */
function caretInFieldAt(surface, x, y){
  if(!Number.isFinite(x) || !Number.isFinite(y)) return null;
  let r = null;
  if(document.caretRangeFromPoint) r = document.caretRangeFromPoint(x, y);
  else if(document.caretPositionFromPoint){
    const p = document.caretPositionFromPoint(x, y);
    if(p){ r = document.createRange(); r.setStart(p.offsetNode, p.offset); }
  }
  if(!r || !surface.contains(r.startContainer)) return null;
  r.collapse(true);
  return r;
}
/* The end of the words, but never inside a reading: a field that ends in
   one has its end after the whole reading, on the line its word is on. */
function caretAtEndOf(surface){
  const r = document.createRange();
  r.selectNodeContents(surface); r.collapse(false);
  // Into the last line, then after its last reading if it ends in one.
  let host = surface;
  while(host.lastChild && /^(DIV|P)$/.test(host.lastChild.nodeName)) host = host.lastChild;
  let last = host.lastChild;
  while(last && last.nodeType === 1 && last.nodeName !== 'RUBY' && last.lastChild) last = last.lastChild;
  const ruby = last && (last.nodeType === 1 ? last : last.parentNode).closest('ruby');
  if(ruby && surface.contains(ruby)){
    r.setStart(ruby.parentNode, [...ruby.parentNode.childNodes].indexOf(ruby) + 1);
    r.collapse(true);
  }
  return r;
}
/* The field is set in the face, size, alignment and ink of whatever it is
   open on, so what is being typed looks like what it will be. */
/* A run's size is in chart units, so it is multiplied by the zoom in the field
   too. */
function scaleFieldSizes(surface){
  surface.querySelectorAll('[data-size]').forEach(e=>{
    const v = parseFloat(e.dataset.size);
    if(!Number.isFinite(v)) return;
    const inRt = !!(e.closest('rt') && surface.contains(e.closest('rt')));
    const want = (v * vs * (inRt ? RUBY_SCALE : 1)).toFixed(2) + 'px';
    if(e.style.fontSize !== want) e.style.fontSize = want;
  });
}
/* A reading stands as high over its word as the chart puts it (rubyRise),
   measured from the letters. */
let seatingReadings = false;
/* How far a plain line reaches above its baseline in the field; a reading's
   line adds RUBY_EXTRA. */
function fieldLineReach(surface){
  const probe = document.createElement('div');
  const cs = getComputedStyle(surface);
  probe.style.cssText = 'position:absolute;visibility:hidden;left:0;top:0;white-space:pre;' +
    `font-family:${cs.fontFamily};font-size:${cs.fontSize};line-height:${cs.lineHeight};`;
  const m = document.createElement('span');
  m.style.cssText = 'display:inline-block;width:0;height:0;';
  probe.appendChild(m);
  nodeEditor.appendChild(probe);
  const up = m.getBoundingClientRect().bottom - probe.getBoundingClientRect().top;
  probe.remove();
  return up;
}
function seatFieldReadings(surface){
  if(seatingReadings) return;
  const rubies = surface.querySelectorAll('ruby');
  if(!rubies.length) return;
  seatingReadings = true;
  try{
    const cs = getComputedStyle(surface);
    /* The entry's own size sets RUBY_EXTRA's scale, as wrapAndMeasure does; the
       field's line gets the same lift. */
    const entryFs = (parseFloat(cs.fontSize) || NODE_FS * vs) / (vs || 1);
    surface.style.setProperty('--ruby-lift',
      (fieldLineReach(surface) + RUBY_EXTRA * (entryFs / NODE_FS) * vs).toFixed(2) + 'px');
    const sizeOf = e=> (parseFloat(getComputedStyle(e).fontSize) || NODE_FS * vs) / (vs || 1);
    rubies.forEach(ruby=>{
      const rt = ruby.querySelector('rt');
      if(!rt) return;
      /* A reading takes no rule from its run. */
      rt.style.removeProperty('text-decoration-line');
      rt.style.removeProperty('text-decoration-style');
      /* The height is rubyRise's, from the same letters at the same sizes. */
      const own = sizeOf(ruby);
      const texts = (root, skip)=>{
        const out = [], w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        let t;
        while((t = w.nextNode())) if(t.textContent.trim() && !(skip && skip.contains(t))) out.push(t);
        return out;
      };
      const baseTexts = texts(ruby, rt);
      if(!baseTexts.length) return;
      const up = Math.max(0, ...baseTexts.map(t=>{
        const pcs = getComputedStyle(t.parentElement);
        return inkReach(t.textContent, {bold: parseInt(pcs.fontWeight, 10) >= 600,
          italic: pcs.fontStyle === 'italic', caps: /small-caps/.test(pcs.fontVariantCaps || ''), fontSize: sizeOf(t.parentElement),
          family: pcs.fontFamily}).up;
      }));
      const anno = Math.max(own * RUBY_SCALE, ...texts(rt).map(t=> sizeOf(t.parentElement)));
      const rise = up + RUBY_PAD * own / NODE_FS + anno * 0.21;
      const mark = ()=>{ const m = document.createElement('span'); m.style.cssText = 'display:inline-block;width:0;height:0;'; return m; };
      const inWord = mark(), inReading = mark();
      ruby.insertBefore(inWord, rt);
      rt.appendChild(inReading);
      rt.style.top = '0px';
      const was = inReading.getBoundingClientRect().bottom;
      const want = inWord.getBoundingClientRect().bottom - rise * vs;
      inWord.remove(); inReading.remove();
      const em = parseFloat(getComputedStyle(rt).fontSize) || 1;
      rt.style.top = ((want - was) / em).toFixed(3) + 'em';
    });
  } finally {
    /* The marks set and taken away are not edits: what they told the
       watcher below is dropped, or it would seat the readings again,
       and again. */
    if(surface._sizesWatcher) surface._sizesWatcher.takeRecords();
    seatingReadings = false;
  }
}
/* Nothing in the field is touched while a phone keyboard composes a word. */
var fieldComposing = false;
function touchesReadings(records){
  return records.some(r=> r.type !== 'characterData' ||
    !!(r.target.parentNode && r.target.parentNode.closest && r.target.parentNode.closest('ruby')));
}
function watchFieldSizes(surface){
  if(surface._sizesWatched) return;
  surface._sizesWatched = true;
  surface._sizesWatcher = new MutationObserver(records=>{
    if(!nodeEditorTarget || seatingReadings || !touchesReadings(records)) return;
    if(fieldComposing){ surface._seatOwed = true; return; }
    scaleFieldSizes(surface); seatFieldReadings(surface);
  });
  surface.addEventListener('compositionstart', ()=>{ fieldComposing = true; });
  surface.addEventListener('compositionend', ()=>{
    fieldComposing = false;
    if(!nodeEditorTarget) return;
    if(surface._seatOwed){ surface._seatOwed = false; scaleFieldSizes(surface); seatFieldReadings(surface); }
    requestAnimationFrame(()=>{ if(nodeEditorTarget) positionNodeEditor(); });
  });
  surface._sizesWatcher.observe(surface, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['data-size']});
}
function syncNodeEditorLook(){
  const rec = richFields.get('nodeEditorText');
  if(!rec || !nodeEditorTarget) return;
  watchFieldSizes(rec.surface);
  scaleFieldSizes(rec.surface);
  if(nodeEditorTarget.kind === 'note'){
    rec.surface.style.fontFamily = EDGE_NOTE_FAMILY;
    rec.surface.style.fontSize = (EDGE_NOTE_FS * vs).toFixed(2) + 'px';
    rec.surface.style.setProperty('--vs', String(vs));
    rec.surface.dataset.lineH = (EDGE_NOTE_LINE_H * vs).toFixed(2);
    rec.surface.style.lineHeight = rec.surface.dataset.lineH + 'px';
    /* …in the connector's ink; a gradient's first colour. */
    rec.surface.style.color = noteInkOf(nodeEditorTarget.from, nodeEditorTarget.to);
    rec.surface.style.setProperty('--rt-ink', rec.surface.style.color || 'var(--ink)');
    return finishNodeEditorLook(rec);
  }
  const n = nodes.get(nodeEditorTarget.id);
  if(!n) return;
  // A callout is set at a note's size unless it was given one — see renderNodes.
  const size = (n.fontSize && n.fontSize >= 6 && n.fontSize <= 28) ? n.fontSize
             : isCalloutNode(n) ? EDGE_NOTE_FS : NODE_FS;
  rec.surface.style.fontFamily = fontFamilyFor(n.font);
  rec.surface.style.fontSize = (size * vs).toFixed(2) + 'px';
  rec.surface.style.setProperty('--vs', String(vs));
  rec.surface.dataset.lineH = (LINE_H * (size / NODE_FS) * vs).toFixed(2);
  rec.surface.style.lineHeight = rec.surface.dataset.lineH + 'px';
  /* …and the ink: the entry's own or inherited (a callout the connector's, an
     amalgam its lineages'). */
  rec.surface.style.color = n.labelInk || '';
  rec.surface.style.setProperty('--rt-ink', n.labelInk || 'var(--ink)');
  rec.surface.style.setProperty('--rt-face', fontFamilyFor(n.font));
  /* Where the drawing shows through the field, its caret is all that is
     seen of the field's ink, so the caret wears it. */
  rec.surface.style.caretColor = n.labelInk || '';
  return finishNodeEditorLook(rec);
}
function noteInkOf(from, to){
  const t = document.querySelector(`.edge-note[data-from="${CSS.escape(from)}"][data-to="${CSS.escape(to)}"] text`);
  if(!t) return '';
  const fill = getComputedStyle(t).fill || '';
  const ref = /url\(["']?#([^"')]+)["']?\)/.exec(fill);
  if(!ref) return fill && fill !== 'none' ? fill : '';
  /* Over a gradient line, the field takes the gradient's colour where the note
     stands. */
  const grad = document.getElementById(ref[1]);
  const stops = grad ? [...grad.querySelectorAll('stop')] : [];
  if(!stops.length) return '';
  const colourOf = (st)=> st.getAttribute('stop-color') || getComputedStyle(st).stopColor || '';
  const num = (k)=> parseFloat(grad.getAttribute(k));
  const x1 = num('x1'), y1 = num('y1'), x2 = num('x2'), y2 = num('y2');
  if(stops.length < 2) return colourOf(stops[0]);
  /* A note wears the line's colours across itself (ownGradientOf), so the field
     takes its middle. */
  let u = 0.5;
  if(grad.getAttribute('gradientUnits') === 'userSpaceOnUse'){
    if(![x1, y1, x2, y2].every(Number.isFinite)) return colourOf(stops[0]);
    let bb;
    try{ bb = t.getBBox(); }catch(e){ return colourOf(stops[0]); }
    const mx = bb.x + bb.width / 2, my = bb.y + bb.height / 2;
    const L2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
    u = L2 > 0 ? Math.max(0, Math.min(1, ((mx - x1) * (x2 - x1) + (my - y1) * (y2 - y1)) / L2)) : 0;
  }
  const at = stops.map(st=> (parseFloat(st.getAttribute('offset')) || 0) / 100);
  let k = 0;
  while(k < stops.length - 2 && u > at[k + 1]) k++;
  const span = at[k + 1] - at[k];
  const f = span > 0 ? Math.max(0, Math.min(1, (u - at[k]) / span)) : 0;
  const a = rgbaOf(colourOf(stops[k])), b = rgbaOf(colourOf(stops[k + 1]));
  const mix = (q)=> Math.round(a[q] + (b[q] - a[q]) * f);
  return `rgb(${mix('r')},${mix('g')},${mix('b')})`;
}
function finishNodeEditorLook(rec){
  /* A remark on a connector is in the connector's ink, so no colour box; ⟲
     stays for face, size and rules. */
  const hex = nodeEditor.querySelector('.tb-hex');
  const inherits = nodeEditorTarget &&
    (nodeEditorTarget.kind === 'note' ||
     (nodeEditorTarget.kind === 'entry' &&
      (nodes.get(nodeEditorTarget.id) || {}).shape === 'callout'));
  if(hex){ hex.style.display = inherits ? 'none' : ''; showHexSquare(hex, !inherits); }
  rec.surface.style.textAlign = nodeEditorAlign();
  // Once the field is in its face and size: see seatFieldReadings.
  seatFieldReadings(rec.surface);
  /* The border, which is never seen, scales with the drawing as the type
     does, so the words stand where they did when it was drawn. */
  rec.surface.style.borderWidth = Math.max(0.6, 1.6*vs).toFixed(2) + 'px';
}
/* Words are set as the edited thing sets them: a note centred, others by
   opts.align. */
function nodeEditorAlign(){
  const t = nodeEditorTarget;
  const n = t && t.kind === 'entry' ? nodes.get(t.id) : null;
  return (n && n.align) || 'center';
}
function commitNodeEditorText(){
  const t = nodeEditorTarget;
  if(!t || readOnlyView) return;
  const text = nodeEditorText.value;
  if(t.kind === 'note'){
    /* The preview has usually already written the text into EDGE_STYLES, so an
       unchanged note still updates the save state. */
    const kept = edgeStyleFor(t.from, t.to);
    if((kept.note || '') === text){ refreshSaveUI(); return; }
    /* A sum's connector says only how its number is put to the rest. */
    if(isMathEdge(t.from, t.to) && text.trim() && !mathOpOf(text)){
      flashStatus('Here only an operator: + − × ÷ ^ %');
      return;
    }
    if(!nodeEditorUndoPushed){ pushUndo(); nodeEditorUndoPushed = true; }
    /* commitEntry, not applyEdit: the snapshot was taken before the first
       keystroke. */
    commitEntry(()=>{
      /* A note written down to nothing is not a note: it goes the way an
         emptied note goes anywhere else, taking its placement with it. */
      const bare = Object.assign({}, edgeStyleFor(t.from, t.to));
      if(text.trim()) bare.note = text;
      else { delete bare.note; delete bare.notePos; delete bare.noteAt;
             delete bare.noteDir; delete bare.noteLen; delete bare.noteBg; }
      setEdgeStyleOverride(t.from, t.to, bare);
    });
    refreshSaveUI();
    return;
  }
  const id = t.id;
  const n = nodes.get(id);
  if(!n) return;
  const k = (t.tab != null && n.langTabs && n.langTabs[t.tab]) ? t.tab : null;
  const current = k !== null ? (n.langTabs[k].text || '') : (n.label || '');
  const was = labelPreview && labelPreview.id === id ? labelPreview.original : current;
  if(was === text) return;
  /* A number holds a number and nothing else; anything more is not
     written into the chart, and goes when the field is closed. */
  if(n.math === 'number' && k === null && mathNumberOf(text) === null){
    flashStatus('A math entry holds only a number');
    return false;
  }
  if(!nodeEditorUndoPushed){ pushUndo(); nodeEditorUndoPushed = true; }
  commitEntry(()=>{
    const found = workingEntry(id);
    if(!found) return;
    if(k !== null){
      /* A tab's words go back into their tab; nothing else changes. */
      const opts = entryOpts(found.entry);
      const tabs = Array.isArray(opts.langTabs) ? opts.langTabs.map(x=> Object.assign({}, x)) : [];
      if(!tabs[k]) return;
      tabs[k].text = text;
      opts.langTabs = tabs;
      putEntry(found.index, found.entry, opts);
      return;
    }
    /* The words only: a hand-set size stays and grows to hold them. */
    setField(found.entry, 'label', text);
    putEntry(found.index, found.entry, entryOpts(found.entry));
  });
  if(labelPreview && labelPreview.id === id){
    labelPreview.original = text;
    /* The preview's trailing line and space are kept after the commit, so the
       box does not shrink mid-typing. */
    if(previewedLabel(labelPreview.input) !== text) renderLabelPreview();
  }
}
function queueNodeEditorCommit(){
  if(nodeEditorCommitTimer) clearTimeout(nodeEditorCommitTimer);
  nodeEditorCommitTimer = setTimeout(()=>{ nodeEditorCommitTimer = 0; commitNodeEditorText(); }, 420);
}
function closeNodeEditor(keep){
  if(!nodeEditorTarget) return;
  fieldComposing = false;
  if(nodeEditorCommitTimer){ clearTimeout(nodeEditorCommitTimer); nodeEditorCommitTimer = 0; }
  if(noteEditorPaintFrame){ cancelAnimationFrame(noteEditorPaintFrame); noteEditorPaintFrame = 0; }
  if(nodeEditorSeat) nodeEditorSeat.textContent = '';
  if(nodeEditorStretch) nodeEditorStretch.textContent = '';
  const wasNote = nodeEditorTarget.kind === 'note';
  /* A number's field holding more than a number is not written, so what
     the preview drew goes back to the words the chart has. */
  const took = keep !== false && commitNodeEditorText() !== false;
  endLabelPreview(took);
  nodeEditor.hidden = true;
  /* The field goes with the editor, focus included, so shortcuts work at once. */
  if(nodeEditor.contains(document.activeElement)) document.activeElement.blur();
  veilDrawnWords(null);
  holdPageZoom(false);
  nodeEditorTarget = null;
  nodeEditorUndoPushed = false;
  /* A note asked for and never written is no longer drawn. */
  noteStarting = null;
  // A note left as a single space while it was being typed is not a note.
  if(wasNote){ redrawEdges(); applyVisibility(); }
}
/* Enter is a new line here, as in a note; Ctrl+Enter still settles it. */
setRichEnter('nodeEditorText', ()=> closeNodeEditor(true), {breaks: true});
/* No frame: the field is the words alone, standing on what is drawn. */
var nodeEditorVeil = null;
/* An entry's own words show as the chart draws them; the field only holds caret
   and selection over them. */
function inkFromDrawing(t){
  return !!t && t.kind === 'entry' && t.tab == null;
}
function veilDrawnWords(t){
  if(!nodeEditorVeil){
    if(!t) return;
    nodeEditorVeil = document.createElement('style');
    nodeEditorVeil.id = 'nodeEditorVeil';
    document.head.appendChild(nodeEditorVeil);
  }
  nodeEditor.classList.toggle('ink-from-drawing', !!t && inkFromDrawing(t));
  if(!t){ nodeEditorVeil.textContent = ''; return; }
  /* …unless the drawing is what is shown (inkFromDrawing). */
  if(inkFromDrawing(t)){ nodeEditorVeil.textContent = ''; return; }
  const words = ' :is(.node-label-text, .edge-note-text, .sticker-glyph, .sticker-missing, .text-underline)';
  const on = t.kind === 'note'
    ? [`.edge-note[data-from="${cssEscape(t.from)}"][data-to="${cssEscape(t.to)}"]`]
    : [`.node[data-id="${cssEscape(t.id)}"]`, `.bio-card-g[data-id="${cssEscape(t.id)}"]`];
  nodeEditorVeil.textContent = on.map(s=> s + words).join(',\n') + '{opacity:0 !important;}';
}
/* The ✓, since Enter is a line break; pressed without taking focus. */
{
  const done = document.getElementById('nodeEditorDone');
  if(done){
    done.addEventListener('mousedown', ev=> ev.preventDefault());
    done.addEventListener('click', ev=>{ ev.stopPropagation(); if(nodeEditorTarget) closeNodeEditor(true); });
  }
}
/* A phone's keyboard coming up resizes the window; the field is put back
   on its entry, and its toolbar back on the narrower page. */
window.addEventListener('resize', ()=>{ if(nodeEditorTarget) positionNodeEditor(); });
/* Android Chrome resizes only the visual viewport for its keyboard; the toolbar
   is measured against that. */
if(window.visualViewport) window.visualViewport.addEventListener('resize', ()=>{
  if(nodeEditorTarget) positionNodeEditor();
});
/* The surface writes to the textarea without an input event, so preview and
   commit are driven from the surface. */
(()=>{
  const rec = richFields.get('nodeEditorText');
  if(!rec) return;
  rec.surface.addEventListener('input', ()=>{
    /* A number is counted as typed; a lone minus waits. */
    const t = nodeEditorTarget, n = t && t.kind !== 'note' && nodes.get(t.id);
    if(n && n.math === 'number' && t.tab == null && mathNumberOf(nodeEditorText.value) !== null){
      if(nodeEditorCommitTimer){ clearTimeout(nodeEditorCommitTimer); nodeEditorCommitTimer = 0; }
      commitNodeEditorText();
      requestAnimationFrame(positionNodeEditor);
      return;
    }
    queueNodeEditorCommit();
    // The entry is growing under the field, so the field follows it —
    // put back by the preview that redraws it, where there is one.
    if(!(labelPreview && n && labelPreview.id === n.id)) requestAnimationFrame(positionNodeEditor);
  });
  /* A note's plate follows typing by being redrawn, on the entries' frame
     budget. */
  rec.surface.addEventListener('input', ()=>{
    if(!nodeEditorTarget || nodeEditorTarget.kind !== 'note') return;
    if(noteEditorPaintFrame) cancelAnimationFrame(noteEditorPaintFrame);
    noteEditorPaintFrame = requestAnimationFrame(()=>{
      noteEditorPaintFrame = 0;
      if(!nodeEditorTarget || nodeEditorTarget.kind !== 'note') return;
      const t = nodeEditorTarget;
      const kept = edgeStyleFor(t.from, t.to);
      // A sum's connector shows only an operator, even half typed.
      if(isMathEdge(t.from, t.to) && nodeEditorText.value.trim() && !mathOpOf(nodeEditorText.value)) return;
      /* The preview writes into EDGE_STYLES, so the chart is pushed on the undo
         stack before the first letter. */
      if(!nodeEditorUndoPushed){ pushUndo(); nodeEditorUndoPushed = true; }
      setEdgeStyleOverride(t.from, t.to,
        Object.assign({}, kept, {note: nodeEditorText.value || ' '}));
      redrawEdges();
      applyVisibility();
      positionNodeEditor();
    });
  });
})();
/* Anywhere else settles it, except the field's toolbar and its pickers (placed
   against the viewport). */
const NODE_EDITOR_SATELLITES = '#nodeEditor, .sticker-picker, #stickerPicker, #refPicker, #mediaPicker, .mini-toolbar, .tb-drop';
/* …and a press on the thing being written in is writing in it. */
function pressIsOnEditedThing(t){
  const e = nodeEditorTarget;
  if(!e || !t || !t.closest) return false;
  if(t.closest('.node-controls')) return false;
  if(e.kind === 'entry') return !!t.closest(`.node[data-id="${cssEscape(e.id)}"], .bio-card-g[data-id="${cssEscape(e.id)}"]`);
  if(e.kind === 'note') return !!t.closest(`.edge-note[data-from="${cssEscape(e.from)}"][data-to="${cssEscape(e.to)}"]`);
  return false;
}
document.addEventListener('mousedown', ev=>{
  if(!nodeEditorTarget) return;
  const t = ev.target;
  if(t && t.closest && t.closest(NODE_EDITOR_SATELLITES)) return;
  if(pressIsOnEditedThing(t)){
    ev.preventDefault();
    ev.stopPropagation();
    const surface = document.querySelector('#nodeEditor .rich-surface') || nodeEditorText;
    if(surface && surface.focus) surface.focus();
    const swallow = (c)=>{ c.stopPropagation(); c.preventDefault(); };
    window.addEventListener('click', swallow, {capture: true, once: true});
    window.addEventListener('dblclick', swallow, {capture: true, once: true});
    // A press that ends in no click must not leave the swallow waiting.
    setTimeout(()=>{ window.removeEventListener('click', swallow, true);
                     window.removeEventListener('dblclick', swallow, true); }, 600);
    return;
  }
  closeNodeEditor(true);
}, true);

