import {dec, list} from './config.js';

/* ---- GitHub ---------------------------------------------------------- */

export function httpError(status, message){ const e = new Error(message); e.status = status; return e; }

/* A request's body as JSON, read no further than `max` bytes. The header
   that says how long a body is was all this used to ask, and a client may
   leave it out or say anything in it — a chunked upload has none — so the
   bytes are counted as they arrive, and the read stops at the limit. */
export async function readJson(request, max, what){
  const said = Number(request.headers.get('Content-Length') || 0);
  if(said > max) throw httpError(413, `${what} is too large.`);
  const parts = [];
  let got = 0;
  if(request.body){
    const reader = request.body.getReader();
    for(;;){
      const {done, value} = await reader.read();
      if(done) break;
      got += value.byteLength;
      if(got > max){ try{ await reader.cancel(); }catch(e){} throw httpError(413, `${what} is too large.`); }
      parts.push(value);
    }
  }
  const all = new Uint8Array(got);
  let at = 0;
  for(const p of parts){ all.set(p, at); at += p.byteLength; }
  try{ return JSON.parse(dec.decode(all)); }catch(e){ throw httpError(400, `${what} is not JSON.`); }
}

/* ---- HTTP ------------------------------------------------------------ */

export function json(body, status, headers){
  return new Response(JSON.stringify(body), {status: status || 200,
    headers: Object.assign({'Content-Type': 'application/json', 'Cache-Control': 'no-store'}, headers || {})});
}
export function cors(env, request){
  const origin = request.headers.get('Origin');
  if(!origin || list(env.ALLOWED_ORIGINS).indexOf(origin) < 0) return {};
  return {'Access-Control-Allow-Origin': origin, 'Vary': 'Origin',
          'Access-Control-Allow-Headers': 'Authorization, Content-Type, Range',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Max-Age': '600'};
}
/* A page that only ever runs our own script, and that no one can frame. */
export function page(html, status, policy, referrer){
  return new Response('<!doctype html><meta charset="utf-8"><title>Encyclopedia Rizomatica sign-in</title>' + html,
    {status: status || 200, headers: {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store',
      'Content-Security-Policy': policy || "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors 'none'",
      'Referrer-Policy': referrer || 'no-referrer'}});
}
export const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
