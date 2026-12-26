# Changelog

All notable changes to Rizomatica API, the platform that draws Encyclopedia Rizomatica. The same list is shown in the
chart's own About panel; both are generated from `VERSION_LOG` in
`src/app/20-about.js`, so this file and the page can never disagree.

Releases before 0.9.0 were not numbered.

## 0.45.0 — "Lines of their own" (2026-12-26)

- The chart's file is form 8: each line is a record of its own in connectors, from one entry to another with how it is drawn, rather than an entry naming its parent with its look kept apart in edgeStyles. A second line between the same two says again: 2, and an entry's word for its line is each line's label.
- A chart of an older form opens as before and is written in form 8 at its next Save or Export, each of the owner's charts on its own; a draft, a Save waiting in the outbox and a look back at an old save read as they did.
- Two lines drawn into one entry on two devices are merged as two records, where they used to collide as one entry changed twice; a save of form 8 on a chart still of form 7 is merged with it in form 8, and a page from before form 8 is asked to reload rather than save over one.
## 0.44.0 — "In another page" (2026-12-26)

- A chart can be shown in a page of another site: About has an Embed button with the code to paste, for the main chart or any other, opened at the picked entry if asked. Inside that page the chart is read-only for everybody, with its pictures, without the top bar, and its name in the corner opens its own page.
- In another site's page the wheel scrolls that page, and Ctrl (⌘ on a Mac) with the wheel, or a pinch, zooms the chart. `theme=dark` or `theme=light` in the address matches the page around it.
- The owner can keep a chart to its own site: a box under the chart's name in About. Another site's page then shows only a link to it.
- In any frame of another site the page never signs in and never uses a session kept in the browser, so a page around it cannot lay its own buttons over the editor's.
- A link to an entry of one of the other charts (`?c=` with `#entry=`) opens that entry once the chart has come.

## 0.43.0 — "Each its own page" (2026-12-26)

- Each of the owner's other charts has a page of its own on the site, at c/<slug>/: a link to it shows that chart's name, description and a card with its logo, and opens the chart. Its chart.json is published beside it, as the main chart's is beside the site.
- A link to a chart added since the site was last built still opens it.
- The service's EDITORS are the people who may be given a chart; the owner names, in About, which charts each of them edits, the main one included. An editor named on none edits nothing.
- Adding, renaming or taking a chart off the list publishes the site again, so its page follows.
## 0.42.5 — "Out of the cut" (2026-12-26)

- A figure card cut to its picture is cut off at the rule, and the picture grows out of the cut as a box of its own proportions; the words stay in what is left of the figure.
- A card with a picture can no longer be made so small that the picture is gone.
- A split's ports are a portrait's: a thin strip on each side of a square standing a gap off the dot, caught along the whole side.
- A template's words stand in the middle of the roomiest place the outline has for them, so the figure is no larger than it needs to be, and they keep clear of the outline.

## 0.42.4 — "Inside the figure" (2026-12-26)

- A card laid out in a figure keeps its picture whole in the room the figure holds words in, so it grows and shrinks with the figure, and a template resized out of its proportion is drawn as its proportion makes it, bands and all.
- Cut the frame to the picture works on a figure card: the picture stands on the rule at its own proportions, with nothing filled round it.
- A figure offers no pop-up card, in the entry's panel or in the node maker.
- An entry's port dots wear the colour of their border, and on several borders they are small enough not to run into one another.

## 0.42.3 — "One set of ports" (2026-12-26)

- A split's ports are the sides of the square its dot is drawn in.
- An entry's corner grips are drawn over its tabs, so a tab no longer hides one.
- An entry with ports of its own shows them on every border, as one set: a port a connector takes on one border closes on the others, and a line drawn to another border takes the nearest port still open there.

## 0.42.2 — "Where it meets" (2026-12-26)

- A character's card opens growing out of its portrait: the card and its stub no longer move off the portrait as they come.
- Lines crossing near their ends hop for as long as the arch fits: the room kept for an arrowhead was counted twice, and a point the route repeats, or one on a straight run, was taken for a turn the hop had to keep off.

## 0.42.1 — "All of a piece" (2026-12-26)

- A line with no colour of its own that leaves a merged entry runs in that entry's colours, as a gradient, and a joint on the next merge's bar holds every colour of the two lineages it joins.
- Unfolding a scenario in the scenario studio no longer makes the window's bottom jump.
- Every window, menu and list now comes and goes with motion: the style bar, the long-press menu, the overview, the picture viewer, the player, the ways to pick an area, the stickers and every folding heading.
- A portrait's stub and its card light as one, with no gap between them at any weight, and the card's light no longer lies over the portrait.
- A connector of a merge set in front hops over the lines it crosses, as any other connector does.
- A connector that went round an entry is routed again while the entry is carried away, not when it is dropped.
- The tabs of an entry and of its card are as heavy as its border, and grow with it, so what they hold keeps its room.
- On a phone, the colour the pipette takes is copied when the finger is lifted.
- A split's ports are drawn as an entry's are: a band on each side, shown when pointed at.

## 0.42.0 — "Side by side" (2026-12-26)

- The chart's logo and its name are no longer one or the other: the logo stands left of the name, and the owner chooses in About where it stands instead: right of the name, above it, below it, or alone in its place.
- The place is kept in the chart's settings with the logo, so Save, Import and Export carry it; a logo that does not load gives the name back wherever it stood.

## 0.41.1 — "Over and under" (2026-12-25)

- A template made from an SVG is sized as a drawn figure is: empty, it is its outline round one grid cell, and with words it closes on them. The words stand in the middle of the template, or, where its middle is open or narrow, in the roomiest place it has.
- The scenario studio, the connector's menu, the tags', the background's and the long-press menus, the menu of a free picture and the style bar's lists now go away as they came, as the top bar's lists do again: they were shut at once.
- On a phone, the bar that says a heading can be dragged is on the entry's sheet only, not on About, the Node manager or the other windows.
- On a phone, opening or closing a drawer leaves the menu of new entries open.
- The pencil's thickness is offered by pressing the pencil again, as the border's weights are offered: ×0.5 to ×3, the last pick kept in this browser. Pressed with the list open, the pencil is put down.
- A border and a line ×2.5 as heavy are kept: the style bar offered them, and the chart dropped them.
- The stub between a portrait and its card starts at the edge of its outer ring and stops at the card's, instead of lying over a ring of another colour.
- A connector can be set in front of the lines it crosses, or behind them, from the style bar. In front, it hops over them, or with hops off is drawn over them; behind, they hop over it.
- MEGA's window shows the way down to a folder as the other drives' window does.
- The overview shown again is its own size in its corner.

## 0.41.0 — "A logo of its own" (2026-12-25)

- The owner gives the chart a logo of its own in About, under the chart's name: a picture, PNG, JPEG, GIF, WebP or SVG, shown on the top bar in place of the name, for readers too. Without one, the name is written there as before, and a logo that does not load gives the name back.
- The logo is kept in the chart's settings, so Save, Import and Export carry it like the background; Save sends a large picture as a file beside the chart, and an SVG stays inside the chart. Take it off brings the name back, and choosing it is a step of undo.

## 0.40.0 — "More than one" (2026-12-25)

- The owner keeps more than one chart on the site. About lists them, and the owner adds a chart there by its name and an address, renames one, or takes it off the list. Each opens at the site's address with ?c= and its own address after it; the main chart stays where it was.
- Each chart has its own file, kept beside the main one in charts/ and made by its first Save, with its own history of edits, its own suggestions and its own pictures. The owner and the editors edit every chart; a chart taken off the list keeps its file and its history.
- The write service keeps the list in the site repository's variable RIZOMATICA_CHARTS, and every request about a chart names it, so a Save, a suggestion or a picture goes to the chart it was made on.

## 0.39.1 — "On trial" (2026-12-25)

- The look key beside About switches between the current look and the one on trial in place of Fluent: the page's keys and layout in softer frames, a pressed key tinted rather than filled, words in the sans and numbers in the mono, Fluent's icons, and words on the top keys on a wide screen. The chart's words are drawn exactly as before in it; under Fluent they took the page's letter spacing.

## 0.39.0 — "Gone as it came" (2026-12-24)

- Carrying a merge's junction or a sum's operator along its bar keeps the shape of a curved line out of it: the corner it is held by rides with it.
- A line in a merge or a sum that wears a gradient carries all of its colours on: into the merged line's gradient, the entry it leads to, and the joins and operators on the bar.
- The Node manager, the maker of a node of your own, About and every other window, and the menus of the top bar, go away as they came, fading and sinking, rather than vanishing.
- No list on the editor's panels opens in the browser's own window any more: the scenario studio's, the background's, the switch's and the rest unfold as the style bar's do, and fold back up. A scenario folds open and shut over a moment.
- The button that forgets the eyedropper's colour is the reset drawn everywhere else. On a phone, a long press on the eyedropper copies the colour it holds.
- On a phone, with the top bar folded, the tagline sits close above the toolbar under it.
- The pencil writes as thick as is picked beside it, from 1 to 12; the choice is kept in this browser.
- Import and Export, and the other menus of the top bar, open clear of the drawers' tabs.
- The overview is sized by its corner, and keeps that size in this browser.
- A line whose corners were set by hand is routed before the rest, so a line routed by itself steps round it instead of crossing it.
- Entries carried together keep the line between them as it was carried only when that shape crosses no more lines than the line routed afresh would; otherwise it is routed again and no corners are written.
- The ring a picture from Google Drive, Yandex Disk or Dropbox turns while it loads is as thick as MEGA's: the controls' thin stroke no longer reaches it.

## 0.38.9 — "Held where it stands" (2026-12-24)

- A merge carried away leaves its junction where it stands on the bar, as a sum leaves its operator, and the line routes freely after it.
- A sum's result carried clear across its bar is met from its own side: the line leaves the operator towards it instead of going up and round.
- A sum's bar carries no beads where its numbers land: its operators mark the joins.

## 0.38.8 — "Free after the sign" (2026-12-24)

- A sum's result carried away leaves its operator held on the bar without a corner written into its line, so the line routes freely to the result and its corners are taken and moved as a merge's are, straight or curved.

## 0.38.7 — "Opens again" (2026-12-24)

- A chart with a sum whose sign is drawn opens again: the sign's strokes were read by the first drawing before the program had them, and the page stopped there.

## 0.38.6 — "Two looks" (2026-12-24)

- The owner's bar has a Fluent key beside About that lays the proposed look over the page and takes it off again: Fluent 2's greys, type and keys, the bar in two rows with words on its keys, the drawers' tabs as a rail, and Microsoft's Fluent UI System Icons in place of the page's own. The choice is kept in this browser; the chart is drawn as before either way.

## 0.38.5 — "Round one cell" (2026-12-24)

- A character's portrait inside a double rim is cut at the inner rail, and the gutter between the rails is paper, so a line meeting the rim no longer shows over the picture. A heavier rim no longer runs over the words of the portrait's card.
- A note written along an amalgam's curved arrow follows the curve, not the bends under it, and a note along any curve keeps its band square at its ends where the line bends tightly.
- Numbers and sums may be sized by hand, and take a colour of their own from the style bar. A sum's sign is drawn in strokes like the page's other symbols, all six the same size, and it and its frame wear the colours of the numbers that meet at it. A result carried away leaves its operator where it stands, and the line bends after it, as a merge's held corner does.
- An empty figure is its outline round one grid cell, as an empty box is that cell, and none may be made smaller.
- A merge's straight drop offers a corner to take a quarter in from either end as well as in its middle.

## 0.38.4 — "One name" (2026-12-24)

- The old name is gone from what the platform reads: CI and the write service read only RIZOMATICA_ variables and secrets, the browser keys kept as rhizome.* are no longer copied, and the drafts, the outbox, the drives' previews and the mark in a suggestion's issue are kept under rizomatica names. What was kept under the old ones is left behind.

## 0.38.3 — "Drawn over" (2026-12-24)

- A split's dot is one disc of colour: the rim it was drawn with no longer shows as a thin ring round a gradient.
- An entry's glow starts at its border as drawn, so a heavier border keeps the same glow beyond it; the stickers in its words no longer glow with it.
- Where one line hops another, the hop is drawn over the line it crosses. An end of a connector carried from its port may be let go on a port of any other entry, which then takes it. A lever's connectors meet the block with its value, not the square round it.
- A sum's sign has its sign chosen on its own bar, which no longer offers the side of the line or writing along it; its square is one grid cell whatever the sign.
- The drop-down lists of the text toolbars unfold as the style bar's do. The connector's panel uses the page's own drop-downs instead of the browser's, and its button that routes the line again is the reset drawn everywhere else. The + of the add button and its ... are drawn like the page's other symbols, the dots in the middle.
- Moving from one kind's gear to another's in the add menu opens its card again as it rises.
- MEGA's window draws its folders, pictures, clips and rings as the other drives' window does.
- Signing in asks to remember the account first, then offers the accounts signed in from this device to pick from, or another. The drives' Switch account and Sign out are buttons with symbols, like the one beside the avatar.
- A sum's operator is its point: taken in hand it carries the result along the bar, as the dot of a merge does, and no longer slides along a number's line.
- A connector avoids crossing another where a short way round is on offer.

## 0.38.2 — "Named by what" (2026-12-23)

- The suite's scenarios are filed by subject — connectors, entries and their words, tags and references, pictures and media, the chart as a file, the panels and tools, the reckoner, the published site, the speed of drawing — instead of by the weeks they were written in, and every scenario is named by what it checks: none is "this round" or a date any more. The bodies are unchanged.
- The program's comments say what is so rather than on which day it was asked for, and tools/names.js, run with the lint, refuses a file, a scenario or a comment named by a date.

## 0.38.1 — "Locked" (2026-12-23)

- Signing in is bound to the page that began it: the page sends a random word with the sign-in and takes a session only when the same word comes back with it.
- What anybody may read through the write service (the history of edits, a save as it was, the open suggestions) is kept briefly and limited per address, and reads only the chart's own file; the history no longer carries anybody's e-mail address.
- The suite's build tools are brought up to date where an advisory named them.

## 0.38.0 — "At once" (2026-12-22)

- A Save shows to every reader at once. The site's page asks the write service for the chart as the repository has it now and draws that, rather than the chart the site was last published with; a Save no longer waits minutes for the publish, and the owner's page that was behind becomes an editor on the chart it then shows instead of asking to be reloaded.
- The platform's repository keeps no chart of its own: the chart lives where `data` says, and a checkout draws an empty one. The lists of what a chart file holds (its parts, their names, its settings, a template's keys) are written from the file's schema, so a field is added in one place.
- The chart's file is made from the values the page holds, not written as JavaScript and read back; it is the same file, byte for byte.
- Faults that were swallowed are told: a throw of the page's own that it catches to go on, and an editing function asked for on a reader's page before the editor came, now reach the list of faults in About. The first one found: on the site the page's first redraw as a reader stopped half way.
- A halo's filter goes with its entry, so the drawing no longer keeps one for every entry ever drawn.

## 0.37.3 — "Without asking which" (2026-12-22)

- Signing in asks once whether to remember you on this device. Remembered, the next sign-in takes the GitHub account the browser is signed in to without asking which, and the sign-in outlasts the browser being closed; not remembered, GitHub asks which account each time, and the sign-in ends with the browser. Sign out forgets the choice.
- Connecting Google Drive, Yandex Disk or Dropbox takes the account the browser is signed in to there, without asking which. Google still asks for its consent, without which a drive connected again would not stay connected.

## 0.37.2 — "Set up by one button" (2026-12-22)

- A copy of the platform made from a fork sets up its sign-in with one button: its write service has a page, /setup, that asks GitHub to make the GitHub App with the service's addresses and permissions already filled in, and takes the app's keys back itself. Nobody copies a client id, a secret or a private key by hand, and editors' saves work from the start. Only an app made by the repository's owner or a listed owner is kept; one made by anybody else is deleted. Keys set as Secrets by hand still win.
- A fork gives CI one Cloudflare token: the account it belongs to is asked of Cloudflare, so CLOUDFLARE_ACCOUNT_ID no longer has to be copied. The setup page's address is printed in the run's summary.

## 0.37.1 — "Read again" (2026-12-22)

