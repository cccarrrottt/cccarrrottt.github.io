/* Inline label markup (**bold**, *italic*, [[base|ruby]], {{…}} wrappers) and
   the wrapper built on it. A wrap unit is a word; a ruby unit never splits. */
// {{#hex|text}} colours a run of text. The braces are doubled so a lone
// brace in ordinary prose is never mistaken for markup.
/* A reference is {{r:key}}, never a typed "[3]" (fiction is full of bracketed
   numbers). The number is rendered from the reference's place in the list, so
   reordering renumbers every mark. */
/* `opts.media` keeps embedded figures; by default they are dropped, since every
   other reader (measure, draw, search, plain text) wants text only. */
function tokenizeLabel(label, opts){
  const out = [];
  parseMarkupInto(String(label === null || label === undefined ? '' : label), {}, out);
  const runs = (opts && opts.media) ? out : out.filter(t=> t.type !== 'media');
  return (opts && opts.blocks) ? runs : flattenNoteBlocks(runs);
}
/* A note's lists and dividers: a line may start with {{ul}} or {{ol}}, or be
   {{hr:style|title}}. Only the editor and the full note draw them as blocks
   (`opts.blocks`); elsewhere an item is its bullet or number as typed and a
   divider a rule with its title. Items number on from the item above; any other
   line restarts the count. */
function flattenNoteBlocks(runs){
  if(!runs.some(t=> t.type === 'li' || t.type === 'rule')) return runs;
  const RULE_TEXT = {solid:'\u2500', dashed:'\u254C', dotted:'\u2508', double:'\u2550', wavy:'\u223F'};
  const out = [];
  let n = 0, lineIsItem = false;
  runs.forEach(t=>{
    if(t.type === 'li'){
      if(t.list === 'ol'){ n += 1; lineIsItem = true; out.push({type:'plain', text: n + '. '}); }
      else out.push({type:'plain', text:'\u2022 '});
      return;
    }
    if(t.type === 'rule'){
      const bit = RULE_TEXT[t.line] || RULE_TEXT.solid;
      out.push({type:'plain', text: t.title ? bit.repeat(2) + ' ' + t.title + ' ' + bit.repeat(2) : bit.repeat(6)});
      return;
    }
    if(t.type === 'plain' && t.text && t.text.indexOf('\n') >= 0){
      for(let k = 0; k < t.text.split('\n').length - 1; k++){ if(!lineIsItem) n = 0; lineIsItem = false; }
    }
    out.push(t);
  });
  return out;
}
/* Where the closing `}}` of a wrapper is, counting nested ones. */
function matchWrapEnd(src, from){
  let depth = 0;
  for(let i = from; i < src.length - 1; i++){
    if(src[i] === '\\'){ i++; continue; }
    if(src[i] === '{' && src[i+1] === '{'){ depth++; i++; continue; }
    if(src[i] === '}' && src[i+1] === '}'){
      if(depth === 0) return i;
      depth--; i++;
    }
  }
  return -1;
}
/* Where the next run of at least `len` asterisks starts, skipping escaped
   ones and anything inside a `{{…}}` wrapper. */
function matchStarRun(src, from, len){
  for(let i = from; i < src.length; i++){
    if(src[i] === '\\'){ i++; continue; }
    if(src[i] === '{' && src[i+1] === '{'){
      const e = matchWrapEnd(src, i + 2);
      if(e < 0) return -1;
      i = e + 1; continue;
    }
    /* A reading is stepped over whole: asterisks inside it are not the close of
       an outer bold run. */
    if(src[i] === '[' && src[i+1] === '['){
      const bar = rubySplit(src, i + 2);
      const end = bar >= 0 ? rubyEnd(src, bar + 1) : -1;
      if(end >= 0){ i = end + 1; continue; }
    }
    if(src[i] !== '*') continue;
    let run = 0;
    while(src[i + run] === '*') run++;
    if(run >= len) return i;
    i += run - 1;
  }
  return -1;
}
/* The markup parsed as a tree and flattened into runs that carry every style at
   once, so bold+italic (***x***) and nested wrappers work. A run of asterisks
   is read by length; a wrapper's body is found by matching braces. A backslash
   escapes the next character. */
