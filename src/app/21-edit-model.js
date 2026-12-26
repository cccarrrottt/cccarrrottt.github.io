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
/* The chart's lists as the file writes them: plain values (what JSON keeps
   of them), each record with only the fields the file has, in its order. */
const plainOf = v=> v === undefined ? undefined : JSON.parse(JSON.stringify(v));
function fileNodes(list){
  return list.map(it=> recordOfEntry(entryInMemory(plainOf(recordOfEntry(it)))));
}
/* A connector's look: line, routing and arrow always (with the defaults),
   the rest only when it says something, a note's own fields only with one. */
function fileEdgeStyle(s){
  const o = {from: String(s.from), to: String(s.to), routing: String(s.routing || DEFAULT_EDGE_STYLE.routing),
             dash: String(s.dash || DEFAULT_EDGE_STYLE.dash), arrow: plainOf(s.arrow === undefined ? DEFAULT_EDGE_STYLE.arrow : s.arrow)};
  const yes = (k, when)=>{ if(when) o[k] = true; };
  const put = (k, when, v)=>{ if(when) o[k] = plainOf(v); };
  yes('arrowIn', s.arrowIn); yes('teeOut', s.teeOut); yes('teeIn', s.teeIn);
  yes('openOut', s.openOut); yes('openIn', s.openIn);
  put('barEnd', s.barEnd, String(s.barEnd)); yes('sinusoid', s.sinusoid);
  put('note', s.note, String(s.note));
  put('notePos', s.note && s.notePos && s.notePos !== 'above', String(s.notePos));
  put('noteAt', s.note && typeof s.noteAt === 'number' && s.noteAt !== 0.5, +Number(s.noteAt).toFixed(4));
  put('noteSnap', s.note && validSnap(s.noteSnap), s.noteSnap);
  put('noteBg', s.noteBg, String(s.noteBg));
  const bent = !!(s.bends && s.bends.length);
  put('bends', bent, s.bends); put('bendSides', bent && s.bendSides, s.bendSides);
  put('color', s.color, String(s.color)); yes('colorFixed', s.color && s.colorFixed);
  put('gradient', s.gradient, s.gradient);
  put('fromSide', s.fromSide, String(s.fromSide)); put('toSide', s.toSide, String(s.toSide));
  put('fromRing', s.fromRing, s.fromRing); put('toRing', s.toRing, s.toRing);
  if(s.square === false || s.square === true) o.square = s.square;
  if(s.note && s.noteFrame === false) o.noteFrame = false;
  if(s.note && (s.noteSquare === false || s.noteSquare === true)) o.noteSquare = s.noteSquare;
  yes('noteAlong', s.note && s.noteAlong); yes('noteAlongFrame', s.note && s.noteAlongFrame);
  return o;
}
function fileComments(list){
  return list.map(c=> Object.assign({id: String(c.id), nick: String(c.nick), kind: String(c.kind), at: String(c.at), text: String(c.text)},
                                    c.done ? {done: true} : {}));
}
/* Import, Save and Export all go through cleanSettings, so a setting the
   schema names (SETTINGS_FILE_KEYS, the core) is carried by all three or by
   none. */
/* A chart's settings as its file holds them: each only when it says
   something, in the file's order. */
