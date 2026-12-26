#!/usr/bin/env python3
"""Assemble the split sources into the single self-contained page.

    python3 build.py                 build dist/ from src/

WHY A BUILD STEP AT ALL

A copy of the chart has to be one file — Export hands a person exactly one,
and it must open from their disk with nothing beside it — so the page is one
file with the CSS and JavaScript inside it. That is a bad way to WRITE the
thing, so the sources live apart — src/index.html, src/style.css,
the chart's file, and the ordered parts in src/app/ — and this script welds them
into dist/rizomatica.html. The site is the same page with its program beside it
(build_site). See APP_PARTS for what "ordered" means and why it is not a
module system.

src/index.html is a real, standalone document: open it through any local
server and the chart runs, with the stylesheet and scripts loaded normally.
Only the built file has them inlined.

ONE OUTPUT

  dist/rizomatica.html        the chart, as a whole <!doctype html> document.

There used to be four: editable or read-only, fragment or document, because
whether a copy could be edited was decided here, at build time. It is decided
when the page is opened now (see SITE_CONFIG in src/app/00-config.js). On the
published site it is a reader until the owner signs in; opened off a disk or
served from anywhere else it is that person's own copy and saves into their
browser. One file, so there is no second copy to forget to republish.

WHERE THE CHART'S CONTENTS LIVE

In one file, the chart.json that `data` in src/app/00-config.js names:
src/chart.json when that is this repository, otherwise the file CI fetches
and names in RIZOMATICA_CHART (chart_file). Save on the site commits the
chart there through the write service (worker/), so the file is current by
construction; with neither, the build draws the empty chart.

It goes into the page as JSON in a script element a browser does not run
(chart_script), and the program reads it with JSON.parse. Until 0.23 it was
src/data.js, eight `const` statements written into the program's own script:
the chart was code on every reader's screen, and the write service needed a
parser of its own to be sure a save held nothing that would run.

It used to be otherwise. A copy published on claude.ai saved by rewriting
its own page, so the newest chart lived in a page nobody had committed, a
build carried the chart over from the dist/rizomatica.html it was replacing, and
`--pull` brought it back into the sources by hand. That copy is gone, and
the carrying, the pull, the backups it needed and tools/data_check.py went
with it: there is no second place for the chart to be ahead.
"""
import base64
import hashlib
import html
import json
import re
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).parent
SRC, DIST = ROOT / 'src', ROOT / 'dist'

# The program, in the order it is assembled.
#
# src/app/ holds one file per subsystem, and they are ORDERED: the page is one
# scope, built by writing these files out one after another, exactly as the
# single app.js used to read top to bottom. So this list is not a directory
# listing that happens to be sorted — it is the program's own order, and the
# only place it is written down. src/index.html loads the same files as
# separate scripts in the same order, and check_index_order below refuses to
# build if the two have drifted apart.
#
# What this split is NOT is a module system. Nothing here has its own scope,
# nothing imports anything, and no name changed meaning by moving. The proof
# is mechanical: the file this produces is byte for byte the file the single
# app.js produced.
APP_PARTS = [
    '../core/chart.js',
    '../core/reckon.js',
    '00-config.js',
    '01-store.js',
    '02-model.js',
    '03-markup.js',
    '04-assets.js',
    '05-render-text.js',
    '06-edge-geometry.js',
    '07-router-ortho.js',
    '08-router-astar.js',
    '09-bends-ports.js',
    '10-decor.js',
    '11-edge-notes.js',
    '11b-note-drag.js',
    '12-ports-draw.js',
    '13-render-nodes.js',
    '14-edges-draw.js',
    '15-amalgam.js',
    '15b-bar-drag.js',
    '16-tags.js',
    '16b-legend-edit.js',
    '17-ask-refs.js',
    '17b-refs-edit.js',
    '18-canvas-gestures.js',
    '18b-carry.js',
    '18c-gesture-edit.js',
    '19-selection-search.js',
    '20-about.js',
    '21-edit-model.js',
    '21b-history.js',
    '22-file-comments.js',
    '22b-drafts.js',
        '23-quick-edit.js',
    '24-rich-fields.js',
    '24b-rule-panel.js',
    '25-figures.js',
    '25b-rich-text.js',
    '26-bio-crop.js',
    '26b-cropper.js',
    '27-sticker-ui.js',
    '28-media-ui.js',
    '29-editors.js',
    '30-node-editor.js',
    '31-free-menu.js',
    '32-guides-bends.js',
    '33-leader.js',
    '34-add-node.js',
    '34b-add-menus.js',
    '34c-cut-paste.js',
    '35-draw-out.js',
    '36-site-owner.js',
    '36b-faults.js',
    '36c-place.js',
    '36d-save.js',
    '36e-charts.js',
    '37-style-bar.js',
    '37b-style-bar-edit.js',
    '38-touch.js',
    '39-lod.js',
    '40-arrays.js',
    '41-text-view.js',
    '42-media-types.js',
    '42b-media-type-form.js',
    '43-i18n.js',
    '44-ink.js',
    '45-clouds.js',
    '46-hand-tools.js',
    '47-scenarios.js',
    '47b-scenario-studio.js',
    '48-history.js',
    '49-background.js',
    '50-select-area.js',
    '51-switch.js',
    '52-templates.js',
    '53-glyphs.js',
    '54-trial-look.js',
]
# The editing parts, which the published site does not hand a reader.
#
# Every reader of the site used to download the whole program, the editor's
# code with it, because the page decides who may edit only once it is open.
# tools/bench-reader-code.js measured what a reader runs: 38% of the bytes.
# Most of what is left is spread through every part, but these are editing
# from top to bottom, and on the site they are a file of their own
# (build_site), fetched once the write service has said the owner or an editor is here
# (loadEditorParts, src/app/36-site-owner.js). Everywhere else — this page,
# an export, src/index.html — they are where APP_PARTS puts them, so the
# program is the one it always was and the suite drives it as it is.
#
# What a reader's page reads of them is not in them: the state of their
# panels and the layers they draw in (26-bio-crop.js), and what drawing,
# copying and exporting call (defId, settleAnchor, the serializers...). A
# function of theirs the rest of the program calls is, on the site, an empty
# one until the file comes (editor_stubs): closing a panel nobody could open
# is nothing to do. One the reader needs an answer from does not belong here.
LAZY_PARTS = [
    '23-quick-edit.js',
    '27-sticker-ui.js',
    '28-media-ui.js',
    '29-editors.js',
    '30-node-editor.js',
    '31-free-menu.js',
    '32-guides-bends.js',
    '33-leader.js',
    '35-draw-out.js',
    '45-clouds.js',
    '18b-carry.js',
    '25b-rich-text.js',
    '34b-add-menus.js',
    '37b-style-bar-edit.js',
    '46-hand-tools.js',
    '47b-scenario-studio.js',
    '49-background.js',
    '50-select-area.js',
    '51-switch.js',
    '52-templates.js',
    '16b-legend-edit.js',
    '21b-history.js',
    '22b-drafts.js',
    '24b-rule-panel.js',
    '34c-cut-paste.js',
    '15b-bar-drag.js',
    '18c-gesture-edit.js',
    '17b-refs-edit.js',
    '42b-media-type-form.js',
    '26b-cropper.js',
    '11b-note-drag.js',
    '36b-faults.js',
    '36c-place.js',
    '36d-save.js',
    '36e-charts.js',
    '54-trial-look.js',
]
# Where a lazy part stood in the site's program, and where it starts in the
# editor's file. Legal comments, so esbuild keeps them; inlineSiteFiles
# (20-about.js) puts each part back where it stood for an export.
LAZY_MARK = '/*! @lazy {} */'
PART_MARK = '/*! @part {} */'
EDITOR_OPEN = '/*! @editor */'
EDITOR_CLOSE = '/*! @editor-end */'
PAGE_BEGIN = '<!-- @@PAGE:BEGIN@@ -->'
PAGE_END = '<!-- @@PAGE:END@@ -->'


