import {session} from './auth.js';
import {MAX_SMALL_BODY, MEDIA_REF_IN_TEXT} from './config.js';
import {appReady, appTokenFor, commitData, currentData, gh, readBlob} from './github.js';
import {httpError, readJson} from './http.js';
import {chartPlace} from './charts.js';

/* Where the chart is kept, one string in DATA:
   `owner/name/path/chart.json@branch`; src/chart.json in REPO on BRANCH without
   it. Pictures are the media/ beside the file. */
export function parseDataPlace(text){
  const m = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)\/((?:[^@\s/]+\/)*[^@\s/]+\.json)(?:@([^@\s]+))?$/.exec(String(text || '').trim());
  if(!m || m[3].split('/').some(s => s === '.' || s === '..')) return null;
  return {repo: m[1] + '/' + m[2], path: m[3], branch: m[4] || ''};
}
export function dataOf(env){
  const raw = String(env.DATA || '').trim();
  const d = raw ? parseDataPlace(raw) : {repo: String(env.REPO || ''), path: 'src/chart.json', branch: ''};
  if(!d) throw httpError(500, 'DATA does not say where the chart is: owner/name/path/chart.json@branch.');
  const dir = d.path.includes('/') ? d.path.slice(0, d.path.lastIndexOf('/') + 1) : '';
  return {repo: d.repo, path: d.path, branch: d.branch || String(env.BRANCH || 'main'), dir, media: dir + 'media'};
}
export function placeText(d){ return `${d.repo}/${d.path}@${d.branch}`; }

/* Where the chart is now: POST /place writes the variable RIZOMATICA_DATA
   (which CI also reads), so until the next deploy it is read live. The owner
   reads it with their token; anyone else with the app's (`asTheApp`), kept for
   PLACE_KEPT_MS, or an editor after a move would save into the old file.
   Without either, the deployed place. */
export const PLACE_VARIABLE = 'RIZOMATICA_DATA';
export const PLACE_KEPT_MS = 60e3;
const placeKept = new Map();
export function keepPlace(env, value){ placeKept.set(String(env.REPO), {value, until: Date.now() + PLACE_KEPT_MS}); }
export function forgetPlaces(){ placeKept.clear(); }
const withPlace = (env, value) => value && parseDataPlace(value) ? Object.assign({}, env, {DATA: value}) : env;
export async function readPlaceVariable(env, token, name = PLACE_VARIABLE){
  const res = await fetch(`https://api.github.com/repos/${env.REPO}/actions/variables/${name}`, {
    headers: {'Accept': 'application/vnd.github+json', 'Authorization': 'Bearer ' + token, 'User-Agent': 'rizomatica-edit'}});
  // Not there is an answer: the chart is where the service was deployed to.
  if(res.status === 404) return '';
  if(!res.ok) return null;
  const v = await res.json();
  return v && typeof v.value === 'string' ? v.value.trim() : '';
}
/* A chart of the list (env.chart, the page's `?c=`) is where the list says;
   the main chart is where RIZOMATICA_DATA says. */
export async function livePlace(env, token, asTheApp){
  if(env.chartFound) return env;
  const main = await mainPlace(env, token, asTheApp);
  return env.chart ? chartPlace(main, token, asTheApp) : main;
}
async function mainPlace(env, token, asTheApp){
  if(!env.REPO) return env;
  try{
    if(asTheApp && appReady(env)){
      const kept = placeKept.get(String(env.REPO));
      if(kept && kept.until > Date.now()) return withPlace(env, kept.value);
      const value = await readPlaceVariable(env, await appTokenFor(env, String(env.REPO)));
      if(value === null) return env;
      keepPlace(env, value);
      return withPlace(env, value);
    }
    if(!token) return env;
    const value = await readPlaceVariable(env, token);
    return value === null ? env : withPlace(env, value);
  }catch(e){ return env; }
}

/* An empty place (a fork before its first Save) is named by git's all-zero id,
   so page and service agree on the base. */
export const NO_CHART = '0'.repeat(40);
export const EMPTY_CHART_TEXT = '{\n  "nodes": []\n}\n';
/* ---- where the chart is kept ----------------------------------------- */

export function sameRepo(a, b){ return String(a || '').toLowerCase() === String(b || '').toLowerCase(); }
const GH_HEADERS = token => ({'Accept': 'application/vnd.github+json', 'Authorization': 'Bearer ' + token,
                              'User-Agent': 'rizomatica-edit', 'Content-Type': 'application/json'});

/* Asks the site to publish again; a token that may not run workflows still
   saves, and the site follows at its next publish. */
export async function askToPublish(env, token, service){
  try{
    const res = await fetch(`https://api.github.com/repos/${env.REPO}/actions/workflows/ci.yml/dispatches`, {
      method: 'POST', headers: GH_HEADERS(token),
      body: JSON.stringify(Object.assign({ref: String(env.BRANCH || 'main')}, service ? {inputs: {service: 'true'}} : {}))});
    return res.status === 204 || res.ok;
  }catch(e){ return false; }
}

/* The site repository's RIZOMATICA_DATA, written: what CI publishes from and
   what livePlace reads. Made when it is not there yet. */
