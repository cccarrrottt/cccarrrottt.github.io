/* The chart's core: what a chart is as a file, shared by the page and the write
   service so both write the same bytes. The service imports it as an ES module;
   the build drops `export` and puts it first in the program. Hence: no
   `import`, no DOM or fetch, no name from another part. Migrations live in the
   page (02-model.js): the service never migrates. */

/* ---- from the schema: written by tools/fields.js, not by hand ---- */
/* The parts of a chart, in the order the file is written. */
export const CHART_KEYS = ["$schema", "format", "nodes", "splits", "connectors", "edgeStyles", "stickers", "media", "comments", "tagCats", "refs", "settings"];
/* What each part is called where a person reads it. */
export const CHART_PART_WORDS = {"format":"the chart’s form","nodes":"entries","splits":"split points","connectors":"connectors","edgeStyles":"connector styles","stickers":"stickers","media":"pictures","comments":"comments","tagCats":"tag categories","refs":"references","settings":"the chart’s settings"};
/* Every setting a chart file carries, besides its format. */
export const SETTINGS_FILE_KEYS = ["refColor", "legend", "legendNames", "legendHidden", "legendAdded", "legendOwn", "legendIcons", "tagColors", "groundColors", "figures", "mediaTypes", "ink", "fonts", "refStyle", "refBold", "refItalic", "presets", "scenarios", "hops", "embed", "background", "nodeTemplates", "formerIds", "title", "description", "tagline", "logo", "logoPlace", "about"];
/* A template is an entry's look under a name, and only that. */
export const TEMPLATE_KEYS = ["colors", "bg", "border", "decor", "square", "font", "fontSize", "align", "size", "card", "figure", "ports", "switch", "math", "multi", "popCard"];
export const NODE_TEMPLATES_MAX = 60;
/* ---- end of what the schema says ---- */
/* The file's text, one record to a line: an unchanged chart saves the same
   bytes and one edit is a one-line commit. */
export function chartText(c){
  const keys = CHART_KEYS.filter(k => c[k] !== undefined);
  return '{\n' + keys.map((k, i) => {
    const v = c[k], end = i < keys.length - 1 ? ',' : '';
    return Array.isArray(v) && v.length
      ? `  ${JSON.stringify(k)}: [\n${v.map(x => '    ' + JSON.stringify(x)).join(',\n')}\n  ]${end}`
      : `  ${JSON.stringify(k)}: ${JSON.stringify(v)}${end}`;
  }).join('\n') + '\n}\n';
}

/* An entry has named fields: a record in the file, an Entry in the page (read
   through idOf, labelOf, optsOf, setField…). A list is still accepted
   everywhere, and entryInMemory makes an Entry of anything. An Entry still
   answers [0]…[6] and serializes as its record, so nothing comparing entries
   can tell them apart. */
/* A second connector between the same two entries names the parent again:
   "A~~2", "A~~3". Asking for such a name gets A. */
export const AGAIN = '~~';
export function baseIdOf(p){
  const i = typeof p === 'string' ? p.indexOf(AGAIN) : -1;
  return i > 0 ? p.slice(0, i) : p;
}
export const ENTRY_FIELDS = ['id', 'label', 'parent', 'edgeLabel', 'note', 'shape'];
const PLACES = ENTRY_FIELDS.concat(['opts']);
export class Entry {
  constructor(id, label, parent, edgeLabel, note, shape, opts){
    this.id = id; this.label = label;
    this.parent = parent === undefined ? null : parent;
    this.edgeLabel = edgeLabel === undefined ? null : edgeLabel;
    this.note = note === undefined ? null : note;
    this.shape = shape === undefined ? null : shape;
    this.opts = (opts && typeof opts === 'object') ? opts : undefined;
  }
  get length(){ return 7; }
  slice(a, b){ return PLACES.map(k => this[k]).slice(a, b); }
  [Symbol.iterator](){ return PLACES.map(k => this[k])[Symbol.iterator](); }
  toJSON(){ return recordOfEntry(this); }
}
PLACES.forEach((k, i) => Object.defineProperty(Entry.prototype, i, {
  get(){ return this[k]; }, set(v){ this[k] = v; }
}));
const isList = e => Array.isArray(e);
/* Whether a value is an entry in either form. */
export const isEntry = e => isList(e) || e instanceof Entry;
const at = k => PLACES.indexOf(k);
export function entryField(e, k){ return e ? (isList(e) ? e[at(k)] : e[k]) : undefined; }
export const idOf = e => entryField(e, 'id');
export const labelOf = e => entryField(e, 'label');
export const parentOf = e => entryField(e, 'parent');
export const noteOf = e => entryField(e, 'note');
export const shapeOf = e => entryField(e, 'shape');
/* Its options as they stand, or null: the object itself, so a change
   made to it is made to the entry. */
