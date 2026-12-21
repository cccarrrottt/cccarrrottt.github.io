/* ---- asking the user something
   window.prompt and window.confirm fail silently in a sandboxed frame without
   allow-modals, so dialogs are drawn in the page. */
const askOverlay = document.getElementById('askOverlay');
const askFieldsEl = document.getElementById('askFields');
let askResolve = null;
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
      // A field with `options` ([value, words] pairs) is a choice among them.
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
document.getElementById('askOk').onclick = ()=> closeAsk(readAskValues());
document.getElementById('askCancel').onclick = ()=> closeAsk(null);
askOverlay.addEventListener('click', ev=>{ if(ev.target === askOverlay) closeAsk(null); });
askOverlay.addEventListener('keydown', ev=>{
  // Enter accepts from a single-line field; a textarea keeps Enter for
  // newlines, which is the whole reason it is a textarea.
  if(ev.key === 'Enter' && ev.target.tagName !== 'TEXTAREA'){ ev.preventDefault(); closeAsk(readAskValues()); }
  if(ev.key === 'Escape'){ ev.preventDefault(); ev.stopPropagation(); closeAsk(null); }
});

/* ---- the references panel ---- */
/* References render into their own tab, beside the tags' and independent
   of it. `refsPanel` is that tab. */
const refsPanel = document.getElementById('refsPanel');
/* The references and the tags share one place to say they refused
   something — see setLegendStatus. */
function setRefsStatus(kind, msg){ setLegendStatus(kind, msg); }
function openRefsPanel(focusKey){
  /* A search that would hide the reference being asked for is cleared,
     or the panel opens on a list without the one row it was opened for. */
  if(focusKey) refFilterText = '';
  setSideTab(refsPanel, true);
  buildSideTabs();
  if(focusKey){
    const row = refsList.querySelector(`.ref-item[data-key="${cssEscape(focusKey)}"]`);
    if(row){
      row.scrollIntoView({block:'nearest'});
      // A brief highlight, not a selection: the reader is shown which entry.
      row.classList.add('flash');
      setTimeout(()=> row.classList.remove('flash'), 1400);
    } else {
      setRefsStatus('err', 'That mark points at a reference that no longer exists.');
    }
  }
}
function buildRefsInto(host){
  if(!REFS.length && !pendingNewRef){
    /* Set like the Tags tab's note, and says nothing a reader cannot do. */
    const empty = document.createElement('div');
    empty.className = 'legend-loose-hint';
    empty.innerHTML = readOnlyView ? 'No references yet.'
      : 'No references yet. Add one with <span class="inline-icon">' + REF_ADD_SVG +
        '</span>, then cite it with the <span class="inline-icon">' + REF_SVG + '</span> button on any text toolbar.';
    host.appendChild(empty);
    return;
  }
  if(refFilterText && !REFS.some(refMatchesFilter) && !pendingNewRef){
    const none = document.createElement('div');
    none.className = 'legend-empty';
    none.textContent = `No reference matches \u201c${refFilterText}\u201d.`;
    host.appendChild(none);
    return;
  }
  REFS.forEach((r, i)=>{
    if(!refMatchesFilter(r, i)) return;
    const row = document.createElement('div');
    row.className = 'ref-item';
    row.dataset.key = r.key;
    const used = refUsageCount(r.key);
    /* No heading: a reference is identified by its number. */
    const body = refBodyText(r);
    row.innerHTML =
      `<div class="ref-head"><span class="ref-num" style="color:${escapeHtml(refColor())};${refFaceCss()}">${refNumberText(i+1)}</span>` +
      `<span class="ref-detail">${escapeHtml(body) || '<em>empty</em>'}</span>` +
      `<span class="ref-uses" title="How many texts cite this">${used}</span></div>` +
      (r.url ? `<a class="ref-link" href="${escapeHtml(safeUrl(r.url) || '')}" target="_blank" rel="noopener">${escapeHtml(r.url)}</a>` : '');
    if(!readOnlyView){
      const tools = document.createElement('div');
      tools.className = 'ref-tools';
      const mk = (label, title, fn)=>{
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = label; b.title = title;
        b.addEventListener('click', ev=>{ ev.stopPropagation(); fn(); });
        return b;
      };
      tools.appendChild(mk('✎', 'Edit this reference', ()=> editRef(r.key)));
      /* A cited one is asked about by deleteRef itself, with what it cites. */
      tools.appendChild(mk('✕', 'Delete this reference', ()=> refUsageCount(r.key) ? deleteRef(r.key)
        : confirmThen('Delete this reference?', 'Nothing cites it.', ()=> deleteRef(r.key))));
      row.appendChild(tools);
      /* The number is the reference's place, changed by dragging the row. */
      row.classList.add('draggable-row');
      row.title = 'Drag above or below another reference to renumber';
      row.addEventListener('mousedown', ev=> beginListDrag(ev, 'ref', r.key, refNumberText(i+1)));
    }
    host.appendChild(row);
  });
  if(pendingNewRef) host.appendChild(buildNewRefRow(REFS.length + 1));
}
/* A reference is made where it will stand, like a tag: written into an empty
   row. */
