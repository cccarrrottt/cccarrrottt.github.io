/* ---------------------------------------------------------------------
   Selection / highlighting / detail panel
   ------------------------------------------------------------------ */
let selectedId = null;
/* Multi-selection. selectedId stays the "primary" one — the entry the
   detail drawer describes and the single-node commands act on — while
   multiSelection holds every id currently picked, including that one. A
   selection of one behaves exactly as it always did. */
/* Everything that fades when one entry is being looked at. The lines
   themselves, an amalgam's bar and its merged arrow all carry `.edge` and
   were always covered; the arrowheads and the beads are their own shapes
   in their own layer and were not, so selecting an entry faded the chart
   around it and left every arrowhead on top at full strength. An amalgam's
   pieces name the entry they merge into but no single source, so a bar is
   lit whenever the entry it feeds is — which is what it means. */
const DIMMABLE_EDGE_PARTS = '.edge, .edge-note, .edge-arrow, .amalgam-bead, .callout-leader';
const multiSelection = new Set();
/* Which entries and connectors are lit, and which step back.
 *
 * Pulled out of selectNode because the LIVE PREVIEW needs it too. Typing
 * in a label redraws every entry from scratch to show the words as they
 * are typed, and a freshly drawn entry carries no highlight — so the whole
 * chart came back to full strength on every keystroke and dimmed again a
 * moment later when the edit settled. From the outside: the chart flashing
 * at you while you type. */
/* Whether ANY entry is open, written on the page itself.
 *
 * The stylesheet needs it: what an entry wears — its link badge, its
 * language chips, its citations — stops answering the pointer while a
 * different entry is being looked at, and a rule can only say that if it
 * can tell the difference between "nothing is open" and "something else
 * is". A class on the body is the one place both states are visible to
 * every rule at once. */
function markEntryOpen(on){
  try{ document.body.classList.toggle('entry-open', !!on); }catch(e){}
}
/* `opts.edgesOnly` is the frame of a drag, as it is for applyVisibility.
 *
   Carrying an entry about changes no part of WHAT is picked: the same
   entries are lit, the same scenery is stepped back, the same tags are
   alive. The connectors are the one thing the frame rebuilds, so they
   are the one thing that has to be told again. Everything else — a class
   written onto every entry, every aura, every patch of ground, the
   portraits' cards and the tag list — was being written again, to the
   same value, on every frame of every carry, and the cost of it grew
   with the number of entries picked: carrying a lassoed dozen was slower
   than carrying one for no reason a reader could see. */
/* A sum is one thing: its numbers, the result they make and the bar
   between them (the owner's list of 5.12: "При фокусе должна
   подсвечиваться сразу вся математическая конструкция"). Picking any part
   of it picks out the whole — the result's terms, any sum counted into
   it and any it is counted into — and null for an entry in no sum. */
function mathConstructOf(id){
  const n = nodes.get(id);
  if(!n || !n.math) return null;
  const seen = new Set([id]), todo = [id];
  while(todo.length){
    const x = nodes.get(todo.pop());
    if(!x) continue;
    const near = [];
    if(x.math === 'result') near.push(...x.parents);
    x.children.forEach(c=>{ const k = nodes.get(c); if(k && k.math === 'result') near.push(c); });
    near.forEach(m=>{ if(!seen.has(m) && nodes.has(m)){ seen.add(m); todo.push(m); } });
  }
  return seen.size > 1 ? seen : null;
}
function paintSelectionHighlight(id, opts){
  const n = nodes.get(id);
  if(!n) return;
  // What is picked may be carried next: its glow's pictures made ahead.
  glowPrepareSoon();
  const edgesOnly = !!(opts && opts.edgesOnly);
  if(!edgesOnly) markEntryOpen(id);
  /* A picture or a loose caption belongs to no lineage, so there is
     nothing for it to light and nothing that should step back for it.
   *
     It used to fall through to the arithmetic below, which found it
     related to exactly itself and faded the ENTIRE chart out behind it.
     Nobody saw that from a click, because selectNode returns early for a
     free element and never reaches here — but the live text preview calls
     this directly on every keystroke, so colouring a word in a caption, or
     bolding it, or pressing the reset button, dimmed the whole drawing to
     a ghost until the commit a half-second later redrew it. A flash of
     transparency across the chart, on every press of every formatting
     button. It clears the wash instead, which is also the right answer
     when a free element is selected after an entry that had dimmed
     things.
   *
     A split is picked the way a connector is (the owner's list of 15.12):
     it is a point on a line, not an entry with a lineage of its own, so
     picking it lights it and steps nothing else back. */
  if(isFreeShape(n.shape || '') || isSplitNode(n)){
    if(edgesOnly){
      qEdges(DIMMABLE_EDGE_PARTS).forEach(p=>{ p.classList.remove('lit'); p.classList.remove('dim'); });
      return;
    }
    nodeControlsOn(id);
    qNodes('.node').forEach(g=>{
      g.classList.toggle('selected', g.dataset.id === id);
      g.classList.remove('dim');
      g.classList.remove('lit');
    });
    document.body.classList.remove('multi-picked');
    auraLayer.querySelectorAll('.node-aura').forEach(g=> g.classList.remove('dim'));
    fanLayer.querySelectorAll(GROUND_PARTS).forEach(g=> g.classList.remove('dim'));
    // …and a callout picked before it lets its leader go.
    qEdges(DIMMABLE_EDGE_PARTS).forEach(p=>{ p.classList.remove('lit'); p.classList.remove('dim'); p.classList.remove('focused'); });
    paintBioCardDim();
    syncTagLiveliness();
    return;
  }
  /* A multi-selection is a set of equals.
   *
     It used to be the primary's lineage with the rest of the set added on
     top: the one entry the drawer describes kept its parents and children
     lit and every connector it had, wherever they went, while the eleven
     others beside it lit only what ran between picked entries. So one
     member of the set looked more picked than the rest, by its glow and by
     the half of the chart it brought along. With more than one entry
     picked, what is lit is the set, and what runs between its members. */
  const multi = multiSelection.size > 1;
  try{ document.body.classList.toggle('multi-picked', multi); }catch(e){}
  const related = new Set([id]);
  if(!multi){
    n.parents.forEach(p=>related.add(p));
    n.children.forEach(c=>related.add(c));
    // An array is what it holds: picking it steps none of that back.
    if(isArrayNode(n)) arrayMembersDeep(n).forEach(m=> related.add(m));
    /* …and so an entry joined to an array is joined to everything in it:
       the frame and what it holds are lit with it, not only the frame
       (the owner's list of 30.11, evening). */
    [...n.parents, ...n.children].forEach(r=>{
      const a = nodes.get(r);
      if(a && isArrayNode(a)) arrayMembersDeep(a).forEach(m=> related.add(m));
    });
  }
  /* A callout is part of the connector it points at.
   *
     Selecting an entry lights the lines that reach it and steps everything
     else back — and a remark ABOUT one of those lines was being stepped
     back with the rest of the chart, so picking an entry faded out the
     very note explaining how it is joined to its neighbour. Whatever is
     lit takes its callouts with it. */
  nodes.forEach(c=>{
    if(!isCalloutNode(c) || !c.leader) return;
    if(multi ? multiSelection.has(c.leader.from) && multiSelection.has(c.leader.to)
             : c.leader.from === id || c.leader.to === id){
      related.add(c.id);
    }
  });
  /* And it works the other way too: a callout selected lights the
     connector it is a remark about, since that is the only thing on the
     chart it is related to. Without this, clicking a callout faded out
     everything the reader had clicked it to look at. */
  if(!multi && isCalloutNode(n) && n.leader){
    related.add(n.leader.from);
    related.add(n.leader.to);
  }
  /* In a set, a picked callout lights the connector it is about, as one
     picked on its own does — every picked callout, not only the primary. */
  const pickedAbout = new Set();
  multiSelection.forEach(x=>{
    const c = nodes.get(x);
    if(c && isCalloutNode(c) && c.leader) pickedAbout.add(c.leader.from + '\u0000' + c.leader.to);
  });
  /* Everything in a multi-selection counts as related. Dimming is about
     the ONE entry being looked at; when a dozen have been picked out with
     a lasso, dimming eleven of them and lighting the twelfth's neighbours
     put the selection highlight underneath the dim wash, and only a few of
     the picked entries looked picked at all. */
  if(multi) multiSelection.forEach(x=> related.add(x));
  const sum = multi ? null : mathConstructOf(id);
  if(sum) sum.forEach(x=> related.add(x));

  /* A callout on a connector the set lights is lit with it — a remark
     about the very line between two picked entries is part of what was
     picked out, and stepping it back with the rest of the chart left the
     line glowing and its explanation grey. */
  if(!edgesOnly){
    /* Selected, an entry shows its grips and strips on a touch screen and
       while it is open (see nodeControlsWanted). */
    nodeControlsOn(id);
    qNodes('.node').forEach(g=>{
      const gid = g.dataset.id;
      g.classList.toggle('selected', gid===id);
      g.classList.toggle('math-fellow', !!sum && gid !== id && sum.has(gid));
      g.classList.toggle('dim', !related.has(gid));
      g.classList.toggle('lit', multi && related.has(gid) && !multiSelection.has(gid) &&
        g.classList.contains('node-callout'));
    });
    /* An entry's scenery is part of the entry, so picking the entry
       picks it out too: the echo and the stack glow with the box they
       belong to rather than staying grey beside it. */
    auraLayer.querySelectorAll('.node-aura').forEach(g=>{
      const gid = g.dataset.id;
      g.classList.toggle('dim', !related.has(gid));
      g.classList.toggle('picked', gid === id || multiSelection.has(gid) || gid === decorPick);
    });
  }
  /* The GROUND steps back with everything else.
   *
     A tag's scenery comes in two halves that live in two different layers
     — the echo and the stack in the aura layer above the entries, the
     weave and the comb in the ground layer under them — and only the
     first half was being faded. So picking out an entry stepped the whole
     chart back except for the gold lattice and the grey comb under other
     people's entries, which stayed exactly as bright as they had been and
     became the loudest thing on a page that was supposed to be quiet. */
  if(!edgesOnly) fanLayer.querySelectorAll(GROUND_PARTS).forEach(g=>{
    g.classList.toggle('dim', !related.has(g.dataset.id));
  });
  /* EVERY piece of a connector, not only its line. The arrowheads, the
     ring caps, an amalgam's members, its merged arrow and its beads all
     live in their own layers under their own classes — so selecting an
     entry faded the lines of the chart around it and left every arrowhead
     and every merged bar at full strength on top. */
  /* The leaders live in the connector layer and are found by qEdges, but
     they answer to the callout they belong to as well as to the connector
     they hang off — a leader with its card faded away is a line pointing
     out of nothing. */
  edgeLayer.querySelectorAll('.callout-leader').forEach(g=>{
    const lit = related.has(g.dataset.id);
    g.classList.toggle('lit', lit);
    g.classList.toggle('dim', !lit);
    // A picked callout's leader is part of it, and glows with it.
    g.classList.toggle('focused', g.dataset.id === id && !edgesOnly);
  });
  // A picked array lights the lines between the entries it holds.
  const held = isArrayNode(n) ? arrayMembersDeep(n) : null;
  qEdges(DIMMABLE_EDGE_PARTS).forEach(p=>{
    if(p.classList.contains('callout-leader')) return;
    /* A connector drawn again from an entry ("A~~2") is lit with A. */
    const end = p.dataset.from, src = baseIdOf(end), dst = p.dataset.to;
    /* An amalgam's beads and its merged arrow name the entry they feed but
       no single source — the whole point is that they belong to the merge
       rather than to any one lineage. Judged by their source they matched
       nothing and were dimmed away to invisibility while the coloured bar
       around them stayed lit, so selecting a merged construction appeared
       to delete its junctions. They follow the entry they feed instead. */
    /* A callout selected lights the one connector it is about — the two
       entries it joins are in `related` for exactly this. */
    const aboutMe = isCalloutNode(n) && n.leader &&
      end === n.leader.from && dst === n.leader.to;
    /* …except a joint bead, which belongs to the two lineages it joins.
       Following the merge, every dot on the bar stayed lit when ONE parent
       was picked out — dots between two other lineages, on stretches of
       bar that had themselves stepped back, still at full strength. A
       joint answers to its own pair; the bead at the junction, which every
       lineage feeds, still answers to the merge. */
    const pair = p.dataset.pair ? p.dataset.pair.split('\u0000') : null;
    /* …and to every lineage whose way to the junction runs through it. */
    const via = p.dataset.via ? p.dataset.via.split('\u0000') : [];
    const pairLit = pair && (multi
      ? multiSelection.has(dst) || pair.some(x=> multiSelection.has(x)) || via.some(x=> multiSelection.has(x))
      : dst===id || pair.includes(id) || via.includes(id));
    const lit = pair ? pairLit || !!(sum && !multi && sum.has(dst))
      : multi ? (src ? related.has(src) && related.has(dst) : related.has(dst)) ||
                pickedAbout.has(end + '\u0000' + dst)
      : src===id || dst===id || aboutMe || (!src && related.has(dst)) ||
        !!(held && held.has(src) && held.has(dst)) ||
        !!(sum && sum.has(dst) && (!src || sum.has(src)));
    p.classList.toggle('lit', lit);
    p.classList.toggle('dim', !lit);
  });
  if(edgesOnly) return;
  paintBioCardDim();
  syncTagLiveliness();
}
/* The scenery picked on its own: an echo or a stack clicked where it
   stands, lit as everything else on the chart is lit when it is picked,
   and let go by the next click anywhere else. Nothing else answers to
   it — the entry is not selected by it, because the reader pointed at
   the scenery and not at the box. */
