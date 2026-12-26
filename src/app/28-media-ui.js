/* Figures in a comment: the button is on the comment's own toolbar only, since
   a label is SVG text. */
const MEDIA_IMG_MAX = 760;               // px, the widest a stored picture is kept
/* How wide a re-encoded clip is kept, and the floor below which shrinking
   it further buys a file nobody wants to watch. */
const MEDIA_VIDEO_MAX_W = 640;
const MEDIA_VIDEO_MIN_BPS = 140e3;
const MEDIA_VIDEO_MAX_BPS = 2.4e6;
/* How big the published page may get, checked when the file is chosen rather
   than at Save. */
const PUBLISH_BUDGET = 13.5 * 1024 * 1024;
function publishedBytesWith(extra){
  const base = (typeof PRISTINE_HTML === 'string' && PRISTINE_HTML) ? PRISTINE_HTML.length : 0;
  return base + (extra || 0);
}
const mediaPicker = document.getElementById('mediaPicker');
const mediaPickerGrid = document.getElementById('mediaPickerGrid');
const mediaPickerStatus = document.getElementById('mediaPickerStatus');
const mediaFile = document.getElementById('mediaFile');
const mediaLinkInput = document.getElementById('mediaLinkInput');
let mediaPickerTarget = null;            // the rich surface a pick lands in

function setMediaStatus(kind, msg){
  if(!mediaPickerStatus) return;
  mediaPickerStatus.className = 'media-picker-status ' + (kind || '');
  mediaPickerStatus.textContent = msg || '';
}
function closeMediaPicker(){
  if(mediaPicker) mediaPicker.classList.remove('open');
  mediaPickerTarget = null;
}
function openMediaPicker(btn, surface){
  mediaPickerTarget = surface;
  renderMediaPicker();
  setMediaStatus('', '');
  mediaPicker.classList.add('open');
  const r = btn.getBoundingClientRect();
  const pr = mediaPicker.getBoundingClientRect();
  let left = Math.min(r.left, window.innerWidth - pr.width - 10);
  let top = r.bottom + 6;
  if(top + pr.height > window.innerHeight - 10) top = Math.max(10, r.top - pr.height - 6);
  mediaPicker.style.left = Math.max(10, left) + 'px';
  mediaPicker.style.top = top + 'px';
}
/* Everything already in the chart, so the same still can be dropped into a
   second comment without being carried a second time. */
function renderMediaPicker(){
  mediaPickerGrid.innerHTML = '';
  if(!MEDIA.length){
    const p = document.createElement('div');
    p.className = 'sticker-picker-empty';
    p.textContent = 'No figures in this chart yet.';
    mediaPickerGrid.appendChild(p);
    return;
  }
  MEDIA.forEach(m=>{
    const b = document.createElement('button');
    b.type = 'button'; b.title = m.name || m.key;
    b.className = 'media-pick';
    if(m.kind === 'video'){
      const v = document.createElement('video');
      v.src = shownSrc(m.src); v.muted = true; v.preload = 'metadata';
      b.appendChild(v);
      const tag = document.createElement('span');
      tag.className = 'media-pick-kind'; tag.textContent = '▶';
      b.appendChild(tag);
    } else {
      const img = document.createElement('img');
      img.src = shownSrc(m.src); img.alt = m.name || m.key;
      b.appendChild(img);
    }
    b.onclick = (ev)=>{ ev.stopPropagation(); insertMedia(m.key); };
    /* No × here: removing a file is My files' job. */
    mediaPickerGrid.appendChild(b);
  });
}
function applyMediaEdit(mutate){
  if(readOnlyView) return;
  pushUndo();
  mutate();
  rebuildMediaMap();
  rebuildChart();
  refreshSaveUI();
}
function insertMedia(key){
  const surface = mediaPickerTarget;
  closeMediaPicker();
  if(!surface) return;
  /* On a line of its own: a figure is a block in the prose. */
  insertIntoSurface(surface, `\n{{m:${key}}}\n`);
}
/* A still is redrawn at a sane width before it is stored. A page carrying
   a dozen four-megapixel photographs is a page nobody can open. */
