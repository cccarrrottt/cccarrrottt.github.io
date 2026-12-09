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

    python3 build.py && python3 tools/weight.py "why"     record it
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


def main():
    now = build.site_weights(build.DIST / 'site')
    rec = recorded()
    if len(sys.argv) > 1:
        why = ' '.join(sys.argv[1:]).strip()
        entry = {'date': datetime.date.today().isoformat(), 'version': build_version(),
                 'reader': now['reader'], 'page': now['page'], 'why': why}
        rec.update(reader=now['reader'], page=now['page'])
        rec['ledger'].append(entry)
        FILE.write_text(json.dumps(rec, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        print(f'recorded: reader {now["reader"]}, page {now["page"]}')
        return
    for what, ok, words in verdicts(now, rec):
        print(('  ok   ' if ok else '  OVER ') + what + ': ' + words)


def build_version():
    import re
    about = (ROOT / 'src' / 'app' / '20-about.js').read_text(encoding='utf-8')
    m = re.search(r"const APP_VERSION = '([^']+)'", about)
    return m.group(1) if m else None


if __name__ == '__main__':
    main()