var decorPick = null;
function setDecorPick(id){
  const next = (id && nodes.has(id)) ? id : null;
  if(next === decorPick) return;
  decorPick = next;
  auraLayer.querySelectorAll('.node-aura').forEach(g=>{
    g.classList.toggle('picked', g.dataset.id === decorPick ||
      g.dataset.id === selectedId || multiSelection.has(g.dataset.id));
  });
}
function paintMultiSelection(){
  qNodes('.node').forEach(g=>{
    g.classList.toggle('multi', multiSelection.size > 1 && multiSelection.has(g.dataset.id));
  });
  positionSwapButton();
  glowPrepareSoon();
}
function setSelection(ids, primary){
  multiSelection.clear();
  ids.forEach(id=>{ if(nodes.has(id)) multiSelection.add(id); });
  const first = primary && multiSelection.has(primary) ? primary : multiSelection.values().next().value;
  if(first) selectNode(first);
  else deselect();
  paintMultiSelection();
}
function toggleInSelection(id){
  if(multiSelection.has(id)){
    multiSelection.delete(id);
    if(selectedId === id){
      const next = multiSelection.values().next().value;
      if(next) selectNode(next); else deselect();
    } else if(selectedId){
      /* What is lit is the set, so the set shrinking is a repaint — the
         one let go of kept its connectors lit, and a set down to one
         stayed a set until something else was clicked. */
      paintSelectionHighlight(selectedId);
    }
  } else {
    multiSelection.add(id);
    selectNode(id);
  }
  paintMultiSelection();
}

// opts.keepEditForm is used by rebuildChart(): re-selecting after an edit
// must not slam the edit form shut, which is what a normal click does.
function selectNode(id, opts){
  selectedId = id;
  const n = nodes.get(id);
  if(!n) return;
  /* An array has nothing for the entry drawer to show — no words, no
     lineage, no tags — so it is picked the way a callout is, and its look
     is on the bar. */
  if(isArrayNode(n)) opts = Object.assign({}, opts, {quiet: true});
  /* …and so is a link node, whose colour and destination are on its bar
     and which has no words, notes or lineage of its own to show. */
  if(isLinkNode(n) || isBareSpecial(n) || isSplitNode(n)) opts = Object.assign({}, opts, {quiet: true});
  // A picture or a loose block of text has no lineage, no tags and no note
  // — the entry panel would be almost entirely empty for it — so it is
  // selected (draggable, resizable, deletable) without opening one.
  const free = n.shape === 'image' || n.shape === 'textbox';
  if(free){
    /* The entry form belongs to the entry it was opened for, and this is
       no longer that entry — so it closes, exactly as it does when any
       other selection is made.
     *
       It used to return before reaching that, leaving the form open on
       screen showing one entry's fields while `selectedId` had already
       moved to the picture. The next keystroke in the label box committed
       the whole form onto the picture: its archetype and its image URL
       replaced by another entry's label and colours, with the free
       element's own menu open on top at the same time. Two editors, one
       target, and a picture destroyed by typing. */
    if(!(opts && opts.keepEditForm)) closeEditForm();
    if(!(opts && opts.keepSelection)){
      if(!multiSelection.has(id)){ multiSelection.clear(); multiSelection.add(id); }
    }
    /* Through the shared painter, which for a free element marks it
       selected and clears the dim wash — so picking a caption after an
       entry does not leave the rest of the chart faded out behind it. */
    paintSelectionHighlight(id);
    return;
  }
  // A plain selection replaces the set; the multi-select paths add to it
  // themselves before calling in here.
  if(!(opts && opts.keepSelection)){
    if(!multiSelection.has(id)){ multiSelection.clear(); multiSelection.add(id); }
  }
  if(!(opts && opts.keepEditForm)) closeEditForm();
  paintSelectionHighlight(id);
  /* A callout says everything it has to say on the card. Opening the entry
     drawer beside it would fill the right-hand third of the screen with a
     title, an empty tag line, an empty note and two empty lineage lists —
     so it is selected, highlighted and carryable, with no drawer. */
  if(opts && opts.quiet){
    document.getElementById('detail').classList.remove('open');
    updateAddFabPosition();
    return;
  }

  document.getElementById('detailSwatch').style.background = n.color;
  document.getElementById('detailTitle').innerHTML = inlineToHtml(n.label);
  /* The form is only refilled as it OPENS, so a field shut for one
     archetype has to be reconsidered whenever the selection moves —
     otherwise a picture's shut Label row stayed shut on the next entry. */
  syncLabelFieldForShape(null);
  if(typeof editShapeInput !== 'undefined'){
    /* The same reconsideration the Label row gets: a field offered for one
       archetype has to be taken away again on the next entry. */
    syncBioCardField({value: n.shape || 'rect'});
  }
  /* A portrait's panel is about the words on its card, so the card is up
     for as long as the panel is. It used to depend on how the entry had
     been reached: clicking the circle opened it, arriving by the search
     box, an undo or the keyboard did not, and the panel then discussed a
     card nobody could see. */
  if((n.shape || '') === 'ellipse') openBioCard(n.id, true);
  else if(bioCardPinned) closeBioCard();
  {
    /* No tags, no line. "Untagged" said nothing an empty row does not say
       already, and it took a strip of the drawer to say it — on a chart
       where most entries carry no tags, every panel opened with a label
       announcing an absence. */
    const line = document.getElementById('detailTags');
    const shown = readerTags(n.tags);
    const has = shown.length > 0;
    line.style.display = has ? '' : 'none';
    line.innerHTML = has
      ? shown.map(t=> tagShapeHtml(t, {special: tagIsSpecial(t), why: SPECIAL_TAGS[t]})).join('')
      : '';
  }

  /* Anything still sitting in the typing pause belongs to the entry it was
     written for, not to this one. It is settled before the field is handed
     over — and the field is not reset out from under someone who is still
     writing in it. */
  if(detailNoteEditing && detailNoteOwner && detailNoteOwner !== id) flushDetailNoteCommit();
  if(!(detailNoteEditing && detailNoteOwner === id)) showDetailNote(n.note || '');

  /* The two lineage lists are gone.
   *
     They repeated, as a list of names, exactly what the reader is looking
     at: the lines on the chart already say what this entry came out of and
     what came out of it, and they say it in the place where it means
     something — beside the entries themselves, in the colours of the
     lineages. The panel's copy could only ever be a worse version of that,
     and it took the bottom third of a narrow panel to be worse in.
     Jumping to a neighbour is what the chart, the search box and the
     side tabs are for. */

  /* The entry panel describes ONE entry. With several selected there is no
     single subject for it to describe, and it would only be in the way of
     the thing you are actually doing — moving them as a group — so it
     stays shut until the selection narrows back to one. */
  const many = multiSelection.size > 1;
  document.getElementById('detail').classList.toggle('open', !many);
  if(many) closeEditForm();
  updateAddFabPosition();
}

