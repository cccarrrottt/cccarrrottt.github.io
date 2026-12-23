/* ---- The owner's cloud drives
   A picture or clip can stay in the owner's drive instead of the repository.
   The write service does the work (CLOUDS, worker/clouds/): it connects a
   drive, lists and shares files, and passes them on to readers. */
/* `var`, all of them: the owner's page asks the service who it is as it
   starts (checkSiteOwner, part 36), and the answer is drawn from here. */
var siteClouds = {known: false, ready: [], connected: [], picker: [], accounts: {}, failed: {}, mega: false};
var CLOUD_NAMES = {gdrive: 'Google Drive', yadisk: 'Yandex Disk', dropbox: 'Dropbox', mega: 'MEGA'};
/* Each drive's own mark, drawn small, so what came from one says which. */
var CLOUD_MARKS = {
  gdrive: '<svg viewBox="0 0 24 21" aria-hidden="true">' +
          '<path d="M8 0h8l8 14h-8z" fill="#ffba00"/><path d="M8 0 0 14l4 7 8-14z" fill="#00ac47"/>' +
          '<path d="M4 21h16l4-7H8z" fill="#2684fc"/></svg>',
  yadisk: '<svg viewBox="0 0 24 24" aria-hidden="true">' +
          '<ellipse cx="12" cy="13.5" rx="11" ry="7.5" fill="#1a8cff"/>' +
          '<ellipse cx="12" cy="10.5" rx="6.6" ry="4.4" fill="#fff"/>' +
          '<ellipse cx="12" cy="10.5" rx="3.4" ry="2.2" fill="#1a8cff"/></svg>',
  dropbox: '<svg viewBox="0 0 24 22" aria-hidden="true" fill="#0061fe">' +
          '<path d="M6 0 0 4l6 4 6-4zM18 0l-6 4 6 4 6-4zM0 12l6 4 6-4-6-4zM18 8l-6 4 6 4 6-4zM6 17.3l6 4 6-4-6-4z"/></svg>',
  mega:   '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#d9272e"/>' +
          '<path d="M6.6 16.4V7.8l5.4 5.4 5.4-5.4v8.6" fill="none" stroke="#fff" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"/></svg>'
};
/* A drive's state marks: the green tick and red cross the suggestions use. */
var CLOUD_TICK_SVG = '<svg viewBox="0 0 16 16" width="10" height="10" aria-hidden="true"><path d="M3.4 8.4l3 3 6.2-6.6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
var CLOUD_CROSS_SVG = '<svg viewBox="0 0 16 16" width="10" height="10" aria-hidden="true"><path d="M4.6 4.6l6.8 6.8M11.4 4.6l-6.8 6.8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
/* The sealed list of the drives last connected, kept in this browser
   for the next sign-in (see restoreClouds). */
var CLOUD_KEEP_KEY = 'rizomatica.site.clouds';
const CLOUD_FOLDER_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.6l2 2h8.4A1.5 1.5 0 0 1 21 8.5v9A1.5 1.5 0 0 1 19.5 19h-15A1.5 1.5 0 0 1 3 17.5z" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
const CLOUD_CLIP_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10 9.5v5l4.5-2.5z" fill="currentColor"/></svg>';
const CLOUD_PICTURE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 17l4.5-5 3.5 3.5 2-2 3 3.5z" fill="currentColor"/><circle cx="15.5" cy="9.5" r="1.6" fill="currentColor"/></svg>';

/* Another account: a person and the arrows of a turn, drawn as the door
   beside the account's picture is (SIGN_OUT_DOOR_SVG). */
const CLOUD_SWITCH_SVG = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" ' +
  'stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
  '<circle cx="8.5" cy="8.5" r="3"/><path d="M3 19.5a5.5 5.5 0 0 1 11 0"/>' +
  '<path d="M16.5 7.5a4 4 0 0 1 4 4"/><path d="M20.5 11.5l1.6-1.8M20.5 11.5l-1.9-1.5"/>' +
  '<path d="M20.5 15.5a4 4 0 0 1-4 4"/><path d="M16.5 19.5l1.8 1.6M16.5 19.5l1.6-1.9"/></svg>';
/* Which drive a picture's address is on, if any. */
function cloudOfSrc(src){
  if(typeof src !== 'string' || !SITE_API) return null;
  const m = /^\/cloud\/(gdrive|yadisk|dropbox|mega)\/file\b/.exec(src.slice(SITE_API.replace(/\/+$/, '').length));
  return m && src.indexOf(SITE_API.replace(/\/+$/, '') + '/cloud/') === 0 ? m[1] : null;
}
function cloudMarkEl(name){
  const k = document.createElement('span');
  k.className = 'file-cloud';
  k.dataset.cloud = name;
  k.title = 'From ' + CLOUD_NAMES[name];
  k.innerHTML = CLOUD_MARKS[name];
  return k;
}

/* ---- in My files --------------------------------------------------- */
/* Every drive is shown to the owner, set up or not: its logo, with a green tick
   while connected or a red cross when it lapsed. */
/* A `var`: the row is drawn as the owner is confirmed, which start-up can
   reach before this part has run. */
var CLOUD_SECRETS = {gdrive: 'GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_API_KEY',
                       yadisk: 'YANDEX_CLIENT_ID and YANDEX_CLIENT_SECRET',
                       dropbox: 'DROPBOX_APP_KEY and DROPBOX_APP_SECRET'};
