#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""선택 창·규칙 문구 적용: python3 tools/retranslate/apply_labels.py [번역.txt] [--write]
번역 줄: `영어 = 한글` (data/derived/rule_labels.json 에서 영어가 같은 줄을 모두 바꾸고 fixed 로 표시)"""
import json, sys, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); P = os.path.join(D, 'data/derived/rule_labels.json')
w = '--write' in sys.argv; f = next((a for a in sys.argv[1:] if a != '--write'), os.path.join(D, 'tools/retranslate/done/rule_labels_01.txt'))
raw = open(P, encoding='utf8').read(); j = json.loads(raw); T = {}
for l in open(f, encoding='utf8'):
    if ' = ' in l: a, b = l.rstrip('\n').split(' = ', 1); T[a] = b
n = 0; hit = set()
for v in j['labels'].values():
    e = (v.get('en') or '').replace('\n', ' ').strip()
    if e in T:
        hit.add(e)
        if v.get('ko') != T[e]: v['ko'] = T[e]; n += 1
        v['fixed'] = True
print('바뀜', n, '· 못 찾은 줄', [k for k in T if k not in hit])
ind = next((i for i in (None, 0, 1, 2) for sep in ((',', ':'), None) if json.dumps(json.loads(raw), ensure_ascii=False, indent=i, separators=sep) == raw.rstrip('\n')), 'x')
if w:
    if ind == 'x': ind = 1 if raw.startswith('{\n "') else None
    comp = raw.count('": "') < 10
    open(P, 'w', encoding='utf8').write(json.dumps(j, ensure_ascii=False, indent=ind, separators=(',', ':') if comp else None) + ('\n' if raw.endswith('\n') else ''))
