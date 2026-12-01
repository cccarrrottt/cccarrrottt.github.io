/* =========================================================================
   A SWITCH, SET UP
   -------------------------------------------------------------------------
   An entry that is 0 or 1 (the owner's list of 25.11): its pill is drawn
   and pressed in 13-render-nodes.js (drawSwitchPill, flipSwitch), which a
   reader needs; what is here is the owner's. Switch in the menu a right
   click or a held finger opens on one entry makes it a switch, and on a
   switch opens this: the words each state shows on the pill, the colour
   the entry wears at 1, and what it starts at. It is opts.switch,
   {on?, offLabel?, onLabel?, onColor?}, and every change is an edit.
   On the site it is part of the editor's file (LAZY_PARTS).
   ========================================================================= */
const switchMenu = document.createElement('div');
switchMenu.className = 'bg-menu switch-menu';
switchMenu.id = 'switchMenu';
switchMenu.hidden = true;
switchMenu.setAttribute('role', 'dialog');
switchMenu.setAttribute('aria-label', 'Switch');
function setSwitch(id, change){
  applyEdit(()=>{
    const w = workingEntry(id);
    if(!w) return;
    const opts = entryOpts(w.entry);
    if(change === null) delete opts.switch;
    else {
      const sw = Object.assign({}, opts.switch || {}, change);
      Object.keys(sw).forEach(k=>{ if(sw[k] === undefined || sw[k] === '' || sw[k] === false) delete sw[k]; });
      opts.switch = sw;
    }
    putEntry(w.index, w.entry, opts);
  });
}
/* A lever's (the owner's list of 29.11, evening): its look, how many
   positions it has, the one the chart starts at, and a colour for each
   position, which its border wears while it stands there. */
