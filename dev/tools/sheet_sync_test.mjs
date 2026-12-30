// 실제 시트(index.html) 둘을 창 없는 크롬으로 열어 GM ↔ 플레이어 연동을 본다.
//   Firebase 자리에 가짜 서버를 끼운다(지연·끊김을 화면마다 조절). 엔진 자체의 시험은 char_sync_test.mjs.
// 사용(dev 폴더에서): sh tools/oracle/serve.zsh 로 서빙한 뒤  node tools/sheet_sync_test.mjs
import { assert, launch, sleep, golden, docs, commits, writesLog, write, seed, charData, openSheet, act, setHp, setNotes, addItem, view, calm, test, passed, failed, finish } from './sheet_sync_lib.mjs';

// ───────────── 시험 자료 ─────────────
const P1 = 'users/P1/characters/slot1', P2 = 'users/P2/characters/slot1', SES = 'sessions/S1';
const fighter = golden('fighter-05'), cleric = golden('cleric-05');
fighter.fields.name = '발레로스'; cleric.fields.name = '키라';
seed(P1, { data: JSON.stringify(fighter), name: '이름 없음', sessionId: 'S1', updatedAt: { __ts: true } });   // 옛 판이 남긴 모양(rev 없음, 이름 칸 틀림)
seed(P2, { data: JSON.stringify(cleric), name: '이름 없음', sessionId: 'S1', updatedAt: { __ts: true } });
seed('users/GM/characters/slot1', { data: JSON.stringify(cleric), name: 'GM 자신의 캐릭터', updatedAt: { __ts: true } });
seed(SES, { gmUid: 'GM', joinCode: 'ABCDEF', name: '시험 세션', createdAt: { __ts: true },
  players: { P1: { displayName: '플레이어1', slotId: 'slot1' }, P2: { displayName: '플레이어2', slotId: 'slot1' } } });