def read(p: Path) -> str:
    return p.read_text(encoding='utf-8')


# The chart's core (src/core/chart.js) is the one part that is ALSO a module:
# the write service imports it, so its declarations carry `export`. The page
# is one script, where `export` is a syntax error, so a core part is written
# into the program with that word taken off the front of each declaration and
# not one other byte changed; src/index.html's loader does the same. A core
# part may not import anything, since the page has nothing to give it.
CORE_PREFIX = '../core/'
EXPORTED = re.compile(r'^export (?=(?:async )?function[ *]|const |let |class )', re.M)


def part_text(name: str) -> str:
    """A part as the program holds it. 00-config.js carries the addresses
    this build was given (config_part)."""
    text = read(SRC / 'app' / name)
    if name == '00-config.js':
        return config_part(text)
    if not name.startswith(CORE_PREFIX):
        return text
    if re.search(r'^\s*(import|export\s*\{|export\s+default|export\s*\*)', text, re.M):
        sys.exit(f'build: {name} imports, or exports otherwise than by a declaration;\n'
                 '       a core part is put into the page as it is, where neither means anything')
    return EXPORTED.sub('', text)


def site_weights(site_dir: Path) -> dict:
    """What a reader downloads, gzipped: the program, and the page but for
    the chart it carries (the chart is the owner's to grow, and every Save
    does). The numbers tests/weight.json records and build_guard holds the
    site to; tools/weight.py writes them."""
    import gzip
    app = next((x for x in sorted(site_dir.glob('app.*.js'))), None)
    page = (site_dir / 'index.html').read_bytes()
    page = re.sub(rb'(<script type="application/json" id="chart-data">).*?(</script>)', rb'\1\2', page, flags=re.S)
    return {'reader': len(gzip.compress(app.read_bytes(), 9)) if app else None,
            'page': len(gzip.compress(page, 9))}


def read_app():
    """The whole program, its parts written out in order."""
    missing = [n for n in APP_PARTS if not (SRC / 'app' / n).exists()]
    if missing:
        sys.exit(f'build: src/app/ is missing {", ".join(missing)}')
    stray = sorted(x.name for x in (SRC / 'app').glob('*.js')
                   if x.name not in APP_PARTS)
    if stray:
        # A file nobody listed is a file that is not in the program. That is
        # nearly always a new part someone forgot to add to APP_PARTS, and it
        # fails in the worst possible way — silently, as a function that is
        # simply not there — so it stops the build instead.
        sys.exit(f'build: src/app/ has {", ".join(stray)}, which APP_PARTS does not list')

    texts = [part_text(n) for n in APP_PARTS]
    # The parts are written out with NOTHING between them, here and in the
    # loader in src/index.html, and that is only safe while every one of them
    # ends in a newline. They all do. Nothing made them, and the day one does
    # not, its last line and the next part's first line become one line: a
    # part ending in a `// comment` would comment out the beginning of the
    # part after it, and the program would be missing whatever that line
    # declared — silently, which is the failure this whole file is arranged
    # to prevent everywhere else.
    #
    # A separator would hide the problem rather than fix it, and would change
    # the bytes of a page that is checked against itself. So the invariant is
    # stated instead: end your part with a newline, as every editor does.
    ragged = [n for n, t in zip(APP_PARTS, texts) if t and not t.endswith('\n')]
    if ragged:
        sys.exit(f'build: {", ".join(ragged)} does not end with a newline. The parts\n'
                 '       are concatenated with nothing between them, so its last line\n'
                 "       would be joined to the next part's first one.")
    # The program is written out inside a <script> element, and an HTML
    # parser ends that element at the first closing script tag it meets —
    # in a string, in a regular expression, in a comment. Everything after
    # it would be read as markup and the program would be a syntax error
    # that names no part. A tag the program needs to write is spelled with
    # an escaped slash.
    closing = [n for n, t in zip(APP_PARTS, texts) if re.search(r'</script', t, re.I)]
    if closing:
        sys.exit(f'build: {", ".join(closing)} contains a closing script tag, which ends the\n'
                 '       page\'s <script> wherever it stands; write it with an escaped slash')
    return ''.join(texts)


def check_index_order(index):
    """src/index.html must run the same parts, in the same order.

    index.html is a real document you can open through a local server. It
    fetches the parts, joins them, and runs the result as ONE script — see the
    comment there for why separate <script> tags are not the same program. Its
    list and APP_PARTS have to agree, or the page you develop against and the
    page that gets published are two different programs; that is the one
    failure a split like this can introduce, so it is checked every build.
    """
    listed = re.findall(r"^\s*'([^']+\.js)',\s*$", index, re.M)
    if listed != APP_PARTS:
        extra = [n for n in listed if n not in APP_PARTS]
        absent = [n for n in APP_PARTS if n not in listed]
        why = ('order differs' if not extra and not absent
               else f'index has {extra or "-"}, is missing {absent or "-"}')
        sys.exit(f'build: src/index.html does not load src/app/ in APP_PARTS order ({why})')


def slice_between(text, begin, end, what):
    """The text between two markers, or a clear error naming what is wrong."""
    a = text.find(begin)
    b = text.find(end)
    if a < 0 or b < 0 or b < a:
        sys.exit(f'build: {what} — could not find {begin} … {end}')
    return text[a + len(begin):b]


SHA_META = 'rizomatica-data-sha'