function setLever(id, change){
  applyEdit(()=>{
    const w = workingEntry(id);
    if(!w) return;
    const opts = entryOpts(w.entry);
    const sw = Object.assign({}, opts.switch || {}, change);
    if(!sw.at) delete sw.at;
    if(!sw.count || sw.count === 2) delete sw.count;
    if(sw.from === 1 || !Number.isFinite(sw.from)) delete sw.from;
    if(sw.step === 1 || !(sw.step > 0)) delete sw.step;
    if(Array.isArray(sw.inks)){
      while(sw.inks.length && !sw.inks[sw.inks.length - 1]) sw.inks.pop();
      if(!sw.inks.length) delete sw.inks;
    }
    opts.switch = sw;
    putEntry(w.index, w.entry, opts);
  });
}
function buildLeverMenu(id){
  const n = nodes.get(id);
  const L = n && n.lever;
  if(!L) return;
  const w = workingEntry(id);
  const inks = ((w && w.entry[6] && w.entry[6].switch && w.entry[6].switch.inks) || []).slice();
  switchMenu.textContent = '';
  const head = document.createElement('div');
  head.className = 'bg-menu-head';
  head.textContent = 'Switch';
  switchMenu.appendChild(head);
  const row = (label)=>{
    const r = document.createElement('div');
    r.className = 'bg-menu-row';
    const l = document.createElement('span');
    l.className = 'bg-menu-label';
    l.textContent = label;
    r.appendChild(l);
    switchMenu.appendChild(r);
    return r;
  };
  const select = (cls, options, cur, on)=>{
    const sel = document.createElement('select');
    sel.className = 'style-select ' + cls;
    options.forEach(([v, t])=>{ const o = document.createElement('option'); o.value = v; o.textContent = t; sel.appendChild(o); });
    sel.value = cur;
    sel.addEventListener('change', ()=>{ on(sel.value); buildLeverMenu(id); });
    return sel;
  };
  row('Looks like').appendChild(select('lever-look', [['lever', 'Lever'], ['slider', 'Slider'], ['dial', 'Dial']], L.look,
    v=> setLever(id, {look: v})));
  /* What the positions stand for (the owner's list of 1.12): the range,
     first to last, and the step between them. The last and the step
     between them say how many positions there are, at most LEVER_MAX. */
  const numBox = (cls, value, title, put)=>{
    const box = document.createElement('input');
    box.type = 'number'; box.step = 'any'; box.className = 'lever-num-field ' + cls;
    box.value = String(value); box.title = title;
    box.addEventListener('change', ()=>{
      const v = parseFloat(String(box.value).replace(',', '.'));
      if(Number.isFinite(v)) put(v);
      buildLeverMenu(id);
    });
    box.addEventListener('keydown', ev=>{ if(ev.key === 'Enter') box.blur(); ev.stopPropagation(); });
    return box;
  };
  const last = leverValue(L, L.count - 1);
  const countFor = (from, to, step)=> Math.max(2, Math.min(LEVER_MAX, Math.round((to - from) / step) + 1));
  const rr = row('Range');
  rr.appendChild(numBox('lever-from', L.from, 'The value of the first position', v=>{
    const c = countFor(v, last, L.step);
    setLever(id, {from: v, count: c, at: Math.min(L.start, c - 1), inks: inks.slice(0, c)});
  }));
  const dash = document.createElement('span'); dash.className = 'lever-range-dash'; dash.textContent = '–'; rr.appendChild(dash);
  rr.appendChild(numBox('lever-to', last, 'The value of the last position', v=>{
    const c = countFor(L.from, v, L.step);
    setLever(id, {count: c, at: Math.min(L.start, c - 1), inks: inks.slice(0, c)});
  }));
  row('Step').appendChild(numBox('lever-step', L.step, 'How far apart the positions\' values are', v=>{
    if(!(v > 0)) return;
    const c = countFor(L.from, last, v);
    setLever(id, {step: v, count: c, at: Math.min(L.start, c - 1), inks: inks.slice(0, c)});
  }));
  const counts = [];
  for(let k = 2; k <= LEVER_MAX; k++) counts.push([String(k), String(k)]);
  row('Positions').appendChild(select('lever-count', counts, String(L.count), v=>{
    const c = +v;
    setLever(id, {count: c, at: Math.min(L.start, c - 1), inks: inks.slice(0, c)});
  }));
  const starts = [];
  for(let k = 0; k < L.count; k++) starts.push([String(k), String(leverValue(L, k))]);
  row('Starts at').appendChild(select('lever-start', starts, String(L.start), v=> setLever(id, {at: +v})));
  for(let k = 0; k < L.count; k++){
    /* Counted from one, as the lever's block shows them (30.11). */
    const r = row('Colour at ' + leverValue(L, k));
    const wrap = document.createElement('div');
    wrap.className = 'hex-field';
    const box = document.createElement('input');
    box.type = 'text'; box.className = 'tb-hex lever-ink'; box.maxLength = 9; box.spellcheck = false;
    box.dataset.at = String(k);
    box.value = inks[k] || '';
    wrap.appendChild(box);
    r.appendChild(wrap);
    squareForHexInput(box, {title: 'The colour it wears at ' + leverValue(L, k), fallback: ()=> (nodes.get(id) || {}).color || '#1a1a1a'});
    box.addEventListener('input', ()=>{
      const v = hexFieldValue(box.value);
      if(!HEX_RE.test(v)) return;
      const next = inks.slice();
      while(next.length < k) next.push(null);
      next[k] = v.toLowerCase();
      inks[k] = next[k];
      setLever(id, {inks: next});
    });
    const reset = document.createElement('button');
    reset.type = 'button'; reset.className = 'hex-reset'; reset.textContent = '⟲';
    reset.title = 'Its own colour at ' + leverValue(L, k) + ' too'; reset.disabled = !inks[k];
    reset.addEventListener('click', ev=>{
      ev.stopPropagation();
      const next = inks.slice(); next[k] = null;
      setLever(id, {inks: next});
      buildLeverMenu(id);
    });
    r.appendChild(reset);
  }
}
function buildSwitchMenu(id){
  if(nodes.get(id) && nodes.get(id).lever) return buildLeverMenu(id);
  const w = workingEntry(id);
  const sw = (w && w.entry[6] && w.entry[6].switch) || {};
  switchMenu.textContent = '';
  const head = document.createElement('div');
  head.className = 'bg-menu-head';
  head.textContent = 'Switch';
  switchMenu.appendChild(head);
  const row = (label)=>{
    const r = document.createElement('div');
    r.className = 'bg-menu-row';
    const l = document.createElement('span');
    l.className = 'bg-menu-label';
    l.textContent = label;
    r.appendChild(l);
    switchMenu.appendChild(r);
    return r;
  };
  const sr = row('Starts at');
  const start = document.createElement('select');
  start.className = 'style-select switch-start';
  [['0', '0'], ['1', '1']].forEach(([v, t])=>{
    const o = document.createElement('option'); o.value = v; o.textContent = t; start.appendChild(o);
  });
  start.value = sw.on ? '1' : '0';
  start.addEventListener('change', ()=> setSwitch(id, {on: start.value === '1'}));
  sr.appendChild(start);
  /* The words on the pill for each state: typed and kept when the field
     is left, as every other name on the page is. */
  [['offLabel', 'At 0', '0'], ['onLabel', 'At 1', '1']].forEach(([k, label, ph])=>{
    const r = row(label);
    const box = document.createElement('input');
    box.type = 'text'; box.className = 'switch-words-field'; box.maxLength = 40;
    box.placeholder = ph; box.value = sw[k] || ''; box.dataset.field = k;
    box.setAttribute('translate', 'no');
    box.addEventListener('change', ()=> setSwitch(id, {[k]: box.value.trim() || undefined}));
    box.addEventListener('keydown', ev=>{ if(ev.key === 'Enter') box.blur(); ev.stopPropagation(); });
    r.appendChild(box);
  });
  const cr = row('Colour at 1');
  const wrap = document.createElement('div');
  wrap.className = 'hex-field';
  const box = document.createElement('input');
  box.type = 'text'; box.className = 'tb-hex'; box.maxLength = 9; box.spellcheck = false;
  box.value = sw.onColor || '';
  wrap.appendChild(box);
  cr.appendChild(wrap);
  squareForHexInput(box, {title: 'The colour it wears at 1', fallback: ()=> (nodes.get(id) || {}).color || '#1a1a1a'});
  box.addEventListener('input', ()=>{
    const v = hexFieldValue(box.value);
    if(HEX_RE.test(v)) setSwitch(id, {onColor: v.toLowerCase()});
  });
  const reset = document.createElement('button');
  reset.type = 'button'; reset.className = 'hex-reset'; reset.textContent = '⟲';
  reset.title = 'Its own colour at 1 too'; reset.disabled = !sw.onColor;
  reset.addEventListener('click', ev=>{ ev.stopPropagation(); setSwitch(id, {onColor: undefined}); buildSwitchMenu(id); });
  cr.appendChild(reset);
  const off = document.createElement('button');
  off.type = 'button'; off.className = 'switch-off';
  off.textContent = 'Not a switch';
  off.addEventListener('click', ev=>{ ev.stopPropagation(); setSwitch(id, null); closeSwitchMenu(); });
  switchMenu.appendChild(off);
}
/* Asked of an entry that is not a switch yet, it makes it one first. */
function openSwitchMenu(x, y, id){
  if(readOnlyView) return;
  const n = nodes.get(id);
  if(!switchable(n)) return;
  if(!n.switch && !n.lever) setSwitch(id, {});
  buildSwitchMenu(id);
  switchMenu.hidden = false;
  switchMenu.dataset.id = id;
  const host = document.querySelector('.app > .main').getBoundingClientRect();
  const w = switchMenu.offsetWidth, h = switchMenu.offsetHeight;
  let left = x - host.left + 2, top = y - host.top + 2;
  if(left + w > host.width - 4) left = x - host.left - w - 2;
  if(top + h > host.height - 4) top = y - host.top - h - 2;
  switchMenu.style.left = Math.max(4, left) + 'px';
  switchMenu.style.top = Math.max(4, top) + 'px';
}
function closeSwitchMenu(){ switchMenu.hidden = true; }
switchMenu.addEventListener('mousedown', ev=> ev.stopPropagation());
switchMenu.addEventListener('click', ev=> ev.stopPropagation());
document.addEventListener('pointerdown', ev=>{
  if(switchMenu.hidden || switchMenu.contains(ev.target)) return;
  if(ev.target.closest && ev.target.closest('.hex-pop, .color-pop, input[type="color"]')) return;
  closeSwitchMenu();
}, true);
document.addEventListener('keydown', ev=>{ if(ev.key === 'Escape' && !switchMenu.hidden) closeSwitchMenu(); });
(document.querySelector('.app > .main') || document.body).appendChild(switchMenu);
