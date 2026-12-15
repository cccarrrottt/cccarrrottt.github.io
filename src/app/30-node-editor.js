/* ---------------------------------------------------------------------
   The in-node editor.

   An entry's words used to be written in the settings drawer: click the
   entry, find the pencil, and type into a form at the other side of the
   screen while the thing being changed sat where it always was. The two
   were connected only by a live preview — which is to say, by the reader
   watching two places at once.

   They are one place now. A double click puts a field on the entry
   ITSELF, at the entry's own width, in the entry's own face and size and
   ink, with the toolbar floating just above it. It is written as a note
   is (the owner's word of 20.11): Enter starts a new line, and the field
   is let go of with a click anywhere else, which is what a reader does
   next anyway, with Escape, Ctrl+Enter or the ✓ on its toolbar. The
   drawer still holds everything an entry has that is not its words, and
   its Label field still works exactly as it did — this is a second way in,
   not a replacement for the form.

   The entry underneath keeps redrawing as you type, so it grows and wraps
   under the field, and the field is put back over it after every redraw.
   --------------------------------------------------------------------- */
const nodeEditor = document.getElementById('nodeEditor');
const nodeEditorText = document.getElementById('nodeEditorText');
/* `var`, deliberately: applyTransform runs while the page is still being
   built, long before this line is reached, and it asks whether the in-node
   field is open. A `let` is in its temporal dead zone until then — and a
   dead-zone read throws even from inside a typeof — so the first transform
   of the session took the whole boot down with it. */
var nodeEditorUndoPushed = false, nodeEditorCommitTimer = 0;
var noteEditorPaintFrame = 0;
/* WHAT the field is open on.
 *
 * Four things on this chart are a piece of text drawn on the drawing: an
 * entry's label, a portrait's card, a connector's note, and a callout. All
 * four used to be typed into a form somewhere else — three different forms
 * — and all four are now written where they are drawn, by one field. What
 * differs between them is only three questions: where is the box, what
 * does it currently say, and what does saying something else mean. So the
 * target is an object that answers those three, and everything else about
 * the field is the same code. */
function sameEditorTarget(a, b){
  if(!a || !b || a.kind !== b.kind) return false;
  // Two tabs of one entry are two different pieces of text, so moving
  // between them is opening the field somewhere else, not staying put.
  return a.kind === 'entry'
    ? (a.id === b.id && (a.tab ?? null) === (b.tab ?? null))
    : (a.from === b.from && a.to === b.to);
}
/* Which of an entry's texts is on the screen right now — its label, or the
   language tab it has been switched to. An entry with tabs shows one text
   at a time, and the one it is showing is the one a reader who double-clicks
   it means. */
