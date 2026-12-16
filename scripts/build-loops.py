#!/usr/bin/env python3
"""One small silent loop per collection → art/loops/<id>.mp4, plus a light still art/covers/<id>.jpg and one
   sprite of 80px thumbs (art/covers/thumbs.jpg, order in thumbs.json). Run after build-covers.py.
   Every page shows these, so nothing waits on ordinals.com (it refuses outside sites) or IPFS."""
import json, os, subprocess, glob
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
A = '/Users/strangersolemn/Projects/art/solemn'
# id -> (file, start second); the rest use the first recorded loop of 1s or more
PICK = {'block-party': ('art/previews/block-party/170.mp4', 0), 'trollbox': (f'{A}/trollz/promo/grid/trollbox-grid-16.mp4', 0),
        'strange-tv': (f'{A}/strangetv-site/ep1.mp4', 40), 'fiat-mafia': ('art/gm/fiat-mafia/gary.gif', 0)}
def dur(f):
    o = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout
    try: return float(o)
    except ValueError: return 0
def ff(*a): return subprocess.run(['ffmpeg', '-v', 'fatal', '-y', *a]).returncode == 0
ids = [c['id'] for c in json.load(open('collections/manifest.json'))] + ['trollbox', 'strange-tv']
for i in ids:
    src, at = PICK.get(i, (None, 0))
    if not src:
        ps = json.load(open(f'collections/{i}.json'))['pieces']
        l = [f for p in ps[:12] for f in [p.get('loop') or p.get('preview')] if f and f.endswith('.mp4') and os.path.exists(f) and os.path.getsize(f) > 5000]
        src = next((f for f in l if dur(f) >= 1), l[0] if l else None)
    if not src: print(i, 'no loop'); continue
    n = max(1, round(3 / max(dur(src), .1))) if dur(src) < 2 else 1   # very short loops repeat, so phones don't stutter
    ff('-ss', str(at), '-stream_loop', str(n - 1), '-i', src, '-t', '5', '-an', '-vf',
       "crop='min(iw,ih)':'min(iw,ih)',scale=480:480:flags=lanczos,fps=24,format=yuv420p", '-c:v', 'libx264', '-crf', '30', '-preset', 'slow', '-movflags', '+faststart', f'art/loops/{i}.mp4')
    # still = a frame of the same loop, so the picture doesn't jump when it starts moving
    ff('-i', f'art/loops/{i}.mp4', '-frames:v', '1', '-pix_fmt', 'yuvj420p', '-q:v', '5', f'art/covers/{i}.jpg')
for i in ids:
    if not os.path.exists(f'art/loops/{i}.mp4') and ff('-i', f'art/covers/{i}.jpg', '-vf', "crop='min(iw,ih)':'min(iw,ih)',scale=480:480,format=yuvj420p", '-q:v', '4', '/tmp/_c.jpg'): os.replace('/tmp/_c.jpg', f'art/covers/{i}.jpg')
have = [i for i in ids if os.path.exists(f'art/covers/{i}.jpg')]
inp = sum([['-i', f'art/covers/{i}.jpg'] for i in have], [])
fl = ''.join(f"[{k}]crop='min(iw,ih)':'min(iw,ih)',scale=80:80,setsar=1,format=rgb24[t{k}];" for k in range(len(have))) + ''.join(f'[t{k}]' for k in range(len(have))) + f'vstack={len(have)}'
ff(*inp, '-filter_complex', fl, '-frames:v', '1', '-pix_fmt', 'yuvj420p', '-q:v', '4', 'art/covers/thumbs.jpg')
json.dump(have, open('art/covers/thumbs.json', 'w'))
for d in ('art/loops/*.mp4', 'art/covers/*.jpg'):
    s = [(os.path.getsize(f) // 1024, os.path.basename(f)) for f in glob.glob(d)]; print(d, len(s), 'files', sum(x[0] for x in s), 'KB; biggest', sorted(s)[-4:])