- Import carries the line under the wordmark. A chart imported, or merged by a Save, kept the line of the chart it replaced and dropped its own; every setting a chart file holds now goes through one list, so Import, Save and Export carry the same ones.
- A box asked for a pop-up card shows none until its card has words. A template that turned the card on gave every new entry an empty card beside it.
- A split's dot no longer asks the browser to lay the page out on every frame of a carry.
- A reader downloads less: what only the one editing does (reading a written field back, Import, the long-press menu, the page's own dialog, the kinds of medium and the legend's own rows edited, a moving picture's player) comes only with the editor. The reader's program is back to its size at the last cleanup.

## 0.37.0 — "Kept closed, shown open" (2026-12-22)

- The chart's repository may be private. What any reader sees of it, the history of edits, a save as it was, the open suggestions and the files themselves, the write service now reads with the app's key and passes on. A reader's suggestion is opened by the app on their behalf and still shows as theirs.
- One address may ask the service for at most 200 of the chart's files a minute: plenty to look at the chart, too few to take all of it at once.

## 0.36.1 — "Turned about itself" (2026-12-22)

- A character's card glows as its portrait does: at a heavier border the light round the card is thinned as the portrait's is, and a flat card's glow is no longer cut short by its edge. Entries with language tabs, links or templates glow the same way.
- A lever with a wavy border keeps a straight frame when it is picked. It is drawn in the middle of its box, so a lever turned a quarter turns about itself. Its value stands left or right when the entry is aligned so.
- On a phone, the entry's sheet stands on the keyboard while a field in it is written in, and is never taller than the room above the keys.
- A split is drawn in the colour its line arrives in, and each line leaving in another colour tints it from the side it joins. It changes as soon as a line does.
- Any box can have a pop-up card, as a character has: turned on in its drawer or in a template of the node manager, with words of its own, kept open or not, on the side chosen.

## 0.36.0 — "Shown, not handed over" (2026-12-22)

- On the published site readers are shown a copy of each picture and clip, made by CI once the file is saved: a picture at most 1600 pixels on its long side, as WebP; a clip at most 720p, as H.264 with AAC sound, which every browser plays. Neither carries the original's metadata, such as where a photo was taken, and neither is ever made larger. Until its copy is made, a file is shown as it is.
- The owner's and an editor's Export carries the files themselves, not the copies.

## 0.35.0 — "Whose it is" (2026-12-21)

- In My files every picture and clip has a © in its corner, for whose it is and on what ground the chart shows it: fair use (17 U.S.C. § 107), quotation under Article 32 of the Copyright Act of Japan, a Creative Commons licence, the public domain, or the owner's own words. Opened, a file says it under its name, as a wiki's page of a file does, with a link to the text of the law or the licence.
- A reader on the site looks at the chart's pictures and clips without taking them: a picture has no Save in its menu, a clip has no download and no picture-in-picture. An Export a reader takes names the files at the site instead of carrying them inside; the owner's and an editor's Export carries them as before.
- A Save keeps a drive picture's original and a clip's first frame, which it used to leave out of the file.
- On the published site the chart's pictures, clips and fonts are passed on by the write service, and only to the site's own pages: a picture's address copied into another site, or opened on its own, shows nothing. The same holds for files from the owner's drives. The site no longer publishes the media folder beside the page.

## 0.34.4 — "Its own name, kept" (2026-12-21)

- What the chart is called is saved with it. The name, the description, the line under the wordmark and the words in About were shown as soon as they were typed, but none of them was written into the chart a Save sends, so the owner's name for the chart never reached the repository and the next load put the platform's name back.

## 0.34.3 — "Said in fewer words" (2026-12-21)

- The comments in the code, the README and the notes on how the code is worked on are cut down to what each thing is for: a line or three, without the history of how it came to be, which the changelog and the repository keep.

## 0.34.2 — "Light from under the line" (2026-12-21)

- A split's dot, a bead where lines merge and the plate of a note or a sum's sign, picked out, glow from under the connectors: their glow lay over the line they stand on, and the line looked lit for a finger's width either side of the dot.
- A lever keeps its glow when it is one of several picked, and a switch's pill glows with its box.
- A connector on a merge set to curve carries its callout and its notes along the curve, and its part of a lit merge is lit along the curve too, not along the corner it was drawn through. Onto the end of the bar it comes down under its port and turns once.
- The glow of a picked line or border is as strong at any weight: a line three times as heavy lit half as much again round it.
- A switch turned a quarter turns its pill or its lever with it, and a lever with a wavy border draws no wavy box round itself.
- A split's dot is its lines' colour through and through; its rim was the entry's own ink, a black ring round a red middle on red lines.
- On a phone, the entry's sheet stands on the keyboard while a field of it is written in, instead of behind it with a blank strip above.
- A card cut to its picture and turned on its side is met at its outline: its lines were met in the air beside the picture.

## 0.34.1 — "A new address" (2026-12-20)

- The site moves to https://encyclopediarizomatica.github.io, published from the repository encyclopediarizomatica/encyclopediarizomatica.github.io: the page, the write service and the chart's schema name that address, and the chart's links to its own entries follow it. What this browser kept for the old address stays with the old address, so the owner signs in once more at the new one.

## 0.34.0 — "Rizomatica" (2026-12-19)

- The platform is called Rizomatica API now, and this chart Encyclopedia Rizomatica: the chart's name is its own (set in About), and the wordmark on the top bar shows it, the words joined by the red dot, broken after it on a phone; a chart that names nothing is called Rizomatica API. The icon is E·R. The platform is renamed all through, not only where a reader sees it: the write service is rizomatica-api, the variables and secrets CI reads are RIZOMATICA_, the built page is rizomatica.html. Nothing kept is lost to it: a variable or secret under its old RHIZOME_ name is still read, every key this browser holds under the old name is copied to the new one when the page first opens, the drafts and the outbox stay where they were, and a picture picked from a drive before the rename is still served by the old service at the address the chart names.

## 0.33.10 — "The frame pulled lightly" (2026-12-19)

- While a finger pulls the selection frame, the glow is out, as it is while one moves the view or carries entries, and it is back on what the frame picked once the hand lets go. The frame picks again as it goes, and a phone blurs the glow of everything lit afresh on every frame anything over it is drawn, which is where its frame rate went.
- With #fps the meter also counts frames while the selection frame is pulled, and once it is let go gives their middle rate and the longest of them.

## 0.33.9 — "Every glow carried" (2026-12-19)

- A line's note keeps its glow while a finger carries it. Its picture was refused because the note is words, so the meter counted 155 of 165; the picture now holds the words too, in the faces the page draws them in, and a note that runs along its line keeps the path it runs along.
- Glowing pieces the chart keeps hidden until they are wanted are no longer counted among those whose glow must be kept, so the meter reads all of them when all of them are kept.

## 0.33.8 — "A sheet the phone can open" (2026-12-19)

- The glow of a carry shows on a phone. A bead where lines merge keeps the pair of entries it joins in an attribute with a NUL between them; copied into the glow's picture, it made the whole sheet an SVG no browser opens, and the meter said "The source image cannot be decoded" with 0 of 165 pictures. The picture now copies nothing the page keeps for itself, and leaves out any character an SVG may not hold.
- A sheet of pictures the browser still cannot open is made again as two halves, down to a single picture, so one piece that cannot show its glow costs only that one. Sheets are at most 2048 pixels square, and a piece bigger than that gets a sheet of its own instead of none.

## 0.33.7 — "The far view carried whole" (2026-12-19)

- In the far view, a carry of everything the selection frame holds kept none of its lines: drawn afresh on the first step, they lost the mark that keeps them shown round the frame and stayed hidden until the drop. Such a carry now moves the drawing whole, as it does nearer, and its lines and the pictures of their glow stay where they are.
- With #fps the meter also says what became of the glow on a touch screen: how many glowing pieces have their picture now and at most, how many were made ahead, how many were lost as their piece was drawn again, and why a sheet of pictures could not be made, if it could not. A line drawn again during a carry gets its picture back, as an entry already did.

## 0.33.6 — "The glow that shows" (2026-12-19)

- A carry's glow pictures show on a phone. Each was written out as a PNG of its own, which for a big group took longer than the carry lasted, and the glow was out the whole time. Now they are drawn together on one sheet, written as lossless WebP (twice as quick to write), and made again ahead of the carry whenever the view is zoomed.
- The pictures of what is picked are made again after a zoom, while the page is idle: they are drawn at the scale they are seen, and made ahead at the old scale they were thrown away at the carry and made from scratch. A carry that begins while they are still being made waits for those rather than making them a second time.

## 0.33.5 — "The glow carried as a picture" (2026-12-18)

- On a touch screen a carry no longer has the phone blur the glow round the picked entries again on every frame: measured with #fps&trial=noglow, a big group carried at 10 frames a second with its glow and 120 without. The glow of whatever the carry moves whole is drawn once, as a picture, and moves with its entry, looking as it did; it is drawn ahead while the entries stand picked, so it is there from the first step. What has no picture (words that glow, a piece drawn anew on every frame) is unlit until the finger lets go, as in a pan. A mouse keeps the glow as it was.

## 0.33.4 — "Every carry metered" (2026-12-18)

- The meter of a carry's frames (#fps) counts a carry of the whole chart too. That carry moves the drawing rather than drawing it, never came to where the meter started, and showed nothing.
- With #fps&trial=noglow (or nolines, nodim, several by commas) the meter runs a trial: the glow round picked entries, the lines or the fading is put out for the carry only, so a phone can say which of them its frames pay for. The chart is drawn whole again once the carry ends.

## 0.33.3 — "A meter for a carry" (2026-12-17)

- Opened with #fps at the end of the address, the page shows a meter of a carry's frames in its corner: while an entry is carried, the frames drawn over the last second; once it is let go, the carry's middle frame rate, its longest frame and how long the drop held the page. It is for measuring a carry on a phone, where there is no profiler to hand.

## 0.33.2 — "Lines may wait" (2026-12-17)

- While part of the chart is carried, the entries move on every frame, and a line that would make the frame late may keep its last drawing for a frame or two and be drawn in the next; none waits longer than three frames, a hand held still sees every line in place within a frame or two, and once let go the chart is exact. A group of twenty on a slow phone moves about a seventh more smoothly.

## 0.33.1 — "Let go lightly" (2026-12-16)

- A drop draws only the entries it moved. Every other entry was drawn again to find it as it was, and the drawers' lists with it, though where an entry stands changes nothing they list: the page is held about half as long after letting go of one entry, a quarter less after a group.
- Carrying the whole chart now and then wrote corners into lines carried in it that an ordinary carry left as they were: the drop routed them among the other lines and entries where they had stood before the carry, which a carry of everything does not draw again.

## 0.32.10 — "Carried as it is" (2026-12-16)

- A line between two entries carried together moves as it is from the first frame of the carry, and keeps that shape when they are let go: its corners are written down, as a line laid by hand has them. Routed again, it went round the entries that had stayed behind and came out another shape every time the group was moved.
- Carrying part of the chart draws less on every frame: an array whose members are all in the hand is moved with them, and one the carry does not reach is not drawn again; either keeps its glow of being picked.
- The other drives' windows show MEGA's ring as MEGA's window does: the same size and colours, grey and turning while a preview waits its turn, then filling in red as its bytes come.

## 0.32.9 — "One window for every drive" (2026-12-16)

- Every drive is picked from in a window like MEGA's: the way down as buttons, pictures filling their cells, several files marked and put in My files together with Add. Google Drive is looked through here too, rather than in Google's own window, which could not be made to look like the others and showed no preview of a file not picked before; connected for the Picker, it asks once to be connected again, for the whole drive. Previews go on coming with the window closed, and are kept: MEGA's window is hidden rather than taken away, and every cell of its folder is asked for; the other drives' previews are fetched a few at a time whatever the window does, and kept in this browser, so the next look shows them at once. Google's previews are asked for with the drive's own token, so a file shared with nobody shows one too.

## 0.32.8 — "Every page in its cell" (2026-12-16)

- Six of the owner's forty-five pages in MEGA's window stayed empty. A picture as large as 64 MB is now fetched whole for its preview (it was 32), the largest one at a time; a fetch is tried three times; a file whose check megajs disputes once every byte has come is shown all the same; and a cell left empty says why when pointed at, with a ↻ to try it again. The window the other drives are looked through in shows the same ring while a folder is read and while each preview comes.

## 0.32.7 — "Drawn as it comes" (2026-12-15)

- A line drawn out of a split and left to inherit its colour goes on in the colour its line arrives in — a gradient's last colour, a colour chosen for it, or the entry it comes from — and follows it as it is drawn: recolour that entry, and every inheriting line after it, through split after split, changes with it.
- A split is drawn in the colours of its lines, as a merge is: the colour arriving and those going on, left to right, as a gradient — and as one plain colour while they are all the same. Anything else whose gradient would be one colour over and over (a merge's bar, a connector, the field's ground) is that colour too, with nothing put in the page to work out on every paint.
- A box's chips stand two and a half units apart, clear of each other, rather than so close that their outlines overlapped into a dark line between every pair; a chip, and a link's tab, is drawn in the border's colour made solid, and its foot runs into the border it stands on.
- A line with no head runs on to its port under the border, as a line with a head does, rather than stopping at a see-through border's outer edge and leaving a seam where it met an entry in an array.
- The sections of the figures' card, the flowchart and My shapes, fold open and shut over a moment, as the drawers' sections do.
- A sum's result grows about its middle as its number lengthens, so the line into it, the operator on the bar and the whole bundle above stay where they were.
- A connector offers as many places along it as it is long: every twentieth on a long one, every tenth, fifth, quarter or only its middle on a shorter one — places at least three grid steps apart, never nineteen a pixel or two apart.
- Numbers and signs in a menu are drawn, as its other symbols are, at the one stroke every symbol on a control has: a weight's ×0.5 to ×3, the operators of a sum, the 90° on the turn. A bare end is a plain line rather than the word No, the ... under the + and the arrow back in My files are drawn, and the icons drawn at a weight of their own are drawn at the common one.
- A custom entry's picture, in its maker and on its button, is framed on what is drawn: a figure stands in the middle of the stage, not off to a side or squeezed, a figure is shown as large as the plain box, and the plain box is shown as a box rather than the small square an empty entry starts as.
- Every ✕ in a manager asks first: a category, a tag nothing carries, a reference nothing cites, a sticker, a picture or a font of the chart's, a kind of medium or one of its fields, a scenario.
- A split is picked as a connector is: it glows, and nothing else on the chart steps back. A reader does not pick it at all.
- A split's ports are drawn as an entry's own ports are: paper and ink, the same size and weight, growing the same way under the pointer.
- A character's card and the line to it are drawn at the weight of the portrait's rim, not thinner: 2 beside 2 at the stock weight, where they were 1 and 1.2.

## 0.32.6 — "Point, not person" (2026-12-15)

- A split is picked as a connector is: it glows, and nothing else on the chart steps back. A reader does not pick it at all.
- A split's ports are drawn as an entry's own ports are: paper and ink, the same size and weight, growing the same way under the pointer.
- A character's card and the line to it are drawn at the weight of the portrait's rim, not thinner: 2 beside 2 at the stock weight, where they were 1 and 1.2.

## 0.32.5 — "Smooth under the finger" (2026-12-15)

- Carrying an entry on a phone is smooth: a frame draws again only the connectors that change, and the rest stand as they were. Before, every connector was drawn afresh on every frame, and the page restyled whole for one rule of its stylesheet.
- A letter typed into an entry on a phone shows at once: the entry written in is drawn again, and its connectors only when it grows, rather than the whole chart on every key.
- A word typed by a phone's keyboard into an entry with a reading is no longer written twice: nothing in the field moves while the word is being composed, and the readings are seated once it is done.
- Carrying the whole chart is smooth on a phone: with every entry in the hand the drawing is moved as it is and nothing is drawn until the drop, which draws it where it now stands. A group carried moves the lines between its own entries rather than drawing them again.

## 0.32.4 — "Every picture in its cell" (2026-12-15)

- In MEGA's window every picture shows its preview: a cell is fetched once it is in view, and only while its folder is open, rather than behind every folder opened before it; what came is kept small, so a folder opened again, or the window opened again, draws at once; a fetch that failed is tried once more; and a ring in the cell turns while it waits and fills as the file comes.

## 0.32.3 — "One line out, many shown" (2026-12-14)

- A split has ports of its own, as an entry has: four small rings round the dot, which show when it is pointed at (on a phone, when it is picked), and a line drawn out of a port goes on from the split. The dot itself is what carries it along its line; pulling it off the line no longer draws.
- A split goes on from one line, so it takes no second one in; and deleting the line into it deletes the whole of it — the dot and every line out of it — in one step of undo, since a dot divides nothing on its own.
- A switch's lever has its range in two fields, where it starts and where it ends, with the dash between them and a semicolon before the step. A range that starts higher than it ends steps down.
- Every symbol on the page's buttons and menus — the crosses, the arrows of undo and reset, the pencil, the folding triangles, the style bar's pictures — is drawn at one weight of line, small enough to tell apart.
- The window that makes a custom entry fits its picture to its stage on a phone, and the outline's menu there shows its picture rather than its code. In the Node manager, and on the figures' tiles, the pencil and the cross are the small round buttons in the corners that My files has.
- The + menu, given more kinds than the room above it holds, draws them smaller without their names and then in columns to its left, so none goes off the screen or under a phone's bars.
- A button that changes its look — lit, picked, pointed at — changes it over a moment, and a menu that drops unfolds from where it was opened.
- On a phone the top bar's first row takes as many keys as fit beside the account and Save, and a key that is not there leaves no gap: My files, Suggestions and Export stand by the scenario studio.
- A portrait's card is as wide as its first tab's words, whichever tab is shown, and never narrower than its row of chips; its chips light with it. Any entry is widened to hold all its chips, a turned one too.
- The line under the wordmark shows on a phone too, and is the chart's: written in About this chart, with bold, italic, a colour and a face, as an entry's words are. A chart that has written none has no line there: the platform no longer puts one chart's words under every copy's name.
- From the fourth review: an editor's Save made after the owner moved the chart goes to where the chart is now, not to the file it was moved from, which a move leaves where it was.
- A chart moved to another repository goes in parts, its pictures a few at a time and the chart last, so one with many pictures moves at all; within one repository the pictures are named where they are rather than copied.
- The history of edits goes on past a move, at the place the chart was moved from, and look opens a save from before it.
- A lever that steps down makes the chart form 7, so a page from before it refuses the chart rather than count that lever up.
- The Dropbox keys reach the write service when it is deployed; a pull request's checks are handed no Cloudflare token; and a push is called only data against what this repository itself last published.
- A reader downloads 3 KB less: Save, the outbox, making a template of an SVG and a few other things only the one editing does are in the editor's file. And a control drawn as a symbol with no name of its own is called what it does, not by its character.

## 0.32.2 — "Where it was drawn to" (2026-12-13)

- A line drawn to or from an entry whose ports are fixed lands on the port it was drawn to — the one pointed at, or the nearest on that side — and stays there; the lines already on that entry keep the ports they were at, where they used to close up round the new one. Two lines put on one port share it.
- A split draws lines out of itself again: pulled off its line, rather than along it, the dot draws a new connector out of it, as a strip of an entry does. Carried along the line it still slides along it, and Ctrl still takes it anywhere.
- A split left with no line going on out of it, its last ones deleted, goes with them, in the same step of undo; and a split styled before its style bar went is drawn as a split now, the size it is and in its line's one colour.
- A picture in a set of picked entries is lit like the rest of the set.
- The step and range fields of a switch's lever are the height of the bar's buttons, small and written in the bar's own face.
- The owner's own kinds in the Node manager show their ✎ and × on a phone, where there is no pointer to bring them up.
- The alignment grid's key moved to the row of tools under the top bar, beside the guides and the hops.
- A portrait's card, lit when its entry is, is lit as one with its stub, round its border as it is drawn — double, wavy or dashed — rather than as a rectangle of its own.

## 0.32.1 — "Lighter from the drives" (2026-12-13)

- A picture added from Google Drive, Yandex Disk, Dropbox or MEGA is kept on the chart as a lighter copy — no longer than 2048 on its longer side, as WebP — made in the owner's browser as it is picked, with the file on the drive beside it as its original: opened with a double click, the picture shows the copy at once and then the original, as big as it is. A picture that moves, or one the copy would not make lighter, is kept as it is.
- A big picture on MEGA, which the service decrypts only a part at a time, is read in parts, so one past 4 MB can be put in; one that cannot be read is not put in, and says so.
- A clip added from a drive keeps its first frame, shown in My files, on the chart and in the window before the clip has come.
- A press on an entry's drawing that outlived the entry, or on a set naming such an entry, threw in readers' browsers (the faults list of 1.12 and 8.12); it now carries only what the chart still holds.
## 0.32.0 — "Where it lives" (2026-12-09)

- A fork of the platform publishes itself without a file of ours changed: CI works out where the copy lives from where it runs (tools/where.py) — the Pages address, the write service on the fork's own Cloudflare account, the repository, and its owner as the one who may edit — and writes that into the page in place of the original's addresses. Repository variables (RHIZOME_SITE, RHIZOME_API, RHIZOME_DATA, RHIZOME_OWNERS, RHIZOME_EDITORS) say otherwise where needed, and a fork does not copy them, so it can never inherit the original's service, owner or chart.
- The chart can be kept in another repository than the site's: `data` (owner/name/path/chart.json@branch) says where, Save commits there, the history of edits is that file's, and suggestions are that repository's issues. Without it the chart is src/chart.json, as it always was; the original site changes nothing.
- The write service's own secrets can be kept beside the code, as Actions secrets named RHIZOME_ and the secret's name, and are handed to the service on every deploy; a service with no session secret is given one, once.
- A fork starts with an empty chart. Its chart is kept in data/chart.json, which is not there until the first Save, so a fork no longer opens with the original's chart; the page draws nothing and the owner, signed in, has the whole editor at once.
- The owner says where the chart is kept, from the page: the first Save of a chart with no home asks — the fork itself, or any repository the GitHub App may write to, at any file — and About shows where it is kept now, with a way to move it, pictures and all, or to open a chart already kept somewhere else. The choice is the site repository's RHIZOME_DATA, written by the write service, which reads it again on every save, so a move counts at once; the site is asked to publish again after a move and after each Save to another repository. It needs the App's Variables and Actions permissions (read and write).

## 0.31.1 — "A point on the line" (2026-12-09)

- A split is a point on its connector, not an entry: the chart's file keeps splits in a list of their own (form 6, older files open as before), and a split no longer wears an entry's style bar, opens no entry panel and has nothing to cut, copy or paste — held, it offers a new line out of it and Delete, which joins its line again.
- A space typed at the end of an entry's words is drawn, so the box grows with it.
- On the style bar the border's line, weight and corners stand side by side, as do a connector's line and weight and its two ends. Weights go up to ×3 by halves, ×2.5 among them, and stay inside their buttons. The corners' button is a drawing: a sharp corner, and a round one while it is pressed. The quarter turn is a drawing too.
- A faded connector, and a merge's beads while one is carried, no longer show the line through the arrowhead or the bead.
- A double click in an entry puts the caret where it was clicked; a reading over the words is written in only when that is what was clicked.
- Changing an entry's language tab is animated: the tabs swell and settle and the words come in.
- A character's card grows to a long word in it, and an empty language tab makes a small card. A portrait is taken a little wider than the part chosen, so a thin border leaves no gap round it.
- Ctrl+S pressed straight after Esc in an entry's words saves them: the closed field no longer keeps the keys.
- With a thing in focus, a double click on the ground of its style bar holds the bar open — its frame turns orange — until it is double-clicked again or the focus moves.
- A switch's bar is the range in one field, with its dash put in by itself, the step, and a square for each position with its value on it. A step of nought, or one that runs past the range, is put to the nearest that fits, and a switch is always square.
- The custom node maker has a Multi-connecting switch: on, an entry of that kind can be joined to the same entry more than once, each connector a line of its own with its own look and its own way, side by side rather than one over another. Two plain entries are still joined once.
## 0.31.0 — "In parts" (2026-12-08)

- A clip from MEGA plays in Safari and can be wound on: the service answers it a part at a time, as it does the other drives' clips, rather than whole — which Safari would not play at all, and which held a large file twice over in the service's memory.
- A drive's SVG is no longer passed on as a picture: from the service's own address it could run as the service. Every file the service passes on now carries a policy that lets nothing in it run.
- A lever answers the arrow keys, Home and End, and a switch or a lever pressed from the keyboard keeps the focus, so it can be pressed again.
- On the owner's device, an editor kept for editing with no signal is let go two releases later, as the program is, instead of every release leaving one behind for good.
- Each save in About's history of edits can be looked at as the chart it was: “look” opens it in a tab of its own, read-only, with what has changed since marked on it — gone since in red, added since as a dashed green box, changed in amber, only moved in blue — and Then and Now to flip between the two.
- A reader's press on a switch, a lever or a scenario's step with a number draws only the entries it changed, rather than the whole chart again: at 600 entries, 6 ms in place of 126.
- The reader's page is lighter again (207 KB to download rather than 217): more of the editing waits until the owner or an editor signs in.
- An empty folder in MEGA's picker says it is empty, rather than showing the owner what MEGA sent.
- Behind the page: the chart's file and what a chart that counts comes to are one piece of code shared by the page and the write service; inside the page an entry has its fields named; the write service is in files by what they do; every comment that names something in the code is checked against it; and twenty checks press the page as a person does, in Safari's engine too.

## 0.30.8 — "In its own face" (2026-12-07)

- Writing in an entry set in another face, the box grows with every new line, the caret stays on it, and the box does not shrink back after a pause in the typing. A face, a size or a colour given to the whole text is put inside each line rather than round all of them, and an empty last line is no longer saved with the words.
- The in-entry toolbar keeps one width whatever face it names, so picking a face with a long name no longer folds it into two rows over the words.
- In MEGA's picker a picture MEGA keeps no small preview of — one uploaded by a tool that makes none — shows the picture itself.

## 0.30.7 — "Seen up close" (2026-12-05)

- In MEGA's picker files show their previews, and every file picked from Google Drive says its format.
- A double click on a picture or a clip — an entry's picture, a card's, a figure in a text, a file in My files — opens it over the page to look at: the wheel brings it closer, a drag moves it, Esc puts it away. Stickers stay as they are. A link to a clip on YouTube, Vimeo, Rutube, Dailymotion or VK Video is put in as that site's own player.
- A connector can be made lighter or heavier, from ×0.5 to ×3, and so can a wavy or a double border and line. A character's weight is its whole card's, not only its portrait's, and a link's can be changed too. Weights are written as ×0.5, ×1, ×1.5 and so on.
- A link can be wavy. Under the pointer, a link that several links lead to shows a preview of each, to pick and go to. A link can show a letter, a number or a short word of its own in place of the arrow.
- A switch's style bar works, and its range and step are on the bar itself rather than in a menu of their own.
- Writing in an entry, the caret is on the words again, not a row of the toolbar below them.
- A character's card shows its language tabs above it, and shows the tab chosen.
- In My files a picture or a clip can be taken out of the chart with its cross, and Fonts open and close without jumping. My files, Suggestions, Import/Export and About light up on the top bar while open, and both halves of a pair like Undo and Redo light up alike.
- The ports of an entry with ports of its own take the pointer more easily.
- Dropbox can be connected in My files, like the other drives.
- Picking one number of a sum lights the whole sum.

## 0.30.6 — "Seen before picked" (2026-12-05)

- MEGA's picker shows every folder and file of the drive, whatever order MEGA lists them in; an empty folder says how much MEGA sent.
- Previews of pictures and clips show in the cloud drives' folders: they were asked for lazily before they were in the page, so never at all.

## 0.30.5 — "Either way" (2026-12-04)

- A switch is set up from its own style bar, not a right click, and its stick travels from left to right. It has one plainer look; the slider and the dial are put away for later. Picked, it glows as one drawing.
- Every operator of a sum of three numbers or more stands on a joint of its own.
- A note carried along a connector round a bend stays on its side of the line.
- A picked connector stays picked when one of its ends is carried to another port.
- The top corner grips of a picked entry take the pointer every time: the style bar and the side strips no longer cover them.
- The theme button shows a sun in the light theme and the moon in the dark.
- On a computer the scenario studio opens under its button. A scenario can set a number entry to a number.
- On an entry with ports of its own, only the port under the pointer lights. The default entry's preset can be turned into a custom entry. In the maker, ports and a size of its own are each behind a switch, and the size is counted in cells of the grid.
- An entry's border can be made lighter or heavier.
- A figure of several closed pieces draws, and takes a press on, every piece, and glows as one.
- Cloud drives open in a window over the page, with the account you are signed in as, a way to switch it and to sign out. The buttons are the drives' logos, with a tick once connected and a cross when connecting failed. Signing in as the owner signs the drives in again. Yandex Disk files show their pictures and open; files from the drives say their format. MEGA opens in a picker of its own: sign in there (a two-factor code too), look through your folders with previews and pick several files; the account is kept like the others, and a public link can still be pasted.
- An array's hatching no longer makes a hole of negative height for an entry just under it.

## 0.30.4 — "One at a time" (2026-12-01)

- While one thing is picked or being written, every other entry's and connector's menus, grips and points stay away under the pointer.
- A switch can be resized by its corners again; picked, it glows as every other entry does, with no frame.
- An array's hatching and frame stand closer to the entries in it.
- A link has no corner grips.
- An entry with ports of its own lights only its ports under a connector's end. An end carried to another of its ports takes it, and where an end is there already, the two change places; every other end stays where it was. Which port an end is at is kept with the connector. The head at such a port sits square on it.
- The caret in an empty comment stands straight.
- Deleting a template or a figure of your own asks first. The maker of custom entries offers your own figures beside the program's.
- Node style is gone from an entry's editor: a kind is chosen when the entry is made.
- The toolbar is larger on a computer.
- Media can be searched, and every search field says Search….
- A fold pressed again while it is still closing opens again rather than glitching. Every file in My files says its format.
- A tag is dropped onto the entry under the pointer: that entry alone, or the whole selection when the entry is in it.
- The heads of the figure menu fold. Templates is My shapes, its upload is a + in its head, and your shapes are in My files as SVG.
- The buttons of the cloud drives are back in My files.
- The eyedropper takes a pixel from anywhere on the screen where the browser allows it, copies its colour, and the pencil writes in it until the button beside it gives the pencil its own ink back.
- The menu of kinds is the Node manager: every kind in it can be taken out of the + menu, the program's own as well, and the + menu stays open behind it.
- A scenario's condition can be joined by AND and OR to others, and each turned round by NOT; AND binds first. Its entries are shown as they are drawn, with their id; a press flies to the entry, a double press empties the place.
- The GitHub sign-in button stands where the avatar will, a rounded square.
- Two ports facing each other across a gap too narrow for a step that leaves the arrowhead its whole stretch go round instead, as they do when there is no gap at all.
- The media menu of a note's insert has no delete, and Media has its own icon.

## 0.30.3 — "Shown, not named" (2026-12-01)

- A picked lever is framed as a caption being written is: a thin grey dashed line. Its menu has a range, from the first value to the last, and a step: the positions stand for the values from the first by the step, at most eight of them, so how many there are and where it starts are no longer asked, and the block shows the value. A chart's levers keep counting from one by one until they are given others.
- A number or a sum is never smaller than the chart's cell, the size of a small a in Arial at 11.5.
- A sum's connectors offer no Unmerge, in or out. Its operator is picked from a list of the six it knows, not written, and it stands on the joint of the two lines, where the point was.
- A note or a callout on a merge's line wears the line's gradient, its border and its words alike, not the first colour alone.
- In the maker of custom entries the figures are pictures to press, the outline and the corners are the style bar's own menus with no words, and the size is no longer asked: it is set on the chart, as any entry's is.
- The colours inside an entry are called Fill in every menu that sets them.

## 0.30.2 — "Made by hand" (2026-11-30)

- The background's colour is set as an entry's colours are: a square for each, pressed to change it and emptied to take it out, and a dashed square after them that adds one. One colour is the field's; a second makes the field a gradient, and each after that joins it. There is no Solid or Gradient to choose.
- Every dot grows and shrinks back over the same moment: a callout's dot now shrinks as smoothly as it grows, a split's dot grows under the pointer, and the dots of a connector's bends grow as they are pointed at.
- The icon in the browser's tab is round.
- In a kind's preset the face and the size are the text toolbar's own controls, and the way back beside the size gives back the size only; there is no way back for all of it. A sum's operator stands over the joint of its two lines, beside the arrow.
- Giving words another face, or another size, leaves them picked, so the next format goes on the same words. While an entry's words are being written, nothing else on the chart puts up its bar, its grips or its card.
- Picking an entry joined to an array lights the array and every entry in it, not the frame alone.
- An entry's box closes on small capitals as they are drawn, so words in them no longer run past the border.
- The few pixels between a bar and what it stands on belong to the bar, so the pointer crossing them no longer loses it.
- Custom... is always among the special entries and opens a maker: the entry as it will be drawn on top, and under it its name, figure, border and fill, outline, corners, size and ports. Saved, it is among the special entries and in the + menu, and its button shows it drawn as the chart draws it; the ✎ on it opens it in the maker again. Ports are set there, and in an entry's menu only on an entry made with them.

## 0.30.1 — "As it was drawn" (2026-11-30)

- A lever is drawn as the owner's sketch has it: a block with the position it stands at written in it, counted from one, and a stick with a ball and a collar under the ball, upright at the first position and leaning to the right at the others. There is no box round it; picked, it shows a dashed frame where its box is. Its menu counts the positions from one too.
- A number and a sum are the size of what they hold, as an entry left to size itself is, and like a link they open no drawer of settings or notes. A sum counts as a number is typed, digit by digit. Between two numbers there is one operator, on the second one's connector; the first is taken as it is. A sum left with fewer than two numbers, by a connector or a number taken away, goes with it, in the same step of undo.
- Two numbers joined put their sum over the middle of the two, the bar between them; where that is taken, under the bar between the two, then under them, then above a bar laid under them. Two numbers one over the other have the same four turned a quarter, starting on their right.
- Small capitals are measured as small capitals, so the words after them keep their gaps.
- A scenario can begin when a lever is switched to a position, or when a number or a sum comes to hold a number, each with its value in the studio. The two triggers of a pill switch say on and off.
- The special entries and the templates open in a window of their own over the chart, as About does, and Escape or a press beside it shuts it.
- What the selection frame holds stays drawn as it is when the chart is seen from far away; everything else is gathered into its patches as before.
- A kind's preset is the border's colours and the ground as the drawer's squares, each with its way back, and under them one bar: the border, the corners and the words' side as the style bar shows them, the face and the size.

## 0.30.0 — "Kinds of their own" (2026-11-29)

- In the scenario studio each scenario has a name, «Scenario» and its number until it is given one, and folds to its top line with the ▸ beside it. On a phone the studio is a little smaller and stands clear of the tabs on the left.
- In My files the mark of Fonts reads «Aa» again, not «AA».
- Small capitals are a format of their own, with a button after strike that shows a large and a small capital.
- At the foot of the + menu a flat «...» opens a card of special entries: Link, Switch and Math, and under Custom the templates saved from entries. Pressing one there puts it in the + menu, or takes it out again; Link is there only once it is picked. A template is called «Custom» and its number until it is renamed with a double press in the card.
- A switch is an object of its own: a box with no words, which connectors can be drawn to and from, and a press moves it on to its next position, round to the first after the last. It looks like a lever on a block, a slider or a dial, has from two to eight positions, and may wear a colour of its own at each; Switch in its menu sets them. A reader moves it with a press; in the editor it takes a double press, as a link does. A pill switch a chart already holds is drawn as before.
- Math (a trial): an entry holds one number and nothing else. Two numbers joined make a result of their own to the right of them, drawn into it as a merge is, with an arrow out to it; a number joined to a result is one more term of it. Each connector says how its number is counted, by an operator and nothing else (+ to start with, or − × ÷ ^ %), and the numbers are counted as a calculator counts them: powers first, then × ÷ %, then + −, each in turn from left to right and then top to bottom. These connectors take no callout and cannot be split, and a result is worked out, not written.
- The history of edits says what a save did and to what: «entry "Optimus" moved», «connector "A → B" changed», and counts instead when a save did more than six things.
- On a phone, two fingers move and zoom the map while the selection area tool is in the hand; the frame a first finger had begun is let go.
- A new entry's id is short, n1, n2 and on, rather than made from the words it was first given. A chart from before has its ids made short as it opens, with everything that names them; the old ids are kept beside them, so a link to an entry made before still finds it.

## 0.29.1 — "One colour where they meet" (2026-11-29)

- Pressing the reading button makes the entry taller at once, to make room for the reading, and the reading waiting to be typed has no dashed box round it.
- A colour that is partly see-through is laid down solid on an entry's border and on a connector, as it already was on an arrowhead: where a head, a line and a border overlap they are one colour, not darker where they cross. An array's frame stays see-through.
- A picked connector's end grip is drawn in the shape of its end, a head, a T or an open head, or a dashed head where there is none, and is taken hold of by the same round under each. No corner's mark is drawn over an end grip.
- A merge's arrow leaves the bar by a short stretch of the same length wherever its entry stands, so the first stretch no longer slides sideways as the entry is carried.
- Opening or folding a kind in My files no longer makes the headings below it jump, and on a phone the wordmark and the search no longer slide while the keys are put away or brought back.
- To whoever can edit, a caption's edge is shown as a dashed line. Readers and pictures of the chart do not show it.
- In the text toolbar, the underline, reading, sticker and reference buttons are square, like B, I and strike.
- On a phone, signed in, the account's picture is at the right of the bar, Save is on its left, and how the chart stands is under them.
- The eyedropper is drawn as a dropper, with a bulb and a drop, and no longer looks like the pencil.

## 0.29.0 — "Room for the head" (2026-11-28)

- Wherever a connector turns before the entry it goes into, the stretch it comes in on holds its arrowhead, the corner behind it and a little line between, in every arrangement: the head no longer covers the whole of a short last stretch. Two entries out of line with too shallow a gap for that are joined by an L instead.
- Between two entries facing each other out of line, the step turns a stub's length out of the first entry and stays there: carrying the other entry away, nearer or sideways changes only the stretch into it. With corners set by hand, the stretch that grows is the longest one running the way of the carry, so the short stub at either entry keeps its length.
- Signed in, the way out is a small square over the lower right corner of the account's picture. Save is square.
- The reading button shows «ruby» over «abcd». The sticker button is a plain smiling face, and in My files each kind has its mark before its name: the face for Stickers, an empty picture for Images, the same with a play mark for Video, and «Aa» for Fonts. The hops button shows a line arching over an arrow.
- Typing a colour into the background's code box no longer closes it after the first character that makes a colour.
- The history of edits lists only the chart's own saves, one line each as a wiki's recent changes are: under the day, the version, the time, how much was added or taken away, who, the change and what has come since, and what the save did.
- On a phone and any other screen with no pointer, nothing on the page is styled for a pointer resting on it, so a key or a row no longer stays lit after it is tapped.
- A picked connector's end is its own grip: its arrowhead, or a dashed one where it has none, grown under the pointer, rather than a square beside it. While it is carried over its entry, the connector is drawn where it would go on the port under the pointer.
- An array's hatching keeps clear of the gap between a member and the frame, and of a member's corners, where it used to run on in slivers that made the member's border, and the connectors beside it, look see-through. An entry carried over a hatched array clears the hatching under it as it goes.

## 0.28.1 — "The last stretch" (2026-11-26)

- When an entry with corners set by hand is carried, the stretch that grows or shrinks is the last one running the way it is carried, the one nearest the other entry; the corners before it go along. The short stretch out of the carried entry keeps its length, where in 0.28.0 it was the one that grew.
- The selection frame's sides and corners are taken by a finger as well as by the pointer, anywhere along a side and over an entry too; a phone's press used to carry the whole frame instead. While the frame is in the hand, Pick, Add and Take away say what the next frame does, for a screen with no Shift or Alt.
- A reading put on with nothing selected goes over the word the caret is in, and pressed again in or just after a reading it puts the caret in that reading: it no longer adds «word». A new reading is shown as a dashed box to type into, and the caret goes there; where a browser will not keep a caret in a reading, a small box over the word takes the reading instead.
- A card cut to its picture is met on its left and right sides at its body, spread over the words, and its tabs stand on the body rather than over the picture.
- Taking the picture off a card leaves the card's body: a height set by hand loses the picture's band instead of keeping it as empty paper over the words.
- On a phone a drawer is as wide as on a wide screen, no longer the whole width of the phone, and as tall as before 0.28.0.
- The Switch and templates of one's own are set aside for now: + and the menu of an entry no longer offer them. A switch or a template a chart already holds is still drawn and still works.

## 0.28.0 — "Each side its own" (2026-11-25)

- A picked entry with language tabs or a link tab glows as one shape: the glow goes round the outline and its tabs together, without a seam of light where a tab meets the border.
- The lists of rule kinds for underline and strike show only the line, and the button itself shows the kind it will draw. Choosing a kind for the underline no longer changes the strike's, and a word both underlined and struck in two kinds is drawn in both.
- A reading over a word takes only the word's size: not its bold, italic, colour or rules. A new reading is empty instead of saying «reading», and goes away when it is left empty.
- In card layout with «Cut the frame to the picture», connectors meet the card's body, under the picture.
- On a phone a drawer opened from its tab takes the whole height of the screen. On every screen the line of a tab no longer shows inside the drawer it opens.
- The field's ground can be a gradient: Gradient beside the colour brings a second square, and + adds more colours, up to eight.
- A dashed, dotted or dash-dotted border is dashed side by side, and a connector leg by leg: each side and each leg starts and ends on a whole dash, so every corner is one dash turning it.
- When an entry with corners set by hand is carried, the corners between it and the first stretch running the way it is carried go along with it, and that stretch grows or shrinks; before, they stayed where they were and the line stepped sideways beside the entry.
- A selection frame in the bar under the top bar: drawn round what to pick, it stays, its sides and corners make it larger or smaller, a press inside carries the frame, and what it touches is picked as it goes. With Shift a new frame adds to what is picked, with Alt it takes away.
- A Switch in the + menu, and Switch in the menu of any entry: an entry that is 0 or 1, with a pill beside it that a press flips, for a reader too. Each state has its own words on the pill, 1 may have a colour of its own, and scenarios can start when a switch is switched to 1 or to 0.
- Ports, in the menu of an entry, fixes how many ports each side has, evenly spaced, and connectors meet the entry only there; a side with none gives way to one that has some. Save as template keeps an entry's look, size and ports, and the + menu offers it after the kinds, with a × to forget it.
- The editor's background menu and the new tools come with the editor's file, so what a reader downloads stays under its ceiling.

## 0.27.3 — "Where the pointer is" (2026-11-24)

- The text bar of an entry and of a note is drawn as a word processor's: B in bold, I in italic, the strike as a struck «ab», a reading as a small «ruby» with its reading over it. Underline and strike are split buttons, the rule's kind picked from the arrow on their right and shown on the button itself.
- The size is a short field of numbers with a reset beside it: a click opens the sizes, a double click (a tap on a phone) lets a size of one's own be typed. The face is a list of names, each written in its own face, without «Face…», «clear» or a kind in brackets.
- In References the bold and italic keys and the style list are the size of the rest of the bar, and light up under the pointer.
- An entry's words are typed over the entry's own drawing: what the field shows is the drawing itself, with only the caret and the selection over it, so underlines, stickers and readings no longer jump when the field opens or closes.
- Categories of tags, kinds of media and the sections of My files fold and unfold smoothly, and the text in the drawers no longer twitches upward when they open.
- The wheel over the overview in the corner brings it closer or further, without moving the chart.
- On a computer, a click on + keeps its menu open, lit, until the next click, and so do more shapes and presets. An entry picked from it rides under the pointer and is put down where it is pressed; a paste goes under the pointer too. More shapes are larger, in pages turned by a swipe or the wheel.
- A scenario that starts when an entry comes into view no longer starts when a menu was over the entry and goes away. Picking an entry for a scenario no longer opens its text.
- A moving picture an entry wears is set moving, still or moving on hover from its tile in My files, as stickers are.
- A connector with no arrowhead meets a see-through border in its middle, instead of running under it and darkening it. A connector of an amalgam drawn in a gradient lights up like any other.
- On a phone the bar at the foot no longer slides sideways as the top bar folds away; on a computer the top bar keeps its spacing in the reader's view. The search reads «Search…», the uncategorised tags light up within their own field, and «Written as» in Media is one line high.

## 0.27.2 — "Behind the door" (2026-11-23)

- An editor's Save can be committed by the site's GitHub App itself, once the app's own key is among the service's secrets (GITHUB_APP_ID, GITHUB_APP_PRIVATE_KEY): an editor then needs no access to the repository at all, and the service is the only way their edits reach it. Until now an editor had to be able to push, which let them change the code and the settings past everything the service holds back.
- The notes in the margin are put together stroke by stroke when two saves meet, so strokes drawn on two devices no longer collide, and an editor's strokes are saved with the rest of their edit instead of being left out with the settings.
- A picture or clip from a drive keeps working after the service's session secret is changed, once FILE_MARK_SECRET is set to the secret's old value first.
- Each Save from the site is named in the history by what it changed — "Chart: 2 entries added, 1 entry changed" — instead of the same line every time.
- The language button appears once a language other than English is mostly translated. Russian was offered with nothing translated yet, and choosing it changed nothing.
- Six pictures the chart no longer shows (851 KB, among them the two GIFs replaced by WebP) are no longer published with the site, and the chart check names any such file from now on.
- The checks hold what a reader downloads to a ceiling, and refuse any constant of the editing parts read by the rest of the program, which on the site would have thrown on a reader's screen; five such constants were moved to where every page has them.
- Google Drive can be picked from in Google's own window, once the service has the Picker's key and the project's number (GOOGLE_PICKER_KEY, GOOGLE_APP_ID): the service is then given only the files the owner picks, not the whole drive. A drive connected before asks once to be connected again.
- A reader downloads a twentieth less of the program: what of five parts a reader never runs — carrying an entry and its grips, writing in a text, the add menus, the style bar — now comes with the editor, only to the owner and editors.

## 0.27.1 — "One after another" (2026-11-23)

- A scenario set off by an entry coming into view plays every time the entry comes into view again, not only the first time, unless it is told to play once. An entry counts as in view only when the reader can actually see it: at least half of it on the screen and not under the top bar, a drawer, the entry sheet or another entry.
- Scenarios set each other off: one can start when an entry finishes an animation, when an entry appears or disappears, or when the chart opens, so one entry coming into view can make a second animate and a third disappear after it.
- Each step of a scenario can wait so many seconds after the step above it, or after what set it off.
- On a phone the status of the chart (unsaved, saving, saved) stands to the right of Save.
- Citations can be set in bold, in italic or both, with two keys beside their colour and brackets in References.
- The field on an entry follows the drawing's letters along the whole line: where a browser spaces the letters a little differently from the widths the drawing measured, as a phone's can, each line of the field is spaced to lie on the drawing's letters.
- On a phone the toolbar no longer turns white while the bar above it folds away or comes back.
- The reader's view is an open book with an eye over it, and the patches from far away are a stack of layers.
- A connector drawn as it was keeps its drawing after an edit, as an entry already did: the browser lays out only the lines the edit changed, which on a chart of six hundred entries is a few milliseconds off an edit.

## 0.27.0 — "Anyone's own" (2026-11-22)

- What the chart is called, the sentence a link to it shows and the text at the top of About are the chart's own now, not the platform's: the owner writes them in About, under «The chart's name and description», and they are saved, imported and exported with the chart. The name is the tab's title, the name a pasted link shows and the name of the app a phone keeps.
- A copy of the platform may live under a path, https://<login>.github.io/<repo>, as well as at the root of an account: the page is the site at the address the config names or below it. One account can publish as many charts as it has repositories.
- A copy may have no write service at all: with no service in the config the site is read-only for everybody and CI deploys nothing, and the chart changes by a commit of src/chart.json. DISTRIBUTING.md says how, in about ten minutes.
- The site publishes its chart as data beside the page, at chart.json, named against the schema published with it, so another page or a script can read it.

## 0.26.5 — "Over and under" (2026-11-22)

- A note on a curved connector stays where it was put along the curve when an end of it moves, instead of flying off far from the line.
- Where two connectors cross, the hop is part of the line itself, so the line runs into it and out of it without a gap or a notch, a double line hops with both its rails, and dashes run on over it. A wavy line hops too, laid flat for half a wave either side.
- A button beside the guides turns the hops off and on for the chart; it is kept with the chart and undone as an edit.
- The blur under an entry marked 18+ stays on while a finger moves the chart.
- The list of how citations are written is only as wide as its widest choice; the footnote is written ¹.
- The language is chosen from a menu: each language by its flag and its own name, the one spoken ticked.
- A kind's preset card opens level with the button whose gear opened it, rather than at the foot of the column.
- About has the history of the chart's edits, as a wiki page has: each edit by when, by whom and what it was called, with what it changed, everything since, and the chart as it stood, on GitHub.
- The field can have a colour of its own, or a picture laid on it to fill it or repeated: Background, in the menu over open paper.

## 0.26.4 — "Picked by the area" (2026-11-22)

- The language buttons wear the same flag emoji as an entry's language tabs.
- On a phone the top bar is laid out as on a computer: the working keys on the left, in two rows, and the account, Save and the language on the right. The toolbar under it is a row of its own across the screen.
- The drawers on the left each take a fifth of the edge again, though there are four of them now.
- On a phone the top bar goes in two steps as the chart is carried up: its upper keys first, and the toolbar under them once the chart is carried on further. Carried down, both come back. The wordmark and the search stay.
- The card of figures beside Default is smaller, and the author's own templates are in pages of eight, turned by arrows over them; the page slides across. The triangle that opens the card turns towards it as it rises into place, and a kind's preset card rises the same way.
- With the pencil or the eraser in hand, a second finger on the chart puts away the line being drawn and moves the chart instead.
- The style brush is put down after one press. Pressed beside the entries rather than on one, it draws an area, and gives the look to every entry wholly inside it, or every connector with both ends inside it, in one step of undo.
- A tag carried out of the Tags drawer onto the chart while entries are picked goes on every one of them, in one step of undo; the tag under the pointer says how many.
- The words in the field over an entry are painted on the same pixels as the entry's own, line by line, at a screen density of one and of two; at other densities they are at most one device pixel apart.

## 0.26.3 — "As it is drawn" (2026-11-21)

- An entry's words look the same while they are being written as when they are drawn, letter for letter: the readings over words, underlines and strikes, a larger word in a line, several lines, lists and dividers all stand where the drawing puts them, and the field is laid on the drawing by its first letter.
- The languages are picked by their flags on the top bar: the American one for English, the Russian one for Russian.
- A kind of media shows its line as it will be written, under its fields. The words between the facts are written in place in that line, and a field is carried by its grip, in the list or in the line, to stand elsewhere; the line follows.
- Every + that adds something is the same drawn plus, centred in its square, rather than a typed character.
- The browser suite draws a chart of its own, tests/fixtures/chart.json, in place of the owner's, so a chart changed by Save, or a copy with a chart of its own, never turns a check red.
- The code of the page is under the MIT licence (LICENSE), and NOTICE says what it does not cover: the chart's own content, its franchises and brands, pictures, video and fonts, which belong to their owners. About says the same in a paragraph of its own.
- A special tag, NSFW, for an entry whose media are not for minors. A reader sees such an entry, its scenery and its ground lightly blurred under a round 18+ badge as tall as the entry; one press lifts the veil, and the entry can then be picked as any other. Once it is out of sight it is veiled again. To the author the badge is only as faint as a hidden entry.
- The top bar is two rows. The first holds the theme, the grid, the patches, the overview, reader mode, the scenarios studio, My files, Export, About, the search, the counts, Save, and the language over the way in or out. The second, a thin row under it, holds undo, redo and the guides, then the pencil, the eraser, the eyedropper and the style brush.
- The eyedropper copies the colour of whatever it presses: the fill where there is one, the line where there is not. The code goes to the clipboard, and the button keeps a square of it in its corner.
- The style brush takes the look of the picked entry or connector, and gives it to every entry or connector pressed after it: borders, ground, corners, face, size and alignment for an entry, and line, ends, path and colour for a connector. Each press is one step of undo. Escape or its button puts it down.
- The overview is a button on the top bar instead of the fifth drawer on the left. Shown, it stands at the bottom left over the coordinates and can be carried by its dots; it goes back to its corner each time it is shown again.
- The counts on the top bar leave out captions, links and pictures, and the links between them.
- In the + menu, Default, Character and Link each have a gear that says what a new entry of that kind starts as: the border colour, the ground, the kind of border, the corners, the face, the size and the alignment, each with a way back to the page's default. Default's preset is what its figures and templates start as too. The figures open from a triangle where the gear was.
- References can be written [1], (1) or as a bare 1, picked in the References drawer beside their colour.
- NSFW stands in the Special category of the Tags drawer even before any entry wears it, and every tag that can be carried has the six dots that media fields have.
- The scenarios studio, its first step. A scenario is an entry pressed, or an entry coming into view, and what follows: show an entry, hide one, fly the view to one, or make one pulse, glow or shake. An entry a scenario shows is held back from a reader until then: not on the chart, not in the search and not in the text version. The author always sees every entry. Play in the studio shows the chart as a reader reads it, from the beginning, and Reset starts it over. Scenarios are saved with the chart.

## 0.26.2 — "From the drives" (2026-11-20)

The owner's word of 20.11, afternoon.

- An entry's words are written the way a note's are: Enter starts a new line, and the field is let go of with a click anywhere else, with Escape, with Ctrl+Enter or with the ✓ on its toolbar, which a desk now has too. The field has no frame and no ground of its own: the words are typed straight onto the entry, its card, its figure or the note's plate, and the words drawn there step aside while they are being written.
- A chart can bring its own fonts. The + in My files takes a .ttf, .otf, .woff or .woff2 file beside pictures. Each font is listed under a Fonts heading, set in itself, and offered wherever a face is chosen. It is saved with the chart, as a file in media/ on the site, and carried into a picture of the chart. A font stays while anything is set in it. It is renamed with a double click on its name. Autobot Characters is now the owner's chart's first own font, no longer part of the page's stylesheet.
- The owner's Google Drive and Yandex Disk, on the site. In My files the owner connects a drive once, through the drive's own sign-in, and then looks through its folders in a window of their own. A picture or a clip picked there is shared by link, so readers can see it, and kept in My files with the drive's mark. It is shown from the drive through the write service, and never copied into the repository. A drive is offered once its app's keys are set on the write service. Letting a drive go leaves what came from it on the chart.

## 0.26.1 — "Notes in the margin" (2026-11-20)

The owner's list of 20.11.

- Notes in the margin: a pencil and an eraser on the top bar. The pencil writes by hand over everything on the field, and the entry under it is left alone. The eraser takes away whole strokes as it passes over them. Each stroke, and each run of the eraser, is one edit that can be undone. Escape or the tool's button puts the tool down. The strokes are saved with the chart and every reader sees them; only the author holds the tools.
- Tags are drawn with a ring where the eyelet was. A tag that does something hangs by a hollow five-pointed star instead, in the same ink as the ring, and the blue asterisk after its name is gone. The star before Special is blue, as tall as the capitals of its name and level with them.
- The × on a template that an entry is drawn with can be pressed again. It says why the template stays, takes the view to the nearest entry drawn with it, and lights that entry for a moment.
- Three dashes and Enter make a divider on the first line of a note too, including a note that was emptied by hand.
- The field is laid in pages of 2000 by 2000.
- Readers have the Legend drawer too. They can read it, but there is nothing in it for them to edit.
- When a parent is carried, the bead where its line meets a merge's bar swells, as the junction does when the merge is carried by it.
- In My files, the + sits beside the window's ✕ rather than on the Stickers heading.

## 0.26.0 — "Written as it is read" (2026-11-19)

The owner's list of 19.11.

- The tab's icon and the home-screen icons are drawn from an SVG of the R·P mark, so they are sharp at any size.
- An entry's note is written the way it is read: the pencil opens it where it stands, with its formatting buttons under Note, and every change is kept as it is made, with no Apply or Cancel. Enter starts a new line. The dashed line under the note is gone.
- A note can hold bulleted and numbered lists, from two buttons on its bar. Three dashes alone on a line, then Enter, make a divider that starts with the words and runs almost to the right edge of the window. Pressed, a divider takes a kind of line. Pressed twice, it takes a title, written over the line at the left, as section headings are on a wiki. Pressed and then Delete, it is gone. Backspace at the start of the line after it turns it back into three dashes. On the chart and in the text version, lists read as bullets and numbers, and a divider as a line of dashes.
- A reader is not shown tags that are not in a category: not in the Tags tab, not on an entry, not in search results and not in the text version. A reader does see a tag's colour square, but cannot press it.
- Every template an entry is drawn with is offered in the add menu, even one the chart did not keep. A template cannot be removed while any entry is still drawn with it. A long name is cut short with an ellipsis.
- My files replaces the Stickers button. It holds the stickers, the images and the video in the chart, each kind under a heading that folds it away, and each file shown once. Pressing one takes you to the entry it is on.
- A legend row's mark can be a picture of your own, uploaded or chosen from the stickers. Every mark now sits level with the middle of its words.
- The page can speak another language: a globe on the top bar picks English or Russian. Every text the page says is in src/i18n/ru.json with an empty place for its translation, written by hand; a text not yet translated stays in English, and what a person wrote is never translated.
- A split is taken hold of by its dot and nothing else, and goes back along its line as well as forward, under a two-headed arrow of its line's way; it has no corners or connector strips any more. A merge's junction swells while it is carried, not when its arrow is picked.
- An array's hatching no longer shows through the border or the tabs of an entry in it, whatever the border's colour or dashes.
- The chart lies on a field of pages, as a drawing in Visio does: as many whole pages as its entries need, the grid ruled on them alone. Carry an entry up to an edge and a page more is laid on that side; a pan or a zoom keeps the middle of the view on the field, so the chart cannot be lost in the empty space round it.
- Code 1: a menu moved by hand can no longer be left beyond the edge of the window.

- **Icons.** `src/favicon.svg` is the mark. `tools/icons.js` draws
  `src/favicon.png` and the three home-screen PNGs from it. `favicon_link`
  (`build.py`) inlines the SVG with the PNG as `alternate icon`, because an
  SVG is never a file on the site.
- **Notes as documents.** A line of markup may start with `{{ul}}` or
  `{{ol}}`, or be `{{hr:style|title}}` (a title is escaped).
  - `parseMarkupInto` makes `li` and `rule` tokens. `tokenizeLabel` turns
    them into words (`flattenNoteBlocks`), except for `opts.blocks`.
  - `markupToRichHtml` puts runs of items into `<ul>`/`<ol>`, and a divider
    becomes `noteRuleHtml`. `richHtmlToMarkup` reads `LI` and `.note-rule`
    back.
  - `makeRichDocument` (`24-rich-fields.js`) handles Enter, `---`, the
    divider panel and Backspace or Delete. `tidyNoteLists` lifts a list
    out of its line.
  - The detail note loses Apply and Cancel, and gains `doc-open`. The
    `ul`/`ol` commands are in `applyRichCommand`.
- **Readers' tags.** `tagForReader` and `readerTags` (`16-tags.js`) are
  used by the Tags tab, the drawer's chips, search results and
  `spokenNameOf`/the text view. A reader's squares are plain `.swatch`
  elements, ground squares included.
- **Templates.** `figureTemplatesOffered` (`34-add-node.js`) is
  `SETTINGS.figures` plus every template an entry wears, matched by
  outline. `worn` counts the entries, and makes the × inert.
- **My files.** `#filesToggle` replaces `#stickersToggle`. `chartFiles`
  and `renderChartFiles` (`27-sticker-ui.js`) list entry pictures, `MEDIA`
  figures and legend icons. The sticker face is now inline in
  `addStickerButton`.
- **Legend icons.** `SETTINGS.legendIcons` maps a mark key or own-row id
  to a picture (`keyIconOf`, `setKeyIcon`, `openKeyIconMenu`). It is
  cleaned in `cleanLegendRows`, read at import, and added to the schema.
  `.key-item` is `align-items:center`.
- **Moved menus** are clamped to the window (`makeMovable`).

## 0.25.8 — "Clear of the capitals" (2026-11-15)

The owner's list of 15.11.

- A reading stands clear of the tallest letter of the word it reads, measured, so it no longer sits on a capital; two readings on one line stand at one height over the same letters. A reading whose text is all erased goes, slot and all, and is written again with its button.
- In the in-entry editor, underline and strike-through across several lines no longer spread the lines apart, and taken off they come back together.
- A reader has the Media tab: the kinds, their counts and their eyes, with nothing to add, unfold or take out. The author adds a kind with the tab's own frame and a plus, as tags and references do.
- A picked merge is lit only as far as each line goes, so a lineage ending in a T at the bar leaves no white notch in the glow, and the T is lit with it.
- A card's picture no longer has corners of its own on a double click; a card is sized by its own corners.
- A split swells while it is carried, as a callout's point does, and the dot a picked lineage of a merge joins at swells with it.
- A split carried along a line that turns goes round the corner after the hand; it used to jump from one leg to the other and skip the corner.

- **Ruby.** `rubyRise` (`05-render-text.js`) is the base's measured ink
  top (`inkReach`, cached, cleared in `fontsLanded`) plus `RUBY_PAD` plus
  the reading's size's descent; `RUBY_GAP`/`RUBY_RISE` are gone and
  `RUBY_EXTRA` keeps room for the tallest letter. `dropEmptyReadings`
  (`24-rich-fields.js`) unwraps a `ruby` whose `rt` is empty on input.
- **Under/strike in the editor.** `applyRichCommand` (`25-figures.js`)
  works line by line (`linePartsOf`), wraps inside each block
  (`wrapInlineRuns`) rather than round the blocks, and strips a leftover
  `text-decoration-style`.
- **Media for readers.** `#mediaPanel` is no longer hidden in read-only;
  the reader's four tabs share the edge. `MEDIA_ADD_SVG` (`16-tags.js`).
- **Merge glow.** A lineage's `barPieces` stop at its end's line point;
  its bar-end head carries `.bar-end` and is lit `.bar-picked` with the
  bar (`paintBarFocus`).
- **Card picture corners removed**: `cardImgEditId`, `openCardImageEdit`,
  `overCardPicture`, `beginCardImageResize` and their CSS. Stored
  `cardImgW/H` are still drawn and still written by a card resize.
- **Swelling dots.** `.node-split.dragging` and `.amalgam-bead.bead-picked`
  (`pickMergeBeads`, `32-guides-bends.js`) scale 1.6 about their middle.
- **Split carry.** `carrySplitAlong` (`18-canvas-gestures.js`) moves the
  dot to the nearest point of its track but no further along it than the
  hand moved.

## 0.25.7 — "Out of the way" (2026-11-11)

The owner's second list of 11.11.

- **Menus moved by hand.** `makeMovable` (`37-style-bar.js`) gives the
  style bar, the in-entry editor's bar, the entry/connector panel and the
  free menu a grip; the hand's shift is the element's `translate`, apart
  from the left/top their placing writes, and goes when the menu closes or
  its key (what it stands for) changes.
- **The picture's player.** A touch `pointerleave` no longer shuts it, a
  tap opens it (`pointerup` where the press began), a press on its own
  picture leaves it, it closes at once under `chartUnderHand`, and
  `dropOrphanFloaters` re-places it after every redraw. Hover playback
  counts the player as its picture's host; z-index over the menus; the
  wheel over it zooms (`WHEEL_OVER_MENUS`).
- **Card rules** take the border's width and dash (`CARD_RULE_W` is
  gone); a double border draws two.
