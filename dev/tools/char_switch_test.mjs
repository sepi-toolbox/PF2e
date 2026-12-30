// 로컬 개발판에서 node tools/char_switch_test.mjs
// 캐릭터를 바꿀 때 앞 캐릭터의 값이 남지 않는지 본다.
// 새 화면에서 B를 연 저장본과, A를 열어 A에만 있을 값을 채운 뒤 B로 바꾼 저장본이 같아야 한다. 빈 시트로 바꿀 때도 같다.
import { launch, PORT, HERE } from './oracle/lib.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const golden = n => JSON.parse(fs.readFileSync(path.join(HERE, 'golden', n + '.json'))).save;
const w = n => new Promise(r => setTimeout(r, n));
const flat = (o, at, out) => {
  if (o && typeof o === 'object') { for (const k of Object.keys(o)) flat(o[k], at ? at + '.' + k : k, out); if (!Object.keys(o).length) out[at] = Array.isArray(o) ? '[]' : '{}'; }
  else out[at] = o;
  return out;
};
const diff = (x, y) => {
  const a = flat(x, '', {}), b = flat(y, '', {}), out = [];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (JSON.stringify(a[k]) !== JSON.stringify(b[k]) && !/_uid$/.test(k)) out.push(k + ': ' + JSON.stringify(a[k]) + ' → ' + JSON.stringify(b[k]));
  return out;
};

const b = await launch();
try {
  const p = await b.newPage(), errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.on('dialog', d => d.accept());
  await p.setViewport({ width: 1360, height: 800 });
  await p.goto('http://localhost:' + PORT + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof selectMode === 'function' && typeof catalogsReady === 'function', { timeout: 60000 });
  await p.evaluate(() => selectMode('player'));
  await p.waitForFunction(() => catalogsReady() && _loadComplete, { timeout: 120000 });
  // 문서를 여는 길(_syncApply)과 같은 순서: 비우기 → 불러오기 → 다시 그리기 → 다시 계산
  const open = async s => { await p.evaluate(s => { _resetSheetForSwitch(); if (s) loadData(JSON.parse(JSON.stringify(s))); _rebuildAllUI(); recalcAll(); }, s); await w(200); };
  const snap = () => p.evaluate(() => JSON.parse(JSON.stringify(collectData())));
  const fill = () => p.evaluate(() => {
    Object.assign(state, {
      devotionSpell: 'lay-on-hands', championBlessing: 'blessed-armament', _deityWeapon: 'longsword', innateSpellsUsed: { 'x|1': 2 }, bonusSpellSlots: { 1: 1 },
      armorMaterial: { id: 'silver', grade: 'low' }, armorBulkOverride: 3, vision: 'darkvision', size: 'large', tempSkillTrained: 'arcana', shieldRaised: true,
      conditions: { '겁먹음': 2 }, extraSpeeds: { fly: 30 }
    });
    for (const [id, v] of [['prof-armor-heavy', '6'], ['prof-armor-medium', '6'], ['spell-tradition', 'divine'], ['spell-type', 'prepared'], ['fp-max', '3'], ['fp-cur', '2'], ['hp-temp', '6'], ['cur-gp', '6'], ['f-age', '30'], ['f-gender', '여성'], ['dying', '2'], ['wounded', '1']]) {
      const el = document.getElementById(id); if (el) el.value = v;
    }
    recalcAll();
  });
  const pairs = [['champion-10', null], ['champion-10', 'fighter-01'], ['sorcerer-10', 'fighter-01'], ['cleric-10', 'wizard-05'], ['wizard-10', 'barbarian-05'], ['druid-15', 'rogue-01']];
  const base = {};
  for (const [, B] of pairs) { if (B in base) continue; await open(null); if (B) await open(golden(B)); base[B] = await snap(); }
  for (const [A, B] of pairs) {
    await open(golden(A)); await fill();
    await open(B ? golden(B) : null);
    assert.deepEqual(diff(base[B], await snap()), [], A + ' 다음에 연 ' + (B || '빈 시트') + '에 앞 캐릭터의 값이 남음');
    assert.equal(await p.evaluate(() => state._deityWeapon || null), null, A + ' 다음에 연 ' + (B || '빈 시트') + '에 앞 캐릭터의 신격 무기가 남음');
  }
  assert.deepEqual(errors, []);
  console.log('캐릭터 전환 시험 통과: ' + pairs.length + '쌍');
} finally { await b.close(); }
