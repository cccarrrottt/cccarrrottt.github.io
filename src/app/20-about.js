/* ---------------------------------------------------------------------
   About modal
   ------------------------------------------------------------------ */
/* This page's version, shown in About; the log below, newest first, is the only
   record and also generates CHANGELOG.md. */
const APP_VERSION = '0.45.0';
const APP_NAME = 'Rizomatica API';
const VERSION_LOG = [
  {v:'0.45.0', date:'2026-12-26', title:'Lines of their own', notes:[
'The chart\'s file is form 8: each line is a record of its own in connectors, from one entry to another with how it is drawn, rather than an entry naming its parent with its look kept apart in edgeStyles. A second line between the same two says again: 2, and an entry\'s word for its line is each line\'s label.',
'A chart of an older form opens as before and is written in form 8 at its next Save or Export, each of the owner\'s charts on its own; a draft, a Save waiting in the outbox and a look back at an old save read as they did.',
'Two lines drawn into one entry on two devices are merged as two records, where they used to collide as one entry changed twice; a save of form 8 on a chart still of form 7 is merged with it in form 8, and a page from before form 8 is asked to reload rather than save over one.']},
  {v:'0.44.0', date:'2026-12-26', title:'In another page', notes:[
'A chart can be shown in a page of another site: About has an Embed button with the code to paste, for the main chart or any other, opened at the picked entry if asked. Inside that page the chart is read-only for everybody, with its pictures, without the top bar, and its name in the corner opens its own page.',
'In another site\'s page the wheel scrolls that page, and Ctrl (\u2318 on a Mac) with the wheel, or a pinch, zooms the chart. `theme=dark` or `theme=light` in the address matches the page around it.',
'The owner can keep a chart to its own site: a box under the chart\'s name in About. Another site\'s page then shows only a link to it.',
'In any frame of another site the page never signs in and never uses a session kept in the browser, so a page around it cannot lay its own buttons over the editor\'s.',
'A link to an entry of one of the other charts (`?c=` with `#entry=`) opens that entry once the chart has come.']},
  {v:'0.43.0', date:'2026-12-26', title:'Each its own page', notes:[
'Each of the owner\'s other charts has a page of its own on the site, at c/<slug>/: a link to it shows that chart\'s name, description and a card with its logo, and opens the chart. Its chart.json is published beside it, as the main chart\'s is beside the site.',
'A link to a chart added since the site was last built still opens it.',
'The service\'s EDITORS are the people who may be given a chart; the owner names, in About, which charts each of them edits, the main one included. An editor named on none edits nothing.',
'Adding, renaming or taking a chart off the list publishes the site again, so its page follows.']},
  {v:'0.42.5', date:'2026-12-26', title:'Out of the cut', notes:[
'A figure card cut to its picture is cut off at the rule, and the picture grows out of the cut as a box of its own proportions; the words stay in what is left of the figure.',
'A card with a picture can no longer be made so small that the picture is gone.',
'A split\'s ports are a portrait\'s: a thin strip on each side of a square standing a gap off the dot, caught along the whole side.',
'A template\'s words stand in the middle of the roomiest place the outline has for them, so the figure is no larger than it needs to be, and they keep clear of the outline.']},
  {v:'0.42.4', date:'2026-12-26', title:'Inside the figure', notes:[
'A card laid out in a figure keeps its picture whole in the room the figure holds words in, so it grows and shrinks with the figure, and a template resized out of its proportion is drawn as its proportion makes it, bands and all.',
'Cut the frame to the picture works on a figure card: the picture stands on the rule at its own proportions, with nothing filled round it.',
'A figure offers no pop-up card, in the entry\'s panel or in the node maker.',
'An entry\'s port dots wear the colour of their border, and on several borders they are small enough not to run into one another.']},
  {v:'0.42.3', date:'2026-12-26', title:'One set of ports', notes:[
'A split\'s ports are the sides of the square its dot is drawn in.',
'An entry\'s corner grips are drawn over its tabs, so a tab no longer hides one.',
'An entry with ports of its own shows them on every border, as one set: a port a connector takes on one border closes on the others, and a line drawn to another border takes the nearest port still open there.']},
  {v:'0.42.2', date:'2026-12-26', title:'Where it meets', notes:[
'A character\'s card opens growing out of its portrait: the card and its stub no longer move off the portrait as they come.',
'Lines crossing near their ends hop for as long as the arch fits: the room kept for an arrowhead was counted twice, and a point the route repeats, or one on a straight run, was taken for a turn the hop had to keep off.']},
  {v:'0.42.1', date:'2026-12-26', title:'All of a piece', notes:[
'A line with no colour of its own that leaves a merged entry runs in that entry\'s colours, as a gradient, and a joint on the next merge\'s bar holds every colour of the two lineages it joins.',
'Unfolding a scenario in the scenario studio no longer makes the window\'s bottom jump.',
'Every window, menu and list now comes and goes with motion: the style bar, the long-press menu, the overview, the picture viewer, the player, the ways to pick an area, the stickers and every folding heading.',
'A portrait\'s stub and its card light as one, with no gap between them at any weight, and the card\'s light no longer lies over the portrait.',
'A connector of a merge set in front hops over the lines it crosses, as any other connector does.',
'A connector that went round an entry is routed again while the entry is carried away, not when it is dropped.',
'The tabs of an entry and of its card are as heavy as its border, and grow with it, so what they hold keeps its room.',
'On a phone, the colour the pipette takes is copied when the finger is lifted.',
'A split\'s ports are drawn as an entry\'s are: a band on each side, shown when pointed at.']},
  {v:'0.42.0', date:'2026-12-26', title:'Side by side', notes:[
'The chart\'s logo and its name are no longer one or the other: the logo stands left of the name, and the owner chooses in About where it stands instead: right of the name, above it, below it, or alone in its place.',
'The place is kept in the chart\'s settings with the logo, so Save, Import and Export carry it; a logo that does not load gives the name back wherever it stood.'
  ]},
  {v:'0.41.1', date:'2026-12-25', title:'Over and under', notes:[
'A template made from an SVG is sized as a drawn figure is: empty, it is its outline round one grid cell, and with words it closes on them. The words stand in the middle of the template, or, where its middle is open or narrow, in the roomiest place it has.',
'The scenario studio, the connector\'s menu, the tags\', the background\'s and the long-press menus, the menu of a free picture and the style bar\'s lists now go away as they came, as the top bar\'s lists do again: they were shut at once.',
'On a phone, the bar that says a heading can be dragged is on the entry\'s sheet only, not on About, the Node manager or the other windows.',
'On a phone, opening or closing a drawer leaves the menu of new entries open.',
'The pencil\'s thickness is offered by pressing the pencil again, as the border\'s weights are offered: ×0.5 to ×3, the last pick kept in this browser. Pressed with the list open, the pencil is put down.',
'A border and a line ×2.5 as heavy are kept: the style bar offered them, and the chart dropped them.',
'The stub between a portrait and its card starts at the edge of its outer ring and stops at the card\'s, instead of lying over a ring of another colour.',
'A connector can be set in front of the lines it crosses, or behind them, from the style bar. In front, it hops over them, or with hops off is drawn over them; behind, they hop over it.',
'MEGA\'s window shows the way down to a folder as the other drives\' window does.',
'The overview shown again is its own size in its corner.'
  ]},
  {v:'0.41.0', date:'2026-12-25', title:'A logo of its own', notes:[
'The owner gives the chart a logo of its own in About, under the chart\'s name: a picture, PNG, JPEG, GIF, WebP or SVG, shown on the top bar in place of the name, for readers too. Without one, the name is written there as before, and a logo that does not load gives the name back.',
'The logo is kept in the chart\'s settings, so Save, Import and Export carry it like the background; Save sends a large picture as a file beside the chart, and an SVG stays inside the chart. Take it off brings the name back, and choosing it is a step of undo.'
  ]},
  {v:'0.40.0', date:'2026-12-25', title:'More than one', notes:[
'The owner keeps more than one chart on the site. About lists them, and the owner adds a chart there by its name and an address, renames one, or takes it off the list. Each opens at the site\'s address with ?c= and its own address after it; the main chart stays where it was.',
'Each chart has its own file, kept beside the main one in charts/ and made by its first Save, with its own history of edits, its own suggestions and its own pictures. The owner and the editors edit every chart; a chart taken off the list keeps its file and its history.',
'The write service keeps the list in the site repository\'s variable RIZOMATICA_CHARTS, and every request about a chart names it, so a Save, a suggestion or a picture goes to the chart it was made on.'
  ]},
  {v:'0.39.1', date:'2026-12-25', title:'On trial', notes:[
'The look key beside About switches between the current look and the one on trial in place of Fluent: the page\'s keys and layout in softer frames, a pressed key tinted rather than filled, words in the sans and numbers in the mono, Fluent\'s icons, and words on the top keys on a wide screen. The chart\'s words are drawn exactly as before in it; under Fluent they took the page\'s letter spacing.'
  ]},
  {v:'0.39.0', date:'2026-12-24', title:'Gone as it came', notes:[
'Carrying a merge\'s junction or a sum\'s operator along its bar keeps the shape of a curved line out of it: the corner it is held by rides with it.',
'A line in a merge or a sum that wears a gradient carries all of its colours on: into the merged line\'s gradient, the entry it leads to, and the joins and operators on the bar.',
'The Node manager, the maker of a node of your own, About and every other window, and the menus of the top bar, go away as they came, fading and sinking, rather than vanishing.',
'No list on the editor\'s panels opens in the browser\'s own window any more: the scenario studio\'s, the background\'s, the switch\'s and the rest unfold as the style bar\'s do, and fold back up. A scenario folds open and shut over a moment.',
'The button that forgets the eyedropper\'s colour is the reset drawn everywhere else. On a phone, a long press on the eyedropper copies the colour it holds.',
'On a phone, with the top bar folded, the tagline sits close above the toolbar under it.',
'The pencil writes as thick as is picked beside it, from 1 to 12; the choice is kept in this browser.',
'Import and Export, and the other menus of the top bar, open clear of the drawers\' tabs.',
'The overview is sized by its corner, and keeps that size in this browser.',
'A line whose corners were set by hand is routed before the rest, so a line routed by itself steps round it instead of crossing it.',
'Entries carried together keep the line between them as it was carried only when that shape crosses no more lines than the line routed afresh would; otherwise it is routed again and no corners are written.',
'The ring a picture from Google Drive, Yandex Disk or Dropbox turns while it loads is as thick as MEGA\'s: the controls\' thin stroke no longer reaches it.'
  ]},
  {v:'0.38.9', date:'2026-12-24', title:'Held where it stands', notes:[
'A merge carried away leaves its junction where it stands on the bar, as a sum leaves its operator, and the line routes freely after it.',
'A sum\'s result carried clear across its bar is met from its own side: the line leaves the operator towards it instead of going up and round.',
'A sum\'s bar carries no beads where its numbers land: its operators mark the joins.'
  ]},
  {v:'0.38.8', date:'2026-12-24', title:'Free after the sign', notes:[
'A sum\'s result carried away leaves its operator held on the bar without a corner written into its line, so the line routes freely to the result and its corners are taken and moved as a merge\'s are, straight or curved.'
  ]},
  {v:'0.38.7', date:'2026-12-24', title:'Opens again', notes:[
'A chart with a sum whose sign is drawn opens again: the sign\'s strokes were read by the first drawing before the program had them, and the page stopped there.'
  ]},
  {v:'0.38.6', date:'2026-12-24', title:'Two looks', notes:[
'The owner\'s bar has a Fluent key beside About that lays the proposed look over the page and takes it off again: Fluent 2\'s greys, type and keys, the bar in two rows with words on its keys, the drawers\' tabs as a rail, and Microsoft\'s Fluent UI System Icons in place of the page\'s own. The choice is kept in this browser; the chart is drawn as before either way.'
  ]},
  {v:'0.38.5', date:'2026-12-24', title:'Round one cell', notes:[
'A character\'s portrait inside a double rim is cut at the inner rail, and the gutter between the rails is paper, so a line meeting the rim no longer shows over the picture. A heavier rim no longer runs over the words of the portrait\'s card.',
'A note written along an amalgam\'s curved arrow follows the curve, not the bends under it, and a note along any curve keeps its band square at its ends where the line bends tightly.',
'Numbers and sums may be sized by hand, and take a colour of their own from the style bar. A sum\'s sign is drawn in strokes like the page\'s other symbols, all six the same size, and it and its frame wear the colours of the numbers that meet at it. A result carried away leaves its operator where it stands, and the line bends after it, as a merge\'s held corner does.',
'An empty figure is its outline round one grid cell, as an empty box is that cell, and none may be made smaller.',
'A merge\'s straight drop offers a corner to take a quarter in from either end as well as in its middle.'
  ]},
  {v:'0.38.4', date:'2026-12-24', title:'One name', notes:[
'The old name is gone from what the platform reads: CI and the write service read only RIZOMATICA_ variables and secrets, the browser keys kept as rhizome.* are no longer copied, and the drafts, the outbox, the drives\' previews and the mark in a suggestion\'s issue are kept under rizomatica names. What was kept under the old ones is left behind.'
  ]},
  {v:'0.38.3', date:'2026-12-24', title:'Drawn over', notes:[
'A split\'s dot is one disc of colour: the rim it was drawn with no longer shows as a thin ring round a gradient.',
'An entry\'s glow starts at its border as drawn, so a heavier border keeps the same glow beyond it; the stickers in its words no longer glow with it.',
'Where one line hops another, the hop is drawn over the line it crosses. An end of a connector carried from its port may be let go on a port of any other entry, which then takes it. A lever\'s connectors meet the block with its value, not the square round it.',
'A sum\'s sign has its sign chosen on its own bar, which no longer offers the side of the line or writing along it; its square is one grid cell whatever the sign.',
'The drop-down lists of the text toolbars unfold as the style bar\'s do. The connector\'s panel uses the page\'s own drop-downs instead of the browser\'s, and its button that routes the line again is the reset drawn everywhere else. The + of the add button and its ... are drawn like the page\'s other symbols, the dots in the middle.',
'Moving from one kind\'s gear to another\'s in the add menu opens its card again as it rises.',
'MEGA\'s window draws its folders, pictures, clips and rings as the other drives\' window does.',
'Signing in asks to remember the account first, then offers the accounts signed in from this device to pick from, or another. The drives\' Switch account and Sign out are buttons with symbols, like the one beside the avatar.',
'A sum\'s operator is its point: taken in hand it carries the result along the bar, as the dot of a merge does, and no longer slides along a number\'s line.',
'A connector avoids crossing another where a short way round is on offer.'
  ]},
  {v:'0.38.2', date:'2026-12-23', title:'Named by what', notes:[
'The suite\'s scenarios are filed by subject — connectors, entries and their words, tags and references, pictures and media, the chart as a file, the panels and tools, the reckoner, the published site, the speed of drawing — instead of by the weeks they were written in, and every scenario is named by what it checks: none is "this round" or a date any more. The bodies are unchanged.',
'The program\'s comments say what is so rather than on which day it was asked for, and tools/names.js, run with the lint, refuses a file, a scenario or a comment named by a date.'
  ]},
  {v:'0.38.1', date:'2026-12-23', title:'Locked', notes:[
'Signing in is bound to the page that began it: the page sends a random word with the sign-in and takes a session only when the same word comes back with it.',
'What anybody may read through the write service (the history of edits, a save as it was, the open suggestions) is kept briefly and limited per address, and reads only the chart\'s own file; the history no longer carries anybody\'s e-mail address.',
'The suite\'s build tools are brought up to date where an advisory named them.'
  ]},
  {v:'0.38.0', date:'2026-12-22', title:'At once', notes:[
'A Save shows to every reader at once. The site\'s page asks the write service for the chart as the repository has it now and draws that, rather than the chart the site was last published with; a Save no longer waits minutes for the publish, and the owner\'s page that was behind becomes an editor on the chart it then shows instead of asking to be reloaded.',
'The platform\'s repository keeps no chart of its own: the chart lives where `data` says, and a checkout draws an empty one. The lists of what a chart file holds (its parts, their names, its settings, a template\'s keys) are written from the file\'s schema, so a field is added in one place.',
'The chart\'s file is made from the values the page holds, not written as JavaScript and read back; it is the same file, byte for byte.',
'Faults that were swallowed are told: a throw of the page\'s own that it catches to go on, and an editing function asked for on a reader\'s page before the editor came, now reach the list of faults in About. The first one found: on the site the page\'s first redraw as a reader stopped half way.',
'A halo\'s filter goes with its entry, so the drawing no longer keeps one for every entry ever drawn.'
  ]},
  {v:'0.37.3', date:'2026-12-22', title:'Without asking which', notes:[
'Signing in asks once whether to remember you on this device. Remembered, the next sign-in takes the GitHub account the browser is signed in to without asking which, and the sign-in outlasts the browser being closed; not remembered, GitHub asks which account each time, and the sign-in ends with the browser. Sign out forgets the choice.',
'Connecting Google Drive, Yandex Disk or Dropbox takes the account the browser is signed in to there, without asking which. Google still asks for its consent, without which a drive connected again would not stay connected.'
  ]},
  {v:'0.37.2', date:'2026-12-22', title:'Set up by one button', notes:[
'A copy of the platform made from a fork sets up its sign-in with one button: its write service has a page, /setup, that asks GitHub to make the GitHub App with the service\'s addresses and permissions already filled in, and takes the app\'s keys back itself. Nobody copies a client id, a secret or a private key by hand, and editors\' saves work from the start. Only an app made by the repository\'s owner or a listed owner is kept; one made by anybody else is deleted. Keys set as Secrets by hand still win.',
'A fork gives CI one Cloudflare token: the account it belongs to is asked of Cloudflare, so CLOUDFLARE_ACCOUNT_ID no longer has to be copied. The setup page\'s address is printed in the run\'s summary.'
  ]},
  {v:'0.37.1', date:'2026-12-22', title:'Read again', notes:[
'Import carries the line under the wordmark. A chart imported, or merged by a Save, kept the line of the chart it replaced and dropped its own; every setting a chart file holds now goes through one list, so Import, Save and Export carry the same ones.',
'A box asked for a pop-up card shows none until its card has words. A template that turned the card on gave every new entry an empty card beside it.',
'A split\'s dot no longer asks the browser to lay the page out on every frame of a carry.',
'A reader downloads less: what only the one editing does (reading a written field back, Import, the long-press menu, the page\'s own dialog, the kinds of medium and the legend\'s own rows edited, a moving picture\'s player) comes only with the editor. The reader\'s program is back to its size at the last cleanup.'
  ]},
  {v:'0.37.0', date:'2026-12-22', title:'Kept closed, shown open', notes:[
'The chart\'s repository may be private. What any reader sees of it, the history of edits, a save as it was, the open suggestions and the files themselves, the write service now reads with the app\'s key and passes on. A reader\'s suggestion is opened by the app on their behalf and still shows as theirs.',
'One address may ask the service for at most 200 of the chart\'s files a minute: plenty to look at the chart, too few to take all of it at once.'
]},
  {v:'0.36.1', date:'2026-12-22', title:'Turned about itself', notes:[
'A character\'s card glows as its portrait does: at a heavier border the light round the card is thinned as the portrait\'s is, and a flat card\'s glow is no longer cut short by its edge. Entries with language tabs, links or templates glow the same way.',
'A lever with a wavy border keeps a straight frame when it is picked. It is drawn in the middle of its box, so a lever turned a quarter turns about itself. Its value stands left or right when the entry is aligned so.',
'On a phone, the entry\'s sheet stands on the keyboard while a field in it is written in, and is never taller than the room above the keys.',
'A split is drawn in the colour its line arrives in, and each line leaving in another colour tints it from the side it joins. It changes as soon as a line does.',
'Any box can have a pop-up card, as a character has: turned on in its drawer or in a template of the node manager, with words of its own, kept open or not, on the side chosen.'
  ]},
  {v:'0.36.0', date:'2026-12-22', title:'Shown, not handed over', notes:[
'On the published site readers are shown a copy of each picture and clip, made by CI once the file is saved: a picture at most 1600 pixels on its long side, as WebP; a clip at most 720p, as H.264 with AAC sound, which every browser plays. Neither carries the original\'s metadata, such as where a photo was taken, and neither is ever made larger. Until its copy is made, a file is shown as it is.',
'The owner\'s and an editor\'s Export carries the files themselves, not the copies.'
]},
  {v:'0.35.0', date:'2026-12-21', title:'Whose it is', notes:[
'In My files every picture and clip has a © in its corner, for whose it is and on what ground the chart shows it: fair use (17 U.S.C. § 107), quotation under Article 32 of the Copyright Act of Japan, a Creative Commons licence, the public domain, or the owner\'s own words. Opened, a file says it under its name, as a wiki\'s page of a file does, with a link to the text of the law or the licence.',
'A reader on the site looks at the chart\'s pictures and clips without taking them: a picture has no Save in its menu, a clip has no download and no picture-in-picture. An Export a reader takes names the files at the site instead of carrying them inside; the owner\'s and an editor\'s Export carries them as before.',
'A Save keeps a drive picture\'s original and a clip\'s first frame, which it used to leave out of the file.',
'On the published site the chart\'s pictures, clips and fonts are passed on by the write service, and only to the site\'s own pages: a picture\'s address copied into another site, or opened on its own, shows nothing. The same holds for files from the owner\'s drives. The site no longer publishes the media folder beside the page.'
]},
  {v:'0.34.4', date:'2026-12-21', title:'Its own name, kept', notes:[
'What the chart is called is saved with it. The name, the description, the line under the wordmark and the words in About were shown as soon as they were typed, but none of them was written into the chart a Save sends, so the owner\'s name for the chart never reached the repository and the next load put the platform\'s name back.'
]},
  {v:'0.34.3', date:'2026-12-21', title:'Said in fewer words', notes:[
'The comments in the code, the README and the notes on how the code is worked on are cut down to what each thing is for: a line or three, without the history of how it came to be, which the changelog and the repository keep.'
]},
  {v:'0.34.2', date:'2026-12-21', title:'Light from under the line', notes:[
'A split\'s dot, a bead where lines merge and the plate of a note or a sum\'s sign, picked out, glow from under the connectors: their glow lay over the line they stand on, and the line looked lit for a finger\'s width either side of the dot.',
'A lever keeps its glow when it is one of several picked, and a switch\'s pill glows with its box.',
'A connector on a merge set to curve carries its callout and its notes along the curve, and its part of a lit merge is lit along the curve too, not along the corner it was drawn through. Onto the end of the bar it comes down under its port and turns once.',
'The glow of a picked line or border is as strong at any weight: a line three times as heavy lit half as much again round it.',
'A switch turned a quarter turns its pill or its lever with it, and a lever with a wavy border draws no wavy box round itself.',
'A split\'s dot is its lines\' colour through and through; its rim was the entry\'s own ink, a black ring round a red middle on red lines.',
'On a phone, the entry\'s sheet stands on the keyboard while a field of it is written in, instead of behind it with a blank strip above.',
'A card cut to its picture and turned on its side is met at its outline: its lines were met in the air beside the picture.'
]},
  {v:'0.34.1', date:'2026-12-20', title:'A new address', notes:[
    'The site moves to https://encyclopediarizomatica.github.io, published from the repository encyclopediarizomatica/encyclopediarizomatica.github.io: the page, the write service and the chart\'s schema name that address, and the chart\'s links to its own entries follow it. What this browser kept for the old address stays with the old address, so the owner signs in once more at the new one.',
  ]},
  {v:'0.34.0', date:'2026-12-19', title:'Rizomatica', notes:[
'The platform is called Rizomatica API now, and this chart Encyclopedia Rizomatica: the chart\'s name is its own (set in About), and the wordmark on the top bar shows it, the words joined by the red dot, broken after it on a phone; a chart that names nothing is called Rizomatica API. The icon is E·R. The platform is renamed all through, not only where a reader sees it: the write service is rizomatica-api, the variables and secrets CI reads are RIZOMATICA_, the built page is rizomatica.html. Nothing kept is lost to it: a variable or secret under its old RHIZOME_ name is still read, every key this browser holds under the old name is copied to the new one when the page first opens, the drafts and the outbox stay where they were, and a picture picked from a drive before the rename is still served by the old service at the address the chart names.'
  ]},
  {v:'0.33.10', date:'2026-12-19', title:'The frame pulled lightly', notes:[
'While a finger pulls the selection frame, the glow is out, as it is while one moves the view or carries entries, and it is back on what the frame picked once the hand lets go. The frame picks again as it goes, and a phone blurs the glow of everything lit afresh on every frame anything over it is drawn, which is where its frame rate went.',
'With #fps the meter also counts frames while the selection frame is pulled, and once it is let go gives their middle rate and the longest of them.'
]},
  {v:'0.33.9', date:'2026-12-19', title:'Every glow carried', notes:[
'A line\'s note keeps its glow while a finger carries it. Its picture was refused because the note is words, so the meter counted 155 of 165; the picture now holds the words too, in the faces the page draws them in, and a note that runs along its line keeps the path it runs along.',
'Glowing pieces the chart keeps hidden until they are wanted are no longer counted among those whose glow must be kept, so the meter reads all of them when all of them are kept.'
]},
  {v:'0.33.8', date:'2026-12-19', title:'A sheet the phone can open', notes:[
'The glow of a carry shows on a phone. A bead where lines merge keeps the pair of entries it joins in an attribute with a NUL between them; copied into the glow\'s picture, it made the whole sheet an SVG no browser opens, and the meter said "The source image cannot be decoded" with 0 of 165 pictures. The picture now copies nothing the page keeps for itself, and leaves out any character an SVG may not hold.',
'A sheet of pictures the browser still cannot open is made again as two halves, down to a single picture, so one piece that cannot show its glow costs only that one. Sheets are at most 2048 pixels square, and a piece bigger than that gets a sheet of its own instead of none.'
]},
  {v:'0.33.7', date:'2026-12-19', title:'The far view carried whole', notes:[
'In the far view, a carry of everything the selection frame holds kept none of its lines: drawn afresh on the first step, they lost the mark that keeps them shown round the frame and stayed hidden until the drop. Such a carry now moves the drawing whole, as it does nearer, and its lines and the pictures of their glow stay where they are.',
'With #fps the meter also says what became of the glow on a touch screen: how many glowing pieces have their picture now and at most, how many were made ahead, how many were lost as their piece was drawn again, and why a sheet of pictures could not be made, if it could not. A line drawn again during a carry gets its picture back, as an entry already did.'
]},
  {v:'0.33.6', date:'2026-12-19', title:'The glow that shows', notes:[
'A carry\'s glow pictures show on a phone. Each was written out as a PNG of its own, which for a big group took longer than the carry lasted, and the glow was out the whole time. Now they are drawn together on one sheet, written as lossless WebP (twice as quick to write), and made again ahead of the carry whenever the view is zoomed.',
'The pictures of what is picked are made again after a zoom, while the page is idle: they are drawn at the scale they are seen, and made ahead at the old scale they were thrown away at the carry and made from scratch. A carry that begins while they are still being made waits for those rather than making them a second time.'
]},
  {v:'0.33.5', date:'2026-12-18', title:'The glow carried as a picture', notes:[
'On a touch screen a carry no longer has the phone blur the glow round the picked entries again on every frame: measured with #fps&trial=noglow, a big group carried at 10 frames a second with its glow and 120 without. The glow of whatever the carry moves whole is drawn once, as a picture, and moves with its entry, looking as it did; it is drawn ahead while the entries stand picked, so it is there from the first step. What has no picture (words that glow, a piece drawn anew on every frame) is unlit until the finger lets go, as in a pan. A mouse keeps the glow as it was.'
]},
  {v:'0.33.4', date:'2026-12-18', title:'Every carry metered', notes:[
'The meter of a carry\'s frames (#fps) counts a carry of the whole chart too. That carry moves the drawing rather than drawing it, never came to where the meter started, and showed nothing.',
'With #fps&trial=noglow (or nolines, nodim, several by commas) the meter runs a trial: the glow round picked entries, the lines or the fading is put out for the carry only, so a phone can say which of them its frames pay for. The chart is drawn whole again once the carry ends.'
]},
  {v:'0.33.3', date:'2026-12-17', title:'A meter for a carry', notes:[
'Opened with #fps at the end of the address, the page shows a meter of a carry\'s frames in its corner: while an entry is carried, the frames drawn over the last second; once it is let go, the carry\'s middle frame rate, its longest frame and how long the drop held the page. It is for measuring a carry on a phone, where there is no profiler to hand.'
]},
  {v:'0.33.2', date:'2026-12-17', title:'Lines may wait', notes:[
'While part of the chart is carried, the entries move on every frame, and a line that would make the frame late may keep its last drawing for a frame or two and be drawn in the next; none waits longer than three frames, a hand held still sees every line in place within a frame or two, and once let go the chart is exact. A group of twenty on a slow phone moves about a seventh more smoothly.'
]},
  {v:'0.33.1', date:'2026-12-16', title:'Let go lightly', notes:[
'A drop draws only the entries it moved. Every other entry was drawn again to find it as it was, and the drawers\' lists with it, though where an entry stands changes nothing they list: the page is held about half as long after letting go of one entry, a quarter less after a group.',
'Carrying the whole chart now and then wrote corners into lines carried in it that an ordinary carry left as they were: the drop routed them among the other lines and entries where they had stood before the carry, which a carry of everything does not draw again.'
]},
  {v:'0.32.10', date:'2026-12-16', title:'Carried as it is', notes:[
'A line between two entries carried together moves as it is from the first frame of the carry, and keeps that shape when they are let go: its corners are written down, as a line laid by hand has them. Routed again, it went round the entries that had stayed behind and came out another shape every time the group was moved.',
'Carrying part of the chart draws less on every frame: an array whose members are all in the hand is moved with them, and one the carry does not reach is not drawn again; either keeps its glow of being picked.',
'The other drives\' windows show MEGA\'s ring as MEGA\'s window does: the same size and colours, grey and turning while a preview waits its turn, then filling in red as its bytes come.'
]},
  {v:'0.32.9', date:'2026-12-16', title:'One window for every drive', notes:[
'Every drive is picked from in a window like MEGA\'s: the way down as buttons, pictures filling their cells, several files marked and put in My files together with Add. Google Drive is looked through here too, rather than in Google\'s own window, which could not be made to look like the others and showed no preview of a file not picked before; connected for the Picker, it asks once to be connected again, for the whole drive. Previews go on coming with the window closed, and are kept: MEGA\'s window is hidden rather than taken away, and every cell of its folder is asked for; the other drives\' previews are fetched a few at a time whatever the window does, and kept in this browser, so the next look shows them at once. Google\'s previews are asked for with the drive\'s own token, so a file shared with nobody shows one too.'
  ]},
  {v:'0.32.8', date:'2026-12-16', title:'Every page in its cell', notes:[
'Six of the owner\'s forty-five pages in MEGA\'s window stayed empty. A picture as large as 64 MB is now fetched whole for its preview (it was 32), the largest one at a time; a fetch is tried three times; a file whose check megajs disputes once every byte has come is shown all the same; and a cell left empty says why when pointed at, with a ↻ to try it again. The window the other drives are looked through in shows the same ring while a folder is read and while each preview comes.'
  ]},
  {v:'0.32.7', date:'2026-12-15', title:'Drawn as it comes', notes:[
'A line drawn out of a split and left to inherit its colour goes on in the colour its line arrives in — a gradient\'s last colour, a colour chosen for it, or the entry it comes from — and follows it as it is drawn: recolour that entry, and every inheriting line after it, through split after split, changes with it.',
'A split is drawn in the colours of its lines, as a merge is: the colour arriving and those going on, left to right, as a gradient — and as one plain colour while they are all the same. Anything else whose gradient would be one colour over and over (a merge\'s bar, a connector, the field\'s ground) is that colour too, with nothing put in the page to work out on every paint.',
'A box\'s chips stand two and a half units apart, clear of each other, rather than so close that their outlines overlapped into a dark line between every pair; a chip, and a link\'s tab, is drawn in the border\'s colour made solid, and its foot runs into the border it stands on.',
'A line with no head runs on to its port under the border, as a line with a head does, rather than stopping at a see-through border\'s outer edge and leaving a seam where it met an entry in an array.',
'The sections of the figures\' card, the flowchart and My shapes, fold open and shut over a moment, as the drawers\' sections do.',
'A sum\'s result grows about its middle as its number lengthens, so the line into it, the operator on the bar and the whole bundle above stay where they were.',
'A connector offers as many places along it as it is long: every twentieth on a long one, every tenth, fifth, quarter or only its middle on a shorter one — places at least three grid steps apart, never nineteen a pixel or two apart.',
'Numbers and signs in a menu are drawn, as its other symbols are, at the one stroke every symbol on a control has: a weight\'s ×0.5 to ×3, the operators of a sum, the 90° on the turn. A bare end is a plain line rather than the word No, the ... under the + and the arrow back in My files are drawn, and the icons drawn at a weight of their own are drawn at the common one.',
'A custom entry\'s picture, in its maker and on its button, is framed on what is drawn: a figure stands in the middle of the stage, not off to a side or squeezed, a figure is shown as large as the plain box, and the plain box is shown as a box rather than the small square an empty entry starts as.',
'Every ✕ in a manager asks first: a category, a tag nothing carries, a reference nothing cites, a sticker, a picture or a font of the chart\'s, a kind of medium or one of its fields, a scenario.'
  ]},
  {v:'0.32.6', date:'2026-12-15', title:'Point, not person', notes:[
'A split is picked as a connector is: it glows, and nothing else on the chart steps back. A reader does not pick it at all.',
'A split\'s ports are drawn as an entry\'s own ports are: paper and ink, the same size and weight, growing the same way under the pointer.',
'A character\'s card and the line to it are drawn at the weight of the portrait\'s rim, not thinner: 2 beside 2 at the stock weight, where they were 1 and 1.2.'
  ]},
  {v:'0.32.5', date:'2026-12-15', title:'Smooth under the finger', notes:[
'Carrying an entry on a phone is smooth: a frame draws again only the connectors that change, and the rest stand as they were. Before, every connector was drawn afresh on every frame, and the page restyled whole for one rule of its stylesheet.',
'A letter typed into an entry on a phone shows at once: the entry written in is drawn again, and its connectors only when it grows, rather than the whole chart on every key.',
'A word typed by a phone\'s keyboard into an entry with a reading is no longer written twice: nothing in the field moves while the word is being composed, and the readings are seated once it is done.',
'Carrying the whole chart is smooth on a phone: with every entry in the hand the drawing is moved as it is and nothing is drawn until the drop, which draws it where it now stands. A group carried moves the lines between its own entries rather than drawing them again.'
]},
  {v:'0.32.4', date:'2026-12-15', title:'Every picture in its cell', notes:[
'In MEGA\'s window every picture shows its preview: a cell is fetched once it is in view, and only while its folder is open, rather than behind every folder opened before it; what came is kept small, so a folder opened again, or the window opened again, draws at once; a fetch that failed is tried once more; and a ring in the cell turns while it waits and fills as the file comes.'
  ]},
  {v:'0.32.3', date:'2026-12-14', title:'One line out, many shown', notes:[
'A split has ports of its own, as an entry has: four small rings round the dot, which show when it is pointed at (on a phone, when it is picked), and a line drawn out of a port goes on from the split. The dot itself is what carries it along its line; pulling it off the line no longer draws.',
'A split goes on from one line, so it takes no second one in; and deleting the line into it deletes the whole of it — the dot and every line out of it — in one step of undo, since a dot divides nothing on its own.',
'A switch\'s lever has its range in two fields, where it starts and where it ends, with the dash between them and a semicolon before the step. A range that starts higher than it ends steps down.',
'Every symbol on the page\'s buttons and menus — the crosses, the arrows of undo and reset, the pencil, the folding triangles, the style bar\'s pictures — is drawn at one weight of line, small enough to tell apart.',
'The window that makes a custom entry fits its picture to its stage on a phone, and the outline\'s menu there shows its picture rather than its code. In the Node manager, and on the figures\' tiles, the pencil and the cross are the small round buttons in the corners that My files has.',
'The + menu, given more kinds than the room above it holds, draws them smaller without their names and then in columns to its left, so none goes off the screen or under a phone\'s bars.',
'A button that changes its look — lit, picked, pointed at — changes it over a moment, and a menu that drops unfolds from where it was opened.',
'On a phone the top bar\'s first row takes as many keys as fit beside the account and Save, and a key that is not there leaves no gap: My files, Suggestions and Export stand by the scenario studio.',
'A portrait\'s card is as wide as its first tab\'s words, whichever tab is shown, and never narrower than its row of chips; its chips light with it. Any entry is widened to hold all its chips, a turned one too.',
'The line under the wordmark shows on a phone too, and is the chart\'s: written in About this chart, with bold, italic, a colour and a face, as an entry\'s words are. A chart that has written none has no line there: the platform no longer puts one chart\'s words under every copy\'s name.',
'From the fourth review: an editor\'s Save made after the owner moved the chart goes to where the chart is now, not to the file it was moved from, which a move leaves where it was.',
'A chart moved to another repository goes in parts, its pictures a few at a time and the chart last, so one with many pictures moves at all; within one repository the pictures are named where they are rather than copied.',
'The history of edits goes on past a move, at the place the chart was moved from, and look opens a save from before it.',
'A lever that steps down makes the chart form 7, so a page from before it refuses the chart rather than count that lever up.',
'The Dropbox keys reach the write service when it is deployed; a pull request\'s checks are handed no Cloudflare token; and a push is called only data against what this repository itself last published.',
'A reader downloads 3 KB less: Save, the outbox, making a template of an SVG and a few other things only the one editing does are in the editor\'s file. And a control drawn as a symbol with no name of its own is called what it does, not by its character.'
]},
  {v:'0.32.2', date:'2026-12-13', title:'Where it was drawn to', notes:[
'A line drawn to or from an entry whose ports are fixed lands on the port it was drawn to — the one pointed at, or the nearest on that side — and stays there; the lines already on that entry keep the ports they were at, where they used to close up round the new one. Two lines put on one port share it.',
'A split draws lines out of itself again: pulled off its line, rather than along it, the dot draws a new connector out of it, as a strip of an entry does. Carried along the line it still slides along it, and Ctrl still takes it anywhere.',
'A split left with no line going on out of it, its last ones deleted, goes with them, in the same step of undo; and a split styled before its style bar went is drawn as a split now, the size it is and in its line\'s one colour.',
'A picture in a set of picked entries is lit like the rest of the set.',
'The step and range fields of a switch\'s lever are the height of the bar\'s buttons, small and written in the bar\'s own face.',
'The owner\'s own kinds in the Node manager show their ✎ and × on a phone, where there is no pointer to bring them up.',
'The alignment grid\'s key moved to the row of tools under the top bar, beside the guides and the hops.',
'A portrait\'s card, lit when its entry is, is lit as one with its stub, round its border as it is drawn — double, wavy or dashed — rather than as a rectangle of its own.'
]},
  {v:'0.32.1', date:'2026-12-13', title:'Lighter from the drives', notes:[
'A picture added from Google Drive, Yandex Disk, Dropbox or MEGA is kept on the chart as a lighter copy — no longer than 2048 on its longer side, as WebP — made in the owner\'s browser as it is picked, with the file on the drive beside it as its original: opened with a double click, the picture shows the copy at once and then the original, as big as it is. A picture that moves, or one the copy would not make lighter, is kept as it is.',
'A big picture on MEGA, which the service decrypts only a part at a time, is read in parts, so one past 4 MB can be put in; one that cannot be read is not put in, and says so.',
'A clip added from a drive keeps its first frame, shown in My files, on the chart and in the window before the clip has come.',
'A press on an entry\'s drawing that outlived the entry, or on a set naming such an entry, threw in readers\' browsers (the faults list of 1.12 and 8.12); it now carries only what the chart still holds.'
]},
  {v:'0.32.0', date:'2026-12-09', title:'Where it lives', notes:[
'A fork of the platform publishes itself without a file of ours changed: CI works out where the copy lives from where it runs (tools/where.py) — the Pages address, the write service on the fork\'s own Cloudflare account, the repository, and its owner as the one who may edit — and writes that into the page in place of the original\'s addresses. Repository variables (RHIZOME_SITE, RHIZOME_API, RHIZOME_DATA, RHIZOME_OWNERS, RHIZOME_EDITORS) say otherwise where needed, and a fork does not copy them, so it can never inherit the original\'s service, owner or chart.',
'The chart can be kept in another repository than the site\'s: `data` (owner/name/path/chart.json@branch) says where, Save commits there, the history of edits is that file\'s, and suggestions are that repository\'s issues. Without it the chart is src/chart.json, as it always was; the original site changes nothing.',
'The write service\'s own secrets can be kept beside the code, as Actions secrets named RHIZOME_ and the secret\'s name, and are handed to the service on every deploy; a service with no session secret is given one, once.',
'A fork starts with an empty chart. Its chart is kept in data/chart.json, which is not there until the first Save, so a fork no longer opens with the original\'s chart; the page draws nothing and the owner, signed in, has the whole editor at once.',
'The owner says where the chart is kept, from the page: the first Save of a chart with no home asks — the fork itself, or any repository the GitHub App may write to, at any file — and About shows where it is kept now, with a way to move it, pictures and all, or to open a chart already kept somewhere else. The choice is the site repository\'s RHIZOME_DATA, written by the write service, which reads it again on every save, so a move counts at once; the site is asked to publish again after a move and after each Save to another repository. It needs the App\'s Variables and Actions permissions (read and write).'
  ]},
  {v:'0.31.1', date:'2026-12-09', title:'A point on the line', notes:[
'A split is a point on its connector, not an entry: the chart\'s file keeps splits in a list of their own (form 6, older files open as before), and a split no longer wears an entry\'s style bar, opens no entry panel and has nothing to cut, copy or paste — held, it offers a new line out of it and Delete, which joins its line again.',
'A space typed at the end of an entry\'s words is drawn, so the box grows with it.',
'On the style bar the border\'s line, weight and corners stand side by side, as do a connector\'s line and weight and its two ends. Weights go up to ×3 by halves, ×2.5 among them, and stay inside their buttons. The corners\' button is a drawing: a sharp corner, and a round one while it is pressed. The quarter turn is a drawing too.',
'A faded connector, and a merge\'s beads while one is carried, no longer show the line through the arrowhead or the bead.',
'A double click in an entry puts the caret where it was clicked; a reading over the words is written in only when that is what was clicked.',
'Changing an entry\'s language tab is animated: the tabs swell and settle and the words come in.',
'A character\'s card grows to a long word in it, and an empty language tab makes a small card. A portrait is taken a little wider than the part chosen, so a thin border leaves no gap round it.',
'Ctrl+S pressed straight after Esc in an entry\'s words saves them: the closed field no longer keeps the keys.',
'With a thing in focus, a double click on the ground of its style bar holds the bar open — its frame turns orange — until it is double-clicked again or the focus moves.',
'A switch\'s bar is the range in one field, with its dash put in by itself, the step, and a square for each position with its value on it. A step of nought, or one that runs past the range, is put to the nearest that fits, and a switch is always square.',
'The custom node maker has a Multi-connecting switch: on, an entry of that kind can be joined to the same entry more than once, each connector a line of its own with its own look and its own way, side by side rather than one over another. Two plain entries are still joined once.',
]},
  {v:'0.31.0', date:'2026-12-08', title:'In parts', notes:[
'A clip from MEGA plays in Safari and can be wound on: the service answers it a part at a time, as it does the other drives\' clips, rather than whole — which Safari would not play at all, and which held a large file twice over in the service\'s memory.',
'A drive\'s SVG is no longer passed on as a picture: from the service\'s own address it could run as the service. Every file the service passes on now carries a policy that lets nothing in it run.',
'A lever answers the arrow keys, Home and End, and a switch or a lever pressed from the keyboard keeps the focus, so it can be pressed again.',
'On the owner\'s device, an editor kept for editing with no signal is let go two releases later, as the program is, instead of every release leaving one behind for good.',
'Each save in About\'s history of edits can be looked at as the chart it was: “look” opens it in a tab of its own, read-only, with what has changed since marked on it — gone since in red, added since as a dashed green box, changed in amber, only moved in blue — and Then and Now to flip between the two.',
'A reader\'s press on a switch, a lever or a scenario\'s step with a number draws only the entries it changed, rather than the whole chart again: at 600 entries, 6 ms in place of 126.',
'The reader\'s page is lighter again (207 KB to download rather than 217): more of the editing waits until the owner or an editor signs in.',
'An empty folder in MEGA\'s picker says it is empty, rather than showing the owner what MEGA sent.',
'Behind the page: the chart\'s file and what a chart that counts comes to are one piece of code shared by the page and the write service; inside the page an entry has its fields named; the write service is in files by what they do; every comment that names something in the code is checked against it; and twenty checks press the page as a person does, in Safari\'s engine too.',
]},
  {v:'0.30.8', date:'2026-12-07', title:'In its own face', notes:[
'Writing in an entry set in another face, the box grows with every new line, the caret stays on it, and the box does not shrink back after a pause in the typing. A face, a size or a colour given to the whole text is put inside each line rather than round all of them, and an empty last line is no longer saved with the words.',
'The in-entry toolbar keeps one width whatever face it names, so picking a face with a long name no longer folds it into two rows over the words.',
'In MEGA\'s picker a picture MEGA keeps no small preview of — one uploaded by a tool that makes none — shows the picture itself.',
]},
  {v:'0.30.7', date:'2026-12-05', title:'Seen up close', notes:[
'In MEGA\'s picker files show their previews, and every file picked from Google Drive says its format.',
'A double click on a picture or a clip — an entry\'s picture, a card\'s, a figure in a text, a file in My files — opens it over the page to look at: the wheel brings it closer, a drag moves it, Esc puts it away. Stickers stay as they are. A link to a clip on YouTube, Vimeo, Rutube, Dailymotion or VK Video is put in as that site\'s own player.',
'A connector can be made lighter or heavier, from ×0.5 to ×3, and so can a wavy or a double border and line. A character\'s weight is its whole card\'s, not only its portrait\'s, and a link\'s can be changed too. Weights are written as ×0.5, ×1, ×1.5 and so on.',
'A link can be wavy. Under the pointer, a link that several links lead to shows a preview of each, to pick and go to. A link can show a letter, a number or a short word of its own in place of the arrow.',
'A switch\'s style bar works, and its range and step are on the bar itself rather than in a menu of their own.',
'Writing in an entry, the caret is on the words again, not a row of the toolbar below them.',
'A character\'s card shows its language tabs above it, and shows the tab chosen.',
'In My files a picture or a clip can be taken out of the chart with its cross, and Fonts open and close without jumping. My files, Suggestions, Import/Export and About light up on the top bar while open, and both halves of a pair like Undo and Redo light up alike.',
'The ports of an entry with ports of its own take the pointer more easily.',
'Dropbox can be connected in My files, like the other drives.',
'Picking one number of a sum lights the whole sum.',
]},
  {v:'0.30.6', date:'2026-12-05', title:'Seen before picked', notes:[
'MEGA\'s picker shows every folder and file of the drive, whatever order MEGA lists them in; an empty folder says how much MEGA sent.',
'Previews of pictures and clips show in the cloud drives\' folders: they were asked for lazily before they were in the page, so never at all.',
]},
  {v:'0.30.5', date:'2026-12-04', title:'Either way', notes:[
'A switch is set up from its own style bar, not a right click, and its stick travels from left to right. It has one plainer look; the slider and the dial are put away for later. Picked, it glows as one drawing.',
'Every operator of a sum of three numbers or more stands on a joint of its own.',
'A note carried along a connector round a bend stays on its side of the line.',
'A picked connector stays picked when one of its ends is carried to another port.',
'The top corner grips of a picked entry take the pointer every time: the style bar and the side strips no longer cover them.',
'The theme button shows a sun in the light theme and the moon in the dark.',
'On a computer the scenario studio opens under its button. A scenario can set a number entry to a number.',
'On an entry with ports of its own, only the port under the pointer lights. The default entry\'s preset can be turned into a custom entry. In the maker, ports and a size of its own are each behind a switch, and the size is counted in cells of the grid.',
'An entry\'s border can be made lighter or heavier.',
'A figure of several closed pieces draws, and takes a press on, every piece, and glows as one.',
'Cloud drives open in a window over the page, with the account you are signed in as, a way to switch it and to sign out. The buttons are the drives\' logos, with a tick once connected and a cross when connecting failed. Signing in as the owner signs the drives in again. Yandex Disk files show their pictures and open; files from the drives say their format. MEGA opens in a picker of its own: sign in there (a two-factor code too), look through your folders with previews and pick several files; the account is kept like the others, and a public link can still be pasted.',
'An array\'s hatching no longer makes a hole of negative height for an entry just under it.',
]},
  {v:'0.30.4', date:'2026-12-01', title:'One at a time', notes:[
'While one thing is picked or being written, every other entry\'s and connector\'s menus, grips and points stay away under the pointer.',
'A switch can be resized by its corners again; picked, it glows as every other entry does, with no frame.',
'An array\'s hatching and frame stand closer to the entries in it.',
'A link has no corner grips.',
'An entry with ports of its own lights only its ports under a connector\'s end. An end carried to another of its ports takes it, and where an end is there already, the two change places; every other end stays where it was. Which port an end is at is kept with the connector. The head at such a port sits square on it.',
'The caret in an empty comment stands straight.',
'Deleting a template or a figure of your own asks first. The maker of custom entries offers your own figures beside the program\'s.',
'Node style is gone from an entry\'s editor: a kind is chosen when the entry is made.',
'The toolbar is larger on a computer.',
'Media can be searched, and every search field says Search….',
'A fold pressed again while it is still closing opens again rather than glitching. Every file in My files says its format.',
'A tag is dropped onto the entry under the pointer: that entry alone, or the whole selection when the entry is in it.',
'The heads of the figure menu fold. Templates is My shapes, its upload is a + in its head, and your shapes are in My files as SVG.',
'The buttons of the cloud drives are back in My files.',
'The eyedropper takes a pixel from anywhere on the screen where the browser allows it, copies its colour, and the pencil writes in it until the button beside it gives the pencil its own ink back.',
'The menu of kinds is the Node manager: every kind in it can be taken out of the + menu, the program\'s own as well, and the + menu stays open behind it.',
'A scenario\'s condition can be joined by AND and OR to others, and each turned round by NOT; AND binds first. Its entries are shown as they are drawn, with their id; a press flies to the entry, a double press empties the place.',
'The GitHub sign-in button stands where the avatar will, a rounded square.',
'Two ports facing each other across a gap too narrow for a step that leaves the arrowhead its whole stretch go round instead, as they do when there is no gap at all.',
'The media menu of a note\'s insert has no delete, and Media has its own icon.'
  ]},
  {v:'0.30.3', date:'2026-12-01', title:'Shown, not named', notes:[
'A picked lever is framed as a caption being written is: a thin grey dashed line. Its menu has a range, from the first value to the last, and a step: the positions stand for the values from the first by the step, at most eight of them, so how many there are and where it starts are no longer asked, and the block shows the value. A chart\'s levers keep counting from one by one until they are given others.',
'A number or a sum is never smaller than the chart\'s cell, the size of a small a in Arial at 11.5.',
'A sum\'s connectors offer no Unmerge, in or out. Its operator is picked from a list of the six it knows, not written, and it stands on the joint of the two lines, where the point was.',
'A note or a callout on a merge\'s line wears the line\'s gradient, its border and its words alike, not the first colour alone.',
'In the maker of custom entries the figures are pictures to press, the outline and the corners are the style bar\'s own menus with no words, and the size is no longer asked: it is set on the chart, as any entry\'s is.',
'The colours inside an entry are called Fill in every menu that sets them.'
  ]},
  {v:'0.30.2', date:'2026-11-30', title:'Made by hand', notes:[
'The background\'s colour is set as an entry\'s colours are: a square for each, pressed to change it and emptied to take it out, and a dashed square after them that adds one. One colour is the field\'s; a second makes the field a gradient, and each after that joins it. There is no Solid or Gradient to choose.',
'Every dot grows and shrinks back over the same moment: a callout\'s dot now shrinks as smoothly as it grows, a split\'s dot grows under the pointer, and the dots of a connector\'s bends grow as they are pointed at.',
'The icon in the browser\'s tab is round.',
'In a kind\'s preset the face and the size are the text toolbar\'s own controls, and the way back beside the size gives back the size only; there is no way back for all of it. A sum\'s operator stands over the joint of its two lines, beside the arrow.',
'Giving words another face, or another size, leaves them picked, so the next format goes on the same words. While an entry\'s words are being written, nothing else on the chart puts up its bar, its grips or its card.',
'Picking an entry joined to an array lights the array and every entry in it, not the frame alone.',
'An entry\'s box closes on small capitals as they are drawn, so words in them no longer run past the border.',
'The few pixels between a bar and what it stands on belong to the bar, so the pointer crossing them no longer loses it.',
'Custom... is always among the special entries and opens a maker: the entry as it will be drawn on top, and under it its name, figure, border and fill, outline, corners, size and ports. Saved, it is among the special entries and in the + menu, and its button shows it drawn as the chart draws it; the ✎ on it opens it in the maker again. Ports are set there, and in an entry\'s menu only on an entry made with them.'
  ]},
  {v:'0.30.1', date:'2026-11-30', title:'As it was drawn', notes:[
'A lever is drawn as the owner\'s sketch has it: a block with the position it stands at written in it, counted from one, and a stick with a ball and a collar under the ball, upright at the first position and leaning to the right at the others. There is no box round it; picked, it shows a dashed frame where its box is. Its menu counts the positions from one too.',
'A number and a sum are the size of what they hold, as an entry left to size itself is, and like a link they open no drawer of settings or notes. A sum counts as a number is typed, digit by digit. Between two numbers there is one operator, on the second one\'s connector; the first is taken as it is. A sum left with fewer than two numbers, by a connector or a number taken away, goes with it, in the same step of undo.',
'Two numbers joined put their sum over the middle of the two, the bar between them; where that is taken, under the bar between the two, then under them, then above a bar laid under them. Two numbers one over the other have the same four turned a quarter, starting on their right.',
'Small capitals are measured as small capitals, so the words after them keep their gaps.',
'A scenario can begin when a lever is switched to a position, or when a number or a sum comes to hold a number, each with its value in the studio. The two triggers of a pill switch say on and off.',
'The special entries and the templates open in a window of their own over the chart, as About does, and Escape or a press beside it shuts it.',
'What the selection frame holds stays drawn as it is when the chart is seen from far away; everything else is gathered into its patches as before.',
'A kind\'s preset is the border\'s colours and the ground as the drawer\'s squares, each with its way back, and under them one bar: the border, the corners and the words\' side as the style bar shows them, the face and the size.'
  ]},
  {v:'0.30.0', date:'2026-11-29', title:'Kinds of their own', notes:[
'In the scenario studio each scenario has a name, «Scenario» and its number until it is given one, and folds to its top line with the ▸ beside it. On a phone the studio is a little smaller and stands clear of the tabs on the left.',
'In My files the mark of Fonts reads «Aa» again, not «AA».',
'Small capitals are a format of their own, with a button after strike that shows a large and a small capital.',
'At the foot of the + menu a flat «...» opens a card of special entries: Link, Switch and Math, and under Custom the templates saved from entries. Pressing one there puts it in the + menu, or takes it out again; Link is there only once it is picked. A template is called «Custom» and its number until it is renamed with a double press in the card.',
'A switch is an object of its own: a box with no words, which connectors can be drawn to and from, and a press moves it on to its next position, round to the first after the last. It looks like a lever on a block, a slider or a dial, has from two to eight positions, and may wear a colour of its own at each; Switch in its menu sets them. A reader moves it with a press; in the editor it takes a double press, as a link does. A pill switch a chart already holds is drawn as before.',
'Math (a trial): an entry holds one number and nothing else. Two numbers joined make a result of their own to the right of them, drawn into it as a merge is, with an arrow out to it; a number joined to a result is one more term of it. Each connector says how its number is counted, by an operator and nothing else (+ to start with, or − × ÷ ^ %), and the numbers are counted as a calculator counts them: powers first, then × ÷ %, then + −, each in turn from left to right and then top to bottom. These connectors take no callout and cannot be split, and a result is worked out, not written.',
'The history of edits says what a save did and to what: «entry "Optimus" moved», «connector "A → B" changed», and counts instead when a save did more than six things.',
'On a phone, two fingers move and zoom the map while the selection area tool is in the hand; the frame a first finger had begun is let go.',
'A new entry\'s id is short, n1, n2 and on, rather than made from the words it was first given. A chart from before has its ids made short as it opens, with everything that names them; the old ids are kept beside them, so a link to an entry made before still finds it.'
  ]},
  {v:'0.29.1', date:'2026-11-29', title:'One colour where they meet', notes:[
'Pressing the reading button makes the entry taller at once, to make room for the reading, and the reading waiting to be typed has no dashed box round it.',
'A colour that is partly see-through is laid down solid on an entry\'s border and on a connector, as it already was on an arrowhead: where a head, a line and a border overlap they are one colour, not darker where they cross. An array\'s frame stays see-through.',
'A picked connector\'s end grip is drawn in the shape of its end, a head, a T or an open head, or a dashed head where there is none, and is taken hold of by the same round under each. No corner\'s mark is drawn over an end grip.',
'A merge\'s arrow leaves the bar by a short stretch of the same length wherever its entry stands, so the first stretch no longer slides sideways as the entry is carried.',
'Opening or folding a kind in My files no longer makes the headings below it jump, and on a phone the wordmark and the search no longer slide while the keys are put away or brought back.',
'To whoever can edit, a caption\'s edge is shown as a dashed line. Readers and pictures of the chart do not show it.',
'In the text toolbar, the underline, reading, sticker and reference buttons are square, like B, I and strike.',
'On a phone, signed in, the account\'s picture is at the right of the bar, Save is on its left, and how the chart stands is under them.',
'The eyedropper is drawn as a dropper, with a bulb and a drop, and no longer looks like the pencil.'
  ]},
  {v:'0.29.0', date:'2026-11-28', title:'Room for the head', notes:[
'Wherever a connector turns before the entry it goes into, the stretch it comes in on holds its arrowhead, the corner behind it and a little line between, in every arrangement: the head no longer covers the whole of a short last stretch. Two entries out of line with too shallow a gap for that are joined by an L instead.',
'Between two entries facing each other out of line, the step turns a stub\'s length out of the first entry and stays there: carrying the other entry away, nearer or sideways changes only the stretch into it. With corners set by hand, the stretch that grows is the longest one running the way of the carry, so the short stub at either entry keeps its length.',
'Signed in, the way out is a small square over the lower right corner of the account\'s picture. Save is square.',
'The reading button shows «ruby» over «abcd». The sticker button is a plain smiling face, and in My files each kind has its mark before its name: the face for Stickers, an empty picture for Images, the same with a play mark for Video, and «Aa» for Fonts. The hops button shows a line arching over an arrow.',
'Typing a colour into the background\'s code box no longer closes it after the first character that makes a colour.',
'The history of edits lists only the chart\'s own saves, one line each as a wiki\'s recent changes are: under the day, the version, the time, how much was added or taken away, who, the change and what has come since, and what the save did.',
'On a phone and any other screen with no pointer, nothing on the page is styled for a pointer resting on it, so a key or a row no longer stays lit after it is tapped.',
'A picked connector\'s end is its own grip: its arrowhead, or a dashed one where it has none, grown under the pointer, rather than a square beside it. While it is carried over its entry, the connector is drawn where it would go on the port under the pointer.',
'An array\'s hatching keeps clear of the gap between a member and the frame, and of a member\'s corners, where it used to run on in slivers that made the member\'s border, and the connectors beside it, look see-through. An entry carried over a hatched array clears the hatching under it as it goes.'
  ]},
  {v:'0.28.1', date:'2026-11-26', title:'The last stretch', notes:[
'When an entry with corners set by hand is carried, the stretch that grows or shrinks is the last one running the way it is carried, the one nearest the other entry; the corners before it go along. The short stretch out of the carried entry keeps its length, where in 0.28.0 it was the one that grew.',
'The selection frame\'s sides and corners are taken by a finger as well as by the pointer, anywhere along a side and over an entry too; a phone\'s press used to carry the whole frame instead. While the frame is in the hand, Pick, Add and Take away say what the next frame does, for a screen with no Shift or Alt.',
'A reading put on with nothing selected goes over the word the caret is in, and pressed again in or just after a reading it puts the caret in that reading: it no longer adds «word». A new reading is shown as a dashed box to type into, and the caret goes there; where a browser will not keep a caret in a reading, a small box over the word takes the reading instead.',
'A card cut to its picture is met on its left and right sides at its body, spread over the words, and its tabs stand on the body rather than over the picture.',
'Taking the picture off a card leaves the card\'s body: a height set by hand loses the picture\'s band instead of keeping it as empty paper over the words.',
'On a phone a drawer is as wide as on a wide screen, no longer the whole width of the phone, and as tall as before 0.28.0.',
'The Switch and templates of one\'s own are set aside for now: + and the menu of an entry no longer offer them. A switch or a template a chart already holds is still drawn and still works.'
  ]},
  {v:'0.28.0', date:'2026-11-25', title:'Each side its own', notes:[
'A picked entry with language tabs or a link tab glows as one shape: the glow goes round the outline and its tabs together, without a seam of light where a tab meets the border.',
'The lists of rule kinds for underline and strike show only the line, and the button itself shows the kind it will draw. Choosing a kind for the underline no longer changes the strike\'s, and a word both underlined and struck in two kinds is drawn in both.',
'A reading over a word takes only the word\'s size: not its bold, italic, colour or rules. A new reading is empty instead of saying «reading», and goes away when it is left empty.',
'In card layout with «Cut the frame to the picture», connectors meet the card\'s body, under the picture.',
'On a phone a drawer opened from its tab takes the whole height of the screen. On every screen the line of a tab no longer shows inside the drawer it opens.',
'The field\'s ground can be a gradient: Gradient beside the colour brings a second square, and + adds more colours, up to eight.',
'A dashed, dotted or dash-dotted border is dashed side by side, and a connector leg by leg: each side and each leg starts and ends on a whole dash, so every corner is one dash turning it.',
'When an entry with corners set by hand is carried, the corners between it and the first stretch running the way it is carried go along with it, and that stretch grows or shrinks; before, they stayed where they were and the line stepped sideways beside the entry.',
'A selection frame in the bar under the top bar: drawn round what to pick, it stays, its sides and corners make it larger or smaller, a press inside carries the frame, and what it touches is picked as it goes. With Shift a new frame adds to what is picked, with Alt it takes away.',
'A Switch in the + menu, and Switch in the menu of any entry: an entry that is 0 or 1, with a pill beside it that a press flips, for a reader too. Each state has its own words on the pill, 1 may have a colour of its own, and scenarios can start when a switch is switched to 1 or to 0.',
'Ports, in the menu of an entry, fixes how many ports each side has, evenly spaced, and connectors meet the entry only there; a side with none gives way to one that has some. Save as template keeps an entry\'s look, size and ports, and the + menu offers it after the kinds, with a × to forget it.',
'The editor\'s background menu and the new tools come with the editor\'s file, so what a reader downloads stays under its ceiling.'
  ]},
  {v:'0.27.3', date:'2026-11-24', title:'Where the pointer is', notes:[
'The text bar of an entry and of a note is drawn as a word processor\'s: B in bold, I in italic, the strike as a struck «ab», a reading as a small «ruby» with its reading over it. Underline and strike are split buttons, the rule\'s kind picked from the arrow on their right and shown on the button itself.',
'The size is a short field of numbers with a reset beside it: a click opens the sizes, a double click (a tap on a phone) lets a size of one\'s own be typed. The face is a list of names, each written in its own face, without «Face…», «clear» or a kind in brackets.',
'In References the bold and italic keys and the style list are the size of the rest of the bar, and light up under the pointer.',
'An entry\'s words are typed over the entry\'s own drawing: what the field shows is the drawing itself, with only the caret and the selection over it, so underlines, stickers and readings no longer jump when the field opens or closes.',
'Categories of tags, kinds of media and the sections of My files fold and unfold smoothly, and the text in the drawers no longer twitches upward when they open.',
'The wheel over the overview in the corner brings it closer or further, without moving the chart.',
'On a computer, a click on + keeps its menu open, lit, until the next click, and so do more shapes and presets. An entry picked from it rides under the pointer and is put down where it is pressed; a paste goes under the pointer too. More shapes are larger, in pages turned by a swipe or the wheel.',
'A scenario that starts when an entry comes into view no longer starts when a menu was over the entry and goes away. Picking an entry for a scenario no longer opens its text.',
'A moving picture an entry wears is set moving, still or moving on hover from its tile in My files, as stickers are.',
'A connector with no arrowhead meets a see-through border in its middle, instead of running under it and darkening it. A connector of an amalgam drawn in a gradient lights up like any other.',
'On a phone the bar at the foot no longer slides sideways as the top bar folds away; on a computer the top bar keeps its spacing in the reader\'s view. The search reads «Search…», the uncategorised tags light up within their own field, and «Written as» in Media is one line high.'
  ]},
  {v:'0.27.2', date:'2026-11-23', title:'Behind the door', notes:[
'An editor\'s Save can be committed by the site\'s GitHub App itself, once the app\'s own key is among the service\'s secrets (GITHUB_APP_ID, GITHUB_APP_PRIVATE_KEY): an editor then needs no access to the repository at all, and the service is the only way their edits reach it. Until now an editor had to be able to push, which let them change the code and the settings past everything the service holds back.',
'The notes in the margin are put together stroke by stroke when two saves meet, so strokes drawn on two devices no longer collide, and an editor\'s strokes are saved with the rest of their edit instead of being left out with the settings.',
'A picture or clip from a drive keeps working after the service\'s session secret is changed, once FILE_MARK_SECRET is set to the secret\'s old value first.',
'Each Save from the site is named in the history by what it changed — "Chart: 2 entries added, 1 entry changed" — instead of the same line every time.',
'The language button appears once a language other than English is mostly translated. Russian was offered with nothing translated yet, and choosing it changed nothing.',
'Six pictures the chart no longer shows (851 KB, among them the two GIFs replaced by WebP) are no longer published with the site, and the chart check names any such file from now on.',
'The checks hold what a reader downloads to a ceiling, and refuse any constant of the editing parts read by the rest of the program, which on the site would have thrown on a reader\'s screen; five such constants were moved to where every page has them.',
'Google Drive can be picked from in Google\'s own window, once the service has the Picker\'s key and the project\'s number (GOOGLE_PICKER_KEY, GOOGLE_APP_ID): the service is then given only the files the owner picks, not the whole drive. A drive connected before asks once to be connected again.',
'A reader downloads a twentieth less of the program: what of five parts a reader never runs — carrying an entry and its grips, writing in a text, the add menus, the style bar — now comes with the editor, only to the owner and editors.'
  ]},
  {v:'0.27.1', date:'2026-11-23', title:'One after another', notes:[
'A scenario set off by an entry coming into view plays every time the entry comes into view again, not only the first time, unless it is told to play once. An entry counts as in view only when the reader can actually see it: at least half of it on the screen and not under the top bar, a drawer, the entry sheet or another entry.',
'Scenarios set each other off: one can start when an entry finishes an animation, when an entry appears or disappears, or when the chart opens, so one entry coming into view can make a second animate and a third disappear after it.',
'Each step of a scenario can wait so many seconds after the step above it, or after what set it off.',
'On a phone the status of the chart (unsaved, saving, saved) stands to the right of Save.',
'Citations can be set in bold, in italic or both, with two keys beside their colour and brackets in References.',
'The field on an entry follows the drawing\'s letters along the whole line: where a browser spaces the letters a little differently from the widths the drawing measured, as a phone\'s can, each line of the field is spaced to lie on the drawing\'s letters.',
'On a phone the toolbar no longer turns white while the bar above it folds away or comes back.',
'The reader\'s view is an open book with an eye over it, and the patches from far away are a stack of layers.',
'A connector drawn as it was keeps its drawing after an edit, as an entry already did: the browser lays out only the lines the edit changed, which on a chart of six hundred entries is a few milliseconds off an edit.'
  ]},
  {v:'0.27.0', date:'2026-11-22', title:'Anyone\'s own', notes:[
'What the chart is called, the sentence a link to it shows and the text at the top of About are the chart\'s own now, not the platform\'s: the owner writes them in About, under «The chart\'s name and description», and they are saved, imported and exported with the chart. The name is the tab\'s title, the name a pasted link shows and the name of the app a phone keeps.',
'A copy of the platform may live under a path, https://<login>.github.io/<repo>, as well as at the root of an account: the page is the site at the address the config names or below it. One account can publish as many charts as it has repositories.',
'A copy may have no write service at all: with no service in the config the site is read-only for everybody and CI deploys nothing, and the chart changes by a commit of src/chart.json. DISTRIBUTING.md says how, in about ten minutes.',
'The site publishes its chart as data beside the page, at chart.json, named against the schema published with it, so another page or a script can read it.'
  ]},
  {v:'0.26.5', date:'2026-11-22', title:'Over and under', notes:[
'A note on a curved connector stays where it was put along the curve when an end of it moves, instead of flying off far from the line.',
'Where two connectors cross, the hop is part of the line itself, so the line runs into it and out of it without a gap or a notch, a double line hops with both its rails, and dashes run on over it. A wavy line hops too, laid flat for half a wave either side.',
'A button beside the guides turns the hops off and on for the chart; it is kept with the chart and undone as an edit.',
'The blur under an entry marked 18+ stays on while a finger moves the chart.',
'The list of how citations are written is only as wide as its widest choice; the footnote is written ¹.',
'The language is chosen from a menu: each language by its flag and its own name, the one spoken ticked.',
'A kind\'s preset card opens level with the button whose gear opened it, rather than at the foot of the column.',
'About has the history of the chart\'s edits, as a wiki page has: each edit by when, by whom and what it was called, with what it changed, everything since, and the chart as it stood, on GitHub.',
'The field can have a colour of its own, or a picture laid on it to fill it or repeated: Background, in the menu over open paper.'
  ]},
  {v:'0.26.4', date:'2026-11-22', title:'Picked by the area', notes:[
'The language buttons wear the same flag emoji as an entry\'s language tabs.',
'On a phone the top bar is laid out as on a computer: the working keys on the left, in two rows, and the account, Save and the language on the right. The toolbar under it is a row of its own across the screen.',
'The drawers on the left each take a fifth of the edge again, though there are four of them now.',
'On a phone the top bar goes in two steps as the chart is carried up: its upper keys first, and the toolbar under them once the chart is carried on further. Carried down, both come back. The wordmark and the search stay.',
'The card of figures beside Default is smaller, and the author\'s own templates are in pages of eight, turned by arrows over them; the page slides across. The triangle that opens the card turns towards it as it rises into place, and a kind\'s preset card rises the same way.',
'With the pencil or the eraser in hand, a second finger on the chart puts away the line being drawn and moves the chart instead.',
'The style brush is put down after one press. Pressed beside the entries rather than on one, it draws an area, and gives the look to every entry wholly inside it, or every connector with both ends inside it, in one step of undo.',
'A tag carried out of the Tags drawer onto the chart while entries are picked goes on every one of them, in one step of undo; the tag under the pointer says how many.',
'The words in the field over an entry are painted on the same pixels as the entry\'s own, line by line, at a screen density of one and of two; at other densities they are at most one device pixel apart.'
  ]},
  {v:'0.26.3', date:'2026-11-21', title:'As it is drawn', notes:[
'An entry\'s words look the same while they are being written as when they are drawn, letter for letter: the readings over words, underlines and strikes, a larger word in a line, several lines, lists and dividers all stand where the drawing puts them, and the field is laid on the drawing by its first letter.',
'The languages are picked by their flags on the top bar: the American one for English, the Russian one for Russian.',
'A kind of media shows its line as it will be written, under its fields. The words between the facts are written in place in that line, and a field is carried by its grip, in the list or in the line, to stand elsewhere; the line follows.',
'Every + that adds something is the same drawn plus, centred in its square, rather than a typed character.',
'The browser suite draws a chart of its own, tests/fixtures/chart.json, in place of the owner\'s, so a chart changed by Save, or a copy with a chart of its own, never turns a check red.',
'The code of the page is under the MIT licence (LICENSE), and NOTICE says what it does not cover: the chart\'s own content, its franchises and brands, pictures, video and fonts, which belong to their owners. About says the same in a paragraph of its own.',
'A special tag, NSFW, for an entry whose media are not for minors. A reader sees such an entry, its scenery and its ground lightly blurred under a round 18+ badge as tall as the entry; one press lifts the veil, and the entry can then be picked as any other. Once it is out of sight it is veiled again. To the author the badge is only as faint as a hidden entry.',
'The top bar is two rows. The first holds the theme, the grid, the patches, the overview, reader mode, the scenarios studio, My files, Export, About, the search, the counts, Save, and the language over the way in or out. The second, a thin row under it, holds undo, redo and the guides, then the pencil, the eraser, the eyedropper and the style brush.',
'The eyedropper copies the colour of whatever it presses: the fill where there is one, the line where there is not. The code goes to the clipboard, and the button keeps a square of it in its corner.',
'The style brush takes the look of the picked entry or connector, and gives it to every entry or connector pressed after it: borders, ground, corners, face, size and alignment for an entry, and line, ends, path and colour for a connector. Each press is one step of undo. Escape or its button puts it down.',
'The overview is a button on the top bar instead of the fifth drawer on the left. Shown, it stands at the bottom left over the coordinates and can be carried by its dots; it goes back to its corner each time it is shown again.',
'The counts on the top bar leave out captions, links and pictures, and the links between them.',
'In the + menu, Default, Character and Link each have a gear that says what a new entry of that kind starts as: the border colour, the ground, the kind of border, the corners, the face, the size and the alignment, each with a way back to the page\'s default. Default\'s preset is what its figures and templates start as too. The figures open from a triangle where the gear was.',
'References can be written [1], (1) or as a bare 1, picked in the References drawer beside their colour.',
'NSFW stands in the Special category of the Tags drawer even before any entry wears it, and every tag that can be carried has the six dots that media fields have.',
'The scenarios studio, its first step. A scenario is an entry pressed, or an entry coming into view, and what follows: show an entry, hide one, fly the view to one, or make one pulse, glow or shake. An entry a scenario shows is held back from a reader until then: not on the chart, not in the search and not in the text version. The author always sees every entry. Play in the studio shows the chart as a reader reads it, from the beginning, and Reset starts it over. Scenarios are saved with the chart.'
  ]},
  {v:'0.26.2', date:'2026-11-20', title:'From the drives', notes:[
'An entry\'s words are written the way a note\'s are: Enter starts a new line, and the field is let go of with a click anywhere else, with Escape, with Ctrl+Enter or with the ✓ on its toolbar, which a desk now has too. The field has no frame and no ground of its own: the words are typed straight onto the entry, its card, its figure or the note\'s plate, and the words drawn there step aside while they are being written.',
'A chart can bring its own fonts. The + in My files takes a .ttf, .otf, .woff or .woff2 file beside pictures. Each font is listed under a Fonts heading, set in itself, and offered wherever a face is chosen. It is saved with the chart, as a file in media/ on the site, and carried into a picture of the chart. A font stays while anything is set in it. It is renamed with a double click on its name. Autobot Characters is now the owner\'s chart\'s first own font, no longer part of the page\'s stylesheet.',
'The owner\'s Google Drive and Yandex Disk, on the site. In My files the owner connects a drive once, through the drive\'s own sign-in, and then looks through its folders in a window of their own. A picture or a clip picked there is shared by link, so readers can see it, and kept in My files with the drive\'s mark. It is shown from the drive through the write service, and never copied into the repository. A drive is offered once its app\'s keys are set on the write service. Letting a drive go leaves what came from it on the chart.'
  ]},
  {v:'0.26.1', date:'2026-11-20', title:'Notes in the margin', notes:[
'Notes in the margin: a pencil and an eraser on the top bar. The pencil writes by hand over everything on the field, and the entry under it is left alone. The eraser takes away whole strokes as it passes over them. Each stroke, and each run of the eraser, is one edit that can be undone. Escape or the tool\'s button puts the tool down. The strokes are saved with the chart and every reader sees them; only the author holds the tools.',
'Tags are drawn with a ring where the eyelet was. A tag that does something hangs by a hollow five-pointed star instead, in the same ink as the ring, and the blue asterisk after its name is gone. The star before Special is blue, as tall as the capitals of its name and level with them.',
'The × on a template that an entry is drawn with can be pressed again. It says why the template stays, takes the view to the nearest entry drawn with it, and lights that entry for a moment.',
'Three dashes and Enter make a divider on the first line of a note too, including a note that was emptied by hand.',
'The field is laid in pages of 2000 by 2000.',
'Readers have the Legend drawer too. They can read it, but there is nothing in it for them to edit.',
'When a parent is carried, the bead where its line meets a merge\'s bar swells, as the junction does when the merge is carried by it.',
'In My files, the + sits beside the window\'s ✕ rather than on the Stickers heading.'
  ]},
  {v:'0.26.0', date:'2026-11-19', title:'Written as it is read', notes:[
'The tab\'s icon and the home-screen icons are drawn from an SVG of the R·P mark, so they are sharp at any size.',
'An entry\'s note is written the way it is read: the pencil opens it where it stands, with its formatting buttons under Note, and every change is kept as it is made, with no Apply or Cancel. Enter starts a new line. The dashed line under the note is gone.',
'A note can hold bulleted and numbered lists, from two buttons on its bar. Three dashes alone on a line, then Enter, make a divider that starts with the words and runs almost to the right edge of the window. Pressed, a divider takes a kind of line. Pressed twice, it takes a title, written over the line at the left, as section headings are on a wiki. Pressed and then Delete, it is gone. Backspace at the start of the line after it turns it back into three dashes. On the chart and in the text version, lists read as bullets and numbers, and a divider as a line of dashes.',
'A reader is not shown tags that are not in a category: not in the Tags tab, not on an entry, not in search results and not in the text version. A reader does see a tag\'s colour square, but cannot press it.',
'Every template an entry is drawn with is offered in the add menu, even one the chart did not keep. A template cannot be removed while any entry is still drawn with it. A long name is cut short with an ellipsis.',
'My files replaces the Stickers button. It holds the stickers, the images and the video in the chart, each kind under a heading that folds it away, and each file shown once. Pressing one takes you to the entry it is on.',
'A legend row\'s mark can be a picture of your own, uploaded or chosen from the stickers. Every mark now sits level with the middle of its words.',
'The page can speak another language: a globe on the top bar picks English or Russian. Every text the page says is in src/i18n/ru.json with an empty place for its translation, written by hand; a text not yet translated stays in English, and what a person wrote is never translated.',
'A split is taken hold of by its dot and nothing else, and goes back along its line as well as forward, under a two-headed arrow of its line\'s way; it has no corners or connector strips any more. A merge\'s junction swells while it is carried, not when its arrow is picked.',
'An array\'s hatching no longer shows through the border or the tabs of an entry in it, whatever the border\'s colour or dashes.',
'The chart lies on a field of pages, as a drawing in Visio does: as many whole pages as its entries need, the grid ruled on them alone. Carry an entry up to an edge and a page more is laid on that side; a pan or a zoom keeps the middle of the view on the field, so the chart cannot be lost in the empty space round it.',
'Code 1: a menu moved by hand can no longer be left beyond the edge of the window.'
  ]},
  {v:'0.25.8', date:'2026-11-15', title:'Clear of the capitals', notes:[
'A reading stands clear of the tallest letter of the word it reads, measured, so it no longer sits on a capital; two readings on one line stand at one height over the same letters. A reading whose text is all erased goes, slot and all, and is written again with its button.',
'In the in-entry editor, underline and strike-through across several lines no longer spread the lines apart, and taken off they come back together.',
'A reader has the Media tab: the kinds, their counts and their eyes, with nothing to add, unfold or take out. The author adds a kind with the tab\'s own frame and a plus, as tags and references do.',
'A picked merge is lit only as far as each line goes, so a lineage ending in a T at the bar leaves no white notch in the glow, and the T is lit with it.',
'A card\'s picture no longer has corners of its own on a double click; a card is sized by its own corners.',
'A split swells while it is carried, as a callout\'s point does, and the dot a picked lineage of a merge joins at swells with it.',
'A split carried along a line that turns goes round the corner after the hand; it used to jump from one leg to the other and skip the corner.'
  ]},
  {v:'0.25.7', date:'2026-11-11', title:'Out of the way', notes:[
'A menu that covers what is needed can be moved by hand: the style bar and the in-entry editor\'s bar by the dots at their start, an entry\'s or a connector\'s panel by its head, with a mouse or a finger. It keeps the place for as long as it stands for the same thing.',
'The player on a moving picture keeps working: on a phone a tap brings it and its buttons take taps (a finger lifting shut it, and the picture\'s own menu lay over it); it goes while the chart or the entry is carried and follows the picture when it is redrawn; a picture that plays on hover keeps playing while the pointer is on the buttons; the wheel over it zooms.',
'The rules between a card\'s bands are drawn as its border: as wide, as dashed, doubled when the border is.',
'A double click on a word of a reading picks that word alone, not everything from the word it reads to the end. The reading stands over its line as far as its own type needs, not a fixed nine pixels more. A size chosen in the in-entry editor shows there as it will be drawn, at any zoom and inside a reading.',
'The in-entry editor\'s frame lies on the entry\'s border at any zoom, as thick as it, with the entry\'s corners, square when the entry is.',
'A note beside a connector stands clear of the line by its own width, so one on a short upright leg no longer touches it.',
'The cropper for a card\'s picture starts on the whole picture and frees both sides; "Whole image" is gone, and Cancel and Use this part are a cross and a tick.',
'On a phone the second row of the top bar starts at the left and Save keeps the bottom right corner, before the account.',
'A kind of medium adds a field by a plus; the side the words go to stands just before the turn on the style bar; a link node has no turn; Text field is called Text.'
  ]},
  {v:'0.25.6', date:'2026-11-11', title:'Set to one side', notes:[
'An entry\'s words can be set to the left, centred or to the right, from a menu on its bar: an entry, a card with all its bands, a caption, a callout and a figure. The box keeps its size; centred is the default, and the field the words are typed in sets them the same way.',
'A tag anybody wrote is renamed by pressing its name in the tags panel, and its entries, its category and its colour follow it. A tag that acts, and a name already taken, are not.',
'In the media drawer a kind\'s name and its fields\' names are text in the type of the panels beside them, renamed by a double click where they stand; the heading folds the kind, with its ▸ before the count as a category\'s. "Written as" is gone: a card\'s line is its kind\'s facts in the order the fields stand, top to bottom.'
  ]},
  {v:'0.25.5', date:'2026-11-09', title:'About this project', notes:[
'A fast pan no longer brings up an entry\'s bar, a portrait\'s card or a picture\'s player over things the pointer was never on: the browser finds the pointer a frame ahead of the drawing, so for a moment after the chart is carried by a pan or the wheel, nothing opens on hover.',
'A selected card and a selected link node glow outward only. The card\'s outline over its bands, a figure\'s own lines and a link node\'s arrow put the glow inside the shape too.',
'The field a figure\'s card heading is written in is the band of the figure, not a box standing across its slopes.',
'For a reader, a click on a link node lights nothing (two follow it), the dashed field of tags waiting to be filed is gone, and an entry\'s copy-link button stays a moment after the entry is left, so it can be reached across the gap.',
'A tag category folds with the same ▸ as every other fold on the page. A kind of medium in its drawer stands on no grey box, has an eye that fades every entry of the kind, card or not, and counts them all.',
'A suggestion\'s Decline draws its cross at the tick\'s size and nearly its weight; at twelve pixels on a half pixel it came out blotched.',
'A citation in the field written on an entry is set as the chart draws it: the run\'s own face, a little over half its size, raised and faint, not a grey box of typewriter type.',
'A copied entry is also a link to it on the system clipboard, so pasting it into an entry\'s link field or a link node\'s gives its address. A cut or a group copies no link.',
'About this chart is About this project, with the owner\'s Gmail, X, Discord and Boosty under the version line; Discord\'s mark copies the name.'
  ]},
  {v:'0.25.4', date:'2026-11-08', title:'Each its own size', notes:[
'A figure of one\'s own put on card layout is no smaller than the figure was: the card closed on its words without the figure\'s least size, and shrank.',
'Card layout and the plain entry each keep the size they were given: turning card layout off and on again brings back the card\'s size, and turning it off brings back the plain entry\'s. A card that was never sized starts at the size the entry had.',
'A callout pinned to a connector that a hidden tag fades fades with it, leader and all; it stayed at full strength.',
'A connector that goes round an entry under the shallower of two ports turns just above that entry, not far over it.'
  ]},
  {v:'0.25.3', date:'2026-11-07', title:'Kept as it was', notes:[
'A flowchart figure put on card layout keeps its figure: the bands are laid out inside it and the outline goes round them, where it used to come out a rectangle. A size set by hand on it is the figure\'s, and connectors meet its points.',
'Card layout turned off and on again keeps the card\'s picture, its kind of medium and the facts of it. The size the card was dragged to is let go either way across, so a plain entry no longer stays the size of the card it was, and its connectors move with it.',
'A card\'s middle line is its kind of medium\'s, and nothing else: the list says "None" for no kind, not "None — typed by hand", and there is no line to type under it. A line typed by hand before is no longer drawn, and goes the next time its card is edited.',
'A hidden tag fades the whole of a connector touching its entries: the line stayed at full strength and only the arrowhead faded. A lasso takes a faded entry with the rest, so a group carried together no longer leaves it behind.',
'A rule put under or through a space comes off when the button is pressed again, and so does one on a letter picked out of a ruled word.',
'Writing in an entry sized by hand keeps its size: a pause in the typing and an Enter both threw it away, and the box jumped to the size and the place of an unsized one. Words that need more room still grow it.',
'On a phone the field\'s Done keeps its small accent button, with the same drawn tick as a suggestion\'s Done.',
'The reader\'s eye in the toolbar is lit while it is on, as the other toggles are; a link node darkens under the pointer, as a link\'s tab does.',
'A connector between two ports facing the same way no longer runs through a third entry standing under the shallower of the two.'
  ]},
  {v:'0.25.2', date:'2026-11-03', title:'Code 1', notes:[
'A card switched from one kind of medium to another no longer hands the first kind\'s facts to the second: a film\'s studio became a book\'s author. Each kind keeps its own while the panel is open.',
'A field renamed in the Media drawer is renamed in its kind\'s line too, where it used to drop out of every card\'s line.',
'A missing fact takes no bracket of its neighbour\'s with it: "1986 (Japan)" with no country is "1986", not "1986)".',
'An entry with underlined words and a callout are no longer drawn afresh on every edit anywhere on the chart.'
  ]},
  {v:'0.25.1', date:'2026-11-03', title:'Room to read', notes:[
'The figures behind the gear stay open while the pointer goes to them: there was a gap between the + column and the figures, and crossing it shut the menu.',
'Kinds of medium in the Media drawer fold to one line each and open with the arrow beside the name; a kind just added comes open. A card\'s medium line is written two thirds the size of its heading.',
'The player over a moving picture goes when the pointer leaves the window, when the window loses the focus, on a press anywhere else and on the wheel, where it used to stay up.',
'A link\'s preview stands to the right, the left, below or above it, wherever it covers least of the chart and stays on screen.',
'A card\'s heading stands the same pixel off the picture above it and the medium line below, whatever the medium line needs: the bands under it were held to a fixed least depth, and the difference came out of the heading, whose words then ran across the rules. Cut the frame to the picture cuts to the picture itself, not to the band it is fitted into, and it and Crop turn each other off. The entry\'s panel lost its help texts under the picture and the colours, and the preview of the medium line; the facts of a kind stand stepped in and smaller.',
'A reader\'s edge is shared by the three drawers they have. An entry hidden by its tags is faded, not gone, and cannot be pressed; so are its lines.'
  ]},
  {v:'0.25.0', date:'2026-11-03', title:'Kinds of things', notes:[
'The flowchart figures are drawn in every border a box is: rounded corners when the entry is not square — the blunt ones too, as the top of a diamond — a fine ripple outside the outline when it is wavy, and two outlines when it is double, a subroutine\'s bars running on to the outer one and a drum\'s two lines never crossing. Stored data keeps its corners, and Process is gone from the menu, Default being a rectangle already.',
'The figures open from a gear on Default\'s corner. A template read from an SVG keeps the proportion of its drawing, so a wide outline is not squeezed into a square, and the field its words are typed into is the figure\'s own outline.',
'A card\'s heading, middle line and note each stand off their own band\'s edges: a rule is an edge like the border. A card with a picture smaller than its band can have its frame cut round the picture instead of the band filled with a blurred copy (Cut the frame to the picture).',
'A note on a gradient line is edited in the colour the line has where the note stands, not in the colour at its start.',
'An eye in the top bar shows the owner the chart as a reader sees it, without signing out, and brings them back to the same unsaved chart.',
'A fifth drawer, Media, holds kinds of medium: a name, the facts it has (studio, director, year…) and the line they are written in, %Studio%, %Director%, %Year%. A card picks its kind from a drop-down list in its panel, is given the facts one by one, and its middle line writes them in italics; an empty fact takes its comma with it. Readers are not shown the drawer.'
  ]},
  {v:'0.24.2', date:'2026-11-03', title:'Shapes of its own', notes:[
'Beside Default in the + menu, a button opens the figures a flowchart is drawn with: process, decision, start and end, data, subroutine, document, database, manual input and step, preparation, delay, display, stored data, connector, off-page, extract and merge. Each is an ordinary entry drawn as that outline, its words inside it and its connectors meeting the outline itself.',
'A template of your own comes in from an SVG file: its outline is read as numbers, kept in the chart for the menu, and carried by every entry drawn with it.',
'A merged arrow\'s face changes only by hand: carrying its entry past the bar, or beside it, leaves it where it was, and the bottom face can be chosen like any other.',
'A bar or a menu floating over the chart stands clear of a picked entry\'s panel, on a phone above its sheet and on a desk to its left, and a list in the bar opens upward where it would fall over the panel.',
'A note\'s frame is one setting whichever way its words run: framed along its line, it stays framed laid level, and the other way round. A note\'s field is written in its line\'s colour.',
'A card\'s words stand off its border, its picture and its rules by the pixel every entry\'s do, and each band is as deep as its words.'
  ]},
  {v:'0.24.1', date:'2026-11-02', title:'Second look', notes:[
'A merged arrow comes into its entry by the face any connector would take, from where it leaves the bar; one set by hand with the grip at its end is kept wherever the entry is carried.',
'A card\'s blurred band stays blurred while the view is moved on a phone, and at night.',
'On a phone the entry\'s sheet rises without changing its height, follows a finger on its heading and settles on the nearer of folded and open, and open all the way stops under the top bar, so a long form can always be put away.',
'A link entry is picked by one press, like any other, and followed by two.',
'A hub\'s rings and a local multiverse\'s sheets, when the entry is picked, stream in the count and time that pass through the still picture every quarter (third) of a turn, with no ring running over another.',
'A note along its line, framed, is exactly as wide and as round as a level one.',
'A line opened at the end of an entry\'s field grows the entry at once, before anything is written on it.'
  ]},
  {v:'0.24.0', date:'2026-11-01', title:'As it was asked', notes:[
'A merged arrow keeps the face of its entry it came in on when the entry is carried past the bar, rather than being moved to the other side.',
'A faint button beside every entry copies a link to it, so a link entry can be pointed at another link entry too. It stands clear of the box and of its port.',
'A card\'s picture keeps its size when the border turns wavy and when the whole entry is resized; where it does not fill its band, the band shows a blurred, enlarged copy of it, as video sites do.',
'On a phone, a picked entry\'s panel opens low and folded, and a swipe on its header unfolds or folds it. Enter makes a new line in a field, and a check mark beside the editor\'s buttons, or a tap elsewhere, keeps the edit.',
'A curve leaves and meets its entries more gently: a bend of one corner is a round arc, and the ends of a longer curve run straight a little further before turning, so there is no hook under an arrowhead.',
'A note along its connector is framed, and stands on its band, as a level note does: its words sit in the middle of the band, and its outline is the same box.',
'A multiversal hub\'s rings and a local multiverse\'s sheets, moving, pass through exactly the picture they make standing still.'
  ]},
  {v:'0.23.2', date:'2026-11-01', title:'Told, not stuck', notes:[
'An owner who signs in and is not handed the editor is told why on the page: the write service failed, or the page is older than the repository. Both messages were written before, and hidden on a page that was still a reader\'s.'
  ]},
  {v:'0.23.1', date:'2026-11-01', title:'Locked down', notes:[
'The site now says which scripts may run on it: its own files and nothing typed into the page or made from a string. The owner\'s sign-in is kept in the browser, and a script that got onto the site some other way could have read it.',
'An SVG picture stays inside the chart rather than becoming a file on the site, where opening it by its address could run a script in it. The write service refuses one sent as a file.',
'A clip kept on the device for use with no signal plays in Safari: it is handed over in the pieces the player asks for, as a server would.',
'Pictures no longer on the chart are let go from the device, as an old program already was.',
'One account may have ten suggestions waiting and make five an hour; the owner is not counted.',
'The two moving pictures on the chart are animated WebP rather than GIF: the same frames at a sixth of the weight, so a first visit downloads 0.4 MB of pictures rather than 1 MB.'
  ]},
  {v:'0.23.0', date:'2026-11-01', title:'The chart as data', notes:[
'The chart is a file of its own now, chart.json, and the page reads it as data rather than running it as part of its program. Export the contents writes that same file, which Import reads back; the older contents file, data.js, is gone from the menu, and a file of that kind from before still opens.',
'Two saves made on one chart are put together by what they changed, not by the lines of a file: two different settings changed on two devices are both kept, and a chart written another way merges the same.'
  ]},
  {v:'0.22.0', date:'2026-11-01', title:'One home', notes:[
'The chart is not published on claude.ai any more, and the page no longer asks an artifact host anything: on the site the owner saves into the repository, and anywhere else a copy saves into its own browser and Export hands you the file. Opened inside claude.ai it behaves as any other copy does.',
'A save on the site is read as data before it is committed, and refused if a region holds anything else; a save merged with a newer one is refused if it would leave a line or an entry pointing at one the other took out.'
  ]},
  {v:'0.21.1', date:'2026-10-31', title:'Fastened again', notes:[
'A connector\u2019s end no longer moves along its port to straighten a step a few pixels wide, and a merged arrow just past its bar\u2019s end comes in at the middle with a knee again: an end stays where the spacing put it, as before 0.21.0. A picked entry\u2019s link tab glows with its border, as its language chips do.',
  ]},
  {v:'0.21.0', date:'2026-10-31', title:'Straight where it can be', notes:[
'A connector between two entries whose middles nearly line up runs straight instead of stepping by a few pixels, and no line turns twice in less than two of its corners; a line joined top to top no longer runs through the entry it goes round, and two facing across a narrow gap no longer fold back. A merged arrow keeps its head off its last corner in a narrow gap, and is carried onto another port of its entry even with corners set on it.',
'A wavy border no longer makes an entry bigger: the words stand a pixel off its crests. A card\u2019s picture comes in at its heading\u2019s width. A picked entry\u2019s language chips glow with its border, a colour square showing an inherited white keeps its edge, and the field over a comment is written in the comment\u2019s colour.',
'An underline or a strike-through put on a space is drawn across it, as one rule with the words around it. The sticker and reference buttons in an entry\u2019s field wear the same signs as the toolbar.',
  ]},
  {v:'0.20.0', date:'2026-10-30', title:'Ports and cards', notes:[
'A connector\u2019s end is carried onto another port of its entry by the square grip at its end, on a merge\u2019s lines too; only lines into the same port of an entry merge, and a merge\u2019s bar, its junction and a split\u2019s dot answer a right click or a long press with their own menu. A split\u2019s dot slides along the line it splits.',
'A card\u2019s picture is as wide as its heading and kept sharp; a wavy card is no bigger than a plain one, and an entry is as wide as its language chips. A note can be written along its line, framed and rewritten in place.',
'Every colour square shows the colour in use, with a dashed edge where it is a default, and a comment\u2019s ground has a way back to it. The wheel zooms over the menus, and a style bar stays under the hand as it is used.',
'Along the way: carrying a merge whole keeps its arrow\u2019s corners, a merge\u2019s junction lines up with Shift, the field over an entry with stickers stands on its words, and the drawers go back under their tabs.',
  ]},
  {v:'0.16.0', date:'2026-10-23', title:'Merged by hand', notes:[
'A merge is no longer a kind of entry. Two connectors running into one entry are merged from the connector\u2019s menu \u2014 press and hold, or a right click \u2014 and the entry they meet in becomes the merge: one bar, one arrow, its border and words in the lineages\u2019 colours, or in a border colour of its own. Unmerge takes a lineage out, and on the merged arrow ends the merge. Every stretch of it is a connector like any other, with its own line, colour, gradient and ends, the merged arrow too. A chart with amalgams opens with them as merges, drawn as before.',
'A moving picture is played, stopped or set to move on hover by a player\u2019s buttons over the picture itself. Undo, redo and the guides are small buttons under the counts on the toolbar, for a mouse as much as a finger.',
'Words along a line can be framed by a band that bends with them, and stay level with their point when moved above, onto or below the line. An entry in an array cannot be connected to the array, and a cross at the pointer says so while a connector is aimed where it cannot end.',
'Also in this version: a connector\u2019s note can be written along its line; an array has a link of its own; the chart can be read as text and exported as JSON; a Save on the site is merged with one made elsewhere rather than refused; the site loads in about half the time; and an edit on a large chart is about twice as quick again.',
  ]},
  {v:'0.15.0', date:'2026-10-21', title:'In one frame', notes:[
'Arrays: entries picked together can be put in a frame of their own \u2014 Ctrl+G, Array on the add menu, or Array in the long-press menu on a phone. The frame is worked out from where its entries stand, so carrying one stretches it and carrying it by its tab carries them all; their own borders stay as they were. It has ports for connectors, a border style, corners, a colour and a ground that may be hatched in four directions, and it may hold another array. Ctrl+Shift+G takes it away and leaves everything in it.',
'A connector\u2019s end can be a T instead of an arrow \u2014 a bar across the line, standing off the entry \u2014 the mark for broad strokes. Either end may wear one, from the connector\u2019s bar.',
'Along the way: a rippled connector no longer freezes the page, the page draws its own text cursor, a search hit shows its tags as labels and is put away by a press outside it, and a phone shows the view\u2019s coordinates.',
  ]},
  {v:'0.14.0', date:'2026-10-20', title:'The whole map', notes:[
'Search looks in every text an entry can show, its language tabs included: a hit says which tab it was found on, beside the entry\u2019s tags, and opens the entry on that tab. An entry has a link of its own \u2014 the chain in its panel copies an address that opens the chart on that entry and that tab.',
'The chart can be exported as a picture, PNG or SVG, from the file menu: the whole drawing at full detail whatever the zoom, with its faces carried inside. A fourth drawer on the left holds an overview of the whole chart with a frame for the view, and a press on it goes there. A link\u2019s tab wears its site\u2019s icon.',
'Suggestions are back on the published site. A reader signs in with GitHub and suggests a correction, an addition or a deletion; each is an issue under the reader\u2019s own account, and the owner closes them from the same panel. Nothing is stored in the chart, so a suggestion never puts the owner\u2019s page behind.',
'A connector bent by hand keeps to a guide and to where it was let go. Carrying many entries is faster, and connectors are routed about twice as fast on a large chart, every route coming out exactly as before.',
'Along the way: every colour square is one size, the far-off clusters can be switched off from the bar, and the view is kept between visits.',
  ]},
  {v:'0.13.0', date:'2026-10-16', title:'On the home screen', notes:[
'The site can be put on a phone\u2019s home screen and opens there like an app, with no signal too. Save with no connection keeps the chart on the phone, says so, and sends it by itself when the connection comes back; the owner\u2019s sign-in renews itself instead of running out after eight hours.',
'Every colour is a square, as a tag\u2019s is: pressed, it turns into the box its code is typed in, where it stands. On a text toolbar a click puts the square\u2019s colour on the chosen words and a double click opens its code. A connector\u2019s Fill is Inherited or Custom, and Custom is two squares with a gradient switch. Colouring words that already have a colour now gives them the new one.',
'A connector bent by hand is edited as the line it is: a stretch is dragged whole, a corner moves its two stretches, and the stretch leaving a port stays level with it, so the line no longer jumps as its entries are carried.',
'Fan-fiction and unreleased have two colours of their own with a reset, and in the Tags drawer names, counts and buttons each keep one column. The scenery of a hub or a local multiverse has a look of its own and the colour of the border it stands by.',
'On a phone: a double tap on open paper zooms in, the text toolbar stands under the field clear of the phone\u2019s own menu, and a picked set no longer slows panning. Along the way: the drawers are marked by signs, a picture turns freely by its corner, and carrying a large selection is about twice as quick.',
  ]},
  {v:'0.12.0', date:'2026-10-14', title:'A pixel round the words', notes:[
'Connectors turn square by default: a connector nobody has styled routes orthogonally with square elbows, and rounding is the choice. An amalgam\u2019s merged arrow is a connector like the rest now \u2014 it can be pointed at, lit, dashed, waved, rounded, routed straight or curved and given a note, while its paint stays every lineage\u2019s colour \u2014 and an amalgam may have a wavy border.',
'An entry takes its tag\u2019s colour. A tag\u2019s square in the Tags list is its colour; an entry with no colour of its own is drawn in its tags\u2019 colours, and one with neither is the default black. The tags that act, and Untagged, have no colour to give.',
'Seen from far away, the chart draws what its entries add up to: a patch of colour for each cluster of entries sharing a tag, and further out one for each category. A click on a patch zooms in to it.',
'A merge\u2019s bar stays where it is put. Carrying the amalgam only lengthens its merged arrow \u2014 the bar no longer gives way to it or flips across the lineages \u2014 and a click on the bar picks it out to be carried along the arrow. A double click on a stretch of it opens that lineage. Lineages routed straight keep the bar.',
'The legend is the author\u2019s and is shown only while editing: names, meanings, rows taken out and put back, and rows of one\u2019s own. Colour boxes are the size of a colour, side by side where there are two.',
'Along the way: a picked set is lit evenly with what runs between it; a pan no longer closes the open entry; a reader is offered nothing that changes the chart; words sit a pixel from their border; and connectors, notes and callouts take their looks from a bar on the thing itself.',
  ]},
  {v:'0.11.0', date:'2026-10-06', title:'In the hand', notes:[
'The chart works on a phone. One finger does what the mouse does — carries an entry, pans the paper, draws a connector out of an entry’s edge, pulls a corner, moves a bend — and two fingers pan and zoom about the point between them. A tap is a click and two quick taps a double click, so an entry is opened for writing the way it is on a desk. For a reader, who cannot carry anything, every drag on the chart pans.',
'A hold stands in for the keys a finger has not got. Held still for a moment and then moved, a finger on open paper draws the selection box (Shift), and on an entry carries it free of the grid (Ctrl); a held tap on an entry adds it to the selection or takes it out. In the Management panel a tag or a reference is picked up by holding it, so a finger that simply moves still scrolls the list.',
'The handles that only a hovering pointer used to wake — an entry’s connector bands, its corner grips, the arrow that turns a caption — are shown on the entry that was last tapped, since a finger does not hover.',
'On a narrow screen the top bar is two rows instead of one that ran off the edge of the phone and took the search and most of the buttons with it. Management opens across the whole screen, and an entry’s details come up as a sheet from the bottom, leaving the entry in view above it.',
'The border style and the corners are offered on a bar over the entry or the connector’s note the pointer is on — or, on a phone, the one just tapped — instead of in the entry’s settings. A note can go without its frame, and a callout and a note have corners of their own. The rings of a rippled entry run parallel all the way round, and a callout slid round a bend keeps to the same side of its line.',
  ]},
  {v:'0.10.0', date:'2026-10-05', title:'A site of its own', notes:[
'The chart has a home that is not claude.ai. The published site serves it to every reader, and its owner signs in with GitHub and saves straight into the repository — through a small write service that checks who is asking, refuses everyone else, and refuses a save made from a page that is behind the chart already there. There is one page now, and it decides when it opens who may edit it, instead of four builds that decided in advance.',
'Corners are a choice: an entry, a connector and its notes and callouts can each be square instead of rounded. A wavy border and a wavy line keep their rounded turns, and the panels say so by greying the choice — including on a callout pinned to a connector, which wears that connector’s corners.',
'A wavy border no longer makes its entry wider, and a line without an arrowhead into an outer rippled border stops inside that border across its whole width rather than poking out between the rings.',
'A merge moves as one. A lineage pushed aside takes the whole merge with it — the other lineages, the amalgam and the bends set by hand between them — and an amalgam carried up under its lineages pushes them as a row. Its bar stays where it is while the merged arrow has room, and then moves in whole grid steps rather than a nudge of two or three pixels first.',
'Colours are checked wherever they are read, not only where they are typed: a chart from a file, from browser storage or from a hand-edited data file can no longer carry anything but a hex colour into the page.',
'The Management panel says why it refused something, and a refused link no longer wipes the good one it was typed over. The new-entry form offers corners too, and its background reset button does what it shows.',
  ]},
  {v:'0.9.31', date:'2026-09-18', title:'A card with four bands', notes:[
'An arrowhead goes UNDER the entry it arrives at, a rippled border included: the border is drawn over its tip, so the arrow arrives at the shape rather than lying across the thing it is arriving at. Only a head on an inner border ring is still drawn above, where it would otherwise be buried by every ring outside it.',
'An entry gives way at half the distance it used to. What a pair of facing sides needs to hold a connector was two full stubs and a corner apiece; it is half that, measured — at twenty-six a plain step is drawn, at twenty-four the route starts looking for a way round — so entries may be brought properly close before either is pushed. And a merge pushes the parents it is carried into, while a parent carried into the merge does not push it back: the bar hangs from where the lineages are, so the merge is the thing that follows.',
'A text is folded only where its author folded it. One Shift+Enter anywhere used to turn wrapping back on for every line of that entry, so adding a second line silently re-folded the first at whatever character the box happened to end on. The box widens to hold the longest line it is given, and past the width a box may reach the text is clipped — the bargain a spreadsheet cell makes.',
'Writing in a box gives it back the size its words ask for. A box shrunk by hand stayed shrunk however much was typed into it, and the text simply disappeared past the border with nothing to say why. A hand-set size is a statement about a text; a new text is a new statement.',
'The words of a rippled entry keep clear of its border, which swings a whole amplitude into the box and is stroked on top of that — the letters used to sit on the wave.',
'A double click no longer leaves the entry panel standing open behind whatever it opened. And on a card it asks WHICH of the two things in the box you meant: on the picture it opens the picture, with four corners of its own to pull — free, or proportional with Shift held — and on the words it opens the words.',
'A card sized by hand gives the room to its PICTURE. It used to hold the picture at a fixed depth and hand every pixel of the extra height to the heading, so dragging a card bigger produced a small photograph on a vast empty panel.',
'And a card has a fourth band: a middle line between the heading that names a thing and the note that cites it — "collectible card, back". The picture-band slider is gone from the settings, which is what the picture’s own corners are for, and the card switch is at the top of the panel where the choice belongs.',
  ]},
  {v:'0.9.30', date:'2026-09-18', title:'Fastened ends', notes:[
'A connector’s ends do not move. A port could spend a little of its own side on making a route come out straight, and the price was paid on every drag: carry either entry and both ends crawled along their edges, so the thing being moved was never the only thing that changed. The budget is gone and the machinery with it — a small offset is now a step in the LINE, between the two ends, where a reader can see what is bending and why.',
'The cap that redraws a connector where an entry’s outer borders are drawn over it is the line as it APPEARS, not the route it was cut from. It was handed the full geometry, so at an arrowhead it redrew the very stretch the head stands on: a headless line poking out from under every arrow on every entry with more than one border.',
'An arrowhead meeting a rippled border goes to the border at its own point. It used to be lowered onto the ripple far enough that no crest beside it could push into a flank — which left clear paper between the tip and the border directly beneath it, an arrow that had not arrived. The head is cut off at the entry’s own outline, so the wave takes back whatever it puts across.',
'While one entry is open, another entry cannot be carried — the same rule its link, its chips, its citations, its grips and its arm already follow. A press that missed by a few pixels used to pick a neighbour up and rearrange the chart behind the thing being read.',
'An entry is pushed only when it is actually in the way: the two boxes have to stand across one another, so that a connector between them must live in the gap. Growing the carried box by the minimum gap on all four sides shoved entries that were passing diagonally, from seventy pixels away, in whichever direction a corner happened to favour. And the gap held is the router’s own threshold, not a number of the push’s choosing.',
'The merged stem leaves from in front of its entry again. 0.9.29 let it settle onto the nearest lineage’s landing so the two would share one bead; that moved the foot of the merged arrow away from the entry it hangs from, and is reverted.',
  ]},
  {v:'0.9.29', date:'2026-09-18', title:'Room to be a line', notes:[
'A connector that meets an inner border is drawn as itself. The stretch of it that the outer rings are drawn over is redrawn above them — and until now that was not the line but a straight stub standing in for it, which on a wavy connector read as a second line crossing the first, and at an arrowhead ran up the middle of the head. The line is drawn again, clipped to the ring it passes under, so whatever it is made of the cap is made of the same thing.',
'An entry joined to a merge, without being part of it, bends its connector again and keeps its ports still. A port may travel along its own side only where it has the side to itself; the room a crowded side was lending a neighbour is what made a connector slide along both entries as either was carried, which is not something a reader ever asked for.',
'A merge whose entry stands nearly under one of its lineages leaves by that lineage’s landing, and the two share the bead that was already there. The stem used to hang off a second dot a few pixels from the gradient one — one mark, drawn twice.',
'The grips on an entry’s corners and the arm that turns a caption answer nothing while another entry is open, as its link, its citations and its language chips already did. And a connector’s panel no longer hands every other connector on the chart the same panel: closing one used to wash the selection off the drawing, so the click that closed it opened the faded line it landed on, and the next press did it again.',
'A card keeps its picture whole. The band is as deep as the picture needs — a panorama gets a shallow one, a portrait a deep one — and cropping is a choice, with the band’s depth adjustable by hand beside it. A rippled card is airtight: its picture and its rules are cut to the card’s own outline instead of stopping at the rectangle inside it, so no band ends short of the ripple and no rule runs past it.',
'An entry carried up against one it is joined to pushes it. A connector needs two stubs and a corner at each end to be a line at all; squeezed below that the router starts answering with a U out of the bottom of both boxes. So the gap is held at the length where the plain step is still drawn, and the entry in the way moves — in the same step of undo as the move that shoved it.',
  ]},
  {v:'0.9.28', date:'2026-09-18', title:'One border, asked once', notes:[
'The ripple is a ripple rather than a zigzag: half-waves half again as long, drawn as curves instead of as a chain of short straight steps. A connector’s wave is longer still, so a line that wanders reads as one line wandering.',
'And a connector aims at the border that was actually DRAWN. Where the border stands at a given point used to be worked out a second time, by arithmetic describing the drawing rather than reading it — so when the wave was rewritten the description was left half a wavelength out, and every arrow into a rippled entry reached for the trough while the crest was in front of it, stopping in the open air beside the box. The question is answered from the points the border is drawn from, so a change to the drawing carries the answer with it. Adding a border style now means describing that border once; nothing downstream has to be found and put right again.',
'A headless line stops where that border is and a little further in, rather than at the deepest the ripple can ever reach — and a route no longer changes shape when an arrowhead is added or taken away. An arrowhead is a decoration on a relationship; where the line goes is not its business.',
'Two entries a little out of line are joined by one straight run. Each port may travel along its own side as far as its neighbours allow, and a connector could only spend that room when it had a side to itself: a step of twenty or thirty pixels stayed on the chart because the two ports that could have closed it were each sharing their side. A crowded side gives three tenths of the gap to a neighbour now — the fan still reads as evenly spaced, and the kink is gone.',
'Card layout is a card again. Choosing a picture for one works: the field was hidden at the moment the settings opened, and what it held was thrown away on the first commit. A card with no picture has no picture band — the empty frame with a little mountain in it is gone. Its language chips sit at the top-left and its link badge at the top-right, where every other entry wears them, with or without a picture. It can wear the rippled border, and its picture is clipped to it. And its connectors meet the whole of its sides: a band inside an entry is not a second entry, so adding one changes the entry’s size and nothing else.',
'The language tabs are the Tags field: one chip per tab with its short name in it, an × to take it out and a + to add one. A tab’s words are written on the entry with that tab showing, where they can be seen in the face and size they will be read in; renaming a tab keeps them.',
'The entry panel no longer lists what an entry is joined to. The lines on the chart say it, in the place where it means something and in the colours of the lineages.',
'While one entry is open, nothing another entry wears answers the pointer at all — no hand, no highlight, no press — its citations, its link and its language chips alike.',
  ]},
  {v:'0.9.27', date:'2026-09-18', title:'What belongs to what', notes:[
'A lineage feeding a merge leaves by the MIDDLE of its parent’s side, and the ordinary connectors sharing that side step out to the slots furthest from it. Everything else about a merge is symmetric, and the one place it was not was where the line left its own parent — so the bar was built around whichever slot of a fan the lineage happened to be given.',
'A merged lineage takes no hand-set bends. Where it leaves, where it comes down and where it turns onto the bar all belong to the merge, and a point pinned in chart coordinates through that had nothing to hold on to: it pulled the line out of the fan and put a kink in it. The points stay in the file — break the merge and the drawn route comes back — and while the merge stands the panel offers no handles and no straightening.',
'A lineage can be brought down to its bar. It used to be stopped a whole lead short of the entry for no reason a reader could see, and a parent that already stood closer than that was thrown out to the limit by the first pixel of any drag: pick it up to nudge it down and it jumped up instead. It now stops where the shape really runs out — the bar at its innermost, plus the shortest run-up a turn onto it can be drawn with — and where an entry already stands is always allowed.',
'A connector bent by hand keeps its word. It never runs through either of the two entries it joins — it ends on them — so a leg that would cut across one turns the other way round, or goes round the outside on a line taken from that entry’s own edge. A bend dropped ON an entry asks for a route that cannot exist and is left out of the one that is drawn; the handle stays where it was put, and means something again as soon as it is pulled back into the open.',
'And its knee no longer jumps to the far side of its own entry. The sides a connector leaves and arrives by are guessed from where the two entries lie, and that guess flips as they are pulled apart — so the line went out, stopped, and came back past its own box to reach a bend that had not moved. Where the guess would send it away from a bend behind it, the side faces the bend instead, which nothing about moving the entries can change. A bend that is holding a route in place is no longer mistaken for an idle one and deleted: what counts is whether the connector drawn without it is the line already on the page.',
'A portrait is drawn as a circle, so it is never a rippled border. Setting one on a character bio gave its connectors a rectangle’s ripple and a rippled border’s ring spacing to aim at, and they stopped short of the rim or cut into it. A port on a rim also stands inside the square everything else reasons with, and its run-out now covers that difference before anything is measured from it — off the middle of a side, a portrait’s rim is a tenth of its width inside the box, and the corner behind the arrow was being placed over the picture.',
'What belongs to another entry is out of play while one is open. Its citations, its link and its language chips do nothing but open the box they are on, and a citation pressed with nothing open shows the reference without also opening the entry it sits in. The ground under a tagged entry steps back with the rest of the chart instead of staying at full strength, and performs for nobody while something else is being looked at.',
'The language rows lost their formatting toolbar: a tab’s words are dressed on the entry itself, where they can be seen, rather than by a bar of buttons acting on whichever row was last touched. Switching a tab no longer lights the whole chart back up behind the panel. The link badge is a language chip’s size and is a button all the way round — the two edge strips meeting at its corner used to lie across most of it. The two headings over the lineage lists are gone; every row in them already opens with the arrow that says which way it goes.',
  ]},
  {v:'0.9.26', date:'2026-09-17', title:'Remarks that ride their legs', notes:[
'A remark belongs to a part of its connector. Callouts and notes are now kept as a share of the leg they stand on: a stretch that shrinks carries its remark with it in proportion, so a parent slid along its bar no longer shoves the callout on its neighbour’s stretch ahead of it. A remark put with Shift on the middle of the connector, or on the middle of one of its legs, keeps to that middle however the line changes. A note’s place is now actually saved — it was being dropped when the chart was written out.',
'Arrowheads rest on a rippled border. The tip was put on the wave’s centre line at one point, so the neighbouring crests and the border’s own stroke pushed into the head; the head is now lowered onto the stroked border until it touches, at the tip or on a flank, and crosses it nowhere.',
'The squiggle is softer and fills its lines: longer, shallower half-waves, stretched to fit each run and each side exactly, with no bare stretch at the ends or round the corners.',
'On a merge, the lineages at the ends of the bar may go outward — they are what sets its length — and a parent stops only a corner’s width short of its neighbour instead of a box’s. Shift divides the bar evenly about its middle, with as many places as there are lineages and the middle offered separately only when it falls between two.',
'A lone connector dropping onto a side shared by several now takes the whole of the offset itself, and comes down straight.',
'Callouts and notes are set in the same face, the chart’s default one. A click on a callout or a caption only selects it; the Delete and Text cards that came up are gone — the Delete key, the in-place toolbar and the corner grip already do their work.',
'The light on the unreleased ground is a steel sheen that reads on white, and both grounds shine brighter on the dark page. A hub’s echo goes out on the local multiverse’s rhythm: the next wave leaves when the last is half-way.',
'Bends put back to within a grid step of where the connector turned on its own are removed; the trial route that decides this no longer steers around the connector’s own bent self.',
  ]},
  {v:'0.9.25', date:'2026-09-17', title:'Places to put things', notes:[
'The drawing can be dark. The moon in the top bar turns the page over: the panels take a dark palette, and the chart is drawn exactly as on paper and then inverted with its hues turned back, so a red lineage is still red and a portrait still looks like itself. The choice is remembered in the browser.',
'Shift along a connector offers three kinds of place, drawn three ways: the twentieths, the middle of each straight leg, and the middle of the whole connector as a ring. The two ends are no longer offered. A note being slid shows which place it has taken, and a note on the middle stays on the middle however long the connector grows.',
'Shift on a merge marks the places on its bar — its middle, the points halfway between lineages, and for the amalgam itself each lineage — and the entry in the hand snaps to them. A parent carried along its bar stops short of its neighbours and of the bar’s ends, and passes over callouts and notes without moving them. Two parents selected together get a swap button, even when they feed different merges.',
'Centring one entry on another works. Shift put the entry back on the ruled grid before the alignments were weighed, and two boxes of different heights have their middles between grid lines — so only the tops and bottoms were ever on offer. The alignments are weighed at the pointer now. A connector’s own offer was also read from routes a frame old, which put its guide where nothing had been aligned.',
'No more half-unit kinks. The search router works on whole units and a port on a box of odd width sits on a half, so a searched route left its entry on a slant; its ends are put back on their true coordinates, and any run a unit or less out of true is levelled rather than stepped.',
'A hand-set bend that the route no longer needs is removed when an entry is dropped, not only when the bend itself is let go: if the connector without its bends would be the line already drawn, the bends go.',
'The unreleased ruling is drawn with the weave’s pen, and its glare is softer. Both grounds are drawn in their entry’s own coordinates, so the pattern no longer jumps when a carried entry is dropped; their light no longer restarts on the drop or skips when the entry is pressed — a running animation was being sought again on every selection change and every frame of a drag.',
'A sticker or a citation can be put into an entry’s words from the toolbar. The press on the picker closed the field first, because the pickers were excused by class names nothing on the page carried.',
'The wavy line is a squiggle: short, shallow half-sines, on connectors and on a pocket reality’s border alike, instead of a row of half-ellipses.',
  ]},
  {v:'0.9.24', date:'2026-09-17', title:'Nothing moves that was not touched', notes:[
'Nothing moves because something else was moved. That is the whole of this release, found nine ways.',
'Sliding one lineage of a merge along its bar leaves the others where they land. Two lineages closer than a pitch were spread apart and the whole row was then shifted back onto its mean — so the moment a carried parent came near a neighbour, every drop on the bar stepped sideways and the callouts hanging off them went too. Only the lineages that actually crowd each other are spread now, and among them the one in the hand is the one that gives way.',
'A connector’s note stays where it was put. It rode a fraction of its route, and a fraction slides whenever the route changes length, so an edit anywhere that re-routed the line carried the note along it and round corners. It is kept as a point now, as a callout’s anchor already was. And it no longer dodges: the test for an entry in its way used the widest plate a note can ever have, so a three-letter remark stepped away from boxes it was nowhere near and flipped from above its line to below it.',
'A bend a few units off the run out of its port is drawn on that run. Ports move when their side gains a connector or their entry is resized, and a bend stored on the ruled grid then sat three units to one side — out, across, and on: a knee that did not meet. Anything under a grid step is squared away every time the route is drawn. A bend that bends nothing is taken out when it is let go; 0.9.22 said this and the program did not do it.',
'A group carries the bends of the connectors it holds whole. Moving a lasso’s worth of entries re-drew the lines between them out of their new ports and back through their old points.',
'Undo undoes a drag. A bend, a note sliding along its line, and a carried group all change the chart live, so the snapshot taken when they were dropped was a snapshot of the result. They take it on the first frame now. And the same state pushed twice is one step, not two, so the first Ctrl+Z after an edit no longer looks as if it did nothing.',
'Sliding a callout’s anchor lifts that dot and no other; the mark was a class on the page, which every dot matched. A drag no longer puts up the ruled grid when it is switched off. A dimmed connector does not open its panel over a selection — the click lets go of the selection, as a click on the canvas does; the lit ones still open.',
'A local multiverse’s two sheets are half a turn apart. The stagger was written in milliseconds and read in seconds, which made it 500 whole turns: the sheets travelled on top of each other and read as one tab at a time.',
'The unreleased ground is ruled on the weave’s own step instead of half of it, and the light that crosses it is a pale glare rather than a colour. An underline or a sticker under a label too long for its box is cut at the same border as the words.',
  ]},
  {v:'0.9.23', date:'2026-09-15', title:'One place to write', notes:[
'The Label box is gone from an entry’s settings. Its words are written ON the entry — double-click it and the field opens where the text is drawn, in the entry’s own face, size and ink — and keeping a second copy of them in a drawer at the other side of the screen meant two places to type one sentence, joined by a live preview whose only job was to connect them. Everything an entry has that is NOT its words is still in the drawer, unchanged.',
'Nothing was lost with it. The floating toolbar over the field is not a smaller version of the box’s: it is the same one. Every formatting toolbar on this page is fitted out by a single pass — face, size, the rule and the strike with their kind between them, the sticker and the citation — and the field on the entry has always been on that list. Twelve controls, the same twelve.',
'Four controls that nobody could reach went with it. An entry’s own face and size were a hidden pair beside the Label box and a second hidden pair mirroring them in the language rows; none of the four was ever shown, so the drawer was reading its own unreachable values back on every commit, which is the only reason those settings survived at all. They survive by being carried, which is what was meant.',
'And a picture says so in the only place it can now: the field refuses to open on it. The drawer used to answer that by greying out a Label row — the same statement, made where the reader is pointing.'
  ]},
  {v:'0.9.22', date:'2026-09-15', title:'A remark that rides where you put it', notes:[
'A connector’s note is started from its panel and then slides along the line. Its words go on the plate, which left a connector carrying no note with nothing to double-click and so no way to write a first one at all: the panel now puts an empty plate on the middle of the line with the caret in it, and nothing typed means no note. Drag the plate to move it along; Shift offers the places along the line a remark usually wants, the same ones a callout’s anchor is offered.',
'The field breaks the text where the thing under it breaks it, and nowhere else. An entry’s label is drawn on one line and allowed to run past the box, and the field wrapped it at its own border instead — so what you typed and what you got were two different shapes. It now keeps the line breaks that are in the text, invents none, and grows both ways from the entry’s middle exactly as the entry’s own words do. A portrait’s card and a connector’s plate do wrap, so on those the field goes on wrapping at their width.',
'A portrait’s card no longer shuts while its words are being written on it. The card is drawn in SVG and the field is laid over the top, so moving from one to the other LEAVES the card as far as the page is concerned — and leaving it is what closed it, mid-sentence.',
'A lineage cannot be carried through its own merge bar. The bar hangs a fixed clearance short of the nearest parent and may not be pushed inside the entry it feeds, so a parent dragged far enough simply walked through it and came back round the outside. It stops where the bar would.',
'A bend dropped back where it came from puts the connector back the way it was. A bend steps by the ruled grid and the run it was dragged out of does not, so it landed a few units off the line and the route went along, stepped three pixels across, and went on. Within half a grid step the run wins; and a bend that bends nothing is taken out rather than left in the list as a handle to catch on.',
'The unreleased ground is a close grid rather than a comb of bars, and dark enough for the light crossing it to have something to brighten. And a hub’s echoes are all the same echo: each ring used to grow from a little under its own size to its own size, so what left the entry was a small wave, a middling one and a large one in turn. They now cover the same ground, one after another; a local multiverse’s sheets overlap properly for the same reason — the next is at full strength before the last has gone.',
'Typing in a language tab no longer brings the whole chart back. Every entry is rebuilt as you type and what is hidden is a class put on afterwards, which this one preview forgot to put back — so a tag filter came undone on the first keystroke. And a tab’s words are now written on the entry like every other piece of text: switch an entry to a tab, double-click it, and the field opens on THAT tab and writes back to it, leaving the label and the other tabs alone.',
'The callout’s panel has lost the line of prose explaining how to write on the card. A caption that explains a gesture is read every time the panel opens, forever, by somebody who learned the gesture the first time.'
  ]},
  {v:'0.9.21', date:'2026-09-14', title:'One program, thirty-five files', notes:[
'The program is written in thirty-five files instead of one of eighteen thousand lines. Nothing about it changed: the page is still one scope, assembled by writing those files out one after another in a declared order, and the file that comes out of the build is byte for byte the file that came out of it before — which is the proof, rather than the hope, that this was a move and not a rewrite.',
'It is deliberately not a module system, and the reason is in the program rather than in anybody’s taste: drawing, routing and editing call one another in every direction, so there is no order in which each part only uses what came before it. One scope is what a web with cycles in it actually is. Modules would also have needed a bundler, and a bundler would have destroyed the @@EDIT@@ markers the chart is saved through — so the page could no longer save itself, which is the one thing it must be able to do. What was wanted was a file you can hold in your head; that is what this is.',
'The build refuses three ways for the order to quietly stop being true: a part the manifest names and the folder does not have, a part the folder has and the manifest does not name, and the document you develop against running them in a different order from the built page. A part left out of an assembled program does not fail loudly — it fails as a function that is simply not there — so none of the three may produce a page.',
'And the linter now runs against the assembled program rather than against the parts, because “nothing defines this name” and “nothing reads this name” are questions that have no answer about a part on its own. Each complaint is carried back to the file and line it came from; the arithmetic is exact, the assembly being nothing but concatenation.'
  ]},
  {v:'0.9.20', date:'2026-09-14', title:'Nothing quiet left in it', notes:[
'A release with no new drawing in it. Every item below is something the program did wrongly, or expensively, or silently — and silently is the word that ties them together: not one of these had a symptom anybody could have reported.',
'Two entries can no longer share a clipping mask. The masks that hold a portrait’s picture, a card and a caption inside their own outlines were named by replacing every character an SVG id cannot carry with an underscore — which is not a reversible rule and not a unique one either: “Ark 2” and “Ark.2” came out as the same name, and two entries written in Cyrillic came out as the same row of underscores. The second definition then overwrote the first and one entry was clipped by the other’s shape. Nothing warned, because a repeated id inside defs is legal SVG: the last one simply wins. A short hash of the original id now goes on the end, and the readable part is kept so a definition is still recognisable in an inspector.',
'An entry’s id is checked for the one thing it truly cannot be. A control character or a line break survives neither an attribute nor the saved file, and is invisible in every place a reader would look for the mistake. Everything else is allowed — any script, any punctuation, quotes and brackets included — because a chart whose entries are named in Russian is a chart this program has to be able to open. The awkwardness of such a name is handled where it is actually awkward: in the selectors and in the definitions, both of which escape it.',
'The chart survives the project’s change of name. Every key this page writes into a browser still carried the old one, and among them is the key holding THE CHART for anybody keeping their only copy in a browser or on a file they host themselves. The keys are renamed and each one reads the old key first, writing the new one only if it is empty, and never deleting the old — so nothing is lost, newer work is never overwritten by a stale copy, and an older copy of this same file still opens. The exported file is named after the project too.',
'A sticker’s bytes are stored once instead of once per undo step. Every edit takes a snapshot, and a snapshot re-encoded the whole sticker library and the media shelf as text — about a megabyte per keystroke on a modest library, kept sixty times over in the undo stack. Those two are now snapshotted as structure: the record is copied, the base64 is not, so an unchanged image is the same string in the history as on the page and is compared by identity rather than by reading a megabyte. The comparison is exactly as exact as it was, including for an image replaced in place, and anything it cannot speak for falls back to the text form rather than guessing.',
'The build refuses to lose work quietly. Pulling the chart out of a saved page used to skip, in silence, any region the file did not carry — and skipping it reverts that part of the chart to the seed data in the sources. It now stops and names what is missing, stops again if a region arrives emptied or with most of its contents gone, and reports what it carried and how much of it. Both refusals can be overridden deliberately; neither can be walked past by accident. And the two files that hold the chart’s contents — the sources’ copy and the built page a plain rebuild carries from — are put aside before either is written over, three generations deep, for the damage a guard cannot recognise.',
'And eleven bindings that nothing read are gone, along with a second copy of the function that escapes a value for a selector — the lossy one, which was the one being called in some places. The project now carries a linter set to exactly three rules, all three about this class of mistake, and a test for the build script’s refusals, which is the one part of the project the browser suite cannot reach.'
  ]},
  {v:'0.9.19', date:'2026-09-08', title:'One field for every kind of text', notes:[
    'The in-node field now opens on everything on this chart that IS a piece of text: an entry\u2019s label, a portrait\u2019s card, a caption, a connector\u2019s note and a callout. Double-click any of them and the words open where they are drawn, in that thing\u2019s own face and size, with the toolbar floating above. The three panels that used to hold a second copy of those words \u2014 the connector\u2019s Note box, the callout\u2019s card, the caption\u2019s Text box \u2014 have lost them; each keeps everything about its subject that is not the words. A remark on a connector still offers no colour box, because it is written in the line\u2019s own ink.',
    'The field and its words scale together. The floor on its width was a flat 120 screen pixels while the type inside it scaled with the drawing, so zooming out left a wide box with a line of ants in it, several times the size of the entry underneath. The padding and the border scale too.',
    'A portrait\u2019s grips are back on the corners of the square it is drawn inside, where its ports are and where every other entry\u2019s are. 0.9.16 moved them onto the rim because reaching for a corner let go of the hover that was showing them; the cause is fixed instead \u2014 the square answers the pointer now, so the ports and the grips stay up until the pointer leaves the BOX. A double click on the circle opens the settings, since a portrait holds a picture; its words are on the card, and a double click there opens them. And the field opens on the card itself rather than beside it: the card\u2019s group also holds the stub joining it to the portrait, so measuring the group put the field half a card to the left.',
    'Selecting an entry no longer redraws its border heavier. Three pixels instead of the entry\u2019s own weight is a change to the drawing rather than a mark on it: a dashed border\u2019s dashes thicken, a double border\u2019s rails close up, a ripple flattens, and the box grows by most of a pixel on every side. The glow says "this one" instead, a little stronger \u2014 which is what a portrait has done since 0.9.18, and is right for every archetype.',
    'A local multiverse\u2019s stack copies the entry\u2019s outline in EVERY border style. Only the ripple was carried across, so a dashed entry stood in front of a stack of solid rectangles \u2014 three boxes meant to read as one world seen three times, drawn three different ways.',
    'A new tag that acts: "unreleased". It lays a cold grey comb of straight verticals under the entry, where fan-fiction lays a warm gold lattice \u2014 the same patch, the same fade, the same performance, a different ruling, because the two say the same kind of thing about a reality and belong in one visual language. An entry can carry both. The fan-fiction weave is set back to about half the strength 0.9.18 gave it: the ground has to stay the ground.',
    'A line break inside formatted words no longer breaks the words. The stored value was split on its newlines and each line was read on its own \u2014 correct only while no piece of formatting spans a break, and the instant one does, which is what Shift+Enter in the middle of an underlined phrase does, one line held an opening with no end and the next an end with no opening. Neither parsed, so both were printed as the literal characters: the markup itself appearing in the text.',
    'And the middle of a merge\u2019s bar is a guide rather than a mark. Evenly spaced lineages hand the bar over at one and the same place \u2014 its middle \u2014 so every seam of such a merge resolved to that one point, and the bar carried two or three beads stacked on the same pixel. The middle is drawn only while the entry is carried with Shift held, as the thing being lined up on; a bead is drawn there only if the colour really changes across it.'
  ]},
  {v:'0.9.18', date:'2026-09-05', title:'Written where it is drawn', notes:[
    'An entry\u2019s words are written ON the entry. Double-click one and a field opens on the entry itself \u2014 at its width, in its face, its size and its ink, with the toolbar floating just above it. Enter settles it; so does a click anywhere else. The words used to be typed into the settings drawer at the other side of the screen, with a live preview as the only thing connecting the two \u2014 which is to say, with the reader watching two places at once. A portrait\u2019s field opens on its CARD, because that is where a portrait\u2019s words are. The drawer still holds everything an entry has that is not its words, and its Label field still works exactly as it did; a caption and a picture keep the card they already had, which stands beside them and carries the same toolbar.',
    'A tag is made where it will stand. There is a bin under the search box for tags no category claims: press + and an empty tag shape appears in it with the caret already in it, exactly as a category is renamed on its own heading. Type the name, press Enter, and drag it onto whichever category it belongs to. Nothing typed, Escape, or a click anywhere else, and no tag was made at all. Dropping a tag INTO that bin is how one comes back out of a category \u2014 a gesture there was no way to make before. A new category is written the same way, and Untagged is set in italic, since it is a bin and not a name anybody typed.',
    'The Delete key has stopped dying. Picking an entry up calls preventDefault on its mousedown \u2014 so the browser never starts selecting text as the entry is carried \u2014 and that also cancels the focus change the press would have made, so whatever field was last typed in kept the keyboard: click into a label, click back onto the chart, press Delete, nothing. The chart now remembers where the last press landed, which is what a reader means by which of the two they are working in. A drop-down holding focus no longer counts as typing either, which is why Delete did nothing on a connector whose Path menu had just been used.',
    'The scenery no longer flashes while another entry is being written. A tag\u2019s decorations are rebuilt on every redraw, and the renderer measures text as it works \u2014 a measurement resolves the new element at full strength, and the .dim class arriving a moment later was a real change that started a real fade. Every decoration on the chart flaring and sinking back on every keystroke somewhere else. Nothing about an entry\u2019s own box has ever faded; its scenery now behaves the same way.',
    'And the drawing no longer lurches when a portrait\u2019s card leads into its settings. The canvas was in a container that could still be scrolled by the browser even though nobody could scroll it by hand \u2014 so focusing a field in the drawer the instant it slid in had the browser shove the whole chart 326 pixels sideways to \u201creveal\u201d a panel that was arriving anyway, and slide it back as it landed.',
    'The fan-fiction weave reads as gold from across the chart rather than only to a reader already looking for it \u2014 short of opaque, deliberately, since it is the ground an entry stands on and the entry has to stay the thing you read first.',
    'A portrait\u2019s card is written in the entry\u2019s own ink, and takes the entry\u2019s background. Every other entry writes its label in its own colour; this one was set in the plain body ink, so recolouring a portrait repainted its rim, its stub and its card\u2019s border and left the words inside black.',
    'The marks for bending a connector come up WITH its panel. They were drawn at the end of a redraw, and opening a panel redraws nothing \u2014 nothing about the chart has changed \u2014 so they appeared on the first edit and were gone again next time the panel was opened without one.',
    'And the merged connector beads every seam on its bar again. 0.9.17 skipped the seams where the two lineages meeting are the same colour, which on a chart of mostly default ink took every bead off every bar. The doubled dot that started all this was never a same-colour seam: it was the seam the junction bead is already standing on, which is what the clearance around the junction deals with.'
  ]},
  {v:'0.9.17', date:'2026-09-05', title:'Bent by hand', notes:[
    'A connector takes corners where you put them. Drag one of the pale marks that appear along a line whose panel is open and the line bends there; drag the mark again to move the corner, double-click it to take it out, or press Straighten to lose the lot. A hand-laid corner does not stop the route being a set of right angles — what it changes is which way round the corners go, which is the one thing an automatic router cannot know. Holding Shift lines a corner up with the OTHER connectors and with nothing else: a bend has no edge of its own to match against a box’s, and what it can usefully be level with is the corridor another route already occupies. Corners are written down with the chart and come back with it.',
    'The guides now offer two entries’ MIDDLES before their edges. Two boxes of different heights are close to each other in several places at once, so an edge-to-edge alignment a pixel nearer always won, and the alignment that makes the connector between them run dead straight — the one a reader is nearly always reaching for — could not be reached at all.',
    'A portrait’s card keeps up with the portrait. It used to be redrawn only when the resize finished, so growing a portrait left its card sitting where the old rim used to be for the whole of the drag. Where it hangs is now a choice as well: left, right, or left to the chart — which puts it on whichever side is free.',
    'And every connector into a portrait finishes ON the circle. The ports were worked out from the square the circle is inscribed in, which is the same point for one line and three different gaps for three — the more lines a portrait had, the more visible the wedge of daylight between them and its rim. Picking a portrait out no longer thickens its rim either; the border is a property now, and a selection that quietly redraws it two pixels heavier reads as a size change.',
    'Decorations no longer blink while you type. A tag’s scenery lives in layers that are rebuilt whenever anything on the chart is redrawn — and typing in an entry’s settings redraws it on every keystroke — so an echo half-way out jumped back to the box and a sheet half-way across vanished and set off again. Each performance now remembers when it began and a rebuilt decoration is handed exactly how far through it was.',
    'The merged connector beads only where the colour ACTUALLY changes: three lineages of one colour make one plain bar rather than a bar with two dots on it marking nothing.',
    'And a merge’s entry cannot be carried off the end of its own bar. The leash that used to PULL it back towards its lineages is still gone — a position written into the chart is honoured exactly — but the hand is held to the length of the bar, because past the end there is no bar for the stem to leave from.'
  ]},
  {v:'0.9.16', date:'2026-09-04', title:'Properties, not archetypes', notes:[
    'Two archetypes have become properties, and every entry may now have both. A "mirror reality" was an entry filled with its own border colour and a "pocket reality" was an entry whose border rippled \u2014 two claims about how an entry LOOKS standing where a claim about what it IS belongs, each of them locking out every other archetype for the sake of one visual trait. An entry now has a BACKGROUND (one colour fills the box, more than one make a gradient across it) and a BORDER STYLE (the same six the connectors offer: solid, dashed, dotted, dash-dotted, double, and the wavy edge a pocket reality used to be). Charts written with the old archetypes open with the new properties set to exactly what they used to draw.',
    'The background reaches everything a box has: an entry, a card, a portrait circle, an amalgam, a comment card. A connector\u2019s note plate has one of its own in the connector\u2019s panel \u2014 its INK is the line\u2019s and is not the reader\u2019s to set, but what it is written on is. And a label that would be lost against its own ground takes the plain contrasting ink instead, which is how a migrated mirror comes out looking exactly as it did.',
    'The five archetypes that remain are chosen by their pictures in the Add form: a box, a portrait circle, two lineages merging into a box, a box with a T in it, a box with a picture in it. Every one of them is a SHAPE, which is the one thing a drop-down of words cannot say.',
    'A caption is turned by a round arrow at its own top-left corner, not by a slider in a panel \u2014 aiming by eye at one end of the screen while the number changed at the other was never the way to set an angle. Shift steps in eighths of a turn; a double-click puts it back level.',
    'A tag category is renamed where it stands: double-click the name, type over it, press Enter. It used to open a modal with one field in it.',
    'An amalgam goes wherever it is put. The drag used to be clamped so the entry could not leave its bar\u2019s reach \u2014 a limit that belonged to a merge whose bar was tied to the entry, which it has not been since 0.9.15. All the clamp still did was stop the hand while the pointer carried on, and pushing further went on shortening the very stem it was meant to protect.',
    'And the doubled dot on the merged connector is gone: the junction bead travels along the bar with the entry, so sooner or later it lands on a joint, and two beads a few pixels apart read as one mark drawn twice. The junction\u2019s is the larger and carries every colour, so where they meet it is the one that stays.',
    'A portrait\u2019s resize grips sit on its rim rather than on the corners of the square it is inscribed in. They are live only while the entry is hovered, and what answers the pointer for a circle is the circle \u2014 so the corner of the bounding box was outside the entry, and on an enlarged portrait it could not be reached at all.'
  ]},
  {v:'0.9.15', date:'2026-09-04', title:'Follow the deeper one', notes:[
    'Two ports facing the same way share one level, and that level now follows whichever of them is DEEPER and stops there. It used to be worked out from the two run-outs as shortened — which is the right answer for ports facing EACH OTHER, where two long run-outs would march past one another, and means nothing for two facing the same way. So the level tracked the deeper port until the entries crossed and then dropped to the other one\u2019s bare minimum, a few pixels clear of its border; a few pixels will not pass a neighbouring box, so every stock shape was rejected, the search took over, and the run leapt to wherever it landed. Drag an entry up past its neighbour now and the bend shrinks to one run-out and stays there, with only the moving entry\u2019s own leg growing.',
    'A callout swung about its anchor keeps the angle it was snapped to, exactly. Its corner was rounded to a whole pixel and a port rarely sits on one, so the card\u2019s centre — which is what the leader is drawn to — landed up to half a pixel off and every snap came out at 89.9\u00b0. On a merge, whose ports sit on halves, it came out wrong every time. Two decimals, the same as the anchor drag already kept for exactly this reason.',
    'A portrait\u2019s card no longer blinks. The card layer is cleared and rebuilt whenever anything on the chart is redrawn, and a rebuilt card replayed its entrance — so a portrait keeping its card open flashed it at the reader on every click and every keystroke anywhere. A card that was already up comes back up with no animation; only a new one is introduced.',
    'And it steps back with the portrait it belongs to. The cards sit in a layer of their own that the selection\u2019s wash never reached, so a faded portrait had a card at full strength floating beside it. It also stays away entirely while another entry is selected — not only while that entry\u2019s settings are open, since a selection has already faded the chart around it and a card appearing over that is the same interruption either way.',
    'A tag\u2019s decoration performs while its entry is SELECTED, not only while its settings are open. Clicking an entry is the reader asking what this one is; the form is a second click past that.',
    'Shift on the rotation slider turns a caption in eighths of a turn rather than in fives — the angles a caption actually wants are level, on its side and the four diagonals, which is the same set a leader snaps to.'
  ]},
  {v:'0.9.14', date:'2026-09-04', title:'What the entry decides, and what it does not', notes:[
    'A merge has two points on its bar, not one, and insisting they were the same thing is what the last two versions each got wrong from opposite ends. The SEAM \u2014 where one lineage hands the bar over to the next and the colours change \u2014 belongs to the merge and stands still however the entry is dragged, which is what keeps a callout anchored on a lineage exactly where it was put. The JUNCTION \u2014 where the merged arrow leaves the bar \u2014 is the stem of a connector, and a connector reaches the thing it feeds: it stands in front of the entry, clamped to the bar, and travels along it as the entry moves. Eight positions across the chart: every drop, the bar\u2019s span and the callout identical to the pixel, and the gradient stem and its bead following the entry the whole way.',
    'Formatting a caption no longer fades the chart. The live preview repaints the highlight after every keystroke, and a free-standing picture or caption is related to nothing \u2014 so it dimmed the entire drawing to a ghost until the commit half a second later redrew it. A flash of transparency across the map on every press of every formatting button, and the reason a colour set on a caption looked like it had done nothing at all.',
    'The \u27f2 button is back on a connector\u2019s note and on a callout, where it went away with the colour box it used to stand beside \u2014 taking with it the only way to undo a face, a size, a bold or a rule. It clears everything the reader can set and leaves the inherited ink alone, which is the one thing on those two fields that is not theirs to choose. And that ink now reaches the card the moment the connector\u2019s colour changes, rather than waiting for something else to redraw the entries; the plate around a note wears it too.',
    'Selecting words and then typing a colour for them is one gesture again. A document has one selection and the hex box takes it, so the run being coloured stopped looking chosen the instant the box was clicked \u2014 the range was remembered and applied correctly, but nothing on screen said so. It is painted in the same wash by a highlight that does not own the selection.',
    'Holding Shift on the rotation slider turns a caption in fives and rounds whatever it is showing to the nearest one \u2014 the same modifier that snaps a dragged entry to the grid, on the one control that has no grid.',
    'A pocket reality\u2019s local-multiverse sheets are rippled like the outline they are copies of, instead of a stack of plain rectangles standing behind a wavy box.',
    'Four things about a portrait\u2019s card: it is as tall as its words and no taller, by the same arithmetic that already made it as wide as them; pointing at a portrait that is keeping its card open no longer replays the card\u2019s entrance under the pointer; a card no longer pops up over the chart because the pointer crossed a portrait while another entry\u2019s settings were open; and double-clicking the card opens the words on it for editing, which is what a double click does to every other piece of text here.'
  ]},
  {v:'0.9.13', date:'2026-09-04', title:'The merge belongs to its lineages', notes:[
    'Where an amalgam STANDS now says nothing about its merge. Two things tied the two together and both are gone: a ceiling on how far the bar could hang, measured from the entry — past it the bar simply sat a fixed distance above the amalgam and travelled with it, taking the lineages\u2019 drops, the sides they left by and any callout on one of those connectors along; and the pass that straightens two nearly-aligned ports against each other, which for a lineage feeding a merge tied its port to the AMALGAM\u2019s and slid it along its own edge to chase the entry sideways. The bar hangs from the lowest lineage and nothing else. Six positions across the chart, and every drop, the bar, the junction and the callout are identical to the pixel.',
    'A portrait\u2019s card is no wider than its words: it is wrapped to the narrowest width that holds them and then closed onto the ink, the way an entry is, because a card standing beside the drawing covers chart with every pixel it does not need. It is up for as long as its panel is, however the entry was reached, and a checkbox in that panel asks for it always — as many portraits may keep one open as want to.',
    'A remark about a connector is written in the connector\u2019s ink, and there is nowhere left to overrule it: the colour control is gone from both the callout\u2019s card and the plate\u2019s. A gradient serves a fill as it serves a stroke, so a connector running through two colours writes its note in both, and changing the line\u2019s colour changes the words at once.',
    'The Add form\u2019s Label row is shut for a picture, as the entry drawer\u2019s already was.',
    'Every sheet of a local multiverse covers the same ground in the same time. Each used to travel only as far as its own place, so the far one moved at twice the speed of the near one and the procession came out as two sheets and then a wait; they all now start behind the entry and run out to where the outermost one stands, which is the limit the decoration already occupies.'
  ]},
  {v:'0.9.12', date:'2026-09-03', title:'One ink, one size, one card', notes:[
    'A callout with no colour of its own is drawn in its CONNECTOR\u2019s — border and words alike, the same paint its leader already used. And its words are at full strength: they were set at 86% of the same hex, which came out a lighter grey than the border above them and than the entry beside them, so one chart carried two blacks for no reason a reader could name.',
    'A character bio is half again the shortest a default entry may be rather than twice it, has a corner grip at each of its four corners, and stays a circle while it is dragged \u2014 the larger of the two movements is the size, since a box drawn as a circle inscribed in its shorter side does not move at all when it is only widened. Its silhouette is drawn TO the circle: it was set for a fifty-pixel one, so the shoulders crossed the rim before anything was even resized. The card beside it is sized to its words like every other box, rather than to a fixed width whatever it holds.',
    'A free-standing caption is edited in its own card. Double-clicking one used to open the entry drawer \u2014 a form about lineage, archetype, colours and tags, none of which a caption has, and still showing the last ENTRY that had been open in it. Its angle now turns as the slider moves rather than a tenth of a second after the hand stops, which is the whole point of a control aimed by eye. And a picture offers no Label to write in, since whatever was typed there was thrown away on save.',
    'A local multiverse\u2019s sheets leave from behind the entry. Each sheet stands at its own distance, so one start offset could not do for both: the near one began behind the box and the far one began that same distance DOWN AND LEFT of it, out in the open on the wrong side. Each is now given its own start, and the cycle is a third quicker.',
    'Two things the last version\u2019s drawn underlines got wrong, found by reviewing them rather than by seeing them: a wavy rule is a <path>, so inside an entry it took the border\u2019s weight, the panel fill and the selection\u2019s glow \u2014 and every rule was being drawn into the hidden element the layout is MEASURED in, which made every underlined entry a little taller than its words.'
  ]},
  {v:'0.9.11', date:'2026-09-03', title:'A portrait you can put your hand on', notes:[
    'A character bio can be picked up by its middle again. Its border and the invisible pad that catches the pointer are both circles inside one group, and the stylesheet could only tell them apart by ORDER — "the first circle is filled, the rest are not" — but the pad is added first, so the pad took the fill and the border was left hollow. A hollow border is nothing to click on. The rings are named now.',
    'The card beside a portrait holds itself open while the pointer is on it — reading it meant moving onto it, and moving onto it meant leaving the portrait, which is what closed it. The stub joining the two starts ON the rim rather than a pixel clear of it, so the card reads as the portrait\u2019s own rather than as something floating beside it.',
    'A portrait keeps its picture when it is moved. The clip it is cut to was written into the page\u2019s permanent defs under a name derived from the entry, and nothing ever removed the old one; a fragment reference resolves to the FIRST element with that name, which after the first render is always the stalest — so a moved portrait was still being clipped to the circle it used to stand in. Entry clips live in a group cleared with every render now.',
    'A portrait wears neither scenery tag. An echo spreading out of a face and a stack of near-identical worlds behind one are both saying something about a REALITY, and the rectangles they are drawn as do not even follow the circle. They are no longer offered on a portrait, and are dropped from one that is changed into a portrait.',
    'A fan-fiction weave travels with the entry it belongs to. It sits in a layer below even the scenery, and it was the one thing a drag left behind: the entry slid out of its own patch for the whole of every drag and only caught up when it was dropped.',
    'The selection\u2019s glow is the border\u2019s and nothing else\u2019s. The pointer pad was being lit too — a rounded rectangle, or on a portrait a ring, of light around a shape the entry is not — and the glow itself was wider than a pocket reality\u2019s ripple is deep, so the wave was smoothed away. A tight shadow traces the outline; a wider one behind it gives the selection its presence.',
    'An underline is drawn rather than decorated, so it runs through the descenders. The browser breaks a decoration around every y, у, р and g — and on SVG text the property that would stop it, its -webkit- spelling, the presentation attribute and text-underline-offset are all ignored, so the rule is measured off the run and drawn: solid, double, dashed, dotted or wavy, in the run\u2019s own colour, exactly as long as the words are.',
    'Shift+Enter breaks the line once. The surface is set in pre-wrap, so a break inside a block is a newline character — and at the end of a block the browser writes two of them, one for the break and one to stand where the caret now is. Read back literally, the second became a blank line in the value.',
    'A connector touching a pocket reality is routed the same whatever arrowheads it carries. A head needs a straight run to sit in, so an end that has one is given a longer run-out — and on a rippled border that was enough to change which crossbar the router picked, so the same two entries were joined by three different shapes depending on which arrows happened to be on.',
    'A tag category is renamed by double-clicking its name. The pencil that did it sat a few pixels from the ✕ that removes the category.'
  ]},
  {v:'0.9.10', date:'2026-09-03', title:'Nothing bends that need not', notes:[
    'A route found by the search is straightened before it is drawn. The stock joining shapes are two corners at most; the lattice search is different — it is asked for a way THROUGH and answers with a staircase, steps of eight or ten pixels one after another down a corridor wide enough for one straight run. Nothing was in the way of that run: the search walks a grid and never looked for it. Any three segments that can be replaced by two now are, provided the shorter route still clears everything and still leaves and arrives the way it did.',
    'A callout’s anchor stays where it was put. A fraction of a polyline is a place on that polyline and nowhere else, so lengthening one leg of a connector slid every fraction along it and dragging an entry dragged the anchor with it. The anchor is a POINT now; the fraction is recomputed from it on every pass and written back, so a connector that merely moved carries its anchor along and one that changed shape leaves it where it was.',
    'Sliding the anchor no longer tilts the leader. The card is carried by the dot, keeping an offset the reader aimed once — and it was being re-snapped to whole pixels on release, moving it up to half a pixel sideways every time.',
    'Moving an amalgam along its own bar leaves its lineages alone. A cap held every landing within a fixed distance of the ENTRY, so sliding the entry moved every landing near the limit and the parents’ connectors shuffled sideways in step with something that has nothing to do with where they come down.',
    'Carrying an entry with Shift offers two more things to line up on: the far end of a connector leaving it, which is the offset that makes that connector straight, and any other connector’s run of the same orientation, so two lines that nearly agree can be made to read as one. An amalgam is offered the middle of its own bar, which is where the merged arrow leaves from and which nothing else on the chart marks.',
    'The anchor’s dot grows under the pointer and while it is being carried — the handle that catches the pointer is four times the dot across, so without it the cursor changed over blank line and nothing said what it was over.',
    'The fan-fiction weave is visible enough at rest to be read as gold. At the old strength it only became a colour when the light crossed it, and the light only crosses it under the pointer.',
    'A tag category’s fold chevron sits at the right of its heading, and References is set apart from the tags above it rather than reading as a subtitle in the middle of one list.'
  ]},
  {v:'0.9.9', date:'2026-09-03', title:'Out of the hand’s way', notes:[
    'Entries can be carried again. A callout that had followed its connector was drawn where it used to be, so the last version asked for a fresh render on the next frame to correct it — and every connector on this chart is routed around every entry, so moving ANY entry could re-route an edge somewhere else, move that edge’s callout, and ask for that render, on every frame of every drag. A render builds new groups: the drag went on writing to the ones it had captured when the mouse went down, and an entry could be pushed sideways but would not go down at all. Nothing is re-rendered now — the correction is a translation of one group, which is all it ever was.',
    'A callout’s anchor can be picked up. The handle was drawn among the connectors, where every connector also lays down a wide invisible path to be clickable by; the ones routed after it covered the handle completely. It has a layer of its own now, above every connector and below every entry, so the order the edges happen to be drawn in cannot decide whether it works.',
    'One click selects a callout and two open its card — the pair of gestures every other entry answers to. Opening the card on the first click put a form over the drawing every time a reader reached for the thing to move it.',
    'The light on a fan-fiction weave leaves and returns off the patch, and fades out at both ends of its travel besides, so the frame the loop restarts on is a frame with nothing drawn on it. It was crossing from one visible edge to the other and jumping back every cycle.',
    'A tag’s point is exactly as tall as the label it belongs to. Drawn at a fixed eleven pixels it missed the label’s corners at every other size and the outline showed a step where the two met.',
    'A comment with nothing in it no longer offers to be opened at full size.',
    'A re-encoded clip plays. A data: URL is split at its first comma, and the type a browser’s recorder writes — video/webm;codecs=vp9,opus — has one in the middle of it, so the payload was being read as text rather than as base64. The bytes were all there and no player could make anything of them; the clip is handed on typed for its container alone, which is where the codecs are written down anyway.'
  ]},
  {v:'0.9.8', date:'2026-09-02', title:'Everything stays where it was put', notes:[
    'No decoration animation grows what it decorates any more: the hub’s echo opens to where its rings are drawn and no further, and the local multiverse’s sheets come out from behind the entry to their own places rather than sailing past them. The light on a fan-fiction weave crosses it left to right — the mask is wider than the patch, so the position had to count down, and written the obvious way round it swept backwards.',
    'A crossbar now stays where it was drawn whichever end of the connector is dragged. Anchoring it to one end answered half the question and created the other half; the bar’s real requirement is not which end it is measured from but that it should not move, so where it was is remembered and offered back first.',
    'Pulling an empty entry’s corner inward makes it smaller. It was clamped to the size a NEW entry is created at rather than the size an auto-sized one settles to, so the first pixel of the drag jumped a small box to a big one.',
    'The Management panel folds and searches: every category shuts at a click on its heading, and the box at the top finds a tag by name. Untagged is written plainly rather than drawn as a tag — it is a bucket, not a label anybody wrote — and nothing on the panel is set in italic.',
    'A comment opens at full size in the card About uses, with the ⤢ beside it; an entry with no tags no longer carries a line saying so; and a clip too big for the page is re-encoded to fit instead of being refused, with no fixed size limit at all — what matters is whether the page can still be published, which depends on everything else the chart is carrying.',
    'A callout is set at the plate’s size, connectors no longer bend to avoid one, and moving either entry carries the card along with its connector so the leader keeps the length and angle it was aimed at. Its anchor is a real handle now — it slides along the line and takes the card with it, with a place every twentieth of the line under Shift — clicking the card no longer takes the keyboard, so Delete deletes it, and its own Delete button works: the outside-click closer ran in the capture phase and had already cleared the card before the button’s handler saw it.'
  ]},
  {v:'0.9.7', date:'2026-09-02', title:'A tag looks like a tag', notes:[
    'Save says what actually went wrong. "Save failed: request failed" named nothing anybody could act on; a chart too big to publish now names the picture or clip that is making it big, and a figure that would take the page past that limit is refused while the file is still in your hand rather than at save time. The publish itself no longer assumes which shape of page the host wants — it offers one, and if the host complains about the shape it offers the other.',
    'A callout has a card of its own: the words and a Delete, instead of the entry editor’s archetype, link, colours, tags and language tabs, none of which a callout has. It is no longer offered as an archetype either. Carrying one swings it about the place it points at, with Shift holding the angle to eighths of a turn and drawing the rays it snaps to; the dot on the connector is a handle as well, so where a callout attaches slides along the line and takes the card with it. The side its leader arrives at no longer offers a port, and selecting either end of a connector lights its callouts — and a callout lights the connector it is about.',
    'A connector whose source is dragged lengthens instead of re-shaping: the crossbar can now be held at the FAR end, so moving an entry adds to its own leg rather than lifting the whole knee to a new height.',
    'Tags are drawn as tags — a luggage label with a pointed end and an eyelet — on the panel, in an entry’s settings and in the drawer alike. The last group is Special, in italic: it holds Untagged, anything unfiled, and every tag that does something, whatever else claims it. "multiversal hub" and "local multiverse" are written without their hyphens, and charts using the old spelling are corrected as they open.',
    'The fan-fiction weave is drawn in gold rather than a warm grey that could barely be seen. And a special tag’s decoration performs what it means while the entry is under the pointer or open in the panel: the hub’s echo goes out and fades, a band of light crosses the weave, the local multiverse’s sheets stream away and dissolve.',
    'A figure in a comment is carried to any line in the text and sized by its corner, and a comment too long for the panel scrolls instead of pushing the sections under it off the screen.',
    'A press that armed the click-swallow and never got its click could swallow an unrelated click any length of time later. The claim expires.'
  ]},
  {v:'0.9.6', date:'2026-09-02', title:'A callout is an entry', notes:[
    'A pocket reality’s OTHER borders behave like its outermost one. An arrowhead pulled from an inner ring is cut off at that ring rather than at the box, and a headless line meeting any ring but the innermost stops just under it instead of coming out the far side — the deep sink that hides a line under the entry’s fill only ever had a fill to hide under on ring 0.',
    'A callout is no longer a property of a connector but an entry in its own right. There can be any number of them on one connector, they no longer share a field with the plate a connector wears, and — because they are entries — connectors attach to them exactly as they attach to a reality. They are dragged, coloured, tagged, resized, copied and undone like anything else on the chart. Charts written when a leader note was a connector’s own field are converted as they open.',
    'An entry’s comment is drawn like every other formatted text on the page. It used to be set in a dimmed italic of its own, so the face, the weight and the colour a reader wrote in arrived under a slant nobody asked for.',
    'And a comment can carry pictures and video clips in the flow of it, the way a figure stands in a document. A file is embedded, so it travels with the chart; a clip too large to carry can be given as a link. Figures belong to the comment and never reach the drawing.',
    'A multiversal hub and a local multiverse have stopped being archetypes and become tags. Both were scenery an entry HAS rather than an outline it IS, and as tags they compose: a pocket reality can be a hub, a mirror reality can be a local multiverse, and each keeps its own border, its own colours and its own ports.'
  ]},
  {v:'0.9.5', date:'2026-09-02', title:'The pad was the culprit', notes:[
    'Connectors meet a pocket reality\u2019s rippled border exactly, at every phase of the wave and however many connectors share the side. The cause was never the wave arithmetic: an entry\u2019s invisible hover pad was being painted as a solid rectangle over the last pixels of every connector arriving at it, because `.node > rect` is a more specific selector than the class that was supposed to keep it unfilled.',
    'The same specificity trap was filling the character-bio placeholder figure; it is an outline again.',
    'A leader line is carried a few pixels into its card, so a card reached near a corner can no longer leave the line hanging in the air.',
    'The drawing no longer selects text: a double-click on an entry or on empty ground, and a pan across the page, leave the browser\u2019s selection alone. Panels and fields keep it.',
    'The apparatus that used to steer a merged lineage\u2019s note out of the fan is gone \u2014 it existed to guess a good spot, and a leader is aimed by hand now.'
  ]},
  {v:'0.9.4', date:'2026-09-01', title:'Nothing crosses the border', notes:[
    'The About panel scrolls instead of running off the bottom of the screen.',
    'A fan of connectors keeps its even share of an edge AND drops straight onto the bar: a lineage feeding a merge now lands under its own port rather than under the middle of its entry, so the landing moves and the port does not.',
    'Nothing crosses a rippled border any more. A cap begins where the border is rather than where the line stops \u2014 which on a pocket reality is deliberately under the fill \u2014 and every arrowhead meeting a ripple is cut off at the outline, so it touches without entering, exactly as an ordinary entry\u2019s fill cuts one.',
    'A leader card is picked up anywhere on it, not only along its border, and carrying one no longer paints the rest of the page in selection blue.',
    'An exported page is always a standards-mode document. A page serialised from the DOM carries no doctype, and quirks mode changes what the text editors produce.'
  ]},
  {v:'0.9.3', date:'2026-09-01', title:'Even ground', notes:[
    'Connectors sharing one side of an entry keep their even share of it \u2014 the straightening nudge was bunching an amalgam parent\u2019s lineages and pulling them off centre.',
    'Putting a reading over a word keeps everything the word was wearing, and every character of it: bold, colour, rules and brackets all survived only until a reading was placed over them.',
    'Pocket reality, from every side and at every ring: a headless line now runs to the deepest the ripple ever reaches, so no phase of the wave can leave it short, and the cap that crosses an outer ring reaches past that ring\u2019s own wave rather than stopping inside it.',
    'Double-clicking a leader card opens its text again \u2014 the whole card had become a hairline handle; the handle is now an invisible border laid over it.',
    'Clearing an entry\u2019s text leaves it empty instead of putting the old words back.'
  ]},
  {v:'0.9.2', date:'2026-09-01', title:'The knee stays put', notes:[
    'A connector\u2019s corner is anchored to the entry it leaves rather than sitting halfway along: dragging the far entry now lengthens the far leg and leaves the corner where it was.',
    'Two entries up to about twenty pixels out of true are joined by one straight line \u2014 the ports have more room to take it up than they were being allowed.',
    'Arrowheads on a pocket reality are whole again: the ripple\u2019s period is the width of an arrowhead, so an entry\u2019s own fill was cutting a curve across every head drawn under it. They stand on the wave instead.',
    'A connector with no arrowhead is carried a couple of pixels under a rippled border, so it meets it rather than stopping a hair short of it.',
    'An entry can be created with nothing written in it, and a connector\u2019s leader note can stay empty.'
  ]},
  {v:'0.9.1', date:'2026-09-01', title:'Straight lines', notes:[
    'A connector into a pocket reality now ends on the ripple itself, worked out at the exact point it arrives — no gap at a trough, no overshoot at a crest.',
    'Two entries a few pixels out of true are joined by a straight line: the ports slide along their own sides to close the gap, and a step is drawn only for an offset large enough to mean something.',
    'A lineage feeding a merge comes straight down onto its landing on the bar instead of stepping across to it.',
    'One colour renders as one colour: a connector\u2019s line was drawn a shade weaker than its own arrowhead and than a merged construction beside it.',
    'Leader notes can be made again — the first click of the gesture was closing the very popover that started it. Escape leaves at either stage, and Shift shows the eight directions it snaps to, while placing one and while swinging one already on the chart.',
    'Smart guides prefer lining two entries up by their middles over an edge that happens to be a pixel nearer, which is what makes a connector between two differently sized entries run straight.',
    'An entry at a negative coordinate keeps its top-left resize grip, and a corner is given up only where a badge or a chip is genuinely on it.',
    'Reference marks are set smaller, so a citation reads as a mark beside the text rather than a second word in it.'
  ]},
  {v:'0.9.0', date:'2026-09-01', title:'Rhizome', notes:[
    'Renamed from Axiom Nexus. Saved charts and exported files are unaffected.',
    'Connectors: an orthogonal route can no longer be drawn on a slant, and a run-out is always long enough to hold the arrowhead put on it.',
    'Pocket reality entries take the same connectors as every other archetype — no sunken arrowheads, no stub through the border, no longer run-out.',
    'A "double" connector line style, matching the double underline.',
    'A label written on one line is no longer folded: the box widens to hold it, and clips past the width a box may reach.',
    'Enter settles a text field and hands the keyboard back; Shift+Enter breaks the line.',
    'Typing at the head of a reading goes into the reading rather than the text in front of it.',
    'Smart guides are offered while Shift is held rather than on every drag.',
    'Resize grips on all four corners, skipping any corner a link badge or a language chip already occupies.',
    'A tighter wave on the wavy connector style, with shorter quiet stretches at its corners.'
  ]}
];
/* On the site the log is a file beside the program (build_site, build.py),
   fetched the first time the history is unfolded; every other copy carries it
   inline. */
