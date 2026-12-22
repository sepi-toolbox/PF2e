import re,json,collections,sys
W='/tmp/pf-retranslate/'
cat=sys.argv[1] if len(sys.argv)>1 else 'fx'
t=open(W+cat+'.src.txt',encoding='utf8').read()
P=re.split(r'(?m)^(?=#\w{16} )',t)[1:]
BL=re.compile(r'(</?(?:ul|ol|li|table|thead|tbody|tr|td|th|h\d|p|div|hr|br)\b[^>]*>)')
SL=re.compile(r'\{[a-z]:[^}]*\}|[+\-–−]?\d+d\d+(?:[+\-–]\d+)?|[+\-–−]?\d[\d,]*(?:st|nd|rd|th)?')
def units(b):
    out=[]
    for l in b.split('\n'):
        l=l.strip()
        if not l: continue
        for s in BL.split(l):
            out.append(s)
    return out
def isT(s): 
    s=s.strip(); return bool(s) and not BL.fullmatch(s) and s!='---' and re.search(r'[A-Za-z]',s)
def norm(v):
    return re.sub(r'(st|nd|rd|th)$','',v).replace('–','-').replace('−','-') if v[0]!='{' else v
G=collections.OrderedDict(); 
for p in P:
    h,b=p.split('\n',1)
    for s in units(b):
        if not isT(s): continue
        s=s.strip()
        if re.match(r'(Granted by|From)\b',s) and len(re.sub(r'\{[^}]*\}|</?em>','',s))<60 and False: continue
        k=SL.sub('§',s); v=[norm(x) for x in SL.findall(s)]
        G.setdefault(k,[]).append((v,s,h))
json.dump([[k,[[v,s,h] for v,s,h in g]] for k,g in G.items()],open(W+cat+'g.json','w'),ensure_ascii=False)
o=[]
for i,(k,g) in enumerate(G.items()):
    n=len(g[0][0]); var=[len({tuple([x[0][j]]) for x in g})>1 for j in range(n)]
    it=iter(range(n)); c=[0]
    def r(m):
        j=c[0]; c[0]+=1
        if not var[j]: return m[0]
        vals=list(dict.fromkeys(x[0][j] for x in g)); return f'${j+1}«'+'¦'.join(vals[:3])+('…' if len(vals)>3 else '')+'»'
    src=SL.sub(r,g[0][1])
    o.append(f'#{i} {src}')
open(W+cat+'2.txt','w').write('\n'.join(o)); print(len(o),sum(map(len,o)))
