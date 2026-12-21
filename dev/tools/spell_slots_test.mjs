// 하루 주문 슬롯 표(data/derived/spell_slots.json) ⇔ 규칙서에서 손으로 옮긴 값.
//   Foundry 대조는 슬롯 수를 보지 못한다(내보낸 값이 그대로 들어가기 때문). 그래서 규칙서 표의 칸 몇 개를 여기 적어 두고 맞춰 본다.
//   출처: Player Core 「WIZARD/BARD SPELLS PER DAY」 표, 위저드 주문 시전 본문(교육과정 캔트립 1 + 랭크마다 1),
//         Player Core 2 소서러·오라클 주문 시전 본문("three 1st-rank spells").
// 사용: node tools/spell_slots_test.mjs
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const C = require('../core/pf_core.js');
const want = [
  // [클래스, 레벨, 서브클래스, { 랭크: 개수 }, 캔트립]
  ['wizard', 1, null, { 1: 2 }, 5], ['wizard', 2, null, { 1: 3 }, 5], ['wizard', 3, null, { 1: 3, 2: 2 }, 5],
  ['wizard', 17, null, { 1: 3, 2: 3, 3: 3, 4: 3, 5: 3, 6: 3, 7: 3, 8: 3, 9: 2 }, 5],
  ['wizard', 20, null, { 1: 3, 2: 3, 3: 3, 4: 3, 5: 3, 6: 3, 7: 3, 8: 3, 9: 3, 10: 1 }, 5],
  ['wizard', 18, null, { 1: 3, 2: 3, 3: 3, 4: 3, 5: 3, 6: 3, 7: 3, 8: 3, 9: 3 }, 5],
  ['wizard', 1, 'school-of-battle-magic', { 1: 3 }, 6], ['wizard', 5, 'school-of-ars-grammatica', { 1: 4, 2: 4, 3: 3 }, 6],
  ['wizard', 19, 'school-of-mentalism', { 1: 4, 2: 4, 3: 4, 4: 4, 5: 4, 6: 4, 7: 4, 8: 4, 9: 4, 10: 1 }, 6],
  ['wizard', 5, 'school-of-unified-magical-theory', { 1: 3, 2: 3, 3: 2 }, 5],
  ['bard', 1, null, { 1: 2 }, 5], ['bard', 9, null, { 1: 3, 2: 3, 3: 3, 4: 3, 5: 2 }, 5], ['bard', 19, null, { 1: 3, 2: 3, 3: 3, 4: 3, 5: 3, 6: 3, 7: 3, 8: 3, 9: 3, 10: 1 }, 5],
  ['cleric', 1, null, { 1: 2 }, 5], ['druid', 4, null, { 1: 3, 2: 3 }, 5], ['witch', 7, null, { 1: 3, 2: 3, 3: 3, 4: 2 }, 5],
  ['sorcerer', 1, null, { 1: 3 }, 5], ['sorcerer', 2, null, { 1: 4 }, 5], ['sorcerer', 3, null, { 1: 4, 2: 3 }, 5],
  ['sorcerer', 20, null, { 1: 4, 2: 4, 3: 4, 4: 4, 5: 4, 6: 4, 7: 4, 8: 4, 9: 4, 10: 1 }, 5],
  ['oracle', 1, null, { 1: 3 }, 5], ['oracle', 10, null, { 1: 4, 2: 4, 3: 4, 4: 4, 5: 4 }, 5],
  ['fighter', 5, null, null, null], ['champion', 9, null, null, null],
];
let ok = 0; const bad = [];
for (const [cls, lv, sub, slots, can] of want) {
  const r = C.slotsFor(cls, lv, sub);
  const got = r ? JSON.stringify(r.slots) + ' c' + r.cantrips : 'null', exp = slots ? JSON.stringify(slots) + ' c' + can : 'null';
  if (got === exp) ok++; else bad.push(`${cls} ${lv} ${sub || ''}: 기대 ${exp} · 실제 ${got}`);
}
console.log(`주문 슬롯 표 ⇔ 규칙서: ${ok}/${want.length}`); bad.forEach(x => console.log('  ✘', x));

