import {session} from './auth.js';
import {MAX_SMALL_BODY} from './config.js';
import {appReady, appTokenFor} from './github.js';
import {httpError, readJson} from './http.js';
import {dataOf, livePlace, parseDataPlace, placeText, readPlaceVariable, setPlaceVariable} from './place.js';

/* The owner's charts beside the main one: the site repository's variable
   RIZOMATICA_CHARTS, a JSON list of {slug, title, data}, `data` a place as
   RIZOMATICA_DATA writes one. A page names its chart by `?c=<slug>`; the
   main chart has none. A new chart is kept beside the main one, in
   charts/<slug>/, and made by its first Save. */
export const CHARTS_VARIABLE = 'RIZOMATICA_CHARTS';
export const CHART_SLUG = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;
export const MAX_CHARTS = 50;
export const MAX_CHART_TITLE = 120;
export const CHARTS_KEPT_MS = 60e3;

const chartsKept = new Map();
export function forgetCharts(){ chartsKept.clear(); }

export function chartsOf(text){
  let list;
  try{ list = JSON.parse(String(text || '[]')); }catch(e){ return []; }
  if(!Array.isArray(list)) return [];
  const seen = new Set();
  return list.filter(c => c && CHART_SLUG.test(c.slug) && parseDataPlace(c.data) && !seen.has(c.slug) && seen.add(c.slug))
             .map(c => ({slug: c.slug, title: String(c.title || '').slice(0, MAX_CHART_TITLE), data: String(c.data)}));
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
  } else throw httpError(400, 'add, rename or remove?');
  await setPlaceVariable(env, s.gh, JSON.stringify(next), CHARTS_VARIABLE);
  chartsKept.set(String(env.REPO), {list: next, until: Date.now() + CHARTS_KEPT_MS});
  return {charts: next.map(c => ({slug: c.slug, title: c.title}))};
}
