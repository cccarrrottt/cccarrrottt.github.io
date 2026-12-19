/* ---------------------------------------------------------------------
   Rendering
   ------------------------------------------------------------------ */
const svg = document.getElementById('canvas');
const viewport = document.getElementById('viewport');
const NS = 'http://www.w3.org/2000/svg';

function el(tag, attrs, parent){
  const e = document.createElementNS(NS, tag);
  for(const k in attrs) e.setAttribute(k, attrs[k]);
  if(parent) parent.appendChild(e);
  return e;
}

// Off-canvas <text> reused to get real, per-font/weight/style advance
// widths for node label layout (so bold/italic runs and ruby annotations
// line up on their actual rendered width, not a guessed character count).
/* LINE_H is the distance from one baseline to the next. At 15 against
   11.5pt type it was a third again as tall as the type, which is right for
   a paragraph of prose and far too airy for a two-word label in a box —
   the box was mostly the gap between its own lines. 12.8 is a little over
   1.1, which is as close as lines of this size go before the descenders of
   one row start meeting the ascenders of the next.
   RUBY_EXTRA is what a line carrying a reading adds on top, and the
   reading itself stands RUBY_PAD clear of the tallest letter of the word
   it reads (rubyRise, measured): it stood at a fixed RUBY_GAP over the
   baseline, which is under the top of a capital, and a reading over
   "Optimus" sat on the O (the owner's list of 15.11). The line keeps room
   for the worst case — an ascender, a reading with a descender — so a
   line's height does not depend on which letters it holds: 0.75 of the
   size for the tallest letter, 0.72 for a capital, 0.21 for a descender. */
const NODE_FS = 11.5, RUBY_FS = 7.5, LINE_H = 12.8, RUBY_PAD = 1.5;
const RUBY_EXTRA = Math.max(0, NODE_FS * 0.75 + RUBY_PAD + RUBY_FS * 0.21 + RUBY_FS * 0.72 - NODE_FS * 0.72);
/* The annotation over a ruby unit is set against the size of the run the
   unit sits in, not against the entry's own size — a phrase set bigger
   takes its readings up with it. */
const RUBY_SCALE = RUBY_FS / NODE_FS;
/* Every look a run can carry, written onto one tspan. Bold, italic, face
   and colour are independent — a word can be all of them at once — and
   face and colour have to share a single style attribute, because the
   `.node text{}` rule sets a fill and a family of its own and a
   presentation attribute loses to a stylesheet. Assigning them one at a
   time through `.style` let the browser rewrite the colour into `rgb(…)`,
   so the value that came back out was no longer the value that went in. */
function applyRunStyle(t, w, skipSize){
  if(w.bold) t.setAttribute('font-weight','700');
  if(w.italic) t.setAttribute('font-style','italic');
  if(!skipSize && w.size) t.setAttribute('font-size', w.size);
  const bits = [];
  if(w.font) bits.push('font-family:' + fontFamilyFor(w.font));
  if(w.color) bits.push('fill:' + w.color);
  if(w.caps) bits.push('font-variant:small-caps');
  /* A rule under the words or through them. Both lines at once is a
     legitimate thing to ask for, so they are written as one declaration —
     `text-decoration-line` takes them together — and the style follows the
     UNDERLINE when the two disagree, since a browser paints one style for
     the whole element and the underline is the one being read along. */
  /* The UNDERLINE is not one of them any more.
   *
   * Chrome breaks an underline around every descender — "skip ink", which
   * is right for a paragraph of prose and wrong at this size, where the
   * pieces left between two y's are a few pixels long and read as a full
   * stop after each letter. On HTML that is one property away; on SVG text
   * the property, its -webkit- spelling, the presentation attribute and
   * text-underline-offset are all ignored, so the only way to draw a rule
   * that actually runs under the words is to draw it. See paintUnderlines,
   * which finds these runs once the text has been laid out.
   *
   * A line THROUGH the words stays a decoration: it crosses the letters at
   * mid-height, where there is no ink to skip, and it is drawn correctly
   * as it is. */
  if(w.strike){
    bits.push('text-decoration-line:line-through');
    bits.push('text-decoration-style:' + ((LINE_STYLES[w.strike] || LINE_STYLES.solid).css));
    if(w.color) bits.push('text-decoration-color:' + w.color);
  }
  if(w.under){
    t.setAttribute('data-ul', w.under);
    if(w.color) t.setAttribute('data-ul-color', w.color);
  }
  if(bits.length) t.setAttribute('style', bits.join(';') + ';');
}

// A small curated set of free Google Fonts a node's text can opt into
// (loaded via the <link> tag in <head>). Key is what's stored in a node's
// opts.font; value is the CSS font-family stack applied via inline style
// (a plain font-family attribute loses to the .node text{} stylesheet
// rule, so callers must set it as `style="font-family:...;"`, not as an
// attribute).
/* `web` is what the font host is asked for, the first time an entry is set
   in that face (askForFace). They used to be fetched with the interface's
   own, on every visit, for a chart that may use none of them. */
const FONT_OPTIONS = [
  { key:'arial',     label:'Arial (default)',         family:"Arial, Helvetica, sans-serif" },
  { key:'times',     label:'Times New Roman',          family:"'Times New Roman', Times, serif" },
  { key:'plex',      label:'IBM Plex Sans',            family:"'IBM Plex Sans', sans-serif" },
  { key:'serif',     label:'Merriweather (serif)',     family:"'Merriweather', serif",
    web:'Merriweather:ital,wght@0,400;0,700;1,400' },
  { key:'grotesk',   label:'Space Grotesk (modern)',   family:"'Space Grotesk', sans-serif",
    web:'Space+Grotesk:wght@400;500;600;700' },
  { key:'orbitron',  label:'Orbitron (sci-fi)',         family:"'Orbitron', sans-serif",
    web:'Orbitron:wght@500;700;800' },
  { key:'hand',      label:'Caveat (handwritten)',      family:"'Caveat', cursive",
    web:'Caveat:wght@500;600;700' },
];
/* …and after them, the chart's own faces (the owner's word of 20.11):
 * fonts somebody brought in, kept in SETTINGS.fonts as {key, name, src}
 * and listed in My files under a heading of their own. Autobot Characters
 * was one of these, written into the stylesheet as a data: URI; it is the
 * owner's chart's first own face now, a file in media/ like a picture.
 *
 * The list above is the program's, the rest is the chart's, so the rest
 * is made again from SETTINGS whenever SETTINGS.fonts is another array
 * than the one it was made from — every edit, undo and import puts a new
 * one there — and every list of faces on the page asks fontOptions()
 * rather than reading the array. */
const BUILT_IN_FONTS = FONT_OPTIONS.length;
const BUILT_IN_FONT_KEYS = new Set(FONT_OPTIONS.map(f=> f.key));
const FONT_EXT = {'font/ttf':'ttf', 'font/otf':'otf', 'font/woff':'woff', 'font/woff2':'woff2'};
var userFontsFrom = FONT_EXT;   // anything SETTINGS.fonts can never be
const userFaces = new Map();    // family -> the FontFace given the page for it
/* A file of a face, by its name — the type a browser gives a font file is
   anything from font/ttf to application/x-font-ttf to nothing at all. */