def favicon_link():
    """The tab's icon, "E·R" (it was "R·P" before 0.34.0), written into the head.

    The drawing itself (src/favicon.svg), sharp at every size a tab, a
    bookmark or an installed app asks for — it used to be an 87-pixel PNG,
    which the app opened on blurred. The PNG
    drawn from it (tools/icons.js) follows for a browser that takes no SVG
    icon. Inline as data: addresses rather than files beside the page, so
    they are the same wherever the page is opened (the site, a copy on
    disk, an export) and are never one more request that can fail."""
    svg = (SRC / 'favicon.svg').read_bytes()
    png = (SRC / 'favicon.png').read_bytes()
    return ('<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,'
            + base64.b64encode(svg).decode('ascii') + '">\n'
            '<link rel="alternate icon" type="image/png" href="data:image/png;base64,'
            + base64.b64encode(png).decode('ascii') + '">\n')


def wrap(page, head_extra=''):
    """A page's content, inside the document a browser needs around it."""
    return ('<!doctype html>\n<html lang="en">\n<head>\n'
            '<meta charset="utf-8">\n'
            '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
            + favicon_link()
            + head_extra +
            '</head>\n<body>\n'
            + page +
            '</body>\n</html>\n')


# What a copy may be told from outside, in place of what 00-config.js says:
# CI tells a fork where it lives (tools/where.py), so no fork changes that
# file. Each is the whole value; set and empty is empty (a copy with no
# service has api ''), unset is the file's.
CONFIG_ENV = {'site': 'RIZOMATICA_SITE', 'api': 'RIZOMATICA_API', 'repo': 'RIZOMATICA_REPO', 'data': 'RIZOMATICA_DATA'}
CONFIG_LINE = r"^(\s*{key}: ')([^']*)('.*)$"


def site_config():
    """The site's addresses — site, api, repo, data — as src/app/00-config.js
    says them, or as the environment says them instead (CONFIG_ENV). Read
    as text, one string to a line, so the build need not run the program to
    learn where it will be published."""
    text = read(SRC / 'app' / '00-config.js')
    found = {k: m.group(2) for k in CONFIG_ENV
             for m in [re.search(CONFIG_LINE.format(key=k), text, re.M)] if m}
    if not found.get('site') or 'repo' not in found or 'api' not in found or 'data' not in found:
        sys.exit('build: src/app/00-config.js does not say site, api, repo and data '
                 'as one quoted string to a line')
    for key, name in CONFIG_ENV.items():
        if name in os.environ:
            value = os.environ[name].strip()
            # It is written between quotes into the program; nothing that
            # could end the string or the line gets there.
            if re.search(r"['\\\s<>]", value):
                sys.exit(f'build: {name} has a quote, a backslash, a space or an angle bracket in it: {value!r}')
            found[key] = value
    if not found['site'] or not found['repo']:
        sys.exit('build: the site has no address or no repository (00-config.js, or RIZOMATICA_SITE / RIZOMATICA_REPO)')
    if found['data'] and not re.fullmatch(r'[\w.-]+/[\w.-]+/(?:[^@\s/]+/)*[^@\s/]+\.json(?:@[^@\s]+)?', found['data']):
        sys.exit(f"build: data must say owner/name/path/chart.json@branch, not {found['data']!r}")
    return found


def config_part(text):
    """00-config.js as this build's program carries it: the file, with each
    address the environment gave written in place of the file's. Unchanged
    when nothing was given, so a build of this repository is the file."""
    config = site_config()
    for key in CONFIG_ENV:
        text = re.sub(CONFIG_LINE.format(key=key), lambda m: m.group(1) + config[key] + m.group(3),
                      text, count=1, flags=re.M)
    return text


def chart_file():
    """The chart this build draws: src/chart.json, or the file RIZOMATICA_CHART
    names — the chart CI fetched from the repository `data` names, when that
    is not this one. Its pictures are the media/ folder beside it."""
    named = os.environ.get('RIZOMATICA_CHART', '').strip()
    return Path(named) if named else SRC / 'chart.json'


# A place with no chart in it yet — a fork's data/chart.json before its
# first Save — is drawn as a chart with nothing in it, and named by git's id
# for nothing. The write service says the same of it (NO_CHART and
# EMPTY_CHART_TEXT in worker/index.js), so the first Save is made on what
# the service finds there, and makes the file.
NO_CHART = '0' * 40
EMPTY_CHART_TEXT = '{\n  "nodes": []\n}\n'


def chart_text():
    """The chart's text, or the empty chart where there is no file yet."""
    f = chart_file()
    return read(f) if f.is_file() else EMPTY_CHART_TEXT


def chart_sha():
    """Which chart.json the page is made from, as git names it — the blob id
    of the file's bytes — or NO_CHART for none."""
    f = chart_file()
    if not f.is_file():
        return NO_CHART
    raw = f.read_bytes()
    return hashlib.sha1(b'blob %d\0' % len(raw) + raw).hexdigest()


def site_origin():
    """The published site's address, as the program names it: an origin, or
    an origin and a path when Pages serves the repository under one
    (https://<login>.github.io/<repo>). Never with the slash after it, so
    every address below it is written base + '/' + name."""
    return site_config()['site'].rstrip('/')


def chart_words():
    """What the chart is called and says it is: settings.title and
    settings.description in src/chart.json, which the owner writes in About
    (showChartWords, src/app/20-about.js). They used to be constants here,
    a sentence about Transformers continuity that every copy of the
    platform published as its own until somebody found it. Absent, the
    platform's name, and no sentence."""
    try:
        settings = json.loads(chart_text()).get('settings') or {}
    except (ValueError, AttributeError):
        settings = {}
    def word(key):
        v = settings.get(key) if isinstance(settings, dict) else None
        return v.strip() if isinstance(v, str) else ''
    return word('title') or APP_NAME, word('description')


# The esbuild that minifies the site's program and stylesheet is pinned in
# package.json, so the same sources always give the same bytes and so the
# same file names. ESBUILD names another copy (CI's deploy job installs one
# on its own, without the browsers and linters the tests need, and must pin
# the same version).


def esbuild_path():
    for cand in (os.environ.get('ESBUILD'), ROOT / 'node_modules' / '.bin' / 'esbuild',
                 shutil.which('esbuild')):
        if cand and Path(cand).exists():
            return str(cand)
    return None


