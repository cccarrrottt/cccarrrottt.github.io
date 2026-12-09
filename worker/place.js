import {session} from './auth.js';
import {MAX_SMALL_BODY, MEDIA_REF_IN_TEXT} from './config.js';
import {commitData, currentData, gh, readBlob} from './github.js';
import {httpError, readJson} from './http.js';

/* Where the chart is kept: a repository, the path of chart.json in it, and
   the branch, said as one string in DATA — `owner/name/path/chart.json@branch`
   — so a site and its chart need not share a repository. The site's
   repository is a platform anybody forks; its chart can be a file in that
   fork or in any other repository the owner's app may write to. Without
   DATA it is src/chart.json in REPO, on BRANCH, which is where it has always
   been. The pictures are the media/ folder beside the file. */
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

/* Where the owner keeps the chart NOW. DATA is what the service was
   deployed with; the owner may have moved the chart since (POST /place),
   which writes the site repository's variable RHIZOME_DATA — the same one
   CI reads to publish (tools/where.py) — and the next deploy carries it.
   Until then the variable is asked directly, so a save made a minute
   after a move goes where the chart now is. Asked with the request's own
   token; a token that may not read the repository's variables (an
   editor's, say) gets the place the service was deployed with. */
export const PLACE_VARIABLE = 'RHIZOME_DATA';
export async function livePlace(env, token){
  if(!token || !env.REPO) return env;
  try{
    const res = await fetch(`https://api.github.com/repos/${env.REPO}/actions/variables/${PLACE_VARIABLE}`, {
      headers: {'Accept': 'application/vnd.github+json', 'Authorization': 'Bearer ' + token, 'User-Agent': 'rhizome-edit'}});
    if(!res.ok) return env;
    const v = await res.json();
    const value = v && typeof v.value === 'string' ? v.value.trim() : '';
    return value && parseDataPlace(value) ? Object.assign({}, env, {DATA: value}) : env;
  }catch(e){ return env; }
}

/* A place with no chart in it yet — a fork's, before its first Save — is
   an empty chart, named by git's id for "nothing" so the page built from
   no file and the service agree on what the save is made on. */
export const NO_CHART = '0'.repeat(40);
export const EMPTY_CHART_TEXT = '{\n  "nodes": []\n}\n';
/* ---- where the chart is kept ----------------------------------------- */

export function sameRepo(a, b){ return String(a || '').toLowerCase() === String(b || '').toLowerCase(); }
const GH_HEADERS = token => ({'Accept': 'application/vnd.github+json', 'Authorization': 'Bearer ' + token,
                              'User-Agent': 'rhizome-edit', 'Content-Type': 'application/json'});

/* The site publishes again: its workflow, run on its branch. A run that
   changes no code goes straight to publishing (the `changes` job), so it
   is a minute or two. Asked, never required: a token that may not run
   workflows saves all the same, and the page says the site follows at its
   next publish. */
export async function askToPublish(env, token, service){
  try{
    const res = await fetch(`https://api.github.com/repos/${env.REPO}/actions/workflows/ci.yml/dispatches`, {
      method: 'POST', headers: GH_HEADERS(token),
      body: JSON.stringify(Object.assign({ref: String(env.BRANCH || 'main')}, service ? {inputs: {service: 'true'}} : {}))});
    return res.status === 204 || res.ok;
  }catch(e){ return false; }
}

/* The site repository's RHIZOME_DATA, written: what CI publishes from and
   what livePlace reads. Made when it is not there yet. */
export async function setPlaceVariable(env, token, value){
  const base = `https://api.github.com/repos/${env.REPO}/actions/variables`;
  let res = await fetch(`${base}/${PLACE_VARIABLE}`, {method: 'PATCH', headers: GH_HEADERS(token),
                        body: JSON.stringify({name: PLACE_VARIABLE, value})});
  if(res.status === 404) res = await fetch(base, {method: 'POST', headers: GH_HEADERS(token),
                                                  body: JSON.stringify({name: PLACE_VARIABLE, value})});
  if(!res.ok) throw httpError(res.status === 403 || res.status === 404 ? 403 : 502,
    'GitHub would not let the app write the site repository\'s variables. Give the GitHub App the Variables permission (Read and write), and accept it on the installation.');
}

/* GET /places: the repositories the owner's app may write to, which are
   the places the chart can be kept, and where to let it into another. The
   owner's alone: where the chart lives is a setting, and settings are. */
export async function places(env, request, ctx){
  const s = await session(env, request, ctx, 'owner');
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

/* POST /place {data, mode}: keep the chart somewhere else from now on.
   `move` takes the chart and the pictures it names there, in one commit,
   and is refused where a chart already is — two charts are not merged by
   moving one onto the other. `use` opens whatever is kept there (nothing,
   for a new place: an empty chart). Either way the site repository's
   variable is written and the site asked to publish again. */
export async function place(env, request, ctx){
  const s = await session(env, request, ctx, 'owner');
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
      const media = [];
      for(const ref of new Set(chart.match(MEDIA_REF_IN_TEXT) || [])){
        const id = now.media.get(ref);
        if(!id || there.media.has(ref)) continue;
        const blob = await gh(s.gh, `/repos/${dataOf(fromEnv).repo}/git/blobs/${id}`);
        media.push({ref, b64: String(blob.content).replace(/\s+/g, '')});
      }
      const done = await commitData(toEnv, s.gh, there, chart, s.login, media, EMPTY_CHART_TEXT,
        `Chart: moved here from ${placeText(dataOf(fromEnv))}\n\nMoved by ${s.login} from the chart's own page.`);
      sha = done.sha;
    }
  }
  await setPlaceVariable(env, s.gh, text);
  // The service is deployed again too, so editors and readers, whose
  // tokens cannot read the variable, are told the new place.
  const published = await askToPublish(env, s.gh, true);
  // Opened rather than moved, the page now shows a chart it has not got:
  // it comes with the answer, as the file is.
  return Object.assign({data: text, sha, published},
                       body.mode === 'use' ? {chart: await readBlob(toEnv, s.gh, sha)} : {});
}