function shrinkImageToDataUrl(file){
  return new Promise((resolve, reject)=>{
    const fr = new FileReader();
    fr.onerror = ()=> reject(new Error('could not read that file'));
    fr.onload = ()=>{
      const raw = String(fr.result);
      /* An animated GIF (or WebP, or PNG) cannot survive a canvas — only its first frame
         would — so it is kept exactly as it came, like a sticker. */
      if(/^data:image\/gif;/i.test(raw) || pictureMoves(raw)){ resolve(raw); return; }
      const img = new Image();
      img.onerror = ()=> reject(new Error('that file is not a picture this browser can read'));
      img.onload = ()=>{
        const scale = Math.min(1, MEDIA_IMG_MAX / Math.max(img.width || 1, 1));
        const w = Math.max(1, Math.round((img.width || 1) * scale));
        const h = Math.max(1, Math.round((img.height || 1) * scale));
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(c.toDataURL('image/png'));
      };
      img.src = raw;
    };
    fr.readAsDataURL(file);
  });
}
function readFileAsDataUrl(file){
  return new Promise((resolve, reject)=>{
    const fr = new FileReader();
    fr.onerror = ()=> reject(new Error('could not read that file'));
    fr.onload = ()=> resolve(String(fr.result));
    fr.readAsDataURL(file);
  });
}
/* Re-encoding a clip so the page still fits within its budget. */
function canReencodeVideo(){
  return typeof MediaRecorder !== 'undefined' &&
         typeof HTMLCanvasElement.prototype.captureStream === 'function';
}
function videoRecordType(){
  const want = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return want.find(t=> MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
}
function onceEvent(el, name){
  return new Promise((resolve, reject)=>{
    el.addEventListener(name, resolve, {once:true});
    el.addEventListener('error', ()=> reject(new Error('that video could not be read')), {once:true});
  });
}
async function reencodeVideoToFit(file, budgetBytes, onProgress){
  const type = videoRecordType();
  if(!canReencodeVideo() || !type) throw new Error('this browser cannot re-encode video');
  const url = URL.createObjectURL(file);
  try{
    const v = document.createElement('video');
    v.src = url; v.muted = true; v.playsInline = true; v.preload = 'auto';
    await onceEvent(v, 'loadedmetadata');
    const dur = Math.max(0.2, await videoDuration(v));
    /* The budget is in base64 characters (a third over the bytes); a little is
       held back for container and sound. */
    const rawBudget = Math.floor(budgetBytes * 3 / 4);
    const bits = Math.floor(rawBudget * 8 / dur) - 64e3;
    if(bits < MEDIA_VIDEO_MIN_BPS){
      throw new Error(`even re-encoded, ${Math.round(dur)} seconds of video will not fit in ` +
        `what is left of the page. Paste a link to it instead`);
    }
    const videoBits = Math.min(MEDIA_VIDEO_MAX_BPS, bits);
    const scale = Math.min(1, MEDIA_VIDEO_MAX_W / Math.max(1, v.videoWidth || MEDIA_VIDEO_MAX_W));
    const w = Math.max(2, Math.round((v.videoWidth || 640) * scale / 2) * 2);
    const h = Math.max(2, Math.round((v.videoHeight || 360) * scale / 2) * 2);
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    const stream = canvas.captureStream(24);
    /* The sound comes off the source element; muting only silences this page's
       speakers. */
    try{
      const from = v.captureStream ? v.captureStream() : (v.mozCaptureStream ? v.mozCaptureStream() : null);
      if(from) from.getAudioTracks().forEach(t=> stream.addTrack(t));
    }catch(e){ /* a clip with no sound, or a browser that will not share it */ }
    const rec = new MediaRecorder(stream, {mimeType:type, videoBitsPerSecond: videoBits,
                                           audioBitsPerSecond: 48000});
    const chunks = [];
    let written = 0, overran = false;
    /* The recorder may overshoot, so it stops at the line and says so. */
    const cap = Math.floor(budgetBytes * 3 / 4);
    rec.ondataavailable = e=>{
      if(!e.data || !e.data.size) return;
      chunks.push(e.data); written += e.data.size;
      if(written > cap && rec.state === 'recording'){ overran = true; rec.stop(); }
    };
    const stopped = new Promise(r=> rec.onstop = r);
    rec.start(500);
    await v.play();
    let frame = 0;
    const draw = ()=>{
      try{ ctx.drawImage(v, 0, 0, w, h); }catch(e){}
      if(onProgress) onProgress(Math.min(1, (v.currentTime || 0) / dur));
      frame = requestAnimationFrame(draw);
    };
    draw();
    await Promise.race([onceEvent(v, 'ended'), stopped]);
    cancelAnimationFrame(frame);
    try{ v.pause(); }catch(e){}
    if(rec.state === 'recording') rec.stop();
    await stopped;
    /* The container type without codecs: a data: URL is split at its first
       comma. */
    const out = new Blob(chunks, {type: (type.split(';')[0] || 'video/webm')});
    out.truncated = overran;
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}
/* How long a clip is when its header does not say: seeking past the end forces
   the element to find out. */
function videoDuration(v){
  if(Number.isFinite(v.duration) && v.duration > 0) return Promise.resolve(v.duration);
  return new Promise(resolve=>{
    let done = false;
    const finish = (d)=>{
      if(done) return;
      done = true;
      v.removeEventListener('timeupdate', onTime);
      v.removeEventListener('durationchange', onDur);
      try{ v.currentTime = 0; }catch(e){}
      resolve(Number.isFinite(d) && d > 0 ? d : 0);
    };
    const onDur = ()=>{ if(Number.isFinite(v.duration) && v.duration > 0) finish(v.duration); };
    const onTime = ()=>{
      if(Number.isFinite(v.duration) && v.duration > 0){ finish(v.duration); return; }
      /* Still unknown: walk further out rather than sitting at a time the
         decoder has already refused. */
      try{ v.currentTime = (v.currentTime || 0) + 1e5; }catch(e){ finish(0); }
    };
    v.addEventListener('durationchange', onDur);
    v.addEventListener('timeupdate', onTime);
    try{ v.currentTime = 1e101; }catch(e){ finish(0); }
    setTimeout(()=> finish(v.duration), 4000);
  });
}
function blobToDataUrl(blob){
  return new Promise((resolve, reject)=>{
    const fr = new FileReader();
    fr.onerror = ()=> reject(new Error('could not read the re-encoded clip'));
    fr.onload = ()=> resolve(String(fr.result));
    fr.readAsDataURL(blob);
  });
}
async function addMediaFromFile(file){
  const isVideo = /^video\//i.test(file.type);
  const room = PUBLISH_BUDGET - publishedBytesWith(0);
  let src;
  try{
    if(!isVideo){
      src = await shrinkImageToDataUrl(file);
    } else {
      /* A base64 character per byte and a third again: what the file would
         cost the page as it stands. */
      const wouldCost = Math.ceil(file.size * 4 / 3);
      if(wouldCost <= room){
        src = await readFileAsDataUrl(file);
      } else if(!canReencodeVideo()){
        setMediaStatus('err', `that clip is ${(file.size/1048576).toFixed(1)} MB and there is room for about ` +
          `${(room*3/4/1048576).toFixed(1)} MB. Paste a link to it instead.`);
        return;
      } else {
        setMediaStatus('', `Re-encoding to fit \u2014 this plays the clip through, so it takes as long as the clip lasts\u2026`);
        const blob = await reencodeVideoToFit(file, room * 0.92,
          f=> setMediaStatus('', `Re-encoding to fit \u2014 ${Math.round(f*100)}%\u2026`));
        src = await blobToDataUrl(blob);
        setMediaStatus(blob.truncated ? 'err' : 'ok',
          blob.truncated
            ? `Only the first part fitted (${(blob.size/1048576).toFixed(1)} MB). Paste a link for the whole clip.`
            : `Re-encoded to ${(blob.size/1048576).toFixed(1)} MB.`);
      }
    }
  }catch(e){
    setMediaStatus('err', e && e.message ? e.message : 'could not read that file');
    return;
  }
  if(!mediaSrcOk(src)){ setMediaStatus('err', 'that file is not a picture or a video.'); return; }
  /* …and the page still has to be publishable with it in. A re-encode aims
     at the budget rather than guaranteeing it, so the last word is here. */
  if(publishedBytesWith(src.length) > PUBLISH_BUDGET){
    setMediaStatus('err', `that would take the chart past what can be published (about ` +
      `${(publishedBytesWith(src.length)/1048576).toFixed(1)} MB). Paste a link to it instead.`);
    return;
  }
  const name = (file.name || '').replace(/\.[a-z0-9]+$/i, '').slice(0, 40) || (isVideo ? 'clip' : 'figure');
  const key = uniqueMediaKey(name);
  applyMediaEdit(()=> MEDIA.push({key, name, kind: isVideo ? 'video' : 'image', src}));
  const surface = mediaPickerTarget;
  renderMediaPicker();
  if(surface){ mediaPickerTarget = surface; insertMedia(key); }
  else setMediaStatus('ok', 'Added.');
}
if(mediaFile) mediaFile.addEventListener('change', async ()=>{
  const f = (mediaFile.files || [])[0];
  mediaFile.value = '';
  if(f) await addMediaFromFile(f);
});
{
  const fileBtn = document.getElementById('mediaPickerFile');
  if(fileBtn) fileBtn.onclick = (ev)=>{ ev.stopPropagation(); mediaFile.click(); };
  const linkBtn = document.getElementById('mediaLinkAdd');
  const addLink = ()=>{
    const url = (mediaLinkInput.value || '').trim();
    if(!url) return;
    if(!mediaSrcOk(url)){ setMediaStatus('err', 'that link is not an http(s) address.'); return; }
    /* Picture or video, guessed from the address. */
    /* A clip on YouTube and the like is kept as the address of that site's
       player for it, and drawn in a frame. */
    const emb = videoEmbedOf(url);
    const kind = emb ? 'embed' : /\.(mp4|webm|ogv|ogg|mov|m4v)(\?|#|$)/i.test(url) ? 'video' : 'image';
    const name = emb ? emb.site : (url.split(/[\/?#]/).filter(Boolean).pop() || 'figure').slice(0, 40);
    const key = uniqueMediaKey(name);
    applyMediaEdit(()=> MEDIA.push({key, name, kind, src: emb ? emb.src : safeUrl(url)}));
    mediaLinkInput.value = '';
    const surface = mediaPickerTarget;
    renderMediaPicker();
    if(surface){ mediaPickerTarget = surface; insertMedia(key); }
  };
  if(linkBtn) linkBtn.onclick = (ev)=>{ ev.stopPropagation(); addLink(); };
  if(mediaLinkInput) mediaLinkInput.addEventListener('keydown', ev=>{
    if(ev.key === 'Enter'){ ev.preventDefault(); addLink(); }
  });
}
if(mediaPicker){
  mediaPicker.addEventListener('click', ev=> ev.stopPropagation());
  document.addEventListener('mousedown', ev=>{
    if(!mediaPicker.classList.contains('open')) return;
    if(mediaPicker.contains(ev.target) || (ev.target.closest && ev.target.closest('.tb-media-btn'))) return;
    closeMediaPicker();
  });
}
/* Only the fields that are rendered as a DOCUMENT get the button. */
const MEDIA_FIELDS = new Set(['detailNoteInput']);
function addMediaButton(bar){
  if(bar.querySelector('.tb-media-btn')) return;
  const target = bar.querySelector('[data-wrap-target]');
  if(!target || !MEDIA_FIELDS.has(target.dataset.wrapTarget)) return;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'tb-media-btn';
  /* The Media panel's own mark. */
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="15" rx="1.5"/><path d="M7 4.5v15M17 4.5v15M3 9.5h4M3 14.5h4M17 9.5h4M17 14.5h4"/></svg>';
  btn.title = 'Place a picture or a video in this comment';
  btn.addEventListener('click', ev=>{
    ev.stopPropagation();
    if(mediaPicker.classList.contains('open')){ closeMediaPicker(); return; }
    const surface = surfaceForToolbar(bar);
    if(surface) openMediaPicker(btn, surface);
  });
  bar.appendChild(btn);
}
function wireStickerButtons(){
  document.querySelectorAll('.mini-toolbar').forEach(bar=>{
    addFontButton(bar); addLineButtons(bar); addStickerButton(bar); addRefButton(bar);
    addMediaButton(bar);
    /* In a word processor's order: face and size, bold, italic, the two rules,
       then the rest. */
    const first = bar.querySelector('[data-wrap]');
    if(first) ['.tb-face-btn', '.tb-size-field', '.tb-size-reset'].forEach(q=>{
      const e = bar.querySelector(q);
      if(e) bar.insertBefore(e, first);
    });
    const italic = bar.querySelector('[data-wrap="italic"]');
    const lines = bar.querySelector('.tb-line-group');
    if(italic && lines) italic.after(lines);
  });
}
wireStickerButtons();

/* Choosing an entry's tags from those made on the Tags tab, not by typing, so
   no near-duplicates appear. */
function currentTagsIn(input){
  return input.value.split(',').map(t=> t.trim()).filter(Boolean);
}
function setTagsIn(input, list){
  input.value = list.join(', ');
  input.dispatchEvent(new Event('input', {bubbles:true}));
}
function paintTagChips(chipsEl, input){
  chipsEl.innerHTML = '';
  currentTagsIn(input).forEach(tag=>{
    const chip = document.createElement('span');
    chip.className = 'tag-chip tag-shape';
    if(tagIsSpecial(tag)) chip.classList.add('tag-shape-special');
    chip.insertAdjacentHTML('beforeend', tagEyeHtml(tagIsSpecial(tag)));
    chip.appendChild(document.createTextNode(tag));
    chip.title = tagIsSpecial(tag) ? SPECIAL_TAGS[tag] : '';
    const x = document.createElement('button');
    x.type = 'button'; x.textContent = '\u00d7'; x.title = `Remove "${tag}"`;
    x.addEventListener('click', ev=>{
      ev.stopPropagation();
      setTagsIn(input, currentTagsIn(input).filter(t=> t !== tag));
      paintTagChips(chipsEl, input);
    });
    chip.appendChild(x);
    chipsEl.appendChild(chip);
  });
}
/* Which tags this shape can wear. The two that draw scenery are refused
   to a portrait, where the scenery means nothing and does not fit. */
function tagsBarredFor(shape){
  return shape === 'ellipse' ? [HUB_TAG, LOCAL_TAG] : [];
}
function shapeOfTagForm(input){
  const sel = document.getElementById('editShapeInput');
  return sel ? sel.value : '';
}
function keepAllowedTags(list, shape){
  const barred = tagsBarredFor(shape);
  return barred.length ? list.filter(t=> barred.indexOf(t) < 0) : list;
}
function fillTagMenu(menu, input, chipsEl){
  menu.innerHTML = '';
  const barred = tagsBarredFor(shapeOfTagForm(input));
  const have = new Set(currentTagsIn(input));
  const groups = realCategories().map(c=> ({name:c.name, tags:c.tags.slice().sort((a,b)=> a.localeCompare(b))}));
  const claimed = new Set(); groups.forEach(g=> g.tags.forEach(t=> claimed.add(t)));
  /* Same bucket, same name as the panel's. Anything that acts is filed
     here whatever else claims it — see buildLegend. */
  const reserved = new Set(knownTags().filter(t=> tagIsSpecial(t)));
  groups.forEach(g=>{ g.tags = g.tags.filter(t=> !reserved.has(t)); });
  const loose = knownTags().filter(t=> !claimed.has(t) || reserved.has(t));
  if(loose.length) groups.push({name:'Special', tags:loose});

  let any = false;
  groups.forEach(g=>{
    const opts = g.tags.filter(t=> !have.has(t) && barred.indexOf(t) < 0);
    if(!opts.length) return;
    any = true;
    const head = document.createElement('div');
    head.className = 'tag-menu-head';
    head.textContent = g.name;
    menu.appendChild(head);
    opts.forEach(t=>{
      const b = document.createElement('button');
      b.type = 'button';
      /* A tag that acts wears its star in front, as on its label. */
      if(tagIsSpecial(t)){
        b.insertAdjacentHTML('beforeend', tagEyeHtml(true));
        b.title = SPECIAL_TAGS[t];
      }
      b.appendChild(document.createTextNode(t));
      b.addEventListener('click', ev=>{
        ev.stopPropagation();
        const list = currentTagsIn(input);
        if(list.indexOf(t) < 0) list.push(t);
        setTagsIn(input, list);
        paintTagChips(chipsEl, input);
        menu.hidden = true;
      });
      menu.appendChild(b);
    });
  });
  if(!any){
    const none = document.createElement('button');
    none.type = 'button'; none.className = 'tag-menu-empty';
    none.textContent = knownTags().length ? 'All tags already added' : 'No tags yet — make one on the Tags tab';
    none.addEventListener('click', ev=> ev.stopPropagation());
    menu.appendChild(none);
  }
}
function wireTagField(prefix, inputId){
  const input = document.getElementById(inputId);
  const chipsEl = document.getElementById(prefix + 'Chips');
  const addBtn = document.getElementById(prefix + 'Add');
  const menu = document.getElementById(prefix + 'Menu');
  if(!input || !chipsEl || !addBtn || !menu) return;
  addBtn.addEventListener('click', ev=>{
    ev.stopPropagation();
    if(!menu.hidden){ menu.hidden = true; return; }
    fillTagMenu(menu, input, chipsEl);
    menu.hidden = false;
  });
  menu.addEventListener('click', ev=> ev.stopPropagation());
  document.addEventListener('mousedown', ev=>{
    if(menu.hidden) return;
    if(menu.contains(ev.target) || ev.target === addBtn) return;
    menu.hidden = true;
  });
  // The value can also change from outside — opening a form, an undo.
  input.addEventListener('change', ()=> paintTagChips(chipsEl, input));
  paintTagChips(chipsEl, input);
  return ()=> paintTagChips(chipsEl, input);
}
const repaintEditTags = wireTagField('editTags', 'editTagsInput');

// The portrait field only means anything for a character bio, so it
// appears and disappears with that archetype.
const editBioCardField = document.getElementById('editBioCardField');
const editBioCardCheck = document.getElementById('editBioCardCheck');
const editImageField = document.getElementById('editImageField');
const editImageInput = document.getElementById('editImageInput');
/* A picture has no words, so the label field is shut. */
function syncLabelFieldForShape(select){
  const rec = richFields.get('nodeEditorText');
  /* Asked of the entry when no field is named: the form is refilled only as it
     opens. */
  const shape = select ? select.value
    : ((selectedId && nodes.get(selectedId) && nodes.get(selectedId).shape) || 'rect');
  const off = shape === 'image';
  if(rec){
    setEditable(rec.surface, off ? 'false' : 'true');
    rec.surface.classList.toggle('locked', off);
  }
  const field = document.querySelector('#nodeEditorText');
  const wrap = field ? field.closest('.editor-field') : null;
  if(wrap){
    wrap.classList.toggle('field-off', off);
    wrap.querySelectorAll('button, input, select').forEach(c=>{
      // The two hidden font controls this skipped went with the Label box.
      if(c.hidden) return;
      c.disabled = off;
    });
  }
}
const editPopCardField = document.getElementById('editPopCardField');
const editPopCardCheck = document.getElementById('editPopCardCheck');
const editPopText = document.getElementById('editPopText');
/* A portrait's card, or any box's pop-up card once asked for: kept open,
   and on which side. */
function syncBioCardField(select){
  if(!editBioCardField) return;
  const shape = (select && select.value) || 'rect';
  const portrait = shape === 'ellipse';
  const sel = selectedId != null ? nodes.get(selectedId) : null;
  const boxed = boxMayHaveCard(shape, sel && sel.figure);
  if(editPopCardField) editPopCardField.style.display = boxed ? '' : 'none';
  const pop = boxed && editPopCardCheck && editPopCardCheck.checked;
  if(editPopText) editPopText.style.display = pop ? '' : 'none';
  editBioCardField.style.display = (portrait || pop) ? '' : 'none';
}
if(editPopCardCheck) editPopCardCheck.addEventListener('change', ()=>{
  syncBioCardField(document.getElementById('editShapeInput'));
  if(editPopCardCheck.checked && editPopText) editPopText.focus();
});
/* The card's words are written in the drawer: a double press on the card
   comes here. */
function focusPopText(){
  if(!editPopText) return;
  requestAnimationFrame(()=>{ if(editPopText.offsetParent) editPopText.focus(); });
}
function syncImageFieldVisibility(select, field){
  // A portrait belongs to a character bio; a free-standing Image element
  // and a card both take their picture from the same field.
  const isCardHere = select === editShapeInput
    && typeof editCardCheck !== 'undefined' && editCardCheck.checked;
  const wantsImage = select.value === 'ellipse' || select.value === 'image' || isCardHere;
  field.style.display = wantsImage ? '' : 'none';
  /* Fit and crop concern a card's band only. */
  const opts = document.getElementById('editCardImageOpts');
  if(opts) opts.style.display = isCardHere ? '' : 'none';
}
// Reached through the DOM rather than the module-level const, which is
// declared further down the file than this block runs.
{
  const editShape = document.getElementById('editShapeInput');
  editShape.addEventListener('change', ()=>{
    syncCardFieldVisibility();
    syncBioCardField(editShape);
    syncImageFieldVisibility(editShape, editImageField);
    syncLabelFieldForShape(editShape);
    syncTextColorVisibility();
    syncColorFieldVisibility();
  });
}

/* The kinds of medium, edited. */
/* Every change is one edit of SETTINGS, undone as one. */
function editMediaTypes(fn){
  if(readOnlyView) return;
  applyEdit(()=>{
    const list = mediaTypesOf();
    fn(list);
    const clean = cleanMediaTypes(list);
    if(clean.length) SETTINGS.mediaTypes = clean; else delete SETTINGS.mediaTypes;
  });
  buildMediaTab();
}
function fillMediaTypeForm(n){
  const type = (n && n.mediaType) || '';
  const data = Object.assign({}, (n && n.mediaData) || {});
  editMediaState = {type, data, byKind: type ? {[type]: data} : {}};
  paintMediaTypeForm();
}
/* A kind's id, from its name where the name will make one. */
function newMediaTypeId(name){
  const base = String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const stem = /^[a-z]/.test(base) ? base.slice(0, 30) : 'kind' + (base ? '-' + base.slice(0, 24) : '');
  const taken = new Set(mediaTypesOf().map(t=> t.id));
  let id = stem, k = 2;
  while(taken.has(id)) id = stem + '-' + (k++);
  return id;
}
function nextFieldId(kind){
  let k = 1;
  const taken = new Set(kind.fields.map(f=> f.id));
  while(taken.has('f' + k)) k++;
  return 'f' + k;
}
/* A field added goes at the end of the line, after a comma; the words
   after the last fact stay after the last fact. */
function addMediaField(t, fid){
  const joins = joinsOf(t);
  t.fields.push({id: fid, label: ''});
  if(t.fields.length === 1) t.joins = [joins[0], ''];
  else { joins.splice(joins.length - 1, 0, ', '); t.joins = joins; }
}
/* A field taken out takes the words after it, or — the last one — the
   words before it, so the words round the whole line stay round it. */
function dropMediaField(t, fid){
  const i = t.fields.findIndex(x=> x.id === fid);
  if(i < 0) return;
  const joins = joinsOf(t);
  t.fields.splice(i, 1);
  if(!t.fields.length){ t.joins = [joins[0] + joins[joins.length - 1]]; return; }
  joins.splice(i < t.fields.length ? i + 1 : i, 1);
  t.joins = joins;
}
/* A name in the drawer, typed over at once: what a kind just made or a
   field just added wants first. */
function startMediaRename(t){ if(t && t._rename) t._rename(); }

/* The line as it will be drawn: each fact a chip carried along it, the words
   between typed over. */
function mediaLinePreview(kind){
  const wrap = document.createElement('div');
  wrap.className = 'media-written';
  const cap = document.createElement('div');
  cap.className = 'media-written-label';
  cap.textContent = 'Written as';
  wrap.appendChild(cap);
  const line = document.createElement('div');
  line.className = 'media-line';
  const joins = joinsOf(kind);
  const join = (i)=>{
    const j = document.createElement('span');
    j.className = 'media-join';
    j.dataset.at = String(i);
    j.textContent = joins[i];
    j.title = i === 0 ? 'Words before the first fact'
            : i === joins.length - 1 ? 'Words after the last fact'
            : 'Words between these two facts';
    if(!readOnlyView){
      j.contentEditable = 'plaintext-only';
      j.spellcheck = false;
      j.addEventListener('keydown', ev=>{
        if(ev.key === 'Enter'){ ev.preventDefault(); j.blur(); }
        else if(ev.key === 'Escape'){ ev.preventDefault(); j.textContent = joins[i]; j.blur(); }
        ev.stopPropagation();
      });
      j.addEventListener('blur', ()=>{
        const v = j.textContent.replace(/[\r\n]+/g, ' ').slice(0, 24);
        if(v === joins[i]) return;
        editMediaTypes(list=>{
          const t = list.find(x=> x.id === kind.id);
          if(!t) return;
          const js = joinsOf(t);
          js[i] = v;
          t.joins = js;
        });
      });
    }
    return j;
  };
  line.appendChild(join(0));
  kind.fields.forEach((f, k)=>{
    const chip = document.createElement('span');
    chip.className = 'media-chip' + (f.label ? '' : ' unnamed');
    chip.dataset.field = f.id;
    chip.dataset.kind = kind.id;
    chip.textContent = f.label || 'Field';
    if(!readOnlyView){
      chip.title = 'Drag to another place in the line';
      chip.addEventListener('mousedown', ev=> beginListDrag(ev, 'mediaField', kind.id + '\u0000' + f.id, f.label || 'Field'));
      chip.addEventListener('pointerdown', ev=>{ if(ev.pointerType !== 'mouse') beginListDrag(ev, 'mediaField', kind.id + '\u0000' + f.id, f.label || 'Field'); });
    }
    line.appendChild(chip);
    line.appendChild(join(k + 1));
  });
  wrap.appendChild(line);
  return wrap;
}