const VERSION_LOG_FILE_RE = /"(versions\.[0-9a-f]{16}\.js)"/;
let versionLogLoaded = Array.isArray(VERSION_LOG) ? VERSION_LOG : null;
async function versionLogText(name){
  const res = await fetch(new URL(name, location.href));
  if(!res.ok) throw new Error('could not fetch ' + name + ' (' + res.status + ').');
  return res.text();
}
function versionEntriesHtml(list){
  return list.map(r=>
    `<div class="version-entry"><div class="version-head">` +
    `<b>${escapeHtml(r.v)}</b>${r.title ? ' — ' + escapeHtml(r.title) : ''}` +
    `<span class="version-date">${escapeHtml(r.date)}</span></div>` +
    `<ul>${r.notes.map(t=> `<li>${escapeHtml(t)}</li>`).join('')}</ul></div>`
  ).join('') + '<p class="version-foot">Releases before 0.9.0 were not numbered.</p>';
}
/* Discord's mark copies the name, since no link opens a profile by it;
   the mark says so for a moment, as a copied link's button does. */
{
  const b = document.querySelector('#aboutContacts [data-copy]');
  if(b) b.addEventListener('click', async ()=>{
    const idle = b.title;
    let ok = false;
    try{ await navigator.clipboard.writeText(b.dataset.copy); ok = true; }catch(e){}
    b.classList.add('done');
    b.title = ok ? 'Copied: ' + b.dataset.copy : 'Discord: @' + b.dataset.copy;
    clearTimeout(b.timer);
    b.timer = setTimeout(()=>{ b.classList.remove('done'); b.title = idle; }, 1600);
  });
}
function renderVersionInfo(){
  const line = document.getElementById('aboutVersion');
  if(line) line.textContent = `${APP_NAME} · version ${APP_VERSION}`;
  const log = document.getElementById('versionLog');
  if(!log) return;
  /* Folded away: the history is longer than everything else in the card
     put together, and it is the part almost nobody opens About for. */
  log.innerHTML = '<details><summary>Version history</summary><div class="version-list">' +
    (versionLogLoaded ? versionEntriesHtml(versionLogLoaded) : '') + '</div></details>';
  if(versionLogLoaded) return;
  const details = log.querySelector('details'), list = log.querySelector('.version-list');
  details.addEventListener('toggle', async ()=>{
    if(!details.open || versionLogLoaded || list.dataset.asked) return;
    list.dataset.asked = '1';
    list.innerHTML = '<p class="version-foot">Loading…</p>';
    try{
      /* The file is JSON (js_literal_json, build.py), parsed as data: the
         site's policy forbids Function(). */
      versionLogLoaded = JSON.parse(await versionLogText(VERSION_LOG));
      list.innerHTML = versionEntriesHtml(versionLogLoaded);
    } catch(e){
      delete list.dataset.asked;
      list.innerHTML = '<p class="version-foot">The history could not be fetched. Fold it and try again.</p>';
    }
  });
}
/* A comment read at full size, outside the narrow drawer. */
const noteOverlay = document.getElementById('noteOverlay');
function openNoteOverlay(id){
  const n = nodes.get(id);
  if(!n || !noteOverlay) return;
  document.getElementById('noteOverlayTitle').innerHTML = inlineToHtml(n.label || '') || 'Note';
  const body = document.getElementById('noteOverlayBody');
  const text = (n.note || '').trim();
  body.innerHTML = text
    ? markupToRichHtml(n.note)
    : '<p class="note-overlay-empty">This entry has no note yet.</p>';
  noteOverlay.classList.add('open');
}
if(noteOverlay){
  document.getElementById('noteOverlayClose').onclick = ()=> noteOverlay.classList.remove('open');
  noteOverlay.addEventListener('click', ev=>{
    if(ev.target === noteOverlay) noteOverlay.classList.remove('open');
  });
}
{
  const btn = document.getElementById('detailNoteExpand');
  if(btn) btn.onclick = (ev)=>{
    ev.stopPropagation();
    /* Whatever is still sitting in the typing pause is what the reader
       wrote, so it is settled before it is shown back to them. */
    flushDetailNoteCommit();
    if(selectedId) openNoteOverlay(selectedId);
  };
}
const aboutOverlay = document.getElementById('aboutOverlay');
renderVersionInfo();
document.getElementById('aboutToggle').onclick = ()=>{
  closeToolbarMenus('aboutOverlay');
  showChartWords();
  aboutOverlay.classList.add('open');
};
document.getElementById('aboutClose').onclick = ()=> aboutOverlay.classList.remove('open');
aboutOverlay.addEventListener('click', e=>{ if(e.target===aboutOverlay) aboutOverlay.classList.remove('open'); });

