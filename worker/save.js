import {session} from './auth.js';
import {CHART_LISTS, chartText, isRecord, itemName, readChart} from './chart.js';
import {MAX_BODY} from './config.js';
import {appReady, appToken, checkMedia, commitData, currentData, readBlob} from './github.js';
import {httpError, readJson} from './http.js';
import {mergeCharts, mergeLeftLooseEnds, same} from './merge.js';
import {askToPublish, dataOf, livePlace, sameRepo} from './place.js';

/* What a save changed, as the first line of its commit. Every commit used
   to say "Save the chart from the site", so About's history of edits was a
   column of one line, and a commit could only be told from the next by
   opening it. Counted from the two files as values, the way the merge
   reads them; a file that will not read is simply not counted. */
export const SAVE_WORDS = {nodes: ['entry', 'entries'], splits: ['split', 'splits'], edgeStyles: ['connector', 'connectors'], stickers: ['sticker', 'stickers'],
                    media: ['picture', 'pictures'], comments: ['comment', 'comments'], tagCats: ['tag group', 'tag groups'],
                    refs: ['reference', 'references']};
/* What a save did, named (the owner's list of 29.11, evening): «entry
   "Optimus" added; entry "Megatron" moved; connector "Optimus → Megatron"
   moved». A save of a few things says each of them by name and by what
   happened to it; one of many counts them, as every save used to. */
export const SAVE_NAMED = 6;
/* An entry's words without their markup, short enough for a title. */
export function plainWords(s){
  return String(s || '')
    .replace(/\[\[((?:\\.|[^|\]])*)\|(?:\\.|[^\]])*\]\]/g, '$1')
    .replace(/\{\{[srm]:[^}]*\}\}|\{\{(?:ul|ol)\}\}|\{\{hr:[^}]*\}\}/g, '')
    .replace(/\{\{[^|{}]*\|/g, '').replace(/\}\}/g, '')
    .replace(/\*+/g, '').replace(/\\(.)/g, '$1').replace(/\s+/g, ' ').trim();
}
export function clip(s, n){ return s.length > n ? s.slice(0, n - 1) + '…' : s; }
/* What happened to an item that is in both: a move is a change of place
   alone, and a connector moved is one whose ends or corners alone changed. */
export const PLACE_KEYS = {nodes: ['pos'], edgeStyles: ['fromSide', 'toSide', 'fromRing', 'toRing', 'bends', 'bendSides']};
export function changeVerb(k, x, y){
  const keys = [...new Set([...Object.keys(x), ...Object.keys(y)])].filter(f => !same(x[f], y[f]));
  if(k === 'nodes' && keys.length === 1 && keys[0] === 'size') return 'resized';
  if(k === 'nodes' && keys.length === 1 && keys[0] === 'label') return 'renamed';
  if(k === 'nodes' && keys.length === 1 && keys[0] === 'parent') return 'reconnected';
  const place = PLACE_KEYS[k];
  if(place && keys.length && keys.every(f => place.includes(f))) return 'moved';
  return 'changed';
}
export function saveTitle(before, after, pictures){
  let a, b;
  try{ a = readChart(before); b = readChart(after); }catch(e){ return 'Save the chart from the site'; }
  const labels = new Map([...(a.nodes || []), ...(b.nodes || [])].map(n => [n.id, clip(plainWords(n.label) || n.id, 32)]));
  const nameOf = (k, x) => {
    if(k === 'nodes') return labels.get(x.id) || x.id;
    if(k === 'edgeStyles') return `${labels.get(x.from) || x.from} → ${labels.get(x.to) || x.to}`;
    if(k === 'tagCats') return String(x.name);
    return String(itemName(k, x));
  };
  const events = [];
  const counts = [];
  for(const k of Object.keys(CHART_LISTS)){
    const A = new Map((a[k] || []).map(x => [itemName(k, x), x])), B = new Map((b[k] || []).map(x => [itemName(k, x), x]));
    let added = 0, changed = 0, gone = 0;
    for(const [key, x] of B){
      if(!A.has(key)){ added++; events.push([k, nameOf(k, x), 'added']); }
      else if(!same(A.get(key), x)){ changed++; events.push([k, nameOf(k, x), changeVerb(k, A.get(key), x)]); }
    }
    for(const [key, x] of A) if(!B.has(key)){ gone++; events.push([k, nameOf(k, x), 'removed']); }
    const parts = [[added, 'added'], [changed, 'changed'], [gone, 'removed']].filter(([c]) => c)
      .map(([c, w]) => `${c} ${SAVE_WORDS[k][c === 1 ? 0 : 1]} ${w}`);
    if(parts.length) counts.push(parts.join(', '));
  }
  const bits = events.length && events.length <= SAVE_NAMED
    ? events.map(([k, name, verb]) => `${SAVE_WORDS[k][0]} "${name}" ${verb}`)
    : counts;
  const sa = a.settings || {}, sb = b.settings || {};
  if(!same(sa.ink, sb.ink)) bits.push('notes in the margin');
  const others = [...new Set([...Object.keys(sa), ...Object.keys(sb)])].filter(k => k !== 'ink' && !same(sa[k], sb[k]));
  if(others.length) bits.push('settings (' + others.join(', ') + ')');
  if(!bits.length && pictures) bits.push(pictures === 1 ? 'a picture' : pictures + ' pictures');
  if(!bits.length) return 'Save the chart from the site';
  const line = 'Chart: ' + bits.join('; ');
  return line.length > 200 ? line.slice(0, 199) + '…' : line;
}

