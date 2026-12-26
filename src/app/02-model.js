/* ---------------------------------------------------------------------
   Layout engine
   ------------------------------------------------------------------ */
const COLW = 210, ROWH = 118, BOXW = 178, ROOTMARGIN = 70;
// Diameter of a character-bio circle — matched to the height of a default
// box so a row of mixed archetypes lines up.
/* Half again the shortest a default entry may be — a portrait beside a
   row of entries, not a medallion twice their height. */
const BIO_SIZE = 36;
/* A link node: a small round entry standing for another one elsewhere on the
   chart; pressed, it goes there. Half a portrait across, empty: the arrow says
   where. */
const LINK_NODE_SIZE = BIO_SIZE / 2;
const PORT_SIDES = ['top', 'right', 'bottom', 'left'];
const PORTS_MAX = 16;
function cleanPorts(v){
  if(!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const out = {};
  PORT_SIDES.forEach(k=>{
    const c = Math.round(+v[k]);
    if(Number.isFinite(c) && c > 0) out[k] = Math.min(PORTS_MAX, c);
  });
  return Object.keys(out).length ? out : null;
}
function fixedPortsOf(opts, shape){
  return opts && !isFreeShape(shape) && shape !== 'split' && shape !== 'link' ? cleanPorts(opts.ports) : null;
}
/* What can be a switch: an entry with a box of its own. */
function switchable(n){
  return !!n && !isFreeShape(n.shape) && !['split', 'link', 'array', 'callout', 'ellipse'].includes(n.shape || '');
}
function isLinkNode(n){ return !!n && (n.shape || '') === 'link'; }
/* Levers and numbers, like links, have no drawer of settings, notes or lineage. */
function isBareSpecial(n){ return !!n && (!!n.lever || !!n.math); }
/* A split: a dot on a connector out of which two or more connectors go on. Each
   line in and out is a connector of its own. In lineage readings (the text
   view) what comes out reads as coming from what went in; see lineageParentsOf. */
/* The size of a callout's point (LEADER_DOT_R, written out because this part
   runs first): both are points on a line. See migrateSplitDots. */
const SPLIT_SIZE = 5.2;
const SPLIT_SIZE_WAS = 10;
function isSplitNode(n){ return !!n && (n.shape || '') === 'split'; }
/* Round, and so met by connectors and outlined as a circle is. */
function isRoundShape(n){ const s = n && (n.shape || ''); return s === 'ellipse' || s === 'link' || s === 'split'; }
/* The parents an entry descends from, with any split between them looked
   through to the line it stands on; and the children, the same way. */
function lineageParentsOf(n, seen){
  seen = seen || new Set();
  const out = [];
  (n.parents || []).forEach(end=>{
    // A connector drawn again from an entry ("A~~2") is the same lineage.
    const p = baseIdOf(end), q = nodes.get(p);
    if(!q || seen.has(p)) return;
    seen.add(p);
    if(isSplitNode(q)) lineageParentsOf(q, seen).forEach(r=> out.includes(r) || out.push(r));
    else if(!out.includes(p)) out.push(p);
  });
  return out;
}
function lineageChildrenOf(n, seen){
  seen = seen || new Set();
  const out = [];
  (n.children || []).forEach(c=>{
    const q = nodes.get(c);
    if(!q || seen.has(c)) return;
    seen.add(c);
    if(isSplitNode(q)) lineageChildrenOf(q, seen).forEach(r=> out.includes(r) || out.push(r));
    else if(!out.includes(c)) out.push(c);
  });
  return out;
}
/* Archetypes whose drawing already has a second layer take one border colour;
   extra colours are trimmed from the data. */
/* Archetypes that take exactly one border colour. */
const SINGLE_BORDER_SHAPES = new Set([]);
/* Spacing of a multi-coloured border's rings. They step outward, so the list
   reads from the centre out. */
const RING_STEP = 4;
/* A pocket's ripple stays inside its ring's share of the gap, so rings keep the
   ordinary step. */
const POCKET_RING_STEP = RING_STEP;
/* How an entry's border is drawn, with the connectors' names and dash patterns.
   `wavy` is the old pocket-reality border. */
const BORDER_STYLES = {
  solid:   {label:'Solid',        dash:null},
  dashed:  {label:'Dashed',       dash:'7 5'},
  dotted:  {label:'Dotted',       dash:'1.5 4'},
  dashdot: {label:'Dash-dotted',  dash:'9 4 1.5 4'},
  double:  {label:'Double',       dash:null},
  wavy:    {label:'Wavy',         dash:null}
};
function borderStyleOf(n){
  const k = (n && n.border) || 'solid';
  return BORDER_STYLES[k] ? k : 'solid';
}
/* The look of an entry's scenery. Solid is the default and is stored as
   nothing, exactly as a border's is. */
function decorStyleOf(n){
  const k = (n && n.decor) || 'solid';
  return BORDER_STYLES[k] ? k : 'solid';
}
/* Whether the outline actually ripples, asked of the drawing, not the setting:
   ports and connectors take their answers from it. */
/* An amalgam ripples too: the plain rippled outline with its sweep as paint
   (see renderNodes). */
const WAVY_BORDER_SHAPES = ['ellipse', 'image', 'textbox', 'link', 'split'];
function isWavyBorder(n){
  return !!n && borderStyleOf(n) === 'wavy' &&
         !WAVY_BORDER_SHAPES.includes(n.shape || '') && !nodeFigure(n);
}
/* Whether corners are square, asked of the drawing: only an outline with
   corners can square them, and a ripple ignores it. A callout has its own
   corners; a portrait's card, see bioCardSquare. */
const SQUARE_CORNER_SHAPES = ['ellipse', 'image', 'textbox', 'link', 'split'];
function hasSquareCorners(n){
  if(!n || isWavyBorder(n) || SQUARE_CORNER_SHAPES.includes(n.shape || '')) return false;
  return !!n.square;
}
function bioCardSquare(n){ return !!n && ((n.shape || '') === 'ellipse' ? !!n.square : hasSquareCorners(n)); }
/* A rippled portrait: still a circle for ports and clipping; only its outline,
   card line and card ripple. borderProfileOf reads the ripple off the circle
   (rippledRadius). */
/* …and a link node, also a circle. */
const LINK_MARK_MAX = 3;
function linkMarkOf(opts){
  const m = opts && typeof opts.linkMark === 'string' ? Array.from(opts.linkMark.trim()).slice(0, LINK_MARK_MAX).join('') : '';
  return m || null;
}
function isWavyPortrait(n){
  return !!n && ((n.shape || '') === 'ellipse' || (n.shape || '') === 'link') && borderStyleOf(n) === 'wavy';
}
/* Waves round a circle: nearest the ripple's wavelength as an even count, so
   each side's middle is on the baseline. */
function rippleCount(r){
  return 2 * Math.max(2, Math.round(Math.PI * r / POCKET_WAVELEN));
}
/* `count` comes from the innermost circle, so all rings ripple in step. */
function rippledRadius(r, theta, count){
  return r + POCKET_AMP * Math.sin((count || rippleCount(r)) * theta);
}
function rippledCirclePath(cx, cy, r, count){
  const N = count || rippleCount(r), steps = N * 12;
  let d = '';
  for(let k = 0; k < steps; k++){
    const t = k / steps * 2 * Math.PI, rr = rippledRadius(r, t, N);
    d += (k ? 'L' : 'M') + (cx + rr * Math.cos(t)).toFixed(2) + ',' + (cy + rr * Math.sin(t)).toFixed(2);
  }
  return d + 'Z';
}
function ringStepFor(n){ return isWavyBorder(n) ? POCKET_RING_STEP : RING_STEP; }
/* How many borders an entry is drawn with. Ring 0 is the box; each further ring
   steps outward. */
function ringCountOf(n){
  if(mergePainted(n)) return 1;
  return (n && n.colors && n.colors.length) ? n.colors.length : 1;
}
/* Written as a reader types and sees them. */
const HUB_TAG = 'multiversal hub';
const LOCAL_TAG = 'local multiverse';
/* Old spellings, so older charts keep their scenery. See migrateTagSpellings. */
const TAG_RENAMES = {'multiversal-hub': HUB_TAG, 'local-multiverse': LOCAL_TAG};
/* The grounds (drawn in 10-decor.js), declared here because the first chart is
   built while this part runs. */
const FANFIC_TAG = 'fan-fiction';
/* The second ground: a cold grey comb of verticals under unreleased entries, as
   fan-fiction has its gold weave. An entry can carry both. */
const UNRELEASED_TAG = 'unreleased';
/* NSFW: to a reader the entry is blurred under an "18+" badge until pressed,
   and veiled again once out of sight; to the author the badge is faint.
   Unveiled entries are never kept (nsfwOpen). */
const NSFW_TAG = 'NSFW';
const nsfwOpen = new Set();
/* Tags that do something, each with the sentence the panel shows. A tag with an
   effect is added here, and its star appears by itself. */
/* Hub and local multiverse are tags, not shapes, so they compose with any
   archetype and keep its border, colours and ports. */
const SPECIAL_TAGS = {
  [FANFIC_TAG]: 'Entries with this tag are drawn standing on a woven ground.',
  [UNRELEASED_TAG]: 'Entries with this tag are drawn standing on a ruled grey ground.',
  [HUB_TAG]: 'Entries with this tag are drawn with an echo spreading out of them.',
  [LOCAL_TAG]: 'Entries with this tag are drawn with a stack of near-identical worlds behind them.',
  [NSFW_TAG]: 'Entries with this tag hold media not for minors: a reader sees them blurred under an 18+ badge until pressing it.'
};

/* Where each connector's crossbar was last drawn; see joinCandidates. Declared
   here because the first buildModel runs earlier. */
const routeBars = new Map();     // edge key -> {axis:'x'|'y', v:number}
/* Where each callout's anchor actually IS, and what each connector looked
   like when it was put there. */
const leaderAnchors = new Map();   // callout id -> {x, y, at}
const leaderRoutes = new Map();    // edge key -> the route as last drawn  (same reason)
// edge key -> {x, y, at, pts}: where a connector's note was last drawn, for
// the same reason a callout's anchor is kept as a point — see drawEdgeNote.
const noteAnchors = new Map();
/* And every connector's route, for the drag that wants to line one up with
   another. Filled in as they are drawn; cleared with the rest. */
const drawnRoutes = new Map();     // edge key -> the route as last drawn

/* A picture or bare caption is scenery: no ports, no connectors, no decoration. */
function isFreeShape(shape){ return shape === 'image' || shape === 'textbox'; }
/* Which entries turn, and by how much. Entries turn in quarters only, so
   connectors still meet a side square-on; the whole drawing turns with them.
   Captions and pictures turn freely by their own handle and keep an upright
   box. */
function quarterTurnable(n){
  if(!n) return false;
  return !isFreeShape(n.shape || 'rect');
}
/* Whether an entry has a card beside it: a portrait always, another entry
   once asked for one (popCard) and given words for it. */
function hasSideCard(n){
  if(!n) return false;
  const shape = n.shape || 'rect';
  if(shape === 'ellipse') return true;
  return !!n.popCard && boxMayHaveCard(shape, n.figure) && !!String(n.popText || '').trim();
}
/* The shapes a pop-up card may be asked for on: plain boxes, not a figure
   drawn in their place. */
function boxMayHaveCard(shape, figure){
  return !figure && !isFreeShape(shape) && !['ellipse', 'split', 'link', 'callout'].includes(shape);
}
function quarterTurnOf(n){
  if(!n || !n.rot || !quarterTurnable(n)) return 0;
  return ((Math.round(n.rot / 90) * 90) % 360 + 360) % 360;
}
/* Callouts: a comment card off the chart with a leader to what it is about. An
   entry like any other (any number, dragged, styled, saved, connectable); only
   its anchor, a connector and a place along it, is special. The leader is drawn
   in redrawEdges once the route is known. */
/* The lines a leader may wear besides the solid one — see drawLeaderLine. */
const LEADER_LINES = ['dashed', 'dotted', 'dashdot', 'double', 'sinusoid'];
function calloutAnchorOf(opts){
  const L = opts && opts.leader;
  if(!L || typeof L !== 'object') return null;
  if(typeof L.from !== 'string' || typeof L.to !== 'string') return null;
  const at = (typeof L.at === 'number' && L.at >= 0 && L.at <= 1) ? L.at : 0.5;
  const snap = validSnap(L.snap);
  const out = snap ? {from: L.from, to: L.to, at, snap} : {from: L.from, to: L.to, at};
  if(LEADER_LINES.includes(L.line)) out.line = L.line;
  if(L.shelf === true) out.shelf = true;
  return out;
}
function isCalloutNode(n){ return !!n && (n.shape || '') === 'callout'; }
/* Which face of a box a point outside it is seen through (the slab test
   rectBorderPoint solves, answered as a side). */
function sideFacing(n, px, py){
  const dx = px - (n.x + n.w/2), dy = py - (n.y + n.h/2);
  const tx = dx ? (n.w/2) / Math.abs(dx) : Infinity;
  const ty = dy ? (n.h/2) / Math.abs(dy) : Infinity;
  if(tx < ty) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'bottom' : 'top';
}
/* The side a callout's leader arrives at, from the last drawn leader; until one
   is drawn, a bearing from the two entries it joins. */
const calloutLeaderSides = new Map();
function calloutLeaderSide(n){
  if(!n || !n.leader) return null;
  const seen = calloutLeaderSides.get(n.id);
  if(seen) return seen;
  const a = nodes.get(n.leader.from), b = nodes.get(n.leader.to);
  if(!a || !b) return null;
  return sideFacing(n, ((a.x + a.w/2) + (b.x + b.w/2)) / 2,
                       ((a.y + a.h/2) + (b.y + b.h/2)) / 2);
}
/* Which callouts hang off which connector, rebuilt with the model. */
const calloutsByEdge = new Map();
function rebuildCalloutIndex(){
  calloutsByEdge.clear();
  nodes.forEach(n=>{
    if(!isCalloutNode(n) || !n.leader) return;
    const key = calloutEdgeKey(n.leader.from, n.leader.to);
    if(!calloutsByEdge.has(key)) calloutsByEdge.set(key, []);
    calloutsByEdge.get(key).push(n);
  });
}
function capColors(list, shape){
  return SINGLE_BORDER_SHAPES.has(shape) ? list.slice(0, 1) : list;
}
// A hub's echo: few rings, close, so they read as an aura.
const HUB_ECHOES = 3, HUB_ECHO_STEP = 6;
// A local multiverse's stack: how many sheets sit behind the front one, and
// how far each is offset up and to the right.
const LOCAL_SHEETS = 2, LOCAL_SHEET_STEP = 5;
/* Card proportions: a fixed picture band so rows of cards line up; the heading
   larger than the body. */
const CARD_MINW = 132, CARD_MAXW = 210;
const CARD_IMG_H = 66, CARD_BODY_SCALE = 0.82;
/* The card's middle line (what the thing is), a size and a half below the
   heading. */
const CARD_MEDIUM_SCALE = 1 / 1.5;
/* A picture fitted whole takes the band depth it needs, between these bounds. */
/* The picture takes the heading's width; these bound only a picture sized by
   hand. */
const CARD_IMG_MINH = 26, CARD_IMG_MAXH = 800;
/* A free picture starts at a character bio's size. */
const IMAGE_DEFAULT_W = BIO_SIZE, IMAGE_DEFAULT_H = BIO_SIZE;
// A loose caption may run much wider than a chart entry before it wraps.
const TEXTBOX_MAXW = 420;
// Bounds a text box is allowed to take. MAXW is the old fixed width, so a
// long label looks exactly as it always did; short ones now shrink.
/* Whether this view may edit. Declared up here because panels built during load
   ask it. */
let readOnlyView = false;
/* The switches a reader has pressed, against what the chart starts them at. */
var switchFlips = new Set();
/* …and where a reader has put a lever: its id to the position it now stands at. Theirs alone. */
var switchSteps = new Map();
/* …and the numbers a scenario has put into number entries for them: id to the number. */
var mathSets = new Map();
/* Features set aside: true hides them again. */
const SHELVED = {switch: false, template: false};
const LEVER_SIZE = 64;
/* A lever's state (leverState, the reckoner, src/core/reckon.js), for an
   entry whose shape may be one, as a reader has left it. */
function leverOf(id, opts, shape){
  if(isFreeShape(shape) || ['split', 'link', 'array', 'callout', 'ellipse'].includes(shape || '')) return null;
  return leverState(opts && opts.switch, switchSteps.has(id) ? switchSteps.get(id) : undefined);
}
function mathKindOf(opts, shape){
  const m = opts && opts.math;
  return (m === 'number' || m === 'result') && !shape ? m : null;
}
/* Every result's number (reckonSums, the reckoner), written as its words
   for this pass only. */
function settleMath(){
  const sums = reckonSums(nodes, (from, to)=>{
    const st = EDGE_STYLES.find(s=> s.from === from && s.to === to);
    return st && st.note;
  });
  sums.forEach((r, id)=>{
    const n = nodes.get(id);
    n.mathValue = r.value;
    n.mathFirst = r.first;
    n.label = mathFormat(r.value);
  });
}
/* A connector of a sum: number or result into a result. Its note is the
   operator; no callout, no split. */
function isMathEdge(from, to){
  const a = nodes.get(from), b = nodes.get(to);
  return !!(a && b && a.math && b.math === 'result');
}
const NODE_MINW = 84, NODE_MAXW = 178, NODE_MINH = 40;
/* How wide a one-line entry may grow before clipping; wider than NODE_MAXW, the
   limit for text that can wrap. */
const NODE_LINE_MAXW = 300;
/* Padding for what is not a box closed on its words (a loose caption, the wrap
   width). */
const NODE_PAD_X = 7, NODE_PAD_Y = 5;
/* A box closes on its words with one pixel from the inside of the border to the
   ink. So the border's inward reach is part of the padding and varies by style;
   wider styles grow the entry about its middle (see growShiftX). */
const TEXT_GAP = 1;
const NODE_BORDER_W = 1.6;          // .node > rect in the stylesheet; see DOUBLE_LINE_W
/* Border weights (NODE_BORDER_W is stored as nothing), shown as ×0.5 to ×3.
   Double borders and ripples take them too. */
const BORDER_WEIGHTS = [0.8, 1.6, 2.4, 3.2, 4, 4.8];
function borderWOf(n){
  return (n && n.borderW > 0) ? n.borderW : NODE_BORDER_W;
}
/* A portrait's rim is heavier than a box's border; its card and line take the
   rim's width. */
const BIO_RIM_W = 2;
function bioRimWOf(n){
  return (n && n.borderW > 0) ? n.borderW : BIO_RIM_W;
}
/* How many times the stock weight an entry's border is. */
function weightK(n){ return borderWOf(n) / NODE_BORDER_W; }
/* A double border's band, rail and rail's offset, at that weight. */
function dblBandOf(n){ return DOUBLE_BAND_W * weightK(n); }
function dblLineOf(n){ return DOUBLE_LINE_W * weightK(n); }
function dblOffOf(n){ return DOUBLE_LINE_OFF * weightK(n); }
/* A double line is the same everywhere: a band DOUBLE_BAND_W wide with a
   DOUBLE_GAP_W gutter (.dbl-outer/.dbl-inner in the stylesheet). Wider than a
   plain border, it grows the entry about its middle (see growShiftX). */
const DOUBLE_BAND_W = 3.8;
const DOUBLE_GAP_W = 1.3;
const DOUBLE_LINE_W = (DOUBLE_BAND_W - DOUBLE_GAP_W) / 2;
/* How far each rail's centre stands from the box's edge, out and in. */
const DOUBLE_LINE_OFF = (DOUBLE_BAND_W - DOUBLE_LINE_W) / 2;
function borderReachIn(n){
  if(isTextboxShape(n)) return TEXTBOX_FRAME_W / 2;
  if(isWavyBorder(n) || isWavyPortrait(n)) return POCKET_AMP + borderWOf(n) / 2;
  if(borderStyleOf(n) === 'double') return dblBandOf(n) / 2;
  return borderWOf(n) / 2;
}
/* A caption's frame stands where an entry's border would; its border style does
   not move it. */
const TEXTBOX_FRAME_W = 1;
function isTextboxShape(n){ return !!n && (n.shape || '') === 'textbox'; }
/* A ripple keeps its troughs off the words but gives up the pixel there, so
   turning a border wavy does not grow the entry. Its inward reach is
   borderReachIn's. */
/* A rippled figure is not among them: its ripple stands outside its
   outline (figureOutlineD), so its words are as far in as a plain one's. */
function textReachIn(n){
  return (isWavyBorder(n) && !isWavyPortrait(n)) ? POCKET_AMP + borderWOf(n) / 2 - TEXT_GAP
       : borderReachIn(n);
}
/* A rippled figure: met at its outline (figureProfile), only the drawing
   ripples (figureOutlineD). Not isWavyBorder, which means a rippled box. */
function isWavyFigure(n){
  return !!n && borderStyleOf(n) === 'wavy' && !!nodeFigure(n);
}
function textInsetFor(n){ return TEXT_GAP + textReachIn(n); }
/* How round a box closed on its words may be: the ink's corner keeps its pixel
   only while r ≤ half + TEXT_GAP (half: half-width of the innermost line). A
   double border's inner rail sits DOUBLE_LINE_OFF in, so its edge radius is
   that much larger. Returns the radius of ring 0's outermost line. */
function inkCornerR(n){
  if(isTextboxShape(n)) return TEXT_GAP + TEXTBOX_FRAME_W / 2;
  if(borderStyleOf(n) === 'double') return TEXT_GAP + dblLineOf(n) / 2 + dblOffOf(n);
  return TEXT_GAP + borderWOf(n) / 2;
}
function round2(v){ return Math.round(v * 100) / 100; }
/* Height of a one-line entry; a stored position is its middle (see
   NODE_GROW_REF). */
const NODE_FIT_MINH = 24;
// The smallest a portrait may be dragged to; below this it is a dot.
const BIO_MIN_SIZE = 20;
/* Growth is measured from a one-line entry's height (see growShift): taller
   boxes are re-centred, one-line ones never move. */
const NODE_GROW_REF = NODE_FIT_MINH;
// Lines a label may wrap to before the box widens instead.
const NODE_MAX_LINES = 3;

const DEFAULT_NODE_COLOR = '#20242b';
// An array's frame and hatching, until it is given a colour of its own.
const ARRAY_INK = '#000000';
/* The colour a tag gives its entries (SETTINGS.tagColors). Acting tags and
   Untagged have none. */
function tagColorOf(tag){
  const map = SETTINGS.tagColors;
  if(!map || typeof map !== 'object' || tagIsSpecial(tag)) return null;
  return isHexColor(map[tag]) ? map[tag] : null;
}
/* Every colour an entry's tags give it, in the order the tags are listed,
   each once — one ring per colour, as with colours of its own. */
function tagColorsOf(tags){
  if(!tags || !tags.length) return null;
  const out = [];
  tags.forEach(t=>{ const c = tagColorOf(t); if(c && !out.includes(c)) out.push(c); });
  return out.length ? out : null;
}
// Kept in step with --emoji in the stylesheet.
const EMOJI_FAMILY = "'Noto Color Emoji','Apple Color Emoji','Segoe UI Emoji',sans-serif";
/* The default-text chip, drawn as SVG rectangles: Windows has no flag emoji. */
const DEFAULT_LANG_CHIP = '\uD83C\uDDFA\uD83C\uDDF8';   // 🇺🇸

/* A language tab named by an ISO 3166 country code (two or three letters) is
   shown and kept as that country's flag. Language-only codes (EN, ENG, JA) stay
   words. */
const COUNTRY_CODES = (()=>{
  const two = new Map();
  ('ABWAW AFGAF AGOAO AIAAI ALAAX ALBAL ANDAD AREAE ARGAR ARMAM ASMAS ' +
  'ATAAQ ATFTF ATGAG AUSAU AUTAT AZEAZ BDIBI BELBE BENBJ BESBQ BFABF ' +
  'BGDBD BGRBG BHRBH BHSBS BIHBA BLMBL BLRBY BLZBZ BMUBM BOLBO BRABR ' +
  'BRBBB BRNBN BTNBT BVTBV BWABW CAFCF CANCA CCKCC CHECH CHLCL CHNCN ' +
  'CIVCI CMRCM CODCD COGCG COKCK COLCO COMKM CPVCV CRICR CUBCU CUWCW ' +
  'CXRCX CYMKY CYPCY CZECZ DEUDE DJIDJ DMADM DNKDK DOMDO DZADZ ECUEC ' +
  'EGYEG ERIER ESHEH ESPES ESTEE ETHET FINFI FJIFJ FLKFK FRAFR FROFO ' +
  'FSMFM GABGA GBRGB GEOGE GGYGG GHAGH GIBGI GINGN GLPGP GMBGM GNBGW ' +
  'GNQGQ GRCGR GRDGD GRLGL GTMGT GUFGF GUMGU GUYGY HKGHK HMDHM HNDHN ' +
  'HRVHR HTIHT HUNHU IDNID IMNIM INDIN IOTIO IRLIE IRNIR IRQIQ ISLIS ' +
  'ISRIL ITAIT JAMJM JEYJE JORJO JPNJP KAZKZ KENKE KGZKG KHMKH KIRKI ' +
  'KNAKN KORKR KWTKW LAOLA LBNLB LBRLR LBYLY LCALC LIELI LKALK LSOLS ' +
  'LTULT LUXLU LVALV MACMO MAFMF MARMA MCOMC MDAMD MDGMG MDVMV MEXMX ' +
  'MHLMH MKDMK MLIML MLTMT MMRMM MNEME MNGMN MNPMP MOZMZ MRTMR MSRMS ' +
  'MTQMQ MUSMU MWIMW MYSMY MYTYT NAMNA NCLNC NERNE NFKNF NGANG NICNI ' +
  'NIUNU NLDNL NORNO NPLNP NRUNR NZLNZ OMNOM PAKPK PANPA PCNPN PERPE ' +
  'PHLPH PLWPW PNGPG POLPL PRIPR PRKKP PRTPT PRYPY PSEPS PYFPF QATQA ' +
  'REURE ROURO RUSRU RWARW SAUSA SDNSD SENSN SGPSG SGSGS SHNSH SJMSJ ' +
  'SLBSB SLESL SLVSV SMRSM SOMSO SPMPM SRBRS SSDSS STPST SURSR SVKSK ' +
  'SVNSI SWESE SWZSZ SXMSX SYCSC SYRSY TCATC TCDTD TGOTG THATH TJKTJ ' +
  'TKLTK TKMTM TLSTL TONTO TTOTT TUNTN TURTR TUVTV TWNTW TZATZ UGAUG ' +
  'UKRUA UMIUM URYUY USAUS UZBUZ VATVA VCTVC VENVE VGBVG VIRVI VNMVN ' +
  'VUTVU WLFWF WSMWS YEMYE ZAFZA ZMBZM ZWEZW ').trim().split(' ').forEach(p=>{
    two.set(p.slice(3), p.slice(3));
    two.set(p.slice(0, 3), p.slice(3));
  });
  // Not in the standard's list, but flags all the same, and what is typed.
  two.set('UK', 'GB');
  two.set('EU', 'EU');
  return two;
})();
function flagForCode(text){
  const t = String(text || '').trim().toUpperCase();
  if(!/^[A-Z]{2,3}$/.test(t)) return null;
  const two = COUNTRY_CODES.get(t);
  if(!two) return null;
  return String.fromCodePoint(...[...two].map(c=> 0x1F1E6 + c.charCodeAt(0) - 65));
}

/* id -> node. A repeat connector between the same pair is named "A~~2"
   (baseIdOf) and looked up as A; only get and has resolve it, iteration gives
   each entry once. */
class EntriesByName extends Map {
  get(k){
    const v = super.get(k);
    if(v !== undefined || typeof k !== 'string' || k.indexOf(AGAIN) < 0) return v;
    return super.get(baseIdOf(k));
  }
  has(k){ return super.has(k) || (typeof k === 'string' && k.indexOf(AGAIN) > 0 && super.has(baseIdOf(k))); }
}
const nodes = new EntriesByName();
const structEdges = [];    // {from,to,color,label}
const componentMeta = []; // [{ids, origin:{x,y}, bbox}]

/* workingNodes is the live, editable copy of NODES that the view is built from;
   nothing is written back until Save. */
/* The form entries are written in. In the file: records with named fields; in
   the page: Entry objects (src/core/chart.js) read through idOf, labelOf,
   optsOf, setField…; older list-form entries are still read. DATA_FORMAT: 1
   list, 2 record, 3 merge as a property (migrateAmalgams), 4 small split dots
   (migrateSplitDots), 5 ids n1, n2… (migrateShortIds), 6 splits in their own
   list, 7 negative lever steps, 8 lines in their own list. Steps are MIGRATIONS below; a file with a
   higher number is refused. */
const DATA_FORMAT = 8;
let workingNodes = NODES.map(entryInMemory);

/* Hub and local multiverse were shapes; they become a plain box with the tag,
   filed under a category so the legend shows it. */
/* Mirror (filled) and pocket (rippled) were shapes; they become a background
   and a wavy border, looking the same. */
function migrateArchetypeLooks(list){
  let moved = 0;
  (list || []).forEach(item=>{
    const shape = item && shapeOf(item);
    if(shape !== 'mirror' && shape !== 'pocket') return;
    setField(item, 'shape', null);
    const opts = ownOpts(item);
    if(shape === 'mirror'){
      /* The fill was its border colour; readableOn keeps the label's
         contrasting ink. */
      const c = (Array.isArray(opts.colors) && opts.colors[0]) || DEFAULT_NODE_COLOR;
      if(!Array.isArray(opts.bg) || !opts.bg.length) opts.bg = [c];
    } else {
      if(!opts.border) opts.border = 'wavy';
    }
    moved++;
  });
  return moved;
}
function migrateLegacyArchetypes(list){
  let moved = 0;
  (list || []).forEach(item=>{
    const shape = item && shapeOf(item);
    if(shape !== 'hub' && shape !== 'local') return;
    setField(item, 'shape', null);
    const opts = ownOpts(item);
    const tag = shape === 'hub' ? HUB_TAG : LOCAL_TAG;
    const tags = Array.isArray(opts.tags) ? opts.tags : (opts.tags = []);
    if(tags.indexOf(tag) < 0) tags.push(tag);
    moved++;
  });
  if(moved && typeof TAG_CATS !== 'undefined'){
    [HUB_TAG, LOCAL_TAG].forEach(tag=>{
      if(TAG_CATS.some(c=> c.tags.indexOf(tag) >= 0)) return;
      let bin = TAG_CATS.find(c=> c.name === '__ungrouped__');
      if(!bin){ bin = {name:'__ungrouped__', tags:[]}; TAG_CATS.push(bin); }
      bin.tags.push(tag);
    });
  }
  return moved;
}

/* A leader note that was a connector property becomes a callout entry on the
   same place; redrawEdges positions it when the connector is first routed
   (placePendingCallouts). */
const pendingCallouts = new Map();   // callout id -> {from, to, at, dir, len}
function migrateLeaderNotes(){
  let moved = 0;
  EDGE_STYLES.forEach(st=>{
    if(!st || st.notePos !== 'leader') return;
    const text = typeof st.note === 'string' ? st.note : '';
    const at = (typeof st.noteAt === 'number' && st.noteAt >= 0 && st.noteAt <= 1) ? st.noteAt : 0.5;
    const dir = typeof st.noteDir === 'number' ? st.noteDir : -90;
    const len = (typeof st.noteLen === 'number' && st.noteLen > 0) ? st.noteLen : 68;
    const ids = new Set(workingNodes.map(it=> idOf(it)));
    const id = newEntryId(ids);
    workingNodes.push(newEntry({id, label: text.trim(), shape: 'callout'}, {pos:[0, 0], leader:{from: st.from, to: st.to, at}}));
    pendingCallouts.set(id, {from: st.from, to: st.to, at, dir, len});
    delete st.note; delete st.notePos;
    delete st.noteAt; delete st.noteDir; delete st.noteLen;
    moved++;
  });
  return moved;
}

/* Renamed tags, on entries and in categories. */
function migrateTagSpellings(list){
  let moved = 0;
  const fix = (tags)=>{
    if(!Array.isArray(tags)) return;
    for(let i = 0; i < tags.length; i++){
      const to = TAG_RENAMES[tags[i]];
      if(!to) continue;
      /* Renaming onto a tag the entry already carries would leave it with
         the same tag twice, which the filter would then count twice. */
      if(tags.indexOf(to) >= 0) tags.splice(i--, 1);
      else tags[i] = to;
      moved++;
    }
  };
  (list || []).forEach(item=>{ if(item && optsOf(item)) fix(optsOf(item).tags); });
  if(typeof TAG_CATS !== 'undefined') TAG_CATS.forEach(c=> fix(c && c.tags));
  return moved;
}

/* An amalgam becomes an entry whose lineages merge (mergeOf). Its own colour is
   dropped if two or more lineages fed it. */
function migrateAmalgams(list){
  let moved = 0;
  (list || []).forEach(item=>{
    if(!isEntry(item) || shapeOf(item) !== 'amalgam') return;
    const opts = (optsOf(item) || {});
    const parents = Array.isArray(parentOf(item)) ? parentOf(item).filter(Boolean) : (parentOf(item) ? [parentOf(item)] : []);
    if(parents.length >= 2) delete opts.colors;
    opts.merge = true;
    setField(item, 'shape', null);
    setField(item, 'opts', opts);
    moved++;
  });
  return moved;
}

/* Migrations run once where a chart comes in (open, import, draft, Save), only
   for charts older than this page's form (SETTINGS.format; none = form 1). A
   new step gets the form number it ends at, and DATA_FORMAT goes up by one. */
const MIGRATIONS = [
  // Everything before entries were records: archetypes that became tags
  // and properties, tags respelled, leader notes that became callouts.
  {upTo: 1, run(){
    return migrateLegacyArchetypes(workingNodes) + migrateArchetypeLooks(workingNodes) +
           migrateTagSpellings(workingNodes) + (typeof EDGE_STYLES !== 'undefined' ? migrateLeaderNotes() : 0);
  }},
  // The amalgam archetype, which became a merge on an ordinary entry.
  {upTo: 2, run(){ return migrateAmalgams(workingNodes); }},
  // The split dot, made smaller about the same middle.
  {upTo: 3, run(){ return migrateSplitDots(workingNodes); }},
  // Ids made from the words an entry first had, which became n1, n2…
  {upTo: 4, run(){ return migrateShortIds(workingNodes); }},
  /* Splits get their own list in the file (chartOfJson, chartJsonOf); nothing
     moves in the page. The number makes older pages refuse such a file. */
  {upTo: 5, run(){ return 0; }},
  /* Levers may count down; the number makes older pages refuse such a file. */
  {upTo: 6, run(){ return 0; }},
  /* Lines get their own list in the file (connectorsLifted, connectorsLowered);
     nothing moves in the page. */
  {upTo: 7, run(){ return 0; }}
];
/* Ids become n1, n2… (newEntryId): every id is renamed at once and every place
   holding one rewritten. Former ids are kept in SETTINGS.formerIds so old
   addresses still resolve (entryFromHash). */
/* What entries were called before, as an old id to the one it is now:
   strings both, and at most as many as a chart might have had. */
function cleanFormerIds(v){
  const out = {};
  if(!v || typeof v !== 'object' || Array.isArray(v)) return out;
  Object.keys(v).slice(0, 20000).forEach(k=>{ if(k && typeof v[k] === 'string' && v[k] && v[k] !== k) out[k] = v[k]; });
  return out;
}
function migrateShortIds(list){
  if(!Array.isArray(list)) return 0;
  const SHORT = /^n([1-9][0-9]*)$/;
  let top = 0;
  list.forEach(it=>{ const m = isEntry(it) && SHORT.exec(String(idOf(it))); if(m) top = Math.max(top, +m[1]); });
  const map = new Map();
  list.forEach(it=>{
    if(!isEntry(it) || typeof idOf(it) !== 'string' || SHORT.test(idOf(it)) || map.has(idOf(it))) return;
    map.set(idOf(it), 'n' + (++top));
  });
  if(!map.size) return 0;
  const to = id=> (typeof id === 'string' && map.has(id)) ? map.get(id) : id;
  /* An address that names an entry, in a link or written into words. */
  const addr = text=> typeof text !== 'string' || text.indexOf('#entry=') < 0 ? text
    : text.replace(/#entry=([^&\s"'()<>\]]+)/g, (m, enc)=>{
        let id; try{ id = decodeURIComponent(enc); }catch(e){ return m; }
        return map.has(id) ? '#entry=' + encodeURIComponent(map.get(id)) : m;
      });
  list.forEach(it=>{
    if(!isEntry(it)) return;
    setField(it, 'id', to(idOf(it)));
    if(Array.isArray(parentOf(it))) setField(it, 'parent', parentOf(it).map(to)); else setField(it, 'parent', to(parentOf(it)));
    setField(it, 'label', addr(labelOf(it)));
    setField(it, 'note', addr(noteOf(it)));
    const o = optsOf(it);
    if(!o || typeof o !== 'object') return;
    if(o.leader && typeof o.leader === 'object') o.leader = Object.assign({}, o.leader, {from: to(o.leader.from), to: to(o.leader.to)});
    if(Array.isArray(o.merge)) o.merge = o.merge.map(to);
    if(Array.isArray(o.members)) o.members = o.members.map(to);
    if(typeof o.link === 'string') o.link = map.has(o.link.trim()) ? map.get(o.link.trim()) : addr(o.link);
    if(Array.isArray(o.langTabs)) o.langTabs = o.langTabs.map(t=> t && typeof t === 'object' ? Object.assign({}, t, {text: addr(t.text)}) : t);
  });
  if(typeof EDGE_STYLES !== 'undefined') EDGE_STYLES.forEach(st=>{
    if(!st || typeof st !== 'object') return;
    st.from = to(st.from); st.to = to(st.to);
    if(typeof st.note === 'string') st.note = addr(st.note);
  });
  if(typeof SETTINGS !== 'undefined' && SETTINGS){
    (Array.isArray(SETTINGS.scenarios) ? SETTINGS.scenarios : []).forEach(sc=>{
      if(!sc || typeof sc !== 'object') return;
      if(sc.when && typeof sc.when === 'object') sc.when.node = to(sc.when.node);
      if(Array.isArray(sc.then)) sc.then.forEach(a=>{ if(a && typeof a === 'object') a.node = to(a.node); });
    });
    const was = cleanFormerIds(SETTINGS.formerIds);
    /* An address older still, to an id that is now renamed, follows it. */
    Object.keys(was).forEach(k=>{ was[k] = to(was[k]); });
    map.forEach((v, k)=>{ was[k] = v; });
    SETTINGS.formerIds = was;
  }
  return map.size;
}
/* A split is kept by its corner, so making it smaller would move its
   middle off the line it stands on; the corner moves in by half of what
   it lost. */
