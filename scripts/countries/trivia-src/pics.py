# Turns the downloaded Commons thumbnails into small WebP files and writes
# ../trivia-images.json: {wiki page title: {f, by, lic, page}}.
# Usage: python pics.py W  (W holds images.json from the lookup and raw/ thumbnails)
import json, sys, re, html, hashlib, os
from PIL import Image
W = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '../../../tools-for-parents/countries/pics')
SKIP = set(json.load(open(os.path.join(HERE, 'pics_skip.json')))) if os.path.exists(os.path.join(HERE, 'pics_skip.json')) else set()
d = json.load(open(os.path.join(W, 'images.json')))
os.makedirs(OUT, exist_ok=True)
def plain(s):
    s = html.unescape(re.sub(r'<[^>]+>', '', s or '')).strip()
    s = re.sub(r'\s+', ' ', s)
    return s if len(s) <= 48 else s[:45].rstrip() + '…'
# Start from the photos already made, so a later run only adds to them.
MAN = os.path.join(HERE, '../trivia-images.json')
man = {k: v for k, v in json.load(open(MAN)).items() if k.replace('_', ' ') not in SKIP} if os.path.exists(MAN) else {}
for page, f in d['pages'].items():
    if not f or page in SKIP: continue
    m = d['files'].get(f) or d['files'].get(f.replace(' ', '_'))
    raw = os.path.join(W, 'raw', hashlib.md5(f.encode()).hexdigest()[:10])
    if not m or not os.path.exists(raw) or not os.path.getsize(raw): continue
    name = hashlib.md5(f.encode()).hexdigest()[:10] + '.webp'
    im = Image.open(raw).convert('RGB')
    w, h = im.size; tw, th = 4, 3
    if w / h > tw / th: nw = int(h * tw / th); im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else: nh = int(w * th / tw); im = im.crop((0, (h - nh) // 3, w, (h - nh) // 3 + nh))
    im.resize((320, 240), Image.LANCZOS).save(os.path.join(OUT, name), 'WEBP', quality=72, method=6)
    lic = m['lic'] or 'see source'
    man[page.replace(' ', '_')] = {'f': name, 'by': plain(m['artist']), 'lic': lic, 'page': m['page']}
json.dump(dict(sorted(man.items())), open(MAN, 'w'), ensure_ascii=False, indent=0)
print(len(man), 'photos')
