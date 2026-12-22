#!/bin/bash
# eg.sh <n> [바이트]: eN.txt 검사 후 다음 원문
W=/tmp/pf-retranslate; cd /tmp/PF2e-publish/dev
[ -f $W/e$1.txt ] && { python3 $W/ex.py $W/e$1.txt $W/e$1x.txt; python3 $W/x.py equipment $W/e$1x.txt $W/e$1o.txt; node tools/retranslate/apply.mjs equipment $W/e$1o.txt | grep -vE ' → |^링크.*빠짐  더함' | cut -c1-140; }
python3 - ${2:-26500} <<'P'
import re,glob,sys
W='/tmp/pf-retranslate/'
b=open(W+'eq2.txt',encoding='utf8').read(); P=re.split(r'(?m)^(?=#\d+ )',b)[1:]
D=set(int(n) for f in glob.glob(W+'e[0-9]*.txt') if re.search(r'/e\d+\.txt$',f) for q in re.findall(r'(?m)^#([\d,]+)\b',open(f,encoding='utf8').read()) for n in q.split(','))
mx=next(i for i in range(len(P)+1) if i not in D)-1; m=[i for i in range(mx) if i not in D]
m=[i for i in m if i not in D]
if m: print('빠진 것',m)
def cz(x):
    if 'Activate* Cast a Spell' in x:
        x=re.sub(r'(?s)<ul>.*?</ul>\n?','',x); x=re.sub(r'\*Craft Requirements\* Supply one.*\n','',x); x=re.sub(r'\*Effect\* You expend a number.*\n','',x); x=x.replace('*Activate* Cast a Spell','%지'); x=re.sub(r'(---\n)+','',x)
    return x.replace('<span class="action-glyph">A</span>','<1>').replace('<span class="action-glyph">','<').replace('</span>','')
o='';pv=[];SE={}
for i,x in enumerate(P[:mx+1]):
    for l in x.split('\n'):
        if len(l)>110: SE.setdefault(l,i)
for i,x in enumerate(P[mx+1:],mx+1):
    if i in D: continue
    r=[]
    for l in x.split('\n'):
        if len(l)>110 and l in SE and SE[l]<i: r.append(f'(= #{SE[l]}의 줄: {l[:45]}…)')
        else: r.append(l)
        if len(l)>110: SE.setdefault(l,i)
    x=cz('\n'.join(r)); hd,_,bd=x.partition('\n')
    if bd in pv and len(bd)>60: x=hd+' (앞의 것과 본문 같음)\n'
    pv.append(bd)
    if len((o+x).encode())>int(sys.argv[1]): break
    o+=x
print('위치',mx+1,'/',len(P)); print(o)
P
