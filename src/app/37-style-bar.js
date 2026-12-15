/* ---------------------------------------------------------------------
   The style bar: how a thing is outlined, offered where the thing is.
 *
 * The border style and the corners lived in the entry's settings panel,
 * three clicks away from the box they changed and at the far side of the
 * screen from it — so changing a look meant opening a form, finding the
 * row, and looking back at the chart to see what had happened. They are a
 * look, and a look is picked best while looking at it: the bar appears
 * over an entry, a callout or a connector's note as the pointer reaches
 * it, and goes when the pointer leaves both.
 *
 * Two kinds of thing wear it:
 *
 *   an entry    the six border styles and the two corners. A portrait's
 *               circle has no corners of its own; on a portrait the
 *               corners are its card's (see bioCardSquare).
 *   a note      framed or bare, its corners, which side of the line it
 *               rides and what it is written on — a remark on a line
 *               chooses how it is written down, and the line's own
 *               corners are the line's.
 *   a connector its pattern, its elbows and its arrowheads, offered where
 *               the pointer reached the line. They were rows of the
 *               connector's panel; what is left there is the route and
 *               the paint.
 *
 * And an entry has one more button, at the end: a quarter turn clockwise.
 * It used to be a round arrow standing off the entry's corner, a handle
 * among four grips, a link badge and a row of language chips — one more
 * thing to miss on a small box, and on a phone one more thing in the way
 * of the finger. A turn is a look too, and a button is a press with no
 * aim in it.
 *
 * Loose furniture — a caption, a picture — wears a bar of ONE button:
 * where it stands in the stack. It turns by the handle at its corner
 * instead, freely, so it is offered no quarter turn; and its file, its
 * URL and its type are a form's work and stay in its own menu. The stack
 * was two buttons in that form, "Behind" and "In front", which is one
 * yes-or-no asked twice — and asked in a panel, about a thing on the
 * drawing, which is the fault the whole bar exists to fix.
 *
 * Every click is one step of undo, and the bar stays where it is through
 * the redraw, on the thing it was opened for, so several looks can be
 * tried in a row.
   ------------------------------------------------------------------ */
/* The bar's symbols, drawn (the owner's list of 14.12): the looks of a
   line and a border, its ends, the hatchings and the rest were letters of
   the bar's face — ──, ╌╌, ═, ∿, ◄, ⊢, ▨ — each as heavy as the face made
   it, and none as heavy as the icons drawn beside them. Drawn, they are
   stroked at the one weight every control's symbol has (--glyph-stroke). */
const barGlyph = (body, fill)=> '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" fill="none" ' +
  'stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">' + body +
  (fill ? '<path d="' + fill + '" fill="currentColor" stroke="none"/>' : '') + '</svg>';
const BAR_LOOK = {
  solid: barGlyph('<path d="M1.5 8H14.5"/>'),
  dashed: barGlyph('<path d="M1.5 8H5M6.8 8H9.2M11 8H14.5"/>'),
  dotted: barGlyph('<path d="M2 8h0M5.25 8h0M8.5 8h0M11.75 8h0M15 8h0"/>'),
  dashdot: barGlyph('<path d="M1.5 8H6.2M8.6 8h0M11 8H14.5"/>'),
  double: barGlyph('<path d="M1.5 6.4H14.5M1.5 9.6H14.5"/>'),
  wavy: barGlyph('<path d="M1.2 8q1.7-3.4 3.4 0t3.4 0 3.4 0 3.4 0"/>')
};
const STYLE_BAR_BORDERS = [
  ['solid', BAR_LOOK.solid, 'Solid border'], ['dashed', BAR_LOOK.dashed, 'Dashed border'],
  ['dotted', BAR_LOOK.dotted, 'Dotted border'], ['dashdot', BAR_LOOK.dashdot, 'Dash-dotted border'],
  ['double', BAR_LOOK.double, 'Double border'], ['wavy', BAR_LOOK.wavy, 'Wavy border — the old pocket-reality edge']
];
/* How heavy an entry's border is (the owner's list of 4.12), drawn as
   lines of each weight, the stock one among them. */
/* As how many times the stock weight, not as pictures of lines (the
   owner's list of 5.12: "x1 по умолчанию, меньше x0.5, больше x1.5"). */
/* ×2.5 between ×2 and ×3 (the owner's list of 8.12). */
const WEIGHT_TIMES = [0.5, 1, 1.5, 2, 2.5, 3];
const weightLabel = k=> '×' + k;
/* Numbers and signs on a menu are drawn too (the owner's list of 15.12,
   evening): "×1.5" set in the bar's face was a letter of that face, heavier
   or lighter than the drawn icons in the next menu. Each character is
   strokes on a cell ten high, stroked like every other symbol on a control
   (--glyph-stroke), and laid side by side. A character it has no strokes
   for leaves the text as it was — words are words. */
const STROKE_CHARS = {
  '0': [5.5, 'M2.75 .5C4.2 .5 5 2.2 5 5S4.2 9.5 2.75 9.5.5 7.8.5 5 1.3.5 2.75.5Z'],
  '1': [4, 'M.8 2.3L2.6.5V9.5'],
  '2': [5.5, 'M.7 2.6C.9 1.2 1.8.5 2.9.5 4.2.5 5 1.4 5 2.6 5 4.6.6 7 .6 9.5H5.2'],
  '3': [5.5, 'M.8 1.2C1.3.7 2 .5 2.8.5 4.1.5 4.9 1.3 4.9 2.5 4.9 3.8 3.9 4.6 2.4 4.6 4.1 4.6 5.1 5.5 5.1 7 5.1 8.6 4.1 9.5 2.7 9.5 1.8 9.5 1 9.2.5 8.6'],
  '4': [5.8, 'M3.9 9.5V.5L.4 6.6H5.4'],
  '5': [5.5, 'M4.8 .5H1.2L.8 4.6C1.3 4.2 2 4 2.8 4 4.2 4 5.1 5.1 5.1 6.7 5.1 8.4 4.1 9.5 2.6 9.5 1.7 9.5 1 9.1.5 8.5'],
  '6': [5.5, 'M.5 6.8A2.25 2.7 0 1 0 5 6.8 2.25 2.7 0 1 0 .5 6.8V3.4C.5 1.6 1.4.5 2.8.5 3.7.5 4.4.9 4.8 1.6'],
  '7': [5.5, 'M.6 .5H5.1L2.2 9.5'],
  '8': [5.5, 'M2.75 4.6C1.5 4.6.8 3.8.8 2.55S1.5.5 2.75.5 4.7 1.3 4.7 2.55 4 4.6 2.75 4.6C1.3 4.6.5 5.6.5 7.05S1.3 9.5 2.75 9.5 5 8.5 5 7.05 4.2 4.6 2.75 4.6Z'],
  '9': [5.5, 'M5 3.2A2.25 2.7 0 1 1 .5 3.2 2.25 2.7 0 1 1 5 3.2V6.6C5 8.4 4.1 9.5 2.7 9.5 1.8 9.5 1.1 9.1.7 8.4'],
  '.': [2, 'M1 9.2V9.5'],
  '°': [3.4, 'M1.7 .5A1.2 1.2 0 1 1 1.7 2.9 1.2 1.2 0 1 1 1.7.5Z'],
  '×': [5.6, 'M1 3.2L4.6 6.8M4.6 3.2L1 6.8'],
  '+': [6, 'M3 2.4V7.6M.4 5H5.6'],
  '−': [6, 'M.4 5H5.6'],
  '÷': [6, 'M.4 5H5.6M3 2.3V2.7M3 7.3V7.7'],
  '^': [5.4, 'M.6 4.6L2.7 1.2 4.8 4.6'],
  '%': [6.6, 'M5.6 .8L1 9.2M1.8.6A1.2 1.4 0 1 1 1.8 3.4 1.2 1.4 0 1 1 1.8.6ZM4.8 6.6A1.2 1.4 0 1 1 4.8 9.4 1.2 1.4 0 1 1 4.8 6.6Z']
};
// The strokes of a text, laid from x; null when a character has none.
function strokeRun(text, x){
  let at = x || 0, d = '';
  for(const ch of String(text)){
    const c = STROKE_CHARS[ch];
    if(!c) return null;
    d += '<path transform="translate(' + round2(at) + ' 0)" d="' + c[1] + '"/>';
    at += c[0] + 1;
  }
  return {d, w: at - (x || 0) - 1};
}
/* A label drawn as its strokes, `h` pixels to the cell, or the text itself
   where it cannot be. */
