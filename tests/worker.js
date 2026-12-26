#!/usr/bin/env node
/* The write service, against a GitHub that lives in this process.
 *
 *   node tests/worker.js
 *
 * worker/index.js is the one piece of this project that decides who may
 * change the published chart, so what it REFUSES matters more than what it
 * does: a session it did not seal, a login that is not the owner, a sign-in
 * that would hand the session to another site, a page saving on top of an
 * older chart.json. Each is driven through the service's own fetch handler,
 * exactly as Cloudflare calls it, with GitHub's API answered from memory.
 *
 * And the one thing it does, it has to do exactly as the page and build.py
 * do it: a save of the chart as it already is changes nothing, and a save
 * of an edit changes that item's line and no other line of src/chart.json.
 *
 * Readers sign in too, to suggest — and a reader's session is the newest
 * thing a mistake could turn into a key. So the suggestion checks are
 * mostly what a reader still cannot do.
 */
const fs = require('fs'), path = require('path'), nodeCrypto = require('crypto');

let pass = 0, fail = 0;
function check(name, ok, detail){
  (ok ? pass++ : fail++);
  console.log(`${ok ? '  ok  ' : '  FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`);
}

const ROOT = path.join(__dirname, '..');
// The fixture, not the owner's chart: a Save on the site may rename or drop
// any entry (0.30.0 renamed every id to n1, n2…), and a test of the service
// must not go red when it does. Entries are named by the ids they had, through
// the fixture's own formerIds, so the checks read as they were written.
const DATA = fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'chart.json'), 'utf8');
const FORMER = (JSON.parse(DATA).settings || {}).formerIds || {};
const ID = old => FORMER[old] || old;
const gitSha = text => { const b = Buffer.from(text, 'utf8');
  return nodeCrypto.createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${b.length}\0`), b])).digest('hex'); };

const ENV = {
  GITHUB_CLIENT_ID: 'Iv1.test', GITHUB_CLIENT_SECRET: 'secret',
  SESSION_SECRET: 'a-test-secret-that-is-long-enough-to-count',
  REPO: 'owner/site', BRANCH: 'main', OWNERS: 'TheOwner',
  ALLOWED_ORIGINS: 'https://owner.github.io'
};
const SITE = 'https://owner.github.io';
const SVC = 'https://rizomatica-edit.test.workers.dev';

/* ---- GitHub, in memory ---- */
function fakeGitHub(){
  const gh = {blobs: new Map(), trees: new Map(), commits: new Map(), head: null,
              users: {'tok-owner': 'TheOwner', 'tok-other': 'someone', 'tok-reader': 'a-reader'}, refUpdates: 0, raceNext: false,
              // The repository's issues, and whether the app was given the
              // Issues permission (without it GitHub answers 403).
              issues: [], issuesAllowed: true,
              // Refresh tokens GitHub will still take. Each is good once.
              refresh: new Set(['rt-first']), issued: 0};
  const pair = () => { const rt = 'rt-' + (++gh.issued); gh.refresh.add(rt);
                       return {access_token: 'tok-owner', expires_in: 28800, refresh_token: rt, refresh_token_expires_in: 15897600}; };
  const blob = text => { const sha = gitSha(text); gh.blobs.set(sha, text); return sha; };
  const tree = entries => { const sha = nodeCrypto.createHash('sha1').update(JSON.stringify(entries)).digest('hex');
                            gh.trees.set(sha, entries); return sha; };
  const srcTree = tree([{path: 'chart.json', type: 'blob', sha: blob(DATA)}]);
  const root = tree([{path: 'src', type: 'tree', sha: srcTree}, {path: 'README.md', type: 'blob', sha: blob('readme')}]);
  gh.head = 'c000000'; gh.commits.set('c000000', {tree: root});
  // What a commit holds at a path: a blob's text (or bytes), a tree's
  // entries, or undefined.
  gh.at = (commit, path) => {
    let entries = gh.trees.get(gh.commits.get(commit).tree), e = null;
    for(const name of path.split('/')){
      if(!entries) return undefined;
      e = entries.find(x => x.path === name);
      if(!e) return undefined;
      entries = e.type === 'tree' ? gh.trees.get(e.sha) : null;
    }
    return e.type === 'tree' ? entries : gh.blobs.get(e.sha);
  };
  gh.mediaAt = (commit, dir) => new Map((gh.at(commit, (dir || 'src/') + 'media') || []).map(e => [e.path, gh.blobs.get(e.sha)]));
  gh.dataAt = (commit, path) => gh.at(commit, path || 'src/chart.json');
  // A push from elsewhere: main moves to a commit holding this chart.
  gh.put = text => {
    const top = tree([{path: 'src', type: 'tree', sha: tree([{path: 'chart.json', type: 'blob', sha: blob(text)}])},
                      {path: 'README.md', type: 'blob', sha: blob('readme')}]);
    const sha = 'p' + String(gh.commits.size).padStart(6, '0');
    gh.commits.set(sha, {tree: top, parents: [gh.head]});
    gh.head = sha;
    return gitSha(text);
  };
  // The site repository's Actions variables, and whether the token may
  // write them (the app's Variables permission).
  gh.variables = new Map(); gh.variablesAllowed = true;
  gh.dispatches = []; gh.dispatchAllowed = true;
  gh.installations = [{id: 7, html_url: 'https://github.com/settings/installations/7',
                       repos: [{full_name: 'owner/site', default_branch: 'main', private: false},
                               {full_name: 'TheOwner/charts', default_branch: 'trunk', private: true}]}];
  gh.fetch = async (url, init) => {
    const u = new URL(url), method = (init && init.method) || 'GET';
    const body = init && init.body ? JSON.parse(init.body) : null;
    const auth = ((init && init.headers && init.headers.Authorization) || '').replace('Bearer ', '');
    const ok = v => new Response(JSON.stringify(v), {status: 200});
    if(u.host === 'github.com' && u.pathname === '/login/oauth/access_token' && body.grant_type === 'refresh_token'){
      if(body.client_secret !== 'secret' || !gh.refresh.has(body.refresh_token)) return ok({error: 'bad_refresh_token'});
      gh.refresh.delete(body.refresh_token);
      return ok(pair());
    }
    if(u.host === 'github.com' && u.pathname === '/login/oauth/access_token'){
      return ok(body.code === 'code-owner' ? pair()
              : body.code === 'code-other' ? {access_token: 'tok-other'}
              : body.code === 'code-reader' ? {access_token: 'tok-reader'}
              // A token GitHub hands out and then will not answer /user for.
              : body.code === 'code-nouser' ? {access_token: 'tok-gone'} : {error: 'bad_verification_code'});
    }
    if(!gh.users[auth]) return new Response('{}', {status: 401});
    let m0;
    // Which repository was asked, so a test can hold the service to the
    // one DATA names (dataOf); the store itself is the same for any.
    // The site's own variables and workflow are asked of the site's
    // repository whatever DATA says, so they are not counted.
    const asked = /^\/repos\/([^/]+\/[^/]+)(\/actions\/)?/.exec(u.pathname);
    if(asked && !asked[2]) (gh.reposAsked = gh.reposAsked || new Set()).add(asked[1]);
    const p = u.pathname.replace(/^\/repos\/[^/]+\/[^/]+/, '');
    if(p === '/user') return ok({login: gh.users[auth]});
    if(p === '' && /^\/repos\//.test(u.pathname)) return ok({default_branch: 'main'});
    if(p === '/user/installations') return ok({installations: gh.installations.map(i => ({id: i.id, html_url: i.html_url}))});
    if((m0 = /^\/user\/installations\/(\d+)\/repositories$/.exec(p))){
      const inst = gh.installations.find(i => String(i.id) === m0[1]);
      return ok({repositories: inst ? inst.repos : []});
    }
    if(p === '/actions/workflows/ci.yml/dispatches' && method === 'POST'){
      if(!gh.dispatchAllowed) return new Response('{}', {status: 403});
      gh.dispatches.push(body.ref + (body.inputs && body.inputs.service === 'true' ? '+service' : ''));
      return new Response(null, {status: 204});
    }
    if((m0 = /^\/actions\/variables(?:\/([^/]+))?$/.exec(p))){
      const name = m0[1];
      if(!gh.variablesAllowed) return new Response('{}', {status: 403});
      // Only a collaborator may read them — the owner, or the app; an
      // editor or a reader is no collaborator (that is what the app is for).
      if(auth !== 'tok-owner' && auth !== 'tok-app') return new Response('{}', {status: 403});
      if(method === 'GET') return gh.variables.has(name) ? ok({name, value: gh.variables.get(name)}) : new Response('{}', {status: 404});
      if(method === 'PATCH'){
        if(!gh.variables.has(name)) return new Response('{}', {status: 404});
        gh.variables.set(name, body.value); return new Response(null, {status: 204});
      }
      if(method === 'POST' && !name){
        if(gh.variables.has(body.name)) return new Response('{}', {status: 409});
        gh.variables.set(body.name, body.value); return new Response('{}', {status: 201});
      }
    }
    if(p === '/git/ref/heads/main') return ok({object: {sha: gh.head}});
    if(p === '/commits' && method === 'GET'){
      (gh.historyBy = gh.historyBy || []).push(gh.users[auth]);
      return ok([{sha: gh.head, author: {login: 'TheOwner', avatar_url: 'https://avatars.example/1'},
                  commit: {message: 'Chart: 1 entry added', author: {name: 'The Owner', email: 'owner@mail.example', date: '2026-12-01T10:00:00Z'},
                           committer: {name: 'GitHub', email: 'noreply@github.com', date: '2026-12-01T10:00:00Z'}}}]);
    }
    if(/^\/contents\//.test(p) && method === 'GET'){
      (gh.contentsBy = gh.contentsBy || []).push([p, gh.users[auth]]);
      const ref = u.searchParams.get('ref');
      const text = gh.dataAt(ref === 'main' ? gh.head : ref, decodeURIComponent(p.slice('/contents/'.length)));
      return text == null ? new Response('{}', {status: 404}) : new Response(text, {status: 200});
    }
    let m;
    if(p === '/issues' || /^\/issues\/\d+$/.test(p)){
      if(!gh.issuesAllowed) return new Response('{}', {status: 403});
      if(p === '/issues' && method === 'GET'){
        const n = Number(u.searchParams.get('page') || 1), by = u.searchParams.get('creator');
        const all = u.searchParams.get('state') === 'all';
        const open = gh.issues.filter(i => (all || i.state === 'open') && (!by || (i.user && i.user.login) === by)).slice().reverse();
        return ok(open.slice((n - 1) * 100, n * 100));
      }
      if(p === '/issues' && method === 'POST'){
        const issue = {number: gh.issues.length + 1, state: 'open', title: body.title, body: body.body,
                       user: {login: gh.users[auth], type: /\[bot\]$/.test(gh.users[auth]) ? 'Bot' : 'User'}, created_at: new Date().toISOString(),
                       html_url: 'https://github.com/owner/site/issues/' + (gh.issues.length + 1)};
        gh.issues.push(issue);
        return ok(issue);
      }
      const issue = gh.issues[Number(p.split('/')[2]) - 1];
      if(!issue) return new Response('{}', {status: 404});
      if(method === 'PATCH'){ Object.assign(issue, body); return ok(issue); }
      return ok(issue);
    }
    if((m = /^\/git\/commits\/(.+)$/.exec(p))) return ok({tree: {sha: gh.commits.get(m[1]).tree}});
    if((m = /^\/git\/trees\/(.+)$/.exec(p))) return ok({tree: gh.trees.get(m[1])});
    if((m = /^\/git\/blobs\/(.+)$/.exec(p))){
      const b64 = Buffer.from(gh.blobs.get(m[1]), 'utf8').toString('base64').replace(/(.{60})/g, '$1\n');
      return ok({content: b64, encoding: 'base64'});
    }
    if(p === '/git/blobs' && method === 'POST'){
      if(body.encoding !== 'base64') return ok({sha: blob(body.content)});
      // A picture: kept as its bytes, so a test can read back what landed.
      gh.pictureBlobs = (gh.pictureBlobs || 0) + 1;
      const bytes = Buffer.from(body.content, 'base64');
      const sha = nodeCrypto.createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${bytes.length}\0`), bytes])).digest('hex');
      gh.blobs.set(sha, bytes);
      return ok({sha});
    }
    if(p === '/git/trees' && method === 'POST'){
      // Any depth, as GitHub does: each path is put into the trees along
      // it, made where they are not there yet (a fork's data/ before its
      // first Save).
      const putPath = (treeSha, bits, sha) => {
        const list = treeSha ? gh.trees.get(treeSha).map(e => ({...e})) : [];
        const e = list.find(x => x.path === bits[0]);
        const made = bits.length === 1 ? sha : putPath(e && e.type === 'tree' ? e.sha : null, bits.slice(1), sha);
        if(e) e.sha = made; else list.push({path: bits[0], type: bits.length === 1 ? 'blob' : 'tree', sha: made});
        return tree(list);
      };
      let top = body.base_tree;
      for(const t of body.tree){
        if(t.path.split('/').some(b => !b || b === '.' || b === '..')) return new Response('{}', {status: 422});
        top = putPath(top, t.path.split('/'), t.sha);
      }
      return ok({sha: top});
    }
    if(p === '/git/commits' && method === 'POST'){
      const sha = 'c' + String(gh.commits.size).padStart(6, '0'); gh.commits.set(sha, {tree: body.tree, parents: body.parents});
      return ok({sha});
    }
    if(p === '/git/refs/heads/main' && method === 'PATCH'){
      gh.refUpdates++;
      if(gh.raceNext || gh.commits.get(body.sha).parents[0] !== gh.head){
        gh.raceNext = false;
        return new Response('{}', {status: 422});
      }
      gh.head = body.sha;
      return ok({});
    }
    return new Response('{}', {status: 404});
  };
  return gh;
}

/* The chart as the page sends it: the file, with an edit made to it,
   written by the chart's core (src/core/chart.js), which the page and the
   service both write it with. */
let chartText = null;
const edit = (text, fn) => { const c = JSON.parse(text); fn(c); return chartText(c); };
const chartWith = fn => edit(DATA, fn);
// How many lines differ between two texts of nearly one length.
const diffLines = (a, b) => { const A = a.split('\n'), B = new Set(b.split('\n'));
  const gone = A.filter(l => !B.has(l)).length, have = new Set(A);
  return gone + b.split('\n').filter(l => !have.has(l)).length; };

