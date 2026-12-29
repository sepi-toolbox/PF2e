// 로딩 화면 구분: 처음 열 때는 전체 화면이 자료가 준비될 때까지 끊기지 않고 덮고, 캐릭터 칸을 바꾸는 일은 미니 주사위만 쓰는가.  node tools/boot_loading_test.mjs [너비]
import { launch, openPage } from './oracle/lib.mjs'; import assert from 'node:assert/strict';
const width = +(process.argv[2] || 1280), SH = process.env.SHOTS, b = await launch(); let bad = 0;
try {
  const { p, log } = await openPage(b); await p.setViewport({ width, height: 800, isMobile: width <= 900, hasTouch: width <= 900 });
  await p.evaluateOnNewDocument(() => { window.__t = []; const look = () => { const e = document.getElementById('boot-loading'); if (e && document.getElementById('boot-loading-msg')) { const h = document.elementFromPoint(innerWidth / 2, innerHeight / 3); let r = false, l = false; try { r = catalogsReady(); l = _loadComplete; } catch (x) {} __t.push([!e.classList.contains('hidden') && !!h && !!h.closest('#boot-loading'), r && l]); } requestAnimationFrame(look); }; requestAnimationFrame(look); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.getElementById('boot-loading').classList.contains('hidden'), { timeout: 30000 });
  const t = await p.evaluate(() => __t), end = t.findIndex(x => !x[0]); console.log('  프레임', t.length, '덮인 것', t.filter(x => x[0]).length); assert.ok(t.length > 5 && t[0][0], '처음부터 덮지 않음'); assert.ok(end < 0 || t[end][1], '준비 전에 걷힘'); assert.ok(end < 0 || t.slice(end).every(x => !x[0]), '다시 덮음');
  assert.ok(await p.evaluate(() => !document.getElementById('mode-select').classList.contains('hidden')), '모드 고르는 화면');
  // 까닭이 여럿이면 다 풀려야 걷힌다, 미니 주사위는 화면을 덮지 않는다
  const r = await p.evaluate(() => { const on = id => !document.getElementById(id).classList.contains('hidden'), o = []; _showBootLoading('a'); _showBootLoading('b'); _hideBootLoading('a'); o.push(on('boot-loading')); _hideBootLoading('b'); o.push(on('boot-loading')); showMiniLoader(); o.push(on('mini-loader'), on('boot-loading')); hideMiniLoader(); o.push(on('mini-loader')); return o; }); assert.deepEqual(r, [true, false, true, false, false]);
  // 준비된 뒤 모드에 들어갈 때는 다시 덮지 않는다
  assert.ok(await p.evaluate(() => { selectMode('player'); return document.getElementById('boot-loading').classList.contains('hidden') && document.getElementById('mode-select').classList.contains('hidden'); }));
  if (SH) { await p.evaluate(() => _showBootLoading('a')); await p.screenshot({ path: `${SH}/${width}-boot.png` }); await p.evaluate(() => { _hideBootLoading('a'); showMiniLoader(); }); await p.screenshot({ path: `${SH}/${width}-mini.png` }); }
  assert.deepEqual(log.filter(x => /PAGEERR/.test(x)), []); console.log('  ok ', width);
} catch (e) { bad = 1; console.log('실패', width, e.message.slice(0, 300)); } finally { await Promise.race([b.close(), new Promise(r => setTimeout(r, 5000))]); b.process()?.kill('SIGKILL'); }
process.exit(bad);
