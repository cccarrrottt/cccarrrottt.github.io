import {listed} from './auth.js';
import {list} from './config.js';
import {appJwt, appReady} from './github.js';
import {esc, page} from './http.js';
import {seal, unseal} from './seal.js';

/* Sign-in set up by one button: GitHub's manifest flow makes the GitHub App
   with this service's addresses and permissions already filled in, and hands
   its keys straight back here, so nobody copies a client id, a secret or a
   private key by hand. They are kept in the APP_KEYS namespace, sealed with
   SESSION_SECRET. A Secret set in Cloudflare or CI wins over them. */
export const KEPT_APP = 'github-app';
export const SETUP_MINUTES = 60;
const KEPT_FIELDS = {client_id: 'GITHUB_CLIENT_ID', client_secret: 'GITHUB_CLIENT_SECRET'};
const KEPT_APP_FIELDS = {id: 'GITHUB_APP_ID', pem: 'GITHUB_APP_PRIVATE_KEY'};
// What the service's routes need of the app: the chart, suggestions, the
// site's RIZOMATICA_DATA (place.js) and a publish after a save elsewhere.
export const APP_PERMISSIONS = {contents: 'write', issues: 'write', actions: 'write', actions_variables: 'write'};

export const signInKeys = env => !!(String(env.GITHUB_CLIENT_ID || '').trim() && String(env.GITHUB_CLIENT_SECRET || '').trim());

/* env with the kept app's keys under the names a Secret would have. With
   sign-in keys set as Secrets the kept app is not theirs, and is not read. */
export async function withKeptApp(env){
  if(signInKeys(env) || !env.APP_KEYS || String(env.SESSION_SECRET || '').length < 32) return env;
  let sealed;
  try{ sealed = await env.APP_KEYS.get(KEPT_APP); }catch(e){ return env; }
  const kept = sealed && await unseal(env, KEPT_APP, sealed);
  if(!kept) return env;
  const out = Object.assign({}, env);
  const fill = fields => { for(const [k, name] of Object.entries(fields)) out[name] = String(kept[k]); };
  if(kept.client_id && kept.client_secret) fill(KEPT_FIELDS);
  // A pair whole or not at all: one app's id beside another's key signs nothing.
  if(!appReady(env) && kept.id && kept.pem) fill(KEPT_APP_FIELDS);
  return out;
}

export function appName(env){
  // GitHub's limit is 34 characters, and the name is unique across GitHub.
  const owner = String(env.REPO || '').split('/')[0];
  return ('Rizomatica ' + owner).slice(0, 34);
}

async function ownerIsOrganization(owner){
  try{
    const res = await fetch('https://api.github.com/users/' + encodeURIComponent(owner),
      {headers: {'Accept': 'application/vnd.github+json', 'User-Agent': 'rizomatica-edit'}});
    return res.ok && (await res.json()).type === 'Organization';
  }catch(e){ return false; }
}

