#!/usr/bin/env python3
"""Light media for the site, cut from recordings we already have. Run after build-loops.py.
   art/stills/<collection>/<n>.jpg  one 400px still per recorded loop (grids show these; nothing is asked of ordinals.com or IPFS)
   art/mini/<id>.mp4 + art/mini/<id>.jpg  120px clip and still per collection for the link list"""
import glob, os, subprocess
from concurrent.futures import ThreadPoolExecutor
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
def ff(*a): return subprocess.run(['ffmpeg', '-v', 'fatal', '-y', *a], stdin=subprocess.DEVNULL).returncode == 0
def dur(f):
    o = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout
    try: return float(o)
    except ValueError: return 0
def still(f):
    out = f.replace('art/previews/', 'art/stills/').replace('.loop.mp4', '.mp4').replace('.mp4', '.jpg')
    if os.path.exists(out): return None
    os.makedirs(os.path.dirname(out), exist_ok=True)
    for at in (dur(f) * .4, 0):   # part-way in: first frames are often still loading
        if ff('-ss', f'{at:.2f}', '-i', f, '-frames:v', '1', '-vf', "scale='min(400,iw)':-2:flags=lanczos,format=yuvj420p", '-q:v', '5', out) and os.path.exists(out): return None
    return f
def mini(f):
    i = os.path.basename(f)[:-4]; ok = True
    if os.path.exists(f'art/loops/{i}.mp4'):
        ok = ff('-i', f'art/loops/{i}.mp4', '-t', '3', '-an', '-vf', 'scale=120:120:flags=lanczos,fps=15,format=yuv420p', '-c:v', 'libx264', '-crf', '30', '-preset', 'slow', '-movflags', '+faststart', f'art/mini/{i}.mp4')
    return None if ff('-i', f, '-vf', "crop='min(iw,ih)':'min(iw,ih)',scale=120:120:flags=lanczos,format=yuvj420p", '-q:v', '4', f'art/mini/{i}.jpg') and ok else f
os.makedirs('art/mini', exist_ok=True)
with ThreadPoolExecutor(8) as ex:
    bad = [x for x in ex.map(still, glob.glob('art/previews/**/*.mp4', recursive=True)) if x]
    bad += [x for x in ex.map(mini, [c for c in glob.glob('art/covers/*.jpg') if 'thumbs' not in c]) if x]
print('failed:', bad)