- **Ruby.** `wordInReadingOnly` (`24-rich-fields.js`) keeps a double
  click or long press inside an `rt` to the word there; `RUBY_EXTRA` is
  what the reading's type needs over the line's; `scaleFieldSizes`
  (`30-node-editor.js`) draws `data-size` runs at `size × vs`, smaller in
  a reading.
- **The editor's frame**: `--bw`, `--fr` and `--bo` from the drawn box,
  so it covers the border at every zoom.
- **A note's offset** is at least `EDGE_NOTE_CLEAR` plus its reach across
  the line (`11-edge-notes.js`).
- **The cropper** has a free rectangle (`cropFree`, `cropSel.t`) starting
  on the whole picture; ✕/✓ in place of the words; no Whole image.
- Phone top bar order; `+ field` is a plus; align before turn; no turn on
  a link node; "Text".

## 0.25.6 — "Set to one side" (2026-11-11)

The owner's list of 11.11.

- **Words to a side.** `opts.align` (`left`, `right`; absent is centred)
  sets every line of an entry against the room its box leaves (the box
  less `textInsetFor`, a figure's inside by `figureInnerOf`, a card on a
  figure by its frame). `layoutLine` places the line; `measureTextBlock`
  still measures centred, so no box changes size. A card's three bands go
  together. On the style bar as a menu (`textAlignable`), in the in-entry
  field (`nodeEditorAlign`), in the schema; the router ignores it.
- **A tag renamed by its name.** Pressing a tag's words in the panel types
  over them (`renameInPlace`, `16-tags.js`); `renameTag` renames it on the
  entries, in its category and in `tagColors`. Refused for a special tag,
  a reserved name or one taken. A press that ends a drag is the drag's.
- **The media drawer** has no fields: names are text (a kind's in the
  category heading's type, a field's in a tag row's), renamed on a double
  click; the heading folds, ▸ before the count. A kind's own `format` is
  no longer read or kept: `mediaLineFor` writes the facts in field order.

## 0.25.5 — "About this project" (2026-11-09)

The owner's list of 9.11.

- **No hover under a racing pan.** `chartUnderHand` (`18-canvas-gestures.js`)
  is true while a pan or lasso is held and for 180 ms after a pan move or a
  wheel; the style bar, a portrait's card and a picture's player do not
  open then. A fast pan is hit-tested a frame ahead of the drawing.
- **Glow outward only.** A card's outline over its bands (`.card-outline`),
  a figure's marks and a link node's arrow carry no selection filter.
- **A figure card's field** wears the band of the figure (`figureFrameUrl`
  with a band, `30-node-editor.js`).
- **A reader**: a click on a link node selects nothing; no loose-tags field
  (one with tags is listed as a plain group); the copy-link button lingers
  450 ms, pressable, after the entry is left.
- **Folds and kinds.** A tag category's fold is the page's rotating ▸. A
  kind of medium has no grey box, an eye (`hiddenMediaKinds`, read by
  `nodeHidden`) and a count of every entry holding the kind.
