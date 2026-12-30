// 몬스터 도감 폰 화면: 목록과 몬스터를 하나씩 보이고, 단추와 뒤로 가기로 보던 자리에 돌아온다.
import assert from 'node:assert/strict'; import { launch } from './oracle/lib.mjs';
const B = 'http://localhost:' + (process.env.PF_PORT || 8899) + '/Bestiary.html', w = n => new Promise(r => setTimeout(r, n)), b = await launch(), errs = [];
try {
  const p = await b.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  const ready = () => p.waitForFunction(() => document.querySelectorAll('.bx-item').length > 5 && document.getElementById('bx-loading').style.display === 'none', { timeout: 60000 });
  const see = () => p.evaluate(() => [!!document.getElementById('bx-side').offsetWidth, !!document.getElementById('bx-panel').offsetWidth]), top = () => p.$eval('#bx-side', e => Math.round(e.scrollTop));
  await p.goto(B); await ready(); assert.deepEqual(await see(), [true, false]);
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '_list.png' });
  const n = await p.$$eval('.bx-item', l => l.length); await p.$eval('#bx-side', e => { e.scrollTop = e.scrollHeight; }); await p.waitForFunction(n => document.querySelectorAll('.bx-item').length > n, {}, n);   // 내려가면 이어 붙는다
  await p.$eval('#bx-side', e => { e.scrollTop = 4000; }); await w(100); const at = await top();
  const pick = async () => { await p.evaluate(() => [...document.querySelectorAll('.bx-item')].find(e => e.getBoundingClientRect().top > 200).click()); await p.waitForSelector('#bx-sb .bx-adj', { timeout: 10000 }); };
  await pick(); assert.deepEqual(await see(), [false, true]); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '_mon.png' });
  await p.tap('.bx-adj .bx-chip:nth-child(2)'); await p.tap('#bx-back'); await w(300); assert.deepEqual(await see(), [true, false]); assert.equal(await top(), at);
  await pick(); await p.goBack(); await w(300); assert.deepEqual(await see(), [true, false]); assert.equal(await top(), at);
  const id = await p.$eval('.bx-item', e => e.dataset.id); const q = await b.newPage(); q.on('pageerror', e => errs.push(e.message)); await q.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await q.goto(B + '#' + id); await q.waitForSelector('#bx-sb .bx-adj', { visible: true, timeout: 60000 }); await q.tap('#bx-back'); await w(200);   // 주소로 바로 연 경우
  assert.ok(await q.evaluate(() => !!document.getElementById('bx-side').offsetWidth && !location.hash));
  await q.setViewport({ width: 1200, height: 800 }); await w(300); assert.ok(await q.evaluate(() => !!document.getElementById('bx-side').offsetWidth && !!document.getElementById('bx-panel').offsetWidth && !document.getElementById('bx-back').offsetWidth));
  assert.deepEqual(errs, []); console.log('도감 폰: 목록, 몬스터, 뒤로 가기, 보던 자리, PC 두 칸 통과');
} finally { await b.close(); }
process.exit();
