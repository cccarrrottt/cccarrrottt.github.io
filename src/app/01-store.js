/* Where the chart is kept. On the published site, for the owner: Save commits
   to the repository through the write service (36-site-owner.js). Everywhere
   else: Save writes the chart as JSON into this browser's storage, and Export
   writes a fresh self-contained page. The restore below runs first, because the
   model is built from these arrays a few hundred lines down. */
const STORE_PREFIX = 'rizomatica.chart:';
/* Older names of the project, still read so a chart kept only in a browser is
   never lost. See carryOverKey. */
const OLD_STORE_PREFIX = 'axiomNexus.chart:';
// One chart per document, so two charts served side by side keep their own
// work rather than overwriting each other.
const STORE_KEY = STORE_PREFIX + (location.pathname + location.search || 'default');

/* The published site. On its address (or below it) the page starts as a reader
   and becomes the editor only when the write service confirms the owner; the
   service, not hidden controls, is what refuses. Anywhere else the page is its
   holder's own copy. Empty SITE_API means read-only for everybody. The address
   may carry a path, so STORE_KEY is by path. */
const SITE_BASE = SITE_CONFIG.site.replace(/\/+$/, '');
function atSite(href, site){
  let u, base;
  try{ u = new URL(href); base = new URL((site === undefined ? SITE_BASE : site.replace(/\/+$/, '')) + '/'); }catch(e){ return false; }
  return u.origin === base.origin && (u.pathname + '/').indexOf(base.pathname) === 0;
}
const SITE_API = SITE_CONFIG.api;
/* The repository the site is published from. */
const SITE_REPO = SITE_CONFIG.repo;
/* Where the chart is kept (`data` in 00-config.js): repository, file and
   branch. Suggestions are that repository's issues and the history is that
   file's. The service reads the same string (dataOf, worker/place.js). */
function dataPlaceOf(text){
  const m = /^([\w.-]+\/[\w.-]+)\/((?:[^@\s/]+\/)*[^@\s/]+\.json)(?:@([^@\s]+))?$/.exec(String(text || '').trim());
  return m && !m[2].split('/').some(b => b === '.' || b === '..') ? {repo: m[1], path: m[2], branch: m[3] || ''} : null;
}
/* Kept, not frozen: the owner may move the chart from the page (36c-place.js),
   and /me says where it is now to a page built before a move. */
const DATA_PLACE = (() => {
  const d = dataPlaceOf(SITE_CONFIG.data);
  return d ? Object.assign(d, {branch: d.branch || 'main'}) : {repo: SITE_REPO, path: 'src/chart.json', branch: 'main'};
})();
function setDataPlace(text){
  const d = dataPlaceOf(text);
  if(d) Object.assign(DATA_PLACE, d, {branch: d.branch || DATA_PLACE.branch});
}
/* A place with no chart yet (a fork before its first Save): git's id for
   nothing, as build.py and the service write it. */
const NO_CHART = '0'.repeat(40);
const ON_SITE = atSite(location.href);
/* One of the owner's other charts, named by `?c=` (RIZOMATICA_CHARTS, the
   service's charts.js); every request about the chart carries it. */
const CHART_SLUG = (()=>{
  const c = ON_SITE && SITE_API ? new URLSearchParams(location.search).get('c') : null;
  return c && /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/.test(c) ? c : '';
})();
/* The chart shown in another page's frame (?embed, the code About gives):
   a reader's page with nothing of the bar but a way to its own page.
   `theme=dark|light` beside it matches the page around it. */
const EMBED = (()=>{
  const q = new URLSearchParams(location.search);
  return q.has('embed') && q.get('embed') !== '0';
})();
const EMBED_THEME = EMBED ? (/^(dark|light)$/.exec(new URLSearchParams(location.search).get('theme') || '') || [''])[0] : '';
/* Inside another site's frame nobody signs in or edits, embedded or not:
   the page around could lay its own layer over the controls. */
