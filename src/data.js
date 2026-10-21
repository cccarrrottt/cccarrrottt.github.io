/* =========================================================================
   AXIOM NEXUS — data model
   ---------------------------------------------------------------------
   This is a best-effort digitization of a hand-drawn chart, currently
   scoped to the Transformers "OG World" (G1) line only. Positions are
   computed, not traced — the whole graph is auto-laid-out as a ranked
   flow, with unconnected groups of nodes (connected components, not any
   user-declared grouping) spread apart automatically so they never
   overlap. Edit NODES below to correct or extend it.
   ========================================================================= */

// One flat list of entries — no grouping structure above this; organize and
// filter with tags instead (tags below), not by list position.
// Each entry is a record with its fields named (the form SETTINGS.format: 2
// says; a chart written before that used a list by position, [id, label,
// parent, edgeLabel, note, shape, opts], and is still read):
//   {id:'…', label:'…', parent?, edgeLabel?, note?, shape?, …}
// parent: omitted => root (no parent). a string => one parent.
// an array of strings => multiple parents (also how an 'amalgam' node gets
// the 2+ incoming connectors its merge visual needs).
// shape (optional): 'rect' (default) | 'ellipse' (character bio) | 'amalgam'
// (gradient border + text from colors — needs 2+ colors to show a gradient)
// | 'callout' | 'image' | 'textbox'.
// Everything else stands beside those fields, for example:
//   link: 'https://…'          — a small ↗ badge on the box that opens a URL
//   colors: ['#hex', ...]      — the node's own border color(s); one entry is
//                                 a plain single-color outline, more draws
//                                 nested rings and also feeds the amalgam
//                                 gradient above. Blank/omitted = default ink.
//   tags: ['tag', ...]         — free-form, user-defined; filter/organize
//                                 with these from the legend instead of a
//                                 fixed grouping.
//   font: 'serif'|'grotesk'|'orbitron'|'hand'  — omitted = default sans (IBM Plex)
//   fontSize: 13               — px, 6-28; omitted = default size (11.5)
//   pos: [x, y]                — where it stands, once it has been placed
//   image: 'media/<sha256>.png' — a picture, by its path beside the page
// Inside label: **bold**, *italic*, [[base|ruby]] (a small annotation above a word/phrase).
/* @@EDIT:NODES:START@@ */
const NODES = [
  ['uprising', '{{#cc22cc|{{u:solid|Beast Wars: }}}}{{u:solid|[[Upris|{{z:20|readin}}g]]ing}}{{s:images}}{{u:solid|фыву}}', ['uprising-copy', 'asdasd-1-copy'], null, null, null, {pos:[-60.02, -21.79], colors:['#20242b'], square:true}],
  ['uprising-copy', 'Beast Wars: Uprising', 'uprising', null, null, null, {pos:[292.98, 62.71], colors:['#20242b'], border:'dashdot'}],
  ['asdasd', 'asda{{u:double|sdи}}', null, null, '{{m:nagahurt}}', null, {pos:[-196.67, 88.54], colors:['#20242b', '#c2c'], tags:['local multiverse', 'fan-fiction', 'multiversal hub'], border:'wavy', size:[50.35, 20.14]}],
  ['asdasd-copy', 'asdasd', 'asdasd', null, null, null, {pos:[-122.41, 82.22], colors:['#20242b'], border:'dashdot'}],
  ['beast-wars-uprising-copy', 'Beast Wars: Uprising', null, null, null, null, {pos:[-242, 297.28], tags:['fan-fiction'], colors:['#20242b'], square:true}],
  ['beast-wars-uprising-copy-2', 'Beast Wars: Uprising', null, null, null, null, {pos:[-111.02, 297.21], colors:['#22cc'], square:true, link:'https://cccarrrottt.github.io/#entry=beast-wars-uprising-copy-3'}],
  ['beast-wars-uprising-copy-3', 'Beast Wars: Uprising', null, null, null, null, {pos:[31.99, 297.28], colors:['#20242b'], square:true}],
  ['beast-wars-uprising-copy-4', 'Beast Wars: Uprising', 'asdasd-copy', null, null, null, {pos:[168.98, 297.28], colors:['#2c2'], square:true}],
  ['beast-wars-uprising-copy-5', 'Beast Wars: Uprising', ['beast-wars-uprising-copy', 'beast-wars-uprising-copy-2', 'beast-wars-uprising-copy-3', 'beast-wars-uprising-copy-4', 'beast-wars-uprising-copy-6'], null, null, 'amalgam', {pos:[31.99, 390.93], colors:['#20242b'], square:true, border:'dotted', bar:{k:'y', after:true, lead:34}}],
  ['beast-wars-uprising-copy-6', 'Beast Wars: Uprising', null, null, null, null, {pos:[305.98, 297.28], colors:['#cccc'], square:true}],
  ['beast-wars-uprising-copy-7', 'Beast Wars: Uprising', 'beast-wars-uprising-copy', null, null, null, {pos:[-424.54, 297.21], colors:['#20242b'], square:true}],
  ['callout', 'year 1914dhdhd', null, null, null, 'callout', {pos:[406.39, 140.44], leader:{from:'asdasd-copy', to:'uprising-copy', at:0.9999}}],
  ['callout-2', 'sdafsdf', null, null, null, 'callout', {pos:[-129.94, 365.45], leader:{from:'beast-wars-uprising-copy', to:'beast-wars-uprising-copy-5', at:0.6565, line:'dashed', shelf:true}}],
  ['asdasd-1-copy', 'Dghdhx', null, null, null, null, {colors:['#20242b'], pos:[-6.09, 83.58], border:'double'}],
  ['asdasd-1-copy-2', 'a', null, null, null, null, {colors:['#20242b'], pos:[53.4, 197.07], tags:['local multiverse'], square:true}],
  ['node', 'asdsa', null, null, null, 'ellipse', {pos:[-211.02, -11.79], colors:['#20242b'], image:'data:,', tags:['unreleased']}],
  ['node-2', 'фыв', null, null, null, 'textbox', {pos:[34.31, 183.69], rot:340}],
  ['node-3', 'Прчоао', null, null, null, null, {pos:[-287.93, 106.73]}],
  ['node-4', 'Човьлы', 'node-3', null, null, null, {pos:[-348.4, 106.73]}],
  ['node-5', '{{#cc22cc|П}}рол{{#20242b|л}}', null, null, null, null, {pos:[-299.73, 216.34]}],
  ['node-6', 'Гаягкягкч', 'node-5', null, null, null, {pos:[-220.09, 198.94], size:[54.13, 12.05]}],
  ['node-7', 'фывфыв', null, null, null, null, {pos:[-811.57, 147.01], colors:['#22cc']}],
  ['node-copy', 'фывфыв', null, null, null, null, {pos:[-811.57, 192.97], colors:['#ccc']}],
  ['node-copy-2', 'фывфыв', null, null, null, null, {pos:[-811.57, 238.92], colors:['#cc2c']}],
  ['node-copy-3', 'фывфыв', null, null, null, null, {pos:[-811.57, 284.88], colors:['#c2c']}],
  ['node-8', 'xzzcxzxc', ['node-7', 'node-copy', 'node-copy-2', 'node-copy-3'], null, null, 'amalgam', {pos:[-610.17, 216.34], bar:{k:'x', after:true, lead:107.55}}],
  ['node-copy-4', 'фывфыв', null, null, null, null, {colors:['#22cc'], pos:[-922.34, 184.18]}],
  ['node-copy-5', 'фывфыв', null, null, null, null, {colors:['#ccc'], pos:[-982.76, 184.18]}],
  ['node-copy-6', 'фывфыв', null, null, null, null, {colors:['#cc2c'], pos:[-1053.25, 184.18]}],
  ['node-copy-7', 'фывфыв', null, null, null, null, {colors:['#c2c'], pos:[-1113.67, 184.18]}],
  ['xzzcxzxc-copy', 'xzzcxzxc', null, null, null, 'amalgam', {pos:[-1017.46, 267.76]}],
  ['node-9', 'TNSDM', null, null, null, null, {pos:[-317.06, 499.46]}],
  ['node-10', 'SDWaY!', undefined, null, null, null, {pos:[-379.64, 499.46]}],
  ['node-11', '', null, null, null, 'image', {pos:[-257.72, -7.99], size:[30.21, 30.21]}],
  ['node-copy-8', 'Човьлы', null, null, null, null, {pos:[-569.89, -17.22], colors:['#20242b'], card:true}],
  ['node-12', 'SD', undefined, undefined, undefined, undefined, {pos:[-336.69, 558.12]}],
];
/* @@EDIT:NODES:END@@ */


