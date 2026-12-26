import {session} from './auth.js';
import {MAX_SMALL_BODY, list as names} from './config.js';
import {appReady, appTokenFor} from './github.js';
import {httpError, readJson} from './http.js';
import {askToPublish, dataOf, livePlace, parseDataPlace, placeText, readPlaceVariable, setPlaceVariable} from './place.js';

/* The owner's charts beside the main one: the site repository's variable
   RIZOMATICA_CHARTS, a JSON list of {slug, title, data}, `data` a place as
   RIZOMATICA_DATA writes one. A page names its chart by `?c=<slug>`; the
   main chart has none. A new chart is kept beside the main one, in
   charts/<slug>/, and made by its first Save.
   Who of EDITORS may edit which chart is the owner's to say: a chart's
   `editors`, and RIZOMATICA_MAIN_EDITORS for the main one. An editor named
   on none edits nothing. */
export const CHARTS_VARIABLE = 'RIZOMATICA_CHARTS';
export const CHART_SLUG = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;
export const MAX_CHARTS = 50;
export const MAX_CHART_TITLE = 120;
export const CHARTS_KEPT_MS = 60e3;
export const MAIN_EDITORS_VARIABLE = 'RIZOMATICA_MAIN_EDITORS';
export const MAX_CHART_EDITORS = 50;
const GITHUB_LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;

const chartsKept = new Map();
const mainEditorsKept = new Map();
export function forgetCharts(){ chartsKept.clear(); mainEditorsKept.clear(); }

/* Logins, as a list or comma-separated, each once whatever its case. */
export function loginsOf(v){
  const seen = new Set();
  return (Array.isArray(v) ? v : String(v || '').split(',')).map(x => String(x || '').trim())
    .filter(x => GITHUB_LOGIN.test(x) && !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase())).slice(0, MAX_CHART_EDITORS);
}
const hasLogin = (logins, login) => logins.some(x => x.toLowerCase() === String(login).toLowerCase());

export function chartsOf(text){
  let list;
  try{ list = JSON.parse(String(text || '[]')); }catch(e){ return []; }
  if(!Array.isArray(list)) return [];
  const seen = new Set();
  return list.filter(c => c && CHART_SLUG.test(c.slug) && parseDataPlace(c.data) && !seen.has(c.slug) && seen.add(c.slug))
             .map(c => {
               const editors = loginsOf(c.editors);
               return Object.assign({slug: c.slug, title: String(c.title || '').slice(0, MAX_CHART_TITLE), data: String(c.data)},
                                    editors.length ? {editors} : {});
             });
}

/* Read as the app for anybody but the owner, as the place is (livePlace).
   Null when nobody may read it. */
async function chartsList(env, token, asTheApp){
  const key = String(env.REPO);
  const kept = chartsKept.get(key);
  if(kept && kept.until > Date.now()) return kept.list;
  let value = null;
  try{
    if(asTheApp && appReady(env)) value = await readPlaceVariable(env, await appTokenFor(env, key), CHARTS_VARIABLE);
    else if(token) value = await readPlaceVariable(env, token, CHARTS_VARIABLE);
  }catch(e){ value = null; }
  if(value === null) return null;
  const list = chartsOf(value);
  chartsKept.set(key, {list, until: Date.now() + CHARTS_KEPT_MS});
  return list;
}

/* RIZOMATICA_MAIN_EDITORS, read as chartsList reads the list. */
async function mainEditors(env, token, asTheApp){
  const key = String(env.REPO);
  const kept = mainEditorsKept.get(key);
  if(kept && kept.until > Date.now()) return kept.list;
  let value = null;
  try{
    if(asTheApp && appReady(env)) value = await readPlaceVariable(env, await appTokenFor(env, key), MAIN_EDITORS_VARIABLE);
    else if(token) value = await readPlaceVariable(env, token, MAIN_EDITORS_VARIABLE);
  }catch(e){ value = null; }
  if(value === null) return null;
  const list = loginsOf(value);
  mainEditorsKept.set(key, {list, until: Date.now() + CHARTS_KEPT_MS});
  return list;
}

/* Whether a login of EDITORS is named on the chart this request is about
   (env.chart, or the main one). Read as the app when it can, else with the
   editor's own token; unreadable is no. */
export async function namedHere(env, login, token){
  if(env.chart){
    const list = await chartsList(env, token, true);
    const c = list && list.find(x => x.slug === env.chart);
    return !!(c && c.editors && hasLogin(c.editors, login));
  }
  const main = await mainEditors(env, token, true);
  return !!(main && hasLogin(main, login));
}

export async function chartPlace(env, token, asTheApp){
  const list = await chartsList(env, token, asTheApp);
  if(!list) throw httpError(503, 'the list of charts could not be read.');
  const c = list.find(x => x.slug === env.chart);
  if(!c) throw httpError(404, `there is no chart called ${env.chart}.`);
  return Object.assign({}, env, {DATA: c.data, chartFound: true});
}

/* GET /charts: their names and addresses, for anybody. */
export async function charts(env){
  const list = await chartsList(env, null, true);
  return {charts: (list || []).map(c => ({slug: c.slug, title: c.title}))};
}

