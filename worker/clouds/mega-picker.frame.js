/* The frame's own program. Plain script: it runs on this service's
   address, where the policy lets in nothing but itself and megajs. */
const MEDIA = /\.(jpe?g|png|gif|webp|avif|bmp|mp4|m4v|webm|mov|ogv)$/i;
const PICS = /\.(jpe?g|png|gif|webp|avif|bmp)$/i;
let storage = null, picked = new Map(), shownDir = null, seen = null;
const fa = {};
const app = () => document.getElementById('app');
function megaSay(t, bad){ app().innerHTML = '<p id="say"></p>'; const p = document.getElementById('say'); p.textContent = t; if(bad) p.className = 'err'; }
function tell(msg){ if(window.parent !== window) window.parent.postMessage(msg, conf.origin); }
/* The ticket, from the page that framed this one and from it alone. */
let ticket = null;
const ticketCame = new Promise(got => {
  window.addEventListener('message', ev => {
    if(ev.origin !== conf.origin || ev.source !== window.parent || !ev.data || typeof ev.data.rizomaticaMegaTicket !== 'string') return;
    ticket = ev.data.rizomaticaMegaTicket;
    got();
  });
});
/* Closed, the frame is kept hidden so previews keep coming; with no cell in
   view, the rest of the last folder is asked for at once (`askRest`). */
let askRest = null;
window.addEventListener('message', ev => {
  if(ev.origin !== conf.origin || ev.source !== window.parent || !ev.data || ev.data.rizomaticaMegaShown !== false) return;
  if(askRest) askRest();
});
tell({rizomaticaMegaReady: true});
const b64 = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while(s.length % 4) s += '='; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
/* The calls megajs makes for the folders carry each file's attributes,
   its preview's handle among them, which megajs does not keep. */
let nodes = [], treeSn = null;
function watch(api){
  const ask = api.request.bind(api);
  api.request = (json, cb, retry) => {
    /* Ask for the whole tree (r:1), as MEGA's own client does; otherwise MEGA
       answered with the roots alone. */
    if(json && json.a === 'f' && !json.n) json.r = 1;
    return ask(json, (err, res) => {
    if(!err && json && json.a === 'f' && res && Array.isArray(res.f)){
      if(!json.n){ nodes = res.f; treeSn = res.sn || null; }
      res.f.forEach(n => { if(n && n.fa) fa[n.h] = n.fa; });
    }
    if(cb) cb(err, res);
  }, retry);
  };
}
/* MEGA's 'f' is a snapshot (sn), and changes since come as a stream that megajs
   reads only on a kept-open connection. The owner's files all came in that
   stream, so it is read here up to now and fed to megajs's own 'sc' handler. */
async function catchUp(){
  const api = storage.api;
  let sn = treeSn;
  for(let i = 0; sn && i < 60; i++){
    const res = await fetch(api.gateway + 'sc?' + new URLSearchParams({sn, ssl: 1, sid: api.sid}), {method: 'POST'});
    const got = await res.json().catch(() => null);
    if(!got || typeof got !== 'object') return;
    if(Array.isArray(got.a) && got.a.length){
      /* …keeping each node's attributes as megajs's watch does, or such files
         show no preview. An 'fa' (attributes only) counts too. */
      got.a.forEach(p => {
        if(p && p.a === 't' && p.t && Array.isArray(p.t.f)){
          nodes = nodes.concat(p.t.f);
          p.t.f.forEach(n => { if(n && n.fa) fa[n.h] = n.fa; });
        }
        if(p && p.a === 'fa' && p.n && typeof p.fa === 'string') fa[p.n] = p.fa;
      });
      // One at a time, and none that would trip megajs's reader: a node
      // deleted in the stream that it never had, or a move of a root.
      got.a.forEach(p => {
        if(p && p.a === 'd' && !(storage.files || {})[p.n]) return;
        try{ api.emit('sc', [p]); }catch(e){}
      });
    }
    if(got.w || !got.sn || got.sn === sn) return;
    sn = got.sn;
  }
}
/* Should MEGA still send its roots alone, each is asked for what is
   under it, and that is read as megajs reads the rest. */