const IN_FRAME = (()=>{
  try{ return window.top !== window.self && window.top.location.origin !== location.origin; }catch(e){ return true; }
})();
if(EMBED) document.documentElement.classList.add('embed');
/* This page as its own, out of a frame: the address an embed's way out and
   a copied link go to. */
function ownPageHref(href){
  let u;
  try{ u = new URL(href || location.href); }catch(e){ return href || location.href; }
  if(!u.searchParams.has('embed')) return u.href;
  u.searchParams.delete('embed');
  u.searchParams.delete('theme');
  return u.href;
}
function withQuery(url, q){ return url + (url.includes('?') ? '&' : '?') + q; }
function siteUrl(path){ return CHART_SLUG ? withQuery(SITE_API + path, 'c=' + CHART_SLUG) : SITE_API + path; }
/* Where the chart's logo may stand against its name (settings.logoPlace);
   the first is where it stands when the chart does not say. */
const LOGO_PLACES = ['left', 'right', 'above', 'below', 'alone'];
/* On the site a file beside the chart comes from the service, which answers
   the site's pages only; the chart keeps naming it `media/…`. */
function shownSrc(src){
  return ON_SITE && SITE_API && typeof src === 'string' && src.startsWith('media/') ? siteUrl('/' + src) : src;
}
function chartSrcOf(href){
  const at = SITE_API + '/media/';
  return SITE_API && typeof href === 'string' && href.startsWith(at) ? href.slice(SITE_API.length + 1).replace(/\?c=[\w-]+$/, '') : href;
}
/* Faults in a reader's browser go to the write service's log (POST /report),
   only on the site. A few per load, each once; never the session. sendBeacon so
   it is sent even as the page closes. */
const faultsSent = new Set();
function reportFault(kind, message, file, line, col, stack){
  if(faultsSent.size >= 5) return;
  message = String(message || '').slice(0, 500);
  const key = kind + '|' + message + '|' + (file || '') + ':' + (line || 0);
  if(faultsSent.has(key)) return;
  faultsSent.add(key);
  /* APP_VERSION is declared in a later part, and a fault in start-up can
     come before it has been. */
  let version = '';
  try{ version = APP_VERSION; }catch(e){}
  const body = JSON.stringify({kind, message, file: String(file || '').slice(0, 300),
    line: line || 0, col: col || 0, stack: String(stack || '').slice(0, 2000),
    version, ua: String(navigator.userAgent || '').slice(0, 300)});
  try{ if(navigator.sendBeacon && navigator.sendBeacon(SITE_API + '/report', body)) return; }catch(e){}
  try{ fetch(SITE_API + '/report', {method: 'POST', body, mode: 'no-cors', keepalive: true}).catch(()=>{}); }catch(e){}
}
/* A stand-in for an editing function (editor_stubs, build.py) whose answer
   tools/lazy.js promises a reader never asks for, asked before the editor
   came: the promise was wrong, and the owner hears of it. */
// eslint-disable-next-line no-unused-vars -- called by the stand-ins build.py writes
function stubReached(name){
  (window.stubsReached || (window.stubsReached = [])).push(name);
  reportFault('stub', name + ' was asked before the editor came');
}
/* A throw of the program's own that is caught so the page goes on (a
   rebuild after an import, closing what was open): a fault on the site, a
   warning elsewhere, so it is not lost where nobody looks. */
function caughtFault(where, e){
  const message = where + ': ' + (e && e.message ? e.message : String(e));
  if(ON_SITE && SITE_API) reportFault('caught', message, '', 0, 0, e && e.stack);
  else if(window.console) console.warn(message);
}
if(ON_SITE && SITE_API){
  window.addEventListener('error', e=>{
    /* A script from another origin reports only "Script error." and
       nothing else, which says nothing worth a line in the log. */
    if(!e.filename && !e.error) return;
    reportFault('error', e.message, e.filename, e.lineno, e.colno, e.error && e.error.stack);
  });
  window.addEventListener('unhandledrejection', e=>{
    const r = e.reason;
    reportFault('rejection', r && r.message ? r.message : String(r), '', 0, 0, r && r.stack);
  });
}
/* Open suggestions last listed by the service, or null. Declared first because
   every rebuild draws their marks. */
