/* Writing the legend, tags and categories: owner and editors only, so lazy on
   the site. */
function openKeyIconMenu(btn, key){
  closeKeyIconMenu();
  const menu = document.createElement('div');
  menu.className = 'key-icon-menu';
  const item = (label, fn)=>{
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'key-icon-item';
    b.textContent = label;
    b.addEventListener('click', ev=>{ ev.stopPropagation(); closeKeyIconMenu(); fn(); });
    menu.appendChild(b);
    return b;
  };
  item('Upload a picture\u2026', ()=>{ keyIconFor = key; keyIconFile.click(); });
  if(STICKERS.length){
    const head = document.createElement('div');
    head.className = 'key-icon-head';
    head.textContent = 'Or a sticker';
    menu.appendChild(head);
    const grid = document.createElement('div');
    grid.className = 'key-icon-stickers';
    STICKERS.forEach(st=>{
      const b = document.createElement('button');
      b.type = 'button';
      b.title = st.name || st.key;
      b.innerHTML = `<img src="${escapeHtml(shownSrc(st.src))}" alt="">`;
      b.addEventListener('click', ev=>{ ev.stopPropagation(); closeKeyIconMenu(); setKeyIcon(key, st.src); });
      grid.appendChild(b);
    });
    menu.appendChild(grid);
  }
  if(keyIconOf(key)) item(key.indexOf(':') > 0 ? 'Back to the program\u2019s drawing' : 'Back to the colour', ()=> setKeyIcon(key, null));
  document.body.appendChild(menu);
  const r = btn.getBoundingClientRect();
  menu.style.left = Math.max(8, Math.min(window.innerWidth - 200, r.left)) + 'px';
  menu.style.top = Math.min(window.innerHeight - menu.offsetHeight - 8, r.bottom + 4) + 'px';
  keyIconMenu = menu;
}
function buildNewTagRow(){
  const row = document.createElement('div');
  row.className = 'legend-item legend-item-new';
  row.innerHTML =
    `<div class="swatch" style="background:var(--accent)"></div>` +
    `<div class="name"><span class="tag-shape"><i class="tag-eye"></i>` +
    `<span class="tag-naming-text" contenteditable="plaintext-only" spellcheck="false"></span>` +
    `</span></div><div class="count">0</div>`;
  row.insertBefore(makeEyeButton(false, 'A new tag'), row.firstChild);
  const box = row.querySelector('.tag-naming-text');
  let done = false;
  const finish = (keep)=>{
    if(done) return;
    done = true;
    const typed = (box.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    pendingNewTag = false;
    if(keep && typed) createTag(typed);
    else buildSideTabs();
  };
  box.addEventListener('keydown', ev=>{
    ev.stopPropagation();
    if(ev.key === 'Enter'){ ev.preventDefault(); finish(true); }
    else if(ev.key === 'Escape'){ ev.preventDefault(); finish(false); }
  });
  /* A click elsewhere keeps what was typed, like Enter; only Escape cancels. */
  box.addEventListener('blur', ()=> finish(true));
  box.addEventListener('click', ev=> ev.stopPropagation());
  box.addEventListener('mousedown', ev=> ev.stopPropagation());
  return row;
}
function buildNewCategoryBlock(){
  const wrap = document.createElement('div');
  wrap.className = 'legend-group legend-group-new';
  const head = document.createElement('div');
  head.className = 'legend-group-head';
  head.innerHTML =
    `<span class="legend-group-name renaming" contenteditable="plaintext-only" spellcheck="false"></span>` +
    `<span class="legend-group-fold">\u25b8</span><span class="legend-group-count">0</span>`;
  head.insertBefore(makeEyeButton(false, 'A new category'), head.firstChild);
  const box = head.querySelector('.legend-group-name');
  let done = false;
  const finish = (keep)=>{
    if(done) return;
    done = true;
    const typed = (box.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    pendingNewCat = false;
    if(keep && typed) createCategory(typed);
    else buildSideTabs();
  };
  box.addEventListener('keydown', ev=>{
    ev.stopPropagation();
    if(ev.key === 'Enter'){ ev.preventDefault(); finish(true); }
    else if(ev.key === 'Escape'){ ev.preventDefault(); finish(false); }
  });
  box.addEventListener('blur', ()=> finish(true));
  box.addEventListener('click', ev=> ev.stopPropagation());
  box.addEventListener('mousedown', ev=> ev.stopPropagation());
  wrap.appendChild(head);
  return wrap;
}
function buildKeyAddMenu(){
  const menu = document.createElement('div');
  menu.className = 'key-add-menu';
  const shown = new Set(keyRows().marks.map(m=> m.key));
  const own = document.createElement('button');
  own.type = 'button';
  own.className = 'key-add-own';
  own.textContent = '+ A row of your own';
  own.addEventListener('click', ev=>{
    ev.stopPropagation();
    keyAddMenuOpen = false;
    const id = addOwnKeyRow();
    const box = keyList.querySelector(`.key-item[data-own="${id}"] .key-name-input`);
    if(box){ box.focus(); box.select(); }
  });
  menu.appendChild(own);
  let group = null;
  KEY_MARKS.filter(m=> !shown.has(m.key)).forEach(m=>{
    if(m.group !== group){
      group = m.group;
      const gh = document.createElement('div');
      gh.className = 'key-group';
      gh.textContent = group;
      menu.appendChild(gh);
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'key-add-mark';
    b.innerHTML = m.sample() + `<span>${escapeHtml(keyNameOf(m))}</span>`;
    b.addEventListener('click', ev=>{ ev.stopPropagation(); keyAddMenuOpen = false; showKeyMark(m.key); });
    menu.appendChild(b);
  });
  return menu;
}
/* A name typed where it stands (a tag's, a medium's, a field's), as a category
   heading is (startCategoryRename): Enter or leaving keeps it, Escape restores.
   `onDone` is handed the result. */
function renameInPlace(el, value, onDone, max){
  if(!el || el.isContentEditable) return;
  el.contentEditable = 'plaintext-only';
  el.spellcheck = false;
  el.classList.add('renaming');
  el.textContent = value || '';
  focusNaming(el);
  let done = false;
  const finish = keep=>{
    if(done) return;
    done = true;
    const typed = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, max || 60);
    el.contentEditable = 'false';
    el.classList.remove('renaming');
    el.removeEventListener('keydown', onKey);
    el.removeEventListener('blur', onBlur);
    onDone(keep && typed !== (value || '') ? typed : null);
  };
  function onKey(ev){
    ev.stopPropagation();
    if(ev.key === 'Enter'){ ev.preventDefault(); finish(true); }
    else if(ev.key === 'Escape'){ ev.preventDefault(); finish(false); }
  }
  function onBlur(){ finish(true); }
  el.addEventListener('keydown', onKey);
  el.addEventListener('blur', onBlur);
  /* Pressing inside the name being typed moves the caret; it does not
     pick the row up, fold it, or open it. */
  ['mousedown', 'click', 'dblclick'].forEach(t=> el.addEventListener(t, ev=>{ if(el.isContentEditable) ev.stopPropagation(); }));
}
/* A still picture is drawn into the room it will stand in, at three times
   its size; a moving one is kept whole, as a sticker is, so it moves. */
function keyIconFromFile(file){
  return fileMoves(file).then(moving=> new Promise((resolve, reject)=>{
    if(moving && file.size > STICKER_GIF_LIMIT){
      reject(new Error(`"${file.name}" is too big to move in the legend — under ${Math.round(STICKER_GIF_LIMIT / 1024)} KB, please.`));
      return;
    }
    const reader = new FileReader();
    reader.onerror = ()=> reject(new Error(`could not read "${file.name}".`));
    reader.onload = ()=>{
      if(moving){ resolve(reader.result); return; }
      const img = new Image();
      img.onerror = ()=> reject(new Error(`"${file.name}" is not an image this browser can read.`));
      img.onload = ()=>{
        const k = Math.min(KEY_ICON_W / img.width, KEY_ICON_H / img.height, 1);
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * k));
        c.height = Math.max(1, Math.round(img.height * k));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/png'));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }));
}
function setKeyMeaning(key, text){
  const mark = KEY_MARKS.find(m=> m.key === key);
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  const now = SETTINGS.legend && typeof SETTINGS.legend[key] === 'string' ? SETTINGS.legend[key] : null;
  /* Stored only where it differs from what the program says. */
  const want = (mark && t === (mark.meaning || '')) ? null : t;
  if(want === now) return;
  applyEdit(()=>{
    const next = Object.assign({}, SETTINGS.legend || {});
    if(want === null) delete next[key]; else next[key] = want;
    if(Object.keys(next).length) SETTINGS.legend = next; else delete SETTINGS.legend;
  });
}
/* Every legend change is one step of undo, and empties are not stored:
   a chart whose author never touched the legend writes what it always did. */
function editLegend(change){
  if(readOnlyView) return;
  applyEdit(()=>{
    const next = {
      legendNames: Object.assign({}, legendSetting('legendNames', {})),
      legendHidden: legendSetting('legendHidden', []).slice(),
      legendAdded: legendSetting('legendAdded', []).slice(),
      legendOwn: legendSetting('legendOwn', []).map(o=> Object.assign({}, o)),
    };
    change(next);
    const empty = v=> Array.isArray(v) ? !v.length : !Object.keys(v).length;
    Object.keys(next).forEach(k=>{ if(empty(next[k])) delete SETTINGS[k]; else SETTINGS[k] = next[k]; });
  });
}
/* One of a ground's two colours, the same way; emptied, it gives that ink
   back to the program. */
function openGroundColorBox(sq, key, slot){
  const row = sq.closest('.legend-item');
  if(!row || row.querySelector('.hex-box')) return;
  openHexBox(sq, {value: groundColorSet(key, slot) || '', placeholder: GROUND_COLOR_DEFAULTS[key][slot],
    swatch: GROUND_COLOR_DEFAULTS[key][slot],
    onCommit: v=>{ if(v !== groundColorSet(key, slot)) applyEdit(()=> setGroundColorIn(key, slot, v)); }});
}
function editOwnKeyRow(id, field, value){
  const row = legendSetting('legendOwn', []).find(r=> r.id === id);
  if(!row) return;
  let v = String(value || '');
  if(field !== 'color') v = v.replace(/\s+/g, ' ').trim();
  if(field === 'color' && !HEX_RE.test(v)) return;
  if((row[field] || '') === v) return;
  editLegend(o=>{ const r = o.legendOwn.find(x=> x.id === id); if(r) r[field] = v; });
}
function setKeyName(key, text){
  const mark = KEY_MARKS.find(m=> m.key === key);
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  const want = (!t || (mark && t === mark.name)) ? null : t;
  const now = legendSetting('legendNames', {})[key] || null;
  if(want === now) return;
  editLegend(o=>{ if(want === null) delete o.legendNames[key]; else o.legendNames[key] = want; });
}
function setKeyIcon(key, src){
  const now = keyIconOf(key);
  if((now || null) === (src || null)) return;
  if(readOnlyView) return;
  applyEdit(()=>{
    const next = Object.assign({}, legendSetting('legendIcons', {}));
    if(src) next[key] = src; else delete next[key];
    if(Object.keys(next).length) SETTINGS.legendIcons = next; else delete SETTINGS.legendIcons;
  });
}
function startNewCategoryEntry(){
  if(readOnlyView) return;
  pendingNewTag = false;
  pendingNewCat = true;
  /* Named on the Tags tab, so the tab is open: a box in a shut drawer
     cannot take the caret. */
  setSideTab(document.getElementById('tagsPanel'), true);
  buildSideTabs();
  focusNaming(document.querySelector('.legend-group-new .legend-group-name'));
}
function startNewTagEntry(){
  if(readOnlyView) return;
  pendingNewCat = false;
  pendingNewTag = true;
  /* Named on the Tags tab, so the tab is open: a box in a shut drawer
     cannot take the caret. */
  setSideTab(document.getElementById('tagsPanel'), true);
  buildSideTabs();
  focusNaming(document.querySelector('#legendLoose .tag-naming-text'));
}
// Puts a tag in a category, taking it out of whichever one held it before.
// '' or UNGROUPED means "no category".
function assignTagCategory(tag, catName){
  TAG_CATS.forEach(c=>{ const i = c.tags.indexOf(tag); if(i >= 0) c.tags.splice(i, 1); });
  if(!catName || catName === UNGROUPED){ looseBin(true).tags.push(tag); return; }
  const cat = TAG_CATS.find(c=> c.name === catName);
  if(cat) cat.tags.push(tag);
  else looseBin(true).tags.push(tag);
}
/* A tag's colour, typed where its square was (openHexBox). Enter or leaving
   keeps it, Escape restores, empty removes it. */
function openTagColorBox(row, tag){
  const sw = row.querySelector('.swatch');
  if(!sw || row.querySelector('.hex-box')) return;
  openHexBox(sw, {value: tagColorOf(tag) || '', placeholder: DEFAULT_NODE_COLOR, swatch: DEFAULT_NODE_COLOR,
    onCommit: v=>{ if(v !== tagColorOf(tag)) applyEdit(()=> setTagColorIn(tag, v)); }});
}
/* The pictures the legend wears, for My files. */
function legendIconFiles(){
  const icons = legendSetting('legendIcons', {});
  return Object.keys(icons || {}).filter(k=> keyIconOf(k)).map(k=>{
    const mark = KEY_MARKS.find(m=> m.key === k);
    const own = legendSetting('legendOwn', []).find(r=> r.id === k);
    return {src: icons[k], name: 'Legend: ' + (mark ? keyNameOf(mark) : own ? own.name : k)};
  });
}

/* The legend's own rows and colours, edited. */
function addOwnKeyRow(){
  let id;
  const taken = new Set(legendSetting('legendOwn', []).map(r=> r.id));
  for(let i = 1; taken.has(id = 'own' + i); i++);
  editLegend(o=> o.legendOwn.push({id, name: 'New mark', meaning: '', color: '#20242b'}));
  return id;
}
function deleteOwnKeyRow(id){
  editLegend(o=>{ o.legendOwn = o.legendOwn.filter(r=> r.id !== id); });
  setKeyIcon(id, null);
}
/* Naming a thing where it stands: the same gesture the category headings
   already use, shared so the two cannot drift apart. */
function focusNaming(box){
  if(!box) return;
  box.focus({preventScroll:true});
  try{
    const sel = window.getSelection(), r = document.createRange();
    r.selectNodeContents(box);
    sel.removeAllRanges(); sel.addRange(r);
  }catch(e){}
}
/* Inside an edit: the map is replaced rather than changed in place, so the
   undo snapshot taken before still holds the old one. */
function setTagColorIn(tag, color){
  const next = Object.assign({}, SETTINGS.tagColors || {});
  if(color && !tagIsSpecial(tag)) next[tag] = color; else delete next[tag];
  if(Object.keys(next).length) SETTINGS.tagColors = next; else delete SETTINGS.tagColors;
}

// eslint-disable-next-line no-unused-vars
function categoryOf(tag){
  for(const c of realCategories()) if(c.tags.indexOf(tag) >= 0) return c.name;
  return UNGROUPED;
}
