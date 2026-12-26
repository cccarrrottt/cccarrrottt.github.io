/* =========================================================================
   THE OWNER, ON THE PUBLISHED SITE
   The site is static, so writing goes through the write service (worker/): it
   signs the owner in through GitHub and commits the chart on Save; CI then
   publishes. The page only asks who is here — the service is what refuses. */
const SITE_SESSION_KEY = 'rizomatica.site.session';
/* Who the service last said this session was, for opening with no
   connection to ask. Forgotten with the session. */
const SITE_OWNER_KEY = 'rizomatica.site.owner';
/* The key of the kept Save in the draft store (22-file-comments). */
const SITE_OUTBOX_KEY = 'rizomatica.site.outbox' + (CHART_SLUG ? ':' + CHART_SLUG : '');
const ownerBtn = document.getElementById('ownerBtn');
/* The chart.json this page's next save replaces; moves with every save, so a
   second save before the site catches up still works. */
let siteBase = DATA_SHA;
/* The chart.json files saves from this page replaced, so the page's own
   unpublished save is not mistaken for a newer chart. */
const siteSavedOver = new Set();
/* Whether the service takes pictures as files beside the chart (tookMedia);
   asked, not assumed. */
let siteTakesMedia = false;
/* Whether the owner has said where a chart with no home yet is to be kept
   (36c-place.js). Asked once, at the first Save of a fork's empty chart. */
let sitePlaceChosen = false;
let siteOwner = null;
/* Whether the signed-in user is one of EDITORS (worker/): the chart is theirs
   to edit, its settings and suggestions are not. */
let siteEditor = false;
/* A reader signed in to make suggestions (22-file-comments). A reader's
   session opens nothing else; see worker/index.js. */
let siteReader = null;

/* "Remember me", as the service's sign-in page last said it: '1' kept, and
   the next sign-in goes straight through; '0' the session lives only as long
   as the browser does. */
const SITE_REMEMBER_KEY = 'rizomatica.site.remember';
function siteRememberSaid(){
  try{ return localStorage.getItem(SITE_REMEMBER_KEY); }catch(e){ return null; }
}
function setSiteRemember(said){
  try{
    if(said === null) localStorage.removeItem(SITE_REMEMBER_KEY);
    else localStorage.setItem(SITE_REMEMBER_KEY, said ? '1' : '0');
  }catch(e){}
}
/* A frame never carries the session: a request there could renew it, which
   GitHub allows once, and leave the owner's own tab with one that is spent. */
function siteSession(){
  if(EMBED || IN_FRAME) return null;
  try{ return localStorage.getItem(SITE_SESSION_KEY) || sessionStorage.getItem(SITE_SESSION_KEY) || null; }catch(e){ return null; }
}
function setSiteSession(token){
  if(EMBED || IN_FRAME) return;
  try{
    const brief = siteRememberSaid() === '0';
    localStorage.removeItem(SITE_SESSION_KEY);
    sessionStorage.removeItem(SITE_SESSION_KEY);
    if(token) (brief ? sessionStorage : localStorage).setItem(SITE_SESSION_KEY, token);
  }catch(e){}
}
/* The GitHub accounts signed in from this browser, newest first: the
   service's sign-in page offers them to pick from. */
