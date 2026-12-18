/* ---------------------------------------------------------------------
   The sticker library UI.

   Two halves: the full library (a tab of its own, where pictures are
   uploaded, renamed and removed) and the miniature picker that drops out
   of the ☺ button beside every text field, which is how a sticker
   actually gets into a sentence.

   A still picture is redrawn small before it is stored, the same way a
   portrait is. An animated GIF cannot survive that — a canvas keeps only
   the first frame — so a GIF is stored byte-for-byte and simply refused
   if it is too big to belong in a page.
   ------------------------------------------------------------------ */
const STICKER_MAX = 128;              // px, for still pictures

const stickerGrid = document.getElementById('stickerGrid');
const stickerFile = document.getElementById('stickerFile');
const stickerStatusEl = document.getElementById('stickerStatus');
const stickerPicker = document.getElementById('stickerPicker');
const stickerPickerGrid = document.getElementById('stickerPickerGrid');
let stickerPickerTarget = null;       // the rich surface a pick will land in

function setStickerStatus(kind, msg){
  stickerStatusEl.className = 'sticker-status editor-status show ' + kind;
  stickerStatusEl.textContent = msg;
}
function clearStickerStatus(){
  stickerStatusEl.className = 'sticker-status editor-status';
  stickerStatusEl.textContent = '';
}

function applyStickerEdit(mutate){
  if(readOnlyView) return;
  pushUndo();
  mutate();
  rebuildStickerMap();
  rebuildChart();
  renderStickerLibrary();
  refreshSaveUI();
}

function uniqueStickerKey(base){
  let k = (base || 'sticker').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'') || 'sticker';
  const taken = new Set(STICKERS.map(s=>s.key));
  if(!taken.has(k)) return k;
  let i = 2;
  while(taken.has(k + '-' + i)) i++;
  return k + '-' + i;
}