function strokeLabel(text, h){
  const run = strokeRun(text);
  if(!run) return text;
  const px = h || 11, w = run.w + 2;
  return '<svg class="stroke-label" viewBox="-1 -1 ' + round2(w) + ' 12" width="' + round2(w * px / 12) + '" height="' +
    px + '" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">' +
    run.d + '</svg>';
}
const STYLE_BAR_BORDER_W = WEIGHT_TIMES
  .map(k=> [String(+(k * NODE_BORDER_W).toFixed(2)), strokeLabel(weightLabel(k)), 'The border ' + weightLabel(k) + ' as heavy']);
/* …and a connector's, kept as the times themselves (style.weight). */
const STYLE_BAR_EDGE_W = WEIGHT_TIMES.map(k=> [String(k), strokeLabel(weightLabel(k)), 'The line ' + weightLabel(k) + ' as heavy']);
/* One button, not two: lit, the corners are rounded; dark, they are
   square. Two buttons for one yes-or-no was one more thing on the bar. */
/* Drawn, and drawn both ways (the owner's list of 8.12): a corner turned
   to the left, sharp while the button is out and rounded while it is in
   — the button shows what the entry has, not what a press would give.
   The two pictures are one glyph, and the button's light picks which is
   seen (.corner-sharp / .corner-round in the stylesheet). */
const STYLE_BAR_CORNER_GLYPH = '<svg class="corner-glyph" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" ' +
  'fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">' +
  '<path class="corner-sharp" d="M12.5 3.5H3.5V12.5"/><path class="corner-round" d="M12.5 3.5H8.5A5 5 0 0 0 3.5 8.5V12.5"/></svg>';
const STYLE_BAR_CORNERS = [['round', STYLE_BAR_CORNER_GLYPH, 'Rounded corners — press again for square ones']];
/* One button for the frame, as for the corners: lit, the note has one. */
const STYLE_BAR_FRAMES = [['frame', barGlyph('<rect x="2" y="4.5" width="12" height="7"/>'), 'A frame round the note — press again to take it off']];
/* The owner's sketch of 8.12: an arc with a head at either end over
   "90°", drawn and centred on its button. */
/* The "90°" is strokes too (the owner's list of 15.12, evening), at the
   cell the weight menus draw theirs. */
const STYLE_BAR_TURN = [['quarter', '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" fill="none" ' +
  'stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">' +
  '<path d="M3.4 5.6Q8 1.4 12.6 5.6"/><path d="M3.5 3.3L3.4 5.6L5.6 5.8"/><path d="M12.5 3.3L12.6 5.6L10.4 5.8"/>' +
  '<g transform="translate(' + round2(8 - strokeRun('90°').w * 0.4) + ' 8.2) scale(0.8 0.7)">' + strokeRun('90°').d + '</g></svg>',
  'Turn a quarter clockwise']];
/* One button for the stack, the same bargain the corners make: lit, the
   thing is behind the chart; dark, it is over it. Furniture has never had
   a third place to be — "normal", in the middle of the entry layer,
   looked identical to "in front" in every arrangement that mattered. */
const STYLE_BAR_STACK = [['behind', barGlyph('<rect x="2.5" y="2.5" width="7.5" height="7.5"/><path d="M10 6h3.5v7.5H6V10"/>'), 'Behind the entries and the arrows — press again to put it in front']];
/* An entry's SCENERY — a hub's echo, a local multiverse's stack — which
   is drawn in a look of its own rather than in the box's (see
   decorStyleOf), and so needs somewhere to choose it. The same six, since
   the scenery is outlines like any other. */
const STYLE_BAR_DECOR = [
  ['solid', BAR_LOOK.solid, 'Solid scenery'], ['dashed', BAR_LOOK.dashed, 'Dashed scenery'],
  ['dotted', BAR_LOOK.dotted, 'Dotted scenery'], ['dashdot', BAR_LOOK.dashdot, 'Dash-dotted scenery'],
  ['double', BAR_LOOK.double, 'Double scenery'], ['wavy', BAR_LOOK.wavy, 'Wavy scenery']
];
/* A callout's leader, in the connector's own vocabulary — see
   drawLeaderLine. The bar opens on the LINE for these, as it opens on a
   note for a note's: the line is what they change, and asked for on the
   card at the far end of it they read as a change to the card. */
const STYLE_BAR_LEADER = [
  ['solid', BAR_LOOK.solid, 'Solid leader line'], ['dashed', BAR_LOOK.dashed, 'Dashed leader line'],
  ['dotted', BAR_LOOK.dotted, 'Dotted leader line'], ['dashdot', BAR_LOOK.dashdot, 'Dash-dotted leader line'],
  ['double', BAR_LOOK.double, 'Double leader line'], ['sinusoid', BAR_LOOK.wavy, 'Wavy leader line']
];
/* And what the leader leads to: a card, or — as on an engineering
   drawing — a shelf the words stand on, the leader meeting its near end. */
const STYLE_BAR_LEADER_FORM = [
  ['shelf', barGlyph('<path d="M1.5 12H11.5L14.5 4"/><path d="M3 9H10"/>'), 'Drafting leader: the words on a shelf, the leader to its end — press again for a card round them']
];
/* A connector's own line, and its two ends. */
const STYLE_BAR_EDGE_LINE = [
  ['solid', BAR_LOOK.solid, 'Solid line'], ['dashed', BAR_LOOK.dashed, 'Dashed line'],
  ['dotted', BAR_LOOK.dotted, 'Dotted line'], ['dashdot', BAR_LOOK.dashdot, 'Dash-dotted line'],
  ['double', BAR_LOOK.double, 'Double line'], ['sinusoid', BAR_LOOK.wavy, 'Wavy line']
];
/* An end carries an arrow, an open arrow, a T or nothing: answers to one
   question, so each end is one menu of them, the start's on the left and
   the end's on the right. The open arrow is drawn, as the line draws it
   (see drawArrowHead): a font's ">" is a letter, thinner and shorter than
   the ◄ beside it. */
const styleBarOpenGlyph = (d)=> '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" fill="none" ' +
  'stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg>';
/* Nothing at an end is the line running on bare (the owner's list of
   15.12, evening): the word "No" was the one letter in the menu. */
const STYLE_BAR_END_IN = [['none', barGlyph('<path d="M1.5 8H14.5"/>'), 'Nothing at the start'],
                          ['in', barGlyph('<path d="M6 8H14.5"/>', 'M1.8 8L7 4.8V11.2Z'), 'Arrowhead at the start'],
                          ['oin', styleBarOpenGlyph('M11.5 3L3.5 8L11.5 13'), 'Open arrowhead at the start'],
                          ['tin', barGlyph('<path d="M3 3.5V12.5M3 8H14.5"/>'), 'T at the start, stopped short of the entry']];
