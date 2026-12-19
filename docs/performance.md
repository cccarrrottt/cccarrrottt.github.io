# What has been measured

Moved out of CLAUDE.md in 0.27.1, which is read whole at the start of every
working session and had become half measurements. These are the numbers
behind the rules there, each with the bench in `tools/` that re-runs it, so
it can be re-run rather than believed. A claim here that turns out wrong is
corrected here, with the new measurement.

## The first measurements

Chromium at 1500×950, a synthetic chain of tagged entries:

| | |
| --- | --- |
| boot to first draw | 656 ms |
| `renderNodes` at 50 / 200 / 600 entries | 113 / 244 / 633 ms |
| `rebuildChart` at 50 / 200 / 600 | 78 / 312 / **931 ms** |
| `buildModel` at 600 | 4.1 ms — 0.4% of a rebuild |
| storage migrations at 417 | 0.027 ms |
| built page | 2.46 MB, 1.35 MB gzipped |
| `src/data.js` | 1.30 MB, of which ~1.26 MB is two base64 blobs |

- **Weight is media, not code.** Cutting program out of the page saves
  kilobytes against a megabyte of embedded pictures. That is why media now
  lives beside the page (see above); the figures in this table were taken
  before the first Save moved it. With the pictures gone the page was
  1.72 MB, 549 KB gzipped, nearly all of it program — which is why the
  site now keeps the program in a file of its own.

## What a frame of panning costs

`tools/bench-pan.js` pans a synthetic chain one frame at a time with
Chromium's frame cap off. Medians:

| entries | coordinates laid out with the page (before) | as built | + off-screen culled |
| ---: | ---: | ---: | ---: |
| 50 | 6.8 ms | 2.8 ms | 2.7 ms |
| 200 | 20.9 ms | 2.4 ms | 2.0 ms |
| 600 | 67.1 ms | 3.5 ms | 3.0 ms |

A pan is one transform, and nearly free. What each frame paid for was the
coordinates text in the corner: rewriting it laid out the page, and the
SVG drawing with it — every element, on screen or not. Hiding the whole
drawing did not help; leaving out that one line did. The box is now sized
from its text's length and contained (`showCoord`). Anything else that
writes text or sizes on every frame of a gesture will do the same.

- **Culling off-screen entries is not worth building.** The bench's last
  column does it (display:none past 300px off screen) and saves half a
  millisecond at 600 entries.

## What `rebuildChart` was actually spending its time on

This file used to say the ceiling was `renderNodes` being long, and that
incremental rendering was the one optimisation worth doing. Measurement said
otherwise, and `tools/bench.js` is the measurement, so it can be re-run
rather than believed. A synthetic chain, this machine, median of five:

| entries | rebuild before | of that, `measureTextBlock` | rebuild after |
| ---: | ---: | --- | ---: |
| 50 | 53.6 ms | 100 calls, 33.7 ms — **63%** | **19.1 ms** |
| 200 | 196.2 ms | 400 calls, 115 ms — **59%** | **64.7 ms** |
| 600 | 772.1 ms | 1200 calls, 420 ms — **54%** | **288.2 ms** |

Over half of a rebuild was measuring text, at exactly two calls per entry —
`renderNodes` sizes the box from every text an entry can show, then measures
the active one AGAIN to centre it, with the same `maxChars` and the same
`fit`, both computed above and unchanged in between. Half of every render's
measurements were answers it had already worked out during that same render.

Remembering them (see `blockCache` in `05-render-text.js`) takes measurement
from 54–63% of a rebuild to 1–2%, and the whole rebuild to about a third of
what it was. Even with the cache cold, half the calls are served, because the
duplicate pair lands in the same render: a cold 600-entry rebuild is 651 ms.

Two things follow:

- **Incremental rendering is no longer the obvious next move.** What made
  rebuilds expensive was not that `renderNodes` is long; it was a forced
  synchronous layout per entry, taken while the SVG was being appended to.
  Whatever is proposed next should come with a measurement like the one
  above, not with an argument about the shape of the function.

## Where a rebuild goes now, and what is NOT worth optimising

Same synthetic chain, 600 entries, 277 ms a rebuild:

| | | |
| --- | ---: | ---: |
| `redrawEdges` | 168.9 ms | 61% |
| …of which `routeEdge` | 152.2 ms | 55% |
| `renderNodes` | 96.9 ms | 35% |
| `applyVisibility` | 5.5 ms | 2% |
| `buildModel` | 4.1 ms | 1% |
| `edgeStyleFor`, 1198 calls | 0.8 ms | 0% |
| `latticeRoute` | never called | — |