/* What the chart is called and what it is about: the chart's settings, not the
   platform's. build.py writes them into <title> and the link preview. */
var chartWordsReady = false;
/* The wordmark is the chart's name, its words joined by the red dot, where a
   phone may break the line. The build writes the same (wordmark_html). */
function wordmarkHtml(name){
  return String(name).trim().split(/\s+/).map(w=> escapeHtml(w)).join('<span>·</span><wbr>');
}
function chartWord(key){
  const v = SETTINGS && typeof SETTINGS[key] === 'string' ? SETTINGS[key].trim() : '';
  return v;
}
function showChartWords(){
  if(!chartWordsReady) return;
  const title = chartWord('title');
  document.title = title || APP_NAME;
  const mark = document.getElementById('wordmark');
  if(mark){ const html = wordmarkHtml(title || APP_NAME); if(mark.innerHTML !== html) mark.innerHTML = html; }
  showLogo(title || APP_NAME);
  const box = document.getElementById('aboutChart');
  if(box){
    const about = chartWord('about');
    box.innerHTML = (title ? `<h3 class="about-chart-title">${escapeHtml(title)}</h3>` : '') +
      (about ? `<div class="about-chart-text">${markupToRichHtml(about)}</div>` : '');
  }
  showTagline();
  /* What is being typed is left alone: a rebuild while the field is in
     the hand would put back the value it had before the keystroke. */
  [['chartTitleField', 'title'], ['chartDescField', 'description'], ['chartAboutField', 'about']].forEach(([id, key])=>{
    const f = document.getElementById(id);
    if(f && document.activeElement !== f) f.value = SETTINGS && typeof SETTINGS[key] === 'string' ? SETTINGS[key] : '';
  });
  showEmbed();
}
/* ---- The chart in another site's page (?embed) ----
   Read-only there whoever looks (EMBED, 01-store.js), with its name as the
   way to its own page; settings.embed === false shows only that way. A
   frame cannot be refused from Pages, which sends no headers, so the page
   refuses to draw in one instead. */