// Per-edge style overrides: [{from, to, routing, dash, arrow, sinusoid,
// color}, ...]. Any edge not listed here uses DEFAULT_EDGE_STYLE below
// (color excepted — there's no single global default color; an edge with
// no override just keeps its natural color, normally the color of the
// node it points into). routing: 'orthogonal' (90° elbows) | 'straight'
// (direct line) — the path SHAPE. sinusoid: true | false (default) — an
// independent wavy-line STYLE that applies on top of either routing.
// dash: 'solid' | 'dashed' | 'dotted' | 'dashdot' | 'double'. arrow: true
// (default, draws an arrowhead) | false (plain connector line, no
// arrowhead). color: '#hex' or omitted (natural color). Click an arrow on
// the chart to set its style — it's saved here as one entry per customized
// edge; deleting a connection also removes its entry here, if any.
/* Suggestions left on the chart: {id, nick, kind, text, at, done}. They
   are stored with the chart itself so they survive every new version of
   it, and are published by the same Save button as everything else. */
/* @@EDIT:COMMENTS:START@@ */
const COMMENTS = [
];
/* @@EDIT:COMMENTS:END@@ */

/* Stickers: small square pictures that sit inline in any text on the
   chart, the way an emoji does. Each one is stored here as {key, name,
   src} with src an embedded data: URI, so a sticker travels with the
   chart and needs nothing from the network. A text carries a sticker as
   the token {{s:key}}. */
