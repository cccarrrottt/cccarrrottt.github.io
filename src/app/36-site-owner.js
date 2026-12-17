/* =========================================================================
   THE OWNER, ON THE PUBLISHED SITE
   -----------------------------------------------------------------------
   The site is a static page, and a static page cannot be written to. So
   the writing goes somewhere else: a small service (worker/ in the
   repository) that signs the owner in through GitHub, and on Save commits
   the chart into src/chart.json. The commit is the publish — CI
   builds the page from it and puts it on the site, exactly as it does for
   any other change.

   Two consequences are worth keeping in view.

   Nothing here decides who may write. The page asks the service "who is
   this?", and shows the editor only when the answer is the owner; a page
   that lied to itself about that would get an editor whose every Save is
   refused, because the service checks the session on each write and
   GitHub checks it again. What this code controls is only what a reader
   is SHOWN.

   And a save is not on the site the moment it is made: the site has to be
   rebuilt first, which takes minutes. Until then the page on the site is
   older than the repository, and a page that is behind must not be edited
   and saved — that would write the older chart over the newer one. The
   service refuses it (the base has to be the file currently there), and
   the page says why before anybody starts editing, rather than after.

   And the owner may have no connection at all — a phone on a train, the
   page opened from the home screen with the site cached on it. The page
   then trusts the last answer it had: an owner it confirmed before stays
   the owner, and a Save is kept on this device (the OUTBOX, beside the
   draft in IndexedDB) and sent when the connection comes back. Trusting
   it costs nothing, for the reason above — the service still checks the
   session when the save arrives.
   ========================================================================= */
const SITE_SESSION_KEY = 'rizomatica.site.session';
/* Who the service last said this session was, for opening with no
   connection to ask. Forgotten with the session. */
const SITE_OWNER_KEY = 'rizomatica.site.owner';
/* The key of the kept Save in the draft store (22-file-comments). */
const SITE_OUTBOX_KEY = 'rizomatica.site.outbox';
const ownerBtn = document.getElementById('ownerBtn');
/* The chart.json this page's next save replaces. It starts as the one the page
   was built from and moves with every save, so a second save before the
   site has caught up is still a save on top of the first. */
let siteBase = DATA_SHA;
/* The chart.json files a save from this page replaced. The service saying the
   repository holds one of them is this page's own save not yet published,
   not a newer chart from somewhere else. */
const siteSavedOver = new Set();
/* Whether the service takes pictures as files beside the chart (see
   tookMedia). Asked, not assumed: a page published before the service that
   takes them would otherwise send paths to a service that drops the files,
   and the chart would name pictures nobody has. */
let siteTakesMedia = false;
/* Whether the owner has said where a chart with no home yet is to be kept
   (36c-place.js). Asked once, at the first Save of a fork's empty chart. */
let sitePlaceChosen = false;
let siteOwner = null;
/* Whether whoever signed in edits as one of EDITORS rather than as the
   owner (worker/index.js): the chart is theirs to edit, its settings and
   the suggestions are not. */
let siteEditor = false;
/* A reader signed in to make suggestions (22-file-comments). A reader's
   session opens nothing else; see worker/index.js. */
let siteReader = null;

function siteSession(){
  try{ return localStorage.getItem(SITE_SESSION_KEY) || null; }catch(e){ return null; }
}
function setSiteSession(token){
  try{
    if(token) localStorage.setItem(SITE_SESSION_KEY, token);
    else localStorage.removeItem(SITE_SESSION_KEY);
  }catch(e){}
}
function rememberedOwner(){
  try{ return localStorage.getItem(SITE_OWNER_KEY) || null; }catch(e){ return null; }
}
function rememberOwner(login){
  try{
    if(login) localStorage.setItem(SITE_OWNER_KEY, login);
    else localStorage.removeItem(SITE_OWNER_KEY);
  }catch(e){}
}
function forgetSiteSession(){
  setSiteSession(null);
  rememberOwner(null);
  siteOwner = null;
  siteEditor = false;
  siteReader = null;
  setCloudsFromService(null);
  updateOwnerBtn();
}
function siteApiOrigin(){
  try{ return new URL(SITE_API).origin; }catch(e){ return null; }
}

