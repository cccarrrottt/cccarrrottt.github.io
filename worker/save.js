import {session} from './auth.js';
import {CHART_LISTS, CONNECTORS_FORM, chartText, connectorsLifted, isRecord, itemName, readChart} from './chart.js';
import {MAX_BODY} from './config.js';
import {appReady, appToken, checkMedia, commitData, currentData, readBlob} from './github.js';
import {httpError, readJson} from './http.js';
import {mergeCharts, mergeLeftLooseEnds, same} from './merge.js';
import {askToPublish, dataOf, livePlace, sameRepo} from './place.js';

/* The commit's first line says what the save changed, counted by value; an
   unreadable file is not counted. */
export const SAVE_WORDS = {nodes: ['entry', 'entries'], splits: ['split', 'splits'], connectors: ['connector', 'connectors'], edgeStyles: ['connector style', 'connector styles'], stickers: ['sticker', 'stickers'],
                    media: ['picture', 'pictures'], comments: ['comment', 'comments'], tagCats: ['tag group', 'tag groups'],
                    refs: ['reference', 'references']};
/* Up to SAVE_NAMED changes are named («entry "Optimus" added»); more are
   counted. */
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
export const PLACE_KEYS = {nodes: ['pos'], connectors: ['fromSide', 'toSide', 'fromRing', 'toRing', 'bends', 'bendSides'], edgeStyles: ['fromSide', 'toSide', 'fromRing', 'toRing', 'bends', 'bendSides']};
export function changeVerb(k, x, y){
  const keys = [...new Set([...Object.keys(x), ...Object.keys(y)])].filter(f => !same(x[f], y[f]));
  if(k === 'nodes' && keys.length === 1 && keys[0] === 'size') return 'resized';
  if(k === 'nodes' && keys.length === 1 && keys[0] === 'label') return 'renamed';
  if(k === 'nodes' && keys.length === 1 && keys[0] === 'parent') return 'reconnected';
  const place = PLACE_KEYS[k];
  if(place && keys.length && keys.every(f => place.includes(f))) return 'moved';
  return 'changed';
}
/* A chart's form; one with none is form 1. */
export const formOf = c => (c && Number.isInteger(c.format)) ? c.format : 1;
export function saveTitle(before, after, pictures){
  let a, b;
  try{ a = readChart(before); b = readChart(after); }catch(e){ return 'Save the chart from the site'; }
  // A chart brought to form 8 is counted as the lines it already had.
  const lifted = formOf(a) < CONNECTORS_FORM && formOf(b) >= CONNECTORS_FORM;
  if(lifted) a = connectorsLifted(a);
  const labels = new Map([...(a.nodes || []), ...(b.nodes || [])].map(n => [n.id, clip(plainWords(n.label) || n.id, 32)]));
  const nameOf = (k, x) => {
    if(k === 'nodes') return labels.get(x.id) || x.id;
    if(k === 'edgeStyles' || k === 'connectors') return `${labels.get(x.from) || x.from} → ${labels.get(x.to) || x.to}`;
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
  if(lifted) bits.push('lines as records (form ' + CONNECTORS_FORM + ')');
  if(!bits.length && pictures) bits.push(pictures === 1 ? 'a picture' : pictures + ' pictures');
  if(!bits.length) return 'Save the chart from the site';
  const line = 'Chart: ' + bits.join('; ');
  return line.length > 200 ? line.slice(0, 199) + '…' : line;
}

export async function save(env, request, ctx){
  const s = await session(env, request, ctx, 'editor');
  const body = await readJson(request, MAX_BODY, 'the save');
  /* A page from before 0.23 sends data.js regions; it is behind by definition. */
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
  let theirs = null;
  try{ theirs = readChart(file); }catch(e){}
  /* A page from before form 8 would read such a chart with no lines, and
     its save would take them all out. */
  if(theirs && formOf(mine) < CONNECTORS_FORM && formOf(theirs) >= CONNECTORS_FORM){
    throw httpError(400, 'the chart is newer than this page; reload it to save.');
  }
  /* An editor's save takes the repository's settings (they are the owner's) and
     says so (`settingsKept`). */
  const kept = s.editor ? keepSettings(mine, file) : false;
  const say = done => kept ? Object.assign(done, {settingsKept: true, merged: true, chart: done.chart || chartText(mine)}) : done;
  let next = chartText(mine);
  let media = await checkMedia(body.media, next, file, now.media);
  // Resending exactly what is there succeeds on any base: a phone may resend a
  // save whose answer it lost.
  if(next === file && !media.length) return say({sha: now.sha, unchanged: true});
  /* A save on an older base is merged with what came since and refused only
     where both changed the same thing. The answer carries the merged chart. */
  let merged = null;
  if(now.sha !== body.base){
    const read = async sha => {
      try{ return readChart(await readBlob(env, writer, sha)); }catch(e){ return null; }
    };
    let base = /^[0-9a-f]{40}$/.test(body.base) ? await read(body.base) : null;
    if(!base || !theirs) throw httpError(409, 'the repository has a newer chart.');
    // All three in one form: a save of form 8 on a chart that was older.
    const lift = c => formOf(mine) >= CONNECTORS_FORM ? connectorsLifted(c) : c;
    base = lift(base);
    const other = lift(theirs);
    const together = mergeCharts(base, other, mine);
    const loose = mergeLeftLooseEnds(together, other, mine);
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
  /* Kept outside the site's repository, the site is asked to publish;
     `published` says whether it agreed. */
  if(!sameRepo(dataOf(env).repo, site.REPO)) done.published = await askToPublish(site, s.gh);
  return say(merged ? Object.assign(done, {merged: true, chart: merged}) : done);
}

/* Puts the repository's settings into an editor's chart; true if that changed
   anything. */
export function keepSettings(mine, file){
  let theirs;
  try{ theirs = readChart(file); }catch(e){ return false; }
  // Compared as values, so the same settings written in another order are
  // the same settings, and an editor is not told theirs were left out.
  const canon = v => Array.isArray(v) ? v.map(canon)
    : isRecord(v) ? Object.keys(v).sort().reduce((o, k)=> (o[k] = canon(v[k]), o), {}) : v;
  /* Except the ink: an editor's strokes are part of the chart, merged stroke by
     stroke. */
  const ink = mine.settings && mine.settings.ink;
  const without = v => { const o = Object.assign({}, v || {}); delete o.ink; return o; };
  if(same(canon(without(mine.settings)), canon(without(theirs.settings)))) return false;
  const next = theirs.settings === undefined ? {} : Object.assign({}, theirs.settings);
  if(ink === undefined) delete next.ink; else next.ink = ink;
  if(Object.keys(next).length) mine.settings = next; else delete mine.settings;
  return true;
}