def minify_for_site(text, kind):
    """The site's program or stylesheet as a reader's browser needs it.

    Nearly half of the program's text is comments, written for whoever works
    on it next and worth keeping there; a reader's browser downloads them and
    throws them away. Minified, the program goes from ~490 to ~200 KB gzipped
    and the stylesheet from ~60 to ~29. Only whitespace and syntax are
    touched, never names: the program is one script whose top-level names
    every part reads, and the tests call them by name.

    The program gets a source map beside it, so a stack trace from a
    reader's browser can still be read against the source. Without esbuild
    the files go out as they are — locally that is fine, and CI says it must
    have one (RIZOMATICA_MINIFY=required), so the site is never published
    unminified by accident.

    Returns (text, map_text or None)."""
    exe = esbuild_path()
    if not exe:
        if os.environ.get('RIZOMATICA_MINIFY') == 'required':
            sys.exit('build: esbuild is required to build the site (npm install)')
        return text, None
    with tempfile.TemporaryDirectory() as d:
        src = Path(d) / f'app.{kind}'
        out = Path(d) / f'out.{kind}'
        src.write_text(text, encoding='utf-8')
        args = [exe, str(src), f'--outfile={out}', '--charset=utf8', '--log-level=error']
        if kind == 'js':
            # Inline: the only legal comments in the program are the marks
            # where the editing parts stood (LAZY_MARK), which an export reads.
            args += ['--legal-comments=inline', '--minify-whitespace', '--minify-syntax', '--sourcemap=external', '--sources-content=true']
        else:
            args += ['--legal-comments=none', '--minify']
        r = subprocess.run(args, capture_output=True, text=True)
        if r.returncode != 0:
            sys.exit(f'build: esbuild could not minify the site\'s {kind}:\n{r.stderr}')
        mini = out.read_text(encoding='utf-8')
        mapped = Path(str(out) + '.map')
        smap = mapped.read_text(encoding='utf-8') if mapped.exists() else None
    # The program is put back inside a <script> when the site exports itself
    # (inlineSiteFiles), and the parser ends that element at the first
    # closing tag it meets, wherever it stands.
    if kind == 'js' and re.search(r'</script', mini, re.I):
        sys.exit('build: the minified program contains a closing script tag')
    return mini, smap


def split_site_program(app_js):
    """The program as the site carries it: (what every page runs, the editor).

    The first is the program with each of LAZY_PARTS replaced by its mark;
    the second is those parts in order, each after a mark of its own. Put
    each back where its mark stands and the program is whole again."""
    texts = {n: part_text(n) for n in APP_PARTS}
    if ''.join(texts[n] for n in APP_PARTS) != app_js:
        sys.exit('build: the program is not its parts written out in order')
    unknown = [n for n in LAZY_PARTS if n not in APP_PARTS]
    if unknown:
        sys.exit(f'build: LAZY_PARTS names {", ".join(unknown)}, which APP_PARTS does not list')
    head = ''.join(LAZY_MARK.format(n) + '\n' if n in LAZY_PARTS else texts[n] for n in APP_PARTS)
    editor = ''.join(PART_MARK.format(n) + '\n' + texts[n] for n in APP_PARTS if n in LAZY_PARTS)
    return head, editor


def promised_stubs():
    """The functions tools/lazy.js lists in KNOWN, as promises that a reader
    never reaches them, but for those ASKED_BY_READERS says a reader's page
    asks in its ordinary course. Their stand-ins say so when called
    (stubReached), so a broken promise shows in About's list of faults."""
    text = read(ROOT / 'tools' / 'lazy.js')
    def block(open_, close):
        start = text.index(open_) + len(open_)
        return re.sub(r"'(?:\\.|[^'\\])*'", "''", text[start:text.index(close, start)])
    known = set(re.findall(r'(?:^|[,{])\s*([A-Za-z_$][\w$]*)\s*:', block('const KNOWN = {', '\n};'), re.M))
    start = text.index('const ASKED_BY_READERS = [')
    asked = set(re.findall(r"'([A-Za-z_$][\w$]*)'", text[start:text.index('];', start)]))
    return known - asked


def editor_stubs(head_js, editor_js):
    """An empty function for each one the editing parts declare and the rest
    of the program names, so that on the site a call before the editor has
    come does nothing rather than throw. Declared again by the editor's file
    when it comes, which replaces them.

    A name is matched as a word anywhere in the rest of the program, a
    comment included: a stub too many costs a dozen bytes, one too few is
    a ReferenceError on a reader's screen."""
    # Every word of the rest not after a dot, gathered once: a search per
    # name over the whole program was nearly all of a build's time.
    named = set(re.findall(r'(?<![\w$.])[\w$]+', head_js))
    promised = promised_stubs()
    out = []
    for m in re.finditer(r'^(async\s+)?function\s*(\*?)\s*([\w$]+)', editor_js, re.M):
        name = m.group(3)
        if name in named:
            body = f'stubReached("{name}")' if name in promised else ''
            out.append(f'{m.group(1) or ""}function{m.group(2)} {name}(){{{body}}}')
    return out


VERSION_LOG_OPEN = 'const VERSION_LOG = ['
VERSION_LOG_CLOSE = '\n];\n'   # the first line that is only a closing bracket


def lift_version_log(app_js):
    """The program with its version log taken out, and the log as a file.

    The log is ~86 KB of the program, 30 KB of it gzipped — a seventh of
    what a reader downloads before the chart can be touched — and it is
    shown only when someone unfolds the history in About. So on the site
    it is a file beside the program, named by its bytes like the program,
    and the program holds that name in its place (renderVersionInfo,
    20-about.js). The file is the literal as JSON (js_literal_json), which
    the page reads as data; an export puts it back where the name stands
    (inlineSiteFiles), where JSON is an expression like the literal was.
    """
    start = app_js.find(VERSION_LOG_OPEN)
    end = app_js.find(VERSION_LOG_CLOSE, start)
    if start < 0 or end < 0 or app_js.find(VERSION_LOG_OPEN, start + 1) >= 0:
        sys.exit('build: 20-about.js has no single `const VERSION_LOG = [` closed by a line '
                 'of its own, so the site cannot carry the log beside the program')
    end += 2
    literal = js_literal_json(app_js[start + len(VERSION_LOG_OPEN) - 1:end])
    name = f'versions.{hashlib.sha256(literal.encode("utf-8")).hexdigest()[:16]}.js'
    return (app_js[:start] + f'const VERSION_LOG = "{name}"' + app_js[end:], name, literal)


def js_literal_json(literal):
    """The version log, which the source writes as a JavaScript literal, as JSON.

    The site's page reads the file with JSON.parse. It used to run it, with
    Function(), and a page that may run text as code cannot have a
    Content-Security-Policy that keeps a stray script from reading the
    owner's session (site_policy). JSON is also an expression, so an export
    still puts the file back where its name stands and has a program.

    Only what the log is written with is read: arrays, objects with bare
    keys, single-quoted strings with \\u escapes. Anything else stops the
    build and says where, rather than being guessed at.
    """
    out, at, n = [], 0, len(literal)
    token = re.compile(r"\s+|[\[\]{},:]|[A-Za-z_]\w*(?=\s*:)|'((?:[^'\\\n]|\\u[0-9a-fA-F]{4}|\\['\\])*)'")
    while at < n:
        m = token.match(literal, at)
        if not m:
            line = literal.count('\n', 0, at) + 1
            sys.exit(f'build: the version log has something at its line {line} that is not '
                     f'an array, an object, a bare key or a single-quoted string: {literal[at:at + 40]!r}')
        text = m.group(0)
        if m.group(1) is not None:
            raw = re.sub(r"\\u([0-9a-fA-F]{4})|\\(['\\])",
                         lambda e: chr(int(e.group(1), 16)) if e.group(1) else e.group(2), m.group(1))
            # An emoji is written as its two halves, \ud83d\ude00; joined here.
            raw = raw.encode('utf-16', 'surrogatepass').decode('utf-16')
            # "<" stays escaped, as in the chart's element (chart_script): an
            # export puts this text back inside a <script>.
            out.append(json.dumps(raw, ensure_ascii=False).replace('<', '\\u003c')
                       .replace('\u2028', '\\u2028').replace('\u2029', '\\u2029'))
        elif text[0].isalpha() or text[0] == '_':
            out.append(json.dumps(text))
        else:
            out.append(text)
        at = m.end()
    # A comma before a closing bracket is allowed in the source, not in JSON.
    for i, t in enumerate(out):
        if t == ',':
            k = next((k for k in range(i + 1, len(out)) if out[k].strip()), None)
            if k is not None and out[k] in (']', '}'):
                out[i] = ''
    text = ''.join(out)
    json.loads(text)   # what was read is what JSON reads
    return text