function embedShut(){ return !!(SETTINGS && SETTINGS.embed === false); }
function embedSrc(entryId){
  const c = CHART_SLUG || new URLSearchParams(location.search).get('c');
  return location.origin + location.pathname + '?' + (c ? 'c=' + encodeURIComponent(c) + '&' : '') + 'embed' +
    (entryId && nodes.has(entryId) ? '#entry=' + encodeURIComponent(entryId) : '');
}
function embedCode(){
  const pick = document.getElementById('embedEntry');
  const title = chartWord('title') || APP_NAME;
  return `<iframe src="${escapeHtml(embedSrc(pick && pick.checked ? selectedId : ''))}" title="${escapeHtml(title)}" ` +
    'width="100%" height="600" style="border:0" loading="lazy" allowfullscreen></iframe>';
}
function showEmbed(){
  const shut = embedShut();
  const btn = document.getElementById('embedCodeToggle');
  const box = document.getElementById('aboutEmbed');
  if(btn){
    btn.hidden = EMBED || shut || !/^https?:$/.test(location.protocol);
    if(btn.hidden && box){ box.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
  }
  if(box && !box.hidden){
    const code = document.getElementById('embedCode');
    const pick = document.getElementById('embedEntry');
    if(pick){ pick.disabled = !selectedId; if(!selectedId) pick.checked = false; }
    if(code) code.value = embedCode();
  }
  const field = document.getElementById('chartEmbedField');
  if(field) field.checked = !shut;
  if(!EMBED) return;
  const closed = shut && window.top !== window.self;
  document.documentElement.classList.toggle('embed-shut', closed);
  const open = document.getElementById('embedOpen');
  if(open){
    open.hidden = closed;
    open.href = ownPageHref();
    open.title = 'Open the chart on its own page';
    const name = document.getElementById('embedOpenName');
    const title = chartWord('title') || APP_NAME;
    if(name && name.textContent !== title) name.textContent = title;
  }
  const shutBox = document.getElementById('embedClosed');
  if(shutBox) shutBox.hidden = !closed;
  const shutOpen = document.getElementById('embedClosedOpen');
  if(shutOpen) shutOpen.href = ownPageHref();
}
(()=>{
  const btn = document.getElementById('embedCodeToggle');
  const box = document.getElementById('aboutEmbed');
  if(btn && box) btn.addEventListener('click', ()=>{
    box.hidden = !box.hidden;
    btn.setAttribute('aria-expanded', String(!box.hidden));
    showEmbed();
  });
  const pick = document.getElementById('embedEntry');
  if(pick) pick.addEventListener('change', showEmbed);
  const copy = document.getElementById('embedCopy');
  if(copy) copy.addEventListener('click', async ()=>{
    const code = document.getElementById('embedCode');
    let copied = false;
    try{ await navigator.clipboard.writeText(embedCode()); copied = true; }catch(e){}
    if(!copied && code){ code.focus(); code.select(); }
    copy.textContent = copied ? 'Copied' : 'Selected: press Ctrl+C';
    clearTimeout(copy.timer);
    copy.timer = setTimeout(()=>{ copy.textContent = 'Copy'; }, 1600);
  });
  // The way out goes to the entry that is open, if one is.
  const open = document.getElementById('embedOpen');
  if(open) ['pointerdown', 'focus'].forEach(t=> open.addEventListener(t, ()=>{
    open.href = selectedId && nodes.has(selectedId) ? entryLink(selectedId) : ownPageHref();
  }));
  const field = document.getElementById('chartEmbedField');
  if(field) field.addEventListener('change', ()=>{
    if(field.checked === !embedShut()) return;
    applyEdit(()=>{ if(field.checked) delete SETTINGS.embed; else SETTINGS.embed = false; });
    showChartWords();
  });
})();
/* The wheel over an embedded chart scrolls the page around it; this says how
   to zoom instead, for a moment. */
let embedHintTimer = 0;
function embedWheelHint(){
  const hint = document.getElementById('embedHint');
  if(!hint) return;
  const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
  hint.textContent = mac ? 'Hold \u2318 and scroll to zoom' : 'Hold Ctrl and scroll to zoom';
  hint.hidden = false;
  hint.classList.add('show');
  clearTimeout(embedHintTimer);
  embedHintTimer = setTimeout(()=> hint.classList.remove('show'), 1400);
}
/* settings.logo, when there is one, stands on the top bar beside the
   wordmark where settings.logoPlace says, or alone in its place; the
   wordmark comes back for a logo that fails to load. */
function chartLogo(){
  const v = SETTINGS && SETTINGS.logo;
  return typeof v === 'string' && pictureSrcOk(v) ? v : '';
}
function logoPlace(){
  const v = SETTINGS && SETTINGS.logoPlace;
  return LOGO_PLACES.includes(v) ? v : 'left';
}
function showLogo(name){
  const logo = chartLogo();
  const place = logoPlace();
  const head = document.getElementById('brandHead');
  if(head) head.dataset.place = place;
  const src = logo ? shownSrc(logo) : '';
  const img = document.getElementById('brandLogo');
  const mark = document.getElementById('wordmark');
  if(img){
    if(src && img.getAttribute('src') !== src){ img.dataset.failed = ''; img.setAttribute('src', src); }
    if(!src) img.removeAttribute('src');
    img.alt = name;
    img.hidden = !src || img.dataset.failed === src;
  }
  if(mark) mark.hidden = !!(img && !img.hidden) && place === 'alone';
  const places = document.getElementById('chartLogoPlace');
  if(places){
    places.hidden = !src;
    places.querySelectorAll('[data-logo-place]').forEach(b=> b.setAttribute('aria-pressed', String(b.dataset.logoPlace === place)));
  }
  const pre = document.getElementById('chartLogoImage');
  if(pre){
    if(src){ if(pre.getAttribute('src') !== src) pre.setAttribute('src', src); }
    else pre.removeAttribute('src');
    pre.hidden = !src;
  }
  const empty = document.getElementById('chartLogoEmpty');
  if(empty) empty.hidden = !!src;
  const clear = document.getElementById('chartLogoClear');
  if(clear) clear.hidden = !src;
}
(()=>{
  const img = document.getElementById('brandLogo');
  if(!img) return;
  img.addEventListener('error', ()=>{
    if(!img.getAttribute('src')) return;
    img.dataset.failed = img.getAttribute('src');
    img.hidden = true;
    const mark = document.getElementById('wordmark');
    if(mark) mark.hidden = false;
  });
})();
/* Taken when the field is left, as one edit. Empty means the setting is absent,
   so the platform's name returns. */
[['chartTitleField', 'title'], ['chartDescField', 'description'], ['chartAboutField', 'about']].forEach(([id, key])=>{
  const f = document.getElementById(id);
  if(!f) return;
  f.addEventListener('change', ()=>{
    const v = key === 'about' ? f.value.replace(/\s+$/, '') : f.value.trim();
    const was = SETTINGS && typeof SETTINGS[key] === 'string' ? SETTINGS[key] : '';
    if(v === was) return;
    applyEdit(()=>{ if(v) SETTINGS[key] = v; else delete SETTINGS[key]; });
    showChartWords();
  });
});
/* The line under the wordmark: settings.tagline, in an entry's markup, written
   in About with the same toolbar. */
function showTagline(){
  const sub = document.getElementById('brandTagline');
  const own = SETTINGS && typeof SETTINGS.tagline === 'string' ? SETTINGS.tagline : '';
  if(sub){
    sub.innerHTML = own.trim() ? inlineToHtml(own) : '';
    sub.hidden = !own.trim();
  }
  /* The field is a rich one only once part 24 has made it so
     (taglineFieldReady, set where it is made, in 25-figures.js). */
  if(!taglineFieldReady) return;
  const f = document.getElementById('chartTaglineField');
  const rec = f && richFields.get(f.id);
  if(f && !(rec && rec.surface.contains(document.activeElement))) setRichValue(f, own);
}
var taglineFieldReady = false;
/* Taken when the field is left, or on Enter, as one edit. Emptied, the
   chart's line goes, and there is none. */
function takeTagline(){
  const f = document.getElementById('chartTaglineField');
  if(!f) return;
  const v = f.value.replace(/\s+$/, '');
  const was = SETTINGS && typeof SETTINGS.tagline === 'string' ? SETTINGS.tagline : '';
  if(v === was) return;
  applyEdit(()=>{ if(v.trim()) SETTINGS.tagline = v; else delete SETTINGS.tagline; });
  showChartWords();
}
chartWordsReady = true;
showChartWords();

/* This document's own bytes, which Export writes the chart into: fetched when
   possible, else the snapshot taken at load. */
/* Only the page's own content, between PAGE_BEGIN and PAGE_END, so nothing a
   host added is saved. */
/* Assembled from pieces so this file does not contain the markers itself. */
const PAGE_BEGIN_MARK = '<!-- @@PAGE' + ':BEGIN@@ -->';
const PAGE_END_MARK = '<!-- @@PAGE' + ':END@@ -->';
function ownContent(src){
  if(typeof src !== 'string') return null;
  const a = src.indexOf(PAGE_BEGIN_MARK);
  if(a < 0) return null;
  const b = src.lastIndexOf(PAGE_END_MARK);
  if(b >= a) return src.slice(a, b + PAGE_END_MARK.length);
  /* No closing marker is normal for PRISTINE_HTML, serialised before the parser
     reached it: everything after the opening marker is the page. */
  return src.slice(a).replace(/(?:\s*<\/(?:body|html)>)+\s*$/i, '') + '\n' + PAGE_END_MARK;
}
async function readOwnSource(){
  let raw = null;
  try{
    const res = await fetch(location.href, {cache:'no-store'});
    if(res.ok) raw = await res.text();
  }catch(e){ /* file:// and a host that refuses both land here */ }
  let mine = ownContent(raw);
  if(mine) return inlineSiteFiles(mine);
  mine = ownContent(PRISTINE_HTML);
  if(mine) return inlineSiteFiles(mine);
  /* Neither source carried the markers: refuse rather than save the host's
     document. */
  if(raw && chartSpanIn(raw)) return raw;
  throw new Error('Could not read this page\u2019s own source.');
}
/* On the site the program and stylesheet are files named by hash (build_site),
   so a Save does not make readers download them again. A copy made from this
   page is one file: they are put back inside. */
/* The marks build_site writes for editing parts, the stand-ins region and each
   part's mark. Spelled with escapes so this part holds none itself. */
const EDITOR_REGION_RE = /\n?\/\*! @editor \*\/[\s\S]*?var RIZOMATICA_EDITOR = "(editor\.[0-9a-f]{16}\.js)";\n\/\*! @editor-end \*\/\n?/;
const EDITOR_MARK_RE = /\/\*! @lazy ([\w.-]+) \*\//g;
const EDITOR_PART_RE = /\/\*! @part ([\w.-]+) \*\//;
const SITE_FILE_RE = /<script src="([\w.-]+\.js)" data-inline><\/script>|<link rel="stylesheet" href="([\w.-]+\.css)" data-inline>/g;
/* The site's page also carries a prerendered drawing (tools/prerender.js); a
   copy draws itself, so it is removed. Markers are put together at run time. */
const PRERENDER_MARKS = ['!--rizomatica:prerendered--', '!--/rizomatica:prerendered--'].map(m=> String.fromCharCode(60) + m + '>');
function withoutPrerendered(src){
  const [begin, end] = PRERENDER_MARKS;
  return src.split(begin).map((piece, i)=> i ? piece.slice(piece.indexOf(end) + end.length) : piece).join('');
}
async function inlineSiteFiles(src){
  if(!src.match(SITE_FILE_RE)) return src;
  src = withoutPrerendered(src);
  const found = [...src.matchAll(SITE_FILE_RE)];
  const texts = await Promise.all(found.map(async m=>{
    const name = m[1] || m[2];
    const res = await fetch(new URL(name, location.href));
    if(!res.ok) throw new Error('could not fetch ' + name + ' (' + res.status + ').');
    return res.text();
  }));
  /* The program on the site names its version log rather than holding it
     (see renderVersionInfo); a copy holds it, as the program it was cut
     from did. */
  for(let i = 0; i < found.length; i++){
    const named = found[i][1] && texts[i].match(VERSION_LOG_FILE_RE);
    if(!named) continue;
    const log = await versionLogText(named[1]);
    texts[i] = texts[i].slice(0, named.index) + '(' + log + ')' + texts[i].slice(named.index + named[0].length);
  }
  /* …and its editing parts, a file of their own on the site (LAZY_PARTS): each
     goes back where its mark stands, and the stand-ins go. */
  for(let i = 0; i < found.length; i++){
    const region = found[i][1] && texts[i].match(EDITOR_REGION_RE);
    if(!region) continue;
    const res = await fetch(new URL(region[1], location.href));
    if(!res.ok) throw new Error('could not fetch ' + region[1] + ' (' + res.status + ').');
    const pieces = (await res.text()).replace(/\n\/\/# sourceMappingURL=[^\n]*\n?$/, '').split(EDITOR_PART_RE);
    const parts = new Map();
    for(let k = 1; k < pieces.length; k += 2) parts.set(pieces[k], pieces[k + 1]);
    const t = texts[i].slice(0, region.index) + '\n' + texts[i].slice(region.index + region[0].length);
    texts[i] = t.replace(EDITOR_MARK_RE, (mark, name)=> parts.has(name) ? parts.get(name) : mark);
  }
  let out = '', at = 0;
  found.forEach((m, i)=>{
    /* Joined by hand, since a replacement string reads `$&`. The closing tag is
       escaped because this line is inside a script in other builds. */
    out += src.slice(at, m.index) + (m[1] ? '<script>\n' + texts[i] + '<\/script>' : '<style>' + texts[i] + '</style>');
    at = m.index + m[0].length;
  });
  return out + src.slice(at);
}
/* A file the user keeps should be a real document: standards mode, a charset, a
   lang. */
function isFullDocument(src){
  /* Only the opening bytes: this file contains the code that writes those tags. */
  const head = src.slice(0, 1024);
  return /^\s*(?:<!--[\s\S]*?-->\s*)*<!doctype\s+html/i.test(head)
      || /<html[\s>]/i.test(head);
}
function ensureFullDocument(src){
  if(isFullDocument(src)){
    /* <html> without <!doctype> is quirks mode, which changes what
       contenteditable produces and the page's metrics. */
    return /^\s*(?:<!--[\s\S]*?-->\s*)*<!doctype/i.test(src.slice(0, 1024))
      ? src : '<!doctype html>\n' + src;
  }
  let head = src, body = '';
  /* Up to the first rendering element is <head>; the rest is body. Crude, but
     the document's shape is our own. */
  const m = src.match(/<(div|svg|main|header|section|nav|button)[\s>]/i);
  if(m){ head = src.slice(0, m.index); body = src.slice(m.index); }
  return '<!doctype html>\n<html lang="en">\n<head>\n'
       + (/<meta\s+charset/i.test(head) ? '' : '<meta charset="utf-8">\n')
       + '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
       + head.trim() + '\n</head>\n<body>\n' + body.trim() + '\n</body>\n</html>\n';
}
/* The @@EDIT regions older pages wrote. Nothing writes them now; Import still
   reads them (chartOfText). */
function extractRegion(src, name){
  const start = `/* @@EDIT:${name}:START@@ */`, end = `/* @@EDIT:${name}:END@@ */`;
  const i = src.indexOf(start), j = src.indexOf(end);
  if(i===-1 || j===-1 || j<i) return null;
  return src.slice(i+start.length, j).trim();
}
/* `chartData` is the chart as this browser keeps it; `chartFileText` is the
   file (src/chart.json) Save sends and Export writes; `writeChart` puts it into
   a copy of the page. */
/* The chart as values for a draft, the outbox or localStorage: entries as
   records, since IndexedDB would flatten an Entry. */
function chartData(){
  return {v:1, nodes: workingNodes.map(recordOfEntry), edgeStyles: EDGE_STYLES,
          stickers: STICKERS, media: MEDIA, comments: COMMENTS,
          tagCats: TAG_CATS, refs: REFS, settings: SETTINGS};
}
/* The chart as its file holds it (chart.schema.json), made from the values
   the page holds: what Save sends and Export writes. */
function chartFileOf(){
  const records = fileNodes(workingNodes);
  return connectorsLifted({
    $schema: SITE_BASE + '/chart.schema.json',
    format: DATA_FORMAT,
    nodes: records.filter(r=> r.shape !== 'split'),
    // A split is a point on a line, kept apart from the entries (see chartOfJson).
    splits: records.filter(r=> r.shape === 'split').map(splitRecordOf),
    edgeStyles: EDGE_STYLES.map(fileEdgeStyle), stickers: fileStickers(STICKERS), media: fileMedia(MEDIA),
    comments: fileComments(COMMENTS), tagCats: fileTagCats(TAG_CATS), refs: fileRefs(REFS), settings: fileSettings(SETTINGS)
  });
}
function chartFileText(){ return chartText(chartFileOf()); }
/* Where the chart stands in a page: its one JSON script element. Written in
   pieces, like PAGE_BEGIN_MARK. */
const CHART_OPEN_TAG = '<script type="application/json" id="' + CHART_ELEMENT_ID + '">';
const CHART_CLOSE_TAG = '</' + 'script>';
function chartSpanIn(src){
  const i = src.indexOf(CHART_OPEN_TAG);
  if(i < 0) return null;
  const from = i + CHART_OPEN_TAG.length;
  const to = src.indexOf(CHART_CLOSE_TAG, from);
  return to < 0 ? null : {from, to};
}
/* Every "<" in the JSON is written \u003c, so the script element cannot be
   ended early. build.py does the same (chart_script). */
function chartForScript(text){
  return String(text).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}
function writeChart(src){
  const at = chartSpanIn(src);
  if(!at) throw new Error('could not find the chart in the page.');
  return src.slice(0, at.from) + '\n' + chartForScript(chartFileText()).replace(/\n$/, '') + '\n' + src.slice(at.to);
}

/* Save indicator: the pill goes busy as a publish starts and stays until the
   page has reloaded. */
const saveStateEl = document.getElementById('saveState');
const saveStateTextEl = document.getElementById('saveStateText');
let saveStateTimer = null;
function setSaveState(kind, msg){
  clearTimeout(saveStateTimer);
  if(!kind){ saveStateEl.className = 'save-state'; saveStateTextEl.textContent = ''; saveStateEl.removeAttribute('title'); return; }
  saveStateEl.className = 'save-state show ' + kind;
  saveStateTextEl.textContent = msg;
  // Cut short when the bar is narrow; whole here.
  saveStateEl.title = msg;
}

/* A window or a top bar's menu goes as it came: kept on the page while it
   fades (.leaving), then let go. Hooked once every part has made its own. */
const WINDOW_LEAVE_MS = 140;
/* A menu made for one opening fades before it is taken off the page. */
function leaveThenRemove(m){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){ m.remove(); return; }
  m.classList.add('leaving');
  setTimeout(()=> m.remove(), WINDOW_LEAVE_MS);
}
setTimeout(()=>{
  const watch = new MutationObserver(list=> list.forEach(m=>{
    const t = m.target;
    if(t.classList.contains('open')){ if(t.classList.contains('leaving')) t.classList.remove('leaving'); return; }
    if(!(m.oldValue || '').split(/\s+/).includes('open') || t.classList.contains('leaving')) return;
    if(matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    t.classList.add('leaving');
    setTimeout(()=> t.classList.remove('leaving'), WINDOW_LEAVE_MS);
  }));
  document.querySelectorAll('.about-overlay, .ask-overlay, .crop-overlay, .file-popover, .free-menu, .edge-popover, .style-bar-drop').forEach(e=>
    watch.observe(e, {attributes: true, attributeFilter: ['class'], attributeOldValue: true}));
  /* Panels and menus shut by `hidden`, wherever and whenever they are made. */
  const HIDDEN_LEAVERS = '.studio-panel, .tag-menu, .bg-menu, .touch-menu';
  new MutationObserver(list=> list.forEach(m=>{
    const t = m.target;
    if(!t.matches || !t.matches(HIDDEN_LEAVERS)) return;
    if(!t.hidden){ if(t.classList.contains('leaving')) t.classList.remove('leaving'); return; }
    if(m.oldValue !== null || t.classList.contains('leaving')) return;
    if(matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    t.classList.add('leaving');
    setTimeout(()=>{ if(t.classList.contains('leaving')) t.classList.remove('leaving'); }, WINDOW_LEAVE_MS);
  })).observe(document.body, {attributes: true, attributeFilter: ['hidden'], attributeOldValue: true, subtree: true});
}, 0);
