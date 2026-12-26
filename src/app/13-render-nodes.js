/* Corner badges (language chips, link) are tabs standing on the entry's top
   edge, outside it, so they cover no text. */
const CHIP_TAB_H = 9;
const LINK_TAB = CHIP_TAB_H;
/* A link's tab shows its site's icon, asked of a public icon service by host
   name only; the arrow stays until it arrives. Answers are cached for the
   page's life. `var`: renderNodes may run before this part's lets. */
var SITE_ICON_HOST = 'https://icons.duckduckgo.com/ip3/';
var siteIconState = new Map();       // host -> 'ok' | 'bad'
function siteHost(link){
  const href = safeUrl(link);
  if(!href) return '';
  try{
    const u = new URL(href);
    return (u.protocol === 'http:' || u.protocol === 'https:') ? u.hostname : '';
  }catch(e){ return ''; }
}
function siteIconInto(g, link, dy){
  const host = siteHost(link);
  if(!host || siteIconState.get(host) === 'bad') return;
  const S = LINK_TAB - 2.2;
  const img = el('image', {class:'node-link-icon', href: SITE_ICON_HOST + encodeURIComponent(host) + '.ico',
    x: -S/2, y: -S/2 + (dy || 0), width: S, height: S, preserveAspectRatio:'xMidYMid meet'}, g);
  if(siteIconState.get(host) === 'ok'){ g.classList.add('has-icon'); return; }
  img.addEventListener('load', ()=>{ siteIconState.set(host, 'ok'); g.classList.add('has-icon'); });
  img.addEventListener('error', ()=>{ siteIconState.set(host, 'bad'); img.remove(); });
}
/* Where the tabs stand: the outer edge of the outermost border line, so a
   ringed or rippled entry's tabs clear all of it. */
/* Width of an entry's chip row, with the same sizes the drawing uses; kept
   local because the first chart is drawn before later consts exist. */
function langChipsSpan(n, tabs){
  /* Gap wider than two outlines, so chips do not merge into one dark line (also
     in drawLangChipRow). */
  const CHIP_GAP = 2.4, CHIP_FS = 5.2, CHIP_PAD = 3, CHIP_IDLE = 0.82;
  const active = activeLangTab.get(n.id) ?? null;
  const labels = [DEFAULT_LANG_CHIP, ...tabs.map(t=> flagForCode(t.tag) || t.tag)];
  const isFlag = (lbl)=> lbl === DEFAULT_LANG_CHIP || /^(\uD83C[\uDDE6-\uDDFF]){2}$/.test(lbl);
  let span = 2;
  labels.forEach((lbl, idx)=>{
    const k = (idx === 0 ? null : idx - 1) === active ? 1 : CHIP_IDLE;
    const textW = measureText(lbl, {fontSize: CHIP_FS * k, family: isFlag(lbl) ? EMOJI_FAMILY : undefined});
    span += Math.max(CHIP_TAB_H * k, textW + CHIP_PAD * k * 2) + CHIP_GAP;
  });
  return span;
}
function tabBaseOf(n){
  const own = (ringCountOf(n) - 1) * ringStepFor(n);
  const out = borderHalfOf(n);
  /* On a ripple, tabs are sunk past the troughs (`sink`) and cut at the wave
     (tabMaskFor), their tops unchanged. */
  const sink = isWavyBorder(n) ? 2 * POCKET_AMP + NODE_BORDER_W : 0;
  /* A cut card's tabs stand on the body's top frame. */
  const top = n.card && n.cardBodyRun && !quarterTurnOf(n) ? n.y + n.cardBodyRun[0].y * n.h : n.y;
  return {y: top - own - out + sink, sink, left: n.x - own, right: n.x + n.w + own};
}
/* How far the outermost border reaches past its line (half a stroke, half a
   double band, or a ripple's crest); gaps measured from a border use it. */
function borderHalfOf(n){
  return isWavyBorder(n) ? POCKET_AMP + borderWOf(n) / 2
       : borderStyleOf(n) === 'double' ? dblBandOf(n) / 2
       : borderWOf(n) / 2;
}
/* How far an entry's tabs stand above its border's outer edge, or 0, under the
   same conditions the drawing uses. */
function tabReachOf(n){
  const shape = n.shape || 'rect';
  if(isFreeShape(shape) || shape === 'array') return 0;
  if(shape === 'link' || shape === 'split') return 0;
  const chips = !!n.multiLang && shape !== 'ellipse';
  const link = !!(n.link && safeUrl(n.link));
  return chips || link ? CHIP_TAB_H + tabGrowOf(n) + NODE_BORDER_W / 2 : 0;
}
/* A tab's outline is as heavy as the border it grows out of, and grows outward
   by what that adds, so what it holds keeps its room. */
function tabWeightOf(n){ return borderStyleOf(n) === 'double' ? dblLineOf(n) : borderWOf(n); }
function tabGrowOf(n, w){ return Math.max(0, (w || tabWeightOf(n)) - NODE_BORDER_W); }
/* The cut for those tabs: everything outside the outermost ripple, its
   stroke included, so a tab stops where the drawn border begins. */
/* The chip row on an entry's top border, or on a portrait's card. `base` from
   tabBaseOf. */
function drawLangChipRow(n, g, base, o){
  const CHIP_H = CHIP_TAB_H, CHIP_GAP = 2.4, CHIP_FS = 5.2, CHIP_PAD = 3;
  const CHIP_IDLE = 0.82;             // how much smaller an unselected chip is
  const CHIP_R = 2.5;                 // rounded rectangle, not a pill
  const activeIdxNow = activeLangTab.get(n.id) ?? null;
  const grow = tabGrowOf(n, o.weight);
  /* The default text's chip is a US flag. */
  const langTabList = Array.isArray(n.langTabs) ? n.langTabs : [];
  const chipLabels = [DEFAULT_LANG_CHIP, ...langTabList.map(t=> flagForCode(t.tag) || t.tag)];
  // A flag is drawn in the emoji face, typed or spelt from a code.
  const isFlag = (lbl)=> lbl === DEFAULT_LANG_CHIP || /^(\uD83C[\uDDE6-\uDDFF]){2}$/.test(lbl);
  /* Chips start at the top-left corner, cards included. */
  let cursorX = base.left + 2;
  // One group, so the whole row can be raised above the edge handles.
  const chipGroup = el('g', {class:'lang-chips'}, g);
  if(o.mask) chipGroup.setAttribute('mask', o.mask);
  // Solid, as the border it grows out of is (solidInk).
  if(o.ink) chipGroup.style.setProperty('--tab-ink', solidInk(o.ink));
  if(o.weight && o.weight !== NODE_BORDER_W) chipGroup.style.setProperty('--tab-w', +o.weight.toFixed(2));
  chipLabels.forEach((lbl, idx)=>{
    const tabIdx = idx===0 ? null : idx-1;
    const isActive = tabIdx === activeIdxNow;
    const k = isActive ? 1 : CHIP_IDLE;
    const fs = CHIP_FS * k, hh = CHIP_H * k;
    const textW = measureText(lbl, {fontSize:fs, family: isFlag(lbl) ? EMOJI_FAMILY : undefined});
    const chipW = Math.max(hh, textW + CHIP_PAD*k*2) + grow;
    const cx = cursorX + chipW/2;
    // Standing on the border: every tab's foot on the same line, in it.
    const th = hh + base.sink + grow/2;
    const cy = base.y + TAB_SINK - th/2;
    const chipG = el('g', {class:'lang-chip' + (isActive ? ' active' : ''),
                           transform:`translate(${cx},${cy})`}, chipGroup);
    if(o.holes) n.tabHoles.push({x: cx - chipW/2, y: cy - th/2, w: chipW, h: th, r: CHIP_R});
    el('path', {d: tabOutline(chipW, th, CHIP_R), class:'lang-chip-bg',
                'data-w': +chipW.toFixed(2), 'data-h': +th.toFixed(2), 'data-r': CHIP_R}, chipG);
    const chipLabelEl = el('text', {x:0, y:2.1*k - base.sink/2 + grow/4, 'text-anchor':'middle', 'font-size':fs,
                                    class:'lang-chip-label' + (isFlag(lbl) ? ' emoji' : '')}, chipG);
    chipLabelEl.textContent = lbl;
    el('title',{},chipG).textContent = idx===0 ? 'Show the default text' : `Show the "${lbl}" text`;
    chipG.addEventListener('click', ev=>{
      /* Another entry's chips are inert while one is open; the press falls
         through to the box. */
      if(selectedId && selectedId !== n.id) return;
      ev.stopPropagation();
      if(activeLangTab.get(n.id) === tabIdx || (activeLangTab.get(n.id) == null && tabIdx == null)) return;
      const was = langChipsNow(n.id);
      activeLangTab.set(n.id, tabIdx);
      /* The chips change SIZE with the selection, so switching has to
         re-lay them out — toggling a class is no longer enough. */
      renderNodes();
      // A portrait's words are on its card, which is drawn by itself.
      if((n.shape || '') === 'ellipse') drawBioCard();
      /* …and a re-render loses the selection wash, so it is painted again. */
      if(selectedId && nodes.has(selectedId)) paintSelectionHighlight(selectedId);
      paintMultiSelection();
      applyVisibility();
      animateLangSwitch(n.id, was);
    });
    cursorX += chipW + CHIP_GAP;
  });
  chipGroup.chipRight = cursorX;
  return chipGroup;
}
function tabMaskFor(n, h){
  if(!isWavyBorder(n)) return null;
  const grow = (ringCountOf(n) - 1) * ringStepFor(n);
  const id = defId('tabmask-', n.id);
  // Asked for by the chips and by the link; one mask, made afresh each time.
  const was = document.getElementById(id);
  if(was) was.remove();
  const m = el('mask', {id, maskUnits:'userSpaceOnUse', x: n.x - grow - 60, y: n.y - grow - 60,
                        width: n.w + grow*2 + 120, height: h + grow*2 + 120}, nodeDefs);
  el('rect', {x: n.x - grow - 60, y: n.y - grow - 60, width: n.w + grow*2 + 120,
              height: h + grow*2 + 120, fill:'#fff'}, m);
  el('path', {d: wavyRectPath(n.x - grow, n.y - grow, n.w + grow*2, h + grow*2, grow),
              fill:'#000', stroke:'#000', 'stroke-width': NODE_BORDER_W}, m);
  return `url(#${id})`;
}
/* A tab's outline: rounded top, open square foot, so it grows out of the border
   like a folder tab. */
function tabOutline(w, h, r){
  const x0 = -w/2, x1 = w/2, y0 = -h/2, y1 = h/2;
  const k = Math.max(0, Math.min(r, w/2, h));
  return `M${x0},${y1} L${x0},${y0 + k} Q${x0},${y0} ${x0 + k},${y0} ` +
         `L${x1 - k},${y0} Q${x1},${y0} ${x1},${y0 + k} L${x1},${y1}`;
}
/* Tabs stand on the border's outer edge; sinking them thickens the border under
   them. */
const TAB_SINK = 0;
/* A tab is drawn in its outermost ring's colour. */
function tabInkOf(ringColors){
  return (ringColors && ringColors.length) ? ringColors[ringColors.length - 1] : null;
}
/* A resize grip is a dot on the corner: this big to see, and this far out
   to catch the hand — see the grips below for why it is not a square. */
/* Strength and weight of the k-th echo ring or stack sheet; the keyframes
   repeat these numbers. */
function echoStrength(k){ return Math.max(0, 0.42 - (k - 1) * 0.12).toFixed(2); }
function echoWeight(k){ return 1.5 - (k - 1) * 0.32; }
/* How far a card's picture is blurred where it fills the margins of its
   own band, in chart units. */
const CARD_BACKDROP_BLUR = 7;
const RESIZE_DOT_R = 1.9, RESIZE_DOT_HIT = 3.6;
/* The button beside an entry that copies a link to it — see renderNodes.
   Two links of a chain, drawn on a circle this size, in chart units. */
const COPY_LINK_R = 4.2;
const COPY_LINK_TITLE = 'Copy a link to this entry';
const COPY_LINK_ICON = 'M-0.6,0.6 L0.6,-0.6 M-0.3,-1.5 L0.6,-2.4 A1.27,1.27 0 0 1 2.4,-0.6 L1.5,0.3 '
                     + 'M0.3,1.5 L-0.6,2.4 A1.27,1.27 0 0 1 -2.4,0.6 L-1.5,-0.3';
/* Picture aspect ratios per source: the first draw uses the default band and
   probes; when it answers the chart is drawn again, once per new picture. */
const imgAspects = new Map();
function imageAspect(src){
  if(!src) return 0;
  if(imgAspects.has(src)) return imgAspects.get(src);
  imgAspects.set(src, 0);
  try{
    const probe = new Image();
    probe.onload = ()=>{
      const r = (probe.naturalWidth && probe.naturalHeight)
        ? probe.naturalHeight / probe.naturalWidth : 0;
      if(!r || imgAspects.get(src) === r) return;
      imgAspects.set(src, r);
      requestAnimationFrame(()=>{ try{ rebuildChart(); }catch(e){ caughtFault('rebuildChart', e); } });
    };
    probe.onerror = ()=>{};
    probe.src = shownSrc(src);
  }catch(e){}
  return 0;
}
/* Turns an entry's drawing (group, scenery, ground) about the middle of its
   upright box. Each piece takes the turn itself rather than going into a
   wrapper, which would break `.node > rect` styles. */
function turnDrawing(n, g, turn, w, h){
  const midX = n.x + w/2, midY = n.y + h/2;
  const spin = `rotate(${turn},${midX.toFixed(2)},${midY.toFixed(2)})`;
  [...g.children].forEach(piece=>{
    if(piece.tagName === 'title') return;
    const own = piece.getAttribute('transform');
    piece.setAttribute('transform', own ? `${spin} ${own}` : spin);
    piece.classList.add('turned-piece');
  });
  auraLayer.querySelectorAll(`.node-aura[data-id="${CSS.escape(n.id)}"]`).forEach(a=>{
    const kids = [...a.childNodes];
    const wrap = el('g', {class:'node-turned', transform:spin}, a);
    kids.forEach(k=> wrap.appendChild(k));
  });
  const ground = fanLayer.querySelector(`[data-ground="${CSS.escape(n.id)}"]`);
  if(ground){
    // The ground is drawn from the box's top-left, so its middle is local.
    const local = `rotate(${turn},${(w/2).toFixed(2)},${(h/2).toFixed(2)})`;
    [...ground.children].forEach(piece=>{
      piece.dataset.rotTransform = local;
      piece.setAttribute('transform', local);
    });
  }
}
/* Builders of each entry's controls, waiting for the first thing that can reach
   them (see renderNodes). Reset by each redraw. */
const nodeControlsWanted = new Map();
function nodeControlsOn(id){
  const build = id != null && nodeControlsWanted.get(id);
  if(!build) return;
  nodeControlsWanted.delete(id);
  build();
}
/* One pointerover listener for the chart (fingers and pens fire it too, ahead
   of touchstart/mousedown). */
let nodeUnderPointer = null;
svg.addEventListener('pointerover', ev=>{
  // A link's previews to pick from are not entries (showLinkPreview).
  if(ev.target && ev.target.closest && ev.target.closest('.link-preview.pickable')) return;
  const g = ev.target && ev.target.closest && ev.target.closest('.node');
  const was = nodeUnderPointer;
  nodeUnderPointer = g ? g.dataset.id : null;
  if(g) nodeControlsOn(g.dataset.id);
  if(g && g.classList.contains('node-split')) aimSplitCursor(g);
  if(was !== nodeUnderPointer) showLinkPreview(nodeUnderPointer);
});
svg.addEventListener('pointerleave', ()=>{ nodeUnderPointer = null; showLinkPreview(null); });
/* The prerendered drawing (tools/prerender.js) goes in the same task as the
   first real one, so no frame shows neither or both. */
function dropPrerendered(){
  const pre = document.getElementById('prerendered');
  if(pre) pre.remove();
}
/* An entry drawn exactly as last time keeps its old drawing: each is still
   drawn and compared as markup; if equal, the new one is dropped, saving the
   browser's style and layout work. */
var drawnEntries = new Map();      // id -> {sig, pieces, attrs, ids}
var wantedBeforePass = new Map();
const ENTRY_LAYERS = ()=> [nodeDefs, nodeLayer, backLayer, frontLayer, fanLayer, auraLayer];
function drawingSig(pieces){
  /* Lazily built controls (nodeControlsOn) are compared as the empty group they
     start as. */
  /* …and which layer a piece is in is part of it: an entry sent behind
     the connectors is the same markup in another place. */
  const layers = ENTRY_LAYERS();
  let text = pieces.map(p=>{
    let html = p.outerHTML;
    p.querySelectorAll(':scope > .node-controls').forEach(c=>{
      if(c.firstChild) html = html.replace(c.outerHTML, c.classList.contains('node-grips') ? '' : '<g class="node-controls"></g>');
    });
    return layers.indexOf(p.parentNode) + ':' + html;
  }).join('\u0002');
  const ids = [];
  pieces.forEach(p=>{
    if(p.id) ids.push(p.id);
    p.querySelectorAll('[id]').forEach(e=> ids.push(e.id));
  });
  ids.sort((a, b)=> b.length - a.length)
     .forEach((id, i)=>{ text = text.split(id).join('\u0001' + i + '\u0001'); });
  return text;
}
/* The trace an entry with tabs glows by when picked: its outline's pieces
   and its tabs' grounds, stroked only, behind everything else it draws. */
const HALO_SKIP = /(^|\s)(local-sheet|hub-echo|array-hit|array-hatch|card-rule|card-outline|figure-mark|link-node-arrow|border-inner|node-hover-pad|node-halo|sticker-missing)(\s|$)/;
/* `rim`: the border's width as drawn, so the light starts at its outer edge
   and reaches as far past it whatever the weight. */
