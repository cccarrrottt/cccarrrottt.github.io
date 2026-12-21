/* =====================================================================
   The chart as text
   The SVG has no reading order, so the chart is also written as a nested list
   of entries in lineage order, for screen readers and the text view. */
const textViewOverlay = document.getElementById('textViewOverlay');
const textViewBody = document.getElementById('textViewBody');
const textViewToggle = document.getElementById('textViewToggle');
/* Built when opened, and once after start-up; an edit while shut only marks it
   stale. var, since rebuildChart may mark it before this part runs. */
var textViewStale = true;

function textViewListed(n){
  return !!n && !isArrayNode(n) && !isFreeShape(n.shape) && (n.shape || '') !== 'callout' && !isSplitNode(n) && !scenarioHeld(n);
}
function textViewName(n){
  const own = stripMarkup(n.label || '').replace(/\s+/g, ' ').trim();
  if(!own && isSplitNode(n)) return 'Split';
  /* A link node writes nothing in itself; it is named for where it goes. */
  if(!own && isLinkNode(n)){
    const to = linkNodeTarget(n), there = to && nodes.get(to.id);
    return 'Link to ' + (there ? (stripMarkup(there.label || '').replace(/\s+/g, ' ').trim() || there.id) : 'nowhere');
  }
  return own || n.id;
}
/* What a screen reader says for an entry: its name and tags; the entry is one
   image so named (renderNodes). */
function spokenNameOf(n){
  const name = textViewName(n);
  const tags = readerTags(n.tags);
  return tags.length ? name + ' (' + tags.join(', ') + ')' : name;
}

function textViewEntryLink(n){
  const a = document.createElement('a');
  a.className = 'tv-name';
  a.href = '#entry=' + encodeURIComponent(n.id);
  a.dataset.id = n.id;
  a.textContent = textViewName(n);
  return a;
}
function textViewItem(n, under, drawn){
  const li = document.createElement('li');
  li.className = 'tv-entry';
  const head = document.createElement('div');
  head.className = 'tv-head';
  head.appendChild(textViewEntryLink(n));
  if(readerTags(n.tags).length){
    const tags = document.createElement('span');
    tags.className = 'tv-tags';
    tags.textContent = readerTags(n.tags).join(', ');
    head.appendChild(tags);
  }
  li.appendChild(head);
  /* The other names it goes by: the texts on its language tabs. */
  const tabs = (n.multiLang && Array.isArray(n.langTabs)) ? n.langTabs : [];
  const also = tabs.map(t=> stripMarkup((t && t.text) || '').replace(/\s+/g, ' ').trim())
                   .filter(t=> t && t !== textViewName(n));
  if(also.length){
    const p = document.createElement('p');
    p.className = 'tv-also';
    p.textContent = 'Also: ' + also.join(' · ');
    li.appendChild(p);
  }
  /* Each line in, with the entry's word for its line and the connector's note.
     The parent it is listed under comes first, unlinked. */
  /* A split on the way is looked through: the line from it is the line
     from what went into it (lineageParentsOf). */
  const parents = lineageParentsOf(n);
  parents.forEach(p=>{
    const via = (n.parents || []).includes(p) ? p : (n.parents || []).find(q=> isSplitNode(nodes.get(q))) || p;
    const words = [n.edgeLabel, edgeStyleFor(via, n.id).note]
      .map(t=> stripMarkup(t || '').replace(/\s+/g, ' ').trim()).filter(Boolean);
    if(p === under && !words.length) return;
    const line = document.createElement('p');
    line.className = 'tv-from';
    if(p === under){
      line.textContent = words.join(' — ');
    } else {
      line.appendChild(document.createTextNode('Also from '));
      line.appendChild(textViewEntryLink(nodes.get(p)));
      if(words.length) line.appendChild(document.createTextNode(' — ' + words.join(' — ')));
    }
    li.appendChild(line);
  });
  const note = stripMarkup(n.note || '').trim();
  if(note){
    const p = document.createElement('p');
    p.className = 'tv-note';
    p.textContent = note;
    li.appendChild(p);
  }
  /* A link to another entry of this chart is a name like the others, and
     opens that entry here rather than the page again in a new tab. */
  const inside = n.link ? entryLinkTarget(n.link) : null;
  const href = n.link && !inside ? safeUrl(n.link) : null;
  if(inside){
    const p = document.createElement('p');
    p.className = 'tv-link';
    p.appendChild(document.createTextNode('See '));
    p.appendChild(textViewEntryLink(nodes.get(inside.id)));
    li.appendChild(p);
  } else if(href){
    const p = document.createElement('p');
    p.className = 'tv-link';
    const a = document.createElement('a');
    a.href = href; a.target = '_blank'; a.rel = 'noopener';
    a.textContent = n.link;
    p.appendChild(a);
    li.appendChild(p);
  }
  drawn.add(n.id);
  const kids = lineageChildrenOf(n).map(id=> nodes.get(id))
    .filter(c=> textViewListed(c) && !drawn.has(c.id) && lineageParentsOf(c)[0] === n.id);
  if(kids.length){
    const ul = document.createElement('ul');
    ul.className = 'tv-list';
    kids.forEach(c=> ul.appendChild(textViewItem(c, n.id, drawn)));
    li.appendChild(ul);
  }
  return li;
}
function buildTextView(){
  textViewStale = false;
  const listed = Array.from(nodes.values()).filter(textViewListed);
  const drawn = new Set();
  const ul = document.createElement('ul');
  ul.className = 'tv-list tv-root';
  /* Roots are entries with no parent; whatever a loop leaves unreached follows,
     so nothing is left out. */
  listed.filter(n=> !lineageParentsOf(n).length)
        .forEach(n=> ul.appendChild(textViewItem(n, null, drawn)));
  listed.filter(n=> !drawn.has(n.id))
        .forEach(n=>{ if(!drawn.has(n.id)) ul.appendChild(textViewItem(n, null, drawn)); });
  const count = document.createElement('p');
  count.className = 'tv-count';
  count.textContent = listed.length === 1 ? 'One entry.' : listed.length + ' entries.';
  textViewBody.replaceChildren(count, ul);
}
/* Called by rebuildChart on every edit — which can be before this part
   has run, so it asks the document rather than the consts above. */