function shownTabOf(id){
  const n = nodes.get(id);
  if(!n || !n.langTabs || !n.langTabs.length) return null;
  const k = activeLangTab.get(id);
  return (k == null || k < 0 || k >= n.langTabs.length) ? null : k;
}
/* Where the field goes: over the entry's own box — or, for a portrait,
   over the CARD, because a portrait's words are on the card and the circle
   holds a picture; or, for a connector's note, over the plate. */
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
    /* The card's own rectangle, which the card wrote down for us — not the
       group's bounding box, which also contains the stub joining it to the
       portrait and so begins at the circle's rim. */
    const box = g && g.dataset.box && g.dataset.box.split(' ').map(Number);
    if(box && box.length === 4 && box.every(v=> Number.isFinite(v))){
      const [bx, by, bw, bh] = box;
      const turn = quarterTurnOf(n);
      if(!turn) return {x:bx, y:by, w:bw, h:bh};
      /* A turned portrait's card has gone round its portrait (see
         drawOneBioCard): the field stands at the card's turned middle and
         is turned itself; `outer` is the card as drawn. */
      const px = n.x + n.w/2, py = n.y + n.h/2;
      const a = turn * Math.PI / 180, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
      const dx = bx + bw/2 - px, dy = by + bh/2 - py;
      const mx = px + dx*c - dy*s, my = py + dx*s + dy*c;
      const side = turn % 180 ? {w: bh, h: bw} : {w: bw, h: bh};
      return {x: mx - bw/2, y: my - bh/2, w: bw, h: bh, turn,
              outer: {x: mx - side.w/2, y: my - side.h/2, w: side.w, h: side.h}};
    }
  }
  /* A turned entry writes its words along its own length, so the field is
     the UPRIGHT box — the same middle, the sides the other way round — and
     is turned to match; `outer` is the box as drawn, which the toolbar has
     to clear. */
  const turn = quarterTurnOf(n);
  const outer = {x:n.x, y:n.y, w:n.w, h:(n.h || 0)};
  /* A card writes its heading in a band of its own, below the picture.
     The field covers that band — found in the upright card and turned
     about the card's middle with the rest of it. */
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
/* The toolbar's height is part of where the field goes — the field stands
   under it — and it can change after the field was placed: a face
   arriving widens the font's name, the row no longer fits, and the tick
   goes down to a second row. The field went down with it, a row below the
   words it was covering, and the caret blinked under the text (the
   owner's screenshot of 5.12). So a toolbar that changes height places
   the editor again. */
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
  /* The field is the entry's own width, so a label wraps in the field
     exactly where it will wrap on the entry. The toolbar is NOT: it is a
     row of buttons whose size is its own business, and squeezing it to the
     width of a narrow entry turned five controls into five rows.
   *
     The floor is in CHART units, not screen ones. Written as a flat 120
     screen pixels it stopped shrinking as the drawing was zoomed out while
     the type inside it went on shrinking — so at a distance the field was
     a wide box with a line of ants in it, several times the size of the
     entry it was standing on. Multiplied by the zoom, the field and its
     words shrink together and the two always read as one thing. */
  /* Whether the thing under the field wraps its own text. A portrait's card
     and a connector's plate are laid out to a fixed width and run to as many
     lines as they need; an entry's label is put on one line and allowed to
     run past the box. The field does the same as whatever it is covering —
     see the stylesheet, where the two cases are spelled out. */
  const tn = nodeEditorTarget.kind === 'entry' ? nodes.get(nodeEditorTarget.id) : null;
  /* A remark — a connector's note or a callout — wraps as well, but not at
     the width it has NOW. Its plate or card is closed on the words it holds
     and widens as more are typed, up to a width of its own; only past that
     does it fold. So the field does exactly that: it is as wide as its
     words (`width:max-content`) and folds at the remark's ceiling, which
     is `fitW`. It used to be held at the plate's present width, so the
     field broke a line the drawing still had room for — and, opened on a
     callout, it was not folded at all and was set at an entry's size
     rather than a remark's, a field half again as big as the card. */
  const remark = nodeEditorTarget.kind === 'note' || (tn && isCalloutNode(tn));
  /* …except that a CALLOUT does not fill to its ceiling before it folds.
     Its card picks a width that balances its lines (see renderNodes), so a
     short remark of three words can already stand on two lines well under
     the ceiling — and a field folding only at the ceiling opened as one
     long line, half as tall and half again as wide as the card under it.
     So on a callout the fold is the card's own present width: the card is
     laid out again on every keystroke and the field follows it there. The
     extra pixel is the hair by which a browser sets a line wider than the
     drawing measured it, which would otherwise fold the field a word
     early. */
  const fitW = !remark ? 0
    : nodeEditorTarget.kind === 'note' ? EDGE_NOTE_MAXW
    : tn.w - 2 * textInsetFor(tn) + 1;
  const wraps = !remark && !!(tn && (tn.shape || '') === 'ellipse');
  nodeEditor.dataset.wrap = remark ? 'fit' : wraps ? 'on' : 'off';
  /* The field starts as exactly the box it stands on — never bigger.
   *
   * It used to have a floor of its own, 120 units wide, and the height of
   * the textarea it replaced, so on a small entry the field opened as a
   * slab several times the size of the thing being edited and hid the
   * entries round it. Now the box sets the size and the field fits its
   * words into it: measured bare, then padded out to the box; where the
   * type's line is taller than a box closed on its ink, the field hangs
   * over the box rather than squeeze the line. As the words grow the entry grows under them, and the
   * field — put back over it after every redraw — grows with it.
   *
   * Where the field wraps, the width is the box's and is not negotiable;
   * where it does not, the box's width is a floor (`width:max-content`), so
   * the field is the entry's width until the words need more, which is
   * what the entry itself does. */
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
  /* Never drawn in to fit. A box closed on its ink is shorter than the
     line its words stand on, and pressing the line to the box's height
     set the words on top of one another — the field showed the text
     squeezed where the entry shows it as it is. The field keeps the
     drawing's own line and hangs over the box, above and below alike. */
  const fitted = rec.surface.getBoundingClientRect();
  const padY = Math.max(0, (hBox - fitted.height) / 2);
  /* An empty field has no words to centre, only a caret, and what it
     measures as is the browser's idea of an empty line — a width that is
     not the caret's, so the caret stood off the middle of a wide box
     (the owner's screenshot of 1.12, evening). Empty, the field is the
     box's width with no padding across, and the caret goes where the
     field's own alignment puts it. */
  const empty = !rec.surface.textContent.replace(/\u200b/g, '') && !rec.surface.querySelector('img, video, .sticker-glyph');
  const padX = wraps || empty ? 0 : Math.max(0, (w - fitted.width) / 2);
  surf.padding = padY.toFixed(2) + 'px ' + padX.toFixed(2) + 'px';
  // The padding is inside the ceiling's box, so the ceiling makes room for it.
  if(remark) surf.maxWidth = (fitW * vs + edgePx + 2 * padX).toFixed(2) + 'px';
  /* The browser sets a line a hair wider than the drawing measured it.
     That hair is let hang over the field's edge rather than make the field
     bigger than the box; so is a line taller than a box closed on its ink. */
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
  /* Vertically CENTRED on the entry, because that is where the entry
     writes its words. A field pinned to the top of the box would put what
     is being typed a line above where it will end up. */
  const fieldH = rec.surface.getBoundingClientRect().height || NODE_EDITOR_MINH * vs;
  const fieldTop = top + (box.h*vs - fieldH)/2;
  const outerTop = box.outer ? (r.top - host.top) + box.outer.y*vs + vy : fieldTop;
  const barW = bar ? bar.getBoundingClientRect().width : w;
  /* Grown past the entry, the field grows BOTH WAYS. An entry writes its
     words centred on itself and lets a long one hang off either end; a
     field pinned to the entry's left edge and growing rightwards would put
     the same words somewhere else entirely. */
  const fieldW = rec.surface.getBoundingClientRect().width || w;
  /* Only where it is allowed to grow. A field that wraps is the width of the
     thing it covers and starts where that thing starts; one that grows past
     the box is showing words that hang off both ends, and centring is the
     only placement that puts them where the drawing puts them. */
  const fieldLeft = wraps ? left : left - Math.max(0, (fieldW - box.w*vs) / 2);
  /* The FIELD stands on its entry, wherever that is; only the TOOLBAR is
     kept on the page.
   *
     The two used to be kept on the page together, by the wider of the
     two — and the toolbar is a row of buttons up to 340 pixels long. On a
     phone that is most of the screen, so any entry right of the first
     fifth of it had its field pushed left off its words to make room for
     the buttons above it: the field "slid off sideways" the moment it
     opened. The toolbar is not part of what is being edited and can stand
     anywhere over it; the field is, and has exactly one place to be. A
     field over an entry that is half off the view is half off the view —
     the entry is too, and the chart can be moved under it. */
  const x = fieldLeft;
  const barX = Math.max(6, Math.min(fieldLeft, host.width - barW - 6));
  if(bar) bar.style.marginLeft = (barX - x).toFixed(2) + 'px';
  /* Over a turned entry the field is drawn taller than it is laid out, so
     the toolbar is held off by the difference to stay clear of it. */
  const lift = Math.max(0, fieldTop - outerTop);
  /* With no room above the entry for its toolbar — an entry at the very
     top of the view — the toolbar goes UNDER it rather than pushing the
     field down off the words, which is what holding the whole editor on
     the page used to do. */
  const above = fieldTop + hang - barH - gap - lift;
  /* On a phone the toolbar goes UNDER the field whenever there is room.
     Words picked out with a finger bring up the phone's own menu — cut,
     copy, paste — and it stands ABOVE them, which is exactly where the
     toolbar was: the two covered each other, and part of a label could not
     be formatted at all. Under, it is held off by the height of the
     teardrop handles the phone hangs below a selection. Where the keyboard
     leaves no room under the field, it goes back above. */
  const touch = document.body.classList.contains('touch-input');
  const handles = touch ? 26 : 0;
  const vv = window.visualViewport;
  const viewBottom = (vv ? vv.offsetTop + vv.height : window.innerHeight) - host.top;
  const roomUnder = fieldTop + fieldH + handles + gap + barH <= viewBottom - 6;
  const under = above < 6 || (touch && roomUnder);
  nodeEditor.classList.toggle('bar-under', under);
  /* The toolbar keeps its gap from the BOX, which stands `hang` inside
     the field; so the field runs on under the toolbar's gap by that much,
     and the field stays centred on the box it stands on. */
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
  /* Seated again now that the field has the width it will keep: a
     reading seated while the field was still at the last thing's width
     could have had its word on another line. */
  if(!fieldComposing) seatFieldReadings(rec.surface);
  alignEditorOnInk();
}
/* The last word on where the field stands: on the words it is covering.
 *
 * Everything above places the field by the BOX — centred on it, padded out
 * to it — and that is right only as far as the drawing writes its words in
 * the middle of its box, which it does not quite: an SVG line stands on a
 * baseline worked out from the face's own metrics, an HTML line in a line
 * box, and the two put the same words a little apart. A little in chart
 * units, which the zoom then multiplies — so the field sat on its entry at
 * the zoom the chart opens at and slid a few pixels down it as the chart
 * was brought closer, on an entry, a note and a callout alike.
 *
 * So once it is placed, the words in the field are measured against the
 * words drawn under it and the whole editor is moved by the difference.
 * Only by a difference smaller than the words themselves: a larger one is
 * not a misplacement but a drawing that has not caught up with the typing
 * yet, and the next redraw puts the field back. A turned field is left as
 * placed — its words run along the other axis. */