/* Lines under or through text. Browsers have five decoration styles and no
   dash-dot, so the connector's ─· maps to a double rule. Keys are part of the
   saved format. */
const LINE_STYLES = {
  solid:  {label:'\u2500\u2500', css:'solid'},
  dashed: {label:'\u254C\u254C', css:'dashed'},
  dotted: {label:'\u2508\u2508', css:'dotted'},
  double: {label:'\u2550\u2550', css:'double'},
  wavy:   {label:'\u223F',        css:'wavy'}
};
/* Finds a reading's `|` and `]]` by scanning, so a {{…}} wrapper inside a half
   does not end it early. Escapes are honoured. */
function rubySplit(src, from){
  for(let i = from; i < src.length; i++){
    if(src[i] === '\\'){ i++; continue; }
    if(src[i] === '{' && src[i+1] === '{'){
      const e = matchWrapEnd(src, i + 2);
      if(e < 0) return -1;
      i = e + 1; continue;
    }
    if(src[i] === ']') return -1;
    if(src[i] === '|') return i;
  }
  return -1;
}
function rubyEnd(src, from){
  for(let i = from; i < src.length - 1; i++){
    if(src[i] === '\\'){ i++; continue; }
    if(src[i] === '{' && src[i+1] === '{'){
      const e = matchWrapEnd(src, i + 2);
      if(e < 0) return -1;
      i = e + 1; continue;
    }
    if(src[i] === ']' && src[i+1] === ']') return i;
  }
  return -1;
}
// The words a run list says, with nothing of how they are set.
function runsText(runs){
  return (runs || []).map(t=> t.type === 'plain' ? t.text
    : t.type === 'ruby' ? t.base : '').join('');
}
function parseMarkupInto(src, st, out){
  let i = 0, buf = '';
  const flush = ()=>{
    if(!buf) return;
    out.push(Object.assign({type:'plain', text:buf}, st));
    buf = '';
  };
  while(i < src.length){
    const ch = src[i];
    if(ch === '\\' && i + 1 < src.length){ buf += src[i+1]; i += 2; continue; }
    if(ch === '{' && src[i+1] === '{'){
      /* A figure's width as a percentage of its column: `{{m:key@60}}`, the
         same in a drawer, an export or any window. */
      const atomic = /^\{\{([srm]):([A-Za-z0-9_-]+)(?:@(\d{1,3}))?\}\}/.exec(src.slice(i));
      if(atomic){
        flush();
        const kind = {s:'sticker', r:'ref', m:'media'}[atomic[1]];
        const tok = Object.assign({type: kind, key: atomic[2]}, st);
        if(kind === 'media' && atomic[3]) tok.w = clampFigureWidth(+atomic[3]);
        out.push(tok);
        i += atomic[0].length;
        continue;
      }
      /* A note's line marks (see flattenNoteBlocks). A divider's title is
         written escaped. */
      const item = /^\{\{(ul|ol)\}\}/.exec(src.slice(i));
      if(item){
        flush();
        out.push({type:'li', list:item[1]});
        i += item[0].length;
        continue;
      }
      const rule = /^\{\{hr:([a-z]+)(?:\|((?:\\[\s\S]|[^\\}])*))?\}\}/.exec(src.slice(i));
      if(rule){
        flush();
        out.push({type:'rule', line: LINE_STYLES[rule[1]] ? rule[1] : 'solid',
                  title: (rule[2] || '').replace(/\\([\s\S])/g, '$1')});
        i += rule[0].length;
        continue;
      }
      const head = /^\{\{(#[0-9a-fA-F]{3,8}|f:[A-Za-z0-9_-]+|z:\d{1,2}(?:\.\d)?|[ut]:[a-z]+|c)\|/.exec(src.slice(i));
      if(head){
        const bodyAt = i + head[0].length;
        const endAt = matchWrapEnd(src, bodyAt);
        if(endAt >= 0){
          flush();
          const tag = head[1];
          const next = Object.assign({}, st);
          if(tag[0] === '#') next.color = tag;
          else if(tag[0] === 'f') next.font = tag.slice(2);
          else if(tag[0] === 'z') next.size = +tag.slice(2);
          // Small capitals (the owner's list of 29.11, evening).
          else if(tag === 'c') next.caps = true;
          // A line UNDER the words or THROUGH them, in one of the same
          // kinds of line a connector can be drawn in. See LINE_STYLES.
          else if(tag[0] === 'u') next.under = LINE_STYLES[tag.slice(2)] ? tag.slice(2) : 'solid';
          else next.strike = LINE_STYLES[tag.slice(2)] ? tag.slice(2) : 'solid';
          parseMarkupInto(src.slice(bodyAt, endAt), next, out);
          i = endAt + 2;
          continue;
        }
      }
      buf += ch; i++; continue;
    }
    if(ch === '[' && src[i+1] === '['){
      /* Each half of a reading is parsed as markup of its own; scanned because
         a half may hold wrappers. */
      const bar = rubySplit(src, i + 2);
      if(bar >= 0){
        const end = rubyEnd(src, bar + 1);
        if(end >= 0){
          flush();
          const baseRuns = [], annoRuns = [];
          parseMarkupInto(src.slice(i + 2, bar), Object.assign({}, st), baseRuns);
          /* The reading starts plain but for the size of the run it sits in. */
          parseMarkupInto(src.slice(bar + 1, end), st.size ? {size: st.size} : {}, annoRuns);
          out.push(Object.assign({type:'ruby',
            base: runsText(baseRuns), anno: runsText(annoRuns),
            baseRuns, annoRuns}, st));
          i = end + 2;
          continue;
        }
      }
    }
    if(ch === '*'){
      let run = 0;
      while(src[i + run] === '*') run++;
      const use = Math.min(run, 3);
      const closeAt = matchStarRun(src, i + use, use);
      if(closeAt >= 0){
        flush();
        const next = Object.assign({}, st);
        if(use >= 2) next.bold = true;
        if(use === 1 || use === 3) next.italic = true;
        parseMarkupInto(src.slice(i + use, closeAt), next, out);
        i = closeAt + use;
        continue;
      }
    }
    buf += ch; i++;
  }
  flush();
}
/* The inverse: text escaped so nothing in it reads as markup. */
function escapeMarkup(text){
  /* One backslash per brace: escaping `}}` as a pair breaks on runs of three or
     more. */
  return String(text)
    .replace(/\\/g, '\\\\')
    .replace(/\*/g, '\\*')
    .replace(/([{}])/g, '\\$1')
    .replace(/\[\[/g, '\\[[');
}
/* Splits text into wrap units, marking with `glue` those written with no space
   before (a citation flush against its word, a sticker mid-word). */
function expandForWrap(tokens){
  const words = [];
  let glue = false;   // the next unit continues the previous one
  /* A pending line break, carried to the first word after the newline even
     across runs. */
  let brk = false;
  /* The run the last space was written in: the next word carries the space's
     look, so underlines run across the gap (layoutLine). */
  let gapRun = null;
  const push = w=>{
    const gap = glue || !words.length ? null : gapRun;
    words.push(Object.assign(w, {glue: glue && words.length > 0, br: brk},
                             gap && (gap.under || gap.strike) ? {gap: {under: gap.under, strike: gap.strike,
                                                                      color: gap.color, size: gap.size}} : {}));
    brk = false;
    glue = true;
    gapRun = null;
  };
  tokens.forEach(tok=>{
    /* A ruby, a sticker and a reference mark are each one unit; a reference
       must never break. */
    if(tok.type==='ruby' || tok.type==='sticker' || tok.type==='ref'){
      push(Object.assign({}, tok));
      return;
    }
    /* A newline breaks the line; it is carried on the first word after it. */
    const text = tok.text || '';
    text.split('\n').forEach((chunk, ci)=>{
      if(ci > 0){ brk = true; glue = false; }
      chunk.split(' ').forEach((w, i)=>{
        if(i > 0) gapRun = tok;
        // An empty fragment IS the space: it breaks the glue and draws nothing.
        if(w === ''){ glue = false; return; }
        if(i > 0) glue = false;
        // Everything the run carries travels with each of its words: a word
        // can be bold AND coloured AND set at its own size at once.
        push(Object.assign({}, tok, {text:w}));
      });
    });
  });
  return words;
}
// A sticker occupies about two characters' worth of the character-count
// wrap pass; the pixel pass below measures it exactly.
function wordLen(w){
  if(w.type==='sticker') return 2;
  if(w.type==='ref') return refMarkText(w.key).length;
  return w.type==='ruby' ? w.base.length : w.text.length;
}
/* A key with no reference draws "[?]" so the author sees it. */
/* Citations are set as superscripts, smaller than the text they cite. */
const REF_FS_SCALE = 0.56;   // marks are set smaller than the text they cite
const REF_RISE = 0.38;       // ...and raised by this much of the body size
function refIndex(key){
  for(let i=0;i<REFS.length;i++) if(REFS[i].key === key) return i;
  return -1;
}
/* One colour for every citation on the chart (a chart-wide SETTING). */
const DEFAULT_REF_COLOR = '#c23b22';
function refColor(){
  return (SETTINGS && isHexColor(SETTINGS.refColor)) ? SETTINGS.refColor : DEFAULT_REF_COLOR;
}
/* How a citation's number is written: square brackets (default), round, or
   bare. Everything asks refNumberText. */
const REF_STYLES = ['square', 'round', 'bare'];
function refStyle(){
  return (SETTINGS && REF_STYLES.includes(SETTINGS.refStyle)) ? SETTINGS.refStyle : 'square';
}
/* …and in what face (the owner's list of 23.11): bold, italic, both or
   neither, beside the colour and the brackets. Absent is neither. */
function refBold(){ return !!(SETTINGS && SETTINGS.refBold === true); }
function refItalic(){ return !!(SETTINGS && SETTINGS.refItalic === true); }
/* The same face as CSS, for every place a number is written in HTML. */
function refFaceCss(){
  return (refBold() ? 'font-weight:700;' : '') + (refItalic() ? 'font-style:italic;' : '');
}
function refNumberText(num){
  const st = refStyle();
  return st === 'round' ? '(' + num + ')' : st === 'bare' ? String(num) : '[' + num + ']';
}
function refMarkText(key){
  const i = refIndex(key);
  return refNumberText(i < 0 ? '?' : i + 1);
}
// A sticker draws as a square a little taller than the text it sits in,
// so it reads as a glyph rather than as an illustration.
/* A sticker is set to a capital's height of the surrounding text, so it does
   not push lines apart. */
const STICKER_CAP = 0.78;
function stickerBox(fontSize){ return (fontSize || NODE_FS) * STICKER_CAP; }
// Rendered width of a wrapped line, including inter-word spaces (glued units
// have none), as layoutLine places them.
/* How wide a reading's half comes out, set the way it will be drawn: each
   of its runs measured in its own face, weight and size. */
function runsWidth(runs, fallback, family){
  return (runs || []).reduce((w, t)=>{
    if(t.type !== 'plain') return w + 0;
    return w + measureText(t.text, {bold: !!t.bold, italic: !!t.italic, caps: !!t.caps,
      fontSize: t.size || fallback,
      family: t.font ? fontFamilyFor(t.font) : family});
  }, 0);
}
function lineWidth(words, fontOpts){
  const fontSize = (fontOpts && fontOpts.fontSize) || undefined;
  const family = (fontOpts && fontOpts.family) || undefined;
  const SPACE_W = measureSpace({fontSize, family});
  let total = 0;
  words.forEach((w,i)=>{
    if(i>0 && !w.glue) total += SPACE_W;
    total += w.type==='sticker' ? stickerBox(w.size || fontSize)
      : w.type==='ruby'
      ? runsWidth(w.baseRuns, w.size || fontSize, family)
      : w.type==='ref'
      ? measureText(refMarkText(w.key), {fontSize:(w.size || fontSize || NODE_FS)*REF_FS_SCALE, family, bold: refBold(), italic: refItalic()})
      : measureText(w.text, {bold: !!w.bold, italic: !!w.italic, caps: !!w.caps,
                             fontSize: w.size || fontSize,
                             family: w.font ? fontFamilyFor(w.font) : family});
  });
  return total;
}
// `fit` ({maxWidth, fontSize, family}) adds a pixel-measured wrap pass for wide
// scripts (CJK, Hangul). It only splits further, so text that already fits
// keeps its layout.
function wrapLabel(label, maxChars, fit){
  let words = expandForWrap(tokenizeLabel(label));
  /* Text typed on one line stays on one line: the box widens, then clips at its
     maximum. Typed breaks still break. */
  const noWrap = !!(fit && fit.noWrap);
  // A word that cannot fit on a line (no spaces, as in CJK) is split into glued
  // characters so it wraps.
  words = words.flatMap(w=>{
    if(noWrap) return [w];
    if(w.type==='ruby' || w.type==='sticker' || w.type==='ref' || wordLen(w) <= maxChars) return [w];
    // The first character keeps whatever glue the whole word had, or the
    // split would reintroduce the space this word was written without.
    return Array.from(w.text).map((ch,i)=>
      Object.assign({}, w, {text:ch, glue: i>0 || !!w.glue}));
  });
  let lines = [];
  let cur = [], curLen = 0;
  words.forEach(w=>{
    // A break the author typed wins over anything the measuring says.
    if(w.br && cur.length){ lines.push(cur); cur = []; curLen = 0; }
    const len = wordLen(w);
    const gap = (cur.length && !w.glue) ? 1 : 0;
    const testLen = curLen + gap + len;
    if(!noWrap && testLen > maxChars && cur.length){
      lines.push(cur); cur = [w]; curLen = len;
    } else {
      cur.push(w); curLen = testLen;
    }
  });
  if(cur.length) lines.push(cur);

  if(fit && fit.maxWidth > 0 && !noWrap){
    const fontOpts = {fontSize: fit.fontSize, family: fit.family};
    const refit = [];
    lines.forEach(lineWords=>{
      if(lineWidth(lineWords, fontOpts) <= fit.maxWidth){ refit.push(lineWords); return; }
      let acc = [];
      lineWords.forEach(w=>{
        const test = acc.concat([w]);
        if(acc.length && lineWidth(test, fontOpts) > fit.maxWidth){
          refit.push(acc); acc = [w];
        } else {
          acc = test;
        }
      });
      if(acc.length) refit.push(acc);
    });
    lines = refit;
  }
  return lines.map(words=>({
    words,
    hasRuby: words.some(w=>w.type==='ruby'),
    hasSticker: words.some(w=>w.type==='sticker')
  }));
}
/* Whether a text puts anything on the chart: figures are not drawn there (see
   tokenizeLabel). */
function drawsOnChart(text){
  return tokenizeLabel(text).some(t=> t.type === 'sticker' || t.type === 'ref' ||
    (t.type === 'ruby' ? !!String(t.base || '').trim() : !!String(t.text || '').trim()));
}
function stripMarkup(label){
  return tokenizeLabel(label).map(t=>{
    if(t.type==='ruby') return t.base;
    if(t.type==='sticker') return '';
    return t.text;
  }).join('');
}
/* Only navigating schemes become links: javascript: and data: would run code
   from a shared chart. Relative URLs are resolved against the page. The schemes
   live inside the function because part 02 asks before this part's consts exist
   (tools/tdz.js). */
function safeUrl(raw){
  if(typeof raw !== 'string') return null;
  const t = raw.trim();
  if(!t) return null;
  let u;
  try{ u = new URL(t, location.href); }
  catch(e){ return null; }
  return /^(https?|mailto|ftp):$/.test(u.protocol) ? u.href : null;
}
/* Escapes text for HTML, attributes included, since chart data may come from
   someone else's file. */
function escapeHtml(s){
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}


function cssEscape(v){
  return (window.CSS && CSS.escape) ? CSS.escape(v) : String(v).replace(/["\\]/g, '\\$&');
}
