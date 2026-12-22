/* Legend: filtering by tag. Every tag (opts.tags) gets a row; untagged entries
   fall into an implicit Untagged bucket. An entry shows while any of its
   effective tags is not hidden. */
const UNTAGGED = '__untagged__';
function effectiveTags(n){
  return (n.tags && n.tags.length) ? n.tags : [UNTAGGED];
}
const tagCounts = new Map(); // tag -> count
// Tags switched off. Survives a rebuild: a view preference, not data.
const hiddenTags = new Set();
/* Media kinds hidden from the drawer's eyes, for the session, faded like hidden
   tags (nodeHidden). */
const hiddenMediaKinds = new Set();
let allTags = [];
const legendList = document.getElementById('tagsList');
const refsList = document.getElementById('refsList');
const keyList = document.getElementById('keyList');

/* ---- tags and their categories
   TAG_CATS records tags and their categories, so a tag can exist before any
   entry wears it. */
const UNGROUPED = '__ungrouped__';
function sanitizeTagCats(list){
  /* Imported data is normalized once: a category needs a name, tags are
     strings, a tag sits in one category (first claim wins). */
  /* The one entry allowed the reserved name is the loose bin (looseBin): it
     persists tags nobody carries and no category claims. */
  const seenCat = new Set(), claimed = new Set(), out = [];
  (Array.isArray(list) ? list : []).forEach(c=>{
    if(!c || typeof c !== 'object') return;
    const name = typeof c.name === 'string' ? c.name.trim() : '';
    if(!name || seenCat.has(name)) return;
    seenCat.add(name);
    const tags = [];
    (Array.isArray(c.tags) ? c.tags : []).forEach(t=>{
      if(typeof t !== 'string') return;
      const tag = t.trim();
      if(!tag || tag === UNTAGGED || claimed.has(tag)) return;
      claimed.add(tag); tags.push(tag);
    });
    out.push({name, tags});
  });
  return out;
}
/* The loose bin and the real categories. Uncategorised tags are kept in
   TAG_CATS under the reserved name, which everything listing categories skips. */
function looseBin(make){
  let bin = TAG_CATS.find(c=> c.name === UNGROUPED);
  if(!bin && make){ bin = {name: UNGROUPED, tags: []}; TAG_CATS.push(bin); }
  return bin;
}
function realCategories(){ return TAG_CATS.filter(c=> c.name !== UNGROUPED); }
/* Whether a reader is shown a tag. An uncategorised tag is the author's
   undecided one, so a reader sees it nowhere: not in Tags, on entries, in
   search or in the text view. */
function tagForReader(tag){
  if(!readOnlyView || tag === UNTAGGED || tagIsSpecial(tag)) return true;
  return realCategories().some(c=> c.tags.indexOf(tag) >= 0);
}
function readerTags(tags){ return (tags || []).filter(tagForReader); }
/* Also the suite's, for the same reason: it is the plain statement of which
   category owns a tag, which the legend's own grouping is checked against. */
// eslint-disable-next-line no-unused-vars
function categoryOf(tag){
  for(const c of realCategories()) if(c.tags.indexOf(tag) >= 0) return c.name;
  return UNGROUPED;
}
// Every tag that exists: the ones entries carry, plus the ones a category
// declares but nothing wears yet.
function knownTags(){
  const set = new Set(tagCounts.keys());
  set.delete(UNTAGGED);
  TAG_CATS.forEach(c=> c.tags.forEach(t=> set.add(t)));
  /* NSFW is in Special from the start, carried by nothing yet. */
  if(!readOnlyView) set.add(NSFW_TAG);
  return Array.from(set).sort((a,b)=> a.localeCompare(b));
}
function tagExists(tag){ return tagCounts.has(tag) || TAG_CATS.some(c=> c.tags.indexOf(tag) >= 0); }
/* No mode: every row carries its own eye and cross, so the panel is always an
   editor. */

/* ---- references
   A reference is {key, title, detail, url}. Texts store the key; the number
   shown is its position (refIndex), so reordering is safe. */
function sanitizeRefs(list){
  const seen = new Set(), out = [];
  (Array.isArray(list) ? list : []).forEach(r=>{
    if(!r || typeof r !== 'object') return;
    const key = typeof r.key === 'string' ? r.key.trim() : '';
    if(!key || !/^[A-Za-z0-9_-]+$/.test(key) || seen.has(key)) return;
    seen.add(key);
    out.push({
      key,
      title: typeof r.title === 'string' ? r.title : '',
      detail: typeof r.detail === 'string' ? r.detail : '',
      // Run through the same gate as an entry's link: a reference is a
      // place a reader is invited to click, so it may only navigate.
      url: (typeof r.url === 'string' && safeUrl(r.url)) ? r.url : ''
    });
  });
  return out;
}
function uniqueRefKey(base){
  let k = String(base || 'ref').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24) || 'ref';
  if(refIndex(k) < 0) return k;
  let i = 2;
  while(refIndex(k + '-' + i) >= 0) i++;
  return k + '-' + i;
}
// Every text on the chart that could carry a citation, so a reference can
// report how many places use it — and warn before deleting a used one.
function refUsageCount(key){
  const token = '{{r:' + key + '}}';
  let n = 0;
  const scan = t=>{ if(typeof t === 'string' && t.indexOf(token) >= 0) n++; };
  workingNodes.forEach(t=>{
    scan(t[1]); scan(t[4]);
    const opts = t[6];
    if(opts && Array.isArray(opts.langTabs)) opts.langTabs.forEach(x=> scan(x && x.text));
  });
  EDGE_STYLES.forEach(e=> scan(e && e.note));
  COMMENTS.forEach(c=> scan(c && c.text));
  REFS.forEach(r=>{ scan(r.detail); });
  return n;
}
function stripRefToken(text, key){
  return typeof text === 'string' ? text.split('{{r:' + key + '}}').join('') : text;
}

/* One panel, two lists, rebuilt together: a change to either can affect the
   other. */
/* A section heading carries the controls for the list under it. */
function sectionHead(title, count){
  const head = document.createElement('div');
  head.className = 'legend-group-head legend-section-head';
  head.innerHTML = `<span class="legend-group-name">${escapeHtml(title)}</span>` +
                   `<span class="legend-group-count">${count}</span>`;
  return head;
}
/* The one + every add button wears, drawn rather than typed, so every plus is
   the same size and centred. */
const PLUS_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="butt" aria-hidden="true">' +
                 '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>';
/* The buttons the page is written with, rather than made by a script,
   are given theirs here. */
document.querySelectorAll('.add-plus:empty').forEach(b=>{ b.innerHTML = PLUS_SVG; });
/* A tag with a + on it, and a folder with a + on it: the two things the
   Tags heading makes, told apart by what they make. */