function migrateSplitDots(list){
  let moved = 0;
  const by = (SPLIT_SIZE_WAS - SPLIT_SIZE) / 2;
  (list || []).forEach(item=>{
    if(!isEntry(item) || shapeOf(item) !== 'split') return;
    const opts = optsOf(item);
    if(!opts || !Array.isArray(opts.pos) || opts.pos.length < 2) return;
    opts.pos = [round2(opts.pos[0] + by), round2(opts.pos[1] + by)];
    moved++;
  });
  return moved;
}
function chartFormatOf(settings){
  const f = settings && settings.format;
  return Number.isInteger(f) && f >= 1 ? f : 1;
}
/* The chart now in workingNodes, EDGE_STYLES and the rest, written in form
   `format`, brought to this page's. */
/* `until`, when given, stops at that form: a test that means a chart of
   an old form with the ids it was written with brings it only so far. */
function migrateChart(format, until){
  let moved = 0;
  const last = until || DATA_FORMAT;
  MIGRATIONS.forEach(m=>{ if(format <= m.upTo && m.upTo < last) moved += m.run(); });
  SETTINGS.format = last;
  return moved;
}
migrateChart(chartFormatOf(SETTINGS));

/* Where a merge's bar is put: axis `k`, side `after`, distance `lead`, measured
   from the lineages. Absent until first dragged; then amalgamGeometry works it
   out. */
