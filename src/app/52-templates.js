/* =========================================================================
   ENTRIES OF THE OWNER'S OWN MAKING, AND PORTS FIXED BY HAND
   -------------------------------------------------------------------------
   The owner's list of 25.11. Save as template, in the menu a right click
   or a held finger opens on one entry, keeps that entry's look and size
   under a name (SETTINGS.nodeTemplates; templateLookOf, 21-edit-model.js),
   and the + menu offers it beside the kinds it always had. Ports, in the
   same menu, fixes how many ports each side has (opts.ports) — a fibre
   splitter's one in on the left and four out on the right — and the
   router seats connectors only there (resolvePorts, 09-bends-ports.js).
   A template keeps its ports, so a splitter is made once and put down
   as often as wanted. On the site it is part of the editor's file
   (LAZY_PARTS).
   ========================================================================= */
const portsMenu = document.createElement('div');
portsMenu.className = 'bg-menu ports-menu';
portsMenu.id = 'portsMenu';
portsMenu.hidden = true;
portsMenu.setAttribute('role', 'dialog');
portsMenu.setAttribute('aria-label', 'Ports');
function setPorts(id, ports){
  applyEdit(()=>{
    const w = workingEntry(id);
    if(!w) return;
    const opts = entryOpts(w.entry);
    const clean = cleanPorts(ports);
    if(clean) opts.ports = clean; else delete opts.ports;
    putEntry(w.index, w.entry, opts);
  });
}
function buildPortsMenu(id){
  const w = workingEntry(id);
  const now = (w && cleanPorts(optsOf(w.entry) && optsOf(w.entry).ports)) || null;
  portsMenu.textContent = '';
  const head = document.createElement('div');
  head.className = 'bg-menu-head';
  head.textContent = 'Ports';
  portsMenu.appendChild(head);
  const fields = {};
  [['top', 'Top'], ['right', 'Right'], ['bottom', 'Bottom'], ['left', 'Left']].forEach(([k, label])=>{
    const r = document.createElement('div');
    r.className = 'bg-menu-row';
    const l = document.createElement('span');
    l.className = 'bg-menu-label';
    l.textContent = label;
    r.appendChild(l);
    const box = document.createElement('input');
    box.type = 'number'; box.min = '0'; box.max = String(PORTS_MAX); box.step = '1';
    box.className = 'ports-count'; box.dataset.side = k;
    box.value = now ? String(now[k] || 0) : '';
    box.placeholder = 'any';
    fields[k] = box;
    box.addEventListener('change', ()=>{
      /* The first count given fixes the rest at none: a side left empty
         has no ports once any side has some. */
      const next = {};
      PORT_SIDES.forEach(s=>{ next[s] = +fields[s].value || 0; });
      setPorts(id, next);
      buildPortsMenu(id);
    });
    box.addEventListener('keydown', ev=>{ if(ev.key === 'Enter') box.blur(); ev.stopPropagation(); });
    r.appendChild(box);
    portsMenu.appendChild(r);
  });
  const any = document.createElement('button');
  any.type = 'button'; any.className = 'ports-any';
  any.textContent = 'Anywhere';
  any.title = 'Connectors meet it anywhere along its sides again';
  any.disabled = !now;
  any.addEventListener('click', ev=>{ ev.stopPropagation(); setPorts(id, null); buildPortsMenu(id); });
  portsMenu.appendChild(any);
}
/* Only on an entry that has them (the owner's list of 30.11, evening):
   ports are part of what a custom entry is made as, in the maker below,
   and an entry made without them is not given them afterwards. */
