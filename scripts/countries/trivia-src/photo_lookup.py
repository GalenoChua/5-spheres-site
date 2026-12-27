# Finds the free lead image of each food and animal article, with its licence and author.
# Usage: python photo_lookup.py W   -> W/images.json  {pages: {title: file}, files: {file: {thumb, page, lic, artist}}}
import json, os, re, sys, time, urllib.request, urllib.parse, urllib.error
W = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, '../trivia.mjs'), encoding='utf-8').read()
titles = sorted({urllib.parse.unquote(u).replace('_', ' ') for k, u in re.findall(r'"k": "(dish|animal)".*?"src": "https://en\.wikipedia\.org/wiki/([^"]+)"', src)})
UA = {'User-Agent': 'countries-game-build/1.0 (static site build)'}
def api(params):
    q = urllib.parse.urlencode({**params, 'format': 'json', 'formatversion': 2})
    for a in range(8):
        try:
            r = urllib.request.Request('https://en.wikipedia.org/w/api.php', data=q.encode(), headers=UA)
            return json.load(urllib.request.urlopen(r, timeout=60))
        except urllib.error.HTTPError as e:
            if e.code != 429: raise
            w = int(e.headers.get('Retry-After') or 20 * (a + 1)); print('429, waiting', w, flush=True); time.sleep(w)
    raise SystemExit('gave up')
pages = {}
for i in range(0, len(titles), 50):
    d = api({'action': 'query', 'titles': '|'.join(titles[i:i+50]), 'prop': 'pageprops', 'ppprop': 'page_image_free', 'redirects': 1})
    back = {x['to']: x['from'] for x in d['query'].get('redirects', []) + d['query'].get('normalized', [])}
    for p in d['query']['pages']:
        t = p['title']
        while t in back: t = back[t]
        pages[t] = p.get('pageprops', {}).get('page_image_free')
    time.sleep(6)
files = sorted({v for v in pages.values() if v}); meta = {}
for i in range(0, len(files), 50):
    d = api({'action': 'query', 'titles': '|'.join('File:' + f for f in files[i:i+50]), 'prop': 'imageinfo', 'iiprop': 'url|extmetadata', 'iiurlwidth': 330})
    for p in d['query']['pages']:
        ii = (p.get('imageinfo') or [{}])[0]; em = ii.get('extmetadata', {})
        g = lambda k: (em.get(k) or {}).get('value', '')
        meta[p['title'][5:].replace(' ', '_')] = {'thumb': ii.get('thumburl'), 'page': ii.get('descriptionurl'), 'lic': g('LicenseShortName'), 'artist': g('Artist')}
    time.sleep(6)
os.makedirs(W, exist_ok=True)
json.dump({'pages': pages, 'files': meta}, open(os.path.join(W, 'images.json'), 'w'), indent=1)
print(len(pages), 'pages,', sum(1 for v in pages.values() if v), 'with a free image')