const TAG_ADD_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round">' +
  '<path d="M3 12.2V4.5A1.5 1.5 0 0 1 4.5 3h7.7l8.3 8.3-9.2 9.2z"/><circle cx="7.6" cy="7.6" r="1.3"/>' +
  '<line x1="19" y1="16" x2="19" y2="23" stroke-width="2.2"/><line x1="15.5" y1="19.5" x2="22.5" y2="19.5" stroke-width="2.2"/></svg>';
const CAT_ADD_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round">' +
  '<path d="M2.5 6.5A1.5 1.5 0 0 1 4 5h5l2 2.2h9A1.5 1.5 0 0 1 21.5 8.7V13M2.5 6.5V18a1.5 1.5 0 0 0 1.5 1.5h9"/>' +
  '<line x1="19" y1="16" x2="19" y2="23" stroke-width="2.2"/><line x1="15.5" y1="19.5" x2="22.5" y2="19.5" stroke-width="2.2"/></svg>';
/* A citation as drawn — a number in brackets — marks everything to do with
   references. */
const REF_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M8 3.5H4.5v17H8M16 3.5h3.5v17H16"/><path d="M9.6 8.2 12.6 6v12"/></svg>';
const REF_ADD_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
  '<path d="M6.4 2.8H3v17.4h3.4M16.8 2.8h3.4v10"/><path d="M9.2 7.4 12.4 5v15.2"/>' +
  '<line x1="19" y1="16" x2="19" y2="23" stroke-width="2.2" stroke-linecap="butt"/><line x1="15.5" y1="19.5" x2="22.5" y2="19.5" stroke-width="2.2" stroke-linecap="butt"/></svg>';
/* The Media tab's film frame with the same +, the frame smaller and to the
   upper left. */
const MEDIA_ADD_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round">' +
  '<path d="M14 16.5H3.5A1.5 1.5 0 0 1 2 15V4.5A1.5 1.5 0 0 1 3.5 3h13A1.5 1.5 0 0 1 18 4.5V13"/><path d="M5.5 3v13.5M14.5 3v9M2 7h3.5M2 11.5h3.5M14.5 7H18"/>' +
  '<line x1="19" y1="16" x2="19" y2="23" stroke-width="2.2"/><line x1="15.5" y1="19.5" x2="22.5" y2="19.5" stroke-width="2.2"/></svg>';
function makePlusButton(title, svg){
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'icon-action plus-mini' + (svg ? '' : ' add-plus'); b.title = title;
  b.innerHTML = svg || PLUS_SVG;
  return b;
}
/* The two tabs, rebuilt together, each into its own list, heading, search and
   +. */
function buildSideTabs(){
  buildLegend();
  const scroll = refsList.scrollTop;
  /* Rescued before the list is emptied, as the tags rescue theirs. */
  const colorRow = document.getElementById('refColorRow');
  if(colorRow) document.getElementById('sideTabs').appendChild(colorRow);
  refsList.innerHTML = '';
  const head = sectionHead('References', REFS.length);
  if(!readOnlyView){
    const add = makePlusButton('Add a reference', REF_ADD_SVG);
    add.classList.add('add-ref');
    add.addEventListener('click', ev=>{ ev.stopPropagation(); startNewRefEntry(); });
    head.appendChild(add);
  }
  refsList.appendChild(head);
  refsList.appendChild(buildRefFilterRow());
  /* The citation colour sits with the references, above the list. */
  if(colorRow && !readOnlyView){
    colorRow.hidden = false; refsList.appendChild(colorRow);
    const st = document.getElementById('refStyleSelect');
    if(st) st.value = refStyle();
    [['refBoldToggle', refBold], ['refItalicToggle', refItalic]].forEach(([id, on])=>{
      const b = document.getElementById(id);
      if(b) b.setAttribute('aria-pressed', on() ? 'true' : 'false');
    });
  }
  else if(colorRow) colorRow.hidden = true;
  buildRefsInto(refsList);
  refsList.scrollTop = scroll;
  if(document.getElementById('keyPanel').classList.contains('open')) buildKeyTab();
  if(document.getElementById('mediaPanel').classList.contains('open')) buildMediaTab();
}
/* The legend: what the marks on this chart mean, built from the marks actually
   on it. Each row is a small drawing of the mark, its name and its meaning. */
const KEY_SVG_W = 40, KEY_SVG_H = 20;
function keySvg(inner){
  return `<svg class="key-sample" viewBox="0 0 ${KEY_SVG_W} ${KEY_SVG_H}" width="${KEY_SVG_W}" height="${KEY_SVG_H}" aria-hidden="true">${inner}</svg>`;
}
const KEY_BOX = 'x="7" y="4.5" width="26" height="11"';
function keyBoxSample(extra){
  return keySvg(`<rect ${KEY_BOX} class="key-box" ${extra || ''}/>`);
}
function keyLineSample(dash, opts){
  const o = opts || {};
  const head = (x, dir)=> `<path class="key-head" d="M${x},10 l${-5*dir},-3 l0,6 z"/>`;
  let line;
  if(dash === 'double'){
    line = `<line class="key-line" x1="4" y1="8.4" x2="31" y2="8.4"/><line class="key-line" x1="4" y1="11.6" x2="31" y2="11.6"/>`;
  } else if(o.wavy){
    line = `<path class="key-line" d="M4,10 q3.4,-4 6.8,0 t6.8,0 t6.8,0 t6.8,0"/>`;
  } else {
    const da = DASH_PATTERNS[dash] ? ` stroke-dasharray="${DASH_PATTERNS[dash]}"` : '';
    line = `<line class="key-line" x1="${o.headIn ? 9 : 4}" y1="10" x2="${o.noHead ? 36 : o.tee ? 32 : o.open ? 35 : 31}" y2="10"${da}/>`;
  }
  // A T stands short of where an arrow's tip would be, as it does on the chart.
  if(o.tee) return keySvg(line + `<path class="key-head" d="M31,6 h1.6 v8 h-1.6 z"/>`);
  if(o.open) return keySvg(line + `<path class="key-line key-open" d="M31,7 L35.2,10 L31,13"/>`);
  return keySvg(line + (o.noHead ? '' : head(36, 1)) + (o.headIn ? head(4, -1) : ''));
}
/* Every mark the chart is using, in reading order: the entries, what is
   drawn round and under them, then the lines between them. */