let siteSuggestions = null;
/* Git blob id of the src/chart.json this page was built from (build.py). The
   service refuses a save on an older base. Read from a meta in the wrapper's
   head, outside the markers, so the program's file does not change with every
   Save and an export carries none. null when run from src/. */
const DATA_SHA = (()=>{
  const m = document.querySelector('meta[name="rizomatica-data-sha"]');
  const v = m && m.getAttribute('content');
  // Built with the main chart: another one's id comes with it from the service.
  return v && /^[0-9a-f]{40}$/.test(v) && !CHART_SLUG ? v : null;
})();

function storageOk(){
  try{
    const k = '__axiomNexusProbe';
    localStorage.setItem(k, '1'); localStorage.removeItem(k);
    return true;
  }catch(e){ return false; }
}
const STORAGE_OK = storageOk();

/* Copies a value from an old key to its new one: only if the new key is absent,
   and never deletes the old one, so neither newer work nor an older copy of the
   file loses anything. Returns the new key. */
function carryOverKey(oldKey, newKey){
  if(!STORAGE_OK || oldKey === newKey) return newKey;
  try{
    if(localStorage.getItem(newKey) === null){
      const had = localStorage.getItem(oldKey);
      if(had !== null) localStorage.setItem(newKey, had);
    }
  }catch(e){}
  return newKey;
}

/* Chart keys are one per document, so all of localStorage is swept; keys are
   collected first, since writing mid-walk can skip one. */
(function carryOverCharts(){
  if(!STORAGE_OK) return;
  try{
    const stale = [];
    for(let i = 0; i < localStorage.length; i++){
      const k = localStorage.key(i);
      if(k && k.indexOf(OLD_STORE_PREFIX) === 0) stale.push(k);
    }
    stale.forEach(k=> carryOverKey(k, STORE_PREFIX + k.slice(OLD_STORE_PREFIX.length)));
  }catch(e){}
})();

/* The chart is read as data: src/chart.json is put into the page as a JSON
   script element (CHART_ELEMENT_ID) that never runs, and parsed here.
   src/index.html fills the same element. These names stay arrays refilled in
   place (see refill). No chart in the page means an empty chart. */
const CHART_ELEMENT_ID = 'chart-data';
/* The chart from the JSON this page writes (chartText). Its form is read from
   the top of the file and kept in SETTINGS.format. */