function alignEditorOnInk(){
  const t = nodeEditorTarget;
  const rec = richFields.get('nodeEditorText');
  if(!t || !rec || nodeEditor.hidden) return;
  /* Measured with the lines where their layout puts them; the seating
     the last keystroke gave them is written again at the end, or taken
     away where nothing seats them now. */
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
  /* A sticker in the words is drawn beside the text, not in it (an
     <image> cannot live in a <text>), so the line's ink runs on past the
     text to the last sticker. Measured from the text alone, the line's
     middle was short of the drawing's by half the stickers, and the field
     was moved that far off its entry (the owner's screenshot of 29.10:
     "Dghdhx" and two stickers, the field a sticker's width to the left).
     They count across only; up and down the words are the line. */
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
  /* Up and down, by the first letter rather than by the whole block. The
     block's height is the ink of everything in it, and a reading counts
     in it differently on the two sides — the drawing's tspan reaches as
     far as its face's box, the field's reading as far as its own — so a
     label with a reading on its first line stood a unit lower in the field
     than on the chart. A letter's box is the face's ascent and descent at
     that letter's size on both sides, so two of them can be laid one on
     the other exactly. */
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
          /* Across, by the same letter's pen too: the middle of the whole
             block counts an italic's overhang on one side and not the
             other, and put every letter of "**bold** *it*" a third of a
             pixel to the right. Up and down, by its baseline. */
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
/* Every letter the field is measured by is measured through this one
   range. A range is live: the page keeps every one it has handed out up
   to date through every change to the document until it is collected, so
   the few hundred a keystroke's measuring used to make (three passes over
   every letter, in stretchLinesToDrawing alone) made each node the next
   redraw took away cost a walk over all of them — two thirds of a
   phone's redraw of the connectors went in removeChild (the owner's
   videos of 14.12). It lets go of the letter as soon as it has its box. */
const letterRange = document.createRange();
function letterBox(tn, j){
  letterRange.setStart(tn, j); letterRange.setEnd(tn, j + 1);
  const q = letterRange.getBoundingClientRect();
  letGoOfLetter();
  return q;
}
function letGoOfLetter(){ letterRange.setStart(document, 0); letterRange.collapse(true); }
/* What is not a letter stands where the drawing has it too (the owner's
 * list of 24.11: "once and for all").
 *
 * With every line seated, the letters agree to the device pixel — and a
 * sticker and a reading still did not, by a pixel this way or that,
 * depending on the zoom: the field lays a picture out on a whole pixel
 * and a reading at a height worked out from the face, where the drawing
 * puts each at the fraction its arithmetic gives. Worked out again here
 * the same way would only be a third place for the two to differ. So
 * each is measured against the one the drawing made — the n-th sticker
 * against the n-th, a reading's first letter's pen and baseline against
 * the drawing's — and moved the rest of the way by a translation, which
 * lays nothing out again. More than a few pixels apart is not this, and
 * is left alone. */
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
  /* A reading is text, and text in the field is painted a pixel from where
     its geometry says (see seatLinesOnPixels) — so a reading is seated by
     where it stands from its own word, as the drawing has it, and the word
     carries the line's correction to both. The letters of the two sides
     are paired in order, as the lines' are. */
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
/* Across a line, the field's letters and the drawing's can drift apart
 * as the line goes on (the owner's screenshots of 23.11, a phone: the
 * first letter of the line on its letter and the last a couple of pixels
 * short). The drawing sets each word where the widths it MEASURED put it,
 * at the size the chart is drawn at; the field lets the browser advance
 * its letters at the size the zoom has made them. On this machine the two
 * agree to a fiftieth of a pixel. On a phone's Chrome they need not: a
 * face is hinted, or its advances rounded, differently at different sizes,
 * and the difference is the same sign at every letter, so it adds up along
 * the line.
 *
 * So each line of the field is given the letter- and word-spacing that lay its
 * letters best on the drawing's — found, not assumed: the line is laid out
 * once as it is and once with a twentieth of an em of spacing, which says how far each
 * letter moves per pixel (a reading's word, a sticker and a centred line
 * included), and the spacing is what fits the drawing's letters, by least
 * squares, relative to the line's first letter. Where they already agree
 * it comes out as nothing and no rule is written. */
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
  /* Laid out three ways by the lines' own style, set and taken off again
     at once: a stylesheet rewritten restyles the whole page, three times a
     keystroke, and the lines' own style only themselves. What the lines
     are given in the end still goes in the sheet, which a line typed after
     one does not copy. */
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
    /* Two ways to move a letter — a little after every letter, and a
       little after every space, since the drawing places each WORD by
       its measured width and lets the face space the letters inside it —
       fitted together: the least-squares answer of two unknowns. */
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
/* Laid one on the other, the two baselines agree to a hundredth of a
 * pixel — and the words still showed a whole pixel apart (the owner's list
 * of 22.11, evening: "not a pixel between them"). That pixel is the
 * painting, not the layout. Chromium places an HTML line on the nearest
 * whole CSS pixel (two device pixels at a time at a density of two), and
 * an SVG line on the device pixel its baseline is in at a density of one,
 * on the nearest at two; the field then paints one device pixel above the
 * drawing. Measured by painting each alone and sweeping it across a pixel
 * in steps of a twentieth. At densities between and beyond (1.25, 1.5,
 * 2.625, 3) the rule for two was the nearest found: the same pixels or
 * one device pixel off, where the baseline alone was up to three.
 *
 * So each line of the field is moved, by a translation — which the browser
 * does carry out to the single device pixel — from where HTML would paint
 * it to where the drawing paints the same line. Each line on its own,
 * since the two step down by a fraction of a pixel a line and round it
 * differently; by a stylesheet, not by the lines' own style, which a line
 * typed after one would copy. */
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
  /* Across, each line onto the drawing's letters as a whole: the field
     is placed by the first letter of its first line, and a line below it
     is wherever its centring put it, which follows the widths each side
     measured (stretchLinesToDrawing). By the mean of its letters' misses,
     a part of a pixel at most where the two agree. */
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
/* A phone's browser zooms the whole PAGE in on a field whose type is
   smaller than 16 pixels as it takes the focus, and pans the page to it —
   which on this chart is nearly every field, since it is set at the size
   the entry is drawn at, and an entry seen whole on a phone is small. The
   page swung off sideways and stayed there: the chart is not the thing
   that zoomed, so nothing on it could bring it back. While the field is
   open the page's zoom is held where it is; the chart's own zoom is what
   makes the words bigger. Given back on close, so a reader can still
   pinch the panels. */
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
/* A sum's connector says how its number is counted and nothing else, so
   its note is not written but picked (the owner's list of 1.12): a list
   of the operators under it, as the style bar's border list is. */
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
  /* Words, or a note that has just been asked for and has none yet — which
     is the only way a first note is ever written, since the field is where
     the words come from. Every edge carries an empty `note` by default, so
     emptiness alone cannot mean "there is a note here". */
  const starting = noteStarting && noteStarting.from === from && noteStarting.to === to;
  if(!st || (!st.note && !starting)) return false;
  const target = {kind:'note', from, to};
  /* A note written along its line has no plate for the field to stand on
     until somebody is writing in it (see drawEdgeNote), and the field
     asked for the plate first — so it never opened, and the words could
     not be changed (the owner's list of 30.10). It is marked as being
     written first, and drawn level for the field. */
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
  /* An entry's box grows under the field as the words are typed; a note's
     plate is redrawn by the connector instead, so only the entry needs the
     live preview the drawer's Label field uses. */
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
/* Where a double click asked for the caret (the owner's list of 8.12).
 *
   The field stands on the words it covers, letter on letter, so the
   point that was clicked on the drawing is the same point in the field:
   the caret goes between the letters there, into a reading only if the
   reading is what was clicked. It used to go to the end of the words,
   whatever was pressed — and where the words ended in a reading, the end
   was inside the reading, so the caret opened in the little text over a
   word (n28 on the owner's chart). Null when the point is not on the
   field's words, and the end is used. */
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
/* A size set on a run is in the chart's units, and the field is the
   drawing at its zoom: the field's own size is multiplied by the zoom,
   and a run's must be too — written as it is stored (data-size, px) it
   stood at its size at 100% whatever the zoom, so a run made larger
   looked larger or smaller in the field than it came out on the chart
   (the owner's list of 11.11). And inside a reading, a run is drawn at
   RUBY_SCALE of its size, as the chart draws an annotation (layoutLine).
   The stored value stays data-size; only the shown size is scaled, and
   it is scaled again whenever anything in the field changes or the zoom
   does. */
function scaleFieldSizes(surface){
  surface.querySelectorAll('[data-size]').forEach(e=>{
    const v = parseFloat(e.dataset.size);
    if(!Number.isFinite(v)) return;
    const inRt = !!(e.closest('rt') && surface.contains(e.closest('rt')));
    const want = (v * vs * (inRt ? RUBY_SCALE : 1)).toFixed(2) + 'px';
    if(e.style.fontSize !== want) e.style.fontSize = want;
  });
}
/* A reading in the field stands as high over its word as the chart puts
 * it (rubyRise): clear of the word's tallest letter, by the letters
 * themselves.
 *
   It used to be a fixed nudge in the stylesheet, set to agree with the
   chart on one machine — and the chart's height is measured from the
   face, so on a machine with other faces the two parted by a few pixels.
   Here each reading's baseline and its word's are found where the
   browser put them (an empty mark standing on each), and the reading is
   moved by the difference, in its own ems so a zoom keeps it. */
let seatingReadings = false;
/* How far over its baseline a plain line of the field reaches: the top of
   the line box the field's own line-height makes. A reading's line is
   lifted by RUBY_EXTRA over that (see the stylesheet's ruby::before). */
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
    /* The entry's own size, which is what the drawing makes room by: a
       line carrying a reading is RUBY_EXTRA at the ENTRY's scale taller
       than one that does not (wrapAndMeasure), whatever size the run the
       reading sits in. The field's line box is given the same lift. */
    const entryFs = (parseFloat(cs.fontSize) || NODE_FS * vs) / (vs || 1);
    surface.style.setProperty('--ruby-lift',
      (fieldLineReach(surface) + RUBY_EXTRA * (entryFs / NODE_FS) * vs).toFixed(2) + 'px');
    const sizeOf = e=> (parseFloat(getComputedStyle(e).fontSize) || NODE_FS * vs) / (vs || 1);
    rubies.forEach(ruby=>{
      const rt = ruby.querySelector('rt');
      if(!rt) return;
      /* A reading takes no rule from the run it sits in (the owner's list
         of 25.11), as the chart draws it: whatever rule it has is its own,
         on the runs inside it. */
      rt.style.removeProperty('text-decoration-line');
      rt.style.removeProperty('text-decoration-style');
      /* The height is rubyRise's, asked of the same letters at the same
         sizes: the word's tallest letter run by run, RUBY_PAD at the size
         the unit is set in, and the reading's depth at its largest run.
         It was asked at the ENTRY's size, so a reading over a word set
         larger stood where it would stand over a word of ordinary size —
         inside the word. */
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
/* Nothing in the field is touched while a word is being composed.
 *
   A phone's keyboard writes each word as a composition, which it keeps
   replacing until the word is done, and it holds on to where that word
   stands in the field. Seating a reading sets marks into the field and
   takes them out again (seatFieldReadings, seatInlinesOnDrawing), and
   done under a composition that moved the word from under the keyboard:
   it wrote the word again beside itself, letters doubled (the owner's
   video of 14.12, "Moviebdxbb"). What a word being composed changes is
   seated once it is done. And a letter typed outside every reading moves
   no reading off its word, so it seats none. */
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
    /* …in the connector's ink, which the note is drawn in: the field
       showed the page's default black over a note drawn red (the owner's
       list of 3.11). A line in two colours writes its note in a gradient,
       which a field cannot wear; it takes the first. */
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
  /* …and the ink: the entry's own, or the one it inherits — a callout
     the connector's, an amalgam its lineages'. Typed into an entry with
     no words yet, the field used to show the default ink until the words
     were saved and drawn (the owner's list of 28.10). */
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
  /* A line in a gradient writes its note in that gradient, and the note
   * stands somewhere along it: the colour the field takes is the one the
   * gradient has THERE. It took the first stop, which is the colour at
   * the line's start, and over a note in the middle of a green-to-dark
   * line the field was a lighter green than the words it covers (the
   * owner's list of 2.11). The gradient runs between two points in the
   * chart's own space (makeEdgeGradient), so the note's middle is
   * projected on to it and the two stops either side are mixed. */
  const grad = document.getElementById(ref[1]);
  const stops = grad ? [...grad.querySelectorAll('stop')] : [];
  if(!stops.length) return '';
  const colourOf = (st)=> st.getAttribute('stop-color') || getComputedStyle(st).stopColor || '';
  const num = (k)=> parseFloat(grad.getAttribute(k));
  const x1 = num('x1'), y1 = num('y1'), x2 = num('x2'), y2 = num('y2');
  if(stops.length < 2) return colourOf(stops[0]);
  /* A note wears the line's colours across itself now (ownGradientOf, the
     owner's comment on the 1.12 previews), so the field over it takes the
     colour its own sweep has in its middle. */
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
  /* A remark on a connector is written in the CONNECTOR'S ink — a note and
     a callout both follow the line they belong to — so the field offers no
     colour box while it is open on one of them. The ⟲ stays: it clears a
     face, a size, a bold or a rule, none of which is the line's to decide. */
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
/* How the words are set in the field: the way the thing being edited sets
   them. A connector's note is centred on the drawing; an entry's label,
   a caption or a callout stands the way it was set (opts.align). */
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
    /* The preview below has usually written this text into EDGE_STYLES
       already, so an unchanged note is not a reason to skip the save
       state: the chart may still differ from what was saved. */
    const kept = edgeStyleFor(t.from, t.to);
    if((kept.note || '') === text){ refreshSaveUI(); return; }
    /* A sum's connector says only how its number is put to the rest. */
    if(isMathEdge(t.from, t.to) && text.trim() && !mathOpOf(text)){
      flashStatus('Here only an operator: + − × ÷ ^ %');
      return;
    }
    if(!nodeEditorUndoPushed){ pushUndo(); nodeEditorUndoPushed = true; }
    /* commitEntry, not applyEdit: the snapshot was taken once, before the
       first keystroke reached the chart, and a second one here would be of
       the preview — undo would land on half-typed text. */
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
      /* A tab's words go back into the tab they came from, and nothing else
         about the entry is touched — the label, the other tabs and every
         option keep exactly what they had. */
      const opts = entryOpts(found.entry);
      const tabs = Array.isArray(opts.langTabs) ? opts.langTabs.map(x=> Object.assign({}, x)) : [];
      if(!tabs[k]) return;
      tabs[k].text = text;
      opts.langTabs = tabs;
      putEntry(found.index, found.entry, opts);
      return;
    }
    /* The words, and nothing else: a size set by hand stays.
     *
       Writing in an entry used to give it back its own size, because a box
       shrunk by hand stayed shrunk however much was typed into it and the
       words ran out past its border. A box sized by hand now grows to hold
       its words by itself (minSize, renderNodes), so that reason is gone —
       and the cure had become the fault: the commit made a pause in the
       typing and an Enter both threw the hand-set size away, and the box
       jumped to the size and the place an unsized box takes (the owner's
       list of 7.11). */
    setField(found.entry, 'label', text);
    putEntry(found.index, found.entry, entryOpts(found.entry));
  });
  if(labelPreview && labelPreview.id === id){
    labelPreview.original = text;
    /* The commit drew the entry from the chart, and the chart has no line
       opened at the end and not yet written on — only the preview holds
       that one, nor a space at the end of a line. Drawn without them the
       box went back to one line under a field of two, after any pause in
       the typing on an empty last line (the owner's video of 7.12). */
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
  /* The field goes with the editor, focus and all. Hidden, it could keep
     the focus — the browser lets go of it only when it next lays the page
     out — and while it held it the page's shortcuts took it for typing:
     Ctrl+S straight after Esc saved nothing. */
  if(nodeEditor.contains(document.activeElement)) document.activeElement.blur();
  veilDrawnWords(null);
  holdPageZoom(false);
  nodeEditorTarget = null;
  nodeEditorUndoPushed = false;
  /* A note that was asked for and never written stops being drawn here.
     Whatever the field decided — words, or nothing — the note is now an
     ordinary one, and an ordinary one with no words is not drawn at all. */
  noteStarting = null;
  // A note left as a single space while it was being typed is not a note.
  if(wasNote){ redrawEdges(); applyVisibility(); }
}
/* Enter is a new line here, as in a note; Ctrl+Enter still settles it. */
setRichEnter('nodeEditorText', ()=> closeNodeEditor(true), {breaks: true});
/* No frame (the owner's word of 20.11): the field is the words and
 * nothing else, standing on the entry, the card's band, the figure or
 * the note's plate as they are drawn. It used to be a panel with an
 * accent frame laid over the box, so writing in an entry was writing in
 * a box laid on it; now the box under the field is the entry's own.
 *
 * So the words DRAWN under the field are put out of sight while it is
 * open — the field's own are where they stand, and both at once were the
 * same words twice, a hair apart. By a sheet of their own, keyed on what
 * is being written in, so it holds through every redraw the typing
 * makes; the drawing itself is not touched, and what an edit keeps or
 * redraws (drawOrKeep) is as it was. */
