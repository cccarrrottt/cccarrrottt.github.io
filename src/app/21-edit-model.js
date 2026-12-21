/* Editing model: local edits, one explicit Save, with undo and a draft kept in
   between, rather than continuous autosave. */
const saveBtn = document.getElementById('saveBtn');

// Undo is now a plain in-memory stack of snapshots — there is no reload to
// survive any more, so it needs no persistence and can be far deeper.
const LOCAL_UNDO_LIMIT = 60;
const undoStack = [];
/* Redo holds what undo walked back past; any fresh edit empties it. */
const redoStack = [];
let savedParts = null;

/* The saved state, one entry per region, so isDirty after every keystroke
   compares only regions that may have changed. */
/* Every region the save writes, and nothing else; must match writeChart's list. */
const SAVED_REGIONS = [
  {k:'n', get: ()=> workingNodes,  set: v=>{ workingNodes = v.map(entryInMemory); }},
  {k:'e', get: ()=> EDGE_STYLES,   set: v=> refill(EDGE_STYLES, v)},
  {k:'c', get: ()=> COMMENTS,      set: v=> refill(COMMENTS, v)},
  {k:'t', get: ()=> TAG_CATS,      set: v=> refill(TAG_CATS, v)},
  {k:'r', get: ()=> REFS,          set: v=> refill(REFS, v)},
  {k:'g', get: ()=> SETTINGS,      set: v=>{ Object.keys(SETTINGS).forEach(x=> delete SETTINGS[x]);
                                             Object.assign(SETTINGS, v); }},
  {k:'s', get: ()=> STICKERS, set: v=>{ refill(STICKERS, v); rebuildStickerMap(); }},
  {k:'m', get: ()=> MEDIA,    set: v=>{ refill(MEDIA, v); rebuildMediaMap(); }}
];

/* Snapshots lift long strings (base64 pictures) out into a side table
   (HEAVY_STRING), so undo and isDirty do not serialize megabytes on every edit. */
/* Long enough to be a payload, not prose. */
const HEAVY_STRING = 512;
/* A marker no text can be: it opens with a NUL and names a slot by index. */
const BLOB_MARK = '\u0000blob:';
function snapRegion(value){
  const blobs = [];
  const json = JSON.stringify(value, (k, v)=>{
    if(typeof v === 'string' && v.length >= HEAVY_STRING){
      blobs.push(v);
      return BLOB_MARK + (blobs.length - 1);
    }
    return v;
  });
  return {json, blobs};
}
function regionDiffers(value, snap){
  if(!snap) return true;
  const now = snapRegion(value);
  if(now.json !== snap.json) return true;
  if(now.blobs.length !== snap.blobs.length) return true;
  // By identity: an unchanged portrait is the very same string object in
  // the live chart and in the snapshot, so this reads no bytes at all.
  for(let i = 0; i < now.blobs.length; i++){
    if(now.blobs[i] !== snap.blobs[i]) return true;
  }
  return false;
}
function regionValue(snap){
  if(!snap) return [];
  return JSON.parse(snap.json, (k, v)=>{
    if(typeof v === 'string' && v.indexOf(BLOB_MARK) === 0){
      const i = +v.slice(BLOB_MARK.length);
      if(Number.isInteger(i) && i >= 0 && i < snap.blobs.length) return snap.blobs[i];
    }
    return v;
  });
}

function snapshotParts(){
  const out = {};
  SAVED_REGIONS.forEach(r=>{ out[r.k] = snapRegion(r.get()); });
  return out;
}
function partsDiffer(saved){
  if(!saved) return false;
  for(const r of SAVED_REGIONS){
    if(regionDiffers(r.get(), saved[r.k])) return true;
  }
  return false;
}
function takeSnapshot(){ return snapshotParts(); }
function restoreSnapshot(s){
  SAVED_REGIONS.forEach(r=>{
    if(s[r.k] === undefined) return;
    r.set(regionValue(s[r.k]));
  });
}
// Dirty is derived, never a flag that can drift: undoing back to exactly
// what was last published correctly leaves nothing to save.
function isDirty(){ return savedParts !== null && partsDiffer(savedParts); }
/* The draft's state (22-file-comments), declared here because refreshSaveUI
   asks before that part runs. Until the page has looked for a draft and the
   reader answered, no copy is written or removed. */
