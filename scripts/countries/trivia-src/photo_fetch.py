# Downloads the 330px thumbnails still missing from ../trivia-images.json, slowly:
# Wikimedia answers fast fetching with 429 and a ten-minute Retry-After.
# Usage: python photo_fetch.py W   -> W/raw/<md5[:10] of file name>
import json, os, re, sys, time, hashlib, urllib.request, urllib.error
W = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__))
d = json.load(open(os.path.join(W, 'images.json')))
have = json.load(open(os.path.join(HERE, '../trivia-images.json')))
skip = set(json.load(open(os.path.join(HERE, 'pics_skip.json'))))
os.makedirs(os.path.join(W, 'raw'), exist_ok=True)
todo = [(p, f) for p, f in d['pages'].items() if f and p not in skip and p.replace(' ', '_') not in have]
print(len(todo), 'to fetch', flush=True)
for p, f in todo:
    m = d['files'].get(f.replace(' ', '_')) or {}
    if not m.get('thumb'): print('no thumb', p, flush=True); continue
    out = os.path.join(W, 'raw', hashlib.md5(f.encode()).hexdigest()[:10])
    if os.path.exists(out) and os.path.getsize(out): continue
    url = re.sub(r'/(\d+)px-', '/330px-', m['thumb']).split('?')[0]
    for a in range(4):
        try:
            data = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'countries-game-build/1.0 (static site build)'}), timeout=60).read()
            open(out, 'wb').write(data); print('ok', p, flush=True); break
        except urllib.error.HTTPError as e:
            if e.code != 429: print('ERR', e.code, p, flush=True); break
            w = min(int(e.headers.get('Retry-After') or 60), 660); print('429, waiting', w, flush=True); time.sleep(w)
    time.sleep(8)
