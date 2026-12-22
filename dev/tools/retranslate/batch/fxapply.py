import re,json,sys
W='/tmp/pf-retranslate/'
cat=sys.argv[1]; files=sys.argv[2].split(',')
sys.argv=['x',cat]; src=open(W+'fxg.py',encoding='utf8').read().split("G=collections")[0]; exec(src)
G=json.load(open(W+cat+'g.json')); K={k:i for i,(k,g) in enumerate(G)}; auto=json.load(open(W+cat+'auto.json'))
T={}
for f in files:
    for l in open(W+f,encoding='utf8'):
        m=re.match(r'(\d+) (.*)$',l.rstrip('\n'))
        if m: T[int(m[1])]=m[2]
miss=set(); o=[]
for p in P:
    h,b=p.split('\n',1); out=[]
    for l in b.split('\n'):
        l=l.strip()
        if not l: continue
        r=''
        for s in BL.split(l):
            if not isT(s): r+=s; continue
            s=s.strip(); i=K[SL.sub('§',s)]; v=[norm(x).rstrip(',') if x[0]!='{' else x for x in SL.findall(s)]
            if i in T: r+=re.sub(r'\$(\d)',lambda m:v[int(m[1])-1],T[i])
            elif s in auto: r+=auto[s]
            else: miss.add(i); r+=s
        if BL.search(r): r=re.sub(r'\*([^*<\n]+)\*',r'<strong>\1</strong>',r)
        out.append(r)
    t='\n'.join(out)
    t=re.sub(r'\{Healing\}','',t)
    o.append(h.split(' ')[0]+'\n'+t+'\n')
open(W+cat+'o.txt','w',encoding='utf8').write('\n'.join(o)); print(len(o),'빠짐',sorted(miss))