/* A session travels in a header, not a cookie. The service lives on a
   different site from the page, and browsers now refuse third-party cookies
   by default — a cookie session would work on one browser and silently not
   on the next.
 *
   Any answer may carry a renewed session (worker/index.js, renew), and the
   one it replaces can no longer be renewed: GitHub takes each refresh token
   once. So requests go one at a time, each reading the session the last
   one left — two at once, both renewing the same session, would have the
   second refused and sign the owner out. Resolves to {res, body}; rejects
   only when the service could not be reached. */
let siteChain = Promise.resolve();
function siteRequest(path, init){
  const run = siteChain.then(async ()=>{
    const token = siteSession();
    const headers = Object.assign({}, (init && init.headers) || {});
    if(token) headers.Authorization = 'Bearer ' + token;
    const res = await fetch(SITE_API + path, Object.assign({}, init || {}, {headers, cache:'no-store'}));
    let body = null;
    try{ body = await res.json(); }catch(e){}
    if(body && typeof body.session === 'string' && body.session) setSiteSession(body.session);
    return {res, body};
  });
  siteChain = run.catch(()=>{});
  return run;
}
/* No connection is not worth a request that can only fail — and on a
   phone that has lost its signal, can take a long time to. */
function siteOffline(){
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}
function siteError(code, message, body){
  const e = new Error(message);
  e.code = code;
  if(body && Array.isArray(body.conflicts)) e.conflicts = body.conflicts;
  return e;
}
/* What collided, in words: the entries by their names on the chart where
   the service named one, the part of the chart otherwise. The service
   names a part as chart.json does (`nodes`, `edgeStyles`, …). */
const SITE_REGION_WORDS = {nodes: 'entries', edgeStyles: 'connector styles', stickers: 'stickers', media: 'pictures',
                           comments: 'comments', tagCats: 'tag categories', refs: 'references', settings: 'the chart\u2019s settings',
                           format: 'the chart\u2019s form'};
/* The chart as the service merged it. Through applyEdit, as an import is:
   one step of undo, and undoing it is an edit like any other. The paths
   the save lifted its own pictures to are given their bytes back, because
   the site serves them only once it has been published again. */
function takeMergedChart(chart, uris){
  let t = String(chart);
  Object.keys(uris || {}).forEach(ref=>{ t = t.split(ref).join(uris[ref]); });
  importChartFromText(t);
  savedParts = snapshotParts();
}
/* A Save kept on this device by a page from before 0.23 holds the chart
   as regions, which the service no longer takes. It is the same chart,
   and is sent as the file it now is. */
function keptChart(kept){
  if(!kept) return null;
  if(typeof kept.chart === 'string') return kept.chart;
  if(kept.parts && typeof kept.parts === 'object'){
    try{
      return chartText(chartJsonOf(REGION_NAMES.map(name=>
        `/* @@EDIT:${name}:START@@ */\n${kept.parts[name] || ''}\n/* @@EDIT:${name}:END@@ */`).join('\n')));
    }catch(e){ return null; }
  }
  return null;
}

/* The way in is GitHub's own mark, and the way out a door in the
   accent's red, with the account's picture beside it (the owner's ask,
   23.10) — a word in capitals on each was the widest thing in the bar on
   a phone, and took a row of its own. The picture is GitHub's for the
   login, asked of github.com directly; one that does not come is simply
   not shown. */
const SIGN_OUT_DOOR_SVG = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" ' +
  'stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
  '<path d="M13 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21H13"/><path d="M13 3l5 1.6v14.8L13 21z" fill="currentColor" fill-opacity="0.18"/>' +
  '<circle cx="15.2" cy="12.4" r="0.9" fill="currentColor" stroke="none"/></svg>';
const ownerAvatar = document.getElementById('ownerAvatar');
const ownerFace = document.getElementById('ownerFace');
if(ownerAvatar) ownerAvatar.addEventListener('error', ()=>{ ownerAvatar.hidden = true; placeOwnerBtn(); });
/* Signed in with a face to show, the way out is a small square over the
   face's lower right corner (the owner's list of 28.11) rather than a
   button of its own under the language; with no face, or signed out, it
   is back under the language as the way in. */
/* Signed out, the way in stands where the face will: as big, in the same
   place, a rounded square where the face is round (the owner's list of
   1.12, evening). */