/* Nearest a bar may come to its lineages: a corner and a little straight.
   Written out because this part runs before the geometry's. */
const AMALGAM_LEAD_MIN = 8;
function amalgamBarOf(opts){
  const v = opts && opts.bar;
  if(!v || typeof v !== 'object' || (v.k !== 'x' && v.k !== 'y')) return null;
  if(typeof v.lead !== 'number' || !Number.isFinite(v.lead)) return null;
  /* `faces`: the face the merged arrow enters when not the one the bar's side
     gives (a sum's result between its numbers). */
  const bar = {k: v.k, after: !!v.after, lead: Math.max(AMALGAM_LEAD_MIN, v.lead)};
  if(typeof v.faces === 'boolean') bar.faces = v.faces;
  /* `at`: where the junction (a sum's operator) is held on the bar, in chart units. */
  if(typeof v.at === 'number' && Number.isFinite(v.at)) bar.at = v.at;
  return bar;
}
/* A merge is a property of the entry, not a kind: `merge: true` merges every
   lineage, a list merges the named ones. Set from a connector's menu. */
function mergeOf(opts){
  const v = opts && opts.merge;
  if(v === true) return true;
  if(!Array.isArray(v)) return null;
  const ids = v.filter(x=> typeof x === 'string' && x);
  return ids.length ? ids : null;
}
/* The lineages of `n` that run into its merge, in the order its parents
   are listed. A merge of fewer than two is not drawn as one. */
