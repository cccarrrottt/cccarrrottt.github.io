/* The chart as a file. Export writes the current chart into a complete copy of
   the document: drawing, editor, contents, opening with no server or account. */
const filePopover = document.getElementById('filePopover');
const fileStatusEl = document.getElementById('fileStatus');
const fileImportInput = document.getElementById('fileImportInput');

function setFileStatus(kind, msg){
  fileStatusEl.className = 'editor-status show ' + kind;
  fileStatusEl.textContent = msg;
}
function clearFileStatus(){ fileStatusEl.className = 'editor-status'; fileStatusEl.textContent = ''; }

function chartFileName(){
  const stamp = new Date().toISOString().slice(0,10);
  return `rizomatica-api-${stamp}.html`;
}

/* Handing a file over: a blob URL on an <a download>. */
function saveViaLink(text, name){
  const url = URL.createObjectURL(new Blob([text], {type:'text/html'}));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=> URL.revokeObjectURL(url), 30000);
}

/* The chart's regions as the serializers write them; chartJsonOf reads them
   into the JSON Save sends. */
function chartDataOnly(){
  const parts = writeChartParts();
  return REGION_NAMES.map(name=>
    `/* @@EDIT:${name}:START@@ */\n${parts[name]}\n/* @@EDIT:${name}:END@@ */`
  ).join('\n\n') + '\n';
}
/* The chart's contents without the page: src/chart.json with pictures inlined. */
async function exportChartData(){
  clearFileStatus();
  let out, name;
  try{
    /* A file is opened where the site's media folder is not, so the
       pictures it names go inside it. */
    out = await mediaForCopy(chartFileText());
    name = chartFileName().replace(/\.html?$/i, '') + '.json';
  }catch(e){
    setFileStatus('err', 'Export failed: ' + (e && e.message ? e.message : 'unknown error'));
    return;
  }
  saveViaLink(out, name);
  setFileStatus('ok', 'Exported as ' + name + '.');
}

async function exportChart(){
  clearFileStatus();
  let out, name;
  try{
    /* The copy is one file; opened from a disk it is its holder's own chart. */
    out = ensureFullDocument(writeChart(await readOwnSource()));
    // The copy is one file, whatever the page it came from kept beside it.
    out = await mediaForCopy(out);
    name = chartFileName();
  }catch(e){
    setFileStatus('err', 'Export failed: ' + (e && e.message ? e.message : 'unknown error'));
    return;
  }

  saveViaLink(out, name);
  setFileStatus('ok', 'Exported as ' + name + '.');
}

/* The four regions of another Rizomatica API page, read as JSON so nothing can
   run; anything not plain data is rejected. */
function readRegionArray(src, name){
  const body = extractRegion(src, name);
  if(body === null) return null;
  const open = body.indexOf('[');
  const close = body.lastIndexOf(']');
  if(open === -1 || close < open) return null;
  const literal = jsLiteralToJson(body.slice(open, close+1));
  try{
    const val = JSON.parse(literal);
    return Array.isArray(val) ? val : null;
  }catch(e){ return null; }
}

/* The array literal this file writes, read back as JSON by a scanner that never
   touches string contents. */
function jsLiteralToJson(src){
  const isIdStart = c=> /[A-Za-z_$]/.test(c);
  const isIdPart  = c=> /[A-Za-z0-9_$]/.test(c);
  // Pieces, so the trailing-comma pass below can tell a comma in the
  // structure from one inside a string.
  const parts = [];                     // {s:string, str:boolean}
  let i = 0;
  const n = src.length;
  while(i < n){
    const ch = src[i];
    if(ch === "'" || ch === '"'){
      const quote = ch;
      let val = '';
      i++;
      while(i < n && src[i] !== quote){
        if(src[i] === '\\'){
          const e = src[i+1];
          i += 2;
          if(e === 'n') val += '\n';
          else if(e === 'r') val += '\r';
          else if(e === 't') val += '\t';
          else if(e === 'b') val += '\b';
          else if(e === 'f') val += '\f';
          else if(e === 'v') val += '\v';
          else if(e === '0') val += '\0';
          else if(e === 'u'){
            if(src[i] === '{'){
              const end = src.indexOf('}', i);
              val += String.fromCodePoint(parseInt(src.slice(i+1, end), 16) || 0);
              i = end + 1;
            } else { val += String.fromCharCode(parseInt(src.substr(i, 4), 16) || 0); i += 4; }
          }
          else if(e === 'x'){ val += String.fromCharCode(parseInt(src.substr(i, 2), 16) || 0); i += 2; }
          else if(e === '\n'){ /* a line continuation contributes nothing */ }
          else val += e;                 // \' \" \\ and anything else stands for itself
        } else { val += src[i]; i++; }
      }
      i++;                               // the closing quote
      parts.push({s: JSON.stringify(val), str: true});
      continue;
    }
    if(ch === '/' && src[i+1] === '/'){ while(i < n && src[i] !== '\n') i++; continue; }
    if(ch === '/' && src[i+1] === '*'){ const e = src.indexOf('*/', i+2); i = e < 0 ? n : e + 2; continue; }
    if(isIdStart(ch)){
      let j = i;
      while(j < n && isIdPart(src[j])) j++;
      const word = src.slice(i, j);
      let k = j;
      while(k < n && /\s/.test(src[k])) k++;
      if(src[k] === ':'){                // a bare object key, and only there
        parts.push({s: JSON.stringify(word) + ':', str: false});
        i = k + 1;
        continue;
      }
      // The tuple slots that read `undefined` mean "absent"; JSON says null.
      parts.push({s: (word === 'undefined') ? 'null' : word, str: false});
      i = j;
      continue;
    }
    parts.push({s: ch, str: false});
    i++;
  }
  /* Trailing commas, resolved on the pieces rather than on the text: a
     comma inside a string is part of somebody's sentence. */
  for(let a = 0; a < parts.length; a++){
    if(parts[a].str || parts[a].s.trim() !== ',') continue;
    for(let b = a + 1; b < parts.length; b++){
      if(parts[b].str) break;
      const t = parts[b].s.trim();
      if(t === '') continue;
      if(t === ']' || t === '}') parts[a].s = '';
      break;
    }
  }
  return parts.map(x=> x.s).join('');
}