function cloudsOffered(){
  return ON_SITE && !readOnlyView && !!siteOwner && siteClouds.known;
}
function cloudAccountText(name){
  const a = siteClouds.accounts && siteClouds.accounts[name];
  return a ? (a.name && a.email && a.name !== a.email ? `${a.name} (${a.email})` : (a.email || a.name || '')) : '';
}
function renderCloudRow(){
  const row = document.getElementById('filesClouds');
  if(!row) return;
  row.hidden = !cloudsOffered();
  row.textContent = '';
  if(row.hidden) return;
  Object.keys(CLOUD_NAMES).forEach(name=>{
    const pair = document.createElement('span');
    pair.className = 'cloud-pair';
    pair.dataset.cloud = name;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cloud-btn';
    b.dataset.cloud = name;
    b.innerHTML = CLOUD_MARKS[name];
    b.setAttribute('aria-label', CLOUD_NAMES[name]);
    pair.appendChild(b);
    row.appendChild(pair);
    if(name === 'mega' && !cloudHasPicker('mega')){
      /* A service from before 5.12 has no picker of its own for MEGA;
         a file is put in by its public link (megaLink, worker/index.js). */
      if(!siteClouds.mega){ b.classList.add('unready'); b.title = 'MEGA needs a newer write service.'; return; }
      b.title = 'MEGA: put a picture or a clip in My files by its public link';
      b.addEventListener('click', ev=>{ ev.stopPropagation(); askMegaLink(b); });
      return;
    }
    if(name !== 'mega' && siteClouds.ready.indexOf(name) < 0){
      b.classList.add('unready');
      b.title = `${CLOUD_NAMES[name]} is not set up on the write service: it needs ${CLOUD_SECRETS[name] || 'its Secrets'} among the service's Secrets in Cloudflare.`;
      b.addEventListener('click', ev=>{ ev.stopPropagation(); setStickerStatus('err', b.title); });
      return;
    }
    const on = siteClouds.connected.indexOf(name) >= 0;
    const failed = !on && siteClouds.failed[name];
    const who = cloudAccountText(name);
    b.title = on ? `${CLOUD_NAMES[name]}${who ? ' — ' + who : ''}: pick a picture or a clip`
                 : `Connect ${CLOUD_NAMES[name]}, to pick pictures and clips from it. A file picked is shared by link, so that readers can see it.`;
    /* MEGA is signed in to inside its own picker (5.12): there is no
       window of MEGA's to send the owner to. */
    const go = ()=> (on || name === 'mega') ? openCloudPick(name) : connectCloud(name);
    b.addEventListener('click', ev=>{ ev.stopPropagation(); go(); });
    if(on || failed){
      pair.classList.add('paired');
      const m = document.createElement('button');
      m.type = 'button';
      m.className = 'cloud-state ' + (on ? 'ok' : 'bad');
      m.dataset.cloud = name;
      m.innerHTML = '<span class="cloud-state-mark">' + (on ? CLOUD_TICK_SVG : CLOUD_CROSS_SVG) + '</span>';
      m.title = on ? `Signed in${who ? ' as ' + who : ''}` : `${CLOUD_NAMES[name]} could not be signed in: ${failed}. Press to try again.`;
      m.setAttribute('aria-label', m.title);
      m.addEventListener('click', ev=>{ ev.stopPropagation(); go(); });
      pair.appendChild(m);
    }
  });
}
function setCloudsFromService(c){
  const was = siteClouds;
  siteClouds = {known: !!(c && typeof c === 'object'),
                ready: Array.isArray(c && c.ready) ? c.ready.slice() : [],
                connected: Array.isArray(c && c.connected) ? c.connected.slice() : [],
                picker: Array.isArray(c && c.picker) ? c.picker.slice() : [],
                accounts: (c && c.accounts && typeof c.accounts === 'object') ? Object.assign({}, c.accounts) : {},
                failed: was && was.failed ? was.failed : {},
                mega: !!(c && c.mega)};
  renderCloudRow();
  if(siteClouds.known) restoreClouds();
}
/* What every answer about the drives carries, taken in. */
function takeCloudAnswer(body){
  if(!body) return;
  if(Array.isArray(body.connected)) siteClouds.connected = body.connected.slice();
  if(body.accounts && typeof body.accounts === 'object') siteClouds.accounts = Object.assign({}, body.accounts);
  siteClouds.connected.forEach(k=> delete siteClouds.failed[k]);
  if(typeof body.keep === 'string'){ try{ localStorage.setItem(CLOUD_KEEP_KEY, body.keep); }catch(e){} }
}
var cloudPost = (path, body)=> siteRequest(path, {method: 'POST', headers: {'Content-Type': 'application/json'},
                                                   body: JSON.stringify(body || {})});
/* Signing in with GitHub restores the drives last connected in this browser
   (cloudRestore, worker/), with no window. */
var cloudsRestoreAsked = false;
function restoreClouds(){
  /* Asked as /me answers, before the page has made the owner an editor:
     only an owner's /me names drives at all. */
  if(cloudsRestoreAsked || !ON_SITE || !siteClouds.known || typeof cloudPost !== 'function') return;
  let keep = null;
  try{ keep = localStorage.getItem(CLOUD_KEEP_KEY); }catch(e){}
  if(!keep) return;
  cloudsRestoreAsked = true;
  cloudPost('/cloud/restore', {keep}).then(({res, body})=>{
    if(!res.ok || !body) return;
    takeCloudAnswer(body);
    (body.lost || []).forEach(k=>{ siteClouds.failed[k] = 'the drive no longer accepts the connection'; });
    renderCloudRow();
  }).catch(()=>{});
}

