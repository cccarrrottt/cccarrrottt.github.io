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
  ['uprising', '{{#cc22cc|{{u:solid|Beast Wars: }}}}{{u:solid|[[Upris|{{z:20|readin}}g]]ing}}{{s:images}}{{u:solid|фыву}}', ['uprising-copy', 'asdasd-1-copy'], null, null, null, {pos:[97, 5.5], colors:['#20242b'], square:true}],
  ['uprising-copy', 'Beast Wars: Uprising', 'uprising', null, null, null, {pos:[450, 90], colors:['#20242b'], border:'dashdot'}],
  ['asdasd', 'asda{{u:double|sdи}}', null, null, '{{m:nagahurt}}', null, {pos:[-39.65, 115.83], colors:['#20242b', '#c2c'], tags:['local multiverse', 'fan-fiction', 'multiversal hub'], border:'wavy', size:[50.35, 20.14]}],
  ['asdasd-copy', 'asdasd', 'asdasd', null, null, null, {pos:[34.61, 109.51], colors:['#20242b'], border:'dashdot'}],
  ['beast-wars-uprising-copy', 'Beast Wars: Uprising', null, null, null, null, {pos:[-84.98, 324.57], tags:['fan-fiction'], colors:['#20242b'], square:true}],
  ['beast-wars-uprising-copy-2', 'Beast Wars: Uprising', null, null, null, null, {pos:[46, 324.5], colors:['#22cc'], square:true, multiLang:true, link:'https://github.com/cccarrrottt/cccarrrottt.github.io', langTabs:[{tag:'🇦🇴', text:'Drag-On Dragoon'}]}],
  ['beast-wars-uprising-copy-3', 'Beast Wars: Uprising', null, null, null, null, {pos:[189.01, 324.57], colors:['#20242b'], square:true}],
  ['beast-wars-uprising-copy-4', 'Beast Wars: Uprising', 'asdasd-copy', null, null, null, {pos:[326, 324.57], colors:['#2c2'], square:true}],
  ['beast-wars-uprising-copy-5', 'Beast Wars: Uprising', ['beast-wars-uprising-copy', 'beast-wars-uprising-copy-2', 'beast-wars-uprising-copy-3', 'beast-wars-uprising-copy-4', 'beast-wars-uprising-copy-6'], null, null, 'amalgam', {pos:[189.01, 418.22], colors:['#20242b'], square:true, border:'dotted', bar:{k:'y', after:true, lead:23.93}}],
  ['beast-wars-uprising-copy-6', 'Beast Wars: Uprising', null, null, null, null, {pos:[463, 324.57], colors:['#cccc'], square:true}],
  ['beast-wars-uprising-copy-7', 'Beast Wars: Uprising', 'beast-wars-uprising-copy', null, null, null, {pos:[-267.52, 324.5], colors:['#20242b'], square:true}],
  ['callout', 'year 1914dhdhd', null, null, null, 'callout', {pos:[563.41, 167.73], leader:{from:'asdasd-copy', to:'uprising-copy', at:0.9999}}],
  ['callout-2', 'sdafsdf', null, null, null, 'callout', {pos:[27.08, 382.67], leader:{from:'beast-wars-uprising-copy', to:'beast-wars-uprising-copy-5', at:0.6342, line:'dashed', shelf:true}}],
  ['asdasd-1-copy', 'Dghdhx', null, null, null, null, {colors:['#20242b'], pos:[150.93, 110.87], border:'double'}],
  ['asdasd-1-copy-2', 'a', null, null, null, null, {colors:['#20242b'], pos:[210.42, 224.36], tags:['local multiverse'], square:true}],
  ['node', 'asdsa', null, null, null, 'ellipse', {pos:[-54, 15.5], colors:['#20242b'], image:'data:,', tags:['unreleased']}],
  ['node-2', 'фыв', null, null, null, 'textbox', {pos:[191.33, 210.98], rot:340}],
  ['node-3', 'Прчоао', null, null, null, null, {pos:[-130.91, 134.02]}],
  ['node-4', 'Човьлы', 'node-3', null, null, null, {pos:[-191.38, 134.02]}],
  ['node-5', 'Пролл', null, null, null, null, {pos:[-142.71, 243.63]}],
  ['node-6', 'Гаягкягкч', 'node-5', null, null, null, {pos:[-72.14, 220.79], size:[54.13, 12.05]}],
  ['node-7', 'фывфыв', null, null, null, null, {pos:[-654.55, 174.3], colors:['#22cc']}],
  ['node-copy', 'фывфыв', null, null, null, null, {pos:[-654.55, 220.26], colors:['#ccc']}],
  ['node-copy-2', 'фывфыв', null, null, null, null, {pos:[-654.55, 266.21], colors:['#cc2c']}],
  ['node-copy-3', 'фывфыв', null, null, null, null, {pos:[-654.55, 312.17], colors:['#c2c']}],
  ['node-8', 'xzzcxzxc', ['node-7', 'node-copy', 'node-copy-2', 'node-copy-3'], null, null, 'amalgam', {pos:[-453.15, 243.63], bar:{k:'x', after:true, lead:107.55}}],
  ['node-copy-4', 'фывфыв', null, null, null, null, {colors:['#22cc'], pos:[-765.32, 211.47]}],
  ['node-copy-5', 'фывфыв', null, null, null, null, {colors:['#ccc'], pos:[-825.74, 211.47]}],
  ['node-copy-6', 'фывфыв', null, null, null, null, {colors:['#cc2c'], pos:[-896.23, 211.47]}],
  ['node-copy-7', 'фывфыв', null, null, null, null, {colors:['#c2c'], pos:[-956.65, 211.47]}],
  ['xzzcxzxc-copy', 'xzzcxzxc', null, null, null, 'amalgam', {pos:[-860.44, 295.05]}],
  ['node-9', 'Свтомтмтмт', null, null, null, null, {pos:[-70.49, 647.59]}],
  ['node-10', 'Стстстсттатс', 'node-9', null, null, null, {pos:[-231.61, 526.75]}],
  ['node-11', '', null, null, null, 'image', {pos:[-100.7, 19.3], size:[30.21, 30.21]}],
  ['node-copy-8', 'Човьлы', null, null, null, null, {pos:[-412.87, 10.07], colors:['#20242b'], card:true}],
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
  {from:'uprising-copy', to:'uprising', routing:'orthogonal', dash:'solid', arrow:true, bends:[[408.2323407048959, 17.38574447132809]], fromSide:'left', toSide:'right', square:true},
  {from:'beast-wars-uprising-copy', to:'beast-wars-uprising-copy-5', routing:'orthogonal', dash:'solid', arrow:true, color:'#c2c', colorFixed:true, fromSide:'bottom', toSide:'top', square:true},
  {from:'beast-wars-uprising-copy-2', to:'beast-wars-uprising-copy-5', routing:'straight', dash:'solid', arrow:true, fromSide:'bottom', toSide:'top', square:true},
  {from:'beast-wars-uprising-copy-3', to:'beast-wars-uprising-copy-5', routing:'orthogonal', dash:'solid', arrow:true, fromSide:'bottom', toSide:'top'},
  {from:'beast-wars-uprising-copy-4', to:'beast-wars-uprising-copy-5', routing:'straight', dash:'solid', arrow:true, fromSide:'bottom', toSide:'top', square:true},
  {from:'beast-wars-uprising-copy-6', to:'beast-wars-uprising-copy-5', routing:'orthogonal', dash:'solid', arrow:true, fromSide:'bottom', toSide:'top', square:true},
  {from:'asdasd', to:'asdasd-copy', routing:'orthogonal', dash:'solid', arrow:true, arrowIn:true, bends:[[-20.14, 161.12]], fromSide:'top', toSide:'top', fromRing:1, square:true},
  {from:'beast-wars-uprising-copy', to:'beast-wars-uprising-copy-7', routing:'orthogonal', dash:'solid', arrow:true, bends:[[-49.12, 375.92]], bendSides:['bottom', 'bottom'], fromSide:'bottom', toSide:'bottom', square:true},
  {from:'asdasd-1-copy', to:'uprising', routing:'orthogonal', dash:'double', arrow:true, fromSide:'right', toSide:'bottom', square:true},
  {from:'node-3', to:'node-4', routing:'orthogonal', dash:'solid', arrow:true, fromSide:'bottom', toSide:'bottom', square:true},
  {from:'node-5', to:'node-6', routing:'orthogonal', dash:'solid', arrow:true, bends:[[-100.7, 201.4]], fromSide:'top', toSide:'top', square:true},
  {from:'node-7', to:'node-8', routing:'orthogonal', dash:'dashed', arrow:true, fromSide:'right', toSide:'right'},
  {from:'node-copy', to:'node-8', routing:'orthogonal', dash:'solid', arrow:true, sinusoid:true, fromSide:'right', toSide:'right'},
  {from:'node-copy-2', to:'node-8', routing:'orthogonal', dash:'double', arrow:true, fromSide:'right', toSide:'right'},
  {from:'node-copy-3', to:'node-8', routing:'orthogonal', dash:'dotted', arrow:true, fromSide:'right', toSide:'bottom'},
  {from:'asdasd-copy', to:'beast-wars-uprising-copy-4', routing:'curve', dash:'solid', arrow:true, sinusoid:true, gradient:['#2c2', '#22c'], fromSide:'left', toSide:'top'},
  {from:'node-9', to:'node-10', routing:'curve', dash:'solid', arrow:true, fromSide:'right', toSide:'right'},
];
/* @@EDIT:EDGESTYLES:END@@ */