function openPortsMenu(x, y, id){
  const pn = nodes.get(id);
  if(readOnlyView || !switchable(pn) || !pn.ports) return;
  buildPortsMenu(id);
  portsMenu.hidden = false;
  const host = document.querySelector('.app > .main').getBoundingClientRect();
  const w = portsMenu.offsetWidth, h = portsMenu.offsetHeight;
  let left = x - host.left + 2, top = y - host.top + 2;
  if(left + w > host.width - 4) left = x - host.left - w - 2;
  if(top + h > host.height - 4) top = y - host.top - h - 2;
  portsMenu.style.left = Math.max(4, left) + 'px';
  portsMenu.style.top = Math.max(4, top) + 'px';
}
function closePortsMenu(){ portsMenu.hidden = true; }
portsMenu.addEventListener('mousedown', ev=> ev.stopPropagation());
portsMenu.addEventListener('click', ev=> ev.stopPropagation());
document.addEventListener('pointerdown', ev=>{
  if(portsMenu.hidden || portsMenu.contains(ev.target)) return;
  closePortsMenu();
}, true);
document.addEventListener('keydown', ev=>{ if(ev.key === 'Escape' && !portsMenu.hidden) closePortsMenu(); });
(document.querySelector('.app > .main') || document.body).appendChild(portsMenu);

/* ---- Templates ---- */
function nodeTemplates(){ return cleanNodeTemplates(SETTINGS.nodeTemplates); }
function saveAsTemplate(id){
  const w = workingEntry(id);
  const n = nodes.get(id);
  if(!w || !n || readOnlyView) return;
  const look = templateLookOf(entryOpts(w.entry));
  /* The size it is drawn at, so the copies come out as big as this one. */
  if(!look.size) look.size = [Math.round(n.w), Math.round(n.h)];
  const list = nodeTemplates();
  const taken = new Set(list.map(t=> t.id));
  let k = list.length + 1;
  while(taken.has('tpl' + k)) k++;
  /* Named Custom and the number it was made as (the owner's list of
     29.11, evening), until it is given a name in the "..." card. */
  const name = 'Custom ' + k;
  applyEdit(()=>{ SETTINGS.nodeTemplates = list.concat([{id: 'tpl' + k, name, opts: look}]); });
  flashStatus(`Saved as a template: “${name}” — it is under ... in the + menu`);
}
function renameTemplate(tid, name){
  const list = nodeTemplates().map(t=> t.id === tid ? Object.assign({}, t, {name: name.slice(0, 80)}) : t);
  applyEdit(()=>{ SETTINGS.nodeTemplates = list; });
  syncTemplatePicks();
}
function dropTemplate(tid){
  const list = nodeTemplates().filter(t=> t.id !== tid);
  applyEdit(()=>{ if(list.length) SETTINGS.nodeTemplates = list; else delete SETTINGS.nodeTemplates; });
  syncTemplatePicks();
}
function addFromTemplate(t, at){
  if(readOnlyView) return null;
  const id = newEntryId(new Set(workingNodes.map(it=> idOf(it))));
  const spot = at || emptySpotNearCentre(undefined);
  applyEdit(()=> workingNodes.push(newEntry({id, label: ''}, Object.assign(JSON.parse(JSON.stringify(t.opts || {})), {pos: [spot.x, spot.y]}))));
  selectNode(id);
  openNodeEditor(id);
  return id;
}
/* A template drawn by the chart's own drawing (the owner's list of 30.11,
   evening: its button is to look exactly as the entry is drawn), into an
   <svg> of its own, at the size `fit` asks and the proportion it has. It
   is an entry nobody can point at, so nothing in it answers a press. */
