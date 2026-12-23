// 설명문에 섞여 쓰이던 규칙 용어를 이미 정한 쪽·다수 쪽으로 맞춤 (2026-12-24)
//   node tools/terms/unify_1224.mjs [--write]
import fs from 'fs';
const ROOT = new URL('../../', import.meta.url).pathname; const W = process.argv.includes('--write');
const PAIRS = [
  ['어스름한 빛', '희미한 빛'],          // dim light — 코퍼스 155 : 16
  ['정밀 감각', '정확한 감각'],          // precise sense — 60 : 18 (정밀은 정밀 피해에만)
  ['모호한 감각', '막연한 감각'],        // vague sense
  ['보통 엄폐', '표준 엄폐'],            // standard cover — 30 : 7
];
const files = [...fs.readdirSync(ROOT + 'data/store').filter(f => /\.json$/.test(f)).map(f => 'data/store/' + f), 'data/derived/localize.ko.json', 'data/derived/subclasses.json', 'data/derived/familiar_abilities.json', 'cs_data.js'];
const stat = {};
for (const f of files) { const s0 = fs.readFileSync(ROOT + f, 'utf8'); let s = s0;
  for (const [a, b] of PAIRS) { const k = s.split(a).length - 1; if (!k) continue; s = s.split(a).join(b); stat[a] = (stat[a] || 0) + k; }
  if (s !== s0) { if (f.endsWith('.json')) JSON.parse(s); if (W) fs.writeFileSync(ROOT + f, s); } }
// 한때 조사를 잘못 붙였던 곳
{ const f = 'data/store/spells.json'; const s0 = fs.readFileSync(ROOT + f, 'utf8'); const s = s0.split('표준 엄폐을').join('표준 엄폐를'); if (s !== s0) { stat['표준 엄폐을'] = 1; if (W) fs.writeFileSync(ROOT + f, s); } }
// 원문을 보고 바꾸는 것 — 영어 설명에 그 말이 있는 항목에서만 (받침이 같아 조사는 그대로)
{ const CTX = [[/dim light/i, ['흐릿한 빛', '약한 빛', '어두운 빛', '옅은 빛'], '희미한 빛'], [/difficult terrain/i, ['험난한 지형'], '어려운 지형'], [/free action/i, ['자유행동'], '자유 행동'], [/\breaction/i, ['반응행동'], '반응']];
  for (const f of fs.readdirSync(ROOT + 'data/store').filter(f => /\.json$/.test(f) && !f.startsWith('_'))) { const raw = fs.readFileSync(ROOT + 'data/store/' + f, 'utf8'); const j = JSON.parse(raw); let ch = 0;
    const fmt = [x => JSON.stringify(x), x => JSON.stringify(x, null, 1) + '\n', x => JSON.stringify(x, null, 1), x => JSON.stringify(x, null, 2) + '\n'].find(fn => fn(j) === raw); if (!fmt) { console.log('형식을 몰라 건너뜀:', f); continue; }
    for (const x of Object.values(j)) { if (!x || typeof x._desc_ko !== 'string') continue;
      for (const [re, olds, b] of CTX) { if (!re.test(x._desc_en || '')) continue; for (const a of olds) { const k = x._desc_ko.split(a).length - 1; if (k) { x._desc_ko = x._desc_ko.split(a).join(b); stat[a] = (stat[a] || 0) + k; ch++; } } } }
    if (ch && W) fs.writeFileSync(ROOT + 'data/store/' + f, fmt(j)); }
  // 사역마 능력 사전은 store 행동 설명의 사본
  const f = 'data/derived/familiar_abilities.json'; const s0 = fs.readFileSync(ROOT + f, 'utf8'); let s = s0;
  for (const [a, b] of [['흐릿한 빛', '희미한 빛'], ['약한 빛', '희미한 빛'], ['험난한 지형', '어려운 지형'], ['자유행동', '자유 행동'], ['반응행동', '반응'], ['당신의 패밀리어는', '사역마는']]) { const k = s.split(a).length - 1; if (k) { s = s.split(a).join(b); stat['사역마 사전: ' + a] = k; } }
  if (s !== s0) { JSON.parse(s); if (W) fs.writeFileSync(ROOT + f, s); } }
