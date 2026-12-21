import {list} from './config.js';
import {dataOf} from './place.js';
import {PASSED_ON} from './clouds/index.js';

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

/* GET /media/<sha256>.<ext>: a picture beside the chart, from the repository
   it is kept in. The name is the hash of the bytes, so Cloudflare keeps it. */
export async function mediaFile(env, request, url){
  const m = MEDIA_FILE.exec(url.pathname);
  if(!m) return new Response('not found', {status: 404});
  if(!fromTheSite(env, request, url)) return new Response(NOT_HERE, {status: 403, headers: {'Cache-Control': 'no-store'}});
  const d = dataOf(env);
  const headers = {};
  const range = request.headers.get('Range');
  if(range) headers.Range = range;
  const res = await fetch(`https://raw.githubusercontent.com/${d.repo}/${encodeURIComponent(d.branch)}/${d.media}/${m[1]}`,
    {headers, cf: {cacheEverything: true, cacheTtl: 31536000}});
  if(!res.ok && res.status !== 206) return new Response('not found', {status: res.status === 416 ? 416 : 404, headers: PASSED_ON});
  const out = Object.assign({}, PASSED_ON, {'Content-Type': MEDIA_TYPE[m[2]], 'Cache-Control': 'public, max-age=31536000, immutable'});
  for(const k of ['Content-Length', 'Content-Range', 'Accept-Ranges']){
    const v = res.headers.get(k);
    if(v) out[k] = v;
  }
  return new Response(res.body, {status: res.status, headers: out});
}
