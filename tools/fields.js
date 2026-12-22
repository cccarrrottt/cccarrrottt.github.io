#!/usr/bin/env node
/* The lists of what a chart holds, written from the schema into the core.
 *
 *   node tools/fields.js           write them
 *   node tools/fields.js --check   exit 1 if the core is behind the schema
 *
 * src/site/chart.schema.json says what the file holds; the page and the
 * write service need the same as lists (the parts in their order, the
 * settings a file carries, a template's keys). Written here from the
 * schema, between the marks in src/core/chart.js, so a field is added in
 * one place. build_guard runs --check.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SCHEMA = path.join(ROOT, 'src', 'site', 'chart.schema.json');
const CORE = path.join(ROOT, 'src', 'core', 'chart.js');
const OPEN = '/* ---- from the schema: written by tools/fields.js, not by hand ---- */\n';
const CLOSE = '/* ---- end of what the schema says ---- */\n';

function written(schema){
  const top = schema.properties;
  const settings = schema.definitions.settings.properties;
  const templates = settings.nodeTemplates;
  const words = {};
  for(const k of Object.keys(top)) if(top[k].title) words[k] = top[k].title;
  const list = a => '[' + a.map(x => JSON.stringify(x)).join(', ') + ']';
  return OPEN
    + '/* The parts of a chart, in the order the file is written. */\n'
    + `export const CHART_KEYS = ${list(Object.keys(top))};\n`
    + '/* What each part is called where a person reads it. */\n'
    + `export const CHART_PART_WORDS = ${JSON.stringify(words)};\n`
    + '/* Every setting a chart file carries, besides its format. */\n'
    + `export const SETTINGS_FILE_KEYS = ${list(Object.keys(settings).filter(k => k !== 'format'))};\n`
    + '/* A template is an entry\'s look under a name, and only that. */\n'
    + `export const TEMPLATE_KEYS = ${list(templates.items.properties.opts.propertyNames.enum)};\n`
    + `export const NODE_TEMPLATES_MAX = ${templates.maxItems};\n`
    + CLOSE;
}

const schema = JSON.parse(fs.readFileSync(SCHEMA, 'utf8'));
const core = fs.readFileSync(CORE, 'utf8');
const a = core.indexOf(OPEN), b = core.indexOf(CLOSE);
if(a < 0 || b < a){ console.error('fields: src/core/chart.js has no marks to write between'); process.exit(1); }
const next = core.slice(0, a) + written(schema) + core.slice(b + CLOSE.length);
if(process.argv.includes('--check')){
  if(next !== core){ console.error('fields: src/core/chart.js is behind the schema; run node tools/fields.js'); process.exit(1); }
  console.log('fields: the core says what the schema says');
} else if(next !== core){
  fs.writeFileSync(CORE, next);
  console.log('fields: written');
} else console.log('fields: nothing to write');
