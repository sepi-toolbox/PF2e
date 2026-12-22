import re,json,sys
W='/tmp/pf-retranslate/'
cat=sys.argv[1]
BL=re.compile(r'(</?(?:ul|ol|li|table|thead|tbody|tr|td|th|h\d|p|div|hr|br)\b[^>]*>)')
def units(b): return [s.strip() for l in b.split('\n') for s in BL.split(l) if s.strip() and s.strip()!='---' and not BL.fullmatch(s.strip()) and re.search(r'\w',s)]
def sen(s): return [x for x in re.split(r'(?<=[.!?])\s+(?=\S)',s) if x]
nz=lambda s:s.replace('–','-').replace('−','-').replace('’',"'").lower().strip()
def sig(s): 
    s=nz(s); s2=re.sub(r'(st|nd|rd|th)\b','',s)
    return sorted(re.findall(r'\{[a-z]:[a-z0-9-]+',s)),sorted(re.findall(r'\d+',re.sub(r'\{[^}]*\}','',s2)))
TM={}
for n,e,k in json.load(open(W+'tm.json')):
    a,b=units(e),units(k)
    if len(a)!=len(b): continue
    for x,y in zip(a,b):
        if sig(x)==sig(y): 
            TM.setdefault(nz(x),y)
            p,q=sen(x),sen(y)
            if len(p)==len(q)>1:
                for u,v in zip(p,q):
                    if sig(u)==sig(v): TM.setdefault(nz(u),v)
G=json.load(open(W+cat+'g.json')); left=[];auto={}
for i,(k,g) in enumerate(G):
    for v,s,h in g:
        t=TM.get(nz(s))
        if not t:
            p=[TM.get(nz(u)) for u in sen(s)]
            if all(p): t=' '.join(p)
        if t: auto[s]=t
    if any(s not in auto for v,s,h in g): left.append(i)
json.dump(auto,open(W+cat+'auto.json','w'),ensure_ascii=False)
L=open(W+cat+'2.txt').read(); R=re.split(r'(?m)^(?=#\d+ )',L)[1:]
o=''.join(R[i] for i in left); open(W+cat+'3.txt','w').write(o); print(len(TM),'자동',len(auto),'남음',len(left),len(o))