let draftLooked = false, draftTimer = 0;
/* What the saved chart was the last time the page was clean. */
let draftBase = null;
/* A Save made offline on the site, waiting to be sent (the outbox,
   36-site-owner); declared here for the same reason. */
let sitePending = false;
function refreshSaveUI(){
  const d = isDirty();
  saveBtn.disabled = !d;
  saveBtn.textContent = d ? 'Save' : 'Saved';
  if(d) setSaveState('dirty', 'Unsaved changes');
  /* Clean, but not yet on the site: said for as long as it is true, since
     a closed laptop or a phone put away is exactly when it matters. */
  else if(sitePending) setSaveState('ok', 'Saved on this device \u2014 it goes to the site when there is a connection');
  else setSaveState(null);
  /* …and keeps the copy that outlives a power cut in step. */
  scheduleDraft();
  syncUndoButtons();
}
/* Undo and redo buttons, greyed when there is nothing to step to; found by id
   each time, since this runs before their part. */
function syncUndoButtons(){
  const tools = document.getElementById('touchTools');
  if(!tools) return;
  const set = (act, on)=>{
    const b = tools.querySelector(`[data-act="${act}"]`);
    if(b) b.disabled = !on;
  };
  set('undo', undoStack.length > 0);
  set('redo', redoStack.length > 0);
}

// The single wrapper every edit goes through: snapshot for undo, mutate,
// redraw, update the Save button.
/* `before`, when given, is the state the edit started from: a live drag has
   already changed the data by the drop. */
function applyEdit(mutate, before, how){
  if(readOnlyView) return;
  pushUndo(before);
  const was = ignoredBendRoutes();
  mutate();
  rebuildChart(how);
  dropIgnoredBends(null, was);
  refreshSaveUI();
}
// Every edit records where it started, and abandons any forward history.
/* A step identical to the current state is not pushed. */
function pushUndo(before){
  const snap = before || takeSnapshot();
  const top = undoStack[undoStack.length - 1];
  redoStack.length = 0;
  if(top && snapshotsEqual(top, snap)) return;
  undoStack.push(snap);
  while(undoStack.length > LOCAL_UNDO_LIMIT) undoStack.shift();
}
// Compared as snapshots, without reading either back: the text, and the
// lifted strings by identity, exactly as regionDiffers does.
function snapshotsEqual(a, b){
  for(const r of SAVED_REGIONS){
    const x = a[r.k], y = b[r.k];
    if(!x || !y) return false;
    if(x.json !== y.json || x.blobs.length !== y.blobs.length) return false;
    for(let i = 0; i < x.blobs.length; i++) if(x.blobs[i] !== y.blobs[i]) return false;
  }
  return true;
}
// A short message in the top bar, then back to whatever the save state is.
function flashStatus(msg){
  setSaveState('ok', msg);
  setTimeout(refreshSaveUI, 1600);
}
/* An undo restores data; the sticker library, an overlay of its own, is told
   too. */
function repaintOpenPanels(){
  if(stickerOverlay && stickerOverlay.classList.contains('open')){
    renderStickerLibrary();
  }
}

function workingIndex(id){ return workingNodes.findIndex(it=>idOf(it)===id); }
/* A copy of an entry to change and put back (putEntry), so nothing changes
   before applyEdit's snapshot. */
function workingEntry(id){
  const i = workingIndex(id);
  if(i === -1) return null;
  return {index:i, entry: entryInMemory(workingNodes[i])};
}
function entryOpts(entry){
  const o = optsOf(entry);
  return o ? Object.assign({}, o) : {};
}
function putEntry(index, entry, opts){
  setField(entry, 'opts', (opts && Object.keys(opts).length) ? opts : undefined);
  workingNodes[index] = entry;
}



