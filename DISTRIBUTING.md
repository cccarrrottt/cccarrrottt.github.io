# Your own copy

This is how to run the chart for yourself: your own site, your own chart,
your own sign-in, saving into your own repository. Everything below is set
up with **your** accounts and **your** keys. Nothing of the original's is
shared: not its write service, not its Cloudflare quota, not its Google or
Yandex apps.

What you end up with is what the original has:

| | |
| --- | --- |
| the site | `https://<you>.github.io`, or `https://<you>.github.io/<repo>`, published by GitHub Pages from your repository |
| the write service | a Cloudflare Worker on your account, `https://rizomatica-api.<your subdomain>.workers.dev` |
| who edits | the GitHub logins you list in `OWNERS` (and `EDITORS`) |
| where the chart lives | wherever you choose at the first Save: `data/chart.json` in your repository, or any file in any repository your app may write to |
| cloud drives | optional; your own Google and Yandex apps |

The README explains each part; this file is the order to do them in. It
takes under an hour, most of it waiting for CI: you copy one value, a
Cloudflare token, and press two buttons on GitHub.

**Or the short way:** a site that everybody reads and nobody edits on it,
with no Cloudflare and no GitHub App, the chart changed by committing a
file. Steps 1, 2 and 5, about ten minutes; see "Without the service" below.

## 1. The repository

1. **Fork** the repository. Named **`<your login>.github.io`**, it is
   served at `https://<you>.github.io`; named anything else, under a path,
   `https://<you>.github.io/<repo>`. Both work: the page is the site at the
   address `site` names (step 2) or below it. A second chart is a second
   repository under the same account.

   Charts under one account share an origin, and with it a browser's
   storage: a script on one of them could read a session kept by another.
   They are all yours, so this is your own code reading your own session;
   just do not publish anybody else's pages from the same account.
2. **Actions.** A fork starts with them switched off: open the *Actions* tab
   and enable them.
3. **Pages.** *Settings → Pages → Build and deployment → Source*:
   **GitHub Actions**. Not a branch: from a branch, Pages publishes the
   README through Jekyll, succeeds, and the site is not the chart.

## 2. The addresses: nothing to write

Your site's address, your write service's, your repository and who may
edit are **worked out by CI** from where it runs (`tools/where.py`, since
0.32.0), and written into the page it publishes; you change no file for
them, and "Sync fork" never meets a line of ours you changed:

| | worked out as | or, if you set this repository **variable** |
| --- | --- | --- |
| the site | `https://<you>.github.io`, or `https://<you>.github.io/<repo>` | `RIZOMATICA_SITE` (a domain of your own) |
| the service | `https://rizomatica-api.<subdomain>.workers.dev` on your Cloudflare account (step 3); none without Cloudflare | `RIZOMATICA_API` |
| who edits | you, the repository's owner | `RIZOMATICA_OWNERS`, and `RIZOMATICA_EDITORS` beside them |
| the chart | `data/chart.json` in your repository, empty until the first Save | `RIZOMATICA_DATA`, which the page sets when you choose a place (see "Where the chart is kept") |

Variables are under *Settings → Secrets and variables → Actions →
Variables*. A fork does not copy them, so a fork of yours never inherits
your chart or your owner either. What CI worked out is printed at the top
of every run, in *Where this copy lives*.

`src/app/00-config.js` and `worker/wrangler.toml` hold the original's
values, and are used only by the repository they name.

**The About panel** carries the original author's contacts (`about-contact`
links in `src/index.html`). Put yours there, or take them out, then run
`node tools/i18n.js` so the translation files follow. What the chart is
called and what it is about are not in that file: they are the chart's (step
5).

**The preview picture** a link to your site shows is `src/site/og-image.png`,
the original's card, with its wordmark and tagline. Put any 1200×630 PNG of
your own in its place (`tools/og-image.js` is how the original drew its
card, and can be edited to draw yours).

## 3. Cloudflare: the write service

1. Make a free Cloudflare account and open *Workers & Pages* once. That
   gives the account its `*.workers.dev` subdomain; your service will be
   `https://rizomatica-api.<subdomain>.workers.dev`, which CI asks Cloudflare
   for itself (step 2).
