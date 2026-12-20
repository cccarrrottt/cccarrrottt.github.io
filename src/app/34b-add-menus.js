/* ---------------------------------------------------------------------
   Adding an entry: the round button's styles, the figure menu with its
   pages and templates, the presets. Taken out of 34-add-node.js (0.27.2),
   which keeps how a figure is DRAWN, since every reader draws them; on the
   site this is in the editor's file (LAZY_PARTS).
   ------------------------------------------------------------------ */
/* Which of the special kinds and templates stand in the column: picked in
   the "..." card, and kept in this browser, as how the menu is laid out
   is the one editing's and not the chart's. */
const ADD_KINDS_KEY = 'rizomatica.addKinds';
function addKindsShown(){
  try {
    const v = JSON.parse(localStorage.getItem(ADD_KINDS_KEY) || '[]');
    return new Set(Array.isArray(v) ? v.filter(x=> typeof x === 'string') : []);
  } catch(e){ return new Set(); }
}
function setAddKindShown(key, on){
  const s = addKindsShown();
  if(on) s.add(key); else s.delete(key);
  try { localStorage.setItem(ADD_KINDS_KEY, JSON.stringify([...s])); } catch(e){}
}
/* A special kind stands in the column once it is picked; the four
   ordinary ones (Default, Character, Text, Image) stand there until they
   are taken out, which the node manager lets them be too (the owner's
   list of 1.12, evening). So what is kept of those is the taking out,
   as "-<kind>", and a browser that never touched them shows them all. */
function kindKey(p){ return p.special ? p.value : '-' + p.value; }
function kindShown(shown, p){ return p.special ? shown.has(p.value) : !shown.has('-' + p.value); }
function syncSpecialPicks(){
  const shown = addKindsShown();
  NODE_STYLE_PICKS.forEach(p=>{
    const b = addFabStyles.querySelector(`.node-style-btn[data-value="${p.value}"]`);
    if(!b) return;
    const row = b.closest('.add-fab-row') || b;
    row.hidden = !kindShown(shown, p);
  });
}
/* The "...", flat, at the foot of the column: the card of special kinds. */
const addFabMore = document.createElement('button');
addFabMore.type = 'button';
addFabMore.id = 'addFabMore';
addFabMore.className = 'add-fab-more';
addFabMore.title = 'Node manager — which kinds stand in this menu, and entries of your own';
addFabMore.setAttribute('aria-haspopup', 'menu');
addFabMore.setAttribute('aria-expanded', 'false');
addFabMore.textContent = '...';
addFabMore.addEventListener('click', ev=>{ ev.stopPropagation(); openFigureMenu(false); openPresetMenu(null); openSpecialsMenu(); });
/* The "..." card, where the figures' card stands, and the "..." itself
   last in the column, so it is the one nearest the +. */
const addFabSpecials = document.createElement('div');
addFabSpecials.className = 'add-fab-specials';
addFabSpecials.id = 'addFabSpecials';
/* …in a window of its own over the whole chart, as About is (the owner's
   list of 30.11): it was a card beside the column, which the pointer
   leaving the column took away with it. */
const specialsOverlay = document.createElement('div');
specialsOverlay.className = 'about-overlay specials-overlay';
specialsOverlay.id = 'specialsOverlay';
{
  const card = document.createElement('div');
  card.className = 'about-card specials-sheet';
  const head = document.createElement('div');
  head.className = 'detail-head';
  head.style.borderBottom = '1px solid var(--line)';
  const h = document.createElement('h2');
  h.className = 'head-type';
  h.textContent = 'Node manager';
  const x = document.createElement('button');
  x.className = 'detail-close';
  x.setAttribute('aria-label', 'Close');
  x.textContent = '✕';
  x.addEventListener('click', ()=> openSpecialsMenu(false));
  head.append(h, x);
  const body = document.createElement('div');
  body.className = 'about-body';
  body.appendChild(addFabSpecials);
  card.append(head, body);
  specialsOverlay.appendChild(card);
  specialsOverlay.addEventListener('click', ev=>{ if(ev.target === specialsOverlay) openSpecialsMenu(false); });
  specialsOverlay.addEventListener('mousedown', ev=> ev.stopPropagation());
  const home = document.getElementById('aboutOverlay');
  (home ? home.parentNode : document.body).appendChild(specialsOverlay);
}
document.addEventListener('keydown', ev=>{
  if(ev.key === 'Escape' && specialsOverlay.classList.contains('open')){ ev.stopPropagation(); openSpecialsMenu(false); }
}, true);
addFabStyles.appendChild(addFabMore);
syncSpecialPicks();

function openAddFab(){
  if(readOnlyView) return;
  addFab.classList.add('open');
  syncSpecialPicks();
  syncTemplatePicks();
  fitAddFabColumn();
  addFabBtn.setAttribute('aria-expanded', 'true');
}
/* The column fits the room above the + (the owner's list of 14.12): with
   many kinds and templates picked it ran off the top of the screen, and on
   a phone under the toolbars. So it is made smaller a step at a time, only
   as far as it has to be — first its captions go, the pictures standing
   closer, and then, if it still does not fit, it breaks into columns that
   grow to the left. They are filled from the + upwards, so the column by
   the corner is the column's own foot as it always was, the "..." last,
   and what does not fit goes on to the left. The room is the chart's own
   box, which the toolbars stand outside. */
function fitAddFabColumn(){
  const col = addFabStyles;
  col.classList.remove('compact', 'columns');
  col.style.gridTemplateRows = '';
  [...col.children].forEach(c=>{ c.style.gridRow = ''; c.style.gridColumn = ''; });
  const host = addFab.offsetParent;
  if(!host) return;
  const room = addFab.getBoundingClientRect().top - host.getBoundingClientRect().top - 12;
  if(col.scrollHeight <= room) return;
  col.classList.add('compact');
  if(col.scrollHeight <= room) return;
  const items = [...col.children].filter(c=> !c.hidden);
  if(!items.length) return;
  const gap = parseFloat(getComputedStyle(col).rowGap) || 0;
  const tall = Math.max(...items.map(c=> c.getBoundingClientRect().height));
  const rows = Math.max(1, Math.floor((room - 8 + gap) / (tall + gap)));
  col.classList.add('columns');
  col.style.gridTemplateRows = `repeat(${rows}, auto)`;
  items.reverse().forEach((c, k)=>{
    c.style.gridColumn = String(1 + Math.floor(k / rows));
    c.style.gridRow = String(rows - k % rows);
  });
}
window.addEventListener('resize', ()=>{ if(addFab.classList.contains('open')) fitAddFabColumn(); });
/* One new entry of the given style, empty, on the clear ground nearest the
   middle of what is on show. An entry with nothing in it is a perfectly
   good entry — a placeholder, a spacer, a box that will hold a picture —
   and it is one grid step square until something is written in it. */