/* Called through, not handed over: on the site saveNow arrives later and
   replaces a stand-in. */
saveBtn.onclick = ()=> saveNow();


/* Clipboard (Ctrl+C/X/V), in localStorage so it survives a reload. A copied
   node carries its look and content, not its place in the lineage. */
const CLIP_KEY = carryOverKey('axiomNexus.clipboard', 'rizomatica.clipboard');
function writeClipboard(payload){
  try{ localStorage.setItem(CLIP_KEY, JSON.stringify(payload)); }catch(e){}
}
function readClipboard(){
  try{ const raw = localStorage.getItem(CLIP_KEY); return raw ? JSON.parse(raw) : null; }
  catch(e){ return null; }
}
function validateNodes(val){
  if(!Array.isArray(val) || val.length===0) throw new Error('must be a non-empty array of node entries.');
  const ids = new Set();
  val.forEach((it,j)=>{
    if(!isEntry(it) || typeof idOf(it)!=='string' || typeof labelOf(it)!=='string'){
      throw new Error(`node #${j+1} needs at least [id, label] (both strings).`);
    }
    if(ids.has(idOf(it))) throw new Error(`duplicate node id "${idOf(it)}".`);
    /* An id may use any script but no control character or line break. */
    if(/[\u0000-\u001f\u007f]/.test(idOf(it))){
      throw new Error(`node #${j+1}: the id contains a control character.`);
    }
    if(!idOf(it).trim()) throw new Error(`node #${j+1}: the id is blank.`);
    ids.add(idOf(it));
    const parent = parentOf(it);
    if(parent!==undefined && parent!==null && typeof parent!=='string' &&
       !(Array.isArray(parent) && parent.every(p=>typeof p==='string'))){
      throw new Error(`node "${idOf(it)}": parent must be a string, an array of strings, or omitted.`);
    }
    const opts = optsOf(it);
    if(opts!==undefined && opts!==null){
      if(typeof opts!=='object') throw new Error(`node "${idOf(it)}": opts must be an object.`);
      if(opts.link!==undefined && typeof opts.link!=='string') throw new Error(`node "${idOf(it)}": opts.link must be a string.`);
      if(opts.colors!==undefined && !(Array.isArray(opts.colors) && opts.colors.every(c=>typeof c==='string'))) throw new Error(`node "${idOf(it)}": opts.colors must be an array of strings.`);
      if(opts.bg!==undefined && !(Array.isArray(opts.bg) && opts.bg.every(c=>typeof c==='string'))) throw new Error(`node "${idOf(it)}": opts.bg must be an array of strings.`);
      if(opts.border!==undefined && !(typeof opts.border==='string' && BORDER_STYLES[opts.border])) throw new Error(`node "${idOf(it)}": opts.border must be one of ${Object.keys(BORDER_STYLES).join(', ')}.`);
      if(opts.tags!==undefined && !(Array.isArray(opts.tags) && opts.tags.every(t=>typeof t==='string'))) throw new Error(`node "${idOf(it)}": opts.tags must be an array of strings.`);
      if(opts.font!==undefined && typeof opts.font!=='string') throw new Error(`node "${idOf(it)}": opts.font must be a string.`);
      if(opts.fontSize!==undefined && typeof opts.fontSize!=='number') throw new Error(`node "${idOf(it)}": opts.fontSize must be a number.`);
      if(opts.image!==undefined && typeof opts.image!=='string') throw new Error(`node "${idOf(it)}": opts.image must be a string.`);
      if(opts.size!==undefined && !(Array.isArray(opts.size) && opts.size.length===2 && opts.size.every(v=>typeof v==='number' && Number.isFinite(v)))){
        throw new Error(`node "${idOf(it)}": opts.size must be a [w, h] pair of numbers.`);
      }
      if(opts.multiLang!==undefined && typeof opts.multiLang!=='boolean') throw new Error(`node "${idOf(it)}": opts.multiLang must be a boolean.`);
      if(opts.pos!==undefined && !(Array.isArray(opts.pos) && opts.pos.length===2 && opts.pos.every(v=>typeof v==='number' && Number.isFinite(v)))){
        throw new Error(`node "${idOf(it)}": opts.pos must be a [x, y] pair of numbers.`);
      }
      if(opts.langTabs!==undefined){
        if(!Array.isArray(opts.langTabs) || !opts.langTabs.every(t=>t && typeof t==='object' && typeof t.tag==='string' && typeof t.text==='string')){
          throw new Error(`node "${idOf(it)}": opts.langTabs must be an array of {tag, text} string pairs.`);
        }
      }
    }
  });
}
/* A file's connector styles, checked before they replace the open chart's; only
   a style that is not a record or has unnamed ends is refused (edgeStyleFor
   drops the rest). */