function cleanSettings(o){
  o = o && typeof o === 'object' ? o : {};
  const out = {refColor: typeof o.refColor === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(o.refColor)
                           ? o.refColor : DEFAULT_REF_COLOR};
  const legend = cleanLegend(o.legend);
  if(Object.keys(legend).length) out.legend = legend;
  Object.assign(out, cleanLegendRows(o));
  const tagColors = cleanTagColors(o.tagColors);
  if(Object.keys(tagColors).length) out.tagColors = tagColors;
  const groundColors = cleanGroundColors(o.groundColors);
  if(Object.keys(groundColors).length) out.groundColors = groundColors;
  const figures = cleanFigureTemplates(o.figures);
  if(figures.length) out.figures = figures;
  const mediaTypes = cleanMediaTypes(o.mediaTypes);
  if(mediaTypes.length) out.mediaTypes = mediaTypes;
  const ink = cleanInk(o.ink);
  if(ink.length) out.ink = ink;
  const fonts = cleanFonts(o.fonts);
  if(fonts.length) out.fonts = fonts;
  if(REF_STYLES.includes(o.refStyle) && o.refStyle !== 'square') out.refStyle = o.refStyle;
  if(o.refBold === true) out.refBold = true;
  if(o.refItalic === true) out.refItalic = true;
  const presets = cleanPresets(o.presets);
  if(Object.keys(presets).length) out.presets = presets;
  const scenarios = cleanScenarios(o.scenarios);
  if(scenarios.length) out.scenarios = scenarios;
  if(o.hops === false) out.hops = false;
  if(o.embed === false) out.embed = false;
  const background = cleanBackground(o.background);
  if(background) out.background = background;
  const nodeTemplates = cleanNodeTemplates(o.nodeTemplates);
  if(nodeTemplates.length) out.nodeTemplates = nodeTemplates;
  const formerIds = cleanFormerIds(o.formerIds);
  if(Object.keys(formerIds).length) out.formerIds = formerIds;
  ['title', 'description', 'tagline', 'about'].forEach(k=>{
    const v = typeof o[k] === 'string' ? (k === 'about' ? o[k].replace(/\s+$/, '') : o[k].trim()) : '';
    if(v) out[k] = v;
  });
  if(typeof o.logo === 'string' && pictureSrcOk(o.logo)) out.logo = o.logo;
  if(LOGO_PLACES.includes(o.logoPlace) && o.logoPlace !== 'left') out.logoPlace = o.logoPlace;
  return out;
}
/* Puts a file's settings in place of the open chart's: what the file does
   not say is not left over from the chart it replaces. */
function takeSettings(o){
  const clean = cleanSettings(o);
  SETTINGS_FILE_KEYS.forEach(k=> delete SETTINGS[k]);
  Object.assign(SETTINGS, clean);
}
/* The settings as the file holds them, its form apart (it heads the file). */
function fileSettings(o){
  const clean = plainOf(cleanSettings(o));
  const out = {refColor: String(clean.refColor)};
  Object.keys(clean).forEach(k=>{ if(k !== 'refColor') out[k] = clean[k]; });
  return out;
}
/* The field's ground: a colour, a picture and how it is laid, each only
   when it is one; nothing at all when neither is set. */
/* How many colours the field's gradient may hold. */
const BG_GRADIENT_MAX = 8;
function cleanBackground(v){
  if(!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const out = {};
  if(isHexColor(v.color)) out.color = v.color.toLowerCase();
  /* A gradient is the colour and the ones after it, top to bottom; it means nothing without the colour it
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
function fileRefs(list){
  return list.map(r=>{
    const o = {key: String(r.key), title: String(r.title || '')};
    if(r.detail) o.detail = String(r.detail);
    if(r.url) o.url = String(r.url);
    return o;
  });
}
function fileTagCats(list){
  return list.map(c=> ({name: String(c.name), tags: (c.tags || []).map(String)}));
}
/* A picture or film: its name and kind, what is known of it, the source last
   because it is the long part. */
const MEDIA_EXTRA = ['original', 'poster', 'holder', 'basis'];
function fileMedia(list){
  return list.map(m=>{
    const o = {key: String(m.key), name: String(m.name || m.key), kind: String(m.kind || 'image')};
    MEDIA_EXTRA.forEach(k=>{ if(typeof m[k] === 'string' && m[k]) o[k] = m[k]; });
    o.src = String(m.src);
    return o;
  });
}
function fileStickers(list){
  return list.map(s=>{
    const o = {key: String(s.key), name: String(s.name || s.key)};
    if(pictureAnimOf(s.anim)) o.anim = String(s.anim);
    o.src = String(s.src);
    return o;
  });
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