function addEntryOfStyle(style, at){
  if(readOnlyView) return null;
  /* A switch is a lever now (the owner's list of 29.11, evening): a box
     of its own size with no words, and a number is a Default entry that
     holds one (opts.math). */
  const isSwitch = style === 'switch', isMath = style === 'math';
  if(isSwitch || isMath) style = 'rect';
  const shapeVal = style === 'rect' ? undefined : style;
  const id = newEntryId(new Set(workingNodes.map(it=> idOf(it))));
  const spot = at || emptySpotNearCentre(shapeVal);
  /* What the gear beside the kind says it starts as (presets). */
  const preset = (!isSwitch && (style === 'rect' || style === 'ellipse' || style === 'link')) ? presetOptsFor(style) : {};
  applyEdit(()=> workingNodes.push(newEntry({id, label: isMath ? '0' : '', shape: shapeVal}, Object.assign(preset, {pos: [spot.x, spot.y]},
                                                  isSwitch ? {switch: {look: 'lever'}, size: [LEVER_SIZE, LEVER_SIZE]} : {},
                                                  isMath ? {math: 'number'} : {}))));
  selectNode(id);
  if(isSwitch) return id;
  /* Words go in where they will stand. A portrait and a picture have a
     picture to choose before anything else, which their settings ask for;
     a link has where it goes, which its bar asks for. */
  if(style === 'link') askWhereLinkGoes(id);
  else if(style !== 'ellipse' && style !== 'image') openNodeEditor(id);
  return id;
}
/* Where a new, empty entry of this style goes: of the grid points round
   the middle of what is on show, the nearest one where its box touches
   nothing already drawn. Nearest by straight distance, so it is the free
   ground closest to the middle in every direction rather than the first
   gap down one diagonal.
 *
   Answered for the box as it will be DRAWN and handed back as the
   position that draws it there: a box that closes on its words stores
   the middle of a one-line entry, and an empty one is shorter than that,
   so the two differ by half the difference. */
/* Carrying a new entry to where it goes (the owner's list of 24.11).
 *
   Picked from the + menu with a mouse, an entry is not dropped in the
   middle of the screen: an outline of it rides under the pointer, and a
   press on the chart puts it down there, on the grid; Escape, the right
   button or a press anywhere but the chart lets it go. Picked with a
   finger, which has no pointer to ride under, it goes where it always
   went. The + menu shuts as the outline is taken up, unless pinned. */
var placing = null;
const placeGhost = document.createElement('div');
placeGhost.className = 'place-ghost';
placeGhost.hidden = true;
document.body.appendChild(placeGhost);
function placeSize(shapeVal){
  return {
    w: shapeVal==='ellipse' ? BIO_SIZE : shapeVal==='link' ? LINK_NODE_SIZE : shapeVal==='image' ? IMAGE_DEFAULT_W : GRID,
    h: shapeVal==='ellipse' ? BIO_SIZE : shapeVal==='link' ? LINK_NODE_SIZE : shapeVal==='image' ? IMAGE_DEFAULT_H : GRID
  };
}
function putDown(ev, make){
  if(ev && ev.pointerType === 'mouse'){ beginPlacing(undefined, make); return; }
  closeAddFab();
  make(null);
}
function beginPlacing(style, make){
  const shapeVal = (style === 'rect' || style === 'switch') ? undefined : style;
  placing = {shapeVal, make, size: placeSize(shapeVal)};
  if(!addFab.classList.contains('pinned')) closeAddFab();
  placeGhost.classList.toggle('round', shapeVal === 'ellipse');
  document.body.classList.add('placing');
  placeGhost.hidden = true;
}
function endPlacing(){
  placing = null;
  placeGhost.hidden = true;
  document.body.classList.remove('placing');
}
/* The spot an entry of this kind stands at when its middle is put at
   this point of the screen — snapped as every entry is, and with the
   same allowance emptySpotNearCentre makes for an empty box. */
function spotAtClient(shapeVal, cx, cy){
  const {w, h} = placeSize(shapeVal);
  const dy = (shapeVal==='ellipse' || shapeVal==='link' || shapeVal==='image') ? 0 : round2((h - NODE_GROW_REF) / 2);
  const c = clientToWorld(cx, cy);
  return {x: snapToGrid(c.x - w/2), y: round2(snapToGrid(c.y - h/2) + dy)};
}
document.addEventListener('pointermove', ev=>{
  if(!placing) return;
  const over = ev.target && svg.contains(ev.target);
  placeGhost.hidden = !over;
  if(!over) return;
  const {w, h} = placing.size;
  placeGhost.style.width = (w * vs) + 'px';
  placeGhost.style.height = (h * vs) + 'px';
  placeGhost.style.left = (ev.clientX - w * vs / 2) + 'px';
  placeGhost.style.top = (ev.clientY - h * vs / 2) + 'px';
}, true);
document.addEventListener('pointerdown', ev=>{
  if(!placing) return;
  if(addFab.contains(ev.target)) return;           // another pick takes its place
  const onChart = svg.contains(ev.target) && ev.button === 0;
  if(!onChart){ endPlacing(); return; }
  ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation();
  const make = placing.make, spot = spotAtClient(placing.shapeVal, ev.clientX, ev.clientY);
  endPlacing();
  /* The press that put it down is not also a click on the ground. */
  const eat = e=>{ e.stopPropagation(); e.preventDefault(); };
  window.addEventListener('click', eat, {capture: true, once: true});
  setTimeout(()=> window.removeEventListener('click', eat, true), 400);
  make(spot);
}, true);
document.addEventListener('keydown', ev=>{
  if(placing && ev.key === 'Escape'){ ev.stopPropagation(); endPlacing(); }
}, true);
function emptySpotNearCentre(shapeVal){
  const w = shapeVal==='ellipse' ? BIO_SIZE : shapeVal==='link' ? LINK_NODE_SIZE : shapeVal==='image' ? IMAGE_DEFAULT_W : GRID;
  const h = shapeVal==='ellipse' ? BIO_SIZE : shapeVal==='link' ? LINK_NODE_SIZE : shapeVal==='image' ? IMAGE_DEFAULT_H : GRID;
  const dy = (shapeVal==='ellipse' || shapeVal==='link' || shapeVal==='image') ? 0 : round2((h - NODE_GROW_REF) / 2);
  const rect = visibleCanvasRect();
  const c = clientToWorld(rect.left + rect.width/2, rect.top + rect.height/2);
  const ox = snapToGrid(c.x - w/2), oy = snapToGrid(c.y - h/2);
  const pad = GRID / 2;
  // Inside an array is open ground: the frame is round the entries, not one.
  const taken = [...nodes.values()].filter(n=> !isArrayNode(n))
    .map(n=>({x:n.x - pad, y:n.y - pad, r:n.x + n.w + pad, b:n.y + n.h + pad}));
  const free = (x, y)=> !taken.some(t=> x < t.r && x + w > t.x && y < t.b && y + h > t.y);
  /* Ring by ring outwards, and on past the first ring with room only as
     far as a point could still be nearer — a square ring's corners lie
     further out than the middle of the next ring's sides. Ties go to the
     point higher up, then further left: a fixed order, so the same chart
     always answers the same. */
  let best = null;
  for(let ring = 0; ring <= 80; ring++){
    if(best && ring * ring > best.d) break;
    for(let j = -ring; j <= ring; j++){
      for(let i = -ring; i <= ring; i++){
        if(Math.max(Math.abs(i), Math.abs(j)) !== ring) continue;
        const d = i*i + j*j;
        if(best && (d > best.d || (d === best.d && (j > best.j || (j === best.j && i > best.i))))) continue;
        const x = snapToGrid(ox + i*GRID), y = snapToGrid(oy + j*GRID);
        if(free(x, y)) best = {x, y, d, i, j};
      }
    }
  }
  if(best) return {x: best.x, y: round2(best.y + dy)};
  return {x: ox, y: round2(oy + dy)};
}
/* What an entry's `figure` says it is: a figure's name, or a template
   ({name, d}) with its outline read once here. Only an ordinary box takes
   one — a portrait, a picture, a caption, a callout or an array has a shape
   of its own. */
