import {session} from './auth.js';
import {MAX_SMALL_BODY, enc, list} from './config.js';
import {httpError, readJson} from './http.js';

/* ---- what goes wrong in readers' browsers ------------------------------

   The site tells the service about a fault a reader's browser met
   (reportFault, src/app/01-store.js), and the service writes it to its
   log: Cloudflare, the Worker, Logs. Nothing is answered but that it
   arrived.

   The log alone was not enough: on the free plan Cloudflare keeps it three
   days, so a fault nobody went to look for in time was a fault that never
   happened. So the service also COUNTS what it is told, in a KV namespace
   (FAULTS): one record a fault, named by what it is — its message and
   where it was thrown — holding how many times it came, when first and
   last, and the newest browser and version that met it. The owner reads
   the list in About and takes off what has been dealt with; a record no
   reader has met for FAULT_DAYS goes on its own. Without the namespace
   (a fork, or the service before it was deployed with one) the log is all
   there is, as before.

   KV's free plan takes a thousand writes a day, and a fault met by every
   reader would spend them by noon; past that a write fails, the count
   stops there for the day, and the log line is still written. A count
   that stops at a thousand has already said what it needed to.

   Only from the site's own origin — a browser always says which page sent
   a POST — and only a few kilobytes. What is written is the report's own
   fields, each cut to length and nothing else, so a sender cannot make a
   line of the log say whatever it likes about anything but its fault. */
export async function report(env, request){
  const origin = request.headers.get('Origin');
  if(!origin || list(env.ALLOWED_ORIGINS).indexOf(origin) < 0) throw httpError(403, 'reports are taken only from the chart\'s own site.');
  const b = await readJson(request, 8192, 'the report');
  if(!b || typeof b !== 'object' || Array.isArray(b)) throw httpError(400, 'the report is not a report.');
  const text = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
  const whole = v => Number.isFinite(v) ? Math.max(0, Math.trunc(v)) : 0;
  const entry = {report: 'page fault', kind: text(b.kind, 20), message: text(b.message, 500),
    file: text(b.file, 300), line: whole(b.line), col: whole(b.col), stack: text(b.stack, 2000),
    version: text(b.version, 20), ua: text(b.ua, 300)};
  console.error(JSON.stringify(entry));
  if(env.FAULTS){
    try{ if(await withinFaultBudget(env.FAULTS)) await countFault(env.FAULTS, entry); }catch(e){ console.error(JSON.stringify({report: 'fault not counted', why: String(e && e.message || e)})); }
  }
  return entry;
}

export const FAULT_DAYS = 90;
/* How many reports a day are counted. /report asks who sent it only by
   the Origin header, which a browser cannot lie about and a script can,
   so anyone could send it a thousand different faults: the owner's list
   would be buried and the namespace's writes for the day (1000 on the
   free plan) spent. Past this, a report still goes to the log; it is
   only not counted. Each counted report costs two writes, this tally's
   and its own, so a flood stops at well under the day's writes. */
export const MAX_FAULT_COUNTS_A_DAY = 200;
export async function withinFaultBudget(kv, today){
  const key = 'day:' + (today || new Date().toISOString().slice(0, 10));
  const n = Number(await kv.get(key)) || 0;
  if(n >= MAX_FAULT_COUNTS_A_DAY) return false;
  await kv.put(key, String(n + 1), {expirationTtl: 2 * 86400});
  return true;
}
// The most the owner's list holds; the newest come first.
export const MAX_FAULTS = 100;
/* One fault, however many readers met it: the same message thrown from
   the same place. The stack is not part of the name — the same fault
   reached two ways is still one fault — and nor is the version, which is
   kept as the newest that met it. */
export async function faultKey(entry){
  const name = [entry.kind, entry.message, entry.file, entry.line, entry.col].join('\u0000');
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(name)));
  return 'fault:' + Array.from(d.subarray(0, 10), b => b.toString(16).padStart(2, '0')).join('');
}
export async function countFault(kv, entry){
  const key = await faultKey(entry);
  const now = new Date().toISOString();
  let had = null;
  try{ had = JSON.parse(await kv.get(key) || 'null'); }catch(e){}
  const rec = Object.assign({}, entry, {count: (had && had.count || 0) + 1, first: had && had.first || now, last: now});
  delete rec.report;
  await kv.put(key, JSON.stringify(rec), {expirationTtl: FAULT_DAYS * 86400});
  return rec;
}

export async function faults(env, request, ctx){
  await session(env, request, ctx, 'owner');
  if(!env.FAULTS) return {kept: false, faults: []};
  const listed = await env.FAULTS.list({prefix: 'fault:', limit: 1000});
  const out = [];
  for(const k of listed.keys){
    let rec = null;
    try{ rec = JSON.parse(await env.FAULTS.get(k.name) || 'null'); }catch(e){}
    if(rec) out.push(Object.assign(rec, {key: k.name}));
  }
  out.sort((a, b) => String(b.last).localeCompare(String(a.last)));
  return {kept: true, faults: out.slice(0, MAX_FAULTS)};
}

export async function clearFaults(env, request, ctx){
  await session(env, request, ctx, 'owner');
  const body = await readJson(request, MAX_SMALL_BODY, 'the request');
  if(!env.FAULTS) return {cleared: 0};
  let keys;
  if(body && body.all === true) keys = (await env.FAULTS.list({prefix: 'fault:', limit: 1000})).keys.map(k => k.name);
  else if(body && typeof body.key === 'string' && /^fault:[0-9a-f]{20}$/.test(body.key)) keys = [body.key];
  else throw httpError(400, 'which fault?');
  for(const k of keys) await env.FAULTS.delete(k);
  return {cleared: keys.length};
}