const STYLE_BAR_END_OUT = [['none', barGlyph('<path d="M1.5 8H14.5"/>'), 'Nothing at the end'],
                           ['out', barGlyph('<path d="M1.5 8H10"/>', 'M14.2 8L9 4.8V11.2Z'), 'Arrowhead at the end'],
                           ['oout', styleBarOpenGlyph('M4.5 3L12.5 8L4.5 13'), 'Open arrowhead at the end'],
                           ['tout', barGlyph('<path d="M13 3.5V12.5M1.5 8H13"/>'), 'T at the end, stopped short of the entry — broad strokes']];
// What the same say on a merged lineage, whose end is at the bar.
const STYLE_BAR_END_BAR = {none: 'Nothing where it joins the bar',
                           out: 'Arrowhead where it joins the bar',
                           oout: 'Open arrowhead where it joins the bar',
                           tout: 'T where it joins the bar'};
/* The rows that are one choice out of several looks — a border, a
   hatching, a line, an end — are menus: one button showing what is
   chosen, the rest unfolding under it when pressed (the owner's ask: the
   bar was a row of every look at once, wider than most entries it stood
   over). A toggle stays a button, since it has nothing to unfold. */
const STYLE_BAR_MENUS = {
  align: 'Text alignment', border: 'Border', borderW: 'Border weight', edgeW: 'Line weight', hatch: 'Hatching', decor: 'Scenery', edgeLine: 'Line',
  leader: 'Leader line', endIn: 'The start', endOut: 'The end'
};
/* How an entry's lines stand (the owner's list of 11.11): drawn, as the
   lines of a paragraph are drawn on every alignment button — the long and
   short strokes flush to the side the words go to. */
const styleBarAlignGlyph = (xs)=> '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" ' +
  'stroke="currentColor" stroke-width="1.4" stroke-linecap="round">' +
  xs.map(([a, b], i)=> `<path d="M${a} ${3.5 + i*3}H${b}"/>`).join('') + '</svg>';
const STYLE_BAR_ALIGN = [
  ['left', styleBarAlignGlyph([[2.5, 13.5], [2.5, 9.5], [2.5, 12], [2.5, 8]]), 'Words to the left'],
  ['center', styleBarAlignGlyph([[2.5, 13.5], [4.5, 11.5], [3.5, 12.5], [5, 11]]), 'Words centred'],
  ['right', styleBarAlignGlyph([[2.5, 13.5], [6.5, 13.5], [4, 13.5], [8, 13.5]]), 'Words to the right']];
/* Which side of its line a note rides. */
/* An array's ground may be hatched as well as coloured — see
   arrayHatchPaint. The glyphs are the hatched squares the font already
   has, one per direction. */
const STYLE_BAR_HATCH = [['none', barGlyph('<rect x="2.5" y="2.5" width="11" height="11"/>'), 'No hatching'],
                         ['diag-r', barGlyph('<rect x="2.5" y="2.5" width="11" height="11"/><path d="M2.5 8.2L8.2 2.5M2.5 13.5L13.5 2.5M7.8 13.5L13.5 7.8"/>'), 'Diagonal hatching, leaning right'],
                         ['diag-l', barGlyph('<rect x="2.5" y="2.5" width="11" height="11"/><path d="M7.8 2.5L13.5 8.2M2.5 2.5L13.5 13.5M2.5 7.8L8.2 13.5"/>'), 'Diagonal hatching, leaning left'],
                         ['vert', barGlyph('<rect x="2.5" y="2.5" width="11" height="11"/><path d="M6.2 2.5V13.5M9.8 2.5V13.5"/>'), 'Vertical hatching'],
                         ['horiz', barGlyph('<rect x="2.5" y="2.5" width="11" height="11"/><path d="M2.5 6.2H13.5M2.5 9.8H13.5"/>'), 'Horizontal hatching']];
const STYLE_BAR_NOTE_SIDE = [
  ['above', barGlyph('<path d="M1.5 12H14.5M8 9.5V2.5M5 5.5L8 2.5L11 5.5"/>'), 'Above the line'],
  ['on', barGlyph('<path d="M1.5 8H14.5"/><rect x="4" y="5" width="8" height="6" style="fill:var(--panel)"/>'), 'On the line, covering it'],
  ['below', barGlyph('<path d="M1.5 4H14.5M8 6.5V13.5M5 10.5L8 13.5L11 10.5"/>'), 'Below the line']
];
/* Level on a plate, or written along the line and bending with it. */
/* Its face is the owner's sketch: a line arching over and ending in an
   arrow — drawn, since no character in the bar's font is that shape, and
   drawn as the font draws its own arrows beside it: a hairline with
   round ends and an open head, not a heavy stroke with a filled one (the
   owner's list of 23.10). */
const STYLE_BAR_NOTE_ALONG = [['along',
  '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" ' +
  'stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2.2 11.6C4.8 6.6 9.6 5.6 13.4 8.8"/>' +
  '<path d="M10.2 8.6L13.4 8.8L12.6 5.7"/></svg>', 'Written along the line, bending with it']];
/* How a moving picture moves (see wearPicture): one menu of the three,
   drawn, since a font's ▶ and ⏸ come out as coloured emoji on a phone. */
const STYLE_BAR_ANIM = [
  ['play', '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="currentColor">' +
   '<path d="M4.5 2.8v10.4L13 8z"/></svg>', 'Moving'],
  ['still', '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="currentColor">' +
   '<rect x="3.6" y="3" width="3" height="10"/><rect x="9.4" y="3" width="3" height="10"/></svg>', 'Still: its first frame'],
  ['hover', '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="currentColor">' +
   '<path d="M3 1.6v11.2l2.9-2.7 1.9 4.3 1.9-.8-1.9-4.2h4z"/></svg>', 'Moving only while the pointer is on it']];
/* How long the bar waits, once the pointer has left, before it goes —
   long enough to cross the gap between the thing and the bar. */
const STYLE_BAR_LINGER = 260;

