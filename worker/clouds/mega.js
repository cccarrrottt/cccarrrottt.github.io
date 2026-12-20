import {session} from '../auth.js';
import {PASSED_ON, kindOfMime} from './index.js';
import MEGA_PICKER_CSS from './mega-picker.frame.css';
import MEGA_PICKER_JS from './mega-picker.frame.js';
import {MAX_SMALL_BODY, STATE_MINUTES, dec, list} from '../config.js';
import {httpError, page, readJson} from '../http.js';
import {fileMark, fileMarkOk, seal, unb64url, unseal} from '../seal.js';

/* ---- MEGA, by a file's public link
   MEGA has no OAuth, but a public link carries the file's id and key, which is
   enough: the service fetches the file and decrypts it (AES-128-CTR). The owner
   pastes the link (POST /cloud/mega/link); the address carries id and key under
   the service's mark. CTR decrypts from any block, so a Range is fetched and
   decrypted as it streams (megaDecryptStream): Safari needs a 206, and seeking
   works. */
export const MEGA_API = 'https://g.api.mega.co.nz/cs';
export const MEGA_MAX = 60 * 1024 * 1024;
/* A free Worker gets 10 ms of CPU per request, so a clip is answered at most
   MEGA_PART at a time and a picture whole only up to MEGA_WHOLE. */