const SITE_ACCOUNTS_KEY = 'rizomatica.site.accounts';
function accountsSeenHere(){
  try{
    const v = JSON.parse(localStorage.getItem(SITE_ACCOUNTS_KEY) || '[]');
    return Array.isArray(v) ? v.filter(a=> typeof a === 'string' && /^[A-Za-z0-9-]{1,39}$/.test(a)).slice(0, 6) : [];
  }catch(e){ return []; }
}
function accountSeenHere(login){
  if(!/^[A-Za-z0-9-]{1,39}$/.test(login || '')) return;
  try{ localStorage.setItem(SITE_ACCOUNTS_KEY, JSON.stringify([login].concat(accountsSeenHere().filter(a=> a !== login)).slice(0, 6))); }catch(e){}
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

/* The session travels in a header, not a cookie: third-party cookies are
   refused by default. Any answer may carry a renewed one. */
let siteChain = Promise.resolve();
function siteRequest(path, init){
  const run = siteChain.then(async ()=>{
    const token = siteSession();
    const headers = Object.assign({}, (init && init.headers) || {});
    if(token) headers.Authorization = 'Bearer ' + token;
    const res = await fetch(siteUrl(path), Object.assign({}, init || {}, {headers, cache:'no-store'}));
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
/* The chart as the service merged it, through applyEdit: one undo step.
   Pictures the save lifted get their bytes back until the site serves them. */
function takeMergedChart(chart, uris){
  let t = String(chart);
  Object.keys(uris || {}).forEach(ref=>{ t = t.split(ref).join(uris[ref]); });
  importChartFromText(t);
  savedParts = snapshotParts();
}
/* A kept Save from before 0.23 holds regions; it is sent as the file it now is. */
function keptChart(kept){
  if(!kept) return null;
  if(typeof kept.chart === 'string') return kept.chart;
  if(kept.parts && typeof kept.parts === 'object'){
    try{
      return chartText(chartJsonOf(Object.keys(kept.parts).map(name=>
        `/* @@EDIT:${name}:START@@ */\n${kept.parts[name] || ''}\n/* @@EDIT:${name}:END@@ */`).join('\n')));
    }catch(e){ return null; }
  }
  return null;
}

/* Sign-in is GitHub's mark; sign-out a red door beside the account's picture. */
const SIGN_OUT_DOOR_SVG = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" ' +
  'stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
  '<path d="M13 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21H13"/><path d="M13 3l5 1.6v14.8L13 21z" fill="currentColor" fill-opacity="0.18"/>' +
  '<circle cx="15.2" cy="12.4" r="0.9" fill="currentColor" stroke="none"/></svg>';
const ownerAvatar = document.getElementById('ownerAvatar');
const ownerFace = document.getElementById('ownerFace');
if(ownerAvatar) ownerAvatar.addEventListener('error', ()=>{ ownerAvatar.hidden = true; placeOwnerBtn(); });
/* With a face, sign-out is a small square on its lower right corner; without,
   it stands under the language as sign-in. */
/* Signed out, sign-in stands where the face will, a rounded square. */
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
  // GitHub's sign-in will not open in a frame, and nobody signs in there.
  ownerBtn.hidden = !(ON_SITE && SITE_API) || EMBED || IN_FRAME;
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

/* Notices the owner sees while the page is still a reader's. */
function siteNotice(msg){
  setSaveState('err site-notice', msg);
}

/* The editing parts are a file of their own on the site (LAZY_PARTS), named by
   RIZOMATICA_EDITOR and fetched once, the first time the page becomes an
   editor. */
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

/* The chart as the repository has it now (the service's /chart), taken in
   place of the one the page was built with when they differ, so a Save shows
   to every reader at once rather than once the site is published again.
   Asked once a load; never into a page with work of its own unsent. */
let liveChartAsked = null;
function takeLiveChart(){
  if(!liveChartAsked) liveChartAsked = (async ()=>{
    if(!ON_SITE || !SITE_API || lookBackSha() || siteOffline()) return false;
    let body = null;
    try{
      const res = await fetch(siteUrl('/chart'));
      if(res.ok) body = await res.json();
    }catch(e){ return false; }
    if(!body || typeof body.chart !== 'string' || !/^[0-9a-f]{40}$/.test(String(body.sha))) return false;
    if(typeof body.data === 'string') setDataPlace(body.data);
    if(body.sha === siteBase || siteSavedOver.has(body.sha) || sitePending || isDirty()) return false;
    let c = null;
    try{ c = chartOfJson(JSON.parse(body.chart)); }catch(e){ caughtFault('takeLiveChart', e); }
    if(!c || chartFormatOf(c.settings) > DATA_FORMAT) return false;
    putChartData({nodes: c.nodes, edgeStyles: c.edgeStyles || [], stickers: c.stickers || [], media: c.media || [],
                  comments: c.comments || [], tagCats: c.tagCats || [], refs: c.refs || [], settings: c.settings});
    siteBase = body.sha;
    if(savedParts) savedParts = snapshotParts();
    rebuildChart();
    // An address naming an entry of a chart that came only now (`?c=`) is answered now.
    if(!selectedId) openEntryFromHash();
    return true;
  })();
  return liveChartAsked;
}

/* Asked at load and after each sign-in. Anything short of "the owner, and your
   page is current" leaves the page a reader. */
async function checkSiteOwner(){
  /* A tab looking back at an older version is nobody's editor, and the
     owner's page beside it is the one with the session's business. */
  if(lookBackSha()) return false;
  if(!ON_SITE || !SITE_API) return false;
  const kept = siteSession() ? await readOutbox() : null;
  // A Save kept on this device is the newer work: it is not drawn over.
  if(kept && kept.data && keptChart(kept)) takeOutbox(kept);
  await takeLiveChart();
  if(!siteSession()) return false;
  let answer = null;
  if(!siteOffline()){ try{ answer = await siteRequest('/me'); }catch(e){} }
  if(!answer) return workOffline();
  const {res, body: me} = answer;
  if(res.status === 401){
    forgetSiteSession();
    if(sitePending) setSaveState('err', SITE_SIGN_IN_TO_SEND);
    return false;
  }
  if(res.ok && me && me.login) accountSeenHere(me.login);
  if(res.ok && me && me.owner === false && !me.editor && me.login){
    siteReader = me.login;
    updateOwnerBtn();
    return false;
  }
  if(!res.ok || !me || !(me.owner || me.editor)){
    /* Signed in, but the service could not say who: said, rather than nothing
       happening. */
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
  /* A kept Save made on an older chart is sent first: if the repository already
     has it, the service says so rather than conflicting. */
  if(sitePending && me.sha && me.sha !== siteBase) await flushOutbox();
  if(me.sha && siteBase && me.sha !== siteBase && !siteSavedOver.has(me.sha)){
    if(!sitePending) siteNotice('The repository has a newer chart than this page. It is still being published — reload in a few minutes to edit.');
    return false;
  }
  markEditable();
  if(sitePending) flushOutbox();
  return true;
}

/* With no answer to be had, the last one stands, only for an owner this browser
   has seen confirmed and while the session holds. */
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

/* A popup, so unsaved work stays in this tab; a browser refusing it gets the
   redirect. */
/* A random word the service hands back with the session (login, worker/auth.js):
   a session is taken only with the word of a sign-in this tab began, so a
   link carrying a session of somebody else's signs nobody in. */
const SIGN_IN_NONCE_KEY = 'rizomatica.site.sign-in';
let signInNonceNow = null;
function newSignInNonce(){
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  const word = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  signInNonceNow = word;
  try{ sessionStorage.setItem(SIGN_IN_NONCE_KEY, word); }catch(e){}
  return word;
}
function signInNonceOk(said){
  let kept = null;
  try{ kept = sessionStorage.getItem(SIGN_IN_NONCE_KEY); }catch(e){}
  const ok = typeof said === 'string' && !!said && (said === signInNonceNow || said === kept);
  if(ok){ signInNonceNow = null; try{ sessionStorage.removeItem(SIGN_IN_NONCE_KEY); }catch(e){} }
  return ok;
}
function siteSignIn(as){
  const seen = accountsSeenHere();
  const base = SITE_API + '/login?origin=' + encodeURIComponent(location.origin) + (as === 'reader' ? '&as=reader' : '')
    + (siteRememberSaid() === '1' ? '&remember=1' : seen.length ? '&accounts=' + encodeURIComponent(seen.join(',')) : '')
    + '&nonce=' + newSignInNonce();
  const w = window.open(base, 'rizomatica-sign-in', 'width=520,height=720');
  if(w) return;
  location.href = base + '&return=' + encodeURIComponent(location.origin + location.pathname);
}
function siteSignOut(){
  forgetSiteSession();
  setSiteRemember(null);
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
  if(typeof token !== 'string' || !token || !signInNonceOk(ev.data.rizomaticaNonce)) return;
  if(typeof ev.data.rizomaticaRemember === 'boolean') setSiteRemember(ev.data.rizomaticaRemember);
  setSiteSession(token);
  checkSiteOwner().then(()=>{ if(suggestionsOpen()){ paintSuggestForm(); loadSuggestions(); } });
});



/* ---- the outbox: a Save that could not be sent yet ---- */
const SITE_SIGN_IN_TO_SEND = 'Changes saved on this device are waiting \u2014 press Sign in to send them';
function readOutbox(){ return draftDo('readonly', st=> st.get(SITE_OUTBOX_KEY)); }
function dropOutbox(){ return draftDo('readwrite', st=> st.delete(SITE_OUTBOX_KEY)); }
function putOutbox(entry){ return draftDo('readwrite', st=> st.put(entry, SITE_OUTBOX_KEY)); }


/* A Save still kept is the chart on this device; taken once. */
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
  }catch(e){ caughtFault('outbox', e); }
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

/* One sign-in for everybody: the service makes it the owner's session when the
   account is the owner's (callback, worker/), so anyone may suggest. */
if(ownerBtn) ownerBtn.onclick = ()=>{ if(siteOwner || siteReader) siteSignOut(); else siteSignIn('reader'); };

/* The redirect hands the session back in the fragment, which is removed from
   the address at once. */
/* Drawn everywhere, hidden off the site: the button is the GitHub mark
   from the start, not an empty box waiting to be told what it is. */
updateOwnerBtn();
if(ON_SITE){
  const m = /(?:^#|&)rizomatica-session=([^&]+)/.exec(location.hash || '');
  if(m){
    const said = /(?:^#|&)rizomatica-nonce=([^&]+)/.exec(location.hash);
    if(signInNonceOk(said && decodeURIComponent(said[1]))){
      setSiteRemember(/(?:^#|&)rizomatica-remember=1(?:&|$)/.test(location.hash));
      setSiteSession(decodeURIComponent(m[1]));
    }
    try{ window.history.replaceState(null, '', location.pathname + location.search); }catch(e){}
  }
  updateOwnerBtn();
  /* Open suggestions' marks are for every reader: through the service once it
     knows who, from GitHub when nobody is signed in. */
  checkSiteOwner().then(()=> loadSuggestions());
}

/* The site as an installable app: a manifest and a service worker keeping the
   page offline (src/site/). Only on the site. */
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

/* Faults readers met, for the owner at the top of About: reported by the site
   (reportFault), counted by the service, one line a fault. */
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

/* The owner's charts, in About: a link to each for anybody once there is
   more than the main one, and the owner's way to add them (36e-charts.js). */
const aboutCharts = document.getElementById('aboutCharts');
async function loadCharts(){
  if(!aboutCharts) return;
  if(!ON_SITE || !SITE_API || siteOffline()){ aboutCharts.hidden = true; return; }
  let list = null;
  try{
    const res = await fetch(SITE_API + '/charts');
    if(res.ok) list = (await res.json()).charts;
  }catch(e){}
  const owner = siteOwner && !siteEditor;
  if(!Array.isArray(list) || (!list.length && !owner)){ aboutCharts.hidden = true; return; }
  aboutCharts.textContent = '';
  const head = document.createElement('h3');
  head.textContent = 'Charts';
  const ul = document.createElement('ul');
  const item = (slug, title)=>{
    const li = document.createElement('li');
    const a = document.createElement('a');
    // A chart's own page says its words to a link's preview (build_site).
    a.href = SITE_BASE + '/' + (slug ? 'c/' + slug + '/' : '');
    a.textContent = title || slug || 'The main chart';
    if(slug === CHART_SLUG) a.setAttribute('aria-current', 'page');
    li.appendChild(a);
    li.dataset.slug = slug;
    ul.appendChild(li);
  };
  item('', '');
  list.forEach(c=> item(c.slug, c.title));
  aboutCharts.append(head, ul);
  aboutCharts.hidden = false;
  if(owner) paintChartsEditing(list);
}
document.getElementById('aboutToggle').addEventListener('click', loadCharts);