/* Connecting is a popup opened at once (a later one would be refused): Google
   and Yandex refuse to sign in inside a frame. */
function connectCloud(name){
  const w = window.open('', 'rizomatica-cloud', 'width=520,height=720');
  setStickerStatus('', `Connecting ${CLOUD_NAMES[name]}…`);
  const fail = (why)=>{
    siteClouds.failed[name] = why;
    renderCloudRow();
    setStickerStatus('err', `${CLOUD_NAMES[name]} could not be connected: ${why}`);
  };
  cloudPost(`/cloud/${name}/ticket`).then(({res, body})=>{
    if(!res.ok || !body || !body.ticket){
      if(w) w.close();
      fail((body && body.error) || 'the write service said no.');
      return;
    }
    const to = SITE_API + `/cloud/${name}/connect?ticket=` + encodeURIComponent(body.ticket);
    if(w) w.location.href = to;
    else setStickerStatus('err', 'The browser stopped the window that connects the drive; allow pop-ups for this site and press again.');
  }).catch(()=>{
    if(w) w.close();
    setStickerStatus('err', 'The write service could not be reached.');
  });
}
window.addEventListener('message', ev=>{
  if(!ON_SITE || ev.origin !== siteApiOrigin()) return;
  const got = ev.data && ev.data.rizomaticaCloud;
  if(!got || !CLOUD_NAMES[got.cloud] || typeof got.grant !== 'string') return;
  cloudPost(`/cloud/${got.cloud}/attach`, {grant: got.grant}).then(({res, body})=>{
    if(!res.ok || !body){
      siteClouds.failed[got.cloud] = (body && body.error) || 'the write service said no.';
      renderCloudRow();
      setStickerStatus('err', `${CLOUD_NAMES[got.cloud]} could not be connected${body && body.error ? ': ' + body.error : '.'}`);
      return;
    }
    takeCloudAnswer(body);
    clearStickerStatus();
    renderCloudRow();
    /* MEGA was signed in to inside its picker, which is still open: its
       head now names the account. */
    if(got.cloud === 'mega'){
      if(cloudModalFor === 'mega'){ const h = cloudModalCard.querySelector('.cloud-modal-head'); if(h) h.replaceWith(cloudModalHead('mega')); }
      return;
    }
    /* The drive's own picker comes up at once over the chart: it is a
       part of this page, not a window, so no click has to open it. */
    openCloudPick(got.cloud);
  }).catch(()=> setStickerStatus('err', 'The write service could not be reached.'));
});
function forgetCloud(name, then){
  if(name === 'mega') letMegaGo();
  cloudPost(`/cloud/${name}/forget`).then(({res, body})=>{
    if(res.ok && body) takeCloudAnswer(body);
    delete siteClouds.failed[name];
    renderCloudRow();
    if(then) then();
  }).catch(()=> setStickerStatus('err', 'The write service could not be reached.'));
}

/* ---- over the chart: the window a drive is picked from
   Pickers come up over the page, with the account they are signed in to. */
const cloudModal = document.createElement('div');
cloudModal.className = 'about-overlay cloud-modal';
cloudModal.id = 'cloudModal';
cloudModal.setAttribute('role', 'dialog');
const cloudModalCard = document.createElement('div');
cloudModalCard.className = 'about-card cloud-modal-card';
cloudModal.appendChild(cloudModalCard);
cloudModal.addEventListener('click', ev=>{ if(ev.target === cloudModal) closeCloudModal(); });
cloudModal.addEventListener('mousedown', ev=> ev.stopPropagation());
document.addEventListener('keydown', ev=>{
  if(ev.key === 'Escape' && cloudModal.classList.contains('open')){ ev.stopPropagation(); closeCloudModal(); }
}, true);
{
  const home = document.getElementById('aboutOverlay');
  (home ? home.parentNode : document.body).appendChild(cloudModal);
}
let cloudModalFor = null;
/* MEGA's frame is kept hidden when closed, so its previews keep loading into
   its own storage. */
