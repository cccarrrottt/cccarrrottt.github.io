/* =========================================================================
   THE CHART'S HISTORY
   -------------------------------------------------------------------------
   Every Save on the site is a commit of src/chart.json, so the history of
   the chart is the repository's history of that one file — the way a
   wiki's page has its own history (the owner's list of 22.11, night: "as
   on TFWiki"). About opens it: each edit by when, by whom and what it was
   called, newest first, with the change itself (what that edit did) and
   everything since (what has changed from it to now) a link away on
   GitHub, which draws the difference of two versions of the file better
   than this page could.

   Read from GitHub's API as anyone reads it, with no session: the chart's
   history is as public as the repository is. Thirty to a page, and the
   next thirty on asking. A copy with no way to GitHub (offline, a file on
   disk with no connection) says it could not read it and still offers
   the link, which is all the history there is to give it.
   ========================================================================= */
const historyOverlay = document.getElementById('historyOverlay');
const historyToggle = document.getElementById('historyToggle');
const historyList = document.getElementById('historyList');
const HISTORY_PER_PAGE = 30;
const historyState = {page: 0, done: false, busy: false, day: ''};

function historyRepoUrl(){ return 'https://github.com/' + SITE_REPO; }
/* The edits, as GitHub lists them for the file. */
async function fetchChartHistory(page){
  const url = 'https://api.github.com/repos/' + SITE_REPO + '/commits?path=src/chart.json&per_page=' +
              HISTORY_PER_PAGE + '&page=' + page;
  const res = await fetch(url, {headers: {Accept: 'application/vnd.github+json'}});
  if(!res.ok) throw new Error('GitHub answered ' + res.status);
  const list = await res.json();
  if(!Array.isArray(list)) throw new Error('GitHub answered with something else');
  return list;
}
/* Only the chart's own saves (the owner's list of 28.11). The file is
   also touched by the platform's own work — a format moved on, a
   picture made lighter — which is not an edit of the chart. A save from
   the site says so: the write service signs every commit it makes
   (saveTitle and the body under it, worker/index.js). */
function isChartSave(c){
  const m = String((c.commit && c.commit.message) || '');
  return /through the chart's own Save button/.test(m) || /^(Save the chart from the site|Chart: )/.test(m);
}
/* What a save did, as its title says it: "Chart: 2 entries added, 1
   changed; 1 connector removed". The count beside it is what was added
   less what was taken away, as a wiki's is the bytes; a save that only
   changed things is ±0, and one from before the titles said is unknown. */
