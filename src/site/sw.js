/* The site, kept on the device.
 *
 * Installed from the home screen, the chart has to open where there is no
 * signal. This worker keeps a copy of the page and answers with it when
 * the network cannot — and ONLY then. The page is asked of the network
 * first, every time, because a copy that is behind the repository is the
 * one thing a Save must not be made from (see 36-site-owner.js): a page
 * served from the cache while the site has moved on would open as the
 * owner's editor on an old chart.
 *
 * A network that is merely slow is waited for a few seconds and no more;
 * then the kept copy is shown, and the network's answer, when it comes,
 * still replaces the copy for next time. The page itself says when the
 * repository has moved past it, so that copy never saves over anything.
 *
 * The pictures beside the page are the exception, and kept the other way
 * round, and let go once no page names them: see aPicture. So are the program and the stylesheet, which are
 * files beside the page named by their hash (build_site in build.py) and
 * kept the same way, for the same reason: see keepWhatThePageNames.
 *
 * What it does not touch: anything on another origin — the write service,
 * whose every answer has to be live, and the webfonts, which the page does
 * without when they cannot be had — but the pictures the service passes on,
 * named by their bytes like those beside the page.
 */
const CACHE = 'rizomatica-site-4';
const PAGE = new URL('./', self.location).href;
const SHELL = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
const PATIENCE = 4000;

self.addEventListener('install', ev => {
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)
    .then(() => c.match(PAGE)).then(res => res && res.text()).then(text => text && keepWhatThePageNames(c, text)))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', ev => {
  ev.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', ev => {
  const req = ev.request;
  if(req.method !== 'GET') return;
  const url = new URL(req.url);
  if(url.origin !== self.location.origin){
    if(MEDIA.test(url.pathname) && !url.search) ev.respondWith(aPicture(req, ev));
    return;
  }
  /* The chart's own address, and only it. Every navigation used to get the
     chart, so any other page put beside it on the site — a 404, a second
     page — could never be reached once this worker was installed; and
     nothing told whoever typed the address wrong. */
  const here = url.href.split(/[?#]/)[0];
  if(here === PAGE || here === PAGE + 'index.html'){
    ev.respondWith(thePage());
    return;
  }
  if(req.mode === 'navigate') return;
  if(MEDIA.test(url.pathname) || HASHED.test(url.pathname) || VERSIONS.test(url.pathname) || EDITOR.test(url.pathname)){
    ev.respondWith(aPicture(req, ev));
    return;
  }
  ev.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});

/* A picture beside the chart is named by the hash of its bytes, so the copy
   kept is never behind: it is asked of the cache first, and kept the first
   time it is fetched — which is what lets a chart opened with no signal
   still show the pictures it showed the last time.

   A clip is asked for in pieces, by Range, and the network answers each
   with a 206 that is no use to keep. So a piece asked of the network is
   handed over as it came and the whole file is fetched beside it to keep;
   and a piece asked of a kept file is cut from it (piece). Answering a
   Range with the whole file and a 200, as this did, is what Chrome
   forgives and Safari does not: it plays nothing. */
const MEDIA = /\/media\/[0-9a-f]{64}\.[a-z0-9]+$/;
function aPicture(req, ev){
  const range = req.headers.get('range');
  return caches.open(CACHE).then(c => c.match(req.url).then(hit => {
    if(hit) return range ? piece(hit, range) : hit;
    // The service's pictures are asked for openly, so the answer can be kept.
    const ask = new URL(req.url).origin === self.location.origin ? req
      : new Request(req.url, {mode: 'cors', credentials: 'omit', headers: range ? {Range: range} : {}});
    return fetch(ask).then(res => {
      // The service says when what it passed on is only for now (worker/media.js).
      if(ask !== req && !/immutable/.test(res.headers.get('Cache-Control') || '')) return res;
      if(res.status === 200){
        const stored = c.put(req.url, res.clone()).then(() => keepLastTwo(c, req.url)).catch(() => {});
        if(ev) ev.waitUntil(stored);
      }
      else if(res.status === 206 && ev) ev.waitUntil(fetch(req.url, {mode: 'cors', credentials: 'omit'}).then(whole => whole.status === 200 && c.put(req.url, whole)).catch(() => {}));
      return res;
    });
  }));
}
/* The bytes a Range asks for, from a whole kept file, as a server answers:
   206 with Content-Range, or 416 when they are past its end. One range
   only, which is all a media element asks for; anything else gets the
   whole file, as before. */