const MEGA_KEPT_MS = 45 * 60000;
let megaKept = null;   // {body, frame, since}
function letMegaGo(){
  if(megaKept) megaKept.body.remove();
  megaKept = null;
}
function closeCloudModal(){
  cloudModal.classList.remove('open');
  cloudModalFor = null;
  /* Yandex's folders go back where they live. */
  if(cloudOverlay && cloudOverlay.parentNode !== cloudOverlayHome){ cloudOverlay.classList.remove('open'); cloudOverlayHome.appendChild(cloudOverlay); }
  cloudAt = null;
  const keep = megaKept && megaKept.frame.isConnected && siteClouds.connected.indexOf('mega') >= 0 ? megaKept.body : null;
  if(!keep) letMegaGo();
  [...cloudModalCard.children].forEach(el=>{ if(el !== keep) el.remove(); });
  if(keep && !keep.hidden){
    keep.hidden = true;
    try{ megaKept.frame.contentWindow.postMessage({rizomaticaMegaShown: false}, siteApiOrigin()); }catch(e){}
  }
}
/* The head: the drive, the account, and what can be done with it. */
function cloudModalHead(name){
  const head = document.createElement('div');
  head.className = 'detail-head cloud-modal-head';
  const title = document.createElement('span');
  title.className = 'cloud-title';
  title.innerHTML = CLOUD_MARKS[name];
  title.setAttribute('translate', 'no');
  const a = siteClouds.accounts && siteClouds.accounts[name];
  const acct = document.createElement('span');
  acct.className = 'cloud-account';
  const face = document.createElement('span');
  face.className = 'cloud-avatar';
  if(a && a.photo && /^https:\/\//.test(a.photo)){
    const img = document.createElement('img');
    img.alt = ''; img.referrerPolicy = 'no-referrer';
    img.onerror = ()=>{ img.remove(); face.textContent = ((a.name || a.email || '?')[0] || '?').toUpperCase(); };
    img.src = a.photo;
    face.appendChild(img);
  } else face.textContent = ((a && (a.name || a.email)) || CLOUD_NAMES[name])[0].toUpperCase();
  const words = document.createElement('span');
  words.className = 'cloud-account-words';
  const nm = document.createElement('span');
  nm.className = 'cloud-account-name';
  nm.textContent = (a && a.name) || CLOUD_NAMES[name];
  const em = document.createElement('span');
  em.className = 'cloud-account-email';
  em.textContent = (a && a.email) || 'Signed in';
  words.append(nm, em);
  acct.append(face, words);
  title.appendChild(acct);
  const sw = document.createElement('button');
  sw.type = 'button'; sw.className = 'owner-btn cloud-switch';
  sw.innerHTML = CLOUD_SWITCH_SVG;
  sw.title = 'Switch account: sign in to another account of this drive';
  sw.setAttribute('aria-label', 'Switch account');
  /* MEGA's other account is signed in to in its own picker, once this
     one is let go of. */
  sw.addEventListener('click', ev=>{
    ev.stopPropagation(); closeCloudModal();
    if(name === 'mega') forgetCloud('mega', ()=> openCloudPick('mega'));
    else connectCloud(name);
  });
  const out = document.createElement('button');
  out.type = 'button'; out.className = 'owner-btn signed-in cloud-signout';
  out.innerHTML = SIGN_OUT_DOOR_SVG;
  out.title = `Sign out: let go of ${CLOUD_NAMES[name]}; what was picked from it stays on the chart`;
  out.setAttribute('aria-label', 'Sign out');
  out.addEventListener('click', ev=>{ ev.stopPropagation(); closeCloudModal(); forgetCloud(name); });
  const x = document.createElement('button');
  x.className = 'detail-close';
  x.setAttribute('aria-label', 'Close');
  x.textContent = '✕';
  x.addEventListener('click', ev=>{ ev.stopPropagation(); closeCloudModal(); });
  // Not signed in yet (MEGA, whose picker signs in): nothing to switch or leave.
  const signedIn = siteClouds.connected.indexOf(name) >= 0;
  if(!signedIn){ em.textContent = 'Not signed in'; sw.hidden = out.hidden = true; }
  head.append(title, sw, out, x);
  return head;
}
function openCloudModal(name){
  closeCloudModal();
  stickerOverlay.classList.remove('open');
  cloudModalFor = name;
  cloudModalCard.dataset.cloud = name;
  cloudModalCard.insertBefore(cloudModalHead(name), cloudModalCard.firstChild);
  cloudModal.classList.add('open');
}
function openCloudPick(name){ cloudHasPicker(name) ? openCloudPicker(name) : openCloudBrowser(name); }

/* ---- Google's own Picker (when the service is set up for it)
   With the Picker, Drive is connected for drive.file: only files the owner
   picks are reachable. */
function cloudHasPicker(name){ return (siteClouds.picker || []).indexOf(name) >= 0; }
function openCloudPicker(name){
  if(megaKept && name === 'mega' && Date.now() - megaKept.since > MEGA_KEPT_MS) letMegaGo();
  openCloudModal(name);
  if(name === 'mega' && megaKept){
    megaKept.body.hidden = false;
    return;
  }
  const body = document.createElement('div');
  body.className = 'cloud-frame-body';
  const say = document.createElement('div');
  say.className = 'sticker-status editor-status show cloud-frame-say';
  say.textContent = `Opening ${CLOUD_NAMES[name]}…`;
  body.appendChild(say);
  cloudModalCard.appendChild(body);
  const asked = cloudModalFor;
  cloudPost(`/cloud/${name}/picker-ticket`).then(({res, body: got})=>{
    if(cloudModalFor !== asked) return;
    if(!res.ok || !got || !got.ticket){
      /* A drive connected for the whole drive, before the Picker: the
         service has let go of it, and asks for it again. */
      if(res.status === 409 || res.status === 401){
        siteClouds.connected = siteClouds.connected.filter(k=> k !== name);
        siteClouds.failed[name] = (got && got.error) || 'connect it again';
        renderCloudRow();
      }
      say.className = 'sticker-status editor-status show err cloud-frame-say';
      say.textContent = (got && got.error) || `${CLOUD_NAMES[name]} could not be opened.`;
      return;
    }
    const frame = document.createElement('iframe');
    frame.className = 'cloud-frame';
    frame.title = CLOUD_NAMES[name];
    if(name === 'mega'){
      /* MEGA's ticket carries the MEGA session, so it is handed to the frame by
         postMessage to its own origin, never in its address. */
      frame.src = SITE_API + '/cloud/mega/picker?origin=' + encodeURIComponent(location.origin);
      megaKept = {body, frame, since: Date.now()};
      const hand = ev=>{
        if(!frame.isConnected){ window.removeEventListener('message', hand); return; }
        if(ev.source !== frame.contentWindow || ev.origin !== siteApiOrigin() || !ev.data || !ev.data.rizomaticaMegaReady) return;
        frame.contentWindow.postMessage({rizomaticaMegaTicket: got.ticket}, siteApiOrigin());
      };
      window.addEventListener('message', hand);
    } else frame.src = SITE_API + `/cloud/${name}/picker?ticket=` + encodeURIComponent(got.ticket);
    frame.addEventListener('load', ()=> say.remove());
    body.appendChild(frame);
  }).catch(()=>{
    say.className = 'sticker-status editor-status show err cloud-frame-say';
    say.textContent = 'The write service could not be reached.';
  });
}
window.addEventListener('message', async ev=>{
  if(!ON_SITE || ev.origin !== siteApiOrigin()) return;
  /* MEGA's session was ended elsewhere: the picker asks for the password
     again, and the row says so meanwhile. */
  if(ev.data && ev.data.rizomaticaMegaLost){
    siteClouds.connected = siteClouds.connected.filter(k=> k !== 'mega');
    siteClouds.failed.mega = 'MEGA ended the session';
    renderCloudRow();
    if(cloudModalFor === 'mega'){ const h = cloudModalCard.querySelector('.cloud-modal-head'); if(h) h.replaceWith(cloudModalHead('mega')); }
    return;
  }
  const got = ev.data && ev.data.rizomaticaPicked;
  if(!got || !cloudHasPicker(got.cloud) || !Array.isArray(got.files) || readOnlyView) return;
  closeCloudModal();
  if(got.closed) return;
  /* MEGA's picker gives public links, made in it, which go the way a
     pasted one does. */
  if(got.cloud === 'mega'){
    const links = got.files.filter(f=> f && typeof f.link === 'string' && f.link).slice(0, 50);
    if(links.length) openStickerLibrary();
    for(const f of links) if(!await sendMegaLink(f.link)) return;
    return;
  }
  cloudFilesIn(got.cloud, got.files);
});

