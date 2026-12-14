#!/usr/bin/env python3
"""What a reader downloads, written down: tests/weight.json.

The reader's weight used to be a ceiling in tests/build_guard.py, a number
raised five times in ten days (206 → 217 KB) whenever a list made the
program heavier, each time with a comment saying why. A ceiling only says
no once it is reached, and then it is raised; under it, every kilobyte
went by unseen, and nothing that came off was kept off.

So it is a rule now, not a number. The guard holds the site to the
weights recorded here, both ways:

  - heavier than the record by more than SLACK is red. A change that
    adds to what a reader runs either pays for it — moves as much of the
    editor's code to LAZY_PARTS, which tools/bench-reader-code.js finds —
    or records the new weight here, with why, in the same commit, where
    the pull request shows it;
  - lighter than the record by more than SLACK is red too, until the
    lighter weight is recorded, so what came off stays off: the record
    only ever follows the program down by itself.

And since the fourth review (14.12.2026) the ledger is held to how much
a change may add, because a record of every kilobyte did not stop them
coming: +5.7 KB in six days, each with its reason. Two kinds of entry:

  - a list (the owner's list of things to add, the usual entry) may add
    up to LIST_BUDGET to what a reader downloads. More than that needs
    `notLazy` beside its why: what of it every reader runs, so it could
    not go to LAZY_PARTS — said in so many words, in the pull request.
  - a cleanup (the release of cleaning up after every two or three lists,
    CLAUDE.md's third priority) brings the reader back to no more than
    the last cleanup left it at. Lists in between may add; the cleanup
    takes it back.

Both are checked by tests/build_guard.py from RULE_FROM on; the entries
before it were written under the record alone.

    python3 build.py && python3 tools/weight.py "why"     record it
    python3 tools/weight.py "why" --not-lazy "what every reader runs"
    python3 tools/weight.py "why" --cleanup               a cleanup's
    python3 tools/weight.py                               just say it
"""
import datetime
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import build  # noqa: E402

FILE = ROOT / 'tests' / 'weight.json'
# Gzip moves by a few bytes when nothing that matters did; past this it
# did. A record is in bytes, so a change of one entry's worth of code shows.
SLACK = 512
# What one list may add to the reader without saying why it is not lazy.
LIST_BUDGET = 1024
RULE_FROM = '2026-12-14'


def recorded():
    return json.loads(FILE.read_text(encoding='utf-8'))


def verdicts(now, rec):
    """What the rule says of weights `now` against the record: a list of
    (what, ok, words)."""
    out = []
    for key, what in (('reader', "the reader's program"), ('page', 'the page, but for its chart')):
        have, want = now.get(key), rec[key]
        if have is None:
            out.append((what, False, 'not built'))
        elif have > want + SLACK:
            out.append((what, False, f'{have} bytes gzipped, {have - want} over the record of {want}: '
                        'move editing code to LAZY_PARTS, or record why (python3 tools/weight.py "why")'))
        elif have < want - SLACK:
            out.append((what, False, f'{have} bytes gzipped, {want - have} under the record of {want}: '
                        'record it, so it stays off (python3 tools/weight.py "why")'))
        else:
            out.append((what, True, f'{have} bytes gzipped, recorded {want}'))
    return out


def ledger_verdicts(rec):
    """What the rule says of the ledger itself: a list of (what, ok, words)."""
    out = []
    before = None
    last_cleanup = None
    for e in rec['ledger']:
        kind = e.get('kind', 'list')
        ruled = e.get('date', '') >= RULE_FROM
        name = f"{e.get('version')} ({kind}, {e.get('date')})"
        if ruled and before is not None:
            grew = e['reader'] - before
            if kind == 'cleanup':
                ok = last_cleanup is None or e['reader'] <= last_cleanup
                out.append((f'the cleanup {name} is back at or under the last cleanup',
                            ok, f'{e["reader"]} against {last_cleanup}'))
            elif grew > LIST_BUDGET:
                ok = bool(str(e.get('notLazy', '')).strip())
                out.append((f'{name} adds {grew} bytes, more than {LIST_BUDGET}, and says why it is not lazy',
                            ok, 'notLazy is missing: python3 tools/weight.py "why" --not-lazy "what every reader runs"'))
        if kind == 'cleanup':
            last_cleanup = e['reader']
        before = e['reader']
    return out


def main():
    now = build.site_weights(build.DIST / 'site')
    rec = recorded()
    args = sys.argv[1:]
    cleanup = '--cleanup' in args
    args = [a for a in args if a != '--cleanup']
    not_lazy = None
    if '--not-lazy' in args:
        i = args.index('--not-lazy')
        not_lazy = ' '.join(args[i + 1:i + 2]).strip()
        args = args[:i] + args[i + 2:]
    if args:
        why = ' '.join(args).strip()
        entry = {'date': datetime.date.today().isoformat(), 'version': build_version(),
                 'reader': now['reader'], 'page': now['page'], 'why': why}
        if cleanup:
            entry['kind'] = 'cleanup'
        if not_lazy:
            entry['notLazy'] = not_lazy
        rec.update(reader=now['reader'], page=now['page'])
        rec['ledger'].append(entry)
        FILE.write_text(json.dumps(rec, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        print(f'recorded: reader {now["reader"]}, page {now["page"]}')
        return
    for what, ok, words in verdicts(now, rec):
        print(('  ok   ' if ok else '  OVER ') + what + ': ' + words)
    cleanups = [e for e in rec['ledger'] if e.get('kind') == 'cleanup']
    if cleanups:
        print(f'  since the last cleanup ({cleanups[-1]["version"]}): {now["reader"] - cleanups[-1]["reader"]:+d} bytes, '
              'which the next cleanup takes back')


def build_version():
    import re
    about = (ROOT / 'src' / 'app' / '20-about.js').read_text(encoding='utf-8')
    m = re.search(r"const APP_VERSION = '([^']+)'", about)
    return m.group(1) if m else None


if __name__ == '__main__':
    main()
