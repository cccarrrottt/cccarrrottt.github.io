/* Making tags, categories and references: moved from 17-ask-refs.js out
   of a reader's program (8.12). Lazy on the site. */
/* A category is renamed on its heading: double click, type, Enter. */
function startCategoryRename(head, oldName){
  const el0 = head && head.querySelector('.legend-group-name');
  if(!el0 || el0.isContentEditable) return;
  el0.contentEditable = 'plaintext-only';
  el0.spellcheck = false;
  el0.classList.add('renaming');
  el0.textContent = oldName;
  el0.focus();
  try{
    const sel = window.getSelection(), r = document.createRange();
    r.selectNodeContents(el0);
    sel.removeAllRanges(); sel.addRange(r);
  }catch(e){}
  let done = false;
  const finish = (keep)=>{
    if(done) return;
    done = true;
    const typed = (el0.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    el0.contentEditable = 'false';
    el0.classList.remove('renaming');
    el0.removeEventListener('keydown', onKey);
    el0.removeEventListener('blur', onBlur);
    if(!keep || !typed || typed === oldName){ buildSideTabs(); return; }
    if(typed === UNGROUPED || realCategories().some(c=> c.name === typed)){
      setLegendStatus('err', `“${typed}” already exists.`);
      buildSideTabs();
      return;
    }
    applyEdit(()=>{ const c = TAG_CATS.find(c=> c.name === oldName); if(c) c.name = typed; });
    /* Folding is remembered by name, so it moves with the rename. */
    if(collapsedCats.has(oldName)){ collapsedCats.delete(oldName); collapsedCats.add(typed); }
    buildSideTabs();
  };
  function onKey(ev){
    ev.stopPropagation();
    if(ev.key === 'Enter'){ ev.preventDefault(); finish(true); }
    else if(ev.key === 'Escape'){ ev.preventDefault(); finish(false); }
  }
  function onBlur(){ finish(true); }
  el0.addEventListener('keydown', onKey);
  el0.addEventListener('blur', onBlur);
  // A click inside the name being typed is not a click on the heading.
  el0.addEventListener('click', ev=> ev.stopPropagation());
  el0.addEventListener('dblclick', ev=> ev.stopPropagation());
}
function buildNewRefRow(num){
  const row = document.createElement('div');
  row.className = 'ref-item ref-item-new';
  row.innerHTML =
    `<div class="ref-head"><span class="ref-num" style="color:${escapeHtml(refColor())};${refFaceCss()}">${refNumberText(num)}</span>` +
    `<span class="ref-detail ref-naming-text" contenteditable="plaintext-only" spellcheck="false"></span>` +
    `<span class="ref-uses">0</span></div>`;
  const box = row.querySelector('.ref-naming-text');
  let done = false;
  const finish = (keep)=>{
    if(done) return;
    done = true;
    const typed = (box.textContent || '').replace(/\s+/g, ' ').trim();
    pendingNewRef = false;
    if(keep && typed) createRef(typed);
    else buildSideTabs();
  };
  box.addEventListener('keydown', ev=>{
    ev.stopPropagation();
    if(ev.key === 'Enter'){ ev.preventDefault(); finish(true); }
    else if(ev.key === 'Escape'){ ev.preventDefault(); finish(false); }
  });
  // A click anywhere else keeps it, as Enter does; see buildNewTagRow.
  box.addEventListener('blur', ()=> finish(true));
  box.addEventListener('click', ev=> ev.stopPropagation());
  box.addEventListener('mousedown', ev=> ev.stopPropagation());
  return row;
}
function createTag(raw){
  const tag = (raw || '').trim();
  if(!tag) return;
  if(tag === UNTAGGED){ setLegendStatus('err', 'That name is reserved.'); return; }
  if(tagExists(tag)){ setLegendStatus('err', `“${tag}” already exists.`); return; }
  /* A new tag goes into the uncategorised bin, to be carried into a category
     later. */
  applyEdit(()=>{ looseBin(true).tags.push(tag); });
  buildSideTabs();
  setLegendStatus('ok', `Added “${tag}” — drag it onto a category to file it.`);
}
function removeCategory(name){
  /* Deleting a category keeps its tags; they drop back to Ungrouped. */
  applyEdit(()=>{
    const i = TAG_CATS.findIndex(c=> c.name === name);
    if(i < 0) return;
    const freed = TAG_CATS[i].tags.slice();
    TAG_CATS.splice(i, 1);
    // Its tags keep existing, so they have to keep having somewhere to be.
    if(freed.length) looseBin(true).tags.push(...freed);
  });
  buildSideTabs();
  setLegendStatus('ok', `Removed category “${name}”. Its tags are now uncategorised.`);
}
function createCategory(raw){
  const name = (raw || '').trim();
  if(!name) return;
  if(name === UNGROUPED){ setLegendStatus('err', 'That name is reserved.'); return; }
  if(realCategories().some(c=> c.name === name)){ setLegendStatus('err', `“${name}” already exists.`); return; }
  // First, where it was named: see buildSideTabs.
  applyEdit(()=> TAG_CATS.unshift({name, tags:[]}));
  buildSideTabs();
  setLegendStatus('ok', `Added category “${name}”.`);
}
