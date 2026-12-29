// 룬 정보 검사 — 장비 줄, 무기 카드 아래 줄, 룬 관리 창(무기, 갑옷, 방패)에서 룬을 누르면 설명이 나오는지 본다. SHOTS=폴더
import { launch, openPage } from './oracle/lib.mjs'; import assert from 'node:assert/strict';
const b = await launch();
const go = async w => { const { p } = await openPage(b), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: w, height: 820, isMobile: w < 901, hasTouch: w < 901 });
  await p.waitForFunction(() => typeof catalogsReady === 'function' && catalogsReady() && _loadComplete, { timeout: 60000 });
  await p.evaluate(() => { try { selectMode('player'); } catch (e) {} const c = getRuneCatalog(), g = i => { modalSelected = i; equipBrowseGive(); };
    ['longsword', 'leather-armor', 'steel-shield'].forEach(s => g(PF2eEquip.toLegacy(PF2eData.ref('equipment', s)))); state.equip[1]._equipped = state.equip[2]._equipped = true;
    [c.find(r => r.id === 'weapon-potency-1'), c.find(r => r.id === 'frost'), c.find(r => r.attachTo === 'armor' && r.runeType === 'potency'), c.find(r => r.attachTo === 'shield')].filter(Boolean).forEach(g);
    attachRune(3, 0); attachRune(5, 1); recalcAll(); });
  const wait = ms => new Promise(r => setTimeout(r, ms)); let n = 0;
  for (const f of ['weaponRunesPopup(0)', 'armorRunesPopup()', 'shieldRunesPopup()']) {
    const rows = await p.evaluate(f => { eval(f); return [...document.querySelectorAll('.wpop-rune-n')].map(e => e.innerText.trim()); }, f);
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/rune${w}-${f.slice(0, 5)}.png` });
    if (f[0] !== 's') assert.ok(rows.length, f + ' 룬 없음');
    for (let i = 0; i < rows.length; i++) { await p.evaluate((f, i) => { eval(f); document.querySelectorAll('.wpop-rune-n')[i].click(); }, f, i); await wait(120);
      const t = await p.evaluate(() => { const m = document.getElementById('modal-overlay'); return m.classList.contains('hidden') ? '' : m.innerText; });
      assert.ok(t.includes(rows[i]) && t.length > 80 && !/정보 없음/.test(t), rows[i] + ': ' + t); assert.ok(!(await p.$('.wpop-rune-n')), '창이 안 닫힘'); await p.evaluate(() => closeModal()); n++; }
  }
  // 부착 단추는 그대로 동작
  await p.evaluate(() => { weaponRunesPopup(0); [...document.querySelectorAll('.wpop-rune button')].find(b => b.textContent === '부착').click(); });
  assert.equal(await p.evaluate(() => _getAttachedRunes(0).length), 2);
  await p.evaluate(() => { switchTab('weapons'); renderWeapons(); document.querySelector('#weapons-list .sub-r').click(); }); await wait(120);
  assert.match(await p.evaluate(() => document.getElementById('modal-overlay').innerText), /무기 위력 룬/); assert.deepEqual(errs, []); console.log(w, '룬 정보', n + '곳 통과'); await p.close(); };
await Promise.all([1280, 390].map(go)); await b.close(); process.exit();
