# ex.py <축약> <출력> : #번호 이름1 / 이름2 + $n, «a¦b» 를 계열별로 펼친 뒤 x.py 로 넘김
import json,re,sys
W='/tmp/pf-retranslate/'
J=json.load(open(W+'eqj.json')); out=[]
B=open(W+'eq2.txt',encoding='utf8').read(); P=re.split(r'(?m)^(?=#\d+ )',B)[1:]
CRE=re.compile(r'[A-Za-z]{2}')
def lst(k):
    o=['<ul>']
    for m in re.finditer(r'(?s)<li>\s*\*(\w+)\*\s*(.*?)\s*</li>',P[k]):
        q=re.match(r'\d+',m[1])
        if m[1][:7]!='Cantrip' and not q: print('목록 머리',k,m[0][:80]); continue
        r=q[0]+'랭크' if q else '캔트립'
        z=re.findall(r'{[sa]:[a-z0-9-]+}(?:#)?',m[2].replace(' (electricity only)','#'))
        o.append('<li>*'+r+'* '+', '.join(z).replace('#','(전기만)')+'</li>')
        if re.sub(r'{[sa]:[a-z0-9-]+}|\(electricity only\)|[ ,]','',m[2]): print('목록 확인',k,m[0])
    return '\n'.join(o+['</ul>'])
def mac(b,k):
    b=re.sub(r'%명\(\)','',b); b=re.sub(r'%명\((\+\d)\)',r' 명중 굴림에 \1 아이템 보너스를 받습니다.',b)
    r=[]
    for l in b.split('\n'):
        if l=='%폭': l='%1 타격\n---'
        if l=='%완': l='*활성화* {a:cast-a-spell} 활동\nQ 하루에 한 번, 추가로 과충전 가능'
        if l=='%에온': l='''오랜 세월 신비가와 광신자들은 비밀을 밝혀내기를 바라며, 정교하게 깎인 이 수수께끼의 보석을 모아 왔습니다. 모양과 기능은 제각각이지만, 모두 태초에 이계의 존재들이 우주를 지을 때 쓴 수정 도구의 조각이라고 전해집니다.
정밀하게 다듬은 이 수정에 투자하면, 몸에 착용하는 대신 돌이 머리 주위를 돕니다. 상호작용 행동으로 <em>에온 스톤</em>을 집어넣을 수 있으며, 돌고 있는 돌은 당신에게 하는 무장 해제 행동에 성공하면 공중에서 낚아챌 수 있습니다. 집어넣거나 빼앗긴 돌은 투자된 상태로 남지만, 다시 머리 주위를 돌게 할 때까지 효과가 억제됩니다.
<em>에온 스톤</em>은 종류가 다양하며, 저마다 생김새와 마법 효과가 다릅니다. <em>웨이파인더</em>라는 특별한 마법 아이템에 끼우면 공명의 힘도 얻습니다.'''
        if l=='%조': l='%1 조작\n---'
        l=re.sub(r'(?m)^%독 (\d+)(?: \| (.+?))? \| (.+)$',lambda m:f'*내성 굴림* DC {m[1]} 인내'+(f'\n*발효 시간* {m[2]}' if m[2] else '')+f'\n*최대 지속 시간* {m[3]}',l)
        l=re.sub(r'^%(\d)단 ',r'*\1단계* ',l)
        if l.startswith('%재 '):
            q=[z.strip() for z in l[3:].split('|')]
            l=f'<h2>{q[0]} 아이템</h2><table class="pf2e remaster"><thead><tr><th>{q[0]} 아이템</th><th>경도</th><th>HP</th><th>파손 임계</th></tr></thead><tbody>'
            for nm_,z in zip(('얇은 물건','물건','구조물'),q[1:]):
                l+=f'<tr><td><strong>{nm_}</strong></td><td> </td><td> </td><td> </td></tr>'
                for y in z.split(';'):
                    a=y.split(); l+='<tr>'+''.join(f'<td>{c}</td>' for c in [' '.join(a[:-3])]+a[-3:])+'</tr>'
            l+='</tbody></table>'
        if l.startswith('%방 '): l='<table class="pf2e remaster"><thead><tr><th>경도</th><th>HP</th><th>파손 임계</th></tr></thead><tbody><tr>'+''.join('<td>'+z+'</td>' for z in l.split()[1:])+'</tr></tbody></table>'
        if l=='%목': l=lst(k)
        if l=='%지': l='*활성화* {a:cast-a-spell} 활동\n*효과* 지팡이의 충전을 소모해 목록에 있는 주문을 시전합니다.\n---\n'+lst(k)+'\n---\n%제'
        l=l.replace('%제','*제작 요구 사항* 목록에 있는 모든 주문을 표시된 랭크마다 한 번씩 시전해 넣어야 합니다.')
        def g(m):
            q=f'*활성화—{m[2][1:]}*' if m[2] else '*활성화*'
            gl=f' <span class="action-glyph">{m[1]}</span>' if m[1]!='0' else ''
            t=m[3].strip()
            return q+gl+((' '+t if t.startswith(('타격','!')) else f' ({t})').replace(' !',' ') if t else '')
        TR={'집중','조작','10분','1분','1시간','청각','명령','공격','공기','역장','상상','사격','죽음','오라'}
        def h(m):
            nm,rest=(m[2] or ''),(m[3] or '')
            if nm:
                a=nm[1:].strip().split(', '); w=a[0].rsplit(' ',1)
                if len(w)==2 and w[1] in TR: nm='='+w[0]; rest=', '.join([w[1]]+a[1:])
                else: nm='='+a[0]; rest=', '.join(a[1:])
            return g([m[0],m[1],nm,rest])
        l=re.sub(r'(?m)^%([0123ARF])(=[^\n]*)?(?:[ |]+(.*))?$',h,l)
        r.append(l)
    return '\n'.join(r)