let entryPreviewSeq = 0;
function entryPreviewSvg(opts, fit){
  const id = 'tpl-preview-' + (++entryPreviewSeq);
  const look = JSON.parse(JSON.stringify(opts || {}));
  /* With no size of its own, an entry is as small as its words, and a
     template has none: drawn so, the plain box was a square ten units
     wide (the owner's list of 15.12, evening). It is shown at the size the
     maker offers instead, a box of 120 by 48; one drawn as a figure keeps
     the proportion its figure has, grown to stand as large, so that its
     border is drawn at the weight the box's is. */
  const draw = ()=>{
    const n = entryModelOf([id, '', undefined, undefined, undefined, undefined, Object.assign(look, {pos: [0, 0]})]);
    n.x = 0; n.y = 0;
    let got = null;
    try { got = renderNodes({preview: n}); } catch(e){ got = null; }
    return {n, got};
  };
  let made = null;
  if(!Array.isArray(look.size)){
    if(look.figure){
      made = draw();
      const w = made.n.w, h = made.n.h;
      if(w > 0 && h > 0){ const k = Math.min(120 / w, 60 / h); look.size = [round2(w * k), round2(h * k)]; made = null; }
    } else look.size = [120, 48];
  }
  const {n, got} = made || draw();
  const out = el('svg', {class: 'entry-preview', 'aria-hidden': 'true', preserveAspectRatio: 'xMidYMid meet'});
  const pad = 6;
  out.setAttribute('viewBox', `${-pad} ${-pad} ${(n.w || 40) + pad*2} ${(n.h || 30) + pad*2}`);
  if(fit){ out.setAttribute('width', fit.w); out.setAttribute('height', fit.h); }
  if(got){
    const defs = el('defs', {}, out);
    got.defs.forEach(d=> defs.appendChild(d));
    got.pieces.forEach(p=> out.appendChild(p));
    /* Framed on what was drawn, not on the entry's box: a figure that
       keeps its proportion, or grows round its words, stands off the box
       it was given, and the stage showed it off centre and squeezed (the
       owner's list of 15.12, evening). Measured where the page lays it
       out, unseen, since a drawing nobody has placed has no extent. */
    const probe = el('svg', {width: 1, height: 1, style: 'position:absolute;left:-9999px;top:0;visibility:hidden'});
    probe.appendChild(out);
    document.body.appendChild(probe);
    let box = null;
    try { box = out.getBBox(); } catch(e){ box = null; }
    probe.remove();
    if(box && box.width > 0 && box.height > 0){
      out.setAttribute('viewBox', [box.x - pad, box.y - pad, box.width + pad*2, box.height + pad*2].map(round2).join(' '));
    }
  }
  return out;
}

/* ---- The maker ----
   The owner's list of 30.11, evening: Custom..., always in the specials'
   window, opens a window that makes an entry of one's own, laid out as
   Windows' private character editor is — what is being made on top, as
   it will be drawn, and what it is made of under it, ports included. Saved,
   it is a template among the specials and stands in the + column. */
const makerOverlay = document.createElement('div');
makerOverlay.className = 'about-overlay maker-overlay';
makerOverlay.id = 'makerOverlay';
const makerSheet = document.createElement('div');
makerSheet.className = 'about-card maker-sheet';
makerOverlay.appendChild(makerSheet);
makerOverlay.addEventListener('click', ev=>{ if(ev.target === makerOverlay) closeMaker(); });
makerOverlay.addEventListener('mousedown', ev=> ev.stopPropagation());
{
  const home = document.getElementById('aboutOverlay');
  (home ? home.parentNode : document.body).appendChild(makerOverlay);
}
document.addEventListener('keydown', ev=>{
  if(ev.key === 'Escape' && makerOverlay.classList.contains('open')){ ev.stopPropagation(); closeMaker(); }
}, true);
const MAKER_SIZE = [120, 48];
const MAKER_COLOURS_MAX = 4;
let makerDraft = null;
/* `seed`, with no template, is a look to start the new one from: the
   Default preset's, from its card (the owner's list of 4.12). */
