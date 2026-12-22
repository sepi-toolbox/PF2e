# x.py <cat> <축약파일> <출력> : 축약 표기를 풀어 done 형식으로
import re,sys
A={'CS':'대성공','S':'성공','F':'실패','CF':'대실패'}
out=[]
for l in open(sys.argv[2],encoding='utf8').read().split('\n'):
    if not l.strip(): continue
    l=re.sub(r'^CS0$','*대성공* 대상은 영향을 받지 않습니다.',l); l=re.sub(r'^CS1$','*대성공* 크리처는 영향을 받지 않습니다.',l)
    l=re.sub(r'^S0$','*성공* 대상은 영향을 받지 않습니다.',l); l=re.sub(r'^S1$','*성공* 크리처는 영향을 받지 않습니다.',l)
    l=re.sub(r'^(CS|CF|S|F) ',lambda m:f'*{A[m[1]]}* ',l)
    l=re.sub(r'^H\+(\d)=(\S+)$',r'*고양 (+\1)* 피해가 \2 늘어납니다.',l)
    l=re.sub(r'^H\+(\d) ',r'*고양 (+\1)* ',l); l=re.sub(r'^H(\d+) ',r'*고양 (\1랭크)* ',l)
    l=re.sub(r'^T ','*발동 조건* ',l); l=re.sub(r'^R ','*요구 사항* ',l)
    l=l.replace('@면역','일시적으로 면역이 됩니다')
    if l.startswith('@A '):   # @A 이름 | 이동 | 공격=피해 | +글
        q=[v.strip() for v in l[3:].split(' | ')]; h=''
        for v in q[1:]:
            k='원거리' if v.startswith('원거리 ') else '근접'; v=v[4:] if k=='원거리' else v
            h+=f'<li>{v[1:]}</li>' if v[0]=='+' else (f'<li><strong>{k}</strong> <span class="action-glyph">a</span> '+v.split('=')[0]+', <strong>피해</strong> '+v.split('=')[1]+'</li>' if '=' in v else f'<li>{v}</li>')
        l=f'<li><strong>{q[0]}</strong><ul>{h}</ul></li>'
    if l=='@표':
        T='-1 또는 0,2,15;1,2,60;2,3,105;3,3,180;4,4,300;5,4,480;6,5,750;7,5,1080;8,6,1500;9,6,2100;10,7,3000;11,7,4200;12,8,6000;13,8,9000;14,9,13500;15,9,19500;16,10,30000;17,10,45000'
        l='<h2>크리처 창조 의식</h2><table class="pf2e remaster"><thead><tr><th>크리처 레벨</th><th>필요한 주문 랭크</th><th>비용</th></tr></thead><tbody>'+''.join('<tr><td>%s</td><td>%s</td><td>%s gp</td></tr>'%(a,b,format(int(c),',')) for a,b,c in (r.split(',') for r in T.split(';')))+'</tbody></table>'
    out.append(l)
open(sys.argv[3],'w',encoding='utf8').write('\n'.join(out)+'\n')
