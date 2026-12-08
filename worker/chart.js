import {enc} from './config.js';

/* ---- the file -------------------------------------------------------- */

/* src/chart.json: the chart as JSON, the file the page's own chartJsonText
   writes. A save sends that text whole; it is read here with JSON.parse,
   checked to be a chart, and written back by chartText, so what is
   committed is always one item to a line whatever the page sent.

   Until 0.23 the chart was src/data.js, eight `const` statements that the
   page RAN, and a save sent the text of each — so this service carried a
   parser of its own (parseRegion) to make sure nothing in a save could do
   anything when it ran but exist. JSON is data by construction, and the
   page reads it with JSON.parse from an element a browser does not run;
   there is nothing left here to be sure of but the shape. */

/* The parts of a chart, in the order the file is written. Every list is
   one of records, and each record is named by what CHART_LISTS says; that
   name is what a merge goes by. */
export const CHART_KEYS = ['$schema', 'format', 'nodes', 'edgeStyles', 'stickers', 'media', 'comments', 'tagCats', 'refs', 'settings'];
export const CHART_LISTS = {
  nodes: e => e.id,
  edgeStyles: e => (typeof e.from === 'string' && typeof e.to === 'string') ? e.from + '\u0000' + e.to : null,
  stickers: e => e.key,
  media: e => e.key,
  comments: e => e.id,
  tagCats: e => e.name,
  refs: e => e.key
};
export function itemName(part, item){
  const k = CHART_LISTS[part](item);
  return typeof k === 'string' ? k : null;
}
export const isRecord = v => !!v && typeof v === 'object' && !Array.isArray(v);

/* The chart in a text, or an Error saying what it is not. Only the shape is
   asked: a record, with only the parts above, each list a list of records,
   the settings a record and the form a whole number. What may stand inside
   a record is the schema's to say (src/site/chart.schema.json, which CI
   holds the repository's chart to); nothing in one can do anything here. */
export function readChart(text){
  if(typeof text !== 'string') throw new Error('it is not text');
  let c;
  try{ c = JSON.parse(text); }catch(e){ throw new Error('it is not JSON that parses'); }
  if(!isRecord(c)) throw new Error('it is not a record');
  for(const k of Object.keys(c)){
    if(CHART_KEYS.indexOf(k) < 0) throw new Error(`it has a part no chart has, "${k}"`);
  }
  if(!Array.isArray(c.nodes)) throw new Error('it has no list of entries');
  for(const part of Object.keys(CHART_LISTS)){
    if(c[part] === undefined) continue;
    if(!Array.isArray(c[part])) throw new Error(`its ${part} are not a list`);
    if(!c[part].every(isRecord)) throw new Error(`its ${part} are not all records`);
  }
  if(c.settings !== undefined && !isRecord(c.settings)) throw new Error('its settings are not a record');
  if(c.format !== undefined && !(Number.isInteger(c.format) && c.format >= 1)) throw new Error('its form is not a whole number');
  if(c.$schema !== undefined && typeof c.$schema !== 'string') throw new Error('its $schema is not text');
  return c;
}

/* The file's text: the parts in their order, a list one record to a line.
   The same text as chartJsonText in the page (22-file-comments.js), which
   the suite holds it to, so a save of an unchanged chart is the same bytes
   and a save of one edit is a commit of one line. */
export function chartText(c){
  const keys = CHART_KEYS.filter(k => c[k] !== undefined);
  return '{\n' + keys.map((k, i) => {
    const v = c[k], end = i < keys.length - 1 ? ',' : '';
    return Array.isArray(v) && v.length
      ? `  ${JSON.stringify(k)}: [\n${v.map(x => '    ' + JSON.stringify(x)).join(',\n')}\n  ]${end}`
      : `  ${JSON.stringify(k)}: ${JSON.stringify(v)}${end}`;
  }).join('\n') + '\n}\n';
}

// What git calls a file's contents, so it can be compared with the id the
// page was built with (build.py computes the same thing).
export async function blobSha(text){
  const body = enc.encode(text);
  const head = enc.encode(`blob ${body.length}\0`);
  const all = new Uint8Array(head.length + body.length);
  all.set(head); all.set(body, head.length);
  const d = new Uint8Array(await crypto.subtle.digest('SHA-1', all));
  return Array.from(d, b => b.toString(16).padStart(2, '0')).join('');
}
