/* ---- Scenarios: what the chart does as it is read
   A scenario is a trigger and what follows: entries shown, hidden, animated or
   flown to. */
var scnShown = null;          // entries a fired 'show' has brought out
var scnHidden = null;         // entries a fired 'hide' has taken away
var scnSeen = null;           // scenarios that have fired (for those that fire once)
var scnInside = null;         // inView scenarios whose entry is in sight now
var scnTimers = [];           // steps waiting on their seconds
var scnPick = null;           // the studio waiting for an entry: a callback
var scnPanelKey = '';
/* Which scenarios are folded in the studio: how somebody is looking at
   the list right now, so it lives for the session, like My files' kinds. */
var scnFolded = new Set();
/* Vars, as applyVisibility reaches the studio at start-up (tools/tdz.js). */
/* What sets a scenario off: an entry pressed, coming into sight, finishing an
   animation, shown or hidden by another scenario, or the chart opened. */
var SCN_TRIGGERS = ['press', 'inView', 'animEnd', 'shown', 'hidden', 'start', 'switchOn', 'switchOff', 'switchAt', 'mathIs'];
var SCN_TRIGGER_WORDS = ['is pressed', 'comes into view', 'finishes an animation', 'appears', 'disappears', 'the chart opens', 'is switched on', 'is switched off', 'is switched to position', 'holds the number'];
/* The two that also ask a number: a lever at a position (counted from one) and
   a number or sum at a value. */
var SCN_VALUED = ['switchAt', 'mathIs'];
/* What each mathIs scenario's entry was holding when last asked, so it
   fires on coming to the number, not on every pass while it holds it. */
var scnMathWas = new Map();
/* `set` puts a number into a number entry (the owner's list of 4.12):
   for the reader, as their own presses of a lever are, never saved. */
var SCN_ACTIONS = ['show', 'hide', 'fly', 'anim', 'set'];
var SCN_ANIMS = ['pulse', 'glow', 'shake'];
/* How long each animation runs (style.css, .node.scn-*), so what follows
   it can start when it ends even on an entry that is not drawn. */
var SCN_ANIM_MS = {pulse: 1800, glow: 1400, shake: 500};
/* A chain of scenarios firing each other at once is cut here; one with seconds
   in it is a loop meant to run. */
var SCN_DEPTH = 24;
var SCN_WAIT_MAX = 3600;

/* One thing a scenario asks: its trigger and further ones joined by AND or OR,
   each may be turned by NOT. */
var SCN_JOINS = ['and', 'or'];
function cleanPredicate(p){
  const type = SCN_TRIGGERS.includes(p.type) ? p.type : 'press';
  const out = {type};
  if(type !== 'start' && typeof p.node === 'string' && p.node) out.node = p.node;
  if(SCN_VALUED.includes(type)){
    const v = Number(p.value);
    out.value = !Number.isFinite(v) ? (type === 'switchAt' ? 1 : 0) : v;
  }
  if(p.not === true) out.not = true;
  return out;
}
function cleanScenarios(v){
  if(!Array.isArray(v)) return [];
  const out = [];
  v.forEach(s=>{
    if(!s || typeof s !== 'object' || !s.when || typeof s.when !== 'object') return;
    const when = cleanPredicate(s.when);
    const type = when.type;
    const also = (Array.isArray(s.also) ? s.also : []).filter(p=> p && typeof p === 'object').slice(0, 12)
      .map(p=> Object.assign({join: SCN_JOINS.includes(p.join) ? p.join : 'and'}, cleanPredicate(p)));
    const then = (Array.isArray(s.then) ? s.then : []).map(a=>{
      if(!a || typeof a !== 'object' || !SCN_ACTIONS.includes(a.do)) return null;
      const b = {do: a.do};
      if(typeof a.node === 'string' && a.node) b.node = a.node;
      if(a.do === 'anim') b.anim = SCN_ANIMS.includes(a.anim) ? a.anim : 'pulse';
      if(a.do === 'set') b.value = Number.isFinite(Number(a.value)) && a.value !== '' && a.value !== null ? Number(a.value) : 0;
      const w = Number(a.wait);
      if(Number.isFinite(w) && w > 0) b.wait = Math.min(SCN_WAIT_MAX, Math.round(w * 10) / 10);
      return b;
    }).filter(Boolean);
    const id = typeof s.id === 'string' && s.id ? s.id : 's' + Math.random().toString(36).slice(2, 9);
    const one = {id, when, then};
    if(also.length) one.also = also;
    const name = typeof s.name === 'string' ? s.name.replace(/\s+/g, ' ').trim().slice(0, 80) : '';
    if(name) one.name = name;
    if(s.once === true && type !== 'start') one.once = true;
    out.push(one);
  });
  return out;
}
function scenarioList(){
  return (typeof SETTINGS !== 'undefined' && SETTINGS && Array.isArray(SETTINGS.scenarios)) ? SETTINGS.scenarios : [];
}
/* Held back from this reader: shown by a scenario not yet fired, or hidden by
   one that has. Asked by nodeHidden, search and the text view; nothing during
   early start-up. */
