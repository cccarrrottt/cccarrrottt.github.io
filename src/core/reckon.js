/* The reckoner: what a counting chart comes to (switches, levers, numbers,
   results), from the chart and the reader's own presses (switchFlips,
   switchSteps, mathSets — never saved). Pure functions under the core's rules,
   so tests/reckon.js runs them in Node. */

/* A lever: opts.switch with a `look`; a press moves it on by one. Without a
   look it is the pill switch. */
export const LEVER_LOOKS = ['lever', 'slider', 'dial'];
export const LEVER_MAX = 8;
const INK = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

/* A lever's state from its record and where a reader moved it, or null when the
   record is not a lever's. */
export function leverState(sw, moved){
  if(!sw || typeof sw !== 'object' || !LEVER_LOOKS.includes(sw.look)) return null;
  const count = Math.max(2, Math.min(LEVER_MAX, Math.round(+sw.count) || 2));
  const clampAt = v => Math.max(0, Math.min(count - 1, Math.round(+v) || 0));
  const start = clampAt(sw.at);
  const at = moved === undefined ? start : clampAt(moved);
  const inks = Array.isArray(sw.inks) ? sw.inks.slice(0, count).map(c => (typeof c === 'string' && INK.test(c)) ? c.toLowerCase() : null) : [];
  /* Position values: from `from`, a step apart; 1, 2, 3… by default. */
  const from = Number.isFinite(+sw.from) && sw.from !== null && sw.from !== '' ? +sw.from : 1;
  const step = Number.isFinite(+sw.step) && +sw.step !== 0 ? +sw.step : 1;
  return {look: sw.look, count, at, start, inks, from, step};
}
/* The value a lever's position stands for, rounded as a person writes
   it: a step of 0.1 does not come out 0.30000000000000004. */
export function leverValue(L, k){
  return Math.round((L.from + k * L.step) * 1e6) / 1e6;
}
/* A pill switch is on when the chart starts it on and the reader has not
   pressed it, or the other way round. */
export function switchOn(sw, flipped){
  return !!sw && (!!sw.on !== !!flipped);
}

/* A number entry: its label is one number, or the result of what is drawn into
   it, reckoned every pass and never written. */
export const MATH_OPS = new Map([['+', '+'], ['-', '−'], ['−', '−'], ['×', '×'], ['*', '×'], ['x', '×'], ['÷', '÷'], ['/', '÷'], [':', '÷'], ['^', '^'], ['%', '%']]);
/* The words without their bold, colour and size marks. Not stripMarkup,
   which is the page's, and not ready when the first chart is built. */
export function mathPlain(text){
  return String(text || '').replace(/\{\{[^|{}]*\|/g, '').replace(/\}\}/g, '').replace(/\*+/g, '');
}
/* The number an entry's words are, or null: one decimal number, with a
   comma allowed for the point and a minus in front. */
export function mathNumberOf(text){
  const t = mathPlain(text).replace(/\s+/g, '').replace(/−/g, '-').replace(',', '.');
  if(!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t)) return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : null;
}
/* The operator a connector's note names, or null. */
export function mathOpOf(note){
  const raw = String(note || '').trim();
  if(MATH_OPS.has(raw)) return MATH_OPS.get(raw);
  const t = mathPlain(raw).trim();
  return MATH_OPS.get(t) || null;
}
/* A sum as a calculator reads it: ^ first from the right, then × ÷ %, then + −.
   vals has one more number than ops. */
export function mathReckon(vals, ops){
  const v = vals.slice(), o = ops.slice();
  const fold = (which, apply, fromRight) => {
    for(let k = fromRight ? o.length - 1 : 0; fromRight ? k >= 0 : k < o.length; ){
      if(!which.includes(o[k])){ k += fromRight ? -1 : 1; continue; }
      v.splice(k, 2, apply(o[k], v[k], v[k + 1]));
      o.splice(k, 1);
      if(fromRight) k--;
    }
  };
  fold(['^'], (op, a, b) => Math.pow(a, b), true);
  fold(['×', '÷', '%'], (op, a, b) => op === '×' ? a * b : b === 0 ? NaN : op === '÷' ? a / b : a % b, false);
  fold(['+', '−'], (op, a, b) => op === '+' ? a + b : a - b, false);
  return v[0];
}
export function mathFormat(v){
  if(!Number.isFinite(v)) return '?';
  const s = String(+v.toPrecision(12));
  return s.replace('-', '−');
}
/* Every result's number. entries: Map id → {math, label, parents, pos};
   noteOf(from, to) is the connector's note. Inputs are read left to right (top
   to bottom when level), each joined by the operator on its own connector; the
   first carries none. A result inside a loop is NaN. Answers Map id → {value,
   first}. */
export function reckonSums(entries, noteOf){
  const memo = new Map(), out = new Map();
  const valueOf = (id, seen) => {
    if(memo.has(id)) return memo.get(id);
    const n = entries.get(id);
    if(!n || !n.math) return NaN;
    if(n.math === 'number'){ const v = mathNumberOf(n.label); memo.set(id, v === null ? NaN : v); return memo.get(id); }
    if(seen.has(id)) return NaN;
    seen.add(id);
    const ins = (n.parents || []).map(p => entries.get(p)).filter(p => p && p.math);
    const at = p => p.pos || {x: 0, y: 0};
    ins.sort((a, b) => (at(a).x - at(b).x) || (at(a).y - at(b).y));
    const vals = [], ops = [];
    ins.forEach((p, k) => {
      const x = valueOf(p.id, seen);
      if(k > 0) ops.push(mathOpOf(noteOf(p.id, id)) || '+');
      vals.push(x);
    });
    const v = vals.length ? mathReckon(vals, ops) : NaN;
    seen.delete(id);
    memo.set(id, v);
    out.set(id, {value: v, first: ins.length ? ins[0].id : null});
    return v;
  };
  entries.forEach((n, id) => { if(n && n.math === 'result') valueOf(id, new Set()); });
  return out;
}

/* ---- what a scenario asks of it ---- */

/* Whether a predicate about a switch, lever or number holds of n; undefined for
   predicates the drawing must answer. */
export function reckonedHolds(p, n){
  const on = n => !!n && (n.lever ? n.lever.at > 0 : !!(n.switch && n.switch.on));
  switch(p.type){
    case 'switchOn': return on(n);
    case 'switchOff': return !!n && !on(n);
    case 'switchAt': return !!n && !!n.lever && leverValue(n.lever, n.lever.at) === p.value;
    case 'mathIs': {
      const v = !n || !n.math ? NaN : n.math === 'result' ? n.mathValue : mathNumberOf(n.label);
      return Number.isFinite(v) && Math.abs(v - p.value) < 1e-9;
    }
    default: return undefined;
  }
}
/* A scenario's question from its predicates: `fired` is true as a moment, NOT
   applies to one, AND binds before OR. */
export function holdsTogether(preds, fired, holds){
  let any = false, all = true;
  preds.forEach((p, i) => {
    const v = (i === fired ? true : holds(p, i)) !== !!p.not;
    if(i > 0 && p.join === 'or'){ any = any || all; all = true; }
    all = all && v;
  });
  return any || all;
}