export function optsOf(e){
  const o = entryField(e, 'opts');
  return (o && typeof o === 'object') ? o : null;
}
export function setField(e, k, v){
  if(isList(e)) e[at(k)] = v; else e[k] = v;
}
/* Its options, made if it has none, to be written to. */
export function ownOpts(e){
  let o = optsOf(e);
  if(!o){ o = {}; setField(e, 'opts', o); }
  return o;
}
/* Any form of entry as an Entry; an Entry is copied, its options shared. */
export function entryInMemory(x){
  if(x instanceof Entry || isList(x)) return new Entry(x[0], x[1], x[2], x[3], x[4], x[5], x[6]);
  if(!x || typeof x !== 'object') return x;
  const opts = {};
  Object.keys(x).forEach(k => { if(ENTRY_FIELDS.indexOf(k) < 0) opts[k] = x[k]; });
  return new Entry(x.id, x.label, x.parent, x.edgeLabel, x.note, x.shape, Object.keys(opts).length ? opts : undefined);
}
/* A new entry, from its fields by name and its options. */
export function newEntry(f, opts){
  return new Entry(f.id, f.label, f.parent, f.edgeLabel, f.note, f.shape, opts);
}
/* The file's record of an entry in either form. */
export function recordOfEntry(it){
  const rec = {id: it[0], label: it[1]};
  for(let i = 2; i < ENTRY_FIELDS.length; i++) if(it[i] !== null && it[i] !== undefined) rec[ENTRY_FIELDS[i]] = it[i];
  const opts = it[6];
  if(opts && typeof opts === 'object'){
    Object.keys(opts).forEach(k=>{ if(opts[k] !== undefined && ENTRY_FIELDS.indexOf(k) < 0) rec[k] = opts[k]; });
  }
  return rec;
}

/* Form 8: a line is a record of its own in `connectors`, {from, to, …its
   look}, rather than an entry naming its parent with the look kept apart.
   Only the file changed: the page still holds parent and edgeStyles, and
   these two carry a chart across. A second line between the same two is
   `again: 2`; an entry's word for its line is each of its lines' `label`. */
export const CONNECTORS_FORM = 8;
const asRecord = v => !!v && typeof v === 'object' && !Array.isArray(v);
const without = (o, keys) => { const r = Object.assign({}, o); keys.forEach(k => delete r[k]); return r; };
/* The chart with one part in place of another, where it stood. */
const swapPart = (c, gone, k, v) => {
  const out = {};
  Object.keys(c).forEach(x => { if(x === gone) out[k] = v; else out[x] = c[x]; });
  if(!(k in out)) out[k] = v;
  return out;
};
/* Each record of a list, if it is one, as `fn` makes it. */
const eachRecord = (list, fn) => Array.isArray(list) ? list.map(x => asRecord(x) ? fn(x) : x) : list;
/* A chart of an older form with its lines made records; everything else as
   it was. A look whose line no entry names is dropped, but for a merge's
   arrow, which starts at its bar (`from: ""`). */
export function connectorsLifted(c){
  if(!asRecord(c) || Array.isArray(c.connectors)) return c;
  const styles = (Array.isArray(c.edgeStyles) ? c.edgeStyles : []).filter(asRecord);
  const connectors = [];
  const line = (from, to, label) => {
    if(typeof from !== 'string' || !from) return;
    const rec = {from: baseIdOf(from), to};
    if(from !== rec.from) rec.again = +from.slice(rec.from.length + AGAIN.length) || 2;
    if(typeof label === 'string' && label) rec.label = label;
    const i = styles.findIndex(s => s.from === from && s.to === to);
    connectors.push(Object.assign(rec, i < 0 ? {} : without(styles.splice(i, 1)[0], ['from', 'to'])));
  };
  const out = swapPart(c, 'edgeStyles', 'connectors', null);
  out.nodes = eachRecord(c.nodes, n => { [].concat(n.parent).forEach(p => line(p, n.id, n.edgeLabel)); return without(n, ['parent', 'edgeLabel']); });
  if(c.splits !== undefined) out.splits = eachRecord(c.splits, sp => { line(sp.from, sp.id); return without(sp, ['from']); });
  out.connectors = connectors.concat(styles.filter(s => s.from === ''));
  if(typeof out.format === 'number' && out.format < CONNECTORS_FORM) out.format = CONNECTORS_FORM;
  return out;
}
/* A chart of form 8 as the page holds it: each entry naming its parents in
   the order its lines are listed, each split its one line in, and the looks
   in edgeStyles. A form-8 file's own `parent` on an entry is not read. */
export function connectorsLowered(c){
  if(!asRecord(c) || !Array.isArray(c.connectors)) return c;
  const into = new Map(), labels = new Map(), edgeStyles = [];
  c.connectors.forEach(x => {
    if(!asRecord(x)) return;
    const from = typeof x.from === 'string' && x.from && x.again > 1 ? x.from + AGAIN + x.again : x.from;
    const look = without(x, ['from', 'to', 'again', 'label']);
    if(from && x.to && typeof x.to === 'string'){
      into.set(x.to, (into.get(x.to) || []).concat(from));
      if(typeof x.label === 'string' && x.label && !labels.has(x.to)) labels.set(x.to, x.label);
    }
    // A line with no end is left for the reader's checks to refuse.
    if(!from || !x.to || Object.keys(look).length) edgeStyles.push(Object.assign({from, to: x.to}, look));
  });
  const out = swapPart(c, 'connectors', 'edgeStyles', edgeStyles);
  out.nodes = eachRecord(c.nodes, n => {
    const ps = into.get(n.id) || [], rec = {id: n.id, label: n.label};
    if(ps.length) rec.parent = ps.length === 1 ? ps[0] : ps;
    if(labels.has(n.id)) rec.edgeLabel = labels.get(n.id);
    return Object.assign(rec, without(n, ['id', 'label', 'parent', 'edgeLabel']));
  });
  if(c.splits !== undefined) out.splits = eachRecord(c.splits, sp => {
    const ps = into.get(sp.id);
    return Object.assign({id: sp.id}, ps ? {from: ps[0]} : {}, without(sp, ['id', 'from']));
  });
  return out;
}
