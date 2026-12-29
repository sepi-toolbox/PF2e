#!/usr/bin/env python3
"""두루마리, 완드 설명 끝에 붙는 Foundry 조작 안내("컴펜디움에서 주문을 끌어...")를 뺀다.
패스포지에는 없는 조작이라 보여 주면 안 된다. 자료를 다시 만들면 dev/ 에서 punct.py 다음에 돌린다."""
import glob, json, re
P = re.compile(r'(?:<hr ?/?>(?:\\+n|\s)*)?<p>(?:<em>)?참고: 특정 주문의 두루마리나 (?:(?!</p>).)*</p>')
n = 0
for f in glob.glob('data/**/*.json', recursive=True):
    s = open(f, encoding='utf8').read()
    if '참고: 특정 주문의 두루마리나' not in s: continue
    t, k = P.subn('', s)
    json.loads(t)
    open(f, 'w', encoding='utf8').write(t); n += k
    print(f, k, '남음', t.count('참고: 특정 주문의 두루마리나'))
print('합계', n)