Three things that look worth doing and are not, so they need not be argued
again:

- **`edgeStyleFor`'s linear `find` and its fresh object per call.** 1198
  calls come to 0.8 ms. A Map would be tidier and would save nothing.
- **The A\* lattice's obstacle fill.** It is `pointInsideAny` over every
  cell for every edge, which is genuinely quadratic — and `latticeRoute` is
  not called at all on an ordinary chart, because the stock orthogonal
  shapes solve it. Optimising it needs a chart that actually reaches it.
- **`applyVisibility` running as a second pass over freshly drawn DOM.** It
  is redundant in principle — `renderNodes` already knows what is hidden —
  and it is 2%.

**The ceiling was `routeEdge`, quadratic twice over.** `scorePath`
(`07-router-ortho.js`) walked every obstacle and every already-routed segment
for each candidate path, and `routedSegments` grows as the chart is drawn.
The routed half now has its index: segments are filed by orientation and by
the line they stand on (`routedNear`), because only collinear segments within
`OVERLAP_TOL` can be charged and the charge is a sum, so the score — and
every route — is identical. The suite draws a 200-entry chart both ways and
compares every route ("the router asks only the lines a segment can share").
A full `redrawEdges` at 600 entries went from 566 ms to 233 ms, at 200 from
77 to 45.