const styleBar = (()=>{
  const bar = document.createElement('div');
  bar.className = 'style-bar';
  bar.id = 'styleBar';
  bar.hidden = true;
  const group = (name, list)=>{
    const row = document.createElement('div');
    row.className = 'style-bar-group';
    row.dataset.group = name;
    /* A menu keeps its choices in a list of their own, under a face that
       has no value: everything that lights, greys or presses a choice
       asks for buttons with one, and finds the same buttons it always did. */
    let into = row;
    if(STYLE_BAR_MENUS[name]){
      row.classList.add('style-bar-drop');
      const face = document.createElement('button');
      face.type = 'button';
      face.className = 'style-bar-drop-face';
      face.title = STYLE_BAR_MENUS[name];
      row.appendChild(face);
      into = document.createElement('div');
      into.className = 'style-bar-drop-list';
      row.appendChild(into);
    }
    list.forEach(([value, glyph, title])=>{
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.value = value;
      if(glyph.startsWith('<svg')) b.innerHTML = glyph;
      else b.textContent = glyph;
      b.title = title;
      into.appendChild(b);
    });
    bar.appendChild(row);
    return row;
  };
  /* Laid out by what each control is about (the owner's list of 8.12:
     "компоновать все элементы во всех меню семантически"). An outline —
     its style, its weight, its corners — is one family, and so is a
     line's look; a family stands together with no rule between its
     members (`joins`), and a rule stands only where the subject changes. */
  group('frame', STYLE_BAR_FRAMES);
  group('border', STYLE_BAR_BORDERS);
  group('borderW', STYLE_BAR_BORDER_W).classList.add('joins');
  group('edgeLine', STYLE_BAR_EDGE_LINE);
  group('edgeW', STYLE_BAR_EDGE_W).classList.add('joins');
  group('corners', STYLE_BAR_CORNERS).classList.add('joins');
  group('hatch', STYLE_BAR_HATCH);
  group('decor', STYLE_BAR_DECOR);
  group('endIn', STYLE_BAR_END_IN);
  group('endOut', STYLE_BAR_END_OUT).classList.add('joins');
  /* The words' side stands just before the turn (the owner's list of
     11.11, afternoon). */
  group('align', STYLE_BAR_ALIGN);
  group('turn', STYLE_BAR_TURN);
  group('stack', STYLE_BAR_STACK);
  /* A switch's own settings, on its bar (the owner's list of 4.12): they
     were a right click's, where nothing on the switch said they were.
     And on the bar itself, not behind a button of it (the owner's list of
     5.12: "избавься от подменю с диапазонами и шагами и вынеси этот
     функционал в основное всплывающее меню"): the range, the step and
     the colours are filled in here whenever the bar comes up on one
     (buildSwitchMenu). */
  group('lever', []).appendChild(Object.assign(document.createElement('div'), {className: 'lever-inline'}));
  group('leader', STYLE_BAR_LEADER);
  group('leaderForm', STYLE_BAR_LEADER_FORM);
  group('noteSide', STYLE_BAR_NOTE_SIDE);
  group('noteAlong', STYLE_BAR_NOTE_ALONG);
  /* A colour on the bar is a square, as every colour on the page is (see
     squareForHexInput); pressed, it opens the code to type. Blank is the
     paper. Typing is one step of undo however long it runs. */
  const hexGroup = (name, title, apply, ink, ground)=>{
    const row = group(name, []);
    row.classList.add('style-bar-hex');
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'hex-input';
    input.placeholder = ink ? 'default' : 'white';
    input.maxLength = 9;
    input.spellcheck = false;
    input.title = title;
    row.appendChild(input);
    /* Blank is the paper, so the square shows the paper — as a colour
       handed down, with the dashed edge — rather than the empty square of
       "no colour", which is not what a blank ground means here. */
    /* …except where blank is the default INK, which is what the square
       then shows. */
    /* …or, where the bar can find it, the ground actually drawn under
       the words (`ground`): the owner's list of 29.10 found a comment's
       square showing a white it was not drawn on. */
    const paper = ()=> getComputedStyle(document.body).getPropertyValue('--panel').trim() || '#ffffff';
    squareForHexInput(input, {title, fallback: ink ? ()=> ARRAY_INK
                                             : ()=> (ground && styleBarTarget && ground(styleBarTarget)) || paper()});
    /* And a way back to it. Clearing the code did the same, but only once
       the square had been opened and its field emptied by hand — nothing
       on the bar said that was how. */
    if(!ink){
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'hex-reset';
      back.textContent = '\u27f2';
      back.title = 'Back to the default ground';
      row.appendChild(back);
      back.addEventListener('click', ev=>{
        ev.stopPropagation();
        if(!styleBarTarget || readOnlyView || !input.value) return;
        pushUndo();
        input.value = '';
        apply(styleBarTarget, '');
        refreshSaveUI();
        syncStyleBar();
      });
    }
    input.addEventListener('mousedown', ev=> ev.stopPropagation());
    input.addEventListener('keydown', ev=> ev.stopPropagation());
    input.addEventListener('input', ()=>{
      if(!styleBarTarget || readOnlyView) return;
      const v = hexFieldValue(input.value);
      if(v && !readHex(input)) return;
      input.classList.remove('bad');
      /* One step per thing typed into, not per spell of focus: the bar
         can move to another note while the field keeps the caret, and the
         second note's colour used to land in the first one's step. */
      const who = [styleBarTarget.kind, styleBarTarget.id, styleBarTarget.from, styleBarTarget.to].join('\u0001');
      if(input.dataset.pushed !== who){ pushUndo(); input.dataset.pushed = who; }
      apply(styleBarTarget, v);
      refreshSaveUI();
    });
    input.addEventListener('blur', ()=>{ delete input.dataset.pushed; });
    return row;
  };
  /* The plate's ground. Its INK is the connector's and is not the
     reader's to set; what it is written on is. */
  hexGroup('noteBg', 'What the note is written on — blank is the paper', (t, v)=>{
    if(t.kind !== 'note') return;
    const o = EDGE_STYLES.find(s=> s.from === t.from && s.to === t.to);
    if(!o) return;
    if(v) o.noteBg = v; else delete o.noteBg;
    redrawEdges();
  }, false, t=> drawnGroundOf(t.kind === 'note' && document.querySelector(
    `.edge-note[data-from="${CSS.escape(t.from)}"][data-to="${CSS.escape(t.to)}"] .edge-note-plate`)));
  /* And a callout's card, which is an entry's box and fills as one does —
     from opts.bg. A shelf has no card to fill, and is not offered it. */
  hexGroup('cardBg', 'What the callout is written on — blank is the paper', (t, v)=>{
    if(t.kind !== 'node') return;
    const found = workingEntry(t.id);
    if(!found) return;
    const opts = entryOpts(found.entry);
    if(v) opts.bg = [v]; else delete opts.bg;
    putEntry(found.index, found.entry, opts);
    rebuildChart();
  }, false, t=> t.kind === 'node' ? entryGroundShown(t.id) : null);
  /* An array's frame. An entry is coloured in its settings, which an
     array has none of, so its colour is set here, beside its ground. */
  hexGroup('arrayInk', 'The colour of the array’s frame and hatching — blank is black', (t, v)=>{
    if(t.kind !== 'node') return;
    const found = workingEntry(t.id);
    if(!found) return;
    const opts = entryOpts(found.entry);
    if(v) opts.colors = [v]; else delete opts.colors;
    putEntry(found.index, found.entry, opts);
    rebuildChart();
  }, true);
  /* A link node's whole make-up, on its bar as an array's is (the owner's
     list of 28.10): it has no words, no notes and no drawer of its own —
     a colour, and where it goes. The place is a copied link to an entry or
     the entry's id, written down when the field is left or Enter pressed. */
  hexGroup('linkInk', 'The colour of the link — blank is the default ink', (t, v)=>{
    if(t.kind !== 'node') return;
    const found = workingEntry(t.id);
    if(!found) return;
    const opts = entryOpts(found.entry);
    if(v) opts.colors = [v]; else delete opts.colors;
    putEntry(found.index, found.entry, opts);
    rebuildChart();
  }, true);
  const goesRow = group('linkGoes', []);
  goesRow.classList.add('style-bar-goes');
  const goes = document.createElement('input');
  goes.type = 'text';
  goes.className = 'link-goes-input';
  goes.placeholder = 'Goes to: a copied link or an id';
  goes.title = 'Where the link goes: a link copied from an entry, or the entry’s id';
  goes.spellcheck = false;
  goesRow.appendChild(goes);
  goes.addEventListener('mousedown', ev=> ev.stopPropagation());
  goes.addEventListener('keydown', ev=>{
    ev.stopPropagation();
    if(ev.key === 'Enter'){ ev.preventDefault(); goes.blur(); }
    if(ev.key === 'Escape'){ ev.preventDefault(); goes.dataset.cancel = '1'; goes.blur(); }
  });
  /* Written to the link the caret went into, whatever the bar is on by
     the time it leaves: a press elsewhere may have moved or shut the bar
     before the field hears it has lost the caret. */
  goes.addEventListener('focus', ()=>{
    goes.dataset.for = styleBarTarget && styleBarTarget.kind === 'node' ? styleBarTarget.id : '';
  });
  goes.addEventListener('blur', ()=>{
    const id = goes.dataset.for, cancel = goes.dataset.cancel;
    delete goes.dataset.cancel; delete goes.dataset.for;
    if(cancel || !id || readOnlyView) return;
    const found = workingEntry(id);
    if(!found || !isLinkNode(nodes.get(id))) return;
    const v = goes.value.trim();
    const opts = entryOpts(found.entry);
    if((opts.link || '') === v) return;
    applyEdit(()=>{
      const o = entryOpts(found.entry);
      if(v) o.link = v; else delete o.link;
      putEntry(found.index, found.entry, o);
    });
  });
  /* …and what it shows in its circle: the arrow, or a letter or a number
     of the author's (the owner's list of 5.12). Blank is the arrow. */
  const markRow = group('linkMark', []);
  markRow.classList.add('style-bar-goes');
  const mark = document.createElement('input');
  mark.type = 'text';
  mark.className = 'link-mark-input';
  mark.placeholder = '↗';
  mark.maxLength = 8;
  mark.title = 'What the circle shows: a letter or a number — blank is the arrow';
  mark.spellcheck = false;
  markRow.appendChild(mark);
  mark.addEventListener('mousedown', ev=> ev.stopPropagation());
  mark.addEventListener('keydown', ev=>{
    ev.stopPropagation();
    if(ev.key === 'Enter'){ ev.preventDefault(); mark.blur(); }
    if(ev.key === 'Escape'){ ev.preventDefault(); mark.dataset.cancel = '1'; mark.blur(); }
  });
  mark.addEventListener('focus', ()=>{
    mark.dataset.for = styleBarTarget && styleBarTarget.kind === 'node' ? styleBarTarget.id : '';
  });
  mark.addEventListener('blur', ()=>{
    const id = mark.dataset.for, cancel = mark.dataset.cancel;
    delete mark.dataset.cancel; delete mark.dataset.for;
    if(cancel || !id || readOnlyView) return;
    const found = workingEntry(id);
    if(!found || !isLinkNode(nodes.get(id))) return;
    const v = linkMarkOf({linkMark: mark.value}) || '';
    if((entryOpts(found.entry).linkMark || '') === v) return;
    applyEdit(()=>{
      const o = entryOpts(found.entry);
      if(v) o.linkMark = v; else delete o.linkMark;
      putEntry(found.index, found.entry, o);
    });
  });
  /* A link to an array, as an entry has one in its drawer: an array has no
     drawer, and its bar is where everything else about it is. */
  const linkRow = document.createElement('div');
  linkRow.className = 'style-bar-group';
  linkRow.dataset.group = 'link';
  const linkBtn = document.createElement('button');
  linkBtn.type = 'button';
  linkBtn.className = 'style-bar-link';
  linkBtn.title = 'Copy a link to this array';
  linkBtn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">'
    + '<path d="M10 13.5a4.5 4.5 0 0 0 6.4.4l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2"/><path d="M14 10.5a4.5 4.5 0 0 0-6.4-.4l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"/></svg>';
  linkRow.appendChild(linkBtn);
  bar.appendChild(linkRow);
  bar.addEventListener('mousedown', ev=> ev.stopPropagation());
  bar.addEventListener('dblclick', ev=>{
    ev.stopPropagation();
    // On the bar's ground, not on a button or an open menu.
    if(ev.target.closest('button, input, select, .style-bar-drop-list')) return;
    if(styleBarPinned) pinStyleBar(false);
    else if(styleBarOnFocus()) pinStyleBar(true);
  });
  bar.addEventListener('mouseenter', ()=> clearTimeout(styleBarTimer));
  bar.addEventListener('mouseleave', ()=> letStyleBarGo());
  // …and once a field typed into is left, with the pointer already gone.
  bar.addEventListener('focusout', ()=>{ if(!bar.matches(':hover')) letStyleBarGo(); });
  bar.addEventListener('click', ev=>{
    ev.stopPropagation();
    const b = ev.target.closest('button');
    if(!b || b.disabled || !styleBarTarget) return;
    const row = b.closest('.style-bar-group');
    if(b.classList.contains('style-bar-drop-face')){
      const open = !row.classList.contains('open');
      shutStyleBarMenus();
      row.classList.toggle('open', open);
      /* An open menu stands over everything the page floats, the
         connector's own panel included: its choices unfold downward, and
         that is where the panel usually is (the owner's list of 24.10). */
      bar.classList.toggle('dropping', open);
      if(open) unfoldStyleBarList(row);
      return;
    }
    shutStyleBarMenus();
    if(row.dataset.group === 'link'){
      if(styleBarTarget.kind === 'node') copyEntryLink(styleBarTarget.id, b, 'Copy a link to this array');
      return;
    }
    /* The button pressed stays under the hand. A choice can take rows
       off the bar or put them back — a callout's card taken down to a
       shelf has no border to choose — and the button slid out from under
       the pointer, which then left the bar and let it go. */
    /* A choice out of a menu is held by the menu's face, which is where
       the hand goes back to: the choice itself was in the list, put away
       by now, and the bar was moved by the distance from where it had
       been in the open list to where it stood in the shut one — down by
       the list's length on every pick (the owner's list of 30.10: the
       screen jumped on turning anything wavy, and back again). */
    const drop = row.classList.contains('style-bar-drop');
    const was = (drop ? row.querySelector('.style-bar-drop-face') : b).getBoundingClientRect();
    const group = row.dataset.group, value = b.dataset.value;
    /* And the bar stays where it was while the hand is on it. Placed
       afresh over the entry, it stood a ripple's depth higher over a
       wavy one, and higher again by its tabs, which a ripple lifts — so
       it hopped up under the hand on every turn to wavy and down on every
       turn back. */
    const kept = {left: bar.style.left, top: bar.style.top};
    applyStyleBar(group, value);
    if(!bar.hidden){ bar.style.left = kept.left; bar.style.top = kept.top; }
    const now = !bar.hidden && bar.querySelector(drop
      ? `.style-bar-group[data-group="${group}"] .style-bar-drop-face`
      : `.style-bar-group[data-group="${group}"] button[data-value="${CSS.escape(value)}"]`);
    const at = now && now.getBoundingClientRect();
    if(at && at.width && (Math.abs(at.left - was.left) > 0.5 || Math.abs(at.top - was.top) > 0.5)){
      bar.style.left = (parseFloat(bar.style.left) + was.left - at.left).toFixed(2) + 'px';
      bar.style.top = (parseFloat(bar.style.top) + was.top - at.top).toFixed(2) + 'px';
    }
  });
  const host = document.querySelector('.app > .main');
  if(host) host.appendChild(bar);
  return bar;
})();
/* A link node is told where to go on its bar: the bar is opened on it
   and the field given the caret. */