(async () => {
  const w = (await import(path.join(ROOT, 'worker', 'node.mjs'))).default;
  chartText = w.chartText;
  const svc = w.default;
  const gh = fakeGitHub();
  globalThis.fetch = gh.fetch;
  const call = (p, init) => svc.fetch(new Request(SVC + p, init), ENV);
  const session = login => w.seal(ENV, 'session', {login, gh: login === 'TheOwner' ? 'tok-owner' : 'tok-other', exp: Date.now() + 60000});

  /* Sealing. */
  const s = await session('TheOwner');
  check('a sealed session opens with the same secret', (await w.unseal(ENV, 'session', s)).login === 'TheOwner');
  check('and not with another', await w.unseal({...ENV, SESSION_SECRET: ENV.SESSION_SECRET + 'x'}, 'session', s) === null);
  const flipped = s.slice(0, 20) + (s[20] === 'A' ? 'B' : 'A') + s.slice(21);
  check('a session changed by one character is refused', await w.unseal(ENV, 'session', flipped) === null);
  const state = await w.seal(ENV, 'state', {login: 'TheOwner', exp: Date.now() + 60000});
  check('a login state cannot be used as a session', await w.unseal(ENV, 'session', state) === null);
  check('an expired session is refused',
        await w.unseal(ENV, 'session', await w.seal(ENV, 'session', {login: 'TheOwner', exp: Date.now() - 1})) === null);

  /* Signing in. */
  let r = await call('/login?origin=' + encodeURIComponent('https://evil.example'));
  check('sign-in refuses to hand a session to another site', r.status === 400);
  r = await call('/login?origin=' + encodeURIComponent(SITE) + '&return=' + encodeURIComponent('https://owner.github.io.evil.example/'));
  check('or to return anywhere but the site', r.status === 400);
  r = await call('/login?remember=1&origin=' + encodeURIComponent(SITE));
  const to = r.status === 302 ? new URL(r.headers.get('Location')) : null;
  check('sign-in goes to GitHub with a state', !!to && to.host === 'github.com' && !!to.searchParams.get('state'),
        r.status + ' ' + r.headers.get('Location'));
  const st = to && to.searchParams.get('state');
  r = await call(`/callback?code=code-other&state=${st}`);
  const other = await r.text();
  check('an account that is not the owner gets no session', r.status === 403 && !/rizomaticaSession/.test(other), r.status);
  r = await call(`/callback?code=code-nouser&state=${st}`);
  check('a GitHub that will not say who signed in gets a page that says so, not JSON',
        r.status === 502 && /text\/html/.test(r.headers.get('Content-Type') || '') && /would not say who/.test(await r.text()),
        r.status + ' ' + r.headers.get('Content-Type'));
  r = await call(`/callback?code=code-owner&state=${encodeURIComponent('forged')}`);
  check('a forged state is refused', r.status === 400);
  r = await call(`/callback?code=code-owner&state=${st}`);
  const html = await r.text();
  const handed = /"rizomaticaSession":"([^"]+)"/.exec(html);
  check('the owner gets a session, handed only to the site',
        r.status === 200 && !!handed && html.includes(`postMessage({"rizomaticaSession":"${handed[1]}","rizomaticaRemember":true}, "${SITE}")`), html.slice(0, 300));
  check('and the page it arrives on cannot run anything else, or be framed',
        /frame-ancestors 'none'/.test(r.headers.get('Content-Security-Policy') || ''));
  {
    const word = 'Abc123_-Abc123_-Abc123';
    let n = await call('/login?remember=1&nonce=' + encodeURIComponent('<b>') + '&origin=' + encodeURIComponent(SITE));
    check('a sign-in\'s word for the page is a plain random word, or the sign-in is refused', n.status === 400, String(n.status));
    n = await call('/login?remember=1&nonce=' + word + '&origin=' + encodeURIComponent(SITE));
    const nst = n.status === 302 ? new URL(n.headers.get('Location')).searchParams.get('state') : '';
    n = await call(`/callback?code=code-owner&state=${nst}`);
    const nhtml = await n.text();
    check('the session comes back with the word the page sent, both ways it can arrive',
          n.status === 200 && nhtml.includes(`"rizomaticaNonce":"${word}"`) && nhtml.includes(`&rizomatica-nonce=${word}`), nhtml.slice(0, 400));
  }
  const real = handed ? await w.unseal(ENV, 'session', handed[1]) : null;
  check('that session holds the owner\'s GitHub token', !!real && real.login === 'TheOwner' && real.gh === 'tok-owner');
  check('and what renews it, so it outlives the token\'s eight hours',
        !!real && /^rt-/.test(real.rt) && real.exp > Date.now() + 9 * 3600000 && real.exp <= Date.now() + 31 * 86400000,
        real && JSON.stringify({rt: real.rt, days: (real.exp - Date.now()) / 86400000}));

  /* Who is this. */
  const auth = tok => ({headers: {Authorization: 'Bearer ' + tok, Origin: SITE}});
  r = await call('/me', {headers: {Origin: SITE}});
  check('with no session, /me says so', r.status === 401);
  r = await call('/me', auth(s));
  let body = await r.json();
  check('the owner is told so, with the chart.json that is current', r.status === 200 && body.owner && body.sha === gitSha(DATA),
        JSON.stringify(body));
  check('and that it takes pictures as files beside the chart', body.media === true);
  check('and the answer is readable by the site', r.headers.get('Access-Control-Allow-Origin') === SITE);
  r = await call('/me', {headers: {Authorization: 'Bearer ' + s, Origin: 'https://evil.example'}});
  check('but not by any other site', r.headers.get('Access-Control-Allow-Origin') === null);
  r = await call('/me', auth(await session('someone')));
  check('a session for a login that is not an owner is refused', r.status === 403);

  /* Renewing. A phone that was offline for days comes back with a session
     whose GitHub token ran out long ago. */
  const lapsed = rt => w.seal(ENV, 'session', {login: 'TheOwner', gh: 'tok-lapsed', ghExp: Date.now() - 1000,
                                                rt, exp: Date.now() + 86400000});
  const old = await lapsed('rt-first');
  r = await call('/me', auth(old));
  body = await r.json();
  const renewed = body.session ? await w.unseal(ENV, 'session', body.session) : null;
  check('a session whose token ran out is renewed, and the new one handed back',
        r.status === 200 && body.owner && !!renewed && renewed.gh === 'tok-owner' && renewed.rt !== 'rt-first',
        r.status + ' ' + JSON.stringify(renewed));
  r = await call('/me', auth(old));
  check('the refresh token it was renewed with is not good twice', r.status === 401);
  const lapsedReader = await w.seal(ENV, 'session', {login: 'a-reader', as: 'reader', gh: 'tok-lapsed', ghExp: Date.now() - 1000,
                                                     rt: [...gh.refresh][0], exp: Date.now() + 86400000});
  r = await call('/me', auth(lapsedReader));
  body = await r.json();
  const renewedReader = body.session ? await w.unseal(ENV, 'session', body.session) : null;
  check('a reader\'s session renewed is still a reader\'s, and still not an owner\'s',
        r.status === 200 && body.owner === false && !!renewedReader && renewedReader.as === 'reader' && renewedReader.login === 'a-reader',
        r.status + ' ' + JSON.stringify(renewedReader));
  r = await call('/me', auth(s));
  body = await r.json();
  check('a session whose token is good is not renewed', r.status === 200 && !('session' in body));
  const lapsedSave = await lapsed([...gh.refresh][0]);
  r = await call('/save', {method: 'POST', headers: {Authorization: 'Bearer ' + lapsedSave, Origin: SITE,
                 'Content-Type': 'application/json'}, body: JSON.stringify({base: '0000', chart: chartWith(c => c.refs.push({key: 'behind', title: ''}))})});
  body = await r.json();
  check('a save that is refused still hands back the session it renewed, which is all that can renew it now',
        r.status === 409 && !!body.session && !!(await w.unseal(ENV, 'session', body.session)), r.status + ' ' + JSON.stringify(body).slice(0, 120));

  /* Saving. */
  const post = (tok, payload) => call('/save', {method: 'POST', headers: {Authorization: 'Bearer ' + tok, Origin: SITE,
                                       'Content-Type': 'application/json'}, body: JSON.stringify(payload)});
  check('the repository\'s chart.json is written as the service writes it, one item to a line',
        w.chartText(w.readChart(DATA)) === DATA);
  r = await post(s, {base: gitSha(DATA), chart: DATA});
  body = await r.json();
  check("saving the chart as it is commits nothing", r.status === 200 && body.unchanged && gh.refUpdates === 0, r.status + " " + JSON.stringify(body));
  r = await post(s, {base: gitSha(DATA), chart: JSON.stringify(JSON.parse(DATA))});
  body = await r.json();
  check('nor does the same chart written on one line: what is compared is the chart, written the one way',
        r.status === 200 && body.unchanged && gh.refUpdates === 0, r.status + ' ' + JSON.stringify(body));

  const edited = chartWith(c => c.refs.push({key: 'added', title: 'A reference added in the browser'}));
  r = await post(s, {base: '0000', chart: edited});
  check('a page that is behind the repository cannot save', r.status === 409 && gh.head === 'c000000');

  /* A save is published at once, so it has to be the chart and only the
     chart. JSON cannot run, and the page reads it from an element that
     does not; what is left to refuse is a file that is not a chart. */
  const refused = async (what, chart) => {
    const res = await post(s, {base: gitSha(DATA), chart});
    const b = await res.json();
    check(what, res.status === 400 && gh.head === 'c000000', res.status + ' ' + JSON.stringify(b));
  };
  await refused('a save that is not JSON is refused', edited.replace(/\}\n$/, ''));
  await refused('and the regions of a page from before the chart was JSON', 'const NODES = [];');
  await refused('and a chart with no entries', chartWith(c => { delete c.nodes; }));
  await refused('and one with a part no chart has', DATA.replace(/\n\}\n$/, ',\n  "script": "alert(1)"\n}\n'));
  await refused('and one whose entries are not records', chartWith(c => { c.nodes.push(['an', 'old', 'list']); }));
  await refused('and one whose connectors are not a list', chartWith(c => { c.connectors = {}; }));
  await refused('and settings that are not a record', chartWith(c => { c.settings = []; }));
  await refused('and a form that is not a whole number', chartWith(c => { c.format = '4'; }));
  r = await post(s, {base: gitSha(DATA), parts: {NODES: 'const NODES = [];'}});
  body = await r.json();
  check('a page from before 0.23, sending regions, is told to reload', r.status === 400 && /reload/.test(body.error) && gh.head === 'c000000',
        r.status + ' ' + JSON.stringify(body));
  r = await post(await session('someone'), {base: gitSha(DATA), chart: edited});
  check('a login that is not an owner cannot save', r.status === 403 && gh.head === 'c000000');

  gh.raceNext = true;
  r = await post(s, {base: gitSha(DATA), chart: edited});
  check('a push that lands during a save makes it fail, not overwrite', r.status === 409 && gh.head === 'c000000');

  r = await post(s, {base: gitSha(DATA), chart: edited});
  body = await r.json();
  const after = gh.dataAt(gh.head);
  check('an edit becomes a commit on the branch', r.status === 200 && gh.head !== 'c000000', JSON.stringify(body));
  check('which answers with the new chart.json, so the next save stacks on it', body.sha === gitSha(after));
  check('the edit is in it', after.includes('A reference added in the browser'));
  /* An item added at the end of a list is its own line and a comma on the
     line before it: three lines of difference, and the file is otherwise
     the one it was. */
  check('and nothing else in the file moved', after === edited && diffLines(DATA, after) === 3, diffLines(DATA, after));

  r = await post(s, {base: gitSha(DATA), chart: DATA});
  body = await r.json();
  check('the page\'s old base, sending the chart it was made on, cannot undo that save',
        r.status === 200 && body.unchanged && gitSha(gh.dataAt(gh.head)) === gitSha(after), r.status + ' ' + JSON.stringify(body).slice(0, 200));
  const headBefore = gh.head;
  r = await post(s, {base: gitSha(DATA), chart: edited});
  body = await r.json();
  check('but that same save sent again on the old base — its answer lost on the way — is not a conflict',
        r.status === 200 && body.unchanged && body.sha === gitSha(after) && gh.head === headBefore, r.status + ' ' + JSON.stringify(body));

  /* Pictures, which go beside the chart as files named by their hash. */
  const picture = Buffer.from('not really a png, but bytes all the same');
  const picHex = nodeCrypto.createHash('sha256').update(picture).digest('hex');
  const picRef = 'media/' + picHex + '.png';
  const withPic = chartWith(c => { c.refs.push({key: 'added', title: 'A reference added in the browser'});
                                   c.media.push({key: 'pic', name: 'pic', kind: 'image', src: picRef}); });
  let picHead = gh.head;
  r = await post(s, {base: gitSha(after), chart: withPic, media: {[picRef]: Buffer.from('other bytes').toString('base64')}});
  check('a picture whose bytes are not what its name says is refused', r.status === 400 && gh.head === picHead);
  r = await post(s, {base: gitSha(after), chart: withPic, media: {['media/' + picHex + '.exe']: picture.toString('base64')}});
  check('and so is one named as no picture may be', r.status === 400 && gh.head === picHead);
  /* An SVG on the site would have an address, and opened there its
     scripts would run beside the owner's session; the page keeps one
     embedded, and the service will not give it a file either. */
  {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    const svgRef = 'media/' + nodeCrypto.createHash('sha256').update(svg).digest('hex') + '.svg';
    const withSvg = chartWith(c => { c.media.push({key: 'svg', name: 'svg', kind: 'image', src: svgRef}); });
    r = await post(s, {base: gitSha(after), chart: withSvg, media: {[svgRef]: svg.toString('base64')}});
    check('an SVG is refused as a file, even named for exactly what its bytes are', r.status === 400 && gh.head === picHead);
  }
  /* A face of the chart's own is a file like a picture (0.26.2): opened at
     its address a font runs nothing. */
  {
    const font = Buffer.from('bytes of a font');
    const fontRef = 'media/' + nodeCrypto.createHash('sha256').update(font).digest('hex') + '.woff2';
    const took = await w.checkMedia({[fontRef]: font.toString('base64')}, `{"fonts":[{"src":"${fontRef}"}]}`, '{}', new Set());
    check('a font is taken as a file of the chart, named for its bytes', took.length === 1 && took[0].ref === fontRef);
    let named = null;
    try{ await w.checkMedia({}, `{"fonts":[{"src":"${fontRef}"}]}`, '{}', new Set()); }catch(e){ named = e.message; }
    check('…and a chart naming one nobody sent is refused, as for a picture', /does not have/.test(named || ''), named);
  }
  r = await post(s, {base: gitSha(after), chart: withPic});
  body = await r.json();
  check('a chart naming a picture the repository does not have, and not sending it, is refused',
        r.status === 400 && gh.head === picHead && /does not have/.test(body.error), r.status + ' ' + JSON.stringify(body));
  r = await post(s, {base: gitSha(after), chart: withPic, media: {[picRef]: picture.toString('base64')}});
  body = await r.json();
  const landed = gh.mediaAt(gh.head);
  check('a new picture is committed beside the chart, in the same commit',
        r.status === 200 && gh.head !== picHead && landed.has(picHex + '.png') && Buffer.compare(landed.get(picHex + '.png'), picture) === 0
        && gh.dataAt(gh.head).includes(picRef), r.status + ' ' + JSON.stringify(body));
  const withPicSha = body.sha;
  picHead = gh.head;
  const blobsBefore = gh.pictureBlobs;
  const again = edit(withPic, c => c.refs.push({key: 'more', title: 'and one more edit'}));
  r = await post(s, {base: withPicSha, chart: again, media: {[picRef]: picture.toString('base64')}});
  body = await r.json();
  check('a picture already in the folder is not written again', r.status === 200 && gh.head !== picHead && gh.pictureBlobs === blobsBefore,
        r.status + ' ' + JSON.stringify(body));
  picHead = gh.head;
  r = await post(s, {base: body.sha, chart: edit(again, c => { c.nodes[0].image = picRef; })});
  check('and a chart may name one that is there without sending it', r.status === 200 && gh.head !== picHead);

  /* Two saves made on one chart: a second device, or a phone's kept Save
     sent days later. What each changed is put together; only what both
     changed is refused. */
  r = await post(s, {base: gitSha(gh.dataAt(gh.head)), chart: DATA});
  const clean = (await r.json()).sha;
  check('(a clean chart to merge on)', r.status === 200 && gitSha(gh.dataAt(gh.head)) === clean);
  const one = chartWith(c => c.refs.push({key: 'm-one', title: 'One'}));
  r = await post(s, {base: clean, chart: one});
  const firstSave = await r.json();
  check('(one device saves a reference)', r.status === 200 && !firstSave.merged);
  const two = chartWith(c => c.nodes.push({id: 'm-two', label: 'Two'}));
  r = await post(s, {base: clean, chart: two});
  body = await r.json();
  const merged = gh.dataAt(gh.head);
  check('a save made on the older chart is merged with it rather than refused',
        r.status === 200 && body.merged && merged.includes('{"key":"m-one","title":"One"}') && merged.includes('{"id":"m-two","label":"Two"}'),
        r.status + ' ' + JSON.stringify(body).slice(0, 200));
  check('and the file is the two edits and nothing else', diffLines(DATA, merged) === 6 &&
        merged === chartWith(c => { c.refs.push({key: 'm-one', title: 'One'}); c.nodes.push({id: 'm-two', label: 'Two'}); }),
        diffLines(DATA, merged));
  check('the answer carries the chart as merged, and what it was saved over',
        body.chart === merged && body.over === firstSave.sha, JSON.stringify({over: body.over, first: firstSave.sha}));
  const mergedSha = body.sha;
  const retitle = (chart, title) => edit(chart, c => { c.refs.find(x => x.key === 'ref').title = title; });
  // The same entry changed on both: refused, and named.
  const theirs = retitle(body.chart, 'Theirs');
  r = await post(s, {base: mergedSha, chart: theirs});
  const theirsSave = await r.json();
  check('(the other device retitles a reference)', r.status === 200);
  const headMine = gh.head;
  r = await post(s, {base: clean, chart: retitle(DATA, 'Mine')});
  body = await r.json();
  check('the same entry changed differently on both is refused, and named',
        r.status === 409 && gh.head === headMine && Array.isArray(body.conflicts) &&
        body.conflicts.length === 1 && body.conflicts[0].region === 'refs' && body.conflicts[0].item === 'ref',
        r.status + ' ' + JSON.stringify(body));
  // Changed the same way on both: no conflict at all.
  r = await post(s, {base: clean, chart: retitle(DATA, 'Theirs')});
  body = await r.json();
  check('the same change made on both is no conflict', r.status === 200 && body.unchanged && body.merged, r.status + ' ' + JSON.stringify(body).slice(0, 160));
  // Taken out on one, changed on the other.
  const gone = chartWith(c => { c.nodes = c.nodes.filter(n => n.id !== ID('uprising-copy')); });
  const changed = edit(theirs, c => { c.nodes.find(n => n.id === ID('uprising-copy')).label = 'Renamed'; });
  r = await post(s, {base: theirsSave.sha, chart: changed});
  check('(the other device renames an entry)', r.status === 200);
  const headThen = gh.head;
  r = await post(s, {base: clean, chart: gone});
  body = await r.json();
  check('an entry taken out on one and changed on the other is refused', r.status === 409 && gh.head === headThen &&
        body.conflicts && body.conflicts[0].region === 'nodes' && body.conflicts[0].item === ID('uprising-copy'), r.status + ' ' + JSON.stringify(body));
  // And one taken out where the other did not touch it is taken out.
  r = await post(s, {base: clean, chart: chartWith(c => { c.refs = c.refs.filter(x => x.key !== 'ref-2'); })});
  body = await r.json();
  check('an entry taken out on one and left alone on the other is taken out',
        r.status === 200 && body.merged && !gh.dataAt(gh.head).includes('"key":"ref-2"') && gh.dataAt(gh.head).includes('"label":"Renamed"'),
        r.status + ' ' + JSON.stringify(body).slice(0, 200));
  /* Two changes to one field of a connector style are one entry changed
     twice, and collide even when the fields differ — as two edits to one
     entry always have. */
  {
    const style = (chart, k, v) => edit(chart, c => { c.connectors.find(x => x.from === ID('node-3') && x.to === ID('node-4'))[k] = v; });
    const now = gh.dataAt(gh.head);
    r = await post(s, {base: gitSha(now), chart: style(now, 'dash', 'dotted')});
    const headE = gh.head;
    r = await post(s, {base: clean, chart: style(DATA, 'routing', 'curve')});
    body = await r.json();
    check('a connector changed on both is refused, and named by its two ends',
          r.status === 409 && gh.head === headE && body.conflicts[0].region === 'connectors' && body.conflicts[0].item === ID('node-3') + ' \u2192 ' + ID('node-4'),
          r.status + ' ' + JSON.stringify(body));
  }
  /* The settings are one record of unrelated choices, so each is merged
     on its own: two devices setting two different ones is no collision. */
  {
    const now = gh.dataAt(gh.head);
    r = await post(s, {base: gitSha(now), chart: edit(now, c => { c.settings.refColor = '#112233'; })});
    check('(one device changes the citation colour)', r.status === 200);
    const headS = gh.head;
    r = await post(s, {base: gitSha(now), chart: edit(now, c => { c.settings.legend = {'tag:x': 'Meaning'}; })});
    body = await r.json();
    const got = JSON.parse(gh.dataAt(gh.head)).settings;
    check('two settings changed on two devices are both kept',
          r.status === 200 && body.merged && got.refColor === '#112233' && got.legend && got.legend['tag:x'] === 'Meaning',
          r.status + ' ' + JSON.stringify(got));
    const headS2 = gh.head;
    r = await post(s, {base: gitSha(now), chart: edit(now, c => { c.settings.refColor = '#445566'; })});
    body = await r.json();
    check('one setting changed differently on both is refused, and named', r.status === 409 && gh.head === headS2 && headS2 !== headS &&
          body.conflicts[0].region === 'settings' && body.conflicts[0].item === 'refColor', r.status + ' ' + JSON.stringify(body));
  }
  r = await post(s, {base: 'f'.repeat(40), chart: two});
  check('a base the repository never had is refused, not merged against nothing', r.status === 409);
  r = await post(s, {base: gitSha(DATA), chart: edit(DATA, c => { c.nodes.push({label: 'no id'}); })});
  body = await r.json();
  check('and a list a merge cannot name the items of is refused as a whole, not guessed at',
        r.status === 409 && body.conflicts && body.conflicts[0].region === 'nodes' && !body.conflicts[0].item, r.status + ' ' + JSON.stringify(body));

  /* A merge whose two halves are each whole can still leave a loose end:
     one device took an entry out while the other hung a new one under it. */
  {
    const now = gh.dataAt(gh.head);
    r = await post(s, {base: gitSha(now), chart: edit(now, c => c.nodes.push({id: 'lone', label: 'Lone'}))});
    const withLone = await r.json();
    const P2 = gh.dataAt(gh.head);
    r = await post(s, {base: withLone.sha, chart: edit(P2, c => { c.nodes = c.nodes.filter(n => n.id !== 'lone'); })});
    check('(one device takes an entry out)', r.status === 200 && !gh.dataAt(gh.head).includes('"id":"lone"'));
    const headGone = gh.head;
    const hang = (c, id, ...from) => { c.nodes.push({id, label: id}); from.forEach(f => c.connectors.push(Object.assign({}, f, {to: id}))); };
    r = await post(s, {base: withLone.sha, chart: edit(P2, c => hang(c, 'kid', {from: 'lone'}))});
    body = await r.json();
    check('a merge that would leave an entry under one that is gone is refused, and names the one that is gone',
          r.status === 409 && gh.head === headGone && body.conflicts && body.conflicts[0].region === 'nodes' &&
          body.conflicts[0].item === 'lone' && body.conflicts[0].from.region === 'connectors' && body.conflicts[0].from.item === 'lone → kid',
          r.status + ' ' + JSON.stringify(body));
    r = await post(s, {base: withLone.sha, chart: edit(P2, c => c.connectors.push({from: 'lone', to: ID('uprising'), routing: 'curve', dash: 'solid', arrow: true}))});
    body = await r.json();
    check('and so is one that would leave a connector pointing at it', r.status === 409 && gh.head === headGone,
          r.status + ' ' + JSON.stringify(body));
    r = await post(s, {base: withLone.sha, chart: edit(P2, c => hang(c, 'kid', {from: ID('uprising')}))});
    check('while one that hangs it somewhere still there is merged', r.status === 200 && gh.head !== headGone);
    /* A second connector between the same two is `again: 2`: a name of the entry, which is there, not a loose end. */
    r = await post(s, {base: withLone.sha, chart: edit(P2, c => hang(c, 'twice', {from: ID('uprising')}, {from: ID('uprising'), again: 2}))});
    body = await r.json();
    check('and one joined twice to an entry still there is merged, its second connector no loose end', r.status === 200, r.status + ' ' + JSON.stringify(body));
  }

  /* Form 8: a line is a record of its own. A chart of an older form is
     brought to it where a save meets it, and a page of an older form may
     not save over one. */
  {
    const core = await import(path.join(ROOT, 'src', 'core', 'chart.js'));
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const form7 = Object.assign(core.connectorsLowered(JSON.parse(DATA)), {format: 7});
    check('a chart of form 8 brought down to parents and lifted again is the same file',
          chartText(core.connectorsLifted(form7)) === DATA);
    const two = form7.nodes.find(n => Array.isArray(n.parent));
    const into = JSON.parse(DATA).connectors.filter(x => x.to === two.id).map(x => x.from);
    check('brought down, an entry names the parents its lines come from, in the order they are listed',
          same(two.parent, into), JSON.stringify({parent: two.parent, into}));
    const lifted = core.connectorsLifted({format: 7, nodes: [{id: 'a', label: 'A'}, {id: 'b', label: 'B', parent: ['a', 'a~~2'], edgeLabel: 'w'}],
      edgeStyles: [{from: 'a~~2', to: 'b', dash: 'dotted'}, {from: '', to: 'b', arrow: true}, {from: 'x', to: 'b', dash: 'dashed'}]});
    check('lifted, a second line is again: 2, the entry\'s word is each line\'s label, a merge\'s arrow stays and a look with no line goes',
          same(lifted.connectors, [{from: 'a', to: 'b', label: 'w'}, {from: 'a', to: 'b', again: 2, label: 'w', dash: 'dotted'}, {from: '', to: 'b', arrow: true}]) &&
          !('parent' in lifted.nodes[1]) && !('edgeLabel' in lifted.nodes[1]) && !('edgeStyles' in lifted) && lifted.format === 8,
          JSON.stringify(lifted));
    const old = chartText(form7);
    const oldSha = gh.put(old);
    const withRef = edit(DATA, c => c.refs.push({key: 'f8', title: 'Form eight'}));
    r = await post(s, {base: oldSha, chart: withRef});
    check('a save of form 8 on the chart of form 7 it was made on is written as sent', r.status === 200 && gh.dataAt(gh.head) === withRef, String(r.status));
    // Another device, still on form 7, had saved meanwhile.
    gh.put(edit(old, c => c.nodes.find(n => n.id === two.id).label = 'Elsewhere'));
    r = await post(s, {base: oldSha, chart: withRef});
    body = await r.json();
    const now = JSON.parse(gh.dataAt(gh.head));
    check('and one on a form 7 that moved on is merged with it in form 8',
          r.status === 200 && body.merged && now.format === 8 && !now.edgeStyles && now.refs.some(x => x.key === 'f8') &&
          now.nodes.find(n => n.id === two.id).label === 'Elsewhere' && same(now.connectors, JSON.parse(DATA).connectors),
          r.status + ' ' + JSON.stringify(body).slice(0, 200));
    const headNow = gh.head;
    r = await post(s, {base: gitSha(gh.dataAt(gh.head)), chart: old});
    body = await r.json();
    check('a page of form 7 is told to reload rather than save over a chart of form 8, which it reads with no lines',
          r.status === 400 && /reload/.test(body.error) && gh.head === headNow, r.status + ' ' + JSON.stringify(body));
    /* What the form is for: two lines drawn into one entry on two devices
       are two records, not one entry's parent changed twice. */
    const here = gh.dataAt(gh.head), hereSha = gitSha(here);
    const ids = JSON.parse(here).nodes.map(n => n.id).filter(id => id !== two.id).slice(0, 2);
    r = await post(s, {base: hereSha, chart: edit(here, c => c.connectors.push({from: ids[0], to: two.id}))});
    check('(one device draws a line into an entry)', r.status === 200);
    r = await post(s, {base: hereSha, chart: edit(here, c => c.connectors.push({from: ids[1], to: two.id}))});
    body = await r.json();
    const both = JSON.parse(gh.dataAt(gh.head)).connectors.filter(x => x.to === two.id).map(x => x.from);
    check('and another draws a second one into it: both are kept',
          r.status === 200 && body.merged && both.includes(ids[0]) && both.includes(ids[1]), r.status + ' ' + JSON.stringify(both));
  }

  /* Suggestions. A reader signs in by asking to; the same account through
     Owner sign-in is still turned away above. */
  r = await call('/login?remember=1&as=reader&origin=' + encodeURIComponent(SITE));
  const rto = r.status === 302 ? new URL(r.headers.get('Location')) : null;
  check('a reader is signed in as the browser\'s GitHub account, not asked to choose one', !!rto && !rto.searchParams.has('prompt'),
        rto && rto.toString());
  check('and so is the owner', !!to && !to.searchParams.has('prompt'), to && to.toString());
  /* "Remember me": asked once on the service's own page, then carried. */
  r = await call('/login?as=reader&origin=' + encodeURIComponent(SITE));
  let rmhtml = await r.text();
  check('a sign-in that has not said whether to remember asks, on a page that keeps where it is going',
        r.status === 200 && /name="remember" value="1"/.test(rmhtml) && /name="remember" value="0"/.test(rmhtml)
        && /name="as" value="reader"/.test(rmhtml) && new RegExp('name="origin" value="' + SITE.replace(/[.]/g, '\\.')).test(rmhtml),
        r.status + ' ' + rmhtml.slice(0, 300));
  r = await call('/login?as=reader&accounts=' + encodeURIComponent('one-reader,bad name,two-reader') + '&origin=' + encodeURIComponent(SITE));
  rmhtml = await r.text();
  check('the box is asked with the accounts this device has seen, each a choice, and another beside them',
        /name="login" value="one-reader"/.test(rmhtml) && /name="login" value="two-reader"/.test(rmhtml) && !/bad name/.test(rmhtml)
        && /name="login" value=""/.test(rmhtml) && !/ checked/.test(rmhtml), rmhtml.slice(0, 400));
  r = await call('/login?as=reader&remember=0&remember=1&login=one-reader&origin=' + encodeURIComponent(SITE));
  const nto = r.status === 302 ? new URL(r.headers.get('Location')) : null;
  check('an account picked is named to GitHub, which then does not ask', !!nto && nto.searchParams.get('login') === 'one-reader' && !nto.searchParams.has('prompt'), String(r.status));
  r = await call('/login?as=reader&remember=0&remember=1&login=&origin=' + encodeURIComponent(SITE));
  const ato = r.status === 302 ? new URL(r.headers.get('Location')) : null;
  check('another account, remembered or not, is chosen at GitHub', !!ato && ato.searchParams.get('prompt') === 'select_account' && !ato.searchParams.has('login'), String(r.status));
  r = await call('/login?as=reader&remember=0&origin=' + encodeURIComponent(SITE));
  const fto = r.status === 302 ? new URL(r.headers.get('Location')) : null;
  check('not remembered, GitHub asks which account', !!fto && fto.searchParams.get('prompt') === 'select_account', String(r.status));
  r = await call(`/callback?code=code-reader&state=${fto && fto.searchParams.get('state')}`);
  rmhtml = await r.text();
  check('and the page is told not to keep the session past the browser', /"rizomaticaRemember":false/.test(rmhtml) && !/rizomatica-remember=1/.test(rmhtml));
  r = await call('/login?as=reader&remember=0&remember=1&origin=' + encodeURIComponent(SITE));
  const kto = r.status === 302 ? new URL(r.headers.get('Location')) : null;
  r = await call(`/callback?code=code-reader&state=${kto && kto.searchParams.get('state')}`);
  rmhtml = await r.text();
  check('ticked, it is remembered, by the window and by the redirect alike',
        !!kto && !kto.searchParams.has('prompt') && /"rizomaticaRemember":true/.test(html) && /rizomatica-remember=1/.test(html));
  r = await call(`/callback?code=code-reader&state=${rto && rto.searchParams.get('state')}`);
  const rhtml = await r.text();
  const rhanded = /"rizomaticaSession":"([^"]+)"/.exec(rhtml);
  const reader = rhanded ? rhanded[1] : '';
  const rreal = reader ? await w.unseal(ENV, 'session', reader) : null;
  check('a reader who asks to sign in gets a session marked as a reader\'s',
        r.status === 200 && !!rreal && rreal.login === 'a-reader' && rreal.as === 'reader', r.status + ' ' + rhtml.slice(0, 200));
  r = await call('/login?remember=1&as=reader&origin=' + encodeURIComponent(SITE));
  const oto = new URL(r.headers.get('Location'));
  r = await call(`/callback?code=code-owner&state=${oto.searchParams.get('state')}`);
  const ohanded = /"rizomaticaSession":"([^"]+)"/.exec(await r.text());
  const oreal = ohanded ? await w.unseal(ENV, 'session', ohanded[1]) : null;
  check('the owner signing in to suggest is signed in as the owner', !!oreal && oreal.login === 'TheOwner' && !oreal.as);

  r = await call('/me', auth(reader));
  body = await r.json();
  check('/me tells a reader they are a reader, and nothing about chart.json',
        r.status === 200 && body.owner === false && body.login === 'a-reader' && !('sha' in body), JSON.stringify(body));
  const headNow = gh.head;
  r = await post(reader, {base: gitSha(after), chart: edit(after, c => c.refs.push({key: 'reader', title: 'a reader'}))});
  check('a reader cannot save', r.status === 403 && gh.head === headNow);

  const suggest = (tok, payload) => call('/suggest', {method: 'POST', headers: {Authorization: 'Bearer ' + tok, Origin: SITE,
                                         'Content-Type': 'application/json'}, body: JSON.stringify(payload)});
  r = await call('/suggestions', {headers: {Origin: SITE}});
  check('with no session there are no suggestions to read', r.status === 401);
  r = await suggest(await session('someone'), {kind: 'correction', text: 'x'});
  check('nor to write, for a session that was never a reader\'s', r.status === 403 && gh.issues.length === 0);
  r = await suggest(reader, {kind: 'complaint', text: 'x'});
  check('a suggestion of no known kind is refused', r.status === 400 && gh.issues.length === 0);
  r = await suggest(reader, {kind: 'addition', text: '   '});
  check('and one that says nothing', r.status === 400 && gh.issues.length === 0);
  r = await suggest(reader, {kind: 'addition', text: 'x'.repeat(4001)});
  check('and one too long to be a suggestion', r.status === 413 && gh.issues.length === 0);
  /* A body that does not say how long it is: the bytes are what is counted.
     It arrives as a stream, as a chunked upload does, with no header. */
  const streamed = (bytes) => new ReadableStream({start(c){
    const chunk = new TextEncoder().encode(' '.repeat(16384));
    for(let n = 0; n < bytes; n += chunk.length) c.enqueue(chunk);
    c.enqueue(new TextEncoder().encode(JSON.stringify({kind: 'addition', text: 'x'})));
    c.close();
  }});
  r = await call('/suggest', {method: 'POST', duplex: 'half', headers: {Authorization: 'Bearer ' + reader, Origin: SITE,
                 'Content-Type': 'application/json'}, body: streamed(200 * 1024)});
  check('a body past the limit is refused though no header said how long it was',
        r.status === 413 && gh.issues.length === 0, r.status);
  r = await call('/suggest', {method: 'POST', duplex: 'half', headers: {Authorization: 'Bearer ' + reader, Origin: SITE,
                 'Content-Type': 'application/json'}, body: streamed(0)});
  check('and one within it, streamed the same way, is read', r.status === 200 && gh.issues.length === 1, r.status);
  gh.issues.length = 0;

  const oddId = 'odd --> id <!-- with "quotes"';
  r = await suggest(reader, {kind: 'correction', text: 'The year is wrong.\n\nIt came out in 1986.', entry: oddId, label: 'Beast Wars:\n Uprising'});
  body = await r.json();
  const made = gh.issues[0];
  check('a suggestion becomes an issue written by the reader',
        r.status === 200 && !!made && made.user.login === 'a-reader' && made.title === 'Correction: Beast Wars: Uprising',
        r.status + ' ' + JSON.stringify(made && {t: made.title, u: made.user}));
  check('which reads on GitHub as the reader\'s words, the marker hidden after them',
        !!made && made.body.startsWith('The year is wrong.\n\nIt came out in 1986.\n\n<!-- ') && made.body.endsWith(' -->')
        && made.body.indexOf('-->') === made.body.length - 3, made && made.body);
  check('and the page is told what it made, entry and all, however odd the entry\'s id',
        body.suggestion && body.suggestion.entry === oddId && body.suggestion.kind === 'correction' && body.suggestion.mine === true
        && body.suggestion.text === 'The year is wrong.\n\nIt came out in 1986.', JSON.stringify(body));
  r = await suggest(reader, {kind: 'addition', text: 'There is a sequel.', title: '  A  sequel\n is missing '});
  body = await r.json();
  const titled = gh.issues[gh.issues.length - 1];
  check('a title of the reader\'s own heads the issue after its kind, one line, and comes back with it',
        !!titled && titled.title === 'Addition: A sequel is missing' && body.suggestion && body.suggestion.title === 'A sequel is missing',
        JSON.stringify({t: titled && titled.title, s: body.suggestion && body.suggestion.title}));
  check('and one with no title has none, the entry naming the issue as before',
        made.title === 'Correction: Beast Wars: Uprising' && w.readSuggestion(made).title === null);
  gh.issues.pop();
  await suggest(await session('TheOwner'), {kind: 'deletion', text: 'Drop it.'});
  // An issue about the code, and a pull request, are not suggestions.
  gh.issues.push({number: gh.issues.length + 1, state: 'open', title: 'A bug', body: 'The build fails.', user: {login: 'someone'}});
  gh.issues.push({number: gh.issues.length + 1, state: 'open', title: 'A PR', pull_request: {}, user: {login: 'someone'},
                  body: made.body});
  r = await call('/suggestions', auth(reader));
  body = await r.json();
  check('the list holds the suggestions and nothing else, each saying whose it is',
        r.status === 200 && body.suggestions.length === 2 && body.owner === false
        && body.suggestions.map(x => x.number + ':' + x.mine).join(',') === '2:false,1:true', JSON.stringify(body).slice(0, 300));

  const resolveIt = (tok, payload) => call('/resolve', {method: 'POST', headers: {Authorization: 'Bearer ' + tok, Origin: SITE,
                                           'Content-Type': 'application/json'}, body: JSON.stringify(payload)});
  r = await resolveIt(reader, {number: 1});
  check('a reader cannot close a suggestion, their own included', r.status === 403 && gh.issues[0].state === 'open');
  r = await resolveIt(s, {number: 3});
  check('the owner\'s page cannot close an issue that is not a suggestion', r.status === 400 && gh.issues[2].state === 'open');
  r = await resolveIt(s, {number: 1, reason: 'not_planned'});
  check('the owner closes a suggestion, saying why',
        r.status === 200 && gh.issues[0].state === 'closed' && gh.issues[0].state_reason === 'not_planned');
  r = await call('/suggestions', auth(s));
  body = await r.json();
  check('and it leaves the list', body.owner === true && body.suggestions.map(x => x.number).join() === '2');

  /* Anyone with a GitHub account can suggest, so one account is held to a
     few: ten waiting, five an hour, the owner exempt. */
  {
    const keep = gh.issues.slice();
    const old = new Date(Date.now() - 2 * 3600e3).toISOString();
    gh.issues.length = 0;
    const theirs = (state, at) => gh.issues.push({number: gh.issues.length + 1, state, title: 'Addition: x', created_at: at,
      body: w.suggestionBody('x', null, 'addition', false), user: {login: 'a-reader'}});
    for(let i = 0; i < 9; i++) theirs('open', old);
    gh.issues.push({number: gh.issues.length + 1, state: 'open', title: 'A bug', body: 'not a suggestion', user: {login: 'a-reader'}, created_at: old});
    r = await suggest(reader, {kind: 'addition', text: 'the tenth'});
    check('a reader with nine suggestions waiting may make a tenth (an issue about the code is not counted)', r.status === 200, r.status);
    const n = gh.issues.length;
    r = await suggest(reader, {kind: 'addition', text: 'the eleventh'});
    body = await r.json();
    check('but not an eleventh, and is told why', r.status === 429 && gh.issues.length === n && /waiting/.test(body.error), r.status + ' ' + JSON.stringify(body));
    r = await suggest(s, {kind: 'addition', text: 'the owner is not counted'});
    check('the owner is not held to it', r.status === 200 && gh.issues.length === n + 1, r.status);
    gh.issues.length = 0;
    const now = new Date().toISOString();
    for(let i = 0; i < 5; i++) theirs('closed', now);
    r = await suggest(reader, {kind: 'addition', text: 'a sixth in the hour'});
    body = await r.json();
    check('five in an hour, closed again or not, and the sixth waits', r.status === 429 && gh.issues.length === 5 && /hour/.test(body.error),
          r.status + ' ' + JSON.stringify(body));
    gh.issues.forEach(i => { i.created_at = old; });
    r = await suggest(reader, {kind: 'addition', text: 'later on'});
    check('and is taken once the hour has gone by', r.status === 200 && gh.issues.length === 6, r.status);
    gh.issues.length = 0; keep.forEach(i => gh.issues.push(i));
  }

  gh.issuesAllowed = false;
  r = await suggest(reader, {kind: 'addition', text: 'More, please.'});
  body = await r.json();
  check('an app without the Issues permission is named as the reason, not reported as a failure',
        r.status === 403 && /Issues permission/.test(body.error), r.status + ' ' + JSON.stringify(body));
  gh.issuesAllowed = true;

  /* A fault a reader's browser met. Written to the log, as the page's
     sendBeacon sends it: plain text, no session. */
  const logged = [];
  const consoleError = console.error;
  console.error = (...a) => logged.push(a.join(' '));
  const ghBefore = gh.refUpdates;
  const fault = {kind: 'error', message: 'x is not defined', file: SITE + '/app.0123456789abcdef.js',
                 line: 12, col: 34, stack: 'ReferenceError: x is not defined\n    at f', version: '0.15.0', ua: 'a browser',
                 session: 'Bearer good-session'};
  r = await call('/report', {method: 'POST', headers: {Origin: SITE, 'Content-Type': 'text/plain;charset=UTF-8'}, body: JSON.stringify(fault)});
  console.error = consoleError;
  const faultLine = logged.length === 1 ? JSON.parse(logged[0]) : null;
  check('a fault from the site is taken, and nothing is answered but that', r.status === 204 && (await r.text()) === '', r.status);
  check('it is written to the log as one line, with what went wrong and where',
        !!faultLine && faultLine.report === 'page fault' && faultLine.message === fault.message && faultLine.file === fault.file
        && faultLine.line === 12 && faultLine.col === 34 && faultLine.version === '0.15.0', logged.join('\n'));
  check('and only the report\'s own fields — nothing a sender adds rides along', !!faultLine && !('session' in faultLine), logged.join('\n'));
  check('and no one else is asked anything', gh.refUpdates === ghBefore);
  logged.length = 0;
  console.error = (...a) => logged.push(a.join(' '));
  r = await call('/report', {method: 'POST', headers: {Origin: 'https://evil.example'}, body: JSON.stringify(fault)});
  const fromElsewhere = r.status;
  r = await call('/report', {method: 'POST', body: JSON.stringify(fault)});
  const fromNowhere = r.status;
  r = await call('/report', {method: 'POST', headers: {Origin: SITE}, body: JSON.stringify({...fault, stack: 'x'.repeat(9000)})});
  const tooLarge = r.status;
  r = await call('/report', {method: 'POST', headers: {Origin: SITE}, body: JSON.stringify({kind: 'error', message: 'm'.repeat(5000), line: 'twelve'})});
  console.error = consoleError;
  check('a report from another site is refused', fromElsewhere === 403, fromElsewhere);
  check('and one that says no site at all', fromNowhere === 403, fromNowhere);
  check('a report past a few kilobytes is refused', tooLarge === 413, tooLarge);
  const cut = logged.length === 1 ? JSON.parse(logged[0]) : null;
  check('and what is written is cut to length, and a line that is not a number is none',
        r.status === 204 && !!cut && cut.message.length === 500 && cut.line === 0, logged.join('\n'));

  /* The owner's cloud drives (0.26.2). Google and Yandex, in memory:
     what they answer to the calls the service makes, and what was asked. */
  {
    const CENV = {...ENV, GOOGLE_CLIENT_ID: 'g-id', GOOGLE_CLIENT_SECRET: 'g-secret', GOOGLE_API_KEY: 'g-key',
                  YANDEX_CLIENT_ID: 'y-id', YANDEX_CLIENT_SECRET: 'y-secret'};
    /* A file is asked for from a page of the site, as a browser does; `bare`
       asks with no page behind it. */
    const ccall = (p, init) => {
      const headers = new Headers(init && init.headers);
      if(!(init && init.bare) && !headers.has('Origin') && !headers.has('Referer')) headers.set('Referer', SITE + '/');
      return svc.fetch(new Request(SVC + p, Object.assign({}, init, {headers})), CENV);
    };
    const asked = [];
    const drive = {
      root: [{id: 'fold1', name: 'Pictures', mimeType: 'application/vnd.google-apps.folder'},
             {id: 'pic1', name: 'Optimus.png', mimeType: 'image/png', thumbnailLink: 'https://lh3.googleusercontent.com/t=s220'},
             {id: 'doc1', name: 'Notes.pdf', mimeType: 'application/pdf'},
             {id: 'vid1', name: 'Clip.mp4', mimeType: 'video/mp4'},
             {id: 'svg1', name: 'Logo.svg', mimeType: 'image/svg+xml'}],
      shared: new Set()
    };
    const disk = {items: [{type: 'file', name: 'b.jpg', path: 'disk:/b.jpg', mime_type: 'image/jpeg'},
                          {type: 'dir', name: 'Folder', path: 'disk:/Folder'},
                          {type: 'file', name: 'a.txt', path: 'disk:/a.txt', mime_type: 'text/plain'}],
                  published: new Map()};
    let grants = 0, grantScope = null;
    const jsonRes = (b, st) => new Response(JSON.stringify(b), {status: st || 200, headers: {'Content-Type': 'application/json'}});
    const ghFetch = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
      const u = new URL(typeof input === 'string' ? input : input.url);
      const auth = (init && init.headers && (init.headers.Authorization || init.headers.authorization)) || '';
      if(u.host === 'oauth2.googleapis.com' || u.host === 'oauth.yandex.ru'){
        const f = new URLSearchParams(init.body);
        asked.push(u.host + ' ' + f.get('grant_type'));
        const pre = u.host === 'oauth.yandex.ru' ? 'y' : 'g';
        if(f.get('grant_type') === 'authorization_code' && f.get('code') === 'good')
          return jsonRes(Object.assign({access_token: pre + '-at-' + (++grants), expires_in: 3600, refresh_token: pre + '-rt'},
                                       grantScope ? {scope: grantScope} : {}));
        if(f.get('grant_type') === 'refresh_token' && f.get('refresh_token') === pre + '-rt')
          return jsonRes({access_token: pre + '-at-' + (++grants), expires_in: 3600});
        return jsonRes({error: 'invalid_grant'}, 400);
      }
      if(u.host === 'lh3.googleusercontent.com'){
        asked.push('gthumb ' + u.pathname + ' ' + auth);
        return /^Bearer g-at-/.test(auth) ? new Response('JPEG', {status: 200, headers: {'Content-Type': 'image/jpeg'}}) : new Response('no', {status: 403});
      }
      if(u.host === 'www.googleapis.com'){
        if(u.searchParams.get('alt') === 'media'){
          asked.push('media ' + u.pathname + ' ' + u.searchParams.get('key') + ' ' + ((init && init.headers && init.headers.Range) || ''));
          const id = u.pathname.split('/').pop();
          if(!drive.shared.has(id)) return new Response('no', {status: 404});
          return new Response('PNGBYTES', {status: 200, headers: {'Content-Type': id === 'pic1' ? 'image/png' : id === 'svg1' ? 'image/svg+xml' : 'text/html', 'Content-Length': '8'}});
        }
        if(!/^Bearer g-at-/.test(auth)) return jsonRes({}, 401);
        if(/\/permissions$/.test(u.pathname)){ drive.shared.add(u.pathname.split('/')[4]); asked.push('share ' + init.body); return jsonRes({id: 'anyone'}); }
        if(u.pathname === '/drive/v3/files'){ asked.push('list ' + u.searchParams.get('q')); return jsonRes({files: drive.root}); }
        if(u.pathname === '/drive/v3/about') return jsonRes({user: {displayName: 'The Owner', emailAddress: 'owner@gmail.example', photoLink: 'https://lh3.example/me'}});
        const f = drive.root.find(x => x.id === u.pathname.split('/').pop());
        return f ? jsonRes(f) : jsonRes({}, 404);
      }
      if(u.host === 'cloud-api.yandex.net'){
        if(u.pathname === '/v1/disk/public/resources/download'){
          const key = u.searchParams.get('public_key');
          return [...disk.published.values()].includes(key) ? jsonRes({href: 'https://downloader.disk.yandex.ru/x?k=' + key}) : jsonRes({}, 404);
        }
        if(u.pathname === '/v1/disk/public/resources'){
          const key = u.searchParams.get('public_key');
          const path = [...disk.published.entries()].find(([, k]) => k === key);
          const f = path && disk.items.find(x => x.path === path[0]);
          return f ? jsonRes({mime_type: f.mime_type}) : jsonRes({}, 404);
        }
        if(!/^OAuth y-at-/.test(auth)) return jsonRes({}, 401);
        if(u.pathname === '/v1/disk/') return jsonRes({user: {login: 'owner', display_name: 'Owner Y'}});
        const path = u.searchParams.get('path');
        if(path === 'disk:/' && u.searchParams.get('preview_size'))
          return jsonRes({_embedded: {items: disk.items.map(i => i.type === 'file' ? Object.assign({preview: 'https://downloader.disk.yandex.ru/preview/' + i.name}, i) : i)}});
        if(u.pathname === '/v1/disk/resources/publish'){ disk.published.set(path, 'pk-' + path); return jsonRes({href: 'x'}); }
        if(path === 'disk:/') return jsonRes({_embedded: {items: disk.items}});
        const f = disk.items.find(x => x.path === path);
        return f ? jsonRes(Object.assign({}, f, disk.published.has(path) ? {public_key: disk.published.get(path)} : {})) : jsonRes({}, 404);
      }
      // Dropbox: an RPC of POSTs, its errors a 409 with a body.
      if(u.host === 'api.dropboxapi.com' && u.pathname === '/oauth2/token'){
        const f = new URLSearchParams(init.body);
        asked.push('dropbox token ' + f.get('grant_type') + ' ' + f.get('client_id'));
        if(f.get('grant_type') === 'authorization_code' && f.get('code') === 'good')
          return jsonRes({access_token: 'd-at-' + (++grants), expires_in: 14400, refresh_token: 'd-rt'});
        return jsonRes({error: 'invalid_grant'}, 400);
      }
      if(u.host === 'api.dropboxapi.com'){
        if(!/^Bearer d-at-/.test(auth)) return jsonRes({}, 401);
        const a = init.body ? JSON.parse(init.body) : null;
        asked.push('dropbox ' + u.pathname + ' ' + (init.body || '(none)'));
        if(u.pathname === '/2/users/get_current_account')
          return init.body ? jsonRes({error: 'body'}, 400) : jsonRes({email: 'owner@dropbox.example', name: {display_name: 'Owner D'}});
        if(u.pathname === '/2/files/list_folder')
          return jsonRes({entries: [{'.tag': 'file', name: 'z.png', path_lower: '/z.png'}, {'.tag': 'folder', name: 'Art', path_lower: '/art'},
                                    {'.tag': 'file', name: 'notes.txt', path_lower: '/notes.txt'}, {'.tag': 'file', name: 'clip.mp4', path_lower: '/clip.mp4'}]});
        if(u.pathname === '/2/files/get_metadata')
          return a.path === '/z.png' ? jsonRes({'.tag': 'file', name: 'z.png'}) : jsonRes({'.tag': 'file', name: 'notes.txt'});
        // Shared once already: Dropbox says so, with the link it has.
        if(u.pathname === '/2/sharing/create_shared_link_with_settings')
          return jsonRes({error: {'.tag': 'shared_link_already_exists', shared_link_already_exists: {metadata: {url: 'https://www.dropbox.com/scl/fi/abc123/z.png?rlkey=k1&dl=0'}}}}, 409);
        return jsonRes({}, 404);
      }
      if(u.host === 'content.dropboxapi.com'){
        asked.push('dropbox thumb ' + auth + ' ' + init.headers['Dropbox-API-Arg']);
        return new Response('DTHUMB', {status: 200, headers: {'Content-Type': 'application/octet-stream'}});
      }
      if(u.host === 'www.dropbox.com'){
        asked.push('dropbox raw ' + u.search + ' ' + ((init && init.headers && init.headers.Range) || ''));
        return new Response('DBYTES', {status: 200, headers: {'Content-Type': 'application/octet-stream', 'Content-Length': '6'}});
      }
      /* Yandex's download address answers as a download does, whatever
         the file is. */
      if(u.host === 'downloader.disk.yandex.ru' && /^\/preview\//.test(u.pathname)){
        asked.push('preview ' + auth);
        return new Response('THUMB', {status: 200, headers: {'Content-Type': 'image/jpeg'}});
      }
      if(u.host === 'downloader.disk.yandex.ru'){
        asked.push('download ' + ((init && init.headers && init.headers.Range) || ''));
        return new Response('JPGBYTES', {status: 200, headers: {'Content-Type': 'application/octet-stream', 'Content-Length': '8',
                                                                'Content-Disposition': 'attachment', 'X-Content-Type-Options': 'nosniff'}});
      }
      return ghFetch(input, init);
    };
    const own = await session('TheOwner');
    const post = (p, tok, b) => ccall(p, {method: 'POST', headers: {Authorization: 'Bearer ' + tok, Origin: SITE, 'Content-Type': 'application/json'},
                                          body: JSON.stringify(b || {})});

    r = await call('/me', auth(own));
    body = await r.json();
    check('a service with no drive set up offers none', body.clouds && body.clouds.ready.length === 0, JSON.stringify(body.clouds));
    r = await ccall('/me', auth(own));
    body = await r.json();
    check('one set up for both offers both, connected to neither yet',
          body.clouds && body.clouds.ready.join() === 'gdrive,yadisk' && body.clouds.connected.length === 0, JSON.stringify(body.clouds));
    r = await call('/cloud/gdrive/ticket', {method: 'POST', headers: {Authorization: 'Bearer ' + own, Origin: SITE}});
    check('a drive that is not set up cannot be connected', r.status === 503);
    r = await ccall('/cloud/gdrive/ticket', {method: 'POST', headers: {Origin: SITE}});
    check('connecting a drive needs the owner\'s session', r.status === 401);
    r = await post('/cloud/gdrive/ticket', await session('someone'));
    check('…and not anyone\'s', r.status === 403);

    const connect = async (name, code) => {
      const t = (await (await post('/cloud/' + name + '/ticket', own)).json()).ticket;
      const go = await ccall('/cloud/' + name + '/connect?ticket=' + encodeURIComponent(t));
      const to = go.status === 302 ? new URL(go.headers.get('Location')) : null;
      const back = await ccall('/cloud/' + name + '/back?code=' + code + '&state=' + encodeURIComponent(to ? to.searchParams.get('state') : ''));
      const html = await back.text();
      const m = /"grant":"([^"]+)"/.exec(html);
      return {to, back, html, grant: m && m[1]};
    };
    const g = await connect('gdrive', 'good');
    check('the popup goes to Google\'s consent, asking for the drive, offline, and back to this service',
          !!g.to && g.to.host === 'accounts.google.com' && g.to.searchParams.get('scope') === 'https://www.googleapis.com/auth/drive' &&
          g.to.searchParams.get('access_type') === 'offline' && g.to.searchParams.get('redirect_uri') === SVC + '/cloud/gdrive/back',
          g.to && g.to.toString());
    check('…and comes back with a grant handed only to the site',
          g.back.status === 200 && !!g.grant && g.html.includes(`, "${SITE}")`) && /frame-ancestors 'none'/.test(g.back.headers.get('Content-Security-Policy') || ''),
          g.html.slice(0, 200));
    const forged = await ccall('/cloud/gdrive/back?code=good&state=forged');
    check('a forged return is refused', forged.status === 400);
    r = await post('/cloud/gdrive/attach', await session('TheOwner'), {grant: 'nonsense'});
    check('a grant that is not one is refused', r.status === 400);
    r = await post('/cloud/gdrive/attach', own, {grant: g.grant});
    body = await r.json();
    const withDrive = body.session ? await w.unseal(ENV, 'session', body.session) : null;
    check('attached, the grant goes into the owner\'s session, beside GitHub\'s',
          r.status === 200 && !!withDrive && withDrive.gh === 'tok-owner' && /^g-at-/.test(withDrive.clouds.gdrive.at) && withDrive.clouds.gdrive.rt === 'g-rt',
          JSON.stringify(body).slice(0, 200));
    /* Whose drive it is, and the drives kept for the next sign-in. */
    check('…with whose drive it is, as the drive says, to show the owner',
          body.accounts && body.accounts.gdrive && body.accounts.gdrive.email === 'owner@gmail.example' &&
          body.accounts.gdrive.name === 'The Owner' && body.accounts.gdrive.photo === 'https://lh3.example/me', JSON.stringify(body.accounts));
    const keep = body.keep;
    check('…and the drives sealed for the page to keep, with no token readable in them',
          typeof keep === 'string' && !/g-rt|g-at-/.test(keep) && !!(await w.unseal(ENV, 'cloud-keep', keep)), String(keep).slice(0, 40));
    r = await ccall('/me', auth(own));
    body = await r.json();
    r = await post('/cloud/restore', body.session || own, {keep});
    body = await r.json();
    const back = body.session ? await w.unseal(ENV, 'session', body.session) : null;
    check('a new GitHub session given what was kept has the drives back, renewed, with no window',
          r.status === 200 && (body.restored || []).join() === 'gdrive' && !!back && /^g-at-\d/.test(back.clouds.gdrive.at) &&
          back.clouds.gdrive.who && back.clouds.gdrive.who.email === 'owner@gmail.example', JSON.stringify(body).slice(0, 200));
    r = await post('/cloud/restore', await session('someone'), {keep});
    check('…which another login is not given', r.status === 403 || r.status === 400, r.status);
    const deadKeep = await w.seal(ENV, 'cloud-keep', {login: 'TheOwner', clouds: {gdrive: {rt: 'revoked'}}, exp: Date.now() + 86400000});
    r = await post('/cloud/restore', own, {keep: deadKeep});
    body = await r.json();
    check('…and a drive that will not renew is named as lost, not brought back',
          r.status === 200 && (body.lost || []).join() === 'gdrive' && !(body.connected || []).includes('gdrive'), JSON.stringify(body).slice(0, 160));
    const gauth = new URL((await connect('gdrive', 'good')).to);
    check('connecting Google takes the browser\'s account without asking which, and still comes back renewable',
          gauth.searchParams.get('prompt') === 'consent' && gauth.searchParams.get('access_type') === 'offline', gauth.searchParams.get('prompt'));
    let tok = withDrive ? await w.seal(ENV, 'session', withDrive) : own;
    r = await post('/cloud/gdrive/list', tok, {});
    body = await r.json();
    check('a folder of the drive lists its folders, pictures and clips, and nothing else',
          r.status === 200 && body.items.map(i => i.kind + ':' + i.name).join() === 'folder:Pictures,image:Optimus.png,video:Clip.mp4',
          JSON.stringify(body));
    { /* Google's preview, asked for with the drive's token (without it
         some cells stayed empty), at an address here the page may read to keep. */
      const th = (body.items.find(i => i.id === 'pic1') || {}).thumb || '';
      const tr = await ccall(th.slice(SVC.length), {headers: {Origin: SITE}});
      const tbody = await tr.text();
      check('a Google preview is named by an address here, fetched with the drive\'s token, larger, and readable by the site alone',
            th.startsWith(SVC + '/cloud/gdrive/thumb?t=') && !/g-at-/.test(th) && tr.status === 200 && tbody === 'JPEG' &&
            tr.headers.get('Access-Control-Allow-Origin') === SITE && asked.some(a => /^gthumb \/t=s400 Bearer g-at-/.test(a)),
            JSON.stringify([th.slice(0, 60), tr.status, tr.headers.get('Access-Control-Allow-Origin'), asked.slice(-2)]));
      const other = await ccall(th.slice(SVC.length), {headers: {Origin: 'https://elsewhere.example'}});
      check('…and another site is not let read it', !other.headers.get('Access-Control-Allow-Origin'));
    }
    r = await post('/cloud/gdrive/list', tok, {folder: "x' or '1'='1"});
    check('…and a folder that is not an id is the drive\'s top, not a question put to Google',
          r.status === 200 && /^list 'root' in parents/.test(asked.filter(a => /^list/.test(a)).pop()), asked.slice(-1)[0]);
    r = await ccall('/cloud/gdrive/file/pic1');
    check('a file not shared by link is not shown by its address', r.status === 404);
    r = await post('/cloud/gdrive/pick', tok, {id: 'doc1'});
    check('a file that is no picture or clip cannot be picked', r.status === 400 && !drive.shared.has('doc1'));
    r = await post('/cloud/gdrive/pick', tok, {id: 'pic1'});
    body = await r.json();
    check('a picture picked is shared by link, and named by its address on this service',
          r.status === 200 && drive.shared.has('pic1') && body.src.indexOf(SVC + '/cloud/gdrive/file/pic1?mark=') === 0 && body.kind === 'image' &&
          asked.includes('share {"role":"reader","type":"anyone"}'), JSON.stringify(body));
    const picSrc = body.src.slice(SVC.length);
    r = await ccall('/cloud/gdrive/file/pic1');
    check('…which without the mark its address was given is nothing, so the service lends itself to no file it was not asked to show',
          r.status === 404 && !asked.some(a => /^media \/drive\/v3\/files\/pic1/.test(a)), r.status);
    r = await ccall(picSrc.replace(/mark=./, m => 'mark=' + (m.slice(-1) === 'A' ? 'B' : 'A')));
    check('…and nor is it with a mark that is not this service\'s', r.status === 404, r.status);
    r = await ccall('/cloud/gdrive/file/doc1?mark=' + new URL(SVC + picSrc).searchParams.get('mark'));
    check('…nor with another file\'s mark', r.status === 404, r.status);
    r = await ccall(picSrc, {headers: {Range: 'bytes=0-3'}});
    check('…which anyone\'s browser is answered at, with the file, read with the service\'s key, the range passed on',
          r.status === 200 && (await r.text()) === 'PNGBYTES' && r.headers.get('Content-Type') === 'image/png' &&
          r.headers.get('Access-Control-Allow-Origin') === '*' && asked.includes('media /drive/v3/files/pic1 g-key bytes=0-3'),
          asked.filter(a => /^media/.test(a)).join(' | '));
    drive.shared.add('doc1');
    r = await ccall('/cloud/gdrive/file/doc1?mark=' + await w.fileMark(ENV, 'gdrive', 'doc1'));
    check('…and only a picture or a clip: a page shared by link is not passed on', r.status === 404);
    /* An SVG is an image to Google, and a page that runs at its own
       address: from this service's, it would run as the service. */
    drive.shared.add('svg1');
    r = await ccall('/cloud/gdrive/file/svg1?mark=' + await w.fileMark(ENV, 'gdrive', 'svg1'));
    check('…and never an SVG, which Google calls a picture', r.status === 404, r.status);
    r = await post('/cloud/gdrive/pick', tok, {id: 'svg1'});
    check('…nor can one be picked', r.status === 400, r.status);
    r = await ccall(picSrc);
    check('…and what is passed on is sandboxed, so nothing in it could run as the service',
          /(^|;)\s*sandbox\s*(;|$)/.test(r.headers.get('Content-Security-Policy') || '') && /default-src 'none'/.test(r.headers.get('Content-Security-Policy')),
          r.headers.get('Content-Security-Policy'));
    /* The drive's token runs out within the hour; the session carries what
       renews it. */
    const stale = await w.seal(ENV, 'session', Object.assign({}, withDrive, {clouds: {gdrive: {at: 'g-at-old', atExp: Date.now() - 1000, rt: 'g-rt'}}}));
    r = await post('/cloud/gdrive/list', stale, {});
    body = await r.json();
    const fresh = body.session ? await w.unseal(ENV, 'session', body.session) : null;
    check('a drive\'s token that ran out is renewed, and the session that holds the new one handed back',
          r.status === 200 && !!fresh && /^g-at-\d/.test(fresh.clouds.gdrive.at) && fresh.clouds.gdrive.rt === 'g-rt', JSON.stringify(fresh && fresh.clouds));
    const dead = await w.seal(ENV, 'session', Object.assign({}, withDrive, {clouds: {gdrive: {at: 'x', atExp: 0, rt: 'revoked'}}}));
    r = await post('/cloud/gdrive/list', dead, {});
    body = await r.json();
    const dropped = body.session ? await w.unseal(ENV, 'session', body.session) : null;
    check('…and one the drive will not renew is let go, and the owner asked to connect again',
          r.status === 409 && /connect it again/.test(body.error) && !!dropped && !dropped.clouds.gdrive && dropped.gh === 'tok-owner', JSON.stringify(body).slice(0, 160));
    /* GitHub's renewal keeps the drives. */
    const both = await w.seal(ENV, 'session', {login: 'TheOwner', gh: 'tok-lapsed', ghExp: Date.now() - 1000, rt: [...gh.refresh][0],
                                               exp: Date.now() + 86400000, clouds: withDrive.clouds});
    r = await ccall('/me', auth(both));
    body = await r.json();
    const kept = body.session ? await w.unseal(ENV, 'session', body.session) : null;
    check('a session renewed by GitHub keeps the drives connected to it',
          r.status === 200 && !!kept && kept.clouds && !!kept.clouds.gdrive && body.clouds.connected.join() === 'gdrive', JSON.stringify(body.clouds));

    const y = await connect('yadisk', 'good');
    check('Yandex Disk connects the same way, through its own consent',
          !!y.to && y.to.host === 'oauth.yandex.ru' && y.to.searchParams.get('redirect_uri') === SVC + '/cloud/yadisk/back' && !!y.grant);
    r = await post('/cloud/yadisk/attach', tok, {grant: y.grant});
    body = await r.json();
    tok = body.session;
    check('…and joins the drive already connected', r.status === 200 && body.connected.join() === 'gdrive,yadisk', JSON.stringify(body));
    r = await post('/cloud/yadisk/list', tok, {});
    body = await r.json();
    check('a Yandex folder lists its folders first, then its pictures and clips',
          r.status === 200 && body.items.map(i => i.kind + ':' + i.name).join() === 'folder:Folder,image:b.jpg', JSON.stringify(body));
    /* A Yandex preview needs the owner's token, which an <img> cannot
       send: each is an address on the service with the token
       sealed in it. */
    const thumb = (body.items.find(i => i.kind === 'image') || {}).thumb || '';
    check('…each picture with a preview at the service\'s address, the token not readable in it',
          thumb.indexOf(SVC + '/cloud/yadisk/thumb?t=') === 0 && !/y-at-/.test(thumb), thumb.slice(0, 80));
    r = await ccall(thumb.slice(SVC.length));
    check('…which answers with the preview, asked of Yandex with the owner\'s token',
          r.status === 200 && r.headers.get('Content-Type') === 'image/jpeg' && await r.text() === 'THUMB' && asked.some(a => /^preview OAuth y-at-/.test(a)), r.status);
    r = await ccall('/cloud/yadisk/thumb?t=forged');
    check('…and a forged one is nothing', r.status === 404);
    r = await post('/cloud/yadisk/pick', tok, {id: 'disk:/b.jpg'});
    body = await r.json();
    check('a Yandex file picked is published, and named by its public key',
          r.status === 200 && disk.published.get('disk:/b.jpg') === 'pk-disk:/b.jpg' &&
          body.src.indexOf(SVC + '/cloud/yadisk/file?key=' + encodeURIComponent('pk-disk:/b.jpg') + '&mark=') === 0, JSON.stringify(body));
    r = await ccall('/cloud/yadisk/file?key=' + encodeURIComponent('pk-disk:/b.jpg'));
    check('…which without its mark is nothing', r.status === 404, r.status);
    r = await ccall(body.src.slice(SVC.length));
    /* Passed on, with the file's own type: Yandex's download address says
       octet-stream, which a browser would not draw. */
    check('…and its address answers with the file, as the picture it is', r.status === 200 &&
          r.headers.get('Content-Type') === 'image/jpeg' && await r.text() === 'JPGBYTES' && !r.headers.get('Location'),
          r.status + ' ' + r.headers.get('Content-Type'));
    r = await ccall(body.src.slice(SVC.length), {headers: {Range: 'bytes=0-3'}});
    check('…passing on the range a video asks for', asked.includes('download bytes=0-3'), asked.filter(a => /^download/.test(a)).join());
    r = await ccall('/cloud/yadisk/file?key=nothing-published&mark=' + await w.fileMark(ENV, 'yadisk', 'nothing-published'));
    check('…while a key Yandex does not know is nothing', r.status === 404);
    r = await post('/cloud/yadisk/forget', tok);
    body = await r.json();
    check('a drive let go is out of the session', r.status === 200 && body.connected.join() === 'gdrive' &&
          !(await w.unseal(ENV, 'session', body.session)).clouds.yadisk);

    /* Dropbox, connected and picked from as
       Yandex Disk is, and its files answered from their public link. */
    {
      const DENV = {...CENV, DROPBOX_APP_KEY: 'd-key', DROPBOX_APP_SECRET: 'd-secret'};
      const dcall = (p, init) => {
        const headers = new Headers(init && init.headers);
        if(!headers.has('Origin') && !headers.has('Referer')) headers.set('Referer', SITE + '/');
        return svc.fetch(new Request(SVC + p, Object.assign({}, init, {headers})), DENV);
      };
      const dpost = (p, t, b) => dcall(p, {method: 'POST', headers: {Authorization: 'Bearer ' + t, Origin: SITE, 'Content-Type': 'application/json'},
                                           body: JSON.stringify(b || {})});
      r = await dcall('/me', auth(tok));
      body = await r.json();
      check('Dropbox is offered once its key and secret are set', body.clouds && body.clouds.ready.join() === 'gdrive,yadisk,dropbox', JSON.stringify(body.clouds));
      const t = (await (await dpost('/cloud/dropbox/ticket', tok)).json()).ticket;
      const go = await dcall('/cloud/dropbox/connect?ticket=' + encodeURIComponent(t));
      const to = go.status === 302 ? new URL(go.headers.get('Location')) : null;
      check('…its popup goes to Dropbox\'s consent, offline, and back to this service',
            !!to && to.host === 'www.dropbox.com' && to.searchParams.get('client_id') === 'd-key' &&
            to.searchParams.get('token_access_type') === 'offline' && to.searchParams.get('redirect_uri') === SVC + '/cloud/dropbox/back', to && to.toString());
      const back = await dcall('/cloud/dropbox/back?code=good&state=' + encodeURIComponent(to ? to.searchParams.get('state') : ''));
      const m = /"grant":"([^"]+)"/.exec(await back.text());
      r = await dpost('/cloud/dropbox/attach', tok, {grant: m && m[1]});
      body = await r.json();
      const dtok = body.session;
      check('…and attached, with whose Dropbox it is (asked with no body, as Dropbox wants)',
            r.status === 200 && body.connected.includes('dropbox') && body.accounts.dropbox && body.accounts.dropbox.name === 'Owner D', JSON.stringify(body).slice(0, 300));
      r = await dpost('/cloud/dropbox/list', dtok, {});
      body = await r.json();
      check('a Dropbox folder lists its folders first, then its pictures and clips',
            r.status === 200 && body.items.map(i => i.kind + ':' + i.name).join() === 'folder:Art,video:clip.mp4,image:z.png', JSON.stringify(body));
      const dthumb = (body.items.find(i => i.kind === 'image') || {}).thumb || '';
      check('…a picture\'s thumbnail at the service\'s address, the token not readable in it',
            dthumb.indexOf(SVC + '/cloud/dropbox/thumb?t=') === 0 && !/d-at-/.test(dthumb), dthumb.slice(0, 80));
      r = await dcall(dthumb.slice(SVC.length));
      check('…which answers with the thumbnail, asked of Dropbox with the owner\'s token',
            r.status === 200 && r.headers.get('Content-Type') === 'image/jpeg' && await r.text() === 'DTHUMB' &&
            asked.some(a => /^dropbox thumb Bearer d-at-.*"\/z\.png"/.test(a)), r.status);
      r = await dpost('/cloud/dropbox/pick', dtok, {id: '/notes.txt'});
      check('only a picture or a clip of Dropbox can be picked', r.status === 400);
      r = await dpost('/cloud/dropbox/pick', dtok, {id: '/z.png'});
      body = await r.json();
      check('a Dropbox file picked takes the link it already has, and is named by it',
            r.status === 200 && body.kind === 'image' && body.mime === 'image/png' &&
            body.src.indexOf(SVC + '/cloud/dropbox/file?link=' + encodeURIComponent('https://www.dropbox.com/scl/fi/abc123/z.png?rlkey=k1&dl=0') + '&mark=') === 0, JSON.stringify(body));
      r = await dcall('/cloud/dropbox/file?link=' + encodeURIComponent('https://www.dropbox.com/scl/fi/abc123/z.png?rlkey=k1&dl=0'));
      check('…which without its mark is nothing', r.status === 404);
      r = await dcall(body.src.slice(SVC.length), {headers: {Range: 'bytes=0-2'}});
      check('…and its address answers with the file as the picture it is, from the raw link, the range passed on',
            r.status === 200 && r.headers.get('Content-Type') === 'image/png' && await r.text() === 'DBYTES' &&
            asked.includes('dropbox raw ?rlkey=k1&raw=1 bytes=0-2'), asked.filter(a => /raw/.test(a)).join());
      const evil = 'https://evil.example/z.png';
      r = await dcall('/cloud/dropbox/file?link=' + encodeURIComponent(evil) + '&mark=' + await w.fileMark(ENV, 'dropbox', evil));
      check('…and a link anywhere but Dropbox is nothing, mark or no mark', r.status === 404);
    }

    /* Google's Picker (0.27.1): with its key and the project's number set,
       Google Drive is connected for drive.file — the files picked — and the
       owner picks in Google's window, which is this service's page. */
    const PENV = {...CENV, GOOGLE_PICKER_KEY: 'p-key', GOOGLE_APP_ID: '4242', GOOGLE_WINDOW: 'picker'};
    const pcall = (p, init) => svc.fetch(new Request(SVC + p, init), PENV);
    const ppost = (p, tok, b, origin) => pcall(p, {method: 'POST', headers: {Authorization: 'Bearer ' + tok, Origin: origin || SITE,
                                                   'Content-Type': 'application/json'}, body: JSON.stringify(b || {})});
    body = await (await ccall('/me', auth(own))).json();
    check('without the Picker\'s keys Google Drive offers no Picker (MEGA has its own)', !(body.clouds.picker || []).includes('gdrive'), JSON.stringify(body.clouds));
    {
      /* The owner chose this service's own window over Google's:
         the Picker's keys alone no longer open it. */
      const KENV = {...CENV, GOOGLE_PICKER_KEY: 'p-key', GOOGLE_APP_ID: '4242'};
      const kb = await (await svc.fetch(new Request(SVC + '/me', auth(own)), KENV)).json();
      check('…nor with its keys but not asked for (GOOGLE_WINDOW), the drive being looked through here',
            !(kb.clouds.picker || []).includes('gdrive'), JSON.stringify(kb.clouds));
    }
    body = await (await pcall('/me', auth(own))).json();
    check('with them, /me says Google Drive is picked in Google\'s window', (body.clouds.picker || []).includes('gdrive'), JSON.stringify(body.clouds));
    r = await post('/cloud/gdrive/picker-ticket', own);
    check('without them there is no Picker to open', r.status === 404);
    const pt = (await (await ppost('/cloud/gdrive/ticket', own)).json()).ticket;
    const pgo = await pcall('/cloud/gdrive/connect?ticket=' + encodeURIComponent(pt));
    const pto = pgo.status === 302 ? new URL(pgo.headers.get('Location')) : null;
    check('with them, connecting asks Google for drive.file, not the drive',
          !!pto && pto.searchParams.get('scope') === 'https://www.googleapis.com/auth/drive.file', pto && pto.toString());
    grantScope = 'https://www.googleapis.com/auth/drive.file';
    const pback = await (await pcall('/cloud/gdrive/back?code=good&state=' + encodeURIComponent(pto.searchParams.get('state')))).text();
    grantScope = null;
    const pgrant = /"grant":"([^"]+)"/.exec(pback)[1];
    body = await (await ppost('/cloud/gdrive/attach', own, {grant: pgrant})).json();
    const small = body.session;
    {
      r = await svc.fetch(new Request(SVC + '/cloud/gdrive/list', {method: 'POST', headers: {Authorization: 'Bearer ' + small, Origin: SITE,
                          'Content-Type': 'application/json'}, body: '{}'}), CENV);
      const lb = await r.json();
      check('a drive connected for the Picker, looked through here, is let go and asked for again for the whole drive',
            r.status === 409 && /whole drive/.test(lb.error) && !(await w.unseal(ENV, 'session', lb.session)).clouds.gdrive, JSON.stringify(lb).slice(0, 160));
    }
    check('the grant keeps what Google said it reaches',
          (await w.unseal(ENV, 'session', small)).clouds.gdrive.sc === 'https://www.googleapis.com/auth/drive.file');
    r = await ppost('/cloud/gdrive/picker-ticket', small, {}, 'https://elsewhere.example');
    check('a Picker is opened only for the chart\'s own site', r.status === 403);
    r = await ppost('/cloud/gdrive/picker-ticket', await session('someone'));
    check('…and only for the owner', r.status === 403);
    r = await ppost('/cloud/gdrive/picker-ticket', tok);
    body = await r.json();
    const wasWhole = tok;
    check('a drive connected for the whole drive is let go and asked for again, its token never put in a window',
          r.status === 409 && /connect it again/.test(body.error) && !(await w.unseal(ENV, 'session', body.session)).clouds.gdrive,
          JSON.stringify(body).slice(0, 160));
    r = await ppost('/cloud/gdrive/picker-ticket', small);
    body = await r.json();
    check('a drive.file grant gets a ticket for the Picker', r.status === 200 && typeof body.ticket === 'string' && !/g-at-/.test(body.ticket));
    const pick = await pcall('/cloud/gdrive/picker?ticket=' + encodeURIComponent(body.ticket));
    const pickHtml = await pick.text();
    const pickPolicy = pick.headers.get('Content-Security-Policy') || '';
    /* Over the chart, in a frame: the site may frame it, and only
       the site. */
    check('the Picker\'s window lets in Google and nothing else, and only the site may frame it',
          pick.status === 200 && /script-src [^;]*https:\/\/apis\.google\.com/.test(pickPolicy) &&
          new RegExp('frame-ancestors ' + SITE.replace(/[.]/g, '\\.') + '$').test(pickPolicy) &&
          !/script-src[^;]*\*/.test(pickPolicy), pickPolicy);
    check('…and in a frame it answers its parent, naming the site\'s origin to Google',
          /window\.parent/.test(pickHtml) && /setOrigin\(conf\.origin\)/.test(pickHtml) && /closed: true/.test(pickHtml));
    check('…and answers only the site the ticket was asked from, with what was picked',
          pickHtml.includes(`"origin":"${SITE}"`) && pickHtml.includes('"key":"p-key"') && pickHtml.includes('"app":"4242"') &&
          /postMessage\(\{rizomaticaPicked/.test(pickHtml));
    check('the Picker\'s window names its origin to Google, and only its origin',
          pick.headers.get('Referrer-Policy') === 'strict-origin', pick.headers.get('Referrer-Policy'));
    /* An inline handler looks a bare name up on the element and the document
       first: a callback called `open` there is document.open, which threw
       "Illegal invocation" on the owner's first try (04.12.2026). */
    check('the Picker\'s loader calls a name no document has',
          /callback: openPicker\b/.test(pickHtml) && /function openPicker\(/.test(pickHtml) &&
          !/callback: (open|write|close|clear)\b/.test(pickHtml));
    const badPick = await pcall('/cloud/gdrive/picker?ticket=' + encodeURIComponent(wasWhole));
    const badHtml = await badPick.text();
    check('a session is not a ticket for the Picker, and its window says so without a token',
          badPick.status === 400 && !/g-at-|"token"/.test(badHtml));
    r = await ccall('/cloud/gdrive/picker?ticket=' + encodeURIComponent(body.ticket));
    check('…nor is there a Picker\'s window once its keys are gone', r.status === 404);

    /* MEGA, by a file's public link: MEGA is asked for the file
       and the service decrypts it with the key the link carries. Made
       here as MEGA makes it: the name AES-CBC with no padding, the bytes
       AES-CTR, both with the key folded from the link's 256 bits. */
    const megaK = crypto.getRandomValues(new Uint8Array(32));
    const megaAes = megaK.slice(0, 16).map((b, i) => b ^ megaK[i + 16]);
    const megaCtr = new Uint8Array(16); megaCtr.set(megaK.subarray(16, 24));
    const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const megaSeal = async name => {
      const raw = new TextEncoder().encode('MEGA' + JSON.stringify({n: name}));
      const padded = new Uint8Array(Math.ceil(raw.length / 16) * 16); padded.set(raw);
      const ck = await crypto.subtle.importKey('raw', megaAes, 'AES-CBC', false, ['encrypt']);
      return b64u(new Uint8Array(await crypto.subtle.encrypt({name: 'AES-CBC', iv: new Uint8Array(16)}, ck, padded)).subarray(0, padded.length));
    };
    const ctrKey = await crypto.subtle.importKey('raw', megaAes, 'AES-CTR', false, ['encrypt']);
    const megaBytes = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-CTR', counter: megaCtr, length: 64}, ctrKey, new TextEncoder().encode('MEGA-PNG-BYTES')));
    const clipPlain = new TextEncoder().encode(Array.from({length: 100}, (_, i) => String.fromCharCode(33 + i % 90)).join(''));
    const clipBytes = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-CTR', counter: megaCtr, length: 64}, ctrKey, clipPlain));
    // Past what one answer may decrypt (MEGA_PART, MEGA_WHOLE): 5 MB of clip and of picture.
    const bigClip = new Uint8Array(5 * 1024 * 1024), bigPic = bigClip;
    const megaFiles = {AbCdEfGh: await megaSeal('Megatron.png'), NoPictur: await megaSeal('notes.txt'), ClipClip: await megaSeal('Clip.mp4'),
                       BigClip0: await megaSeal('Long.mp4'), BigPic00: await megaSeal('Huge.png')};
    const megaBodies = {AbCdEfGh: megaBytes, ClipClip: clipBytes, BigClip0: bigClip, BigPic00: bigPic};
    const megaParts = [];
    const megaWas = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
      const u = new URL(typeof input === 'string' ? input : input.url);
      if(u.host === 'g.api.mega.co.nz'){
        const [q] = JSON.parse(init.body);
        return megaFiles[q.p] ? jsonRes([{s: (megaBodies[q.p] || megaBytes).length, at: megaFiles[q.p], g: 'https://gfs.mega.example/dl/' + q.p}]) : jsonRes([-9]);
      }
      if(u.host === 'gfs.mega.example'){
        // As MEGA does: the bytes wanted as a last segment, both ends in.
        const [, id, a, b] = /^\/dl\/([^/]+)(?:\/(\d+)-(\d+))?$/.exec(u.pathname) || [];
        const all = megaBodies[id] || megaBytes;
        megaParts.push(a === undefined ? 'whole' : a + '-' + b);
        // Sent in pieces that do not fall on a block's edge, as a network does.
        const bytes = a === undefined ? all : all.slice(Number(a), Number(b) + 1);
        const body = new ReadableStream({start(c){ const step = bytes.length > 4096 ? 65539 : 7; for(let i = 0; i < bytes.length; i += step) c.enqueue(bytes.slice(i, i + step)); c.close(); }});
        return new Response(body, {status: 200, headers: {'Content-Type': 'application/octet-stream'}});
      }
      return megaWas(input, init);
    };
    const megaLinkOf = id => `https://mega.nz/file/${id}#${b64u(megaK)}`;
    r = await post('/cloud/mega/link', own, {link: megaLinkOf('AbCdEfGh')});
    body = await r.json();
    check('a MEGA file\'s public link gives its name, and an address on this service carrying the link\'s key under the service\'s mark',
          r.status === 200 && body.name === 'Megatron.png' && body.kind === 'image' &&
          body.src.indexOf(SVC + '/cloud/mega/file?id=AbCdEfGh&key=') === 0 && /&mark=/.test(body.src), JSON.stringify(body));
    const megaSrc = body.src.slice(SVC.length);
    r = await ccall(megaSrc);
    check('…which answers anyone with the file, decrypted, as the picture it is',
          r.status === 200 && r.headers.get('Content-Type') === 'image/png' && await r.text() === 'MEGA-PNG-BYTES', r.status);
    r = await ccall(megaSrc.replace(/&mark=.*$/, ''));
    check('…and without its mark is nothing', r.status === 404);
    /* A clip in parts: CTR decrypts from any block, so a Range is
       answered with that part alone — Safari plays nothing that will not
       answer bytes=0-1, and nothing can be sought in a clip sent whole. */
    r = await post('/cloud/mega/link', own, {link: megaLinkOf('ClipClip')});
    body = await r.json();
    const clipSrc = body.src.slice(SVC.length);
    const clipText = new TextDecoder().decode(clipPlain);
    r = await ccall(clipSrc);
    check('a MEGA clip is answered whole, decrypted, and says it can be asked for in parts',
          r.status === 200 && r.headers.get('Accept-Ranges') === 'bytes' && r.headers.get('Content-Length') === '100' &&
          await r.text() === clipText, r.status);
    const ranged = async (h) => { megaParts.length = 0; const x = await ccall(clipSrc, {headers: {Range: h}}); return [x, await x.text()]; };
    let [rr, rt] = await ranged('bytes=0-1');
    check('…and Safari\'s first question, bytes=0-1, gets those two bytes as a part',
          rr.status === 206 && rt === clipText.slice(0, 2) && rr.headers.get('Content-Range') === 'bytes 0-1/100' &&
          rr.headers.get('Content-Length') === '2', rr.status + ' ' + rt);
    [rr, rt] = await ranged('bytes=37-70');
    check('…and a part from inside a block is decrypted from the block it starts in, MEGA being asked for that much alone',
          rr.status === 206 && rt === clipText.slice(37, 71) && rr.headers.get('Content-Range') === 'bytes 37-70/100' &&
          megaParts.join() === '32-70', megaParts.join() + ' ' + rt);
    [rr, rt] = await ranged('bytes=-10');
    check('…and the last bytes, asked for by count', rr.status === 206 && rt === clipText.slice(90) &&
          rr.headers.get('Content-Range') === 'bytes 90-99/100', rr.status + ' ' + rt);
    [rr, rt] = await ranged('bytes=95-');
    check('…and to the end from a place', rr.status === 206 && rt === clipText.slice(95), rt);
    [rr] = await ranged('bytes=100-');
    check('…and a part past the end is refused as such', rr.status === 416 && rr.headers.get('Content-Range') === 'bytes */100', rr.status);
    /* What one answer decrypts is bounded, for a free plan's 10 ms of
       CPU: a long clip is answered 2 MB at a time. */
    r = await post('/cloud/mega/link', own, {link: megaLinkOf('BigClip0')});
    const longSrc = (await r.json()).src.slice(SVC.length);
    megaParts.length = 0;
    r = await ccall(longSrc, {headers: {Range: 'bytes=0-'}});
    const longLen = (await r.arrayBuffer()).byteLength;
    check('a long MEGA clip asked for to its end is answered 2 MB at a time, as a part a player asks on from',
          r.status === 206 && r.headers.get('Content-Range') === 'bytes 0-2097151/5242880' && longLen === 2097152 &&
          megaParts.join() === '0-2097151', r.headers.get('Content-Range') + ' ' + megaParts.join());
    r = await ccall(longSrc);
    check('…and asked for whole, it is not decrypted whole', r.status === 404, r.status);
    /* A picture past 4 MB is taken: the owner's page reads it in
       parts, keeps a lighter copy on the chart and the link as the
       original, so the service must say how big it is and let a page
       on another address ask for a part and read where it is. */
    r = await post('/cloud/mega/link', own, {link: megaLinkOf('BigPic00')});
    const bigBody = r.status === 200 ? await r.json() : {};
    check('…and a picture past 4 MB is taken when its link is put in, with its size, for the page to fetch in parts',
          r.status === 200 && bigBody.kind === 'image' && bigBody.size === bigPic.length, r.status + ' ' + bigBody.size);
    const bigSrc = (bigBody.src || '').slice(SVC.length);
    r = await ccall(bigSrc);
    check('…and whole it is still not decrypted', r.status === 404, r.status);
    r = await ccall(bigSrc, {headers: {Range: 'bytes=0-1023'}});
    check('…but a part of it is, and a page elsewhere may read where the part is',
          r.status === 206 && r.headers.get('Content-Range') === 'bytes 0-1023/' + bigPic.length &&
          /Content-Range/.test(r.headers.get('Access-Control-Expose-Headers') || ''), r.status + ' ' + r.headers.get('Access-Control-Expose-Headers'));
    r = await ccall(bigSrc, {method: 'OPTIONS', headers: {Origin: SITE, 'Access-Control-Request-Headers': 'range'}});
    check('…and the site may ask for a part across addresses: its preflight allows Range',
          r.status === 204 && /\bRange\b/.test(r.headers.get('Access-Control-Allow-Headers') || ''), r.status + ' ' + r.headers.get('Access-Control-Allow-Headers'));
    r = await post('/cloud/mega/link', own, {link: megaLinkOf('NoPictur')});
    check('a MEGA file that is no picture or clip is refused', r.status === 400);
    r = await post('/cloud/mega/link', own, {link: 'https://mega.nz/file/Missing0#' + b64u(megaK)});
    check('…and one MEGA does not know is said to be unknown', r.status === 404);
    r = await post('/cloud/mega/link', own, {link: 'https://example.com/x'});
    check('…and anything that is not a MEGA link is refused', r.status === 400);
    r = await post('/cloud/mega/link', await session('someone'), {link: megaLinkOf('AbCdEfGh')});
    check('…and only the owner may put one in', r.status === 403 || r.status === 401, r.status);

    /* MEGA's own folders, in this service's picker: megajs signs
       in in the frame; the service seals what MEGA keeps, never the
       password, and keeps it as the other drives' grants are. */
    const megaAsked = [];
    let megaSidAlive = true;
    const megaWas2 = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
      const u = new URL(typeof input === 'string' ? input : input.url);
      if(u.host === 'g.api.mega.co.nz' && u.searchParams.get('sid')){
        const [q] = JSON.parse(init.body);
        megaAsked.push(q.a + ' ' + u.searchParams.get('sid'));
        if(q.a === 'ug') return jsonRes(megaSidAlive ? [{u: 'Uh4ndle0001', name: 'Owner'}] : [-15]);
        if(q.a === 'sml') return jsonRes([0]);
      }
      return megaWas2(input, init);
    };
    let mown = await session('TheOwner');
    r = await ccall('/me', {headers: {Authorization: 'Bearer ' + mown, Origin: SITE}});
    body = await r.json();
    check('the service offers MEGA\'s own picker', body.clouds && (body.clouds.picker || []).includes('mega'), JSON.stringify(body.clouds));
    r = await post('/cloud/mega/picker-ticket', mown, {});
    body = await r.json();
    const mticket = body.ticket;
    check('the owner\'s page gets a ticket for MEGA\'s picker', r.status === 200 && typeof mticket === 'string');
    r = await post('/cloud/mega/picker-ticket', await session('someone'), {});
    check('…and nobody else does', r.status === 401 || r.status === 403, r.status);
    r = await ccall('/cloud/mega/picker?origin=' + encodeURIComponent(SITE));
    let csp = r.headers.get('Content-Security-Policy') || '', html = await r.text();
    check('the picker hangs every node MEGA lists under its parent, in whatever order MEGA lists them',
          /function linkAll\(\)/.test(html) && (html.match(/linkAll\(\);/g) || []).length === 2);
    check('…and reads MEGA\'s stream of changes since the tree\'s picture, where the owner\'s files were',
          /async function catchUp\(\)/.test(html) && (html.match(/await catchUp\(\);/g) || []).length === 2);
    { /* A file that came in the stream keeps its preview's handle: run
         catchUp itself on a stream holding one, as the owner's drive does. */
      const src = (/async function catchUp\(\)\{[\s\S]*?\n\}\n/.exec(html) || [''])[0];
      const ctx = {fa: {}, nodes: [], treeSn: 's1', storage: {api: {gateway: 'https://g/', sid: 'x', emit(){}}, files: {}},
                   URLSearchParams, fetch: async ()=> ({json: async ()=> ({w: 'https://w/', sn: 's2', a: [
                     {a: 't', t: {f: [{h: 'F1', p: 'R', t: 0, fa: '924:0*AAAAAAAAAAA/925:1*BBBBBBBBBBB'}]}},
                     {a: 'fa', n: 'F2', fa: '924:0*CCCCCCCCCCC'}]})})};
      let ran = false;
      try{ require('vm').runInNewContext(src + '\ncatchUp()', ctx); await new Promise(r=> setTimeout(r, 20)); ran = !!src; }catch(e){}
      check('…and keeps the preview of every file that came in that stream (without it the picker showed no previews)',
            ran && ctx.fa.F1 === '924:0*AAAAAAAAAAA/925:1*BBBBBBBBBBB' && ctx.fa.F2 === '924:0*CCCCCCCCCCC', JSON.stringify(ctx.fa));
    }
    { /* A picture MEGA keeps no preview of is shown from the file itself
         (the picker's cells stayed empty while My files, drawing
         the file, showed every one). */
      const src = (/const PREVIEW_WHOLE[\s\S]*?\nasync function unpaddedCbc/.exec(html) || [''])[0].replace(/\nasync function unpaddedCbc$/, '');
      const said = [];
      /* megajs's download: a stream of the file's parts. */
      const file = (nodeId, name, size, fail) => ({nodeId, name, size, key: [1], download(){
        const on = {};
        setTimeout(() => {
          if(fail && fail.n-- > 0) return on.error(new Error(fail.why));
          on.data(new Uint8Array(2)); on.data(new Uint8Array(3));
          if(fail && fail.mac) return on.error(new Error('MAC verification failed'));
          on.end();
        }, 1);
        return {on(ev, f){ on[ev] = f; return this; }};
      }});
      const ctx = {fa: {}, PICS: /\.(jpe?g|png|gif|webp|avif|bmp)$/i, URL: {createObjectURL: b => 'blob:' + b.type + ':' + b.size}, Blob,
                   setTimeout: (f, ms) => setTimeout(f, Math.min(ms, 5)), console: {log: m => said.push(m)}, out: null, file};
      let ran = false;
      try{
        require('vm').runInNewContext(src + `
          (async () => {
            const steps = [];
            const ring = {spin(){ steps.push('spin'); }, at(f){ steps.push(+f.toFixed(1)); }};
            out = [await preview(file('N1', 'Optimus.PNG', 5), ring), await preview(file('N2', 'Huge.jpg', 1e9)),
                   await preview(file('N3', 'Clip.mp4', 5)), await preview(file('N4', 'Again.png', 5, {n: 1, why: 'socket hang up'})),
                   await preview(file('N5', 'Limit.png', 5, {n: 9, why: 'Bandwidth limit reached: 60 seconds until it resets'})),
                   await preview(file('N6', 'Left.png', 5), null, () => false)];
            out.push(steps.join(' '), previews.has('N1'), previews.has('N6'),
                     await preview(file('N7', 'Thrice.png', 5, {n: 2, why: 'socket hang up'})),
                     await preview(file('N8', 'Mac.png', 5, {n: 0, mac: true})), whyNot.get('N5'), whyNot.get('N2'));
          })()`, ctx);
        await new Promise(r => setTimeout(r, 400)); ran = !!src;
      }catch(e){ said.push(String(e)); }
      check('…and a picture MEGA keeps no preview of is shown from the file itself, a large one or a clip not',
            ran && JSON.stringify(ctx.out.slice(0, 3)) === JSON.stringify(['blob:image/png:5', null, null]) && said.some(m => /Optimus\.PNG: MEGA keeps none/.test(m)),
            JSON.stringify([ctx.out, said]));
      check('…with a ring that turns while it waits and fills as the file comes, kept once it has come',
            ran && ctx.out[6] === 'spin 0 0.4 1' && ctx.out[7] === true, JSON.stringify(ctx.out));
      check('…a fetch that failed is tried again, but not past MEGA\'s limit',
            ran && ctx.out[3] === 'blob:image/png:5' && ctx.out[4] === null &&
            said.filter(m => /Limit\.png: the file itself/.test(m)).length === 1, JSON.stringify([ctx.out, said]));
      check('…tried three times in all, and a file whose MAC megajs disputes is shown all the same, every byte having come',
            ran && ctx.out[9] === 'blob:image/png:5' && ctx.out[10] === 'blob:image/png:5', JSON.stringify(ctx.out));
      check('…and a cell left empty says why: MEGA\'s limit, or a file too large to fetch whole',
            ran && /could not be read: Bandwidth limit/.test(ctx.out[11]) && /MB, past what is fetched whole/.test(ctx.out[12]), JSON.stringify(ctx.out));
      check('…and a cell whose folder is no longer shown gives its turn up, to be asked again',
            ran && typeof ctx.out[5] === 'symbol' && ctx.out[8] === false, String(ctx.out && ctx.out[5]));
    }
    check('…and, its window closed and kept hidden, asks for every cell of the folder last shown',
          /rizomaticaMegaShown !== false/.test(html) && /if\(askRest\) askRest\(\)/.test(html) && /askRest = \(\) => cells\.forEach/.test(html));
    check('the picker asks for a cell\'s preview once it is in view, and shows a ring while it comes',
          /new IntersectionObserver\(/.test(html) && /ringIn\(pic\)/.test(html) && /\.ring \.arc\{/.test(html));
    check('the picker is framed by the site alone, and runs megajs only as pinned by its hash',
          r.status === 200 && csp.includes('frame-ancestors ' + SITE) && csp.includes('https://cdn.jsdelivr.net/npm/megajs@1.3.10/dist/main.browser-umd.js') &&
          /integrity="sha384-[A-Za-z0-9+\/=]{64}"/.test(html) && !/<script src="https:\/\/(?!cdn\.jsdelivr\.net\/npm\/megajs@1\.3\.10\/)/.test(html), csp);
    check('…and its address and page carry no ticket and no session, which come by postMessage and a POST',
          !/"mg"|ticket=/.test(html) && /rizomaticaMegaTicket/.test(html) && /fetch\('open'/.test(html));
    const openAsk = (b, origin) => ccall('/cloud/mega/open', {method: 'POST', headers: Object.assign({'Content-Type': 'application/json'},
                                                                origin === null ? {} : {Origin: origin || SVC}), body: JSON.stringify(b)});
    r = await openAsk({ticket: mticket});
    body = await r.json();
    check('…the frame opens with its ticket, and there is no session before one is signed in to', r.status === 200 && body.mg === null, JSON.stringify(body));
    r = await openAsk({ticket: mticket}, SITE);
    check('…and only the frame itself may ask, not the site nor anything with no origin',
          r.status === 403 && (await openAsk({ticket: mticket}, null)).status === 403, r.status);
    check('an empty folder tells the owner so, and what MEGA sent goes to the console, not the page',
          /No folders, pictures or clips here\./.test(html) && /console\.log\('\[rizomatica\] here: .{0,120}megaCensus\(\)\)/.test(html) &&
          !/textContent = [^;]*megaCensus\(\)/.test(html));
    r = await openAsk({ticket: 'nonsense'});
    check('…and a ticket it did not give is refused', r.status === 400);
    r = await ccall('/cloud/mega/picker?origin=' + encodeURIComponent('https://elsewhere.example'));
    check('…and the frame is not made for a site that is not the chart\'s', r.status === 400);
    const mgKey = b64u(crypto.getRandomValues(new Uint8Array(16))), mgSid = 'S' + 'x'.repeat(57);
    const sealAsk = (b, origin) => ccall('/cloud/mega/seal', {method: 'POST', headers: {'Content-Type': 'application/json', Origin: origin || SVC}, body: JSON.stringify(b)});
    r = await sealAsk({ticket: mticket, session: {key: mgKey, sid: mgSid, name: 'Owner', user: 'Uh4ndle0001', email: 'owner@example.com',
                                                  options: {password: 'hunter2'}}});
    body = await r.json();
    check('the picker\'s session is sealed for the page on its ticket', r.status === 200 && typeof body.grant === 'string');
    const mgrant = body.grant;
    r = await sealAsk({ticket: mticket, session: {key: mgKey, sid: mgSid}}, SITE);
    check('…by the frame alone', r.status === 403, r.status);
    r = await sealAsk({ticket: 'nonsense', session: {key: mgKey, sid: mgSid}});
    check('…and not without one', r.status === 400);
    r = await sealAsk({ticket: mticket, session: {key: 'short', sid: mgSid}});
    check('…nor anything that is not a MEGA session', r.status === 400);
    r = await post('/cloud/mega/attach', mown, {grant: mgrant});
    body = await r.json();
    check('the owner\'s page attaches MEGA, and the account is named',
          r.status === 200 && body.connected.includes('mega') && body.accounts.mega && body.accounts.mega.email === 'owner@example.com' &&
          typeof body.keep === 'string' && typeof body.session === 'string', JSON.stringify(body));
    mown = body.session;
    const mkeep = body.keep;
    r = await post('/cloud/mega/attach', await session('someone'), {grant: mgrant});
    check('…and only the owner whose ticket it was', r.status === 401 || r.status === 403, r.status);
    r = await post('/cloud/mega/picker-ticket', mown, {});
    body = await r.json();
    r = await openAsk({ticket: body.ticket});
    html = await r.text();
    check('the next picker opens on the kept session, which holds no password',
          html.includes('"sid":"' + mgSid + '"') && !html.includes('hunter2'));
    let mfresh = await session('TheOwner');
    r = await post('/cloud/restore', mfresh, {keep: mkeep});
    body = await r.json();
    check('signing in with GitHub brings MEGA back', r.status === 200 && body.restored.includes('mega') && body.connected.includes('mega'),
          JSON.stringify(body));
    megaSidAlive = false;
    r = await post('/cloud/restore', await session('TheOwner'), {keep: mkeep});
    body = await r.json();
    check('…unless MEGA has ended the session, which is said', body.lost.includes('mega') && !body.connected.includes('mega'), JSON.stringify(body));
    r = await post('/cloud/mega/forget', mown, {});
    body = await r.json();
    check('signing out of MEGA lets it go and ends the session at MEGA',
          r.status === 200 && !body.connected.includes('mega') && megaAsked.includes('sml ' + mgSid), JSON.stringify(megaAsked));
    globalThis.fetch = ghFetch;
  }

  /* Faults, counted. The log keeps them three days; the namespace keeps
     them until the owner has read them. */
  const kv = new Map();
  const FAULTS = {
    get: async k => kv.has(k) ? kv.get(k) : null,
    put: async (k, v) => { if(FAULTS.full) throw new Error('KV put() limit exceeded for the day.'); kv.set(k, v); },
    delete: async k => { kv.delete(k); },
    list: async ({prefix}) => ({keys: [...kv.keys()].filter(k => k.startsWith(prefix)).map(name => ({name}))})
  };
  const KENV = {...ENV, FAULTS};
  const report = (env, b) => svc.fetch(new Request(SVC + '/report', {method: 'POST', headers: {Origin: SITE}, body: JSON.stringify(b)}), env);
  console.error = () => {};
  for(let i = 0; i < 3; i++) await report(KENV, {...fault, version: '0.26.' + i});
  await report(KENV, {...fault, stack: 'reached another way'});
  await report(KENV, {...fault, message: 'a second fault'});
  FAULTS.full = true;
  r = await report(KENV, {...fault, message: 'a third, on a day the writes ran out'});
  FAULTS.full = false;
  console.error = consoleError;
  check('a fault is still taken when the count cannot be written', r.status === 204, r.status);
  {
    // A flood: the day's tally is full, so a new fault is logged and not counted.
    const today = new Date().toISOString().slice(0, 10);
    kv.set('day:' + today, '200');
    const before = [...kv.keys()].length;
    console.error = () => {};
    r = await report(KENV, {...fault, message: 'one of a thousand sent by a script'});
    console.error = consoleError;
    check('past the day\'s reports a fault is still taken, and not counted, so a flood can neither bury the list nor spend the day\'s writes',
          r.status === 204 && [...kv.keys()].length === before && kv.get('day:' + today) === '200', [...kv.keys()].join());
    kv.delete('day:' + today);
    const fresh = await w.withinFaultBudget(FAULTS, '2000-01-01');
    check('…while a day under its tally counts, one more each report', fresh === true && kv.get('day:2000-01-01') === '1', kv.get('day:2000-01-01'));
    kv.delete('day:2000-01-01');
  }
  const owners = (tok, p, init) => svc.fetch(new Request(SVC + p, Object.assign({headers: {Authorization: 'Bearer ' + tok, Origin: SITE,
                                              'Content-Type': 'application/json'}}, init || {})), KENV);
  r = await owners(s, '/faults');
  body = await r.json();
  const first = body.faults && body.faults.find(f => f.message === fault.message);
  check('the same fault met four times is one line of the list, counted four times',
        r.status === 200 && body.kept === true && body.faults.length === 2 && !!first && first.count === 4, JSON.stringify(body).slice(0, 300));
  check('and it holds what the newest report of it said, and when it was first and last met',
        !!first && first.version === fault.version && first.stack === 'reached another way' && !!first.first && first.last >= first.first, JSON.stringify(first));
  r = await owners(reader, '/faults');
  check('a reader cannot read the list', r.status === 403, r.status);
  r = await svc.fetch(new Request(SVC + '/faults', {headers: {Origin: SITE}}), KENV);
  check('nor can anyone not signed in', r.status === 401, r.status);
  r = await owners(reader, '/faults/clear', {method: 'POST', body: JSON.stringify({all: true})});
  check('nor clear it', r.status === 403 && kv.size === 2, r.status);
  r = await owners(s, '/faults/clear', {method: 'POST', body: JSON.stringify({key: first.key})});
  body = await r.json();
  check('the owner takes one fault off the list', r.status === 200 && body.cleared === 1 && kv.size === 1, JSON.stringify(body));
  r = await owners(s, '/faults/clear', {method: 'POST', body: JSON.stringify({key: '../../anything'})});
  check('and only by a name a fault can have', r.status === 400 && kv.size === 1, r.status);
  r = await owners(s, '/faults/clear', {method: 'POST', body: JSON.stringify({all: true})});
  check('or all of them', r.status === 200 && kv.size === 0);
  r = await call('/faults', auth(s));
  body = await r.json();
  check('a service with no namespace says it keeps none, and lists none', r.status === 200 && body.kept === false && body.faults.length === 0,
        JSON.stringify(body));

  /* An editor: someone the owner writes the chart with, and names on the
     charts they may edit — which the service reads as the app. */
  {
    const {privateKey, publicKey} = nodeCrypto.generateKeyPairSync('rsa', {modulusLength: 2048});
    const pem = privateKey.export({type: 'pkcs1', format: 'pem'});
    check('a PKCS#1 key is read as the PKCS#8 it is wrapped into',
          Buffer.from(w.pkcs8Of(pem)).equals(privateKey.export({type: 'pkcs8', format: 'der'})));
    const plain = globalThis.fetch;
    const asked = [];
    globalThis.fetch = async (url, init) => {
      const u = new URL(url), auth = ((init && init.headers && init.headers.Authorization) || '').replace('Bearer ', '');
      if(u.pathname === '/repos/owner/site/installation' || /^\/app\/installations\//.test(u.pathname)){
        const [h, b, sig] = auth.split('.');
        const good = !!sig && nodeCrypto.verify('sha256', Buffer.from(h + '.' + b), publicKey, Buffer.from(sig, 'base64url'));
        const claims = good ? JSON.parse(Buffer.from(b, 'base64url')) : {};
        asked.push({path: u.pathname, good, iss: claims.iss, body: init && init.body ? JSON.parse(init.body) : null});
        if(!good || claims.iss !== '12345' || claims.exp - claims.iat > 600) return new Response('{}', {status: 401});
        if(u.pathname.endsWith('/installation')) return new Response(JSON.stringify({id: 77}), {status: 200});
        return new Response(JSON.stringify({token: 'tok-app'}), {status: 201});
      }
      if(u.pathname === '/repos/owner/site/git/refs/heads/main') asked.push({path: 'ref', by: auth});
      return plain(url, init);
    };
    gh.users['tok-app'] = 'rizomatica[bot]';
  const EENV = {...ENV, EDITORS: 'someone, TheOwner, unnamed', GITHUB_APP_ID: '12345', GITHUB_APP_PRIVATE_KEY: pem.replace(/\n/g, '\\n')};
  const AENV = EENV;
  const asEditor = (p, init) => svc.fetch(new Request(SVC + p, init), EENV);
  const ed = await session('someone');
  w.forgetCharts();
  r = await asEditor('/me', auth(ed));
  body = await r.json();
  check('an editor the owner has named on no chart edits none, the main one included', r.status === 403, r.status + ' ' + JSON.stringify(body));
  gh.variables.set('RIZOMATICA_MAIN_EDITORS', 'Someone');
  w.forgetCharts();
  r = await asEditor('/me', auth(ed));
  body = await r.json();
  check('an editor is told so, and is not an owner', r.status === 200 && body.editor === true && body.owner === false && !!body.sha,
        JSON.stringify(body));
  r = await asEditor('/me', auth(s));
  body = await r.json();
  check('an owner listed among the editors is still the owner', body.owner === true && !body.editor, JSON.stringify(body));
  const edReader = await w.seal(ENV, 'session', {login: 'someone', as: 'reader', gh: 'tok-other', exp: Date.now() + 60000});
  r = await asEditor('/me', auth(edReader));
  body = await r.json();
  check('a reader\'s session of a login in EDITORS is an editor\'s', body.editor === true, JSON.stringify(body));
  r = await call('/me', auth(edReader));
  body = await r.json();
  check('and a reader\'s again once the login is taken out', r.status === 200 && !body.editor && body.owner === false, JSON.stringify(body));
  const edHead = gh.dataAt(gh.head);
  const edPost = (tok, payload) => asEditor('/save', {method: 'POST', headers: {Authorization: 'Bearer ' + tok, Origin: SITE,
                                             'Content-Type': 'application/json'}, body: JSON.stringify(payload)});
  r = await edPost(ed, {base: gitSha(edHead), chart: edit(edHead, c => c.refs.push({key: 'by-editor', title: 'Added by an editor'}))});
  body = await r.json();
  check('an editor\'s edit becomes a commit', r.status === 200 && gh.dataAt(gh.head).includes('Added by an editor') && !body.settingsKept,
        r.status + ' ' + JSON.stringify(body).slice(0, 200));
  const before = gh.dataAt(gh.head);
  r = await edPost(ed, {base: gitSha(before), chart: edit(before, c => {
    c.refs.push({key: 'by-editor-2', title: 'And another'});
    c.settings = Object.assign({}, c.settings, {refColor: '#000000'});
  })});
  body = await r.json();
  const saved = gh.dataAt(gh.head);
  check('an editor\'s save keeps the repository\'s settings, and the rest of the edit',
        r.status === 200 && saved.includes('And another') && JSON.stringify(JSON.parse(saved).settings) === JSON.stringify(JSON.parse(before).settings),
        r.status + ' ' + JSON.stringify(body).slice(0, 200));
  check('and says so, with the chart as saved, so the page shows the settings that stand',
        body.settingsKept === true && body.merged === true && body.chart === saved, JSON.stringify(body).slice(0, 200));
  const reordered = edit(saved, c => { c.settings = Object.fromEntries(Object.entries(c.settings || {}).reverse()); c.refs.push({key: 'by-editor-3', title: 'Third'}); });
  r = await edPost(ed, {base: gitSha(saved), chart: reordered});
  body = await r.json();
  check('the same settings written in another order are not a change', r.status === 200 && !body.settingsKept, JSON.stringify(body).slice(0, 200));
  r = await edPost(await session('a-stranger'), {base: gitSha(gh.dataAt(gh.head)), chart: gh.dataAt(gh.head)});
  check('a login in neither list still cannot save', r.status === 403);
  r = await edPost(await session('unnamed'), {base: gitSha(gh.dataAt(gh.head)), chart: edit(gh.dataAt(gh.head), c => c.refs.push({key: 'unnamed', title: 'x'}))});
  check('nor can one of EDITORS the owner has not named on this chart', r.status === 403, r.status);
  r = await asEditor('/resolve', {method: 'POST', headers: {Authorization: 'Bearer ' + ed, Origin: SITE, 'Content-Type': 'application/json'},
                                  body: JSON.stringify({number: 2})});
  check('an editor cannot close a suggestion', r.status === 403, r.status);
  r = await asEditor('/faults', auth(ed));
  check('nor read the faults', r.status === 403, r.status);
  r = await asEditor('/login?remember=1&origin=' + encodeURIComponent(SITE));
  const st2 = new URL(r.headers.get('Location')).searchParams.get('state');
  r = await asEditor(`/callback?code=code-other&state=${st2}`);
  const edHtml = await r.text();
  const edHanded = /"rizomaticaSession":"([^"]+)"/.exec(edHtml);
  const edSealed = edHanded ? await w.unseal(ENV, 'session', edHanded[1]) : null;
  check('an editor signing in gets a session, sealed as a reader\'s so that it is only ever as much as the lists say',
        r.status === 200 && !!edSealed && edSealed.login === 'someone' && edSealed.as === 'reader', r.status + ' ' + edHtml.slice(0, 200));

  /* An editor's save made by the app (0.27.1): an editor with no access to
     the repository, a token for the installation that writes contents and
     nothing else, and the owner's saves still the owner's. The key is the
     PKCS#1 .pem GitHub hands out, which WebCrypto does not read as it is. */
  {
    const before = gh.dataAt(gh.head);
    r = await svc.fetch(new Request(SVC + '/save', {method: 'POST', headers: {Authorization: 'Bearer ' + ed, Origin: SITE,
      'Content-Type': 'application/json'}, body: JSON.stringify({base: gitSha(before), chart: edit(before, c => c.refs.push({key: 'by-app', title: 'Through the app'}))})}), AENV);
    body = await r.json();
    const tokAsk = asked.find(a => /access_tokens$/.test(a.path) && a.body && a.body.permissions);
    check('an editor\'s save is committed with the app\'s installation token',
          r.status === 200 && gh.dataAt(gh.head).includes('Through the app') && asked.some(a => a.path === 'ref' && a.by === 'tok-app'),
          r.status + ' ' + JSON.stringify(body).slice(0, 200) + ' ' + JSON.stringify(asked));
    check('a token for this repository alone, that writes its contents and nothing else',
          !!tokAsk && tokAsk.path === '/app/installations/77/access_tokens' && JSON.stringify(tokAsk.body) === JSON.stringify({repositories: ['site'], permissions: {contents: 'write'}}),
          JSON.stringify(tokAsk));
    asked.length = 0;
    const now2 = gh.dataAt(gh.head);
    r = await svc.fetch(new Request(SVC + '/save', {method: 'POST', headers: {Authorization: 'Bearer ' + s, Origin: SITE,
      'Content-Type': 'application/json'}, body: JSON.stringify({base: gitSha(now2), chart: edit(now2, c => c.refs.push({key: 'by-owner-app', title: 'The owner, as ever'}))})}), AENV);
    check('the owner\'s save is still made with the owner\'s own token',
          r.status === 200 && asked.some(a => a.path === 'ref' && a.by === 'tok-owner') && !asked.some(a => /installation/.test(a.path)),
          r.status + ' ' + JSON.stringify(asked));
    const now3 = gh.dataAt(gh.head);
    r = await svc.fetch(new Request(SVC + '/save', {method: 'POST', headers: {Authorization: 'Bearer ' + ed, Origin: SITE,
      'Content-Type': 'application/json'}, body: JSON.stringify({base: gitSha(now3), chart: now3 + ' '})}), {...AENV, GITHUB_APP_PRIVATE_KEY: 'not a key'});
    body = await r.json();
    check('a key the service cannot read is named, not reported as a failure', r.status === 503 && /GITHUB_APP_PRIVATE_KEY/.test(body.error), JSON.stringify(body));

    /* What any reader may see of the chart's repository is read with the
       app's token, so the repository may be private. */
    w.forgetAppTokens();
    asked.length = 0;
    gh.issues.length = 0;
    const aReader = await w.seal(ENV, 'session', {login: 'a-reader', gh: 'tok-reader', as: 'reader', exp: Date.now() + 60000});
    r = await svc.fetch(new Request(SVC + '/suggest', {method: 'POST', headers: {Authorization: 'Bearer ' + aReader, Origin: SITE,
      'Content-Type': 'application/json'}, body: JSON.stringify({kind: 'addition', text: 'One more, please.'})}), AENV);
    body = await r.json();
    const opened = gh.issues[0];
    check('a reader\'s suggestion is opened by the app, saying whose it is, so they need no access to the repository',
          r.status === 200 && opened && opened.user.login === 'rizomatica[bot]' && body.suggestion.login === 'a-reader' && body.suggestion.mine === true
          && asked.some(a => a.body && JSON.stringify(a.body.permissions) === JSON.stringify({issues: 'write'})), r.status + ' ' + JSON.stringify(body));
    r = await svc.fetch(new Request(SVC + '/suggestions/open', {headers: {Origin: SITE}}), AENV);
    body = await r.json();
    check('and anybody, signed in or not, sees it as the reader\'s',
          r.status === 200 && body.suggestions.length === 1 && body.suggestions[0].login === 'a-reader', JSON.stringify(body));
    const forged = {number: 9, body: 'Mine.\n\n<!-- ' + w.SUGGESTION_MARK + encodeURIComponent(JSON.stringify({kind: 'addition', by: 'TheOwner'})) + ' -->',
                    user: {login: 'someone', type: 'User'}};
    check('a marker naming another author is believed only of an issue the app opened', w.readSuggestion(forged).login === 'someone');
    gh.historyBy = [];
    r = await svc.fetch(new Request(SVC + '/history?page=1', {headers: {Origin: SITE}}), AENV);
    body = await r.json();
    check('the file\'s history is read with the app\'s token', r.status === 200 && body[0].sha === gh.head && gh.historyBy[0] === 'rizomatica[bot]',
          r.status + ' ' + JSON.stringify(gh.historyBy));
    r = await svc.fetch(new Request(SVC + '/chart-at?sha=' + gh.head, {headers: {Origin: SITE}}), AENV);
    check('and so is the file as a save left it', r.status === 200 && await r.text() === gh.dataAt(gh.head), String(r.status));
    r = await svc.fetch(new Request(SVC + '/chart', {headers: {Origin: SITE}}), AENV);
    body = await r.json();
    check('and the file as it is now, with git\'s id for it, for a page to show a Save at once',
          r.status === 200 && body.chart === gh.dataAt(gh.head) && body.sha === await w.blobSha(body.chart)
          && /max-age=\d+/.test(r.headers.get('Cache-Control') || ''), r.status + ' ' + JSON.stringify(body).slice(0, 200));
    gh.historyBy = [];
    r = await svc.fetch(new Request(SVC + '/history?in=' + encodeURIComponent('elsewhere/other/chart.json@main'), {headers: {Origin: SITE}}), AENV);
    check('another repository than the chart\'s is never read with it', gh.historyBy.every(b => b !== 'rizomatica[bot]'), JSON.stringify(gh.historyBy));
    r = await svc.fetch(new Request(SVC + '/chart-at?sha=' + encodeURIComponent('../x y'), {headers: {Origin: SITE}}), AENV);
    check('a save that is not named by a commit is refused', r.status === 400, String(r.status));
    r = await svc.fetch(new Request(SVC + '/chart-at?sha=main', {headers: {Origin: SITE}}), AENV);
    check('nor is one named by a branch, which a commit\'s history never names', r.status === 400, String(r.status));
    r = await svc.fetch(new Request(SVC + '/history?page=2', {headers: {Origin: SITE}}), AENV);
    const shown = await r.text();
    check('the history shows who saved and when, and nobody\'s e-mail address',
          r.status === 200 && !/@/.test(shown) && JSON.parse(shown)[0].author.login === 'TheOwner'
          && JSON.parse(shown)[0].commit.author.date === '2026-12-01T10:00:00Z', shown.slice(0, 300));
    gh.contentsBy = [];
    r = await svc.fetch(new Request(SVC + '/chart-at?sha=' + gh.head + '&in=' + encodeURIComponent('owner/site/secrets/keys.json@main'), {headers: {Origin: SITE}}), AENV);
    check('another file of the chart\'s repository is never read with the app\'s token',
          gh.contentsBy.every(([, by]) => by !== 'rizomatica[bot]'), JSON.stringify(gh.contentsBy));
    gh.contentsBy = [];
    r = await svc.fetch(new Request(SVC + '/chart-at?sha=' + gh.head + '&in=' + encodeURIComponent('owner/site/old/chart.json@main'), {headers: {Origin: SITE}}), AENV);
    check('but the chart\'s file where it was before a move is',
          gh.contentsBy.some(([, by]) => by === 'rizomatica[bot]'), JSON.stringify(gh.contentsBy));
    {
      let room = 1;
      const RENV = {...AENV, READ_LIMIT: {limit: async () => ({success: room-- > 0})}};
      r = await svc.fetch(new Request(SVC + '/suggestions/open', {headers: {Origin: SITE}}), RENV);
      const first = r.status;
      r = await svc.fetch(new Request(SVC + '/suggestions/open', {headers: {Origin: SITE}}), RENV);
      check('what anybody may read is limited per address, as the app\'s allowance is shared with Save',
            first === 200 && r.status === 429 && /wait a minute/.test((await r.json()).error), first + ' ' + r.status);
    }
    gh.issues.length = 0;

    /* An editor's save after the owner has moved the chart (the fourth
       review): the editor's own token may not read where it went,
       and the move leaves the old file where it was, so a save there
       would succeed in the wrong place. The app reads the place instead,
       and what it read is kept for a minute. */
    r = await svc.fetch(new Request(SVC + '/place', {method: 'POST', headers: {Authorization: 'Bearer ' + s, Origin: SITE,
      'Content-Type': 'application/json'}, body: JSON.stringify({data: 'owner/site/moved/chart.json@main', mode: 'move'})}), AENV);
    body = await r.json();
    check('(the owner moves the chart)', r.status === 200 && body.data === 'owner/site/moved/chart.json@main', r.status + ' ' + JSON.stringify(body));
    w.forgetPlaces();
    asked.length = 0;
    const oldFile = gh.dataAt(gh.head), movedFile = gh.dataAt(gh.head, 'moved/chart.json');
    r = await svc.fetch(new Request(SVC + '/save', {method: 'POST', headers: {Authorization: 'Bearer ' + ed, Origin: SITE,
      'Content-Type': 'application/json'}, body: JSON.stringify({base: gitSha(movedFile), chart: edit(movedFile, c => c.refs.push({key: 'after-move', title: 'Saved by an editor after the move'}))})}), AENV);
    body = await r.json();
    const placeAsks = () => asked.filter(a => /access_tokens$/.test(a.path) && a.body && !a.body.permissions);
    check('an editor\'s save after a move goes where the chart now is, not to the file it was moved from',
          r.status === 200 && /after-move/.test(gh.dataAt(gh.head, 'moved/chart.json')) && gh.dataAt(gh.head) === oldFile,
          r.status + ' ' + JSON.stringify(body).slice(0, 200));
    check('the place is read with an app token for the site repository alone',
          placeAsks().length === 1 && JSON.stringify(placeAsks()[0].body) === JSON.stringify({repositories: ['site']}), JSON.stringify(asked));
    asked.length = 0;
    const movedNow = gh.dataAt(gh.head, 'moved/chart.json');
    r = await svc.fetch(new Request(SVC + '/save', {method: 'POST', headers: {Authorization: 'Bearer ' + ed, Origin: SITE,
      'Content-Type': 'application/json'}, body: JSON.stringify({base: gitSha(movedNow), chart: edit(movedNow, c => c.refs.push({key: 'kept-place', title: 'And again'}))})}), AENV);
    check('and a save a moment later is told the place it read, without asking again',
          r.status === 200 && /kept-place/.test(gh.dataAt(gh.head, 'moved/chart.json')) && placeAsks().length === 0, r.status + ' ' + JSON.stringify(asked));
    gh.variables.delete('RIZOMATICA_DATA');
    w.forgetPlaces();

    /* The owner's other charts: a list in RIZOMATICA_CHARTS, each named by
       `?c=` on any request, and kept beside the main one until its first
       Save makes it. */
    const asOwner = (p, payload) => svc.fetch(new Request(SVC + p, {method: 'POST', headers: {Authorization: 'Bearer ' + s, Origin: SITE,
      'Content-Type': 'application/json'}, body: JSON.stringify(payload)}), AENV);
    const read = p => svc.fetch(new Request(SVC + p, {headers: {Origin: SITE}}), AENV);
    w.forgetCharts();
    r = await asOwner('/charts', {add: {slug: 'second', title: 'The second chart'}});
    body = await r.json();
    const listed = JSON.parse(gh.variables.get('RIZOMATICA_CHARTS') || '[]');
    check('the owner adds a chart, kept beside the main one until its first Save',
          r.status === 200 && body.charts.length === 1 && listed[0].data === 'owner/site/src/charts/second/chart.json@main',
          r.status + ' ' + JSON.stringify(body) + ' ' + JSON.stringify(listed));
    r = await svc.fetch(new Request(SVC + '/charts', {method: 'POST', headers: {Authorization: 'Bearer ' + ed, Origin: SITE,
      'Content-Type': 'application/json'}, body: JSON.stringify({add: {slug: 'mine', title: 'An editor\'s'}})}), AENV);
    check('an editor may not add one', r.status === 403);
    r = await asOwner('/charts', {add: {slug: 'second', title: 'Again'}});
    check('nor may an address be taken twice', r.status === 409);
    r = await asOwner('/charts', {add: {slug: 'Not An Address', title: 'x'}});
    check('and an address is lower-case letters, digits and dashes', r.status === 400);
    w.forgetCharts();
    r = await read('/charts');
    body = await r.json();
    check('anybody may read the list, names and addresses only, read as the app',
          r.status === 200 && JSON.stringify(body.charts) === JSON.stringify([{slug: 'second', title: 'The second chart'}]), JSON.stringify(body));
    r = await read('/chart?c=second');
    body = await r.json();
    check('a chart not saved yet reads as empty, and says where it will be',
          r.status === 200 && body.sha === w.NO_CHART && body.data === 'owner/site/src/charts/second/chart.json@main', JSON.stringify(body));
    r = await read('/chart?c=nothing-here');
    check('a chart not on the list is not there', r.status === 404);
    r = await read('/chart?c=../x');
    check('and an address that is not one is refused', r.status === 400);
    const mainBefore = gh.dataAt(gh.head);
    const edSecond = p => svc.fetch(new Request(SVC + p, {method: 'POST', headers: {Authorization: 'Bearer ' + ed, Origin: SITE,
      'Content-Type': 'application/json'}, body: JSON.stringify({base: w.NO_CHART, chart: '{"nodes": []}'})}), AENV);
    r = await edSecond('/save?c=second');
    check('an editor of the main chart is not one of a chart they are not named on', r.status === 403, r.status);
    r = await asOwner('/charts', {editors: {slug: 'second', logins: ['someone', 'a-stranger']}});
    check('the owner names editors only from EDITORS', r.status === 400 && /a-stranger/.test((await r.json()).error), r.status);
    r = await asOwner('/charts', {editors: {slug: 'second', logins: ['someone']}});
    body = await r.json();
    check('the owner names an editor on one chart',
          r.status === 200 && JSON.stringify(body.charts[0].editors) === '["someone"]' && body.pool.includes('unnamed')
          && JSON.parse(gh.variables.get('RIZOMATICA_CHARTS'))[0].editors[0] === 'someone', r.status + ' ' + JSON.stringify(body));
    gh.variables.set('RIZOMATICA_MAIN_EDITORS', 'unnamed');
    w.forgetCharts();
    r = await svc.fetch(new Request(SVC + '/charts/editors', {headers: {Authorization: 'Bearer ' + s, Origin: SITE}}), AENV);
    body = await r.json();
    check('and reads who is named where', r.status === 200 && JSON.stringify(body.main) === '["unnamed"]' && body.charts[0].editors[0] === 'someone', JSON.stringify(body));
    r = await svc.fetch(new Request(SVC + '/charts/editors', {headers: {Authorization: 'Bearer ' + ed, Origin: SITE}}), AENV);
    check('which nobody else may', r.status === 403, r.status);
    r = await read('/charts');
    check('the list anybody reads names no editors', !/someone/.test(await r.text()));
    r = await svc.fetch(new Request(SVC + '/me', {headers: {Authorization: 'Bearer ' + ed, Origin: SITE}}), AENV);
    body = await r.json();
    check('taken off the main chart, an editor is a reader there', r.status === 403 || (body.owner === false && !body.editor), r.status + ' ' + JSON.stringify(body));
    r = await svc.fetch(new Request(SVC + '/save?c=second', {method: 'POST', headers: {Authorization: 'Bearer ' + ed, Origin: SITE,
      'Content-Type': 'application/json'}, body: JSON.stringify({base: w.NO_CHART, chart: edit(mainBefore, c => { for(const k of Object.keys(c)) if(Array.isArray(c[k])) c[k] = []; c.settings = {}; c.refs = [{key: 'second', title: 'Only in the second'}]; })})}), AENV);
    body = await r.json();
    const second = gh.dataAt(gh.head, 'src/charts/second/chart.json');
    check('an editor\'s first Save of it makes its file, and the main chart is as it was',
          r.status === 200 && /Only in the second/.test(second || '') && gh.dataAt(gh.head) === mainBefore, r.status + ' ' + JSON.stringify(body).slice(0, 200));
    r = await svc.fetch(new Request(SVC + '/me?c=second', {headers: {Authorization: 'Bearer ' + s, Origin: SITE}}), AENV);
    body = await r.json();
    check('the owner\'s page on it is told its file and its id', body.sha === gitSha(second) && /charts\/second/.test(body.data), JSON.stringify(body).slice(0, 200));
    r = await svc.fetch(new Request(SVC + '/places?c=second', {headers: {Authorization: 'Bearer ' + s, Origin: SITE}}), AENV);
    check('only the main chart is moved from the page', r.status === 400);
    gh.issues.length = 0;
    r = await svc.fetch(new Request(SVC + '/suggest?c=second', {method: 'POST', headers: {Authorization: 'Bearer ' + aReader, Origin: SITE,
      'Content-Type': 'application/json'}, body: JSON.stringify({kind: 'correction', text: 'About the second.'})}), AENV);
    const inSecond = await (await read('/suggestions/open?c=second')).json();
    const inMain = await (await read('/suggestions/open')).json();
    check('a suggestion is the chart\'s it was made on, not the main one\'s',
          r.status === 200 && inSecond.suggestions.length === 1 && inMain.suggestions.length === 0, JSON.stringify({inSecond, inMain}));
    r = await asOwner('/charts', {rename: {slug: 'second', title: 'Renamed'}});
    body = await r.json();
    check('the owner renames it', r.status === 200 && body.charts[0].title === 'Renamed');
    r = await asOwner('/charts', {remove: 'second'});
    body = await r.json();
    check('and takes it off the list, leaving its file and history where they are',
          r.status === 200 && body.charts.length === 0 && /Only in the second/.test(gh.dataAt(gh.head, 'src/charts/second/chart.json') || ''));
    gh.variables.delete('RIZOMATICA_CHARTS');
    w.forgetCharts();
    globalThis.fetch = plain;
  }
  }

  /* The marks on a drive file's address outlive a change of SESSION_SECRET
     once FILE_MARK_SECRET holds its old value. */
  {
    const old = await w.fileMark(ENV, 'gdrive', 'pic1');
    const moved = {...ENV, SESSION_SECRET: 'a-wholly-new-session-secret-after-a-leak', FILE_MARK_SECRET: ENV.SESSION_SECRET};
    check('a mark made before is still good after SESSION_SECRET changes, with FILE_MARK_SECRET set to the old one',
          await w.fileMarkOk(moved, 'gdrive', 'pic1', old));
    check('and without it, it is not', !(await w.fileMarkOk({...moved, FILE_MARK_SECRET: ''}, 'gdrive', 'pic1', old)));
  }

  /* Notes in the margin, stroke by stroke. */
  {
    const S = n => ({pts: [n, n, n + 1, n + 1]});
    const got = w.mergeStrokes([S(1), S(2)], [S(1), S(2), S(3)], [S(2), S(4)]);
    check('strokes merge one by one: theirs drawn, mine drawn, mine rubbed out',
          JSON.stringify(got) === JSON.stringify([S(2), S(3), S(4)]), JSON.stringify(got));
    check('two strokes exactly alike are two strokes',
          w.mergeStrokes([S(1)], [S(1), S(1)], [S(1)]).length === 2 && w.mergeStrokes([S(1), S(1)], [S(1), S(1)], [S(1)]).length === 1);
    const base = JSON.parse(DATA);
    base.settings = Object.assign({}, base.settings, {ink: [S(1)]});
    const theirs = JSON.parse(JSON.stringify(base)); theirs.settings.ink.push(S(2));
    const mine = JSON.parse(JSON.stringify(base)); mine.settings.ink.push(S(3));
    let merged = null, refused = null;
    try{ merged = w.mergeCharts(base, theirs, mine); }catch(e){ refused = e; }
    check('two devices that each drew a stroke do not collide',
          !refused && JSON.stringify(merged.settings.ink) === JSON.stringify([S(1), S(2), S(3)]), refused ? JSON.stringify(refused.conflicts) : '');
    const mineEd = JSON.parse(JSON.stringify(base)); mineEd.settings.refColor = '#123456'; mineEd.settings.ink.push(S(9));
    const kept = w.keepSettings(mineEd, w.chartText(base));
    check('an editor\'s strokes go on with the save, while the rest of the settings stay the repository\'s',
          kept === true && mineEd.settings.refColor === base.settings.refColor && mineEd.settings.ink.length === 2,
          JSON.stringify(mineEd.settings).slice(0, 200));
    const onlyInk = JSON.parse(JSON.stringify(base)); onlyInk.settings.ink.push(S(9));
    check('and a save that changed only strokes is not told its settings were kept', w.keepSettings(onlyInk, w.chartText(base)) === false);
  }

  /* A save says what it changed, so the history of edits says something. */
  {
    const c = JSON.parse(DATA);
    c.nodes[0] = Object.assign({}, c.nodes[0], {label: 'renamed'});
    c.nodes.push({id: 'new-one', label: 'New'}, {id: 'new-two', label: 'Newer'});
    check('a commit names each thing a small save did, and what happened to it',
          w.saveTitle(DATA, w.chartText(c), 0) === 'Chart: entry "renamed" renamed; entry "New" added; entry "Newer" added', w.saveTitle(DATA, w.chartText(c), 0));
    const mv = JSON.parse(DATA);
    mv.nodes[1] = Object.assign({}, mv.nodes[1], {pos: [1234, 5678]});
    const mvName = w.saveTitle(DATA, w.chartText(mv), 0);
    check('an entry carried elsewhere is said to be moved', /^Chart: entry ".+" moved$/.test(mvName), mvName);
    const many = JSON.parse(DATA);
    for(let i = 0; i < 8; i++) many.nodes.push({id: 'many-' + i, label: 'M' + i});
    check('and a save of many things counts them', w.saveTitle(DATA, w.chartText(many), 0) === 'Chart: 8 entries added', w.saveTitle(DATA, w.chartText(many), 0));
    check('and a save of only a picture says so', w.saveTitle(DATA, DATA, 1) === 'Chart: a picture');
    const down = w.chartText(Object.assign((await import(path.join(ROOT, 'src', 'core', 'chart.js'))).connectorsLowered(JSON.parse(DATA)), {format: 7}));
    check('a chart brought to form 8 is named as that, not as every line added',
          w.saveTitle(down, DATA, 0) === 'Chart: lines as records (form 8)', w.saveTitle(down, DATA, 0));
    check('a file that does not read is named as it always was', w.saveTitle('nonsense', DATA, 0) === 'Save the chart from the site');
  }

  /* Where the chart is kept. The site's repository is a platform anybody
     may fork, and its chart may be a file in another repository: DATA
     says which, and every read and write of the chart goes there. */
  {
    const place = w.parseDataPlace;
    check('a place is a repository, a path to a .json and a branch',
          JSON.stringify(place('someone/charts/data/chart.json@trunk')) === JSON.stringify({repo: 'someone/charts', path: 'data/chart.json', branch: 'trunk'}));
    check('the branch may be left out, and the file may be at the top',
          JSON.stringify(place('someone/charts/chart.json')) === JSON.stringify({repo: 'someone/charts', path: 'chart.json', branch: ''}));
    check('a place with no file, or one that climbs out with .., is no place',
          place('someone/charts') === null && place('someone/charts/data') === null && place('someone/charts/../x/chart.json') === null
          && place('some one/charts/chart.json') === null);
    const was = w.dataOf(ENV);
    check('without DATA the chart is src/chart.json in REPO, on BRANCH, as it always was',
          was.repo === 'owner/site' && was.path === 'src/chart.json' && was.branch === 'main' && was.media === 'src/media');
    const top = w.dataOf({...ENV, DATA: 'someone/charts/chart.json'});
    check('a chart at the top of its repository keeps its pictures in media/ beside it, on BRANCH',
          top.media === 'media' && top.dir === '' && top.branch === 'main');
    let threw = null;
    try{ w.dataOf({...ENV, DATA: 'nowhere'}); }catch(e){ threw = e; }
    check('a DATA that says no place is a fault of the service, named', threw && threw.status === 500 && /DATA/.test(threw.message));

    const other = fakeGitHub();
    globalThis.fetch = other.fetch;
    const ENV2 = {...ENV, DATA: 'someone/charts/src/chart.json@main'};
    const tok = await w.seal(ENV2, 'session', {login: 'TheOwner', gh: 'tok-owner', exp: Date.now() + 60000});
    const res = await svc.fetch(new Request(SVC + '/save', {method: 'POST', headers: {Authorization: 'Bearer ' + tok, Origin: SITE,
      'Content-Type': 'application/json'}, body: JSON.stringify({base: gitSha(DATA), chart: chartWith(c => c.refs.push({key: 'elsewhere', title: 'Kept in another repository'}))})}), ENV2);
    check('a save goes to the repository DATA names, and to no other',
          res.status === 200 && other.head !== 'c000000' && [...other.reposAsked].join() === 'someone/charts',
          res.status + ' ' + [...(other.reposAsked || [])].join());
    globalThis.fetch = gh.fetch;
  }

  /* Choosing where the chart is kept (0.32.0). A fork starts with no
     chart at all; the owner picks a place from the page, which writes the
     site repository's RIZOMATICA_DATA, and from then on every save goes
     there — at once, before any deploy carries the variable (livePlace). */
  {
    const g = fakeGitHub();
    globalThis.fetch = g.fetch;
    const tok = await w.seal(ENV, 'session', {login: 'TheOwner', gh: 'tok-owner', exp: Date.now() + 60000});
    const ed = await w.seal(ENV, 'session', {login: 'someone', gh: 'tok-other', exp: Date.now() + 60000});
    const H = t => ({Authorization: 'Bearer ' + t, Origin: SITE, 'Content-Type': 'application/json'});
    const get = (p, t) => svc.fetch(new Request(SVC + p, {headers: H(t)}), ENV);
    const send = (p, t, b) => svc.fetch(new Request(SVC + p, {method: 'POST', headers: H(t), body: JSON.stringify(b)}), ENV);

    let res, got;
    // Where a fork's chart is before its first Save: nowhere, which is a
    // chart with nothing in it.
    g.variables.set('RIZOMATICA_DATA', 'owner/site/data/chart.json@main');
    res = await get('/me', tok); got = await res.json();
    check('a place with no chart yet is the empty chart, named as nothing, and /me says where it is',
          res.status === 200 && got.sha === w.NO_CHART && got.data === 'owner/site/data/chart.json@main', JSON.stringify(got));
    const first = w.chartText({nodes: [{id: 'a', label: 'The first entry'}]});
    res = await send('/save', tok, {base: w.NO_CHART, chart: first});
    got = await res.json();
    check('the first Save there makes the file, data/ and all, and leaves src/chart.json as it was',
          res.status === 200 && g.dataAt(g.head, 'data/chart.json') === first && g.dataAt(g.head) === DATA
          , res.status + ' ' + JSON.stringify(got));
    check('a commit to the site\'s own repository publishes itself, so nothing else is asked',
          got.published === undefined && g.dispatches.length === 0);

    // The list of places.
    res = await get('/places', tok); got = await res.json();
    check('the owner is told every repository the app may write to, and where the chart is now',
          res.status === 200 && got.data === 'owner/site/data/chart.json@main'
          && got.places.map(p => p.repo + '@' + p.branch).join() === 'owner/site@main,TheOwner/charts@trunk'
          && got.places[1].private === true && /installations\/7$/.test(got.manage), JSON.stringify(got));
    res = await get('/places', ed);
    check('and nobody else is', res.status === 403, res.status);

    // A move takes the chart and its pictures, in one commit.
    const picture = Buffer.from('a picture, to be moved');
    const ref = 'media/' + nodeCrypto.createHash('sha256').update(picture).digest('hex') + '.png';
    const withPic = w.chartText({nodes: [{id: 'a', label: 'The first entry'}], media: [{key: 'p', name: 'p', kind: 'image', src: ref}]});
    res = await send('/save', tok, {base: gitSha(first), chart: withPic, media: {[ref]: picture.toString('base64')}});
    check('(a picture is saved beside it)', res.status === 200 && g.mediaAt(g.head, 'data/').size === 1, res.status);
    const commits = g.commits.size;
    res = await send('/place', tok, {data: 'owner/site/elsewhere/chart.json', mode: 'move'});
    got = await res.json();
    const moved = g.mediaAt(g.head, 'elsewhere/');
    check('a move copies the chart and the pictures it names to the new place, in one commit, and says where it is now',
          res.status === 200 && got.data === 'owner/site/elsewhere/chart.json@main' && g.commits.size === commits + 1
          && g.dataAt(g.head, 'elsewhere/chart.json') === withPic && moved.size === 1
          && Buffer.compare(Buffer.from(moved.values().next().value), picture) === 0 && got.sha === gitSha(withPic),
          res.status + ' ' + JSON.stringify(got));
    check('the site repository\'s variable now names it, and the site is asked to publish again',
          g.variables.get('RIZOMATICA_DATA') === 'owner/site/elsewhere/chart.json@main' && got.published === true && g.dispatches.join() === 'main+service', g.dispatches.join());
    res = await send('/save', tok, {base: got.sha, chart: edit(withPic, c => c.nodes.push({id: 'b', label: 'After the move'}))});
    check('a save right after goes to the new place', res.status === 200 && /After the move/.test(g.dataAt(g.head, 'elsewhere/chart.json'))
          && !/After the move/.test(g.dataAt(g.head, 'data/chart.json')), res.status);
    res = await send('/place', tok, {data: 'owner/site/data/chart.json@main', mode: 'move'});
    got = await res.json();
    check('a move onto a place that already holds a chart is refused, and nothing is written',
          res.status === 409 && /already holds a chart/.test(got.error) && g.variables.get('RIZOMATICA_DATA') === 'owner/site/elsewhere/chart.json@main',
          res.status + ' ' + JSON.stringify(got));
    res = await send('/place', tok, {data: 'owner/site/data/chart.json', mode: 'use'});
    got = await res.json();
    check('opening the chart kept there instead switches to it, and hands it over',
          res.status === 200 && got.sha === gitSha(withPic) && got.chart === withPic && g.variables.get('RIZOMATICA_DATA') === 'owner/site/data/chart.json@main',
          res.status + ' ' + JSON.stringify(got).slice(0, 200));
    res = await send('/place', tok, {data: 'owner/site/data/chart.json@main', mode: 'use'});
    got = await res.json();
    check('choosing where it already is changes nothing', res.status === 200 && got.unchanged === true && g.dispatches.length === 2);
    for(const [b, why] of [[{data: 'nowhere', mode: 'move'}, 'no place'], [{data: 'owner/site/x/chart.json', mode: 'copy'}, 'no way of moving']]){
      res = await send('/place', tok, b);
      check('a place that is ' + why + ' is refused', res.status === 400, res.status);
    }
    res = await send('/place', ed, {data: 'owner/site/x/chart.json', mode: 'use'});
    check('only the owner may move the chart', res.status === 403, res.status);
    g.variablesAllowed = false;
    res = await send('/place', tok, {data: 'owner/site/y/chart.json', mode: 'use'});
    got = await res.json();
    check('an app without the Variables permission is told which permission it lacks',
          res.status === 403 && /Variables permission/.test(got.error), res.status + ' ' + JSON.stringify(got));
    check('and a token that may not read the variable saves where the service was deployed to',
          (await w.livePlace(ENV, 'tok-owner')).DATA === undefined);
    g.variablesAllowed = true;

    // Kept in another repository, a save asks the site to publish again.
    g.variables.set('RIZOMATICA_DATA', 'TheOwner/charts/chart.json@main');
    const before = g.dispatches.length;
    res = await send('/save', tok, {base: w.NO_CHART, chart: first});
    got = await res.json();
    check('a save kept in another repository asks the site to publish again, and says it did',
          res.status === 200 && got.published === true && g.dispatches.length === before + 1 && g.dataAt(g.head, 'chart.json') === first,
          res.status + ' ' + JSON.stringify(got));
    g.dispatchAllowed = false;
    res = await send('/save', tok, {base: gitSha(first), chart: edit(first, c => c.nodes.push({id: 'c', label: 'Unpublished'}))});
    got = await res.json();
    check('and a token that may not run the workflow still saves, and is told the site did not follow',
          res.status === 200 && got.published === false, res.status + ' ' + JSON.stringify(got));
    g.dispatchAllowed = true;

    /* A chart of thirty pictures moved (the fourth review). Within
       one repository the pictures are named by the blobs they are; to
       another they are carried in parts, each request to the service
       making fewer than the fifty requests a Worker may make. */
    g.variables.set('RIZOMATICA_DATA', 'owner/site/many/chart.json@main');
    const pics = Array.from({length: 30}, (_, k) => Buffer.from('picture number ' + k));
    const refs = pics.map(b => 'media/' + nodeCrypto.createHash('sha256').update(b).digest('hex') + '.png');
    const many = w.chartText({nodes: [{id: 'a', label: 'Thirty pictures'}],
                              media: refs.map((src, k) => ({key: 'p' + k, name: 'p' + k, kind: 'image', src}))});
    res = await send('/save', tok, {base: w.NO_CHART, chart: many,
                                    media: Object.fromEntries(refs.map((r, k) => [r, pics[k].toString('base64')]))});
    check('(a chart of thirty pictures is saved)', res.status === 200 && g.mediaAt(g.head, 'many/').size === 30, res.status);
    let asks = 0;
    const counted = g.fetch;
    globalThis.fetch = (u, i) => { asks++; return counted(u, i); };
    const blobsBefore = g.pictureBlobs, commitsBefore = g.commits.size;
    asks = 0;
    res = await send('/place', tok, {data: 'owner/site/many2/chart.json@main', mode: 'move'});
    got = await res.json();
    check('a move within one repository names the pictures\' blobs, in one commit, sending none of them again',
          res.status === 200 && !got.more && g.pictureBlobs === blobsBefore && g.commits.size === commitsBefore + 1
          && g.mediaAt(g.head, 'many2/').size === 30 && g.dataAt(g.head, 'many2/chart.json') === many && asks < 50,
          res.status + ' ' + asks + ' ' + JSON.stringify(got));
    const parts = [];
    for(let n = 0; n < 10; n++){
      asks = 0;
      res = await send('/place', tok, {data: 'TheOwner/charts/far/chart.json@main', mode: 'move'});
      got = await res.json();
      parts.push(asks + (got.more ? '+' + got.left : ''));
      if(res.status !== 200 || !got.more) break;
    }
    check('a move to another repository goes in parts, each under the fifty requests a Worker may make, and ends with the chart',
          res.status === 200 && !got.more && parts.length === Math.ceil(30 / w.MOVE_PICTURES)
          && parts.every(p => parseInt(p, 10) < 50) && g.dataAt(g.head, 'far/chart.json') === many
          && g.mediaAt(g.head, 'far/').size === 30 && g.variables.get('RIZOMATICA_DATA') === 'TheOwner/charts/far/chart.json@main',
          res.status + ' ' + parts.join(' ') + ' ' + JSON.stringify(got));
    check('and until the last part the place is not changed, so a move cut short leaves the chart where it was',
          parts.slice(0, -1).every(p => p.includes('+')));
    globalThis.fetch = g.fetch;
    globalThis.fetch = gh.fetch;
  }

  /* A picture beside the chart is answered to the site's own pages only,
     from the repository the chart is kept in, a clip's range passed on. */
  {
    const H = 'a'.repeat(64);
    const seen = [];
    const before = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
      seen.push({url: String(input), range: init && init.headers && init.headers.Range});
      return init && init.headers && init.headers.Range
        ? new Response('abc', {status: 206, headers: {'Content-Range': 'bytes 0-2/10', 'Content-Length': '3'}})
        : new Response('png-bytes', {status: 200, headers: {'Content-Length': '9'}});
    };
    const mcall = (p, headers) => svc.fetch(new Request(SVC + p, {headers: headers || {}}), ENV);
    r = await mcall('/media/' + H + '.png', {Referer: SITE + '/'});
    const got = await r.text();
    check('a picture asked for from the site is answered, from the chart\'s repository, as what it is',
          r.status === 200 && got === 'png-bytes' && r.headers.get('Content-Type') === 'image/png' &&
          seen[0] && seen[0].url === `https://raw.githubusercontent.com/${ENV.REPO}/main/src/media/${H}.png`, JSON.stringify(seen));
    r = await mcall('/media/' + H + '.mp4', {Referer: SITE + '/', Range: 'bytes=0-2'});
    check('and a clip\'s part as a part', r.status === 206 && r.headers.get('Content-Range') === 'bytes 0-2/10' && seen[1].range === 'bytes=0-2',
          JSON.stringify(seen[1]));
    const asked = seen.length;
    r = await mcall('/media/' + H + '.png', {Referer: 'https://elsewhere.example/page'});
    const elsewhere = r.status;
    r = await mcall('/media/' + H + '.png');
    check('a page of another site, or none, is refused, and the repository is not asked',
          elsewhere === 403 && r.status === 403 && seen.length === asked, elsewhere + ' ' + r.status);
    r = await mcall('/media/' + H + '.svg', {Referer: SITE + '/'});
    check('and nothing but a picture, a clip or a face named by its bytes is passed on', r.status === 404, String(r.status));
    r = await svc.fetch(new Request(SVC + '/cloud/gdrive/file/pic1?mark=x', {headers: {Referer: 'https://elsewhere.example/'}}), ENV);
    check('a drive\'s file asked for from another site is refused before anything else', r.status === 403, String(r.status));
    r = await mcall('/media/' + H + '.png', {Referer: SITE + '/'});
    check('with nowhere to keep copies, the file is passed on as final', /immutable/.test(r.headers.get('Cache-Control')));

    /* The copies made for showing (tools/bake.py), in KV. */
    const P = w.COPY_PART;
    const store = new Map();
    const COPIES = {
      getWithMetadata: async k => store.has(k) ? {value: store.get(k).value, metadata: store.get(k).metadata} : {value: null, metadata: null},
      get: async k => store.has(k) ? store.get(k).value : null
    };
    const CENV = {...ENV, COPIES};
    const ab = b => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
    store.set('copy:' + H + '.png', {value: ab(Buffer.from('webp-copy')), metadata: {type: 'image/webp', size: 9, parts: 1}});
    const ccall = (p, headers, env) => svc.fetch(new Request(SVC + p, {headers: headers || {}}), env || CENV);
    let n = seen.length;
    r = await ccall('/media/' + H + '.png', {Referer: SITE + '/'});
    check('a file with a copy is shown as its copy, kept for good, and the repository is not asked',
          r.status === 200 && await r.text() === 'webp-copy' && r.headers.get('Content-Type') === 'image/webp'
          && /immutable/.test(r.headers.get('Cache-Control')) && seen.length === n, r.status + ' ' + r.headers.get('Content-Type'));
    r = await ccall('/media/' + 'b'.repeat(64) + '.png', {Referer: SITE + '/'});
    check('one with no copy yet is passed on as it is, and only for a while',
          r.status === 200 && await r.text() === 'png-bytes' && r.headers.get('Cache-Control') === 'public, max-age=300');
    const big = Buffer.alloc(P + 10);
    for(let i = 0; i < big.length; i += 4096) big[i] = (i / 4096) & 255;
    store.set('copy:' + H + '.mp4:1', {value: ab(big.subarray(P))});
    store.set('copy:' + H + '.mp4', {value: ab(big.subarray(0, P)), metadata: {type: 'video/mp4', size: big.length, parts: 2}});
    r = await ccall('/media/' + H + '.mp4', {Referer: SITE + '/', Range: 'bytes=' + (P + 2) + '-'});
    let part = Buffer.from(await r.arrayBuffer());
    check('a part of a copy kept in parts comes from the part it is in',
          r.status === 206 && r.headers.get('Content-Range') === `bytes ${P + 2}-${P + 9}/${P + 10}` && part.equals(big.subarray(P + 2)),
          r.status + ' ' + r.headers.get('Content-Range'));
    r = await ccall('/media/' + H + '.mp4', {Referer: SITE + '/', Range: 'bytes=' + (P - 4) + '-' + (P + 4)});
    part = Buffer.from(await r.arrayBuffer());
    check('and a range across two parts is answered up to the end of the first',
          r.status === 206 && r.headers.get('Content-Range') === `bytes ${P - 4}-${P - 1}/${P + 10}` && part.equals(big.subarray(P - 4, P)),
          r.headers.get('Content-Range'));
    r = await ccall('/media/' + H + '.mp4', {Referer: SITE + '/'});
    check('the whole of it is the parts one after the other',
          r.status === 200 && Buffer.from(await r.arrayBuffer()).equals(big) && r.headers.get('Content-Length') === String(P + 10));
    r = await ccall('/media/' + H + '.mp4', {Referer: SITE + '/', Range: 'bytes=' + (P + 20) + '-'});
    check('and past its end is a 416', r.status === 416 && r.headers.get('Content-Range') === `bytes */${P + 10}`, String(r.status));

    n = seen.length;
    r = await ccall('/media/' + H + '.png?original', {Referer: SITE + '/'});
    const none = r.status;
    r = await ccall('/media/' + H + '.png?original', {Referer: SITE + '/', Authorization: 'Bearer ' + await session('Someone')});
    check('the original is not for a reader, signed in or not, and the repository is not asked',
          none === 403 && r.status === 403 && seen.length === n, none + ' ' + r.status);
    r = await ccall('/media/' + H + '.png?original', {Referer: SITE + '/', Authorization: 'Bearer ' + await session('TheOwner')});
    check('the owner has it, from the repository, and it is not kept on the way',
          r.status === 200 && await r.text() === 'png-bytes' && r.headers.get('Content-Type') === 'image/png'
          && /no-store/.test(r.headers.get('Cache-Control')) && seen.length === n + 1, r.status + ' ' + r.headers.get('Cache-Control'));

    /* Too many files a minute from one address are refused, a clip's later parts not counted. */
    const counted = [];
    let room = 2;
    const LENV = {...CENV, MEDIA_LIMIT: {limit: async ({key}) => { counted.push(key); return {success: room-- > 0}; }}};
    const lcall = h => svc.fetch(new Request(SVC + '/media/' + H + '.png', {headers: Object.assign({Referer: SITE + '/', 'CF-Connecting-IP': '203.0.113.5'}, h || {})}), LENV);
    const a = (await lcall()).status, b = (await lcall()).status, later = (await lcall({Range: 'bytes=5-'})).status;
    r = await lcall();
    check('past the limit an address is refused for a minute, and a clip\'s later part is not counted',
          a === 200 && b === 200 && later === 206 && r.status === 429 && r.headers.get('Retry-After') === '60'
          && counted.length === 3 && counted.every(k => k === '203.0.113.5'), [a, b, later, r.status, counted.length].join(' '));
    r = await lcall({Referer: 'https://elsewhere.example/'});
    check('and a page of another site is refused before it is counted', r.status === 403 && counted.length === 3);
    globalThis.fetch = before;
  }

  /* Sign-in set up by one button (setup.js): GitHub makes the app from a
     manifest, and its keys come back here rather than through anybody's
     clipboard. Anybody can open /setup; only an owner's app is kept. */
  {
    const store = new Map();
    const APP_KEYS = {get: async k => store.has(k) ? store.get(k) : null, put: async (k, v) => { store.set(k, v); }};
    const SENV = {...ENV, APP_KEYS}; delete SENV.GITHUB_CLIENT_ID; delete SENV.GITHUB_CLIENT_SECRET;
    const {privateKey: pem} = nodeCrypto.generateKeyPairSync('rsa', {modulusLength: 2048,
      privateKeyEncoding: {type: 'pkcs1', format: 'pem'}, publicKeyEncoding: {type: 'spki', format: 'pem'}});
    const made = {'code-mine': 'owner', 'code-stranger': 'stranger', 'code-again': 'TheOwner'};
    const deleted = [], before = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
      const u = new URL(String(input)), method = (init && init.method) || 'GET';
      if(u.host === 'api.github.com' && u.pathname === '/users/owner') return new Response(JSON.stringify({type: 'User'}));
      const m = /^\/app-manifests\/([\w-]+)\/conversions$/.exec(u.pathname);
      if(m && method === 'POST'){
        if(!made[m[1]]) return new Response('{}', {status: 404});
        return new Response(JSON.stringify({id: 42, slug: 'rizomatica-' + m[1], client_id: 'Iv1.made', client_secret: 'made-secret',
          webhook_secret: null, pem, owner: {login: made[m[1]]}}), {status: 201});
      }
      if(u.pathname === '/app' && method === 'DELETE'){ deleted.push(init.headers.Authorization); return new Response(null, {status: 204}); }
      return before(input, init);
    };
    const scall = (p, env) => svc.fetch(new Request(SVC + p), env || SENV);
    r = await scall('/login?remember=1&origin=' + encodeURIComponent(SITE));
    body = await r.json();
    check('a service with no app says where to set sign-in up', r.status === 503 && body.error.includes(SVC + '/setup'), JSON.stringify(body));
    r = await scall('/setup');
    let html = await r.text();
    const form = /action="([^"]+)"[^>]*><input type="hidden" name="manifest" value="([^"]+)"/.exec(html);
    const unq = v => v.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
    const manifest = form && JSON.parse(unq(form[2]));
    const action = form && new URL(unq(form[1]));
    check('/setup offers GitHub the app with this service\'s addresses and the permissions it needs',
          r.status === 200 && !!manifest && action.host === 'github.com' && action.pathname === '/settings/apps/new'
          && manifest.callback_urls[0] === SVC + '/callback' && manifest.redirect_url === SVC + '/setup/back'
          && manifest.public === true && manifest.default_permissions.contents === 'write'
          && manifest.default_permissions.actions_variables === 'write' && manifest.hook_attributes.active === false,
          r.status + ' ' + (form ? form[2].slice(0, 200) : html.slice(0, 200)));
    const state = action && action.searchParams.get('state');
    r = await scall('/setup/back?code=code-mine&state=forged');
    check('a return without the service\'s own state is refused', r.status === 400 && store.size === 0);
    r = await scall('/setup/back?code=code-stranger&state=' + encodeURIComponent(state));
    html = await r.text();
    check('an app somebody else made is deleted, and nothing is kept', r.status === 403 && deleted.length === 1 && store.size === 0
          && /stranger/.test(html), r.status + ' ' + deleted.length);
    r = await scall('/setup/back?code=code-mine&state=' + encodeURIComponent(state));
    const kept = store.get(w.KEPT_APP);
    check('the owner\'s app is kept, sealed, and the owner is sent to install it',
          r.status === 302 && r.headers.get('Location') === 'https://github.com/apps/rizomatica-code-mine/installations/new'
          && typeof kept === 'string' && !kept.includes('made-secret') && !kept.includes('PRIVATE KEY'),
          r.status + ' ' + r.headers.get('Location'));
    r = await scall('/login?remember=1&origin=' + encodeURIComponent(SITE));
    const loginTo = r.status === 302 ? new URL(r.headers.get('Location')) : null;
    check('and sign-in then goes to GitHub as that app', !!loginTo && loginTo.searchParams.get('client_id') === 'Iv1.made', String(r.status));
    const full = await w.withKeptApp(SENV);
    check('the app\'s own key comes with it, so editors\' saves work too', full.GITHUB_APP_ID === '42' && full.GITHUB_APP_PRIVATE_KEY === pem);
    r = await scall('/setup/back?code=code-again&state=' + encodeURIComponent(state));
    check('a second app is not made over the first', r.status === 409 && store.get(w.KEPT_APP) === kept, String(r.status));
    r = await scall('/setup');
    check('and /setup then only says sign-in is set up', r.status === 200 && /is set up/.test(await r.text()) );
    const mine = await w.withKeptApp({...SENV, GITHUB_CLIENT_ID: 'Iv1.mine', GITHUB_CLIENT_SECRET: 'mine'});
    check('a Secret set by hand wins over the kept app', mine.GITHUB_CLIENT_ID === 'Iv1.mine' && mine.GITHUB_CLIENT_SECRET === 'mine');
    const other = await w.withKeptApp({...SENV, SESSION_SECRET: ENV.SESSION_SECRET + 'x'});
    check('and the kept keys open only with the service\'s own SESSION_SECRET', !other.GITHUB_CLIENT_ID);
    globalThis.fetch = before;
  }

  /* The configuration. The three secrets live in Cloudflare; written into
     wrangler.toml they would be public, and would collide with the real
     ones. It happened once, with placeholder values. */
  const toml = fs.readFileSync(path.join(ROOT, 'worker', 'wrangler.toml'), 'utf8');
  const leaked = ['GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET', 'SESSION_SECRET', 'FILE_MARK_SECRET', 'GITHUB_APP_PRIVATE_KEY',
                  'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_API_KEY', 'GOOGLE_PICKER_KEY', 'GOOGLE_APP_ID', 'YANDEX_CLIENT_ID', 'YANDEX_CLIENT_SECRET']
    .filter(k => new RegExp('^\\s*' + k + '\\s*=', 'm').test(toml));
  check('wrangler.toml sets none of the service\'s secrets', leaked.length === 0, leaked.join(', '));

  /* A secret missing in Cloudflare is named, not reported as a failure of
     the service — the first sign-in on the real site came back as "the save
     service failed." and said nothing about where to look. */
  const bare = {...ENV}; delete bare.SESSION_SECRET;
  r = await svc.fetch(new Request(SVC + '/login?origin=' + encodeURIComponent(SITE)), bare);
  body = await r.json();
  check('a missing secret is named by the service', r.status === 503 && /SESSION_SECRET/.test(body.error), JSON.stringify(body));
  check('and no configured value is in the answer, only names',
        [bare.GITHUB_CLIENT_ID, bare.GITHUB_CLIENT_SECRET, bare.OWNERS].every(v => !body.error.includes(v)));
  r = await svc.fetch(new Request(SVC + '/me'), {...ENV, SESSION_SECRET: 'short'});
  body = await r.json();
  check('a SESSION_SECRET too short to count is named too', r.status === 503 && /SESSION_SECRET/.test(body.error));

  // What a merge names each list's records by covers every list the schema has.
  {
    const schema = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'site', 'chart.schema.json'), 'utf8'));
    const lists = Object.keys(schema.properties).filter(k => schema.properties[k].type === 'array');
    check('every list of the schema is one a merge knows how to name, and no other',
          JSON.stringify(lists.slice().sort()) === JSON.stringify(Object.keys(w.CHART_LISTS).sort())
          && JSON.stringify(w.CHART_KEYS) === JSON.stringify(Object.keys(schema.properties)),
          JSON.stringify({lists, merge: Object.keys(w.CHART_LISTS)}));
  }

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
