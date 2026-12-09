/* The chart's write service.

   The published site is a static page on GitHub Pages, and a static page
   cannot be written to. This is the one place a write can go. It does three
   things and nothing else: it signs people in, it saves the owner's chart,
   and it carries readers' suggestions to the repository's issues.

     GET  /login        sends the owner (or, with as=reader, a reader) to
                        GitHub to sign in
     GET  /callback     where GitHub sends them back; hands the page a session
     GET  /me           "who is this session, and which chart.json is current?"
     POST /save         commits the chart into the file DATA names
                        (src/chart.json in REPO without it), and the new
                        pictures into the media/ beside it
     GET  /places       where the chart could be kept: the repositories
                        the owner's app may write to (place.js)
     POST /place        keeps it somewhere else from now on, as the owner
     GET  /suggestions  the open suggestions, read from the issues
     POST /suggest      opens an issue, as the reader who signed in
     POST /resolve      closes one, as the owner
     POST /report       a fault a reader's browser met, written to the log
                        and counted in the list below
     GET  /faults       that list, for the owner: what broke, how often
     POST /faults/clear takes one off it, or all of them, as the owner
     /cloud/…           the owner's cloud drives, Google Drive and Yandex
                        Disk: connecting one, looking through it, and
                        showing what was picked from it (see CLOUDS, clouds/index.js)

   The commit is the publish: CI builds the page from it and puts it on the
   site, the same as for any other change to the repository.

   A SUGGESTION is an issue, not part of the chart. Kept in the chart, every
   one would be a commit — a rebuild of the site, and an owner's open page
   suddenly behind the repository and unable to save. As an issue it is
   written under the reader's own GitHub account, GitHub notifies the owner,
   and blocking somebody who misuses it is GitHub's own button. The issue
   carries a marker (suggestionBody) naming the entry and the kind of
   change; it is that marker, not a label, that makes an issue a suggestion
   — GitHub drops the labels of anyone who cannot push, which is every
   reader.

   WHO MAY WRITE is decided twice, and neither time by the page. Here, the
   GitHub account that signed in has to be one of OWNERS. And the commit is
   made with that account's own token, issued to the GitHub App this
   service signs in through — so GitHub itself refuses it unless the account
   can push to the repository AND the app is installed on it with Contents
   write. Nothing the page does or says can change either answer.

   An EDITOR is a login in EDITORS: someone the owner writes the chart
   with. An editor saves the chart as the owner does, but the chart's
   settings (its legend, tag colours, media templates, figures) stay the
   owner's: a save of theirs keeps whatever settings the repository holds,
   and says so — all but the notes in the margin, which are writing on the
   chart. Closing a suggestion is the owner's too. Like OWNERS, the list is
   read on every request. With the app's own key set (GITHUB_APP_ID,
   GITHUB_APP_PRIVATE_KEY) an editor's commit is the app's, and the editor
   needs no access to the repository; without it, the commit is made with
   the editor's own token and GitHub refuses it unless they can push —
   which also lets them change everything else, so set the key before the
   first editor (see appToken).

   A READER who signs in to suggest gets a session too, marked as a
   reader's. It opens /me, /suggestions and /suggest and nothing else:
   /save and /resolve ask for an owner on every request, as they always did,
   and a reader's token could not write the file anyway. A sign-in that
   does not ask for a reader's session, with an account that is not an
   owner, still gets none at all — a reader's session is only handed out
   when it was asked for. The page's one Sign in asks for it.

   A SESSION is the GitHub token, encrypted with SESSION_SECRET (AES-GCM,
   which also makes it tamper-evident) together with the login and an
   expiry. There is no store: the service keeps nothing between requests.
   The token inside is a GitHub App user token, which GitHub expires after
   eight hours. GitHub hands a refresh token with it, and the session
   carries that too, so a session outlives the eight hours: when the token
   inside has run out, the service trades the refresh token for a new pair
   and hands the page a new session alongside its answer. That is what lets
   the owner edit on a phone with no signal for days and still have the
   Save go through when the signal comes back. A session that is not used
   for SESSION_DAYS runs out all the same, and changing SESSION_SECRET
   still ends every session at once.

   Configuration, set in the Cloudflare dashboard or wrangler.toml:
     GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET   the GitHub App's, secret
     SESSION_SECRET                           any long random string, secret
     REPO                                     owner/name, the site's repository
     BRANCH                                   the branch the site is built from
     DATA                                     optional: where the chart is kept,
                                              owner/name/path/chart.json@branch
                                              (dataOf); src/chart.json in REPO
                                              without it. The site repository's
                                              variable RHIZOME_DATA wins, read
                                              live with the owner's token
     OWNERS                                   GitHub logins, comma-separated
     EDITORS                                  GitHub logins, comma-separated;
                                              may be empty
     ALLOWED_ORIGINS                          the site's origin(s), comma-separated
     GITHUB_APP_ID, GITHUB_APP_PRIVATE_KEY    optional, secret: editors' saves
                                              committed by the app (appToken)
     FILE_MARK_SECRET                         optional, secret: what drive files'
                                              marks are made from (fileMark)

   WHERE EACH PART LIVES. This file is the router and nothing else; what
   it routes to is in files of their own, each importing only what it uses:
   config.js (the limits, and what a deployment must set), seal.js (the
   session's sealing and the marks), http.js (answers and CORS), chart.js
   (the file's lists, bytes and checks), merge.js (three charts into one),
   github.js (the API and the app's token), auth.js (sign-in and /me),
   save.js, suggestions.js, faults.js, and clouds/ — index.js for Google
   and Yandex, dropbox.js, mega.js, and MEGA's picker as two text files
   (mega-picker.frame.js and .css), which wrangler's Text rule and, under
   Node, node-text-hook.mjs hand over as strings: a page's script kept as
   a script, linted as one, rather than written inside a template.
   Everything is exported again from here, which is what the tests read.
*/
import {callback, login, me} from './auth.js';
import {dropboxFile} from './clouds/dropbox.js';
import {cloudAttach, cloudBack, cloudConnect, cloudFile, cloudForget, cloudList, cloudPick, cloudPickerPage, cloudPickerTicket, cloudRestore, cloudThumb, cloudTicket} from './clouds/index.js';
import {megaFile, megaLink, megaOpen, megaPickerPage, megaPickerTicket, megaSeal} from './clouds/mega.js';
import {missingConfig} from './config.js';
import {clearFaults, faults, report} from './faults.js';
import {cors, json} from './http.js';
import {place, places} from './place.js';
import {save} from './save.js';
import {resolve, suggest, suggestions} from './suggestions.js';


