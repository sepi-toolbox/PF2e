// 로컬 개발판에서 node tools/dedication_test.mjs
// 둘째 헌신 재주: 이미 가진 헌신의 원형 재주가 둘 이상일 때에만 고를 수 있다.
// (전에는 원형 재주를 한글 클래스 이름으로 찾았는데 자료의 선행 조건은 영어라, 헌신을 하나 가지면 다른 헌신을 끝내 고를 수 없었다)
import { launch, PORT, HERE } from './oracle/lib.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const golden = n => JSON.parse(fs.readFileSync(path.join(HERE, 'golden', n + '.json'))).save;
const w = n => new Promise(r => setTimeout(r, n));
const b = await launch();
let ok = 0;
const t = (name, fn) => { fn(); ok++; console.log('  통과 ' + name); };
try {
  const p = await b.newPage(), errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.setViewport({ width: 1360, height: 800 });
  await p.goto('http://localhost:' + PORT + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof selectMode === 'function' && typeof catalogsReady === 'function', { timeout: 60000 });
  await p.evaluate(() => selectMode('player'));
  await p.waitForFunction(() => { try { return catalogsReady() && _loadComplete; } catch (e) { return false; } }, { timeout: 90000 });
  await p.evaluate(g => { _resetSheetForSwitch(); loadData(g); recalcAll(); }, golden('fighter-10'));
  await w(600);
  const r = await p.evaluate(() => {
    const can = id => canTakeDedication(getFeat(id));
    const add = (id, lv) => { const x = getFeat(id); state.feats.class.push({ id, name: x.name_ko + ' (' + x.name_en + ')', level: lv }); };
    const out = { own: can('fighter-dedication'), first: can('rogue-dedication') };
    add('wizard-dedication', 2); out.afterDed = can('rogue-dedication');
    add('basic-wizard-spellcasting', 4); out.afterOne = can('rogue-dedication');
    add('expert-wizard-spellcasting', 12); out.afterChain = can('rogue-dedication');   // 선행 조건이 헌신이 아니라 원형 재주인 재주도 센다
    // 헌신이 든 칸을 다시 열어 다른 헌신으로 바꾸는 경우: 그 칸의 헌신은 세지 않는다
    state.feats.class = state.feats.class.filter(f => !['basic-wizard-spellcasting', 'expert-wizard-spellcasting'].includes(f.id));
    (state.growth[2] ||= {}).classFeat = 'wizard-dedication';
    growthPendingLevel = 2; growthPendingKey = 'classFeat'; modalType = 'feat';
    out.swap = can('rogue-dedication');
    growthPendingLevel = null; growthPendingKey = null; modalType = null;
    return out;
  });
  t('자기 클래스의 헌신은 고를 수 없다', () => assert.equal(r.own, false));
  t('첫 헌신은 고를 수 있다', () => assert.equal(r.first, true));
  t('헌신만 있으면 다른 헌신을 고를 수 없다', () => assert.equal(r.afterDed, false));
  t('원형 재주가 하나면 아직 고를 수 없다', () => assert.equal(r.afterOne, false));
  t('원형 재주가 둘이면 다른 헌신을 고를 수 있다', () => assert.equal(r.afterChain, true));
  t('헌신이 든 칸에서는 다른 헌신으로 바꿀 수 있다', () => assert.equal(r.swap, true));
  assert.deepEqual(errors, []);
} finally { await Promise.race([b.close(), new Promise(r => setTimeout(r, 3000))]); }
console.log(`헌신 재주 ${ok}개 통과`); process.exit(0);