// Reads one chosen file into something storable: a moving picture as-is
// (so it keeps moving), anything else squared off and shrunk.
function stickerDataFromFile(file, crop, moving){
  if(moving === undefined) moving = /gif/i.test(file.type);
  if(moving){
    if(file.size > STICKER_GIF_LIMIT){
      return Promise.reject(new Error(`"${file.name}" is ${Math.round(file.size/1024)} KB — a moving picture has to stay under ${Math.round(STICKER_GIF_LIMIT/1024)} KB, because the whole picture is stored inside the chart.`));
    }
    return new Promise((resolve, reject)=>{
      const reader = new FileReader();
      reader.onerror = ()=> reject(new Error(`could not read "${file.name}".`));
      reader.onload = ()=> resolve(reader.result);
      reader.readAsDataURL(file);
    });
  }
  return new Promise((resolve, reject)=>{
    const reader = new FileReader();
    reader.onerror = ()=> reject(new Error(`could not read "${file.name}".`));
    reader.onload = ()=>{
      const img = new Image();
      img.onerror = ()=> reject(new Error(`"${file.name}" is not an image this browser can read.`));
      img.onload = ()=>{
        // Drawn into a square, so stickers of different proportions still
        // line up in a row of text. A crop is already square, so it fills
        // the cell; without one the whole picture is centred as before.
        const side = STICKER_MAX;
        const canvas = document.createElement('canvas');
        canvas.width = side; canvas.height = side;
        const ctx = canvas.getContext('2d');
        if(crop){
          ctx.drawImage(img, crop.x, crop.y, crop.s, crop.s, 0, 0, side, side);
        } else {
          const scale = Math.min(side/img.width, side/img.height);
          const w = Math.max(1, Math.round(img.width*scale));
          const h = Math.max(1, Math.round(img.height*scale));
          ctx.drawImage(img, (side-w)/2, (side-h)/2, w, h);
        }
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

let stickerReplaceKey = null;   // set when the picker is replacing one
stickerFile.addEventListener('change', async ()=>{
  const chosen = Array.from(stickerFile.files || []);
  stickerFile.value = '';
  const replacing = stickerReplaceKey;
  stickerReplaceKey = null;
  /* The window's one + brings in fonts too, told apart by their names. */
  const faces = chosen.filter(f=> fontTypeOfName(f.name));
  const files = chosen.filter(f=> !fontTypeOfName(f.name));
  if(faces.length) addOwnFonts(faces);
  if(!files.length) return;
  clearStickerStatus();
  const added = [], failed = [];
  for(const f of files){
    try{
      /* A GIF — or an animated WebP or PNG — is stored whole so it keeps
         moving — a canvas would flatten it to its first frame — so there
         is nothing to crop and asking
         would only offer a choice that could not be honoured. */
      let crop = null;
      const moving = await fileMoves(f);
      if(!moving){
        crop = await openCropper(f, files.length > 1
          ? `Choose the part to use — ${f.name}`
          : 'Choose the part of the picture to use');
        if(crop === 'cancel') continue;
      }
      added.push({file:f, src: await stickerDataFromFile(f, crop, moving)});
    }
    catch(err){ failed.push(err.message); }
  }
  if(added.length){
    applyStickerEdit(()=>{
      if(replacing){
        const s = STICKERS.find(x=>x.key===replacing);
        if(s) s.src = added[0].src;
        return;
      }
      added.forEach(a=>{
        const base = a.file.name.replace(/\.[^.]+$/, '');
        STICKERS.push({ key: uniqueStickerKey(base), name: base.slice(0,40) || 'sticker', src: a.src });
      });
    });
  }
  if(failed.length) setStickerStatus('err', failed.join('\n'));
  else if(added.length) setStickerStatus('ok', added.length === 1 ? 'Sticker added.' : `${added.length} stickers added.`);
});

function renderStickerLibrary(){
  renderChartFiles();
  renderOwnFonts();
  stickerGrid.innerHTML = '';
  if(!STICKERS.length){
    const p = document.createElement('div');
    p.className = 'sticker-empty';
    p.textContent = readOnlyView
      ? 'This chart has no stickers yet.'
      : 'No stickers yet — add a few and they will show up beside every text field.';
    stickerGrid.appendChild(p);
    return;
  }
  STICKERS.forEach(s=>{
    const cell = document.createElement('div');
    cell.className = 'sticker-cell';
    const img = document.createElement('img');
    img.src = s.src; img.alt = s.name || s.key;
    { const k = fileFormatBadge(s.src, s.name); if(k) cell.appendChild(k); }
    /* A sticker is its picture — there is nothing to read in a name, and
       the box asking for one only made the tile taller. Removing it also
       lets the tile shrink to the picture, which is why Delete no longer
       fits as a word: it is a cross in the corner instead. */
    const actions = document.createElement('div');
    actions.className = 'sticker-cell-actions';
    const replace = document.createElement('button');
    replace.className = 'editor-btn'; replace.type = 'button'; replace.textContent = 'Replace';
    replace.onclick = ()=>{ stickerReplaceKey = s.key; stickerFile.click(); };
    const del = document.createElement('button');
    del.className = 'sticker-del'; del.type = 'button'; del.textContent = '\u2715';
    del.title = 'Remove this sticker from the library. Text already using it keeps a small empty square where it was.';
    del.onclick = ()=> confirmThen('Remove this sticker?',
      'Text already using it keeps a small empty square where it was.', ()=>{
      applyStickerEdit(()=>{
        const i = STICKERS.findIndex(x=>x.key===s.key);
        if(i>=0) STICKERS.splice(i,1);
      });
    });
    actions.append(replace);
    /* A sticker that moves can be asked to stand still, or to move only
       while the pointer is on what it is written in — the three answers
       the style bar gives a picture an entry wears, pressed round in turn
       here, since a cell has room for one button. */
    if(pictureMoves(s.src)){
      const modes = STYLE_BAR_ANIM;
      const now = modes.find(m=> m[0] === (s.anim || 'play'));
      const anim = document.createElement('button');
      anim.className = 'editor-btn sticker-anim'; anim.type = 'button';
      anim.dataset.value = now[0];
      anim.innerHTML = now[1];
      anim.title = now[2] + ' — press for ' + modes[(modes.indexOf(now) + 1) % modes.length][2].toLowerCase();
      anim.setAttribute('aria-label', now[2]);
      anim.disabled = readOnlyView;
      anim.onclick = ()=>{
        const next = modes[(modes.indexOf(now) + 1) % modes.length][0];
        applyStickerEdit(()=>{
          const rec = STICKERS.find(x=> x.key === s.key);
          if(!rec) return;
          if(pictureAnimOf(next)) rec.anim = next; else delete rec.anim;
        });
      };
      actions.append(anim);
    }
    cell.append(img, actions, del);
    stickerGrid.appendChild(cell);
  });
}

/* ---- My files (the owner's list of 19.11) ----------------------------
 *
 * The stickers had a button of their own on the bar; it is one section of
 * My files now, and the other is everything else the chart holds that
 * somebody brought in: the pictures entries wear, free-standing pictures,
 * the figures and clips in comments, the legend's own marks. Each once,
 * however many places use it, named by the first of them, and pressed it
 * takes you to the entry it is on. They are changed where they are used —
 * here they are found. */
function chartFiles(){
  const files = [], bySrc = new Map();
  const add = (src, kind, name, owner)=>{
    if(typeof src !== 'string' || !src) return;
    let f = bySrc.get(src);
    if(!f){ f = {src, kind, name, owners: []}; bySrc.set(src, f); files.push(f); }
    if(owner && f.owners.indexOf(owner) < 0) f.owners.push(owner);
  };
  nodes.forEach(n=>{
    if(n.image) add(n.image, 'image', stripMarkup(n.label || '').trim() || n.id, n.id);
  });
  (typeof MEDIA !== 'undefined' ? MEDIA : []).forEach(m=>{
    if(!m || !m.src) return;
    const token = '{{m:' + m.key;
    const owners = [];
    nodes.forEach(n=>{
      const texts = [n.label, n.note].concat((n.langTabs || []).map(t=> t && t.text));
      if(texts.some(t=> typeof t === 'string' && (t.indexOf(token + '}}') >= 0 || t.indexOf(token + '@') >= 0))) owners.push(n.id);
    });
    add(m.src, m.kind === 'video' || m.kind === 'embed' ? m.kind : 'image', m.name || m.key, owners[0]);
    // A drive's lighter copy knows its original, a clip its first frame.
    const f = bySrc.get(m.src);
    if(m.original) f.original = m.original;
    if(m.poster) f.poster = m.poster;
    owners.slice(1).forEach(o=> add(m.src, null, null, o));
  });
  if(typeof legendIconFiles === 'function') legendIconFiles().forEach(f=> add(f.src, 'image', f.name, null));
  return files;
}
/* Which kinds are folded shut. Like the tag panel's categories it is how
   somebody is looking right now, not something about the chart, so it
   lives for the session. */
const filesFolded = new Set();
document.querySelectorAll('#stickerOverlay .files-section').forEach(sec=>{
  sec.querySelector('.files-head').addEventListener('click', ev=>{
    if(ev.target.closest('button')) return;
    const kind = sec.dataset.kind;
    const shutting = !filesFolded.has(kind);
    foldWithMotion(sec, shutting, ()=>{
      if(shutting) filesFolded.add(kind); else filesFolded.delete(kind);
      sec.classList.toggle('collapsed', shutting);
    });
  });
});
/* What kind of file a file is, in the letters its name ends in (the
   owner's list of 1.12, evening: "у файлов должны отображаться форматы").
   Read from a data URI's type, or from the end of a path or address; a
   drive's address says nothing of it, so its name is asked. */
const FILE_FORMAT_NAMES = {jpeg: 'jpg', 'svg+xml': 'svg', quicktime: 'mov', 'x-matroska': 'mkv', 'font-woff': 'woff', 'font-woff2': 'woff2',
                           'x-font-ttf': 'ttf', 'x-font-otf': 'otf', 'vnd.ms-opentype': 'otf', sfnt: 'ttf'};
function fileFormatOf(src, name){
  const s = typeof src === 'string' ? src : '';
  const m = /^data:[a-z]+\/([^;,]+)/i.exec(s);
  if(m){ const t = m[1].toLowerCase(); return FILE_FORMAT_NAMES[t] || t.replace(/^x-/, '').replace(/\+xml$/, ''); }
  const ext = str=>{ const e = /\.([a-z0-9]{2,5})$/i.exec(String(str || '').split(/[?#]/)[0]); return e ? e[1].toLowerCase() : ''; };
  /* …and a file from a drive carries it in its address since 4.12. */
  const fmt = cloudOfSrc(s) && /[?&]fmt=([a-z0-9]{2,5})\b/i.exec(s);
  if(fmt) return fmt[1].toLowerCase();
  return (!/^data:/.test(s) && !cloudOfSrc(s) && ext(s)) || ext(name);
}
/* The letters a type names, `image/jpeg` → jpg. */
function formatOfMime(mime){
  const m = /^[a-z]+\/([^;\s]+)/i.exec(String(mime || ''));
  if(!m) return '';
  const t = m[1].toLowerCase();
  const f = FILE_FORMAT_NAMES[t] || t.replace(/^x-/, '').replace(/\+xml$/, '');
  return /^[a-z0-9]{2,5}$/.test(f) ? f : '';
}
/* A drive's file picked before its format went into its address, or
   whose name never said it, is asked: the service answers its files to
   anybody (Access-Control-Allow-Origin *), and the first byte of one
   carries its type. Remembered for the session, never written into the
   chart — showing a file must not make the chart need a Save. */
const cloudFormats = new Map();
function askCloudFormat(src, cell){
  if(typeof fetch !== 'function') return;
  let ask = cloudFormats.get(src);
  if(!ask){
    ask = fetch(src, {headers: {Range: 'bytes=0-0'}, credentials: 'omit'})
      .then(res=>{ try{ res.body && res.body.cancel(); }catch(e){}
                   return res.ok ? formatOfMime(res.headers.get('Content-Type')) : ''; })
      .catch(()=> '');
    cloudFormats.set(src, ask);
  }
  ask.then(f=>{
    const k = f && fileFormatBadge('x.' + f);
    if(k && cell.isConnected && !cell.querySelector('.file-kind')) cell.appendChild(k);
  });
}
function fileFormatBadge(src, name){
  const f = fileFormatOf(src, name);
  if(!f) return null;
  const k = document.createElement('span');
  k.className = 'file-kind';
  k.textContent = f === 'jpeg' ? 'jpg' : f;
  k.setAttribute('translate', 'no');
  return k;
}
function chartFileCell(f){
  const cell = document.createElement('button');
  cell.type = 'button';
  cell.className = 'file-cell';
  /* A clip on another site is shown by its still where the site gives one
     (YouTube does), and by a play mark where it does not. */
  const emb = f.kind === 'embed' ? embedOfSrc(f.src) : null;
  const pic = document.createElement(f.kind === 'video' ? 'video' : (emb && !emb.thumb) ? 'div' : 'img');
  if(f.kind === 'video'){ pic.preload = 'metadata'; pic.muted = true; pic.playsInline = true; if(f.poster) pic.poster = f.poster; pic.src = f.src; }
  else if(emb && !emb.thumb){ pic.className = 'file-embed-blank'; }
  else { pic.alt = f.name || ''; pic.loading = 'lazy'; pic.src = emb ? emb.thumb : f.src; }
  const name = document.createElement('div');
  name.className = 'file-name';
  name.textContent = f.name || '';
  cell.append(pic, name);
  if(emb){
    const play = document.createElement('span');
    play.className = 'file-embed-play';
    play.textContent = '\u25b6';
    cell.appendChild(play);
  }
  // From one of the owner's drives: its mark (45-clouds.js).
  const cloud = cloudOfSrc(f.original || f.src);
  if(cloud) cell.appendChild(cloudMarkEl(cloud));
  /* Its format, in the corner: a GIF said so before anything else did,
     and now every file does. */
  if(!emb){ const k = fileFormatBadge(f.src, f.name) || (f.kind !== 'video' && pictureMoves(f.src) ? fileFormatBadge('x.gif') : null);
    if(k) cell.appendChild(k);
    else if(cloud) askCloudFormat(f.src, cell); }
  /* …and moves as the stickers' do, or stands still, or moves only under
     the pointer (the owner's list of 24.11): the same three, pressed round
     in turn, for every entry that wears it. A cell is itself a button, so
     this one is a span that answers as one. */
  const wearers = f.owners.filter(id=>{ const n = nodes.get(id); return n && n.image === f.src; });
  if(f.kind !== 'video' && wearers.length && pictureMoves(f.src) && !readOnlyView){
    const modes = STYLE_BAR_ANIM;
    const first = nodes.get(wearers[0]);
    const now = modes.find(m=> m[0] === (first.anim || 'play')) || modes[0];
    const next = modes[(modes.indexOf(now) + 1) % modes.length];
    const anim = document.createElement('span');
    anim.className = 'file-anim';
    anim.setAttribute('role', 'button');
    anim.tabIndex = 0;
    anim.dataset.value = now[0];
    anim.innerHTML = now[1];
    anim.title = now[2] + ' — press for ' + next[2].toLowerCase();
    anim.setAttribute('aria-label', now[2]);
    const turn = ev=>{
      ev.stopPropagation(); ev.preventDefault();
      applyEdit(()=>{
        wearers.forEach(id=>{
          const found = workingEntry(id);
          if(!found) return;
          const opts = entryOpts(found.entry);
          if(pictureAnimOf(next[0])) opts.anim = next[0]; else delete opts.anim;
          putEntry(found.index, found.entry, opts);
        });
      });
      renderChartFiles();
    };
    anim.addEventListener('click', turn);
    anim.addEventListener('keydown', ev=>{ if(ev.key === 'Enter' || ev.key === ' ') turn(ev); });
    cell.appendChild(anim);
  }
  /* …and a ✕ that takes it out of the chart (the owner's list of 5.12:
     "Видео и изображения невозможно удалить, т.к. нет такой кнопки"). The
     legend's own marks are changed in the legend, so they have none. */
  if(!readOnlyView && chartFileRemovable(f)){
    const del = document.createElement('span');
    del.className = 'sticker-del';
    del.setAttribute('role', 'button');
    del.tabIndex = 0;
    del.textContent = '\u2715';
    del.title = 'Take this file out of the chart';
    del.setAttribute('aria-label', 'Take this file out of the chart');
    const go = ev=>{
      ev.stopPropagation(); ev.preventDefault();
      confirmThen('Take this file out of the chart?', 'Wherever it is shown, it is taken out too.', ()=> removeChartFile(f));
    };
    del.addEventListener('click', go);
    del.addEventListener('keydown', ev=>{ if(ev.key === 'Enter' || ev.key === ' ') go(ev); });
    cell.appendChild(del);
  }
  const where = f.owners.map(id=>{ const n = nodes.get(id); return n ? (stripMarkup(n.label || '').trim() || id) : id; });
  cell.title = (f.name || '') + (where.length ? ' — on ' + where.join(', ') : '');
  /* One press goes to the entry that wears it; two open it to be looked
     at (the owner's list of 5.12) — so the one waits to see whether a
     second is coming, as a press on the chart does. */
  let pressTimer = null;
  cell.addEventListener('click', ev=>{
    ev.stopPropagation();
    const id = f.owners[0];
    if(!id || !nodes.get(id)) return;
    clearTimeout(pressTimer);
    pressTimer = setTimeout(()=>{
      pressTimer = null;
      stickerOverlay.classList.remove('open');
      selectNode(id); flyToNode(id);
    }, DOUBLE_CLICK_GRACE);
  });
  cell.addEventListener('dblclick', ev=>{
    ev.stopPropagation(); ev.preventDefault();
    clearTimeout(pressTimer); pressTimer = null;
    openMediaViewer({src: f.src, kind: f.kind === 'video' || f.kind === 'embed' ? f.kind : 'image', name: f.name,
                     original: f.original, poster: f.poster});
  });
  return cell;
}
/* A file is the chart's to take out when an entry wears it or it is one
   of the figures texts are written with. */
function chartFileRemovable(f){
  return (f.owners.some(id=>{ const n = nodes.get(id); return n && n.image === f.src; })
    || (typeof MEDIA !== 'undefined' && MEDIA.some(m=> m && m.src === f.src)));
}
/* Taken out everywhere at once, as one step Ctrl+Z puts back: off every
   entry that wears it, and, a figure, out of the chart's list and out of
   every text it stood in — a token left behind would name nothing. */
function removeChartFile(f){
  if(readOnlyView) return;
  const keys = (typeof MEDIA !== 'undefined' ? MEDIA : []).filter(m=> m && m.src === f.src).map(m=> m.key);
  const esc = k=> k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const tokens = keys.map(k=> new RegExp('\\n?\\{\\{m:' + esc(k) + '(?:@[^}]*)?\\}\\}\\n?', 'g'));
  const strip = t=> typeof t === 'string' ? tokens.reduce((s, re)=> s.replace(re, '\n'), t).replace(/^\n+|\n+$/g, '') : t;
  const used = t=> typeof t === 'string' && tokens.some(re=>{ re.lastIndex = 0; return re.test(t); });
  applyEdit(()=>{
    workingNodes.slice().forEach(it=>{
      const found = workingEntry(idOf(it));
      if(!found) return;
      const e = found.entry, opts = entryOpts(e);
      let changed = false;
      if(opts.image === f.src){ delete opts.image; delete opts.anim; changed = true; }
      [1, 3, 4].forEach(k=>{ if(used(e[k])){ e[k] = strip(e[k]); changed = true; } });
      if(Array.isArray(opts.langTabs) && opts.langTabs.some(t=> t && used(t.text))){
        opts.langTabs = opts.langTabs.map(t=> t && used(t.text) ? Object.assign({}, t, {text: strip(t.text)}) : t);
        changed = true;
      }
      if(changed) putEntry(found.index, e, opts);
    });
    if(keys.length){
      for(let i = MEDIA.length - 1; i >= 0; i--) if(MEDIA[i] && MEDIA[i].src === f.src) MEDIA.splice(i, 1);
      rebuildMediaMap();
    }
  });
  renderChartFiles();
}
function renderChartFiles(){
  const grid = document.getElementById('filesGrid');
  if(!grid) return;
  const files = chartFiles();
  const images = files.filter(f=> f.kind !== 'video' && f.kind !== 'embed'),
        videos = files.filter(f=> f.kind === 'video' || f.kind === 'embed');
  document.getElementById('stickerCount').textContent = STICKERS.length ? String(STICKERS.length) : '';
  document.querySelectorAll('#stickerOverlay .files-section').forEach(sec=>
    sec.classList.toggle('collapsed', filesFolded.has(sec.dataset.kind)));
  [[grid, 'filesCount', images, 'No images in the chart yet.'],
   [document.getElementById('videoGrid'), 'videoCount', videos, 'No video in the chart yet.']].forEach(([g, countId, list, empty])=>{
    g.textContent = '';
    document.getElementById(countId).textContent = list.length ? String(list.length) : '';
    if(!list.length){
      const p = document.createElement('div');
      p.className = 'sticker-empty';
      p.textContent = empty;
      g.appendChild(p);
      return;
    }
    list.forEach(f=> g.appendChild(chartFileCell(f)));
  });
  renderShapeFiles();
}
/* The chart's own shapes: what My shapes in the figure card offers, each
   drawn, named, marked svg; pressed, it goes to the nearest entry drawn
   with it, as a picture's cell goes to its entry. */
function renderShapeFiles(){
  const g = document.getElementById('shapeGrid');
  if(!g) return;
  const list = typeof figureTemplatesOffered === 'function' ? (figureTemplatesOffered() || []) : [];
  document.getElementById('shapeCount').textContent = list.length ? String(list.length) : '';
  g.textContent = '';
  if(!list.length){
    const p = document.createElement('div');
    p.className = 'sticker-empty';
    p.textContent = 'No shapes of its own yet — bring one in from an .svg file with the + under My shapes in the figure card.';
    g.appendChild(p);
    return;
  }
  list.forEach(t=>{
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'file-cell shape-cell';
    const pic = document.createElement('div');
    pic.className = 'shape-pic';
    pic.appendChild(figureIcon(t));
    const name = document.createElement('div');
    name.className = 'file-name';
    name.textContent = t.name || '';
    name.setAttribute('translate', 'no');
    cell.append(pic, name, fileFormatBadge('x.svg'));
    cell.title = (t.name || '') + (t.worn ? ' — ' + t.worn + (t.worn === 1 ? ' entry is' : ' entries are') + ' drawn with it' : '');
    cell.addEventListener('click', ev=>{
      ev.stopPropagation();
      if(!t.worn) return;
      stickerOverlay.classList.remove('open');
      showTemplateWearer(t, true);
    });
    g.appendChild(cell);
  });
}
/* ---- The chart's own faces (the owner's word of 20.11) --------------
 *
 * A font brought in by the window's + is the chart's from then on: kept
 * in SETTINGS.fonts, a file in media/ once saved on the site, and offered
 * wherever a face is chosen, after the program's own. Here each is shown
 * set in itself, named, and how many entries are set in it; pressed it
 * takes you to the first of them, as a picture does. It goes only once
 * nothing is set in it — a face taken out from under its words would
 * leave them in some other face nobody chose. */
const OWN_FONT_LIMIT = 4 * 1024 * 1024;
const fontStatusEl = document.getElementById('fontStatus');
function setFontStatus(kind, msg){
  if(!fontStatusEl) return;
  fontStatusEl.className = 'sticker-status editor-status' + (msg ? ' show ' + kind : '');
  fontStatusEl.textContent = msg || '';
}
/* Every entry with words set in the face, or set in it whole — and a
   connector whose note is. */
function fontWearers(key){
  const run = '{{f:' + key + '|';
  const ids = [];
  workingNodes.forEach(e=>{
    const o = optsOf(e) || {};
    if(o.font === key || JSON.stringify(e).indexOf(run) >= 0) ids.push(idOf(e));
  });
  const notes = EDGE_STYLES.filter(s=> typeof s.note === 'string' && s.note.indexOf(run) >= 0).length;
  return {ids, notes};
}
function uniqueFontKey(base){
  let k = (base || 'font').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32) || 'font';
  const taken = new Set(fontOptions().map(f=> f.key));
  if(!taken.has(k)) return k;
  let i = 2;
  while(taken.has(k + '-' + i)) i++;
  return k + '-' + i;
}
function readFontFile(file){
  const type = fontTypeOfName(file.name);
  if(file.size > OWN_FONT_LIMIT){
    return Promise.reject(new Error(`"${file.name}" is ${Math.round(file.size/1024)} KB — a font has to stay under ${Math.round(OWN_FONT_LIMIT/1024/1024)} MB, because the chart carries it.`));
  }
  return file.arrayBuffer().then(async buf=>{
    /* Read as a face before it is kept: a file called .ttf that is not
       one would otherwise sit in the list and draw nothing. */
    try{ await new FontFace('rizomatica-probe', buf).load(); }
    catch(e){ throw new Error(`"${file.name}" is not a font this browser can read.`); }
    const bytes = new Uint8Array(buf);
    let bin = '';
    for(let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return 'data:' + type + ';base64,' + btoa(bin);
  });
}
async function addOwnFonts(files){
  if(readOnlyView) return;
  setFontStatus('', '');
  filesFolded.delete('fonts');
  const added = [], failed = [];
  for(const f of files){
    try{ added.push({name: f.name.replace(/\.[^.]+$/, '').slice(0, 60) || 'Font', src: await readFontFile(f)}); }
    catch(err){ failed.push(err.message); }
  }
  if(added.length){
    applyStickerEdit(()=>{
      const list = cleanFonts(SETTINGS.fonts);
      added.forEach(a=>{
        const same = list.find(x=> x.src === a.src);
        if(!same) list.push({key: uniqueFontKey(a.name), name: a.name, src: a.src});
      });
      SETTINGS.fonts = list;
    });
  }
  if(failed.length) setFontStatus('err', failed.join('\n'));
  else if(added.length) setFontStatus('ok', added.length === 1 ? 'Font added.' : `${added.length} fonts added.`);
}
function removeOwnFont(f){
  const worn = fontWearers(f.key);
  const n = worn.ids.length + worn.notes;
  if(n){
    setFontStatus('err', `“${f.label}” can’t be taken out: ${n} ${n === 1 ? 'text is' : 'texts are'} set in it`);
    return;
  }
  setFontStatus('', '');
  applyStickerEdit(()=>{
    const list = cleanFonts(SETTINGS.fonts).filter(x=> x.key !== f.key);
    if(list.length) SETTINGS.fonts = list; else delete SETTINGS.fonts;
  });
}
/* Renamed where its name is written, as a kind of medium is: a double
   click, Enter keeps it, Escape or an empty name puts it back. */
function renameOwnFont(nameEl, f){
  if(readOnlyView) return;
  nameEl.contentEditable = 'true';
  nameEl.focus();
  try{ const r = document.createRange(); r.selectNodeContents(nameEl);
       const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); }catch(e){}
  let done = false;
  const finish = (keep)=>{
    if(done) return;
    done = true;
    nameEl.contentEditable = 'false';
    const v = nameEl.textContent.replace(/\s+/g, ' ').trim().slice(0, 60);
    if(!keep || !v || v === f.label){ nameEl.textContent = f.label; return; }
    applyStickerEdit(()=>{
      SETTINGS.fonts = cleanFonts(SETTINGS.fonts).map(x=> x.key === f.key ? Object.assign({}, x, {name: v}) : x);
    });
  };
  nameEl.addEventListener('keydown', ev=>{
    ev.stopPropagation();
    if(ev.key === 'Enter'){ ev.preventDefault(); finish(true); }
    else if(ev.key === 'Escape'){ ev.preventDefault(); finish(false); }
  });
  nameEl.addEventListener('blur', ()=> finish(true), {once: true});
}
function ownFontCell(f){
  const cell = document.createElement('div');
  cell.className = 'file-cell font-cell';
  cell.dataset.font = f.key;
  cell.tabIndex = 0;
  const sample = document.createElement('div');
  sample.className = 'font-sample';
  sample.style.fontFamily = fontFamilyFor(f.key);
  sample.textContent = 'Aa Бб';
  const name = document.createElement('div');
  name.className = 'file-name';
  name.textContent = f.label;
  name.setAttribute('translate', 'no');
  const worn = fontWearers(f.key);
  cell.title = f.label + (worn.ids.length ? ' — on ' + worn.ids.map(id=>{
    const n = nodes.get(id); return n ? (stripMarkup(n.label || '').trim() || id) : id; }).join(', ') : '');
  cell.append(sample, name);
  { const k = fileFormatBadge(f.src, f.label); if(k) cell.appendChild(k); }
  if(!readOnlyView){
    const del = document.createElement('button');
    del.type = 'button'; del.className = 'sticker-del'; del.textContent = '\u2715';
    del.title = 'Take this font out of the chart — only once nothing is set in it';
    /* One still worn is refused, and says why, without being asked about. */
    del.addEventListener('click', ev=>{
      ev.stopPropagation();
      const worn = fontWearers(f.key);
      if(worn.ids.length + worn.notes) removeOwnFont(f);
      else confirmThen('Take this font out of the chart?', 'Nothing is set in it.', ()=> removeOwnFont(f));
    });
    cell.appendChild(del);
    name.addEventListener('dblclick', ev=>{ ev.stopPropagation(); renameOwnFont(name, f); });
  }
  cell.addEventListener('click', ev=>{
    if(ev.target.isContentEditable) return;
    const id = worn.ids.find(i=> nodes.get(i));
    if(!id) return;
    stickerOverlay.classList.remove('open');
    selectNode(id); flyToNode(id);
  });
  return cell;
}
function renderOwnFonts(){
  const grid = document.getElementById('fontGrid');
  if(!grid) return;
  const own = fontOptions().filter(f=> f.own);
  document.getElementById('fontCount').textContent = own.length ? String(own.length) : '';
  grid.textContent = '';
  if(!own.length){
    const p = document.createElement('div');
    p.className = 'sticker-empty';
    p.textContent = readOnlyView ? 'No fonts of its own in this chart.' : 'No fonts of its own yet — add a .ttf, .otf or .woff with the +.';
    grid.appendChild(p);
    return;
  }
  own.forEach(f=> grid.appendChild(ownFontCell(f)));
}
function openStickerLibrary(){
  clearStickerStatus();
  renderCloudRow();
  renderStickerLibrary();
  stickerOverlay.classList.add('open');
  placeUnderButton(stickerOverlay, document.getElementById('filesToggle'));
}
/* The button opens the menu and shuts it again, as Export/Import's does. */
document.getElementById('filesToggle').onclick = ()=>{
  const open = stickerOverlay.classList.contains('open');
  closeToolbarMenus('stickerOverlay');
  if(open) stickerOverlay.classList.remove('open');
  else openStickerLibrary();
};
document.getElementById('stickerClose').onclick = ()=> stickerOverlay.classList.remove('open');
stickerOverlay.addEventListener('click', ev=> ev.stopPropagation());
document.getElementById('stickerUpload').onclick = ()=>{ stickerReplaceKey = null; stickerFile.click(); };

/* The miniature picker. One ☺ button is added to every formatting toolbar
   on the page, so a sticker can be dropped in wherever text is written. */
function closeStickerPicker(){
  stickerPicker.classList.remove('open');
  stickerPickerTarget = null;
}
function openStickerPicker(btn, surface){
  stickerPickerTarget = surface;
  renderStickerPicker();
  stickerPicker.classList.add('open');
  const r = btn.getBoundingClientRect();
  const pr = stickerPicker.getBoundingClientRect();
  let left = Math.min(r.left, window.innerWidth - pr.width - 10);
  let top = r.bottom + 6;
  if(top + pr.height > window.innerHeight - 10) top = Math.max(10, r.top - pr.height - 6);
  stickerPicker.style.left = Math.max(10, left) + 'px';
  stickerPicker.style.top = top + 'px';
}
function renderStickerPicker(){
  stickerPickerGrid.innerHTML = '';
  if(!STICKERS.length){
    const p = document.createElement('div');
    p.className = 'sticker-picker-empty';
    p.textContent = 'No stickers in this chart yet.';
    stickerPickerGrid.appendChild(p);
    return;
  }
  STICKERS.forEach(s=>{
    const b = document.createElement('button');
    b.type = 'button'; b.title = s.name || s.key;
    const img = document.createElement('img');
    img.src = s.src; img.alt = s.name || s.key;
    b.appendChild(img);
    b.onclick = (ev)=>{ ev.stopPropagation(); insertSticker(s.key); };
    stickerPickerGrid.appendChild(b);
  });
}
/* Inserting a chip at the caret. execCommand is used for the same reason
   the sticker button uses it: it keeps the caret where the user left it,
   which is what makes "cite here" mean here rather than at the end. The
   trailing space is not cosmetic — without it the caret lands inside the
   chip's own boundary on some engines and the next character typed is
   swallowed into an element marked contenteditable="false". */
/* execCommand inserts at the SELECTION, and a surface that has never been
   clicked into has none — focus() alone does not always create one. That
   is why inserting a sticker or a citation did nothing in a connector's
   note: the picker was reached from the toolbar without the note ever
   having been typed in, so there was no caret for the insert to land at.
   Putting one at the end first makes the insert land somewhere real. */
function placeCaretIn(surface){
  surface.focus({preventScroll:true});
  const sel = window.getSelection && window.getSelection();
  if(!sel) return;
  const inside = sel.rangeCount > 0 && surface.contains(sel.getRangeAt(0).commonAncestorContainer);
  if(inside) return;
  const r = document.createRange();
  r.selectNodeContents(surface);
  r.collapse(false);
  sel.removeAllRanges();
  sel.addRange(r);
}
/* Inserted through the Range API rather than execCommand.
 *
 * execCommand('insertHTML') silently declines to place an element marked
 * contenteditable="false" — which is exactly what a citation chip is — and
 * returns success while changing nothing. That is why inserting a citation
 * into a connector's note did nothing at all: the call was made, the
 * surface was right, and the DOM simply never moved.
 *
 * Building the nodes and dropping them at the caret is both reliable and
 * less magical: the caret ends up after what was inserted, where the next
 * keystroke belongs. */
function insertIntoSurface(surface, markup){
  if(!surface) return;
  placeCaretIn(surface);
  const sel = window.getSelection && window.getSelection();
  if(!sel || !sel.rangeCount){ return; }
  let range = sel.getRangeAt(0);
  /* Never INSIDE a reading. A reading is a word with an annotation over
     it, and its two halves are plain text by definition — a picture
     dropped between its letters had nowhere to be written down, so it was
     silently thrown away the next time the text was read back. The caret
     steps out to just after the reading instead, which is where a sticker
     put "on that word" belongs. */
  {
    const host = range.startContainer;
    const e0 = host && (host.nodeType === 1 ? host : host.parentElement);
    const rb = e0 && e0.closest ? e0.closest('ruby') : null;
    if(rb && surface.contains(rb)){
      range = document.createRange();
      range.setStartAfter(rb);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
    }
  }
  range.deleteContents();

  const holder = document.createElement('div');
  holder.innerHTML = inlineToHtml(markup);
  const frag = document.createDocumentFragment();
  while(holder.firstChild) frag.appendChild(holder.firstChild);
  /* No space of its own. A citation is written flush against the word it
     cites, and adding one meant every insert had to be un-typed. The caret
     is placed after the inserted run instead, which is where the next
     keystroke belongs. */
  const lastNode = frag.lastChild;
  range.insertNode(frag);
  if(lastNode){
    const after = document.createRange();
    after.setStartAfter(lastNode);
    after.collapse(true);
    sel.removeAllRanges();
    sel.addRange(after);
  }

  surface.dispatchEvent(new Event('input', {bubbles:true}));
}
function insertSticker(key){
  const surface = stickerPickerTarget;
  closeStickerPicker();
  if(!surface) return;
  // Same route as a citation: see insertIntoSurface.
  insertIntoSurface(surface, `{{s:${key}}}`);
}
document.getElementById('stickerPickerManage').onclick = (ev)=>{
  ev.stopPropagation();
  closeStickerPicker();
  /* Reached from a text field inside another panel, so this one opens over
     what is already there instead of replacing it — otherwise managing a
     sticker would throw away the half-written entry that wanted it. */
  openStickerLibrary();
};
stickerPicker.addEventListener('click', ev=> ev.stopPropagation());
document.addEventListener('mousedown', ev=>{
  if(!stickerPicker.classList.contains('open')) return;
  if(stickerPicker.contains(ev.target) || (ev.target.closest && ev.target.closest('.tb-sticker-btn'))) return;
  closeStickerPicker();
});

// Every formatting toolbar gets the button, including the ones inside
// language-tab rows that are built after this runs — hence the observer.
function addStickerButton(bar){
  if(bar.querySelector('.tb-sticker-btn')) return;
  const target = bar.querySelector('[data-wrap-target]');
  if(!target) return;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'tb-sticker-btn';
  /* A plain smiling face (the owner's list of 28.11), the one that heads
     the stickers in My files, so the two read as one thing. It was the
     peeling sticker the bar's Stickers button wore until that became My
     files. */
  btn.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><circle cx="9" cy="10" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="10" r="1" fill="currentColor" stroke="none"/><path d="M8.5 14a4 4 0 0 0 7 0"/></svg>';
  btn.title = 'Insert a sticker';
  btn.addEventListener('click', ev=>{
    ev.stopPropagation();
    if(stickerPicker.classList.contains('open') ){ closeStickerPicker(); return; }
    const surface = surfaceForToolbar(bar);
    if(surface) openStickerPicker(btn, surface);
  });
  bar.appendChild(btn);
}
// Which editing surface a toolbar acts on — the same resolution the B/I
// buttons use, so the sticker lands in the field the toolbar belongs to.
function surfaceForToolbar(bar){
  const target = bar.querySelector('[data-wrap-target]');
  const id = target && target.dataset.wrapTarget;
  const rec = richFields.get(id);
  return rec ? rec.surface : null;
}
/* The cite button, on every formatting toolbar beside the sticker one.
   Inserting is a menu rather than free typing because the token carries a
   key, not a number: nobody should have to know or type "{{r:beast-wars}}",
   and picking from the list is also what guarantees the mark points at a
   reference that exists. */
function addRefButton(bar){
  if(bar.querySelector('.tb-ref-btn')) return;
  const target = bar.querySelector('[data-wrap-target]');
  if(!target) return;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'tb-ref-btn';
  btn.innerHTML = REF_SVG;
  btn.title = 'Cite a reference';
  btn.addEventListener('click', ev=>{
    ev.stopPropagation();
    const surface = surfaceForToolbar(bar);
    if(!surface) return;
    if(!REFS.length){
      openRefsPanel(null);
      setRefsStatus('err', 'Add a reference first, then cite it from the text.');
      return;
    }
    openRefPicker(btn, surface);
  });
  bar.appendChild(btn);
}
/* The picker reuses the sticker picker's shell — same shape, same place,
   same dismissal — so the two insert buttons behave identically. */
const refPicker = document.getElementById('refPicker');
const refPickerGrid = document.getElementById('refPickerGrid');
function openRefPicker(anchorBtn, surface){
  refPickerGrid.innerHTML = '';
  REFS.forEach((r, i)=>{
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ref-pick';
    b.innerHTML = `<span class="ref-num">${refNumberText(i+1)}</span><span>${escapeHtml(refBodyText(r)) || '<em>empty</em>'}</span>`;
    b.addEventListener('click', ev=>{
      ev.stopPropagation();
      insertIntoSurface(surface, '{{r:' + r.key + '}}');
      closeRefPicker();
    });
    refPickerGrid.appendChild(b);
  });
  const rect = anchorBtn.getBoundingClientRect();
  refPicker.style.left = Math.max(8, Math.min(window.innerWidth - 232, rect.left)) + 'px';
  refPicker.style.top = (rect.bottom + 6) + 'px';
  refPicker.classList.add('open');
}
function closeRefPicker(){ refPicker.classList.remove('open'); }
refPicker.addEventListener('click', ev=> ev.stopPropagation());
document.addEventListener('mousedown', ev=>{
  if(!refPicker.classList.contains('open')) return;
  if(refPicker.contains(ev.target) || (ev.target.closest && ev.target.closest('.tb-ref-btn'))) return;
  closeRefPicker();
});

/* A face picker on every text toolbar.
 *
 * Font used to be a property of a whole entry, chosen in a select above the
 * label — so a connector's note, a language tab and a free text field had
 * no way to set one at all, and no text anywhere could mix two faces. It is
 * markup now, like bold and colour, which gives every field the same
 * control and makes it work on a selection rather than on everything. */
/* The sizes the toolbar offers. A hand-typed value is still accepted by
   the command underneath; this is just the list worth pointing at. */
const TB_SIZES = [7, 8, 9, 10, 11.5, 13, 15, 17, 20, 24, 28, 34];
/* The faces a toolbar offers are the program's and the chart's own, and
   the chart's change as fonts are brought in and taken out — so the list
   is made again whenever it is about to be read and is not what it was. */
function fillFaceSelect(sel){
  const opts = fontOptions();
  const sig = opts.map(f=> f.key + ':' + f.label).join('|');
  if(sel.dataset.faces === sig) return;
  const was = sel.value;
  sel.innerHTML = '<option value="__mixed__" class="tb-custom" hidden>custom</option>' +
    opts.map(f=> `<option value="${escapeHtml(f.key)}">${escapeHtml(faceName(f))}</option>`).join('');
  sel.dataset.faces = sig;
  sel.value = was;
  if(sel.value !== was) sel.value = '';
}
/* The list a toolbar control drops, one for the page: the faces, the
 * sizes, the kinds of rule.
 *
 * A <select> cannot do what the owner asked of these (the list of 24.11):
 * a face's name written in that face, a rule drawn as the rule it is.
 * A browser draws a select's options in its own way, and on most systems
 * ignores the type given to them. So the selects stay, hidden, as the
 * value each control holds and the change it announces, and this is
 * what is seen and pressed. A press in it never takes the caret out of
 * the text it is for (mousedown is not let through), which is what keeps
 * the words that were chosen chosen. */
const tbDrop = document.createElement('div');
tbDrop.className = 'tb-drop';
tbDrop.hidden = true;
tbDrop.setAttribute('role', 'listbox');
document.body.appendChild(tbDrop);
let tbDropFor = null;
function openTbDrop(anchor, items, current, pick){
  if(tbDropFor === anchor && !tbDrop.hidden){ closeTbDrop(); return; }
  tbDrop.innerHTML = '';
  items.forEach(it=>{
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tb-drop-item' + (it.value === current ? ' on' : '');
    b.dataset.value = it.value;
    b.setAttribute('role', 'option');
    if(it.translate === false) b.setAttribute('translate', 'no');
    b.innerHTML = it.html;
    if(it.title) b.title = it.title;
    b.addEventListener('mousedown', ev=> ev.preventDefault());
    b.addEventListener('click', ev=>{ ev.stopPropagation(); closeTbDrop(); pick(it.value); });
    tbDrop.appendChild(b);
  });
  tbDropFor = anchor;
  anchor.classList.add('dropped');
  tbDrop.hidden = false;
  const r = anchor.getBoundingClientRect();
  const w = tbDrop.offsetWidth, h = tbDrop.offsetHeight;
  const below = window.innerHeight - r.bottom - 8;
  tbDrop.style.left = Math.max(6, Math.min(window.innerWidth - w - 6, r.left)) + 'px';
  tbDrop.style.top = (below >= h || below >= r.top ? r.bottom + 3 : Math.max(6, r.top - h - 3)) + 'px';
  const on = tbDrop.querySelector('.on');
  if(on) on.scrollIntoView({block: 'nearest'});
}
function closeTbDrop(){
  if(tbDrop.hidden) return;
  tbDrop.hidden = true;
  if(tbDropFor) tbDropFor.classList.remove('dropped');
  tbDropFor = null;
}
tbDrop.addEventListener('mousedown', ev=> ev.preventDefault());
document.addEventListener('pointerdown', ev=>{
  if(tbDrop.hidden || tbDrop.contains(ev.target) || (tbDropFor && tbDropFor.contains(ev.target))) return;
  closeTbDrop();
}, true);
document.addEventListener('keydown', ev=>{ if(ev.key === 'Escape' && !tbDrop.hidden){ ev.stopPropagation(); closeTbDrop(); } }, true);
window.addEventListener('resize', closeTbDrop);
/* A face's name as a list says it: what the face is, not what it is for
   — "(modern)" and "(sci-fi)" were the program describing its choices,
   and the name written in the face says that better (the owner's list of
   24.11). */
function faceName(f){ return String(f.label || f.key).replace(/\s*\([^)]*\)\s*$/, ''); }
const CARET_SVG = '<svg class="tb-caret" viewBox="0 0 10 7" aria-hidden="true"><path d="M1 1.4L5 5.4L9 1.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/* A control the pointer presses without taking the caret out of the text:
   the selection is held first, for the command to find again. */
function keepsCaret(bar, el){
  el.addEventListener('mousedown', ev=>{ rememberToolbarSelection(bar); if(!el.matches('input:not([readonly])')) ev.preventDefault(); });
}
function addFontButton(bar){
  if(bar.querySelector('.tb-font')) return;
  const target = bar.querySelector('[data-wrap-target]');
  if(!target) return;
  const sel = document.createElement('select');
  sel.className = 'tb-font tb-native';
  sel.hidden = true;
  sel.title = 'Face for the selected text — or, with nothing selected, for the whole of it';
  /* "custom" is something the picker SAYS, never something you can pick. */
  fillFaceSelect(sel);
  sel.addEventListener('change', ev=>{
    ev.stopPropagation();
    const key = sel.value;
    const surface = restoreToolbarSelection(bar) || surfaceForToolbar(bar);
    if(!surface || !key || key === '__mixed__'){ syncToolbarFace(bar); return; }
    selectAllUnlessChosen(surface);
    /* The field's own face is no face of the run's: chosen, it takes the
       run's face off, which is what "— clear —" was for. */
    const own = key === '__clear__' || key === baseTypeFor(surface).face;
    applyRichCommand(surface, own ? 'unfont' : 'font', key);
    syncToolbarFace(bar);
  });
  bar.appendChild(sel);
  const faceBtn = document.createElement('button');
  faceBtn.type = 'button';
  faceBtn.className = 'tb-face-btn';
  faceBtn.title = sel.title;
  faceBtn.innerHTML = '<span class="tb-face-name" translate="no"></span>' + CARET_SVG;
  keepsCaret(bar, faceBtn);
  faceBtn.addEventListener('click', ev=>{
    ev.stopPropagation();
    fillFaceSelect(sel);
    openTbDrop(faceBtn, fontOptions().map(f=>({
      value: f.key, translate: false,
      html: `<span style="font-family:${escapeHtml(fontFamilyFor(f.key))}">${escapeHtml(faceName(f))}</span>`
    })), sel.value, v=>{ sel.value = v; sel.dispatchEvent(new Event('change')); });
  });
  bar.appendChild(faceBtn);

  const size = document.createElement('select');
  size.className = 'tb-font tb-size tb-native';
  size.hidden = true;
  size.title = 'Size for the selected text — or, with nothing selected, for the whole of it';
  size.innerHTML = '<option value="__mixed__" class="tb-custom" hidden>custom</option>' +
    TB_SIZES.map(v=> `<option value="${v}">${v}</option>`).join('');
  size.value = '';
  size.addEventListener('change', ev=>{
    ev.stopPropagation();
    const v = size.value;
    const surface = restoreToolbarSelection(bar) || surfaceForToolbar(bar);
    if(!surface || !v || v === '__mixed__'){ syncToolbarFace(bar); return; }
    selectAllUnlessChosen(surface);
    applyRichCommand(surface, v === '__clear__' ? 'unsize' : 'size', v);
    syncToolbarFace(bar);
  });
  bar.appendChild(size);
  /* The size is a number in a box as wide as a number: pressed, it drops
     the sizes worth pointing at; typed into (a double click, or a tap on a
     touch screen, where there is no double click), it takes any size; and
     ⟲ beside it gives the text back the size it is drawn at by default. */
  const field = document.createElement('input');
  field.type = 'text';
  field.className = 'tb-size-field';
  field.readOnly = true;
  field.inputMode = 'decimal';
  field.maxLength = 5;
  field.spellcheck = false;
  field.setAttribute('translate', 'no');
  field.title = 'Size — pick one, or double-click to type your own';
  let pressedBy = 'mouse';
  field.addEventListener('pointerdown', ev=>{ pressedBy = ev.pointerType; });
  keepsCaret(bar, field);
  const typeOwn = ()=>{
    closeTbDrop();
    rememberToolbarSelection(bar);
    field.readOnly = false;
    field.dataset.was = field.value;
    field.focus();
    field.select();
  };
  const settle = (apply)=>{
    if(field.readOnly) return;
    field.readOnly = true;
    const v = parseFloat(String(field.value).replace(',', '.'));
    if(apply && isFinite(v) && v >= 4 && v <= 200 && String(v) !== field.dataset.was){
      const surface = restoreToolbarSelection(bar) || surfaceForToolbar(bar);
      if(surface){
        selectAllUnlessChosen(surface);
        applyRichCommand(surface, 'size', String(Math.round(v * 10) / 10));
      }
    }
    syncToolbarFace(bar);
  };
  field.addEventListener('click', ev=>{
    ev.stopPropagation();
    if(!field.readOnly) return;
    if(pressedBy === 'touch' || pressedBy === 'pen'){ typeOwn(); return; }
    openTbDrop(field, TB_SIZES.map(v=>({value: String(v), html: String(v), translate: false})),
      size.value, v=>{ size.value = v; size.dispatchEvent(new Event('change')); });
  });
  field.addEventListener('dblclick', ev=>{ ev.stopPropagation(); typeOwn(); });
  field.addEventListener('keydown', ev=>{
    ev.stopPropagation();
    if(field.readOnly) return;
    if(ev.key === 'Enter'){ ev.preventDefault(); settle(true); }
    else if(ev.key === 'Escape'){ ev.preventDefault(); field.value = field.dataset.was || ''; settle(false); }
  });
  field.addEventListener('blur', ()=> settle(true));
  bar.appendChild(field);
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.className = 'hex-reset tb-size-reset';
  reset.textContent = '⟲';
  reset.title = 'Back to the default size';
  keepsCaret(bar, reset);
  reset.addEventListener('click', ev=>{
    ev.stopPropagation();
    const surface = restoreToolbarSelection(bar) || surfaceForToolbar(bar);
    if(!surface) return;
    selectAllUnlessChosen(surface);
    applyRichCommand(surface, 'unsize');
    syncToolbarFace(bar);
  });
  bar.appendChild(reset);
}

/* With no words chosen, a face or a size is for the whole text — as both
   pickers' titles say, and as what they SHOW already assumes (see
   runsOfSelection). The commands work on the selection, and a bare caret
   gave them nothing to work on: the choice was quietly not made. */
function selectAllUnlessChosen(surface){
  const sel = window.getSelection && window.getSelection();
  if(!sel) return;
  if(sel.rangeCount){
    const r = sel.getRangeAt(0);
    if(!r.collapsed && surface.contains(r.commonAncestorContainer)) return;
  }
  surface.focus({preventScroll:true});
  const all = document.createRange();
  all.selectNodeContents(surface);
  sel.removeAllRanges();
  sel.addRange(all);
}
/* What the two pickers SHOW: the face and the size the text is actually
   set in.
 *
 * They used to be write-only — pick a face, watch it apply, and the picker
 * went straight back to saying "Face…", so nothing on the page ever told
 * you what a run was set in. Now they report: one face across everything
 * looked at shows that face, a mixture shows "custom", and nothing of
 * their own shows the placeholder. With no selection they describe the
 * whole text, which is what the entry-wide dropdown used to be for. */
/* What the text in this field is set in when nothing overrides it.
 *
 * With the entry-wide face and size controls gone, "the size of this text"
 * is a question the toolbar has to answer for itself — and the honest
 * answer for a run that carries no size of its own is the size it is
 * actually drawn at, not "nothing". Otherwise a plain label reported no
 * size at all, which read as the picker having lost track. */
function baseTypeFor(surface){
  const rec = [...richFields.entries()].find(([, v])=> v.surface === surface);
  const id = rec ? rec[0] : null;
  /* Which entry's own ink the ⟲ falls back to. The field that carries an
     entry's words is the in-node one now; the drawer's Label box, which
     used to be the other, is gone. */
  const ofNode = (id === 'nodeEditorText') && selectedId ? nodes.get(selectedId) : null;
  const langTab = surface && surface.classList && surface.classList.contains('lang-tab-text')
    && selectedId ? nodes.get(selectedId) : null;
  const n = ofNode || langTab;
  return {
    face: (n && n.font) || FONT_OPTIONS[0].key,
    size: (n && typeof n.fontSize === 'number') ? n.fontSize : NODE_FS
  };
}
function runsOfSelection(surface){
  const sel = window.getSelection && window.getSelection();
  let range = null;
  if(sel && sel.rangeCount){
    const r0 = sel.getRangeAt(0);
    if(!r0.collapsed && surface.contains(r0.commonAncestorContainer)) range = r0;
  }
  const out = [];
  const walk = (node, face, size)=>{
    Array.from(node.childNodes).forEach(child=>{
      if(child.nodeType === 3){
        if(!child.textContent || !/\S/.test(child.textContent)) return;
        if(range && !range.intersectsNode(child)) return;
        out.push({face, size});
        return;
      }
      if(child.nodeType !== 1) return;
      const f = fontKeyOfEl(child) || face, z = sizeOfEl(child) || size;
      /* A sticker and a citation are runs in their own right — a picture
         and a chip, not words. A sticker has no text inside it to find, so
         it contributed nothing at all and a phrase carrying one set larger
         reported a single size: the picker said 11.5 where it should have
         said "custom". A citation's own digits are not text anyone typed
         either, so it answers as one run rather than as its label. */
      if(child.dataset && (child.dataset.sticker || child.dataset.ref)){
        /* It has a SIZE — that is how either of them is enlarged — but no
           FACE: a picture is not set in a typeface, and counting one made
           the face picker report "custom" for a phrase that was all in one
           face with a sticker in it. Colour is already inert on both for
           the same reason; this is the same rule for type. */
        if(!range || range.intersectsNode(child)) out.push({face:null, size:z, noFace:true});
        return;
      }
      walk(child, f, z);
    });
  };
  walk(surface, null, null);
  return out;
}
function commonValue(list, pick){
  if(!list.length) return null;
  const first = pick(list[0]);
  return list.every(r=> pick(r) === first) ? (first === null ? '' : String(first)) : '__mixed__';
}
function syncToolbarFace(bar){
  if(!bar) return;
  const surface = surfaceForToolbar(bar);
  const face = bar.querySelector('.tb-font:not(.tb-size)');
  const size = bar.querySelector('.tb-size');
  if(face) fillFaceSelect(face);
  if(!surface){ if(face) face.value = ''; if(size) size.value = ''; showToolbarFace(bar); return; }
  const base = baseTypeFor(surface);
  // A run with nothing of its own is set in the field's own face and size,
  // and that is what the picker should say.
  const runs = runsOfSelection(surface).map(r=> ({
    face: r.face || base.face,
    size: r.size || base.size,
    noFace: !!r.noFace
  }));
  const put = (sel, v)=>{
    if(!sel) return;
    if(v === null){ sel.value = ''; return; }
    if(v === '__mixed__'){ sel.value = '__mixed__'; mark(sel); return; }
    /* A size typed by hand is a size, not a mixture: it is given an
       option of its own to be the value of. */
    if(sel === size && !isNaN(parseFloat(v)) && ![...sel.options].some(o=> o.value === v)){
      sel.querySelectorAll('option.tb-typed').forEach(o=> o.remove());
      const o = document.createElement('option');
      o.className = 'tb-typed'; o.hidden = true; o.value = v; o.textContent = v;
      sel.appendChild(o);
    }
    sel.value = [...sel.options].some(o=> o.value === v) ? v : '__mixed__';
    mark(sel);
  };
  /* Italics on the OPTION never showed: a closed select draws the selected
     option's label in the select's own type, not the option's, so the rule
     applied only inside the drop-down list — where "custom" is hidden and
     therefore never appears. The select itself has to carry it. */
  const mark = (sel)=> sel.classList.toggle('is-custom', sel.value === '__mixed__');
  /* An empty field is set in its own face and size, and says so rather
     than nothing — there is no "Face…" left to fall back on. */
  const faced = runs.filter(r=> !r.noFace);
  put(face, faced.length ? commonValue(faced, r=> r.face) : base.face);
  put(size, runs.length ? commonValue(runs, r=> r.size) : String(base.size));
  showToolbarFace(bar);
}
/* What the face button and the size box say: what the hidden selects
   hold — a face written in itself, a size as a number, and a mixture
   as "custom" or a dash, in italics. */
function showToolbarFace(bar){
  const face = bar.querySelector('.tb-font:not(.tb-size)');
  const size = bar.querySelector('.tb-size');
  const btn = bar.querySelector('.tb-face-btn .tb-face-name');
  const field = bar.querySelector('.tb-size-field');
  if(face && btn){
    const f = fontOptions().find(x=> x.key === face.value);
    btn.textContent = f ? faceName(f) : face.value === '__mixed__' ? 'custom' : '—';
    btn.style.fontFamily = f ? fontFamilyFor(f.key) : '';
    btn.parentNode.classList.toggle('is-custom', face.value === '__mixed__');
  }
  if(size && field && field.readOnly){
    field.value = size.value === '__mixed__' ? '' : size.value;
    field.placeholder = size.value === '__mixed__' ? '–' : '';
    field.classList.toggle('is-custom', size.value === '__mixed__');
  }
}
// Whichever toolbar owns this surface — matched by asking each of them,
// which is the same question the commands ask when they act.
function toolbarForSurface(surface){
  return [...document.querySelectorAll('.mini-toolbar')]
    .find(bar=> surfaceForToolbar(bar) === surface) || null;
}
document.addEventListener('selectionchange', ()=>{
  const sel = window.getSelection && window.getSelection();
  if(!sel || !sel.rangeCount) return;
  const host = sel.getRangeAt(0).commonAncestorContainer;
  const el0 = host && (host.nodeType === 1 ? host : host.parentElement);
  const surface = el0 && el0.closest && el0.closest('.rich-surface');
  if(!surface) return;
  const bar = toolbarForSurface(surface);
  syncToolbarFace(bar);
  syncToolbarLines(bar);
});
/* The same hold-and-restore the hex box uses, keyed by toolbar. */
const heldBarSelection = new Map();
function rememberToolbarSelection(bar){
  const surface = surfaceForToolbar(bar);
  const sel = window.getSelection && window.getSelection();
  if(!surface || !sel || !sel.rangeCount) return;
  const r = sel.getRangeAt(0);
  if(surface.contains(r.commonAncestorContainer)) heldBarSelection.set(bar, r.cloneRange());
}
function restoreToolbarSelection(bar){
  const surface = surfaceForToolbar(bar);
  if(!surface) return surface;
  // Live selection first, remembered one only as a fallback — same rule,
  // and for the same reason, as restoreSurfaceSelection above.
  const live = window.getSelection && window.getSelection();
  if(live && live.rangeCount){
    const r0 = live.getRangeAt(0);
    if(!r0.collapsed && surface.contains(r0.commonAncestorContainer)){
      heldBarSelection.delete(bar);
      return surface;
    }
  }
  const held = heldBarSelection.get(bar);
  if(!held) return surface;
  surface.focus({preventScroll:true});
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(held);
  return surface;
}
/* A rule under the words, and one through them.
 *
 * Each is a button that turns the line on and off, with the KIND of line
 * beside it — the same choice of line a connector offers. A citation is
 * exempt from both: it is a chip, not a word, and a rule drawn across a
 * number that points somewhere reads as a number that has been cancelled.
 * The style picker sits between the two buttons because it belongs to
 * whichever of them is on; changing it restyles whatever is already
 * there. */
function addLineButtons(bar){
  if(bar.querySelector('.tb-line-btn')) return;
  const target = bar.querySelector('[data-wrap-target]');
  if(!target) return;
  /* The kind of rule, held where it always was: one select both buttons
     share, hidden now, so changing it still restyles what is there. */
  const pick = document.createElement('select');
  pick.className = 'tb-line-style tb-native';
  pick.hidden = true;
  pick.title = 'What kind of rule';
  pick.innerHTML = Object.keys(LINE_STYLES)
    .map(k=> `<option value="${k}">${LINE_STYLES[k].label}</option>`).join('');
  pick.addEventListener('change', ev=>{
    ev.stopPropagation();
    /* Changing the kind restyles a rule that is already there rather than
       waiting to be asked again — which is what a picker beside a pressed
       button is understood to do. */
    const surface = restoreToolbarSelection(bar) || surfaceForToolbar(bar);
    if(!surface) return;
    /* It is the underline's kind: each rule keeps its own (25.11), and
       restyling one never touches the other. */
    const ub = bar.querySelector('.tb-line-under');
    if(ub) ub.dataset.rule = pick.value;
    if(lineStateOf(surface).under) applyRichCommand(surface, 'under', pick.value, true);
    syncToolbarLines(bar);
  });
  /* Each rule is one control of two halves, as a word processor draws it
     (the owner's list of 24.11): the letter turns the rule on and off and
     is drawn with the rule it will lay down, and the ▾ on its right drops
     the kinds of rule, each drawn — and picking one lays that rule down,
     or restyles the one already there. */
  const mk = (kind, glyph, title)=>{
    const wrap = document.createElement('span');
    wrap.className = 'tb-split tb-split-' + kind;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tb-line-btn tb-line-' + kind;
    b.innerHTML = glyph;
    b.title = title;
    b.setAttribute('translate', 'no');
    keepsCaret(bar, b);
    b.addEventListener('click', ev=>{
      ev.stopPropagation();
      const surface = restoreToolbarSelection(bar) || surfaceForToolbar(bar);
      if(!surface) return;
      applyRichCommand(surface, kind, b.dataset.rule || 'solid');
      syncToolbarLines(bar);
    });
    const caret = document.createElement('button');
    caret.type = 'button';
    caret.className = 'tb-split-caret';
    caret.title = 'What kind of rule';
    caret.innerHTML = CARET_SVG;
    keepsCaret(bar, caret);
    caret.addEventListener('click', ev=>{
      ev.stopPropagation();
      /* The kinds are the rules themselves, with nothing written on them
         (the owner's list of 25.11); the letter on the button is what
         shows the rule on words. */
      openTbDrop(caret, Object.keys(LINE_STYLES).map(k=>({
        value: k, translate: false, title: k,
        html: ruleSampleSvg(k)
      })), b.dataset.rule || 'solid', k=>{
        b.dataset.rule = k;
        if(kind === 'under') pick.value = k;
        const surface = restoreToolbarSelection(bar) || surfaceForToolbar(bar);
        if(!surface){ syncToolbarLines(bar); return; }
        const on = lineStateOf(surface)[kind];
        applyRichCommand(surface, kind, k, !!on);
        syncToolbarLines(bar);
      });
    });
    wrap.appendChild(b);
    wrap.appendChild(caret);
    return wrap;
  };
  const group = document.createElement('span');
  group.className = 'tb-line-group';
  group.appendChild(mk('under', '<span class="tb-rule-glyph">U</span>', 'Rule under the selected text'));
  group.appendChild(mk('strike', '<span class="tb-rule-glyph">ab</span>', 'Rule through the selected text'));
  /* Small capitals, after the strike (the owner's list of 29.11,
     evening): drawn as a capital beside a smaller one. */
  const caps = document.createElement('button');
  caps.type = 'button';
  caps.className = 'tb-caps-btn';
  caps.title = 'Small capitals';
  caps.setAttribute('translate', 'no');
  caps.innerHTML = '<span class="tb-caps-glyph"><span>A</span><span>A</span></span>';
  keepsCaret(bar, caps);
  caps.addEventListener('click', ev=>{
    ev.stopPropagation();
    const surface = restoreToolbarSelection(bar) || surfaceForToolbar(bar);
    if(!surface) return;
    applyRichCommand(surface, 'caps');
    syncToolbarLines(bar);
  });
  group.appendChild(caps);
  group.appendChild(pick);
  bar.appendChild(group);
  syncToolbarLines(bar);
}
/* Whether the selection already carries a rule, and of what kind. */
function lineStateOf(surface){
  const sel = window.getSelection && window.getSelection();
  let range = null;
  if(sel && sel.rangeCount){
    const r0 = sel.getRangeAt(0);
    if(!r0.collapsed && surface.contains(r0.commonAncestorContainer)) range = r0;
  }
  const out = {under:null, strike:null};
  /* Spaces are passed over while there are words to ask — a space beside
     a ruled word says nothing about the word — but a selection that IS
     spaces is asked about its spaces: skipped always, a ruled space read
     as unruled, and pressing the button again ruled it a second time
     instead of taking the rule off (the owner's list of 7.11). */
  let words = false;
  const walk = (node, u, k, spaces)=>{
    Array.from(node.childNodes).forEach(child=>{
      if(child.nodeType === 3){
        const t = child.textContent || '';
        if(!t || (!spaces && !/\S/.test(t))) return;
        if(range && !range.intersectsNode(child)) return;
        words = true;
        if(u) out.under = u;
        if(k) out.strike = k;
        return;
      }
      if(child.nodeType !== 1) return;
      walk(child, underOfEl(child) || u, strikeOfEl(child) || k, spaces);
    });
  };
  walk(surface, null, null, false);
  if(!words) walk(surface, null, null, true);
  return out;
}
/* Whether every word the selection holds is already in small capitals. */
function capsStateOf(surface){
  const sel = window.getSelection && window.getSelection();
  if(!sel || !sel.rangeCount) return false;
  const range = sel.getRangeAt(0);
  if(range.collapsed || !surface.contains(range.commonAncestorContainer)) return false;
  let any = false, all = true;
  const walk = (node, on)=> Array.from(node.childNodes).forEach(child=>{
    if(child.nodeType === 3){
      if(!/\S/.test(child.textContent || '') || !range.intersectsNode(child)) return;
      any = true; if(!on) all = false;
      return;
    }
    if(child.nodeType === 1) walk(child, on || capsOfEl(child));
  });
  walk(surface, false);
  return any && all;
}
function syncToolbarLines(bar){
  const surface = surfaceForToolbar(bar);
  const u = bar.querySelector('.tb-line-under'), k = bar.querySelector('.tb-line-strike');
  const pick = bar.querySelector('.tb-line-style');
  if(!u || !k) return;
  const st = surface ? lineStateOf(surface) : {under:null, strike:null};
  u.classList.toggle('on', !!st.under);
  const capsBtn = bar.querySelector('.tb-caps-btn');
  if(capsBtn) capsBtn.classList.toggle('on', !!surface && capsStateOf(surface));
  k.classList.toggle('on', !!st.strike);
  /* Each rule's kind is its own: the one under the selection, or the one
     last chosen for it. They used to share one, so picking a kind of
     underline restyled the strike as well (the owner's list of 25.11). */
  if(st.under) u.dataset.rule = st.under;
  if(st.strike) k.dataset.rule = st.strike;
  if(pick) pick.value = u.dataset.rule || 'solid';
  /* The letters wear the rule they would lay down. */
  [u, k].forEach(b=> b.style.setProperty('--rule', (LINE_STYLES[b.dataset.rule] || LINE_STYLES.solid).css));
}
/* A kind of rule drawn as the rule alone, for the list of kinds. */
function ruleSampleSvg(k){
  const ink = 'stroke="currentColor" fill="none" stroke-width="1.4"';
  const d = k === 'wavy' ? 'M2,6 q2.5,-4 5,0 t5,0 t5,0 t5,0 t5,0 t5,0 t5,0 t5,0'
          : 'M2,6 H42';
  const dash = k === 'dashed' ? ' stroke-dasharray="5 3"' : k === 'dotted' ? ' stroke-dasharray="1.4 2.4" stroke-linecap="round"' : '';
  const line = k === 'double'
    ? `<path d="M2,4 H42 M2,8 H42" ${ink} stroke-width="1.1"/>`
    : `<path d="${d}" ${ink}${dash}/>`;
  return `<svg class="tb-rule-sample" viewBox="0 0 44 12" width="44" height="12" aria-hidden="true">${line}</svg>`;
}