function chartOfJson(d){
  if(!d || typeof d !== 'object' || Array.isArray(d) || !Array.isArray(d.nodes)) return null;
  // A file's lines are records (form 8); the page keeps them as parents.
  d = connectorsLowered(d);
  const list = v=> Array.isArray(v) ? v : null;
  const settings = (d.settings && typeof d.settings === 'object' && !Array.isArray(d.settings)) ? Object.assign({}, d.settings) : {};
  if(typeof d.format === 'number') settings.format = d.format;
  /* Splits are kept in their own list in the file, but inside the page they
     join the entries; splitRecordsOf takes them out again on write. */
  const splits = Array.isArray(d.splits) ? d.splits.filter(x=> x && typeof x === 'object' && !Array.isArray(x)).map(entryRecordOfSplit) : [];
  return {nodes: splits.length ? d.nodes.concat(splits) : d.nodes, edgeStyles: list(d.edgeStyles), stickers: list(d.stickers), media: list(d.media),
          comments: list(d.comments), tagCats: list(d.tagCats), refs: list(d.refs), settings};
}
// A split's record in the file, read as the entry the page draws it as…
function entryRecordOfSplit(sp){
  const rec = {id: sp.id, label: ''};
  if(sp.from !== undefined && sp.from !== null) rec.parent = sp.from;
  rec.shape = 'split';
  Object.keys(sp).forEach(k=>{ if(k !== 'id' && k !== 'from' && !(k in rec)) rec[k] = sp[k]; });
  return rec;
}
// …and written back: no words, no shape, its one line `from`.
function splitRecordOf(rec){
  const sp = {id: rec.id};
  if(rec.parent !== undefined && rec.parent !== null) sp.from = Array.isArray(rec.parent) ? rec.parent[0] : rec.parent;
  Object.keys(rec).forEach(k=>{ if(!['id', 'label', 'parent', 'shape', 'edgeLabel', 'note'].includes(k)) sp[k] = rec[k]; });
  return sp;
}
const CHART_IN = (()=>{
  const el = document.getElementById(CHART_ELEMENT_ID);
  let c = null;
  if(el && !CHART_SLUG){
    try{ c = chartOfJson(JSON.parse(el.textContent)); }
    catch(e){ console.error('the chart in this page is not JSON that parses: ' + e.message); }
  }
  return c || {nodes: [], settings: {}};
})();
const NODES = CHART_IN.nodes;
const EDGE_STYLES = CHART_IN.edgeStyles || [];
const STICKERS = CHART_IN.stickers || [];
const MEDIA = CHART_IN.media || [];
const COMMENTS = CHART_IN.comments || [];
const TAG_CATS = CHART_IN.tagCats || [];
const REFS = CHART_IN.refs || [];
const SETTINGS = CHART_IN.settings;

/* Refill an array in place: other parts hold references to these arrays. */
function refill(arr, items){
  arr.length = 0;
  if(Array.isArray(items)) items.forEach(x=> arr.push(x));
}

function readStoredChart(){
  if(!STORAGE_OK) return null;
  try{
    const raw = localStorage.getItem(STORE_KEY);
    if(!raw) return null;
    const data = JSON.parse(raw);
    return (data && typeof data === 'object' && Array.isArray(data.nodes)) ? data : null;
  }catch(e){ return null; }
}

/* A copy saved in this browser wins over the file, except on the site, where a
   stored copy could only be an old reader's edit. */
if(!ON_SITE){
  const stored = readStoredChart();
  if(stored){
    /* A part the stored copy lacks is left as the file has it (refill would
       empty it). */
    if(Array.isArray(stored.nodes)) refill(NODES, stored.nodes);
    if(Array.isArray(stored.edgeStyles)) refill(EDGE_STYLES, stored.edgeStyles);
    if(Array.isArray(stored.stickers)) refill(STICKERS, stored.stickers);
    if(Array.isArray(stored.media)) refill(MEDIA, stored.media);
    if(Array.isArray(stored.comments)) refill(COMMENTS, stored.comments);
    if(Array.isArray(stored.tagCats)) refill(TAG_CATS, stored.tagCats);
    if(Array.isArray(stored.refs)) refill(REFS, stored.refs);
    if(stored.settings && typeof stored.settings === 'object') Object.assign(SETTINGS, stored.settings);
    /* A kept chart without a form number is form 1, so it is still migrated
       (migrateChart). */
    if(!(stored.settings && typeof stored.settings.format === 'number')) delete SETTINGS.format;
  }
}

/* The page's own source, read from the DOM before anything is drawn into it:
   Export needs it, and a page opened from disk cannot fetch itself. */
const PRISTINE_HTML = (()=>{
  try{ return '<!doctype html>\n' + document.documentElement.outerHTML; }
  catch(e){ return null; }
})();

/* Colours are checked as hex wherever they are read, not only where typed: they
   go into inline styles, where a crafted value could fetch. */
