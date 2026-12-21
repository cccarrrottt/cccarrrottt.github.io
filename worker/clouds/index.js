import {session} from '../auth.js';
import {dropboxApi, dropboxShare} from './dropbox.js';
import {megaForget, megaSessionOf, megaSessionState, megaTypeOf, megaWho} from './mega.js';
import {MAX_SMALL_BODY, RENEW_MARGIN, STATE_MINUTES, list} from '../config.js';
import {esc, httpError, page, readJson} from '../http.js';
import {fileMark, fileMarkOk, seal, unseal} from '../seal.js';

/* ---- CLOUDS: the owner's Google Drive, Yandex Disk and Dropbox --------
  *
  * A picked file is shared by link, and the chart names it by an address
  * on this service that answers readers without the owner's account:
  *
  *   GET /cloud/gdrive/file/<id>        via Drive's API with GOOGLE_API_KEY
  *   GET /cloud/yadisk/file?key=<k>     the published Yandex file
  *   GET /cloud/dropbox/file?link=<l>   a public Dropbox link
  *
  * The owner's grant lives in the sealed session (`clouds: {gdrive: {at,
  * atExp, rt}, …}`). Connecting is a popup opened on a ticket:
  *
  *   POST /cloud/<p>/ticket   (owner) a ticket for the popup, ten minutes
  *   GET  /cloud/<p>/connect  the popup: off to the provider's consent
  *   GET  /cloud/<p>/back     where it comes back; hands the page a grant
  *   POST /cloud/<p>/attach   (owner) the grant goes into the session
  *   POST /cloud/<p>/forget   (owner) and out of it again
  *   POST /cloud/<p>/list     (owner) one folder
  *   POST /cloud/<p>/pick     (owner) share one file by link; its address
  *   GET  /cloud/yadisk/thumb a preview, the token sealed in its address
  *   POST /cloud/restore      (owner) kept drives back into a new session
  *   POST /cloud/mega/link, GET /cloud/mega/file, …/cloud/mega/picker…
  *                            MEGA (mega.js)
  *   GET  /cloud/gdrive/picker  Google's Picker, on a picker-ticket
  *
  * A provider whose secrets are missing is not offered (/me lists those
  * that are): GOOGLE_CLIENT_ID/SECRET/API_KEY, optional GOOGLE_PICKER_KEY
  * and GOOGLE_APP_ID (drive.file), YANDEX_CLIENT_ID/SECRET,
  * DROPBOX_APP_KEY/SECRET.
  */
export const CLOUDS = {
  gdrive: {
    name: 'Google Drive',
    ready: env => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.GOOGLE_API_KEY),
    authorize: (env, back, state) => {
      const u = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      u.searchParams.set('client_id', env.GOOGLE_CLIENT_ID);
      u.searchParams.set('redirect_uri', back);
      u.searchParams.set('response_type', 'code');
      /* With the Picker (pickerReady), drive.file: only picked files. Without
         it the whole drive, since the folders are browsed here and only that
         scope may share a file the app did not make. */
      u.searchParams.set('scope', pickerReady(env) ? DRIVE_FILE_SCOPE : DRIVE_SCOPE);
      u.searchParams.set('access_type', 'offline');
      // Which account, every time: connecting again is how it is changed.
      u.searchParams.set('prompt', 'select_account consent');
      u.searchParams.set('state', state);
      return u.toString();
    },
    token: (env, params) => cloudToken('https://oauth2.googleapis.com/token',
      Object.assign({client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET}, params))
  },
  yadisk: {
    name: 'Yandex Disk',
    ready: env => !!(env.YANDEX_CLIENT_ID && env.YANDEX_CLIENT_SECRET),
    authorize: (env, back, state) => {
      const u = new URL('https://oauth.yandex.ru/authorize');
      u.searchParams.set('response_type', 'code');
      u.searchParams.set('client_id', env.YANDEX_CLIENT_ID);
      u.searchParams.set('redirect_uri', back);
      u.searchParams.set('force_confirm', 'yes');
      u.searchParams.set('state', state);
      return u.toString();
    },
    token: (env, params) => cloudToken('https://oauth.yandex.ru/token',
      Object.assign({client_id: env.YANDEX_CLIENT_ID, client_secret: env.YANDEX_CLIENT_SECRET}, params))
  },
  /* Dropbox: a scoped-access app with files.metadata.read, files.content.read,
     sharing.write and account_info.read; offline, so it renews. */
  dropbox: {
    name: 'Dropbox',
    ready: env => !!(env.DROPBOX_APP_KEY && env.DROPBOX_APP_SECRET),
    authorize: (env, back, state) => {
      const u = new URL('https://www.dropbox.com/oauth2/authorize');
      u.searchParams.set('client_id', env.DROPBOX_APP_KEY);
      u.searchParams.set('redirect_uri', back);
      u.searchParams.set('response_type', 'code');
      u.searchParams.set('token_access_type', 'offline');
      u.searchParams.set('force_reapprove', 'true');
      u.searchParams.set('state', state);
      return u.toString();
    },
    token: (env, params) => cloudToken('https://api.dropboxapi.com/oauth2/token',
      Object.assign({client_id: env.DROPBOX_APP_KEY, client_secret: env.DROPBOX_APP_SECRET}, params))
  }
};
export const CLOUD_LIST_MAX = 200;
export const DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
/* Google's Picker needs a browser key with the Picker API, restricted to the
   service's address (GOOGLE_PICKER_KEY), and the project number
   (GOOGLE_APP_ID); both are public by design. */