function drawSelectionHalo(g, isBio, rim){
  const halo = document.createElementNS(NS, 'g');
  halo.setAttribute('class', 'node-halo');
  halo.setAttribute('aria-hidden', 'true');
  const bare = (c)=>{
    c.removeAttribute('id'); c.removeAttribute('class'); c.removeAttribute('style');
    c.removeAttribute('filter');
    c.style.strokeWidth = rim;
    return c;
  };
  [...g.children].forEach(p=>{
    const tag = p.tagName.toLowerCase();
    if(/^(rect|polygon|ellipse|path)$/.test(tag) || (isBio && tag === 'circle')){
      if(!HALO_SKIP.test(p.getAttribute('class') || '')) halo.appendChild(bare(p.cloneNode(false)));
      return;
    }
    if(p.classList.contains('bio-ring')){ halo.appendChild(bare(p.cloneNode(true))); return; }
    const tabs = p.classList.contains('lang-chips') ? p : tag === 'a' ? p : null;
    if(!tabs) return;
    const copy = document.createElementNS(NS, 'g');
    ['mask', 'transform'].forEach(a=>{ if(tabs.hasAttribute(a)) copy.setAttribute(a, tabs.getAttribute(a)); });
    tabs.querySelectorAll('.lang-chip-bg, .node-link-bg').forEach(bg=>{
      /* Each ground with the turns and moves of the groups it stands in. */
      let at = bg, chain = [];
      while(at && at !== tabs){ if(at.getAttribute('transform')) chain.unshift(at.getAttribute('transform')); at = at.parentNode; }
      const c = bare(bg.cloneNode(false));
      if(chain.length) c.setAttribute('transform', chain.join(' '));
      copy.appendChild(c);
    });
    if(copy.firstChild) halo.appendChild(copy);
  });
  if(!halo.firstChild) return;
  haloLight(halo, g, 'node:' + g.dataset.id);
  g.insertBefore(halo, g.firstChild);
}
/* A halo's own filter: #sel-halo over a region a fixed reach round what it
   lights (`g`), so a flat shape's glow is not cut short by a share of its size. */
const HALO_ROOM = 24;
function haloLight(halo, g, key){
  let b = null;
  try{ b = g.getBBox(); }catch(e){}
  const base = document.getElementById('sel-halo'), defs = base && base.parentNode;
  if(!defs || !b || !(b.width || b.height)) return;
  const id = defId('sel-halo-', key);
  let f = document.getElementById(id);
  if(!f){ f = base.cloneNode(true); f.id = id; defs.appendChild(f); }
  Object.entries({filterUnits: 'userSpaceOnUse', x: b.x - HALO_ROOM, y: b.y - HALO_ROOM,
                  width: b.width + 2 * HALO_ROOM, height: b.height + 2 * HALO_ROOM})
    .forEach(([a, v])=> f.setAttribute(a, typeof v === 'number' ? v.toFixed(1) : v));
  halo.style.setProperty('--halo', `url(#${id})`);
}
/* Filters no halo names any more (an entry deleted, a card closed), so the
   defs do not grow with every entry ever lit. */