def chart_script(text):
    """src/chart.json as the page carries it: a JSON script element.

    The file has to be JSON that parses — the page reads it with JSON.parse
    and nothing else, so a file that does not would make a page with no
    chart in it, published. And it has to be an object with its entries in
    `nodes`, which is the least the page reads a chart from. What else it
    holds is the schema's to say (tools/chart_check.js, in CI).

    Inside a script element the HTML parser ends the element at the first
    closing script tag it meets, string or not, and "<!--" changes how the
    rest is read. So every "<" is written \\u003c, which JSON reads back as
    the same character; outside a string a JSON text has no "<" to change.
    The page does the same when it writes the chart into an export
    (chartForScript, src/app/20-about.js). U+2028 and U+2029 are escaped
    with it, as the page escapes them.
    """
    try:
        data = json.loads(text)
    except ValueError as e:
        sys.exit(f'build: src/chart.json is not JSON that parses: {e}')
    if not isinstance(data, dict) or not isinstance(data.get('nodes'), list):
        sys.exit('build: src/chart.json is not a chart: it has no list of entries under "nodes"')
    body = (text.rstrip('\n').replace('<', '\\u003c')
            .replace('\u2028', '\\u2028').replace('\u2029', '\\u2029'))
    return f'<script type="application/json" id="{CHART_ID}">\n{body}\n</script>'