let pendingNewRef = false;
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
/* What a reference says. An old heading is shown and folded into the text at
   the next edit. */
function refBodyText(r){
  if(!r) return '';
  const d = (r.detail || '').trim(), t = (r.title || '').trim();
  if(d && t && d.indexOf(t) < 0) return t + ' — ' + d;
  return d || t;
}
const REFUSED_LINK = 'That link was not saved: only http, https, mailto and ftp addresses are allowed.';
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


/* A click on a reference mark anywhere: one delegated listener on the canvas,
   in the capture phase so the entry's own handlers never see it. */
/* …and only marks that are in play: with an entry open, citations on other
   entries do not answer. */
function liveRefMark(ev){
  const mark = ev.target && ev.target.closest ? ev.target.closest('.ref-mark') : null;
  if(!mark) return null;
  const host = mark.closest ? mark.closest('.node') : null;
  if(selectedId && host && host.dataset.id !== selectedId) return null;
  return mark;
}
svg.addEventListener('mousedown', ev=>{
  const mark = liveRefMark(ev);
  if(!mark) return;
  ev.preventDefault(); ev.stopPropagation();
  openRefsPanel(mark.dataset.ref);
}, true);
/* The following click is stopped too, or it would select and open the entry
   underneath. */
svg.addEventListener('click', ev=>{
  if(!liveRefMark(ev)) return;
  ev.preventDefault(); ev.stopPropagation();
}, true);

/* Why a request in the panel did not happen: refusals are shown, since the
   panel has no running log. */
function setLegendStatus(kind, msg){
  if(kind !== 'err' || !msg) return;
  setSaveState('err', msg);
  saveStateTimer = setTimeout(refreshSaveUI, 4000);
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
buildSideTabs();
/* The citation colour, among the references. */
/* The chart's one citation colour, in the panel the citations live in. */
{
  const box = document.getElementById('refColorInput');
  const reset = document.getElementById('refColorReset');
  if(box){
    const sync = ()=>{
      box.value = refColor();
      box.classList.remove('bad');
      box.style.setProperty('--swatch', refColor());
      paintHexSquare(box);
    };
    squareForHexInput(box, {title: 'the colour every [n] mark is drawn in',
                            isDefault: ()=> refColor().toLowerCase() === DEFAULT_REF_COLOR});
    const commit = ()=>{
      const v = hexFieldValue(box.value);
      const ok = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(v);
      box.classList.toggle('bad', !ok);
      if(!ok) return;
      box.style.setProperty('--swatch', v);
      /* The default is the absence of the field, so typing the default back
         removes it. */
      applyEdit(()=>{
        if(v.toLowerCase() === DEFAULT_REF_COLOR) delete SETTINGS.refColor; else SETTINGS.refColor = v;
      });
      rebuildChart();
      buildSideTabs();
    };
    box.addEventListener('input', commit);
    box.addEventListener('click', ev=> ev.stopPropagation());
    if(reset) reset.addEventListener('click', ev=>{
      ev.stopPropagation();
      applyEdit(()=>{ delete SETTINGS.refColor; });
      sync(); rebuildChart(); buildSideTabs();
    });
    sync();
  }
  /* …and how its numbers are written. The default is the absence of the
     field, as the colour's is. */
  const style = document.getElementById('refStyleSelect');
  if(style){
    style.value = refStyle();
    style.addEventListener('click', ev=> ev.stopPropagation());
    style.addEventListener('change', ()=>{
      const v = REF_STYLES.includes(style.value) ? style.value : 'square';
      applyEdit(()=>{ if(v === 'square') delete SETTINGS.refStyle; else SETTINGS.refStyle = v; });
      rebuildChart();
      buildSideTabs();
    });
  }
  /* …and in bold or italic, each a key that stays down. */
  [['refBoldToggle', 'refBold', refBold], ['refItalicToggle', 'refItalic', refItalic]].forEach(([id, key, on])=>{
    const b = document.getElementById(id);
    if(!b) return;
    b.setAttribute('aria-pressed', on() ? 'true' : 'false');
    b.addEventListener('click', ev=>{
      ev.stopPropagation();
      const next = !on();
      applyEdit(()=>{ if(next) SETTINGS[key] = true; else delete SETTINGS[key]; });
      b.setAttribute('aria-pressed', next ? 'true' : 'false');
      rebuildChart();
      buildSideTabs();
    });
  });
}

function nodeHidden(n){
  if(isArrayNode(n)) return arrayHidden(n);
  /* One hidden tag is enough to hide an entry. */
  if(n.mediaType && hiddenMediaKinds.has(n.mediaType)) return true;
  // Held back from a reader until a scenario shows it (47-scenarios.js).
  if(scenarioHeld(n)) return true;
  return effectiveTags(n).some(t=> hiddenTags.has(t));
}
