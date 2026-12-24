# Rizomatica API

**Version 0.38.5** — see `CHANGELOG.md` (generated, like the history in the
chart's About panel, from `VERSION_LOG` in `src/app/20-about.js`).

Rizomatica API is a platform that draws, edits and publishes an interactive
chart. *Encyclopedia Rizomatica*, a continuity map of the Transformers G1
"OG World", is the chart it publishes at <https://encyclopediarizomatica.github.io>.
The repository is the only place the chart lives.

Formerly *Rhizome Project*, before that *Axiom Nexus*. Older names are still
read: `RHIZOME_*` variables and secrets when no `RIZOMATICA_*` one exists,
`rhizome.*` browser keys (copied once by `carryOverRhizome`), the IndexedDB
names, the `rhizome-suggestion:` issue mark, and the old `rhizome-api`
service for drive pictures picked before the rename.

How the code is worked on, and what has already been decided, is in
[CLAUDE.md](CLAUDE.md). To run a copy of your own, see
[DISTRIBUTING.md](DISTRIBUTING.md).

## Layout

```
src/
  index.html   the page, a real document (served over HTTP, it runs the parts)
  style.css    every rule on the page
  chart.json   the chart's contents
  core/        the chart file format and the reckoner, shared with worker/
  app/         the program, one scope in many files (APP_PARTS in build.py)
  site/        manifest, icons, service worker and chart.schema.json
  i18n/        translations, written by hand
build.py       src/ -> dist/
worker/        the write service (Cloudflare Worker)
tools/         lint, chart check, shards, benches, i18n
tests/         browser suite, build guard, worker and reckoner tests, snapshots
dist/          generated, not committed
  rizomatica.html   the whole chart in one file
  site/        what Pages publishes: the page with hashed program files beside it
  media/       pictures, copied from src/media/
```

## Build and run

```bash
npm ci
python3 build.py                                    # writes dist/
python3 -m http.server 8000 --directory src         # work on the sources
```

`dist/rizomatica.html` needs no server: open it from a disk or put it on any
host. Off the published site the page is its holder's own copy and **Save**
keeps the chart in that browser. **Export** writes a self-contained copy of
the page with the chart inside; **Import** reads one (or a contents file)
back, refusing a file that holds no chart.

## CI and the site

CI runs the chart check, build, build guard, lint, worker and reckoner tests,
the snapshots, and the browser suite against `dist` and `src` in four shards
each. On `main`, once green, `dist/site/` goes to GitHub Pages and `worker/`
to Cloudflare. The chart lives where `data` in `src/app/00-config.js` says
(for this site, a repository of its own); a Save there dispatches a publish
that skips the suite and goes out once the chart check passes, and so does
a push that changes only a `chart.json` and `media/` kept in this repository.

Pages' source must stay **GitHub Actions**; set to a branch, Pages serves
this README instead of the chart.

## Who may edit

On the site the page opens as a reader. **Sign in** with GitHub lets a
reader post suggestions; for a login in `OWNERS` or `EDITORS` the same tab
becomes the editor, and **Save** commits the chart's `chart.json` through the write
service. The hidden controls are not the security: the service is. It hands
sessions only to listed logins and the site's origin, commits with the
owner's own GitHub App token (so GitHub checks again), and merges a save made
on an older chart with what came since, refusing only what both sides
changed differently.

### Setting up the write service

Until this is done, `api` in `src/app/00-config.js` points nowhere and the
site is read-only. The addresses live in `src/app/00-config.js`; the service
keeps `REPO`/`ALLOWED_ORIGINS` in `worker/wrangler.toml`, and the build guard
checks they agree. A fork changes neither: CI works its addresses out
(`tools/where.py`).

A fork does the short way: a repository secret `CLOUDFLARE_API_TOKEN`, a
push, then the `/setup` page the run's summary names, where one button makes
the GitHub App below and the service keeps its keys (`worker/setup.js`);
DISTRIBUTING.md has the steps. By hand:

1. **Cloudflare**: a free account; the service lives at
   `https://rizomatica-api.wowwodptr2.workers.dev` (`api` in 00-config.js,
   `name` in wrangler.toml).
2. **GitHub App**: callback `…/callback`, *Expire user authorization tokens*
   on (sessions renew through the refresh token), webhook off, permissions
   **Contents** and **Issues** read and write, installed on this repository
   only, and **public** so readers can sign in to suggest.
3. **Deploy**, one way: the repository secret `CLOUDFLARE_API_TOKEN`, and
   `CLOUDFLARE_ACCOUNT_ID` if the token reaches several accounts (CI deploys), or import the repository in
   Cloudflare with root directory **`worker`** (left at the root, Cloudflare
   publishes `src/` as a static site instead).
4. **Secrets** in Cloudflare: `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`,
   `SESSION_SECRET` (`openssl rand -hex 32`). A copy may keep them as Actions
   secrets named `RIZOMATICA_<NAME>` instead.

### Editors

Add logins to `EDITORS` in `worker/wrangler.toml`. First give the service the
app's `GITHUB_APP_ID` and `GITHUB_APP_PRIVATE_KEY` (the whole `.pem`): an
editor's Save is then committed by the app and the editor needs no access to
the repository. Without them the editor needs Write, which opens everything
else too. The chart's settings and closing suggestions stay the owner's.

### Cloud drives

Optional; a drive appears in My files once its Secrets are set. A picked file
is shared by link and named by a service address carrying a mark (from
`FILE_MARK_SECRET`, else `SESSION_SECRET`), so the service serves only files
the owner picked. **Set `FILE_MARK_SECRET` to the current `SESSION_SECRET`
before ever changing the latter**, or every drive picture goes dark.

- **Google Drive**: enable the Drive API; consent screen External and *In
  production* (testing grants last seven days) with the full `drive` scope;
  a Web OAuth client with redirect `…/cloud/gdrive/back`; an API key
  restricted to Drive. Secrets `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
  `GOOGLE_API_KEY`. Google's own Picker (`drive.file`) is optional:
  `GOOGLE_PICKER_KEY`, `GOOGLE_APP_ID` and the variable
  `RIZOMATICA_GOOGLE_WINDOW=picker`.
- **Yandex Disk**: an app at <https://oauth.yandex.ru/client/new>, redirect
  `…/cloud/yadisk/back`, disk read and write. `YANDEX_CLIENT_ID`,
  `YANDEX_CLIENT_SECRET`.
- **Dropbox**: a scoped full-Dropbox app, redirect `…/cloud/dropbox/back`,
  `account_info.read`, `files.metadata.read`, `files.content.read`,
  `sharing.write`. `DROPBOX_APP_KEY`, `DROPBOX_APP_SECRET`.
- **MEGA** needs no Secrets: the owner signs in inside the service's picker.

### Visits and faults

Set the repository variable `CF_WEB_ANALYTICS_TOKEN` to count visits with
Cloudflare Web Analytics (no cookies). Faults in readers' browsers go to
`POST /report`, are logged, and are counted in the KV namespace `FAULTS`
(made by wrangler on deploy); the owner reads and clears them in About.

## The chart file

`chart.json`, one item to a line: `format`, `$schema`, then `nodes`,
`edgeStyles`, `splits`, `stickers`, `media`, `comments`, `tagCats`, `refs`
and `settings` (`src/site/chart.schema.json` describes it all). An entry is
a record with named fields:

```json
{"id":"uprising-copy","label":"Beast Wars: Uprising","parent":"uprising","pos":[450,90]}
```

The site publishes the same file at `<site>/chart.json`. Pictures past 2 KB
live in `src/media/` named `<sha256>.<ext>`; Save lifts them out of the
chart, the service checks every name against its bytes, and anything that
leaves the site (Export, the PNG/SVG picture) inlines them again.

## Suggestions

A suggestion is an issue in this repository, posted under the reader's own
account and marked by a comment at the end of its text (not a label, which
GitHub drops for readers). Open suggestions are public; the owner closes them
as Done or Declined from the chart. One account may have ten waiting and post
five an hour.

## On a phone

A finger drives the same gestures as a mouse (`38-touch.js`); a hold stands
for Shift or Ctrl. The site installs as a home-screen app; its service worker
asks the network first, so a stale page is never saved from. With no signal
the owner keeps editing and Save goes to an outbox, sent when the connection
returns.

## Tests

```
node tools/chart_check.js         the chart reads and fits its schema
python3 tests/build_guard.py      the built page against src/
python3 tools/lint.py             the assembled program, per part
node tests/worker.js              the write service
node tests/reckon.js              the reckoner
node tests/snapshots.js           the look, by the pixel (--update to redraw)
node tests/regression.js [src]    the browser suite, against dist or src
node tools/shards.js [src]        the same in four parallel shards
node tests/regression.js --only=callout   one scenario by name
```

The browser suite is 235 named scenarios, independent of one another.

## Licence

The platform is MIT (`LICENSE`). A chart's content — the chart's own
repository, and `tests/fixtures/` here — belongs to its own authors; see `NOTICE`.