for x in re.split(r'(?m)^(?=#\d+\b)',open(sys.argv[1],encoding='utf8').read()):
    m=re.match(r'#([\d,]+) ?(.*)\n',x)
    if not m: continue
    G=[int(v) for v in m[1].split(',')]; mem=[(k,i) for k in G for i in range(len(J[k]['ids']))]; N=len(mem)
    bd=x[m.end():].rstrip('\n'); t=m[2].strip()
    old=[re.sub('★','',o) for k in G for o in re.findall(r' \| ([^|/\[]*?)(?= / | \[)',P[k].split('\n')[0])]
    if ' / ' in t: nm=[s.strip() for s in t.split('/')]
    elif not t: nm=['']*N
    elif N>1 or (old and re.search(r'\((최?[하중상]급|보통)\)$',old[0])):
        nm=[t if '(' in t else t+(re.search(r' \([^()]*\)$',o) or [''])[0] for o in old]
        if '«' in t: nm=[re.sub(r'«([^»]*)»',lambda q:q[1].split('¦')[i],t) for i in range(N)]
    else: nm=[t]
    if len(nm)!=N or len(set(nm))<len(nm) and nm[0]: print('이름 수',m[1],nm,N)
    for n,(k,i) in enumerate(mem):
        V=J[k]['v']
        if len(G)==1 and n==0 and '«' not in bd:
            miss=[z+1 for z in range(len(V)) if f'${z+1}' not in re.findall(r'\$\d+',bd)]
            if miss: print('안 쓴 변수',m[1],miss)
        def f(q):
            a=q[1].split('¦')
            if len(a)!=N: print('갈래 수',m[1],q[0]); return a[0]
            return a[n]
        b=re.sub(r'«([^»]*)»',f,bd)
        def h(q):
            z=int(q[1])-1
            if z>=len(V): print('변수 없음',m[1],q[0]); return ''
            y=V[z][i].replace('–','-')
            if CRE.search(re.sub(r'\{[^}]*\}','',y)): print('영어 변수',m[1],q[0],y)
            return y
        b=mac(re.sub(r'\$(\d+)',h,b),k)
        out.append(f"#{J[k]['ids'][i]} {nm[n]}".rstrip()+'\n'+b)
open(sys.argv[2],'w',encoding='utf8').write('\n'.join(out)+'\n')
