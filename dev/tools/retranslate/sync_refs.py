#!/usr/bin/env python3
"""재번역을 시작한 뒤 바뀐 한글 이름을 파생 데이터·링크 라벨·본문 인용에 맞춘다. dev 폴더에서: python3 tools/retranslate/sync_refs.py
기준 커밋(BASE)의 store 이름과 지금 이름을 비교해, 슬러그나 영어 이름으로 같은 것이 확인된 자리만 고친다."""
import json, re, glob, subprocess
BASE = '596a68e~1'; CATS = ['feats', 'actions', 'spells', 'equipment', 'heritages', 'backgrounds', 'ancestries', 'classes']
ren = []
for c in CATS:
    old = {x['_id']: x for x in json.loads(subprocess.run(['git', 'show', f'{BASE}:dev/data/store/{c}.json'], capture_output=True, text=True, cwd='..').stdout)}
    for x in json.load(open(f'data/store/{c}.json')):
        o = old.get(x['_id'], {}).get('name_ko')
        if o and x.get('name_ko') and o != x['name_ko']: ren.append((c, x['system'].get('slug') or re.sub(r"[^a-z0-9]+", '-', x['name_en'].lower().replace("'", '')).strip('-'), x['name_en'], o, x['name_ko']))
tot = 0
for f in glob.glob('data/derived/*.json'):
    s = s0 = open(f).read()
    for c, sl, en, o, n in ren:
        if o not in s: continue
        O = re.escape(o); S = re.escape(sl)
        s = re.sub(r'("(?:slug|target|id)":\s*"%s",(?:\s*"[a-z_]+":\s*"[^"]*",){0,3}?\s*"(?:name|name_ko)":\s*")%s(")' % (S, O), lambda m: m[1] + n + m[2], s)
        s = re.sub(r'(data-ref=\\"%s\.%s\\">)%s(<)' % (c, S, O), lambda m: m[1] + n + m[2], s)
    if s != s0: json.loads(s); open(f, 'w').write(s); tot += 1; print('파생', f)
# 본문 인용: 영어 원문에 그 영어 이름이 있는 항목에서만 (다섯 글자 이상)
for c in CATS + ['effects', 'conditions']:
    p = f'data/store/{c}.json'; raw = open(p).read(); j = json.loads(raw); k = 0
    R = [r for r in ren if len(r[3]) >= 5 and r[3] in raw]
    for x in j:
        for key, ek in (('_desc_ko', '_desc_en'), ('name_ko', 'name_en')):
            v = x.get(key) or ''; e = x.get(ek) or ''
            for _, sl, en, o, n in R:
                if o in v and n not in v and en in e and (key != 'name_ko' or en != e): v = v.replace(o, n); k += 1; print('인용', c, x['name_en'], ':', o, '→', n)
            if v != (x.get(key) or ''): x[key] = v
    if k: open(p, 'w').write((json.dumps(j, ensure_ascii=False, indent=1) if raw[1] == '\n' else json.dumps(j, ensure_ascii=False, separators=(',', ':'))) + ('\n' if raw.endswith('\n') else ''))
print('이름', len(ren), '파일', tot)