export async function setPlaceVariable(env, token, value, name = PLACE_VARIABLE){
  const base = `https://api.github.com/repos/${env.REPO}/actions/variables`;
  let res = await fetch(`${base}/${name}`, {method: 'PATCH', headers: GH_HEADERS(token),
                        body: JSON.stringify({name, value})});
  if(res.status === 404) res = await fetch(base, {method: 'POST', headers: GH_HEADERS(token),
                                                  body: JSON.stringify({name, value})});
  if(!res.ok) throw httpError(res.status === 403 || res.status === 404 ? 403 : 502,
    'GitHub would not let the app write the site repository\'s variables. Give the GitHub App the Variables permission (Read and write), and accept it on the installation.');
}

/* GET /places: the repositories the owner's app may write to. The owner's
   alone. */
export async function places(env, request, ctx){
  const s = await session(env, request, ctx, 'owner');
  if(env.chart) throw httpError(400, 'only the main chart is moved from here.');
  const live = await livePlace(env, s.gh);
  const got = await gh(s.gh, '/user/installations?per_page=100');
  const out = [];
  let manage = null;
  for(const inst of (got && got.installations) || []){
    if(!manage && typeof inst.html_url === 'string') manage = inst.html_url;
    for(let n = 1; n <= 5; n++){
      const page = await gh(s.gh, `/user/installations/${inst.id}/repositories?per_page=100&page=${n}`);
      const list = (page && page.repositories) || [];
      for(const r of list) out.push({repo: r.full_name, branch: r.default_branch || 'main', private: !!r.private});
      if(list.length < 100) break;
    }
  }
  return {data: placeText(dataOf(live)), site: env.REPO, places: out, manage};
}

/* POST /place {data, mode}: `move` carries the chart and its pictures (refused
   where a chart already is); `use` opens what is there. Either way the variable
   is written and the site republished. Within one repository the pictures'
   blobs are reused in one commit. Across repositories a Worker's fifty
   subrequests do not cover many pictures, so it goes in parts of MOVE_PICTURES
   / MOVE_BYTES, answered `more`; the last part commits the chart and writes the
   place. Repeating a part is harmless. */
export const MOVE_PICTURES = 8;
export const MOVE_BYTES = 3 * 1024 * 1024;
export async function place(env, request, ctx){
  const s = await session(env, request, ctx, 'owner');
  if(env.chart) throw httpError(400, 'only the main chart is moved from here.');
  const body = await readJson(request, MAX_SMALL_BODY, 'the place');
  const to = body && parseDataPlace(body.data);
  if(!to) throw httpError(400, 'a place is owner/name/path/chart.json@branch.');
  if(body.mode !== 'move' && body.mode !== 'use') throw httpError(400, 'a move is "move" or "use".');
  if(!to.branch){
    const r = await gh(s.gh, `/repos/${to.repo}`);
    to.branch = (r && r.default_branch) || 'main';
  }
  const text = placeText(to);
  const fromEnv = await livePlace(env, s.gh);
  const toEnv = Object.assign({}, env, {DATA: text});
  const there = await currentData(toEnv, s.gh);
  if(placeText(dataOf(fromEnv)) === text) return {data: text, sha: there.sha, unchanged: true};
  let sha = there.sha;
  if(body.mode === 'move'){
    if(there.sha !== NO_CHART) throw httpError(409, `${to.path} in ${to.repo} already holds a chart. Open the chart kept there, or choose another place.`);
    const now = await currentData(fromEnv, s.gh);
    if(now.sha !== NO_CHART){
      const chart = await readBlob(fromEnv, s.gh, now.sha);
      const from = dataOf(fromEnv);
      const within = sameRepo(from.repo, to.repo);
      const wanted = [...new Set(chart.match(MEDIA_REF_IN_TEXT) || [])].filter(ref => now.media.get(ref) && !there.media.has(ref));
      const media = [];
      let bytes = 0;
      for(const ref of wanted){
        const id = now.media.get(ref);
        if(within){ media.push({ref, sha: id}); continue; }
        const size = now.sizes.get(ref) || 0;
        if(media.length && (media.length >= MOVE_PICTURES || bytes + size > MOVE_BYTES)) break;
        const blob = await gh(s.gh, `/repos/${from.repo}/git/blobs/${id}`);
        media.push({ref, b64: String(blob.content).replace(/\s+/g, '')});
        bytes += size;
      }
      if(media.length < wanted.length){
        await commitData(toEnv, s.gh, there, null, s.login, media, null,
          `Chart: pictures moving here from ${placeText(from)}\n\n${wanted.length - media.length} more to come, then the chart.`);
        return {data: placeText(dataOf(fromEnv)), sha: now.sha, more: true, moved: media.length, left: wanted.length - media.length};
      }
      const done = await commitData(toEnv, s.gh, there, chart, s.login, media, EMPTY_CHART_TEXT,
        `Chart: moved here from ${placeText(from)}\n\nMoved by ${s.login} from the chart's own page.`);
      sha = done.sha;
    }
  }
  await setPlaceVariable(env, s.gh, text);
  keepPlace(env, text);
  // The service is deployed again too, so editors and readers, whose
  // tokens cannot read the variable, are told the new place.
  const published = await askToPublish(env, s.gh, true);
  // Opened rather than moved, the page now shows a chart it has not got:
  // it comes with the answer, as the file is.
  return Object.assign({data: text, sha, published},
                       body.mode === 'use' ? {chart: await readBlob(toEnv, s.gh, sha)} : {});
}