function placeOwnerBtn(){
  if(!ownerFace || !ownerAvatar || !ownerBtn) return;
  const onFace = !ownerAvatar.hidden;
  const wayIn = !onFace && !ownerBtn.hidden && !ownerBtn.classList.contains('signed-in');
  ownerFace.hidden = !(onFace || wayIn);
  ownerBtn.classList.toggle('as-face', wayIn);
  const home = document.querySelector('.tb-account');
  if((onFace || wayIn) && ownerBtn.parentNode !== ownerFace) ownerFace.appendChild(ownerBtn);
  else if(!onFace && !wayIn && home && ownerBtn.parentNode !== home) home.appendChild(ownerBtn);
}
function updateOwnerBtn(){
  if(!ownerBtn) return;
  ownerBtn.hidden = !(ON_SITE && SITE_API);
  const who = siteOwner || siteReader;
  ownerBtn.innerHTML = who ? SIGN_OUT_DOOR_SVG : GITHUB_MARK_SVG;
  ownerBtn.setAttribute('aria-label', who ? 'Sign out' : 'Sign in');
  ownerBtn.classList.toggle('signed-in', !!who);
  if(ownerAvatar){
    const src = who && who !== 'owner' ? `https://github.com/${encodeURIComponent(who)}.png?size=64` : '';
    if(src && ownerAvatar.getAttribute('src') !== src) ownerAvatar.src = src;
    ownerAvatar.hidden = ownerBtn.hidden || !src;
    ownerAvatar.title = who ? `Signed in as ${who}` : '';
  }
  placeOwnerBtn();
  ownerBtn.title = siteOwner && siteEditor
    ? `Signed in as ${siteOwner}, who edits the chart with its owner. Sign out to see the chart as readers do.`
    : siteOwner
    ? `Signed in as ${siteOwner}. Sign out to see the chart as readers do.`
    : siteReader
    ? `Signed in as ${siteReader}, to make suggestions. Sign out to leave.`
    : 'Sign in with GitHub: anyone may suggest a change, and the owner edits.';
}

/* What the owner is told while the page is still a reader's. The save
   state is hidden on a read-only page, and these are exactly the moments
   the page stays one, so they are marked to show through. */
function siteNotice(msg){
  setSaveState('err site-notice', msg);
}

/* The editing parts, on the site. They are a file of their own there
   (LAZY_PARTS, build.py), named where the program ends by RIZOMATICA_EDITOR,
   and fetched here once, the first time the page is to become an editor;
   a reader's page never asks for them. Anywhere else they are already in
   the program, and there is nothing to wait for. Resolves to whether the
   editor is here: with no connection and no copy kept by the service
   worker, the page stays a reader, which is all it can honestly be. */
let editorPartsLoading = null;
function loadEditorParts(){
  const name = window.RIZOMATICA_EDITOR;
  if(!name) return Promise.resolve(true);
  if(!editorPartsLoading){
    editorPartsLoading = new Promise(done=>{
      const s = document.createElement('script');
      s.src = name;
      s.onload = ()=>{ window.RIZOMATICA_EDITOR = ''; done(true); };
      s.onerror = ()=>{
        editorPartsLoading = null;
        s.remove();
        siteNotice('The editor could not be loaded (' + name + '). The chart stays read-only; reload to try again.');
        done(false);
      };
      document.head.appendChild(s);
    });
  }
  return editorPartsLoading;
}

/* Asked once at load, and again whenever a sign-in completes. Anything
   short of a clear "yes, the owner, and your page is current" leaves the
   page a reader — an unreachable service included, since the only thing
   an editor could do without it is lose work at Save. */