svg.addEventListener('click', (ev)=>{
  /* A click on an entry's scenery picks the SCENERY. It is drawn under
     the entries, in a layer that answers to nothing else, so a click
     that lands on it is a click on empty canvas as far as everything
     below is concerned — which let go of whatever was selected. */
  const band = ev.target.closest && ev.target.closest('.node-aura-hit');
  if(band && !readOnlyView){
    ev.stopPropagation();
    setDecorPick(band.dataset.id === decorPick ? null : band.dataset.id);
    return;
  }
  closeFreeMenu();
  // A finished marquee ends with a click on the canvas, which would
  // otherwise immediately clear the selection it just made.
  if(suppressCanvasClick){ suppressCanvasClick = false; return; }
  closeBioCard();
  setDecorPick(null);
  deselect();
});
function deselect(){
  selectedId=null;
  markEntryOpen(false);
  multiSelection.clear();
  qNodes('.node.multi').forEach(g=>g.classList.remove('multi'));
  qNodes('.node').forEach(g=>{ g.classList.remove('selected'); g.classList.remove('math-fellow'); g.classList.remove('dim'); g.classList.remove('lit'); });
  document.body.classList.remove('multi-picked');
  auraLayer.querySelectorAll('.node-aura').forEach(g=>{
    g.classList.remove('dim');
    g.classList.toggle('picked', g.dataset.id === decorPick);
  });
  fanLayer.querySelectorAll(GROUND_PARTS).forEach(g=> g.classList.remove('dim'));
  qEdges(DIMMABLE_EDGE_PARTS).forEach(p=>{ p.classList.remove('lit'); p.classList.remove('dim'); p.classList.remove('focused'); });
  paintBioCardDim();
  syncTagLiveliness();
  document.getElementById('detail').classList.remove('open');
  closeEditForm();
  /* A picture's or a caption's menu belongs to the element it was opened
     for. With nothing selected there is no such element, and leaving the
     menu up left a live Delete button — and a text field that still
     committed — pointing at something the reader had just let go of. */
  closeFreeMenu();
  positionSwapButton();
  updateAddFabPosition();
}
document.getElementById('detailClose').onclick = (e)=>{ e.stopPropagation(); deselect(); };

function updateAddFabPosition(){
  const open = document.getElementById('detail').classList.contains('open');
  document.getElementById('addFab').classList.toggle('shifted', open);
}

/* ---------------------------------------------------------------------
   The side tabs
   ------------------------------------------------------------------ */
/* One surface at a time from the top bar. Each of these opens from a
   button standing next to the others, so two of them open at once is two
   panels covering each other rather than two things you asked for: opening
   any one of them closes whichever was already up. Looked up by id at call
   time because they are created all over this file. The tabs at the left
   edge are not among them: they cover none of these, and each keeps its
   own state until it is pressed again. */
const TOOLBAR_SURFACES = ['filePopover', 'stickerOverlay', 'cloudOverlay', 'aboutOverlay', 'textViewOverlay', 'historyOverlay', 'langMenu'];
function closeToolbarMenus(keep){
  TOOLBAR_SURFACES.forEach(id=>{
    if(id === keep) return;
    const elm = document.getElementById(id);
    if(elm) elm.classList.remove('open');
  });
}
/* A menu the top bar opens drops from its own button, as a menu does,
   rather than from a corner of the screen the eye then has to go and
   find (the owner's ask, 22.10). It is placed once, as it opens: under
   the button's left edge, pulled in from the right so it never runs off
   a narrow window, and just below the bar, which is where its offset
   parent starts. */
function placeUnderButton(pop, btn){
  if(!pop || !btn) return;
  const host = pop.offsetParent || document.body;
  const h = host.getBoundingClientRect(), b = btn.getBoundingClientRect();
  const w = pop.offsetWidth;
  const room = host.clientWidth - w - 8;
  pop.style.left = Math.max(8, Math.min(b.left - h.left, room)) + 'px';
  pop.style.top = Math.max(6, b.bottom - h.top + 6) + 'px';
}
const SIDE_TABS = ['tagsPanel', 'refsPanel', 'keyPanel', 'mediaPanel'];
function sideTabsOpen(){
  return SIDE_TABS.map(id=> document.getElementById(id)).filter(p=> p && p.classList.contains('open'));
}
/* Opening or shutting one drawer. The others are left exactly as they
   were — each has its own third of the edge, so none has to make way by
   closing. The coordinates box stays put: the column ends above it. */
function setSideTab(panel, open){
  if(!panel) return;
  /* Shut, it is drawn a moment longer, going back into its tab. */
  clearTimeout(panel.shutTimer);
  panel.classList.toggle('shutting', !open && panel.classList.contains('open'));
  if(!open) panel.shutTimer = setTimeout(()=> panel.classList.remove('shutting'), 200);
  panel.classList.toggle('open', !!open);
  const handle = panel.querySelector('.side-tab-handle');
  if(handle) handle.setAttribute('aria-expanded', open ? 'true' : 'false');
  document.body.classList.toggle('side-tab-open', sideTabsOpen().length > 0);
  if(open && panel.id === 'keyPanel') buildKeyTab();
  if(open && panel.id === 'mediaPanel') buildMediaTab();
}
SIDE_TABS.forEach(id=>{
  const panel = document.getElementById(id);
  panel.querySelector('.side-tab-handle').addEventListener('click', ev=>{
    ev.stopPropagation();
    setSideTab(panel, !panel.classList.contains('open'));
  });
});

/* ---------------------------------------------------------------------
   Search
   ------------------------------------------------------------------ */
const searchInput = document.getElementById('searchInput');
const searchResults = document.getElementById('searchResults');
/* Every text an entry can show is searched, not only its main one: a
   title kept on a language tab is as much the entry's name as the one it
   opens with, and a reader looking for it by that name used to find
   nothing. A hit says which text it was found in — the tab's own chip, as
   it stands on the entry — and picking it opens the entry ON that text,
   so what the reader typed is what they then see. */