var nodeEditorVeil = null;
/* An entry's own words, though, are shown as the chart draws them, and
 * the field only holds the caret and the selection over them (the owner's
 * list of 24.11: the field "slightly differs from what is drawn — once and
 * for all"). Every pass of seating the field on the drawing brought it to
 * within a device pixel, and a pixel is what a browser's two ways of
 * painting differ by: an HTML line, a picture in it and a rule under it
 * land on whole pixels, the drawing on the fractions its arithmetic gives,
 * and which way each rounds depends on the zoom and the screen. Shown
 * through, the words being written ARE the drawing — the typing redraws
 * the entry every frame (beginLabelPreview) — so a rule, a sticker or a
 * reading cannot stand anywhere else. A note is not redrawn as it is
 * typed, and a language tab's field is not seated on its drawing, so
 * those still show the field's own words. */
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
/* The ✓ on the field's toolbar, since Enter is a line break. Pressed without taking the focus, so the field
   is still the one being settled when the click arrives. */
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
/* Chrome on Android no longer resizes the window for its keyboard — only
   the visual viewport — and the toolbar's room under the field is
   measured against that. */
if(window.visualViewport) window.visualViewport.addEventListener('resize', ()=>{
  if(nodeEditorTarget) positionNodeEditor();
});
/* The surface writes through to this textarea, which fires no input event
   of its own, so both the preview and the commit are driven from the
   surface — the same wiring the drawer's Label and a callout's card use. */