/* The templates the menu offers (the owner's list of 19.11): the ones the
   chart keeps, and every one an entry is drawn with, whether it was kept
   or not — an entry's own copy is a template as good as the file it came
   from, and a chart brought in, or one whose template was taken out of
   the menu, used to have entries in shapes nobody could put down again.
   Told apart by their outlines. `worn` counts the entries drawn with one:
   while any is, it cannot be taken out. */
function figureTemplatesOffered(){
  const out = cleanFigureTemplates(SETTINGS.figures);
  const byD = new Map(out.map(t=> [t.d, t]));
  (typeof workingNodes !== 'undefined' ? workingNodes : []).forEach(entry=>{
    const f = entry && optsOf(entry) && optsOf(entry).figure;
    if(!f || typeof f !== 'object' || Array.isArray(f) || !parseFigurePath(f.d)) return;
    let t = byD.get(f.d);
    if(!t){
      t = cleanFigureTemplates([f])[0];
      out.push(t); byD.set(t.d, t);
    }
    t.worn = (t.worn || 0) + 1;
  });
  return out;
}
/* The menu of figures: the flowchart's own, then the chart's templates,
   then a way to bring one in. Opened from the button beside Default and
   standing beside the column it came from, inside the same widget, so
   the pointer travelling to it does not shut the menu. */
function figureIcon(fig){
  const SVG = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 40 30');
  svg.setAttribute('class', 'node-style-icon');
  const W = (fig === 'connector') ? 18 : (fig === 'decision' || fig === 'extract' || fig === 'merge') ? 26 : 28;
  const H = (fig === 'connector') ? 18 : (fig === 'decision' || fig === 'extract' || fig === 'merge') ? 20 : 15;
  const f = isBuiltinFigure(fig) ? fig : figureOf(fig);
  let iw = W, ih = H;
  if(f && f.ar){ if(f.ar > 28 / 22){ iw = 28; ih = 28 / f.ar; } else { ih = 22; iw = 22 * f.ar; } }
  const x = (40 - iw) / 2, y = (30 - ih) / 2;
  const L = figureLayout(f, iw, ih);
  const add = (d, cls)=>{
    const e = document.createElementNS(SVG, 'path');
    e.setAttribute('d', d); e.setAttribute('class', cls);
    svg.appendChild(e);
  };
  add(figurePolyD(L.outline, x, y, true), 'nsi-box');
  L.parts.forEach(m=> add(figurePolyD(m, x, y, true), 'nsi-box'));
  L.marks.forEach(m=> add(figurePolyD(m, x, y, false), 'nsi-line'));
  return svg;
}
function figureButton(label, icon, onPick){
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'node-style-btn';
  b.setAttribute('role', 'menuitem');
  b.title = label;
  b.appendChild(icon);
  const cap = document.createElement('span');
  cap.className = 'node-style-cap';
  cap.textContent = label;
  b.appendChild(cap);
  b.addEventListener('click', ev=>{ ev.stopPropagation(); onPick(ev); });
  return b;
}
/* A heading of the figure card folds what is under it away over a moment,
   and unfolds it the same way (the owner's list of 15.12), as the
   drawers' categories do (foldWithMotion): the height runs down to
   nothing before the card is drawn shut, and up from nothing once it is
   drawn open. */
function foldFigureSection(key){
  const body = ()=> addFabFigures.querySelector(`[data-fold-body="${key}"]`);
  const shutting = !figureFolds[key];
  const flip = ()=>{ figureFolds[key] = shutting; buildFigureMenu(); };
  const was = body();
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(was && was.folding) return;
  if(still || !was || was.hidden || typeof was.animate !== 'function'){
    flip();
    if(still || shutting) return;
  } else if(shutting){
    was.folding = true;
    was.style.overflow = 'hidden';
    const a = was.animate([{height: was.offsetHeight + 'px', opacity: 1}, {height: '0px', opacity: 0}],
                          {duration: FOLD_MS, easing: 'ease-in-out'});
    a.onfinish = a.oncancel = flip;
    return;
  }
  const now = body();
  if(!now || now.hidden || typeof now.animate !== 'function') return;
  now.style.overflow = 'hidden';
  const a = now.animate([{height: '0px', opacity: 0}, {height: now.offsetHeight + 'px', opacity: 1}],
                        {duration: FOLD_MS, easing: 'ease-out'});
  a.onfinish = a.oncancel = ()=>{ now.style.overflow = ''; };
}
/* Which of the figure card's two headings are folded shut (the owner's
   list of 1.12, evening: "сворачиваемыми, как все другие категории"),
   for this session, as the drawers' folds are. */
