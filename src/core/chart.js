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
export const CHART_KEYS = ['$schema', 'format', 'nodes', 'edgeStyles', 'stickers', 'media', 'comments', 'tagCats', 'refs', 'settings'];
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

/* An entry inside the page is the list [id, label, parent, edgeLabel,
   note, shape, opts], which is how every part reads it; in the file it is
   a record with those fields named and every option beside them. These two
   are the only places that know both. A list found in a file is taken as
   it is, so a chart written before records reads as it did. */
export const ENTRY_FIELDS = ['id', 'label', 'parent', 'edgeLabel', 'note', 'shape'];
export function entryOfRecord(rec){
  if(Array.isArray(rec)) return rec.slice();
  if(!rec || typeof rec !== 'object') return rec;
  const it = ENTRY_FIELDS.map(k=> k === 'id' || k === 'label' ? rec[k] : (rec[k] === undefined ? null : rec[k]));
  const opts = {};
  Object.keys(rec).forEach(k=>{ if(ENTRY_FIELDS.indexOf(k) < 0) opts[k] = rec[k]; });
  if(Object.keys(opts).length) it.push(opts);
  return it;
}
export function recordOfEntry(it){
  const rec = {id: it[0], label: it[1]};
  for(let i = 2; i < ENTRY_FIELDS.length; i++) if(it[i] !== null && it[i] !== undefined) rec[ENTRY_FIELDS[i]] = it[i];
  const opts = it[6];
  if(opts && typeof opts === 'object'){
    Object.keys(opts).forEach(k=>{ if(opts[k] !== undefined && ENTRY_FIELDS.indexOf(k) < 0) rec[k] = opts[k]; });
  }
  return rec;
}
