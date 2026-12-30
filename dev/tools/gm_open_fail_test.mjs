// GM 시트 관리에서 플레이어의 저장본을 받지 못하면 ‘캐릭터를 불러오지 못했습니다’ 창이 로딩 화면 위에 보여야 한다.
// (가려지면 로딩 화면만 끝없이 보이고 ‘다시 시도’를 누를 수 없다.) 사용: sh tools/test_all.sh gm_open_fail
import { assert, launch, sleep, golden, seed, openSheet, test, finish } from './sheet_sync_lib.mjs';
const hero = golden('bard-05');
seed('sessions/S1', { gmUid: 'GM', joinCode: 'ABCDEF', name: '시험 세션', players: { P1: { displayName: '플레이어', slotId: 'slot1' } } });
seed('users/P1/characters/slot1', { data: '{깨진 저장본', name: '', sessionId: 'S1' });
setTimeout(() => { console.log('시간 초과'); process.exitCode = 1; finish(bs); }, 100000).unref();
const bs = [await launch()];
const top = page => page.evaluate(() => { const b = document.querySelector('#sync-block:not(.hidden) .pf-button'); if (!b) return '창 없음'; const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e === b ? '보임' : '가려짐: ' + (e && (e.id || e.className)); });
try {
  for (const [name, vp] of [['PC', undefined], ['폰', { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }]]) {
    await test(name + ': 저장본을 받지 못하면 다시 시도 단추가 로딩 화면 위에 보인다', async () => {
      seed('users/P1/characters/slot1', { data: '{깨진 저장본', name: '', sessionId: 'S1' });
      const page = await bs[0].newPage(); await page.close();
      openSheet(bs[0], { uid: 'GM', displayName: 'GM', email: 'g@test' }, '?gmsession=S1', vp).catch(() => {});
      let GM; for (let i = 0; i < 60 && !GM; i++) { await sleep(500); for (const p of await bs[0].pages()) if (/gmsession/.test(p.url()) && await p.evaluate(() => !!document.querySelector('#sync-block:not(.hidden)')).catch(() => false)) GM = p; }
      assert.ok(GM, '불러오지 못했다는 창이 뜨지 않음');
      assert.equal(await top(GM), '보임');
      // 저장본이 돌아오면 다시 시도로 열린다
      seed('users/P1/characters/slot1', { data: JSON.stringify(hero), name: '', sessionId: 'S1' });
      await GM.click('#sync-block .pf-button');
      await GM.waitForFunction(() => CharSync.isOpen() && getComputedStyle(document.getElementById('boot-loading')).display === 'none' && !document.querySelector('#sync-block:not(.hidden)'), { timeout: 30000 });
      await GM.close();
    });
  }
} finally { await finish(bs); }