function historySummary(title){
  const t = String(title || '');
  if(!/^Chart: /.test(t)) return {what: '', delta: null, minor: false};
  const what = t.slice(7);
  let delta = 0, counted = false;
  what.replace(/(\d+) [^,;]*?(added|removed)/g, (m, n, w)=>{ counted = true; delta += (w === 'added' ? 1 : -1) * +n; return m; });
  /* …and a save of a few things names each (0.30.0): «entry "X" added». */
  what.replace(/" (added|removed)(?=;|$)/g, (m, w)=>{ counted = true; delta += w === 'added' ? 1 : -1; return m; });
  /* Minor, as a wiki marks one: nothing but the settings or the notes in
     the margin. */
  const minor = what.split('; ').every(b=> /^(settings \(|notes in the margin)/.test(b));
  return {what, delta: counted || /changed|moved|renamed|resized|reconnected/.test(what) ? delta : null, minor};
}
function historyDay(iso){
  const d = new Date(iso);
  if(isNaN(d)) return '';
  const lang = (typeof pageLang === 'string' && pageLang !== 'en') ? pageLang : 'en-GB';
  try{ return d.toLocaleDateString(lang, {day: 'numeric', month: 'long', year: 'numeric'}); }
  catch(e){ return d.toISOString().slice(0, 10); }
}
function historyWhen(iso){
  const d = new Date(iso);
  if(isNaN(d)) return '';
  const lang = (typeof pageLang === 'string' && pageLang !== 'en') ? pageLang : 'en-GB';
  try{ return d.toLocaleTimeString(lang, {hour: '2-digit', minute: '2-digit'}); }
  catch(e){ return d.toISOString().slice(11, 16); }
}
/* One line to a save, laid out as a wiki's recent changes are (the
   owner's list of 28.11, after TFWiki): the version, when, how much,
   who, the change itself, and what it was. */
function historyRow(c){
  const li = document.createElement('li');
  li.className = 'history-item';
  const commit = c.commit || {};
  const who = (c.author && c.author.login) || (commit.author && commit.author.name) || '';
  const when = (commit.committer && commit.committer.date) || (commit.author && commit.author.date) || '';
  const sha = String(c.sha || '');
  const good = /^[0-9a-f]{7,40}$/.test(sha);
  const sum = historySummary(String(commit.message || '').split('\n')[0]);
  const text = s=> li.appendChild(document.createTextNode(s));
  const link = (cls, label, href, title)=>{
    const a = document.createElement(href ? 'a' : 'span');
    a.className = cls;
    if(href){ a.href = href; a.target = '_blank'; a.rel = 'noopener'; }
    a.textContent = label;
    if(title) a.title = title;
    li.appendChild(a);
    return a;
  };
  if(sum.minor){
    const m = document.createElement('abbr');
    m.className = 'history-minor'; m.textContent = 'm'; m.title = 'This is a minor edit';
    li.appendChild(m); text(' ');
  }
  link('history-version', 'Chart', good ? historyRepoUrl() + '/blob/' + sha + '/src/chart.json' : '',
       'The chart as it stood after this edit, on GitHub');
  text('; ');
  const time = document.createElement('time');
  time.className = 'history-when';
  if(when) time.dateTime = when;
  time.textContent = historyWhen(when);
  li.appendChild(time);
  if(sum.delta !== null){
    text(' . . ');
    const d = document.createElement('span');
    d.className = 'history-delta' + (sum.delta > 0 ? ' up' : sum.delta < 0 ? ' down' : '');
    d.textContent = '(' + (sum.delta > 0 ? '+' + sum.delta : sum.delta < 0 ? '−' + (-sum.delta) : '±0') + ')';
    d.title = 'Added less taken away';
    li.appendChild(d);
  }
  text(' . . ');
  const by = link('history-who', who, who ? 'https://github.com/' + encodeURIComponent(who) : '', '');
  by.setAttribute('translate', 'no');
  if(good){
    text(' (');
    const links = document.createElement('span');
    links.className = 'history-links';
    const a = (label, href, title)=>{
      const x = document.createElement('a');
      x.href = href; x.target = '_blank'; x.rel = 'noopener';
      x.textContent = label; x.title = title;
      links.appendChild(x);
    };
    a('diff', historyRepoUrl() + '/commit/' + sha, 'What this edit changed, on GitHub');
    links.appendChild(document.createTextNode(' | '));
    a('since', historyRepoUrl() + '/compare/' + sha + '...main', 'Everything changed from this version to now, on GitHub');
    li.appendChild(links);
    text(')');
  }
  /* What the edit was: the service's own words for it, so never
     translated, in brackets and italic as a wiki's summary is. */
  if(sum.what){
    text(' ');
    const what = document.createElement('span');
    what.className = 'history-what';
    what.setAttribute('translate', 'no');
    what.textContent = '(' + sum.what + ')';
    li.appendChild(what);
  }
  return li;
}
/* A heading for each day, as a wiki's list has, before its first save. */
function addHistoryRow(c){
  const commit = c.commit || {};
  const when = (commit.committer && commit.committer.date) || (commit.author && commit.author.date) || '';
  const day = historyDay(when);
  if(day && day !== historyState.day){
    historyState.day = day;
    const h = document.createElement('li');
    h.className = 'history-day';
    h.textContent = day;
    historyList.appendChild(h);
  }
  historyList.appendChild(historyRow(c));
}
async function loadHistoryPage(){
  if(historyState.busy || historyState.done) return;
  historyState.busy = true;
  const more = document.getElementById('historyMore');
  const note = document.getElementById('historyNote');
  if(more) more.disabled = true;
  note.textContent = 'Reading the history…';
  note.hidden = false;
  try{
    /* A page of the file's commits may hold no save at all; then the next
       is read, a few at most, so that "More" always brings something. */
    let shown = 0;
    for(let tries = 0; tries < 3 && !shown && !historyState.done; tries++){
      const list = await fetchChartHistory(historyState.page + 1);
      historyState.page++;
      list.filter(isChartSave).forEach(c=>{ addHistoryRow(c); shown++; });
      if(list.length < HISTORY_PER_PAGE) historyState.done = true;
    }
    const any = !!historyList.querySelector('.history-item');
    note.hidden = any;
    if(!any) note.textContent = 'No edits yet.';
  }catch(e){
    note.textContent = 'The history could not be read from GitHub just now. It is on GitHub itself, below.';
  }finally{
    historyState.busy = false;
    if(more){ more.disabled = false; more.hidden = historyState.done || !historyList.querySelector('.history-item'); }
  }
}
function openHistory(){
  closeToolbarMenus('historyOverlay');
  historyOverlay.classList.add('open');
  historyToggle.setAttribute('aria-expanded', 'true');
  const all = document.getElementById('historyAll');
  if(all) all.href = historyRepoUrl() + '/commits/main/src/chart.json';
  /* Read afresh each time it opens, so a Save just made is in it. */
  historyList.textContent = '';
  historyState.page = 0; historyState.done = false; historyState.day = '';
  loadHistoryPage();
  document.getElementById('historyClose').focus();
}
function closeHistory(){
  if(!historyOverlay.classList.contains('open')) return;
  historyOverlay.classList.remove('open');
  historyToggle.setAttribute('aria-expanded', 'false');
}
historyToggle.onclick = ()=> historyOverlay.classList.contains('open') ? closeHistory() : openHistory();
document.getElementById('historyClose').onclick = ()=>{ closeHistory(); document.getElementById('aboutToggle').focus(); };
document.getElementById('historyMore').onclick = ()=> loadHistoryPage();
historyOverlay.addEventListener('click', e=>{ if(e.target === historyOverlay) closeHistory(); });
new MutationObserver(()=>{
  if(!historyOverlay.classList.contains('open')) historyToggle.setAttribute('aria-expanded', 'false');
}).observe(historyOverlay, {attributes: true, attributeFilter: ['class']});