export const MEGA_PART = 2 * 1024 * 1024;
export const MEGA_WHOLE = 4 * 1024 * 1024;
export const MEGA_TYPES = {jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif',
                    bmp: 'image/bmp', mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', ogv: 'video/ogg'};
export function megaLinkParts(link){
  const s = String(link || '').trim();
  const m = /^https:\/\/mega\.(?:nz|io|co\.nz)\/(?:file\/([A-Za-z0-9_-]{8})#([A-Za-z0-9_-]{43})|#!([A-Za-z0-9_-]{8})!([A-Za-z0-9_-]{43}))\/?$/.exec(s);
  return m ? {id: m[1] || m[3], key: m[2] || m[4]} : null;
}
export function megaKeys(key){
  const k = unb64url(key);
  if(k.length !== 32) return null;
  const aes = new Uint8Array(16);
  for(let i = 0; i < 16; i++) aes[i] = k[i] ^ k[i + 16];
  const ctr = new Uint8Array(16);
  ctr.set(k.subarray(16, 24));
  return {aes, ctr};
}
/* AES-CBC without padding, as MEGA writes names: WebCrypto needs padding, so a
   block that decrypts to padding is appended. */
export async function megaUnpaddedCbc(aes, data){
  if(!data.length || data.length % 16) return null;
  const iv = new Uint8Array(16);
  const enck = await crypto.subtle.importKey('raw', aes, 'AES-CBC', false, ['encrypt', 'decrypt']);
  const last = data.subarray(data.length - 16);
  const pad = new Uint8Array(16).fill(16);
  for(let i = 0; i < 16; i++) pad[i] ^= last[i];
  const extra = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-CBC', iv}, enck, pad)).subarray(0, 16);
  const all = new Uint8Array(data.length + 16);
  all.set(data); all.set(extra, data.length);
  return new Uint8Array(await crypto.subtle.decrypt({name: 'AES-CBC', iv}, enck, all));
}
export async function megaAsk(id){
  const res = await fetch(MEGA_API + '?id=' + Math.floor(Math.random() * 1e9), {method: 'POST', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify([{a: 'g', g: 1, ssl: 2, p: id}])});
  const got = res.ok ? await res.json().catch(() => null) : null;
  const f = Array.isArray(got) ? got[0] : null;
  return f && typeof f === 'object' && typeof f.g === 'string' && /^https:\/\//.test(f.g) ? f : null;
}
export async function megaName(keys, at){
  try{
    const plain = await megaUnpaddedCbc(keys.aes, unb64url(at || ''));
    const text = dec.decode(plain || new Uint8Array()).replace(/\0+$/, '');
    if(!/^MEGA\{/.test(text)) return null;
    const attrs = JSON.parse(text.slice(4, text.lastIndexOf('}') + 1));
    return typeof attrs.n === 'string' ? attrs.n : null;
  }catch(e){ return null; }
}
export const megaTypeOf = name => MEGA_TYPES[(/\.([a-z0-9]{2,5})$/i.exec(name || '') || [])[1]?.toLowerCase()] || null;
export async function megaLink(env, request, ctx){
  await session(env, request, ctx, 'owner');
  const body = await readJson(request, MAX_SMALL_BODY, 'the link');
  const p = megaLinkParts(body && body.link);
  if(!p) throw httpError(400, 'that is not a link to a MEGA file (https://mega.nz/file/…#…).');
  const keys = megaKeys(p.key);
  const f = keys && await megaAsk(p.id);
  if(!f) throw httpError(404, 'MEGA does not know that file, or it is not shared.');
  const name = await megaName(keys, f.at);
  if(name === null) throw httpError(400, 'the key in that link does not open the file.');
  const type = megaTypeOf(name);
  if(!type) throw httpError(400, 'only a picture or a clip can be put on the chart.');
  if(Number(f.s) > MEGA_MAX) throw httpError(400, 'that file is larger than the service passes on from MEGA.');
  /* A picture past MEGA_WHOLE is fetched in parts by the owner's page; `size`
     says how many. */
  const ref = p.id + '!' + p.key;
  const self = new URL(request.url).origin;
  return {src: `${self}/cloud/mega/file?id=${p.id}&key=${p.key}&mark=${await fileMark(env, 'mega', ref)}`,
          name, kind: kindOfMime(type), mime: type, size: Number(f.s)};
}
export async function megaFile(env, request, url){
  const open = Object.assign({}, PASSED_ON);
  const no = new Response('not found', {status: 404, headers: open});
  const id = url.searchParams.get('id') || '', key = url.searchParams.get('key') || '';
  if(!/^[A-Za-z0-9_-]{8}$/.test(id) || !/^[A-Za-z0-9_-]{43}$/.test(key)) return no;
  if(!await fileMarkOk(env, 'mega', id + '!' + key, url.searchParams.get('mark'))) return no;
  const keys = megaKeys(key);
  const f = keys && await megaAsk(id);
  if(!f || Number(f.s) > MEGA_MAX) return no;
  const type = megaTypeOf(await megaName(keys, f.at));
  if(!type) return no;
  const size = Number(f.s);
  const part = byteRange(request.headers.get('Range'), size);
  if(part === false){
    return new Response('', {status: 416, headers: Object.assign({}, open, {'Content-Range': `bytes */${size}`})});
  }
  const head = Object.assign({}, open, {'Content-Type': type, 'Accept-Ranges': 'bytes'});
  if(size === 0) return new Response('', {status: 200, headers: Object.assign(head, {'Content-Length': '0'})});
  /* A part is cut to MEGA_PART; a whole file past MEGA_WHOLE is refused rather
     than cut off mid-send. */
  if(!part && size > MEGA_WHOLE) return no;
  const from = part ? part.from : 0, to = part ? Math.min(part.to, part.from + MEGA_PART - 1) : size - 1;
  const block = from - from % 16;
  // MEGA's download address takes the bytes wanted as a last segment, as
  // megajs asks for them.
  const res = await fetch(f.g + '/' + block + '-' + to);
  if(!res.ok || !res.body) return no;
  head['Content-Length'] = String(to - from + 1);
  if(part) head['Content-Range'] = `bytes ${from}-${to}/${size}`;
  return new Response(res.body.pipeThrough(megaDecryptStream(keys, block, from - block, to - from + 1)),
                      {status: part ? 206 : 200, headers: head});
}
/* The single range a Range header asks for: null for the whole file, false past
   the end. */
export function byteRange(header, size){
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(header || '').trim());
  if(!m || (m[1] === '' && m[2] === '')) return null;
  let from, to;
  if(m[1] === ''){ from = Math.max(0, size - Number(m[2])); to = size - 1; }
  else { from = Number(m[1]); to = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1); }
  if(!(from <= to) || from >= size) return false;
  return {from, to};
}
/* AES-CTR over a stream starting at byte `at` (a block start), carrying
   leftovers between pieces; drops `skip` bytes, passes at most `want`. */
export function megaDecryptStream(keys, at, skip, want){
  let carry = new Uint8Array(0), pos = at, k = null;
  const counterAt = p => {
    const c = new Uint8Array(16);
    c.set(keys.ctr.subarray(0, 8));
    new DataView(c.buffer).setBigUint64(8, BigInt(p / 16));
    return c;
  };
  const run = async (bytes, ctl) => {
    if(!bytes.length || want <= 0) return;
    k = k || await crypto.subtle.importKey('raw', keys.aes, 'AES-CTR', false, ['decrypt']);
    let plain = new Uint8Array(await crypto.subtle.decrypt({name: 'AES-CTR', counter: counterAt(pos), length: 64}, k, bytes));
    pos += bytes.length;
    if(skip){ const s = Math.min(skip, plain.length); plain = plain.subarray(s); skip -= s; }
    if(plain.length > want) plain = plain.subarray(0, want);
    want -= plain.length;
    if(plain.length) ctl.enqueue(plain);
  };
  return new TransformStream({
    async transform(chunk, ctl){
      const all = new Uint8Array(carry.length + chunk.byteLength);
      all.set(carry); all.set(new Uint8Array(chunk.buffer || chunk, chunk.byteOffset || 0, chunk.byteLength), carry.length);
      const whole = all.length - all.length % 16;
      carry = all.slice(whole);
      await run(all.subarray(0, whole), ctl);
    },
    async flush(ctl){ await run(carry, ctl); }
  });
}

/* ---- MEGA's own folders, in a picker of this service's
   megajs signs in inside a frame of this service (its own CSP: megajs pinned by
   hash), so the password never leaves the browser; MEGA's session (sid and
   master key) is kept like a drive's grant, sealed in the session and in `keep`
   (cloudKeep).
   POST /cloud/mega/picker-ticket (owner) the frame's ticket
   GET /cloud/mega/picker?origin the frame; asks its parent for the ticket
   POST /cloud/mega/open from the frame: the session, to open the drive
   POST /cloud/mega/seal from the frame: the new session, sealed
   POST /cloud/mega/attach (owner) as for the other drives
   POST /cloud/mega/forget (owner) and the session ended at MEGA
   A picked file gets a public link in the frame and goes through
   /cloud/mega/link. */
export const MEGAJS = 'https://cdn.jsdelivr.net/npm/megajs@1.3.10/dist/main.browser-umd.js';
export const MEGAJS_SRI = 'sha384-llDu8qfyuqbEdb9RM8PJjPuwpreOeGxBt4X8PlVVI+9lAUXJiMdH7mhTQUHWqU4v';
/* What of a megajs session is kept: never the password, which megajs
   leaves among its options. */
export function megaSessionOf(v){
  if(!v || typeof v !== 'object') return null;
  const ok = (x, re) => typeof x === 'string' && re.test(x);
  if(!ok(v.key, /^[A-Za-z0-9_-]{22}$/) || !ok(v.sid, /^[A-Za-z0-9_-]{20,200}$/)) return null;
  return {key: v.key, sid: v.sid, user: ok(v.user, /^[A-Za-z0-9_-]{1,40}$/) ? v.user : '',
          name: typeof v.name === 'string' ? v.name.slice(0, 120) : '',
          email: typeof v.email === 'string' && /^[^\s@]{1,100}@[^\s@]{1,100}$/.test(v.email) ? v.email : ''};
}
export const megaWho = mg => ({name: mg.name || mg.email, email: mg.email, photo: null});
/* Whether MEGA still takes a session: 'ok', 'gone' (it said so), or
   'unknown' (it could not be asked; the session is kept). */
export async function megaSessionState(mg){
  try{
    const res = await fetch(MEGA_API + '?id=' + Math.floor(Math.random() * 1e9) + '&sid=' + encodeURIComponent(mg.sid),
      {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify([{a: 'ug'}])});
    const got = res.ok ? await res.json().catch(() => null) : null;
    if(typeof got === 'number' || Array.isArray(got) && typeof got[0] === 'number') return 'gone';
    return Array.isArray(got) && got[0] && typeof got[0] === 'object' ? 'ok' : 'unknown';
  }catch(e){ return 'unknown'; }
}
export async function megaPickerTicket(env, request, ctx){
  const s = await session(env, request, ctx, 'owner');
  const origin = request.headers.get('Origin') || '';
  if(list(env.ALLOWED_ORIGINS).indexOf(origin) < 0) throw httpError(403, 'only the chart\'s own site may pick from a drive.');
  const g = s.clouds && s.clouds.mega;
  return {ticket: await seal(env, 'cloud-picker', {cloud: 'mega', login: s.login, origin, mg: g && g.mg || null,
                                                   exp: Date.now() + STATE_MINUTES * 60000})};
}
/* Open and seal come only from the frame's own origin, with the ticket it got
   by postMessage; the ticket is never in an address. */
export function fromOwnFrame(request){
  if(request.headers.get('Origin') !== new URL(request.url).origin) throw httpError(403, 'only MEGA\'s own window may ask that.');
}
export async function megaOpen(env, request){
  fromOwnFrame(request);
  const body = await readJson(request, MAX_SMALL_BODY, 'the ticket');
  const t = await unseal(env, 'cloud-picker', body && body.ticket || '');
  if(!t || t.cloud !== 'mega') throw httpError(400, 'this window has expired; close it and press MEGA again.');
  return {mg: t.mg || null};
}
export async function megaSeal(env, request){
  fromOwnFrame(request);
  const body = await readJson(request, MAX_SMALL_BODY, 'the session');
  const t = await unseal(env, 'cloud-picker', body && body.ticket || '');
  if(!t || t.cloud !== 'mega') throw httpError(400, 'this window has expired; close it and press MEGA again.');
  const mg = megaSessionOf(body.session);
  if(!mg) throw httpError(400, 'that is not a MEGA session.');
  return {grant: await seal(env, 'cloud-grant', {cloud: 'mega', login: t.login, g: {mg, who: megaWho(mg)},
                                                 exp: Date.now() + STATE_MINUTES * 60000})};
}
export async function megaForget(mg){
  if(!mg) return;
  try{
    await fetch(MEGA_API + '?id=' + Math.floor(Math.random() * 1e9) + '&sid=' + encodeURIComponent(mg.sid),
      {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify([{a: 'sml'}])});
  }catch(e){}
}
/* The frame. Its address names only the framing site; the session comes by
   postMessage, not in the URL, logs or history. */
export async function megaPickerPage(env, url){
  const origin = url.searchParams.get('origin') || '';
  if(list(env.ALLOWED_ORIGINS).indexOf(origin) < 0 || !/^https?:\/\/[^\s;'"]+$/.test(origin))
    return page('<p>This window can only be opened from the chart\'s own site.</p>', 400);
  const conf = JSON.stringify({origin}).replace(/</g, '\\u003c');
  const policy = `default-src 'none'; script-src 'unsafe-inline' ${MEGAJS}; connect-src 'self' https:; ` +
    "img-src blob: data:; style-src 'unsafe-inline'; frame-ancestors " + origin;
  return page(`<style>${MEGA_PICKER_CSS}</style>
<div id="app"><p id="say">Opening MEGA…</p></div>
<script>const conf = ${conf};</script>
<script>${MEGA_PICKER_JS}</script>
<script src="${MEGAJS}" integrity="${MEGAJS_SRI}" crossorigin="anonymous" onload="megaStart()"
        onerror="megaSay('MEGA\\'s library could not be loaded. Close this window and try again.')"></script>`, 200, policy);
}