function searchHits(q){
  const hits = [];
  nodes.forEach(n=>{
    // What a scenario has not shown yet is not found either.
    if(isArrayNode(n) || scenarioHeld(n)) return;
    const tabs = (n.multiLang && Array.isArray(n.langTabs)) ? n.langTabs : [];
    const texts = [{tab:null, text:n.label}].concat(tabs.map((t, i)=>({tab:i, text:t && t.text})));
    texts.forEach(({tab, text})=>{
      const plain = stripMarkup(text || '');
      if(plain.toLowerCase().includes(q))
        hits.push({n, tab, text: text || '', plain, chip: tabs.length ? (tab === null ? DEFAULT_LANG_CHIP : (flagForCode(tabs[tab].tag) || tabs[tab].tag)) : null});
    });
  });
  hits.sort((a,b)=> a.plain.length - b.plain.length);
  return hits;
}
/* Opening an entry on one of its texts: the tab is switched first, so the
   box is drawn with that text in it before the view flies there. */
function openEntryOn(id, tab){
  const n = nodes.get(id);
  if(!n) return;
  const tabs = (n.multiLang && Array.isArray(n.langTabs)) ? n.langTabs : [];
  const want = (tab != null && tab >= 0 && tab < tabs.length) ? tab : null;
  if(tabs.length && (activeLangTab.get(id) ?? null) !== want){
    activeLangTab.set(id, want);
    renderNodes();
    applyVisibility();
  }
  selectNode(id); flyToNode(id);
}
searchInput.addEventListener('input', ()=>{
  const q = searchInput.value.trim().toLowerCase();
  if(q.length<2){ searchResults.classList.remove('show'); return; }
  const matches = searchHits(q);
  searchResults.innerHTML='';
  matches.slice(0,30).forEach(hit=>{
    const n = hit.n;
    /* The tags as tags — the same labels the entry's card and the tags
       drawer draw — rather than a comma-separated line of their names. */
    const tagsLabel = readerTags(n.tags).map(t=> tagShapeHtml(t, {special: tagIsSpecial(t), why: SPECIAL_TAGS[t]})).join('');
    const row = document.createElement('div');
    row.className='row';
    /* The colour goes in escaped, like everything else here. It comes from
       the chart's data rather than from anything typed in this box, and a
       file brought in from elsewhere is not obliged to have put a real
       colour there at all.
       The chip for an entry's own text is `sr-main`, not `main`: that is
       the name of the chart's own frame, which every menu over the chart
       measures itself from, and the chip came first in the page — once a
       search had shown one, the bars and panels were placed from a span. */
    const chip = hit.chip == null ? '' :
      `<span class="sr-tab${hit.tab === null ? ' sr-main' : ''}" title="${hit.tab === null ? 'The main text' : escapeHtml('The \u201c' + hit.chip + '\u201d text')}">${escapeHtml(hit.chip)}</span>`;
    row.innerHTML = `<div class="dot" style="background:${escapeHtml(n.color || '')}"></div>${chip}<div>${inlineToHtml(hit.text)}</div><div class="cl">${tagsLabel}</div>`;
    row.addEventListener('click', ()=>{
      openEntryOn(n.id, hit.tab);
      searchResults.classList.remove('show'); searchInput.value = hit.plain;
    });
    searchResults.appendChild(row);
  });
  searchResults.classList.toggle('show', matches.length>0);
});
/* ---------------------------------------------------------------------
   A link to one entry
   ------------------------------------------------------------------ */
/* The page's own address with the entry after the #, and the tab it is
   showing if it is not the main one — so a link sent to somebody opens
   the entry the way the sender was looking at it. The fragment never
   reaches a server, and the page reads it on the way in (below), so the
   same link works on the site, from a disk and from a copy elsewhere. */
function entryLink(id){
  const n = nodes.get(id);
  if(!n) return '';
  const tab = activeLangTab.get(id);
  return location.href.split('#')[0] + '#entry=' + encodeURIComponent(id) +
    (tab != null && n.multiLang && Array.isArray(n.langTabs) && n.langTabs[tab] ? '&tab=' + (tab + 1) : '');
}
function entryFromHash(hash){
  const h = String(hash || '').replace(/^#/, '');
  const out = {};
  h.split('&').forEach(part=>{
    const at = part.indexOf('=');
    if(at < 0) return;
    let v = part.slice(at + 1);
    try{ v = decodeURIComponent(v); }catch(e){ return; }
    out[part.slice(0, at)] = v;
  });
  if(!out.entry) return null;
  const tab = /^[1-9][0-9]*$/.test(out.tab || '') ? +out.tab - 1 : null;
  /* An address copied before the ids were shortened (0.30.0) still names
     its entry, by what it was called then. */
  const was = typeof SETTINGS !== 'undefined' && SETTINGS && SETTINGS.formerIds;
  const id = (was && typeof was === 'object' && !(typeof nodes !== 'undefined' && nodes.has(out.entry)) &&
              Object.prototype.hasOwnProperty.call(was, out.entry)) ? String(was[out.entry]) : out.entry;
  return {id, tab};
}
/* The entry of THIS chart a link names, if it names one: a bare
   `#entry=…`, this page's own address, or the published site's — the same
   chart wherever it is opened, which is how a link copied on the site
   still means this chart inside an artifact or a copy on disk. Anything
   else, or an entry this chart does not have, is an ordinary link. */
function entryLinkTarget(raw){
  if(typeof raw !== 'string' || !raw.trim()) return null;
  let u;
  try{ u = new URL(raw.trim(), location.href); }catch(e){ return null; }
  const want = entryFromHash(u.hash);
  if(!want || !nodes.has(want.id)) return null;
  const here = u.origin + u.pathname === location.origin + location.pathname;
  return (here || raw.trim().startsWith('#') || atSite(u.href)) ? want : null;
}
/* Where a link node goes: the entry its link names — a copied link, a bare
   `#entry=…`, or the entry's id typed as it is — unless that is itself. */
function linkNodeTarget(n){
  const raw = n && typeof n.link === 'string' ? n.link.trim() : '';
  if(!raw) return null;
  const to = (nodes.has(raw) ? {id: raw, tab: null} : null) || entryLinkTarget(raw);
  return to && to.id !== n.id ? to : null;
}
/* What a link node stands for, for its preview: the entry at the end of
 * where it goes (the owner's list of 28.10).
 *
   Two link nodes are how two entries far apart are joined: each stands
   beside its own entry, joined to it by a connector, and goes to the
   other. A link going to such a link stands for the entry ON THE FAR
   SIDE of it, not for the little circle — so a link node reached is
   asked which entry it is joined to, and failing one, where it goes in
   turn. A circle of links stands for nothing. */
function linkShownTarget(n){
  const seen = new Set([n && n.id]);
  let to = linkNodeTarget(n);
  while(to){
    const t = nodes.get(to.id);
    if(!t || seen.has(t.id)) return null;
    if(!isLinkNode(t)) return t;
    seen.add(t.id);
    const joined = lineageParentsOf(t).concat(lineageChildrenOf(t))
      .map(id=> nodes.get(id)).find(q=> q && !isLinkNode(q) && !isArrayNode(q));
    if(joined) return joined;
    to = linkNodeTarget(t);
  }
  return null;
}
/* A faint, smaller copy of that entry beside a link node while the
   pointer is on it, so where it goes can be seen without going. Copied
   from the entry's own drawing, so it is the entry as it stands; a copy
   carries none of its handles, names or ids, which belong to the entry. */
const LINK_PREVIEW_SCALE = 0.5, LINK_PREVIEW_GAP = 10 + COPY_LINK_R * 2;
const linkPreviewLayer = el('g', {id:'linkPreviewLayer', style:'pointer-events:none;'}, viewport);
/* Every entry a link node stands for (the owner's list of 5.12: "если
   несколько нод ссылаются на одну ноду link, нужно чтобы вокруг неё при
   наведении возникало несколько полупрозрачных превью"): where it goes,
   and where every link going to IT comes from — each as the entry on the
   far side, as linkShownTarget finds it. Its own entries are not among
   them: they are beside it already. */
function linkJoinedOf(t){
  return lineageParentsOf(t).concat(lineageChildrenOf(t))
    .map(id=> nodes.get(id)).filter(q=> q && !isLinkNode(q) && !isArrayNode(q));
}
function linkShownTargets(n){
  const own = new Set(linkJoinedOf(n).map(q=> q.id));
  const out = [];
  const add = t=>{ if(t && t.id !== n.id && !own.has(t.id) && !out.includes(t)) out.push(t); };
  add(linkShownTarget(n));
  const fwd = linkNodeTarget(n), far = fwd && nodes.get(fwd.id);
  if(far && isLinkNode(far)) linkJoinedOf(far).forEach(add);
  nodes.forEach(m=>{
    if(m.id === n.id || !isLinkNode(m)) return;
    const to = linkNodeTarget(m);
    if(!to || to.id !== n.id) return;
    const joined = linkJoinedOf(m);
    if(joined.length) joined.forEach(add); else add(m);
  });
  return out;
}
let linkPreviewShownFor = null, linkPreviewTimer = 0;
function showLinkPreview(id){
  clearTimeout(linkPreviewTimer);
  /* Several previews are there to be pressed, so the pointer has to be
     able to cross from the circle to one of them: they wait a moment
     before going, and a preview under the pointer keeps them. */
  if(id == null && linkPreviewLayer.querySelector('.link-preview.pickable')){
    linkPreviewTimer = setTimeout(()=>{ linkPreviewShownFor = null; linkPreviewLayer.replaceChildren(); }, 450);
    return;
  }
  if(id != null && id === linkPreviewShownFor && linkPreviewLayer.firstChild) return;
  linkPreviewLayer.replaceChildren();
  linkPreviewShownFor = null;
  const n = id != null ? nodes.get(id) : null;
  if(!n || !isLinkNode(n) || typeof nodeDragState !== 'undefined' && nodeDragState) return;
  const targets = linkShownTargets(n);
  const many = targets.length > 1;
  const taken = [];
  targets.forEach(t=>{
    const drawn = nodeLayer.querySelector(`.node[data-id="${CSS.escape(t.id)}"]`);
    if(!drawn) return;
    const copy = drawn.cloneNode(true);
    copy.removeAttribute('data-id');
    /* Still an entry's drawing to the stylesheet, which fills its box, but
       not picked or lit, whatever the entry is. */
    copy.classList.remove('selected', 'multi-picked', 'lit', 'dim', 'related', 'math-fellow', 'hover');
    copy.classList.add('link-preview-copy');
    copy.querySelectorAll('[id]').forEach(e=> e.removeAttribute('id'));
    copy.querySelectorAll('[data-id]').forEach(e=> e.removeAttribute('data-id'));
    copy.querySelectorAll('.node-handle, .node-resize, title').forEach(e=> e.remove());
    const k = LINK_PREVIEW_SCALE;
    const {x, y} = linkPreviewSpot(n, t.w * k, t.h * k, taken);
    taken.push({x0: x, y0: y, x1: x + t.w * k, y1: y + t.h * k});
    const g = el('g', {class:'link-preview' + (many ? ' pickable' : ''), 'data-goes': t.id,
                       transform:`translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${k}) translate(${(-t.x).toFixed(2)} ${(-t.y).toFixed(2)})`},
                 linkPreviewLayer);
    g.appendChild(copy);
    if(many){
      el('title', {}, g).textContent = 'Go to ' + (stripMarkup(t.label || '') || t.id);
      g.addEventListener('pointerenter', ()=> clearTimeout(linkPreviewTimer));
      g.addEventListener('pointerleave', ()=> showLinkPreview(null));
      g.addEventListener('mousedown', ev=> ev.stopPropagation());
      g.addEventListener('click', ev=>{
        ev.stopPropagation();
        linkPreviewLayer.replaceChildren(); linkPreviewShownFor = null;
        openEntryOn(t.id, null);
      });
    }
  });
  if(linkPreviewLayer.firstChild) linkPreviewShownFor = n.id;
}
/* Where the copy stands: to the right of the link if that is clear, or
   else to its left, below or above it — whichever covers the least of
   the other entries and stays on screen. It only ever stood to the right,
   over whatever stood there, and could not be read (the owner's list of
   2.11, evening). */
function linkPreviewSpot(n, W, H, taken){
  const gap = LINK_PREVIEW_GAP;
  const cx = n.x + n.w / 2 - W / 2, cy = n.y + n.h / 2 - H / 2;
  const spots = [
    {x: n.x + n.w + gap, y: cy},
    {x: n.x - gap - W, y: cy},
    {x: cx, y: n.y + n.h + gap},
    {x: cx, y: n.y - gap - H},
    // …and the corners, for the fifth and the rest of several.
    {x: n.x + n.w + gap, y: n.y - gap - H},
    {x: n.x + n.w + gap, y: n.y + n.h + gap},
    {x: n.x - gap - W, y: n.y + n.h + gap},
    {x: n.x - gap - W, y: n.y - gap - H}
  ];
  const r = svg.getBoundingClientRect();
  const view = {x0: -vx / vs, y0: -vy / vs, x1: (r.width - vx) / vs, y1: (r.height - vy) / vs};
  const overlap = (a, b)=> Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) *
                           Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
  let best = spots[0], bestCost = Infinity;
  spots.forEach((p, i)=>{
    const box = {x0: p.x, y0: p.y, x1: p.x + W, y1: p.y + H};
    let cost = 0;
    nodes.forEach(m=>{
      if(m.id === n.id || nodeHidden(m)) return;
      cost += overlap(box, {x0: m.x, y0: m.y, x1: m.x + m.w, y1: m.y + (m.h || 0)});
    });
    // Another preview of the same circle is never covered.
    (taken || []).forEach(b=> cost += 1e6 * overlap(box, b));
    // Off the screen is as bad as covered: either way it is not read.
    cost += W * H - overlap(box, view);
    // Ties go in the order above, the right first, as it always stood.
    cost += i * 1e-6;
    if(cost < bestCost){ bestCost = cost; best = p; }
  });
  return best;
}
/* Whether a link points into this chart at all, whatever entry it names —
   one whose entry has since been deleted is still not a link to elsewhere. */
