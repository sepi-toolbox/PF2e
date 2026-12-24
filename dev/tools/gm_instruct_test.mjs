// GM은 플레이어 시트를 보고 수정을 "지시"한다 — 두 사람이 겹쳐 고쳐도 하나도 잃지 않고 양쪽이 같은가.
// 사용(dev 폴더에서): sh tools/oracle/serve.zsh 뒤  node tools/gm_instruct_test.mjs overlap  /  node tools/gm_instruct_test.mjs all  (따로, 동시에 돌려도 된다)
import { assert, launch, sleep, golden, seed, charData, openSheet, act, calm, test, passed, failed, finish } from './sheet_sync_lib.mjs';
const part = process.argv[2] || 'overlap', P = 'users/P1/characters/slot1';
const hero = golden('fighter-05'); hero.fields.name = '발레로스'; hero.hp.cur = '50'; hero.currency = { gp: 10, sp: 0, cp: 0, pp: 0 };
hero.__newer = { a: 1 }; hero.fields.__newer = 'x';          // 이 화면이 모르는 칸
seed(P, { data: JSON.stringify(hero), name: '발레로스', sessionId: 'S1' });
seed('sessions/S1', { gmUid: 'GM', joinCode: 'ABCDEF', name: '시험 세션', players: { P1: { displayName: '플레이어', slotId: 'slot1' } } });
setTimeout(() => { console.log('시간 초과'); process.exitCode = 1; finish(bs); }, 100000).unref();
const bs = await Promise.all([launch(), launch()]);
try {
  const [PL, GM] = await Promise.all([openSheet(bs[0], { uid: 'P1', displayName: '플레이어', email: 'p@test' }, ''), openSheet(bs[1], { uid: 'GM', displayName: 'GM', email: 'g@test' }, '?gmsession=S1')]);
  await sleep(1200);
  const both = [PL, GM], lag = n => both.forEach(s => { s.net.latency = n; });
  const hpDialog = (s, id, v) => act(s, (id, v) => { openHpModal(); const i = document.getElementById(id); i.value = String(v); i.parentElement.querySelector('button').click(); }, id, v);
  const gold = (s, by) => act(s, by => { const e = document.getElementById('cur-gp'); e.value = String(+e.value + by); save(); }, by);
  const sheet = s => s.page.evaluate(() => ({ data: JSON.parse(JSON.stringify(collectData())), text: document.getElementById('app-layout').innerText, lost: document.getElementById('sync-lost')?.textContent || '' }));
  async function agree() {                       // 두 화면의 내용·보이는 글자·원본이 모두 같다
    await calm(both, 30000);
    const [p, g] = await Promise.all(both.map(sheet)), c = JSON.parse(JSON.stringify(charData(P)));
    assert.deepEqual(g.data, p.data); assert.equal(g.text, p.text);
    delete c.__newer; delete c.fields.__newer; assert.deepEqual(c, JSON.parse(JSON.stringify(p.data)));
    return { c, p, g };
  }
  const hpShown = s => s.page.$eval('#hp-cur-display', n => n.textContent);

  if (part === 'overlap') {
    await test('HP: GM 피해 10 과 플레이어 회복 5 가 겹쳐도 둘 다 셈에 들어간다', async () => {
      await hpDialog(GM, 'hp-dmg-val', 10); await agree();
      lag(150);
      await Promise.all([hpDialog(GM, 'hp-dmg-val', 10), hpDialog(PL, 'hp-heal-val', 5)]);
      const { c } = await agree(); assert.equal(c.hp.cur, '35');
      assert.equal(await hpShown(GM), '35'); assert.equal(await hpShown(PL), '35');
    });
    await test('HP: 0.3초 간격으로 겹친 피해 10 과 피해 3', async () => {
      await hpDialog(GM, 'hp-dmg-val', 10); await sleep(300); await hpDialog(PL, 'hp-dmg-val', 3);
      assert.equal((await agree()).c.hp.cur, '22');
    });
    await test('금화: GM 지급 5 와 플레이어 지출 8', async () => {
      await Promise.all([gold(GM, 5), gold(PL, -8)]);
      assert.equal((await agree()).c.currency.gp, 7);
    });
    await test('같은 물건: GM은 수량, 플레이어는 보관 상태', async () => {
      await Promise.all([
        act(GM, () => { state.equip[0].qty = (+state.equip[0].qty || 1) + 2; renderEquip(); save(); }),
        act(PL, () => { state.equip[0]._holdMode = 'stowed'; renderEquip(); save(); })]);
      const { c, p, g } = await agree(); assert.equal(c.equip[0].qty, 3); assert.equal(c.equip[0]._holdMode, 'stowed'); assert.equal(p.lost + g.lost, '');
    });
    lag(0);
    await test('끊긴 플레이어의 옛 수정이 나중에 온 GM 지시를 덮지 않는다', async () => {
      PL.net.online = false; await hpDialog(PL, 'hp-dmg-val', 1); await sleep(1200); await PL.page.evaluate(() => CharSync.escape());
      await hpDialog(GM, 'hp-set-val', 12); await sleep(1200);
      PL.goOnline(); await PL.page.evaluate(() => CharSync.wake());
      assert.equal((await agree()).c.hp.cur, '11');
    });
    await test('플레이어가 HP 창을 열어 둔 사이 GM이 피해를 줘도 회복이 맞게 더해진다', async () => {
      await act(PL, () => openHpModal()); await hpDialog(GM, 'hp-dmg-val', 4); await sleep(1500);
      await act(PL, () => { document.getElementById('hp-heal-val').value = '6'; applyHpHeal(); });
      assert.equal((await agree()).c.hp.cur, '13');
    });
    await test('같은 칸을 서로 다른 값으로 정하면 먼저 온 것이 남고, 늦은 쪽에 무엇이 빠졌는지 알린다', async () => {
      lag(100); const lv = (s, v) => act(s, v => { document.getElementById('f-xp'); const e = document.getElementById('f-name'); e.value = v; save(); }, v);
      await Promise.all([lv(GM, '지엠'), lv(PL, '플레이어')]); const { c, p, g } = await agree(); lag(0);
      assert.ok(['지엠', '플레이어'].includes(c.fields.name));
      const loser = c.fields.name === '지엠' ? p : g, winner = loser === p ? g : p;
      assert.match(loser.lost, /이름/); assert.equal(winner.lost, '');
    });
    await test('플레이어가 앞의 물건을 지우는 동안 GM이 룬을 붙여도 그 무기에 붙는다', async () => {
      await act(GM, () => { addEquip({ name: '버릴 물건', qty: 1, bulk: 0 }); addEquip({ name: '검', qty: 1, bulk: 1 }); addEquip({ name: '방패끈', qty: 1, bulk: 0 }); addEquip({ name: '시험 룬', qty: 1, bulk: 0, _isRune: true, _attachedTo: null, _runeData: { attachTo: 'weapon', runeType: 'property' } }); save(); });
      const n0 = (await agree()).c.equip.length; lag(120);
      await Promise.all([
        act(PL, () => { removeEquip(state.equip.findIndex(e => e.name === '버릴 물건')); save(); }),
        act(GM, () => { state.equip.find(e => e.name === '시험 룬')._attachedTo = state.equip.findIndex(e => e.name === '검'); renderEquip(); save(); })]);
      const { c } = await agree(); lag(0);
      assert.equal(c.equip.length, n0 - 1); assert.equal(c.equip[c.equip.find(e => e.name === '시험 룬')._attachedTo].name, '검');
      for (const w of c.weapons) if (w._fromEquip != null) assert.equal(c.equip[w._fromEquip]._uid, w._eq);
    });
    await test('둘이 마구 고쳐도 돈과 수량의 합이 정확하다(지연 무작위, 60번)', async () => {
      const c0 = (await agree()).c; let gp = c0.currency.gp, qty = c0.equip[1].qty || 1, n = 5; const rnd = k => { n = (n * 1103515245 + 12345) & 0x7fffffff; return (n >> 8) % k; };
      await gold(GM, 500); gp += 500; await agree();
      for (let i = 0; i < 60; i++) {
        both.forEach(s => { s.net.latency = rnd(200); }); const s = both[rnd(2)], by = 1 + rnd(9);
        if (rnd(3)) { const v = rnd(2) ? by : -by; await gold(s, v); gp += v; }
        else { await act(s, by => { state.equip[1].qty = (+state.equip[1].qty || 1) + by; renderEquip(); save(); }, by); qty += by; }
        await sleep(rnd(250));
      }
      lag(0); const { c } = await agree(); assert.equal(c.currency.gp, gp); assert.equal(c.equip[1].qty, qty);
    });
    await test('GM 화면이 모르는 칸은 지워지지 않는다', async () => { const c = charData(P); assert.deepEqual(c.__newer, { a: 1 }); assert.equal(c.fields.__newer, 'x'); });
  } else {
    // 저장되는 모든 칸을 GM이 바꿔 본다: 다른 캐릭터로 통째로 갈아 끼우는 지시(가져오기와 같은 길)를 보내고 플레이어 쪽과 견준다
    for (const id of ['wizard-10', 'cleric-05', 'alchemist-05', 'champion-10', 'sorcerer-15', 'monk-20']) {
      await test('GM이 모든 칸을 바꾼다 → 플레이어 시트가 똑같이 된다: ' + id, async () => {
        const g = golden(id); g.hp.cur = '9'; g.currency = { gp: 3, sp: 2, cp: 1, pp: 4 }; g.fields.notes = 'GM이 쓴 ' + id; g.fields.xp = '120'; g.heroPoints = '2'; g.conditions = { '공포': 2 };
        await act(GM, async src => { CharSync.hold(true); await _syncApply(src, { first: false }); CharSync.hold(false); await forceSaveNow(); }, g);
        const { c } = await agree();
        assert.equal(c.selectedClass, g.selectedClass); assert.equal(c.fields.level, g.fields.level); assert.equal(c.hp.cur, '9'); assert.equal(c.fields.notes, 'GM이 쓴 ' + id);
        assert.equal(c.heroPoints, '2'); assert.deepEqual(c.currency, g.currency); assert.equal(Object.keys(c.conditions).length > 0, true);
        assert.equal(c.weapons.length, g.weapons.length);
      });
    }
    await test('GM이 화면의 단추로 고친다: 레벨, 상태 이상, 영웅 점수, 임시 HP, 메모, 물건 지급·삭제', async () => {
      const n0 = charData(P).equip.length;
      await act(GM, () => { const l = document.getElementById('f-level'); l.value = '19'; l.dispatchEvent(new Event('input', { bubbles: true })); l.dispatchEvent(new Event('change', { bubbles: true })); save(); });
      await agree();
      await hpDialog(GM, 'hp-temp-set', 7);
      await act(GM, () => { state.conditions['둔화'] = 1; buildConditions(); document.getElementById('hero-points').value = '3'; addEquip({ name: '밧줄', qty: 2, bulk: 1 }); save(); });
      const { c } = await agree(); assert.equal(c.fields.level, '19'); assert.equal(c.hp.temp, '7'); assert.equal(c.conditions['둔화'], 1); assert.equal(c.heroPoints, '3'); assert.equal(c.equip.length, n0 + 1);
      await act(GM, () => { state.equip.pop(); renderEquip(); save(); }); assert.equal((await agree()).c.equip.length, n0);
    });
  }
  assert.deepEqual(GM.errors, [], 'GM 화면 오류'); assert.deepEqual(PL.errors, [], '플레이어 화면 오류');
  console.log(passed + '개 통과' + (failed ? ', ' + failed + '개 실패' : '')); if (failed) process.exitCode = 1;
} catch (e) { console.error(e); process.exitCode = 1; } finally { await finish(bs); }
