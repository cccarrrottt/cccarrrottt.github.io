/* ---- The studio of scenarios: where they are written (the owner's
 *      list of 1.12, evening)
 *
 * Out of part 47 so that a reader, who plays scenarios and never writes
 * one, is not sent the panel that writes them: on the site this part is
 * fetched with the rest of the editor. Nothing a reader's page runs asks
 * it for an answer; the one call from part 47, buildStudio after a pick,
 * is only made while the studio is open, which only the editor can do. */
/* ---- The studio ---- */
function setStudio(open){
  const p = studioPanelEl(), b = document.getElementById('studioToggle');
  if(!p) return;
  p.hidden = !open;
  if(b){ b.classList.toggle('active', open); b.setAttribute('aria-pressed', open ? 'true' : 'false'); }
  if(!open){ scnPick = null; document.body.classList.remove('scn-picking'); }
  if(open){ buildStudio(); placeStudio(); }
}
/* On a computer the studio opens under its own key, as My files does
   under its (the owner's list of 4.12): it stood at the far right end of
   the window, nowhere near what opened it. A phone keeps it across the
   width, where the stylesheet puts it. */
function placeStudio(){
  const p = studioPanelEl(), b = document.getElementById('studioToggle');
  if(!p || p.hidden) return;
  if(window.matchMedia('(max-width: 720px)').matches){
    p.style.left = p.style.top = p.style.right = '';
    return;
  }
  p.style.right = 'auto';
  placeUnderButton(p, b);
}
window.addEventListener('resize', placeStudio);
function editScenarios(fn){
  applyEdit(()=>{
    const list = cleanScenarios(scenarioList());
    fn(list);
    const next = cleanScenarios(list);
    if(next.length) SETTINGS.scenarios = next; else delete SETTINGS.scenarios;
  });
  buildStudio();
}
function scnEl(tag, cls, text){
  const e = document.createElement(tag);
  if(cls) e.className = cls;
  if(text !== undefined) e.textContent = text;
  return e;
}
function scnSelect(values, labels, value, onChange){
  const s = scnEl('select', 'scn-select');
  values.forEach((v, i)=>{ const o = scnEl('option', '', labels[i]); o.value = v; s.appendChild(o); });
  s.value = value;
  s.addEventListener('change', ()=> onChange(s.value));
  return s;
}
/* An entry as the chart draws it, small, with its id in brackets (the
   owner's list of 1.12, evening: shown, not named). A copy of its drawing
   on the chart, so it is exactly what the reader sees; its ids are taken
   off, and what it points at (a gradient, a clip) is still found, in the
   chart's own defs. */
function scnEntryPicture(id){
  const g = qNode(`.node[data-id="${cssEscape(id)}"]`);
  const n = nodes.get(id);
  if(!g || !n) return null;
  const NS = 'http://www.w3.org/2000/svg';
  const pic = document.createElementNS(NS, 'svg');
  pic.setAttribute('class', 'scn-pic');
  const m = 3;
  pic.setAttribute('viewBox', [n.x - m, n.y - m, n.w + m * 2, n.h + m * 2].map(v=> v.toFixed(1)).join(' '));
  pic.setAttribute('aria-hidden', 'true');
  const copy = g.cloneNode(true);
  copy.removeAttribute('id');
  copy.querySelectorAll('[id]').forEach(e=> e.removeAttribute('id'));
  copy.querySelectorAll('.node-controls, .node-hover-pad, title').forEach(e=> e.remove());
  copy.classList.remove('selected', 'hover', 'multi', 'beacon', 'drop-onto', 'scn-held');
  pic.appendChild(copy);
  return pic;
}
/* Pressed when empty, it waits for an entry pressed on the chart; with
   an entry, a press goes to it and picks it, and a double press lets it
   go, so another can be chosen. */