// The same reader for the one region that holds an object: wrapped in brackets,
// then unwrapped.
function readRegionObject(src, name){
  const body = extractRegion(src, name);
  if(body === null) return null;
  const open = body.indexOf('{'), close = body.lastIndexOf('}');
  if(open === -1 || close < open) return null;
  try{
    const val = JSON.parse(jsLiteralToJson('[' + body.slice(open, close+1) + ']'));
    return (Array.isArray(val) && val[0] && typeof val[0] === 'object') ? val[0] : null;
  }catch(e){ return null; }
}
/* The chart in a file as plain values, whatever its form: this page's JSON, a
   page with it inside, or the regions of pages before 0.23. */
function chartOfText(text){
  if(/^\s*\{/.test(text)){
    let d;
    try{ d = JSON.parse(text); }catch(e){ throw new Error('that file is not a chart: it reads as JSON, but not as JSON that parses.'); }
    const c = chartOfJson(d);
    if(!c) throw new Error('that file has no Rizomatica API chart in it.');
    return c;
  }
  const at = chartSpanIn(text);
  if(at){
    let d;
    try{ d = JSON.parse(text.slice(at.from, at.to)); }catch(e){ throw new Error('that page’s chart is not JSON that parses.'); }
    const c = chartOfJson(d);
    if(!c) throw new Error('that page has no Rizomatica API chart in it.');
    return c;
  }
  return {nodes: readRegionArray(text, 'NODES'), edgeStyles: readRegionArray(text, 'EDGESTYLES'),
          stickers: readRegionArray(text, 'STICKERS'), media: readRegionArray(text, 'MEDIA'),
          comments: readRegionArray(text, 'COMMENTS'), tagCats: readRegionArray(text, 'TAGCATS'),
          refs: readRegionArray(text, 'REFS'), settings: readRegionObject(text, 'SETTINGS')};
}
/* The chart as JSON with every item a record (chart.schema.json), made from the
   regions as written, so it carries what a Save would. */
function chartJsonOf(text){
  const c = chartOfText(text);
  const settings = Object.assign({}, c.settings || {});
  delete settings.format;
  const records = (c.nodes || []).map(it=> recordOfEntry(entryInMemory(it)));
  return {
    $schema: SITE_BASE + '/chart.schema.json',
    format: DATA_FORMAT,
    nodes: records.filter(r=> r.shape !== 'split'),
    // A split is a point on a line, kept apart from the entries (see chartOfJson).
    splits: records.filter(r=> r.shape === 'split').map(splitRecordOf),
    edgeStyles: c.edgeStyles || [], stickers: c.stickers || [], media: c.media || [],
    comments: c.comments || [], tagCats: c.tagCats || [], refs: c.refs || [], settings
  };
}
function importChartFromText(text){
  const c = chartOfText(text);
  const listed = c.nodes;
  if(!listed || !listed.length){
    throw new Error('that file has no Rizomatica API chart in it.');
  }
  const nodesIn = listed.map(entryInMemory);
  const stylesIn = c.edgeStyles || [];
  const stickersIn = sanitizeStickers(c.stickers || []);
  const mediaIn = sanitizeMedia(c.media || []);
  const commentsIn = c.comments || [];
  /* An older file without categories is a chart with none. */
  const catsIn = sanitizeTagCats(c.tagCats || []);
  const refsIn = sanitizeRefs(c.refs || []);
  /* And the chart's own settings. */
  const settingsIn = c.settings;
  /* A file written in a form this page does not know yet is a file from a
     newer page; read by this one it would come out partly, and wrongly. */
  if(settingsIn && typeof settingsIn.format === 'number' && settingsIn.format > DATA_FORMAT){
    throw new Error('that chart was saved by a newer version of the page. Open it there, or update this copy.');
  }
  // Validate before replacing anything, so a bad file leaves the open
  // chart untouched rather than half-overwritten.
  validateNodes(nodesIn);
  validateEdgeStyles(stylesIn);
  applyEdit(()=>{
    workingNodes = nodesIn;
    refill(EDGE_STYLES, stylesIn);
    refill(STICKERS, stickersIn);
    refill(MEDIA, mediaIn);
    refill(COMMENTS, commentsIn);
    refill(TAG_CATS, catsIn);
    refill(REFS, refsIn);
    if(settingsIn && typeof settingsIn.refColor === 'string' &&
       /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(settingsIn.refColor)){
      SETTINGS.refColor = settingsIn.refColor;
    } else {
      /* Like the legend below: a file that names no colour for its
         citations has the default one, not whatever the chart it
         replaced had been given. */
      SETTINGS.refColor = DEFAULT_REF_COLOR;
    }
    // How its numbers are written belongs to the chart too.
    if(settingsIn && REF_STYLES.includes(settingsIn.refStyle) && settingsIn.refStyle !== 'square') SETTINGS.refStyle = settingsIn.refStyle;
    else delete SETTINGS.refStyle;
    ['refBold', 'refItalic'].forEach(k=>{ if(settingsIn && settingsIn[k] === true) SETTINGS[k] = true; else delete SETTINGS[k]; });
    /* What the + menu puts down, and what the chart does when it is read,
       are the chart's as well (46-hand-tools.js, 47-scenarios.js). */
    const presetsIn = cleanPresets(settingsIn && settingsIn.presets);
    if(Object.keys(presetsIn).length) SETTINGS.presets = presetsIn; else delete SETTINGS.presets;
    if(settingsIn && settingsIn.hops === false) SETTINGS.hops = false; else delete SETTINGS.hops;
    const backgroundIn = cleanBackground(settingsIn && settingsIn.background);
    if(backgroundIn) SETTINGS.background = backgroundIn; else delete SETTINGS.background;
    const templatesIn = cleanNodeTemplates(settingsIn && settingsIn.nodeTemplates);
    if(templatesIn.length) SETTINGS.nodeTemplates = templatesIn; else delete SETTINGS.nodeTemplates;
    const scenariosIn = cleanScenarios(settingsIn && settingsIn.scenarios);
    if(scenariosIn.length) SETTINGS.scenarios = scenariosIn; else delete SETTINGS.scenarios;
    /* The legend's words belong to the chart they describe: brought in
       with it, and not left over from the chart it replaced. */
    const legendIn = cleanLegend(settingsIn && settingsIn.legend);
    if(Object.keys(legendIn).length) SETTINGS.legend = legendIn; else delete SETTINGS.legend;
    const rowsIn = cleanLegendRows(settingsIn);
    const tagColorsIn = cleanTagColors(settingsIn && settingsIn.tagColors);
    if(Object.keys(tagColorsIn).length) SETTINGS.tagColors = tagColorsIn; else delete SETTINGS.tagColors;
    const groundIn = cleanGroundColors(settingsIn && settingsIn.groundColors);
    if(Object.keys(groundIn).length) SETTINGS.groundColors = groundIn; else delete SETTINGS.groundColors;
    const figuresIn = cleanFigureTemplates(settingsIn && settingsIn.figures);
    if(figuresIn.length) SETTINGS.figures = figuresIn; else delete SETTINGS.figures;
    const mediaTypesIn = cleanMediaTypes(settingsIn && settingsIn.mediaTypes);
    if(mediaTypesIn.length) SETTINGS.mediaTypes = mediaTypesIn; else delete SETTINGS.mediaTypes;
    const inkIn = cleanInk(settingsIn && settingsIn.ink);
    if(inkIn.length) SETTINGS.ink = inkIn; else delete SETTINGS.ink;
    const fontsIn = cleanFonts(settingsIn && settingsIn.fonts);
    if(fontsIn.length) SETTINGS.fonts = fontsIn; else delete SETTINGS.fonts;
    ['legendNames', 'legendHidden', 'legendAdded', 'legendOwn', 'legendIcons'].forEach(k=>{
      if(rowsIn[k]) SETTINGS[k] = rowsIn[k]; else delete SETTINGS[k];
    });
    /* The chart's name and words (showChartWords) are the file's: a file naming
       none is not given the replaced chart's. */
    ['title', 'description', 'about'].forEach(k=>{
      const v = settingsIn && typeof settingsIn[k] === 'string' ? settingsIn[k] : '';
      if(v.trim()) SETTINGS[k] = v; else delete SETTINGS[k];
    });
    const formerIn = cleanFormerIds(settingsIn && settingsIn.formerIds);
    if(Object.keys(formerIn).length) SETTINGS.formerIds = formerIn; else delete SETTINGS.formerIds;
    // Last, so a step that adds an entry adds it to the chart coming in.
    migrateChart(chartFormatOf(settingsIn));
    rebuildStickerMap();
    rebuildMediaMap();
  });
  return nodesIn.length;
}

fileImportInput.addEventListener('change', ()=>{
  const file = fileImportInput.files && fileImportInput.files[0];
  fileImportInput.value = '';
  if(!file) return;
  const reader = new FileReader();
  reader.onerror = ()=> setFileStatus('err', 'Could not read that file.');
  reader.onload = ()=>{
    try{
      /* A read-only viewer's applyEdit is a no-op, so the import silently
         did nothing while this line congratulated them on it. */
      if(readOnlyView){
        setFileStatus('err', 'This copy is read-only, so nothing was imported.');
        return;
      }
      const n = importChartFromText(String(reader.result));
      setFileStatus('ok', `Imported ${n} ${n === 1 ? 'entry' : 'entries'}. Press Save to keep it.`);
    }catch(e){
      setFileStatus('err', 'Import failed: ' + (e && e.message ? e.message : 'unknown error'));
    }
  };
  reader.readAsText(file);
});

document.getElementById('fileToggle').onclick = ()=>{
  const willOpen = !filePopover.classList.contains('open');
  closeToolbarMenus('filePopover');
  clearFileStatus();
  const forget = document.getElementById('fileForget');
  forget.style.display = (!ON_SITE && STORAGE_OK && readStoredChart()) ? '' : 'none';
  filePopover.classList.toggle('open', willOpen);
  if(willOpen) placeUnderButton(filePopover, document.getElementById('fileToggle'));
};
document.getElementById('fileClose').onclick = ()=> filePopover.classList.remove('open');
filePopover.addEventListener('click', ev=> ev.stopPropagation());
document.getElementById('fileExport').onclick = (ev)=>{ ev.stopPropagation(); exportChart(); };
document.getElementById('fileExportJson').onclick = (ev)=>{ ev.stopPropagation(); exportChartData(); };
/* The chart as a picture: the on-screen SVG cut loose, framed on everything
   drawn, with computed styles written onto each element since a lone SVG has no
   stylesheet. */
const PICTURE_SKIP = '#lodLayer, #underGlowLayer, #bendLayer, #guideLayer, #leaderPickLayer, #leaderHitLayer, ' +
  '#alignGrid, #suggestionLayer, .node-handles, .marquee, .connector-rubber, .textbox-frame, title';
const PICTURE_PROPS = ['fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity',
  'stroke-dasharray', 'stroke-dashoffset', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit',
  'opacity', 'visibility', 'font-family', 'font-size', 'font-weight', 'font-style', 'text-anchor',
  'dominant-baseline', 'letter-spacing', 'font-variant', 'text-decoration', 'paint-order', 'marker-start', 'marker-mid',
  'marker-end', 'filter', 'mask', 'clip-path', 'mix-blend-mode', 'vector-effect', 'color',
  'transform', 'transform-origin', 'transform-box'];
function pictureBounds(){
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  [bgLayer, backLayer, edgeLayer, nodeLayer, arrowLayer, frontLayer, bioCardLayer].forEach(layer=>{
    let b = null;
    try{ b = layer.getBBox(); }catch(e){ b = null; }
    if(!b || !(b.width || b.height)) return;
    x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y);
    x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height);
  });
  if(!Number.isFinite(x0)) return null;
  const pad = 40;
  return {x: Math.floor(x0 - pad), y: Math.floor(y0 - pad),
          w: Math.ceil(x1 - x0 + pad*2), h: Math.ceil(y1 - y0 + pad*2)};
}
function pictureGround(){
  for(let e = svg; e && e.nodeType === 1; e = e.parentElement){
    const c = getComputedStyle(e).backgroundColor;
    if(c && c !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(c)) return c;
  }
  return '#ffffff';
}
/* What a bare element of each kind computes to, to compare against. */
function pictureDefaults(probe, tag){
  if(!pictureDefaults.memo) pictureDefaults.memo = new Map();
  let d = pictureDefaults.memo.get(tag);
  if(!d){
    const e = document.createElementNS(NS, tag);
    probe.appendChild(e);
    const cs = getComputedStyle(e);
    d = {};
    PICTURE_PROPS.forEach(p=>{ d[p] = cs.getPropertyValue(p); });
    e.remove();
    pictureDefaults.memo.set(tag, d);
  }
  return d;
}
/* The drawing as one self-contained SVG, taken in one go; far-view patches are
   set aside for the moment. */