function validateEdgeStyles(val){
  if(!Array.isArray(val)) throw new Error('the connector styles must be a list.');
  val.forEach((st, j)=>{
    if(!st || typeof st !== 'object' || Array.isArray(st)){
      throw new Error(`connector style #${j+1} is not a record.`);
    }
    if(typeof st.from !== 'string' || typeof st.to !== 'string' || !st.to){
      throw new Error(`connector style #${j+1} needs the ids of both its ends (from, to).`);
    }
  });
}
/* ---------------------------------------------------------------------
   Pretty-printer for NODES — turns the working entries back into the JS
   source the region is written in.
   ------------------------------------------------------------------ */
/* What an entry's border is drawn in, as the colours field writes it:
   its own colours, its tags', or the default ink. */
function drawnColorText(n){
  /* A merge's entry without colours shows its lineages' here. */
  if(mergePainted(n)){
    const cs = amalgamInheritedColors(n);
    if(cs && cs.length) return cs.join(', ');
  }
  return (n.colors && n.colors.length) ? n.colors.join(', ') : (n.color || DEFAULT_NODE_COLOR);
}
// Newlines and U+2028/2029 are escaped: a JS string literal cannot span lines.
/* A string as JavaScript source, safe inside this page's own script element: no
   closing script tag survives. */