function dropUnusedHalos(){
  const base = document.getElementById('sel-halo'), defs = base && base.parentNode;
  if(!defs) return;
  const used = new Set();
  document.querySelectorAll('[style*="--halo"]').forEach(e=>{
    const m = /url\(#([^)]+)\)/.exec(e.style.getPropertyValue('--halo'));
    if(m) used.add(m[1]);
  });
  defs.querySelectorAll('filter[id^="sel-halo-"]').forEach(f=>{ if(!used.has(f.id)) f.remove(); });
}
/* The outline of any shape an entry draws, as a path, for fittedDash. */
function outlineDOf(elm){
  const tag = elm.tagName.toLowerCase(), A = (k)=> +elm.getAttribute(k) || 0;
  if(tag === 'path') return elm.getAttribute('d');
  if(tag === 'rect') return rectOutlineD(A('x'), A('y'), A('width'), A('height'), A('rx'));
  if(tag === 'line') return `M${A('x1')},${A('y1')} L${A('x2')},${A('y2')}`;
  if(tag === 'polygon' || tag === 'polyline'){
    const v = String(elm.getAttribute('points') || '').trim().split(/[\s,]+/).map(Number);
    if(v.length < 4) return null;
    let d = `M${v[0]},${v[1]}`;
    for(let i = 2; i + 1 < v.length; i += 2) d += ` L${v[i]},${v[i+1]}`;
    return tag === 'polygon' ? d + ' Z' : d;
  }
  return null;
}
/* A round outline has no sides: it is given a whole number of repeats
   round it, so the dash it starts on is the dash it ends on. */
function roundDash(elm, dash){
  const tag = elm.tagName.toLowerCase(), A = (k)=> +elm.getAttribute(k) || 0;
  const rx = tag === 'circle' ? A('r') : A('rx'), ry = tag === 'circle' ? A('r') : A('ry');
  if(!(rx > 0 && ry > 0)) return null;
  const L = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
  const pat = String(dash).trim().split(/[\s,]+/).map(Number);
  const P = pat.reduce((a, b)=> a + b, 0);
  if(!(P > 0)) return null;
  const k = L / (Math.max(1, Math.round(L / P)) * P);
  return pat.map(v=> (v * k).toFixed(2)).join(' ');
}
function fitDashesIn(g, dash){
  g.querySelectorAll('[stroke-dasharray]').forEach(elm=>{
    if(elm.getAttribute('stroke-dasharray') !== dash || elm.closest('.node-halo')) return;
    const tag = elm.tagName.toLowerCase();
    if(tag === 'circle' || tag === 'ellipse'){
      const a = roundDash(elm, dash);
      if(a) elm.setAttribute('stroke-dasharray', a);
      return;
    }
    const f = fittedDash(outlineDOf(elm), dash);
    if(!f) return;
    elm.setAttribute('stroke-dasharray', f.array);
    if(f.offset) elm.setAttribute('stroke-dashoffset', f.offset.toFixed(2));
  });
}
/* A switch's pill, left of the entry: 0 or 1 with its words. A reader's press
   is theirs alone and drives scenarios; the editor's sets the starting state. */
const SWITCH_H = 14, SWITCH_GAP = 5;
const SWITCH_FACE = "'IBM Plex Mono',monospace";
function drawSwitchPill(g, n, liveN){
  const on = n.switch.on, words = n.switch.words[on ? 1 : 0] || (on ? '1' : '0');
  const tw = Math.max(8, measureText(words, {fontSize: 10, family: SWITCH_FACE}));
  const w = SWITCH_H * 1.7 + tw + 8, x = n.x - w - SWITCH_GAP, y = n.y + n.h / 2 - SWITCH_H / 2;
  const pg = el('g', {class: 'switch-pill' + (on ? ' on' : ''), 'data-switch': n.id, role: 'switch',
                      'aria-checked': on ? 'true' : 'false', tabindex: '0',
                      style: `--switch-ink:${n.color || 'var(--ink)'};`}, g);
  el('rect', {class: 'switch-bg', x: x.toFixed(2), y: y.toFixed(2), width: w.toFixed(2), height: SWITCH_H, rx: SWITCH_H / 2}, pg);
  const tx = x + 4 + SWITCH_H * 0.85, kr = SWITCH_H / 2 - 3;
  el('rect', {class: 'switch-track', x: (x + 3).toFixed(2), y: (y + 3).toFixed(2), width: (SWITCH_H * 1.7 - 2).toFixed(2),
              height: SWITCH_H - 6, rx: (SWITCH_H - 6) / 2}, pg);
  el('circle', {class: 'switch-knob', cx: (on ? x + 1 + SWITCH_H * 1.7 - kr : x + 3 + kr).toFixed(2), cy: (y + SWITCH_H / 2).toFixed(2), r: kr}, pg);
  const t = el('text', {class: 'switch-words', x: (tx + SWITCH_H * 0.85 + 2).toFixed(2), y: (y + SWITCH_H / 2 + 3.5).toFixed(2)}, pg);
  t.textContent = words;
  t.setAttribute('translate', 'no');
  pg.addEventListener('mousedown', ev=> ev.stopPropagation());
  pg.addEventListener('pointerdown', ev=> ev.stopPropagation());
  pg.addEventListener('dblclick', ev=> ev.stopPropagation());
  const flip = (ev)=>{ ev.stopPropagation(); ev.preventDefault(); flipSwitch(liveN().id); };
  pg.addEventListener('click', flip);
  pg.addEventListener('keydown', ev=>{
    if(ev.key !== 'Enter' && ev.key !== ' ') return;
    flip(ev);
    keepKeyFocus('data-switch', liveN().id);
  });
}
/* A switch or lever pressed from the keyboard keeps the focus on its new
   drawing. */
function keepKeyFocus(attr, id){
  const again = document.querySelector(`[${attr}="${cssEscape(id)}"]`);
  if(again && again !== document.activeElement) again.focus({preventScroll: true});
}
const PORT_CATCH_R = 6;
const SPLIT_PORT_W = 0.6, SPLIT_PORT_GAP = 2;
/* A side's strip as thin as a split's, on the same middle line. */
function splitBand(band, side){
  const show = Object.assign({}, band.show), across = side === 'top' || side === 'bottom' ? 'height' : 'width';
  const at = across === 'height' ? 'y' : 'x';
  show[at] += (show[across] - SPLIT_PORT_W) / 2; show[across] = SPLIT_PORT_W;
  return {show, hit: band.hit};
}
function litPortNear(g, side, ev, ring){
  g.querySelectorAll('.fixed-port.lit').forEach(c=> c.classList.remove('lit'));
  if(!side || !ev) return;
  const at = clientToWorld(ev.clientX, ev.clientY);
  let best = null, bd = Infinity;
  const n = nodes.get(g.dataset.id);
  g.querySelectorAll(`.fixed-port[data-side="${side}"][data-ring="${ring || 0}"]`).forEach(c=>{
    if(n && !ownPortOpen(n, side, +c.dataset.port.split('-')[1], ring || 0)) return;
    const d = Math.hypot(+c.getAttribute('cx') - at.x, +c.getAttribute('cy') - at.y);
    if(d < bd){ bd = d; best = c; }
  });
  if(best) best.classList.add('lit');
}
function flipSwitch(id){
  const n = nodes.get(id);
  if(!n || !n.switch) return;
  const nowOn = !n.switch.on;
  if(readOnlyView){
    if(switchFlips.has(id)) switchFlips.delete(id); else switchFlips.add(id);
    readerTurned([id]);
    scenariosFire(nowOn ? 'switchOn' : 'switchOff', id);
    return;
  }
  applyEdit(()=>{
    const w = workingEntry(id);
    if(!w) return;
    const opts = entryOpts(w.entry);
    opts.switch = Object.assign({}, opts.switch || {}, {on: nowOn});
    if(!opts.switch.on) delete opts.switch.on;
    putEntry(w.index, w.entry, opts);
  });
}
/* The block a lever stands on, where its value is written and its
   connectors meet it (portOnSide). Set so that everywhere the stick can lean
   is centred in the box: a turned lever turns about its own middle. */
function leverBaseOf(n){
  const L = n.lever, s = Math.min(n.w, n.h), h = n.h;
  const bw = Math.min(n.w * 0.7, s * 0.8), bh = Math.max(9, h * 0.2);
  const lean = L.count > 2 ? 60 : 45;
  const len = Math.max(8, h * 0.94 - bh - s * 0.12), knobR = s * 0.085 * Math.sqrt(weightK(n));
  const rise = Math.max(...Array.from({length: Math.max(2, L.count)}, (_, i)=>
    Math.cos(lean * (i / (Math.max(2, L.count) - 1) * 2 - 1) * Math.PI / 180))) * len + knobR;
  const by = n.y + (h - bh - rise) / 2 + rise;
  return {x: n.x + n.w / 2 - bw / 2, y: by, w: bw, h: bh, bw, bh, by, lean, len, knobR};
}
/* A lever drawn inside its box in the box's colour: marks for each position,
   the current one filled. A press advances it (wrapping); for a reader at once
   and only for them, in the editor by double press, which sets the starting
   position. */
function drawLever(g, n, liveN){
  const L = n.lever, s = Math.min(n.w, n.h);
  const cx = n.x + n.w / 2;
  const frac = L.count > 1 ? L.at / (L.count - 1) : 0;
  const fg = el('g', {class: 'lever-face', 'data-lever': n.id, role: 'slider', tabindex: '0',
                      'aria-valuemin': '0', 'aria-valuemax': String(L.count - 1), 'aria-valuenow': String(L.at),
                      style: `--lever-ink:${n.color || 'var(--ink)'};`}, g);
  /* Under the entry's grips, so a picked lever can be resized. */
  const ctl = g.querySelector(':scope > .node-controls');
  if(ctl) g.insertBefore(fg, ctl);
  /* The whole box is the press's, so it is not missed by a hair. */
  el('rect', {class: 'lever-hit', x: n.x.toFixed(2), y: n.y.toFixed(2), width: n.w.toFixed(2), height: n.h.toFixed(2)}, fg);
  /* One look: a thin stick with a ball on a low block showing its value. It
     travels left to right: first position leans left, last right, 45° either
     way for two positions, 60° for more. Slider and dial are drawn as this. */
  const {bw, bh, by, lean, len, knobR} = leverBaseOf(n);
  const a = lean * (frac * 2 - 1) * Math.PI / 180, px = cx, py = by;
  const tip = [px + Math.sin(a) * len, py - Math.cos(a) * len];
  /* It wears the entry's look: border style, weight and corners for its base,
     fill for the base's ground. */
  const k = weightK(n), key = borderStyleOf(n);
  const dash = (BORDER_STYLES[key] || BORDER_STYLES.solid).dash;
  el('line', {class: 'lever-handle', x1: px.toFixed(2), y1: py.toFixed(2), x2: tip[0].toFixed(2), y2: tip[1].toFixed(2),
              'stroke-width': (Math.max(1.5, s * 0.045) * k).toFixed(2)}, fg);
  el('circle', {class: 'lever-knob', cx: tip[0].toFixed(2), cy: tip[1].toFixed(2), r: knobR.toFixed(2)}, fg);
  const rx = hasSquareCorners(n) ? 0 : bh / 2;
  const ground = n.bg && n.bg.length ? `fill:${n.bg[0]};` : '';
  if(key === 'wavy'){
    el('path', {class: 'lever-base', d: wavyRectPath(cx - bw / 2, by, bw, bh, 0), style: ground + `stroke-width:${(1.2 * k).toFixed(2)};`}, fg);
  } else if(key === 'double'){
    const o = dblOffOf(n) * 0.6;
    el('rect', {class: 'lever-base', x: (cx - bw / 2 - o).toFixed(2), y: (by - o).toFixed(2), width: (bw + 2 * o).toFixed(2), height: (bh + 2 * o).toFixed(2),
                rx: rx ? (rx + o).toFixed(2) : 0, style: ground + `stroke-width:${(dblLineOf(n) * 0.8).toFixed(2)};`}, fg);
    el('rect', {class: 'lever-base', x: (cx - bw / 2 + o).toFixed(2), y: (by + o).toFixed(2), width: Math.max(1, bw - 2 * o).toFixed(2), height: Math.max(1, bh - 2 * o).toFixed(2),
                rx: rx ? Math.max(0, rx - o).toFixed(2) : 0, style: `fill:none;stroke-width:${(dblLineOf(n) * 0.8).toFixed(2)};`}, fg);
  } else {
    const a = {class: 'lever-base', x: (cx - bw / 2).toFixed(2), y: by.toFixed(2), width: bw.toFixed(2), height: bh.toFixed(2),
               rx: rx.toFixed(2), style: ground + `stroke-width:${(1.2 * k).toFixed(2)};`};
    if(dash) a['stroke-dasharray'] = dash;
    el('rect', a, fg);
  }
  /* The value sits in the block as the entry's words are aligned. */
  const pad = bh * 0.35, nx = n.align === 'left' ? cx - bw / 2 + pad : n.align === 'right' ? cx + bw / 2 - pad : cx;
  el('text', {class: 'lever-num', x: nx.toFixed(2), y: (by + bh / 2).toFixed(2), 'font-size': (bh * 0.66).toFixed(2),
              'text-anchor': n.align === 'left' ? 'start' : n.align === 'right' ? 'end' : 'middle'}, fg)
    .textContent = String(leverValue(L, L.at));
  /* A reader moves it with one press; an editor with a double press, so one
     press still picks it. */
  let down = null;
  fg.addEventListener('pointerdown', ev=>{ down = {x: ev.clientX, y: ev.clientY}; });
  fg.addEventListener('click', ev=>{
    const d = down;
    down = null;
    if(!readOnlyView || !d || Math.hypot(ev.clientX - d.x, ev.clientY - d.y) > 4) return;
    ev.stopPropagation();
    flipLever(liveN().id);
  });
  fg.addEventListener('dblclick', ev=>{
    ev.stopPropagation();
    if(!readOnlyView) flipLever(liveN().id);
  });
  /* Slider keys: Enter/Space advance, arrows step (stopping at the ends),
     Home/End jump. */
  fg.addEventListener('keydown', ev=>{
    const L = liveN().lever;
    if(!L) return;
    const to = ev.key === 'Enter' || ev.key === ' ' ? (L.at + 1) % L.count
      : ev.key === 'ArrowRight' || ev.key === 'ArrowUp' ? Math.min(L.at + 1, L.count - 1)
      : ev.key === 'ArrowLeft' || ev.key === 'ArrowDown' ? Math.max(L.at - 1, 0)
      : ev.key === 'Home' ? 0 : ev.key === 'End' ? L.count - 1 : null;
    if(to === null) return;
    ev.stopPropagation(); ev.preventDefault();
    if(to !== L.at) flipLever(liveN().id, to);
    keepKeyFocus('data-lever', liveN().id);
  });
}
function flipLever(id, to){
  const n = nodes.get(id);
  if(!n || !n.lever) return;
  const next = to === undefined ? (n.lever.at + 1) % n.lever.count : to;
  if(readOnlyView){
    switchSteps.set(id, next);
    readerTurned([id]);
    scenariosFire(next ? 'switchOn' : 'switchOff', id);
    scenariosFire('switchAt', id, 0, leverValue(n.lever, next));
    return;
  }
  applyEdit(()=>{
    const w = workingEntry(id);
    if(!w) return;
    const opts = entryOpts(w.entry);
    opts.switch = Object.assign({}, opts.switch || {}, {at: next});
    if(!next) delete opts.switch.at;
    putEntry(w.index, w.entry, opts);
  });
}
/* An entry only moved by something else is not even drawn: a pass that knows
   only positions changed (`still`, rebuildChart's `moved`) asks first. */
var keptMisses = [];
/* Equal within a fraction of a unit (underline lengths vary with zoom). */
function nearlyTheSame(a, b){
  if(a === b) return true;
  const num = /-?\d+(?:\.\d+)?/g;
  if(a.replace(num, '#') !== b.replace(num, '#')) return false;
  const x = a.match(num) || [], y = b.match(num) || [];
  return x.length === y.length && x.every((v, i)=> Math.abs(v - y[i]) <= 0.25);
}
function entryInputKey(n){
  if(isLinkNode(n)) return null;
  try{ return JSON.stringify(n); } catch(e){ return null; }
}
function drawOrKeep(n, kept, draw, still){
  const old = kept.get(n.id);
  const inKey = still !== undefined ? entryInputKey(n) : null;
  const before = inKey !== null ? Object.assign({}, n) : null;
  const layers = ENTRY_LAYERS();
  const marks = layers.map(L=> L.lastChild);
  /* Only a drawing untouched since: its own attributes are reset (pick, hover,
     carry are reapplied); if anything inside changed, it is drawn afresh. */
  const intact = old && old.pieces.every(p=> p.isConnected) && (()=>{
    old.pieces.forEach((p, i)=> ['class', 'style', 'transform'].forEach((a, k)=>{
      const v = old.attrs[i][k];
      if(v === null){ if(p.hasAttribute(a)) p.removeAttribute(a); }
      else if(p.getAttribute(a) !== v) p.setAttribute(a, v);
    }));
    /* …as it was left: a callout's card is recoloured after it is
       drawn, once its leader's colour is known (recolourCalloutCard). */
    return drawingSig(old.pieces) === (old.after || old.sig);
  })();
  /* The old drawing's id attribute is renamed while the new one is drawn, so
     lookups by id find the new one. */
  const verify = !!window.RIZOMATICA_VERIFY_KEPT;
  const same = !!still && inKey !== null && intact && old.inKey === inKey && !!old.patch;
  if(same && !verify){
    Object.assign(n, old.patch);
    nodeControlsWanted.delete(n.id);
    if(wantedBeforePass.has(n.id)) nodeControlsWanted.set(n.id, wantedBeforePass.get(n.id));
    drawnEntries.set(n.id, old);
    return;
  }
  if(old) old.pieces.forEach((p, i)=>{ if(old.ids[i] !== null) p.setAttribute('data-id', '\u0000'); });
  draw(n);
  let patch = null;
  if(before){
    patch = {};
    Object.keys(n).forEach(k=>{ if(n[k] !== before[k]) patch[k] = n[k]; });
  }
  if(old) old.pieces.forEach((p, i)=>{ if(old.ids[i] !== null) p.setAttribute('data-id', old.ids[i]); });
  const pieces = [];
  layers.forEach((L, i)=>{
    for(let e = marks[i] ? marks[i].nextSibling : L.firstChild; e; e = e.nextSibling) pieces.push(e);
  });
  const sig = drawingSig(pieces);
  if(same && !(nearlyTheSame(old.sig, sig) && nearlyTheSame(JSON.stringify(old.patch), JSON.stringify(patch)))) keptMisses.push(n.id);
  if(intact && old.sig === sig){
    pieces.forEach(p=> p.remove());
    nodeControlsWanted.delete(n.id);
    if(wantedBeforePass.has(n.id)) nodeControlsWanted.set(n.id, wantedBeforePass.get(n.id));
    old.inKey = inKey; old.patch = patch;
    drawnEntries.set(n.id, old);
    return;
  }
  drawnEntries.set(n.id, {sig, pieces, inKey, patch,
    ids: pieces.map(p=> p.getAttribute('data-id')),
    attrs: pieces.map(p=> [p.getAttribute('class'), p.getAttribute('style'), p.getAttribute('transform')])});
}
/* Removes orphaned drawings and puts the rest in this pass's order; only new
   drawings move unless the entry order changed. */
function settleEntryLayers(){
  const owned = new Map(ENTRY_LAYERS().map(L=> [L, []]));
  drawnEntries.forEach(rec=> rec.pieces.forEach(p=>{ const list = owned.get(p.parentNode); if(list) list.push(p); }));
  owned.forEach((list, L)=>{
    const keep = new Set(list);
    for(let e = L.firstChild; e;){ const next = e.nextSibling; if(!keep.has(e)) L.removeChild(e); e = next; }
    let cur = L.firstChild;
    list.forEach(p=>{ if(p === cur) cur = cur.nextSibling; else L.insertBefore(p, cur); });
  });
}
/* Where each array was drawn, and the hatched arrays a carry stood over last
   frame (refitArraysForDrag). Here because the first chart is drawn as this
   part runs. */
var arrayDrawnAt = new Map();
var arraysUnderCarry = new Set();
function renderNodes(opts){
/* `arraysOnly` redraws just the arrays, with their own patterns and gradients
   (see refitArraysForDrag). */
const arraysOnly = !!(opts && opts.arraysOnly);
// Drawn where the entries stand, so not inside layers a carry has moved
// (carryPlate); a preview draws nothing on the chart.
if(carryPlateNow && !(opts && opts.preview)) dropCarryPlate();
/* `preview` draws one entry not on the chart (52-templates.js) with the chart's
   own code and returns its drawing. */
const preview = opts && opts.preview;
/* `only` redraws just those entries (readerTurned changes one entry's look).
   Arrays are not among them. */
const only = opts && opts.only;
if(preview){
  /* Nothing: the passes' bookkeeping below is the chart's. */
} else if(arraysOnly){
  nodeDefs.querySelectorAll('[data-array-def]').forEach(d=>{ if(!arrayKept(opts, d.getAttribute('data-array-def'))) d.remove(); });
} else if(only){
  wantedBeforePass = new Map(nodeControlsWanted);
  only.forEach(id=> nodeControlsWanted.delete(id));
} else {
  dropPrerendered();
  /* What the last pass drew stays where it is until this one has drawn
     the same entries again and compared (see drawOrKeep). */
  wantedBeforePass = new Map(nodeControlsWanted);
  nodeControlsWanted.clear();
}
if(!preview && !only) [...arrayLayer.children].forEach(g=>{ if(!(arraysOnly && arrayKept(opts, g.dataset.id))) g.remove(); });
/* Drawn in stacking order. Pictures sent behind the connectors go into a layer
   under the arrows. */
const drawOne = (n)=>{
  /* The entry as the chart has it now, for handlers on a kept drawing
     (drawOrKeep). */
  const liveN = ()=> nodes.get(n.id) || n;
  const shape = n.shape || 'rect';
  const isBio = shape==='ellipse';
  /* A link node is drawn as a portrait's circle is, and is nothing else a
     portrait is: no picture, no card, no words — see isLinkNode. */
  const isLinkNode = shape==='link';
  /* A split is the same circle again, smaller, and filled with its colour:
     a dot on the line, which is what it is — see isSplitNode. */
  const isSplit = shape==='split';
  // The tabs this drawing stands on its top edge, for an array's hatching to stop at (arrayHatchHoles).
  n.tabHoles = [];
  const isRound = isBio || isLinkNode || isSplit;
  const isImage = shape==='image';
  const isTextbox = shape==='textbox';
  // A hub: a box with echo rings spreading out. A local multiverse: a stack of
  // boxes, only the front one part of the geometry.
  /* Read off the entry's TAGS, not its shape. Free-standing elements — a
     picture, a bare line of text — are not entries and take no scenery. */
  /* Portraits take neither. */
  const isArray = shape==='array';
  const isHub = !isFreeShape(shape) && !isRound && !isArray && nodeHasTag(n, HUB_TAG);
  const isLocal = !isFreeShape(shape) && !isRound && !isArray && nodeHasTag(n, LOCAL_TAG);
  /* A merge's entry, in its lineages' colours (mergePainted). */
  const isAmalgam = mergePainted(n);
  /* A callout is drawn by the default branch, so ports and handles are the same
     code; only the stylesheet knows. */
  const isCallout = shape==='callout';
  // Free-standing elements: they sit on the chart but are not part of its
  // lineage — no connector edges, no ports, no link badge, no language tabs.
  const isFree = isImage || isTextbox;
  // Only a boxed entry can be divided into bands.
  const isCard = !!n.card && !isRound && !isFree;
  /* Which border style, and whether it is the rippled one. */
  const borderKey = borderStyleOf(n);
  const borderDash = (BORDER_STYLES[borderKey] || BORDER_STYLES.solid).dash;
  const isWavy = isWavyBorder(n);
  /* The flowchart figure it is drawn as, if any — see nodeFigure. */
  const fig = isCard ? null : nodeFigure(n);
  /* …or the figure a card is laid out in: bands stand where the figure holds
     words, the outline round them. */
  const cardFig = isCard ? nodeFigure(n) : null;
  /* Rounded or square: every radius goes through `rad`. */
  const square = hasSquareCorners(n);
  const rad = (r)=> square ? 0 : Math.max(0, r);
  const z = n.z || 0;
  const g = el('g',{class:'node', 'data-id':n.id},
                 isArray ? arrayLayer : z < 0 ? backLayer : z > 0 ? frontLayer : nodeLayer);
  /* A lever is block and stick only; its box remains for picking, carrying and
     connecting. */
  /* Every lever, whatever look it was given: there is one. */
  if(n.lever) g.classList.add('node-lever');
  /* Behind every array drawn before it: those are the ones inside it. */
  if(isArray){ g.classList.add('node-array'); arrayLayer.insertBefore(g, arrayLayer.firstChild); }
  if(isBio) g.classList.add('node-bio');
  /* Dressed as a portrait's circle is — the stylesheet's circle rules are
     all written for that class — and known apart by its own. */
  if(isLinkNode) g.classList.add('node-bio', 'node-link-node');
  if(isSplit) g.classList.add('node-bio', 'node-split');
  if(isCallout) g.classList.add('node-callout');
  /* A drafting leader: the words stand on a shelf, with no card round
     them — see drawCalloutLeaders, which draws the shelf with the line. */
  if(isCallout && n.leader && n.leader.shelf) g.classList.add('callout-shelf');
  if(isFree) g.classList.add('node-free');
  if(isImage) g.classList.add('node-image');
  if(isTextbox) g.classList.add('node-textbox');
  if(isCard) g.classList.add('node-card');
  /* One image to a screen reader, named by spokenNameOf. Arrays and bare
     pictures are hidden (the text view lists entries, 41-text-view.js). */
  if(isArray || isImage) g.setAttribute('aria-hidden', 'true');
  else { g.setAttribute('role', 'img'); g.setAttribute('aria-label', spokenNameOf(n)); }
  const fontFamily = fontFamilyFor(n.font);
  /* A callout is set like a connector's plate (size, face, wrap width): two
     forms of one remark. */
  const isCalloutShape = (n.shape || '') === 'callout';
  const fontSize = (n.fontSize && n.fontSize>=6 && n.fontSize<=28) ? n.fontSize
                 : (isCalloutShape ? EDGE_NOTE_FS : NODE_FS);
  const fontScale = fontSize / NODE_FS;
  const lineH = LINE_H * fontScale;
  n.chipLeft = null; n.chipRight = null;
  let chipGroup = null, linkWrap = null;
  /* The chip row follows the multi-language setting, showing the default chip
     at once. */
  const langTabList = (n.multiLang && Array.isArray(n.langTabs)) ? n.langTabs : [];
  const hasLangTabs = !!n.multiLang;
  const allTexts = hasLangTabs ? [n.label, ...langTabList.map(t=>t.text)] : [n.label];

  /* Size follows the text: the narrowest width keeping the longest text within
     MAX_LINES lines, measured, clamped to MINW–MAXW; height follows. opts.size
     overrides. */
  /* A quarter-turned entry is laid out upright, then the drawing is turned. The
     chart reasons with the turned box; a hand-set size is the turned box's,
     turned back for layout (see turnDrawing). */
  const turn = quarterTurnOf(n);
  const turned = turn === 90 || turn === 270;
  const rawManual = (turned && n.size) ? {w: n.size.h, h: n.size.w} : n.size;
  /* A size set by hand on a figure card is the outline's; the bands are
     laid out in the box it holds, worked out back from it. */
  /* A template keeps its proportion, so the size is first brought to it
     as the outline would be, or the box inside would not follow it. */
  const figAr = cardFig && cardFig.runs ? (cardFig.ar || 1) : 0;
  const figManual = (figAr && rawManual)
    ? (rawManual.w / rawManual.h < figAr ? {w: rawManual.h * figAr, h: rawManual.h} : {w: rawManual.w, h: rawManual.w / figAr})
    : rawManual;
  const manual = (cardFig && figManual) ? figureInnerOf(cardFig, figManual.w, figManual.h, true) : rawManual;
  /* Text is never folded by the measurer: it breaks only where typed. The box
     widens to its maximum, then clips. */
  const noWrap = !isCalloutShape;
  /* A portrait's side: the smaller of a hand-set width and height. */
  const bioSide = isBio
    ? (manual ? Math.max(BIO_MIN_SIZE, Math.round((manual.w + manual.h) / 2)) : BIO_SIZE)
    : isLinkNode ? LINK_NODE_SIZE
    : isSplit ? SPLIT_SIZE
    : 0;
  let w = isRound ? bioSide
        : isImage ? (manual ? manual.w : IMAGE_DEFAULT_W)
        // A caption runs wide on one line until its corner is dragged.
        : isTextbox ? (manual ? manual.w : autoNodeWidth(allTexts, fontSize, fontFamily, 1, TEXTBOX_MAXW))
        // A card needs room for a picture as well as words, so it starts
        // wider than a plain entry and is allowed to grow further.
        : isCard ? (manual ? manual.w : Math.max(CARD_MINW,
                      autoNodeWidth(allTexts, fontSize, fontFamily, 2, CARD_MAXW)))
        /* A one-line label starts at the widest box and is closed onto its ink
           below. */
        /* …and a callout wraps where the plate wraps, rather than running
           on to an entry's full width. */
        : isCalloutShape ? (manual ? manual.w
            : Math.min(EDGE_NOTE_MAXW, autoNodeWidth(allTexts, fontSize, fontFamily, 4, EDGE_NOTE_MAXW)))
        : (manual ? manual.w : noWrap ? NODE_LINE_MAXW : autoNodeWidth(allTexts, fontSize, fontFamily));
  // Re-centre in the layout slot, unless this node was placed by hand — a
  // hand-placed node's x IS the answer and must not drift.
  if(!n.pos && typeof n.slotX === 'number'){
    n.x = n.slotX + (n.slotW - w)/2;
  }
  n.w = w;
  /* How much of each side the border takes before the words start. */
  /* …which varies by style (textInsetFor). Cards keep the old padding. */
  /* …and a caption closes on its words exactly as an entry does: the
     frame it shows when pointed at stands the same pixel off them. */
  /* A card that is a heading and nothing else (see below) is drawn the
     way an entry is, so it closes on its words the way an entry does. */
  /* The middle band's words: the line its kind of medium writes
     (42-media-types.js). */
  const cardMediumText = isCard ? cardMediumOf(n) : '';
  const cardBare = isCard && !n.image && !drawsOnChart(n.note || '') && !cardMediumText;
  const closesOnInk = !isRound && !isImage && (!isCard || cardBare);
  /* A card with only a picture and a heading keeps its heading's width. */
  const cardPicOnly = isCard && !cardBare && !drawsOnChart(n.note || '') && !cardMediumText;
  /* Card bands close on their ink at textInsetFor's inset, from border and
     rules; width is at least the card minimum. */
  const inkPad = closesOnInk || isCard ? textInsetFor(n) : NODE_PAD_X;
  /* The corner every radius on the entry is measured from: see
     inkCornerR. A card and a picture keep the old one. */
  const cornerR = closesOnInk ? inkCornerR(n) : 5;
  // Kept for an array's hatching, whose hole under this entry has to be
  // the same box with the same corners (arrayHatchHoles).
  n.cornerAt = rad(cornerR);
  const maxChars = noWrap ? Infinity : Math.max(8, Math.round((w - inkPad*2) / (fontSize*0.55)));
  // Hard pixel ceiling for a line of this node's text, so no script's
  // glyph widths can push a label past the border (see wrapLabel's `fit`).
  const fit = { maxWidth: w - inkPad*2, fontSize, family: fontFamily, noWrap };
  // Height fits the tallest of every text the entry can show, so switching tabs
  // never relays the chart.
  /* The ink of every text (main label and tabs), measured (measureTextBlock). */
  const blocks = allTexts.map(t=>
    measureTextBlock(t, maxChars, lineH, fontScale,
                     {fontSize, family: fontFamily}, fit));
  const maxTotalH = Math.max(...blocks.map(bq=> bq.height));
  const maxInkW = Math.max(...blocks.map(bq=> bq.width));
  /* The box closes on the widest line actually produced; the wrap cannot
     change. */
  /* An empty box is one grid step square, the smallest box that holds words
     (see GRID). */
  /* A figure closes on its words, then grows to what its outline needs
     (figureFit); empty, it is the outline round one grid square. */
  const figBox = fig ? figureFit(fig, Math.max(maxInkW + inkPad*2, GRID), Math.max(maxTotalH + inkPad*2, GRID)) : null;
  const emptyBox = closesOnInk && !manual && !(maxInkW > 0) && !fig;
  if(!manual && figBox){
    n.w = w = round2(figBox.w);
    if(!n.pos && typeof n.slotX === 'number') n.x = n.slotX + (n.slotW - w)/2;
  } else if(!manual && closesOnInk){
    /* Exactly ink plus inset: no rounding up, no floor. */
    n.w = w = emptyBox ? GRID : Math.min(w, round2(maxInkW + inkPad*2));
    if(!n.pos && typeof n.slotX === 'number') n.x = n.slotX + (n.slotW - w)/2;
  }
  /* A card grows to its ink too, between its two bounds, so a long heading is
     not clipped. */
  /* …and the minimum applies only to a card with more than a heading. */
  if(isCard && !manual){
    if(cardBare || cardPicOnly) n.w = w = maxInkW > 0 ? Math.min(CARD_MAXW, round2(maxInkW + inkPad*2)) : GRID;
    else {
      const want = maxInkW > 0 ? Math.ceil(maxInkW) + inkPad*2 : CARD_MINW;
      n.w = w = Math.max(CARD_MINW, Math.min(CARD_MAXW, want));
    }
  }
  /* Clip only when the text is wider than its room. */
  const clipText = maxInkW > (w - inkPad*2) + 0.5;
  // A bio circle is a fixed size that owes nothing to its text — the text
  // isn't drawn in it at all.
  /* A card's height is its bands: picture, heading, body. Missing parts have no
     band. */
  const cardBodyFS = fontSize * CARD_BODY_SCALE;
  const cardBodyScale = cardBodyFS / NODE_FS;
  const cardBodyLineH = LINE_H * cardBodyScale;
  const cardBody = isCard && drawsOnChart(n.note || '') ? String(n.note).trim() : '';
  const cardBodyFit = { maxWidth: w - inkPad*2, fontSize: cardBodyFS, family: fontFamily };
  const cardBodyChars = Math.max(8, Math.round((w - inkPad*2) / (cardBodyFS*0.55)));
  const cardBodyOpts = {fontSize:cardBodyFS, family:fontFamily};
  const cardBodyInk = cardBody
    ? measureTextBlock(cardBody, cardBodyChars, cardBodyLineH, cardBodyScale, cardBodyOpts, cardBodyFit) : null;
  /* The middle band, between the heading and the note. */
  const cardMedFS = fontSize * CARD_MEDIUM_SCALE;
  const cardMedScale = cardMedFS / NODE_FS;
  const cardMedLineH = LINE_H * cardMedScale;
  const cardMedium = cardMediumText;
  const cardMedFit = { maxWidth: w - inkPad*2, fontSize: cardMedFS, family: fontFamily };
  const cardMedChars = Math.max(8, Math.round((w - inkPad*2) / (cardMedFS*0.55)));
  const cardMedOpts = {fontSize:cardMedFS, family:fontFamily};
  const cardMedInk = cardMedium
    ? measureTextBlock(cardMedium, cardMedChars, cardMedLineH, cardMedScale, cardMedOpts, cardMedFit) : null;
  /* Each band is its ink plus insets, measured from the line that bounds it
     (border or rule). */
  /* Rules between bands are drawn like the card's border (weight, dashes,
     double rails); a wavy card's rules are straight. */
  const ruleW = borderKey === 'double' ? dblBandOf(n) : borderWOf(n);
  const ruleIns = TEXT_GAP + ruleW / 2;
  const hasPic = isCard && !!n.image;
  const hasMed = !!cardMediumText;
  const hasBody = isCard && drawsOnChart(n.note || '');
  const headIns = {top: hasPic ? ruleIns : inkPad, bottom: (hasMed || hasBody) ? ruleIns : inkPad};
  const medIns = {top: ruleIns, bottom: hasBody ? ruleIns : inkPad};
  const bodyIns = {top: ruleIns, bottom: inkPad};
  const cardHeadH = !isCard ? 0
    : (maxInkW > 0 ? round2(maxTotalH + headIns.top + headIns.bottom) : GRID);
  /* The picture band: as deep as the picture's proportions need; a hand-set
     depth overrides; a cropped card keeps the fixed band. */
  const cardImgH = (isCard && n.image)
    ? (n.cardImgH != null ? n.cardImgH
       : n.cardCrop ? CARD_IMG_H
       /* As wide as the heading, as deep as that makes it; cardImgW/cardImgH
          shrink it. */
       : (()=>{ const r = imageAspect(n.image);
                return r ? Math.max(1, round2(w * r)) : CARD_IMG_H; })())
    : 0;
  const cardBodyH = cardBodyInk ? round2(cardBodyInk.height + bodyIns.top + bodyIns.bottom) : 0;
  const cardMedH = cardMedInk ? round2(cardMedInk.height + medIns.top + medIns.bottom) : 0;
  /* The smallest box this entry may be resized to: closed on its words, never
     past its own widest (see beginNodeResize). Computed upright and turned. A
     wrapping callout's floor follows its width. */
  const inkW = maxInkW > 0 ? maxInkW + inkPad*2 : 0;
  const minUpright = (isRound || isImage) ? null
    /* A card's picture never shrinks out of sight: it keeps a least depth. */
    : isCard ? {w: Math.max(GRID, Math.min(CARD_MAXW, Math.ceil(inkW))),
                h: Math.max(GRID, cardHeadH + cardMedH + cardBodyH + (hasPic ? CARD_IMG_MINH : 0))}
    : figBox ? {w: round2(figBox.w), h: round2(figBox.h)}
    : !(maxInkW > 0) ? {w: GRID, h: GRID}
    : {w: round2(Math.min(inkW, isTextbox ? TEXTBOX_MAXW : noWrap ? NODE_LINE_MAXW : inkW)),
       h: round2(maxTotalH + inkPad*2)};
  n.minSize = !minUpright ? null
    : turned ? {w: minUpright.h, h: minUpright.w} : minUpright;
  /* …and a size set by hand never holds the box below it either: words
     typed into a box sized by hand grow it, rather than run across its
     border. */
  if(manual && minUpright && w < minUpright.w){ n.w = w = minUpright.w; }
  /* …nor narrower than its chip row. */
  /* A turned entry: the upright width holds the chips, so its turned floor is
     the height. */
  if(hasLangTabs && !isRound && !isFree && !isImage){
    const need = round2(langChipsSpan(n, langTabList) + 4);
    if(w < need) n.w = w = need;
    const side = turned ? 'h' : 'w';
    if(n.minSize && n.minSize[side] < need) n.minSize[side] = need;
  }

  let h = isRound ? bioSide
          : isImage ? (manual ? manual.h : IMAGE_DEFAULT_H)
          : emptyBox ? GRID
          : isCard ? (manual ? manual.h : cardImgH + cardHeadH + cardMedH + cardBodyH)
          : manual ? manual.h
          : figBox ? round2(figBox.h)
          : closesOnInk ? round2(maxTotalH + inkPad*2)
          : Math.max(NODE_FIT_MINH, Math.ceil(maxTotalH) + NODE_PAD_Y*2);
  if(manual && minUpright && h < minUpright.h) h = minUpright.h;
  /* A number or sum is never smaller than one grid step. */
  if(n.math && !manual){
    if(w < GRID){ n.w = w = GRID; if(!n.pos && typeof n.slotX === 'number') n.x = n.slotX + (n.slotW - w)/2; }
    if(h < GRID) h = GRID;
  }
  /* A figure card: bands laid out as a plain card's, placed where the figure
     centres words (figureLayout). */
  let cardIn = null;
  if(cardFig){
    /* …held to a figure's floor (figBox). */
    if(!manual){ w = Math.max(w, 2*GRID); h = Math.max(h, GRID); }
    const O = figureFit(cardFig, w, h, true);
    const W = round2(O.w), H = round2(O.h);
    const L = figureLayout(cardFig, W, H);
    /* A template card keeps its bands in the middle, where its margin is. */
    cardIn = cardFig.runs ? {dx: (W - w)/2, dy: (H - h)/2, w, h} : {dx: L.cx - w/2, dy: L.cy - h/2, w, h};
    n.w = w = W; h = H;
    if(minUpright){
      const m = figureFit(cardFig, minUpright.w, minUpright.h, true);
      n.minSize = {w: round2(m.w), h: round2(m.h)};
    }
    if(!manual && !n.pos && typeof n.slotX === 'number') n.x = n.slotX + (n.slotW - w)/2;
  }
  /* A card that is only a heading closes on its words like an entry, and
     its ripple is placed as an entry's is (textReachIn). */
  /* Every card's bands close on ink at textInsetFor's inset, which holds a
     ripple's depth. */
  /* Placed as the turned box (as saved); drawn upright at the same middle. */
  /* A switch is always square: the larger
     side, whatever size it was given or grew to. */
  if(n.lever){ w = h = Math.max(w, h); n.w = w; }
  if(turned){ [w, h] = [h, w]; n.w = w; }
  n.h = h;
  /* A hand-placed entry grows about its middle: its position is read as the top
     of a default-height box and the real box is centred on it. */
  /* The offset is recorded so saving a dropped position undoes it
     (saveNodePositions). */
  n.growShift = 0;
  n.growShiftX = 0;
  if(n.pos && !manual && !isRound && !isImage){
    /* Quantised to whole grid steps, so entries stay on the grid. */
    /* A box closed on its words is centred on the reference box, shorter or
       taller, so middles stay where connectors meet them. */
    n.growShift = closesOnInk ? round2((h - NODE_GROW_REF) / 2)
                              : snapToGrid(Math.max(0, h - NODE_GROW_REF) / 2);
    n.y = n.pos.y - n.growShift;
    /* …and sideways by what the border takes beyond a plain one, so changing
       border style does not move the entry's middle. */
    if(closesOnInk && !isTextbox){
      n.growShiftX = round2(textReachIn(n) - NODE_BORDER_W / 2);
      n.x = n.pos.x - n.growShiftX;
    }
    /* A sum's result grows about its middle from a one-step box, since its
       number changes as a reader turns switches. */
    if(n.math === 'result'){
      n.growShiftX = round2((n.growShiftX || 0) + (w - GRID) / 2);
      n.x = n.pos.x - n.growShiftX;
    }
  }
  /* The box the chart keeps, and the upright one everything below is
     drawn in: the same middle, the sides the other way round. */
  const turnedBox = turned ? {x: n.x, y: n.y, w, h} : null;
  if(turned){
    const midX = n.x + w/2, midY = n.y + h/2;
    [w, h] = [h, w];
    n.w = w; n.h = h;
    n.x = midX - w/2; n.y = midY - h/2;
  }
  /* The box the bands stand in: the card itself, or on a figure card the
     room inside the outline. */
  const cX = cardIn ? n.x + cardIn.dx : n.x, cY = cardIn ? n.y + cardIn.dy : n.y;
  const cW = cardIn ? cardIn.w : w, cH = cardIn ? cardIn.h : h;
  /* Where the rules across the card fall, once its height is settled.
     The picture's rule is only there when there is a picture. */
  /* A card sized by hand gives the extra room to the picture; words take what
     they need. */
  const cardTextH = cardHeadH + cardMedH + cardBodyH;
  /* …never more than is left once the words have theirs. */
  const cardImgDepth = !isCard ? 0
    /* …whatever size the picture itself has (cardImgW, cardImgH); the rest of
       the band is filled. */
    : (manual && n.image) ? Math.max(0, cH - cardTextH)
    : Math.max(0, Math.min(cardImgH, cH - cardTextH));
  /* On a figure card the picture fills the figure from its top down to
     the rule, not only the inner box's share of it. */
  const cardImgB = isCard ? cY + cardImgDepth : 0;
  /* Bands below the picture take their own height in order; the heading takes
     the rest. */
  const cardHeadB = isCard
    ? ((cardMedium || cardBody)
        ? Math.min(cY + cH - cardMedH - cardBodyH,
                   cardImgB + Math.max(cardHeadH, cH - (cardImgB - cY) - cardMedH - cardBodyH))
        : cY + cH)
    : 0;
  const cardMedB = isCard ? (cardBody ? cardHeadB + cardMedH : cY + cH) : 0;
  /* Picture band depth; used only by the drawing (ports treat the card as one
     box). */
  n.cardTop = isCard ? cardImgB - n.y : 0;
  /* The heading's band, where the inline editor stands. */
  n.cardHead = isCard ? {top: cardImgB - n.y, h: cardHeadB - cardImgB} : null;

  /* Grounds are drawn in the entry's coordinates, so their userSpaceOnUse
     rulings travel with it and do not jump on drop. */
  let groundHost = null;
  const groundAnchor = ()=> groundHost ||
    (groundHost = el('g', {class:'ground-anchor', 'data-ground': n.id,
                           transform:`translate(${n.x},${n.y})`}, fanLayer));
  // The weave for a fan-fiction entry, laid on the canvas under everything
  // else so the entry itself and its connectors stay perfectly crisp.
  if(!isFree && n.tags && n.tags.includes(FANFIC_TAG)){
    const box = {
      x: -FANFIC_HALO, y: -FANFIC_HALO,
      width: n.w + FANFIC_HALO*2, height: h + FANFIC_HALO*2,
      rx: FANFIC_HALO
    };
    el('rect', Object.assign({}, box, {
      class: 'fanfic-weave', 'data-id': n.id,
      fill: 'url(#fanfic-weave)', mask: 'url(#fanfic-mask)'
    }), groundAnchor());
    /* A brighter copy of the weave, shown where the sweep's light crosses it (a
       mask; the weave already wears one). */
    el('rect', Object.assign({}, box, {
      class: 'fanfic-glint', 'data-id': n.id,
      fill: 'url(#fanfic-weave-lit)'
    }), groundAnchor());
  }
  /* The unreleased ground: the same patch and fade, so both tags share one
     piece of ground. */
  if(!isFree && n.tags && n.tags.includes(UNRELEASED_TAG)){
    const box = {
      x: -FANFIC_HALO, y: -FANFIC_HALO,
      width: n.w + FANFIC_HALO*2, height: h + FANFIC_HALO*2,
      rx: FANFIC_HALO
    };
    el('rect', Object.assign({}, box, {
      class: 'unreleased-rule', 'data-id': n.id,
      fill: 'url(#unreleased-rule)', mask: 'url(#fanfic-mask)'
    }), groundAnchor());
    el('rect', Object.assign({}, box, {
      class: 'unreleased-glint', 'data-id': n.id,
      fill: 'url(#unreleased-rule-lit)'
    }), groundAnchor());
  }

  // Border: one ring per colour, or one outline; filled and merged entries draw
  // one outline whatever the shape.
  /* Hubs and local multiverses take one border colour. */
  /* A merge takes one ring of ports whatever its colours. */
  /* Paint is every colour the entry carries; ports are the rings a connector
     can leave from, one for hubs, stacks and merges. */
  /* A merge takes its colours from its lineages and offers no colour field. */
  /* A callout without a colour takes its connector's. */
  const paintColors = isAmalgam ? amalgamInheritedColors(n)
    : (n.colors && n.colors.length) ? n.colors
    : (isCallout ? [calloutInheritedColor(n) || n.color] : [n.color]);
  /* What the entry is filled with, as opposed to outlined in. Fill is a colour,
     not an archetype. */
  const bgPaint = (n.bg && n.bg.length)
    ? (n.bg.length > 1 ? makeGradient(n.bg, false, nodeDefs) : n.bg[0])
    : null;
  /* An array has no ground: the paper shows through. Its colour is its frame's
     and hatching's. */
  /* A split's dot: its arriving colour, rim included; the leaving ones are
     laid on once the lines are drawn (paintSplitDots). */
  const bgFillStyle = isArray ? 'fill:none;' : isSplit ? (paint=> `fill:${paint};stroke:${paint};`)(splitInks(n)[0])
                    : bgPaint ? `fill:${bgPaint};` : '';
  /* One ring of the border in the entry's style. `make(inset)` gives the
     outline that far inside the ring's line; a double border is two rails
     either side (DOUBLE_BAND_W). */
  /* A border is solid: a colour with its own alpha is drawn as the shade it
     shows on paper (solidInk), so overlaps do not show darker patches. */
  const borderRing = (tag, make, colour, fillStyle)=>{
    if(!isArray) colour = solidInk(colour);
    const split = borderKey === 'double';
    const a = Object.assign({}, make(split ? -dblOffOf(n) : 0), {stroke: colour});
    const weight = split ? `stroke-width:${dblLineOf(n).toFixed(3)};`
                 : borderWOf(n) !== NODE_BORDER_W ? `stroke-width:${borderWOf(n)};` : '';
    if(fillStyle || weight) a.style = (fillStyle || '') + weight;
    if(borderDash) a['stroke-dasharray'] = borderDash;
    const first = el(tag, a, g);
    if(split){
      const b = Object.assign({}, make(dblOffOf(n)),
                              {stroke: colour, class: 'border-inner'});
      b.style = 'fill:none;' + weight;
      el(tag, b, g);
    }
    return first;
  };
  const ringColors = isAmalgam ? [paintColors[0]] : paintColors;
  /* Scenery (a hub's echo, a local multiverse's stack) belongs to the entry, so
     it is drawn before the box and survives card layout; card layout replaces
     only the outline. */
  if(isHub || isLocal){
    /* The scenery wears the outermost ring's colour; an amalgam's, its
       gradient. */
    const c = (isAmalgam && paintColors.length > 1)
      ? makeGradient(paintColors, false, nodeDefs)
      : tabInkOf(ringColors);
    const aura = el('g', {class:'node-aura', 'data-id':n.id}, auraLayer);
    /* An invisible hollow band per kind of scenery, so it can be pointed at and
       picked while the entry keeps its own clicks. */
    const hitBand = (x, y, w2, h2, r, width)=>
      el('rect', {class:'node-aura-hit', 'data-id':n.id, x, y, width:w2, height:h2,
                  rx: rad(r), 'stroke-width': width}, aura);
    /* The scenery starts outside everything the entry itself is drawn with (its
       rings and ripple). */
    const own = (ringCountOf(n) - 1) * ringStepFor(n)
              + (isWavy ? POCKET_LIFT : 0);
    if(isHub){
      /* Every echo starts and ends at the same two places, so the motion is one
         wave repeated. Each ring is scaled per axis to cover that span. */
      const outer = own + HUB_ECHOES * HUB_ECHO_STEP;
      // The echo is drawn in the scenery's own pattern, as the stack is.
      const echoStyle = decorStyleOf(n);
      const echoDash = (BORDER_STYLES[echoStyle] || BORDER_STYLES.solid).dash;
      // The rails of a double echo, as far apart as a double sheet's.
      const HUB_ECHO_GAP = 2.4;
      {
        const band = HUB_ECHOES * HUB_ECHO_STEP;
        const mid = own + band / 2;
        hitBand(n.x - mid, n.y - mid, n.w + mid*2, h + mid*2, cornerR + mid, band);
      }
      /* Moving, the echo is a stream of rings at one speed, one more than at
         rest, passing through the still rings' places and strengths; each
         quarter turn matches the still picture. */
      const travel = outer + HUB_ECHO_STEP;
      for(let i = HUB_ECHOES + 1; i >= 1; i--){
        const grow = own + i * HUB_ECHO_STEP;
        const rw = n.w + grow*2, rh = h + grow*2;
        const sx0 = rw > 0 ? (n.w + own*2) / rw : 1;
        const sy0 = rh > 0 ? (h + own*2) / rh : 1;
        const sx1 = rw > 0 ? (n.w + travel*2) / rw : 1;
        const sy1 = rh > 0 ? (h + travel*2) / rh : 1;
        /* The ring's weight at each step out, divided by how much this
           ring is scaled there, so the stroke drawn is the still ring's. */
        const weights = [0, 1, 2, 3, 4].map(k=>{
          const at = own + k * HUB_ECHO_STEP;
          const sc = ((n.w + at*2) / (rw || 1) + (h + at*2) / (rh || 1)) / 2;
          return (echoWeight(k) / (sc || 1)).toFixed(3);
        });
        /* Double and rippled echoes are one path, so both rails move under one
           animation. Plain and dashed stay rectangles. */
        const x0 = n.x - grow, y0 = n.y - grow, r0 = cornerR + grow;
        const shape = echoStyle === 'wavy'
          ? {tag:'path', a:{d: wavyRectPath(x0, y0, rw, rh, 0)}}
          : echoStyle === 'double'
          ? {tag:'path', a:{d: roundedRectPath(x0, y0, rw, rh, r0) + ' ' +
                              roundedRectPath(x0 + HUB_ECHO_GAP, y0 + HUB_ECHO_GAP,
                                              Math.max(0, rw - HUB_ECHO_GAP*2),
                                              Math.max(0, rh - HUB_ECHO_GAP*2),
                                              Math.max(0, r0 - HUB_ECHO_GAP))}}
          : {tag:'rect', a:{x: x0, y: y0, width: rw, height: rh, rx: rad(r0)}};
        el(shape.tag, {
          ...shape.a, stroke: c, class: i > HUB_ECHOES ? 'hub-echo-more scenery-moving' : 'hub-echo',
          ...(echoDash ? {'stroke-dasharray': echoDash} : {}),
          style: `fill:none;opacity:${echoStrength(i)};` +
                 `stroke-width:${echoWeight(i).toFixed(2)};` +
                 `--echo-sx0:${sx0.toFixed(4)};--echo-sy0:${sy0.toFixed(4)};` +
                 `--echo-sx1:${sx1.toFixed(4)};--echo-sy1:${sy1.toFixed(4)};` +
                 weights.map((wv, k)=> `--echo-w${k}:${wv};`).join('') +
                 `--echo-phase:${((i % (HUB_ECHOES + 1)) / (HUB_ECHOES + 1)).toFixed(4)};`
        }, aura);
      }
    }
    if(isLocal){
      /* A sheet copies the entry's outline, so on a rippled entry it is rippled
         too. */
      /* Card layout replaces the outline with a card, rippled archetype or
         not, so the sheets go back to plain rectangles with it. */
      /* The sheets were drawn a little less round than the box, and are
         never rounder than it. */
      const sheetR = Math.min(3, cornerR);
      {
        const far = LOCAL_SHEETS * LOCAL_SHEET_STEP;
        const mid = own + far / 2;
        hitBand(n.x + mid, n.y - mid, n.w, h, sheetR, far);
      }
      /* …the ripple with the rest of it: the stack waves when the stack
         is set to wave, not when the box in front of it does. */
      const sheetWavy = decorStyleOf(n) === 'wavy';
      const sheetShape = (x, y)=> sheetWavy
        ? {tag:'path', attrs:{d: wavyRectPath(x, y, n.w, h, 0)}}
        : {tag:'rect', attrs:{x, y, width:n.w, height:h, rx:rad(sheetR)}};
      /* A sheet has a look of its own, solid unless chosen otherwise, so the
         stack's look is independent of the entry's. */
      const sheetStyle = decorStyleOf(n);
      const sheetDash = (BORDER_STYLES[sheetStyle] || BORDER_STYLES.solid).dash;
      const sheetDouble = sheetStyle === 'double';
      /* Moving, the sheets stream out like the echo's rings, one more than at
         rest, matching the still picture every third of a turn. */
      for(let i = LOCAL_SHEETS + 1; i >= 1; i--){
        const off = i * LOCAL_SHEET_STEP;
        const sheetClass = i > LOCAL_SHEETS ? 'local-sheet-more scenery-moving' : 'local-sheet';
        const phase = ((i % (LOCAL_SHEETS + 1)) / (LOCAL_SHEETS + 1)).toFixed(4);
        const shp = sheetShape(n.x + own + off, n.y - own - off);
        if(sheetDouble){
          /* A sheet's stroke is thicker than the entry's, so its second
             line stands a sheet's own stroke in from the first rather than
             within the entry's band. */
          const gap = 2.4;
          const inner = sheetWavy
            ? {tag:'path', attrs:{d: wavyRectPath(n.x + own + off + gap,
                                                  n.y - own - off + gap,
                                                  n.w - gap*2, h - gap*2, -gap)}}
            : {tag:'rect', attrs:{x: n.x + own + off + gap,
                                  y: n.y - own - off + gap,
                                  width: Math.max(0, n.w - gap*2),
                                  height: Math.max(0, h - gap*2),
                                  rx: rad(sheetR - gap)}};
          el(inner.tag, {
            ...inner.attrs,
            stroke: c, class: sheetClass, 'data-sheet': LOCAL_SHEETS - i,
            style: `fill:none;opacity:${echoStrength(i)};` +
                   `stroke-width:${echoWeight(i).toFixed(2)};` +
                   `--sheet-off:${off.toFixed(2)}px;--sheet-step:${LOCAL_SHEET_STEP}px;` +
                   `--sheet-phase:${phase};`
          }, aura);
        }
        el(shp.tag, {
          ...shp.attrs,
          stroke: c, class: sheetClass, 'data-sheet': LOCAL_SHEETS - i,
          ...(sheetDash ? {'stroke-dasharray': sheetDash} : {}),
          /* Where each sheet starts (its own distance) and where all of them
             travel to (the outermost sheet), so they move at one speed. */
          /* It travels from behind the outline to one step past the far sheet. */
          style: `fill:none;opacity:${echoStrength(i)};` +
                 `stroke-width:${echoWeight(i).toFixed(2)};` +
                 `--sheet-off:${off.toFixed(2)}px;--sheet-step:${LOCAL_SHEET_STEP}px;` +
                 `--sheet-phase:${phase};`
        }, aura);
      }
    }
  }

  /* An entry's text is in its first border colour, so a label says which line
     it belongs to; a plain entry resolves to the default ink. */
  let textFill = paintColors[0] || 'var(--ink)';

  /* An invisible frame around the borders, so hovering just outside the box
     already wakes the edge handles. */
  if(!isFree){
    const rings = Math.max(0, ringColors.length - 1) * ringStepFor(n);
    const outer = rings + BAND_HIT_DEFAULT/2
                + (isWavy ? POCKET_LIFT + 1 : 0);
    const inner = BAND_HIT_DEFAULT/2;
    const T = outer + inner, c = (outer - inner)/2;
    if(isRound){
      /* A portrait's pad is the whole square, filled, so the pointer stays on
         the entry while reaching for its corner grips and side ports. */
      el('rect', {x:n.x - c, y:n.y - c, width:n.w + c*2, height:h + c*2, rx:5,
                  class:'node-hover-pad node-hover-solid'}, g);
    } else {
      el('rect', {x:n.x - c, y:n.y - c, width:n.w + c*2, height:h + c*2, rx:5,
                  class:'node-hover-pad', style:`stroke-width:${T.toFixed(2)};`}, g);
    }
  }

  if(isCard){
    /* Three bands inside one border. The picture is clipped to the card's
       outline; two hairlines rule off the heading and the body. */
    const c = ringColors[0];
    /* The picture is clipped to whatever outline the border style draws
       (cardShape), so a rippled card's picture stops at the ripple. */
    /* A picture pulled in from the sides stands in the middle of its band; at
       full width it reaches the border. */
    /* On a figure card the picture stands whole in the room the figure
       holds words in, so it scales with the figure and no corner of the
       outline eats it; the band above the rule is filled behind it. */
    const bandW = cardFig ? cW : w;
    const imgW = Math.max(0, Math.min(bandW, n.cardImgW == null ? bandW : n.cardImgW));
    const imgX = (cardFig ? cX : n.x) + (bandW - imgW)/2;
    /* Down to the rule, not across it: the rule is see-through. */
    const ruleCut = cardImgB < n.y + h - 0.5 ? ruleW / 2 : 0;
    const bandY = n.y, bandH = Math.max(0, cardImgB - bandY - ruleCut);
    const roomY = cardFig ? Math.min(cY, cardImgB) : bandY;
    const roomH = Math.max(0, cardImgB - roomY - ruleCut);
    /* As deep as it was made, in the middle of its band — which is the
       whole band unless the card was sized by hand round it. */
    const imgH = Math.min(roomH, n.cardImgH == null ? roomH : n.cardImgH);
    const imgY = roomY + (roomH - imgH) / 2;
    /* Cut to the picture: the frame goes round a picture smaller than its band
       and steps out to the bands under it. Ground, clip, border and ports all
       take this one outline (n.cardCutRun, borderProfileOf). */
    /* Cut to the picture's own box, worked out from its proportions, not to its
       slot, so no empty margin stays inside the frame. */
    /* Not on a figure card: the figure is its outline already. */
    const cutting = !!(n.cardCut && !n.cardCrop && n.image && cardImgB > n.y + 0.5 && !cardFig);
    /* A figure is its own outline, so cutting there leaves the picture at
       its own proportions with nothing filled round it. */
    const figCut = !!(cardFig && n.cardCut && !n.cardCrop && n.image);
    let picX = imgX, picY = imgY, picW = imgW, picH = imgH;
    if(cutting){
      const r = imageAspect(n.image);
      if(r > 0 && imgW > 0 && imgH > 0){
        if(imgW * r <= imgH){ picH = imgW * r; } else { picW = imgH / r; }
        picX = imgX + (imgW - picW) / 2;
      }
      picY = bandY + bandH - picH;
    }
    /* …and a figure is cut off at the rule, the picture growing out of the
       cut at its own proportions, as wide as the cut lets it be. */
    let figCutPts = null, figBody = null;
    if(figCut && cardImgB > n.y + 0.5){
      const r = imageAspect(n.image) || 0;
      const below = clipRunBelow(figureLayout(cardFig, w, h).outline.map(p=> ({x: n.x + p.x, y: n.y + p.y})), cardImgB);
      const on = q=> Math.abs(q.y - cardImgB) < 1e-6;
      const mid = n.x + w / 2;
      let at = -1, best = -1;
      below.forEach((a, i)=>{
        const b = below[(i + 1) % below.length];
        if(!on(a) || !on(b)) return;
        const span = Math.abs(b.x - a.x), lo = Math.min(a.x, b.x), hi = Math.max(a.x, b.x);
        const score = (mid >= lo && mid <= hi ? 1e6 : 0) + span;
        if(score > best){ best = score; at = i; }
      });
      if(at >= 0 && r > 0){
        const a = below[at], b = below[(at + 1) % below.length];
        const lo = Math.min(a.x, b.x), hi = Math.max(a.x, b.x);
        const depth = cardImgB - ruleCut - n.y;
        picW = Math.max(0, Math.min(hi - lo, depth / r)); picH = picW * r;
        picX = Math.min(Math.max(mid - picW / 2, lo), hi - picW);
        picY = cardImgB - ruleCut - picH;
        const L = {x: picX, y: cardImgB}, R = {x: picX + picW, y: cardImgB};
        const up = q=> ({x: q.x, y: picY});
        const add = a.x < b.x ? [L, up(L), up(R), R] : [R, up(R), up(L), L];
        figCutPts = below.slice(0, at + 1).concat(add, below.slice(at + 1));
        figBody = below;
      }
    }
    const cutPts = figCutPts || ((cutting && (picW < w - 0.5 || picY > n.y + 0.5))
      ? (picW < w - 0.5
          ? [{x:picX, y:picY}, {x:picX + picW, y:picY}, {x:picX + picW, y:cardImgB}, {x:n.x + w, y:cardImgB},
             {x:n.x + w, y:n.y + h}, {x:n.x, y:n.y + h}, {x:n.x, y:cardImgB}, {x:picX, y:cardImgB}]
          : [{x:n.x, y:picY}, {x:n.x + w, y:picY}, {x:n.x + w, y:n.y + h}, {x:n.x, y:n.y + h}])
      : null);
    n.cardCutRun = cutPts ? cutPts.map(p=> ({x: (p.x - n.x) / w, y: (p.y - n.y) / h})) : null;
    /* A connector goes to the card's words, met where the bands under the
       picture begin. */
    const bodyRun = figBody ? figBody.map(p=> ({x: (p.x - n.x) / w, y: (p.y - n.y) / h}))
                  : cutPts ? [{x: 0, y: (cardImgB - n.y) / h}, {x: 1, y: (cardImgB - n.y) / h}, {x: 1, y: 1}, {x: 0, y: 1}] : null;
    /* A turned card is met at its outline, picture and words alike: the run is
       turned into the box the chart reasons with. */
    const turnRun = {90: q=> ({x: 1 - q.y, y: q.x}), 180: q=> ({x: 1 - q.x, y: 1 - q.y}), 270: q=> ({x: q.y, y: 1 - q.x})}[turn];
    n.cardBodyRun = bodyRun && turnRun ? n.cardCutRun.map(turnRun) : bodyRun;
    const cutD = (i, r)=>{
      const run = i ? offsetRun(cutPts, i) : cutPts;
      if(isWavy){ const wv = waveRun(run); if(wv) return smoothPath(wv, true); }
      return roundedRunD(run, Math.max(0, r));
    };
    const cfR = Math.max(cornerR, 4.5);
    const cfRad = cardFig === 'storedData' ? ()=> 0 : rad;
    const figD = (i, grow)=> figureOutlineD(cardFig, n.x, n.y, Math.max(1, w), Math.max(1, h),
                                            {off: i - grow, r: cfRad(cfR + grow - i), wavy: isWavyFigure(n)});
    const cardShape = (i)=> cardFig && !figCutPts
      ? {tag:'path', attrs:{d: figD(i, 0)}}
      : cutPts
      ? {tag:'path', attrs:{d: cutD(i, rad(5 - i))}}
      : isWavy
      ? {tag:'path', attrs:{d: wavyRectPath(n.x+i, n.y+i, w-i*2, h-i*2, -i)}}
      : {tag:'rect', attrs:{x:n.x+i, y:n.y+i, width:w-i*2, height:h-i*2, rx:rad(5-i)}};
    const clipId = defId('cardclip-', n.id);
    const clip = el('clipPath', {id:clipId}, nodeDefs);
    { const sh = cardShape(0); el(sh.tag, sh.attrs, clip); }
    // The card's own ground, under its bands.
    { const sh = cardShape(0);
      el(sh.tag, Object.assign({}, sh.attrs,
        {style:(bgFillStyle || 'fill:var(--panel);') + 'stroke:none;'}), g); }

    /* The picture, if any. A card without one has no picture band. */
    /* A rippled border swings a wave's depth either side of the box, so picture
       and rules reach out to it and no background shows between them and the
       border. */
    const bleed = isWavy ? POCKET_AMP + 1 : 0;
    /* A picture pulled in from the sides stands in the middle of its band; at
       full width it reaches the border. */
    n.cardImgBand = {top: bandY - n.y, h: bandH};
    if(n.image){
      /* Whatever of the band the picture leaves empty is filled with the same
         picture, enlarged and blurred, inside a viewport of the band so the
         blur stops at the rule. */
      const r = imageAspect(n.image);
      const fills = !!cutPts || figCut || (bleed === 0 && imgW >= bandW - 0.5 && imgH >= bandH - 0.5
                  && (n.cardCrop || (r && Math.abs(imgW * r - imgH) < 1)));
      if(!fills && imgH > 0.5){
        const blurId = defId('cardblur-', n.id);
        const f = el('filter', {id: blurId, x:'-10%', y:'-10%', width:'120%', height:'120%'}, nodeDefs);
        el('feGaussianBlur', {stdDeviation: CARD_BACKDROP_BLUR}, f);
        const bx = n.x - bleed, by = n.y - bleed, bw = w + bleed*2, bh = cardImgB - by - ruleCut;
        const port = el('svg', {x: bx.toFixed(2), y: by.toFixed(2), width: bw.toFixed(2), height: Math.max(0, bh).toFixed(2),
                                class: 'card-img-backdrop', overflow: 'hidden'},
                        el('g', {'clip-path': `url(#${clipId})`}, g));
        const pad = CARD_BACKDROP_BLUR * 3;
        const back = el('image', {x: -pad, y: -pad, width: (bw + pad*2).toFixed(2), height: (Math.max(0, bh) + pad*2).toFixed(2),
                                  preserveAspectRatio: 'xMidYMid slice', filter: `url(#${blurId})`,
                                  /* …and again as a variable, so the
                                     stylesheet's own filters (night theme,
                                     moving view) add to the blur instead of
                                     replacing it. */
                                  style: `--card-blur:url(#${blurId})`}, port);
        wearPicture(back, n.image, n.anim);
      }
      const img = el('image', {
        x:picX, y:picY, width:picW, height:picH,
        'clip-path': `url(#${clipId})`,
        /* Fit the whole picture unless the card asks to crop: `meet` keeps it
           entire, `slice` fills the band. */
        preserveAspectRatio: n.cardCrop ? 'xMidYMid slice' : 'xMidYMid meet'
      }, g);
      wearPicture(img, n.image, n.anim);
    }

    /* The outline again over the bands, unfilled, so it stands above the
       picture. The filled ground under it carries the selection glow, outward
       only. */
    {
      const top = borderRing(cardFig || cutPts || isWavy ? 'path' : 'rect', (i)=> cardShape(i).attrs, c, 'fill:none;');
      top.classList.add('card-outline');
      if(top.nextSibling && top.nextSibling.classList && top.nextSibling.classList.contains('border-inner'))
        top.nextSibling.classList.add('card-outline');
    }
    /* A ring per further colour, stepping outward as an entry's do. */
    ringColors.slice(1).forEach((rc, k)=>{
      const grow = (k + 1) * ringStepFor(n);
      borderRing(cardFig || cutPts || isWavy ? 'path' : 'rect', (ins)=> cardFig && !figCutPts
        ? {d: figD(ins, grow)}
        : cutPts
        ? {d: cutD(ins - grow, rad(5 + grow - ins))}
        : isWavy
        ? {d: wavyRectPath(n.x-grow+ins, n.y-grow+ins, w+grow*2-ins*2, h+grow*2-ins*2, grow - ins)}
        : {x:n.x-grow+ins, y:n.y-grow+ins, width:w+grow*2-ins*2, height:h+grow*2-ins*2,
           rx:rad(5+grow-ins)}, rc, 'fill:none;');
    });
    const rule = (yy)=>{
      const line = (y, cls, width)=>{
        const a = {x1:n.x - bleed, y1:y, x2:n.x + w + bleed, y2:y, stroke:c, class:cls,
                   style:`stroke-width:${width.toFixed(3)};`, 'clip-path': `url(#${clipId})`};
        if(borderDash && !isWavy) a['stroke-dasharray'] = borderDash;
        return el('line', a, g);
      };
      if(borderKey === 'double'){
        line(yy - dblOffOf(n), 'card-rule', dblLineOf(n));
        return line(yy + dblOffOf(n), 'card-rule border-inner', dblLineOf(n));
      }
      return line(yy, 'card-rule', borderWOf(n));
    };
    if(cardImgB > n.y + 0.5 && n.image) rule(cardImgB);
    if(cardMedium || cardBody) rule(cardHeadB);
    /* A figure's own lines (a subroutine's bars, a cylinder's lip), only
       below the cut when it is cut. */
    let partsIn = g;
    if(figCutPts){
      const below = el('clipPath', {id: defId('cardbelow-', n.id)}, nodeDefs);
      el('path', {d: figurePolyD(figBody, 0, 0, true)}, below);
      partsIn = el('g', {'clip-path': `url(#${below.id})`}, g);
    }
    const partsFrom = g.lastChild;
    if(cardFig) figureLayout(cardFig, w, h).parts.forEach(m=>
      borderRing('path', ()=>({d: figurePolyD(m, n.x, n.y, true)}), c,
                 bgFillStyle || 'fill:var(--panel);').classList.add('figure-part'));
    if(partsIn !== g) while(partsFrom.nextSibling) partsIn.appendChild(partsFrom.nextSibling);
    if(cardFig) figureLayout(cardFig, w, h).marks.forEach(m=>
      el('path', {d: figurePolyD(m, n.x, n.y, false), stroke: c, class:'figure-mark',
                  ...(borderDash ? {'stroke-dasharray': borderDash} : {})}, partsIn));
    // …and a rule between the middle band and the note only when there
    // are two bands down there to divide.
    if(cardMedium && cardBody) rule(cardMedB);
  } else if(isImage){
    /* A picture with nothing around it: no box, no border, no words. It is
       a thing you place on the chart, not an entry in the continuity. */
    if(n.image){
      const img = el('image', {
        x:n.x, y:n.y, width:n.w, height:h,
        preserveAspectRatio: 'xMidYMid meet'
      }, g);
      wearPicture(img, n.image, n.anim);
    } else {
      // An empty frame, so a picture you haven't chosen yet is still
      // something you can find, move and click.
      el('rect', {x:n.x, y:n.y, width:n.w, height:h, rx:4, class:'image-empty'}, g);
      el('path', {d:`M${n.x+n.w*0.2},${n.y+h*0.72} L${n.x+n.w*0.42},${n.y+h*0.44} `+
                     `L${n.x+n.w*0.58},${n.y+h*0.62} L${n.x+n.w*0.72},${n.y+h*0.48} `+
                     `L${n.x+n.w*0.86},${n.y+h*0.72} z`, class:'image-empty-mark'}, g);
      el('circle', {cx:n.x+n.w*0.3, cy:n.y+h*0.32, r:h*0.07, class:'image-empty-mark'}, g);
    }
  } else if(isTextbox){
    /* Words with no box: a caption, a heading, a margin note. The faint outline
       shows only on hover. */
    el('rect', {x:n.x, y:n.y, width:n.w, height:h, rx:cornerR, class:'textbox-frame'}, g);
    if(n.colors && n.colors.length) textFill = n.colors[0];
  } else if(isAmalgam){
    const paint = paintColors.length>1 ? makeGradient(paintColors, false, nodeDefs) : paintColors[0];
    // fill is set via inline style, not the plain attribute, because the
    // .node rect{fill:var(--panel)} stylesheet rule otherwise wins over it
    if(isWavy) borderRing('path',
      (i)=>({d: wavyRectPath(n.x+i, n.y+i, n.w-i*2, h-i*2, -i)}),
      paint, bgFillStyle || 'fill:var(--panel);');
    else borderRing('rect', (i)=>({x:n.x+i, y:n.y+i, width:n.w-i*2, height:h-i*2, rx:rad(cornerR-i)}),
               paint, bgFillStyle);
    textFill = paint;
  } else if(isRound){
    // A portrait clipped to the circle, the ring drawn over its edge. Without
    // an image the circle is empty.
    const cx = n.x+n.w/2, cy = n.y+h/2, r = n.w/2;
    const dbl = borderKey === 'double' && !isWavyPortrait(n);
    if(n.image && isBio){
      const clipId = defId('bioclip-', n.id);
      const clip = el('clipPath', {id:clipId}, nodeDefs);
      // A rippled rim clips to its own ripple; the ring is drawn over the cut.
      if(isWavyPortrait(n)) el('path', {d: rippledCirclePath(cx, cy, r, rippleCount(r))}, clip);
      /* Cut a quarter of the ring's width inside its middle, so the picture
         always runs under the ring (see also CROP_BLEED). */
      else el('circle', {cx, cy, r: r - (dbl ? dblOffOf(n) + dblLineOf(n) / 4 : Math.min(1, borderWOf(n)/4))}, clip);
      const img = el('image', {
        x: cx-r, y: cy-r, width: r*2, height: r*2,
        'clip-path': `url(#${clipId})`,
        preserveAspectRatio: 'xMidYMid slice'
      }, g);
      wearPicture(img, n.image, n.anim);
      /* A double rim's gutter is paper, as a box's is, so a line meeting
         the outer rail never shows inside it. */
      if(dbl) el('circle', {cx, cy, r, class: 'bio-gutter',
                            style: `fill:none;stroke:var(--panel);stroke-width:${(2 * dblOffOf(n)).toFixed(3)};`}, g);
    }
    /* Named, so the stylesheet tells the pad from the border by class, not by
       order. */
    const rippled = isWavyPortrait(n);
    ringColors.forEach((c,i)=>{
      const grow = i*RING_STEP;
      if(rippled) borderRing('path',
        (ins)=>({d: rippledCirclePath(cx, cy, Math.max(0.5, r + grow - ins), rippleCount(r)), class:'bio-ring'}),
        c, (i>0 || (n.image && isBio)) ? 'fill:none;' : bgFillStyle);
      else borderRing('circle',
        (ins)=>({cx, cy, r: Math.max(0.5, r + grow - ins), class:'bio-ring'}),
        c, (i>0 || (n.image && isBio)) ? 'fill:none;' : bgFillStyle);
    });
    if(isLinkNode){
      /* Darkened under the pointer as a link's tab is, in its own ink: both are the same "go there". */
      g.style.setProperty('--link-ink', ringColors[0]);
      /* The arrow of a link's tab, drawn to the circle: the mark that
         already means "go there" on every entry carrying a link. Greyed
         while it goes nowhere. */
      const u = r / 9;
      const to = linkNodeTarget(n);
      const goes = !!to;
      /* …turned to face the entry it goes to. Drawn pointing up and right; one
         going nowhere stays so. */
      const there = to && nodes.get(to.id);
      const turn = there
        ? Math.atan2(there.y + there.h/2 - cy, there.x + there.w/2 - cx) * 180 / Math.PI + 45 : 0;
      /* The author's mark in place of the arrow (a letter, a number), kept
         upright. */
      const mark = n.linkMark;
      if(mark){
        const fs = r * (Array.from(mark).length > 1 ? 0.95 : 1.25);
        const t = el('text', {x: cx.toFixed(2), y: cy.toFixed(2), 'text-anchor': 'middle', 'dominant-baseline': 'central',
                              'font-size': fs.toFixed(2), class: 'link-node-arrow link-node-mark' + (goes ? '' : ' nowhere'),
                              style: `fill:${textFill};`}, g);
        t.textContent = mark;
        t.setAttribute('translate', 'no');
      }
      const arrow = mark ? null : el('path', {d:`M${(cx-3.6*u).toFixed(2)},${(cy+3.6*u).toFixed(2)} L${(cx+3.2*u).toFixed(2)},${(cy-3.2*u).toFixed(2)} ` +
                    `M${(cx-1.2*u).toFixed(2)},${(cy-3.2*u).toFixed(2)} L${(cx+3.2*u).toFixed(2)},${(cy-3.2*u).toFixed(2)} ` +
                    `L${(cx+3.2*u).toFixed(2)},${(cy+1.2*u).toFixed(2)}`,
                  class: 'link-node-arrow' + (goes ? '' : ' nowhere'),
                  style:`stroke:${textFill};stroke-width:${(1.6*u).toFixed(2)};`}, g);
      if(turn && arrow) arrow.setAttribute('transform', `rotate(${turn.toFixed(1)} ${cx.toFixed(2)} ${cy.toFixed(2)})`);
      el('title', {}, g).textContent = to
        ? 'Go to ' + (stripMarkup((nodes.get(to.id) || {}).label || '') || to.id)
        : 'Goes nowhere yet — double-click to say where';
    } else if(isSplit){
      el('title', {}, g).textContent = 'A split: connectors go on from here — draw one more from a port beside it';
      /* The dot is the size of a callout's point, too small to take hold
         of by itself; the hand gets the same pad the point has. */
      el('circle', {cx, cy, r: 8, class:'split-hit'}, g);
    } else if(!n.image){
      /* A neutral silhouette drawn to the circle's size, so it stays inside at
         every size. */
      const u = r / 25;                       // the size it was drawn for
      el('circle', {cx, cy: cy - 5.5*u, r: 7.6*u, class:'bio-placeholder',
                    style:`stroke-width:${(1.6*u).toFixed(2)};`}, g);
      el('path', {d:`M${(cx-13.2*u).toFixed(2)},${(cy+17.5*u).toFixed(2)} ` +
                    `a${(13.2*u).toFixed(2)},${(11.6*u).toFixed(2)} 0 0 1 ${(26.4*u).toFixed(2)},0`,
                  class:'bio-placeholder',
                  style:`stroke-width:${(1.6*u).toFixed(2)};`}, g);
    }
  } else if(fig){
    /* A flowchart figure: its outline where the box would be, rings further
       out, and inner lines (a subroutine's bars, a cylinder's lip) in the first
       ring's ink. */
    /* Each ring and each line of a double border is the outline moved along its
       normals (figureOutlineD). */
    /* Rounder than a box's corner: at a box's radius a figure's blunt corners
       looked square. */
    const figR = Math.max(cornerR, 4.5);
    /* Stored data keeps its corners sharp, or its hooks blunt. */
    const figRad = fig === 'storedData' ? ()=> 0 : rad;
    ringColors.forEach((c,i)=>{
      const grow = i*RING_STEP;
      borderRing('path',
        (ins)=>({d: figureOutlineD(fig, n.x, n.y, Math.max(1, n.w), Math.max(1, h),
                                   {off: ins - grow, r: figRad(figR + grow - ins), wavy: isWavyFigure(n)})}),
        c, i>0 ? 'fill:none;' : (bgFillStyle || 'fill:var(--panel);'));
    });
    /* In a double border a straight inner line runs on through the gap to the
       outer line, carried along its own direction by the half-gap. */
    const reach = borderKey === 'double' ? dblOffOf(n) : 0;
    const carried = (m)=>{
      if(!reach || m.length !== 2) return m;
      const on = (p, q)=>{
        const l = Math.hypot(p.x - q.x, p.y - q.y) || 1;
        return {x: p.x + (p.x - q.x) / l * reach, y: p.y + (p.y - q.y) / l * reach};
      };
      return [on(m[0], m[1])].concat(m.slice(1, -1), [on(m[m.length - 1], m[m.length - 2])]);
    };
    /* The template's other closed shapes, filled and bordered as its
       outline is, in its first colour (see figureLayout). */
    figureLayout(fig, n.w, h).parts.forEach(m=>
      borderRing('path', ()=>({d: figurePolyD(m, n.x, n.y, true)}), ringColors[0],
                 bgFillStyle || 'fill:var(--panel);').classList.add('figure-part'));
    figureLayout(fig, n.w, h).marks.forEach(m=>
      el('path', {d: figurePolyD(carried(m), n.x, n.y, false), stroke: ringColors[0], class:'figure-mark',
                  ...(borderDash ? {'stroke-dasharray': borderDash} : {})}, g));
  } else if(isWavy){
    /* The rippled border: the plain box drawn with sine-wave sides. */
    ringColors.forEach((c,i)=>{
      const grow = i*POCKET_RING_STEP;
      borderRing('path',
        (ins)=>({d: wavyRectPath(n.x-grow+ins, n.y-grow+ins,
                                 n.w+grow*2-ins*2, h+grow*2-ins*2, grow - ins)}),
        c, i>0 ? 'fill:none;' : (bgFillStyle || 'fill:var(--panel);'));
    });
  } else {
    ringColors.forEach((c,i)=>{
      const grow = i*RING_STEP;
      borderRing('rect',
        (ins)=>({x:n.x-grow+ins, y:n.y-grow+ins,
                 width:n.w+grow*2-ins*2, height:h+grow*2-ins*2,
                 rx:rad(cornerR+grow-ins)}),
        c, i>0 ? 'fill:none;' : bgFillStyle);
    });
  }

  /* Words stay readable on the fill: where the label's colour is too close to
     the fill, it takes the contrasting ink. */
  if(!isFree) textFill = readableOn(textFill, (n.bg && n.bg.length) ? n.bg[0] : null);
  /* The words' ink, kept for the editor's field (syncNodeEditorLook). A
     gradient's first colour stands in. */
  n.labelInk = /^url\(/.test(textFill) ? (paintColors[0] || null) : textFill;

  /* An array is taken hold of anywhere inside and on a band along its frame.
     Its entries and connectors are drawn over it, so they answer first. */
  if(isArray){
    g.querySelectorAll(':scope > rect:not(.node-hover-pad), :scope > path')
      .forEach(e=> e.style.pointerEvents = 'none');
    const hatch = arrayHatchPaint(n, ringColors[0]);
    if(hatch){
      const ins = borderReachIn(n);
      // As a style: the stylesheet's ground for `.node > rect` outranks an attribute.
      const a = {class:'array-hatch', style:`fill:${hatch};stroke:none;pointer-events:none;`};
      const holes = arrayHatchHoles(n);
      if(holes) a.mask = holes;
      if(isWavy) a.d = wavyRectPath(n.x+ins, n.y+ins, n.w-ins*2, h-ins*2, -ins);
      else Object.assign(a, {x:n.x+ins, y:n.y+ins, width:n.w-ins*2, height:h-ins*2, rx:rad(cornerR-ins)});
      el(isWavy ? 'path' : 'rect', a, g);
    }
    /* The band is wider than the ports along its middle: a press on the line
       starts a connector, as on an entry. */
    const out = (ringCountOf(n) - 1) * ringStepFor(n);
    el('rect', {class:'array-hit', x:n.x-out, y:n.y-out, width:n.w+out*2, height:h+out*2,
                rx: rad(cornerR+out)}, g);
  }

  /* A rotated caption or picture turns about its centre. Only the drawing
     turns; the box the chart reasons with stays upright. */
  if(isFree && n.rot){
    g.dataset.rotTransform = `rotate(${n.rot},${(n.x+n.w/2).toFixed(2)},${(n.y+h/2).toFixed(2)})`;
    g.setAttribute('transform', g.dataset.rotTransform);
  }

  /* A figure's words stand where its outline has room for them — under a
     document's wave, below a manual input's slope (figureLayout). */
  const figAt = fig ? figureLayout(fig, n.w, h) : null;
  const centerX = figAt ? n.x + figAt.cx : cardIn ? cX + cW/2 : n.x+n.w/2;
  // On a card the label is a heading in its own band, not a label centred
  // in the whole box.
  const textAreaCenterY = isCard ? (cardImgB + headIns.top + cardHeadB - headIns.bottom)/2
                        : figAt ? n.y + figAt.cy : n.y + h/2;
  // font-family inline: the stylesheet beats a presentation attribute but loses
  // to inline style.
  const txt = el('text',{class:'node-label-text', x:centerX, y:0, 'font-size':fontSize, fill:textFill,
    style:`font-family:${fontFamily};`}, g);
  /* A line too long for its box is clipped at the box less its padding; built
     only for entries that overflow (clipText). */
  if(clipText && !isRound && !isImage){
    const clipId = defId('textclip-', n.id);
    const clip = el('clipPath', {id: clipId}, nodeDefs);
    const reach = closesOnInk ? textReachIn(n) : NODE_PAD_X/2;
    el('rect', {x: n.x + reach, y: n.y,
                width: Math.max(1, n.w - reach*2), height: h}, clip);
    txt.setAttribute('clip-path', `url(#${clipId})`);
  }
  const fontOpts = {fontSize, family:fontFamily};
  /* Aligned to one side, words are set against the room they have (layoutLine);
     every band of a card goes the same way. */
  if(n.align && !isRound && !isImage){
    const inner = fig ? figureInnerOf(fig, w, h).w : cardIn ? cW : w;
    const alignW = Math.max(0, inner - inkPad*2);
    [fontOpts, cardMedOpts, cardBodyOpts].forEach(o=>{ o.align = n.align; o.alignW = alignW; });
  }
  // A bio circle shows a portrait, not words: its text belongs to the card
  // that opens beside it when clicked, so nothing is drawn inside.
  if(isRound || isImage){ txt.remove(); }
  else {
    /* Centred on its ink, not on its line grid, so the padding above and below
       is even. */
    const active = textForActive(n, activeLangTab.get(n.id));
    const mb = measureTextBlock(active, maxChars, lineH, fontScale, fontOpts, fit);
    renderNodeText(txt, active, textAreaCenterY - (mb.mid || 0),
                   centerX - (mb.midX || 0), maxChars, lineH, fontScale, fontOpts, fit);
  }

  // The card's middle band, between the heading and the note.
  if(isCard && cardMedium){
    const medEl = el('text', {x:centerX, y:0, 'font-size':cardMedFS,
      class:'card-medium', style:`font-family:${fontFamily};`}, g);
    renderNodeText(medEl, cardMedium, (cardHeadB + medIns.top + cardMedB - medIns.bottom)/2 - (cardMedInk.mid || 0),
                   centerX - (cardMedInk.midX || 0), cardMedChars, cardMedLineH, cardMedScale,
                   cardMedOpts, cardMedFit);
  }
  // The card's body: the note, set smaller and quieter than the heading.
  if(isCard && cardBody){
    const bodyEl = el('text', {x:centerX, y:0, 'font-size':cardBodyFS,
      class:'card-body', style:`font-family:${fontFamily};`}, g);
    renderNodeText(bodyEl, cardBody, (cardMedB + bodyIns.top + cY + cH - bodyIns.bottom)/2 - (cardBodyInk.mid || 0),
                   centerX - (cardBodyInk.midX || 0), cardBodyChars, cardBodyLineH, cardBodyScale,
                   cardBodyOpts, cardBodyFit);
  }

  if(turn){
    turnDrawing(n, g, turn, w, h);
    if(turned){
      ({x: n.x, y: n.y, w, h} = turnedBox);
      n.w = w; n.h = h;
    }
  }

  if(hasLangTabs && !isRound && !isFree){
    // Small chips in the top-left corner, one for the main text and one per
    // language tab. Clicking swaps the shown text live (activeLangTab) and
    // never touches the saved data.
    /* The active chip is larger, so which one shows reads from shape, not only
       colour. */
    // The same sizes langChipsSpan measures the row by.
    const base = tabBaseOf(n);
    const tabMask = tabMaskFor(n, h);
    chipGroup = drawLangChipRow(n, g, base, {mask: tabMask, ink: tabInkOf(ringColors), holes: true,
                                                 weight: tabWeightOf(n)});
    // How far the chips reach along the top edge, for the panel and tests; they
    // are drawn over the strip (sideBandRect).
    n.chipLeft = base.left + 2; n.chipRight = chipGroup.chipRight;
  }

  /* Corner grips set a size of the entry's own. A portrait has them too. The
     box resizes from the corner nearest the hand; the opposite corner stays
     still. */
  /* Grips, the turn handle and side strips are built the first time something
     can reach them, not with the entry (nodeControlsWanted). */
  const controls = el('g', {class:'node-controls'}, g);
  nodeControlsWanted.set(n.id, ()=>{
    const n = liveN();
    // The corner grips go over the tabs, which are raised above the edge strips.
    const grips = el('g', {class:'node-controls node-grips'}, g);
    /* An array is as big as what it holds, and a split is a point: neither has
       grips or strips. */
    if(!isArray && !isSplit){
      const CORNERS = [
        {key:'se', sx: 1, sy: 1, x: n.x + w, y: n.y + h},
        {key:'sw', sx:-1, sy: 1, x: n.x,     y: n.y + h},
        {key:'ne', sx: 1, sy:-1, x: n.x + w, y: n.y},
        {key:'nw', sx:-1, sy:-1, x: n.x,     y: n.y}
      ];
      /* A portrait's grips sit on the corners of its square, like every
         entry's; the filled square pad keeps the hover while reaching them. */
      CORNERS.forEach(c=>{
        const grip = el('g', {class:'node-resize node-resize-' + c.key,
          'data-corner': c.key,
          transform:`translate(${c.x},${c.y}) scale(${c.sx},${c.sy})`}, grips);
        /* A dot on the corner, half outside the box, so even the smallest entry
           keeps its middle for dragging. */
        el('circle', {cx:0, cy:0, r:RESIZE_DOT_HIT, class:'node-resize-hit'}, grip);
        el('circle', {cx:0, cy:0, r:RESIZE_DOT_R, class:'node-resize-mark'}, grip);
        el('title',{},grip).textContent = 'Drag to resize; double-click to fit the text again';
        grip.addEventListener('mousedown', ev=> beginNodeResize(ev, liveN(), g, c));
        grip.addEventListener('click', ev=> ev.stopPropagation());
        grip.addEventListener('dblclick', ev=>{
          ev.stopPropagation();
          if(readOnlyView) return;
          applyEdit(()=>{
            const found = workingEntry(n.id);
            if(!found) return;
            const opts = entryOpts(found.entry);
            delete opts.size;
            putEntry(found.index, found.entry, opts);
          });
        });
      });
      /* Loose furniture (a caption, a picture) also gets a turn handle, to any
         angle; everything else turns in quarters from its style bar so
         connectors meet straight sides. */
      /* As close in as it can stand without taking the corner grip's reach. */
      if(isFree){
        const rx = n.x - 1.5, ry = n.y - 1.5;
        const rot = el('g', {class:'node-rotate', transform:`translate(${rx},${ry})`}, controls);
        el('circle', {cx:-5, cy:-5, r:5.5, class:'node-rotate-hit'}, rot);
        /* An arc with a head at both ends: it turns either way. */
        /* …tipped an eighth of a turn across the corner, hollow towards the
           entry. */
        const mark = el('g', {class:'node-rotate-glyph', transform:'rotate(-45,-5,-5) translate(1,-3.25)'}, rot);
        el('path', {d:'M-10.9,-1.6 A5.6,5.6 0 0 1 -1.1,-1.6', class:'node-rotate-mark'}, mark);
        el('path', {d:'M-12.4,1.0 L-9.0,-0.5 L-12.8,-2.7 Z', class:'node-rotate-head'}, mark);
        el('path', {d:'M0.4,1.0 L-3.0,-0.5 L0.8,-2.7 Z', class:'node-rotate-head'}, mark);
        el('title',{},rot).textContent =
          'Drag to turn either way; hold Shift for eighths of a turn; double-click to put it back level';
        rot.addEventListener('mousedown', ev=> beginNodeRotate(ev, liveN(), g));
        rot.addEventListener('click', ev=> ev.stopPropagation());
        rot.addEventListener('dblclick', ev=>{
          ev.stopPropagation(); ev.preventDefault();
          if(readOnlyView) return;
          applyEdit(()=>{
            const found = workingEntry(n.id);
            if(!found) return;
            const opts = entryOpts(found.entry);
            delete opts.rot;
            putEntry(found.index, found.entry, opts);
          });
        });
      }
    }
    // Grab a side, not a point: the edge nearest the pointer lights up and
    // dragging from it draws a connector. With several border colours each ring
    // has its own band, and the connector takes its colour.
    const handles = (isFree || isSplit) ? null : el('g', {class:'node-handles'}, controls);
    /* A callout's leader side cannot take a connector; the other three sides
       behave as any entry's. */
    const takenSide = isCallout ? calloutLeaderSide(n) : null;
    /* The lit strip is the border again, so on a gradient border it is the same
       gradient, laid in chart units across the entry's width. */
    const bandPaint = (isAmalgam && paintColors.length > 1 && !oneColourOf(paintColors)) ? (()=>{
      const id = 'grad-' + (gradientSeq++);
      const gr = el('linearGradient', {id, gradientUnits:'userSpaceOnUse',
                                       x1:n.x, y1:0, x2:n.x + n.w, y2:0}, nodeDefs);
      paintColors.forEach((c, i)=> el('stop', {offset:`${i / (paintColors.length - 1) * 100}%`,
                                               'stop-color': c}, gr));
      return `url(#${id})`;
    })() : null;
    if(handles) SIDES.forEach(side=>{
      if(side === takenSide) return;
      // Innermost ring first, so where two hit strips still graze each other
      // the inner one is the one on top and stays reachable.
      ringColors.map((c,i)=>[c,i]).reverse().forEach(([ringColor, ring])=>{
        // Rings step outward, so ring 1 sits OUTSIDE the box — a negative
        // inset is what sideBandRect wants for that.
        const inset = -ring*ringStepFor(n);
        /* A rippled border's strip is a whole ripple deep, so it covers every
           crest. */
        const band = sideBandRect(n, h, side, inset,
                                  isWavy
                                    ? Math.max(BAND_HIT_DEFAULT, POCKET_LIFT*2 + 2)
                                    : BAND_HIT_DEFAULT);
        /* An entry with ports of its own is met only at them: a side
           with none is not lit or taken hold of. */
        const hg = el('g', {class:'node-handle' + (n.ports && !n.ports[side] ? ' no-port' : ''), 'data-side':side,
                            'data-ring':ring, 'data-id':n.id}, handles);
        // A wide invisible strip catches the pointer; the visible highlight
        // is the thinner one drawn on the border itself.
        el('rect', Object.assign({class:'node-handle-hit'}, band.hit), hg);
        if(isWavy && !n.lever){
          const grow = ring*POCKET_RING_STEP;
          el('path', {class:'node-handle-band wave',
                      d: wavySideOpenPath(n.x-grow, n.y-grow, n.w+grow*2, h+grow*2, side, grow),
                      style:`fill:none;stroke:${bandPaint || ringColor};stroke-width:${BAND_W};`}, hg);
        } else {
          el('rect', Object.assign({class:'node-handle-band', style:`fill:${bandPaint || ringColor};`}, band.show), hg);
        }
        el('title',{},hg).textContent = ringColors.length > 1
          ? `Drag from this ${side} edge (${ringColor}) to connect`
          : `Drag from the ${side} edge to connect`;
        hg.addEventListener('mousedown', ev=> beginConnectorDrag(ev, liveN(), side, ring, ringColor));
        hg.addEventListener('click', ev=> ev.stopPropagation());
        /* With ports of its own, only the port nearest the hand is lit. */
        if(n.ports){
          hg.addEventListener('mousemove', ev=> litPortNear(g, side, ev, ring));
          hg.addEventListener('mouseleave', ()=> litPortNear(g, null));
        }
      });
    });
    /* Each own port has a round catch on every border, doing what the
       side's strip does. */
    if(handles && n.ports && !isFree && !isLinkNode && !isSplit){
      const catches = el('g', {class:'port-catches'}, handles);
      ringColors.forEach((ringColor, ring)=> PORT_SIDES.forEach(side=>{
        if(side === takenSide) return;
        for(let i = 0; i < (n.ports[side] || 0); i++){
          const p = portOnSide(n, side, i, n.ports[side], ring);
          const hg = el('g', {class:'node-handle port-catch', 'data-side': side, 'data-ring': ring, 'data-id': n.id,
                              'data-port': side + '-' + i}, catches);
          el('circle', {class:'node-handle-hit', cx: (+p.x).toFixed(2), cy: (+p.y).toFixed(2), r: PORT_CATCH_R}, hg);
          el('title', {}, hg).textContent = `Drag from this port to connect`;
          hg.addEventListener('mousedown', ev=> beginConnectorDrag(ev, liveN(), side, ring, ringColor, i));
          hg.addEventListener('click', ev=> ev.stopPropagation());
          hg.addEventListener('mousemove', ev=> litPortNear(g, side, ev, ring));
          hg.addEventListener('mouseleave', ()=> litPortNear(g, null));
        }
      }));
    }
    /* A link to the entry, copied from beside it, so even a link node's address
       can be had. Just past the right edge near the top, shown with the grips. */
    /* A split's ports are a portrait's: strips on the sides of the square its
       dot is drawn in, caught along the whole side — outside the dot, which
       carries the split along its line. */
    if(isSplit){
      const ports = el('g', {class:'node-handles split-ports'}, controls);
      const colour = portRingColor(n, 0) || (n.colors && n.colors[0]) || 'var(--ink)';
      /* Thin strips a gap off the dot, as a portrait's stand off its ring. */
      const dot = g.querySelector(':scope > circle.bio-ring');
      const side0 = Math.max(n.w, n.h, dot ? 2 * +dot.getAttribute('r') : 0) + 2 * (SPLIT_PORT_GAP + SPLIT_PORT_W / 2);
      const box = {x: n.x + n.w/2 - side0/2, y: n.y + n.h/2 - side0/2, w: side0};
      PORT_SIDES.forEach(side=>{
        const band = splitBand(sideBandRect(box, side0, side, 0, BAND_HIT_DEFAULT), side);
        const hit = Object.assign({}, band.hit), out = BAND_HIT_DEFAULT / 2;
        if(side === 'top') hit.y -= out; else if(side === 'bottom') hit.y += out;
        else if(side === 'left') hit.x -= out; else hit.x += out;
        const hg = el('g', {class:'node-handle split-port', 'data-side': side, 'data-ring': 0, 'data-id': n.id}, ports);
        el('rect', Object.assign({class:'node-handle-hit'}, hit), hg);
        el('rect', Object.assign({class:'node-handle-band split-port-band', style:`fill:${colour};`}, band.show), hg);
        el('title', {}, hg).textContent = 'Drag from this port to draw a line out of the split';
        hg.addEventListener('mousedown', ev=> beginConnectorDrag(ev, liveN(), side, 0, colour));
        hg.addEventListener('click', ev=> ev.stopPropagation());
      });
    }
    if(!isFree && !isSplit){
      const outer = Math.max(0, ringColors.length - 1) * ringStepFor(n) + BAND_HIT_DEFAULT/2
                  + (isWavy ? POCKET_LIFT + 1 : 0);
      const R = COPY_LINK_R, x0 = n.x + n.w + outer;
      const cy = n.y + Math.min(R + 3, h / 4);
      const cg = el('g', {class:'node-copy-link', 'data-id': n.id,
                          transform:`translate(${(x0 + R + 1).toFixed(2)},${cy.toFixed(2)})`}, controls);
      el('rect', {x:(-R - 1.5).toFixed(2), y:(-R).toFixed(2), width:(R*2 + 1.5).toFixed(2), height:(R*2).toFixed(2),
                  class:'node-copy-link-hit'}, cg);
      el('circle', {cx:0, cy:0, r:R, class:'node-copy-link-bg'}, cg);
      el('path', {d:COPY_LINK_ICON, class:'node-copy-link-icon'}, cg);
      const tip = el('title', {}, cg);
      tip.textContent = COPY_LINK_TITLE;
      cg.addEventListener('mousedown', ev=> ev.stopPropagation());
      cg.addEventListener('dblclick', ev=> ev.stopPropagation());
      cg.addEventListener('click', ev=>{
        ev.stopPropagation();
        copyEntryLink(n.id, {classList: cg.classList, set title(t){ tip.textContent = t; }}, COPY_LINK_TITLE);
      });
    }
  });

  /* A switch's pill and lever are drawn on the upright box and turned with the
     entry. */
  const upright = (draw)=>{
    if(!turn){ draw(n); return; }
    const before = new Set(g.children);
    const mx = n.x + n.w / 2, my = n.y + n.h / 2, uw = turned ? n.h : n.w, uh = turned ? n.w : n.h;
    draw(Object.assign(Object.create(n), {x: mx - uw / 2, y: my - uh / 2, w: uw, h: uh}));
    const spin = `rotate(${turn},${mx.toFixed(2)},${my.toFixed(2)})`;
    [...g.children].filter(piece=> !before.has(piece)).forEach(piece=>{
      const own = piece.getAttribute('transform');
      piece.setAttribute('transform', own ? `${spin} ${own}` : spin);
    });
  };
  if(n.switch && !isFree && !isLinkNode && !isSplit) upright(u=> drawSwitchPill(g, u, liveN));
  if(n.lever && !isFree && !isLinkNode && !isSplit) upright(u=> drawLever(g, u, liveN));
  /* Ports fixed by hand are marked where they are, so it can be seen
     where a connector may meet the entry. */
  if(n.ports && !isFree && !isLinkNode && !isSplit){
    const pm = el('g', {class: 'fixed-ports', 'aria-hidden': 'true'}, g);
    g.classList.add('own-ports');
    /* Each border's dots wear its colour, and are small enough, grown too,
       to stay off the next border's. */
    const rings = ringCountOf(n), room = ringStepFor(n) / 2 - 0.25;
    const r = rings > 1 ? Math.min(2.2, room - 0.55) : 2.2;
    if(rings > 1) pm.style.setProperty('--port-grow', Math.max(1, Math.min(1.7, room / (r + 0.55))).toFixed(2));
    for(let ring = 0; ring < rings; ring++) PORT_SIDES.forEach(side=>{
      for(let i = 0; i < (n.ports[side] || 0); i++){
        const p = portOnSide(n, side, i, n.ports[side], ring);
        const c = el('circle', {class: 'fixed-port', 'data-side': side, 'data-port': side + '-' + i, 'data-ring': ring,
                      cx: (+p.x).toFixed(2), cy: (+p.y).toFixed(2), r: +r.toFixed(2)}, pm);
        if(ringColors[ring]) c.style.stroke = ringColors[ring];
      }
    });
  }
  if(n.link && safeUrl(n.link) && !isFree && !isLinkNode && !isSplit){
    // A real SVG <a>, not window.open(): a sandboxing host blocks script-opened
    // windows but lets a clicked link through.
    linkWrap = el('a', {href:safeUrl(n.link), target:'_blank', rel:'noopener'}, g);
    // A plain entry wears the badge top-right; a card at the top-left of its
    // picture.
    /* A tab of its own at the right end of the top edge, matching the language
       chips (tabBaseOf). */
    const base = tabBaseOf(n);
    const linkInk = tabInkOf(ringColors);
    const linkW = tabWeightOf(n), tabGrow = tabGrowOf(n, linkW);
    const lw = LINK_TAB + tabGrow, lh = LINK_TAB + base.sink + tabGrow/2;
    const tabMask = tabMaskFor(n, h);
    if(tabMask) linkWrap.setAttribute('mask', tabMask);
    const lg = el('g',{class:'node-link',
      transform: `translate(${base.right - 2 - lw/2},${base.y + TAB_SINK - lh/2})`}, linkWrap);
    n.tabHoles.push({x: base.right - 2 - lw, y: base.y + TAB_SINK - lh, w: lw, h: lh, r: 2.5});
    el('path',{d: tabOutline(lw, lh, 2.5), class:'node-link-bg',
               'data-w': +lw.toFixed(2), 'data-h': +lh.toFixed(2)}, lg);
    const arrow = el('path',{d:'M-1.6,1.9 L1.6,-1.3 M-0.5,-1.3 L1.6,-1.3 L1.6,0.8', fill:'none',
               class:'node-link-arrow'}, lg);
    if(base.sink || tabGrow) arrow.setAttribute('transform', `translate(0,${(-base.sink/2 + tabGrow/4).toFixed(2)})`);
    if(linkInk) lg.style.setProperty('--tab-ink', solidInk(linkInk));
    if(linkW !== NODE_BORDER_W) lg.style.setProperty('--tab-w', +linkW.toFixed(2));
    const inner = entryLinkTarget(n.link);
    /* A link to another entry keeps the arrow rather than this chart's own
       icon. */
    if(!inner && !linksIntoChart(n.link)) siteIconInto(lg, n.link, -base.sink/2);
    el('title',{},lg).textContent = inner
      ? 'Go to ' + stripMarkup(nodes.get(inner.id).label || inner.id)
      : 'Open linked page ↗' + (siteHost(n.link) ? ' — ' + siteHost(n.link) : '');
    /* While another entry is open, this link does not fire: the press opens
       this entry instead. */
    linkWrap.addEventListener('click', ev=>{
      if(selectedId && selectedId !== n.id){ ev.preventDefault(); return; }
      ev.stopPropagation();
      /* A link to an entry of this chart goes to it here, not in a new tab. */
      if(inner){ ev.preventDefault(); openEntryOn(inner.id, inner.tab); }
    });
  }


  /* Chips moved to the end so they stay above the connector handles and remain
     clickable. */
  if(chipGroup && chipGroup.parentNode === g) g.appendChild(chipGroup);
  /* The link badge too: the edge strips meeting at the corner would otherwise
     cover half of it. */
  if(linkWrap && linkWrap.parentNode === g) g.appendChild(linkWrap);
  /* With tabs grown out of its border, the entry is picked as one shape:
     outline and tabs are traced once at the back, and only that trace glows
     (#sel-halo), so no seams show. */
  /* A template of several shapes glows as one, as an entry with tabs
     does: each shape lit on its own laid its glow over its neighbours'
     lines. */
  if((chipGroup || linkWrap || g.querySelector(':scope > .figure-part')) && !isFree) drawSelectionHalo(g, isBio,
    isBio ? bioRimWOf(n) : borderStyleOf(n) === 'double' ? dblLineOf(n) : borderWOf(n));
  /* Every dashed line of the entry starts and ends on a whole dash
     (fittedDash). */
  if(borderDash) fitDashesIn(g, borderDash);

  /* The veil of an NSFW entry (NSFW_TAG): a round badge over its middle; to a
     reader, until lifted, the rest is blurred by the stylesheet (.node.nsfw).
     Drawn last and unturned. */
  if(!isFree && nodeHasTag(n, NSFW_TAG)){
    g.classList.add('nsfw');
    if(nsfwOpen.has(n.id)) g.classList.add('nsfw-open');
    const r = h/2, cx = n.x + w/2, cy = n.y + h/2;
    const veil = el('g', {class:'nsfw-veil'}, g);
    /* The owner's reference, point for point: a circle of radius 84 about
       (129.5, 129.5), ring 17 wide, scaled to the entry's height. Shapes, not a
       font or emoji, so every system draws it alike. */
    const k = r/84;
    const sign = el('g', {class:'nsfw-mark',
      transform:`translate(${(cx - 129.5*k).toFixed(2)},${(cy - 129.5*k).toFixed(2)}) scale(${k.toFixed(4)})`}, veil);
    el('circle', {class:'nsfw-disc', cx:129.5, cy:129.5, r:75.5, 'stroke-width':17}, sign);
    el('path', {d:'M103 101.5L92 101.5L80 109.5L80 116.5L86 117.5L89 119L89 158.5L103 158.5Z'}, sign);
    /* The eight as two round bowls, the lower a little wider, counters cut out
       in white. */
    el('ellipse', {cx:125.75, cy:115, rx:15.25, ry:14}, sign);
    el('ellipse', {cx:125.75, cy:141.75, rx:16.75, ry:16.75}, sign);
    el('ellipse', {class:'nsfw-counter', cx:126, cy:115, rx:4, ry:7}, sign);
    el('ellipse', {class:'nsfw-counter', cx:126, cy:141.5, rx:4.5, ry:9}, sign);
    // The plus square about its own middle, both arms 9 thick and 33 long.
    el('path', {d:'M147 125H180V134H147ZM159 113H168V146H159Z'}, sign);
    /* …and its scenery and ground, in layers the entry's class cannot reach.
       Only this pass's pieces (drawOrKeep renames a kept drawing's aura). */
    const scenery = [...auraLayer.querySelectorAll(`.node-aura[data-id="${CSS.escape(n.id)}"]`)];
    if(groundHost) scenery.push(groundHost);
    scenery.forEach(piece=>{
      piece.classList.add('nsfw-scenery');
      piece.setAttribute('data-nsfw', n.id);
      if(nsfwOpen.has(n.id)) piece.classList.add('nsfw-open');
    });
  }

  /* Under the pointer, or while open, each tag that does something performs it
     (the echo goes out, the weave shines, the stack streams); at rest the chart
     is still. */
  g.addEventListener('mouseenter', ()=>{ hoverLivelyId = n.id; syncTagLiveliness(); });
  g.addEventListener('mouseleave', ()=>{
    if(hoverLivelyId === n.id){ hoverLivelyId = null; syncTagLiveliness(); }
  });
  g.addEventListener('mousedown', ev=> beginNodeDrag(ev, liveN(), g));
  g.addEventListener('click',(ev)=>{
    ev.stopPropagation();
    // A drag that actually moved the node ends with a click event too —
    // swallow that one so letting go of a node doesn't also re-select it.
    if(suppressNodeClick){ suppressNodeClick = false; return; }
    /* A reader's first press on a veiled entry lifts the veil and does
       nothing else: the press was to see it, not yet to open it. */
    if(readOnlyView && g.classList.contains('nsfw') && !nsfwOpen.has(n.id)){
      liftNsfwVeil(n.id);
      return;
    }
    /* A reader has nothing to do with a split, so it is not picked for
       them, alone or into a set. */
    if(isSplit && readOnlyView) return;
    // Ctrl/Cmd-click adds to or removes from the selection instead of
    // replacing it.
    if(ev.ctrlKey || ev.metaKey){ toggleInSelection(n.id); return; }
    /* Selecting is immediate; opening a panel waits to see whether a double
       click is coming. */
    /* A callout opens a card of its own, not the entry panel: it has nothing
       but its words. */
    /* One click picks it up, two open it, as for every entry. */
    /* A link node is picked by one press and followed on two. */
    if(isLinkNode){
      clearTimeout(nodeClickTimer);
      /* A reader only follows a link node, so one press does not light it. */
      if(readOnlyView) return;
      selectNode(n.id, {quiet: true});
      paintMultiSelection();
      return;
    }
    /* A split is picked up as a point on its line, with no entry's panel
       (it is not an entry). */
    if(isCallout || isArray || isSplit){
      selectNode(n.id, {quiet:true});
      paintMultiSelection();
      /* No card on a click: Delete already does what it held. */
      return;
    }
    selectNode(n.id);
    paintMultiSelection();
    clearTimeout(nodeClickTimer);
    /* No Text card for a caption on a click either: everything is on its
       field's toolbar and grips. A picture keeps its card, the only place its
       file is set. */
    const wantsBio = hasSideCard(n), wantsFree = isFree && isImage, evForMenu = ev;
    nodeClickTimer = setTimeout(()=>{
      nodeClickTimer = null;
      if(wantsBio) openBioCard(n.id, true); else closeBioCard();
      if(wantsFree) openFreeMenu(n.id, evForMenu); else closeFreeMenu();
    }, DOUBLE_CLICK_GRACE);
  });
  /* Double click puts the cursor straight into the entry's text. */
  g.addEventListener('dblclick', (ev)=>{
    ev.stopPropagation(); ev.preventDefault();
    // The pending single-click panel never happens: this was a double.
    clearTimeout(nodeClickTimer); nodeClickTimer = null;
    /* A link node goes where it points on two presses — for a reader too,
       for whom it is the one thing a double click does. */
    if(isLinkNode){
      const to = linkNodeTarget(liveN());
      if(to){ openEntryOn(to.id, to.tab); return; }
    }
    /* A picture opens to be looked at on this page: a picture entry, a
       portrait's circle, a card's picture. For a reader too. */
    {
      const live = liveN();
      const onPic = live && live.image && (isImage || isBio ||
        (ev.target && ev.target.tagName && ev.target.tagName.toLowerCase() === 'image'));
      if(onPic){
        openMediaViewer({src: live.image, kind: 'image', name: live.label || ''});
        return;
      }
    }
    if(document.body.classList.contains('read-only')) return;
    // An array has no words to write and no settings beyond its bar.
    if(isArray) return;
    /* …nor the drawer the first click opened: the entry stays selected, the
       drawer is closed. */
    {
      const drawer = document.getElementById('detail');
      if(drawer && drawer.classList.contains('open')){
        drawer.classList.remove('open');
        updateAddFabPosition();
      }
    }
    /* A double click anywhere on a card opens its words; a card is resized by
       its own corners. */
    /* A free-standing element is edited in its own card, not the entry drawer. */
    if(isFree){
      selectNode(n.id); paintMultiSelection();
      /* A caption's words are written on the caption; a picture has none, so a
         double click opens its card at the file picker. */
      if(!isImage && openNodeEditor(n.id, {at: ev})) return;
      openFreeMenu(n.id, ev);
      return;
    }
    /* A callout is an entry, and its words are on the card it is drawn as
       — so they are written there, not in a panel beside it. */
    if(isCallout && openNodeEditor(n.id, {at: ev})) return;
    /* A portrait's circle is a picture: a double click opens its settings. */
    if(isBio){ openEntrySettings(n.id); return; }
    /* A link node has no words either: where it goes is on its bar. */
    // One that goes nowhere yet is asked where it goes.
    if(isLinkNode){ selectNode(n.id); paintMultiSelection(); askWhereLinkGoes(n.id); return; }
    /* A split has nothing to write and nothing to set: it wears its
       line's colour. A double click picks it up, as one click does. */
    if(isSplit){ selectNode(n.id, {quiet: true}); paintMultiSelection(); return; }
    /* Everywhere else, on the entry itself. Settings are the fallback for a
       picture and for a reader. */
    if(openNodeEditor(n.id, {at: ev})) return;
    openEntrySettings(n.id);
  });
  if(hasSideCard(n)){
    // The card is a reading aid, so it appears on hover — clicking is only
    // needed when you want it to stay while you work elsewhere.
    g.addEventListener('mouseenter', ()=>{
      if(bioCardPinned) return;
      if(chartUnderHand() || writingElsewhere(n.id) || focusElsewhere({id: n.id})) return;
      if(!bioHoverWanted(n.id)) return;
      openBioCard(n.id);
    });
    g.addEventListener('mouseleave', ()=>{
      if(bioCardPinned || bioCardNodeId !== n.id) return;
      // A short grace period so crossing the gap to the card doesn't
      // flicker it away.
      bioHoverTimer = setTimeout(()=>{ if(!bioCardPinned) closeBioCard(); }, 160);
    });
    g.addEventListener('mouseenter', ()=> clearTimeout(bioHoverTimer));
  }
  /* Not while something else has the focus; a connector being carried still
     finds every entry's sides. */
  g.addEventListener('mouseenter',()=>{
    if(writingElsewhere(n.id)) return;
    if(focusElsewhere({id: n.id}) && !svg.classList.contains('connector-dragging')) return;
    g.classList.add('hover'); nodeControlsOn(n.id);
  });
  g.addEventListener('mouseleave',()=>g.classList.remove('hover'));
};
if(preview){
  const layers = ENTRY_LAYERS();
  const marks = layers.map(L=> L.lastChild);
  drawOne(preview);
  /* Its gradients and patterns apart from the rest, for the caller to
     give a <defs> of its own: they are found by id. */
  const pieces = [], defs = [];
  layers.forEach((L, i)=>{
    for(let e = marks[i] ? marks[i].nextSibling : L.firstChild; e; e = e.nextSibling) (L === nodeDefs ? defs : pieces).push(e);
  });
  pieces.concat(defs).forEach(e=> e.remove());
  nodeControlsWanted.delete(preview.id);
  return {pieces, defs};
}
if(only){
  only.forEach(id=>{ const n = nodes.get(id); if(n && !isArrayNode(n)) drawOrKeep(n, drawnEntries, drawOne); });
  settleEntryLayers();
  nodeControlsOn(nodeUnderPointer);
  return;
}
if(!arraysOnly){
  const kept = drawnEntries;
  drawnEntries = new Map();
  [...nodes.values()].filter(n=> !isArrayNode(n))
    .sort((a,b)=> (a.z||0) - (b.z||0)).forEach(n=> drawOrKeep(n, kept, drawOne, !!(opts && opts.still)));
  settleEntryLayers();
}
/* The arrays last, once every entry in them has its size, and innermost
   first, so an array round an array fits round a box that is there. */
const fitted = [];
arraysInFitOrder().forEach(a=>{
  if(!fitArray(a)) return;
  fitted.push(a.id);
  /* Kept as it was drawn, or moved with everything in it (refitArraysForDrag). */
  if(arraysOnly && arrayKept(opts, a.id)){ moveKeptArray(a, opts.keep.get(a.id)); return; }
  const mark = nodeDefs.lastChild;
  drawOne(a);
  arrayDrawnAt.set(a.id, {x: a.x, y: a.y, w: a.w, h: a.h});
  for(let d = mark ? mark.nextSibling : nodeDefs.firstChild; d; d = d.nextSibling){
    d.setAttribute('data-array-def', a.id);
  }
  if(arraysOnly){
    const g = arrayLayer.querySelector(`.node[data-id="${CSS.escape(a.id)}"]`);
    if(g){
      g.classList.toggle('selected', selectedId === a.id || multiSelection.has(a.id));
      if(selectedId === a.id) nodeControlsOn(a.id);
      fadeForTags(g, nodeHidden(a));
    }
  }
});
/* A redraw under a still pointer builds the hovered entry's controls now, so
   its grips do not blink out on every edit. */
/* Each drawn array goes behind those drawn before it; with some kept
   where they stood, the order is put back as a whole pass makes it. */
if(arraysOnly && opts.keep && opts.keep.size) orderArrays(fitted);
nodeControlsOn(nodeUnderPointer);
}
renderNodes();

// Draw edges now that heights are known. Style is per edge (edgeStyleFor); each
// path has a wider invisible hit path. redrawEdges() also previews a change
// without touching layout.

/* A language tab switches with a motion: each tab moves and resizes to its new
   place, the picked one with a little overshoot, and the words rise in while
   the old ones fade. */
function langChipGroupsOf(id){
  const sel = `[data-id="${cssEscape(id)}"]`;
  return [qNode('.node' + sel), bioCardLayer && bioCardLayer.querySelector('.bio-card-g' + sel)].filter(Boolean);
}
function langChipsNow(id){
  const out = [];
  langChipGroupsOf(id).forEach(g=> g.querySelectorAll('.lang-chips > .lang-chip').forEach(c=>{
    const m = /translate\(([-\d.e]+)[ ,]+([-\d.e]+)\)/.exec(c.getAttribute('transform') || '');
    const bg = c.querySelector('.lang-chip-bg');
    out.push(m ? {x: +m[1], y: +m[2], w: bg ? +bg.getAttribute('data-w') : 0} : null);
  }));
  return out;
}
function animateLangSwitch(id, was){
  if(!was || !was.length || typeof document.body.animate !== 'function') return;
  if(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let i = 0;
  langChipGroupsOf(id).forEach(g=>{
    g.querySelectorAll('.lang-chips > .lang-chip').forEach(c=>{
      const from = was[i++];
      const m = /translate\(([-\d.e]+)[ ,]+([-\d.e]+)\)/.exec(c.getAttribute('transform') || '');
      const bg = c.querySelector('.lang-chip-bg');
      const w = bg ? +bg.getAttribute('data-w') : 0;
      if(!from || !m || !w || !from.w) return;
      const k = from.w / w, to = `translate(${m[1]}px, ${m[2]}px)`;
      const frames = c.classList.contains('active')
        ? [{transform: `translate(${from.x}px, ${from.y}px) scale(${k})`},
           {transform: `translate(${m[1]}px, ${m[2]}px) scale(1.08)`, offset: 0.65}, {transform: to + ' scale(1)'}]
        : [{transform: `translate(${from.x}px, ${from.y}px) scale(${k})`}, {transform: to + ' scale(1)'}];
      c.animate(frames, {duration: 260, easing: 'cubic-bezier(.2,.8,.3,1)'});
    });
    g.querySelectorAll('.node-label-text').forEach(t=>{
      t.animate([{opacity: 0, transform: 'translateY(3px)'}, {opacity: 1, transform: 'translateY(0)'}],
                {duration: 220, easing: 'ease-out'});
    });
  });
}
