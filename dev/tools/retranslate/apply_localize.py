#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""몬스터 공통 능력 설명(@Localize 사전) 적용: python3 tools/retranslate/apply_localize.py [번역.txt] [--write]
번역 줄: `#G.키`(PF2E.NPC.Abilities.Glossary) · `#=키`(문단 태그 없이 한 줄) · S. = PF2E.SpecificRule.
[_id] = 저장소의 한글 이름으로 링크, [_id|글자] = 글자 지정. build_localize.mjs 를 다시 돌렸다면 이것도 다시 돌릴 것."""
import json, re, sys, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); P = os.path.join(D, 'data/derived/localize.ko.json')
w = '--write' in sys.argv; f = next((a for a in sys.argv[1:] if a != '--write'), os.path.join(D, 'tools/retranslate/done/localize_01.txt'))
N = {}
for c, p in (('conditions', 'conditionitems'), ('actions', 'actionspf2e'), ('spells', 'spells-srd')):
    for x in json.load(open(os.path.join(D, 'data/store', c + '.json'), encoding='utf8')): N[x['_id']] = (p, x['name_ko'])
PATH = {}
raw = open(P, encoding='utf8').read(); d = json.loads(raw)
def link(m):
    i, lb = m[1], m[2]; p, n = N.get(i, (None, None))
    if not p: p, n = 'bestiary-ability-glossary-srd', lb
    if not n: raise SystemExit('모르는 링크 ' + i)
    return '@UUID[Compendium.pf2e.%s.Item.%s]{%s}' % (p, i, lb or n)
n = 0; done = set()
for s in re.split(r'^#(?==?(?:G|S|PF2E)\.)', open(f, encoding='utf8').read(), flags=re.M)[1:]:
    k, b = s.split('\n', 1); one = k[0] == '='; k = k.lstrip('=').strip()
    k = re.sub(r'^G\.', 'PF2E.NPC.Abilities.Glossary.', k); k = re.sub(r'^S\.', 'PF2E.SpecificRule.', k)
    if k not in d: print('없는 키', k); continue
    b = re.sub(r'(?<!UUID)\[(\w{16})(?:\|([^\]]+))?\]', link, b.strip())
    if not one:
        o = []
        for l in filter(None, (x.strip() for x in b.split('\n'))):
            l = re.sub(r'\*([^*\n]+)\*', r'<strong>\1</strong>', l)
            o.append('<hr />' if l == '---' else l if re.match(r'<(ul|p|hr|table)', l) else '<p>' + l + '</p>')
        b = '\n'.join(o)
    if d[k] != b: n += 1
    d[k] = b; done.add(k)
print('바뀜', n, '· 번역 없는 키', [k for k in d if k not in done])
if w: open(P, 'w', encoding='utf8').write(json.dumps(d, ensure_ascii=False, separators=(',', ':')) + '\n')
