import {CLOUDS, PASSED_ON, kindOfMime} from './index.js';
import {megaTypeOf} from './mega.js';
import {httpError} from '../http.js';
import {fileMarkOk} from '../seal.js';
/* ---- DROPBOX (the owner's list of 5.12) ---------------------------------
 *
 * Dropbox's API is RPC: every call a POST with a JSON body, and an error
 * of the call itself a 409 with what went wrong in the body — which is
 * how "this file already has a link" is said, and so is read here rather
 * than by cloudApi. A picked file is shared by a link anyone can open,
 * and readers are answered from that link with no account: the link
 * with `raw=1` is the file itself. */
export const DROPBOX_LINK = /^https:\/\/www\.dropbox\.com\/(?:scl\/fi|s)\/[A-Za-z0-9_-]+\/[^?#\s]{1,300}(?:\?[A-Za-z0-9_=&.-]{0,300})?$/;
export async function dropboxApi(path, token, body, soft){
  const init = {method: 'POST', headers: {'Authorization': 'Bearer ' + token}};
  // A call with no arguments sends no body at all: "null" is refused.
  if(body !== null){ init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(body); }
  const res = await fetch('https://api.dropboxapi.com/2/' + path, init);
  if(res.status === 401) throw httpError(409, 'the drive no longer accepts this connection; connect it again.');
  if(res.status === 409 && soft) return {error: await res.json().catch(() => ({}))};
  if(!res.ok) throw httpError(502, `the drive answered ${res.status}.`);
  return res.json();
}
export async function dropboxShare(at, path){
  const made = await dropboxApi('sharing/create_shared_link_with_settings', at,
    {path, settings: {requested_visibility: 'public', audience: 'public', access: 'viewer'}}, true);
  let url = made && !made.error ? made.url : null;
  if(!url){
    const e = made && made.error && made.error.error;
    url = e && e.shared_link_already_exists && e.shared_link_already_exists.metadata
      ? e.shared_link_already_exists.metadata.url : null;
  }
  if(!url){
    const got = await dropboxApi('sharing/list_shared_links', at, {path, direct_only: true}, true);
    const l = got && !got.error && (got.links || []).find(x => x && x.link_permissions &&
      x.link_permissions.resolved_visibility && x.link_permissions.resolved_visibility['.tag'] === 'public');
    url = l ? l.url : null;
  }
  return typeof url === 'string' && DROPBOX_LINK.test(url) ? url : null;
}
/* The file of a link: `raw=1` in place of `dl=0`, which Dropbox answers
   with the file (by way of its content host), not with its page. */
export function dropboxRawOf(link){
  if(!DROPBOX_LINK.test(String(link || ''))) return null;
  const u = new URL(link);
  u.searchParams.delete('dl');
  u.searchParams.set('raw', '1');
  return u.toString();
}
export async function dropboxFile(env, request, url){
  const open = Object.assign({}, PASSED_ON);
  const no = new Response('not found', {status: 404, headers: open});
  if(!CLOUDS.dropbox.ready(env)) return no;
  const link = url.searchParams.get('link') || '';
  const raw = dropboxRawOf(link);
  if(!raw || !await fileMarkOk(env, 'dropbox', link, url.searchParams.get('mark'))) return no;
  // What the chart may show, from the name the link carries: nothing that would run.
  const type = megaTypeOf(decodeURIComponent(new URL(link).pathname.split('/').pop() || ''));
  if(!kindOfMime(type)) return no;
  const headers = {};
  const range = request.headers.get('Range');
  if(range) headers.Range = range;
  const res = await fetch(raw, {headers, redirect: 'follow'});
  if(!res.ok && res.status !== 206) return new Response('not found', {status: res.status === 416 ? 416 : 404, headers: open});
  const out = Object.assign({}, open, {'Content-Type': type});
  for(const k of ['Content-Length', 'Content-Range', 'Accept-Ranges', 'ETag', 'Last-Modified']){
    const v = res.headers.get(k);
    if(v) out[k] = v;
  }
  return new Response(res.body, {status: res.status, headers: out});
}
