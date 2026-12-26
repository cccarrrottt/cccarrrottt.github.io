import {list} from './config.js';
import {dataOf} from './place.js';
import {PASSED_ON} from './clouds/index.js';
import {roleHere} from './auth.js';
import {unseal} from './seal.js';
import {appReading} from './reading.js';

/* Files the chart shows are answered only to its own site's pages, so they
   cannot be drawn on another site from here. The asking page is the Origin
   or, for a picture or a clip, the Referer browsers send by default. */
export function fromTheSite(env, request, url){
  let from = request.headers.get('Origin') || '';
  if(!from){ try{ from = new URL(request.headers.get('Referer') || '').origin; }catch(e){ from = ''; } }
  return !!from && (list(env.ALLOWED_ORIGINS).indexOf(from) >= 0 || (url && from === url.origin));
}
export const NOT_HERE = 'the chart\'s files are shown on its own site.';

const MEDIA_FILE = /^\/media\/([0-9a-f]{64}\.(png|jpg|gif|webp|avif|bmp|ico|webm|mp4|ogv|mov|ttf|otf|woff2?))$/;
const MEDIA_TYPE = {png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif',
  bmp: 'image/bmp', ico: 'image/x-icon', webm: 'video/webm', mp4: 'video/mp4', ogv: 'video/ogg', mov: 'video/quicktime',
  ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2'};

/* A file's copy for showing (tools/bake.py) is kept in KV under its name,
   in parts of COPY_PART past the first: `copy:<name>`, `copy:<name>:1`, … */
export const COPY_PART = 20 * 1024 * 1024;
const FINAL = 'public, max-age=31536000, immutable';
/* Until its copy is made a file is passed on as it is, and not for long:
   the copy will take its place under the same name. */
const FOR_NOW = 'public, max-age=300';

/* GET /media/<sha256>.<ext>: what the site shows of a file beside the chart.
   With `?original`, and only for the owner or an editor, the file itself. */
export async function mediaFile(env, request, url){
  const m = MEDIA_FILE.exec(url.pathname);
  if(!m) return new Response('not found', {status: 404});
  if(!fromTheSite(env, request, url)) return new Response(NOT_HERE, {status: 403, headers: {'Cache-Control': 'no-store'}});
  if(await tooMany(env, request)) return new Response(TOO_MANY, {status: 429, headers: Object.assign({}, PASSED_ON, {'Cache-Control': 'no-store', 'Retry-After': '60'})});
  if(url.searchParams.has('original')){
    if(!await mayHaveOriginals(env, request)) return new Response('only the chart\'s owner and editors have the originals.', {status: 403, headers: Object.assign({}, PASSED_ON, {'Cache-Control': 'no-store'})});
    return original(env, request, m, 'private, no-store');
  }
  if(env.COPIES){
    const copy = await copyFile(env.COPIES, m[1], request.headers.get('Range'));
    if(copy) return copy;
    return original(env, request, m, FOR_NOW);
  }
  return original(env, request, m, FINAL);
}

/* A reader looking at the chart asks for each file once; a script taking all
   of them asks for many a minute (MEDIA_LIMIT, per address). A clip's later
   parts are not counted, so playing one costs a request. */
export const TOO_MANY = 'too many files asked for at once; wait a minute.';
async function tooMany(env, request){
  if(!env.MEDIA_LIMIT) return false;
  const range = request.headers.get('Range');
  if(range && !/^bytes=0-/.test(range.trim())) return false;
  const who = request.headers.get('CF-Connecting-IP') || 'nobody';
  try{ return !(await env.MEDIA_LIMIT.limit({key: who})).success; }catch(e){ return false; }
}

/* A session is read, never renewed: an answer that is a file cannot hand
   the page a renewed one. */
async function mayHaveOriginals(env, request){
  const t = /^Bearer\s+(.+)$/.exec(request.headers.get('Authorization') || '');
  const s = t && await unseal(env, 'session', t[1]);
  return !!(s && await roleHere(env, s.login, s.gh));
}

async function original(env, request, m, cache){
  const d = dataOf(env);
  const headers = {};
  const range = request.headers.get('Range');
  if(range) headers.Range = range;
  // The app's read, so the files may be kept in a private repository.
  const token = await appReading(env, d.repo, 'contents');
  if(token) headers.Authorization = 'token ' + token;
  const res = await fetch(`https://raw.githubusercontent.com/${d.repo}/${encodeURIComponent(d.branch)}/${d.media}/${m[1]}`,
    {headers, cf: {cacheEverything: true, cacheTtl: 31536000}});
  if(!res.ok && res.status !== 206) return new Response('not found', {status: res.status === 416 ? 416 : 404, headers: PASSED_ON});
  const out = Object.assign({}, PASSED_ON, {'Content-Type': MEDIA_TYPE[m[2]], 'Cache-Control': cache});
  for(const k of ['Content-Length', 'Content-Range', 'Accept-Ranges']){
    const v = res.headers.get(k);
    if(v) out[k] = v;
  }
  return new Response(res.body, {status: res.status, headers: out});
}

/* The copy, or null when none has been made. A Range is answered from the
   one part it starts in, so no answer holds more than a part in memory. */
export async function copyFile(kv, name, range){
  const head = await kv.getWithMetadata('copy:' + name, {type: 'arrayBuffer', cacheTtl: 86400});
  const meta = head && head.metadata;
  if(!head || !head.value || !meta || typeof meta.size !== 'number') return null;
  const size = meta.size, parts = Math.max(1, meta.parts | 0);
  const out = Object.assign({}, PASSED_ON, {'Content-Type': meta.type, 'Cache-Control': FINAL, 'Accept-Ranges': 'bytes'});
  const part = async i => i === 0 ? head.value : kv.get(`copy:${name}:${i}`, {type: 'arrayBuffer', cacheTtl: 86400});
  const r = range && /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if(r && (r[1] !== '' || r[2] !== '')){
    let start, end;
    if(r[1] === ''){ start = Math.max(0, size - Number(r[2])); end = size - 1; }
    else { start = Number(r[1]); end = r[2] === '' ? size - 1 : Math.min(Number(r[2]), size - 1); }
    if(start >= size || start > end) return new Response(null, {status: 416, headers: Object.assign(out, {'Content-Range': `bytes */${size}`})});
    const i = Math.floor(start / COPY_PART);
    end = Math.min(end, (i + 1) * COPY_PART - 1);
    const buf = await part(i);
    if(!buf) return null;
    const bytes = buf.slice(start - i * COPY_PART, end - i * COPY_PART + 1);
    return new Response(bytes, {status: 206, headers: Object.assign(out, {'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(bytes.byteLength)})});
  }
  out['Content-Length'] = String(size);
  if(parts === 1) return new Response(head.value, {status: 200, headers: out});
  let i = 0;
  const body = new ReadableStream({
    async pull(c){
      const buf = await part(i++);
      if(!buf){ c.error(new Error('a part of the copy is missing.')); return; }
      c.enqueue(new Uint8Array(buf));
      if(i >= parts) c.close();
    }
  });
  return new Response(body, {status: 200, headers: out});
}
