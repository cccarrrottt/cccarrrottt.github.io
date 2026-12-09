/* The chart's core: what a chart IS as a file, written once for the page
   and the write service both.

   Until 0.31.0 the page wrote the file with chartText and the service
   with chartText, two copies of one function that the suite held to each
   other; and the service named a chart's parts and lists in its own words
   while the page had its own. A save is the page's text read by the
   service, so any drift between the two was a save refused or rewritten.
   Now there is one text of each, here.

   It is an ES module, and the service imports it as one (worker/chart.js,
   worker/merge.js). The page is not modules: build.py and src/index.html
   put this file first in the program, as the part APP_PARTS calls
   '../core/chart.js', with the word `export` taken off the front of each
   declaration and nothing else changed. So two rules hold here that hold
   nowhere else:

   - no `import`: the page has nothing to import from, and the build refuses
     a core part that tries;
   - nothing that needs a page or a service: no DOM, no fetch, no Request,
     no name from another part. These are functions of their arguments,
     which is what lets both sides run them and the tests call them bare.

   The migrations are not here: they rewrite the open chart in place
   (workingNodes, EDGE_STYLES, TAG_CATS), and the service never migrates a
   chart, it only reads, merges and writes what it was sent. */

/* The parts of a chart, in the order the file is written. */
export const CHART_KEYS = ['$schema', 'format', 'nodes', 'splits', 'edgeStyles', 'stickers', 'media', 'comments', 'tagCats', 'refs', 'settings'];
/* The file's text: the parts in their order, a list one record to a line,
   so a save of an unchanged chart is the same bytes and a save of one edit
   is a commit of one line. The page writes what it sends with this, and the
   service writes what it commits with it, whatever the page sent. */
export function chartText(c){
  const keys = CHART_KEYS.filter(k => c[k] !== undefined);
  return '{\n' + keys.map((k, i) => {
    const v = c[k], end = i < keys.length - 1 ? ',' : '';
    return Array.isArray(v) && v.length
      ? `  ${JSON.stringify(k)}: [\n${v.map(x => '    ' + JSON.stringify(x)).join(',\n')}\n  ]${end}`
      : `  ${JSON.stringify(k)}: ${JSON.stringify(v)}${end}`;
  }).join('\n') + '\n}\n';
}

/* An entry, in the file and in the page alike, has its fields named.

   In the file it is a record, {id, label, parent, edgeLabel, note, shape,
   …}, every option beside them. In the page it was until 0.31.0 the list
   [id, label, parent, edgeLabel, note, shape, opts], and what the fifth
   place meant was known only to whoever read it; now it is an Entry, the
   same fields by name and its options in `opts`, read and written through
   the functions below (idOf, labelOf, optsOf, setField…), which is how the
   parts ask.

   A list is still an entry wherever one comes from — a chart written
   before records, an outbox or a draft kept from before 0.31.0, or a test
   that writes one — and the functions take either; entryInMemory makes an
   Entry of anything, which every way into the chart does. An Entry still
   answers to its places, [0] to [6], for code that asks that way, and
   written out (JSON.stringify, a snapshot, a save) it is the file's record,
   so nothing that compares or keeps entries can tell the two apart. */
/* Two entries joined more than once (the owner's word of 9.12: «one entry
   may join the second several times», for a kind made with Multi-connecting
   on). A connector is named everywhere by its two ends — its look in
   edgeStyles, its drawing, its route — and an entry's parents are a list
   of names, so a second connector from A into B is A named again: "A~~2",
   then "A~~3", in B's parents and in that connector's look. Whatever
   asks for the entry by such a name gets A (`nodes` in the page answers
   it); what counts names, as a merge's loose ends do, counts A. */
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
/* Anything an entry may be, as the Entry the page keeps: a list, a file's
   record, or an Entry, which is copied — its options shared, as a list's
   copy shared them. */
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
