# 낫표와 가운뎃점을 쓰지 않는다(2026-12-29 사용자 지시). 보이는 글에서만 바꾼다: 낫표 → ‘ ’, 둘을 묶은 가운뎃점 → 와/과, 셋 이상·띄어 쓴 가운뎃점 → 쉼표.
#   python3 tools/punct.py check | data        (모듈 배포 도구 release.py 도 이 fix 를 쓴다)
import re,json,glob,sys
SPECIAL=[('초자연·초상 능력','초자연이나 초상 능력'),('명중·피해 굴림과 운동','명중 굴림, 피해 굴림, 운동'),('상황·상태 보너스와','상황이나 상태 보너스와'),('상황·<span','상황이나 <span'),('숨기·@','숨기와 @'),('단순·군용 석궁과','단순이나 군용 석궁과'),('식물·동물과','식물이나 동물과'),('무기·방패 등 움직','무기나 방패 등 움직'),('사람이나 주문서·두루마리','사람이나 주문서, 두루마리'),('접촉형·부상형','접촉형이나 부상형'),('지연·준비 불가','지연이나 준비 불가'),('치명·필살','치명이나 필살'),('공격·조작 행동 불가','공격이나 조작 행동 불가'),('성공·대성공 효과를','성공이나 대성공 효과를'),('티플링·아시마르','티플링, 아시마르'),('완화·제거할','완화하거나 제거할'),('제조·보정되었','제조되고 보정되었'),('화학적·연금술적','화학적, 연금술적'),('숨기·잠행 등','숨기와 잠행 등'),('독·질병처럼','독이나 질병처럼'),('탐험·막간에서','탐험이나 막간에서'),('두루마리·부적 같은','두루마리나 부적 같은'),('주문서·두루마리 같은','주문서나 두루마리 같은'),('음식·음료를','음식이나 음료를'),('게시판·수배','게시판이나 수배'),('구름·수정','구름, 수정'),('훈련·향상 칸','훈련과 향상 칸'),('비전·신성','비전, 신성')]
def fix(s):
    if not re.search('[「」『』·]',s):return s
    for a,b in SPECIAL:s=s.replace(a,b)
    s=re.sub('[」』][「『]','’, ‘',s);s=re.sub('[「『]','‘',s);s=re.sub('[」』]','’',s)
    pos=[m.start() for m in re.finditer('·',s)];out=[];last=0
    for i,p in enumerate(pos):
        near=any(q!=p and abs(q-p)<=14 and not re.search(r'[.\n<>]',s[min(p,q):max(p,q)]) for q in pos)
        a,b=s[p-1:p],s[p+1:p+2]
        if not near and re.match('[가-힣]',a) and re.match('[가-힣]',b):
            out.append(s[last:p]+('과 ' if (ord(a)-0xAC00)%28 else '와 '));last=p+1
        else:
            l=s[last:p].rstrip(' ');out.append(l+', ');last=p+1
            while s[last:last+1]==' ':last+=1
    return ''.join(out)+s[last:]
SKIP=re.compile(r'(^|_)note$|^how$|^compound$|^_')
VIS=re.compile(r'^_desc_ko$|^_name_ko$')
def data(write):
    ch={}
    for f in sorted(glob.glob('data/**/*.json',recursive=True)):
        if f.endswith(('old_names.json','derived/prereqs.json','derived/effects.json','locale.json')):continue
        raw=open(f,encoding='utf8').read()
        if not re.search('[「」『』·]',raw):continue
        pairs={}
        def w(v,k):
            if isinstance(v,str):
                n=fix(v)
                if n!=v and not(SKIP.search(k) and not VIS.match(k)):pairs[v]=n
            elif isinstance(v,dict):
                for a,b in v.items():w(b,a)
            elif isinstance(v,list):
                for b in v:w(b,k)
        w(json.loads(raw),'')
        for a,b in sorted(pairs.items(),key=lambda x:-len(x[0])):
            for esc in(False,True):
                ja=json.dumps(a,ensure_ascii=esc)
                if ja in raw:raw=raw.replace(ja,json.dumps(b,ensure_ascii=esc));break
            else:print('못 바꿈',f,a[:60])
            ch[a]=b
        if write:json.loads(raw);open(f,'w',encoding='utf8').write(raw)
        left=len(re.findall('[「」『』·]',raw))
        if left:print('남음',f,left)
    return ch
if __name__=='__main__':
    c=data(sys.argv[1:]==['data']);seen=set()
    for a,b in c.items():
        for m in re.finditer(r'.{0,16}·.{0,16}',a):
            i=m.group(0)
            if i in seen:continue
            seen.add(i);print(i.replace('\n','⏎'),' ⇒ ',fix(i).replace('\n','⏎'))
    print(len(c),'글')
