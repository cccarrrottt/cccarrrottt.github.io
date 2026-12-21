/* ---------------------------------------------------------------------
   Selection / highlighting / detail panel
   ------------------------------------------------------------------ */
let selectedId = null;
/* Multi-selection: selectedId is the primary (the entry the drawer describes);
   multiSelection holds every picked id, the primary included. */
/* Everything that fades while one entry is looked at, including arrowheads and
   beads in their own layers. */
const DIMMABLE_EDGE_PARTS = '.edge, .edge-note, .edge-arrow, .amalgam-bead, .callout-leader';
const multiSelection = new Set();
/* Which entries and connectors are lit and which step back; separate from
   selectNode because a live preview redraw needs it too. */
/* Whether any entry is open, as a class on the page, so the stylesheet can turn
   off other entries' badges, chips and citations. */
function markEntryOpen(on){
  try{ document.body.classList.toggle('entry-open', !!on); }catch(e){}
}
/* `opts.edgesOnly` is a drag frame: only the connectors are rebuilt, so only
   they are told again. */
/* A sum is one thing: picking any part lights its numbers, result and bar. */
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
  /* A picture or loose caption has no lineage: nothing lights and nothing steps
     back. */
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
  /* A multi-selection is a set of equals: no member's lineage is lit beyond the
     rest. */
  const multi = multiSelection.size > 1;
  try{ document.body.classList.toggle('multi-picked', multi); }catch(e){}
  const related = new Set([id]);
  if(!multi){
    n.parents.forEach(p=>related.add(p));
    n.children.forEach(c=>related.add(c));
    // An array is what it holds: picking it steps none of that back.
    if(isArrayNode(n)) arrayMembersDeep(n).forEach(m=> related.add(m));
    /* …and an entry joined to an array is joined to everything in it. */
    [...n.parents, ...n.children].forEach(r=>{
      const a = nodes.get(r);
      if(a && isArrayNode(a)) arrayMembersDeep(a).forEach(m=> related.add(m));
    });
  }
  /* A callout is part of the connector it points at, lit with it. */
  nodes.forEach(c=>{
    if(!isCalloutNode(c) || !c.leader) return;
    if(multi ? multiSelection.has(c.leader.from) && multiSelection.has(c.leader.to)
             : c.leader.from === id || c.leader.to === id){
      related.add(c.id);
    }
  });
  /* …and a selected callout lights its connector. */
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
  /* Everything in a multi-selection counts as related. */
  if(multi) multiSelection.forEach(x=> related.add(x));
  const sum = multi ? null : mathConstructOf(id);
  if(sum) sum.forEach(x=> related.add(x));

  /* A callout on a connector the set lights is lit with it. */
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
    /* An entry's scenery is lit with the entry. */
    auraLayer.querySelectorAll('.node-aura').forEach(g=>{
      const gid = g.dataset.id;
      g.classList.toggle('dim', !related.has(gid));
      g.classList.toggle('picked', gid === id || multiSelection.has(gid) || gid === decorPick);
    });
  }
  /* The ground (weave, comb) steps back with everything else, not only the aura
     layer. */
  if(!edgesOnly) fanLayer.querySelectorAll(GROUND_PARTS).forEach(g=>{
    g.classList.toggle('dim', !related.has(g.dataset.id));
  });
  /* Every piece of a connector: heads, ring caps, merge members, merged arrow
     and beads, in their own layers. */
  /* Leaders answer to their callout as well as their connector. */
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
    /* An amalgam's beads and merged arrow belong to the merge, so they are
       judged by the entry they feed. */
    /* A callout selected lights the one connector it is about — the two
       entries it joins are in `related` for exactly this. */
    const aboutMe = isCalloutNode(n) && n.leader &&
      end === n.leader.from && dst === n.leader.to;
    /* …except a joint bead, which answers to the two lineages it joins. */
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
/* Scenery picked on its own, lit as a picked thing is; the entry is not
   selected by it. */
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
      /* What is lit is the set, so the set shrinking repaints. */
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
  // A picture or loose text is selected without opening a panel.
  const free = n.shape === 'image' || n.shape === 'textbox';
  if(free){
    /* The entry form closes, as on any other selection. */
    if(!(opts && opts.keepEditForm)) closeEditForm();
    if(!(opts && opts.keepSelection)){
      if(!multiSelection.has(id)){ multiSelection.clear(); multiSelection.add(id); }
    }
    /* Through the shared painter, which also clears the dim wash. */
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
  /* A callout is selected with no drawer: everything is on its card. */
  if(opts && opts.quiet){
    document.getElementById('detail').classList.remove('open');
    updateAddFabPosition();
    return;
  }

  document.getElementById('detailSwatch').style.background = n.color;
  document.getElementById('detailTitle').innerHTML = inlineToHtml(n.label);
  /* The form is refilled only as it opens, so a field shut for one archetype is
     reconsidered on every selection. */
  syncLabelFieldForShape(null);
  if(typeof editShapeInput !== 'undefined'){
    /* The same reconsideration the Label row gets: a field offered for one
       archetype has to be taken away again on the next entry. */
    syncBioCardField({value: n.shape || 'rect'});
  }
  /* A portrait's card is up for as long as its panel is, however the entry was
     reached. */
  if((n.shape || '') === 'ellipse') openBioCard(n.id, true);
  else if(bioCardPinned) closeBioCard();
  {
    /* No tags, no line. */
    const line = document.getElementById('detailTags');
    const shown = readerTags(n.tags);
    const has = shown.length > 0;
    line.style.display = has ? '' : 'none';
    line.innerHTML = has
      ? shown.map(t=> tagShapeHtml(t, {special: tagIsSpecial(t), why: SPECIAL_TAGS[t]})).join('')
      : '';
  }

  /* Anything pending in the typing pause is settled for the entry it was
     written for before the field is handed over. */
  if(detailNoteEditing && detailNoteOwner && detailNoteOwner !== id) flushDetailNoteCommit();
  if(!(detailNoteEditing && detailNoteOwner === id)) showDetailNote(n.note || '');

  /* No lineage lists: the lines on the chart say it. */

  /* With several selected, the entry panel stays shut. */
  const many = multiSelection.size > 1;
  document.getElementById('detail').classList.toggle('open', !many);
  if(many) closeEditForm();
  updateAddFabPosition();
}