(()=>{
  const rec = richFields.get('nodeEditorText');
  if(!rec) return;
  rec.surface.addEventListener('input', ()=>{
    /* A number is counted as it is typed (the owner's list of 30.11):
       its sums change with each digit, not once the typing pauses. What
       is not yet a number — a lone minus — waits as any typing does. */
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
  /* A note has no live preview of its own — the connector redraws it — so
     the plate follows what is typed by being redrawn, on the same frame
     budget the entries use. */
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
      /* The preview writes into EDGE_STYLES, which is a saved region, so
         the chart as it was has to be on the undo stack before the first
         letter lands in it — otherwise the snapshot the commit takes is of
         the typed text, and undo has nothing to go back to. */
      if(!nodeEditorUndoPushed){ pushUndo(); nodeEditorUndoPushed = true; }
      setEdgeStyleOverride(t.from, t.to,
        Object.assign({}, kept, {note: nodeEditorText.value || ' '}));
      redrawEdges();
      applyVisibility();
      positionNodeEditor();
    });
  });
})();
/* Anywhere else settles it — the toolbar and its pickers excepted, since
   pressing a button on the field's own toolbar is working IN the field.
 *
 * The pickers are not inside the field: they are placed against the
 * viewport and live at the end of the page. They were excused here by
 * class names nothing on the page carries, so the press that chose a
 * sticker or a citation closed the field first — and the insert then
 * landed in a field that was no longer open. The names are the ones the
 * pickers actually wear. */
const NODE_EDITOR_SATELLITES = '#nodeEditor, .sticker-picker, #stickerPicker, #refPicker, #mediaPicker, .mini-toolbar, .tb-drop';
/* …and a press on the thing being written in is writing in it. The field
   is laid over the entry's words but not over every pixel of the entry —
   it is aligned to the ink — so a press on the words a hair off the field
   reached the entry: the field was committed and closed, and the entry's
   own click opened its panel (the owner's report, 22.10). The press goes
   back to the field instead, and the click it ends in goes nowhere.
   Its grips are not its words: a corner, the turn handle or a connector
   strip is work on the entry's shape, and goes on as it always did. */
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

