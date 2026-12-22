import re,json,sys,csv
S=sys.argv[1]; names=json.load(open(f'{S}/names.json'))
_src=open(f"{S}/parse.py").read().split("def clean")[0]; _src=_src[_src.index("alias="):]; exec(_src)
alias['united states of america']='US'
def links(w):
  w=re.sub(r'<ref.*?</ref>|<ref[^>]*/>','',w,flags=re.S)
  return [(a.split('|')[0].strip(), (a.split('|')[1] if '|' in a else a).strip()) for a in re.findall(r'\[\[([^\]]+)\]\]',w) if not a.startswith(('File:','Image:'))]
P={}
for line in open(f'{S}/wiki/National_dish.txt'):
  m=re.match(r'\*\s*\[\[([^\]]+)\]\]\s*:\s*(.*)',line)
  if not m: continue
  k=iso(m.group(1))
  if not k: continue
  L=links(m.group(2))
  if L: P.setdefault(k,{})['dish']={'page':L[0][0],'text':L[0][1],'src':'https://en.wikipedia.org/wiki/National_dish'}
t=open(f'{S}/wiki/National_sport.txt').read()
off,unoff=t.split('== Unofficial')[0],t.split('== Unofficial')[1].split('== See also')[0]
for sec,official in [(off,True),(unoff,False)]:
  for row in sec.split('|-')[1:]:
    m=re.search(r'!\s*scope="row"[^|\n]*\|\s*(.*)',row)
    if not m: continue
    nm=re.search(r'\[\[([^\]]+)\]\]',m.group(1)); k=iso(nm.group(1) if nm else m.group(1))
    if not k or (k in P and 'sport' in P[k]): continue
    rest=row[m.end():]; L=links(rest)
    if L: P.setdefault(k,{})['sport']={'page':L[0][0],'text':L[0][1],'official':official,'src':'https://en.wikipedia.org/wiki/National_sport'}
d=json.load(open(f'{S}/trivia_draft.json'))
code={}
for r in csv.DictReader(open(f'{S}/codes.csv')):
  if r['iso'] in names:
    for kk in ('a3','ioc','fifa'):
      if r.get(kk): code.setdefault(r[kk],r['iso'])
code.update({'NED':'NL','SWI':'CH'})
A=open(f'{S}/wiki/List_of_national_animals.txt').read().split('==National animals==')[1].split('==See also')[0]
cur=None; an={}
for line in A.split('\n'):
  m=re.search(r'\{\{([A-Z]{3})\}\}',line)
  if m: cur=code.get(m.group(1))
  if not cur: continue
  for a,kind in re.findall(r"\[\[([^\]]+)\]\]\s*\(''([^']+)''\)",line):
    an.setdefault(cur,[]).append((a.split('|')[0].strip(),(a.split('|')[1] if '|' in a else a).strip(),kind.strip()))
for k,v in an.items():
  best=[x for x in v if x[2]=='national animal'] or [x for x in v if x[2] in ('national bird and animal','national mammal')] or [x for x in v if x[2]=='national bird']
  if best: P.setdefault(k,{})['animal']={'page':best[0][0],'text':best[0][1],'bird':best[0][2]=='national bird','src':'https://en.wikipedia.org/wiki/List_of_national_animals'}
json.dump(P,open(f'{S}/picks.json','w'),ensure_ascii=False,indent=1)
print(len([k for k in names if k in P]),'countries;',sum('dish' in v for v in P.values()),'dish',sum('animal' in v for v in P.values()),'animal',sum('sport' in v for v in P.values()),'sport')
for k in ['KH','NZ','PL','MX','JP','US','FR','DE']: print(k,{c:(v['text'],v.get('official',v.get('bird',''))) for c,v in P.get(k,{}).items()})