function fontTypeOfName(name){
  const m = /\.(ttf|otf|woff2?)$/i.exec(String(name || ''));
  return m ? 'font/' + m[1].toLowerCase() : null;
}
/* Carried in the file as a font, or one of the chart's files that is one —
   never fetched from anywhere else, for the reason a picture is not. */
function fontSrcOk(src){
  if(typeof src !== 'string' || !src) return false;
  if(mediaRefKind(src) === 'font') return true;
  return /^data:font\/(ttf|otf|woff2?);base64,[A-Za-z0-9+/]+=*$/.test(src);
}
function cleanFonts(v){
  if(!Array.isArray(v)) return [];
  const seen = new Set(), out = [];
  v.forEach(f=>{
    if(!f || typeof f !== 'object') return;
    const key = typeof f.key === 'string' ? f.key.trim() : '';
    if(!/^[A-Za-z0-9_-]{1,40}$/.test(key) || seen.has(key) || BUILT_IN_FONT_KEYS.has(key)) return;
    const src = typeof f.src === 'string' ? f.src.trim() : '';
    if(!fontSrcOk(src)) return;
    const name = (typeof f.name === 'string' && f.name.trim() ? f.name.trim() : key).slice(0, 60);
    seen.add(key);
    out.push({key, name, src});
  });
  return out;
}
/* The family a face is given on the page: its name, with nothing in it a
   stylesheet would read as anything but a name, and its key beside it
   when two faces of the chart share a name. */