function keyMarksInUse(){
  const has = new Set();
  let anyEdge = false;
  nodes.forEach(n=>{
    const shape = n.shape || 'rect';
    if(shape === 'ellipse') has.add('shape:bio');
    else if(shape === 'link') has.add('shape:link');
    else if(isMergeNode(n)) has.add('shape:amalgam');
    else if(shape === 'callout') has.add('shape:callout');
    else if(shape === 'image') has.add('shape:image');
    else if(shape === 'textbox') has.add('shape:textbox');
    else if(shape === 'array') has.add('shape:array');
    else if(n.card) has.add('shape:card');
    else has.add('shape:entry');
    if(!isFreeShape(shape)){
      const b = borderStyleOf(n);
      if(b !== 'solid') has.add('border:' + b);
    }
    Object.keys(SPECIAL_TAGS).forEach(t=>{ if(nodeHasTag(n, t)) has.add('tag:' + t); });
    (n.parents || []).forEach(pid=>{
      if(!nodes.has(pid)) return;
      anyEdge = true;
      const st = edgeStyleFor(pid, n.id);
      if(st.sinusoid) has.add('line:wavy');
      else has.add('line:' + (DASH_PATTERNS.hasOwnProperty(st.dash) ? st.dash : 'solid'));
      if(st.arrowIn && st.arrow !== false) has.add('line:both');
      if(st.arrow === false && !st.arrowIn) has.add('line:none');
      if(st.teeOut || st.teeIn) has.add('line:tee');
      if(st.openOut || st.openIn) has.add('line:open');
    });
  });
  if(!anyEdge) ['solid','dashed','dotted','dashdot','double'].forEach(d=> has.delete('line:' + d));
  if(REFS.length) has.add('mark:cite');
  return KEY_MARKS.filter(m=> has.has(m.key));
}
/* What each mark looks like, what it is called, and — where the program
   itself gives it a meaning — what that meaning is. */
const KEY_MARKS = [
  {key:'shape:entry',   group:'Entries', name:'Entry',     sample:()=> keyBoxSample()},
  {key:'shape:card',    group:'Entries', name:'Card',      sample:()=> keySvg(`<rect ${KEY_BOX} class="key-box"/><line class="key-rule" x1="7" y1="10" x2="33" y2="10"/>`)},
  {key:'shape:bio',     group:'Entries', name:'Character', sample:()=> keySvg('<circle cx="20" cy="10" r="6.5" class="key-box"/>')},
  {key:'shape:link',    group:'Entries', name:'Link',      meaning:'Goes to the entry it names when pressed.',
   sample:()=> keySvg('<circle cx="20" cy="10" r="5" class="key-box"/><path class="key-line key-open" d="M18,12 L22,8 M19.2,8 H22 V10.8"/>')},
  {key:'shape:amalgam', group:'Entries', name:'Amalgam',   meaning:'Several lineages merging into one.',
   sample:()=> keySvg(`<rect ${KEY_BOX} class="key-box key-amalgam"/>`)},
  {key:'shape:callout', group:'Entries', name:'Remark',    meaning:'A note about the chart rather than a part of it.',
   sample:()=> keySvg('<path class="key-box" d="M7,4.5 h26 v9 h-17 l-4,3.5 v-3.5 h-5 z"/>')},
  {key:'shape:image',   group:'Entries', name:'Picture',   sample:()=> keySvg(`<rect ${KEY_BOX} class="key-pic"/><path class="key-pic-ink" d="M9,14 l7,-6 l5,4 l3,-2 l7,4 z"/>`)},
  {key:'shape:textbox', group:'Entries', name:'Caption',   sample:()=> keySvg('<text class="key-text" x="20" y="14" text-anchor="middle">Aa</text>')},
  {key:'shape:array',   group:'Entries', name:'Array',     meaning:'Entries framed together.',
   sample:()=> keySvg(`<rect x="3" y="2.5" width="34" height="15" class="key-box"/>` +
                      `<rect x="6.5" y="6" width="11" height="8" class="key-box"/><rect x="22.5" y="6" width="11" height="8" class="key-box"/>`)},
  {key:'border:dashed',  group:'Borders', name:'Dashed border',      sample:()=> keyBoxSample(`stroke-dasharray="${BORDER_STYLES.dashed.dash}"`)},
  {key:'border:dotted',  group:'Borders', name:'Dotted border',      sample:()=> keyBoxSample(`stroke-dasharray="${BORDER_STYLES.dotted.dash}"`)},
  {key:'border:dashdot', group:'Borders', name:'Dash-dotted border', sample:()=> keyBoxSample(`stroke-dasharray="${BORDER_STYLES.dashdot.dash}"`)},
  {key:'border:double',  group:'Borders', name:'Double border',
   sample:()=> keySvg(`<rect x="6" y="3.5" width="28" height="13" class="key-box key-thin"/><rect x="8.2" y="5.7" width="23.6" height="8.6" class="key-box key-thin"/>`)},
  {key:'border:wavy',    group:'Borders', name:'Wavy border',
   sample:()=> keySvg('<path class="key-box" d="M7,4.5 q3.25,-2 6.5,0 t6.5,0 t6.5,0 t6.5,0 v11 q-3.25,2 -6.5,0 t-6.5,0 t-6.5,0 t-6.5,0 z"/>')},
  {key:'tag:' + FANFIC_TAG,     group:'Grounds', name:'Woven ground',  meaning:'Fan fiction.',
   sample:()=> keySvg(`<path class="key-weave" d="M2,18 L18,2 M10,18 L26,2 M18,18 L34,2 M26,18 L40,4 M2,2 L18,18 M10,2 L26,18 M18,2 L34,18 M26,2 L40,16"/><rect ${KEY_BOX} class="key-box"/>`)},
  {key:'tag:' + UNRELEASED_TAG, group:'Grounds', name:'Ruled ground',  meaning:'Not released.',
   sample:()=> keySvg(`<path class="key-ruled" d="M1,3 H39 M1,7 H39 M1,11 H39 M1,15 H39 M1,19 H39"/><rect ${KEY_BOX} class="key-box"/>`)},
  {key:'tag:' + HUB_TAG,        group:'Grounds', name:'Echo',          meaning:'A multiversal hub.',
   sample:()=> keySvg(`<rect x="2" y="1" width="36" height="18" class="key-box key-faint"/><rect x="4.5" y="2.75" width="31" height="14.5" class="key-box key-faint"/><rect ${KEY_BOX} class="key-box"/>`)},
  {key:'tag:' + LOCAL_TAG,      group:'Grounds', name:'Stacked worlds', meaning:'A local multiverse.',
   sample:()=> keySvg(`<rect x="13" y="1" width="26" height="11" class="key-box key-faint"/><rect x="10" y="2.75" width="26" height="11" class="key-box key-faint"/><rect x="7" y="4.5" width="26" height="11" class="key-box"/>`)},
  {key:'line:solid',   group:'Connectors', name:'Connector',            sample:()=> keyLineSample('solid')},
  {key:'line:dashed',  group:'Connectors', name:'Dashed connector',     sample:()=> keyLineSample('dashed')},
  {key:'line:dotted',  group:'Connectors', name:'Dotted connector',     sample:()=> keyLineSample('dotted')},
  {key:'line:dashdot', group:'Connectors', name:'Dash-dotted connector', sample:()=> keyLineSample('dashdot')},
  {key:'line:double',  group:'Connectors', name:'Double connector',     sample:()=> keyLineSample('double')},
  {key:'line:wavy',    group:'Connectors', name:'Wavy connector',       sample:()=> keyLineSample('solid', {wavy:true})},
  {key:'line:both',    group:'Connectors', name:'Arrow at both ends',   sample:()=> keyLineSample('solid', {headIn:true})},
  {key:'line:none',    group:'Connectors', name:'Line with no arrow',   sample:()=> keyLineSample('solid', {noHead:true})},
  {key:'line:tee',     group:'Connectors', name:'Ends in a T, short of the entry', sample:()=> keyLineSample('solid', {tee:true})},
  {key:'line:open',    group:'Connectors', name:'Open arrowhead',       sample:()=> keyLineSample('solid', {open:true})},
  {key:'mark:cite',    group:'Marks', name:'Citation', meaning:'The number of a source in References.',
   sample:()=> keySvg(`<text class="key-text" x="9" y="14">a</text><text class="key-cite" x="16" y="9" fill="${escapeHtml(refColor())}"${refBold() ? ' font-weight="700"' : ''}${refItalic() ? ' font-style="italic"' : ''}>${escapeHtml(refNumberText(1))}</text>`)}
];
function keyMeaningOf(mark){
  const own = SETTINGS.legend && typeof SETTINGS.legend[mark.key] === 'string' ? SETTINGS.legend[mark.key] : null;
  return own !== null ? own : (mark.meaning || '');
}
/* The legend is the author's: names, meanings, which rows stand and rows of
   their own, kept in SETTINGS. The program supplies the marks in use as a
   starting point. */
