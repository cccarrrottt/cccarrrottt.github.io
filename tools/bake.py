#!/usr/bin/env python3
"""The copies of the chart's pictures and clips that readers are shown.

The files beside the chart are its originals. What the service passes on
to the site (worker/media.js) is a copy made here: a picture at most
IMAGE_SIDE on its long side, as WebP; a clip at most VIDEO_SIDE on its
short side, as H.264 and AAC in MP4. Neither keeps the original's
metadata, and neither is ever made larger than the original.

The copies are kept in the service's KV namespace (binding COPIES), under
the original's name, so the page names a file the one way it always has.
A file over PART goes in parts, each its own key.

    python3 tools/bake.py <media dir>…    make what is missing, drop what no file names

Every chart's pictures share the one namespace, so every chart's media/
is named in one run: a name is its bytes, and one no folder has is dropped.
    python3 tools/bake.py --check         make copies of made-up files and look at them

Needs Pillow and ffmpeg; the upload needs CLOUDFLARE_API_TOKEN and
CLOUDFLARE_ACCOUNT_ID.
"""
import base64
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.parse
import urllib.request
from pathlib import Path

IMAGE_SIDE = 1600
IMAGE_QUALITY = 80
VIDEO_SIDE = 720
VIDEO_RATE = '2500k'
AUDIO_RATE = '128k'
PART = 20 * 1024 * 1024
PREFIX = 'copy:'
BINDING = 'COPIES'
NAME = re.compile(r'^[0-9a-f]{64}\.([a-z0-9]+)$')
IMAGES = {'png', 'jpg', 'gif', 'webp', 'avif', 'bmp'}
VIDEOS = {'webm', 'mp4', 'ogv', 'mov'}
ROOT = Path(__file__).resolve().parent.parent


def bake_image(src, out):
    from PIL import Image, ImageOps
    with Image.open(src) as im:
        frames = getattr(im, 'n_frames', 1)
        icc = im.info.get('icc_profile')
        if frames > 1:
            shots, times = [], []
            for i in range(frames):
                im.seek(i)
                f = im.convert('RGBA')
                f.thumbnail((IMAGE_SIDE, IMAGE_SIDE), Image.LANCZOS)
                shots.append(f)
                times.append(im.info.get('duration', 100))
            shots[0].save(out, 'WEBP', save_all=True, append_images=shots[1:], duration=times,
                          loop=im.info.get('loop', 0), quality=IMAGE_QUALITY, method=4)
        else:
            # Turned as the camera said before the saying is dropped.
            f = ImageOps.exif_transpose(im)
            alpha = f.mode in ('RGBA', 'LA', 'PA') or (f.mode == 'P' and 'transparency' in f.info)
            f = f.convert('RGBA' if alpha else 'RGB')
            f.thumbnail((IMAGE_SIDE, IMAGE_SIDE), Image.LANCZOS)
            extra = {'icc_profile': icc} if icc else {}
            f.save(out, 'WEBP', quality=IMAGE_QUALITY, method=4, **extra)
    return 'image/webp'


def video_size(src):
    got = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height',
                          '-of', 'json', str(src)], capture_output=True, text=True, check=True)
    s = json.loads(got.stdout)['streams'][0]
    return int(s['width']), int(s['height'])


def fit_video(w, h):
    k = min(1.0, VIDEO_SIDE / min(w, h))
    even = lambda v: max(2, int(round(v * k / 2)) * 2)
    return even(w), even(h)


def bake_video(src, out):
    w, h = fit_video(*video_size(src))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(src), '-map', '0:v:0', '-map', '0:a:0?',
                    '-vf', f'scale={w}:{h}', '-c:v', 'libx264', '-preset', 'slow', '-crf', '23',
                    '-maxrate', VIDEO_RATE, '-bufsize', '5000k', '-pix_fmt', 'yuv420p',
                    '-c:a', 'aac', '-b:a', AUDIO_RATE, '-map_metadata', '-1', '-movflags', '+faststart',
                    str(out)], check=True)
    return 'video/mp4'


def bake(src, workdir):
    """(path, type) of the copy of `src`, or None for a file not copied."""
    ext = Path(src).suffix[1:].lower()
    if ext in IMAGES:
        out = Path(workdir) / (Path(src).stem + '.webp')
        return out, bake_image(src, out)
    if ext in VIDEOS:
        out = Path(workdir) / (Path(src).stem + '.mp4')
        return out, bake_video(src, out)
    return None


