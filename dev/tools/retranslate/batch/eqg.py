# 장비 원문을 계열끼리 합쳐 «a¦b¦c» 로 표시
import json,re,difflib
from collections import defaultdict,Counter
W='/tmp/pf-retranslate/'
d={x['_id']:x for x in json.load(open('/tmp/PF2e-publish/dev/data/store/equipment.json'))}
fx=json.load(open(W+'fixed_names.json'))
b=re.split(r'(?m)^(?=#\w{16} )',open(W+'eq.txt',encoding='utf8').read())[1:]
TOK=re.compile(r"@\w+\[[^\]]*(?:\[[^\]]*\][^\]]*)*\](?:\{[^}]*\})?|\[\[[^\]]*\]\](?:\{[^}]*\})?|\{[a-z]:[^}]*\}|‹[^›]*›|</?\w+[^>]*>|[+–-]?\d[\d,./d+]*\d|[+–-]?\d|\w+(?:['’]\w+)?|\s+|.")
AD=r"\b(Minor|Lesser|Moderate|Greater|Major|True|Supreme|Low-Grade|Standard-Grade|High-Grade|Type [IVX]+|[IVX]+|\+\d( \w+)?|Superb|Adept|Expert|Mythic|Grade)\b"
def base(n): 
    n=re.sub(r'\s*\([^)]*\)','',n); n=re.sub(AD,'',n); return re.sub(r'\W+',' ',n).strip().lower()
def pre(t):
    t=re.sub(r'(?m)^.*‹(Effect|Spell Effect|Stance)[^›]*›.*$','',t) if False else t
    t=re.sub(r'\n?‹(?:Effect|Spell Effect|Stance)[^›]*›','',t)
    t=re.sub(r'\[\[/(?:gm)?r ([^\]#]*?)(?: ?#[^\]]*)?\]\](?:\{([^}]*)\})?',lambda m:m[2] or m[1],t)
    def dm(m):
        if m[2]: return m[2]
        x=m[1].split('|')[0]; q=re.findall(r'([^,\[\]]*(?:\([^)]*\))?[^,\[\]]*)\[([^\]]*)\]',x)
        return '+'.join(a.strip(' ,()')+' '+b2.replace(',',' ') for a,b2 in q) or x
    t=re.sub(r'@Damage\[((?:[^\[\]]|\[[^\]]*\])*)\](?:\{([^}]*)\})?',dm,t)
    t=re.sub(r'@Template\[(?:type:)?(\w+)\|distance:(\d+)[^\]]*\](?:\{([^}]*)\})?',lambda m:m[3] or f'{m[2]}-foot {m[1]}',t)
    def ck(m):
        if m[2]: return m[2]
        p=dict(x.split(':',1) if ':' in x else (x,'') for x in m[1].replace('type:','').split('|')); k=[x for x in p if x not in('dc','defense','against','basic','traits','options','showDC','name','overrideTraits')]
        return ('DC '+p['dc']+' ' if 'dc' in p else '')+('basic ' if 'basic' in p else '')+(k[0] if k else '')+(' vs '+p.get('defense',p.get('against','')) if 'defense' in p or 'against' in p else '')
    t=re.sub(r'@Check\[([^\]]*)\](?:\{([^}]*)\})?',ck,t)
    return re.sub(r'\n\s*\n+','\n',t).strip()
G=defaultdict(list); order=[]
for x in b:
    hd,_,bd=x.partition('\n'); i=x[1:17]; k=(d[i].get('type'),base(d[i]['name_en']))
    if k not in G: order.append(k)
    G[k].append((i,d[i]['name_en'],d[i]['name_ko'],TOK.findall(pre(bd)),(d[i]['system'].get('level')or{}).get('value')or 0))
items=[]   # [(kind,level,[members],mergedtext)]
for k in order:
    L=sorted(G[k],key=lambda y:y[4]); used=set()
    for a in range(len(L)):
        if a in used: continue
        grp=[L[a]]; used.add(a)
        for c in range(a+1,len(L)):
            if c in used or len(L[c][3])!=len(L[a][3]): continue
            diff=sum(1 for p,q in zip(L[a][3],L[c][3]) if p!=q)
            if diff<=max(6,len(L[a][3])*.12): grp.append(L[c]); used.add(c)
        out=[]; T=[g[3] for g in grp]
        for tup in zip(*T): out.append(tup[0] if len(set(tup))==1 else '«'+'¦'.join(tup)+'»')
        items.append((k[0],grp[0][4],grp,''.join(out)))
json.dump([[k,l,[[g[0],g[1],g[2]] for g in gr],t] for k,l,gr,t in items],open(W+'eqg.json','w'),ensure_ascii=False)
print(len(items),sum(len(t) for *_,t in items),Counter(k for k,*_ in items))
O={'weapon':0,'armor':1,'shield':2,'kit':3,'backpack':3,'ammo':4,'consumable':5,'equipment':6}
items.sort(key=lambda y:(O.get(y[0],9),))
o='';J=[]
for n,(k,l,gr,t) in enumerate(items):
    v=[]
    def num(m):
        v.append(m[1].split('¦')); return f'${len(v)}'+m[0]
    t=re.sub(r'«([^»]*)»',num,t); J.append({'ids':[g[0] for g in gr],'v':v,'en':[g[1] for g in gr]})
    o+=f'#{n} '+' / '.join(f'{g[1]} | {g[2]}'+('★' if g[0] in fx else '') for g in gr)+f' [{k[:3]}{l}]\n{t}\n'
json.dump(J,open(W+'eqj.json','w')); open(W+'eq2.txt','w',encoding='utf8').write(o); print(len(o.encode()))