function scenarioHeld(n){
  if(!n || !readOnlyView || !scnShown) return false;
  if(scnHidden.has(n.id)) return true;
  if(scnShown.has(n.id)) return false;
  return scenarioList().some(s=> s.then.some(a=> a.do === 'show' && a.node === n.id));
}
/* Held back means not drawn at all, not a ghost. Run at the end of
   applyVisibility. */
function scenarioHoldSync(){
  if(!scnShown) return;
  const held = id=>{ const n = nodes.get(id); return !!n && scenarioHeld(n); };
  qNodes('.node').forEach(g=> g.classList.toggle('scn-held', held(g.dataset.id)));
  [...fanLayer.querySelectorAll(GROUND_PARTS), ...auraLayer.querySelectorAll('.node-aura')]
    .forEach(r=> r.classList.toggle('scn-held', held(r.dataset.id)));
  qEdges('.edge, .edge-hit, .edge-arrow, .edge-note').forEach(p=>
    p.classList.toggle('scn-held', held(p.dataset.from) || held(p.dataset.to)));
  if(studioOpen()) buildStudioIfChanged();
  scenariosMathCheck();
}
function scenariosReset(){
  scnTimers.forEach(t=> clearTimeout(t));
  scnTimers = [];
  scnShown = new Set(); scnHidden = new Set(); scnSeen = new Set(); scnInside = new Map();
  scnMathWas = new Map();
  if(mathSets.size){ const set = [...mathSets.keys()]; mathSets.clear(); readerTurned(set); }
}
/* Every "holds the number" scenario whose entry just reached it, at opening and
   after any pass that changed a sum. */
function scenariosMathCheck(){
  if(!readOnlyView || !scnShown) return;
  scenarioList().forEach(s=>{
    if(s.when.type !== 'mathIs') return;
    const n = s.when.node && nodes.get(s.when.node);
    const v = !n || !n.math ? NaN : n.math === 'result' ? n.mathValue : mathNumberOf(n.label);
    const now = Number.isFinite(v) && Math.abs(v - s.when.value) < 1e-9;
    const was = scnMathWas.get(s.id);
    scnMathWas.set(s.id, now);
    if(now && !was && !(s.once && scnSeen.has(s.id)) && (!s.also || scenarioHolds(s, 0))){ scnSeen.add(s.id); setTimeout(() => runScenario(s, 1), 0); }
  });
}

/* ---- Playing them ---- */
/* Whether a predicate holds now as a state. Pressed, finished and opened are
   moments, true only as the one just happened. */
function predicateHolds(p){
  const n = p.node && nodes.get(p.node);
  switch(p.type){
    case 'inView': return entryInSight(n) === true;
    case 'shown': return !!n && !nodeHidden(n) && !scenarioHeld(n);
    case 'hidden': return !n || nodeHidden(n) || scenarioHeld(n);
    default: return reckonedHolds(p, n) === true;
  }
}
/* The whole question, with `fired` the predicate that has just happened
   (holdsTogether, the reckoner). */