function legendSetting(name, fallback){
  const v = SETTINGS[name];
  return v === undefined ? fallback : v;
}
function keyNameOf(mark){
  const names = legendSetting('legendNames', {});
  return typeof names[mark.key] === 'string' && names[mark.key] ? names[mark.key] : mark.name;
}
/* The rows in the order they stand: the program's marks in its own order,
   less those taken out and with those put in, then the author's own. */
function keyRows(){
  const hidden = new Set(legendSetting('legendHidden', []));
  const added = new Set(legendSetting('legendAdded', []));
  const used = new Set(keyMarksInUse().map(m=> m.key));
  const marks = KEY_MARKS.filter(m=> (used.has(m.key) || added.has(m.key)) && !hidden.has(m.key));
  return {marks, own: legendSetting('legendOwn', []).slice()};
}
function hideKeyMark(key){
  editLegend(o=>{
    o.legendAdded = o.legendAdded.filter(k=> k !== key);
    if(keyMarksInUse().some(m=> m.key === key) && !o.legendHidden.includes(key)) o.legendHidden.push(key);
  });
}
function showKeyMark(key){
  editLegend(o=>{
    o.legendHidden = o.legendHidden.filter(k=> k !== key);
    if(!keyMarksInUse().some(m=> m.key === key) && !o.legendAdded.includes(key)) o.legendAdded.push(key);
  });
}
function addOwnKeyRow(){
  let id;
  const taken = new Set(legendSetting('legendOwn', []).map(r=> r.id));
  for(let i = 1; taken.has(id = 'own' + i); i++);
  editLegend(o=> o.legendOwn.push({id, name: 'New mark', meaning: '', color: '#20242b'}));
  return id;
}
function deleteOwnKeyRow(id){
  editLegend(o=>{ o.legendOwn = o.legendOwn.filter(r=> r.id !== id); });
  setKeyIcon(id, null);
}
/* A row's mark can be the author's own picture, from a file or a sticker, in
   SETTINGS.legendIcons, drawn in the same 40×20 room. Removed, the program's
   drawing returns. */
const KEY_ICON_W = 120, KEY_ICON_H = 60;   // stored at three times the room
function keyIconOf(key){
  const icons = legendSetting('legendIcons', {});
  const src = icons && typeof icons[key] === 'string' ? icons[key] : null;
  return src && pictureSrcOk(src) ? src : null;
}
function keyIconHtml(src, label){
  return `<img class="key-sample key-icon" src="${escapeHtml(shownSrc(src))}" alt="${escapeHtml(label || '')}" width="${KEY_SVG_W}" height="${KEY_SVG_H}">`;
}
const keyIconFile = document.createElement('input');
keyIconFile.type = 'file';
keyIconFile.accept = 'image/png,image/jpeg,image/gif,image/webp';
keyIconFile.hidden = true;
document.body.appendChild(keyIconFile);
let keyIconFor = null;
keyIconFile.addEventListener('change', ()=>{
  const f = keyIconFile.files && keyIconFile.files[0];
  keyIconFile.value = '';
  const key = keyIconFor;
  keyIconFor = null;
  if(!f || !key) return;
  keyIconFromFile(f).then(src=> setKeyIcon(key, src))
    .catch(err=> flashStatus(String(err && err.message || err)));
});
let keyIconMenu = null;
function closeKeyIconMenu(){ if(keyIconMenu){ keyIconMenu.remove(); keyIconMenu = null; } }
document.addEventListener('pointerdown', ev=>{
  if(keyIconMenu && !keyIconMenu.contains(ev.target) && !(ev.target.closest && ev.target.closest('.key-sample-btn'))) closeKeyIconMenu();
}, true);
/* The mark at the head of a row: a button for the author, a picture for
   a reader. */
function keySampleFor(key, html, label){
  const src = keyIconOf(key);
  const inner = src ? keyIconHtml(src, label) : html;
  if(readOnlyView) return inner;
  return `<button type="button" class="key-sample-btn" data-icon-for="${escapeHtml(key)}" title="Change this mark: a picture of your own, or a sticker">${inner}</button>`;
}
function keyRemoveButton(title, fn){
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'key-remove';
  b.title = title;
  b.textContent = '✕';
  b.addEventListener('click', ev=>{ ev.stopPropagation(); fn(); });
  return b;
}
/* The menu under the legend's +: the program's marks not in the legend,
   and a row of the author's own. */