/* POST /charts, as the owner: {add: {slug, title}}, {rename: {slug, title}}
   or {remove: slug}. Taking a chart off the list leaves its file and its
   history where they are. */
export async function changeCharts(env, request, ctx){
  const s = await session(env, request, ctx, 'owner');
  const body = await readJson(request, MAX_SMALL_BODY, 'the change');
  chartsKept.delete(String(env.REPO));
  const list = await chartsList(env, s.gh, false);
  if(!list) throw httpError(503, 'the list of charts could not be read.');
  const titled = t => {
    const title = String(t || '').replace(/\s+/g, ' ').trim();
    if(!title) throw httpError(400, 'a chart needs a name.');
    return title.slice(0, MAX_CHART_TITLE);
  };
  let next;
  if(body && body.add){
    const slug = String(body.add.slug || '');
    if(!CHART_SLUG.test(slug)) throw httpError(400, 'an address is lower-case letters, digits and dashes, at most 40.');
    if(list.some(c => c.slug === slug)) throw httpError(409, `there is a chart called ${slug} already.`);
    if(list.length >= MAX_CHARTS) throw httpError(400, `a site keeps at most ${MAX_CHARTS} charts.`);
    const main = dataOf(await livePlace(Object.assign({}, env, {chart: ''}), s.gh, false));
    const data = placeText({repo: main.repo, path: `${main.dir}charts/${slug}/chart.json`, branch: main.branch});
    next = list.concat([{slug, title: titled(body.add.title), data}]);
  } else if(body && body.rename){
    const at = list.findIndex(c => c.slug === body.rename.slug);
    if(at < 0) throw httpError(404, 'that chart is not on the list.');
    next = list.map((c, i) => i === at ? Object.assign({}, c, {title: titled(body.rename.title)}) : c);
  } else if(body && typeof body.remove === 'string'){
    if(!list.some(c => c.slug === body.remove)) throw httpError(404, 'that chart is not on the list.');
    next = list.filter(c => c.slug !== body.remove);
  } else if(body && body.editors && typeof body.editors === 'object'){
    const slug = String(body.editors.slug || '');
    const logins = loginsOf(body.editors.logins);
    const pool = names(env.EDITORS);
    const stranger = logins.find(x => !hasLogin(pool, x));
    if(stranger) throw httpError(400, `${stranger} is not among the service's EDITORS.`);
    if(!slug){
      mainEditorsKept.delete(String(env.REPO));
      if(logins.length) await setPlaceVariable(env, s.gh, logins.join(','), MAIN_EDITORS_VARIABLE);
      else await dropVariable(env, s.gh, MAIN_EDITORS_VARIABLE);
      mainEditorsKept.set(String(env.REPO), {list: logins, until: Date.now() + CHARTS_KEPT_MS});
      return whoEdits(env, list, logins);
    }
    const at = list.findIndex(c => c.slug === slug);
    if(at < 0) throw httpError(404, 'that chart is not on the list.');
    next = list.map((c, i) => {
      if(i !== at) return c;
      const o = Object.assign({}, c);
      if(logins.length) o.editors = logins; else delete o.editors;
      return o;
    });
    await setPlaceVariable(env, s.gh, JSON.stringify(next), CHARTS_VARIABLE);
    chartsKept.set(String(env.REPO), {list: next, until: Date.now() + CHARTS_KEPT_MS});
    return whoEdits(env, next, await mainEditors(env, s.gh, false));
  } else throw httpError(400, 'add, rename or remove?');
  await setPlaceVariable(env, s.gh, JSON.stringify(next), CHARTS_VARIABLE);
  chartsKept.set(String(env.REPO), {list: next, until: Date.now() + CHARTS_KEPT_MS});
  // Each chart has a page of its own on the site, for a link's preview
  // (build_site): the site is built again to make, rename or drop it.
  const published = await askToPublish(env, s.gh);
  return {charts: next.map(c => ({slug: c.slug, title: c.title})), published};
}

/* GitHub takes no empty variable: nobody named is no variable. */
async function dropVariable(env, token, name){
  const res = await fetch(`https://api.github.com/repos/${env.REPO}/actions/variables/${name}`, {method: 'DELETE',
    headers: {'Accept': 'application/vnd.github+json', 'Authorization': 'Bearer ' + token, 'User-Agent': 'rizomatica-edit'}});
  if(!res.ok && res.status !== 404) throw httpError(res.status === 403 ? 403 : 502, 'GitHub would not let the app change the site repository\'s variables.');
}

function whoEdits(env, list, main){
  return {pool: names(env.EDITORS), main: main || [],
          charts: list.map(c => ({slug: c.slug, title: c.title, editors: c.editors || []}))};
}

/* GET /charts/editors, as the owner: EDITORS, and whom each chart names. */
export async function chartEditors(env, request, ctx){
  const s = await session(env, request, ctx, 'owner');
  const list = await chartsList(env, s.gh, false);
  if(!list) throw httpError(503, 'the list of charts could not be read.');
  return whoEdits(env, list, await mainEditors(env, s.gh, false));
}
