import {session} from '../auth.js';
import {PASSED_ON, kindOfMime} from './index.js';
import MEGA_PICKER_CSS from './mega-picker.frame.css';
import MEGA_PICKER_JS from './mega-picker.frame.js';
import {MAX_SMALL_BODY, STATE_MINUTES, dec, list} from '../config.js';
import {httpError, page, readJson} from '../http.js';
import {fileMark, fileMarkOk, seal, unb64url, unseal} from '../seal.js';

/* ---- MEGA, by a file's public link (the owner's list of 4.12) ----------
 *
 * MEGA has no way to let an app into an account the way Google's and
 * Yandex's sign-in do: an app signs in with the password itself and
 * holds the account's keys, which this service will not be handed. What
 * MEGA does have is a file's public link — the file's id and, after the
 * #, the key it is encrypted with — and that is enough to show it: the
 * service asks MEGA for the file, decrypts it (AES-128-CTR with the key
 * from the link) and answers with the picture or the clip, as it answers
 * for the other drives. The owner pastes the link (POST /cloud/mega/link,
 * which says what the file is); the address carries the link's id and
 * key, which a public link gives to whoever has it anyway, with the
 * service's mark over both.
 *
 * A clip is answered in parts, as the other drives answer (Range): it
 * used to be sent whole, on the belief that MEGA's cipher runs from the
 * start of the file — but CTR is a counter, and the block at any offset
 * is decrypted with the counter for that block. Sent whole, Safari would
 * not play a clip at all (it asks for bytes=0-1 first and wants a 206),
 * no browser could seek one, and a 60 MB file was held twice in the
 * service's 128 MB, as it came and as it was decrypted. Now MEGA is asked
 * for the part alone, from the block it starts in, and it is decrypted
 * as it streams through (megaDecryptStream). */
export const MEGA_API = 'https://g.api.mega.co.nz/cs';
export const MEGA_MAX = 60 * 1024 * 1024;
/* Decrypting is work the service's CPU does, and a free Workers plan
   gives a request 10 ms of it (a paid one 30 s): AES-CTR runs at a
   gigabyte or two a second, so 60 MB in one answer was 30–60 ms, and
   the request was ended part-way. A clip is answered at most MEGA_PART
   at a time, about a millisecond of work, and a player asks on for the
   rest; a picture is sent whole up to MEGA_WHOLE (8.12). */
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
/* AES-CBC with no padding, which is how MEGA writes a file's name and
   WebCrypto does not read: a last block is added that decrypts to a
   whole block of padding, made by encrypting it chained on the real last
   block. */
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
  /* A picture past MEGA_WHOLE is not refused any more: the owner's page
     fetches it in parts and keeps a lighter copy of it (9.12), and asks
     for the original in parts too. `size` says how many it will need. */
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
  /* What one request may decrypt. A part asked for is cut to
     it, which HTTP allows and every player asks on from; a whole file
     past it, which only a picture is asked for, is refused rather than
     left to be cut off half-sent when the CPU runs out (MEGA_PART). */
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
/* The one range a Range header asks for, within a file of `size` bytes:
   null for the whole file (no header, or one this does not read, which
   HTTP lets a server answer whole), false when it lies past the end. */
export function byteRange(header, size){
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(header || '').trim());
  if(!m || (m[1] === '' && m[2] === '')) return null;
  let from, to;
  if(m[1] === ''){ from = Math.max(0, size - Number(m[2])); to = size - 1; }
  else { from = Number(m[1]); to = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1); }
  if(!(from <= to) || from >= size) return false;
  return {from, to};
}
/* AES-CTR over a stream that starts at byte `at` of the file (a block's
   start): each piece is decrypted with the counter for the block it
   starts in, whole blocks at a time, what is left over carried to the
   next piece; `skip` bytes are dropped from the front and no more than
   `want` are let through. */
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

/* ---- MEGA's own folders, in a picker of this service's (5.12) --------
 * The owner asked for MEGA to be picked from as the other drives are,
 * with the account kept. MEGA has no OAuth, but its own client library
 * (megajs) signs in in the browser with the address and the password,
 * and the keys are worked out there: the password never leaves the
 * browser it is typed in, and what MEGA keeps is a session id and the
 * account's master key. So the picker is a page of this service, framed
 * over the chart as Google's is (its own policy: megajs from jsdelivr,
 * pinned by its hash, and nothing else may run), and:
 *
 *   POST /cloud/mega/picker-ticket  (owner) the frame's ticket, carrying
 *                                   the MEGA session the owner has, if any
 *   GET  /cloud/mega/picker?origin  the frame: sign-in, folders, previews;
 *                                   it asks its parent for the ticket
 *   POST /cloud/mega/open           from the frame, on its ticket: the
 *                                   session it carries, to open the drive
 *   POST /cloud/mega/seal           from the frame, on its ticket: the new
 *                                   session sealed as a grant for the page
 *   POST /cloud/mega/attach         (owner) as for the other drives
 *   POST /cloud/mega/forget         (owner) and MEGA's session ended
 *
 * The session is kept as the other drives' grants are, inside the owner's
 * sealed session and in the sealed `keep` (cloudKeep), so it comes back
 * with GitHub. The site's page only ever holds it sealed. A file picked is
 * given a public link in the frame (megajs's link()), and goes through
 * /cloud/mega/link as a pasted link does. */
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
/* The frame's own requests (open, seal) come from the frame, on this
   service's origin; nothing else has the ticket, which never travels in
   an address (8.12): the site's page hands it to the frame by
   postMessage once the frame says it is ready. */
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
/* The frame itself. Its address carries only the site it is framed by,
   which grants nothing: the owner's MEGA session used to be written into
   this page, and the ticket that carries it into its address, where it
   lay in the service's logs and the browser's history for ten minutes. */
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
