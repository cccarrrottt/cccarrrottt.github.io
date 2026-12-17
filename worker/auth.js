import {CLOUDS, cloudAccounts, cloudsReady, pickerReady} from './clouds/index.js';
import {RENEW_MARGIN, SESSION_DAYS, SESSION_HOURS, STATE_MINUTES, list} from './config.js';
import {currentData, gh} from './github.js';
import {esc, httpError, page} from './http.js';
import {dataOf, livePlace, placeText} from './place.js';
import {seal, unseal} from './seal.js';

/* What a session holds, from what GitHub answered — to a sign-in or to a
   renewal, which answer in the same shape. */
export function sessionValue(login, got, as){
  const now = Date.now();
  const ghExp = now + (Number(got.expires_in) || SESSION_HOURS * 3600) * 1000;
  const who = as === 'reader' ? {login, as} : {login};
  if(!got.refresh_token) return Object.assign(who, {gh: got.access_token, exp: Math.min(ghExp, now + SESSION_HOURS * 3600000)});
  const rtExp = now + (Number(got.refresh_token_expires_in) || SESSION_DAYS * 86400) * 1000;
  return Object.assign(who, {gh: got.access_token, ghExp, rt: got.refresh_token,
          exp: Math.min(rtExp, now + SESSION_DAYS * 86400000)});
}

/* A refresh token is good for one renewal: GitHub hands a new one with the
   new token and forgets the old. So the session sealed from them has to
   reach the page whatever else the request comes to — a refused save
   included — or the page is left holding a session nothing can renew. The
   handler puts ctx.session on every answer for that reason. */
export async function renew(env, s, ctx){
  const res = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {'Accept': 'application/json', 'Content-Type': 'application/json', 'User-Agent': 'rizomatica-edit'},
    body: JSON.stringify({client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET,
                          grant_type: 'refresh_token', refresh_token: s.rt})
  });
  const got = res.ok ? await res.json() : null;
  if(!got || !got.access_token) throw httpError(401, 'the sign-in has run out.');
  const next = sessionValue(s.login, got, s.as);
  // The cloud drives connected to it go on with it (see CLOUDS).
  if(s.clouds) next.clouds = s.clouds;
  ctx.session = await seal(env, 'session', next);
  return next;
}

export function listed(names, login){
  return list(names).map(x => x.toLowerCase()).indexOf(String(login).toLowerCase()) >= 0;
}
export function isOwner(env, login){ return listed(env.OWNERS, login); }
/* An owner listed among the editors as well is an owner. */
export function roleOf(env, login){
  return isOwner(env, login) ? 'owner' : listed(env.EDITORS, login) ? 'editor' : null;
}

/* `who` is what the request needs: 'owner'; 'editor' for a save, which an
   owner or an editor may make; or 'reader' for the three things a reader
   may do. The answer carries `owner` and `editor`, worked out here and
   never taken from the session — the session only says it was a reader's. */
export async function session(env, request, ctx, who){
  const m = /^Bearer\s+(.+)$/.exec(request.headers.get('Authorization') || '');
  const s = m && await unseal(env, 'session', m[1]);
  if(!s) throw httpError(401, 'not signed in.');
  // Checked again on every request, so taking a login out of OWNERS or
  // EDITORS takes effect at once rather than when its sessions run out.
  const role = roleOf(env, s.login);
  const may = role === 'owner'
    || (who === 'editor' && role === 'editor')
    || (who === 'reader' && (role === 'editor' || s.as === 'reader'));
  if(!may) throw httpError(403, 'this account may not edit the chart.');
  const live = (s.rt && typeof s.ghExp === 'number' && s.ghExp - RENEW_MARGIN < Date.now()) ? await renew(env, s, ctx) : s;
  return Object.assign({}, live, {owner: role === 'owner', editor: role === 'editor'});
}

