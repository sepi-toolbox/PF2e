// 아이템의 충전과 하루 횟수, 아래에 붙는 룬과 주문, 완드·두루마리·빈 지팡이의 주문 고르기.  node tools/gear_uses_test.mjs [너비] ; SHOTS=폴더
import { launch, openPage } from './oracle/lib.mjs'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const SH = process.env.SHOTS; if (SH) fs.mkdirSync(SH, { recursive: true });
const b = await launch(), wait = ms => new Promise(r => setTimeout(r, ms)), width = +(process.argv[2] || 1280), mobile = width < 901;
try {
  const { p } = await openPage(b), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { errs.push('알림: ' + d.message()); d.accept(); });
  await p.setViewport({ width, height: 844, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: SH ? 2 : 1 });
  await p.waitForFunction(() => typeof catalogsReady === 'function' && catalogsReady() && _loadComplete, { timeout: 60000 });
  const shot = async n => { if (SH) await p.screenshot({ path: `${SH}/${width}-${n}.png` }); }, ev = (f, ...a) => p.evaluate(f, ...a);
  await ev(() => { try { selectMode('player'); } catch (e) {} state.selectedClass = PF2eClass.getClassLegacy('wizard'); applyClassDefaults(state.selectedClass); document.getElementById('f-level').value = 5; onLevelChange(); _ensureEquipData && _ensureEquipData(); });
  await wait(300);
  // 창에서 실제로 골라 획득한다
  const give = async (slug, open = 'openEquipBrowse()') => {
    await ev(o => { closeModal(); (0, eval)(o); }, open); await p.waitForFunction(s => document.querySelector(`#modal-options [data-gear="${s}"]`), { timeout: 9000 }, slug);
    await ev(s => document.querySelector(`#modal-options [data-gear="${s}"]`).click(), slug); await wait(60); await ev(() => equipBrowseGive()); await wait(150);
  };
  const pickOpen = () => ev(() => !document.getElementById('modal-overlay').classList.contains('hidden') && modalType === 'desktop-spell');
  const choose = async (id, rank) => { await ev(id => document.querySelector(`#modal-options [data-id="${id}"] .ps-option`).click(), id); await wait(60); if (rank) await ev(r => [...document.querySelectorAll('.ps-ranks button')].find(b => b.textContent === r).click(), String(rank)); await ev(() => document.querySelector('#modal-overlay .picker-apply').click()); await wait(150); };
  const idx = n => ev(n => state.equip.findIndex(e => e.name === n), n);
  const sub = sel => ev(sel => [...document.querySelectorAll(sel + ' .sub-r')].map(r => r.innerText.replace(/\s+/g, ' ').trim()), sel);

  // 룬: 이름 옆 대신 아래 줄
  await give('longsword'); await ev(() => { for (const r of ['flaming', 'weapon-potency-1', 'striking']) engraveRune(0, getRuneCatalog().find(c => c.id === r)); switchTab('weapons'); });
  let rows = await sub('#weapons-list .weapon-card:first-child'); assert.equal(rows.length, 4, rows); assert.match(rows[0], /위력.*2레벨$/); assert.equal(rows[3], '룬 추가');
  assert.ok(!(await ev(() => document.querySelector('#weapons-list .weapon-card-name').textContent)).includes('['));
  // 갑옷 룬
  await ev(() => closeModal()); await give('chain-mail', 'openArmorBrowse()');
  await ev(() => engraveRune(state.equip.findIndex(e => e._type === 'armor'), getRuneCatalog().find(c => c.id === 'armor-potency-1'))); rows = await sub('#armor-card'); assert.equal(rows.length, 2); 
  // 지팡이: 목록과 충전
  await give('staff-of-fire-greater'); assert.equal(await pickOpen(), false);
  rows = await sub('#weapons-list .weapon-card:nth-child(2)'); assert.deepEqual(rows.map(r => r.replace(/^.*? (?=\S*(캔트립|랭크)$)/, '')).length, 5, rows); assert.ok(rows.some(r => /1, 2랭크$/.test(r)), rows);
  await ev(() => { switchTab('weapons'); document.querySelectorAll('#weapons-list .weapon-card-name')[1].click(); }); await wait(100);
  const bar = () => ev(() => [...document.querySelectorAll('#modal-overlay .use-btn, .equip-inline-detail .use-btn')].map(b => b.textContent + (b.classList.contains('off') ? '-' : '')));
  const tap = n => ev(n => document.querySelectorAll('#modal-overlay .use-btn, .equip-inline-detail .use-btn')[n].click(), n);
  assert.deepEqual(await bar(), ['충전 3/3']); await tap(0); assert.deepEqual(await bar(), ['충전 2/3']); await shot('1지팡이');
  const txt = await ev(() => document.getElementById('modal-overlay').innerText); assert.ok(!txt.includes('@link'), '링크 글자'); assert.match(txt, /8레벨/); assert.match(txt, /불의 지팡이 \(중급\)/); assert.match(txt, /3랭크/);
  await tap(0); await tap(0); assert.deepEqual(await bar(), ['충전 0/3-']); await tap(0); assert.deepEqual(await bar(), ['충전 3/3']); await tap(0);
  await ev(() => { closeModal(); document.querySelector('#weapons-list').scrollIntoView(); }); await wait(150); await shot('2무기');
  // 주문 줄을 누르면 주문 설명
  await ev(() => document.querySelectorAll('#weapons-list .weapon-card')[1].querySelectorAll('.sub-r')[1].click()); assert.match(await ev(() => document.getElementById('modal-title').textContent), /주문/); await ev(() => closeModal());

  // 마법 완드: 획득하면 이어서 고르기, 취소하면 "주문 고르기"
  await give('magic-wand-3rd-rank-spell'); assert.ok(await pickOpen(), '이어서 열림'); assert.ok(await ev(() => [...document.querySelectorAll('#modal-options .ps-level')].every(e => /^[123]랭크$/.test(e.textContent)))); await shot('3고르기');
  await ev(() => closeModal()); await ev(() => switchTab('equip')); const wand = await ev(() => state.equip.length - 1), card = `#equip-list .equip-card:has([data-use-tag="e${wand}"])`;
  assert.deepEqual(await sub(card), ['주문 고르기']); await ev(c => document.querySelector(c + ' .sub-r').click(), card); await wait(100); await choose('fireball'); rows = await sub(card); assert.match(rows[0], /3랭크$/);
  await ev(c => document.querySelector(c + ' .sub-r').click(), card); await wait(100); assert.equal(await ev(() => document.querySelector('#modal-options .ps-choice').dataset.id), 'fireball'); await choose('haste'); assert.notEqual((await sub(card))[0], rows[0]); await choose2();
  async function choose2() { await ev(c => document.querySelector(c + ' .sub-r').click(), card); await wait(100); await ev(() => document.querySelector('.ps-clear').click()); await wait(100); assert.deepEqual(await sub(card), ['주문 고르기']); await ev(c => document.querySelector(c + ' .sub-r').click(), card); await wait(100); await choose('fireball'); }
  await ev(c => document.querySelector(c + ' .equip-card-main').click(), card); assert.deepEqual(await bar(), ['하루 1회', '과충전']); await tap(0); await tap(1); assert.deepEqual(await bar(), ['하루 1회-', '과충전-']); await tap(1); assert.deepEqual(await bar(), ['하루 1회-', '과충전']); await tap(1);
  assert.equal(await ev(w => document.querySelector(`[data-use-tag="e${w}"]`).textContent, wand), '남은 횟수 0/1'); assert.ok(!/\d레벨/.test(await ev(() => [...document.querySelectorAll('.equip-card-sub')].map(e => e.textContent).join()))); 
  await give('scroll-of-3rd-rank-spell'); assert.ok(await pickOpen()); await choose('haste'); await give('wand-of-shardstorm-3rd-rank-spell'); assert.equal(await pickOpen(), false); await give('bloodline-robe').catch(() => {}); await ev(() => closeModal());
  await ev(c => { switchTab('equip'); document.querySelector(c + ' .equip-card-main').click(); }, card); await wait(100); await ev(c => document.querySelector(c).scrollIntoView({ block: 'center' }), card); await shot('4장비');

  // 빈 지팡이
  await give('blank-staff'); assert.ok(await pickOpen()); await choose('fireball', 4); const bs = await ev(() => state.equip.length - 1); const bc = `#weapons-list .weapon-card:has([onclick*="'e${bs}'"])`; await ev(() => switchTab('weapons'));
  rows = await sub(bc); assert.match(rows[1], /4랭크$/); assert.equal(rows[2], '주문 추가'); await ev(c => [...document.querySelectorAll(c + ' .sub-r')].at(-1).click(), bc); await wait(100);
  await ev(() => [...document.querySelectorAll('.ps-filter')].find(b => b.textContent === '캔트립').click()); await wait(50); const can = await ev(() => document.querySelector('#modal-options .ps-choice').dataset.id); await choose(can);
  rows = await sub(bc); assert.equal(rows.length, 4); assert.match(rows[1], /캔트립$/); await ev(c => document.querySelector(c).scrollIntoView({ block: 'center' }), bc); await wait(100); await shot('5빈지팡이');
  assert.equal(await ev(i => GearUses.tracks(state.equip[i]).map(t => t.label + t.max).join(), bs), '충전3');
  assert.ok(await ev(i => PFBridge.strikeFor(state.weapons.find(w => w._fromEquip === i))?.mod > 0, bs), '명중 계산');

  assert.equal(await ev(() => GearUses.tracks({ name: '불의 지팡이 (중급)', qty: 1 }).length + ',' + GearUses.spells({ name: '불의 지팡이 (중급)', qty: 1 }).list.length), '1,4', '이름만 있는 옛 저장본');
  // 저장했다 불러오기, 수납함, 휴식
  const before = await ev(() => JSON.stringify(state.equip.map(e => [e.name, e._used, e._spells])));
  assert.equal(await ev(() => JSON.stringify(collectData().equip.map(e => [e.name, e._used, e._spells]))), before);
  await ev(w => { state.containers = [{ name: '배낭', items: [] }]; moveToContainer(w, 0); switchTab('equip'); }, wand); assert.equal((await sub('#container-list')).length, 1); await ev(() => document.querySelector('#container-list .equip-card-main').click()); assert.deepEqual(await ev(() => [...document.querySelectorAll('#container-list .use-btn')].map(b => b.innerText.trim() + (b.classList.contains('off') ? '-' : ''))), ['하루 1회-', '과충전-']); await ev(() => document.querySelector('#container-list .equip-card-main').click());
  await ev(() => { openRestModal(); }); assert.ok(await ev(() => document.getElementById('rest-items').checked)); await ev(() => applyRest());
  assert.ok(await ev(() => [...state.equip, ...state.containers[0].items].every(e => Object.values(e._used || {}).every(v => !v))));

  assert.deepEqual(errs, []); console.log('ok', width);
} catch (e) { console.log('실패', width, e.stack.split('\n').slice(0, 6).join('\n')); process.exitCode = 1; } finally { await Promise.race([b.close(), wait(4000)]); b.process()?.kill('SIGKILL'); }
process.exit();