def lang_script():
    """The translations written so far, as the page carries them.

    src/i18n/<lang>.json holds every text the page says with its
    translation beside it, most of them empty until somebody writes them
    (tools/i18n.js keeps the files up to date). Only what is written goes
    into the page — an empty translation is English, which the page
    already says — so a language nobody has translated yet costs a page
    nothing. Read by 43-i18n.js, in a JSON element as the chart is, with
    every "<" escaped for the same reason.
    """
    tables = {}
    for f in sorted((SRC / 'i18n').glob('*.json')):
        try:
            data = json.loads(read(f))
        except ValueError as e:
            sys.exit(f'build: {f.relative_to(ROOT)} is not JSON that parses: {e}')
        every = data.get('strings') or {}
        strings = {k: v for k, v in every.items() if isinstance(v, str) and v}
        # `total` lets the page offer a language only once most of it is
        # written (langReady, 43-i18n.js).
        tables[data.get('language') or f.stem] = {'name': data.get('name') or f.stem, 'strings': strings,
                                                  'total': len(every)}
    body = (json.dumps(tables, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
            .replace('\u2028', '\\u2028').replace('\u2029', '\\u2029'))
    return f'<script type="application/json" id="i18n-data">\n{body}\n</script>'


# The id of the chart's element. The program finds it by this name
# (CHART_ELEMENT_ID, src/app/01-store.js), and the build refuses a program
# that does not.
CHART_ID = 'chart-data'


def build_site(head_rest, css, body, chart, app_js, data_sha):
    """dist/site/: the published site, as CI puts it on Pages.

    The same page as dist/rizomatica.html but for where the program and the
    stylesheet are: beside it, in files named by the hash of their bytes,
    instead of inside it. A Save on the site changes src/chart.json and nothing
    else, and Pages publishes the result at once — so with everything in one
    file, every Save made every reader download the whole program again, a
    megabyte and a half of it, to see a chart of a few kilobytes change.
    Named by their bytes, the program and the stylesheet are the same files
    until the code changes, and a browser that has them keeps them.

    Only here. A copy that leaves the site — Export, the page on claude.ai,
    a file opened from a disk — is one file as before: the page puts the two
    back inside it when it reads its own source (inlineSiteFiles,
    src/app/20-about.js), which is why the tags carry data-inline.
    """
    out = DIST / 'site'
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    sizes = {}
    names = {}
    app_js, editor_js = split_site_program(app_js)
    app_js, log_name, log_text = lift_version_log(app_js)
    (out / log_name).write_text(log_text, encoding='utf-8')
    # The editor first: the program names it.
    text, smap = minify_for_site(editor_js, 'js')
    if smap:
        map_name = f'editor.{hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]}.map'
        (out / map_name).write_text(smap, encoding='utf-8')
        text = text.rstrip('\n') + f'\n//# sourceMappingURL={map_name}\n'
    editor_name = f'editor.{hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]}.js'
    (out / editor_name).write_text(text, encoding='utf-8')
    sizes['editor'] = len(text)
    stubs = editor_stubs(app_js, editor_js)
    for kind, text in (('app', app_js), ('style', css)):
        ext = 'js' if kind == 'app' else 'css'
        text, smap = minify_for_site(text, ext)
        if kind == 'app':
            text = (text.rstrip('\n') + f'\n{EDITOR_OPEN}\n' + '\n'.join(stubs)
                    + f'\nvar RIZOMATICA_EDITOR = "{editor_name}";\n{EDITOR_CLOSE}\n')
        if smap:
            # Named by the program it maps, before the line naming it is
            # added — that line is part of the bytes the program is named by.
            map_name = f'{kind}.{hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]}.map'
            (out / map_name).write_text(smap, encoding='utf-8')
            text = text.rstrip('\n') + f'\n//# sourceMappingURL={map_name}\n'
        name = f'{kind}.{hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]}.{ext}'
        (out / name).write_text(text, encoding='utf-8')
        names[kind] = name
        sizes[kind] = len(text)
    charset = '<meta charset="utf-8">'
    content = (f'{charset}\n{PAGE_BEGIN}\n{head_rest}\n\n'
               f'<link rel="stylesheet" href="{names["style"]}" data-inline>{body}\n\n'
               f'{chart}\n'
               f'<script src="{names["app"]}" data-inline></script>\n{PAGE_END}\n')
    origin = site_origin()
    title, description = chart_words()
    said = (f'<meta name="description" content="{html_attr(description)}">\n'
            f'<meta property="og:description" content="{html_attr(description)}">\n') if description else ''
    # What a link to the site shows when it is pasted into a chat. Only the
    # site's own document says it: an exported copy is cut out between the
    # markers and is nobody's address. Beside it, where the chart can be had
    # as data (chart.json, published below).
    preview = (
        site_policy(content, bool(analytics_beacon()))
        + f'<meta name="{SHA_META}" content="{data_sha}">\n'
        '<meta property="og:type" content="website">\n'
        f'<meta property="og:site_name" content="{html_attr(title)}">\n'
        f'<meta property="og:title" content="{html_attr(title)}">\n'
        + said +
        f'<meta property="og:url" content="{origin}/">\n'
        f'<meta property="og:image" content="{origin}/{OG_IMAGE}">\n'
        '<meta property="og:image:width" content="1200">\n'
        '<meta property="og:image:height" content="630">\n'
        '<meta name="twitter:card" content="summary_large_image">\n'
        '<link rel="alternate" type="application/json" href="chart.json">\n'
        + analytics_beacon())
    page = wrap(content, preview)
    (out / 'index.html').write_text(page, encoding='utf-8')
    site_files = SRC / 'site'
    for f in sorted(site_files.iterdir()):
        if f.name == 'chart.schema.json':
            # A schema names itself by where it is published, and that is
            # the site's address in 00-config.js, not the one the file was
            # written with — a copy published elsewhere names its own.
            schema = re.sub(r'("\$id":\s*")[^"]*(/chart\.schema\.json")',
                            lambda m: m.group(1) + origin + m.group(2),
                            read(f), count=1)
            (out / f.name).write_text(schema, encoding='utf-8')
        elif f.name == 'manifest.webmanifest':
            # The app a phone keeps is called what the chart is.
            manifest = json.loads(read(f))
            manifest['name'] = title
            if description:
                manifest['description'] = description
            else:
                manifest.pop('description', None)
            (out / f.name).write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        elif f.is_file():
            shutil.copyfile(f, out / f.name)
    # The chart as data, at <site>/chart.json, for anyone who would rather
    # read it than look at it: the file Save commits, named against the
    # schema published beside it. Pages answers every origin
    # (Access-Control-Allow-Origin: *), so a script elsewhere can fetch it;
    # the pictures it names are files beside it only on a copy with no service.
    published = re.sub(r'("\$schema":\s*")[^"]*(/chart\.schema\.json")',
                       lambda m: m.group(1) + origin + m.group(2),
                       chart_text(), count=1)
    (out / 'chart.json').write_text(published, encoding='utf-8')
    if not (out / OG_IMAGE).exists():
        sys.exit(f'build: src/site/{OG_IMAGE} is missing; the preview names it (tools/og-image.js makes it)')
    chart_pages(out, origin, title)
    print(f'  dist/site/index.html   {len(page):>8,} chars, '
          f'{names["app"]} {sizes["app"]:,}, {editor_name} {sizes["editor"]:,}, {names["style"]} {sizes["style"]:,}'
          + ('' if esbuild_path() else ' (not minified: no esbuild)'))


# The owner's other charts (RIZOMATICA_CHARTS, worker/charts.js) live at
# ?c=<slug> of the one page, and a crawler that reads a link's preview runs
# no script, so it would only ever see the main chart's words. Each gets a
# page of its own at c/<slug>/ that says its words and sends a reader on.
CHART_SLUG_RE = re.compile(r'[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?')
DATA_PLACE_RE = re.compile(r'([\w.-]+/[\w.-]+)/((?:[^@\s/]+/)*[^@\s/]+\.json)(?:@([^@\s]+))?')
CHART_CARDS = DIST / 'chart-cards.json'
LOGO_TYPES = {'png': 'image/png', 'jpg': 'image/jpeg', 'jpeg': 'image/jpeg', 'gif': 'image/gif',
              'webp': 'image/webp', 'svg': 'image/svg+xml'}


def listed_charts():
    """RIZOMATICA_CHARTS as CI hands it over, each with the file it names
    when that is in the checkout beside the main chart; None for a file
    this build cannot reach."""
    raw = os.environ.get('RIZOMATICA_CHARTS', '').strip()
    if not raw:
        return []
    try:
        listed = json.loads(raw)
    except ValueError:
        sys.exit('build: RIZOMATICA_CHARTS is not JSON')
    data = site_config()['data']
    m = DATA_PLACE_RE.fullmatch(data) if data else None
    main_repo, main_path, main_branch = (m.group(1), m.group(2), m.group(3) or '') if m else \
        (site_config()['repo'], 'src/chart.json', '')
    named = chart_file().resolve().as_posix()
    root = Path(named[:-len(main_path)]) if named.endswith('/' + main_path) else None
    charts, seen = [], set()
    for c in listed if isinstance(listed, list) else []:
        slug = c.get('slug') if isinstance(c, dict) else None
        if not isinstance(slug, str) or not CHART_SLUG_RE.fullmatch(slug) or slug in seen:
            continue
        seen.add(slug)
        d = DATA_PLACE_RE.fullmatch(str(c.get('data') or ''))
        f = None
        branch = d.group(3) or '' if d else ''
        if d and root and d.group(1).lower() == main_repo.lower() \
                and (not branch or not main_branch or branch == main_branch) \
                and '..' not in d.group(2).split('/'):
            f = root / d.group(2)
        charts.append({'slug': slug, 'title': str(c.get('title') or '').strip(), 'file': f})
    return charts


def logo_uri(logo, chart_dir):
    """settings.logo as a data: URI for the card, or None."""
    if not isinstance(logo, str):
        return None
    if logo.startswith('data:image/'):
        return logo
    m = re.fullmatch(r'media/[0-9a-f]{64}\.([a-z0-9]+)', logo)
    if m and m.group(1) in LOGO_TYPES and (chart_dir / logo).is_file():
        return f'data:{LOGO_TYPES[m.group(1)]};base64,' + base64.b64encode((chart_dir / logo).read_bytes()).decode('ascii')
    return None


def script_hash(text):
    return "'sha256-" + base64.b64encode(hashlib.sha256(text.encode('utf-8')).digest()).decode('ascii') + "'"


def chart_page(origin, slug, title, description, site_title):
    """c/<slug>/index.html: the chart's words for a link's preview, and on
    to ?c=<slug> of the page, with the rest of the address kept."""
    go = (f"var q=location.search.replace(/^\\?/,'');"
          f"location.replace('../../?c={slug}'+(q?'&'+q:'')+location.hash);")
    said = (f'<meta name="description" content="{html_attr(description)}">\n'
            f'<meta property="og:description" content="{html_attr(description)}">\n') if description else ''
    return ('<!DOCTYPE html>\n<html><head><meta charset="utf-8">\n'
            f'<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src {script_hash(go)}">\n'
            f'<title>{html.escape(title, quote=False)}</title>\n'
            + said +
            '<meta property="og:type" content="website">\n'
            f'<meta property="og:site_name" content="{html_attr(site_title)}">\n'
            f'<meta property="og:title" content="{html_attr(title)}">\n'
            f'<meta property="og:url" content="{origin}/c/{slug}/">\n'
            f'<meta property="og:image" content="{origin}/c/{slug}/{OG_IMAGE}">\n'
            '<meta property="og:image:width" content="1200">\n'
            '<meta property="og:image:height" content="630">\n'
            '<meta name="twitter:card" content="summary_large_image">\n'
            '<link rel="alternate" type="application/json" href="chart.json">\n'
            f'<noscript><meta http-equiv="refresh" content="0; url=../../?c={slug}"></noscript>\n'
            f'<script>{go}</script>\n'
            f'</head><body><p><a href="../../?c={slug}">{html.escape(title, quote=False)}</a></p></body></html>\n')


def chart_pages(out, origin, site_title):
    """A page and the chart as data for each of the owner's other charts,
    and the cards tools/chart-cards.js draws for their previews. Until it
    draws one, a chart's preview shows the site's."""
    charts = listed_charts()
    # A link to a chart the site has not been built for yet still opens it.
    lost = ("var m=/^(.*)\\/c\\/([a-z0-9-]{1,40})\\/?$/.exec(location.pathname);"
            "if(m)location.replace(m[1]+'/?c='+m[2]+location.search.replace(/^\\?/,'&')+location.hash);")
    (out / '404.html').write_text(
        '<!DOCTYPE html>\n<html><head><meta charset="utf-8">\n'
        f'<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src {script_hash(lost)}">\n'
        f'<title>{html.escape(site_title, quote=False)}</title>\n<script>{lost}</script>\n'
        f'</head><body><p>There is nothing at this address. <a href="{origin}/">The chart</a></p></body></html>\n', encoding='utf-8')
    cards = []
    for c in charts:
        f = c['file']
        text = read(f) if f and f.is_file() else EMPTY_CHART_TEXT
        try:
            settings = json.loads(text).get('settings') or {}
        except (ValueError, AttributeError):
            settings = {}
        word = lambda k: settings.get(k).strip() if isinstance(settings, dict) and isinstance(settings.get(k), str) else ''
        title = word('title') or c['title'] or c['slug']
        description = word('description')
        here = out / 'c' / c['slug']
        here.mkdir(parents=True)
        (here / 'index.html').write_text(chart_page(origin, c['slug'], title, description, site_title), encoding='utf-8')
        if f is not None:
            published = re.sub(r'("\$schema":\s*")[^"]*(/chart\.schema\.json")',
                               lambda m: m.group(1) + origin + m.group(2), text, count=1)
            (here / 'chart.json').write_text(published, encoding='utf-8')
        else:
            print(f'  c/{c["slug"]}/: its chart is kept where this build cannot read it; no chart.json')
        shutil.copyfile(out / OG_IMAGE, here / OG_IMAGE)
        cards.append({'slug': c['slug'], 'title': title, 'description': description,
                      'logo': logo_uri(settings.get('logo') if isinstance(settings, dict) else None, f.parent if f else ROOT)})
    if not charts:
        CHART_CARDS.unlink(missing_ok=True)
        return
    CHART_CARDS.write_text(json.dumps(cards, ensure_ascii=False), encoding='utf-8')
    print(f'  dist/site/c/            {len(charts)} chart page(s)')


EMBED_FRAMES = (" https://www.youtube-nocookie.com https://player.vimeo.com https://rutube.ru"
                " https://www.dailymotion.com https://vkvideo.ru")


def site_policy(content, counted):
    """The site's Content-Security-Policy, as a <meta>: Pages sends no headers.

    The owner's session is in localStorage, and it opens a GitHub token
    that can write to the repository. Any script that runs on the site's
    origin can read it, so the policy is about which scripts may run: the
    site's own files, Cloudflare's counter when there is one, and the few lines the page
    carries inline, each by the hash of its text — the font stylesheet's
    onload, found in the page rather than listed here, and the prerendered
    drawing's placement, which tools/prerender.js adds when it writes it.
    Nothing may be run from a string (no 'unsafe-eval'), nothing embedded,
    no <base>, no form sent anywhere. Requests go to the site, the write
    service, GitHub's API (the suggestions list), the fonts and the counter.

    Styles may be inline: the page sets hundreds of them as it draws, and a
    style cannot read localStorage. Pictures may come from anywhere on
    https, since an entry's picture may be any address.

    Outside the page's markers, like the preview: an exported copy runs its
    program inline and would be refused by it.
    """
    api = site_config()['api'].rstrip('/')
    handlers = sorted(set(re.findall(r'<[^>]*\son[a-z]+=(?:"([^"]*)"|\'([^\']*)\')', content)))
    hashes = ' '.join(f"'sha256-{base64.b64encode(hashlib.sha256(html.unescape(a or b).encode('utf-8')).digest()).decode()}'"
                      for a, b in handlers)
    policy = '; '.join([
        "default-src 'self'",
        "script-src 'self'" + (' https://static.cloudflareinsights.com' if counted else '')
        + (f" 'unsafe-hashes' {hashes}" if hashes else ''),
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        # A chart's own faces come from the service, like its pictures.
        f"font-src 'self' data:{' ' + api if api else ''} https://fonts.gstatic.com",
        "img-src 'self' data: blob: https:",
        "media-src 'self' data: blob: https:",
        f"connect-src 'self'{' ' + api if api else ''} https://api.github.com https://fonts.googleapis.com"
        " https://fonts.gstatic.com" + (' https://cloudflareinsights.com' if counted else ''),
        # Google's Picker comes up over the chart, in the service's page.
        # …and a clip from another site plays in that site's own player, from
        # these alone (VIDEO_EMBEDS, 04-assets.js, keeps the same list).
        f"frame-src 'self'{' ' + api if api else ''}" + EMBED_FRAMES,
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'none'",
    ])
    return f'<meta http-equiv="Content-Security-Policy" content="{policy}">\n'


def analytics_beacon():
    """Cloudflare Web Analytics, when the site has a token for it.

    It counts visits without a cookie and without anything kept in the
    reader's browser, so there is nothing to ask a reader's leave for. The
    token comes from the environment (CI passes the repository variable
    CF_WEB_ANALYTICS_TOKEN) rather than from the sources, so a fork, a local
    build and the tests have no counter; and it sits beside the preview
    tags, outside the page's markers, so an exported copy never counts its
    holder's visits on the owner's account.
    """
    token = os.environ.get('CF_WEB_ANALYTICS_TOKEN', '').strip()
    if not token:
        return ''
    # Cloudflare offers the token inside a whole <script> snippet, and the
    # snippet is what gets pasted. Take the token out of it rather than fail
    # the publish over it: only the token is ever written into the page.
    pasted = re.search(r'"token"\s*:\s*"([^"]*)"', token)
    if pasted:
        token = pasted.group(1).strip()
    if not re.fullmatch(r'[0-9A-Za-z]{16,64}', token):
        sys.exit('build: CF_WEB_ANALYTICS_TOKEN is not a Web Analytics token')
    return ('<script defer src="https://static.cloudflareinsights.com/beacon.min.js"'
            f' data-cf-beacon=\'{{"token": "{token}"}}\'></script>\n')


# The platform's name, which a chart that names itself nothing is called by
# (APP_NAME in src/app/20-about.js says the same).
APP_NAME = 'Rizomatica API'
OG_IMAGE = 'og-image.png'


def wordmark_html(name):
    """The wordmark on the top bar: the chart's name, its words joined by
    the red dot, where a line may break on a phone. The same as wordmarkHtml
    (src/app/20-about.js), which writes it again for a chart renamed or
    imported since the build."""
    return '<span>·</span><wbr>'.join(html.escape(w, quote=False) for w in name.split())


def html_attr(text):
    return (text.replace('&', '&amp;').replace('"', '&quot;')
            .replace('<', '&lt;').replace('>', '&gt;'))


def build():
    index = read(SRC / 'index.html')
    check_index_order(index)
    head = slice_between(index, '<!-- @@HEAD:BEGIN@@ -->', '<!-- @@HEAD:END@@ -->',
                         'src/index.html head block').strip('\n')
    body = slice_between(index, '<!-- @@BODY:BEGIN@@ -->', '<!-- @@BODY:END@@ -->',
                         'src/index.html body block').rstrip('\n')
    css = read(SRC / 'style.css')
    chart = chart_script(chart_text()) + '\n' + lang_script()
    app_js = read_app()

    # Markers around everything the page is made of.
    #
    # The page has to be able to read its own source back, to Export an
    # edited copy of itself. Fetching its own URL is the good way, but a
    # page opened from a disk cannot, and the fallback — serialising the
    # live DOM — hands back whatever else is in the document by then (an
    # extension's script, the analytics beacon on the site), not just us.
    #
    # These markers make the fallback exact: the page can cut out its own
    # content and nothing else. The opening marker goes AFTER the charset
    # meta, not before it.
    #
    # A comment that appears before <html> is attached to the document, not
    # to <head>, and documentElement.outerHTML starts at <html> — so a
    # marker in the first line is simply not there when the page serialises
    # itself, which is the one situation it exists for. After the first
    # element the parser is inside <head> and keeps it.
    charset = '<meta charset="utf-8">'
    head_rest = head[len(charset):].lstrip('\n') if head.startswith(charset) else head
    # The tab says what the chart is called; the program says it again once
    # it runs (showChartWords), for a chart imported or renamed since.
    head_rest = re.sub(r'<title>[^<]*</title>', lambda m: f'<title>{html.escape(chart_words()[0], quote=False)}</title>',
                       head_rest, count=1)
    # And so does the wordmark on the top bar (wordmarkHtml says how).
    body = re.sub(r'(<div class="mark" id="wordmark">)[\s\S]*?(</div>)',
                  lambda m: m.group(1) + wordmark_html(chart_words()[0]) + m.group(2), body, count=1)
    page = (f'{charset}\n{PAGE_BEGIN}\n{head_rest}\n\n<style>{css}</style>{body}\n\n'
            f'{chart}\n<script>\n{app_js}</script>\n{PAGE_END}\n')

    # Which chart.json this page was built from, as git names it: the blob id
    # of the file's bytes. The write service compares it with the file in
    # the repository before it commits a save, so a page that is behind the
    # repository cannot write an older chart over a newer one. In CI — the
    # only place the site is built — the page's data IS this file.
    #
    # It goes in the wrapper's <head>, outside the page's markers, and the
    # program reads it from there (DATA_SHA, src/app/01-store.js). Written
    # into the program it would make the program different after every Save,
    # and on the site the program is a file named by its hash, kept by every
    # reader's browser for exactly as long as it does not change.
    data_sha = chart_sha()
    if f"CHART_ELEMENT_ID = '{CHART_ID}'" not in app_js:
        sys.exit(f'build: the program does not read the chart from #{CHART_ID}; see CHART_ELEMENT_ID in src/app/01-store.js')
    if SHA_META not in app_js:
        sys.exit(f'build: the program does not read <meta name="{SHA_META}">; see DATA_SHA in src/app/01-store.js')

    # The document skeleton a browser needs. The markers stay around exactly
    # the same content they always did, so the page cuts itself out of this
    # document the same way it cut itself out of a fragment. The charset is
    # repeated in the wrapper's own head because one declared from inside
    # <body> is read too late to count.
    page = wrap(page, f'<meta name="{SHA_META}" content="{data_sha}">\n')

    DIST.mkdir(exist_ok=True)
    (DIST / 'rizomatica.html').write_text(page, encoding='utf-8')
    print(f'  dist/rizomatica.html        {len(page):>8,} chars')

    build_site(head_rest, css, body, chart, app_js, data_sha)

    # The pictures beside the page. On the site the chart names them by path
    # (media/<sha256>.<ext>, see MEDIA_REF in src/app/04-assets.js) rather
    # than carrying them inside, so the page needs the folder next to it —
    # here for a build opened from disk or the test server, and on Pages,
    # where CI stages it beside index.html. A name is what its bytes are, so
    # a file already there with that name is already right; nothing here is
    # ever deleted, because dist/ is never the only copy of a picture.
    media = chart_file().parent / 'media'
    if media.is_dir():
        (DIST / 'media').mkdir(exist_ok=True)
        copied = 0
        for f in sorted(media.iterdir()):
            if f.is_file() and not (DIST / 'media' / f.name).exists():
                shutil.copyfile(f, DIST / 'media' / f.name)
                copied += 1
        count = sum(1 for f in media.iterdir() if f.is_file())
        print(f'  dist/media/            {count:>8,} files' + (f', {copied} new' if copied else ''))

    # The files the other three builds used to be. Left behind by an older
    # build they would still be sitting in dist/, looking current, and one of
    # them is exactly the file somebody would reach for to publish.
    # And the page itself, which was dist/nexus.html until the rename of
    # 0.34.0.
    for gone in ('nexus-share.html', 'nexus-standalone.html', 'nexus-share-standalone.html', 'nexus.html'):
        if (DIST / gone).exists():
            (DIST / gone).unlink()
            print(f'  removed dist/{gone}, which this build no longer makes')


if __name__ == '__main__':
    # It takes no arguments. It used to take --pull, --partial and --force,
    # for carrying the chart out of a copy saved on claude.ai; a script that
    # quietly ignored one of those now would let someone believe it had run.
    if sys.argv[1:]:
        sys.exit(f'build: takes no arguments, and was given {" ".join(sys.argv[1:])}.\n'
                 '       The chart is src/chart.json; there is nothing to pull it from.')
    print('building…')
    build()
    print('done')