async function ensureTree(){
  if(nodes.some(n => n && n.t < 2)) return;
  for(const m of (storage.mounts || []).slice()){
    try{
      const res = await storage.api.request({a: 'f', c: 1, r: 1, n: m.nodeId});
      const more = (res && Array.isArray(res.f) ? res.f : []).filter(n => n && n.h !== m.nodeId);
      more.forEach(n => storage._importFile(n));
      nodes = nodes.concat(more);
    }catch(e){}
  }
}
/* megajs hangs a node only if its parent came first, which MEGA does not
   promise; so every node is hung after loading. */
function linkAll(){
  const files = storage.files || {};
  for(const n of nodes){
    const f = n && files[n.h], up = n && n.p && files[n.p];
    if(!f || !up || !up.children) continue;
    if(f.parent !== up) f.parent = up;
    if(!up.children.includes(f)) up.children.push(f);
  }
  /* Nodes whose parent MEGA did not send (folders shared with the owner) go at
     the top. */
  const root = storage.root;
  if(!root || !root.children) return;
  for(const n of nodes){
    const f = n && files[n.h];
    if(!f || f === root || n.t > 1 || (n.p && files[n.p])) continue;
    f.parent = root;
    if(!root.children.includes(f)) root.children.push(f);
  }
}
/* What MEGA sent, every number that tells where the files went, for
   the console when a drive opens empty that should not. */
