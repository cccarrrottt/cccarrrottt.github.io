/* The fan-fiction weave: a faint diagonal lattice behind a tagged entry, fading
   out past its box. One pattern and mask serve every entry (the mask works in
   each element's own bounding box). */
/* FANFIC_TAG, UNRELEASED_TAG and SPECIAL_TAGS live in 02-model.js: the first
   chart is built while that part runs. */
/* Every kind of ground, in one selector for the drag, the filter, the wash and
   the performance. */
const GROUND_PARTS = '.fanfic-weave, .fanfic-glint, .unreleased-rule, .unreleased-glint';
/* The grounds' two inks (ruling, and ruling under the light), set by the author
   in SETTINGS.groundColors, written only when changed. They reach the drawing
   as custom properties with stylesheet fallbacks. */
const GROUND_COLOR_DEFAULTS = {
  fanfic:     {tag: FANFIC_TAG,     base: '#e8b21f', glow: '#ffcf3d'},
  unreleased: {tag: UNRELEASED_TAG, base: '#525c6b', glow: '#7d92ad'},
};
const GROUND_SLOTS = ['base', 'glow'];
function groundKeyOf(tag){
  return Object.keys(GROUND_COLOR_DEFAULTS).find(k=> GROUND_COLOR_DEFAULTS[k].tag === tag) || null;
}
function cleanGroundColors(v){
  const out = {};
  if(!v || typeof v !== 'object' || Array.isArray(v)) return out;
  Object.keys(GROUND_COLOR_DEFAULTS).forEach(k=>{
    const one = v[k];
    if(!one || typeof one !== 'object') return;
    const kept = {};
    GROUND_SLOTS.forEach(s=>{ if(isHexColor(one[s])) kept[s] = one[s]; });
    if(Object.keys(kept).length) out[k] = kept;
  });
  return out;
}
function groundColorSet(key, slot){
  const own = SETTINGS.groundColors && SETTINGS.groundColors[key];
  return (own && isHexColor(own[slot])) ? own[slot] : null;
}
function groundColorOf(key, slot){
  return groundColorSet(key, slot) || GROUND_COLOR_DEFAULTS[key][slot];
}
function applyGroundColors(){
  const root = document.documentElement.style;
  Object.keys(GROUND_COLOR_DEFAULTS).forEach(k=>{
    GROUND_SLOTS.forEach(s=>{
      const prop = `--${k}-${s}`, v = groundColorSet(k, s);
      if(v) root.setProperty(prop, v); else root.removeProperty(prop);
    });
  });
}
/* Inside an edit, replacing the map so undo keeps the old one. A null colour
   restores that ink; no key restores both. */
function setGroundColorIn(key, slot, color){
  const next = cleanGroundColors(SETTINGS.groundColors);
  if(!GROUND_COLOR_DEFAULTS[key]) return;
  if(!slot) delete next[key];
  else {
    const one = Object.assign({}, next[key] || {});
    if(color && isHexColor(color)) one[slot] = color; else delete one[slot];
    if(Object.keys(one).length) next[key] = one; else delete next[key];
  }
  if(Object.keys(next).length) SETTINGS.groundColors = next; else delete SETTINGS.groundColors;
}
function nodeHasTag(n, tag){ return !!(n && n.tags && n.tags.indexOf(tag) >= 0); }
function tagIsSpecial(tag){ return Object.prototype.hasOwnProperty.call(SPECIAL_TAGS, tag); }
/* One tag drawn as a tag. `special` (acting tags) and `reserved` (Untagged) are
   italic. */
function tagShapeHtml(text, opts){
  /* Untagged is a bucket, not a tag, so it is not drawn as one. */
  if(opts && opts.reserved) return `<span class="tag-bucket">${escapeHtml(text)}</span>`;
  /* A tag that acts has a hollow star for its eyelet; the reason is its
     tooltip. */
  const special = !!(opts && opts.special);
  const why = special && opts.why ? ` title="${escapeHtml(opts.why)}"` : '';
  /* The words in their own span, so a narrow list can ellipsize them. */
  return `<span class="tag-shape${special ? ' tag-shape-special' : ''}"${why}>${tagEyeHtml(special)}` +
         `<span class="tag-text">${escapeHtml(text)}</span></span>`;
}
/* A tag's eyelet: a ring, or a hollow star for a tag that acts. One string for
   every place. */
