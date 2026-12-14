/* The chart's reckoner: what a chart that counts comes to, worked out from
   the chart and from what a reader has done to it, and nothing else.

   A switch is on or off, a lever stands at a position, a number entry
   holds a number and a result holds what is drawn into it. What the chart
   starts them at is the chart's; what a reader has pressed, moved or had a
   scenario set is theirs alone and never saved (switchFlips, switchSteps,
   mathSets, 02-model.js). Until 0.31.0 all of it was worked out inside the
   drawing — buildModel and the parts that draw a switch's pill — so it
   could be asked only of a page that had drawn a chart, and a reader's
   press redrew the whole chart to find out what one entry now was.

   Here it is functions of their arguments, a part of the page like the
   chart's core (src/core/chart.js, whose rules it keeps: no `import`, no
   name from another part, no page). The page draws what these say;
   tests/reckon.js asks them directly, in Node, in milliseconds. */

/* A lever (the owner's list of 29.11, evening): an object of its own,
   with no words, a number of positions and a look, which a press moves
   on by one. opts.switch with a `look` is one; the pill switch of 25.11,
   without, is still drawn as it was. */
export const LEVER_LOOKS = ['lever', 'slider', 'dial'];
export const LEVER_MAX = 8;
const INK = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

/* A lever's state, from its switch record and where a reader has moved it
   (undefined when they have not): how many positions, where it starts,
   where it stands, the colour it wears at each, and the values the
   positions stand for. Null when the record is not a lever's. Whether the
   entry may be a lever at all is its shape's question, the page's. */
export function leverState(sw, moved){
  if(!sw || typeof sw !== 'object' || !LEVER_LOOKS.includes(sw.look)) return null;
  const count = Math.max(2, Math.min(LEVER_MAX, Math.round(+sw.count) || 2));
  const clampAt = v => Math.max(0, Math.min(count - 1, Math.round(+v) || 0));
  const start = clampAt(sw.at);
  const at = moved === undefined ? start : clampAt(moved);
  const inks = Array.isArray(sw.inks) ? sw.inks.slice(0, count).map(c => (typeof c === 'string' && INK.test(c)) ? c.toLowerCase() : null) : [];
  /* What its positions stand for (the owner's list of 1.12): a range of
     values a step apart, from `from`, the first at the first position.
     One, two, three… unless given, which is how they were counted. */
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

/* A number to count with (the owner's list of 29.11, evening): an entry
   whose words are one number, or the result of the numbers drawn into
   it. What it holds is worked out every pass from the chart, never
   written into it, as a merge's colours are. */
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
/* A written-out sum, worked as a calculator does: ^ first, from the
   right; then ×, ÷ and %, then + and −, each from the left. vals has one
   more number than ops. */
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
/* Every result's number, from what is drawn into it. `entries` is a Map of
   id to {math, label, parents, pos} — a number's label being what it holds
   now, a scenario's number included — and noteOf(from, to) the note on
   the connector between two. The numbers are taken in reading order —
   left to right, and top to bottom where two stand level — and each is
   put to what came before by the operator on its own connector, as a
   calculator reads a sum written out (the owner's word of 29.11,
   evening). The first is taken as it is: the operator between two
   numbers is on the second's connector, and the first's draws none (the
   owner's list of 30.11). A result drawn into another counts as the
   number it shows; one drawn into itself, round any loop, is NaN.

   Answers a Map of each result's id to {value, first}, first being the
   id whose connector draws no operator. */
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

/* Whether a predicate about a switch, a lever or a number holds of an
   entry as reckoned (n: {switch, lever, math, label, mathValue}), or
   undefined for a predicate about something else — what is in sight or
   on show is the drawing's to say. */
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
/* A scenario's whole question, given what each of its predicates says
   (holds(p, i)), with `fired` the one that has just happened, which is
   true as a moment: NOT turns one round, AND binds before OR, as it is
   read. */
export function holdsTogether(preds, fired, holds){
  let any = false, all = true;
  preds.forEach((p, i) => {
    const v = (i === fired ? true : holds(p, i)) !== !!p.not;
    if(i > 0 && p.join === 'or'){ any = any || all; all = true; }
    all = all && v;
  });
  return any || all;
}