/* ---- MEGA, by a file's public link ---------------------------------- */
function askMegaLink(near){
  const box = document.createElement('input');
  box.type = 'url';
  box.className = 'cloud-link-field';
  box.placeholder = 'https://mega.nz/file/…#…';
  box.title = 'A MEGA file\'s public link, with its key; Enter to put it in My files, Esc to leave it';
  box.spellcheck = false;
  near.replaceWith(box);
  box.focus();
  let done = false;
  const finish = keep=>{
    if(done) return;
    done = true;
    const link = box.value.trim();
    if(box.isConnected) box.replaceWith(near);
    if(keep && link) sendMegaLink(link);
  };
  box.addEventListener('mousedown', ev=> ev.stopPropagation());
  box.addEventListener('click', ev=> ev.stopPropagation());
  box.addEventListener('keydown', ev=>{
    ev.stopPropagation();
    if(ev.key === 'Enter'){ ev.preventDefault(); finish(true); }
    else if(ev.key === 'Escape'){ ev.preventDefault(); finish(false); }
  });
  box.addEventListener('blur', ()=> finish(true));
}
function sendMegaLink(link){
  setStickerStatus('', 'Asking MEGA for the file…');
  return cloudPost('/cloud/mega/link', {link}).then(({res, body})=>{
    if(!res.ok || !body || typeof body.src !== 'string' || cloudOfSrc(body.src) !== 'mega' || !mediaSrcOk(body.src)){
      setStickerStatus('err', (body && body.error) || 'MEGA did not give the file.');
      return false;
    }
    return addCloudMedia(body, {name: body.name}).then(r=>{
      setStickerStatus(r.kind, r.msg);
      return r.kind !== 'err';
    });
  }).catch(()=>{ setStickerStatus('err', 'The write service could not be reached.'); return false; });
}

/* ---- the window a drive is looked through in ------------------------ */
const cloudOverlay = document.getElementById('cloudOverlay');
const cloudOverlayHome = cloudOverlay ? cloudOverlay.parentNode : null;
const cloudGrid = document.getElementById('cloudGrid');
let cloudAt = null;   // {name, trail: [{id, name}]}: the folders walked down
function setCloudStatus(kind, msg){
  const e = document.getElementById('cloudStatus');
  if(!e) return;
  e.className = 'sticker-status editor-status' + (msg ? ' show ' + kind : '');
  e.textContent = msg || '';
}
function openCloudBrowser(name){
  if(!cloudOverlay) return;
  closeToolbarMenus('cloudOverlay');
  openCloudModal(name);
  cloudAt = {name, trail: [], picked: new Map()};
  showCloudPicked();
  document.getElementById('cloudTitle').textContent = '';
  cloudModalCard.appendChild(cloudOverlay);
  cloudOverlay.classList.add('open');
  listCloudFolder();
}
function closeCloudBrowser(){ closeCloudModal(); }
/* Where the folders are, as MEGA's window shows it: each folder on the
   way down a button back to it. */