function askWhereLinkGoes(id){
  if(readOnlyView || !isLinkNode(nodes.get(id))) return false;
  openStyleBar({kind:'node', id});
  const input = styleBar.querySelector('.link-goes-input');
  if(input && !styleBar.hidden) input.focus();
  return true;
}
/* What the bar is open on: {kind:'node', id}, {kind:'note', from, to},
   {kind:'leader', id} — a callout's leader line, by the callout's id — or
   {kind:'edge', from, to, x, y}, a connector, with where on the screen the
   pointer met it, since a line has no corner to stand the bar over. */
// `var`: the bar's colour squares ask what it stands on as they are
// first painted, which is while the bar is being built, above this line.
var styleBarTarget = null;
let styleBarTimer = null;

/* Whether an entry wears the bar at all. Everything on the chart does: a
   box wears the outlines and the turn, furniture the one stack button.
   Furniture has a menu of its own as well (see openFreeMenu), for the
   things a form is the right place for. */
/* …but a split, which is a point on its line and wears the line's
   colour: nothing of an entry's look is its own (the owner's list of 8.12). */
function styleBarWants(n){
  return !!n && !isSplitNode(n);
}
/* The bar follows what it stands on while that is carried, resized or
   turned (the owner's report, 22.10): it stayed where it had come up, over
   empty chart, while its entry went elsewhere. Called from the gestures,
   never while the page is starting. */