// 기기 두 대처럼 크롬도 따로 띄운다(한 크롬의 뒷탭은 타이머가 멈춰 실제와 다르게 돈다)
const browser = await launch(), browser2 = await launch();
try {
  const PL = await openSheet(browser2, { uid: 'P1', displayName: '플레이어1', email: 'p1@test' }, '', { width: 390, height: 844, isMobile: true, hasTouch: true });
  const GM = await openSheet(browser, { uid: 'GM', displayName: 'GM', email: 'gm@test' }, '?gmsession=S1');
  await sleep(2500);

  await test('열기만 해서는 서버에 쓰지 않는다', async () => {
    assert.deepEqual(writesLog.filter(w => w.includes('/characters/')), []);
    const g = await view(GM), p = await view(PL);
    assert.equal(g.name, '발레로스'); assert.equal(p.name, '발레로스');
    assert.equal(g.cls, fighter.selectedClass); assert.ok(g.feats > 0);
    assert.equal(g.st.shared, true); assert.equal(p.st.shared, true);
  });
  await test('플레이어 쪽은 다른 기기에서 열어도 세션 화면으로 들어간다', async () => {
    assert.equal(await PL.page.evaluate(() => _sessionMode && !_isGM && !document.getElementById('session-bar') && [...document.querySelectorAll('#auth-area .menu-row')].map(e => e.querySelector('span').firstChild.textContent + '/' + !!e.querySelector('small')).join()), '세션 나가기/true');
    assert.equal(await GM.page.evaluate(() => document.getElementById('hdr-brand').textContent), '시험 세션 (GM)');
  });
  await test('GM이 고치면 플레이어에게, 플레이어가 고치면 GM에게 — 되받아 쓰지 않는다', async () => {
    const before = commits;
    await setHp(GM, 7);
    await calm([GM, PL]);
    assert.equal((await view(PL)).hp, '7');
    assert.equal(commits - before, 1);
    await setNotes(PL, '플레이어가 쓴 메모');
    await calm([GM, PL]);
    assert.equal((await view(GM)).notes, '플레이어가 쓴 메모');
    assert.equal(commits - before, 2);
    await sleep(1500);
    assert.equal(commits - before, 2, '주고받는 쓰기가 없어야 함');
    const f = docs.get(P1).fields;
    assert.equal(f.name, '발레로스'); assert.equal(f.sessionId, 'S1'); assert.equal(f.rev, 2);
  });
  await test('서버가 느릴 때 양쪽이 동시에 서로 다른 것을 고쳐도 둘 다 남는다', async () => {
    GM.net.latency = 900; PL.net.latency = 600;
    await Promise.all([setHp(GM, 3), addItem(PL, '열쇠 꾸러미')]);
    await sleep(700);
    await Promise.all([addItem(GM, 'GM이 준 반지'), setNotes(PL, '느린 서버에서 쓴 메모')]);
    await calm([GM, PL], 40000);
    GM.net.latency = 0; PL.net.latency = 0;
    const c = charData(P1), g = await view(GM), p = await view(PL);
    assert.equal(c.hp.cur, '3'); assert.equal(c.fields.notes, '느린 서버에서 쓴 메모');
    const names = c.equip.map(e => e.name);
    assert.ok(names.includes('열쇠 꾸러미') && names.includes('GM이 준 반지'), names.join(','));
    assert.equal(names.filter(n => n === '열쇠 꾸러미').length, 1);
    for (const v of [g, p]) { assert.equal(v.hp, '3'); assert.equal(v.notes, '느린 서버에서 쓴 메모'); assert.deepEqual(v.equip, names); }
  });
  await test('연결이 끊기면 화면을 붙잡고, 돌아오면 합친다', async () => {
    PL.net.online = false;
    await setNotes(PL, '끊긴 동안 쓴 메모');
    await setHp(GM, 11);
    await PL.page.waitForSelector('#sync-block:not(.hidden)', { timeout: 9000 });
    assert.match(await PL.page.$eval('#sync-block-title', n => n.textContent), /저장하는 중/);
    assert.equal(await PL.page.$eval('#app-layout', n => n.inert), true);
    PL.goOnline(); await PL.page.evaluate(() => CharSync.wake());
    await calm([GM, PL], 30000);
    assert.equal(await PL.page.$eval('#sync-block', n => n.classList.contains('hidden')), true);
    assert.equal(await PL.page.$eval('#app-layout', n => n.inert), false);
    const c = charData(P1);
    assert.equal(c.hp.cur, '11'); assert.equal(c.fields.notes, '끊긴 동안 쓴 메모');
    assert.equal((await view(PL)).hp, '11'); assert.equal((await view(GM)).notes, '끊긴 동안 쓴 메모');
  });
  await test('고르는 창이 열려 있으면 받은 변경을 미뤘다가 닫으면 올린다', async () => {
    await PL.page.evaluate(() => document.getElementById('modal-overlay').classList.remove('hidden'));
    await setHp(GM, 19);
    await sleep(2500);
    assert.equal((await view(PL)).hp, '11');
    assert.equal(await PL.page.$eval('#save-status', n => n.dataset.sync), 'incoming');
    await PL.page.evaluate(() => document.getElementById('modal-overlay').classList.add('hidden'));
    await calm([GM, PL]);
    assert.equal((await view(PL)).hp, '19');
  });
  await test('GM이 다른 플레이어로 넘어갈 때 저장을 마치고 넘어가며, 섞이지 않는다', async () => {
    await setHp(GM, 23);                                  // 저장 대기(0.5초) 중에 바로 전환
    await GM.page.evaluate(() => gmSwitchTab('P2'));
    await GM.page.waitForFunction(() => CharSync.isOpen() && collectData().fields.name === '키라', { timeout: 20000 });
    assert.equal(charData(P1).hp.cur, '23');
    await sleep(1500);
    assert.equal(charData(P2).fields.name, '키라');
    assert.equal(charData(P2).selectedClass, cleric.selectedClass);
    assert.equal(docs.get(P2).fields.rev, undefined, '열기만 한 문서는 쓰지 않는다');
    await setNotes(GM, 'GM이 키라에게');
    await calm([GM]);
    assert.equal(charData(P2).fields.notes, 'GM이 키라에게');
    assert.equal(charData(P1).fields.name, '발레로스');
    assert.equal(charData(P1).selectedClass, fighter.selectedClass);
    await GM.page.evaluate(() => gmSwitchTab('P1'));
    await GM.page.waitForFunction(() => CharSync.isOpen() && collectData().fields.name === '발레로스', { timeout: 20000 });
    assert.equal((await view(GM)).hp, '23');
  });
  await test('추방되면 플레이어는 개인 모드로 돌아가고 GM은 남은 플레이어로 넘어간다', async () => {
    write(P1, 'update', { sessionId: { __del: true } });
    write(SES, 'update', { 'players.P1': { __del: true } });
    await PL.page.waitForFunction(() => !_sessionMode && CharSync.isOpen(), { timeout: 20000 });
    await GM.page.waitForFunction(() => CharSync.isOpen() && collectData().fields.name === '키라', { timeout: 20000 });
    await sleep(1200);
    assert.equal((await view(PL)).st.shared, false);
    await setNotes(PL, '세션을 나온 뒤');
    await calm([PL]);
    assert.equal(charData(P1).fields.notes, '세션을 나온 뒤');
    assert.equal(docs.get(P1).fields.sessionId, undefined);
  });
  await test('GM이 보던 시트를 초기화하면 그 플레이어의 문서만 비고, 세션 연결과 GM 자신의 캐릭터는 그대로다', async () => {
    await setNotes(GM, '초기화 직전에 쓴 메모');            // 밀린 저장이 지운 문서를 되살리면 안 된다
    await Promise.all([GM.page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 20000 }), GM.page.evaluate(() => { executeReset(); })]);
    await GM.page.waitForFunction(() => { try { return catalogsReady() && CharSync.isOpen(); } catch (e) { return false; } }, { timeout: 40000 });
    await sleep(1500);
    const f = docs.get(P2).fields;
    assert.equal(f.data, undefined); assert.equal(f.sessionId, 'S1');
    assert.equal((await view(GM)).name, ''); assert.equal((await view(GM)).st.sessionId, 'S1');
    assert.equal(docs.get('users/GM/characters/slot1').fields.name, 'GM 자신의 캐릭터');
    await setNotes(GM, '비운 뒤 다시 쓰기');
    await calm([GM]);
    assert.equal(charData(P2).fields.notes, '비운 뒤 다시 쓰기'); assert.equal(docs.get(P2).fields.sessionId, 'S1');
  });
  assert.deepEqual(GM.errors, [], 'GM 화면 오류'); assert.deepEqual(PL.errors, [], '플레이어 화면 오류');
  console.log('\n' + passed + '개 통과' + (failed ? ', ' + failed + '개 실패' : '')); if (failed) process.exitCode = 1;
} catch (e) { console.error(e); process.exitCode = 1; } finally { await finish([browser, browser2]); }
