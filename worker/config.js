export const DATA_PATH = 'src/chart.json';
/* Pictures and clips live beside the chart as files of their own, named by
   the SHA-256 of their bytes (MEDIA_REF in the page). The name is checked
   against the bytes here, so a file in the folder is always what it says it
   is, and one that is already there is simply not written again.

   An SVG is not among them, and that is the point of the list rather than
   an omission from it. Opened by its own address, an SVG is a document,
   and a script in it runs as the site — where the owner's session sits in
   localStorage. Drawn as an <img> or an <image> it runs nothing, which is
   all the chart ever does with one; so the page keeps an SVG embedded as a
   data: URI, which has no address on the site to be opened at, and this
   refuses a file that would give it one. A font is among them: opened at
   its address it is a font, and runs nothing. */
export const MEDIA_DIR = 'src/media';
export const MEDIA_REF = /^media\/([0-9a-f]{64})\.(png|jpg|gif|webp|avif|bmp|ico|webm|mp4|ogv|mov|ttf|otf|woff2?)$/;
export const MEDIA_REF_IN_TEXT = /media\/[0-9a-f]{64}\.(?:png|jpg|gif|webp|avif|bmp|ico|webm|mp4|ogv|mov|ttf|otf|woff2?)/g;
// A session with nothing to renew itself with lasts as long as its token.
export const SESSION_HOURS = 8;
// A renewable one lasts this long from its last renewal, so a phone left in
// a drawer for longer has to sign in again rather than hold a key forever.
export const SESSION_DAYS = 30;
// Renewed a little early, so a token does not run out between this
// service reading it and GitHub reading it.
export const RENEW_MARGIN = 5 * 60000;
export const STATE_MINUTES = 10;
// The page is ~2.5 MB with its pictures inlined; this is room for growth
// without being an invitation to post anything at all.
export const MAX_BODY = 25 * 1024 * 1024;
// What a suggestion may say. A paragraph or three is a suggestion; past
// this it is an essay, and the issue is still there to write it in.
// A suggestion or a close: a few kilobytes of text at most.
export const MAX_SMALL_BODY = 64 * 1024;
export const SUGGESTION_KINDS = ['correction', 'addition', 'deletion'];
export const MAX_SUGGESTION = 4000;
export const MAX_SUGGESTION_TITLE = 120;
export const SUGGESTION_MARK = 'rhizome-suggestion:';
/* How many suggestions one reader may have waiting, and how many they may
   open in an hour. /suggest is open to anyone with a GitHub account, and
   each one is an issue in the owner's repository and a notification on
   the owner's phone; without a limit, one script could bury both. Ten
   waiting is more than anyone writing by hand gets to, and the hour stops
   the open-and-close that would get round it. The owner is not counted. */
export const MAX_OPEN_SUGGESTIONS = 10;
export const MAX_SUGGESTIONS_AN_HOUR = 5;
// Issues read per /suggestions, a hundred to a page. The open ones come
// newest first, so this is the newest three hundred open issues.
export const SUGGESTION_PAGES = 3;

export const enc = new TextEncoder(), dec = new TextDecoder();

export function list(v){ return String(v || '').split(',').map(s => s.trim()).filter(Boolean); }

/* What the service cannot run without, by NAME. A missing secret used to
   surface as "the save service failed." on the first sign-in, which says
   nothing about where to look; the names say exactly which line in the
   Cloudflare dashboard is wrong, and give nothing away — every one of them
   is already written in this file. */
export function missingConfig(env){
  const out = [];
  for(const k of ['GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET', 'REPO', 'BRANCH', 'OWNERS', 'ALLOWED_ORIGINS']){
    if(!String(env[k] || '').trim()) out.push(k);
  }
  if(String(env.SESSION_SECRET || '').length < 32) out.push('SESSION_SECRET (missing, or shorter than 32 characters)');
  return out;
}