function followStyleBar(){
  if(styleBarTarget && !styleBar.hidden) positionStyleBar();
}
/* Kept open by hand (the owner's list of 8.12): with the thing it stands
   on in focus — an entry selected, a line picked — a double click on the
   bar's own ground pins it, its frame goes orange, and the hand may leave
   it, the wheel turn and the pointer wander over other things without it
   going. A second double click lets it go; so does the focus moving on. */
let styleBarPinned = false;
function styleBarOnFocus(){
  const t = styleBarTarget;
  if(!t) return false;
  if(t.kind === 'edge' || t.kind === 'note')
    return typeof edgeIsPicked === 'function' && !!edgeIsPicked(t.from, t.to);
  return !!t.id && selectedId === t.id;
}
function pinStyleBar(on){
  styleBarPinned = !!on;
  styleBar.classList.toggle('pinned', styleBarPinned);
  if(styleBarPinned) clearTimeout(styleBarTimer);
}
// Pinned, and what it stands on still the thing in focus.
function styleBarHeld(){
  if(styleBarPinned && !styleBar.hidden && styleBarOnFocus()) return true;
  if(styleBarPinned) pinStyleBar(false);
  return false;
}
function letStyleBarGo(){
  clearTimeout(styleBarTimer);
  if(styleBarHeld()) return;
  /* Not while something is being typed into it: the pointer goes off to
     rest while the hand types, and the field went with the bar. */
  styleBarTimer = setTimeout(()=>{
    const a = document.activeElement;
    if(a && (a.tagName === 'INPUT' || a.tagName === 'SELECT') && styleBar.contains(a)) return;
    if(styleBarHeld()) return;
    closeStyleBar();
  }, STYLE_BAR_LINGER);
}
function closeStyleBar(){
  clearTimeout(styleBarTimer);
  pinStyleBar(false);
  styleBarTarget = null;
  shutStyleBarMenus();
  styleBar.hidden = true;
}
function shutStyleBarMenus(){
  styleBar.querySelectorAll('.style-bar-drop.open').forEach(r=> r.classList.remove('open'));
  styleBar.classList.remove('dropping');
}
function syncStyleBar(){
  syncStyleBarRows();
  paintStyleBarMenus();
}
/* Over the thing, on its left edge, clear of its outermost border; under
   it instead where there is no room above. */
/* While the hand is on the bar, the bar stays where it is (the owner's
   list of 29.10). A choice made on it can change the size of what it
   stands on — a callout's card taken down to a shelf — and the bar, put
   again over the new box, moved out from under the pointer, which it
   then took for the hand leaving, and went. */
let styleBarPlacedFor = '';
/* Everything floating over the chart, placed again clear of the panel
   once the panel has arrived: it slides in, so where it is when a bar is
   first placed is where it is coming from, not where it stops. */
function clearFloatersOfPanel(){
  if(!styleBar.hidden){ styleBarPlacedFor = null; positionStyleBar(); }
  ['freeMenu', 'edgePopover'].forEach(id=>{
    const m = document.getElementById(id);
    if(m && m.classList.contains('open')) keepClearOfEntryPanel(m);
  });
}
{
  const d = document.getElementById('detail');
  if(d) d.addEventListener('transitionend', ev=>{
    if(ev.target === d && d.classList.contains('open')) clearFloatersOfPanel();
  });
}
/* The colour a drawn ground is filled with, as a code — or null where
   there is none to read (a gradient, nothing drawn yet). */
// The ground an entry's box is drawn on, read off the drawing.
function entryGroundShown(id){
  const g = qNode(`.node[data-id="${CSS.escape(id)}"]`);
  return drawnGroundOf(g && [...g.querySelectorAll('rect, path, ellipse, polygon')]
    .find(e=> !/handle|hit|band/.test(e.getAttribute('class') || '') && (e.style.fill || '') !== 'none' &&
              getComputedStyle(e).fill !== 'none'))
    || getComputedStyle(document.body).getPropertyValue('--panel').trim() || '#ffffff';
}
function drawnGroundOf(e){
  if(!e) return null;
  const f = getComputedStyle(e).fill || '';
  // Nothing painted is not black: a see-through fill says no ground at all.
  if(/^rgba\(.*,\s*0(\.0+)?\)$/.test(f) || f === 'transparent') return null;
  return /^#/.test(f) ? f : rgbToHex(f);
}
// Whether `line` is the connector of the note the bar is up for.
function notesOwnLine(line){
  const t = styleBarTarget;
  return !!(line && t && t.kind === 'note' && !styleBar.hidden &&
            line.dataset.from === t.from && line.dataset.to === t.to);
}
/* Reached by hovering, so it is wired to the layers rather than to each
   entry: every redraw replaces the entries, and a listener on the layer is
   still there afterwards. */
{
  const over = (ev)=>{
    if(readOnlyView) return;
    /* Not while the chart is being carried: a fast pan reaches the browser
       a frame ahead of the drawing, so the pointer is found over whatever
       the drawing still has under it, and a bar came up over an entry the
       pointer was never on (the owner's video of 9.11). */
    if(chartUnderHand()) return;
    /* Nothing else's bar while one thing has the focus (the owner's list
       of 1.12, evening). */
    const mine = t=> !focusElsewhere(t);
    const band = ev.target.closest && ev.target.closest('.node-aura-hit');
    if(band && !mine({id: band.dataset.id})) return;
    if(band){
      openStyleBar({kind:'decor', id: band.dataset.id});
      return;
    }
    const lead = ev.target.closest && ev.target.closest('.leader-line-hit');
    if(lead && !mine({id: lead.dataset.id})) return;
    if(lead){
      openStyleBar({kind:'leader', id: lead.dataset.id});
      return;
    }
    const note = ev.target.closest && ev.target.closest('.edge-note');
    if(note && !mine({from: note.dataset.from, to: note.dataset.to})) return;
    if(note){
      openStyleBar({kind:'note', from: note.dataset.from, to: note.dataset.to, x: ev.clientX, y: ev.clientY});
      return;
    }
    const line = ev.target.closest && ev.target.closest('.edge-hit');
    /* The note's bar stays the note's while the hand crosses the note's
       own line on the way to it (the owner's list of 29.10): a note
       written along a bend has its line beside it on every side, and the
       bar was taken by the line before the hand could reach it. */
    if(line && notesOwnLine(line)){ clearTimeout(styleBarTimer); return; }
    if(line && !mine({from: line.dataset.from, to: line.dataset.to})) return;
    if(line){
      /* Not on a line stepped back behind a selection: it is not the
         subject, and a click on it lets the selection go (see edgeHit). */
      if(edgeIsStepBack(line.dataset.from, line.dataset.to)) return;
      openStyleBar({kind:'edge', from: line.dataset.from, to: line.dataset.to,
                    x: ev.clientX, y: ev.clientY});
      return;
    }
    const g = ev.target.closest && ev.target.closest('.node');
    if(g && g.dataset.id && mine({id: g.dataset.id}) && styleBarWants(nodes.get(g.dataset.id))){
      openStyleBar({kind:'node', id: g.dataset.id});
    }
  };
  const out = (ev)=>{
    const from = ev.target.closest && ev.target.closest('.node, .node-aura-hit, .edge-note, .leader-line-hit, .edge-hit, #bendLayer');
    if(!from) return;
    const to = ev.relatedTarget;
    if(to && (from.contains(to) || styleBar.contains(to))) return;
    if(to && to.closest && notesOwnLine(to.closest('.edge-hit'))) return;
    /* From a line onto one of its own bend handles, or back, is still the
       line. */
    if(to && to.closest && styleBarTarget && styleBarTarget.kind === 'edge' &&
       (to.closest('#bendLayer') || to.closest('.edge-hit'))) return;
    /* …and a line whose panel is open keeps its bar while the hand goes
       to the panel: the two are used together (see the mousedown below). */
    if(styleBarTarget && styleBarTarget.kind === 'edge' && edgeIsPicked(styleBarTarget.from, styleBarTarget.to)) return;
    letStyleBarGo();
  };
  svg.addEventListener('mouseover', over);
  svg.addEventListener('mouseout', out);
  /* Anything that moves the chart under the bar takes it away, rather
     than leaving it standing over a place the thing has left. */
  /* …except a press on the very thing the bar stands on. A click on a
     connector opens its panel, and the bar went away to make room for it
     (the owner's report, 22.10): the two are for different things — the
     panel for the route and paint, the bar for the line's looks — and
     both are wanted while the connector is being worked on. */
  svg.addEventListener('mousedown', (ev)=>{
    const t = styleBarTarget;
    const on = ev.target && ev.target.closest && t && !styleBar.hidden && (
      (t.kind === 'edge' && ev.target.closest(`.edge-hit[data-from="${CSS.escape(t.from)}"][data-to="${CSS.escape(t.to)}"]`)) ||
      (t.kind === 'note' && ev.target.closest(`.edge-note[data-from="${CSS.escape(t.from)}"][data-to="${CSS.escape(t.to)}"]`)) ||
      (t.kind === 'leader' && ev.target.closest(`.leader-line-hit[data-id="${CSS.escape(t.id)}"]`)) ||
      ((t.kind === 'node' || t.kind === 'decor') && ev.target.closest(`[data-id="${CSS.escape(t.id)}"]`)));
    if(!on) closeStyleBar();
  });
  // A pinned bar rides the wheel with what it stands on instead.
  svg.addEventListener('wheel', ()=>{
    if(styleBarHeld()) requestAnimationFrame(()=>{ styleBarPlacedFor = ''; positionStyleBar(); });
    else closeStyleBar();
  }, {passive: true});
}