def records(name, data, kind):
    """The KV records of one copy: the parts after the first under keys of
    their own, the first last, carrying what the service needs to know."""
    parts = [data[i:i + PART] for i in range(0, len(data), PART)] or [b'']
    meta = {'type': kind, 'size': len(data), 'parts': len(parts)}
    rec = lambda key, b, m=None: dict({'key': key, 'value': base64.b64encode(b).decode(), 'base64': True},
                                      **({'metadata': m} if m else {}))
    return [rec(f'{PREFIX}{name}:{i}', p) for i, p in enumerate(parts) if i] + [rec(PREFIX + name, parts[0], meta)]


def owner_of(key):
    m = re.match(r'^' + PREFIX + r'([0-9a-f]{64}\.[a-z0-9]+)(?::\d+)?$', key)
    return m and m.group(1)


class Cloudflare:
    def __init__(self, token, account):
        self.token, self.base = token, f'https://api.cloudflare.com/client/v4/accounts/{account}'

    def ask(self, method, path, body=None, query=None):
        url = self.base + path + ('?' + urllib.parse.urlencode(query) if query else '')
        req = urllib.request.Request(url, method=method, data=None if body is None else json.dumps(body).encode(),
                                     headers={'Authorization': 'Bearer ' + self.token, 'Content-Type': 'application/json'})
        with urllib.request.urlopen(req, timeout=120) as res:
            got = json.load(res)
        if not got.get('success', False):
            raise RuntimeError(f'{method} {path}: {got.get("errors")}')
        return got

    def namespace(self, script):
        got = self.ask('GET', f'/workers/scripts/{script}/settings')
        for b in got['result'].get('bindings', []):
            if b.get('type') == 'kv_namespace' and b.get('name') == BINDING:
                return b['namespace_id']
        return None

    def keys(self, ns):
        out, cursor = [], None
        while True:
            got = self.ask('GET', f'/storage/kv/namespaces/{ns}/keys',
                           query=dict({'prefix': PREFIX, 'limit': 1000}, **({'cursor': cursor} if cursor else {})))
            out += [k['name'] for k in got['result']]
            cursor = (got.get('result_info') or {}).get('cursor')
            if not cursor:
                return out

    def put(self, ns, recs):
        self.ask('PUT', f'/storage/kv/namespaces/{ns}/bulk', recs)

    def delete(self, ns, keys):
        for i in range(0, len(keys), 1000):
            self.ask('POST', f'/storage/kv/namespaces/{ns}/bulk/delete', keys[i:i + 1000])


def script_name():
    m = re.search(r'^name\s*=\s*"([^"]+)"', (ROOT / 'worker' / 'wrangler.toml').read_text(), re.M)
    return m.group(1)


def run(*dirs):
    token, account = os.environ.get('CLOUDFLARE_API_TOKEN'), os.environ.get('CLOUDFLARE_ACCOUNT_ID')
    if not token or not account:
        print('No Cloudflare secrets: no copies are made, and the service passes on the originals.')
        return 0
    cf = Cloudflare(token, account)
    ns = cf.namespace(script_name())
    if not ns:
        print(f'The service has no {BINDING} namespace yet; it is made when the service is deployed.')
        return 0
    where = {}
    for media in dirs:
        if Path(media).is_dir():
            for p in Path(media).iterdir():
                if NAME.match(p.name) and NAME.match(p.name).group(1) in IMAGES | VIDEOS:
                    where.setdefault(p.name, p)
    files = sorted(where)
    keys = cf.keys(ns)
    have = {owner_of(k) for k in keys if k.startswith(PREFIX) and ':' not in k[len(PREFIX):]}
    made = 0
    with tempfile.TemporaryDirectory() as work:
        for name in files:
            if name in have:
                continue
            out, kind = bake(where[name], work)
            data = out.read_bytes()
            cf.put(ns, records(name, data, kind))
            print(f'{name}: {where[name].stat().st_size} -> {len(data)} bytes, {kind}')
            made += 1
    gone = [k for k in keys if owner_of(k) not in set(files)]
    if gone:
        cf.delete(ns, gone)
    print(f'{made} made, {len(have & set(files))} kept, {len(gone)} records of files no longer named dropped.')
    return 0


