import json,sys,time,urllib.request,urllib.parse
S=sys.argv[1]; P=json.load(open(f'{S}/picks.json'))
UA={'User-Agent':'countries-tool/1.0 (parents learning game)','Accept':'application/sparql-results+json'}
titles=sorted({v['page'] for p in P.values() for v in p.values()})
norm=lambda t:(t[:1].upper()+t[1:]).replace('_',' ')
q='''SELECT ?t ?item ?l ?lang WHERE { VALUES ?t { %s }
 ?a schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?t.
 OPTIONAL { ?item rdfs:label ?l. FILTER(LANG(?l) IN ("en","pl","zh-hans","zh-cn","zh","id","fr")) BIND(LANG(?l) AS ?lang) } }'''
vals=' '.join(json.dumps(norm(t))+'@en' for t in titles)
r=json.load(urllib.request.urlopen(urllib.request.Request('https://query.wikidata.org/sparql',data=urllib.parse.urlencode({'query':q%vals}).encode(),headers=UA),timeout=120))
qid={};lab={}
for b in r['results']['bindings']:
  t=b['t']['value']; i=b['item']['value'].rsplit('/',1)[1]; qid[t]=i
  if 'l' in b: lab.setdefault(i,{})[b['lang']['value']]=b['l']['value']
miss=[t for t in titles if norm(t) not in qid]
json.dump({'qid':{t:qid.get(norm(t)) for t in titles},'lab':lab},open(f'{S}/labels.json','w'),ensure_ascii=False)
print(len(titles),'titles, unresolved (redirects):',len(miss)); print(miss[:60])
for L,keys in [('pl',['pl']),('zh',['zh-hans','zh-cn','zh']),('id',['id']),('fr',['fr'])]:
  print(L,'missing',sum(1 for t in titles if qid.get(norm(t)) and not any(k in lab.get(qid[norm(t)],{}) for k in keys)))
