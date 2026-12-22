import re,json,sys
D=sys.argv[1]; names=json.load(open(sys.argv[2]))
alias={n.lower():k for k,n in names.items()}
alias.update({'united states':'US','united kingdom':'GB','czech republic':'CZ','czechia':'CZ','ivory coast':"CI",'côte d\'ivoire':'CI','democratic republic of the congo':'CD','republic of the congo':'CG','east timor':'TL','timor-leste':'TL','eswatini':'SZ','swaziland':'SZ','north korea':'KP','south korea':'KR','myanmar':'MM','burma':'MM','cape verde':'CV','cabo verde':'CV','vatican city':'VA','holy see':'VA','federated states of micronesia':'FM','micronesia':'FM','the bahamas':'BS','bahamas':'BS','the gambia':'GM','gambia':'GM','north macedonia':'MK','palestine':'PS','state of palestine':'PS','são tomé and príncipe':'ST','sao tome and principe':'ST','bosnia and herzegovina':'BA','saint kitts and nevis':'KN','saint lucia':'LC','saint vincent and the grenadines':'VC','antigua and barbuda':'AG','trinidad and tobago':'TT','russia':'RU','turkey':'TR','türkiye':'TR','laos':'LA','vietnam':'VN','syria':'SY','iran':'IR','brunei':'BN','moldova':'MD','tanzania':'TZ','bolivia':'BO','venezuela':'VE','china':'CN','people\'s republic of china':'CN','taiwan':None,'the netherlands':'NL','netherlands':'NL','new zealand':'NZ','united arab emirates':'AE','papua new guinea':'PG','solomon islands':'SB','marshall islands':'MH','dominican republic':'DO','central african republic':'CF','equatorial guinea':'GQ','guinea-bissau':'GW','south sudan':'SS','sri lanka':'LK','el salvador':'SV','costa rica':'CR','saudi arabia':'SA','sierra leone':'SL','burkina faso':'BF','san marino':'SM','new guinea':None,'korea, north':'KP','korea, south':'KR','british cuisine':'GB','kosovo':None,'aruba':None,'hong kong':None,'puerto rico':None})
def iso(n):
  a,_,b=n.partition('|'); a=re.sub(r'^cuisine of (the )?','',a.strip(),flags=re.I); a=re.sub(r' \(country\)','',a)
  for x in (a,b):
    x=x.strip().lower()
    if x in alias: return alias[x]
  return False
def clean(w):
  w=re.sub(r'<ref[^>]*/>','',w); w=re.sub(r'<ref.*?</ref>','',w,flags=re.S); w=re.sub(r'\{\{efn.*?\}\}','',w)
  w=re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]',r'\1',w); w=re.sub(r"''+",'',w); w=re.sub(r'<br ?/?>',' / ',w); w=re.sub(r'\{\{[^}]*\}\}','',w)
  return re.sub(r'\s+',' ',w).strip(' ,;')
out={}
# dishes
unk=[]
for line in open(f'{D}/National_dish.txt'):
  m=re.match(r'\*\s*\[\[([^\]]+)\]\]\s*:\s*(.*)',line)
  if not m: continue
  k=iso(m.group(1))
  if k is False: unk.append(m.group(1)); continue
  if k: out.setdefault(k,{})['dish']=clean(m.group(2))[:160]
# sports
t=open(f'{D}/National_sport.txt').read()
for sec,kind in [(t.split('== Unofficial')[0],'official'),(t.split('== Unofficial')[1].split('== See also')[0],'unofficial')]:
  for row in sec.split('|-')[1:]:
    m=re.search(r'!\s*scope="row"[^|\n]*\|\s*(.*)',row)
    if not m: continue
    nm=re.search(r'\[\[([^\]]+)\]\]',m.group(1)); nm=nm.group(1) if nm else m.group(1)
    k=iso(nm)
    if k is False: unk.append(nm); continue
    cells=[c for c in re.split(r'\n\|',row)[1:]]
    if k and cells: out.setdefault(k,{})['sport_'+kind]=clean(cells[0])[:120]
print('unknown names:',sorted(set(unk))[:80])
json.dump(out,open(f'{D}/../trivia_draft.json','w'),ensure_ascii=False,indent=1)
U=[k for k in names]
print('dish',sum('dish' in out.get(k,{}) for k in U),'sport official',sum('sport_official' in out.get(k,{}) for k in U),'unofficial',sum('sport_unofficial' in out.get(k,{}) for k in U))
