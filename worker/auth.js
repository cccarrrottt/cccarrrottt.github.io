import {CLOUDS, cloudAccounts, cloudsReady, pickerReady} from './clouds/index.js';
import {RENEW_MARGIN, SESSION_DAYS, SESSION_HOURS, STATE_MINUTES, list} from './config.js';
import {currentData, gh} from './github.js';
import {esc, httpError, page} from './http.js';
import {namedHere} from './charts.js';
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

/* A refresh token renews once, so the session sealed from the new pair must
   reach the page on every answer, a refusal included (ctx.session). */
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

export const SIGN_IN_NONCE = /^[A-Za-z0-9_-]{16,64}$/;

export function listed(names, login){
  return list(names).map(x => x.toLowerCase()).indexOf(String(login).toLowerCase()) >= 0;
}
export function isOwner(env, login){ return listed(env.OWNERS, login); }
/* An owner listed among the editors as well is an owner. */
export function roleOf(env, login){
  return isOwner(env, login) ? 'owner' : listed(env.EDITORS, login) ? 'editor' : null;
}

/* What a login is on the chart a request is about: an editor only where
   the owner has named them (namedHere). */
export async function roleHere(env, login, token){
  const role = roleOf(env, login);
  if(role !== 'editor') return role;
  try{ return await namedHere(env, login, token) ? 'editor' : null; }catch(e){ return null; }
}

/* `who`: 'owner', 'editor' (a save, by an owner or editor) or 'reader'. `owner`
   and `editor` are worked out here, never taken from the session. */
export async function session(env, request, ctx, who){
  const m = /^Bearer\s+(.+)$/.exec(request.headers.get('Authorization') || '');
  const s = m && await unseal(env, 'session', m[1]);
  if(!s) throw httpError(401, 'not signed in.');
  // Checked again on every request, so taking a login out of OWNERS or
  // EDITORS takes effect at once, and off a chart within CHARTS_KEPT_MS.
  const role = await roleHere(env, s.login, s.gh);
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
  // The session may only be handed to the site, or a crafted /login link would
  // deliver it elsewhere.
  if(list(env.ALLOWED_ORIGINS).indexOf(origin) < 0) return page('<p>This sign-in is only for the chart\'s own site.</p>', 400);
  if(back && back !== origin && back.indexOf(origin + '/') !== 0) return page('<p>That return address is not the chart\'s site.</p>', 400);
  /* "Remember me" is asked here, once: the page passes remember=1 while it
     keeps a remembered sign-in. Remembered, GitHub signs in the browser's
     account at once; not, it asks which, and the page keeps the session only
     until the browser is closed. */
  const said = url.searchParams.getAll('remember');
  if(!said.length) return rememberPage(url);
  const remember = said.includes('1');
  /* An account picked on that page is named to GitHub; "another" is chosen there. */
  const named = url.searchParams.has('login') ? url.searchParams.get('login') : null;
  /* The page's own random word, handed back with the session: a page takes
     a session only with the word it sent, so a link carrying someone
     else's session, or the end of someone else's sign-in, signs nobody in. */
  const nonce = url.searchParams.get('nonce') || '';
  if(nonce && !SIGN_IN_NONCE.test(nonce)) return page('<p>That sign-in link is not the chart\'s.</p>', 400);
  const state = await seal(env, 'state', {origin, back, as, remember, nonce, exp: Date.now() + STATE_MINUTES * 60000});
  const to = new URL('https://github.com/login/oauth/authorize');
  to.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
  to.searchParams.set('redirect_uri', url.origin + '/callback');
  to.searchParams.set('state', state);
  if(named && GITHUB_LOGIN.test(named)) to.searchParams.set('login', named);
  else if(!remember || named !== null) to.searchParams.set('prompt', 'select_account');
  return Response.redirect(to.toString(), 302);
}

const GITHUB_LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
/* Asked before an account is: the box is ticked first, then the account the
   page has seen on this device picked, or another chosen at GitHub. */
function rememberPage(url){
  const accounts = String(url.searchParams.get('accounts') || '').split(',').filter(a => GITHUB_LOGIN.test(a)).slice(0, 6);
  const kept = [...url.searchParams].filter(([k]) => k !== 'remember' && k !== 'accounts' && k !== 'login')
    .map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join('');
  const picks = accounts.map(a => `<button name="login" value="${esc(a)}"><img src="https://github.com/${esc(a)}.png?size=64" alt="" width="28" height="28">${esc(a)}</button>`).join('');
  return page(`<style>body{font:16px/1.5 system-ui,sans-serif;max-width:22em;margin:3em auto;padding:0 1em}
    label{display:flex;gap:.5em;align-items:center;margin-bottom:1em}
    button{font:inherit;display:flex;gap:.6em;align-items:center;width:100%;padding:.45em .8em;margin-top:.5em;
      border:1px solid #ccc;border-radius:8px;background:#f6f6f6;cursor:pointer;text-align:left}
    button:hover{border-color:#c23b22}img{border-radius:50%}</style>
    <form method="get" action="/login">${kept}<input type="hidden" name="remember" value="0">
    <label><input type="checkbox" name="remember" value="1"> Remember this account</label>
    ${picks}<button name="login" value="">${accounts.length ? 'Another account' : 'Sign in with GitHub'}</button></form>
    <p><small>Remembered, the next sign-in uses this account without asking, and you stay signed in after the browser is closed.</small></p>`,
    200, "default-src 'none'; style-src 'unsafe-inline'; img-src https://github.com https://avatars.githubusercontent.com; " +
    "form-action 'self' https://github.com; frame-ancestors 'none'");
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
  // An owner signing in to suggest gets an owner's session. An editor's is a
  // reader's session that session() upgrades while the login is in EDITORS.
  const token = await seal(env, 'session', sessionValue(user.login, got, role === 'owner' ? undefined : 'reader'));
  // Popup: post the session to the opener, if it is the site. Redirect: back to
  // the site with the session in the fragment, which never reaches a server.
  const nonce = typeof state.nonce === 'string' && SIGN_IN_NONCE.test(state.nonce) ? state.nonce : '';
  const payload = JSON.stringify(Object.assign({rizomaticaSession: token, rizomaticaRemember: !!state.remember},
                                               nonce ? {rizomaticaNonce: nonce} : {})).replace(/</g, '\\u003c');
  const target = JSON.stringify(state.origin).replace(/</g, '\\u003c');
  const back = JSON.stringify((state.back || state.origin) + '#rizomatica-session=' + encodeURIComponent(token) + (state.remember ? '&rizomatica-remember=1' : '')
                              + (nonce ? '&rizomatica-nonce=' + nonce : '')).replace(/</g, '\\u003c');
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
                                                       /* MEGA's is always there: it is this service's own. */
                                                       {picker: (pickerReady(env) && cloudsReady(env).includes('gdrive') ? ['gdrive'] : []).concat('mega')})} : {});
}