async function checkSiteOwner(){
  /* A tab looking back at an older version is nobody's editor, and the
     owner's page beside it is the one with the session's business. */
  if(lookBackSha()) return false;
  if(!ON_SITE || !SITE_API || !siteSession()) return false;
  const kept = await readOutbox();
  if(kept && kept.data && keptChart(kept)) takeOutbox(kept);
  let answer = null;
  if(!siteOffline()){ try{ answer = await siteRequest('/me'); }catch(e){} }
  if(!answer) return workOffline();
  const {res, body: me} = answer;
  if(res.status === 401){
    forgetSiteSession();
    if(sitePending) setSaveState('err', SITE_SIGN_IN_TO_SEND);
    return false;
  }
  if(res.ok && me && me.owner === false && !me.editor && me.login){
    siteReader = me.login;
    updateOwnerBtn();
    return false;
  }
  if(!res.ok || !me || !(me.owner || me.editor)){
    /* Signed in, and the service could not say who that is: the owner
       otherwise sees the button turn and nothing else happen. 0.23.0 was
       published against a service still reading data.js, and this is all
       that showed. */
    if(!res.ok) siteNotice(`Signed in, but the write service failed (${res.status}${me && me.error ? ': ' + me.error : ''}). The chart stays read-only.`);
    return false;
  }
  if(!await loadEditorParts()) return false;
  siteReader = null;
  siteTakesMedia = me.media === true;
  setCloudsFromService(me.clouds);
  siteOwner = me.login || 'owner';
  siteEditor = !!me.editor;
  // Where the chart is kept now, which may not be where it was when this
  // page was built: the owner can move it from the page.
  if(me.data) setDataPlace(me.data);
  rememberOwner(siteOwner);
  updateOwnerBtn();
  /* A kept Save made on an older chart is sent before anything is decided
     about it: if it is what the repository already holds — sent before,
     with the answer lost on the way back — the service says so rather than
     calling it a conflict, and this page is current after all. */
  if(sitePending && me.sha && me.sha !== siteBase) await flushOutbox();
  if(me.sha && siteBase && me.sha !== siteBase && !siteSavedOver.has(me.sha)){
    if(!sitePending) siteNotice('The repository has a newer chart than this page. It is still being published — reload in a few minutes to edit.');
    return false;
  }
  markEditable();
  if(sitePending) flushOutbox();
  return true;
}

/* With no answer to be had, the last one stands. Only an owner this
   browser has already seen confirmed is let in, and only while it still
   holds the session the service will check. */
async function workOffline(){
  const who = rememberedOwner();
  if(!who || !siteSession()) return false;
  if(!await loadEditorParts()) return false;
  siteOwner = who;
  updateOwnerBtn();
  markEditable();
  if(!sitePending && !isDirty()) setSaveState('ok', 'No connection \u2014 Save keeps changes on this device until there is one');
  return true;
}

/* A popup rather than a redirect, so that unsaved work in this tab is still
   here when the sign-in comes back — a session that expired mid-edit is
   renewed without losing the edit. A browser that refuses the popup gets
   the redirect, which returns to this address. Every sign-in on the page
   asks for a reader's session, which the service makes the owner's when
   the account is one; asked without `as`, it still refuses anyone else. */
function siteSignIn(as){
  const base = SITE_API + '/login?origin=' + encodeURIComponent(location.origin) + (as === 'reader' ? '&as=reader' : '');
  const w = window.open(base, 'rizomatica-sign-in', 'width=520,height=720');
  if(w) return;
  location.href = base + '&return=' + encodeURIComponent(location.origin + location.pathname);
}
function siteSignOut(){
  forgetSiteSession();
  siteSuggestions = null;
  paintSuggestionMarks();
  markReadOnly();
  updateOwnerBtn();
  /* What was listed came through the session; what any reader may see
     comes from GitHub, so it is fetched again rather than kept. */
  loadSuggestions();
}

window.addEventListener('message', ev=>{
  if(!ON_SITE || ev.origin !== siteApiOrigin()) return;
  const token = ev.data && ev.data.rizomaticaSession;
  if(typeof token !== 'string' || !token) return;
  setSiteSession(token);
  checkSiteOwner().then(()=>{ if(suggestionsOpen()){ paintSuggestForm(); loadSuggestions(); } });
});



/* ---- the outbox: a Save that could not be sent yet ---- */
const SITE_SIGN_IN_TO_SEND = 'Changes saved on this device are waiting \u2014 press Sign in to send them';
function readOutbox(){ return draftDo('readonly', st=> st.get(SITE_OUTBOX_KEY)); }
function dropOutbox(){ return draftDo('readwrite', st=> st.delete(SITE_OUTBOX_KEY)); }
function putOutbox(entry){ return draftDo('readwrite', st=> st.put(entry, SITE_OUTBOX_KEY)); }


/* Opening with a Save still kept: that IS the chart on this device. Taken
   once — a later sign-in asks again, and by then the chart may have been
   edited on top of it. */
let outboxTaken = false;
function takeOutbox(kept){
  sitePending = true;
  if(kept.base) siteBase = kept.base;
  if(outboxTaken) return;
  outboxTaken = true;
  try{
    putChartData(kept.data);
    savedParts = snapshotParts();
    rebuildChart();
    buildSideTabs();
  }catch(e){}
  refreshSaveUI();
}


/* The connection coming back. A phone does not always say so with an
   'online' event — a page brought back to the front is asked too. */
