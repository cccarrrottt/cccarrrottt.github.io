/* The chart's write service: the one place a write to the static site
   can go. It signs people in, saves the chart, and carries suggestions.

     GET  /login        to GitHub to sign in (as=reader for a reader)
     GET  /callback     back from GitHub; hands the page a session
     GET  /me           who this session is, and which chart.json is current
     POST /save         commits the chart (at DATA) and its new pictures
     GET  /places       where the chart could be kept (place.js)
     POST /place        moves it, as the owner
     GET  /suggestions  open suggestions, read from the issues
     GET  /suggestions/open  the same, for anybody (reading.js)
     GET  /history      the chart file's commits, for anybody
     GET  /chart        the chart file as it is now, and its id, for anybody
     GET  /chart-at     the chart file at one commit, for anybody
     GET  /charts       the owner's other charts, for anybody (charts.js)
     POST /charts       adds, renames or takes one off, or names its
                        editors, as the owner
     GET  /charts/editors  EDITORS, and which chart names whom, as the owner
     POST /suggest      opens an issue, as the signed-in reader
     POST /resolve      closes one, as the owner
     POST /report       a reader's fault, logged and counted
     GET  /faults       that count, for the owner
     POST /faults/clear clears one or all, as the owner
     GET  /media/…      a picture beside the chart, to the site's pages only
     GET  /setup        makes the GitHub App by one button (setup.js)
     GET  /setup/back   back from GitHub with the app's keys, kept in APP_KEYS
     /cloud/…           the owner's drives (CLOUDS, clouds/index.js)

   The commit is the publish: CI builds the site from it.

   `?c=<slug>` on any of these names one of the owner's other charts
   (RIZOMATICA_CHARTS); without it, the main one.

   A suggestion is an issue, not part of the chart, so it costs no rebuild
   and is written under the reader's own account. A marker in its body
   (suggestionBody), not a label, makes it one: GitHub drops the labels of
   anyone who cannot push.

   Who may write is decided here (OWNERS, EDITORS, read on every request,
   and the charts the owner has named each editor on: charts.js)
   and again by GitHub, since the commit is made with the owner's own App
   token. An editor's save keeps the repository's settings except the ink;
   with GITHUB_APP_ID/GITHUB_APP_PRIVATE_KEY set it is committed by the app
   (appToken), so an editor needs no push access. A reader's session opens
   only /me, /suggestions and /suggest.

   A session is the GitHub token sealed with SESSION_SECRET (AES-GCM) with
   the login and an expiry; nothing is stored. It carries the refresh token
   so it outlives GitHub's eight hours, and runs out after SESSION_DAYS
   unused.

   Configuration (Cloudflare dashboard or wrangler.toml):
     GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET   the GitHub App's, secret; or
                                              made by /setup and kept in APP_KEYS
     SESSION_SECRET                           any long random string, secret
     REPO                                     owner/name, the site's repository
     BRANCH                                   the branch the site is built from
     DATA                                     optional: owner/name/path@branch
                                              of the chart (dataOf); the
                                              variable RIZOMATICA_DATA wins
     OWNERS, EDITORS                          GitHub logins, comma-separated
     ALLOWED_ORIGINS                          the site's origin(s)
     GITHUB_APP_ID, GITHUB_APP_PRIVATE_KEY    optional, secret (appToken)
     FILE_MARK_SECRET                         optional, secret (fileMark)

   This file only routes; everything is re-exported from here for the
   tests. MEGA's picker is two text files (mega-picker.frame.js and .css)
   that wrangler's Text rule and node-text-hook.mjs hand over as strings.
*/
import {callback, login, me} from './auth.js';
import {dropboxFile} from './clouds/dropbox.js';
import {cloudAttach, cloudBack, cloudConnect, cloudFile, cloudForget, cloudList, cloudPick, cloudPickerPage, cloudPickerTicket, cloudRestore, cloudThumb, cloudTicket} from './clouds/index.js';
import {megaFile, megaLink, megaOpen, megaPickerPage, megaPickerTicket, megaSeal} from './clouds/mega.js';
import {missingConfig} from './config.js';
import {clearFaults, faults, report} from './faults.js';
import {fromTheSite, mediaFile, NOT_HERE} from './media.js';
import {chartAt, chartNow, history, openSuggestions} from './reading.js';
import {CHART_SLUG, changeCharts, chartEditors, charts} from './charts.js';
import {cors, json} from './http.js';
import {livePlace, place, places} from './place.js';
import {save} from './save.js';
import {setupBack, setupPage, withKeptApp} from './setup.js';
import {resolve, suggest, suggestions} from './suggestions.js';


/* Every reader's page asks /chart as it opens; Cloudflare keeps the answer a
   few seconds, so a crowd costs GitHub one read, and a Save shows that soon. */