function jsStr(s){
  return "'" + String(s)
    .replace(/\\/g,'\\\\')
    .replace(/'/g,"\\'")
    .replace(/</g,'\\x3c')
    /* "@@" is escaped so a note quoting a region marker cannot end the region. */
    .replace(/@@/g,'@\\x40')
    .replace(/\n/g,'\\n')
    .replace(/\r/g,'\\r')
    .replace(/\u2028/g,'\\u2028')
    .replace(/\u2029/g,'\\u2029') + "'";
}
function jsVal(v){
  if(v===null || v===undefined) return 'null';
  if(typeof v==='string') return jsStr(v);
  if(typeof v==='number' || typeof v==='boolean') return String(v);
  if(Array.isArray(v)) return '[' + v.map(jsVal).join(', ') + ']';
  if(typeof v==='object'){
    const keys = Object.keys(v).filter(k=>v[k]!==undefined);
    return '{' + keys.map(k=>`${k}:${jsVal(v[k])}`).join(', ') + '}';
  }
  return JSON.stringify(v);
}
/* The region, one entry to a line, each as a record with its fields named
   (recordOfEntry, the chart's core). */
function serializeNodes(nodesVal){
  let out = 'const NODES = [\n';
  nodesVal.forEach(it=>{ out += '  ' + jsVal(recordOfEntry(it)) + ',\n'; });
  out += '];';
  return out;
}

/* A record missing line, routing or arrow is written with the defaults, not
   'undefined' or null. */
function serializeEdgeStyles(list){
  if(!list.length) return 'const EDGE_STYLES = [];';
  return 'const EDGE_STYLES = [\n' + list.map(s=>
    `  {from:${jsStr(s.from)}, to:${jsStr(s.to)}, routing:${jsStr(s.routing || DEFAULT_EDGE_STYLE.routing)}, dash:${jsStr(s.dash || DEFAULT_EDGE_STYLE.dash)}, arrow:${jsVal(s.arrow === undefined ? DEFAULT_EDGE_STYLE.arrow : s.arrow)}${s.arrowIn ? `, arrowIn:true` : ''}${s.teeOut ? `, teeOut:true` : ''}${s.teeIn ? `, teeIn:true` : ''}${s.openOut ? `, openOut:true` : ''}${s.openIn ? `, openIn:true` : ''}${s.barEnd ? `, barEnd:${jsStr(s.barEnd)}` : ''}${s.sinusoid ? `, sinusoid:true` : ''}${s.note ? `, note:${jsStr(s.note)}` : ''}${s.note && s.notePos && s.notePos !== 'above' ? `, notePos:${jsStr(s.notePos)}` : ''}${s.note && typeof s.noteAt === 'number' && s.noteAt !== 0.5 ? `, noteAt:${+s.noteAt.toFixed(4)}` : ''}${s.note && validSnap(s.noteSnap) ? `, noteSnap:${jsStr(s.noteSnap)}` : ''}${s.noteBg ? `, noteBg:${jsStr(s.noteBg)}` : ''}${(s.bends && s.bends.length) ? `, bends:${jsVal(s.bends)}` : ''}${(s.bends && s.bends.length && s.bendSides) ? `, bendSides:${jsVal(s.bendSides)}` : ''}${s.color ? `, color:${jsStr(s.color)}` : ''}${s.color && s.colorFixed ? `, colorFixed:true` : ''}${s.gradient ? `, gradient:${jsVal(s.gradient)}` : ''}${s.fromSide ? `, fromSide:${jsStr(s.fromSide)}` : ''}${s.toSide ? `, toSide:${jsStr(s.toSide)}` : ''}${s.fromRing ? `, fromRing:${s.fromRing}` : ''}${s.toRing ? `, toRing:${s.toRing}` : ''}${s.square === false ? `, square:false` : s.square === true ? `, square:true` : ''}${s.note && s.noteFrame === false ? `, noteFrame:false` : ''}${s.note && s.noteSquare === false ? `, noteSquare:false` : s.note && s.noteSquare === true ? `, noteSquare:true` : ''}${s.note && s.noteAlong ? `, noteAlong:true` : ''}${s.note && s.noteAlongFrame ? `, noteAlongFrame:true` : ''}},`
  ).join('\n') + '\n];';
}

function serializeComments(list){
  if(!list.length) return 'const COMMENTS = [\n];';
  return 'const COMMENTS = [\n' + list.map(c=>
    `  {id:${jsStr(c.id)}, nick:${jsStr(c.nick)}, kind:${jsStr(c.kind)}, at:${jsStr(c.at)}, text:${jsStr(c.text)}${c.done ? ', done:true' : ''}},`
  ).join('\n') + '\n];';
}
function serializeSettings(o){
  /* The legend's meanings, written only when the author said something. */
  const legend = cleanLegend(o.legend);
  const keys = Object.keys(legend);
  const legendPart = keys.length
    ? `, legend: {${keys.map(k=> `${jsStr(k)}: ${jsStr(legend[k])}`).join(', ')}}` : '';
  /* The rest of the legend's making: names, rows taken out and put in,
     and rows of the author's own — each written only when there is one. */
  const extra = cleanLegendRows(o);
  const tagColors = cleanTagColors(o.tagColors);
  if(Object.keys(tagColors).length) extra.tagColors = tagColors;
  const groundColors = cleanGroundColors(o.groundColors);
  if(Object.keys(groundColors).length) extra.groundColors = groundColors;
  // The figure templates the + menu offers (see figureTemplateOfSvg).
  const figures = cleanFigureTemplates(o.figures);
  if(figures.length) extra.figures = figures;
  // The kinds of medium a card can be of (42-media-types.js).
  const mediaTypes = cleanMediaTypes(o.mediaTypes);
  if(mediaTypes.length) extra.mediaTypes = mediaTypes;
  // Notes pencilled in the margin (44-ink.js).
  const ink = cleanInk(o.ink);
  if(ink.length) extra.ink = ink;
  // The chart's own faces (fontOptions, 05-render-text.js).
  const fonts = cleanFonts(o.fonts);
  if(fonts.length) extra.fonts = fonts;
  // How the citations' numbers are written (refNumberText, 03-markup.js).
  if(REF_STYLES.includes(o.refStyle) && o.refStyle !== 'square') extra.refStyle = o.refStyle;
  if(o.refBold === true) extra.refBold = true;
  if(o.refItalic === true) extra.refItalic = true;
  // What the + menu puts down (46-hand-tools.js).
  const presets = cleanPresets(o.presets);
  if(Object.keys(presets).length) extra.presets = presets;
  // What the chart does as it is read (47-scenarios.js).
  const scenarios = cleanScenarios(o.scenarios);
  if(scenarios.length) extra.scenarios = scenarios;
  // Connectors that cross drawn straight through (drawHops), and the field's ground (syncBackdrop).
  if(o.hops === false) extra.hops = false;
  const background = cleanBackground(o.background);
  if(background) extra.background = background;
  // Entries of the owner's own making, offered by the + menu (52-templates.js).
  const nodeTemplates = cleanNodeTemplates(o.nodeTemplates);
  if(nodeTemplates.length) extra.nodeTemplates = nodeTemplates;
  // What entries were called before their ids were made short (migrateShortIds).
  const formerIds = cleanFormerIds(o.formerIds);
  if(Object.keys(formerIds).length) extra.formerIds = formerIds;
  /* What the chart is called and says it is, written in About
     (showChartWords, 20-about.js). Until 0.34.4 none of the four was
     written here, so About showed them and a Save on the site sent a chart
     without them: the owner's name for the chart never reached the
     repository, and the next load put the platform's name back. */
  ['title', 'description', 'tagline', 'about'].forEach(k=>{
    const v = typeof o[k] === 'string' ? (k === 'about' ? o[k].replace(/\s+$/, '') : o[k].trim()) : '';
    if(v) extra[k] = v;
  });
  /* The names are keyed by a mark's key, which has a colon in it, so the
     keys are written quoted, as the meanings' are. */
  const quoted = obj=> `{${Object.keys(obj).map(k=> `${jsStr(k)}: ${jsStr(obj[k])}`).join(', ')}}`;
  const extraPart = Object.keys(extra).map(k=> `, ${k}: ${k === 'legendNames' || k === 'tagColors' || k === 'legendIcons' || k === 'formerIds' ? quoted(extra[k]) : jsVal(extra[k])}`).join('');
  // Which form the file's entries are written in: see DATA_FORMAT.
  return `const SETTINGS = {format: ${DATA_FORMAT}, refColor: ${jsStr(o.refColor || DEFAULT_REF_COLOR)}${legendPart}${extraPart}};`;
}
/* The field's ground: a colour, a picture and how it is laid, each only
   when it is one; nothing at all when neither is set. */
/* How many colours the field's gradient may hold. */
const BG_GRADIENT_MAX = 8;
function cleanBackground(v){
  if(!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const out = {};
  if(isHexColor(v.color)) out.color = v.color.toLowerCase();
  /* A gradient is the colour and the ones after it, top to bottom (the
     owner's list of 25.11); it means nothing without the colour it
     starts from. */
  if(out.color && Array.isArray(v.gradient)){
    const more = v.gradient.filter(isHexColor).map(c=> c.toLowerCase()).slice(0, BG_GRADIENT_MAX - 1);
    if(more.length) out.gradient = more;
  }
  if(typeof v.image === 'string' && pictureSrcOk(v.image)){
    out.image = v.image;
    if(v.fit === 'tile') out.fit = 'tile';
  }
  return Object.keys(out).length ? out : null;
}
/* A template is an entry's look under a name: colours, size, fixed ports —
   never words, place, tags or link. */
const TEMPLATE_KEYS = ['colors', 'bg', 'border', 'decor', 'square', 'font', 'fontSize', 'align', 'size', 'card', 'figure', 'ports', 'switch', 'math', 'multi'];
const NODE_TEMPLATES_MAX = 60;
function templateLookOf(opts){
  const out = {};
  TEMPLATE_KEYS.forEach(k=>{ if(opts && opts[k] !== undefined) out[k] = JSON.parse(JSON.stringify(opts[k])); });
  if(out.ports && !cleanPorts(out.ports)) delete out.ports;
  return out;
}
function cleanNodeTemplates(v){
  if(!Array.isArray(v)) return [];
  const seen = new Set(), out = [];
  v.forEach(t=>{
    if(!t || typeof t !== 'object' || typeof t.id !== 'string' || !t.id || seen.has(t.id)) return;
    if(out.length >= NODE_TEMPLATES_MAX) return;
    seen.add(t.id);
    out.push({id: t.id, name: typeof t.name === 'string' ? t.name.slice(0, 80) : '', opts: templateLookOf(t.opts)});
  });
  return out;
}
const LEGEND_KEY_RE = /^(shape|border|tag|line|mark):/;
function cleanTagColors(v){
  const out = {};
  if(!v || typeof v !== 'object' || Array.isArray(v)) return out;
  Object.keys(v).sort().forEach(k=>{ if(isHexColor(v[k]) && !tagIsSpecial(k) && k !== UNTAGGED) out[k] = v[k]; });
  return out;
}
function cleanLegendRows(o){
  const out = {};
  if(!o || typeof o !== 'object') return out;
  const names = {};
  if(o.legendNames && typeof o.legendNames === 'object' && !Array.isArray(o.legendNames)){
    Object.keys(o.legendNames).sort().forEach(k=>{
      if(LEGEND_KEY_RE.test(k) && typeof o.legendNames[k] === 'string' && o.legendNames[k]) names[k] = o.legendNames[k];
    });
  }
  if(Object.keys(names).length) out.legendNames = names;
  ['legendHidden', 'legendAdded'].forEach(k=>{
    const list = Array.isArray(o[k]) ? Array.from(new Set(o[k].filter(x=> typeof x === 'string' && LEGEND_KEY_RE.test(x)))) : [];
    if(list.length) out[k] = list;
  });
  /* A row's own picture, by the mark's key or the own row's id. */
  if(o.legendIcons && typeof o.legendIcons === 'object' && !Array.isArray(o.legendIcons)){
    const icons = {};
    Object.keys(o.legendIcons).sort().forEach(k=>{
      const v = o.legendIcons[k];
      if((LEGEND_KEY_RE.test(k) || /^own\d+$/.test(k)) && typeof v === 'string' && pictureSrcOk(v)) icons[k] = v;
    });
    if(Object.keys(icons).length) out.legendIcons = icons;
  }
  const own = Array.isArray(o.legendOwn) ? o.legendOwn.filter(r=> r && typeof r.id === 'string' && /^own\d+$/.test(r.id))
    .map(r=> ({id: r.id, name: typeof r.name === 'string' ? r.name : '',
               meaning: typeof r.meaning === 'string' && r.meaning ? r.meaning : undefined,
               color: isHexColor(r.color) ? r.color : '#20242b'})) : [];
  if(own.length) out.legendOwn = own;
  return out;
}
/* Only strings, under names a legend row can have. Anything else in there
   came from a file edited by hand and would be written back verbatim. */
function cleanLegend(v){
  const out = {};
  if(!v || typeof v !== 'object' || Array.isArray(v)) return out;
  Object.keys(v).sort().forEach(k=>{
    if(typeof v[k] === 'string' && /^(shape|border|tag|line|mark):/.test(k)) out[k] = v[k];
  });
  return out;
}
function serializeRefs(list){
  if(!list.length) return 'const REFS = [\n];';
  return 'const REFS = [\n' + list.map(r=>
    `  {key:${jsStr(r.key)}, title:${jsStr(r.title||'')}${r.detail ? `, detail:${jsStr(r.detail)}` : ''}${r.url ? `, url:${jsStr(r.url)}` : ''}},`
  ).join('\n') + '\n];';
}
function serializeTagCats(list){
  if(!list.length) return 'const TAG_CATS = [\n];';
  return 'const TAG_CATS = [\n' + list.map(c=>
    `  {name:${jsStr(c.name)}, tags:[${(c.tags||[]).map(jsStr).join(', ')}]},`
  ).join('\n') + '\n];';
}
/* An embedded figure, written the way a sticker is: one line per item,
   the source last because it is the long part. Every field a record may
   have is written (MEDIA_EXTRA): until 0.35.0 only these four were, and a
   Save dropped a drive picture's original and a clip's first frame. */
const MEDIA_EXTRA = ['original', 'poster', 'holder', 'basis'];
function serializeMedia(list){
  if(!list.length) return 'const MEDIA = [\n];';
  return 'const MEDIA = [\n' + list.map(m=>
    `  {key:${jsStr(m.key)}, name:${jsStr(m.name || m.key)}, kind:${jsStr(m.kind || 'image')}, ` +
    MEDIA_EXTRA.filter(k=> typeof m[k] === 'string' && m[k]).map(k=> `${k}:${jsStr(m[k])}, `).join('') +
    `src:${jsStr(m.src)}},`
  ).join('\n') + '\n];';
}
function serializeStickers(list){
  if(!list.length) return 'const STICKERS = [\n];';
  return 'const STICKERS = [\n' + list.map(s=>
    `  {key:${jsStr(s.key)}, name:${jsStr(s.name || s.key)}, ` +
    (pictureAnimOf(s.anim) ? `anim:${jsStr(s.anim)}, ` : '') + `src:${jsStr(s.src)}},`
  ).join('\n') + '\n];';
}

/* ---- Presets: what the + menu puts down (set in 46-hand-tools.js)
   Kept here because every page reads and writes them with the chart. */
const PRESET_KINDS = {
  rect:    ['colors', 'bg', 'border', 'square', 'font', 'fontSize', 'align'],
  ellipse: ['colors', 'border', 'font', 'fontSize'],
  link:    ['colors']
};
const PRESET_BORDERS = ['solid', 'dashed', 'dotted', 'dashdot', 'double', 'wavy'];
function cleanPresets(v){
  const out = {};
  if(!v || typeof v !== 'object') return out;
  Object.keys(PRESET_KINDS).forEach(kind=>{
    const p = v[kind];
    if(!p || typeof p !== 'object') return;
    const q = {};
    PRESET_KINDS[kind].forEach(k=>{
      const x = p[k];
      if((k === 'colors' || k === 'bg') && Array.isArray(x) && x.length && x.every(c=> HEX_RE.test(c))) q[k] = x.slice(0, 4);
      else if(k === 'border' && PRESET_BORDERS.includes(x) && x !== 'solid') q[k] = x;
      else if(k === 'square' && x === false) q[k] = false;
      else if(k === 'font' && typeof x === 'string' && x) q[k] = x;
      else if(k === 'fontSize' && Number.isFinite(x) && x >= 6 && x <= 96) q[k] = x;
      else if(k === 'align' && (x === 'left' || x === 'right')) q[k] = x;
    });
    if(Object.keys(q).length) out[kind] = q;
  });
  return out;
}
/* What an entry of this kind is put down with, a copy each time. */
function presetOptsFor(kind){
  const p = cleanPresets(SETTINGS.presets)[kind];
  return p ? JSON.parse(JSON.stringify(p)) : {};
}