function tagEyeHtml(special){
  if(!special) return '<i class="tag-eye"></i>';
  return '<i class="tag-eye tag-eye-star"><svg viewBox="0 0 10 10" aria-hidden="true">' +
         '<polygon points="5,0.8 6.12,3.86 9.37,3.98 6.81,5.99 7.7,9.12 5,7.3 2.3,9.12 3.19,5.99 0.63,3.98 3.88,3.86"/></svg></i>';
}
/* How far past the box the weave reaches; only the band around the entry is
   seen. */
const FANFIC_HALO = 38;
(function defineFanficWeave(){
  const p = el('pattern', {id:'fanfic-weave', width:13, height:13,
                           patternUnits:'userSpaceOnUse',
                           patternTransform:'rotate(45)'}, svgDefs);
  el('path', {d:'M0,0 H13 M0,0 V13', class:'fanfic-line'}, p);
  /* The same lattice as it looks under the light: a second pattern, so the
     sweep lights the weave itself. */
  const lit = el('pattern', {id:'fanfic-weave-lit', width:13, height:13,
                             patternUnits:'userSpaceOnUse',
                             patternTransform:'rotate(45)'}, svgDefs);
  el('path', {d:'M0,0 H13 M0,0 V13', class:'fanfic-line fanfic-line-lit'}, lit);
  const grad = el('radialGradient', {id:'fanfic-fade'}, svgDefs);
  el('stop', {offset:'0%',   'stop-color':'#ffffff'}, grad);
  el('stop', {offset:'72%',  'stop-color':'#ffffff'}, grad);
  el('stop', {offset:'100%', 'stop-color':'#000000'}, grad);
  const mask = el('mask', {id:'fanfic-mask', maskContentUnits:'objectBoundingBox'}, svgDefs);
  el('rect', {x:0, y:0, width:1, height:1, fill:'url(#fanfic-fade)'}, mask);
  /* The unreleased ground: same patch and fade, a close grey square grid; dark
     enough for the glint to show. */
  const UNRELEASED_STEP = 13;
  const up = el('pattern', {id:'unreleased-rule',
                            width:UNRELEASED_STEP, height:UNRELEASED_STEP,
                            patternUnits:'userSpaceOnUse'}, svgDefs);
  el('path', {d:`M0,0 H${UNRELEASED_STEP} M0,0 V${UNRELEASED_STEP}`,
              class:'unreleased-line'}, up);
  /* Its light is a pale glare rather than a brighter colour; the motion is the
     weave's. */
  const upLit = el('pattern', {id:'unreleased-rule-lit',
                               width:UNRELEASED_STEP, height:UNRELEASED_STEP,
                               patternUnits:'userSpaceOnUse'}, svgDefs);
  el('rect', {x:0, y:0, width:UNRELEASED_STEP, height:UNRELEASED_STEP,
              class:'unreleased-sheen'}, upLit);
  el('path', {d:`M0,0 H${UNRELEASED_STEP} M0,0 V${UNRELEASED_STEP}`,
              class:'unreleased-line unreleased-line-lit'}, upLit);
})();

/* The alignment grid in chart coordinates (the same GRID drags snap to); every
   fifth line stronger. Line weights are divided by the zoom so they stay
   hairlines; the fine grid hides when too dense. */
const alignFine = el('path', {d:`M0,0 H${GRID} M0,0 V${GRID}`, class:'align-line'},
  el('pattern', {id:'align-grid', width:GRID, height:GRID, patternUnits:'userSpaceOnUse'}, svgDefs));
const alignMajor = el('path', {d:`M0,0 H${GRID*5} M0,0 V${GRID*5}`, class:'align-line align-line-major'},
  el('pattern', {id:'align-grid-major', width:GRID*5, height:GRID*5, patternUnits:'userSpaceOnUse'}, svgDefs));
/* Field and grid in their own layer under everything, outside the drawing's
   ground that chart pictures are cut from. */
const fieldLayer = el('g', {id:'fieldLayer', style:'pointer-events:none;'}, viewport);
viewport.insertBefore(fieldLayer, viewport.firstChild);
const fieldRect = el('rect', {id:'chartField', class:'chart-field'}, fieldLayer);
const alignGrid = el('g', {id:'alignGrid', style:'display:none;pointer-events:none;'}, fieldLayer);
// Ruled on the field and nowhere else: syncField gives both rulings its box.
const alignGridFine = el('rect', {fill:'url(#align-grid)'}, alignGrid);
el('rect', {fill:'url(#align-grid-major)'}, alignGrid);

