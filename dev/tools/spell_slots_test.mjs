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
process.exit(bad.length ? 1 : 0);
