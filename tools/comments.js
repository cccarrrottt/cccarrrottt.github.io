#!/usr/bin/env node
/* A comment says what is true now (the third review, 8.12.2026).
 *
 * The comments here name the code they explain — "(drawOrKeep)", "see
 * refill", `CHART_KEYS` — and that is most of what makes them worth
 * reading. It is also how they go stale: a function is renamed or taken
 * out, and the comment goes on sending the reader to something that is
 * not there. The third review found eight such, among them a function in
 * worker/index.js that had moved to worker/suggestions.js the day before.
 *
 * So a name a comment cites in one of those three ways — in parentheses,
 * after "see", or in backticks — and written as code is (camelCase), must
 * be a name the code itself uses: in the program, the chart's core, the
 * service, the build, the page or the stylesheet. A name the code no
 * longer has is reported with where it stands; the fix is the comment,
 * saying what is true now — or, for a thing gone on purpose, that it is
 * gone.
 *
 *     node tools/comments.js        (run by tools/lint.py)
 */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');

function walk(dir, ext){
  return fs.readdirSync(path.join(ROOT, dir), {withFileTypes: true}).flatMap(d =>
    d.isDirectory() ? walk(path.join(dir, d.name), ext) : ext.test(d.name) ? [path.join(dir, d.name)] : []);
}
/* A file as its code and its comments. Strings and regular expressions are
   not told apart from code, which only ever adds names to what is known,
   and so can only make this quieter, never wrong. */
function split(text){
  let code = '', i = 0;
  const notes = [];
  while(i < text.length){
    if(text.startsWith('/*', i)){
      const j = text.indexOf('*/', i + 2), end = j < 0 ? text.length : j + 2;
      notes.push({at: i, text: text.slice(i, end)}); i = end; continue;
    }
    if(text.startsWith('//', i) && !/[:\\'"`]/.test(text[i - 1] || '')){
      const j = text.indexOf('\n', i), end = j < 0 ? text.length : j;
      notes.push({at: i, text: text.slice(i, end)}); i = end; continue;
    }
    code += text[i++];
  }
  return {code, notes};
}

const SOURCES = [...walk('src/app', /\.js$/), ...walk('src/core', /\.js$/), ...walk('worker', /\.(m?js)$/)];
const ALSO = ['build.py', 'src/index.html', 'src/style.css', 'src/site/sw.js'];
const known = new Set();
const parsed = SOURCES.map(f => {
  const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const s = split(text);
  (s.code.match(/[A-Za-z_$][\w$]*/g) || []).forEach(n => known.add(n));
  return {f, text, notes: s.notes};
});
ALSO.forEach(f => { if(fs.existsSync(path.join(ROOT, f))) (fs.readFileSync(path.join(ROOT, f), 'utf8').match(/[A-Za-z_$][\w$]*/g) || []).forEach(n => known.add(n)); });

const NAME = '([a-z][a-z0-9]*[A-Z][A-Za-z0-9]*)';
const CITED = [new RegExp('\\(' + NAME + '(?=[,)]| in )', 'g'), new RegExp('\\bsee ' + NAME, 'g'), new RegExp('`' + NAME + '`', 'g')];
const found = [];
for(const {f, text, notes} of parsed){
  for(const n of notes){
    for(const re of CITED){
      for(const m of n.text.matchAll(re)){
        if(known.has(m[1])) continue;
        const line = text.slice(0, n.at + m.index).split('\n').length;
        found.push({file: f, line, name: m[1]});
      }
    }
  }
}
process.stdout.write(JSON.stringify(found));