// ── 주문 시전 헌신·집중 주문 항목 (Player Core 「Spellcasting Archetypes」, 각 헌신·특성 본문)
//   표본 저장본의 클래스 재주 자리에 헌신 재주를 끼워 넣고 계산 코어가 낸 시전 항목을 본다.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
require('../cs_pf2e.js'); const PFDoc = require('../core/pf_doc.js');
const G = path.join(path.dirname(fileURLToPath(import.meta.url)), 'oracle/golden');
const sheetOf = (id, swap, choices) => {
  const g = JSON.parse(fs.readFileSync(path.join(G, id + '.json'), 'utf8')); const save = JSON.parse(JSON.stringify(g.save));
  for (const k in (swap || {})) { const anc = k[0] === 'a', lv = anc ? k.slice(1) : k; (save.growth[lv] = save.growth[lv] || {})[anc ? 'ancestryFeat' : 'classFeat'] = 'x (' + swap[k] + ')'; }   // 'a9' = 9레벨 혈통 재주 자리
  const doc = PFDoc.fromLegacy(save); doc.play.conditions = {};
  for (const k in (choices || {})) { if (k === '$increases') { doc.build.skills.increases = choices[k]; continue; } doc.build.choices[k] = Object.assign(doc.build.choices[k] || {}, choices[k]); }   // '$increases' = 레벨별 기술 향상을 갈아 끼운다
  return C.derive(doc);
};
const ent = c => c ? [c.source, c.name, c.ability, c.tradition || '-', 'r' + c.rank, JSON.stringify(c.slots || {}), 'c' + (c.cantrips == null ? '-' : c.cantrips)].join(' ') : 'none';
const cases = [
  // 파이터 10 + 위저드 헌신(2)·기본 주문 시전(4): 지능·비전·숙련, 캔트립 2, 1~3랭크 1개씩(4·6·8레벨)
  ['fighter-10', { 2: 'Wizard Dedication', 4: 'Basic Wizard Spellcasting' }, null, S => ent(S.casting[0]), 'archetype wizard int arcane r1 {"1":1,"2":1,"3":1} c2'],
  // 폭 넓히기(8): 가장 높은 두 랭크를 뺀 1랭크에 +1
  ['fighter-10', { 2: 'Wizard Dedication', 4: 'Basic Wizard Spellcasting', 8: 'Arcane Breadth' }, null, S => ent(S.casting[0]), 'archetype wizard int arcane r1 {"1":2,"2":1,"3":1} c2'],
  // 헌신만: 캔트립 2, 슬롯 없음
  ['fighter-10', { 2: 'Cleric Dedication' }, null, S => ent(S.casting[0]), 'archetype cleric wis divine r1 {} c2'],
  // 20레벨: 전문가(12)·달인(18) 주문 시전 → 달인, 8랭크까지
  ['fighter-20', { 2: 'Druid Dedication', 4: 'Basic Druid Spellcasting', 12: 'Expert Druid Spellcasting', 18: 'Master Druid Spellcasting' }, null, S => ent(S.casting[0]), 'archetype druid wis primal r3 {"1":1,"2":1,"3":1,"4":1,"5":1,"6":1,"7":1,"8":1} c2'],
  // 시전자 클래스 + 다른 헌신: 항목 둘, 숙련은 높은 쪽을 따른다
  ['wizard-10', { 2: 'Cleric Dedication', 4: 'Basic Cleric Spellcasting' }, null, S => S.casting.map(ent).join(' | '), 'class wizard int arcane r2 {"1":4,"2":4,"3":4,"4":4,"5":4} c6 | archetype cleric wis divine r2 {"1":1,"2":1,"3":1} c2'],
  // 챔피언: 집중 주문은 매력·신성 (클래스 핵심 능력치가 아니다)
  ['champion-10', null, null, S => ent(S.casting[0]), 'focus champion cha divine r2 {} c-'],
  // 19레벨 특성이 주는 헌신 주문
  ['champion-20', null, null, S => S.grantedFocus.map(x => x.slug).join(','), 'heros-defiance'],
  // 선천 주문: 재주 본문이 주는 주문·횟수·랭크 (Arcane Sense: 탐지 마법 자유 시전 / Bark and Tendril: 2랭크 둘, 하루 1회씩)
  ['fighter-10', { a1: 'Arcane Sense', a9: 'Bark and Tendril' }, null, S => S.grantedInnate.map(x => [x.slug, x.uses, x.rank || '-', x.tradition || '-'].join(':')).join(' '), 'detect-magic:at-will:1:arcane entangling-flora:1/day:2:primal oaken-resilience:1/day:2:primal'],
  // 비전 감지는 주문학 달인이면 3랭크, 전설이면 4랭크로 고양된다 (Player Core 「Arcane Sense」)
  ['fighter-10', { a1: 'Arcane Sense' }, { $increases: { 3: 'arcana', 5: 'arcana', 7: 'arcana' } }, S => S.grantedInnate.filter(x => x.source === 'arcane-sense').map(x => x.slug + ':' + x.rank).join(), 'detect-magic:3'],
  ['fighter-15', { a1: 'Arcane Sense' }, { $increases: { 3: 'arcana', 5: 'arcana', 7: 'arcana', 15: 'arcana' } }, S => S.grantedInnate.filter(x => x.source === 'arcane-sense').map(x => x.slug + ':' + x.rank).join(), 'detect-magic:4'],
  // 선천 주문 DC는 매력·최소 숙련: 10 + 레벨 10 + 숙련 2 + 매력 0
  ['fighter-10', { a9: 'Bark and Tendril' }, null, S => { const c = S.casting.find(x => x.source === 'innate'); return c ? [c.ability, 'r' + c.rank, c.dc].join(' ') : 'none'; }, 'cha r1 22'],
  // 고르는 선천 주문: 본문 목록에서(초월적 간구 = 축복/베인, 1랭크 신성, 하루 1회) — 고르기 전에는 없다
  ['fighter-10', { a5: 'Extraplanar Supplication' }, null, S => S.grantedInnate.length + ' ' + S.choices.filter(c => c.item === 'extraplanar-supplication').map(c => (C.optionsFor(S, c.index) || []).map(o => o.slug || o.label).join('/')).join(), '0 bless/bane'],
  ['fighter-10', { a5: 'Extraplanar Supplication' }, { 'extraplanar-supplication': { innateSpell: 'Compendium.pf2e.spells-srd.Item.7ZinJNzxq0XF0oMx' } }, S => S.grantedInnate.map(x => [x.slug, x.uses, x.rank, x.tradition].join(':')).join(' '), 'bane:1/day:1:divine'],
  // 주문 목록에서 조건으로(진화한 주문뿔 = 흔한 1랭크·2랭크 비전 주문 하나씩): 후보는 전부 그 랭크의 흔한 비전 주문이고 캔트립·집중 주문이 섞이지 않는다
  ['fighter-10', { a9: 'Evolved Spellhorn' }, null, S => S.choices.filter(c => c.item === 'evolved-spellhorn').map((c, i) => { const o = C.optionsFor(S, c.index) || []; return o.length > 10 && o.every(x => x.level === i + 1) ? 'ok' : 'bad' + o.length; }).join(' '), 'ok ok'],
  // 선천 주문이 없으면 선천 항목도 없다
  ['fighter-10', null, null, S => String(S.grantedInnate.length) + '/' + S.casting.filter(x => x.source === 'innate').length, '0/0'],
  // 시전자가 아닌 클래스에 헌신이 없으면 항목 없음
  ['fighter-10', null, null, S => String(S.casting.length), '0'],
];
let ok2 = 0; const bad2 = [];
for (const [id, swap, ch, f, exp] of cases) { let got; try { got = f(sheetOf(id, swap, ch)); } catch (e) { got = 'ERR ' + e.message; } if (got === exp) ok2++; else bad2.push(`${id} ${JSON.stringify(swap || {})}: 기대 ${exp} · 실제 ${got}`); }
console.log(`주문 시전 헌신·집중 주문 항목: ${ok2}/${cases.length}`); bad2.forEach(x => console.log('  ✘', x));
process.exit(bad.length || bad2.length ? 1 : 0);
