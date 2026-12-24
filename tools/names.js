#!/usr/bin/env node
/* A name says what a thing is for, never when it was made.
 *
 * A scenario called "this round" or "the owner's list of 23.10", a test
 * file called after a month, a comment that sends the reader to a date:
 * none of them says what is checked or why, and in a log they are noise.
 * So the suite's files and scenarios are named by their subject, and the
 * program's comments carry no dates — the CHANGELOG and git keep those.
 *
 *     node tools/names.js        (run by tools/lint.py)
 */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');

const DAY = '(?<![\\d.])(?:[1-9]|[12]\\d|3[01])\\.(?:1[0-2]|0?[1-9])(?![\\d.]?\\d)';
const DATE = new RegExp(DAY + '|\\b20\\d\\d-[01]\\d-[0-3]\\d\\b');
const MONTH = /\b(?:january|february|march|april|june|july|august|september|october|november|december)\b/i;
const NO_SUBJECT = /^(?:this round\b|the review pass\b|the owner's (?:\w+ )?(?:list|video|word)s? of\b|the (?:\w+ )?review\b)/i;
/* A date inside a comment, as the comments wrote them: "the owner's list
   of 4.12", "(8.12)", "since 25.11", "4.12:" at the head of a line. Bare,
   only the last months of a year count, since 1.6 in a comment is a number. */
const LATE = '(?<![\\d.])(?:[1-9]|[12]\\d|3[01])\\.1[0-2](?![\\d.]?\\d)';
const DATED_NOTE = new RegExp(
  "\\b(?:list|lists|word|note|sketch|video|screenshot|review|ask|choice)\\s+(?:of|on)\\s+" + DAY +
  '|\\b(?:of|on|since|until|from|before|after)\\s+' + LATE +
  '|\\(\\s*' + LATE + '(?:,\\s*(?:evening|night|afternoon|late))?\\s*[),;:]' +
  '|^\\s*(?:\\*|//|/\\*)?\\s*' + LATE + '(?:,\\s*\\w+)?:');

const found = [];
const lineOf = (text, at) => text.slice(0, at).split('\n').length;

const scenDir = path.join(ROOT, 'tests', 'scenarios');
for(const f of fs.readdirSync(scenDir).sort()){
  const rel = path.join('tests', 'scenarios', f);
  if(MONTH.test(f) || /\b(?:rounds?|lists?)\b/.test(f.replace(/[-.]/g, ' ')))
    found.push({file: rel, line: 1, what: `the file "${f}" is named by when, not by what it checks`});
  const text = fs.readFileSync(path.join(scenDir, f), 'utf8');
  const re = /\bscenario\(\s*(["'`])((?:\\.|(?!\1)[\s\S])*)\1/g;
  let m;
  while((m = re.exec(text))){
    const name = m[2];
    if(DATE.test(name) || MONTH.test(name) || NO_SUBJECT.test(name))
      found.push({file: rel, line: lineOf(text, m.index), what: `the scenario "${name.slice(0, 60)}" is named by when, not by what it checks`});
  }
}

/* Comments only: a number like 4.12 in code is a number. */
function notes(text, ext){
  const out = [];
  const pairs = ext === '.html' ? [['<!--', '-->'], ['/*', '*/']] : [['/*', '*/']];
  for(const [open, close] of pairs){
    let i = 0;
    while((i = text.indexOf(open, i)) >= 0){
      const j = text.indexOf(close, i + open.length), end = j < 0 ? text.length : j + close.length;
      out.push({at: i, text: text.slice(i, end)}); i = end;
    }
  }
  if(ext !== '.css' && ext !== '.html'){
    const re = /(^|[^:\\'"`/])\/\/[^\n]*/g; let m;
    while((m = re.exec(text))) out.push({at: m.index + m[1].length, text: m[0].slice(m[1].length)});
  }
  return out;
}
function walk(dir, ext){
  return fs.readdirSync(path.join(ROOT, dir), {withFileTypes: true}).flatMap(d =>
    d.isDirectory() ? walk(path.join(dir, d.name), ext) : ext.test(d.name) ? [path.join(dir, d.name)] : []);
}
const kept = ['src/app', 'src/core', 'src/site', 'worker'].flatMap(d => walk(d, /\.(js|mjs)$/))
  .concat(['src/index.html', 'src/style.css', 'build.py'].filter(f => fs.existsSync(path.join(ROOT, f))))
  // The version log is a history, and says so.
  .filter(f => !/20-about\.js$/.test(f));
for(const rel of kept){
  const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const ext = path.extname(rel);
  const list = ext === '.py'
    ? [...text.matchAll(/#[^\n]*/g)].map(m => ({at: m.index, text: m[0]}))
    : notes(text, ext);
  for(const n of list){
    n.text.split('\n').forEach((l, k) => {
      if(DATED_NOTE.test(l)) found.push({file: rel, line: lineOf(text, n.at) + k, what: 'a comment dated rather than said: ' + l.trim().slice(0, 70)});
    });
  }
}
process.stdout.write(JSON.stringify(found));
