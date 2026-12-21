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

// Off-canvas <text> for real per-font advance widths, so styled runs and ruby
// line up.
/* Line spacing, a little over 1.1 of the type. A reading adds RUBY_EXTRA and
   stands RUBY_PAD over its word's tallest letter (rubyRise). Lines reserve the
   worst case, so height does not depend on the letters. */
const NODE_FS = 11.5, RUBY_FS = 7.5, LINE_H = 12.8, RUBY_PAD = 1.5;
const RUBY_EXTRA = Math.max(0, NODE_FS * 0.75 + RUBY_PAD + RUBY_FS * 0.21 + RUBY_FS * 0.72 - NODE_FS * 0.72);
/* A reading is sized against the run it sits in. */
const RUBY_SCALE = RUBY_FS / NODE_FS;
/* Every look a run carries, on one tspan. Face and colour share one style
   attribute: the `.node text{}` rule beats presentation attributes, and setting
   .style piecemeal rewrote colours to rgb(). */
function applyRunStyle(t, w, skipSize){
  if(w.bold) t.setAttribute('font-weight','700');
  if(w.italic) t.setAttribute('font-style','italic');
  if(!skipSize && w.size) t.setAttribute('font-size', w.size);
  const bits = [];
  if(w.font) bits.push('font-family:' + fontFamilyFor(w.font));
  if(w.color) bits.push('fill:' + w.color);
  if(w.caps) bits.push('font-variant:small-caps');
  /* Lines through the words are a text decoration. */
  /* Underlines are drawn, not decorated: Chrome's skip-ink cannot be turned off
     on SVG text (see paintUnderlines). */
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

// Google Fonts an entry may use. Key is opts.font; the stack must go in a
// style, since an attribute loses to `.node text{}`.
/* `web` is fetched the first time an entry uses that face (askForFace). */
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
/* …then the chart's own faces (SETTINGS.fonts, {key, name, src} in media/).
   Rebuilt whenever SETTINGS.fonts is a new array, so every list of faces asks
   fontOptions(). */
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
/* A face's family on the page: its name made safe, plus its key when two share
   a name. */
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
/* An own face is handed to the page the first time something uses it; what was
   measured before it lands is measured again. */
function giveOwnFace(opt){
  const had = userFaces.get(opt.face);
  if(had && had.src === opt.src) return;
  if(!document.fonts || typeof FontFace === 'undefined') return;
  if(had) try{ document.fonts.delete(had.face); }catch(e){}
  let face;
  try{ face = new FontFace(opt.face, `url("${shownSrc(opt.src)}")`, {display: 'swap'}); }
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
/* A whole block laid out off-canvas as it will be drawn, so its real ink can be
   measured. */
const measureBlockG = el('g', {visibility:'hidden'}, svg);
/* The measuring text draws its underlines too: they are ink (see inkBoxOf). */
const measureBlockText = el('text', {x:0, y:0}, measureBlockG);
/* Where a text's ink reaches: getBBox gives the em box, so each run's glyphs
   are measured on a canvas at their laid-out position; underlines and stickers
   by their own boxes. Null when there is no layout. */
const inkCtx = (()=>{
  try{ return document.createElement('canvas').getContext('2d'); }
  catch(e){ return null; }
})();
/* How far a run's letters reach above and below the baseline, per face;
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
/* A reading's baseline above its word: the word's tallest letter, RUBY_PAD, and
   the reading's depth. */
function rubyRise(baseRuns, annoRuns, own, family){
  const reach = (runs, scale, side)=> Math.max(0, ...(runs || []).filter(t=> t.type === 'plain' && t.text).map(t=>
    inkReach(t.text, {bold: !!t.bold, italic: !!t.italic, caps: !!t.caps, fontSize: (t.size || own) * scale,
                      family: t.font ? fontFamilyFor(t.font) : family})[side]));
  /* The reading's depth comes from its size, so readings on a line share a
     height. */
  const anno = Math.max(own * RUBY_SCALE, ...(annoRuns || []).filter(t=> t.type === 'plain' && t.text)
    .map(t=> (t.size || own) * RUBY_SCALE));
  return reach(baseRuns, 1, 'up') + RUBY_PAD * own / NODE_FS + anno * 0.21;
}
/* Measured 64× larger: Chromium rounds ink boxes to whole device pixels, which
   differs by screen density. */
const INK_SCALE = 64;
/* A run's computed face, cached by the attributes that style it (not the ones
   that place it): asking during a redraw forced full layouts. `atAttrs`: the
   first letter stands where x/y say. */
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
  /* Small capitals are measured as the canvas's small-caps variant. */
  face.caps = /small-caps/.test(cs.fontVariantCaps || cs.fontVariant || '');
  face.font = `${face.style} ${face.caps ? 'small-caps ' : ''}${face.weight} ${face.size * INK_SCALE}px ${face.family}`;
  if(faceCache.size >= MEASURE_CACHE_MAX) faceCache.clear();
  faceCache.set(key, face);
  return face;
}
/* Where a run's first letter stands, from its attributes (rounded to single
   precision as the layout does) or from the layout. */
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
/* Measured string widths, cached: measuring forces layout and the same few
   strings are asked thousands of times. Dropped wholesale past a size; cleared
   when web fonts land. */
const measureCache = new Map();
const MEASURE_CACHE_MAX = 6000;
/* `caps` measures in small capitals, which are wider. */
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
/* The gap between words: a lone space measures 0 in SVG, so it is measured as
   what it adds between two letters. */
function measureSpace(opts){
  const w = measureText('a a', opts) - measureText('aa', opts);
  return w > 0 ? w : 3;
}
/* When fonts land, every cached width is wrong at once: empty the caches and
   redraw. */
function fontsLanded(){
  if(!widthsMoved()) return;
  measureCache.clear();
  inkReachCache.clear();
  noteAlongCache.clear();
  /* The block cache too, cleared here together. */
  blockCache.clear();
  if(nodes && nodes.size) rebuildChart();
}
/* Whether a cached width would now differ: `ready` and `loadingdone` also fire
   for faces the chart never uses, so each remembered width is re-asked and only
   a difference triggers a redraw (tools/bench-boot.js). */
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
/* A face can arrive later (a subset fetched for new letters); each
   `loadingdone` is checked, a burst as one redraw. */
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
// Lays out one wrapped line, each word at its measured width so readings centre
// over their base.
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
  // Glued fragments have no gap before them.
  const gaps = words.map((w,i)=> (i===0 || w.glue) ? 0 : SPACE_W);
  const lineWidth = widths.reduce((a,b)=>a+b,0) + gaps.reduce((a,b)=>a+b,0);
  let cursorX = centerX - lineWidth/2;
  /* Left or right alignment within the box's room, less its inset. */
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
      /* A sticker is an <image> beside the <text>, at the place the layout
         reserved for it. */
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
      /* Only the citation mark takes the pointer; the rest of the text stays
         inert so it drags its entry. */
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
      /* A reading is two rows of runs: the base on the line, the annotation
         centred over it, each styled on its own. */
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
// Free pictures sent behind the arrows; the fan-fiction weave under everything.
const fanLayer = el('g',{id:'fanLayer', style:'pointer-events:none;'}, bgLayer);
/* An entry's scenery (hub echo, stack sheets), under the connectors so lines
   reach the front face. */
const auraLayer = el('g',{id:'auraLayer', style:'pointer-events:none;'}, bgLayer);
const backLayer = el('g',{id:'backLayer'}, viewport);
/* Arrays (40-arrays.js): over the backdrop, under the connectors. */
const arrayLayer = el('g',{id:'arrayLayer'}, viewport);
/* The light of what stands on a connector (split dot, merge bead, note plate),
   under every line (seatUnderGlows). */
const underGlowLayer = el('g',{id:'underGlowLayer', 'aria-hidden':'true', style:'pointer-events:none;'}, viewport);
const edgeLayer = el('g',{id:'edgeLayer'}, viewport);
/* Callout anchor handles, above every connector's hit path and below every
   entry, so drawing order cannot hide them. */
const leaderHitLayer = el('g',{id:'leaderHitLayer'}, viewport);
const nodeLayer = el('g',{id:'nodeLayer'}, viewport);
/* Arrowheads above the entries, so a head lands on an outer border ring instead
   of under it. */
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

/* Language tabs: alternate texts switched live by chips in the entry's top-left
   corner. Switching never touches the data or the layout; the box fits the
   tallest text. */
const activeLangTab = new Map(); // node id -> 0-based index into n.langTabs, or null for the default/main label
function wrapAndMeasure(text, maxChars, lineH, fontScale, fit){
  const lines = wrapLabel(text, maxChars, fit);
  // A line carrying a sticker needs room for a glyph taller than the text.
  const slots = lines.map(l => lineH + (l.hasRuby ? RUBY_EXTRA*fontScale : 0)
                              + (l.hasSticker ? Math.max(0, stickerBox(NODE_FS*fontScale) - lineH*0.85) : 0));
  const totalH = slots.reduce((a,b)=>a+b,0);
  return { lines, slots, totalH };
}

/* The narrowest grid-snapped box that holds the longest text in NODE_MAX_LINES
   lines, measured, not estimated. */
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
/* Measured blocks, cached by their arguments: measuring is most of a rebuild,
   and each entry was measured twice per render. A citation's width depends on
   REFS order, so texts that cite carry the key order too. Cleared when fonts
   land. */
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
/* A block's real ink box, measured off-canvas; the border is set a fixed
   distance outside it. */
function measureTextBlock(text, maxChars, lineH, fontScale, fontOpts, fit){
  const key = blockCacheKey(text, maxChars, lineH, fontScale, fontOpts, fit);
  const hit = blockCache.get(key);
  // A fresh object, so no caller can rewrite the cached answer.
  if(hit) return {width: hit.width, height: hit.height, mid: hit.mid, midX: hit.midX};
  Array.from(measureBlockG.childNodes).forEach(c=>{
    if(c !== measureBlockText) measureBlockG.removeChild(c);
  });
  /* Measured in the face and size it will be drawn in. */
  const fs = (fontOpts && fontOpts.fontSize) || NODE_FS;
  const fam = (fontOpts && fontOpts.family) || "'IBM Plex Sans',sans-serif";
  measureBlockText.setAttribute('font-size', fs);
  measureBlockText.setAttribute('font-weight', '500');
  measureBlockText.style.fontFamily = fam;
  measureBlockText.style.textAnchor = 'start';
  /* Measured centred: the box comes from the size, the side from layoutLine. */
  const plainOpts = fontOpts && fontOpts.align ? {fontSize: fontOpts.fontSize, family: fontOpts.family} : fontOpts;
  renderNodeText(measureBlockText, text, 0, 0, maxChars, lineH, fontScale, plainOpts, fit);
  let bb = inkBoxOf(measureBlockText,
                    Array.from(measureBlockG.childNodes).filter(c=> c !== measureBlockText));
  if(!bb){
    try{ bb = measureBlockG.getBBox(); }
    catch(e){ bb = null; }
  }
  if(!bb || !Number.isFinite(bb.width) || !Number.isFinite(bb.height)){
    // No layout available: the old arithmetic, not cached.
    const m = wrapAndMeasure(text, maxChars, lineH, fontScale, fit);
    return {width: 0, height: m.totalH, mid: 0, midX: 0};
  }
  /* Where the ink's middle is relative to the layout point, so the drawing
     centres the ink, not the line grid. */
  /* …and across: glyph ink differs from advances (italics, a j's hook). */
  const out = {width: bb.width, height: bb.height, mid: bb.y + bb.height/2,
               midX: bb.x + bb.width/2};
  // Dropped wholesale past a size, as measureCache is.
  if(blockCache.size >= BLOCK_CACHE_MAX) blockCache.clear();
  blockCache.set(key, out);
  return {width: out.width, height: out.height, mid: out.mid, midX: out.midX};
}
function textForActive(n, activeIdx){
  if(activeIdx===null || activeIdx===undefined || !n.langTabs) return n.label;
  const t = n.langTabs[activeIdx];
  return t ? t.text : n.label;
}
// (Re)lays out a node's <text> for its active text, centred in its text area.
// Used for renders and tab switches.
function renderNodeText(txtEl, text, textAreaCenterY, centerX, maxChars, lineH, fontScale, fontOpts, fit){
  while(txtEl.firstChild) txtEl.removeChild(txtEl.firstChild);
  const { lines, slots, totalH } = wrapAndMeasure(text, maxChars, lineH, fontScale, fit);
  const centerOffset = (totalH - lineH)/2;
  /* Half the cap height, so the block centres on its point at any size. */
  const capNudge = ((fontOpts && fontOpts.fontSize) || NODE_FS) * 0.35;
  let baselineY = textAreaCenterY - centerOffset + capNudge;
  lines.forEach((line,i)=>{
    if(i>0){ baselineY += slots[i]; }
    layoutLine(txtEl, line.words, centerX, baselineY, fontOpts);
  });
  paintUnderlines(txtEl);
}
/* Underlines drawn as paths from each laid-out run (start, end, baseline), in
   five kinds; appended beside the text, since <text> holds only text. */
function paintUnderlines(txtEl){
  if(!txtEl) return;
  const host = txtEl.parentNode;
  if(!host) return;
  /* Cheapest check first: most texts have no rules. */
  const runs = [...txtEl.querySelectorAll('tspan[data-ul]')];
  if(!runs.length && !txtEl.dataset.ulKey) return;
  // Whatever an earlier pass over this same text element left behind.
  [...host.querySelectorAll(':scope > .text-underline')].forEach(e=>{
    if(e.dataset.forText === (txtEl.dataset.ulKey || '')) e.remove();
  });
  if(!runs.length) return;
  /* Named by place among its host's texts, so a redraw matches the kept drawing
     (drawOrKeep). */
  const key = txtEl.dataset.ulKey ||
    (txtEl.dataset.ulKey = 'ul' + Array.prototype.filter.call(host.children, c=> c.tagName === 'text').indexOf(txtEl));
  /* Measured first, then adjoining runs are drawn as one line so patterns run
     on. */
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
    /* Width in an inline style, or the entry's border-weight rule wins. */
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
/* Siblings drawn beside a text (underlines, stickers) share its clip. */
function shareTextClip(txtEl, elm){
  if(!txtEl || !elm) return;
  const clip = txtEl.getAttribute('clip-path');
  if(clip) elm.setAttribute('clip-path', clip);
}


/* An id in <defs> from an entry id: the readable part plus a short hash of the
   original, so ids that differ only in replaced characters never collide. */
function defId(prefix, raw){
  const s = String(raw);
  let h = 0;
  for(let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
  return prefix + s.replace(/[^a-zA-Z0-9_-]/g, '_') + '-' + (h >>> 0).toString(36);
}
