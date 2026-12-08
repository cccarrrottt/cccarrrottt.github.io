import {dec, enc} from './config.js';

/* ---- sealing: the session and the login state ------------------------ */

export function b64url(bytes){
  let s = '';
  for(let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function unb64url(s){ return unb64(String(s).replace(/-/g, '+').replace(/_/g, '/')); }
export function unb64(s){
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for(let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
export async function sealKey(env, purpose){
  if(!env.SESSION_SECRET || String(env.SESSION_SECRET).length < 32){
    throw new Error('SESSION_SECRET is not set, or is shorter than 32 characters.');
  }
  // One secret, two keys: a login state can never be replayed as a session.
  const raw = await crypto.subtle.digest('SHA-256', enc.encode(purpose + ':' + env.SESSION_SECRET));
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
export async function seal(env, purpose, value){
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await sealKey(env, purpose);
  const ct = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, enc.encode(JSON.stringify(value))));
  const out = new Uint8Array(iv.length + ct.length);
  out.set(iv); out.set(ct, iv.length);
  return b64url(out);
}
/* Anything wrong — malformed, forged, sealed for the other purpose, or
   expired — is simply "no". Which one it was is nobody's business. */
export async function unseal(env, purpose, token){
  try{
    const bytes = unb64url(token);
    const key = await sealKey(env, purpose);
    const pt = await crypto.subtle.decrypt({name: 'AES-GCM', iv: bytes.subarray(0, 12)}, key, bytes.subarray(12));
    const value = JSON.parse(dec.decode(pt));
    if(!value || typeof value.exp !== 'number' || value.exp < Date.now()) return null;
    return value;
  }catch(e){ return null; }
}

/* A drive file's address carries this service's mark, so the address
   answers only for a file the owner picked. Without it any file anyone
   has shared by link could be fetched through here, on this account's
   requests and the owner's Google key: a free proxy for whoever finds
   it. A mark, not a seal, because the address is written into the chart
   for good — it has no time to run out — and an HMAC of what it names
   is all a reader's browser needs to bring back.

   Made from FILE_MARK_SECRET when there is one, and from SESSION_SECRET
   when there is not. They are two because they are kept for different
   times: SESSION_SECRET is the one to change after a leak, and changing it
   ends every session — which is what it is for — but a mark made from it
   is written into the chart for good, and every picture and clip from a
   drive would go dark with the sessions. To change SESSION_SECRET without
   that, set FILE_MARK_SECRET to its CURRENT value first: the marks already
   written go on answering, and the session secret is free to change. */
export function fileMarkSecret(env){
  const own = String(env.FILE_MARK_SECRET || '');
  return own.length >= 32 ? own : String(env.SESSION_SECRET || '');
}
export async function fileMark(env, name, ref){
  const secret = fileMarkSecret(env);
  if(secret.length < 32) return null;
  const raw = await crypto.subtle.digest('SHA-256', enc.encode('cloud-file:' + secret));
  const key = await crypto.subtle.importKey('raw', raw, {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(name + '\u0000' + ref)));
  return b64url(mac.subarray(0, 18));
}
export async function fileMarkOk(env, name, ref, mark){
  const want = await fileMark(env, name, ref);
  if(!want || typeof mark !== 'string' || mark.length !== want.length) return false;
  let diff = 0;
  for(let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ mark.charCodeAt(i);
  return diff === 0;
}