const ALIGN_GRID_KEY = carryOverKey('axiomNexus.alignGrid', 'rizomatica.alignGrid');
let alignGridOn = false;
try{ alignGridOn = localStorage.getItem(ALIGN_GRID_KEY) === '1'; }catch(e){}
// `var`: applyTransform calls syncAlignGrid and may run before this block.
var alignGridReady = true;
/* A drag snaps but never shows the grid when it is off. */

// Called on every view change: keeps the ruling a hairline whatever the
// zoom, and drops the fine lines once they would read as a solid wash.
function syncAlignGrid(){
  if(!alignGridReady) return;
  // Its key is on the row of editing tools, which a reader has not got.
  const showing = alignGridOn && !readOnlyView;
  alignGrid.style.display = showing ? '' : 'none';
  if(!showing) return;
  const s = (typeof vs === 'number' && vs > 0) ? vs : 1;
  const fineVisible = s * GRID >= 5;
  alignGridFine.style.display = fineVisible ? '' : 'none';
  alignFine.style.strokeWidth = (0.55 / s).toFixed(3);
  alignMajor.style.strokeWidth = (0.95 / s).toFixed(3);
}
/* The field: whole pages (FIELD_PAGE_W by FIELD_PAGE_H, the first centred on
   the origin), as few as hold every entry with FIELD_MARGIN. Worked out from
   the entries each time, never kept. The grid is ruled on the field only; pans
   and zooms keep the view's middle on it. */
const FIELD_PAGE_W = 2000, FIELD_PAGE_H = 2000, FIELD_MARGIN = 40;
var chartField = null;
var fieldReady = false;
function fieldOf(carried){
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  /* During a carry, entries are asked where the carry has them. */
  const held = new Map();
  ((carried && carried.members) || []).forEach(m=> m.node && held.set(m.id, m.node));
  nodes.forEach((n, id)=>{
    if(held.has(id)) n = held.get(id);
    if(!Number.isFinite(n.x) || !Number.isFinite(n.y)) return;
    x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y);
    x1 = Math.max(x1, n.x + (n.w || 0)); y1 = Math.max(y1, n.y + (n.h || 0));
  });
  /* A note pencilled in the margin is on the field too (44-ink.js). */
  const ink = Array.isArray(SETTINGS.ink) ? SETTINGS.ink : [];
  ink.forEach(s=>{
    const p = s && Array.isArray(s.pts) ? s.pts : [];
    for(let i = 0; i + 1 < p.length; i += 2){
      if(!Number.isFinite(p[i]) || !Number.isFinite(p[i + 1])) continue;
      x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]);
      y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]);
    }
  });
  if(!Number.isFinite(x0)){ x0 = x1 = 0; y0 = y1 = 0; }
  const W = FIELD_PAGE_W, H = FIELD_PAGE_H, m = FIELD_MARGIN;
  /* Page k runs from (k − ½) to (k + ½) page widths. */
  const i0 = Math.round((x0 - m) / W), i1 = Math.round((x1 + m) / W);
  const j0 = Math.round((y0 - m) / H), j1 = Math.round((y1 + m) / H);
  return {x0: (i0 - 0.5) * W, x1: (i1 + 0.5) * W, y0: (j0 - 0.5) * H, y1: (j1 + 0.5) * H};
}
function syncField(carried){
  if(!fieldReady) return;
  const f = fieldOf(carried);
  const was = chartField;
  chartField = f;
  syncBackdrop();
  if(was && was.x0 === f.x0 && was.x1 === f.x1 && was.y0 === f.y0 && was.y1 === f.y1) return;
  const box = {x: f.x0, y: f.y0, width: f.x1 - f.x0, height: f.y1 - f.y0};
  [fieldRect].concat([...alignGrid.querySelectorAll('rect')]).forEach(r=>
    Object.keys(box).forEach(k=> r.setAttribute(k, box[k])));
}
/* The field's ground, SETTINGS.background: {color} paints the pages, {image}
   lies over them ('cover' or 'tile'), the grid over both. The colour also goes
   to --field for a double line's gap. */