svg.addEventListener('click', (ev)=>{
  /* A click on an entry's scenery picks the scenery. */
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
  /* A picture's or caption's menu closes with nothing selected. */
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
/* One top-bar surface at a time: opening one closes the others. Looked up by id
   at call time, since they are created later. */
const TOOLBAR_SURFACES = ['filePopover', 'stickerOverlay', 'cloudOverlay', 'aboutOverlay', 'textViewOverlay', 'historyOverlay', 'langMenu'];
function closeToolbarMenus(keep){
  TOOLBAR_SURFACES.forEach(id=>{
    if(id === keep) return;
    const elm = document.getElementById(id);
    if(elm) elm.classList.remove('open');
  });
}
/* A top-bar menu drops from its own button, placed once as it opens, pulled in
   so it stays on screen. */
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
/* Opening or shutting one drawer; each has its own third of the edge, so the
   others stay. */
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
/* Every text an entry can show is searched, language tabs included; a hit shows
   the tab's chip, and picking it opens that tab. */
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
    /* The colour is escaped: it comes from chart data. The main text's chip is
       `sr-main`, since `main` is the chart's own element. */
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
/* The page's address with `#entry=…` and the tab shown, so a link opens the
   entry as the sender saw it. The fragment never reaches a server. */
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
/* The entry of this chart a link names: a bare `#entry=…`, this page's address
   or the published site's. Anything else is null. */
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
/* What a link node stands for, for its preview: the entry at the end of where
   it goes, following a link to another link to its far entry. */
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
/* A faint half-size copy of that entry beside the link node on hover, without
   handles, names or ids. */
const LINK_PREVIEW_SCALE = 0.5, LINK_PREVIEW_GAP = 10 + COPY_LINK_R * 2;
const linkPreviewLayer = el('g', {id:'linkPreviewLayer', style:'pointer-events:none;'}, viewport);
/* Every entry a link node stands for: where it goes, and where each link node
   pointing at it goes. */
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
  /* Several previews can be pressed: they linger a moment, and one under the
     pointer keeps them. */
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
/* Where the copy stands: right, left, below or above, whichever covers least
   and stays on screen. */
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
/* A link to the clipboard, or where refused, to the address bar. The asking
   button says which. */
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
/* A press anywhere else closes the search; asked in the capture phase, since
   the canvas keeps presses from taking the focus. */
document.addEventListener('pointerdown', ev=>{
  const t = ev.target;
  if(t && t.closest && (t.closest('#searchInput') || t.closest('.search-results'))) return;
  if(!searchResults.classList.contains('show') && !searchInput.value) return;
  searchResults.classList.remove('show');
  searchInput.value = '';
  if(document.activeElement === searchInput) searchInput.blur();
}, true);
/* Whether the keyboard belongs to a field being typed in; shortcuts defer to
   it. */
let keyboardOnChart = false;
/* Input types that take text; a colour well, checkbox, radio, range or file
   button do not. */
const TEXT_INPUT_TYPES = new Set(
  ['text','search','url','tel','password','email','number','date','time','month','week']);
function typingInField(){
  const ae = document.activeElement;
  if(!ae) return false;
  // The last press was on the drawing, so the drawing is what the keys mean.
  if(keyboardOnChart) return false;
  if(ae.isContentEditable) return true;
  if(ae.tagName === 'TEXTAREA') return true;
  /* A drop-down is not typing, so Delete after a choice still deletes. */
  if(ae.tagName === 'SELECT') return false;
  if(ae.tagName === 'INPUT') return TEXT_INPUT_TYPES.has((ae.type || 'text').toLowerCase());
  return false;
}
/* Who the keyboard belongs to: carrying an entry calls preventDefault on
   mousedown, which also keeps the focus where it was, so the press is tracked
   here. */
document.addEventListener('focusin', ev=>{
  const t = ev.target;
  if(t && (t.isContentEditable || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')){
    keyboardOnChart = false;
  }
});
/* What Delete removes: the open connector, or the picked entries. Shared with
   the phone's delete button; answers whether anything went. */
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
  // A modal question owns the keyboard while it is up.
  if(askOverlay.classList.contains('open')) return;
  /* The search shortcut goes by key position and not while typing. */
  if((e.code==='Slash' || e.key==='/') && !e.ctrlKey && !e.metaKey &&
     document.activeElement!==searchInput && !typingInField()){
    e.preventDefault(); searchInput.focus();
  }
  if(e.key==='Escape'){
    // Escape closes the topmost panel first, never skipping a popover to
    // deselect.
    if(nodeEditorTarget){ closeNodeEditor(true); return; }
    if(closeAddFab()) return;
    if(commentsOverlay.classList.contains('open')){ commentsOverlay.classList.remove('open'); return; }
    if(bioCardNodeId){ closeBioCard(); return; }
    if(noteOverlay && noteOverlay.classList.contains('open')){ noteOverlay.classList.remove('open'); return; }
    /* About, the sticker library and the File menu: the three the top bar
       opens. */
    if(TOOLBAR_SURFACES.some(id=> document.getElementById(id).classList.contains('open'))){
      closeToolbarMenus(); return;
    }
    if(edgePopover.classList.contains('open')){ closeEdgePopover(); return; }
    // A picture's or caption's own menu too.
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
    // Like the context's Delete button, never while typing.
    if(typingInField()) return;
    if(deletePicked()) e.preventDefault();
    return;
  }
  // ---- clipboard + undo
  // Inside a text field these keys are the field's.
  if(e.ctrlKey || e.metaKey){
    const ae = document.activeElement;
    const typing = ae && (ae.tagName==='INPUT' || ae.tagName==='TEXTAREA' || ae.isContentEditable);
    if(typing) return;
    /* The physical key (`e.code`), so shortcuts work on every layout. */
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
/* What the counts count: a loose text, a link node and a picture are not
   entries, and a line to one is not a link. */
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

/* Redraw everything from the working data after every edit; the viewport stays
   and the selection is kept if it still exists. */
/* `moved` says the edit only moved entries (saveNodePositions): unmoved entries
   are kept (drawOrKeep) and the drawers left alone. */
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
/* What a reader turned (a switch, a lever, a scenario's number) drawn without
   redrawing the chart: the reckoner (src/core/reckon.js) says what changed;
   those entries and then the connectors are redrawn. */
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
  /* Connectors whose entries kept their colour are not redrawn. */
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
/* Whatever floats over the chart for one thing goes when that thing does,
   however it was removed. */
function dropOrphanFloaters(){
  const edgeGone = (t)=> !t || !nodes.has(t.from) || !nodes.has(t.to);
  if(styleBarTarget) syncStyleBar();
  if(currentEdgeStyleTarget && edgeGone(currentEdgeStyleTarget)) closeEdgePopover();
  if(freeMenuId && !nodes.has(freeMenuId)) closeFreeMenu();
  /* The picture's player is placed again after a redraw. */
  if(picturePlayerFor) placePicturePlayer();
  const t = nodeEditorTarget;
  if(t && (t.kind === 'note' ? edgeGone(t) : !nodes.has(t.id))) closeNodeEditor(false);
}

/* The add button is placed against the visible canvas, so a resize places it
   again. */
window.addEventListener('resize', ()=> updateAddFabPosition());
openingView();
applyVisibility();
/* After the whole program has run, not here: opening an entry reaches into
   parts that come later and whose state does not exist yet at this line. */
setTimeout(openEntryFromHash, 0);


/* A top-bar key is lit while its menu is open; watched, since menus close from
   many places. */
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

/* ---- A picture or clip looked at closely
   A double click on an image or video (not a sticker) opens it full size on the
   page, over the chart. */
const mediaViewer = document.createElement('div');
mediaViewer.className = 'media-viewer';
mediaViewer.hidden = true;
mediaViewer.setAttribute('role', 'dialog');
mediaViewer.setAttribute('aria-label', 'Picture');
mediaViewer.innerHTML = '<div class="media-viewer-stage"></div><div class="media-viewer-foot">' +
  '<div class="media-viewer-name" translate="no"></div><div class="media-viewer-rights" hidden></div></div>' +
  '<button type="button" class="media-viewer-close" aria-label="Close">✕</button>';
document.body.appendChild(mediaViewer);
let mediaView = null;
/* A drive file as bytes. MEGA's is decrypted by the service a part at a time
   (worker/clouds/mega.js), so it is fetched part by part; `wanted` stops it
   when the window closes. */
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
/* A picture kept as a lighter copy is opened with the copy at once and the
   original in its place once it arrives. */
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
/* Whose a file is and on what ground the chart shows it (0.35.0), said under
   it as a file page of a wiki says it: the holder as the owner typed it, and
   the basis either one of these, quoted with a link to the law or licence,
   or the owner's own words. Kept on the file's record in MEDIA (`holder`,
   `basis`); an entry's own picture has one there too once it is given. */
const RIGHTS_BASES = {
  'fair-use': ['Used for research and commentary under fair use, 17 U.S.C. \u00a7 107. All rights belong to the rights holder.',
               'https://www.law.cornell.edu/uscode/text/17/107'],
  'quotation-jp': ['Quoted for research under Article 32 of the Copyright Act of Japan. All rights belong to the rights holder.',
                   'https://laws.e-gov.go.jp/law/345AC0000000048'],
  'cc-by-4.0': ['Licensed under Creative Commons Attribution 4.0.', 'https://creativecommons.org/licenses/by/4.0/'],
  'cc-by-sa-4.0': ['Licensed under Creative Commons Attribution-ShareAlike 4.0.', 'https://creativecommons.org/licenses/by-sa/4.0/'],
  'cc0': ['Dedicated to the public domain under CC0 1.0.', 'https://creativecommons.org/publicdomain/zero/1.0/'],
  'public-domain': ['In the public domain.', '']
};
function rightsOf(src){
  if(!src) return null;
  const m = MEDIA.find(r=> r && r.src === src && (r.holder || r.basis));
  return m ? {holder: m.holder || '', basis: m.basis || ''} : null;
}
function paintRights(el, src){
  const r = rightsOf(src);
  el.textContent = '';
  el.hidden = !r;
  if(!r) return;
  if(r.holder){
    const h = document.createElement('div');
    h.className = 'media-rights-holder';
    h.setAttribute('translate', 'no');
    h.textContent = '\u00a9 ' + r.holder;
    el.appendChild(h);
  }
  if(r.basis){
    const known = RIGHTS_BASES[r.basis];
    const b = document.createElement('div');
    b.className = 'media-rights-basis';
    const words = document.createElement('span');
    words.textContent = known ? known[0] : r.basis;
    if(!known) words.setAttribute('translate', 'no');
    b.appendChild(words);
    if(known && known[1]){
      const a = document.createElement('a');
      a.href = known[1]; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.textContent = 'The text';
      b.append(' ', a);
    }
    el.appendChild(b);
  }
}
/* A reader on the site looks at a file here and keeps nothing of it: no menu
   with Save, no download in a clip's controls, no picture-in-picture. It
   stops a click, not a screenshot, and is not meant to. */
function keepMediaHere(el){
  if(!readOnlyView) return;
  if(el.tagName === 'VIDEO'){ el.setAttribute('controlslist', 'nodownload'); el.disablePictureInPicture = true; }
}
document.addEventListener('contextmenu', ev=>{
  const t = ev.target;
  if(readOnlyView && t && /^(img|video|image)$/i.test(t.tagName || '')) ev.preventDefault();
}, true);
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
  keepMediaHere(shown);
  stage.appendChild(shown);
  mediaViewer.querySelector('.media-viewer-name').textContent = m.name || '';
  paintRights(mediaViewer.querySelector('.media-viewer-rights'), m.src);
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
/* A split's dot, a merge's bead and a note's plate stand on a connector, so
   their light is a trace in underGlowLayer, under the lines. */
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
/* Not while the whole chart is drawn: a full rebuild repaints the selection,
   which is watched. */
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