function megaCensus(){
  const files = storage.files || {}, root = storage.root;
  const kinds = {};
  nodes.forEach(n => { const k = n && n.t; kinds[k] = (kinds[k] || 0) + 1; });
  const under = root ? nodes.filter(n => n && n.p === root.nodeId).length : 0;
  const lost = nodes.filter(n => n && n.p && !files[n.p]).length;
  const named = Object.values(files).filter(f => f && f.name).length;
  return 'MEGA sent ' + nodes.length + ' node(s) ' + JSON.stringify(kinds) + '; read ' + Object.keys(files).length +
    ', ' + named + ' with a name; the drive is ' + (root ? root.nodeId : 'missing') + ', with ' + under +
    ' node(s) under it; ' + lost + ' under a parent MEGA did not send; the account is ' + (storage.user || 'unnamed') + '.';
}
async function megaStart(){
  if(!window.mega || !mega.Storage){ megaSay('MEGA\'s library could not be loaded.', true); return; }
  await ticketCame;
  const opened = await fetch('open', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ticket})})
    .then(r => r.ok ? r.json() : null).catch(() => null);
  if(!opened){ megaSay('This window has expired. Close it and press MEGA again.', true); return; }
  const mg = opened.mg;
  if(mg){
    try{
      storage = mega.Storage.fromJSON({key: mg.key, sid: mg.sid, name: mg.name, user: mg.user,
                                       options: {email: mg.email, keepalive: false}});
      storage.email = mg.email;
      watch(storage.api);
      megaSay('Opening MEGA…');
      await storage.reload(true);
      await catchUp();
      await ensureTree();
      linkAll();
      return show(storage.root);
    }catch(e){ storage = null; tell({rizomaticaMegaLost: true}); }
  }
  signIn();
}
function signIn(need2fa, why, was){
  app().innerHTML = '<form class="in"><b>Sign in to MEGA</b><input name="email" type="email" placeholder="Email" autocomplete="username" required>' +
    '<input name="password" type="password" placeholder="Password" autocomplete="current-password" required>' +
    '<input name="code" inputmode="numeric" placeholder="Two-factor code" autocomplete="one-time-code"' + (need2fa ? ' required' : ' hidden') + '>' +
    '<button class="go">Sign in</button><p id="say"></p>' +
    '<small>Your password is used here, in MEGA\'s own library, and is sent nowhere else; the chart keeps only MEGA\'s session, sealed.</small></form>';
  const f = app().querySelector('form');
  if(why){ const p = document.getElementById('say'); p.textContent = why; p.className = 'err'; }
  // Asked again for a code, what was typed stays where it was.
  if(was){ f.email.value = was.email; f.password.value = was.password; (need2fa ? f.code : f.password).focus(); }
  f.addEventListener('submit', async ev => {
    ev.preventDefault();
    const go = f.querySelector('button'); go.disabled = true;
    const p = document.getElementById('say'); p.className = ''; p.textContent = 'Signing in…';
    const email = f.email.value.trim(), password = f.password.value, code = f.code.value.trim();
    try{
      storage = new mega.Storage(Object.assign({email, password, keepalive: false, autoload: false}, code ? {secondFactorCode: code} : {}));
      watch(storage.api);
      await storage.ready;
      p.textContent = 'Opening your files…';
      await storage.reload(true);
      await catchUp();
      await ensureTree();
      linkAll();
    }catch(e){
      storage = null;
      const m = String(e && e.message || e);
      if(/EMFAREQUIRED|-26/.test(m)) return signIn(true, code ? 'That code was not accepted. Enter the current one.' : 'Enter the code from your authenticator app.', {email, password});
      return signIn(need2fa, /ENOENT|-9|EACCESS|-11|ESID/.test(m) ? 'That address and password do not open a MEGA account.' : 'MEGA said: ' + m);
    }
    const s = storage.toJSON();
    const res = await fetch('seal', {method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({ticket, session: {key: s.key, sid: s.sid, name: s.name, user: s.user, email: storage.email || email}})});
    const got = res.ok ? await res.json().catch(() => null) : null;
    if(got && got.grant) tell({rizomaticaCloud: {cloud: 'mega', grant: got.grant}});
    show(storage.root);
  });
}
function show(dir){
  const kids = (dir.children || []).filter(k => k.directory || MEDIA.test(k.name || ''))
    .sort((a, b) => (b.directory - a.directory) || String(a.name).localeCompare(String(b.name)));
  app().innerHTML = '<div class="bar trail"></div><div class="grid"></div>' +
    '<div class="foot"><input class="link" type="url" placeholder="…or paste a public link: https://mega.nz/file/…#…">' +
    '<button class="cancel">Cancel</button><button class="go add" disabled>Add</button></div>';
  const bar = app().querySelector('.trail');
  const path = []; for(let d = dir; d; d = d.parent) path.unshift(d);
  path.forEach((d, i) => {
    const b = document.createElement('button');
    /* As the site's own window shows a drive's folders (showCloudTrail). */
    b.textContent = d === storage.root ? 'The top of the drive' : d.name;
    b.disabled = i === path.length - 1;
    b.addEventListener('click', () => show(d));
    bar.appendChild(b);
  });
  const grid = app().querySelector('.grid');
  const cells = new Map();
  if(!kids.length){
    const p = document.createElement('p'); p.textContent = 'No folders, pictures or clips here.'; grid.appendChild(p);
    /* What MEGA sent, for whoever opens the console to ask why a folder
       is empty; the owner sees only the line above. */
    console.log('[rizomatica] here: ' + (dir.children || []).length + ' item(s) of other kinds. ' + megaCensus());
  }
  kids.forEach(k => {
    const c = document.createElement('button');
    c.type = 'button'; c.className = 'cell' + (picked.has(k.nodeId) ? ' on' : '');
    const pic = document.createElement('div'); pic.className = 'pic' + (k.directory ? ' folder' : '');
    pic.innerHTML = k.directory ? FOLDER_SVG : PICS.test(k.name) ? PICTURE_SVG : CLIP_SVG;
    const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = k.name; c.title = k.name;
    c.append(pic, nm);
    c.addEventListener('click', () => {
      if(k.directory) return show(k);
      picked.has(k.nodeId) ? picked.delete(k.nodeId) : picked.set(k.nodeId, k);
      c.classList.toggle('on', picked.has(k.nodeId));
      app().querySelector('.add').disabled = !picked.size && !app().querySelector('.link').value.trim();
    });
    grid.appendChild(c);
    if(!k.directory) cells.set(c, {k, pic});
  });
  /* A cell's preview is asked for once it is in view, nearest first,
     and only while this folder is the one shown. */
  shownDir = dir;
  const still = () => shownDir === dir;
  const asked = new Set();
  const ask = c => {
    asked.add(c);
    const {k, pic} = cells.get(c);
    const ring = ringIn(pic);
    preview(k, ring, still).then(u => {
      ring.done();
      if(u === LEFT) return;
      if(u){ pic.style.backgroundImage = 'url(' + u + ')'; pic.textContent = ''; return; }
      pic.classList.remove('coming');
      if(!PICS.test(k.name || '')) return;
      /* An empty cell says why, and is asked again by its ↻. */
      pic.classList.add('none'); pic.title = 'No preview: ' + (whyNot.get(k.nodeId) || 'MEGA gave none');
      const again = document.createElement('span');
      again.className = 'again'; again.innerHTML = AGAIN_SVG; again.title = 'Try again';
      again.addEventListener('click', ev => {
        ev.stopPropagation(); again.remove(); pic.classList.remove('none'); pic.removeAttribute('title');
        previews.delete(k.nodeId); whyNot.delete(k.nodeId); ask(c);
      });
      pic.appendChild(again);
    });
  };
  if(seen) seen.disconnect();
  seen = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver(es => es.forEach(e => { if(e.isIntersecting){ seen.unobserve(e.target); ask(e.target); } }),
                               {root: grid, rootMargin: '200px 0px'})
    : null;
  cells.forEach((_, c) => seen ? seen.observe(c) : ask(c));
  askRest = () => cells.forEach((_, c) => { if(!asked.has(c)){ if(seen) seen.unobserve(c); ask(c); } });
  const link = app().querySelector('.link'), add = app().querySelector('.add');
  link.addEventListener('input', () => { add.disabled = !picked.size && !link.value.trim(); });
  app().querySelector('.cancel').addEventListener('click', () => tell({rizomaticaPicked: {cloud: 'mega', files: [], closed: true}}));
  add.addEventListener('click', async () => {
    add.disabled = true; add.textContent = 'Sharing…';
    const files = [];
    try{
      for(const k of picked.values()) files.push({link: await k.link(), name: k.name});
    }catch(e){ add.textContent = 'Add'; add.disabled = false; return; }
    if(link.value.trim()) files.push({link: link.value.trim(), name: ''});
    picked.clear();
    tell({rizomaticaPicked: {cloud: 'mega', files}});
  });
}
/* A cell's preview: MEGA's thumbnail if the uploader made one (most tools do
   not), else the picture itself up to PREVIEW_WHOLE, a few at a time. Asked
   only when in view and its folder is shown (`still`), kept small (`smaller`)
   in memory and the frame's storage (`keptPreview`), retried twice, with a
   progress ring. Why a cell stays empty is said on it (`noPreview`) and in the
   console. */