function chartPictureSvg(){
  const bounds = pictureBounds();
  if(!bounds) throw new Error('there is nothing on the chart to draw.');
  const body = document.body;
  const lod = body.classList.contains('lod');
  if(lod) body.classList.remove('lod');
  /* A site's icon is fetched from elsewhere and cannot go into the
     picture, so the arrow it stands in for is drawn instead. */
  const iconed = Array.from(svg.querySelectorAll('.node-link.has-icon'));
  iconed.forEach(g=> g.classList.remove('has-icon'));
  const probe = document.createElementNS(NS, 'g');
  svg.appendChild(probe);
  let out;
  try{
    const copy = svg.cloneNode(true);
    const live = [svg, ...svg.querySelectorAll('*')];
    const dead = [copy, ...copy.querySelectorAll('*')];
    // Hidden things are dropped rather than carried with display:none.
    for(let i = 0; i < live.length; i++){
      const a = live[i], b = dead[i];
      if(a === probe){ b.remove(); continue; }
      if(i && a.matches && a.matches(PICTURE_SKIP)){ b.remove(); continue; }
      const cs = getComputedStyle(a);
      if(i && cs.display === 'none'){ b.remove(); continue; }
      b.removeAttribute('class');
      /* The chart's own bookkeeping is not part of the picture — and some
         of it is joined with a NUL, which no XML file may contain. */
      Array.from(b.attributes).forEach(at=>{ if(at.name.startsWith('data-')) b.removeAttribute(at.name); });
      if(i === 0) continue;
      const d = pictureDefaults(probe, a.localName);
      const style = [];
      /* An element placed by its transform attribute keeps it; the view's pan
         and zoom is not carried. */
      const placed = a === viewport || a.hasAttribute('transform');
      PICTURE_PROPS.forEach(p=>{
        if(placed && p.startsWith('transform')) return;
        const v = cs.getPropertyValue(p);
        if(v && v !== d[p]) style.push(p + ':' + v);
      });
      if(style.length) b.setAttribute('style', style.join(';'));
      else b.removeAttribute('style');
    }
    /* Anything fetched from elsewhere: a picture may not fetch. One of the
       chart's own files is kept for now, and carried in by chartPictureText. */
    copy.querySelectorAll('image').forEach(im=>{
      const href = chartSrcOf(im.getAttribute('href') || im.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || '');
      if(!/^data:/i.test(href) && !mediaRefKind(href)) im.remove();
    });
    const vp = copy.querySelector('#viewport');
    if(vp) vp.removeAttribute('transform');
    copy.removeAttribute('id');
    copy.removeAttribute('style');
    copy.setAttribute('xmlns', NS);
    copy.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
    copy.setAttribute('viewBox', `${bounds.x} ${bounds.y} ${bounds.w} ${bounds.h}`);
    copy.setAttribute('width', bounds.w);
    copy.setAttribute('height', bounds.h);
    const ground = document.createElementNS(NS, 'rect');
    ground.setAttribute('x', bounds.x); ground.setAttribute('y', bounds.y);
    ground.setAttribute('width', bounds.w); ground.setAttribute('height', bounds.h);
    ground.setAttribute('fill', pictureGround());
    copy.insertBefore(ground, copy.firstChild);
    out = {copy, bounds};
  } finally {
    probe.remove();
    iconed.forEach(g=> g.classList.add('has-icon'));
    if(lod) body.classList.add('lod');
  }
  return out;
}
/* Which characters of which faces the picture uses. */
function pictureFaces(copy){
  const used = new Map();
  copy.querySelectorAll('text, tspan').forEach(t=>{
    const fam = ((t.getAttribute('style') || '').match(/font-family:([^;]*)/) || [])[1];
    if(!fam) return;
    fam.split(',').forEach(f=>{
      const name = f.trim().replace(/^["']|["']$/g, '');
      if(!name) return;
      if(!used.has(name)) used.set(name, new Set());
      const set = used.get(name);
      for(const ch of t.textContent) set.add(ch.codePointAt(0));
    });
  });
  return used;
}
function inUnicodeRange(range, cps){
  if(!range) return true;
  const spans = range.split(',').map(r=>{
    const m = r.trim().replace(/^U\+/i, '').split('-');
    const a = parseInt(m[0].replace(/\?/g, '0'), 16), b = parseInt((m[1] || m[0]).replace(/\?/g, 'F'), 16);
    return [a, b];
  });
  for(const cp of cps) if(spans.some(([a, b])=> cp >= a && cp <= b)) return true;
  return false;
}
async function pictureFontCss(copy){
  /* Every stylesheet the faces came from: the interface's, and one more
     for each face an entry asked for (askForFace). */
  const links = [...document.querySelectorAll('link[rel="stylesheet"][href*="fonts.googleapis.com"]')];
  const used = pictureFaces(copy);
  if(!used.size) return '';
  /* The chart's own faces go in whole, from their own bytes: there is
     no host to ask for a part of one. */
  const own = [];
  for(const f of fontOptions()){
    if(!f.own || !used.has(f.face)) continue;
    const src = /^data:/.test(f.src) ? f.src : await mediaRefData(f.src);
    if(src) own.push(`@font-face{font-family:'${f.face}';src:url(${src});}`);
  }
  if(!links.length) return own.join('\n');
  let css = '';
  for(const link of links){
    try{
      const r = await fetch(link.href);
      if(r.ok) css += await r.text() + '\n';
    }catch(e){}
  }
  if(!css) return own.join('\n');
  const blocks = css.match(/@font-face\s*{[^}]*}/g) || [];
  const keep = [];
  for(const block of blocks){
    const fam = ((block.match(/font-family:\s*['"]?([^;'"]+)/) || [])[1] || '').trim();
    const cps = used.get(fam);
    if(!cps || !cps.size) continue;
    if(!inUnicodeRange((block.match(/unicode-range:\s*([^;]+)/) || [])[1], cps)) continue;
    const url = (block.match(/url\(([^)]+)\)/) || [])[1];
    if(!url) continue;
    try{
      const r = await fetch(url.replace(/^['"]|['"]$/g, ''));
      if(!r.ok) continue;
      const data = await blobDataUrl(await r.blob());
      keep.push(block.replace(/url\([^)]+\)/, 'url(' + data + ')'));
    }catch(e){}
  }
  return keep.concat(own).join('\n');
}
async function chartPictureText(){
  const {copy, bounds} = chartPictureSvg();
  for(const im of copy.querySelectorAll('image')){
    const href = chartSrcOf(im.getAttribute('href') || im.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || '');
    if(!mediaRefKind(href)) continue;
    const uri = await mediaRefData(href);
    if(!uri){ im.remove(); continue; }
    im.setAttribute('href', uri);
    if(im.hasAttributeNS('http://www.w3.org/1999/xlink', 'href')) im.setAttributeNS('http://www.w3.org/1999/xlink', 'href', uri);
  }
  const fonts = await pictureFontCss(copy);
  if(fonts){
    const st = document.createElementNS(NS, 'style');
    st.textContent = fonts;
    copy.insertBefore(st, copy.firstChild);
  }
  // Whatever else XML forbids that a text on the chart might hold.
  const xml = new XMLSerializer().serializeToString(copy).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  return {text: '<?xml version="1.0" encoding="UTF-8"?>\n' + xml, bounds};
}
/* Twice the chart's own size, unless that is more than a browser will
   paint onto one canvas — then as large as it will. */
function pictureScale(w, h){
  return Math.max(0.1, Math.min(2, 16000 / w, 16000 / h, Math.sqrt(120e6 / (w * h))));
}
async function chartPicturePng(){
  const {text, bounds} = await chartPictureText();
  const url = URL.createObjectURL(new Blob([text], {type:'image/svg+xml'}));
  try{
    const img = new Image();
    await new Promise((ok, no)=>{ img.onload = ok; img.onerror = ()=> no(new Error('the browser could not paint the drawing.')); img.src = url; });
    const k = pictureScale(bounds.w, bounds.h);
    const cv = document.createElement('canvas');
    cv.width = Math.round(bounds.w * k); cv.height = Math.round(bounds.h * k);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    return await new Promise((ok, no)=> cv.toBlob(b=> b ? ok(b) : no(new Error('the picture is too large to paint.')), 'image/png'));
  } finally { URL.revokeObjectURL(url); }
}
function saveBlobViaLink(blob, name){
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=> URL.revokeObjectURL(url), 30000);
}
async function exportPicture(kind){
  clearFileStatus();
  setFileStatus('', 'Drawing the picture…');
  const name = chartFileName().replace(/\.html$/, '.' + kind);
  try{
    const blob = kind === 'png' ? await chartPicturePng()
      : new Blob([(await chartPictureText()).text], {type:'image/svg+xml'});
    saveBlobViaLink(blob, name);
    setFileStatus('ok', 'Exported as ' + name + '.');
  }catch(e){
    setFileStatus('err', 'The picture was not made: ' + ((e && e.message) || 'unknown error'));
  }
}
document.getElementById('fileExportPng').onclick = (ev)=>{ ev.stopPropagation(); exportPicture('png'); };
document.getElementById('fileExportSvg').onclick = (ev)=>{ ev.stopPropagation(); exportPicture('svg'); };
document.getElementById('fileImport').onclick = (ev)=>{ ev.stopPropagation(); fileImportInput.click(); };
document.getElementById('fileForget').onclick = (ev)=>{
  ev.stopPropagation();
  try{ localStorage.removeItem(STORE_KEY); }catch(e){}
  setFileStatus('ok', 'Forgotten. Reload to go back to what is in the file itself.');
};

/* Who may edit. Only the published site has a reader, who becomes an editor
   once the write service confirms the owner (36-site-owner.js). Not a lock: the
   service is what refuses a write. */
function markReadOnly(){
  if(readOnlyView) return;
  readOnlyView = true;
  document.body.classList.add('read-only');
  if(inkTool) setInkTool(null);   // a reader holds no pencil
  setSaveState(null);
  // May run during load before these panels exist; each is tried separately.
  try{ closeEditForm(); }catch(e){}
  try{ closeEdgePopover(); }catch(e){}
  /* …and drawn again, as markEditable does: some controls ask readOnlyView
     while they are built. */
  try{ if(nodes.size) rebuildChart(); }catch(e){}
}
/* On the site every visitor starts as a reader from the first frame; the owner
   is let back in by markEditable once the service confirms them (SITE_API,
   36-site-owner). */
if(ON_SITE) markReadOnly();
/* The owner's look at the chart as a reader: markReadOnly, and back without
   throwing anything unsaved away. */
let readerPreview = false;
document.getElementById('readerToggle').addEventListener('click', ()=> setReaderPreview(!readerPreview));
/* The write service's answer when the account signed in is not the
   chart's owner (siteError in 36-site-owner.js). */
function isReadOnlyError(e){
  return !!e && e.code === 'not_writer';
}

/* Suggestions: a reader's suggestion becomes an issue in the chart's repository
   under their own GitHub account, not a part of the chart. */
const commentsOverlay = document.getElementById('commentsOverlay');
const commentsToggle = document.getElementById('commentsToggle');
const commentKind = document.getElementById('commentStatus');
const commentText = document.getElementById('commentText');
const commentTitle = document.getElementById('commentTitle');
const commentList = document.getElementById('commentList');
const commentMsgEl = document.getElementById('commentStatusMsg');
const suggestAbout = document.getElementById('suggestAbout');
const suggestSignInBtn = document.getElementById('suggestSignIn');
/* GitHub's mark, for what goes to GitHub. */
const GITHUB_MARK_SVG = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="currentColor">' +
  '<path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>';
const GITHUB_OUT_SVG = '<svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true" fill="none" stroke="currentColor" ' +
  'stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 2.5h5v5M9.5 2.5L3 9"/></svg>';
const suggestSubmitBtn = document.getElementById('commentSubmit');
const detailSuggest = document.getElementById('detailSuggest');
const COMMENT_KINDS = ['correction','addition','deletion'];
const SUGGESTIONS_ON = ON_SITE && !!SITE_API;
/* The entry the next suggestion is about, or null for the chart as a whole. */
let suggestEntry = null;
let suggestBusy = false;

function setCommentMsg(kind, msg){
  commentMsgEl.className = 'editor-status show ' + kind;
  commentMsgEl.textContent = msg;
}
function clearCommentMsg(){ commentMsgEl.className = 'editor-status'; commentMsgEl.textContent = ''; }
function suggestionsOpen(){ return commentsOverlay.classList.contains('open'); }
function suggestSignedIn(){ return !!(siteSession() && (siteOwner || siteReader)); }
function entryName(id){
  const n = id && nodes.get(id);
  return n ? (stripMarkup(n.label || '').replace(/\s+/g, ' ').trim() || id) : null;
}

/* What the form says it is about, and what can be done from it — signed
   in or not, and whether the service has answered yet. */
function paintSuggestForm(){
  const name = entryName(suggestEntry);
  suggestAbout.textContent = '';
  const lead = document.createElement('span');
  lead.textContent = name ? 'About ' : 'About the chart as a whole';
  suggestAbout.appendChild(lead);
  if(name){
    const b = document.createElement('b');
    b.textContent = name;
    const clear = document.createElement('button');
    clear.type = 'button'; clear.className = 'editor-btn';
    clear.textContent = 'The whole chart instead';
    clear.onclick = ()=>{ suggestEntry = null; paintSuggestForm(); };
    suggestAbout.append(b, clear);
  }
  const signed = suggestSignedIn();
  suggestSignInBtn.hidden = signed;
  suggestSubmitBtn.hidden = !signed;
  suggestSubmitBtn.disabled = suggestBusy;
  commentKind.disabled = commentText.disabled = !signed;
  if(commentTitle) commentTitle.disabled = !signed;
  suggestSubmitBtn.title = signed ? `Posted as ${siteOwner || siteReader}, as an issue in the chart’s repository on GitHub` : '';
}

function openSuggestions(entry){
  if(!SUGGESTIONS_ON) return;
  suggestEntry = entry && nodes.has(entry) ? entry : null;
  clearCommentMsg();
  paintSuggestForm();
  commentsOverlay.classList.add('open');
  loadSuggestions();
}

/* The open suggestions, from the service. */
async function loadSuggestions(){
  if(!SUGGESTIONS_ON) return;
  if(!suggestSignedIn()){ await loadPublicSuggestions(); return; }
  let answer = null;
  try{ answer = await siteRequest('/suggestions'); }catch(e){}
  if(!answer){ renderSuggestions('The suggestions could not be fetched — no connection to the service.'); return; }
  const {res, body} = answer;
  if(res.status === 401){ forgetSiteSession(); paintSuggestForm(); renderSuggestions('Your sign-in has run out. Sign in again to see the suggestions.'); return; }
  if(!res.ok || !body || !Array.isArray(body.suggestions)){
    renderSuggestions((body && body.error) ? 'The service said: ' + body.error : 'The suggestions could not be fetched.');
    return;
  }
  siteSuggestions = body.suggestions;
  renderSuggestions();
  paintSuggestionMarks();
}

/* Signed out, the list is read from GitHub directly: the issues are public,
   within GitHub's sixty reads an hour. */
const SUGGESTION_MARK = 'rhizome-suggestion:';
const SUGGESTION_PAGES = 3;
function readSuggestionIssue(issue){
  if(!issue || issue.pull_request || typeof issue.body !== 'string') return null;
  const at = issue.body.lastIndexOf('<!-- ' + SUGGESTION_MARK);
  if(at < 0) return null;
  const end = issue.body.indexOf(' -->', at);
  let mark;
  try{ mark = JSON.parse(decodeURIComponent(issue.body.slice(at + 5 + SUGGESTION_MARK.length, end < 0 ? undefined : end))); }
  catch(e){ return null; }
  if(!mark || COMMENT_KINDS.indexOf(mark.kind) < 0) return null;
  const head = mark.kind[0].toUpperCase() + mark.kind.slice(1) + ': ';
  const t = mark.titled && typeof issue.title === 'string' ? issue.title : '';
  return {number: issue.number, kind: mark.kind, entry: typeof mark.entry === 'string' ? mark.entry : null,
          title: t ? (t.startsWith(head) ? t.slice(head.length) : t).trim() || null : null,
          text: issue.body.slice(0, at).replace(/\s+$/, ''), login: issue.user && issue.user.login,
          at: String(issue.created_at || '').slice(0, 10), url: issue.html_url};
}
async function loadPublicSuggestions(){
  const out = [];
  try{
    // On the site the service reads them, so the chart's repository may be private.
    if(ON_SITE && SITE_API){
      const res = await fetch(SITE_API + '/suggestions/open');
      const got = res.ok ? await res.json() : null;
      if(!got || !Array.isArray(got.suggestions)){ renderSuggestions('The suggestions could not be fetched.'); return; }
      got.suggestions.forEach(x=> out.push(x));
    }
    else for(let n = 1; n <= SUGGESTION_PAGES; n++){
      const res = await fetch(`https://api.github.com/repos/${DATA_PLACE.repo}/issues?state=open&per_page=100&page=${n}`,
                              {headers: {'Accept': 'application/vnd.github+json'}});
      if(!res.ok){
        renderSuggestions(res.status === 403 || res.status === 429
          ? 'GitHub is not answering this browser for a while. Sign in to see the suggestions now.'
          : 'The suggestions could not be fetched from GitHub.');
        return;
      }
      const page = await res.json();
      if(!Array.isArray(page)) break;
      page.forEach(i=>{ const s = readSuggestionIssue(i); if(s) out.push(s); });
      if(page.length < 100) break;
    }
  }catch(e){
    renderSuggestions('The suggestions could not be fetched — no connection to GitHub.');
    return;
  }
  // Signed in while this was on its way: the service's answer is the one.
  if(suggestSignedIn()) return;
  siteSuggestions = out;
  renderSuggestions();
  paintSuggestionMarks();
}

/* Every string here came from a GitHub account that is not this page's
   owner, so all of it goes in as text — none of it as markup. */
function renderSuggestions(empty){
  commentList.innerHTML = '';
  const list = siteSuggestions || [];
  if(empty || !list.length){
    const p = document.createElement('div');
    p.className = 'comment-empty';
    p.textContent = empty || 'Nothing open — no suggestions waiting.';
    commentList.appendChild(p);
    return;
  }
  list.forEach(c=>{
    const kind = COMMENT_KINDS.includes(c.kind) ? c.kind : 'correction';
    const item = document.createElement('div');
    item.className = 'comment-item k-' + kind;

    const head = document.createElement('div');
    head.className = 'comment-head';
    const who = document.createElement('span');
    who.className = 'comment-who'; who.textContent = c.login || 'someone';
    const kindEl = document.createElement('span');
    kindEl.className = 'comment-kind'; kindEl.textContent = kind;
    const when = document.createElement('span');
    when.textContent = c.at || '';
    head.append(who, kindEl, when);

    const about = document.createElement('div');
    about.className = 'comment-about';
    const name = entryName(c.entry);
    if(name){
      const go = document.createElement('button');
      go.type = 'button'; go.className = 'comment-entry';
      go.textContent = name;
      go.title = 'Show this entry on the chart';
      go.onclick = ()=>{ commentsOverlay.classList.remove('open'); selectNode(c.entry); flyToNode(c.entry); };
      about.append('About ', go);
    } else {
      // An entry since deleted or renamed out of existence reads as what it was.
      about.textContent = c.entry ? `About an entry no longer on the chart (${c.entry})` : 'About the chart as a whole';
    }

    /* The reader's own title, when they gave one, heads what they wrote. */
    const title = document.createElement('div');
    title.className = 'comment-title';
    title.textContent = c.title || '';
    title.hidden = !c.title;

    const body = document.createElement('div');
    body.className = 'comment-body';
    body.textContent = c.text || '';

    const actions = document.createElement('div');
    actions.className = 'comment-actions';
    if(/^https:\/\/github\.com\//.test(c.url || '')){
      const link = document.createElement('a');
      link.href = c.url; link.target = '_blank'; link.rel = 'noopener noreferrer';
      link.className = 'editor-btn suggest-gh'; link.innerHTML = GITHUB_MARK_SVG + GITHUB_OUT_SVG;
      link.title = 'Open it on GitHub'; link.setAttribute('aria-label', 'On GitHub');
      actions.appendChild(link);
    }
    /* Done is a green round tick, Decline a red square cross. */
    // Closing one is the owner's; an editor writes the chart, not its replies.
    if(siteOwner && !siteEditor){
      const done = document.createElement('button');
      done.type = 'button'; done.className = 'suggest-done';
      done.innerHTML = '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M3.4 8.4l3 3 6.2-6.6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      done.title = 'Done: close it as done'; done.setAttribute('aria-label', 'Done');
      done.onclick = ()=> resolveSuggestion(c, 'completed', done);
      const no = document.createElement('button');
      no.type = 'button'; no.className = 'suggest-decline';
      /* The tick's size and nearly its weight, so the cross is crisp. */
      no.innerHTML = '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M4.6 4.6l6.8 6.8M11.4 4.6l-6.8 6.8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
      no.title = 'Decline: close it as not planned'; no.setAttribute('aria-label', 'Decline');
      no.onclick = ()=> resolveSuggestion(c, 'not_planned', no);
      actions.append(done, no);
    }
    item.append(head, about, title, body, actions);
    commentList.appendChild(item);
  });
}

async function resolveSuggestion(c, reason, btn){
  btn.disabled = true;
  let answer = null;
  try{
    answer = await siteRequest('/resolve', {method:'POST', headers:{'Content-Type':'application/json'},
                                            body: JSON.stringify({number: c.number, reason})});
  }catch(e){}
  if(!answer || !answer.res.ok){
    btn.disabled = false;
    setCommentMsg('err', (answer && answer.body && answer.body.error) ? 'Not closed: ' + answer.body.error : 'Not closed — no connection to the service.');
    return;
  }
  siteSuggestions = (siteSuggestions || []).filter(x=> x.number !== c.number);
  renderSuggestions();
  paintSuggestionMarks();
}

/* Enter posts, Shift+Enter breaks the line, as in the rich fields. */
/* Enter in the title goes on to the words: a suggestion is not finished
   when its title is. */
if(commentTitle) commentTitle.addEventListener('keydown', ev=>{
  if(ev.key !== 'Enter' || ev.isComposing) return;
  ev.preventDefault();
  commentText.focus();
});
commentText.addEventListener('keydown', ev=>{
  if(ev.key !== 'Enter' || ev.shiftKey || ev.isComposing) return;
  ev.preventDefault();
  if(!suggestSubmitBtn.hidden && !suggestSubmitBtn.disabled) suggestSubmitBtn.click();
});
suggestSubmitBtn.onclick = async ()=>{
  clearCommentMsg();
  const text = commentText.value.trim();
  const kind = COMMENT_KINDS.includes(commentKind.value) ? commentKind.value : 'correction';
  if(!text){ setCommentMsg('err', 'Say what should change.'); return; }
  suggestBusy = true; paintSuggestForm();
  let answer = null;
  try{
    answer = await siteRequest('/suggest', {method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({kind, text, entry: suggestEntry, label: entryName(suggestEntry) || '',
                            title: commentTitle ? commentTitle.value.trim() : ''})});
  }catch(e){}
  suggestBusy = false;
  if(answer && answer.res.status === 401) forgetSiteSession();
  paintSuggestForm();
  if(!answer){ setCommentMsg('err', 'Not posted — no connection to the service. What you wrote is still here.'); return; }
  const {res, body} = answer;
  if(!res.ok){ setCommentMsg('err', 'Not posted: ' + ((body && body.error) || 'the service refused it.')); return; }
  commentText.value = '';
  if(commentTitle) commentTitle.value = '';
  if(body && body.suggestion && body.suggestion.number) siteSuggestions = [body.suggestion].concat(siteSuggestions || []);
  renderSuggestions();
  paintSuggestionMarks();
  setCommentMsg('ok', 'Posted. Thank you — the owner has been told.');
};
suggestSignInBtn.onclick = ()=> siteSignIn('reader');

/* A small mark on every entry with an open suggestion, drawn in its own layer
   after every rebuild; nothing to press. */
function paintSuggestionMarks(){
  const old = document.getElementById('suggestionLayer');
  if(old) old.remove();
  if(!siteSuggestions || !siteSuggestions.length) return;
  const count = new Map();
  siteSuggestions.forEach(c=>{ if(c.entry && nodes.has(c.entry)) count.set(c.entry, (count.get(c.entry) || 0) + 1); });
  if(!count.size) return;
  const layer = el('g', {id:'suggestionLayer', style:'pointer-events:none;'}, viewport);
  count.forEach((k, id)=>{
    const n = nodes.get(id);
    if(nodeHidden(n)) return;
    const g = el('g', {class:'suggestion-mark', 'data-id': id, transform:`translate(${n.x + n.w},${n.y})`}, layer);
    el('circle', {r: 6}, g);
    const t = el('text', {y: 3, 'text-anchor':'middle'}, g);
    t.textContent = String(k);
  });
}

if(SUGGESTIONS_ON){
  commentsToggle.style.display = '';
  if(detailSuggest) detailSuggest.hidden = false;
}
commentsToggle.onclick = ()=> openSuggestions(null);
if(detailSuggest) detailSuggest.onclick = ()=> openSuggestions(selectedId);
document.getElementById('commentsClose').onclick = ()=> commentsOverlay.classList.remove('open');
commentsOverlay.addEventListener('click', e=>{ if(e.target===commentsOverlay) commentsOverlay.classList.remove('open'); });

// The baseline everything is compared against: whatever the page was
// carrying when it loaded. Set once, and again after each successful save.
savedParts = snapshotParts();
refreshSaveUI();

// Leaving with unsaved work should ask first - everything lives in this
// tab until Save, so a stray refresh would otherwise take it all.
window.addEventListener('beforeunload', e=>{
  /* A look at an older version differs from the chart by being one, and
     there is nothing in it to lose. */
  if(!isDirty() || lookBackSha()) return;
  e.preventDefault();
  e.returnValue = '';
});


/* The draft: unsaved work kept in this browser while it lasts, so a crash or
   power cut loses nothing. */
const DRAFT_DB_NAME = 'rhizome.drafts', DRAFT_STORE = 'drafts';
/* Long enough for a burst of typing to be one write, short enough that a
   power cut takes no more than the last few keystrokes. */
const DRAFT_DELAY = 700;
let draftDbPromise = null;
async function draftDo(mode, fn){
  const db = await draftDb();
  if(!db) return null;
  return new Promise(resolve=>{
    try{
      const tx = db.transaction(DRAFT_STORE, mode);
      const req = fn(tx.objectStore(DRAFT_STORE));
      tx.oncomplete = ()=> resolve(req ? req.result : true);
      tx.onerror = tx.onabort = ()=> resolve(null);
    }catch(e){ resolve(null); }
  });
}
function readDraft(){ return draftDo('readonly', st=> st.get(STORE_KEY)); }
function dropDraft(){ return draftDo('readwrite', st=> st.delete(STORE_KEY)); }
/* A fingerprint of a chart, so a draft knows which save it was made on; not
   security. */
function chartPrint(data){
  const text = JSON.stringify(data);
  let h = 0x811c9dc5;
  for(let i = 0; i < text.length; i++){ h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36) + ':' + text.length;
}
function scheduleDraft(){
  if(!draftLooked) return;
  if(!isDirty()){
    clearTimeout(draftTimer); draftTimer = 0;
    /* Clean again — just saved, or undone back to what was saved. This
       is the chart a draft written from here on is made on top of. */
    try{ draftBase = chartPrint(chartData()); }catch(e){}
    /* …unless it is the one being offered back, which is the reader's to
       keep or throw away. */
    if(!draftOffer) dropDraft();
    return;
  }
  clearTimeout(draftTimer);
  draftTimer = setTimeout(()=> writeDraftNow(), DRAFT_DELAY);
}
/* The last edit is written at once when the page is hidden or closed. */
window.addEventListener('pagehide', ()=>{ if(draftTimer) writeDraftNow(); });
document.addEventListener('visibilitychange', ()=>{
  if(document.visibilityState === 'hidden' && draftTimer) writeDraftNow();
});
/* Putting a kept chart back. One undo step, like an import: the page is
   then simply dirty, and Save publishes it the usual way. */
function restoreChartData(data){
  applyEdit(()=> putChartData(data));
  try{ buildSideTabs(); }catch(e){}
}
let draftOffer = null;
function hideDraftBar(){
  const bar = document.getElementById('draftBar');
  if(bar) bar.remove();
  draftOffer = null;
}
/* Looked for once the page can edit; a reader never has a draft. */
async function lookForDraft(){
  if(draftLooked) return;
  if(readOnlyView || lookBackSha()) return;
  draftLooked = true;
  try{ draftBase = chartPrint(chartData()); }catch(e){}
  const draft = await readDraft();
  if(!draft || !draft.data || !Array.isArray(draft.data.nodes)) return;
  let same = false;
  try{ same = JSON.stringify(draft.data) === JSON.stringify(chartData()); }catch(e){}
  if(same){ if(!isDirty()) dropDraft(); return; }
  if(readOnlyView) return;
  showDraftBar(draft, !!draft.base && draft.base !== draftBase);
}
lookForDraft();
function draftDb(){
  if(draftDbPromise) return draftDbPromise;
  draftDbPromise = new Promise(resolve=>{
    try{
      if(typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DRAFT_DB_NAME, 1);
      req.onupgradeneeded = ()=>{ req.result.createObjectStore(DRAFT_STORE); };
      req.onsuccess = ()=> resolve(req.result);
      req.onerror = ()=> resolve(null);
      req.onblocked = ()=> resolve(null);
    }catch(e){ resolve(null); }
  });
  return draftDbPromise;
}
/* Putting a chart back with no undo step or redraw, for an unsent Save kept on
   this device (36-site-owner). */
function putChartData(data){
  if(Array.isArray(data.nodes)) workingNodes = data.nodes.map(entryInMemory);
  if(Array.isArray(data.edgeStyles)) refill(EDGE_STYLES, data.edgeStyles);
  if(Array.isArray(data.stickers)) refill(STICKERS, data.stickers);
  if(Array.isArray(data.media)) refill(MEDIA, data.media);
  if(Array.isArray(data.comments)) refill(COMMENTS, data.comments);
  if(Array.isArray(data.tagCats)) refill(TAG_CATS, data.tagCats);
  if(Array.isArray(data.refs)) refill(REFS, data.refs);
  if(data.settings && typeof data.settings === 'object'){
    Object.keys(SETTINGS).forEach(k=> delete SETTINGS[k]);
    Object.assign(SETTINGS, data.settings);
  }
  /* Kept by this page, or by an older one: a draft can outlive an update,
     and was written in the form of the page that kept it. */
  migrateChart(chartFormatOf(data.settings));
  rebuildStickerMap();
  rebuildMediaMap();
}
/* The way back, used only by the site: lift `body.read-only` and draw again. */
function markEditable(){
  if(!readOnlyView) return;
  // A tab looking back at an older version stays a look (48-history.js).
  if(lookBackSha()) return;
  /* On the site the editing parts come in a file of their own; a page
     asked to become an editor before it has them gets them first. */
  if(window.RIZOMATICA_EDITOR){ loadEditorParts().then(ok=>{ if(ok) markEditable(); }); return; }
  readOnlyView = false;
  document.body.classList.remove('read-only');
  /* A look as a reader ends here too, if the site's answer comes in
     during one. */
  if(readerPreview){
    readerPreview = false;
    document.body.classList.remove('reader-preview');
  }
  try{ rebuildChart(); }catch(e){}
  try{ refreshSaveUI(); }catch(e){}
  try{ lookForDraft(); }catch(e){}
}