The obstacle half has its index too (`obstaclesNear`, `06-edge-geometry.js`):
a leg is level or upright, so only boxes standing across its one coordinate
can be crossed, and boxes are filed by band of x and of y, sorted along the
other axis. And a band of routed segments turned out to hold most of a
column's connectors, so it is cut along its length into chunks too. Both
keep the score identical ("the router asks only the boxes a leg can
cross"). Moving one entry on a 600-entry chain, `tools/bench-edit.js`:

| | before | after |
| --- | ---: | ---: |
| the move | 440 ms | 120 ms |
| of which `routeEdge` | 333 ms | 20 ms |

- **A two-phase render — measure everything, then build the DOM — was the
  other half of this and is not worth doing.** Its whole gain was collapsing
  those forced layouts into one, and measurement is now 1–2% of a rebuild.
  It would be invasive surgery on 1123 lines for something already spent.

## What is left of an edit is the browser laying out the new drawing

Measured October 23 on the same chain: of ~100 ms an edit costs at 600
entries, ~55 ms was style and layout of the SVG every redraw built afresh,
nearly all of it the entries' TEXT. A profile files it under
`buildSideTabs`, whose own work is 3 ms: it reads `scrollTop`, and that is
where the browser lays out what `renderNodes` just built. Moving the read
does not help — the layout happens before the next paint wherever it is
asked for. Two things took it away:

- **An entry drawn as it was keeps the drawing it had** (`drawOrKeep`,
  `13-render-nodes.js`). Every entry is still drawn, so nothing about what
  a pass works out changes; then the new drawing is compared, as markup,
  with the old one, and where nothing differs the new one is dropped before
  the browser has seen it. Compared as markup because what goes into an
  entry's drawing is spread over the whole program and the markup cannot
  leave anything out: its own gradient ids are compared by where they are
  used, its controls group as empty, the layer it is in counts, and an old
  drawing anything has touched since it was drawn is drawn afresh. Its
  listeners outlive the pass that made them, so every one that hands the
  entry on looks it up live (`liveN`) — the portrait-resize check is the
  one that caught a grip still holding the entry of an older pass. The
  suite checks that one edit keeps every other drawing and that what is
  kept is what a pass that keeps nothing would draw ("an edit redraws only
  the entries it changed").
- **The chart does not take the top bar's text with it.** Even with every
  drawing kept, writing the counts in the top bar (`updateStats`) laid the
  SVG out again — ~33 ms — because the drawing's box depended on the bar.
  `.app > .main` is now `contain:size` (not `layout`, which would make it
  the containing block of the fixed menus inside it).

`tools/bench-edit.js`, 600 entries:

| edit | before | after |
| --- | ---: | ---: |
| recolour, tag, note, rename | ~100–106 ms | ~64–72 ms |
| move an entry | ~141 ms | ~83 ms |
| of which `buildSideTabs` | ~52 ms | ~9 ms |

What is left is `renderNodes` drawing everything to compare it (~33 ms)
and `redrawEdges` (~15). Keeping edges the same way was measured next: on
the chain with a label on every fourth connector, an edit is ~92 ms, and
what drawing the connectors afresh costs beyond routing them is ~15 of it
in script and ~6 in the layout that follows — about a sixth at best, for a
second copy of the mechanism above over code that draws arrowheads,
labels and bends. The owner asked for it anyway (To do, 23.11), and it is
done (`keepEdgeDrawings`, `14-edges-draw.js`): each connector — an
amalgam, its whole group — is drawn between two marks, and once the hops
are cut in, its drawing is compared as markup with the last pass's. What
is kept is told apart from what was touched by a MutationObserver on the
three layers, not by reading the old markup again, which cost as much as
the layout it saved. Gradients and clips stay in `edgeDefs`, drawn afresh
with ids counted from nought each pass, so a kept line names the sweep
this pass made for it. At 600 entries the layout after an edit
(`buildSideTabs`) went from ~17–25 ms to ~9–12, and `redrawEdges` paid
~5 ms more for the comparing: a few per cent of an edit, as predicted.
The suite holds kept to fresh ("an edit redraws only the connectors it
changed"); a test that wants a fresh pass sets `drawnEdges = new Map()`.

## What a reader waits for before the chart is drawn

The site's page carries a drawing of the chart, made when it is published
(`tools/prerender.js`, in the Pages job, on the runner's own Chrome). The
program takes it away in the task that draws its own (`dropPrerendered`),
so no frame shows neither, and an export leaves it out. Slow 4G (1.6 Mbit,
150 ms), CPU ×4, 390×844:

| | before | with the drawing |
| --- | ---: | ---: |
| the chart on screen | ~2.5 s | ~0.6 s |
| the program running | ~2.7 s | ~2.8 s |

The program itself is a seventh lighter on the site: `VERSION_LOG` was
~86 KB of it, 30 KB gzipped, for a panel almost nobody unfolds. An export
from the site holds it again (`inlineSiteFiles` puts the file back where
its name stands), and the service worker keeps it once it has been read.

Two things were measured here and are not worth doing:

- **Preloading the pictures** from the head. They share the line with the
  program and it arrived a second later; the pictures finished no sooner.
  The drawing leaves them out for the same reason.
- **Batching `inkBoxOf`'s reads** on the owner's chart (twelve forced
  layouts an edit). It is ~3 ms of ~21, and the cheaper ways to it change
  what an edge note measures by a sub-pixel.


## What a phone waits for on a chart of hundreds

`tools/bench-boot.js` opens a synthetic chart of lineages that merge, with
tags and notes, as a phone does: 390×844, CPU ×4, median of three.

| entries | first entry on screen | start-up done, before | after |
| ---: | ---: | ---: | ---: |
| 41 | ~1.2 s | 1.6 s | 1.3 s |
| 400 | ~3.4 s | 5.5 s | 3.8 s |

Start-up drew the chart twice: once itself, and again when
`document.fonts.ready` settled — every load, for the interface's own faces,
to the same widths. `fontsLanded` now asks each remembered width again
(`widthsMoved`) and redraws only when one comes out different.

What is left before the first entry is `renderNodes` (~1.8 s at 400), and
three quarters of that is measuring text with the cache cold. The side
tabs (~75 ms) and the text view (~30 ms) also run at start-up; putting them
off would save a thirtieth, so they are left where they are.

## What a phone pays to pick many entries and carry them

`tools/` has no bench for it; it was measured on the owner's chart at
390×844, CPU ×4, picking entry after entry and carrying them (22.11):

| | before | after |
| --- | ---: | ---: |
| a connectors' redraw in a carry | ~44 ms | ~30 ms |
| a tap that adds to the pick | ~10 ms | ~4.6 ms |
| a drop, in script | ~282 ms | ~226 ms |
| of which `redrawEdges` | 146 ms, 3 calls | 73 ms, 2 calls |

Three things, none of them drawing:

- **A connector's note asked the layout its face and where its letters
  stand** (`getComputedStyle`, `getStartPositionOfChar`,
  `getComputedTextLength`) while the connectors were being drawn, and each
  question laid out everything drawn so far. The face is now remembered by
  what decides it (`faceOf`, `05-render-text.js`: the element's and its
  ancestors' attributes but those that only place it), a level run's start
  is its own `x`/`y` where nothing can move it, and a note along its line
  remembers its length, which is the words' advance whatever the path
  (`noteAlongMeasure`, `11-edge-notes.js`). `fontsLanded` forgets both.
- **Setting `contentEditable` restyles the page even to the value it has**,
  and every pick set two fields. `setEditable` (`24-rich-fields.js`) sets
  only a change.
- **A drop drew the connectors twice in a row**: the frame the carry still
  owed, then the pass that prunes hand bends. The owed frame is drawn only
  for a carry that came back to where it started.

Moving the connectors inside a carried group by translation instead of
routing them again was looked at and left then: their masks and gradients
are named by entry and by pass, and the hops are worked out from every
route. It was done on 15.12, with a measurement: see "What a phone pays
to carry the whole chart".

## What one edit costs, and the routes it no longer recomputes

`tools/bench-edit.js` times the edits a person makes all day through
`applyEdit`, split by function. Synthetic chain, 600 entries, medians:

| edit | before | after | routing before → after |
| --- | ---: | ---: | ---: |
| recolour an entry | 943 ms | 385 ms | 571 → 4 ms |
| tag an entry | 874 ms | 374 ms | 527 → 3 ms |
| retype a note | 1055 ms | 399 ms | 635 → 4 ms |
| move an entry | 493 ms | 566 ms* | 169 → 231 ms |

\* within the spread between runs: two runs before the change gave 493
and 932 ms for the same move. A move changes a box, and a changed box
means everything is routed afresh, as before.

Every edit redrew the whole chart, and routing was the larger half of it
even for an edit that cannot move a line. A pass now remembers its calls
to `pathFromPorts` in order (`routePass`, `09-bends-ports.js`), and the
next pass hands them back while the chart the router sees is the same
(`routeWorldKey`: every entry but its words and paint) and every call so
far was asked as before. The first difference ends the reuse for the rest
of the pass, so the routes are exactly a fresh pass's; the suite compares
the two after each kind of edit ("an edit that moves nothing re-routes
nothing"). A test that wants a fresh pass sets `routeLast = null`.

What was left of an edit was the entries' DOM — and most of that DOM was
controls nobody could see. An entry was six elements of drawing and
thirty-four of corner grips and connector strips, all hidden until the
pointer is on it; a 600-entry chart was 24,200 elements, and the style and
layout every redraw forces went over all of them (it lands wherever the
next read of a size is, which is why `buildSideTabs` looked expensive). The
controls are now built the first time something can reach them — the
pointer arriving (`pointerover`, so a finger too), the entry being
selected, a connector dragged onto it (`nodeControlsWanted`,
`13-render-nodes.js`). Same chain, medians, two runs each:

| 600 entries | before | after |
| --- | ---: | ---: |
| recolour, tag, note, rename | ~290–390 ms | ~160–205 ms |
| move an entry | ~520–920 ms | ~305–330 ms |
| `renderNodes` | ~100–160 ms | ~35–65 ms |
| elements per entry | 40 | 6 |

At 200 entries an edit went from ~90–125 ms to ~45–75. Reusing an
unchanged entry's drawing was judged not worth it here, on what
`renderNodes` itself cost; what it saves turned out to be the browser's
layout after it, and it is done now (see above). A test that wants an entry's grips or strips
without moving a pointer calls `nodeControlsOn(id)`.

## What an edit cost before it was even drawn

`takeSnapshot` runs on every edit and `isDirty` on every keystroke, and both
used to serialize entries whole. Stickers and media had been dealt with —
snapshotted as flat records so their base64 was held by reference — and the
third place bytes live was left alone: a portrait hangs off an entry, and an
entry is not a flat record, so that mechanism could not be pointed at it.

| 60 entries | `isDirty` | undo stack |
| --- | ---: | ---: |
| no portraits | 0.01 ms | 0.2 MB |
| with portraits, before | **2.05 ms** | **62.1 MB** |
| with portraits, after | 0.07 ms | 2.6 MB |

A megabyte of garbage per keystroke and sixty copies of the same pictures —
exactly the fault the flat-record form was written to cure, in the region it
could not reach. The lesson is in where it was fixed: `heavy` was a property
of a REGION when what it is about is CONTENT.

So there is one mechanism now, and it asks about content. A region is
serialized with every string past `HEAVY_STRING` lifted out and replaced by
its index, the strings kept beside the text. Nothing assumes a shape, so
nothing falls back to a slower form it might have got wrong, and there is no
counter for a write site to forget. The flat-record code is gone.

Two things worth knowing before touching it: a picture worn by two entries is
listed twice, and that is right — both slots hold the same string object, and
deduplicating them would mean hashing twenty thousand characters to save a
pointer. And a long note is lifted too; the rule is about length, not about
whether something is a picture.

## What a reader's press costs

`tools/bench-reader-click.js`: a switch flipped and a lever moved in the
reader's view, on a chain of N entries. Medians of five, 8.12.2026.

| at 600 entries | before (rebuildChart) | after (readerTurned) |
| --- | --- | --- |
| a switch | 126 ms | 5.7 ms |
| a switch with a colour of its own when on | — | 36 ms |
| a lever | 132 ms | 5.2 ms |

Before, a press drew every entry (36 ms), every connector (41) and the
drawers' lists (39) to find all but one of them the same. Now the
reckoner (`src/core/reckon.js`) says what the pressed entry and every sum
now are, those entries alone are drawn (`renderNodes({only})`), and the
connectors only when one of them changed colour, with the routes reused
because what a reader turns is outside the router's world
(`ROUTE_BLIND`). An entry that comes out another size is a whole redraw,
as before. The suite holds the result to a whole redraw ("a reader's
press draws only what it changes").

## What a phone pays to carry an entry and to write in one

`tools/bench-phone.js`: the owner's chart (60 entries) at a Pixel 7's
412×915, touch, CPU ×4. It carries the most joined entry for two seconds
by touch, twice, then types twenty-two letters into it by the keyboard's
composition, as a phone's keyboard sends them. 15.12.2026, after the
owner's videos of 14.12 (a letter arriving a third of a second after the
key, and doubled under a reading).

| | before | after |
| --- | ---: | ---: |
| a carry, frames a second | ~30 | ~45 |
| the connectors' redraw in a carry frame | ~47 ms | ~20 ms at the most joined entry, 6–15 elsewhere |
| the page laid out again after it | ~32 ms | ~7 ms |
| a letter, key to drawn | ~870 ms | ~90 ms |

What it was, in the order it was found:

- **One rule restyled the whole page on any change under `.main`**:
  `.main:has(.detail.open) .studio-panel`. Chrome invalidates a `:has()`
  in an ancestor by restyling the subtree, so every frame of a carry and
  every letter restyled every element of the chart. The drawer precedes
  the panel, so a sibling selector says the same thing for nothing.
- **A carry drew every connector to find most of them the same.** One
  whose held route is the very answer it was drawn with last frame, with
  its ports, look, callouts and gradient numbering as they were, is now
  not drawn at all (`keepCarriedDrawing`, `keepCarriedAmalgam`); what its
  drawing did to the rest of the pass — the route laid down for those
  after it, the defs it names, its line for the hops — is done for it.
  The first frame starts from the routes the last whole pass drew
  (`seedCarryRoutes`) rather than routing everything again. The suite
  draws every entry's carry both ways ("a carry draws only the
  connectors that change").
- **A letter drew the whole chart**, twice: the preview and then the
  field following it. It draws the entry written in and those that go to
  it (`previewDrawn`), and its connectors as a carry draws them, only when
  its box moved. A whole pass still follows a pause in the typing.
- **Every letter measured by a live Range.** A Range made by
  `createRange` is kept up to date by every change to the document until
  it is collected, and seating the field made hundreds; one shared range
  (`letterRange`) does the measuring, and a removal is no longer 600 ms.
- **The field was measured by writing its stylesheets**: each write of a
  `<style>` restyles the page. It is measured with its lines' own style
  (`holdLines`) and the sheet written once, only when it says something
  new (`writeSheet`).
- **A reading was seated while a word was being composed**: marks put
  into the field and taken out under the keyboard's composition, which
  then wrote the word again beside itself. Seating waits for the word
  (`fieldComposing`), and a letter outside every reading seats none.

Left: a drop and the whole pass after a pause in the typing are each a
rebuild, ~210 ms at ×4, once, when the finger lifts or the typing stops.

## What a phone pays to carry the whole chart

The owner's list of 15.12: carrying as many entries as the chart has,
smoothly, at sixty frames a second, on a phone (a Dimensity 8400). The
same bench with every entry picked (`BENCH_GROUP=all`), 15.12.2026,
second carry of two; "while moving" leaves out the drop, which the
bench reports by itself:

| CPU | before | lines moved | the drawing moved |
| ---: | ---: | ---: | ---: |
| ×2 | ~38 fps | ~50 fps | ~59 fps |
| ×3 | ~31 fps | ~36 fps | ~59 fps |
| ×4 | ~26 fps | ~28 fps | ~51–57 fps |
| the drop, ×3 | | 470–580 ms | 400–480 ms |

Two steps, the second of which is the one the numbers show:

- **A connector with both ends in the hand is moved, not drawn**
  (`keepCarriedDrawing`, `keepCarriedAmalgam`, 18b-carry.js): its route
  is the last one moved (`carriedRoute` says by how much), so its
  drawing is moved by the same step with the style's `translate` — not
  the `transform` attribute, which a bead's swelling in the hand
  replaces — and what its drawing wrote for the rest of the pass is
  moved with it (`carryLogStart` notes it as it is written). Measured
  alone it was worth little: a frame still asks every connector whether
  it may be kept, and the page still restyles and repaints every piece
  moved. The redraw took about half as long; the frames a second moved
  less than that.
- **Everything in the hand moves the drawing** (`carryPlate`): with no
  entry left on the paper, the drawing after a step is the drawing
  before it, moved. The layers the entries and their connectors are
  drawn in take one transform a frame and nothing is drawn; an array's
  hatching, ruled on the paper, is moved back. Measured first by hand
  on the same page at ×3: writing a transform to each of the 60 entries
  and 158 pieces of line every frame, with no script beside it, gave 51
  frames a second; one transform on the layer, 60; a CSS variable read
  by every piece, 24 (each change restyles every one of them).

What the drawing moved differs from what the carry drew before, during
the carry only (the suite compares the drop): an array in the hand keeps
the glow of being picked, which redrawing its frame every step took off;
and a wavy line between two carried entries keeps its waves, where
redrawing re-routed it through its carried bends. Both were the old
carry's doing, not the chart's.

Left: a carry that leaves entries behind still draws every line with
one end in the hand, ~36 fps at ×3 for half the chart; and the drop is
one whole pass, as before.

## What a frame of a carry draws of the arrays

16.12.2026, the owner's next step after the whole chart: carrying part
of it. The same bench, the 30 entries nearest the carried one picked
(`BENCH_GROUP=30`), CPU ×3, second carry: every frame that reached an
array drew all of them again (`renderNodes({arraysOnly})`), 159 ms in 25
frames. An array whose members are all in the hand is now moved with
them, and one the carry does not reach is kept as it stands
(`refitArraysForDrag`): 59 ms in 9. The frames a second stay within the
bench's spread (44–54 at ×2): what is left of a frame is the lines with
one end in the hand, a merge with a carried parent most of all
(`drawAmalgam`, about a third of the redraw), and they are drawn whole.

A line with both ends in the hand was routed again on the first frame,
and again at the drop, round entries that had stayed behind, so it came
out another shape every time (the owner's note of 16.12). It is moved
from the first frame (`notePassRoute` holds the last whole pass's route
as `carriedRoute` holds one) and its shape is written down as corners at
the drop (`pinCarriedShapes`); the drop no longer prunes the corners of
a line carried whole.


## What a drop draws of the entries

16.12.2026, night: the owner found a carry still heavy and asked for the
whole of it to be looked at again. `tools/bench-phone.js` at CPU ×3 on
the owner's chart: one entry carried runs at ~45 frames a second, the 20
nearest it picked at ~33, the whole chart at ~58, and the drop holds the
page for 300–450 ms. A frame of a partial carry has no one cost to take
away; it is spread over about ten, all drawing the lines with one end in
the hand (their route, notes, callouts, merges — a merge a quarter of
it). At the drop the chart is drawn again, and `drawOrKeep` drew every
entry to find most of them as they were: 90 ms of the drop for 60
entries, and the drawers' lists (`buildSideTabs`) 40 ms more, though
nothing they list depends on where an entry stands.

A drop (`saveNodePositions`) now says so (`rebuildChart({moved})`): an
entry whose model is the one it was last drawn from is kept without
being drawn, and the drawers are left. `rebuildChart` at the drop, same
bench, second carry, before → after: one entry 191 → 94 ms, twenty
171 → 132–155, all sixty 210–234 → 153–170. Every scenario of the suite
draws such an entry anyway and fails if it came out other than kept
(`RIZOMATICA_VERIFY_KEPT`); none does.

Tried and not kept: keeping undrawn on EVERY pass, not only a drop. The
suite's first scenario fails at once — an entry's drawing also depends on
what its record does not say (a picture's size once it has loaded, a
face once it has landed), which every other pass may be the one to see.

Measured and left: touch moves are one a frame already (the bench sends
23 in two seconds, a browser aligns them to frames), and the style bar
following a carry is ~4% of a frame. Compositing the carried entries
(`will-change`) cut a toy SVG's raster sixfold but raised the whole
chart's, and only the phone itself can say what its GPU makes of it.

## What a frame of a carry may leave for the next

17.12.2026: the owner chose that a line may lag its entries by a frame
or two while carried, if that keeps the entries moving every frame; once
let go, everything is exact. `carryBudget` (`18b-carry.js`) takes what
the last frame had to draw, longest waiting first and then cheapest, up
to `CARRY_LINE_BUDGET` ms; a line past it keeps last frame's drawing
(`carryMayWait`), and one that has waited `CARRY_MAX_WAIT` frames is
drawn whatever the budget. A frame in which a line waited asks for
another, so a hand held still is caught up in a frame or two. A line's
gradients are named by the line (`edgeGradFor`) rather than by a count
of every gradient the pass drew, so one that waits and one drawn beside
it cannot take each other's.

`tools/bench-phone.js` now also counts the frames in which the entry
in the hand was seen to move ("the entry moved on"), and carries off the
grid unless `BENCH_GRID` is set: on the grid an entry moves in steps,
about thirty a second at the bench's pace however fast the frames are.
Owner's chart, the 20 nearest picked, median of several runs, before →
after: CPU ×3, "while moving" ~37 → ~42 frames a second with a lower
95th percentile; the entry moved on ~25 → 26–29 frames a second; ×2,
~30 → ~34. One entry carried, or the whole chart, is as it was: little
there waits. What a frame still pays whatever it draws is about 13 ms
at ×3 of passing over the lines to keep them (`keepCarriedDrawing`,
`keepEdgeDrawings`, `resolvePorts`, `clipLinesUnderHeads`), and the
browser's own style, paint and layering, about 45% of the main thread.

Tried and not kept: drawing a frame of a carry less often
(`DRAG_REDRAW_BUDGET` at 8 and 12 ms) — no frame came sooner.

## What a carry pays the browser for its lines, and why not a canvas

17.12.2026, evening: asked whether a carry had reached its ceiling, the
owner chose to paint the lines a carry changes on a canvas. Measured
first, at CPU ×3 with the 20 nearest picked: with every line, head and
merge taken out of the browser's hands for the whole carry
(`#edgeLayer`, `#arrowLayer` and `#leaderHitLayer` at `display:none`),
"while moving" was 40.5 → 34.8 and 39.8 → 38.4 frames a second, that is
noise. Styling, laying out and painting the lines costs a carry
nothing a canvas could take back; the frame is our own script working
out each line's route, notes, merges and heads, spread over tens of
functions at 1–3% each. A prototype that painted the ordinary lines on
a canvas (in a `foreignObject` the size of the screen; one resized
every frame ran at 10) came out at the same ~34, its time going to the
merges. Not drawing the changed lines at all, which no canvas does,
gave 47–50.

Also measured and left, each within the bench's noise of ±7%: the
style bar reading the layout on every frame (the layout is needed in
that frame anyway); the rules `:where(button, …) svg *` that were a
third of the selector time; the fading, the clips under heads and the
filters; listing the carried boxes once a pass for `heldRoute`.

The phone is what decides now: `#fps` on the address puts a meter of a
carry's frames on the page (`carryMeterShow`).

## What a phone pays for the glow of a carry

The bench has no graphics card, and so could not see this; the owner's
phone could (18.12, a Dimensity 8400-Ultra at 120 Hz, a large group
carried, the meter of 0.33.4 with a trial each):

| address | carry | longest frame | drop |
| --- | --- | --- | --- |
| `#fps` | 10 fps | 208 ms | 66 ms |
| `#fps&trial=noglow` | 120 fps | 42 ms | 68 ms |
| `#fps&trial=nolines` | 15 fps | 92 ms | 65 ms |
| `#fps&trial=nodim` | 9 fps | 142 ms | 73 ms |

Every picked entry carries a glow (`#sel-halo`, the drop-shadows of
`.multi`), and a lit line one too; the phone blurs each again on every
frame it moves. Lines and fading cost little beside it. So a finger's
carry puts the filters out for as long as the hand is down
(`markCarryMoving`, `18-canvas-gestures.js`), with the same rule and
the same exceptions a finger's pan already had, and lays in their place
a picture of each glow, drawn once (`carryGlowPictures`, `18b-carry.js`):
the piece copied with its styles into an SVG of its own with the same
filter (drop-shadows as the shadows alone), drawn into a canvas at the
screen's scale. A picture moves for the price of a picture. Drawn ahead
while the entries stand picked (`glowPrepareSoon`), they are laid in
~7 ms for a group of twenty at CPU ×3; drawn cold, the group's took
about two seconds there. The suite holds them to the glow they stand
for: 4–10 pixels in 1.4 million differ by more than 24 levels. A mouse
keeps the filters, since on a desktop the restyle of taking them off
measured dearer than the glow (see `markViewMoving`).

Measured against Chromium's drawing, a drop-shadow's blur length is the
blur's deviation, not twice it (`GLOW_BLUR_PER_SD`); a picture made
with twice was visibly narrower. Still to measure on the phone: what
laying ~25 pictures costs a frame there, with `#fps` against
`#fps&trial=noglow`.

19.12 (0.33.6): on the owner's phone the pictures never showed — `#fps`
read the same as `#fps&trial=noglow`, with one 300 ms frame at the
start. Drawn cold, a picture each was an SVG to open and a PNG to write,
and the carry was over first. Now one sheet holds them all
(`glowPicsMade`), written as lossless WebP and shown through an SVG
viewport onto it. For the whole chart's 75 pieces at CPU ×3: the sheet
(4075×2348) took 877 ms to write as PNG and 376 as WebP; laying 75
prepared pictures takes ~20 ms. A zoom makes them again (`glowViewScaled`),
since they are drawn at the scale they are seen. Tried and dropped: a
canvas per picture in a `foreignObject`, which needed no file at all —
while one stood in the drawing, double lines beside it moved by a pixel,
and a canvas drawn by the graphics processor showed nothing.

19.12, later (0.33.7): the owner's carry of the whole chart was in the
far view, through the selection frame. There `carryPlate` refused
(`lodLevel`), so the carry drew every line afresh on its first step; a
line drawn afresh lost `lod-keep` and was hidden until the drop, and its
glow picture went with the old element. Now a far-view carry whose every
entry the frame keeps moves the drawing whole, the stylesheet shows a
picture laid before a kept piece, and a line drawn again is found by its
two ends and given its picture back (`glowRelay`). The meter (`#fps`)
reports the glow's own count (`glowTally`), since a bench cannot see why
a phone's glow is out.

19.12, evening (0.33.8): the meter on the owner's phone read "glow 0/165,
ahead 0 · The source image cannot be decoded". A merge's joint bead keeps
`data-pair`, two ids joined by a NUL, which XML may not hold; copied into
the picture, it made the whole sheet unreadable — and a group without a
joint, which is what the benches carried, never met it. The copy now
drops `data-*` and the job drops XML-forbidden characters; a sheet that
still fails is made again in halves (`glowSheetsMade`), down to one
picture. Sheets are 2048 square at most; a bigger piece has its own.

19.12, night (0.33.9): the owner's meter then read "glow 155/165". The
ten were five line notes, refused because a note is text (`glowPicJob`
turned down any piece holding `<text>`), and five pieces hidden with
`display: none`, which `glowPieces` counted though nothing shows them.
A note's picture now carries its words — the copy keeps the font
properties (`GLOW_PIC_STYLE`) and the id a `textPath` points at, renamed
for the sheet — and hidden pieces are not counted. Lit against pictured,
a note at ×3 on a Pixel 7: no pixel differs by more than 4 of 255.

19.12, night (0.33.10): pulling the selection frame over the whole chart
in the far view dropped the owner's frames too (a recording, no meter).
The page's own work for it is small — Pixel 7 emulation at a third of
the speed: `areaSelect` 5 ms in the middle, 19 at most, `setSelection`
3–4 ms on the moves that change what is picked, 60 fps with one long
frame of 83 ms — so, as with the carry, what costs is the phone blurring
the glow of everything lit on every frame. The glow is out while the
frame is pulled (`markAreaMoving`), and `#fps` meters it ("frame: N fps").