/* The Picker only when asked for (GOOGLE_WINDOW = "picker"): the owner prefers
   the service's own window, which looks like the other drives' and can preview
   unpicked files. */
export function pickerReady(env){
  return !!(String(env.GOOGLE_PICKER_KEY || '').trim() && String(env.GOOGLE_APP_ID || '').trim()) &&
         String(env.GOOGLE_WINDOW || '').trim() === 'picker';
}
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive';
export const grantScopes = g => String((g && g.sc) || '').split(/\s+/).filter(Boolean);
export function cloudsReady(env){ return Object.keys(CLOUDS).filter(k => CLOUDS[k].ready(env)); }
export function cloudOf(env, name){
  const c = CLOUDS[name];
  if(!c) throw httpError(404, 'not found');
  if(!c.ready(env)) throw httpError(503, `${c.name} is not set up on the write service.`);
  return c;
}
export async function cloudToken(url, params){
  const res = await fetch(url, {method: 'POST', headers: {'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json'},
                                body: new URLSearchParams(params).toString()});
  const got = res.ok ? await res.json() : null;
  if(!got || !got.access_token) return null;
  return got;
}
export function cloudGrant(got, old){
  // `sc`: what the grant reaches, as the provider said; a renewal may not say.
  const sc = typeof got.scope === 'string' ? got.scope : (old && old.sc) || null;
  return Object.assign({at: got.access_token, atExp: Date.now() + (Number(got.expires_in) || 3600) * 1000,
          rt: got.refresh_token || (old && old.rt) || null}, sc ? {sc} : {}, old && old.who ? {who: old.who} : {});
}
/* The drive's account, asked of the drive itself; nothing if it will not say. */
export async function cloudWho(name, at){
  try{
    if(name === 'gdrive'){
      const got = await cloudApi('https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress,photoLink)', at);
      const u = got && got.user;
      return u ? {name: String(u.displayName || '').slice(0, 120), email: String(u.emailAddress || '').slice(0, 200),
                  photo: /^https:\/\//.test(u.photoLink || '') ? String(u.photoLink).slice(0, 500) : null} : null;
    }
    if(name === 'dropbox'){
      const u = await dropboxApi('users/get_current_account', at, null);
      const nm = u && u.name && u.name.display_name;
      return u ? {name: String(nm || u.email || '').slice(0, 120), email: String(u.email || '').slice(0, 200),
                  photo: /^https:\/\//.test(u.profile_photo_url || '') ? String(u.profile_photo_url).slice(0, 500) : null} : null;
    }
    const got = await cloudApi('https://cloud-api.yandex.net/v1/disk/?fields=user', at, null, 'OAuth');
    const u = got && got.user;
    if(!u) return null;
    const login = String(u.login || '').slice(0, 120);
    return {name: String(u.display_name || login).slice(0, 120), email: login ? login + '@yandex.ru' : '', photo: null};
  }catch(e){ return null; }
}
/* The owner's drives, sealed for the page to keep, so a new GitHub sign-in can
   restore them (POST /cloud/restore) without a window. Taken only from a
   session of the same login. */
export const CLOUD_KEEP_DAYS = 180;
export async function cloudKeep(env, s, clouds){
  const kept = {};
  for(const k of Object.keys(clouds || {})) if(CLOUDS[k] && clouds[k] && clouds[k].rt) kept[k] = {rt: clouds[k].rt, sc: clouds[k].sc || null, who: clouds[k].who || null};
  // MEGA's session is kept as it is: it has no refresh token, and lasts until it is ended.
  if(clouds && clouds.mega && clouds.mega.mg) kept.mega = {mg: clouds.mega.mg, who: clouds.mega.who || null};
  return seal(env, 'cloud-keep', {login: s.login, clouds: kept, exp: Date.now() + CLOUD_KEEP_DAYS * 86400000});
}
export function cloudAccounts(clouds){
  const out = {};
  for(const k of Object.keys(clouds || {})) if((CLOUDS[k] || k === 'mega') && clouds[k] && clouds[k].who) out[k] = clouds[k].who;
  return out;
}
export async function cloudRestore(env, request, ctx){
  const s = await session(env, request, ctx, 'owner');
  const body = await readJson(request, MAX_SMALL_BODY, 'the drives');
  const kept = await unseal(env, 'cloud-keep', body && body.keep || '');
  if(!kept || kept.login !== s.login) throw httpError(400, 'nothing to bring back.');
  const clouds = Object.assign({}, s.clouds || {});
  const back = [], lost = [];
  for(const k of Object.keys(kept.clouds || {})){
    if(k === 'mega' && !clouds.mega){
      const mg = megaSessionOf(kept.clouds.mega && kept.clouds.mega.mg);
      if(!mg || await megaSessionState(mg) === 'gone'){ lost.push(k); continue; }
      clouds.mega = {mg, who: kept.clouds.mega.who || megaWho(mg)};
      back.push(k);
      continue;
    }
    if(!CLOUDS[k] || !CLOUDS[k].ready(env) || clouds[k]) continue;
    const g = kept.clouds[k];
    /* The refresh token is tried at once, so the page can say which came
       back and which want a window again. */
    const got = g.rt ? await CLOUDS[k].token(env, {grant_type: 'refresh_token', refresh_token: g.rt}) : null;
    if(!got){ lost.push(k); continue; }
    clouds[k] = cloudGrant(got, {rt: g.rt, sc: g.sc, who: g.who});
    back.push(k);
  }
  ctx.session = await sealClouds(env, s, clouds);
  return {connected: Object.keys(clouds), restored: back, lost, accounts: cloudAccounts(clouds), keep: await cloudKeep(env, s, clouds)};
}
/* The session resealed with other drives. `owner`/`editor` are this request's,
   never kept. */
export function sealClouds(env, s, clouds){
  const next = Object.assign({}, s, {clouds});
  delete next.owner; delete next.editor;
  return seal(env, 'session', next);
}
/* The owner's grant to a drive, renewed when it is about to run out; a
   renewal goes into the session the answer carries. */
export async function cloudAccess(env, s, name, ctx){
  const g = s.clouds && s.clouds[name];
  if(!g) throw httpError(409, `${CLOUDS[name].name} is not connected.`);
  if(g.atExp - RENEW_MARGIN > Date.now()) return g.at;
  const got = g.rt ? await CLOUDS[name].token(env, {grant_type: 'refresh_token', refresh_token: g.rt}) : null;
  if(!got){
    const clouds = Object.assign({}, s.clouds); delete clouds[name];
    ctx.session = await sealClouds(env, s, clouds);
    throw httpError(409, `${CLOUDS[name].name} no longer accepts this connection; connect it again.`);
  }
  ctx.session = await sealClouds(env, s, Object.assign({}, s.clouds, {[name]: cloudGrant(got, g)}));
  return got.access_token;
}
export async function cloudApi(url, token, init, scheme){
  const res = await fetch(url, Object.assign({}, init, {headers: Object.assign({'Authorization': (scheme || 'Bearer') + ' ' + token,
    'Accept': 'application/json'}, (init && init.headers) || {})}));
  if(res.status === 401) throw httpError(409, 'the drive no longer accepts this connection; connect it again.');
  if(!res.ok) throw httpError(502, `the drive answered ${res.status}.`);
  return res.status === 204 || res.status === 201 && !(res.headers.get('Content-Type') || '').includes('json') ? null : res.json();
}
/* What the chart can show of a drive's file. Never an SVG: served from the
   service's address it would run as the service. Drives call SVG an image. */
export const kindOfMime = m => /^image\/svg/i.test(m || '') ? null : /^image\//.test(m || '') ? 'image' : /^video\//.test(m || '') ? 'video' : null;
/* Headers on every file passed on: any page may draw it, and the sandbox gives
   anything that runs no origin. */
/* Range is passed through and Content-Range exposed: drive pictures are fetched
   in parts to make lighter copies, and MEGA answers at most MEGA_PART. */
export const PASSED_ON = {'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'Content-Range, Content-Length, Accept-Ranges', 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff',
                   'Content-Security-Policy': "default-src 'none'; img-src data:; media-src data:; style-src 'unsafe-inline'; sandbox"};

export async function cloudTicket(env, request, ctx, name){
  cloudOf(env, name);
  const s = await session(env, request, ctx, 'owner');
  const origin = request.headers.get('Origin') || '';
  if(list(env.ALLOWED_ORIGINS).indexOf(origin) < 0) throw httpError(403, 'only the chart\'s own site may connect a drive.');
  return {ticket: await seal(env, 'cloud-state', {cloud: name, login: s.login, origin, exp: Date.now() + STATE_MINUTES * 60000})};
}
export async function cloudConnect(env, url, name){
  const c = cloudOf(env, name);
  const t = await unseal(env, 'cloud-state', url.searchParams.get('ticket') || '');
  if(!t || t.cloud !== name) return page('<p>This link has expired. Close this window and press Connect again.</p>', 400);
  return Response.redirect(c.authorize(env, url.origin + '/cloud/' + name + '/back', url.searchParams.get('ticket')), 302);
}
export async function cloudBack(env, url, name){
  const c = cloudOf(env, name);
  const t = await unseal(env, 'cloud-state', url.searchParams.get('state') || '');
  const code = url.searchParams.get('code');
  if(!t || t.cloud !== name || !code) return page(`<p>${esc(c.name)} was not connected. Close this window and try again.</p>`, 400);
  const got = await c.token(env, {grant_type: 'authorization_code', code, redirect_uri: url.origin + '/cloud/' + name + '/back'});
  if(!got) return page(`<p>${esc(c.name)} did not complete the connection. Close this window and try again.</p>`, 502);
  const who = await cloudWho(name, got.access_token);
  /* Sealed for the session it will join: only the page of the owner
     whose ticket this was can attach it. */
  const grant = await seal(env, 'cloud-grant', {cloud: name, login: t.login, g: cloudGrant(got, who ? {who} : null), exp: Date.now() + STATE_MINUTES * 60000});
  const payload = JSON.stringify({rizomaticaCloud: {cloud: name, grant}}).replace(/</g, '\\u003c');
  const target = JSON.stringify(t.origin).replace(/</g, '\\u003c');
  return page(`<p>${esc(c.name)} is connected. You can close this window.</p><script>
    if(window.opener){ window.opener.postMessage(${payload}, ${target}); window.close(); }
  </script>`);
}
export async function cloudAttach(env, request, ctx, name){
  if(name !== 'mega') cloudOf(env, name);
  const s = await session(env, request, ctx, 'owner');
  const body = await readJson(request, MAX_SMALL_BODY, 'the connection');
  const g = await unseal(env, 'cloud-grant', body && body.grant || '');
  if(!g || g.cloud !== name || g.login !== s.login) throw httpError(400, 'that connection has expired; connect again.');
  const clouds = Object.assign({}, s.clouds || {}, {[name]: g.g});
  ctx.session = await sealClouds(env, s, clouds);
  return {connected: Object.keys(clouds), accounts: cloudAccounts(clouds), keep: await cloudKeep(env, s, clouds)};
}
export async function cloudForget(env, request, ctx, name){
  if(!CLOUDS[name] && name !== 'mega') throw httpError(404, 'not found');
  const s = await session(env, request, ctx, 'owner');
  const clouds = Object.assign({}, s.clouds || {});
  // Signing out of MEGA ends its session there too: it is the only key to it.
  if(name === 'mega') await megaForget(clouds.mega && clouds.mega.mg);
  delete clouds[name];
  ctx.session = await sealClouds(env, s, clouds);
  return {connected: Object.keys(clouds), accounts: cloudAccounts(clouds), keep: await cloudKeep(env, s, clouds)};
}
/* One folder of the drive: its folders, then its pictures and clips, by
   name. Anything else in it is not shown — it could not be picked. */
export async function cloudList(env, request, ctx, name){
  cloudOf(env, name);
  const s = await session(env, request, ctx, 'owner');
  const body = await readJson(request, MAX_SMALL_BODY, 'the folder');
  /* A grant made for the Picker lists nothing, so it is dropped and the whole
     drive connected again. */
  if(name === 'gdrive' && !pickerReady(env)){
    const sc = grantScopes(s.clouds && s.clouds.gdrive);
    if(sc.length && sc.indexOf(DRIVE_SCOPE) < 0){
      const clouds = Object.assign({}, s.clouds); delete clouds.gdrive;
      ctx.session = await sealClouds(env, s, clouds);
      throw httpError(409, 'Google Drive was connected for the files picked in Google\'s window; connect it again, for the whole drive.');
    }
  }
  const at = await cloudAccess(env, s, name, ctx);
  const folder = typeof body.folder === 'string' && body.folder ? body.folder : null;
  const items = [];
  if(name === 'gdrive'){
    const parent = folder && /^[A-Za-z0-9_-]{1,200}$/.test(folder) ? folder : 'root';
    const q = `'${parent}' in parents and trashed = false and (mimeType = 'application/vnd.google-apps.folder' or mimeType contains 'image/' or mimeType contains 'video/')`;
    const u = new URL('https://www.googleapis.com/drive/v3/files');
    u.searchParams.set('q', q);
    u.searchParams.set('fields', 'files(id,name,mimeType,thumbnailLink,modifiedTime)');
    u.searchParams.set('pageSize', String(CLOUD_LIST_MAX));
    u.searchParams.set('orderBy', 'folder,name');
    const got = await cloudApi(u.toString(), at);
    /* Google's preview of an unshared file needs the token, so it is named by
       an address here, as Yandex's is. */
    const self = new URL(request.url).origin;
    const exp = Date.now() + STATE_MINUTES * 60000;
    for(const f of (got && got.files) || []){
      const kind = f.mimeType === 'application/vnd.google-apps.folder' ? 'folder' : kindOfMime(f.mimeType);
      if(!kind) continue;
      const link = /^https:\/\/[a-z0-9-]+\.googleusercontent\.com\//.test(f.thumbnailLink || '') ? f.thumbnailLink.replace(/=s\d+$/, '=s400') : null;
      const thumb = link ? `${self}/cloud/gdrive/thumb?t=${await seal(env, 'cloud-thumb', {g: link, at, exp})}` : null;
      items.push({id: f.id, name: String(f.name || ''), kind, mime: f.mimeType, thumb, v: String(f.modifiedTime || '')});
    }
  } else if(name === 'dropbox'){
    const path = folder && /^\/[^\0]{0,1000}$/.test(folder) ? folder : '';
    const got = await dropboxApi('files/list_folder', at, {path, limit: CLOUD_LIST_MAX});
    const self = new URL(request.url).origin;
    const exp = Date.now() + STATE_MINUTES * 60000;
    const all = [];
    for(const f of (got && got.entries) || []){
      const kind = f['.tag'] === 'folder' ? 'folder' : f['.tag'] === 'file' ? kindOfMime(megaTypeOf(f.name)) : null;
      if(!kind) continue;
      /* A Dropbox thumbnail needs the owner's token, so it goes through
         cloudThumb with the token sealed in the address. Clips get none. */
      const thumb = kind === 'image'
        ? `${self}/cloud/dropbox/thumb?t=${await seal(env, 'cloud-thumb', {p: f.path_lower, at, exp})}` : null;
      all.push({id: f.path_lower, name: String(f.name || ''), kind, mime: kind === 'folder' ? null : megaTypeOf(f.name), thumb, v: String(f.rev || '')});
    }
    all.sort((a, b) => a.name.localeCompare(b.name));
    items.push(...all.filter(i => i.kind === 'folder'), ...all.filter(i => i.kind !== 'folder'));
  } else {
    const path = folder && /^disk:\//.test(folder) ? folder : 'disk:/';
    const u = new URL('https://cloud-api.yandex.net/v1/disk/resources');
    u.searchParams.set('path', path);
    u.searchParams.set('limit', String(CLOUD_LIST_MAX));
    u.searchParams.set('sort', 'name');
    u.searchParams.set('fields', '_embedded.items.name,_embedded.items.path,_embedded.items.type,_embedded.items.mime_type,_embedded.items.preview,_embedded.items.modified');
    u.searchParams.set('preview_size', 'M');
    const got = await cloudApi(u.toString(), at, null, 'OAuth');
    /* A Yandex preview needs the owner's token, which an <img> cannot send: it
       is named by an address here sealing the preview's URL with the token, for
       as long as the folder is open. */
    const self = new URL(request.url).origin;
    const exp = Date.now() + STATE_MINUTES * 60000;
    const all = (await Promise.all(((got && got._embedded && got._embedded.items) || []).map(async f => {
      const kind = f.type === 'dir' ? 'folder' : kindOfMime(f.mime_type);
      if(!kind) return null;
      const thumb = kind !== 'folder' && /^https:\/\/[a-z0-9.-]+\.yandex\.(net|ru)\//.test(f.preview || '')
        ? `${self}/cloud/yadisk/thumb?t=${await seal(env, 'cloud-thumb', {u: f.preview, at, exp})}` : null;
      return {id: f.path, name: String(f.name || ''), kind, mime: f.mime_type || null, thumb, v: String(f.modified || '')};
    }))).filter(Boolean);
    items.push(...all.filter(i => i.kind === 'folder'), ...all.filter(i => i.kind !== 'folder'));
  }
  return {items};
}
/* Google's Picker runs in a popup on the service's address, so Google's script
   and the drive token stay out of the site; the site gets only what was picked,
   by postMessage to the ticket's origin, then through /pick. The token is
   handed only for a drive.file grant; a whole-drive grant is asked to
   reconnect. */
export async function cloudPickerTicket(env, request, ctx, name){
  if(name !== 'gdrive' || !pickerReady(env)) throw httpError(404, 'not found');
  cloudOf(env, name);
  const s = await session(env, request, ctx, 'owner');
  const origin = request.headers.get('Origin') || '';
  if(list(env.ALLOWED_ORIGINS).indexOf(origin) < 0) throw httpError(403, 'only the chart\'s own site may pick from a drive.');
  const g = s.clouds && s.clouds[name];
  const sc = grantScopes(g);
  if(g && !(sc.length && sc.every(x => x === DRIVE_FILE_SCOPE || !/\/auth\/drive/.test(x)))){
    const clouds = Object.assign({}, s.clouds); delete clouds[name];
    ctx.session = await sealClouds(env, s, clouds);
    throw httpError(409, 'Google Drive was connected for the whole drive; connect it again, for the files you pick.');
  }
  const at = await cloudAccess(env, s, name, ctx);
  return {ticket: await seal(env, 'cloud-picker', {cloud: name, at, origin, exp: Date.now() + STATE_MINUTES * 60000})};
}
export async function cloudPickerPage(env, url, name){
  if(name !== 'gdrive' || !pickerReady(env)) return page('<p>Not found.</p>', 404);
  const t = await unseal(env, 'cloud-picker', url.searchParams.get('ticket') || '');
  if(!t || t.cloud !== name) return page('<p>This window has expired. Close it and press Google Drive again.</p>', 400);
  const conf = JSON.stringify({token: t.at, key: String(env.GOOGLE_PICKER_KEY).trim(), app: String(env.GOOGLE_APP_ID).trim(),
                               origin: t.origin}).replace(/</g, '\\u003c');
  const policy = "default-src 'none'; script-src 'unsafe-inline' https://apis.google.com https://www.gstatic.com; " +
    "frame-src https://docs.google.com https://drive.google.com https://content.googleapis.com; " +
    "connect-src https://*.googleapis.com https://*.google.com; img-src https: data:; style-src 'unsafe-inline' https:; " +
    /* Framed only by the site the ticket names. */
    "font-src https: data:; frame-ancestors " + (/^https:\/\/[^\s;'"]+$/.test(t.origin || '') ? t.origin : "'none'");
  return page(`<style>html,body{height:100%;margin:0}body{font:14px system-ui,sans-serif;color:#333;background:transparent}#say{margin:24px}</style>
<p id="say">Opening Google Drive…</p>
<script>
  const conf = ${conf};
  const framed = window.parent !== window;
  const say = t => { document.getElementById('say').textContent = t; };
  /* Over the chart it answers its parent, which closes it; opened as a
     window of its own (a page from before), its opener. */
  function tell(msg){
    const to = framed ? window.parent : window.opener;
    if(to) to.postMessage({rizomaticaPicked: Object.assign({cloud: 'gdrive'}, msg)}, conf.origin);
    if(!framed) window.close();
  }
  function done(files){ tell({files}); }
  /* Not \`open\`: the script tag's onload below is an inline handler, and
     a bare name there is looked up on the element and the document before
     the window, so \`open\` was document.open, and the Picker's loader
     called it unbound — "Illegal invocation", and the window stayed on
     "Opening Google Drive…". */
  function openPicker(){
    const view = new google.picker.DocsView(google.picker.ViewId.DOCS_IMAGES_AND_VIDEOS).setIncludeFolders(true);
    const b = new google.picker.PickerBuilder()
      .addView(view)
      .enableFeature(google.picker.Feature.MULTISELECT_ENABLED)
      .setOAuthToken(conf.token).setDeveloperKey(conf.key).setAppId(conf.app)
      .setCallback(d => {
        if(d.action === google.picker.Action.PICKED)
          done((d.docs || []).map(f => ({id: String(f.id || ''), name: String(f.name || ''),
                                         mime: String(f.mimeType || '')})).filter(f => f.id));
        else if(d.action === google.picker.Action.CANCEL) tell({files: [], closed: true});
      });
    // In a frame Google wants the address of the page on top.
    if(framed) b.setOrigin(conf.origin);
    b.setSize(Math.max(320, window.innerWidth - 8), Math.max(320, window.innerHeight - 8));
    b.build().setVisible(true);
    say('');
  }
</script>
<script src="https://apis.google.com/js/api.js" onload="gapi.load('picker', {callback: openPicker})"
        onerror="say('Google\\'s picker could not be loaded. Close this window and try again.')"></script>`, 200, policy,
  /* The Picker key is restricted to this address and Google checks the Referer;
     send the origin only, so the ticket stays here. */
  'strict-origin');
}

/* Picked: shared by link, and named by its address on this service. */
export async function cloudPick(env, request, ctx, name){
  cloudOf(env, name);
  const s = await session(env, request, ctx, 'owner');
  const body = await readJson(request, MAX_SMALL_BODY, 'the file');
  const at = await cloudAccess(env, s, name, ctx);
  const id = body && typeof body.id === 'string' ? body.id : '';
  const self = new URL(request.url).origin;
  if(name === 'gdrive'){
    if(!/^[A-Za-z0-9_-]{1,200}$/.test(id)) throw httpError(400, 'that is not a file of the drive.');
    const f = await cloudApi(`https://www.googleapis.com/drive/v3/files/${id}?fields=id,name,mimeType`, at);
    const kind = kindOfMime(f && f.mimeType);
    if(!kind) throw httpError(400, 'only a picture or a clip can be put on the chart.');
    await cloudApi(`https://www.googleapis.com/drive/v3/files/${id}/permissions`, at,
      {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({role: 'reader', type: 'anyone'})});
    return {src: `${self}/cloud/gdrive/file/${id}?mark=${await fileMark(env, 'gdrive', id)}`, name: String(f.name || id), kind, mime: String(f.mimeType || '')};
  }
  if(name === 'dropbox'){
    if(!/^\/[^\0]{1,1000}$/.test(id)) throw httpError(400, 'that is not a file of the drive.');
    const f = await dropboxApi('files/get_metadata', at, {path: id});
    const mime = f && f['.tag'] === 'file' ? megaTypeOf(f.name) : null;
    const kind = kindOfMime(mime);
    if(!kind) throw httpError(400, 'only a picture or a clip can be put on the chart.');
    const link = await dropboxShare(at, id);
    if(!link) throw httpError(502, 'Dropbox did not share the file.');
    return {src: `${self}/cloud/dropbox/file?link=${encodeURIComponent(link)}&mark=${await fileMark(env, 'dropbox', link)}`,
            name: String(f.name || ''), kind, mime};
  }
  if(!/^disk:\//.test(id)) throw httpError(400, 'that is not a file of the drive.');
  const meta = u => cloudApi(u, at, null, 'OAuth');
  const q = encodeURIComponent(id);
  let f = await meta(`https://cloud-api.yandex.net/v1/disk/resources?path=${q}&fields=name,mime_type,public_key`);
  const kind = kindOfMime(f && f.mime_type);
  if(!kind) throw httpError(400, 'only a picture or a clip can be put on the chart.');
  if(!f.public_key){
    await cloudApi(`https://cloud-api.yandex.net/v1/disk/resources/publish?path=${q}`, at, {method: 'PUT'}, 'OAuth');
    f = await meta(`https://cloud-api.yandex.net/v1/disk/resources?path=${q}&fields=name,mime_type,public_key`);
  }
  if(!f || !f.public_key) throw httpError(502, 'Yandex Disk did not share the file.');
  return {src: `${self}/cloud/yadisk/file?key=${encodeURIComponent(f.public_key)}&mark=${await fileMark(env, 'yadisk', f.public_key)}`, name: String(f.name || ''), kind, mime: String(f.mime_type || '')};
}

/* A Yandex or Dropbox preview while the owner browses (cloudList); answered to
   the chart's sites only. */
export async function cloudThumb(env, url, request){
  const no = new Response('not found', {status: 404});
  const origin = request && request.headers.get('Origin');
  const readBy = origin && list(env.ALLOWED_ORIGINS).indexOf(origin) >= 0 ? {'Access-Control-Allow-Origin': origin, 'Vary': 'Origin'} : {};
  const t = await unseal(env, 'cloud-thumb', url.searchParams.get('t') || '');
  if(t && typeof t.g === 'string'){
    if(!/^https:\/\/[a-z0-9-]+\.googleusercontent\.com\//.test(t.g)) return no;
    const res = await fetch(t.g, {headers: {Authorization: 'Bearer ' + t.at}});
    const type = res.headers.get('Content-Type') || '';
    if(!res.ok || !/^image\//.test(type) || /svg/i.test(type)) return no;
    return new Response(res.body, {status: 200, headers: {'Content-Type': type, 'Cache-Control': 'private, max-age=600',
                                                           'X-Content-Type-Options': 'nosniff', ...readBy}});
  }
  if(t && typeof t.p === 'string'){
    // Dropbox's: asked of its content host, the path in a header.
    const res = await fetch('https://content.dropboxapi.com/2/files/get_thumbnail_v2', {method: 'POST',
      headers: {'Authorization': 'Bearer ' + t.at, 'Dropbox-API-Arg': JSON.stringify({resource: {'.tag': 'path', path: t.p},
                format: 'jpeg', size: 'w256h256', mode: 'fitone_bestfit'}).replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))}});
    if(!res.ok) return no;
    return new Response(res.body, {status: 200, headers: {'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=600',
                                                           'X-Content-Type-Options': 'nosniff', ...readBy}});
  }
  if(!t || !/^https:\/\/[a-z0-9.-]+\.yandex\.(net|ru)\//.test(t.u || '')) return no;
  /* Yandex may redirect to another of its hosts, which drops the token; each
     hop is followed here, sending the token only to Yandex. */
  let at = t.u, res = null;
  for(let hop = 0; hop < 4; hop++){
    res = await fetch(at, {headers: {Authorization: 'OAuth ' + t.at}, redirect: 'manual'});
    const next = res.status >= 300 && res.status < 400 && res.headers.get('Location');
    if(!next) break;
    at = new URL(next, at).toString();
    if(!/^https:\/\/[a-z0-9.-]+\.yandex\.(net|ru)\//.test(at)) return no;
  }
  const type = res.headers.get('Content-Type') || '';
  if(!res.ok || !/^image\//.test(type)) return no;
  return new Response(res.body, {status: 200, headers: {'Content-Type': type, 'Cache-Control': 'private, max-age=600',
                                                         'X-Content-Type-Options': 'nosniff', ...readBy}});
}
/* What readers ask for: anyone may, but only for files carrying the mark
   (fileMark). Range passes through both ways. */
export async function cloudFile(env, request, url, name){
  const c = CLOUDS[name];
  if(!c || !c.ready(env)) return new Response('not found', {status: 404});
  const open = Object.assign({}, PASSED_ON);
  if(name === 'gdrive'){
    const id = url.pathname.slice('/cloud/gdrive/file/'.length);
    if(!/^[A-Za-z0-9_-]{1,200}$/.test(id)) return new Response('not found', {status: 404});
    if(!await fileMarkOk(env, 'gdrive', id, url.searchParams.get('mark'))) return new Response('not found', {status: 404, headers: open});
    const headers = {};
    const range = request.headers.get('Range');
    if(range) headers.Range = range;
    const res = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media&key=${encodeURIComponent(env.GOOGLE_API_KEY)}`, {headers});
    if(!res.ok && res.status !== 206) return new Response('not found', {status: res.status === 416 ? 416 : 404, headers: open});
    const type = res.headers.get('Content-Type') || '';
    // Only what the chart can show is passed on: nothing that would run.
    if(!kindOfMime(type)) return new Response('not found', {status: 404, headers: open});
    const out = Object.assign({}, open, {'Content-Type': type});
    for(const k of ['Content-Length', 'Content-Range', 'Accept-Ranges', 'ETag', 'Last-Modified']){
      const v = res.headers.get(k);
      if(v) out[k] = v;
    }
    return new Response(res.body, {status: res.status, headers: out});
  }
  const key = url.searchParams.get('key') || '';
  if(!key || key.length > 500) return new Response('not found', {status: 404});
  if(!await fileMarkOk(env, 'yadisk', key, url.searchParams.get('mark'))) return new Response('not found', {status: 404, headers: open});
  const q = encodeURIComponent(key);
  const [res, info] = await Promise.all([
    fetch('https://cloud-api.yandex.net/v1/disk/public/resources/download?public_key=' + q),
    fetch('https://cloud-api.yandex.net/v1/disk/public/resources?fields=mime_type&public_key=' + q)
  ]);
  const got = res.ok ? await res.json() : null;
  const meta = info.ok ? await info.json() : null;
  if(!got || typeof got.href !== 'string' || !/^https:\/\//.test(got.href)) return new Response('not found', {status: 404, headers: open});
  /* The Yandex file is passed on, not redirected: Yandex's download address
     answers octet-stream with nosniff, which a browser will not draw
     cross-site. The type comes from the file's description. */
  const type = String((meta && meta.mime_type) || '');
  if(!kindOfMime(type)) return new Response('not found', {status: 404, headers: open});
  const headers = {};
  const range = request.headers.get('Range');
  if(range) headers.Range = range;
  const file = await fetch(got.href, {headers, redirect: 'follow'});
  if(!file.ok && file.status !== 206) return new Response('not found', {status: file.status === 416 ? 416 : 404, headers: open});
  const out = Object.assign({}, open, {'Content-Type': type});
  for(const k of ['Content-Length', 'Content-Range', 'Accept-Ranges', 'ETag', 'Last-Modified']){
    const v = file.headers.get(k);
    if(v) out[k] = v;
  }
  return new Response(file.body, {status: file.status, headers: out});
}