// 용어 풀이(rules_glossary)
{ const f = 'data/derived/rules_glossary.json'; const s0 = fs.readFileSync(ROOT + f, 'utf8'); let s = s0;
  const G = [['민첩 특성 무기·비무장 공격이면', '기민 특성이 있는 무기나 비무장 공격이면'], ['(엄폐, 원조 등)', '(엄폐, 지원 등)'], ['감각 (정밀·부정확·모호)', '감각 (정확·부정확·막연)'],
    ['<strong>정밀 감각</strong>', '<strong>정확한 감각</strong>'], ['<strong>부정확 감각</strong>', '<strong>부정확한 감각</strong>'], ['<strong>모호 감각</strong>', '<strong>막연한 감각</strong>'],
    ['일반·특이·희귀·고유 네 단계', '일반·고급·희귀·고유 네 단계'], ['특이 이상은', '고급 이상은'], ['치명적·치명 특화 같은 효과', '치명·필살 특성이나 치명타 특화 같은 효과'],
    ['중간·작은 크기 크리처는', '중형·소형 크리처는'], ['「기본·전문·달인 주문 시전」', '「기본·전문가·달인 주문시전」'], ['「기본·전문·달인 주문시전」', '「기본·전문가·달인 주문시전」']];
  for (const [a, b] of G) { const k = s.split(a).length - 1; if (k) { s = s.split(a).join(b); stat['풀이: ' + a] = k; } }
  // 풀이로 이어 주는 말(terms)도 설명문에 실제로 쓰이는 표기로
  const T = [['"terms":["정밀 감각","부정확 감각","모호 감각"]', '"terms":["정확한 감각","부정확한 감각","막연한 감각"]'],
    ['"name_ko":"주문 시전 아키타입 혜택"', '"name_ko":"주문시전 아키타입 혜택"'], ['<strong>전문</strong> (12레벨)', '<strong>전문가</strong> (12레벨)'],
    ['"terms":["기본 주문 시전 혜택","전문 주문 시전 혜택","달인 주문 시전 혜택"]', '"terms":["기본 주문시전 재주의 혜택","전문가 주문시전 재주의 혜택","달인 주문시전 재주의 혜택","기본 주문시전 혜택","전문가 주문시전 혜택","달인 주문시전 혜택"]']];
  for (const [a, b] of T) { const k = s.split(a).length - 1; if (k) { s = s.split(a).join(b); stat['풀이: ' + a.slice(0, 24)] = k; } }
  if (s !== s0) { JSON.parse(s); if (W) fs.writeFileSync(ROOT + f, s); } }
// 주문시전 혜택(아키타입): 표기가 일곱 가지로 갈려 있던 것
{ const f = 'data/store/feats.json'; const s0 = fs.readFileSync(ROOT + f, 'utf8'); let s = s0;
  const B = [['전문 주문 시전 혜택', '전문가 주문시전 혜택'], ['전문적 주문 시전 혜택', '전문가 주문시전 혜택'], ['달인 주문 시전 혜택', '달인 주문시전 혜택'], ['기본 주문 시전 혜택', '기본 주문시전 혜택'], ['기본적인 주문 시전 혜택', '기본 주문시전 혜택'],
    ['기본 주문 시전 재주의 혜택', '기본 주문시전 재주의 혜택'], ['제한된 주문 시전 재주의 혜택', '제한된 주문시전 재주의 혜택']];
  for (const [a, b] of B) { const k = s.split(a).length - 1; if (k) { s = s.split(a).join(b); stat['혜택: ' + a] = k; } }
  if (s !== s0) { JSON.parse(s); if (W) fs.writeFileSync(ROOT + f, s); } }
// 희귀도 칩: Uncommon = 고급 (12-22 확정, 두 곳에 옛 말 「비범」이 남아 있었음)
for (const f of ['cs_pf2e_equip.js', 'cs_monster.js']) { const s0 = fs.readFileSync(ROOT + f, 'utf8'); const s = s0.replace("uncommon: '비범'", "uncommon: '고급'"); if (s !== s0) { stat['희귀도 칩 ' + f] = 1; if (W) fs.writeFileSync(ROOT + f, s); } }
console.log(W ? '씀' : '시험', JSON.stringify(stat, null, 1));
