#!/usr/bin/env python3
"""One still per collection → art/covers/<id>.jpg (900px square-ish), so no page waits on ordinals.com or IPFS.
   python3 scripts/build-covers.py [id ...]   Picks in PICK win; otherwise the first piece that has a picture."""
import json, subprocess, sys, urllib.request, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
PICK = {'glitch-bomb': 1, 'parrot-party': 8, 'fck-knows': 3, 'everyday-strange': 200, 'dronebtc': 2, 'block-party': 4}  # id -> piece index (0-based)
SEEK = {'block-party': 6}  # seconds into the loop (default 1.2)
def get(u):
    r = urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'})
    return urllib.request.urlopen(r, timeout=40).read()
def conv(src, out, seek=None):
    a = ['ffmpeg', '-v', 'fatal', '-y'] + (['-ss', str(seek)] if seek else []) + ['-i', src, '-frames:v', '1', '-vf', "scale='min(900,iw)':-2,format=yuvj420p", '-q:v', '4', out]
    return subprocess.run(a).returncode == 0 and os.path.exists(out)
for c in json.load(open('collections/manifest.json')):
    i = c['id']
    if sys.argv[1:] and i not in sys.argv[1:]: continue
    out = f'art/covers/{i}.jpg'
    ps = json.load(open(f'collections/{i}.json'))['pieces']
    order = ([PICK[i]] if i in PICK else []) + list(range(min(6, len(ps))))
    ok = False
    for k in order:
        p = ps[k]
        for u in [p.get('loop'), p.get('preview')]:
            if u and os.path.exists(u): ok = conv(u, out, SEEK.get(i, 1.2)) or conv(u, out)
            if ok: break
        if not ok:
            us = [f"https://render.ord.net/v11/snapshots/{p['tokenId']}/512.webp"] if c['chain'] == 'ordinals' else [p.get('thumbnail'), p.get('image')]
            for u in us:
                if not u: continue
                try:
                    if os.path.exists(u): src = u
                    else:
                        src = '/tmp/_cover'; open(src, 'wb').write(get(u.replace('https://ipfs.filebase.io/ipfs/', 'https://gateway.pinata.cloud/ipfs/')))
                    ok = conv(src, out)
                except Exception as e: print(i, k, e)
                if ok: break
        if ok: break
    print(i, 'ok' if ok else 'MISSING')