function ownFontFamily(f, taken){
  let fam = f.name.replace(/['"\\;{}<>()]/g, '').trim() || ('Face ' + f.key);
  if(taken.has(fam.toLowerCase())) fam += ' ' + f.key;
  taken.add(fam.toLowerCase());
  return fam;
}
function syncUserFonts(){
  const raw = typeof SETTINGS !== 'undefined' ? SETTINGS.fonts : undefined;
  userFontsFrom = raw;
  const taken = new Set(FONT_OPTIONS.slice(0, BUILT_IN_FONTS).map(f=> f.label.toLowerCase()));
  const own = cleanFonts(raw).map(f=>{
    const fam = ownFontFamily(f, taken);
    return {key: f.key, label: f.name, own: true, src: f.src, face: fam,
            family: `'${fam}', 'IBM Plex Sans', sans-serif`};
  });
  FONT_OPTIONS.splice(BUILT_IN_FONTS, FONT_OPTIONS.length - BUILT_IN_FONTS, ...own);
}
function fontOptions(){
  if(typeof SETTINGS !== 'undefined' && SETTINGS.fonts !== userFontsFrom) syncUserFonts();
  return FONT_OPTIONS;
}
function fontFamilyFor(key){
  const opt = fontOptions().find(f=>f.key===key);
  if(opt && opt.web && !opt.asked) askForFace(opt);
  if(opt && opt.own) giveOwnFace(opt);
  return opt ? opt.family : FONT_OPTIONS[0].family;
}
/* An own face is handed to the page the first time something is set in
   it, as a web face is asked for (askForFace) — a chart may carry a face
   no entry wears any more — and whatever was measured before its bytes
   land is measured again when they do. Given again when its file is. */
function giveOwnFace(opt){
  const had = userFaces.get(opt.face);
  if(had && had.src === opt.src) return;
  if(!document.fonts || typeof FontFace === 'undefined') return;
  if(had) try{ document.fonts.delete(had.face); }catch(e){}
  let face;
  try{ face = new FontFace(opt.face, `url("${opt.src}")`, {display: 'swap'}); }
  catch(e){ return; }
  userFaces.set(opt.face, {src: opt.src, face});
  document.fonts.add(face);
  face.load().then(()=>{
    if(fontsLandedFrame) return;
    fontsLandedFrame = requestAnimationFrame(()=>{ fontsLandedFrame = 0; fontsLanded(); });
  }).catch(()=>{});
}
/* Once per face and page. Whatever was measured before it lands is
   measured again when it does (fontsLanded), as for any late face. */
function askForFace(opt){
  opt.asked = true;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=' + opt.web + '&display=swap';
  link.dataset.face = opt.key;
  document.head.appendChild(link);
}

const measureEl = el('text',{x:-9999,y:-9999,visibility:'hidden',
  'font-family':"'IBM Plex Sans',sans-serif"}, svg);
/* A whole BLOCK of text, laid out off-canvas exactly as it will be drawn,
   so its real ink can be measured — every line, every run in its own face
   and size, the annotations over its readings and the stickers among its
   words included. A width taken glyph by glyph cannot answer how far the
   tallest character reaches above the line or the lowest tail below it,
   and those are exactly what the border has to clear. */
const measureBlockG = el('g', {visibility:'hidden'}, svg);
/* The measuring text draws its underlines, because they are ink.
 *
 * It used to leave them out: the block was measured with getBBox, which
 * answers with the whole height of the face whether or not a glyph reaches
 * it, and a rule tucked under the baseline was already inside that. Now
 * the border stands a pixel off what is actually drawn (see inkBoxOf), and
 * a rule under a word with no descenders is the lowest thing there is. */
const measureBlockText = el('text', {x:0, y:0}, measureBlockG);
/* Where a laid-out text's ink actually reaches.
 *
 * getBBox on a <text> answers with each run's whole em box — the face's
 * full ascent and descent, whatever the letters do — so "Plain" and
 * "Ягода" came back the same height, and a border set a pixel off that
 * box stood three or four pixels off the words. A canvas will say how far
 * the GLYPHS of a string reach either side of the point they are set
 * from, so each run is asked that, in its own computed face and size, at
 * the position the SVG layout put it; and the things drawn beside the
 * text (underlines, stickers) are taken by their own boxes, a rule with
 * its stroke. A reading is a run like any other, so it is counted where
 * it was drawn, over its word.
 *
 * Null when there is no layout to ask, so a caller can fall back to the
 * box it used before rather than to nothing. */
const inkCtx = (()=>{
  try{ return document.createElement('canvas').getContext('2d'); }
  catch(e){ return null; }
})();
/* How far a run's letters reach above and below the baseline, from the
   face itself: a capital or an l reaches higher than an a, a y lower. The
   fallback is the face's usual proportions. */
const inkReachCache = new Map();
function inkReach(text, {bold, italic, fontSize, family, caps}={}){
  const size = fontSize || NODE_FS;
  const face = family || "'IBM Plex Sans',sans-serif";
  const key = text + '\u0000' + (bold?1:0) + (italic?1:0) + (caps?1:0) + size + '\u0000' + face;
  const hit = inkReachCache.get(key);
  if(hit) return hit;
  let up = size * 0.75, down = size * 0.21;
  if(inkCtx && text){
    inkCtx.font = `${italic ? 'italic ' : ''}${caps ? 'small-caps ' : ''}${bold ? 700 : 500} ${size}px ${face}`;
    const m = inkCtx.measureText(text);
    if(Number.isFinite(m.actualBoundingBoxAscent)){ up = Math.max(0, m.actualBoundingBoxAscent); down = Math.max(0, m.actualBoundingBoxDescent); }
  }
  const r = {up, down};
  if(inkReachCache.size >= MEASURE_CACHE_MAX) inkReachCache.clear();
  inkReachCache.set(key, r);
  return r;
}
/* How high a reading's baseline stands over its word's: the word's
   tallest letter, RUBY_PAD, and the reading's lowest, all at the size the
   unit is set in. */
function rubyRise(baseRuns, annoRuns, own, family){
  const reach = (runs, scale, side)=> Math.max(0, ...(runs || []).filter(t=> t.type === 'plain' && t.text).map(t=>
    inkReach(t.text, {bold: !!t.bold, italic: !!t.italic, caps: !!t.caps, fontSize: (t.size || own) * scale,
                      family: t.font ? fontFamilyFor(t.font) : family})[side]));
  /* The reading's own depth is its size's, not its letters': measured,
     a reading with a "у" in it stood higher than one beside it without,
     and two readings on one line stood at two heights. */
  const anno = Math.max(own * RUBY_SCALE, ...(annoRuns || []).filter(t=> t.type === 'plain' && t.text)
    .map(t=> (t.size || own) * RUBY_SCALE));
  return reach(baseRuns, 1, 'up') + RUBY_PAD * own / NODE_FS + anno * 0.21;
}
/* How much larger than drawn a run is set to be measured.
 *
   Chromium rounds a string's ink box out to whole pixels, and rounds it
   at the screen's pixel density: the same "a" at 11.5px reached 7 by 6
   on one screen and 7 by 8 on a sharper one, against a true 6.1 by 6.5.
   A pixel of margin cannot be kept with a ruler marked in whole pixels,
   and a box should not come out two pixels taller because the screen
   it was opened on is sharper. Set sixty-four times larger, the rounding
   is a sixty-fourth of a pixel once scaled back, and every density gives
   the same answer. */
const INK_SCALE = 64;
/* What a run of text is set in, asked once for each way it can be dressed.
 *
 * Every connector note asked the browser for its letters' computed face,
 * and where its first letter stands, as soon as it was drawn — in the
 * middle of a redraw that had just written dozens of other elements, so
 * each question made the browser style and lay out the whole page again
 * before it could answer. On a phone, carrying a group about, that was
 * four in ten of every redraw (the owner's report, 22.11).
 *
 * A computed style is a function of the element's own attributes and its
 * ancestors' — so those, less the ones that only place it, are the key,
 * and a face is asked of the browser the first time a run is dressed that
 * way and remembered after. `atAttrs` says whether the run's first letter
 * stands exactly where its x and y say, which is so for text set from its
 * start, left to right, on its own baseline; anything else is asked of
 * the layout as before. */
const FACE_PLACING = new Set(['x', 'y', 'dx', 'dy', 'transform', 'd', 'startOffset', 'href', 'id',
                              'width', 'height', 'rx', 'ry', 'cx', 'cy', 'r', 'points', 'textLength']);
const faceCache = new Map();
function faceKeyOf(e){
  let key = '';
  for(; e && e.nodeType === 1; e = e.parentNode){
    key += e.tagName;
    for(const a of e.attributes) if(!FACE_PLACING.has(a.name)) key += ' ' + a.name + '=' + a.value;
    key += '\u0001';
  }
  return key;
}
function faceOf(e){
  const key = faceKeyOf(e);
  const hit = faceCache.get(key);
  if(hit) return hit;
  const cs = getComputedStyle(e);
  const face = {
    style: cs.fontStyle, weight: cs.fontWeight, size: parseFloat(cs.fontSize), family: cs.fontFamily,
    // Whatever else spaces the letters, so a length measured in one face
    // is not handed to another that only looks the same.
    spacing: [cs.fontVariant, cs.fontStretch, cs.letterSpacing, cs.wordSpacing, cs.fontKerning,
              cs.fontFeatureSettings, cs.fontVariationSettings].join('|'),
    atAttrs: cs.textAnchor === 'start' && cs.direction === 'ltr' && cs.writingMode.startsWith('horizontal') &&
             (cs.baselineShift === '0px' || cs.baselineShift === 'baseline' || cs.baselineShift === '') &&
             (cs.dominantBaseline === 'auto' || cs.dominantBaseline === '') &&
             (cs.alignmentBaseline === 'auto' || cs.alignmentBaseline === 'baseline' || cs.alignmentBaseline === '')
  };
  /* Small capitals are asked for as the canvas's own variant: asked in
     small letters, a run in them closed its box on ink narrower or wider
     than the one drawn, and on a face whose small capitals are wider the
     words stood out past the border (the owner's list of 30.11, evening). */
  face.caps = /small-caps/.test(cs.fontVariantCaps || cs.fontVariant || '');
  face.font = `${face.style} ${face.caps ? 'small-caps ' : ''}${face.weight} ${face.size * INK_SCALE}px ${face.family}`;
  if(faceCache.size >= MEASURE_CACHE_MAX) faceCache.clear();
  faceCache.set(key, face);
  return face;
}
/* Where a run's first letter stands, from its attributes when they say it
   exactly — the layout keeps a length as a single-precision number, so it
   is rounded as the layout rounds it — or else from the layout. */
const RTL_LETTERS = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/;
function runStart(ts, face, s){
  if(face.atAttrs && !RTL_LETTERS.test(s)){
    const x = ts.getAttribute('x'), y = ts.getAttribute('y');
    if(x !== null && y !== null && /^-?[\d.]+(e-?\d+)?$/i.test(x) && /^-?[\d.]+(e-?\d+)?$/i.test(y) &&
       !ts.hasAttribute('dx') && !ts.hasAttribute('dy') && !ts.hasAttribute('rotate') &&
       !ts.querySelector('[dx], [dy], [x], [y]')){
      return {x: Math.fround(parseFloat(x)), y: Math.fround(parseFloat(y))};
    }
  }
  return ts.getStartPositionOfChar(0);
}
function inkBoxOf(txtEl, beside){
  if(!inkCtx || !txtEl) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const take = (a, b, c, d)=>{
    if(a < x0) x0 = a; if(b < y0) y0 = b;
    if(c > x1) x1 = c; if(d > y1) y1 = d;
  };
  for(const ts of txtEl.querySelectorAll('tspan')){
    const s = ts.textContent || '';
    if(!s.trim()) continue;
    const face = faceOf(ts);
    let p;
    try{ p = runStart(ts, face, s); }
    catch(e){ return null; }
    inkCtx.font = face.font;
    const m = inkCtx.measureText(s);
    if(!Number.isFinite(m.actualBoundingBoxAscent)) return null;
    take(p.x - m.actualBoundingBoxLeft / INK_SCALE, p.y - m.actualBoundingBoxAscent / INK_SCALE,
         p.x + m.actualBoundingBoxRight / INK_SCALE, p.y + m.actualBoundingBoxDescent / INK_SCALE);
  }
  (beside || []).forEach(e=>{
    let b;
    try{ b = e.getBBox(); }catch(err){ return; }
    if(!b || !(b.width > 0 || b.height > 0)) return;
    /* A rule's box is its centre line; the stroke reaches half its
       width either side, and a dotted rule's round caps as far again at
       each end. */
    const half = e.classList.contains('text-underline')
      ? (parseFloat(e.style.strokeWidth) || 0) / 2 : 0;
    const cap = e.getAttribute('stroke-linecap') === 'round' ? half : 0;
    take(b.x - cap, b.y - half, b.x + b.width + cap, b.y + b.height + half);
  });
  if(!(x1 >= x0) || !(y1 >= y0)) return null;
  return {x: x0, y: y0, width: x1 - x0, height: y1 - y0};
}
/* Measured text widths, remembered.

   Every width on this chart comes from putting the string into a hidden
   <text> and asking the browser how wide it came out. That is the only way
   to get a true answer — it accounts for the actual font, its kerning and
   whatever fallback face is really in use — but each call forces the
   browser to lay the element out, and laying out synchronously in a loop
   is the classic way to make a page crawl.

   One render of a 120-entry chart asked 3,360 times and asked about only
   124 DIFFERENT strings: the same labels, the same single space between
   words, the same font at the same size, over and over, because the width
   search steps a candidate box up in tens and re-measures every word at
   every width. Remembering the answers turns almost all of that into a map
   lookup.

   The cache is dropped wholesale once it grows past a sane size rather
   than evicted one entry at a time. Entries go stale in only one way — the
   web fonts finishing loading, which changes every width at once — and
   that is handled by clearing it when they land, below. */
const measureCache = new Map();
const MEASURE_CACHE_MAX = 6000;
/* `caps` measures a word in small capitals, which are wider than the
   small letters they stand for: measured without, the words after them
   were set over the gap before them (the owner's list of 30.11). */
function measureText(text, {bold, italic, fontSize, family, caps}={}){
  const size = fontSize || NODE_FS;
  const face = family || "'IBM Plex Sans',sans-serif";
  const key = text + '\u0000' + (bold?1:0) + (italic?1:0) + (caps?1:0) + size + '\u0000' + face;
  const hit = measureCache.get(key);
  if(hit !== undefined) return hit;
  measureEl.setAttribute('font-variant', caps ? 'small-caps' : 'normal');
  measureEl.setAttribute('font-size', size);
  measureEl.setAttribute('font-weight', bold ? '700' : '500');
  measureEl.setAttribute('font-style', italic ? 'italic' : 'normal');
  measureEl.setAttribute('font-family', face);
  measureEl.textContent = text;
  const w = measureEl.getComputedTextLength() || text.length*6.5;
  if(measureCache.size >= MEASURE_CACHE_MAX) measureCache.clear();
  measureCache.set(key, w);
  return w;
}
/* The width of the gap between two words.
 *
 * Not `measureText(' ')`: SVG collapses a text that is nothing but white
 * space to nothing, so a lone space measures 0 and fell through to the
 * 6.5-per-character guess above — double the real gap in an 11.5 Arial.
 * Every line on the chart was set with that, so its words stood apart
 * wider than the same words anywhere else, and the inline editor, which
 * lets the browser space them, looked as if it squeezed them. The gap is
 * what a space adds between two letters that are already measured. */
function measureSpace(opts){
  const w = measureText('a a', opts) - measureText('aa', opts);
  return w > 0 ? w : 3;
}
/* Widths measured before a web font arrives are the fallback face's, not
   the real one's. When the fonts land every remembered width is wrong at
   once, so the cache is emptied and the chart redrawn — otherwise entries
   would keep their first-paint sizes for the rest of the session. */
function fontsLanded(){
  if(!widthsMoved()) return;
  measureCache.clear();
  inkReachCache.clear();
  noteAlongCache.clear();
  /* And the block cache with it. It is declared further down — the two
     are emptied for one reason and must be emptied together, so this
     reaches forward rather than growing a second handler that could be
     registered, or removed, independently of this one. */
  blockCache.clear();
  if(nodes && nodes.size) rebuildChart();
}
/* Whether any width remembered so far would now come out differently.

   `ready` settles on every load, and `loadingdone` fires for faces the
   chart never measures with (the interface's own) — and on a phone a
   400-entry chart spent two of its five and a half seconds of start-up
   drawing itself a second time for them, to the same widths
   (tools/bench-boot.js). So each remembered width is asked again, and only
   a difference empties the caches and redraws. Asking again is one small
   layout per distinct string, a few hundred at most, against a rebuild
   that lays out the whole drawing; the first difference ends the asking.
   A face that changes how a string is inked changes its width too, so the
   ink cache needs no probe of its own. */
function widthsMoved(){
  for(const [key, w] of measureCache){
    const b = key.lastIndexOf('\u0000'), a = key.lastIndexOf('\u0000', b - 1);
    const text = key.slice(0, a), style = key.slice(a + 1, b), face = key.slice(b + 1);
    measureEl.setAttribute('font-size', style.slice(3));
    measureEl.setAttribute('font-variant', style[2] === '1' ? 'small-caps' : 'normal');
    measureEl.setAttribute('font-weight', style[0] === '1' ? '700' : '500');
    measureEl.setAttribute('font-style', style[1] === '1' ? 'italic' : 'normal');
    measureEl.setAttribute('font-family', face);
    measureEl.textContent = text;
    if((measureEl.getComputedTextLength() || text.length*6.5) !== w) return true;
  }
  return false;
}
/* `ready` settles once, for the faces the first paint asked for. A face
   can still arrive later — a family only one entry uses, or the Cyrillic
   or Japanese part of a font, which is fetched the first time such a
   letter is drawn — and every width measured while it was on its way is
   the fallback's. `loadingdone` says so each time; a burst of them is one
   redraw. */
let fontsLandedFrame = 0;
if(document.fonts && document.fonts.ready){
  document.fonts.ready.then(fontsLanded).catch(()=>{});
  if(document.fonts.addEventListener){
    document.fonts.addEventListener('loadingdone', ()=>{
      if(fontsLandedFrame) return;
      fontsLandedFrame = requestAnimationFrame(()=>{ fontsLandedFrame = 0; fontsLanded(); });
    });
  }
}
// Lays out one wrapped line's word-tokens into `textEl`, centered on
// centerX, with each word placed at its real measured width so a ruby
// annotation can be centered exactly over its base word.
function layoutLine(textEl, words, centerX, baselineY, fontOpts){
  const fontSize = (fontOpts && fontOpts.fontSize) || undefined;
  const family = (fontOpts && fontOpts.family) || undefined;
  const SPACE_W = measureSpace({fontSize, family});
  // A sticker and a citation are set at the size of the run they sit in,
  // so making a phrase bigger takes them with it.
  const widths = words.map(w => w.type==='sticker' ? stickerBox(w.size || fontSize)
    : w.type==='ruby'
    ? runsWidth(w.baseRuns, w.size || fontSize, family)
    : w.type==='ref'
    ? measureText(refMarkText(w.key), {fontSize:(w.size || fontSize || NODE_FS)*REF_FS_SCALE, family, bold: refBold(), italic: refItalic()})
    : measureText(w.text, {bold: !!w.bold, italic: !!w.italic, caps: !!w.caps,
                           fontSize: w.size || fontSize,
                           family: w.font ? fontFamilyFor(w.font) : family}));
  // Glued word-fragments (the character-split CJK/long-run fallback in
  // wrapLabel) sit flush against the previous fragment — no inter-word gap
  // before them, unlike an ordinary word boundary.
  const gaps = words.map((w,i)=> (i===0 || w.glue) ? 0 : SPACE_W);
  const lineWidth = widths.reduce((a,b)=>a+b,0) + gaps.reduce((a,b)=>a+b,0);
  let cursorX = centerX - lineWidth/2;
  /* Set to one side, a line starts at the left of the room the words
     have, or ends at its right; the room is the box's, less its inset,
     so the words stand as far in from that side of the border as they
     do from the top. */
  const align = fontOpts && fontOpts.align, room = fontOpts && fontOpts.alignW;
  if(align && room > 0) cursorX = align === 'left' ? centerX - room/2 : centerX + room/2 - lineWidth;
  words.forEach((w,i)=>{
    /* A space set with a rule under it or through it: a blank of its own
       width, carrying the rule, so the line runs on across the gap. */
    if(gaps[i] && w.gap){
      const sp = el('tspan', {x: cursorX, y: baselineY, class: 'text-gap'}, textEl);
      applyRunStyle(sp, {under: w.gap.under, strike: w.gap.strike, color: w.gap.color}, true);
      sp.textContent = '\u00a0';
    }
    cursorX += gaps[i];
    const width = widths[i];
    if(w.type==='sticker'){
      /* An <image> can't live inside <text>, so it is drawn as a sibling
         at the spot the text layout reserved for it — the wrap and width
         maths above already treated it as a glyph, so it lands in the run
         of words rather than on top of them. */
      const src = stickerSrc(w.key);
      const box = width;         // measured at this run's own size above
      const holder = textEl.parentNode;
      if(src && holder){
        const img = el('image', {
          x: cursorX, y: baselineY - box*0.8, width: box, height: box,
          class: 'sticker-glyph', preserveAspectRatio: 'xMidYMid meet'
        }, holder);
        shareTextClip(textEl, img);
        const rec = stickerMap.get(w.key);
        wearPicture(img, src, rec && rec.anim);
      } else if(holder){
        // A sticker whose picture is gone leaves a quiet placeholder
        // rather than a hole in the sentence.
        shareTextClip(textEl,
          el('rect', {x:cursorX, y:baselineY - box*0.8, width:box, height:box,
                      rx:3, class:'sticker-missing'}, holder));
      }
    } else if(w.type==='ref'){
      /* The mark, and ONLY the mark, is clickable.
       *
       * Text on this chart is inert by design — a label is dragged, not
       * pressed — so pointer-events are off for the <text> as a whole and
       * turned back on for this one tspan. That is what keeps "click the
       * little number" from becoming "click anywhere in the sentence",
       * which would collide with dragging the entry the text belongs to.
       *
       * It is set smaller and raised off the baseline, and given a low
       * opacity in the stylesheet, so a sentence carrying four citations
       * still reads as a sentence. */
      // Sized and raised against the run it sits in, so a citation in a
      // phrase set larger grows with the phrase.
      const own = w.size || fontSize || NODE_FS;
      const size = own * REF_FS_SCALE;
      const t = el('tspan', {
        x: cursorX, y: baselineY - own * REF_RISE,
        'font-size': size.toFixed(2), class: 'ref-mark', 'data-ref': w.key
      }, textEl);
      /* Its own colour, set inline so the surrounding text's colour cannot
         reach it — a citation belongs to the reference, not to the
         sentence it sits in. */
      const rc = refColor();
      if(rc) t.setAttribute('style', `fill:${rc};`);
      /* Set as it was measured: bold and italic as the chart says, and
         otherwise the weight measureText assumes, whatever the run. */
      t.setAttribute('font-weight', refBold() ? '700' : '500');
      if(refItalic()) t.setAttribute('font-style', 'italic');
      t.textContent = refMarkText(w.key);
      if(refIndex(w.key) < 0) t.classList.add('ref-missing');
    } else if(w.type==='ruby'){
      /* A reading is two rows of runs, not two strings.
       *
         The base sits on the line and the annotation is centred over it,
         and each of them is laid out run by run — so an annotation can be
         coloured, emboldened or set in another face without the word
         underneath it changing, and the other way round. The word starts
         from the look of the run the whole unit sits in; the reading from
         its size alone (25.11). */
      const own = w.size || fontSize || NODE_FS;
      const drawRow = (runs, startX, y, scale, cls)=>{
        let cx2 = startX;
        (runs || []).forEach(t=>{
          if(t.type !== 'plain') return;
          const size = (t.size || own) * scale;
          const tw = measureText(t.text, {bold: !!t.bold, italic: !!t.italic, caps: !!t.caps,
            fontSize: t.size || own,
            family: t.font ? fontFamilyFor(t.font) : family}) * scale;
          const el2 = el('tspan', {x: cx2.toFixed(2), y: y.toFixed(2)}, textEl);
          if(cls) el2.setAttribute('class', cls);
          applyRunStyle(el2, t, true);
          el2.setAttribute('font-size', size.toFixed(2));
          el2.textContent = t.text;
          cx2 += tw;
        });
      };
      drawRow(w.baseRuns, cursorX, baselineY, 1, null);
      const annoW = runsWidth(w.annoRuns, own, family) * RUBY_SCALE;
      drawRow(w.annoRuns, cursorX + width/2 - annoW/2,
              baselineY - rubyRise(w.baseRuns, w.annoRuns, own, family), RUBY_SCALE, 'ruby-anno');
    } else {
      const t = el('tspan',{x:cursorX, y:baselineY}, textEl);
      applyRunStyle(t, w);
      t.textContent = w.text;
    }
    cursorX += width;
  });
}

// background/edge/node layers (no per-continuity labels anymore — tags
// are shown per-node in the legend/filter UI instead, see below)
const bgLayer = el('g',{id:'bgLayer'}, viewport);
// Free-standing images sent behind the arrows land here, between the grid
// and the connectors.
// The fan-fiction weave sits under everything, including the connectors.
const fanLayer = el('g',{id:'fanLayer', style:'pointer-events:none;'}, bgLayer);
/* Scenery that belongs to an entry but is not the entry: a multiversal
   hub's echo rings, a local multiverse's stack of sheets behind its front
   face. It lives BELOW the connectors, because a connector heading for the
   front face has to cross it — drawn with the entry, the sheets tinted
   every line that passed under them and the arrow looked as though it had
   stopped at the back of the stack rather than reaching the front. */
const auraLayer = el('g',{id:'auraLayer', style:'pointer-events:none;'}, bgLayer);
const backLayer = el('g',{id:'backLayer'}, viewport);
/* Arrays — the frames drawn round several entries (see 40-arrays.js).
   Over a backdrop picture, which is the back of everything, and under the
   connectors, which run in and out of them to the entries they hold. */
const arrayLayer = el('g',{id:'arrayLayer'}, viewport);
/* The light of what stands ON a connector — a split's dot, a merge's
   bead, the plate of a note or a sum's sign — picked out (the owner's
   list of 19.12): laid on the thing itself, its glow lay over the line it
   stands on, and the line looked lit where it ran into the dot. Drawn
   here, under every connector, the line runs over it (seatUnderGlows). */
const underGlowLayer = el('g',{id:'underGlowLayer', 'aria-hidden':'true', style:'pointer-events:none;'}, viewport);
const edgeLayer = el('g',{id:'edgeLayer'}, viewport);
/* The handles on the callout anchors, and nothing else.
 *
 * They were drawn with their own leaders, inside edgeLayer — where every
 * connector ALSO lays down a wide invisible path to be clickable by, and
 * the ones routed after the leader covered its dot completely: the handle
 * was there, the cursor changed nowhere, and the anchor could not be
 * picked up at all. A layer of its own, above every connector and below
 * every entry, is the only arrangement in which the order the edges
 * happen to be drawn in cannot decide whether a handle works. */
const leaderHitLayer = el('g',{id:'leaderHitLayer'}, viewport);
const nodeLayer = el('g',{id:'nodeLayer'}, viewport);
/* Arrowheads live ABOVE the entries, not with their own lines. A connector
   stops at the outermost border of the entry it points into, so on an
   entry with a second or third border ring the tip would otherwise be
   buried under those rings and the arrow would look like it stopped short.
   Drawn here, the head lands on top of the border it is pointing at. */
const arrowLayer = el('g',{id:'arrowLayer', style:'pointer-events:none;'}, viewport);
// An image set "in front" goes above even the arrowheads — that is what
// being in front means.
const frontLayer = el('g',{id:'frontLayer'}, viewport);
// Node groups live in two layers now (backdrop images sit under the
// connectors), so every lookup that used to walk nodeLayer walks both.
function qNodes(sel){
  return [...nodeLayer.querySelectorAll(sel),
          ...backLayer.querySelectorAll(sel),
          ...frontLayer.querySelectorAll(sel),
          ...arrayLayer.querySelectorAll(sel)];
}
// Connectors live in two layers as well: the lines below the entries, the
// arrowheads and the short caps that reach past a border ring above them.
function qEdges(sel){
  return [...edgeLayer.querySelectorAll(sel), ...arrowLayer.querySelectorAll(sel)];
}
function qNode(sel){
  return nodeLayer.querySelector(sel) || backLayer.querySelector(sel) || frontLayer.querySelector(sel) ||
         arrayLayer.querySelector(sel);
}

/* ---------------------------------------------------------------------
   Multi-language text tabs. A node with opts.multiLang + opts.langTabs
   keeps its usual main `label` as the default text, plus a small set of
   alternate texts (e.g. per-language translations) the viewer can switch
   between live, on-canvas, via tiny clickable "symbol" chips tucked into
   the node's top-left corner (the same corner-badge treatment as the
   n.link icon at top-right, just on the other side). Switching is purely
   an in-browser UI toggle (activeLangTab below) — it never touches the
   saved node data or triggers a relayout, so the node's box stays a fixed
   size sized to fit the TALLEST of all its texts (see hasLangTabs in the
   main node-render loop) no matter which text is currently showing.
   ------------------------------------------------------------------ */
const activeLangTab = new Map(); // node id -> 0-based index into n.langTabs, or null for the default/main label
function wrapAndMeasure(text, maxChars, lineH, fontScale, fit){
  const lines = wrapLabel(text, maxChars, fit);
  // A line carrying a sticker needs room for a glyph taller than the text.
  const slots = lines.map(l => lineH + (l.hasRuby ? RUBY_EXTRA*fontScale : 0)
                              + (l.hasSticker ? Math.max(0, stickerBox(NODE_FS*fontScale) - lineH*0.85) : 0));
  const totalH = slots.reduce((a,b)=>a+b,0);
  return { lines, slots, totalH };
}

/* The narrowest box that still holds this node's longest text in at most
   NODE_MAX_LINES lines. Walks up in small steps and measures for real
   rather than estimating from a character count, because a character
   count is exactly what gets glyph widths wrong (see wrapLabel's `fit`).
   Snapped to the grid so hand-placed and auto-sized nodes still line up. */
function autoNodeWidth(texts, fontSize, family, maxLines, maxWidth){
  const lines = maxLines || NODE_MAX_LINES;
  const cap = maxWidth || NODE_MAXW;
  const fontScale = fontSize / NODE_FS;
  const lineH = LINE_H * fontScale;
  for(let w = NODE_MINW; w < cap; w += 10){
    const fit = { maxWidth: w - NODE_PAD_X*2, fontSize, family };
    const chars = Math.max(8, Math.round((w - NODE_PAD_X*2) / (fontSize*0.55)));
    const worst = Math.max(...texts.map(t=> wrapAndMeasure(t, chars, lineH, fontScale, fit).lines.length));
    if(worst <= lines) return w;
  }
  return cap;
}
/* Measured BLOCKS, remembered.
 *
 * measureText above remembers the width of a STRING; this remembers the ink
 * box of a whole laid-out block, and it is the expensive one. Each call
 * builds the text off-canvas and asks getBBox for the result — a forced,
 * synchronous layout, taken while renderNodes is appending to the very same
 * SVG. Measured on a synthetic chain: it is 54–63% of everything a rebuild
 * costs, at exactly two calls per entry.
 *
 * Two calls per entry is not an estimate either. renderNodes measures every
 * text an entry can show in order to size the box, and then measures the
 * ACTIVE one again to centre it — with the same maxChars and the same fit,
 * both computed above and unchanged in between. So half of every render's
 * measurements were already answered during that same render, before any
 * question of remembering them across renders arises.
 *
 * WHAT THE ANSWER DEPENDS ON, which is what the key has to carry:
 *
 * The arguments, and one thing that is not among them. A citation draws as
 * the number the reference has IN REFS — refMarkText reads its position —
 * so reordering the list changes `[9]` to `[10]` and with it the width of
 * every text that cites it. That is the whole of the hidden state: a
 * sticker's box is stickerBox(fontSize), a function of the size alone, so
 * neither the picture nor the library it comes from can move anything.
 *
 * So a text carrying no citation is keyed by its arguments, and one that
 * does also carries the order of the reference keys. Nothing here is a
 * counter that a future write site can forget to bump; the key is derived
 * from the state it depends on, every time.
 *
 * Fonts are the other way answers go stale — every width changes at once
 * when a webfont lands — and that is handled where measureCache handles it,
 * by emptying both and redrawing. */
const blockCache = new Map();
const BLOCK_CACHE_MAX = 4000;
function refOrderKey(){
  /* …and how the numbers are written: (9) is not as wide as [9]. */
  let s = refStyle() + (refBold() ? 'b' : '') + (refItalic() ? 'i' : '') + '\u0001';
  for(let i = 0; i < REFS.length; i++) s += (REFS[i] && REFS[i].key) + '';
  return s;
}
function blockCacheKey(text, maxChars, lineH, fontScale, fontOpts, fit){
  const t = String(text == null ? '' : text);
  return t + '\u0000' + maxChars + '\u0000' + lineH + '\u0000' + fontScale +
    '\u0000' + ((fontOpts && fontOpts.fontSize) || '') +
    '\u0000' + ((fontOpts && fontOpts.family) || '') +
    '\u0000' + ((fit && fit.maxWidth) || '') +
    '\u0000' + ((fit && fit.fontSize) || '') +
    '\u0000' + ((fit && fit.family) || '') +
    '\u0000' + (fit && fit.noWrap ? 1 : 0) +
    '\u0000' + (t.indexOf('{{r:') < 0 ? '' : refOrderKey());
}
/* How much room a block of text actually takes, measured rather than
   estimated.
 *
 * The box used to be sized from a line count times a nominal line height
 * plus two round numbers — 16 across, 26 down — which meant the padding
 * was whatever those numbers happened to leave over. On ordinary text that
 * was a lot; on a line carrying a large glyph, an annotation over a
 * reading, or a letter with a descender it could be too little, and the
 * ink ran into the border. Neither is a padding anyone chose.
 *
 * So the text is laid out off-canvas first and its ink box asked for. What
 * comes back already accounts for the ascenders of the tallest run and the
 * tails of the lowest, and the border is then set a fixed small distance
 * outside it. Make a character bigger or give it a descender and the box
 * follows, because the thing being measured has changed. */
function measureTextBlock(text, maxChars, lineH, fontScale, fontOpts, fit){
  const key = blockCacheKey(text, maxChars, lineH, fontScale, fontOpts, fit);
  const hit = blockCache.get(key);
  // A fresh object every time. Nothing currently writes to what this hands
  // back, and a shared one would make the first thing that did so rewrite
  // the remembered answer for every entry that shares it.
  if(hit) return {width: hit.width, height: hit.height, mid: hit.mid, midX: hit.midX};
  Array.from(measureBlockG.childNodes).forEach(c=>{
    if(c !== measureBlockText) measureBlockG.removeChild(c);
  });
  /* Set in the same face and size the entry will be drawn in. Without
     this the measuring element inherited the document's own 16px default,
     and every box was sized for text a third larger than the text it was
     going to hold. */
  const fs = (fontOpts && fontOpts.fontSize) || NODE_FS;
  const fam = (fontOpts && fontOpts.family) || "'IBM Plex Sans',sans-serif";
  measureBlockText.setAttribute('font-size', fs);
  measureBlockText.setAttribute('font-weight', '500');
  measureBlockText.style.fontFamily = fam;
  measureBlockText.style.textAnchor = 'start';
  /* Measured centred whatever side it is set to: the ink this hands back
     is how much room the words take, and where their middle is on the
     centred lines — the box is sized from the one, and the side is
     found from the room (layoutLine), not from where the ink was. */
  const plainOpts = fontOpts && fontOpts.align ? {fontSize: fontOpts.fontSize, family: fontOpts.family} : fontOpts;
  renderNodeText(measureBlockText, text, 0, 0, maxChars, lineH, fontScale, plainOpts, fit);
  let bb = inkBoxOf(measureBlockText,
                    Array.from(measureBlockG.childNodes).filter(c=> c !== measureBlockText));
  if(!bb){
    try{ bb = measureBlockG.getBBox(); }
    catch(e){ bb = null; }
  }
  if(!bb || !Number.isFinite(bb.width) || !Number.isFinite(bb.height)){
    // No layout available (a detached document, a test harness): fall back
    // to the arithmetic this replaced, so nothing collapses to nothing.
    // Deliberately NOT remembered: this is what the page says when it
    // cannot measure, not what the text measures, and caching it would
    // keep answering with it after layout became available again.
    const m = wrapAndMeasure(text, maxChars, lineH, fontScale, fit);
    return {width: 0, height: m.totalH, mid: 0, midX: 0};
  }
  /* Where the middle of the ink ended up, measured from the point the
     block was laid out on. It is not zero: a line of type has more above
     its baseline than below, and a reading or a tall glyph pulls it
     further off. Handing this back lets the drawing centre the INK on the
     box rather than the line grid, which is what stops a word with a
     descender sitting high in its border. */
  /* …and the same across. The words are centred on their ADVANCES, and
     a glyph's ink starts and stops a little inside or outside of those —
     an italic leans out on the right, a "j" hooks back on the left. With
     a pixel of room either side, that difference is the whole margin. */
  const out = {width: bb.width, height: bb.height, mid: bb.y + bb.height/2,
               midX: bb.x + bb.width/2};
  // Dropped wholesale past a sane size rather than evicted one at a time,
  // for the reason measureCache is: the only way an entry here goes stale
  // is the webfonts landing, which invalidates every one of them at once.
  if(blockCache.size >= BLOCK_CACHE_MAX) blockCache.clear();
  blockCache.set(key, out);
  return {width: out.width, height: out.height, mid: out.mid, midX: out.midX};
}
function textForActive(n, activeIdx){
  if(activeIdx===null || activeIdx===undefined || !n.langTabs) return n.label;
  const t = n.langTabs[activeIdx];
  return t ? t.text : n.label;
}
// (Re)lays out one node's <text> element for whichever text is currently
// active, vertically centered on textAreaCenterY (the center of the
// node's fixed text area, i.e. excluding any reserved symbol-chip strip).
// Reused both for the initial render and for every live tab switch.
function renderNodeText(txtEl, text, textAreaCenterY, centerX, maxChars, lineH, fontScale, fontOpts, fit){
  while(txtEl.firstChild) txtEl.removeChild(txtEl.firstChild);
  const { lines, slots, totalH } = wrapAndMeasure(text, maxChars, lineH, fontScale, fit);
  const centerOffset = (totalH - lineH)/2;
  /* Half the cap height, so the block sits centred on the point it was
     given. It used to be a flat +4, tuned for an entry's 11.5px text — on
     the 8.5px text of a connector's note that pushed the line low in its
     plate, which is what made a comment look badly aligned in its box. */
  const capNudge = ((fontOpts && fontOpts.fontSize) || NODE_FS) * 0.35;
  let baselineY = textAreaCenterY - centerOffset + capNudge;
  lines.forEach((line,i)=>{
    if(i>0){ baselineY += slots[i]; }
    layoutLine(txtEl, line.words, centerX, baselineY, fontOpts);
  });
  paintUnderlines(txtEl);
}
/* Rules under the words, drawn rather than decorated.
 *
 * One line per underlined run, measured off the run itself once it has
 * been laid out — start and end of the glyphs, and the baseline they sit
 * on — so it is exactly as long as the words are and follows them through
 * wrapping, rotation and every font size. The five kinds of line the
 * markup offers are drawn here rather than named to the browser: solid and
 * double as strokes, dashed and dotted through a dash pattern, wavy as a
 * small sine along the run.
 *
 * The lines go in beside the text rather than inside it, because <text>
 * may hold only text — so they are appended to whatever the text itself
 * hangs in, immediately after it. */
function paintUnderlines(txtEl){
  if(!txtEl) return;
  const host = txtEl.parentNode;
  if(!host) return;
  /* Almost no text on a chart is underlined, and this runs for every piece
     of text on every render — so the cheapest possible question is asked
     first, and a text with no rules in it and none left over from a
     previous pass costs one querySelector that stops at the first match. */
  const runs = [...txtEl.querySelectorAll('tspan[data-ul]')];
  if(!runs.length && !txtEl.dataset.ulKey) return;
  // Whatever an earlier pass over this same text element left behind.
  [...host.querySelectorAll(':scope > .text-underline')].forEach(e=>{
    if(e.dataset.forText === (txtEl.dataset.ulKey || '')) e.remove();
  });
  if(!runs.length) return;
  /* Named by its place among the texts of what it hangs in, which is all
     the name has to tell apart. It was a number counted up over the whole
     page, so the same entry drawn twice came out with a different name
     each time, and an entry with a rule in its words never matched the
     drawing it already had and was drawn afresh on every edit anywhere
     on the chart (drawOrKeep; code 1, 2.11). */
  const key = txtEl.dataset.ulKey ||
    (txtEl.dataset.ulKey = 'ul' + Array.prototype.filter.call(host.children, c=> c.tagName === 'text').indexOf(txtEl));
  /* Measured first and drawn after, so runs that meet are drawn as ONE
     line: a rule along "Beast Wars:" is three runs now that the space
     between the words carries it (see layoutLine), and three dashed or
     wavy lines end to end each start their pattern afresh at the joins. */
  const segs = [];
  runs.forEach(run=>{
    const n = (run.textContent || '').length;
    if(!n) return;
    let a, b, size;
    try{
      a = run.getStartPositionOfChar(0);
      b = run.getEndPositionOfChar(n - 1);
      size = parseFloat(getComputedStyle(run).fontSize) || NODE_FS;
    }catch(e){ return; }
    if(!a || !b || Math.abs(b.x - a.x) < 0.4) return;
    const w = Math.max(0.7, size * 0.055);
    const seg = {a: a.x, b: b.x, y: a.y + size * 0.14 + w/2, w, size,
                 ink: run.getAttribute('data-ul-color') || getComputedStyle(run).fill || 'currentColor',
                 kind: run.getAttribute('data-ul') || 'solid'};
    const last = segs[segs.length - 1];
    if(last && last.kind === seg.kind && last.ink === seg.ink && Math.abs(last.y - seg.y) < 0.05 &&
       Math.abs(last.w - seg.w) < 0.01 && Math.abs(seg.a - last.b) < 0.75){
      last.b = Math.max(last.b, seg.b);
      return;
    }
    segs.push(seg);
  });
  segs.forEach(({a: ax, b: bx, y, w, size, ink, kind})=>{
    /* The width goes in an inline STYLE, not an attribute: the rule that
       gives every shape inside an entry its border weight — and the
       thicker one a selected entry gets — would otherwise win over it,
       and a wavy underline would come out as thick as a border. */
    const put = (attrs)=>{
      const e = el(kind === 'wavy' ? 'path' : 'line',
        Object.assign({class:'text-underline', stroke:ink,
                       style:`fill:none;stroke-width:${w.toFixed(2)};`}, attrs), host);
      e.dataset.forText = key;
      shareTextClip(txtEl, e);
      return e;
    };
    if(kind === 'wavy'){
      const amp = Math.max(0.6, size * 0.05), step = Math.max(2, size * 0.22);
      let d = `M${ax.toFixed(2)},${y.toFixed(2)}`;
      for(let x = ax, k = 0; x < bx; x += step, k++){
        const nx = Math.min(bx, x + step);
        d += ` Q${(x + step/2).toFixed(2)},${(y + (k % 2 ? amp : -amp)).toFixed(2)} ${nx.toFixed(2)},${y.toFixed(2)}`;
      }
      put({d});
      return;
    }
    const dash = kind === 'dashed' ? `${(w*3).toFixed(2)} ${(w*2.4).toFixed(2)}`
               : kind === 'dotted' ? `${w.toFixed(2)} ${(w*1.8).toFixed(2)}`
               : null;
    const base = {x1:ax.toFixed(2), x2:bx.toFixed(2)};
    const rows = kind === 'double' ? [y, y + w*2.2] : [y];
    rows.forEach(ry=>{
      const attrs = Object.assign({}, base, {y1:ry.toFixed(2), y2:ry.toFixed(2)});
      if(dash) attrs['stroke-dasharray'] = dash;
      if(kind === 'dotted') attrs['stroke-linecap'] = 'round';
      put(attrs);
    });
  });
}
/* What is drawn BESIDE a text is cut where the text is cut.
 *
 * A label too long for its box is clipped at the border (see clipText in
 * renderNodes) — but the clip is on the <text>, and an underline or an
 * inline sticker cannot live inside a <text>, so they are its siblings and
 * the clip never reached them. The words stopped at the border and their
 * underline ran on across the chart. Whatever window the text is seen
 * through, the things drawn alongside it are seen through the same one. */
function shareTextClip(txtEl, elm){
  if(!txtEl || !elm) return;
  const clip = txtEl.getAttribute('clip-path');
  if(clip) elm.setAttribute('clip-path', clip);
}


/* An id for something in <defs>, made from an entry's id.
 *
 * It used to be `prefix + id.replace(/[^a-zA-Z0-9_-]/g,'_')`, which is not a
 * function that can be inverted and not one that is injective either: two
 * entries whose ids differ only in the characters being replaced — "Ark 2"
 * and "Ark.2", or the same name written in two scripts — came out as the
 * same string, so the second one's clip path overwrote the first's and one
 * entry was clipped by the other's mask. Nothing warned, because an id
 * collision inside <defs> is legal SVG: the last one simply wins.
 *
 * The readable part is kept, because a definition you cannot recognise in
 * the inspector is a definition you cannot debug, and a short hash of the
 * ORIGINAL id is appended, which is what makes it injective in practice. */
function defId(prefix, raw){
  const s = String(raw);
  let h = 0;
  for(let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
  return prefix + s.replace(/[^a-zA-Z0-9_-]/g, '_') + '-' + (h >>> 0).toString(36);
}