const PREVIEW_WHOLE = 64 * 1024 * 1024, PREVIEW_BIG = 16 * 1024 * 1024;
const PREVIEW_PX = 360;
const LEFT = Symbol('left');
/* So many at a time, the rest waiting in turn; one whose folder is no
   longer shown when its turn comes gives the turn up. */
function lane(n){
  let running = 0;
  const waiting = [];
  return async (job, still) => {
    await new Promise(go => { if(running < n){ running++; go(); } else waiting.push(go); });
    try{ return still && !still() ? LEFT : await job(); }
    finally{ const next = waiting.shift(); if(next) next(); else running--; }
  };
}
/* A picture past PREVIEW_BIG is fetched one at a time: three scans of
   forty megabytes at once are more than a phone holds while it makes
   them small. */
const thumbLane = lane(4), wholeLane = lane(3), bigLane = lane(1);
/* Why a cell has no preview, as its tooltip and in the console. */
const whyNot = new Map();
function noPreview(k, why){
  whyNot.set(k.nodeId, why);
  console.log('[rizomatica] preview of ' + k.name + ': ' + why);
  return null;
}
const previews = new Map();
const quiet = {spin(){}, at(){}};
function preview(k, ring, still){
  if(previews.has(k.nodeId)) return previews.get(k.nodeId);
  const p = previewOf(k, ring || quiet, still).then(u => {
    if(u === LEFT) previews.delete(k.nodeId);
    return u;
  });
  previews.set(k.nodeId, p);
  return p;
}
async function previewOf(k, ring, still){
  const kept = await keptPreview(k);
  if(kept) return URL.createObjectURL(kept);
  ring.spin();
  const small = await thumbLane(() => thumbOf(k), still);
  if(small === LEFT) return LEFT;
  if(small){ keepPreview(k, small); return URL.createObjectURL(small); }
  if(!PICS.test(k.name || '') || typeof k.download !== 'function') return null;
  if(!(k.size <= PREVIEW_WHOLE)) return noPreview(k, 'MEGA keeps no preview, and the file is ' + Math.round(k.size / 1048576) + ' MB, past what is fetched whole for one');
  for(let tries = 1; ; tries++){
    const got = await (k.size > PREVIEW_BIG ? bigLane : wholeLane)(async () => {
      try{
        ring.at(0);
        const parts = await wholeOf(k, f => ring.at(f));
        const ext = (/\.([a-z0-9]+)$/i.exec(k.name) || [])[1].toLowerCase();
        const type = {jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp',
                      avif: 'image/avif', bmp: 'image/bmp'}[ext] || 'application/octet-stream';
        const pic = await smaller(new Blob(parts, {type}));
        keepPreview(k, pic);
        return URL.createObjectURL(pic);
      }catch(e){
        const m = String(e && e.message || e);
        // MEGA's limit on what may be fetched is not lifted by asking again.
        if(tries < 3 && !/limit/i.test(m)){ console.log('[rizomatica] preview of ' + k.name + ': try ' + tries + ' failed: ' + m); return undefined; }
        return noPreview(k, 'the file itself could not be read: ' + m);
      }
    }, still);
    if(got !== undefined) return got;
    ring.spin();
    await new Promise(r => setTimeout(r, 1500 * tries));
  }
}
/* The file, as megajs reads it, with how much of it has come. */
function wholeOf(k, progress){
  return new Promise((done, fail) => {
    const parts = [];
    let got = 0;
    const s = k.download({});
    s.on('data', c => { parts.push(c); got += c.length; progress(k.size ? got / k.size : 0); });
    s.on('end', () => done(parts));
    /* megajs checks the MAC at the end and some uploaders write one it rejects;
       the bytes are fine for a preview. */
    s.on('error', e => /MAC/.test(String(e && e.message || e)) && k.size && got === k.size ? done(parts) : fail(e));
  });
}
/* A picture made the size a cell needs: the whole of a page kept as a
   cell's background is many times what it shows. */
