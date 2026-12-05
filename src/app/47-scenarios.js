/* ---- Scenarios: what the chart does as it is read (the owner's list of
 *      22.11, the first step of the studio in To do)
 *
 * A scenario is a trigger and what follows it. The trigger is an entry
 * pressed, coming into sight, finishing an animation, appearing or going
 * (so scenarios set each other off, in chains), or the chart opening; what
 * follows is a list of actions, each about one entry: show it, hide it,
 * fly the view to it, or play one of three animations on it, each after so
 * many seconds if it says so. They live in SETTINGS.scenarios, saved with
 * the chart:
 *
 *   {id, when: {type, node?}, once?, then: [{do, node, anim?, wait?}]}
 *
 * Only a reader sees them happen — on the site, or in the editor's reader
 * mode, which is what the studio's Play is. An entry some scenario shows
 * is held back from a reader until it has been shown: not on the chart,
 * not in the search, not in the text version, because finding it there
 * would give away what pressing is meant to reveal. The editor always
 * sees every entry, so nothing can be lost by a scenario.
 *
 * What has happened is never saved: it is the reader's own reading, and
 * opening the chart again, or Reset in the studio, starts it over. */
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
/* What sets a scenario off (the owner's list of 23.11 added the last four):
   an entry pressed, coming into sight, finishing an animation, being
   shown or hidden by another scenario — so one leads to the next — or the
   chart being opened. */
var SCN_TRIGGERS = ['press', 'inView', 'animEnd', 'shown', 'hidden', 'start', 'switchOn', 'switchOff', 'switchAt', 'mathIs'];
var SCN_TRIGGER_WORDS = ['is pressed', 'comes into view', 'finishes an animation', 'appears', 'disappears', 'the chart opens', 'is switched on', 'is switched off', 'is switched to position', 'holds the number'];
/* The two that ask a number as well (the owner's list of 30.11): a lever
   coming to a position, counted from one as its block shows it, and a
   number or a sum coming to hold a value. */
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
/* A chain of scenarios that set each other off at once — A shows B, B's
   appearing hides A, A's going shows B… — is cut here rather than left to
   run the page out of stack. One with seconds in it is a loop meant to
   run, and runs. */
var SCN_DEPTH = 24;
var SCN_WAIT_MAX = 3600;

/* One thing a scenario asks: its trigger, and since the owner's list of
   1.12 (evening) the further ones joined to it by AND or OR, each of which
   may be turned round by NOT. */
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
/* Held back from this reader: shown by some scenario that has not fired,
   or hidden by one that has. Asked by nodeHidden, the search and the text
   version; early in start-up, before this part has run, nothing is. */
function scenarioHeld(n){
  if(!n || !readOnlyView || !scnShown) return false;
  if(scnHidden.has(n.id)) return true;
  if(scnShown.has(n.id)) return false;
  return scenarioList().some(s=> s.then.some(a=> a.do === 'show' && a.node === n.id));
}
/* What the hold looks like: not the faint ghost a hidden tag leaves, but
   nothing, since a ghost is exactly what would give it away. Run at the
   end of every applyVisibility. */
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
  if(mathSets.size){ mathSets.clear(); rebuildChart(); }
}
/* Every "holds the number" scenario whose entry has just come to its
   number — at the opening, and after any pass that changed what a sum
   counts to. Asked at the end of applyVisibility, as the hold is. */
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
/* Whether what a predicate asks holds now, as a state: an entry in sight
   or on show, a switch on, a lever at a position, a number held. Pressed,
   finished and opened are moments, not states — true only as the one
   that has just happened (scenarioHolds). */
function predicateHolds(p){
  const n = p.node && nodes.get(p.node);
  switch(p.type){
    case 'inView': return entryInSight(n) === true;
    case 'shown': return !!n && !nodeHidden(n) && !scenarioHeld(n);
    case 'hidden': return !n || nodeHidden(n) || scenarioHeld(n);
    case 'switchOn': return !!n && (n.lever ? n.lever.at > 0 : !!(n.switch && n.switch.on));
    case 'switchOff': return !!n && !(n.lever ? n.lever.at > 0 : !!(n.switch && n.switch.on));
    case 'switchAt': return !!n && !!n.lever && leverValue(n.lever, n.lever.at) === p.value;
    case 'mathIs': {
      const v = !n || !n.math ? NaN : n.math === 'result' ? n.mathValue : mathNumberOf(n.label);
      return Number.isFinite(v) && Math.abs(v - p.value) < 1e-9;
    }
    default: return false;
  }
}
/* The whole question, with `fired` the predicate that has just happened:
   NOT turns one round, AND binds before OR, as it is read. */
function scenarioHolds(s, fired){
  const preds = [s.when].concat(s.also || []);
  let any = false, all = true;
  preds.forEach((p, i)=>{
    const v = (i === fired ? true : predicateHolds(p)) !== !!p.not;
    if(i > 0 && p.join === 'or'){ any = any || all; all = true; }
    all = all && v;
  });
  return any || all;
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
  if(counted) rebuildChart();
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
  /* What follows the animation starts when it ends — timed rather than
     heard, since an entry held back or hidden by its tags has nothing on
     screen to end, and the chain must not stop there. */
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
/* In sight: as much as half of the entry on the screen and not under
 * anything — not off the edge, and not under the bar, a drawer, the entry
 * sheet or another entry, which a reader cannot see through either (the
 * owner's list of 23.11). Asked of the page itself, at a grid of points
 * over the entry: what is there is the chart, or this entry, or it is
 * not seen. An entry larger than the screen is in sight once it fills
 * two fifths of the chart's part of it.
 *
 * A scenario on it fires each time it COMES into sight, so it plays
 * again when the entry has been away and comes back — unless it is one
 * that fires once. */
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
  /* On the screen but under something: neither in sight nor out of it.
     An entry a menu passed over and left was never away, and coming out
     from under it is not coming into view (the owner's list of 24.11). */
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
/* Asked on every move of the view (applyTransform), and every little
   while besides: a drawer opening, the bar coming back or a sheet rising
   can cover an entry, or uncover it, with the view standing still. */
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
  /* The press is the pick and nothing else (the owner's list of 24.11):
     the click and the double click that follow it would select the
     entry, fly to it or open its words for writing. */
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