const HEX_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
function isHexColor(c){ return typeof c === 'string' && HEX_RE.test(c); }
// The hex colours of a list, or null when none are left.
function hexColors(list){
  if(!Array.isArray(list)) return null;
  const out = list.filter(isHexColor);
  return out.length ? out : null;
}

const EDGE_WEIGHTS = [0.5, 1.5, 2, 2.5, 3];
const DEFAULT_EDGE_STYLE = { routing: 'orthogonal', dash: 'solid', arrow: true, arrowIn: false, weight: 1,
                             teeOut: false, teeIn: false, openOut: false, openIn: false, barEnd: null, plane: null,
                             sinusoid: false, note: '', notePos: 'above', noteAt: 0.5,
                             noteBg: null, bends: null, bendSides: null,
                             noteDir: null, noteLen: null,
                             fromSide: null, toSide: null,
                             fromRing: 0, toRing: 0, fromPort: null, toPort: null, gradient: null, square: true,
                             noteFrame: true, noteSquare: true, noteAlong: false,
                             noteAlongFrame: false };
function edgeStyleFor(from, to){
  const o = EDGE_STYLES.find(s=>s.from===from && s.to===to);
  if(!o) return DEFAULT_EDGE_STYLE;
  return {
    routing: o.routing || DEFAULT_EDGE_STYLE.routing,
    dash: o.dash || DEFAULT_EDGE_STYLE.dash,
    arrow: o.arrow !== undefined ? o.arrow : DEFAULT_EDGE_STYLE.arrow,
    // An arrowhead at the source end too, for a mutual or reversed link.
    arrowIn: !!o.arrowIn,
    /* A T instead of an arrow at that end: a bar across the line, stopped short
       of the entry. */
    teeOut: !!o.teeOut && o.arrow !== false,
    teeIn: !!o.teeIn && !!o.arrowIn,
    /* …or an open arrowhead (">"). A T wins if both are set. */
    openOut: !!o.openOut && o.arrow !== false && !o.teeOut,
    openIn: !!o.openIn && !!o.arrowIn && !o.teeIn,
    /* What a merge lineage ends in at the bar: nothing, 'out', 'tout' or
       'oout'. Its own field, because `arrow` defaults on and lineages are bare. */
    barEnd: ['out', 'tout', 'oout'].includes(o.barEnd) ? o.barEnd : null,
    sinusoid: !!o.sinusoid,
    /* In front of the lines it crosses, or behind them: it goes over them or under. */
    plane: ['front', 'back'].includes(o.plane) ? o.plane : null,
    /* How heavy the line is, as times the stock weight; 1 is the absence of the field. */
    weight: EDGE_WEIGHTS.includes(+o.weight) ? +o.weight : 1,
    note: typeof o.note === 'string' ? o.note : '',
    // 'above' | 'on' | 'below'. 'on' lays the note across the line.
    notePos: ['above','on','below'].includes(o.notePos) ? o.notePos
             : (o.noteBelow ? 'below' : 'above'),
    /* Where a leader note is pinned along the connector, 0 at the source, 1 at
       the target: a fraction, so it survives re-routing. */
    noteAt: (typeof o.noteAt === 'number' && o.noteAt >= 0 && o.noteAt <= 1) ? o.noteAt : 0.5,
    /* Leader direction (degrees, SVG convention) and distance from the anchor,
       when aimed by hand; absent means placed automatically. */
    /* The plate's background; its ink is the connector's. */
    noteBg: isHexColor(o.noteBg) ? o.noteBg : null,
    /* The place the note was snapped to with Shift; see settleAnchor. */
    noteSnap: validSnap(o.noteSnap),
    /* Points this connector has to pass through, set by hand — see
       handBends. In chart coordinates, in order from the source end. */
    /* Bends are kept only as pairs of finite numbers. */
    bends: cleanBends(o.bends),
    /* Which sides the route left and arrived by when those points were set.
       A route pinned by hand is pinned at its ends too: see resolvePorts. */
    bendSides: (cleanBends(o.bends) && Array.isArray(o.bendSides) &&
                o.bendSides.length === 2 && o.bendSides.every(s=> SIDES.includes(s)))
               ? o.bendSides.slice() : null,
    noteDir: (typeof o.noteDir === 'number' && isFinite(o.noteDir)) ? o.noteDir : null,
    noteLen: (typeof o.noteLen === 'number' && o.noteLen > 0) ? o.noteLen : null,
    color: isHexColor(o.color) ? o.color : null,
    // Whether that colour was CHOSEN here rather than inherited from the
    // border the connector was drawn out of. See currentPaint.
    colorFixed: !!o.colorFixed,
    // Explicit sides, set by dragging a connector between two side
    // handles. Absent means "work it out from the geometry".
    fromSide: SIDES.includes(o.fromSide) ? o.fromSide : null,
    toSide: SIDES.includes(o.toSide) ? o.toSide : null,
    // Which border ring each end attaches to, counted in from the outside.
    fromRing: Number.isInteger(o.fromRing) && o.fromRing >= 0 ? o.fromRing : 0,
    toRing: Number.isInteger(o.toRing) && o.toRing >= 0 ? o.toRing : 0,
    /* Which of the entry's ports the end takes, when set by hand; absent, ends
       share the side's ports in order. */
    fromPort: Number.isInteger(o.fromPort) && o.fromPort >= 0 ? o.fromPort : null,
    toPort: Number.isInteger(o.toPort) && o.toPort >= 0 ? o.toPort : null,
    /* Square elbows by default; only square:false is stored. */
    square: o.square !== false,
    /* The note plate: framed or bare, rounded or square. */
    noteFrame: o.noteFrame !== false,
    /* Square by default; only noteSquare:false is stored. */
    noteSquare: o.noteSquare !== false,
    // Written along the line, bending with it, rather than level on a plate.
    noteAlong: !!o.noteAlong,
    /* Framed along the line: its own field, since old notes along a line were
       bare. */
    noteAlongFrame: !!o.noteAlongFrame,
    // Two hex colours to sweep between along the connector, or null.
    gradient: (Array.isArray(o.gradient) && o.gradient.length===2 &&
               o.gradient.every(isHexColor)) ? o.gradient.slice() : null
  };
}