let keyAddMenuOpen = false;
function buildKeyTab(){
  if(!keyList) return;
  const scroll = keyList.scrollTop;
  keyList.innerHTML = '';
  const {marks, own} = keyRows();
  const head = sectionHead('Legend', marks.length + own.length);
  if(!readOnlyView){
    const add = makePlusButton('Add a row to the legend');
    add.addEventListener('click', ev=>{ ev.stopPropagation(); keyAddMenuOpen = !keyAddMenuOpen; buildKeyTab(); });
    head.appendChild(add);
  }
  keyList.appendChild(head);
  if(keyAddMenuOpen && !readOnlyView) keyList.appendChild(buildKeyAddMenu());
  if(!marks.length && !own.length){
    const empty = document.createElement('div');
    empty.className = 'key-empty';
    empty.textContent = 'Nothing on the chart yet.';
    keyList.appendChild(empty);
  }
  let group = null;
  const heading = g=>{
    if(g === group) return;
    group = g;
    const gh = document.createElement('div');
    gh.className = 'key-group';
    gh.textContent = g;
    keyList.appendChild(gh);
  };
  const row = (sampleHtml, words)=>{
    const r = document.createElement('div');
    r.className = 'key-item';
    r.innerHTML = sampleHtml;
    const pick = r.querySelector('.key-sample-btn');
    if(pick) pick.addEventListener('click', ev=>{
      ev.stopPropagation();
      if(keyIconMenu){ closeKeyIconMenu(); return; }
      openKeyIconMenu(pick, pick.dataset.iconFor);
    });
    const w = document.createElement('div');
    w.className = 'key-words';
    words.forEach(x=> w.appendChild(x));
    r.appendChild(w);
    keyList.appendChild(r);
    return r;
  };
  const text = (cls, t)=>{ const d = document.createElement('div'); d.className = cls; d.textContent = t; return d; };
  marks.forEach(m=>{
    heading(m.group);
    const name = keyNameOf(m), meaning = keyMeaningOf(m);
    let r;
    const sample = keySampleFor(m.key, m.sample(), name);
    if(readOnlyView){
      r = row(sample, [text('key-name', name)].concat(meaning ? [text('key-meaning', meaning)] : []));
    } else {
      r = row(sample, [
        keyField('input', 'key-name-input', name, m.name, `The name of “${m.name}” in the legend`, v=> setKeyName(m.key, v)),
        keyField('textarea', 'key-meaning-input', meaning, 'What it means on this chart',
                 `What “${name}” means on this chart`, v=> setKeyMeaning(m.key, v))
      ]);
      r.appendChild(keyRemoveButton('Take this row out of the legend — the + puts it back', ()=> hideKeyMark(m.key)));
    }
    r.dataset.key = m.key;
  });
  own.forEach(o=>{
    heading('Your own');
    const swatch = keySampleFor(o.id, keySvg(`<rect ${KEY_BOX} class="key-own" style="fill:${escapeHtml(o.color || '#20242b')}"/>`), o.name);
    let r;
    if(readOnlyView){
      r = row(swatch, [text('key-name', o.name)].concat(o.meaning ? [text('key-meaning', o.meaning)] : []));
    } else {
      const hex = keyField('input', 'key-own-hex hex-input', o.color || '', '#20242b', 'The colour of this row', v=> editOwnKeyRow(o.id, 'color', v.trim()));
      hex.maxLength = 9;
      const hexWrap = document.createElement('div');
      hexWrap.className = 'key-own-colour';
      hexWrap.appendChild(hex);
      squareForHexInput(hex, {title: 'the colour of this row', fallback: ()=> '#20242b'});
      r = row(swatch, [
        keyField('input', 'key-name-input', o.name, 'Name', 'The name of this row', v=> editOwnKeyRow(o.id, 'name', v)),
        keyField('textarea', 'key-meaning-input', o.meaning || '', 'What it means on this chart', 'What this row means', v=> editOwnKeyRow(o.id, 'meaning', v)),
        hexWrap
      ]);
      r.appendChild(keyRemoveButton('Delete this row', ()=> deleteOwnKeyRow(o.id)));
    }
    r.dataset.own = o.id;
  });
  keyList.scrollTop = scroll;
}
function buildLegend(){
  tagCounts.clear();
  nodes.forEach(n=>{
    effectiveTags(n).forEach(t=> tagCounts.set(t, (tagCounts.get(t)||0)+1));
  });
  allTags = knownTags();
  if(tagCounts.has(UNTAGGED)) allTags.push(UNTAGGED);
  /* A tag declared by a category outlives its last entry, so it stays hidden;
     only a tag that no longer exists is forgotten. */
  Array.from(hiddenTags).forEach(t=>{
    if(t !== UNTAGGED && !tagExists(t)) hiddenTags.delete(t);
    if(t === UNTAGGED && !tagCounts.has(UNTAGGED)) hiddenTags.delete(t);
  });

  // Group the tags for display: declared categories in their own order,
  // then whatever is left.
  /* The last bucket is SPECIAL: the tags that do something (a weave, an echo)
     are collected here whatever else claims them, with the Untagged bin. */
  const reserved = new Set(allTags.filter(t=> t === UNTAGGED || tagIsSpecial(t)));
  const groups = realCategories().map(c=> ({
    name: c.name,
    tags: c.tags.filter(t=> allTags.indexOf(t) >= 0 && !reserved.has(t))
                .sort((a,b)=> a.localeCompare(b))
  }));
  const grouped = new Set();
  groups.forEach(g=> g.tags.forEach(t=> grouped.add(t)));
  /* Two kinds of "not in a category": SPECIAL is a real group; UNCATEGORISED is
     where a tag waits before it is filed. */
  const uncategorised = allTags.filter(t=> !grouped.has(t) && !reserved.has(t));
  const special = allTags.filter(t=> reserved.has(t));
  if(special.length) groups.push({name: UNGROUPED, tags: special});

  legendList.innerHTML = '';
  const tagHead = sectionHead('Tags', allTags.length - (readOnlyView ? uncategorised.length : 0));
  /* One button for each thing that can be made here. No eye on the heading:
     hiding every tag hides the whole chart. */
  if(!readOnlyView){
    const addTag = makePlusButton('Add a tag', TAG_ADD_SVG);
    addTag.classList.add('add-tag');
    addTag.addEventListener('click', ev=>{ ev.stopPropagation(); startNewTagEntry(); });
    const addCat = makePlusButton('Add a category', CAT_ADD_SVG);
    addCat.classList.add('add-cat');
    addCat.addEventListener('click', ev=>{ ev.stopPropagation(); startNewCategoryEntry(); });
    tagHead.appendChild(addTag);
    tagHead.appendChild(addCat);
  }
  legendList.appendChild(tagHead);
  legendList.appendChild(buildTagFilterRow());
  /* A reader files nothing, so the field where tags wait to be filed is
     not theirs (9.11) — and nor are the tags in it (19.11): see
     tagForReader. */
  if(!readOnlyView) legendList.appendChild(buildLooseBlock(uncategorised.filter(tagMatchesFilter)));
  /* A category being named stands at the top, where createCategory puts it. */
  if(pendingNewCat) legendList.appendChild(buildNewCategoryBlock());
  const shown = groups.map(g=> ({name:g.name, tags:g.tags.filter(tagMatchesFilter)}));
  let any = false;
  shown.forEach(group=>{
    if(!group.tags.length && group.name === UNGROUPED && TAG_CATS.length) return;
    /* While a search is running, a category with nothing matching in it is
       not an empty category — it is one the reader is not looking at. */
    if(tagFilterText && !group.tags.length) return;
    any = true;
    legendList.appendChild(buildCategoryBlock(group));
  });
  if(tagFilterText && !any && (readOnlyView || !uncategorised.filter(tagMatchesFilter).length)){
    const none = document.createElement('div');
    none.className = 'legend-empty';
    none.textContent = `No tag matches \u201c${tagFilterText}\u201d.`;
    legendList.appendChild(none);
  }
}

/* ---- where a tag lives before it is filed
   A headless block under the search box holding every unclaimed tag, where a
   new tag is made and named; also a drop target to take a tag out of a
   category. */