function scenarioHolds(s, fired){
  return holdsTogether([s.when].concat(s.also || []), fired, p=> predicateHolds(p));
}
function predicateIs(p, type, node, value){
  if(p.type !== type || (type !== 'start' && p.node !== node)) return false;
  return !SCN_VALUED.includes(type) || p.value === value;
}
/* Everything a trigger of this kind on this entry sets off. */
function scenariosFire(type, node, depth, value){
  if(!readOnlyView || !scnShown || (depth || 0) > SCN_DEPTH) return;
  scenarioList().forEach(s=>{
    const preds = [s.when].concat(s.also || []);
    const hit = preds.map((p, i)=> predicateIs(p, type, node, value) ? i : -1).filter(i=> i >= 0);
    if(!hit.length) return;
    if(s.also || s.when.not ? !hit.some(i=> scenarioHolds(s, i)) : false) return;
    if(s.once && scnSeen.has(s.id)) return;
    scnSeen.add(s.id);
    runScenario(s, (depth || 0) + 1);
  });
}
/* The steps in order; a step with seconds waits them after the step above
   it (or after the trigger), and the steps under it wait with it. */
function runScenario(s, depth){
  let at = 0;
  const now = [];
  s.then.forEach(a=>{
    at += (a.wait || 0) * 1000;
    if(!at){ now.push(a); return; }
    const t = setTimeout(()=>{
      scnTimers = scnTimers.filter(x=> x !== t);
      if(readOnlyView && scnShown) scenarioSteps([a], 0);
    }, at);
    scnTimers.push(t);
  });
  if(now.length) scenarioSteps(now, depth || 0);
}
function scenarioSteps(steps, depth){
  const appeared = [], went = [], anims = [];
  let counted = false;
  steps.forEach(a=>{
    const n = a.node && nodes.get(a.node);
    if(!n) return;
    if(a.do === 'show'){
      const was = scenarioHeld(n);
      scnShown.add(n.id); scnHidden.delete(n.id);
      if(was) appeared.push(n.id);
    } else if(a.do === 'hide'){
      const was = scenarioHeld(n);
      scnHidden.add(n.id);
      if(!was) went.push(n.id);
    } else if(a.do === 'fly') flyToNode(n.id);
    else if(a.do === 'anim') anims.push(a);
    else if(a.do === 'set' && n.math === 'number'){ mathSets.set(n.id, a.value); counted = true; }
  });
  /* A number changed is the chart worked out again: every sum it goes
     into, and the scenarios waiting on what they come to (mathIs). */
  if(counted) readerTurned(steps.filter(a=> a.do === 'set').map(a=> a.node));
  if(appeared.length || went.length){
    applyVisibility();
    if(typeof textViewChanged === 'function') textViewChanged();
  }
  anims.forEach(a=> playEntryAnim(a.node, a.anim, depth));
  appeared.forEach(id=> scenariosFire('shown', id, depth));
  went.forEach(id=> scenariosFire('hidden', id, depth));
}
function playEntryAnim(id, anim, depth){
  const kind = SCN_ANIMS.includes(anim) ? anim : 'pulse';
  qNodes('.node').filter(g=> g.dataset.id === id).forEach(g=>{
    const cls = 'scn-' + kind;
    SCN_ANIMS.forEach(a=> g.classList.remove('scn-' + a));
    void g.getBoundingClientRect();     // so the same one twice plays twice
    g.classList.add(cls);
    g.addEventListener('animationend', ()=> g.classList.remove(cls), {once: true});
  });
  /* What follows an animation starts when it would end, timed, so the chain
     does not stop at a hidden entry. */
  if(!scenarioList().some(s=> s.when.type === 'animEnd' && s.when.node === id)) return;
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t = setTimeout(()=>{
    scnTimers = scnTimers.filter(x=> x !== t);
    scenariosFire('animEnd', id, depth);
  }, reduced ? 0 : SCN_ANIM_MS[kind]);
  scnTimers.push(t);
}
function scenariosPressed(id){
  if(!readOnlyView || !scnShown) return;
  scenariosFire('press', id, 0);
}
/* In sight: at least half the entry on screen and not under the bar, a drawer,
   the sheet or another entry. */