function scnChip(id, onPick, onClear){
  const n = id && nodes.get(id);
  const b = scnEl('button', 'scn-chip' + (n ? ' has-entry' : ' empty'));
  b.type = 'button';
  if(n){
    const pic = scnEntryPicture(n.id);
    if(pic) b.appendChild(pic);
    const idEl = scnEl('span', 'scn-chip-id', '(' + n.id + ')');
    idEl.setAttribute('translate', 'no');
    if(!pic) b.appendChild(scnEl('span', 'scn-chip-name', textViewName(n) || ''));
    b.appendChild(idEl);
    b.title = (textViewName(n) || n.id) + ' — press to go to it, a double press to let it go';
  } else {
    b.textContent = 'Pick an entry';
    b.title = 'Press, then press an entry on the chart';
  }
  const wait = ()=>{
    scnPick = onPick;
    document.body.classList.add('scn-picking');
    b.classList.add('picking');
    b.textContent = 'Press an entry…';
  };
  b.addEventListener('click', ()=>{
    if(!n){ wait(); return; }
    flyToNode(n.id);
    selectNode(n.id);
  });
  b.addEventListener('dblclick', ev=>{
    ev.preventDefault();
    if(n && onClear) onClear();
  });
  return b;
}
/* A predicate's entry, its kind and its value, in a row. */
function scnPredicateParts(row, p, set){
  if(p.type !== 'start') row.appendChild(scnChip(p.node, id=> set(q=>{ q.node = id; }), ()=> set(q=>{ delete q.node; })));
  row.appendChild(scnSelect(SCN_TRIGGERS, SCN_TRIGGER_WORDS, p.type,
    v=> set(q=>{ q.type = v; if(!SCN_VALUED.includes(v)) delete q.value; })));
  if(SCN_VALUED.includes(p.type)){
    const num = scnEl('input', 'scn-secs scn-value');
    const lever = p.type === 'switchAt';
    num.type = 'number'; num.step = 'any';
    num.inputMode = 'decimal';
    num.value = String(p.value);
    num.title = lever ? 'The value of the position, as the lever shows it' : 'The number it holds';
    num.addEventListener('change', ()=>{
      const v = parseFloat(String(num.value).replace(',', '.'));
      if(Number.isFinite(v)) set(q=>{ q.value = v; });
    });
    num.addEventListener('keydown', ev=> ev.stopPropagation());
    row.appendChild(num);
  }
}
/* NOT, pressed on and off before a predicate. */
function scnNot(p, set){
  const b = scnEl('button', 'scn-not' + (p.not ? ' on' : ''), 'NOT');
  b.type = 'button';
  b.setAttribute('aria-pressed', p.not ? 'true' : 'false');
  b.title = p.not ? 'Turned round: holds when this does not — press to take NOT off' : 'Press to turn this round: NOT';
  b.addEventListener('click', ()=> set(q=>{ if(q.not) delete q.not; else q.not = true; }));
  return b;
}
/* What a scenario is called: its own name, or «Scenario» and its place. */
function scenarioName(s, i){ return (s && s.name) || 'Scenario ' + (i + 1); }
function buildStudioIfChanged(){
  const key = JSON.stringify(scenarioList());
  if(key !== scnPanelKey) buildStudio();
}
function buildStudio(){
  const body = document.getElementById('studioList');
  if(!body) return;
  scnPanelKey = JSON.stringify(scenarioList());
  body.innerHTML = '';
  const list = scenarioList();
  if(!list.length) body.appendChild(scnEl('div', 'scn-empty', 'No scenarios yet. Add one, then Play to see it as a reader does.'));
  list.forEach((s, si)=>{
    const card = scnEl('div', 'scn-card' + (scnFolded.has(s.id) ? ' folded' : ''));
    /* Each scenario has a name and folds away under it (the owner's list
       of 29.11, evening). Without a name of its own it is «Scenario» and
       its place in the list; the name is typed over that, in place. */
    const top = scnEl('div', 'scn-row scn-top');
    const fold = scnEl('button', 'scn-fold', '▸');
    fold.type = 'button';
    fold.title = scnFolded.has(s.id) ? 'Unfold this scenario' : 'Fold this scenario away';
    fold.addEventListener('click', ()=>{
      if(scnFolded.has(s.id)) scnFolded.delete(s.id); else scnFolded.add(s.id);
      buildStudio();
    });
    top.appendChild(fold);
    const name = scnEl('input', 'scn-name');
    name.type = 'text'; name.maxLength = 80; name.spellcheck = false;
    name.value = s.name || '';
    name.placeholder = scenarioName(s, si);
    name.title = 'The name of this scenario';
    name.addEventListener('change', ()=> editScenarios(l=>{
      const v = name.value.replace(/\s+/g, ' ').trim();
      if(v) l[si].name = v; else delete l[si].name;
    }));
    name.addEventListener('keydown', ev=>{ if(ev.key === 'Enter') name.blur(); ev.stopPropagation(); });
    top.appendChild(name);
    const del = scnEl('button', 'scn-x', '✕');
    del.type = 'button'; del.title = 'Remove this scenario';
    del.addEventListener('click', ()=> confirmThen('Remove this scenario?', 'Its conditions and actions go with it.', ()=>
      editScenarios(l=>{ l.splice(si, 1); })));
    top.appendChild(del);
    card.appendChild(top);
    if(scnFolded.has(s.id)){ body.appendChild(card); return; }
    const head = scnEl('div', 'scn-row');
    head.appendChild(scnEl('span', 'scn-word', 'When'));
    const setWhen = fn=> editScenarios(l=>{ fn(l[si].when); });
    head.appendChild(scnNot(s.when, setWhen));
    scnPredicateParts(head, s.when, setWhen);
    if(s.when.type !== 'start'){
      const rep = scnSelect(['every', 'once'], ['every time', 'once'], s.once ? 'once' : 'every',
        v=> editScenarios(l=>{ if(v === 'once') l[si].once = true; else delete l[si].once; }));
      rep.title = 'Every time it happens, or only the first time';
      head.appendChild(rep);
    }
    card.appendChild(head);
    /* The further predicates, each joined to what is above it by AND or
       OR (the owner's list of 1.12, evening). */
    (s.also || []).forEach((p, pi)=>{
      const row = scnEl('div', 'scn-row scn-also');
      const setP = fn=> editScenarios(l=>{ fn(l[si].also[pi]); });
      const join = scnSelect(SCN_JOINS, ['AND', 'OR'], p.join, v=> setP(q=>{ q.join = v; }));
      join.classList.add('scn-join');
      join.title = 'AND: this as well; OR: this instead. AND is read before OR';
      row.appendChild(join);
      row.appendChild(scnNot(p, setP));
      scnPredicateParts(row, p, setP);
      const x = scnEl('button', 'scn-x', '✕');
      x.type = 'button'; x.title = 'Remove this condition';
      x.addEventListener('click', ()=> editScenarios(l=>{ l[si].also.splice(pi, 1); if(!l[si].also.length) delete l[si].also; }));
      row.appendChild(x);
      card.appendChild(row);
    });
    const cond = scnEl('button', 'scn-add scn-add-cond', '+ Condition');
    cond.type = 'button';
    cond.title = 'Another thing to ask, joined by AND or OR';
    cond.addEventListener('click', ()=> editScenarios(l=>{ (l[si].also = l[si].also || []).push({join: 'and', type: 'shown'}); }));
    card.appendChild(cond);
    s.then.forEach((a, ai)=>{
      const row = scnEl('div', 'scn-row scn-action');
      row.appendChild(scnSelect(SCN_ACTIONS, ['show', 'hide', 'fly to', 'animate', 'set number'], a.do,
        v=> editScenarios(l=>{ l[si].then[ai].do = v; })));
      /* Set number is for a number entry and nothing else: any other
         entry picked for it is not taken. */
      row.appendChild(scnChip(a.node, id=>{
        if(a.do === 'set' && !(nodes.get(id) && nodes.get(id).math === 'number')){
          setSaveState('err', 'Set number is for a number entry');
          setTimeout(refreshSaveUI, 2600);
          buildStudio();
          return;
        }
        editScenarios(l=>{ l[si].then[ai].node = id; });
      }, ()=> editScenarios(l=>{ delete l[si].then[ai].node; })));
      if(a.do === 'set'){
        const num = scnEl('input', 'scn-secs scn-value');
        num.type = 'number'; num.step = 'any'; num.inputMode = 'decimal';
        num.value = String(a.value != null ? a.value : 0);
        num.title = 'The number it is to hold';
        num.addEventListener('change', ()=>{
          const v = parseFloat(String(num.value).replace(',', '.'));
          if(Number.isFinite(v)) editScenarios(l=>{ l[si].then[ai].value = v; });
        });
        num.addEventListener('keydown', ev=> ev.stopPropagation());
        row.appendChild(num);
      }
      if(a.do === 'anim') row.appendChild(scnSelect(SCN_ANIMS, ['pulse', 'glow', 'shake'], a.anim,
        v=> editScenarios(l=>{ l[si].then[ai].anim = v; })));
      /* A timer: the seconds this step waits after the one above it. */
      const wait = scnEl('label', 'scn-wait');
      wait.title = ai ? 'Seconds to wait after the step above' : 'Seconds to wait after it happens';
      wait.appendChild(scnEl('span', 'scn-word', 'after'));
      const sec = scnEl('input', 'scn-secs');
      sec.type = 'number'; sec.min = '0'; sec.max = String(SCN_WAIT_MAX); sec.step = '0.1';
      sec.inputMode = 'decimal'; sec.placeholder = '0';
      sec.value = a.wait ? String(a.wait) : '';
      sec.addEventListener('change', ()=> editScenarios(l=>{
        const v = parseFloat(sec.value);
        if(v > 0) l[si].then[ai].wait = v; else delete l[si].then[ai].wait;
      }));
      wait.appendChild(sec);
      wait.appendChild(scnEl('span', 'scn-word', 's'));
      row.appendChild(wait);
      const x = scnEl('button', 'scn-x', '✕');
      x.type = 'button'; x.title = 'Remove this action';
      x.addEventListener('click', ()=> editScenarios(l=>{ l[si].then.splice(ai, 1); }));
      row.appendChild(x);
      card.appendChild(row);
    });
    const add = scnEl('button', 'scn-add', '+ Action');
    add.type = 'button';
    add.addEventListener('click', ()=> editScenarios(l=>{ l[si].then.push({do: 'show'}); }));
    card.appendChild(add);
    body.appendChild(card);
  });
}
(function wireStudio(){
  const b = document.getElementById('studioToggle');
  if(b){
    b.addEventListener('mousedown', ev=> ev.stopPropagation());
    b.addEventListener('click', ev=>{ ev.stopPropagation(); setStudio(!studioOpen()); });
  }
  const p = studioPanelEl();
  if(p) p.addEventListener('mousedown', ev=> ev.stopPropagation());
  const on = (id, fn)=>{ const e = document.getElementById(id); if(e) e.addEventListener('click', fn); };
  on('studioAdd', ()=> editScenarios(l=>{ l.push({when: {type: 'press', node: selectedId || undefined}, then: [{do: 'show'}]}); }));
  on('studioClose', ()=> setStudio(false));
  /* Play is the reader's view, from the beginning; the studio stays open
     over it, and Play again goes back to editing. */
  on('studioPlay', ()=>{ scenariosReset(); setReaderPreview(!readerPreview); applyVisibility(); scenariosStart(); });
  on('studioReset', ()=>{ scenariosReset(); applyVisibility(); scenariosStart(); });
})();