function buildLooseBlock(tags){
  const wrap = document.createElement('div');
  wrap.id = 'legendLoose';
  wrap.className = 'legend-group' + (readOnlyView ? '' : ' legend-loose drop-zone');
  wrap.dataset.cat = UNGROUPED;
  tags.forEach(tag=> wrap.appendChild(buildTagRow(tag, UNGROUPED)));
  if(pendingNewTag) wrap.appendChild(buildNewTagRow());
  else if(!tags.length){
    /* An empty tray in the dashed field; its title says what it means. */
    const hint = document.createElement('div');
    hint.className = 'legend-loose-hint';
    hint.title = readOnlyView
      ? 'Every tag is filed under a category.'
      : 'Tags with no category wait here. Drag one out of a category to bring it back.';
    hint.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'
      + '<path d="M3 13.5l2.6-7.2A1.5 1.5 0 0 1 7 5.3h10a1.5 1.5 0 0 1 1.4 1l2.6 7.2V18a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18z"/>'
      + '<path d="M3 13.5h5l1.5 2.5h5l1.5-2.5h5"/></svg>';
    wrap.appendChild(hint);
  }
  return wrap;
}
/* Naming a thing where it stands: the same gesture the category headings
   already use, shared so the two cannot drift apart. */
function focusNaming(box){
  if(!box) return;
  box.focus({preventScroll:true});
  try{
    const sel = window.getSelection(), r = document.createRange();
    r.selectNodeContents(box);
    sel.removeAllRanges(); sel.addRange(r);
  }catch(e){}
}
/* A tag is made in place: typed into an empty tag shape in the uncategorised
   block, like a category is renamed on its heading. */
let pendingNewTag = false, pendingNewCat = false;
/* The references' search: by words, link or number ("[3]" or 3); a number is
   looked for in the words too. */
let refFilterText = '';
function refMatchesFilter(r, i){
  if(!refFilterText) return true;
  const q = refFilterText.replace(/^\[|\]$/g, '');
  /* A number finds both the reference with that number and any mentioning it
     ("1914" is usually a year). */
  if(/^\d+$/.test(q) && String(i + 1) === q) return true;
  return (refBodyText(r) + ' ' + (r.url || '')).toLowerCase().indexOf(refFilterText) >= 0;
}
function buildRefFilterRow(){
  const row = document.createElement('div');
  row.className = 'legend-filter';
  const input = document.createElement('input');
  input.type = 'text';
  input.id = 'refsFilter';
  input.placeholder = 'Search\u2026';
  input.spellcheck = false;
  input.value = refFilterText;
  input.addEventListener('input', ()=>{
    refFilterText = input.value.trim().toLowerCase();
    buildSideTabs();
    const again = document.getElementById('refsFilter');
    if(again){ again.focus(); again.setSelectionRange(again.value.length, again.value.length); }
  });
  input.addEventListener('keydown', ev=>{
    ev.stopPropagation();
    if(ev.key === 'Escape'){ input.value = ''; refFilterText = ''; buildSideTabs(); }
  });
  input.addEventListener('click', ev=> ev.stopPropagation());
  row.appendChild(input);
  return row;
}
/* Typing narrows the tags; clearing restores everything. While anything is
   typed, categories are held open. */
function buildTagFilterRow(){
  const row = document.createElement('div');
  row.className = 'legend-filter';
  const input = document.createElement('input');
  input.type = 'text';
  input.id = 'legendFilter';
  input.placeholder = 'Search\u2026';
  input.spellcheck = false;
  input.value = tagFilterText;
  input.addEventListener('input', ()=>{
    tagFilterText = input.value.trim().toLowerCase();
    buildSideTabs();
    const again = document.getElementById('legendFilter');
    if(again){ again.focus(); again.setSelectionRange(again.value.length, again.value.length); }
  });
  input.addEventListener('keydown', ev=>{
    ev.stopPropagation();
    if(ev.key === 'Escape'){ input.value = ''; tagFilterText = ''; buildSideTabs(); }
  });
  input.addEventListener('click', ev=> ev.stopPropagation());
  row.appendChild(input);
  return row;
}

/* One eye shape for showing and hiding, at every scale. */
const EYE_OPEN_SVG = '<svg class="eye-open" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg>';
const EYE_SHUT_SVG = '<svg class="eye-shut" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M2 12s3.8-6.5 10-6.5c2 0 3.7.7 5.1 1.5M22 12s-3.8 6.5-10 6.5c-2 0-3.7-.7-5.1-1.5"/><circle cx="12" cy="12" r="2.8"/><line x1="3.5" y1="20.5" x2="20.5" y2="3.5"/></svg>';
function makeEyeButton(shut, title){
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'icon-action eye-mini' + (shut ? ' shut' : '');
  b.title = title;
  b.innerHTML = EYE_OPEN_SVG + EYE_SHUT_SVG;
  return b;
}

/* A fold opens and shuts as a movement: what is under a heading grows out of it
   and goes back. Sections are rebuilt on every change, so the motion is put on
   the section either side of it. */
const FOLD_MS = 180;
/* A press during a closing reverses it, rather than reading the section as
   still open. */
