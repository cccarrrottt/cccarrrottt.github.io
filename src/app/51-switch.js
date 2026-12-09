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
// `var`: the style bar fills its own copy of these settings (buildSwitchMenu
// with a host), which start-up can reach before this line has run.
var switchMenu = document.createElement('div');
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
    /* A lean of its own was 4.12's misreading; a lever goes left to right. */
    delete sw.side;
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
// `var`: the style bar's sync reaches it while start-up runs scenarios.
var LEVER_DASH = '\u2013';
/* A number as a person types it: a comma for the point, a long minus. */
function leverNumber(t){
  const v = parseFloat(String(t == null ? '' : t).trim().replace(',', '.').replace(/−/g, '-'));
  return Number.isFinite(v) ? v : NaN;
}
function leverRangeText(from, to){ return String(from) + LEVER_DASH + String(to); }
/* The two numbers of a range field, however its dash was typed: the
   dash is the first one after a digit, so a minus in front of either
   number is a minus. Anything but digits, a point and a leading minus is
   dropped. */
function leverRangeParts(text){
  const t = String(text || '').replace(/[−—]/g, '-');
  let cut = t.indexOf(LEVER_DASH);
  if(cut < 0){
    const m = /[\d.,]\s*-/.exec(t);
    cut = m ? m.index + m[0].length - 1 : -1;
  }
  const clean = (u)=>{
    u = u.replace(/\s+/g, '');
    const neg = u.startsWith('-');
    return (neg ? '-' : '') + u.replace(/[^\d.,]/g, '');
  };
  return cut < 0 ? [clean(t), ''] : [clean(t.slice(0, cut)), clean(t.slice(cut + 1))];
}
/* The range and step laid out as positions (the owner's list of 8.12):
   the step is never nought and never one that runs past the range's end,
   so it divides the range into two to LEVER_MAX positions exactly; a
   step that does not is put to the nearest one that does. A range
   written backwards is turned round; an empty one is opened by the step. */