/* =========================================================================
   THE PICTURE'S PLAYER
   -----------------------------------------------------------------------
   How a moving picture moves — always, never, or while the pointer is on
   it — is chosen on the picture itself, by three buttons laid over its
   foot when the pointer is on it, as a player's are (the owner's list of
   23.10). They were a row of the style bar, among the borders and the
   corners, which made a picture's playing look like one more thing about
   the entry's frame.

   Only for whoever may edit: the choice is written into the chart. A
   reader's picture still plays on hover where that was chosen.
   ========================================================================= */
const picturePlayer = (()=>{
  const bar = document.createElement('div');
  bar.className = 'picture-player';
  bar.id = 'picturePlayer';
  bar.hidden = true;
  STYLE_BAR_ANIM.forEach(([value, glyph, title])=>{
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.value = value;
    b.innerHTML = glyph;
    b.title = title;
    b.setAttribute('aria-label', title);
    bar.appendChild(b);
  });
  // A press on a button is not a press on the chart beneath it.
  bar.addEventListener('mousedown', ev=> ev.stopPropagation());
  /* …but two presses on it are two presses on the picture it stands over,
     which open the picture to be looked at (the owner's list of 5.12). A
     small portrait is all player, so there is nowhere else to press; its
     buttons each choose one way to play, so pressing one twice is no
     different from pressing it once. */
  bar.addEventListener('dblclick', ev=>{
    ev.stopPropagation(); ev.preventDefault();
    const n = picturePlayerFor && nodes.get(picturePlayerFor);
    if(n && n.image) openMediaViewer({src: n.image, kind: 'image', name: n.label || ''});
  });
  document.querySelector('.app > .main').appendChild(bar);
  return bar;
})();
/* A var, since the view's every move asks it (see applyTransform) and the
   first moves come before this part has run. */
var picturePlayerFor = null;
// The smallest the player is drawn at before it goes instead.
const PICTURE_PLAYER_LEAST = 0.5;
let picturePlayerTimer = null;
/* The picture an entry wears, as drawn: its card's band, its portrait's
   disc or the picture standing on its own. */
function pictureElementOf(id){
  return qNode(`.node[data-id="${CSS.escape(id)}"] > image`);
}
function pictureWantsPlayer(n){
  return !!(n && n.image && !readOnlyView && pictureMoves(n.image));
}
/* Over the foot of the picture, in its middle: where a player keeps its
   buttons, and clear of the words a card writes under its picture. */
function placePicturePlayer(){
  if(!picturePlayerFor || picturePlayer.hidden) return;
  const img = pictureWantsPlayer(nodes.get(picturePlayerFor)) ? pictureElementOf(picturePlayerFor) : null;
  if(!img){ closePicturePlayer(); return; }
  const host = document.querySelector('.app > .main').getBoundingClientRect();
  const r = img.getBoundingClientRect();
  /* Zoomed out, the player kept its size while the picture under it
     shrank, and stood out past both sides of the entry (the owner's list
     of 24.10). It shrinks with the chart instead, never growing past its
     own size; once it would be too small to press it goes, and the
     pointer brings it back over the picture when the chart is nearer. */
  const k = Math.min(1, vs);
  if(k < PICTURE_PLAYER_LEAST){ closePicturePlayer(); return; }
  picturePlayer.style.transform = k < 1 ? `scale(${k.toFixed(3)})` : '';
  const w = picturePlayer.offsetWidth * k, h = picturePlayer.offsetHeight * k;
  picturePlayer.style.left = (r.left - host.left + r.width / 2 - w / 2).toFixed(1) + 'px';
  picturePlayer.style.top = (r.bottom - host.top - h - Math.min(8, r.height * 0.06)).toFixed(1) + 'px';
}
function closePicturePlayer(){
  clearTimeout(picturePlayerTimer);
  picturePlayerFor = null;
  picturePlayer.hidden = true;
}
picturePlayer.addEventListener('click', (ev)=>{
  const b = ev.target.closest('button[data-value]');
  if(!b || !picturePlayerFor) return;
  ev.stopPropagation();
  const id = picturePlayerFor;
  setPictureAnim(id, b.dataset.value);
  openPicturePlayer(id);
});
/* Followed by where the pointer is, not by entering and leaving the
   picture: a portrait's picture lies under the pad that catches the
   pointer, so it is the point that is asked, against the picture's box.
   Leaving waits a moment, as the style bar does, so the buttons can be
   reached across the edge of the picture. */
function pictureAtPoint(ev){
  const g = ev.target && ev.target.closest ? ev.target.closest('g.node') : null;
  const id = g && g.dataset.id;
  const img = id && pictureWantsPlayer(nodes.get(id)) ? pictureElementOf(id) : null;
  if(!img) return null;
  const r = img.getBoundingClientRect();
  return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom ? id : null;
}
document.addEventListener('pointermove', (ev)=>{
  if(ev.target && ev.target.closest && ev.target.closest('#picturePlayer')){
    clearTimeout(picturePlayerTimer);
    return;
  }
  /* While the chart or an entry is being carried the player goes at once
     rather than lingering: it stood still over the place the picture had
     left while the picture went on under the pointer (the owner's list of
     11.11, afternoon — "it still breaks now and then"). */
  if(chartUnderHand()){
    if(picturePlayerFor) closePicturePlayer();
    return;
  }
  const id = pictureAtPoint(ev);
  if(id && focusElsewhere({id})){ if(picturePlayerFor === id) return; }
  else if(id){
    if(picturePlayerFor !== id || picturePlayer.hidden) openPicturePlayer(id);
    else { clearTimeout(picturePlayerTimer); placePicturePlayer(); }
    return;
  }
  if(picturePlayerFor && !picturePlayer.hidden){
    clearTimeout(picturePlayerTimer);
    picturePlayerTimer = setTimeout(closePicturePlayer, STYLE_BAR_LINGER);
  }
}, {passive: true});
/* A finger brings no movement before it presses, so on a touch screen the
   player came up only when a tap happened to wobble — and the next press
   took it away. A press let go where it began, on a picture, offers the
   player, whatever the pointer; a press on the picture the player stands
   over leaves it be, since that press is choosing the entry, not leaving
   it. */