function cleanBends(list){
  if(!Array.isArray(list)) return null;
  const out = list.filter(b=> Array.isArray(b) && b.length === 2 && Number.isFinite(b[0]) && Number.isFinite(b[1]));
  return out.length ? (out.length === list.length ? list : out) : null;
}
/* A snap is written as 'mid' or 'leg:N' — N the leg's order along the
   route. Anything else is no snap at all. */
function validSnap(v){
  return (typeof v === 'string' && /^(mid|leg:\d{1,3})$/.test(v)) ? v : null;
}

/* Numbers and signs on a menu, and a sum's sign, are drawn as strokes on a cell
   ten high. Here, not with the menus: the first drawing reads them (drawEdgeNote). */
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
  '×': [6, 'M1.15 3.15L4.85 6.85M4.85 3.15L1.15 6.85'],
  '+': [6, 'M3 2.4V7.6M.4 5H5.6'],
  '−': [6, 'M.4 5H5.6'],
  '÷': [6, 'M.4 5H5.6M3 2.6V2.7M3 7.3V7.4'],
  '^': [6, 'M.8 6.3L3 3.7 5.2 6.3'],
  '%': [6, 'M5.2 2.4L.8 7.6M1.4 2.3A.8.8 0 1 1 1.4 3.9.8.8 0 1 1 1.4 2.3ZM4.6 6.1A.8.8 0 1 1 4.6 7.7.8.8 0 1 1 4.6 6.1Z']
};
/* How tall a sum's sign is drawn: its strokes' cell of ten, in chart units. */
const MATH_SIGN_H = 11;