export async function save(env, request, ctx){
  const s = await session(env, request, ctx, 'editor');
  const body = await readJson(request, MAX_BODY, 'the save');
  /* A page from before 0.23 sends the chart as data.js's regions. It is
     behind the repository by definition — its data.js is not there any
     more — and its owner sees it as soon as it is reloaded. */
  if(body && body.parts && body.chart === undefined){
    throw httpError(400, 'this page is older than the chart\'s save service; reload it to save.');
  }
  if(!body || typeof body.base !== 'string' || typeof body.chart !== 'string'){
    throw httpError(400, 'the save needs a base and the chart.');
  }
  let mine;
  try{ mine = readChart(body.chart); }
  catch(e){ throw httpError(400, `the save is not the chart: ${e.message}.`); }
  const site = env;
  env = await livePlace(env, s.gh, !s.owner);
  // An editor's save is the app's to write, when the app can (appToken).
  const writer = s.editor && appReady(env) ? await appToken(env) : s.gh;
  const now = await currentData(env, writer);
  const file = await readBlob(env, writer, now.sha);
  /* An editor's save takes the settings the repository has, whatever it
     sent: they are the owner's. Taken from the repository's chart rather
     than refused, so the rest of the edit is saved, and the answer carries
     the chart as saved, so the editor's page shows the settings that
     stand — with a word saying why (`settingsKept`). */
  const kept = s.editor ? keepSettings(mine, file) : false;
  const say = done => kept ? Object.assign(done, {settingsKept: true, merged: true, chart: done.chart || chartText(mine)}) : done;
  let next = chartText(mine);
  let media = await checkMedia(body.media, next, file, now.media);
  // A save of exactly what is there changes nothing, whatever it was made
  // on top of. That is not a courtesy: a save kept on a phone with a bad
  // signal can be committed and its answer lost on the way back, and the
  // phone sends it again on an older base. Calling that a conflict would
  // tell the owner their work collides with itself.
  if(next === file && !media.length) return say({sha: now.sha, unchanged: true});
  /* A save made on an older chart — a second device, or a phone's kept
     Save sent days later — is put together with what the repository got
     in between, and refused only where the two changed the same thing.
     Written as it was sent, it would put the older chart back over the
     newer one. The answer carries the chart as merged, because the page
     that sent it has not seen the other half. */
  let merged = null;
  if(now.sha !== body.base){
    const read = async sha => {
      try{ return readChart(await readBlob(env, writer, sha)); }catch(e){ return null; }
    };
    const base = /^[0-9a-f]{40}$/.test(body.base) ? await read(body.base) : null;
    let theirs = null;
    try{ theirs = readChart(file); }catch(e){}
    if(!base || !theirs) throw httpError(409, 'the repository has a newer chart.');
    const together = mergeCharts(base, theirs, mine);
    const loose = mergeLeftLooseEnds(together, theirs, mine);
    if(loose.length){
      const e = httpError(409, 'the repository has a newer chart, and put together with this save it would leave ' +
        (loose.length === 1 ? 'a name' : loose.length + ' names') + ' pointing at an entry that is no longer there.');
      // Named by the entry that is gone, which is what the page can show
      // by name; what still points at it rides along.
      e.conflicts = loose.map(r => ({region: 'nodes', item: r.to, from: {region: r.region, item: r.item}}));
      throw e;
    }
    next = chartText(together);
    merged = next;
    media = await checkMedia(body.media, next, file, now.media);
    if(next === file && !media.length) return say({sha: now.sha, unchanged: true, merged: true, chart: merged});
  }
  const done = await commitData(env, writer, now, next, s.login, media, file);
  /* Kept in the site's own repository, the commit is a push there and
     publishes itself. Kept anywhere else, nothing in the site's repository
     moved, so the site is asked to publish again; `published` says
     whether it agreed. */
  if(!sameRepo(dataOf(env).repo, site.REPO)) done.published = await askToPublish(site, s.gh);
  return say(merged ? Object.assign(done, {merged: true, chart: merged}) : done);
}

/* The repository's settings put into an editor's chart, in place of its
   own. True when that changed anything. A repository chart that does not
   read leaves the save as it was sent: the merge below refuses it anyway. */
export function keepSettings(mine, file){
  let theirs;
  try{ theirs = readChart(file); }catch(e){ return false; }
  // Compared as values, so the same settings written in another order are
  // the same settings, and an editor is not told theirs were left out.
  const canon = v => Array.isArray(v) ? v.map(canon)
    : isRecord(v) ? Object.keys(v).sort().reduce((o, k)=> (o[k] = canon(v[k]), o), {}) : v;
  /* Except the notes in the margin: they live in the settings, but they
     are writing on the chart, not a choice about it, and an editor's
     strokes are as much the chart as an editor's entries. They go on with
     the save, and a merge below puts them together stroke by stroke. */
  const ink = mine.settings && mine.settings.ink;
  const without = v => { const o = Object.assign({}, v || {}); delete o.ink; return o; };
  if(same(canon(without(mine.settings)), canon(without(theirs.settings)))) return false;
  const next = theirs.settings === undefined ? {} : Object.assign({}, theirs.settings);
  if(ink === undefined) delete next.ink; else next.ink = ink;
  if(Object.keys(next).length) mine.settings = next; else delete mine.settings;
  return true;
}