def check():
    """Copies of made-up files, looked at: the checks' part of this script."""
    from PIL import Image
    fails = []

    def ok(what, cond):
        print(('  ok   ' if cond else '  FAIL ') + what)
        if not cond:
            fails.append(what)

    with tempfile.TemporaryDirectory() as work:
        w = Path(work)
        big = Image.new('RGB', (3200, 1800), (200, 40, 90))
        exif = Image.Exif()
        exif[0x0110] = 'A camera'
        exif[0x0112] = 6  # turned a quarter
        big.save(w / ('a' * 64 + '.jpg'), 'JPEG', exif=exif.tobytes())
        out, kind = bake(w / ('a' * 64 + '.jpg'), w)
        with Image.open(out) as im:
            ok('a large photo becomes WebP', kind == 'image/webp' and im.format == 'WEBP')
            ok('turned as the camera said, then no longer than 1600', im.size == (900, 1600))
            ok('without the camera\'s metadata', not im.info.get('exif') and not im.getexif())

        Image.new('RGBA', (300, 200), (0, 0, 0, 0)).save(w / ('b' * 64 + '.png'))
        out, _ = bake(w / ('b' * 64 + '.png'), w)
        with Image.open(out) as im:
            ok('a small picture is not made larger', im.size == (300, 200))
            ok('and keeps its transparency', im.mode == 'RGBA' and im.getpixel((5, 5))[3] == 0)

        frames = [Image.new('RGB', (2000, 1000), c) for c in ((255, 0, 0), (0, 255, 0), (0, 0, 255))]
        frames[0].save(w / ('c' * 64 + '.gif'), save_all=True, append_images=frames[1:], duration=80, loop=0)
        out, _ = bake(w / ('c' * 64 + '.gif'), w)
        with Image.open(out) as im:
            ok('a moving picture still moves', getattr(im, 'n_frames', 1) == 3 and im.size == (1600, 800))

        ok('a font is not copied', bake(w / ('d' * 64 + '.woff2'), w) is None)

        if shutil.which('ffmpeg'):
            clip = w / ('e' * 64 + '.webm')
            subprocess.run(['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc=size=1920x1080:rate=24:duration=1',
                            '-f', 'lavfi', '-i', 'sine=duration=1', '-metadata', 'title=Someone\'s', '-shortest',
                            '-c:v', 'libvpx-vp9', '-b:v', '1M', '-c:a', 'libopus', str(clip)], check=True)
            out, kind = bake(clip, w)
            got = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', str(out)],
                                            capture_output=True, text=True, check=True).stdout)
            v = [s for s in got['streams'] if s['codec_type'] == 'video'][0]
            a = [s for s in got['streams'] if s['codec_type'] == 'audio']
            ok('a clip becomes H.264 in MP4', kind == 'video/mp4' and v['codec_name'] == 'h264')
            ok('no larger than 720p', (v['width'], v['height']) == (1280, 720))
            ok('with its sound as AAC', len(a) == 1 and a[0]['codec_name'] == 'aac')
            ok('and none of its metadata', 'title' not in got['format'].get('tags', {}))
            ok('a tall clip keeps 720 across', fit_video(1080, 1920) == (720, 1280))
            ok('a small one stays as it is', fit_video(640, 360) == (640, 360))
        else:
            ok('ffmpeg is here to copy clips with', False)

    big = os.urandom(PART + 5)
    recs = records('f' * 64 + '.mp4', big, 'video/mp4')
    ok('a copy over a part goes in parts, the first last',
       [r['key'] for r in recs] == [f'{PREFIX}{"f" * 64}.mp4:1', f'{PREFIX}{"f" * 64}.mp4']
       and recs[-1]['metadata'] == {'type': 'video/mp4', 'size': PART + 5, 'parts': 2}
       and base64.b64decode(recs[0]['value']) == big[PART:])
    ok('a part is known by its file', owner_of(f'{PREFIX}{"f" * 64}.mp4:3') == 'f' * 64 + '.mp4')
    print(f'{len(fails)} of the copies are not what they should be.' if fails else 'All copies are what they should be.')
    return 1 if fails else 0


if __name__ == '__main__':
    if sys.argv[1:] == ['--check']:
        sys.exit(check())
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(2)
    sys.exit(run(*sys.argv[1:]))
