import {MEDIA_REF, MEDIA_REF_IN_TEXT, dec, enc} from './config.js';
import {httpError} from './http.js';
import {EMPTY_CHART_TEXT, NO_CHART, dataOf} from './place.js';
import {saveTitle} from './save.js';
import {b64url, unb64} from './seal.js';

export async function gh(token, path, init, refused){
  const res = await fetch('https://api.github.com' + path, Object.assign({}, init, {
    headers: Object.assign({
      'Accept': 'application/vnd.github+json',
      'Authorization': 'Bearer ' + token,
      'User-Agent': 'rizomatica-edit',
      'X-GitHub-Api-Version': '2022-11-28'
    }, init && init.body ? {'Content-Type': 'application/json'} : {})
  }));
  if(res.status === 401) throw httpError(401, 'GitHub no longer accepts this sign-in.');
  if(res.status === 403 || res.status === 404) throw httpError(403, refused || 'GitHub refused: this account or app cannot write to the repository.');
  if(!res.ok) throw httpError(502, `GitHub answered ${res.status} to ${path.split('?')[0]}.`);
  return res.json();
}

/* The current head of the branch, the chart.json inside it, and the names in
   the media folder beside it (none, before the first picture is saved). */
export async function currentData(env, token){
  const d = dataOf(env);
  const ref = await gh(token, `/repos/${d.repo}/git/ref/heads/${d.branch}`);
  const commit = await gh(token, `/repos/${d.repo}/git/commits/${ref.object.sha}`);
  // Walked down the tree rather than asked of the contents endpoint, which
  // stops describing a file once it passes a megabyte — and this one could.
  const walk = async (sha, path) => {
    for(const name of path.split('/')){
      const tree = await gh(token, `/repos/${d.repo}/git/trees/${sha}`);
      const entry = (tree.tree || []).find(e => e.path === name);
      if(!entry) return null;
      sha = entry.sha;
    }
    return sha;
  };
  // No file there yet is a chart with nothing in it (NO_CHART).
  const sha = (await walk(commit.tree.sha, d.path)) || NO_CHART;
  const dir = await walk(commit.tree.sha, d.media);
  // The pictures there, by name, with git's id for each, so a move can
  // take them along (place).
  const media = new Map(), sizes = new Map();
  if(dir){
    const tree = await gh(token, `/repos/${d.repo}/git/trees/${dir}`);
    (tree.tree || []).forEach(e => { media.set('media/' + e.path, e.sha); sizes.set('media/' + e.path, +e.size || 0); });
  }
  return {head: ref.object.sha, tree: commit.tree.sha, sha, media, sizes};
}

/* The pictures a save brings, checked: each one named for what its bytes
   are, and every path the new chart names that was not in the old one
   either already in the folder or in this save. A save that broke that
   would publish a chart with holes in it, so it is refused instead. */
export async function checkMedia(files, next, file, have){
  const out = [];
  if(files != null && (typeof files !== 'object' || Array.isArray(files))) throw httpError(400, 'the save\'s pictures are not a list of files.');
  for(const ref of Object.keys(files || {})){
    const m = MEDIA_REF.exec(ref);
    if(!m) throw httpError(400, `the save has a picture with a name no picture may have.`);
    if(typeof files[ref] !== 'string') throw httpError(400, `the save has no bytes for ${ref}.`);
    let bytes;
    try{ bytes = unb64(files[ref]); }catch(e){ throw httpError(400, `${ref} is not base64.`); }
    const d = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    const hex = Array.from(d, b => b.toString(16).padStart(2, '0')).join('');
    if(hex !== m[1]) throw httpError(400, `${ref} is not what its name says it is.`);
    if(!have.has(ref)) out.push({ref, b64: files[ref]});
  }
  const before = new Set(file.match(MEDIA_REF_IN_TEXT) || []);
  const missing = Array.from(new Set(next.match(MEDIA_REF_IN_TEXT) || []))
    .filter(ref => !before.has(ref) && !have.has(ref) && !(files && files[ref]));
  if(missing.length) throw httpError(400, `the chart names ${missing.length === 1 ? 'a picture' : missing.length + ' pictures'} the repository does not have (${missing[0]}).`);
  return out;
}

export async function readBlob(env, token, sha){
  if(sha === NO_CHART) return EMPTY_CHART_TEXT;
  const blob = await gh(token, `/repos/${dataOf(env).repo}/git/blobs/${sha}`);
  // Plain base64, broken into lines.
  return dec.decode(unb64(String(blob.content).replace(/\s+/g, '')));
}

/* ---- an editor's commit, made by the app ---------------------------- */

/* An editor's save used to be committed with the editor's own token, so
   GitHub refused it unless the editor could push to the repository — and
   an account that can push can change the code, the workflows and through
   them the deploy's secrets, with this service never asked. What the
   service holds back from an editor (the settings, closing suggestions)
   was then only manners.

   With GITHUB_APP_ID and GITHUB_APP_PRIVATE_KEY set, an editor's save is
   committed by the app itself, with a token for its installation on REPO
   that can write contents and nothing else, good for an hour. The editor
   needs no access to the repository at all, and this service is the one
   door. Without them it is as it was, and an editor still needs Write.
   The owner's own saves stay the owner's: their commits are theirs.

   The key is the one GitHub hands as a .pem ("BEGIN RSA PRIVATE KEY",
   PKCS#1). WebCrypto reads only PKCS#8, so a PKCS#1 key is wrapped in the
   few bytes that make it one; a PKCS#8 key is taken as it is. */
