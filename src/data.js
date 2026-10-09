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
// filter with tags instead (opts.tags below), not by list position.
// Each entry: [id, label, parent?, edgeLabel?, note?, shape?, opts?]
// parent: omitted or null => root (no parent). a string => one parent.
// an array of strings => multiple parents (also how an 'amalgam' node gets
// the 2+ incoming connectors its merge visual needs).
// shape (optional, "reality archetype"): 'rect' (default) | 'ellipse'
// (character bio) | 'mirror' (fill matches border color) | 'amalgam' (gradient
// border + text from opts.colors — needs 2+ colors to actually show a gradient).
// opts (optional, trailing): {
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
// }
// Inside label: **bold**, *italic*, [[base|ruby]] (a small annotation above a word/phrase).
/* @@EDIT:NODES:START@@ */
const NODES = [
  ['uprising', '{{#cc22cc|{{u:solid|Beast Wars: }}}}{{u:solid|[[Upris|{{z:20|readin}}g]]ing}}{{s:images}}{{u:solid|фыву}}', ['uprising-copy', 'asdasd-1-copy'], null, null, undefined, {pos:[97, 5.5], colors:['#20242b'], square:true}],
  ['uprising-copy', 'Beast Wars: Uprising', ['asdasd-copy', 'uprising'], null, null, undefined, {pos:[450, 90], colors:['#20242b'], border:'dashdot'}],
  ['asdasd', 'asda{{u:double|sdи}}', null, null, '{{m:nagahurt}}', null, {pos:[-38.15, 133.33], colors:['#20242b', '#c2c'], tags:['local multiverse', 'fan-fiction', 'multiversal hub']}],
  ['asdasd-copy', 'asdasd', 'asdasd', null, null, null, {pos:[24.68, 109.51], colors:['#20242b'], border:'dashdot'}],
  ['beast-wars-uprising-copy', 'Beast Wars: Uprising', null, null, null, undefined, {pos:[-85, 314.5], tags:['fan-fiction'], colors:['#20242b'], square:true}],
  ['beast-wars-uprising-copy-2', 'Beast Wars: Uprising', null, null, null, undefined, {pos:[46, 324.5], colors:['#20242b'], square:true}],
  ['beast-wars-uprising-copy-3', 'Beast Wars: Uprising', null, null, null, undefined, {pos:[185, 324.5], colors:['#20242b'], square:true}],
  ['beast-wars-uprising-copy-4', 'Beast Wars: Uprising', null, null, null, undefined, {pos:[326, 324.5], colors:['#20242b'], square:true}],
  ['beast-wars-uprising-copy-5', 'Beast Wars: Uprising', ['beast-wars-uprising-copy', 'beast-wars-uprising-copy-2', 'beast-wars-uprising-copy-3', 'beast-wars-uprising-copy-4', 'beast-wars-uprising-copy-6'], null, null, 'amalgam', {pos:[194.5, 494.5], colors:['#20242b'], square:true}],
  ['beast-wars-uprising-copy-6', 'Beast Wars: Uprising', null, null, null, undefined, {pos:[464, 324], colors:['#20242b'], square:true}],
  ['beast-wars-uprising-copy-7', 'Beast Wars: Uprising', 'beast-wars-uprising-copy', undefined, undefined, undefined, {pos:[-260, 324.5], colors:['#20242b'], square:true}],
  ['callout', 'year 1914dhdhd', null, null, null, 'callout', {pos:[575.5, 140], leader:{from:'asdasd-copy', to:'uprising-copy', at:0.9337}}],
  ['callout-2', '', null, null, null, 'callout', {pos:[11.83, 450.5], leader:{from:'beast-wars-uprising-copy', to:'beast-wars-uprising-copy-5', at:0.6762}}],
  ['asdasd-1-copy', 'Dghdhx', undefined, undefined, undefined, null, {colors:['#20242b'], pos:[150.93, 110.87], border:'double'}],
  ['asdasd-1-copy-2', 'a', undefined, undefined, undefined, undefined, {colors:['#20242b'], pos:[150, 143.8], tags:['local multiverse'], square:true}],
  ['node', 'asdsa', undefined, undefined, undefined, 'ellipse', {pos:[-70, -0.5], colors:['#20242b'], image:'data:,', tags:['unreleased']}],
  ['node-2', 'фыв', undefined, undefined, undefined, 'textbox', {pos:[0, 70]}],
  ['node-3', 'Прчоао', undefined, undefined, undefined, undefined, {pos:[-110.77, 123.95]}],
  ['node-4', 'Човьлы', 'node-3', undefined, undefined, undefined, {pos:[-171.24, 194.44]}],
  ['node-5', 'Пролл', undefined, undefined, undefined, undefined, {pos:[-112.5, 244.79]}],
  ['node-6', 'Гаягкягкч', 'node-5', undefined, undefined, undefined, {pos:[-40.28, 234.72]}],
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
  {name:'фывфыв', tags:[]},
  {name:'фыв', tags:[]},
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
  {key:'ref', title:'', detail:'йфвы'},
];
/* @@EDIT:REFS:END@@ */

