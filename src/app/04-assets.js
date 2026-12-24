/* The sticker library: small square pictures dropped into any text like emoji.
   A flat list of {key, name, src}; texts refer by key. */
/* Embedded media for comments: figures standing in the text on lines of their
   own. A flat list of {key, name, kind, src}, referred to by key. Parsed
   everywhere but rendered only in documents (tokenizeLabel drops it elsewhere). */
const MEDIA_KINDS = new Set(['image', 'video', 'embed']);
/* Pictures kept beside the page as media/<sha256>.<ext>, named by their bytes:
   written once, shared, checkable by the service. The relative path resolves
   against the page, or on the site at the service (shownSrc); exports and
   chart pictures inline the bytes
   (inlineMediaRefs). SVG has no extension here and stays embedded: opened at
   its own address on the site its scripts would run (the service refuses it
   too, MEDIA_REF). */
const MEDIA_EXT = {
  'image/png':'png', 'image/jpeg':'jpg', 'image/gif':'gif', 'image/webp':'webp', 'image/avif':'avif',
  'image/bmp':'bmp', 'image/x-icon':'ico', 'image/vnd.microsoft.icon':'ico',
  'video/webm':'webm', 'video/mp4':'mp4', 'video/ogg':'ogv', 'video/quicktime':'mov',
  /* A face of the chart's own (05-render-text.js) is a file like a
     picture. A font runs nothing opened at its address. */
  'font/ttf':'ttf', 'font/otf':'otf', 'font/woff':'woff', 'font/woff2':'woff2'
};
/* Patterns live inside the function: part 02 asks before this part's consts
   exist. */
function mediaRefKind(src){
  const m = typeof src === 'string' && /^media\/[0-9a-f]{64}\.(png|jpg|gif|webp|avif|bmp|ico|webm|mp4|ogv|mov|ttf|otf|woff2?)$/.exec(src);
  return m ? (/^(webm|mp4|ogv|mov)$/.test(m[1]) ? 'video' : /^(ttf|otf|woff2?)$/.test(m[1]) ? 'font' : 'image') : null;
}
/* Lifts embedded pictures out of a text into their site files: data: URIs
   become paths, and the files not yet sent are returned. Tiny ones stay
   embedded. The header is read up to `;base64,` (a codecs parameter may hold a
   comma). */
