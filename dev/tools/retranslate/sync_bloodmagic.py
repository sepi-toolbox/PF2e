#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""혈통 마법 글을 저장소 혈통 설명(data/store/feats.json)과 맞춘다: bloodlines.json · subclasses.json · class_features.json · subclass_progression.json"""
import json, re, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../data/')
X = {  # 6권 밖(저장소에도 옛 번역) — 원문에서 직접
'aesir': '번개를 내리쳐 적에게 피해를 주거나 자신에게 힘을 불어넣습니다. 1라운드 동안 반사 내성에 +2 상태 보너스를 얻거나, 대상 하나가 주문 랭크당 전기 피해 1을 받습니다(주문이 처음부터 전기 피해를 준다면, 약점과 저항을 적용하기 전에 그 피해와 합칩니다).',
'genie': '주문시전이 현실을 뒤틀어 적의 주의를 흩뜨립니다. 1라운드 동안 기만 판정에 +1 상태 보너스를 얻거나, 대상 하나가 1라운드 동안 지각에 -1 상태 페널티를 받습니다.',
'harrow': '가능성에 휩싸여, 있을 수 있는 여러 미래의 자신이 겹쳐 보입니다. 1라운드 동안 @link[conditions.concealed] 상태가 되지만, 이 은폐를 이용해 @link[actions.hide] 행동을 할 수는 없습니다.',
'nymph': '님프의 우아함이 움직임에 깃들어 적의 주의를 흩뜨립니다. 1라운드 동안 외교 판정에 +1 상태 보너스를 얻거나, 대상 하나가 1라운드 동안 의지 내성에 -1 상태 페널티를 받습니다.',
'phoenix': '삶과 죽음의 원시적인 불꽃이 당신이나 대상 하나에게 흐릅니다. 당신이나 주문의 대상 하나가 1라운드 동안 주문 랭크만큼 임시 HP를 얻거나, 주문의 대상 하나가 주문 랭크만큼 화염 피해를 받습니다(주문이 처음부터 화염 피해를 준다면, 약점과 저항을 적용하기 전에 그 피해와 합칩니다).',
'psychopomp': '삶과 죽음의 경계가 흐릿해집니다. 1라운드 동안 인내 내성에 +2 상태 보너스를 얻거나, 대상 하나가 주문 랭크당 피해 1을 받습니다. 대상이 살아 있다면 공허 피해, 언데드라면 활력 피해입니다. 주문이 처음부터 그 종류의 피해를 준다면, 약점과 저항을 적용하기 전에 그 피해와 합칩니다.',
'shadow': '당신이나 대상 하나를 둘러싼 그림자가 짙어집니다. 1라운드 동안 은신에 +1 상태 보너스를 주거나, 지각에 -1 상태 페널티를 줍니다.',
'wyrmblessed': '목소리에 용의 위엄이 실립니다. 1라운드 동안 위협 판정에 +1 상태 보너스를 얻거나, 대상 하나가 1라운드 동안 의지 내성에 -1 상태 페널티를 받습니다.'}
new = {}
for x in json.load(open(D + 'store/feats.json', encoding='utf8')):
    s = (x.get('system') or {}).get('slug') or ''
    if not s.startswith('bloodline-') or not x['name_en'].startswith('Bloodline: '): continue
    k = s[10:]; m = re.search(r'<strong>혈통 마법\s*[—-]\s*([^<]+)</strong>(.*?)</p>', x.get('_desc_ko') or '', re.S)
    if k in X: new[k] = (m[1].strip() if m else '', X[k])
    elif m: new[k] = (m[1].strip(), re.sub(r'<[^>]+>', '', m[2]).strip())
old = {}; P = D + 'derived/bloodlines.json'
def load(p): r = open(p, encoding='utf8').read(); return r, json.loads(r)
def save(p, raw, j):
    for ind in (None, 0, 1, 2):
        for sep in ((',', ':'), None):
            f = lambda o: json.dumps(o, ensure_ascii=False, indent=ind, separators=sep)
            if f(json.loads(raw)) == raw.rstrip('\n'):
                open(p, 'w', encoding='utf8').write(f(j) + raw[len(raw.rstrip('\n')):]); return
    raise SystemExit('형식을 알 수 없음 ' + p)
raw, j = load(P)
for r in j['rows']:
    k = re.sub(r'^bloodline-', '', r.get('slug') or r.get('id') or ''); b = r.get('blood_magic')
    if not b: continue
    if k not in new: print('저장소에 없음', k); continue
    old[k] = b['text_ko']; b['text_ko'] = new[k][1]
    if new[k][0]: b['name_ko'] = new[k][0]
save(P, raw, j)
def walk(o):
    n = 0
    if isinstance(o, dict):
        s = str(o.get('slug') or '')
        if s.startswith('blood-magic-') and s[12:] in new:
            for f in ('desc', 'desc_ko', '_desc_ko'):
                if isinstance(o.get(f), str) and o[f].startswith('<p>'):
                    o[f] = re.sub(r'^<p>.*?</p>', lambda m: '<p>' + new[s[12:]][1] + '</p>', o[f], count=1, flags=re.S); n += 1
            if new[s[12:]][0]:
                for f in ('name_ko', 'name'):
                    if isinstance(o.get(f), str) and o[f].startswith('혈통 마법'): o[f] = '혈통 마법: ' + new[s[12:]][0]
        for v in o.values(): n += walk(v)
    elif isinstance(o, list):
        for v in o: n += walk(v)
    return n
for f in ('subclasses', 'class_features', 'subclass_progression'):
    raw, j = load(D + 'derived/%s.json' % f); n = walk(j); save(D + 'derived/%s.json' % f, raw, j); print(f, n)
for k, v in new.items(): print(k, v[0], '|', v[1][:70])