- **Decline's cross** at 13 px, stroke 2.4.
- **Citations in the in-entry field** are set as `renderNodes` sets them
  (`.node-editor .ref-chip`: 0.56 em, raised, faint, the run's face).
- **A copied entry is a link.** `copySelectedNode` writes `entryLink` to the
  system clipboard and keeps it in the chart's clipboard; a paste with
  nothing in it into `#editLinkInput` or a link node's field uses that.
- **About this project**, with Gmail, X, Discord (copies the name) and
  Boosty marks under the version line (simple-icons paths).

## 0.25.4 — "Each its own size" (2026-11-08)

The owner's list of 8.11.

- **A figure's card is no smaller than the figure.** A card closes on its
  ink, and a bare figure of one's own came out under the figure's least
  size (2×GRID by GRID); `renderNodes` holds a figure card to it unless a
  size was set by hand.
- **Each layout keeps its own size.** `commitNodeEdit` swaps `opts.size`
  with a new `opts.otherSize` when card layout is turned on or off, so the
  size of the layout being left is kept for the next time. A card never
  sized starts at the plain entry's size; a plain entry never sized goes
  back to its own. In the schema too.
- **A callout fades with its line.** `fadedOnChart` (`18-canvas-gestures.js`)
  counts a callout as faded when either end of its leader's connector is.
- **A detour hugs the box it goes round.** The shared run-out of two ports
  facing the same way stops short of a third box in its way
  (`orthPointsAvoiding`, `08-router-astar.js`) where it used to be dropped,
  which sent the line round at the deeper port's level.

## 0.25.3 — "Kept as it was" (2026-11-07)

The owner's list of 7.11.

- **A figure on card layout keeps its figure.** `nodeFigure` answers for a
  card (not one turned a quarter); `renderNodes` lays the bands out as a
  plain card's and then makes the entry the figure that holds them
  (`figureFit`), its bands where the figure centres its words; a size set
  by hand is the outline's, turned back into the bands' box by
  `figureInnerOf`.
- **A card's things outlive card layout off**: its picture, its kind of
  medium and facts stay on an entry that could be a card again
  (`commitNodeEdit`). The size set by hand goes either way across, so the
  box and its connectors follow.
- **A card's middle line is its kind's**: "None" in the list of kinds,
  without "typed by hand", and no typed line under it. An old typed
  line (`medium`) is read, not drawn (`cardMediumOf`), and dropped at
  the card's next edit.
- **A hidden tag fades the line too**: `.edge.struct` set its own opacity
  over `.tag-hidden`'s. A lasso takes faded entries.
- **A ruled space unrules** (`lineStateOf` asks about spaces when the
  selection is only spaces), and a rule on a run around the selection is
  split round it rather than left on.
- **A size set by hand survives writing** (`commitNodeEditorText`): the box
  grows to its words by itself now (`minSize`), which was the reason the
  size was dropped.
- **One tick** for Done on a phone (drawn as a suggestion's, on the
  field's own accent button); **the reader's eye lit** while on
  (`.icon-btn.active`); **a link node darkens** under the pointer.
- **The router** keeps two ports facing the same way at their own depths
  when stretching the shallower one would run it through a third entry
  (`orthPointsAvoiding`): the lattice was started inside that entry, gave
  up, and the crossing shape was drawn.

## 0.25.2 — "Code 1" (2026-11-03)

A review of 0.24–0.25.

- **Facts belong to their kind** in the entry's panel (`editMediaState.byKind`):
  every kind numbers its fields from f1, so switching a card's kind handed
  one kind's facts to the other's fields.
- **A renamed field renames itself in its kind's line.**
- **Brackets in a kind's line** (`unpairedBracketsOut`): an empty fact
  keeps a bracket closing the fact before it or opening the one after,
  and an unpaired one goes.
- **Kept drawings kept**: an underline's key is its text's place in its
  entry, not a page-wide count, and a callout recoloured by its leader
  records the drawing as left (`after`, `calloutInk`), so neither is
  drawn afresh on every edit.
- Two dead stylesheet rules out (`.editor-pair-help`, `.comment-note`).

## 0.25.1 — "Room to read" (2026-11-03)

The owner's list of 2.11, evening, on 0.25.0.

- **The gear's figures within reach**: `.add-fab-figures` stands against
  the column, so the pointer crossing to them does not leave the widget.
- **Folded kinds**: a kind in the Media drawer is one line until its arrow
  opens it (`mediaKindsOpen`); a new one comes open. `CARD_MEDIUM_SCALE`
  is 2/3.
- **The picture player goes** on the pointer leaving the window, the
  window's blur, a press elsewhere and the wheel.
- **A link's preview in the clear** (`linkPreviewSpot`): right, left,
  below or above, by what it covers of other entries and of the screen.
- **A card's bands**: the bands under the heading keep their own depth
  (they were held to 14 px together, which came out of the heading, and
  its words ran across the rules). The cut goes round the
  picture's own box, set on the rule under it; cut and crop exclude each
  other in the form and in the model. Help texts under the picture and
  the colours, and the medium preview, are gone; facts are stepped in.
- **Reader and tags**: a reader's three drawers share the edge; an entry
  hidden by tags, and its lines, are faded and cannot be pressed
  (`fadeForTags`).

## 0.25.0 — "Kinds of things" (2026-11-03)

The owner's list of 2.11, on 0.24.2.

- **Figures in every border**: `figureOutlineD` moves the outline along
  its own normals (`offsetRun`, mitred, bevelled at a cusp), rounds its
  corners (`roundedRunD`, a blunt corner cut at least as far as a right
  angle's) or ripples it outside the outline (`waveRun`, `figureRipple`,
  `isWavyFigure`), so rounded, wavy, double and ringed figures are drawn
  as boxes are. An inward move that crosses itself is untangled
  (`untangleRun`); a subroutine's bars reach a double border's outer
  line; stored data is never rounded. Process left the menu (an entry
  drawn as one still is).
- **The figures open from a gear** on Default's corner (`gearPathD`). A
  template keeps its drawing's proportion as `ar` (`figureAspectOf`),
  and the node editor's field on a figure is framed by its outline
  (`figureFrameUrl`, `.on-figure`).
- **A card's bands are inset from their own edges**: a rule counts as an
  edge (`ruleIns`). `cardCut` cuts the card's frame round a picture
  smaller than its band (`cardCutRun`, read by `borderProfileOf`) instead
  of filling the band with a blurred copy.
- **A note's field on a gradient line** takes the gradient's colour at the
  note (`noteInkOf`).
- **The owner can look as a reader** (`#readerToggle`, `setReaderPreview`):
  `markReadOnly` and back, without signing out or re-reading the chart.
- **Kinds of medium** (`42-media-types.js`): `SETTINGS.mediaTypes`, a
  fifth side drawer to build them, a drop-down in the card's panel, and
  `opts.mediaType`/`opts.mediaData` on a card; `cardMediumOf` writes the
  kind's `format` with the card's facts as the middle band, in italics.
  The drawer is hidden in read-only.

## 0.24.2 — "Shapes of its own" (2026-11-03)

The owner's list of 3.11, on 0.24.1.

- **Flowchart figures**: a button beside Default in the + menu opens
  seventeen of them and the chart's own templates. A figure is the
  entry option `figure` — a name, or `{name, d}` carried by the entry —
  drawn by `figureLayout`, sized round its words by `figureFit`, and met
  by connectors at its outline (`figureProfile`, through
  `borderProfileOf`). Templates come from an SVG file
  (`figureTemplateOfSvg`): rebuilt from geometry alone, measured, and
  kept as points in a hundred-unit square in `SETTINGS.figures`.
- **A merged arrow's face moves only by hand**: a held bar no longer
  flips it when the entry is carried across, and a face whose route
  would pass through the entry is reached without the bends instead of
  falling back to the stem's.
- **Floating bars and menus stand clear of the entry's panel**
  (`keepClearOfEntryPanel`), placed again once the panel has slid in;
  a list in the bar opens upward where it must.
- **A note's frame is one flag**, `noteFrame`, along or level;
  `noteAlongFrame` is still read. The note's field takes its line's ink
  (`noteInkOf`).
- **A card's bands** are measured by their ink and stand `textInsetFor`
  off the border and the rules, the card minimum still the width they
  wrap at; a ripple is no longer taken out of its box as well.

## 0.24.1 — "Second look" (2026-11-02)

The owner's list of 2.11, on 0.24.0.

- **A merged arrow's face is chosen as any connector's** (`autoSides`,
  the bar's foot standing in for the entry it comes from); one set by
  hand is kept. The pin a carry wrote in 0.24.0 is gone.
- **A card's blurred band keeps its blur** while a finger moves the view
  and at night: the blur is a variable the stylesheet composes with.
- **The phone's entry sheet** rests folded, open or shut, so it rises
  without a jump; follows a finger on its heading; and stops under the
  top bar (`--sheet-room`).
- **A link entry**: one press picks it, two follow it.
- **The hub's echo and the local stack, picked**, take each piece's delay
  from its own phase (`applyVisibility`): the page had set them going on
  an older count and turn. The suite now starts them by picking.
- **A note along its line** spans its words' ink and is cut square, or,
  round and straight, is a plate turned to the line.
- **An Enter at the end of a field** grows the entry at once
  (`openLinesAtEnd`).

## 0.24.0 — "As it was asked" (2026-11-01)

The owner's list of seven, from 1.11.

- **A merged arrow keeps its face** when its entry is carried past the bar
  (`pinMergedArrowSides`, `15-amalgam.js`): the side it had is written
  down for the drag, and let go again on a snap back.
- **A copy-link button beside every entry** (`.node-copy-link`), faint
  until the entry is under the pointer, standing clear of the box and its
  right port — so a link entry can be given another link entry's address.
- **A card's picture keeps its size** across a wavy border and a resize
  of the whole entry; a band it does not fill shows a blurred, enlarged
  copy of it behind.
- **On a phone** the picked entry's panel opens folded and is swiped open
  or shut by its header; Enter is a new line, and ✓ (or a tap elsewhere)
  keeps the edit.
- **Curves without a hook** (`curveThrough`, `06-edge-geometry.js`): one
  corner is a fillet, and a longer route's end legs are lengthened before
  the spline is laid through it.
- **A note along its line is framed and grounded** as a level one is:
  its ink centred in the band, the same box for an outline.
- **The hub's echo and the local stack, moving, pass through the still
  picture**: one more ring or sheet while it moves, each at the strength
  and weight of the still one at its place.

## 0.23.2 — "Told, not stuck" (2026-11-01)

After 0.23.1 the owner signed in on the site and nothing happened. The
write service had not been deployed since it was renamed — the repository
has no Cloudflare secrets, and CI's deploy step said so and passed — so the
live one still read `src/data.js`, gone since 0.23.0, and `/me` failed.

- **CI fails the deploy when the secrets are missing** in the repository
  the site names (`SITE_CONFIG.repo`); a fork still passes.
- **The page says why the owner is not an editor.** A failing `/me` and a
  page older than the repository both set a message, but on the save
  state, which a read-only page hides — and both leave the page read-only.
  They are now `siteNotice`, which shows through. The suite checks the
  message is visible, not only written.

## 0.23.1 — "Locked down" (2026-11-01)

The rest of the project review's list.

- **A Content-Security-Policy on the site** (`site_policy`, `build.py`),
  as a `<meta>` since Pages sends no headers. Scripts only from the site
  itself (and Cloudflare's counter when there is one), inline only by hash
  — the fonts' `onload`, found in the page, and the prerendered drawing's
  placement, which `tools/prerender.js` adds beside it — and nothing from a
  string, nothing embedded, no `<base>`, no form. The owner's session sits
  in `localStorage` and opens a token that can write to the repository;
  this is what keeps a script nobody wrote from reading it. Outside the
  page's markers, so an export, which runs its program inline, carries
  none.
- **The version log on the site is JSON** (`js_literal_json`, `build.py`)
  and read with `JSON.parse`. It was run with `Function()`, which the
  policy forbids. An export puts it back as before; JSON is an expression.
- **SVG is not lifted out as a file.** Opened at its own address an SVG is
  a document whose scripts run as the site. The page keeps one embedded as
  a `data:` URI, which is only ever drawn, and the write service refuses
  `media/*.svg`.
- **The service worker answers a Range from a kept file with a 206** cut
  from it, and fetches the whole file beside a piece the network served,
  so a clip kept for no signal plays in Safari, which will not take a 200.
- **It lets go of pictures** that neither the newest page nor the one
  before it names, as it already did for the program.
- **`/suggest` is limited**: ten suggestions waiting and five an hour per
  account, counted from the account's own issues, the owner exempt.
- **The chart's two GIFs are animated WebP** (ffmpeg, quality 80): 383 KB
  and 304 KB became 69 KB and 56 KB, and what a first visit downloads in
  pictures went from 994 KB to 433 KB. They still stand still until
  hovered. The GIF files stay in `src/media/`, since a page or an outbox
  from before may still name them.

## 0.23.0 — "The chart as data" (2026-11-01)

The next step of the plan agreed after the project review: with the
claude.ai copy gone, nothing needed the chart to be a script any more.

- **`src/chart.json` replaces `src/data.js`.** The chart is JSON, one item
  to a line, in the form "Export the contents" already wrote and
  `chart.schema.json` already described. The build checks that it parses
  and puts it into the page as a `<script type="application/json"
  id="chart-data">`, every `<` written `\u003c`; `CHART_IN`
  (`01-store.js`) reads it with `JSON.parse` into the names every part
  already used. `src/index.html` fetches the file and puts it in the same
  element. Before, the chart was eight `const` statements in the program's
  own script: code on every reader's screen.
- **The write service reads JSON.** A save is `{base, chart}`, read with
  `JSON.parse` and checked for its shape (`readChart`), and the service
  writes what it commits itself (`chartText`), the same bytes the page
  writes. `parseRegion`, the parser that made sure a region could not run,
  is gone with the regions. A page from before this that sends regions is
  told to reload.
- **A merge reads values, not lines** (`mergeCharts`): a list record by
  record, named by id or by a connector's two ends, and the settings
  field by field, so two devices changing two different settings no
  longer collide. A conflict names its part as the file does (`nodes`,
  `refs`, `settings`, …).
- **Export the contents writes the JSON**, the same file as
  `src/chart.json` with its pictures inside; the data.js tile is gone from
  the menu, which is four tiles across the same width. Import still reads
  every older form — a page, a contents file of regions, a list-form chart
  — and a page's JSON element. A Save kept offline by a 0.22 page is sent
  as the chart it is.
- CI's data-only path is `src/chart.json` and `src/media/`;
  `tools/chart_check.js` reads the file with the service's reader and holds
  it to the schema.

## 0.22.0 — "One home" (2026-11-01)

The owner's decision of 31.10, after the project review: the copy on
claude.ai goes, entirely.

- **The page asks no artifact host anything.** `HOSTED`, the `artifact`
  and `downloads` capabilities, `publishOwnPage`/`saveToArtifact` and the
  fragment-or-document guessing, the export gate and the `.html.txt`
  fallback, and the read-only flag remembered from a host's refusal are
  gone. Read-only is the site's alone now: a reader until the write
  service confirms the owner, and `not_writer` from a save. A page that
  finds a host's global saves into the browser like any other copy (a new
  check in "no host").
- **A build is a function of `src/`.** The chart is no longer carried over
  from the `dist/nexus.html` a build replaces; `--pull`, `--partial`,
  `--force`, `.backups/` and `tools/data_check.py` are gone, and
  `build.py` refuses any argument rather than ignore one. `build_guard`
  checks that a build takes the chart from `src/data.js` even when the
  page it replaces says otherwise.
- **Since 0.21.1 (#77):** the write service reads every region it is
  sent as data and nothing else, and refuses a merge that leaves a loose
  end; `tools/chart_check.js` runs the same reader and the schema before a
  data-only publish; CI on `main` no longer cancels a run in progress and
  decides "only data" against the last publish.

## 0.21.1 — "Fastened again" (2026-10-31)

- **Ports do not move, without exception** (the owner, 31.10: "a
  connector must not move along its port, full stop"). `flattenFacingStep`
  is gone, and with it the straight stem `amalgamStem` took into an entry
  just past its bar's end; the merged arrow's head no longer follows a
  route that lands off its port. The checks of 0.9.30 and 24.10 are back
  as they were, and the 31.10 scenario now asks that two stacked entries
  keep their ends at their middles and that no line on the owner's chart
  runs back on itself. Everything else in 0.21.0 stays.
- **A picked entry's link tab glows** with its border, as its language
  chips do: the rule of 0.21.0 looked for the tab directly under the
  entry, and it stands inside the link it opens.

## 0.21.0 — "Straight where it can be" (2026-10-31)

The owner's list of 31.10.

- **A step shorter than two corners is straightened**
  (`flattenFacingStep`, `09-bends-ports.js`). Two entries one over the
  other with words of different lengths were joined by a jog of a few
  pixels. Where two facing ports are less than two corners apart and one
  end is alone on its side, that end stands in line with the other and
  the line runs straight. This is the one exception to "ports do not
  move" (0.9.30): a lone end, a short step, ports facing each other.
  A merged arrow into an entry just past its bar's end does the same
  (`amalgamStem`), where it used to knee in at the middle.
- **No line runs through the entry it goes round** (`crossesFarEntry`,
  `08-router-astar.js`): a route's end legs are checked against the far
  entry too, so top to top no longer U-folds through the upper one; and
  two facing across a narrow gap keep run-outs short enough not to fold
  back (`unfoldEnds`).
- **A merged arrow's head keeps off its last corner** in a narrow gap
  (`knee`, `amalgamStem`): the last leg gets the head and a corner first.
  It is carried onto another port of its entry even when corners are set
  on it (`movePortTo` writes the new face into `bendSides`).
- **A wavy border keeps the entry's size** (`textReachIn`,
  `02-model.js`): the words stand a pixel off the ripple's crests instead
  of its troughs, so an entry grows by half a pixel a side, the stroke's
  own reach, instead of by the ripple's whole depth.
- **A card's picture comes in at its heading's width**, and a picture
  changed afresh forgets the size the old one was given (`29-editors.js`).
- **A picked entry's chips glow** with its border, as its link tab does.
- **A colour square showing an inherited colour keeps its hairline**, so
  an inherited white no longer reads as an empty square; the field over
  a comment is written in the comment's colour when its words had it.
- **An underline or strike-through on a space is drawn** (`expandForWrap`,
  `layoutLine`, `paintUnderlines`): the space is a run of its own, and
  touching rules of one kind are drawn as one.
- The field's sticker and reference buttons wear the toolbar's signs.

## 0.20.0 — "Ports and cards" (2026-10-30)

- A connector's end grip steps aside along its entry's border when a
  corner set by hand stands where it would be, so neither hides the
  other. A merge's lines have grips too: a lineage's end at its parent,
  and the merged arrow's end at its entry, which keeps the port it is
  carried to.
- A curve is the one sweep through its route again, as it was before the
  last two changes to its corners.
- A colour square that has no colour of its own shows the colour in use,
  with the dashed edge, everywhere: a tag with none, an entry's empty
  ground, a picked colour list. Opened, it shows that colour to type
  over rather than an empty box; left as it was, it is still the default.
- A note written along its line opens its field on a double click and
  can be rewritten; it stands as far off the line as a level note does,
  its frame closes at both ends, and it is lit like a level note when its
  connector is picked.
- A long press on a merge's bar opens that lineage's menu, Unmerge and
  Delete, as a right click does.
- A split's dot is carried along the line it splits; Ctrl takes it
  anywhere.
- A card's picture is as wide as its heading, as deep as that makes it,
  and stops at the rule under it. A picture chosen from a file keeps up
  to 1600 pixels (a portrait 480), where it was cut to 240 and went soft
  next to the type. A wavy card is no bigger than a plain one. An entry,
  a card or not, is at least as wide as its row of language chips. The
  hints after "Medium", "Portrait" and "Image" are gone.
- A style bar choice leaves the bar where it was: turning anything wavy
  moved it up under the hand by the ripple and back again.
- A drawer shutting goes in under its tab instead of across the tab's
  sign.

- A right click anywhere on the chart is the chart's own menu: on a
  merge's bar it is that lineage's, on its junction the merged entry's,
  on a note or a corner its connector's. The browser's menu came up there
  before.
- A merge carried with all its lineages keeps the corners its arrow was
  bent through; they stayed behind and pulled the arrow out of shape.
- A merge's junction carried with Shift lines its entry up with the
  others, with a guide, as an entry carried anywhere does.
- Only lines into one port of an entry merge; Merge is not offered on a
  line that comes in by another side. A connector's end, on a line under
  the pointer, is a square grip: carried onto another port of its entry,
  the line comes in there.
- The field typed into an entry with stickers in its words stands on the
  words and the stickers together. It stood a sticker's width aside.
- The wheel zooms the chart over its menus too. A note written along a
  bend has its bar where the pointer met it and keeps it while the hand
  crosses the note's own line. A callout turned to a shelf, or back, keeps
  its bar under the hand. A comment's ground square shows the ground it
  is drawn on, and a ⟲ beside it gives the default back.
- A connector's ends are solid in a see-through colour: a head or a T is
  painted in the shade its line has on the paper, so the line it caps, a
  bar it stands across or a border it points into no longer shows through
  it. A merge's ends were where it showed most.
- The merged arrow, bent by hand, keeps the corners it was given: it
  leaves the bar under its first corner wherever the entry is put, it
  arrives by the faces it had when the corners were set, and carried
  across the bar and back it finds them again. Its stretch out of the bar,
  dragged sideways, takes its foot along the bar.
- An entry carried onto a merge's bar that has been put somewhere is fed
  from the side: the bar stays where it was put and the arrow's foot steps
  along it to just past the entry, where it used to be drawn shorter than
  its head, pointing back at the bar, or from inside the box.
- An entry wholly on one side of its merge's bar is fed by the face
  towards the bar, at its middle — the top below the bar, the bottom once
  it is carried above it, however close — and carried past the end of the
  bar it keeps that face, with a knee from the first step off the middle.
  It used to slide along the face until a quarter in from the corner and
  then take an end face.
- A merge's junction can be taken hold of like a callout's point: carried
  along the bar, the entry and its arrow go with it, no further than the
  bar reaches.
- A merge whose lineages are all deleted is no longer a merge: connectors
  drawn into the entry afterwards are ordinary ones, where they used to
  merge at once.
- A split's dot is the size of a callout's point, and a line goes on out
  of its middle; a split drawn before keeps its middle where it was
  (chart format 4).
- A merge comes as close to its lineages as the same lines did unmerged:
  with little room the bar squeezes in between them, down to a corner of
  lineage and the arrow's head, where it used to go round to the far side
  of the entry with the arrow pointing back. A bar can be put as close as
  one corner (8 rather than 18).
- A new line out of a split looks like the line the split was set on —
  routed, dashed, waved and coloured the same, with its end — where it was
  drawn in the default look.
- A split keeps the corners its line was bent through by hand, each on the
  half it stood on, and the line runs through the dot as it ran through
  that place; they used to be dropped from both halves.
- On a phone only the row of buttons is put away as the chart is carried
  up: the wordmark and the search stay, and nothing white shows while it
  goes.
- Bends: a stretch or a corner let go within a step of the line next to
  it, or of its port's level, is put on it, and a shape that would fold
  back on itself is not taken — no more stairs a pixel or two high in
  front of a head. A corner kept level with a carried entry's port takes
  the nick before it away too.
- A chart whose merged arrow had been given a look or a bend was refused
  at Import, and by the page reading a merged save back.

- A connector can be split: Split in its menu (a right click, or a held
  finger) sets a coloured dot on the line where it was pointed at — or at
  the place on offer nearby, the middle or a leg's middle — and the line
  goes on out of the dot to where it went. The next entry picked takes a
  new line out of the dot, and New line in the dot's own menu adds
  another, as many as wanted. Every stretch into and out of a dot is a
  connector of its own, styled, bent and ended on its own, and can be
  split again. Read as a lineage (the text view), a dot is looked
  through; deleting one gives its lines back to the line it stood on.
- The drawers down the left edge rise out of their tabs as they open.
- On a phone the top bar slides away while the chart is carried up, and
  comes back as it is carried down, the way a phone's spreadsheet app
  puts its sheet tabs away; what is under the finger stays under it.

- A link node: a small round entry, half a portrait across, with an
  arrow on it. Its "Goes to" field takes a copied link to any entry, or
  that entry's id, and a click on it goes there; a double click opens its
  settings. Made for tying together two entries that stand far apart.
- Either end of a connector may be an open arrowhead (>) as well as a
  filled one, a T or nothing, at a merge's bar too.
- Several connectors can be picked at once: Shift- or Ctrl-click them
  while one's panel is open, or on a phone hold another. A change from the
  style bar or the panel, and Delete, then apply to all of them, as one
  step of undo.
- The merged arrow out of a merge bends as any connector does and has a
  style bar of its own; a merge's colour field shows the colours it
  inherits; and selecting an outer lineage lights the whole way to the
  merged arrow, across the seams between stretches.
- A head where a merged stretch meets its bar stands at the end of that
  stretch, clear of the beads, and the line stops under it, so a
  see-through colour no longer shows the line through the head.
- A style bar menu opened over a connector's panel stands above the
  panel, so every choice in it can be pressed.
- On a phone, undo, redo and the guides share the sign-in button's row.
- A moving picture's player follows the view and shrinks with the chart
  as it is zoomed out, rather than standing out past the entry; zoomed
  far enough out to be too small to press, it goes.
- In the dark, pictures keep their colours while the view is moved by a
  finger.
- Stickers in the in-entry field are the size they are in the entry, so
  the field and its words no longer spill out of the entry.
- Every point on a merge's bar — the junction and the joints — is the
  size of a callout's point and a split's dot.
- An entry carried across a merge's bar that has been put somewhere is fed
  by the face towards the bar from the first step, beside a lineage at
  the bar's end too, where it used to come in by a side face; a merged
  arrow bent by hand goes there too, without its corners, and takes them
  up again back on the side they were set on.
- On a phone the row of buttons folds away and back over a few frames,
  the drawers down the side growing with the room, and a carry along a
  diagonal neither puts it away nor brings it back. A drawer goes back
  into its tab as it shuts, as it came out.
- A connector squeezed short comes out of its port as far as a squeezed
  lineage comes down to its bar (8 rather than 6).
- The field typed over an entry is in the ink the words will be drawn in —
  the entry's own or the one it inherits — before there are any words to
  read it from, and a reading in it stands where and as large as the
  drawing puts it.
- A link node is set on its bar, like an array: its colour and where it
  goes, with no drawer. Its arrow points at where it goes, and pointed at,
  it shows a faint copy of the entry it stands for — through a link node
  joined to an entry, that entry.

## 0.16.0 — "Merged by hand" (2026-10-23)

- A merge is no longer a kind of entry. Two connectors running into one
  entry are merged from the connector's menu (press and hold, or a right
  click: Merge), and the entry they meet in becomes the merge: one bar,
  one arrow, its border and words in the lineages' colours. Unmerge on a
  lineage takes it out; on the merged arrow it ends the merge. The
  Amalgam kind is gone from the + and from the entry's form, and a chart
  that has amalgams opens with them as merges, drawn as before.
- A merge's entry may be given a border colour of its own; left alone it
  wears the gradient of its lineages, as before.
- Each stretch of a merge is a connector like any other: its own line,
  colour, gradient and ends — an arrowhead or a T where it leaves its
  entry, and one where it meets the bar. The merged arrow takes a colour,
  a gradient and both ends of its own; left alone it carries every
  lineage's colour.
- A moving picture's three ways of moving are a player's buttons, over
  the foot of the picture while the pointer is on it, rather than a row of
  the style bar.
- Undo, redo and the guides are small buttons on the toolbar under the
  counts, for whoever edits with a mouse too, and the guides button means
  Shift to a mouse as well as to a finger. Undo lights after any edit.
- Words written along a line can be framed, by a band that bends with
  them, from the frame button on the note's bar; and they stay level with
  the point they ride on when moved above, onto or below the line. The
  button for writing along the line is drawn like the bar's other arrows.
- An entry in an array cannot be connected to that array, nor an array to
  what it holds, and a cross at the pointer says so while a connector is
  aimed anywhere it cannot end.
- Pasting a merge that names its lineages names the copies.
- Words written along a line no longer break on an elbowed connector:
  every letter stands clear of the line and goes round the outside of a
  corner at its full distance, the paper ring under the words no longer
  eats the letter before it, and the note's style bar opens over the
  words rather than somewhere off over the line's whole box.
- A picked note glows with its connector, a picked callout's leader with
  the callout, and a picked picture or character's card with its entry,
  as everything else on the chart does.
- A moving picture (a GIF, an animated WebP or PNG) on a picture,
  a card or a portrait can move always, stand still on its first frame,
  or move only while the pointer is on it, chosen over the picture. A
  sticker can do the same, from its cell in the sticker library, and an
  animated WebP or PNG sticker is kept as it came so it keeps moving.
- The app's icon on a phone's home screen is the R·P, not the old
  drawing.
- Suggestions: Done is a green circle with a tick, Decline a red square
  with a cross, the issue on GitHub the GitHub mark with an arrow. The
  text field never opens shorter than four lines, and the card scrolls
  instead on a short screen. "Use another GitHub account" is gone; the
  bar's button signs in and out.
- The bar's Sign in is the GitHub mark. Signed in, it shows the account's
  picture and a door to sign out by.
- The character bio is called a Character.
- An array stands as far off the entries it holds as a T-end does.
- An entry deleted while its style bar or menu was open no longer leaves
  them on screen until the next click; nor does undoing an entry's
  arrival, a cut or an import.
- The site loads faster: its program and stylesheet are minified (491 KB
  gzipped became 200), and fonts no longer hold up the first drawing. A
  face an entry can be set in is fetched only when an entry uses it.
  On a cold load the chart is drawn in about half the time.
- The site can count its visitors without cookies (Cloudflare Web
  Analytics, once its token is set), and a fault a reader's browser meets
  there is sent to the write service's log, so it is known without
  anybody having to write in.
- Export/Import (renamed from Import/Export) is a row of five file
  icons, HTML, JS, JSON, PNG and SVG, one family drawn in the page's own
  style, with Import file under them. It drops from its own button, as
  Stickers now does too: the sticker library is a menu with a + rather
  than a window in the middle of the chart.
- The chart as text is opened from About this chart, not from the bar.
- A new tag category is made at the top of the Tags drawer, where it is
  named, not at the foot of the list.
- The drawers down the left edge end above the coordinates box, which no
  longer slides right when one opens.
- An animated GIF put in a picture or a character portrait keeps moving:
  it is kept as it came instead of being redrawn, which kept one frame.
- A right click on the chart opens the same Cut, Copy, Paste, Array and
  Delete menu a long press opens on a phone. The add button no longer
  offers Array, and an array is taken hold of anywhere inside its frame.
- Language tabs and a link's tab are outlined at the weight of the
  entry's border.
- Notes and callouts on a curved connector stand on the curve as drawn,
  not on the route it is drawn through.
- A drafting callout's words stay where they are put; they were pulled
  square over the point they mark whenever the leader was near upright.
- The browser tab shows R·P, the owner's own drawing of it.
- A lineage of a merge routed straight leaves the bar where that says
  something and crosses nothing: at an end of the bar it runs on a slant
  to the end of the bar the others make; in the middle it runs straight
  into the junction, unless that line would cross another lineage, when
  it stays on the bar as before.
- A connector's note can be written along its line, bending with it,
  from a button on the note's bar. Above, on and below keep their
  meaning, at the same distance all the way along; a line running right
  to left is still written upright.
- A T at the end of a connector stands 2.5 px off the border, not 1.
- The file menu is called Import/Export and is drawn as the owner
  sketched it: Export page and Export contents side by side, the PNG and
  SVG pictures as two tiles with a picture on each, Import file across
  the bottom. Export JSON, which came after the sketch, has a row of its
  own between the exports and the pictures. What each one does is on its tooltip; the paragraphs are gone.
- One Sign in, for everybody. It used to read "Owner sign in", while
  readers signed in from Suggestions. Now anyone signs in with it to leave
  a suggestion, and the service still decides who edits: the owner's login
  gets the editor, anyone else a reader's session.
- Suggestions and Stickers lost their explanatory notes. Animated GIF
  stickers already worked and still do: a GIF is kept byte for byte (up to
  512 KB), so it keeps moving.
- In Tags, the field for tags with no category is outlined with a dashed
  line and shows a small tray in its middle instead of a sentence.
- A connector's two end menus stand together with no rule between them,
  and nothing at an end reads "No".
- A merge's bar shows guides, and lands on them, only with Shift held, as
  an entry and a corner do; it used to offer them unasked.
- A picture is taken off by a ✕ beside its address, the tags panel's ✕,
  rather than a button marked Clear; an image's menu has no Delete.
- Untagged's count stands in the column every other tag's count does.
- The citation colour at the program's own wears the dashed edge every
  default colour wears, also when a chart saved it explicitly; resetting
  it or typing it back takes the setting off.
- The looks on the style bar that are one choice out of several are menus:
  a button showing what is chosen, the rest unfolding under it when
  pressed: an entry's border, an array's hatching, a hub's scenery, a
  connector's line and a callout's leader. A connector's ends are two
  menus, the start's and the end's, each of nothing, an arrow or a T,
  where there were four buttons that toggled. An array's bar went from
  266 px wide to 185.
- The chart can be read as text. A new button in the top bar opens every
  entry as a list, each under the entry it comes from, with its tags, its
  note, what its lines say and its link; a name opens that entry on the
  chart. The same list is in the page from start-up, so a screen reader
  and a search engine meet the chart's words in order. On the drawing an
  entry is now read as one image named in words, connectors and frames
  are not read at all, the first Tab reaches a link to the text, and the
  close buttons and the search box have names.
- A Save made on an older chart — from a second device, or kept on a
  phone with no signal and sent later — is merged with what the
  repository got in between instead of refused. Only an entry both saves
  changed differently stops it, and the page names that entry; the page
  then shows the merged chart.
- The chart's contents can be exported as plain JSON, one entry to a
  line, and imported back. `chart.schema.json`, published beside the
  site, describes the file.
- A chart with a coloured tag, or with an entry whose picture comes from a
  web address, did not open: the page threw while building it. Both read
  a value of a later part of the program; `tools/lint.py` now asks
  `tools/tdz.js` for every such read start-up can reach, and found these
  two.
- A note added to a plain connector took the connector's arrow away at
  the next opening: the connector was written down with its line and
  arrow left blank, which reads back as none. The schema check found it.
- Fixed: a note quoting a region's marker (`@@EDIT:…`) could not be
  saved; the view was shared by every chart in one browser; the site's
  worker answered every address on the site with the chart; switching
  notes with a ground's field focused put both in one step of undo; two
  entries under one id were half-merged; a bend or position that is not a
  number sent a line off the chart. The write service counts a body's
  bytes instead of trusting its header, and a failed sign-in shows a page.

- An array has no tab: it is taken hold of either side of its frame, the
  line itself being its ports. It has no ground either: its colour is its
  frame's and its hatching's, black unless one is chosen, and both are
  half see-through. An array that was given a ground colour wears it on
  its frame instead.
- An array stands two pixels off its members, from the outer edge of their
  borders to the inner edge of its own, and clears their tabs by as much:
  it used to leave two steps of the grid, which read as an empty frame
  round the first. A T stands a pixel off the outer edge of the border it
  ends at, instead of five off the line the border is drawn on.
- A curve's end with no head is the curve as drawn, again: it was held
  straight for a dozen units and then made to turn in what was left, a
  kink where it left its entry. Under a head the line is still straight,
  and now joins the curve along the curve's own direction.
- Panning is smooth on a large chart: a frame of a drag on 600 entries
  went from about 67 ms to 3.5. Moving the drawing was never the cost —
  the coordinates in the corner were: rewriting them laid out the page,
  and the whole drawing with it, on every frame. Their box is now sized
  from the text's length and contained. Not drawing what is off screen
  was measured on top of that and would save half a millisecond, so it
  was not built. `tools/bench-pan.js` measures both.
- On the site, a Save no longer makes every reader download the program
  again. The site's page keeps its program and stylesheet beside it, in
  files named by the hash of their bytes, so after a Save a reader fetches
  about 15 KB instead of 550. Export still makes one file, with both put
  back inside it, and the site keeps them for opening with no signal.
- A link to the site pasted into a chat shows the chart's name, a line
  about it and a picture.
- An array has a link of its own, on its bar, like the one an entry has in
  its drawer. Opened by it, the array is picked and the whole of it fitted
  into view; an entry's link may point at one.
- An old chart is brought up to date once, where it comes in — opening, an
  import, a kept draft — and only when its form number says it needs it,
  instead of on every redraw of every chart. An import refuses connector
  styles that name no ends.

- An edit on a large chart is about twice as quick again: on 600 entries,
  recolouring or renaming one goes from about 0.3 s to 0.16, and moving
  one from 0.5–0.9 s to 0.3. Each entry's corner grips and connector
  strips — thirty-four elements of its forty, all hidden until pointed at
  — are built when the pointer, a selection or a connector first reaches
  it, instead of on every redraw for every entry.
- The chart's file writes each entry as a record with its fields named —
  `{id, label, parent, note, shape, pos, colors, …}` — instead of a list
  by position whose fifth place only the program knew. The settings carry
  the number of the form (`format: 2`). Charts written as lists still open,
  and a file from a newer page is refused at import instead of half-read.
- An edit that cannot move a line no longer re-routes the chart's
  connectors: recolouring, tagging or retyping a note on a 600-entry chart
  goes from about 0.9 s to 0.4 s, the routing in it from 570 ms to 4. The
  routes are exactly the ones a fresh pass draws, and the suite checks
  that after every kind of edit. `tools/bench-edit.js` measures it.
- Pictures and clips live beside the page on the site, each a file named
  by the SHA-256 of its bytes in `src/media/`, instead of inside the chart
  as base64. A Save sends each new one once, and the write service checks
  that its bytes are what its name says; the first Save after this change
  moves the pictures `src/data.js` still embeds. Export, Export data and a
  picture of the chart carry the bytes inside them, and with no signal the
  site shows every picture it has shown before.
- A link from one entry to another keeps the arrow in its tab. It wore
  the chart's own site icon, the same grey square on every such link.
- The file tiles in Export/Import are smaller, and their icons have no
  white ground.
- Turning the wheel while carrying an entry, a merge's bar or a corner
  no longer throws it off the hand: what is carried stays under the
  pointer at the new scale. The same goes for panning: the paper under
  the hand stays there instead of the view jumping.
- Words along a line turn its corners round, slide to its ends without
  falling off, and follow a wave; the button for it shows an arc with an
  arrow. A new callout has square corners.
- The style bar and a connector's panel follow what they are open on
  while it is carried.
- A callout's frame takes the colour of its connector at the point its
  leader starts from, and the callout's bar and its leader's are one.
- A press on a connector keeps its style bar up beside its panel, a press
  on that bar no longer closes the panel, and the bar stays while the hand
  moves over to the panel.
- A press on empty paper settles the text or the colour being typed; a
  press on an entry leaves the field alone.
- A press on the words in an entry's own field stays in the field
  instead of opening the entry's menu.
- A colour code keeps its #: it cannot be deleted, a pasted code loses
  its own # rather than a digit, and a field left empty changes nothing.
- A face or a size picked with nothing selected is for the whole text,
  as the pickers say; it did nothing.
- Copy and paste keep everything an entry was given (its ground, border,
  a card's middle line, a callout's shelf), and no longer turn its tags'
  colours into colours of its own.
- Cancelling a change to a language tab's words puts the tab's words
  back; it put back the label.
- After a search that found an entry with language tabs, the style bar,
  a connector's panel, the in-entry field and the menus were placed from
  the search's own chip instead of the chart, and stood in the corner.

## 0.15.0 — "In one frame" (2026-10-21)

- Arrays. Entries picked together — two or more — can be put in an array
  with Ctrl+G, the Array button on the add menu, or Array in the long-press
  menu on a phone: a frame drawn round them that leaves their own borders
  as they were. The frame is worked out from where its entries stand, with
  a margin clear of their outer rings and tabs, so carrying one of them
  stretches it and carrying it by the tab on its top edge carries them
  all. An array has ports, so connectors meet it as they meet an entry; it
  has a border style, square or rounded corners, a frame colour and a
  ground, and the ground may also be hatched — diagonally either way,
  vertically or horizontally. An array may hold another array.
  Ctrl+Shift+G, or Delete on a picked array, takes the frame away and
  leaves everything in it. Deleting the last entry in an array takes the
  array with it; copying an array copies what it holds.
- A connector's end can be a T instead of an arrow: a bar across the line,
  standing a few pixels off the entry rather than touching it — the mark
  for "broad strokes". Either end may wear one, from the ends on the
  connector's bar, and the legend names it.
- The tags on a search hit are drawn as tag labels, the way the entry's
  card and the tags drawer draw them, instead of a line of names.
- The view's coordinates and the ⌖ that goes back to the middle are shown
  on a phone too, in the bottom left corner.
- A rippled connector no longer freezes the page while it is pointed at,
  open or dragged. The marks for bending it were placed by sampling the
  drawn path point by point, which on a wavy line cost half a second on
  every hover and every redraw; the path is now read directly, in about
  two milliseconds.
- The text cursor is drawn by the page — a black beam with a white edge —
  wherever words are typed, and words that are only read show an arrow.
  The system's beam is an inverting cursor, and Chromium on Windows can
  draw it plain white, which on a white chart was no cursor at all.
- A press anywhere outside the search puts it away, query and all; the
  chart kept the press for itself, so the list stayed open over it.
- A stretch of an orthogonal connector right next to its start or end can
  be dragged out: it used to give no corner at all.
- A curve's last head's length runs straight along its arrowhead, so the
  line meets the head square after any bend or move instead of at a slant
  with a notch beside it.
- The marks for bending a connector stand on the line as it is drawn —
  on the wave of a rippled one, on the round of a rounded corner.
- The strips that light up on a merge's gradient border are that gradient,
  not its first colour.
- Carrying a merge's bar shows a guide when it comes level with an entry's
  edge or middle, a connector's run or another bar, and lands on it.
- An entry's border colours inherited from its tags, and the default ink
  of words on a text toolbar, wear the dashed edge of a default colour; a
  blank ground on the style bar shows the paper.
- A card whose note is only a figure draws no empty band for it.
- A caption's turning handle stands closer to its corner.
- A link on an entry that points to another entry of the chart goes to it
  on the same page instead of opening a new one.
- Languages switched on with every tab taken away are switched off when
  the entry's settings are left.
- A suggestion may have a title of its own, which heads the issue after
  its kind; and the list of suggestions scrolls under the form, with a bar.
- Signing in to suggest asks GitHub which account to use, instead of
  quietly taking the one the browser is signed in to; and the suggestion
  form, while someone is signed in, offers another GitHub account.
- README says the GitHub App must be public for readers to sign in: a
  private one answers everybody but its owner with a 404.
- Open suggestions are listed for every reader, signed in or not, and
  entries wear their marks for everyone. Signed out, the page reads them
  from GitHub's API directly; signing out reads them again from there
  instead of taking the marks away.
- A rippled connector ends under its arrowhead wherever its entries stand.
  The line used to stop at the last point it was drawn through short of
  the head, up to a sixth of a wave before it, so a gap behind the head
  came and went as an entry or a bend was moved.
- A curved connector's marks stand on the curve rather than on the route
  it is drawn over. A corner the line cannot pass through is taken out by
  the edit that made it unreachable, in that edit's step of undo; one
  saved before that is drawn hollow and dashed, as a corner set aside,
  until an edit reaches its connector.
- A colour square showing a default colour wears the dashed edge a
  ground's square wears in the Tags drawer, and a reset stands right
  beside the square it resets.
- The connector's panel has no guide and no Delete button; a connector is
  deleted with the Delete key or the long-press menu.
- On a phone a long press on an entry opens cut, copy, paste and delete
  at once, picking the entry if it was not picked; on a connector it
  offers Delete.
- A language tab named by a country's two- or three-letter code (DE, DEU,
  RUS, UK) wears that country's flag.
- Undo after typing into a connector's note goes back to the note as it
  was. The field previews by writing into the chart, and the step undo
  kept was taken after that, so undo skipped the edit altogether.
- A double click on a note opens its field once; it was wired twice.
- A reader's pointer over a note is an arrow, not a text beam.
- While a group is carried, a head on an entry's outermost border stays
  under the entry instead of jumping above it until the drop.
- A chart opened from a file that gives its citations no colour has the
  default one, not the colour of the chart it replaced.
- A font face that arrives after the page has drawn (the Cyrillic part of
  a font, fetched the first time such a letter is drawn) re-measures the
  chart; only the first batch of faces did.
- Comments that described code no longer there are gone or corrected, and
  two routing helpers with one body are one.

## 0.14.0 — "The whole map" (2026-10-20)

- Search looks in every text an entry can show, its language tabs
  included. A hit shows which tab it was found on, by the tab's own mark,
  beside the entry's tags, and picking it opens the entry on that tab.
- An entry has a link of its own: the chain button in its panel copies an
  address that opens the chart on that entry, and on the tab it was
  showing.
- The chart can be exported as a picture, PNG or SVG, from the file menu:
  framed on the whole drawing, at full detail whatever the zoom, with the
  faces it is set in carried inside.
- An overview of the whole chart is a fourth drawer on the left, below
  the legend, with a frame for the view; pressing or dragging on it moves
  the view there.
- A link's tab wears the icon of the site it goes to, once that has come,
  in place of the arrow.
- A corner or stretch let go a grid step away from where the router would
  draw the connector stays where it was let go. Such a line used to count
  as the automatic one: every bend was dropped and the line jumped back as
  the hand let go.
- Every colour square is one size and look, the Tags drawer's. The
  citation colour has one square, not two. Pressing another square while a
  code is open keeps that code, when it is a colour, and opens the square
  pressed.
- In the Tags drawer the colour reset stands before the count, and each
  has its own column.
- A multiversal hub's echo takes a double line and a ripple, as the rest
  of the scenery does.
- An amalgam carried level with its middle parent has a straight stem, not
  a small step; a curved, rippled connector runs flat into its arrowhead
  instead of leaving a gap.
- The bar has a button that turns the far-off clusters on and off, and the
  choice is kept.
- The view is kept between visits. The coordinates say where the middle of
  the view is, without the zoom, and ⌖ beside them goes to x 0, y 0. A
  first visit opens with the origin in the middle of the screen.
- A callout's leader form and a note's frame are one button each, pressed
  again to turn them off.
- A corner pulled onto another connector's level with Shift lands there
  even when the hand drifts a little to one side, and the axis no guide
  catches keeps the grid. A stretch pinned by hand no longer drops a few
  units towards an entry carried up to it. A corner's mark stands where the
  line turns.
- Carrying many entries at once is faster: a connector with both ends
  carried is moved with them instead of routed again, and when redrawing
  the lines takes longer than a frame, they are redrawn a few times a second
  while the entries follow the hand at full rate. Writing the coordinates no
  longer makes the page lay itself out on every movement of the view.
- Connectors are routed about twice as fast on a large chart: a candidate
  route is checked only against the lines it could lie on top of, and every
  route comes out exactly as before.
- Suggestions are back, on the published site. A reader signs in with
  GitHub, as a reader, and suggests a correction, an addition or a deletion
  — about an entry, from the mark beside its title, or about the chart as a
  whole from the top bar. Each suggestion is an issue in the repository,
  under the reader's own account; the owner sees the open ones in the same
  panel, closes them as done or declined, and finds a numbered mark on every
  entry that has one open. Nothing is stored in the chart, so a suggestion
  never makes the owner's page fall behind the repository.
- The write service lets a reader's session list and post suggestions and
  nothing else; Save and closing a suggestion still ask for an owner on
  every request. The GitHub App needs the Issues permission for this.

## 0.13.0 — "On the home screen" (2026-10-16)

- Every colour on the page is a square, as a tag's is: pressing it turns
  it into the box its code is typed in, Enter or leaving keeps the code,
  Escape puts back what was there. That covers the text toolbars (Enter
  colours the chosen words), the citation colour, a note's or a card's
  ground on the style bar, a connector's colours, the legend's own rows,
  and an entry's border and background lists, which are rows of squares
  with a dashed one that adds a colour.
- In the Tags drawer, a ground's reset button stands at the end of its
  row by the ✕. Names, counts and the ✕ each keep one column in every row,
  and a name too long for the drawer is cut short instead of pushing the
  row off the panel.
- On a text toolbar a click on the colour square puts its colour on the
  chosen words again, and a double click (or holding it on a phone) opens
  its code. The square is square there too; it had been drawn as a bar.
- Colouring words that already have a colour gives them the new one. It
  used to be laid under the old colour and lost when the text was saved,
  so a second colour on the same words did nothing; part of a coloured run
  now splits it.
- On a phone the text toolbar stands under the field, clear of the menu
  the phone puts above words picked out with a finger and of the handles
  it hangs below them; where the keyboard leaves no room there, it goes
  above as before.
- On a phone a picked set no longer slows panning and zooming: its glow is
  put aside while a finger moves the view and comes back when it stops.
- A connector's Fill is a choice of Inherited or Custom. Custom brings two
  colour squares and a gradient switch into the row; the second square is
  greyed until the gradient is on. A square with nothing set but a colour
  it inherits shows that colour rather than a dashed outline.
- The site can be put on a phone's home screen and opens there like an
  app, with no browser around it. It opens with no signal too: the page is
  kept on the phone and used when the network cannot answer.
- With no connection, Save on the site keeps the chart on the device
  instead of failing, says so, and sends it by itself when the connection
  comes back. A page opened again before then shows the kept chart rather
  than the one it was built with.
- The owner's sign-in on the site renews itself instead of running out
  after eight hours; a session not used for 30 days still runs out.
- A save the write service has already committed, sent again because its
  answer was lost on the way back, is no longer refused as a conflict.
- A connector bent by hand is edited as the line it is: a stretch is
  dragged sideways whole, a corner moves its two stretches, and a shape
  the router cannot draw is refused instead of being redrawn some other
  way. The route keeps its sides with its corners, so neither end flips to
  another face of its entry while it is dragged.
- An entry carried into its own pinned corner pushes the corner ahead of
  it, and the stretch that leaves a port stays level with that port when
  the entry or the port moves — the line no longer steps up to where the
  port used to be and then jumps when that step is squared away.
- The turn handle on a caption or a picture stands across the corner, its
  hollow facing the entry, so it reads as the corner's own curve.
- A hub's echo and a local multiverse's stack are drawn in the colour of
  the border they stand next to, the outermost ring, not the innermost.
- On a phone, a double tap on open paper zooms in by two about the tap,
  and from as far in as the chart goes, back out to all of it.
- A greyed button in the style bar shows again whether it is pressed, so
  it says what comes back when whatever greyed it is gone.
- Fan-fiction and unreleased each have two colours of their own in the
  Tags drawer, the ruling and the light that crosses it, with a button
  that puts both back to the program's.
- A picked merge bar glows the way a picked connector does, along the bar
  and nothing else, instead of wearing a wide halo of its own.
- With a lineage of a merge already picked, a double click on its stretch
  of the bar opens that lineage's note, as it does on the rest of the line.
- The field opened on a connector's note keeps its frame on the note's
  plate. It stood a few pixels low, on phones and desktops alike: the
  editor was placed by the frame and laid out by the field, which is
  taller than a plate closed on its words.
- The three drawers down the left edge are marked by signs instead of
  words: a tag for Tags, a [1] for References, a folded map for the
  Legend. The tabs are shorter to suit.
- The cite button on every text toolbar is the same drawn [1], and the +
  that adds a reference is a [1] with a +, made like the tag's and the
  category's.
- The note in an empty References drawer is set like the Tags drawer's
  note instead of at body size, and a reader is no longer told to add a
  reference with a + they do not have.
- Carrying a large selection is about twice as quick. Redrawing a frame
  asked the whole chart which entries were dimmed and which scenery was
  alive — answers that cannot change while something is being carried —
  and now asks only the connectors.
- A cluster drawn far away is a blob rather than a polygon: every side
  of its hull bows outward along its own normal and the corners are then
  cut away.
- The scenery of the special tags — a hub's echo, a local multiverse's
  stack — no longer copies the entry's border style. It has a look of
  its own: a click picks it out, with the same glow anything else gets,
  and pointing at it offers the six outlines. Picking the entry lights
  both it and its scenery.
- A connector bent by hand no longer jumps as the entries it joins are
  carried. The side a bend leaves by is decided by the bend itself, not
  guessed afresh from where the two boxes now stand.
- A merge's bar can be carried along the merged arrow again when its
  lineages leave by sides set by hand: where the bar rests is read off
  where it is drawn rather than from the one arrangement that wrote it.
- A picture turns like a caption: freely, by a handle at its corner,
  drawn as an arrow curved both ways. The quarter-turn button in its
  menu is gone, and the box the chart reasons with stays upright.
- Where a picture or a caption stands in the stack is one button on the
  bar that appears over it, instead of two in its menu — and a caption
  can be put behind the chart too, which it never could.

## 0.12.0 — "A pixel round the words" (2026-10-14)

### Ninth thoughts (owner's notes)

- **Connectors turn square by default.** A connector nobody has styled
  routes orthogonally with square elbows, the merged arrow of an amalgam
  included; rounding is the choice now, stored as `square:false`. An old
  `square:true` is written back as it was.
- **An entry takes its tag's colour.** A tag's square in the Tags list
  is its colour — pressed, it opens a box to type one in. An entry with no
  colour of its own is drawn in the colours of its tags (one ring per
  distinct colour, in tag order); one with a colour of its own keeps it,
  and one with neither is the default black. The tags that act (fan
  fiction, unreleased, the hub, the local multiverse) and Untagged carry
  no colour, and show no square. The entry's form shows the colour it is
  drawn in, and committing it stores nothing.
- **Seen from far away, the chart draws patches.** Once an ordinary
  entry is only a few pixels tall on the screen, each cluster of entries
  that share a tag is drawn as one patch of the tag's colour, and further
  out still each category is one patch. The entries are not drawn
  meanwhile. A click on a patch zooms in to it.
- **The legend is the author's.** It is shown only while editing. Each
  row's name and meaning can be written, a row can be taken out (the +
  puts it back, along with any mark not yet in use), and rows of one's
  own can be added with a colour.
- **A merge's bar stays where it is put.** The first time anything of a
  merge is carried, its bar is fixed where it stands, measured from the
  lineages; the amalgam carried about after that only lengthens its
  merged arrow. The bar no longer gives way to the entry, nor flips to
  the far side of the lineages when the entry passes their middle, and
  the entry is no longer held between the bar's ends. A click on the bar
  picks it out and it can be carried along the merged arrow; a double
  click (a long press on a phone) on a stretch opens that lineage's panel.
- **The merged arrow is a connector.** It can be pointed at and lit,
  dashed, waved, rounded, routed straight or curved, and given a note.
  Its paint stays every lineage's colour, and it is not deleted on its
  own. Lineages routed straight keep the bar instead of all running to
  one point. An amalgam may have a wavy border.
- **Colour boxes are the size of a colour.** The entry's border colours
  and background stand side by side; a connector's note and a callout
  without a shelf have a background box with its square on the bar. The
  callout is added from a mark beside the path instead of a row of its
  own.

### Eighth thoughts (owner's notes)

- **A reader is offered nothing that changes the chart.** In the
  read-only view each tag still carried its ✕, and a click on a
  connector still opened its settings panel. Both are gone there now;
  the eyes, the search and the file menu's export stay.
- **Resetting an entry's border colours no longer undoes itself.** The
  colour box refills with the default a moment after it is emptied, and
  that refill was committed like typing: the entry ended up wearing the
  default as a colour of its own, and the reset button lit up again. The
  colour an entry is only drawn in is now read back as no change. (The
  suite's check read the result between the two, so it went red only on
  a machine slow enough to be read after the second.)
- **A picked set is lit evenly, with everything between its members.**
  The entry the drawer describes used to glow on top of the mark the
  others wore, and brought its own parents and children along lit; now
  every picked entry wears the same glow, and nothing outside the set is
  lit. The connectors running between picked entries glow with them, and
  so do their notes, their callouts and the callouts' leaders. Letting
  one entry go of the set now puts it out at once, connectors included.
- **An open entry keeps its glow under the pointer.** Pointing at the
  selected entry swapped its glow for the faint hover brightening — and
  a finger always "points at" what it just tapped, so on a phone an
  opened entry showed no selection until the map was moved.
- **Moving the map no longer closes the open entry.** The release of a
  pan was read as a click on empty paper; only a click that stayed put
  is one now.
- **A reader on claude.ai is offered no + for a tag, a category or a
  reference** — nor a reference's ✎ and ✕, nor the citation colour. The
  host says who may write after the first draw, and the side tabs had
  already been built for an editor; the page now draws again when it
  learns it is read-only, as it does on the way back.

### Seventh thoughts (owner's notes)

Every placement of a merge's entry against its lineages was swept and
drawn — rows, columns, diagonals, staircases, the entry on each side, in
between and squeezed close — and three kinds drew wrong:

- **Lineages lined up towards their merge no longer knot round each
  other.** A row with the amalgam level at its end, or a column with it
  straight below, used to get a bar the far lineages could only reach by
  going round the near ones. The bar is laid along the row now, each
  lineage drops straight onto it, and the merged arrow runs to the entry.
- **An entry standing in among its lineages** (between two in a row or a
  column) gets a bar beside them, which each reaches straight, instead of
  the lines looping over the entry.
- **A lineage no longer runs through its own amalgam.** An entry just
  short of the bar's resting place, straight under one lineage, had the
  bar laid beyond it, so that lineage went through the entry to reach it.
  The bar stays on the lineages' side there.
- **A merged arrow has no slant.** It was one straight line from the bar
  to the middle of the entry's facing side, so an entry anywhere but in
  front of the bar was reached at whatever angle the two points made. It
  now runs square: straight across when the entry is in front of it, one
  turn when the entry is off past the end of the bar, two where one has
  no room.

### Sixth thoughts (owner's notes)

- **A drafting leader never crosses its own words.** Where the place it
  marks is above them — a remark below its connector — the words hang
  under the shelf, and the leader meets the shelf from above.
- **A leader square to its shelf meets it in the middle, a T**, as the
  owner drew it, not an L off one end: when the place it marks is within
  the shelf's width, the words are centred on it and follow it along.
  A leader leaning less than 15° off upright counts as square too.
- **An entry with language tabs or a link keeps its top resize grips** —
  the tabs stand on the border now, outside the box, so nothing covers
  the corners. The style bar over such an entry stands above its tabs
  instead of over them.
- **A connector's bar comes up on a phone**: the tap's synthetic hover
  carried no position, so the bar went up in the page's top corner under
  the header.
- **On a phone, undo and redo are one button in two halves**; cut, copy,
  paste and delete are on a menu that a long press on the selection
  brings up, as over selected text (`touchMenu`). A long press on an
  entry not yet selected still adds it to the selection; on empty canvas
  the menu offers Paste.

### Fifth thoughts (owner's notes)

- **A drafting leader's shelf is drawn in the leader's own line**, not in
  the card's border style; the card's border and corners are no longer
  offered on it. Pointed at or picked, it shows the caption's plain frame,
  not the band of ticks the pointer-catching ring used to draw. Where the
  point it marks lies under the shelf, the leader drops straight down onto
  it, as on a drawing.
- **A straight connector has no hand bends**: the router ignores any it
  carries, and no handles are offered on it.
- **A picture starts at a portrait's size** (`IMAGE_DEFAULT_W/H` are
  `BIO_SIZE`), not as a 180×120 poster.