export const CHART_NOW_KEPT_S = 15;
/* What anybody may read (/history, /chart-at, /suggestions/open) is kept as
   briefly, and an address may ask READ_LIMIT of it a minute: each miss spends
   the app's GitHub allowance, which Save and the pictures share. */
export const READ_KEPT_S = 30;
export const TOO_MANY_READS = 'too many requests at once; wait a minute.';
async function keptBriefly(request, answer, key){
  const cache = typeof caches !== 'undefined' && caches.default;
  const at = new Request(new URL(request.url).origin + (key || '/chart'), {method: 'GET'});
  const origin = request.headers.get('Origin') || '';
  if(cache){
    const hit = await cache.match(at);
    if(hit && hit.headers.get('Access-Control-Allow-Origin') === origin) return hit;
  }
  const res = await answer();
  if(cache && res.ok) await cache.put(at, res.clone());
  return res;
}
export async function tooManyReads(env, request){
  if(!env.READ_LIMIT) return false;
  const who = request.headers.get('CF-Connecting-IP') || 'nobody';
  try{ return !(await env.READ_LIMIT.limit({key: who})).success; }catch(e){ return false; }
}
const READS = new Set(['/history', '/chart-at', '/suggestions/open']);

export default {
  async fetch(request, env){
    env = await withKeptApp(env);
    const url = new URL(request.url);
    const h = cors(env, request);
    const ctx = {};
    const withSession = body => ctx.session ? Object.assign({}, body, {session: ctx.session}) : body;
    try{
      if(request.method === 'OPTIONS') return new Response(null, {status: 204, headers: h});
      const missing = missingConfig(env);
      const setup = request.method === 'GET' && (url.pathname === '/setup' || url.pathname === '/setup/back');
      const onlyApp = missing.every(k => /^GITHUB_CLIENT_/.test(k));
      if(setup && onlyApp) return url.pathname === '/setup' ? await setupPage(env, url) : await setupBack(env, url);
      if(missing.length) return json({error: onlyApp
        ? `sign-in is not set up yet. The owner opens ${url.origin}/setup to set it up.`
        : 'the save service is not set up: ' + missing.join(', ') + '. Set it in Cloudflare, Worker → Settings → Variables and Secrets, as a Secret.'}, 503, h);
      const slug = url.searchParams.get('c');
      if(slug){
        if(!CHART_SLUG.test(slug)) return json({error: 'which chart?'}, 400, h);
        env = Object.assign({}, env, {chart: slug});
        // What anybody reads is read where that chart is; the rest ask as who they are.
        if(request.method === 'GET' && (READS.has(url.pathname) || url.pathname === '/chart' || url.pathname.startsWith('/media/')))
          env = await livePlace(env, null, true);
      }
      if(request.method === 'GET' && url.pathname === '/charts') return await keptBriefly(request, async () =>
        json(await charts(env), 200, Object.assign({}, h, {'Cache-Control': 'public, max-age=' + CHART_NOW_KEPT_S})), '/charts');
      if(request.method === 'GET' && url.pathname === '/charts/editors') return json(withSession(await chartEditors(env, request, ctx)), 200, h);
      if(request.method === 'POST' && url.pathname === '/charts') return json(withSession(await changeCharts(env, request, ctx)), 200, h);
      if(request.method === 'GET' && url.pathname === '/login') return await login(env, url);
      if(request.method === 'GET' && url.pathname === '/callback') return await callback(env, url);
      if(request.method === 'GET' && url.pathname === '/me') return json(withSession(await me(env, request, ctx)), 200, h);
      if(request.method === 'POST' && url.pathname === '/save') return json(withSession(await save(env, request, ctx)), 200, h);
      if(request.method === 'GET' && url.pathname === '/places') return json(withSession(await places(env, request, ctx)), 200, h);
      if(request.method === 'POST' && url.pathname === '/place') return json(withSession(await place(env, request, ctx)), 200, h);
      if(request.method === 'GET' && READS.has(url.pathname) && await tooManyReads(env, request))
        return json({error: TOO_MANY_READS}, 429, Object.assign({}, h, {'Retry-After': '60'}));
      const readKey = url.pathname + url.search;
      if(request.method === 'GET' && url.pathname === '/history') return await keptBriefly(request, async () =>
        json(await history(env, url), 200, Object.assign({}, h, {'Cache-Control': 'public, max-age=' + READ_KEPT_S})), readKey);
      if(request.method === 'GET' && url.pathname === '/chart') return await keptBriefly(request, async () =>
        json(await chartNow(env), 200, Object.assign({}, h, {'Cache-Control': 'public, max-age=' + CHART_NOW_KEPT_S})), readKey);
      if(request.method === 'GET' && url.pathname === '/chart-at') return await keptBriefly(request, async () =>
        new Response(await chartAt(env, url), {status: 200, headers: Object.assign({'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600'}, h)}), readKey);
      if(request.method === 'GET' && url.pathname === '/suggestions/open') return await keptBriefly(request, async () =>
        json(await openSuggestions(env), 200, Object.assign({}, h, {'Cache-Control': 'public, max-age=' + READ_KEPT_S})), readKey);
      if(request.method === 'GET' && url.pathname === '/suggestions') return json(withSession(await suggestions(env, request, ctx)), 200, h);
      if(request.method === 'POST' && url.pathname === '/suggest') return json(withSession(await suggest(env, request, ctx)), 200, h);
      if(request.method === 'POST' && url.pathname === '/report'){ await report(env, request); return new Response(null, {status: 204, headers: h}); }
      if(request.method === 'POST' && url.pathname === '/resolve') return json(withSession(await resolve(env, request, ctx)), 200, h);
      if(request.method === 'GET' && url.pathname === '/faults') return json(withSession(await faults(env, request, ctx)), 200, h);
      if(request.method === 'POST' && url.pathname === '/faults/clear') return json(withSession(await clearFaults(env, request, ctx)), 200, h);
      if(request.method === 'POST' && url.pathname === '/cloud/restore') return json(withSession(await cloudRestore(env, request, ctx)), 200, h);
      if(request.method === 'POST' && url.pathname === '/cloud/mega/link') return json(withSession(await megaLink(env, request, ctx)), 200, h);
      if(request.method === 'GET' && url.pathname.startsWith('/media/')) return await mediaFile(env, request, url);
      if(request.method === 'GET' && /^\/cloud\/[a-z]+\/file(?:\/|$)/.test(url.pathname) && !fromTheSite(env, request, url))
        return new Response(NOT_HERE, {status: 403, headers: {'Cache-Control': 'no-store'}});
      if(request.method === 'GET' && url.pathname === '/cloud/mega/file') return await megaFile(env, request, url);
      if(request.method === 'GET' && url.pathname === '/cloud/mega/picker') return await megaPickerPage(env, url);
      if(request.method === 'POST' && url.pathname === '/cloud/mega/picker-ticket') return json(withSession(await megaPickerTicket(env, request, ctx)), 200, h);
      if(request.method === 'POST' && url.pathname === '/cloud/mega/seal') return json(await megaSeal(env, request), 200, h);
      if(request.method === 'POST' && url.pathname === '/cloud/mega/open') return json(await megaOpen(env, request), 200, h);
      if(request.method === 'POST' && url.pathname === '/cloud/mega/attach') return json(withSession(await cloudAttach(env, request, ctx, 'mega')), 200, h);
      if(request.method === 'POST' && url.pathname === '/cloud/mega/forget') return json(withSession(await cloudForget(env, request, ctx, 'mega')), 200, h);
      const cl = /^\/cloud\/(gdrive|yadisk|dropbox)\/(ticket|connect|back|attach|forget|list|pick|file|picker|picker-ticket|thumb)(?:\/|$)/.exec(url.pathname);
      if(cl){
        const [, name, what] = cl;
        if(request.method === 'GET' && what === 'file') return name === 'dropbox' ? await dropboxFile(env, request, url) : await cloudFile(env, request, url, name);
        if(request.method === 'GET' && what === 'thumb') return await cloudThumb(env, url, request);
        if(request.method === 'GET' && what === 'connect') return await cloudConnect(env, url, name);
        if(request.method === 'GET' && what === 'back') return await cloudBack(env, url, name);
        if(request.method === 'GET' && what === 'picker') return await cloudPickerPage(env, url, name);
        const act = {ticket: cloudTicket, attach: cloudAttach, forget: cloudForget, list: cloudList, pick: cloudPick,
                     'picker-ticket': cloudPickerTicket}[what];
        if(request.method === 'POST' && act) return json(withSession(await act(env, request, ctx, name)), 200, h);
      }
      return json({error: 'not found'}, 404, h);
    }catch(e){
      const status = e.status || 500;
      return json(withSession(Object.assign({error: status === 500 ? 'the save service failed.' : e.message},
                                            e.conflicts ? {conflicts: e.conflicts} : {})), status, h);
    }
  }
};

/* Everything each file gives, given again here: the tests and tools/chart_check.js
   read the service through this one file. */
export * from './config.js';
export * from './seal.js';
export * from './chart.js';
export * from './charts.js';
export * from './merge.js';
export * from './http.js';
export * from './github.js';
export * from './reading.js';
export * from './auth.js';
export * from './save.js';
export * from './place.js';
export * from './suggestions.js';
export * from './faults.js';
export * from './media.js';
export * from './setup.js';
export * from './clouds/index.js';
export * from './clouds/dropbox.js';
export * from './clouds/mega.js';