/* @@EDIT:EDGESTYLES:START@@ */
const EDGE_STYLES = [
  {from:'asdasd-copy', to:'uprising-copy', routing:'orthogonal', dash:'solid', arrow:true, color:'#c2c', colorFixed:true, fromSide:'bottom', toSide:'bottom', square:true},
  {from:'uprising', to:'uprising-copy', routing:'orthogonal', dash:'solid', arrow:true, note:'фыв', notePos:'below', fromSide:'top', toSide:'top', square:true},
  {from:'uprising-copy', to:'uprising', routing:'orthogonal', dash:'solid', arrow:true, fromSide:'left', toSide:'right', square:true},
  {from:'beast-wars-uprising-copy', to:'beast-wars-uprising-copy-5', routing:'orthogonal', dash:'solid', arrow:true, color:'#c2c', colorFixed:true, fromSide:'bottom', toSide:'top', square:true},
  {from:'beast-wars-uprising-copy-2', to:'beast-wars-uprising-copy-5', routing:'straight', dash:'solid', arrow:true, fromSide:'bottom', toSide:'top', square:true},
  {from:'beast-wars-uprising-copy-3', to:'beast-wars-uprising-copy-5', routing:'orthogonal', dash:'solid', arrow:true, fromSide:'bottom', toSide:'top'},
  {from:'beast-wars-uprising-copy-4', to:'beast-wars-uprising-copy-5', routing:'straight', dash:'solid', arrow:true, fromSide:'bottom', toSide:'top', square:true},
  {from:'beast-wars-uprising-copy-6', to:'beast-wars-uprising-copy-5', routing:'orthogonal', dash:'solid', arrow:true, fromSide:'bottom', toSide:'top', square:true},
  {from:'asdasd', to:'asdasd-copy', routing:'orthogonal', dash:'solid', arrow:true, arrowIn:true, bends:[[-20.14, 161.12]], fromSide:'top', toSide:'top', fromRing:1, square:true},
  {from:'beast-wars-uprising-copy', to:'beast-wars-uprising-copy-7', routing:'orthogonal', dash:'solid', arrow:true, fromSide:'bottom', toSide:'bottom', square:true},
  {from:'asdasd-1-copy', to:'uprising', routing:'orthogonal', dash:'double', arrow:true, fromSide:'right', toSide:'bottom'},
  {from:'node-3', to:'node-4', routing:'orthogonal', dash:'solid', arrow:true, bends:[[-140.98, 201.4]], fromSide:'bottom', toSide:'bottom'},
  {from:'node-5', to:'node-6', routing:'orthogonal', dash:'solid', arrow:true, bends:[[-40.28, 211.47], [-20.14, 251.75]], fromSide:'top', toSide:'top'},
];
/* @@EDIT:EDGESTYLES:END@@ */
