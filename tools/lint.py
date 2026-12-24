#!/usr/bin/env python3
"""Lint the program as the program, and report against the files it lives in.

src/app/ holds one file per subsystem, but they are not modules: the page is a
single scope, assembled by writing the parts out one after another. That is
exactly the thing the three lint rules are about — a name nothing defines, a
name nothing reads, a name declared twice — and every one of those questions
is meaningless about a part on its own. Linted separately, every part reports
hundreds of errors that say only "this file is not the whole program".

A fourth question is asked of the same file by tools/tdz.js: whether start-up
reads a const, let or class before the part that declares it has run.

So the parts are assembled into one file, that file is linted, and each
message is carried back to the part and line it came from. The assembly is
pure concatenation, so the arithmetic is exact: no source map, nothing to get
out of step.

    python3 tools/lint.py
"""
import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import build  # noqa: E402  — for APP_PARTS and the paths, which it owns

ROOT = Path(build.ROOT)
SCRATCH = ROOT / '.lint'
ASSEMBLED = SCRATCH / 'app.js'


def assemble():
    """The parts, in order, plus where each one starts in the result."""
    at, text, starts = 1, [], []
    for name in build.APP_PARTS:
        part = build.part_text(name)
        starts.append((at, name))
        text.append(part)
        at += part.count('\n')
    SCRATCH.mkdir(exist_ok=True)
    ASSEMBLED.write_text(''.join(text), encoding='utf-8')
    return starts


def locate(starts, line):
    """Which part a line of the assembled file belongs to, and its line there."""
    found = starts[0]
    for entry in starts:
        if entry[0] <= line:
            found = entry
        else:
            break
    return found[1], line - found[0] + 1


def run_eslint(targets):
    """eslint, wherever this machine keeps it.

    A machine with it installed globally answers the first form. A checkout
    that ran `npm ci` has it in node_modules/.bin, which npm puts on PATH for
    `npm run lint` but not for a bare `python3 tools/lint.py` — the second
    form reaches it there without installing anything.
    """
    for argv in (['eslint'], ['npx', '--no-install', 'eslint']):
        try:
            return subprocess.run([*argv, '-f', 'json', *targets],
                                  cwd=ROOT, capture_output=True, text=True)
        except FileNotFoundError:
            continue
    return None


def main():
    starts = assemble()
    targets = [str(ASSEMBLED), 'tests', 'tools', 'worker', 'src/core']
    r = run_eslint(targets)
    if r is None:
        sys.stderr.write('eslint not found. Run: npm ci\n')
        return 2
    if not r.stdout.strip():
        sys.stderr.write(r.stderr)
        return 2
    report = json.loads(r.stdout)

    errors = warnings = 0
    for f in report:
        path = Path(f['filePath'])
        for m in f['messages']:
            if path == ASSEMBLED:
                where, line = locate(starts, m['line'])
                where = f'src/app/{where}'
            else:
                where, line = str(path.relative_to(ROOT)), m['line']
            kind = 'error' if m['severity'] == 2 else 'warning'
            errors += kind == 'error'
            warnings += kind == 'warning'
            print(f'{where}:{line}:{m.get("column", 0)}  {kind}  '
                  f'{m["message"]}  {m.get("ruleId") or ""}')

    # A const, let or class that start-up reaches before its part has run:
    # see tools/tdz.js. It is an error — the page does not open.
    t = subprocess.run(['node', 'tools/tdz.js', str(ASSEMBLED)], cwd=ROOT, capture_output=True, text=True)
    if t.returncode != 0:
        sys.stderr.write(t.stderr)
        return 2
    for f in json.loads(t.stdout):
        where, line = locate(starts, f['line'])
        dpart, dline = locate(starts, f['declared'])
        rpart, rline = locate(starts, f['read'])
        through = f', through {" → ".join(f["via"])}' if f['via'] else ''
        errors += 1
        print(f'src/app/{where}:{line}:{f["column"]}  error  start-up reaches {f["name"]} '
              f'(src/app/{dpart}:{dline}) before it is declared{through}, read at '
              f'src/app/{rpart}:{rline}  tdz')

    # What the reader's program asks of the editing parts and must not:
    # see tools/lazy.js. An error — on the site it throws, or answers
    # undefined, on a reader's screen and nowhere else.
    z = subprocess.run(['node', 'tools/lazy.js', str(ASSEMBLED), *[f'{n}:{l}' for l, n in starts]],
                       cwd=ROOT, capture_output=True, text=True)
    if z.returncode != 0:
        sys.stderr.write(z.stderr)
        return 2
    for f in json.loads(z.stdout):
        where, line = locate(starts, f['line'])
        what = {'lexical': 'is not declared on a reader\'s page',
                'held': 'is held here as a value, which is the empty stand-in until the editor comes, and stays it'
                }.get(f['kind'], 'is an empty stand-in on a reader\'s page, and its answer is used here')
        errors += 1
        print(f'src/app/{where}:{line}:{f["column"]}  error  {f["name"]} (src/app/{f["part"]}) {what}  lazy')

    # A name a comment cites that the code no longer has: see
    # tools/comments.js. An error — a comment is to say what is true now.
    k = subprocess.run(['node', 'tools/comments.js'], cwd=ROOT, capture_output=True, text=True)
    if k.returncode != 0:
        sys.stderr.write(k.stderr)
        return 2
    for f in json.loads(k.stdout):
        errors += 1
        if f.get('in'):
            print(f'{f["file"]}:{f["line"]}:1  error  the comment cites {f["name"]} in {f["in"]}, which is not there  comments')
        else:
            print(f'{f["file"]}:{f["line"]}:1  error  the comment cites {f["name"]}, which the code no longer has  comments')

    # A file, a scenario or a comment named by a date: see tools/names.js.
    n = subprocess.run(['node', 'tools/names.js'], cwd=ROOT, capture_output=True, text=True)
    if n.returncode != 0:
        sys.stderr.write(n.stderr)
        return 2
    for f in json.loads(n.stdout):
        errors += 1
        print(f'{f["file"]}:{f["line"]}:1  error  {f["what"]}  names')

    total = errors + warnings
    print(f'\n{total} problem{"" if total == 1 else "s"} '
          f'({errors} error{"" if errors == 1 else "s"}, {warnings} warning'
          f'{"" if warnings == 1 else "s"}) '
          f'across {len(build.APP_PARTS)} parts')
    return 1 if errors else 0


if __name__ == '__main__':
    sys.exit(main())