function foldWithMotion(section, shutting, change, again){
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const run = section && section.foldRun;
  if(run){
    section.foldRun = null;
    run.dropped = true;
    run.anim.cancel();
    section.style.overflow = '';
    if(run.shutting) return;
  }
  if(still || !section || !section.isConnected || typeof section.animate !== 'function'){ change(); return; }
  const head = section.firstElementChild;
  const cs = getComputedStyle(section);
  const shutH = (head ? head.offsetHeight : 0) + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) +
                parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
  if(shutting){
    const from = section.offsetHeight;
    if(from <= shutH + 1){ change(); return; }
    section.style.overflow = 'hidden';
    const a = section.animate([{height: from + 'px'}, {height: shutH + 'px'}], {duration: FOLD_MS, easing: 'ease-in-out'});
    const me = {anim: a, shutting: true, dropped: false};
    section.foldRun = me;
    a.onfinish = a.oncancel = ()=>{
      if(me.dropped) return;
      if(section.foldRun === me) section.foldRun = null;
      section.style.overflow = ''; change();
    };
    return;
  }
  change();
  const s = again ? again() : section;
  if(!s || !s.isConnected) return;
  const to = s.offsetHeight;
  if(to <= shutH + 1) return;
  s.style.overflow = 'hidden';
  const a = s.animate([{height: shutH + 'px'}, {height: to + 'px'}], {duration: FOLD_MS, easing: 'ease-out'});
  const me = {anim: a, shutting: false, dropped: false};
  s.foldRun = me;
  a.onfinish = a.oncancel = ()=>{
    if(s.foldRun === me) s.foldRun = null;
    if(!me.dropped) s.style.overflow = '';
  };
}
/* Folded categories and the search belong to the session, not the chart. */
const collapsedCats = new Set();
let tagFilterText = '';
function tagMatchesFilter(tag){
  if(!tagFilterText) return true;
  const name = tag === UNTAGGED ? 'untagged' : tag;
  return name.toLowerCase().indexOf(tagFilterText) >= 0;
}
let headDblTimer = 0;
function buildCategoryBlock(group){
  const isLoose = group.name === UNGROUPED;
  const wrap = document.createElement('div');
  // Ungrouped is where a tag with no category shows up, not a category to
  // file one into — so it is marked, and never accepts a drop.
  wrap.className = 'legend-group' + (isLoose || readOnlyView ? '' : ' drop-zone');
  wrap.dataset.cat = group.name;

  const head = document.createElement('div');
  head.className = 'legend-group-head';
  /* The eye acts on every tag the category declares, not only those in use. */
  const owned = isLoose ? group.tags
    : (TAG_CATS.find(c=> c.name === group.name) || {tags: group.tags}).tags;
  const allOff = owned.length > 0 && owned.every(t=> hiddenTags.has(t));
  if(isLoose) head.classList.add('legend-group-special');
  /* Folded, a category is one line. The whole heading is the target; the
     chevron says which way it goes. */
  const shut = collapsedCats.has(group.name) && !tagFilterText;
  wrap.classList.toggle('collapsed', shut);
  head.innerHTML =
    (isLoose ? `<span class="legend-group-name"><svg class="special-mark" viewBox="0 0 10 10" aria-hidden="true">` +
              `<polygon points="5,0.3 6.4,3.6 9.9,3.8 7.2,6.1 8.1,9.6 5,7.7 1.9,9.6 2.8,6.1 0.1,3.8 3.6,3.6"/></svg>Special</span>`
            : `<span class="legend-group-name">${escapeHtml(group.name)}</span>`) +
    `<span class="legend-group-fold">\u25b8</span>` +
    `<span class="legend-group-count">${group.tags.length}</span>`;
  head.classList.add('foldable');
  head.title = (shut ? 'Show this category' : 'Fold this category away') +
               (isLoose || readOnlyView ? '' : ' — double-click the name to rename it');
  head.addEventListener('click', ev=>{
    if(ev.target.closest('button')) return;
    if(headDblTimer){ clearTimeout(headDblTimer); headDblTimer = 0; return; }
    /* A moment's wait: a second click means rename. */
    headDblTimer = setTimeout(()=>{
      headDblTimer = 0;
      const shutting = !collapsedCats.has(group.name);
      foldWithMotion(wrap, shutting, ()=>{
        if(shutting) collapsedCats.add(group.name); else collapsedCats.delete(group.name);
        buildSideTabs();
      }, ()=> [...document.querySelectorAll('#tagsList .legend-group')].find(g=> g.dataset.cat === group.name));
    }, DOUBLE_CLICK_GRACE);
  });
  /* Renaming is a double click on the name, as for every name on the page. */
  if(!isLoose && !readOnlyView){
    head.addEventListener('dblclick', ev=>{
      if(ev.target.closest('button')) return;
      ev.preventDefault(); ev.stopPropagation();
      if(headDblTimer){ clearTimeout(headDblTimer); headDblTimer = 0; }
      startCategoryRename(head, group.name);
    });
  }
  const groupEye = makeEyeButton(!!allOff, owned.length
    ? (allOff ? 'Show' : 'Hide') + ' this whole category'
    : 'This category is empty — drag a tag onto it');
  // Nothing to show or hide: the eye stays, so the heading still reads
  // like every other heading, but it cannot be pressed.
  if(!owned.length) groupEye.disabled = true;
  groupEye.addEventListener('click', ev=>{
    ev.stopPropagation();
    // One gesture for the group: if any of it is showing, hide it all;
    // otherwise bring it all back.
    if(allOff) owned.forEach(t=> hiddenTags.delete(t));
    else owned.forEach(t=> hiddenTags.add(t));
    applyVisibility(); buildSideTabs();
  });
  head.insertBefore(groupEye, head.firstChild);
  if(!isLoose && !readOnlyView){
    const tools = document.createElement('span');
    tools.className = 'legend-group-tools';
    const del = document.createElement('button');
    del.type = 'button'; del.textContent = '✕'; del.title = 'Remove this category (its tags stay)';
    del.addEventListener('click', ev=>{
      ev.stopPropagation();
      confirmThen('Remove this category?', 'Its tags stay, among the unsorted ones.', ()=> removeCategory(group.name));
    });
    tools.appendChild(del);
    head.appendChild(tools);
  }
  wrap.appendChild(head);

  if(!shut) group.tags.forEach(tag=> wrap.appendChild(buildTagRow(tag, group.name)));
  return wrap;
}

/* Inside an edit: the map is replaced rather than changed in place, so the
   undo snapshot taken before still holds the old one. */
