// 무기, 갑옷, 방패도 「장비 추가」와 같은 창에서 고르고, 아이템 레벨이 목록, 설명, 가방에 보이는가.  node tools/gear_window_test.mjs ; SHOTS=폴더
import { launch, openPage } from './oracle/lib.mjs'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const SH = process.env.SHOTS; if (SH) fs.mkdirSync(SH, { recursive: true });
const b = await launch(), wait = ms => new Promise(r => setTimeout(r, ms));
try {
  for (const width of [1280, 390]) {
    const mobile = width < 901, { p } = await openPage(b), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.setViewport({ width, height: 820, isMobile: mobile, hasTouch: mobile });
    await p.waitForFunction(() => typeof catalogsReady === 'function' && catalogsReady() && _loadComplete, { timeout: 60000 });
    await p.evaluate(() => { try { selectMode('player'); } catch (e) {} localStorage.removeItem('pf-picker-sort'); });
    const open = async f => { await p.evaluate('closeModal();' + f); await wait(400); };
    const pick = async q => { await p.evaluate(q => { const s = document.getElementById('modal-search'); s.value = q; s.dispatchEvent(new Event('input')); }, q); await wait(200); await p.evaluate(() => document.querySelector('#modal-options .opt-row').click()); await wait(150); };
    const give = () => p.evaluate(m => document.querySelector(m ? '.modal-footer .gear-action' : '#modal-detail .btn-give').click(), mobile);
    const shot = n => SH && p.screenshot({ path: `${SH}/${width}-${n}.png` });
    const look = () => p.evaluate(() => ({ same: document.getElementById('modal-overlay').classList.contains('pc-gear-picker'), title: document.getElementById('modal-title').textContent,
      foot: document.querySelector('.gear-recipe-title')?.textContent, tabs: [...document.querySelectorAll('#gear-cat-tabs button')].map(e => e.textContent).join(), subs: [...document.querySelectorAll('#equip-subtabs button')].map(e => e.textContent).join(),
      rows: [...document.querySelectorAll('#modal-options .opt-row')].map(r => ({ n: r.querySelector('.opt-row-name').textContent, lv: r.querySelector('.gear-level')?.textContent || '', price: r.querySelector('.gear-price').textContent.trim(), coin: !!r.querySelector('.gear-price img'), w: r.scrollWidth <= r.clientWidth + 1, cut: (e => e.scrollWidth > e.clientWidth + 1)(r.querySelector('.opt-row-name')) })) }));
    let n = await p.evaluate(() => { const t = performance.now(); openEquipBrowse(); document.body.offsetHeight; return Math.round(performance.now() - t); });
    await wait(800); n = await p.evaluate(() => { closeModal(); const t = performance.now(); openEquipBrowse(); document.body.offsetHeight; return Math.round(performance.now() - t); }); console.log(width, '장비 추가 여는 시간', n + 'ms', await p.$$eval('#modal-options .opt-row', r => r.length) + '줄'); await shot('gear');
    for (const [f, title, subs] of [['openWeaponBrowse()', '무기 추가', '전체,단순,군용,특수,비무장,숙련 보유'], ['openArmorBrowse()', '갑옷 변경', '전체,경장,중장,중량,비무장'], ['openArmorBrowse(true)', '여벌 갑옷 추가', '전체,경장,중장,중량,비무장'], ['openShieldBrowse()', '방패 변경', ''], ['openShieldBrowse(true)', '여벌 방패 추가', '']]) {
      await open(f); let a = await look();
      assert.ok(a.same, f + ' 다른 창'); assert.equal(a.title, title); if (!mobile) assert.equal(a.foot, title); assert.equal(a.tabs, '표준,마법,사용자 지정,전체'); assert.equal(a.subs, subs);
      assert.ok(a.rows.length > 3 && a.rows.some(r => r.coin), f + ' 값'); assert.ok(a.rows.every(r => r.w), f + ' 줄 넘침'); assert.ok(a.rows.every(r => r.lv !== '0레벨')); await shot(title.replace(/ /g, ''));
      await p.evaluate(() => document.querySelector('[data-cat=magic]').click()); await wait(200); a = await look(); assert.ok(a.rows.length > 3 && a.rows.every(r => /^\d+레벨$/.test(r.lv)), f + ' 마법 레벨'); assert.ok(a.rows.every(r => r.w), f + ' 마법 줄 넘침'); if (a.rows.some(r => r.cut)) console.log(width, title, '이름 잘림', a.rows.filter(r => r.cut).map(r => r.n).join(' / ')); await shot(title.replace(/ /g, '') + '-마법');
    }
    // 숙련 보유: 화면의 숙련과 맞는가
    await open('openWeaponBrowse()'); const cnt = await p.evaluate(() => { const q = c => { [...document.querySelectorAll('#equip-subtabs button')].find(e => e.textContent === c).click(); return document.querySelectorAll('#modal-options .opt-row').length; }; const o = {}; for (const [c, s] of [['단순', 'simple'], ['군용', 'martial'], ['특수', 'advanced'], ['비무장', 'unarmed']]) o[c] = [q(c), +(document.getElementById('prof-weapon-' + s)?.value || 0) >= 2]; return { sum: Object.values(o).reduce((t, [n, ok]) => t + (ok ? n : 0), 0), got: q('숙련 보유'), o }; });
    assert.equal(cnt.got, cnt.sum, JSON.stringify(cnt)); for (const [k, v] of Object.entries(cnt.o)) if (k !== '비무장') assert.ok(v[0] > 0, k);   // 표준 비무장 무기는 없고 마법 탭에만 있다
    // 변경은 바로 입고, 여벌은 입지 않는다
    await open('openArmorBrowse()'); await pick('leather armor'); await give(); assert.ok(await p.evaluate(() => state.equip.at(-1)._equipped), '갑옷 착용');
    await open('openArmorBrowse(true)'); await pick('scale mail'); await give(); assert.ok(await p.evaluate(() => !state.equip.at(-1)._equipped && state.equip.filter(e => e._type === 'armor' && e._equipped).length === 1), '여벌 갑옷');
    await open('openShieldBrowse(true)'); await pick('steel shield'); await give(); assert.ok(await p.evaluate(() => state.equip.at(-1)._type === 'shield' && !state.equip.at(-1)._equipped), '여벌 방패');
    await open('openShieldBrowse()'); await pick('steel shield'); await give(); assert.ok(await p.evaluate(() => state.equip.at(-1)._equipped), '방패 장착');
    await open('openEquipBrowse(null)'); await pick('leather armor'); await give(); assert.ok(await p.evaluate(() => !state.equip.at(-1)._equipped), '장비 추가로 받은 갑옷은 여벌');
    await open('openWeaponBrowse()'); await pick('longsword'); await give(); assert.equal(await p.evaluate(() => state.equip.at(-1)._type), 'weapon');
    // 고르는 창 설명, 가방 줄, 펼친 설명의 레벨
    await open('openEquipBrowse()'); await pick('staff of fire'); if (!mobile) assert.equal(await p.$eval('#modal-detail .gear-level', e => e.textContent), '3레벨'); await shot('설명');
    await open('openEquipBrowse()'); await pick('Healing Potion (Lesser)'); const lv = await p.evaluate(() => modalSelected.level); await give(); assert.ok(lv > 0);
    await p.evaluate(() => { _equipGiveMode = null; modalSelected = PF2eEquip.getEquipLegacy('backpack') || PF2eEquip.getEquipLegacy('rope'); equipBrowseGive(); switchTab('equip'); }); await wait(200);
    const bag = await p.evaluate(() => { const c = [...document.querySelectorAll('#equip-list .equip-card')]; const f = c.find(e => /레벨/.test(e.querySelector('.equip-card-sub').innerText)); f.querySelector('.equip-card-main').click(); return { t: f.innerText, none: c.filter(e => !/레벨/.test(e.querySelector('.equip-card-sub').innerText)).length, d: document.querySelector('.equip-inline-detail .tag-meta')?.textContent, over: document.documentElement.scrollWidth > innerWidth }; });
    assert.ok(bag.t.includes(lv + '레벨'), bag.t); assert.ok(bag.none >= 1, '0레벨은 안 적는다'); assert.equal(bag.d, lv + '레벨'); assert.ok(!bag.over); await p.evaluate(() => document.querySelector('.equip-inline-detail').scrollIntoView({ block: 'center' })); await shot('가방');
    // 제조법 창은 그대로
    await open('addFormula()'); const r = await look(); assert.ok(r.same && r.rows.length > 100); if (!mobile) assert.equal(r.foot, '제조법 추가'); await p.evaluate(() => closeModal());
    assert.deepEqual(errs, []); console.log(width, '통과'); await p.close();
  }
} finally { await Promise.race([b.close(), wait(5000)]); b.process()?.kill('SIGKILL'); }
process.exit(0);   // 크롬이 늦게 닫혀도 시험은 끝낸다