function textViewChanged(){
  textViewStale = true;
  const box = document.getElementById('textViewOverlay');
  if(box && box.classList.contains('open')) buildTextView();
}

function openTextView(){
  closeToolbarMenus('textViewOverlay');
  if(textViewStale) buildTextView();
  textViewOverlay.classList.add('open');
  textViewToggle.setAttribute('aria-expanded', 'true');
  document.getElementById('textViewClose').focus();
}
function closeTextView(){
  if(!textViewOverlay.classList.contains('open')) return;
  textViewOverlay.classList.remove('open');
  textViewToggle.setAttribute('aria-expanded', 'false');
}
textViewToggle.onclick = ()=> textViewOverlay.classList.contains('open') ? closeTextView() : openTextView();
/* Its button is inside About, which shut as the text opened, so the focus
   goes back to About's own button in the bar: the way the reader came. */
document.getElementById('textViewClose').onclick = ()=>{ closeTextView(); document.getElementById('aboutToggle').focus(); };
textViewOverlay.addEventListener('click', e=>{
  if(e.target === textViewOverlay){ closeTextView(); return; }
  /* A name opens its entry on the chart and its panel. The href serves
     non-running readers and new tabs. */
  const a = e.target.closest && e.target.closest('a.tv-name');
  if(!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
  e.preventDefault();
  if(!nodes.has(a.dataset.id)) return;
  closeTextView();
  openEntryOn(a.dataset.id, null);
  const title = document.getElementById('detailTitle');
  if(title) title.focus({preventScroll:true});
});
/* Escape closes it (TOOLBAR_SURFACES); its button is told here. */
new MutationObserver(()=>{
  if(!textViewOverlay.classList.contains('open')) textViewToggle.setAttribute('aria-expanded', 'false');
}).observe(textViewOverlay, {attributes:true, attributeFilter:['class']});
document.getElementById('skipToText').addEventListener('click', e=>{
  e.preventDefault();
  openTextView();
});

/* Connectors, notes and scenery are said in the text, so they are hidden from
   readers on the drawing. */
['bgLayer', 'edgeLayer', 'leaderHitLayer', 'arrowLayer', 'bendLayer', 'guideLayer', 'leaderPickLayer']
  .forEach(id=>{ const g = document.getElementById(id); if(g) g.setAttribute('aria-hidden', 'true'); });
setTimeout(()=>{ if(textViewStale) buildTextView(); }, 0);
