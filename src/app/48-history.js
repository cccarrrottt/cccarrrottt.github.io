/* =========================================================================
   THE CHART'S HISTORY
   -------------------------------------------------------------------------
   Every Save on the site is a commit of the chart's file (DATA_PLACE:
   src/chart.json, or wherever 00-config.js keeps it), so the history of
   the chart is its repository's history of that one file — the way a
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
/* `place`: whose file is being listed. It starts as DATA_PLACE and goes
   back through every move (historyMovedFrom), one place after another. */
const historyState = {page: 0, done: false, busy: false, day: '', place: null, seen: null};

function historyRepoUrl(place){ return 'https://github.com/' + (place || DATA_PLACE).repo; }
/* The edits, as GitHub lists them for the file. */
async function fetchChartHistory(page, place){
  place = place || DATA_PLACE;
  const url = 'https://api.github.com/repos/' + place.repo + '/commits?path=' + place.path +
              '&sha=' + place.branch + '&per_page=' +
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
function historyRow(c, place){
  place = place || DATA_PLACE;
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
  link('history-version', 'Chart', good ? historyRepoUrl(place) + '/blob/' + sha + '/' + place.path : '',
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
    a('diff', historyRepoUrl(place) + '/commit/' + sha, 'What this edit changed, on GitHub');
    links.appendChild(document.createTextNode(' | '));
    a('since', historyRepoUrl(place) + '/compare/' + sha + '...' + place.branch, 'Everything changed from this version to now, on GitHub');
    links.appendChild(document.createTextNode(' | '));
    /* …and the chart itself as that save left it, on this page, with
       what has changed since marked on it (openLookBack, below). */
    const look = document.createElement('a');
    look.className = 'history-look';
    look.href = lookBackHref(sha, place); look.target = '_blank'; look.rel = 'noopener';
    look.textContent = 'look'; look.title = 'This version drawn, with what has changed since marked on it';
    links.appendChild(look);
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
function addHistoryRow(c, place){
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
  historyList.appendChild(historyRow(c, place));
}
/* The history goes on past a move (the fourth review, 14.12): the file
   at a new place begins with the commit that moved it there, which names
   where it came from ("Chart: moved here from owner/name/path@branch",
   place, worker/place.js), and the edits before it are that file's. */
function historyMovedFrom(c){
  const m = /^Chart: moved here from (\S+)/.exec(String((c && c.commit && c.commit.message) || ''));
  const d = m && dataPlaceOf(m[1]);
  return d && d.branch ? d : null;
}
function addHistoryMove(from){
  const li = document.createElement('li');
  li.className = 'history-day history-move';
  li.textContent = 'Before this, the chart was kept at ';
  const where = document.createElement('a');
  where.href = historyRepoUrl(from) + '/blob/' + from.branch + '/' + from.path;
  where.target = '_blank'; where.rel = 'noopener';
  where.textContent = from.repo + '/' + from.path;
  where.setAttribute('translate', 'no');
  li.appendChild(where);
  historyList.appendChild(li);
  historyState.day = '';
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
    /* …and past a move it goes straight on, so a place whose own file
       has few saves does not end the list where the move began. */
    let shown = 0, crossed = false;
    for(let tries = 0; tries < 4 && (!shown || crossed) && !historyState.done; tries++){
      crossed = false;
      const place = historyState.place;
      const list = await fetchChartHistory(historyState.page + 1, place);
      historyState.page++;
      list.filter(isChartSave).forEach(c=>{ addHistoryRow(c, place); shown++; });
      if(list.length < HISTORY_PER_PAGE){
        /* The end of this place's file: on to where it was moved from,
           once each, so two moves back and forth cannot go round. */
        const from = historyMovedFrom(list[list.length - 1]);
        const key = from && (from.repo + '/' + from.path + '@' + from.branch).toLowerCase();
        if(from && !historyState.seen.has(key)){
          historyState.seen.add(key);
          historyState.place = from; historyState.page = 0;
          addHistoryMove(from);
          crossed = true;
        }else historyState.done = true;
      }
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
  if(all) all.href = historyRepoUrl() + '/commits/' + DATA_PLACE.branch + '/' + DATA_PLACE.path;
  /* Read afresh each time it opens, so a Save just made is in it. */
  historyList.textContent = '';
  historyState.page = 0; historyState.done = false; historyState.day = '';
  historyState.place = Object.assign({}, DATA_PLACE);
  historyState.seen = new Set([(DATA_PLACE.repo + '/' + DATA_PLACE.path + '@' + DATA_PLACE.branch).toLowerCase()]);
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

/* =========================================================================
   THE CHART AS IT STOOD, AND WHAT HAS CHANGED SINCE
   -------------------------------------------------------------------------
   Each save in the history opens, in a tab of its own, as the chart it
   was (the third review's item 14, 8.12): this page with `#at=<commit>`
   in its address, read-only, drawing the chart's file (DATA_PLACE) of that commit
   in place of its own, with the difference marked on it — what that save
   had and is gone now in red, what has been added since as a dashed green
   box where it stands now, what changed in amber and what only moved in
   blue. "Now" on its bar draws today's chart with the same marks turned
   round, and the two can be flipped between, which is how a picture's
   difference is looked at; the connectors and settings are drawn as they
   were but not marked. GitHub's own diff of the file is still a link away
   in the history, for the lines themselves.

   A tab of its own, so the owner's page — an unsaved edit, a draft, the
   outbox — is never the page that looks back: this one asks nobody who
   it is (checkSiteOwner), offers no draft (lookForDraft), never becomes
   an editor (markEditable) and keeps nothing when it is closed.
   ========================================================================= */
/* Which commit this page is looking back at, from its address: a
   function, so the parts before this one can ask it while the page opens. */
function lookBackSha(){
  const m = /(?:^#|&)at=([0-9a-f]{7,40})(?=&|$)/.exec(location.hash || '');
  return m ? m[1] : null;
}
/* A save made before a move is in the file at the place it was moved
   from, which the address then names too (`in`). */
function lookBackHref(sha, place){
  const elsewhere = place && (place.repo !== DATA_PLACE.repo || place.path !== DATA_PLACE.path);
  return location.href.split('#')[0] + '#at=' + sha +
    (elsewhere ? '&in=' + encodeURIComponent(place.repo + '/' + place.path + '@' + place.branch) : '');
}
function lookBackPlace(){
  const m = /(?:^#|&)in=([^&]+)/.exec(location.hash || '');
  let d = null;
  try{ d = m ? dataPlaceOf(decodeURIComponent(m[1])) : null; }catch(e){}
  return d || DATA_PLACE;
}
const lookBack = {sha: null, data: {then: null, now: null}, geo: {then: null, now: null}, showing: 'now', bar: null, layer: null};
/* The file as that commit had it, from GitHub's API as anyone reads it —
   the history's own host, so the site's policy already lets it in. */
async function fetchChartAt(sha){
  const place = lookBackPlace();
  const url = 'https://api.github.com/repos/' + place.repo + '/contents/' + place.path + '?ref=' + encodeURIComponent(sha);
  const res = await fetch(url, {headers: {Accept: 'application/vnd.github.raw+json'}});
  if(!res.ok) throw new Error('GitHub answered ' + res.status);
  return res.text();
}
/* A file read as Import reads it (chartOfText, then the same cleaning),
   into the shape putChartData takes. */
function lookBackDataOf(text){
  const c = chartOfText(text);
  if(!c.nodes || !c.nodes.length) throw new Error('no chart in that version');
  const settings = Object.assign({}, c.settings || {});
  if(typeof settings.format === 'number' && settings.format > DATA_FORMAT) throw new Error('that version is newer than this page');
  return {
    nodes: c.nodes.map(it=> recordOfEntry(entryInMemory(it))),
    edgeStyles: c.edgeStyles || [], stickers: sanitizeStickers(c.stickers || []),
    media: sanitizeMedia(c.media || []), comments: c.comments || [],
    tagCats: sanitizeTagCats(c.tagCats || []), refs: sanitizeRefs(c.refs || []), settings
  };
}
/* Where each entry is drawn: its box, as the model laid it out. */
function lookBackGeometry(){
  const m = new Map();
  nodes.forEach((n, id)=>{ if(Number.isFinite(n.x) && Number.isFinite(n.w)) m.set(id, {x: n.x, y: n.y, w: n.w, h: n.h}); });
  return m;
}
/* What happened to each entry between the two versions, by its id: only
   in one, changed, or only moved (the same record but for `pos`). */
function lookBackDifference(shown, other){
  const recs = data=> new Map(data.nodes.map(r=> [idOf(r), r]));
  const a = recs(shown), b = recs(other);
  const plain = r=> JSON.stringify(Object.assign({}, r, {pos: undefined}));
  const out = {only: [], changed: [], moved: [], missing: []};
  a.forEach((r, id)=>{
    const o = b.get(id);
    if(!o) out.only.push(id);
    else if(JSON.stringify(r) !== JSON.stringify(o)) (plain(r) === plain(o) ? out.moved : out.changed).push(id);
  });
  b.forEach((r, id)=>{ if(!a.has(id)) out.missing.push(id); });
  return out;
}
const LOOK_BACK_PAD = 6;
function drawLookBack(){
  const which = lookBack.showing, other = which === 'then' ? 'now' : 'then';
  const diff = lookBackDifference(lookBack.data[which], lookBack.data[other]);
  if(!lookBack.layer){
    lookBack.layer = document.createElementNS(NS, 'g');
    lookBack.layer.id = 'lookBackLayer';
  }
  // Last in the drawing, over every entry, and never in the way of a press.
  viewport.appendChild(lookBack.layer);
  lookBack.layer.textContent = '';
  /* Red for what one version has and the other has not, green for what
     the other has: which is "gone" and which "added" turns with the view. */
  const onlyKind = which === 'then' ? 'gone' : 'added', missingKind = which === 'then' ? 'added' : 'gone';
  const box = (g, kind, ghost)=>{
    if(!g) return;
    const r = document.createElementNS(NS, 'rect');
    r.setAttribute('x', g.x - LOOK_BACK_PAD); r.setAttribute('y', g.y - LOOK_BACK_PAD);
    r.setAttribute('width', g.w + 2 * LOOK_BACK_PAD); r.setAttribute('height', g.h + 2 * LOOK_BACK_PAD);
    r.setAttribute('rx', 6);
    r.setAttribute('class', 'look-back-mark ' + kind + (ghost ? ' ghost' : ''));
    lookBack.layer.appendChild(r);
  };
  const here = lookBack.geo[which], there = lookBack.geo[other] || new Map();
  diff.only.forEach(id=> box(here.get(id), onlyKind));
  diff.changed.forEach(id=> box(here.get(id), 'changed'));
  diff.moved.forEach(id=> box(here.get(id), 'moved'));
  diff.missing.forEach(id=> box(there.get(id), missingKind, true));
  const count = {gone: 0, added: 0, changed: diff.changed.length, moved: diff.moved.length};
  count[onlyKind] += diff.only.length;
  count[missingKind] += diff.missing.length;
  lookBack.bar.querySelectorAll('[data-count]').forEach(el=>{ el.textContent = count[el.dataset.count]; });
  lookBack.bar.querySelectorAll('[data-show]').forEach(b=> b.setAttribute('aria-pressed', b.dataset.show === which ? 'true' : 'false'));
  return count;
}
/* One version or the other in the page, drawn, with its marks. */
function showLookBack(which){
  lookBack.showing = which;
  putChartData(JSON.parse(JSON.stringify(lookBack.data[which])));
  rebuildChart();
  lookBack.geo[which] = lookBackGeometry();
  /* The other's boxes are the ones the dashed marks need: drawn once,
     unseen, the first time they are asked for. */
  const other = which === 'then' ? 'now' : 'then';
  if(!lookBack.geo[other]){
    putChartData(JSON.parse(JSON.stringify(lookBack.data[other])));
    rebuildChart();
    lookBack.geo[other] = lookBackGeometry();
    putChartData(JSON.parse(JSON.stringify(lookBack.data[which])));
    rebuildChart();
  }
  return drawLookBack();
}
function lookBackBar(sha){
  const bar = document.createElement('div');
  bar.id = 'lookBackBar';
  bar.className = 'look-back-bar';
  bar.setAttribute('role', 'status');
  const say = document.createElement('span');
  say.className = 'look-back-say';
  say.textContent = 'The chart as it stood after a save';
  const code = document.createElement('code');
  code.setAttribute('translate', 'no');
  code.textContent = ' ' + sha.slice(0, 7);
  say.appendChild(code);
  bar.appendChild(say);
  const flip = document.createElement('span');
  flip.className = 'look-back-flip';
  [['then', 'Then'], ['now', 'Now']].forEach(([k, label])=>{
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.show = k; b.textContent = label;
    b.title = k === 'then' ? 'The chart as this save left it' : 'The chart as it is now';
    b.onclick = ()=>{ if(lookBack.data.then) showLookBack(k); };
    flip.appendChild(b);
  });
  bar.appendChild(flip);
  const key = document.createElement('span');
  key.className = 'look-back-key';
  [['gone', 'gone since'], ['added', 'added since'], ['changed', 'changed'], ['moved', 'moved']].forEach(([k, label])=>{
    const i = document.createElement('span');
    i.className = 'look-back-item ' + k;
    const n = document.createElement('b'); n.dataset.count = k; n.textContent = '…';
    i.appendChild(n);
    i.appendChild(document.createTextNode(' ' + label));
    key.appendChild(i);
  });
  bar.appendChild(key);
  const back = document.createElement('a');
  back.className = 'look-back-out';
  back.href = location.href.split('#')[0];
  back.textContent = 'Back to the chart';
  bar.appendChild(back);
  document.body.appendChild(bar);
  return bar;
}
async function openLookBack(){
  const sha = lookBackSha();
  if(!sha) return;
  lookBack.sha = sha;
  document.body.classList.add('looking-back');
  markReadOnly();
  lookBack.bar = lookBackBar(sha);
  lookBack.data.now = JSON.parse(JSON.stringify(chartData()));
  lookBack.geo.now = lookBackGeometry();
  try{
    lookBack.data.then = lookBackDataOf(await fetchChartAt(sha));
  }catch(e){
    lookBack.bar.querySelector('.look-back-say').textContent =
      'That version of the chart could not be read from GitHub just now. This is the chart as it is.';
    lookBack.bar.classList.add('failed');
    return;
  }
  showLookBack('then');
}
/* A tab opened on another version, or this one told to look at one. */
window.addEventListener('hashchange', ()=>{
  const sha = lookBackSha();
  if(sha && sha !== lookBack.sha) location.reload();
});
openLookBack();