export async function login(env, url){
  const origin = url.searchParams.get('origin') || '';
  const back = url.searchParams.get('return') || '';
  const as = url.searchParams.get('as') === 'reader' ? 'reader' : 'owner';
  // Where the session is going to be handed has to be the site. Anything
  // else would be an open door: a link to /login?origin=elsewhere would
  // deliver the owner's session to whoever wrote the link.
  if(list(env.ALLOWED_ORIGINS).indexOf(origin) < 0) return page('<p>This sign-in is only for the chart\'s own site.</p>', 400);
  if(back && back !== origin && back.indexOf(origin + '/') !== 0) return page('<p>That return address is not the chart\'s site.</p>', 400);
  const state = await seal(env, 'state', {origin, back, as, exp: Date.now() + STATE_MINUTES * 60000});
  const to = new URL('https://github.com/login/oauth/authorize');
  to.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
  to.searchParams.set('redirect_uri', url.origin + '/callback');
  to.searchParams.set('state', state);
  /* A reader is asked which account to use. Without this GitHub signs in
     whoever the browser is already signed in to and, once that account
     has allowed the app, does not even stop to show it — so the owner
     testing a second account, or two people sharing a computer, got the
     first account's name on their suggestion with no chance to change it.
     The owner's own sign-in is left as it was: one account, one click. */
  if(as === 'reader') to.searchParams.set('prompt', 'select_account');
  return Response.redirect(to.toString(), 302);
}

export async function callback(env, url){
  const state = await unseal(env, 'state', url.searchParams.get('state') || '');
  const code = url.searchParams.get('code');
  if(!state || !code) return page('<p>This sign-in link has expired. Close this window and press Sign in again.</p>', 400);
  const res = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {'Accept': 'application/json', 'Content-Type': 'application/json', 'User-Agent': 'rizomatica-edit'},
    body: JSON.stringify({client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET,
                          code, redirect_uri: url.origin + '/callback'})
  });
  const got = res.ok ? await res.json() : null;
  if(!got || !got.access_token) return page('<p>GitHub did not complete the sign-in. Close this window and try again.</p>', 502);
  /* This answers a browser window, not the page's script: a refusal here
     has to be a page someone can read, not the JSON the catch-all writes. */
  let user;
  try{ user = await gh(got.access_token, '/user'); }
  catch(e){ return page('<p>GitHub would not say who signed in. Close this window and try again.</p>', 502); }
  const role = roleOf(env, user.login);
  if(!role && state.as !== 'reader'){
    return page(`<p>Signed in as ${esc(user.login)}, who is not this chart's owner. Nothing was changed; you can close this window.</p>`, 403);
  }
  // An owner who signs in to suggest is signed in as the owner: there is
  // nothing a reader's session could do that theirs cannot. An editor's is
  // a reader's session, which session() makes an editor's for as long as
  // the login is in EDITORS — and a reader's again once it is not.
  const token = await seal(env, 'session', sessionValue(user.login, got, role === 'owner' ? undefined : 'reader'));
  // Opened as a popup: hand the session to the page that opened it, and
  // only if that page is the site. Opened as a redirect: go back to the
  // site with the session in the fragment, which never reaches a server.
  const payload = JSON.stringify({rizomaticaSession: token}).replace(/</g, '\\u003c');
  const target = JSON.stringify(state.origin).replace(/</g, '\\u003c');
  const back = JSON.stringify((state.back || state.origin) + '#rizomatica-session=' + encodeURIComponent(token)).replace(/</g, '\\u003c');
  return page(`<p>Signed in. You can close this window.</p><script>
    if(window.opener){ window.opener.postMessage(${payload}, ${target}); window.close(); }
    else { location.replace(${back}); }
  </script>`);
}

export async function me(env, request, ctx){
  const s = await session(env, request, ctx, 'reader');
  if(!s.owner && !s.editor) return {owner: false, login: s.login};
  env = await livePlace(env, s.gh, !s.owner);
  const now = await currentData(env, s.gh);
  // `media`: this service takes pictures as files beside the chart.
  /* `clouds`: the drives this service is set up for, and which of them
     this session is connected to — the owner's alone, as the drives are. */
  // `data`: where the chart is kept now, which a page built before a move
  // learns from here.
  return Object.assign({owner: s.owner, login: s.login, sha: now.sha, media: true, data: placeText(dataOf(env))},
                       s.editor ? {editor: true} : {},
                       s.owner ? {clouds: Object.assign({ready: cloudsReady(env), connected: Object.keys(s.clouds || {}).filter(k => CLOUDS[k] || k === 'mega'),
                                                         accounts: cloudAccounts(s.clouds), mega: true},
                                                       /* MEGA's is always there: it is this service's own (5.12). */
                                                       {picker: (pickerReady(env) && cloudsReady(env).includes('gdrive') ? ['gdrive'] : []).concat('mega')})} : {});
}