let picturePressAt = null;
document.addEventListener('pointerup', (ev)=>{
  const at = picturePressAt;
  picturePressAt = null;
  if(!at || Math.hypot(ev.clientX - at.x, ev.clientY - at.y) > 6) return;
  if(ev.target && ev.target.closest && ev.target.closest('#picturePlayer')) return;
  const id = pictureAtPoint(ev);
  if(id) setTimeout(()=>{ if(!chartUnderHand()) openPicturePlayer(id); }, 0);
}, true);
/* …and the moments no pointermove comes to say the pointer has gone,
   which is where the player used to stay up for good (the owner's list of
   2.11, evening): the pointer leaving the window — straight off the
   player, often, since it sits at the picture's foot — the window losing
   the focus, a press anywhere but on the player or its picture, and the
   wheel, which moves the picture out from under a player that stays where
   it was put; the next movement over the picture brings it back. */
/* A finger "leaves" the page every time it lifts, between the press on a
   button and the click it makes — which shut the player before any of its
   buttons could be tapped. Only a mouse leaving the window means leaving. */
document.documentElement.addEventListener('pointerleave', (ev)=>{
  if(ev.pointerType && ev.pointerType !== 'mouse') return;
  if(picturePlayerFor) closePicturePlayer();
});
window.addEventListener('blur', ()=>{ if(picturePlayerFor) closePicturePlayer(); });
document.addEventListener('pointerdown', (ev)=>{
  picturePressAt = {x: ev.clientX, y: ev.clientY};
  if(!picturePlayerFor || picturePlayer.hidden) return;
  if(ev.target && ev.target.closest && ev.target.closest('#picturePlayer')) return;
  if(pictureAtPoint(ev) === picturePlayerFor) return;
  closePicturePlayer();
}, true);
document.addEventListener('wheel', (ev)=>{
  if(!picturePlayerFor || picturePlayer.hidden) return;
  if(ev.target && ev.target.closest && ev.target.closest('#picturePlayer')) return;
  closePicturePlayer();
}, {passive: true, capture: true});


/* =========================================================================
   MENUS MOVED BY HAND
   -----------------------------------------------------------------------
   A menu comes up beside what it is for, and sometimes that is exactly
   where the eye needs to be: the style bar over the line below its entry,
   the panel over the picture it is choosing (the owner's list of 11.11,
   afternoon). Each one has a grip — the dots at its start — that carries
   it elsewhere for as long as it stands for the same thing.

   The hand's shift is the element's `translate`, a property of its own
   beside the left and top its placing code writes, so the two never fight:
   the menu still follows its thing when that moves, by the same shift.
   The shift goes when the menu closes or turns to something else — a menu
   that reopened for the next entry far from it would be a menu lost.
   ========================================================================= */
const MENU_GRIP_GLYPH = '<svg viewBox="0 0 8 12" width="7" height="11" aria-hidden="true" fill="currentColor">' +
  '<circle cx="2" cy="2" r="1.1"/><circle cx="6" cy="2" r="1.1"/><circle cx="2" cy="6" r="1.1"/>' +
  '<circle cx="6" cy="6" r="1.1"/><circle cx="2" cy="10" r="1.1"/><circle cx="6" cy="10" r="1.1"/></svg>';
function menuGrip(){
  const g = document.createElement('span');
  g.className = 'menu-grip';
  g.title = 'Drag to move this menu out of the way';
  g.setAttribute('aria-hidden', 'true');
  g.innerHTML = MENU_GRIP_GLYPH;
  return g;
}
function resetMenuMove(el){
  el.style.translate = '';
  delete el.dataset.movedFor;
}
/* el: what moves. grips: what can be taken hold of. watch: the element
   whose opening, closing and placing say the menu has turned to something
   else (the editor's bar moves inside the editor its code places). key:
   what the menu stands for now. shown: whether it is up. */
function makeMovable({el, grips, watch = el, key, shown}){
  const settle = ()=>{
    if(!el.dataset.movedFor) return;
    if(!shown() || key() !== el.dataset.movedFor) resetMenuMove(el);
  };
  new MutationObserver(settle).observe(watch, {attributes: true, attributeFilter: ['hidden', 'class', 'style']});
  grips.forEach(grip=>{
    grip.classList.add('menu-grip-host');
    grip.addEventListener('pointerdown', (ev)=>{
      if(ev.button !== 0 && ev.pointerType === 'mouse') return;
      // The buttons and fields in a head are still pressed as themselves.
      if(ev.target.closest('button, input, select, textarea, label, a') && !ev.target.closest('.menu-grip')) return;
      ev.preventDefault();
      ev.stopPropagation();
      const [ox, oy] = (el.style.translate || '0px 0px').split(/\s+/).map(v=> parseFloat(v) || 0);
      const sx = ev.clientX, sy = ev.clientY;
      el.dataset.movedFor = key();
      el.classList.add('menu-moving');
      try{ grip.setPointerCapture(ev.pointerId); }catch(e){}
      /* The hand is held to the window: a menu let go past its edge took
         its grip with it, and could not be taken hold of again until it
         closed (code 1, 19.11). */
      const move = (e)=>{
        const cx = Math.max(6, Math.min(window.innerWidth - 6, e.clientX));
        const cy = Math.max(6, Math.min(window.innerHeight - 6, e.clientY));
        el.style.translate = `${Math.round(ox + cx - sx)}px ${Math.round(oy + cy - sy)}px`;
      };
      const up = ()=>{
        grip.removeEventListener('pointermove', move);
        grip.removeEventListener('pointerup', up);
        grip.removeEventListener('pointercancel', up);
        el.classList.remove('menu-moving');
      };
      grip.addEventListener('pointermove', move);
      grip.addEventListener('pointerup', up);
      grip.addEventListener('pointercancel', up);
    });
    // Nor is a press on the grip a press on the chart or a click away.
    grip.addEventListener('mousedown', ev=>{ if(!ev.target.closest('button, input, select, textarea')) ev.stopPropagation(); });
  });
}
(()=>{
  const headOf = (el)=>{
    const head = el.querySelector(':scope > .edge-popover-head');
    head.insertBefore(menuGrip(), head.firstChild);
    return head;
  };
  const bar = menuGrip();
  styleBar.insertBefore(bar, styleBar.firstChild);
  makeMovable({el: styleBar, grips: [bar],
    key: ()=>{ const t = styleBarTarget; return t ? [t.kind, t.id, t.from, t.to].join('\u0001') : ''; },
    shown: ()=> !styleBar.hidden});
  makeMovable({el: edgePopover, grips: [headOf(edgePopover)],
    key: ()=> JSON.stringify(currentEdgeStyleTarget || null),
    shown: ()=> edgePopover.classList.contains('open')});
  makeMovable({el: freeMenu, grips: [headOf(freeMenu)],
    key: ()=> String(freeMenuId || ''),
    shown: ()=> freeMenu.classList.contains('open')});
  const edBar = document.getElementById('nodeEditorBar');
  const edGrip = menuGrip();
  edBar.insertBefore(edGrip, edBar.firstChild);
  makeMovable({el: edBar, grips: [edGrip], watch: document.getElementById('nodeEditor'),
    key: ()=> JSON.stringify(nodeEditorTarget || null),
    shown: ()=> !document.getElementById('nodeEditor').hidden});
})();