function entryInSight(n){
  if(!n || scenarioHeld(n) || nodeHidden(n)) return false;
  const r = svg.getBoundingClientRect();
  if(!r.width || !r.height) return false;
  const W = window.innerWidth || document.documentElement.clientWidth;
  const H = window.innerHeight || document.documentElement.clientHeight;
  const x0 = r.left + vx + n.x*vs, y0 = r.top + vy + n.y*vs, w = n.w*vs, h = n.h*vs;
  if(!(w > 0 && h > 0)) return false;
  const K = 5;
  let seen = 0, there = 0;
  for(let i = 0; i < K; i++) for(let j = 0; j < K; j++){
    const x = x0 + (i + 0.5) * w / K, y = y0 + (j + 0.5) * h / K;
    if(x < 0 || y < 0 || x >= W || y >= H) continue;
    if(x < r.left || y < r.top || x >= r.right || y >= r.bottom) continue;
    there++;
    const e = document.elementFromPoint(x, y);
    if(!e || !(e === svg || svg.contains(e))) continue;
    const g = e.closest && e.closest('.node');
    if(g && g.dataset.id !== n.id) continue;
    seen++;
  }
  const enough = (k)=>{ const part = k / (K*K); return part >= 0.5 || part * w * h >= 0.4 * r.width * r.height; };
  /* On screen but under something is neither in nor out of sight. */
  return enough(seen) ? true : enough(there) ? 'covered' : false;
}
var scnViewAsked = false;
function scenariosInView(){
  if(!readOnlyView || !scnShown || scnViewAsked) return;
  if(!scenarioList().some(s=> s.when.type === 'inView' && !(s.once && scnSeen.has(s.id)))) return;
  scnViewAsked = true;
  requestAnimationFrame(()=>{
    scnViewAsked = false;
    if(!readOnlyView || !scnShown) return;
    const sight = new Map();
    scenarioList().forEach(s=>{
      if(s.when.type !== 'inView') return;
      const id = s.when.node;
      if(!sight.has(id)) sight.set(id, entryInSight(nodes.get(id)));
      const was = !!scnInside.get(s.id);
      const now = sight.get(id) === 'covered' ? was : sight.get(id);
      scnInside.set(s.id, now);
      if(now && !was && !(s.once && scnSeen.has(s.id)) && (!s.also || scenarioHolds(s, 0))){ scnSeen.add(s.id); runScenario(s, 1); }
    });
  });
}
/* Asked on every view move (applyTransform) and every 300 ms, since panels can
   cover an entry with the view still. */
setInterval(scenariosInView, 300);
/* The chart opened, or Play pressed: what is set off by opening it. */
function scenariosStart(){
  if(!readOnlyView || !scnShown) return;
  scenariosFire('start', null, 0);
  scenariosInView();
}
svg.addEventListener('click', ev=>{
  const g = ev.target && ev.target.closest && ev.target.closest('.node');
  if(g && g.dataset.id) scenariosPressed(g.dataset.id);
}, true);
/* The studio picking an entry: the next press on the chart is that, and
   nothing else. */
svg.addEventListener('pointerdown', ev=>{
  if(!scnPick) return;
  ev.preventDefault(); ev.stopPropagation();
  const t = document.elementFromPoint(ev.clientX, ev.clientY);
  const g = t && t.closest && t.closest('.node');
  const cb = scnPick;
  scnPick = null;
  document.body.classList.remove('scn-picking');
  /* The press is the pick only: the click and double click after it are
     swallowed. */
  scnPickedAt = performance.now();
  if(g && g.dataset.id) cb(g.dataset.id);
  else buildStudio();
}, true);
var scnPickedAt = -1e9;
function scnPickSwallows(){ return !!scnPick || performance.now() - scnPickedAt < 600; }
['click', 'dblclick', 'mousedown', 'mouseup'].forEach(type=> svg.addEventListener(type, ev=>{
  if(!scnPickSwallows()) return;
  ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation();
}, true));

/* Asked by the page as it draws, so here rather than with the studio. */
function studioPanelEl(){ return document.getElementById('studioPanel'); }
function studioOpen(){ const p = studioPanelEl(); return !!p && !p.hidden; }
scenariosReset();
if(readOnlyView){ applyVisibility(); scenariosStart(); }
