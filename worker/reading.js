import {appReady, appTokenFor} from './github.js';
import {httpError} from './http.js';
import {blobSha} from './chart.js';
import {EMPTY_CHART_TEXT, NO_CHART, dataOf, livePlace, parseDataPlace, placeText, sameRepo} from './place.js';
import {readSuggestion, ofThisChart} from './suggestions.js';
import {SUGGESTION_PAGES} from './config.js';

/* What any reader may see of the chart's repository — the file's history, the
   file as a save left it, the open suggestions — is read here with the app's
   token, so the repository may be private. Without the app, or for another
   repository than the chart's, GitHub is asked as anybody. */
export const APP_TOKEN_KEPT_MS = 45 * 60e3;
const kept = new Map();
export function forgetAppTokens(){ kept.clear(); }

/* `what`: 'contents' to read, 'issues' to read and open suggestions. Null when
   the app cannot be asked, so the caller goes on as before. */
export async function appReading(env, repo, what){
  if(!appReady(env)) return null;
  const key = String(repo).toLowerCase() + ' ' + what;
  const k = kept.get(key);
  if(k && k.until > Date.now()) return k.token;
  try{
    const token = await appTokenFor(env, repo, what === 'issues' ? {issues: 'write'} : {contents: 'read'});
    kept.set(key, {token, until: Date.now() + APP_TOKEN_KEPT_MS});
    return token;
  }catch(e){
    console.error(JSON.stringify({reading: 'no app token', repo, what, why: String(e && e.message || e)}));
    return null;
  }
}

/* The place a page asks about: the chart's, or one it was moved from. The
   app's token reads only a file of the chart's name in the chart's own
   repository, so it opens nothing else of a private one (sameChartFile). */
export const fileName = p => String(p).slice(String(p).lastIndexOf('/') + 1);
export function sameChartFile(here, d){
  return sameRepo(d.repo, here.repo) && (d.path === here.path || fileName(d.path) === fileName(here.path));
}
async function placeAsked(env, url){
  const here = dataOf(env);
  const asked = url.searchParams.get('in');
  const d = asked ? parseDataPlace(asked) : {repo: here.repo, path: here.path, branch: here.branch};
  if(!d) throw httpError(400, 'which chart?');
  const branch = d.branch || here.branch;
  const token = sameChartFile(here, d) ? await appReading(env, d.repo, 'contents') : null;
  return {repo: d.repo, path: d.path, branch, token};
}

/* Of each commit, what the history shows: never an e-mail address. */
export function commitShown(c){
  const ca = (c && c.commit) || {};
  const when = x => x && typeof x.date === 'string' ? {date: x.date} : undefined;
  const author = ca.author ? Object.assign({name: typeof ca.author.name === 'string' ? ca.author.name : ''}, when(ca.author)) : undefined;
  return {sha: String(c && c.sha || ''), html_url: typeof (c && c.html_url) === 'string' ? c.html_url : undefined,
          author: c && c.author && typeof c.author.login === 'string' ? {login: c.author.login} : null,
          commit: {message: typeof ca.message === 'string' ? ca.message : '', author, committer: when(ca.committer)}};
}

function ask(url, token, accept){
  const headers = {'Accept': accept || 'application/vnd.github+json', 'User-Agent': 'rizomatica-edit'};
  if(token) headers.Authorization = 'Bearer ' + token;
  return fetch(url, {headers});
}
const path = p => p.split('/').map(encodeURIComponent).join('/');

/* GET /history?page=N&in=<place>: the file's commits, as GitHub lists them. */
export async function history(env, url){
  const page = Math.min(100, Math.max(1, Number(url.searchParams.get('page')) | 0 || 1));
  const p = await placeAsked(env, url);
  const res = await ask(`https://api.github.com/repos/${p.repo}/commits?path=${encodeURIComponent(p.path)}` +
                        `&sha=${encodeURIComponent(p.branch)}&per_page=30&page=${page}`, p.token);
  if(!res.ok) throw httpError(res.status === 404 ? 404 : 502, `GitHub answered ${res.status}.`);
  const got = await res.json();
  return Array.isArray(got) ? got.map(commitShown) : [];
}

/* GET /chart-at?sha=<commit>&in=<place>: the file as that commit had it. */
export async function chartAt(env, url){
  const sha = String(url.searchParams.get('sha') || '');
  // A commit, never a branch: the history names saves by their commits.
  if(!/^[0-9a-f]{7,40}$/.test(sha)) throw httpError(400, 'which save?');
  const p = await placeAsked(env, url);
  const res = await ask(`https://api.github.com/repos/${p.repo}/contents/${path(p.path)}?ref=${encodeURIComponent(sha)}`,
                        p.token, 'application/vnd.github.raw+json');
  if(!res.ok) throw httpError(res.status === 404 ? 404 : 502, `GitHub answered ${res.status}.`);
  return res.text();
}

/* GET /chart: the chart as the repository has it now, and git's id for it,
   so a page shows a Save at once rather than when the site is published
   again. Where the chart is kept is read as the app, as for any reader. */
export async function chartNow(env){
  env = await livePlace(env, null, true);
  const d = dataOf(env);
  const token = await appReading(env, d.repo, 'contents');
  const res = await ask(`https://api.github.com/repos/${d.repo}/contents/${path(d.path)}?ref=${encodeURIComponent(d.branch)}`,
                        token, 'application/vnd.github.raw+json');
  const data = placeText(d);
  if(res.status === 404) return {sha: NO_CHART, chart: EMPTY_CHART_TEXT, data};
  if(!res.ok) throw httpError(502, `GitHub answered ${res.status}.`);
  const chart = await res.text();
  return {sha: await blobSha(chart), chart, data};
}

/* GET /suggestions/open: what a reader who is not signed in sees. */
export async function openSuggestions(env){
  const repo = dataOf(env).repo;
  const token = await appReading(env, repo, 'issues');
  const out = [];
  for(let n = 1; n <= SUGGESTION_PAGES; n++){
    const res = await ask(`https://api.github.com/repos/${repo}/issues?state=open&per_page=100&page=${n}`, token);
    if(!res.ok) throw httpError(res.status === 404 ? 404 : 502, `GitHub answered ${res.status}.`);
    const got = await res.json();
    for(const issue of Array.isArray(got) ? got : []){ const one = readSuggestion(issue); if(one && ofThisChart(env, one)) out.push(one); }
    if(!Array.isArray(got) || got.length < 100) break;
  }
  return {suggestions: out};
}
