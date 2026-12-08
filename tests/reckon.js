/* The reckoner (src/core/reckon.js), asked directly: what a chart that
 * counts comes to, with no page and no browser. A switch, a lever, a sum
 * and a scenario's question, each in a few lines; the whole file runs in
 * well under a second, which is the point of keeping these apart from the
 * drawing. The suite still checks the same things as a reader meets them.
 *
 *     node tests/reckon.js
 */
const path = require('path');
const {pathToFileURL} = require('url');

let pass = 0, fail = 0;
function check(name, ok, detail){
  if(ok){ pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (detail === undefined ? '' : '  — ' + JSON.stringify(detail))); }
}

(async () => {
  const t0 = Date.now();
  const r = await import(pathToFileURL(path.join(__dirname, '..', 'src', 'core', 'reckon.js')).href);

  /* A pill switch. */
  check('a switch the chart starts off is off', r.switchOn({}, false) === false);
  check('pressed once, it is on', r.switchOn({}, true) === true);
  check('one the chart starts on, pressed, is off', r.switchOn({on: true}, true) === false);
  check('no switch is never on', r.switchOn(null, true) === false);

  /* A lever. */
  const L = r.leverState({look: 'lever', count: 3, at: 1, inks: ['#AA0000', 'red', null, '#00f']});
  check('a lever starts where the chart puts it', L.at === 1 && L.start === 1 && L.count === 3, L);
  check('its inks are hex colours, lowercased, one to a position', JSON.stringify(L.inks) === '["#aa0000",null,null]', L.inks);
  check('moved by a reader, it stands where they put it', r.leverState({look: 'dial', count: 4}, 3).at === 3);
  check('…and never past its ends', r.leverState({look: 'dial', count: 4}, 9).at === 3 && r.leverState({look: 'dial', count: 4}, -2).at === 0);
  check('at most LEVER_MAX positions, at least two', r.leverState({look: 'slider', count: 40}).count === r.LEVER_MAX &&
        r.leverState({look: 'slider', count: 1}).count === 2);
  check('a switch record without a look is not a lever', r.leverState({on: true}) === null);
  const V = r.leverState({look: 'slider', count: 4, from: 0, step: 0.1});
  check('a position stands for from + k × step, as a person writes it', r.leverValue(V, 3) === 0.3, r.leverValue(V, 3));
  check('one, two, three… unless given', r.leverValue(r.leverState({look: 'lever', count: 3}), 2) === 3);

  /* Numbers and sums. */
  check('a number entry may be written with a comma and a minus', r.mathNumberOf('−3,5') === -3.5);
  check('…and with its bold and colour marks', r.mathNumberOf('**{{#ff0000|42}}**') === 42);
  check('words are not a number', r.mathNumberOf('forty') === null);
  check('the operators a note may name', r.mathOpOf('*') === '×' && r.mathOpOf(':') === '÷' && r.mathOpOf('-') === '−' && r.mathOpOf('and') === null);
  check('powers first, from the right', r.mathReckon([2, 3, 2], ['^', '^']) === 512);
  check('then × ÷ %, then + −, each from the left', r.mathReckon([1, 2, 3, 4], ['+', '×', '−']) === 3);
  check('a division by nothing is no number', Number.isNaN(r.mathReckon([1, 0], ['÷'])));
  check('a result is written as a person writes it', r.mathFormat(0.1 + 0.2) === '0.3' && r.mathFormat(-2) === '−2' && r.mathFormat(NaN) === '?');

  const entries = new Map([
    ['a', {id: 'a', math: 'number', label: '10', parents: [], pos: {x: 0, y: 0}}],
    ['b', {id: 'b', math: 'number', label: '4', parents: [], pos: {x: 100, y: 0}}],
    ['c', {id: 'c', math: 'number', label: '2', parents: [], pos: {x: 200, y: 0}}],
    ['s', {id: 's', math: 'result', label: '', parents: ['c', 'a', 'b'], pos: {x: 100, y: 200}}],
    ['t', {id: 't', math: 'result', label: '', parents: ['s', 'a'], pos: {x: 100, y: 400}}],
    ['x', {id: 'x', math: 'result', label: '', parents: ['y'], pos: {x: 0, y: 0}}],
    ['y', {id: 'y', math: 'result', label: '', parents: ['x'], pos: {x: 0, y: 0}}],
    ['w', {id: 'w', label: 'words', parents: []}]
  ]);
  const notes = {'b>s': '×', 'c>s': '-', 's>t': '/'};
  const sums = r.reckonSums(entries, (from, to) => notes[from + '>' + to]);
  check('a sum is read left to right, each number by its own connector, × before −', sums.get('s').value === 10 * 4 - 2, sums.get('s'));
  check('…and the first, on the left, draws no operator', sums.get('s').first === 'a');
  check('a result drawn into a result counts as what it shows', sums.get('t').value === 10 / (10 * 4 - 2), sums.get('t'));
  check('a loop of results is no number, not a hang', Number.isNaN(sums.get('x').value) && Number.isNaN(sums.get('y').value));
  check('only results are answered', !sums.has('a') && !sums.has('w') && sums.size === 4, [...sums.keys()]);
  entries.get('b').label = '5';
  check('a number set by a scenario is counted from its new words', r.reckonSums(entries, (f, t) => notes[f + '>' + t]).get('s').value === 48);

  /* A scenario's question. */
  const lever = {lever: r.leverState({look: 'lever', count: 3}, 2)};
  check('a lever off its first position is on', r.reckonedHolds({type: 'switchOn'}, lever) === true &&
        r.reckonedHolds({type: 'switchOff'}, lever) === false);
  check('…and is at the value its position stands for', r.reckonedHolds({type: 'switchAt', value: 3}, lever) === true &&
        r.reckonedHolds({type: 'switchAt', value: 2}, lever) === false);
  check('a result holds its number', r.reckonedHolds({type: 'mathIs', value: 48}, {math: 'result', mathValue: 48}) === true);
  check('…and a number entry what its words say', r.reckonedHolds({type: 'mathIs', value: 7}, {math: 'number', label: '7'}) === true);
  check('what is in sight is not the reckoner\'s to say', r.reckonedHolds({type: 'inView'}, {}) === undefined);
  const truth = vals => (p, i) => vals[i];
  const preds = [{}, {join: 'and'}, {join: 'or'}];
  check('AND binds before OR', r.holdsTogether(preds, -1, truth([false, true, true])) === true &&
        r.holdsTogether(preds, -1, truth([true, false, false])) === false);
  check('NOT turns one round', r.holdsTogether([{}, {join: 'and', not: true}], -1, truth([true, false])) === true);
  check('the one that has just happened is true as a moment', r.holdsTogether([{}, {join: 'and'}], 0, truth([false, true])) === true);

  console.log(`\n${pass} passed, ${fail} failed — in ${Date.now() - t0} ms`);
  process.exit(fail ? 1 : 0);
})();