const figureFolds = {flow: false, mine: false};
function buildFigureMenu(){
  addFabFigures.textContent = '';
  /* A card inside a clear band: the band is the pointer's way across from
     the column to the card, and is still the widget, so crossing it does
     not shut the menu. */
  const card = document.createElement('div');
  card.className = 'add-fab-figures-card';
  addFabFigures.appendChild(card);
  /* A heading folds what is under it away, with the ▸ every other fold
     on the page wears, at the right; a press on its + does not fold it. */
  const head = (t, key)=>{
    const h = document.createElement('div');
    h.className = 'add-fab-figures-head foldable' + (figureFolds[key] ? ' collapsed' : '');
    h.dataset.fold = key;
    const name = document.createElement('span');
    name.className = 'figures-head-name';
    name.textContent = t;
    const mark = document.createElement('span');
    mark.className = 'legend-group-fold';
    mark.textContent = '\u25b8';
    h.append(name, mark);
    h.addEventListener('click', ev=>{ ev.stopPropagation(); foldFigureSection(key); });
    card.appendChild(h);
    return h;
  };
  const grid = ()=>{ const g = document.createElement('div'); g.className = 'add-fab-figures-grid'; card.appendChild(g); return g; };
  head('Flowchart', 'flow');
  const g1 = grid();
  g1.dataset.foldBody = 'flow';
  g1.hidden = figureFolds.flow;
  figurePicks().forEach(p=>{
    const b = figureButton(p.label, figureIcon(p.value), (ev)=> putDown(ev, at=> addEntryOfFigure(p.value, at)));
    b.dataset.value = p.value;
    g1.appendChild(b);
  });
  /* The author's own templates go in pages of FIGURE_PAGE, turned by the
     arrows over them (the owner's list of 22.11, evening): a chart with
     forty templates made the card taller than the screen. The pages stand
     side by side on one track and the track slides, so turning one is a
     movement and not a cut. */
  const tiles = figureTemplatesOffered().map((t, i)=>{
    const b = figureButton(t.name, figureIcon(t), (ev)=> putDown(ev, at=> addEntryOfFigure(Object.assign({name: t.name, d: t.d}, t.ar ? {ar: t.ar} : {}), at)));
    b.classList.add('figure-template');
    b.dataset.template = String(i);
    const x = document.createElement('span');
    x.className = 'figure-template-drop' + (t.worn ? ' worn' : '');
    x.textContent = '✕';
    x.title = t.worn
      ? `${t.worn} ${t.worn === 1 ? 'entry is' : 'entries are'} drawn with it — it stays while any is`
      : 'Take this template out of the menu';
    x.addEventListener('click', ev=>{
      ev.stopPropagation();
      /* Worn, it still answers (the owner's list of 20.11): it says why it
         cannot go, and takes the author to the nearest entry drawn with
         it, lit for a moment, so what is holding it is in plain sight. */
      if(t.worn){ showTemplateWearer(t); return; }
      /* Not worn, it goes only once the author has said so (the owner's
         list of 1.12, evening — "защита от дурака"). */
      askConfirm('Take “' + t.name + '” out?', 'The shape leaves the menu. Nothing on the chart is drawn with it.').then(yes=>{
        if(!yes) return;
        applyEdit(()=>{
          const next = cleanFigureTemplates(SETTINGS.figures).filter(k=> k.d !== t.d);
          if(next.length) SETTINGS.figures = next; else delete SETTINGS.figures;
        });
        buildFigureMenu();
      });
    });
    b.appendChild(x);
    return b;
  });
  /* The + that brings one in is the + every list on the page adds with,
     at the right end of the heading (the owner's list of 1.12, evening),
     not a tile of its own among the shapes. */
  const up = makePlusButton('Bring in a shape from an SVG file: its outline becomes a figure');
  up.classList.add('figure-upload');
  up.addEventListener('click', ev=>{ ev.stopPropagation(); figureFileInput.click(); });
  const count = Math.max(1, Math.ceil(tiles.length / FIGURE_PAGE));
  figurePage = Math.min(Math.max(0, figurePage), count - 1);
  /* The arrows on a row of their own over the heading, in the middle
     (the owner's word of 22.11, evening). */
  const top = document.createElement('div');
  top.className = 'add-fab-figures-head figure-pager';
  const name = head('My shapes', 'mine');
  name.appendChild(up);
  const view = document.createElement('div');
  view.className = 'figure-pages';
  const track = document.createElement('div');
  track.className = 'figure-track';
  view.appendChild(track);
  for(let i = 0; i < count; i++){
    const g = document.createElement('div');
    g.className = 'add-fab-figures-grid figure-page';
    tiles.slice(i * FIGURE_PAGE, (i + 1) * FIGURE_PAGE).forEach(b=> g.appendChild(b));
    track.appendChild(g);
  }
  if(count > 1){
    const turn = (step, label, d)=>{
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'figure-turn';
      b.dataset.step = String(step);
      b.title = label;
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '" fill="currentColor"/></svg>';
      b.addEventListener('click', ev=>{ ev.stopPropagation(); turnFigurePage(step); });
      return b;
    };
    const at = document.createElement('span');
    at.className = 'figure-page-at';
    top.appendChild(turn(-1, 'The page before', 'M15 6.5v11L8.5 12z'));
    top.appendChild(at);
    top.appendChild(turn(1, 'The next page', 'M9 6.5v11l6.5-5.5z'));
  }
  const mineShut = figureFolds.mine;
  if(count > 1 && !mineShut) card.insertBefore(top, name);
  view.hidden = mineShut || !tiles.length;
  view.dataset.foldBody = 'mine';
  card.appendChild(view);
  if(count > 1) swipeFigurePages(view, track);
  showFigurePage(false);
}
/* The pages follow a finger or a pressed mouse sideways and settle on
   the nearest when let go, and a sideways wheel turns them too — the
   arrows are not the only way across, and every way slides (the owner's
   list of 24.11). A drag that moved is not also a press on a figure. */
function swipeFigurePages(view, track){
  let from = null, moved = false;
  view.addEventListener('pointerdown', ev=>{
    if(ev.button !== 0) return;
    from = {x: ev.clientX, y: ev.clientY, id: ev.pointerId};
    moved = false;
  });
  view.addEventListener('pointermove', ev=>{
    if(!from || ev.pointerId !== from.id) return;
    const dx = ev.clientX - from.x;
    if(!moved){
      if(Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(ev.clientY - from.y)) return;
      moved = true;
      view.classList.add('swiping');
      try{ view.setPointerCapture(ev.pointerId); }catch(e){}
    }
    const pages = track.children.length;
    // Past the first or the last page it gives, but only a little.
    const edge = (figurePage === 0 && dx > 0) || (figurePage === pages - 1 && dx < 0);
    track.style.transform = `translateX(calc(${-100 * figurePage}% + ${edge ? dx / 3 : dx}px))`;
  });
  const letGo = ev=>{
    if(!from) return;
    const dx = ev.clientX - from.x;
    from = null;
    if(!moved) return;
    view.classList.remove('swiping');
    const step = Math.abs(dx) > Math.min(60, view.clientWidth / 4) ? (dx < 0 ? 1 : -1) : 0;
    const to = Math.min(Math.max(0, figurePage + step), track.children.length - 1);
    figurePage = to;
    showFigurePage(true);
    const eat = e=>{ e.stopPropagation(); e.preventDefault(); };
    view.addEventListener('click', eat, {capture: true, once: true});
    setTimeout(()=> view.removeEventListener('click', eat, true), 300);
  };
  view.addEventListener('pointerup', letGo);
  view.addEventListener('pointercancel', letGo);
  let wheelAt = 0;
  view.addEventListener('wheel', ev=>{
    const d = Math.abs(ev.deltaX) > Math.abs(ev.deltaY) ? ev.deltaX : (ev.shiftKey ? ev.deltaY : 0);
    if(!d) return;
    ev.preventDefault(); ev.stopPropagation();
    const now = performance.now();
    if(now - wheelAt < 350 || Math.abs(d) < 4) return;
    wheelAt = now;
    turnFigurePage(d > 0 ? 1 : -1);
  }, {passive: false});
}
/* Where the track stands, and which of the arrows can still be pressed.
   `moving` false places it at once — a menu that opens on page three
   does not slide there from page one. */