var backdropKey = null, backdropEl = null;
function syncBackdrop(){
  const f = chartField;
  const bg = SETTINGS.background && typeof SETTINGS.background === 'object' ? SETTINGS.background : {};
  const color = isHexColor(bg.color) ? bg.color : '';
  const image = typeof bg.image === 'string' && pictureSrcOk(bg.image) ? bg.image : '';
  const fit = bg.fit === 'tile' ? 'tile' : 'cover';
  const more = color && Array.isArray(bg.gradient) ? bg.gradient.filter(isHexColor) : [];
  const key = [color, more.join(','), image.length, image.slice(-64), fit, f ? [f.x0, f.y0, f.x1, f.y1].join(',') : ''].join('|');
  if(key === backdropKey) return;
  backdropKey = key;
  /* Several colours make a gradient down the field; a double line's gap takes
     the first. */
  let grad = document.getElementById('chart-field-grad');
  if(more.length && !oneColourOf([color].concat(more))){
    if(!grad) grad = el('linearGradient', {id: 'chart-field-grad', x1: 0, y1: 0, x2: 0, y2: 1}, svgDefs);
    grad.textContent = '';
    const all = [color].concat(more);
    all.forEach((c, i)=> el('stop', {offset: (all.length > 1 ? i / (all.length - 1) : 0).toFixed(4), 'stop-color': c}, grad));
    fieldRect.style.fill = 'url(#chart-field-grad)';
  } else {
    if(grad) grad.remove();
    fieldRect.style.fill = color;
  }
  if(color) svg.style.setProperty('--field', color); else svg.style.removeProperty('--field');
  if(!image || !f){
    if(backdropEl){ backdropEl.remove(); backdropEl = null; }
    const pat = document.getElementById('chart-backdrop-tile');
    if(pat) pat.remove();
    return;
  }
  const box = {x: f.x0, y: f.y0, width: f.x1 - f.x0, height: f.y1 - f.y0};
  const want = fit === 'tile' ? 'rect' : 'image';
  if(!backdropEl || backdropEl.tagName !== want){
    if(backdropEl) backdropEl.remove();
    backdropEl = el(want, {id: 'chartBackdrop', class: 'chart-backdrop'}, fieldLayer);
    fieldRect.after(backdropEl);
  }
  Object.keys(box).forEach(k=> backdropEl.setAttribute(k, box[k]));
  if(fit === 'cover'){
    backdropEl.setAttribute('href', shownSrc(image));
    backdropEl.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    const pat = document.getElementById('chart-backdrop-tile');
    if(pat) pat.remove();
    return;
  }
  /* Repeated at the picture's own size, one pixel to a unit, from the
     origin, so it does not slide as pages are laid on or taken off. */
  let pat = document.getElementById('chart-backdrop-tile');
  if(!pat){
    pat = el('pattern', {id: 'chart-backdrop-tile', patternUnits: 'userSpaceOnUse', x: 0, y: 0, width: 1, height: 1}, svgDefs);
    el('image', {x: 0, y: 0, width: 1, height: 1, preserveAspectRatio: 'none'}, pat);
  }
  const img = pat.firstChild;
  img.setAttribute('href', shownSrc(image));
  backdropEl.setAttribute('fill', 'url(#chart-backdrop-tile)');
  const probe = new Image();
  probe.onload = ()=>{
    if(img.getAttribute('href') !== shownSrc(image)) return;
    const w = probe.naturalWidth || 1, h = probe.naturalHeight || 1;
    [pat, img].forEach(n=>{ n.setAttribute('width', w); n.setAttribute('height', h); });
  };
  probe.src = shownSrc(image);
}
/* Keeps the view's middle on the field, for hand moves only (not links or the
   overview). */
function viewOnField(){
  if(!chartField) return false;
  const r = svg.getBoundingClientRect();
  const cx = (r.width / 2 - vx) / vs, cy = (r.height / 2 - vy) / vs;
  return cx >= chartField.x0 - 0.5 && cx <= chartField.x1 + 0.5 && cy >= chartField.y0 - 0.5 && cy <= chartField.y1 + 0.5;
}
/* A view already off the field (one set in so many words) is not pulled
   back with a jump: the hand may bring it nearer, never further. */
function keepFieldInView(wasX, wasY){
  if(!chartField) return;
  const r = svg.getBoundingClientRect();
  const W = r.width || 0, H = r.height || 0;
  const f = chartField;
  const hold = (v, lo, hi, was)=>{
    if(Number.isFinite(was)){ lo = Math.min(lo, was); hi = Math.max(hi, was); }
    return Math.min(hi, Math.max(lo, v));
  };
  vx = hold(vx, W / 2 - f.x1 * vs, W / 2 - f.x0 * vs, wasX);
  vy = hold(vy, H / 2 - f.y1 * vs, H / 2 - f.y0 * vs, wasY);
}
fieldReady = true;
syncField();