function siteReconnected(){
  if(!ON_SITE || !SITE_API || !siteSession() || siteOffline()) return;
  if(readOnlyView || !siteOwner) checkSiteOwner();
  else if(sitePending) flushOutbox();
}
window.addEventListener('online', siteReconnected);
document.addEventListener('visibilitychange', ()=>{
  if(document.visibilityState === 'visible' && sitePending) siteReconnected();
});

/* One sign-in for everybody (the owner's ask, 22.10). It is the reader's
   sign-in, which the service turns into the owner's session when the
   account is the owner's (see callback in worker/index.js) — so whoever
   signs in may suggest, and the owner edits as before. It used to be
   "Owner sign-in", and a reader who pressed it was turned away. */
if(ownerBtn) ownerBtn.onclick = ()=>{ if(siteOwner || siteReader) siteSignOut(); else siteSignIn('reader'); };

/* The redirect path hands the session back in the fragment, which never
   reaches any server. It is taken out of the address at once, so it is not
   left in the history or in a link somebody copies. */
/* Drawn everywhere, hidden off the site: the button is the GitHub mark
   from the start, not an empty box waiting to be told what it is. */
updateOwnerBtn();
if(ON_SITE){
  const m = /(?:^#|&)rizomatica-session=([^&]+)/.exec(location.hash || '');
  if(m){
    setSiteSession(decodeURIComponent(m[1]));
    try{ window.history.replaceState(null, '', location.pathname + location.search); }catch(e){}
  }
  updateOwnerBtn();
  /* The marks of open suggestions are for every reader, signed in or not,
     so they are asked for as the page opens — through the service once it
     has said who this is, from GitHub itself when nobody is signed in. */
  checkSiteOwner().then(()=> loadSuggestions());
}

/* The site as something a phone can keep: a manifest, so it can be put on
   the home screen and opened without the browser around it, and a worker
   that keeps the page for when there is no signal (src/site/, published
   beside the page). Only on the site — a copy on a disk has nowhere to
   fetch them from, and another host has not published them.
 *
   Added from here rather than written into the page's head, for the same
   reason: in the head they would be asked for everywhere the page is
   opened, and fail loudly everywhere but here. */
if(ON_SITE){
  const head = document.head;
  const link = (rel, href, extra)=>{
    const el = document.createElement('link');
    el.rel = rel; el.href = href;
    Object.assign(el, extra || {});
    head.appendChild(el);
  };
  const meta = (name, content)=>{
    const el = document.createElement('meta');
    el.name = name; el.content = content;
    head.appendChild(el);
  };
  link('manifest', 'manifest.webmanifest');
  // The tab's own icon, E·R, is in the head already (build.py, favicon_link).
  link('apple-touch-icon', 'apple-touch-icon.png');
  meta('theme-color', '#141c2b');
  meta('apple-mobile-web-app-capable', 'yes');
  meta('apple-mobile-web-app-title', 'Rizomatica');
  if(navigator.serviceWorker){
    navigator.serviceWorker.register('sw.js').catch(()=>{});
  }
}

/* What broke in readers' browsers, for the owner, at the top of About.
 *
   The site reports a fault its readers meet (reportFault, 01-store.js) and
   the write service counts it (worker/index.js), one line a fault however
   many readers met it. Reading those counts used to mean the Cloudflare
   dashboard within three days, which in practice meant never; here they
   are wherever the owner already is. Asked each time About opens, so the
   list is as of now; taken off a line at a time, or all at once, once
   dealt with. A service that keeps no counts, an editor, a reader and a
   page off the site show nothing at all. */
const aboutFaults = document.getElementById('aboutFaults');
async function loadFaults(){
  if(!aboutFaults) return;
  const hide = ()=>{ aboutFaults.hidden = true; aboutFaults.textContent = ''; };
  if(!ON_SITE || !SITE_API || !siteOwner || siteEditor || siteOffline()) return hide();
  let answer = null;
  try{ answer = await siteRequest('/faults'); }catch(e){}
  if(!answer || !answer.res.ok || !answer.body || answer.body.kept !== true) return hide();
  paintFaults(Array.isArray(answer.body.faults) ? answer.body.faults : []);
}
async function dropFaults(what){
  try{
    await siteRequest('/faults/clear', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(what)});
  }catch(e){}
  loadFaults();
}
document.getElementById('aboutToggle').addEventListener('click', loadFaults);

