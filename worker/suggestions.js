import {session} from './auth.js';
import {MAX_OPEN_SUGGESTIONS, MAX_SMALL_BODY, MAX_SUGGESTION, MAX_SUGGESTIONS_AN_HOUR, MAX_SUGGESTION_TITLE, SUGGESTION_KINDS, SUGGESTION_MARK, SUGGESTION_PAGES} from './config.js';
import {gh} from './github.js';
import {appReading} from './reading.js';
import {httpError, readJson} from './http.js';
import {dataOf, livePlace} from './place.js';

/* ---- suggestions ----------------------------------------------------- */

/* The marker goes last as an HTML comment, so the issue shows only the reader's
   words; its JSON is URI-encoded so an entry id cannot close the comment. */
/* `titled`: the issue's title is the reader's own, read from the issue so an
   edit on GitHub shows here. */
/* `by`: the reader, when the app opens the issue for them; `chart`: one of
   the owner's other charts, which share the repository's issues. */
export function suggestionBody(text, entry, kind, titled, by, chart){
  const mark = {entry: entry || null, kind};
  if(titled) mark.titled = true;
  if(by) mark.by = by;
  if(chart) mark.chart = chart;
  return text + '\n\n<!-- ' + SUGGESTION_MARK + encodeURIComponent(JSON.stringify(mark)) + ' -->';
}
/* An issue as the page wants it, or null if not a suggestion. The last marker
   counts. */
/* A marker's `by` is believed only of an issue an app opened: anyone can
   write a marker into an issue of their own. */
function authorOf(issue, mark){
  const u = issue.user || {};
  return u.type === 'Bot' && typeof mark.by === 'string' && mark.by ? mark.by : u.login;
}
export function readSuggestion(issue){
  if(!issue || issue.pull_request || typeof issue.body !== 'string') return null;
  const at = issue.body.lastIndexOf('<!-- ' + SUGGESTION_MARK);
  if(at < 0) return null;
  const end = issue.body.indexOf(' -->', at);
  let mark;
  try{ mark = JSON.parse(decodeURIComponent(issue.body.slice(at + 5 + SUGGESTION_MARK.length, end < 0 ? undefined : end))); }
  catch(e){ return null; }
  if(!mark || SUGGESTION_KINDS.indexOf(mark.kind) < 0) return null;
  const head = mark.kind[0].toUpperCase() + mark.kind.slice(1) + ': ';
  const t = mark.titled && typeof issue.title === 'string' ? issue.title : '';
  return {number: issue.number, kind: mark.kind, entry: typeof mark.entry === 'string' ? mark.entry : null,
          title: t ? (t.startsWith(head) ? t.slice(head.length) : t).trim() || null : null,
          text: issue.body.slice(0, at).replace(/\s+$/, ''), login: authorOf(issue, mark),
          at: String(issue.created_at || '').slice(0, 10), url: issue.html_url,
          chart: typeof mark.chart === 'string' ? mark.chart : ''};
}
export function ofThisChart(env, one){ return (one.chart || '') === (env.chart || ''); }

export async function suggestions(env, request, ctx){
  const s = await session(env, request, ctx, 'reader');
  env = await livePlace(env, s.gh, !s.owner);
  const out = [];
  const reader = await appReading(env, dataOf(env).repo, 'issues') || s.gh;
  for(let n = 1; n <= SUGGESTION_PAGES; n++){
    const got = await gh(reader, `/repos/${dataOf(env).repo}/issues?state=open&per_page=100&page=${n}`, undefined,
                         'GitHub refused: the sign-in app may not read this repository\'s issues.');
    for(const issue of got){
      const one = readSuggestion(issue);
      if(one && ofThisChart(env, one)) out.push(Object.assign(one, {mine: String(one.login).toLowerCase() === String(s.login).toLowerCase()}));
    }
    if(got.length < 100) break;
  }
  return {owner: s.owner, login: s.login, suggestions: out};
}