/* @@EDIT:STICKERS:START@@ */
const STICKERS = [
  {key:'images', name:'images', src:'data:,'},
];
/* @@EDIT:STICKERS:END@@ */

/* Embedded media: pictures and video clips that stand in the flow of an
   entry's comment, the way a figure stands in a document. Each one is
   {key, name, kind, src} — kind 'image' or 'video', src either an
   embedded data: URI (so the clip travels with the chart) or a link. A
   comment carries one as the token {{m:key}}. */
/* @@EDIT:MEDIA:START@@ */
const MEDIA = [
  {key:'nagahurt', name:'NagaHurt', kind:'video', src:'data:,'},
];
/* @@EDIT:MEDIA:END@@ */

/* Tags grouped into categories. A tag appears in at most one category;
   anything not listed here shows under "Ungrouped" in the tag panel.
   `tags` may name a tag no entry currently carries — a category can be
   set up before the entries that will use it exist. */
/* @@EDIT:TAGCATS:START@@ */
const TAG_CATS = [
  {name:'__ungrouped__', tags:['unreleased']},
];
/* @@EDIT:TAGCATS:END@@ */

/* References. Any text on the chart can cite one with the token {{r:key}},
   which draws as a small raised [n] — n being the entry's position in this
   list, so reordering renumbers every mark at once. `title` is the short
   name shown in the list, `detail` the longer note, `url` an optional link.
   A bracketed number typed by hand is ordinary text and is never a
   citation; only this token is. */
/* Chart-wide settings. One place for the handful of choices that belong to
   the whole chart rather than to any one entry. */
/* @@EDIT:SETTINGS:START@@ */
const SETTINGS = {refColor: '#c23b22'};
/* @@EDIT:SETTINGS:END@@ */