function mergeMembersOf(n){
  if(!n || !n.merge) return [];
  const parents = n.parents || [];
  return n.merge === true ? parents.slice() : parents.filter(p=> n.merge.includes(p));
}
/* Only a box takes a merge; another kind keeps the field and merges again if
   changed back. */
function mergeShapeOk(shape){ return !shape || shape === 'rect'; }
function isMergeNode(n){ return !!n && mergeShapeOk(n.shape) && mergeMembersOf(n).length >= 2; }
/* A merge wears its lineages' colours unless it has a border colour of its own. */
function mergePainted(n){ return isMergeNode(n) && !(n.ownColors && n.ownColors.length); }

/* A split is drawn only from where it stands and its line's colour; older
   styling is ignored. */
function splitOwnOpts(opts){
  if(!opts) return opts;
  const out = {};
  if(Array.isArray(opts.pos)) out.pos = opts.pos;
  const c = hexColors(opts.colors);
  if(c) out.colors = [c[0]];
  return out;
}
/* The model of one entry, as buildModel files it; also used to preview a custom
   entry (entryPreviewSvg, 52-templates.js). */
function entryModelOf(item){
  let id = idOf(item), label = labelOf(item), parent = parentOf(item), edgeLabel = entryField(item, 'edgeLabel'),
      note = noteOf(item), shape = shapeOf(item), opts = optsOf(item);
  if(shape === 'split') opts = splitOwnOpts(opts);
  let parents;
  if(parent===undefined || parent===null){
    parents = [];
  } else if(Array.isArray(parent)){
    parents = parent;
  } else {
    parents = [parent];
  }
  /* An array frames other entries: no tags, no position of its own (see
     40-arrays.js). */
  const isArray = shape === 'array';
  const tags = (!isArray && opts && Array.isArray(opts.tags) && opts.tags.length) ? opts.tags : null;
  /* Own colours if set, else its tags' colours, else the default ink. ownColors
     says which, so a tag's colour is never written back as the entry's. */
  /* Old arrays kept their colour as bg; it is read as the frame's. */
  const ownColors = opts ? (hexColors(opts.colors) || (isArray ? hexColors(opts.bg) : null)) : null;
  /* An array's frame is black unless coloured. */
  let colors = ownColors || (isArray ? [ARRAY_INK] : tagColorsOf(tags));
  /* A switch: 0 or 1, starting at opts.switch.on; a reader's presses are never
     saved (switchFlips). Its state words are the pill's, so the label stays the
     entry's own. */
  const sw = (!isArray && shape !== 'split' && shape !== 'link' && opts && opts.switch && typeof opts.switch === 'object') ? opts.switch : null;
  const swOn = switchOn(sw, switchFlips.has(id));
  const swInk = sw && swOn && hexColors([sw.onColor]);
  if(swInk) colors = swInk;
  const lever = leverOf(id, opts, shape);
  if(lever && lever.inks[lever.at]) colors = [lever.inks[lever.at]];
  return {
    id, note:note||null,
    label: (mathKindOf(opts, shape) === 'number' && mathSets.has(id))
      ? String(mathSets.get(id)) : label,
    // A character bio is a small circle (BIO_SIZE); its text is in a card
    // beside it.
    shape:shape||null, parents, edgeLabel: edgeLabel||null, rank:0, col:0, x:0,y:0,
    /* A callout's anchor: connector and place along it; absent if cut loose. */
    leader: calloutAnchorOf(opts),
    w: (shape==='ellipse' ? BIO_SIZE : shape==='link' ? LINK_NODE_SIZE : shape==='split' ? SPLIT_SIZE : BOXW), h:56,
    children:[],
    link: (opts && opts.link) || null,
    /* What a link node shows in its circle in place of the arrow: a
       letter or a number, a few at most. */
    linkMark: shape === 'link' ? linkMarkOf(opts) : null,
    /* Ports fixed by hand: count per side, evenly spaced. Absent: the usual
       fan. */
    ports: fixedPortsOf(opts, shape),
    lever,
    math: mathKindOf(opts, shape),
    switch: (sw && !lever) ? {on: swOn, words: [typeof sw.offLabel === 'string' ? sw.offLabel : '', typeof sw.onLabel === 'string' ? sw.onLabel : '']} : null,
    colors, ownColors,
    color: (colors && colors[0]) || DEFAULT_NODE_COLOR,
    /* Fill: one colour flat, several a gradient. Absent: paper. */
    bg: (opts && !isArray) ? hexColors(opts.bg) : null,
    /* And how its outline is drawn: solid, dashed, dotted, dash-dotted,
       double, or the wavy edge a pocket reality used to be. */
    border: (opts && typeof opts.border === 'string' && BORDER_STYLES[opts.border])
            ? opts.border : null,
    /* And how heavy that line is, when it is not the stock weight: one of BORDER_WEIGHTS. */
    borderW: (opts && BORDER_WEIGHTS.includes(+opts.borderW)) ? +opts.borderW : null,
    /* The look of a hub's echo or a stack's sheets, its own rather than the
       box's (see decorStyleOf). */
    decor: (opts && typeof opts.decor === 'string' && BORDER_STYLES[opts.decor])
           ? opts.decor : null,
    /* Square corners instead of rounded ones — see hasSquareCorners. */
    /* Square unless asked otherwise: an entry's default box has square
       corners, and rounding them is the choice that is recorded. */
    square: !(opts && opts.square === false),
    tags,
    font: (opts && opts.font) || null,
    fontSize: (opts && typeof opts.fontSize==='number') ? opts.fontSize : null,
    /* Text alignment: left or right; centre is the absent default. */
    align: (opts && (opts.align === 'left' || opts.align === 'right')) ? opts.align : null,
    multiLang: !!(opts && opts.multiLang),
    langTabs: (opts && Array.isArray(opts.langTabs) && opts.langTabs.length) ? opts.langTabs : null,
    // A dragged position; overrides the auto-layout.
    pos: (!isArray && opts && Array.isArray(opts.pos) && opts.pos.length===2 &&
          Number.isFinite(opts.pos[0]) && Number.isFinite(opts.pos[1])) ? {x:opts.pos[0], y:opts.pos[1]} : null,
    // Portrait for a character bio: any URL the page may load, or an
    // embedded data: URI.
    /* A portrait picture, checked here where every path ends (pictureSrcOk). */
    image: (opts && typeof opts.image === 'string' && pictureSrcOk(opts.image))
           ? opts.image : null,
    // Stacking for free pictures: -1 behind connectors, 0 normal, +1 on top.
    z: (opts && typeof opts.z==='number' && Number.isFinite(opts.z)) ? opts.z : 0,
    /* Card layout: picture, heading, body in bands. Per entry; any box can wear
       it. */
    card: !!(opts && opts.card),
    /* Fit the picture whole (default) or fill its band and crop. */
    cardCrop: !!(opts && opts.cardCrop),
    /* Never with cardCrop. */
    cardCut: !!(opts && opts.cardCut && !opts.cardCrop),
    /* How its picture moves, if it moves: still, on hover, or (absent)
       always. See wearPicture. */
    anim: pictureAnimOf(opts && opts.anim),
    /* The card's third band of words, drawn under the heading and above
       the note. Only a card has one — every other archetype has one text
       and its note. */
    medium: (opts && typeof opts.medium === 'string') ? opts.medium : '',
    /* Its kind of medium and the facts it was given (42-media-types.js). */
    mediaType: (opts && typeof opts.mediaType === 'string') ? opts.mediaType : '',
    mediaData: opts ? cleanMediaData(opts.mediaData) : null,
    /* A band depth set by hand, overriding the one the picture's own
       proportions ask for. Absent means the picture decides. */
    cardImgH: (opts && typeof opts.cardImgH === 'number' && Number.isFinite(opts.cardImgH))
              ? Math.max(CARD_IMG_MINH, Math.min(CARD_IMG_MAXH, opts.cardImgH)) : null,
    /* Drawn width of a picture pulled in from the sides; absent means full card
       width. */
    cardImgW: (opts && typeof opts.cardImgW === 'number' && Number.isFinite(opts.cardImgW))
              ? Math.max(CARD_IMG_MINH, opts.cardImgW) : null,
    /* Keep a portrait's card always open. */
    bioCard: !!(opts && opts.bioCard),
    /* Any other entry may have such a card too, with words of its own. */
    popCard: !!(opts && opts.popCard),
    popText: (opts && typeof opts.popText === 'string') ? opts.popText : '',
    /* A flowchart figure the box is drawn as; only an ordinary box (see
       figureOf). */
    figure: figureOf(opts && opts.figure, shape),
    /* Where an amalgam's bar stands, once it has been put somewhere: see
       amalgamBarOf and amalgamGeometry. */
    bar: amalgamBarOf(opts),
    /* Which of its lineages merge into one bar and one arrow: all of them
       (true), the ones named, or none. See mergeMembersOf. */
    merge: mergeOf(opts),
    /* An array's entries, and the hatching over its ground. Absent on
       everything else. */
    members: isArray ? arrayMembersOf(opts) : null,
    hatch: (isArray && opts && arrayHatches().includes(opts.hatch)) ? opts.hatch : null,
    /* Which side that card stands on: 'auto' works it out from what is in
       the way, 'left' and 'right' are the reader's own answer. */
    bioSide: (opts && (opts.bioSide === 'left' || opts.bioSide === 'right'))
             ? opts.bioSide : null,
    // Degrees clockwise about the centre: any angle for captions and pictures,
    // quarters for entries (quarterTurnOf).
    rot: (opts && typeof opts.rot==='number' && Number.isFinite(opts.rot))
         ? ((opts.rot % 360) + 360) % 360 : 0,
    // A hand-set box size, from dragging a node's corner. Absent means the
    // box sizes itself to its text.
    size: (opts && Array.isArray(opts.size) && opts.size.length===2 &&
           opts.size.every(v=>typeof v==='number' && Number.isFinite(v)))
          ? {w:opts.size[0], h:opts.size[1]} : null
  };
}
function buildModel(){
  // A rebuilt chart is a new chart as far as the routes are concerned.
  routeBars.clear();
  /* Remembered anchors are already written into their entries, so clearing them
     is free. */
  leaderAnchors.clear();
  leaderRoutes.clear();
  drawnRoutes.clear();
  nodes.clear();
  structEdges.length = 0;
  componentMeta.length = 0;

const twice = [];
workingNodes.forEach(item=>{
  const id = idOf(item);
  /* A duplicate id: the first entry wins and the second is reported. The editor
     and import refuse duplicates (validateNodes); this is for hand-edited
     files. */
  if(nodes.has(id)){ twice.push(id); return; }
  nodes.set(id, entryModelOf(item));
});
// Once per set of names, not on every redraw.
if(twice.length && buildModel.twice !== twice.join('\n')){
  buildModel.twice = twice.join('\n');
  console.warn('Rizomatica API: more than one entry is called ' + twice.map(t=> JSON.stringify(t)).join(', ') + '; only the first of each is drawn.');
}
settleArrayMembers();
settleMath();

// structEdges once every node exists; label and colour come from the child, the
// same for each of its parents.
nodes.forEach(n=>{
  n.parents.forEach(p=>{
    if(nodes.has(p)){
      structEdges.push({from:p, to:n.id, color:n.color, label:n.edgeLabel});
    }
  });
});

// link children arrays
structEdges.forEach(e=>{
  if(nodes.has(e.from) && nodes.has(e.to)){
    // A second connector into the same child is not a second child.
    const kids = nodes.get(e.from).children;
    if(e.from === baseIdOf(e.from) || kids.indexOf(e.to) < 0) kids.push(e.to);
  }
});

/* Connected components (edges in either direction) are laid out separately, so
   unrelated diagrams never share a grid, then spread apart by the collision
   pass. */
(function findComponents(){
  /* Arrays take no part in the layout. */
  const adjacency = new Map();
  nodes.forEach((n,id)=>{ if(!isArrayNode(n)) adjacency.set(id, new Set()); });
  structEdges.forEach(e=>{
    if(adjacency.has(e.from) && adjacency.has(e.to)){
      adjacency.get(e.from).add(e.to);
      adjacency.get(e.to).add(e.from);
    }
  });
  const seen = new Set();
  nodes.forEach((n,startId)=>{
    if(seen.has(startId) || !adjacency.has(startId)) return;
    const ids = [];
    const queue = [startId];
    seen.add(startId);
    while(queue.length){
      const id = queue.shift();
      ids.push(id);
      adjacency.get(id).forEach(nb=>{
        if(!seen.has(nb)){ seen.add(nb); queue.push(nb); }
      });
    }
    componentMeta.push({ids, origin:{x:0,y:0}});
  });
})();

// ---- rank computation per component (longest path) ----
componentMeta.forEach(comp=>{
  const ids = comp.ids;
  const idSet = new Set(ids);
  const rankOf = new Map();
  function computeRank(id, seen){
    if(rankOf.has(id)) return rankOf.get(id);
    if(seen.has(id)) return 0; // cycle guard
    seen.add(id);
    const n = nodes.get(id);
    const parentsInComp = n.parents.filter(p=>idSet.has(p));
    let r = 0;
    parentsInComp.forEach(p=>{ r = Math.max(r, computeRank(p,seen)+1); });
    rankOf.set(id,r);
    return r;
  }
  ids.forEach(id=>computeRank(id,new Set()));
  ids.forEach(id=>{ nodes.get(id).rank = rankOf.get(id); });

  // assign columns per rank, preserving order, barycenter pass
  const byRank = {};
  ids.forEach(id=>{
    const r = nodes.get(id).rank;
    (byRank[r] = byRank[r]||[]).push(id);
  });
  const maxRank = Math.max(0,...Object.keys(byRank).map(Number));
  for(let r=0;r<=maxRank;r++){
    const layer = byRank[r]||[];
    layer.forEach((id,i)=>{ nodes.get(id).col = i; });
  }
  // barycenter smoothing (two passes) based on in-component parents
  for(let pass=0; pass<3; pass++){
    for(let r=1;r<=maxRank;r++){
      const layer = byRank[r]||[];
      const scored = layer.map(id=>{
        const n = nodes.get(id);
        const parentsInComp = n.parents.filter(p=>idSet.has(p));
        const avg = parentsInComp.length ?
          parentsInComp.reduce((s,p)=>s+nodes.get(p).col,0)/parentsInComp.length :
          n.col;
        return {id,avg};
      });
      scored.sort((a,b)=>a.avg-b.avg);
      scored.forEach((s,i)=>{ nodes.get(s.id).col = i; });
    }
  }

  // compute pixel positions (left-anchored first pass, ordering only)
  ids.forEach(id=>{
    const n = nodes.get(id);
    n.x = comp.origin.x + n.col*COLW;
    n.y = comp.origin.y + ROOTMARGIN + n.rank*ROWH;
    // The renderer decides widths; layout records the slot so narrow boxes are
    // centred in it.
    n.slotX = n.x;
    n.slotW = BOXW;

  });

  // Centre each rank's siblings under their shared parent.
  for(let r=1;r<=maxRank;r++){
    const layer = (byRank[r]||[]).slice().sort((a,b)=>nodes.get(a).col-nodes.get(b).col);
    if(!layer.length) continue;
    // split the (already left-to-right ordered) layer into runs that
    // share the same primary in-component parent
    const groups = [];
    let curParent, curGroup;
    layer.forEach(id=>{
      const n = nodes.get(id);
      const parentsInComp = n.parents.filter(p=>idSet.has(p));
      const primary = parentsInComp[0] || null;
      if(!curGroup || primary !== curParent){
        curGroup = {parent:primary, ids:[]};
        groups.push(curGroup);
        curParent = primary;
      }
      curGroup.ids.push(id);
    });
    const GAP = COLW - BOXW;
    let cursorX = -Infinity;
    groups.forEach(g=>{
      const width = (g.ids.length-1)*COLW + BOXW;
      const p = g.parent && nodes.has(g.parent) ? nodes.get(g.parent) : null;
      let startX = p ? (p.x + p.w/2) - width/2 : nodes.get(g.ids[0]).x;
      if(startX < cursorX) startX = cursorX;
      g.ids.forEach((id,i)=>{ nodes.get(id).x = startX + i*COLW; });
      cursorX = startX + width + GAP;
    });
  }

  // A node with several parents is centred under their average, then same-row
  // overlaps are pushed apart by COLW.
  for(let r=1;r<=maxRank;r++){
    const layer = byRank[r]||[];
    if(!layer.length) continue;
    layer.forEach(id=>{
      const n = nodes.get(id);
      const parentsInComp = n.parents.filter(p=>idSet.has(p));
      if(parentsInComp.length < 2) return;
      const avgCenterX = parentsInComp.reduce((s,p)=>{
        const pn = nodes.get(p);
        return s + pn.x + pn.w/2;
      }, 0) / parentsInComp.length;
      n.x = avgCenterX - n.w/2;
    });
    const ordered = layer.slice().sort((a,b)=>nodes.get(a).x-nodes.get(b).x);
    for(let i=1;i<ordered.length;i++){
      const prev = nodes.get(ordered[i-1]), cur = nodes.get(ordered[i]);
      const minX = prev.x + COLW;
      if(cur.x < minX) cur.x = minX;
    }
  }

  const xs = ids.map(id=>nodes.get(id).x);
  const minX = Math.min(...xs), maxX = Math.max(...xs.map((x,i)=>x+BOXW));
  comp.bbox = {
    x0: minX - 20, y0: comp.origin.y,
    x1: maxX + 20,
    y1: comp.origin.y + ROOTMARGIN + (maxRank+1)*ROWH
  };
});

/* ---------------------------------------------------------------------
   Collision resolution — nudge whole components apart so their
   auto-computed boxes never overlap.
   ------------------------------------------------------------------ */
(function resolveComponentOverlaps(){
  const PAD = 70;
  const offsets = componentMeta.map(()=> ({dx:0,dy:0}));

  function currentBox(i){
    const cm = componentMeta[i], o = offsets[i];
    return {
      x0: cm.bbox.x0+o.dx, y0: cm.bbox.y0+o.dy,
      x1: cm.bbox.x1+o.dx, y1: cm.bbox.y1+o.dy
    };
  }

  for(let iter=0; iter<400; iter++){
    let moved = false;
    for(let i=0;i<componentMeta.length;i++){
      for(let j=i+1;j<componentMeta.length;j++){
        if(!componentMeta[i].bbox || !componentMeta[j].bbox) continue;
        const a = currentBox(i), b = currentBox(j);
        const ax0=a.x0-PAD, ax1=a.x1+PAD, ay0=a.y0-PAD, ay1=a.y1+PAD;
        const overlapX = Math.min(ax1,b.x1) - Math.max(ax0,b.x0);
        const overlapY = Math.min(ay1,b.y1) - Math.max(ay0,b.y0);
        if(overlapX>0 && overlapY>0){
          moved = true;
          const oa = offsets[i], ob = offsets[j];
          if(overlapX < overlapY){
            const push = overlapX/2 + 1;
            if(a.x0 < b.x0){ oa.dx -= push; ob.dx += push; }
            else { oa.dx += push; ob.dx -= push; }
          } else {
            const push = overlapY/2 + 1;
            if(a.y0 < b.y0){ oa.dy -= push; ob.dy += push; }
            else { oa.dy += push; ob.dy -= push; }
          }
        }
      }
    }
    if(!moved) break;
  }

  componentMeta.forEach((cm,i)=>{
    const o = offsets[i];
    if(o.dx===0 && o.dy===0) return;
    cm.bbox.x0+=o.dx; cm.bbox.x1+=o.dx; cm.bbox.y0+=o.dy; cm.bbox.y1+=o.dy;
    cm.ids.forEach(id=>{
      const n = nodes.get(id);
      n.x += o.dx; n.y += o.dy;
    });
  });
})();

/* Dragged positions (opts.pos, multiples of GRID) override the computed layout;
   entries without one keep flowing. */
nodes.forEach(n=>{
  if(n.pos){ n.x = n.pos.x; n.y = n.pos.y; }
});
rebuildCalloutIndex();

}  // end buildModel
/* The grid step is the smallest box that holds words: a square-cornered entry
   with an "a" (Arial 11.5px ink, plus a pixel of paper and half the border; see
   textInsetFor). Written down, not measured, so every machine has the same
   grid; the suite checks it. */
const GRID_LETTER_INK_W = 6.11, GRID_LETTER_INK_H = 6.47;
const GRID = round2(Math.max(GRID_LETTER_INK_W, GRID_LETTER_INK_H)
                    + 2 * (TEXT_GAP + NODE_BORDER_W / 2));
/* To two decimals: the step is not a whole number, and a multiple of it
   comes back from the arithmetic as 34.800000000000004. */
function snapToGrid(v){ return round2(Math.round(v/GRID)*GRID); }
buildModel();