- **A card of words alone is the size of the same words in a plain box**:
  the card minimum and its heading band are for cards with a picture, a
  medium or a note to hold.
- **The in-entry field stands on the drawn words** (`alignEditorOnInk`):
  after it is placed by the box, its words are measured against the words
  under it and the field moved by the difference, while the frame stays on
  the box. It slid down the entry as the chart was zoomed in, on entries,
  notes and callouts alike. A callout's field now folds at the card's own
  width, not at the ceiling, so it no longer opens as one long line.
- **One button for corners**: lit rounded, dark square.
- **A connector is styled where it is.** Its pattern, elbows and
  arrowheads are on the bar that comes up on the line (`kind:'edge'`); a
  note's side and backing are on the note's own bar. The panel keeps the
  route, with ⟳ beside it to hand the route back to the pathfinder, and
  the paint. A connector's bends show as soon as the pointer is on it. A
  clicked connector is lit like a selected entry (`paintEdgePick`) and
  nothing else steps back.
- **A note is written by double-clicking the line** (`startEdgeNote`), at
  the point clicked; one already there is opened instead. The panel's
  Note row is gone.
- **A phone has buttons for the keys it has not got**: undo, redo, copy,
  paste and delete, under the guides button (`touchTools`, `deletePicked`)
  — reworked in the sixth round.

### Fourth thoughts (owner's notes)

- **A portrait can ripple** (`isWavyPortrait`, `rippledCirclePath`): the
  circle, the line out to its card and the card's frame all ripple, the
  rings in step; connectors meet the ripple where it is. Chosen by the
  owner from drawn previews.
- **A note with its frame off has its corner buttons greyed**: with no
  frame there are no corners to choose.
- **A tab keeps its outline when it is the one shown**: washed in its
  ink rather than filled with it, so its outline never vanishes into a
  block of colour. The link tab lights the same way.
- **On a rippled entry the tabs grow out of the wave**: carried down past
  its troughs and cut off at it (`tabMaskFor`, `sink`), instead of
  standing on the crests over a gap.
- **A drafting leader** (`leader.shelf`): as on an engineering drawing,
  the words stand on a shelf as wide as they are and the leader runs to
  the shelf's near end. Picked on the leader line, beside its pattern.

### Third thoughts (owner's notes)

- **A tab stands on the border and wears its colour.** Language tabs and
  the link tab no longer sink into the border's line (`TAB_SINK` is 0): the
  foot stands on the outer edge of the outermost ring. Their outline and
  words are in that ring's colour (`--tab-ink`, `tabInkOf`), the picked tab
  filled with it.
- **A curve is one sweep through the elbowed route**, not an elbow with
  round corners: the route is the control polygon of a cubic B-spline
  (`curveThrough`, `bsplineOver`), which leaves the first end and reaches the
  last along the route's own legs and bows between them. Two entries one
  over the other, joined side to side, are a bow inside the bracket the
  elbow would draw. The arrowheads follow the curve's own last stretch
  (`curveHeads`), so a curve arrives at a slant, and a wavy curve ripples
  along the sweep.
- **A portrait's line and card are drawn in its border's style**: dashed,
  dotted and dash-dot as the circle is; double as two rails with the paper
  between, the line starting on the outer rail's outer edge rather than
  crossing it, and both of the card's rails outside its words.
- **On a phone the field opens on its entry.** The field and its toolbar
  were kept on the screen together, by the toolbar's width — most of a
  phone's — so the field slid off its words. Now only the toolbar is kept
  on the screen (and goes under the entry when there is no room above);
  the field stands where the entry is. The page's own zoom is held while
  the field is open, so a phone does not zoom and pan the page onto small
  type.
- **Guides for a finger.** Once the page has been touched, a button in the
  chart's top-right corner holds Shift for every carry while it is lit:
  an entry lines up on its neighbours, a bend on its route, a callout to
  eighths, as under a held Shift.

### Second thoughts on the last round (owner's notes)

- **A merge goes back to the middle of its bar when it loses a lineage**,
  by its connector or by its entry being deleted (`recentreAfterLoss`), as
  it already did when it gained one.
- **A curve is the orthogonal route with its turns swept**: it goes where
  an elbowed connector goes, round the same entries and with the same bend
  marks, and each corner is drawn across the whole of its legs
  (`CURVE_CORNER_R` in `edgeCornerR`). The free-standing sweep it was at
  first, a hundred and forty points with a mark on every one, is gone.
- **A leader's line style is chosen on the line**: pointing at the leader
  opens the style bar over it (`.leader-line-hit`, `kind:'leader'`), and the
  card's bar no longer carries it.
- **Language chips and the link are tabs in shape**, rounded at the top and
  open at the foot, standing in the border's outer edge like a folder's
  (`tabOutline`, `TAB_SINK`).

### A merge that keeps its middle

- **An amalgam's bar is laid from where the entry and its parents stand.**
  When the entry is clear of its parents on one axis, the bar runs across
  that axis and rests a lead's length past the parents (`amalgamGeometry`,
  `resting`); clear of them on both, the bar runs along the way the parents
  are spread. Parents in a column now merge across an upright bar, and the
  lineages no longer hook past it and turn back. The bar no longer pushes
  itself ahead of the entry either, so **the entry can be carried across its
  own bar** — the merged arrow then comes in from the other side.
- **A merge is put back on the middle of its bar with every parent it gets**,
  not only the first, and beside its parents rather than wherever it was
  (`bringAmalgamToItsLineages`, `AMALGAM_HOME_GAP`).
- **A bead where two lineages join steps back with the rest** unless one of
  the two is the one picked: it carries the pair it joins (`data-pair`), and
  the dimming asks about that pair instead of about the merge as a whole.
- **A wavy lineage ripples on its stretch of the bar and in its reach** even
  when the stretch is short (`wavyPath`'s `short`).

### Tags, references and their lists

- **The eye that hid every entry at once is gone from the tags list**, and
  the **+ is two buttons**: one starts a tag, one a category; the menu that
  stood between them is gone.
- **A new tag, category or reference is kept by a click elsewhere**, as
  Enter keeps it; Escape still drops it.
- **A reference is found by its words as well as its number.**

### One face for the headings

- **Every heading set in Big Shoulders is now the bold of the buttons' IBM
  Plex Mono** (`--head-font`, `.head-type`): the side tabs, the tag groups,
  the overlays' titles, the crop and ask boxes, the version history. The
  logo keeps its own face.

### Tabs on the border

- **Language chips and the link badge stand on the entry's top border as
  tabs**, a little smaller than before, instead of lying across its words:
  chips from the left, the link at the right (`tabBaseOf`, `CHIP_TAB_H`,
  `LINK_TAB`). They stand clear of every ring and of a ripple's reach.

### Lines

- **A callout's leader can wear a line of its own** — solid, dashed,
  dotted, dash-dotted, double or wavy — chosen from the callout's style bar
  and kept on its anchor (`leader.line`, `LEADER_LINES`, `drawLeaderLine`).
  The connector it points at keeps whatever line it has.
- **A connector's path can be a curve** (`routing: 'curve'`,
  `curvePoints`): it leaves square to its side, sweeps across, and arrives
  square to the other, so an arrowhead always sits on a straight stretch.
  The wave and the dash patterns follow it; corners are greyed for it.

### A field the size of a remark

- **The field on a connector's note or a callout is the size of the plate
  or card it stands on**, set in the remark's own type, and folds where the
  remark folds (`data-wrap="fit"`). It used to be held at the plate's
  present width, breaking lines the drawing still had room for, and on a
  callout it was an entry's size and type — half again as big as the card.

### Nothing through the dots, nothing under the words

- **An amalgam's dots no longer let the bar show through them.** A dot is
  a gradient, and when the chart dims everything but the selection it
  falls to a few percent opacity — at which point the line it sits on read
  straight through it. Each dot now stands on a disc of paper of its own
  (`beadGround`, `.amalgam-bead-ground`), which is not among the parts
  that dim, so a faded dot fades into paper rather than into the line.
- **An entry cannot be pulled smaller than its words.** The smallest size
  is the one the entry is drawn at by itself — the words a pixel inside
  the border — and `renderNodes` now records it as `n.minSize`. Dragging a
  corner inward stops there, on both axes; a callout's floor is read again
  after each step, because its height depends on its width. A size saved
  smaller than that before this is drawn at the floor.

### Ripples as they were

- **The rippled border is drawn as it was before the rings were put in
  step** (owner's request). Each ring is again a ripple of its own, laid
  round its own box from its own top-left corner (`pocketOutline(x, y, w,
  h)`, `wavyRectPath`, `wavySideOpenPath`), which takes back both "the
  rings of a rippled entry run parallel on every side" and "wavy borders
  ripple along each side into clean corners". The later reading of how far
  a ripple stands out along its side's own normal is kept.
- **…and then laid out from the middle of each side** (owner's choice of
  four drawn options). Walked round from a corner, an outer ring had to
  fit whole waves into a longer outline, so on a small entry its waves
  came out about 30% longer than the first ring's and the rings drifted in
  and out of step. Now every side carries an even number of half-waves
  fitted to the entry's own side and centred on its middle; every ring and
  every rail of a double border uses that same wave, so they ripple in
  step, and each side eases to rest over its last half-wave, so the
  corners are clean round turns. `pocketOutline` takes how far the outline
  stands outside the entry (`out`) and hands back the drawn points, which
  the ring, the clip, the side band and the connector's aim all read.

### After the turn

- **A turned entry keeps its colours.** The turn used to wrap the drawing in
  a group of its own, which took every piece out of reach of the
  stylesheet's `.node > rect` / `.node > text`: the ground and words fell
  back to defaults and a portrait got a white ring. Each piece now carries
  the turn itself (`turnDrawing`, `.turned-piece`).
- **The style bar stays put when ⟳ is pressed**, so several quarters can be
  turned in a row; **a portrait's card goes round with the portrait**
  (`.bio-card-turn` in `drawOneBioCard`), and its field opens on the card
  where it now stands.
- **Carrying an entry no longer shoves its neighbours.** The push
  (`pushBlockers`, `PUSH_MIN_GAP`) is gone; an entry carried up to another
  stops where it is let go.
- **Routes that have nothing to do with a drag hold still during it**
  (`dragRouteHold`, `heldRoute` in `14-edges-draw.js`): a route is reused
  from the start of the drag while neither of its entries moves and nothing
  carried lands on it, instead of being re-solved every frame against a
  chart that is changing under it — which is what made far-off connectors
  flicker between two lanes.
- **Wavy borders ripple along each side into clean corners**
  (`pocketOutline`): each side gets whole half-waves, eased to nothing at
  its ends, and the corner arc is sampled finely enough not to bevel.
- **A lit lineage runs on into the junction dot** (`amalgam-reach`): the few
  units between the seam and the merged arrow's dot used to stay dimmed
  with the neighbour's colour and showed as a bump.
- **A wavy lineage waves along its stretch of the super-line**, and the
  reach into the junction lies on the line beneath it.
- **Words are spaced as a space is wide.** A lone space measures 0 in SVG,
  so every gap fell through to a 6.5-unit guess — double a real space in
  11.5 Arial. `measureSpace` measures it between two letters; entries that
  size themselves to their words come out a little narrower.
- **The inline editor shows the words as drawn**: the drawing's own line
  height, never pressed to fit a box closed on its ink. The frame is drawn
  at the entry's size by a layer of its own (`--hang`) and the words hang
  over it, as they hang over the entry.
- **Card layout catches up**: a ring per colour like any boxed entry
  (`ringCountOf` no longer says 1 for a card), a double border on a local
  multiverse's sheets, and the inline editor on the heading band
  (`n.cardHead`). **A picture never pushes the words out**: a depth set by
  hand gives way to the bands' own height.
- A turned field near the edge of the view is kept on the page by what is
  seen, not by its upright layout, which had pushed it off its words.

### Turning, keeping, and saying what things mean

- **A bend dropped on an entry's border, or a few units off it, is set
  aside** like one dropped inside (`usableHandBends`): closer than a corner
  needs, counted from the entry's outermost ring, it could only be reached by
  driving the line through the box and hooking back into the port. The route
  is worked out as though it were not there.
- **Resize handles are dots on the corners**, shown on hover. The old
  hatched squares were ten units a side, as big as the smallest entry, so
  an empty box was four grips with no middle left to drag or click.
- **Tags, References and the new Legend are three drawers down the left
  edge**, each with its own third of the height, so any of them can be open
  at once and none moves or covers another. The tabs are the same length and
  stand still open or shut; a long list scrolls inside its drawer with a
  visible bar. Escape shuts every open drawer.
- **The Legend** lists the marks that are actually on the chart (kinds of
  entry, border styles, the four drawing tags, connector styles, citations),
  each drawn as it appears. What a mark means is written beside it and kept
  in `SETTINGS.legend`; the program's own meanings (a remark, a merge, the
  drawing tags, a citation) are offered until replaced.
- **Everything but a caption turns in quarters**, by a ⟳ button at the end
  of the style bar (for a picture, in its own menu): each press is a quarter
  clockwise, about the entry's own middle. The whole drawing turns — box,
  words, card bands, portrait, picture, scenery and ground — and the box the
  chart reasons with is the turned one, so connectors, grips and badges meet
  it as drawn. Captions still turn freely by their own handle.
- **A hand route that cannot be drawn cleanly is not drawn.** A bend that
  only a line through one of its own entries, or one doubling back on
  itself, could reach now gives way to the automatic route
  (`handRouteBroken`). A sweep of every side pair against a grid of bends
  found 1,542 such routes out of 14,880; it finds none now.
- **A lineage into a merge no longer makes an S.** One leaving its entry
  along the bar's own direction landed level with its port instead of where
  its run-out ended, and had to jog to get there.
- **The field for writing on an entry opens the entry's size**, at any
  zoom, instead of a wide slab with a floor of its own, and grows with the
  entry as the words do. On a turned entry it is turned with it.
- **Unsaved work survives a power cut.** A moment after each edit the
  unsaved chart is kept in this browser (IndexedDB). The next time the page
  opens it offers the copy back, Restore or Discard, and puts nothing back
  unasked. A Save, or undoing back to what was saved, removes it.

### Words a pixel from their border

- **Every box that holds words stands one pixel off their ink, on every
  side**: entries, callouts, a connector note's plate and a portrait's card.
  The ink is measured, not the font's line box (`inkBoxOf` in
  `05-render-text.js`): each run's glyphs in its own face and size, plus the
  underlines and stickers drawn beside them, so a rule under a word with no
  descenders, a reading over a word and a glyph set larger all move the
  border. Words are centred on their ink across as well as down.