export function appReady(env){ return !!(String(env.GITHUB_APP_ID || '').trim() && String(env.GITHUB_APP_PRIVATE_KEY || '').trim()); }
export function derLength(n){
  if(n < 0x80) return [n];
  const out = [];
  for(; n; n >>= 8) out.unshift(n & 0xff);
  return [0x80 | out.length, ...out];
}
export function pkcs8Of(pem){
  const pkcs1 = /BEGIN RSA PRIVATE KEY/.test(pem);
  const body = unb64(String(pem).replace(/-----[^-]+-----/g, '').replace(/\s+/g, ''));
  if(!pkcs1) return body;
  // PrivateKeyInfo: version 0, rsaEncryption with NULL parameters, the key.
  const alg = [0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00];
  const octets = [0x04, ...derLength(body.length)];
  const inner = 3 + alg.length + octets.length + body.length;
  const head = [0x30, ...derLength(inner), 0x02, 0x01, 0x00, ...alg, ...octets];
  const out = new Uint8Array(head.length + body.length);
  out.set(head); out.set(body, head.length);
  return out;
}
export async function appJwt(env){
  const key = await crypto.subtle.importKey('pkcs8', pkcs8Of(String(env.GITHUB_APP_PRIVATE_KEY).replace(/\\n/g, '\n')),
    {name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256'}, false, ['sign']);
  const now = Math.floor(Date.now() / 1000);
  // A minute back, for a clock a little ahead of GitHub's; ten is GitHub's most.
  const part = v => b64url(enc.encode(JSON.stringify(v)));
  const head = part({alg: 'RS256', typ: 'JWT'}) + '.' + part({iat: now - 60, exp: now + 540, iss: String(env.GITHUB_APP_ID).trim()});
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(head)));
  return head + '.' + b64url(sig);
}
export async function appToken(env){
  return appTokenFor(env, dataOf(env).repo, {contents: 'write'});
}
/* A token of the app's installation on one repository. `permissions`
   narrows it to those; without them it has what the installation was
   given, on that repository alone. */
export async function appTokenFor(env, repo, permissions){
  let jwt;
  try{ jwt = await appJwt(env); }
  catch(e){ throw httpError(503, 'GITHUB_APP_PRIVATE_KEY is not a private key this service can read.'); }
  const refused = 'the app is not installed on the repository, or may not write its contents.';
  const inst = await gh(jwt, `/repos/${repo}/installation`, undefined, refused);
  const name = repo.split('/')[1];
  const got = await gh(jwt, `/app/installations/${inst.id}/access_tokens`, {method: 'POST',
    body: JSON.stringify(Object.assign({repositories: [name]}, permissions ? {permissions} : {}))}, refused);
  if(!got || typeof got.token !== 'string') throw httpError(502, 'GitHub did not hand the app a token.');
  return got.token;
}

/* One commit, made with the Git Data API rather than the contents endpoint:
   a chart with its pictures inside could run past a megabyte, which that
   endpoint will not take, and the ref update is a fast-forward only —
   a push that landed in between makes it fail rather than be overwritten. */
/* `text` null commits the pictures alone, leaving chart.json as it is (a
   move in parts, place). A picture given by `sha` is a blob the repository
   has already — a move within one repository — and is named, not sent. */
export async function commitData(env, token, now, text, login, media, was, title){
  const d = dataOf(env);
  const blob = text === null ? null
    : await gh(token, `/repos/${d.repo}/git/blobs`, {method: 'POST', body: JSON.stringify({content: text, encoding: 'utf-8'})});
  const entries = blob ? [{path: d.path, mode: '100644', type: 'blob', sha: blob.sha}] : [];
  for(const f of media || []){
    const sha = f.sha || (await gh(token, `/repos/${d.repo}/git/blobs`, {method: 'POST', body: JSON.stringify({content: f.b64, encoding: 'base64'})})).sha;
    entries.push({path: d.dir + f.ref, mode: '100644', type: 'blob', sha});
  }
  const tree = await gh(token, `/repos/${d.repo}/git/trees`, {method: 'POST', body: JSON.stringify({
    base_tree: now.tree, tree: entries
  })});
  const commit = await gh(token, `/repos/${d.repo}/git/commits`, {method: 'POST', body: JSON.stringify({
    message: title || `${saveTitle(was, text, (media || []).length)}\n\nSaved by ${login} through the chart's own Save button.`,
    tree: tree.sha, parents: [now.head]
  })});
  const res = await fetch(`https://api.github.com/repos/${d.repo}/git/refs/heads/${d.branch}`, {
    method: 'PATCH',
    headers: {'Accept': 'application/vnd.github+json', 'Authorization': 'Bearer ' + token,
              'User-Agent': 'rizomatica-edit', 'Content-Type': 'application/json'},
    body: JSON.stringify({sha: commit.sha, force: false})
  });
  if(res.status === 422) throw httpError(409, 'the branch moved while this save was being made.');
  if(!res.ok) throw httpError(res.status === 403 ? 403 : 502, `GitHub answered ${res.status} to the branch update.`);
  // `over`: the chart.json this one replaced, so a page that was told of that
  // one a moment ago knows it has been overtaken by its own save.
  return {sha: blob ? blob.sha : now.sha, commit: commit.sha, over: now.sha};
}