function linksIntoChart(raw){
  if(typeof raw !== 'string' || !raw.trim()) return false;
  if(raw.trim().startsWith('#')) return true;
  let u;
  try{ u = new URL(raw.trim(), location.href); }catch(e){ return false; }
  return atSite(u.href) || u.origin + u.pathname === location.origin + location.pathname;
}
function openEntryFromHash(){
  const want = entryFromHash(location.hash);
  if(want && nodes.has(want.id)) openEntryOn(want.id, want.tab);
}
window.addEventListener('hashchange', openEntryFromHash);
/* Handing a link over: to the clipboard, or where the clipboard is refused
   (an insecure origin, an old browser), to the address bar, which is the
   next best place to take it from. The button that asked says which. */
async function copyEntryLink(id, button, idleTitle){
  const url = entryLink(id);
  if(!url) return;
  let copied = false;
  try{ await navigator.clipboard.writeText(url); copied = true; }catch(e){}
  if(!copied){ try{ window.history.replaceState(null, '', url); }catch(e){} }
  if(!button) return;
  button.classList.add('done');
  button.title = copied ? 'Link copied' : 'The link is in the address bar';
  clearTimeout(button.timer);
  button.timer = setTimeout(()=>{
    button.classList.remove('done');
    button.title = idleTitle;
  }, 1600);
}
const detailLink = document.getElementById('detailLink');
if(detailLink){
  detailLink.addEventListener('click', ev=>{
    ev.stopPropagation();
    if(selectedId) copyEntryLink(selectedId, detailLink, 'Copy a link to this entry');
  });
}
searchInput.addEventListener('blur', ()=> setTimeout(()=>searchResults.classList.remove('show'),150));
/* A press anywhere else puts the search away — the query with it. The
   blur above only ever ran when the press took the focus, and on the
   chart it does not (the canvas keeps the press for itself), so the list
   stayed open over the drawing unless the press landed somewhere near
   the toolbar. Asked in the capture phase, before anything on the chart
   can swallow the press. */
document.addEventListener('pointerdown', ev=>{
  const t = ev.target;
  if(t && t.closest && (t.closest('#searchInput') || t.closest('.search-results'))) return;
  if(!searchResults.classList.contains('show') && !searchInput.value) return;
  searchResults.classList.remove('show');
  searchInput.value = '';
  if(document.activeElement === searchInput) searchInput.blur();
}, true);
/* Whether the keyboard currently belongs to something being typed in. The
   shortcuts below all defer to it: a key that means "delete the entry" or
   "jump to search" on the chart means the character itself in a field. */
let keyboardOnChart = false;
/* Which kinds of INPUT actually swallow a keystroke. A colour well, a
   checkbox, a radio, a range or a file button hold focus without taking
   any text, and Delete means the chart's Delete while one of them is
   focused, not "erase a character" in a field that has none. */
const TEXT_INPUT_TYPES = new Set(
  ['text','search','url','tel','password','email','number','date','time','month','week']);
function typingInField(){
  const ae = document.activeElement;
  if(!ae) return false;
  // The last press was on the drawing, so the drawing is what the keys mean.
  if(keyboardOnChart) return false;
  if(ae.isContentEditable) return true;
  if(ae.tagName === 'TEXTAREA') return true;
  /* A drop-down is NOT typing.
   *
     A native select keeps focus after a choice is made, and it used to
     count here — so picking Orthogonal from a connector's Path menu and
     then pressing Delete did nothing at all, on a connector whose panel
     was open with its own Delete button sitting in it. Nothing is being
     typed into a list of five words. */
  if(ae.tagName === 'SELECT') return false;
  if(ae.tagName === 'INPUT') return TEXT_INPUT_TYPES.has((ae.type || 'text').toLowerCase());
  return false;
}
/* Who the keyboard belongs to: the drawing, or a field.
 *
 * Picking an entry up calls preventDefault on its mousedown — so the
 * browser never starts selecting text as the entry is carried — and
 * preventDefault on a mousedown also cancels the focus change that press
 * would otherwise have made. So whatever field was last typed in KEPT the
 * keyboard: click into a label, click back onto the chart, press Delete,
 * and nothing happens, because as far as the shortcut could tell you were
 * still typing. That is the Delete key "sometimes stopping".
 *
 * Blurring the field on that press is the obvious answer and the wrong
 * one: a blur commits what was typed, a commit redraws the chart, and the
 * entry under the pointer is replaced between the press and the release —
 * so no click ever completes on it and the press selects nothing. What is
 * actually wanted is not to move the focus but to know where the LAST
 * press was, which is what a reader means by which of the two they are
 * working in. */