- **The pixel is from the inside of the border that is drawn**
  (`textInsetFor`): half a plain stroke, or a ripple's swing inward. A border style therefore changes an entry's size by
  that much and no more. Cards and loose captions keep their old padding.
- **And across the corners.** A rounded corner is now no rounder than keeps
  that pixel diagonally too (`inkCornerR`): the radius of the innermost line
  is at most its half-stroke plus the pixel, so the corner gives way rather
  than the box growing. A connector note's plate and a portrait's card follow
  the same rule.
- **A box closed onto its words keeps its middle where it was placed**, not
  its top, so entries of a row stay level whatever letters are in them.
- **A connector note sits on the ordinary baseline.** It was set on its
  middle, which drew an underline in a note through the words.

- **A text field closes on its words the same way**: the frame it shows when
  pointed at or selected stands a pixel off the ink, with a corner no
  rounder than that pixel allows.
- **The ink is measured to a sixty-fourth of a pixel, the same on every
  screen.** Chromium rounds a string's ink box out to whole pixels at the
  screen's density, so an "a" came out 7×6 on one screen and 7×8 on a
  sharper one against a true 6.1×6.5. Runs are now measured sixty-four
  times larger and scaled back (`INK_SCALE`).
- **A border that takes more room grows the box about its middle.** Switching
  to wavy added all the extra width on the right, from the box's
  top-left corner; the stored position is now the left edge of the box a
  plain border would draw, and the border's extra is taken off both sides.
  Longer words still grow a box to the right of where it was put.

### Tags and references: two tabs

- **The Management button and panel are gone.** Tags and references each
  have a tab at the left edge of the chart. A tab opens and shuts on its own;
  an open one takes its share of the edge's height and never lies over the
  other tab, open or shut. Each has its own search box and its own +; the
  references can now be searched, by what they say, by link, or by number.

### A grid the size of a letter

- **The grid step is the smallest box that holds words**: an entry with
  square corners and a lowercase "a" in the default face — 10.07 rather
  than 10. Charts already drawn keep their positions; an entry lands on the
  new step the next time it is moved.
- **An empty callout, pinned to a line or not, is one grid step square**, and
  a new one is centred where it was asked for.

### Making an entry

- **The zoom buttons are gone, and a round + stands in their corner.** The
  wheel and two fingers still zoom. Pointing at the + turns the plus once
  and stands the five styles up above it; leaving turns it back. Picking a
  style puts an empty entry of that style on the clear ground nearest the
  middle of the view, selected, with the caret in it if it holds words. On
  a phone a tap does what pointing does. The Add form and its toolbar
  button are gone: everything it asked for is set on the entry itself.
- **An entry with nothing in it is one grid step square**, the same as an
  empty callout. A corner drag can take any box down to that size.
- **Square corners are the default for every entry.** Rounding them is the
  choice that is recorded (`square:false`); entries saved without a setting
  now draw square.
- **A double border is drawn as a double connector is**: the same two rails
  of equal weight and the same gutter between them, centred on the box's
  edge, rather than a thin second line drawn inside the first. The two
  share one pair of numbers (`DOUBLE_BAND_W`, `DOUBLE_GAP_W`). Being wider
  than a plain border, it grows the entry about its middle.
- **A reference is made the way a tag is.** The + on the References tab
  puts an empty row at the foot of the list with the caret in it; Enter
  keeps it, Escape or a click elsewhere keeps nothing. The dialog is gone.
- **About says only what a reader needs**, in five short paragraphs, with
  the version history folded away. The card is sized to the space under
  the top bar, so on a phone it no longer runs up beneath the two-row bar
  and takes its close button with it.

### Bends by hand

- **A bend placed between an entry and its run-out no longer hooks.** The
  last leg came at the stub from the box side and turned straight back down
  into the port; it now reaches the stub from the side at the stub's own
  level, and a bend lying on the run-out itself is taken as its end. The
  same holds at the source.

### Found on the way

- **Escape shuts the sticker library and the File menu**, as it shuts
  About. It walked past both to deselecting the chart, which went unseen
  because opening the Add form happened to close them.

- **Where a rippled border stands is read along its side's own normal**, not
  from the middle of the box, which under-read it by up to half on short
  boxes and set connectors short of the wave.
- **A finger on a small entry carries it** rather than being handed by the
  browser to the nearest border strip.
- **A connector no longer re-shapes itself on a tie decided by rounding.**
  Two candidate routes of equal length and turns were compared to the last
  bit, so an entry dropped at certain heights moved its connector's crossbar
  under a callout and the callout's anchor with it. A tie now goes to the
  shape offered first, as the order intends.

## 0.11.0 — "In the hand" — 2026-10-06

### A phone

- **A finger is read as a mouse** (`38-touch.js`). The chart's forty-odd
  mouse gestures are left exactly as they were; touches on the canvas are
  turned into the mousedown / mousemove / mouseup / click / dblclick those
  gestures already listen for, so every drag behaves on glass as it does on a
  desk. The press is sent late — only once the finger moves or lifts — so a
  pinch never starts by picking up what its first finger landed on.
- **A reader's drag is always a pan.** Under a mouse a reader's drag that
  starts on an entry does nothing; under a finger that is most of a zoomed-in
  screen, so in read-only every one-finger drag on the chart pans.
- **A touch that outlives its element still ends.** Touch events go to the
  element the finger came down on even after a redraw has replaced it, where
  they no longer reach `document`; the element is listened to directly for the
  touch's lifetime, and a gesture whose end never arrived is closed by the next
  touch rather than read as a second finger forever.
- **A hold is the modifier key.** Still for `TOUCH_HOLD` (420 ms) and then
  moved: Shift off the entries (the selection box, a bend kept to its steps),
  Ctrl on an entry (carried free of the grid). A held tap on an entry is a
  Ctrl-click. Tag and reference rows in Management, and pictures in a note,
  are picked up only after a hold, so a moving finger still scrolls.
- **Two fingers pan and zoom about their midpoint.** The old pinch scaled
  about the chart's corner and the old one-finger pan took over wherever the
  finger landed, an entry included; both are gone from `18-canvas-gestures.js`.
- **Hover-only handles are shown on the tapped or selected entry** once the
  page has been touched (`body.touch-input`): connector bands, corner grips,
  the rotate arrow, and the grip that sizes a picture in a note.
- **The style bar reaches a finger.** It opens on `mouseover` and a press
  closes it, so the touch bridge sends over/out as well as enter/leave, and a
  tap ends by arriving on what it tapped once more, which leaves the bar
  standing. The bar is kept inside the right edge of the screen as well as
  the left.
- **Narrow screens** (`max-width: 720px`): the top bar is two rows — wordmark
  and search, then the buttons and Save — instead of one row that ran off the
  phone; the entry counts and the coordinate readout are hidden; Management
  takes the whole screen; the entry drawer is a bottom sheet; the zoom buttons
  are larger. `src/index.html` gets the viewport tag the built page already had.
- **Tests**: a new scenario, "a phone", drives a 390×844 touch context with
  raw touch points — tap, carry, pan, pinch, hold-to-select, hold-tap,
  connector from a band, double tap — and checks that the bar fits.

### Looks where they are picked

- **The rings of a rippled entry run parallel on every side**
  (`pocketOutline(x, y, w, h, grow)` in `06-edge-geometry.js`). Each ring
  was a ripple of its own, stretched to its own perimeter and started at
  its own top-left corner, so the rings agreed there and drifted apart
  from it. An outer ring is now the innermost ring's ripple moved `grow`
  straight out, turning its corners on a radius `grow` larger; the
  connector-end query and the grab strips read the same points.
- **The border style and the corners are on a bar over the thing**
  (`37-style-bar.js`, a new part): hovering an entry or a callout shows
  the six border styles and the two corners; hovering a connector's note
  shows a frame on or off and its corners. They are gone from the entry
  drawer, which carries `opts.border` and `opts.square` through untouched.
- **A callout's corners and a note's corners are their own.** A
  connector's `square` squares its elbows only; `hasSquareCorners` no
  longer asks a pinned callout's connector, and a note has `noteSquare`.
- **A note's frame is optional** (`noteFrame:false`, `.edge-note-plate.bare`).
- **A portrait's corners square its card** (`bioCardSquare`).
- **A callout slid round a bend keeps to the same hand of its line**
  (`cardBesideLine` in `11-edge-notes.js`): the card's place is held in
  the frame of the leg the dot is on — along, which side, and the
  clearance from its own edge — instead of as a fixed offset on the page.

## 0.10.0 — "A site of its own" — 2026-10-05

### One page for everybody

- **One build.** `build.py` writes `dist/nexus.html`, a whole document, and
  nothing else; `nexus-share.html`, `nexus-standalone.html` and
  `nexus-share-standalone.html` are gone, and a build removes any left in
  `dist/`. The `@@SHARE:READONLY@@` marker and `editableCopyOf` went with them.
- **Who may edit is decided when the page opens.** On `SITE_ORIGINS` the page
  is a reader (`if(ON_SITE) markReadOnly(false)` in `22-file-comments.js`)
  until the write service confirms the owner, and `markEditable` lets them in.
  Everywhere else it is its holder's own copy, as before. A chart kept in
  localStorage is never restored on the site.
- **Owner sign-in and Save on the site** (`36-site-owner.js`): sign-in through
  GitHub in a popup, so unsaved work survives it; Save posts the regions to
  the service, which commits them to `src/data.js` on `main`. `DATA_SHA`, the
  git id of the `data.js` the page was built from, is the base a save must
  stand on.
- **The write service** (`worker/`, Cloudflare Workers): `/login`,
  `/callback`, `/me`, `/save`. Sealed stateless sessions, an `OWNERS`
  allow-list, sessions handed only to `ALLOWED_ORIGINS`, commits made with the
  owner's own GitHub App token as a fast-forward only. Deployed from CI when
  the repository has Cloudflare secrets.
- **Checks**: `tests/worker.js` (29 checks, most of them refusals); the
  suite's "the copy the public site is" became "the page on the published
  site" (25 checks, driven at the real address); `build_guard` pins the one
  file, the `DATA_SHA` it carries, and the removal of the old ones.

### Corners, ripples and merges

- **A headless connector on an outer rippled ring stops inside that ring's
  stroke across its whole width** (`openRingEnd` in `07-router-ortho.js`).
  It was stopped by its middle, and where the ripple slopes under it the
  low corner of its square end came out into the gap between the rings.
- **A ring cap is cut to outside the ring's stroke, not its centre line**
  (`ringCapClipId` in `12-ports-draw.js` is a mask now). On a ripple the
  clip let the cap paint over half of the inner border wherever the wave
  sloped, which read as the connector coming through it.
- **A wavy border no longer makes the entry wider.** The extra 2.5px of
  padding it took per side (`inkPad` in `13-render-nodes.js`) belonged to
  an older, deeper ripple; the current one leaves the ordinary padding
  nearly five pixels clear.
- **Square corners**, as a choice beside the border style for an entry
  (`opts.square`) and as a *Corners* row for a connector (`square` in its
  style). A connector's choice squares its elbows, its note plate and every
  callout hanging off it, the way a callout already takes its ink. A wavy
  border and a sinusoid keep their rounded corners whatever the setting
  says, and the panels grey the choice for them.
- **A lineage that is pushed takes its whole merge with it**
  (`mergeStructureOf` in `18-canvas-gestures.js`): every lineage and the
  amalgam move by the same push, and an amalgam carried up into its own
  lineages pushes them as a row. Carrying a lineage into a sibling still
  pushes only that sibling.
- **A merge's bar gives way in whole grid steps from where it rests, and
  only when the merged arrow is out of room** (`amalgamGeometry`). It used
  to be put exactly `AMALGAM_GAP` in front of the entry, so the first step
  that crossed that floor nudged it by the remainder — two or three pixels
  — before it began travelling with the entry. `AMALGAM_GAP` 24 → 18, what
  the head, the bead and a sliver of shaft need.

- **Refusals in the Management panel are said again.** `setLegendStatus`
  and `setRefsStatus` wrote into status lines the page no longer has, so a
  taken tag or category name, an unsafe reference link and a citation
  with nothing to cite were refused in silence. They go to the top-bar
  status now; confirmations stay silent, as the panel was meant to be.
- **A bad link typed over a good one keeps the good one.** Editing a
  reference wrote `url:''` over it whenever the new address was refused.
- **Removed what nothing reaches**: the callout popover (nothing had opened
  it since a click stopped doing so) with its Escape and Delete branches,
  the hidden `refsToggle` button and its handler, and fifteen stylesheet
  rules for classes and ids no markup carries any more.
- **Merges carry their hand-set bends when pushed** (`team.bends` in
  `pushCandidates`, carried in `pushBlockers`): a connector with both ends
  in the pushed merge travels with it, as a dragged group's already did.
- **Colours are hex wherever they are read** (`HEX_RE`, `isHexColor`,
  `hexColors` in `01-store.js`): an entry's border and background colours,
  a connector's colour, note ground and gradient, and the citation colour.
  A non-hex value is treated as absent. Escaping kept a colour inside its
  attribute but not inside its declaration — `red;background:url(…)` was
  still a request. The seven copies of the pattern are one.
- **Corners in the new-entry form** (`addNodeCorners`), greyed as in the
  entry panel; and the entry panel greys them on a callout pinned to a
  connector, where the connector decides.
- **The new-entry form's background ⟲ empties the field.** It was drawn and
  never wired.
- **Removed** 37 `typeof f === 'function'` guards around functions that are
  declarations in the one script, hoisted and therefore always defined, and
  seven `id`s nothing reads.

## 0.9.31 — "A card with four bands" — 2026-09-18

- **Heads under the entry** (`arrowLayerFor` in `12-ports-draw.js`): only
  `outside > 0` — an inner ring — puts a head in `arrowLayer`, and only
  those are clipped to the outline (`14-edges-draw.js`).
- **`MIN_SIDE_GAP` 52 → 26**, measured (`07-router-ortho.js`), and
  `PUSH_MIN_GAP = MIN_SIDE_GAP` (`18-canvas-gestures.js`). `pushCandidates`
  skips a merged lineage only when the PARENT is the one being carried, so
  a merge pushes its parents and they do not push it.
- **`noWrap` is `!isCalloutShape`** (`13-render-nodes.js`): an entry's text
  breaks only where the author broke it. A card closes on its ink by
  growing as well as shrinking, between `CARD_MINW` and `CARD_MAXW`.
- **`inkPad`** — `NODE_PAD_X + POCKET_AMP + 1` on a rippled entry — is what
  the width, the fit, the ink-close and the clip are all measured with.
- **A text edit drops `opts.size`** (`30-node-editor.js`, `29-editors.js`).
- **The double click**: closes `#detail` before it opens anything, and on a
  card's picture band opens the picture (`openCardImageEdit`,
  `overCardPicture`, `cardImgEditId` in `13-render-nodes.js`;
  `beginCardImageResize` in `18-canvas-gestures.js`). `opts.cardImgW` joins
  `opts.cardImgH`; the band-height slider is gone from `index.html`.
- **A hand-sized card's picture takes the slack**: `cardImgB` is
  `h - (head + medium + body)` when the card carries a hand-set size and
  the picture no depth of its own.
- **The medium band**: `opts.medium`, `CARD_MEDIUM_SCALE`, `.card-medium`,
  a field in the entry panel, and the card switch moved to the top of it.
- **Checks**: a new scenario, "a picture with corners of its own, and words
  that keep their line" (nine checks). The two head-layer checks and the
  wrap checks now say the opposite of what they said, and the one check
  that reads the whole chart restores the pristine chart first — it was
  reading whatever the scenario before it had left on the page.

## 0.9.30 — "Fastened ends" — 2026-09-18

- **Ports do not move** (`06-edge-geometry.js`, `09-bends-ports.js`):
  `portSlack` returns 0 and the alignment pass is deleted outright —
  `alignFacingPorts`, `portAlignMax`, `PORT_ALIGN_CEILING`, `PORT_SQUEEZE`,
  `PORT_NUDGE_MAX`, `nudgePortAlong`, `movePortAlong` and `wavyDropAt` with
  them. An end is fastened where the spacing put it.
- **The ring cap redraws `drawD`, not `d`** (`14-edges-draw.js`): the path
  as drawn, with the arrowheads' trim already in it.
- **A head meets a rippled border at its own point** (`07-router-ortho.js`):
  `sinkEnds` sends a headed end to `drop`, the same offset a headless one
  uses, and `wavyHeadDrop`/`BORDER_HALF_W` are gone. The head is clipped to
  the entry's outline (`outsideClipId`), which is what keeps it out of the
  box.
- **No carrying another entry while one is open** (`18-canvas-gestures.js`):
  `beginNodeDrag` returns early for an entry that is neither the selection
  nor part of a multi-selection while `body.entry-open` is set. The press
  still selects.
- **The push is for entries in the way** (`18-canvas-gestures.js`):
  `pushBlockers` requires an overlap on one axis and measures the gap on
  the other, instead of growing the carried box on all four sides; and
  `PUSH_MIN_GAP` is `MIN_SIDE_GAP`, the router's own threshold for a pair
  of facing sides.
- **Reverted**: the merged stem settling onto a landing (`15-amalgam.js`).
- **Checks**: the two "the ports take up a small offset" checks now say the
  opposite and are named for it; `a port stands where the spacing put it`,
  `an arrowhead meets a rippled border at its own point`, `another entry
  cannot be carried while one is open` and `both ends sit exactly on their
  ports when the drag is over` are new.

## 0.9.29 — "Room to be a line" — 2026-09-18

- **A ring cap is the connector, not a stub** (`drawRingCap`, `ringCapClipId`,
  `ringOutlinePath` in `12-ports-draw.js`): the edge's own `d` is drawn a
  second time into `arrowLayer`, clipped to an annulus between the ring it
  meets and the outside of the entry. The call sites in `14-edges-draw.js`
  and `15-amalgam.js` pass the drawn path; `ringCapClips` is cleared beside
  `outsideClips`.
- **`portSlack` gives a shared side nothing** (`06-edge-geometry.js`): the
  0.9.28 loan of `span/2 * 0.45` to a crowded side is what made connectors
  slide along both entries during a drag and swallowed the knees a merge's
  neighbour needs.
- **The merged stem settles on a landing** (`15-amalgam.js`): where the
  entry stands within a quarter of the ground between a landing and its
  neighbours, `junction` takes that landing exactly, so the stem and the
  lineage share one bead.
- **`.node-resize` and `.node-rotate` join the `body.entry-open` inert set**
  (`src/style.css`), and `closeEdgePopover` repaints the selection
  highlight (`33-leader.js`) — without it the close wiped `dim` off every
  connector and the same click opened the one under it.
- **Card pictures are fitted, not cropped** (`02-model.js`,
  `13-render-nodes.js`, `23-quick-edit.js`, `28-media-ui.js`,
  `29-editors.js`, `src/index.html`): `imageAspect` probes a picture once
  and remembers it, the band takes `w × ratio` clamped to
  `CARD_IMG_MINH`/`CARD_IMG_MAXH`, and `cardCrop` / `cardImgH` are the two
  answers a card can give. The picture and the rules are drawn a `bleed`
  past the box and clipped to `cardclip-`, which seals a rippled card.
- **A drag pushes what it runs into** (`18-canvas-gestures.js`):
  `pushCandidates` gathers the entries joined to the carried ones,
  `pushBlockers` shoves them out to `PUSH_MIN_GAP` (`STUB*2 +
  EDGE_CORNER_R*2 + 4` — measured: at 51 the router draws a U, at 52 the
  plain step), ratcheting so nothing springs back, and the shove is saved
  and undone with the move.
- **Named checks**: a new scenario, "handles that step back, a picture kept
  whole, and room to be a line" — nine checks over all six.

## 0.9.28 — "One border, asked once" — 2026-09-18

- **The border query reads the drawing** (`waveOffsetPoints`, `pocketOutline`):
  the offsets are taken from the points the wave is drawn from and looked up
  by position along the side, not from a second copy of the wave's arithmetic
  and an assumed corner length. `borderProfileOf` is the one table every
  archetype answers from — a ripple (the port stays, the drawn end moves) or
  a structural offset (the port moves), with `amp` for how far a ripple swings.
- **Smoother waves**: `smoothPath` (Catmull-Rom cubics) replaces the polyline;
  `POCKET_WAVELEN` 10, `EDGE_WAVE_LEN` 14, `WAVE_STEP_DIV` 6.
- **`sinkEnds`** puts a headless end at `drop − bite` (`POCKET_BITE` on ring 0,
  `POCKET_UNDERLAP` outside it) instead of the deepest possible ripple;
  **`pathFromPorts` routes at head clearance always**, so an arrowhead never
  changes a route.
- **Port alignment** (`portAlignMax`, `portSlack`): the limit is the two ports'
  own slack plus `PORT_SQUEEZE` (ceiling 64); a shared side gives three tenths
  of the gap to a neighbour rather than nothing.
- **Card layout**: the picture band exists only with a picture (`cardImgH`), no
  placeholder slot; the outline follows the border style (`cardShape`, rippled
  cards included) and clips the picture; chips top-left and the link badge
  top-right as on any entry; `portOnSide` spreads side ports over the whole
  side (the `cardTop` skip is gone); the picture field is synced after the card
  switch is set, and `newImage` is kept for a card.
- **Language tabs** are chips in the Tags field's clothes (`makeLangTabRow`,
  `collectLangTabs`, `syncLangTabTexts`); a named tab with no words yet is a tab.
- **Removed**: the entry panel's two lineage lists (`#detailParents`,
  `#detailChildren`, `.conn-row` and friends).
- **Focus**: `body.entry-open` turns off pointer events for another entry's
  `.ref-mark`, `.lang-chips` and `.node-link`.

## 0.9.27 — "What belongs to what" — 2026-09-18

- **Merged lineages are centred** (`resolvePorts`): an amalgam member takes the
  middle of its parent's side; ordinary connectors on that side take the slots
  furthest from the middle. `drawAmalgam` no longer spends port slack chasing a
  landing — the landing follows the centred port.
- **No hand bends on a merged lineage**: ignored by `drawAmalgam`, no handles
  from `drawBendHandles`, `styleBendsClear` greyed. The stored points survive.
- **Amalgam drag clamp** (`amalgamBarClamp`): clearance is
  `AMALGAM_GAP + AMALGAM_APPROACH` rather than `+ AMALGAM_LEAD`; the wall never
  pushes an entry past where it already stood, and shifts compose with the
  clamps above instead of doubling them.
- **Bent routes keep out of their own two entries** (`ownEndBoxes`, `legVia`):
  the L turns the other way round where it can, otherwise a Z on a lane taken
  from the box's own edge (`BEND_DODGE`). `usableHandBends` drops a bend inside
  either entry.
- **Sides follow a bend that is behind them** (`sideAheadOf`, `sideFacing`):
  the automatic guess is kept while the bend is in front of it, so a bent
  connector is stable as its entries are pulled apart.
- **Idle bends** (`routeWithBends`, `dropIdleBends`): a bend is idle when the
  connector drawn without it is the line already drawn — not when the route
  happens to pass straight through it.
- **A portrait is never wavy** (`isWavyBorder`, `WAVY_BORDER_SHAPES`), and a
  port on a rim carries how far it stands inside the box (`sunk`), which
  `stubLength` adds to the run-out.
- **Focus rules**: `liveRefMark` (citations of other entries inert, the click
  swallowed so a citation does not open its entry), language chips and link
  badges inert on other entries, `GROUND_PARTS` dimmed by
  `paintSelectionHighlight`, `syncTagLiveliness` performs only for the
  selected entry.
- **Panel**: the language rows' `mini-toolbar` removed (with
  `LANG_TAB_TOOLBARS` and `langTabActiveSurface`); a tab switch repaints the
  selection wash; `LINK_BADGE_R` 5.5 and the badge raised above the edge
  handles; the "Derives from" / "Leads to" headings dropped.

## 0.9.26 — "Remarks that ride their legs" — 2026-09-17

- **Leg-relative anchors** (`settleAnchor`, `legPlace`, `routeLegs`): callouts
  and notes keep their share of the leg they are on; snapped places are stored
  as `noteSnap` / `leader.snap` (`'mid'`, `'leg:N'`) and followed live.
  `noteAt` and `noteSnap` are now serialised (`noteAt` was lost on save).
- **Arrowheads on rippled borders** (`wavyHeadDrop`): the head is lowered onto
  the stroked wave so it touches and never crosses it.
- **Waves**: half-wave 6, peak 1.6 (connectors) / lift 2.1 (pocket); runs and
  sides are filled exactly (`pocketSideLayout`), no end or corner flats,
  `WAVY_CORNER_R` 2.5.
- **Merge bar**: end parents unleashed outward; `AMALGAM_PITCH` 15; places are
  n even slots about the middle, plus the middle when n is even.
- **Ports**: a lone port takes the full offset to meet a shared one.
- **Text / clicks**: notes use the default face (Arial); no callout card or
  caption Text card on a single click.
- **Lights**: `--glint-peak` per ground and per theme; unreleased lit ruling is
  steel; dark-page lit colours drawn dark to invert bright; hub echo on the
  half-way rhythm.
- **Bends**: pruned when the bare route matches within `BEND_SAME_TOL`, the
  trial routed against the other connectors only.

## 0.9.25 — "Places to put things" — 2026-09-17

- **Dark page.** A theme button in the top bar; panels get a dark palette, the
  canvas is inverted with a half-turn of hue (pictures inverted back).
  Remembered in `localStorage` (`rhizome.theme`).
- **Connector snap places** (`connectorSnaps`): twentieths, the middle of each
  orthogonal leg, and the connector's middle, drawn distinctly; no ends. A
  dragged note rings the place it has taken; a note at 0.5 follows the middle.
- **Merge bar places** (`barPlacesFor`, `barAlignment`): Shift shows and snaps
  to the bar's middle and the points between lineages (and each lineage, for
  the amalgam). A single carried parent is leashed between its neighbours and
  inside the bar (`barLeashFor`). Two selected parents get a swap button.
- **Centre alignment fixed.** Shift guides are weighed at the pointer rather
  than at the grid-snapped position; connector offers allow for the frame-old
  routes (`drawnOff`).
- **No half-unit kinks**: lattice routes keep their true end coordinates, and
  `levelSlivers` levels runs ≤1 unit out of true.
- **Redundant bends pruned on entry drop** (`pruneHandBends`).
- **Grounds**: unreleased uses the weave's stroke and a softer glare; both
  grounds are drawn inside a group translated to the entry; running
  animations are not re-sought (`syncTagLiveliness`), and a short grace
  (`LIVELY_GRACE`) survives the rebuild on drop.
- **Pickers no longer close the in-node field** (`NODE_EDITOR_SATELLITES`).
- **Wavy style**: half-sine squiggles (`WAVE_CTRL`), `POCKET_WAVELEN` 4.5,
  `EDGE_WAVE_LEN` 4.5, `EDGE_WAVE_PEAK` 1.9.

## 0.9.24 — "Nothing moves that was not touched" — 2026-09-17

- **Sliding one lineage of a merge leaves the others where they land.**
  Crowded landings were spread and then the whole row was shifted back onto
  its mean, so a carried parent coming near a neighbour made every drop on
  the bar step sideways, callouts included. Only lineages that actually crowd
  each other are spread now (`spreadLandings`), and the one in the hand gives
  way.
- **A connector's note stays where it was put.** It is kept as a point, as a
  callout's anchor is, instead of a fraction that slid whenever the route
  changed length. It no longer dodges entries: the test used the widest plate
  a note can have, so short notes stepped away from boxes they did not touch
  and flipped sides.
- **A bend under a grid step off its port's run is drawn on that run**
  (`BEND_ABSORB`), so a moved port no longer leaves a knee that does not
  meet; a bend that bends nothing is dropped on release (`dropIdleBends`) —
  0.9.22 claimed this and the code did not do it.
- **A group carries the bends of connectors it holds whole.**
- **Undo undoes a drag.** Bend, note and group drags change the chart live and
  now snapshot on their first frame (`applyEdit(mutate, before)`); a duplicate
  of the top of the undo stack is not pushed.
- **Smaller things.** Only the callout dot being slid is lifted; a drag no
  longer shows a switched-off grid; a dimmed connector's panel does not open
  over a selection (the click deselects); a local multiverse's sheets are half
  a turn apart (the stagger was milliseconds read as seconds); the unreleased
  ground uses the weave's 13-unit step and a pale glare; underlines and inline
  stickers share their label's clip.

## 0.9.23 — "One place to write" — 2026-09-15

- **The Label box is gone from an entry's settings.** An entry's words are
  written *on* the entry: double-click it and the field opens where the text
  is drawn, in the entry's own face, size and ink. Keeping a second copy of
  them in a drawer at the other side of the screen meant two places to type
  one sentence, joined by a live preview whose only job was to connect them —
  and the copy further from the drawing was the one being typed in.
  Everything an entry has that is *not* its words is still in the drawer.
- **Nothing was lost with it.** The floating toolbar over the field is not a
  smaller version of the box's — it is the same one. Every `.mini-toolbar` on
  the page is fitted out by one pass (`wireStickerButtons`): face, size, the
  rule and the strike with their kind between them, the sticker and the
  citation. The field on the entry has always been on that list. Twelve
  controls, the same twelve; measured, not assumed.
- **Four controls nobody could reach went with it.** An entry's own face and
  size were a hidden `<select>`/`<input>` pair beside the Label box and a
  second hidden pair mirroring them in the language rows. None of the four
  was ever shown, so the drawer was reading its own unreachable values back
  on every commit — which is the only reason `font` and `fontSize` survived
  an edit at all. They are carried through now, which is what was meant.
  - `linkMirroredControl` and `syncFontMirrors` went with them: nothing else
    on the page has a control that exists twice.
- **A picture says so where the reader is pointing.** The drawer answered
  "this archetype has no words" by greying out its Label row; the field
  answers it by not opening.
- `openLabelEditor` is `openEntrySettings`: with no Label box to put a cursor
  in, what the function still does is select the entry and open its settings.
- Five new checks in section 65, and ~50 test references moved from the
  drawer's box to the field that replaced it.

## 0.9.22 — "A remark that rides where you put it" — 2026-09-15

