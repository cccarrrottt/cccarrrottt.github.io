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
/* And a name cited WITH the file it is in — "(dataOf, worker/index.js)",
 * or in CLAUDE.md "`CHART_KEYS` (`worker/chart.js`)" — must be in that
 * file's code. A name that moved to another file passed the check above,
 * since it is still somewhere; the fourth review (14.12) found three such
 * in CLAUDE.md alone. A file named by its name alone is looked for in the
 * places code lives. */
const FILE = '([\\w./-]+\\.(?:m?js|py|css|html))';
const PAIRED = [new RegExp('\\(' + NAME + ', ' + FILE + '\\)', 'g'),
                new RegExp('`([A-Za-z_$][\\w$]*)`,? \\(?`' + FILE + '`', 'g')];
const PLACES = ['', 'src/app/', 'src/core/', 'src/', 'worker/', 'worker/clouds/', 'tools/', 'tests/'];
const codeOf = new Map();
function codeIn(file){
  const at = PLACES.map(p => p + file).find(p => fs.existsSync(path.join(ROOT, p)) && fs.statSync(path.join(ROOT, p)).isFile());
  if(!at) return null;
  if(!codeOf.has(at)){
    const text = fs.readFileSync(path.join(ROOT, at), 'utf8');
    codeOf.set(at, /\.m?js$/.test(at) ? split(text).code : text);
  }
  return codeOf.get(at);
}
const notesOf = [...parsed, {f: 'CLAUDE.md', text: fs.readFileSync(path.join(ROOT, 'CLAUDE.md'), 'utf8')}]
  .map(p => p.notes ? p : Object.assign(p, {notes: [{at: 0, text: p.text}]}));
for(const {f, text, notes} of notesOf){
  for(const n of notes){
    for(const re of PAIRED){
      for(const m of n.text.matchAll(re)){
        const code = codeIn(m[2]);
        if(code !== null && new RegExp('(^|[^\\w$])' + m[1].replace(/\$/g, '\\$') + '(?![\\w$])').test(code)) continue;
        const line = text.slice(0, n.at + m.index).split('\n').length;
        found.push({file: f, line, name: m[1], in: m[2]});
      }
    }
  }
}
process.stdout.write(JSON.stringify(found));