function showCloudTrail(){
  const path = document.getElementById('cloudPath');
  path.textContent = '';
  const steps = [{name: 'The top of the drive'}].concat(cloudAt.trail);
  steps.forEach((f, i)=>{
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cloud-crumb';
    b.textContent = f.name;
    if(i) b.setAttribute('translate', 'no');
    b.disabled = i === steps.length - 1;
    b.addEventListener('click', ev=>{ ev.stopPropagation(); cloudAt.trail.length = i; listCloudFolder(); });
    path.appendChild(b);
  });
}
async function listCloudFolder(){
  if(!cloudAt) return;
  const at = cloudAt;
  const folder = at.trail.length ? at.trail[at.trail.length - 1].id : null;
  document.getElementById('cloudUp').disabled = !at.trail.length;
  showCloudTrail();
  cloudGrid.textContent = '';
  setCloudStatus('', 'Looking…');
  const looking = cloudRing('cloud-ring cloud-looking');
  cloudGrid.appendChild(looking);
  let answer;
  try{ answer = await cloudPost(`/cloud/${at.name}/list`, {folder}); }
  catch(e){ looking.remove(); setCloudStatus('err', 'The write service could not be reached.'); return; }
  if(cloudAt !== at) return;
  looking.remove();
  const {res, body} = answer;
  if(!res.ok || !body || !Array.isArray(body.items)){
    if(res.status === 409){ siteClouds.connected = siteClouds.connected.filter(k=> k !== at.name); renderCloudRow(); }
    setCloudStatus('err', (body && body.error) || `${CLOUD_NAMES[at.name]} did not answer.`);
    return;
  }
  setCloudStatus('', '');
  if(!body.items.length){
    const p = document.createElement('div');
    p.className = 'sticker-empty';
    p.textContent = 'No folders, pictures or clips here.';
    cloudGrid.appendChild(p);
    return;
  }
  body.items.forEach(item=> cloudGrid.appendChild(cloudItemCell(item)));
}
/* A turning ring, said to be loading, as MEGA's window draws one. */
/* The ring as MEGA's window draws it: grey and turning while a preview waits,
   filling as it loads. */
const CLOUD_RING_LEN = 2 * Math.PI * 10;
function cloudRing(cls){
  const ring = document.createElement('span');
  ring.className = cls + ' wait';
  ring.setAttribute('role', 'progressbar');
  ring.setAttribute('aria-label', 'Loading');
  ring.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="track" cx="12" cy="12" r="10"/>' +
                   '<circle class="arc" cx="12" cy="12" r="10"/></svg>';
  const arc = ring.querySelector('.arc');
  arc.style.strokeDasharray = CLOUD_RING_LEN;
  arc.style.strokeDashoffset = CLOUD_RING_LEN * 0.75;
  ring.spin = ()=>{ ring.className = cls + ' wait'; arc.style.strokeDashoffset = CLOUD_RING_LEN * 0.75; ring.removeAttribute('aria-valuenow'); };
  ring.at = f=>{
    f = Math.max(0, Math.min(1, f || 0));
    ring.className = cls;
    arc.style.strokeDashoffset = CLOUD_RING_LEN * (1 - Math.max(f, 0.03));
    ring.setAttribute('aria-valuenow', Math.round(f * 100));
  };
  ring.done = ()=> ring.remove();
  return ring;
}
function cloudItemCell(item){
  const cell = document.createElement('button');
  cell.type = 'button';
  cell.className = 'file-cell cloud-item';
  cell.dataset.kind = item.kind;
  cell.dataset.id = item.id;
  const pic = document.createElement('div');
  pic.className = 'cloud-thumb';
  pic.innerHTML = item.kind === 'folder' ? CLOUD_FOLDER_SVG : item.kind === 'video' ? CLOUD_CLIP_SVG : CLOUD_PICTURE_SVG;
  /* A preview has its own address; where it does not draw, the drawn mark
     stays. Not lazy: it is added only once loaded. */
  if(item.thumb && /^https:\/\//.test(item.thumb)){
    /* While it comes, the ring MEGA's window shows turns over the drawn
       mark (the owner's list of 15.12), and goes either way. */
    const ring = cloudRing('cloud-ring');
    pic.classList.add('coming');
    pic.appendChild(ring);
    const gone = ()=>{ pic.classList.remove('coming'); ring.remove(); };
    cloudPreview(cloudAt.name, item, ring).then(u=>{
      if(!u) return gone();
      const img = document.createElement('img');
      img.alt = ''; img.referrerPolicy = 'no-referrer';
      img.onload = ()=>{ pic.classList.remove('coming'); pic.textContent = ''; pic.appendChild(img); };
      img.onerror = gone;
      img.src = u;
    });
  }
  const name = document.createElement('div');
  name.className = 'file-name';
  name.textContent = item.name;
  name.setAttribute('translate', 'no');
  cell.append(pic, name);
  cell.title = item.kind === 'folder' ? `Open ${item.name}` : item.name;
  /* A file is picked as in MEGA's window: marked, with others, and put
     in My files together by Add. */
  if(cloudAt.picked.has(item.id)) cell.classList.add('picked');
  cell.addEventListener('click', ev=>{
    ev.stopPropagation();
    if(item.kind === 'folder'){ cloudAt.trail.push({id: item.id, name: item.name}); listCloudFolder(); return; }
    if(cloudAt.picked.has(item.id)) cloudAt.picked.delete(item.id);
    else cloudAt.picked.set(item.id, {id: item.id, name: item.name, mime: item.mime});
    cell.classList.toggle('picked', cloudAt.picked.has(item.id));
    showCloudPicked();
  });
  return cell;
}
function showCloudPicked(){
  const add = document.getElementById('cloudAdd');
  if(!add) return;
  const n = cloudAt ? cloudAt.picked.size : 0;
  add.disabled = !n || readOnlyView;
  add.textContent = n > 1 ? `Add ${n}` : 'Add';
}
/* What was picked, shared and put in My files one by one, as what comes
   back from a drive's own window is (cloudFilesIn). */