- **A connector's note is started from its panel and slides along the line.**
  Its words go on the plate, which left a connector with no note with nothing
  to double-click — and so no way to write a first one. **Add a note** puts an
  empty plate on the middle of the line with the caret in it; nothing typed
  means no note. Drag the plate to move it along, `Shift` to aim at the places
  a remark usually wants (the same ones a callout's anchor is offered).
  - `noteAt` is carried through the style panel now, so a note slid to one end
    no longer jumps back to the middle when its connector is recoloured.
- **The field breaks the text where the thing under it breaks it.** An entry's
  label is drawn on one line and allowed to run past the box; the field
  wrapped it at its own border, so what you typed and what you got were two
  different shapes. It keeps the breaks that are in the text, invents none,
  and grows both ways from the entry's middle. A portrait's card and a
  connector's plate do wrap, and the field goes on wrapping at their width.
- **A portrait's card stays open while its words are being written.** The card
  is SVG and the field is HTML over the top, so moving between them *leaves*
  the card as far as the DOM is concerned — and leaving it is what closed it.
- **A lineage cannot be carried through its own merge bar.** The bar hangs a
  fixed clearance short of the nearest parent and may not be pushed inside the
  entry it feeds, so a parent dragged far enough walked through it and came
  back round the outside. It stops where the bar would.
- **A bend dropped back where it came from restores the route.** A bend steps
  by the grid and the run it came out of does not, so it landed a few units
  off the line and the route gained a three-pixel step. Within half a grid
  step the run wins; a bend that bends nothing is taken out.
- **The unreleased ground is a close grid**, square to the page and dark
  enough for the light crossing it to brighten something.
- **A hub's echoes are all the same echo.** Each ring grew from a little under
  its own size to its own size, so what left the entry was a small wave, a
  middling one and a large one in turn. They now cover the same ground, one
  after another. A local multiverse's sheets overlap properly for the same
  reason: the next is at full strength before the last has gone.
- **Typing in a language tab no longer un-hides the chart.** Every entry is
  rebuilt as you type and what is hidden is a class put on afterwards, which
  this one preview forgot to restore.
- **A tab's words are written on the entry.** Switch an entry to a tab,
  double-click it, and the field opens on *that* tab and writes back to it,
  leaving the label and the other tabs alone.
- The callout's panel has lost the line of prose explaining the gesture.
- Eight new checks in section 64; the unreleased-ground check now tests the
  ruling's *properties* rather than the hex it happened to be.

## 0.9.21 — "One program, thirty-five files" — 2026-09-14

The program is written in 35 files instead of one of eighteen thousand lines.
**Nothing about it changed.**

- **A split, not a rewrite.** The page is still one scope; `build.py` assembles
  it by writing `src/app/*.js` out one after another in the order `APP_PARTS`
  declares. The proof is mechanical rather than argued: the file the build
  produces is byte for byte the file it produced before the split.
  - `src/index.html` fetches the same parts in the same order, joins them, and
    runs the result as **one** script — not as a `<script>` each. That is not a
    detail: a function declaration hoists over the script it is written in, and
    this program calls in every direction, so as separate scripts start-up
    reaches for hundreds of names whose part has not run yet. There is no order
    that fixes it, because the call graph has cycles — which is also the honest
    reason this is not, and cannot cheaply be, a module system.
- **Deliberately not a module system.** Drawing, routing and editing call one
  another in every direction; one scope is what a call graph with cycles in it
  actually is. Modules would also need a bundler, and a bundler would destroy
  the `@@EDIT@@` markers the chart saves itself through — so the page could no
  longer save itself, which is the one thing it must be able to do. What was
  wanted was a file you can hold in your head; that is what this is.
- **Three refusals guard the order**, because a part left out of an assembled
  program does not fail loudly — it fails as a function that is simply not
  there:
  - a part `APP_PARTS` names and `src/app/` does not have;
  - a part `src/app/` has and `APP_PARTS` does not name;
  - `index.html` running them in a different order, or leaving one out.
- **The linter runs against the assembled program**, not the parts: "nothing
  defines this name" and "nothing reads this name" have no answer about a part
  on its own. `tools/lint.py` assembles, lints, and carries each complaint back
  to the file and line it came from — exact arithmetic, the assembly being
  nothing but concatenation. `npm run lint` runs it.
- Seven new checks in `tests/build_guard.py` cover all of the above, including
  that the built page contains the parts concatenated verbatim.

## 0.9.20 — "Nothing quiet left in it" — 2026-09-14

A release with nothing new drawn in it. Every item here is something the
program did wrongly, or expensively, or silently — and *silently* is the word
that ties them together: not one of these had a symptom anybody could have
reported.

- **Two entries can no longer share a clipping mask.** The masks holding a
  portrait's picture, a bio card and a caption inside their own outlines were
  named by replacing every character illegal in an SVG id with an underscore.
  That rule is neither reversible nor injective: `Ark 2` and `Ark.2` produced
  the same name, and two entries named in Cyrillic produced the same row of
  underscores. The second definition overwrote the first and one entry was
  clipped by the other's shape — with no warning, because a repeated id inside
  `<defs>` is legal SVG and the last one simply wins.
  - A short hash of the *original* id is now appended. The readable part is
    kept, because a definition you cannot recognise in an inspector is a
    definition you cannot debug.
- **An entry's id is checked for the one thing it cannot be.** A control
  character or a line break survives neither an attribute nor the saved file,
  and is invisible everywhere a reader would look for the mistake. Everything
  else is allowed — any script, any punctuation, quotes and brackets included.
  Restricting ids to ASCII, as one review proposed, would turn a chart whose
  entries are named in Russian into a file this program cannot open: a worse
  failure than the one it would guard against. The awkwardness of such a name
  is handled where it is actually awkward, in `cssEscape` and `defId`.
- **The chart survives the project's change of name.** Every key this page
  writes into a browser still carried `axiomNexus.*`, and one of them holds
  *the chart itself* for anyone keeping their only copy in a browser or on a
  file they host. All five are renamed, and each reads the old key first:
  - the new key is written only when it is absent, so a stale pre-rename value
    can never overwrite work done since;
  - the old key is never deleted, so an older copy of this same file still
    finds its own work;
  - chart keys are per-document, so the whole of local storage is swept once
    at boot rather than guessing at names.
  - The exported file is `rhizome-project-<date>.html`.
- **A sticker's bytes are stored once, not once per undo step.** Every edit
  takes a snapshot, and a snapshot re-encoded the sticker library and the
  media shelf as text: about a megabyte per keystroke on a modest library,
  kept sixty times over in the undo stack. Both regions are now snapshotted as
  structure — the record is copied, the base64 is not — so an unchanged image
  is *the same string object* in the history as on the page, and is compared
  by identity instead of by reading a megabyte.
  - The comparison stays exactly as exact, including for an image replaced in
    place, which is how a sticker is replaced.
  - A restore hands over copies, so a later edit cannot reach back and rewrite
    the history it was undone from.
  - An item a shallow copy cannot speak for falls back to the text form. The
    alternative — an epoch counter bumped at every write site — would be
    faster and would start lying the day somebody added a write site.
- **The build refuses to lose work quietly.** `--pull` used to skip, in
  silence, any `@@EDIT@@` region the source did not carry; skipping it reverts
  that part of the chart to the seed data in `src/data.js`.
  - A missing region now stops the build and is named. `--partial` is the one
    honest reason to go on: a source saved before that region existed.
  - A region that arrives emptied, or with most of its contents gone, stops
    the build too. `--force` says you meant it.
  - Every build reports what it carried and how many items came with it.
  - And the two files that hold the chart's contents — `src/data.js`, and the
    `dist/nexus.html` a plain rebuild carries from — are copied into
    `.backups/` before either is written over, three generations deep. The
    guards above refuse the damage they can recognise; this is for the damage
    they cannot, and three generations because a bad pull is usually noticed
    on the build after the one that made it.
- **Eleven bindings nothing read are gone**, along with a second copy of the
  function that escapes a value for a selector — the lossy one, which was the
  one being called in several places.
- **Tooling.** `package.json` (`build`, `test`, `test:src`, `test:build`,
  `lint`) and an ESLint flat config set to exactly three rules: `no-unused-vars`,
  `no-undef`, `no-redeclare`. Nothing about style; only the class of mistake a
  single-scope program of this size makes easy and no test can catch.
  `tests/build_guard.py` covers the build script's refusals, which is the one
  part of the project the browser suite cannot reach.

## 0.9.19 — "One field for every kind of text" — 2026-09-08

- **The in-node field opens on everything that IS a piece of text**: an
  entry's label, a portrait's card, a caption, a connector's note, and a
  callout. Double-click any of them and the words open where they are
  drawn, in that thing's own face and size, with the toolbar above.
  - The three panels that used to hold a second copy of those words — the
    connector's Note box, the callout's card, the caption's Text box —
    have lost them. Each keeps everything about its subject that is *not*
    the words: the note keeps its placement and its ground, the callout
    keeps its Delete, the caption keeps its face, its size and its Delete.
  - A remark on a connector still offers no colour box: it is written in
    the line's own ink. The ⟲ stays, since a face, a size, a bold or a
    rule are not the line's to decide.
- **The field and its words scale together.** The floor on its width was a
  flat 120 screen pixels while the type inside it scaled with the drawing,
  so zooming out left a wide box with a line of ants in it, several times
  the size of the entry underneath. The padding and the border scale too.
- **A portrait's grips are back on the corners of its square**, where its
  ports are and where every other entry's grips are.
  - 0.9.16 moved them onto the rim because reaching for a corner let go of
    the hover that was showing them. The cause is fixed instead: the
    square answers the pointer now, so the ports and the grips stay up
    until the pointer leaves the *box*.
  - **A double click on the circle opens the settings.** A portrait holds
    a picture; its words are on the card, and a double click there opens
    them.
  - **And the field opens on the card**, not beside it. The card's group
    also holds the stub joining it to the portrait, so measuring the group
    put the field half a card to the left of where it belonged.
- **Selecting an entry no longer redraws its border heavier.** Three
  pixels instead of the entry's own weight is a change to the drawing
  rather than a mark on it: a dashed border's dashes thicken, a double
  border's rails close up, a ripple flattens, and the box grows by most of
  a pixel on every side. The glow says "this one" instead, a little
  stronger — which is what a portrait has done since 0.9.18, and is right
  for every archetype.
- **A local multiverse's stack copies the entry's outline in every border
  style.** Only the ripple was carried across, so a dashed entry stood in
  front of a stack of solid rectangles — three boxes meant to read as one
  world seen three times, drawn three different ways.
- **A new tag that acts: `unreleased`.** It lays a cold grey comb of
  straight verticals under the entry, where `fan-fiction` lays a warm gold
  lattice — the same patch, the same fade, the same performance, a
  different ruling, because the two say the same *kind* of thing about a
  reality and belong in one visual language. An entry can carry both. The
  fan-fiction weave is set back to about half the strength 0.9.18 gave it:
  the ground has to stay the ground.
- **A line break inside formatted words no longer breaks the words.** The
  stored value was split on its newlines and each line read on its own —
  correct only while no piece of formatting spans a break, and the instant
  one does (Shift+Enter in the middle of an underlined phrase) one line
  held an opening with no end and the next an end with no opening. Neither
  parsed, so both were printed as the literal characters: the markup
  itself appearing in the text.
- **The middle of a merge's bar is a guide, not a mark.** Evenly spaced
  lineages hand the bar over at one and the same place — its middle — so
  every seam of such a merge resolved to that one point and the bar
  carried two or three beads stacked on the same pixel. The middle is
  drawn only while the entry is carried with **Shift** held, as the thing
  being lined up on; a bead is drawn there only if the colour really
  changes across it.

## 0.9.18 — "Written where it is drawn" — 2026-09-05

- **An entry's words are written on the entry.** Double-click one and a
  field opens on the entry itself — at the entry's width, in its face, its
  size and its ink, with the toolbar floating just above it. **Enter**
  settles it; so does a click anywhere else.
  - They used to be typed into the settings drawer at the other side of the
    screen, with a live preview as the only thing connecting the two —
    which is to say, with the reader watching two places at once.
  - A **portrait's** field opens on its *card*, because that is where a
    portrait's words are.
  - The drawer still holds everything an entry has that is not its words,
    and its Label field still works exactly as it did: this is a second way
    in, not a replacement for the form. A caption and a picture keep the
    card they already had, which stands beside them and carries the same
    toolbar.
- **A tag is made where it will stand.** Under the search box there is now
  a bin for the tags no category claims.
  - Press **+** → *New tag* and an empty tag shape appears in it with the
    caret already in it — the same gesture that renames a category on its
    own heading. Type the name, press **Enter**, and drag it onto whichever
    category it belongs to.
  - Nothing typed, **Escape**, or a click anywhere else, and no tag was
    made at all.
  - Dropping a tag *into* that bin is how one comes back **out** of a
    category — a gesture there was no way to make before.
  - A new category is written the same way. **Untagged** is set in italic:
    it is a bin, not a name anybody typed.
- **The Delete key has stopped dying.** Picking an entry up calls
  `preventDefault` on its mousedown — so the browser never starts selecting
  text as the entry is carried — and that also cancels the focus change the
  press would have made. So whatever field was last typed in kept the
  keyboard: click into a label, click back onto the chart, press Delete,
  and nothing happened. The chart now remembers where the last press
  landed, which is what a reader means by which of the two they are working
  in. A drop-down holding focus no longer counts as typing either, which is
  why Delete did nothing on a connector whose Path menu had just been used.
- **The scenery no longer flashes while another entry is written.** A tag's
  decorations are rebuilt on every redraw, and the renderer measures text
  as it works — a measurement resolves the new element at full strength,
  and the `.dim` class arriving a moment later was a real change that
  started a real 120ms fade. Every decoration on the chart flaring and
  sinking back on every keystroke somewhere else. Nothing about an entry's
  own box has ever faded; its scenery now behaves the same way.
- **And the drawing no longer lurches** when a portrait's card leads into
  its settings. The canvas sat in a container that could still be scrolled
  *by the browser* even though nobody could scroll it by hand, so focusing
  a field in the drawer the instant it slid in had the browser shove the
  whole chart 326 pixels sideways to "reveal" a panel that was arriving
  anyway — and slide it back as it landed.
- **The fan-fiction weave reads as gold** from across the chart rather than
  only to a reader already looking for it. Short of opaque, deliberately:
  it is the ground an entry stands on, and the entry has to stay the thing
  you read first.
- **A portrait's card is written in the entry's own ink**, and takes the
  entry's background. Every other entry writes its label in its own colour;
  this one was set in the plain body ink, so recolouring a portrait
  repainted its rim, its stub and its card's border and left the words
  inside black.
- **The bend marks come up with the connector's panel.** They were drawn at
  the end of a redraw, and opening a panel redraws nothing — nothing about
  the chart has changed — so they appeared on the first edit and were gone
  again the next time the panel was opened without one.
- **The merged connector beads every seam on its bar again.** 0.9.17
  skipped the seams where the two lineages meeting are the same colour,
  which on a chart of mostly default ink took every bead off every bar. The
  doubled dot that started all this was never a same-colour seam: it was
  the seam the junction bead is already standing on, which is what the
  clearance around the junction deals with.

## 0.9.17 — "Bent by hand" — 2026-09-05

- **A connector takes corners where you put them.** With a line's panel
  open, pale marks appear along it — one in the middle of every straight
  run. Drag one and the line bends there; drag a corner again to move it,
  double-click it to take it out, or press **Straighten** to lose them all.
  - A hand-laid corner does not stop the route being a set of right
    angles. What it changes is *which way round* the corners go, which is
    the one thing an automatic router cannot know.
  - Holding **Shift** lines a corner up with the *other connectors* and
    with nothing else. A bend has no edge of its own to match against a
    box's, and lining one up with a node's left side says nothing; what it
    can usefully be level with is the corridor another route already
    occupies, or the height a neighbouring corner sits at.
  - Corners are written into the chart with everything else and come back
    with it.
- **The guides offer two middles before two edges.** Two boxes of
  different heights are close to each other in several places at once, so
  an edge-to-edge alignment a pixel nearer always won the contest, and
  lining the two up by their middles — the alignment that makes the
  connector between them run dead straight — was unreachable. Each pairing
  now carries a small handicap: middle to middle first, then an edge to
  the matching edge, then anything else.
- **A portrait's card keeps up with the portrait.** It was redrawn when the
  resize *finished*, so growing a portrait left the card beside where the
  rim used to be for the whole of the drag.
  - **Which side it hangs on is a choice**: left, right, or left to the
    chart, which puts it on whichever side has room.
  - **Every connector into a portrait finishes on the circle.** The ports
    were taken from the square the circle is inscribed in — the same point
    for one line, three different gaps for three. The more lines a
    portrait had, the wider the wedge of daylight between them and its rim.
  - **Picking a portrait out no longer thickens its rim.** The border is a
    property now; a selection that quietly redraws it two pixels heavier
    reads as a size change.
- **Decorations no longer blink while you type.** A tag's scenery lives in
  layers that are cleared and rebuilt whenever anything on the chart is
  redrawn — and typing in an entry's settings redraws it on every
  keystroke — so a CSS animation on a brand-new element started at its
  first frame: an echo half-way out jumped back to the box, a sheet
  half-way across vanished and set off again. Each performance now
  remembers when it began, and a decoration rebuilt part-way through is
  given a negative delay of exactly how far through it was.
- **The merged connector beads only where the colour actually changes.**
  Three lineages of one colour make one plain bar, not a bar with two dots
  on it marking nothing.
- **A merge's entry cannot be carried off the end of its own bar.** The
  leash that used to *pull* it back towards its lineages is still gone — a
  position written into the chart is honoured exactly — but the hand is
  held to the length of the bar, because past its end there is no bar for
  the stem to leave from.

## 0.9.16 — "Properties, not archetypes" — 2026-09-04

- **Two archetypes have become properties.** A "mirror reality" was an
  entry filled with its own border colour; a "pocket reality" was an entry
  whose border rippled. Both are claims about how an entry *looks*,
  standing where a claim about what it *is* belongs — and each of them shut
  out every other archetype for the sake of one visual trait.
  - **Background.** One colour fills the box; two or more make a gradient
    across it. It reaches every box the chart draws: an entry, a card, a
    portrait circle, an amalgam, a comment card. A connector's note plate
    has a background of its own in the connector's panel — its *ink* is the
    line's and is not the reader's to set, but what it is written on is.
  - **Border style.** The same six the connectors have always offered:
    solid, dashed, dotted, dash-dotted, double, and wavy — the wavy one
    being the pocket border in every particular, same wavelength, same
    amplitude, same phase grid, same ports, same clipping of the arrowheads
    that meet it.
  - **Charts written with the old archetypes open unchanged**: a mirror
    becomes an entry with its border colour as its background, a pocket
    becomes an entry with a wavy border, and both draw exactly what they
    drew. A label that would be lost against its own ground takes the plain
    contrasting ink, which is what makes the migrated mirror come out
    right.
- **The five remaining archetypes are chosen by their pictures.** The Add
  form shows them: a box, a portrait circle, two lineages merging into a
  box, a box with a T in it, a box with a picture in it. Every one of them
  is a *shape*, which is the one thing a drop-down of words cannot say.
- **A caption is turned by a handle on the caption.** A round arrow stands
  off its top-left corner, where the corner grips stand off theirs. Aiming
  by eye at one end of the screen while a number changed at the other was
  never the way to set an angle. Shift steps in eighths of a turn; a
  double-click puts it back level. The slider is gone from the caption's
  card.
- **A tag category is renamed where it stands** — double-click the name,
  type over it, Enter to keep it, Escape to put it back. It used to open a
  modal with one field in it.
- **An amalgam goes wherever it is put.** The drag was clamped so the entry
  could not leave its bar's reach — a limit that belonged to a merge whose
  bar was tied to the entry it fed, which it has not been since 0.9.15. All
  the clamp still did was stop the hand while the pointer carried on, and
  pushing further went on shortening the very stem it was meant to protect.
- **And the doubled dot on the merged connector is gone.** The junction
  bead travels along the bar with the entry, so sooner or later it lands on
  a joint — and two beads a few pixels apart, one carrying every colour and
  the other two of them, read as one mark drawn twice. The junction's is
  the larger and carries the whole gradient, so where they meet it is the
  one that stays.
- **A portrait's resize grips sit on its rim.** They are live only while
  the entry is hovered, and what answers the pointer for a circle is the
  circle — so a corner of the bounding box is outside the entry, and
  reaching for it let go of the hover that was showing it. At the default
  size the gap is small enough to cross; enlarge the portrait and it grows
  with the radius, until the grip cannot be reached at all.

## 0.9.15 — "Follow the deeper one" — 2026-09-04

- **Two ports facing the same way share one level, and it follows the
  deeper of them and stops.** The level used to be taken from the two
  *shortened* run-outs. Shortening a run-out is the right answer for two
  ports facing **each other** — a long one from both and they march past
  one another — and it means nothing for two facing the same way, which
  share a level and have no gap to fit into. So the level tracked the
  deeper port while one entry sat below the other, and the moment they
  crossed it dropped to the other port's bare minimum: a few pixels clear
  of its border. A few pixels will not pass a neighbouring box, so every
  stock shape was rejected, the lattice search took over, and the run
  leapt to wherever the search happened to put it. Drag an entry up past
  its neighbour now and the bend shrinks to one run-out and stays there,
  with only the moving entry's own leg lengthening. Swept at four-pixel
  steps across the crossing: monotone throughout, and equal to the deeper
  port plus one run-out at every step.
- **A callout swung about its anchor keeps the angle it was snapped to,
  exactly.** Its corner was rounded to a whole pixel; a port rarely sits
  on one, so the card's *centre* — which is what the leader is drawn to —
  landed up to half a pixel off, and a leader the reader had just snapped
  to ninety degrees came out at 89.9. On a merge, whose bar ports sit on
  half pixels, every snap came out wrong. It now keeps two decimals, which
  is what the release of an anchor drag already did for exactly this
  reason, and `saveNodePositions` no longer rounds it back on the drop.
- **A portrait's card no longer blinks.** The card layer is cleared and
  rebuilt whenever anything on the chart is redrawn, and a rebuilt card
  replayed its entrance animation — so a portrait keeping its card open
  flashed it at the reader on every click, every keystroke, every edit
  anywhere on the map. A card that was already up is put back up in the
  same turn, before the browser has resolved a style for the new element,
  so no transition runs; only a genuinely new card is introduced.
- **And it steps back with the portrait it belongs to.** The cards sit in
  a layer of their own that the selection's wash never reached, so
  selecting something else left a faded portrait with a card at full
  strength floating beside it, joined by a faded stub. The card reads its
  state off the drawn portrait, so the two cannot disagree.
- **A card no longer pops up while another entry is selected** — not only
  while that entry's settings are open, which was the previous rule. A
  selection has already stepped the chart back; a card appearing over that
  because the pointer crossed a portrait is the same interruption whether
  a form is open under it or not.
- **A tag's decoration performs while its entry is selected.** The rule
  was meant to be "while the reader is looking at this one", and it took
  the settings form as the sign of that — but clicking an entry already
  fades the rest of the chart around it, which is the same statement made
  louder, and the form is a second click past it.
- **Shift on the rotation slider turns in eighths of a turn**, not in
  fives. The angles a caption actually wants are level, on its side, and
  the four diagonals — the same set a leader snaps to; anything between
  them is dialled in by eye with the key up.

## 0.9.14 — "What the entry decides, and what it does not" — 2026-09-04

- **A merge has two points on its bar, not one.** The last two versions each
  got this wrong from opposite ends, because both assumed there was only
  one point and argued about where it should be.
  - The **seam** is where one lineage hands the bar over to the next and
    the colours change. It belongs to the merge, so it is the middle of the
    ground the lineages cover and it does not move when the entry does —
    which is what keeps a callout anchored on a lineage's stretch of bar
    exactly where it was put.
  - The **junction** is where the merged arrow leaves the bar. That is the
    stem of the connector into the entry, and a connector's job is to reach
    the thing it feeds: it stands in front of the entry, clamped to the bar
    it has to leave from, and travels along the bar as the entry is
    dragged. Nothing else on the merge depends on it.
  - Swept across eight positions: every drop, the bar's span and the
    callout on a lineage come out identical to the pixel, while the
    gradient stem and its bead follow the entry the whole way.
- **Formatting a caption no longer fades the chart.** The live text preview
  redraws every entry and then repaints the selection highlight, and a
  free-standing picture or caption is related to nothing on the chart — so
  the painter found it related to itself alone and dimmed the entire
  drawing to a ghost, until the commit half a second later redrew it. A
  flash of transparency across the map on every press of every formatting
  button, and the reason a colour set on a caption looked like it had done
  nothing at all. Free elements clear the wash instead, which is also the
  right answer when one is selected after an entry that had dimmed things.
- **The ⟲ button is back on a connector's note and on a callout.** It went
  away with the colour box it used to stand beside, and took with it the
  only way to undo a face, a size, a bold or a rule on those two fields. It
  clears everything the reader *can* set and leaves the inherited ink alone
  — the one thing there that is not theirs to choose.
- **That ink is live.** A callout is an entry, and it lives in the node
  layer, which redrawing the connectors does not touch — so recolouring a
  connector repainted its line, its arrowheads and its note plate at once
  and left the card hanging off it in the old colour until something else
  happened to redraw the entries. Moving the leader's dot was the only
  reason it ever appeared to work. And the plate around a connector's note
  now wears the connector's paint as well as its words did.
- **Selecting words and then typing a colour for them is one gesture
  again.** A document has one selection and the hex box takes it, so the
  run being coloured stopped *looking* chosen the instant the box was
  clicked. The range was remembered and applied correctly; nothing on
  screen said so, and the natural response was to go back and select the
  words again. It is painted in the same wash by a custom highlight, which
  shows the range without owning the selection.
- **Shift on the rotation slider turns in fives** — and rounds whatever the
  slider is showing to the nearest one, so it can be pressed part-way
  through a drag to tidy an angle already chosen. The same modifier that
  snaps a dragged entry to the grid, on the one control that has no grid.
- **A pocket reality's local-multiverse sheets are rippled** like the
  outline they are copies of, instead of a stack of plain rectangles
  standing behind a wavy box.
- **Four things about a portrait's card.**
  - It is as tall as its words and no taller, by the same arithmetic that
    already made it as wide as them. It used to carry eight extra pixels of
    floor and twelve of padding that nothing else on the chart has, so it
    closed neatly onto its words across and sat in a band of empty space
    down.
  - Pointing at a portrait that is *keeping* its card open no longer sets
    the transient card to it, redraws the layer and replays the card's
    entrance animation under the pointer.
  - A card no longer pops up over the chart because the pointer crossed a
    portrait while another entry's settings were open.
  - Double-clicking the card opens the words on it for editing — the card
    *is* the portrait's text, and every other piece of text here opens on a
    double click.

## 0.9.13 — "The merge belongs to its lineages" — 2026-09-04

- **Where an amalgam STANDS says nothing about its merge.** Two things tied
  the two together, and both are gone.
  - A ceiling on how far the bar could hang, **measured from the entry**.
    The bar is meant to hang from the lineages — AMALGAM_LEAD clear of the
    lowest of them — and inside the ceiling it did; past it the bar simply
    sat a fixed distance above the amalgam and travelled with it, taking
    the lineages' drops onto it, the sides they left by, and any callout
    hanging off one of those connectors along with it. A ceiling measured
    from the entry is the entry deciding where the bar goes after all. The
    only floor left is the one the shape imposes: the bar may not be inside
    the entry it feeds.
  - The pass that straightens two nearly-aligned ports **against each
    other**. For a lineage feeding a merge that tied its port to the
    AMALGAM's own port, so sliding the entry sideways slid its parents'
    connectors along their edges to chase it — the coupling the bar's
    arithmetic had just been freed of, put back one step earlier. Where a
    lineage lands is the bar's business, and drawAmalgam already spends the
    port's slack on it.
  - Swept across six positions on the chart: every drop, the bar's span and
    height, the junction, and a callout on one of those connectors come out
    identical to the pixel.
- **A portrait's card is no wider than its words.** Wrapping it to the
  narrowest width that holds the text is only half the answer — that width
  is where the text was allowed to break, and the widest line it actually
  made is usually narrower still. A card stands beside the drawing rather
  than in the flow of it, so every pixel it does not need is a pixel of
  chart it is covering.
- **It is up for as long as its panel is.** Whether it opened used to
  depend on how the entry had been reached: clicking the circle opened it;
  arriving by the search box, an undo or the keyboard did not, and the
  panel then discussed a card nobody could see.
- **And a portrait can be asked to keep its card open.** A checkbox in its
  panel; as many portraits may keep one as want to, where the layer used to
  hold exactly one card and could not show a kept one and a hovered one at
  the same time.
- **A remark about a connector is written in the connector's ink**, and
  there is nowhere left to overrule it — the colour control is gone from
  the callout's card and from the connector plate's. A gradient is a paint
  server and serves a fill as it serves a stroke, so a connector running
  through two colours writes its note in both; changing the line's colour
  changes the words at once.
- **The Add form's Label row is shut for a picture**, as the entry drawer's
  already was.
- **Every sheet of a local multiverse covers the same ground in the same
  time.** Each used to travel only as far as its own place, so with one
  duration the far sheet moved at twice the speed of the near one and the
  procession came out as two sheets and then a wait. They all start behind
  the entry now and run out to where the outermost one stands, which is the
  limit the decoration already occupies — same span, same time, same speed,
  and a stagger of one turn divided by their number puts an even gap
  between them.

## 0.9.12 — "One ink, one size, one card" — 2026-09-03

- **A callout with no colour of its own is drawn in its CONNECTOR's.**
  Border and words alike, in the same paint its leader already used — a
  card in the chart's default ink with its leader in the line's colour was
  one object painted two ways. Same rule the leader follows: the border the
  connector leaves from, or the colour set on the connector, or the source
  entry's. A callout given a colour of its own still keeps it.
- **And its words are at full strength.** They were set at 86% of the same
  hex, which came out a lighter grey than the border above them and than
  the words in the box beside them: two blacks on one chart, for no reason
  a reader could name.
- **A character bio is a modest size, and resizable.** Half again the
  shortest a default entry may be, rather than twice it; a corner grip at
  each of its four corners like every other entry; and it stays a circle
  while it is dragged — the larger of the two movements is taken as the
  size, because a box drawn as a circle inscribed in its shorter side does
  not move at all when it is only widened, and the grip appeared to do
  nothing.
- **Its silhouette is drawn to the circle.** It was set for a fifty-pixel
  one: the shoulders' own corners sat twenty-seven pixels from the middle
  of a twenty-five pixel radius, so they crossed the rim before anything
  had even been resized.
- **The card beside it is sized to its words**, like every other box on the
  chart. At a fixed width a two-word name sat in a card wide enough for a
  paragraph, and a paragraph was wrapped into a column narrower than it
  needed.
- **A free-standing caption is edited in its own card.** Double-clicking
  one used to open the entry drawer and put the cursor in its Label — a
  form about lineage, archetype, colours and tags, none of which a caption
  has, and which still showed the last ENTRY that had been open in it. A
  picture, having no text at all, opens on its file picker as before.
- **Its angle turns as the slider moves.** The angle was committed on a
  pause and the chart rebuilt from the entry, so the caption sat still
  while the slider travelled and jumped to its new angle a tenth of a
  second after the hand stopped — no use at all for the one control whose
  whole purpose is to be aimed by eye.
- **A picture offers no Label to write in.** The drawer has one form for
  every archetype, and on an Image element the Label row and its B / I /
  Ruby / colour toolbar were live but pointless: whatever was typed there
  was thrown away on save.
- **A local multiverse's sheets leave from behind the entry.** Each sheet
  is drawn at its own distance, so one start offset could not do for both:
  at minus eleven the near sheet began behind the box and the far one began
  eleven pixels DOWN AND LEFT of it, out in the open on the wrong side,
  which is what read as a sheet appearing in front. Each is now given its
  own start, in the units its own offset is measured in. The cycle is a
  third quicker besides.

### Reviewed rather than reported

- **A wavy underline is a `<path>`**, so inside an entry it was taking the
  border's weight, the panel fill and — on a selected entry — the
  selection's glow, and came out as a thick filled blob. Named in the
  stylesheet, and its weight moved from an attribute (which a rule beats)
  to an inline style (which no rule beats).
- **Underlines were being drawn into the hidden element the layout is
  MEASURED in**, and that element is measured with getBBox — so every
  underlined entry came out a pixel or two taller than the words in it
  actually are. The measuring text draws no rules now.
- The pass that draws them asks the cheapest question first, so text with
  no rule in it and none left from a previous pass costs one query that
  stops at the first match.

## 0.9.11 — "A portrait you can put your hand on" — 2026-09-03

- **A character bio can be picked up by its middle.** Its border and the
  invisible pad that catches the pointer are both circles inside one group,
  and the stylesheet could only tell them apart by ORDER — "the first
  circle is filled, the rest are not". The pad is added first, so the pad
  took the fill and the border was left hollow, and a hollow border is
  nothing to click on: an empty portrait could not be picked up except by
  its two-pixel rim. The rings carry a name of their own now.
- **Its card holds itself open while the pointer is on it.** Reading the
  card meant moving onto it, and moving onto it meant leaving the portrait
  — which is what closed it.
- **The stub between the two touches the rim.** It used to start clear of
  the border's outer edge so the strokes would not overlap, which left a
  gap at the one place the eye is certain to look; the card read as a thing
  floating near the portrait rather than as the portrait's own.
- **A portrait keeps its picture when it is moved.** The clip it is cut to
  went into the page's permanent defs under a name derived from the entry,
  and nothing ever removed the old one. A fragment reference resolves to
  the FIRST element with that name, which after the first render is always
  the stalest: a moved portrait was still being clipped to the circle it
  used to stand in, so the picture vanished. Entry clips — portraits and
  overlong labels alike — now live in a group that is cleared with every
  render.
- **A portrait wears neither scenery tag.** An echo spreading out of a face
  and a stack of near-identical worlds behind one are both saying something
  about a REALITY; on a person they say nothing, and the rectangles they
  are drawn as do not even follow the circle. They are no longer offered on
  a portrait, and are dropped from an entry that is changed into one.
- **A fan-fiction weave travels with its entry.** It sits in a layer below
  even the scenery, and it was the one thing a drag left behind: the entry
  slid out of its own patch for the whole of every drag and caught up only
  when it was dropped.
- **The selection's glow is the border's and nothing else's.** The pointer
  pad was being lit too — a rounded rectangle, or on a portrait a ring, of
  light around a shape the entry is not. And the glow itself was wider than
  a pocket reality's ripple is deep, so the wave was smoothed away and what
  showed was the halo of a shape the entry does not have. A tight shadow
  traces the outline; a wider one behind it carries the presence.
- **An underline is drawn rather than decorated, so it runs through the
  descenders.** The browser breaks a text decoration around every y, у, р,
  ф and g — right for a paragraph of prose, wrong here: at this size the
  pieces left between two descenders are a few pixels long and read as a
  full stop after each letter. On HTML that is one property away; on SVG
  text the property, its -webkit- spelling, the presentation attribute and
  text-underline-offset are all ignored, so the only way to draw a rule
  that runs under the words is to draw it. Each underlined run is measured
  once it is laid out and given a line of its own — solid, double, dashed,
  dotted or wavy, in the run's own colour, exactly as long as the words
  are. A line THROUGH the words stays a decoration: it crosses at
  mid-height, where there is no ink to skip.
- **Shift+Enter breaks the line once.** The surface is set in pre-wrap, so
  a break inside a block is a real newline character — and when the caret
  is at the end of a block the browser writes TWO, one for the break and
  one to stand where the caret now is, because a block's last newline is
  not drawn. Read back literally, the second became a blank line in the
  value: one keystroke moved everything down two lines. A newline
  immediately before a block boundary is now understood to say nothing,
  which is true whatever put it there.
- **A connector touching a pocket reality routes the same whatever arrows
  it carries.** A head needs a straight run to sit in, so an end that has
  one is given a longer run-out — and on a rippled border that difference
  was enough to change which crossbar the router picked. The same two
  entries were joined by three different shapes depending on which
  arrowheads happened to be switched on, and only the one with both was
  right. An arrowhead is a decoration on a relationship, not part of it:
  the routing is done at the longer clearance always, and the arrows go on
  deciding only what is drawn — where the line stops at the border, and
  whether there is a head there at all.
- **A tag category is renamed by double-clicking its name.** The pencil
  that did it sat a few pixels from the ✕ that removes the category.

## 0.9.10 — "Nothing bends that need not" — 2026-09-03

- **A route found by the search is straightened before it is drawn.** The
  stock joining shapes are two corners at most, so nothing they produce can
  be simplified. The lattice search is different: it is asked for a way
  THROUGH and answers with one, and its answer is a staircase — steps of
  eight or ten pixels, one after another, down a corridor wide enough for a
  single straight run. Nothing was in the way of that run; the search walks
  a grid and never looked for it, because every grid step is as cheap as
  the last. So the route is worked over afterwards: any three consecutive
  segments that can be replaced by two are, provided the shorter route
  still clears everything and still leaves and arrives the way it did.
  Repeated until nothing more will collapse, that turns a staircase into
  the L or the Z the corridor could always have held.
- **A callout’s anchor stays where it was put.** A fraction of a polyline
  is a place on that polyline and nowhere else: lengthen one leg of a
  connector and every fraction along it slides, so dragging an entry
  dragged the anchor along the line with it — away from the thing the
  reader had aimed it at, which is a place on the drawing rather than a
  proportion of a route. What the anchor MEANS is a point, so the point is
  what is kept: the fraction is recomputed from it on every pass and
  written back to the entry, so a saved chart opens where it closed. A
  connector that merely moved carries its anchor along; one that changed
  shape leaves it where it was, on the nearest part of its new self.
- **Sliding the anchor no longer tilts the leader.** The card is carried by
  the dot, keeping an offset the reader aimed once — and it was being
  re-snapped to whole pixels on release, moving it up to half a pixel
  sideways and turning the leader by a fraction of a degree, every time.
- **Moving an amalgam along its own bar leaves its lineages alone.** A cap
  held every landing within a fixed distance of the ENTRY. It could not do
  the thing it was for — the bar spans its landings, and the landings are
  where the lineages are — and it did something else instead: sliding the
  entry moved every landing near the limit, so the parents’ connectors
  shuffled sideways in step with an entry that has nothing to do with where
  they come down.
- **Two more things to line up on, under Shift.** Lining the BOXES up does
  not straighten a connector: what has to meet is the two ports, and a port
  sits at its own share of the side it is on. So the far end of a connector
  leaving the entry is offered — the offset that makes that connector
  straight — and so is any other connector’s run of the same orientation,
  since a drop that lands a few pixels off the drop beside it reads as a
  mistake and there was nothing on the chart to line it up against. An
  amalgam is offered the middle of its own bar besides: that is where the
  merged arrow leaves from, and nothing else marks it.
- **The anchor’s dot grows under the pointer**, and while it is being
  carried. The handle that catches the pointer is four times the dot
  across, so without this the cursor changed over a patch of blank line and
  nothing said what it was over.
- **The fan-fiction weave reads as gold at rest.** At the old strength it
  only became a colour when the light crossed it, and the light only
  crosses it under the pointer — so at every other moment the mark did not
  say what it was.
- **The panel: the fold chevron at the right of its heading**, where the
  thing it folds away is, and References set apart from the tags rather
  than reading as a subtitle in the middle of one list.

## 0.9.9 — "Out of the hand’s way" — 2026-09-03

- **Entries can be carried again.** A callout that has followed its
  connector is drawn where it USED to be, because the entries are drawn
  before the connectors they hang from are routed; 0.9.8 corrected that by
  asking for a fresh render on the next frame. Every connector on a chart
  is routed around every entry, so moving ANY entry can re-route an edge
  somewhere else, move that edge’s callout, and ask for that render — on
  every frame of every drag. A render builds new groups, and the drag went
  on writing transforms onto the ones it had captured at mousedown: an
  entry could be pushed sideways and would not go down at all, on a chart
  with a single callout anywhere on it. Nothing is re-rendered now. The
  whole of the correction is a translation of one group, which is what it
  always was; it is remembered on the element, so it accumulates across a
  drag’s redraws and is thrown away by itself when a real render replaces
  the group.
- **A callout’s anchor can be picked up.** The handle was drawn among the
  connectors — where every connector also lays down a wide invisible path
  to be clickable by, and the ones routed after the leader covered its dot
  completely. It has a layer of its own now, above every connector and
  below every entry, so the order the edges happen to be drawn in cannot
  decide whether a handle works.
- **One click selects a callout, two open its card.** The same pair of
  gestures every other entry answers to. Opening the card on the first
  click put a form over the drawing every time a reader reached for the
  thing to move or delete it.
- **The light on a fan-fiction weave loops without a jump.** It swept from
  one visible edge of the patch to the other, so the band was on the patch
  at both ends of the cycle and vanished from the right to reappear at the
  left every few seconds. The travel now starts and ends with the band
  clear of the patch, and the glint is faded out at both ends besides:
  whatever the exact geometry, the frame the loop restarts on is a frame
  with nothing drawn on it.
- **A tag’s point is exactly as tall as its label.** Drawn at a fixed
  eleven pixels it was a hair taller than the shape at one font size and a
  hair shorter at another, so its corners missed the label’s own corners
  and the outline showed a step where the two met. A square whose diagonal
  IS the label’s outer height lands on them at every size.
- **A comment with nothing in it offers nothing to expand.** The ⤢ was a
  control that could only show an empty card.
- **A re-encoded clip plays.** A data: URL is split at its FIRST comma —
  everything before it is the media type, everything after is the payload
  — and the type a browser’s own recorder writes has one in the middle of
  it: `video/webm;codecs=vp9,opus`. Written through verbatim, the type came
  out as `video/webm;codecs=vp9` and the payload began `opus;base64,…`,
  read as percent-encoded text rather than as base64. The bytes were all
  there and no player could make anything of them. The clip is handed on
  typed for its container alone, which is where the codecs are written down
  anyway.

## 0.9.8 — "Everything stays where it was put" — 2026-09-02

- **No decoration animation grows what it decorates.** The hub's echo swept
  out half again past its outermost ring and the local multiverse's sheets
  sailed past the stack they belong to, so an entry that was a fixed size at
  rest reached across its neighbours the moment the pointer touched it — the
  chart moved under the reader's hand. Each ring now opens from near the box
  to exactly where it is drawn, and each sheet comes out from behind the
  entry to its own place; the whole performance happens inside the space the
  decoration already occupies.
- **The light crosses the fan-fiction weave left to right.** The band is a
  mask wider than the patch it lies on, and a percentage position aligns the
  same fraction of the image with the same fraction of the box — so with the
  image the larger of the two, raising the percentage slides it LEFT.
  Written the obvious way round it swept backwards. The band is narrower
  too: at two and a half times the patch it had to be flung far off either
  side to get out of the way, and most of the cycle showed nothing at all.
- **A crossbar stays where it was drawn, whichever end is dragged.**
  Anchoring it to the source keeps the knee still while the target moves;
  anchoring it to the target does the reverse; offering both, as the last
  version did, only picks whichever scores better on the frame. The bar's
  real requirement has nothing to do with which end it is measured from — it
  should stay where it was — so where it was is remembered per connector,
  offered back as the first candidate, and taken whenever it is still legal
  and no worse. Dragging either entry then lengthens that entry's own leg.
- **Pulling an empty entry's corner inward makes it smaller.** A resize was
  clamped to the size a NEW entry is created at (84×40) rather than the size
  an auto-sized one settles to (52×24), so the first pixel of a corner drag
  jumped a small box to a big one: pulling inward made it bigger. The two
  floors are different on purpose — one is how big a box arrives, the other
  is how small a box may be — and it is the second that bounds a resize.
- **The Management panel folds and searches.** Every category shuts at a
  click on its heading, with a chevron saying which way it will go, and a
  box at the top of the list finds a tag by name — a chart of any age has
  more tags than fit on the panel, and scrolling a list for a name you
  already know is the one thing a list is worst at. While a search is
  running the categories are held open, since a match hidden inside a folded
  one is a search that answers "nothing found" while holding the answer.
- **Untagged is written plainly, and nothing is italic.** Untagged is where
  entries with no tags show up — a bucket, not a label anybody wrote — and
  drawing it as a tag invited the reader to look for a tag by that name.
- **A comment opens at full size.** The drawer is a column three hundred
  pixels wide, which is right for a caption and wrong for a page of prose
  with figures standing in it; the ⤢ beside the note opens it in the same
  card About uses. Read-only on purpose: writing happens in the drawer,
  where the toolbar is, and two editors on one field is two answers to the
  question of which version gets saved.
- **An entry with no tags no longer says so.** "Untagged" took a strip of
  the drawer to announce an absence, on every panel of a chart where most
  entries carry no tags.
- **A clip too big for the page is re-encoded to fit rather than refused.**
  There is no fixed size limit any more, because a fixed limit is the wrong
  shape of answer: what matters is not how big the file is but whether the
  page can still be published with it in, which depends on everything else
  the chart is carrying. Over the budget, the clip is played through a
  canvas at a smaller size and recorded at the bitrate that lands on it —
  which takes as long as the clip lasts, and says how far along it is. Below
  a floor bitrate the honest answer is still a link. The budget itself rose
  to 13.5 MB, near the host's own ceiling.
  - A clip written by a browser's own recorder reports no duration, and the
    bitrate is worked out from the duration; seeking past the end forces the
    decoder to find the real one.
  - Such a clip also carries a media type with a comma in it
    (`;codecs=vp9,opus`), which no single expression reads without also
    swallowing the payload — the gate splits on `;base64,` instead.
- **The callout, brought the rest of the way in line.**
  - Set at the plate's size and wrapping at the plate's width: a callout and
    a connector's note are two forms of the same remark, and at an entry's
    own size the pair read as two different kinds of thing.
  - **Connectors no longer bend to avoid one.** A callout is a remark ABOUT
    the drawing, placed by hand beside the very connector it belongs to — so
    treating it as an obstacle made every connector detour around the note
    explaining it.
  - **The card travels with its connector.** Moving either entry moved the
    anchor and left the card, so the leader stretched and swung. The OFFSET
    is what is kept, and the card is placed from the anchor every time —
    chasing the anchor by adding up its movements let the rounding in each
    step accumulate, and the card crept away from where it had been aimed.
  - **The anchor is a real handle**: a hit target sized in screen pixels
    rather than chart units, and a drag that writes the position the
    renderer reads back, so the card follows rather than the leader
    stretching. Shift offers a place every twentieth of the line, not five.
  - **Clicking it no longer takes the keyboard**, so Delete deletes it. A
    double-click puts the cursor in the text.
  - **Its own Delete button works.** The outside-click closer listens in the
    capture phase — it has to, or a click on the drawing would be swallowed
    before reaching it — and capture runs before the target's own handler:
    pressing Delete closed the card first, clearing the callout it was
    about, and the button then had nothing to delete.

## 0.9.7 — "A tag looks like a tag" — 2026-09-02

- **Save says what actually went wrong.** "Save failed: request failed" was
  the host's own words passed through, and named nothing anybody could act
  on. The two failures that really happen now answer for themselves: a
  chart too large to publish names the picture or the clip that is making
  it large, and a figure that would take the page past that limit is
  refused while the file is still in the reader's hand rather than at save
  time, hours of work later. The publish itself no longer assumes which
  shape of page the host wants either — for most of this chart's life the
  host wrapped a fragment in its own skeleton, and a newer runtime refuses
  anything that does not begin with a doctype. It offers one shape and, if
  the host complains about the shape rather than about the content, offers
  the other; whichever is accepted is remembered.
- **A callout has a card of its own.** Clicking one used to open the entry
  editor — an archetype dropdown, a link field, border colours, tags,
  language tabs — a form about a thing that has none of those. It gets the
  words and a Delete, which is the whole of what a callout has, and it is
  no longer offered as an archetype anybody can pick.
  - **Carrying it swings it about its anchor.** Shift holds the angle to
    eighths of a turn and draws the eight rays it is snapping to — the same
    guides the placing gesture offers — and Ctrl comes off the grid. The
    entry-to-entry alignment guides are not offered: lining a comment card
    up with the edge of an unrelated box says nothing, and it was pulling
    the card off the ray it had been aimed along.
  - **The dot is a handle too.** Where a callout attaches could only ever
    be set once, during the placing gesture; to move it a reader had to
    delete the card and make another. It slides along the connector now,
    carrying the card with it: plain steps by the grid, Shift offers the
    two ends, the quarters and the middle, Ctrl is free.
  - The side its own leader arrives at **offers no port** — something is
    already attached there — and selecting either end of a connector lights
    its callouts, while selecting a callout lights the connector it is a
    remark about.
- **A dragged source lengthens its connector instead of re-shaping it.**
  The crossbar of an elbow was always anchored to the source, which keeps
  the knee still while the FAR entry moves and is the right default. It
  answers only half the question: drag the source and the bar has to come
  along, which on a chart with anything in the way means the route is
  thrown out and replaced by one that clears everything — the bar leaps to
  a new height and a twenty-pixel drag redraws the whole connector. The
  same bar anchored to the far end is now offered as well, so where the
  near one is blocked the crossbar stays exactly where the reader last saw
  it and the source's own leg takes up the difference.
- **Tags are drawn as tags** — a luggage label with a pointed end and an
  eyelet — on the Management panel, in an entry's settings and in the
  drawer alike, so a tag is never mistaken for a category, a title or a
  reference. Built from a real border and a rotated square rather than a
  clip-path, which cuts the border off with the corner and leaves the point
  drawn in fill alone.
- **The last group is Special, in italic.** It holds *Untagged*, anything
  nobody has filed, and every tag that *does* something — collected there
  whatever else claims it, because filing "fan-fiction" under "Eras" would
  say it is a kind of era, which it is not. `multiversal hub` and `local
  multiverse` are written without their hyphens; charts using the old
  spelling are corrected as they open.
- **The fan-fiction weave is gold.** At #b8912a it was a warm grey visible
  only if you already knew it was there, which is no use for a mark whose
  job is to say "this is not canon" across a crowded chart.
- **A special tag's decoration performs what it means** while the entry is
  under the pointer or open in the panel — and only then, because a page
  where a dozen things are quietly moving is a page nobody can read. The
  hub's echo goes out ring by ring and fades; a band of light crosses the
  fan-fiction weave, brightening the lattice where it falls; the local
  multiverse's sheets stream out from behind the entry and dissolve a
  little way off. Reduced-motion settings get the pictures, still.
- **A figure in a comment is placed and sized by hand.** Carried by its own
  body to any line in the text, with the place it will land drawn as a rule
  across the column, and sized by the corner that appears on hover — as a
  percentage of the column, so a figure set to half the width stays half
  the width in the drawer, in an export and at any window size. Neither
  gesture goes through the browser's drag-and-drop, which inside a
  contenteditable is a negotiation the editor can lose in several invisible
  ways.
- **A long comment scrolls** instead of growing without limit and pushing
  the lineage and the connections off the bottom of the panel.
- **A press that armed the click-swallow and never got its click** could
  swallow an unrelated click any length of time afterwards — one click
  silently ignored, long after the thing that armed it. The claim expires.

## 0.9.6 — "A callout is an entry" — 2026-09-02

- **A pocket reality's other borders now behave like its outermost one.**
  Two things were wrong once an entry carried more than one rippled ring.
  The clip that cuts an arrowhead off at the border was built from ring 0
  alone, so a head pulled from the second or third ring was cut at the box
  it had already crossed and arrived a whole ring too deep. And the deep
  sink that carries a headless line under the border — invisible, because
  the entry's fill covers it — only ever had a fill to hide under on ring
  0: on every ring beyond it the line came out the far side and hung in the
  gap. The clip is now built per ring, from the very path the ring is drawn
  with; outside ring 0 a headless line stops seven tenths of a pixel under
  the border, which the border's own 1.6px stroke covers completely while
  still guaranteeing contact at any phase of the wave. Verified across 120
  cases — four sides, three rings, headed and headless, five wave phases.
- **A callout is an entry now, not a property of a connector.** It used to
  be one field on one connector's style, which made it rationed (a
  connector could carry exactly one) and entangled (it shared the `note`
  field with the plate the connector wears, so writing one erased the
  other). It is an archetype of its own, so there can be any number of them
  on one connector, ordinary notes and callouts no longer know about each
  other, and — because the router cannot tell a callout from a reality —
  **connectors attach to them exactly as they attach to an entry**. They are
  dragged, coloured, tagged, resized, copied, undone and saved like anything
  else on the chart. All that remains of the old arrangement is the anchor:
  which connector the card points at, and where along it. Charts written
  when a leader note was a connector's own field are converted as they open,
  and the whole re-aiming apparatus — a grip laid over the card, a direction
  and a distance measured from the anchor — is gone: one drag gesture on the
  whole chart.