const LIFT_MIN = 2048;
const DATA_URI_IN_TEXT = /data:((?:image|video|font)\/[A-Za-z0-9.+-]+)([^'"\\\s]*?);base64,([A-Za-z0-9+/]+=*)/g;
const MEDIA_REF_IN_TEXT = /media\/[0-9a-f]{64}\.(?:png|jpg|gif|webp|avif|bmp|ico|webm|mp4|ogv|mov|ttf|otf|woff2?)/g;
const liftedRefs = new Map();   // data: URI -> its path, once worked out
const mediaSent = new Set();    // paths the service has taken in this page's life
async function mediaRefOf(uri, mime, b64){
  if(liftedRefs.has(uri)) return liftedRefs.get(uri);
  const ext = MEDIA_EXT[mime.toLowerCase()];
  let ref = null;
  if(ext){
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for(let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const d = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    ref = 'media/' + Array.from(d, b => b.toString(16).padStart(2, '0')).join('') + '.' + ext;
  }
  liftedRefs.set(uri, ref);
  return ref;
}
async function liftMedia(parts){
  const out = {}, files = {}, uris = {};
  for(const name of Object.keys(parts)){
    const text = parts[name];
    if(typeof text !== 'string'){ out[name] = text; continue; }
    const swap = new Map();
    for(const m of text.matchAll(DATA_URI_IN_TEXT)){
      if(m[0].length < LIFT_MIN || swap.has(m[0])) continue;
      const ref = await mediaRefOf(m[0], m[1], m[3]);
      if(!ref) continue;
      swap.set(m[0], ref);
      uris[ref] = m[0];
      if(!mediaSent.has(ref)) files[ref] = m[3];
    }
    out[name] = swap.size ? text.replace(DATA_URI_IN_TEXT, u => swap.get(u) || u) : text;
  }
  // `uris`: each path and the bytes it stands for, so a chart that comes
  // back from the service with paths in it can be given its bytes again.
  return {parts: out, files, uris};
}
/* Back: paths replaced by their bytes, for a copy opened with no folder beside
   it. A file that cannot be fetched keeps its path. */
const refData = new Map();
function blobDataUrl(blob){
  return new Promise((ok, no)=>{
    const fr = new FileReader();
    fr.onload = ()=> ok(fr.result); fr.onerror = no;
    fr.readAsDataURL(blob);
  });
}
async function mediaRefData(ref){
  if(refData.has(ref)) return refData.get(ref);
  let uri = null;
  try{
    // Readers are shown a copy (tools/bake.py); what the owner takes away is the file.
    const token = ON_SITE && siteOwner && shownSrc(ref) !== ref && siteSession();
    const r = token ? await fetch(withQuery(shownSrc(ref), 'original'), {headers: {Authorization: 'Bearer ' + token}, cache: 'no-store'})
                    : await fetch(shownSrc(ref));
    if(r.ok){
      const ext = ref.slice(ref.lastIndexOf('.') + 1);
      const type = Object.keys(MEDIA_EXT).find(t => MEDIA_EXT[t] === ext);
      uri = await blobDataUrl(new Blob([await r.arrayBuffer()], {type}));
    }
  }catch(e){}
  if(uri) refData.set(ref, uri);
  return uri;
}
/* A reader's copy names the files at the site rather than carrying them:
   they are the site's to show, not the copy's to hand on. */
function mediaForCopy(text){
  return ON_SITE && readOnlyView
    ? Promise.resolve(String(text).replace(MEDIA_REF_IN_TEXT, r=> SITE_BASE + '/' + r))
    : inlineMediaRefs(text);
}
async function inlineMediaRefs(text){
  const refs = Array.from(new Set(String(text).match(MEDIA_REF_IN_TEXT) || []));
  if(!refs.length) return text;
  const got = new Map();
  for(const ref of refs){ const uri = await mediaRefData(ref); if(uri) got.set(ref, uri); }
  return String(text).replace(MEDIA_REF_IN_TEXT, r => got.get(r) || r);
}
/* Video from other sites, kept as that site's player address and shown in a
   frame. Only these hosts; site_policy in build.py keeps the same list. */
const VIDEO_EMBEDS = [
  // YouTube, without its cookies until the clip is played.
  {re: /^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/i,
   src: id=> 'https://www.youtube-nocookie.com/embed/' + id, thumb: id=> 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg', name: 'YouTube'},
  {re: /^https?:\/\/(?:www\.)?vimeo\.com\/(?:video\/)?(\d+)/i, src: id=> 'https://player.vimeo.com/video/' + id, name: 'Vimeo'},
  {re: /^https?:\/\/player\.vimeo\.com\/video\/(\d+)/i, src: id=> 'https://player.vimeo.com/video/' + id, name: 'Vimeo'},
  {re: /^https?:\/\/(?:www\.)?rutube\.ru\/(?:video|play\/embed)\/([0-9a-f]{32})/i, src: id=> 'https://rutube.ru/play/embed/' + id, name: 'Rutube'},
  {re: /^https?:\/\/(?:www\.)?dailymotion\.com\/(?:embed\/)?video\/([a-z0-9]+)/i, src: id=> 'https://www.dailymotion.com/embed/video/' + id, name: 'Dailymotion'},
  {re: /^https?:\/\/(?:www\.)?(?:vk\.com|vkvideo\.ru)\/video(-?\d+)_(\d+)/i, src: (o, id)=> `https://vkvideo.ru/video_ext.php?oid=${o}&id=${id}`, name: 'VK Video'}
];
/* What a link to a clip elsewhere is, or null: the player's address, a
   still for My files where the site gives one, and the site's name. */
function videoEmbedOf(url){
  const u = String(url || '').trim();
  for(const e of VIDEO_EMBEDS){
    const m = e.re.exec(u);
    if(m) return {src: e.src(m[1], m[2]), thumb: e.thumb ? e.thumb(m[1]) : null, site: e.name};
  }
  return null;
}
/* …and back, from the player's address a figure keeps. */
function embedOfSrc(src){
  const s = String(src || '');
  for(const e of VIDEO_EMBEDS){
    const probe = e.src('\u0000', '\u0001');
    const head = probe.slice(0, probe.indexOf('\u0000'));
    if(head && s.startsWith(head)){
      const yt = /youtube-nocookie\.com\/embed\/([\w-]{11})/.exec(s);
      return {src: s, thumb: yt && e.thumb ? e.thumb(yt[1]) : null, site: e.name};
    }
  }
  return null;
}
function sanitizeMedia(list){
  const seen = new Set(), out = [];
  (Array.isArray(list) ? list : []).forEach(m=>{
    if(!m || typeof m !== 'object') return;
    const key = typeof m.key === 'string' ? m.key.trim() : '';
    if(!key || !/^[A-Za-z0-9_-]+$/.test(key) || seen.has(key)) return;
    const src = typeof m.src === 'string' ? m.src.trim() : '';
    if(!mediaSrcOk(src)) return;
    // A frame is let in only from the players VIDEO_EMBEDS names.
    if(m.kind === 'embed' && !embedOfSrc(src)) return;
    seen.add(key);
    const kept = {key, name: typeof m.name === 'string' ? m.name : key,
                  kind: MEDIA_KINDS.has(m.kind) ? m.kind : 'image', src};
    /* A drive picture is kept lighter with its original's address beside it; a
       drive clip keeps its first frame as a poster. */
    const original = typeof m.original === 'string' ? m.original.trim() : '';
    if(kept.kind === 'image' && original && mediaSrcOk(original) && /^https:/i.test(original)) kept.original = original;
    const poster = typeof m.poster === 'string' ? m.poster.trim() : '';
    if(kept.kind === 'video' && poster && pictureSrcOk(poster)) kept.poster = poster;
    ['holder', 'basis'].forEach(k=>{ const v = typeof m[k] === 'string' ? m[k].trim().slice(0, 2000) : ''; if(v) kept[k] = v; });
    out.push(kept);
  });
  return out;
}
/* A figure is data: (embedded) or http(s) (linked); anything else is refused,
   since a chart may come from someone else. */
function mediaSrcOk(src){
  if(typeof src !== 'string' || !src) return false;
  // A face is not a figure: see fontSrcOk.
  if(mediaRefKind(src)) return mediaRefKind(src) !== 'font';
  /* Embedded: split at `;base64,`, since a header may carry parameters with
     commas. */
  const at = src.indexOf(';base64,');
  if(at > 5 && src.slice(0, 5).toLowerCase() === 'data:'){
    return /^(image|video)\/[a-z0-9.+-]+/i.test(src.slice(5, at));
  }
  return !!safeUrl(src) && /^https?:/i.test(safeUrl(src));
}
/* The same rule for every picture (stickers, portraits): embedded or http(s)
   only. Videos are figures only. */
function pictureSrcOk(src){
  if(!mediaSrcOk(src)) return false;
  if(mediaRefKind(src)) return mediaRefKind(src) === 'image';
  const at = src.indexOf(';base64,');
  if(at > 5 && src.slice(0, 5).toLowerCase() === 'data:'){
    return /^image\//i.test(src.slice(5, at));
  }
  return true;
}
/* A foreign sticker library on the same terms; a bad item is dropped, not
   refused. */
function sanitizeStickers(list){
  const seen = new Set(), out = [];
  (Array.isArray(list) ? list : []).forEach(s=>{
    if(!s || typeof s !== 'object') return;
    const key = typeof s.key === 'string' ? s.key.trim() : '';
    // A key the {{s:key}} token can name.
    if(!key || !/^[A-Za-z0-9_-]+$/.test(key) || seen.has(key)) return;
    const src = typeof s.src === 'string' ? s.src.trim() : '';
    if(!pictureSrcOk(src)) return;
    seen.add(key);
    const kept = {key, name: typeof s.name === 'string' ? s.name : key, src};
    if(pictureAnimOf(s.anim)) kept.anim = s.anim;
    out.push(kept);
  });
  return out;
}
const mediaMap = new Map();
function rebuildMediaMap(){
  mediaMap.clear();
  (typeof MEDIA !== 'undefined' ? MEDIA : []).forEach(m=>{
    if(m && m.key && m.src) mediaMap.set(m.key, m);
  });
}
rebuildMediaMap();
function mediaOf(key){ return mediaMap.get(key) || null; }
/* The media record for a picture's address, so opening it can find the
   original. */
function mediaOfSrc(src){
  if(!src) return null;
  for(const m of mediaMap.values()) if(m.src === src) return m;
  return null;
}
function uniqueMediaKey(base){
  let k = String(base || 'fig').toLowerCase().replace(/[^a-z0-9_-]+/g, '-')
            .replace(/^-+|-+$/g, '').slice(0, 24) || 'fig';
  if(!mediaMap.has(k)) return k;
  let i = 2;
  while(mediaMap.has(k + '-' + i)) i++;
  return k + '-' + i;
}
/* One figure as HTML: contenteditable=false so the caret steps over it, and it
   carries its key for the writer. */
/* Figure width bounds, as a percentage of the column. */
const FIGURE_MIN_W = 10;
function clampFigureWidth(v){
  const n = Math.round(Number(v));
  if(!Number.isFinite(n)) return null;
  return Math.max(FIGURE_MIN_W, Math.min(100, n));
}
function mediaFigureHtml(key, width){
  const m = mediaOf(key);
  if(!m){
    return `<span class="media-missing" data-media="${escapeHtml(key)}" contenteditable="false"` +
           ` title="This figure is no longer in the chart">\u25a2 figure</span>`;
  }
  const cap = escapeHtml(m.name || key);
  /* An embed plays in its site's player, only for hosts VIDEO_EMBEDS names
     (embedOfSrc). */
  const emb = m.kind === 'embed' ? embedOfSrc(m.src) : null;
  if(m.kind === 'embed' && !emb){
    return `<span class="media-missing" data-media="${escapeHtml(key)}" contenteditable="false">\u25a2 ${cap}</span>`;
  }
  const inner = emb
    ? `<span class="rich-embed"><iframe src="${escapeHtml(emb.src)}" title="${cap}" loading="lazy"` +
      ` allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen` +
      ` referrerpolicy="strict-origin-when-cross-origin"></iframe></span>`
    : m.kind === 'video'
    ? `<video src="${escapeHtml(shownSrc(m.src))}"${m.poster ? ` poster="${escapeHtml(shownSrc(m.poster))}"` : ''} controls controlslist="nodownload" disablepictureinpicture preload="metadata" playsinline></video>`
    : `<img src="${escapeHtml(shownSrc(m.src))}" alt="${cap}">`;
  const w = clampFigureWidth(width);
  /* Width in the style for the reader and in data-w for the writer, which never
     parses a style string. */
  const sized = w ? ` data-w="${w}" style="width:${w}%"` : '';
  return `<span class="rich-figure" data-media="${escapeHtml(key)}"${sized} contenteditable="false"` +
         ` title="${cap}${m.holder ? ' \u2014 \u00a9 ' + escapeHtml(m.holder) : ''}">${inner}<i class="fig-grip"></i></span>`;
}
const stickerMap = new Map();
function rebuildStickerMap(){
  stickerMap.clear();
  (typeof STICKERS !== 'undefined' ? STICKERS : []).forEach(s=>{
    if(s && s.key && s.src) stickerMap.set(s.key, s);
  });
}
rebuildStickerMap();
function stickerSrc(key){ const s = stickerMap.get(key); return s ? s.src : null; }
function stickerName(key){ const s = stickerMap.get(key); return s ? (s.name || key) : key; }
function stickerImgHtml(key){
  const src = stickerSrc(key);
  /* A sticker whose picture is gone keeps its key, so re-adding the picture
     brings it back. */
  if(!src) return `<span class="sticker-missing-inline" data-sticker="${escapeHtml(key)}" title="This sticker is no longer in the library">▢</span>`;
  return `<img class="sticker-inline" data-sticker="${escapeHtml(key)}" src="${escapeHtml(shownSrc(src))}" alt="${escapeHtml(stickerName(key))}">`;
}
/* A citation in an editor is an atomic chip: shows the current number, carries
   the key (see richHtmlToMarkup). */
function refChipHtml(key){
  const c = refColor();
  const css = (c ? `color:${c};` : '') + refFaceCss();
  const style = css ? ` style="${escapeHtml(css)}"` : '';
  return `<span class="ref-chip" data-ref="${escapeHtml(key)}" contenteditable="false"${style} title="${escapeHtml(refTitle(key))}">${escapeHtml(refMarkText(key))}</span>`;
}
function refTitle(key){
  const i = refIndex(key);
  if(i < 0) return 'This reference no longer exists';
  return refBodyText(REFS[i]) || 'Reference ' + refNumberText(i+1);
}
/* One run list as editor HTML (inlineToHtml applies it to a label; a reading's
   halves go through it too). */
/* What a reading's half adds beyond the run around it: writing the inherited
   part again would grow the markup on every edit. */
function rubyHalfRuns(unit, runs){
  const OWN = ['bold','italic','color','font','size','under','strike','caps'];
  return (runs || []).map(rt=>{
    const c = Object.assign({}, rt);
    OWN.forEach(k=>{ if(unit[k] !== undefined && c[k] === unit[k]) delete c[k]; });
    return c;
  });
}
function runsToHtml(runs){
  return (runs || []).map(runToHtml).join('');
}
/* HTML is the one place a figure can actually be shown, so this is the one
   reader that asks for them. */
function inlineToHtml(label){
  return runsToHtml(tokenizeLabel(label, {media:true}));
}
function runToHtml(t){
  {
    /* Everything the run carries, outside in. Stickers and citations ignore
       bold, italic and colour, but take size (drawn in em). */
    const inner =
      t.type === 'ref' ? refChipHtml(t.key) :
      t.type === 'media' ? mediaFigureHtml(t.key, t.w) :
      t.type === 'sticker' ? stickerImgHtml(t.key) :
      t.type === 'ruby'
        ? `<ruby>${runsToHtml(rubyHalfRuns(t, t.baseRuns))}` +
          `<rt>${runsToHtml(t.annoRuns)}</rt></ruby>` :
      escapeHtml(t.text);
    /* A figure takes no run dressing; it is sized to its column. */
    if(t.type === 'media') return inner;
    if(t.type === 'ref' || t.type === 'sticker'){
      return t.size
        ? `<span style="font-size:${t.size}px" data-size="${t.size}">${inner}</span>`
        : inner;
    }
    let html = inner;
    /* Underline and strike of different kinds are two nested boxes. */
    const ruled = (lines, kind, attrs, inner)=>
      `<span style="text-decoration-line:${lines};text-decoration-style:${(LINE_STYLES[kind] || LINE_STYLES.solid).css}"${attrs}>${inner}</span>`;
    if(t.under && t.strike && t.under !== t.strike){
      html = ruled('line-through', t.strike, ` data-strike="${escapeHtml(t.strike)}"`, html);
      html = ruled('underline', t.under, ` data-under="${escapeHtml(t.under)}"`, html);
    } else if(t.under || t.strike){
      const lines = [t.under ? 'underline' : '', t.strike ? 'line-through' : ''].filter(Boolean);
      html = ruled(lines.join(' '), t.under || t.strike,
             `${t.under ? ` data-under="${escapeHtml(t.under)}"` : ''}` +
             `${t.strike ? ` data-strike="${escapeHtml(t.strike)}"` : ''}`, html);
    }
    if(t.caps) html = `<span style="font-variant:small-caps" data-caps="1">${html}</span>`;
    if(t.italic) html = `<i>${html}</i>`;
    if(t.bold) html = `<b>${html}</b>`;
    if(t.size) html = `<span style="font-size:${t.size}px" data-size="${t.size}">${html}</span>`;
    if(t.font) html = `<span style="font-family:${escapeHtml(fontFamilyFor(t.font))}" data-font="${escapeHtml(t.font)}">${html}</span>`;
    if(t.color) html = `<span style="color:${escapeHtml(t.color)}">${html}</span>`;
    return html;
  }
}


/* How a moving picture moves: always (absent), never, or on hover. Asked of
   entry pictures and stickers. A function because part 02 asks it first. */
function pictureAnimOf(v){ return v === 'still' || v === 'hover' ? v : null; }

/* Whether a picture is animated, read from its header bytes (GIF; WebP's VP8X
   bit; PNG's acTL). Files beside the page are asked once; foreign pictures are
   judged by being a GIF. */
const pictureMovesKnown = new Map();
function animatedBytes(b){
  const at = (i, word)=> [...word].every((ch, k)=> b[i + k] === ch.charCodeAt(0));
  if(at(0, 'GIF8')) return true;
  if(at(0, 'RIFF') && at(8, 'WEBP')) return at(12, 'VP8X') && !!(b[20] & 0x02);
  if(b[0] === 0x89 && at(1, 'PNG')){
    for(let i = 8; i + 4 <= b.length; i++){
      if(at(i, 'acTL')) return true;
      if(at(i, 'IDAT')) return false;
    }
  }
  return false;
}
function pictureMoves(src){
  if(typeof src !== 'string' || !src) return false;
  if(pictureMovesKnown.has(src)) return pictureMovesKnown.get(src);
  let moves = false;
  const at = src.indexOf(';base64,');
  if(at > 5 && /^data:image\//i.test(src)){
    try{
      // A whole number of base64 quads, so the head decodes on its own.
      const head = atob(src.slice(at + 8, at + 8 + 5460));
      moves = animatedBytes(Uint8Array.from(head, ch=> ch.charCodeAt(0)));
    }catch(e){ moves = false; }
  } else if(/\.gif(?:[?#]|$)/i.test(src)){
    moves = true;
  } else if(mediaRefKind(src) === 'image' && /\.(png|webp)$/.test(src)){
    pictureMovesKnown.set(src, false);
    fetch(src).then(r=> r.ok ? r.arrayBuffer() : null).then(buf=>{
      if(!buf || !animatedBytes(new Uint8Array(buf, 0, Math.min(buf.byteLength, 4096)))) return;
      pictureMovesKnown.set(src, true);
    }).catch(()=>{});
    return false;
  }
  pictureMovesKnown.set(src, moves);
  return moves;
}

/* The same for a file being chosen: an animated picture is kept as it came,
   since a canvas keeps one frame. */
function fileMoves(file){
  if(!file) return Promise.resolve(false);
  if(/gif/i.test(file.type)) return Promise.resolve(true);
  if(!/png|webp/i.test(file.type) || !file.slice) return Promise.resolve(false);
  return file.slice(0, 4096).arrayBuffer()
    .then(buf=> animatedBytes(new Uint8Array(buf)), ()=> false);
}

/* First frames of moving pictures, drawn once on a canvas per source. A tainted
   (foreign) canvas leaves the picture moving. */
const stillFrames = new Map();   // src -> {url, failed, waiting: [fn]}
function stillFrameOf(src, done){
  let f = stillFrames.get(src);
  if(f && (f.url || f.failed)){ done(f.url || null); return; }
  if(f){ f.waiting.push(done); return; }
  f = {url: null, failed: false, waiting: [done]};
  stillFrames.set(src, f);
  const settle = ()=>{ const w = f.waiting; f.waiting = []; w.forEach(fn=> fn(f.url)); };
  const img = new Image();
  img.onload = ()=>{
    try{
      const c = document.createElement('canvas');
      c.width = img.naturalWidth || 1; c.height = img.naturalHeight || 1;
      c.getContext('2d').drawImage(img, 0, 0);
      f.url = c.toDataURL('image/png');
    }catch(e){ f.failed = true; }
    settle();
  };
  img.onerror = ()=>{ f.failed = true; settle(); };
  if(shownSrc(src) !== src) img.crossOrigin = 'anonymous';
  img.src = shownSrc(src);
}

/* Gives every chart <image> its picture and motion: still and hover draw the
   first frame, hover plays while the pointer is over its owner. Hidden until
   the first frame is ready. */
function wearPicture(img, src, mode){
  const put = (u)=>{
    u = shownSrc(u);
    img.setAttributeNS('http://www.w3.org/1999/xlink', 'href', u);
    img.setAttribute('href', u);
  };
  mode = pictureAnimOf(mode);
  if(!mode){ put(src); return; }
  img.dataset.anim = mode;
  img.dataset.src = src;
  const known = stillFrames.get(src);
  if(known && (known.url || known.failed)){ put(known.url || src); return; }
  img.style.visibility = 'hidden';
  stillFrameOf(src, (url)=>{
    if(!img.dataset.playing) put(url || src);
    img.style.visibility = '';
  });
}
/* One listener for hover-play: the pointer's target is followed up to its
   owner; on touch, for as long as the finger is down. */
let animHoverHost = null;
function playHostPictures(host, on){
  if(!host) return;
  host.querySelectorAll('image[data-anim="hover"]').forEach(img=>{
    const f = stillFrames.get(img.dataset.src);
    const u = shownSrc(on ? img.dataset.src : (f && f.url) || img.dataset.src);
    if(on) img.dataset.playing = '1'; else delete img.dataset.playing;
    img.setAttributeNS('http://www.w3.org/1999/xlink', 'href', u);
    img.setAttribute('href', u);
  });
}
document.addEventListener('pointerover', (ev)=>{
  const t = ev.target;
  let host = (t && t.closest) ? t.closest('g.node, g.edge-note, g.bio-card-g') : null;
  /* The picture's player stands over the picture, so reaching for it keeps the
     picture playing. */
  if(!host && t && t.closest && t.closest('#picturePlayer') && picturePlayerFor)
    host = qNode(`.node[data-id="${CSS.escape(picturePlayerFor)}"]`);
  if(host === animHoverHost) return;
  playHostPictures(animHoverHost, false);
  animHoverHost = host;
  playHostPictures(host, true);
});