function showFigurePage(moving){
  const track = addFabFigures.querySelector('.figure-track');
  if(!track) return;
  const pages = track.children.length;
  if(!moving){ track.style.transition = 'none'; void track.offsetWidth; }
  track.style.transform = 'translateX(' + (-100 * figurePage) + '%)';
  if(!moving) requestAnimationFrame(()=>{ track.style.transition = ''; });
  [...track.children].forEach((g, i)=>{ g.inert = i !== figurePage; });
  const at = addFabFigures.querySelector('.figure-page-at');
  if(at) at.textContent = (figurePage + 1) + ' / ' + pages;
  addFabFigures.querySelectorAll('.figure-turn').forEach(b=>{
    const to = figurePage + Number(b.dataset.step);
    b.disabled = to < 0 || to >= pages;
  });
}
function turnFigurePage(step){
  const track = addFabFigures.querySelector('.figure-track');
  if(!track) return;
  const to = figurePage + step;
  if(to < 0 || to >= track.children.length) return;
  figurePage = to;
  showFigurePage(true);
}
/* The entry drawn with this template nearest the middle of the view:
   the menu shuts, the view goes to it, and it glows for a moment. */
function showTemplateWearer(t, quiet){
  const rect = svg.getBoundingClientRect();
  const mid = clientToWorld(rect.left + rect.width/2, rect.top + rect.height/2);
  let best = null, bestD = Infinity;
  nodes.forEach(n=>{
    const f = n.figure;
    if(!f || typeof f !== 'object' || f.d !== t.d) return;
    const d = Math.hypot(n.x + n.w/2 - mid.x, n.y + n.h/2 - mid.y);
    if(d < bestD){ bestD = d; best = n; }
  });
  if(!quiet){
    setSaveState('err', `“${t.name}” can’t be taken out: ${t.worn} ${t.worn === 1 ? 'entry is' : 'entries are'} drawn with it`);
    setTimeout(refreshSaveUI, 2600);
  }
  if(!best) return;
  closeAddFab();
  flyToNode(best.id);
  const g = qNode(`.node[data-id="${CSS.escape(best.id)}"]`);
  if(!g) return;
  g.classList.remove('beacon');
  void g.getBoundingClientRect();
  g.classList.add('beacon');
  clearTimeout(g.beaconTimer);
  g.beaconTimer = setTimeout(()=> g.classList.remove('beacon'), 1700);
}
function openFigureMenu(on){
  const open = on === undefined ? !addFab.classList.contains('figures') : on;
  if(open) buildFigureMenu();
  addFab.classList.toggle('figures', open);
  const btn = document.getElementById('addFabCustomize');
  if(btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
}
/* The "..." card (the owner's list of 29.11, evening): the special kinds,
   and the templates saved from entries, under Custom. Pressing one stands
   it in the column, or takes it out again; a template's name is changed
   by a double press on it, and its × lets it go. */
function openSpecialsMenu(on){
  const open = on === undefined ? !specialsOverlay.classList.contains('open') : on;
  /* The + menu stays up behind it (the owner's list of 1.12, evening),
     held as a card opened from it holds it, so what is picked here is
     seen arriving in the column and the menu is there when it shuts. */
  if(open){ buildSpecialsMenu(); closeToolbarMenus(); if(addFab.classList.contains('open')) addFab.classList.add('specials'); }
  else addFab.classList.remove('specials');
  specialsOverlay.classList.toggle('open', open);
  addFabMore.setAttribute('aria-expanded', open ? 'true' : 'false');
}
function buildSpecialsMenu(){
  addFabSpecials.textContent = '';
  const shown = addKindsShown();
  const card = document.createElement('div');
  card.className = 'add-fab-figures-card specials-card';
  addFabSpecials.appendChild(card);
  const head = text=>{
    const h = document.createElement('div');
    h.className = 'add-fab-figures-head';
    const name = document.createElement('span');
    name.textContent = text;
    h.appendChild(name);
    card.appendChild(h);
    return h;
  };
  /* `on` is whether it stands in the column, `flip` puts it there or
     takes it out: an ordinary kind's key says it was taken out. */
  const toggle = (b, on, flip)=>{
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.addEventListener('click', ev=>{
      ev.stopPropagation();
      if(b.querySelector('input')) return;
      flip();
      syncSpecialPicks();
      syncTemplatePicks();
      buildSpecialsMenu();
    });
  };
  /* No heading over the kinds (the owner's list of 1.12, evening): the
     window's title says what they are, and a lit one is in the column. */
  const grid = document.createElement('div');
  grid.className = 'add-fab-figures-grid specials-grid';
  card.appendChild(grid);
  NODE_STYLE_PICKS.filter(p=> !SHELVED[p.value]).forEach(p=>{
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'node-style-btn special-pick';
    b.dataset.value = p.value;
    b.title = p.label + ' — ' + p.hint;
    b.appendChild(nodeStyleIcon(p.value));
    const cap = document.createElement('span');
    cap.className = 'node-style-cap';
    cap.textContent = p.label;
    b.appendChild(cap);
    const on = kindShown(shown, p);
    toggle(b, on, ()=> setAddKindShown(kindKey(p), p.special ? !on : on));
    grid.appendChild(b);
  });
  if(SHELVED.template) return;
  /* The maker of an entry of one's own (52-templates.js) is the + at the
     right end of Custom's heading (the owner's list of 1.12, evening),
     not a big tile of its own. */
  const customHead = head('Custom');
  const make = makePlusButton('Make an entry of your own: its figure, colours, size and ports');
  make.classList.add('maker-open');
  make.addEventListener('click', ev=>{ ev.stopPropagation(); openMaker(); });
  customHead.appendChild(make);
  const list = nodeTemplates();
  const tgrid = document.createElement('div');
  tgrid.className = 'add-fab-figures-grid specials-grid';
  tgrid.hidden = !list.length;
  card.appendChild(tgrid);
  list.forEach(t=>{
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'node-style-btn special-pick tpl';
    b.dataset.template = t.id;
    b.title = t.name + ' — press to keep it in the menu, a double press to rename it, ✎ to change it';
    b.appendChild(templateIcon(t));
    const cap = document.createElement('span');
    cap.className = 'node-style-cap';
    cap.textContent = t.name;
    cap.setAttribute('translate', 'no');
    b.appendChild(cap);
    const x = document.createElement('span');
    x.className = 'tpl-drop';
    x.textContent = '✕';
    x.title = 'Forget this template';
    /* Asked first (the owner's list of 1.12, evening — "защита от дурака"):
       a template goes with everything about it, and Undo is the only way
       back. */
    x.addEventListener('click', ev=>{
      ev.stopPropagation();
      askConfirm('Forget “' + t.name + '”?', 'The template leaves the + menu and this window. Entries already made from it stay as they are.').then(yes=>{
        if(!yes) return;
        setAddKindShown('tpl:' + t.id, false); dropTemplate(t.id); buildSpecialsMenu();
      });
    });
    b.appendChild(x);
    const pen = document.createElement('span');
    pen.className = 'tpl-edit';
    pen.textContent = '✎';
    pen.title = 'Change it in the maker';
    pen.addEventListener('click', ev=>{ ev.stopPropagation(); openMaker(t.id); });
    b.appendChild(pen);
    b.addEventListener('dblclick', ev=>{
      ev.stopPropagation();
      const box = document.createElement('input');
      box.type = 'text'; box.className = 'tpl-name-field'; box.maxLength = 80;
      box.value = t.name;
      box.setAttribute('translate', 'no');
      cap.replaceWith(box);
      box.focus(); box.select();
      let done = false;
      const finish = keep=>{
        if(done) return;
        done = true;
        const name = box.value.trim();
        if(keep && name && name !== t.name) renameTemplate(t.id, name);
        buildSpecialsMenu();
      };
      box.addEventListener('keydown', e=>{
        e.stopPropagation();
        if(e.key === 'Enter') finish(true);
        else if(e.key === 'Escape') finish(false);
      });
      box.addEventListener('blur', ()=> finish(true));
      box.addEventListener('click', e=> e.stopPropagation());
    });
    toggle(b, shown.has('tpl:' + t.id), ()=> setAddKindShown('tpl:' + t.id, !shown.has('tpl:' + t.id)));
    tgrid.appendChild(b);
  });
  card.addEventListener('mousedown', ev=> ev.stopPropagation());
}
function openPresetMenu(kind){
  presetKind = kind;
  addFab.classList.toggle('presets', !!kind);
  addFabStyles.querySelectorAll('.add-fab-preset').forEach(g=> g.classList.toggle('on', g.dataset.kind === kind));
  if(kind) buildPresetMenu();
}
/* A kind's preset, laid out as the owner's sketch of 30.11 has it and
   made of what the drawer and the style bar already are: the border's
   colours and the ground as the drawer's rows of squares, each with its
   way back, and under them one bar — the border, the corners and the
   words' side as the style bar shows them, the face, the size, and one
   way back for all of it. A row a kind has no say in is not drawn. */
function buildPresetMenu(){
  const kind = presetKind;
  addFabPresets.textContent = '';
  if(!kind) return;
  const p = presetOptsFor(kind);
  const keys = PRESET_KINDS[kind];
  const card = document.createElement('div');
  card.className = 'add-fab-figures-card preset-card';
  addFabPresets.appendChild(card);
  const head = document.createElement('div');
  head.className = 'add-fab-figures-head';
  head.textContent = (NODE_STYLE_PICKS.find(x=> x.value === kind) || {label: kind}).label + ' — new entries start as';
  card.appendChild(head);
  const set = (key, value)=>{ setPresetField(kind, key, value); buildPresetMenu(); };
  const back = (key, title)=>{
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'hex-reset preset-reset';
    b.textContent = '⟲';
    b.title = title;
    b.disabled = p[key] === undefined;
    b.addEventListener('click', ev=>{ ev.stopPropagation(); set(key, undefined); });
    return b;
  };
  /* The colours: a square for each, pressed to change it (emptied, it
     goes), and the dashed square after them that adds one. */
  const colours = document.createElement('div');
  colours.className = 'preset-colours';
  const strip = (key, label, fallback)=>{
    const col = document.createElement('div');
    col.className = 'preset-row preset-col';
    col.dataset.key = key;
    const l = document.createElement('span');
    l.className = 'preset-label';
    l.textContent = label;
    col.appendChild(l);
    const line = document.createElement('div');
    line.className = 'field-with-reset';
    const sw = document.createElement('div');
    sw.className = 'swatch-strip';
    const parts = (p[key] || []).slice();
    parts.forEach((c, i)=>{
      const chip = document.createElement('span');
      chip.className = 'swatch-chip swatch-pick';
      chip.style.background = c;
      chip.title = c + '; press to change, empty to remove';
      chip.addEventListener('click', ev=>{
        ev.stopPropagation();
        openHexBox(chip, {value: c, placeholder: c, swatch: c, onCommit: v=>{
          const next = parts.slice();
          if(v) next[i] = v.toLowerCase(); else next.splice(i, 1);
          set(key, next.length ? next : undefined);
        }});
      });
      sw.appendChild(chip);
    });
    const add = document.createElement('span');
    const fb = !parts.length ? fallback : null;
    add.className = 'swatch-chip swatch-pick ' + (fb ? 'inherited' : 'swatch-blank');
    if(fb) add.style.background = fb;
    add.title = parts.length ? 'Add another colour' : fb ? `${fb} — the default; press to set one` : 'No colour set; press to set one';
    add.addEventListener('click', ev=>{
      ev.stopPropagation();
      openHexBox(add, {value: '', placeholder: fb || '#20242b', swatch: fb, onCommit: v=>{
        if(v) set(key, parts.concat([v.toLowerCase()]).slice(0, 4));
      }});
    });
    sw.appendChild(add);
    line.appendChild(sw);
    line.appendChild(back(key, 'Back to the default'));
    col.appendChild(line);
    colours.appendChild(col);
  };
  if(keys.includes('colors')) strip('colors', 'Border colors', DEFAULT_NODE_COLOR);
  if(keys.includes('bg')) strip('bg', 'Fill', null);
  if(colours.childNodes.length) card.appendChild(colours);
  /* The bar. Its menus open as the style bar's do, one at a time. */
  const bar = document.createElement('div');
  bar.className = 'style-bar preset-bar';
  const drop = (key, list, cur, valueOf, name)=>{
    const row = document.createElement('div');
    row.className = 'style-bar-group style-bar-drop preset-row';
    row.dataset.key = key;
    const face = document.createElement('button');
    face.type = 'button';
    face.className = 'style-bar-drop-face';
    const lit = list.find(x=> x[0] === cur) || list[0];
    face.innerHTML = lit[1].startsWith('<svg') ? lit[1] : '';
    if(!lit[1].startsWith('<svg')) face.textContent = lit[1];
    face.title = name + ': ' + lit[2];
    const opts = document.createElement('div');
    opts.className = 'style-bar-drop-list';
    list.forEach(([v, glyph, title])=>{
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.value = v;
      if(glyph.startsWith('<svg')) b.innerHTML = glyph; else b.textContent = glyph;
      b.title = title;
      b.classList.toggle('on', v === cur);
      b.addEventListener('click', ev=>{ ev.stopPropagation(); set(key, valueOf(v)); });
      opts.appendChild(b);
    });
    face.addEventListener('click', ev=>{
      ev.stopPropagation();
      const open = !row.classList.contains('open');
      bar.querySelectorAll('.style-bar-drop.open').forEach(r=> r.classList.remove('open'));
      row.classList.toggle('open', open);
    });
    row.append(face, opts);
    bar.appendChild(row);
  };
  if(keys.includes('border')) drop('border', STYLE_BAR_BORDERS, p.border || 'solid', v=> v === 'solid' ? undefined : v, 'Border');
  if(keys.includes('square')){
    const row = document.createElement('div');
    row.className = 'style-bar-group preset-row';
    row.dataset.key = 'square';
    const [v, glyph, title] = STYLE_BAR_CORNERS[0];
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.value = v;
    b.innerHTML = glyph;
    b.title = title;
    b.classList.toggle('on', p.square === false);
    b.addEventListener('click', ev=>{ ev.stopPropagation(); set('square', p.square === false ? undefined : false); });
    row.appendChild(b);
    bar.appendChild(row);
  }
  if(keys.includes('align')) drop('align', STYLE_BAR_ALIGN, p.align || 'center', v=> v === 'center' ? undefined : v, 'Text alignment');
  /* The face and the size as the text's own toolbar has them (the
     owner's word on the card, 30.11): the face's name with its caret,
     the size in a box as wide as a number, the same list dropping from
     each — and ⟲ beside the size. The colours have one each; the face,
     border, corners and alignment are put back by picking the default
     in their own lists. */
  if(keys.includes('font') || keys.includes('fontSize')){
    const row = document.createElement('div');
    row.className = 'style-bar-group preset-row preset-face mini-toolbar';
    row.dataset.key = 'font';
    if(keys.includes('font')){
      const cur = p.font || FONT_OPTIONS[0].key;
      const face = document.createElement('button');
      face.type = 'button';
      face.className = 'tb-face-btn';
      face.title = 'The face';
      const f = fontOptions().find(x=> x.key === cur) || FONT_OPTIONS[0];
      face.innerHTML = '<span class="tb-face-name" translate="no"></span>' + CARET_SVG;
      face.firstChild.textContent = faceName(f);
      face.firstChild.style.fontFamily = fontFamilyFor(f.key);
      face.addEventListener('click', ev=>{
        ev.stopPropagation();
        openTbDrop(face, fontOptions().map(o=>({
          value: o.key, translate: false,
          html: `<span style="font-family:${escapeHtml(fontFamilyFor(o.key))}">${escapeHtml(faceName(o))}</span>`
        })), cur, v=> set('font', v === FONT_OPTIONS[0].key ? undefined : v));
      });
      row.appendChild(face);
    }
    if(keys.includes('fontSize')){
      const size = document.createElement('input');
      size.type = 'text';
      size.className = 'tb-size-field';
      size.readOnly = true;
      size.inputMode = 'decimal';
      size.maxLength = 5;
      size.spellcheck = false;
      size.setAttribute('translate', 'no');
      size.value = String(p.fontSize || NODE_FS);
      size.title = 'Size — pick one, or double-click to type your own';
      const take = v=>{
        const n = parseFloat(String(v).replace(',', '.'));
        if(isFinite(n) && n >= 6 && n <= 96) set('fontSize', n === NODE_FS ? undefined : Math.round(n * 10) / 10);
        else size.value = String(p.fontSize || NODE_FS);
      };
      size.addEventListener('click', ev=>{
        ev.stopPropagation();
        if(!size.readOnly) return;
        openTbDrop(size, TB_SIZES.map(v=>({value: String(v), html: String(v), translate: false})),
          String(p.fontSize || NODE_FS), take);
      });
      size.addEventListener('dblclick', ev=>{
        ev.stopPropagation(); closeTbDrop();
        size.readOnly = false; size.focus(); size.select();
      });
      size.addEventListener('keydown', ev=>{
        ev.stopPropagation();
        if(size.readOnly) return;
        if(ev.key === 'Enter'){ ev.preventDefault(); size.readOnly = true; take(size.value); }
        else if(ev.key === 'Escape'){ ev.preventDefault(); size.readOnly = true; size.value = String(p.fontSize || NODE_FS); }
      });
      size.addEventListener('blur', ()=>{ if(!size.readOnly){ size.readOnly = true; take(size.value); } });
      row.appendChild(size);
    }
    /* ⟲ beside the size gives the size back, as it does in the text's
       own toolbar (the owner's word, 30.11 evening); the face is put back
       by picking the default in its list. */
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'hex-reset tb-size-reset preset-reset';
    back.textContent = '⟲';
    back.title = 'Back to the default size';
    back.disabled = p.fontSize === undefined;
    back.addEventListener('click', ev=>{ ev.stopPropagation(); set('fontSize', undefined); });
    row.appendChild(back);
    bar.appendChild(row);
  }

  card.appendChild(bar);
  /* Default's look, taken from here into the maker as a custom entry of
     its own (the owner's list of 4.12). */
  if(kind === 'rect' && typeof openMaker === 'function'){
    const mk = document.createElement('button');
    mk.type = 'button';
    mk.className = 'editor-btn preset-to-custom';
    mk.textContent = 'Make a custom entry of this';
    mk.title = 'Open the maker with this look, to save it as a custom entry';
    mk.addEventListener('click', ev=>{
      ev.stopPropagation();
      const look = presetOptsFor('rect');
      openPresetMenu(null);
      closeAddFab();
      openMaker(null, look);
    });
    card.appendChild(mk);
  }
  card.addEventListener('click', ()=> bar.querySelectorAll('.style-bar-drop.open').forEach(r=> r.classList.remove('open')));
  card.addEventListener('mousedown', ev=> ev.stopPropagation());
  seatPresetCard();
}
/* The card stands level with the button whose gear opened it, its middle
   on that button's middle, and only as far from that as the screen's
   edges make it (the owner's list of 22.11, night). It stood at the foot
   of the column for every kind, so the card for the top button opened a
   whole column away from it. It is to the left of the column, so it
   covers none of the column's buttons whatever its height. */
function seatPresetCard(){
  const gear = presetKind && addFabStyles.querySelector('.add-fab-preset.on');
  if(!gear) return;
  const row = gear.closest('.add-fab-row') || gear;
  const fab = addFab.getBoundingClientRect(), at = row.getBoundingClientRect();
  const h = addFabPresets.offsetHeight, room = window.innerHeight;
  const top = Math.max(8, Math.min(room - h - 8, at.top + at.height / 2 - h / 2));
  addFabPresets.style.bottom = 'auto';
  addFabPresets.style.top = (top - fab.top).toFixed(1) + 'px';
  addFabPresets.style.transformOrigin = 'right center';
}
/* An entry drawn as a figure, put down as Default puts one. */
function addEntryOfFigure(fig, at){
  if(readOnlyView) return null;
  const id = newEntryId(new Set(workingNodes.map(it=> idOf(it))));
  const spot = at || emptySpotNearCentre(undefined);
  // A figure is a Default entry of another shape, and starts as Default's preset says.
  applyEdit(()=> workingNodes.push(newEntry({id, label: ''}, Object.assign(presetOptsFor('rect'), {pos: [spot.x, spot.y], figure: fig}))));
  selectNode(id);
  openNodeEditor(id);
  return id;
}
/* An SVG made into a figure template, which only the one editing does
   (moved here from 34-add-node.js in the fourth review, 14.12). */
function figureTemplateOfSvg(text, name){
  const SVG = 'http://www.w3.org/2000/svg';
  let doc;
  try{ doc = new DOMParser().parseFromString(text, 'image/svg+xml'); }catch(e){ return null; }
  const root = doc && doc.documentElement;
  if(!root || root.localName !== 'svg' || doc.querySelector('parsererror')) return null;
  const host = document.createElementNS(SVG, 'svg');
  host.setAttribute('style', 'position:absolute;left:-9999px;top:0;width:10px;height:10px;visibility:hidden;');
  const copy = (from, to)=>{
    Array.from(from.children).forEach(c=>{
      const tag = c.localName;
      let made = null;
      if(tag === 'g' || tag === 'svg') made = document.createElementNS(SVG, 'g');
      else if(FIGURE_SVG_TAGS.includes(tag)) made = document.createElementNS(SVG, tag);
      if(!made) return;
      FIGURE_SVG_ATTRS.forEach(a=>{
        const v = c.getAttribute(a);
        if(v != null && v.length < 20000) made.setAttribute(a, v);
      });
      if(tag === 'svg'){
        const x = parseFloat(c.getAttribute('x')) || 0, y = parseFloat(c.getAttribute('y')) || 0;
        made.removeAttribute('x'); made.removeAttribute('y');
        if(x || y) made.setAttribute('transform', `translate(${x},${y})`);
      }
      to.appendChild(made);
      if(tag === 'g' || tag === 'svg') copy(c, made);
    });
  };
  copy(root, host);
  document.body.appendChild(host);
  const runs = [];
  try{
    const hostM = host.getScreenCTM();
    const inv = hostM ? hostM.inverse() : null;
    host.querySelectorAll(FIGURE_SVG_TAGS.join(',')).forEach(el=>{
      let len = 0;
      try{ len = el.getTotalLength(); }catch(e){ return; }
      if(!(len > 0)) return;
      const elM = el.getScreenCTM();
      const m = (elM && inv) ? inv.multiply(elM) : null;
      const steps = Math.min(600, Math.max(24, Math.round(len / 2)));
      const step = len / steps;
      let run = [], prev = null;
      for(let i = 0; i <= steps; i++){
        let p = el.getPointAtLength(Math.min(len, i * step));
        if(m) p = p.matrixTransform(m);
        /* A jump much longer than a step is the pen lifted: a new run. */
        if(prev && Math.hypot(p.x - prev.x, p.y - prev.y) > step * 4){
          if(run.length >= 2) runs.push(run);
          run = [];
        }
        run.push({x: p.x, y: p.y});
        prev = p;
      }
      if(run.length >= 2) runs.push(run);
    });
  } finally {
    host.remove();
  }
  if(!runs.length) return null;
  const all = runs.flat();
  const x0 = Math.min(...all.map(p=> p.x)), x1 = Math.max(...all.map(p=> p.x));
  const y0 = Math.min(...all.map(p=> p.y)), y1 = Math.max(...all.map(p=> p.y));
  if(!(x1 - x0 > 0) || !(y1 - y0 > 0)) return null;
  const area = r=> Math.abs(r.reduce((s, p, i)=>{ const q = r[(i + 1) % r.length]; return s + p.x * q.y - q.x * p.y; }, 0)) / 2;
  runs.sort((a, b)=> area(b) - area(a));
  if(area(runs[0]) <= 0) return null;
  const num = v=> String(Math.round(v * 10) / 10);
  /* Points closer together than a tenth of a unit say nothing more, and
     nor does a point on the straight line between its neighbours: a
     rectangle sampled every two pixels is four corners. */
  const d = runs.map((r, k)=>{
    const out = [];
    simplifyRun(r.map(p=> ({x: (p.x - x0) / (x1 - x0) * 100, y: (p.y - y0) / (y1 - y0) * 100})), 0.15).forEach(p=>{
      const q = {x: num(p.x), y: num(p.y)};
      const last = out[out.length - 1];
      if(!last || last.x !== q.x || last.y !== q.y) out.push(q);
    });
    return 'M' + out.map(q=> q.x + ' ' + q.y).join(' L') + (k === 0 ? ' Z' : '');
  }).join(' ');
  if(!parseFigurePath(d)) return null;
  return {name: String(name || 'Template').replace(/\.svg$/i, '').trim().slice(0, 60) || 'Template', d,
          ar: figureAspectOf((x1 - x0) / (y1 - y0))};
}
/* Ramer–Douglas–Peucker: the fewest of a run's points that keep it within
   `tol` of where it was. */
function simplifyRun(pts, tol){
  if(pts.length < 3) return pts;
  const keep = new Array(pts.length).fill(false);
  keep[0] = keep[pts.length - 1] = true;
  const stack = [[0, pts.length - 1]];
  while(stack.length){
    const [i, j] = stack.pop();
    const a = pts[i], b = pts[j];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    let far = -1, at = -1;
    for(let k = i + 1; k < j; k++){
      const p = pts[k];
      const dist = len ? Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / len
                       : Math.hypot(p.x - a.x, p.y - a.y);
      if(dist > far){ far = dist; at = k; }
    }
    if(far > tol){ keep[at] = true; stack.push([i, at], [at, j]); }
  }
  return pts.filter((p, k)=> keep[k]);
}