async function smaller(blob){
  try{
    if(typeof createImageBitmap !== 'function' || typeof document === 'undefined') return blob;
    const bmp = await createImageBitmap(blob);
    const f = Math.min(1, PREVIEW_PX / Math.max(bmp.width, bmp.height, 1));
    if(f === 1 && blob.size < 200 * 1024){ bmp.close(); return blob; }
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(bmp.width * f)); cv.height = Math.max(1, Math.round(bmp.height * f));
    cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
    bmp.close();
    const out = await new Promise(r => cv.toBlob(r, 'image/webp', 0.85));
    return out || blob;
  }catch(e){ return blob; }
}
/* Fetched previews, kept in the frame's storage by file and change time;
   without storage it simply fetches again. */
let keepDb = null;
function keepOpen(){
  if(!keepDb) keepDb = new Promise(done => {
    try{
      const rq = indexedDB.open('rizomatica-mega-previews', 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore('p');
      rq.onsuccess = () => done(rq.result);
      rq.onerror = () => done(null);
    }catch(e){ done(null); }
  });
  return keepDb;
}
const keptName = k => k.nodeId + ':' + (k.timestamp || 0) + ':' + (k.size || 0);
async function keptPreview(k){
  const db = typeof indexedDB === 'undefined' ? null : await keepOpen();
  if(!db) return null;
  return new Promise(done => {
    try{
      const rq = db.transaction('p').objectStore('p').get(keptName(k));
      rq.onsuccess = () => done(rq.result instanceof Blob ? rq.result : null);
      rq.onerror = () => done(null);
    }catch(e){ done(null); }
  });
}
async function keepPreview(k, blob){
  const db = typeof indexedDB === 'undefined' ? null : await keepOpen();
  try{ if(db) db.transaction('p', 'readwrite').objectStore('p').put(blob, keptName(k)); }catch(e){}
}
/* The ring a cell shows while its preview comes: turning while it waits
   or MEGA's own preview is asked for, and filling as the file comes. */
const SVG = 'http://www.w3.org/2000/svg', RING_R = 10, RING_LEN = 2 * Math.PI * RING_R;
/* The marks the page's own drive window draws (45-clouds.js), so every
   drive's window looks alike. */
const FOLDER_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.6l2 2h8.4A1.5 1.5 0 0 1 21 8.5v9A1.5 1.5 0 0 1 19.5 19h-15A1.5 1.5 0 0 1 3 17.5z" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
const CLIP_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10 9.5v5l4.5-2.5z" fill="currentColor"/></svg>';
const PICTURE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 17l4.5-5 3.5 3.5 2-2 3 3.5z" fill="currentColor"/><circle cx="15.5" cy="9.5" r="1.6" fill="currentColor"/></svg>';
const AGAIN_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4.1 5.6A4.6 4.6 0 1 1 3.4 9.4"/><path d="M3.6 2.6l.5 3 3-.4"/></svg>';
function ringIn(pic){
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'ring wait');
  svg.setAttribute('role', 'progressbar'); svg.setAttribute('aria-label', 'Loading the preview');
  const track = document.createElementNS(SVG, 'circle'), arc = document.createElementNS(SVG, 'circle');
  for(const c of [track, arc]){ c.setAttribute('cx', 12); c.setAttribute('cy', 12); c.setAttribute('r', RING_R); }
  track.setAttribute('class', 'track'); arc.setAttribute('class', 'arc');
  arc.style.strokeDasharray = RING_LEN;
  arc.style.strokeDashoffset = RING_LEN * 0.75;
  svg.append(track, arc);
  pic.appendChild(svg);
  pic.classList.add('coming');
  return {
    spin(){ svg.setAttribute('class', 'ring wait'); arc.style.strokeDashoffset = RING_LEN * 0.75; svg.removeAttribute('aria-valuenow'); },
    at(f){
      f = Math.max(0, Math.min(1, f || 0));
      svg.setAttribute('class', 'ring');
      arc.style.strokeDashoffset = RING_LEN * (1 - Math.max(f, 0.03));
      svg.setAttribute('aria-valuenow', Math.round(f * 100));
    },
    done(){ svg.remove(); pic.classList.remove('coming'); }
  };
}
async function thumbOf(k){
  const say = why => { console.log('[rizomatica] preview of ' + k.name + ': ' + why); return null; };
  try{
    const m = /(?:^|\/)\d+:0\*([A-Za-z0-9_-]{11})/.exec(fa[k.nodeId] || '');
    if(!m) return say('MEGA keeps none (' + (fa[k.nodeId] || 'no attributes') + ')');
    if(!k.key) return say('no key');
    const got = await storage.api.request({a: 'ufa', fah: m[1], ssl: 2, r: 1});
    if(!got || typeof got.p !== 'string') return say('MEGA gave no address for it: ' + JSON.stringify(got));
    const res = await fetch(got.p + '/0', {method: 'POST', body: b64(m[1])});
    if(!res.ok) return say('its server answered ' + res.status);
    const buf = new Uint8Array(await res.arrayBuffer());
    const dv = new DataView(buf.buffer);
    const data = buf.length >= 12 && dv.getUint32(8, true) === buf.length - 12 ? buf.subarray(12)
               : buf.length >= 8 && dv.getUint32(4, true) === buf.length - 8 ? buf.subarray(8) : buf;
    const key = new Uint8Array(16), kk = new Uint8Array(k.key);
    for(let i = 0; i < 16; i++) key[i] = kk.length >= 32 ? kk[i] ^ kk[i + 16] : kk[i];
    const plain = await unpaddedCbc(key, data);
    if(!plain || plain[0] !== 0xFF || plain[1] !== 0xD8) return say('it did not open with the file\'s key (' + buf.length + ' bytes)');
    return new Blob([plain], {type: 'image/jpeg'});
  }catch(e){ return say(String(e && e.message || e)); }
}
async function unpaddedCbc(aes, data){
  if(!data.length || data.length % 16) return null;
  const iv = new Uint8Array(16);
  const k = await crypto.subtle.importKey('raw', aes, 'AES-CBC', false, ['encrypt', 'decrypt']);
  const last = data.subarray(data.length - 16), pad = new Uint8Array(16).fill(16);
  for(let i = 0; i < 16; i++) pad[i] ^= last[i];
  const extra = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-CBC', iv}, k, pad)).subarray(0, 16);
  const all = new Uint8Array(data.length + 16); all.set(data); all.set(extra, data.length);
  return new Uint8Array(await crypto.subtle.decrypt({name: 'AES-CBC', iv}, k, all));
}