export async function suggest(env, request, ctx){
  const s = await session(env, request, ctx, 'reader');
  env = await livePlace(env, s.gh, !s.owner);
  const body = await readJson(request, MAX_SMALL_BODY, 'the suggestion');
  const text = body && typeof body.text === 'string' ? body.text.trim() : '';
  if(!body || SUGGESTION_KINDS.indexOf(body.kind) < 0) throw httpError(400, 'a suggestion is a correction, an addition or a deletion.');
  if(!text) throw httpError(400, 'the suggestion says nothing.');
  if(text.length > MAX_SUGGESTION) throw httpError(413, `a suggestion is at most ${MAX_SUGGESTION} characters.`);
  const entry = typeof body.entry === 'string' && body.entry ? body.entry.slice(0, 300) : null;
  // The entry's name is only for the title, so the issue list reads well on
  // GitHub: one line, and short enough to be a title.
  const label = String(typeof body.label === 'string' ? body.label : '').replace(/\s+/g, ' ').trim().slice(0, 80);
  const kind = body.kind[0].toUpperCase() + body.kind.slice(1);
  // A title of the reader's own, when they gave one: one line, as a title is.
  const title = String(typeof body.title === 'string' ? body.title : '').replace(/\s+/g, ' ').trim().slice(0, MAX_SUGGESTION_TITLE);
  // Opened by the app when it can, so a reader needs no access to a private repository.
  const app = await appReading(env, dataOf(env).repo, 'issues');
  if(!s.owner) await withinSuggestionLimits(env, s, app);
  const issue = await gh(app || s.gh, `/repos/${dataOf(env).repo}/issues`, {method: 'POST', body: JSON.stringify({
    title: `${kind}: ${title || (entry && label ? label : 'the chart')}`,
    body: suggestionBody(text, entry, body.kind, !!title, app ? s.login : null, env.chart)
  })}, 'GitHub refused: the sign-in app may not open issues here. It needs the Issues permission.');
  return {suggestion: Object.assign(readSuggestion(issue) || {}, {mine: true})};
}

/* The reader's newest hundred issues, asked of GitHub (nothing is stored). Only
   suggestions count. */
export async function withinSuggestionLimits(env, s, app){
  const ask = app ? `/repos/${dataOf(env).repo}/issues?state=all&sort=created&direction=desc&per_page=100`
    : `/repos/${dataOf(env).repo}/issues?state=all&creator=${encodeURIComponent(s.login)}&sort=created&direction=desc&per_page=100`;
  const mine = await gh(app || s.gh, ask, undefined, 'GitHub refused: the sign-in app may not read this repository\'s issues. It needs the Issues permission.');
  const me = String(s.login).toLowerCase();
  const theirs = (Array.isArray(mine) ? mine : []).filter(i => { const one = readSuggestion(i); return one && String(one.login).toLowerCase() === me; });
  if(theirs.filter(i => i.state === 'open').length >= MAX_OPEN_SUGGESTIONS)
    throw httpError(429, `you have ${MAX_OPEN_SUGGESTIONS} suggestions waiting already; once the owner has read some, there is room for more.`);
  const hourAgo = Date.now() - 3600e3;
  if(theirs.filter(i => Date.parse(i.created_at) > hourAgo).length >= MAX_SUGGESTIONS_AN_HOUR)
    throw httpError(429, `that is ${MAX_SUGGESTIONS_AN_HOUR} suggestions in an hour; the next can be made in a little while.`);
}

export async function resolve(env, request, ctx){
  const s = await session(env, request, ctx, 'owner');
  env = await livePlace(env, s.gh, !s.owner);
  const body = await readJson(request, MAX_SMALL_BODY, 'the request');
  const number = body && Number(body.number);
  if(!Number.isInteger(number) || number < 1) throw httpError(400, 'which suggestion?');
  const reason = body.reason === 'not_planned' ? 'not_planned' : 'completed';
  const path = `/repos/${dataOf(env).repo}/issues/${number}`;
  // Looked at first, so a page holding the wrong number closes nothing that
  // is not a suggestion — an issue about the code included.
  if(!readSuggestion(await gh(s.gh, path))) throw httpError(400, 'that issue is not a suggestion.');
  await gh(s.gh, path, {method: 'PATCH', body: JSON.stringify({state: 'closed', state_reason: reason})},
           'GitHub refused: the sign-in app may not close issues here. It needs the Issues permission.');
  return {closed: number, reason};
}