function setTagColorIn(tag, color){
  const next = Object.assign({}, SETTINGS.tagColors || {});
  if(color && !tagIsSpecial(tag)) next[tag] = color; else delete next[tag];
  if(Object.keys(next).length) SETTINGS.tagColors = next; else delete SETTINGS.tagColors;
}
function buildTagRow(tag, catName){
  const row = document.createElement('div');
  row.className = 'legend-item' + (hiddenTags.has(tag) ? ' off' : '');
  row.dataset.tag = tag;
  const count = tagCounts.get(tag) || 0;
  const displayName = tag === UNTAGGED ? 'Untagged' : tag;
  const hidden = hiddenTags.has(tag);
  /* A star on the tags that act, on the name, so rows stay aligned. */
  /* The square is the tag's colour, given to entries without their own. Tags
     that act and Untagged have none. Pressed, it opens the colour to type;
     unset shows the default ink, dashed. */
  /* A reader sees the squares but cannot press them. */
  const colorable = tag !== UNTAGGED && !tagIsSpecial(tag);
  const own = colorable ? tagColorOf(tag) : null;
  row.innerHTML =
    (colorable
      ? `<div class="swatch${own || readOnlyView ? '' : ' swatch-unset'}" style="background:${escapeHtml(own || DEFAULT_NODE_COLOR)}"` +
        (readOnlyView ? ` title="${escapeHtml(own || DEFAULT_NODE_COLOR)} — the colour of entries with this tag"` : '') + `></div>`
      : `<div class="swatch swatch-none"></div>`) +
    `<div class="name">${tagShapeHtml(displayName, {special: tagIsSpecial(tag),
                                                    reserved: tag === UNTAGGED,
                                                    why: SPECIAL_TAGS[tag]})}</div>` +
    `<div class="count">${count}</div>`;
  /* Showing and hiding is the eye, so the row can also carry a delete button. */
  const eye = makeEyeButton(hidden, (hidden ? 'Show' : 'Hide') + ' this tag');
  eye.addEventListener('click', ev=>{
    ev.stopPropagation();
    if(hiddenTags.has(tag)) hiddenTags.delete(tag);
    else hiddenTags.add(tag);
    applyVisibility();
    // The category's own eye reflects its tags, so it has to be repainted.
    buildSideTabs();
  });
  row.insertBefore(eye, row.firstChild);
  const sw = row.querySelector('.swatch');
  if(colorable && !readOnlyView && sw){
    sw.classList.add('swatch-pick');
    sw.title = own ? `${own} — the colour of entries with this tag; press to change` : 'Give this tag a colour';
    sw.addEventListener('mousedown', ev=> ev.stopPropagation());
    sw.addEventListener('click', ev=>{ ev.stopPropagation(); openTagColorBox(row, tag); });
  }
  /* A ground has two colours of its own (ruling and light): two squares in
     front of the name and a reset button after it. */
  const groundKey = groundKeyOf(tag);
  if(groundKey && readOnlyView){
    const box = document.createElement('span');
    box.className = 'ground-colors';
    GROUND_SLOTS.forEach(slot=>{
      const sq = document.createElement('div');
      sq.className = 'swatch ground-swatch';
      sq.dataset.slot = slot;
      sq.style.background = groundColorOf(groundKey, slot);
      sq.title = `${groundColorOf(groundKey, slot)} — ${slot === 'base' ? 'the ground’s ruling' : 'the light crossing it'}`;
      box.appendChild(sq);
    });
    const slot = row.querySelector('.swatch-none');
    if(slot) slot.replaceWith(box); else row.insertBefore(box, row.querySelector('.name'));
  } else if(groundKey){
    const box = document.createElement('span');
    box.className = 'ground-colors';
    GROUND_SLOTS.forEach(slot=>{
      const sq = document.createElement('div');
      const set = groundColorSet(groundKey, slot);
      sq.className = 'swatch swatch-pick ground-swatch' + (set ? '' : ' ground-default');
      sq.dataset.slot = slot;
      sq.style.background = groundColorOf(groundKey, slot);
      const what = slot === 'base' ? 'the ground’s ruling' : 'the light crossing it';
      sq.title = `${groundColorOf(groundKey, slot)} — ${what}${set ? '' : ' (the program’s)'}; press to change`;
      sq.addEventListener('mousedown', ev=> ev.stopPropagation());
      sq.addEventListener('click', ev=>{ ev.stopPropagation(); openGroundColorBox(sq, groundKey, slot); });
      box.appendChild(sq);
    });
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'ground-reset';
    reset.textContent = '\u21BA';
    reset.title = 'Put both colours back to the program’s';
    reset.disabled = !(SETTINGS.groundColors && SETTINGS.groundColors[groundKey]);
    reset.addEventListener('mousedown', ev=> ev.stopPropagation());
    reset.addEventListener('click', ev=>{
      ev.stopPropagation();
      applyEdit(()=> setGroundColorIn(groundKey, null));
    });
    const slot = row.querySelector('.swatch-none');
    if(slot) slot.replaceWith(box); else row.insertBefore(box, row.querySelector('.name'));
    row.insertBefore(reset, row.querySelector('.count'));
  } else if(!readOnlyView){
    const room = document.createElement('span');
    room.className = 'ground-reset-room';
    row.insertBefore(room, row.querySelector('.count'));
  }
  /* Untagged cannot be filed or deleted; nor can anything by a reader. */
  if(tag !== UNTAGGED && !readOnlyView){
    const del = document.createElement('button');
    del.type = 'button'; del.className = 'legend-tag-del';
    del.textContent = '\u2715';
    del.title = count ? `Remove this tag from all ${count} entries carrying it` : 'Delete this unused tag';
    del.addEventListener('click', ev=>{ ev.stopPropagation(); deleteTagEverywhere(tag, count); });
    row.appendChild(del);
  } else if(!readOnlyView){
    /* A button, like the ✕ it stands for, so both take the same font and the
       count stays in its column. */
    const room = document.createElement('button');
    room.type = 'button';
    room.disabled = true;
    room.tabIndex = -1;
    room.className = 'legend-tag-del legend-tag-del-room';
    room.textContent = '\u2715';
    room.setAttribute('aria-hidden', 'true');
    row.appendChild(room);
  }
  if(tag !== UNTAGGED && !readOnlyView){
    /* Filing a tag is carrying it: drag the row onto its category. */
    row.classList.add('draggable-row');
    row.title = `${displayName} — drag onto a category to file this tag there`;
    row.addEventListener('mousedown', ev=> beginListDrag(ev, 'tag', tag, displayName));
    /* The six dots say the row can be picked up; a finger takes them instead of
       scrolling. */
    const grip = document.createElement('span');
    grip.className = 'media-grip tag-grip';
    grip.title = 'Drag onto a category to file this tag there';
    grip.innerHTML = '<svg viewBox="0 0 8 12" aria-hidden="true"><g fill="currentColor"><circle cx="2" cy="2" r="1"/><circle cx="6" cy="2" r="1"/><circle cx="2" cy="6" r="1"/><circle cx="6" cy="6" r="1"/><circle cx="2" cy="10" r="1"/><circle cx="6" cy="10" r="1"/></g></svg>';
    grip.addEventListener('pointerdown', ev=>{ if(ev.pointerType !== 'mouse') beginListDrag(ev, 'tag', tag, displayName); });
    row.insertBefore(grip, row.firstChild);
  }
  /* A tag is renamed by pressing its name; entries, category and colour follow.
     Not a tag that acts, nor Untagged. A press ending a drag is the drag's. */
  const words = row.querySelector('.tag-text');
  if(colorable && !readOnlyView && words){
    words.classList.add('tag-renamable');
    words.title = `${displayName} — press to rename`;
    words.addEventListener('click', ev=>{
      if(words.isContentEditable || Date.now() - listDragEndedAt < 300) return;
      ev.stopPropagation();
      renameInPlace(words, tag, v=>{ if(v) renameTag(tag, v); else buildSideTabs(); }, 60);
    });
  }
  return row;
}
/* Renaming a tag (renameTag) is in part 18b, with the editor. */
/* ---- dragging a row from one list to another
   Categories of tags and the order of references are arrangements, so rows are
   carried to where they belong. */
let listDrag = null;
/* When the last drag that moved ended: the click that follows its mouseup
   belongs to the drag, not to whatever the pointer was let go over. */
let listDragEndedAt = 0;
const LIST_DRAG_THRESHOLD = 4;

/* The dragging itself is in part 18b, fetched with the editor: a reader
   picks no rows up. */
/* A field that settles on Enter or leaving it, and puts back what it had
   on Escape — the legend's words, its names and its colours alike. */
function keyField(tag, cls, value, placeholder, label, commit){
  const box = document.createElement(tag);
  if(tag === 'textarea') box.rows = 1; else box.type = 'text';
  box.className = cls;
  box.value = value;
  box.placeholder = placeholder;
  box.setAttribute('aria-label', label);
  box.spellcheck = false;
  box.addEventListener('keydown', ev=>{
    ev.stopPropagation();
    if(ev.key === 'Enter'){ ev.preventDefault(); box.blur(); }
    if(ev.key === 'Escape'){ ev.preventDefault(); box.value = value; box.blur(); }
  });
  box.addEventListener('change', ()=> commit(box.value));
  return box;
}
