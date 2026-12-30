// 옛 저장본: 지금은 없어진 칸(전투 메모, 장비 메모, 언어 글상자, 옛 슬롯 모양)이 들어 있어도 끝까지 불러오고, 적어 둔 글을 잃지 않는다.
//   예전에는 없어진 칸에 값을 쓰려다 오류가 나서 그 뒤(체력, 숙련, 재주, 장비)가 통째로 안 불려 왔다.
// 사용: 이 폴더에서 정적 서버를 띄우고 node tools/legacy_save_test.mjs
import assert from 'node:assert/strict'; import fs from 'fs'; import path from 'path'; import { launch, openPage, HERE } from './oracle/lib.mjs';
const b = await launch(), { p, log } = await openPage(b); let ok = 0; const t = (n, f) => { f(); ok++; console.log('  통과', n); };
const base = JSON.parse(fs.readFileSync(path.join(HERE, 'golden', 'wizard-10.json'))).save;
const load = d => p.evaluate(d => { _resetSheetForSwitch(); loadData(structuredClone(d)); recalcAll(); return { save: JSON.parse(JSON.stringify(collectData())), notes: document.getElementById('f-notes').value }; }, d);
try {
  const clean = await load(base); log.length = 0;
  const old = structuredClone(base); Object.assign(old.fields, { notes: '내 메모', combatNotes: '횃불을 든다', equipNotes: '밧줄은 말에게', languages: '특성: 인간' });
  const r = await load(old);
  t('오류 없이 불러온다', () => assert.deepEqual(log, []));
  t('메모를 잃지 않는다', () => assert.equal(r.notes, '내 메모\n\n전투 메모: 횃불을 든다\n\n장비 메모: 밧줄은 말에게'));
  t('뒤의 자료까지 다 불러온다', () => { const a = structuredClone(r.save), c = structuredClone(clean.save); delete a.fields; delete c.fields; assert.deepEqual(a, c); });
  t('없어진 칸은 다시 저장하지 않는다', () => { for (const k of ['combatNotes', 'equipNotes', 'languages']) assert.ok(!(k in r.save.fields), k); });
  const again = await load(r.save), twice = await load(old);
  t('다시 열어도 글이 겹치지 않는다', () => { assert.equal(again.notes, r.notes); assert.equal(twice.notes, r.notes); });
  const nest = structuredClone(JSON.parse(fs.readFileSync(path.join(HERE, 'golden', 'fighter-05.json'))).save); nest.spellSlots = { 1: { max: { max: { max: '2' } }, checks: [true] } };
  const n = await load(nest); t('겹겹이 싸인 옛 슬롯 값도 읽는다', () => { assert.deepEqual(log, []); assert.ok(typeof n.save.spellSlots[1].max !== 'object'); });
} finally { await Promise.race([b.close(), new Promise(r => setTimeout(r, 3000))]); }
console.log(`옛 저장본 ${ok}개 통과`); process.exit(0);
