// 앞으로 오를 레벨의 능력치 증강과 기술 증가 계획: 지금 수치는 그대로, 저장하고 다시 열어도 남고, 그 레벨이 되면 적용되고, 내리면 계획으로 돌아가는가.
//   node tools/level_plan_test.mjs [너비] ; SHOTS=폴더
import { launch, openPage } from './oracle/lib.mjs'; import assert from 'node:assert/strict';
const width = +(process.argv[2] || 1280), mobile = width <= 900, SH = process.env.SHOTS, b = await launch(); let bad = 0;
try {
  const { p, log } = await openPage(b); await p.setViewport({ width, height: mobile ? 780 : 860, isMobile: mobile, hasTouch: mobile });
  await p.waitForFunction(() => typeof catalogsReady === 'function' && catalogsReady() && _loadComplete, { timeout: 60000 });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const level = n => p.evaluate(n => { const e = document.getElementById('f-level'); e.value = n; e.dispatchEvent(new Event('input')); }, n);
  await p.evaluate(() => { try { selectMode('player'); } catch (e) {} state.selectedClass = PF2eClass.getClassLegacy('fighter'); applyClassDefaults && applyClassDefaults(state.selectedClass); state.growth[1] = { skillTraining: ['stealth', 'arcana'] }; state.boosts.lv1 = ['str', 'dex', 'con', 'wis']; onLevelChange(); });
  const now = () => p.evaluate(() => ({ st: getSkillRank('stealth'), str: calcMod('str').mod, int: calcMod('int').mod }));
  const pick = (id, lv) => p.evaluate((id, lv) => { growthPickSkillIncrease(lv); const r = [...document.querySelectorAll('#modal-options .skrow')][SKILLS.findIndex(s => s.id === id)]; const dis = r.classList.contains('disabled'); if (!dis) r.click(); return dis; }, id, lv);
  // 계획 버튼은 지난 레벨 버튼과 같은 부품이고, 고르면 채워진다
  const row = (lv, k) => p.evaluate((lv, k) => { const r = document.querySelector(`#future-plan section[data-level="${lv}"] .growth-gear[onclick^="${k === 'boosts' ? 'openBoostModal' : 'growthPickSkillIncrease'}"]`), v = state.plannedFeats[lv]?.[k]; return r.classList.contains('filled') === !!v?.length && (v ? [].concat(v).join() : '미선택'); }, lv, k);
  const base = await now(); assert.equal(base.st, 2);
  // 기술 증가: 3레벨 전문가 → 5레벨은 관문 때문에 못 올림 → 7레벨 달인
  assert.equal(await pick('stealth', 3), false); assert.equal(await pick('stealth', 5), true, '5레벨에 달인은 안 됨'); assert.equal(await pick('stealth', 7), false); assert.equal(await pick('society', 5), true, '미숙련은 안 됨'); assert.equal(await pick('arcana', 5), false);
  await wait(100); if (SH) await p.screenshot({ path: `${SH}/${width}-plan-skill.png` });
  assert.match(await row(3, 'skillIncrease'), /stealth/); assert.match(await row(7, 'skillIncrease'), /stealth/);
  // 증강: 네 개까지만
  await p.evaluate(() => { closeModal(); openBoostModal(5); }); for (let i = 0; i < 5; i++) await p.evaluate(i => document.querySelectorAll('#modal-options .boost-free-item')[i].click(), i);
  await wait(100); if (SH) await p.screenshot({ path: `${SH}/${width}-plan-boost.png` });
  assert.equal(await p.evaluate(() => state.plannedFeats[5].boosts.join()), 'str,dex,con,int'); await p.evaluate(() => closeModal());
  assert.deepEqual(await now(), base, '지금 수치가 바뀜'); assert.ok(await p.evaluate(() => !Object.keys(state.growth).some(l => l > 1 && state.growth[l].skillIncrease) && !state.boosts.lv5.length));
  if (SH) { await p.evaluate(m => { if (m) switchTab('growth'); document.getElementById('future-plan').scrollIntoView(); }, mobile).catch(() => {}); await wait(200); await p.screenshot({ path: `${SH}/${width}-plan-list.png` }); }
  const shape = await p.evaluate(() => { const f = e => { const c = getComputedStyle(e), n = getComputedStyle(e.querySelector('.growth-gear-circle')); return [e.offsetHeight, c.backgroundColor, c.fontSize, n.width, n.height, n.borderRadius].join(); }; return ['#growth-plan', '#future-plan'].map(h => f(document.querySelector(h + ' .growth-gear[onclick^="openBoostModal"].filled'))); }); assert.equal(shape[0], shape[1], '모양이 다름');
  // 저장했다가 다시 열기
  await p.evaluate(() => { const d = JSON.parse(JSON.stringify(collectData())); loadData(d); }); await wait(300);
  assert.deepEqual(await now(), base); assert.match(await row(7, 'skillIncrease'), /stealth/);
  // 레벨이 오르면 적용, 내리면 계획으로
  await level(5); let n = await now(); assert.equal(n.st, 4); assert.equal(n.int, base.int + 1); assert.equal(n.str, base.str + 1); assert.equal(await p.evaluate(() => getSkillRank('arcana')), 4);
  await level(7); assert.equal((await now()).st, 6);
  await level(1); assert.deepEqual(await now(), base, '내리면 원래대로'); assert.match(await row(7, 'skillIncrease'), /stealth/); assert.match(await row(5, 'boosts'), /int/);
  // 다른 곳에서 레벨만 오른 저장을 열어도 적용
  await p.evaluate(() => { const d = JSON.parse(JSON.stringify(collectData())); d.fields.level = '7'; loadData(d); }); await wait(300); n = await now(); assert.equal(n.st, 6); assert.equal(n.int, base.int + 1);
  // 계획 지우기
  await level(1); await p.evaluate(() => DesktopSheet.clearPlan(7, 'skillIncrease')); assert.equal(await row(7, 'skillIncrease'), '미선택'); await level(7); assert.equal((await now()).st, 4);
  const err = (log || []).filter(x => /pageerror|Uncaught/i.test(String(x))); assert.deepEqual(err, []);
  console.log('  ok ', width, '계획 저장, 지금 수치 그대로, 레벨이 되면 적용, 내리면 계획으로');
} catch (e) { bad = 1; console.log('실패', width, e.message.slice(0, 400), (e.stack.match(/level_plan_test.mjs:\d+/) || [''])[0]); }
finally { await Promise.race([b.close(), new Promise(r => setTimeout(r, 5000))]); b.process()?.kill('SIGKILL'); }
process.exit(bad);