document.addEventListener('focusin', ev=>{
  const t = ev.target;
  if(t && (t.isContentEditable || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')){
    keyboardOnChart = false;
  }
});
/* What Delete takes away: the connector whose panel is open, or the
   entries picked. One function, because a phone's delete button means the
   same as the key (see touchTools); answers whether there was anything. */
function deletePicked(){
  if(readOnlyView) return false;
  if(edgePopover.classList.contains('open') && currentEdgeStyleTarget){
    deleteOpenConnector();
    return true;
  }
  if(multiSelection.size > 1){
    deleteNodes(Array.from(multiSelection));
    return true;
  }
  if(selectedId){
    deleteNode(selectedId);
    return true;
  }
  return false;
}
document.addEventListener('keydown', e=>{
  // A modal question owns the keyboard while it is up. Without this,
  // Escape closed the panel behind it and Delete deleted the entry behind
  // it, both while the question was still on screen waiting for an answer.
  if(askOverlay.classList.contains('open')) return;
  /* The search shortcut goes by key position too, for the same reason as
     the Ctrl combinations below — and, like them, not while something is
     being typed. It used to check only that the search box itself did not
     have focus, so the first `/` of any URL, path or date typed anywhere
     in the application was swallowed and the rest of the line went into
     the search box. */
  if((e.code==='Slash' || e.key==='/') && !e.ctrlKey && !e.metaKey &&
     document.activeElement!==searchInput && !typingInField()){
    e.preventDefault(); searchInput.focus();
  }
  if(e.key==='Escape'){
    // Same effect as that panel's own close (✕) button — whichever panel
    // is topmost/open gets closed first, most-specific first, so Escape
    // never skips past an open popover straight to deselecting the chart.
    if(nodeEditorTarget){ closeNodeEditor(true); return; }
    if(closeAddFab()) return;
    if(commentsOverlay.classList.contains('open')){ commentsOverlay.classList.remove('open'); return; }
    if(bioCardNodeId){ closeBioCard(); return; }
    if(noteOverlay && noteOverlay.classList.contains('open')){ noteOverlay.classList.remove('open'); return; }
    /* About, the sticker library and the File menu: the three the top bar
       opens. Only About was listed, so Escape walked straight past an
       open sticker library or File menu to deselecting the chart, and
       they stayed up — which went unseen while opening the Add form
       happened to shut them. */
    if(TOOLBAR_SURFACES.some(id=> document.getElementById(id).classList.contains('open'))){
      closeToolbarMenus(); return;
    }
    if(edgePopover.classList.contains('open')){ closeEdgePopover(); return; }
    // A picture's or a caption's own menu is a panel like any other, and
    // was the one Escape never reached — so it stayed open, still holding
    // a Delete button, over an element that was no longer selected.
    if(freeMenu.classList.contains('open')){ closeFreeMenu(); return; }
    if(detailEditForm.style.display==='block'){ closeEditForm(); return; }
    /* Last of all, since they are what stays open while the chart is
       worked on: every open drawer at once. */
    const tabs = sideTabsOpen();
    if(tabs.length){ tabs.forEach(p=> setSideTab(p, false)); return; }
    deselect(); searchResults.classList.remove('show'); searchInput.blur();
  }
  if(readOnlyView && (e.key==='Delete' || e.key==='Backspace')) return;
  if(e.key==='Delete' || e.key==='Backspace'){
    // Same effect as clicking that context's own "Delete" button — never
    // hijacked while the user is actually typing (Backspace has to keep
    // erasing text in every field, including these two keys' own textareas).
    if(typingInField()) return;
    if(deletePicked()) e.preventDefault();
    return;
  }
  // ---- clipboard + undo ------------------------------------------------
  // Same guard as Delete/Backspace above: inside any text field these keys
  // belong to the field, where the browser's own copy/paste/undo is what
  // the user means.
  if(e.ctrlKey || e.metaKey){
    const ae = document.activeElement;
    const typing = ae && (ae.tagName==='INPUT' || ae.tagName==='TEXTAREA' || ae.isContentEditable);
    if(typing) return;
    /* Read the PHYSICAL key, not the character it produces. On a Cyrillic
       layout Ctrl+C is Ctrl+С — a different character entirely — and every
       shortcut on this page silently stopped working the moment the layout
       changed. `e.code` names the key by its position ("KeyC"), which is
       the same key on every layout, so the shortcuts belong to the keyboard
       rather than to the alphabet. e.key is kept as the fallback for the
       rare input device that reports no code. */
    const key = (/^Key[A-Z]$/.test(e.code) ? e.code.slice(3) : (e.key || '')).toLowerCase();
    // Copy stays available to readers — it only fills the clipboard.
    if(readOnlyView && key !== 'c') return;
    if(key==='c'){
      if(!selectedId) return;
      e.preventDefault();
      if(copySelectedNode() && detailEditForm.style.display==='block') setEditStatus('ok', 'Copied.');
      return;
    }
    if(key==='x'){
      if(!selectedId) return;
      e.preventDefault();
      cutSelectedNode();
      return;
    }
    if(key==='v'){
      e.preventDefault();
      pasteClipboardNode();
      return;
    }
    // Ctrl+Z steps back, Ctrl+Y steps forward again — and Ctrl+Shift+Z as
    // well, because that is the other habit people have for redo.
    if(key==='z'){
      e.preventDefault();
      if(e.shiftKey) redoLastEdit(); else undoLastEdit();
      return;
    }
    if(key==='y'){
      e.preventDefault();
      redoLastEdit();
      return;
    }
    /* Ctrl+G puts what is picked in an array, Ctrl+Shift+G takes the
       array apart again — the pair every drawing program has for a group. */
    if(key==='g'){
      e.preventDefault();
      if(e.shiftKey) ungroupSelection(); else makeArrayOfSelection();
      return;
    }
    if(key==='s'){
      // The browser's own Ctrl+S would offer to download this page, which
      // is never what's meant on a document that has its own Save.
      e.preventDefault();
      saveNow();
      return;
    }
  }
});

/* ---------------------------------------------------------------------
   Stats + init
   ------------------------------------------------------------------ */
/* What the counts count (the owner's list of 22.11): an entry is a thing
   the chart is about, so a loose line of text, a link to another entry and
   a picture are not entries, and a line to or from one is not a link. */
function countedEntry(n){
  return !!n && !['textbox', 'link', 'image'].includes(n.shape || '');
}
function updateStats(){
  let entries = 0;
  nodes.forEach(n=>{ if(countedEntry(n)) entries++; });
  const links = structEdges.filter(e=> countedEntry(nodes.get(e.from)) && countedEntry(nodes.get(e.to))).length;
  document.getElementById('statNodes').textContent = entries;
  document.getElementById('statEdges').textContent = links;
  document.getElementById('statClusters').textContent = allTags.filter(t=>t!==UNTAGGED).length;
}
updateStats();

/* ---------------------------------------------------------------------
   Redraw everything from the working data.

   Called after every edit. Deliberately does NOT touch the viewport — an
   edit shouldn't yank the chart out from under you — and re-selects the
   node you had selected if it still exists, so the drawer doesn't shut
   itself every time you change something in it.
   ------------------------------------------------------------------ */
/* `moved` says the edit only put entries somewhere else (saveNodePositions):
   an entry it did not move is kept without being drawn (drawOrKeep), and
   the drawers, which list tags, references and kinds of media and nothing
   about where anything stands, are left as they are. */
function rebuildChart(how){
  const keepSelected = selectedId;
  const moved = !!(how && how.moved);
  underGlowsHold();
  fontOptions();
  applyGroundColors();
  buildModel();
  renderNodes(moved ? {still: true} : undefined);
  syncField();
  redrawEdges();
  drawInk();
  if(!moved) buildSideTabs();
  updateStats();
  applyVisibility();
  // The selection survives a rebuild, minus anything that no longer exists.
  Array.from(multiSelection).forEach(id=>{ if(!nodes.has(id)) multiSelection.delete(id); });
  if(keepSelected && nodes.has(keepSelected)) selectNode(keepSelected, {keepEditForm:true, keepSelection:true});
  else if(keepSelected) deselect();
  paintMultiSelection();
  underGlowsWatch();
  if(bioCardNodeId && !nodes.has(bioCardNodeId)) closeBioCard();
  else drawBioCard();
  paintSuggestionMarks();
  textViewChanged();
  dropOrphanFloaters();
  showChartWords();
}
/* What a reader has turned — a switch pressed, a lever moved, a number a
   scenario set — drawn without drawing the chart again. The reckoner
   (src/core/reckon.js) says what each entry now is; the entries whose look
   that changes are drawn afresh, the connectors after them, and nothing
   else. A press used to be rebuildChart: at 600 entries 126 ms, most of it
   drawing six hundred entries and the drawers' lists to find them the same
   (tools/bench-reader-click.js). An entry that comes out another size —
   a pill's words of another width, a sum with more digits — moves what is
   round it, and that is a chart drawn again, as before. */
function readerTurned(ids){
  const was = new Map(), inkWas = new Map();
  const sig = n=> JSON.stringify([n.switch, n.lever && n.lever.at, n.colors, n.label, n.mathValue]);
  nodes.forEach((n, id)=>{ was.set(id, sig(n)); inkWas.set(id, JSON.stringify([n.color, n.colors])); });
  (ids || []).forEach(id=>{
    const n = nodes.get(id), i = workingIndex(id);
    if(!n || i < 0) return;
    const fresh = entryModelOf(workingNodes[i]);
    ['switch', 'lever', 'colors', 'color', 'label'].forEach(k=>{ n[k] = fresh[k]; });
  });
  settleMath();
  const changed = [...nodes.keys()].filter(id=> was.get(id) !== sig(nodes.get(id)));
  if(!changed.length) return;
  const box = n=> [n.x, n.y, n.w, n.h].join();
  const boxes = new Map(changed.map(id=> [id, box(nodes.get(id))]));
  renderNodes({only: changed});
  if(changed.some(id=> boxes.get(id) !== box(nodes.get(id)))){ rebuildChart(); return; }
  const turned = new Set(changed);
  /* A connector wears the colour of the entry it runs into, and a merge
     its lineages'; one whose entries kept their colour is as it was, and
     is not drawn again (33 of the 42 ms a press still cost at 600). */
  if(changed.some(id=> inkWas.get(id) !== JSON.stringify([nodes.get(id).color, nodes.get(id).colors]))){
    structEdges.forEach(e=>{ if(turned.has(e.to)) e.color = nodes.get(e.to).color; });
    redrawEdges();
  }
  applyVisibility();
  if(selectedId && turned.has(selectedId)) selectNode(selectedId, {keepEditForm:true, keepSelection:true});
  paintMultiSelection();
  if(bioCardNodeId && turned.has(bioCardNodeId)) drawBioCard();
  /* A sum's words are in the drawers' lists and the text version too. */
  if(changed.some(id=> nodes.get(id).math)){ buildSideTabs(); textViewChanged(); }
}
/* Whatever floats over the chart for one thing goes when that thing does.
   Each of these used to be shut by the one path that deleted — the Delete
   key closed the connector's popover and nothing else — so an entry taken
   away while its style bar stood over it left the bar there until the next
   click (the owner's report, 23.10), and undoing the entry's arrival, a
   cut or an import did the same to the menus as well. Asked here, after
   every redraw, it no longer matters which way the thing went. The bar is
   put back over what it stands for as well, which may have moved. */
function dropOrphanFloaters(){
  const edgeGone = (t)=> !t || !nodes.has(t.from) || !nodes.has(t.to);
  if(styleBarTarget) syncStyleBar();
  if(currentEdgeStyleTarget && edgeGone(currentEdgeStyleTarget)) closeEdgePopover();
  if(freeMenuId && !nodes.has(freeMenuId)) closeFreeMenu();
  /* The picture's player stands over a picture the redraw may just have
     moved, replaced or taken away: a dragged entry left it behind where
     the picture had been until the pointer next moved. */
  if(picturePlayerFor) placePicturePlayer();
  const t = nodeEditorTarget;
  if(t && (t.kind === 'note' ? edgeGone(t) : !nodes.has(t.id))) closeNodeEditor(false);
}

/* The add button is positioned against whatever part of the canvas the
   panels have left showing, so a window that changes size has to have it
   placed again. This listener was here with an empty body — registered, so
   it read as handled, and doing nothing: resize a window with the drawer
   open and the control sat where the old edge used to be, under it. */
window.addEventListener('resize', ()=> updateAddFabPosition());
openingView();
applyVisibility();
/* After the whole program has run, not here: opening an entry reaches into
   parts that come later and whose state does not exist yet at this line. */
setTimeout(openEntryFromHash, 0);


/* A key on the top bar is lit while the menu it opens is open, as the
   studio's, the overview's and the pencil's are (the owner's list of
   5.12: My files, Suggestions, Import/Export and About were not). Watched
   rather than set where each opens, since each is shut from half a dozen
   places — its ✕, Escape, another menu, a click on the chart. */
const TOOLBAR_KEYS = {stickerOverlay: 'filesToggle', commentsOverlay: 'commentsToggle',
                      filePopover: 'fileToggle', aboutOverlay: 'aboutToggle'};
function syncToolbarKeys(){
  Object.keys(TOOLBAR_KEYS).forEach(id=>{
    const pop = document.getElementById(id), key = document.getElementById(TOOLBAR_KEYS[id]);
    if(!pop || !key) return;
    const open = pop.classList.contains('open');
    if(key.classList.contains('active') !== open) key.classList.toggle('active', open);
    key.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
}
if(typeof MutationObserver === 'function'){
  const keysWatch = new MutationObserver(syncToolbarKeys);
  Object.keys(TOOLBAR_KEYS).forEach(id=>{
    const pop = document.getElementById(id);
    if(pop) keysWatch.observe(pop, {attributes: true, attributeFilter: ['class']});
  });
}
syncToolbarKeys();

/* ---- A picture or a clip, looked at closely (the owner's list of 5.12:
 * "При двойном нажатии на изображение или видео (но не стикер), оно
 * должно открываться для детального просмотра на той же странице").
 *
 * Over the whole page, on the page itself: the picture as big as the
 * window allows, the wheel bringing it closer about the pointer, a drag
 * moving it about, a double click putting it back; a clip with its
 * controls, playing. Escape, the cross or a press on the dark round it
 * puts it away. A sticker is a word in a text, not a picture to study,
 * and is never opened here. */
const mediaViewer = document.createElement('div');
mediaViewer.className = 'media-viewer';
mediaViewer.hidden = true;
mediaViewer.setAttribute('role', 'dialog');
mediaViewer.setAttribute('aria-label', 'Picture');
mediaViewer.innerHTML = '<div class="media-viewer-stage"></div><div class="media-viewer-name" translate="no"></div>' +
  '<button type="button" class="media-viewer-close" aria-label="Close">✕</button>';
document.body.appendChild(mediaViewer);
let mediaView = null;
/* A file from one of the owner's drives, as bytes. MEGA's is decrypted
   by the service a part at a time (a free plan's CPU, worker/clouds/mega.js),
   so one past a part is asked for part by part and put together here;
   the others come whole. `wanted` is asked between parts, so a window
   closed meanwhile stops the asking. */
const DRIVE_PART = 2 * 1024 * 1024, DRIVE_MOST = 64 * 1024 * 1024;
async function driveFileBytes(src, wanted){
  if(!/\/cloud\/mega\/file\b/.test(src)){
    const r = await fetch(src);
    if(!r.ok) throw new Error('the drive did not give the file');
    return r.blob();
  }
  const parts = [];
  let at = 0, total = Infinity, type = '';
  while(at < total){
    const r = await fetch(src, {headers: {Range: `bytes=${at}-${at + DRIVE_PART - 1}`}});
    if(r.status === 200 && !at) return r.blob();
    const whole = /\/(\d+)$/.exec(r.headers.get('Content-Range') || '');
    if(r.status !== 206 || !whole) throw new Error('the drive did not give the file');
    total = Number(whole[1]);
    if(total > DRIVE_MOST) throw new Error('the file is too big to be fetched here');
    type = type || r.headers.get('Content-Type') || '';
    const b = await r.arrayBuffer();
    if(!b.byteLength) throw new Error('the drive did not give the file');
    parts.push(b);
    at += b.byteLength;
    if(wanted && !wanted()) return null;
  }
  return new Blob(parts, {type});
}
/* A picture kept on the chart as a lighter copy is opened as it is on the
   drive (9.12): the copy at once, the original in its place once it has
   come, so the window never waits empty. */
function showOriginalIn(img, original){
  const view = mediaView;
  const swap = url=>{
    if(mediaView !== view || !img.isConnected){ if(/^blob:/.test(url)) URL.revokeObjectURL(url); return; }
    const pic = new Image();
    pic.onload = ()=>{ if(mediaView === view && img.isConnected){ img.src = url; view.blob = /^blob:/.test(url) ? url : null; } };
    pic.src = url;
  };
  if(/\/cloud\/mega\/file\b/.test(original)){
    driveFileBytes(original, ()=> mediaView === view).then(b=>{ if(b) swap(URL.createObjectURL(b)); }).catch(()=>{});
  } else swap(original);
}
function openMediaViewer(m){
  if(!m || typeof m.src !== 'string' || !m.src) return;
  const stage = mediaViewer.querySelector('.media-viewer-stage');
  stage.textContent = '';
  let shown;
  if(m.kind === 'embed'){
    shown = document.createElement('iframe');
    shown.src = m.src;
    shown.className = 'media-viewer-embed';
    shown.setAttribute('allow', 'autoplay; fullscreen; picture-in-picture; encrypted-media');
    shown.setAttribute('allowfullscreen', '');
    shown.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
  } else if(m.kind === 'video'){
    shown = document.createElement('video');
    const poster = m.poster || (mediaOfSrc(m.src) || {}).poster;
    if(poster) shown.poster = poster;
    shown.src = m.src; shown.controls = true; shown.autoplay = true; shown.playsInline = true;
  } else {
    shown = document.createElement('img');
    shown.src = m.src; shown.alt = m.name || '';
    shown.draggable = false;
  }
  stage.appendChild(shown);
  mediaViewer.querySelector('.media-viewer-name').textContent = m.name || '';
  mediaView = {el: shown, k: 1, x: 0, y: 0, drag: null, still: m.kind !== 'video' && m.kind !== 'embed', blob: null};
  const original = m.kind === 'image' || !m.kind ? (m.original || (mediaOfSrc(m.src) || {}).original) : null;
  if(original) showOriginalIn(shown, original);
  paintMediaView();
  mediaViewer.hidden = false;
  mediaViewer.querySelector('.media-viewer-close').focus({preventScroll: true});
}
function closeMediaViewer(){
  if(mediaViewer.hidden) return;
  mediaViewer.hidden = true;
  // A clip stops with the window: it was not asked to go on playing unseen.
  mediaViewer.querySelector('.media-viewer-stage').textContent = '';
  if(mediaView && mediaView.blob) URL.revokeObjectURL(mediaView.blob);
  mediaView = null;
}
function paintMediaView(){
  if(!mediaView) return;
  mediaView.el.style.transform = mediaView.still
    ? `translate(${mediaView.x}px, ${mediaView.y}px) scale(${mediaView.k})` : '';
  mediaViewer.classList.toggle('zoomed', !!mediaView.still && mediaView.k > 1);
}
mediaViewer.addEventListener('click', ev=>{
  if(ev.target === mediaViewer || ev.target.classList.contains('media-viewer-stage') ||
     ev.target.closest('.media-viewer-close')) closeMediaViewer();
});
mediaViewer.addEventListener('wheel', ev=>{
  if(!mediaView || !mediaView.still) return;
  ev.preventDefault();
  const r = mediaView.el.getBoundingClientRect();
  const k0 = mediaView.k, k1 = Math.max(1, Math.min(12, k0 * Math.exp(-ev.deltaY * 0.0015)));
  // About the pointer: the point under it stays under it.
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  mediaView.x += (ev.clientX - cx) * (1 - k1 / k0);
  mediaView.y += (ev.clientY - cy) * (1 - k1 / k0);
  mediaView.k = k1;
  if(k1 === 1){ mediaView.x = 0; mediaView.y = 0; }
  paintMediaView();
}, {passive: false});
mediaViewer.addEventListener('pointerdown', ev=>{
  if(!mediaView || !mediaView.still || ev.target !== mediaView.el || mediaView.k === 1) return;
  ev.preventDefault();
  mediaView.drag = {x: ev.clientX - mediaView.x, y: ev.clientY - mediaView.y};
  mediaView.el.setPointerCapture(ev.pointerId);
});
mediaViewer.addEventListener('pointermove', ev=>{
  if(!mediaView || !mediaView.drag) return;
  mediaView.x = ev.clientX - mediaView.drag.x;
  mediaView.y = ev.clientY - mediaView.drag.y;
  paintMediaView();
});
mediaViewer.addEventListener('pointerup', ()=>{ if(mediaView) mediaView.drag = null; });
mediaViewer.addEventListener('dblclick', ev=>{
  if(!mediaView || !mediaView.still || ev.target !== mediaView.el) return;
  ev.stopPropagation();
  const r = mediaView.el.getBoundingClientRect();
  if(mediaView.k > 1){ mediaView.k = 1; mediaView.x = mediaView.y = 0; }
  else {
    mediaView.k = 2.5;
    mediaView.x = (r.left + r.width / 2 - ev.clientX) * 1.5;
    mediaView.y = (r.top + r.height / 2 - ev.clientY) * 1.5;
  }
  paintMediaView();
});
document.addEventListener('keydown', ev=>{
  if(ev.key === 'Escape' && !mediaViewer.hidden){ ev.stopPropagation(); closeMediaViewer(); }
}, true);
/* A figure in a text — a note, a comment — opens the same way. */
document.addEventListener('dblclick', ev=>{
  const fig = ev.target && ev.target.closest && ev.target.closest('.rich-figure');
  if(!fig || ev.target.closest('.fig-grip')) return;
  const m = mediaOf(fig.dataset.media);
  if(!m) return;
  ev.preventDefault(); ev.stopPropagation();
  openMediaViewer(m);
}, true);
/* ---------------------------------------------------------------------
   The light under what stands on a line
   ------------------------------------------------------------------ */
/* A split's dot, a merge's bead and a note's plate stand on a connector,
   and picked out each wore its glow as an entry does — drawn over
   everything under it, the line included, so the line seemed lit for a
   finger's width either side of the dot (the owner's list of 19.12). Their
   light is a trace of them in underGlowLayer, under every connector, which
   #sel-halo turns into the glow alone: the line runs over it unlit, and
   the light shows round the dot where the line is not.
   The trace follows its piece by watching the layers the pieces are in
   (a class picked or let go, a carry's transform, a piece drawn again),
   so no path that picks, carries or draws has to know it is there. */
const UNDER_GLOW_PIECES = [
  ['.node-split:is(.selected, .multi)', ':scope > circle:not(.split-hit):not(.node-hover-pad), :scope > path'],
  ['.edge-note.edge-picked, body.multi-picked .edge-note.lit', ':scope > .edge-note-plate:not(.bare)'],
  ['body.multi-picked .amalgam-bead.lit', null],
];
// How far the light reaches past the piece: the wide blur's three deviations.
const UNDER_GLOW_ROOM = 12;
// `var`: a rebuild at start-up asks for them before this line has run.
var underGlowFrame = 0, underGlowSig = '', underGlowWatch = null;
function seatUnderGlows(){
  underGlowFrame = 0;
  const found = [];
  const layers = [nodeLayer, edgeLayer, arrowLayer];
  UNDER_GLOW_PIECES.forEach(([who, parts])=>{
    layers.forEach(layer=> layer.querySelectorAll(who).forEach(g=>{
      (parts ? [...g.querySelectorAll(parts)] : [g]).forEach(p=>{
        // A piece the chart does not show has no light either.
        if(getComputedStyle(p).display !== 'none' && getComputedStyle(g).visibility !== 'hidden') found.push([p, layer]);
      });
    }));
  });
  /* The pieces with every turn and move between them and their layer:
     the same for a carry's every frame is the same light, not drawn again. */
  const traces = found.map(([p, layer])=>{
    const chain = [];
    for(let at = p; at && at !== layer; at = at.parentNode){
      const t = at.getAttribute('transform');
      if(t) chain.unshift(t);
    }
    return {p, t: chain.join(' ')};
  });
  const sig = traces.map(({p, t})=> t + '|' + p.outerHTML.replace(/\sclass="[^"]*"/g, '')).join('\n');
  if(sig === underGlowSig) return;
  underGlowSig = sig;
  underGlowLayer.textContent = '';
  traces.forEach(({p, t})=>{
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'under-glow');
    if(t) g.setAttribute('transform', t);
    const c = p.cloneNode(false);
    // Its own transform is in the group's already.
    ['id', 'class', 'style', 'filter', 'mask', 'clip-path', 'transform'].forEach(a=> c.removeAttribute(a));
    g.appendChild(c);
    /* Room for the light: a filter's region is a share of what it draws,
       and a dot a few units across had its glow cut square. */
    const b = p.getBBox(), m = UNDER_GLOW_ROOM;
    el('rect', {class: 'under-glow-room', x: b.x - m, y: b.y - m, width: b.width + 2 * m, height: b.height + 2 * m}, g);
    underGlowLayer.appendChild(g);
  });
}
function underGlowsSoon(){
  if(!underGlowFrame) underGlowFrame = requestAnimationFrame(seatUnderGlows);
}
/* Not while the chart is drawn whole: a rebuild of six hundred entries
   is thousands of changes to note, and it ends by painting the selection
   again, which is watched. */
function underGlowsHold(){ if(underGlowWatch) underGlowWatch.disconnect(); }
function underGlowsWatch(){
  if(!underGlowWatch) return;
  [nodeLayer, edgeLayer, arrowLayer].forEach(layer=> underGlowWatch.observe(layer,
    {subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'transform']}));
  underGlowsSoon();
}
underGlowWatch = new MutationObserver(underGlowsSoon);
underGlowsWatch();
new MutationObserver(underGlowsSoon).observe(document.body, {attributes: true, attributeFilter: ['class']});
