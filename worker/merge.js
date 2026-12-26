import {CHART_KEYS, CHART_LISTS, isRecord, itemName, baseIdOf} from './chart.js';
import {httpError} from './http.js';

/* ---- two saves made on one chart ------------------------------------- */

/* Three-way merge of base, theirs and mine by value: one side's change is
   taken, equal changes once, different ones refuse the save naming what
   collided. A list's unit is its record (CHART_LISTS), the settings' unit a
   field. */
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export function mergeList(part, b, t, m, say){
  const named = list => {
    const out = new Map();
    for(const item of list || []){
      const k = itemName(part, item);
      if(k === null || out.has(k)) return null;
      out.set(k, item);
    }
    return out;
  };
  const B = named(b), T = named(t), M = named(m);
  if(!B || !T || !M){ say({region: part}); return t; }
  const keep = new Map();
  const collide = k => say({region: part, item: k.split('\u0000').join(' → ')});
  for(const [k, ti] of T){
    const bi = B.get(k), mi = M.get(k);
    if(mi === undefined){
      if(bi === undefined) keep.set(k, ti);          // theirs added it
      else if(!same(bi, ti)) collide(k);             // they changed what mine took out
      continue;                                      // else mine took it out
    }
    if(same(mi, ti) || same(mi, bi)) keep.set(k, ti);
    else if(same(ti, bi)) keep.set(k, mi);
    else collide(k);
  }
  // What mine added goes after the item it follows in mine.
  let after = null;
  const order = [...keep.keys()];
  for(const [k, mi] of M){
    if(T.has(k)){ after = k; continue; }
    const bi = B.get(k);
    if(bi === undefined){
      order.splice(after === null ? 0 : order.indexOf(after) + 1, 0, k);
      keep.set(k, mi);
      after = k;
    } else if(!same(bi, mi)) collide(k);             // mine changed what they took out
  }
  return order.filter(k => keep.has(k)).map(k => keep.get(k));
}
export function mergeRecord(part, b, t, m, say){
  b = b || {}; t = t || {}; m = m || {};
  const out = {};
  const fields = [...Object.keys(t), ...Object.keys(m).filter(k => !(k in t)), ...Object.keys(b).filter(k => !(k in t) && !(k in m))];
  for(const k of fields){
    const strokes = part === 'settings' && k === 'ink' && [b[k], t[k], m[k]].every(v => v === undefined || Array.isArray(v));
    const v = strokes && !same(m[k], b[k]) && !same(m[k], t[k]) && !same(t[k], b[k])
      ? mergeStrokes(b[k], t[k], m[k])
      : mergeOne(b[k], t[k], m[k], () => say({region: part, item: k}));
    if(v !== undefined) out[k] = v;
  }
  return out;
}
/* Ink strokes are only added or erased whole, so they merge as a multiset keyed
   by content. */
export const strokeName = s => JSON.stringify(s);
export function mergeStrokes(b, t, m){
  const counts = list => (list || []).reduce((c, s) => c.set(strokeName(s), (c.get(strokeName(s)) || 0) + 1), new Map());
  const B = counts(b), M = counts(m);
  // What mine rubbed out: as many of each as base had more than mine.
  const gone = new Map([...B].map(([k, n]) => [k, n - (M.get(k) || 0)]).filter(([, n]) => n > 0));
  const out = [];
  for(const s of t || []){
    const k = strokeName(s);
    if(gone.get(k) > 0){ gone.set(k, gone.get(k) - 1); continue; }
    out.push(s);
  }
  // What mine drew: as many of each as mine has more than base.
  const drawn = new Map([...M].map(([k, n]) => [k, n - (B.get(k) || 0)]).filter(([, n]) => n > 0));
  for(const s of m || []){
    const k = strokeName(s);
    if(drawn.get(k) > 0){ drawn.set(k, drawn.get(k) - 1); out.push(s); }
  }
  return out;
}
export function mergeOne(b, t, m, collide){
  if(same(m, b) || same(m, t)) return t;
  if(same(t, b)) return m;
  collide();
  return t;
}
export function mergeCharts(base, theirs, mine){
  const out = {}, conflicts = [];
  const say = c => conflicts.push(c);
  for(const k of CHART_KEYS){
    const b = base[k], t = theirs[k], m = mine[k];
    let v;
    if(same(m, b) || same(m, t)) v = t;
    else if(same(t, b)) v = m;
    else if(CHART_LISTS[k]) v = mergeList(k, b, t, m, say);
    else if(k === 'settings') v = mergeRecord(k, b, t, m, say);
    else { say({region: k}); v = t; }
    if(v !== undefined) out[k] = v;
  }
  if(conflicts.length){
    const e = httpError(409, 'the repository has a newer chart, and it changed ' +
      (conflicts.length === 1 ? 'something' : conflicts.length + ' things') + ' this save changed too.');
    e.conflicts = conflicts;
    throw e;
  }
  return out;
}

/* Names an entry or connector refers to. A connector with an empty end is a
   bar's and names nothing. */
export function namesIn(chart){
  const ids = new Set(), refs = [];
  // A connector drawn again from one entry names it again ("A~~2"), and is a name of A.
  const say = (region, item, to) => { if(typeof to === 'string' && to) refs.push({region, item, to: baseIdOf(to)}); };
  for(const e of chart.nodes || []){
    if(!isRecord(e)) continue;
    if(typeof e.id === 'string') ids.add(e.id);
    [].concat(e.parent || []).forEach(p => say('nodes', e.id, p));
    if(Array.isArray(e.members)) e.members.forEach(m => say('nodes', e.id, m));
    if(isRecord(e.leader)){ say('nodes', e.id, e.leader.from); say('nodes', e.id, e.leader.to); }
  }
  for(const e of chart.splits || []){
    if(!isRecord(e)) continue;
    if(typeof e.id === 'string') ids.add(e.id);
    say('splits', e.id, e.from);
  }
  for(const s of chart.connectors || []){
    if(!isRecord(s)) continue;
    const item = `${s.from} → ${s.to}`;
    say('connectors', item, s.from); say('connectors', item, s.to);
  }
  for(const s of chart.edgeStyles || []){
    if(!isRecord(s)) continue;
    const item = `${s.from} → ${s.to}`;
    say('edgeStyles', item, s.from); say('edgeStyles', item, s.to);
  }
  return {ids, refs};
}
export function looseEnds(chart){
  const {ids, refs} = namesIn(chart);
  return refs.filter(r => !ids.has(r.to));
}
/* Only a loose end the merge itself made is refused; one already in either
   side's chart is let through. */
export function mergeLeftLooseEnds(merged, theirs, mine){
  const key = r => `${r.region}\u0000${r.item}\u0000${r.to}`;
  const had = new Set();
  for(const side of [theirs, mine]) looseEnds(side).forEach(r => had.add(key(r)));
  return looseEnds(merged).filter(r => !had.has(key(r)));
}
