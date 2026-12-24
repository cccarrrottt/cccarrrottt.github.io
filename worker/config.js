/* Media files are named by the SHA-256 of their bytes (MEDIA_REF), checked
   here. SVG is deliberately absent: opened at its own address it would run
   scripts as the site, so the page keeps SVGs embedded. Fonts are fine. */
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
// A suggestion or a close: a few kilobytes of text at most.
export const MAX_SMALL_BODY = 64 * 1024;
export const SUGGESTION_KINDS = ['correction', 'addition', 'deletion'];
export const MAX_SUGGESTION = 4000;
export const MAX_SUGGESTION_TITLE = 120;
export const SUGGESTION_MARK = 'rizomatica-suggestion:';
/* Per-reader limits on waiting suggestions and on opening them per hour, so a
   script cannot flood the owner's issues. The owner is not counted. */
export const MAX_OPEN_SUGGESTIONS = 10;
export const MAX_SUGGESTIONS_AN_HOUR = 5;
// Issues read per /suggestions, a hundred to a page. The open ones come
// newest first, so this is the newest three hundred open issues.
export const SUGGESTION_PAGES = 3;

export const enc = new TextEncoder(), dec = new TextDecoder();

export function list(v){ return String(v || '').split(',').map(s => s.trim()).filter(Boolean); }

/* Missing secrets by name, so a broken deploy says which variable to set. */
export function missingConfig(env){
  const out = [];
  for(const k of ['GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET', 'REPO', 'BRANCH', 'OWNERS', 'ALLOWED_ORIGINS']){
    if(!String(env[k] || '').trim()) out.push(k);
  }
  if(String(env.SESSION_SECRET || '').length < 32) out.push('SESSION_SECRET (missing, or shorter than 32 characters)');
  return out;
}