function setAlignGrid(on){
  alignGridOn = !!on;
  try{ localStorage.setItem(ALIGN_GRID_KEY, alignGridOn ? '1' : '0'); }catch(e){}
  const btn = document.getElementById('gridToggle');
  if(btn) btn.setAttribute('aria-pressed', alignGridOn ? 'true' : 'false');
  syncAlignGrid();
}
function hexLuminance(hex){
  const c = String(hex).replace('#','');
  const full = c.length===3 ? c.split('').map(ch=>ch+ch).join('') : c.padEnd(6,'0').slice(0,6);
  const r = parseInt(full.slice(0,2),16)||0, g = parseInt(full.slice(2,4),16)||0, b = parseInt(full.slice(4,6),16)||0;
  return (0.299*r + 0.587*g + 0.114*b)/255;
}
function contrastTextColor(hex){
  return hexLuminance(hex) > 0.55 ? '#141c2b' : '#ffffff';
}
/* The asked colour unless it would be lost on its ground, then the contrasting
   ink. Only hex values are judged. */
function readableOn(want, bg){
  if(typeof want !== 'string' || typeof bg !== 'string') return want;
  if(want.charAt(0) !== '#' || bg.charAt(0) !== '#') return want;
  return Math.abs(hexLuminance(want) - hexLuminance(bg)) < 0.3
    ? contrastTextColor(bg) : want;
}
let gradientSeq = 0;
/* A gradient of one colour is that colour; nothing goes into defs. Every
   chart-driven gradient passes through here. */
function oneColourOf(colors){
  if(!Array.isArray(colors) || !colors.length) return null;
  const first = String(colors[0]).toLowerCase();
  return colors.every(c=> String(c).toLowerCase() === first) ? colors[0] : null;
}
function makeGradient(colors, vertical, target){
  const same = oneColourOf(colors);
  if(same) return same;
  const id = 'grad-' + (gradientSeq++);
  const dir = vertical ? {x1:'0%', y1:'0%', x2:'0%', y2:'100%'} : {x1:'0%', y1:'0%', x2:'100%', y2:'0%'};
  const grad = el('linearGradient', {id, ...dir}, target || svgDefs);
  const n = colors.length;
  colors.forEach((c,i)=>{
    el('stop', {offset: `${n>1 ? (i/(n-1))*100 : 0}%`, 'stop-color': c}, grad);
  });
  return `url(#${id})`;
}
// Arrowheads are paths on their ring's layer (drawArrowHead, arrowLayerFor),
// not <marker>s, which break gradients and stacking.
/* A gradient connector: the gradient runs along the path, source to target.
   Rebuilt each redraw, so it lives in edgeDefs. */
let edgeGradSeq = 0;
/* …named by its drawing during redrawEdges (edgeGradFor), so a kept drawing
   keeps its gradient (keepCarriedDrawing, carryMayWait). */
let edgeGradFor = null, edgeGradOf = 0;
function nextEdgeGradId(){ return edgeGradFor ? edgeGradFor + '-' + (edgeGradOf++) : 'edgegrad-' + (edgeGradSeq++); }
function makeEdgeGradient(colors, pts){
  const same = oneColourOf(colors);
  if(same) return same;
  const id = nextEdgeGradId();
  const list = colors.length >= 2 ? colors : [colors[0], colors[0]];
  // Along the line between the ends, in user space.
  const a = pts[0], b = pts[pts.length-1];
  const grad = el('linearGradient', {
    id, gradientUnits:'userSpaceOnUse',
    x1:a.x, y1:a.y, x2:b.x, y2:b.y
  }, edgeDefs);
  list.forEach((c,i)=>{
    el('stop', {offset:`${(i/(list.length-1))*100}%`, 'stop-color':c}, grad);
  });
  return `url(#${id})`;
}
/* The connector's colours swept across a note or card of its own, left to
   right. Anything else is returned as it came. */
function ownGradientOf(paint){
  const m = /^url\(#(edgegrad-[\w-]+)\)$/.exec(paint || '');
  const src = m && document.getElementById(m[1]);
  if(!src) return paint;
  const id = nextEdgeGradId();
  const grad = el('linearGradient', {id, x1: 0, y1: 0, x2: 1, y2: 0}, edgeDefs);
  src.querySelectorAll('stop').forEach(st=>{
    el('stop', {offset: st.getAttribute('offset'), 'stop-color': st.getAttribute('stop-color')}, grad);
  });
  return `url(#${id})`;
}
/* Heads are paths in the connector's user space, sharing its one gradient. */
const ARROW_LEN = 9.5, ARROW_HALF = 4.2;
/* Head corners in absolute coordinates, so a userSpaceOnUse gradient is not
   distorted by a transformed group. */