function addCloudPicked(){
  if(!cloudAt || !cloudAt.picked.size) return;
  const name = cloudAt.name, files = [...cloudAt.picked.values()];
  closeCloudModal();
  cloudFilesIn(name, files);
}
async function cloudFilesIn(name, files){
  files = files.filter(f=> f && typeof f.id === 'string' && f.id).slice(0, 50);
  if(!files.length || readOnlyView) return;
  let put = 0, last = '';
  openStickerLibrary();
  for(const f of files){
    setStickerStatus('', `Sharing ${String(f.name || 'the file')} by link…`);
    const r = await shareCloudFile(name, {id: f.id, name: String(f.name || ''), mime: f.mime});
    if(r.kind === 'err'){ setStickerStatus('err', r.msg); return; }
    if(r.kind === 'ok' && r.added) put++;
    last = r.msg;
  }
  if(files.length === 1) setStickerStatus('ok', last);
  else setStickerStatus('ok', `${put} of ${files.length} files are now in My files, on their way to the chart with the next Save.`);
}

/* ---- the drives' previews, kept
   A folder's previews are fetched a few at a time, open or not, and kept in
   this browser by file. */
const cloudPreviews = new Map();
let cloudPreviewRunning = 0;
const cloudPreviewWaiting = [];
function cloudPreviewTurn(){
  return new Promise(go=>{ if(cloudPreviewRunning < 4){ cloudPreviewRunning++; go(); } else cloudPreviewWaiting.push(go); });
}
function cloudPreviewDone(){
  const next = cloudPreviewWaiting.shift();
  if(next) next(); else cloudPreviewRunning--;
}
function cloudPreview(name, item, ring){
  const key = name + ':' + item.id + ':' + (item.v || '');
  if(!cloudPreviews.has(key)) cloudPreviews.set(key, cloudPreviewOf(key, item.thumb, ring).then(u=>{
    if(!u) cloudPreviews.delete(key);
    return u;
  }));
  return cloudPreviews.get(key);
}
async function cloudPreviewOf(key, src, ring){
  const kept = await cloudPreviewKept(key);
  if(kept) return URL.createObjectURL(kept);
  if(!src.startsWith(SITE_API + '/')) return src;
  await cloudPreviewTurn();
  try{
    for(let tries = 1; tries <= 2; tries++){
      try{
        const res = await fetch(src);
        if(!res.ok) return null;
        const blob = await cloudBodyOf(res, ring);
        if(!/^image\//.test(blob.type)) return null;
        cloudPreviewKeep(key, blob);
        return URL.createObjectURL(blob);
      }catch(e){ if(tries === 2) return null; }
    }
    return null;
  }finally{ cloudPreviewDone(); }
}
/* An answer's body, read as it comes, so the ring fills with it where
   the size is said; where it is not, the ring goes on turning. */
async function cloudBodyOf(res, ring){
  const size = Number(res.headers.get('Content-Length')) || 0;
  if(!ring || !size || !res.body || !res.body.getReader) return res.blob();
  const parts = [], reader = res.body.getReader();
  let got = 0;
  ring.at(0);
  for(;;){
    const {done, value} = await reader.read();
    if(done) break;
    parts.push(value); got += value.length;
    ring.at(got / size);
  }
  return new Blob(parts, {type: res.headers.get('Content-Type') || ''});
}
let cloudPreviewDb = null;
function cloudPreviewStore(){
  if(!cloudPreviewDb) cloudPreviewDb = new Promise(done=>{
    try{
      const rq = indexedDB.open('rhizome-cloud-previews', 1);
      rq.onupgradeneeded = ()=> rq.result.createObjectStore('p');
      rq.onsuccess = ()=> done(rq.result);
      rq.onerror = ()=> done(null);
    }catch(e){ done(null); }
  });
  return cloudPreviewDb;
}
async function cloudPreviewKept(key){
  const db = await cloudPreviewStore();
  if(!db) return null;
  return new Promise(done=>{
    try{
      const rq = db.transaction('p').objectStore('p').get(key);
      rq.onsuccess = ()=> done(rq.result instanceof Blob ? rq.result : null);
      rq.onerror = ()=> done(null);
    }catch(e){ done(null); }
  });
}
async function cloudPreviewKeep(key, blob){
  const db = await cloudPreviewStore();
  try{ if(db) db.transaction('p', 'readwrite').objectStore('p').put(blob, key); }catch(e){}
}
/* Shares one file by link and puts it in My files, for the folders and the
   Picker alike; `say` reports the outcome. */
async function shareCloudFile(name, item, say){
  if(readOnlyView) return {kind: 'err', msg: ''};
  let answer;
  try{ answer = await cloudPost(`/cloud/${name}/pick`, {id: item.id}); }
  catch(e){ return {kind: 'err', msg: 'The write service could not be reached.'}; }
  const {res, body} = answer;
  if(!res.ok || !body || typeof body.src !== 'string' || cloudOfSrc(body.src) !== name || !mediaSrcOk(body.src))
    return {kind: 'err', msg: (body && body.error) || `${CLOUD_NAMES[name]} did not share the file.`};
  return addCloudMedia(body, item, say);
}
/* A drive file into My files, its format in its address (`fmt`) so My files can
   show it. */
async function addCloudMedia(body, item, say){
  const full = String(body.name || item.name || '');
  const shown = full || 'the file';
  /* A name need not end in its format; then the drive's MIME type answers. */
  const ext = (/\.([a-z0-9]{2,5})$/i.exec(full) || [])[1] || formatOfMime(body.mime || (item && item.mime));
  const src = ext && !/[?&]fmt=/.test(body.src) ? body.src + (body.src.indexOf('?') < 0 ? '?' : '&') + 'fmt=' + ext.toLowerCase() : body.src;
  /* Picked twice, it is still one file of the chart. */
  const bare = u=> String(u).replace(/[?&]fmt=[a-z0-9]+$/i, '');
  const known = ()=> MEDIA.some(m=> bare(m.original || m.src) === bare(src));
  if(known()) return {kind: 'ok', msg: `${shown} is in My files already.`};
  const kind = body.kind === 'video' ? 'video' : 'image';
  (say || setStickerStatus)('', kind === 'video' ? `Taking the first frame of ${shown}…` : `Making a lighter copy of ${shown}…`);
  const light = await lighterCloudCopy(src, kind);
  if(known()) return {kind: 'ok', msg: `${shown} is in My files already.`};
  /* MEGA gives a big file only in parts, which a chart's picture cannot
     ask for; with no copy there is nothing the chart could draw. */
  if(kind === 'image' && !light.copy && cloudOfSrc(src) === 'mega' && Number(body.size) > CLOUD_WHOLE_MOST)
    return {kind: 'err', msg: `${shown} is too big for MEGA to give whole, and no lighter copy of it could be made.`};
  const label = full.replace(/\.[a-z0-9]+$/i, '').slice(0, 40) || 'figure';
  const rec = {key: uniqueMediaKey(label), name: label, kind, src};
  if(light.copy){ rec.src = light.copy; rec.original = src; }
  if(light.poster) rec.poster = light.poster;
  applyMediaEdit(()=> MEDIA.push(rec));
  renderStickerLibrary();
  return {kind: 'ok', added: true, msg: light.copy
    ? `${shown} is in My files as a lighter copy, the original kept on the drive for a closer look; on its way to the chart with the next Save.`
    : `${shown} is in My files, and on its way to the chart with the next Save.`};
}

/* ---- a lighter copy of what a drive gives
   A phone photo is megabytes, so the picture is re-encoded to 2048/WebP and the
   original kept beside it (`original`); a video gets a poster. */
const CLOUD_COPY_SIDE = 2048, CLOUD_POSTER_SIDE = 640, CLOUD_WHOLE_MOST = 4 * 1024 * 1024;
async function lighterCloudCopy(src, kind){
  try{
    if(kind === 'video'){ const poster = await clipPosterOf(src); return poster ? {poster} : {}; }
    const blob = await driveFileBytes(src);
    if(!blob || animatedBytes(new Uint8Array(await blob.slice(0, 4096).arrayBuffer()))) return {};
    const pic = await createImageBitmap(blob, {imageOrientation: 'from-image'});
    const k = Math.min(1, CLOUD_COPY_SIDE / Math.max(pic.width, pic.height));
    const copy = pictureAsData(pic, pic.width, pic.height, k, 0.85);
    pic.close();
    // Kept when it is smaller to look at, or a good deal smaller to carry.
    return copy && (k < 1 || copy.length * 0.75 < blob.size * 0.8) ? {copy} : {};
  }catch(e){ return {}; }
}
/* Drawn at `k` of its size, as WebP where the browser writes it, and as
   JPEG — or PNG, when it is not opaque — where it does not (Safari). */
function pictureAsData(pic, width, height, k, quality){
  const w = Math.max(1, Math.round(width * k)), h = Math.max(1, Math.round(height * k));
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(pic, 0, 0, w, h);
  const webp = cv.toDataURL('image/webp', quality);
  if(/^data:image\/webp/.test(webp)) return webp;
  const px = g.getImageData(0, 0, w, h).data;
  for(let i = 3; i < px.length; i += 4) if(px[i] < 255) return cv.toDataURL('image/png');
  return cv.toDataURL('image/jpeg', quality + 0.03);
}
function clipPosterOf(src){
  return new Promise(done=>{
    const v = document.createElement('video');
    v.crossOrigin = 'anonymous'; v.muted = true; v.playsInline = true; v.preload = 'auto';
    let over = false;
    const end = got=>{
      if(over) return;
      over = true; clearTimeout(late);
      v.removeAttribute('src'); v.load();
      done(got);
    };
    const late = setTimeout(()=> end(null), 20000);
    v.onerror = ()=> end(null);
    v.onloadeddata = ()=>{ v.currentTime = Math.min(0.1, (v.duration || 0.2) / 2); };
    v.onseeked = ()=>{
      try{
        const k = Math.min(1, CLOUD_POSTER_SIDE / Math.max(v.videoWidth, v.videoHeight));
        end(v.videoWidth ? pictureAsData(v, v.videoWidth, v.videoHeight, k, 0.8) : null);
      }catch(e){ end(null); }
    };
    v.src = src;
  });
}
if(cloudOverlay){
  cloudOverlay.addEventListener('click', ev=> ev.stopPropagation());
  document.getElementById('cloudClose').onclick = ()=> closeCloudBrowser();
  document.getElementById('cloudUp').onclick = (ev)=>{
    ev.stopPropagation();
    if(!cloudAt || !cloudAt.trail.length) return;
    cloudAt.trail.pop();
    listCloudFolder();
  };
  document.getElementById('cloudCancel').onclick = (ev)=>{ ev.stopPropagation(); closeCloudBrowser(); };
  document.getElementById('cloudAdd').onclick = (ev)=>{ ev.stopPropagation(); addCloudPicked(); };
  document.getElementById('cloudBack').onclick = (ev)=>{
    ev.stopPropagation();
    closeCloudBrowser();
    openStickerLibrary();
  };
  /* The folders' own head gives way to the card's, which has the drive
     and the account; its arrows stay. */
  document.getElementById('cloudClose').hidden = true;
}