function openMaker(tid, seed){
  if(readOnlyView) return;
  const t = tid ? nodeTemplates().find(x=> x.id === tid) : null;
  const look = JSON.parse(JSON.stringify(t ? (t.opts || {}) : (seed || {})));
  /* No size unless one is asked for (the Size switch below): such an
     entry starts as small as Default does and grows with its words. */
  makerDraft = {id: t ? t.id : null, name: t ? t.name : '', opts: look};
  buildMaker();
  makerOverlay.classList.add('open');
  const name = makerSheet.querySelector('.maker-name');
  if(name && !t) name.focus();
}
function closeMaker(){
  closeBarDrop();
  makerOverlay.classList.remove('open');
  makerDraft = null;
}
function makerSet(k, v){
  if(!makerDraft) return;
  if(v === undefined || v === null) delete makerDraft.opts[k]; else makerDraft.opts[k] = v;
  syncMakerPreview();
}
function syncMakerPreview(){
  const stage = makerSheet.querySelector('.maker-stage');
  if(!stage || !makerDraft) return;
  stage.textContent = '';
  stage.appendChild(entryPreviewSvg(makerDraft.opts));
}
function saveMaker(){
  const d = makerDraft;
  if(!d) return;
  const look = templateLookOf(d.opts);
  const list = nodeTemplates();
  let id = d.id, name = d.name.trim();
  if(id && list.some(t=> t.id === id)){
    applyEdit(()=>{ SETTINGS.nodeTemplates = list.map(t=> t.id === id ? {id, name: (name || t.name).slice(0, 80), opts: look} : t); });
  } else {
    const taken = new Set(list.map(t=> t.id));
    let k = list.length + 1;
    while(taken.has('tpl' + k)) k++;
    id = 'tpl' + k;
    if(!name) name = 'Custom ' + k;
    applyEdit(()=>{ SETTINGS.nodeTemplates = list.concat([{id, name: name.slice(0, 80), opts: look}]); });
    setAddKindShown('tpl:' + id, true);
  }
  closeMaker();
  syncTemplatePicks();
  if(typeof specialsOverlay !== 'undefined' && specialsOverlay.classList.contains('open')) buildSpecialsMenu();
  flashStatus(`Saved: “${name || 'Custom'}” — it is among the special entries and in the + menu`);
}
function buildMaker(){
  const d = makerDraft;
  makerSheet.textContent = '';
  const head = document.createElement('div');
  head.className = 'detail-head';
  head.style.borderBottom = '1px solid var(--line)';
  const h = document.createElement('h2');
  h.className = 'head-type';
  h.textContent = d.id ? 'Edit a custom entry' : 'Make a custom entry';
  const x = document.createElement('button');
  x.className = 'detail-close';
  x.setAttribute('aria-label', 'Close');
  x.textContent = '✕';
  x.addEventListener('click', ()=> closeMaker());
  head.append(h, x);
  const stage = document.createElement('div');
  stage.className = 'maker-stage';
  const body = document.createElement('div');
  body.className = 'maker-fields';
  makerSheet.append(head, stage, body);
  const row = label=>{
    const r = document.createElement('div');
    r.className = 'bg-menu-row maker-row';
    const l = document.createElement('span');
    l.className = 'bg-menu-label';
    l.textContent = label;
    r.appendChild(l);
    body.appendChild(r);
    return r;
  };
  const number = (r, value, min, max, put, cls)=>{
    const box = document.createElement('input');
    box.type = 'number'; box.min = String(min); box.max = String(max); box.step = '1';
    box.className = 'maker-num' + (cls ? ' ' + cls : '');
    box.value = String(value);
    box.addEventListener('input', ()=>{
      const v = Math.round(+box.value);
      if(Number.isFinite(v) && v >= min && v <= max) put(v);
    });
    box.addEventListener('keydown', ev=>{ if(ev.key === 'Enter') box.blur(); ev.stopPropagation(); });
    r.appendChild(box);
    return box;
  };
  // Its name, under its button.
  const nr = row('Name');
  const name = document.createElement('input');
  name.type = 'text'; name.className = 'maker-name'; name.maxLength = 80;
  name.value = d.name; name.placeholder = 'Custom';
  name.setAttribute('translate', 'no');
  name.addEventListener('input', ()=>{ d.name = name.value; });
  name.addEventListener('keydown', ev=>{ ev.stopPropagation(); if(ev.key === 'Enter') saveMaker(); });
  nr.appendChild(name);
  /* The figure it is drawn as, a box or one of the flowchart's, picked
     by its picture as the add menu's figures are (the owner's list of
     1.12: shapes are shown, not named). */
  const fr = row('Figure');
  const grid = document.createElement('div');
  grid.className = 'maker-figures';
  const fig = d.opts.figure;
  const curFig = typeof fig === 'string' && isBuiltinFigure(fig) ? fig : '';
  const curD = fig && typeof fig === 'object' ? fig.d : null;
  /* …and after them the chart's own shapes, the ones My shapes in the
     figure card offers (the owner's list of 1.12, evening). */
  const mine = figureTemplatesOffered().map(t=> ({
    value: Object.assign({name: t.name, d: t.d}, t.ar ? {ar: t.ar} : {}), label: t.name, icon: t, mine: true,
  }));
  [{value: '', label: 'Box'}].concat(figurePicks(), mine).forEach(p=>{
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'maker-figure' + (p.mine ? ' mine' : '');
    if(!p.mine) b.dataset.value = p.value;
    b.title = p.label;
    if(p.mine) b.setAttribute('translate', 'no');
    b.appendChild(figureIcon(p.mine ? p.icon : (p.value || 'process')));
    b.classList.toggle('on', p.mine ? p.value.d === curD : (!curD && p.value === curFig));
    b.addEventListener('click', ev=>{
      ev.stopPropagation();
      grid.querySelectorAll('.maker-figure.on').forEach(x=> x.classList.remove('on'));
      b.classList.add('on');
      makerSet('figure', p.value || undefined);
    });
    grid.appendChild(b);
  });
  fr.appendChild(grid);
  /* Its colours, as an entry's are set: a square for each, pressed to
     change it and emptied to take it out, and a dashed square to add one. */
  const colours = (label, key, blankTitle)=>{
    const r = row(label);
    const strip = document.createElement('div');
    strip.className = 'swatch-strip maker-swatches';
    strip.dataset.key = key;
    r.appendChild(strip);
    const paint = ()=>{
      strip.textContent = '';
      const list = Array.isArray(d.opts[key]) ? d.opts[key].slice() : [];
      list.forEach((c, i)=>{
        const chip = document.createElement('span');
        chip.className = 'swatch-chip swatch-pick';
        chip.style.background = c;
        chip.title = c + '; press to change, empty to remove';
        chip.addEventListener('click', ev=>{
          ev.stopPropagation();
          openHexBox(chip, {value: c, placeholder: c, swatch: c, onCommit: v=>{
            const next = list.slice();
            if(v) next[i] = v.toLowerCase(); else next.splice(i, 1);
            makerSet(key, next.length ? next : undefined);
            paint();
          }});
        });
        strip.appendChild(chip);
      });
      if(list.length < MAKER_COLOURS_MAX){
        const add = document.createElement('span');
        add.className = 'swatch-chip swatch-pick swatch-blank';
        add.title = blankTitle;
        add.addEventListener('click', ev=>{
          ev.stopPropagation();
          const last = list[list.length - 1];
          openHexBox(add, {value: '', placeholder: last || '#ffffff', swatch: last, onCommit: v=>{
            if(v){ makerSet(key, list.concat([v.toLowerCase()])); paint(); }
          }});
        });
        strip.appendChild(add);
      }
    };
    paint();
  };
  colours('Border', 'colors', 'Add a colour to the border');
  colours('Fill', 'bg', 'Add a colour to the fill');
  /* How its outline is drawn, and its corners, as the style bar has
     them: the border a menu of its pictures, the corners one button,
     lit for rounded. No words (the owner's list of 1.12). The size has
     a switch of its own, below. */
  const lr = row('Outline');
  const bar = document.createElement('div');
  bar.className = 'style-bar preset-bar maker-bar';
  lr.appendChild(bar);
  /* The border's menu is the bar's own list, dropped over the page
     (openBarDrop), so the sheet's scrolling box does not cut it short. */
  const brow = document.createElement('div');
  brow.className = 'style-bar-group style-bar-drop maker-border';
  const bface = document.createElement('button');
  bface.type = 'button';
  bface.className = 'style-bar-drop-face';
  const showBorder = ()=>{
    const cur = BORDER_STYLES[d.opts.border] ? d.opts.border : 'solid';
    const lit = STYLE_BAR_BORDERS.find(x=> x[0] === cur) || STYLE_BAR_BORDERS[0];
    if(lit[1].startsWith('<svg')) bface.innerHTML = lit[1]; else bface.textContent = lit[1];
    bface.title = 'Border: ' + lit[2];
    return cur;
  };
  bface.addEventListener('click', ev=>{
    ev.stopPropagation();
    openBarDrop(bface, STYLE_BAR_BORDERS, showBorder(), v=>{ makerSet('border', v === 'solid' ? undefined : v); showBorder(); });
  });
  brow.appendChild(bface);
  bar.appendChild(brow);
  showBorder();
  const crow = document.createElement('div');
  crow.className = 'style-bar-group maker-corners';
  const [cv, cglyph, ctitle] = STYLE_BAR_CORNERS[0];
  const cb = document.createElement('button');
  cb.type = 'button';
  cb.dataset.value = cv;
  cb.innerHTML = cglyph;
  cb.title = ctitle;
  cb.classList.toggle('on', d.opts.square === false);
  cb.addEventListener('click', ev=>{
    ev.stopPropagation();
    const round = d.opts.square !== false;
    makerSet('square', round ? false : undefined);
    cb.classList.toggle('on', round);
  });
  crow.appendChild(cb);
  bar.appendChild(crow);
  /* A section behind a switch, as the drawer's multi-language tabs are
     (the owner's list of 4.12): off, it is not asked and the entry does
     what Default does; on, its fields stand under it. */
  const section = (caption, on, flip)=>{
    const wrap = document.createElement('label');
    wrap.className = 'checkbox-field-row maker-switch';
    const sw = document.createElement('span');
    sw.className = 'toggle-switch';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = !!on;
    const track = document.createElement('span'); track.className = 'toggle-track';
    const thumb = document.createElement('span'); thumb.className = 'toggle-thumb';
    sw.append(box, track, thumb);
    const cap = document.createElement('span');
    cap.className = 'toggle-caption';
    cap.textContent = caption;
    wrap.append(sw, cap);
    body.appendChild(wrap);
    box.addEventListener('change', ()=> flip(box.checked));
    return box;
  };
  /* Its size, in the fine cells of the alignment grid. Off, it has
     none: it starts as small as Default and grows with its words. */
  const sizeOn = Array.isArray(d.opts.size);
  const sizeBox = section('Its own size', sizeOn, on=>{
    makerSet('size', on ? MAKER_SIZE.map(v=> Math.round(v / GRID) * GRID) : undefined);
    buildMaker();
  });
  sizeBox.classList.add('maker-size-switch');
  if(sizeOn){
    const sr = row('Size');
    sr.classList.add('maker-size');
    [['w', 'Width', 0], ['h', 'Height', 1]].forEach(([k, label, i])=>{
      const cell = document.createElement('label');
      cell.className = 'maker-port';
      const cap = document.createElement('span');
      cap.textContent = label;
      cell.appendChild(cap);
      const box = number(cell, Math.max(1, Math.round(d.opts.size[i] / GRID)), 1, 200, v=>{
        const next = d.opts.size.slice();
        next[i] = v * GRID;
        makerSet('size', next);
      }, 'maker-cells');
      box.dataset.axis = k;
      box.title = 'In cells of the grid';
      sr.appendChild(cell);
    });
    const unit = document.createElement('span');
    unit.className = 'maker-unit';
    unit.textContent = 'cells of the grid';
    sr.appendChild(unit);
  }
  /* Whether it may be joined to the same entry more than once (the
     owner's word of 9.12): off, as every entry is, two entries are joined
     by one connector; on, by as many as are drawn (joinsAgain). */
  section('Multi-connecting', d.opts.multi === true, on=> makerSet('multi', on ? true : undefined))
    .classList.add('maker-multi-switch');
  /* Its ports, side by side, once asked for: a count on any side fixes
     every side, the rest at none. */
  const portsOn = !!cleanPorts(d.opts.ports) || !!d.portsAsked;
  const portsBox = section('Ports of its own', portsOn, on=>{
    d.portsAsked = on;
    if(!on) makerSet('ports', undefined);
    buildMaker();
  });
  portsBox.classList.add('maker-ports-switch');
  if(!portsOn){ foot(); return; }
  const pr = row('Ports');
  pr.classList.add('maker-ports');
  const now = cleanPorts(d.opts.ports) || {};
  [['top', 'Top'], ['right', 'Right'], ['bottom', 'Bottom'], ['left', 'Left']].forEach(([k, label])=>{
    const cell = document.createElement('label');
    cell.className = 'maker-port';
    const cap = document.createElement('span');
    cap.textContent = label;
    cell.appendChild(cap);
    const box = number(cell, now[k] || 0, 0, PORTS_MAX, v=>{
      const next = Object.assign({}, cleanPorts(d.opts.ports) || {});
      next[k] = v;
      makerSet('ports', cleanPorts(next) || undefined);
    }, 'ports-count');
    box.dataset.side = k;
    pr.appendChild(cell);
  });
  foot();
  function foot(){
    const f = document.createElement('div');
    f.className = 'maker-foot';
    const cancel = document.createElement('button');
    cancel.type = 'button'; cancel.className = 'editor-btn maker-cancel'; cancel.textContent = 'Cancel';
    cancel.addEventListener('click', ev=>{ ev.stopPropagation(); closeMaker(); });
    const save = document.createElement('button');
    save.type = 'button'; save.className = 'editor-btn primary maker-save'; save.textContent = 'Save';
    save.addEventListener('click', ev=>{ ev.stopPropagation(); saveMaker(); });
    f.append(cancel, save);
    makerSheet.appendChild(f);
    syncMakerPreview();
  }
}