2. *My Profile → API Tokens → Create Token*, the *Edit Cloudflare Workers*
   template, *Continue*, *Create*. Put the token in your repository as the
   Actions secret `CLOUDFLARE_API_TOKEN` (*Settings → Secrets and variables
   → Actions*). That is the only value you copy. CI asks Cloudflare which
   account the token belongs to; only if it reaches several, add the one the
   service goes on as `CLOUDFLARE_ACCOUNT_ID`. Without a token there is no
   service: the site is published read-only for everybody (see "Without the
   service").

   (The README's "Setting up the write service" describes the other way,
   importing the repository into Cloudflare. Use one, not both.)

Your free plan allows 100,000 requests a day. They are yours: readers of
your site never touch anyone else's service.

## 4. Push, and set up sign-in

1. Push to `main` (or *Actions → CI → Run workflow*). CI builds, runs the
   checks, deploys the service and publishes the site. `SESSION_SECRET`,
   the key sessions are sealed with, is made by the first deploy.
2. Open the run's summary: it names your service's setup page,
   `https://rizomatica-api.<subdomain>.workers.dev/setup`. Open it signed in
   to GitHub as the repository's owner and press **Create the app on
   GitHub**. GitHub shows a GitHub App with everything filled in — the
   callback address, *Contents*, *Issues*, *Variables* and *Actions* read
   and write, no webhook — and you press *Create GitHub App*.
3. GitHub hands the app's keys back to the service, which keeps them (in its
   own KV, sealed with `SESSION_SECRET`), and sends you to install the app.
   Install it on your repository, and on any other repository you mean to
   keep the chart in (more can be added later, from the page).
4. Open your site and press **Sign in**. The page becomes the editor for
   the repository's owner (or the logins in `RIZOMATICA_OWNERS`).

Anybody can open `/setup` before you do, but an app is kept only if the
repository's owner or a listed owner made it; any other is deleted at once.
Once an app is kept, `/setup` only says so. Editors (`RIZOMATICA_EDITORS`)
need nothing more than to be named, in About, on the charts they edit: the
app's own key came with it.

### Making the app by hand

Instead of `/setup`, as before 0.37.2: *GitHub → Settings → Developer
settings → GitHub Apps → New*, homepage your site, callback
`https://rizomatica-api.<subdomain>.workers.dev/callback`, *Expire user
authorization tokens* on, webhook off, the four permissions above, then
generate a client secret and install it. Give the service the client id and
secret either as Actions **secrets** `RIZOMATICA_GITHUB_CLIENT_ID` and
`RIZOMATICA_GITHUB_CLIENT_SECRET` (GitHub refuses secret names that begin
`GITHUB_`; every secret below can be kept this way, as `RIZOMATICA_` and its
name), or in Cloudflare, *your Worker → Settings → Variables and Secrets*, as
**Secrets** `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`. For editors add
`GITHUB_APP_ID` and `GITHUB_APP_PRIVATE_KEY` (the whole `.pem`) the same
way. Keys set like this win over an app `/setup` made.

Never write any of these into `worker/wrangler.toml`: that file is public,
and `tests/worker.js` refuses it if one appears there.

An app made before 0.32.0 has only Contents and Issues: add Variables and
Actions (*Read and write*) on its page, then accept the new permissions
where it is installed (*Settings → Applications → Installed GitHub Apps →
the app*, the banner at the top). Until then choosing a place from the page
is refused, with a word naming the permission.

### Keep `main` for reviewed code

*Settings → Rules → Rulesets → New branch ruleset*, target the default
branch, and turn on *Require a pull request before merging* and *Require
status checks to pass* (pick the checks CI runs: *Build, guard and lint*,
the *Regression* shards, *Snapshots*). Under *Bypass list* add yourself
(Repository admin) and the GitHub App, so that Save from the site, which
commits straight to `main`, goes on working. A one-line edit in GitHub's
web editor then becomes a pull request whose checks run before it lands,
rather than a red `main` that the site cannot publish.

## 5. Your own chart

A fork does not carry the original's chart: yours is kept in
`data/chart.json`, which is not there yet, so your site opens empty.
Sign in, draw, and press **Save**. The first Save asks where the chart is
to be kept — this repository, at `data/chart.json` or any other file, or
any repository the app is installed on — and then makes the file there.
A Save that changes only the chart and its pictures is published at once,
without waiting for the checks.

Change it later in *About → Where the chart is kept*: **Move the chart
there** takes it, pictures and all, to a place that holds no chart yet,
and **Open the chart kept there** switches to a chart already kept
somewhere (one another site of yours keeps, say). Either way the site is
published again from the new place in a minute or two.

The browser suite draws a chart of its own, `tests/fixtures/chart.json`
with its pictures in `tests/fixtures/media/`, and never reads yours. That
is why a code push comes out green whatever your chart holds, and why
bringing in the original's code later does not depend on it either.
The original keeps its chart in a repository of its own, so your copy of
the code carries none of it.

Then give it its own name: *About → The chart's name and description*.
The name is the tab's title and what a link to your site shows, with the
sentence under it; the text below is the top of About. They are saved with
the chart (`settings.title`, `settings.description`, `settings.about`),
and a link's preview follows them at the next publish.

## 6. Optional: cloud drives

Google Drive and Yandex Disk in *My files* need apps of **your own**, on
your service. Follow the README's "The owner's cloud drives" with your
service's address in each redirect URI:

