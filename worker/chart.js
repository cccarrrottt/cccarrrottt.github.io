import {enc} from './config.js';

/* ---- the file -------------------------------------------------------- */

/* src/chart.json: read with JSON.parse, checked to be a chart, and rewritten
   with the core's chartText, so a commit is always one item to a line. */

/* The file's shape is the core's (src/core/chart.js); what is the service's
   alone is below. */
import {CHART_KEYS} from '../src/core/chart.js';
export {CHART_KEYS, CONNECTORS_FORM, chartText, baseIdOf, connectorsLifted} from '../src/core/chart.js';

/* Every list of a chart is one of records, and each record is named by
   what CHART_LISTS says; that name is what a merge goes by. */
export const CHART_LISTS = {
  nodes: e => e.id,
  // Points on connectors, apart from the entries since form 6.
  splits: e => e.id,
  // A line by its two ends; a second one between them as "A~~2".
  connectors: e => (typeof e.from === 'string' && typeof e.to === 'string')
    ? e.from + (Number.isInteger(e.again) && e.again > 1 ? '~~' + e.again : '') + '\u0000' + e.to : null,
  // Before form 8: a line's look, apart from the line.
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
   checked here; the schema (src/site/chart.schema.json) governs the records. */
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