/* The templates' own buttons, after the kinds, each with a × to let it go. */
function syncTemplatePicks(){
  const host = document.getElementById('addFabStyles');
  if(!host) return;
  host.querySelectorAll('.node-style-btn.tpl').forEach(b=> b.remove());
  if(SHELVED.template) return;
  const shown = addKindsShown();
  const foot = document.getElementById('addFabMore');
  nodeTemplates().filter(t=> shown.has('tpl:' + t.id)).forEach(t=>{
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'node-style-btn tpl';
    b.dataset.template = t.id;
    b.setAttribute('role', 'menuitem');
    b.title = t.name;
    b.appendChild(templateIcon(t));
    const cap = document.createElement('span');
    cap.className = 'node-style-cap';
    cap.textContent = t.name;
    cap.setAttribute('translate', 'no');
    b.appendChild(cap);
    // No × here (1.12, evening): a template is forgotten from the node
    // manager only, and asked about first — the + column is for putting
    // things down, and a × beside every button there was a slip away.
    b.addEventListener('click', ev=>{
      ev.stopPropagation();
      if(ev.pointerType === 'mouse'){ beginPlacing('rect', at=> addFromTemplate(t, at)); return; }
      closeAddFab();
      addFromTemplate(t);
    });
    if(foot && foot.parentElement === host) host.insertBefore(b, foot); else host.appendChild(b);
  });
}
/* A template's picture on its buttons: the entry it puts down, drawn. */
function templateIcon(t){
  const svgEl = entryPreviewSvg(t.opts);
  svgEl.classList.add('node-style-icon');
  return svgEl;
}