- **An entry's comment is drawn like every other formatted text.** The
  locked state of a text field set its contents in a dimmed italic of its
  own, so a comment was the one piece of formatted text on the page that did
  not look like what it was: the face, the weight and the colour the reader
  had written in all arrived under a slant they had not asked for, and
  pressing the pencil changed how their own words looked. Only the form's
  chrome is dropped now.
- **And a comment can carry figures.** The ▣ button on its toolbar places a
  picture or a video clip in the flow of the text, the way a figure stands
  in a document. Embedded as a `data:` URI, so it travels with the chart and
  needs nothing from the network — a still is redrawn to a sensible column
  width first, and a clip too large to carry can be given as a link instead.
  A new `MEDIA` region holds them, keyed, so the same picture used in three
  comments is stored once; the token is `{{m:key}}` and it is dropped by
  every reader that draws text rather than a document, because a video
  cannot be drawn into SVG.
- **A multiversal hub and a local multiverse have stopped being
  archetypes.** Neither was ever an outline — a hub is a box with an echo
  spreading out of it, a local multiverse a box with copies stacked behind —
  and an echo or a stack is something an entry HAS, not something it IS. As
  archetypes they were exclusive and took away the entry's second and third
  borders; as the tags `multiversal-hub` and `local-multiverse` they compose
  with everything, and the scenery steps out beyond whatever the entry is
  already wearing. Charts written when they were shapes are converted as
  they open.

## 0.9.5 — "The pad was the culprit" — 2026-09-02

- **The pocket-reality connector bug, found at last, and it was never the
  wave arithmetic.** Every entry carries an invisible "hover pad" — a frame
  around its border, there so the four edges can be grabbed. The stylesheet
  says `.node-hover-pad{fill:none}`, but a few rules above it
  `.node > rect, .node > polygon, .node > ellipse, .node > path` sets
  `fill:var(--panel)`, and a class *and* an element beats a class alone. The
  pad was therefore a solid white rectangle, reaching past the border by a
  ring's depth — and by a whole ripple on a pocket reality — laid over the
  last pixels of every connector arriving at that entry. Named at matching
  specificity, it is a frame again, and connectors meet the ripple exactly
  at every phase of the wave and for any number of connectors on a side.
  Verified by sampling the rendered pixels rather than by reading geometry.
- The same trap was filling the **character-bio placeholder** figure, which
  is meant to be a hairline drawing; it is an outline again. A regression
  test now guards the whole family: nothing an entry draws may be painted
  over its own connectors.
- **Leader lines** are carried a few pixels into their card, so a card
  reached near one of its rounded corners can no longer leave the line
  hanging short of it.
- **The drawing no longer selects text.** A double-click on an entry or on
  empty ground, and a pan that wanders across the page, leave the browser's
  selection alone; every panel, form and field keeps it.
- **The merged-lineage note apparatus is gone** — the fan's ground as a box
  to avoid, every line of the construction collected to test a card
  against, a direction per lineage. It existed to *guess* a good spot, and
  guessing is not what happens any more: a leader is aimed by hand and keeps
  the angle it was given. With it went a now-dead `guide` parameter threaded
  through both note painters.

## 0.9.4 — "Nothing crosses the border" — 2026-09-01

- **About scrolls.** The panel has grown a long way past the few paragraphs
  it started as; the heading stays put and the prose scrolls under it.
- **Even ports *and* straight lineages.** The two are not in tension once
  you move the right thing: a lineage's landing on the merged bar was placed
  under the middle of its entry, while the lineage leaves by a port that
  shares the edge evenly with its neighbours. The landing is ours to place
  and the port is not, so the landing moved. A fan now leaves evenly spaced
  and every line drops straight.
- **Pocket reality, the last of it.** Two things were still crossing the
  border. The ring cap began where the *line* stops, which on a rippled
  border is deliberately a few pixels under the fill — invisible, until a
  cap is drawn from that point in the layer above the entry, where it became
  a stub sticking through the border. It now begins where the border is. And
  every arrowhead meeting a ripple is clipped to the entry's outline: a head
  is as wide as the ripple's whole period, so drawn under the entry the fill
  bites a curve out of it and drawn over it the head reads as having gone
  in. Clipped, it stops exactly at the border — which is what a plain
  entry's fill does for it.
- **Leader cards** are picked up anywhere on them rather than along a
  hairline of border, and the press is cancelled so carrying one no longer
  paints the rest of the page in selection blue. Double-click still opens
  the note for writing.
- **Exports are standards-mode.** A document serialised from the DOM never
  carries a doctype, and quirks mode changes what `contenteditable`
  produces — `<span style="font-weight:700">` instead of `<b>`, which the
  markup reader does not recognise as the same thing. Any exported document
  now gets one. Injected editor surfaces captured into a saved copy are also
  dropped on load rather than stacked with new ones.

## 0.9.3 — "Even ground" — 2026-09-01

- **Even ports.** The spacing along a side is an even share, and that
  evenness is itself information — it says the connectors belong together.
  Letting each one wander to straighten itself spent that: two lineages out
  of an amalgam's parent drifted toward each other and ended up bunched and
  off centre. A shared side now keeps its arithmetic; a lone connector still
  moves as far as its side allows.
- **Readings keep the word's dress.** Placing a reading took the selection's
  bare characters, so bold, colour, underline and strike were silently
  dropped — over a whole label, the whole label. It also stripped every `]`
  and `|` out of the base, a rule left over from before both halves learned
  to escape them, so `asdasd[1]` came back a character short. The selected
  content is moved into the reading exactly as it stands.
- **Pocket reality, debugged from every side.** A headless line ends at the
  *deepest* the ripple ever reaches rather than at the wave's offset for
  that point: a line has width and a direction of its own, so an exact
  contact still left a sliver of paper where the wave curves away. The
  overlap is hidden by the entry's own fill. And the cap that redraws the
  stretch an outer ring is painted over now reaches past that ring's *wave*
  — measured to its baseline, it stopped inside the ripple, which broke a
  connector into a line, a gap and a stub. Arrowheads are unchanged: tip
  exactly on the wave, drawn above the entry.
- **Leader cards** answer a double-click again. Making the card's own
  rectangle the drag handle took its whole interior out of the page; the
  handle is now a separate invisible border laid over it.
- **Clearing an entry's text** empties it instead of restoring the old
  words. Entries are allowed to hold no text, so an empty field is a
  decision rather than a half-finished one.

## 0.9.2 — "The knee stays put" — 2026-09-01

- **The elbow is anchored.** A crossbar at the midpoint of a run moves
  whenever either end moves, so dragging an entry re-shaped its connector
  rather than lengthening it — both legs changed at once and the corner slid
  across the chart. It now sits a fixed distance past the entry the
  connector leaves, so the near leg is a constant and the far leg takes up
  whatever the drag adds. The midpoint still applies on short runs, where
  the two are within a few pixels of each other anyway.
- **Port alignment** reaches further (26px, still governed by each side's
  own spacing), so two entries in a column twenty pixels out of true are
  joined by one straight line instead of a step.
- **Pocket arrowheads.** An arrowhead is about as wide as the ripple's whole
  period, so a head drawn *under* the entry had its own fill cut a curve
  across one flank — the clipped arrows. Heads meeting a rippled border are
  drawn above the entry again, with their tips still exactly on the wave.
- **Headless connectors** are carried two pixels under a rippled border, so
  the join is covered by the entry's own fill instead of leaving a sliver of
  paper where the wave curves away.
- **Nothing written is allowed.** An entry can be created with no label (it
  comes out the size of an empty box, not the width of a paragraph), and a
  leader note placed by hand is kept whether or not anything is typed into
  it. A plate note with no words is still tidied away, since an empty plate
  is indistinguishable from a drawing fault.

## 0.9.1 — "Straight lines" — 2026-09-01

- **Pocket reality.** A connector now ends on the ripple *itself*. The border
  is a band, not a line, so "where the border is" has one answer per point;
  it is computed from the same phase grid the border is drawn from, which
  removes both the gap at a trough and the overshoot at a crest.
- **Near-alignment.** Two entries a few pixels out of true are joined by a
  straight line: a port's place along its side is the chart's choice, so a
  little of it is spent closing the gap. A step is drawn only for an offset
  large enough to mean something. A lineage feeding a merge lines up with
  its landing on the bar the same way.
- **Colour.** Connector lines were drawn at 0.85 opacity while every
  arrowhead, every merged bar and every merged arrow were at 1 — one colour
  in two shades, on the same connector. Everything is full strength; the
  fade is what dimming is for.
- **Leader notes.** Placing one works again: the popover's outside-click
  closer was taking the first click of the gesture and cancelling it, and
  the click that finished the gesture was dropping the note it had just
  made. Escape now leaves at either stage with nothing written down, and
  Shift shows the eight directions it snaps to — both while placing a note
  and while swinging one already on the chart.
- **Smart guides** prefer a middle-to-middle alignment over an edge that
  happens to be a pixel nearer, which is what makes a connector between two
  differently sized entries run straight.
- **Resize grips.** An entry at a negative x coordinate kept losing its
  top-left grip: an empty chip row reported its reach as `0`, which is a
  perfectly good coordinate. A corner is now given up only where a link
  badge or a language chip is genuinely on it.
- **Reference marks** are set smaller, so a citation reads as a mark beside
  the text rather than a second word in it.

## 0.9.0 — "Rhizome" — 2026-09-01

- Renamed from Axiom Nexus. Saved charts and exported files are unaffected:
  storage keys and the `@@EDIT@@` region names are unchanged.
- **Routing.** An orthogonal route can no longer reach the paper as a
  diagonal — a repair pass squares up any segment that is not on an axis —
  and a run-out is now always long enough to hold the arrowhead put on it,
  so a head can never be left standing away from its own line.
- **Pocket reality.** Connectors into a rippled border are drawn out of the
  same parts as every other connector: the arrowhead stops at the border
  instead of being sunk into the box, there is no cap stub through the
  border, and the run-out is the ordinary one.
- **Connector line styles.** A "double" style, matching the double underline.
- **Labels.** A label written on one line is no longer folded at a character
  count: the box widens to hold it, and past the width a box may reach the
  text is clipped at the border. A break typed by the author still breaks.
- **Text fields.** Enter settles the field and hands the keyboard back;
  Shift+Enter breaks the line. In the add form Enter is Add, in the note
  editor it is Apply, in comments it is Post.
- **Readings.** Typing at the head of a reading goes into the reading rather
  than into the text in front of it, and at the head of an annotation into
  the annotation rather than onto the end of the word underneath.
- **Smart guides** are offered while Shift is held rather than on every drag.
- **Resize grips** on all four corners, each holding the opposite corner
  still; a corner already occupied by the link badge or a language chip has
  no grip, so the badge stays clickable.
- **Leader notes** are aimed rather than guessed: pick the point on the
  connector, then move away and click again to draw the leader — Shift snaps
  the angle to eighths of a turn, Ctrl takes the length off the grid. Drag
  the card's border afterwards to swing it; the anchor stays put.
- **Wavy connectors** take a tighter wave with shorter quiet stretches at
  their corners.
- Growth is centred against the height an ordinary entry actually has, so an
  entry that gains a line spreads either side of where it sits again.