- Google: `https://rizomatica-api.<subdomain>.workers.dev/cloud/gdrive/back`;
  Secrets `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_API_KEY`;
  the scope `https://www.googleapis.com/auth/drive` on the consent screen,
  and the app *In production*, or the drive is connected again every week;
  or, for Google's Picker instead (the service then reaches only the files
  picked, but shows no preview of the others), `GOOGLE_PICKER_KEY`
  restricted to `https://rizomatica-api.<subdomain>.workers.dev/*`,
  `GOOGLE_APP_ID`, the project's number, and the repository
  variable `RIZOMATICA_GOOGLE_WINDOW = picker`.
- Yandex: `https://rizomatica-api.<subdomain>.workers.dev/cloud/yadisk/back`;
  Secrets `YANDEX_CLIENT_ID`, `YANDEX_CLIENT_SECRET`.
- Dropbox: `https://rizomatica-api.<subdomain>.workers.dev/cloud/dropbox/back`;
  an app with scoped access to the full Dropbox and the permissions
  `account_info.read`, `files.metadata.read`, `files.content.read` and
  `sharing.write`; Secrets `DROPBOX_APP_KEY`, `DROPBOX_APP_SECRET`.

A drive whose Secrets are missing is simply not offered. Pictures picked
from a drive are shown to your readers by your service, from your quota.

## 7. Optional: counting visitors

A Cloudflare Web Analytics token as the repository **variable**
`CF_WEB_ANALYTICS_TOKEN` (README, "What the site counts"). Without it your
site counts nothing.

## Without the service

A site everybody reads, with no Cloudflare account, no GitHub App and no
secrets. Nobody signs in on it, the owner included, and there are no
suggestions; the chart changes by a commit of `data/chart.json`.

1. Step 1 as above.
2. Add no Cloudflare secrets. With none, CI names no service and deploys
   none.
3. Push. The site is published as a reader for everybody.

To change the chart, open your copy anywhere but the site and edit it
there: *Export/Import → the page* on the site saves a copy of it that
opens from a disk and edits into that browser. When it is as you want it,
*Export the contents* gives a `chart.json`; commit it as
`data/chart.json` (on GitHub, *Add file → Upload files* into `data/`). A
commit that changes only the chart is published without waiting for the
checks. To add the service later, follow steps 3 and 4.

## Where the chart is kept

In your repository, as `data/chart.json` with its pictures in `data/media/`,
unless the variable `RIZOMATICA_DATA` says otherwise (the page writes it when
you choose a place; you may also set it by hand):
`<owner>/<repo>/<path>/chart.json@<branch>` — for instance
`you/my-charts/chart.json@main`, a repository of its own holding only the
chart and a `media/` folder beside it. Save then commits there, About's
history of edits is that file's, and suggestions are that repository's
issues. Install your GitHub App on that repository too. If it is private,
add an Actions secret `DATA_TOKEN`, a token that may read it, for CI to
fetch the chart with; the chart is public all the same once published.

A chart kept elsewhere is published when this repository's CI runs, and
the service starts that run after each Save (the app's Actions
permission). Without the permission the Save still lands, and the page
says the site follows at its next publish; *Actions → CI → Run workflow*
publishes it by hand. The repository that holds the chart needs at least
one commit (a README will do) before the first Save there.

## The chart as data

Every copy publishes its chart beside the page, at `<site>/chart.json`:
the file Save commits, described by `<site>/chart.schema.json`. GitHub
Pages answers it to any origin, so another page or a script can read your
chart without scraping it; the site's `<head>` names it as the page's data
(`<link rel="alternate" type="application/json">`).

It is the chart as of the last publish, a minute or two after a Save; the
page itself asks the write service for the chart as it is now (`/chart`),
which answers only the site's own pages. The file is in the form it was
saved in, which its `format` names: a reader that wants the newest form
reads the schema's notes on each.

Its pictures are not. On a copy with a write service a picture is named by
its path, `media/<sha256>.<ext>`, and the service passes it on only to the
site's own pages, as a copy for showing: a script elsewhere gets the text
and the shape of the chart, never its files. A copy with no service
publishes `media/` beside the page, and there the paths are files. To show
the chart with its pictures on another page, frame the site.

## The licence

The platform is MIT (`LICENSE`): keep that file, with its copyright line,
in your copy. `NOTICE` says what the licence does not cover, the original's
chart and everything it names or carries; rewrite it for your own chart.

## Checklist

- [ ] fork (any name), Actions on, Pages from GitHub Actions
- [ ] (only if they differ from what CI works out) variables `RIZOMATICA_SITE`, `RIZOMATICA_API`, `RIZOMATICA_OWNERS`, `RIZOMATICA_EDITORS`, `RIZOMATICA_DATA`
- [ ] About contacts changed, `node tools/i18n.js` run
- [ ] Actions secret `CLOUDFLARE_API_TOKEN` (and `CLOUDFLARE_ACCOUNT_ID` only if the token reaches several accounts)
- [ ] pushed; `/setup` from the run's summary: the app created and installed on your repository and wherever the chart is to be kept
- [ ] signed in, a place chosen at the first Save, the chart named in About
- [ ] your own `src/site/og-image.png`
- [ ] (optional) drives' Secrets, analytics variable