function piece(whole, range){
  const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if(!m || (m[1] === '' && m[2] === '')) return whole;
  return whole.arrayBuffer().then(buf => {
    const size = buf.byteLength;
    let start, end;
    if(m[1] === ''){ start = Math.max(0, size - Number(m[2])); end = size - 1; }
    else { start = Number(m[1]); end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1); }
    if(start >= size || start > end) return new Response(null, {status: 416, headers: {'Content-Range': `bytes */${size}`}});
    return new Response(buf.slice(start, end + 1), {status: 206, headers: {
      'Content-Type': whole.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes'}});
  });
}

/* The program and the stylesheet, by the names the page gives them: the
   only files the page cannot open without. The worker is installed after
   the page has already fetched them past it, so the page is read for their
   names and they are kept as soon as there is a page to read.

   When a newer page names newer ones, what neither it nor the page it
   replaces names is let go: a name is what its bytes are, so nobody will
   ask for it again. The page it replaces is spared because it may be the
   one on screen — shown from here while the network was slow — and still
   about to ask for its own. */
/* The version log, which the program fetches the first time the history
   in About is unfolded (build.py, lift_version_log). Named by its bytes
   too, and kept the same way once it has been read, so the history opens
   with no signal after it has opened once. It is not let go with the
   program: a release changes it, and releases are few. */
const VERSIONS = /\/versions\.[0-9a-f]{16}\.js$/;
/* The editing parts, which the program fetches only for the owner
   (build.py, LAZY_PARTS). Kept the same way once fetched, which is what
   lets the owner edit with no signal after editing once with one. */
const EDITOR = /\/editor\.[0-9a-f]{16}\.js$/;
/* No page names those two (the program does), so they are let go by
   age instead: of each, the one just fetched and the one before it are
   kept — the newest program's, and the one a page still on screen may
   ask for. "Releases are few" was said of them, and then there were
   thirteen in a fortnight: every one left the owner's device another
   editor of 300 KB, for good (7.12). The cache lists in the order things
   were put in it, which is the order they were fetched. */
function keepLastTwo(c, url){
  const kind = [EDITOR, VERSIONS].find(re => re.test(new URL(url).pathname));
  if(!kind) return Promise.resolve();
  return c.keys().then(keys => {
    const same = keys.filter(k => kind.test(new URL(k.url).pathname) && k.url !== url);
    return Promise.all(same.slice(0, Math.max(0, same.length - 1)).map(k => c.delete(k)));
  });
}
const HASHED = /\/(?:app|style)\.[0-9a-f]{16}\.(?:js|css)$/;
const namedIn = text => [...String(text || '').matchAll(/(?:src|href)="((?:app|style)\.[0-9a-f]{16}\.(?:js|css))" data-inline/g)]
  .map(m => new URL(m[1], PAGE).href);
/* Pictures are let go the same way, by what the two pages' charts name.
   They are not fetched ahead: a picture is kept once it has been shown. A
   picture taken off the chart used to stay on the device for good. */
const mediaIn = text => [...String(text || '').matchAll(/media\/[0-9a-f]{64}\.[a-z0-9]+/g)].map(m => m[0]);
const mediaName = at => at.slice(at.lastIndexOf('media/'));
function keepWhatThePageNames(c, text, before){
  const names = namedIn(text), spared = names.concat(namedIn(before));
  if(!names.length) return Promise.resolve();
  const pictures = new Set(mediaIn(text).concat(mediaIn(before)));
  return Promise.all(names.map(u => c.match(u).then(hit => hit || c.add(u))))
    .then(() => c.keys())
    .then(keys => Promise.all(keys.filter(k => {
      const at = new URL(k.url).pathname;
      return HASHED.test(at) ? spared.indexOf(k.url) < 0 : MEDIA.test(at) && !pictures.has(mediaName(at));
    }).map(k => c.delete(k))));
}

/* Every address in the site is the one page, kept under one key: the
   sign-in hands its session back as a fragment on the page's address, and
   a reader may arrive with a query on it. */
function thePage(){
  const fresh = fetch(PAGE, {cache: 'no-cache', credentials: 'same-origin'}).then(res => {
    if(res.ok){
      const copy = res.clone(), read = res.clone();
      caches.open(CACHE).then(c => c.match(PAGE).then(old => old ? old.text() : '').then(before =>
        c.put(PAGE, copy).then(() => read.text()).then(text => keepWhatThePageNames(c, text, before)))).catch(() => {});
    }
    return res;
  });
  const kept = () => caches.match(PAGE);
  return new Promise(resolve => {
    let done = false;
    const give = res => { if(!done && res){ done = true; resolve(res); } };
    const timer = setTimeout(() => kept().then(give), PATIENCE);
    fresh.then(res => { clearTimeout(timer); give(res); },
               () => { clearTimeout(timer); kept().then(res => give(res || Response.error())); });
  });
}