/* @@EDIT:REFS:START@@ */
const REFS = [
  {key:'ref', title:'', detail:'жэ', url:'https://github.com/cccarrrottt/cccarrrottt.github.io'},
  {key:'ref-2', title:'', detail:'ываыав'},
  {key:'sdfsdf', title:'', detail:'sdfsdf'},
  {key:'zxczcxczx', title:'', detail:'zxczcxczx'},
  {key:'12132', title:'', detail:'12132'},
];
/* @@EDIT:REFS:END@@ */

/* @@EDIT:EDGESTYLES:START@@ */
const EDGE_STYLES = [
  {from:'uprising', to:'uprising-copy', routing:'orthogonal', dash:'solid', arrow:true, note:'гнгн', fromSide:'top', toSide:'top', square:true, noteSquare:true},
  {from:'uprising-copy', to:'uprising', routing:'orthogonal', dash:'solid', arrow:true, bends:[[251.21, -9.9]], fromSide:'left', toSide:'right', square:true},
  {from:'beast-wars-uprising-copy', to:'beast-wars-uprising-copy-5', routing:'orthogonal', dash:'solid', arrow:true, color:'#c2c', colorFixed:true, fromSide:'bottom', toSide:'top', square:true},
  {from:'beast-wars-uprising-copy-2', to:'beast-wars-uprising-copy-5', routing:'straight', dash:'solid', arrow:true, fromSide:'bottom', toSide:'top', square:true},
  {from:'beast-wars-uprising-copy-3', to:'beast-wars-uprising-copy-5', routing:'orthogonal', dash:'solid', arrow:true, fromSide:'bottom', toSide:'top'},
  {from:'beast-wars-uprising-copy-4', to:'beast-wars-uprising-copy-5', routing:'straight', dash:'solid', arrow:true, fromSide:'bottom', toSide:'top', square:true},
  {from:'beast-wars-uprising-copy-6', to:'beast-wars-uprising-copy-5', routing:'orthogonal', dash:'solid', arrow:true, fromSide:'bottom', toSide:'top', square:true},
  {from:'asdasd', to:'asdasd-copy', routing:'orthogonal', dash:'solid', arrow:true, arrowIn:true, fromSide:'top', toSide:'top', fromRing:1, square:true},
  {from:'beast-wars-uprising-copy', to:'beast-wars-uprising-copy-7', routing:'orthogonal', dash:'solid', arrow:true, bends:[[-206.14, 350.56]], bendSides:['bottom', 'bottom'], fromSide:'bottom', toSide:'bottom', square:true},
  {from:'asdasd-1-copy', to:'uprising', routing:'orthogonal', dash:'double', arrow:true, fromSide:'right', toSide:'bottom', square:true},
  {from:'node-3', to:'node-4', routing:'orthogonal', dash:'solid', arrow:true, fromSide:'bottom', toSide:'bottom', square:true},
  {from:'node-5', to:'node-6', routing:'orthogonal', dash:'solid', arrow:true, bends:[[-281.66, 203.24], [-257.72, 174.11]], bendSides:['top', 'top'], fromSide:'top', toSide:'top', square:true},
  {from:'node-7', to:'node-8', routing:'orthogonal', dash:'dashed', arrow:true, fromSide:'right', toSide:'right'},
  {from:'node-copy', to:'node-8', routing:'orthogonal', dash:'solid', arrow:true, sinusoid:true, fromSide:'right', toSide:'right'},
  {from:'node-copy-2', to:'node-8', routing:'orthogonal', dash:'double', arrow:true, fromSide:'right', toSide:'right'},
  {from:'node-copy-3', to:'node-8', routing:'orthogonal', dash:'dotted', arrow:true, fromSide:'right', toSide:'bottom'},
  {from:'asdasd-copy', to:'beast-wars-uprising-copy-4', routing:'curve', dash:'solid', arrow:true, sinusoid:true, bends:[[-137.91, 133.83]], bendSides:['left', 'top'], gradient:['#2c2', '#22c'], fromSide:'left', toSide:'top', square:true},
];
/* @@EDIT:EDGESTYLES:END@@ */
