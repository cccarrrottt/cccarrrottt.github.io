/* The form a kind of medium is set up in: moved from 42-media-types.js
   out of a reader's program (8.12). Lazy on the site. */
/* The list is made afresh each time: the kinds are the chart's, and the
   drawer may have changed them since the panel was last filled. A kind
   the chart no longer has stays in the list, named so, while the card
   still holds it. */
function paintMediaTypeForm(){
  if(!editMediaTypeSelect || !editMediaFields) return;
  const kinds = mediaTypesOf();
  const kind = mediaTypeById(editMediaState.type);
  editMediaTypeSelect.innerHTML = '';
  const option = (value, label)=>{
    const o = document.createElement('option');
    o.value = value;
    o.textContent = label;
    editMediaTypeSelect.appendChild(o);
  };
  /* "None", not "None — typed by hand": the line under the list is
     there to be typed in, and an option naming it read as a mode of its
     own (the owner's list of 7.11). */
  option('', kinds.length ? 'None' : 'None — add kinds in the Media drawer');
  kinds.forEach(k=> option(k.id, k.name));
  if(editMediaState.type && !kind) option(editMediaState.type, 'Kind taken out');
  editMediaTypeSelect.value = editMediaState.type || '';
  editMediaTypeSelect.classList.toggle('none', !kind);
  editMediaFields.innerHTML = '';
  if(!kind) return;
  kind.fields.forEach(f=>{
    const row = document.createElement('label');
    row.className = 'media-fact';
    const cap = document.createElement('span');
    cap.textContent = f.label || 'Field';
    const i = document.createElement('input');
    i.type = 'text';
    i.dataset.field = f.id;
    i.value = editMediaState.data[f.id] || '';
    i.addEventListener('input', ()=>{
      if(i.value.trim()) editMediaState.data[f.id] = i.value; else delete editMediaState.data[f.id];
      queueNodeEditCommit();
    });
    i.addEventListener('blur', ()=> flushNodeEditCommit());
    row.appendChild(cap);
    row.appendChild(i);
    editMediaFields.appendChild(row);
  });
}
/* Into the entry's options, by commitNodeEdit: the kind and the facts of
   the fields it has; the facts of other kinds are not kept on the card. */
function mediaTypeOptsFromForm(opts, isCardNow){
  const kind = isCardNow ? mediaTypeById(editMediaState.type) : null;
  if(kind){
    opts.mediaType = kind.id;
    const data = {};
    kind.fields.forEach(f=>{ if(editMediaState.data[f.id]) data[f.id] = editMediaState.data[f.id]; });
    const clean = cleanMediaData(data);
    if(clean) opts.mediaData = clean; else delete opts.mediaData;
  } else if(isCardNow && editMediaState.type){
    /* A kind taken out of the chart: the card keeps what it had. */
  } else {
    delete opts.mediaType;
    delete opts.mediaData;
  }
}
/* A field carried to another place: the facts move, the words between
   them stay where they stand. */
function moveMediaField(kindId, fid, overFid, where){
  editMediaTypes(list=>{
    const t = list.find(x=> x.id === kindId);
    if(!t) return;
    const joins = joinsOf(t);
    const i = t.fields.findIndex(x=> x.id === fid);
    if(i < 0) return;
    const [it] = t.fields.splice(i, 1);
    const j = t.fields.findIndex(x=> x.id === overFid);
    if(j < 0){ t.fields.splice(i, 0, it); return; }
    t.fields.splice(where === 'after' ? j + 1 : j, 0, it);
    t.joins = joins;
  });
}