function leverLaid(from, to, step){
  if(to < from) [from, to] = [to, from];
  if(!(step > 0)) step = 1;
  if(to === from) to = from + step;
  const span = to - from;
  let best = null;
  for(let c = 2; c <= LEVER_MAX; c++){
    const s = Math.round(span / (c - 1) * 1e6) / 1e6;
    if(!best || Math.abs(s - step) < Math.abs(best.step - step)) best = {step: s, count: c};
  }
  return {from, step: best.step, count: best.count};
}
// Black or white, whichever reads on the colour.
function leverInkOn(hex){
  const m = /^#?([0-9a-f]{6})/i.exec(String(hex || ''));
  if(!m) return '#ffffff';
  const v = parseInt(m[1], 16), r = v >> 16 & 255, g = v >> 8 & 255, b = v & 255;
  return (0.299*r + 0.587*g + 0.114*b) > 150 ? '#1a1a1a' : '#ffffff';
}
function buildLeverMenu(id, host){
  host = host || switchMenu;
  const n = nodes.get(id);
  const L = n && n.lever;
  if(!L) return;
  const w = workingEntry(id);
  const inks = ((w && optsOf(w.entry) && optsOf(w.entry).switch && optsOf(w.entry).switch.inks) || []).slice();
  host.textContent = '';
  /* On the bar it needs no heading: the bar is on the switch. */
  if(host === switchMenu){
    const head = document.createElement('div');
    head.className = 'bg-menu-head';
    head.textContent = 'Switch';
    host.appendChild(head);
  }

  /* As the owner drew it (the owner's list of 8.12): the range in one
     field, the step beside it, then a square for every position with
     its value written on it, and one way back for all the colours — no
     words before any of them; each says what it is when pointed at. */
  const last = leverValue(L, L.count - 1);
  const put = (from, to, step)=>{
    const lv = leverLaid(from, to, step);
    setLever(id, {from: lv.from, step: lv.step, count: lv.count,
                  at: Math.min(L.start, lv.count - 1), inks: inks.slice(0, lv.count)});
    buildLeverMenu(id, host);
  };
  /* The range: two numbers and the dash between them, which is always
     there and never typed. A dash (or a space) typed where the dash is
     steps over it, so a minus can still begin either number. */
  const range = document.createElement('input');
  range.type = 'text'; range.className = 'lever-num-field lever-range';
  range.inputMode = 'decimal'; range.spellcheck = false;
  range.title = 'The values of the first and the last position';
  range.value = leverRangeText(L.from, last);
  const dashAt = ()=> range.value.indexOf(LEVER_DASH);
  range.addEventListener('keydown', ev=>{
    ev.stopPropagation();
    if(ev.key === 'Enter'){ range.blur(); return; }
    const d = dashAt(), at = range.selectionStart;
    if((ev.key === '-' || ev.key === ' ' || ev.key === LEVER_DASH) && d >= 0 && at === d &&
       range.selectionEnd === at && at > 0){
      ev.preventDefault();
      range.setSelectionRange(d + 1, d + 1);
    }
    /* Taking the dash out takes nothing: the caret steps over it. */
    if(ev.key === 'Backspace' && d >= 0 && at === d + 1 && range.selectionEnd === at){
      ev.preventDefault(); range.setSelectionRange(d, d);
    }
    if(ev.key === 'Delete' && d >= 0 && at === d && range.selectionEnd === at){
      ev.preventDefault(); range.setSelectionRange(d + 1, d + 1);
    }
  });
  range.addEventListener('input', ()=>{
    const at = range.selectionStart, before = range.value;
    const [a, b] = leverRangeParts(before);
    const next = a + LEVER_DASH + b;
    if(next === before) return;
    range.value = next;
    // The caret stays with the characters it was among.
    const d = before.indexOf(LEVER_DASH);
    const pos = d >= 0 && at > d ? next.length - (before.length - at) : Math.min(at, a.length);
    range.setSelectionRange(pos, pos);
  });
  range.addEventListener('change', ()=>{
    const [a, b] = leverRangeParts(range.value).map(leverNumber);
    if(Number.isFinite(a) && Number.isFinite(b)) put(a, b, L.step);
    else buildLeverMenu(id, host);
  });
  host.appendChild(range);
  /* The step: never nought, never one that runs past the range's end;
     such a step is put to the nearest one that fits (leverLaid). */
  const step = document.createElement('input');
  step.type = 'number'; step.step = 'any'; step.min = '0';
  step.className = 'lever-num-field lever-step';
  step.title = 'How far apart the positions\' values are';
  step.value = String(L.step);
  step.addEventListener('change', ()=>{
    const v = leverNumber(step.value);
    put(L.from, last, Number.isFinite(v) ? v : L.step);
  });
  step.addEventListener('keydown', ev=>{ if(ev.key === 'Enter') step.blur(); ev.stopPropagation(); });
  host.appendChild(step);
  /* A position with no colour of its own wears the entry's: the one it
     was given, not the one it has on now, which is the position's. */
  const fallback = ()=>{
    const own = w && optsOf(w.entry) && optsOf(w.entry).colors;
    return (Array.isArray(own) && own[0]) || DEFAULT_NODE_COLOR;
  };
  const grid = document.createElement('div');
  grid.className = 'lever-inks';
  const putInk = (k, c)=>{
    const next = inks.slice();
    while(next.length < k) next.push(null);
    next[k] = c ? c.toLowerCase() : null;
    setLever(id, {inks: next});
    buildLeverMenu(id, host);
  };
  for(let k = 0; k < L.count; k++){
    const chip = document.createElement('span');
    const ink = inks[k] || fallback();
    chip.className = 'swatch-chip swatch-pick lever-ink' + (inks[k] ? '' : ' inherited');
    chip.dataset.at = String(k);
    chip.style.background = ink;
    // Its value on it, in whichever of black and white reads on the colour.
    chip.style.color = leverInkOn(ink);
    chip.textContent = String(leverValue(L, k));
    chip.setAttribute('translate', 'no');
    chip.title = 'The colour it wears at ' + leverValue(L, k) + (inks[k] ? '; empty to give back its own' : '; its own colour, press to set one');
    chip.addEventListener('click', ev=>{
      ev.stopPropagation();
      openHexBox(chip, {value: inks[k] || '', placeholder: inks[k] || fallback(), swatch: inks[k] || fallback(),
        onCommit: c=>{ if(c || inks[k]) putInk(k, c); }});
    });
    grid.appendChild(chip);
  }
  const reset = document.createElement('button');
  reset.type = 'button'; reset.className = 'hex-reset lever-inks-reset'; reset.textContent = '⟲';
  reset.title = 'Its own colour at every position';
  reset.disabled = !inks.some(Boolean);
  reset.addEventListener('click', ev=>{
    ev.stopPropagation();
    setLever(id, {inks: []});
    buildLeverMenu(id, host);
  });
  grid.appendChild(reset);
  host.appendChild(grid);
}
function buildSwitchMenu(id, host){
  host = host || switchMenu;
  if(nodes.get(id) && nodes.get(id).lever) return buildLeverMenu(id, host);
  const w = workingEntry(id);
  const sw = (w && optsOf(w.entry) && optsOf(w.entry).switch) || {};
  host.textContent = '';
  /* On the bar it needs no heading: the bar is on the switch. */
  if(host === switchMenu){
    const head = document.createElement('div');
    head.className = 'bg-menu-head';
    head.textContent = 'Switch';
    host.appendChild(head);
  }
  const row = (label)=>{
    const r = document.createElement('div');
    r.className = 'bg-menu-row';
    const l = document.createElement('span');
    l.className = 'bg-menu-label';
    l.textContent = label;
    r.appendChild(l);
    host.appendChild(r);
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
  reset.addEventListener('click', ev=>{ ev.stopPropagation(); setSwitch(id, {onColor: undefined}); buildSwitchMenu(id, host); });
  cr.appendChild(reset);
  const off = document.createElement('button');
  off.type = 'button'; off.className = 'switch-off';
  off.textContent = 'Not a switch';
  off.addEventListener('click', ev=>{ ev.stopPropagation(); setSwitch(id, null); closeSwitchMenu(); if(host !== switchMenu) syncStyleBar(); });
  host.appendChild(off);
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