export default {
  async fetch(request, env){
    const url = new URL(request.url);
    const h = cors(env, request);
    const ctx = {};
    const withSession = body => ctx.session ? Object.assign({}, body, {session: ctx.session}) : body;
    try{
      if(request.method === 'OPTIONS') return new Response(null, {status: 204, headers: h});
      const missing = missingConfig(env);
      if(missing.length) return json({error: 'the save service is not set up: ' + missing.join(', ') + '. Set it in Cloudflare, Worker → Settings → Variables and Secrets, as a Secret.'}, 503, h);
      if(request.method === 'GET' && url.pathname === '/login') return await login(env, url);
      if(request.method === 'GET' && url.pathname === '/callback') return await callback(env, url);
      if(request.method === 'GET' && url.pathname === '/me') return json(withSession(await me(env, request, ctx)), 200, h);
      if(request.method === 'POST' && url.pathname === '/save') return json(withSession(await save(env, request, ctx)), 200, h);
      if(request.method === 'GET' && url.pathname === '/places') return json(withSession(await places(env, request, ctx)), 200, h);
      if(request.method === 'POST' && url.pathname === '/place') return json(withSession(await place(env, request, ctx)), 200, h);
      if(request.method === 'GET' && url.pathname === '/suggestions') return json(withSession(await suggestions(env, request, ctx)), 200, h);
      if(request.method === 'POST' && url.pathname === '/suggest') return json(withSession(await suggest(env, request, ctx)), 200, h);
      if(request.method === 'POST' && url.pathname === '/report'){ await report(env, request); return new Response(null, {status: 204, headers: h}); }
      if(request.method === 'POST' && url.pathname === '/resolve') return json(withSession(await resolve(env, request, ctx)), 200, h);
      if(request.method === 'GET' && url.pathname === '/faults') return json(withSession(await faults(env, request, ctx)), 200, h);
      if(request.method === 'POST' && url.pathname === '/faults/clear') return json(withSession(await clearFaults(env, request, ctx)), 200, h);
      if(request.method === 'POST' && url.pathname === '/cloud/restore') return json(withSession(await cloudRestore(env, request, ctx)), 200, h);
      if(request.method === 'POST' && url.pathname === '/cloud/mega/link') return json(withSession(await megaLink(env, request, ctx)), 200, h);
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
        if(request.method === 'GET' && what === 'thumb' && name !== 'gdrive') return await cloudThumb(env, url);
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
export * from './merge.js';
export * from './http.js';
export * from './github.js';
export * from './auth.js';
export * from './save.js';
export * from './place.js';
export * from './suggestions.js';
export * from './faults.js';
export * from './clouds/index.js';
export * from './clouds/dropbox.js';
export * from './clouds/mega.js';