export async function setupPage(env, url){
  const site = list(env.ALLOWED_ORIGINS)[0] || '';
  if(signInKeys(env)) return page(`<p>Sign-in is set up. <a href="${esc(site)}">Back to the site</a>, and press Sign in.</p>`);
  if(!env.APP_KEYS) return page('<p>This service has nowhere to keep the app\'s keys (its APP_KEYS namespace). Deploy it again from CI, or set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET as Secrets.</p>', 503);
  const owner = String(env.REPO).split('/')[0];
  const state = await seal(env, 'setup', {exp: Date.now() + SETUP_MINUTES * 60000});
  const to = new URL(await ownerIsOrganization(owner)
    ? `https://github.com/organizations/${encodeURIComponent(owner)}/settings/apps/new`
    : 'https://github.com/settings/apps/new');
  to.searchParams.set('state', state);
  const manifest = {
    // Public, or nobody but its owner could sign in to suggest.
    name: appName(env), url: site, public: true,
    callback_urls: [url.origin + '/callback'], redirect_url: url.origin + '/setup/back',
    // Where GitHub sends the owner once the app is installed.
    setup_url: site,
    hook_attributes: {url: url.origin + '/', active: false},
    default_permissions: APP_PERMISSIONS
  };
  return page(`<style>body{font:16px/1.5 system-ui,sans-serif;max-width:34em;margin:3em auto;padding:0 1em}button{font:inherit;padding:.5em 1em}</style>
    <h1>Set up sign-in</h1>
    <p>This makes the GitHub App that lets the owners of <b>${esc(env.REPO)}</b> sign in on ${esc(site)} and save.
    GitHub shows the app with everything filled in; press <i>Create GitHub App</i> there, then install it on the repository.</p>
    <p>Sign in to GitHub as ${esc(owner)}${list(env.OWNERS).length ? ' or as one of ' + esc(list(env.OWNERS).join(', ')) : ''}: an app made by anybody else is deleted, not used.</p>
    <form method="post" action="${esc(to.toString())}"><input type="hidden" name="manifest" value="${esc(JSON.stringify(manifest))}"><button>Create the app on GitHub</button></form>`,
    200, "default-src 'none'; style-src 'unsafe-inline'; form-action https://github.com; frame-ancestors 'none'");
}

async function dropApp(got){
  try{
    const jwt = await appJwt({GITHUB_APP_ID: got.id, GITHUB_APP_PRIVATE_KEY: got.pem});
    await fetch('https://api.github.com/app', {method: 'DELETE',
      headers: {'Accept': 'application/vnd.github+json', 'Authorization': 'Bearer ' + jwt, 'User-Agent': 'rizomatica-edit'}});
  }catch(e){ console.log('setup: could not delete an app it refused: ' + e.message); }
}

export async function setupBack(env, url){
  if(signInKeys(env)) return page('<p>Sign-in is already set up; nothing was changed.</p>', 409);
  if(!env.APP_KEYS) return page('<p>This service has nowhere to keep the app\'s keys.</p>', 503);
  const state = await unseal(env, 'setup', url.searchParams.get('state') || '');
  const code = url.searchParams.get('code') || '';
  if(!state || !/^[\w-]{1,100}$/.test(code)) return page('<p>This setup link has expired. Open /setup again.</p>', 400);
  const res = await fetch(`https://api.github.com/app-manifests/${code}/conversions`, {method: 'POST',
    headers: {'Accept': 'application/vnd.github+json', 'User-Agent': 'rizomatica-edit'}});
  const got = res.ok ? await res.json() : null;
  if(!got || !got.client_id || !got.client_secret || !got.id || !got.pem || !got.slug){
    return page('<p>GitHub did not hand over the app. Open /setup and try again.</p>', 502);
  }
  // Anybody can open /setup before the owner does; what they make is theirs,
  // and only an app the repository's owner or a listed owner made is used.
  const by = String((got.owner && got.owner.login) || '');
  const repoOwner = String(env.REPO).split('/')[0];
  if(!by || (by.toLowerCase() !== repoOwner.toLowerCase() && !listed(env.OWNERS, by))){
    await dropApp(got);
    return page(`<p>The app was made by ${esc(by || 'an unknown account')}, who is not an owner of ${esc(env.REPO)}. It has been deleted, and nothing was kept.</p>`, 403);
  }
  if(await env.APP_KEYS.get(KEPT_APP)){
    await dropApp(got);
    return page('<p>Sign-in was set up a moment ago by another window; this second app has been deleted.</p>', 409);
  }
  await env.APP_KEYS.put(KEPT_APP, await seal(env, KEPT_APP, {client_id: got.client_id, client_secret: got.client_secret,
    id: String(got.id), pem: got.pem, slug: got.slug, by, exp: Number.MAX_SAFE_INTEGER}));
  return Response.redirect(`https://github.com/apps/${encodeURIComponent(got.slug)}/installations/new`, 302);
}
