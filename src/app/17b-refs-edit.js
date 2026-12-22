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

/* References and tags changed: editing only. */
async function refPrompt(existing, title){
  const got = await askFields(title, [
    {name:'detail', label:'Reference',        value: refBodyText(existing), multiline:true},
    {name:'url',    label:'Link (optional)',  value: existing ? existing.url : '',    placeholder:'https://…'}
  ]);
  if(!got) return null;
  const url = (got.url || '').trim();
  // title:'' on the way out — see refBodyText.
  /* An unsafe link is refused and the reference keeps the link it had; the
     refusal is shown. */
  if(url && !safeUrl(url)){
    return {title:'', detail:(got.detail||'').trim(),
            url: existing ? (existing.url || '') : '', refused: true};
  }
  return {title:'', detail:(got.detail||'').trim(), url};
}
function startNewRefEntry(){
  if(readOnlyView) return;
  pendingNewRef = true;
  // A search that would hide the new row is cleared, or it opens unseen.
  refFilterText = '';
  setSideTab(refsPanel, true);
  buildSideTabs();
  const box = refsList.querySelector('.ref-naming-text');
  if(box){
    box.closest('.ref-item').scrollIntoView({block:'nearest'});
    focusNaming(box);
  }
}
function createRef(detail){
  const key = uniqueRefKey(detail || 'ref');
  applyEdit(()=> REFS.push({key, title:'', detail, url:''}));
  buildSideTabs(); rebuildChart();
}
async function editRef(key){
  if(readOnlyView) return;
  const i = refIndex(key);
  if(i < 0) return;
  const got = await refPrompt(REFS[i], 'Edit reference');
  if(!got) return;
  const fields = Object.assign({}, got);
  delete fields.refused;
  applyEdit(()=> Object.assign(REFS[i], fields));
  buildSideTabs(); rebuildChart();
  // After the edit, which refreshes the status and would say over it.
  if(got.refused) setRefsStatus('err', REFUSED_LINK);
}
/* Moving a row changes its number, so every mark after it is renumbered and the
   whole chart redrawn. Marks store the key. */
function reorderRef(key, overKey, where){
  applyEdit(()=>{
    const i = refIndex(key);
    if(i < 0) return;
    const [it] = REFS.splice(i, 1);
    const j = REFS.findIndex(r=> r.key === overKey);
    if(j < 0){ REFS.splice(i, 0, it); return; }
    REFS.splice(where === 'after' ? j + 1 : j, 0, it);
  });
  buildSideTabs(); rebuildChart();
}
async function deleteRef(key){
  if(readOnlyView) return;
  const used = refUsageCount(key);
  if(used && !await askConfirm('Delete this reference?',
      `${used} ${used===1?'text cites':'texts cite'} it. Deleting removes those marks from the text as well.`)) return;
  applyEdit(()=>{
    const i = refIndex(key);
    if(i >= 0) REFS.splice(i, 1);
    /* The marks go too, rather than leave "[?]" behind. */
    workingNodes.forEach(t=>{
      t[1] = stripRefToken(t[1], key);
      t[4] = stripRefToken(t[4], key);
      const opts = t[6];
      if(opts && Array.isArray(opts.langTabs)){
        opts.langTabs.forEach(x=>{ if(x) x.text = stripRefToken(x.text, key); });
      }
    });
    EDGE_STYLES.forEach(e=>{ if(e && e.note) e.note = stripRefToken(e.note, key); });
    COMMENTS.forEach(c=>{ if(c && c.text) c.text = stripRefToken(c.text, key); });
    REFS.forEach(r=>{ r.detail = stripRefToken(r.detail, key); });
  });
  buildSideTabs(); rebuildChart();
  setRefsStatus('ok', 'Deleted.');
}
async function deleteTagEverywhere(tag, count){
  if(readOnlyView) return;
  if(!await askConfirm('Delete this tag?', count
      ? `It is on ${count} ${count===1?'entry':'entries'}, and will be removed from ${count===1?'it':'them'}.`
      : 'No entry carries it.')) return;
  applyEdit(()=>{
    TAG_CATS.forEach(c=>{ const i = c.tags.indexOf(tag); if(i >= 0) c.tags.splice(i, 1); });
    setTagColorIn(tag, null);
    workingNodes.forEach(t=>{
      const opts = t[6];
      if(!opts || !Array.isArray(opts.tags)) return;
      const i = opts.tags.indexOf(tag);
      if(i >= 0) opts.tags.splice(i, 1);
      if(!opts.tags.length) delete opts.tags;
    });
  });
  hiddenTags.delete(tag);
  buildSideTabs();
  setLegendStatus('ok', `Deleted “${tag}”.`);
}

/* The page's own dialog: what only the one editing is ever asked. */
function closeAsk(value){
  askOverlay.classList.remove('open');
  const done = askResolve; askResolve = null;
  if(done) done(value);
}
function askFields(title, fields, message){
  return new Promise(resolve=>{
    // A second dialog would orphan the first one's promise, so the one
    // already open is dismissed rather than stacked.
    if(askResolve) closeAsk(null);
    document.getElementById('askTitle').textContent = title;
    document.getElementById('askMessage').textContent = message || '';
    askFieldsEl.innerHTML = '';
    fields.forEach(f=>{
      const wrap = document.createElement('div');
      wrap.className = 'ask-field';
      const lab = document.createElement('label');
      lab.textContent = f.label;
      // `options`: [value, words] pairs.
      const input = document.createElement(f.options ? 'select' : f.multiline ? 'textarea' : 'input');
      if(f.options) f.options.forEach(([v, w])=>{ const o = document.createElement('option'); o.value = v; o.textContent = w; input.appendChild(o); });
      else if(!f.multiline) input.type = 'text';
      input.value = f.value || '';
      if(f.placeholder) input.placeholder = f.placeholder;
      if(f.maxLength) input.maxLength = f.maxLength;
      input.spellcheck = false;
      input.dataset.name = f.name;
      wrap.appendChild(lab); wrap.appendChild(input);
      askFieldsEl.appendChild(wrap);
    });
    askOverlay.classList.add('open');
    askResolve = resolve;
    /* Something in the dialog holds the keyboard, so Escape, Enter and Delete
       reach the dialog, not the chart. */
    const first = askFieldsEl.querySelector('input,textarea')
               || document.getElementById('askOk');
    if(first){ first.focus(); first.select && first.select(); }
  });
}
function askConfirm(title, message){
  return askFields(title, [], message).then(v=> v !== null);
}
/* Whatever a manager's ✕ removes is confirmed first; `act` runs on yes. */
function confirmThen(title, message, act){
  return askConfirm(title, message).then(yes=>{ if(yes) act(); return yes; });
}
function readAskValues(){
  const out = {};
  askFieldsEl.querySelectorAll('[data-name]').forEach(el=>{ out[el.dataset.name] = el.value; });
  return out;
}
